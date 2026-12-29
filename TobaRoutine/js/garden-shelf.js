/* =====================================================================
 * Toba Routine · 🌱 Toba Garden · a tela do jardim (desde v3.10)
 * Vasos de verdade no lugar do anel e das linhas: a água sobe e desce
 * dentro do vaso, quem tem sede murcha e vem pro topo, o resto fica na
 * prateleira do cômodo dela. Aqui: o vaso, o topo, a semana, as
 * prateleiras e a animação da rega. Só desenha: quem grava é o garden.js
 * (carrega depois deste e chama estas funções).
 * ===================================================================== */

let gardenWeekPick = ""; // dia tocado na semana ("" = nenhum)
let gardenFresh = new Set(); // regadas agora: o vaso novo entra com um pulinho

const gardenCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function gardenDayLabel(date, today) {
  if (date === today) return "hoje";
  if (date === tobaAddDays(today, 1)) return "amanhã";
  const diff = Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
  if (diff > 1 && diff < 7) return TOBA_WEEK_DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7][1].toLowerCase();
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

// "hoje", "amanhã", "na quarta", "dia 24/12"
function gardenDayLong(date, today) {
  const short = gardenDayLabel(date, today);
  if (short === "hoje" || short === "amanhã") return short;
  if (short.includes("/")) return `dia ${short}`;
  return ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"][new Date(`${date}T12:00:00`).getDay()];
}

const gardenDays = (n) => `${n} dia${n === 1 ? "" : "s"}`;

// "A, B e mais 2"
function gardenNames(plants, max = 3) {
  const names = plants.map(gardenPlantName);
  if (names.length > max) return `${names.slice(0, max - 1).join(", ")} e mais ${names.length - max + 1}`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0] || "";
}

/* ---------------- O vaso ---------------- */

// Tamanho, material e furo são os do cadastro. A água é a caixinha: cheio = acabou de regar, vazio = hora de regar.
function gardenPotHtml(plant, status, extra = "") {
  const kind = gardenKind(plant);
  const photo = gardenPhoto(plant);
  const emoji = plant.emoji || kind.emoji;
  const thirsty = status.state === "water" || status.state === "rain";
  return `<span class="gp is-${plant.pot} is-${plant.material}${thirsty ? " is-thirsty" : ""}${extra}" style="--w:${(status.fill / 100).toFixed(2)}" aria-hidden="true">
    <span class="gp-crown${photo ? " has-photo" : ""}">${photo ? `<img src="${photo}" alt="" />` : escapeHtml(emoji === "🪴" ? "🌿" : emoji)}</span>
    <span class="gp-pot"><span class="gp-water"></span></span>
  </span>`;
}

/* ---------------- Topo: quem tem sede ---------------- */

// Céu de agora no fundo do topo: sol, nublado, chuva ou noite
function gardenSky(w) {
  const h = new Date().getHours();
  if (w.real && w.code > 50) return "is-rain";
  if (h < 6 || h >= 18) return "is-night";
  return w.real && w.code >= 3 ? "is-cloud" : "is-sun";
}

function gardenThirstyRow({ plant, status }) {
  const name = escapeHtml(gardenPlantName(plant));
  const id = escapeHtml(plant.id);
  const room = gardenRoom(plant) || GARDEN_SPOTS[plant.spot] || GARDEN_SPOTS.in;
  const rain = status.state === "rain";
  const when = rain ? `🌧️ Vem ${status.rainMm} mm` : status.late ? `Seca há ${gardenDays(status.late)}` : "Secou hoje";
  return `<div class="gt-row${rain ? " is-rain" : ""}" data-plant="${id}">
    <button type="button" class="gt-open" data-click="openGardenDetail" data-id="${id}">
      ${gardenPotHtml(plant, status)}
      <span class="gt-text"><strong>${name}</strong><b>${when}</b><span>${rain ? "Segura a rega" : `${room.emoji ? `${room.emoji} ` : ""}${escapeHtml(room.label)}`}</span></span>
    </button>
    <button type="button" class="gt-btn is-water" data-click="waterGardenPlant" data-id="${id}" aria-label="Reguei ${name}">💧</button>
    <button type="button" class="gt-btn" data-click="openGardenCheck" data-id="${id}" aria-label="Conferi a terra de ${name}">🤚</button>
  </div>`;
}

