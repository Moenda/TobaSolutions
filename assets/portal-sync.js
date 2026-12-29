/* =====================================================================
 * Portal · 🔄 Sincronizar a home (v2.22, pedido do Rafa)
 * ---------------------------------------------------------------------
 * 1) ⌚ Relógio sozinho: abriu a home (ou voltou pro app) no APK, com o
 *    Health Connect liberado e o relógio puxado há mais de PSYNC_AUTO_MIN,
 *    puxa calado pra os widgets (🩻 Raio-X, passos, sono, tempo de tela)
 *    já virem atualizados sem abrir o Health.
 * 2) Puxar a tela pra baixo (no topo da home) = sincronizar na hora:
 *    relógio + tempo de tela + ☁️ Conta Toba, e redesenha tudo.
 *
 * Quem puxa é a página invisível TobaHealth/TobaHealth-Sync.html (mesmo
 * motor do Raio-X: relogio.js + screen-core.js) num <iframe> escondido que
 * nasce, puxa e some. O portal NÃO grava no TOBA_HEALTH_DB: quem grava é o
 * health-core.js lá dentro, igual no Raio-X. O APK responde na janela de
 * cima, então as respostas (onTobaHealthData etc.) são repassadas pro iframe.
 *
 * Bateria: a leitura automática respeita o pulledAt do relógio (o mesmo do
 * Raio-X e do Treinos) e o toba_portal_sync.at (tentativa da home), os dois
 * com PSYNC_AUTO_MIN. Sem APK, sem permissão ou no navegador: não abre nada.
 * toba_portal_sync (só deste aparelho, conveniência): { at: ms da última tentativa automática }
 * ===================================================================== */

const PSYNC_KEY = "toba_portal_sync";
const PSYNC_AUTO_MIN = 15;
const PSYNC_FRAME_TIMEOUT = 70000;
const PSYNC_PULL_PX = 70;

const psync = { frame: null, timer: null, done: null, manual: false };

function psyncNative(fn) {
  return Boolean(TOBA_NATIVE && typeof TOBA_NATIVE[fn] === "function");
}

function psyncReadJson(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v && typeof v === "object" ? v : {};
  } catch (e) {
    return {};
  }
}

// Tem o que puxar? (relógio e/ou tempo de tela com permissão no APK)
function psyncSources() {
  const out = { watch: false, screen: false };
  try {
    if (psyncNative("healthStatus") && psyncNative("healthRead")) {
      const s = JSON.parse(TOBA_NATIVE.healthStatus() || "null");
      out.watch = Boolean(s && s.ok && Array.isArray(s.granted) && s.granted.length);
    }
  } catch (e) { /* sem relógio */ }
  try {
    if (psyncNative("screenStatus") && psyncNative("screenRead")) {
      const s = JSON.parse(TOBA_NATIVE.screenStatus() || "null");
      out.screen = Boolean(s && s.granted); // mesma regra do screenGranted (screen-core.js)
    }
  } catch (e) { /* sem tempo de tela */ }
  return out;
}

const psyncOld = (ms) => Date.now() - (Number(ms) || 0) > PSYNC_AUTO_MIN * 60000;

/* ---------------- O iframe escondido ---------------- */

// Respostas do APK chegam aqui em cima: repassa pro iframe (se tiver um puxando)
["onTobaHealthData", "onTobaHealthPerms", "onTobaScreenData", "onTobaScreenIcons", "onTobaSamsungStatus"].forEach((name) => {
  if (typeof window[name] === "function") return; // a página já trata (não é a home)
  window[name] = function (...args) {
    const win = psync.frame && psync.frame.contentWindow;
    try {
      if (win && typeof win[name] === "function") win[name](...args);
    } catch (e) {
      console.warn(`[sync] não repassou ${name}`, e);
    }
  };
});

