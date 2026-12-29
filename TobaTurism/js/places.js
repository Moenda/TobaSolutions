/* =====================================================================
 * Toba Turism · 📍 Toba Places: formulários e abertura da página (v1.55)
 * Listas de lugares pra visitar ("☕ Cafés por SP"): cada lugar com link do
 * Google Maps, tipo (🍕 Pizza, 🌳 Parque...), anotação, "por que entrou"
 * (chips) e, de quem já foi, nota + custo-benefício + "iria de novo".
 * - turism-metrics.js = regras puras e catálogos; turism-core.js = banco
 * - places-contas.js  = contas puras da tela (v3.16)
 * - places-map.js     = 🗺️ mapa
 * - places-tela.js    = a tela (ingresso, carimbo, ficha, Fui, roteiro, sorteio)
 * Fast UI: quase tudo é tocar em chip; digitar só o nome (ou colar do Maps).
 * ===================================================================== */
const TURISM_DEFAULT_CITY = "São Paulo";

// Ideias de lista (tocar preenche emoji + nome)
const TURISM_LIST_IDEAS = [
  { emoji: "🍽️", name: "Restaurantes" },
  { emoji: "☕", name: "Cafés" },
  { emoji: "🍔", name: "Hambúrguer" },
  { emoji: "🍕", name: "Pizzarias" },
  { emoji: "🍣", name: "Japa" },
  { emoji: "🍺", name: "Bares" },
  { emoji: "🍰", name: "Docerias" },
  { emoji: "🥐", name: "Padarias" },
  { emoji: "🌮", name: "Comida de rua" },
  { emoji: "🌳", name: "Parques" },
  { emoji: "🏛️", name: "Museus" },
  { emoji: "🌄", name: "Mirantes" },
  { emoji: "🛍️", name: "Comprinhas" },
  { emoji: "🎶", name: "Rolê à noite" },
  { emoji: "💑", name: "Dates" },
  { emoji: "🎉", name: "Fim de semana" },
];

const TURISM_EMOJIS = ["📍", "🍽️", "☕", "🍔", "🍕", "🍣", "🍜", "🍺", "🍷", "🍰", "🍦", "🥐", "🌮", "🥩", "🌳", "🏛️", "🎨", "🌄", "🏖️", "🛍️", "🎶", "🎢", "📚", "💑", "🎉", "🐱", "⭐"];

// Lista com esse emoji já sugere o tipo do lugar novo (um toque a menos)
const TURISM_EMOJI_KIND = {
  "☕": "cafe", "🍔": "hamburguer", "🍕": "pizza", "🍣": "japonesa", "🍜": "coreana", "🍺": "boteco", "🍷": "drinks",
  "🍰": "doceria", "🍦": "sorvete", "🥐": "padaria", "🌮": "rua", "🥩": "churrasco", "🌳": "parque", "🏛️": "museu",
  "🎨": "exposicao", "🌄": "mirante", "🏖️": "praia", "🛍️": "loja", "🎶": "show", "📚": "livraria",
};

const placesState = {
  listId: null, // lista aberta (null = tela das listas)
  mode: "list", // list | map (dentro de uma lista)
  filter: "want", // want | been | all
  tag: null, // filtro por "por que entrou" (ou "again" = 🔁 Iria de novo)
  kind: null, // filtro por tipo
  me: null, // { lat, lng } do 📍 Perto de mim (só na memória)
  hint: null, // posição já liberada antes: só pra escrever a distância, não muda a ordem
  mood: null, // "tá a fim de quê?" da sugestão (PLACES_MOODS)
  pickId: null, // lugar que a sugestão/sorteio mostra agora
  allStamps: false, // passaporte aberto inteiro
  region: null, // filtro por bairro/região (texto normalizado, v1.57)
  city: null, // filtro de cidade na tela das listas
  listForm: { emoji: "📍", city: TURISM_DEFAULT_CITY, ideaName: "" },
  placeForm: { tags: [], status: "want", rating: null, value: null, again: null, kind: null, kindGroup: "comer", listId: null, autoName: "" },
  rate: { id: null, rating: null, value: null, again: null },
  route: [],
};

/* ---------------------------------------------------------------------
 * Ajudantes
 * ------------------------------------------------------------------- */
function turismFindList(id) {
  return turismDb.lists.find((l) => l.id === String(id)) || null;
}

function turismFindPlace(id) {
  return turismDb.places.find((p) => p.id === String(id)) || null;
}

function placesOfList(listId) {
  return turismDb.places.filter((p) => p.listId === String(listId));
}

function turismCities() {
  const set = new Set([TURISM_DEFAULT_CITY]);
  turismDb.lists.forEach((l) => {
    const c = String(l.city || "").trim();
    if (c) set.add(c);
  });
  return [...set];
}

// Última mexida da lista (lista criada ou lugar novo/visitado): as mais mexidas sobem.
function listActivity(list) {
  return placesOfList(list.id).reduce((max, p) => Math.max(max, Number(p.addedAt) || 0), Number(list.createdAt) || 0);
}

