/* =====================================================================
 * Toba Health · 🔄 Sincronizar escondido (v2.22, pedido do Rafa)
 * ---------------------------------------------------------------------
 * Página invisível (TobaHealth-Sync.html) que a página inicial abre num
 * <iframe> pra puxar o ⌚ relógio (Health Connect) e o 📱 tempo de tela
 * SEM abrir o Health: assim os widgets (🩻 Raio-X, passos, sono...) já
 * aparecem atualizados na home.
 *   - Usa o MESMO motor do 🩻 Raio-X e do 🏋️ Treinos (relogio.js +
 *     screen-core.js + health-core.js): mesma junção, mesmas regras, nada
 *     de conta nova. Por isso este arquivo só decide QUANDO puxar e avisa a
 *     home quando acabou (postMessage).
 *   - O APK responde na janela de cima (window.onTobaHealthData etc.): a
 *     home repassa pra cá (assets/portal-sync.js).
 *   - ?force=1 = puxar pra baixo na home (puxa já). Sem ele, só puxa o que
 *     tá velho (HSYNC_MIN), pra não gastar bateria.
 * Precisa ser carregado ANTES do toba-common.js (o TOBA_NATIVE nasce lá).
 * ===================================================================== */

// No iframe o Android às vezes não põe o TobaNative: usa o da janela de cima
(function hsyncBridge() {
  try {
    if (!window.TobaNative && window.parent && window.parent !== window && window.parent.TobaNative) {
      window.TobaNative = window.parent.TobaNative;
    }
  } catch (e) { /* sem ponte = não puxa */ }
})();

const HSYNC_MIN = 15;          // auto: relógio/tela puxados há mais que isso
const HSYNC_TIMEOUT = 55000;   // o relógio desiste em 45 s, a tela em 40 s

function hsyncPost(msg) {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage({ tobaSync: 1, ...msg }, location.origin);
  } catch (e) { /* home fechou */ }
}

// Fora do Raio-X o renderWatch() chama isso (relogio.js); aqui não tem tela pra desenhar
function watchPageRefresh() {}

function hsyncRun() {
  const force = new URLSearchParams(location.search).get("force") === "1";
  const before = localStorage.getItem("TOBA_HEALTH_DB");
  const out = { watch: "skip", screen: "skip" };
  if (!isHealthDbLoaded) {
    hsyncPost({ done: 1, locked: 1, ...out });
    return;
  }
  const old = (ms) => force || Date.now() - (Number(ms) || 0) > HSYNC_MIN * 60000;
  const watchAt = Number(watchState().pulledAt) || 0;
  const screenAt = typeof screenState === "function" ? Number(screenState().pulledAt) || 0 : 0;

  if (watchCanNative()) {
    watchReadStatus();
    if (!watchGranted().length) out.watch = "noperm";
    else if (old(watchAt)) {
      watchPull({ quiet: true });
      out.watch = watchUi.pulling ? "pulling" : "fail";
    }
  } else {
    out.watch = "nonative";
  }
  if (typeof screenCanNative === "function" && screenCanNative()) {
    if (!screenReadStatus() || !screenGranted()) out.screen = "noperm";
    else if (old(screenAt)) out.screen = screenPull({ quiet: true }) ? "pulling" : "fail";
  }

  const started = Date.now();
  const tick = () => {
    const busy = (out.watch === "pulling" && watchUi.pulling) || (out.screen === "pulling" && screenUi.pulling);
    if (busy && Date.now() - started < HSYNC_TIMEOUT) {
      setTimeout(tick, 300);
      return;
    }
    if (out.watch === "pulling") out.watch = (Number(watchState().pulledAt) || 0) > watchAt ? "ok" : "fail";
    if (out.screen === "pulling") out.screen = (Number(screenState().pulledAt) || 0) > screenAt ? "ok" : "fail";
    hsyncPost({ done: 1, changed: localStorage.getItem("TOBA_HEALTH_DB") !== before, ...out });
  };
  tick();
}

document.addEventListener("DOMContentLoaded", hsyncRun);
