/* =====================================================================
 * Toba Health · 👿 Boss do Sono (v2.58) · tela
 * Pedido do Rafa: "VAMO DERROTAR O BOSS DO SONO". Campanha que adianta a hora de
 * deitar aos poucos; o sono do ⌚ relógio e o 📱 Toba Screen dão o dano no boss.
 * Contas puras em health-metrics.js (calcSleepBoss e cia). Aqui só tela e gravação de
 *   TOBA_HEALTH_DB.sleepBoss = { v: 1, runs: [{ start, from, goal, end?, step?, wake?, need?, adj? }], alerts?: false, armor?: { id: 1 }, band? }
 * v2.67: o começo virou 3 passos (teu sono hoje › tua meta › teu treino) e dá pra rever a meta sem largar a luta.
 * v3.25: palco com o golpe da última noite, 7 noites contra a hora, trilho do dia, escada e tela que apaga
 * na hora do 📵. Contas da tela em boss-contas.js; toda gravação por bossCommit (volta atrás se falhar).
 * O relogio.js e o screen-core.js puxam os dados sozinhos ao abrir a página.
 * ===================================================================== */
const BOSS_ARMOR = [
  { id: "shorts", icon: "🩳", name: "Matar os Shorts", steps: ["No YouTube, abre Você › Configurações.", "Entra em Gerenciamento de tempo › Limite do feed dos Shorts.", "Escolhe zero. O aviso dá pra dispensar, mas já corta o piloto automático."] },
  { id: "modo", icon: "🌙", name: "Modo Sono do celular", steps: ["No Samsung, abre Configurações › Modos e rotinas › Sono.", "Liga no horário do 📵 aí de cima.", "Silencia as notificações e deixa a tela em cinza. Short sem cor perde a graça."] },
  { id: "carregador", icon: "🔌", name: "Carregador longe da cama", steps: ["Muda o carregador pra um canto onde o braço não alcança.", "Despertador vai no relógio ou no celular lá longe.", "Esse é o mais forte dos três."] },
];
const BOSS_LINES = {
  crit: ["CRÍTICO! O boss viu estrela. ⭐", "Na hora e sem celular. Isso é skin lendária. 💥", "Nunca foi sorte. Foi travesseiro. 🙏"],
  bed: ["Deitou na hora! Agora larga o celular antes e vira crítico. 👊", "Golpe limpo. O celular ainda segurou teu braço. 😅"],
  scratch: ["Pegou de raspão. Mais uns minutinhos e era golpe cheio. 🩹", "Quase! O boss riu, mas riu nervoso. 😏"],
  phone: ["Largou o celular, mas deitou tarde. Metade do caminho. 📵"],
  miss: ["Essa foi do boss. Hoje tem revanche. 👊", "Tomou um combo. Acontece. Hoje a gente devolve. 😤"],
};

const BOSS_WAKES = [300, 330, 360, 390, 420, 450, 480, 540]; // min do dia
const BOSS_PACES = [
  { step: 20, label: "🐢 Leve", hint: "20 min mais cedo por semana" },
  { step: 30, label: "⚔️ Firme", hint: "30 min mais cedo por semana" },
  { step: 40, label: "🔥 Brabo", hint: "40 min mais cedo por semana" },
];

// page: 0 = fora do passo a passo. touched = a pessoa já escolheu algo (dado novo do relógio não troca)
// restart = passo a passo do 🔁 (a luta de agora só acaba no Começar). hit = noite cujo golpe tá animando
const bossUi = { page: 0, touched: false, restart: false, from: 0, wake: 0, need: 0, awake: 0, pace: 20, alerts: true, timer: null, night: "", rail: -1, hit: "", hitTimer: null, peek: false, undo: null, undoTimer: null };
const BOSS_SEEN_KEY = "toba_boss_seen"; // última noite cujo golpe já foi mostrado neste aparelho (não é dado)