function renderGardenHero(summary, weather, today) {
  const w = gardenDayWeather(weather, today);
  const thirsty = summary.water.length;
  const next = summary.list.filter((x) => x.status.daysLeft > 0 && x.status.daysLeft < 60 && x.status.state !== "check").sort((a, b) => a.status.daysLeft - b.status.daysLeft);
  let big = "Bora começar o jardim?";
  let sub = "Cadastra a primeira planta: espécie, vaso e lugar em poucos toques.";
  if (summary.total) {
    const nextLine = next.length ? `Próxima rega: ${gardenNames(next.filter((x) => x.status.due === next[0].status.due).map((x) => x.plant), 2)}, ${gardenDayLong(next[0].status.due, today)}.` : "";
    if (thirsty) big = `<b>${thirsty}</b> com sede`;
    else if (summary.rain.length) big = "A chuva rega por você";
    else if (summary.check.length) big = `<b>${summary.check.length}</b> pra conferir`;
    else big = "Ninguém com sede";
    sub = thirsty || summary.rain.length
      ? ""
      : summary.check.length ? `Dedo na terra e conta pro 🤚: ${gardenNames(summary.check.map((x) => x.plant))}.` : nextLine || "Sem rega à vista.";
  }
  const byLate = (list) => [...list].sort((a, b) => b.status.late - a.status.late || gardenPlantName(a.plant).localeCompare(gardenPlantName(b.plant)));
  const temp = w.real ? `${gardenWeatherEmoji(w.code)}${Number.isFinite(w.tmax) ? ` ${w.tmax}°` : ""}` : "🌫️ sem previsão";
  const hero = document.getElementById("gdHero");
  hero.className = `card gh ${gardenSky(w)}`;
  hero.innerHTML = `
    <div class="gh-top">
      <button type="button" class="gh-place" data-click="openGardenPlace">📍 ${escapeHtml(gardenPlace().name || "Aqui")} <b>${temp}</b></button>
      <button type="button" class="toba-icon-btn" data-click="openGardenHelp" aria-label="Como funciona">❔</button>
    </div>
    <div class="gh-head"><h2 class="gh-big">${big}</h2>${thirsty > 1 ? `<button type="button" class="btn gh-all" data-click="waterGardenAll">💧 ${thirsty > 9 ? "Todas" : "Reguei todas"}</button>` : ""}</div>
    ${sub ? `<p class="gh-sub">${escapeHtml(sub)}</p>` : ""}
    ${thirsty || summary.rain.length ? `<div class="gt-list">${byLate(summary.water).map(gardenThirstyRow).join("")}${byLate(summary.rain).map(gardenThirstyRow).join("")}</div>` : ""}`;
}

/* ---------------- A semana: tempo + quem bebe ---------------- */

function gardenWeekLine(week, today) {
  const day = week.find((d) => d.date === gardenWeekPick);
  if (!day) {
    const free = week.slice(1).every((d) => !d.plants.length);
    return free ? "Semana de folga pro regador 😎" : "Toca num dia pra ver quem bebe.";
  }
  const label = gardenDayLabel(day.date, today);
  const title = label.charAt(0).toUpperCase() + label.slice(1);
  return `<b>${title}:</b> ${day.plants.length ? escapeHtml(gardenNames(day.plants, 5)) : "folga do regador"}`;
}

