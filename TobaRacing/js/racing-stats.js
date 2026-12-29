/* =====================================================================
 * Toba Racing · 🩻 Raio-X do hub (v2.40) · regras puras, SÓ LEITURA
 * Pedido do Rafa ("gostei de tudo, faz um revamp lá, TUDOOO"): o hub vira um
 * painel de estatística juntando o Toba Drive (viagens) com o ⛽ Combustível.
 *   - Raio-X do mês: este mês x mês passado no mesmo ponto + frase do Cloba
 *   - 🚦 Trânsito: tempo perdido e o pior horário/dia
 *   - 🏆 Top rotas: tempo médio, recorde, pior vez, melhor/pior dia da semana
 *   - 📸 Radares e limites: radares passados, viagens limpas, correções ✏, rua que mais pega
 *   - 💸 Custo por km: R$/km do combustível × km das viagens
 *   - 🔥 Sequência: semanas seguidas com o carro na rua
 * Recebe os bancos por parâmetro (TOBA_DRIVE_DB e TOBA_RACING_DB já lidos) e nunca
 * grava nada. Depende de toba-common.js, racing-metrics.js e drive-metrics.js.
 * ===================================================================== */

const RCX_WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const RCX_WEEK_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
// Faixas de horário do 🚦 (hora em que SAIU)
const RCX_HOURS = [
  { id: "h0", from: 0, to: 6, label: "0–6h", name: "de madrugada" },
  { id: "h6", from: 6, to: 9, label: "6–9h", name: "das 6h às 9h" },
  { id: "h9", from: 9, to: 12, label: "9–12h", name: "das 9h ao meio-dia" },
  { id: "h12", from: 12, to: 15, label: "12–15h", name: "do meio-dia às 15h" },
  { id: "h15", from: 15, to: 18, label: "15–18h", name: "das 15h às 18h" },
  { id: "h18", from: 18, to: 21, label: "18–21h", name: "das 18h às 21h" },
  { id: "h21", from: 21, to: 24, label: "21–24h", name: "depois das 21h" },
];
const RCX_ROUTE_NEAR_M = 200; // destinos a até 200 m = mesma rota
const RCX_FAV_NEAR_M = 150; // destino perto de um ⭐ ganha o nome do favorito
const RCX_MIN_SECS = 120; // viagem de menos de 2 min não entra na conta de tempo
const RCX_MIN_KM = 1; // nem de menos de 1 km
const RCX_BAND_MIN = 4; // ritmo "livre" por distância precisa de 4 viagens parecidas
const RCX_FREE_PCT = 0.8; // ritmo livre = 80% mais rápidas da faixa (as 20% mais rápidas)
const RCX_LOST_MAX = 0.7; // nunca mais que 70% da viagem vira "trânsito"
const RCX_PERIODS = [
  { id: "30", days: 30, label: "30 dias" },
  { id: "90", days: 90, label: "90 dias" },
  { id: "all", days: 0, label: "Tudo" },
];

function rcxNum(v) {
  return Number(v) || 0;
}

function rcxIso(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
}

// Viagens válidas (data certinha), mais velha primeiro
function rcxTrips(driveDb) {
  const list = driveDb && Array.isArray(driveDb.trips) ? driveDb.trips : [];
  return list
    .filter((t) => t && rcxIso(t.date) && t.sim !== true)
    .slice()
    .sort((a, b) => rcxNum(a.startedAt) - rcxNum(b.startedAt));
}

// Segundos dirigindo (sem o tempo parado no posto/mercado), 0 = não dá pra saber
function rcxSecs(t) {
  const s = (rcxNum(t.endedAt) - rcxNum(t.startedAt) - rcxNum(t.stopMs)) / 1000;
  return s > 0 && s < 24 * 3600 ? s : 0;
}

function rcxTimed(t) {
  return rcxSecs(t) >= RCX_MIN_SECS && rcxNum(t.km) >= RCX_MIN_KM;
}

function rcxKmh(km, secs) {
  return secs > 0 ? km / (secs / 3600) : 0;
}

function rcxSince(periodId, today = toIsoDate()) {
  const p = RCX_PERIODS.find((x) => x.id === periodId) || RCX_PERIODS[1];
  return p.days ? tobaAddDays(today, -(p.days - 1)) : "";
}

function rcxPeriodTrips(trips, periodId, today = toIsoDate()) {
  const since = rcxSince(periodId, today);
  return trips.filter((t) => (!since || t.date >= since) && t.date <= today);
}

function rcxPct(vals, p) {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))];
}

