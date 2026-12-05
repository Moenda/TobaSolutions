/* =====================================================================
 * Toba Drive · 🛠️ Correções e Customizações (v2.39)
 * Pedido do Rafa: com o celular no carro (Android Auto ligado), abrir o Toba Drive no
 * celular abria o mapa com a rota do carro sozinho. Agora não abre: a tela de escolher
 * mostra o cartão 🚘 (pra onde o carro tá indo, 🧭 Acompanhar aqui só se ele quiser) e
 * um lugar só, fácil de usar parado no farol, com:
 *   🎨 Carango e velocímetro (folha 🎨 Personalizar de sempre)
 *   ✏ Limites corrigidos   (folha ✏ Minhas correções, v2.16/v2.38)
 *   📸 Radares no mapa      (NOVO: mapinha Leaflet com os radares; toca num pra dizer que
 *                            não existe, toca no mapa vazio pra marcar um, com o sentido)
 *   📍 Marcados no carro    (lista do 📍 do Android Auto, abre a folha do v2.14/v2.38)
 * Grava só em TOBA_DRIVE_DB.radarFixes (mesmo formato do drive.js); o resto chama as
 * folhas que já existem. Mapa = Leaflet + tobaBaseTiles do drive-fixmap.js (nunca Mapbox:
 * não gasta abertura). Carrega depois do drive.js e do drive-fixmap.js.
 * ===================================================================== */
const DRIVE_RM_MIN_ZOOM = 13; // menos que isso: muito radar na tela, pede zoom
const DRIVE_RM_COMPASS = [
  { head: 0, label: "Norte" },
  { head: 45, label: "Nordeste" },
  { head: 90, label: "Leste" },
  { head: 135, label: "Sudeste" },
  { head: 180, label: "Sul" },
  { head: 225, label: "Sudoeste" },
  { head: 270, label: "Oeste" },
  { head: 315, label: "Noroeste" },
];

const radarMap = { map: null, layer: null, pick: null, radars: [], sel: null };

/* ---------- 🚘 cartão do carro na tela de escolher ---------- */
// d = rota que acabou de chegar do carro (opcional); senão pergunta pro app
function renderCarBox(d) {
  const box = document.getElementById("carBox");
  if (!box) return;
  const car = d && !d.end ? d : typeof driveAutoRouteNow === "function" ? driveAutoRouteNow() : null;
  box.hidden = !car;
  if (!car) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `
    <div class="dv-carbox">
      <div class="dv-carbox-head">
        <span class="dv-carbox-ic">🚘</span>
        <span class="dv-carbox-txt"><small>O carro tá navegando pra</small><b>${escapeHtml(car.name || "o destino")}</b></span>
      </div>
      <div class="dv-carbox-btns">
        <button type="button" class="btn btn-primary btn-grow-2" data-click="openToolsSheet">🛠️ Correções e Customizações</button>
        <button type="button" class="btn btn-outline btn-grow-1" data-click="followCarRoute">🧭 Acompanhar aqui</button>
      </div>
    </div>`;
}

/* ---------- 🛠️ folha principal ---------- */
function toolsCounts() {
  const radars = driveDb.radarFixes || [];
  return {
    lim: (driveDb.limitFixes || []).length,
    radarAdd: radars.filter((x) => x.kind === "add").length,
    radarDel: radars.filter((x) => x.kind === "del").length,
    reports: (driveDb.reports || []).length,
  };
}

function toolsTile(icon, title, sub, action, badge = 0) {
  return `
    <button type="button" class="dv-tool" data-click="${action}">
      <span class="dv-tool-ic">${icon}${badge ? `<i class="dv-tool-badge">${badge}</i>` : ""}</span>
      <b>${title}</b>
      <small>${sub}</small>
    </button>`;
}

