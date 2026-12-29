/* =====================================================================
 * Toba Drive · 🧭 tela do Toba Drive (desde v1.65; era navegar.js até a v1.82)
 * Telas (mesmo HTML):
 *   "pick"    escolher o destino (busca, ⭐ favoritos, 📌 Toba Places, recentes)
 *   "choose"  mapa: toca onde quer ir
 *   "preview" rota desenhada + resumo + 🚀 Partiu
 *   "nav"     navegando: faixa da manobra, voz, GPS seguindo, recálculo
 *   "done"    chegou (ou encerrou): resumo da viagem
 * GPS: navigator.geolocation.watchPosition (só com a página aberta: navegador
 * não deixa site usar GPS com a tela apagada, por isso a tela acesa).
 * Abrir já com destino: TobaDrive.html?lat=-23.5&lng=-46.6&name=Café
 * Só LÊ o TOBA_TURISM_DB (destinos do Toba Places); grava só o TOBA_DRIVE_DB.
 * v1.66: mora dentro do Toba Racing (‹ volta pro hub do Racing). Mapa e rota
 * do TomTom (assets/toba-maps.js + drive-route.js), 🚦 camada de trânsito e,
 * navegando com rota TomTom, confere o trânsito a cada DRIVE_TRAFFIC_CHECK_MS:
 * atualiza a chegada e troca de caminho se o novo poupar DRIVE_SWAP_SAVE_S+.
 * v1.67: 🎨 Personalizar (carango no lugar da seta + cor da rota; carangos
 * especiais destravam com as conquistas dv-* do Perfil) e viagem guarda etaS
 * (previsão no Partiu) pras conquistas de tempo. toba-player.js carregado aqui:
 * chegou, o Perfil confere as conquistas na hora.
 * v1.68: modo dirigir ULTRA em js/drive-game.js (visual de jogo, velocímetro,
 * copiloto, radar, fantasma, resumo, posto, Places). Aqui só os ganchos:
 * gameStart (Partiu), gameTick (navTick), gameTripExtras (finishTrip), gameStop.
 * v1.70: só Mapbox 3D; carango 3D/no chão grudado na linha da rota (nav.carView);
 * 🎨 abre até navegando (troca carango, cor e velocímetro no meio da rota);
 * 🚦 trânsito ao vivo da cidade (Mapbox Traffic) + lentidão real do TomTom.
 * v1.77 (pedidos da Milena): rota sobrevive ao celular bloqueado. A viagem em
 * andamento fica guardada em DRIVE_ACTIVE_KEY (localStorage, a cada ~5 s); se a
 * página reabrir (Android matou o app, tela bloqueou e recarregou) ela volta
 * sozinha com rota nova daqui até o destino, sem perder km nem o começo da
 * viagem. No APK 1.6+ o TobaNative.navKeepAlive liga um serviço em primeiro
 * plano + GPS nativo (onTobaNativeFix) e a voz nativa enquanto a tela está
 * apagada. 🏁 Cheguei só nos últimos DRIVE_ARRIVE_BTN_M. Bolinha de skin
 * (nextVehicle) ao lado do 3D/2D.
 * v1.78 (APK 1.7): rota junta com o Android Auto, estilo Waze. Começou rota no
 * carro? window.onTobaAutoRoute chega aqui e o celular segue a mesma rota (e o
 * inverso: o Partiu daqui manda pro carro por TobaNative.autoRoute). Com o carro
 * navegando, quem fala é o carro (driveSpeak fica mudo, driveAutoNavigating).
 * ===================================================================== */
const DRIVE_FAV_EMOJIS = ["🏠", "💼", "❤️", "☕", "🏋️", "🛒", "🍻", "🐾", "⭐"];
const DRIVE_GPS_TIMEOUT_MS = 20000;
const DRIVE_ARRIVE_M = 35;
// v1.73: 🏁 Cheguei aparecia faltando 1,5 km; v1.77: só no finalzinho (Milena: "aparece muito antes")
const DRIVE_ARRIVE_BTN_M = 250;
// v1.77: viagem em andamento (pra voltar depois que o celular bloqueia / o app recarrega)
const DRIVE_ACTIVE_KEY = "toba_drive_active";
const DRIVE_ACTIVE_SAVE_MS = 5000;
const DRIVE_RESUME_MAX_MS = 3 * 60 * 60 * 1000; // mais velha que 3 h = viagem encerrada (guarda o que rodou)
const DRIVE_GPS_STALE_MS = 12000;
const DRIVE_TRAFFIC_CHECK_MS = 5 * 60 * 1000;
const DRIVE_SWAP_SAVE_S = 180;

const nav = {
  mode: "pick",
  dest: null, // { name, address, lat, lng, placeId? }
  route: null,
  routeId: 0,
  pos: null, // { lat, lng, acc, speed (m/s), heading, at }
  posAt: 0, // v1.77: relógio do aparelho na última leitura (pra saber se o GPS travou)
  activeSavedAt: 0, // v1.77: última vez que a viagem foi pro DRIVE_ACTIVE_KEY
  watchId: null,
  gpsError: "",
  seg: 0,
  along: 0,
  offCount: 0,
  lastReroute: 0,
  rerouting: false,
  spoken: {},
  follow: true,
  map: null, // v1.69: objeto do drive-map.js (Mapbox 3D), nunca mapboxgl.* direto
  carView: null, // v1.70: onde o carango aparece { lat, lng, heading } (grudado na rota navegando)
  mapPromise: null,
  lastTrafficCheck: 0,
  trip: null, // { startedAt, km, last: [lat, lng] }
  result: null, // resumo do "done"
  placesListId: "",
  resuming: null, // v1.77: viagem guardada esperando rota nova (DRIVE_ACTIVE_KEY)
  searchSeq: 0,
  waiters: [],
  favEmoji: "⭐",
  autoQuiet: false, // v1.78: mudança que veio do Android Auto (não manda de volta pro carro)
};

/* ---------------------------------------------------------------------
 * GPS
 * ------------------------------------------------------------------- */
function startGps() {
  if (nav.watchId !== null) return;
  if (!("geolocation" in navigator)) {
    nav.gpsError = "Esse navegador não tem GPS.";
    renderGpsStatus();
    return;
  }
  nav.watchId = navigator.geolocation.watchPosition(onFix, onGpsError, {
    enableHighAccuracy: true,
    maximumAge: 1000,
    timeout: DRIVE_GPS_TIMEOUT_MS,
  });
  renderGpsStatus();
}

function onGpsError(err) {
  if (err && err.code === 1) {
    nav.gpsError = tobaIsApp()
      ? "Sem permissão de localização. No celular: Configurações › Apps › Toba › Permissões › Localização › Permitir durante o uso."
      : "Sem permissão de localização. Libera no cadeado da barra de endereço (Chrome › Permissões › Local).";
    if (nav.watchId !== null) navigator.geolocation.clearWatch(nav.watchId);
    nav.watchId = null;
  } else if (!nav.pos) {
    nav.gpsError = "Procurando o GPS... (céu aberto ajuda)";
  }
  nav.waiters.splice(0).forEach((w) => w(null));
  renderGpsStatus();
}

// v1.77: GPS nativo do APK (tela apagada: o WebView não entrega GPS pra página escondida)
window.onTobaNativeFix = function onTobaNativeFix(f) {
  if (!f || !Number.isFinite(Number(f.lat)) || !Number.isFinite(Number(f.lng))) return;
  // com a página na tela o GPS do próprio WebView já chega: o nativo só cobre a tela apagada
  if (!document.hidden && nav.pos && Date.now() - nav.posAt < DRIVE_GPS_STALE_MS) return;
  const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  onFix({
    coords: { latitude: Number(f.lat), longitude: Number(f.lng), accuracy: num(f.acc) ?? 30, speed: num(f.speed), heading: num(f.heading) },
    timestamp: num(f.at) || Date.now(),
  });
};

// v1.77: voltou pra tela (desbloqueou o celular): GPS parado há tempo = liga de novo
function wakeGps() {
  if (!nav.watchId && nav.watchId !== 0) {
    startGps();
    return;
  }
  if (nav.posAt && Date.now() - nav.posAt > DRIVE_GPS_STALE_MS) {
    try {
      navigator.geolocation.clearWatch(nav.watchId);
    } catch (err) {
      /* já parado */
    }
    nav.watchId = null;
    startGps();
  }
}

function onFix(p) {
  const c = p.coords;
  const prev = nav.pos;
  const here = [c.latitude, c.longitude];
  let speed = Number.isFinite(c.speed) && c.speed !== null ? c.speed : null;
  let heading = Number.isFinite(c.heading) && c.heading !== null ? c.heading : null;
  if (prev) {
    const moved = driveDist([prev.lat, prev.lng], here);
    const dt = (p.timestamp - prev.at) / 1000;
    // Alguns aparelhos mandam speed 0 andando: confia na conta quando andou de verdade
    if (dt > 0.5 && (speed === null || (speed === 0 && moved / dt > 2 && Number(c.accuracy) <= 40))) speed = moved / dt;
    if (heading === null && moved > 6) heading = driveBearing([prev.lat, prev.lng], here);
    if (heading === null) heading = prev.heading;
  }
  nav.pos = { lat: here[0], lng: here[1], acc: Number(c.accuracy) || 999, speed: Math.max(0, speed || 0), heading, at: p.timestamp || Date.now() };
  nav.posAt = Date.now();
  nav.gpsError = "";
  nav.waiters.splice(0).forEach((w) => w(nav.pos));
  renderGpsStatus();
  drawCar();
  if (nav.mode === "nav") navTick();
  // v1.83: popup do Places aberto e chegou o 1º GPS -> mostra as distâncias
  if (!prev && nav.mode === "pick") renderPick(); // v3.26: as distâncias só apareciam reabrindo a tela
  if (!prev && document.getElementById("placesSheet")?.classList.contains("active")) renderPlacesSheet();
}

// Espera a 1ª posição (ou desiste em ms)
function waitForFix(ms = 15000) {
  if (nav.pos) return Promise.resolve(nav.pos);
  startGps();
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(nav.pos), ms);
    nav.waiters.push((pos) => {
      clearTimeout(timer);
      resolve(pos);
    });
  });
}

function renderGpsStatus() {
  const box = document.getElementById("gpsStatus");
  if (!box) return;
  if (nav.gpsError) box.innerHTML = `<span class="dv-gps-dot is-bad"></span>${escapeHtml(nav.gpsError)}`;
  else if (nav.pos) box.innerHTML = `<span class="dv-gps-dot is-ok"></span>GPS na mão (±${Math.round(nav.pos.acc)} m)`;
  else if (nav.watchId !== null) box.innerHTML = `<span class="dv-gps-dot"></span>Procurando o GPS...`;
  else box.innerHTML = `<span class="dv-gps-dot"></span>O GPS liga quando tu escolher o destino`;
}

/* ---------------------------------------------------------------------
 * Tela 1: escolher destino
 * ------------------------------------------------------------------- */
function readTurismForDrive() {
  try {
    const db = JSON.parse(localStorage.getItem("TOBA_TURISM_DB") || "null");
    return {
      lists: Array.isArray(db?.lists) ? db.lists : [],
      places: Array.isArray(db?.places) ? db.places : [],
    };
  } catch (err) {
    return { lists: [], places: [] };
  }
}

function drivePlacePin(p) {
  if (Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && p.lat !== null && p.lng !== null) return { lat: Number(p.lat), lng: Number(p.lng) };
  const fromUrl = typeof turismCoordsFromUrl === "function" ? turismCoordsFromUrl(p.url) : null;
  return fromUrl && driveValidPoint(fromUrl) ? fromUrl : null;
}

function chip(label, action, data = {}, extra = "") {
  const attrs = Object.entries(data).map(([k, v]) => ` data-${k}="${escapeHtml(String(v))}"`).join("");
  return `<button type="button" class="chip-btn dv-chip${extra}" data-click="${action}"${attrs}>${label}</button>`;
}

function kmFromHere(p) {
  if (!nav.pos) return "";
  const km = driveDist([nav.pos.lat, nav.pos.lng], [p.lat, p.lng]);
  return driveFormatDist(km);
}

