/* =====================================================================
 * Toba Drive · núcleo do app (desde v1.65)
 * - Depende de ../assets/toba-common.js (datas, avisos, ⚙️).
 * - Banco único no localStorage: "TOBA_DRIVE_DB". Depois de publicado,
 *   NUNCA mude a chave nem renomeie campos (ver CLAUDE.md, seção 3.14).
 * - Cada página define onDriveDataReplaced() para redesenhar a tela
 *   depois de importar backup ou apagar tudo.
 * ===================================================================== */
const DRIVE_KEY = "TOBA_DRIVE_DB";
const DRIVE_BACKUP_KEY = "TOBA_DRIVE_DB_AUTO_BACKUP";
const DRIVE_RECENT_MAX = 12;
// v2.20: viagens NUNCA mais são cortadas (antes: 500, e os km/troféus do Drive desciam). Cada uma tem ~300 bytes.

// Trava: fica false se o banco salvo estiver ilegível, para não sobrescrever.
const DRIVE_REPORTS_MAX = 60; // v2.14: 📍 marcados no carro
let isDriveDbLoaded = false;

function createEmptyDriveDb() {
  return {
    version: 1,
    favorites: [], // [{ id: "fv-..", name, emoji, lat, lng, address, createdAt }]
    recent: [], // [{ name, address, lat, lng, at (ms), placeId? }] (mais novo primeiro)
    trips: [], // [{ id: "t-..", date, startedAt, endedAt, name, lat, lng, km, arrived, etaS?, source?: "auto", autoAt?, autoAts? (v2.03), joined? (v2.03: quantos pedaços), stops?/stopMs?/stopNames? (v2.05: paradas no caminho), parts? (v2.05: pedaços originais de um 🔗 Juntar, pro ✂️ Separar) }]
    autoSkip: [], // v2.02: "at" das viagens do Android Auto que foram apagadas (não voltam no import)
    limitFixes: [], // v2.13: ✏ correções de limite [{ id: "lf-..", lat, lng, head (rumo), kmh (-1 = sem limite), way? (via do OSM), street?, at, path? (v2.38: trecho [[lat,lng]] do ▶ ao ⏹), len? (m), both? (vale nos dois sentidos), endStreet? }]
    radarFixes: [], // v2.13: 📸/🚫 marcações de radar [{ id: "rf-..", kind: "add"|"del", lat, lng, head (sentido), limit?, street?, at, both? (v2.38: radar dos dois sentidos), any? (v2.45: 🚫 qualquer rumo) }] (drive-radar.js)
    reportSkip: [], // v2.14: "at" dos 📍 já resolvidos (não voltam do carro)
    reports: [], // v2.14: 📍 marcados no Android Auto pra conferir [{ at (id), kind: "radar"|"limit"|"check", lat, lng, head, kmh, limit, street, nav, ahead? (v2.38, APK 4.0: a rota até o fim da rua [[lat,lng]]) }]
  };
}

function driveNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function driveValidPoint(p) {
  return p && driveNum(p.lat) !== null && driveNum(p.lng) !== null && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

// v2.38: desenho de um trecho [[lat,lng], ...] (2 a 200 pontos, 6 casas) ou null
function driveCleanPath(raw) {
  if (!Array.isArray(raw)) return null;
  const pts = raw
    .filter((q) => Array.isArray(q) && driveNum(q[0]) !== null && driveNum(q[1]) !== null && Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180)
    .map((q) => [Math.round(Number(q[0]) * 1e6) / 1e6, Math.round(Number(q[1]) * 1e6) / 1e6]);
  return pts.length >= 2 && pts.length <= 200 ? pts : null;
}

// "Migração": todo campo novo ganha default AQUI (load e import passam por ela).
function normalizeDriveDb(db) {
  const base = createEmptyDriveDb();
  const out = { ...base, ...(db && typeof db === "object" ? db : {}) };
  out.favorites = (Array.isArray(out.favorites) ? out.favorites : []).filter(driveValidPoint).map((f) => ({
    id: String(f.id || `fv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    name: String(f.name || "Favorito"),
    emoji: String(f.emoji || "⭐"),
    lat: Number(f.lat),
    lng: Number(f.lng),
    address: String(f.address || ""),
    createdAt: Number(f.createdAt) || 0,
  }));
  out.recent = (Array.isArray(out.recent) ? out.recent : []).filter(driveValidPoint).map((r) => ({
    ...r,
    name: String(r.name || "Destino"),
    address: String(r.address || ""),
    lat: Number(r.lat),
    lng: Number(r.lng),
    at: Number(r.at) || 0,
  }));
  out.trips = (Array.isArray(out.trips) ? out.trips : []).filter((t) => t && typeof t.date === "string");
  out.autoSkip = (Array.isArray(out.autoSkip) ? out.autoSkip : []).map(Number).filter((n) => n > 0).slice(-400);
  // v2.13: ✏ correções de limite (banco antigo não tem: vira [])
  out.limitFixes = (Array.isArray(out.limitFixes) ? out.limitFixes : [])
    .filter((x) => x && driveValidPoint(x) && driveNum(x.head) !== null && driveNum(x.kmh) && (Number(x.kmh) === -1 || (Number(x.kmh) >= 5 && Number(x.kmh) < 200)))
    .map((x) => ({
      id: String(x.id || `lf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      lat: Number(x.lat),
      lng: Number(x.lng),
      head: Number(x.head),
      kmh: Number(x.kmh),
      ...(Number(x.way) ? { way: Number(x.way) } : {}),
      street: String(x.street || ""),
      at: Number(x.at) || 0,
      // v2.38: trecho desenhado no mapinha (correção antiga não tem: vale o ponto, como antes)
      ...(driveCleanPath(x.path) ? { path: driveCleanPath(x.path), len: Math.max(0, Math.round(Number(x.len) || 0)) } : {}),
      ...(x.both ? { both: true } : {}),
      ...(x.endStreet ? { endStreet: String(x.endStreet) } : {}),
    })); // v3.26: sem limite (cortava em 300 e a mais antiga sumia calada)
  // v2.13: 📸/🚫 marcações de radar (banco antigo não tem: vira [])
  out.radarFixes = (Array.isArray(out.radarFixes) ? out.radarFixes : [])
    .filter((x) => x && driveValidPoint(x) && driveNum(x.head) !== null && (x.kind === "add" || x.kind === "del"))
    .map((x) => ({
      id: String(x.id || `rf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      kind: x.kind,
      lat: Number(x.lat),
      lng: Number(x.lng),
      head: Number(x.head),
      ...(x.kind === "add" && Number(x.limit) >= 5 && Number(x.limit) < 200 ? { limit: Number(x.limit) } : {}),
      street: String(x.street || ""),
      at: Number(x.at) || 0,
      ...(x.kind === "add" && x.both ? { both: true } : {}), // v2.38: radar dos dois sentidos
      ...(x.kind === "del" && x.any === true ? { any: true } : {}), // v2.45: 🚫 de radar sem sentido (qualquer rumo)
    })); // v3.26: sem limite (cortava em 300 e a mais antiga sumia calada)
  // v2.14: 📍 marcados no carro (banco antigo não tem: vira [])
  out.reportSkip = (Array.isArray(out.reportSkip) ? out.reportSkip : []).map(Number).filter((n) => n > 0).slice(-100);
  out.reports = (Array.isArray(out.reports) ? out.reports : [])
    .filter((x) => x && driveValidPoint(x) && Number(x.at) > 0)
    .map((x) => ({
      at: Number(x.at),
      kind: x.kind === "radar" || x.kind === "limit" ? x.kind : "check",
      lat: Number(x.lat),
      lng: Number(x.lng),
      head: Number.isFinite(Number(x.head)) ? Math.round(Number(x.head)) : 0,
      kmh: Math.max(0, Math.round(Number(x.kmh) || 0)),
      limit: Math.max(0, Math.round(Number(x.limit) || 0)),
      street: String(x.street || ""),
      nav: Boolean(x.nav),
      ...(driveCleanPath(x.ahead) ? { ahead: driveCleanPath(x.ahead) } : {}), // v2.38 (APK 4.0)
    }))
    .slice(-DRIVE_REPORTS_MAX);
  out.trips.forEach((t) => {
    t.km = Number(t.km) || 0;
    t.arrived = Boolean(t.arrived);
    if (t.etaS !== undefined) t.etaS = Math.max(0, Math.round(Number(t.etaS) || 0)); // v1.67: previsão no Partiu
  });
  return out;
}

// v3.28: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openDriveDb(raw, db) {
  tobaDbOpen(DRIVE_KEY, raw, db, { normalize: normalizeDriveDb, sets: ["autoSkip", "reportSkip"] });
  return db;
}

function loadDriveDb() {
  const raw = localStorage.getItem(DRIVE_KEY);
  if (!raw) {
    isDriveDbLoaded = true;
    return openDriveDb(null, createEmptyDriveDb());
  }
  try {
    const db = normalizeDriveDb(JSON.parse(raw));
    isDriveDbLoaded = true;
    return openDriveDb(raw, db);
  } catch (err) {
    console.error("Banco do Drive ilegível; gravação travada.", err);
    return createEmptyDriveDb();
  }
}

let driveDb = loadDriveDb();

// v2.02 (APK 2.7): rota feita só no Android Auto entra no histórico (tobaMergeAutoTrips do toba-common).
// Com esta página aberta o import é aqui, no driveDb da memória (o toba-common não grava por cima).
window.TOBA_DRIVE_LIVE = true;
function driveImportAutoTrips() {
  if (!isDriveDbLoaded || typeof tobaMergeAutoTrips !== "function") return 0;
  const n = tobaMergeAutoTrips(driveDb);
  if (n) saveDriveDb({ silent: true });
  return n;
}

// v2.14 (APK 3.5): 📍 marcados no Android Auto entram na lista pra conferir (mesmo "at" não
// duplica). Guardou? avisa o carro pra apagar a cópia dele. Devolve quantos entraram.
function driveImportAutoReports() {
  if (!isDriveDbLoaded || typeof tobaReadAutoReports !== "function") return 0;
  const car = tobaReadAutoReports();
  if (!car.length) return 0;
  const have = new Map(driveDb.reports.map((r) => [r.at, r]));
  const skip = new Set(driveDb.reportSkip || []);
  let n = 0;
  car.forEach((c) => {
    const at = Number(c && c.at);
    if (!at || skip.has(at) || !driveValidPoint(c)) return;
    const kind = c.kind === "radar" || c.kind === "limit" ? c.kind : "check";
    const mine = have.get(at);
    if (mine) {
      if (mine.kind === "check" && kind !== "check") mine.kind = kind; // escolheu depois no carro
      return;
    }
    driveDb.reports.push({
      at,
      kind,
      lat: Number(c.lat),
      lng: Number(c.lng),
      head: Math.round(Number(c.head) || 0),
      kmh: Math.max(0, Math.round(Number(c.kmh) || 0)),
      limit: Math.max(0, Math.round(Number(c.limit) || 0)),
      street: String(c.street || ""),
      nav: Boolean(c.nav),
      ...(driveCleanPath(c.ahead) ? { ahead: driveCleanPath(c.ahead) } : {}), // v2.38 (APK 4.0): rota até o fim da rua
    });
    n++;
  });
  driveDb.reports = driveDb.reports.sort((a, b) => a.at - b.at).slice(-DRIVE_REPORTS_MAX);
  if (n && !saveDriveDb({ silent: true })) return 0;
  tobaAutoReportsDone(car.map((c) => Number(c && c.at)).filter(Boolean));
  return n;
}

function saveDriveDb(options = {}) {
  if (!isDriveDbLoaded) return false;
  // v2.20: a cópia de segurança é "se der, deu" (tobaStoreDb no toba-common):
  // se ela não couber, o banco de verdade é gravado mesmo assim
  if (!tobaDbWrite(DRIVE_KEY, DRIVE_BACKUP_KEY, driveDb, options)) {
    // v3.26: não gravou = a tela volta pro que está guardado de verdade (quem chamou confere o false)
    driveDb = loadDriveDb();
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  if (!options.silent) tobaSaved();
  if (typeof tobaShareDriveFavs === "function") tobaShareDriveFavs(driveDb); // v1.80: ⭐ no Android Auto
  if (typeof tobaShareDriveTuning === "function") tobaShareDriveTuning(driveDb); // v2.13: ✏ limites + 🧠 teu ritmo
  return true;
}

function driveNewId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// Destino escolhido vai pro topo dos recentes (mesmo ponto não repete)
function driveRememberRecent(dest) {
  if (!driveValidPoint(dest)) return;
  const same = (r) => driveDist([r.lat, r.lng], [dest.lat, dest.lng]) < 40;
  driveDb.recent = [
    { name: dest.name || "Destino", address: dest.address || "", lat: Number(dest.lat), lng: Number(dest.lng), at: Date.now(), ...(dest.placeId ? { placeId: String(dest.placeId) } : {}) },
    ...driveDb.recent.filter((r) => !same(r)),
  ].slice(0, DRIVE_RECENT_MAX);
  saveDriveDb({ silent: true });
}

// v2.03: a viagem caiu no meio e tu seguiu pro MESMO destino em até 15 min sem ter chegado
// (tobaTripToContinue do toba-common)? gruda na anterior: uma viagem só, km somados.
// Devolve a viagem gravada (a nova ou a anterior que cresceu) ou null se não coube (v3.26).
function driveAddTrip(trip) {
  const prev = typeof tobaTripToContinue === "function" ? tobaTripToContinue(driveDb.trips, trip) : null;
  if (prev) {
    tobaJoinTrip(prev, trip);
    if (trip.autoAt && typeof tobaTripAddAutoAt === "function") tobaTripAddAutoAt(prev, Number(trip.autoAt));
    return saveDriveDb({ silent: true }) ? prev : null;
  }
  driveDb.trips.push({ id: driveNewId("t"), ...trip });
  return saveDriveDb({ silent: true }) ? driveDb.trips[driveDb.trips.length - 1] : null;
}

function onDriveDataReplaced() {}

/* Backup do app (objeto do banco puro; não confundir com o backup geral) */
function exportDriveBackup() {
  tobaDownloadJson(driveDb, `toba_drive_backup_${toIsoDate()}.json`);
}

async function importDriveBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
    if (!data || !Array.isArray(data.favorites) || !Array.isArray(data.trips)) throw new Error("Não é backup do Drive");
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup do Toba Drive.", { title: "Arquivo inválido", icon: "🤨" });
    return;
  }
  driveDb = normalizeDriveDb(data);
  isDriveDbLoaded = true;
  if (!saveDriveDb({ silent: true, replace: true })) return; // já avisou "Não salvou"
  closeDataModal();
  onDriveDataReplaced();
  showPageMessage("Backup restaurado!", { title: "Tudo de volta", icon: "✅" });
}

async function resetDriveData() {
  const ok = await showPageMessage("Apaga TUDO do Toba Drive (favoritos, recentes e viagens). Não dá para desfazer!", { title: "Apagar tudo?", icon: "🚨", confirm: true, confirmLabel: "Apagar tudo" });
  if (!ok) return;
  localStorage.removeItem(DRIVE_KEY); // só a chave deste app
  driveDb = createEmptyDriveDb();
  isDriveDbLoaded = true;
  closeDataModal();
  onDriveDataReplaced();
}

// Abre Maps/Waze: no APK vai pelo próprio WebView (ele manda pro app certo)
function driveOpenExternal(url) {
  if (!url) return;
  if (tobaIsApp()) {
    window.location.href = url;
    return;
  }
  const win = window.open(url, "_blank", "noopener");
  if (!win) window.location.href = url;
}

driveImportAutoTrips();
driveImportAutoReports(); // v2.14

tobaSetupApp({
  name: "Toba Drive",
  exportBackup: exportDriveBackup,
  importBackup: importDriveBackup,
  resetData: resetDriveData,
});

if (!isDriveDbLoaded) {
  showPageMessage("Não consegui ler os dados salvos, então nada será gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
}
