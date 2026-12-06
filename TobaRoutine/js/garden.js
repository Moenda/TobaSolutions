/* =====================================================================
 * Toba Routine · 🌱 Toba Garden (desde v2.45)
 * Tela das plantas: regar hoje, o jardim, a previsão, cadastro em 2 passos
 * (grid da planta estilo compras, depois as infos), 🤚 Conferi (o Garden
 * aprende o ritmo de cada vaso), o nível da planta, 🪦 cemitério verde e
 * 🗑️ apagar (desde v2.46). 📚 Enciclopédia e 🩻 Raio-X 5000 (desde v2.47)
 * moram em garden-book.js (conteúdo) e garden-book-ui.js (tela).
 * - Grava pelo saveRoutineDb() do routine-core (campo garden, formato lá).
 * - Regras puras em garden-metrics.js. Aqui também mora quem busca a
 *   previsão no Open-Meteo e grava o cache toba_garden_weather.
 * ===================================================================== */
const GARDEN_WEATHER_MAX_AGE = 3 * 60 * 60 * 1000; // busca de novo depois de 3 h
const GARDEN_WEATHER_KEEP_DAYS = 45;
const GARDEN_LAST_WATER = [
  { key: "0", label: "Hoje" },
  { key: "1", label: "Ontem" },
  { key: "3", label: "Uns 3 dias" },
  { key: "7", label: "1 semana+" },
  { key: "?", label: "Não lembro" },
];
// 📸 Foto da planta (desde v2.55): chave PRÓPRIA, fora do TOBA_ROUTINE_DB, pra cada 💧 não
// regravar (e subir pra nuvem) as fotos. { version: 1, photos: { <plantId>: { src: "data:image/jpeg...", at } } }
// Foto quadradinha de 320 px em JPEG (~20-30 KB). Vai pra nuvem como banco próprio (📸 em TOBA_CLOUD_KEYS).
const GARDEN_PHOTO_KEY = "TOBA_GARDEN_PHOTOS";
const GARDEN_PHOTO_SIZE = 320;

function gardenPhotoDb() {
  try {
    const db = JSON.parse(localStorage.getItem(GARDEN_PHOTO_KEY) || "null");
    if (db && typeof db === "object" && db.photos && typeof db.photos === "object") return db;
  } catch (e) {
    console.warn("Garden: fotos ilegíveis", e);
  }
  return { version: 1, photos: {} };
}

function gardenPhoto(plant) {
  const p = plant && gardenPhotoDb().photos[plant.id];
  return p && typeof p.src === "string" && p.src.startsWith("data:image/") ? p.src : "";
}

// Grava (src) ou tira (src vazio) a foto. false se o celular encheu.
function gardenSetPhoto(plantId, src) {
  const db = gardenPhotoDb();
  if (src) db.photos[plantId] = { src, at: Date.now() };
  else delete db.photos[plantId];
  try {
    if (Object.keys(db.photos).length) localStorage.setItem(GARDEN_PHOTO_KEY, JSON.stringify(db));
    else localStorage.removeItem(GARDEN_PHOTO_KEY);
    return true;
  } catch (e) {
    console.error(e);
    showPageMessage("Não coube a foto: o armazenamento do navegador encheu. Tira a foto de alguma planta que já foi embora.", { title: "Sem espaço", icon: "📸" });
    return false;
  }
}

// Carinha da planta: a foto se tiver, senão o emoji
function gardenFaceHtml(plant, kind) {
  const src = gardenPhoto(plant);
  return src ? `<img class="gd-face" src="${src}" alt="" />` : escapeHtml(plant.emoji || kind.emoji);
}

// Recorta no meio, quadradinha, e encolhe. O navegador já gira pela orientação da câmera.
function gardenShrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = GARDEN_PHOTO_SIZE;
      canvas.height = GARDEN_PHOTO_SIZE;
      canvas.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, GARDEN_PHOTO_SIZE, GARDEN_PHOTO_SIZE);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("imagem ilegível"));
    };
    img.src = url;
  });
}

async function pickGardenPhoto(el) {
  const file = el.files && el.files[0];
  el.value = "";
  const plant = gardenFind(gardenDetailId);
  if (!file || !plant) return;
  try {
    const src = await gardenShrinkPhoto(file);
    if (!gardenSetPhoto(plant.id, src)) return;
  } catch (e) {
    console.error(e);
    showPageMessage("Essa imagem não abriu. Tenta outra foto 📸", { title: "Ops", icon: "📸" });
    return;
  }
  tobaToast(`📸 Foto da ${gardenPlantName(plant)} guardada`);
  renderGardenDetail();
  renderGarden();
}

async function removeGardenPhoto() {
  const plant = gardenFind(gardenDetailId);
  if (!plant) return;
  const ok = await showPageMessage("A foto sai e volta o emoji. A planta e o histórico ficam.", { title: "Tirar a foto?", icon: "📸", confirm: true, confirmLabel: "Tirar" });
  if (!ok || !gardenSetPhoto(plant.id, "")) return;
  renderGardenDetail();
  renderGarden();
}

const GARDEN_NAME_IDEAS = ["Cloboaçu", "Dona Folhinha", "Plantossauro", "Verdinha", "Sir Raiz", "Clorofila Jr."];
// Grid do + Planta (passo 1), estilo a lista de compras. Kind fora daqui cai em "Outras".
const GARDEN_GROUPS = [
  { title: "🌿 Folhagens", kinds: ["comigo", "aglaonema", "calathea", "peperomia", "singonio", "croton", "pilea", "asplenio", "chifre", "avenca", "lambari", "bambu"] },
  { title: "🌴 Grandonas (vaso no chão)", kinds: ["dracena", "rafia", "areca", "costela", "elastica", "ficus", "benjamina", "pacova"] },
  { title: "🪝 Pendentes", kinds: ["jiboia", "filodendro", "samambaia", "clorofito", "ripsalis", "dinheiro", "colar"] },
  { title: "🌵 Duronas (bebem pouco)", kinds: ["espada", "zamioculca", "suculenta", "cacto", "babosa", "jade"] },
  { title: "🌸 Com flor", kinds: ["liriodapaz", "orquidea", "anturio", "bromelia", "begonia", "hoya", "violeta", "kalanchoe", "batom", "columeia", "lavanda"] },
  { title: "🍅 Horta e temperos", kinds: ["manjericao", "hortela", "alecrim", "pimenta", "salsinha", "cebolinha", "tomate", "morango"] },
];
// Outros nomes que a busca entende
const GARDEN_ALIASES = {
  espada: "sansevieria sao jorge",
  zamioculca: "zz",
  liriodapaz: "lirio spathiphyllum",
  babosa: "aloe vera",
  hortela: "menta",
  manjericao: "basilico",
  calathea: "maranta",
  ficus: "figueira lira",
  costela: "monstera",
  jiboia: "pothos",
  rafia: "palmeira rafia rhapis",
  aglaonema: "cafe de salao",
  bromelia: "guzmania",
  clorofito: "gravatinha aranha chlorophytum",
  filodendro: "philodendron brasil coracao",
  singonio: "syngonium flecha",
  begonia: "maculata asa de anjo",
  dracena: "pau dagua dracaena",
  pacova: "philodendron martianum",
  hoya: "flor de cera",
  lavanda: "alfazema",
  salsinha: "salsa",
  cebolinha: "cebolinha verde",
  tomate: "tomatinho cereja",
  morango: "morangueiro",
  comigo: "dieffenbachia diefembaquia",
  areca: "palmeira areca bambu",
  violeta: "violeta africana saintpaulia",
  kalanchoe: "kalanchoe calanchoe",
  jade: "jade crassula",
  croton: "codiaeum",
  asplenio: "ninho passarinho",
  chifre: "platicerio",
  avenca: "adianto",
  ripsalis: "ripsalis rhipsalis",
  elastica: "ficus elastica borracha",
  dinheiro: "dinheirinho callisia",
  pilea: "pilea panqueca",
  colar: "colar perolas senecio",
  lambari: "tradescantia zebrina trapoeraba",
  batom: "batom aeschynanthus eschinanto",
  columeia: "colmeia peixinho nematanthus",
  bambu: "bambu da sorte felicidade lucky bamboo dracaena sanderiana",
  benjamina: "ficus benjamim beijamina variegado variegata figueira benjamina",
};
// Como ela saiu do jardim (plants[].goneWhy; keys gravadas, nunca renomear)
const GARDEN_GONE = {
  died: { label: "🥀 Morreu", epitaphs: ["Bebeu a última gota com dignidade.", "Agora rega o céu das plantas.", "Nem o 🤚 Conferi salvou.", "Foi de base, mas foi amada.", "Virou adubo de lenda."] },
  gave: { label: "🎁 Doada", epitaphs: ["Foi brilhar em outro vaso.", "Mudou de dono, não de vibe.", "Partiu pra nova aventura (com vaso e tudo)."] },
  other: { label: "🤷 Saiu", epitaphs: ["Saiu pra comprar adubo e nunca voltou.", "Ninguém sabe, ninguém viu.", "Mistério do jardim."] },
};

