/* =====================================================================
 * Toba Drive · ✏ correção no mapinha (v2.38)
 * Sherlock da Rua Jorge Valim: a TomTom serrilha 30/80/20/30/20 numa rua que é 20 e depois
 * 30. O Rafa marcava a correção e "ficava sem saber o que tava alterando". Agora toda
 * correção de limite vira um TRECHO desenhado num mapinha (Leaflet + tobaBaseTiles, o mesmo
 * do Places e da Caminhada: não gasta abertura do Mapbox):
 * - ▶ começo e ⏹ fim arrastáveis (ou toque no mapa = ⏹ vai pra lá);
 * - o trecho segue a rua de verdade: navegando, pega a própria rota; senão pede uma rotinha
 *   curta do ▶ ao ⏹ pra TomTom (driveFetchTomTom, conta no limite de rotas do dia);
 * - roxo = o que vai mudar; cinza com plaquinhas = o que a TomTom dizia;
 * - ⇄ Vale nos dois sentidos.
 * De onde abre (st.origin): "nav" (toque no velocímetro → número), "report" (📍 marcado no
 * carro), "edit" (✏ Minhas correções), "new" (✏ Marcar no mapa, de casa).
 * Grava em TOBA_DRIVE_DB.limitFixes { ..., path, len, both?, endStreet? } (drive-core.js);
 * a regra de aplicar mora em drive-metrics.js (driveBuildLimits) e no LimitMatch.java.
 * O 📍 marcado no carro também ganha mapinha com os radares e o sentido (repMap).
 * drive.js e este arquivo nunca chamam mapboxgl: aqui é só Leaflet.
 * ===================================================================== */
const DRIVE_FM_LEAFLET_CSS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
const DRIVE_FM_LEAFLET_JS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
const DRIVE_FM_COLOR = "#a371f7"; // roxo = tua correção
const DRIVE_FM_COLOR_2 = "#39d0c8"; // outra correção tua por perto
const DRIVE_FM_SNAP_M = 40; // ▶/⏹ a até 40 m da rota: gruda nela
const DRIVE_FM_MIN_M = 25;
const DRIVE_FM_MAX_M = 3000;
const DRIVE_FM_DEFAULT_MIN_M = 60;
const DRIVE_FM_DEFAULT_MAX_M = 1500;
const DRIVE_FM_SP = [-23.5505, -46.6333];

const fixMap = { promise: null, map: null, layer: null, st: null, seq: 0 };
const repMap = { map: null, layer: null };
const fixesMap = { map: null, layer: null };

function loadDriveLeaflet() {
  if (window.L) return Promise.resolve();
  if (!fixMap.promise) {
    fixMap.promise = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = DRIVE_FM_LEAFLET_CSS;
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = DRIVE_FM_LEAFLET_JS;
      js.onload = () => (window.L ? resolve() : reject(new Error("Leaflet sem L")));
      js.onerror = () => reject(new Error("Leaflet não carregou"));
      document.head.appendChild(js);
    }).catch((err) => {
      fixMap.promise = null; // tenta de novo na próxima
      throw err;
    });
  }
  return fixMap.promise;
}

// Cria (uma vez) um mapa Leaflet num container fixo do HTML. holder = fixMap/repMap/fixesMap
function driveFmEnsureMap(holder, boxId, onClick) {
  const box = document.getElementById(boxId);
  if (!box || !window.L) return null;
  if (holder.map && holder.map.getContainer() === box) {
    holder.map.invalidateSize();
    return holder.map;
  }
  if (holder.map) {
    // a folha redesenhou o container (innerHTML): o mapa velho sai
    try {
      holder.map.remove();
    } catch (err) {
      /* já saiu */
    }
    holder.map = null;
  }
  const map = L.map(box, { zoomControl: false, attributionControl: true, tap: true });
  if (typeof tobaBaseTiles === "function") tobaBaseTiles(map, "dark", { cartoKey: "" });
  map.attributionControl.setPrefix(false);
  holder.map = map;
  holder.layer = L.layerGroup().addTo(map);
  if (onClick) map.on("click", onClick);
  return map;
}

function driveFmLL(p) {
  return L.latLng(p[0], p[1]);
}

// plaquinha redonda de limite (km/h) no mapa
function driveFmPlate(p, kmh, color, big) {
  const txt = kmh > 0 ? String(kmh) : "🤷";
  const size = big ? 30 : 24;
  return L.marker(driveFmLL(p), {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: "dv-fm-plate-ic",
      html: `<span class="dv-fm-plate${big ? " is-big" : ""}" style="border-color:${color}">${txt}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    }),
  });
}

// seta do sentido (rumo em graus, mapa sempre com o norte pra cima)
function driveFmArrow(p, head, color, label = "") {
  return L.marker(driveFmLL(p), {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({
      className: "dv-fm-arrow-ic",
      html: `<span class="dv-fm-arrow" style="transform:rotate(${Math.round(head)}deg);color:${color}">➤</span>${label}`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    }),
  });
}

function driveFmHandle(p, kind, draggable, onEnd) {
  const m = L.marker(driveFmLL(p), {
    draggable,
    autoPan: true,
    icon: L.divIcon({
      className: "dv-fm-handle-ic",
      html: `<span class="dv-fm-handle is-${kind}">${kind === "start" ? "▶" : kind === "end" ? "■" : "📍"}</span>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    }),
  });
  if (draggable && onEnd) m.on("dragend", () => onEnd(m.getLatLng()));
  return m;
}