function renderGardenWeek(summary, weather, today) {
  const box = document.getElementById("gdToday");
  const week = gardenWeek(summary, today);
  if (!week.some((d) => d.date === gardenWeekPick)) gardenWeekPick = "";
  const days = week.map(({ date, plants }) => {
    const w = gardenDayWeather(weather, date);
    const name = date === today ? "Hoje" : TOBA_WEEK_DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7][1];
    const rain = w.real && w.rain >= 1 ? Math.round(w.rain) : 0;
    const say = `${name}${w.real && Number.isFinite(w.tmax) ? `, ${w.tmax} graus` : ""}${rain ? `, ${rain} mm de chuva` : ""}, ${plants.length ? `${plants.length} pra regar` : "folga"}`;
    return `<button type="button" class="gw-day${rain >= 4 ? " is-rain" : ""}${plants.length ? " has-water" : ""}" data-click="pickGardenDay" data-date="${date}" aria-pressed="${date === gardenWeekPick}" aria-label="${say}">
      <span class="gw-name">${name}</span>
      <span class="gw-sky">${w.real ? gardenWeatherEmoji(w.code) : "·"}</span>
      <span class="gw-temp">${rain >= 4 ? `${rain}mm` : w.real && Number.isFinite(w.tmax) ? `${w.tmax}°` : "--"}</span>
      <span class="gw-drops">${plants.length ? `💧${plants.length}` : ""}</span>
    </button>`;
  }).join("");
  box.innerHTML = `${summary.total ? `<div class="gw"><div class="gw-days">${days}</div><p class="gw-line" id="gwLine" aria-live="polite">${gardenWeekLine(week, today)}</p></div>` : ""}
    <div class="gd-hero-tools">
      <button type="button" class="gd-tool" data-click="openGardenBook"><b>📚</b><span>Enciclopédia</span></button>
      ${summary.total ? `<button type="button" class="gd-tool is-feed" data-click="openGardenFeed"><b>🧪</b><span>Adubei</span></button>` : ""}
    </div>`;
  const day = week.find((d) => d.date === gardenWeekPick);
  const ids = new Set(day ? day.plants.map((p) => String(p.id)) : []);
  document.getElementById("gdList").classList.toggle("is-picking", ids.size > 0);
  document.querySelectorAll("#gdList [data-plant]").forEach((el) => el.classList.toggle("is-picked", ids.has(el.dataset.plant)));
}

function pickGardenDay(el) {
  gardenWeekPick = gardenWeekPick === el.dataset.date ? "" : el.dataset.date;
  const today = toIsoDate();
  const date = el.dataset.date;
  renderGardenWeek(gardenSummary(routineDb, today), gardenReadWeather(), today);
  const again = document.querySelector(`.gw-day[data-date="${date}"]`);
  if (again) again.focus({ preventScroll: true });
}

/* ---------------- Prateleiras ---------------- */

// Por canto da casa (v2.55): cômodos na ordem do cadastro, "dentro" sem cômodo, varanda, ar livre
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

function gardenTile({ plant, status, care }, today) {
  const when = status.state === "check" ? "🤚 confere" : status.daysLeft >= 60 ? "sem pressa" : gardenDayLabel(status.due, today);
  const flags = `${gardenPlantFitWarn(plant) ? "🙅" : ""}${gardenFeedStatus(plant, routineDb, today).state === "hungry" ? "🍽️" : ""}`;
  const say = `${gardenPlantName(plant)}, ${care.level.name}, ${Math.round(status.fill)}% de água, ${status.state === "check" ? "confere a terra" : status.daysLeft >= 60 ? "sem rega à vista" : `rega ${gardenDayLabel(status.due, today)}`}`;
  return `<button type="button" class="gs-tile is-${status.state}${gardenFresh.has(String(plant.id)) ? " is-fresh" : ""}" data-plant="${escapeHtml(plant.id)}" data-click="openGardenDetail" data-id="${escapeHtml(plant.id)}" aria-label="${escapeHtml(say)}">
    <span class="gs-stand">${gardenPotHtml(plant, status)}<small class="gs-level">${care.level.emoji}</small>${flags ? `<small class="gs-flags">${flags}</small>` : ""}</span>
    <span class="gs-name">${escapeHtml(gardenPlantName(plant))}</span>
    <span class="gs-when">${when}</span>
  </button>`;
}

