/* =====================================================================
 * Toba Turism · núcleo do app (desde v1.55)
 * - Depende de ../assets/toba-common.js e de turism-metrics.js (regras).
 * - Banco único no localStorage: "TOBA_TURISM_DB". Depois de publicado,
 *   NUNCA mude a chave nem renomeie campos (ver CLAUDE.md, seção 3.13).
 * - Cada página define onTurismDataReplaced() para redesenhar a tela
 *   depois de importar backup ou apagar tudo.
 * ===================================================================== */
const TURISM_KEY = "TOBA_TURISM_DB";
const TURISM_BACKUP_KEY = "TOBA_TURISM_DB_AUTO_BACKUP";

// Trava: fica false se o banco salvo estiver ilegível, para não sobrescrever.
let isTurismDbLoaded = false;
let turismRaw = null; // texto guardado que o turismDb da memória representa (v3.18: a lista junto confere antes de gravar)

function createEmptyTurismDb() {
  return {
    version: 1,
    lists: [], // [{ id: "l-<ts>-<rand4>", name, emoji, city, createdAt: ms }]
    places: [], // [{ id: "p-<ts>-<rand4>", listId, name, url, address, note, tags: [keys de TURISM_TAGS],
    //             status: "want"|"been", rating: key de TURISM_RATINGS|null, visitedAt: "AAAA-MM-DD"|null, addedAt: ms,
    //             v1.56: kind: key de TURISM_KINDS|null, value: key de TURISM_VALUES|null, again: "sim"|"nao"|null,
    //                    lat/lng: number|null (pino do 🗺️ Mapa), geoMiss: bool (busca automática não achou),
    //             v1.57: region: "" | texto livre até 40 (bairro/região, ex. "Pinheiros", "Zona Sul"),
    //             v1.65: review: "" | texto livre até 500 (como foi a visita; só de quem "já foi"),
    //             v3.16 (opcionais): visits: ["AAAA-MM-DD"] (outras idas; a primeira segue no visitedAt),
    //                    pinBy: "mao" (pino posto pela pessoa: o app nunca troca sozinho),
    //             v3.18 (opcionais): hot: true (⭐ quero muito); só em lista junto: by (uid de quem pôs),
    //                    others: { uid: o que a pessoa achou }, base: última cópia combinada com a nuvem }]
    //             v3.35 (opcional): buzz: texto até 500 (🗣️ o que as últimas resenhas dizem; só deste celular/conta)
    // lists[] v3.18 (opcionais): share (👥 lista junto, ver places-dupla.js) e gone: [{ id, at }] (apagados que faltam subir)
  };
}

// "Migração": todo campo novo ganha default AQUI (load e import passam por ela).
function normalizeTurismDb(db) {
  const base = createEmptyTurismDb();
  const out = { ...base, ...(db && typeof db === "object" && !Array.isArray(db) ? db : {}) };
  out.lists = Array.isArray(out.lists) ? out.lists.filter((l) => l && typeof l === "object" && l.id !== undefined) : [];
  out.lists.forEach((l) => {
    l.id = String(l.id);
    if (l.name === undefined) l.name = "Lista sem nome";
    if (l.emoji === undefined) l.emoji = "📍";
    if (l.city === undefined) l.city = "";
    if (l.createdAt === undefined) l.createdAt = 0;
    // v3.18
    if (l.share !== undefined && !(l.share && typeof l.share === "object" && typeof l.share.id === "string" && Array.isArray(l.share.ids))) delete l.share;
  });
  out.places = Array.isArray(out.places) ? out.places.filter((p) => p && typeof p === "object" && p.id !== undefined) : [];
  out.places.forEach((p) => {
    p.id = String(p.id);
    p.listId = String(p.listId ?? "");
    if (p.name === undefined) p.name = "";
    if (p.url === undefined) p.url = "";
    if (p.address === undefined) p.address = "";
    if (p.note === undefined) p.note = "";
    if (!Array.isArray(p.tags)) p.tags = [];
    if (p.status !== "been") p.status = "want";
    if (p.rating === undefined) p.rating = null;
    if (p.visitedAt === undefined) p.visitedAt = null;
    if (p.addedAt === undefined) p.addedAt = 0;
    // v1.56
    if (p.kind === undefined) p.kind = null;
    if (p.value === undefined) p.value = null;
    if (p.again === undefined) p.again = null;
    if (p.lat === undefined || p.lng === undefined || !Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lng)) || p.lat === null || p.lng === null) {
      p.lat = null;
      p.lng = null;
    } else {
      p.lat = Number(p.lat);
      p.lng = Number(p.lng);
    }
    if (p.geoMiss === undefined) p.geoMiss = false;
    // v1.57
    p.region = p.region === undefined || p.region === null ? "" : String(p.region).slice(0, 40);
    // v1.65
    p.review = p.review === undefined || p.review === null ? "" : String(p.review).slice(0, 500);
    // v3.16: só existe em quem voltou no lugar
    if (p.visits !== undefined && !Array.isArray(p.visits)) delete p.visits;
    // v3.35: só existe em quem veio com as resenhas
    if (p.buzz !== undefined) {
      if (typeof p.buzz === "string" && p.buzz) p.buzz = p.buzz.slice(0, TURISM_BUZZ_MAX);
      else delete p.buzz;
    }
    // Sem pino mas o link comprido do Maps tem a coordenada: usa ela (só em memória até a próxima gravação)
    if (p.lat === null) {
      const coords = turismCoordsFromUrl(p.url);
      if (coords) Object.assign(p, coords);
    }
  });
  return out;
}