function psyncRunFrame(force) {
  if (psync.frame) return psync.done;
  psync.done = new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.className = "psync-frame";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;top:0;border:0;visibility:hidden";
    const finish = (res) => {
      clearTimeout(psync.timer);
      window.removeEventListener("message", onMsg);
      if (psync.frame) psync.frame.remove();
      psync.frame = null;
      psync.done = null;
      resolve(res);
    };
    const onMsg = (event) => {
      if (event.source !== frame.contentWindow || !event.data || !event.data.tobaSync || !event.data.done) return;
      finish(event.data);
    };
    window.addEventListener("message", onMsg);
    psync.timer = setTimeout(() => finish({ done: 1, timeout: 1 }), PSYNC_FRAME_TIMEOUT);
    frame.src = `./TobaHealth/TobaHealth-Sync.html${force ? "?force=1" : ""}`;
    psync.frame = frame;
    document.body.appendChild(frame);
  });
  return psync.done;
}

// Chegou coisa nova do relógio: avisa a ☁️ (o iframe grava sem passar pelo vigia dela)
// e redesenha a home inteira (cards, widgets, Perfil)
function psyncAfter(res) {
  if (res && res.changed) {
    try {
      if (typeof tobaCloudMarkLocal === "function" && typeof TOBA_CLOUD_KEY_SET !== "undefined" && TOBA_CLOUD_KEY_SET.has("TOBA_HEALTH_DB")) {
        tobaCloudMarkLocal("TOBA_HEALTH_DB", false);
      }
    } catch (e) { /* nuvem desligada */ }
    renderPortalPanels();
  }
}

/* ---------------- 1) Sozinho ao abrir / voltar ---------------- */

