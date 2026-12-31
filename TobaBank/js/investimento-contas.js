/* =====================================================================
 * Toba Bank · contas puras de um investimento (saíram do investimento.js na v3.36)
 * Só recebem o investimento, não leem banco nem tela. Usadas nos Investimentos
 * e no 🔮 Pergunte ao Cloba.
 * ===================================================================== */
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

// Saldo de hoje: cofrinho vale o que tá guardado lá (o lucro sai nos saques)
function fundBalance(fund) {
  return fund.isCofrinho ? sumAmounts(fund.deposits) : getFundStats(fund).balance;
}
