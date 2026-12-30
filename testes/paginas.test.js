/* v3.30: confere as páginas de verdade. Faltou script ou veio fora de ordem = o XP para calado; aqui não. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..");
const PASTAS = ["", "TobaBank", "TobaDiet", "TobaFit", "TobaHealth", "TobaKitchen", "TobaRacing", "TobaRacing/TobaDrive", "TobaRoutine", "TobaTurism"];
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");
const PAGINAS = PASTAS.flatMap((p) => fs.readdirSync(path.join(RAIZ, p)).filter((f) => f.endsWith(".html")).map((f) => path.posix.join(p, f)))
  .map((pagina) => ({
    pagina,
    arquivos: [...ler(pagina).matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1])
      .filter((s) => !/^https?:/.test(s)).map((s) => path.posix.normalize(path.posix.join(path.posix.dirname(pagina), s))),
  }));
const PRECACHE = new Set([...ler("sw.js").matchAll(/^\s*"\.\/([^"]+)"/gm)].map((m) => m[1]));

// Quem o Perfil do jogador precisa ANTES dele. App novo que dá XP ou conquista: põe aqui e o teste mostra as páginas que faltam.
const JOGADOR = ["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaKitchen/js/kitchen-recipes.js",
  "TobaRacing/js/racing-metrics.js", "TobaTurism/js/turism-metrics.js", "TobaRacing/TobaDrive/js/drive-metrics.js", "assets/toba-rpg.js"];

test("toda página do jogador tem tudo que ele precisa, antes dele", () => {
  const com = PAGINAS.filter((p) => p.arquivos.includes("assets/toba-player.js"));
  assert.ok(com.length >= 13);
  const faltas = com.flatMap(({ pagina, arquivos }) => {
    const ate = arquivos.slice(0, arquivos.indexOf("assets/toba-player.js"));
    return JOGADOR.filter((j) => !ate.includes(j)).map((j) => `${pagina}: falta ${j} antes do toba-player.js`);
  });
  assert.deepEqual(faltas, []);
});

test("todo script e estilo das páginas existe e abre offline", () => {
  const ruins = PAGINAS.flatMap(({ pagina, arquivos }) => arquivos.flatMap((a) => [
    ...(fs.existsSync(path.join(RAIZ, a)) ? [] : [`${pagina}: ${a} não existe`]),
    ...(PRECACHE.has(a) ? [] : [`${pagina}: ${a} fora do PRECACHE do sw.js`]),
  ]));
  assert.deepEqual(ruins, []);
});

test("nenhuma página carrega o mesmo script duas vezes", () => {
  assert.deepEqual(PAGINAS.filter((p) => new Set(p.arquivos).size !== p.arquivos.length).map((p) => p.pagina), []);
});
