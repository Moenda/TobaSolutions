/* =====================================================================
 * Toba Turism · a tela do 📍 Toba Places (nova na v3.16)
 * - Lugar pra ir = 🎟️ ingresso (.pl-ticket): o canhoto tem "Ir" e "Fui".
 * - Lugar visitado = carimbo (.pl-stamp) no passaporte. Tocou em "Fui":
 *   o canhoto rasga e o carimbo bate em cima do ingresso.
 * - 🎟️ Bora hoje? (sugestão), 🔎 busca em todas as listas, ficha do lugar,
 *   ✅ Fui / 🔁 Fui de novo, 🧭 Roteiro e 🎲 Sorteia.
 * Contas puras em places-contas.js; formulários e abertura da página em
 * places.js (carrega depois: aqui só se usa ele dentro de função).
 * ===================================================================== */
const PLACES_MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const PLACES_RATING_COLORS = { top: "var(--c-coral)", bom: "var(--c-verde)", ok: "var(--c-ouro)", nem: "var(--muted)" };
const PLACES_STAMPS_FIRST = 6;
const TURISM_DRAW_LINES = [
  "O universo escolheu:",
  "Nunca foi sorte, foi o Toba:",
  "O rolê de hoje é:",
  "Bora, sem desculpa:",
];

const placesCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 📅 Eventos do Calendar e ☔ previsão do Garden: lidos ao abrir a página, nunca gravados daqui
let placesPlan = {};
let placesRain = false;

function readPlacesWorld() {
  const read = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (err) {
      return null;
    }
  };
  placesPlan = placesPlans(routineUpcomingEvents(read("TOBA_ROUTINE_DB")), turismDb.places);
  placesRain = placesWet(read("toba_garden_weather"), toIsoDate(), Date.now());
}

const placesHere = () => placesState.me || placesState.hint;

/* ---------------------------------------------------------------------
 * Desfazer (devolve só o que a última ação mudou)
 * ------------------------------------------------------------------- */
function offerPlacesUndo(text, fn, options) {
  tobaUndo(text, () => {
    if (!turismCommit(fn)) return false;
    tobaToast("↩ Voltou como tava");
    renderAll();
  }, options);
}

// Devolve um lugar exatamente como era antes (ou põe de volta, se foi apagado)
function putPlaceBack(copy) {
  const i = turismDb.places.findIndex((p) => p.id === copy.id);
  // Lista junto: o que chegou da nuvem nesse meio tempo continua valendo, e o apagado desmarca
  ["base", "others"].forEach((k) => {
    if (i >= 0 && turismDb.places[i][k]) copy[k] = turismDb.places[i][k];
  });
  const home = turismFindList(copy.listId);
  if (home?.gone) home.gone = home.gone.filter((g) => g.id !== copy.id);
  if (i >= 0) turismDb.places[i] = copy;
  else turismDb.places.push(copy);
}

/* ---------------------------------------------------------------------
 * Qual tela
 * ------------------------------------------------------------------- */
function renderAll() {
  readPlacesWorld();
  if (placesState.listId && !turismFindList(placesState.listId)) placesState.listId = null;
  const list = turismFindList(placesState.listId);
  const big = placesState.mode === "map";
  document.getElementById("viewLists").hidden = Boolean(list);
  document.getElementById("viewList").hidden = !list;
  document.body.classList.toggle("is-big-map", big);
  document.getElementById("headerAddBtn").textContent = list ? "+ Lugar" : "+ Lista";
  // O mapa é um só: muda de casa conforme a tela
  const slot = document.getElementById(list ? "listMapSlot" : "homeMapSlot");
  const pane = document.getElementById("mapPane");
  if (pane.parentElement !== slot) slot.appendChild(pane);
  if (list) {
    tobaSetHeader({ page: `${list.emoji} ${list.name}`, back: big ? "closeMap" : "backToLists" });
    renderListView(list);
  } else {
    tobaSetHeader({ page: "📍 Toba Places", back: big ? "closeMap" : undefined });
    renderHome();
  }
  renderPlacesMap(list);
}

// Lugares que o mapa mostra: a lista aberta ou todas (na cidade escolhida), com os filtros da tela
function placesInScope() {
  if (placesState.listId) {
    return placesOfList(placesState.listId).filter((p) => (!placesState.kind || p.kind === placesState.kind)
      && (!placesState.region || turismNorm(p.region) === placesState.region)
      && (!placesState.tag || (placesState.tag === "again" ? p.status === "been" && p.again === "sim" : p.tags.includes(placesState.tag))));
  }
  const ids = new Set(turismDb.lists.filter((l) => !placesState.city || String(l.city || "").trim() === placesState.city).map((l) => l.id));
  return turismDb.places.filter((p) => ids.has(p.listId));
}

function setPlacesHtml(id, html) {
  const box = document.getElementById(id);
  box.innerHTML = html;
  box.hidden = !html;
  return box;
}

/* ---------------------------------------------------------------------
 * Início: Bora hoje?, mapa, listas e passaporte
 * ------------------------------------------------------------------- */
function renderHome() {
  const cities = [...new Set(turismDb.lists.map((l) => String(l.city || "").trim()).filter(Boolean))];
  if (placesState.city && !cities.includes(placesState.city)) placesState.city = null;
  document.getElementById("cityChips").innerHTML = cities.length > 1
    ? chipHtml({ label: "🌎 Todas", on: !placesState.city, action: "filterCity", data: { city: "" } })
      + cities.map((c) => chipHtml({ label: `🏙️ ${escapeHtml(c)}`, on: placesState.city === c, action: "filterCity", data: { city: c } })).join("")
    : "";
  document.getElementById("findBox").hidden = turismDb.places.length < 6;
  const searching = renderPlacesSearch();
  document.getElementById("homeBody").hidden = searching;
  renderSuggest();
  renderLists();
  renderPassport();
}

