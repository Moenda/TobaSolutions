/* Toba · service worker
 * - Páginas, scripts e estilos do PRECACHE (v2.84): abrem na hora, da FOTO do site
 *   guardada no celular. A foto é o site inteiro da mesma versão, então página nova
 *   nunca roda com script velho. Depois que a tela abriu, confere calado se saiu patch
 *   (compara o assets/toba-common.js, que muda em todo patch por causa do
 *   TOBA_PATCH_VERSION); saiu = baixa a foto nova inteira e ela vale a partir da
 *   próxima tela aberta. Ver a seção 4 do CLAUDE.md.
 * - Arquivo fora do PRECACHE e o localhost (VS Code): rede primeiro, como era.
 * - Chart.js e Firebase (CDN): cache primeiro, num cache que sobrevive aos patches.
 * - Tiles do mapa (TomTom e CARTO, v1.66): cache primeiro num cache à parte
 *   (TILE_CACHE, sobrevive à troca de VERSION, até TILE_MAX tiles). Economiza a
 *   cota grátis do TomTom e o mapa já visto abre offline. Trânsito NÃO entra.
 * - Fotos das plantas do 📚 Garden (Wikimedia Commons, v2.47): cache primeiro
 *   num cache à parte (PLANT_CACHE, sobrevive à troca de VERSION). A foto vista
 *   uma vez abre offline; o 📶 da Enciclopédia baixa todas de uma vez.
 * - NUNCA mexe no localStorage: seus dados não passam por aqui.
 * Mudou a lista de arquivos? Aumente a versão abaixo. */
const VERSION = "toba-v133";
const TILE_CACHE = "toba-tiles-v1";
const TILE_MAX = 3000;
const PLANT_CACHE = "toba-plants-v1"; // mesmo nome do GARDEN_PHOTO_CACHE (garden-book.js)
const NETWORK_TIMEOUT_MS = 4000;
const LIB_CACHE = "toba-libs-v1"; // jsdelivr, sempre com versão fixa na URL
const META_CACHE = "toba-meta-v1"; // bilhete de qual foto está valendo
const SNAP_PREFIX = "toba-foto-"; // toba-foto-<VERSION>-<hora>
const CHECK_EVERY_MS = 60 * 1000; // procura patch no máximo 1 vez por minuto
const CHECK_DELAY_MS = 3000; // deixa a tela abrir antes
const RECHECK_MS = 15 * 60 * 1000; // confere a foto nova de novo (publicação pela metade)
const REFRESH_MS = 24 * 60 * 60 * 1000; // rede de segurança: 1 vez por dia confere tudo
const VERSION_FILE = "./assets/toba-common.js";
const IS_LOCAL = ["localhost", "127.0.0.1"].includes(self.location.hostname);

