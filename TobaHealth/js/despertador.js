/* =====================================================================
 * Toba Health · ⏰ Despertador com desafio (v2.68, APK 4.2; abas e novidades do APK 4.4) · tela de ajustes
 * Quem toca é o APK (Wake*.java). A configuração mora SÓ no APK (TOBA_NATIVE.wakeStatus/wakeSet):
 * alarme é deste celular, não vai pro banco nem pra nuvem. Aqui só se lê o Boss do Sono
 * (calcSleepBoss().plan.wake) pra sugerir a hora.
 * ===================================================================== */
const WAKE_DAYS = [["MO", "S", "segunda"], ["TU", "T", "terça"], ["WE", "Q", "quarta"], ["TH", "Q", "quinta"], ["FR", "S", "sexta"], ["SA", "S", "sábado"], ["SU", "D", "domingo"]];
const WAKE_WEEKDAYS = ["MO", "TU", "WE", "TH", "FR"];
// id gravado no APK: nunca renomear
const WAKE_GAMES = [
  { id: "conta", icon: "🧮", name: "Conta", desc: "Só na cabeça", color: "var(--c-azul)" },
  { id: "carneiro", icon: "🐑", name: "Carneiro", desc: "Pula a cerca", color: "var(--c-verde)" },
  { id: "chacoalhar", icon: "📳", name: "Chacoalhar", desc: "Até zerar", color: "var(--c-laranja)" },
  { id: "sequencia", icon: "🧠", name: "Sequência", desc: "Repete cores", color: "var(--c-roxo)" },
  { id: "memoria", icon: "🃏", name: "Memória", desc: "Acha os pares", color: "var(--c-rosa)", v: 2 },
];
const WAKE_CODE = { icon: "📷", color: "var(--c-agua)" };
const WAKE_SOUNDS = [
  { id: "sirene", icon: "🚨", name: "Sirene", color: "var(--c-coral)" },
  { id: "bip", icon: "📟", name: "Bip clássico", color: "var(--c-agua)" },
  { id: "celular", icon: "📱", name: "Do celular", color: "var(--c-azul)" },
];
const WAKE_TABS = ["alarmes", "desafio", "som", "manhas"];
const WAKE_CYCLES = ["var(--c-anil)", "var(--c-roxo)", "var(--c-rosa)", "var(--c-laranja)", "var(--c-ouro)", "var(--c-lima)", "var(--c-verde)", "var(--c-agua)"];
const WAKE_DEFAULT = { alarms: [], game: "sorteio", level: 2, snoozeMax: 1, snoozeMin: 5, volume: 90, sound: "sirene", check: false, count: 1, codeOn: false, quiet: "baixinho", rampS: 30, flash: false, boost: true, checkMin: 5 };
const WAKE_FIXES = [
  { key: "notif", bad: true, title: "Notificação desligada", body: "Sem ela a tela do desafio não abre. Libera o Toba e a categoria Despertador." },
  { key: "full", bad: true, title: "Tela cheia desligada", body: "O desafio não aparece com o celular bloqueado. Liga o Toba na lista." },
  { key: "exact", bad: true, title: "Alarme exato desligado", body: "Sem isso ele pode atrasar vários minutos." },
  { key: "battery", bad: false, title: "Economia de bateria ligada", body: "A Samsung pode botar o Toba pra dormir junto contigo." },
];

let wakeState = null; // último wakeStatus
let wakeCfg = null;
let wakeTab = "alarmes";
let wakeOpen = ""; // alarme aberto na lista

const wakeHasBridge = () => Boolean(TOBA_NATIVE && typeof TOBA_NATIVE.wakeStatus === "function");

function wakeRead() {
  if (!wakeHasBridge()) return;
  try {
    wakeState = JSON.parse(TOBA_NATIVE.wakeStatus());
  } catch (e) {
    console.error("despertador", e);
    wakeState = { broken: true };
    return;
  }
  wakeCfg = { ...WAKE_DEFAULT, ...(wakeState.config || {}) };
  // cochilo que já tocou não fica na lista
  wakeCfg.alarms = (Array.isArray(wakeCfg.alarms) ? wakeCfg.alarms : []).filter((a) => a && !(a.nap && !a.on));
}

