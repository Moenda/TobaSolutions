/* =====================================================================
 * Toba Health · ⏰ Despertador com desafio (v2.68, APK 4.2) · tela de ajustes
 * Quem toca é o APK (Wake*.java). A configuração mora SÓ no APK (TOBA_NATIVE.wakeStatus/wakeSet):
 * alarme é deste celular, não vai pro banco nem pra nuvem. Aqui só se lê o Boss do Sono
 * (calcSleepBoss().plan.wake) pra sugerir a hora.
 * ===================================================================== */
const WAKE_DAYS = [["MO", "S", "segunda"], ["TU", "T", "terça"], ["WE", "Q", "quarta"], ["TH", "Q", "quinta"], ["FR", "S", "sexta"], ["SA", "S", "sábado"], ["SU", "D", "domingo"]];
const WAKE_WEEKDAYS = ["MO", "TU", "WE", "TH", "FR"];
const WAKE_GAMES = [["sorteio", "🎲 Sorteio"], ["conta", "🧮 Conta"], ["carneiro", "🐑 Pular carneiro"], ["chacoalhar", "📳 Chacoalhar"], ["sequencia", "🧠 Sequência"]];
const WAKE_LEVELS = [[1, "🥱 Leve"], [2, "😤 Médio"], [3, "💀 Brabo"]];
const WAKE_SOUNDS = [["sirene", "🚨 Sirene"], ["bip", "📟 Bip clássico"], ["celular", "📱 Toque do celular"]];
const WAKE_DEFAULT = { alarms: [], game: "sorteio", level: 2, snoozeMax: 1, snoozeMin: 5, volume: 90, sound: "sirene", check: false };
const WAKE_FIXES = [
  { key: "notif", bad: true, title: "Notificação desligada", body: "Sem ela a tela do desafio não abre. Libera o Toba e a categoria Despertador." },
  { key: "full", bad: true, title: "Tela cheia desligada", body: "O desafio não aparece com o celular bloqueado. Liga o Toba na lista." },
  { key: "exact", bad: true, title: "Alarme exato desligado", body: "Sem isso ele pode atrasar vários minutos." },
  { key: "battery", bad: false, title: "Economia de bateria ligada", body: "A Samsung pode botar o Toba pra dormir junto contigo." },
];

let wakeState = null; // último wakeStatus
let wakeCfg = null;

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
  wakeCfg.alarms = Array.isArray(wakeCfg.alarms) ? wakeCfg.alarms : [];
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

const wakeChip = (on, act, v, label, extra = "") => `<button type="button" class="chip-btn${on ? " is-on" : ""}" aria-pressed="${on}" data-click="${act}" data-v="${v}"${extra}>${label}</button>`;

/* ---------------- Pedaços da tela ---------------- */

function renderWakeNext() {
  const next = wakeState.next;
  if (!next) {
    return `<section class="card wk-next is-off"><span class="wk-kicker">Nenhum alarme ligado</span><b>😴</b><p>${wakeCfg.alarms.length ? "Liga um aí embaixo." : "Cria o primeiro aí embaixo."}</p></section>`;
  }
  const game = WAKE_GAMES.find((g) => g[0] === wakeCfg.game) || WAKE_GAMES[0];
  return `<section class="card wk-next"><span class="wk-kicker">${next.test ? "🧪 Teste chegando" : `Toca ${wakeDayName(next.at)}`}</span>
    <b>${wakeMs(next.at)}</b><p>Daqui ${wakeIn(next.at)}, com ${game[1]}</p></section>`;
}

function renderWakeFixes() {
  const list = WAKE_FIXES.filter((f) => wakeState[f.key] === false);
  const silence = wakeState.silence ? `<div class="wk-fix is-bad"><span><strong>Não Perturbe no silêncio total</strong><small>Agora mesmo o alarme sairia mudo. Libera os alarmes no Não Perturbe do celular.</small></span></div>` : "";
  if (!list.length && !silence) return "";
  return `<section class="card"><div class="card-title">🚧 Arruma antes de confiar</div>
    ${silence}${list.map((f) => `<div class="wk-fix${f.bad ? " is-bad" : ""}"><span><strong>${f.title}</strong><small>${f.body}</small></span>
      <button type="button" class="btn btn-primary btn-sm" data-click="wakeFix" data-v="${f.key}">Arrumar</button></div>`).join("")}</section>`;
}

