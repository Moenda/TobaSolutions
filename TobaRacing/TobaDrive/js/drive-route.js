/* =====================================================================
 * Toba Drive · rota, busca, voz e tela acesa (desde v1.65)
 * - v1.66: TomTom primeiro (../../assets/toba-maps.js): rota com TRÂNSITO AO
 *   VIVO (Routing API v1, frases em pt-BR, trechos parados em traffic) e mapa
 *   TomTom. Recusou/cota/limite do dia? cai sozinho no plano B abaixo.
 * - Plano B da rota: Valhalla público do OpenStreetMap (valhalla1.openstreetmap.de, sem
 *   chave, já devolve as frases em pt-BR). Caiu? tenta o OSRM público
 *   (router.project-osrm.org) e monta as frases aqui (drive-metrics.js).
 *   Os dois são servidores de uso justo: 1 rota por vez, recálculo no máximo a
 *   cada DRIVE_REROUTE_GAP_MS. Nada disso vai pro cache do sw.js.
 * - Busca de endereço: Nominatim (mesma regra do Toba Places: 1 por segundo).
 * - Mapa: só Mapbox 3D desde v1.70 (drive-map.js). O Leaflet/CARTO/TomTom em
 *   imagem saiu do Toba Drive (o Toba Places continua com eles).
 * - v1.70: TomTom com computeTravelTimeFor=all: a lentidão do caminho é
 *   "tempo com trânsito agora − tempo de rua vazia" (antes só contava acidente
 *   e bloqueio, e quase sempre dava "caminho livre").
 * - Voz: speechSynthesis do navegador em pt-BR.
 * - Tela acesa: Wake Lock (navegador) ou TOBA_NATIVE.keepScreenOn (APK).
 * ===================================================================== */
const DRIVE_TOMTOM_ROUTE_URL = "https://api.tomtom.com/routing/1/calculateRoute/";
const DRIVE_NO_SPEED_KEY = "toba_tomtom_nospeed";
const DRIVE_OVERPASS_URL = "https://overpass-api.de/api/interpreter?data=";
// v1.73: o servidor principal do Overpass vive lotado; tenta os espelhos na ordem
const DRIVE_OVERPASS_MIRRORS = [DRIVE_OVERPASS_URL, "https://overpass.private.coffee/api/interpreter?data=", "https://overpass.kumi.systems/api/interpreter?data="];
const DRIVE_RADAR_CACHE_KEY = "toba_drive_radar_cache";
const DRIVE_RADAR_CACHE_DAYS = 7;
const DRIVE_RADAR_CACHE_MAX = 15;
const DRIVE_RADAR_ROADS_MS = 4000; // v2.81: espera no máximo isso pelas vias; não veio = avisa todos (e guarda pra próxima)
const DRIVE_RADAR_NEAR_M = 18; // v1.82: era 40 (pegava radar da pista do outro sentido)
const DRIVE_VALHALLA_URL = "https://valhalla1.openstreetmap.de/route?json=";
const DRIVE_OSRM_URL = "https://router.project-osrm.org/route/v1/driving/";
const DRIVE_SEARCH_URL = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&accept-language=pt-BR&countrycodes=br&q=";
const DRIVE_TOMTOM_GEOCODE_URL = "https://api.tomtom.com/search/2/geocode/";
const DRIVE_MAPBOX_GEOCODE_URL = "https://api.mapbox.com/search/geocode/v6/forward";
const DRIVE_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=pt-BR";
const DRIVE_FETCH_TIMEOUT_MS = 12000;
const DRIVE_REROUTE_GAP_MS = 12000;
const DRIVE_PREFS_KEY = "toba_drive_prefs";

