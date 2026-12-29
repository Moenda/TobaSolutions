/* =====================================================================
 * Toba Health · 👿 Boss do Sono (v2.58) · tela
 * Pedido do Rafa: "VAMO DERROTAR O BOSS DO SONO". Campanha que adianta a hora de
 * deitar aos poucos; o sono do ⌚ relógio e o 📱 Toba Screen dão o dano no boss.
 * Contas puras em health-metrics.js (calcSleepBoss e cia). Aqui só tela e gravação de
 *   TOBA_HEALTH_DB.sleepBoss = { v: 1, runs: [{ start, from, goal, end?, step?, wake?, need?, adj? }], alerts?: false, armor?: { id: 1 }, band? }
 * v2.67: o começo virou 3 passos (teu sono hoje › tua meta › teu treino) e dá pra rever a meta sem largar a luta.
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
const bossUi = { page: 0, touched: false, from: 0, wake: 0, need: 0, awake: 0, pace: 20, alerts: true, timer: null };

const bossMin = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`; };
const bossClockAt = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const bossSprite = (form, cls = "") => `<div class="bs-sprite ${cls}" style="--hue:${form.hue}deg">${rpgBossSvg("lich")}</div>`;

function bossSave() {
  saveHealthDb();
  // reagenda os avisos do Android já com a hora nova
  if (typeof syncRoutineAlerts === "function") syncRoutineAlerts(readRoutineDbRaw());
}

/* ---------------- Passo a passo: teu sono › tua meta › teu treino ---------------- */

