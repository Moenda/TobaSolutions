/* =====================================================================
 * Toba Bank · Investimentos: a carteira da tela inicial (v3.03)
 * - Curva do patrimônio (SVG, sem Chart.js: abre sem internet), fatias da
 *   carteira, linhas da lista e a folha "Atualizar saldos" (todos de uma vez).
 * - Vem DEPOIS do investimento.js: as contas moram lá, aqui só desenha.
 * ===================================================================== */
const CURVE_POINTS = 60;
const STALE_DAYS = 30; // saldo mais velho que isso ganha o ⏳

let curvePeriod = "1y";
let curve = []; // [{ date, value, invested, gain }]
let curvePick = -1; // ponto escolhido no dedo (-1 = hoje)
let curveDrawn = false;

// Quanto a carteira toda valia na data. Resgatado conta até o dia em que saiu.
function portfolioAt(iso, lines) {
  const sum = { date: iso, value: 0, invested: 0, gain: 0 };
  lines.forEach(({ fund, timeline, end }) => {
    if (end && iso >= end) return;
    const v = fundValueAt(fund, iso, timeline);
    if (!v) return;
    sum.value += v.value;
    sum.invested += v.invested;
    sum.gain += v.gain;
  });
  return sum;
}

function calcPortfolioCurve(period, today = toIsoDate()) {
  const lines = (db.investmentFunds || [])
    .map((fund) => ({ fund, timeline: fundTimeline(fund), end: fund.isFinished ? finishedEndDate(fund) : null }))
    .filter((l) => l.timeline.length);
  const first = lines.map((l) => l.timeline[0].date).sort()[0];
  if (!first || first >= today) return [];
  const back = period === "3m" ? addMonthsIso(today, -3) : period === "1y" ? addMonthsIso(today, -12) : first;
  const start = back > first ? back : first;
  const days = daysBetween(start, today);
  const n = Math.min(CURVE_POINTS, days);
  return Array.from({ length: n + 1 }, (_, i) => portfolioAt(tobaAddDays(start, Math.round((i * days) / n)), lines));
}

/* A faixa colorida entre as duas linhas é o rendimento: em cima o que vale,
 * embaixo (tracejada) o que saiu do bolso. */
function renderCurve() {
  const box = document.getElementById("invCurveBox");
  curve = calcPortfolioCurve(curvePeriod);
  curvePick = -1;
  box.hidden = curve.length < 2;
  if (box.hidden) return;

  const all = curve.flatMap((p) => [p.value, p.invested]);
  const max = Math.max(...all);
  const min = Math.min(...all);
  const pad = (max - min || max || 1) * 0.08;
  const x = (i) => ((i / (curve.length - 1)) * 100).toFixed(2);
  const y = (v) => (100 - ((v - min + pad) / (max - min + pad * 2)) * 100).toFixed(2);
  const line = (key) => curve.map((p, i) => `${x(i)},${y(p[key])}`);
  const value = line("value");
  const invested = line("invested");
  const isUp = curve[curve.length - 1].gain >= 0;
  document.getElementById("invCurveSvg").innerHTML = `
    <polygon class="inv-curve-gap" points="${value.join(" ")} ${invested.slice().reverse().join(" ")}" />
    <polyline class="inv-curve-in" points="${invested.join(" ")}" />
    <polyline class="inv-curve-out" points="${value.join(" ")}" />`;
  box.classList.toggle("is-down", !isUp);
  box.dataset.min = min - pad;
  box.dataset.span = max - min + pad * 2;

  const plot = document.getElementById("invCurvePlot");
  plot.classList.remove("is-drawing");
  if (!curveDrawn) {
    curveDrawn = true;
    void plot.offsetWidth;
    plot.classList.add("is-drawing");
  }
  document.getElementById("invCurveStart").textContent = shortBrDate(curve[0].date);
  const range = document.getElementById("invCurveRange");
  range.max = curve.length - 1;
  range.value = curve.length - 1;
  renderCurvePick();
}

