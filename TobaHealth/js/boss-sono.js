/* =====================================================================
 * Toba Health · 👿 Boss do Sono (v2.58) · tela
 * Pedido do Rafa: "VAMO DERROTAR O BOSS DO SONO". Campanha que adianta a hora de
 * deitar aos poucos; o sono do ⌚ relógio e o 📱 Toba Screen dão o dano no boss.
 * Contas puras em health-metrics.js (calcSleepBoss e cia). Aqui só tela e gravação de
 *   TOBA_HEALTH_DB.sleepBoss = { v: 1, runs: [{ start, from, goal, end? }], alerts?: false, armor?: { id: 1 } }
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

const bossUi = { from: null, goal: null, alerts: true, timer: null };

const bossMin = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`; };
const bossClockAt = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const bossSprite = (form, cls = "") => `<div class="bs-sprite ${cls}" style="--hue:${form.hue}deg">${rpgBossSvg("lich")}</div>`;

function bossSave() {
  saveHealthDb();
  // reagenda os avisos do Android já com a hora nova
  if (typeof syncRoutineAlerts === "function") syncRoutineAlerts(readRoutineDbRaw());
}

/* ---------------- Começo da campanha ---------------- */

function renderBossSetup() {
  const sug = calcSleepBossSuggest(healthDb);
  if (bossUi.from === null) { bossUi.from = sug.from; bossUi.goal = sug.goal; }
  const step = (key, label, hint) => `<div class="bs-step">
      <span><strong>${label}</strong><small>${hint}</small></span>
      <span class="bs-stepper">
        <button type="button" class="round-btn" data-click="bossStep" data-key="${key}" data-n="-10" aria-label="10 minutos antes">−</button>
        <b>${sleepBossClock(bossUi[key])}</b>
        <button type="button" class="round-btn" data-click="bossStep" data-key="${key}" data-n="10" aria-label="10 minutos depois">+</button>
      </span></div>`;
  const levels = Math.ceil((bossUi.from - bossUi.goal) / SLEEP_BOSS_STEP);
  return `<section class="card bs-stage">
      ${bossSprite(SLEEP_BOSS_FINAL)}
      <h2 class="bs-name">💀 Lich da Insônia</h2>
      <p class="bs-lore">Ele rouba tuas horas um Short por vez. Bora tomar elas de volta, 20 minutos por nível.</p>
    </section>
    <section class="card">
      ${step("from", "🕐 Hoje tu dorme", sug.measured ? `Tirado de ${sug.nights} noites do relógio` : "Chuta mais ou menos, dá pra ajustar")}
      ${step("goal", "🏁 Quer chegar em", "Tua hora de acordar menos a meta de sono")}
      <label class="check-row"><span>🔔 Me avisa de noite (1 h antes, 30 min antes e na hora)</span><input type="checkbox" data-change="bossSetupAlerts"${bossUi.alerts ? " checked" : ""} /></label>
      <p class="bs-muted">${levels > 0 ? `São <strong>${levels} ${levels === 1 ? "nível" : "níveis"}</strong>. A primeira meta é deitar <strong>${sleepBossClock(Math.max(bossUi.goal, bossUi.from - SLEEP_BOSS_STEP))}</strong>.` : "Tu já dorme na hora boa. A luta aqui é defender o trono! 🛡️"}</p>
      <button type="button" class="btn btn-primary btn-block" data-click="bossStart">⚔️ Começar a luta hoje</button>
    </section>`;
}

function bossStep(el) {
  const next = bossUi[el.dataset.key] + Number(el.dataset.n);
  if (el.dataset.key === "goal") bossUi.goal = Math.min(bossUi.from, Math.max(480, next));
  else bossUi.from = Math.min(1080, Math.max(bossUi.goal, next));
  renderBoss();
}

function bossStart() {
  const sb = healthDb.sleepBoss && typeof healthDb.sleepBoss === "object" ? healthDb.sleepBoss : { v: 1 };
  if (!Array.isArray(sb.runs)) sb.runs = [];
  if (sb.runs.some((r) => r && !r.end)) return;
  sb.runs.push({ start: sleepBossTonight(), from: bossUi.from, goal: bossUi.goal });
  if (bossUi.alerts) delete sb.alerts; else sb.alerts = false;
  healthDb.sleepBoss = sb;
  bossSave();
  if (bossUi.alerts) bossAskNotify();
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
  const left = next ? Math.round((next.at - now) / 60000) : 0;
  const rows = items.map((x) => `<div class="bs-rit${x.at <= now ? " is-past" : ""}${x === next ? " is-next" : ""}">
      <span class="bs-rit-icon">${x.icon}</span>
      <span class="bs-rit-text"><strong>${x.title}</strong><small>${x === next ? `Daqui ${bossMin(left)}` : x.body}</small></span>
      <b>${bossClockAt(x.at)}</b></div>`).join("");
  return `<section class="card">
      <div class="card-title">🌙 Plano de hoje</div>
      ${rows}
      ${next ? "" : `<p class="bs-now">🛌 Passou da hora! Apaga essa tela e deita. O Cloba cuida do resto. 😴</p>`}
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
  const { from, goal } = boss.run;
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
        <div class="toba-stat is-center"><span class="toba-stat-label">Derrotados</span><span class="toba-stat-value">${boss.wins}</span></div>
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
      <button type="button" class="btn btn-secondary btn-block" data-click="bossRestart">🔁 Mudar os horários e recomeçar</button>
    </section>`;
}

function renderBoss() {
  const el = document.getElementById("bossBody");
  const boss = calcSleepBoss(healthDb);
  if (!boss.current) { el.innerHTML = renderBossSetup(); return; }
  const open = [...el.querySelectorAll("details")].map((d) => d.open);
  el.innerHTML = renderBossStage(boss) + renderBossTonight(boss, Date.now()) + renderBossLast(boss) + renderBossMap(boss) + renderBossArmor() + renderBossOptions();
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
  const ok = await showPageMessage("A campanha de agora termina aqui e tu escolhe os horários de novo. O que já ganhou (XP, troféus, bosses derrotados) continua teu.", { title: "Recomeçar?", icon: "🔁", confirm: true, confirmLabel: "Recomeçar" });
  if (!ok) return;
  const runs = healthDb.sleepBoss.runs;
  const tonight = sleepBossTonight();
  // campanha que nem teve a 1ª noite some; as outras ficam no histórico (o XP sai delas)
  healthDb.sleepBoss.runs = runs.filter((r) => r.end || r.start < tonight).map((r) => (r.end ? r : { ...r, end: watchMetricAddDays(tonight, -1) }));
  bossUi.from = null;
  bossUi.alerts = healthDb.sleepBoss.alerts !== false;
  bossSave();
  renderBoss();
}

tobaActions({ bossStep, bossStart, bossNight, bossArmor, bossAlerts, bossRestart, bossSetupAlerts: (el) => { bossUi.alerts = el.checked; } });

// relogio.js e screen-core.js avisam quando chega dado novo
function watchPageRefresh() { renderBoss(); }
function screenOnData() { renderBoss(); }

document.addEventListener("DOMContentLoaded", () => {
  renderBoss();
  watchAutoPull();
  bossUi.timer = setInterval(() => { if (!document.hidden && healthDb.sleepBoss) renderBoss(); }, 60000);
});