function renderPick() {
  if (typeof renderFuelBanner === "function") renderFuelBanner();
  if (typeof renderCarBox === "function") renderCarBox(); // v2.39: 🚘 carro navegando + 🛠️ (drive-tools.js)
  renderReports(); // v2.14: 📍 marcados no Android Auto
  renderUsual(); // v3.26: pra onde tu costuma ir nessa hora (drive-tela.js)
  renderFavTiles();

  // 📌 Toba Places (v1.83): um card por lista; tocar abre o popup com os lugares
  const t = readTurismForDrive();
  const lists = t.lists.filter((l) => t.places.some((p) => String(p.listId) === String(l.id)));
  document.getElementById("placesTitle").hidden = !lists.length;
  document.getElementById("placesLists").innerHTML = lists.map((l) => {
    const mine = t.places.filter((p) => String(p.listId) === String(l.id));
    const been = mine.filter((p) => p.status === "been").length;
    const want = mine.length - been;
    const sub = [want ? `📌 ${want} pra ir` : "", been ? `✅ ${been}` : "", l.city ? escapeHtml(l.city) : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="dv-pl-card" data-click="openPlacesList" data-id="${escapeHtml(String(l.id))}">
      <span class="dv-pl-emoji">${escapeHtml(l.emoji || "📍")}</span>
      <span class="dv-pl-text"><b>${escapeHtml(l.name)}</b><small>${sub}</small></span>
      <span class="dv-pl-count">${mine.length}</span>
    </button>`;
  }).join("");

  // 🕘 Recentes
  const recent = driveDb.recent;
  document.getElementById("clearRecentBtn").hidden = !recent.length;
  document.getElementById("recentList").innerHTML = recent.length
    ? recent.map((r, i) => `
      <div class="toba-list-item" role="button" tabindex="0" data-click="goRecent" data-index="${i}">
        <span class="dv-item-text"><b>${escapeHtml(r.name)}</b>${r.address ? `<small>${escapeHtml(r.address)}</small>` : ""}</span>
        <span class="dv-item-km">${kmFromHere(r)}</span>
      </div>`).join("")
    : tobaEmpty("🛣️", "Nenhum destino ainda", "Busca um endereço aí em cima ou escolhe no mapa.", { compact: true });
}

async function searchSubmit() {
  const q = document.getElementById("driveQuery").value.trim();
  const box = document.getElementById("searchResults");
  if (q.length < 3) {
    box.innerHTML = "";
    return;
  }
  if (navigator.onLine === false) {
    box.innerHTML = tobaEmpty("📡", "Sem internet", "A busca de endereço precisa de rede.", { compact: true });
    return;
  }
  document.getElementById("driveQuery").blur();
  startGps();
  const seq = ++nav.searchSeq;
  box.innerHTML = `<div class="dv-hint">🔎 Procurando...</div>`;
  try {
    const rows = await driveSearchPlaces(q, nav.pos);
    if (seq !== nav.searchSeq) return;
    if (nav.pos) rows.sort((a, b) => a.km - b.km);
    nav.results = rows;
    box.innerHTML = rows.length
      ? `<div class="toba-list dv-results">${rows.map((r, i) => `
        <div class="toba-list-item" role="button" tabindex="0" data-click="goResult" data-index="${i}">
          <span class="dv-item-text"><b>${escapeHtml(r.name)}</b>${r.address ? `<small>${escapeHtml(r.address)}</small>` : ""}</span>
          <span class="dv-item-km">${kmFromHere(r)}</span>
        </div>`).join("")}</div>`
      : tobaEmpty("🤷", "Não achei", "Tenta com número e bairro (Rua X, 123, Pinheiros) ou escolhe no mapa.", { compact: true });
  } catch (err) {
    if (seq !== nav.searchSeq) return;
    box.innerHTML = tobaEmpty("😵", "A busca não respondeu", "Tenta de novo em uns segundos.", { compact: true });
  }
}

function goResult(el) {
  const r = nav.results?.[Number(el.dataset.index)];
  if (r) setDestination(r);
}

function goRecent(el) {
  const r = driveDb.recent[Number(el.dataset.index)];
  if (r) setDestination(r);
}

function goFav(el) {
  const f = driveDb.favorites.find((x) => x.id === el.dataset.id);
  if (f) setDestination({ name: f.name, address: f.address, lat: f.lat, lng: f.lng });
}

// 📌 Popup de uma lista do Toba Places (v1.83): quero ir primeiro (mais perto em cima
// quando tem GPS), depois os que já foi. Tocar no lugar = rota.
function drivePlaceRow(p) {
  const pin = drivePlacePin(p);
  const icon = (typeof turismKind === "function" && turismKind(p.kind)?.icon) || "📍";
  const where = p.region || p.address || "";
  const rating = p.status === "been" && typeof turismRating === "function" ? turismRating(p.rating) : null;
  const note = rating ? `${rating.icon} ${escapeHtml(rating.label)}` : "";
  const right = !pin ? "🔎" : nav.pos ? driveFormatDist(driveDist([nav.pos.lat, nav.pos.lng], [pin.lat, pin.lng])) : "›";
  return `<div class="toba-list-item dv-pl-place${p.status === "been" ? " is-been" : ""}" role="button" tabindex="0" data-click="goPlace" data-id="${escapeHtml(String(p.id))}">
      <span class="dv-pl-kind">${icon}</span>
      <span class="dv-item-text"><b>${escapeHtml(p.name)}</b>${where || note ? `<small>${[escapeHtml(where), note].filter(Boolean).join(" · ")}</small>` : ""}</span>
      <span class="dv-item-km">${right}</span>
    </div>`;
}

function renderPlacesSheet() {
  const t = readTurismForDrive();
  const list = t.lists.find((l) => String(l.id) === nav.placesListId);
  if (!list) return false;
  const mine = t.places.filter((p) => String(p.listId) === String(list.id));
  const distOf = (p) => {
    const pin = drivePlacePin(p);
    return pin && nav.pos ? driveDist([nav.pos.lat, nav.pos.lng], [pin.lat, pin.lng]) : Infinity;
  };
  const byNear = (a, b) => distOf(a) - distOf(b) || String(a.name).localeCompare(String(b.name));
  const want = mine.filter((p) => p.status !== "been").sort(byNear);
  const been = mine.filter((p) => p.status === "been").sort(byNear);
  document.getElementById("placesSheetTitle").textContent = `${list.emoji || "📍"} ${list.name}`;
  document.getElementById("placesSheetSub").textContent = [list.city, `${mine.length} ${mine.length === 1 ? "lugar" : "lugares"}`].filter(Boolean).join(" · ");
  document.getElementById("placesSheetBody").innerHTML =
    (want.length ? `<div class="section-title">📌 Quero ir</div><div class="toba-list">${want.map(drivePlaceRow).join("")}</div>` : "")
    + (been.length ? `<div class="section-title">✅ Já fui</div><div class="toba-list">${been.map(drivePlaceRow).join("")}</div>` : "")
    + `<p class="dv-hint">Toca no lugar e o Toba Drive já traça a rota 🏁. 🔎 = sem pino no Places, aí eu procuro pelo nome.</p>`;
  return true;
}

function openPlacesList(el) {
  nav.placesListId = String(el.dataset.id);
  startGps(); // pra mostrar a distância de cada lugar
  if (renderPlacesSheet()) openTobaModal("placesSheet");
}

function goPlace(el) {
  const t = readTurismForDrive();
  const p = t.places.find((x) => String(x.id) === String(el.dataset.id));
  if (!p) return;
  closeTobaModal("placesSheet");
  const pin = drivePlacePin(p);
  if (pin) {
    setDestination({ name: p.name, address: p.address || p.region || "", lat: pin.lat, lng: pin.lng, placeId: p.id });
    return;
  }
  // Sem pino: joga na busca (nome + cidade da lista)
  const list = t.lists.find((l) => String(l.id) === String(p.listId));
  document.getElementById("driveQuery").value = [p.name, p.address || p.region, list?.city].filter(Boolean).join(", ");
  tobaToast("🔎 Sem pino no Places, procurando pelo nome");
  searchSubmit();
}

function clearRecent() {
  const before = driveDb.recent;
  driveDb.recent = [];
  const ok = saveDriveDb({ silent: true });
  renderPick();
  if (ok) driveUndoBar("🧹 Recentes limpos", { recent: before }, renderPick);
}

// v3.26: apagou? dá pra desfazer por uns segundos (no lugar do "tem certeza?").
// keys = { lista do driveDb: como ela estava }
function driveUndoBar(text, keys, after) {
  const bar = document.getElementById("driveUndoBar");
  bar.querySelector("span").textContent = text;
  bar.hidden = false;
  clearTimeout(nav.undoTimer);
  nav.undo = { keys, after };
  nav.undoTimer = setTimeout(() => {
    bar.hidden = true;
    nav.undo = null;
  }, 7000);
}

function driveUndo() {
  const u = nav.undo;
  nav.undo = null;
  clearTimeout(nav.undoTimer);
  document.getElementById("driveUndoBar").hidden = true;
  if (!u) return;
  Object.assign(driveDb, u.keys);
  saveDriveDb({ silent: true });
  u.after();
}

/* ---------------------------------------------------------------------
 * Mapa (uma instância só, que mora no #routeView)
 * ------------------------------------------------------------------- */
async function ensureMap() {
  if (nav.map) return nav.map;
  if (!nav.mapPromise) {
    nav.mapPromise = (async () => {
      const box = document.getElementById("driveMap");
      box.innerHTML = "";
      const start = nav.pos ? [nav.pos.lat, nav.pos.lng] : [-23.5505, -46.6333];
      const map = await driveCreateMap(box, start, nav.pos ? 15 : 12);
      map.onClick(onMapClick);
      map.onDragStart(() => {
        if (nav.mode !== "nav") return;
        nav.follow = false;
        document.getElementById("recenterBtn").hidden = false;
        if (typeof gameApplyView === "function") gameApplyView();
      });
      nav.map = map;
      renderStyleBtn();
      renderTrafficBtn();
      return map;
    })().catch((err) => {
      nav.mapPromise = null;
      throw err;
    });
  }
  return nav.mapPromise;
}

// v1.70: o carango mora dentro do mapa (modelo 3D ou emoji no chão). Navegando e
// perto da linha (até 25 m ou a precisão do GPS), ele anda EM CIMA da rota, virado
// pro sentido dela: some aquele carango flutuando no meio do quarteirão.
function drawCar() {
  if (!nav.pos) return;
  let ll = [nav.pos.lat, nav.pos.lng];
  let heading = nav.pos.heading;
  const r = nav.route;
  if (nav.mode === "nav" && r && !nav.rerouting) {
    const loc = navSnap(); // v2.13: com rumo e continuidade (viaduto/trevo)
    if (loc && loc.dist <= Math.max(25, Math.min(nav.pos.acc, 45))) {
      const p = drivePointAlong(r, loc.seg, loc.along);
      if (p) {
        ll = p;
        // parado a bússola pula: usa o sentido da rota; andando também (é o que o motorista vê)
        heading = driveBearing(r.coords[loc.seg], r.coords[loc.seg + 1]);
      }
    }
  }
  nav.carView = { lat: ll[0], lng: ll[1], heading };
  if (nav.map) nav.map.car(ll, heading, currentVehicle(), currentRouteColor(), nav.mode === "nav");
}

// v2.13: onde o carro tá na rota, com RUMO e CONTINUIDADE (driveSnapOnRoute). Antes era só
// o ponto mais perto: no trevo Imigrantes -> Bandeirantes a rota passa embaixo do viaduto e
// volta por cima, e o carango pulava pra pista de cima (e o limite ia junto). Pulo de verdade
// (túnel, GPS que voltou longe) só vale depois de 3 leituras seguidas concordando.
// Uma conta por leitura do GPS (drawCar e navTick usam a mesma).
function navSnap() {
  const r = nav.route;
  const pos = nav.pos;
  if (!r || !pos) return null;
  if (nav.snapMemo && nav.snapMemo.route === r && nav.snapMemo.at === pos.at) return nav.snapMemo.loc;
  const st = nav.snap && nav.snap.route === r ? nav.snap : null;
  const now = Number(pos.at) || Date.now();
  const res = driveSnapOnRoute(r, [pos.lat, pos.lng], {
    heading: pos.heading,
    speed: pos.speed,
    along: st ? st.along : null,
    dt: st ? (now - st.at) / 1000 : 0,
  });
  let loc = res.best;
  const j = res.jump;
  if (j && (!loc || loc.dist > 25) && j.dist <= 25) {
    const same = nav.jump && nav.jump.route === r && Math.abs(j.along - nav.jump.along) < 30 + (pos.speed || 0) * 3;
    nav.jump = { route: r, along: j.along, n: same ? nav.jump.n + 1 : 1 };
    if (nav.jump.n >= 3) {
      loc = j;
      nav.jump = null;
    }
  } else {
    nav.jump = null;
  }
  if (loc && loc.dist <= Math.max(40, Math.min(pos.acc, 60) * 1.3)) nav.snap = { route: r, along: loc.along, at: now };
  nav.snapMemo = { route: r, at: pos.at, loc };
  return loc;
}

// v2.13: segundos até chegar: tempo da TomTom de cada trecho que falta (+ trânsito de agora)
// × 🧠 teu ritmo (quanto tu costuma levar a mais que a TomTom; driveEtaFactor)
function navTimeLeft(r, along) {
  return driveRouteTimeLeft(r, along) * driveEtaFactorNow().f;
}

function driveEtaFactorNow() {
  if (!nav.etaFactor || Date.now() - nav.etaFactor.at > 60000) nav.etaFactor = { at: Date.now(), ...driveEtaFactor(driveDb) };
  return nav.etaFactor;
}

// Trechos lentos/parados da rota TomTom (amarelo = lento, vermelho = parado)
function routeJamParts(route) {
  return (route.jams || []).map((j) => ({
    coords: route.coords.slice(j.from, j.to + 1),
    color: j.level >= 4 ? "#7f1d1d" : j.level >= 3 ? "#ef4444" : j.level >= 2 ? "#f97316" : "#facc15",
  })).filter((j) => j.coords.length > 1);
}

function drawRoute() {
  if (!nav.map) return;
  nav.map.clearMarks();
  nav.map.setRoute(nav.route ? nav.route.coords : null, currentRouteColor(), nav.route ? routeJamParts(nav.route) : []);
  if (nav.dest) {
    nav.map.addMark([nav.dest.lat, nav.dest.lng], `<span class="dv-flag">🏁</span>`, { className: "dv-flag-wrap", size: [32, 32], anchor: [8, 30] });
  }
}

// v3.26: altura da faixa de cima e do painel de baixo em variáveis CSS: velocímetro, botões,
// fantasma e balão encostam nelas (eram números fixos e se atropelavam)
function driveLayout() {
  driveMapLiftControls();
  const view = document.getElementById("routeView");
  const h = (id) => (document.getElementById(id).hidden ? 0 : document.getElementById(id).offsetHeight);
  view.style.setProperty("--dv-ban", `${h("navBanner")}px`);
  view.style.setProperty("--dv-pan", `${h("navPanel")}px`);
}

window.addEventListener("resize", () => driveLayout());

function fitRoute() {
  if (!nav.map) return;
  const pts = nav.route ? nav.route.coords : [];
  if (pts.length > 1) {
    nav.map.fit(pts, { top: 80, left: 30, right: 30, bottom: Math.min(document.getElementById("previewCard").offsetHeight + 30, Math.round(window.innerHeight * 0.68)) });
  } else if (nav.dest) {
    nav.map.setView([nav.dest.lat, nav.dest.lng], 16);
  }
}

// 🌗 roda as luzes do mapa (auto, amanhecer, dia, pôr do sol, noite)
function toggleMapStyle() {
  const ids = DRIVE_LIGHTS.map((l) => l.id);
  setMapLight(ids[(ids.indexOf(readDrivePrefs().mapLight) + 1) % ids.length]);
}

// v1.71: também escolhida direto no 🎨 (dá pra trocar navegando)
function pickLight(el) {
  setMapLight(el.dataset.id);
  renderStyleSheet();
}

function setMapLight(next) {
  storeDrivePrefs({ mapLight: next });
  const at = nav.pos ? [nav.pos.lat, nav.pos.lng] : null;
  if (nav.map) nav.map.setLook(driveMapLook(at));
  const info = driveLightInfo(next);
  tobaToast(`${info.icon} ${info.name}`);
  if (typeof game !== "undefined") game.dark = null; // o modo jogo recalcula a luz
  renderStyleBtn();
}

function renderStyleBtn() {
  const btn = document.getElementById("styleBtn");
  if (!btn) return;
  const info = driveLightInfo(readDrivePrefs().mapLight);
  btn.textContent = info.icon;
  btn.setAttribute("aria-label", `Luz do mapa: ${info.name}`);
}

/* ---------------------------------------------------------------------
 * 🎨 Personalizar (v1.67): carango e cor da rota
 * ------------------------------------------------------------------- */
function driveStatsNow() {
  return calcDrivePlayer(driveDb, toIsoDate(new Date())).stats;
}

function currentVehicle() {
  const v = driveVehicle(readDrivePrefs().vehicle);
  return driveVehicleUnlocked(v, driveStatsNow()) ? v : DRIVE_VEHICLES[0];
}

function currentSpeedo() {
  const v = driveSpeedo(readDrivePrefs().speedo);
  return driveVehicleUnlocked(v, driveStatsNow()) ? v : DRIVE_SPEEDOS[0];
}

function currentRouteColor() {
  const id = readDrivePrefs().routeColor;
  return (DRIVE_ROUTE_COLORS.find((c) => c.id === id) || DRIVE_ROUTE_COLORS[0]).color;
}

function driveAchievementInfo(id) {
  const a = typeof PLAYER_ACHIEVEMENTS !== "undefined" ? PLAYER_ACHIEVEMENTS.find((x) => x.id === id) : null;
  return a ? `${a.icon} ${a.name}: ${a.hint}` : "uma conquista do Toba Drive";
}

function renderStyleSheet() {
  const stats = driveStatsNow();
  const cur = currentVehicle().id;
  document.getElementById("vehicleChips").innerHTML = DRIVE_VEHICLES.map((v) => {
    const open = driveVehicleUnlocked(v, stats);
    return `<button type="button" class="dv-veh-pick${v.id === cur ? " is-on" : ""}${open ? "" : " is-locked"}" data-click="pickVehicle" data-id="${v.id}" aria-label="${escapeHtml(v.name)}">
      <span class="dv-veh-pick-icon">${open ? v.icon : "🔒"}</span>
      <span class="dv-veh-pick-name">${escapeHtml(v.name)}</span>
    </button>`;
  }).join("");
  const curLight = readDrivePrefs().mapLight;
  document.getElementById("lightChips").innerHTML = DRIVE_LIGHTS.map((l) =>
    chip(`${l.icon} ${escapeHtml(l.id === "auto" ? "Auto" : l.name)}`, "pickLight", { id: l.id }, l.id === curLight ? " is-on" : "")).join("");
  const curColor = readDrivePrefs().routeColor;
  document.getElementById("routeColorChips").innerHTML = DRIVE_ROUTE_COLORS.map((c) =>
    `<button type="button" class="dv-color${c.id === curColor ? " is-on" : ""}" data-click="pickRouteColor" data-id="${c.id}" style="--c: ${c.color}" aria-label="${escapeHtml(c.name)}"></button>`).join("");
  const got = DRIVE_VEHICLES.filter((v) => driveVehicleUnlocked(v, stats)).length;
  document.getElementById("vehicleCount").textContent = `${got}/${DRIVE_VEHICLES.length}`;
  // 🏁 velocímetros (v1.70): miniatura com a própria skin
  const curSp = currentSpeedo().id;
  document.getElementById("speedoChips").innerHTML = DRIVE_SPEEDOS.map((v) => {
    const open = driveVehicleUnlocked(v, stats);
    return `<button type="button" class="dv-sp-pick${v.id === curSp ? " is-on" : ""}${open ? "" : " is-locked"}" data-click="pickSpeedo" data-id="${v.id}" aria-label="${escapeHtml(v.name)}">
      <span class="dv-speedo dv-sp-mini dv-sp-${v.id}" style="--p: 0.62"><span class="dv-speedo-dial"><b>${open ? "88" : "🔒"}</b><small>km/h</small></span></span>
      <span class="dv-veh-pick-name">${escapeHtml(v.name)}</span>
    </button>`;
  }).join("");
  const gotSp = DRIVE_SPEEDOS.filter((v) => driveVehicleUnlocked(v, stats)).length;
  document.getElementById("speedoCount").textContent = `${gotSp}/${DRIVE_SPEEDOS.length}`;
}

/* ---------------------------------------------------------------------
 * v2.13: ✏ Limite daqui (tocar no velocímetro navegando)
 * Mostra quem disse o quê (TomTom, OpenStreetMap, tua correção) e grava a correção em
 * TOBA_DRIVE_DB.limitFixes: vale pra via inteira do OSM nesse sentido (ou o pedaço com o
 * mesmo limite do TomTom em volta, até 400 m), aqui e no Android Auto (ponte autoTuning).
 * ------------------------------------------------------------------- */
const DRIVE_LIMIT_CHOICES = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];

function limitHereInfo() {
  const r = nav.route;
  if (!r || nav.mode !== "nav") return null;
  const seg = Math.max(0, Math.min((r.coords?.length || 2) - 2, nav.seg || 0));
  const a = r.coords[seg];
  const b = r.coords[seg + 1];
  const p = nav.carView ? [nav.carView.lat, nav.carView.lng] : nav.pos ? [nav.pos.lat, nav.pos.lng] : a;
  const fixId = r.limFix?.[seg] || "";
  return {
    seg,
    lat: p[0],
    lng: p[1],
    head: Math.round(driveBearing(a, b)),
    tt: r.limTT ? r.limTT[seg] || 0 : driveLimitAt({ limits: r.limits }, seg) || 0,
    osm: r.osm ? r.osm.kmh[seg] || 0 : null, // null = OSM ainda não respondeu
    way: r.osm ? r.osm.way[seg] || 0 : 0,
    fix: fixId ? (driveDb.limitFixes || []).find((x) => x.id === fixId) || null : null,
    now: driveLimitAt(r, seg) || 0,
    street: [...(r.steps || [])].reverse().find((s) => (r.cum[s.idx] ?? 0) <= nav.along + 3 && s.street)?.street || "",
  };
}

function openLimitSheet() {
  const info = limitHereInfo();
  if (!info) return;
  nav.limitInfo = info; // congela o lugar do toque (o carro segue andando)
  const who = (label, v, on) =>
    `<div class="${on ? "is-on" : ""}"><span>${label}</span><b>${v}</b></div>`;
  const fixTxt = info.fix ? (info.fix.kmh < 0 ? "sem limite" : `${info.fix.kmh} km/h`) : "—";
  const src = info.fix ? "fix" : info.tt ? "tt" : "";
  document.getElementById("limitSheetSub").textContent = info.street || "A via onde tu tá agora";
  document.getElementById("limitSheetBody").innerHTML = `
    <div class="dv-lim-who">
      ${who("🗺️ TomTom", info.tt ? `${info.tt} km/h` : "não sabe", src === "tt")}
      ${who("✏ Tua correção", fixTxt, src === "fix")}
    </div>
    <p class="dv-hint">Vale a que tá marcada: tua correção, senão a TomTom. Onde a TomTom não sabe, fica sem placa. Qual é a placa daqui?</p>
    <div class="dv-lim-grid">
      ${DRIVE_LIMIT_CHOICES.map((k) => chip(String(k), "pickLimitFix", { kmh: k }, info.now === k ? " is-on" : "")).join("")}
      ${chip("🤷", "pickLimitFix", { kmh: -1 })}
    </div>
    ${info.fix ? `<button type="button" class="btn btn-outline btn-block" data-click="clearLimitFix">↩️ Tirar minha correção</button>` : ""}
    <p class="dv-hint">Tocou no número? Abre o mapinha com o trecho em roxo pra tu ver até onde vale. Vale aqui e no 🚘 Android Auto. 🤷 = não tem placa ou não sei (não conta pro 😇 Pé de anjo).</p>
    ${radarSheetHtml(info)}`;
  openTobaModal("limitSheet");
}

function limitFixChanged() {
  if (!saveDriveDb({ silent: true })) return false; // também manda pro carro (tobaShareDriveTuning)
  renderFixesMenuDesc(); // v2.16
  if (nav.route && typeof gameApplyLimits === "function") {
    gameApplyLimits(nav.route);
    game.limRoute = null; // placa troca na hora, sem esperar firmar
  }
  closeTobaModal("limitSheet");
  return true;
}

// v2.38: o número abre o mapinha (drive-fixmap.js) com o trecho já traçado pela rota, do
// carro até onde a rua muda; o Rafa ajusta ▶/■ e salva. Sem mapa (offline) salva só o ponto.
function pickLimitFix(el) {
  const info = nav.limitInfo;
  const kmh = Number(el.dataset.kmh);
  if (!info || !kmh) return;
  closeTobaModal("limitSheet");
  openFixMap({
    origin: "nav",
    kmh,
    head: info.head,
    street: info.street,
    start: [info.lat, info.lng],
    route: nav.route || null,
    editId: info.fix && !Array.isArray(info.fix.path) ? info.fix.id : "",
  });
}

function clearLimitFix() {
  const info = nav.limitInfo;
  if (!info?.fix) return;
  driveDb.limitFixes = (driveDb.limitFixes || []).filter((x) => x.id !== info.fix.id);
  if (limitFixChanged()) tobaToast("↩️ Voltou o limite do mapa");
}

/* ---------------------------------------------------------------------
 * v2.13: 📸 Radar daqui (na mesma folha do ✏ limite)
 * 📸 Tem radar aqui = radar onde o carro tá, no sentido da rota. 🚫 Esse radar não existe =
 * tira o próximo radar avisado (até 500 m na frente ou 150 m pra trás, o que já passou).
 * Grava em TOBA_DRIVE_DB.radarFixes; o drive-radar.js aplica aqui e no Android Auto.
 * ------------------------------------------------------------------- */
const DRIVE_RADAR_FIX_NEAR_M = 200;

function radarHereInfo() {
  const r = nav.route;
  const list = typeof game === "object" && game && Array.isArray(game.radars) ? game.radars : [];
  let target = null;
  list.forEach((x) => {
    const d = x.along - nav.along;
    if (d < -150 || d > 500) return;
    if (!target || Math.abs(d) < Math.abs(target.along - nav.along)) target = x;
  });
  const here = nav.limitInfo || limitHereInfo();
  const mine = (driveDb.radarFixes || []).filter((f) =>
    here && driveDist([f.lat, f.lng], [here.lat, here.lng]) <= DRIVE_RADAR_FIX_NEAR_M);
  let head = here ? here.head : 0;
  if (target && r && r.coords[target.seg + 1]) head = Math.round(driveBearing(r.coords[target.seg], r.coords[target.seg + 1]));
  return { target, targetHead: head, mine, d: target ? Math.round(target.along - nav.along) : 0 };
}

function radarSheetHtml() {
  const ri = radarHereInfo();
  nav.radarInfo = ri;
  const where = ri.target
    ? `${ri.d >= 0 ? `Próximo radar a ${Math.max(10, Math.round(ri.d / 10) * 10)} m` : `Radar que passou há ${Math.max(10, Math.round(-ri.d / 10) * 10)} m`}${ri.target.limit ? ` (limite ${ri.target.limit})` : ""}${ri.target.mine ? " · marcado por ti" : ""}.`
    : "Nenhum radar no mapa por aqui.";
  return `
    <h4 class="dv-lim-h">📸 Radar daqui</h4>
    <p class="dv-hint">${where}</p>
    <div class="dv-lim-radar">
      <button type="button" class="btn btn-outline" data-click="pickRadarAdd">📸 Tem, no meu sentido ➜</button>
      <button type="button" class="btn btn-outline" data-click="pickRadarAdd" data-both="1">⇄ Tem, nos dois</button>
    </div>
    <button type="button" class="btn btn-outline btn-block" data-click="pickRadarDel"${ri.target ? "" : " disabled"}>🚫 Esse radar não existe</button>
    ${ri.mine.length ? `<button type="button" class="btn btn-outline btn-block" data-click="clearRadarFix">↩️ Tirar minhas marcações de radar daqui (${ri.mine.length})</button>` : ""}
    <p class="dv-hint">Vale aqui e no 🚘 Android Auto. ➜ = só no sentido que tu tá indo; ⇄ = ida e volta. Radares: CET-SP, DER-SP, Inmetro e outros pelo Pardal · © colaboradores do OpenStreetMap (ODbL).</p>`;
}

function radarFixChanged(msg) {
  if (!saveDriveDb({ silent: true })) return;
  renderFixesMenuDesc(); // v2.16
  if (typeof gameRefreshRadars === "function") gameRefreshRadars();
  closeTobaModal("limitSheet");
  tobaToast(msg);
}

function pickRadarAdd(el) {
  const info = nav.limitInfo;
  if (!info) return;
  const both = el?.dataset?.both === "1"; // v2.38: ⇄ radar que pega ida e volta
  const list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes : [];
  // um 🚫 meu do mesmo lugar e sentido sai (mudei de ideia)
  const same = (x) => driveDist([x.lat, x.lng], [info.lat, info.lng]) < 40 && driveAngleDiff(x.head, info.head) <= 60;
  driveDb.radarFixes = [
    ...list.filter((x) => !same(x)),
    {
      id: driveNewId("rf"),
      kind: "add",
      lat: Math.round(info.lat * 1e6) / 1e6,
      lng: Math.round(info.lng * 1e6) / 1e6,
      head: info.head,
      ...(both ? { both: true } : {}),
      ...(info.now > 0 ? { limit: info.now } : {}),
      street: info.street,
      at: Date.now(),
    },
  ];
  radarFixChanged(both ? "⇄ Anotado: radar nos dois sentidos" : "📸 Anotado: tem radar aqui");
}

function pickRadarDel() {
  const ri = nav.radarInfo;
  const t = ri?.target;
  if (!t) return;
  const list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes : [];
  if (t.mine && list.some((x) => x.id === t.mine)) {
    // radar que eu mesmo marquei: só tira a marcação
    driveDb.radarFixes = list.filter((x) => x.id !== t.mine);
  } else {
    const same = (x) => driveDist([x.lat, x.lng], [t.lat, t.lng]) < 40 && driveAngleDiff(x.head, ri.targetHead) <= 60;
    driveDb.radarFixes = [
      ...list.filter((x) => !same(x)),
      {
        id: driveNewId("rf"),
        kind: "del",
        lat: t.lat,
        lng: t.lng,
        head: ri.targetHead,
        street: nav.limitInfo?.street || "",
        at: Date.now(),
      },
    ];
  }
  radarFixChanged("🚫 Anotado: esse radar não existe");
}

function clearRadarFix() {
  const ri = nav.radarInfo;
  if (!ri?.mine?.length) return;
  const ids = new Set(ri.mine.map((x) => x.id));
  driveDb.radarFixes = (driveDb.radarFixes || []).filter((x) => !ids.has(x.id));
  radarFixChanged("↩️ Voltaram os radares do mapa");
}

/* ---------------------------------------------------------------------
 * v2.14: 📍 Marcados no carro (botão estilo Waze do Android Auto, APK 3.5)
 * No carro um toque só anota o lugar (rumo, velocidade, o limite que a placa mostrava e
 * a rua) e o tipo: 📸 radar, 🚦 limite ou 📍 conferir. Aqui, parado e com calma, vira
 * ✏ correção de limite (limitFixes) ou 📸/🚫 marcação de radar (radarFixes), igual a
 * folha do velocímetro; ✅ Tava certo só tira da lista. driveImportAutoReports no drive-core.
 * ------------------------------------------------------------------- */
const DRIVE_REPORT_RADAR_M = 400; // radares em volta do ponto marcado

function reportFind(at) {
  return (driveDb.reports || []).find((r) => r.at === Number(at)) || null;
}

function reportKindLabel(r) {
  return r.kind === "radar" ? "📸 Radar" : r.kind === "limit" ? "🚦 Limite da via" : "📍 Conferir";
}

function reportWhen(at) {
  const d = new Date(at);
  const day = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
  return `${day} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

function renderReports() {
  const box = document.getElementById("reportsBox");
  if (!box) return;
  const list = [...(driveDb.reports || [])].sort((a, b) => b.at - a.at);
  box.hidden = !list.length;
  if (!list.length) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `
    <div class="section-title">📍 Marcados no carro <span class="dv-rep-count">${list.length}</span></div>
    <div class="dv-pl-grid">${list.map((r) => `
      <button type="button" class="dv-pl-card dv-rep-card" data-click="openReport" data-at="${r.at}">
        <span class="dv-pl-emoji">${r.kind === "radar" ? "📸" : r.kind === "limit" ? "🚦" : "📍"}</span>
        <span class="dv-pl-text"><b>${escapeHtml(r.street || "Rua sem nome")}</b><small>${escapeHtml(reportWhen(r.at))} · ${escapeHtml(reportKindLabel(r))}${r.limit ? ` · Toba: ${r.limit}` : ""}</small></span>
        <span class="dv-pl-count">✏</span>
      </button>`).join("")}
    </div>`;
}

// radares em volta do ponto (Pardal + OSM do carro (v2.45) + tuas marcações). v2.38: vêm os dos dois sentidos,
// com x.mineDir = pega o sentido em que tu ia (vermelho no mapinha; o outro fica cinza)
function reportRadarsNear(r) {
  if (typeof tobaRadarMerge !== "function") return [];
  const pad = 0.005; // ~500 m
  const box = [r.lat - pad, r.lng - pad, r.lat + pad, r.lng + pad];
  const stored = typeof tobaRadarPardalStored === "function" ? tobaRadarPardalStored() : null;
  const carOsm = typeof tobaRadarCarOsm === "function" ? tobaRadarCarOsm(box) : []; // v2.45: o que o carro vê
  const all = tobaRadarMerge(carOsm, box, stored ? stored.r : null, typeof tobaRadarFixes === "function" ? tobaRadarFixes() : []);
  return all
    .map((x) => {
      const d = driveDist([r.lat, r.lng], [x.lat, x.lng]);
      const ahead = d < 15 || driveAngleDiff(driveBearing([r.lat, r.lng], [x.lat, x.lng]), r.head) <= 90;
      return { ...x, d: Math.round(d), ahead, mineDir: tobaRadarDirOk(x.dirs, r.head), dir: reportRadarDirOf(x, r.head) };
    })
    .filter((x) => x.d <= DRIVE_REPORT_RADAR_M)
    .sort((a, b) => b.mineDir - a.mineDir || a.d - b.d)
    .slice(0, 6);
}

/* ---------------------------------------------------------------------
 * v2.46: 📸 Radar repaginado, radar POR RADAR
 * Rafa: "o da velocidade beleza, aparece o trecho eu clico e boa. Mas o radar eu queria que
 * pudesse dar uma mexida nele, tipo: esse existe, o lá de baixo, mas o de cima não".
 * Antes cada botão (Tem no meu sentido / Tem nos dois / Não tem nada / 🚫 de um) já gravava
 * e fechava a folha: dava pra mexer em UM radar só. Agora a folha vira um rascunho
 * (nav.repPlan) e nada grava até o 💾:
 * - cada 📸 em volta tem ✅ Existe / 🚫 Não existe e "Pega: ➜ teu / ↩ outro / ⇄ os dois";
 * - toque no 📸 do mapinha = seleciona o cartão dele (e vice-versa); arrastar o 📸 = ele fica em
 *   outro lugar (↔ Movido N m, ↩ Volta);
 * - ➕ Faltou um radar: toca no mapa onde ele fica (ou 📍 Bem onde eu marquei); o 🆕 dá pra
 *   arrastar e tem o sentido dele;
 * - marcado como 📸 Radar sem nenhum radar em volta já abre com um 🆕 no 📍 (teu sentido):
 *   é só conferir e 💾;
 * - 💾 Salvar (N) grava tudo de uma vez nos radarFixes (mesmo formato, vale no 🚘 Auto sem
 *   APK novo) e tira da lista; sem mudança o botão vira ✅ Tava tudo certo.
 * Gravar: 🚫 = tira minha marcação (se tinha) + del com o sentido DELE (sem sentido = any);
 * mudar o sentido/lugar = 🚫 do jeito acima + add novo (no lugar novo), com `at` 1 ms depois (o
 * tobaRadarMerge aplica do mais velho pro mais novo, então o add sobrevive ao del).
 * ------------------------------------------------------------------- */
const DRIVE_REP_DIRS = [
  { v: "mine", label: "➜ Teu sentido" },
  { v: "other", label: "↩ Outro" },
  { v: "both", label: "⇄ Os dois" },
];

function driveHead360(h) {
  return Math.round(((Number(h) % 360) + 360) % 360) % 360;
}

// pra que lado o radar pega, olhando pra quem marcou (rumo head): mine / other / both / cross (rua de lado)
function reportRadarDirOf(x, head) {
  if (!Array.isArray(x.dirs) || !x.dirs.length) return "both";
  const me = tobaRadarDirOk(x.dirs, head);
  const other = tobaRadarDirOk(x.dirs, driveHead360(head + 180));
  return me && other ? "both" : me ? "mine" : other ? "other" : "cross";
}

function reportPlanReset(r, near) {
  nav.repPlan = { radars: {}, adds: [], placing: false, sel: null };
  // marcou 📸 e não tem radar nenhum em volta: já propõe um no 📍, no teu sentido
  if (r && r.kind === "radar" && !near.length) nav.repPlan.adds.push({ id: driveNewId("nw"), lat: r.lat, lng: r.lng, dir: "mine" });
}

function reportPlanOf(i) {
  const x = (nav.reportRadars || [])[i];
  const p = nav.repPlan?.radars?.[i] || {};
  return { del: !!p.del, dir: p.dir || x?.dir || "both", move: !p.del && Array.isArray(p.move) ? p.move : null };
}

function reportPlanChanges() {
  const plan = nav.repPlan;
  if (!plan) return 0;
  let n = plan.adds.length;
  (nav.reportRadars || []).forEach((x, i) => {
    const p = reportPlanOf(i);
    if (p.del || p.move || p.dir !== x.dir) n += 1;
  });
  return n;
}

function reportRadarWhere(x) {
  return x.d < 15 ? "Bem onde tu marcou" : `${Math.round(x.d / 10) * 10} m ${x.ahead ? "na frente" : "pra trás"}`;
}

function reportDirChips(action, key, cur) {
  return DRIVE_REP_DIRS.map((o) => `<button type="button" class="dv-rr-dir${cur === o.v ? " is-on" : ""}" data-click="${action}" data-k="${escapeHtml(String(key))}" data-v="${o.v}">${o.label}</button>`).join("");
}

function renderReportRadarBox() {
  const box = document.getElementById("repRadarBox");
  const r = reportFind(nav.reportAt);
  if (!box || !r || !nav.repPlan) return;
  const plan = nav.repPlan;
  const near = nav.reportRadars || [];
  const cards = near.map((x, i) => {
    const p = reportPlanOf(i);
    const changed = p.del || p.move || p.dir !== x.dir;
    const moved = p.move ? Math.round(driveDist([x.lat, x.lng], p.move)) : 0;
    return `
      <div class="dv-rr${p.del ? " is-del" : ""}${plan.sel === i ? " is-sel" : ""}${changed ? " is-changed" : ""}" id="repRadar${i}">
        <button type="button" class="dv-rr-top" data-click="reportRadarSel" data-i="${i}">
          <b class="dv-rr-n${x.mineDir ? " is-mine" : ""}">${i + 1}</b>
          <span class="dv-rr-txt"><b>${reportRadarWhere(x)}${x.lim ? ` · ${x.lim} km/h` : ""}</b><small>${x.dir === "cross" ? "🔀 hoje: rua de lado" : x.dir === "both" ? "⇄ hoje: os dois sentidos" : x.dir === "mine" ? "➜ hoje: teu sentido" : "↩ hoje: outro sentido"}${x.mine ? " · marcado por ti" : ""}</small></span>
          ${changed ? '<span class="dv-rr-flag">✏</span>' : ""}
        </button>
        <div class="dv-rr-seg">
          <button type="button" class="dv-rr-opt is-ok${p.del ? "" : " is-on"}" data-click="reportRadarSet" data-i="${i}" data-v="ok">✅ Existe</button>
          <button type="button" class="dv-rr-opt is-no${p.del ? " is-on" : ""}" data-click="reportRadarSet" data-i="${i}" data-v="del">🚫 Não existe</button>
        </div>
        ${p.move ? `<div class="dv-rr-moved"><span>↔ Movido ${moved} m no mapa</span><button type="button" class="dv-rr-undo" data-click="reportRadarUnmove" data-i="${i}">↩ Volta</button></div>` : ""}
        ${p.del ? "" : `<small class="dv-rr-lbl">Pega quem vai:</small><div class="dv-rr-dirs">${reportDirChips("reportRadarDir", i, p.dir)}</div>`}
      </div>`;
  }).join("");
  const adds = plan.adds.map((a, k) => `
      <div class="dv-rr is-new is-changed">
        <div class="dv-rr-top is-static">
          <b class="dv-rr-n is-new">🆕</b>
          <span class="dv-rr-txt"><b>Radar novo</b><small>${(() => {
            const d = Math.round(driveDist([r.lat, r.lng], [a.lat, a.lng]) / 10) * 10;
            return d < 15 ? "bem onde tu marcou" : `${d} m do 📍`;
          })()} · arrasta no mapa pra acertar</small></span>
          <button type="button" class="dv-rr-x" data-click="reportNewDel" data-k="${k}" aria-label="Tirar">✕</button>
        </div>
        <small class="dv-rr-lbl">Pega quem vai:</small><div class="dv-rr-dirs">${reportDirChips("reportNewDir", k, a.dir)}</div>
      </div>`).join("");
  const n = reportPlanChanges();
  box.innerHTML = `
    <h4 class="dv-lim-h">📸 Os radares daqui</h4>
    <p class="dv-hint dv-rr-hint">${near.length ? "Diz se cada um existe e pra que lado pega. O número bate com o 📸 do mapa (toca lá ou aqui). Tá no lugar errado? Arrasta o 📸 no mapa." : `Nenhum radar no mapa até ${DRIVE_REPORT_RADAR_M} m daqui.`}</p>
    ${cards}
    ${adds}
    ${plan.placing
      ? `<div class="dv-rr-placing">
          <p>👆 <b>Toca no mapa onde ele fica</b></p>
          <div class="btn-row">
            <button type="button" class="btn btn-outline btn-grow-1" data-click="reportNewHere">📍 Bem onde eu marquei</button>
            <button type="button" class="btn btn-outline" data-click="reportNewCancel">Cancelar</button>
          </div>
        </div>`
      : `<button type="button" class="btn btn-outline btn-block dv-rr-add" data-click="reportNewStart">➕ Faltou um radar aqui</button>`}
    <button type="button" class="btn ${n ? "btn-primary" : "btn-outline"} btn-block dv-rr-save" data-click="reportRadarSave">${n ? `💾 Salvar ${n === 1 ? "1 mudança" : `${n} mudanças`}` : "✅ Tava tudo certo, tirar da lista"}</button>
    <p class="dv-hint">Vale aqui e no 🚘 Android Auto. 🔴 = pega o teu sentido, ⚪ = o outro. Radares: Pardal · © colaboradores do OpenStreetMap (ODbL).</p>`;
}

function renderReportSheet() {
  const r = reportFind(nav.reportAt);
  if (!r) return false;
  const where = `${r.lat},${r.lng}`;
  const sv = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${where}&heading=${r.head}`;
  const gm = `https://www.google.com/maps/search/?api=1&query=${where}`;
  document.getElementById("reportSheetTitle").textContent = reportKindLabel(r);
  document.getElementById("reportSheetSub").textContent = r.street || "Lugar marcado no carro";
  const facts = [
    `🕖 ${reportWhen(r.at)}`,
    `🚗 tu tava a ${r.kmh} km/h`,
    r.limit ? `🪧 o Toba mostrava ${r.limit}` : "🪧 o Toba não sabia o limite",
  ];
  const showLimit = r.kind !== "radar";
  const showRadar = r.kind !== "limit";
  const near = showRadar ? reportRadarsNear(r) : [];
  nav.reportRadars = near;
  reportPlanReset(showRadar ? r : null, near);
  document.getElementById("reportSheetBody").innerHTML = `
    <div class="dv-fm-map dv-rep-map${showRadar ? " is-radar" : ""}" id="reportMapBox"></div>
    <p class="dv-rep-facts">${facts.map(escapeHtml).join("<br>")}</p>
    <div class="btn-row">
      <a class="btn btn-outline btn-grow-1" href="${sv}" target="_blank" rel="noopener">👀 Street View</a>
      <a class="btn btn-outline btn-grow-1" href="${gm}" target="_blank" rel="noopener">🗺️ Ver no Maps</a>
    </div>
    ${showLimit ? `
      <h4 class="dv-lim-h">🚦 Qual é a placa daqui?</h4>
      <div class="dv-lim-grid">
        ${DRIVE_LIMIT_CHOICES.map((k) => chip(String(k), "reportLimit", { kmh: k }, r.limit === k ? " is-on" : "")).join("")}
        ${chip("🤷", "reportLimit", { kmh: -1 })}
      </div>
      <p class="dv-hint">O número abre o mapinha com o trecho em roxo${Array.isArray(r.ahead) ? " (já vem até o fim da rua que tu ia)" : ""}: ajusta ▶ e ■ e salva. Vale aqui e no 🚘 Android Auto. 🤷 = não tem placa ou não sei.</p>` : ""}
    ${showRadar ? '<div id="repRadarBox"></div>' : ""}
    ${showRadar ? "" : '<button type="button" class="btn btn-outline btn-block" data-click="reportDismiss">✅ Tava certo, tirar da lista</button>'}`;
  if (showRadar) renderReportRadarBox();
  return true;
}

function openReport(el) {
  nav.reportAt = Number(el.dataset.at);
  if (!renderReportSheet()) return;
  openTobaModal("reportSheet");
  setTimeout(() => drawReportMap(true), 150); // drive-fixmap.js (Leaflet), depois da folha abrir
  // Pardal ainda não baixado (ou velho)? baixa e redesenha com os radares
  if (typeof tobaRadarPardal === "function") {
    const had = typeof tobaRadarPardalStored === "function" && tobaRadarPardalStored();
    tobaRadarPardal().then((rows) => {
      // só se ainda não mexeu em nada (não joga fora o rascunho)
      if (!had && rows && reportFind(nav.reportAt) && !reportPlanChanges() && renderReportSheet()) setTimeout(() => drawReportMap(true), 50);
    });
  }
}

function reportDone(msg) {
  driveDb.reports = (driveDb.reports || []).filter((x) => x.at !== nav.reportAt);
  driveDb.reportSkip = [...(driveDb.reportSkip || []), nav.reportAt].slice(-100); // não volta do carro
  if (!saveDriveDb({ silent: true })) return; // também manda pro carro (tobaShareDriveTuning)
  renderFixesMenuDesc(); // v2.16
  if (typeof gameRefreshRadars === "function") gameRefreshRadars();
  if (nav.route && typeof gameApplyLimits === "function") {
    gameApplyLimits(nav.route);
    if (typeof game === "object" && game) game.limRoute = null;
  }
  nav.repPlan = null;
  closeTobaModal("reportSheet");
  renderReports();
  tobaToast(msg);
}

// v2.38: o número abre o mapinha (drive-fixmap.js); com "ahead" (APK 4.0) o trecho já vem
// traçado até o fim da rua que o carro ia. Salvou lá = sai da lista (fmSave).
// v2.46: mexeu nos radares antes? grava eles primeiro (sem tirar da lista), senão perdia.
function reportLimit(el) {
  const r = reportFind(nav.reportAt);
  const kmh = Number(el.dataset.kmh);
  if (!r || !kmh) return;
  if (reportPlanChanges()) {
    reportPlanApply(r);
    if (!saveDriveDb({ silent: true })) return;
    if (typeof gameRefreshRadars === "function") gameRefreshRadars();
  }
  nav.repPlan = null;
  closeTobaModal("reportSheet");
  openFixMap({
    origin: "report",
    back: "report",
    reportAt: r.at,
    kmh,
    head: r.head,
    street: r.street || "",
    start: [r.lat, r.lng],
    ahead: Array.isArray(r.ahead) && r.ahead.length >= 2 ? r.ahead : null,
  });
}

// redesenha o pedaço dos radares + as marcas do mapinha (sem mexer no zoom)
function reportPlanRedraw() {
  renderReportRadarBox();
  if (typeof drawReportMap === "function") drawReportMap(false);
}

// toque no cartão (ou no 📸 do mapinha): seleciona / tira a seleção
function reportRadarSel(el, ev, fromMap) {
  if (!nav.repPlan) return;
  const i = Number(el.dataset.i);
  nav.repPlan.sel = nav.repPlan.sel === i && !fromMap ? null : i;
  nav.repPlan.placing = false;
  reportPlanRedraw();
  if (fromMap) document.getElementById(`repRadar${i}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function reportRadarSet(el) {
  const plan = nav.repPlan;
  const i = Number(el.dataset.i);
  if (!plan || !(nav.reportRadars || [])[i]) return;
  const cur = plan.radars[i] || {};
  plan.radars[i] = { ...cur, del: el.dataset.v === "del" };
  plan.sel = i;
  reportPlanRedraw();
}

function reportRadarDir(el) {
  const plan = nav.repPlan;
  const i = Number(el.dataset.k);
  if (!plan || !(nav.reportRadars || [])[i]) return;
  plan.radars[i] = { ...(plan.radars[i] || {}), del: false, dir: el.dataset.v };
  plan.sel = i;
  reportPlanRedraw();
}

// v2.46 (bônus): arrastou um 📸 que já existia no mapinha = ele tá em outro lugar
function reportRadarMoved(i, p) {
  const plan = nav.repPlan;
  const x = (nav.reportRadars || [])[i];
  if (!plan || !x) return;
  const cur = plan.radars[i] || {};
  const back = driveDist([x.lat, x.lng], p) < 5; // largou no mesmo lugar
  plan.radars[i] = { ...cur, del: false, move: back ? null : [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6] };
  plan.sel = i;
  reportPlanRedraw();
  document.getElementById(`repRadar${i}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function reportRadarUnmove(el) {
  const plan = nav.repPlan;
  const i = Number(el.dataset.i);
  if (!plan || !plan.radars[i]) return;
  plan.radars[i] = { ...plan.radars[i], move: null };
  reportPlanRedraw();
}

function reportNewStart() {
  if (!nav.repPlan) return;
  nav.repPlan.placing = true;
  nav.repPlan.sel = null;
  reportPlanRedraw();
}

function reportNewCancel() {
  if (!nav.repPlan) return;
  nav.repPlan.placing = false;
  reportPlanRedraw();
}

function reportNewAt(p) {
  const plan = nav.repPlan;
  if (!plan) return;
  plan.adds.push({ id: driveNewId("nw"), lat: Math.round(p[0] * 1e6) / 1e6, lng: Math.round(p[1] * 1e6) / 1e6, dir: "mine" });
  plan.placing = false;
  reportPlanRedraw();
}

function reportNewHere() {
  const r = reportFind(nav.reportAt);
  if (r) reportNewAt([r.lat, r.lng]);
}

// mapinha: toque no vazio = põe o 🆕 lá (só no modo ➕)
function reportMapTap(p) {
  if (nav.repPlan?.placing) reportNewAt(p);
}

// mapinha: arrastou um 🆕
function reportNewMoved(id, p) {
  const a = (nav.repPlan?.adds || []).find((x) => x.id === id);
  if (!a) return;
  a.lat = Math.round(p[0] * 1e6) / 1e6;
  a.lng = Math.round(p[1] * 1e6) / 1e6;
  renderReportRadarBox();
}

function reportNewDir(el) {
  const a = (nav.repPlan?.adds || [])[Number(el.dataset.k)];
  if (!a) return;
  a.dir = el.dataset.v;
  reportPlanRedraw();
}

function reportNewDel(el) {
  if (!nav.repPlan) return;
  nav.repPlan.adds.splice(Number(el.dataset.k), 1);
  reportPlanRedraw();
}

// grava o rascunho nos radarFixes (não salva o banco nem fecha nada)
function reportPlanApply(r) {
  const plan = nav.repPlan;
  if (!plan || !r) return { del: 0, dir: 0, move: 0, add: 0 };
  let list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes.slice() : [];
  const now = Date.now();
  const cnt = { del: 0, dir: 0, move: 0, add: 0 };
  const headFor = (dir) => driveHead360(dir === "other" ? r.head + 180 : r.head);
  const addFix = (lat, lng, dir, limit, at, headIn) => {
    const both = dir === "both";
    const head = Number.isFinite(headIn) ? driveHead360(headIn) : headFor(dir);
    const same = (x) => x.kind === "add" && driveDist([x.lat, x.lng], [lat, lng]) < 40 && (both || x.both || driveAngleDiff(x.head, head) <= 60);
    list = [
      ...list.filter((x) => !same(x)),
      { id: driveNewId("rf"), kind: "add", lat, lng, head, ...(both ? { both: true } : {}), ...(limit > 0 ? { limit } : {}), street: r.street, at },
    ];
  };
  (nav.reportRadars || []).forEach((t, i) => {
    const p = reportPlanOf(i);
    if (!p.del && !p.move && p.dir === t.dir) return;
    // tira o radar como ele é hoje: minha marcação sai + 🚫 com o sentido DELE (sem sentido = any)
    if (t.mine) list = list.filter((x) => x.id !== t.mine);
    const any = !(Array.isArray(t.dirs) && t.dirs.length);
    const head = any ? 0 : driveHead360(t.dirs[0]);
    const same = (x) => driveDist([x.lat, x.lng], [t.lat, t.lng]) < 40 && (any || x.any || driveAngleDiff(x.head, head) <= 60);
    list = [
      ...list.filter((x) => !(x.kind === "del" && same(x))),
      { id: driveNewId("rf"), kind: "del", lat: t.lat, lng: t.lng, head, ...(any ? { any: true } : {}), street: r.street, at: now },
    ];
    if (p.del) {
      cnt.del += 1;
      return;
    }
    // mudou o sentido e/ou o lugar: volta (no lugar novo) com o sentido escolhido (1 ms depois: o add ganha
    // do del). Rua de lado (cross) que só mudou de lugar mantém o sentido que tinha.
    const to = p.move || [t.lat, t.lng];
    addFix(to[0], to[1], p.dir, Number(t.lim) || 0, now + 1, p.dir === "cross" ? Number(t.dirs?.[0]) : NaN);
    if (p.dir !== t.dir) cnt.dir += 1;
    if (p.move) cnt.move += 1;
  });
  plan.adds.forEach((a, k) => {
    addFix(a.lat, a.lng, a.dir, r.limit > 0 && driveDist([r.lat, r.lng], [a.lat, a.lng]) < 60 ? r.limit : 0, now + 2 + k);
    cnt.add += 1;
  });
  driveDb.radarFixes = list;
  return cnt;
}

function reportRadarSave() {
  const r = reportFind(nav.reportAt);
  if (!r) return;
  if (!reportPlanChanges()) {
    reportDone("✅ Beleza, tava tudo certo");
    return;
  }
  const c = reportPlanApply(r);
  const bits = [];
  if (c.del) bits.push(`🚫 ${c.del}`);
  if (c.dir) bits.push(`🧭 ${c.dir}`);
  if (c.move) bits.push(`↔ ${c.move}`);
  if (c.add) bits.push(`🆕 ${c.add}`);
  reportDone(`💾 Radares corrigidos (${bits.join(" · ")})`);
}

function reportDismiss() {
  reportDone("✅ Tirado da lista");
}

/* ---------------------------------------------------------------------
 * v2.16: ✏ Minhas correções (⚙ › Correções)
 * Rafa: "queria ter um Minhas correções e dá pra editar ou apagar de lá, agora que a TomTom
 * voltou quero resetar pra ver como tá". Lista TOBA_DRIVE_DB.limitFixes e .radarFixes, mais
 * novo primeiro: ✏ troca o número do limite, 🗑 apaga uma, e lá embaixo apaga todas (com
 * confirmação). Vale pro celular e pro 🚘 Android Auto (saveDriveDb manda pro carro).
 * ------------------------------------------------------------------- */
const DRIVE_COMPASS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];

function driveCompass(head) {
  const h = ((Number(head) % 360) + 360) % 360;
  return DRIVE_COMPASS[Math.round(h / 45) % 8];
}

function fixesCounts() {
  return { lim: (driveDb.limitFixes || []).length, radar: (driveDb.radarFixes || []).length };
}

function renderFixesMenuDesc() {
  const el = document.getElementById("fixesMenuDesc");
  if (!el) return;
  const c = fixesCounts();
  el.textContent = c.lim || c.radar
    ? `${c.lim} ${c.lim === 1 ? "limite" : "limites"} · ${c.radar} ${c.radar === 1 ? "radar" : "radares"}`
    : "Nenhuma ainda (toca no velocímetro navegando)";
}

function fixRowHtml(f, kind) {
  const when = f.at ? new Date(f.at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "";
  const plate = kind === "lim"
    ? `<span class="dv-fix-plate${f.kmh < 0 ? " is-none" : ""}">${f.kmh < 0 ? "🤷" : f.kmh}</span>`
    : `<span class="dv-fix-plate is-radar">${f.kind === "del" ? "🚫" : "📸"}</span>`;
  // v2.38: trecho desenhado mostra o tamanho e até onde vai; ⇄ = vale nos dois sentidos
  const trecho = kind === "lim" && Array.isArray(f.path) ? ` · ${f.len || Math.round(drivePathLength(f.path))} m${f.endStreet ? ` até a ${escapeHtml(f.endStreet)}` : ""}` : "";
  const what = kind === "lim"
    ? `${f.kmh < 0 ? "Sem placa" : `${f.kmh} km/h`}${trecho}`
    : (f.kind === "del" ? "Radar que não existe" : `Tem radar${f.limit ? ` (${f.limit})` : ""}`);
  const dir = f.both ? "⇄ dois sentidos" : `sentido ${driveCompass(f.head)}`;
  const editing = kind === "lim" && nav.fixEdit === f.id;
  const map = `https://www.google.com/maps/search/?api=1&query=${f.lat},${f.lng}`;
  return `
    <div class="dv-fix-row${editing ? " is-edit" : ""}">
      <div class="dv-fix-main">
        ${plate}
        ${kind === "lim" ? driveFixSketch(f) : ""}
        <span class="dv-fix-txt"><b>${escapeHtml(f.street || "Rua sem nome")}</b><small>${what} · ${dir}${when ? ` · ${when}` : ""}</small></span>
        ${kind === "lim" ? "" : `<a class="dv-fix-btn" href="${map}" target="_blank" rel="noopener" aria-label="Ver no mapa">🗺️</a>`}
        ${kind === "lim" ? `<button type="button" class="dv-fix-btn" data-click="fmEditFix" data-id="${escapeHtml(f.id)}" aria-label="Editar no mapinha">✏</button>` : ""}
        <button type="button" class="dv-fix-btn is-del" data-click="delFix" data-kind="${kind}" data-id="${escapeHtml(f.id)}" aria-label="Apagar">🗑️</button>
      </div>
      ${editing ? `<div class="dv-lim-grid dv-fix-edit">
        ${DRIVE_LIMIT_CHOICES.map((k) => chip(String(k), "setLimitFixKmh", { id: f.id, kmh: k }, f.kmh === k ? " is-on" : "")).join("")}
        ${chip("🤷", "setLimitFixKmh", { id: f.id, kmh: -1 }, f.kmh < 0 ? " is-on" : "")}
      </div>` : ""}
    </div>`;
}

function renderFixesSheet() {
  const lims = [...(driveDb.limitFixes || [])].sort((a, b) => (b.at || 0) - (a.at || 0));
  const rads = [...(driveDb.radarFixes || [])].sort((a, b) => (b.at || 0) - (a.at || 0));
  const c = fixesCounts();
  document.getElementById("fixesSheetSub").textContent = c.lim || c.radar
    ? `${c.lim} ${c.lim === 1 ? "limite" : "limites"} · ${c.radar} ${c.radar === 1 ? "radar" : "radares"} · vale no celular e no 🚘 Auto`
    : "Tudo limpo: vale só a TomTom e a base de radares";
  const empty = (txt) => `<p class="dv-hint dv-fix-empty">${txt}</p>`;
  document.getElementById("fixesSheetBody").innerHTML = `
    <div class="dv-fm-map dv-fix-map" id="fixesMapBox"${c.lim || c.radar ? "" : " hidden"}></div>
    ${c.lim || c.radar ? '<p class="dv-hint">Roxo = trecho corrigido (toca nele pra editar), 🟠 = correção antiga de um ponto só.</p>' : ""}
    <button type="button" class="btn btn-outline btn-block" data-click="fmNewFix">✏ Marcar no mapa</button>
    <div class="section-title dv-title-row"><span>🐢 Limites</span><span class="dv-count">${c.lim}</span></div>
    <div class="dv-fix-list">${lims.length ? lims.map((f) => fixRowHtml(f, "lim")).join("") : empty("Nenhum limite corrigido. Navegando, toca no velocímetro; ou ✏ Marcar no mapa aqui de casa.")}</div>
    <div class="section-title dv-title-row"><span>📸 Radares</span><span class="dv-count">${c.radar}</span></div>
    <div class="dv-fix-list">${rads.length ? rads.map((f) => fixRowHtml(f, "radar")).join("") : empty("Nenhum radar marcado.")}</div>
    ${c.lim || c.radar ? `<div class="dv-fix-danger">
      ${c.lim ? `<button type="button" class="btn btn-outline btn-block" data-click="clearAllFixes" data-what="lim">🗑️ Apagar todos os limites (${c.lim})</button>` : ""}
      ${c.radar ? `<button type="button" class="btn btn-outline btn-block" data-click="clearAllFixes" data-what="radar">🗑️ Apagar todos os radares (${c.radar})</button>` : ""}
      ${c.lim && c.radar ? `<button type="button" class="btn btn-danger btn-block" data-click="clearAllFixes" data-what="all">☢️ Apagar tudo e voltar pro mapa puro</button>` : ""}
    </div>` : ""}`;
  renderFixesMenuDesc();
}

function openFixesSheet() {
  nav.fixEdit = null;
  closeTobaModal("settingsModal");
  renderFixesSheet();
  openTobaModal("fixesSheet");
  setTimeout(drawFixesMap, 150); // v2.38: mapão com todas (drive-fixmap.js)
}

function fixesChanged(msg) {
  if (!saveDriveDb({ silent: true })) { // também manda pro carro (tobaShareDriveTuning)
    renderFixesSheet();
    return false;
  }
  if (nav.route && typeof gameApplyLimits === "function") {
    gameApplyLimits(nav.route);
    if (typeof game === "object" && game) game.limRoute = null;
  }
  if (nav.route && typeof gameRefreshRadars === "function") gameRefreshRadars();
  renderFixesSheet();
  setTimeout(drawFixesMap, 50);
  if (msg) tobaToast(msg);
  return true;
}

function editLimitFix(el) {
  nav.fixEdit = nav.fixEdit === el.dataset.id ? null : el.dataset.id;
  renderFixesSheet();
}

function setLimitFixKmh(el) {
  const f = (driveDb.limitFixes || []).find((x) => x.id === el.dataset.id);
  const kmh = Number(el.dataset.kmh);
  if (!f || !kmh) return;
  f.kmh = kmh;
  f.at = Date.now();
  nav.fixEdit = null;
  fixesChanged(kmh < 0 ? "✏ Agora: sem placa" : `✏ Agora: ${kmh} km/h`);
}

function delFix(el) {
  const key = el.dataset.kind === "lim" ? "limitFixes" : "radarFixes";
  const before = driveDb[key] || [];
  driveDb[key] = before.filter((x) => x.id !== el.dataset.id);
  if (nav.fixEdit === el.dataset.id) nav.fixEdit = null;
  if (fixesChanged("")) driveUndoBar("🗑️ Correção apagada", { [key]: before }, () => fixesChanged(""));
}

async function clearAllFixes(el) {
  const what = el.dataset.what;
  const c = fixesCounts();
  const txt = what === "lim"
    ? `Apagar as ${c.lim} correções de limite? Volta a valer só a TomTom.`
    : what === "radar"
      ? `Apagar as ${c.radar} marcações de radar? Volta a valer só a base de radares.`
      : `Apagar TODAS as correções (${c.lim} limites e ${c.radar} radares)? Volta a valer só a TomTom e a base de radares, no celular e no carro.`;
  const ok = await showPageMessage(txt, { confirm: true, confirmLabel: "Apagar", title: "Resetar correções?", icon: "🧹" });
  if (!ok) return;
  if (what !== "radar") driveDb.limitFixes = [];
  if (what !== "lim") driveDb.radarFixes = [];
  nav.fixEdit = null;
  fixesChanged("🧹 Limpo! Agora é a TomTom pura");
}

function openStyleSheet() {
  renderStyleSheet();
  openTobaModal("styleSheet");
}

function pickVehicle(el) {
  const v = driveVehicle(el.dataset.id);
  if (!driveVehicleUnlocked(v, driveStatsNow())) {
    showPageMessage(`O ${v.icon} ${v.name} destrava com a conquista ${driveAchievementInfo(v.achievement)}`, { title: "Ainda trancado", icon: "🔒" });
    return;
  }
  storeDrivePrefs({ vehicle: v.id });
  renderStyleSheet();
  drawCar();
  renderPickVehicle();
  tobaToast(`${v.icon} ${v.name} na pista!`);
}

function pickRouteColor(el) {
  storeDrivePrefs({ routeColor: el.dataset.id });
  renderStyleSheet();
  drawRoute();
  drawCar(); // a seta é pintada na cor da rota
}

function pickSpeedo(el) {
  const v = driveSpeedo(el.dataset.id);
  if (!driveVehicleUnlocked(v, driveStatsNow())) {
    showPageMessage(`O velocímetro ${v.icon} ${v.name} destrava com a conquista ${driveAchievementInfo(v.achievement)}`, { title: "Ainda trancado", icon: "🔒" });
    return;
  }
  storeDrivePrefs({ speedo: v.id });
  renderStyleSheet();
  if (typeof renderSpeedo === "function" && nav.mode === "nav") renderSpeedo(...(game.speedoArgs || []));
  tobaToast(`${v.icon} Velocímetro ${v.name}!`);
}

function renderPickVehicle() {
  const btn = document.getElementById("styleOpenBtn");
  if (btn) btn.textContent = "🛠️ Correções e Customizações"; // v2.39: era "🎨 Personalizar · <carango>"
  const skin = document.getElementById("skinBtn");
  if (skin) {
    const v = currentVehicle();
    skin.textContent = v.icon;
    skin.setAttribute("aria-label", `Carango: ${v.name}. Toca pra trocar`);
  }
}

// v1.77: bolinha da skin (igual o 3D/2D): pula pro próximo carango destravado
function nextVehicle() {
  const stats = driveStatsNow();
  const open = DRIVE_VEHICLES.filter((v) => driveVehicleUnlocked(v, stats));
  const at = open.findIndex((v) => v.id === currentVehicle().id);
  const v = open[(at + 1) % open.length] || DRIVE_VEHICLES[0];
  storeDrivePrefs({ vehicle: v.id });
  drawCar();
  renderPickVehicle();
  tobaToast(`${v.icon} ${v.name}`);
}

// 🚦 trânsito ao vivo: ruas lentas/paradas da cidade (Mapbox Traffic) + trechos parados da rota (TomTom)
function toggleTraffic() {
  const on = !readDrivePrefs().traffic;
  storeDrivePrefs({ traffic: on });
  if (nav.map) nav.map.setTraffic(on);
  renderTrafficBtn();
  tobaToast(on ? "🚦 Trânsito ao vivo ligado" : "🚦 Trânsito desligado");
}

function renderTrafficBtn() {
  const on = readDrivePrefs().traffic;
  document.querySelectorAll("[data-click='toggleTraffic']").forEach((btn) => {
    btn.classList.toggle("is-off", !on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

// "TomTom · trânsito ao vivo" ou o plano B
function routeSourceLine(r) {
  if (r.provider === "tomtom") {
    const late = Math.round((r.trafficDelay || 0) / 60);
    if (late >= 2) return `🚦 Trânsito ao vivo: +${late} min de lentidão no caminho`;
    return late >= 1 ? "🚦 Trânsito ao vivo: quase livre (+1 min)" : "🚦 Trânsito ao vivo: caminho livre";
  }
  return "🗺️ Rota do OpenStreetMap (sem trânsito ao vivo)";
}

async function onMapClick(ev) {
  if (nav.mode !== "choose") return;
  const { lat, lng } = ev;
  const dest = { name: "Ponto no mapa", address: "", lat, lng };
  setDestination(dest);
  // nome da rua chega depois, sem segurar a rota
  try {
    const r = await driveReverse(lat, lng);
    const cur = nav.dest;
    if (cur && cur.lat === lat && cur.lng === lng && cur.name === "Ponto no mapa") {
      cur.name = r.name;
      cur.address = r.address;
      driveRememberRecent(cur);
      renderRoute();
    }
  } catch (err) {
    /* fica "Ponto no mapa" */
  }
}

/* ---------------------------------------------------------------------
 * Troca de tela
 * ------------------------------------------------------------------- */
async function setMode(mode) {
  const wasNav = nav.mode === "nav";
  nav.mode = mode;
  if (wasNav && mode !== "nav" && typeof gameStop === "function") gameStop();
  const inRoute = mode !== "pick";
  document.getElementById("pickView").hidden = inRoute;
  document.getElementById("routeView").hidden = !inRoute;
  document.body.classList.toggle("is-driving", inRoute);
  document.body.classList.toggle("is-nav", mode === "nav");
  if (mode === "pick") {
    renderPick();
    return;
  }
  try {
    await ensureMap();
  } catch (err) {
    const why = err?.why === "webgl"
      ? ["🧱", "Esse navegador não abre mapa 3D", "Atualiza o Chrome (ou liga a aceleração de hardware). A voz e a faixa da manobra funcionam igual; o ↗️ abre no Maps/Waze."]
      : navigator.onLine === false
        ? ["📡", "Mapa sem internet", "O mapa precisa de internet. A voz segue funcionando; dá pra ir pelo Google Maps/Waze no ↗️."]
        : ["😵", "O mapa não abriu", "O Mapbox não respondeu agora. Volta e tenta de novo; a voz segue funcionando e o ↗️ abre no Maps/Waze."];
    document.getElementById("driveMap").innerHTML = tobaEmpty(why[0], why[1], why[2], { compact: true });
  }
  setTimeout(() => nav.map && nav.map.resize(), 60);
  renderRoute();
}

function chooseOnMap() {
  startGps();
  nav.dest = null;
  nav.route = null;
  setMode("choose").then(() => {
    if (nav.map && nav.pos) nav.map.setView([nav.pos.lat, nav.pos.lng], 15);
    drawRoute();
  });
}

function routeBack() {
  if (nav.mode === "nav") {
    endNav();
    return;
  }
  // v1.77: desistiu da viagem que tinha voltado: guarda o que rodou e esquece
  if (nav.resuming) {
    closeActiveTrip(nav.resuming);
    nav.resuming = null;
  }
  nav.route = null;
  nav.dest = null;
  if (nav.map) drawRoute();
  setMode("pick");
}

/* ---------------------------------------------------------------------
 * Destino → rota (prévia)
 * ------------------------------------------------------------------- */
async function setDestination(dest) {
  nav.dest = { ...dest, lat: Number(dest.lat), lng: Number(dest.lng) };
  nav.route = null;
  nav.routeError = "";
  nav.loading = true;
  driveRememberRecent(nav.dest);
  await setMode("preview");
  if (nav.favMode) favOpen(); // v2.02: veio pra favoritar
  drawRoute();
  if (nav.map) nav.map.setView([nav.dest.lat, nav.dest.lng], 15);
  const target = nav.dest;
  const pos = await waitForFix();
  if (nav.dest !== target) return;
  if (!pos) {
    nav.loading = false;
    nav.routeError = nav.gpsError || "Não achei tua posição no GPS.";
    renderRoute();
    return;
  }
  try {
    const route = await driveFetchRoute(pos, target, { heading: pos.heading, speed: pos.speed });
    if (nav.dest !== target) return;
    nav.route = route;
    nav.routeId += 1;
  } catch (err) {
    nav.routeError = navigator.onLine === false ? "Sem internet pra montar a rota." : "O servidor de rotas não respondeu. Tenta de novo ou vai pelo Maps/Waze.";
  }
  nav.loading = false;
  drawRoute();
  renderRoute();
  fitRoute(); // depois do cartão pronto: a rota cabe no que sobrou de mapa
}

// Linha do "fim da viagem": previsto x feito (DANDANDAN MAX TOBASTEN = 10%+ antes)
function doneTimeLine(r) {
  if (!r.arrived || r.ahead === null || r.ahead === undefined) return "";
  const pct = Math.round(Math.abs(r.ahead) * 100);
  // v3.26: os tempos já estão nas raias da corrida logo acima
  if (r.ahead >= 1 - DRIVE_TOBASTEN_RATIO) return `<div class="dv-tobasten"><b>⚡ DANDANDAN MAX TOBASTEN!</b><span>${pct}% antes do previsto</span></div>`;
  if (Math.abs(r.ahead) <= DRIVE_SWISS_MARGIN) return `<div class="dv-timeline">⏱️ Relógio suíço: na hora certinha</div>`;
  return `<div class="dv-timeline">${r.ahead > 0 ? `🏁 ${pct}% antes` : `🐢 ${pct}% depois`} do previsto</div>`;
}

function retryRoute() {
  if (nav.dest) setDestination(nav.dest);
}

function isFavorite(dest) {
  return dest ? driveDb.favorites.find((f) => driveDist([f.lat, f.lng], [dest.lat, dest.lng]) < 40) || null : null;
}

function renderRoute() {
  const top = document.getElementById("routeTopText");
  const card = document.getElementById("previewCard");
  const banner = document.getElementById("navBanner");
  const panel = document.getElementById("navPanel");
  const then = document.getElementById("navThen");
  renderStyleBtn();
  document.getElementById("voiceBtn").textContent = readDrivePrefs().voice ? "🔊" : "🔇";
  renderTrafficBtn();
  requestAnimationFrame(driveLayout); // logo do Mapbox sempre à vista, acima do card
  const isNav = nav.mode === "nav";
  banner.hidden = !isNav;
  panel.hidden = !isNav;
  if (!isNav) renderArriveBtn(Infinity);
  if (!isNav) then.hidden = true;
  document.getElementById("routeTop").hidden = isNav;
  document.getElementById("recenterBtn").hidden = !isNav || nav.follow;

  if (nav.mode === "choose") {
    top.innerHTML = "👆 Toca no mapa onde tu quer ir";
    card.hidden = true;
    return;
  }
  if (nav.mode === "done") {
    top.textContent = "🏁 Fim da viagem";
    card.hidden = false;
    const r = nav.result || {};
    card.innerHTML = driveDoneCard(r);
    return;
  }
  if (isNav) {
    card.hidden = true;
    return;
  }
  // preview
  const d = nav.dest;
  top.innerHTML = d ? `<b>${escapeHtml(d.name)}</b>` : "";
  card.hidden = !d;
  if (!d) return;
  const fav = isFavorite(d);
  let body;
  if (nav.loading) {
    body = `<div class="dv-hint">🧭 ${nav.pos ? "Montando a rota..." : "Esperando o GPS achar tu..."}</div>`;
  } else if (nav.route) {
    body = drivePreviewBody(nav.route);
  } else {
    body = `<div class="dv-error">😵 ${escapeHtml(nav.routeError || "Sem rota.")}</div>`;
  }
  card.innerHTML = `
    <div class="dv-card-head">
      <span class="dv-card-text">
        <span class="dv-card-title">${escapeHtml(d.name)}</span>
        ${d.address ? `<span class="dv-card-sub">${escapeHtml(d.address)}</span>` : ""}
      </span>
      <button type="button" class="dv-round dv-fav${fav ? " is-on" : ""}" data-click="favOpen" aria-label="Favoritar">${fav ? "⭐" : "☆"}</button>
    </div>
    ${body}
    <div class="btn-row">
      <button type="button" class="btn btn-outline btn-grow-1" data-click="openOut">↗️ Maps</button>
      ${nav.route
        ? `<button type="button" class="btn btn-outline btn-grow-1" data-click="tellArrival">💬 Avisar</button>`
        : nav.loading ? "" : `<button type="button" class="btn btn-primary btn-grow-2" data-click="retryRoute">🔄 Tentar de novo</button>`}
    </div>
    ${nav.route ? `<button type="button" class="btn btn-primary dv-go" data-click="startNav">🚀 Partiu</button>` : ""}`;
}

/* ---------------------------------------------------------------------
 * Navegando
 * ------------------------------------------------------------------- */
// resumed (v1.77) = viagem que voltou depois do celular bloquear: segue a mesma
// viagem (começo, km, caminho), só com rota nova daqui
function startNav(resumed = null) {
  if (!nav.route || !nav.pos) return;
  nav.seg = 0;
  nav.along = 0;
  nav.offCount = 0;
  nav.spoken = {};
  nav.follow = true;
  // (o data-click passa o botão aqui: Partiu numa viagem que voltou sem rota usa nav.resuming)
  const back = resumed && resumed.trip ? resumed : nav.resuming;
  nav.resuming = null;
  const trip = back && back.trip ? back.trip : null;
  nav.trip = trip
    ? { ...trip, last: [nav.pos.lat, nav.pos.lng], resumed: true, lastTick: 0 }
    : { startedAt: Date.now(), m: 0, last: [nav.pos.lat, nav.pos.lng] };
  nav.lastTrafficCheck = Date.now();
  if (!trip) nav.trip.etaS = Math.round(nav.route.duration || 0); // previsão no Partiu (conquistas de tempo)
  driveKeepAwake(true);
  driveNativeKeepAlive(true);
  if (!nav.autoQuiet) driveAutoShare(nav.dest); // v1.78: o carro acompanha
  saveActiveTrip(true);
  setMode("nav").then(() => {
    gameStart();
    if (nav.map) nav.map.setView([nav.pos.lat, nav.pos.lng], 17);
    drawCar(); // v1.77: carango já na pista (sem esperar a próxima leitura do GPS)
    if (trip) {
      const eta = driveFormatClock(Date.now() + navTimeLeft(nav.route, 0) * 1000);
      driveSpeak(`Voltei! Seguindo pra ${nav.dest?.name || "o destino"}. Chegada às ${eta.replace(":", " e ")}.`);
      tobaToast("🔄 Rota de volta, piloto!");
      navTick();
      return;
    }
    const first = nav.route.steps.find((s) => s.type === "depart");
    const eta = driveFormatClock(Date.now() + navTimeLeft(nav.route, 0) * 1000);
    // A 1ª manobra longe já entra no "Partiu" (senão a fala de longe cortava ele)
    const next = driveNextStep(nav.route, 0);
    let then = "";
    if (next && next.step.type !== "arrive" && next.dist > 400) {
      nav.spoken[`${nav.routeId}:${next.index}:far`] = true;
      then = ` Em ${driveSpokenDist(next.dist)}, ${driveLowerFirst(next.step.alert)}.`;
    }
    driveSpeak(`Partiu! ${first?.pre ? `${first.pre}.` : ""}${then} Chegada prevista às ${eta.replace(":", " e ")}.`);
    navTick();
  });
}

function navTick() {
  const r = nav.route;
  const pos = nav.pos;
  if (!r || !pos) return;
  const here = [pos.lat, pos.lng];

  // Quilômetros rodados de verdade (só com GPS bom e sem pulo maluco)
  if (nav.trip && pos.acc <= 40) {
    const d = driveDist(nav.trip.last, here);
    if (d > 4 && d < 400) {
      nav.trip.m += d;
      nav.trip.last = here;
    } else if (d >= 400) {
      nav.trip.last = here;
    }
  }

  const loc = navSnap();
  if (loc) {
    nav.seg = loc.seg;
    nav.along = loc.along;
    const limit = Math.max(40, Math.min(pos.acc, 60) * 1.3);
    nav.offCount = loc.dist > limit && pos.acc <= 60 ? nav.offCount + 1 : 0;
  } else if (pos.acc <= 60) {
    nav.offCount += 1; // v2.13: nenhum pedaço da rota no rumo do carro por perto
  }
  const total = r.cum[r.cum.length - 1] || r.distance;
  const left = Math.max(0, total - nav.along);
  const toDest = driveDist(here, [nav.dest.lat, nav.dest.lng]);

  if (toDest <= DRIVE_ARRIVE_M || (left <= 20 && toDest < 120)) {
    arrive();
    return;
  }
  if (nav.offCount >= 3) reroute();
  else if (r.provider === "tomtom" && Date.now() - nav.lastTrafficCheck > DRIVE_TRAFFIC_CHECK_MS) checkTraffic(total);

  const next = driveNextStep(r, nav.along);
  renderNav(next, left, total);
  speakNext(next);
  gameTick(next, left, total);
  saveActiveTrip();

  if (nav.follow && nav.map) {
    const z = pos.speed > 22 ? 15 : pos.speed > 12 ? 16 : 17;
    const at = nav.carView ? [nav.carView.lat, nav.carView.lng] : here;
    nav.map.setView(at, Math.max(z, Math.min(nav.map.getZoom(), 18)), { animate: true });
  }
}

function renderNav(next, left, total) {
  const r = nav.route;
  const step = next?.step;
  const icon = document.getElementById("navIcon");
  const type = nav.rerouting ? "reroute" : step?.type || "straight";
  if (icon.dataset.type !== type) {
    icon.dataset.type = type;
    icon.innerHTML = nav.rerouting ? "🔄" : driveArrowSvg(type);
  }
  // a barrinha da faixa enche nos últimos 500 m até a manobra
  const near = next && !nav.rerouting ? Math.max(0, Math.min(1, 1 - next.dist / 500)) : 0;
  document.getElementById("navBanner").style.setProperty("--near", String(Math.round(near * 1000) / 1000));
  document.getElementById("navDist").textContent = nav.rerouting ? "Recalculando..." : next ? driveFormatDist(next.dist) : "--";
  document.getElementById("navText").textContent = nav.rerouting ? "Segura que o Cloba tá refazendo a rota" : step?.type === "arrive" ? `Teu destino: ${nav.dest?.name || "logo ali"}` : step?.text || "Siga em frente";
  if (nav.rerouting) {
    document.getElementById("navThen").hidden = true;
    return;
  }
  // "Depois:" quando a próxima manobra vem colada
  const after = next ? r.steps[next.index + 1] : null;
  const gap = after ? (r.cum[after.idx] || 0) - (r.cum[step.idx] || 0) : Infinity;
  const then = document.getElementById("navThen");
  then.hidden = !(after && gap < 250);
  if (!then.hidden) then.innerHTML = `Depois ${driveArrowSvg(after.type)} <b>${escapeHtml(after.type === "arrive" ? "tu chega" : after.street || after.text)}</b>`;
  const secs = navTimeLeft(r, nav.along); // v2.13: era regra de três pela distância
  document.getElementById("navEta").textContent = driveFormatClock(Date.now() + secs * 1000);
  document.getElementById("navLeft").textContent = left >= 1000 ? `${driveFormatKm(left)} km` : driveFormatDist(left);
  document.getElementById("navTime").textContent = driveFormatDuration(secs);
  renderNavRoad();
  renderArriveBtn(left);
  driveLayout();
}

// v1.73: 🏁 Cheguei (estacionou na rua do lado) aparece faltando até DRIVE_ARRIVE_BTN_M;
// aí o Encerrar encolhe pra "✕"
function renderArriveBtn(left) {
  const near = nav.mode === "nav" && Number.isFinite(left) && left <= DRIVE_ARRIVE_BTN_M;
  const btn = document.getElementById("arriveBtn");
  const end = document.getElementById("endBtn");
  if (!btn || !end || btn.hidden === !near) return;
  btn.hidden = !near;
  document.getElementById("navPanel").classList.toggle("is-near", near); // some 🚦 e 🎨: o ✕ caía fora da tela
  end.classList.toggle("is-compact", near);
  end.textContent = near ? "✕" : "✕ Encerrar";
  end.setAttribute("aria-label", "Encerrar sem chegar");
}

// conta igual a chegada de verdade (histórico, conquistas, "Já fui" do Places)
function arriveHere() {
  if (nav.mode !== "nav") return;
  driveShutUp();
  arrive();
}

// Fala de longe ("Em 300 metros, vire à direita...") e na hora ("Vire à direita...")
function speakNext(next) {
  if (!next || nav.rerouting) return;
  const step = next.step;
  if (step.type === "arrive") {
    const key = `${nav.routeId}:${next.index}:pre`;
    if (next.dist <= 400 && !nav.spoken[key]) {
      nav.spoken[key] = true;
      driveSpeak(`Em ${driveSpokenDist(next.dist)}, você chega ao destino.`);
    }
    return;
  }
  const v = Math.max(nav.pos?.speed || 0, 8);
  const preAt = Math.min(500, Math.max(150, v * 14));
  const nowAt = Math.min(90, Math.max(40, v * 5));
  const base = `${nav.routeId}:${next.index}`;
  if (!nav.spoken[`${base}:far`] && !nav.spoken[`${base}:pre`] && next.dist > preAt + 300) {
    nav.spoken[`${base}:far`] = true;
    if (next.dist > 900) driveSpeak(`Siga por ${driveSpokenDist(next.dist)}. Depois, ${driveLowerFirst(step.alert)}.`);
    return;
  }
  if (!nav.spoken[`${base}:pre`] && next.dist <= preAt && next.dist > nowAt) {
    nav.spoken[`${base}:pre`] = true;
    driveSpeak(`Em ${driveSpokenDist(next.dist)}, ${driveLowerFirst(step.alert)}.`);
    return;
  }
  if (!nav.spoken[`${base}:now`] && next.dist <= nowAt) {
    nav.spoken[`${base}:now`] = true;
    nav.spoken[`${base}:pre`] = true;
    driveSpeak(`${step.pre}.`);
  }
}

async function reroute() {
  if (nav.rerouting || Date.now() - nav.lastReroute < DRIVE_REROUTE_GAP_MS || !nav.pos || !nav.dest) return;
  nav.rerouting = true;
  nav.lastReroute = Date.now();
  driveSpeak("Recalculando.");
  renderNav(null, 0, 1);
  const target = nav.dest;
  try {
    const route = await driveFetchRoute(nav.pos, target, { heading: nav.pos.heading, speed: nav.pos.speed });
    if (nav.mode !== "nav" || nav.dest !== target) return;
    nav.route = route;
    nav.routeId += 1;
    nav.seg = 0;
    nav.along = 0;
    nav.offCount = 0;
    nav.spoken = {};
    drawRoute();
    gameLoadRadars(route);
    setTimeout(() => gameJoke("reroute"), 2500);
  } catch (err) {
    tobaToast(navigator.onLine === false ? "📡 Sem internet pra recalcular" : "😵 Rota não respondeu, tento de novo já já");
  } finally {
    nav.rerouting = false;
    nav.lastReroute = Date.now();
    if (nav.mode === "nav") navTick();
  }
}

// Navegando com TomTom: pergunta de novo como tá o trânsito daqui pra frente.
// Achou caminho bem mais rápido = troca e avisa; senão só acerta a chegada.
async function checkTraffic(total) {
  nav.lastTrafficCheck = Date.now();
  if (nav.rerouting || !nav.pos || !nav.dest || document.hidden) return;
  const target = nav.dest;
  const routeId = nav.routeId;
  let fresh = null;
  try {
    fresh = await driveFetchTomTom(nav.pos, target, { heading: nav.pos.heading, speed: nav.pos.speed });
  } catch (err) {
    fresh = null;
  }
  if (!fresh || nav.mode !== "nav" || nav.dest !== target || nav.routeId !== routeId || nav.rerouting) return;
  const r = nav.route;
  const nowLeft = driveRouteTimeLeft(r, nav.along); // v2.13: pelo tempo de cada trecho
  const save = nowLeft - fresh.duration;
  if (save >= DRIVE_SWAP_SAVE_S) {
    nav.route = fresh;
    nav.routeId += 1;
    nav.seg = 0;
    nav.along = 0;
    nav.offCount = 0;
    nav.spoken = {};
    drawRoute();
    gameLoadRadars(fresh);
    const min = Math.round(save / 60);
    tobaToast(`🚦 Caminho ${min} min mais rápido!`);
    driveSpeak(`Trânsito mudou. Achei um caminho ${min} minutos mais rápido.`);
    navTick();
    return;
  }
  // Mesmo caminho: só acerta a chegada com o trânsito de agora (v2.13: o acerto vai
  // encolhendo junto com o que falta, sem mexer no tempo de cada trecho)
  const plan = driveRouteTimeLeft({ ...r, live: null }, nav.along);
  r.live = { adj: fresh.duration - plan, base: Math.max(1, plan) };
  r.trafficDelay = fresh.trafficDelay;
}

function finishTrip(arrived) {
  const trip = nav.trip;
  nav.trip = null;
  driveKeepAwake(false);
  driveNativeKeepAlive(false);
  // v1.78: parou aqui (✕ Encerrar)? o carro para junto. Chegou: o carro chega sozinho.
  if (!arrived && !nav.autoQuiet) driveAutoShare(null);
  if (!trip) {
    clearActiveTrip();
    return { arrived, m: 0, s: 0 };
  }
  const s = (Date.now() - trip.startedAt) / 1000;
  nav.trip = trip; // gameTripExtras lê daqui
  const extras = gameTripExtras(arrived, s);
  nav.trip = null;
  let tripId = "";
  let waiting = false;
  // Viagem de mentirinha (abriu e fechou parado) não entra no histórico
  if (arrived || trip.m >= 300) {
    const row = {
      date: toIsoDate(new Date(trip.startedAt)),
      startedAt: trip.startedAt,
      endedAt: Date.now(),
      name: nav.dest?.name || "Destino",
      lat: nav.dest?.lat ?? null,
      lng: nav.dest?.lng ?? null,
      km: Math.round(trip.m / 100) / 10,
      arrived: Boolean(arrived),
      etaS: trip.etaS || 0,
      ...extras,
    };
    const saved = driveAddTrip(row); // v2.03: pode ter grudado na anterior
    tripId = saved?.id || "";
    // v3.26: não coube? a viagem espera na DRIVE_ACTIVE_KEY e entra na próxima vez que abrir
    waiting = !saved;
    if (waiting) keepDoneTrip(row);
    // Perfil confere as conquistas dv-* na hora (toba-player.js nesta página)
    if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "drive" });
  }
  if (!waiting) clearActiveTrip();
  const ahead = arrived ? driveTripAhead({ etaS: trip.etaS, startedAt: trip.startedAt, endedAt: Date.now() }) : null;
  const placeId = extras.placeId || "";
  return {
    arrived, m: trip.m, s, etaS: trip.etaS || 0, ahead, tripId, waiting,
    avgKmh: s > 60 ? Math.round((trip.m / 1000) / (s / 3600)) : 0,
    maxKmh: extras.maxKmh || 0,
    radars: extras.radars || 0,
    path: trip.path || [],
    ghost: arrived ? game.ghost : null,
    placeId,
    placeWant: Boolean(placeId) && readPlaceStatus(placeId) !== "been",
    unlocked: tripId ? gameNewAchievements() : [],
  };
}

/* v2.09 (pedido do Rafa): chegada com piada variada do Cloba (antes sempre "Nunca foi sorte",
 * que continua no sorteio). Mesma lista do ARRIVE_JOKES do NavEngine.java (Android Auto).
 * Nunca repete a última; com o 🤡 Cloba copiloto desligado fala só o lema. */
const DRIVE_ARRIVE_JOKES = [
  "Tô aqui chocado com a habilidade do motora.",
  "Voou na rota, pai!",
  "Nunca foi sorte, Cloba. Nunca foi sorte.",
  "Missão cumprida. Pode pegar o loot: sofá, café e gato no colo.",
  "Chegou inteiro, sem multa e com estilo. Isso aí é MAX TOBASTEN.",
  "O GPS fez a parte dele, mas quem pilotou foi você. Respeita!",
  "Que pilotagem, hein! O Toretto mandou mensagem pedindo aula.",
  "Destino alcançado. XP da viagem depositado com sucesso.",
  "Chegamos! Se alguém perguntar, foi tudo planejado desde o começo.",
  "Aterrissagem perfeita. Os passageiros aplaudem de pé. Ou aplaudiriam, se tivessem passageiros.",
  "Cheguei, chegamos, chegaram. Conjuga do jeito que quiser, o importante é que chegou.",
  "Boss da viagem derrotado. Sem perder nenhuma vida.",
  "Pode desligar o motor. Hoje o Cloba dorme orgulhoso.",
  "Chegou! Agora a parte difícil: a baliza. Boa sorte. Ah não, pera, nunca foi sorte.",
  "Motora de respeito. Chegou que nem entrega de app: rapidinho e sem amassar nada.",
  "Viagem zerada. Achievement desbloqueado: chegar vivo.",
  "Ufa! O copiloto aqui suou frio, mas você mandou bem demais.",
  "Chegou chegando! Avisa a vizinhança que o piloto voltou.",
  "Fim da linha, piloto. Foi uma honra ser teu copiloto hoje.",
  "Nem o Waze faria melhor. Tá, faria igual. Mas com menos estilo.",
];
let driveArriveLast = -1;

function driveArriveJoke() {
  if (!readDrivePrefs().copilot) return "Nunca foi sorte!";
  let i = Math.floor(Math.random() * DRIVE_ARRIVE_JOKES.length);
  if (i === driveArriveLast) i = (i + 1) % DRIVE_ARRIVE_JOKES.length;
  driveArriveLast = i;
  return DRIVE_ARRIVE_JOKES[i];
}

function arrive() {
  if (nav.mode !== "nav") return;
  nav.result = finishTrip(true);
  const name = nav.dest?.name && nav.dest.name !== "Ponto no mapa" ? ` em ${nav.dest.name}` : "";
  const joke = driveArriveJoke();
  nav.result.joke = joke;
  driveSpeak(`Você chegou${name}. ${joke}`);
  if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  setMode("done").then(() => fitRoute());
}

async function endNav() {
  const ok = await showPageMessage("Encerrar a navegação?", { title: "Parar por aqui?", icon: "🛑", confirm: true, confirmLabel: "Encerrar", cancelLabel: "Seguir" });
  if (!ok || nav.mode !== "nav") return;
  driveShutUp();
  nav.result = finishTrip(false);
  setMode("done").then(() => fitRoute());
}

function recenter() {
  nav.follow = true;
  document.getElementById("recenterBtn").hidden = true;
  if (nav.map && nav.pos) nav.map.setView([nav.pos.lat, nav.pos.lng], 17);
  if (typeof gameApplyView === "function") gameApplyView();
}

function toggleVoice() {
  const on = !readDrivePrefs().voice;
  storeDrivePrefs({ voice: on });
  if (!on) driveShutUp();
  document.getElementById("voiceBtn").textContent = on ? "🔊" : "🔇";
  document.getElementById("prefVoice").checked = on;
  tobaToast(on ? "🔊 Voz ligada" : "🔇 Voz desligada");
}

/* ---------------------------------------------------------------------
 * Maps / Waze
 * ------------------------------------------------------------------- */
function openOut() {
  if (!nav.dest) return;
  openTobaModal("outSheet");
}

function openGoogleMaps() {
  closeTobaModal("outSheet");
  if (nav.dest) driveOpenExternal(driveGoogleMapsUrl(nav.dest));
}

function openWaze() {
  closeTobaModal("outSheet");
  if (nav.dest) driveOpenExternal(driveWazeUrl(nav.dest));
}

/* ---------------------------------------------------------------------
 * ⭐ Favoritos
 * ------------------------------------------------------------------- */
function renderFavEmojis() {
  document.getElementById("favEmojiChips").innerHTML = DRIVE_FAV_EMOJIS.map((e) => chip(e, "favEmojiPick", { e }, ` dv-emoji${e === nav.favEmoji ? " is-on" : ""}`)).join("");
}

function favOpen() {
  if (!nav.dest) return;
  const fav = isFavorite(nav.dest);
  const preset = !fav && nav.favMode ? nav.favPreset : null; // v3.26: ＋ 🏠 Casa já vem preenchido
  nav.favEmoji = fav ? fav.emoji : preset?.emoji || "⭐";
  document.getElementById("favSheetTitle").textContent = fav ? "⭐ Editar favorito" : "⭐ Favoritar";
  document.getElementById("favName").value = fav ? fav.name : preset?.name ? preset.name : nav.dest.name === "Ponto no mapa" ? "" : nav.dest.name;
  document.getElementById("favDeleteBtn").hidden = !fav;
  renderFavEmojis();
  openTobaModal("favSheet");
}

function favEmojiPick(el) {
  nav.favEmoji = el.dataset.e;
  const name = document.getElementById("favName");
  const auto = { "🏠": "Casa", "💼": "Trampo" };
  if (!name.value.trim() && auto[nav.favEmoji]) name.value = auto[nav.favEmoji];
  renderFavEmojis();
}

// v2.02: modo favoritar (veio do ➕ do hub): faixa em cima e, com o destino escolhido, abre o ⭐ sozinho
function renderFavMode() {
  const el = document.getElementById("favModeBanner");
  if (el) el.hidden = !nav.favMode;
}

function cancelFavMode() {
  nav.favMode = false;
  nav.favPreset = null;
  renderFavMode();
  renderUsual();
}

function saveFav() {
  if (!nav.dest) return;
  const name = document.getElementById("favName").value.trim() || nav.dest.name || "Favorito";
  const fav = isFavorite(nav.dest);
  if (fav) {
    fav.name = name;
    fav.emoji = nav.favEmoji;
  } else {
    driveDb.favorites.push({ id: driveNewId("fv"), name, emoji: nav.favEmoji, lat: nav.dest.lat, lng: nav.dest.lng, address: nav.dest.address || "", createdAt: Date.now() });
  }
  if (!saveDriveDb()) return; // a folha fica aberta com o que tu escreveu
  closeTobaModal("favSheet");
  if (nav.favMode) {
    const here = nav.favMode === "here"; // v3.26: veio do ＋ dos favoritos desta tela
    nav.favMode = false;
    nav.favPreset = null;
    renderFavMode();
    if (here) {
      routeBack();
      return;
    }
    // voltou pro ⭐ Favoritos do hub, já com o novo na lista
    window.location.href = "../TobaRacing-Index.html#favs";
    return;
  }
  renderRoute();
}

function deleteFav() {
  const fav = isFavorite(nav.dest);
  if (!fav) return;
  const before = driveDb.favorites;
  driveDb.favorites = before.filter((f) => f.id !== fav.id);
  if (!saveDriveDb({ silent: true })) return;
  closeTobaModal("favSheet");
  renderRoute();
  driveUndoBar(`${fav.emoji} ${fav.name} saiu dos favoritos`, { favorites: before }, renderRoute);
}

/* ---------------------------------------------------------------------
 * ⚙️ preferências
 * ------------------------------------------------------------------- */
function syncPrefInputs() {
  const p = readDrivePrefs();
  document.getElementById("prefVoice").checked = p.voice;
  document.getElementById("prefAwake").checked = p.keepAwake;
  document.getElementById("prefTolls").checked = p.avoidTolls;
  document.getElementById("prefCopilot").checked = p.copilot;
  document.getElementById("prefGame").checked = p.gameView;
  renderFixesMenuDesc(); // v2.16
}

function prefChange() {
  storeDrivePrefs({
    voice: document.getElementById("prefVoice").checked,
    keepAwake: document.getElementById("prefAwake").checked,
    avoidTolls: document.getElementById("prefTolls").checked,
    copilot: document.getElementById("prefCopilot").checked,
    gameView: document.getElementById("prefGame").checked,
  });
  if (typeof gameApplyView === "function" && nav.mode === "nav") gameApplyView();
  if (nav.mode === "nav") driveKeepAwake(true);
  if (!readDrivePrefs().voice) driveShutUp();
  tobaSaved();
}

function testVoice() {
  if (!("speechSynthesis" in window)) {
    showPageMessage("Esse navegador não tem voz. No Chrome do Android tem.", { title: "Sem voz", icon: "🔇" });
    return;
  }
  if (!readDrivePrefs().voice) storeDrivePrefs({ voice: true });
  syncPrefInputs();
  driveSpeak("Em 300 metros, vire à direita. Nunca foi sorte, Cloba!");
}

/* ---------------------------------------------------------------------
 * Abertura
 * ------------------------------------------------------------------- */
function onDriveDataReplaced() {
  if (nav.mode === "pick") renderPick();
  else renderRoute();
}

tobaActions({
  cancelFavMode,
  searchSubmit,
  goResult,
  goRecent,
  goFav,
  goPlace,
  openPlacesList,
  clearRecent,
  driveUndo,
  addFavHere,
  goUsual,
  tellArrival,
  chooseOnMap,
  routeBack,
  retryRoute,
  startNav,
  endNav,
  arriveHere,
  nextVehicle,
  recenter,
  toggleVoice,
  toggleMapStyle,
  toggleTraffic,
  openStyleSheet,
  followCarRoute,
  openLimitSheet,
  pickLimitFix,
  clearLimitFix,
  pickRadarAdd,
  openFixesSheet,
  editLimitFix,
  setLimitFixKmh,
  delFix,
  clearAllFixes,
  pickRadarDel,
  clearRadarFix,
  openReport,
  reportLimit,
  reportRadarSel,
  reportRadarSet,
  reportRadarDir,
  reportRadarSave,
  reportRadarUnmove,
  reportNewStart,
  reportNewCancel,
  reportNewHere,
  reportNewDir,
  reportNewDel,
  reportDismiss,
  pickVehicle,
  pickRouteColor,
  pickSpeedo,
  pickLight,
  openOut,
  openGoogleMaps,
  openWaze,
  favOpen,
  favEmojiPick,
  saveFav,
  deleteFav,
  prefChange,
  testVoice,
});

// Saiu da página no meio da viagem: até a v1.76 encerrava a viagem aqui (e a rota
// sumia quando o Android recarregava o app com a tela bloqueada). v1.77: só guarda
// onde parou; abrindo de novo, a rota volta (resumeActiveTrip).
window.addEventListener("pagehide", () => {
  if (nav.mode === "nav") saveActiveTrip(true);
});

// v1.77: tela de volta (desbloqueou): GPS de novo, guarda a viagem e redesenha
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (nav.mode === "nav") saveActiveTrip(true);
    return;
  }
  // v2.14: voltou do carro? 📍 marcados entram na lista
  if (driveImportAutoReports() && nav.mode === "pick") renderReports();
  if (nav.mode === "pick" && typeof renderCarBox === "function") renderCarBox(); // v2.39
  if (nav.mode !== "nav") return;
  wakeGps();
  driveKeepAwake(true);
  setTimeout(() => {
    if (nav.mode !== "nav") return;
    nav.map?.resize();
    drawCar();
    navTick();
  }, 300);
});

/* ---------------------------------------------------------------------
 * v1.77: viagem em andamento guardada (sobrevive ao app recarregar)
 * Só o necessário: destino, começo, km, caminho e os números do modo jogo.
 * Nunca entra no TOBA_DRIVE_DB (lá só vai a viagem terminada, pelo finishTrip).
 * ------------------------------------------------------------------- */
function saveActiveTrip(force = false) {
  if (nav.mode !== "nav" && !force) return;
  if (!nav.trip || !nav.dest) return;
  if (!force && Date.now() - nav.activeSavedAt < DRIVE_ACTIVE_SAVE_MS) return;
  nav.activeSavedAt = Date.now();
  const t = nav.trip;
  const keep = { ...t };
  delete keep.lastTick;
  delete keep.resumed;
  if (Array.isArray(keep.path) && keep.path.length > 4000) keep.path = keep.path.slice(-4000);
  try {
    localStorage.setItem(DRIVE_ACTIVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), dest: nav.dest, trip: keep }));
  } catch (err) {
    /* storage cheio: segue sem salvar */
  }
}

function readActiveTrip() {
  try {
    const a = JSON.parse(localStorage.getItem(DRIVE_ACTIVE_KEY) || "null");
    if (!a || !a.dest || !a.trip || !driveValidPoint({ lat: Number(a.dest.lat), lng: Number(a.dest.lng) })) return null;
    if (!Number.isFinite(Number(a.trip.startedAt))) return null;
    return a;
  } catch (err) {
    return null;
  }
}

function clearActiveTrip() {
  try {
    localStorage.removeItem(DRIVE_ACTIVE_KEY);
  } catch (err) {
    /* nada */
  }
}

// Viagem que acabou e não coube no banco: espera aqui (sem o caminho, pra ocupar pouco)
function keepDoneTrip(row) {
  try {
    localStorage.setItem(DRIVE_ACTIVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), dest: { name: row.name, lat: row.lat, lng: row.lng }, trip: { startedAt: row.startedAt, m: row.km * 1000 }, done: row }));
  } catch (err) {
    /* nem isso coube: fica a última gravada no caminho */
  }
}