// 🔎 Busca: enquanto tem texto, o resultado toma o lugar do resto
function renderPlacesSearch() {
  const text = document.getElementById("placesFind").value.trim();
  document.getElementById("findClear").hidden = !text;
  if (!text) {
    setPlacesHtml("findResults", "");
    return false;
  }
  const hits = placesSearch(turismDb, text);
  setPlacesHtml("findResults", hits.length
    ? `<div class="tr-label" role="status">${hits.length} ${hits.length === 1 ? "lugar" : "lugares"}</div><div class="pl-stack">${hits.map((p) => placeRowHtml(p, { showList: true })).join("")}</div>`
    : tobaEmpty("🔎", "Não achei nenhum", "Procuro no nome, bairro, tipo, anotação e no \"por que entrou\"."));
  return true;
}

function onPlacesFind() {
  document.getElementById("homeBody").hidden = renderPlacesSearch();
}

function clearPlacesFind() {
  const input = document.getElementById("placesFind");
  input.value = "";
  input.focus();
  onPlacesFind();
}

// O último que apareceu no "Bora hoje?", pra próxima abertura não repetir (só conveniência deste aparelho)
function lastPlacePick(id) {
  try {
    if (id) localStorage.setItem("toba_turism_last_pick", id);
    return localStorage.getItem("toba_turism_last_pick") || "";
  } catch (err) {
    return "";
  }
}

function renderSuggest() {
  const everyone = placesWanted(turismDb, { city: placesState.city });
  const moods = PLACES_MOODS.filter((m) => everyone.some((p) => m.ok(p)));
  if (placesState.mood && !moods.some((m) => m.key === placesState.mood)) placesState.mood = null;
  if (!everyone.length) {
    setPlacesHtml("suggestBox", "");
    return;
  }
  const pool = placesWanted(turismDb, { city: placesState.city, mood: placesState.mood });
  const today = toIsoDate();
  let pick = pool.find((p) => p.id === placesState.pickId);
  if (!pick) pick = placesOnOpen(pool, { me: placesState.me, wet: placesRain, plans: placesPlan, today, avoid: lastPlacePick() });
  placesState.pickId = pick.id;
  lastPlacePick(pick.id);
  const isToday = placesPlan[pick.id] && placesPlan[pick.id].date <= today;
  const outside = PLACES_OPEN_AIR.includes(pick.kind);
  const rain = !placesRain || isToday ? "" : outside ? "☔ Hoje deve chover, e esse é ao ar livre" : pool.some((p) => PLACES_OPEN_AIR.includes(p.kind)) ? "☔ Hoje deve chover, então fui de lugar coberto" : "";
  setPlacesHtml("suggestBox", `
    <div class="pl-bora-head"><h2>${isToday ? "É hoje! 🎉" : "Bora hoje?"}</h2>${pool.length > 1 ? '<button type="button" class="pl-dice" data-click="drawPlace">🎲 Outro</button>' : ""}</div>
    ${rain ? `<p class="pl-rain">${rain}</p>` : ""}
    ${placeTicketHtml(pick, { big: true, showList: true })}
    <div class="tr-chips pl-moods">${nearChipHtml()}${moods.length > 1 ? moods.map((m) => chipHtml({ label: m.label, on: placesState.mood === m.key, action: "pickMood", data: { key: m.key } })).join("") : ""}</div>`);
}

function nearChipHtml() {
  return chipHtml({ label: "📍 Perto de mim", on: Boolean(placesState.me), action: "toggleNear" });
}

function pickMood(el) {
  placesState.mood = placesState.mood === el.dataset.key ? null : el.dataset.key;
  placesState.pickId = null;
  renderKeepScroll(".pl-moods", renderSuggest);
}

// Redesenha sem a fileira de chips voltar pro começo
function renderKeepScroll(sel, draw) {
  const x = document.querySelector(sel)?.scrollLeft || 0;
  draw();
  const row = document.querySelector(sel);
  if (row) row.scrollLeft = x;
}

// 📍 Perto de mim: ordena por distância. A posição fica só na memória da tela.
function toggleNear() {
  if (placesState.me) {
    placesState.me = null;
    placesState.pickId = null;
    renderAll();
    return;
  }
  const near = (me) => {
    placesState.me = me;
    placesState.pickId = null;
    renderAll();
  };
  if (placesState.hint) {
    near(placesState.hint);
    return;
  }
  tobaToast("📡 Procurando tu...");
  placesLocate(near);
}