let gardenPlantKind = "jiboia";
let gardenDetailId = "";
let gardenEditingId = "";
let gardenCheckId = "";
let gardenWeatherBusy = false;

/* ---------------- Dados ---------------- */

function gardenDb() {
  if (!routineDb.garden || typeof routineDb.garden !== "object") routineDb.garden = createEmptyRoutineGarden();
  return routineDb.garden;
}

function gardenFind(id) {
  return gardenDb().plants.find((p) => String(p.id) === String(id)) || null;
}

function gardenNewId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function gardenPlantName(plant) {
  return plant.name || gardenKind(plant).name;
}

function gardenPlace() {
  return gardenDb().place || GARDEN_SP;
}

/* ---------------- Previsão (Open-Meteo, grátis e sem chave) ---------------- */

async function gardenRefreshWeather(force = false) {
  if (gardenWeatherBusy) return;
  const place = gardenPlace();
  const cache = gardenReadWeather();
  const samePlace = cache && Math.abs(Number(cache.lat) - place.lat) < 0.05 && Math.abs(Number(cache.lng) - place.lng) < 0.05;
  if (!force && samePlace && Date.now() - Number(cache.at || 0) < GARDEN_WEATHER_MAX_AGE) return;
  gardenWeatherBusy = true;
  try {
    const url = "https://api.open-meteo.com/v1/forecast"
      + `?latitude=${place.lat.toFixed(3)}&longitude=${place.lng.toFixed(3)}`
      + "&daily=et0_fao_evapotranspiration,precipitation_sum,temperature_2m_max,weather_code,precipitation_probability_max"
      + "&past_days=14&forecast_days=7&timezone=auto";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const d = data && data.daily;
    if (!d || !Array.isArray(d.time)) throw new Error("Resposta sem previsão");
    // Junta com o que já tinha (mesmo lugar): guarda o passado pra conta da caixinha
    const days = samePlace && cache.days ? { ...cache.days } : {};
    d.time.forEach((date, i) => {
      const et0 = Number(d.et0_fao_evapotranspiration?.[i]);
      if (!gardenIsIso(date) || !Number.isFinite(et0)) return;
      days[date] = [
        Math.round(et0 * 100) / 100,
        Math.round((Number(d.precipitation_sum?.[i]) || 0) * 10) / 10,
        Math.round(Number(d.temperature_2m_max?.[i])),
        Number(d.weather_code?.[i]),
        Number(d.precipitation_probability_max?.[i]),
      ];
    });
    const oldest = tobaAddDays(toIsoDate(), -GARDEN_WEATHER_KEEP_DAYS);
    Object.keys(days).forEach((date) => {
      if (date < oldest) delete days[date];
    });
    try {
      localStorage.setItem(GARDEN_WEATHER_KEY, JSON.stringify({ at: Date.now(), lat: place.lat, lng: place.lng, days }));
    } catch (err) {
      console.warn("Cache da previsão não coube:", err);
    }
    renderGarden();
    syncRoutineAlerts(isRoutineDbLoaded ? routineDb : null);
  } catch (err) {
    console.warn("Previsão do Garden não veio:", err);
    if (force) tobaToast("Sem previsão agora 🌫️ (uso a média do mês)");
  } finally {
    gardenWeatherBusy = false;
  }
}

/* ---------------- Tela ---------------- */

function gardenDayLabel(date, today) {
  if (date === today) return "hoje";
  if (date === tobaAddDays(today, 1)) return "amanhã";
  const diff = Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
  if (diff > 1 && diff < 7) return TOBA_WEEK_DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7][1].toLowerCase();
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function gardenNextText(status, today) {
  if (status.state === "rain") return `🌧️ Segura: chuva de ${status.rainMm} mm`;
  if (status.state === "water") return status.late ? `💧 Seca há ${status.late} dia${status.late > 1 ? "s" : ""}` : "💧 Regar hoje";
  if (status.state === "check") return "🤚 Confere a terra";
  if (status.daysLeft >= 60) return "💤 Sem rega à vista";
  return `Rega ${gardenDayLabel(status.due, today)}${status.daysLeft > 1 ? ` · ${status.daysLeft} dias` : ""}`;
}

function gardenGauge(fill) {
  const tone = fill <= 10 ? "is-dry" : fill <= 35 ? "is-low" : "";
  return `<span class="gd-gauge ${tone}" aria-label="Água no vaso: ${Math.round(fill)}%"><span style="width:${Math.max(4, Math.round(fill))}%"></span></span>`;
}

function gardenPlantCard(plant, status, care, today, showRoom = true) {
  const kind = gardenKind(plant);
  const showWater = status.state === "water" || status.state === "rain" || status.state === "soon" || status.state === "check";
  return `<div class="card gd-plant is-${status.state}" role="button" tabindex="0" data-click="openGardenDetail" data-id="${escapeHtml(plant.id)}">
    <span class="gd-plant-emoji">${gardenFaceHtml(plant, kind)}<small title="${escapeHtml(care.level.name)}">${care.level.emoji}</small></span>
    <span class="gd-plant-body">
      <strong>${escapeHtml(gardenPlantName(plant))}</strong>
      <span class="gd-plant-meta">${gardenPlantFitWarn(plant) ? "🙅 " : ""}${gardenFeedStatus(plant, routineDb, today).state === "hungry" ? "🍽️ " : ""}${showRoom && gardenRoom(plant) ? `${gardenRoom(plant).emoji} ` : ""}${plant.name ? `${escapeHtml(kind.name)} · ` : ""}${escapeHtml(care.level.name)}</span>
      ${gardenGauge(status.fill)}
      <span class="gd-plant-next">${gardenNextText(status, today)}</span>
    </span>
    <span class="gd-plant-actions">
      ${showWater ? `<button type="button" class="gd-act is-water" data-click="waterGardenPlant" data-id="${escapeHtml(plant.id)}" aria-label="Reguei ${escapeHtml(gardenPlantName(plant))}">💧</button>` : ""}
      <button type="button" class="gd-act" data-click="openGardenCheck" data-id="${escapeHtml(plant.id)}" aria-label="Conferi a terra">🤚</button>
    </span>
  </div>`;
}