/* ---------- preferências (só deste aparelho) ---------- */
function readDrivePrefs() {
  let p = {};
  try {
    p = JSON.parse(localStorage.getItem(DRIVE_PREFS_KEY) || "{}") || {};
  } catch (err) {
    p = {};
  }
  return {
    voice: p.voice !== false,
    keepAwake: p.keepAwake !== false,
    avoidTolls: Boolean(p.avoidTolls),
    traffic: p.traffic !== false, // 🚦 trânsito ao vivo no mapa (v1.66; v1.70 = Mapbox Traffic)
    vehicle: typeof p.vehicle === "string" ? p.vehicle : "seta", // 🎨 carango no mapa (v1.67, DRIVE_VEHICLES)
    gameView: p.gameView !== false, // v1.68: mapa inclinado girando com o carro (visual de jogo)
    copilot: p.copilot !== false, // v1.68: 🤡 Cloba copiloto (piadinhas na voz)
    mapLight: ["auto", "dawn", "day", "dusk", "night"].includes(p.mapLight) ? p.mapLight : "auto", // v1.69: luz do mapa 3D
    routeColor: typeof p.routeColor === "string" ? p.routeColor : "laranja", // 🎨 cor da rota (v1.67, DRIVE_ROUTE_COLORS)
    speedo: typeof p.speedo === "string" ? p.speedo : "toba", // 🎨 velocímetro (v1.70, DRIVE_SPEEDOS)
  };
}

function storeDrivePrefs(patch) {
  try {
    localStorage.setItem(DRIVE_PREFS_KEY, JSON.stringify({ ...readDrivePrefs(), ...patch }));
  } catch (err) {
    /* sem storage: vale só agora */
  }
}

/* ---------- rede ---------- */
async function driveFetchJson(url) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), DRIVE_FETCH_TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// TomTom (v1.66): rota com trânsito ao vivo. Devolve null se o TomTom estiver
// desligado/sem cota do dia; 4xx de chave/cota desliga o TomTom por umas horas.
async function driveFetchTomTom(from, to, options = {}) {
  if (typeof tobaTomTomCanRoute !== "function" || !tobaTomTomCanRoute()) return null;
  const prefs = readDrivePrefs();
  const params = new URLSearchParams({
    key: TOBA_TOMTOM_KEY,
    travelMode: "car",
    routeType: "fastest",
    traffic: "true",
    departAt: "now",
    instructionsType: "text",
    language: "pt-BR",
    sectionType: "traffic",
    computeTravelTimeFor: "all", // v1.70: devolve o tempo de rua vazia (noTrafficTravelTimeInSeconds)
  });
  if (prefs.avoidTolls) params.set("avoid", "tollRoads");
  if (Number.isFinite(options.heading) && options.speed > 3) params.set("vehicleHeading", String(Math.round(options.heading) % 360));
  const locs = `${from.lat.toFixed(6)},${from.lng.toFixed(6)}:${to.lat.toFixed(6)},${to.lng.toFixed(6)}`;
  // v1.68: limite de velocidade da via (velocímetro). Se o TomTom recusar (400), tenta de
  // novo sem ele SÓ NESSE PEDIDO.
  // v2.15: antes isso ficava gravado pra sempre (toba_tomtom_nospeed): qualquer 400 (que quase
  // sempre é "não achei caminho", não o limite) desligava o limite da TomTom no celular e
  // sobrava só o do OpenStreetMap. O Android Auto nunca gravou: por isso lá vinha certo.
  const withSpeed = !options.noSpeed;
  try {
    localStorage.removeItem(DRIVE_NO_SPEED_KEY); // limpa a trava velha
  } catch (err) {
    /* sem storage */
  }
  if (withSpeed) params.append("sectionType", "speedLimit");
  tobaTomTomCountRoute();
  try {
    const route = driveRouteFromTomTom(await driveFetchJson(`${DRIVE_TOMTOM_ROUTE_URL}${locs}/json?${params}`));
    if (route) return route;
  } catch (err) {
    if (err.status === 400 && withSpeed) return driveFetchTomTom(from, to, { ...options, noSpeed: true });
    // 400 = TomTom não achou caminho (ex.: destino no meio do mato): não é culpa da chave
    if (err.status && err.status !== 400 && err.status < 500) tobaTomTomOff(`rota HTTP ${err.status}`);
    console.warn("TomTom falhou, tentando Valhalla", err);
  }
  return null;
}