function chipHtml({ label, on = false, action, data = {}, extra = "" }) {
  const attrs = Object.entries(data).map(([k, v]) => ` data-${k}="${escapeHtml(String(v))}"`).join("");
  return `<button type="button" class="chip-btn tr-chip${on ? " is-on" : ""}${extra}" data-click="${action}"${attrs}>${label}</button>`;
}

/* v1.65: frases prontas do "Como foi a visita?" (tocar = acrescenta no texto; não são gravadas como key) */
const TURISM_REVIEW_CHIPS = [
  "😋 Comida top", "☕ Café bom", "🧑‍🍳 Bem servido", "🤏 Porção pequena",
  "😍 Atendimento top", "🐢 Demorou", "⏳ Fila grande", "👥 Lotado",
  "🛋️ Ambiente gostoso", "📢 Barulhento", "📸 Instagramável", "💸 Saiu caro",
];

// Desenha as frases prontas embaixo do textarea (aceso = já está no texto)
function renderReviewChips(boxId) {
  const box = document.getElementById(boxId);
  const wrap = document.getElementById(`${boxId}Chips`);
  if (!box || !wrap) return;
  const cur = box.value;
  wrap.innerHTML = TURISM_REVIEW_CHIPS
    .map((t) => chipHtml({ label: t, on: cur.includes(t), action: "addReviewChip", data: { target: boxId, text: t } }))
    .join("");
}

// Toque numa frase pronta: acrescenta no fim do texto; tocar de novo tira
function addReviewChip(el) {
  const box = document.getElementById(el.dataset.target);
  if (!box) return;
  const text = el.dataset.text;
  const cur = box.value.trim();
  if (cur.includes(text)) {
    box.value = cur.replace(text, "").replace(/\s*,\s*,\s*/g, ", ").replace(/^\s*,\s*|\s*,\s*$/g, "").trim();
  } else {
    box.value = (cur ? `${cur.replace(/[,.;]\s*$/, "")}, ${text}` : text).slice(0, 500);
  }
  renderReviewChips(box.id);
}

function onReviewInput(el) {
  renderReviewChips(el.id);
}

function setListUrl(listId) {
  try {
    const url = new URL(window.location.href);
    if (listId) url.searchParams.set("lista", listId);
    else url.searchParams.delete("lista");
    history.replaceState(null, "", url.pathname + url.search);
  } catch (err) {
    /* sem history (arquivo local): segue sem */
  }
}

function headerAdd() {
  if (placesState.listId) openPlaceSheet(null);
  else openListSheet(null);
}

function setPlaceFilter(el) {
  placesState.filter = el.dataset.filter;
  renderAll();
}

function filterTag(el) {
  placesState.tag = placesState.tag === el.dataset.key ? null : el.dataset.key;
  renderAll();
}

function filterRegion(el) {
  placesState.region = placesState.region === el.dataset.key ? null : el.dataset.key;
  renderAll();
}

function filterKind(el) {
  placesState.kind = placesState.kind === el.dataset.key ? null : el.dataset.key;
  renderAll();
}

function openPlaceMaps(el) {
  const p = turismFindPlace(el.dataset.id);
  if (p) turismOpenExternal(turismMapsUrl(p, turismFindList(p.listId)));
}

/* ---------------------------------------------------------------------
 * Folha da lista (nova / editar)
 * ------------------------------------------------------------------- */
function openListSheet(list, idea = null) {
  hidePlacesUndo();
  document.getElementById("listIdeasBox").hidden = Boolean(list);
  document.getElementById("listSheetTitle").textContent = list ? "✏️ Editar lista" : "🗂️ Lista nova";
  document.getElementById("listId").value = list ? list.id : "";
  document.getElementById("listName").value = list ? list.name : idea ? idea.name : "";
  document.getElementById("deleteListBtn").hidden = !list || Boolean(list.share); // lista junto: primeiro sai dela (👥)
  placesState.listForm = {
    emoji: list ? list.emoji : idea ? idea.emoji : "📍",
    city: list ? String(list.city || "") : placesState.city || TURISM_DEFAULT_CITY,
    ideaName: idea ? idea.name : "",
  };
  document.getElementById("listCity").value = turismCities().includes(placesState.listForm.city) ? "" : placesState.listForm.city;
  renderListForm();
  openTobaModal("listSheet");
}

