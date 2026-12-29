/* =====================================================================
 * Toba Turism · 🗺️ Mapa do Toba Places (desde v1.56)
 * - Mapa de verdade dentro do app: Leaflet (fixado em 1.9.4, jsdelivr) com
 *   o mapa do OpenStreetMap nos estilos da CARTO: colorido (Voyager, padrão
 *   desde v1.60: o escuro ficava preto demais) ou escuro (Dark Matter), trocando
 *   no 🌙/☀️ da barra (preferência só deste celular, TURISM_MAP_STYLE_KEY).
 *   Desde v1.57 a CARTO exige chave: TURISM_CARTO_KEY é a chave grátis do Rafa
 *   (5 mi de tiles/mês). Ela fica pública no site (é chave de navegador); pra
 *   trocar/limitar ao domínio, painel da CARTO (Basemaps). Nunca pôr em memória.
 *   Só carrega quando a pessoa abre o 🗺️ Mapa (offline = aviso, o resto segue).
 * - v1.66: o mapa vem do TomTom (street-light / street-dark, ../../assets/toba-maps.js,
 *   tobaBaseTiles). TomTom recusou ou a cota acabou? cai sozinho na CARTO acima.
 * - Pino de cada lugar = place.lat / place.lng. De onde vem:
 *   1. link comprido do Maps (tem a coordenada dentro; turismCoordsFromUrl em places.js);
 *   2. busca automática no Nominatim (OpenStreetMap) pelo endereço ou nome + cidade,
 *      uma por vez com 1,1 s de intervalo (regra de uso do Nominatim);
 *   3. a pessoa toca no mapa onde fica ("📍 Pôr pino").
 * - Busca presa na cidade (v1.58): a cidade da lista vira uma caixa de busca e
 *   pino a mais de 80 km dela aparece como "🌍 longe" (🔎 Achar procura de novo).
 * - Bairro/região (v1.57): se o lugar não tem, vem junto da busca automática
 *   (addressdetails) ou de uma busca reversa quando a pessoa põe o pino na mão.
 * - v3.16: o mapa é um só (#mapPane) e tem dois tamanhos: pequeno (parado, abre
 *   num toque) no começo da tela e da lista, e grande (placesState.mode "map").
 *   Pino posto na mão (pinBy "mao") nunca é trocado; pino longe só sai quando a
 *   busca acha outro; sem internet a busca para e não marca "não achou".
 * - Usa funções de places.js e places-tela.js só dentro de funções (carregam depois).
 * ===================================================================== */
const TURISM_LEAFLET_CSS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
const TURISM_LEAFLET_JS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
const TURISM_CARTO_KEY = "cb1_4zv2_1_2e88aba5239e1a6ac05ddc60";
const TURISM_MAP_STYLE_KEY = "toba_turism_map_style"; // "light" | "dark" (conveniência, não é dado)


function turismMapStyle() {
  try {
    return localStorage.getItem(TURISM_MAP_STYLE_KEY) === "dark" ? "dark" : "light";
  } catch (err) {
    return "light";
  }
}
const TURISM_GEOCODE_URL = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&accept-language=pt-BR&q=";
const TURISM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=pt-BR";
const TURISM_GEOCODE_GAP_MS = 1100;
const TURISM_MAP_DEFAULT = { lat: -23.5505, lng: -46.6333, zoom: 12 }; // Praça da Sé

const placesMap = {
  promise: null,
  map: null,
  layer: null,
  me: null,
  fitFor: "", // lista + pinos do último "enquadrar"
  placingId: null,
  queue: [],
  busy: false,
  found: 0,
  tried: 0,
  lastCall: 0, // última chamada ao Nominatim (ms)
  cities: {}, // centro de cada cidade já buscada (v1.58)
};

function loadTurismLeaflet() {
  if (window.L) return Promise.resolve();
  if (!placesMap.promise) {
    placesMap.promise = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = TURISM_LEAFLET_CSS;
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = TURISM_LEAFLET_JS;
      js.onload = () => (window.L ? resolve() : reject(new Error("Leaflet sem L")));
      js.onerror = () => reject(new Error("Leaflet não carregou"));
      document.head.appendChild(js);
    }).catch((err) => {
      placesMap.promise = null; // tenta de novo na próxima
      throw err;
    });
  }
  return placesMap.promise;
}