// Viagem guardada que não vai voltar (velha ou trocou de destino): entra no
// histórico como "encerrada" com os km que rodou, igual o ✕ Encerrar
function closeActiveTrip(a) {
  const t = a.trip;
  if (!a.done && (!t || !(Number(t.m) >= 300))) {
    clearActiveTrip();
    return;
  }
  const endedAt = Math.min(Date.now(), Number(a.savedAt) || Date.now());
  const row = a.done || {
    date: toIsoDate(new Date(Number(t.startedAt))),
    startedAt: Number(t.startedAt),
    endedAt,
    name: a.dest.name || "Destino",
    lat: Number(a.dest.lat),
    lng: Number(a.dest.lng),
    km: Math.round(Number(t.m) / 100) / 10,
    arrived: false,
    etaS: Number(t.etaS) || 0,
    ...(Number.isFinite(Number(t.startLat)) ? { startLat: Math.round(t.startLat * 1e6) / 1e6, startLng: Math.round(t.startLng * 1e6) / 1e6 } : {}),
    maxKmh: Math.round(Number(t.maxKmh) || 0),
    radars: Number(t.radars) || 0,
    ...(t.placeId ? { placeId: String(t.placeId) } : {}),
  };
  // v3.26: só esquece a viagem guardada depois que ela entrou no histórico
  if (driveAddTrip(row)) clearActiveTrip();
  else keepDoneTrip(row);
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "drive" });
}

