/* =====================================================================
 * Toba Drive · desenho das telas (v3.26). As contas são do drive-contas.js.
 * Carrega ANTES do drive.js (que chama daqui na abertura); aqui só função, nada roda na
 * carga. Escolher: "Bora pra..." + favoritos em quadradinhos. Prévia: tempo grande e o
 * caminho numa linha. Navegando: seta desenhada, linha com o carro andando. Chegou:
 * corrida das raias (tu, o previsto e o fantasma).
 * ===================================================================== */

/* ---------- escolher ---------- */
function renderUsual() {
  const box = document.getElementById("usualBox");
  const u = nav.favMode ? null : driveUsual(driveDb, nav.pos);
  nav.usual = u;
  box.hidden = !u;
  if (!u) {
    box.innerHTML = "";
    return;
  }
  const mins = u.secs ? `<b class="dv-usual-min">${Math.max(1, Math.round(u.secs / 60))}<small>min</small></b>` : `<span class="dv-usual-go">›</span>`;
  const why = u.secs ? "É o que tu costuma levar daqui" : `Tu já foi ${u.times} vezes nesse horário`;
  box.innerHTML = `
    <button type="button" class="dv-usual" data-click="goUsual">
      <span class="dv-usual-ic">${escapeHtml(u.emoji)}</span>
      <span class="dv-usual-txt"><small>Bora pra</small><b>${escapeHtml(u.name)}</b><small>${why}</small></span>
      ${mins}
    </button>`;
}

function goUsual() {
  const u = nav.usual;
  if (u) setDestination({ name: u.name, address: u.address, lat: u.lat, lng: u.lng, ...(u.placeId ? { placeId: u.placeId } : {}) });
}

const DRIVE_FAV_STARTERS = [["🏠", "Casa"], ["💼", "Trampo"], ["⭐", "Outro"]];

function renderFavTiles() {
  const box = document.getElementById("favTiles");
  const add = (e, name, label) => `
    <button type="button" class="dv-favtile is-add" data-click="addFavHere" data-e="${e}" data-name="${name}">
      <span class="dv-favtile-ic">${e}</span><b>${label}</b><small>＋ marcar</small>
    </button>`;
  if (!driveDb.favorites.length) {
    box.innerHTML = DRIVE_FAV_STARTERS.map(([e, n]) => add(e, n === "Outro" ? "" : n, n)).join("");
    return;
  }
  box.innerHTML = driveDb.favorites.map((f) => {
    const secs = driveUsualTime(driveDb, f, nav.pos);
    const m = nav.pos ? driveDist([nav.pos.lat, nav.pos.lng], [f.lat, f.lng]) : null;
    const sub = m === null ? "" : m <= DRIVE_ARE_HERE_M ? "tu tá aqui" : secs ? `~${Math.max(1, Math.round(secs / 60))} min` : driveFormatDist(m);
    return `
    <button type="button" class="dv-favtile" data-click="goFav" data-id="${escapeHtml(f.id)}">
      <span class="dv-favtile-ic">${escapeHtml(f.emoji)}</span><b>${escapeHtml(f.name)}</b><small>${sub || "&nbsp;"}</small>
    </button>`;
  }).join("") + `
    <button type="button" class="dv-favtile is-add" data-click="addFavHere" data-e="⭐" data-name="">
      <span class="dv-favtile-ic">＋</span><b>Novo</b><small>&nbsp;</small>
    </button>`;
}

// ＋ dos favoritos: busca o lugar e o ⭐ abre sozinho, já com o emoji e o nome
function addFavHere(el) {
  nav.favMode = "here";
  nav.favPreset = { emoji: el.dataset.e || "⭐", name: el.dataset.name || "" };
  renderFavMode();
  renderUsual();
  window.scrollTo({ top: 0, behavior: "smooth" });
  document.getElementById("driveQuery").focus({ preventScroll: true });
}

/* ---------- o caminho numa linha ---------- */
function driveRoadHtml(road, icon) {
  const pc = (v) => `${Math.round(v * 1000) / 10}%`;
  return `
    <span class="dv-road-line">
      <i class="dv-road-done" style="width: ${pc(road.car)}"></i>
      ${road.jams.map((j) => `<i class="dv-road-jam${j.heavy ? " is-heavy" : ""}" style="left: ${pc(j.a)}; width: ${pc(j.b - j.a)}"></i>`).join("")}
      ${road.radars.map((r) => `<i class="dv-road-radar" style="left: ${pc(r)}"></i>`).join("")}
    </span>
    <span class="dv-road-car" style="left: ${pc(road.car)}">${icon}</span>
    <span class="dv-road-end">🏁</span>`;
}

function driveRoadIcon() {
  const i = currentVehicle().icon;
  return i === "➤" ? "🚗" : i;
}

// Navegando: monta de novo só quando muda a rota, os radares ou o carango; senão só anda
function renderNavRoad() {
  const el = document.getElementById("navRoad");
  const r = nav.route;
  if (!el || !r || !nav.trip) return;
  if (nav.roadFor !== nav.routeId) {
    nav.roadFor = nav.routeId;
    nav.roadDriven = Math.max(0, (nav.trip.m || 0) - nav.along);
  }
  const radars = typeof game === "object" && game.on ? game.radars : [];
  const road = driveRoad(r, { driven: nav.roadDriven, along: nav.along, radars });
  const icon = driveRoadIcon();
  const key = `${nav.routeId}:${radars.length}:${icon}`;
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = driveRoadHtml(road, icon);
    return;
  }
  const at = `${Math.round(road.car * 1000) / 10}%`;
  el.querySelector(".dv-road-done").style.width = at;
  el.querySelector(".dv-road-car").style.left = at;
}