function renderListForm() {
  const f = placesState.listForm;
  document.getElementById("listEmojiBtn").textContent = f.emoji;
  document.getElementById("listIdeaChips").innerHTML = TURISM_LIST_IDEAS
    .map((idea, i) => chipHtml({ label: `${idea.emoji} ${idea.name}`, on: f.ideaName === idea.name, action: "pickListIdea", data: { index: i } }))
    .join("");
  document.getElementById("listEmojiChips").innerHTML = TURISM_EMOJIS
    .map((e) => chipHtml({ label: e, on: f.emoji === e, action: "pickListEmoji", data: { emoji: e }, extra: " tr-emoji-chip" }))
    .join("");
  document.getElementById("listCityChips").innerHTML = turismCities()
    .map((c) => chipHtml({ label: `🏙️ ${escapeHtml(c)}`, on: f.city === c, action: "pickListCity", data: { city: c } }))
    .join("")
    + chipHtml({ label: "🌎 Sem cidade", on: !f.city, action: "pickListCity", data: { city: "" } });
}

function pickListIdea(el) {
  const idea = TURISM_LIST_IDEAS[Number(el.dataset.index)];
  if (!idea) return;
  const input = document.getElementById("listName");
  const current = input.value.trim();
  // Só troca o nome se estiver vazio ou ainda for o de outra ideia
  if (!current || TURISM_LIST_IDEAS.some((i) => i.name === current)) input.value = idea.name;
  placesState.listForm.emoji = idea.emoji;
  placesState.listForm.ideaName = idea.name;
  renderListForm();
}

function pickListEmoji(el) {
  placesState.listForm.emoji = el.dataset.emoji;
  renderListForm();
}

function cycleListEmoji() {
  const i = TURISM_EMOJIS.indexOf(placesState.listForm.emoji);
  placesState.listForm.emoji = TURISM_EMOJIS[(i + 1) % TURISM_EMOJIS.length];
  renderListForm();
}

function pickListCity(el) {
  placesState.listForm.city = el.dataset.city;
  document.getElementById("listCity").value = "";
  renderListForm();
}

function quickList(el) {
  openListSheet(null, TURISM_LIST_IDEAS[Number(el.dataset.index)] || null);
}

function editCurrentList() {
  const list = turismFindList(placesState.listId);
  if (list) openListSheet(list);
}

function saveList() {
  const name = document.getElementById("listName").value.trim();
  if (!name) {
    showPageMessage("Dá um nome pra lista (ou toca numa ideia rápida).", { title: "Faltou o nome", icon: "✍️" });
    return;
  }
  const fields = { name, emoji: placesState.listForm.emoji, city: document.getElementById("listCity").value.trim() || placesState.listForm.city || "" };
  const id = document.getElementById("listId").value;
  const list = id ? turismFindList(id) : { id: turismNewId("l"), ...fields, createdAt: Date.now() };
  if (!list) return;
  const ok = turismCommit(() => {
    if (id) Object.assign(list, fields);
    else turismDb.lists.push(list);
  }, {});
  if (!ok) return;
  closeTobaModal("listSheet");
  if (!id) {
    Object.assign(placesState, { listId: list.id, mode: "list", filter: "want", tag: null, kind: null, region: null });
    setListUrl(list.id);
  }
  renderAll();
  turismPlayerCheck();
}

async function deleteList() {
  const list = turismFindList(document.getElementById("listId").value);
  if (!list) return;
  const gone = placesOfList(list.id);
  if (gone.length) {
    const ok = await showPageMessage(`Apaga a lista "${list.name}" e ${gone.length === 1 ? "o lugar" : `os ${gone.length} lugares`} dela.`, { title: "Apagar lista?", icon: "🗑️", confirm: true, confirmLabel: "Apagar" });
    if (!ok) return;
  }
  const saved = turismCommit(() => {
    turismDb.lists = turismDb.lists.filter((l) => l.id !== list.id);
    turismDb.places = turismDb.places.filter((p) => p.listId !== list.id);
  });
  if (!saved) return;
  closeTobaModal("listSheet");
  placesState.listId = null;
  setListUrl(null);
  renderAll();
  offerPlacesUndo(`🗑️ Lista ${list.name} apagada`, () => {
    turismDb.lists.push(list);
    gone.forEach(putPlaceBack);
  });
}

/* ---------------------------------------------------------------------
 * Folha do lugar (novo / editar)
 * ------------------------------------------------------------------- */