const bossBand = () => (healthDb.sleepBoss && healthDb.sleepBoss.band) || bossUi.band || "";
const bossGoal = () => sleepBossGoal(bossUi.wake, bossUi.need, bossUi.awake);
const bossDay = (iso) => isoToBrDate(iso).slice(0, 5);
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
  const split = full && st.work && st.off ? `<div class="kv-list">
      <div class="kv-row"><span>💼 Dia de semana</span><strong>${bossMin(Math.round(st.work.min))}</strong></div>
      <div class="kv-row"><span>🛋️ Sábado e domingo</span><strong>${bossMin(Math.round(st.off.min))}</strong></div></div>` : "";
  const nights = full ? `<details class="bs-armor"><summary>👀 Ver as ${st.nights} noites da conta</summary>
      <div class="bs-list">${st.list.map((x) => `<div><span>${"DSTQQSS"[new Date(`${x.date}T12:00:00`).getDay()]} ${bossDay(x.date)}</span><span>${sleepBossClock(x.bed)} às ${sleepBossClock(x.wake)}</span><b>${bossMin(Math.round(x.min))}</b></div>`).join("")}</div>
      <p class="bs-muted">A data é a do dia em que acordou. Cochilo de tarde não entra. Noite sem relógio também não.</p></details>` : "";
  return `<div class="bs-avg"><b>${bossMin(min)}</b><span>de sono por noite, na média das últimas ${st.nights} noites</span></div>
    <div class="toba-stats is-2">
      <div class="toba-stat is-center"><span class="toba-stat-label">😴 Pega no sono</span><span class="toba-stat-value">${sleepBossClock(st.bed)}</span></div>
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
  const row = (icon, title, body, at) => `<div class="bs-rit"><span class="bs-rit-icon">${icon}</span><span class="bs-rit-text"><strong>${title}</strong><small>${body}</small></span><b>${at}</b></div>`;
  return `${plan.length ? `<div class="bs-verdict is-good"><strong>🌙 ${fought ? "Próxima" : "Primeira"} meta: deitar às ${sleepBossClock(plan[0].target)}</strong>
        <p>Em ${plan.length} ${plan.length === 1 ? "semana" : "semanas"} tu chega nas ${sleepBossClock(goal)}, dormindo ${bossMin(last.sleep)}.</p></div>
      <h3 class="bs-q">🏃 Qual ritmo?</h3>
      <div class="bs-chips">${BOSS_PACES.map((x) => `<button type="button" class="chip-btn${x === pace ? " is-on" : ""}" aria-pressed="${x === pace}" data-click="bossPace" data-v="${x.step}">${x.label}</button>`).join("")}</div>
      <p class="bs-muted">${pace.hint}. Perdeu a semana? Repete o nível, sem castigo.</p>
      <details class="bs-armor"><summary>🗺️ Ver semana por semana</summary><div class="bs-list">${plan.map((x) => `<div><span>Semana ${x.level}</span><span>deita ${sleepBossClock(x.target)}</span><b>${bossMin(x.sleep)} de sono</b></div>`).join("")}</div></details>`
    : `<div class="bs-verdict is-good"><strong>🛡️ Tu já dorme na hora boa!</strong><p>O treino aqui é defender o trono: deitar até ${sleepBossClock(goal)} toda noite.</p></div>`}
    <h3 class="bs-q">📋 Teu treino de todo dia</h3>
    ${row("⏰", "Levantar", "Todo dia na mesma hora, até no sábado. Abre a janela e pega luz.", sleepBossClock(bossUi.wake))}
    ${row("☕", "Último café", "Depois disso, só descafeinado.", sleepBossClock(Math.max(0, goal - 600)))}
    ${row("🚴", "Treino acabado", "Corpo precisa esfriar pra dormir.", sleepBossClock(goal - 150))}
    ${row("📵", "Celular longe da cama", "Meia hora antes de deitar.", "30 min")}
    ${c ? "" : `<label class="check-row"><span>🔔 Me avisa de noite (1 h antes, 30 min antes e na hora)</span><input type="checkbox" data-change="bossSetupAlerts"${bossUi.alerts ? " checked" : ""} /></label>`}
    ${fought ? `<p class="bs-muted">⚔️ Tua luta de agora continua igual. ${start > c.start ? `A meta nova entra no próximo nível, dia ${bossDay(watchMetricAddDays(start, -1))}.` : ""}</p>` : ""}`;
}

const BOSS_PAGES = ["", "😴 Teu sono hoje", "🎯 Tua meta", "🏋️ Teu treino de sono"];

function renderBossWizard(boss) {
  const page = bossUi.page || 1;
  const sug = bossFill(boss);
  const body = page === 1 ? bossPageSleep(sug) : page === 2 ? bossPageGoal(sug) : bossPagePlan(boss);
  const back = page > 1 ? `<button type="button" class="btn btn-secondary" data-click="bossPage" data-v="${page - 1}">‹ Voltar</button>`
    : boss.current ? `<button type="button" class="btn btn-secondary" data-click="bossPage" data-v="0">‹ Voltar pra luta</button>` : "";
  const next = page < 3 ? `<button type="button" class="btn btn-primary" data-click="bossPage" data-v="${page + 1}">${page === 1 ? "Escolher minha meta ›" : "Montar meu treino ›"}</button>`
    : boss.current ? `<button type="button" class="btn btn-primary" data-click="bossRetarget">✅ Usar essa meta</button>`
      : `<button type="button" class="btn btn-primary" data-click="bossStart">⚔️ Começar o treino</button>`;
  return `<section class="card">
      <div class="bs-dots" aria-label="Passo ${page} de 3">${[1, 2, 3].map((n) => `<i class="${n <= page ? "is-on" : ""}"></i>`).join("")}</div>
      <h2 class="bs-title">${BOSS_PAGES[page]}</h2>
      ${body}
      <div class="bs-nav">${back}${next}</div>
    </section>
    ${page === 1 && !boss.current ? `<section class="card bs-stage">${bossSprite(SLEEP_BOSS_FINAL)}<p class="bs-lore">💀 Esse aí rouba tuas horas, um Short por vez. Bora tomar elas de volta.</p></section>` : ""}`;
}

function bossPage(el) {
  bossUi.page = Number(el.dataset.v);
  if (!bossUi.page) bossUi.touched = false;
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
  if (healthDb.sleepBoss) { healthDb.sleepBoss.band = bossUi.band; saveHealthDb(); }
  renderBoss();
}

function bossStart() {
  const sb = healthDb.sleepBoss && typeof healthDb.sleepBoss === "object" ? healthDb.sleepBoss : { v: 1 };
  if (!Array.isArray(sb.runs)) sb.runs = [];
  if (sb.runs.some((r) => r && !r.end)) return;
  const goal = bossGoal();
  sb.runs.push({ start: sleepBossTonight(), from: Math.max(goal, bossUi.from), goal, step: bossUi.pace, wake: bossUi.wake, need: bossUi.need });
  if (bossUi.alerts) delete sb.alerts; else sb.alerts = false;
  if (bossUi.band) sb.band = bossUi.band;
  healthDb.sleepBoss = sb;
  bossUi.page = 0;
  bossUi.touched = false;
  bossSave();
  if (bossUi.alerts) bossAskNotify();
  renderBoss();
  window.scrollTo(0, 0);
}

// Meta nova com a luta rolando: nada do que já foi lutado muda
function bossRetarget() {
  const boss = calcSleepBoss(healthDb);
  if (!boss.current) return;
  const res = sleepBossRetarget(boss, { from: bossUi.from, goal: bossGoal(), step: bossUi.pace, wake: bossUi.wake, need: bossUi.need });
  healthDb.sleepBoss.runs = healthDb.sleepBoss.runs.map((r) => (r === boss.run ? res.run : r));
  bossUi.page = 0;
  bossUi.touched = false;
  bossSave();
  renderBoss();
  window.scrollTo(0, 0);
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

const BOSS_MARK = { crit: "💥", bed: "⚔️", scratch: "🩹", phone: "📵", miss: "✗", none: "–" };

function renderBossStage(boss) {
  const w = boss.current;
  const nights = w.nights.map((x) => {
    const kind = bossNightKind(x.night);
    const wd = "DSTQQSS"[new Date(`${watchMetricAddDays(x.date, -1)}T12:00:00`).getDay()];
    const mark = x.tonight ? "🌙" : x.future ? "·" : BOSS_MARK[kind];
    return `<button type="button" class="bs-night is-${x.tonight ? "tonight" : x.future ? "future" : kind}" data-click="bossNight" data-date="${x.date}"${x.future ? " disabled" : ""} aria-label="Noite de ${isoToBrDate(watchMetricAddDays(x.date, -1))}"><b>${wd}</b><i>${mark}</i><small>${x.night ? `−${x.night.dmg}` : ""}</small></button>`;
  }).join("");
  const nightsLeft = w.nights.filter((x) => x.future).length;
  const status = w.won
    ? `Derrotado! Segura essa hora até o nível virar. 🏆`
    : `Falta <strong>${w.left}</strong> de vida e ${nightsLeft} ${nightsLeft === 1 ? "noite" : "noites"}.${nightsLeft * 20 < w.left ? " Esse escapa, mas cada golpe treina o próximo." : ""}`;
  return `<section class="card bs-stage${w.won ? " is-won" : ""}">
      <div class="bs-level">${w.defend ? "🛡️ DEFESA DO TRONO" : w.final ? "🔥 NÍVEL FINAL" : `NÍVEL ${w.level}`}</div>
      ${bossSprite(w.form, w.won ? "is-dead" : "")}
      <h2 class="bs-name">${w.form.icon} ${escapeHtml(w.form.name)}</h2>
      <p class="bs-lore">${escapeHtml(w.form.lore)}</p>
      <div class="bs-hp" role="img" aria-label="Vida do boss: ${w.left} de ${SLEEP_BOSS_HP}"><b style="width:${(w.left / SLEEP_BOSS_HP) * 100}%"></b><span>${w.left} / ${SLEEP_BOSS_HP}</span></div>
      <div class="bs-week">${nights}</div>
      <p class="bs-muted">${status}</p>
      ${w.soft ? `<p class="bs-muted">🐢 Passo menor nesse nível: só 10 minutos.</p>` : ""}
    </section>`;
}

function renderBossTonight(boss, now) {
  const items = calcSleepBossRitual(boss);
  const next = items.find((x) => x.at > now);
  const wake = Number(boss.plan.wake) || 0;
  const left = next ? Math.round((next.at - now) / 60000) : 0;
  // Cor pela hora, do minuto do dia do passo
  const color = (min) => tobaTimeColor(`${String(Math.floor((((min % 1440) + 1440) % 1440) / 60)).padStart(2, "0")}:${String((((min % 1440) + 1440) % 1440) % 60).padStart(2, "0")}`);
  const row = (icon, title, sub, clock, rc, cls = "") => `<div class="toba-row bs-rit${cls}" style="--rc:${rc}">
      <span class="toba-row-icon">${icon}</span>
      <span class="toba-row-body"><span class="toba-row-name">${title}</span><span class="toba-row-sub">${sub}</span></span>
      <span class="toba-row-num"><b>${clock}</b></span></div>`;
  const rows = items.map((x) => {
    const at = new Date(x.at);
    return row(x.icon, x.title, x === next ? `Daqui ${bossMin(left)}` : x.body, bossClockAt(x.at), color(at.getHours() * 60 + at.getMinutes()), `${x.at <= now ? " is-past" : ""}${x === next ? " is-now" : ""}`);
  }).join("");
  return `<section class="card">
      <div class="card-title">🌙 Plano de hoje</div>
      <div class="bs-rits">${rows}
      ${wake ? row("⏰", "Levantar amanhã", "Abre a janela e pega luz. Acorda o corpo e ajuda na noite seguinte.", sleepBossClock(wake), color(wake)) : ""}</div>
      ${next ? "" : `<p class="bs-now">🛌 Passou da hora! Apaga essa tela e deita. O Cloba cuida do resto. 😴</p>`}
    </section>`;
}

function renderBossSleep(boss) {
  const sug = calcSleepBossSuggest(healthDb, toIsoDate(), bossBand());
  const p = boss.next || boss.plan;
  return `<section class="card">
      <div class="card-title">😴 Teu sono hoje</div>
      ${bossSleepHtml(sug, false)}
      <p class="bs-muted">${p.wake ? `🎯 Meta: dormir às <strong>${sleepBossClock(p.goal)}</strong> e acordar às <strong>${sleepBossClock(p.wake)}</strong>.${boss.next ? ` Entra no próximo nível, dia ${bossDay(watchMetricAddDays(boss.next.at, -1))}.` : ""}` : "🎯 Falta tu me dizer que horas quer acordar e quanto quer dormir. A luta continua de onde tá."}</p>
      <button type="button" class="btn ${p.wake ? "btn-secondary" : "btn-primary"} btn-block" data-click="bossPage" data-v="1">${p.wake ? "🎯 Rever minha meta" : "🎯 Montar meu treino de sono"}</button>
    </section>`;
}

function bossNightHtml(date, target) {
  const n = calcSleepBossNight(healthDb, date, target);
  if (!n) return `<p class="bs-muted">O relógio não mediu essa noite. Dorme com ele no pulso que o golpe conta. ⌚</p>`;
  const kind = bossNightKind(n);
  const line = BOSS_LINES[kind][watchMetricDayNum(date) % BOSS_LINES[kind].length];
  const late = n.late <= 0 ? (n.late < 0 ? `${bossMin(-n.late)} antes` : "cravado") : `${bossMin(n.late)} depois`;
  const spy = calcSleepBossPhone(healthDb, Math.min(sleepBossAt(date, target) - SLEEP_BOSS_PHONE_WIN * 60000, n.start - SLEEP_BOSS_PHONE_WIN * 60000), n.start);
  const thieves = spy ? spy.apps.filter((a) => a.sec >= 60).slice(0, 3) : [];
  const phone = n.phoneSec === null ? "sem leitura" : n.phoneOk ? "largou ✓" : `${Math.max(1, Math.round(n.phoneSec / 60))} min de uso`;
  return `<p class="bs-line">${line}</p>
    <div class="kv-list">
      <div class="kv-row"><span>💥 Dano</span><strong>${n.dmg}</strong></div>
      <div class="kv-row"><span>🛌 Dormiu</span><strong>${bossClockAt(n.start)} (${late})</strong></div>
      <div class="kv-row"><span>📵 Meia hora antes</span><strong>${phone}</strong></div>
      <div class="kv-row"><span>😴 Tempo de sono</span><strong>${bossMin(n.min)}</strong></div>
    </div>
    ${thieves.length ? `<div class="bs-thieves"><strong>🥷 Quem roubou teu sono, da hora do 📵 até dormir</strong>${thieves.map((a) => `<div><span>${escapeHtml(screenAppName(a.pkg))}</span><b>${bossMin(Math.round(a.sec / 60))}</b></div>`).join("")}</div>` : ""}`;
}

function renderBossLast(boss) {
  const all = boss.weeks.filter((w) => w.run === boss.run).flatMap((w) => w.nights.filter((x) => x.night).map((x) => ({ date: x.date, target: w.target })));
  const last = all[all.length - 1];
  if (!last) return "";
  const title = last.date === boss.today ? "essa noite" : `noite de ${isoToBrDate(watchMetricAddDays(last.date, -1)).slice(0, 5)}`;
  return `<section class="card"><div class="card-title">⚔️ Última luta: ${title}</div>${bossNightHtml(last.date, last.target)}</section>`;
}

function renderBossMap(boss) {
  const w = boss.current;
  const from = Number(boss.run.from), goal = Number(boss.plan.goal);
  const held = w.defend || (w.won && w.final) ? goal : w.won ? w.target : [...boss.weeks].reverse().filter((x) => x.run === boss.run && x.won).map((x) => x.target)[0] ?? from;
  const pct = from > goal ? Math.round(((from - held) / (from - goal)) * 100) : 100;
  // média de sono: 14 noites antes da campanha x as últimas 7 dela
  const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const before = [];
  for (let i = 1; i <= 14; i++) { const s = sleepBossSleep(healthDb, watchMetricAddDays(boss.run.start, -i)); if (s) before.push(Number(s.min) || 0); }
  const nights = boss.weeks.filter((x) => x.run === boss.run).flatMap((x) => x.nights).filter((x) => x.night).slice(-7);
  const a = avg(before), b = avg(nights.map((x) => x.night.min));
  const diff = a !== null && b !== null && before.length >= 3 && nights.length >= 3 ? Math.round(b - a) : null;
  return `<section class="card">
      <div class="card-title">🗺️ Caminho até o trono</div>
      <div class="bs-path"><span>${sleepBossClock(from)}</span><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><span>${sleepBossClock(goal)} 👑</span></div>
      <div class="toba-stats is-3">
        <div class="toba-stat is-center"><span class="toba-stat-label">Vitórias</span><span class="toba-stat-value">${boss.wins}</span></div>
        <div class="toba-stat is-center"><span class="toba-stat-label">Defesas</span><span class="toba-stat-value">${boss.defends}</span></div>
        <div class="toba-stat is-center"><span class="toba-stat-label">Sono/noite</span><span class="toba-stat-value">${diff === null ? "--" : `${diff >= 0 ? "+" : "−"}${bossMin(Math.abs(diff))}`}</span></div>
      </div>
      <p class="bs-muted">${diff === null ? "Com umas noites de luta eu te conto quanto sono tu já recuperou." : diff > 0 ? "Isso é sono que tu tomou de volta do boss. 💪" : "O sono ainda não subiu. Foca no 📵, é ele que destrava."}</p>
    </section>`;
}

function renderBossArmor() {
  const on = (healthDb.sleepBoss && healthDb.sleepBoss.armor) || {};
  const n = BOSS_ARMOR.filter((x) => on[x.id]).length;
  return `<section class="card">
      <div class="card-title">🛡️ Armadura contra o celular (${n}/${BOSS_ARMOR.length})</div>
      <p class="bs-muted">Configura uma vez e ela luta por ti toda noite.</p>
      ${BOSS_ARMOR.map((x) => `<details class="bs-armor${on[x.id] ? " is-on" : ""}"><summary><span>${on[x.id] ? "✅" : x.icon}</span> ${x.name}</summary>
        <ol>${x.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
        <button type="button" class="btn ${on[x.id] ? "btn-secondary" : "btn-primary"} btn-sm" data-click="bossArmor" data-id="${x.id}">${on[x.id] ? "↩ Tirar" : "✅ Equipei"}</button></details>`).join("")}
    </section>`;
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
  const boss = calcSleepBoss(healthDb);
  const view = !boss.current || bossUi.page ? `p${bossUi.page || 1}` : "luta";
  const open = el.dataset.view === view ? [...el.querySelectorAll("details")].map((d) => d.open) : [];
  el.dataset.view = view;
  el.innerHTML = view !== "luta" ? renderBossWizard(boss) : renderBossStage(boss) + renderBossTonight(boss, Date.now()) + renderBossSleep(boss) + renderBossLast(boss) + renderBossMap(boss) + renderBossArmor() + renderBossOptions();
  el.querySelectorAll("details").forEach((d, i) => { d.open = Boolean(open[i]); });
}

function bossNight(el) {
  const boss = calcSleepBoss(healthDb);
  const date = el.dataset.date;
  document.getElementById("bossNightTitle").textContent = `🌙 Noite de ${isoToBrDate(watchMetricAddDays(date, -1)).slice(0, 5)}`;
  document.getElementById("bossNightBody").innerHTML = bossNightHtml(date, boss.current.target);
  openTobaModal("bossNightModal");
}

function bossArmor(el) {
  const armor = { ...(healthDb.sleepBoss.armor || {}) };
  if (armor[el.dataset.id]) delete armor[el.dataset.id]; else armor[el.dataset.id] = 1;
  healthDb.sleepBoss.armor = armor;
  saveHealthDb();
  renderBoss();
}

function bossAlerts(el) {
  if (el.checked) { delete healthDb.sleepBoss.alerts; bossAskNotify(); } else healthDb.sleepBoss.alerts = false;
  bossSave();
}

async function bossRestart() {
  const ok = await showPageMessage("A campanha de agora termina aqui e tu volta pro nível 1. Pra só trocar a meta, usa o 🎯 Rever minha meta. O que já ganhou (XP, troféus, bosses derrotados) continua teu.", { title: "Recomeçar?", icon: "🔁", confirm: true, confirmLabel: "Recomeçar" });
  if (!ok) return;
  const runs = healthDb.sleepBoss.runs;
  const tonight = sleepBossTonight();
  // campanha que nem teve a 1ª noite some; as outras ficam no histórico (o XP sai delas)
  healthDb.sleepBoss.runs = runs.filter((r) => r.end || r.start < tonight).map((r) => (r.end ? r : { ...r, end: watchMetricAddDays(tonight, -1) }));
  bossUi.page = 1;
  bossUi.touched = false;
  bossUi.alerts = healthDb.sleepBoss.alerts !== false;
  bossSave();
  renderBoss();
}

tobaActions({
  bossPage, bossRetarget, bossWakeOther, bossBandPick,
  bossWake: (el) => bossSet("wake", Number(el.dataset.v) + 720),
  bossNeed: (el) => bossSet("need", Number(el.dataset.v)),
  bossPace: (el) => bossSet("pace", Number(el.dataset.v)),
  bossFrom: (el) => bossSet("from", Math.min(1080, Math.max(480, bossUi.from + Number(el.dataset.n)))),
  bossStart, bossNight, bossArmor, bossAlerts, bossRestart, bossSetupAlerts: (el) => { bossUi.alerts = el.checked; },
});

// relogio.js e screen-core.js avisam quando chega dado novo
function watchPageRefresh() { renderBoss(); }
function screenOnData() { renderBoss(); }

document.addEventListener("DOMContentLoaded", () => {
  renderBoss();
  watchAutoPull();
  bossUi.timer = setInterval(() => { if (!document.hidden && !bossUi.page && healthDb.sleepBoss) renderBoss(); }, 60000);
});