/* ---------- caminho pela rota (navegando) ---------- */
// ponto mais perto da rota inteira: { along, dist, seg }
function driveFmOnRoute(route, p) {
  const { coords, cum } = route || {};
  if (!coords || coords.length < 2) return null;
  let best = null;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const pr = driveProjectOnSegment(p, coords[i], coords[i + 1]);
    if (!best || pr.dist < best.dist) best = { dist: pr.dist, seg: i, along: cum[i] + pr.t * (cum[i + 1] - cum[i]) };
  }
  return best;
}

function driveFmAlongPoint(route, along) {
  const { cum } = route;
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < along) i += 1;
  return drivePointAlong(route, i, along);
}

// pedaço da rota entre dois "along" (metros)
function driveFmRouteSlice(route, a, b) {
  const { coords, cum } = route;
  const out = [driveFmAlongPoint(route, a)];
  for (let i = 0; i < coords.length; i += 1) if (cum[i] > a && cum[i] < b) out.push(coords[i]);
  out.push(driveFmAlongPoint(route, b));
  return out;
}

// rua no "along" da rota (da manobra que já passou)
function driveFmStreetAt(route, along) {
  const steps = route?.steps || [];
  let name = "";
  steps.forEach((s) => {
    if ((route.cum[s.idx] ?? 0) <= along + 3 && s.street) name = s.street;
  });
  return name;
}

// ⏹ padrão navegando: onde a rua muda na rota (60 m a 1,5 km na frente do ▶)
function driveFmDefaultEnd(route, startAlong) {
  const total = route.cum[route.cum.length - 1] || 0;
  const here = driveFmStreetAt(route, startAlong);
  let end = Math.min(total, startAlong + DRIVE_FM_DEFAULT_MAX_M);
  for (const s of route.steps || []) {
    const at = route.cum[s.idx] ?? 0;
    if (at <= startAlong + 30) continue;
    if (s.street && here && s.street === here) continue; // mesma rua (ex.: siga em frente)
    end = Math.min(end, at);
    break;
  }
  return Math.max(Math.min(total, startAlong + DRIVE_FM_DEFAULT_MIN_M), end);
}

// limites da TomTom por pedaço [{a, b, kmh, raw}] dentro de [from, to] metros da rota
function driveFmTomTomPieces(route, from, to) {
  if (!route?.coords) return [];
  if (!Array.isArray(route.limTT) && typeof driveBuildLimits === "function") {
    try {
      driveBuildLimits(route, []);
    } catch (err) {
      /* sem limite */
    }
  }
  const tt = route.limTTRaw || route.limTT || [];
  const pieces = [];
  for (let i = 0; i < route.coords.length - 1; i += 1) {
    const a = route.cum[i];
    const b = route.cum[i + 1];
    if (b < from || a > to) continue;
    const kmh = tt[i] || 0;
    const last = pieces[pieces.length - 1];
    if (last && last.kmh === kmh && last.i1 === i) {
      last.i1 = i + 1;
      last.b = b;
    } else {
      pieces.push({ i0: i, i1: i + 1, a, b, kmh });
    }
  }
  return pieces.map((p) => ({ ...p, pts: route.coords.slice(p.i0, p.i1 + 1) }));
}

/* ---------- abrir ---------- */
// st: { origin, kmh?, start?, end?, path?, head?, both?, street?, endStreet?, editId?, reportAt?, route?, ahead?, back? }
function openFixMap(st) {
  fixMap.seq += 1;
  fixMap.st = { kmh: 0, both: false, busy: false, err: "", pick: "", ...st };
  const s = fixMap.st;
  if (s.route && s.start && !s.path) {
    // navegando: ▶ na rota e ⏹ onde a rua muda
    const on = driveFmOnRoute(s.route, s.start);
    if (on) {
      s.startAlong = on.along;
      s.endAlong = driveFmDefaultEnd(s.route, on.along);
      s.start = driveFmAlongPoint(s.route, s.startAlong);
      s.end = driveFmAlongPoint(s.route, s.endAlong);
      s.path = driveFmRouteSlice(s.route, s.startAlong, s.endAlong);
      s.endStreet = driveFmStreetAt(s.route, s.endAlong + 5);
    }
  } else if (s.ahead && s.start && !s.path) {
    // 📍 do carro com a rota até o fim da rua (APK 4.0)
    s.path = s.ahead.slice();
    s.end = s.path[s.path.length - 1];
  }
  renderFixMapPanel();
  openTobaModal("fixMapSheet");
  loadDriveLeaflet()
    .then(() => setTimeout(() => drawFixMap(true), 120))
    .catch(() => {
      s.err = "O mapa não carregou (sem internet?). Dá pra salvar só o ponto.";
      renderFixMapPanel();
    });
}

