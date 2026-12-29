/* =====================================================================
 * Toba Bank · Investimentos (carteira, cofrinhos, gráficos)
 * Depende de ../assets/toba-common.js, bank-core.js e Chart.js
 * ===================================================================== */
let patrimonyChartInstance = null;

let projectionChartInstance = null;

let currentChartPeriod = "3m";

let currentProjPeriod = "6m";

let chartMode = "brl";

let chartAlignMode = false;

let chartVisibleAssets = new Set();

function toggleAlignMode() {
  chartAlignMode = !chartAlignMode;
  const btn = document.getElementById("chartModeAlign");
  if (btn) {
    // "Alinhar" põe todos os ativos começando juntos no mês 0
    btn.classList.toggle("active", chartAlignMode);
    btn.setAttribute("aria-pressed", String(chartAlignMode));
  }
  renderPatrimonyChart(currentChartPeriod);
}

const DAY_MS = 1000 * 60 * 60 * 24;

const sumAmounts = (list) => (list || []).reduce((acc, x) => acc + x.amount, 0);

/* Números de um investimento de longo prazo (não cofrinho), levando em
 * conta aportes E retiradas.
 * - balance: último saldo informado pelo usuário + aportes − retiradas
 *   lançados depois dele (os logs automáticos "isSystem" de versões antigas
 *   são ignorados, pois eram calculados sem os aportes posteriores).
 * - dailyRate: taxa diária que faz os aportes/retiradas, com juros, chegarem
 *   ao último saldo informado (TIR). Não distorce quando entra ou sai
 *   dinheiro no meio do caminho.
 * - profit/profitPct: lucro sobre o valor investido (aportes − retiradas).
 * - projection: ganho estimado nos próximos 12 meses sobre o saldo atual. */
/* v2.44 · 💸 Renda recebida: retirada com isIncome = juros que o investimento
 * pagou na conta (CDB que paga renda todo mês). Não baixa o Investido, conta
 * no Rendeu e o banco já tirou o IR dela na hora do pagamento. */
function isIncomeWd(w) {
  return !!(w && w.isIncome);
}

function principalWithdrawals(fund) {
  return (fund.withdrawals || []).filter((w) => !isIncomeWd(w));
}

/* v3.03 · Lançou aporte ou retirada no mesmo dia, DEPOIS de atualizar o saldo?
 * O lançamento ganha afterLog e entra na conta por cima daquele saldo. Sem o
 * campo (tudo que já existia), quem tem a mesma data já estava dentro do saldo.
 * p = { date, isLog } é um ponto da linha do tempo. */
function isAfterPoint(entry, p) {
  return entry.date > p.date || (!!entry.afterLog && !!p.isLog && entry.date === p.date);
}

// Com menos dias que isso, "por mês" e "12 meses" viram chute.
const MIN_RATE_DAYS = 15;

function getFundStats(fund) {
  const deposits = fund.deposits || [];
  const withdrawals = fund.withdrawals || [];
  const totalDeposited = sumAmounts(deposits);
  const totalWithdrawn = sumAmounts(withdrawals);
  const incomeReceived = sumAmounts(withdrawals.filter(isIncomeWd));
  const netInvested = totalDeposited - (totalWithdrawn - incomeReceived);

  const userLogs = (fund.balanceLogs || [])
    .filter((b) => !b.isSystem)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const lastLog = userLogs[userLogs.length - 1];

  let balance = Math.max(netInvested, 0);
  let dailyRate = 0;
  let historyDays = 0;

  if (lastLog) {
    const T = lastLog.date;
    const point = { date: T, isLog: true };
    balance =
      lastLog.amount +
      sumAmounts(deposits.filter((d) => isAfterPoint(d, point))) -
      sumAmounts(withdrawals.filter((w) => isAfterPoint(w, point)));

    const flows = [
      ...deposits.filter((d) => !isAfterPoint(d, point)).map((d) => [d.date, d.amount]),
      ...withdrawals
        .filter((w) => !isAfterPoint(w, point))
        .map((w) => [w.date, -w.amount]),
    ];
    if (flows.length > 0) {
      const endMs = new Date(T).getTime();
      const flowDays = flows.map(([date, amount]) => [
        Math.max((endMs - new Date(date).getTime()) / DAY_MS, 0),
        amount,
      ]);
      // Valor que os lançamentos teriam hoje rendendo "rate" ao dia.
      const futureValue = (rate) =>
        flowDays.reduce(
          (acc, [days, amount]) => acc + amount * Math.pow(1 + rate, days),
          0,
        );

      historyDays = Math.max(...flowDays.map(([days]) => days));
      if (historyDays >= 1) {
        let lo = -0.01;
        let hi = 0.01;
        const fLo = futureValue(lo) - lastLog.amount;
        const fHi = futureValue(hi) - lastLog.amount;
        if (fLo * fHi < 0) {
          for (let i = 0; i < 100; i++) {
            const mid = (lo + hi) / 2;
            if ((futureValue(mid) - lastLog.amount) * fLo > 0) lo = mid;
            else hi = mid;
          }
          dailyRate = (lo + hi) / 2;
        }
      }
    }
  }

  // Rendeu = o que ainda tá lá dentro + a renda que já caiu na conta.
  const profit = balance - netInvested + incomeReceived;
  const profitPct = netInvested > 0 ? (profit / netInvested) * 100 : 0;
  const isEarly = historyDays < MIN_RATE_DAYS;
  const steadyRate = isEarly ? 0 : dailyRate;
  const projectedPct = (Math.pow(1 + steadyRate, 365) - 1) * 100;
  const projectedProfit = Math.max(balance, 0) * (projectedPct / 100);

  return {
    totalDeposited,
    totalWithdrawn,
    incomeReceived,
    netInvested,
    balance,
    profit,
    profitPct,
    dailyRate,
    steadyRate,
    isEarly,
    lastLogDate: lastLog ? lastLog.date : null,
    projection: { profitAmount: projectedProfit, projectedPct },
  };
}

/* =====================================================================
 * v1.70 · utilidades de data, IR e rendimento mensal (só cálculo: nada
 * disso é gravado no banco, exceto o campo opcional fund.irExempt).
 * ===================================================================== */
const MONTH_DAYS = 30.4167;

const SHORT_MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

let currentChartTab = "past";

let currentMonthlyPeriod = "1y";

let projMonthlyAdd = 0;

let finishedListOpen = false;

let invActionTab = null;

let finishIrTouched = false;

// Fundo recém-mexido: a linha dele acende uma vez na lista.
let freshFundIds = [];

let monthlyChartInstance = null;