function wakeSave() {
  const ok = TOBA_NATIVE.wakeSet(JSON.stringify(wakeCfg));
  wakeRead();
  renderWake();
  if (ok) tobaSaved();
  else showPageMessage("O celular não aceitou esse ajuste. O alarme de antes continua valendo.", { title: "Não salvou", icon: "⚠️" });
  return ok;
}

// "06:00" do treino do Boss do Sono, ou "" (wake = minutos depois do meio-dia da véspera)
function wakeBossTime() {
  const boss = calcSleepBoss(healthDb);
  const min = boss && boss.current && boss.plan ? Number(boss.plan.wake) - 720 : NaN;
  return min >= 0 && min < 1440 ? `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}` : "";
}

const wakeMs = (at) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function wakeIn(at) {
  const min = Math.max(1, Math.ceil((at - Date.now()) / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  if (d) return `${d} ${d === 1 ? "dia" : "dias"}${h ? ` e ${h} h` : ""}`;
  return h ? `${h} h${m ? ` e ${m} min` : ""}` : `${m} min`;
}

function wakeDayName(at) {
  const iso = toIsoDate(new Date(at));
  if (iso === toIsoDate()) return "hoje";
  if (iso === tobaAddDays(toIsoDate(), 1)) return "amanhã";
  return ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(at).getDay()];
}

// APK 4.4 pra cima: vários desafios, código, som baixo escolhido, lanterna, reforço
const wakeNew = () => Number(wakeState && wakeState.v) >= 2;

// Desafios ligados. Configuração do APK 4.2 (um só ou "sorteio") vira a lista daqui sem perder nada
function wakeGames() {
  const known = WAKE_GAMES.filter((g) => (!g.v || wakeNew()) && (g.id !== "chacoalhar" || wakeState.shake !== false));
  const want = Array.isArray(wakeCfg.games) && wakeNew() ? wakeCfg.games : wakeCfg.game === "sorteio" ? known.filter((g) => !g.v).map((g) => g.id) : [wakeCfg.game];
  const on = known.filter((g) => want.includes(g.id));
  return { known, on: on.length ? on : known.filter((g) => !g.v) };
}

function wakeDaysText(days) {
  const d = Array.isArray(days) ? days : [];
  const is = (list) => d.length === list.length && list.every((x) => d.includes(x));
  if (!d.length) return "Uma vez só";
  if (d.length === 7) return "Todo dia";
  if (is(WAKE_WEEKDAYS)) return "Segunda a sexta";
  if (is(["SA", "SU"])) return "Fim de semana";
  return WAKE_DAYS.filter((x) => d.includes(x[0])).map((x) => x[2].slice(0, 3)).join(", ");
}

function wakeLook(a) {
  if (a.nap) return { icon: "😴", color: "var(--c-roxo)" };
  const h = Number(String(a.time).slice(0, 2));
  return { icon: h < 5 ? "🌙" : h < 10 ? "🌅" : h < 18 ? "☀️" : "🌆", color: tobaTimeColor(a.time) };
}

const wakeChip = (on, act, v, label, extra = "") => `<button type="button" class="chip-btn${on ? " is-on" : ""}" aria-pressed="${on}" data-click="${act}" data-v="${v}"${extra}>${label}</button>`;
const wakeSeg = (title, act, list, cur) => `<h3 class="wk-q">${title}</h3><div class="wk-seg">${list.map(([v, l]) => wakeChip(String(v) === String(cur), act, v, l)).join("")}</div>`;
const wakeTile = (x, on, act, desc = "") => `<button type="button" class="wk-tile${on ? " is-on" : ""}" style="--wk:${x.color}" aria-pressed="${on}" data-click="${act}" data-v="${x.id}"><span aria-hidden="true">${x.icon}</span><b>${x.name}</b>${desc ? `<small>${desc}</small>` : ""}</button>`;
// linha com liga/desliga redondo na direita, igual às refeições do Ozemtoba
const wakeSwitch = (x, key, on, title, desc) => `<div class="toba-row${on ? " is-lit" : ""}" style="--rc:${x.color}"><span class="toba-row-icon" aria-hidden="true">${x.icon}</span><span class="toba-row-body"><span class="toba-row-name">${title}</span><span class="toba-row-sub">${desc}</span></span>
  <button type="button" class="toba-go" aria-pressed="${on}" aria-label="${title}" data-click="wakeFlip" data-v="${key}">✓</button></div>`;
const wakeTestBtn = () => `<button type="button" class="btn btn-secondary btn-block" data-open="wakeTestModal">🧪 Testar desse jeito</button>`;

/* ---------------- ⏰ Alarmes ---------------- */

// 🕰️ Relógio de 12 h: do agora até a hora de tocar, uma cor por ciclo de sono de 1 h 30
function wakeDial(at) {
  const now = new Date(), min = Math.max(1, Math.round((at - now) / 60000));
  const R = 52, C = 2 * Math.PI * R, near = at && min <= 720;
  const start = (now.getHours() % 12) * 60 + now.getMinutes();
  let arcs = "";
  for (let i = 0; near && i * 90 < min; i++) {
    const len = (Math.min(90, min - i * 90) / 720) * C;
    arcs += `<circle cx="60" cy="60" r="${R}" style="stroke:${WAKE_CYCLES[i]}" stroke-dasharray="${Math.max(len - 2, 0.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-((start + i * 90) / 720) * C).toFixed(2)}"/>`;
  }
  const h = Math.floor(min / 60), m = min % 60;
  const big = !at ? "😴" : min >= 1440 ? `${Math.floor(min / 1440)} d` : h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
  return `<div class="toba-ring" role="img" aria-label="${at ? `Toca daqui a ${wakeIn(at)}` : "Nenhum alarme ligado"}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="${R}" class="is-track"/>${arcs}</g></svg>
    <div class="toba-ring-text">${at ? "<small>faltam</small>" : ""}<b>${big}</b></div></div>`;
}

function renderWakeHero() {
  const next = wakeState.next, at = next ? next.at : 0;
  const cycles = Math.floor((at - Date.now()) / 5400000);
  const { on } = wakeGames(), code = wakeNew() && wakeCfg.codeOn && wakeState.code;
  const count = wakeNew() ? Number(wakeCfg.count) || 1 : 1;
  const line = !next ? (wakeCfg.alarms.length ? "Liga um aí embaixo." : "Cria o primeiro aí embaixo.")
    : next.test ? "Bloqueia o celular e espera." : at - Date.now() <= 720 * 60000 && cycles > 0 ? `Dá uns ${cycles === 1 ? "90 minutos" : `<b>${cycles} ciclos</b>`} de sono` : `Daqui ${wakeIn(at)}`;
  return `<section class="card toba-hero wk-hero"><div class="toba-hero-main">${wakeDial(at)}
      <div class="toba-hero-side"><span class="toba-hero-label">${!next ? "Nenhum alarme ligado" : next.test ? "🧪 Teste chegando" : `Toca ${wakeDayName(at)}`}</span>
        <div class="toba-hero-big wk-big">${next ? wakeMs(at) : "--:--"}</div><div class="toba-hero-line">${line}</div>
        <div class="wk-with"><small>${count + (code ? 1 : 0) > 1 ? `${count + (code ? 1 : 0)} desafios` : on.length > 1 ? "Sorteia um" : "Desafio"}</small><span>${on.map((g) => `<i style="--wk:${g.color}" title="${g.name}">${g.icon}</i>`).join("")}${code ? `<i style="--wk:${WAKE_CODE.color}" title="Código">${WAKE_CODE.icon}</i>` : ""}</span></div>
      </div></div>
    <div class="wk-add"><button type="button" class="btn wk-nap" data-open="wakeNapModal">😴 Tirar um cochilo</button><button type="button" class="btn btn-secondary" data-open="wakeTestModal">🧪 Testar</button></div></section>`;
}

function renderWakeFixes() {
  const list = WAKE_FIXES.filter((f) => wakeState[f.key] === false);
  const silence = wakeState.silence ? `<div class="wk-fix is-bad"><span><strong>Não Perturbe no silêncio total</strong><small>Agora mesmo o alarme sairia mudo. Libera os alarmes no Não Perturbe do celular.</small></span></div>` : "";
  if (!list.length && !silence) return "";
  return `<section class="card wk-warn"><div class="card-title">🚧 Arruma antes de confiar</div>
    ${silence}${list.map((f) => `<div class="wk-fix${f.bad ? " is-bad" : ""}"><span><strong>${f.title}</strong><small>${f.body}</small></span>
      <button type="button" class="btn btn-primary btn-sm" data-click="wakeFix" data-v="${f.key}">Arrumar</button></div>`).join("")}</section>`;
}

function renderWakeAlarm(a) {
  const days = Array.isArray(a.days) ? a.days : [];
  const mine = wakeState.next && !wakeState.next.test && wakeState.next.id === a.id ? wakeState.next.at : 0;
  const skipping = a.skip && a.skip >= toIsoDate(), open = wakeOpen === String(a.id), look = wakeLook(a);
  const id = ` data-id="${escapeHtml(a.id)}"`;
  const sub = skipping ? `⏭️ Dia ${isoToBrDate(a.skip).slice(0, 5)} ele não toca` : a.nap ? "Cochilo, toca e some" : wakeDaysText(days);
  return `<div class="toba-row${a.on ? " is-lit" : " is-off"}${mine ? " is-now" : ""}" style="--rc:${look.color}">
      ${mine ? `<span class="toba-row-tag">próximo</span>` : ""}
      <div class="wk-head" role="button" tabindex="0" data-click="wakeToggle"${id} aria-expanded="${open}">
          <span class="toba-row-icon" aria-hidden="true">${look.icon}</span><span class="toba-row-body"><span class="toba-row-name wk-hour">${escapeHtml(a.time)}</span><span class="toba-row-sub">${sub}</span></span></div>
        <button type="button" class="toba-go" aria-pressed="${Boolean(a.on)}" aria-label="Alarme das ${escapeHtml(a.time)}" data-click="wakeOn"${id}>✓</button>
      ${open ? `<div class="wk-more">
        <label class="wk-time-row"><span>Hora</span><input type="time" class="wk-time" value="${escapeHtml(a.time)}" data-change="wakeTime"${id} /></label>
        ${a.nap ? "" : `<div class="wk-days">${WAKE_DAYS.map(([code, letter, name]) => wakeChip(days.includes(code), "wakeDay", code, letter, `${id} aria-label="${name}"`)).join("")}</div>`}
        <div class="wk-actions">${skipping ? `<button type="button" class="btn btn-secondary btn-sm" data-click="wakeSkip" data-v=""${id}>↩ Voltar a tocar</button>`
    : a.on && mine && days.length ? `<button type="button" class="btn btn-secondary btn-sm" data-click="wakeSkip" data-v="${toIsoDate(new Date(mine))}"${id}>⏭️ Pular ${wakeDayName(mine)}</button>` : ""}
          <button type="button" class="btn btn-secondary btn-sm" data-click="wakeDelete"${id}>🗑️ Apagar</button></div></div>` : ""}
    </div>`;
}

function renderWakeBoss() {
  const time = wakeBossTime();
  const main = wakeCfg.alarms.find((a) => a.on && WAKE_WEEKDAYS.some((d) => (a.days || []).includes(d)));
  if (!time || !main || main.time === time) return "";
  return `<section class="card wk-boss"><p>👿 Teu treino de sono acorda às <strong>${time}</strong>, mas o alarme tá pras <strong>${escapeHtml(main.time)}</strong>.</p>
    <button type="button" class="btn btn-primary btn-sm" data-click="wakeUseBoss" data-v="${time}" data-id="${escapeHtml(main.id)}">Mudar pra ${time}</button></section>`;
}

function renderWakeAlarms() {
  const first = !wakeCfg.alarms.length;
  const list = [...wakeCfg.alarms].sort((a, b) => String(a.time).localeCompare(String(b.time)));
  return renderWakeHero() + renderWakeFixes() + renderWakeBoss() + `<div class="wk-list">${list.map(renderWakeAlarm).join("")}</div>
    <button type="button" class="btn ${first ? "btn-primary" : "btn-secondary"} btn-block" data-click="wakeAdd">＋ ${first ? `Criar alarme das ${wakeBossTime() || "06:30"}` : "Outro alarme"}</button>`;
}

/* ---------------- 🧩 Desafio ---------------- */

const renderWakeOld = () => (wakeNew() ? "" : `<section class="card wk-boss"><p>🎁 O <strong>APK 4.4</strong> traz código de barras longe da cama, vários desafios seguidos, jogo da memória e lanterna.</p></section>`);

function renderWakeGames() {
  const c = wakeCfg, { known, on } = wakeGames(), fresh = wakeNew();
  const code = wakeState.code, codeOn = Boolean(c.codeOn && code);
  return `${renderWakeOld()}<section class="card"><div class="card-title">🧩 ${fresh ? "Quais entram no sorteio" : "O que cala o alarme"}</div>
      <div class="wk-tiles">${known.map((g) => wakeTile(g, on.includes(g), "wakeGame", g.desc)).join("")}${fresh ? "" : wakeTile({ id: "sorteio", icon: "🎲", name: "Sorteio", color: "var(--c-ouro)" }, c.game === "sorteio", "wakeGame", "Um por manhã")}</div>
      ${fresh ? wakeSeg("Quantos por manhã", "wakeCount", [[1, "1"], [2, "2 seguidos"], [3, "3 seguidos"]], c.count) : ""}
      ${wakeSeg("Dificuldade", "wakeLevel", [[1, "🥱 Leve"], [2, "😤 Médio"], [3, "💀 Brabo"]], c.level)}
    </section>
    <div class="wk-list">
      ${fresh ? `<div class="toba-row${codeOn ? " is-lit" : ""}" style="--rc:${WAKE_CODE.color}"><span class="toba-row-icon" aria-hidden="true">📷</span>
        <span class="toba-row-body"><span class="toba-row-name">Código longe da cama</span><span class="toba-row-sub">${code ? codeOn ? "Só cala lendo o teu código, por último" : "Código guardado. Liga aí do lado." : "Só cala lendo a pasta de dente no banheiro"}</span></span>
        <button type="button" class="toba-go" aria-pressed="${codeOn}" aria-label="Código longe da cama" data-click="wakeCodeFlip">✓</button>
        <div class="wk-more"><button type="button" class="btn btn-secondary btn-sm" data-click="wakeCodePick">📷 ${code ? "Trocar o código" : "Escolher o código"}</button>${codeOn && wakeState.camera === false ? `<p class="wk-note is-bad">A câmera foi bloqueada. Sem ela essa etapa é pulada. Toca em trocar pra liberar.</p>` : ""}</div></div>` : ""}
      ${wakeSwitch({ icon: "👀", color: "var(--c-ouro)" }, "check", Boolean(c.check), "Tá acordado mesmo?", "Pergunta depois. Sem resposta, toca de novo.")}
    </div>
    ${c.check && fresh ? `<section class="card">${wakeSeg("Perguntar depois de", "wakeCheckMin", [[5, "5 min"], [10, "10 min"], [15, "15 min"]], c.checkMin)}</section>` : ""}
    ${wakeTestBtn()}`;
}

/* ---------------- 🔊 Som ---------------- */

function renderWakeSound() {
  const c = wakeCfg, fresh = wakeNew();
  return `${renderWakeOld()}<section class="card"><div class="card-title">🔊 O barulho</div>
      <div class="wk-tiles is-3">${WAKE_SOUNDS.map((x) => wakeTile(x, x.id === c.sound, "wakeSound")).join("")}</div>
      ${wakeSeg("Volume", "wakeVolume", [[60, "Baixo"], [90, "Alto"], [100, "No talo"]], c.volume)}
      ${fresh ? wakeSeg("Pra chegar no volume", "wakeRamp", [[0, "Na hora"], [30, "30 s"], [60, "1 min"], [120, "2 min"]], c.rampS) : ""}
      ${fresh ? `${wakeSeg("Enquanto eu resolvo o desafio", "wakeQuiet", [["mudo", "🔇 Mudo"], ["baixinho", "🔉 Baixinho"], ["medio", "🔊 Médio"]], c.quiet)}<p class="wk-note">Parou de mexer por 30 segundos? Ele volta com tudo.</p>` : ""}
    </section>
    ${fresh ? `<div class="wk-list">
      ${wakeSwitch({ icon: "🔦", color: "var(--c-ouro)" }, "flash", Boolean(c.flash), "Lanterna piscando", "Pisca junto com o som")}
      ${wakeSwitch({ icon: "🆘", color: "var(--c-coral)" }, "boost", c.boost !== false, "Reforço", "3 min sem reagir: sirene no volume máximo")}
    </div>` : ""}
    <section class="card"><div class="card-title">😴 Soneca</div>
      ${wakeSeg("Quantas pode", "wakeSnoozeMax", [[0, "Zero"], [1, "1"], [2, "2"], [3, "3"]], c.snoozeMax)}
      ${Number(c.snoozeMax) ? wakeSeg("Tempo de cada uma", "wakeSnoozeMin", [[5, "5 min"], [10, "10 min"], [15, "15 min"]], c.snoozeMin) : ""}
    </section>${wakeTestBtn()}`;
}

/* ---------------- 📊 Manhãs ---------------- */

const wakeTook = (x) => (x.doneAt ? Math.max(1, Math.round((x.doneAt - x.at) / 60000)) : 0);

function renderWakeLog() {
  const log = (wakeState.log || []).filter((x) => x && x.at);
  if (!log.length) return `<section class="card">${tobaEmpty("🌅", "Nenhuma manhã ainda", "Depois do primeiro alarme, aparece aqui quanto tu demorou pra levantar.")}</section>`;
  const up = log.filter((x) => x.doneAt);
  const avg = up.length ? Math.round(up.reduce((t, x) => t + wakeTook(x), 0) / up.length) : 0;
  const missed = log.findIndex((x) => x.missed), row = missed < 0 ? log.length : missed;
  const naps = up.reduce((t, x) => t + (Number(x.snoozes) || 0), 0);
  const list = log.slice(0, 14), top = Math.max(10, ...list.map(wakeTook));
  return `<div class="toba-stats is-3">
      <div class="toba-stat is-center"><span class="toba-stat-label">Levanta em</span><span class="toba-stat-value text-gold">${avg ? `${avg} min` : "--"}</span></div>
      <div class="toba-stat is-center"><span class="toba-stat-label">Sem falhar</span><span class="toba-stat-value text-green">${row}</span></div>
      <div class="toba-stat is-center"><span class="toba-stat-label">Sonecas</span><span class="toba-stat-value text-blue">${naps}</span></div>
    </div>
    <div class="wk-list">${list.map((x) => {
    const g = WAKE_GAMES.find((k) => k.id === x.game) || { icon: "⏰" }, m = wakeTook(x), color = x.missed ? "var(--c-coral)" : m <= 5 ? "var(--c-verde)" : m <= 15 ? "var(--c-ouro)" : "var(--c-laranja)";
    return `<div class="toba-row is-lit" style="--rc:${color}"><span class="toba-row-icon" aria-hidden="true">${x.missed ? "😴" : g.icon}</span>
      <span class="toba-row-body"><span class="toba-row-name">${isoToBrDate(toIsoDate(new Date(x.at))).slice(0, 5)} <em>${wakeMs(x.at)}</em></span><span class="toba-row-sub">${x.missed ? "Passou batido" : x.snoozes ? `${x.snoozes} ${x.snoozes === 1 ? "soneca" : "sonecas"}` : "Sem soneca"}</span><span class="wk-bar"><i style="width:${x.missed ? 100 : Math.max(4, (m / top) * 100)}%"></i></span></span>
      <span class="toba-row-num">${x.missed ? "<b aria-label=\"não levantou\">✕</b>" : `<b>${m}</b><small>min</small>`}</span></div>`;
  }).join("")}</div>`;
}

function renderWake() {
  const el = document.getElementById("wakeBody"), tabs = document.getElementById("wakeTabs");
  tabs.hidden = !wakeHasBridge() || Boolean(wakeState.broken);
  if (!wakeHasBridge()) {
    el.innerHTML = `<section class="card">${tobaEmpty("⏰", TOBA_NATIVE ? "Precisa do APK 4.2" : "Só no app do Android", TOBA_NATIVE ? "Teu app ainda é o antigo. Instala o novo e o despertador aparece aqui." : "Navegador não consegue acordar ninguém. Abre pelo app Toba no celular.")}</section>`;
    return;
  }
  if (wakeState.broken) {
    el.innerHTML = `<section class="card">${tobaEmpty("⚠️", "Não consegui ler o despertador", "Fecha e abre o app. Por garantia, liga o alarme do celular hoje.")}</section>`;
    return;
  }
  tabs.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === wakeTab);
    b.setAttribute("aria-current", b.dataset.tab === wakeTab ? "page" : "false");
  });
  el.innerHTML = { alarmes: renderWakeAlarms, desafio: renderWakeGames, som: renderWakeSound, manhas: renderWakeLog }[wakeTab]();
}

