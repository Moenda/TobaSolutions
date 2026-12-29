/* v2.80: a sequência na meta de sono dos Recordes conta a noite inteira, igual ao resto do Raio-X. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const em = (dia, hora) => new Date(`${dia}T${hora}:00`).getTime();
const noite = (dia, vespera) => ({ start: em(vespera, "23:00"), end: em(dia, "07:00"), min: 480 });

test("noite partida (4h + 3h30) na meta não quebra a sequência", () => {
  const t = carregar(["assets/toba-common.js", "TobaHealth/js/health-core.js", "TobaHealth/js/health-metrics.js", "TobaHealth/js/relogio.js", "TobaHealth/js/relogio-recordes.js"]);
  const p2 = { start: em("2026-06-10", "03:30"), end: em("2026-06-10", "07:00"), min: 210 };
  const days = {
    "2026-06-09": { sleep: noite("2026-06-09", "2026-06-08") },
    "2026-06-10": { sleep: { start: em("2026-06-09", "23:00"), end: em("2026-06-10", "03:00"), min: 240, naps: [p2], napMin: 210 } },
    "2026-06-11": { sleep: noite("2026-06-11", "2026-06-10") },
    "2026-06-12": { sleep: { start: em("2026-06-12", "02:00"), end: em("2026-06-12", "07:00"), min: 300 } }, // curta de verdade: quebra
  };
  const antes = JSON.stringify(days);
  const s = t.rodar("healthDb.watch = { v: 1, days, goals: { sleepMin: 420 } }; watchRecBlocks('0000-00-00').sleepStreak", { days });
  assert.deepEqual({ ...s }, { n: 3, from: "2026-06-09", to: "2026-06-11" });
  assert.equal(JSON.stringify(days), antes, "é só pra mostrar: o banco não muda");
});