// from/to = { lat, lng }; heading (graus) ajuda a não mandar fazer retorno à toa
async function driveFetchRoute(from, to, options = {}) {
  const tomtom = await driveFetchTomTom(from, to, options);
  if (tomtom) return tomtom;
  const prefs = readDrivePrefs();
  const start = { lat: from.lat, lon: from.lng };
  if (Number.isFinite(options.heading) && options.speed > 3) {
    start.heading = Math.round(options.heading);
    start.heading_tolerance = 60;
  }
  const body = {
    locations: [start, { lat: to.lat, lon: to.lng }],
    costing: "auto",
    costing_options: { auto: { use_tolls: prefs.avoidTolls ? 0 : 0.5 } },
    units: "kilometers",
    language: "pt-BR",
    directions_options: { units: "kilometers", language: "pt-BR" },
  };
  try {
    const json = await driveFetchJson(DRIVE_VALHALLA_URL + encodeURIComponent(JSON.stringify(body)));
    const route = driveRouteFromValhalla(json);
    if (route) return route;
    throw new Error("Valhalla sem rota");
  } catch (err) {
    console.warn("Valhalla falhou, tentando OSRM", err);
  }
  const json = await driveFetchJson(`${DRIVE_OSRM_URL}${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`);
  const route = driveRouteFromOsrm(json);
  if (!route) throw new Error("Sem rota");
  return route;
}

/* ---------- busca de endereço (Nominatim, 1 por segundo) ---------- */
let driveLastSearch = 0;

async function driveNominatim(url) {
  const wait = driveLastSearch + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  driveLastSearch = Date.now();
  return driveFetchJson(url);
}

function driveAddressLine(addr, fallback = "") {
  if (!addr) return fallback;
  const street = [addr.road || addr.pedestrian || addr.footway, addr.house_number].filter(Boolean).join(", ");
  const area = addr.suburb || addr.neighbourhood || addr.city_district || "";
  const city = addr.city || addr.town || addr.village || addr.municipality || "";
  return [street, area, city].filter(Boolean).join(" · ") || fallback;
}

/* v1.72: rua + número. O Nominatim (OSM) quase não tem número de casa no Brasil
 * ("Rua X 570" só achava a rua). Se a busca tem número, tenta o geocode do TomTom
 * e depois o do Mapbox, e só aceita resultado com o número da casa. Nada achado
 * (ou sem rede/cota): cai no Nominatim de sempre. */
function driveNumberInQuery(q) {
  // o último número é o da casa ("Rua 25 de Março 300" → 300)
  const all = [...String(q).matchAll(/(?:^|[\s,])(?:n[º°o]?\.?\s*)?(\d{1,5})(?=\b|[a-z])/gi)];
  return all.length ? all[all.length - 1][1] : "";
}

async function driveGeocodeTomTom(q, near) {
  if (typeof tobaTomTomOn !== "function" || !tobaTomTomOn()) return [];
  const params = new URLSearchParams({ key: TOBA_TOMTOM_KEY, countrySet: "BR", language: "pt-BR", limit: "6" });
  if (near) {
    params.set("lat", near.lat.toFixed(5));
    params.set("lon", near.lng.toFixed(5));
  }
  const json = await driveFetchJson(`${DRIVE_TOMTOM_GEOCODE_URL}${encodeURIComponent(q)}.json?${params}`);
  return (json?.results || [])
    .filter((r) => /point address|address range/i.test(r.type || "") && r.address?.streetNumber)
    .map((r) => ({
      name: [r.address.streetName, r.address.streetNumber].filter(Boolean).join(", "),
      address: [r.address.municipalitySubdivision, r.address.municipality].filter(Boolean).join(" · "),
      lat: Number(r.position?.lat),
      lng: Number(r.position?.lon),
    }));
}

async function driveGeocodeMapbox(q, near) {
  if (typeof TOBA_MAPBOX_TOKEN !== "string" || !TOBA_MAPBOX_TOKEN) return [];
  const params = new URLSearchParams({ q, country: "br", language: "pt", limit: "5", types: "address", access_token: TOBA_MAPBOX_TOKEN });
  if (near) params.set("proximity", `${near.lng.toFixed(5)},${near.lat.toFixed(5)}`);
  const json = await driveFetchJson(`${DRIVE_MAPBOX_GEOCODE_URL}?${params}`);
  return (json?.features || [])
    .map((f) => f.properties || {})
    .filter((p) => p.context?.address?.address_number)
    .map((p) => ({
      name: [p.context.address.street_name || p.name, p.context.address.address_number].filter(Boolean).join(", "),
      address: [p.context.neighborhood?.name || p.context.locality?.name, p.context.place?.name].filter(Boolean).join(" · "),
      lat: Number(p.coordinates?.latitude),
      lng: Number(p.coordinates?.longitude),
    }));
}