function parseIsoLocal(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

// Dias corridos entre duas datas "AAAA-MM-DD" (b − a).
function daysBetween(a, b) {
  return Math.round((parseIsoLocal(b) - parseIsoLocal(a)) / DAY_MS);
}

// "05/08/26"
function shortBrDate(iso) {
  if (!iso) return "N/A";
  const d = parseIsoLocal(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getFullYear()).slice(-2)}`;
}

function firstDepositDate(fund) {
  const dates = (fund.deposits || []).map((d) => d.date).filter(Boolean).sort();
  return dates[0] || null;
}

// Data em que um investimento resgatado terminou.
function finishedEndDate(fund) {
  if (fund.closeDate) return fund.closeDate;
  const dates = (fund.balanceLogs || []).map((b) => b.date).filter(Boolean).sort();
  return dates[dates.length - 1] || firstDepositDate(fund);
}

// "22,5%" / "20%"
function formatRate(rate) {
  const r = Number(rate) || 0;
  return `${Number.isInteger(r) ? r : r.toFixed(1).replace(".", ",")}%`;
}

function signed(value, text) {
  return `${value >= 0 ? "+" : "-"}${text}`;
}

function signedMoney(value) {
  return signed(value, formatCurrency(Math.abs(value)));
}

function signedPct(value) {
  return signed(value, formatPct(Math.abs(value)));
}

/* ---------- IR: tabela regressiva + IOF ---------- */
const IR_BRACKETS = [
  { max: 180, rate: 22.5, label: "Até 180 dias" },
  { max: 360, rate: 20, label: "181 a 360 dias" },
  { max: 720, rate: 17.5, label: "361 a 720 dias" },
  { max: Infinity, rate: 15, label: "Mais de 720 dias" },
];

// IOF regressivo sobre o rendimento: dia 1 = 96% ... dia 29 = 3%, 30+ = 0.
const IOF_TABLE = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];

function irRateForDays(days) {
  return IR_BRACKETS.find((b) => days <= b.max).rate;
}

function iofRateForDays(days) {
  if (days >= 30) return 0;
  return IOF_TABLE[Math.max(days, 1) - 1];
}

// Quantos dias faltam pra cair de faixa (null = já está em 15%).
function nextIrStep(days) {
  const i = IR_BRACKETS.findIndex((b) => days <= b.max);
  if (i < 0 || i === IR_BRACKETS.length - 1) return null;
  return { days: IR_BRACKETS[i].max + 1 - days, rate: IR_BRACKETS[i + 1].rate };
}

// Aportes que ainda estão lá na data (retirada sai do mais antigo).
function getFundLots(fund, atIso) {
  const lots = (fund.deposits || [])
    .filter((d) => d.date && d.date <= atIso)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((d) => ({ date: d.date, amount: Number(d.amount) || 0 }));
  let out = sumAmounts(principalWithdrawals(fund).filter((w) => w.date <= atIso));
  for (const lot of lots) {
    if (out <= 0) break;
    const take = Math.min(lot.amount, out);
    lot.amount -= take;
    out -= take;
  }
  const left = lots.filter((l) => l.amount > 0.005);
  return left.length ? left : lots;
}

/* Prévia do IR de um investimento de longo prazo se sacar tudo na data.
 * Cada aporte conta o próprio prazo; o lucro é dividido entre eles pelo
 * quanto cada um rendeu (taxa pro-rata do fundo). Devolve também a faixa
 * do aporte "principal" e quanto falta pra ela cair. */
function estimateFundIr(fund, opts = {}) {
  const at = opts.at || toIsoDate();
  const stats = getFundStats(fund);
  // A renda já veio com o IR descontado: o Leão daqui só morde o que ainda tá lá dentro.
  const profit = opts.profit !== undefined ? opts.profit : stats.profit - stats.incomeReceived;
  const res = { exempt: !!fund.irExempt, profit, ir: 0, iof: 0, rate: 0, effRate: 0, days: 0, next: null, saving: 0 };

  const lots = getFundLots(fund, at);
  if (!lots.length) return res;
  const r = Math.max(stats.dailyRate, 0);
  const weighted = lots.map((l) => {
    const days = Math.max(daysBetween(l.date, at), 0);
    const w = r > 0 ? l.amount * (Math.pow(1 + r, days) - 1) : l.amount * days;
    return { ...l, days, w };
  });
  const totalW = weighted.reduce((a, l) => a + l.w, 0);
  const totalAmt = weighted.reduce((a, l) => a + l.amount, 0) || 1;
  weighted.forEach((l) => (l.share = totalW > 0 ? l.w / totalW : l.amount / totalAmt));
  const main = weighted.reduce((best, l) => (l.share > best.share ? l : best), weighted[0]);

  res.days = main.days;
  res.rate = irRateForDays(main.days);
  res.next = nextIrStep(main.days);
  if (res.exempt) {
    res.rate = 0;
    res.next = null;
    return res;
  }
  if (profit <= 0) return res;

  weighted.forEach((l) => {
    const gain = profit * l.share;
    const iof = (gain * iofRateForDays(l.days)) / 100;
    res.iof += iof;
    res.ir += ((gain - iof) * irRateForDays(l.days)) / 100;
  });
  if (res.next) {
    const gain = profit * main.share;
    const iof = (gain * iofRateForDays(main.days)) / 100;
    res.saving = ((gain - iof) * (res.rate - res.next.rate)) / 100;
  }
  res.effRate = (res.ir / profit) * 100;
  return res;
}

// Cofrinho: o lucro já sai nos saques, então aqui só a faixa do prazo.
function cofrinhoIrInfo(fund) {
  const start = firstDepositDate(fund);
  const days = start ? Math.max(daysBetween(start, toIsoDate()), 0) : 0;
  if (fund.irExempt) return { exempt: true, days, rate: 0, next: null };
  return { exempt: false, days, rate: irRateForDays(days), next: nextIrStep(days) };
}

/* ---------- Rendimento por mês ---------- */
function getCofrinhoNumbers(fund) {
  const totalDeposited = sumAmounts(fund.deposits);
  const totalWithdrawn = sumAmounts(fund.withdrawals);
  const yieldPct = totalDeposited > 0 ? (totalWithdrawn / totalDeposited) * 100 : 0;
  const start = firstDepositDate(fund);
  const days = start ? Math.max(daysBetween(start, toIsoDate()), 1) : 1;
  const monthsElapsed = Math.max(days / MONTH_DAYS, 1);
  let dailyRate = 0;
  if (totalDeposited > 0) {
    dailyRate = Math.pow((totalDeposited + totalWithdrawn) / totalDeposited, 1 / days) - 1;
  }
  return {
    totalDeposited,
    totalWithdrawn,
    yieldPct,
    start,
    days,
    dailyRate,
    monthlyPct: yieldPct / monthsElapsed,
    monthlyAmount: totalWithdrawn / monthsElapsed,
    projectedProfit: totalDeposited * Math.pow(1 + dailyRate, 365) - totalDeposited,
  };
}

// Ritmo do mês de um ativo: % ao mês e R$ por mês.
function getFundMonthlyPace(fund) {
  if (fund.isCofrinho) {
    const c = getCofrinhoNumbers(fund);
    return { pct: c.monthlyPct, amount: c.monthlyAmount };
  }
  const stats = getFundStats(fund);
  const pct = (Math.pow(1 + stats.steadyRate, MONTH_DAYS) - 1) * 100;
  return { pct, amount: Math.max(stats.balance, 0) * (pct / 100) };
}

/* Rendimento de cada mês, fatiado por dia entre um saldo lançado e outro
 * (mesma regra do antigo "📜 Rendimento por mês"). Inclui os resgatados. */
function calcMonthlyYields() {
  const funds = db.investmentFunds || [];
  const monthlyData = {};
  const ensure = (mKey) => {
    if (!monthlyData[mKey]) {
      monthlyData[mKey] = { investYield: 0, investBase: 0, cofrinhoYield: 0, cofrinhoBase: 0, details: [], bases: {} };
    }
    return monthlyData[mKey];
  };

  // Base do mês = soma do que cada um tinha investido (v3.03; antes valia só o maior).
  const addBase = (m, fund, amount) => {
    m.bases[fund.id] = Math.max(m.bases[fund.id] || 0, amount);
  };

  funds.forEach((fund) => {
    if (fund.isCofrinho) {
      (fund.withdrawals || []).forEach((w) => {
        if (!w.date) return;
        const mKey = w.date.slice(0, 7);
        const depAtTime = sumAmounts((fund.deposits || []).filter((d) => d.date <= w.date));
        const m = ensure(mKey);
        m.cofrinhoYield += w.amount;
        addBase(m, fund, depAtTime);
        m.details.push({ fundId: String(fund.id), name: `🐷 ${fund.name}`, yieldAmount: w.amount, baseAmount: depAtTime, isCofrinho: true });
      });
      return;
    }

    const filtered = fundTimeline(fund);
    for (let k = 1; k < filtered.length; k++) {
      const prev = filtered[k - 1];
      const pt = filtered[k];
      const startD = parseIsoLocal(prev.date);
      const endD = parseIsoLocal(pt.date);
      const totalDays = Math.round((endD - startD) / DAY_MS);
      if (totalDays <= 0) continue;

      const deps = sumAmounts((fund.deposits || []).filter((d) => isAfterPoint(d, prev) && !isAfterPoint(d, pt)));
      const wds = sumAmounts((fund.withdrawals || []).filter((w) => isAfterPoint(w, prev) && !isAfterPoint(w, pt)));
      const yieldAmount = pt.amount - (prev.amount + deps - wds);
      const totalDepAtEnd =
        sumAmounts((fund.deposits || []).filter((d) => d.date <= pt.date)) -
        sumAmounts(principalWithdrawals(fund).filter((w) => w.date <= pt.date));

      let tempDate = new Date(startD);
      while (tempDate < endD) {
        const year = tempDate.getFullYear();
        const month = tempDate.getMonth();
        const mKey = `${year}-${String(month + 1).padStart(2, "0")}`;
        const nextMonthStart = new Date(year, month + 1, 1);
        const segmentEnd = endD < nextMonthStart ? endD : nextMonthStart;
        const daysInSeg = Math.round((segmentEnd - tempDate) / DAY_MS);
        const portion = yieldAmount * (daysInSeg / totalDays);
        const m = ensure(mKey);
        m.investYield += portion;
        addBase(m, fund, totalDepAtEnd);
        m.details.push({ fundId: String(fund.id), name: `📈 ${fund.name}`, yieldAmount: portion, baseAmount: totalDepAtEnd, isCofrinho: false });
        tempDate = nextMonthStart;
      }
    }
  });
  Object.values(monthlyData).forEach((m) => funds.forEach((fund) => {
    m[fund.isCofrinho ? "cofrinhoBase" : "investBase"] += m.bases[fund.id] || 0;
  }));
  return monthlyData;
}

/* ---------- Saldo de verdade em qualquer data (gráfico de evolução) ---------- */
function fundTimeline(fund) {
  const first = firstDepositDate(fund);
  if (!first) return [];
  const points = [{
    date: first,
    amount:
      sumAmounts(fund.deposits.filter((d) => d.date === first)) -
      sumAmounts((fund.withdrawals || []).filter((w) => w.date === first)),
  }];
  (fund.balanceLogs || [])
    .filter((b) => !b.isSystem && b.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .forEach((b) => {
      const last = points[points.length - 1];
      if (last.date === b.date) Object.assign(last, { amount: b.amount, isLog: true });
      else if (b.date > last.date) points.push({ date: b.date, amount: b.amount, isLog: true });
    });
  // Resgatado: o valor bruto da saída fecha a linha (o rendimento do último trecho conta no mês).
  if (fund.isFinished && !fund.isCofrinho && fund.closeDate && fund.closeAmount > 0) {
    const last = points[points.length - 1];
    if (fund.closeDate > last.date) points.push({ date: fund.closeDate, amount: fund.closeAmount, isLog: true });
  }
  return points;
}

// { value, invested, gain } na data, ou null se ainda não tinha começado.
function fundValueAt(fund, iso, timeline) {
  const tl = timeline || fundTimeline(fund);
  if (!tl.length || iso < tl[0].date) return null;
  // Entrou menos saiu depois do ponto p e até o ponto q
  const net = (p, q) => {
    const inside = (x) => isAfterPoint(x, p) && !isAfterPoint(x, q);
    return sumAmounts((fund.deposits || []).filter(inside)) - sumAmounts((fund.withdrawals || []).filter(inside));
  };

  if (fund.isCofrinho) {
    const base = sumAmounts((fund.deposits || []).filter((d) => d.date <= iso));
    const gain = sumAmounts((fund.withdrawals || []).filter((w) => w.date <= iso));
    return { value: base, invested: base, gain };
  }

  const invested =
    sumAmounts((fund.deposits || []).filter((d) => d.date <= iso)) -
    sumAmounts(principalWithdrawals(fund).filter((w) => w.date <= iso));
  const income = sumAmounts((fund.withdrawals || []).filter((w) => isIncomeWd(w) && w.date <= iso));
  let k = 0;
  while (k + 1 < tl.length && tl[k + 1].date <= iso) k++;
  const p = tl[k];
  const q = tl[k + 1];
  let value = p.amount + net(p, { date: iso });
  if (q) {
    const segYield = q.amount - (p.amount + net(p, q));
    const total = daysBetween(p.date, q.date);
    if (total > 0) value += (segYield * daysBetween(p.date, iso)) / total;
  }
  return { value, invested, gain: value - invested + income };
}

function endOfMonthIso(year, monthIndex) {
  return toIsoDate(new Date(year, monthIndex + 1, 0));
}

function monthLabel(iso) {
  const d = parseIsoLocal(iso);
  return `${SHORT_MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(-2)}`;
}

function addMonthsIso(iso, n) {
  const d = parseIsoLocal(iso);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return toIsoDate(target);
}

/* ---------- Gráficos: visual comum ---------- */
// step = distância entre os risquinhos do eixo (evita "R$ 22 mil" repetido)
function compactMoney(v, step = 1000) {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1000) return `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: step >= 1000 ? 0 : step >= 100 ? 1 : 2 })} mil`;
  return `R$ ${Math.round(n).toLocaleString("pt-BR")}`;
}

function baseChartOptions({ yFormat, tooltipLabel, stacked = false, indexAxis = "x", legend = false }) {
  const grid = { color: "rgba(139, 148, 158, 0.12)", drawTicks: false };
  const ticks = { color: "#8b949e", font: { size: 11 }, padding: 6 };
  const valueAxis = { stacked, grid, border: { display: false }, ticks: { ...ticks, maxTicksLimit: 6, callback: (v, i, all) => yFormat(v, all.length > 1 ? Math.abs(all[1].value - all[0].value) : 1000) } };
  const catAxis = { stacked, grid: { display: false }, border: { display: false }, ticks: { ...ticks, maxRotation: 0, autoSkip: true, autoSkipPadding: 10 } };
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 400 },
    scales: indexAxis === "y" ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis },
    plugins: {
      legend: { display: legend, labels: { color: "#c9d1d9", boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } } },
      tooltip: {
        backgroundColor: "rgba(13, 17, 23, 0.95)",
        borderColor: "#30363d",
        borderWidth: 1,
        padding: 10,
        titleColor: "#f0f6fc",
        bodyColor: "#c9d1d9",
        usePointStyle: true,
        callbacks: { label: tooltipLabel },
      },
    },
  };
}

// Cor do investimento em hex (o canvas do gráfico não entende var(--c-...))
function chartFundColor(fund) {
  const name = investFundColor(fund).slice(4, -1);
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#58a6ff";
}

function hexAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* =====================================================================
 * Gráficos: abas
 * ===================================================================== */
function switchChartTab(tab) {
  currentChartTab = tab;
  document.querySelectorAll(".inv-chart-tabs .tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  const panes = { past: "chartPastContainer", monthly: "chartMonthlyContainer", rank: "chartRankContainer", future: "chartFutureContainer" };
  Object.entries(panes).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) el.hidden = key !== tab;
  });
  if (tab === "past") renderPatrimonyChart(currentChartPeriod);
  else if (tab === "monthly") renderMonthlyView();
  else if (tab === "rank") renderRankList();
  else renderProjectionChart(currentProjPeriod);
}

function setActiveIn(selector, attr, value) {
  document.querySelectorAll(selector).forEach((b) => b.classList.toggle("active", b.getAttribute(attr) === String(value)));
}

function changeChartPeriod(period) {
  currentChartPeriod = period;
  setActiveIn("#chartPastContainer [data-period]", "data-period", period);
  renderPatrimonyChart(period);
}

function changeChartMode(mode) {
  chartMode = mode;
  document.getElementById("chartModeBrl")?.classList.toggle("active", mode === "brl");
  document.getElementById("chartModePct")?.classList.toggle("active", mode === "pct");
  renderPatrimonyChart(currentChartPeriod);
}

function toggleChartAsset(id) {
  id = String(id);
  if (chartVisibleAssets.has(id)) chartVisibleAssets.delete(id);
  else chartVisibleAssets.add(id);
  renderPatrimonyChart(currentChartPeriod);
}

function changeProjPeriod(period) {
  currentProjPeriod = period;
  setActiveIn("#chartFutureContainer [data-period]", "data-period", period);
  renderProjectionChart(period);
}

function changeProjMonthly(amount) {
  projMonthlyAdd = Number(amount) || 0;
  setActiveIn("#chartFutureContainer [data-amount]", "data-amount", amount);
  renderProjectionChart(currentProjPeriod);
}

function changeMonthlyPeriod(period) {
  currentMonthlyPeriod = period;
  setActiveIn("#chartMonthlyContainer [data-period]", "data-period", period);
  renderMonthlyView();
}

/* =====================================================================
 * Tela principal
 * ===================================================================== */
function openFinishedActionPopup(id) {
  const item = (db.investmentFunds || []).find((f) => String(f.id) === String(id));
  if (!item) return;
  const n = getFinishedNumbers(item);

  document.getElementById("popupFinishedIdInput").value = item.id;
  document.getElementById("popupFinishedTitle").innerText = item.name;
  document.getElementById("popupFinishedPeriod").innerText = `${n.startStr} a ${n.endStr}${n.days ? ` (${n.days} dias)` : ""}`;
  document.getElementById("popupFinishedDep").innerText = formatCurrency(n.totalDeposited);
  document.getElementById("popupFinishedWd").innerText = formatCurrency(n.allOut);

  const profitEl = document.getElementById("popupFinishedProfit");
  profitEl.innerText = `${signedMoney(n.profit)} (${signedPct(n.profitPct)})`;
  profitEl.className = n.profit >= 0 ? "text-green" : "text-red";

  const monthlyEl = document.getElementById("popupFinishedMonthly");
  monthlyEl.innerText = n.days > 0 ? `${signedPct(n.monthlyPct)} a.m.` : "--";
  monthlyEl.className = n.profit >= 0 ? "text-green" : "text-red";

  document.getElementById("popupFinishedIr").innerText =
    n.ir > 0 ? `-${formatCurrency(n.ir)} (${formatRate(Math.round(n.irEff * 10) / 10)} do lucro)` : `-${formatCurrency(n.ir)}`;
  document.getElementById("popupFinishedIrTable").innerText = item.irExempt ? "🛡️ Isento" : `${formatRate(irRateForDays(n.days))}`;

  document.getElementById("popupFinishedHero").innerHTML = `
    <div class="inv-hero-label">Lucro no bolso</div>
    <div class="inv-hero-value ${n.profit >= 0 ? "text-green" : "text-red"}">${signedMoney(n.profit)}</div>`;

  openTobaModal("finishedActionPopup");
}

// Números de um investimento resgatado (mesma conta de antes + prazo e IR).
function getFinishedNumbers(fund) {
  const totalDeposited = sumAmounts(fund.deposits);
  let finalGross = totalDeposited;
  if (fund.balanceLogs && fund.balanceLogs.length > 0) {
    const sortedLogs = [...fund.balanceLogs].sort((a, b) => new Date(b.date) - new Date(a.date));
    finalGross = fund.closeAmount !== undefined ? fund.closeAmount : sortedLogs[0].amount;
  }
  const start = firstDepositDate(fund);
  const end = fund.balanceLogs && fund.balanceLogs.length > 0 ? finishedEndDate(fund) : null;
  const ir = fund.irAmount || 0;
  const finalNet = Math.max(finalGross - ir, 0);
  const totalWithdrawn = sumAmounts(fund.withdrawals);
  const allOut = finalNet + totalWithdrawn;
  const profit = allOut - totalDeposited;
  const profitPct = totalDeposited > 0 ? (profit / totalDeposited) * 100 : 0;
  const days = start && end ? Math.max(daysBetween(start, end), 0) : 0;
  const months = days / MONTH_DAYS;
  const monthlyPct = months > 0 && profitPct > -100 ? (Math.pow(1 + profitPct / 100, 1 / months) - 1) * 100 : 0;
  const grossProfit = finalGross + totalWithdrawn - totalDeposited;
  return {
    totalDeposited,
    allOut,
    profit,
    profitPct,
    ir,
    irEff: grossProfit > 0 ? (ir / grossProfit) * 100 : 0,
    start,
    end,
    startStr: shortBrDate(start),
    endStr: end ? shortBrDate(end) : "N/A",
    days,
    monthlyPct,
    monthlyAmount: months >= 1 ? profit / months : profit,
  };
}

async function deleteFinishedFundFromPopup() {
  const id = document.getElementById("popupFinishedIdInput").value;
  if (await deleteFund(id)) closeTobaModal("finishedActionPopup");
}

function toggleFinishedList() {
  finishedListOpen = !finishedListOpen;
  applyFinishedListState();
}

function applyFinishedListState() {
  const acc = document.getElementById("finishedAcc");
  const body = document.getElementById("finishedBody");
  if (!acc || !body) return;
  acc.classList.toggle("expanded", finishedListOpen);
  body.hidden = !finishedListOpen;
  acc.querySelector(".inv-done-head")?.setAttribute("aria-expanded", String(finishedListOpen));
}

function renderInvestmentsScreen() {
  const investContainer = document.getElementById("investmentsContainer");
  if (!investContainer) return;

  const activeFunds = (db.investmentFunds || []).filter((f) => !f.isFinished);
  const sums = { balance: 0, invested: 0, income: 0, pace: 0, year: 0, ir: 0, cofOut: 0, cofYear: 0 };
  activeFunds.forEach((fund) => {
    sums.pace += getFundMonthlyPace(fund).amount;
    if (fund.isCofrinho) {
      const c = getCofrinhoNumbers(fund);
      sums.balance += c.totalDeposited;
      sums.invested += c.totalDeposited;
      sums.year += c.projectedProfit;
      sums.income += c.totalWithdrawn; // saque de cofrinho é lucro no bolso
      sums.cofOut += c.totalWithdrawn;
      sums.cofYear += c.projectedProfit;
    } else {
      const stats = getFundStats(fund);
      const est = estimateFundIr(fund);
      sums.balance += stats.balance;
      sums.invested += stats.netInvested;
      sums.income += stats.incomeReceived;
      sums.year += stats.projection.profitAmount;
      sums.ir += est.ir + est.iof;
    }
  });

  const longTerm = activeFunds.filter((f) => !f.isCofrinho);
  const cofrinhos = activeFunds.filter((f) => f.isCofrinho);
  investContainer.innerHTML = longTerm.map((f) => fundRowHtml(f, sums.balance)).join("")
    || tobaEmpty("🌱", "Nenhum investimento ainda", "Toque em <b>+ Investimento</b> e deixe os juros trabalharem.");
  document.getElementById("cofrinhosContainer").innerHTML = cofrinhos.map((f) => fundRowHtml(f, sums.balance)).join("")
    || tobaEmpty("🐷", "Nenhum cofrinho ainda", "É a caixinha que fica quieta enquanto você só saca o lucro. Toque no <b>+</b>.", { compact: true });
  setText("cofrinhosLine", sums.cofOut > 0
    ? `Já botaram ${formatCurrency(sums.cofOut)} no teu bolso. Em 12 meses, uns ${formatCurrency(sums.cofYear)}.`
    : "");
  document.getElementById("btnBulk").hidden = !longTerm.length;

  const finishedProfit = renderFinishedList();
  renderInvestWallet(activeFunds, sums, finishedProfit);
  freshFundIds = [];
}

// 💼 Carteira: patrimônio, curva, fatias e as 4 contas de baixo.
function renderInvestWallet(activeFunds, sums, finishedProfit) {
  const hasFunds = activeFunds.length > 0;
  // 💸 Renda e saque de cofrinho que já caíram na conta também são lucro (soma das linhas).
  const profit = sums.balance - sums.invested + sums.income;
  const pct = sums.invested > 0 ? (profit / sums.invested) * 100 : 0;

  const totalEl = document.getElementById("invTotalBalance");
  rollMoney(totalEl, sums.balance);
  totalEl.classList.toggle("is-long", formatCurrency(sums.balance).length > 13);
  document.getElementById("invHeroLine").innerHTML = hasFunds
    ? `<b class="${profit >= 0 ? "text-green" : "text-red"}">${signedMoney(profit)} (${signedPct(pct)})</b> em cima de ${formatCurrency(sums.invested)} que você pôs`
    : "O primeiro real é o mais difícil 🌱";

  renderCurve();
  renderShare(activeFunds, sums.balance);

  const hasStory = hasFunds || Math.abs(finishedProfit) > 0.005;
  document.getElementById("invRows").hidden = !hasStory;
  document.getElementById("invLinks").hidden = !hasStory;
  const money = (id, value) => {
    const el = document.getElementById(id);
    el.textContent = signedMoney(value);
    el.className = value >= 0 ? "text-green" : "text-red";
  };
  money("invMonthlyPace", sums.pace);
  setText("invMonthlyHint", sums.balance > 0 ? `${formatPct((sums.pace / sums.balance) * 100)} ao mês, na média` : "");
  money("invGlobalProjection", sums.year);
  setText("invProjectionHint", "se seguir nesse ritmo");
  setText("invNetToday", formatCurrency(sums.balance - sums.ir));
  setText("invNetHint", sums.ir > 0.005 ? `o Leão morde ${formatCurrency(sums.ir)}` : "sem mordida do Leão");
  money("invTotalLifeProfit", profit + finishedProfit);
  setText("invLifeHint", Math.abs(finishedProfit) > 0.005 ? "contando os já resgatados" : "tudo que já rendeu até aqui");
}

// 🏁 Já resgatados: lista compacta por ano, mais recente primeiro. Devolve o lucro somado.
function renderFinishedList() {
  const container = document.getElementById("finishedInvestmentsContainer");
  const rows = (db.investmentFunds || [])
    .filter((f) => f.isFinished)
    .map((fund) => ({ fund, n: getFinishedNumbers(fund) }))
    .sort((a, b) => String(b.n.end || "").localeCompare(String(a.n.end || "")));
  const profit = rows.reduce((acc, r) => acc + r.n.profit, 0);
  document.getElementById("finishedAcc").hidden = !rows.length;
  if (!rows.length) return 0;

  const search = document.getElementById("finishedSearchInput");
  search.hidden = rows.length < 6;
  const term = search.value.trim().toLowerCase();
  const visible = rows.filter(({ fund }) => !term || fund.name.toLowerCase().includes(term));
  const byYear = {};
  visible.forEach((row) => {
    const year = (row.n.end || "----").slice(0, 4);
    (byYear[year] = byYear[year] || []).push(row);
  });
  container.innerHTML = Object.keys(byYear)
    .sort((a, b) => b.localeCompare(a))
    .map((year) => {
      const list = byYear[year];
      const yearProfit = list.reduce((acc, r) => acc + r.n.profit, 0);
      return `
        <div class="inv-year-head">
          <span>${escapeHtml(year === "----" ? "Sem data" : year)}</span>
          <span>${list.length} ${list.length === 1 ? "resgate" : "resgates"}, <b class="${yearProfit >= 0 ? "text-green" : "text-red"}">${signedMoney(yearProfit)}</b></span>
        </div>${list.map(({ fund, n }) => finishedRowHtml(fund, n)).join("")}`;
    })
    .join("") || tobaEmpty("🔍", "Nada com esse nome", "", { compact: true });

  setText("finishedCount", String(rows.length));
  if (term) finishedListOpen = true;
  applyFinishedListState();
  const totalEl = document.getElementById("finishedTotalProfitVal");
  totalEl.textContent = signedMoney(profit);
  totalEl.className = `inv-done-head-value ${profit >= 0 ? "text-green" : "text-red"}`;
  return profit;
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function finishedRowHtml(fund, n) {
  const cls = n.profit >= 0 ? "text-green" : "text-red";
  const meta = [n.days ? `${n.days} dias, até ${n.endStr}` : `até ${n.endStr}`];
  if (fund.irExempt) meta.push("🛡️ isento");
  else if (n.ir > 0) meta.push(`IR ${formatRate(Math.round(n.irEff * 10) / 10)}`);
  return `
    <div class="inv-done-row" role="button" tabindex="0" data-click="openFinishedFund" data-id="${escapeHtml(fund.id)}">
      <span class="expense-icon" style="--cc:${investFundColor(fund)}" aria-hidden="true">${fund.isCofrinho ? "🐷" : "🏁"}</span>
      <span class="inv-done-main">
        <span class="inv-done-name">${escapeHtml(fund.name)}</span>
        <span class="inv-done-meta">${meta.join(", ")}</span>
      </span>
      <span class="inv-done-side">
        <b class="${cls}">${signedMoney(n.profit)}</b>
        <small class="${cls}">${signedPct(n.profitPct)}</small>
      </span>
    </div>`;
}

// "12,34%" (vírgula, 2 casas)
function formatPct(value) {
  return `${(Number(value) || 0).toFixed(2).replace(".", ",")}%`;
}

// Cor do investimento: a mesma na fatia, na linha e nos gráficos (pela ordem de criação)
function investFundColor(fund) {
  const index = (db.investmentFunds || []).findIndex((f) => String(f.id) === String(fund.id));
  return TOBA_COLORS[(Math.max(index, 0) + 2) % TOBA_COLORS.length];
}

/* =====================================================================
 * Folha do investimento: Saldo / Aporte / Retirar / Extrato
 * ===================================================================== */
function findFund(id) {
  return (db.investmentFunds || []).find((f) => String(f.id) === String(id)) || null;
}

function getPopupFund() {
  return findFund(document.getElementById("popupFundIdInput").value);
}

// Data que ainda não chegou (ou de antes do 1º aporte) bagunça toda conta de prazo.
function isInvestDateOk(fund, date) {
  const first = fund ? firstDepositDate(fund) : null;
  if (date > toIsoDate()) {
    showPageMessage("Essa data ainda não chegou. Lança quando o dinheiro mexer de verdade.", { title: "Calma, viajante", icon: "🕰️" });
    return false;
  }
  if (first && date < first) {
    showPageMessage(`O primeiro aporte é de ${isoToBrDate(first)}. Escolha uma data daí pra frente.`, { title: "Data antes do começo", icon: "🕰️" });
    return false;
  }
  return true;
}

function userLogOn(fund, date) {
  return (fund.balanceLogs || []).find((b) => !b.isSystem && b.date === date) || null;
}

// Saldo da data: já tem um nesse dia, troca o valor. O que entrou ou saiu no dia já tá dentro dele.
function putBalance(fund, date, amount, n = 0) {
  if (!fund.balanceLogs) fund.balanceLogs = [];
  const same = userLogOn(fund, date);
  if (same) same.amount = amount;
  else fund.balanceLogs.push({ id: (Date.now() + n).toString(), date, amount });
  [...(fund.deposits || []), ...(fund.withdrawals || [])].forEach((x) => { if (x.date === date) delete x.afterLog; });
}

// Aporte/retirada novo. No mesmo dia de um saldo já lançado hoje, conta por cima dele.
function newFlow(fund, date, amount) {
  const flow = { id: Date.now().toString(), date, amount };
  if (!fund.isCofrinho && date === toIsoDate() && userLogOn(fund, date)) flow.afterLog = true;
  return flow;
}

// Saldo de como ficaria com o lançamento (sem gravar nada).
function balanceWith(fund, list, flow) {
  return getFundStats({ ...fund, [list]: [...(fund[list] || []), flow] }).balance;
}

// Quanto rendeu do ponto anterior até esse saldo, ou null se for o começo.
function gainAtBalance(fund, date, amount) {
  const prev = fundTimeline({ ...fund, balanceLogs: (fund.balanceLogs || []).filter((b) => b.date < date) }).filter((p) => p.date < date).pop();
  if (!prev) return null;
  const moved = (x) => isAfterPoint(x, prev) && x.date <= date;
  const base = prev.amount + sumAmounts((fund.deposits || []).filter(moved)) - sumAmounts((fund.withdrawals || []).filter(moved));
  return { gain: amount - base, base, days: Math.max(daysBetween(prev.date, date), 1), prev };
}

function gainText({ gain, days }) {
  return `${gain >= 0 ? "🚀 Rendeu" : "📉 Caiu"} ${formatCurrency(Math.abs(gain))} em ${days} ${days === 1 ? "dia" : "dias"}`;
}

function heroCell(label, value, cls = "", sub = "") {
  return `<div class="inv-hero-cell"><span>${label}</span><span><b class="${cls}">${value}</b>${sub ? ` <small>${sub}</small>` : ""}</span></div>`;
}

function renderPopupHero(fund) {
  const hero = document.getElementById("popupHero");
  if (!hero) return;
  if (fund.isCofrinho) {
    const c = getCofrinhoNumbers(fund);
    const irInfo = cofrinhoIrInfo(fund);
    hero.innerHTML = `
      <div class="inv-hero-top">
        <div><div class="inv-hero-label">Saldo base</div><div class="inv-hero-value">${formatCurrency(c.totalDeposited)}</div></div>
        <div class="inv-hero-side"><div class="inv-hero-label">Desde</div><b>${shortBrDate(c.start)}</b></div>
      </div>
      <div class="inv-hero-grid">
        ${heroCell("Saques", formatCurrency(c.totalWithdrawn), "text-green", `+${formatPct(c.yieldPct)}`)}
        ${heroCell("Por mês", `~${formatCurrency(c.monthlyAmount)}`, "text-blue", `${formatPct(c.monthlyPct)} a.m.`)}
      </div>
      <div class="inv-hero-tip">${irInfo.exempt ? "🛡️ Isento de IR" : `🧾 Faixa do IR: <b>${formatRate(irInfo.rate)}</b>`}${irTipText(irInfo, 0)}</div>`;
    return;
  }
  const stats = getFundStats(fund);
  const pace = getFundMonthlyPace(fund);
  const est = estimateFundIr(fund);
  const cls = stats.profit >= 0 ? "text-green" : "text-red";
  const irTxt = est.exempt ? "🛡️ Isento de IR" : est.ir + est.iof < 0.005 ? `🧾 Sem lucro, sem IR (faixa de ${formatRate(est.rate)})` : `🧾 IR hoje <b class="text-coral">-${formatCurrency(est.ir + est.iof)}</b> (${formatRate(est.rate)})`;
  const incomeTxt = stats.incomeReceived > 0 ? `💸 Já caiu na conta: <b class="text-green">${formatCurrency(stats.incomeReceived)}</b><br>` : "";
  hero.innerHTML = `
    <div class="inv-hero-top">
      <div><div class="inv-hero-label">Saldo atual</div><div class="inv-hero-value">${formatCurrency(stats.balance)}</div></div>
      <div class="inv-hero-side"><div class="inv-hero-label">Líquido hoje</div><b class="text-blue">${formatCurrency(stats.balance - est.ir - est.iof)}</b></div>
    </div>
    <div class="inv-hero-grid">
      ${heroCell("Investido", formatCurrency(stats.netInvested))}
      ${heroCell("Rendeu", signedMoney(stats.profit), cls, signedPct(stats.profitPct))}
      ${stats.isEarly
        ? heroCell("Por mês", "cedo pra dizer")
        : heroCell("Por mês", signedMoney(pace.amount), pace.amount >= 0 ? "text-green" : "text-red", `${formatPct(pace.pct)} a.m.`)
          + heroCell("Em 12 meses", signedMoney(stats.projection.profitAmount), stats.projection.profitAmount >= 0 ? "text-green" : "text-red", signedPct(stats.projection.projectedPct))}
    </div>
    <div class="inv-hero-tip">${incomeTxt}${irTxt}${irTipText(est, est.saving)}</div>`;
}

function irTipText(info, saving) {
  if (info.exempt) return ": o Leão passa fome aqui. 🦁";
  if (!info.next) return " · já tá na faixa mínima. 🦁";
  const save = saving > 0.5 ? ` (economiza ~${formatCurrency(saving)})` : "";
  return `<br>⏳ Segura mais <b>${info.next.days} dias</b> e cai pra <b>${formatRate(info.next.rate)}</b>${save}.`;
}

function openInvestActionPopup(fundId) {
  const fund = (db.investmentFunds || []).find((f) => String(f.id) === String(fundId));
  if (!fund) return;

  document.getElementById("popupFundIdInput").value = fund.id;
  const titleEl = document.getElementById("popupFundTitle");
  if (titleEl) titleEl.innerText = fund.name;

  const isCof = !!fund.isCofrinho;
  document.getElementById("invTabBal").hidden = isCof;
  document.getElementById("invTabDep").innerText = isCof ? "➕ Base" : "➕ Aporte";
  document.getElementById("invTabWd").innerText = isCof ? "🪙 Saque" : "🪙 Retirar";
  document.getElementById("invDepLabel").innerText = isCof ? "Quanto entrou na base?" : "Quanto você colocou?";
  document.getElementById("invWdLabel").innerText = isCof ? "Quanto de lucro você sacou?" : "Quanto saiu?";
  ["popupBalDate", "popupDepDate", "popupWithdrawDate"].forEach((id) => {
    const el = document.getElementById(id);
    el.value = toIsoDate();
    el.max = toIsoDate();
    if (id !== "popupDepDate") el.min = firstDepositDate(fund) || "";
  });
  ["popupBalAmount", "popupDepAmount", "popupWithdrawAmount"].forEach((id) => (document.getElementById(id).value = ""));
  document.getElementById("popupExemptCheck").checked = !!fund.irExempt;
  document.getElementById("popupIncomeRow").hidden = isCof;
  document.getElementById("popupIncomeCheck").checked = false;
  setText("popupFinishBtn", isCof ? "🏁 Quebrar o cofrinho" : "🏁 Sacar tudo e encerrar");

  renderPopupHero(fund);
  renderPopupLogs(fund);
  switchInvAction(isCof ? "wd" : "bal");
  openTobaModal("investActionPopup");
}

function switchInvAction(tab) {
  invActionTab = tab;
  document.querySelectorAll("#popupActionTabs .tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  const panels = { bal: "invPanelBal", dep: "invPanelDep", wd: "invPanelWd", log: "invPanelLog" };
  Object.entries(panels).forEach(([key, id]) => (document.getElementById(id).hidden = key !== tab));
  document.getElementById("invMainFooter").hidden = tab === "log";
  updateInvPreview();
}

function renderPopupLogs(fund) {
  const historyList = document.getElementById("popupHistoryLogsList");
  historyList.innerHTML = "";
  const allLogs = [
    ...(fund.deposits || []).map((d) => ({ type: "aporte", id: d.id, date: d.date, amount: d.amount })),
    ...(fund.isCofrinho
      ? []
      : (fund.balanceLogs || []).filter((b) => !b.isSystem).map((b) => ({ type: "saldo", id: b.id, date: b.date, amount: b.amount }))),
    ...(fund.withdrawals || []).map((w) => ({
      type: fund.isCofrinho ? "saque" : isIncomeWd(w) ? "renda" : "resgate",
      id: w.id,
      date: w.date,
      amount: w.amount,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  if (allLogs.length === 0) {
    historyList.innerHTML = tobaEmpty("📭", "Nenhum lançamento ainda", "", { compact: true });
    return;
  }
  allLogs.forEach((log) => {
    let logIcon = "🔄";
    let label = "Saldo";
    let color = "#d29922";
    let sign = "";
    if (log.type === "aporte") {
      logIcon = "➕";
      label = fund.isCofrinho ? "Base" : "Aporte";
      color = "#58a6ff";
      sign = "+";
    } else if (log.type === "saque") {
      logIcon = "🪙";
      label = "Saque";
      color = "#3fb950";
      sign = "+";
    } else if (log.type === "resgate") {
      logIcon = "🪙";
      label = "Retirada";
      color = "#ff7b72";
      sign = "-";
    } else if (log.type === "renda") {
      logIcon = "💸";
      label = "Renda";
      color = "#3fb950";
      sign = "+";
    }
    // Retirada <-> Renda num toque (pra quem lançou a renda como retirada).
    const swapBtn =
      log.type === "resgate" || log.type === "renda"
        ? `<button type="button" class="action-icon-btn" data-click="toggleInvestIncome" data-fund="${escapeHtml(fund.id)}" data-log="${escapeHtml(log.id)}" aria-label="${log.type === "renda" ? "Virar retirada" : "Virar renda"}" title="${log.type === "renda" ? "Era retirada" : "Era renda"}">${log.type === "renda" ? "🪙" : "💸"}</button>`
        : "";
    const item = document.createElement("div");
    item.className = "log-item";
    item.innerHTML = `
      <span>${logIcon} ${label} • ${isoToBrDate(log.date)}</span>
      <span class="log-item-right">
        <span style="color: ${color}">${sign}${formatCurrency(log.amount)}</span>
        ${swapBtn}
        <button type="button" class="action-icon-btn delete" data-click="deleteInvestLog" data-fund="${escapeHtml(fund.id)}" data-log="${escapeHtml(log.id)}" data-type="${log.type}" aria-label="Apagar">🗑️</button>
      </span>`;
    historyList.appendChild(item);
  });
}

// Prévia ao vivo de cada aba + o texto do botão de baixo (nada é gravado).
function updateInvPreview() {
  const fund = getPopupFund();
  if (!fund) return;
  const isCof = !!fund.isCofrinho;
  const main = (text) => setText("invMainBtn", text);

  if (invActionTab === "bal" && !isCof) {
    main("🔄 Atualizar saldo");
    const box = document.getElementById("invBalPreview");
    const stats = getFundStats(fund);
    const date = document.getElementById("popupBalDate").value || toIsoDate();
    const same = userLogOn(fund, date);
    const lines = [stats.lastLogDate
      ? `Último saldo que você lançou: ${shortBrDate(stats.lastLogDate)}.`
      : "Ainda não tem saldo lançado. Olha no banco quanto tá lá hoje. 🏦"];
    if (same) lines.push(`Esse dia já tem ${formatCurrency(same.amount)}. Salvar troca o valor.`);
    box.className = "hint-box";
    if (document.getElementById("popupBalAmount").value.trim()) {
      const amount = getMoney("popupBalAmount");
      const step = gainAtBalance(fund, date, amount);
      if (step) {
        box.className = `hint-box ${step.gain >= 0 ? "is-green" : "is-red"}`;
        const pct = step.base > 0 && amount > 0 ? (Math.pow(amount / step.base, MONTH_DAYS / step.days) - 1) * 100 : 0;
        lines.unshift(`<b>${gainText(step)}</b>${step.days >= MIN_RATE_DAYS ? `<br>Dá ${signedMoney((step.gain / step.days) * MONTH_DAYS)} por mês (${formatPct(pct)}).` : ""}`);
      }
    }
    box.innerHTML = lines.join("<br>");
    return;
  }

  if (invActionTab === "dep") {
    main(isCof ? "➕ Pôr na base" : "➕ Lançar aporte");
    const box = document.getElementById("invDepPreview");
    const amount = getMoney("popupDepAmount");
    const date = document.getElementById("popupDepDate").value || toIsoDate();
    const now = fundBalance(fund);
    const next = isCof ? now + amount : balanceWith(fund, "deposits", newFlow(fund, date, amount));
    const label = isCof ? "Saldo base" : "Saldo";
    let html = `${label}: <b>${formatCurrency(now)}</b>${amount > 0 ? ` → <b>${formatCurrency(next)}</b>` : ""}`;
    if (!isCof && amount > 0 && next < now + amount - 0.005) html += `<br>O saldo de ${shortBrDate(getFundStats(fund).lastLogDate)} já contava com esse dinheiro, então ele não soma de novo.`;
    if (!isCof && !fund.irExempt) html += `<br>🧾 Aporte novo começa o prazo do IR do zero.`;
    box.innerHTML = html;
    return;
  }

  if (invActionTab === "wd") {
    const box = document.getElementById("invWdPreview");
    const amount = getMoney("popupWithdrawAmount");
    if (isCof) {
      main("💸 Lançar saque");
      const now = sumAmounts(fund.withdrawals);
      const irInfo = cofrinhoIrInfo(fund);
      box.className = "hint-box is-green";
      box.innerHTML = `Lucro sacado: <b>${formatCurrency(now)}</b>${amount > 0 ? ` → <b>${formatCurrency(now + amount)}</b>` : ""}${!irInfo.exempt ? `<br>🧾 Faixa do IR agora: ${formatRate(irInfo.rate)}. O banco já desconta no saque.` : ""}`;
      return;
    }
    const stats = getFundStats(fund);
    if (document.getElementById("popupIncomeCheck").checked) {
      main("💸 Lançar renda");
      box.className = "hint-box is-green";
      box.innerHTML = `💸 Renda que já caiu: <b>${formatCurrency(stats.incomeReceived)}</b>${amount > 0 ? ` → <b>${formatCurrency(stats.incomeReceived + amount)}</b>` : ""}<br>O que você pôs continua em <b>${formatCurrency(stats.netInvested)}</b>. O banco já tirou o IR desse pagamento.`;
      return;
    }
    main("🪙 Lançar retirada");
    const date = document.getElementById("popupWithdrawDate").value || toIsoDate();
    const next = balanceWith(fund, "withdrawals", newFlow(fund, date, amount));
    box.className = `hint-box ${amount > stats.balance + 0.005 ? "is-red" : ""}`;
    box.innerHTML = amount > stats.balance + 0.005
      ? `⚠️ É mais que o saldo (${formatCurrency(stats.balance)}). Rendeu desde o último? Atualize o saldo primeiro.`
      : `Saldo: <b>${formatCurrency(stats.balance)}</b>${amount > 0 ? ` → <b>${formatCurrency(next)}</b>` : ""}`;
  }
}

function submitInvAction() {
  if (invActionTab === "bal") return submitPopupBalance();
  if (invActionTab === "dep") return submitPopupDeposit();
  return submitPopupWithdraw();
}

function toggleFundExempt(el) {
  const fund = getPopupFund();
  if (!fund) return;
  bankCommit(() => { fund.irExempt = !!el.checked; });
  const saved = getPopupFund();
  el.checked = !!saved.irExempt;
  renderPopupHero(saved);
  updateInvPreview();
}

function openEditFundNameModalFromPopup() {
  const fund = getPopupFund();
  if (!fund) return;
  closeTobaModal("investActionPopup");
  openEditFundNameModal(fund.id, fund.name);
}

// Grava, fecha a folha e acende a linha do fundo. Não gravou = a folha fica com o que foi digitado.
function saveFundAction(fund, change, text) {
  freshFundIds = [String(fund.id)];
  if (!bankCommit(change)) return;
  closeTobaModal("investActionPopup");
  tobaSaved(typeof text === "function" ? text() : text);
}

function submitPopupBalance() {
  const fund = getPopupFund();
  if (!fund) return;
  const date = document.getElementById("popupBalDate").value || toIsoDate();
  // Campo vazio não é "saldo zero": sem essa trava, tocar no botão com o
  // campo em branco zerava o saldo do investimento.
  if (!document.getElementById("popupBalAmount").value.trim()) {
    showPageMessage("Informe o saldo atual do investimento.", { title: "Faltou o saldo", icon: "✍️" });
    return;
  }
  if (!isInvestDateOk(fund, date)) return;
  const amount = getMoney("popupBalAmount");
  const before = portfolioTotal();
  const step = gainAtBalance(fund, date, amount);
  saveFundAction(fund, () => putBalance(fund, date, amount), () => balanceSavedText(before, step ? step.gain : 0));
}

function submitPopupDeposit() {
  const fund = getPopupFund();
  if (!fund) return;
  const date = document.getElementById("popupDepDate").value || toIsoDate();
  const amount = getMoney("popupDepAmount");
  if (amount <= 0) {
    showPageMessage("Informe o valor do aporte.", { title: "Faltou o valor", icon: "✍️" });
    return;
  }
  // Aporte pode ser mais antigo que o primeiro (lançou fora de ordem); só não pode ser do futuro.
  if (!isInvestDateOk(null, date)) return;
  const before = portfolioTotal();
  saveFundAction(fund, () => (fund.deposits = fund.deposits || []).push(newFlow(fund, date, amount)), () => {
    const mark = crossedMark(before, portfolioTotal());
    return mark ? `🎉 Passou dos ${formatCurrency(mark).replace(",00", "")}!` : `Salvo ✓ Mais ${formatCurrency(amount)} trabalhando`;
  });
}

async function submitPopupWithdraw() {
  const fund = getPopupFund();
  if (!fund) return;
  const date = document.getElementById("popupWithdrawDate").value || toIsoDate();
  const amount = getMoney("popupWithdrawAmount");
  if (amount <= 0) {
    showPageMessage("Informe o valor da retirada.", { title: "Faltou o valor", icon: "✍️" });
    return;
  }
  if (!isInvestDateOk(fund, date)) return;
  const isIncome = !fund.isCofrinho && document.getElementById("popupIncomeCheck").checked;
  if (!fund.isCofrinho && !isIncome && amount > getFundStats(fund).balance + 0.005) {
    const go = await showPageMessage("Saiu mais do que o Toba acha que tem lá. Se rendeu desde o último saldo, atualize ele primeiro.", {
      title: "Mais que o saldo", icon: "🤨", confirm: true, confirmLabel: "Lançar assim mesmo",
    });
    if (!go) return;
  }
  const flow = newFlow(fund, date, amount);
  if (isIncome) flow.isIncome = true;
  const text = fund.isCofrinho || isIncome ? `💸 ${formatCurrency(amount)} no bolso` : "Salvo ✓ Retirada lançada";
  saveFundAction(fund, () => (fund.withdrawals = fund.withdrawals || []).push(flow), text);
}

// 📜 Extrato: vira uma retirada em 💸 renda (e volta). Só muda o tipo.
function toggleInvestIncome(fundId, logId) {
  const fund = (db.investmentFunds || []).find((f) => String(f.id) === String(fundId));
  const wd = fund && (fund.withdrawals || []).find((w) => String(w.id) === String(logId));
  if (!wd || fund.isCofrinho) return;
  const toIncome = !wd.isIncome;
  const ok = bankCommit(() => {
    if (toIncome) wd.isIncome = true;
    else delete wd.isIncome;
  });
  openInvestActionPopup(fundId);
  switchInvAction("log");
  if (ok) tobaSaved(toIncome ? "💸 Virou renda: o Investido não cai mais" : "🪙 Voltou a ser retirada");
}

async function deleteInvestLogFromPopup(fundId, logId, type) {
  const fund = db.investmentFunds.find((f) => String(f.id) === String(fundId));
  if (!fund) return;
  if (type === "aporte" && fund.deposits.length === 1) {
    showPageMessage("É o único aporte daqui: sem ele não sobra investimento. Quer sumir com tudo? Use 🗑️ Excluir, logo embaixo.", { title: "Esse segura a casa", icon: "🏠" });
    return;
  }
  const confirmed = await showPageMessage("Esse lançamento sai do histórico e das contas.", {
    title: "Apagar lançamento?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!confirmed) return;
  const list = type === "aporte" ? "deposits" : type === "saldo" ? "balanceLogs" : "withdrawals";
  bankCommit(() => { fund[list] = fund[list].filter((x) => String(x.id) !== String(logId)); });
  openInvestActionPopup(fundId);
  switchInvAction("log");
}

function openTotalFinishFundModalFromPopup() {
  const fundId = document.getElementById("popupFundIdInput").value;
  closeTobaModal("investActionPopup");
  openFinishFundModal(fundId);
}

async function deleteFundFromPopup() {
  const fundId = document.getElementById("popupFundIdInput").value;
  if (await deleteFund(fundId)) closeTobaModal("investActionPopup");
}

function openNewFundModal(isCofrinho = false) {
  document.getElementById("fundIsCofrinhoValue").value = isCofrinho ? "true" : "false";
  document.getElementById("newFundModalTitle").innerText = isCofrinho ? "🐷 Novo cofrinho" : "📈 Novo investimento";
  setText("fundNameLabel", isCofrinho ? "Nome do cofrinho" : "Nome do investimento");
  setText("fundAmountLabel", isCofrinho ? "Quanto fica guardado lá?" : "Quanto você colocou?");
  setText("fundSaveBtn", isCofrinho ? "Criar cofrinho" : "Criar investimento");
  document.getElementById("fundNameInput").placeholder = isCofrinho ? "Ex: Caixinha do Cloba" : "Ex: CDB do Cloba";
  document.getElementById("fundInitialDateInput").max = toIsoDate();
  document.getElementById("fundNameInput").value = "";
  document.getElementById("fundInitialAmountInput").value = "";
  document.getElementById("fundInitialDateInput").value = toIsoDate();
  setNewFundExempt("false");
  openTobaModal("newFundModal");
  setTimeout(() => document.getElementById("fundNameInput").focus(), 100);
}

function setNewFundExempt(value) {
  document.getElementById("fundExemptValue").value = value === "true" ? "true" : "false";
  setActiveIn("#fundExemptGroup [data-exempt]", "data-exempt", value === "true" ? "true" : "false");
}

function openEditFundNameModal(fundId, currentName) {
  document.getElementById("editFundNameId").value = fundId;
  document.getElementById("editFundNameInput").value = currentName;
  openTobaModal("editFundNameModal");
  setTimeout(() => document.getElementById("editFundNameInput").focus(), 100);
}

function saveFundName() {
  const fundId = document.getElementById("editFundNameId").value;
  const newName = document.getElementById("editFundNameInput").value.trim();
  const fund = db.investmentFunds.find((f) => String(f.id) === String(fundId));
  if (fund && newName) {
    if (!bankCommit(() => { fund.name = newName; })) return;
    closeTobaModal("editFundNameModal");
    openInvestActionPopup(fundId);
  }
}

/* ---------- Resgatar / finalizar, com prévia do IR ---------- */
function getFinishFund() {
  const fundId = document.getElementById("finishFundIdInput").value;
  return (db.investmentFunds || []).find((f) => String(f.id) === String(fundId)) || null;
}

function calcFinishIrPreview(fund) {
  if (!fund || fund.isCofrinho) return null;
  const stats = getFundStats(fund);
  const gross = getMoney("finishGrossAmount");
  const date = document.getElementById("finishDateInput").value || toIsoDate();
  return estimateFundIr(fund, { at: date, profit: gross - stats.netInvested });
}

function openFinishFundModal(fundId) {
  const fund = findFund(fundId);
  if (!fund) return;
  document.getElementById("finishFundIdInput").value = fund.id;
  setText("finishTitle", fund.isCofrinho ? "🏁 Quebrar o cofrinho" : "🏁 Sacar tudo");
  setText("finishName", fund.name);
  setText("finishGrossLabel", fund.isCofrinho ? "Quanto saiu da base?" : "Quanto deu, antes do IR?");
  const date = document.getElementById("finishDateInput");
  date.value = toIsoDate();
  date.max = toIsoDate();
  date.min = firstDepositDate(fund) || "";
  document.getElementById("finishGrossAmount").value = formatMoneyInput(fundBalance(fund));
  finishIrTouched = false;
  document.getElementById("finishIrAmount").value = "";
  updateFinishNetPreview();
  openTobaModal("finishFundModal");
}

function onFinishIrInput() {
  finishIrTouched = true;
  updateFinishNetPreview();
}

function useFinishIrPreview() {
  const est = calcFinishIrPreview(getFinishFund());
  if (!est) return;
  finishIrTouched = false;
  document.getElementById("finishIrAmount").value = formatMoneyInput(est.ir + est.iof);
  updateFinishNetPreview();
}

function updateFinishNetPreview() {
  const fund = getFinishFund();
  const est = calcFinishIrPreview(fund);
  const hint = document.getElementById("finishIrHint");
  if (est && !finishIrTouched) {
    document.getElementById("finishIrAmount").value = formatMoneyInput(est.ir + est.iof);
  }
  if (hint) {
    if (!est) {
      hint.hidden = true;
    } else {
      hint.hidden = false;
      if (est.exempt) hint.innerHTML = "🛡️ Investimento isento: IR zero.";
      else if (est.profit <= 0) hint.innerHTML = "🧾 Sem lucro, sem IR. 🤷";
      else {
        const iofTxt = est.iof > 0.005 ? ` + IOF ${formatCurrency(est.iof)}` : "";
        hint.innerHTML = `🧾 Prévia pela tabela: <b>${formatRate(est.rate)}</b> (${est.days} dias) sobre ${formatCurrency(est.profit)} de lucro = <b>${formatCurrency(est.ir)}</b>${iofTxt}.${finishIrTouched ? " <u>Toque pra usar a prévia.</u>" : " Confere com o extrato do banco!"}`;
      }
    }
  }
  const gross = getMoney("finishGrossAmount");
  const ir = getMoney("finishIrAmount");
  const n = fund ? getFinishedNumbers(finishedDraft(fund, gross, ir)) : null;
  document.getElementById("finishNetPreview").innerHTML = `Cai na conta: <b>${formatCurrency(Math.max(gross - ir, 0))}</b>${n && gross > 0 ? `<br>${n.profit >= 0 ? "Lucro" : "Prejuízo"} de verdade: <b>${formatCurrency(Math.abs(n.profit))}</b> em ${n.days} ${n.days === 1 ? "dia" : "dias"}` : ""}`;
}

// O fundo de como ele fica encerrado (a mesma conta da lista de resgatados).
function finishedDraft(fund, gross, ir) {
  const date = document.getElementById("finishDateInput").value || toIsoDate();
  return {
    ...fund, isFinished: true, closeAmount: gross, closeDate: date, irAmount: ir,
    balanceLogs: [...(fund.balanceLogs || []), { id: Date.now().toString(), date, amount: gross, isSystem: true }],
  };
}

function confirmFinishFund() {
  const fund = getFinishFund();
  if (!fund) return;
  const gross = getMoney("finishGrossAmount");
  const ir = getMoney("finishIrAmount");
  // Em branco não é "saiu zero": encerrava o investimento com prejuízo total.
  if (!document.getElementById("finishGrossAmount").value.trim()) {
    showPageMessage("Informe quanto deu o resgate.", { title: "Faltou o valor", icon: "✍️" });
    return;
  }
  if (ir > gross) {
    showPageMessage("O IR ficou maior que o resgate. Confere os dois valores.", { title: "Leão exagerado", icon: "🦁" });
    return;
  }
  const done = finishedDraft(fund, gross, ir);
  if (!isInvestDateOk(fund, done.closeDate)) return;
  if (!bankCommit(() => Object.assign(fund, done))) return;
  closeTobaModal("finishFundModal");
  const { profit } = getFinishedNumbers(done);
  tobaSaved(profit >= 0 ? `🏁 Encerrado com ${formatCurrency(profit)} de lucro` : `🏁 Encerrado, faltaram ${formatCurrency(-profit)}`);
}

async function reactivateFundFromPopup() {
  const fund = findFund(document.getElementById("popupFinishedIdInput").value);
  if (!fund) return;
  const go = await showPageMessage("Ele volta pra carteira com o último saldo que você lançou, e o lucro sai dos resgatados.", {
    title: "Reativar?", icon: "🔄", confirm: true, confirmLabel: "Reativar",
  });
  if (!go || !bankCommit(() => { fund.isFinished = false; })) return;
  closeTobaModal("finishedActionPopup");
}

// Devolve true se apagou (o popup só fecha depois da confirmação).
async function deleteFund(fundId) {
  const confirmed = await showPageMessage("O investimento e todo o histórico dele somem. Sem volta!", {
    title: "Apagar investimento?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!confirmed) return false;
  return bankCommit(() => { db.investmentFunds = db.investmentFunds.filter((f) => String(f.id) !== String(fundId)); });
}

/* =====================================================================
 * Gráficos
 * ===================================================================== */
// Chart.js vem da internet: na primeira abertura sem sinal ele não existe.
function isChartAvailable() {
  if (typeof Chart !== "undefined") return true;
  showPageMessage("Os gráficos precisam de internet na primeira vez. Conecta e tenta de novo!", { title: "Sem sinal", icon: "📡" });
  return false;
}

function openPatrimonyChart() {
  if (!isChartAvailable()) return;
  chartVisibleAssets.clear();
  switchView("patrimonyChart");
  switchChartTab("past");
}

// "📅 Mês a mês": abre direto na aba Por mês (a lista funciona até sem internet).
function openMonthlyChart() {
  chartVisibleAssets.clear();
  switchView("patrimonyChart");
  switchChartTab("monthly");
}

/* ⏪ Evolução: saldo de verdade no fim de cada mês (pelos saldos lançados). */
function renderPatrimonyChart(period) {
  if (typeof Chart === "undefined") return;
  const ctx = document.getElementById("patrimonyChartCanvas").getContext("2d");
  const activeFunds = (db.investmentFunds || []).filter((f) => !f.isFinished);
  const today = toIsoDate();
  const now = new Date();

  const starts = activeFunds.map(firstDepositDate).filter(Boolean).sort();
  const monthsSinceFirst = starts.length
    ? (now.getFullYear() - parseIsoLocal(starts[0]).getFullYear()) * 12 + now.getMonth() - parseIsoLocal(starts[0]).getMonth() + 1
    : 3;
  let countPoints = period === "6m" ? 6 : period === "1y" ? 12 : period === "all" ? Math.min(Math.max(monthsSinceFirst, 2), 60) : 3;

  // Datas do eixo: fim dos meses anteriores + hoje.
  const dates = [];
  for (let i = countPoints - 1; i >= 1; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    dates.push(endOfMonthIso(d.getFullYear(), d.getMonth()));
  }
  dates.push(today);
  // 3 meses: um ponto por semana (3 pontos só não contam história nenhuma).
  const isWeekly = !chartAlignMode && period === "3m";
  if (isWeekly) dates.splice(0, dates.length, ...Array.from({ length: 14 }, (_, i) => tobaAddDays(today, (i - 13) * 7)));

  const labels = chartAlignMode
    ? Array.from({ length: countPoints }, (_, i) => (i === 0 ? "Início" : `Mês ${i}`))
    : dates.map((d, i) => (i === dates.length - 1 ? "Hoje" : isWeekly ? shortBrDate(d).slice(0, 5) : monthLabel(d)));

  const datasets = [];
  const assetListEl = document.getElementById("assetColorList");
  assetListEl.innerHTML = "";

  activeFunds.forEach((fund) => {
    const color = chartFundColor(fund);
    const isCofrinho = fund.isCofrinho;
    const isDisabledInMode = isCofrinho && chartMode === "brl";

    const li = document.createElement("li");
    if (isDisabledInMode) li.className = "is-disabled";
    li.innerHTML = `
      <label>
        <input type="checkbox" ${!chartVisibleAssets.has(String(fund.id)) && !isDisabledInMode ? "checked" : ""} ${isDisabledInMode ? "disabled" : ""} data-change="toggleChartAsset" data-id="${escapeHtml(fund.id)}">
        <span class="asset-dot" style="background-color: ${color}"></span>
        <span>${isCofrinho ? "🐷 " : "📈 "}${escapeHtml(fund.name)} ${isDisabledInMode ? "(só em %)" : ""}</span>
      </label>`;
    assetListEl.appendChild(li);

    if (chartVisibleAssets.has(String(fund.id)) || isDisabledInMode) return;

    const tl = fundTimeline(fund);
    if (!tl.length) return;
    // Alinhar: cada um a partir do próprio começo, de mês em mês.
    const sampleDates = chartAlignMode
      ? Array.from({ length: countPoints }, (_, i) => addMonthsIso(tl[0].date, i)).map((d) => (d > today ? null : d))
      : dates;

    const raw = sampleDates.map((d) => {
      if (!d) return null;
      const v = fundValueAt(fund, d, tl);
      if (!v) return null;
      if (chartMode === "pct") return v.invested > 0 ? (v.gain / v.invested) * 100 : 0;
      return v.value;
    });
    if (chartAlignMode) {
      // O último ponto alinhado é sempre "hoje" (se o mês ainda não fechou).
      const lastIdx = raw.findIndex((v) => v === null);
      if (lastIdx > 0 && lastIdx < countPoints) {
        const v = fundValueAt(fund, today, tl);
        if (v) raw[lastIdx] = chartMode === "pct" ? (v.invested > 0 ? (v.gain / v.invested) * 100 : 0) : v.value;
      }
      if (chartMode === "brl") {
        const base = raw[0] || 0;
        for (let i = 0; i < raw.length; i++) if (raw[i] !== null) raw[i] -= base;
      }
    }

    datasets.push({
      label: fund.name,
      data: raw.map((v) => (v === null ? null : Number(v.toFixed(2)))),
      borderColor: color,
      backgroundColor: color,
      borderWidth: 2.5,
      tension: 0.3,
      cubicInterpolationMode: "monotone",
      pointRadius: (c) => (c.dataIndex === c.dataset.data.length - 1 || (countPoints <= 6 && !isWeekly) ? 3 : 0),
      pointHoverRadius: 5,
      spanGaps: false,
    });
  });

  const note = document.getElementById("pastChartNote");
  if (note) {
    note.innerText = chartAlignMode
      ? (chartMode === "brl" ? "🏁 Todo mundo largando junto: quanto cada um ganhou desde o próprio começo." : "🏁 Todo mundo largando junto: % que cada um rendeu desde o próprio começo.")
      : "Os pontos vêm dos saldos que você lançou. Entre um lançamento e outro o Toba divide o rendimento por dia.";
  }

  if (patrimonyChartInstance) patrimonyChartInstance.destroy();
  patrimonyChartInstance = null;
  const pastCard = document.getElementById("patrimonyChartCanvas").parentElement;
  pastCard.hidden = !activeFunds.length;
  if (!activeFunds.length) {
    assetListEl.innerHTML = tobaEmpty("🌱", "Nada rendendo ainda", "Crie um investimento e o gráfico aparece aqui.", { compact: true });
    return;
  }
  const isPct = chartMode === "pct";
  patrimonyChartInstance = new Chart(ctx, {
    type: "line",
    data: { labels, datasets },
    options: baseChartOptions({
      yFormat: (v, step) => (isPct ? `${Number(v).toLocaleString("pt-BR")}%` : compactMoney(v, step)),
      tooltipLabel: (c) => ` ${c.dataset.label}: ${isPct ? formatPct(c.parsed.y) : formatCurrency(c.parsed.y)}`,
    }),
  });
}

/* 📅 Por mês: barras do rendimento de cada mês + lista com o detalhe. */
function renderMonthlyView() {
  const monthlyData = calcMonthlyYields();
  const now = new Date();
  const currentKey = getCurrentMonthKey();
  const allKeys = Object.keys(monthlyData).filter((k) => k <= currentKey).sort();

  let keys = allKeys;
  if (currentMonthlyPeriod !== "all") {
    const n = currentMonthlyPeriod === "6m" ? 6 : 12;
    keys = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    // Começa no 1º mês que tem rendimento (sem um monte de barra vazia antes).
    const firstWithData = keys.findIndex((k) => monthlyData[k]);
    keys = firstWithData >= 0 ? keys.slice(firstWithData) : [];
  }

  const totalOf = (k) => (monthlyData[k] ? monthlyData[k].investYield + monthlyData[k].cofrinhoYield : 0);
  const closedKeys = keys.filter((k) => k < currentKey && monthlyData[k]);
  const avg = closedKeys.length ? closedKeys.reduce((a, k) => a + totalOf(k), 0) / closedKeys.length : 0;
  const best = keys.reduce((b, k) => (totalOf(k) > (b ? totalOf(b) : -Infinity) ? k : b), null);
  const label = (k) => {
    const [y, m] = k.split("-");
    return `${SHORT_MONTHS[Number(m) - 1]}/${y.slice(-2)}`;
  };

  document.getElementById("monthlyStatsBox").innerHTML = `
    <div class="toba-stat"><span class="toba-stat-label">Este mês</span><span class="toba-stat-value ${totalOf(currentKey) >= 0 ? "text-green" : "text-red"}">${signedMoney(totalOf(currentKey))}</span><span class="toba-stat-sub">por enquanto</span></div>
    <div class="toba-stat"><span class="toba-stat-label">Média/mês</span><span class="toba-stat-value text-blue">${signedMoney(avg)}</span><span class="toba-stat-sub">${closedKeys.length === 1 ? "de 1 mês" : `de ${closedKeys.length} meses`}</span></div>
    <div class="toba-stat"><span class="toba-stat-label">Melhor mês</span><span class="toba-stat-value text-gold">${best ? signedMoney(totalOf(best)) : "--"}</span><span class="toba-stat-sub">${best ? label(best) : ""}</span></div>`;

  const chartCard = document.getElementById("monthlyChartCanvas").parentElement;
  chartCard.hidden = typeof Chart === "undefined" || !keys.length;
  if (!chartCard.hidden) {
    const ctx = document.getElementById("monthlyChartCanvas").getContext("2d");
    if (monthlyChartInstance) monthlyChartInstance.destroy();
    const hasCof = keys.some((k) => monthlyData[k] && monthlyData[k].cofrinhoYield);
    const datasets = [{
      label: "📈 Longo prazo",
      data: keys.map((k) => Number(((monthlyData[k] && monthlyData[k].investYield) || 0).toFixed(2))),
      backgroundColor: keys.map((k) => (k === currentKey ? hexAlpha("#3fb950", 0.45) : "#3fb950")),
      borderRadius: 6,
      borderSkipped: false,
      maxBarThickness: 34,
    }];
    if (hasCof) {
      datasets.push({
        label: "🐷 Cofrinhos",
        data: keys.map((k) => Number(((monthlyData[k] && monthlyData[k].cofrinhoYield) || 0).toFixed(2))),
        backgroundColor: keys.map((k) => (k === currentKey ? hexAlpha("#ff7b72", 0.45) : "#ff7b72")),
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 34,
      });
    }
    if (closedKeys.length >= 2) {
      datasets.push({
        type: "line",
        label: "Média",
        data: keys.map(() => Number(avg.toFixed(2))),
        borderColor: "#58a6ff",
        borderDash: [5, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
        stack: "media",
      });
    }
    monthlyChartInstance = new Chart(ctx, {
      type: "bar",
      data: { labels: keys.map((k) => (k === currentKey ? "Agora" : label(k))), datasets },
      options: baseChartOptions({
        stacked: true,
        legend: hasCof,
        yFormat: compactMoney,
        tooltipLabel: (c) => ` ${c.dataset.label}: ${formatCurrency(c.parsed.y)}`,
      }),
    });
  }

  // Lista mês a mês (mais recente primeiro), cada mês abre o detalhe por ativo.
  const content = document.getElementById("investmentsHistoryContent");
  const listKeys = keys.filter((k) => monthlyData[k]).reverse();
  if (!listKeys.length) {
    content.innerHTML = tobaEmpty("📭", "Nenhum rendimento ainda", "Atualize o saldo de um investimento e o mês aparece aqui.");
    return;
  }
  content.innerHTML = listKeys
    .map((mKey) => {
      const [y, m] = mKey.split("-");
      const data = monthlyData[mKey];
      const total = data.investYield + data.cofrinhoYield;
      const base = data.investBase + data.cofrinhoBase;
      const pct = base > 0 ? (total / base) * 100 : 0;
      const perFund = {};
      data.details.forEach((d) => {
        if (!perFund[d.fundId]) perFund[d.fundId] = { name: d.name, amount: 0 };
        perFund[d.fundId].amount += d.yieldAmount;
      });
      const rows = Object.values(perFund)
        .sort((a, b) => b.amount - a.amount)
        .map((f) => `<div class="kv-row"><span>${escapeHtml(f.name)}</span><span class="${f.amount >= 0 ? "text-green" : "text-red"}">${signedMoney(f.amount)}</span></div>`)
        .join("");
      return `
        <details class="inv-month">
          <summary>
            <span class="inv-month-name">${formatMonthYearLabel(y, parseInt(m, 10) - 1)}${mKey === currentKey ? ' <span class="inv-tag">em andamento</span>' : ""}</span>
            <span class="inv-month-val"><b class="${total >= 0 ? "text-green" : "text-red"}">${signedMoney(total)}</b>${base > 0 ? `<small>${signedPct(pct)}</small>` : ""}</span>
          </summary>
          <div class="kv-list">
            ${data.investBase > 0 ? `<div class="kv-row is-sub"><span>📈 Longo prazo</span><span>${signedMoney(data.investYield)}</span></div>` : ""}
            ${data.cofrinhoBase > 0 ? `<div class="kv-row is-sub"><span>🐷 Cofrinhos</span><span>${signedMoney(data.cofrinhoYield)}</span></div>` : ""}
            ${rows}
          </div>
        </details>`;
    })
    .join("");
}

/* 🏆 Ranking: % ao mês de cada ativo, bruto e depois do IR da faixa de hoje. */
function getRankRows() {
  return (db.investmentFunds || [])
    .filter((f) => !f.isFinished)
    .map((fund) => {
      const pace = getFundMonthlyPace(fund);
      const irRate = fund.isCofrinho ? cofrinhoIrInfo(fund).rate : estimateFundIr(fund).rate;
      return {
        fund,
        gross: pace.pct,
        net: pace.pct > 0 ? pace.pct * (1 - irRate / 100) : pace.pct,
        amount: pace.amount,
        irRate,
        isEarly: !fund.isCofrinho && getFundStats(fund).isEarly,
      };
    })
    .sort((a, b) => a.isEarly - b.isEarly || b.net - a.net);
}

function renderRankList() {
  const rows = getRankRows();
  const list = document.getElementById("rankList");
  if (!rows.length) {
    list.innerHTML = tobaEmpty("🏆", "Ninguém na pista ainda", "Crie um investimento e volta aqui pro pódio.");
    return;
  }
  const medals = ["🥇", "🥈", "🥉"];
  const top = Math.max(...rows.map((r) => r.gross), 0.0001);
  const width = (v) => `${Math.max((v / top) * 100, 0).toFixed(1)}%`;
  list.innerHTML = rows
    .map((r, i) => {
      const taxTxt = r.irRate ? `${formatPct(r.gross)} sem o IR` : "isento de IR";
      const side = r.isEarly ? `<b class="is-early">cedo pra dizer</b>` : `<b class="${r.net >= 0 ? "text-green" : "text-red"}">${formatPct(r.net)}</b>`;
      const meta = r.isEarly
        ? `Precisa de uns ${MIN_RATE_DAYS} dias entre o aporte e o saldo`
        : r.gross < 0 ? `perdendo ${formatCurrency(Math.abs(r.amount))} por mês` : `${signedMoney(r.amount)} por mês, ${taxTxt}`;
      return `
      <div class="inv-rank-row" style="--cc: ${investFundColor(r.fund)}; --i: ${i}">
        <span class="inv-rank-pos">${r.isEarly ? "🌱" : medals[i] || `${i + 1}º`}</span>
        <span class="inv-rank-name">${escapeHtml(r.fund.name)}</span>
        ${side}
        <span class="inv-rank-bar" aria-hidden="true"><i style="width: ${width(r.gross)}"></i><i class="is-net" style="width: ${width(r.net)}"></i></span>
        <span class="inv-rank-meta">${meta}</span>
      </div>`;
    })
    .join("");
}

/* 🔮 Futuro: juros compostos + aporte mensal opcional, com IR estimado. */
function renderProjectionChart(period) {
  const activeFunds = (db.investmentFunds || []).filter((f) => !f.isFinished);

  let totalCurrentBal = 0;
  let weightedDailyRateSum = 0;
  let exemptBal = 0;
  let taxedProfit = 0; // lucro que já tá lá dentro também paga IR na saída
  activeFunds.forEach((fund) => {
    let latestBal;
    let dailyRate = 0;
    if (fund.isCofrinho) {
      const c = getCofrinhoNumbers(fund);
      latestBal = c.totalDeposited; // o que foi sacado já não tá lá
      dailyRate = c.totalDeposited > 0 && latestBal > 0 ? c.dailyRate : 0;
    } else {
      const stats = getFundStats(fund);
      latestBal = stats.balance;
      dailyRate = stats.steadyRate;
      if (!fund.irExempt) taxedProfit += Math.max(stats.profit - stats.incomeReceived, 0);
    }
    totalCurrentBal += latestBal;
    weightedDailyRateSum += dailyRate * latestBal;
    if (fund.irExempt) exemptBal += latestBal;
  });
  const globalDailyRate = totalCurrentBal > 0 ? weightedDailyRateSum / totalCurrentBal : 0;
  const monthlyRate = Math.pow(1 + globalDailyRate, MONTH_DAYS) - 1;

  const months = period === "5y" ? 60 : period === "1y" ? 12 : 6;
  const labels = [];
  const dataPoints = [];
  const investedPoints = [];
  const currentDate = new Date();
  let value = totalCurrentBal;
  for (let i = 0; i <= months; i++) {
    const futureDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + i, 1);
    labels.push(i === 0 ? "Hoje" : `${SHORT_MONTHS[futureDate.getMonth()]}/${String(futureDate.getFullYear()).slice(-2)}`);
    dataPoints.push(Number(value.toFixed(2)));
    investedPoints.push(Number((totalCurrentBal + projMonthlyAdd * i).toFixed(2)));
    value = value * (1 + monthlyRate) + projMonthlyAdd;
  }

  if (typeof Chart !== "undefined") {
    const ctx = document.getElementById("projectionChartCanvas").getContext("2d");
    if (projectionChartInstance) projectionChartInstance.destroy();
    const gradient = ctx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, "rgba(63, 185, 80, 0.35)");
    gradient.addColorStop(1, "rgba(63, 185, 80, 0)");
    projectionChartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          { label: "Patrimônio", data: dataPoints, borderColor: "#3fb950", backgroundColor: gradient, borderWidth: 3, fill: true, pointRadius: 0, pointHoverRadius: 5, tension: 0.35 },
          { label: "O que você colocou", data: investedPoints, borderColor: "#8b949e", borderDash: [5, 4], borderWidth: 1.5, fill: false, pointRadius: 0, tension: 0 },
        ],
      },
      options: baseChartOptions({
        legend: true,
        yFormat: compactMoney,
        tooltipLabel: (c) => ` ${c.dataset.label}: ${formatCurrency(c.parsed.y)}`,
      }),
    });
  }

  const finalVal = dataPoints[dataPoints.length - 1];
  const putIn = projMonthlyAdd * months;
  const interest = finalVal - totalCurrentBal - putIn;
  const irRate = irRateForDays(Math.round(months * MONTH_DAYS));
  const taxedShare = totalCurrentBal > 0 ? 1 - exemptBal / totalCurrentBal : 1;
  const irEst = (Math.max(interest, 0) * taxedShare + taxedProfit) * (irRate / 100);
  const yearsStr = months >= 12 ? `${months / 12} ${months === 12 ? "ano" : "anos"}` : `${months} meses`;

  document.getElementById("projectionSummaryBox").innerHTML = `
    <div class="card-title">Daqui a ${yearsStr}</div>
    <div class="inv-future-value">${formatCurrency(finalVal)}</div>
    <div class="kv-row"><span>Hoje</span><span>${formatCurrency(totalCurrentBal)}</span></div>
    ${putIn > 0 ? `<div class="kv-row"><span>💸 Você coloca</span><span class="text-blue">+${formatCurrency(putIn)}</span></div>` : ""}
    <div class="kv-row"><span>🚀 Juros trabalhando</span><span class="text-green">${signedMoney(interest)}</span></div>
    <div class="kv-row"><span>🧾 IR estimado (${formatRate(irRate)})</span><span class="text-coral">-${formatCurrency(irEst)}</span></div>
    <div class="kv-row is-total"><span>Líquido no bolso</span><span class="text-green">${formatCurrency(finalVal - irEst)}</span></div>
    <div class="kv-row"><span>Taxa usada</span><span>${formatPct(monthlyRate * 100)} a.m.</span></div>`;
}

/* NAVEGAÇÃO ENTRE AS TELAS DO MÓDULO */
function switchView(viewName) {
  document.querySelectorAll(".app-view").forEach((view) => view.classList.remove("active"));
  const viewMap = { investments: "viewInvestments", patrimonyChart: "viewPatrimonyChart" };
  document.getElementById(viewMap[viewName])?.classList.add("active");
  window.scrollTo(0, 0);

  if (viewName === "investments") {
    tobaSetHeader({ page: "📈 Investimentos" });
    renderInvestmentsScreen();
  } else if (viewName === "patrimonyChart") {
    tobaSetHeader({ page: "📊 Gráficos", back: "backToInvestments" });
  }
}

// Redesenha a tela depois de cada gravação no banco.
function onBankDataSaved() {
  if (document.getElementById("viewInvestments")?.classList.contains("active")) renderInvestmentsScreen();
}

function createFund() {
  const name = document.getElementById("fundNameInput").value.trim();
  const initialAmount = getMoney("fundInitialAmountInput");
  const initialDate = document.getElementById("fundInitialDateInput").value;
  const isCofrinho = document.getElementById("fundIsCofrinhoValue").value === "true";
  const irExempt = document.getElementById("fundExemptValue").value === "true";

  if (!name || initialAmount <= 0 || !initialDate) {
    showPageMessage("Preencha o nome, o aporte inicial e a data.", { title: "Quase lá", icon: "✍️" });
    return;
  }

  const newFund = {
    id: Date.now().toString(),
    name: name,
    isCofrinho: isCofrinho,
    deposits: [{ id: Date.now().toString(), date: initialDate, amount: initialAmount }],
    balanceLogs: isCofrinho
      ? []
      : [{ id: (Date.now() + 1).toString(), date: initialDate, amount: initialAmount, isSystem: true }],
    withdrawals: [],
    isFinished: false,
    irExempt: irExempt,
  };

  if (!isInvestDateOk(null, initialDate)) return;
  freshFundIds = [newFund.id];
  if (!bankCommit(() => (db.investmentFunds = db.investmentFunds || []).push(newFund))) return;
  closeTobaModal("newFundModal");
  tobaSaved(isCofrinho ? "🐷 Cofrinho no ar" : "🌱 Plantado! Agora é deixar render");
}

tobaActions({
  openFund: (el) => openInvestActionPopup(el.dataset.id),
  openFinishedFund: (el) => openFinishedActionPopup(el.dataset.id),
  newFund: () => openNewFundModal(false),
  newCofrinho: () => openNewFundModal(true),
  toggleFinishedList,
  openMonthlyChart,
  openPatrimonyChart,
  backToInvestments: () => switchView("investments"),
  searchFinished: renderFinishedList,
  switchChartTab: (el) => switchChartTab(el.dataset.tab),
  changeChartMode: (el) => changeChartMode(el.dataset.mode),
  toggleAlignMode,
  changeChartPeriod: (el) => changeChartPeriod(el.dataset.period),
  changeProjPeriod: (el) => changeProjPeriod(el.dataset.period),
  changeProjMonthly: (el) => changeProjMonthly(el.dataset.amount),
  changeMonthlyPeriod: (el) => changeMonthlyPeriod(el.dataset.period),
  toggleChartAsset: (el) => toggleChartAsset(el.dataset.id),
  switchInvAction: (el) => switchInvAction(el.dataset.tab),
  updateInvPreview,
  toggleFundExempt,
  setNewFundExempt: (el) => setNewFundExempt(el.dataset.exempt),
  openEditFundNameModalFromPopup,
  submitInvAction,
  toggleInvestIncome: (el) => toggleInvestIncome(el.dataset.fund, el.dataset.log),
  deleteInvestLog: (el) => deleteInvestLogFromPopup(el.dataset.fund, el.dataset.log, el.dataset.type),
  openTotalFinishFundModalFromPopup,
  deleteFundFromPopup,
  reactivateFundFromPopup,
  deleteFinishedFundFromPopup,
  updateFinishNetPreview,
  onFinishIrInput,
  useFinishIrPreview,
  confirmFinishFund,
  saveFundName,
  createFund,
});

document.addEventListener("DOMContentLoaded", () => {
  loadDatabase();
  switchView("investments");
});