/* ---------- prévia ---------- */
function drivePreviewBody(r) {
  const fx = driveEtaFactorNow(); // o etaS gravado no Partiu continua o da TomTom, pras conquistas
  const secs = r.duration * fx.f;
  const pct = Math.round((fx.f - 1) * 100);
  const jam = r.provider === "tomtom" ? driveWorstJam(r) : null;
  const late = r.provider === "tomtom" && r.trafficDelay >= 300;
  return `
    <div class="dv-prev-top">
      <b class="dv-prev-time">${driveFormatDuration(secs)}</b>
      <span class="dv-prev-side"><b>chega ${driveFormatClock(Date.now() + secs * 1000)}</b><small>${driveFormatKm(r.distance)} km</small></span>
    </div>
    <div class="dv-road" aria-hidden="true">${driveRoadHtml(driveRoad(r), driveRoadIcon())}</div>
    <div class="dv-source${late ? " is-late" : ""}">${routeSourceLine(r)}</div>
    ${jam ? `<div class="dv-source">🐢 Pior pedaço: ${jam.street ? escapeHtml(jam.street) : "no caminho"}, ${jam.dist < 300 ? "logo na saída" : `daqui a ${driveFormatDist(jam.dist)}`}</div>` : ""}
    ${pct ? `<div class="dv-source">🧠 No teu ritmo: a TomTom diz ${driveFormatDuration(r.duration)}, tu costuma levar ${Math.abs(pct)}% a ${pct > 0 ? "mais" : "menos"}</div>` : ""}`;
}

// 💬 Avisar: manda a hora que chega (só o nome do destino e a hora, nunca onde tu tá)
async function tellArrival() {
  if (!nav.dest || !nav.route) return;
  const secs = nav.mode === "nav" ? navTimeLeft(nav.route, nav.along) : nav.route.duration * driveEtaFactorNow().f;
  const where = nav.dest.name && nav.dest.name !== "Ponto no mapa" ? ` pra ${nav.dest.name}` : "";
  const text = `🚗 Tô indo${where}! Chego umas ${driveFormatClock(Date.now() + secs * 1000)} (${driveFormatDuration(secs)}).`;
  closeTobaModal("outSheet");
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Copiado: cola no zap");
  } catch (err) {
    if (err?.name !== "AbortError") driveOpenExternal(`https://wa.me/?text=${encodeURIComponent(text)}`);
  }
}

/* ---------- chegou ---------- */
function driveRaceHtml(r) {
  const lanes = driveRace(r);
  if (!lanes.length) return "";
  const who = { me: [driveRoadIcon(), "Tu"], plan: ["🗺️", "Previsto"], ghost: ["👻", "Teu recorde"] };
  return `<div class="dv-race">${lanes.map((l) => `
      <div class="dv-lane is-${l.id}${l.first ? " is-first" : ""}">
        <span class="dv-lane-who">${who[l.id][1]}</span>
        <span class="dv-lane-track"><i style="--to: ${Math.round(l.part * 1000) / 10}%"></i><em style="--to: ${Math.round(l.part * 1000) / 10}%">${who[l.id][0]}</em></span>
        <b>${driveFormatDuration(l.s)}</b>
      </div>`).join("")}</div>`;
}

function driveDoneCard(r) {
  const small = r.waiting
    ? `<div class="dv-error">💾 A memória tá cheia: essa viagem ficou guardada e entra no histórico quando sobrar espaço.</div>`
    : !r.arrived && !r.tripId ? `<div class="dv-hint">Andou bem pouquinho, então nem entrou no histórico.</div>` : "";
  const bits = [
    r.avgKmh ? ["⚡ Média", `${r.avgKmh} <small>km/h</small>`] : null,
    r.maxKmh ? ["🏎️ Máxima", `${r.maxKmh} <small>km/h</small>`] : null,
    r.radars ? ["📸 No limite", `${r.radars} <small>${r.radars === 1 ? "radar" : "radares"}</small>`] : null,
  ].filter(Boolean);
  return `
    <div class="dv-card-head">
      <span class="dv-card-text">
        <span class="dv-card-title">${r.arrived ? "🏁 Chegou, piloto!" : "🛑 Parou por aqui"}</span>
        <span class="dv-card-sub">${escapeHtml(nav.dest?.name || "")}</span>
      </span>
      <button type="button" class="dv-round dv-fav${isFavorite(nav.dest) ? " is-on" : ""}" data-click="favOpen" aria-label="Favoritar">${isFavorite(nav.dest) ? "⭐" : "☆"}</button>
    </div>
    <div class="dv-prev-top">
      <b class="dv-prev-time">${driveFormatDuration(r.s || 0)}</b>
      <span class="dv-prev-side"><b>${driveFormatKm(r.m || 0)} km</b><small>rodados</small></span>
    </div>
    ${driveRaceHtml(r)}
    ${doneTimeLine(r)}
    ${bits.length ? `<div class="toba-stats dv-stats" style="grid-template-columns: repeat(${bits.length}, minmax(0, 1fr))">${bits.map(([a, b]) => `<div class="toba-stat"><span class="toba-stat-label">${a}</span><span class="toba-stat-value">${b}</span></div>`).join("")}</div>` : ""}
    ${gameDoneExtra(r)}
    ${small}
    ${r.arrived ? `<div class="dv-quote">🤡 ${escapeHtml(r.joke || "Nunca foi sorte, Cloba. Nunca foi sorte. 🙏")}</div>` : ""}
    <div class="btn-row">
      <button type="button" class="btn btn-outline btn-grow-1" data-click="shareTrip">📤 Tropa</button>
      <button type="button" class="btn btn-primary btn-grow-2" data-click="routeBack">Novo destino</button>
    </div>`;
}