function placesLocate(done) {
  if (!navigator.geolocation) {
    showPageMessage("Esse navegador não deixa pegar a localização.", { title: "Sem GPS", icon: "📡" });
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => done({ lat: pos.coords.latitude, lng: pos.coords.longitude }), () => {
    showPageMessage("Não deu pra pegar tua localização. Confere se o GPS tá ligado e se o Toba tem permissão.", { title: "Cadê tu?", icon: "📍" });
  }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
}

function renderLists() {
  if (!turismDb.lists.length) {
    setPlacesHtml("listsGrid", `${tobaEmpty("🗺️", "Nenhuma lista ainda", "Monta tua primeira lista de lugares, tipo ☕ Cafés por SP. Começa tocando numa ideia:")}
      <div class="tr-chips is-wrap tr-empty-ideas">${TURISM_LIST_IDEAS.slice(0, 9).map((idea, i) => chipHtml({ label: `${idea.emoji} ${idea.name}`, action: "quickList", data: { index: i } })).join("")}</div>`);
    return;
  }
  const lists = turismDb.lists
    .filter((l) => !placesState.city || String(l.city || "").trim() === placesState.city)
    .sort((a, b) => listActivity(b) - listActivity(a));
  setPlacesHtml("listsGrid", `<h2 class="pl-title">🗂️ Listas</h2><div class="pl-lists">${lists.map((list) => {
    const s = turismListStats(turismDb, list.id);
    return `<div class="pl-list" style="--rc:${tobaColorOf(list.id)}" role="button" tabindex="0" data-click="openList" data-id="${escapeHtml(list.id)}">
      <span class="pl-list-icon" aria-hidden="true">${escapeHtml(list.emoji)}</span>
      <b class="pl-list-name">${escapeHtml(list.name)}</b>
      <span class="pl-list-sub">${s.want ? `<b>${s.want}</b> pra ir` : s.total ? "Zerou! 🏆" : "vazia, bora encher"}${s.been ? ` · ${s.been} ✅` : ""}</span>
      ${list.share ? `<span class="pl-faces" role="img" aria-label="Lista junto com mais gente">${sharePeople(list).slice(0, 4).map((uid) => shareFace(list, uid)).join("")}</span>` : ""}
    </div>`;
  }).join("")}</div>`);
}

// Passaporte: um carimbo por lugar visitado, o mais novo primeiro
function renderPassport() {
  const been = placesInScope().filter((p) => p.status === "been")
    .sort((a, b) => placeLastVisit(b).localeCompare(placeLastVisit(a)) || (b.addedAt || 0) - (a.addedAt || 0));
  const shown = placesState.allStamps ? been : been.slice(0, PLACES_STAMPS_FIRST);
  setPlacesHtml("passport", been.length ? `
    <div class="pl-bora-head"><h2 class="pl-title">🛂 Passaporte</h2><span class="pl-count">${been.length} ${been.length === 1 ? "carimbo" : "carimbos"}</span></div>
    <div class="pl-passport">${shown.map((p) => placeStampHtml(p, { tap: true })).join("")}</div>
    ${been.length > PLACES_STAMPS_FIRST ? `<button type="button" class="pl-more" data-click="toggleAllStamps">${placesState.allStamps ? "Mostrar menos" : `Ver os ${been.length} carimbos`}</button>` : ""}` : "");
}

function toggleAllStamps() {
  placesState.allStamps = !placesState.allStamps;
  renderPassport();
}

function filterCity(el) {
  placesState.city = el.dataset.city || null;
  placesState.pickId = null;
  renderKeepScroll("#cityChips", renderAll);
}

function openList(el) {
  tobaUndoHide();
  placesState.listId = String(el.dataset.id);
  Object.assign(placesState, { tag: null, kind: null, region: null, mode: "list", filter: "want" });
  const s = turismListStats(turismDb, placesState.listId);
  if (!s.want && s.been) placesState.filter = "been";
  setListUrl(placesState.listId);
  renderAll();
  window.scrollTo({ top: 0 });
}

function backToLists() {
  tobaUndoHide();
  placesState.listId = null;
  placesState.mode = "list";
  setListUrl(null);
  renderAll();
  window.scrollTo({ top: 0 });
}

/* ---------------------------------------------------------------------
 * Ingresso e carimbo
 * ------------------------------------------------------------------- */
function placeTicketHtml(p, { big = false, showList = false } = {}) {
  const kind = turismKind(p.kind);
  const list = turismFindList(p.listId);
  const km = placeKmText(placeKm(p, placesHere()));
  const where = [kind?.label, p.region || (p.address ? p.address.split(",")[0] : "")].filter(Boolean).join(" · ");
  const wait = placeWaitText(p.addedAt, Date.now());
  const tags = p.tags.map((k) => turismTag(k)).filter(Boolean);
  const id = escapeHtml(p.id);
  const been = Object.entries(p.others || {}).filter(([, m]) => m.status === "been");
  const hotNames = shareHotOthers(p).map((uid) => shareName(list, uid));
  const star = shareIsMatch(p) ? `💘 Deu match${big ? ` com ${hotNames.join(" e ")}` : ""}` : p.hot ? "⭐ Quero muito" : hotNames.length ? `⭐ ${hotNames.join(" e ")} quer muito` : "";
  return `<article class="pl-ticket${big ? " is-big" : ""}" data-place="${id}" style="--rc:${kind ? tobaColorOf(kind.key) : "var(--turism)"}">
    <div class="pl-ticket-body" role="button" tabindex="0" data-click="openPlace" data-id="${id}">
      <span class="pl-ticket-icon" aria-hidden="true">${kind ? kind.icon : "📌"}</span>
      <span class="pl-ticket-text">
        <b class="pl-ticket-name">${escapeHtml(p.name)}</b>
        ${where ? `<span class="pl-ticket-where">${escapeHtml(where)}</span>` : ""}
        ${p.note ? `<span class="pl-ticket-note">📝 ${escapeHtml(p.note)}</span>` : ""}
        <span class="pl-ticket-facts">${star ? `<b class="pl-hot">${escapeHtml(star)}</b>` : ""}${been.map(([uid, m]) => `<b>🛂 ${escapeHtml(shareName(list, uid))} já foi ${turismRating(m.rating)?.icon || ""}</b>`).join("")}${placesPlan[p.id] ? `<b class="pl-when">📅 ${placePlanText(placesPlan[p.id], toIsoDate())}</b>` : ""}${km ? `<b>📍 ${km}</b>` : ""}${showList && list ? `<span>${escapeHtml(list.emoji)} ${escapeHtml(list.name)}</span>` : ""}${tags.map((t) => `<span>${t.icon} ${t.label}</span>`).join("")}${wait ? `<span>⏳ ${wait}</span>` : ""}</span>
      </span>
    </div>
    <div class="pl-stub">
      <button type="button" data-click="openPlaceMaps" data-id="${id}" aria-label="Ir: abrir ${escapeHtml(p.name)} no Google Maps"><i>🗺️</i>Ir</button>
      <button type="button" class="is-fui" data-click="openRate" data-id="${id}" aria-label="Fui no ${escapeHtml(p.name)}"><i>✓</i>Fui</button>
    </div>
  </article>`;
}

function placeStampDate(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[3])} ${PLACES_MONTHS[Number(m[2]) - 1]} ${m[1].slice(2)}` : "FUI";
}

function placeStampHtml(p, { tap = false } = {}) {
  const kind = turismKind(p.kind);
  const rating = turismRating(p.rating);
  const times = placeVisits(p).length;
  let seed = 0;
  for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const look = `--sc:${PLACES_RATING_COLORS[p.rating] || "var(--turism)"};--tilt:${(seed % 13) - 6}deg`;
  const text = `<i class="pl-stamp-icon">${kind ? kind.icon : "📍"}</i><b class="pl-stamp-name">${escapeHtml(p.name)}</b><span class="pl-stamp-date">${placeStampDate(placeLastVisit(p))}</span><span class="pl-stamp-mark">${rating ? rating.icon : "✅"}${times > 1 ? ` ${times}×` : ""}</span>`;
  const cls = `pl-stamp${seed % 2 ? " is-round" : ""}`;
  if (!tap) return `<span class="${cls}" style="${look}" aria-hidden="true">${text}</span>`;
  return `<button type="button" class="${cls}" style="${look}" data-place="${escapeHtml(p.id)}" data-click="openPlace" data-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(p.name)}${rating ? `, ${rating.label}` : ""}">${text}</button>`;
}

