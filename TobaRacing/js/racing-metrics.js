/* =====================================================================
 * Toba Racing · regras puras do combustível (desde v1.51)
 * - Só lê o banco (recebe por parâmetro); não depende de racing-core.js,
 *   porque o portal carrega este arquivo sozinho pro card do app.
 * - km/l "de tanque cheio a tanque cheio": entre dois abastecimentos de
 *   tanque cheio, km rodados = diferença do odômetro e litros gastos = soma
 *   dos litros de TODOS os abastecimentos depois do primeiro cheio (parciais
 *   inclusos, o primeiro não). Se no meio tiver um "esqueci de anotar um"
 *   (missed), esse trecho não vale (os litros não batem).
 * ===================================================================== */

// A key é gravada em fuelings[].fuel: nunca renomeie; combustível novo = item novo.
const RACING_FUELS = [
  { key: "gasolina", icon: "⛽", name: "Gasolina" },
  { key: "etanol", icon: "🌽", name: "Etanol" },
  { key: "diesel", icon: "🛢️", name: "Diesel" },
];

// Etanol rende ~70% da gasolina (regra da bomba) quando ainda não dá pra medir no seu carro
const RACING_ETHANOL_DEFAULT_RATIO = 0.7;
// Diferença do último tanque pra média que já conta como "pé leve"/"pé de chumbo"
const RACING_TREND_MARGIN = 0.03;

function racingNum(value) {
  return Number(value) || 0;
}

function racingFuel(key) {
  return RACING_FUELS.find((f) => f.key === key) || RACING_FUELS[0];
}

