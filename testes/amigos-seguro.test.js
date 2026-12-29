/* v2.83: o que vem da vitrine de outra conta nunca vira HTML na tela. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

// Mesma ordem do Toba-Amigos.html
const FILES = [
  "assets/toba-common.js",
  "TobaHealth/js/health-metrics.js",
  "TobaRoutine/js/routine-metrics.js",
  "TobaKitchen/js/kitchen-recipes.js",
  "TobaRacing/js/racing-metrics.js",
  "TobaTurism/js/turism-metrics.js",
  "TobaRacing/TobaDrive/js/drive-metrics.js",
  "assets/toba-rpg.js",
  "assets/toba-player.js",
  "assets/toba-social.js",
  "TobaHealth/js/hall-shared.js",
  "assets/amigos-contas.js",
  "assets/amigos.js",
];
const HTML = "<img src=x onerror=alert(1)>";

// Abre o troféu de um amigo fictício e devolve o que foi pra tela.
function abrirTrofeu(t, data) {
  return t.rodar(`(() => {
    const a = PLAYER_ACHIEVEMENTS.find((x) => x.cat === "treinos");
    const caixas = {};
    amEl = (id) => (caixas[id] = caixas[id] || {});
    openTobaModal = () => {};
    amMine = () => ({ isMe: true, name: "Você", ach: { [a.id]: "2026-01-02" }, stats: {} });
    tobaPlayerState = { achievements: [{ ...a, progress: 1 }], today: "2026-06-10", unlockedIds: new Set() };
    AM.friend = { uid: "u1", vitrine: { name: ruim, show: { treinos: true }, ach: { [a.id]: data }, look: {}, stats: {} } };
    amOpenTrophy({ dataset: { id: a.id } });
    return caixas.amAchBody.innerHTML + amTrophiesHtml(amMine(), AM.friend.vitrine);
  })()`, { data, ruim: HTML });
}

test("troféu do amigo: data de verdade aparece", () => {
  const html = abrirTrofeu(carregar(FILES), "2026-01-05");
  assert.match(html, /05\/01\/2026/);
  assert.match(html, /05\/01\/26/);
});

test("troféu do amigo: texto no lugar da data não vira HTML", () => {
  [HTML, `2026-01-05${HTML}`, `<b>-<i>-${HTML}`, { x: 1 }, 5].forEach((data) => {
    assert.doesNotMatch(abrirTrofeu(carregar(FILES), data), /<img|<b>-|<i>-/);
  });
});