// v3.30: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openTurismDb(raw, db) {
  tobaDbOpen(TURISM_KEY, raw, db, { normalize: normalizeTurismDb });
  return db;
}

function loadTurismDb() {
  const raw = localStorage.getItem(TURISM_KEY);
  turismRaw = raw;
  if (!raw) {
    isTurismDbLoaded = true;
    return openTurismDb(null, createEmptyTurismDb());
  }
  try {
    const db = normalizeTurismDb(JSON.parse(raw));
    isTurismDbLoaded = true;
    return openTurismDb(raw, db);
  } catch (err) {
    console.error("Banco do Turism ilegível; gravação travada.", err);
    return createEmptyTurismDb();
  }
}

let turismDb = loadTurismDb();

function saveTurismDb(options = {}) {
  if (!isTurismDbLoaded) {
    showPageMessage("Os dados salvos do Tourism estão ilegíveis, então nada foi gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
    return false;
  }
  // v2.20: a cópia de segurança é "se der, deu" (tobaStoreDb no toba-common):
  // se ela não couber, o banco de verdade é gravado mesmo assim
  if (!tobaDbWrite(TURISM_KEY, TURISM_BACKUP_KEY, turismDb, options)) {
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  turismRaw = localStorage.getItem(TURISM_KEY);
  if (typeof onTurismSaved === "function") onTurismSaved(); // 👥 lista junto (places-dupla.js)
  if (!options.silent) tobaSaved();
  return true;
}

// Muda e grava. Não gravou? Volta tudo como estava e devolve false (a folha fica aberta).
function turismCommit(change, options = { silent: true }) {
  const before = JSON.stringify(turismDb);
  change();
  if (saveTurismDb(options)) return true;
  turismDb = normalizeTurismDb(JSON.parse(before));
  return false;
}

function turismNewId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// Abre link de fora (Google Maps). No app Android o WebView manda pro app do Maps.
function turismOpenExternal(url) {
  if (!url) return;
  if (tobaIsApp()) {
    window.location.href = url;
    return;
  }
  const win = window.open(url, "_blank", "noopener");
  if (!win) window.location.href = url;
}

function onTurismDataReplaced() {}

/* Backup do app (objeto do banco puro; não confundir com o backup geral) */
function exportTurismBackup() {
  tobaDownloadJson(turismDb, `toba_turism_backup_${toIsoDate()}.json`);
}

async function importTurismBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
    if (!data || typeof data !== "object" || !Array.isArray(data.lists) || !Array.isArray(data.places)) throw new Error("Não é backup do Turism");
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup do Toba Tourism.", { title: "Arquivo inválido", icon: "🤨" });
    return;
  }
  const before = turismDb;
  const wasLoaded = isTurismDbLoaded;
  turismDb = normalizeTurismDb(data);
  isTurismDbLoaded = true;
  if (!saveTurismDb({ silent: true, replace: true })) {
    turismDb = before;
    isTurismDbLoaded = wasLoaded;
    return; // já avisou que não coube
  }
  closeDataModal();
  onTurismDataReplaced();
  showPageMessage("Backup restaurado!", { title: "Tudo de volta", icon: "✅" });
}

async function resetTurismData() {
  const shared = turismDb.lists.some((l) => l.share);
  const ok = await showPageMessage(`Apaga TUDO do Toba Tourism (todas as listas e lugares). Não dá para desfazer!${shared ? " As listas que tu monta junto com alguém voltam da nuvem: pra largar elas, usa o Sair dentro da lista." : ""}`, { title: "Apagar tudo?", icon: "🚨", confirm: true, confirmLabel: "Apagar tudo" });
  if (!ok) return;
  localStorage.removeItem(TURISM_KEY); // só a chave deste app
  turismRaw = null;
  turismDb = createEmptyTurismDb();
  isTurismDbLoaded = true;
  closeDataModal();
  onTurismDataReplaced();
}

tobaSetupApp({
  name: "Toba Tourism",
  exportBackup: exportTurismBackup,
  importBackup: importTurismBackup,
  resetData: resetTurismData,
});

if (!isTurismDbLoaded) {
  showPageMessage("Não consegui ler os dados salvos, então nada será gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
}