function fixMapTitle(s) {
  if (s.origin === "edit") return "✏ Editar correção";
  if (s.origin === "new") return "✏ Marcar no mapa";
  return s.kmh ? `✏ ${s.kmh > 0 ? `${s.kmh} km/h` : "Sem placa"}: até onde vale?` : "✏ Qual é a placa?";
}

function fixMapStepText(s) {
  if (s.busy) return "🧭 Traçando o trecho pela rua…";
  if (s.err) return `⚠️ ${s.err}`;
  if (!s.start) return "1️⃣ Dá zoom e toca no mapa onde a placa <b>começa</b>.";
  if (s.pick === "start") return "▶ Toca no mapa pro novo <b>começo</b>.";
  if (!s.end || !s.path) return "2️⃣ Agora toca onde a placa <b>termina</b>. O app traça pela rua.";
  return "Arrasta ▶ e ■ pela rua (ou toca no mapa pra mudar o fim). O roxo é o que vai mudar.";
}

function renderFixMapPanel() {
  const s = fixMap.st;
  if (!s) return;
  document.getElementById("fixMapTitle").textContent = fixMapTitle(s);
  document.getElementById("fixMapSub").textContent = s.street || (s.origin === "new" ? "Corrige de casa, sem estar dirigindo" : "");
  document.getElementById("fixMapStep").innerHTML = fixMapStepText(s);
  document.getElementById("fixMapStep").classList.toggle("is-warn", Boolean(s.err));
  const len = s.path ? Math.round(drivePathLength(s.path)) : 0;
  const before = fixMapBeforeText(s);
  document.getElementById("fixMapBody").innerHTML = `
    ${s.start ? `<div class="dv-fm-info">
      <span>▶ ${escapeHtml(s.street || "começo")}${s.path ? `<br>■ ${escapeHtml(s.endStreet && s.endStreet !== s.street ? `até a ${s.endStreet}` : "fim do trecho")}` : ""}</span>
      <b>${s.kmh ? (s.kmh > 0 ? s.kmh : "🤷") : "?"}${len ? ` · ${len} m` : ""}</b>
    </div>` : ""}
    ${s.start && s.path ? `<button type="button" class="btn btn-outline btn-block dv-fm-move" data-click="fmPickStart">${s.pick === "start" ? "↩️ Deixar o começo onde tá" : "▶ Mudar o começo (toca no mapa)"}</button>` : ""}
    <div class="dv-fm-h">Qual é a placa?</div>
    <div class="dv-lim-grid dv-fm-grid">
      ${DRIVE_LIMIT_CHOICES.map((k) => chip(String(k), "fmPickKmh", { kmh: k }, s.kmh === k ? " is-on" : "")).join("")}
      ${chip("🤷", "fmPickKmh", { kmh: -1 }, s.kmh === -1 ? " is-on" : "")}
    </div>
    <label class="dv-fm-both">
      <span>⇄ Vale nos dois sentidos</span>
      <input type="checkbox" class="dv-switch" data-change="fmToggleBoth"${s.both ? " checked" : ""} />
    </label>
    ${before ? `<p class="dv-hint">${before}</p>` : ""}
    <p class="dv-hint">Vale em qualquer rota que passar por esse trecho${s.both ? "" : " nesse sentido"}, aqui e no 🚘 Android Auto (APK 4.0). Tua correção ganha da TomTom. 🤷 = não tem placa ou não sei.</p>`;
  const save = document.getElementById("fixMapSave");
  // sem rumo (Marcar no mapa) só salva com o trecho traçado: ponto solto sem sentido não serve
  save.disabled = !s.kmh || !s.start || s.busy || (!s.path && !Number.isFinite(s.head));
  save.textContent = s.path ? "✅ Salvar trecho" : "✅ Salvar só o ponto";
  document.getElementById("fixMapDelete").hidden = s.origin !== "edit";
}

// "Antes: TomTom dizia 30 → 80 → 20 nesse pedaço"
function fixMapBeforeText(s) {
  if (!s.path) return "";
  let vals = [];
  if (s.route && Number.isFinite(s.startAlong)) {
    vals = driveFmTomTomPieces(s.route, s.startAlong, s.endAlong).filter((p) => p.b - p.a >= 5).map((p) => p.kmh);
  } else if (Array.isArray(s.ttVals)) {
    vals = s.ttVals;
  }
  vals = vals.filter((v, i) => !i || v !== vals[i - 1]);
  if (!vals.length) return "";
  const txt = vals.map((v) => (v > 0 ? v : "?")).join(" → ");
  return `Antes: a TomTom dizia <b>${txt}</b> nesse pedaço.${s.kmh ? ` Depois de salvar: <b>${s.kmh > 0 ? s.kmh : "sem placa"}</b> no trecho todo.` : ""}`;
}