function renderGardenHero(summary, weather, today) {
  const t = gardenDayWeather(weather, today);
  const place = gardenPlace();
  const waterN = summary.water.length;
  const headline = !summary.total
    ? "Bora começar o jardim? 🌱"
    : waterN
      ? `💧 ${waterN} pra regar hoje`
      : summary.rain.length
        ? "🌧️ A chuva rega por você hoje"
        : "😎 Tudo molhadinho hoje";
  const sub = !summary.total
    ? "Cadastra a primeira planta no + Planta."
    : summary.soon.length
      ? `Amanhã: ${summary.soon.length} planta${summary.soon.length > 1 ? "s" : ""}.`
      : `${summary.total} planta${summary.total > 1 ? "s" : ""} no jardim.`;
  const weatherLine = t.real
    ? `${gardenWeatherEmoji(t.code)} ${Number.isFinite(t.tmax) ? `${t.tmax}°` : ""}${t.rain >= 1 ? ` · 🌧️ ${t.rain} mm` : ""}`
    : "🌫️ sem previsão";
  document.getElementById("gdHero").innerHTML = `
    <div class="gd-hero-top">
      <span class="gd-hero-big">🌱</span>
      <span class="gd-hero-text">
        <strong>${headline}</strong>
        <span>${sub}</span>
      </span>
      <button type="button" class="toba-icon-btn" data-click="openGardenHelp" aria-label="Como funciona">❔</button>
    </div>
    <button type="button" class="gd-weather" data-click="openGardenPlace" aria-label="Lugar da previsão">
      <span>📍 ${escapeHtml(place.name || "Aqui")}</span><strong>${weatherLine}</strong>
    </button>
    <div class="gd-forecast">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const date = tobaAddDays(today, i);
      const w = gardenDayWeather(weather, date);
      const label = i === 0 ? "Hoje" : TOBA_WEEK_DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7][1];
      return `<span class="gd-fday${w.rain >= 4 ? " is-rain" : ""}"><small>${label}</small><b>${w.real ? gardenWeatherEmoji(w.code) : "·"}</b><small>${w.real && Number.isFinite(w.tmax) ? `${w.tmax}°` : "--"}</small><small class="gd-mm">${w.real && w.rain >= 1 ? `${Math.round(w.rain)}mm` : ""}</small></span>`;
    }).join("")}</div>
    <div class="gd-hero-tools">
      <button type="button" class="gd-tool" data-click="openGardenBook"><b>📚</b><span>Enciclopédia</span></button>
      ${summary.total ? `<button type="button" class="gd-tool is-feed" data-click="openGardenFeed"><b>🧪</b><span>Adubei</span></button>` : ""}
    </div>`;
}

// 🌿 Teu jardim por canto da casa (v2.55): cômodos na ordem do cadastro, "dentro" sem cômodo, varanda, ar livre
function gardenSpotGroups(items) {
  const order = [
    ...Object.entries(GARDEN_ROOMS).map(([key, r]) => ({ key: `in-${key}`, title: `${r.emoji} ${r.label}` })),
    { key: "in-", title: GARDEN_SPOTS.in.label },
    { key: "porch", title: GARDEN_SPOTS.porch.label },
    { key: "out", title: GARDEN_SPOTS.out.label },
  ];
  const keyOf = (p) => (p.spot === "in" ? `in-${gardenRoom(p) ? p.room : ""}` : GARDEN_SPOTS[p.spot] ? p.spot : "in-");
  return order.map((o) => ({ ...o, items: items.filter((x) => keyOf(x.plant) === o.key) })).filter((o) => o.items.length);
}

function renderGarden() {
  const today = toIsoDate();
  const weather = gardenReadWeather();
  const summary = gardenSummary(routineDb, today);
  renderGardenHero(summary, weather, today);
  const items = summary.list.map((x) => ({ ...x, care: gardenPlantCare(x.plant, routineDb, weather) }));
  const order = { water: 0, rain: 1, check: 2, soon: 3, ok: 4 };
  items.sort((a, b) => (order[a.status.state] - order[b.status.state]) || (a.status.daysLeft - b.status.daysLeft) || gardenPlantName(a.plant).localeCompare(gardenPlantName(b.plant)));
  const now = items.filter((x) => x.status.state === "water" || x.status.state === "rain");
  const rest = items.filter((x) => !now.includes(x));
  document.getElementById("gdToday").innerHTML = now.length
    ? `<div class="section-title">💧 Regar hoje</div>${now.map((x) => gardenPlantCard(x.plant, x.status, x.care, today)).join("")}`
    : "";
  document.getElementById("gdList").innerHTML = items.length
    ? gardenSpotGroups(rest).map((grp) => `<div class="section-title gd-spot-title">${grp.title}<small>${grp.items.length}</small></div>${grp.items.map((x) => gardenPlantCard(x.plant, x.status, x.care, today, false)).join("")}`).join("")
    : `<div class="card">${tobaEmpty("🪴", "Nenhuma planta ainda", "Toca em + Planta: espécie, vaso e lugar em poucos toques.")}</div>`;
  const gone = gardenDb().plants.filter((p) => p.archivedAt).length;
  document.getElementById("gdGone").innerHTML = gone
    ? `<button type="button" class="gd-gone" data-click="openGardenGrave">🪦 Cemitério verde · ${gone} planta${gone > 1 ? "s" : ""} <span class="toba-hub-chevron">›</span></button>`
    : "";
  if (document.getElementById("gardenGrave").classList.contains("active")) renderGardenGrave();
}

/* ---------------- Ações rápidas ---------------- */

function waterGardenPlant(el, event) {
  if (event) event.stopPropagation();
  const plant = gardenFind(el.dataset.id);
  if (!plant || !isRoutineDbLoaded) return saveRoutineDb();
  const today = toIsoDate();
  const g = gardenDb();
  if (g.log.some((e) => e.plantId === plant.id && e.date === today && e.kind === "water")) {
    tobaToast("Já regou hoje 💧 Não afoga a coitada");
    return;
  }
  const before = gardenPlantCare(plant, routineDb).points;
  g.log.push({ id: gardenNewId("w"), plantId: plant.id, date: today, at: Date.now(), kind: "water" });
  if (!saveRoutineDb({ silent: true })) {
    g.log.pop();
    return;
  }
  const after = gardenPlantCare(plant, routineDb);
  const gained = after.points - before;
  const lines = gained >= 10 ? "Na hora certa! 🎯" : gained <= 1 ? "Tava molhada ainda... 🤔" : gained <= 4 ? "Atrasou, mas salvou 😅" : "Boa! 🌿";
  tobaToast(`💧 ${gardenPlantName(plant)} regada · ${lines} +${gained} 🌱`);
  renderGarden();
  if (gardenDetailId === plant.id && document.getElementById("gardenDetail").classList.contains("active")) renderGardenDetail();
}

function openGardenCheck(el, event) {
  if (event) event.stopPropagation();
  const plant = gardenFind(el.dataset.id);
  if (!plant) return;
  gardenCheckId = plant.id;
  document.getElementById("gardenCheckTitle").textContent = `🤚 ${gardenPlantName(plant)}`;
  openTobaModal("gardenCheck");
}

// Conferiu a terra: "úmida" ou "seca". Ajusta o ritmo (learn) quando o cálculo errou.
function gardenCheckAnswer(el) {
  const plant = gardenFind(gardenCheckId);
  if (!plant) return closeTobaModal("gardenCheck");
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const kind = el.dataset.kind; // "wet" | "dry"
  const status = gardenPlantStatus(plant, routineDb);
  const oldLearn = plant.learn;
  // Achava que tava seca e tava úmida: essa planta bebe menos que o chute (e vice-versa)
  if (!status.guess) {
    if (kind === "wet" && status.fill <= 25) plant.learn = Math.max(0.5, Math.round(plant.learn * 0.88 * 100) / 100);
    if (kind === "dry" && status.fill >= 45) plant.learn = Math.min(2, Math.round(plant.learn * 1.14 * 100) / 100);
  }
  const g = gardenDb();
  g.log.push({ id: gardenNewId("w"), plantId: plant.id, date: toIsoDate(), at: Date.now(), kind });
  if (!saveRoutineDb({ silent: true })) {
    g.log.pop();
    plant.learn = oldLearn;
    return;
  }
  closeTobaModal("gardenCheck");
  const learned = plant.learn !== oldLearn ? " Anotei o ritmo dela 🧠" : "";
  tobaToast(kind === "wet" ? `💦 Úmida: segura a rega.${learned}` : `🏜️ Seca: rega hoje!${learned}`);
  renderGarden();
  if (gardenDetailId === plant.id && document.getElementById("gardenDetail").classList.contains("active")) renderGardenDetail();
}

/* ---------------- Detalhe da planta ---------------- */

function openGardenDetail(el) {
  gardenDetailId = el.dataset.id;
  renderGardenDetail();
  openTobaModal("gardenDetail");
}