// Visitado dentro da lista: carimbo + o que tu achou
function placeVisitedHtml(p, { showList = false } = {}) {
  const list = turismFindList(p.listId);
  const verdict = placeVerdict(p);
  return `<article class="pl-visited" data-place="${escapeHtml(p.id)}" role="button" tabindex="0" data-click="openPlace" data-id="${escapeHtml(p.id)}">
    ${placeStampHtml(p)}
    <span class="pl-visited-text">
      <b>${escapeHtml(p.name)}</b>
      ${verdict.length ? verdict.map((v) => `<span>${v}</span>`).join("") : "<span>Sem nota ainda</span>"}
      ${Object.entries(p.others || {}).filter(([, m]) => m.status === "been").map(([uid, m]) => `<span><b>${escapeHtml(shareName(list, uid))}:</b> ${placeVerdict(m)[0] || "foi também"}</span>`).join("")}
      ${p.review ? `<q>${escapeHtml(p.review)}</q>` : p.note ? `<span>📝 ${escapeHtml(p.note)}</span>` : ""}
      <small>${[p.region && `🏘️ ${escapeHtml(p.region)}`, placeKmText(placeKm(p, placesHere())), showList && list && `${escapeHtml(list.emoji)} ${escapeHtml(list.name)}`].filter(Boolean).join(" · ")}</small>
    </span>
  </article>`;
}

function placeRowHtml(p, options) {
  return p.status === "been" ? placeVisitedHtml(p, options) : placeTicketHtml(p, options);
}

/* ---------------------------------------------------------------------
 * Uma lista
 * ------------------------------------------------------------------- */
function renderListView(list) {
  const s = turismListStats(turismDb, list.id);
  const mine = placesOfList(list.id);
  const hero = document.getElementById("listHero");
  hero.style.setProperty("--rc", tobaColorOf(list.id));
  hero.innerHTML = `<span class="pl-hero-text">
      <b>${s.want ? `${s.want} <small>pra ir</small>` : s.total ? "Zerou a lista! 🏆" : "Lista vazia"}</b>
      <span>${[list.city && `🏙️ ${escapeHtml(list.city)}`, s.been && `✅ já fui em ${s.been}`].filter(Boolean).join(" · ")}</span>
    </span>
    <button type="button" class="tr-hero-edit" data-click="editCurrentList" aria-label="Editar lista">✏️</button>`;
  document.getElementById("listDuo").innerHTML = shareStripHtml(list);

  document.getElementById("listActions").hidden = !s.total;
  document.getElementById("filterTabs").hidden = !s.total;
  const labels = { want: ["filterWant", "🎟️ Quero ir", s.want], been: ["filterBeen", "🛂 Já fui", s.been], all: ["filterAll", "Todos", s.total] };
  Object.entries(labels).forEach(([f, [id, label, n]]) => {
    const btn = document.getElementById(id);
    btn.classList.toggle("active", placesState.filter === f);
    btn.setAttribute("aria-pressed", String(placesState.filter === f));
    btn.textContent = `${label} ${n}`;
  });

  // Uma fileira só de filtros: perto, tipo, bairro, "por que entrou" (só o que separa alguma coisa)
  const inFilter = mine.filter((p) => placesState.filter === "all" || p.status === placesState.filter);
  const kinds = TURISM_KINDS.filter((k) => inFilter.some((p) => p.kind === k.key));
  const regions = turismRegionCounts(inFilter);
  const tags = TURISM_TAGS.filter((t) => inFilter.some((p) => p.tags.includes(t.key)));
  const hasAgain = inFilter.some((p) => p.status === "been" && p.again === "sim");
  if (placesState.kind && !kinds.some((k) => k.key === placesState.kind)) placesState.kind = null;
  if (placesState.region && !regions.some((r) => r.norm === placesState.region)) placesState.region = null;
  if (placesState.tag && !(placesState.tag === "again" ? hasAgain : tags.some((t) => t.key === placesState.tag))) placesState.tag = null;
  const groups = [
    inFilter.filter((p) => turismHasPin(p)).length > 1 ? nearChipHtml() : "",
    hasAgain ? chipHtml({ label: "🔁 Iria de novo", on: placesState.tag === "again", action: "filterTag", data: { key: "again" } }) : "",
    kinds.length > 1 ? kinds.map((k) => chipHtml({ label: `${k.icon} ${k.label}`, on: placesState.kind === k.key, action: "filterKind", data: { key: k.key } })).join("") : "",
    regions.length > 1 ? regions.map((r) => chipHtml({ label: `🏘️ ${escapeHtml(r.label)}${r.count > 1 ? ` ${r.count}` : ""}`, on: placesState.region === r.norm, action: "filterRegion", data: { key: r.norm } })).join("") : "",
    inFilter.length > 1 && (tags.length > 1 || tags.length) ? tags.map((t) => chipHtml({ label: `${t.icon} ${t.label}`, on: placesState.tag === t.key, action: "filterTag", data: { key: t.key } })).join("") : "",
  ];
  renderKeepScroll("#filterChips", () => {
    document.getElementById("filterChips").innerHTML = groups.join("");
  });

  const places = visiblePlaces();
  const box = document.getElementById("placesList");
  if (places.length) {
    box.innerHTML = places.map((p) => placeRowHtml(p)).join("");
    return;
  }
  const filtered = placesState.kind || placesState.tag || placesState.region;
  box.innerHTML = !s.total
    ? `${tobaEmpty("🎟️", "Bora encher", "No Google Maps, abre o lugar › Compartilhar e escolhe o Toba. Ou toca no botão e digita.")}
       <button type="button" class="btn tr-btn-go tr-empty-add" data-click="headerAdd">+ Primeiro lugar</button>
       <button type="button" class="btn btn-secondary tr-import-btn" data-click="openImport">🧺 Colar vários de uma vez</button>`
    : filtered
      ? tobaEmpty("🔎", "Nada com esse filtro", "Tira o filtro de cima pra ver tudo.")
      : placesState.filter === "want"
        ? tobaEmpty("🏆", "Zerou a lista!", "Já foi em todos. Hora de caçar lugar novo 😎")
        : tobaEmpty("🛂", "Passaporte em branco", "Foi num lugar? Toca no ✓ Fui do ingresso que ele ganha carimbo.");
}