function rcxWeekday(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

function rcxValidPoint(t) {
  return t.lat !== null && t.lng !== null && Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng))
    && (rcxNum(t.lat) !== 0 || rcxNum(t.lng) !== 0);
}

/* ---------------------------------------------------------------------
 * 🏆 Rotas: agrupa pelo destino (até 200 m, ou pelo nome sem pino)
 * ------------------------------------------------------------------- */
function rcxCleanName(name) {
  return String(name || "Destino").trim().toLowerCase();
}

function calcRacingRoutes(trips, favorites = []) {
  const groups = [];
  trips.forEach((t) => {
    const hasPoint = rcxValidPoint(t);
    const p = hasPoint ? [rcxNum(t.lat), rcxNum(t.lng)] : null;
    let g = hasPoint
      ? groups.find((x) => x.point && driveDist(x.point, p) <= RCX_ROUTE_NEAR_M)
      : groups.find((x) => !x.point && x.key === rcxCleanName(t.name));
    if (!g) {
      g = { point: p, key: rcxCleanName(t.name), trips: [], names: {} };
      groups.push(g);
    }
    g.trips.push(t);
    const nm = String(t.name || "Destino").trim() || "Destino";
    g.names[nm] = (g.names[nm] || 0) + 1;
  });
  const favs = Array.isArray(favorites) ? favorites.filter((f) => f && rcxValidPoint(f)) : [];
  return groups.map((g) => {
    const fav = g.point ? favs.find((f) => driveDist([rcxNum(f.lat), rcxNum(f.lng)], g.point) <= RCX_FAV_NEAR_M) : null;
    const name = fav ? fav.name : Object.keys(g.names).sort((a, b) => g.names[b] - g.names[a])[0];
    const timed = g.trips.filter(rcxTimed);
    const secsList = timed.map(rcxSecs);
    const avgS = secsList.length ? secsList.reduce((a, b) => a + b, 0) / secsList.length : 0;
    const byS = [...timed].sort((a, b) => rcxSecs(a) - rcxSecs(b));
    // dia da semana: média do tempo em cada dia (precisa de 2 dias diferentes)
    const wd = {};
    timed.forEach((t) => {
      const d = rcxWeekday(t.date);
      if (!wd[d]) wd[d] = { day: d, n: 0, secs: 0 };
      wd[d].n += 1;
      wd[d].secs += rcxSecs(t);
    });
    const days = Object.values(wd).map((x) => ({ ...x, avg: x.secs / x.n })).sort((a, b) => a.avg - b.avg);
    const last = g.trips[g.trips.length - 1];
    return {
      key: g.point ? `${g.point[0].toFixed(4)},${g.point[1].toFixed(4)}` : `n:${g.key}`,
      name,
      emoji: fav ? fav.emoji || "⭐" : "",
      lat: g.point ? g.point[0] : null,
      lng: g.point ? g.point[1] : null,
      count: g.trips.length,
      timed: timed.length,
      km: g.trips.reduce((a, t) => a + rcxNum(t.km), 0),
      avgKm: g.trips.reduce((a, t) => a + rcxNum(t.km), 0) / g.trips.length,
      avgS,
      best: byS[0] ? { s: rcxSecs(byS[0]), date: byS[0].date, at: rcxNum(byS[0].startedAt) } : null,
      worst: byS.length > 1 ? { s: rcxSecs(byS[byS.length - 1]), date: byS[byS.length - 1].date, at: rcxNum(byS[byS.length - 1].startedAt) } : null,
      days,
      bestDay: days.length > 1 ? days[0] : null,
      worstDay: days.length > 1 ? days[days.length - 1] : null,
      lastDate: last ? last.date : "",
      trips: g.trips,
    };
  }).sort((a, b) => b.count - a.count || b.km - a.km);
}

/* ---------------------------------------------------------------------
 * 🚦 Tempo perdido no trânsito, viagem a viagem (sobre TODAS as viagens:
 * o "ritmo livre" precisa do histórico inteiro pra ter com o que comparar)
 *   - rota repetida (2+ viagens com tempo): o ritmo da tua MELHOR vez nela (min/km)
 *   - rota nova: o ritmo das tuas 20% viagens mais rápidas de distância parecida
 * perdido = tempo dirigindo − tempo no ritmo livre (nunca negativo, no máx. 70% da viagem).
 * ------------------------------------------------------------------- */
function rcxBand(km) {
  return km < 5 ? 0 : km < 15 ? 1 : km < 40 ? 2 : 3;
}