function openPlaceSheet(place, prefill = null) {
  hidePlacesUndo();
  document.getElementById("placeSheetTitle").textContent = place ? "✏️ Editar lugar" : "📍 Lugar novo";
  document.getElementById("placeId").value = place ? place.id : "";
  document.getElementById("placePaste").value = "";
  document.getElementById("pasteBox").hidden = Boolean(place);
  document.getElementById("placeName").value = place ? place.name : prefill?.name || "";
  document.getElementById("placeUrl").value = place ? place.url : prefill?.url || "";
  document.getElementById("placeAddress").value = place ? place.address : prefill?.address || "";
  document.getElementById("placeRegion").value = place ? place.region : turismRegionFromAddress(prefill?.address);
  document.getElementById("placeNote").value = place ? place.note : "";
  document.getElementById("placeReview").value = place ? place.review || "" : "";
  renderReviewChips("placeReview");
  document.getElementById("deletePlaceBtn").hidden = !place;
  const visited = document.getElementById("placeVisited");
  visited.max = toIsoDate();
  visited.value = place?.visitedAt || toIsoDate();
  const fallbackList = placesState.listId || (turismDb.lists[0] ? [...turismDb.lists].sort((a, b) => listActivity(b) - listActivity(a))[0].id : null);
  const list = turismFindList(place ? place.listId : fallbackList);
  const kind = place ? place.kind : TURISM_EMOJI_KIND[list?.emoji] || null;
  placesState.placeForm = {
    tags: place ? [...place.tags] : [],
    status: place ? place.status : "want",
    rating: place ? place.rating : null,
    value: place ? place.value : null,
    again: place ? place.again : null,
    kind,
    kindGroup: turismKind(kind)?.group || "comer",
    kindOpen: false,
    listId: place ? place.listId : fallbackList,
    autoName: place ? "" : prefill?.name || "",
    fromShare: Boolean(prefill),
  };
  renderPlaceForm();
  openTobaModal("placeSheet");
  if (prefill && prefill.url && !prefill.name) setTimeout(() => document.getElementById("placeName").focus(), 300);
}

function renderPlaceForm() {
  const f = placesState.placeForm;
  const kindNow = turismKind(f.kind);
  const kindBtn = document.getElementById("placeKindBtn");
  kindBtn.innerHTML = kindNow ? `<i>${kindNow.icon}</i>${kindNow.label}` : "<i>🏷️</i>Escolher o tipo";
  kindBtn.setAttribute("aria-expanded", String(f.kindOpen));
  document.getElementById("placeKindBox").hidden = !f.kindOpen;
  document.getElementById("placeKindGroups").innerHTML = TURISM_KIND_GROUPS
    .map((g) => `<button type="button" class="tab-btn${f.kindGroup === g.key ? " active" : ""}" data-click="pickKindGroup" data-key="${g.key}">${g.label}</button>`)
    .join("");
  document.getElementById("placeKindChips").innerHTML = TURISM_KINDS
    .filter((k) => k.group === f.kindGroup)
    .map((k) => `<button type="button" class="pl-kind${f.kind === k.key ? " is-on" : ""}" aria-pressed="${f.kind === k.key}" data-click="pickPlaceKind" data-key="${k.key}"><i>${k.icon}</i>${k.label}</button>`)
    .join("");
  document.getElementById("placeTagChips").innerHTML = TURISM_TAGS
    .map((t) => chipHtml({ label: `${t.icon} ${t.label}`, on: f.tags.includes(t.key), action: "togglePlaceTag", data: { key: t.key } }))
    .join("");
  document.getElementById("placeStatusChips").innerHTML =
    chipHtml({ label: "📌 Quero ir", on: f.status === "want", action: "pickPlaceStatus", data: { status: "want" } })
    + chipHtml({ label: "✅ Já fui", on: f.status === "been", action: "pickPlaceStatus", data: { status: "been" } });
  document.getElementById("placeRatingBox").hidden = f.status !== "been";
  document.getElementById("placeRatingChips").innerHTML = TURISM_RATINGS
    .map((r) => chipHtml({ label: `${r.icon} ${r.label}`, on: f.rating === r.key, action: "pickPlaceVerdict", data: { field: "rating", key: r.key } }))
    .join("");
  document.getElementById("placeValueChips").innerHTML = TURISM_VALUES
    .map((v) => chipHtml({ label: `${v.icon} ${v.label}`, on: f.value === v.key, action: "pickPlaceVerdict", data: { field: "value", key: v.key } }))
    .join("");
  document.getElementById("placeAgainChips").innerHTML = TURISM_AGAIN
    .map((v) => chipHtml({ label: `${v.icon} ${v.label}`, on: f.again === v.key, action: "pickPlaceVerdict", data: { field: "again", key: v.key } }))
    .join("");
  // Escolher a lista: quando há mais de uma, ou quando veio do Compartilhar do Maps
  const lists = [...turismDb.lists].sort((a, b) => listActivity(b) - listActivity(a));
  const editing = turismFindPlace(document.getElementById("placeId").value);
  const stuck = Boolean(editing && turismFindList(editing.listId)?.share); // lugar de lista junto não muda de lista
  document.getElementById("placeListBox").hidden = stuck || !(lists.length > 1 || f.fromShare || !lists.length);
  document.getElementById("placeListChips").innerHTML = lists.length
    ? lists.map((l) => chipHtml({ label: `${escapeHtml(l.emoji)} ${escapeHtml(l.name)}`, on: f.listId === l.id, action: "pickPlaceList", data: { id: l.id } })).join("")
    : `<span class="tr-hint">Vai entrar numa lista nova: 📍 Quero conhecer</span>`;
  document.getElementById("placeAddressBox").hidden = !document.getElementById("placeAddress").value.trim();
  renderRegionChips();
  // Pino do mapa (só editando)
  const id = document.getElementById("placeId").value;
  const place = id ? turismFindPlace(id) : null;
  const pinBox = document.getElementById("placePinBox");
  pinBox.hidden = !place;
  if (place) {
    document.getElementById("placePinText").textContent = turismHasPin(place) ? "📍 Já tem pino no mapa" : "❔ Ainda sem pino no mapa";
  }
}