const bossMin = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`; };
const bossClockAt = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const bossSprite = (form, cls = "") => `<div class="bs-sprite ${cls}" style="--hue:${form.hue}deg">${rpgBossSvg("lich")}</div>`;

// Muda o sleepBoss e grava. Não gravou = volta tudo como estava e devolve false
function bossCommit(change) {
  const ok = healthCommit((db) => {
    if (!db.sleepBoss || typeof db.sleepBoss !== "object") db.sleepBoss = { v: 1 };
    change(db.sleepBoss);
  });
  // reagenda os avisos do Android já com a hora nova
  if (ok && typeof syncRoutineAlerts === "function") syncRoutineAlerts(readRoutineDbRaw());
  return ok;
}

const bossCopy = () => (healthDb.sleepBoss ? JSON.stringify(healthDb.sleepBoss) : "");

function bossOfferUndo(text, before) {
  const bar = document.getElementById("bossUndoBar");
  bar.querySelector("span").textContent = text;
  bar.hidden = false;
  bossUi.undo = { before, after: bossCopy() };
  clearTimeout(bossUi.undoTimer);
  bossUi.undoTimer = setTimeout(() => { bar.hidden = true; bossUi.undo = null; }, 8000);
}

function bossUndo() {
  const u = bossUi.undo;
  clearTimeout(bossUi.undoTimer);
  document.getElementById("bossUndoBar").hidden = true;
  bossUi.undo = null;
  if (!u || u.after !== bossCopy()) return;
  const ok = healthCommit((db) => { if (u.before) db.sleepBoss = JSON.parse(u.before); else delete db.sleepBoss; });
  if (ok && typeof syncRoutineAlerts === "function") syncRoutineAlerts(readRoutineDbRaw());
  if (ok) tobaSaved();
  renderBoss();
}

/* ---------------- Passo a passo: teu sono › tua meta › teu treino ---------------- */

const bossBand = () => (healthDb.sleepBoss && healthDb.sleepBoss.band) || bossUi.band || "";
const bossGoal = () => sleepBossGoal(bossUi.wake, bossUi.need, bossUi.awake);
const bossDay = (iso) => isoToBrDate(iso).slice(0, 5);
const bossPct = (min) => Math.round(Math.max(0, Math.min(1, (min - 240) / 420)) * 100); // régua de 4 h a 11 h
const bossHours = (min) => `${Math.floor(min / 60)}${min % 60 ? `h${String(min % 60).padStart(2, "0")}` : ""}`;

function bossFill(boss) {
  const sug = calcSleepBossSuggest(healthDb, toIsoDate(), bossBand());
  if (!bossUi.touched) {
    const p = boss.plan || {};
    bossUi.from = sug.from;
    bossUi.wake = Number(p.wake) || sug.wake;
    bossUi.need = Number(p.need) || sug.need;
    bossUi.pace = Number(p.step) || SLEEP_BOSS_STEP;
  }
  bossUi.awake = sug.awake;
  return sug;
}

// Análise do sono: a mesma no passo 1 e na tela da luta
function bossSleepHtml(sug, full) {
  const st = sug.stats, h = sug.healthy;
  const ask = h ? "" : `<div class="bs-verdict"><strong>🎂 Qual tua idade?</strong><p>É ela que diz quanto sono é saudável.</p>
      <div class="bs-chips">${SLEEP_HEALTHY.map((x) => `<button type="button" class="chip-btn" data-click="bossBandPick" data-key="${x.key}">${x.label}</button>`).join("")}</div></div>`;
  if (!st) return `<p class="bs-muted">O relógio ainda não mediu 3 noites, então não dá pra tirar média. Dorme com ele no pulso que ela aparece aqui. ⌚</p>${ask}`;
  const min = Math.round(st.min);
  let verdict = ask;
  if (h) {
    const range = `Na tua idade (${h.label}), o saudável é de <strong>${bossHours(h.lo)} a ${bossHours(h.hi)} horas</strong> por noite.`;
    const miss = Math.round(h.lo - st.min);
    verdict = miss > 0
      ? `<div class="bs-verdict is-bad"><strong>🥱 Tá faltando ${bossMin(miss)} por noite</strong><p>${range}</p><p>Numa semana, são ${bossMin(miss * 7)} de sono que o boss te rouba.</p></div>`
      : st.min > h.hi
        ? `<div class="bs-verdict"><strong>🐻 Tu dorme mais que o normal</strong><p>${range}</p><p>Se mesmo assim vive cansado, vale contar pra um médico.</p></div>`
        : `<div class="bs-verdict is-good"><strong>💚 Teu tempo de sono tá saudável</strong><p>${range}</p></div>`;
  }
  const bar = h ? `<div class="bs-range" role="img" aria-label="Tua média é ${bossMin(min)}; o saudável vai de ${bossHours(h.lo)} a ${bossHours(h.hi)} horas"><i style="left:${bossPct(h.lo)}%;right:${100 - bossPct(h.hi)}%"></i><b class="${min < h.lo ? "is-bad" : ""}" style="left:${bossPct(min)}%"></b>
      <span style="left:${bossPct(h.lo)}%">${bossHours(h.lo)}h</span><span style="left:${bossPct(h.hi)}%">${bossHours(h.hi)}h</span></div>` : "";
  const split = full && st.work && st.off ? `<div class="kv-list">
      <div class="kv-row"><span>💼 Dia de semana</span><strong>${bossMin(Math.round(st.work.min))}</strong></div>
      <div class="kv-row"><span>🛋️ Sábado e domingo</span><strong>${bossMin(Math.round(st.off.min))}</strong></div></div>` : "";
  const nights = full ? `<details class="bs-armor"><summary>👀 Ver as ${st.nights} noites da conta</summary>
      <div class="bs-list">${st.list.map((x) => `<div><span>${"DSTQQSS"[new Date(`${x.date}T12:00:00`).getDay()]} ${bossDay(x.date)}</span><span>${sleepBossClock(x.bed)} às ${sleepBossClock(x.wake)}</span><b>${bossMin(Math.round(x.min))}</b></div>`).join("")}</div>
      <p class="bs-muted">A data é a do dia em que acordou. Cochilo de tarde não entra. Noite sem relógio também não.</p></details>` : "";
  return `<div class="bs-avg"><b>${bossMin(min)}</b><span>de sono por noite, na média das últimas ${st.nights} noites</span></div>${bar}
    <div class="toba-stats is-2">
      <div class="toba-stat is-center"><span class="toba-stat-label">😴 Dorme</span><span class="toba-stat-value">${sleepBossClock(st.bed)}</span></div>
      <div class="toba-stat is-center"><span class="toba-stat-label">⏰ Acorda</span><span class="toba-stat-value">${sleepBossClock(st.wake)}</span></div>
    </div>${verdict}${split}${nights}`;
}

function bossPageSleep(sug) {
  return `${bossSleepHtml(sug, true)}
    ${sug.stats ? "" : `<div class="bs-step"><span><strong>🕐 Que horas tu dorme hoje?</strong><small>Chuta mais ou menos</small></span>
      <span class="bs-stepper">
        <button type="button" class="round-btn" data-click="bossFrom" data-n="-10" aria-label="10 minutos antes">−</button>
        <b>${sleepBossClock(bossUi.from)}</b>
        <button type="button" class="round-btn" data-click="bossFrom" data-n="10" aria-label="10 minutos depois">+</button>
      </span></div>`}
    <p class="bs-muted">⚖️ O peso não muda quantas horas tu precisa. Mas dormir pouco anda junto com engordar, então esse treino pode dar uma força na balança também.</p>`;
}

function bossPageGoal(sug) {
  const h = sug.healthy || SLEEP_HEALTHY[1];
  const wakeDay = bossUi.wake - 720;
  const wakes = [...new Set([...BOSS_WAKES, wakeDay])].sort((a, b) => a - b);
  const needs = []; for (let m = 360; m <= Math.max(540, h.hi); m += 30) needs.push(m);
  if (!needs.includes(bossUi.need)) needs.push(bossUi.need);
  const chip = (on, act, v, label) => `<button type="button" class="chip-btn${on ? " is-on" : ""}" aria-pressed="${on}" data-click="${act}" data-v="${v}">${label}</button>`;
  const goal = bossGoal(), sleep = bossUi.wake - goal - bossUi.awake;
  return `<p class="bs-muted">Mexe em um ou nos dois. O Toba acha a hora de dormir.</p>
    <h3 class="bs-q">⏰ Que horas tu quer acordar?</h3>
    <div class="bs-chips">${wakes.map((m) => chip(m === wakeDay, "bossWake", m, sleepBossClock(m + 720))).join("")}
      <label class="bs-other">Outra <input type="time" min="04:00" max="11:50" value="${sleepBossClock(bossUi.wake)}" data-change="bossWakeOther" aria-label="Outra hora de acordar" /></label></div>
    <h3 class="bs-q">😴 Quantas horas de sono?</h3>
    <div class="bs-chips">${needs.sort((a, b) => a - b).map((m) => chip(m === bossUi.need, "bossNeed", m, `${m >= h.lo && m <= h.hi ? "💚 " : ""}${bossMin(m)}`)).join("")}</div>
    <p class="bs-muted">💚 é o saudável ${sug.healthy ? `pra ${h.label}` : "pra adulto"}.</p>
    <div class="bs-verdict${sleep < h.lo ? " is-bad" : " is-good"}"><strong>🛌 Dormir às ${sleepBossClock(goal)}</strong>
      <p>Dá ${bossMin(sleep)} de sono e tu acorda às ${sleepBossClock(bossUi.wake)}.</p>
      ${bossUi.awake ? `<p>Já contei os ${bossUi.awake} min que tu costuma passar acordado na cama.</p>` : ""}
      ${sleep < h.lo ? `<p>⚠️ É menos que o saudável. Se der, sobe pra ${bossMin(h.lo)}.</p>` : ""}</div>`;
}

function bossPagePlan(boss) {
  const goal = bossGoal();
  // luta em andamento: o boss de agora continua igual e o plano conta do próximo nível
  const c = boss.current;
  const fought = c && boss.weeks.some((w) => w.run === boss.run && w.measured > 0);
  const from = fought ? c.target : bossUi.from;
  const start = !c ? sleepBossTonight() : fought ? (c.measured ? watchMetricAddDays(c.end, 1) : c.start) : boss.run.start;
  const plan = calcSleepBossPlan({ from, goal, wake: bossUi.wake, awake: bossUi.awake, step: bossUi.pace }, start);
  const last = plan[plan.length - 1];
  const pace = BOSS_PACES.find((x) => x.step === bossUi.pace) || BOSS_PACES[0];
  const row = (icon, title, body, at) => `<div class="toba-row" style="--rc:${tobaTimeColor(at)}"><span class="toba-row-icon">${icon}</span><span class="toba-row-body"><span class="toba-row-name">${title}</span><span class="toba-row-sub">${body}</span></span><span class="toba-row-num"><b>${at}</b></span></div>`;
  return `${plan.length ? `<div class="bs-verdict is-good"><strong>🌙 ${fought ? "Próxima" : "Primeira"} meta: deitar às ${sleepBossClock(plan[0].target)}</strong>
        <p>Em ${plan.length} ${plan.length === 1 ? "semana" : "semanas"} tu chega nas ${sleepBossClock(goal)}, dormindo ${bossMin(last.sleep)}.</p></div>
      ${bossStairsHtml(calcBossPlanRoad(plan), false)}
      <h3 class="bs-q">🏃 Qual ritmo?</h3>
      <div class="bs-chips">${BOSS_PACES.map((x) => `<button type="button" class="chip-btn${x === pace ? " is-on" : ""}" aria-pressed="${x === pace}" data-click="bossPace" data-v="${x.step}">${x.label}</button>`).join("")}</div>
      <p class="bs-muted">${pace.hint}. Perdeu a semana? Repete o nível, sem castigo.</p>
      <details class="bs-armor"><summary>🗺️ Ver semana por semana</summary><div class="bs-list">${plan.map((x) => `<div><span>Semana ${x.level}</span><span>deita ${sleepBossClock(x.target)}</span><b>${bossMin(x.sleep)} de sono</b></div>`).join("")}</div></details>`
    : `<div class="bs-verdict is-good"><strong>🛡️ Tu já dorme na hora boa!</strong><p>O treino aqui é defender o trono: deitar até ${sleepBossClock(goal)} toda noite.</p></div>`}
    <h3 class="bs-q">📋 Teu treino de todo dia</h3>
    <div class="bs-rows">${row("⏰", "Levantar", "Todo dia na mesma hora, até no sábado. Abre a janela e pega luz.", sleepBossClock(bossUi.wake))}
    ${row("☕", "Último café", "Depois disso, só descafeinado.", sleepBossClock(Math.max(0, goal - 600)))}
    ${row("🚴", "Treino acabado", "Corpo precisa esfriar pra dormir.", sleepBossClock(goal - 150))}
    ${row("📵", "Celular longe da cama", "Meia hora antes de deitar.", sleepBossClock((plan.length ? plan[0].target : goal) - SLEEP_BOSS_PHONE_WIN))}</div>
    ${c ? "" : `<label class="check-row"><span>🔔 Me avisa de noite (1 h antes, 30 min antes e na hora)</span><input type="checkbox" data-change="bossSetupAlerts"${bossUi.alerts ? " checked" : ""} /></label>`}
    ${fought ? `<p class="bs-muted">⚔️ Tua luta de agora continua igual. ${start > c.start ? `A meta nova entra no próximo nível, dia ${bossDay(watchMetricAddDays(start, -1))}.` : ""}</p>` : ""}`;
}

const BOSS_PAGES = ["", "😴 Teu sono hoje", "🎯 Tua meta", "🏋️ Teu treino de sono"];

function renderBossWizard(boss) {
  const page = bossUi.page || 1;
  const sug = bossFill(boss);
  const body = page === 1 ? bossPageSleep(sug) : page === 2 ? bossPageGoal(sug) : bossPagePlan(boss);
  const back = page > 1 ? `<button type="button" class="btn btn-secondary" data-click="bossPage" data-v="${page - 1}">‹ Voltar</button>`
    : boss.current || bossUi.restart ? `<button type="button" class="btn btn-secondary" data-click="bossPage" data-v="0">‹ Voltar pra luta</button>` : "";
  const next = page < 3 ? `<button type="button" class="btn btn-primary" data-click="bossPage" data-v="${page + 1}">${page === 1 ? "Escolher minha meta ›" : "Montar meu treino ›"}</button>`
    : boss.current ? `<button type="button" class="btn btn-primary" data-click="bossRetarget">✅ Usar essa meta</button>`
      : `<button type="button" class="btn btn-primary" data-click="bossStart">⚔️ Começar o treino</button>`;
  return `<section class="card">
      <div class="bs-dots" aria-label="Passo ${page} de 3">${[1, 2, 3].map((n) => `<i class="${n <= page ? "is-on" : ""}"></i>`).join("")}</div>
      <h2 class="bs-title">${BOSS_PAGES[page]}</h2>
      ${bossUi.restart ? `<p class="bs-verdict">🔁 <strong>Recomeçando do nível 1.</strong> A luta de agora só termina quando tu tocar em Começar. Troféu e XP continuam teus.</p>` : ""}
      ${body}
      <div class="bs-nav">${back}${next}</div>
    </section>
    ${page === 1 && !boss.current && !bossUi.restart ? `<section class="card bs-stage bs-intro">${bossSprite(SLEEP_BOSS_FINAL)}<p class="bs-lore">💀 Esse aí rouba tuas horas, um Short por vez. Bora tomar elas de volta.</p></section>` : ""}`;
}

function bossPage(el) {
  bossUi.page = Number(el.dataset.v);
  if (!bossUi.page) { bossUi.touched = false; bossUi.restart = false; }
  renderBoss();
  window.scrollTo(0, 0);
}

function bossSet(key, value) {
  bossUi[key] = value;
  bossUi.touched = true;
  renderBoss();
}

function bossWakeOther(el) {
  const [h, m] = el.value.split(":").map(Number);
  const min = h * 60 + m;
  if (!(min >= 240 && min <= 710)) { tobaToast("⏰ Escolhe entre 04:00 e 11:50"); renderBoss(); return; }
  bossSet("wake", min + 720);
}

function bossBandPick(el) {
  bossUi.band = el.dataset.key;
  if (healthDb.sleepBoss && bossCommit((sb) => { sb.band = bossUi.band; })) tobaSaved();
  renderBoss();
}

function bossStart() {
  const live = calcSleepBoss(healthDb).run;
  if (live && !bossUi.restart) return;
  const before = bossCopy(), goal = bossGoal(), tonight = sleepBossTonight();
  const ok = bossCommit((sb) => {
    sb.runs = bossUi.restart ? bossCloseRuns(sb.runs, tonight) : Array.isArray(sb.runs) ? sb.runs : [];
    sb.runs.push({ start: tonight, from: Math.max(goal, bossUi.from), goal, step: bossUi.pace, wake: bossUi.wake, need: bossUi.need });
    if (bossUi.alerts) delete sb.alerts; else sb.alerts = false;
    if (bossUi.band) sb.band = bossUi.band;
  });
  if (!ok) return; // fica no passo 3 com tudo escolhido
  const again = bossUi.restart;
  bossBackToFight();
  if (again) bossOfferUndo("🔁 Luta nova, nível 1", before); else tobaSaved();
  if (bossUi.alerts) bossAskNotify();
}

function bossBackToFight() {
  Object.assign(bossUi, { page: 0, touched: false, restart: false, night: "", rail: -1 });
  renderBoss();
  window.scrollTo(0, 0);
}

// Meta nova com a luta rolando: nada do que já foi lutado muda
function bossRetarget() {
  const boss = calcSleepBoss(healthDb);
  if (!boss.current) return;
  const before = bossCopy();
  const res = sleepBossRetarget(boss, { from: bossUi.from, goal: bossGoal(), step: bossUi.pace, wake: bossUi.wake, need: bossUi.need });
  if (!bossCommit((sb) => { sb.runs = sb.runs.map((r) => (r === boss.run ? res.run : r)); })) return;
  bossBackToFight();
  bossOfferUndo("🎯 Meta nova guardada", before);
}

function bossAskNotify() {
  try {
    if (TOBA_NATIVE && typeof TOBA_NATIVE.requestNotificationPermission === "function") {
      if (!TOBA_NATIVE.canPostNotifications()) TOBA_NATIVE.requestNotificationPermission();
    } else tobaAskNotify();
  } catch (e) { /* sem aviso, a luta segue */ }
}

/* ---------------- Luta ---------------- */

function bossNightKind(n) {
  if (!n) return "none";
  return n.crit ? "crit" : n.bed === 10 ? "bed" : n.bed === 5 ? "scratch" : n.phone ? "phone" : "miss";
}

const BOSS_MARK = { crit: "💥", bed: "⚔️", scratch: "🩹", phone: "📵", miss: "😵", none: "⌚" };
const bossWeekday = (date) => "DSTQQSS"[new Date(`${watchMetricAddDays(date, -1)}T12:00:00`).getDay()];
const bossEve = (date) => bossDay(watchMetricAddDays(date, -1));
const bossPlural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Última noite medida deste nível, e se o golpe dela já foi mostrado neste aparelho
function bossLastNight(boss) {
  return boss.current.nights.filter((x) => x.night).pop() || null;
}
function bossSeen() {
  try { return localStorage.getItem(BOSS_SEEN_KEY) || ""; } catch (e) { return ""; }
}
function bossMarkSeen(date) {
  try { localStorage.setItem(BOSS_SEEN_KEY, date); } catch (e) { /* só repete a animação */ }
}

/* Vida em 14 blocos de 5. No golpe novo, os blocos daquela noite caem um por um. */
function bossHpHtml(w, hit) {
  const on = Math.ceil(w.left / 5), lost = hit ? Math.min(SLEEP_BOSS_HP / 5, Math.ceil((w.left + hit) / 5)) : on;
  const cells = Array.from({ length: SLEEP_BOSS_HP / 5 }, (_, i) => `<i class="${i < on ? "is-on" : i < lost ? "is-hit" : ""}"${i >= on && i < lost ? ` style="--d:${(lost - 1 - i) * 90}ms"` : ""}></i>`).join("");
  return `<div class="bs-hp" role="img" aria-label="Vida do boss: ${w.left} de ${SLEEP_BOSS_HP}">${cells}</div>`;
}

// A pergunta da hora: quando eu deito? Muda conforme a noite chega.
function bossTonightHtml(boss, now) {
  const t = calcBossNow(boss, now), target = sleepBossClock(boss.current.target);
  if (t.phase === "day") return `<div class="bs-ask"><span>Hoje, deita às</span><b>${target}</b><small>Daqui ${bossMin(t.left)}. Celular longe às ${bossClockAt(t.phoneAt)}.</small></div>`;
  if (t.phase === "phone") return `<div class="bs-ask is-phone"><span>📵 Larga o celular agora</span><b>${target}</b><small>É a hora de deitar, daqui ${bossMin(t.left)}. Largou agora, vale crítico.</small></div>`;
  const full = bossClockAt(t.bedAt + SLEEP_BOSS_GRACE * 60000), scratch = bossClockAt(t.bedAt + SLEEP_BOSS_SCRATCH * 60000);
  const line = t.still === "full" ? `Pegou no sono até ${full}, ainda é golpe cheio.`
    : t.still === "scratch" ? `O golpe cheio já foi. Até ${scratch} ainda pega de raspão.`
      : t.wakeAt > now ? `O golpe de hoje já foi, mas dormindo agora tu ainda garante ${bossMin((t.wakeAt - now) / 60000)} de sono.` : "O golpe de hoje já foi. Amanhã tem revanche.";
  return `<div class="bs-ask is-bed"><span>🛌 Passou ${bossMin(Math.max(1, t.late))} da hora</span><b>Deita agora</b><small>${line}</small></div>`;
}

function bossNewsHtml(boss) {
  const n = calcBossNews(boss);
  if (!n) return "";
  const name = escapeHtml(n.form.name), hour = sleepBossClock(n.target);
  const text = n.won
    ? `<strong>🏆 ${name} caiu!</strong><p>${n.diff > 0 ? `Hora nova: ${hour}, ${bossMin(n.diff)} mais cedo.` : `Agora é segurar as ${hour}.`}</p>`
    : n.measured
      ? `<strong>💨 ${name} fugiu com ${n.left} de vida</strong><p>${n.diff < 0 ? `Passo menor dessa vez: deitar às ${hour}.` : `Revanche na mesma hora: ${hour}.`} O que tu já ganhou continua teu.</p>`
      : `<strong>⌚ Semana passada ficou sem relógio</strong><p>Não conta como derrota. Mesmo nível, ${hour}.</p>`;
  return `<div class="bs-news${n.won ? " is-won" : ""}">${text}</div>`;
}

function renderBossStage(boss, now) {
  const w = boss.current;
  const b = calcBossBlows(boss);
  const last = bossLastNight(boss);
  const hit = bossUi.hit && last && last.date === bossUi.hit ? Math.min(last.night.dmg, SLEEP_BOSS_HP) : 0;
  const crit = hit && last.night.crit;
  const tag = w.defend ? "🛡️ Defesa do trono" : w.final ? "🔥 Nível final" : `Nível ${w.level}`;
  const status = w.won ? `Derrotado! Segura essa hora até ${bossDay(w.end)}, quando o nível vira. 🏆`
    : b.can ? `Faltam <strong>${b.left}</strong> de vida. ${b.crits === 1 ? "Uma noite crítica" : `${b.crits} noites críticas`} e ele cai.`
      : `Faltam <strong>${b.left}</strong> de vida e ${bossPlural(b.nights, "noite", "noites")}. Esse escapa, mas cada golpe treina o próximo.`;
  return `<section class="card bs-stage${w.won ? " is-won" : ""}${hit ? " is-hitting" : ""}${crit ? " is-crit" : ""}">
      ${bossTonightHtml(boss, now)}
      <div class="bs-foe">
        <button type="button" class="bs-poke" data-click="bossReplay" aria-label="${last ? "Ver o último golpe de novo" : escapeHtml(w.form.name)}">${bossSprite(w.form, w.won ? "is-dead" : "")}${hit ? `<b class="bs-dmg">−${last.night.dmg}</b>` : ""}</button>
        <div class="bs-foe-text">
          <span class="bs-level">${tag}</span>
          <h2 class="bs-name">${escapeHtml(w.form.name)}</h2>
          <p class="bs-lore">${escapeHtml(w.form.lore)}</p>
        </div>
      </div>
      ${bossHpHtml(w, hit)}
      <p class="bs-muted">${status}</p>
      ${w.soft ? `<p class="bs-muted">🐢 Passo menor nesse nível: só ${Math.min(Number(w.plan.step) || SLEEP_BOSS_STEP, SLEEP_BOSS_STEP_SOFT)} minutos.</p>` : ""}
      ${bossNewsHtml(boss)}
    </section>`;
}

// O dia até a cama, num trilho só. O aceso é o próximo.
function renderBossRail(boss, now) {
  const items = calcSleepBossRitual(boss);
  const wake = Number(boss.plan.wake) || 0;
  const short = { cafe: "Último café", treino: "Fim do treino", celular: "Larga celular", cama: "Deitar" };
  if (wake) items.push({ id: "acorda", at: sleepBossAt(boss.tonight, wake), icon: "⏰", title: "Levantar", body: "Abre a janela e pega luz. Ajuda na noite seguinte." });
  short.acorda = "Levantar";
  const next = items.findIndex((x) => x.at > now);
  const pick = bossUi.rail >= 0 && items[bossUi.rail] ? bossUi.rail : next < 0 ? items.length - 1 : next;
  return `<section class="card">
      <div class="card-title">🌙 Teu dia até a cama</div>
      <div class="bs-rail">${items.map((x, i) => {
    const h = new Date(x.at);
    return `<button type="button" class="bs-stop${x.at <= now ? " is-past" : ""}${i === next ? " is-now" : ""}${i === pick ? " is-pick" : ""}" style="--rc:${tobaTimeColor(`${String(h.getHours()).padStart(2, "0")}:${String(h.getMinutes()).padStart(2, "0")}`)}" data-click="bossRail" data-i="${i}" aria-pressed="${i === pick}"><i>${x.icon}</i><b>${bossClockAt(x.at)}</b><span>${short[x.id]}</span></button>`;
  }).join("")}</div>
      <p class="bs-muted"><strong>${items[pick].title}.</strong> ${items[pick].body}${pick === next ? ` Daqui ${bossMin(Math.ceil((items[pick].at - now) / 60000))}.` : ""}</p>
    </section>`;
}

function bossNightHtml(date, target) {
  const n = calcSleepBossNight(healthDb, date, target);
  if (!n) return `<p class="bs-muted">${date >= sleepBossTonight() ? "Essa noite ainda tá rolando. O golpe aparece quando tu acordar." : date === toIsoDate() ? "O relógio ainda não mandou essa noite. Assim que chegar, o golpe sai. ⌚" : "O relógio não mediu essa noite. Dorme com ele no pulso que o golpe conta. ⌚"}</p>`;
  const kind = bossNightKind(n);
  const line = BOSS_LINES[kind][watchMetricDayNum(date) % BOSS_LINES[kind].length];
  const late = Math.abs(n.late) < 1 ? "cravado na hora" : n.late < 0 ? `${bossMin(-n.late)} antes da hora` : `${bossMin(n.late)} depois da hora`;
  const phone = n.phoneSec === null ? "O celular ficou sem leitura" : n.phoneOk ? "Largou o celular antes" : `${Math.max(1, Math.round(n.phoneSec / 60))} min de celular antes de dormir`;
  const row = (icon, name, sub, dmg) => `<div class="bs-blow${dmg ? "" : " is-zero"}"><i>${icon}</i><span><strong>${name}</strong><small>${sub}</small></span><b>${dmg ? `−${dmg}` : "0"}</b></div>`;
  const thieves = calcBossThieves(healthDb, [{ date, target }]).slice(0, 3);
  return `<p class="bs-line">${line}</p>
    <div class="bs-blows">
      ${row("🛌", `Dormiu ${bossClockAt(n.start)}`, late, n.bed)}
      ${row("📵", phone, "Conta a meia hora antes de dormir", n.phone)}
      ${n.crit ? row("💥", "Crítico", "Na hora e sem celular", 5) : ""}
    </div>
    <p class="bs-muted">Dormiu <strong>${bossMin(n.min)}</strong> e tirou <strong>${n.dmg}</strong> de vida.</p>
    ${thieves.length ? `<div class="bs-thieves"><strong>🥷 Quem segurou teu sono</strong>${thieves.map((a) => `<div><span>${escapeHtml(screenAppName(a.pkg))}</span><b>${bossMin(Math.max(1, Math.round(a.sec / 60)))}</b></div>`).join("")}</div>` : ""}`;
}

/* As 7 noites contra a hora: embaixo da linha é tua, em cima é do boss.
 * Escala de 45 min antes a 90 min depois; passou disso, a bolinha para perto da borda. */
function bossChartHtml(week, pick, act) {
  const y = (late) => Math.round(((Math.max(-28, Math.min(75, late)) + 45) / 135) * 100);
  const target = week.target;
  return `<div class="bs-chart" style="--t:${y(0)}%;--g:${y(SLEEP_BOSS_GRACE)}%;--s:${y(SLEEP_BOSS_SCRATCH)}%">
      <div class="bs-axis" aria-hidden="true"><span style="bottom:${y(60)}%">${sleepBossClock(target + 60)}</span><b style="bottom:${y(0)}%">${sleepBossClock(target)}</b></div>
      <div class="bs-cols">${week.nights.map((x) => {
    const kind = x.night ? bossNightKind(x.night) : x.tonight ? "tonight" : x.future ? "future" : "none";
    const dead = kind === "future" || kind === "tonight";
    const label = `Noite de ${bossEve(x.date)}: ${x.night ? `dormiu ${bossClockAt(x.night.start)}, ${x.night.dmg} de dano` : kind === "tonight" ? "é hoje" : kind === "future" ? "ainda não chegou" : "sem relógio"}`;
    const tag = act ? "button" : "div"; // sem ação (folha do degrau) = só desenho
    const attrs = act ? ` type="button" data-click="${act}" data-date="${x.date}"${dead ? " disabled" : ` aria-pressed="${x.date === pick}"`}` : ` role="img"`;
    return `<${tag}${attrs} class="bs-col is-${kind}${x.date === pick ? " is-pick" : ""}" style="--y:${y(x.night ? x.night.late : 0)}%" aria-label="${label}"><span class="bs-plot"><i>${x.night ? BOSS_MARK[kind] : kind === "tonight" ? "🌙" : kind === "future" ? "" : BOSS_MARK.none}</i></span><b>${bossWeekday(x.date)}</b><small>${x.night ? (x.night.dmg ? `−${x.night.dmg}` : "0") : kind === "tonight" ? "hoje" : ""}</small></${tag}>`;
  }).join("")}</div>
    </div>`;
}

function renderBossNights(boss) {
  const w = boss.current;
  const last = bossLastNight(boss);
  const pick = w.nights.some((x) => x.date === bossUi.night && x.date < boss.tonight) ? bossUi.night : last ? last.date : "";
  const thieves = calcBossThieves(healthDb, w.nights.filter((x) => x.night).map((x) => ({ date: x.date, target: w.target })));
  const top = thieves[0];
  return `<section class="card">
      <div class="card-title">⚔️ As noites dessa luta</div>
      ${bossChartHtml(w, pick, "bossNight")}
      <p class="bs-legend"><span class="is-boss">Em cima: terra do boss</span><span class="is-mine">Na linha ou embaixo: tua</span></p>
      ${pick ? `<div class="bs-night"><h3>🌙 ${pick === boss.today ? "Essa noite" : `Noite de ${bossEve(pick)}`}</h3>${bossNightHtml(pick, w.target)}</div>` : `<p class="bs-muted">Nenhum golpe ainda. A primeira noite com relógio aparece aqui. ⌚</p>`}
      ${top && top.n > 1 ? `<p class="bs-verdict is-bad">🥷 O ladrão da semana é o <strong>${escapeHtml(screenAppName(top.pkg))}</strong>: ${bossMin(Math.round(top.sec / 60))} em ${top.n} noites, bem na hora de dormir.</p>` : ""}
    </section>`;
}

// Escada: cada nível é um degrau mais cedo; os derrubados ficam de troféu
function bossStairsHtml(steps, tap) {
  const n = steps.length;
  const tag = tap ? "button" : "div";
  return `<div class="bs-stairs" style="--n:${n}">${steps.map((s, i) => {
    const h = n === 1 ? 60 : Math.round(100 - (i / (n - 1)) * 62);
    const icon = s.final ? "👑" : s.form.icon;
    return `<${tag}${tap ? ` type="button" data-click="bossStep" data-level="${s.level}"` : ""} class="bs-stair is-${s.state}" style="--h:${h}%;--i:${i}" aria-label="Nível ${s.level}, deitar às ${sleepBossClock(s.target)}: ${s.state === "won" ? "vencido" : s.state === "now" ? "é o de agora" : "ainda vem"}"><span class="bs-riser"><i>${s.state === "won" && s.final ? "👑" : icon}</i></span><b>${sleepBossClock(s.target)}</b></${tag}>`;
  }).join("")}</div>`;
}

function renderBossRoad(boss) {
  const w = boss.current;
  const steps = calcBossRoad(boss);
  const from = Number(boss.run.from), goal = Number(boss.plan.goal);
  const lastStep = steps[steps.length - 1];
  const text = w.defend ? "👑 O trono é teu. Cada semana na hora é uma defesa."
    : lastStep && lastStep.state === "next" ? `Vencendo tudo, tu dorme às ${sleepBossClock(lastStep.target)} a partir de ${bossEve(lastStep.start)}.`
      : `Tu começou dormindo às ${sleepBossClock(from)}. Esse é o último degrau: ${sleepBossClock(goal)}.`;
  return `<section class="card">
      <div class="card-title">🪜 Escada até o trono</div>
      ${steps.length ? bossStairsHtml(steps, true) : ""}
      <p class="bs-muted">${text}</p>
      <div class="bs-score"><span><b>${boss.wins}</b> ${boss.wins === 1 ? "boss derrubado" : "bosses derrubados"}</span><span><b>${boss.defends}</b> ${boss.defends === 1 ? "defesa do trono" : "defesas do trono"}</span></div>
    </section>`;
}

// Tocou num degrau: as tentativas daquele nível
function bossStep(el) {
  const boss = calcSleepBoss(healthDb);
  const s = calcBossRoad(boss).find((x) => x.level === Number(el.dataset.level));
  if (!s) return;
  document.getElementById("bossNightTitle").textContent = `${s.form.icon} Nível ${s.level}: ${sleepBossClock(s.target)}`;
  const tries = s.weeks.map((w) => `<div class="bs-try"><h3>${w.won ? "🏆 Derrubado" : w === boss.current ? "⚔️ Luta de agora" : w.measured ? `💨 Fugiu com ${w.left} de vida` : "⌚ Sem relógio"}<small>${bossEve(w.start)} a ${bossEve(w.end)}</small></h3>${bossChartHtml(w, "", "")}</div>`).join("");
  document.getElementById("bossNightBody").innerHTML = `<div class="bs-meet">${bossSprite(s.form, s.state === "won" ? "is-dead" : s.state === "next" ? "is-shadow" : "")}<p><strong>${escapeHtml(s.form.name)}</strong><span>${escapeHtml(s.form.lore)}</span></p></div>
    ${tries || `<p class="bs-muted">Tu chega nele em ${bossEve(s.start)}, se vencer todos antes.</p>`}`;
  openTobaModal("bossNightModal");
}

function renderBossSleep(boss) {
  const sug = calcSleepBossSuggest(healthDb, toIsoDate(), bossBand());
  const p = boss.next || boss.plan;
  const gain = calcBossGain(healthDb, boss);
  return `<section class="card">
      <div class="card-title">😴 Teu sono hoje</div>
      ${bossSleepHtml(sug, false)}
      ${gain === null ? "" : `<p class="bs-muted">${gain > 0 ? `💪 Desde que a luta começou, são <strong>${bossMin(gain)} a mais</strong> por noite. Sono tomado de volta do boss.` : gain < 0 ? `Desde que a luta começou, são ${bossMin(-gain)} a menos por noite. Foca no 📵, é ele que destrava.` : "Desde que a luta começou, teu sono tá igual. Foca no 📵, é ele que destrava."}</p>`}
      <p class="bs-muted">${p.wake ? `🎯 Meta: dormir às <strong>${sleepBossClock(p.goal)}</strong> e acordar às <strong>${sleepBossClock(p.wake)}</strong>.${boss.next ? ` Entra no próximo nível, dia ${bossDay(watchMetricAddDays(boss.next.at, -1))}.` : ""}` : "🎯 Falta tu me dizer que horas quer acordar e quanto quer dormir. A luta continua de onde tá."}</p>
      <button type="button" class="btn ${p.wake ? "btn-secondary" : "btn-primary"} btn-block" data-click="bossPage" data-v="1">${p.wake ? "🎯 Rever minha meta" : "🎯 Montar meu treino de sono"}</button>
    </section>`;
}

function renderBossArmor() {
  const on = (healthDb.sleepBoss && healthDb.sleepBoss.armor) || {};
  const n = BOSS_ARMOR.filter((x) => on[x.id]).length;
  return `<section class="card">
      <div class="card-title">🛡️ Armadura contra o celular</div>
      <p class="bs-muted">${n === BOSS_ARMOR.length ? "Armadura completa. Ela luta por ti toda noite. 😎" : "Configura uma vez e ela luta por ti toda noite."}</p>
      <div class="bs-gear">${BOSS_ARMOR.map((x) => `<button type="button" class="bs-piece${on[x.id] ? " is-on" : ""}" data-click="bossPiece" data-id="${x.id}"><i>${x.icon}</i><strong>${x.name}</strong><small>${on[x.id] ? "Equipada ✓" : "Equipar"}</small></button>`).join("")}</div>
    </section>`;
}

function bossPiece(el) {
  const x = BOSS_ARMOR.find((a) => a.id === el.dataset.id);
  const on = Boolean(((healthDb.sleepBoss && healthDb.sleepBoss.armor) || {})[x.id]);
  document.getElementById("bossArmorTitle").textContent = `${x.icon} ${x.name}`;
  document.getElementById("bossArmorBody").innerHTML = `<ol class="bs-how">${x.steps.map((s) => `<li>${s}</li>`).join("")}</ol>`;
  const btn = document.getElementById("bossArmorBtn");
  btn.dataset.id = x.id;
  btn.textContent = on ? "↩ Tirar" : "🛡️ Equipei";
  btn.className = `btn ${on ? "btn-secondary" : "btn-primary"}`;
  openTobaModal("bossArmorModal");
}

function renderBossOptions() {
  const on = !(healthDb.sleepBoss && healthDb.sleepBoss.alerts === false);
  return `<section class="card">
      <label class="check-row"><span>🔔 Avisos de noite</span><input type="checkbox" data-change="bossAlerts"${on ? " checked" : ""} /></label>
      <a class="btn btn-secondary btn-block" href="TobaHealth-Despertador.html">⏰ Despertador com desafio</a>
      <button type="button" class="btn btn-secondary btn-block" data-click="bossRestart">🔁 Recomeçar do nível 1</button>
    </section>`;
}

function renderBoss() {
  const el = document.getElementById("bossBody");
  const now = Date.now();
  const boss = calcSleepBoss(healthDb);
  const fight = Boolean(boss.current) && !bossUi.page;
  const view = fight ? "luta" : `p${bossUi.page || 1}`;
  const open = el.dataset.view === view ? [...el.querySelectorAll("details")].map((d) => d.open) : [];
  // passou da hora do 📵: a tela apaga e só fala de cama
  const dark = fight && !bossUi.peek && calcBossNow(boss, now).phase !== "day";
  document.body.classList.toggle("bs-dark", dark);
  if (fight && !dark && !bossUi.hit) {
    const last = bossLastNight(boss);
    if (last && last.night.dmg && last.date > bossSeen()) { bossUi.hit = last.date; bossMarkSeen(last.date); clearTimeout(bossUi.hitTimer); bossUi.hitTimer = setTimeout(() => { bossUi.hit = ""; }, 2600); }
  }
  el.dataset.view = view;
  el.innerHTML = !fight ? renderBossWizard(bossUi.restart ? { ...boss, current: null, run: null, plan: boss.plan } : boss)
    : dark ? `${renderBossStage(boss, now)}<button type="button" class="btn btn-secondary btn-block bs-peek" data-click="bossPeek">Ver a luta mesmo assim</button>`
      : renderBossStage(boss, now) + renderBossNights(boss) + renderBossRail(boss, now) + renderBossRoad(boss) + renderBossSleep(boss) + renderBossArmor() + renderBossOptions();
  el.querySelectorAll("details").forEach((d, i) => { d.open = Boolean(open[i]); });
  // escada comprida rola de lado: começa no degrau de agora
  const step = el.querySelector(".bs-stair.is-now");
  if (step) step.parentElement.scrollLeft = step.offsetLeft - step.offsetWidth * 2;
}

// Dado novo do relógio ou o minuto virando: não troca a tela debaixo do dedo de quem tá escolhendo a hora
function bossRefresh() {
  const at = document.activeElement;
  if (at && at.matches("#bossBody input[type=time]")) return;
  if (bossUi.hit) return;
  const key = at && at.closest("#bossBody") && at.dataset.click ? ["click", "date", "level", "i", "id", "v"].map((k) => (at.dataset[k] ? `[data-${k}="${at.dataset[k]}"]` : "")).join("") : "";
  renderBoss();
  const back = key && document.querySelector(`#bossBody ${key}`);
  if (back) back.focus({ preventScroll: true });
}