function renderToolsSheet() {
  const c = toolsCounts();
  const veh = currentVehicle();
  const sp = currentSpeedo();
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  document.getElementById("toolsSheetSub").textContent = "Vale aqui e no 🚘 Android Auto";
  document.getElementById("toolsGrid").innerHTML = [
    toolsTile("🎨", "Carango e velocímetro", `${escapeHtml(veh.icon)} ${escapeHtml(veh.name)} · ${escapeHtml(sp.icon)} ${escapeHtml(sp.name)}`, "toolsOpenStyle"),
    toolsTile("✏", "Limites", c.lim ? `${plural(c.lim, "trecho corrigido", "trechos corrigidos")}` : "Corrigir placa errada", "toolsOpenFixes"),
    toolsTile("📸", "Radares", c.radarAdd || c.radarDel ? `${c.radarAdd} 📸 · ${c.radarDel} 🚫 marcados` : "Marcar ou tirar no mapa", "openRadarMap"),
    toolsTile("📍", "Marcados no carro", c.reports ? `${plural(c.reports, "pra conferir", "pra conferir")}` : "Nada pra conferir", "toolsGoReports", c.reports),
  ].join("");
  const list = [...(driveDb.reports || [])].sort((a, b) => b.at - a.at);
  document.getElementById("toolsReports").innerHTML = `
    <div class="section-title dv-title-row" id="toolsReportsTitle"><span>📍 Marcados no carro</span><span class="dv-count">${list.length}</span></div>
    ${list.length
      ? `<div class="dv-pl-grid">${list.map((r) => `
        <button type="button" class="dv-pl-card dv-rep-card" data-click="openReport" data-at="${r.at}">
          <span class="dv-pl-emoji">${r.kind === "radar" ? "📸" : r.kind === "limit" ? "🚦" : "📍"}</span>
          <span class="dv-pl-text"><b>${escapeHtml(r.street || "Rua sem nome")}</b><small>${escapeHtml(reportWhen(r.at))} · ${escapeHtml(reportKindLabel(r))}${r.limit ? ` · Toba: ${r.limit}` : ""}</small></span>
          <span class="dv-pl-count">✏</span>
        </button>`).join("")}</div>`
      : `<p class="dv-hint">No carro, o botão 📍 anota o lugar (radar, limite errado ou só pra conferir). Eles aparecem aqui pra resolver com calma.</p>`}`;
}

function openToolsSheet() {
  closeTobaModal("settingsModal");
  if (typeof driveImportAutoReports === "function") driveImportAutoReports();
  renderToolsSheet();
  openTobaModal("toolsSheet");
}

function toolsOpenStyle() {
  openStyleSheet();
}

function toolsOpenFixes() {
  openFixesSheet();
}