// Abriu a página com viagem guardada: volta pra rota (rota nova daqui até o destino)
async function resumeActiveTrip(a) {
  nav.dest = { ...a.dest, lat: Number(a.dest.lat), lng: Number(a.dest.lng) };
  nav.route = null;
  nav.routeError = "";
  nav.loading = true;
  nav.resuming = a;
  await setMode("preview");
  drawRoute();
  const target = nav.dest;
  const pos = await waitForFix(20000);
  if (nav.dest !== target) return;
  try {
    if (!pos) throw new Error("sem gps");
    const route = await driveFetchRoute(pos, target, { heading: pos.heading, speed: pos.speed });
    if (nav.dest !== target) return;
    nav.route = route;
    nav.routeId += 1;
    nav.loading = false;
    nav.resuming = null;
    drawRoute();
    startNav(a);
  } catch (err) {
    // sem GPS ou sem rota: fica na prévia (🚀 Partiu continua a MESMA viagem)
    nav.loading = false;
    nav.routeError = !pos ? nav.gpsError || "Não achei tua posição no GPS." : navigator.onLine === false ? "Sem internet pra montar a rota." : "O servidor de rotas não respondeu. Tenta de novo ou vai pelo Maps/Waze.";
    renderRoute();
  }
}

// v1.77: APK 1.6+ segura o GPS e a voz com a tela apagada (serviço em primeiro plano)
function driveNativeKeepAlive(on) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.navKeepAlive !== "function") return;
  try {
    TOBA_NATIVE.navKeepAlive(Boolean(on), on ? `Indo pra ${nav.dest?.name || "o destino"}` : "");
  } catch (err) {
    /* APK sem a ponte: segue só com a tela acesa */
  }
}