function bossNight(el) {
  bossUi.night = el.dataset.date;
  renderBoss();
  const col = document.querySelector(`.bs-col[data-date="${bossUi.night}"]`);
  if (col) col.focus({ preventScroll: true });
}

function bossRail(el) {
  bossUi.rail = Number(el.dataset.i);
  renderBoss();
  const stop = document.querySelector(`.bs-stop[data-i="${bossUi.rail}"]`);
  if (stop) stop.focus({ preventScroll: true });
}

// Cutucou o boss: o último golpe de novo
function bossReplay() {
  const last = bossLastNight(calcSleepBoss(healthDb));
  if (!last || !last.night.dmg) { tobaToast("😏 Ele nem sentiu. O golpe sai é na cama."); return; }
  clearTimeout(bossUi.hitTimer);
  bossUi.hit = last.date;
  renderBoss();
  bossUi.hitTimer = setTimeout(() => { bossUi.hit = ""; }, 2600);
}

function bossPeek() {
  bossUi.peek = true;
  renderBoss();
}

function bossArmor(el) {
  const id = el.dataset.id;
  const ok = bossCommit((sb) => { const armor = { ...(sb.armor || {}) }; if (armor[id]) delete armor[id]; else armor[id] = 1; sb.armor = armor; });
  if (!ok) return;
  closeTobaModal("bossArmorModal");
  tobaSaved();
  renderBoss();
}