// Desenha o mapa da tela atual. list = null: todas as listas (na cidade escolhida).
function renderPlacesMap(list) {
  const pane = document.getElementById("mapPane");
  const big = placesState.mode === "map";
  const scope = placesInScope();
  const pins = scope.filter((p) => turismHasPin(p));
  pane.hidden = !big && (!pins.length || placesMap.failed);
  pane.classList.toggle("is-big", big);
  if (pane.hidden) return;

  // Centro das cidades ainda não buscado: busca (1 vez) e redesenha pra marcar pino longe
  if (big && !placesMap.cityBusy && navigator.onLine !== false) {
    const cities = [...new Set((list ? [list] : turismDb.lists).map((l) => String(l.city || "").trim()).filter((c) => c && !(turismNorm(c) in placesMap.cities)))];
    if (cities.length) {
      placesMap.cityBusy = true;
      (async () => {
        for (const c of cities) if (!(await turismCityCenter(c))) break;
      })().finally(() => {
        placesMap.cityBusy = false;
        if (placesState.mode === "map" && cities.every((c) => turismNorm(c) in placesMap.cities)) renderAll();
      });
    }
  }
  if (!big) placesMap.placingId = null;
  const placing = placesMap.placingId ? turismFindPlace(placesMap.placingId) : null;
  if (!placing) placesMap.placingId = null;
  const missing = turismMissingPins(scope);

  const open = document.getElementById("mapOpenBtn");
  open.hidden = big;
  open.setAttribute("aria-label", `Abrir o mapa com ${pins.length} ${pins.length === 1 ? "lugar" : "lugares"}`);
  document.getElementById("mapOpenText").textContent = `🗺️ ${pins.length} no mapa`;
  document.getElementById("mapExtras").hidden = !big;
  document.getElementById("mapBar").innerHTML = !big ? "" : placing
    ? `<div class="tr-map-placing"><span>👆 Toca no mapa onde fica <b>${escapeHtml(placing.name)}</b></span><button type="button" class="chip-btn" data-click="cancelPinPlacing">Cancelar</button></div>`
    : `<button type="button" class="chip-btn tr-chip" data-click="closeMap">✕ Fechar</button>
       <button type="button" class="chip-btn tr-chip" data-click="mapLocate">📍 Cadê eu?</button>
       <button type="button" class="chip-btn tr-chip tr-map-help" data-click="mapToggleStyle" aria-label="Trocar mapa claro/escuro">${turismMapStyle() === "dark" ? "☀️" : "🌙"}</button>
       <button type="button" class="chip-btn tr-chip tr-map-help" data-click="mapHelp" aria-label="Como o mapa acha os lugares">❔</button>
       ${missing.length ? `<button type="button" class="chip-btn tr-chip is-find" data-click="mapFindAll">🔎 Achar ${missing.length} ${missing.length === 1 ? "pino" : "pinos"}</button>` : ""}`;
  document.getElementById("mapMissing").innerHTML = big && missing.length && !placing
    ? `<div class="tr-label">Fora do mapa: toca num e mostra onde fica</div>
       <div class="tr-chips is-wrap">${missing.map((p) => chipHtml({ label: `${turismKind(p.kind)?.icon || (p.status === "been" ? "✅" : "📌")} ${escapeHtml(p.name)}${turismHasPin(p) ? " 🌍 longe" : p.geoMiss ? " ❓" : ""}`, action: "mapPinPlace", data: { id: p.id } })).join("")}</div>`
    : "";

  loadTurismLeaflet()
    .then(() => {
      placesMap.failed = false;
      drawPlacesMap();
    })
    .catch(() => {
      if (placesState.mode === "map") {
        document.getElementById("placesMap").innerHTML = tobaEmpty("📡", "Mapa sem internet", "O mapa precisa de internet pra carregar. As listas funcionam normal offline.", { compact: true });
        return;
      }
      placesMap.failed = true; // sem mapa pequeno; o resto da tela segue
      pane.hidden = true;
    });
}