/* ---------------------------------------------------------------------
 * v1.78 (APK 1.7): rota junta com o Android Auto (DriveSync.java)
 * Nada novo no localStorage: o carro guarda a rota dele no app.
 * ------------------------------------------------------------------- */
function driveAutoShare(dest) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoRoute !== "function") return;
  try {
    TOBA_NATIVE.autoRoute(dest ? JSON.stringify({ name: dest.name || "Destino", address: dest.address || "", lat: Number(dest.lat), lng: Number(dest.lng) }) : "");
  } catch (err) {
    /* APK sem a ponte nova: cada um na sua */
  }
}

// Rota que o carro está fazendo agora ({ name, address, lat, lng }) ou null
function driveAutoRouteNow() {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoRouteNow !== "function") return null;
  try {
    const d = JSON.parse(TOBA_NATIVE.autoRouteNow() || "null");
    return d && driveValidPoint({ lat: Number(d.lat), lng: Number(d.lng) }) ? d : null;
  } catch (err) {
    return null;
  }
}

// Carro navegando = a voz sai no carro (driveSpeak do celular fica mudo)
function driveAutoNavigating() {
  return Boolean(driveAutoRouteNow());
}

function driveSameDest(a, b) {
  return Boolean(a && b) && driveDist([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]) < 80;
}