// O que tá na tela da lista agora (aba + filtros), na ordem
function visiblePlaces() {
  const list = placesInScope().filter((p) => placesState.filter === "all" || p.status === placesState.filter);
  const sorted = sortPlaces(list);
  if (!placesState.me) return sorted;
  return sorted.sort((a, b) => (a.status === b.status ? 0 : a.status === "want" ? -1 : 1) || (placeKm(a, placesState.me) ?? Infinity) - (placeKm(b, placesState.me) ?? Infinity) || 0);
}

function toggleMode() {
  placesState.mode = placesState.mode === "map" ? "list" : "map";
  renderAll();
  window.scrollTo({ top: 0, behavior: placesCalm() ? "auto" : "smooth" });
}

function closeMap() {
  placesMap.placingId = null;
  placesState.mode = "list";
  renderAll();
}

/* ---------------------------------------------------------------------
 * Ficha do lugar (tocar num ingresso, carimbo ou pino)
 * ------------------------------------------------------------------- */
function openPlace(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p) return;
  tobaUndoHide();
  const kind = turismKind(p.kind);
  const list = turismFindList(p.listId);
  const been = p.status === "been";
  const id = escapeHtml(p.id);
  const visits = placeVisits(p);
  const line = (icon, text) => (text ? `<li><i>${icon}</i><span>${text}</span></li>` : "");
  document.getElementById("placeCardTitle").textContent = p.name;
  document.getElementById("placeCardBody").innerHTML = `
    <div class="pl-card-top" style="--rc:${kind ? tobaColorOf(kind.key) : "var(--turism)"}">
      ${been ? placeStampHtml(p) : `<span class="pl-ticket-icon" aria-hidden="true">${kind ? kind.icon : "📌"}</span>`}
      <span class="pl-card-what"><b>${kind ? kind.label : been ? "Já fui" : "Quero ir"}</b><span>${escapeHtml(list?.emoji || "")} ${escapeHtml(list?.name || "")}</span>${placeKm(p, placesHere()) !== null ? `<span>📍 a ${placeKmText(placeKm(p, placesHere()))}</span>` : ""}</span>
      ${been ? "" : `<button type="button" class="pl-star${p.hot ? " is-on" : ""}" aria-pressed="${Boolean(p.hot)}" data-click="toggleHot" data-id="${id}"><i>⭐</i>Quero muito</button>`}
    </div>
    <ul class="pl-facts">
      ${placesPlan[p.id] ? line("📅", `<b>Marcado: ${placePlanText(placesPlan[p.id], toIsoDate())}</b>`) : ""}
      ${line("🏘️", escapeHtml(p.region))}
      ${line("📍", escapeHtml(p.address))}
      ${line("📝", escapeHtml(p.note))}
      ${line("🗣️", p.buzz ? `<b>O que andam falando</b><br>${escapeHtml(p.buzz)}` : "")}
      ${p.by && list?.share && p.by !== list.share.me ? line("🎟️", `Quem pôs: ${escapeHtml(shareName(list, p.by))}`) : ""}
      ${Object.entries(p.others || {}).map(([uid, m]) => (m.status === "been"
    ? line("🛂", `<b>${escapeHtml(shareName(list, uid))}</b> foi${placeLastVisit(m) ? ` em ${isoToBrDate(placeLastVisit(m))}` : ""}${placeVerdict(m).length ? `<br>${placeVerdict(m).join("<br>")}` : ""}${m.review ? `<br>"${escapeHtml(m.review)}"` : ""}`)
    : m.hot ? line(p.hot ? "💘" : "⭐", `<b>${escapeHtml(shareName(list, uid))}</b> quer muito ir${p.hot ? ". Deu match!" : ""}`) : "")).join("")}
      ${line("💡", p.tags.map((k) => turismTag(k)).filter(Boolean).map((t) => t.label).join(", "))}
      ${been ? line("🏅", placeVerdict(p).join("<br>")) : ""}
      ${been ? line("✍️", escapeHtml(p.review)) : ""}
      ${visits.length ? line("🗓️", `${visits.length > 1 ? `Fui ${visits.length} vezes: ` : "Fui em "}${visits.map((d) => isoToBrDate(d)).join(", ")}`) : ""}
    </ul>
    <div class="pl-doors">
      ${turismHasPin(p)
    ? `<button type="button" data-click="placeToDrive" data-id="${id}"><i>🧭</i>Toba Drive</button>`
    : `<button type="button" data-click="placeSetPin" data-id="${id}"><i>📌</i>Pôr no mapa</button>`}
      <button type="button" data-click="placeToCalendar" data-id="${id}"><i>📅</i>${placesPlan[p.id] ? "Ver o dia" : "Marcar dia"}</button>
      <button type="button" data-click="editPlace" data-id="${id}"><i>✏️</i>Editar</button>
    </div>`;
  document.getElementById("placeCardFoot").innerHTML = `
    <button type="button" class="btn btn-secondary btn-grow-1" data-click="openRate" data-id="${id}">${been ? "🔁 De novo" : "✅ Fui"}</button>
    <button type="button" class="btn btn-primary btn-grow-2" data-click="openPlaceMaps" data-id="${id}">🗺️ Abrir no Maps</button>`;
  openTobaModal("placeCard");
}