/* ---------------- Ações ---------------- */

const wakeFind = (el) => wakeCfg.alarms.find((a) => String(a.id) === String(el.dataset.id));

function wakeAdd() {
  wakeOpen = `a-${Date.now()}`;
  wakeCfg.alarms.push({ id: wakeOpen, on: true, time: wakeBossTime() || "06:30", days: [...WAKE_WEEKDAYS], label: "" });
  wakeSave();
}

function wakeEdit(el, change) {
  const a = wakeFind(el);
  if (!a) return;
  change(a);
  wakeSave();
}

// 😴 Alarme de uma vez só, daqui a N minutos cheios. Some da lista depois de tocar.
function wakeNap(el) {
  const at = new Date(Math.ceil((Date.now() + Number(el.dataset.v) * 60000) / 60000) * 60000);
  wakeCfg.alarms = wakeCfg.alarms.filter((a) => !a.nap);
  wakeCfg.alarms.push({ id: `a-${Date.now()}`, on: true, time: wakeMs(at), days: [], label: "Acabou o cochilo", nap: true });
  closeTobaModal("wakeNapModal");
  if (wakeSave()) tobaToast(`😴 Te acordo às ${wakeMs(at)}`);
}

// Liga e desliga desafio do sorteio. O último não apaga: sem desafio não tem graça (nem alarme)
function wakeGame(el) {
  const v = el.dataset.v;
  if (!wakeNew()) { wakeCfg.game = v; wakeSave(); return; }
  const cur = wakeGames().on.map((g) => g.id);
  const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
  if (!next.length) { tobaToast("Deixa pelo menos um ligado 😈"); return; }
  wakeCfg.games = next;
  wakeCfg.game = next.length === 1 && next[0] !== "memoria" ? next[0] : "sorteio"; // o APK 4.2 só entende esse
  wakeSave();
}