/* ---------- desenhar ---------- */
function drawFixMap(fit) {
  const s = fixMap.st;
  if (!s) return;
  const map = driveFmEnsureMap(fixMap, "fixMapBox", onFixMapClick);
  if (!map) return;
  const layer = fixMap.layer;
  layer.clearLayers();
  const bounds = [];
  // cinza: o que a TomTom diz em volta (navegando)
  if (s.route && Number.isFinite(s.startAlong)) {
    const from = Math.max(0, s.startAlong - 300);
    const to = Math.max(s.endAlong || 0, s.startAlong) + 300;
    driveFmTomTomPieces(s.route, from, to).forEach((p) => {
      L.polyline(p.pts.map(driveFmLL), { color: "#6e7681", weight: 6, opacity: 0.85 }).addTo(layer);
      // plaquinha da TomTom no meio de cada pedaço (sem cobrir o ▶/■)
      const mid = p.pts[Math.floor(p.pts.length / 2)];
      const onHandle = [s.start, s.end].some((h) => h && driveDist(h, mid) < 45);
      if (p.kmh && p.b - p.a >= 30 && !onHandle) driveFmPlate(mid, p.kmh, "#d62828").addTo(layer);
      p.pts.forEach((q) => bounds.push(q));
    });
  }
  // 📍 do carro: o caminho que ele ia (cinza) e a seta
  if (s.ahead && s.ahead.length >= 2) L.polyline(s.ahead.map(driveFmLL), { color: "#6e7681", weight: 5, opacity: 0.6, dashArray: "6 6" }).addTo(layer);
  // outras correções tuas por perto (tracejado)
  (driveDb.limitFixes || []).forEach((f) => {
    if (f.id === s.editId || !Array.isArray(f.path)) return;
    const c = s.start || s.end;
    if (c && driveDist(c, f.path[0]) > 3000) return;
    L.polyline(f.path.map(driveFmLL), { color: DRIVE_FM_COLOR_2, weight: 4, opacity: 0.7, dashArray: "4 6" }).addTo(layer);
  });
  // roxo: o trecho que vai mudar
  if (s.path) {
    L.polyline(s.path.map(driveFmLL), { color: DRIVE_FM_COLOR, weight: 9, opacity: 0.95, lineCap: "round" }).addTo(layer);
    const mid = s.path[Math.floor(s.path.length / 2)];
    if (s.kmh) driveFmPlate(mid, s.kmh, DRIVE_FM_COLOR, true).addTo(layer);
    s.path.forEach((q) => bounds.push(q));
    if (s.path.length >= 2) {
      const k = Math.min(s.path.length - 2, Math.floor(s.path.length / 3));
      driveFmArrow(s.path[k], driveBearing(s.path[k], s.path[k + 1]), DRIVE_FM_COLOR).addTo(layer);
    }
  }
  if (Number.isFinite(s.head) && s.start && !s.path) driveFmArrow(s.start, s.head, "#e3b341").addTo(layer);
  if (s.start) {
    driveFmHandle(s.start, "start", true, (ll) => fixMapMoved("start", [ll.lat, ll.lng])).addTo(layer);
    bounds.push(s.start);
  }
  if (s.end && s.path) {
    driveFmHandle(s.end, "end", true, (ll) => fixMapMoved("end", [ll.lat, ll.lng])).addTo(layer);
    bounds.push(s.end);
  }
  if (!fit) return;
  if (bounds.length >= 2) {
    map.fitBounds(L.latLngBounds(bounds.map(driveFmLL)), { padding: [36, 36], maxZoom: 18 });
  } else if (bounds.length === 1) {
    map.setView(driveFmLL(bounds[0]), 17);
  } else {
    const c = nav.pos ? [nav.pos.lat, nav.pos.lng] : DRIVE_FM_SP;
    map.setView(driveFmLL(c), nav.pos ? 16 : 12);
  }
}

function onFixMapClick(ev) {
  const s = fixMap.st;
  if (!s || s.busy) return;
  const p = [ev.latlng.lat, ev.latlng.lng];
  if (!s.start || s.pick === "start") {
    s.pick = "";
    // de casa o mapa abre longe (cidade toda): o 1º toque já chega perto da rua
    if (fixMap.map && fixMap.map.getZoom() < 16) fixMap.map.setView(ev.latlng, 17);
    fixMapMoved("start", p);
    return;
  }
  fixMapMoved("end", p);
}