function renderGardenDetail() {
  const plant = gardenFind(gardenDetailId);
  if (!plant) return closeTobaModal("gardenDetail");
  const today = toIsoDate();
  const kind = gardenKind(plant);
  const status = gardenPlantStatus(plant, routineDb, today);
  const care = gardenPlantCare(plant, routineDb);
  const pct = care.next ? Math.round(((care.points - care.level.min) / (care.next.min - care.level.min)) * 100) : 100;
  const days = Math.max(0, Math.round((new Date(`${today}T12:00:00`) - new Date(`${plant.createdAt}T12:00:00`)) / 86400000));
  const warn = [];
  const fitWarn = gardenPlantFitWarn(plant);
  if (fitWarn) warn.push(`🙅 <b>Lugar errado:</b> ${escapeHtml(fitWarn.text)} ${escapeHtml(fitWarn.better)}`);
  if (plant.hole === false && plant.drain) warn.push("🪨 <b>Sem furo, com drenagem:</b> a argila segura o excesso no fundo, mas a água não sai. Rega sem exagero, nunca até escorrer.");
  else if (plant.hole === false) warn.push("🚫 <b>Vaso sem furo:</b> rega pouquinho, a água não tem por onde sair.");
  if (gardenRoom(plant) && gardenRoom(plant).humid === "humid") warn.push("🛁 <b>Banheiro:</b> o ar úmido segura a terra molhada por mais tempo. Já contei na rega.");
  if (status.hot && plant.spot !== "in") warn.push("🔥 <b>Calorão chegando:</b> confere a terra no fim da tarde.");
  if (status.state === "rain") warn.push(`🌧️ <b>Chuva vindo:</b> ${status.rainMm} mm entre hoje e amanhã, deixa ela regar.`);
  if (plant.learn !== 1) warn.push(`🧠 <b>Ritmo aprendido:</b> ela bebe ${plant.learn > 1 ? "mais" : "menos"} que o normal da espécie (${Math.round(plant.learn * 100)}%).`);
  const feed = gardenFeedStatus(plant, routineDb, today);
  const book = gardenBookOf(plant.kind);
  const feedType = feed.last ? GARDEN_FEED_TYPES[feed.last.type] || GARDEN_FEED_TYPES.outro : null;
  const feedLine = feed.state === "never"
    ? `Ainda não adubou aqui. Ela come a cada ~${feed.every} dias.`
    : feed.state === "hungry"
      ? `🍽️ <b>Com fome:</b> último ${feedType.emoji} ${escapeHtml(feedType.label)} faz ${feed.days} dias (ela come a cada ~${feed.every}).`
      : `Último: ${feedType.emoji} ${escapeHtml(feedType.label)} ${feed.days ? `há ${feed.days} dia${feed.days > 1 ? "s" : ""}` : "hoje"}. Próximo em ~${feed.left} dia${feed.left === 1 ? "" : "s"}.`;
  const feeds = gardenDb().feeds.filter((f) => f.plantId === plant.id).map((f) => ({ ...f, kind: "feed" }));
  const log = [...gardenDb().log.filter((e) => e.plantId === plant.id), ...feeds].sort((a, b) => b.at - a.at).slice(0, 8);
  const logIcon = { water: "💧 Regou", wet: "💦 Conferiu: úmida", dry: "🏜️ Conferiu: seca" };
  const logLabel = (e) => (e.kind === "feed" ? `${(GARDEN_FEED_TYPES[e.type] || GARDEN_FEED_TYPES.outro).emoji} Adubo: ${escapeHtml((GARDEN_FEED_TYPES[e.type] || GARDEN_FEED_TYPES.outro).label)}` : logIcon[e.kind] || "💧");
  document.getElementById("gardenDetailTitle").textContent = `${plant.emoji || kind.emoji} ${gardenPlantName(plant)}`;
  const photo = gardenPhoto(plant);
  // v2.56: 📷 Câmera (capture abre a câmera direto; no APK precisa do 4.1+) e 🖼️ Galeria
  const camInput = '<input type="file" accept="image/*" capture="environment" data-change="pickGardenPhoto" hidden />';
  const galInput = '<input type="file" accept="image/*" data-change="pickGardenPhoto" hidden />';
  document.getElementById("gardenDetailBody").innerHTML = `
    ${photo
      ? `<div class="gd-photo"><img src="${photo}" alt="Foto da ${escapeHtml(gardenPlantName(plant))}" /><span class="gd-photo-tools"><label class="chip-btn">📷${camInput}</label><label class="chip-btn">🖼️${galInput}</label><button type="button" class="chip-btn" data-click="removeGardenPhoto">🗑️</button></span></div>`
      : `<div class="gd-photo-add"><span class="gd-photo-add-text"><b>📸 Foto da planta</b><span>Ela aparece no lugar do emoji no jardim.</span></span><span class="gd-photo-add-btns"><label class="chip-btn">📷 Câmera${camInput}</label><label class="chip-btn">🖼️ Galeria${galInput}</label></span></div>`}
    <div class="gd-level">
      <span class="gd-level-badge">${care.level.emoji}</span>
      <span class="gd-level-text">
        <strong>${escapeHtml(care.level.name)}</strong>
        <span>${care.points} pontos de cuidado${care.next ? ` · faltam ${care.next.min - care.points} pra ${care.next.emoji} ${care.next.name}` : " · nível máximo 👑"}</span>
        <span class="gd-gauge is-xp"><span style="width:${Math.max(4, pct)}%"></span></span>
      </span>
    </div>
    <div class="toba-stats is-3">
      <div class="toba-stat"><span class="toba-stat-label">Água</span><span class="toba-stat-value">${Math.round(status.fill)}%</span></div>
      <div class="toba-stat"><span class="toba-stat-label">Regar</span><span class="toba-stat-value">${status.daysLeft <= 0 ? "Hoje" : status.daysLeft >= 60 ? "—" : gardenDayLabel(status.due, today)}</span></div>
      <div class="toba-stat"><span class="toba-stat-label">No jardim</span><span class="toba-stat-value">${days} d</span></div>
    </div>
    ${warn.length ? `<div class="gd-warn">${warn.map((w) => `<p>${w}</p>`).join("")}</div>` : ""}
    <div class="gd-care gd-care-mini">
      ${gardenKindPhotoHtml(plant.kind, "gd-care-photo")}
      <span class="gd-care-text">
        <p><b>💧 Rega:</b> ${escapeHtml(kind.water)}</p>
        <p><b>☀️ Luz:</b> ${escapeHtml(kind.light)}</p>
      </span>
    </div>
    <div class="gd-care">
      <p><b>💡 Dica:</b> ${escapeHtml(kind.tip)}</p>
      <p><b>🤡 Cloba:</b> ${escapeHtml(kind.joke)}</p>
    </div>
    <div class="gd-feed${feed.state === "hungry" ? " is-hungry" : ""}">
      <p><b>🧪 Adubo:</b> ${feedLine}</p>
      ${book && book.care.feed ? `<p class="gd-feed-tip">${escapeHtml(book.care.feed)}</p>` : ""}
      <button type="button" class="chip-btn" data-click="openGardenFeed" data-id="${escapeHtml(plant.id)}">🧪 Adubei</button>
    </div>
    <div class="gd-book-links">
      <button type="button" class="chip-btn" data-click="openGardenBook" data-kind="${escapeHtml(plant.kind)}">📚 Ficha completa</button>
      <button type="button" class="chip-btn" data-click="openGardenXray" data-id="${escapeHtml(plant.id)}">🩻 Tá estranha?</button>
    </div>
    <div class="gd-setup">${[
      kind.name,
      `Vaso ${GARDEN_POTS[plant.pot].label.toLowerCase()}`,
      GARDEN_MATERIALS[plant.material].label,
      plant.hole === false ? (plant.drain ? "Sem furo + drenagem" : "Sem furo") : "Com furo",
      GARDEN_SPOTS[plant.spot].label,
      ...(gardenRoom(plant) ? [`${gardenRoom(plant).emoji} ${gardenRoom(plant).label}`] : []),
      GARDEN_LIGHTS[plant.light].label,
    ].map((t) => `<span>${escapeHtml(t)}</span>`).join("")}</div>
    ${plant.note ? `<p class="gd-note">📝 ${escapeHtml(plant.note)}</p>` : ""}
    <div class="section-title">📜 Últimas</div>
    ${log.length ? `<div class="gd-log">${log.map((e) => `<div class="gd-log-row"><span>${logLabel(e)}${e.first ? " (chute)" : ""}</span><span>${isoToBrDate(e.date).slice(0, 5)}</span><button type="button" class="gd-log-del" data-click="deleteGardenLog" data-id="${escapeHtml(e.id)}" aria-label="Apagar esse registro">🗑️</button></div>`).join("")}</div>` : `<p class="gd-note">Nada ainda. O 💧, o 🤚 e o 🧪 aparecem aqui.</p>`}`;
  document.getElementById("gardenDetailWater").dataset.id = plant.id;
  document.getElementById("gardenDetailCheck").dataset.id = plant.id;
}