function renderCurvePick() {
  const last = curve.length - 1;
  const i = curvePick < 0 ? last : curvePick;
  const p = curve[i];
  const box = document.getElementById("invCurveBox");
  const mark = document.getElementById("invCurveMark");
  mark.style.left = `${(i / last) * 100}%`;
  mark.style.setProperty("--y", `${100 - ((p.value - Number(box.dataset.min)) / Number(box.dataset.span)) * 100}%`);
  const info = document.getElementById("invCurveInfo");
  if (i === last) info.textContent = "👆 Passe o dedo na curva pra ver outro dia";
  else info.innerHTML = `<b>${shortBrDate(p.date)}: ${formatCurrency(p.value)}</b><span class="${p.gain >= 0 ? "text-green" : "text-red"}">${signedMoney(p.gain)}</span>`;
  document.getElementById("invCurveRange").setAttribute("aria-valuetext", i === last ? `Hoje: ${formatCurrency(p.value)}` : info.textContent);
}

function pickCurve(el) {
  curvePick = Number(el.value) >= curve.length - 1 ? -1 : Number(el.value);
  renderCurvePick();
}

function changeCurvePeriod(el) {
  curvePeriod = el.dataset.period;
  setActiveIn("#invCurveBox [data-period]", "data-period", curvePeriod);
  curveDrawn = false;
  renderCurve();
}

// Quanto tá em cada lugar: a cor da fatia é a do ícone na lista.
function renderShare(funds, total) {
  const box = document.getElementById("invShare");
  const parts = funds.map((f) => ({ color: investFundColor(f), value: Math.max(fundBalance(f), 0) })).filter((p) => p.value > 0);
  box.hidden = parts.length < 2 || total <= 0;
  box.innerHTML = parts.map((p) => `<i style="flex-grow: ${p.value / total}; background: ${p.color}"></i>`).join("");
}

function fundBalance(fund) {
  return fund.isCofrinho ? sumAmounts(fund.deposits) : getFundStats(fund).balance;
}

/* ---------- Linha de cada investimento ---------- */
function fundRowHtml(fund, total) {
  const isCof = !!fund.isCofrinho;
  const balance = fundBalance(fund);
  const share = total > 0 ? Math.round((Math.max(balance, 0) / total) * 100) : 0;
  const pace = getFundMonthlyPace(fund);
  let profit;
  let pct;
  let foot;
  let note;
  if (isCof) {
    const c = getCofrinhoNumbers(fund);
    profit = c.totalWithdrawn;
    pct = c.yieldPct;
    foot = profit > 0 ? `uns ${formatCurrency(pace.amount)} por mês` : "sem saque ainda";
    note = `desde ${shortBrDate(c.start)}`;
  } else {
    const stats = getFundStats(fund);
    profit = stats.profit;
    pct = stats.profitPct;
    foot = stats.isEarly ? "🌱 cedo pra dizer o ritmo" : `${signedMoney(pace.amount)} por mês`;
    const age = stats.lastLogDate ? daysBetween(stats.lastLogDate, toIsoDate()) : 0;
    note = !stats.lastLogDate ? "falta o 1º saldo" : age > STALE_DAYS ? `⏳ saldo de ${age} dias atrás` : age <= 0 ? "saldo de hoje" : `saldo de ${shortBrDate(stats.lastLogDate).slice(0, 5)}`;
  }
  const cls = profit >= 0 ? "text-green" : "text-red";
  const isFresh = freshFundIds.includes(String(fund.id));
  return `
    <div class="inv-row${isFresh ? " is-fresh" : ""}" role="button" tabindex="0" data-click="openFund" data-id="${escapeHtml(fund.id)}" style="--cc: ${investFundColor(fund)}">
      <span class="expense-icon" aria-hidden="true">${isCof ? "🐷" : fund.irExempt ? "🛡️" : "📈"}</span>
      <span class="inv-row-line"><span class="inv-row-name">${escapeHtml(fund.name)}</span><b class="inv-row-value">${formatCurrency(balance)}</b></span>
      <span class="inv-row-line"><span class="inv-row-share">${share}% do total</span><span class="inv-row-gain ${cls}">${signedMoney(profit)} (${signed(pct, `${Math.abs(pct).toFixed(1).replace(".", ",")}%`)})</span></span>
      <span class="inv-row-foot"><span>${foot}</span><span>${note}</span></span>
    </div>`;
}

/* ---------- 🔄 Atualizar saldos: todos de uma vez ---------- */
function bulkFunds() {
  return (db.investmentFunds || []).filter((f) => !f.isFinished && !f.isCofrinho);
}