// ▶ ou ■ mudou: refaz o trecho (pela rota, se der; senão pela TomTom)
async function fixMapMoved(which, p) {
  const s = fixMap.st;
  if (!s) return;
  s.err = "";
  if (which === "start") s.start = p;
  else s.end = p;
  if (which === "start" && !s.end) {
    // 1º toque do "Marcar no mapa": rua do ponto (sem gastar rota)
    s.street = s.street || "";
    renderFixMapPanel();
    drawFixMap(false);
    fixMapStreetOf(p).then((name) => {
      if (fixMap.st === s && name && !s.path) {
        s.street = name;
        renderFixMapPanel();
      }
    });
    return;
  }
  if (!s.start || !s.end) return;
  // navegando: os dois em cima da rota = pedaço da própria rota
  if (s.route) {
    const a = driveFmOnRoute(s.route, s.start);
    const b = driveFmOnRoute(s.route, s.end);
    if (a && b && a.dist <= DRIVE_FM_SNAP_M && b.dist <= DRIVE_FM_SNAP_M && b.along - a.along >= DRIVE_FM_MIN_M) {
      s.startAlong = a.along;
      s.endAlong = b.along;
      s.start = driveFmAlongPoint(s.route, a.along);
      s.end = driveFmAlongPoint(s.route, b.along);
      s.path = driveFmRouteSlice(s.route, a.along, b.along);
      s.street = driveFmStreetAt(s.route, a.along) || s.street;
      s.endStreet = driveFmStreetAt(s.route, b.along + 5);
      renderFixMapPanel();
      drawFixMap(false);
      return;
    }
    s.startAlong = NaN; // saiu da rota: vira trecho pela TomTom
  }
  await fixMapTrace();
}

// rotinha curta da TomTom do ▶ ao ■ (segue a rua, no sentido certo)
async function fixMapTrace() {
  const s = fixMap.st;
  const seq = fixMap.seq;
  if (!s || !s.start || !s.end) return;
  if (driveDist(s.start, s.end) < DRIVE_FM_MIN_M) {
    s.err = "Muito perto: puxa o fim um pouco mais pra frente.";
    renderFixMapPanel();
    return;
  }
  s.busy = true;
  renderFixMapPanel();
  let route = null;
  try {
    // driveFetchTomTom já confere a cota do dia (devolve null sem cota)
    const opts = Number.isFinite(s.head) ? { heading: s.head, speed: 10 } : {};
    route = await driveFetchTomTom({ lat: s.start[0], lng: s.start[1] }, { lat: s.end[0], lng: s.end[1] }, opts);
  } catch (err) {
    route = null;
  }
  if (fixMap.seq !== seq || fixMap.st !== s) return; // fechou ou abriu outra
  s.busy = false;
  if (!route || !route.coords || route.coords.length < 2) {
    s.err = "Não consegui traçar pela rua agora (sem internet ou sem cota da TomTom). Dá pra salvar só o ponto.";
    s.path = null;
    renderFixMapPanel();
    drawFixMap(false);
    return;
  }
  const len = route.distance || drivePathLength(route.coords);
  if (len > DRIVE_FM_MAX_M) {
    s.err = `O caminho deu ${(len / 1000).toFixed(1)} km (a rua tem mão única?). Põe o fim mais perto ou do outro lado.`;
    s.path = null;
    renderFixMapPanel();
    drawFixMap(false);
    return;
  }
  s.path = driveSlimPath(route.coords);
  s.start = s.path[0];
  s.end = s.path[s.path.length - 1];
  const streets = (route.steps || []).map((x) => x.street).filter(Boolean);
  if (streets.length) {
    s.street = s.street || streets[0];
    s.endStreet = streets[streets.length - 1];
  }
  // o que a TomTom diz nesse trecho (pro "Antes:")
  try {
    const tt = new Array(Math.max(0, route.coords.length - 1)).fill(0);
    (route.limits || []).forEach((l) => {
      for (let i = Math.max(0, l.from); i < Math.min(tt.length, Math.max(l.to, l.from + 1)); i += 1) tt[i] = l.kmh;
    });
    s.ttVals = tt.filter((v, i) => !i || v !== tt[i - 1]);
  } catch (err) {
    s.ttVals = null;
  }
  renderFixMapPanel();
  drawFixMap(true);
}

// nome da rua de um ponto (driveReverse do drive-route.js, Nominatim, não gasta TomTom)
async function fixMapStreetOf(p) {
  try {
    const r = await driveReverse(p[0], p[1]);
    const name = String(r?.name || "").split(",")[0];
    return name === "Ponto no mapa" ? "" : name;
  } catch (err) {
    return "";
  }
}

/* ---------- ações ---------- */
function fmPickKmh(el) {
  const s = fixMap.st;
  const kmh = Number(el.dataset.kmh);
  if (!s || !kmh) return;
  s.kmh = kmh;
  renderFixMapPanel();
  drawFixMap(false);
}