// 🧭 Abre o Toba Drive com o destino pronto (na chegada ele oferece o "Fui")
function placeToDrive(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p || !turismHasPin(p)) return;
  location.href = `../TobaRacing/TobaDrive/TobaDrive.html?${new URLSearchParams({ lat: p.lat, lng: p.lng, name: p.name, address: p.address || p.region || "", place: p.id })}`;
}

// 📅 Abre o Calendar com o evento preenchido (quem grava é ele)
function placeToCalendar(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p) return;
  if (placesPlan[p.id]) {
    location.href = `../TobaRoutine/TobaRoutine-Calendar.html?date=${placesPlan[p.id].date}`;
    return;
  }
  const where = p.address || [p.region, turismFindList(p.listId)?.city].filter(Boolean).join(", ");
  const note = [where && `📍 ${where}`, p.note].filter(Boolean).join("\n").slice(0, 300);
  location.href = `../TobaRoutine/TobaRoutine-Calendar.html?${new URLSearchParams({ novo: p.name, emoji: turismKind(p.kind)?.icon || "📍", nota: note, lugar: p.id })}`;
}

function placeSetPin(el) {
  closeTobaModal("placeCard");
  placesState.mode = "map";
  startPinPlacing(el.dataset.id);
}

/* ---------------------------------------------------------------------
 * ✅ Fui! e 🔁 Fui de novo
 * ------------------------------------------------------------------- */
function openRate(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p) return;
  tobaUndoHide();
  closeTobaModal("placeCard");
  closeTobaModal("drawSheet");
  const again = p.status === "been";
  placesState.rate = { id: p.id, repeat: again, rating: again ? p.rating : null, value: again ? p.value : null, again: again ? p.again : null, bill: null, date: toIsoDate() };
  document.getElementById("rateReview").value = p.review || "";
  renderReviewChips("rateReview");
  document.getElementById("rateSheetTitle").textContent = `${again ? "🔁 De novo no" : "✅ Fui no"} ${p.name}`;
  document.getElementById("rateDate").max = toIsoDate();
  document.getElementById("rateDateBox").hidden = true;
  renderRate();
  openTobaModal("rateSheet");
}

function renderRate() {
  const r = placesState.rate;
  const today = toIsoDate();
  const yesterday = tobaAddDays(today, -1);
  document.getElementById("rateGrid").innerHTML = TURISM_RATINGS
    .map((x) => `<button type="button" class="tr-rate-btn${r.rating === x.key ? " is-on" : ""}" style="--sc:${PLACES_RATING_COLORS[x.key]}" aria-pressed="${r.rating === x.key}" data-click="pickRate" data-field="rating" data-key="${x.key}"><span class="tr-rate-icon">${x.icon}</span><span>${x.label}</span></button>`)
    .join("");
  document.getElementById("rateValueChips").innerHTML = TURISM_VALUES
    .map((x) => chipHtml({ label: `${x.icon} ${x.label}`, on: r.value === x.key, action: "pickRate", data: { field: "value", key: x.key } }))
    .join("");
  document.getElementById("rateAgainChips").innerHTML = TURISM_AGAIN
    .map((x) => chipHtml({ label: `${x.icon} ${x.label}`, on: r.again === x.key, action: "pickRate", data: { field: "again", key: x.key } }))
    .join("");
  document.getElementById("rateBillChips").innerHTML = PLACES_BILLS
    .map((x) => chipHtml({ label: x.label, on: r.bill === x.key, action: "pickRate", data: { field: "bill", key: x.key } }))
    .join("");
  const other = r.date !== today && r.date !== yesterday;
  document.getElementById("rateDayChips").innerHTML = chipHtml({ label: "Hoje", on: r.date === today, action: "pickRateDay", data: { date: today } })
    + chipHtml({ label: "Ontem", on: r.date === yesterday, action: "pickRateDay", data: { date: yesterday } })
    + rateTogetherChips(r, today, yesterday)
    + chipHtml({ label: other ? `📅 ${isoToBrDate(r.date)}` : "📅 Outro dia", on: other, action: "pickRateDay", data: { date: "" } });
}