function psyncAuto() {
  if (psync.frame || document.hidden) return;
  const src = psyncSources();
  if (!src.watch && !src.screen) return;
  const watchDue = src.watch && psyncOld(psyncReadJson("toba_health_watch_state").pulledAt);
  const screenDue = src.screen && psyncOld(psyncReadJson("toba_screen_state").pulledAt);
  if (!watchDue && !screenDue) return;
  if (!psyncOld(psyncReadJson(PSYNC_KEY).at)) return; // tentou faz pouco (ex.: Health Connect fora do ar)
  try {
    localStorage.setItem(PSYNC_KEY, JSON.stringify({ at: Date.now() }));
  } catch (e) { /* conveniência */ }
  psyncShow("busy mini", "⌚", "Atualizando o relógio…");
  psyncRunFrame(false).then((res) => {
    if (!psync.manual) psyncHide();
    psyncAfter(res);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(psyncAuto, 1200); // deixa a home desenhar primeiro
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") setTimeout(psyncAuto, 800);
});
(function psyncChainResume() {
  const prev = window.onTobaAppResume;
  window.onTobaAppResume = function (...args) {
    if (typeof prev === "function") prev(...args);
    setTimeout(psyncAuto, 800);
  };
})();

/* ---------------- 2) Puxar pra baixo = sincronizar ---------------- */

async function psyncManual() {
  if (psync.manual) return;
  psync.manual = true;
  psyncShow("busy", "🔄", "Sincronizando…");
  const bits = [];
  try {
    const src = psyncSources();
    if (src.watch || src.screen) {
      if (src.watch) psyncShow("busy", "⌚", "Puxando o relógio…");
      const res = await psyncRunFrame(true);
      psyncAfter(res);
      if (res.locked) bits.push("🛡️ Health protegido (abre o Health)");
      else if (res.timeout || res.watch === "fail") bits.push("⌚ relógio não respondeu");
      else if (res.watch === "ok") bits.push("⌚ relógio em dia");
      if (res.screen === "ok") bits.push("📱 tela em dia");
    }
    if (typeof TOBA_CLOUD !== "undefined" && TOBA_CLOUD.user && typeof tobaCloudSync === "function") {
      psyncShow("busy", "☁️", "Falando com a nuvem…");
      // "auto" = sem o toast próprio; desceu coisa = a página recarrega sozinha (toba-cloud.js)
      const ok = await tobaCloudSync("auto");
      bits.push(ok ? "☁️ nuvem em dia" : "☁️ nuvem fora do ar");
    }
  } catch (e) {
    console.error("[sync] deu ruim", e);
  }
  renderPortalPanels();
  psync.manual = false;
  psyncHide();
  tobaToast(bits.length ? `✅ ${bits.join(" · ")}` : "✅ Home atualizada");
}

// Indicador (pílula lá em cima)
function psyncEl() {
  let el = document.getElementById("portalPtr");
  if (!el) {
    el = document.createElement("div");
    el.id = "portalPtr";
    el.className = "ptr";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = '<span class="ptr-icon" aria-hidden="true"></span><span class="ptr-text"></span>';
    document.body.appendChild(el);
  }
  return el;
}

function psyncShow(state, icon, text) {
  const el = psyncEl();
  el.className = `ptr ${state.split(" ").map((s) => `is-${s}`).join(" ")}`;
  el.style.transform = "";
  el.querySelector(".ptr-icon").textContent = icon;
  el.querySelector(".ptr-text").textContent = text;
}

function psyncHide() {
  const el = document.getElementById("portalPtr");
  if (!el) return;
  el.className = "ptr";
  el.style.transform = "";
}

// Gesto: só no topo da página, sem folha aberta e fora do modo montar
const ptr = { y0: null, x0: 0, dy: 0, active: false };

// v2.23: "tá no topo" olha a janela, o html, o body e qualquer caixa rolável em volta do dedo
function psyncScrolled(target) {
  const root = document.scrollingElement || document.documentElement;
  if (window.scrollY > 0 || root.scrollTop > 0 || document.body.scrollTop > 0) return true;
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
}

function psyncCanPull(target) {
  if (psync.manual || psyncScrolled(target)) return false;
  if (document.querySelector(".toba-modal.active")) return false;
  if (typeof painelEditing !== "undefined" && painelEditing) return false;
  if (target instanceof Element && target.closest("input, textarea, select, .wg-grip, .ptr")) return false;
  return true;
}

document.addEventListener("touchstart", (event) => {
  ptr.y0 = null;
  ptr.active = false;
  if (event.touches.length !== 1 || !psyncCanPull(event.target)) return;
  ptr.y0 = event.touches[0].clientY;
  ptr.x0 = event.touches[0].clientX;
  ptr.dy = 0;
}, { passive: true });

// v2.84: este ouvinte pode segurar a página, então o celular espera por ele antes de rolar.
// Só fica ligado com a home no topo (é quando dá pra puxar); rolou, sai da frente.
function psyncTouchMove(event) {
  if (ptr.y0 === null) return;
  const t = event.touches[0];
  const dy = t.clientY - ptr.y0;
  if (!ptr.active) {
    // começou pro lado ou pra cima (ou a página já rolou): não é puxar
    if (dy < 8 || Math.abs(t.clientX - ptr.x0) > dy || psyncScrolled(event.target)) {
      if (dy < -4 || Math.abs(t.clientX - ptr.x0) > 12) ptr.y0 = null;
      return;
    }
    ptr.active = true;
  }
  ptr.dy = dy;
  if (event.cancelable) event.preventDefault(); // segura a página (e o puxar-recarregar do Chrome)
  const pull = Math.min(110, dy * 0.55);
  const ready = pull >= PSYNC_PULL_PX;
  const el = psyncEl();
  el.className = `ptr is-pulling${ready ? " is-ready" : ""}`;
  el.style.transform = `translate(-50%, ${pull - 44}px)`;
  el.querySelector(".ptr-icon").textContent = ready ? "🔄" : "⬇️";
  el.querySelector(".ptr-text").textContent = ready ? "Solta pra sincronizar" : "Puxa pra sincronizar";
}

let ptrListening = false;
function psyncListen() {
  const want = !psyncScrolled(null);
  if (want === ptrListening) return;
  ptrListening = want;
  if (want) document.addEventListener("touchmove", psyncTouchMove, { passive: false });
  else document.removeEventListener("touchmove", psyncTouchMove, { passive: false });
}
psyncListen();
window.addEventListener("scroll", psyncListen, { passive: true, capture: true });

function psyncTouchEnd() {
  if (ptr.y0 === null) return;
  const go = ptr.active && Math.min(110, ptr.dy * 0.55) >= PSYNC_PULL_PX;
  const was = ptr.active;
  ptr.y0 = null;
  ptr.active = false;
  if (go) psyncManual();
  else if (was && !psync.frame) psyncHide();
  else if (was) psyncShow("busy mini", "⌚", "Atualizando o relógio…");
}
document.addEventListener("touchend", psyncTouchEnd);
document.addEventListener("touchcancel", psyncTouchEnd);