function drawPlacesMap() {
  const box = document.getElementById("placesMap");
  if (document.getElementById("mapPane").hidden) return;
  const big = placesState.mode === "map";
  if (!placesMap.map) {
    box.innerHTML = "";
    placesMap.map = L.map(box, { zoomControl: false, attributionControl: true }).setView([TURISM_MAP_DEFAULT.lat, TURISM_MAP_DEFAULT.lng], TURISM_MAP_DEFAULT.zoom);
    placesMap.zoom = L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" });
    placesMap.tiles = tobaBaseTiles(placesMap.map, turismMapStyle(), { cartoKey: TURISM_CARTO_KEY });
    placesMap.layer = L.layerGroup().addTo(placesMap.map);
    placesMap.map.on("click", onPlacesMapClick);
  }
  const map = placesMap.map;
  box.classList.toggle("is-placing", Boolean(placesMap.placingId));
  box.classList.toggle("is-dark", turismMapStyle() === "dark");

  // Pequeno = parado (não rouba a rolagem); grande = mexe à vontade
  let wait = 60;
  if (placesMap.big !== big) {
    if (big && !placesCalm()) wait = 320; // espera o mapa terminar de crescer
    placesMap.big = big;
    placesMap.fitFor = "";
    ["dragging", "touchZoom", "doubleClickZoom", "scrollWheelZoom", "boxZoom", "keyboard"].forEach((h) => map[h] && map[h][big ? "enable" : "disable"]());
    if (big) placesMap.zoom.addTo(map);
    else placesMap.zoom.remove();
    box.inert = !big;
  }

  const scope = placesInScope();
  const pins = scope.filter((p) => turismHasPin(p));
  let near = pins.filter((p) => !turismFarPin(p)); // enquadra sem o pino perdido
  if (!big && near.length > 2) {
    // Pequeno: uma viagem em outra cidade não espreme o resto; fica onde tem mais lugar
    const mid = { lat: turismMedian(near.map((p) => p.lat)), lng: turismMedian(near.map((p) => p.lng)) };
    const core = near.filter((p) => turismKm(mid, p) <= 40);
    if (core.length > near.length / 2) near = core;
  }
  const firstDraw = !placesMap.seen;
  placesMap.seen = placesMap.seen || new Set();
  placesMap.layer.clearLayers();
  pins.forEach((p) => {
    const kind = turismKind(p.kind);
    const been = p.status === "been";
    const fresh = !firstDraw && !placesMap.seen.has(p.id);
    placesMap.seen.add(p.id);
    const icon = L.divIcon({
      className: "tr-pin-wrap",
      html: `<span class="tr-pin${been ? " is-been" : ""}${fresh ? " is-new" : ""}"><i>${kind ? kind.icon : been ? "✅" : "📌"}</i></span>`,
      iconSize: big ? [34, 34] : [26, 26],
      iconAnchor: big ? [17, 34] : [13, 26],
    });
    L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name, keyboard: big })
      .on("click", (ev) => {
        if (placesMap.placingId) onPlacesMapClick(ev); // pondo pino em cima de outro lugar também vale
        else openPlace({ dataset: { id: p.id } });
      })
      .addTo(placesMap.layer);
  });
  drawPlacesMe();

  // Enquadra quando muda o que o mapa mostra (ou o tamanho dele)
  const fitKey = `${big}:${near.map((p) => `${p.id}${p.lat}`).join()}`;
  clearTimeout(placesMap.fitTimer);
  placesMap.fitTimer = setTimeout(() => {
    map.invalidateSize({ pan: false });
    if (placesMap.fitFor === fitKey || placesMap.placingId) return;
    placesMap.fitFor = fitKey;
    const anchor = turismListAnchor(turismFindList(placesState.listId));
    const animate = big && !placesCalm();
    if (near.length === 1) map.setView([near[0].lat, near[0].lng], big ? 15 : 14, { animate });
    else if (near.length > 1) map.fitBounds(L.latLngBounds(near.map((p) => [p.lat, p.lng])), { paddingTopLeft: big ? [36, 48] : [24, 34], paddingBottomRight: big ? [36, 36] : [24, 14], maxZoom: 15, animate });
    else if (anchor) map.setView([anchor.lat, anchor.lng], 12, { animate });
  }, wait);
}