function calcRacingLostMap(allTrips, routes) {
  const lost = new Map();
  const bands = [[], [], [], []];
  allTrips.filter(rcxTimed).forEach((t) => bands[rcxBand(rcxNum(t.km))].push(rcxKmh(rcxNum(t.km), rcxSecs(t))));
  const free = bands.map((list) => (list.length >= RCX_BAND_MIN ? rcxPct(list, RCX_FREE_PCT) : 0));
  const routeOf = new Map();
  (routes || calcRacingRoutes(allTrips)).forEach((r) => {
    const timed = r.trips.filter(rcxTimed);
    if (timed.length < 2) return;
    const pace = Math.min(...timed.map((t) => rcxSecs(t) / rcxNum(t.km))); // s por km
    timed.forEach((t) => routeOf.set(t, pace));
  });
  allTrips.forEach((t) => {
    if (!rcxTimed(t)) return;
    const secs = rcxSecs(t);
    const km = rcxNum(t.km);
    let ref = 0;
    if (routeOf.has(t)) ref = routeOf.get(t) * km;
    else if (free[rcxBand(km)] > 0) ref = (km / free[rcxBand(km)]) * 3600;
    if (!ref) return;
    lost.set(t, Math.min(secs * RCX_LOST_MAX, Math.max(0, secs - ref)));
  });
  return lost;
}

function calcRacingTraffic(trips, lostMap) {
  const timed = trips.filter((t) => rcxTimed(t) && lostMap.has(t));
  const sum = (list, fn) => list.reduce((a, t) => a + fn(t), 0);
  const lostS = sum(timed, (t) => lostMap.get(t));
  const driveS = sum(timed, rcxSecs);
  const slot = (list) => {
    const km = sum(list, (t) => rcxNum(t.km));
    const secs = sum(list, rcxSecs);
    const lost = sum(list, (t) => lostMap.get(t));
    return { n: list.length, kmh: rcxKmh(km, secs), lostAvg: list.length ? lost / list.length : 0, lostPct: secs ? lost / secs : 0 };
  };
  const hours = RCX_HOURS.map((h) => ({
    ...h,
    ...slot(timed.filter((t) => {
      const hr = new Date(rcxNum(t.startedAt)).getHours();
      return hr >= h.from && hr < h.to;
    })),
  }));
  const days = RCX_WEEK.map((label, d) => ({ day: d, label, name: RCX_WEEK_LONG[d], ...slot(timed.filter((t) => rcxWeekday(t.date) === d)) }));
  const ranked = (list) => list.filter((x) => x.n >= 2).sort((a, b) => b.lostPct - a.lostPct);
  const worstTrip = [...timed].sort((a, b) => lostMap.get(b) - lostMap.get(a))[0] || null;
  return {
    n: timed.length,
    lostS,
    driveS,
    pct: driveS ? lostS / driveS : 0,
    perTrip: timed.length ? lostS / timed.length : 0,
    hours,
    days,
    worstHour: ranked(hours)[0] || null,
    bestHour: ranked(hours).slice(-1)[0] || null,
    worstDay: ranked(days)[0] || null,
    worstTrip: worstTrip && lostMap.get(worstTrip) >= 60 ? { trip: worstTrip, lost: lostMap.get(worstTrip) } : null,
  };
}

/* ---------------------------------------------------------------------
 * 📸 Radares e limites
 * ------------------------------------------------------------------- */
function calcRacingRadars(driveDb, trips, since = "") {
  const db = driveDb && typeof driveDb === "object" ? driveDb : {};
  const sinceMs = since ? new Date(`${since}T00:00:00`).getTime() : 0;
  const limitFixes = Array.isArray(db.limitFixes) ? db.limitFixes.filter(Boolean) : [];
  const radarFixes = Array.isArray(db.radarFixes) ? db.radarFixes.filter(Boolean) : [];
  const reports = Array.isArray(db.reports) ? db.reports.filter(Boolean) : [];
  const judged = trips.filter((t) => typeof t.cleanSpeed === "boolean");
  // Rua que mais pega: soma correção ✏, 📸/🚫 e 📍 do carro por nome de rua (de sempre)
  const streets = {};
  [...limitFixes, ...radarFixes, ...reports].forEach((x) => {
    const st = String(x.street || "").trim();
    if (!st || /sem nome/i.test(st)) return;
    const k = st.toLowerCase();
    if (!streets[k]) streets[k] = { name: st, n: 0, lim: 0, radar: 0, car: 0 };
    streets[k].n += 1;
    if (limitFixes.includes(x)) streets[k].lim += 1;
    else if (radarFixes.includes(x)) streets[k].radar += 1;
    else streets[k].car += 1;
  });
  const top = Object.values(streets).sort((a, b) => b.n - a.n)[0] || null;
  const inPeriod = (x) => !sinceMs || rcxNum(x.at) >= sinceMs;
  const maxTrip = [...trips].sort((a, b) => rcxNum(b.maxKmh) - rcxNum(a.maxKmh))[0];
  return {
    radars: trips.reduce((a, t) => a + Math.max(0, rcxNum(t.radars)), 0),
    judged: judged.length,
    clean: judged.filter((t) => t.cleanSpeed).length,
    maxKmh: maxTrip ? Math.round(rcxNum(maxTrip.maxKmh)) : 0,
    maxTrip: maxTrip && rcxNum(maxTrip.maxKmh) > 0 ? maxTrip : null,
    limitFixes: limitFixes.length,
    limitNew: limitFixes.filter(inPeriod).length,
    radarAdd: radarFixes.filter((x) => x.kind === "add").length,
    radarDel: radarFixes.filter((x) => x.kind === "del").length,
    radarNew: radarFixes.filter(inPeriod).length,
    reports: reports.length,
    topStreet: top && top.n >= 2 ? top : null,
  };
}