function renderGardenShelves(items, today) {
  const groups = gardenSpotGroups(items);
  document.getElementById("gdList").innerHTML = groups.length
    ? `<div class="gs">${groups.map((g) => {
      const cols = Math.min(3, g.items.length);
      return `<section class="gs-shelf is-${cols}" aria-label="${escapeHtml(g.title)}"><h3 class="gs-title">${g.title}${g.items.length > 3 ? `<small>${g.items.length}</small>` : ""}</h3><div class="gs-row">${g.items.map((x) => gardenTile(x, today)).join("")}</div></section>`;
    }).join("")}</div>`
    : "";
}

function renderGardenEmpty() {
  const pot = (emoji, size, fill) => `<span class="gp is-${size} is-clay" style="--w:${fill}"><span class="gp-crown">${emoji}</span><span class="gp-pot"><span class="gp-water"></span></span></span>`;
  document.getElementById("gdList").innerHTML = `<div class="gs-empty"><div class="gs-ghosts" aria-hidden="true">${pot("🌿", "S", 0.3)}${pot("🌱", "M", 0.75)}${pot("🌵", "S", 0.5)}</div>
    <p>A prateleira tá pelada. Cada planta vira um vaso aqui, e a água dentro dele mostra quando regar.</p>
    <button type="button" class="btn btn-primary btn-block" data-click="newGardenPlant">🌱 Plantar a primeira</button></div>`;
}

function renderGarden() {
  gardenPhotoCache = null; // a foto pode ter mudado em outra tela
  renderGardenTaskPref();
  const today = toIsoDate();
  const weather = gardenReadWeather();
  const summary = gardenSummary(routineDb, today);
  renderGardenHero(summary, weather, today);
  // Quem tá no topo com sede não repete na prateleira
  const rest = summary.list.filter((x) => x.status.state !== "water" && x.status.state !== "rain").map((x) => ({ ...x, care: gardenPlantCare(x.plant, routineDb, weather) }));
  const rank = (x) => (x.status.state === "check" ? -1 : x.status.daysLeft);
  rest.sort((a, b) => rank(a) - rank(b) || gardenPlantName(a.plant).localeCompare(gardenPlantName(b.plant)));
  if (summary.total) renderGardenShelves(rest, today);
  else renderGardenEmpty();
  renderGardenWeek(summary, weather, today);
  gardenFresh = new Set();
  const gone = gardenDb().plants.filter((p) => p.archivedAt).length;
  document.getElementById("gdGone").innerHTML = gone
    ? `<button type="button" class="gd-gone" data-click="openGardenGrave">🪦 Cemitério verde · ${gone} planta${gone > 1 ? "s" : ""} <span class="toba-hub-chevron">›</span></button>`
    : "";
  if (document.getElementById("gardenGrave").classList.contains("active")) renderGardenGrave();
}

/* ---------------- 💧 A rega acontecendo ---------------- */

const GARDEN_CAN_SVG = '<svg viewBox="0 0 48 34" aria-hidden="true"><path d="M17 11h20l2 21H15z" fill="#58a6ff"/><path d="M17 11h20l.5 5h-21z" fill="#79bbff"/><path d="M16 24 5 10" stroke="#58a6ff" stroke-width="4.5" stroke-linecap="round"/><path d="M1 12 9 6" stroke="#79bbff" stroke-width="4" stroke-linecap="round"/><path d="M36 14c12-6 13 11 2 13M20 11c0-11 14-11 14 0" fill="none" stroke="#3d7fd0" stroke-width="3"/></svg>';

// Regador inclina, a água sobe no vaso e a planta levanta. Resolve quando dá pra redesenhar.
function gardenPour(pot, delay = 0) {
  if (!pot || gardenCalm()) return Promise.resolve();
  const can = document.createElement("span");
  can.className = "gp-can";
  can.style.setProperty("--d", `${delay}ms`);
  can.innerHTML = `${GARDEN_CAN_SVG}<i></i><i></i><i></i>`;
  pot.appendChild(can);
  pot.style.setProperty("--d", `${delay}ms`);
  pot.classList.add("is-pouring");
  return new Promise((resolve) => setTimeout(() => {
    can.remove();
    pot.classList.remove("is-pouring");
    pot.classList.remove("is-thirsty");
    pot.style.setProperty("--w", "1");
    resolve();
  }, delay + 1050));
}