// Chips do bairro: os já usados (mesma cidade da lista primeiro), um toque preenche
function renderRegionChips() {
  const f = placesState.placeForm;
  const typed = turismNorm(document.getElementById("placeRegion").value);
  const city = turismNorm(turismFindList(f.listId)?.city);
  const sameCity = turismDb.places.filter((p) => turismNorm(turismFindList(p.listId)?.city) === city);
  const seen = new Set();
  const regions = [...turismRegionCounts(sameCity), ...turismRegionCounts(turismDb.places)]
    .filter((r) => (seen.has(r.norm) ? false : seen.add(r.norm)));
  // Digitando: mostra só os parecidos. Já escolheu um dos chips: mostra todos (pra trocar fácil)
  const shown = typed && !seen.has(typed) ? regions.filter((r) => r.norm.includes(typed)) : regions;
  document.getElementById("placeRegionChips").innerHTML = shown.slice(0, 12)
    .map((r) => chipHtml({ label: `🏘️ ${escapeHtml(r.label)}`, on: r.norm === typed, action: "pickPlaceRegion", data: { label: r.label } }))
    .join("");
}

function pickPlaceRegion(el) {
  const input = document.getElementById("placeRegion");
  input.value = turismNorm(input.value) === turismNorm(el.dataset.label) ? "" : el.dataset.label;
  renderRegionChips();
}

// [{ norm, label, count }] dos bairros usados nesses lugares, mais usados primeiro
function pickKindGroup(el) {
  placesState.placeForm.kindGroup = el.dataset.key;
  renderPlaceForm();
}

function pickPlaceKind(el) {
  const f = placesState.placeForm;
  f.kind = f.kind === el.dataset.key ? null : el.dataset.key;
  if (f.kind) f.kindOpen = false; // escolheu, fecha os quadradinhos
  renderPlaceForm();
}

function toggleKinds() {
  placesState.placeForm.kindOpen = !placesState.placeForm.kindOpen;
  renderPlaceForm();
}

function togglePlaceTag(el) {
  const f = placesState.placeForm;
  const key = el.dataset.key;
  f.tags = f.tags.includes(key) ? f.tags.filter((k) => k !== key) : [...f.tags, key];
  renderPlaceForm();
}

function pickPlaceStatus(el) {
  const f = placesState.placeForm;
  f.status = el.dataset.status;
  renderPlaceForm();
}

function pickPlaceVerdict(el) {
  const f = placesState.placeForm;
  const field = el.dataset.field;
  f[field] = f[field] === el.dataset.key ? null : el.dataset.key;
  renderPlaceForm();
}

function pickPlaceList(el) {
  const f = placesState.placeForm;
  f.listId = el.dataset.id;
  // Lugar novo ainda sem tipo: a lista escolhida sugere
  if (!document.getElementById("placeId").value && !f.kind) {
    const kind = TURISM_EMOJI_KIND[turismFindList(f.listId)?.emoji];
    if (kind) {
      f.kind = kind;
      f.kindGroup = turismKind(kind).group;
    }
  }
  renderPlaceForm();
}

// Campo "cola aqui": a cada mudança tenta tirar nome, endereço e link
function parsePasteField() {
  applyParsed(turismParseShared(document.getElementById("placePaste").value));
}

function applyParsed(parsed) {
  const f = placesState.placeForm;
  const nameEl = document.getElementById("placeName");
  // Não apaga um nome que a pessoa digitou na mão
  if (parsed.name && (!nameEl.value.trim() || nameEl.value.trim() === f.autoName)) {
    nameEl.value = parsed.name;
    f.autoName = parsed.name;
  }
  if (parsed.url) document.getElementById("placeUrl").value = parsed.url;
  if (parsed.address) {
    document.getElementById("placeAddress").value = parsed.address;
    const regionEl = document.getElementById("placeRegion");
    if (!regionEl.value.trim()) regionEl.value = turismRegionFromAddress(parsed.address);
  }
  renderPlaceForm();
  return parsed;
}

/* v1.85: no APK a janela não deixa o site ler a área de transferência; o APK 2.1
 * (ponte 9) lê pelo Android em TOBA_NATIVE.clipboardText(). */
async function readClipboardForPlaces() {
  if (TOBA_NATIVE && typeof TOBA_NATIVE.clipboardText === "function") {
    try {
      const native = String(TOBA_NATIVE.clipboardText() || "");
      if (native.trim()) return native;
    } catch (err) {
      /* cai no do navegador */
    }
  }
  if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error("sem clipboard");
  return navigator.clipboard.readText();
}