// Alguém da lista já foi: um toque pra pôr o mesmo dia
function rateTogetherChips(r, today, yesterday) {
  const p = turismFindPlace(r.id);
  const list = turismFindList(p?.listId);
  const seen = new Set([today, yesterday]);
  return Object.entries(p?.others || {}).map(([uid, m]) => [uid, placeLastVisit(m)]).filter(([, d]) => d && !seen.has(d) && seen.add(d))
    .map(([uid, d]) => chipHtml({ label: `👥 Com ${escapeHtml(shareName(list, uid))}, ${d.slice(8)}/${d.slice(5, 7)}`, on: r.date === d, action: "pickRateDay", data: { date: d } })).join("");
}

function pickRateDay(el) {
  const box = document.getElementById("rateDateBox");
  if (!el.dataset.date) {
    box.hidden = false;
    document.getElementById("rateDate").value = placesState.rate.date;
    document.getElementById("rateDate").focus();
    return;
  }
  box.hidden = true;
  placesState.rate.date = el.dataset.date;
  renderRate();
}

function onRateDate(el) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(el.value) || el.value > toIsoDate()) return;
  placesState.rate.date = el.value;
  renderRate();
}

function pickRate(el) {
  const r = placesState.rate;
  const field = el.dataset.field;
  r[field] = r[field] === el.dataset.key ? null : el.dataset.key;
  // Nota "nem vale" já sugere "não volto" (dá pra trocar)
  if (field === "rating" && r.rating === "nem" && !r.again) r.again = "nao";
  if (field === "rating" && r.rating === "top" && !r.again) r.again = "sim";
  renderRate();
}

function saveRate() {
  const r = placesState.rate;
  const p = turismFindPlace(r.id);
  if (!p) return;
  const copy = JSON.parse(JSON.stringify(p));
  const ok = turismCommit(() => {
    if (r.repeat) {
      if (!placeVisits(p).includes(r.date)) p.visits = [...(Array.isArray(p.visits) ? p.visits : []), r.date].sort();
      if (!p.visitedAt) p.visitedAt = r.date;
    } else {
      p.status = "been";
      p.visitedAt = r.date;
      delete p.hot;
    }
    p.rating = r.rating;
    p.value = r.value;
    p.again = r.again;
    p.review = document.getElementById("rateReview").value.trim().slice(0, 500);
  });
  if (!ok) return; // já avisou; a folha fica aberta com tudo que foi escrito
  closeTobaModal("rateSheet");
  stampPlace(p.id, () => {
    if (r.bill) {
      placeToBill(p, r);
      return;
    }
    renderAll();
    offerPlacesUndo(r.repeat ? `🔁 ${placeVisits(turismFindPlace(p.id)).length}ª vez no ${p.name}` : p.rating === "nem" ? "💩 Anotado, nunca mais!" : `🛂 Carimbado: ${p.name}`, () => putPlaceBack(copy));
    turismPlayerCheck();
  });
}

// 💸 A conta do rolê: depois de carimbar, abre o Gastos ou o Raxador preenchido (quem grava é ele)
const PLACES_BILLS = [
  { key: "gastos", label: "👛 Lançar no Gastos" },
  { key: "rachar", label: "🍕 Rachar no Raxador" },
];

function placeToBill(p, r) {
  const query = r.bill === "rachar" ? { novo: p.name, data: r.date } : { action: "add_expense", nome: p.name, data: r.date, cat: placeBankCategory(p.kind) };
  location.href = `../TobaBank/TobaBank-${r.bill === "rachar" ? "Raxador" : "Gastos"}.html?${new URLSearchParams(query)}`;
}

// O canhoto rasga e o carimbo bate em cima do ingresso; só depois a tela redesenha
function stampPlace(id, done) {
  const row = [...document.querySelectorAll(`[data-place="${CSS.escape(id)}"]`)].find((el) => el.offsetParent && !el.closest(".toba-modal"));
  const place = turismFindPlace(id);
  if (!row || placesCalm()) {
    done();
    return;
  }
  const box = row.getBoundingClientRect();
  if (box.top < 70 || box.bottom > window.innerHeight) row.scrollIntoView({ block: "center" });
  const holder = document.createElement("span");
  holder.className = "pl-slam";
  holder.innerHTML = placeStampHtml(place);
  row.classList.add("is-torn");
  row.appendChild(holder);
  if (navigator.vibrate) setTimeout(() => navigator.vibrate(30), 480);
  setTimeout(done, 1350);
}

/* ---------------------------------------------------------------------
 * 🧭 Roteiro
 * ------------------------------------------------------------------- */
function routeCandidates() {
  const all = placesInScope();
  const want = all.filter((p) => p.status === "want");
  return sortPlaces(want.length ? want : all);
}

function openRoute() {
  const places = routeCandidates();
  if (!places.length) {
    showPageMessage("Coloca uns lugares na lista primeiro 😅", { title: "Lista vazia", icon: "🧭" });
    return;
  }
  tobaUndoHide();
  placesState.route = placesRouteStart(places, placesHere()).map((p) => p.id);
  renderRoute();
  openTobaModal("routeSheet");
}