async function deleteGardenLog(el) {
  const g = gardenDb();
  const entry = g.log.find((e) => e.id === el.dataset.id);
  const feed = entry ? null : g.feeds.find((f) => f.id === el.dataset.id);
  if (!entry && !feed) return;
  const ok = await showPageMessage(feed ? "Apaga esse adubo?" : "Apaga esse registro? A conta da rega e os pontos recalculam.", { title: "Apagar registro?", icon: "🗑️", confirm: true, confirmLabel: "Apagar" });
  if (!ok) return;
  if (feed) g.feeds = g.feeds.filter((f) => f !== feed);
  else g.log = g.log.filter((e) => e !== entry);
  saveRoutineDb();
  renderGarden();
  renderGardenDetail();
}

function editGardenPlant() {
  closeTobaModal("gardenDetail");
  openGardenSheet(gardenFind(gardenDetailId));
}

// 🪦 Tirar do jardim: pergunta como ela saiu (morreu, doou...) e manda pro cemitério
function archiveGardenPlant() {
  const plant = gardenFind(gardenDetailId);
  if (!plant) return;
  document.getElementById("gardenByeTitle").textContent = `🪦 Tirar ${gardenPlantName(plant)}`;
  openTobaModal("gardenBye");
}

function byeGardenPlant(el) {
  const plant = gardenFind(gardenDetailId);
  if (!plant) return closeTobaModal("gardenBye");
  if (!isRoutineDbLoaded) return saveRoutineDb();
  plant.archivedAt = toIsoDate();
  plant.goneWhy = GARDEN_GONE[el.dataset.why] ? el.dataset.why : "other";
  if (!saveRoutineDb()) {
    delete plant.archivedAt;
    delete plant.goneWhy;
    return;
  }
  closeTobaModal("gardenBye");
  closeTobaModal("gardenDetail");
  tobaToast(plant.goneWhy === "died" ? `🥀 Descanse em paz, ${gardenPlantName(plant)}` : `🪦 ${gardenPlantName(plant)} foi pro cemitério verde`);
  renderGarden();
}

// 🗑️ Apagar de vez: planta + todo o histórico dela (do detalhe, do 🪦 ou do cemitério)
async function deleteGardenPlant(el) {
  const plant = gardenFind((el && el.dataset.id) || gardenDetailId);
  if (!plant) return;
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const g = gardenDb();
  const n = g.log.filter((e) => e.plantId === plant.id && !e.first).length;
  const ok = await showPageMessage(
    `${gardenPlantName(plant)} some de vez${n ? `, junto com ${n} registro${n > 1 ? "s" : ""} de rega` : ""} (e os adubos dela). Não tem volta.`,
    { title: "Apagar a planta?", icon: "🗑️", confirm: true, confirmLabel: "Apagar" },
  );
  if (!ok) return;
  const oldPlants = g.plants;
  const oldLog = g.log;
  const oldFeeds = g.feeds;
  g.plants = g.plants.filter((p) => p !== plant);
  g.log = g.log.filter((e) => e.plantId !== plant.id);
  g.feeds = g.feeds.filter((f) => f.plantId !== plant.id);
  if (!saveRoutineDb()) {
    g.plants = oldPlants;
    g.log = oldLog;
    g.feeds = oldFeeds;
    return;
  }
  gardenSetPhoto(plant.id, ""); // 📸 a foto vai junto
  closeTobaModal("gardenBye");
  closeTobaModal("gardenDetail");
  tobaToast(`🗑️ ${gardenPlantName(plant)} apagada`);
  renderGarden();
}

/* ---------------- 🧪 Adubei (desde v2.51): uma ou várias de uma vez ---------------- */

let gardenFeedSel = new Set();
let gardenFeedType = "chorume";

function openGardenFeed(el) {
  if (el && el.dataset && el.dataset.id) gardenFeedSel = new Set([el.dataset.id]);
  else gardenFeedSel = new Set();
  const last = [...gardenDb().feeds].sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  gardenFeedType = last && GARDEN_FEED_TYPES[last.type] ? last.type : "chorume";
  document.getElementById("gardenFeedWater").checked = GARDEN_FEED_TYPES[gardenFeedType].water;
  renderGardenFeed();
  openTobaModal("gardenFeed");
}

function renderGardenFeed() {
  const plants = gardenActivePlants(routineDb);
  const today = toIsoDate();
  document.getElementById("gardenFeedPlants").innerHTML = plants.map((p) => {
    const st = gardenFeedStatus(p, routineDb, today);
    const tag = st.state === "never" ? "nunca" : st.state === "hungry" ? `🍽️ ${st.days} d` : st.days ? `${st.days} d` : "hoje";
    return `<button type="button" class="gd-feed-plant${gardenFeedSel.has(p.id) ? " is-on" : ""}" data-click="toggleGardenFeedPlant" data-id="${escapeHtml(p.id)}"><span class="gd-feed-face">${gardenFaceHtml(p, gardenKind(p))}</span> ${escapeHtml(gardenPlantName(p))}<small>${tag}</small></button>`;
  }).join("");
  document.getElementById("gardenFeedAllBtn").textContent = gardenFeedSel.size === plants.length ? "Nenhuma" : "Todas";
  document.getElementById("gardenFeedTypes").innerHTML = Object.entries(GARDEN_FEED_TYPES).map(([k, t]) => `<button type="button" class="gd-guide-opt${k === gardenFeedType ? " is-on" : ""}" data-click="pickGardenFeedType" data-type="${k}"><b>${t.emoji}</b><span>${escapeHtml(t.label)}</span><small>${escapeHtml(t.hint)}</small></button>`).join("");
  document.getElementById("gardenFeedTip").innerHTML = `💡 ${escapeHtml(GARDEN_FEED_TYPES[gardenFeedType].tip)}`;
  const n = gardenFeedSel.size;
  const btn = document.getElementById("gardenFeedSave");
  btn.disabled = !n;
  btn.textContent = n ? `🧪 Adubei ${n} planta${n > 1 ? "s" : ""}` : "🧪 Escolhe as plantas";
}

function toggleGardenFeedPlant(el) {
  const id = el.dataset.id;
  if (gardenFeedSel.has(id)) gardenFeedSel.delete(id);
  else gardenFeedSel.add(id);
  renderGardenFeed();
}

function gardenFeedAll() {
  const plants = gardenActivePlants(routineDb);
  gardenFeedSel = gardenFeedSel.size === plants.length ? new Set() : new Set(plants.map((p) => p.id));
  renderGardenFeed();
}

function pickGardenFeedType(el) {
  if (!GARDEN_FEED_TYPES[el.dataset.type]) return;
  gardenFeedType = el.dataset.type;
  document.getElementById("gardenFeedWater").checked = GARDEN_FEED_TYPES[gardenFeedType].water;
  renderGardenFeed();
}