async function pasteFromMaps() {
  const area = document.getElementById("placePaste");
  try {
    const text = await readClipboardForPlaces();
    if (!text.trim()) throw new Error("vazio");
    area.value = text;
    const parsed = applyParsed(turismParseShared(text));
    const nameEl = document.getElementById("placeName");
    if (nameEl.value.trim()) {
      tobaToast("🪄 Peguei do Maps!");
    } else if (parsed.url) {
      // "Copiar link" do Maps manda só o link curto: o nome não vem junto
      nameEl.focus();
      tobaToast("🔗 Veio só o link! Digita o nome 👆");
    } else {
      tobaToast("Colei! Confere o nome 👀");
    }
  } catch (err) {
    area.focus();
    // APK antigo (antes do 2.1) não tem a ponte: avisa que o novo cola com 1 toque
    const oldApk = TOBA_NATIVE && typeof TOBA_NATIVE.clipboardText !== "function";
    tobaToast(oldApk ? "Segura o dedo no campo › Colar 👆 (APK 2.1 cola sozinho)" : "Segura o dedo no campo › Colar 👆");
  }
}

async function savePlace() {
  const f = placesState.placeForm;
  const nameEl = document.getElementById("placeName");
  const name = nameEl.value.trim();
  if (!name) {
    const onlyLink = Boolean(document.getElementById("placeUrl").value.trim());
    await showPageMessage(onlyLink
      ? "O \"Copiar link\" do Maps manda só o link, sem o nome. Digita o nome do lugar (ou, da próxima vez, usa Compartilhar › Toba, que vem com nome e endereço)."
      : "Coloca o nome do lugar (ou cola o que o Maps mandou no campo de cima).", { title: "Faltou o nome", icon: "✍️" });
    nameEl.focus();
    return;
  }
  const id = document.getElementById("placeId").value;
  const old = id ? turismFindPlace(id) : null;
  if (id && !old) return;
  let url = document.getElementById("placeUrl").value.trim();
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
  const listId = f.listId && turismFindList(f.listId) ? f.listId : null;

  // Mesmo nome em qualquer lista (só pergunta se é lugar novo, ou se trocou nome/lista)
  const moved = !old || turismNorm(old.name) !== turismNorm(name) || old.listId !== listId;
  const twin = moved ? turismDb.places.find((p) => p.id !== id && turismFindList(p.listId) && turismNorm(p.name) === turismNorm(name)) : null;
  if (twin) {
    const where = twin.listId === listId ? "nessa lista" : `na lista ${turismFindList(twin.listId).name}`;
    const ok = await showPageMessage(`"${twin.name}" já está ${where}${twin.status === "been" ? " (e tu já foi)" : ""}. Salvar outro mesmo assim?`, { title: "Repetido?", icon: "👯", confirm: true, confirmLabel: "Salvar outro", danger: false });
    if (!ok) return;
  }

  const been = f.status === "been";
  const address = document.getElementById("placeAddress").value.trim();
  const typedDay = document.getElementById("placeVisited").value;
  const today = toIsoDate();
  const fields = {
    name,
    url,
    address,
    region: (document.getElementById("placeRegion").value.trim() || turismRegionFromAddress(address)).slice(0, 40),
    note: document.getElementById("placeNote").value.trim(),
    tags: [...TURISM_TAGS.map((t) => t.key).filter((k) => f.tags.includes(k)), ...f.tags.filter((k) => !turismTag(k))], // key desconhecida fica
    kind: f.kind || null,
    status: been ? "been" : "want",
    rating: been ? f.rating : null,
    value: been ? f.value : null,
    again: been ? f.again : null,
    review: been ? document.getElementById("placeReview").value.trim().slice(0, 500) : "",
    visitedAt: been ? (/^\d{4}-\d{2}-\d{2}$/.test(typedDay) && typedDay <= today ? typedDay : old?.visitedAt || today) : null,
  };
  const copy = old ? JSON.parse(JSON.stringify(old)) : null;
  let place = old;
  const ok = turismCommit(() => {
    let home = listId;
    if (!home) {
      const list = { id: turismNewId("l"), name: "Quero conhecer", emoji: "📍", city: TURISM_DEFAULT_CITY, createdAt: Date.now() };
      turismDb.lists.push(list);
      home = list.id;
    }
    if (old) {
      Object.assign(place, fields, { listId: home });
      if (!been) delete place.visits;
      else delete place.hot;
      const coords = turismCoordsFromUrl(place.url);
      // Link ou endereço mudou: o pino antigo pode estar errado, procura de novo. Pino posto na mão fica,
      // a não ser que o link novo traga a coordenada.
      if (copy.url !== place.url && coords) {
        Object.assign(place, coords, { geoMiss: false });
        delete place.pinBy;
      } else if (place.pinBy !== "mao" && (copy.url !== place.url || copy.address !== place.address)) {
        Object.assign(place, { lat: null, lng: null, geoMiss: false });
      } else if (copy.region !== place.region && place.geoMiss) place.geoMiss = false;
    } else {
      place = { id: turismNewId("p"), listId: home, ...fields, lat: null, lng: null, geoMiss: false, addedAt: Date.now() };
      turismDb.places.push(place);
    }
    const coords = turismHasPin(place) ? null : turismCoordsFromUrl(place.url);
    if (coords) Object.assign(place, coords);
  }, {});
  if (!ok) return; // não gravou: a folha fica aberta e nada muda
  closeTobaModal("placeSheet");
  if (placesState.listId && placesState.listId !== place.listId) Object.assign(placesState, { tag: null, kind: null, region: null });
  if (!old || placesState.listId) {
    placesState.listId = place.listId;
    setListUrl(place.listId);
  }
  if (!old) placesState.filter = place.status;
  renderAll();
  if (!old) popPlace(place.id);
  if (copy && copy.status === "been" && !been) offerPlacesUndo(`🎟️ ${place.name} voltou pro Quero ir`, () => putPlaceBack(copy));
  turismPlayerCheck();
  if (!turismHasPin(place)) turismGeocodeOne(place); // procura o pino em segundo plano (places-map.js)
}