function wakeCodePick() {
  if (!wakeState.code) { wakeCfg.codeOn = true; TOBA_NATIVE.wakeSet(JSON.stringify(wakeCfg)); } // escolheu = já vale na volta
  TOBA_NATIVE.wakeCode();
}

async function wakeDelete(el) {
  const a = wakeFind(el);
  if (!a) return;
  const ok = await showPageMessage(`O alarme das ${escapeHtml(a.time)} some daqui e não toca mais.`, { title: "Apagar alarme?", icon: "🗑️", confirm: true, confirmLabel: "Apagar" });
  if (!ok) return;
  wakeCfg.alarms = wakeCfg.alarms.filter((x) => x !== a);
  wakeSave();
}

function wakeTry(el) {
  closeTobaModal("wakeTestModal");
  if (!TOBA_NATIVE.wakeTest(Number(el.dataset.v))) {
    showPageMessage("Já tem alarme tocando ou o de verdade tá quase na hora.", { title: "Agora não dá", icon: "⏰" });
    return;
  }
  wakeRead();
  renderWake();
  if (Number(el.dataset.v) > 5) tobaToast("🔒 Bloqueia o celular e espera!");
}

const wakeSet = (key, number) => (el) => { wakeCfg[key] = number ? Number(el.dataset.v) : el.dataset.v; wakeSave(); };