// O carro começou rota: o celular segue a mesma (prévia rapidinha e Partiu sozinho)
async function driveFollowAuto(d) {
  const dest = { name: d.name || "Destino", address: d.address || "", lat: Number(d.lat), lng: Number(d.lng) };
  if (!driveValidPoint(dest)) return;
  if ((nav.mode === "nav" || nav.loading) && driveSameDest(nav.dest, dest)) return;
  nav.autoQuiet = true;
  if (nav.mode === "nav") nav.result = finishTrip(false);
  nav.autoQuiet = false;
  tobaToast(`🚘 Rota do Android Auto: ${dest.name}`);
  await setDestination(dest);
  if (nav.mode === "preview" && nav.route && driveSameDest(nav.dest, dest)) {
    nav.autoQuiet = true; // não precisa mandar de volta pro carro
    startNav();
    nav.autoQuiet = false;
  }
}

window.onTobaAutoRoute = function onTobaAutoRoute(d) {
  if (!d) return;
  if (d.end) {
    // v2.02: o carro já anotou a viagem no diário dele: puxa pro histórico (sem duplicar a do celular)
    setTimeout(() => {
      const reps = driveImportAutoReports(); // v2.14: 📍 marcados no carro
      if ((driveImportAutoTrips() || reps) && nav.mode === "pick") renderPick();
      else if (nav.mode === "pick" && typeof renderCarBox === "function") renderCarBox(); // v2.39: some o 🚘
    }, 1500);
    // só encerra se for a MESMA rota (o carro pode estar trocando de destino)
    if (nav.mode !== "nav" || !driveSameDest(nav.dest, d)) return;
    nav.autoQuiet = true;
    if (d.arrived) {
      arrive();
    } else {
      driveShutUp();
      nav.result = finishTrip(false);
      setMode("done").then(() => fitRoute());
      tobaToast("🚘 Rota encerrada no carro");
    }
    nav.autoQuiet = false;
    return;
  }
  // v2.39 (Rafa): o celular só segue a rota do carro se JÁ estava navegando. Na tela de
  // escolher, só aparece o cartão 🚘 (com 🧭 Acompanhar aqui e 🛠️ Correções e Customizações).
  if (nav.mode === "nav" || nav.loading) {
    driveFollowAuto(d);
    return;
  }
  if (nav.mode === "pick" && typeof renderCarBox === "function") renderCarBox(d);
};