function fmToggleBoth(el) {
  const s = fixMap.st;
  if (!s) return;
  s.both = Boolean(el.checked);
  renderFixMapPanel();
}

function fmPickStart() {
  const s = fixMap.st;
  if (!s) return;
  s.pick = s.pick === "start" ? "" : "start";
  renderFixMapPanel();
}

function fmClose() {
  const s = fixMap.st;
  fixMap.st = null;
  fixMap.seq += 1;
  closeTobaModal("fixMapSheet");
  if (s?.back === "fixes") {
    renderFixesSheet();
    openTobaModal("fixesSheet");
    setTimeout(drawFixesMap, 150);
  } else if (s?.back === "report" && reportFind(s.reportAt)) {
    nav.reportAt = s.reportAt;
    renderReportSheet();
    openTobaModal("reportSheet");
    setTimeout(() => drawReportMap(true), 150);
  }
}

function fmSave() {
  const s = fixMap.st;
  if (!s || !s.kmh || !s.start || s.busy || (!s.path && !Number.isFinite(s.head))) return;
  const path = s.path ? driveSlimPath(s.path) : null;
  const head = path ? Math.round(driveBearing(path[0], path[1])) : Math.round(Number.isFinite(s.head) ? s.head : 0);
  const fix = {
    id: s.editId || driveNewId("lf"),
    lat: Math.round(s.start[0] * 1e6) / 1e6,
    lng: Math.round(s.start[1] * 1e6) / 1e6,
    head,
    kmh: s.kmh,
    street: s.street || "",
    at: Date.now(),
    ...(path ? { path, len: Math.round(drivePathLength(path)) } : {}),
    ...(s.both ? { both: true } : {}),
    ...(path && s.endStreet && s.endStreet !== s.street ? { endStreet: s.endStreet } : {}),
  };
  const list = Array.isArray(driveDb.limitFixes) ? driveDb.limitFixes : [];
  // sai: a própria (editando) e correção velha de ponto que caiu em cima do trecho novo
  const covered = (x) => {
    if (x.id === fix.id) return true;
    if (Array.isArray(x.path)) {
      // trecho velho quase todo (80%) embaixo do novo, mesmo sentido: o novo substitui
      if (!path) return false;
      const hit = x.path.filter((q, i) => {
        const nxt = x.path[Math.min(i + 1, x.path.length - 1)];
        const prv = x.path[Math.max(i - 1, 0)];
        return drivePathHit(fix, q, driveBearing(prv, nxt), 20);
      }).length;
      return x.path.length >= 2 && hit / x.path.length >= 0.8;
    }
    if (path) return drivePathHit(fix, [x.lat, x.lng], Number(x.head), 20);
    return driveAngleDiff(x.head, head) <= 45 && driveDist([x.lat, x.lng], s.start) < 40;
  };
  driveDb.limitFixes = [...list.filter((x) => !covered(x)), fix].slice(-DRIVE_LIMIT_FIX_MAX);
  if (s.origin === "report" && s.reportAt) {
    driveDb.reports = (driveDb.reports || []).filter((x) => x.at !== s.reportAt);
    driveDb.reportSkip = [...(driveDb.reportSkip || []), s.reportAt].slice(-100);
  }
  saveDriveDb({ silent: true }); // também manda pro carro (tobaShareDriveTuning)
  renderFixesMenuDesc();
  if (typeof renderReports === "function") renderReports();
  if (nav.route && typeof gameApplyLimits === "function") {
    gameApplyLimits(nav.route);
    if (typeof game === "object" && game) game.limRoute = null; // placa troca na hora
  }
  const back = s.back === "report" ? "" : s.back;
  fixMap.st = { ...s, back };
  fmClose();
  const what = s.kmh > 0 ? `${s.kmh} km/h` : "sem placa";
  tobaToast(path ? `✏ Anotado: ${what} em ${fix.len} m${s.street ? ` da ${s.street}` : ""}` : `✏ Anotado: ${what} aqui`);
}

async function fmDelete() {
  const s = fixMap.st;
  if (!s?.editId) return;
  const ok = await showPageMessage("Apagar essa correção? Volta a valer a TomTom nesse trecho.", { confirm: true, confirmLabel: "Apagar", title: "Apagar?", icon: "🗑️" });
  if (!ok || fixMap.st !== s) return;
  driveDb.limitFixes = (driveDb.limitFixes || []).filter((x) => x.id !== s.editId);
  saveDriveDb({ silent: true });
  renderFixesMenuDesc();
  if (nav.route && typeof gameApplyLimits === "function") {
    gameApplyLimits(nav.route);
    if (typeof game === "object" && game) game.limRoute = null;
  }
  fmClose();
  tobaToast("🗑️ Apagada");
}