// Bolinha azul: tu
function drawPlacesMe() {
  const me = placesHere();
  if (placesMap.me) placesMap.me.remove();
  placesMap.me = me ? L.circleMarker([me.lat, me.lng], { radius: 8, color: "#fff", weight: 2, fillColor: "#58a6ff", fillOpacity: 1, interactive: false }).addTo(placesMap.map) : null;
}

function onPlacesMapClick(ev) {
  const p = placesMap.placingId ? turismFindPlace(placesMap.placingId) : null;
  if (!p) return;
  const copy = JSON.parse(JSON.stringify(p));
  if (!turismCommit(() => {
    p.lat = Math.round(ev.latlng.lat * 1e6) / 1e6;
    p.lng = Math.round(ev.latlng.lng * 1e6) / 1e6;
    p.geoMiss = false;
    p.pinBy = "mao"; // foi a pessoa que pôs: a busca nunca mais troca
  })) return;
  placesMap.placingId = null;
  placesMap.queue = placesMap.queue.filter((x) => x !== p.id);
  placesMap.seen?.delete(p.id); // o pino cai no lugar
  offerPlacesUndo(`📍 Pino do ${p.name} no lugar`, () => putPlaceBack(copy));
  placesMap.fitFor = ""; // reenquadra
  renderAll();
  if (!p.region) turismRegionFromPin(p.id);
}

// Pino posto na mão e lugar sem bairro: pergunta pro OpenStreetMap qual é
async function turismRegionFromPin(id) {
  const p = turismFindPlace(id);
  if (!p || !turismHasPin(p) || navigator.onLine === false) return;
  try {
    const region = turismRegionFromOsm((await turismNominatim(`${TURISM_REVERSE_URL}&lat=${p.lat}&lon=${p.lng}`))?.address);
    const fresh = turismFindPlace(id);
    if (!region || !fresh || fresh.region) return;
    if (turismCommit(() => {
      fresh.region = region;
    })) {
      tobaToast(`🏘️ ${fresh.name}: ${region}`.slice(0, 60));
      renderAll();
    }
  } catch (err) {
    /* sem internet: fica sem bairro, a pessoa põe na mão */
  }
}

// Endereço do Nominatim → bairro (no Brasil o bairro vem em "suburb")
function turismRegionFromOsm(addr) {
  if (!addr || typeof addr !== "object") return "";
  return String(addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || addr.borough || "").trim().slice(0, 40);
}

function startPinPlacing(id) {
  hidePlacesUndo();
  placesMap.placingId = String(id);
  tobaToast("👆 Toca no mapa onde fica");
  renderAll();
}

function mapPinPlace(el) {
  startPinPlacing(el.dataset.id);
}

function cancelPinPlacing() {
  placesMap.placingId = null;
  renderAll();
}

function mapLocate() {
  tobaToast("📡 Procurando tu...");
  placesLocate((me) => {
    placesState.hint = me; // só mostra: quem muda a ordem é o 📍 Perto de mim
    if (!placesMap.map || !window.L) return;
    drawPlacesMe();
    placesMap.map.setView([me.lat, me.lng], 15);
  });
}

/* ---------------------------------------------------------------------
 * Busca automática do pino (Nominatim / OpenStreetMap)
 * v1.58: a busca fica presa perto da cidade da lista (ou dos outros pinos).
 * Antes "Café X, São Paulo" achava a freguesia "São Paulo" de Lisboa 🇵🇹.
 * ------------------------------------------------------------------- */
const TURISM_BOX_DEG = 0.6; // caixa de busca em volta da cidade (~65 km)

function turismGeocodeQueries(p) {
  const list = turismFindList(p.listId);
  const city = String(list?.city || "").trim();
  const out = [];
  if (p.address) out.push(p.address);
  if (p.region) out.push([p.name, p.region, city].filter(Boolean).join(", "));
  out.push(city ? `${p.name}, ${city}` : p.name);
  if (p.address) out.push(`${p.name}, ${p.address}`);
  return [...new Set(out.filter(Boolean))];
}

const turismSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Toda chamada ao Nominatim passa aqui: no máximo 1 por 1,1 s (regra de uso)
async function turismNominatim(url) {
  const wait = placesMap.lastCall + TURISM_GEOCODE_GAP_MS - Date.now();
  placesMap.lastCall = Date.now() + Math.max(0, wait);
  if (wait > 0) await turismSleep(wait);
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function turismGeocodeQuery(q, box, extra = "") {
  const area = box ? `&bounded=1&viewbox=${[box.west, box.north, box.east, box.south].map((x) => x.toFixed(4)).join(",")}` : "";
  const data = await turismNominatim(TURISM_GEOCODE_URL + encodeURIComponent(q) + area + extra);
  const hit = Array.isArray(data) ? data[0] : null;
  const lat = Number(hit?.lat);
  const lng = Number(hit?.lon);
  return Number.isFinite(lat) && Number.isFinite(lng) && hit ? { lat, lng, region: turismRegionFromOsm(hit.address) } : null;
}

// Centro da cidade da lista (busca 1 vez por cidade e guarda na memória)
async function turismCityCenter(city) {
  const key = turismNorm(city);
  if (!key) return null;
  if (!(key in placesMap.cities)) {
    try {
      // featureType=city: "São Paulo" = a cidade (não o estado nem a freguesia de Lisboa)
      placesMap.cities[key] = (await turismGeocodeQuery(city, null, "&featureType=city")) || (await turismGeocodeQuery(city, null));
    } catch (err) {
      return null; // sem internet: tenta de novo depois
    }
  }
  return placesMap.cities[key];
}

// Onde a lista "mora": centro da cidade; sem cidade, o meio dos pinos (3+)
function turismListAnchor(list) {
  const key = turismNorm(list?.city);
  if (key && placesMap.cities[key]) return placesMap.cities[key];
  const pins = placesOfList(list?.id).filter((p) => turismHasPin(p));
  if (pins.length < 3) return null;
  return { lat: turismMedian(pins.map((p) => p.lat)), lng: turismMedian(pins.map((p) => p.lng)) };
}

// Pino da busca que foi parar longe da cidade da lista (ex.: Portugal numa lista de SP).
// Posto na mão ou vindo do link do Maps é de confiança: longe ou não, fica.
function turismFarPin(p) {
  if (!turismHasPin(p) || p.pinBy === "mao" || turismCoordsFromUrl(p.url)) return false;
  const anchor = turismListAnchor(turismFindList(p.listId));
  return Boolean(anchor && turismKm(anchor, p) > PLACES_FAR_KM);
}

// Põe na fila (sem repetir) e roda uma de cada vez
function turismGeocodeOne(place) {
  if (!place || turismHasPin(place) || navigator.onLine === false) return;
  if (!placesMap.queue.includes(place.id)) placesMap.queue.push(place.id);
  runTurismGeocodeQueue();
}

async function runTurismGeocodeQueue() {
  if (placesMap.busy) return;
  placesMap.busy = true;
  let offline = false;
  while (placesMap.queue.length && !offline) {
    const id = placesMap.queue.shift();
    const p = turismFindPlace(id);
    if (!p || (turismHasPin(p) && !turismFarPin(p))) continue;
    const list = turismFindList(p.listId);
    if (list?.city) await turismCityCenter(list.city);
    const anchor = turismListAnchor(list);
    const box = anchor ? { west: anchor.lng - TURISM_BOX_DEG, east: anchor.lng + TURISM_BOX_DEG, north: anchor.lat + TURISM_BOX_DEG, south: anchor.lat - TURISM_BOX_DEG } : null;
    let coords = null;
    for (const q of turismGeocodeQueries(p)) {
      try {
        coords = await turismGeocodeQuery(q, box);
      } catch (err) {
        offline = true; // caiu a internet (ou a busca recusou): isso não é "não achei"
        break;
      }
      if (coords && anchor && turismKm(anchor, coords) > PLACES_FAR_KM) coords = null;
      if (coords) break;
    }
    if (offline) break;
    const fresh = turismFindPlace(id); // o banco pode ter mudado no meio
    if (!fresh || (turismHasPin(fresh) && !turismFarPin(fresh))) continue;
    placesMap.tried += 1;
    const saved = turismCommit(() => {
      if (!coords) {
        fresh.geoMiss = true; // pino longe continua onde tava até achar outro
        return;
      }
      Object.assign(fresh, { lat: coords.lat, lng: coords.lng, geoMiss: false });
      if (!fresh.region && coords.region) fresh.region = coords.region;
    });
    if (!saved) break;
    if (coords) placesMap.found += 1;
    if (!placesState.listId || placesState.listId === fresh.listId) renderKeepScroll("#filterChips", renderAll);
  }
  if (offline) placesMap.queue = [];
  placesMap.busy = false;
  if (offline && placesState.mode === "map") tobaToast("📡 A busca caiu. Tenta de novo daqui a pouco");
  else if (placesMap.tried > 1) {
    const { found, tried } = placesMap;
    tobaToast(found === tried ? `🔎 Achei os ${tried} pinos!` : `🔎 Achei ${found} de ${tried}. O resto: toca e põe no mapa 👆`);
  }
  placesMap.found = 0;
  placesMap.tried = 0;
}

// Sem pino ou com pino longe da cidade (esses voltam pra busca no 🔎 Achar)
function turismMissingPins(places) {
  return places.filter((p) => !turismHasPin(p) || turismFarPin(p));
}

function mapFindAll() {
  if (navigator.onLine === false) {
    showPageMessage("Precisa de internet pra procurar os lugares no mapa.", { title: "Sem internet", icon: "📡" });
    return;
  }
  const missing = turismMissingPins(placesInScope());
  if (!missing.length) return;
  missing.forEach((p) => {
    if (!placesMap.queue.includes(p.id)) placesMap.queue.push(p.id);
  });
  tobaToast(`🔎 Procurando ${missing.length} ${missing.length === 1 ? "lugar" : "lugares"}... (1 por segundo)`);
  runTurismGeocodeQueue();
}

// ❔ da barra do mapa (v1.58): de onde vem cada pino e o que fazer quando erra
// 🌙/☀️: mapa colorido (padrão) ou escuro
function mapToggleStyle() {
  const next = turismMapStyle() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(TURISM_MAP_STYLE_KEY, next);
  } catch (err) {
    /* sem storage: troca só agora */
  }
  if (placesMap.tiles) placesMap.tiles.tobaSetStyle(next);
  document.getElementById("placesMap").classList.toggle("is-dark", next === "dark");
  renderAll();
}