function saveGardenFeed() {
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const g = gardenDb();
  const today = toIsoDate();
  const withWater = document.getElementById("gardenFeedWater").checked;
  const plants = gardenActivePlants(routineDb).filter((p) => gardenFeedSel.has(p.id));
  if (!plants.length) return;
  const oldFeeds = g.feeds.slice();
  const oldLog = g.log.slice();
  let watered = 0;
  plants.forEach((p, i) => {
    const at = Date.now() + i;
    if (!g.feeds.some((f) => f.plantId === p.id && f.date === today && f.type === gardenFeedType)) {
      g.feeds.push({ id: gardenNewId("f"), plantId: p.id, date: today, at, type: gardenFeedType });
    }
    if (withWater && !g.log.some((e) => e.plantId === p.id && e.date === today && e.kind === "water")) {
      g.log.push({ id: gardenNewId("w"), plantId: p.id, date: today, at, kind: "water" });
      watered += 1;
    }
  });
  if (!saveRoutineDb({ silent: true })) {
    g.feeds = oldFeeds;
    g.log = oldLog;
    return;
  }
  closeTobaModal("gardenFeed");
  const t = GARDEN_FEED_TYPES[gardenFeedType];
  tobaToast(`${t.emoji} ${plants.length} planta${plants.length > 1 ? "s" : ""} adubada${plants.length > 1 ? "s" : ""}${watered ? ` e ${watered} regada${watered > 1 ? "s" : ""} 💧` : ""}. Rango servido 🍽️`);
  renderGarden();
  if (gardenDetailId && document.getElementById("gardenDetail").classList.contains("active")) renderGardenDetail();
}

/* ---------------- 🪦 Cemitério verde ---------------- */

function gardenDaysBetween(from, to) {
  if (!gardenIsIso(from) || !gardenIsIso(to)) return 0;
  return Math.max(0, Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000));
}

// Sempre a mesma frase pra mesma planta
function gardenEpitaph(plant) {
  const list = (GARDEN_GONE[plant.goneWhy] || GARDEN_GONE.other).epitaphs;
  const hash = String(plant.id).split("").reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return list[hash % list.length];
}

function openGardenGrave() {
  renderGardenGrave();
  openTobaModal("gardenGrave");
}

function renderGardenGrave() {
  const g = gardenDb();
  const gone = g.plants.filter((p) => p.archivedAt).sort((a, b) => String(b.archivedAt).localeCompare(String(a.archivedAt)));
  document.getElementById("gardenGraveTitle").textContent = gone.length ? `🪦 Cemitério verde · ${gone.length}` : "🪦 Cemitério verde";
  document.getElementById("gardenGraveBody").innerHTML = gone.length
    ? `${gone.map((p) => {
      const kind = gardenKind(p);
      const care = gardenPlantCare(p, routineDb);
      const waters = g.log.filter((e) => e.plantId === p.id && e.kind === "water" && !e.first).length;
      const days = gardenDaysBetween(p.createdAt, p.archivedAt);
      const why = GARDEN_GONE[p.goneWhy] || GARDEN_GONE.other;
      return `<div class="gd-grave">
        <span class="gd-grave-stone">🪦<small>${escapeHtml(p.emoji || kind.emoji)}</small></span>
        <span class="gd-grave-body">
          <strong>${escapeHtml(gardenPlantName(p))}</strong>
          <span class="gd-plant-meta">${p.name ? `${escapeHtml(kind.name)} · ` : ""}${why.label} em ${isoToBrDate(p.archivedAt).slice(0, 5)}</span>
          <span class="gd-plant-meta">${care.level.emoji} ${escapeHtml(care.level.name)} · ${days} d no jardim · ${waters} rega${waters === 1 ? "" : "s"}</span>
          <em class="gd-epitaph">“${escapeHtml(gardenEpitaph(p))}”</em>
          <span class="gd-grave-actions">
            <button type="button" class="chip-btn" data-click="reviveGardenPlant" data-id="${escapeHtml(p.id)}">🌱 Voltar pro jardim</button>
            <button type="button" class="chip-btn" data-click="deleteGardenPlant" data-id="${escapeHtml(p.id)}">🗑️ Apagar</button>
          </span>
        </span>
      </div>`;
    }).join("")}<p class="rt-help">O histórico de quem tá aqui fica guardado. 🗑️ Apagar some com tudo.</p>`
    : `<div class="card">${tobaEmpty("🪦", "Cemitério vazio", "Nenhuma planta saiu do jardim. Segue assim 🌿")}</div>`;
}

function reviveGardenPlant(el) {
  const plant = gardenFind(el.dataset.id);
  if (!plant) return;
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const old = { archivedAt: plant.archivedAt, goneWhy: plant.goneWhy };
  delete plant.archivedAt;
  delete plant.goneWhy;
  if (!saveRoutineDb()) {
    Object.assign(plant, old);
    return;
  }
  tobaToast(`🌱 ${gardenPlantName(plant)} voltou pro jardim! Confere a terra 🤚`);
  renderGarden();
}

// ⚙️ › 🧹 Zerar o jardim (fim dos testes): apaga plantas e regas, guarda lugar e aviso
async function resetGardenTest() {
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const g = gardenDb();
  if (!g.plants.length) {
    tobaToast("🧹 O jardim já tá zerado");
    return;
  }
  const n = g.plants.length;
  const ok = await showPageMessage(
    `Apaga ${n} planta${n > 1 ? "s" : ""} (cemitério junto), todas as regas, os adubos e as 📸 fotos. O 📍 lugar e o 🔔 aviso ficam. Não tem volta.`,
    { title: "Zerar o jardim?", icon: "🧹", confirm: true, confirmLabel: "Zerar tudo" },
  );
  if (!ok) return;
  const oldPlants = g.plants;
  const oldLog = g.log;
  const oldFeeds = g.feeds;
  g.plants = [];
  g.log = [];
  g.feeds = [];
  if (!saveRoutineDb()) {
    g.plants = oldPlants;
    g.log = oldLog;
    g.feeds = oldFeeds;
    return;
  }
  localStorage.removeItem(GARDEN_PHOTO_KEY); // 📸 as fotos vão junto
  ["gardenDetail", "gardenGrave"].forEach((id) => closeTobaModal(id));
  tobaToast("🧹 Jardim zerado. Bora plantar de verdade 🌱");
  renderGarden();
}

/* ---------------- Cadastro (fast UI: só chips) ---------------- */

function gardenChips(name, options, value) {
  return options.map(([key, label]) => `<label><input type="radio" name="${name}" value="${key}"${key === value ? " checked" : ""} /><span>${label}</span></label>`).join("");
}

function gardenNorm(text) {
  // sem acento e com hífen virando espaço: "planta batom" acha a "Planta-batom"
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").toLowerCase().trim();
}

function gardenSheetStep(step) {
  const pick = step === "pick";
  document.getElementById("gardenStepPick").hidden = !pick;
  document.getElementById("gardenStepInfo").hidden = pick;
  document.getElementById("gardenSheetTitle").textContent = pick ? "🌱 Qual planta?" : gardenEditingId ? "✏️ Editar planta" : "🌱 Planta nova";
  const sheet = document.querySelector("#gardenSheet .toba-sheet");
  if (sheet) sheet.scrollTop = 0;
}

// Passo 1: grid por grupo, estilo a lista de compras
function renderGardenPick() {
  const counts = {};
  gardenDb().plants.filter((p) => !p.archivedAt).forEach((p) => { counts[p.kind] = (counts[p.kind] || 0) + 1; });
  const listed = new Set(GARDEN_GROUPS.flatMap((grp) => grp.kinds));
  const extra = Object.keys(GARDEN_KINDS).filter((k) => k !== "outro" && !listed.has(k));
  const groups = extra.length ? [...GARDEN_GROUPS, { title: "🪴 Outras", kinds: extra }] : GARDEN_GROUPS;
  document.getElementById("gardenPickGroups").innerHTML = groups.map((grp) => `<div class="gd-pick-group">
    <div class="gd-group-title">${grp.title}</div>
    <div class="gd-kinds">${grp.kinds.filter((k) => GARDEN_KINDS[k]).map((key) => {
      const k = GARDEN_KINDS[key];
      const book = gardenBookOf(key);
      const search = gardenNorm(`${k.name} ${GARDEN_ALIASES[key] || ""} ${book ? `${book.sci} ${book.aka}` : ""}`);
      return `<button type="button" class="gd-kind${key === gardenPlantKind && gardenEditingId ? " is-on" : ""}" data-click="pickGardenKind" data-kind="${key}" data-search="${escapeHtml(search)}">
        ${gardenKindPhotoHtml(key, "gd-kind-thumb")}<span>${escapeHtml(k.name)}</span>${book ? `<em class="gd-kind-sci">${escapeHtml(book.sci)}</em>` : ""}<small>💧 ~${Math.max(1, Math.round(k.base))} d${counts[key] ? ` · ${counts[key]} no jardim` : ""}</small>
      </button>`;
    }).join("")}</div>
  </div>`).join("");
  document.getElementById("gardenPickSearch").value = "";
  document.getElementById("gardenOtherName").value = "";
  document.getElementById("gardenPickNone").hidden = true;
}