function renderWakeAlarm(a) {
  const days = Array.isArray(a.days) ? a.days : [];
  const mine = wakeState.next && !wakeState.next.test && wakeState.next.id === a.id ? wakeState.next.at : 0;
  const skipping = a.skip && a.skip >= toIsoDate();
  const id = ` data-id="${escapeHtml(a.id)}"`;
  return `<section class="card wk-alarm${a.on ? "" : " is-off"}">
      <div class="wk-row">
        <input type="time" class="wk-time" value="${escapeHtml(a.time)}" data-change="wakeTime"${id} aria-label="Hora do alarme" />
        <label class="check-row"><input type="checkbox" data-change="wakeOn"${id}${a.on ? " checked" : ""} /><span>${a.on ? "Ligado" : "Desligado"}</span></label>
      </div>
      <div class="wk-days">${WAKE_DAYS.map(([code, letter, name]) => wakeChip(days.includes(code), "wakeDay", code, letter, `${id} aria-label="${name}"`)).join("")}</div>
      <p class="wk-muted">${days.length ? "" : "Sem dia marcado, toca uma vez só."}${skipping ? `⏭️ Dia ${isoToBrDate(a.skip).slice(0, 5)} ele não toca.` : ""}</p>
      <div class="wk-actions">
        ${skipping ? `<button type="button" class="btn btn-secondary btn-sm" data-click="wakeSkip" data-v=""${id}>↩ Voltar a tocar</button>`
    : a.on && mine && days.length ? `<button type="button" class="btn btn-secondary btn-sm" data-click="wakeSkip" data-v="${toIsoDate(new Date(mine))}"${id}>⏭️ Pular ${wakeDayName(mine)}</button>` : ""}
        <button type="button" class="btn btn-secondary btn-sm" data-click="wakeDelete"${id}>🗑️ Apagar</button>
      </div>
    </section>`;
}

function renderWakeBoss() {
  const time = wakeBossTime();
  const main = wakeCfg.alarms.find((a) => a.on && WAKE_WEEKDAYS.some((d) => (a.days || []).includes(d)));
  if (!time || !main || main.time === time) return "";
  return `<section class="card wk-boss"><p>👿 Teu treino de sono acorda às <strong>${time}</strong>, mas o alarme tá pras <strong>${escapeHtml(main.time)}</strong>.</p>
    <button type="button" class="btn btn-primary btn-sm" data-click="wakeUseBoss" data-v="${time}" data-id="${escapeHtml(main.id)}">Mudar pra ${time}</button></section>`;
}

function renderWakeOptions() {
  const c = wakeCfg;
  const group = (title, act, list, cur) => `<h3 class="wk-q">${title}</h3><div class="wk-chips">${list.map(([v, l]) => wakeChip(String(v) === String(cur), act, v, l)).join("")}</div>`;
  const games = WAKE_GAMES.filter((g) => g[0] !== "chacoalhar" || wakeState.shake !== false);
  return `<section class="card"><div class="card-title">🧩 O desafio</div>
      <div class="wk-chips">${games.map(([v, l]) => wakeChip(v === c.game, "wakeGame", v, l)).join("")}</div>
      ${group("Dificuldade", "wakeLevel", WAKE_LEVELS, c.level)}
      <label class="check-row wk-check"><input type="checkbox" data-change="wakeCheck"${c.check ? " checked" : ""} /><span>👀 Perguntar depois se eu tô acordado mesmo</span></label>
    </section>
    <section class="card"><div class="card-title">🔊 Som e soneca</div>
      ${group("Som", "wakeSound", WAKE_SOUNDS, c.sound)}
      ${group("Volume", "wakeVolume", [[60, "Baixo"], [90, "Alto"], [100, "No talo"]], c.volume)}
      ${group("Quantas sonecas", "wakeSnoozeMax", [[0, "Nenhuma"], [1, "1"], [2, "2"], [3, "3"]], c.snoozeMax)}
      ${Number(c.snoozeMax) ? group("Tempo da soneca", "wakeSnoozeMin", [[5, "5 min"], [10, "10 min"], [15, "15 min"]], c.snoozeMin) : ""}
    </section>`;
}

function renderWakeTest() {
  return `<section class="card"><div class="card-title">🧪 Testa antes de confiar</div>
      <p class="wk-muted">O segundo é o que vale: aperta, bloqueia o celular e espera tocar.</p>
      <div class="wk-tests">
        <button type="button" class="btn btn-secondary" data-click="wakeTry" data-v="2">▶️ Tocar agora</button>
        <button type="button" class="btn btn-primary" data-click="wakeTry" data-v="20">🔒 Daqui 20 s</button>
      </div>
    </section>`;
}