// v2.39: 🧭 Acompanhar aqui (cartão 🚘): agora o celular entra na rota do carro só quando o Rafa pede
function followCarRoute() {
  const d = driveAutoRouteNow();
  if (!d) {
    tobaToast("🚘 O carro não tá navegando agora");
    if (typeof renderCarBox === "function") renderCarBox();
    return;
  }
  startGps();
  driveFollowAuto(d);
}

(function initDrive() {
  syncPrefInputs();
  renderPickVehicle();
  renderGpsStatus();
  // Já deu permissão antes? liga o GPS de cara pra ordenar por distância
  if (navigator.permissions?.query) {
    navigator.permissions.query({ name: "geolocation" }).then((st) => {
      if (st.state === "granted") startGps();
    }).catch(() => {});
  }
  const qs = new URLSearchParams(location.search);
  const lat = Number(qs.get("lat"));
  const lng = Number(qs.get("lng"));
  const hasQs = Boolean(qs.get("lat") && qs.get("lng") && driveValidPoint({ lat, lng }));
  // v1.77: viagem que ficou no meio (celular bloqueou, app recarregou)
  const active = readActiveTrip();
  if (active) {
    const fresh = Date.now() - Number(active.savedAt || 0) <= DRIVE_RESUME_MAX_MS;
    const same = !hasQs || driveDist([lat, lng], [Number(active.dest.lat), Number(active.dest.lng)]) < 60;
    if (fresh && same && !active.done) {
      startGps();
      resumeActiveTrip(active);
      return;
    }
    closeActiveTrip(active);
  }
  // v1.78 até v2.38: o carro já estava navegando = o celular abria o mapa na mesma rota sozinho.
  // v2.39 (Rafa): não abre mais. Fica na tela de escolher com o cartão 🚘 (renderCarBox): dali dá
  // pra 🧭 Acompanhar aqui ou abrir 🛠️ Correções e Customizações parado no farol.
  // v2.02: ➕ do ⭐ Favoritos do hub do Racing (?fav=1): escolhe o lugar e já abre o Favoritar
  if (qs.get("fav") === "1") {
    nav.favMode = true;
    setMode("pick");
    renderFavMode();
    setTimeout(() => document.getElementById("driveQuery")?.focus(), 200);
    return;
  }
  if (hasQs) {
    setDestination({ name: qs.get("name") || "Destino", address: qs.get("address") || "", lat, lng, ...(qs.get("place") ? { placeId: qs.get("place") } : {}) });
  } else {
    setMode("pick");
  }
})();