function filterGardenPick() {
  const q = gardenNorm(document.getElementById("gardenPickSearch").value);
  let any = false;
  document.querySelectorAll("#gardenPickGroups .gd-pick-group").forEach((grp) => {
    let shown = 0;
    grp.querySelectorAll(".gd-kind").forEach((b) => {
      const hit = !q || b.dataset.search.includes(q);
      b.hidden = !hit;
      if (hit) shown++;
    });
    grp.hidden = !shown;
    if (shown) any = true;
  });
  document.getElementById("gardenPickNone").hidden = any;
  if (!any) document.getElementById("gardenOtherName").value = document.getElementById("gardenPickSearch").value.trim().slice(0, 40);
}

function openGardenSheet(plant = null) {
  gardenEditingId = plant ? plant.id : "";
  gardenPlantKind = plant ? plant.kind : "";
  const g = gardenDb();
  // Planta nova puxa vaso e lugar da última cadastrada (quase sempre é igual)
  const last = plant ? null : g.plants.filter((p) => !p.archivedAt).slice(-1)[0] || null;
  const base = plant || last;
  document.getElementById("gardenPlantId").value = plant ? plant.id : "";
  document.getElementById("gardenPlantName").value = plant ? plant.name : "";
  document.getElementById("gardenPlantName").placeholder = `Ex: ${GARDEN_NAME_IDEAS[Math.floor(Math.random() * GARDEN_NAME_IDEAS.length)]}`;
  document.getElementById("gardenPlantNote").value = plant ? plant.note : "";
  document.getElementById("gardenThirst").innerHTML = gardenChips("gdThirst", Object.entries(GARDEN_THIRST).map(([k, v]) => [k, v.label]), plant && plant.thirst ? plant.thirst : "mid");
  document.getElementById("gardenPot").innerHTML = gardenChips("gdPot", Object.entries(GARDEN_POTS).map(([k, v]) => [k, `${v.label}<small>${v.hint}</small>`]), base ? base.pot : "M");
  document.getElementById("gardenMaterial").innerHTML = gardenChips("gdMaterial", Object.entries(GARDEN_MATERIALS).map(([k, v]) => [k, v.label]), base ? base.material : "plastic");
  document.getElementById("gardenHole").innerHTML = gardenChips("gdHole", [["yes", "🕳️<small>Tem furo</small>"], ["drain", "🪨<small>Sem furo, com drenagem</small>"], ["no", "🚫<small>Sem furo</small>"]], base && base.hole === false ? (base.drain ? "drain" : "no") : "yes");
  document.getElementById("gardenSpot").innerHTML = gardenChips("gdSpot", Object.entries(GARDEN_SPOTS).map(([k, v]) => [k, v.label]), base ? base.spot : "in");
  document.getElementById("gardenRoom").innerHTML = gardenChips("gdRoom", [...Object.entries(GARDEN_ROOMS).map(([k, v]) => [k, `${v.emoji}<small>${v.label}</small>`]), ["", "🤷<small>Outro</small>"]], base && base.room ? base.room : "");
  document.getElementById("gardenLight").innerHTML = gardenChips("gdLight", Object.entries(GARDEN_LIGHTS).map(([k, v]) => [k, v.label]), base ? base.light : "half");
  document.getElementById("gardenLastGroup").hidden = Boolean(plant);
  document.getElementById("gardenLast").innerHTML = gardenChips("gdLast", GARDEN_LAST_WATER.map((o) => [o.key, o.label]), "0");
  const copyHelp = document.getElementById("gardenCopyHelp");
  copyHelp.hidden = !last;
  copyHelp.textContent = last ? `🪄 Vaso, lugar e luz vieram da ${gardenPlantName(last)}. Muda só o que for diferente.` : "";
  document.getElementById("gardenSaveBtn").textContent = plant ? "Salvar" : "🌱 Plantar no jardim";
  renderGardenPick();
  updateGardenFit();
  if (plant) updateGardenSheet();
  gardenSheetStep(plant ? "info" : "pick");
  openTobaModal("gardenSheet");
}

// Tocou numa planta do grid: já vai pras infos
function pickGardenKind(el) {
  gardenPlantKind = GARDEN_KINDS[el.dataset.kind] ? el.dataset.kind : "outro";
  document.querySelectorAll("#gardenPickGroups .gd-kind").forEach((b) => b.classList.toggle("is-on", b === el));
  updateGardenSheet();
  updateGardenFit();
  gardenSheetStep("info");
}

// "Não achou?": se o nome bate com alguma do catálogo usa ela, senão vira ✍️ Outra com esse apelido
function pickGardenOther() {
  const typed = document.getElementById("gardenOtherName").value.trim().slice(0, 40);
  if (!typed) {
    tobaToast("✍️ Digita o nome da planta");
    return;
  }
  const q = gardenNorm(typed);
  // Bate pelo nome popular, apelido, nome científico ou "também chamada de" (o Gemini costuma dar o científico)
  const bookNames = (key) => {
    const b = gardenBookOf(key);
    return b ? [b.sci, ...String(b.aka).split(",")].map((x) => gardenNorm(x).trim()).filter(Boolean) : [];
  };
  const keys = Object.keys(GARDEN_KINDS).filter((key) => key !== "outro");
  const genus = (key) => (gardenBookOf(key) ? gardenNorm(gardenBookOf(key).sci).split(/[ (]/)[0] : "");
  // 1º nome/apelido/científico batendo; 2º só o gênero ("Aeschynanthus radicans" → planta-batom)
  const match = keys.find((key) => gardenNorm(GARDEN_KINDS[key].name) === q || gardenNorm(GARDEN_ALIASES[key] || "").split(" ").includes(q) || bookNames(key).some((n) => n === q || (q.length >= 5 && n.startsWith(q))))
    || keys.find((key) => genus(key).length >= 5 && q.split(" ")[0] === genus(key));
  gardenPlantKind = match || "outro";
  if (!match || !document.getElementById("gardenPlantName").value) document.getElementById("gardenPlantName").value = match ? "" : typed;
  updateGardenSheet();
  gardenSheetStep("info");
}

function gardenBackToPick() {
  gardenSheetStep("pick");
}

// Cômodo só aparece dentro de casa + aviso ao vivo de lugar errado
function updateGardenFit() {
  const spot = gardenRadio("gdSpot", "in");
  document.getElementById("gardenRoomGroup").hidden = spot !== "in";
  const hint = document.getElementById("gardenFitHint");
  if (!hint) return;
  const kind = GARDEN_KINDS[gardenPlantKind] ? gardenPlantKind : "";
  const warn = kind ? gardenPlantFitWarn({ kind, spot, room: gardenRadio("gdRoom", ""), light: gardenRadio("gdLight", "half") }) : null;
  hint.hidden = !kind || !GARDEN_FIT[kind];
  hint.className = `gd-fit-hint${warn ? " is-bad" : ""}`;
  hint.innerHTML = warn
    ? `<b>🙅 Naão, pai:</b> ${escapeHtml(warn.text)}<br>${escapeHtml(warn.better)}`
    : "<b>✅ Combina:</b> ela vai feliz nesse lugar.";
}

function gardenSetRadio(name, value) {
  const el = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (el) el.checked = true;
}

function updateGardenSheet() {
  const kind = GARDEN_KINDS[gardenPlantKind] || GARDEN_KINDS.outro;
  const isOther = !GARDEN_KINDS[gardenPlantKind] || gardenPlantKind === "outro";
  document.getElementById("gardenThirstGroup").hidden = !isOther;
  const typed = document.getElementById("gardenPlantName").value.trim();
  document.getElementById("gardenPicked").innerHTML = `
    ${isOther ? `<span class="gd-picked-emoji">${kind.emoji}</span>` : gardenKindPhotoHtml(gardenPlantKind, "gd-picked-photo")}
    <span class="gd-picked-text">
      <strong>${escapeHtml(isOther ? typed || "Outra planta" : kind.name)}</strong>
      <span>${escapeHtml(isOther ? "Escolhe quanto ela bebe. O 🤚 Conferi ajusta o resto." : `💧 ${kind.water}`)}</span>
      ${isOther ? "" : `<span>☀️ ${escapeHtml(kind.light)}</span>`}
      ${isOther || !gardenBookOf(gardenPlantKind) ? "" : `<span class="gd-picked-check">📸 Confere na foto se é ela mesmo</span>`}
    </span>
    <button type="button" class="chip-btn" data-click="gardenBackToPick">↺ Trocar</button>`;
  updateGardenFit();
}

function gardenRadio(name, fallback) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : fallback;
}