function racingIsIso(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

// Abastecimentos válidos em ordem de odômetro (empate: data, depois quem foi criado antes).
// v3.09: quem não tem odômetro entra pela data, depois do último daquele dia ou de antes.
function racingOrderedFuelings(db) {
  const list = (db && Array.isArray(db.fuelings) ? db.fuelings : []).filter((f) => f && racingIsIso(f.date) && racingNum(f.liters) > 0);
  const byAge = (a, b) => String(a.date).localeCompare(String(b.date)) || racingNum(a.createdAt) - racingNum(b.createdAt);
  const out = list.filter((f) => racingNum(f.odometer) > 0).sort((a, b) => racingNum(a.odometer) - racingNum(b.odometer) || byAge(a, b));
  list.filter((f) => !(racingNum(f.odometer) > 0)).sort(byAge).forEach((f) => {
    let at = out.length;
    while (at > 0 && out[at - 1].date > f.date) at -= 1;
    out.splice(at, 0, f);
  });
  return out;
}

/* A lista que as telas usam. Tanque sem odômetro (v3.09) sai como CÓPIA com odoEst: true e um odômetro
 * estimado: os km entre dois odômetros de verdade divididos pelos litros de cada tanque (e pelo km/l do
 * combustível). Sem o próximo ainda, usa a tua média. O palpite nunca é gravado: chegou um número de
 * verdade, ele se acerta sozinho. */
function racingSortedFuelings(db) {
  const list = racingOrderedFuelings(db);
  const real = (f) => racingNum(f.odometer) > 0;
  if (list.every(real)) return list;
  const segments = racingSegmentsOf(list);
  const all = calcRacingAverage(segments).kml;
  const fuelOf = (f) => f.fuel || RACING_FUELS[0].key;
  const kml = (f) => calcRacingAverage(segments.filter((s) => s.fuels.length === 1 && s.fuels[0] === fuelOf(f))).kml || all;
  // km que o tanque i pagou (o que entrou nele foi o que queimou desde o anterior)
  const leg = (i) => racingNum(list[i].liters) * (kml(list[Math.max(0, i - 1)]) || 0);
  const out = list.slice();
  const put = (i, km) => { out[i] = { ...list[i], odometer: Math.round(km), odoEst: true }; };
  const anchors = list.map((f, i) => (real(f) ? i : -1)).filter((i) => i >= 0);
  if (!anchors.length) {
    list.forEach((f, i) => put(i, 0));
    return out;
  }
  let km = racingNum(list[anchors[0]].odometer);
  for (let i = anchors[0] - 1; i >= 0; i -= 1) {
    km = Math.max(1, km - leg(i + 1));
    put(i, km);
  }
  anchors.forEach((a, n) => {
    const b = anchors[n + 1];
    const end = b === undefined ? list.length : b;
    const from = racingNum(list[a].odometer);
    const weight = (i) => (all ? leg(i) : racingNum(list[i].liters));
    let total = 0;
    for (let i = a + 1; i <= end && i < list.length; i += 1) total += weight(i);
    const scale = b === undefined ? (all ? 1 : 0) : (racingNum(list[b].odometer) - from) / total;
    let run = 0;
    for (let i = a + 1; i < end; i += 1) {
      run += weight(i);
      put(i, from + run * scale);
    }
  });
  return out;
}

// Vizinhos com odômetro DE VERDADE (estimado não serve pra dizer que alguém errou)
function racingNeighbors(db, odometer, ignoreId = "") {
  const others = racingOrderedFuelings(db).filter((f) => racingNum(f.odometer) > 0 && String(f.id) !== String(ignoreId));
  return {
    prev: [...others].reverse().find((f) => racingNum(f.odometer) < odometer) || null,
    next: others.find((f) => racingNum(f.odometer) > odometer) || null,
    same: others.find((f) => racingNum(f.odometer) === odometer) || null,
    last: others[others.length - 1] || null,
  };
}

// O abastecimento que desmente esse odômetro nessa data (ou null)
function racingOdoClash(db, data, ignoreId = "") {
  if (!racingNum(data.odometer)) return null;
  const { prev, next, same } = racingNeighbors(db, racingNum(data.odometer), ignoreId);
  return same || (prev && prev.date > data.date ? prev : next && next.date < data.date ? next : null);
}

// Trechos medidos (tanque cheio → tanque cheio). Cada um termina num abastecimento (toId).
// Tanque sem odômetro (v3.09) não fecha nem abre trecho, mas os litros dele entram: o próximo odômetro
// de verdade mede todos juntos (tanks = quantos).
function calcRacingSegments(db) {
  return racingSegmentsOf(racingOrderedFuelings(db));
}

function racingSegmentsOf(list) {
  const segments = [];
  let start = null;
  let liters = 0;
  let cost = 0;
  let broken = false;
  let fuels = new Set();
  let tanks = 1;
  list.forEach((f) => {
    if (start) {
      liters += racingNum(f.liters);
      cost += racingNum(f.total);
      if (f.missed) broken = true;
    }
    if (!f.full || !(racingNum(f.odometer) > 0)) {
      if (start) fuels.add(f.fuel || RACING_FUELS[0].key);
      if (f.full) tanks += 1;
      return;
    }
    if (start && !broken) {
      const km = racingNum(f.odometer) - racingNum(start.odometer);
      if (km > 0 && liters > 0) {
        segments.push({
          fromId: String(start.id), toId: String(f.id), startDate: start.date, date: f.date,
          km, liters, cost, kml: km / liters, costPerKm: cost / km, fuels: [...fuels], tanks,
        });
      }
    }
    start = f;
    liters = 0;
    cost = 0;
    broken = false;
    tanks = 1;
    // v3.07: o trecho queimou o que JÁ tava no tanque. O que entra no fim só mede quanto foi.
    fuels = new Set([f.fuel || RACING_FUELS[0].key]);
  });
  return segments;
}

function calcRacingAverage(segments) {
  const km = segments.reduce((sum, s) => sum + s.km, 0);
  const liters = segments.reduce((sum, s) => sum + s.liters, 0);
  const cost = segments.reduce((sum, s) => sum + s.cost, 0);
  return { km, liters, cost, kml: liters > 0 ? km / liters : null, costPerKm: km > 0 ? cost / km : null };
}

// v3.07: etanol só se compara com etanol (ele sempre faz menos km/l, não é culpa do pé)
function racingSameFuel(segments, seg) {
  const key = (s) => [...s.fuels].sort().join("+");
  return segments.filter((s) => key(s) === key(seg));
}

/* Tudo que as telas e o card do portal mostram. referenceDate = hoje. */
function calcRacingSummary(db, referenceDate = new Date()) {
  const data = db && typeof db === "object" ? db : {};
  const today = toIsoDate(referenceDate);
  const monthKey = today.slice(0, 7);
  const fuelings = racingSortedFuelings(data);
  const segments = calcRacingSegments(data);
  const all = calcRacingAverage(segments);
  const last = segments[segments.length - 1] || null;
  const before = calcRacingAverage(last ? racingSameFuel(segments.slice(0, -1), last) : []);

  // Último tanque contra a média dos anteriores com o MESMO combustível (precisa de 2 trechos)
  let trend = null;
  if (last && before.kml) {
    const diff = last.kml / before.kml - 1;
    trend = { diff, status: diff >= RACING_TREND_MARGIN ? "eco" : diff <= -RACING_TREND_MARGIN ? "pesado" : "normal" };
  }

  // Mês: gasto e litros pela data; km pelo odômetro (último do mês − último antes do mês)
  const inMonth = fuelings.filter((f) => f.date.startsWith(monthKey));
  const beforeMonth = fuelings.filter((f) => f.date < `${monthKey}-01`);
  const lastOdo = fuelings.length ? racingNum(fuelings[fuelings.length - 1].odometer) : null;
  let monthKm = null;
  if (inMonth.length) {
    const base = beforeMonth.length ? racingNum(beforeMonth[beforeMonth.length - 1].odometer) : racingNum(inMonth[0].odometer);
    monthKm = Math.max(0, Math.max(...inMonth.map((f) => racingNum(f.odometer))) - base);
  }

  // Rendimento por combustível (só trechos de um combustível só)
  const byFuel = {};
  RACING_FUELS.forEach((fuel) => {
    const avg = calcRacingAverage(segments.filter((s) => s.fuels.length === 1 && s.fuels[0] === fuel.key));
    if (avg.kml) byFuel[fuel.key] = avg.kml;
  });
  const lastPrice = (key) => {
    const hit = [...fuelings].reverse().find((f) => (f.fuel || RACING_FUELS[0].key) === key && racingNum(f.price) > 0);
    return hit ? racingNum(hit.price) : null;
  };
  const gasPrice = lastPrice("gasolina");
  const ethanolPrice = lastPrice("etanol");
  const ownRatio = byFuel.gasolina && byFuel.etanol ? byFuel.etanol / byFuel.gasolina : null;
  const ratio = ownRatio || RACING_ETHANOL_DEFAULT_RATIO;

  const tank = racingNum(data.car && data.car.tank);
  const lastFill = fuelings[fuelings.length - 1] || null;
  const lastReal = fuelings.map((f) => !f.odoEst).lastIndexOf(true);
  const tankKml = (lastFill && byFuel[lastFill.fuel || RACING_FUELS[0].key]) || all.kml; // o que tá no tanque agora
  return {
    count: fuelings.length,
    segments,
    avgKml: all.kml,
    costPerKm: all.costPerKm,
    totalKm: all.km,
    lastKml: last ? last.kml : null,
    lastSegment: last,
    bestKml: segments.length ? Math.max(...segments.map((s) => s.kml)) : null,
    trend,
    lastOdometer: lastOdo,
    lastFill,
    waitingOdo: fuelings.length - 1 - lastReal, // v3.09: tanques sem odômetro esperando o próximo cheio
    lastFillDaysAgo: lastFill
      ? Math.round((new Date(`${today}T12:00:00`) - new Date(`${lastFill.date}T12:00:00`)) / 86400000)
      : null,
    waitingFull: !segments.length && fuelings.some((f) => f.full),
    monthSpent: inMonth.reduce((sum, f) => sum + racingNum(f.total), 0),
    monthLiters: inMonth.reduce((sum, f) => sum + racingNum(f.liters), 0),
    monthCount: inMonth.length,
    monthKm,
    rangeKm: tank > 0 && tankKml ? tank * tankKml : null,
    tank: tank || null,
    byFuel,
    ethanol: gasPrice
      ? { ratio, own: !!ownRatio, gasPrice, ethanolPrice, breakEven: gasPrice * ratio, worth: ethanolPrice ? ethanolPrice <= gasPrice * ratio : null }
      : null,
  };
}

/* Formatos de tela */
function formatRacingKml(value) {
  return value === null || value === undefined ? "--" : value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatRacingKm(value) {
  return value === null || value === undefined ? "--" : Math.round(value).toLocaleString("pt-BR");
}

function formatRacingLiters(value) {
  return (racingNum(value)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatRacingPrice(value) {
  return racingNum(value) > 0
    ? `R$ ${racingNum(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`
    : "--";
}

// Selo do último tanque: o que o Toba acha do seu pé direito
function racingTrendBadge(trend) {
  if (!trend) return null;
  const pct = `${Math.abs(Math.round(trend.diff * 100))}%`;
  if (trend.status === "eco") return { icon: "🟢", label: "Pé leve", text: `${pct} melhor que a sua média. Economia raiz!`, cls: "is-eco" };
  if (trend.status === "pesado") return { icon: "🔴", label: "Pé de chumbo", text: `${pct} pior que a sua média. Achou que era Interlagos?`, cls: "is-heavy" };
  return { icon: "🟡", label: "Na média", text: "Igualzinho ao de sempre. Constância de piloto.", cls: "is-normal" };
}

/* ---------------------------------------------------------------------
 * Conquistas do Perfil (desde v1.56): números em ordem de data pro
 * computePlayer() (toba-player.js) conferir as conquistas "rc-*".
 * Cada abastecimento entra no dia dele; o trecho medido (km/l) entra no dia
 * do tanque cheio que fecha. "Pé leve" = trecho 3% melhor que a média dos
 * anteriores (mesma régua do selo da tela).
 * ------------------------------------------------------------------- */
function calcRacingPlayer(data, today) {
  const db = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const fuelings = racingSortedFuelings(db).filter((f) => f.date <= today);
  const segments = calcRacingSegments(db).filter((s) => s.date <= today);
  const steps = [
    ...fuelings.map((f) => ({ date: f.date, order: 0, f })),
    ...segments.map((s, i) => ({ date: s.date, order: 1, s, i })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  const stats = { racingFuelings: 0, racingKm: 0, racingSegments: 0, racingEco: 0, racingEthanol: 0, racingBigFill: 0, racingFuelTypes: 0, racingRoad: 0 };
  const types = new Set();
  let firstOdo = null;
  let maxOdo = 0;
  const timeline = steps.map((step) => {
    if (step.f) {
      const f = step.f;
      stats.racingFuelings += 1;
      if (!f.odoEst) { // odômetro estimado não dá km de troféu
        const odo = racingNum(f.odometer);
        if (firstOdo === null) firstOdo = odo;
        maxOdo = Math.max(maxOdo, odo);
        stats.racingKm = Math.max(0, maxOdo - firstOdo);
      }
      if (f.fuel === "etanol") stats.racingEthanol += 1;
      types.add(f.fuel || RACING_FUELS[0].key);
      stats.racingFuelTypes = types.size;
      stats.racingBigFill = Math.max(stats.racingBigFill, racingNum(f.total));
    } else {
      const seg = step.s;
      stats.racingSegments += 1;
      if (seg.tanks === 1) stats.racingRoad = Math.max(stats.racingRoad, seg.km); // "um tanque só"
      // Régua de antes (média geral) OU a de agora (mesmo combustível): troféu ganho nunca some
      const past = segments.slice(0, step.i);
      const eco = [past, racingSameFuel(past, seg)].map(calcRacingAverage).some((a) => a.kml && seg.kml >= a.kml * (1 + RACING_TREND_MARGIN));
      if (eco) stats.racingEco += 1;
    }
    return { date: step.date, stats: { ...stats } };
  });
  return { stats, timeline };
}

/* ---------------------------------------------------------------------
 * 🩻 Raio-X do combustível (v2.40): números de um mês e o ritmo das paradas.
 * Só leitura. Mês = data do abastecimento ("AAAA-MM"); km/l do mês = trechos
 * (tanque cheio a cheio) que FECHAM no mês. upTo = "AAAA-MM-DD": só conta até
 * esse dia (pra comparar o mês atual com o passado no mesmo ponto).
 * ------------------------------------------------------------------- */
function racingAddMonths(key, delta) {
  const [y, m] = String(key).split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function racingDaysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
}

function calcRacingMonth(db, monthKey, upTo = "") {
  const data = db && typeof db === "object" ? db : {};
  const cut = (d) => d.startsWith(monthKey) && (!upTo || d <= upTo);
  const all = racingSortedFuelings(data);
  const list = all.filter((f) => cut(f.date));
  const segs = calcRacingSegments(data).filter((s) => cut(s.date));
  const avg = calcRacingAverage(segs);
  const spent = list.reduce((sum, f) => sum + racingNum(f.total), 0);
  const liters = list.reduce((sum, f) => sum + racingNum(f.liters), 0);
  const priced = list.filter((f) => racingNum(f.price) > 0);
  const priceLiters = priced.reduce((sum, f) => sum + racingNum(f.liters), 0);
  // km do mês pelo odômetro: maior do mês − último antes do mês (sem anterior, o primeiro do mês)
  const before = all.filter((f) => f.date < `${monthKey}-01`);
  let km = null;
  let kmEst = false; // v3.09: uma das pontas é odômetro estimado
  if (list.length) {
    const from = before.length ? before[before.length - 1] : list[0];
    const to = list.reduce((a, f) => (racingNum(f.odometer) >= racingNum(a.odometer) ? f : a));
    km = Math.max(0, racingNum(to.odometer) - racingNum(from.odometer)) || null;
    kmEst = !!km && !!(from.odoEst || to.odoEst);
  }
  return {
    month: monthKey,
    fuelings: list,
    count: list.length,
    spent,
    liters,
    avgPrice: priceLiters > 0 ? priced.reduce((sum, f) => sum + racingNum(f.price) * racingNum(f.liters), 0) / priceLiters : null,
    kml: avg.kml,
    // Sem tanque medido: gasto ÷ km. A 1ª parada da vida fica fora (ela pagou km que ninguém anotou)
    costPerKm: avg.costPerKm || (km && spent && !kmEst ? (before.length ? spent : spent - racingNum(list[0].total)) / km || null : null),
    km,
    kmEst,
    segments: segs.length,
    boughtFuels: [...new Set(list.map((f) => f.fuel || RACING_FUELS[0].key))].sort().join("+"), // v3.07: mês de etanol x mês de gasolina
    burnedFuels: [...new Set(segs.flatMap((x) => x.fuels))].sort().join("+"),
  };
}

// Gasto/litros dos últimos n meses (mais velho primeiro), pro gráfico
function calcRacingMonths(db, n = 12, referenceDate = new Date()) {
  const cur = toIsoDate(referenceDate).slice(0, 7);
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(calcRacingMonth(db, racingAddMonths(cur, -i)));
  return out;
}

/* ⏱️ "1 abastecimento a cada X dias": média dos intervalos entre paradas (por data,
 * no mesmo dia conta uma vez só). Usa as últimas RACING_INTERVAL_MAX paradas (o ritmo
 * de agora, não o de 2 anos atrás). next = data prevista da próxima. */
const RACING_INTERVAL_MAX = 10;

function calcRacingInterval(db, referenceDate = new Date(), fuelings = null) {
  const list = fuelings || racingSortedFuelings(db && typeof db === "object" ? db : {});
  const days = [...new Set(list.map((f) => f.date))].sort().slice(-(RACING_INTERVAL_MAX + 1));
  if (days.length < 2) return null;
  const gaps = days.slice(1).map((d, i) => racingDaysBetween(days[i], d));
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const last = days[days.length - 1];
  const nextIso = tobaAddDays(last, Math.max(1, Math.round(avg)));
  const today = toIsoDate(referenceDate);
  return {
    avgDays: avg,
    gaps,
    shortest: Math.min(...gaps),
    longest: Math.max(...gaps),
    last,
    next: nextIso,
    late: nextIso < today ? racingDaysBetween(nextIso, today) : 0,
  };
}

function formatRacingDays(n) {
  const v = Math.round(Number(n) * 10) / 10;
  const txt = Number.isInteger(v) ? String(v) : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${txt} ${v === 1 ? "dia" : "dias"}`;
}

/* ---------------------------------------------------------------------
 * ✍️ Anotando (v3.07): contas da folha do abastecimento, antes de gravar.
 * ------------------------------------------------------------------- */
// Digitou só o final do painel ("912")? O próximo número depois do último que termina assim (43.912).
// expect (v3.09) = onde o painel deve estar, se passou tanque sem odômetro no meio: vale o mais perto dele
function racingOdoGuess(typed, last, expect = 0) {
  const text = String(typed || "").replace(/\D/g, "");
  const from = Math.round(racingNum(last));
  if (text.length < 2 || text.length >= String(from).length) return null;
  const step = 10 ** text.length;
  const guess = Math.floor(from / step) * step + Number(text);
  const first = guess > from ? guess : guess + step;
  return first + Math.max(0, Math.round((racingNum(expect) - first) / step)) * step;
}

// O trecho que esse abastecimento fecharia (ou null)
function racingPreviewSegment(db, data, id = "") {
  const key = String(id || "novo");
  const rest = racingSortedFuelings(db).filter((f) => String(f.id) !== key);
  return calcRacingSegments({ fuelings: [...rest, { ...data, id: key }] }).find((s) => s.toId === key) || null;
}

// Número com cara de dedo errado: só pergunta, quem decide é a pessoa
function racingFuelingDoubts(db, data, id = "") {
  const out = [];
  const tank = racingNum(db && db.car && db.car.tank);
  const seg = racingPreviewSegment(db, data, id);
  if (tank && racingNum(data.liters) > tank * 1.1) out.push(`Entraram ${formatRacingLiters(data.liters)} L num tanque de ${tank} L.`);
  if (seg && (seg.kml > 35 || seg.kml < 2)) out.push(`Daria ${formatRacingKml(seg.kml)} km/l (${formatRacingKm(seg.km)} km com ${formatRacingLiters(seg.liters)} L).`);
  if (racingNum(data.price) && (data.price < 1 || data.price > 15)) out.push(`O litro sairia a ${formatRacingPrice(data.price)}.`);
  return out;
}

/* 🌽 ou ⛽? Quanto custa rodar 100 km com cada um, nos preços da bomba (v3.07) */
function calcFuelDuel(gasPrice, ethanolPrice, summary) {
  const gas = racingNum(gasPrice);
  const eta = racingNum(ethanolPrice);
  const ratio = (summary && summary.ethanol && summary.ethanol.ratio) || RACING_ETHANOL_DEFAULT_RATIO;
  const breakEven = gas ? gas * ratio : null;
  if (!gas || !eta) return { ratio, breakEven, winner: "", save: null };
  const by = (summary && summary.byFuel) || {};
  const kml = by.gasolina || (by.etanol ? by.etanol / ratio : null);
  const winner = eta <= breakEven ? "etanol" : "gasolina";
  return { ratio, breakEven, winner, save: kml ? Math.abs((100 / kml) * gas - (100 / (kml * ratio)) * eta) : null };
}

/* ⛽ → 💸 (v2.94) Vale oferecer o abastecimento pro Toba Bank? Só leitura.
 * Não oferece: sem Bank em uso, abastecimento antigo (mais de RACING_BANK_DAYS dias) ou gasto de mesmo valor
 * já lançado / esperando aprovação perto do dia (o cartão costuma avisar antes). */
const RACING_BANK_DAYS = 3;
function racingBankOffer(bank, pending, fueling, today = toIsoDate()) {
  const total = Math.round((Number(fueling && fueling.total) || 0) * 100);
  if (!total || !bank || !Array.isArray(bank.transactions)) return false;
  const from = tobaAddDays(fueling.date, -RACING_BANK_DAYS);
  const to = tobaAddDays(fueling.date, RACING_BANK_DAYS);
  if (to < today || fueling.date > today) return false;
  const same = (value, date) => Math.abs(Math.round((Number(value) || 0) * 100) - total) <= 1 && String(date) >= from && String(date) <= to;
  return !(bank.transactions.some((t) => t && same(t.amount, t.date))
    || (Array.isArray(bank.installments) ? bank.installments : []).some((t) => t && same(t.totalAmount, t.startDate))
    || (Array.isArray(pending) ? pending : []).some((p) => p && same(p.amount, p.date)));
}