const PRECACHE = [
  "./",
  "./index.html",
  "./Toba-Perfil.html",
  "./Toba-Amigos.html",
  "./Toba-Cloba.html", // v3.36: 🔮 Pergunte ao Cloba
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/cena-cogumelos.webp",
  "./assets/pwa-register.js",
  "./assets/toba-common.css",
  "./assets/toba-common.js",
  "./assets/toba-cloud.js",
  "./assets/toba-maps.js",
  "./assets/portal.css",
  "./assets/portal.js",
  "./assets/portal-widgets.js",
  "./assets/portal-views.js",
  "./assets/dia-contas.js",
  "./assets/portal-dia.js",
  "./assets/portal-dia.css",
  "./assets/portal-sync.js",
  "./assets/launcher-feed.js", // v2.82: 📱 números do dia pro Toba Launcher
  "./assets/cloba-dados.js", // v3.36: 🔮 Pergunte ao Cloba
  "./assets/cloba-entende.js",
  "./assets/cloba-responde.js",
  "./assets/cloba-especiais.js",
  "./assets/cloba-anota.js",
  "./assets/cloba-anota-tela.js",
  "./assets/cloba.js",
  "./assets/cloba.css",
  "./assets/toba-player.css",
  "./assets/toba-player.js",
  "./assets/perfil.css",
  "./assets/perfil.js",
  "./assets/perfil-hall.js",
  "./assets/perfil-corpo.js", // v3.19: 🔥 Meu corpo e o ano de treino
  "./assets/perfil-corpo.css",
  "./assets/toba-rpg.js", // v2.23: 🗡️ Toba RPG (regras, em toda página do player)
  "./assets/rpg-art.js",
  "./assets/perfil-rpg.js",
  "./assets/rpg-batalha.js",
  "./assets/perfil-rpg.css",
  "./assets/toba-social.js",
  "./assets/amigos.css",
  "./assets/amigos-contas.js",
  "./assets/amigos.js",
  "./TobaBank/TobaBank-Index.html",
  "./TobaBank/TobaBank-Gastos.html",
  "./TobaBank/TobaBank-Investimento.html",
  "./TobaBank/TobaBank-Raxador.html",
  "./TobaBank/css/bank-base.css",
  "./TobaBank/css/gastos.css",
  "./TobaBank/css/investimento.css",
  "./TobaBank/css/raxador.css",
  "./TobaBank/js/bank-core.js",
  "./TobaBank/js/bank-metrics.js",
  "./TobaBank/js/categorias.js",
  "./TobaBank/js/gastos.js",
  "./TobaBank/js/investimento-contas.js", // v3.36
  "./TobaBank/js/investimento.js",
  "./TobaBank/js/investimento-carteira.js",
  "./TobaBank/js/raxador.js",
  "./TobaBank/js/raxador-contas.js",
  "./TobaHealth/TobaHealth-Index.html",
  "./TobaHealth/TobaHealth-Pesagem.html",
  "./TobaHealth/TobaHealth-Relogio.html",
  "./TobaHealth/TobaHealth-Boss.html", // v2.58: 👿 Boss do Sono
  "./TobaHealth/css/boss-sono.css",
  "./TobaHealth/js/boss-contas.js", // v3.25
  "./TobaHealth/js/boss-sono.js",
  "./TobaHealth/TobaHealth-Despertador.html", // v2.68: ⏰ Despertador com desafio
  "./TobaHealth/css/despertador.css",
  "./TobaHealth/js/despertador.js",
  "./TobaHealth/css/relogio.css",
  "./TobaHealth/js/relogio.js",
  "./TobaHealth/TobaHealth-Sync.html",
  "./TobaHealth/js/health-sync.js",
  "./TobaHealth/js/relogio-samsung.js",
  "./TobaHealth/js/relogio-analise.js",
  "./TobaHealth/js/relogio-dia.js",
  "./TobaHealth/js/relogio-balanca.js",
  "./TobaHealth/js/relogio-recordes.js",
  "./TobaHealth/js/relogio-sono.js",
  "./TobaHealth/js/relogio-passos.js",
  "./TobaHealth/js/relogio-horas.js",
  "./TobaHealth/js/relogio-calorias.js",
  "./TobaHealth/js/relogio-stress.js",
  "./TobaHealth/js/relogio-nota.js",
  "./TobaHealth/js/relogio-dieta.js",
  "./TobaHealth/css/relogio-dieta.css",
  "./TobaHealth/js/relogio-menu.js",
  "./TobaHealth/css/relogio-menu.css",
  "./TobaHealth/TobaHealth-Screen.html",
  "./TobaRoutine/TobaRoutine-Screen.html",
  "./TobaRoutine/TobaRoutine-Launcher.html", // v2.82: 📱 ajustes do Toba Launcher
  "./TobaRoutine/js/launcher.js",
  "./TobaRoutine/css/launcher.css",
  "./TobaRoutine/css/screen-routine.css",
  "./TobaRoutine/js/screen-routine.js",
  "./TobaHealth/css/screen.css",
  "./TobaHealth/js/screen-core.js",
  "./TobaHealth/js/screen.js",
  "./TobaHealth/TobaHealth-Treinos.html",
  "./TobaFit/TobaFit-Index.html",
  "./TobaFit/TobaFit-Treinos.html",
  "./TobaFit/css/fit-base.css",
  "./TobaFit/js/fit-core.js",
  "./TobaFit/js/fit-hub.js",
  "./TobaHealth/css/health-base.css",
  "./TobaHealth/css/pesagem.css",
  "./TobaHealth/css/treinos.css",
  "./TobaHealth/css/sessao.css",
  "./TobaHealth/css/alongamento.css",
  "./TobaHealth/css/casa.css",
  "./TobaHealth/css/caminhada.css",
  "./TobaHealth/css/treino-raiox.css",
  "./TobaHealth/css/treino-mes.css",
  "./TobaHealth/css/treinos-tela.css",
  "./TobaHealth/js/health-core.js",
  "./TobaHealth/js/health-metrics.js",
  "./TobaHealth/js/pesagem.js",
  "./TobaHealth/js/pesagem-colar.js",
  "./TobaHealth/js/hall-shared.js",
  "./TobaHealth/js/hall.js",
  "./TobaHealth/js/forca.js",
  "./TobaHealth/js/sessao.js",
  "./TobaHealth/js/sessao-saitama.js",
  "./TobaHealth/js/sessao-alongamento.js",
  "./TobaHealth/js/sessao-casa.js",
  "./TobaHealth/js/sessao-elastico.js",
  "./TobaHealth/js/sessao-caminhada.js",
  "./TobaHealth/js/treinos.js",
  "./TobaHealth/js/treino-raiox.js",
  "./TobaHealth/js/treino-mes.js",
  "./TobaHealth/js/treinos-contas.js",
  "./TobaHealth/js/treinos-tela.js",
  "./TobaHealth/js/treinos-relogio.js",
  "./TobaRoutine/TobaRoutine-Index.html",
  "./TobaRoutine/TobaRoutine-Rotina.html",
  "./TobaRoutine/TobaRoutine-Task.html",
  "./TobaRoutine/TobaRoutine-Agenda.html",
  "./TobaRoutine/TobaRoutine-Calendar.html",
  "./TobaRoutine/css/routine-base.css",
  "./TobaRoutine/css/agenda.css",
  "./TobaRoutine/css/calendar.css",
  "./TobaRoutine/css/task.css",
  "./TobaRoutine/js/routine-metrics.js",
  "./TobaRoutine/js/routine-core.js",
  "./TobaRoutine/js/routine-alerts.js",
  "./TobaRoutine/js/routine.js",
  "./TobaRoutine/js/routine-plan.js",
  "./TobaRoutine/js/routine-task-sheet.js",
  "./TobaRoutine/js/task.js",
  "./TobaRoutine/js/agenda-contas.js",
  "./TobaRoutine/js/agenda.js",
  "./TobaRoutine/js/routine-dates.js",
  "./TobaRoutine/js/task-contas.js",
  "./TobaRoutine/js/task-encaixe.js",
  "./TobaRoutine/js/routine-events.js",
  "./TobaRoutine/js/calendar.js",
  "./TobaRoutine/TobaRoutine-Garden.html",
  "./TobaRoutine/css/garden.css",
  "./TobaRoutine/css/garden-shelf.css",
  "./TobaRoutine/js/garden-metrics.js",
  "./TobaRoutine/js/garden-shelf.js",
  "./TobaRoutine/js/garden.js",
  "./TobaRoutine/js/garden-book.js",
  "./TobaRoutine/js/garden-book-ui.js",
  "./TobaDiet/TobaDiet-Index.html",
  "./TobaDiet/css/diet.css",
  "./TobaDiet/js/diet-foods.js",
  "./TobaDiet/js/diet-metrics.js",
  "./TobaDiet/js/diet-shopping.js",
  "./TobaDiet/js/diet-core.js",
  "./TobaDiet/js/diet.js",
  "./TobaKitchen/TobaKitchen-Index.html",
  "./TobaKitchen/TobaKitchen-Receitas.html",
  "./TobaKitchen/TobaKitchen-Semana.html",
  "./TobaKitchen/TobaKitchen-Compras.html",
  "./TobaKitchen/css/kitchen-base.css",
  "./TobaKitchen/css/receitas.css",
  "./TobaKitchen/css/semana.css",
  "./TobaKitchen/css/compras.css",
  "./TobaKitchen/js/kitchen-recipes.js",
  "./TobaKitchen/js/kitchen-core.js",
  "./TobaKitchen/js/receitas-contas.js",
  "./TobaKitchen/js/cozinha.js",
  "./TobaKitchen/js/receitas.js",
  "./TobaKitchen/js/chas.js",
  "./TobaKitchen/js/sorvetes.js",
  "./TobaKitchen/js/semana-contas.js",
  "./TobaKitchen/js/semana.js",
  "./TobaKitchen/js/compras-contas.js",
  "./TobaKitchen/js/compras-escolher.js",
  "./TobaKitchen/js/compras-editar.js",
  "./TobaKitchen/js/compras.js",
  "./TobaRacing/TobaRacing-Index.html",
  "./TobaRacing/TobaRacing-Combustivel.html",
  "./TobaRacing/TobaRacing-Telemetria.html", // v2.42: 📡 Telemetria (Raio-X e análises saíram do hub)
  "./TobaRacing/css/racing-base.css",
  "./TobaRacing/css/combustivel.css", // v3.07
  "./TobaRacing/js/racing-metrics.js",
  "./TobaRacing/js/racing-core.js",
  "./TobaRacing/js/racing-drive.js",
  "./TobaRacing/js/racing-stats.js",
  "./TobaRacing/js/racing-hub.js",
  "./TobaRacing/js/combustivel-painel.js", // v3.07
  "./TobaRacing/js/combustivel-graficos.js", // v3.07
  "./TobaRacing/js/combustivel.js",
  "./TobaRacing/js/combustivel-colar.js", // v3.09
  "./TobaTurism/TobaTurism-Index.html",
  "./TobaTurism/TobaTurism-Places.html",
  "./TobaTurism/css/turism-base.css",
  "./TobaTurism/js/turism-metrics.js",
  "./TobaTurism/js/turism-core.js",
  "./TobaTurism/css/places.css", // v3.16
  "./TobaTurism/js/places-contas.js", // v3.16
  "./TobaTurism/js/places-dupla.js", // v3.18
  "./TobaTurism/js/places-map.js",
  "./TobaTurism/js/places-tela.js", // v3.16
  "./TobaTurism/js/places-varios.js", // v3.35
  "./TobaTurism/js/places.js",
  "./TobaRacing/TobaDrive/TobaDrive.html",
  "./TobaRacing/TobaDrive/css/drive-base.css",
  "./TobaRacing/TobaDrive/css/drive.css",
  "./TobaRacing/TobaDrive/js/drive-metrics.js",
  "./TobaRacing/TobaDrive/js/drive-contas.js",
  "./TobaRacing/TobaDrive/js/drive-core.js",
  "./TobaRacing/TobaDrive/js/drive-tela.js",
  "./TobaRacing/TobaDrive/js/drive-radar.js",
  "./TobaRacing/TobaDrive/js/drive-route.js",
  "./TobaRacing/TobaDrive/js/drive.js",
  "./TobaRacing/TobaDrive/js/drive-fixmap.js",
  "./TobaRacing/TobaDrive/js/drive-tools.js",
  "./TobaRacing/TobaDrive/js/drive-models.js",
  "./TobaRacing/TobaDrive/js/drive-map.js",
  "./TobaRacing/TobaDrive/js/drive-game.js",
  "./TobaRacing/TobaDrive/TobaDrive-Auto.html",
  "./TobaRacing/TobaDrive/css/auto-map.css",
  "./TobaRacing/TobaDrive/js/auto-map.js",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js",
  "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css",
];

