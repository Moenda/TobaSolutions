/* v2.81: radar do celular fora de SP. Some só o que tá no desenho de outra via (ponte, rua que
 * cruza, pista contrária). Na dúvida, avisa. Ruas inventadas, resposta do Overpass de mentira. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const D = "TobaRacing/TobaDrive/js/";
const LAT = -12.97;
const LNG = -38.5;
const m = (norte, leste) => [LAT + norte / 110540, LNG + leste / (111320 * Math.cos((LAT * Math.PI) / 180))];
const via = (pontos, tags = {}, nodes = []) => ({ type: "way", id: 1, nodes, tags: { highway: "primary", ...tags }, geometry: pontos.map(([a, b]) => { const p = m(a, b); return { lat: p[0], lon: p[1] }; }) });
const NORTE = [[-300, 0], [300, 0]]; // rota e via de sul pra norte
const LESTE = [[0, -300], [0, 300]];

// radar a (norte, leste) metros do meio da rota; vias = resposta da 2a pergunta (função = pode falhar)
async function radares({ rota = NORTE, radar = [0, 0], tags = {}, vias, fixes = [], cache, prepara } = {}) {
  const t = carregar(["assets/toba-common.js", `${D}drive-metrics.js`, `${D}drive-radar.js`, `${D}drive-route.js`]);
  const p = m(...radar);
  const pedidos = [];
  t.ctx.fetch = async (url) => {
    const q = decodeURIComponent(url.split("data=")[1]);
    pedidos.push(q);
    const resposta = q.includes("node(id:") ? (typeof vias === "function" ? await vias() : { elements: vias || [] }) : { elements: [{ type: "node", id: 77, lat: p[0], lon: p[1], tags: { highway: "speed_camera", maxspeed: "60", ...tags } }] };
    return { ok: true, json: async () => resposta };
  };
  prepara?.(t);
  if (fixes.length) t.memoria.setItem("TOBA_DRIVE_DB", JSON.stringify({ version: 1, radarFixes: fixes }));
  const coords = rota.map((x) => m(...x));
  const cum = [0];
  coords.slice(1).forEach((c, i) => cum.push(cum[i] + t.rodar("driveDist(a, b)", { a: coords[i], b: c })));
  t.ctx.rotaTeste = { coords, cum, distance: cum.at(-1) };
  if (cache) cache(t);
  const lista = await t.rodar("driveFetchRadars(rotaTeste)");
  return { lista, pedidos, t };
}
const quantos = async (caso) => (await radares(caso)).lista.length;

test("radar na via da rota avisa, com o limite", async () => {
  const { lista } = await radares({ vias: [via(NORTE, {}, [77])] });
  assert.equal(lista.length, 1);
  assert.equal(lista[0].limit, 60);
});
test("radar no desenho da ponte que cruza some", async () => {
  assert.equal(await quantos({ vias: [via(LESTE, {}, [77]), via(NORTE)] }), 0);
});
test("radar no desenho da pista de mão única contrária some", async () => {
  assert.equal(await quantos({ radar: [0, 12], vias: [via([[300, 12], [-300, 12]], { oneway: "yes" }, [77]), via(NORTE, { oneway: "yes" })] }), 0);
});
test("oneway=-1 inverte a via", async () => {
  assert.equal(await quantos({ vias: [via(NORTE, { oneway: "-1" }, [77])] }), 0);
  assert.equal(await quantos({ vias: [via([[300, 0], [-300, 0]], { oneway: "-1" }, [77])] }), 1);
});
test("via de mão dupla desenhada ao contrário avisa", async () => {
  assert.equal(await quantos({ vias: [via([[300, 0], [-300, 0]], {}, [77])] }), 1);
});
test("câmera na calçada: basta uma via de perto servir", async () => {
  assert.equal(await quantos({ radar: [0, 10], vias: [via(LESTE), via(NORTE)] }), 1);
});
test("radar em cruzamento, nó das duas vias, avisa", async () => {
  assert.equal(await quantos({ vias: [via(LESTE, {}, [77]), via(NORTE, {}, [77])] }), 1);
});
test("via em diagonal (45°) ainda avisa", async () => {
  assert.equal(await quantos({ vias: [via([[-200, -190], [200, 190]], {}, [77])] }), 1);
});
test("na dúvida avisa: sem via, só calçada, resposta cortada, resposta cheia ou Overpass fora", async () => {
  assert.equal(await quantos({ vias: [] }), 1);
  assert.equal(await quantos({ vias: [via(LESTE, { highway: "footway" }, [77])] }), 1);
  assert.equal(await quantos({ vias: () => ({ remark: "runtime error", elements: [via(LESTE, {}, [77])] }) }), 1);
  assert.equal(await quantos({ vias: () => ({ elements: Array(1500).fill(via(LESTE, {}, [77])) }) }), 1);
  assert.equal(await quantos({ vias: () => { throw new Error("fora"); } }), 1);
});
test("vias que demoram não seguram o aviso", async () => {
  assert.equal(await quantos({ vias: () => new Promise(() => {}), prepara: (t) => { t.ctx.setTimeout = (fn, ms) => { if (ms === 4000) queueMicrotask(fn); return 1; }; } }), 1);
});
test("o direction do OSM não esconde radar (é ambíguo)", async () => {
  assert.equal(await quantos({ tags: { direction: "180" }, vias: [via(NORTE, {}, [77])] }), 1);
});
test("rota que passa 2 vezes no radar usa a passada da via dele", async () => {
  // sobe pro norte pelo meio, dá a volta e cruza de oeste pra leste; o radar é da via leste
  const { lista } = await radares({ rota: [[-300, 0], [300, 0], [300, -300], [3, -300], [3, 300]], vias: [via(LESTE, { oneway: "yes" }, [77])] });
  assert.equal(lista.length, 1);
  assert.ok(lista[0].along > 1000);
});
test("📸 marcado pelo dono sempre avisa e 🚫 continua tirando", async () => {
  const [lat, lng] = m(0, 0);
  assert.equal(await quantos({ vias: [via(LESTE, {}, [77])], fixes: [{ id: "a", kind: "add", lat, lng, head: 0, limit: 60 }] }), 1);
  assert.equal(await quantos({ vias: [via(NORTE, {}, [77])], fixes: [{ id: "d", kind: "del", lat, lng, head: 0, any: true }] }), 0);
});
test("cache velho (sem id do radar) segue avisando; o novo não pergunta de novo", async () => {
  const primeira = await radares({ vias: [via(LESTE, {}, [77])] });
  assert.equal(primeira.pedidos.length, 2);
  const guardado = primeira.t.ler("toba_drive_radar_cache");
  const de = await radares({ cache: (t) => t.memoria.setItem("toba_drive_radar_cache", JSON.stringify(guardado)) });
  assert.equal(de.pedidos.length, 0);
  assert.equal(de.lista.length, 0);
  Object.values(guardado).forEach((c) => { c.r = c.r.map((r) => r.slice(0, 3)); });
  const velho = await radares({ cache: (t) => t.memoria.setItem("toba_drive_radar_cache", JSON.stringify(guardado)) });
  assert.equal(velho.pedidos.length, 0);
  assert.equal(velho.lista.length, 1);
});