// ✏ Minhas correções → editar uma (abre o mapinha com ela)
function fmEditFix(el) {
  const f = (driveDb.limitFixes || []).find((x) => x.id === el.dataset.id);
  if (!f) return;
  closeTobaModal("fixesSheet");
  const path = Array.isArray(f.path) ? f.path.map((q) => q.slice()) : null;
  openFixMap({
    origin: "edit",
    back: "fixes",
    editId: f.id,
    kmh: f.kmh,
    both: Boolean(f.both),
    street: f.street || "",
    endStreet: f.endStreet || "",
    head: Number(f.head),
    start: path ? path[0] : [f.lat, f.lng],
    end: path ? path[path.length - 1] : null,
    path,
  });
}

// ✏ Marcar no mapa (de casa)
function fmNewFix() {
  closeTobaModal("fixesSheet");
  openFixMap({ origin: "new", back: "fixes" });
}

/* ---------- 📍 marcado no carro: mapinha com o lugar, o sentido e os radares ----------
 * v2.46: o mapinha mostra o RASCUNHO da folha (nav.repPlan, drive.js): 🚫 apagado fica cinza,
 * sentido trocado já aparece com a seta nova, 📸 arrastável (mudou de lugar), 🆕 radar novo arrastável; toque no 📸 =
 * seleciona o cartão dele; no modo ➕ o toque no vazio põe o 🆕. fit = enquadra (só ao abrir). */
function reportMapArrows(dir, head, dirs, color) {
  const arrow = (d) => `<span class="dv-fm-arrow is-mini" style="transform:rotate(${Math.round(d)}deg);color:${color}">➤</span>`;
  if (dir === "both") return `<span class="dv-fm-both-ic" style="color:${color}">⇄</span>`;
  if (dir === "mine") return arrow(head);
  if (dir === "other") return arrow(head + 180);
  return (dirs || []).map(arrow).join(""); // cross: o sentido que ele tem
}

function drawReportMap(fit) {
  const r = reportFind(nav.reportAt);
  const box = document.getElementById("reportMapBox");
  if (!r || !box) return;
  loadDriveLeaflet()
    .then(() => {
      const map = driveFmEnsureMap(repMap, "reportMapBox", (ev) => {
        if (typeof reportMapTap === "function") reportMapTap([ev.latlng.lat, ev.latlng.lng]);
      });
      if (!map) return;
      repMap.layer.clearLayers();
      const plan = nav.repPlan;
      box.classList.toggle("is-placing", !!plan?.placing);
      const pts = [[r.lat, r.lng]];
      if (Array.isArray(r.ahead) && r.ahead.length >= 2) {
        L.polyline(r.ahead.map(driveFmLL), { color: "#6e7681", weight: 5, opacity: 0.7, dashArray: "6 6", interactive: false }).addTo(repMap.layer);
        r.ahead.forEach((q) => pts.push(q));
      }
      const near = nav.reportRadars || [];
      near.forEach((x, i) => {
        const p = typeof reportPlanOf === "function" ? reportPlanOf(i) : { del: false, dir: x.dir };
        const changed = p.del || p.move || p.dir !== x.dir;
        const mineNow = !p.del && (p.dir === "mine" || p.dir === "both");
        const color = p.del ? "#6e7681" : mineNow ? "#f85149" : "#8b949e";
        const cls = `dv-fm-radar${p.del ? " is-del" : ""}${changed ? " is-changed" : ""}${plan?.sel === i ? " is-sel" : ""}`;
        const at = p.move || [x.lat, x.lng];
        // v2.46: arrastou = mudou de lugar (o 🚫 não arrasta); a linha tracejada liga onde ele tava
        if (p.move) L.polyline([driveFmLL([x.lat, x.lng]), driveFmLL(at)], { color: "#e3b341", weight: 2, dashArray: "4 5", interactive: false }).addTo(repMap.layer);
        const mk = L.marker(driveFmLL(at), {
          draggable: !p.del,
          autoPan: true,
          zIndexOffset: plan?.sel === i ? 500 : 0,
          icon: L.divIcon({
            className: "dv-fm-radar-ic",
            html: `<span class="${cls}" style="border-color:${color}">${p.del ? "🚫" : "📸"}<i>${i + 1}</i></span>${p.del ? "" : reportMapArrows(p.dir, r.head, x.dirs, color)}`,
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          }),
        })
          .on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            if (typeof reportRadarSel === "function") reportRadarSel({ dataset: { i: String(i) } }, ev, true);
          })
          .addTo(repMap.layer);
        mk.on("dragend", () => {
          const q = mk.getLatLng();
          if (typeof reportRadarMoved === "function") reportRadarMoved(i, [q.lat, q.lng]);
        });
        pts.push(at);
      });
      driveFmHandle([r.lat, r.lng], "pin", false).addTo(repMap.layer);
      driveFmArrow([r.lat, r.lng], r.head, "#e3b341").addTo(repMap.layer);
      // 🆕 radares novos do rascunho (arrastáveis)
      (plan?.adds || []).forEach((a) => {
        const color = a.dir === "other" ? "#8b949e" : "#f85149";
        const m = L.marker(driveFmLL([a.lat, a.lng]), {
          draggable: true,
          autoPan: true,
          zIndexOffset: 800,
          icon: L.divIcon({
            className: "dv-fm-radar-ic",
            html: `<span class="dv-fm-radar is-new" style="border-color:#3fb950">📸<i>🆕</i></span>${reportMapArrows(a.dir, r.head, [], color)}`,
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          }),
        });
        m.on("dragend", () => {
          const q = m.getLatLng();
          if (typeof reportNewMoved === "function") reportNewMoved(a.id, [q.lat, q.lng]);
        });
        m.addTo(repMap.layer);
        pts.push([a.lat, a.lng]);
      });
      map.invalidateSize();
      if (fit !== false) {
        if (pts.length >= 2) map.fitBounds(L.latLngBounds(pts.map(driveFmLL)), { padding: [40, 40], maxZoom: 18 });
        else map.setView(driveFmLL(pts[0]), 17);
      }
    })
    .catch(() => {
      box.innerHTML = '<p class="dv-hint dv-fm-off">O mapa não carregou (sem internet?).</p>';
    });
}