/* ---------------------------------------------------------------------
 * 💸 Custo por km: R$/km do combustível (tanque cheio a cheio; sem isso, gasto ÷ km
 * do odômetro dos últimos meses) × km das viagens do Toba Drive.
 * ------------------------------------------------------------------- */
function calcRacingCostPerKm(racingDb, today = new Date()) {
  const s = calcRacingSummary(racingDb, today);
  if (s.costPerKm) return { value: s.costPerKm, from: "tanques", kml: s.avgKml };
  const months = calcRacingMonths(racingDb, 3, today);
  const known = months.filter((m) => !m.kmEst); // km estimado não vira custo (v3.09)
  const spent = known.reduce((a, m) => a + m.spent, 0);
  const km = known.reduce((a, m) => a + (m.km || 0), 0);
  return spent > 0 && km > 0 ? { value: spent / km, from: "odômetro", kml: null } : null;
}

/* ---------------------------------------------------------------------
 * 🔥 Sequência: semanas (segunda a domingo) seguidas com pelo menos 1 viagem.
 * A semana de agora sem viagem ainda não quebra (vale até domingo).
 * ------------------------------------------------------------------- */
function rcxMonday(iso) {
  const wd = rcxWeekday(iso);
  return tobaAddDays(iso, -((wd + 6) % 7));
}

function calcRacingStreak(trips, today = toIsoDate()) {
  const weeks = new Set(trips.filter((t) => t.date <= today).map((t) => rcxMonday(t.date)));
  const thisWeek = rcxMonday(today);
  let cur = 0;
  let w = weeks.has(thisWeek) ? thisWeek : tobaAddDays(thisWeek, -7);
  while (weeks.has(w)) {
    cur += 1;
    w = tobaAddDays(w, -7);
  }
  let best = 0;
  let run = 0;
  let prev = "";
  [...weeks].sort().forEach((wk) => {
    run = prev && tobaAddDays(prev, 7) === wk ? run + 1 : 1;
    best = Math.max(best, run);
    prev = wk;
  });
  const month = today.slice(0, 7);
  return {
    weeks: cur,
    best,
    pending: !weeks.has(thisWeek) && cur > 0, // essa semana ainda não teve viagem
    monthDays: new Set(trips.filter((t) => t.date.startsWith(month) && t.date <= today).map((t) => t.date)).size,
  };
}

/* ---------------------------------------------------------------------
 * 🩻 Raio-X do mês: mês escolhido x mês anterior. No mês de agora o anterior
 * conta só até o mesmo dia (1 a 15 de nov x 1 a 15 de out), senão é covardia.
 * ------------------------------------------------------------------- */
function rcxMonthSum(trips, monthKey, upTo, lostMap) {
  const list = trips.filter((t) => t.date.startsWith(monthKey) && (!upTo || t.date <= upTo));
  const timed = list.filter(rcxTimed);
  const km = list.reduce((a, t) => a + rcxNum(t.km), 0);
  const secs = list.reduce((a, t) => a + rcxSecs(t), 0);
  const tKm = timed.reduce((a, t) => a + rcxNum(t.km), 0);
  const tSecs = timed.reduce((a, t) => a + rcxSecs(t), 0);
  return {
    trips: list.length,
    arrived: list.filter((t) => t.arrived).length,
    km,
    secs,
    kmh: rcxKmh(tKm, tSecs),
    lostS: list.reduce((a, t) => a + (lostMap.get(t) || 0), 0),
    radars: list.reduce((a, t) => a + Math.max(0, rcxNum(t.radars)), 0),
    days: new Set(list.map((t) => t.date)).size,
    list,
  };
}