tobaActions({
  wakeAdd, wakeDelete, wakeTry, wakeNap, wakeGame,
  wakeTab: (el) => {
    wakeTab = el.dataset.tab;
    history.replaceState(null, "", `?tab=${wakeTab}`);
    renderWake();
    window.scrollTo(0, 0);
  },
  wakeToggle: (el) => { wakeOpen = wakeOpen === el.dataset.id ? "" : el.dataset.id; renderWake(); },
  wakeFlip: (el) => { const k = el.dataset.v; wakeCfg[k] = !(k === "boost" ? wakeCfg.boost !== false : wakeCfg[k]); wakeSave(); },
  wakeCodeFlip: () => {
    if (!wakeState.code) { wakeCodePick(); return; }
    wakeCfg.codeOn = !wakeCfg.codeOn;
    wakeSave();
  },
  wakeCodePick,
  wakeFix: (el) => TOBA_NATIVE.wakeFix(el.dataset.v),
  wakeOn: (el) => wakeEdit(el, (a) => { a.on = !a.on; delete a.skip; }),
  wakeTime: (el) => {
    if (!/^\d{2}:\d{2}$/.test(el.value)) { renderWake(); return; }
    wakeEdit(el, (a) => { a.time = el.value; a.on = true; delete a.skip; });
  },
  wakeDay: (el) => wakeEdit(el, (a) => {
    const days = Array.isArray(a.days) ? a.days : [];
    a.days = WAKE_DAYS.map((d) => d[0]).filter((d) => (d === el.dataset.v ? !days.includes(d) : days.includes(d)));
  }),
  wakeSkip: (el) => wakeEdit(el, (a) => { if (el.dataset.v) a.skip = el.dataset.v; else delete a.skip; }),
  wakeUseBoss: (el) => wakeEdit(el, (a) => { a.time = el.dataset.v; }),
  wakeSound: wakeSet("sound"), wakeQuiet: wakeSet("quiet"),
  wakeCount: wakeSet("count", true), wakeRamp: wakeSet("rampS", true), wakeCheckMin: wakeSet("checkMin", true),
  wakeLevel: wakeSet("level", true), wakeVolume: wakeSet("volume", true),
  wakeSnoozeMax: wakeSet("snoozeMax", true), wakeSnoozeMin: wakeSet("snoozeMin", true),
});

// Voltou das Configurações do Android (ou do desafio): confere de novo
window.onTobaAppResume = function () { wakeRead(); renderWake(); };

document.addEventListener("DOMContentLoaded", () => {
  const tab = new URLSearchParams(location.search).get("tab");
  if (WAKE_TABS.includes(tab)) wakeTab = tab;
  wakeRead();
  renderWake();
  setInterval(() => {
    const typing = document.activeElement && document.activeElement.type === "time";
    if (!document.hidden && wakeHasBridge() && !typing) { wakeRead(); renderWake(); }
  }, 30000);
});