async function driveSearchAddress(q, near) {
  const num = driveNumberInQuery(q);
  if (!num) return [];
  for (const fn of [driveGeocodeTomTom, driveGeocodeMapbox]) {
    try {
      const rows = (await fn(q, near)).filter(driveValidPoint);
      // o número que a pessoa digitou tem que estar no resultado (senão é outro endereço)
      const exact = rows.filter((r) => new RegExp(`\\b${num}\\b`).test(r.name));
      if (exact.length) return exact;
    } catch (err) {
      if (fn === driveGeocodeTomTom && err.status && err.status !== 400 && err.status < 500) tobaTomTomOff(`busca HTTP ${err.status}`);
      console.warn("busca de endereço com número falhou", err);
    }
  }
  return [];
}

// near = { lat, lng } (opcional): resultados perto de onde a pessoa está vêm primeiro
async function driveSearchPlaces(q, near) {
  const exact = await driveSearchAddress(q, near);
  if (exact.length) {
    if (near) exact.forEach((r) => (r.km = driveDist([near.lat, near.lng], [r.lat, r.lng]) / 1000));
    return exact;
  }
  let url = DRIVE_SEARCH_URL + encodeURIComponent(q);
  if (near) {
    const d = 0.5;
    url += `&viewbox=${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`;
  }
  const rows = await driveNominatim(url);
  const out = (Array.isArray(rows) ? rows : []).map((r) => ({
    name: r.name || String(r.display_name || "").split(",")[0] || "Lugar",
    address: driveAddressLine(r.address, String(r.display_name || "").split(",").slice(1, 3).join(",").trim()),
    lat: Number(r.lat),
    lng: Number(r.lon),
  })).filter(driveValidPoint);
  if (near) out.forEach((r) => (r.km = driveDist([near.lat, near.lng], [r.lat, r.lng]) / 1000));
  return out;
}

async function driveReverse(lat, lng) {
  const r = await driveNominatim(`${DRIVE_REVERSE_URL}&lat=${lat}&lon=${lng}`);
  return {
    name: r?.name || r?.address?.road || "Ponto no mapa",
    address: driveAddressLine(r?.address, ""),
  };
}

/* ---------- voz ---------- */
let driveVoice = null;

function drivePickVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices() || [];
  driveVoice = voices.find((v) => /pt[-_]BR/i.test(v.lang) && /google/i.test(v.name))
    || voices.find((v) => /pt[-_]BR/i.test(v.lang))
    || voices.find((v) => /^pt/i.test(v.lang))
    || null;
  return driveVoice;
}

if ("speechSynthesis" in window) {
  drivePickVoice();
  speechSynthesis.addEventListener?.("voiceschanged", drivePickVoice);
}

function driveSpeak(text, options = {}) {
  if (!text || !readDrivePrefs().voice) return;
  // v1.78: Android Auto navegando = o carro fala (senão sai voz dobrada)
  if (typeof driveAutoNavigating === "function" && driveAutoNavigating()) return;
  // v1.77: tela apagada no APK 1.6+ = voz do Android (a do navegador fica muda escondida)
  if ((document.hidden || !("speechSynthesis" in window)) && TOBA_NATIVE && typeof TOBA_NATIVE.speak === "function") {
    try {
      TOBA_NATIVE.speak(String(text), options.interrupt !== false);
    } catch (err) {
      /* sem voz nativa */
    }
    return;
  }
  if (!("speechSynthesis" in window)) return;
  try {
    if (options.interrupt !== false) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    if (driveVoice || drivePickVoice()) u.voice = driveVoice;
    u.rate = 1.02;
    speechSynthesis.speak(u);
  } catch (err) {
    /* sem voz neste aparelho: segue só na tela */
  }
}