/* ---------- ✏ Minhas correções: mapão com todas ---------- */
function drawFixesMap() {
  const box = document.getElementById("fixesMapBox");
  if (!box) return;
  const lims = driveDb.limitFixes || [];
  const rads = driveDb.radarFixes || [];
  box.hidden = !lims.length && !rads.length;
  if (box.hidden) return;
  loadDriveLeaflet()
    .then(() => {
      const map = driveFmEnsureMap(fixesMap, "fixesMapBox", null);
      if (!map) return;
      fixesMap.layer.clearLayers();
      const pts = [];
      lims.forEach((f) => {
        const open = () => fmEditFix({ dataset: { id: f.id } });
        if (Array.isArray(f.path)) {
          L.polyline(f.path.map(driveFmLL), { color: DRIVE_FM_COLOR, weight: 7, opacity: 0.9 }).on("click", open).addTo(fixesMap.layer);
          driveFmPlate(f.path[Math.floor(f.path.length / 2)], f.kmh, DRIVE_FM_COLOR).addTo(fixesMap.layer);
          f.path.forEach((q) => pts.push(q));
        } else {
          driveFmPlate([f.lat, f.lng], f.kmh, "#f59e0b").addTo(fixesMap.layer);
          L.circleMarker(driveFmLL([f.lat, f.lng]), { radius: 14, opacity: 0, fillOpacity: 0 }).on("click", open).addTo(fixesMap.layer);
          pts.push([f.lat, f.lng]);
        }
      });
      rads.forEach((f) => {
        L.marker(driveFmLL([f.lat, f.lng]), {
          interactive: false,
          icon: L.divIcon({ className: "dv-fm-radar-ic", html: `<span class="dv-fm-radar is-${f.kind}">${f.kind === "del" ? "🚫" : "📸"}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
        }).addTo(fixesMap.layer);
        pts.push([f.lat, f.lng]);
      });
      map.invalidateSize();
      if (pts.length >= 2) map.fitBounds(L.latLngBounds(pts.map(driveFmLL)), { padding: [30, 30], maxZoom: 17 });
      else if (pts.length) map.setView(driveFmLL(pts[0]), 16);
    })
    .catch(() => {
      box.hidden = true;
    });
}

// desenhinho do trecho (sem mapa) pra lista do ✏ Minhas correções
function driveFixSketch(f) {
  const path = Array.isArray(f.path) ? f.path : null;
  if (!path) return '<span class="dv-fix-sketch is-dot">📍</span>';
  const xs = path.map((q) => q[1] * Math.cos((q[0] * Math.PI) / 180));
  const ys = path.map((q) => -q[0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const k = 32 / span;
  const ox = (44 - (maxX - minX) * k) / 2;
  const oy = (44 - (maxY - minY) * k) / 2;
  const d = path.map((q, i) => `${i ? "L" : "M"}${(ox + (xs[i] - minX) * k).toFixed(1)},${(oy + (ys[i] - minY) * k).toFixed(1)}`).join("");
  const last = path.length - 1;
  return `<svg class="dv-fix-sketch" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="${d}" fill="none" stroke="${DRIVE_FM_COLOR}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${(ox + (xs[0] - minX) * k).toFixed(1)}" cy="${(oy + (ys[0] - minY) * k).toFixed(1)}" r="3.5" fill="#fff"/><circle cx="${(ox + (xs[last] - minX) * k).toFixed(1)}" cy="${(oy + (ys[last] - minY) * k).toFixed(1)}" r="3.5" fill="${DRIVE_FM_COLOR}" stroke="#fff" stroke-width="1.5"/></svg>`;
}

tobaActions({ fmPickKmh, fmToggleBoth, fmPickStart, fmClose, fmSave, fmDelete, fmEditFix, fmNewFix });