function mapHelp() {
  const list = turismFindList(placesState.listId);
  const city = list?.city ? `de ${list.city}` : "da lista";
  showPageMessage([
    "🔗 Link comprido do Maps (o do PC, com @-23,5... no meio): o pino já vem certinho.",
    `🔗 Link curto (maps.app.goo.gl, do "Copiar link"): não tem endereço dentro, e o Google não deixa site nenhum abrir pra ler. Aí o Toba procura o nome perto ${list?.city ? city : `da cidade ${city}`} (uns 65 km em volta).`,
    "📤 No Maps, Compartilhar › Toba: vem nome + endereço, a busca acerta muito mais.",
    "🏘️ Anotar o bairro também ajuda a busca.",
    "❔ Sem pino: a busca não achou. Toca no nome embaixo do mapa e depois no lugar certo.",
    "🌍 Longe: pino a mais de 80 km da cidade da lista. Toca em 🔎 Achar que ele procura de novo. O que tu pôs na mão ele não troca.",
    "✏️ Pino no lugar errado? Abre o lugar › 📍 Ajustar no mapa.",
  ].join("\n\n"), { title: "Como o mapa acha os lugares", icon: "🗺️" });
}

tobaActions({
  mapHelp,
  mapToggleStyle,
  mapLocate,
  mapFindAll,
  mapPinPlace,
  cancelPinPlacing,
});