function renderWakeLog() {
  const log = (wakeState.log || []).slice(0, 14);
  if (!log.length) return "";
  return `<section class="card"><div class="card-title">📜 Últimas manhãs</div><div class="kv-list">${log.map((x) => {
    const took = x.doneAt ? Math.max(1, Math.round((x.doneAt - x.at) / 60000)) : 0;
    return `<div class="kv-row"><span>${isoToBrDate(toIsoDate(new Date(x.at))).slice(0, 5)} às ${wakeMs(x.at)}</span><strong>${x.missed ? "😴 passou batido" : `✅ de pé em ${took} min${x.snoozes ? ` · ${x.snoozes} 😴` : ""}`}</strong></div>`;
  }).join("")}</div></section>`;
}

function renderWake() {
  const el = document.getElementById("wakeBody");
  if (!wakeHasBridge()) {
    el.innerHTML = `<section class="card">${tobaEmpty("⏰", TOBA_NATIVE ? "Precisa do APK 4.2" : "Só no app do Android", TOBA_NATIVE ? "Teu app ainda é o antigo. Instala o novo e o despertador aparece aqui." : "Navegador não consegue acordar ninguém. Abre pelo app Toba no celular.")}</section>`;
    return;
  }
  if (wakeState.broken) {
    el.innerHTML = `<section class="card">${tobaEmpty("⚠️", "Não consegui ler o despertador", "Fecha e abre o app. Por garantia, liga o alarme do celular hoje.")}</section>`;
    return;
  }
  const first = !wakeCfg.alarms.length;
  el.innerHTML = renderWakeNext() + renderWakeFixes() + renderWakeBoss()
    + wakeCfg.alarms.map(renderWakeAlarm).join("")
    + `<button type="button" class="btn ${first ? "btn-primary" : "btn-secondary"} btn-block wk-add" data-click="wakeAdd">＋ ${first ? `Criar alarme das ${wakeBossTime() || "06:30"}` : "Outro alarme"}</button>`
    + renderWakeOptions() + (first ? "" : renderWakeTest()) + renderWakeLog();
}

/* ---------------- Ações ---------------- */

const wakeFind = (el) => wakeCfg.alarms.find((a) => String(a.id) === String(el.dataset.id));

function wakeAdd() {
  wakeCfg.alarms.push({ id: `a-${Date.now()}`, on: true, time: wakeBossTime() || "06:30", days: [...WAKE_WEEKDAYS], label: "" });
  wakeSave();
}

function wakeEdit(el, change) {
  const a = wakeFind(el);
  if (!a) return;
  change(a);
  wakeSave();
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
  if (!TOBA_NATIVE.wakeTest(Number(el.dataset.v))) {
    showPageMessage("Já tem alarme tocando ou o de verdade tá quase na hora.", { title: "Agora não dá", icon: "⏰" });
    return;
  }
  if (Number(el.dataset.v) > 5) tobaToast("🔒 Bloqueia o celular e espera!");
}

const wakeSet = (key, number) => (el) => { wakeCfg[key] = number ? Number(el.dataset.v) : el.dataset.v; wakeSave(); };

tobaActions({
  wakeAdd, wakeDelete, wakeTry,
  wakeFix: (el) => TOBA_NATIVE.wakeFix(el.dataset.v),
  wakeOn: (el) => wakeEdit(el, (a) => { a.on = el.checked; delete a.skip; }),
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
  wakeCheck: (el) => { wakeCfg.check = el.checked; wakeSave(); },
  wakeGame: wakeSet("game"), wakeSound: wakeSet("sound"),
  wakeLevel: wakeSet("level", true), wakeVolume: wakeSet("volume", true),
  wakeSnoozeMax: wakeSet("snoozeMax", true), wakeSnoozeMin: wakeSet("snoozeMin", true),
});

// Voltou das Configurações do Android (ou do desafio): confere de novo
window.onTobaAppResume = function () { wakeRead(); renderWake(); };

document.addEventListener("DOMContentLoaded", () => {
  wakeRead();
  renderWake();
  setInterval(() => {
    const typing = document.activeElement && document.activeElement.type === "time";
    if (!document.hidden && wakeHasBridge() && !typing) { wakeRead(); renderWake(); }
  }, 30000);
});