// Ingresso novo: sai da "impressora" no lugar dele
function popPlace(id) {
  const row = document.querySelector(`#placesList [data-place="${CSS.escape(id)}"]`);
  if (!row) return;
  row.classList.add("is-new");
  row.scrollIntoView({ block: "nearest" });
}

function editPlace(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p) return;
  closeTobaModal("placeCard");
  openPlaceSheet(p);
}

function deletePlace() {
  const p = turismFindPlace(document.getElementById("placeId").value);
  if (!p) return;
  const home = turismFindList(p.listId);
  if (home?.share && shareOthersBeen(p)) {
    showPageMessage("Alguém da lista já carimbou esse lugar, então ele fica. Assim ninguém perde a visita.", { title: "Esse tem carimbo", icon: "🛂" });
    return;
  }
  if (!turismCommit(() => {
    turismDb.places = turismDb.places.filter((x) => x.id !== p.id);
    if (home?.share) home.gone = [...(home.gone || []).filter((g) => g.id !== p.id), { id: p.id, at: Date.now() }];
  })) return;
  closeTobaModal("placeSheet");
  renderAll();
  offerPlacesUndo(`🗑️ ${p.name} saiu da lista`, () => putPlaceBack(p));
}

// "📍 Ajustar no mapa" da folha do lugar
function pinFromSheet() {
  const p = turismFindPlace(document.getElementById("placeId").value);
  if (!p) return;
  closeTobaModal("placeSheet");
  placesState.mode = "map";
  startPinPlacing(p.id);
}

/* ---------------------------------------------------------------------
 * 📤 Mandar
 * ------------------------------------------------------------------- */