function driveShutUp() {
  try {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  } catch (err) {
    /* nada */
  }
}

/* ---------- tela acesa ---------- */
let driveWakeLock = null;
let driveWantAwake = false;

async function driveKeepAwake(on) {
  driveWantAwake = on && readDrivePrefs().keepAwake;
  if (TOBA_NATIVE && typeof TOBA_NATIVE.keepScreenOn === "function") {
    TOBA_NATIVE.keepScreenOn(driveWantAwake);
    return;
  }
  if (!driveWantAwake) {
    if (driveWakeLock) driveWakeLock.release().catch(() => {});
    driveWakeLock = null;
    return;
  }
  if (!("wakeLock" in navigator) || driveWakeLock || document.hidden) return;
  try {
    driveWakeLock = await navigator.wakeLock.request("screen");
    driveWakeLock.addEventListener("release", () => {
      driveWakeLock = null;
    });
  } catch (err) {
    driveWakeLock = null; // navegador não deixou: navega igual
  }
}

// O navegador solta o Wake Lock quando a aba some; volta ao aparecer
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && driveWantAwake) driveKeepAwake(true);
});

/* ---------- OpenStreetMap: radares e postos (v1.68, Overpass, sem chave) ----------
 * Uma pergunta por rota (radares numa caixa em volta da rota) e uma por toque no
 * ⛽ Posto perto. Falhou = segue sem (nada trava a navegação).
 */
async function driveOverpass(query) {
  const q = encodeURIComponent(`[out:json][timeout:20];${query}`);
  let last = null;
  for (const base of DRIVE_OVERPASS_MIRRORS) {
    try {
      return await driveFetchJson(base + q);
    } catch (err) {
      last = err; // 429/504/timeout: próximo espelho
    }
  }
  throw last || new Error("Overpass fora");
}

/* ---------- v2.13: limite de velocidade do OpenStreetMap (2ª opinião do TomTom) ----------
 * As vias em volta da rota (maxspeed, sentido e desenho), num pedido só por POST (a rota
 * vira uma linha de pontos a cada ~120 m no "around"). Cache neste aparelho por rota
 * (início/fim/tamanho), 14 dias, até 6 rotas: o caminho de todo dia não pergunta de novo.
 * Recálculo em menos de 45 s reaproveita as vias que acabaram de vir. Falhou = só TomTom. */
const DRIVE_OSM_CACHE_KEY = "toba_drive_osm_cache";
const DRIVE_OSM_CACHE_MAX = 6;
const DRIVE_OSM_CACHE_MS = 14 * 24 * 3600 * 1000;
let driveOsmLast = null; // { at, ways }

function driveOsmRouteKey(route) {
  const c = route.coords;
  const a = c[0];
  const b = c[c.length - 1];
  const len = route.cum[route.cum.length - 1] || 0;
  return `${a[0].toFixed(3)},${a[1].toFixed(3)}>${b[0].toFixed(3)},${b[1].toFixed(3)}~${Math.round(len / 300)}`;
}

function driveOsmQuery(route) {
  const { coords, cum } = route;
  const len = cum[cum.length - 1] || 0;
  const step = Math.max(120, len / 500);
  const pts = [];
  let next = 0;
  coords.forEach((p, i) => {
    if (cum[i] >= next || i === coords.length - 1) {
      pts.push(`${p[0].toFixed(5)},${p[1].toFixed(5)}`);
      next = cum[i] + step;
    }
  });
  return `[out:json][timeout:25];way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](around:30,${pts.join(",")});out tags geom;`;
}