async function saveGardenPlant() {
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const g = gardenDb();
  const id = document.getElementById("gardenPlantId").value;
  const existing = id ? gardenFind(id) : null;
  const kind = GARDEN_KINDS[gardenPlantKind] ? gardenPlantKind : "outro";
  const data = {
    kind,
    name: document.getElementById("gardenPlantName").value.trim().slice(0, 40),
    emoji: GARDEN_KINDS[kind].emoji,
    pot: gardenRadio("gdPot", "M"),
    material: gardenRadio("gdMaterial", "plastic"),
    hole: gardenRadio("gdHole", "yes") === "yes",
    drain: gardenRadio("gdHole", "yes") === "drain" || undefined, // 🪨 argila + manta no fundo (desde v2.51)
    spot: gardenRadio("gdSpot", "in"),
    room: gardenRadio("gdRoom", ""),
    light: gardenRadio("gdLight", "half"),
    note: document.getElementById("gardenPlantNote").value.trim().slice(0, 300),
  };
  if (kind === "outro") data.thirst = gardenRadio("gdThirst", "mid");
  if (data.spot !== "in" || !GARDEN_ROOMS[data.room]) data.room = undefined;
  // 🙅 Lugar errado: avisa antes (só se mudou alguma coisa que pesa)
  const warn = gardenPlantFitWarn(data);
  const changed = !existing || existing.kind !== data.kind || existing.light !== data.light || existing.spot !== data.spot || existing.room !== data.room;
  if (warn && changed) {
    const ok = await showPageMessage(`${warn.text} ${warn.better}`, { title: "Naão, pai 🙅", icon: GARDEN_KINDS[kind].emoji, confirm: true, confirmLabel: "Plantar mesmo assim" });
    if (!ok) return;
  }
  if (existing) {
    if (existing.kind !== kind) existing.learn = 1; // outra espécie: o ritmo aprendido não vale mais
    if (kind !== "outro") delete existing.thirst;
    Object.assign(existing, data);
    if (!existing.room) delete existing.room;
    if (!existing.drain) delete existing.drain;
  } else {
    const plant = { id: gardenNewId("g"), ...data, learn: 1, createdAt: toIsoDate() };
    if (!plant.room) delete plant.room;
    if (!plant.drain) delete plant.drain;
    g.plants.push(plant);
    const last = gardenRadio("gdLast", "0");
    if (last !== "?") {
      const date = tobaAddDays(toIsoDate(), -Number(last));
      g.log.push({ id: gardenNewId("w"), plantId: plant.id, date, at: new Date(`${date}T12:00:00`).getTime(), kind: "water", first: true });
    }
  }
  if (!saveRoutineDb()) return;
  closeTobaModal("gardenSheet");
  if (!existing) tobaToast(`🌱 ${data.name || GARDEN_KINDS[kind].name} chegou no jardim!`);
  renderGarden();
}

/* ---------------- ❔, 📍 lugar e 🔔 aviso ---------------- */

function openGardenHelp() {
  openTobaModal("gardenHelp");
}

function openGardenPlace() {
  const place = gardenDb().place;
  document.getElementById("gardenPlaceNow").textContent = place
    ? `Hoje: 📍 ${place.name} (${place.lat.toFixed(2)}, ${place.lng.toFixed(2)})`
    : "Hoje: 📍 São Paulo (padrão)";
  openTobaModal("gardenPlace");
}

function useGardenGps() {
  if (!navigator.geolocation) {
    showPageMessage("Esse aparelho não deixou usar a localização.", { title: "Sem GPS", icon: "📍" });
    return;
  }
  tobaToast("📍 Procurando você...");
  navigator.geolocation.getCurrentPosition((pos) => {
    // Arredonda (~1 km): pra previsão basta, e não guarda o endereço exato
    gardenDb().place = { lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100, name: "Minha casa" };
    if (!saveRoutineDb()) return;
    closeTobaModal("gardenPlace");
    renderGarden();
    gardenRefreshWeather(true);
  }, () => {
    showPageMessage("Não consegui a localização. Confere se o GPS tá ligado e se o Toba tem permissão.", { title: "Sem GPS", icon: "📍" });
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
}

function useGardenSp() {
  gardenDb().place = null;
  if (!saveRoutineDb()) return;
  closeTobaModal("gardenPlace");
  renderGarden();
  gardenRefreshWeather(true);
}

function openGardenRemind() {
  const remind = gardenDb().remind;
  document.getElementById("gardenRemindOn").checked = remind.on === true;
  document.getElementById("gardenRemindTime").innerHTML = gardenChips("gdRemindTime", [["07:00", "7h"], ["08:00", "8h"], ["12:00", "12h"], ["18:00", "18h"]], remind.time);
  document.getElementById("gardenRemindHelp").textContent = routineAlertMode() === "app"
    ? "Um aviso só, nos dias de rega. Sem cobrança."
    : "No navegador o aviso só chega com o Toba aberto. No app Android chega sempre.";
  openTobaModal("gardenRemind");
}

async function saveGardenRemind() {
  const on = document.getElementById("gardenRemindOn").checked;
  gardenDb().remind = { on, time: gardenRadio("gdRemindTime", "08:00") };
  if (!saveRoutineDb()) return;
  if (on && routineAlertMode() === "browser" && typeof tobaAskNotify === "function") await tobaAskNotify();
  closeTobaModal("gardenRemind");
}

/* ---------------- Ganchos do core ---------------- */

function onRoutineDataSaved() {
  syncRoutineAlerts(routineDb);
}

function onRoutineDataReplaced() {
  syncRoutineAlerts(routineDb);
  renderGarden();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  renderGarden();
  gardenRefreshWeather();
});

tobaActions({
  newGardenPlant: () => openGardenSheet(null),
  saveGardenPlant,
  pickGardenKind,
  pickGardenOther,
  filterGardenPick,
  gardenBackToPick,
  updateGardenSheet,
  updateGardenFit,
  openGardenDetail,
  waterGardenPlant,
  openGardenCheck,
  gardenCheckAnswer,
  deleteGardenLog,
  openGardenFeed,
  toggleGardenFeedPlant,
  gardenFeedAll,
  pickGardenFeedType,
  saveGardenFeed,
  pickGardenPhoto,
  removeGardenPhoto,
  editGardenPlant,
  archiveGardenPlant,
  byeGardenPlant,
  deleteGardenPlant,
  openGardenGrave,
  reviveGardenPlant,
  resetGardenTest,
  openGardenHelp,
  openGardenPlace,
  useGardenGps,
  useGardenSp,
  openGardenRemind,
  saveGardenRemind,
  refreshGardenWeather: () => gardenRefreshWeather(true),
});

renderGarden();
gardenRefreshWeather();
syncRoutineAlerts(isRoutineDbLoaded ? routineDb : null);
startRoutineWatcher(() => (isRoutineDbLoaded ? routineDb : null));