function calcRacingXray(driveDb, racingDb, monthKey, referenceDate = new Date()) {
  const today = toIsoDate(referenceDate);
  const trips = rcxTrips(driveDb);
  const routes = calcRacingRoutes(trips, driveDb && driveDb.favorites);
  const lostMap = calcRacingLostMap(trips, routes);
  const isNow = monthKey === today.slice(0, 7);
  const prevKey = racingAddMonths(monthKey, -1);
  const dayNum = Number(today.slice(8, 10));
  // mesmo dia no mês anterior (31 de mar x 28 de fev = o mês inteiro)
  const prevLastDay = new Date(Number(prevKey.slice(0, 4)), Number(prevKey.slice(5, 7)), 0).getDate();
  const prevUpTo = isNow ? `${prevKey}-${String(Math.min(dayNum, prevLastDay)).padStart(2, "0")}` : "";
  const cur = rcxMonthSum(trips, monthKey, isNow ? today : "", lostMap);
  const prev = rcxMonthSum(trips, prevKey, prevUpTo, lostMap);
  const fuelCur = calcRacingMonth(racingDb, monthKey, isNow ? today : "");
  const fuelPrev = calcRacingMonth(racingDb, prevKey, prevUpTo);
  const cost = calcRacingCostPerKm(racingDb, referenceDate);
  const xray = {
    month: monthKey, prevKey, isNow, upToDay: isNow ? dayNum : 0,
    cur, prev, fuelCur, fuelPrev, cost,
    driveCost: cost ? cur.km * cost.value : null,
    hasAny: trips.length > 0 || (racingDb && Array.isArray(racingDb.fuelings) && racingDb.fuelings.length > 0),
    first: trips[0] ? trips[0].date.slice(0, 7) : "",
  };
  xray.line = rcxClobaLine(xray);
  return xray;
}

function rcxDelta(cur, prev) {
  if (!prev) return cur ? null : 0;
  return cur / prev - 1;
}

// Frase do Cloba pro mês: a coisa que mais chamou a atenção ganha (sem sorteio: não muda a cada abertura)
function rcxClobaLine(x) {
  const c = x.cur;
  const p = x.prev;
  const kmD = rcxDelta(c.km, p.km);
  const lostH = c.lostS / 3600;
  const quem = x.isNow ? "até agora" : "no mês";
  if (!c.trips && !x.fuelCur.count) {
    return x.isNow ? "Mês zerado ainda. O carango tá pegando poeira na garagem. Bora rodar? 🏎️" : "Nesse mês o carro tirou férias. Nem o Cloba sabe onde ele foi. 🏖️";
  }
  if (!c.trips) return `Abasteceu ${x.fuelCur.count}× e o Toba Drive não viu nenhuma viagem. Andou escondido, piloto? 🕵️`;
  if (lostH >= 2) {
    const eps = Math.floor(c.lostS / (24 * 60));
    return `Ficou ${driveFormatDuration(c.lostS)} parado no trânsito ${quem}. Dava pra maratonar ${eps} ${eps === 1 ? "episódio" : "episódios"} de anime. 😤`;
  }
  if (kmD !== null && kmD >= 0.3 && p.km >= 10) return `Rodou ${Math.round(kmD * 100)}% mais que no mês passado. O asfalto já te chama pelo nome. 🛣️`;
  if (kmD !== null && kmD <= -0.3 && p.km >= 10) return `Rodou ${Math.round(-kmD * 100)}% menos que no mês passado. O bolso e o planeta agradecem. 🌱`;
  if (x.fuelCur.kml && x.fuelPrev.kml && x.fuelCur.kml >= x.fuelPrev.kml * 1.03) return `km/l subiu de ${formatRacingKml(x.fuelPrev.kml)} pra ${formatRacingKml(x.fuelCur.kml)}. Pé de pluma confirmado! 🍃`;
  if (c.radars >= 5) return `Passou por ${c.radars} radares sem estourar o limite. A prefeitura tá chorando. 📸`;
  if (lostH >= 0.5) return `Perdeu ${driveFormatDuration(c.lostS)} no trânsito ${quem}. Dava pra passar um café na V60 umas ${Math.max(1, Math.round(c.lostS / 240))} vezes. ☕`;
  if (c.arrived && c.arrived === c.trips) return `${c.arrived} ${c.arrived === 1 ? "viagem" : "viagens"} e chegou em todas. Nunca foi sorte, Cloba. Nunca foi sorte. 🙏`;
  return `${driveFormatKm(c.km * 1000)} km ${quem}, ${c.trips} ${c.trips === 1 ? "viagem" : "viagens"}. Constância de piloto de fórmula. 🏁`;
}