async function driveOverpassPost(query) {
  let last = null;
  for (const base of DRIVE_OVERPASS_MIRRORS) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 30000) : null;
    try {
      const res = await fetch(base.replace(/\?data=$/, ""), {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: `data=${encodeURIComponent(query)}`,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return await res.json();
    } catch (err) {
      last = err; // 429/504/timeout: próximo espelho
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw last || new Error("Overpass fora");
}

// Guarda só o pedaço das vias perto da rota (rua transversal comprida vira 2-3 pontos):
// cache pequeno, que o localStorage é o mesmo dos bancos do Toba
function driveOsmPrune(route, ways) {
  const G = 0.001;
  const cells = new Set();
  const { coords, cum } = route;
  let next = 0;
  coords.forEach((p, i) => {
    const add = (q) => {
      const a = Math.floor(q[0] / G);
      const b = Math.floor(q[1] / G);
      for (let da = -1; da <= 1; da += 1) for (let db = -1; db <= 1; db += 1) cells.add(`${a + da}:${b + db}`);
    };
    if (cum[i] >= next || i === coords.length - 1) {
      add(p);
      next = cum[i] + 50;
    }
    if (i > 0 && cum[i] - cum[i - 1] > 50) {
      const n = Math.ceil((cum[i] - cum[i - 1]) / 50);
      for (let k = 1; k < n; k += 1) add([coords[i - 1][0] + ((p[0] - coords[i - 1][0]) * k) / n, coords[i - 1][1] + ((p[1] - coords[i - 1][1]) * k) / n]);
    }
  });
  const out = [];
  ways.forEach((w) => {
    let run = [];
    const flush = () => {
      if (run.length >= 2) out.push({ ...w, pts: run });
      run = [];
    };
    w.pts.forEach((q, i) => {
      const near = cells.has(`${Math.floor(q[0] / G)}:${Math.floor(q[1] / G)}`);
      const nextNear = i + 1 < w.pts.length && cells.has(`${Math.floor(w.pts[i + 1][0] / G)}:${Math.floor(w.pts[i + 1][1] / G)}`);
      const prevNear = i > 0 && cells.has(`${Math.floor(w.pts[i - 1][0] / G)}:${Math.floor(w.pts[i - 1][1] / G)}`);
      if (near || nextNear || prevNear) run.push(q);
      else flush();
    });
    flush();
  });
  return out;
}

async function driveFetchOsmWays(route) {
  if (!route?.coords || route.coords.length < 2) return [];
  const key = driveOsmRouteKey(route);
  let all = {};
  try {
    all = JSON.parse(localStorage.getItem(DRIVE_OSM_CACHE_KEY) || "{}") || {};
  } catch (err) {
    all = {};
  }
  const hit = all[key];
  if (hit && Date.now() - hit.t < DRIVE_OSM_CACHE_MS && Array.isArray(hit.w)) return hit.w;
  if (driveOsmLast && Date.now() - driveOsmLast.at < 45000) return driveOsmLast.ways;
  const ways = driveOsmPrune(route, driveOsmWaysFromOverpass(await driveOverpassPost(driveOsmQuery(route))));
  driveOsmLast = { at: Date.now(), ways };
  try {
    if (JSON.stringify(ways).length > 300000) return ways; // rota gigante: não guarda
    all[key] = { t: Date.now(), w: ways };
    Object.keys(all)
      .sort((a, b) => all[b].t - all[a].t)
      .slice(DRIVE_OSM_CACHE_MAX)
      .forEach((k) => delete all[k]);
    localStorage.setItem(DRIVE_OSM_CACHE_KEY, JSON.stringify(all));
  } catch (err) {
    /* storage cheio: só não guarda */
  }
  return ways;
}

// Cache dos radares por caixa (só deste aparelho, conveniência): { "<caixa>": { t, r: [[lat,lng,limite]] } }
function driveRadarCacheRead() {
  try {
    return JSON.parse(localStorage.getItem(DRIVE_RADAR_CACHE_KEY) || "{}") || {};
  } catch (err) {
    return {};
  }
}

function driveRadarCacheWrite(key, rows, t = Date.now()) {
  try {
    const all = driveRadarCacheRead();
    all[key] = { t, r: rows };
    const keys = Object.keys(all).sort((a, b) => all[b].t - all[a].t);
    keys.slice(DRIVE_RADAR_CACHE_MAX).forEach((k) => delete all[k]);
    localStorage.setItem(DRIVE_RADAR_CACHE_KEY, JSON.stringify(all));
  } catch (err) {
    /* sem storage: só não guarda */
  }
}

function driveRadarLimit(v) {
  const n = parseInt(String(v || ""), 10);
  return Number.isFinite(n) && n >= 10 && n <= 150 ? n : 0;
}

// OSM: radar solto (highway=speed_camera), nó marcado enforcement=maxspeed e o
// "device" das relações enforcement=maxspeed (que trazem o limite).
// [[lat, lng, limite, id do nó, vias?]] (v2.81: vias = driveRadarRoads; linha antiga do cache não tem)
async function driveRadarsInBox(s, w, n, e) {
  const key = [s, w, n, e].map((v) => v.toFixed(2)).join(",");
  const hit = driveRadarCacheRead()[key];
  if (hit && Date.now() - hit.t < DRIVE_RADAR_CACHE_DAYS * 86400000 && Array.isArray(hit.r)) return hit.r;
  const b = `(${s},${w},${n},${e})`;
  const json = await driveOverpass(`(node[highway=speed_camera]${b};node[enforcement=maxspeed]${b};)->.a;relation[enforcement=maxspeed]${b}->.r;node(r.r:"device")->.d;(.a;.d;);out body 500;.r out body;`);
  const relLimit = new Map();
  const nodes = [];
  (json?.elements || []).forEach((el) => {
    if (el.type === "relation") {
      const lim = driveRadarLimit(el.tags?.maxspeed);
      (el.members || []).forEach((m) => {
        if (m.type === "node" && m.role === "device" && lim) relLimit.set(m.ref, lim);
      });
    } else if (el.type === "node") nodes.push(el);
  });
  const seen = new Set();
  const rows = [];
  nodes.forEach((el) => {
    const lat = Number(el.lat);
    const lng = Number(el.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || seen.has(el.id)) return;
    seen.add(el.id);
    rows.push([Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6, driveRadarLimit(el.tags?.maxspeed) || relLimit.get(el.id) || 0, el.id]);
  });
  driveRadarCacheWrite(key, rows);
  return rows;
}

// v2.81: vias dos radares que estão na rota (regra no drive-radar.js). Completa as linhas e guarda
// no mesmo cache. Falhou ou demorou = linhas como estavam (o radar avisa).
async function driveRadarRoads(rows, near, key) {
  const ask = rows.filter((r) => r[3] && !Array.isArray(r[4]) && near(r)).slice(0, 80);
  if (!ask.length) return;
  const load = driveOverpass(tobaRadarRoadsQuery(ask.map((r) => r[3]))).then((json) => {
    if (json?.remark) return; // o Overpass cortou no meio: pode faltar via
    const roads = tobaRadarRoads(json, ask.map((r) => ({ id: r[3], lat: r[0], lng: r[1] })));
    ask.forEach((r) => { r[4] = roads.get(r[3]) || []; });
    const hit = driveRadarCacheRead()[key];
    if (hit) driveRadarCacheWrite(key, rows, hit.t);
  }).catch(() => { /* sem as vias: avisa todos */ });
  let timer = null;
  await Promise.race([load, new Promise((ok) => { timer = setTimeout(ok, DRIVE_RADAR_ROADS_MS); })]);
  clearTimeout(timer);
}

// v2.81: onde a rota passa pelo radar NUMA via dele. A rota pode passar 2 vezes ali (por cima e
// por baixo da ponte): vale a passada que serve. null = nenhuma serve.
function driveRadarOnRoads(route, r, loc) {
  const headAt = (i) => driveBearing(route.coords[i], route.coords[i + 1] || route.coords[i]);
  if (r.mine || !Array.isArray(r.roads) || !r.roads.length || tobaRadarRoadOk(r.roads, headAt(loc.seg))) return loc;
  let best = null;
  for (let i = 0; i < route.coords.length - 1; i += 1) {
    const pr = driveProjectOnSegment([r.lat, r.lng], route.coords[i], route.coords[i + 1]);
    if (pr.dist > DRIVE_RADAR_NEAR_M || (best && pr.dist >= best.dist) || !tobaRadarRoadOk(r.roads, headAt(i))) continue;
    best = { seg: i, dist: pr.dist, along: route.cum[i] + pr.t * (route.cum[i + 1] - route.cum[i]) };
  }
  return best;
}

// Radares a até 18 m da linha da rota: [{ lat, lng, along, seg, limit, dirs, mine? }]
// v2.13: dentro de SP vem do Pardal (CET/DER/Inmetro + OSM, drive-radar.js) sem perguntar
// pro Overpass; fora de SP (ou Pardal fora do ar sem cópia) é o Overpass como antes. Em cima
// disso entram as ✏ marcações do Rafa (📸 tem radar / 🚫 não tem). Radar com sentido
// conhecido só vale se bate com o rumo da rota ali (pista do outro lado fica de fora).
// v2.81: o do Overpass também tem que estar numa via que serve pra rota (driveRadarRoads).
async function driveFetchRadars(route) {
  if (!route?.coords?.length || route.distance > 150000) return [];
  let s = 90;
  let w = 180;
  let n = -90;
  let e = -180;
  route.coords.forEach(([lat, lng]) => {
    s = Math.min(s, lat);
    n = Math.max(n, lat);
    w = Math.min(w, lng);
    e = Math.max(e, lng);
  });
  // caixa arredondada pra fora (0,01° ≈ 1 km): a mesma volta pra casa reaproveita o cache
  const fl = (v) => Math.floor(v * 100) / 100;
  const ce = (v) => Math.ceil(v * 100) / 100;
  const box = [fl(s - 0.003), fl(w - 0.003), ce(n + 0.003), ce(e + 0.003)];
  const hasRadarDb = typeof tobaRadarMerge === "function";
  const pardal = hasRadarDb && tobaRadarInSp(...box) ? await tobaRadarPardal() : null;
  const osm = pardal ? [] : await driveRadarsInBox(...box);
  if (hasRadarDb && osm.length) {
    const near = (r) => (driveLocateOnRoute(route, [r[0], r[1]], 0)?.dist ?? Infinity) <= DRIVE_RADAR_NEAR_M;
    await driveRadarRoads(osm, near, box.map((v) => v.toFixed(2)).join(","));
  }
  const base = osm.map(([lat, lng, lim, , roads]) => ({ lat, lng, lim: lim || 0, dirs: [], roads }));
  const all = hasRadarDb ? tobaRadarMerge(base, box, pardal, tobaRadarFixes()) : base;
  const out = [];
  all.forEach((r) => {
    let loc = driveLocateOnRoute(route, [r.lat, r.lng], 0);
    if (!loc || loc.dist > DRIVE_RADAR_NEAR_M) return;
    if (hasRadarDb) loc = driveRadarOnRoads(route, r, loc);
    if (!loc) return;
    const a = route.coords[loc.seg];
    const b = route.coords[loc.seg + 1] || a;
    if (hasRadarDb && r.dirs.length && !tobaRadarDirOk(r.dirs, driveBearing(a, b))) return;
    out.push({ lat: r.lat, lng: r.lng, along: loc.along, seg: loc.seg, limit: r.lim || 0, dirs: r.dirs || [], ...(r.mine ? { mine: r.mine } : {}) });
  });
  out.sort((a, b) => a.along - b.along);
  // dois nós do mesmo radar (ou um de cada lado) a menos de 30 m: fica um, com o limite que tiver
  return out.filter((r, i) => {
    const prev = out[i - 1];
    if (prev && r.along - prev.along < 30) {
      prev.limit = prev.limit || r.limit;
      if (r.mine && !prev.mine) prev.mine = r.mine;
      return false;
    }
    return true;
  });
}

// ⛽ Postos (amenity=fuel) num raio de até 4 km, mais perto primeiro
async function driveFetchFuel(near) {
  const json = await driveOverpass(`(node[amenity=fuel](around:4000,${near.lat},${near.lng});way[amenity=fuel](around:4000,${near.lat},${near.lng}););out center 30;`);
  return (json?.elements || []).map((el) => {
    const lat = Number(el.lat ?? el.center?.lat);
    const lng = Number(el.lon ?? el.center?.lon);
    const t = el.tags || {};
    const brand = t.brand || t.name || "Posto";
    const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ");
    return { name: t.name && t.brand && !t.name.includes(t.brand) ? `${t.brand} · ${t.name}` : `⛽ ${brand}`, address: street, lat, lng, kind: "fuel", km: driveDist([near.lat, near.lng], [lat, lng]) / 1000 };
  }).filter(driveValidPoint).sort((a, b) => a.km - b.km).slice(0, 12);
}

