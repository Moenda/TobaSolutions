/* =====================================================================
 * Toba Drive · contas da tela (v3.26). Só conta: não lê DOM nem grava nada.
 * Testes em testes/drive-tela.test.js. Vai depois do drive-metrics.js.
 *   driveUsual       pra onde tu costuma ir nessa hora (o cartão grande da 1ª tela)
 *   driveUsualTime   quanto costuma levar daqui até um lugar
 *   driveRoad        a rota esticada numa linha só: onde trava, radares e o carro
 *   driveWorstJam    o pedaço mais travado, em palavras
 *   driveRace        corrida da chegada: tu, o previsto e o fantasma
 * ===================================================================== */
const DRIVE_SAME_PLACE_M = 150; // viagem e favorito a menos disso = mesmo lugar
const DRIVE_FROM_HERE_M = 700; // saiu daqui de perto
const DRIVE_ARE_HERE_M = 300; // já tá lá: não oferece
const DRIVE_USUAL_DAYS = 90;

function driveTripPoint(t) {
  const lat = Number(t?.lat);
  const lng = Number(t?.lng);
  return t?.lat != null && t?.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? [lat, lng] : null;
}

function driveTripFrom(t) {
  const lat = Number(t?.startLat);
  const lng = Number(t?.startLng);
  return t?.startLat != null && t?.startLng != null && Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}

