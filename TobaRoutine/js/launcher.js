/* =====================================================================
 * Toba Routine · 🏠 Toba Launcher (v2.82, APK 4.3) · tela de ajustes
 * A tela inicial é do APK (HomeActivity.java). Os ajustes moram SÓ no APK
 * (TOBA_NATIVE.launcherStatus/launcherCfg): são deste celular, não vão pro
 * banco nem pra nuvem. Hora de deitar/acordar vem do 👿 Boss do Sono quando
 * ele tá ligado (só leitura).
 * ===================================================================== */
let launcherState = null;

const launcherHasBridge = () => Boolean(TOBA_NATIVE && typeof TOBA_NATIVE.launcherStatus === "function");

function launcherRead() {
  if (!launcherHasBridge()) return;
  try {
    launcherState = JSON.parse(TOBA_NATIVE.launcherStatus());
    launcherState.notif = TOBA_NATIVE.hasNotificationAccess();
  } catch (err) {
    console.error("launcher", err);
    launcherState = null;
  }
}

function launcherTopHtml(s) {
  if (s.on && s.isDefault) {
    const line = s.saved ? `✋ Hoje tu deixou quieto ${s.saved} ${s.saved === 1 ? "vez" : "vezes"}. Orgulho!` : "Aperta o botão Home e olha ele lá.";
    return `<section class="card ln-top"><b>🟢 É a tua tela inicial</b><p>${line}</p>
      <div class="ln-actions"><button type="button" class="btn btn-secondary" data-click="launcherOff">↩️ Voltar pro launcher antigo</button></div></section>`;
  }
  if (s.on) {
    return `<section class="card ln-top"><b>🟡 Falta escolher ele</b><p>Na tela que abrir, toca em <strong>Toba</strong>.</p>
      <div class="ln-actions"><button type="button" class="btn btn-primary" data-click="launcherPick">Escolher a tela inicial</button>
      <button type="button" class="btn btn-secondary" data-click="launcherOff">Deixa pra lá</button></div></section>`;
  }
  return `<section class="card ln-top"><b>Celular que te ajuda a largar o celular</b><p>De dia mostra a tua vez. De noite os apps que sugam vão dormir.</p>
    <div class="ln-actions"><button type="button" class="btn btn-primary" data-click="launcherOn">🚀 Ligar o Toba Launcher</button></div></section>
    ${s.crashed ? `<section class="card"><p>⚠️ Ele caiu 3 vezes seguidas e se desligou sozinho pra não te prender. Me conta o que tu tava fazendo.</p></section>` : ""}`;
}

function launcherFixesHtml(s) {
  const list = [
    [s.usage, "launcherUsage", "Acesso ao uso desligado", "Sem ele o freio não sabe quanto tempo já foi hoje."],
    [s.notif, "launcherNotif", "Acesso às notificações desligado", "Sem ele não aparece quantas mensagens novas tem."],
  ].filter(([ok]) => ok === false);
  return list.length ? `<section class="card"><div class="card-title">🚧 Pra ficar redondo</div>${list.map(([, act, title, body]) => `
    <div class="ln-fix"><span><strong>${title}</strong><small>${body}</small></span><button type="button" class="btn btn-primary btn-sm" data-click="${act}">Arrumar</button></div>`).join("")}</section>` : "";
}

function renderLauncher() {
  const body = document.getElementById("launcherBody");
  if (!launcherState) {
    body.innerHTML = tobaEmpty("🏠", "Precisa do APK 4.3", TOBA_NATIVE ? "Instala o APK novo por cima do Toba e volta aqui." : "Tela inicial só existe no app Android.");
    return;
  }
  const s = launcherState;
  const boss = launcherFeed().sleep;
  const hours = boss && boss.bed
    ? `<p>Vem do teu 👿 Boss do Sono: deita às <strong>${boss.bed}</strong>${boss.wake ? ` e acorda às <strong>${boss.wake}</strong>` : ""}. Mudou lá, muda aqui.</p>`
    : `<div class="ln-hours"><label>Deitar<input type="time" class="form-control" value="${escapeHtml(s.cfg.bed)}" data-change="launcherHour" data-k="bed" /></label>
       <label>Acordar<input type="time" class="form-control" value="${escapeHtml(s.cfg.wake)}" data-change="launcherHour" data-k="wake" /></label></div>`;
  body.innerHTML = `${launcherTopHtml(s)}${launcherFixesHtml(s)}
    <section class="card"><div class="card-title">✋ Freio</div>
      <p>Quantos segundos o app que suga espera antes de abrir?</p>
      <div class="ln-chips">${[5, 10, 20].map((n) => `<button type="button" class="chip-btn${n === s.cfg.sec ? " is-on" : ""}" aria-pressed="${n === s.cfg.sec}" data-click="launcherSec" data-v="${n}">${n} s</button>`).join("")}</div>
      <p style="margin-top: 0.8rem">Pra escolher quais apps têm freio, segura o app na lista do launcher.</p></section>
    <section class="card"><div class="card-title">🌙 Modo noite</div>${hours}</section>`;
}

function launcherSave(patch) {
  const ok = TOBA_NATIVE.launcherCfg(JSON.stringify({ ...launcherState.cfg, ...patch }));
  launcherRead();
  renderLauncher();
  if (ok) tobaSaved();
}

function launcherRefresh() {
  launcherRead();
  renderLauncher();
}

tobaActions({
  async launcherOn() {
    const ok = await showPageMessage("O Android vai abrir a lista de telas iniciais. Toca em Toba. Teu launcher antigo continua instalado, e dá pra voltar pra ele quando quiser.", { title: "Bora ligar?", icon: "🏠", confirm: true, confirmLabel: "Bora", danger: false });
    if (!ok) return;
    TOBA_NATIVE.launcherOn(true);
    launcherRefresh();
  },
  launcherOff() {
    TOBA_NATIVE.launcherOn(false);
    launcherRefresh();
    tobaToast("Desligado. O Home volta pro outro launcher.");
  },
  launcherPick: () => TOBA_NATIVE.launcherPick(),
  launcherUsage: () => TOBA_NATIVE.screenAsk(),
  launcherNotif: () => TOBA_NATIVE.openNotificationAccess(),
  launcherSec: (el) => launcherSave({ sec: Number(el.dataset.v) }),
  launcherHour: (el) => { if (el.value) launcherSave({ [el.dataset.k]: el.value }); },
});

window.onTobaAppResume = launcherRefresh;
launcherRefresh();