/* ---------------------------------------------------------------------
 * 📸 Foto do site
 * ------------------------------------------------------------------- */
const LOCAL_FILES = PRECACHE.filter((url) => url.startsWith("./"));
const LIB_FILES = PRECACHE.filter((url) => !url.startsWith("./"));
const LOCAL_PATHS = new Set(LOCAL_FILES.map((url) => new URL(url, self.location.href).pathname));
const META_URL = new URL("./__toba-foto", self.location.href).href;

let metaMemo = null; // Promise do bilhete { name, at, checks }
let building = null;
let lastCheck = 0;
const pageSnap = new Map(); // tela aberta -> foto com que ela começou (não mistura no meio)

function readMeta() {
  if (!metaMemo) {
    metaMemo = caches.open(META_CACHE)
      .then((cache) => cache.match(META_URL))
      .then((hit) => (hit ? hit.json() : null))
      .catch(() => null);
  }
  return metaMemo;
}

async function writeMeta(meta) {
  const cache = await caches.open(META_CACHE);
  await cache.put(META_URL, new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));
  metaMemo = Promise.resolve(meta);
}

// Baixa TODOS os arquivos e só então troca. Caiu a rede no meio = a foto antiga continua.
// v3.01: logo depois de publicar, o servidor ainda entrega uns arquivos novos e outros
// velhos por até 10 min, e a tela abria pela metade. O endereço com a hora (?foto=) fura
// essa cópia velha. A conferência de depois (checks 1) já pode ir no endereço normal, que
// quase tudo volta "não mudou", sem baixar de novo.
//
// E o próprio navegador guarda na memória, por 10 min, o JS/CSS que outra tela já usou, sem
// perguntar pro sw: depois da troca de foto vinha página nova com JS velho. O "no-cache"
// na cópia guardada obriga a perguntar sempre (a resposta sai da foto, não da internet).
function askAgain(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-cache");
  headers.delete("Expires");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const freshUrl = (url) => `${url}?foto=${Date.now()}`;

function buildSnapshot(checks) {
  if (building) return building;
  building = (async () => {
    const old = await readMeta();
    const name = `${SNAP_PREFIX}${VERSION}-${Date.now()}`;
    try {
      const cache = await caches.open(name);
      const queue = LOCAL_FILES.slice();
      const worker = async () => {
        while (queue.length) {
          const url = queue.shift();
          const response = await fetch(checks ? url : freshUrl(url), { cache: "no-cache" });
          if (response.ok) await cache.put(url, askAgain(response));
          else if (response.status !== 404) throw new Error(`${url}: ${response.status}`);
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      if (!(await cache.match("./index.html")) || !(await cache.match(VERSION_FILE))) throw new Error("foto incompleta");
      // Saiu outro patch enquanto baixava? Joga fora e tenta na próxima tela.
      const [mine, live] = await Promise.all([cache.match(VERSION_FILE), fetch(freshUrl(VERSION_FILE), { cache: "no-cache" })]);
      if (live.ok && (await mine.text()) !== (await live.text())) throw new Error("mudou no meio");
      if (!(await caches.has(name))) throw new Error("foto apagada no meio");
      await writeMeta({ name, at: Date.now(), checks });
    } catch (err) {
      await caches.delete(name);
      throw err;
    }
    // Guarda a atual e a anterior (tela que já estava aberta termina com a dela)
    // e as recentes: o sw novo pode estar montando a dele ao mesmo tempo (v3.02)
    const keep = [name, old && old.name];
    const isRecent = (k) => Date.now() - Number(k.split("-").pop()) < RECHECK_MS;
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(SNAP_PREFIX) && !keep.includes(k) && !isRecent(k)).map((k) => caches.delete(k)));
  })().finally(() => { building = null; });
  return building;
}

// Saiu patch? Compara só o toba-common.js. Falhou = tenta na próxima tela.
async function checkForPatch() {
  if (building || Date.now() - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = Date.now();
  await new Promise((resolve) => setTimeout(resolve, CHECK_DELAY_MS));
  const meta = await readMeta();
  if (!meta) return buildSnapshot(0);
  const age = Date.now() - meta.at;
  if (age > REFRESH_MS || (!meta.checks && age > RECHECK_MS)) return buildSnapshot(1);
  const response = await fetch(freshUrl(VERSION_FILE), { cache: "no-cache" });
  if (!response.ok) return undefined;
  const cache = await caches.open(meta.name);
  const mine = await cache.match(VERSION_FILE);
  if (mine && (await mine.text()) === (await response.text())) return undefined;
  return buildSnapshot(0);
}

async function snapshotFirst(event) {
  const request = event.request;
  const isPage = request.mode === "navigate";
  const meta = await readMeta();
  let name = (!isPage && pageSnap.get(event.clientId)) || (meta && meta.name);
  if (isPage && event.resultingClientId && name) {
    if (pageSnap.size > 30) pageSnap.delete(pageSnap.keys().next().value);
    pageSnap.set(event.resultingClientId, name);
  }
  if (name && !(await caches.has(name))) name = meta && meta.name;
  // caches.match com cacheName não cria cache vazio se o Android tiver limpado a foto
  const hit = name ? await caches.match(request, { cacheName: name, ignoreSearch: true }) : null;
  return hit || networkFirst(request);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      buildSnapshot(0),
      caches.open(LIB_CACHE).then((cache) => Promise.all(LIB_FILES.map(async (url) => {
        if (!(await cache.match(url))) await cache.add(url).catch(() => null);
      }))),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = [VERSION, TILE_CACHE, PLANT_CACHE, LIB_CACHE, META_CACHE];
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k) && !k.startsWith(SNAP_PREFIX)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function networkFirst(request) {
  return new Promise((resolve) => {
    let settled = false;
    // Sem cópia no cache, só uma PÁGINA cai no portal. JS/CSS/ícone faltando
    // devolvem erro de rede: entregar o index.html no lugar de um .js quebrava
    // a tela offline sem aviso (o navegador tentava rodar HTML como script).
    const fromCache = () =>
      caches.match(request, { ignoreSearch: true })
        .then((hit) => hit || (request.mode === "navigate" ? caches.match("./index.html") : undefined));
    const timer = setTimeout(() => {
      fromCache().then((hit) => { if (hit && !settled) { settled = true; resolve(hit); } });
    }, NETWORK_TIMEOUT_MS);
    // "no-cache": confere com o servidor se o arquivo mudou, em vez de usar a
    // cópia de até 10 min que o GitHub Pages deixa no navegador. Sem isso, logo
    // depois de publicar, a página nova podia carregar com um JS antigo.
    fetch(request, { cache: "no-cache" })
      .then((response) => {
        clearTimeout(timer);
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        if (!settled) { settled = true; resolve(response); }
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then((hit) => {
          if (!settled) { settled = true; resolve(hit || Response.error()); }
        });
      });
  });
}

function cacheFirst(request) {
  return caches.match(request).then((hit) =>
    hit || fetch(request).then((response) => {
      if (response && (response.ok || response.type === "opaque")) {
        const copy = response.clone();
        caches.open(LIB_CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    }),
  );
}

// Tile do mapa base: TomTom (display/raster) e CARTO. Trânsito fica de fora (é ao vivo).
function isMapTile(url) {
  return (url.hostname === "api.tomtom.com" && url.pathname.startsWith("/maps/orbis/display/raster/tile/"))
    || url.hostname === "basemaps.cartocdn.com";
}

let tilePuts = 0;

function trimTiles(cache) {
  return cache.keys().then((keys) => {
    // keys() vem na ordem em que entrou: apaga os mais antigos
    const extra = keys.length - TILE_MAX;
    return extra > 0 ? Promise.all(keys.slice(0, extra).map((k) => cache.delete(k))) : null;
  });
}

function tileFirst(request) {
  return caches.open(TILE_CACHE).then((cache) =>
    cache.match(request).then((hit) =>
      hit || fetch(request).then((response) => {
        if (response && response.ok) {
          cache.put(request, response.clone()).then(() => {
            tilePuts += 1;
            if (tilePuts % 100 === 0) trimTiles(cache);
          }).catch(() => {});
        }
        return response;
      }),
    ),
  );
}

// Foto de planta do Commons: só a resposta CORS "ok" entra (a opaca pesa demais na cota)
function plantFirst(request) {
  return caches.open(PLANT_CACHE).then((cache) =>
    cache.match(request, { ignoreVary: true }).then((hit) =>
      hit || fetch(request).then((response) => {
        if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
        return response;
      }),
    ),
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    if (!IS_LOCAL && LOCAL_PATHS.has(url.pathname)) {
      event.respondWith(snapshotFirst(event));
      if (request.mode === "navigate") event.waitUntil(checkForPatch().catch(() => {}));
    } else {
      event.respondWith(networkFirst(request));
    }
  } else if (url.hostname === "cdn.jsdelivr.net") {
    event.respondWith(cacheFirst(request));
  } else if (isMapTile(url)) {
    event.respondWith(tileFirst(request));
  } else if (url.hostname === "upload.wikimedia.org" && url.pathname.startsWith("/wikipedia/commons/thumb/")) {
    event.respondWith(plantFirst(request));
  }
});

// Toque numa notificação do Toba (ex.: "Descanso acabou"): volta para a aba
// do app se ela ainda estiver aberta, senão abre a página do aviso.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const same = list.find((client) => client.url.split("#")[0] === url.split("#")[0]) || list[0];
      if (same) return same.focus();
      return self.clients.openWindow(url);
    }),
  );
});