function openBulkBalances() {
  const funds = bulkFunds();
  if (!funds.length) return;
  const date = document.getElementById("bulkDate");
  date.value = toIsoDate();
  date.max = toIsoDate();
  document.getElementById("bulkList").innerHTML = funds
    .map((fund, i) => {
      const stats = getFundStats(fund);
      return `
      <div class="inv-bulk-row" style="--cc: ${investFundColor(fund)}">
        <label for="bulkAmount${i}">${escapeHtml(fund.name)}<small>${stats.lastLogDate ? `era ${formatCurrency(stats.balance)} em ${shortBrDate(stats.lastLogDate)}` : `você pôs ${formatCurrency(stats.netInvested)}`}</small></label>
        <input type="text" inputmode="numeric" id="bulkAmount${i}" class="form-control smart-money" placeholder="0,00" autocomplete="off" data-id="${escapeHtml(fund.id)}" data-input="previewBulk" />
        <span class="inv-bulk-gain" id="bulkGain${i}" role="status"></span>
      </div>`;
    })
    .join("");
  previewBulk();
  openTobaModal("bulkModal");
  setTimeout(() => document.getElementById("bulkAmount0")?.focus(), 100);
}

// [{ fund, amount, gain, i }] só dos campos preenchidos
function readBulk() {
  const date = document.getElementById("bulkDate").value || toIsoDate();
  return [...document.querySelectorAll("#bulkList input")]
    .map((input, i) => ({ input, i }))
    .filter(({ input }) => input.value.trim())
    .map(({ input, i }) => {
      const fund = findFund(input.dataset.id);
      const amount = getMoney(input.id);
      return { fund, amount, i, date, step: gainAtBalance(fund, date, amount) };
    });
}

function previewBulk() {
  document.querySelectorAll("#bulkList .inv-bulk-gain").forEach((el) => (el.textContent = ""));
  const rows = readBulk();
  rows.forEach(({ i, step }) => {
    const el = document.getElementById(`bulkGain${i}`);
    if (!step) return;
    el.textContent = gainText(step);
    el.className = `inv-bulk-gain ${step.gain >= 0 ? "text-green" : "text-red"}`;
  });
  const gain = rows.reduce((acc, r) => acc + (r.step ? r.step.gain : 0), 0);
  document.getElementById("bulkSave").textContent = !rows.length ? "Salvar saldos" : `Salvar ${rows.length} ${rows.length === 1 ? "saldo" : "saldos"}`;
  const total = document.getElementById("bulkTotal");
  total.hidden = rows.length < 2;
  total.textContent = rows.length < 2 ? "" : `${gain >= 0 ? "🚀 Rendeu" : "📉 Caiu"} ${formatCurrency(Math.abs(gain))} no total`;
}

function saveBulkBalances() {
  const rows = readBulk();
  if (!rows.length) return showPageMessage("Preencha pelo menos um. Os que ficarem em branco continuam como estão.", { title: "Faltou o saldo", icon: "✍️" });
  if (!rows.every((r) => isInvestDateOk(r.fund, r.date))) return undefined;
  const before = portfolioTotal();
  freshFundIds = rows.map((r) => String(r.fund.id));
  if (!bankCommit(() => rows.forEach((r, n) => putBalance(r.fund, r.date, r.amount, n)))) return undefined;
  closeTobaModal("bulkModal");
  const gain = rows.reduce((acc, r) => acc + (r.step ? r.step.gain : 0), 0);
  tobaSaved(balanceSavedText(before, gain));
  return undefined;
}

/* ---------- Recado depois de gravar ---------- */
function portfolioTotal() {
  return (db.investmentFunds || []).filter((f) => !f.isFinished).reduce((acc, f) => acc + fundBalance(f), 0);
}

// Passou de um número redondo? Merece festa.
function crossedMark(before, after) {
  const step = after < 10000 ? 1000 : after < 50000 ? 5000 : after < 200000 ? 10000 : 50000;
  const mark = Math.floor(after / step) * step;
  return mark > 0 && before < mark ? mark : 0;
}

function balanceSavedText(before, gain) {
  const mark = crossedMark(before, portfolioTotal());
  if (mark) return `🎉 Passou dos ${formatCurrency(mark).replace(",00", "")}!`;
  if (Math.abs(gain) < 0.005) return "Salvo ✓ Ficou no zero a zero";
  return gain > 0 ? `🚀 Rendeu ${formatCurrency(gain)}` : `📉 Caiu ${formatCurrency(-gain)}`;
}

tobaActions({ pickCurve, changeCurvePeriod, openBulkBalances, previewBulk, saveBulkBalances });