function bossAlerts(el) {
  const on = el.checked;
  if (bossCommit((sb) => { if (on) delete sb.alerts; else sb.alerts = false; })) { tobaSaved(); if (on) bossAskNotify(); }
  renderBoss();
}

// Só abre os 3 passos: a luta de agora continua valendo até tocar em Começar
function bossRestart() {
  bossUi.page = 1;
  bossUi.restart = true;
  bossUi.touched = false;
  bossUi.alerts = healthDb.sleepBoss.alerts !== false;
  renderBoss();
  window.scrollTo(0, 0);
}

tobaActions({
  bossPage, bossRetarget, bossWakeOther, bossBandPick,
  bossWake: (el) => bossSet("wake", Number(el.dataset.v) + 720),
  bossNeed: (el) => bossSet("need", Number(el.dataset.v)),
  bossPace: (el) => bossSet("pace", Number(el.dataset.v)),
  bossFrom: (el) => bossSet("from", Math.min(1080, Math.max(480, bossUi.from + Number(el.dataset.n)))),
  bossStart, bossNight, bossRail, bossStep, bossPiece, bossReplay, bossPeek, bossUndo, bossArmor, bossAlerts, bossRestart, bossSetupAlerts: (el) => { bossUi.alerts = el.checked; },
});

// relogio.js e screen-core.js avisam quando chega dado novo
function watchPageRefresh() { bossRefresh(); }
function screenOnData() { bossRefresh(); }

document.addEventListener("DOMContentLoaded", () => {
  renderBoss();
  watchAutoPull();
  bossUi.timer = setInterval(() => { if (!document.hidden && !bossUi.page && healthDb.sleepBoss) bossRefresh(); }, 60000);
});