function toolsGoReports() {
  document.getElementById("toolsReportsTitle")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// folha de cima fechou (🎨, ✏, 📍, 📸): os números da 🛠️ e da tela de escolher se acertam
["styleSheet", "fixesSheet", "reportSheet", "fixMapSheet", "radarMapSheet"].forEach((id) => {
  document.getElementById(id)?.addEventListener("toba:close", () => {
    if (document.getElementById("toolsSheet")?.classList.contains("active")) renderToolsSheet();
    if (nav.mode === "pick") renderReports();
  });
});

/* ---------- 📸 Radares no mapa ---------- */
function radarMapStart() {
  if (nav.pos && Date.now() - (nav.posAt || 0) < 10 * 60000) return [nav.pos.lat, nav.pos.lng];
  const fix = (driveDb.radarFixes || []).slice(-1)[0] || (driveDb.limitFixes || []).slice(-1)[0];
  if (fix) return [fix.lat, fix.lng];
  const trip = (driveDb.trips || []).slice(-1)[0];
  if (trip && Number.isFinite(Number(trip.lat))) return [Number(trip.lat), Number(trip.lng)];
  return DRIVE_FM_SP;
}

function openRadarMap() {
  radarMap.sel = null;
  radarMap.pick = null;
  renderRadarMapPanel();
  openTobaModal("radarMapSheet");
  if (typeof startGps === "function") startGps();
  setTimeout(() => drawRadarMap(true), 150);
  // base de radares (Pardal) velha ou sem: baixa e redesenha
  if (typeof tobaRadarPardal === "function") tobaRadarPardal().then(() => drawRadarMap(false));
}

function radarMapIcon(x, i) {
  const dirs = Array.isArray(x.dirs) && x.dirs.length ? x.dirs : null;
  const color = x.mine ? "#f59e0b" : "#f85149";
  const arrows = dirs
    ? dirs.map((d) => `<span class="dv-fm-arrow is-mini" style="transform:rotate(${Math.round(d)}deg);color:${color}">➤</span>`).join("")
    : `<span class="dv-fm-both-ic" style="color:${color}">⇄</span>`;
  return L.divIcon({
    className: "dv-fm-radar-ic",
    html: `<span class="dv-fm-radar${radarMap.sel === i ? " is-sel" : ""}" style="border-color:${color}">📸</span>${arrows}`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function drawRadarMap(center) {
  const box = document.getElementById("radarMapBox");
  if (!box || !document.getElementById("radarMapSheet")?.classList.contains("active")) return;
  loadDriveLeaflet()
    .then(() => {
      const fresh = !radarMap.map || radarMap.map.getContainer() !== box;
      const map = driveFmEnsureMap(radarMap, "radarMapBox", onRadarMapClick);
      if (!map) return;
      if (fresh) map.on("moveend", () => drawRadarMap(false));
      map.invalidateSize();
      // v2.46: o redesenho do Pardal pode chegar antes do 1º centro (mapa sem centro = erro e "não carregou")
      if (center || !map._loaded) map.setView(driveFmLL(radarMapStart()), 16);
      radarMap.layer.clearLayers();
      const z = map.getZoom();
      const hint = document.getElementById("radarMapHint");
      if (z < DRIVE_RM_MIN_ZOOM) {
        radarMap.radars = [];
        if (hint) hint.textContent = "🔍 Dá zoom pra ver os radares.";
        return;
      }
      const b = map.getBounds();
      const stored = typeof tobaRadarPardalStored === "function" ? tobaRadarPardalStored() : null;
      const bx = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
      // v2.45: + o OSM que o carro guardou (o Auto junta OSM + Pardal: aqui mostra o mesmo)
      const carOsm = typeof tobaRadarCarOsm === "function" ? tobaRadarCarOsm(bx) : [];
      radarMap.radars = tobaRadarMerge(carOsm, bx, stored ? stored.r : null, tobaRadarFixes());
      if (hint) hint.textContent = radarMap.radars.length ? `${radarMap.radars.length} ${radarMap.radars.length === 1 ? "radar" : "radares"} aqui` : "Nenhum radar nesse pedaço";
      radarMap.radars.forEach((x, i) => {
        // v2.46: 📸 arrastável = o radar tá em outro lugar (grava na hora, radarMapMove)
        const mk = L.marker(driveFmLL([x.lat, x.lng]), { icon: radarMapIcon(x, i), draggable: true, autoPan: true });
        mk.on("dragend", () => {
          const q = mk.getLatLng();
          radarMapMove(i, [q.lat, q.lng]);
        });
        mk
          .on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            radarMap.sel = i;
            radarMap.pick = null;
            renderRadarMapPanel();
            drawRadarMap(false);
          })
          .addTo(radarMap.layer);
      });
      // 🚫 que eu marquei (pra poder desfazer)
      (driveDb.radarFixes || []).filter((f) => f.kind === "del" && b.pad(0.1).contains(driveFmLL([f.lat, f.lng]))).forEach((f) => {
        L.marker(driveFmLL([f.lat, f.lng]), {
          icon: L.divIcon({ className: "dv-fm-radar-ic", html: `<span class="dv-fm-radar is-del${radarMap.sel === f.id ? " is-sel" : ""}">🚫</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
        })
          .on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            radarMap.sel = f.id;
            radarMap.pick = null;
            renderRadarMapPanel();
            drawRadarMap(false);
          })
          .addTo(radarMap.layer);
      });
      if (radarMap.pick) {
        driveFmHandle(radarMap.pick, "pin", false).addTo(radarMap.layer);
        if (Number.isFinite(radarMap.pickHead)) driveFmArrow(radarMap.pick, radarMap.pickHead, "#e3b341").addTo(radarMap.layer);
      }
      if (nav.pos) {
        L.circleMarker(driveFmLL([nav.pos.lat, nav.pos.lng]), { radius: 7, color: "#fff", weight: 2, fillColor: "#3b82f6", fillOpacity: 1, interactive: false }).addTo(radarMap.layer);
      }
    })
    .catch(() => {
      box.innerHTML = '<p class="dv-hint dv-fm-off">O mapa não carregou (sem internet?).</p>';
    });
}

function onRadarMapClick(ev) {
  radarMap.sel = null;
  radarMap.pick = [Math.round(ev.latlng.lat * 1e6) / 1e6, Math.round(ev.latlng.lng * 1e6) / 1e6];
  radarMap.pickHead = NaN;
  renderRadarMapPanel();
  drawRadarMap(false);
}

function radarDirText(x) {
  const dirs = Array.isArray(x.dirs) && x.dirs.length ? x.dirs : null;
  return dirs ? `pega quem vai pro ${dirs.map((d) => driveCompass(d)).join(" e ")}` : "pega os dois sentidos";
}

function renderRadarMapPanel() {
  const el = document.getElementById("radarMapPanel");
  if (!el) return;
  // 🚫 meu
  if (typeof radarMap.sel === "string") {
    const f = (driveDb.radarFixes || []).find((x) => x.id === radarMap.sel);
    if (f) {
      el.innerHTML = `
        <p class="dv-rm-what">🚫 Tu disse que aqui <b>não tem radar</b>${f.street ? ` (${escapeHtml(f.street)})` : ""}.</p>
        <button type="button" class="btn btn-outline btn-block dv-rm-big" data-click="radarMapUndo">↩️ Desfazer: o radar volta</button>`;
      return;
    }
  }
  const x = typeof radarMap.sel === "number" ? radarMap.radars[radarMap.sel] : null;
  if (x) {
    el.innerHTML = `
      <p class="dv-rm-what">📸 <b>Radar${x.lim ? ` de ${x.lim} km/h` : ""}</b>, ${radarDirText(x)}${x.mine ? " · marcado por ti" : ""}.</p>
      ${x.mine
        ? `<button type="button" class="btn btn-outline btn-block dv-rm-big" data-click="radarMapUndo" data-id="${escapeHtml(x.mine)}">↩️ Tirar minha marcação</button>`
        : `<button type="button" class="btn btn-danger btn-block dv-rm-big" data-click="radarMapDel">🚫 Esse radar não existe</button>`}`;
    return;
  }
  if (radarMap.pick) {
    const picked = Number.isFinite(radarMap.pickHead);
    el.innerHTML = `
      <p class="dv-rm-what">📍 <b>Tem radar aqui?</b> Ele pega quem vai pra que lado? (a seta amarela mostra no mapa)</p>
      <div class="dv-rm-dirs">
        ${DRIVE_RM_COMPASS.map((c) => `<button type="button" class="dv-rm-dir${picked && radarMap.pickHead === c.head ? " is-on" : ""}" data-click="radarMapHead" data-head="${c.head}" aria-label="${c.label}"><svg viewBox="0 0 24 24" width="26" height="26" style="transform:rotate(${c.head}deg)" aria-hidden="true"><path d="M12 3 L19 19 L12 15 L5 19 Z" fill="currentColor"/></svg></button>`).join("")}
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-outline btn-grow-1 dv-rm-big" data-click="radarMapAdd" data-both="1">⇄ Os dois lados</button>
        <button type="button" class="btn btn-primary btn-grow-1 dv-rm-big" data-click="radarMapAdd"${picked ? "" : " disabled"}>📸 Só ${picked ? `pro ${driveCompass(radarMap.pickHead)}` : "nesse lado"}</button>
      </div>`;
    return;
  }
  el.innerHTML = `<p class="dv-hint">Toca num 📸 pra dizer que ele não existe. Tá no lugar errado? Arrasta ele. Toca num lugar vazio do mapa pra marcar um radar novo. 🟠 = marcado por ti · 🚫 = tu tirou (toca pra desfazer). Vale aqui e no 🚘 Android Auto. Radares: Pardal · © colaboradores do OpenStreetMap (ODbL).</p>`;
}

function radarMapHead(el) {
  radarMap.pickHead = Number(el.dataset.head);
  renderRadarMapPanel();
  drawRadarMap(false);
}

function radarMapSaved(msg) {
  saveDriveDb({ silent: true }); // também manda pro carro
  if (typeof renderFixesMenuDesc === "function") renderFixesMenuDesc();
  if (nav.route && typeof gameRefreshRadars === "function") gameRefreshRadars();
  radarMap.sel = null;
  radarMap.pick = null;
  renderRadarMapPanel();
  drawRadarMap(false);
  tobaToast(msg);
}

async function radarMapAdd(el) {
  const p = radarMap.pick;
  if (!p) return;
  const both = el?.dataset?.both === "1";
  const head = both ? (Number.isFinite(radarMap.pickHead) ? radarMap.pickHead : 0) : radarMap.pickHead;
  if (!Number.isFinite(head)) return;
  const street = await fixMapStreetOf(p);
  const list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes : [];
  const same = (x) => driveDist([x.lat, x.lng], p) < 40 && (both || driveAngleDiff(x.head, head) <= 60);
  driveDb.radarFixes = [
    ...list.filter((x) => !same(x)),
    { id: driveNewId("rf"), kind: "add", lat: p[0], lng: p[1], head, ...(both ? { both: true } : {}), street, at: Date.now() },
  ].slice(-DRIVE_LIMIT_FIX_MAX);
  radarMapSaved(both ? "⇄ Anotado: radar nos dois sentidos" : "📸 Anotado: tem radar aqui");
}

async function radarMapDel() {
  const t = radarMap.radars[radarMap.sel];
  if (!t) return;
  // radar com sentido: o 🚫 pega esse sentido (o primeiro que tiver).
  // v2.45: radar sem sentido = any (qualquer rumo); antes ia head 0 e no carro a cópia do OSM
  // com sentido (ex.: pro sul) continuava lá.
  const any = !(Array.isArray(t.dirs) && t.dirs.length);
  const head = any ? 0 : Math.round(t.dirs[0]);
  const street = await fixMapStreetOf([t.lat, t.lng]);
  const list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes : [];
  const same = (x) => driveDist([x.lat, x.lng], [t.lat, t.lng]) < 40 && (any || driveAngleDiff(x.head, head) <= 60);
  driveDb.radarFixes = [
    ...list.filter((x) => !same(x)),
    { id: driveNewId("rf"), kind: "del", lat: t.lat, lng: t.lng, head, ...(any ? { any: true } : {}), street, at: Date.now() },
  ].slice(-DRIVE_LIMIT_FIX_MAX);
  radarMapSaved("🚫 Anotado: esse radar não existe");
}

// v2.46 (bônus): arrastou um 📸 = ele fica em outro lugar. Minha marcação velha sai; o lugar velho
// vira 🚫 + 📸 meu no lugar novo, com o mesmo sentido e limite (1 ms depois).
async function radarMapMove(i, p) {
  const t = radarMap.radars[i];
  if (!t) return;
  const to = [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6];
  const moved = driveDist([t.lat, t.lng], to);
  if (moved < 5) {
    drawRadarMap(false);
    return;
  }
  let list = Array.isArray(driveDb.radarFixes) ? driveDb.radarFixes.slice() : [];
  const now = Date.now();
  const street = await fixMapStreetOf(to);
  const dirs = Array.isArray(t.dirs) && t.dirs.length ? t.dirs : null;
  const both = !dirs || dirs.length > 1;
  const head = dirs ? Math.round(dirs[0]) : 0;
  if (t.mine) list = list.filter((x) => x.id !== t.mine);
  // o lugar velho ganha 🚫 (pega também o Pardal/OSM que tava embaixo da minha marcação)
  const any = !dirs;
  const same = (x) => x.kind === "del" && driveDist([x.lat, x.lng], [t.lat, t.lng]) < 40 && (any || x.any || driveAngleDiff(x.head, head) <= 60);
  list = [...list.filter((x) => !same(x)), { id: driveNewId("rf"), kind: "del", lat: t.lat, lng: t.lng, head, ...(any ? { any: true } : {}), street, at: now }];
  list.push({ id: driveNewId("rf"), kind: "add", lat: to[0], lng: to[1], head, ...(both ? { both: true } : {}), ...(t.lim ? { limit: t.lim } : {}), street, at: now + 1 });
  driveDb.radarFixes = list.slice(-DRIVE_LIMIT_FIX_MAX);
  radarMapSaved(`↔ Radar movido ${Math.round(moved)} m`);
}

function radarMapUndo(el) {
  const id = el?.dataset?.id || (typeof radarMap.sel === "string" ? radarMap.sel : "");
  if (!id) return;
  driveDb.radarFixes = (driveDb.radarFixes || []).filter((x) => x.id !== id);
  radarMapSaved("↩️ Desfeito");
}

function radarMapCenter() {
  if (!radarMap.map) return;
  if (!nav.pos) {
    tobaToast("📡 Procurando o GPS...");
    return;
  }
  radarMap.map.setView(driveFmLL([nav.pos.lat, nav.pos.lng]), Math.max(16, radarMap.map.getZoom()));
}

tobaActions({
  openToolsSheet,
  toolsOpenStyle,
  toolsOpenFixes,
  toolsGoReports,
  openRadarMap,
  radarMapHead,
  radarMapAdd,
  radarMapDel,
  radarMapUndo,
  radarMapCenter,
});

// o drive.js já desenhou a tela de escolher antes deste arquivo carregar: põe o 🚘 agora
if (nav.mode === "pick") renderCarBox();

// v2.40: card 🛠️ do hub do Racing abre direto (?tools=1 a folha; style/fixes/radar/reports o quadradão).
// Só na tela de escolher (navegando ou rota voltando, não se mete). Limpa o ?tools do endereço.
(function openToolsFromUrl() {
  const qs = new URLSearchParams(location.search);
  const tool = qs.get("tools");
  if (!tool) return;
  qs.delete("tools");
  history.replaceState(null, "", location.pathname + (qs.toString() ? `?${qs.toString()}` : "") + location.hash);
  if (nav.mode !== "pick") return;
  openToolsSheet();
  const go = { style: toolsOpenStyle, fixes: toolsOpenFixes, radar: openRadarMap, reports: toolsGoReports }[tool];
  if (go) setTimeout(go, 250);
})();