async function shareList() {
  const list = turismFindList(placesState.listId);
  if (!list) return;
  const text = turismListText(list);
  if (navigator.share) {
    try {
      await navigator.share({ title: `${list.emoji} ${list.name}`, text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return; // desistiu de mandar
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Lista copiada! Cola no WhatsApp.");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

/* ---------------------------------------------------------------------
 * 📥 Colar lista que mandaram (formato do 📤 Mandar)
 * ------------------------------------------------------------------- */
function openImport() {
  document.getElementById("importText").value = "";
  openTobaModal("importSheet");
}

function importList() {
  const invite = shareInviteId(document.getElementById("importText").value);
  if (invite) {
    closeTobaModal("importSheet");
    openInvite(invite);
    return;
  }
  const parsed = turismParseListText(document.getElementById("importText").value);
  if (!parsed.places.length) {
    showPageMessage("Não achei nenhum lugar nesse texto. Ele precisa vir do 📤 Mandar do Toba Places (com as linhas 📌 e ✅).", { title: "Hmm 🤔", icon: "📥" });
    return;
  }
  const name = parsed.name || "Lista recebida";
  let list = turismDb.lists.find((l) => turismNorm(l.name) === turismNorm(name) && turismNorm(l.city) === turismNorm(parsed.city));
  const isNew = !list;
  if (!list) list = { id: turismNewId("l"), name, emoji: parsed.emoji, city: parsed.city, createdAt: Date.now() };
  const have = new Set(placesOfList(list.id).map((p) => turismNorm(p.name)));
  const now = Date.now();
  const fresh = parsed.places.filter((p) => !have.has(turismNorm(p.name)) && have.add(turismNorm(p.name))).map((p, i) => ({
    id: turismNewId("p"),
    listId: list.id,
    name: p.name,
    url: p.url,
    address: p.address,
    region: p.region || turismRegionFromAddress(p.address),
    note: p.note,
    tags: p.tags,
    kind: p.kind,
    status: "want", // o "já fui" é de quem mandou; aqui começa tudo pra ir
    rating: null,
    value: null,
    again: null,
    review: "",
    visitedAt: null,
    lat: null,
    lng: null,
    ...turismCoordsFromUrl(p.url),
    geoMiss: false,
    addedAt: now - i, // mantém a ordem de quem mandou
  }));
  if (!turismCommit(() => {
    if (isNew) turismDb.lists.push(list);
    turismDb.places.push(...fresh);
  })) return;
  closeTobaModal("importSheet");
  Object.assign(placesState, { listId: list.id, mode: "list", filter: "want", tag: null, kind: null, region: null });
  setListUrl(list.id);
  renderAll();
  turismPlayerCheck();
  tobaToast(isNew ? `📥 Lista nova com ${fresh.length} ${fresh.length === 1 ? "lugar" : "lugares"}!` : fresh.length ? `📥 +${fresh.length} na ${list.name}` : "Já tinha tudo 😎");
  fresh.forEach((p) => turismGeocodeOne(p)); // antes só procurava o pino quando abria o mapa e tocava em 🔎
}

/* ---------------------------------------------------------------------
 * Ações e abertura da página
 * ------------------------------------------------------------------- */
// Conquistas do Perfil na hora (toba-player.js carregado nesta página desde v1.56)
function turismPlayerCheck() {
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "turism" });
}

function onTurismDataReplaced() {
  renderAll();
}

tobaActions({
  headerAdd,
  quickList,
  setPlaceFilter,
  filterTag,
  filterKind,
  filterRegion,
  openPlaceMaps,
  editCurrentList,
  pickListIdea,
  pickListEmoji,
  cycleListEmoji,
  pickListCity,
  saveList,
  deleteList,
  pickKindGroup,
  pickPlaceKind,
  toggleKinds,
  pickPlaceRegion,
  renderRegionChips,
  togglePlaceTag,
  pickPlaceStatus,
  pickPlaceVerdict,
  pickPlaceList,
  parsePasteField,
  pasteFromMaps,
  savePlace,
  editPlace,
  deletePlace,
  pinFromSheet,
  addReviewChip,
  onReviewInput,
  shareList,
  openImport,
  importList,
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    turismDb = loadTurismDb();
    renderAll();
  }
});

(function initPlaces() {
  const params = new URLSearchParams(window.location.search);
  const listParam = params.get("lista");
  if (listParam && turismFindList(listParam)) placesState.listId = listParam;
  // v1.68: chegou pelo 🧭 Navegar (Toba Racing) -> ?fui=<id> abre o "✅ Fui" desse lugar
  const fuiParam = params.get("fui");
  const fuiPlace = fuiParam ? turismFindPlace(fuiParam) : null;
  if (fuiPlace && turismFindList(fuiPlace.listId)) placesState.listId = String(fuiPlace.listId);
  renderAll();
  // Já deixou usar o GPS antes? Mostra a distância sem perguntar nada
  if (navigator.permissions?.query && turismDb.places.some((p) => turismHasPin(p))) {
    navigator.permissions.query({ name: "geolocation" }).then((st) => {
      if (st.state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => {
        placesState.hint = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (window.scrollY < 40 && !document.querySelector(".toba-modal.active")) renderAll(); // não mexe na tela com a pessoa no meio de algo
      }, () => {}, { maximumAge: 600000, timeout: 8000 });
    }).catch(() => {});
  }
  // v3.17: o Calendar abre a ficha do lugar marcado (?lugar=<id>)
  const cardPlace = turismFindPlace(params.get("lugar"));
  if (cardPlace && !fuiPlace) openPlace({ dataset: { id: cardPlace.id } });
  if (fuiPlace) {
    try {
      history.replaceState(null, "", window.location.pathname + (placesState.listId ? `?lista=${encodeURIComponent(placesState.listId)}` : ""));
    } catch (err) {
      /* segue */
    }
    if (placeVisits(fuiPlace).includes(toIsoDate())) tobaToast("✅ Já tava carimbado hoje");
    else openRate({ dataset: { id: fuiPlace.id } }); // já foi antes = 🔁 De novo
  }
  // Compartilhar do Google Maps direto pro Toba (app instalado pelo Chrome: share_target do manifest;
  // APK 2.1+: o MainActivity recebe o ACTION_SEND e abre esta página com os mesmos ?title=&text=)
  const shared = [params.get("title"), params.get("text"), params.get("url")].filter(Boolean).join("\n");
  // v3.18: convite de lista junto, pelo link ou pelo Compartilhar do WhatsApp
  const invite = shareInviteId(window.location.search) || shareInviteId(shared);
  if (invite) {
    openInvite(invite);
  } else if (shared.trim()) {
    try {
      const url = new URL(window.location.href);
      ["title", "text", "url"].forEach((k) => url.searchParams.delete(k));
      history.replaceState(null, "", url.pathname + url.search);
    } catch (err) {
      /* segue */
    }
    openPlaceSheet(null, turismParseShared(shared));
  }
  shareStart();
})();