// Rega na tela as plantas do topo e só então redesenha (o banco já foi gravado antes)
let gardenPouring = 0;
async function gardenPourRows(ids) {
  const rows = ids.map((id) => [...document.querySelectorAll("#gdHero .gt-row")].find((r) => r.dataset.plant === String(id))).filter(Boolean);
  document.querySelectorAll("#gdHero .gh-all").forEach((b) => { b.disabled = true; });
  rows.forEach((r) => r.querySelectorAll(".gt-btn").forEach((b) => { b.disabled = true; }));
  ids.forEach((id) => gardenFresh.add(String(id)));
  const turn = ++gardenPouring;
  await Promise.all(rows.map((r, i) => gardenPour(r.querySelector(".gp"), Math.min(i, 5) * 110)));
  if (turn !== gardenPouring) return; // regou outra no meio: a última redesenha tudo
  if (rows.length && !gardenCalm()) await Promise.all(rows.map((r) => r.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(14px)" }], { duration: 180, easing: "ease-in", fill: "forwards" }).finished.catch(() => {})));
  if (turn === gardenPouring) renderGarden();
}

/* ---------------- Desfazer ---------------- */

let gardenUndoFn = null;
let gardenUndoTimer = null;

// fn mexe só no que essa ação pôs ou tirou (nunca volta o jardim inteiro: outra coisa pode ter entrado no meio)
function gardenOfferUndo(text, fn) {
  gardenUndoFn = fn;
  document.getElementById("undoText").textContent = text;
  document.getElementById("undoBar").hidden = false;
  clearTimeout(gardenUndoTimer);
  gardenUndoTimer = setTimeout(hideGardenUndo, 7000);
}

function hideGardenUndo() {
  clearTimeout(gardenUndoTimer);
  gardenUndoFn = null;
  document.getElementById("undoBar").hidden = true;
}

function undoGarden() {
  const fn = gardenUndoFn;
  hideGardenUndo();
  if (!fn || !gardenCommit(fn)) return;
  gardenPouring += 1;
  tobaToast("↩ Desfeito");
  gardenRefreshScreens();
}

/* ---------------- Últimas 4 semanas da planta ---------------- */

function gardenHistoryHtml(plant, today) {
  const g = gardenDb();
  const on = {};
  const mark = (date, key) => { (on[date] = on[date] || new Set()).add(key); };
  g.log.forEach((e) => { if (String(e.plantId) === String(plant.id)) mark(e.date, e.kind === "water" ? "water" : "check"); });
  g.feeds.forEach((f) => { if (String(f.plantId) === String(plant.id)) mark(f.date, "feed"); });
  const days = Array.from({ length: 28 }, (_, i) => tobaAddDays(today, i - 27));
  const seen = new Set(days.flatMap((d) => [...(on[d] || [])]));
  if (!seen.size) return "";
  const rhythm = gardenRhythm(plant, routineDb);
  const label = { water: "rega", check: "conferida", feed: "adubo" };
  const n = (key) => days.filter((d) => on[d] && on[d].has(key)).length;
  return `<div class="gy">
    <p class="gy-title"><b>Últimas 4 semanas</b>${rhythm ? `<span>Tu rega a cada ~${gardenDays(rhythm)}</span>` : ""}</p>
    <div class="gy-days" role="img" aria-label="Nas últimas 4 semanas: ${n("water")} regas, ${n("check")} conferidas, ${n("feed")} adubos">${days.map((d) => `<span class="gy-day${d === today ? " is-today" : ""}">${["water", "check", "feed"].filter((k) => on[d] && on[d].has(k)).map((k) => `<i class="is-${k}"></i>`).join("")}</span>`).join("")}</div>
    <p class="gy-key">${["water", "check", "feed"].filter((k) => seen.has(k)).map((k) => `<span><i class="is-${k}"></i>${label[k]}</span>`).join("")}</p>
  </div>`;
}