function driveMedian(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Segundos de porta a porta que costuma levar até "dest" saindo daqui (null = nunca foi daqui)
function driveUsualTime(db, dest, pos) {
  if (!pos || !dest) return null;
  const secs = driveSafeDb(db).trips.filter((t) => {
    const to = driveTripPoint(t);
    const from = driveTripFrom(t);
    return t.arrived && to && from
      && driveDist(to, [dest.lat, dest.lng]) <= DRIVE_SAME_PLACE_M
      && driveDist(from, [pos.lat, pos.lng]) <= DRIVE_FROM_HERE_M;
  }).map((t) => (Number(t.endedAt) - Number(t.startedAt)) / 1000).filter((s) => s >= 60 && s < 12 * 3600);
  return secs.length ? driveMedian(secs.slice(-15)) : null;
}

// Pra onde tu costuma ir agora: viagens que chegaram nos últimos 90 dias, valendo mais a
// parecida no horário (uma hora e pouco pra cada lado), no tipo de dia (útil ou fim de
// semana), que saiu daqui e que é recente. Uma vez só não é costume: devolve null.
function driveUsual(db, pos, now = Date.now()) {
  const d = driveSafeDb(db);
  const at = new Date(now);
  const minute = (x) => x.getHours() * 60 + x.getMinutes();
  const weekend = (x) => x.getDay() === 0 || x.getDay() === 6;
  const trips = d.trips.filter((t) => t.arrived && driveTripPoint(t) && Number(t.startedAt) > 0 && Number(t.startedAt) <= now);
  const last = trips.reduce((a, t) => (!a || t.startedAt > a.startedAt ? t : a), null);
  const groups = [];
  trips.forEach((t) => {
    const age = (now - Number(t.startedAt)) / 864e5;
    if (age > DRIVE_USUAL_DAYS) return;
    const to = driveTripPoint(t);
    let g = groups.find((x) => driveDist(x.at, to) <= DRIVE_SAME_PLACE_M);
    if (!g) {
      g = { at: to, name: t.name, startedAt: 0, score: 0, similar: 0 };
      groups.push(g);
    }
    if (t.startedAt > g.startedAt) {
      g.startedAt = Number(t.startedAt);
      g.name = t.name;
      g.placeId = t.placeId;
    }
    const when = new Date(Number(t.startedAt));
    const gap = Math.abs(minute(when) - minute(at));
    const near = Math.min(gap, 1440 - gap);
    const hour = Math.exp(-((near / 75) ** 2) / 2);
    const from = driveTripFrom(t);
    const here = !pos || !from ? 1 : driveDist(from, [pos.lat, pos.lng]) <= DRIVE_FROM_HERE_M ? 1.5 : 0.4;
    const same = weekend(when) === weekend(at);
    g.score += Math.exp(-age / 40) * hour * here * (same ? 1 : 0.2);
    if (same && near <= 100 && here >= 1) g.similar += 1;
  });
  const best = groups.filter((g) => {
    if (g.similar < 2) return false;
    if (pos) return driveDist(g.at, [pos.lat, pos.lng]) > DRIVE_ARE_HERE_M;
    return !last || driveDist(g.at, driveTripPoint(last)) > DRIVE_ARE_HERE_M; // sem GPS: deve estar no último lugar
  }).sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  const fav = d.favorites.find((f) => driveDist([Number(f.lat), Number(f.lng)], best.at) <= DRIVE_SAME_PLACE_M) || null;
  const dest = { lat: fav ? Number(fav.lat) : best.at[0], lng: fav ? Number(fav.lng) : best.at[1] };
  return {
    ...dest,
    name: fav?.name || best.name || "Destino",
    address: fav?.address || "",
    emoji: fav?.emoji || "🧭",
    favId: fav?.id || "",
    placeId: fav ? "" : best.placeId ? String(best.placeId) : "",
    times: best.similar,
    secs: driveUsualTime(d, dest, pos),
  };
}

/* ---------- a rota esticada numa linha ----------
 * Devolve frações (0 a 1). "driven" = metros já rodados ANTES dessa rota (recalculou no
 * meio: a linha não volta pro zero). jams: só lento pra cima, os colados viram um. */
function driveRoad(route, { driven = 0, along = 0, radars = [] } = {}) {
  const cum = route?.cum || [];
  const len = cum[cum.length - 1] || Number(route?.distance) || 0;
  const total = len + driven;
  if (!total) return { car: 0, start: 0, jams: [], radars: [] };
  const x = (m) => Math.max(0, Math.min(1, (driven + m) / total));
  const jams = [];
  (route.jams || []).filter((j) => j.level >= 2).sort((a, b) => a.from - b.from).forEach((j) => {
    const a = x(cum[j.from] || 0);
    const b = x(cum[j.to] || 0);
    const heavy = j.level >= 3;
    const prev = jams[jams.length - 1];
    if (prev && prev.heavy === heavy && a - prev.b < 0.01) prev.b = Math.max(prev.b, b);
    else if (b > a) jams.push({ a, b, heavy });
  });
  return { car: x(along), start: x(0), jams, radars: (radars || []).map((r) => x(r.along)) };
}

// O pedaço que mais atrasa: { delay (s), dist (m daqui), street } ou null (menos de 1 min não conta)
function driveWorstJam(route, along = 0) {
  const cum = route?.cum || [];
  const best = (route?.jams || []).filter((j) => (cum[j.to] || 0) > along && j.delay >= 60).sort((a, b) => b.delay - a.delay)[0];
  if (!best) return null;
  const at = cum[best.from] || 0;
  const street = [...(route.steps || [])].reverse().find((s) => (cum[s.idx] || 0) <= at + 3 && s.street)?.street || "";
  return { delay: best.delay, dist: Math.max(0, at - along), street };
}

// Corrida da chegada: raias com o tempo de cada um e a fração do mais lento
function driveRace(r) {
  const lanes = [{ id: "me", s: Number(r?.s) || 0 }];
  if (Number(r?.etaS) > 0) lanes.push({ id: "plan", s: Number(r.etaS) });
  if (r?.ghost && Number(r.ghost.s) > 0) lanes.push({ id: "ghost", s: Number(r.ghost.s) });
  if (!r?.arrived || lanes.length < 2 || lanes[0].s < 60) return [];
  const max = Math.max(...lanes.map((l) => l.s));
  const min = Math.min(...lanes.map((l) => l.s));
  return lanes.map((l) => ({ ...l, part: l.s / max, first: l.s === min }));
}

/* ---------- setas da manobra ---------- */
const DRIVE_ARROW_PATHS = {
  straight: "M24 43V8M11 21L24 8l13 13",
  right: "M12 43V26q0-8 8-8h20M29 7l11 11-11 11",
  "slight-right": "M15 43V30q0-4 3-7L37 9M21 8l16 1-1 16",
  "sharp-right": "M13 43V12q0-4 4-1l21 22M39 17v17H22",
  uturn: "M34 43V18a11 11 0 0 0-22 0v18M2 26l10 11 10-11",
  roundabout: "M24 45V34M24 34a10 10 0 1 1 9-14M35 6v15H20",
};
const DRIVE_ARROW_ALIAS = { depart: "straight", merge: "slight-right", ramp: "slight-right" };

function driveArrowSvg(type) {
  const t = DRIVE_ARROW_ALIAS[type] || type;
  const flip = /left/.test(t);
  const path = DRIVE_ARROW_PATHS[flip ? t.replace("left", "right") : t];
  if (!path) return driveArrow(type); // 🏁 ⛴️
  return `<svg viewBox="0 0 48 48" aria-hidden="true"${flip ? ' class="is-flip"' : ""}><path d="${path}"/></svg>`;
}