function renderRoute() {
  const sel = placesState.route;
  const all = routeCandidates();
  const stops = sel.map((id) => all.find((p) => p.id === id)).filter(Boolean);
  const item = (p, i, from) => {
    const leg = from && turismHasPin(from) && turismHasPin(p) ? placeKmText(turismKm(from, p)) : "";
    return `<button type="button" class="tr-route-item${i >= 0 ? " is-on" : ""}" aria-pressed="${i >= 0}" data-click="toggleRoute" data-id="${escapeHtml(p.id)}">
      <span class="tr-route-num">${i >= 0 ? i + 1 : "+"}</span>
      <span class="tr-route-name">${turismKind(p.kind)?.icon || "📌"} ${escapeHtml(p.name)}${p.region ? `<small>${escapeHtml(p.region)}</small>` : ""}</span>
      ${leg ? `<span class="tr-route-leg">+${leg}</span>` : ""}
    </button>`;
  };
  const rest = all.filter((p) => !sel.includes(p.id));
  document.getElementById("routeList").innerHTML = `<div class="pl-route-line">${stops.map((p, i) => item(p, i, stops[i - 1] || placesHere())).join("")}</div>${rest.length ? `<div class="tr-label">Pôr mais uma parada</div>${rest.map((p) => item(p, -1)).join("")}` : ""}`;
  const km = placesRouteKm(stops, placesHere());
  document.getElementById("routeKm").textContent = km ? `Uns ${placeKmText(km)} em linha reta${placesHere() ? ", saindo daqui" : ""}` : "";
  document.getElementById("routeSortBtn").hidden = stops.filter((p) => turismHasPin(p)).length < 3;
  const btn = document.getElementById("routeGoBtn");
  btn.disabled = !stops.length;
  btn.textContent = stops.length ? `🗺️ Abrir no Maps (${stops.length} ${stops.length === 1 ? "parada" : "paradas"})` : "Escolhe pelo menos 1";
}

function toggleRoute(el) {
  const id = el.dataset.id;
  const sel = placesState.route;
  if (sel.includes(id)) placesState.route = sel.filter((x) => x !== id);
  else if (sel.length >= TURISM_ROUTE_MAX) {
    tobaToast(`O Maps aceita até ${TURISM_ROUTE_MAX} paradas 🚦`);
    return;
  } else placesState.route = [...sel, id];
  renderRoute();
}

function sortRoute() {
  placesState.route = placesRouteOrder(placesState.route.map((id) => turismFindPlace(id)).filter(Boolean), placesHere()).map((p) => p.id);
  renderRoute();
}

function goRoute() {
  const list = turismFindList(placesState.listId);
  const places = placesState.route.map((id) => turismFindPlace(id)).filter(Boolean);
  if (!places.length) return;
  closeTobaModal("routeSheet");
  turismOpenExternal(places.length === 1 ? turismMapsUrl(places[0], list) : turismRouteUrl(places, list));
}

/* ---------------------------------------------------------------------
 * 🎲 Sorteia: os nomes giram e param no escolhido
 * ------------------------------------------------------------------- */
function drawPlace() {
  const inList = Boolean(placesState.listId);
  const pool = inList ? placesInScope().filter((p) => p.status === "want") : placesWanted(turismDb, { city: placesState.city, mood: placesState.mood });
  if (!pool.length) {
    showPageMessage(placesState.kind || placesState.region || placesState.tag ? "Com esse filtro não sobrou nenhum lugar pra ir. Tira o filtro e tenta de novo." : "Não tem nenhum lugar no 🎟️ Quero ir pra sortear.", { title: "Nada pra sortear", icon: "🎲" });
    return;
  }
  tobaUndoHide();
  const pick = placesDraw(pool, { me: placesState.me, avoid: placesState.pickId });
  placesState.pickId = pick.id;
  if (inList) {
    document.getElementById("drawLine").textContent = TURISM_DRAW_LINES[Math.floor(Math.random() * TURISM_DRAW_LINES.length)];
    document.getElementById("drawBox").innerHTML = placeTicketHtml(pick, { big: true });
    openTobaModal("drawSheet");
  } else {
    renderKeepScroll(".pl-moods", renderSuggest);
  }
  spinPlaceName(document.querySelector(inList ? "#drawBox .pl-ticket" : "#suggestBox .pl-ticket"), pool, pick);
}

function spinPlaceName(ticket, pool, pick) {
  if (!ticket || pool.length < 2 || placesCalm()) return;
  const name = ticket.querySelector(".pl-ticket-name");
  const icon = ticket.querySelector(".pl-ticket-icon");
  const names = Array.from({ length: 14 }, (_, i) => pool[(i * 7 + pick.id.length) % pool.length].name);
  const height = name.offsetHeight;
  const reel = document.createElement("span");
  reel.className = "pl-reel";
  reel.innerHTML = [...names, pick.name].map((n) => `<span>${escapeHtml(n)}</span>`).join("");
  reel.querySelectorAll("span").forEach((s) => {
    s.style.height = `${height}px`;
  });
  name.style.height = `${height}px`;
  name.setAttribute("aria-label", pick.name);
  name.replaceChildren(reel);
  ticket.classList.add("is-spinning");
  icon.animate([{ transform: "rotate(0)" }, { transform: "rotate(720deg)" }], { duration: 1300, easing: "cubic-bezier(.15,.7,.2,1)" });
  reel.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${height * names.length}px)` }], { duration: 1300, easing: "cubic-bezier(.15,.7,.2,1)", fill: "forwards" }).finished.then(() => {
    if (!ticket.isConnected) return;
    name.textContent = pick.name;
    name.style.height = "";
    ticket.classList.remove("is-spinning");
    ticket.classList.add("is-picked");
  }).catch(() => {});
}

tobaActions({
  onPlacesFind,
  clearPlacesFind,
  pickMood,
  toggleNear,
  toggleAllStamps,
  filterCity,
  openList,
  backToLists,
  toggleMode,
  closeMap,
  openPlace,
  placeToDrive,
  placeToCalendar,
  placeSetPin,
  openRate,
  pickRate,
  pickRateDay,
  onRateDate,
  saveRate,
  openRoute,
  toggleRoute,
  sortRoute,
  goRoute,
  drawPlace,
});
