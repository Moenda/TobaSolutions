/* =====================================================================
 * Toba Bank · Controle de Gastos
 * Depende de ../assets/toba-common.js e bank-core.js
 * ===================================================================== */
/* As contas do mês ficam em bank-metrics.js (mesmo cálculo do card do portal). */
function getEffectiveDaysInMonth(year, monthIndex) {
  return calcBankEffectiveDays(db, year, monthIndex);
}

function getFixedExpensesForMonth(mKey) {
  const currentMonthKey = getCurrentMonthKey();
  if (!db.months[mKey]) db.months[mKey] = {};

  if (mKey === currentMonthKey) {
    db.months[mKey].fixedExpensesSnapshot = JSON.parse(
      JSON.stringify(db.config.fixedExpenses || []),
    );
    return db.config.fixedExpenses || [];
  } else {
    if (db.months[mKey].fixedExpensesSnapshot) {
      return db.months[mKey].fixedExpensesSnapshot;
    } else {
      const fallback = JSON.parse(
        JSON.stringify(db.config.fixedExpenses || []),
      );
      db.months[mKey].fixedExpensesSnapshot = fallback;
      return fallback;
    }
  }
}

function getFixedTotalForMonth(mKey) {
  return getFixedExpensesForMonth(mKey).reduce(
    (acc, item) => acc + item.amount,
    0,
  );
}

function getActiveInstallmentsForMonth(monthKey) {
  return calcBankActiveInstallments(db, monthKey);
}

function switchTab(tabName) {
  document
    .querySelectorAll(".tab-btn")
    .forEach((btn) => {
      const on = btn.dataset.tab === tabName;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
  document
    .querySelectorAll(".tab-content")
    .forEach((tab) => tab.classList.remove("active"));

  if (tabName === "current") {
    document.getElementById("tabCurrent")?.classList.add("active");
    renderDashboard();
  } else if (tabName === "installments") {
    document.getElementById("tabInstallments")?.classList.add("active");
    renderInstallments();
  } else if (tabName === "fixed") {
    document.getElementById("tabFixed")?.classList.add("active");
    renderFixedExpenses();
  } else if (tabName === "history") {
    document.getElementById("tabHistory")?.classList.add("active");
    renderHistory();
  }
}

// Muda o banco e grava. Não gravou? Volta tudo como estava, pra tela nunca
// mostrar uma coisa que não foi salva. Devolve true se gravou.
function bankCommit(change) {
  if (!isDbLoaded) {
    showPageMessage("O banco deste aparelho não abriu direito, então nada foi gravado.", { title: "Não salvou", icon: "🛡️" });
    return false;
  }
  const before = JSON.stringify(db);
  change();
  if (saveDatabase()) return true;
  db = JSON.parse(before);
  onBankDataSaved();
  return false;
}

// Virou o mês: o orçamento do último mês continua valendo. Fica no mês novo com
// budgetFrom = de onde veio (pro aviso) e vai pro banco na próxima gravação.
function inheritMonthBudget(monthKey) {
  const { value, from } = calcBankDailyBudget(db, monthKey);
  if (!from || value <= 0) return;
  if (!db.months[monthKey]) db.months[monthKey] = {};
  db.months[monthKey].dailyBudget = value;
  db.months[monthKey].budgetFrom = from;
}

function renderDashboard() {
  const now = new Date();
  const currentMonthKey = getCurrentMonthKey();

  // Mantém o snapshot dos gastos fixos do mês (usado pelo histórico).
  getFixedExpensesForMonth(currentMonthKey);
  inheritMonthBudget(currentMonthKey);

  // Mesmo cálculo do card do Toba Bank no portal (bank-metrics.js).
  const summary = calcBankMonthSummary(db, now);
  window.dadosSobra = summary;

  setText("dashMonthBadge", formatMonthYearLabel(now.getFullYear(), now.getMonth()));
  const left = summary.diasRestantes;
  setText("dashHeaderRestantes", left === 0 ? "Último dia do mês!" : left === 1 ? "Falta 1 dia" : `Faltam ${left} dias`);

  renderBudgetNote(currentMonthKey, summary);
  renderBudgetAsk(summary);
  renderWallet(summary);

  // v1.83: parcelas do mês também entram no "Gastos por categoria"
  // (igual ao histórico dos meses). Só conta, nada é gravado.
  const monthCategoryItems = [
    ...summary.monthTransactions,
    ...summary.activeInstallments.map((p) => ({ category: p.category, amount: p.amount })),
  ];
  renderCategoryBars(monthCategoryItems, summary.varSpent, "categoryBarsContainer");
  document.getElementById("categoryNote").hidden = summary.varSpent <= 0;
  renderExpenseListWithInstallments(summary.monthTransactions, summary.activeInstallments);
}

/* ---------------------------------------------------------------------
 * 👛 Carteira de hoje (v2.99): quanto dá pra gastar hoje, os dias do mês
 * em colunas e a barra do mês. Só lê o resumo do bank-metrics.js.
 * ------------------------------------------------------------------- */
let budgetEditing = false; // "Trocar" tocado: mostra o campo do orçamento no lugar da carteira
let walletDay = 0; // dia escolhido nas colunas (0 = hoje)

function renderBudgetNote(monthKey, summary) {
  const note = document.getElementById("budgetNote");
  const from = (db.months[monthKey] || {}).budgetFrom;
  note.hidden = !from || budgetEditing || summary.baseDailyBudget <= 0;
  if (note.hidden) return;
  const [y, m] = from.split("-").map(Number);
  const name = formatMonthYearLabel(y, m - 1).split("/")[0].toLowerCase();
  setText("budgetNoteText", `Mês novo, mesmo orçamento de ${name}: ${formatCurrency(summary.baseDailyBudget)} por dia.`);
}

// Sem orçamento não tem conta pra fazer: pergunta ali mesmo, sem bronca.
function renderBudgetAsk(summary) {
  const show = budgetEditing || summary.baseDailyBudget <= 0;
  document.getElementById("budgetAsk").hidden = !show;
  document.getElementById("heroCard").hidden = show;
  if (!show) return;
  document.getElementById("budgetAskCancel").hidden = !budgetEditing;
  setText("budgetAskSave", budgetEditing ? "Salvar" : "Começar a contar");
  setText("budgetAskSpent", summary.totalMonthlySpent > 0 ? `Esse mês já foram ${formatCurrency(summary.totalMonthlySpent)}, contando fixos e parcelas.` : "");
  previewBudget();
}

function previewBudget() {
  const now = new Date();
  const value = getMoney("budgetAskInput");
  const days = getEffectiveDaysInMonth(now.getFullYear(), now.getMonth());
  setText("budgetAskPreview", value > 0
    ? `Dá ${formatCurrency(value * days)} no mês (${days} dias).`
    : "Conta tudo junto: aluguel, mercado, rolê. O Toba separa os fixos e as parcelas.");
}

function editBudget() {
  budgetEditing = true;
  const current = calcBankDailyBudget(db, getCurrentMonthKey()).value;
  document.getElementById("budgetAskInput").value = current > 0 ? formatMoneyInput(current) : "";
  renderDashboard();
  document.getElementById("budgetAskInput").focus();
}

function cancelBudget() {
  budgetEditing = false;
  renderDashboard();
}

function setMonthBudget(value) {
  const monthKey = getCurrentMonthKey();
  if (!db.months[monthKey]) db.months[monthKey] = {};
  db.months[monthKey].dailyBudget = value;
  delete db.months[monthKey].budgetFrom;
}

function saveBudgetAsk() {
  const value = getMoney("budgetAskInput");
  if (value <= 0) {
    showPageMessage("Quanto cabe por dia? Um chute já serve, dá pra mudar depois.", { title: "Faltou o valor", icon: "✍️" });
    return;
  }
  const wasEditing = budgetEditing;
  budgetEditing = false;
  if (!bankCommit(() => setMonthBudget(value))) {
    budgetEditing = wasEditing;
    renderDashboard();
  }
}

function keepBudget() {
  bankCommit(() => { delete db.months[getCurrentMonthKey()].budgetFrom; });
}

// O valor grande rola do número antigo até o novo, pra dar pra ver o gasto saindo.
let rollFrame = 0;
let rollShown = null;
let walletWasBroke = null;

function rollMoney(el, to) {
  cancelAnimationFrame(rollFrame);
  const from = rollShown === null ? 0 : rollShown;
  if (Math.abs(to - from) < 0.005 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    rollShown = to;
    el.textContent = formatCurrency(to);
    return;
  }
  let start = 0;
  const step = (now) => {
    start = start || now;
    const t = Math.min((now - start) / 520, 1);
    rollShown = t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 4);
    el.textContent = formatCurrency(rollShown);
    if (t < 1) rollFrame = requestAnimationFrame(step);
  };
  el.textContent = formatCurrency(from);
  rollFrame = requestAnimationFrame(step);
}

function renderWallet(summary) {
  const {
    todayAvailable, netDailyBudget, carryDebt, recoveryDays, recoveryInMonth, diasRestantes,
    totalMonthlySpent, grossMonthlyBudget, sobraPrevista, vaultBalance,
  } = summary;
  const isBroke = todayAvailable < -0.005;
  const card = document.getElementById("heroCard");
  card.classList.toggle("is-broke", isBroke);

  const amount = formatCurrency(isBroke ? todayAvailable : Math.max(todayAvailable, 0));
  setText("walletTitle", isBroke ? "Eita pai, pisou na jaca 🦶" : todayAvailable < 0.005 ? "Hoje já deu" : "Hoje dá pra gastar");
  const amountEl = document.getElementById("walletAmount");
  rollMoney(amountEl, isBroke ? todayAvailable : Math.max(todayAvailable, 0));
  // Acabou de estourar com este gasto: a carteira leva o pisão. Voltou pro verdin: respira.
  if (walletWasBroke !== null && walletWasBroke !== isBroke) {
    card.classList.remove("is-stomped", "is-relieved");
    void card.offsetWidth; // recomeça a animação
    card.classList.add(isBroke ? "is-stomped" : "is-relieved");
  }
  walletWasBroke = isBroke;
  amountEl.classList.toggle("is-long", amount.length > 11);

  let line;
  if (isBroke) {
    if (recoveryInMonth) {
      line = `<b>${recoveryDays === 1 ? "1 dia" : `${recoveryDays} dias`} sem gastar</b> e volta pro verdin 🤑`;
    } else if (recoveryDays) {
      line = diasRestantes ? "Nem zerando os gastos volta pro verdin esse mês. Só a virada te salva 🙏" : "Amanhã vira o mês e a conta zera 🙏";
    } else {
      line = "Fixos e parcelas já comem o orçamento todo. Segura a carteira 🫣";
    }
  } else if (netDailyBudget <= 0) {
    line = "Fixos e parcelas já comem o orçamento todo.";
  } else if (carryDebt < -0.005) {
    line = `Já tirei ${formatCurrency(-carryDebt)} que estourou nos dias de antes.`;
  } else {
    line = `dos <b>${formatCurrency(netDailyBudget)}</b> que cabem por dia`;
  }
  document.getElementById("walletLine").innerHTML = line;

  renderWalletDays(summary);

  // Barra do mês + risquinho do ritmo
  setText("dashVarSpentHero", formatCurrency(totalMonthlySpent));
  setText("dashLimitHero", `de ${formatCurrency(grossMonthlyBudget)}`);
  const percentGasto = grossMonthlyBudget > 0 ? (totalMonthlySpent / grossMonthlyBudget) * 100 : 0;
  document.getElementById("heroProgressBar").style.width = `${Math.min(percentGasto, 100)}%`;
  renderHeroPace(summary, percentGasto);

  setMoneyTone("dashVaultHero", vaultBalance);
  setMoneyTone("dashSobraHero", sobraPrevista);
  const now = new Date();
  setText("dashLastDay", new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  setText("dashVaultHint", vaultBalance < -0.005 ? "o que já passou do orçamento" : "o que já sobrou do orçamento");
  setText("dashSobraHint", sobraPrevista < -0.005 ? "o que vai faltar nesse ritmo" : "o que vai sobrar nesse ritmo");
}

function setMoneyTone(id, value) {
  const el = document.getElementById(id);
  el.textContent = formatCurrency(Math.abs(value) < 0.005 ? 0 : value);
  el.classList.toggle("text-red", value < -0.005);
  el.classList.toggle("text-green", value >= -0.005);
}

const dayFits = (spent, net) => spent <= net + 0.005;

// Uma coluna por dia. A linha tracejada é quanto cabe por dia: passou dela, estourou.
// O <input type="range"> transparente por cima escolhe o dia (dedo, teclado e leitor de tela).
function renderWalletDays(summary) {
  const { totalDaysInMonth: total, spentByDay, monthKey, todayIso, netDailyBudget: net, diasPassados } = summary;
  const box = document.getElementById("walletDays");
  box.hidden = diasPassados <= 0;
  if (box.hidden) return;
  const today = Number(todayIso.slice(8));
  const first = today - diasPassados + 1;
  const spentOn = (d) => spentByDay[`${monthKey}-${String(d).padStart(2, "0")}`] || 0;
  const biggest = Math.max(...Array.from({ length: today - first + 1 }, (_, i) => spentOn(first + i)), 0);
  // Um dia gigante não pode achatar os outros: a coluna para em 2,5x o que cabe.
  const top = net > 0 ? Math.min(Math.max(biggest, net * 1.6), net * 2.5) : biggest || 1;

  const cols = document.getElementById("walletCols");
  cols.style.setProperty("--n", total);
  if (cols.children.length !== total) cols.innerHTML = "<i><b></b></i>".repeat(total);
  let fits = 0;
  [...cols.children].forEach((col, i) => {
    const d = i + 1;
    const spent = spentOn(d);
    const lived = d >= first && d <= today;
    const over = lived && !dayFits(spent, net);
    if (lived && !over) fits += 1;
    col.className = !lived ? "is-off" : over ? "is-over" : spent > 0 ? "is-ok" : "is-zero";
    col.classList.toggle("is-today", d === today);
    col.style.setProperty("--i", Math.max(d - first, 0));
    col.firstChild.style.height = lived && spent > 0 ? `${Math.max((Math.min(spent, top) / top) * 100, 7)}%` : "";
  });
  const limit = document.getElementById("walletLimit");
  limit.hidden = net <= 0;
  limit.style.bottom = `${(net / top) * 100}%`;

  setText("walletFits", `${fits} de ${diasPassados} no verdin`);

  const range = document.getElementById("walletRange");
  range.max = total;
  if (walletDay < first || walletDay > today) walletDay = 0;
  range.value = walletDay || today;
  renderWalletDay(summary);
}

function pickWalletDay(input) {
  const today = Number(window.dadosSobra.todayIso.slice(8));
  const first = today - window.dadosSobra.diasPassados + 1;
  const day = Math.min(Math.max(Number(input.value), first), today);
  input.value = day; // futuro ainda não tem o que contar
  walletDay = day === today ? 0 : day;
  renderWalletDay(window.dadosSobra);
}

function renderWalletDay({ monthKey, todayIso, spentByDay, netDailyBudget: net, totalDaysInMonth: total }) {
  const today = Number(todayIso.slice(8));
  const day = walletDay || today;
  const iso = `${monthKey}-${String(day).padStart(2, "0")}`;
  const spent = spentByDay[iso] || 0;
  [...document.getElementById("walletCols").children].forEach((col, i) => col.classList.toggle("is-picked", i + 1 === day));
  const mark = document.getElementById("walletPicked");
  mark.textContent = day;
  mark.style.left = `${((day - 0.5) / total) * 100}%`;
  const verdict = spent <= 0 ? "zero gasto 😎" : dayFits(spent, net) ? `${formatCurrency(spent)}, coube` : `${formatCurrency(spent)}, passou ${formatCurrency(spent - Math.max(net, 0))}`;
  const text = `${dayLabel(iso)}: ${verdict}`;
  setText("walletDayInfo", text);
  document.getElementById("walletRange").setAttribute("aria-valuetext", text);
}

// "Hoje", "Ontem" ou "Sáb, 12/12"
function dayLabel(iso) {
  const today = toIsoDate();
  if (iso === today) return "Hoje";
  if (iso === tobaAddDays(today, -1)) return "Ontem";
  const week = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][new Date(`${iso}T12:00:00`).getDay()];
  return `${week}, ${isoToBrDate(iso).slice(0, 5)}`;
}

// v1.48: categoria tocada no "Gastos por categoria" da tela inicial filtra
// os "Lançamentos do mês" (null = todos). Só tela, nada é gravado.
let expenseCategoryFilter = null;

// v1.85: mesmo filtro nos meses do histórico, um por mês ({ "AAAA-MM": categoria }).
// Só tela, nada é gravado.
const historyCategoryFilter = {};

function renderCategoryBars(
  transactions,
  totalSpent,
  containerId = "categoryBarsContainer",
  filterOpts = null,
) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = "";
  const isHome = containerId === "categoryBarsContainer";
  const canFilter = isHome || !!filterOpts;
  const selected = isHome ? expenseCategoryFilter : (filterOpts?.selected ?? null);

  if (!transactions || transactions.length === 0 || totalSpent <= 0) {
    container.innerHTML = tobaEmpty("📊", "Sem categorias por aqui", "Lance um gasto e o gráfico aparece.", { compact: true });
    return;
  }

  const catMap = {};
  const catLook = {};
  transactions.forEach((t) => {
    let cleanCat = getCleanCategory(t.category);
    catMap[cleanCat] = (catMap[cleanCat] || 0) + t.amount;
    catLook[cleanCat] = catLook[cleanCat] || t.category;
  });

  Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .forEach(([category, amount]) => {
      const percentage = Math.min(
        Math.round((amount / totalSpent) * 100),
        100,
      );
      const itemEl = document.createElement("div");
      itemEl.className = "category-item";
      itemEl.style.setProperty("--cc", bankCategoryLook(catLook[category]).color);
      if (canFilter) {
        itemEl.classList.add("is-filter");
        itemEl.classList.toggle("is-selected", selected === category);
        itemEl.classList.toggle("is-dim", selected !== null && selected !== category);
        itemEl.setAttribute("role", "button");
        itemEl.tabIndex = 0;
        itemEl.dataset.click = isHome ? "filterExpenseCategory" : "filterHistoryCategory";
        itemEl.dataset.category = category;
        if (!isHome) itemEl.dataset.month = filterOpts.month;
        itemEl.setAttribute("aria-pressed", String(selected === category));
      }
      itemEl.innerHTML = `
                ${bankCategoryIcon(catLook[category])}
                <div class="category-info">
                    <span>${escapeHtml(bankCategoryLook(catLook[category]).name)} <em>${percentage}%</em></span>
                    <b>${formatCurrency(amount)}</b>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" style="width: ${percentage}%;"></div>
                </div>
            `;
      container.appendChild(itemEl);
    });
}

function renderExpenseListWithInstallments(
  transactions,
  activeInstallments,
) {
  const transContainer = document.getElementById("expenseListContainer");
  const instContainer = document.getElementById(
    "homeInstallmentsListContainer",
  );

  // Filtro de categoria: some sozinho se a categoria não tem mais gasto nem parcela no mês
  const inFilter = (t) => getCleanCategory(t.category) === expenseCategoryFilter;
  if (expenseCategoryFilter !== null && !transactions.some(inFilter) && !activeInstallments.some(inFilter)) {
    expenseCategoryFilter = null;
    document.querySelectorAll("#categoryBarsContainer .category-item").forEach((item) => item.classList.remove("is-selected", "is-dim"));
  }
  const filtered = expenseCategoryFilter === null
    ? transactions
    : transactions.filter(inFilter);
  // v1.83: o filtro também separa as parcelas do mês da categoria
  const filteredInst = expenseCategoryFilter === null ? activeInstallments : activeInstallments.filter(inFilter);
  setText("homeTransCount", expenseCategoryFilter === null ? transactions.length : `${filtered.length}/${transactions.length}`);
  setText("homeInstCount", expenseCategoryFilter === null ? activeInstallments.length : `${filteredInst.length}/${activeInstallments.length}`);
  renderExpenseFilterBar(filtered, filteredInst);

  if (transContainer) {
    if (transactions.length === 0) {
      transContainer.innerHTML = tobaEmpty(
        "🧾",
        "Nenhum gasto ainda",
        "Toque em <b>+ Gasto</b> para começar. Seu bolso agradece.",
      );
    } else {
      transContainer.innerHTML = filtered.length === 0
        ? tobaEmpty("🧾", "Só parcela nessa categoria", "Nenhuma compra à vista dela no mês.", { compact: true })
        : transactionListHtml(filtered);
    }
  }

  if (instContainer) {
    instContainer.innerHTML =
      activeInstallments.length === 0
        ? tobaEmpty("💳", "Nenhuma parcela neste mês", "Cartão de férias. Aproveite!", { compact: true })
        : filteredInst.length === 0
          ? tobaEmpty("💳", "Nenhuma parcela dessa categoria", "Só compra à vista nela esse mês.", { compact: true })
          : filteredInst.map(installmentItemHtml).join("");
  }
}

function renderExpenseFilterBar(filtered, filteredInst = [], opts = {}) {
  const bar = document.getElementById(opts.barId || "expenseFilterBar");
  if (!bar) return;
  const category = opts.barId ? opts.category : expenseCategoryFilter;
  bar.hidden = category === null || category === undefined;
  if (bar.hidden) return;
  // v1.83: total e média somam as compras à vista + as parcelas do mês da categoria
  const sumOf = (list) => list.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const total = sumOf(filtered) + sumOf(filteredInst);
  const buys = filtered.length;
  const parcels = filteredInst.length;
  const count = buys + parcels;
  const countNote = [
    buys ? `${buys} ${buys === 1 ? "compra" : "compras"}` : "",
    parcels ? `${parcels} ${parcels === 1 ? "parcela" : "parcelas"}` : "",
  ].filter(Boolean).join(" + ");
  // v1.51: total e média por compra em 2 quadradinhos
  const tile = (label, value, note, extra = "") => `
      <span class="expense-filter-stat${extra}">
        <span class="expense-filter-stat-label">${label}</span>
        <span class="expense-filter-stat-value">${value}</span>
        <span class="expense-filter-stat-note">${note}</span>
      </span>`;
  bar.innerHTML = `
    <span class="expense-filter-text">
      <b>${escapeHtml(category)}</b>
    </span>
    <button type="button" class="chip-btn" data-click="${opts.month ? "clearHistoryFilter" : "clearExpenseFilter"}"${opts.month ? ` data-month="${escapeHtml(opts.month)}"` : ""}>✕ Limpar filtro</button>
    <span class="expense-filter-stats">
      ${tile("💸 Total no mês", formatCurrency(total), `em ${countNote || "0 compras"}`)}
      ${tile("📊 Média", count ? formatCurrency(total / count) : "--", parcels ? "por lançamento" : "por compra", " is-avg")}
    </span>`;
}

function filterExpenseCategory(el) {
  const category = el.dataset.category;
  expenseCategoryFilter = expenseCategoryFilter === category ? null : category;
  renderDashboard();
  if (expenseCategoryFilter === null) return;
  const card = document.getElementById("homeTransCard");
  if (card) {
    card.classList.add("expanded");
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// Gastos à vista separados por dia, com o total quando tem mais de um. Mais novo primeiro.
function transactionListHtml(list) {
  const byDay = {};
  [...list].reverse().forEach((t) => (byDay[t.date] = byDay[t.date] || []).push(t));
  return Object.keys(byDay).sort().reverse().map((iso) => `
    <div class="expense-day"><span>${dayLabel(iso)}</span>${byDay[iso].length > 1 ? `<b>${formatCurrency(byDay[iso].reduce((sum, t) => sum + (Number(t.amount) || 0), 0))}</b>` : ""}</div>
    ${byDay[iso].map(transactionItemHtml).join("")}`).join("");
}

// Linha de um gasto à vista (abre a edição ao tocar)
function transactionItemHtml(t) {
  // Gasto sem descrição leva o nome da categoria: não repete embaixo
  const cat = BANK_CATEGORIES[t.category];
  const catName = cat ? cat.short || cat.name : bankCategoryLook(t.category).name;
  const meta = catName === t.description ? "" : `<span class="expense-meta">${escapeHtml(catName)}</span>`;
  return `
    <div class="expense-item" role="button" tabindex="0" data-click="editExpense" data-id="${escapeHtml(t.id)}">
      ${bankCategoryIcon(t.category)}
      <div class="expense-details">
        <span class="expense-desc">${escapeHtml(t.description)}</span>
        ${meta}
      </div>
      <span class="expense-amount-value">-${formatCurrency(t.amount)}</span>
    </div>`;
}

// Linha da parcela do mês (abre a edição da compra parcelada)
function installmentItemHtml(p) {
  return `
    <div class="expense-item is-installment" role="button" tabindex="0" data-click="editInstallment" data-id="${escapeHtml(p.id)}">
      ${bankCategoryIcon(p.category)}
      <div class="expense-details">
        <span class="expense-desc">${escapeHtml(p.description)}</span>
        <span class="expense-meta">${escapeHtml(bankCategoryLook(p.category).name)} • <em>Parcela ${p.currentParcel}/${p.totalInstallments}</em></span>
      </div>
      <span class="expense-amount-value">-${formatCurrency(p.amount)}</span>
    </div>`;
}

function renderInstallments() {
  const activeContainer = document.getElementById(
    "installmentsContainer",
  );
  const finishedContainer = document.getElementById(
    "finishedInstallmentsContainer",
  );
  if (!activeContainer || !finishedContainer) return;

  activeContainer.innerHTML = "";
  finishedContainer.innerHTML = "";

  const currentMonthKey = getCurrentMonthKey();
  const activeInstallmentsMonth =
    getActiveInstallmentsForMonth(currentMonthKey);
  const instMonthlyTotal = activeInstallmentsMonth.reduce(
    (acc, p) => acc + p.amount,
    0,
  );
  const totalDaysInMonth = getDaysInMonth(
    new Date().getFullYear(),
    new Date().getMonth(),
  );
  const dailyDeduction =
    totalDaysInMonth > 0 ? instMonthlyTotal / totalDaysInMonth : 0;

  let totalFutureRemaining = 0;
  let endingThisMonthCount = 0;
  const activeList = [],
    finishedList = [];

  (db.installments || []).forEach((inst) => {
    const [sYear, sMonth] = inst.startDate.split("-").map(Number);
    const [cYear, cMonth] = currentMonthKey.split("-").map(Number);
    const monthDiff = (cYear - sYear) * 12 + (cMonth - sMonth);

    if (monthDiff < inst.totalInstallments) {
      activeList.push(inst);
      const remainingParcels = Math.max(
        inst.totalInstallments - Math.max(monthDiff, 0),
        0,
      );
      const parcelAmount = inst.totalAmount / inst.totalInstallments;
      totalFutureRemaining += remainingParcels * parcelAmount;

      if (monthDiff === inst.totalInstallments - 1)
        endingThisMonthCount++;
    } else {
      finishedList.push(inst);
    }
  });

  document.getElementById("instMonthlyTotal").innerText =
    formatCurrency(instMonthlyTotal);
  document.getElementById("instDailyDeductionSub").innerText =
    `-${formatCurrency(dailyDeduction)}/dia`;
  document.getElementById("instTotalRemaining").innerText =
    formatCurrency(totalFutureRemaining);
  document.getElementById("instActiveCountSub").innerText =
    `${activeList.length} ${activeList.length === 1 ? "compra" : "compras"}` +
    (endingThisMonthCount > 0 ? ` • ${endingThisMonthCount} acaba${endingThisMonthCount === 1 ? "" : "m"} já` : "");

  if (activeList.length === 0) {
    activeContainer.innerHTML = tobaEmpty(
      "🎉",
      "Nenhuma compra parcelada",
      "Comprou parcelado? Em <b>+ Gasto</b>, marque “Foi parcelado?”.",
    );
  } else {
    activeList.forEach((inst) => {
      const [sYear, sMonth] = inst.startDate.split("-").map(Number);
      const [cYear, cMonth] = currentMonthKey.split("-").map(Number);
      const monthDiff = (cYear - sYear) * 12 + (cMonth - sMonth);
      const currentParcelNum = Math.min(
        Math.max(monthDiff + 1, 1),
        inst.totalInstallments,
      );
      const progressPct = Math.min(
        Math.round((currentParcelNum / inst.totalInstallments) * 100),
        100,
      );

      activeContainer.insertAdjacentHTML("beforeend", `
        <div class="bank-card" style="--cc:${bankCategoryLook(inst.category).color}" role="button" tabindex="0" data-click="editInstallment" data-id="${escapeHtml(inst.id)}">
          <div class="bank-card-top">
            ${bankCategoryIcon(inst.category)}
            <span class="bank-card-title">${escapeHtml(inst.description)}</span>
            <span class="bank-card-side">
              <span class="bank-card-side-label">Parcela</span>
              <span class="bank-card-side-value text-red">-${formatCurrency(inst.totalAmount / inst.totalInstallments)}</span>
            </span>
          </div>
          <div class="installment-progress">
            <span>Parcela ${currentParcelNum} de ${inst.totalInstallments} • total ${formatCurrency(inst.totalAmount)}</span>
            <b>${progressPct}%</b>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${progressPct}%;"></div>
          </div>
        </div>`);
    });
  }

  if (finishedList.length === 0) {
    finishedContainer.innerHTML = tobaEmpty("⏳", "Nada quitado ainda", "Quando a última parcela passar, ela aparece aqui.", { compact: true });
  } else {
    finishedList.forEach((inst) => {
      finishedContainer.insertAdjacentHTML("beforeend", `
        <div class="bank-card is-done" role="button" tabindex="0" data-click="editInstallment" data-id="${escapeHtml(inst.id)}">
          <div class="bank-card-top" style="margin-bottom: 0">
            ${bankCategoryIcon(inst.category)}
            <span class="bank-card-title text-muted">${escapeHtml(inst.description)}</span>
            <span class="bank-card-side">
              <span class="bank-card-side-label">Pago em ${inst.totalInstallments}x</span>
              <span class="bank-card-side-value">${formatCurrency(inst.totalAmount)}</span>
            </span>
          </div>
        </div>`);
    });
  }
}

// Rascunho do gasto novo: só na memória, até salvar ou sair da página.
let expenseDraft = null;
let expenseSaved = false;

function keepExpenseDraft() {
  if (document.getElementById("expenseIdInput").value) return; // editando: o gasto já tá guardado
  const value = (inputId) => document.getElementById(inputId).value;
  const hasText = value("expenseAmountInput") || value("expenseDescInput").trim();
  expenseDraft = expenseSaved || !hasText ? null : {
    amount: value("expenseAmountInput"),
    desc: value("expenseDescInput"),
    date: value("expenseDateInput"),
    category: value("expenseCategorySelect"),
    parcel: document.getElementById("isInstallmentCheckbox").checked,
    count: value("installmentCountInput"),
  };
}

// Categoria escolhida no dedo não muda mais sozinha com a descrição.
let expenseCategoryTouched = false;

function setExpenseCategory(category, touched = false) {
  expenseCategoryTouched = touched;
  setCategoryField("expenseCategorySelect", category);
}

// Escreveu "uber"? A categoria acompanha, até você escolher uma no dedo.
function guessWhileTyping(input) {
  if (expenseCategoryTouched || document.getElementById("expenseIdInput").value || input.value.trim().length < 3) return;
  const guess = guessExpenseCategory(input.value);
  if (guess !== "outros") setExpenseCategory(guess);
}

function openExpenseModal(id = null, presetDateIso = null) {
  const modal = document.getElementById("expenseModal");
  const title = document.getElementById("expenseModalTitle");
  const idInput = document.getElementById("expenseIdInput");
  const descInput = document.getElementById("expenseDescInput");
  const amountInput = document.getElementById("expenseAmountInput");
  const dateInput = document.getElementById("expenseDateInput");
  const isInstCheckbox = document.getElementById("isInstallmentCheckbox");
  const instGroupEl = document.getElementById("installmentCheckboxGroup");
  const deleteBtn = document.getElementById("deleteExpenseModalBtn");
  document.getElementById("expensePendingId").value = "";
  document.getElementById("expensePendingHint").hidden = true;

  if (id) {
    const item = db.transactions.find((t) => String(t.id) === String(id));
    if (!item) return;
    title.innerText = "✏️ Editar gasto";
    idInput.value = item.id;
    descInput.value = item.description;
    amountInput.value = formatMoneyInput(item.amount);
    setExpenseCategory(item.category);
    dateInput.value = item.date;
    instGroupEl.hidden = true;
    isInstCheckbox.checked = false;
    if (deleteBtn) deleteBtn.hidden = false;
  } else {
    title.innerText = "➕ Novo gasto";
    idInput.value = "";
    descInput.value = "";
    amountInput.value = "";
    setExpenseCategory("comida");
    dateInput.value = presetDateIso || toIsoDate();
    instGroupEl.hidden = false;
    isInstCheckbox.checked = false;
    if (deleteBtn) deleteBtn.hidden = true;
  }

  // Fechou sem querer no meio do preenchimento? Volta de onde parou.
  if (!id && !presetDateIso && expenseDraft) {
    amountInput.value = expenseDraft.amount;
    descInput.value = expenseDraft.desc;
    dateInput.value = expenseDraft.date;
    isInstCheckbox.checked = expenseDraft.parcel;
    document.getElementById("installmentCountInput").value = expenseDraft.count;
    setExpenseCategory(expenseDraft.category, true);
    const hint = document.getElementById("expensePendingHint");
    hint.textContent = "📝 Voltou de onde você parou.";
    hint.hidden = false;
  }
  expenseSaved = false;

  toggleInstallmentFields();
  openTobaModal(modal.id);
  setTimeout(() => amountInput.focus(), 100);
}

// Apaga na hora e deixa o "Desfazer" por uns segundos.
let undoExpense = null; // { item, index }
let undoTimer = null;

function deleteExpenseFromModal() {
  const id = document.getElementById("expenseIdInput").value;
  const index = db.transactions.findIndex((t) => String(t.id) === String(id));
  if (!id || index === -1) return;
  const item = db.transactions[index];
  if (!bankCommit(() => db.transactions.splice(index, 1))) return;
  closeTobaModal("expenseModal");
  tobaSaved(""); // o aviso com Desfazer já diz tudo
  undoExpense = { item, index };
  setText("undoText", `Apagou ${formatCurrency(item.amount)} · ${item.description}`);
  document.getElementById("undoBar").hidden = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, 7000);
}

function hideUndo() {
  clearTimeout(undoTimer);
  undoExpense = null;
  document.getElementById("undoBar").hidden = true;
}

function undoDeleteExpense() {
  if (!undoExpense) return;
  const { item, index } = undoExpense;
  if (bankCommit(() => db.transactions.splice(index, 0, item))) {
    hideUndo();
    tobaSaved("Voltou ✓");
  }
}

function toggleCard(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const open = card.classList.toggle("expanded");
  card.querySelector(".acc-header")?.setAttribute("aria-expanded", String(open));
}

function saveExpense() {
  const id = document.getElementById("expenseIdInput").value;
  const typedDesc = document.getElementById("expenseDescInput").value.trim();
  const rawAmount = getMoney("expenseAmountInput");
  const category = document.getElementById("expenseCategorySelect").value;
  const startDate = document.getElementById("expenseDateInput").value;
  const isInstallment = document.getElementById(
    "isInstallmentCheckbox",
  ).checked;
  const pendingId = document.getElementById("expensePendingId").value;

  if (rawAmount <= 0 || !startDate) {
    showPageMessage(rawAmount <= 0 ? "Faltou o valor do gasto." : "Faltou a data.", { title: "Quase lá", icon: "✍️" });
    return;
  }
  // Sem descrição, o gasto leva o nome da categoria
  const cat = getBankCategory(category);
  const desc = typedDesc || cat.short || cat.name;

  const saved = bankCommit(() => {
    if (isInstallment && !id) {
      const totalInstallments = Math.max(parseInt(document.getElementById("installmentCountInput").value, 10) || 2, 1);
      db.installments.push({
        id: Date.now().toString(),
        description: desc,
        totalAmount: rawAmount,
        totalInstallments,
        startDate,
        category,
      });
    } else if (id) {
      // Mantém campos extras do gasto (notifId, oldCategory)
      const index = db.transactions.findIndex((t) => String(t.id) === String(id));
      if (index !== -1) {
        db.transactions[index] = { ...db.transactions[index], id, description: desc, amount: rawAmount, category, date: startDate };
      }
    } else {
      const transaction = { id: Date.now().toString(), description: desc, amount: rawAmount, category, date: startDate };
      if (pendingId) transaction.notifId = pendingId; // veio da notificação (não entra duas vezes)
      db.transactions.push(transaction);
    }
  });
  if (!saved) return; // a folha fica aberta com tudo que foi digitado

  expenseSaved = true;
  closeTobaModal("expenseModal");
  if (!id && !isInstallment) tobaSaved(expenseSavedText(startDate));
  if (pendingId && !id) finishPendingLaunch(pendingId); // só tira da fila depois de gravar
}

// "Salvo ✓" que já responde quanto sobrou.
function expenseSavedText(date) {
  const summary = calcBankMonthSummary(db);
  if (!date.startsWith(summary.monthKey)) {
    const [y, m] = date.split("-").map(Number);
    return `Salvo em ${formatMonthYearLabel(y, m - 1)} ✓`;
  }
  if (summary.baseDailyBudget <= 0) return "Salvo ✓";
  return summary.todayAvailable > 0.005 ? `Salvo ✓ Ainda dá ${formatCurrency(summary.todayAvailable)} hoje` : "Salvo ✓ Por hoje já deu";
}

function openEditInstallmentModal(instId) {
  const inst = db.installments.find(
    (i) => String(i.id) === String(instId),
  );
  if (!inst) return;
  document.getElementById("editInstId").value = inst.id;
  document.getElementById("editInstDesc").value = inst.description;
  document.getElementById("editInstTotalAmount").value = formatMoneyInput(
    inst.totalAmount,
  );
  document.getElementById("editInstCount").value = inst.totalInstallments;
  document.getElementById("editInstStartDate").value = inst.startDate;
  setCategoryField("editInstCategory", inst.category);
  openTobaModal("editInstallmentModal");
}

function saveEditedInstallment() {
  const id = document.getElementById("editInstId").value;
  const inst = db.installments.find((i) => String(i.id) === String(id));
  if (!inst) return;
  const description = document.getElementById("editInstDesc").value.trim();
  const totalAmount = getMoney("editInstTotalAmount");
  const totalInstallments = parseInt(document.getElementById("editInstCount").value, 10) || 0;
  const startDate = document.getElementById("editInstStartDate").value;
  if (!description || totalAmount <= 0 || totalInstallments < 1 || !startDate) {
    showPageMessage("Confere o nome, o valor, o número de parcelas e a data.", { title: "Quase lá", icon: "✍️" });
    return;
  }
  const category = document.getElementById("editInstCategory").value;
  if (bankCommit(() => Object.assign(inst, { description, totalAmount, totalInstallments, startDate, category }))) {
    closeTobaModal("editInstallmentModal");
  }
}

async function deleteInstallmentFromEditModal() {
  const id = document.getElementById("editInstId").value;
  if (!id) return;
  const confirmed = await showPageMessage("Apaga a compra parcelada inteira (todas as parcelas, inclusive as que já passaram).", {
    title: "Apagar parcelamento?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!confirmed) return;
  if (bankCommit(() => { db.installments = db.installments.filter((i) => String(i.id) !== String(id)); })) {
    closeTobaModal("editInstallmentModal");
  }
}

function renderFixedExpenses() {
  const listContainer = document.getElementById("fixedExpensesList");
  const totalDisplay = document.getElementById("fixedTotalDisplay");
  if (!listContainer || !totalDisplay) return;

  listContainer.innerHTML = "";
  const expenses = db.config.fixedExpenses || [];
  const total = expenses.reduce((acc, item) => acc + item.amount, 0);
  totalDisplay.innerText = formatCurrency(total);

  if (expenses.length === 0) {
    listContainer.innerHTML = tobaEmpty(
      "🔄",
      "Nenhum gasto fixo ainda",
      "Aluguel, Spotify, academia... cadastre acima e o app divide por dia.",
    );
    return;
  }

  const now = new Date();
  const totalDaysInMonth = getDaysInMonth(
    now.getFullYear(),
    now.getMonth(),
  );

  listContainer.innerHTML = expenses
    .map((item) => {
      const dailyItemRate =
        totalDaysInMonth > 0 ? item.amount / totalDaysInMonth : 0;
      return `
        <div class="expense-item" role="button" tabindex="0" data-click="editFixedExpense" data-id="${escapeHtml(item.id)}">
          ${bankCategoryIcon(item.category)}
          <div class="expense-details">
            <span class="expense-desc">${escapeHtml(item.name)}</span>
            <span class="expense-meta">${formatCurrency(dailyItemRate)} por dia</span>
          </div>
          <span class="expense-amount-value">-${formatCurrency(item.amount)}</span>
        </div>`;
    })
    .join("");
}

function editFixedExpense(id) {
  const item = (db.config.fixedExpenses || []).find((e) => String(e.id) === String(id));
  if (!item) return;
  document.getElementById("editFixedId").value = item.id;
  document.getElementById("editFixedName").value = item.name;
  document.getElementById("editFixedAmount").value = formatMoneyInput(item.amount);
  setCategoryField("editFixedCategory", item.category);
  openTobaModal("editFixedModal");
}

function saveFixedExpense() {
  const id = document.getElementById("editFixedId").value;
  const item = (db.config.fixedExpenses || []).find((e) => String(e.id) === String(id));
  if (!item) return;
  const newName = document.getElementById("editFixedName").value.trim();
  const newAmount = getMoney("editFixedAmount");
  if (!newName || newAmount <= 0) {
    showPageMessage("Nome ou valor inválido!", { title: "Opa", icon: "🤨" });
    return;
  }
  const category = document.getElementById("editFixedCategory").value;
  if (bankCommit(() => Object.assign(item, { name: newName, amount: newAmount, category }))) closeTobaModal("editFixedModal");
}

function addFixedExpense() {
  const name = document.getElementById("fixedNameInput").value.trim();
  const amount = getMoney("fixedAmountInput");
  const category = document.getElementById("fixedCategorySelect").value;

  if (!name || amount <= 0) {
    showPageMessage("Informe o nome e um valor válido!", { title: "Quase lá", icon: "✍️" });
    return;
  }

  const ok = bankCommit(() => {
    if (!db.config.fixedExpenses) db.config.fixedExpenses = [];
    db.config.fixedExpenses.push({ id: Date.now().toString(), name, amount, category });
  });
  if (!ok) return;
  document.getElementById("fixedNameInput").value = "";
  document.getElementById("fixedAmountInput").value = "";
}

async function deleteFixedFromModal() {
  const id = document.getElementById("editFixedId").value;
  const confirmed = await showPageMessage("Os meses que já passaram continuam com ele no histórico.", {
    title: "Apagar gasto fixo?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!confirmed) return;
  if (bankCommit(() => { db.config.fixedExpenses = (db.config.fixedExpenses || []).filter((item) => String(item.id) !== String(id)); })) {
    closeTobaModal("editFixedModal");
  }
}

function renderHistory() {
  const container = document.getElementById("historyContainer");
  if (!container) return;
  // Redesenhar (editou um gasto) não fecha o mês que tava aberto
  const openCards = [...container.querySelectorAll(".acc-card.expanded")].map((card) => card.id);
  container.innerHTML = "";
  const currentMonthKey = getCurrentMonthKey();
  const monthKeysSet = new Set();

  db.transactions.forEach((t) => {
    if (t.date) monthKeysSet.add(t.date.slice(0, 7));
  });
  Object.keys(db.months).forEach((mKey) => monthKeysSet.add(mKey));

  const pastMonthKeys = Array.from(monthKeysSet)
    .filter((mKey) => mKey !== currentMonthKey)
    .sort((a, b) => b.localeCompare(a));

  if (pastMonthKeys.length === 0) {
    container.innerHTML = tobaEmpty(
      "📂",
      "Nenhum mês fechado ainda",
      "Quando o mês virar, o resumo dele fica guardado aqui.",
    );
    return;
  }

  pastMonthKeys.forEach((mKey) => {
    const [yearStr, monthStr] = mKey.split("-");
    const yearNum = parseInt(yearStr, 10);
    const monthIndex = parseInt(monthStr, 10) - 1;
    const monthFormatted = formatMonthYearLabel(yearNum, monthIndex);
    const mTransactions = db.transactions.filter(
      (t) => t.date && t.date.startsWith(mKey),
    );
    const mActiveInstallments = getActiveInstallmentsForMonth(mKey);
    const mFixedTotal = getFixedTotalForMonth(mKey);

    const totalSpent =
      mTransactions.reduce((acc, t) => acc + t.amount, 0) +
      mActiveInstallments.reduce((acc, p) => acc + p.amount, 0) +
      mFixedTotal;

    const dailyBudget =
      calcBankDailyBudget(db, mKey).value ||
      (db.months[currentMonthKey] || {}).dailyBudget ||
      0;
    // Mês do 1º uso conta só os dias usados, igual ele contava quando era o mês atual
    const monthlyBudget =
      dailyBudget * (getEffectiveDaysInMonth(yearNum, monthIndex) || getDaysInMonth(yearNum, monthIndex));
    const vaultBalance = monthlyBudget - totalSpent;

    const card = document.createElement("div");
    card.id = `historyCard-${mKey}`;
    const isOpen = openCards.includes(card.id);
    card.className = `acc-card${isOpen ? " expanded" : ""}`;
    card.innerHTML = `
      <button type="button" class="acc-header" data-click="toggleCard" data-target="historyCard-${mKey}" aria-expanded="${isOpen}">
        <span class="acc-title">📂 ${monthFormatted}</span>
        <span class="bank-card-side">
          <span class="bank-card-side-label">Cofre</span>
          <span class="bank-card-side-value ${vaultBalance >= 0 ? "text-green" : "text-red"}">${formatCurrency(vaultBalance)}</span>
        </span>
      </button>
      <div class="toba-stats history-stats">
        <div class="toba-stat">
          <span class="toba-stat-label">Gasto total</span>
          <span class="toba-stat-value">${formatCurrency(totalSpent)}</span>
        </div>
        <div class="toba-stat">
          <span class="toba-stat-label">Orçamento</span>
          <span class="toba-stat-value">${formatCurrency(monthlyBudget)}</span>
        </div>
      </div>
      <div class="acc-body">
        <div class="section-title is-first">📊 Categorias</div>
        <div id="catBars-${mKey}"></div>
        <div class="expense-filter-bar is-history" id="historyFilterBar-${mKey}" hidden></div>
        <div class="section-title">💸 Lançamentos <span class="acc-count" id="historyTransCount-${mKey}">0</span></div>
        <div class="expense-list" id="historyTransList-${mKey}"></div>
        <div class="section-title">💳 Parcelas <span class="acc-count" id="historyInstCount-${mKey}">0</span></div>
        <div class="expense-list" id="historyInstList-${mKey}"></div>
      </div>
    `;
    container.appendChild(card);
    renderHistoryMonthBody(mKey, mTransactions, mActiveInstallments);
  });
}

// v1.85: categorias + lançamentos + parcelas de um mês do histórico, com o
// filtro de categoria daquele mês (igual à tela inicial: soma as parcelas).
function renderHistoryMonthBody(mKey, mTransactions, mActiveInstallments) {
  const inFilter = (t) => getCleanCategory(t.category) === historyCategoryFilter[mKey];
  if (historyCategoryFilter[mKey] !== undefined && !mTransactions.some(inFilter) && !mActiveInstallments.some(inFilter)) {
    delete historyCategoryFilter[mKey];
  }
  const selected = historyCategoryFilter[mKey] ?? null;

  const combined = [...mTransactions];
  mActiveInstallments.forEach((p) =>
    combined.push({ category: p.category, amount: p.amount }),
  );
  // Mesma base da tela do mês: compras + parcelas, sem as contas fixas
  const buysTotal = combined.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  renderCategoryBars(combined, buysTotal, `catBars-${mKey}`, { month: mKey, selected });

  const filtered = selected === null ? mTransactions : mTransactions.filter(inFilter);
  const filteredInst = selected === null ? mActiveInstallments : mActiveInstallments.filter(inFilter);
  setText(`historyTransCount-${mKey}`, selected === null ? mTransactions.length : `${filtered.length}/${mTransactions.length}`);
  setText(`historyInstCount-${mKey}`, selected === null ? mActiveInstallments.length : `${filteredInst.length}/${mActiveInstallments.length}`);
  renderExpenseFilterBar(filtered, filteredInst, { barId: `historyFilterBar-${mKey}`, category: selected, month: mKey });

  const transList = document.getElementById(`historyTransList-${mKey}`);
  if (transList) {
    transList.innerHTML =
      mTransactions.length === 0
        ? tobaEmpty("🧾", "Nenhum gasto à vista", "", { compact: true })
        : filtered.length === 0
          ? tobaEmpty("🧾", "Só parcela nessa categoria", "Nenhuma compra à vista dela no mês.", { compact: true })
          : transactionListHtml(filtered);
  }

  const instList = document.getElementById(`historyInstList-${mKey}`);
  if (instList) {
    instList.innerHTML =
      mActiveInstallments.length === 0
        ? tobaEmpty("💳", "Nenhuma parcela", "", { compact: true })
        : filteredInst.length === 0
          ? tobaEmpty("💳", "Nenhuma parcela dessa categoria", "Só compra à vista nela esse mês.", { compact: true })
          : filteredInst.map(installmentItemHtml).join("");
  }
}

// Recalcula só o mês tocado (a sanfona continua aberta)
function refreshHistoryMonth(mKey) {
  const mTransactions = db.transactions.filter((t) => t.date && t.date.startsWith(mKey));
  const mActiveInstallments = getActiveInstallmentsForMonth(mKey);
  renderHistoryMonthBody(mKey, mTransactions, mActiveInstallments);
}

function filterHistoryCategory(el) {
  const mKey = el.dataset.month;
  const category = el.dataset.category;
  if (!mKey) return;
  if (historyCategoryFilter[mKey] === category) delete historyCategoryFilter[mKey];
  else historyCategoryFilter[mKey] = category;
  refreshHistoryMonth(mKey);
  if (historyCategoryFilter[mKey] === undefined) return;
  document.getElementById(`historyFilterBar-${mKey}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function toggleInstallmentFields() {
  const isChecked = document.getElementById(
    "isInstallmentCheckbox",
  ).checked;
  const container = document.getElementById("installmentFieldsContainer");
  const amountLabel = document.getElementById("amountLabel");

  container.hidden = !isChecked;
  if (isChecked) {
    amountLabel.innerText = "Quanto custou no TOTAL?";
    updateInstallmentPreview();
  } else {
    amountLabel.innerText = "Quanto foi?";
  }
  setText("expenseDateLabel", isChecked ? "Data da 1ª parcela" : "Quando foi?");
}

function updateInstallmentPreview() {
  const isChecked = document.getElementById(
    "isInstallmentCheckbox",
  ).checked;
  if (!isChecked) return;
  const totalAmount = getMoney("expenseAmountInput");
  const count =
    parseInt(
      document.getElementById("installmentCountInput").value,
      10,
    ) || 1;
  const parcelVal =
    totalAmount > 0 && count > 0 ? totalAmount / count : 0;
  document.getElementById("installmentCalcPreview").innerText =
    `Valor de cada parcela: ${formatCurrency(parcelVal)}`;
}

// Preenche os campos do Gastos dentro da ⚙️ antes de abrir.
function openGastosSettings() {
  const dailyInput = document.getElementById("dailyBudgetInput");
  const startDateInput = document.getElementById("startDateInput");
  const currentMonthKey = getCurrentMonthKey();

  const dailyB = (db.months[currentMonthKey] || {}).dailyBudget || 0;
  dailyInput.value = dailyB > 0 ? formatMoneyInput(dailyB) : "";
  startDateInput.value = db.config.startDate || toIsoDate();

  updateMonthlyProjection();
  refreshNativeAutoSection();
  document.getElementById("startDateHiddenArea").hidden = true;
  document.getElementById("startDateArrow").innerText = "🔒";
  openDataModal();
}

function toggleStartDateArea() {
  const area = document.getElementById("startDateHiddenArea");
  area.hidden = !area.hidden;
  document.getElementById("startDateArrow").innerText = area.hidden ? "🔒" : "🔓";
}

function updateMonthlyProjection() {
  const dailyVal = getMoney("dailyBudgetInput");
  const now = new Date();
  const effectiveDays = getEffectiveDaysInMonth(
    now.getFullYear(),
    now.getMonth(),
  );
  const monthlyTotal = dailyVal * effectiveDays;
  const monthFormatted = formatMonthYearLabel(
    now.getFullYear(),
    now.getMonth(),
  );
  document.getElementById("monthlyProjection").innerText =
    `Orçamento previsto de ${monthFormatted} (${effectiveDays} dias): ${formatCurrency(monthlyTotal)}`;
}

// v2.07: risquinho do ritmo na barra do card. O risco = onde o gasto total
// devia estar hoje pra fechar o mês no orçamento (ritmoHoje do bank-metrics).
// Passou do risco: o pedaço além dele fica listrado de vermelho.
function renderHeroPace(summary, percentGasto) {
  const barraEl = document.getElementById("heroProgressBar");
  const overEl = document.getElementById("heroProgressOver");
  const markEl = document.getElementById("heroPaceMark");
  const lineEl = document.getElementById("heroPaceLine");
  const budget = summary.grossMonthlyBudget;
  const fillPct = Math.min(percentGasto, 100);

  if (!(budget > 0) || summary.diasPassados <= 0) {
    // Sem orçamento (ou período nem começou): volta o semáforo antigo.
    markEl.hidden = true;
    lineEl.hidden = true;
    overEl.classList.remove("is-on");
    barraEl.style.background = percentGasto < 65 ? "#3fb950" : percentGasto < 85 ? "#d29922" : "#f85149";
    return;
  }

  const pacePct = Math.min(Math.max((summary.ritmoHoje / budget) * 100, 0), 100);
  // Centavo de diferença não conta como estouro.
  const isOver = summary.ritmoDiff > 0.005;

  markEl.hidden = false;
  markEl.style.left = `${pacePct}%`;
  lineEl.hidden = false;
  document.getElementById("heroPaceValue").innerText = formatCurrency(summary.ritmoHoje);

  if (percentGasto >= 100) {
    barraEl.style.background = "#f85149"; // Estourou o mês inteiro
  } else if (isOver) {
    barraEl.style.background = "#d29922"; // Até o risco = ok; além = listrado
  } else {
    barraEl.style.background = "#3fb950";
  }

  if (isOver && fillPct > pacePct) {
    overEl.style.left = `${pacePct}%`;
    overEl.style.width = `${fillPct - pacePct}%`;
    overEl.classList.add("is-on");
  } else {
    overEl.classList.remove("is-on");
  }
}

function openSobraHelp() {
  // Usa os números que o painel acabou de calcular.
  if (!window.dadosSobra) return;
  const d = window.dadosSobra;

  document.getElementById("detalhesMathSobra").innerHTML = `
    <div class="sobra-block kv-list">
      <div class="kv-row"><span>💰 Orçamento por dia</span><span>${formatCurrency(d.baseDailyBudget)}</span></div>
      <div class="kv-row"><span>🔒 Contas fixas por dia</span><span>-${formatCurrency(d.dailyFixedDeduction)}</span></div>
      <div class="kv-row"><span>💳 Parcelas por dia</span><span>-${formatCurrency(d.dailyInstallmentDeduction)}</span></div>
      <div class="kv-row is-total text-green"><span>👛 Cabe por dia</span><span>${formatCurrency(d.netDailyBudget)}</span></div>
    </div>

    <hr class="divider" />

    <div class="sobra-block kv-list">
      <div class="kv-row"><span>💸 Gastos à vista</span><span>${formatCurrency(d.monthlySpentVista)}</span></div>
      <div class="kv-row"><span>📅 Dias que passaram</span><span>${d.diasPassados}</span></div>
      <div class="kv-row"><span>📊 Média à vista</span><span>${formatCurrency(d.mediaDiariaVista)}/dia</span></div>
    </div>

    <div class="sobra-block sobra-facada">
      <div class="sobra-facada-title">🔪 A verdadeira facada diária</div>
      <div class="text-muted" style="font-size: 0.78rem; margin-top: 4px">À vista ${formatCurrency(d.mediaDiariaVista)} + fixos ${formatCurrency(d.dailyFixedDeduction)} + parcelas ${formatCurrency(d.dailyInstallmentDeduction)}</div>
      <div class="sobra-facada-total">${formatCurrency(d.mediaDiariaTotal)}/dia</div>
    </div>

    <div class="sobra-block kv-list">
      <div class="kv-row"><span>⏳ Dias pela frente</span><span>${d.diasRestantes}</span></div>
      <div class="kv-row"><span>🔮 À vista até o fim do mês</span><span>${formatCurrency(d.projecaoRestanteVista)}</span></div>
    </div>

    <hr class="divider" />

    <div class="sobra-block kv-list">
      <div class="kv-row"><span class="text-blue">💰 Orçamento do mês</span><span class="text-blue">${formatCurrency(d.grossMonthlyBudget)}</span></div>
      <div class="kv-row"><span>📉 À vista (real + previsto)</span><span>-${formatCurrency(d.monthlySpentVista + d.projecaoRestanteVista)}</span></div>
      <div class="kv-row"><span>💳 Parcelas do mês</span><span>-${formatCurrency(d.monthInstallmentsTotal)}</span></div>
      <div class="kv-row"><span>🔒 Contas fixas</span><span>-${formatCurrency(d.fixedTotal)}</span></div>
      <div class="kv-row is-total sobra-final ${d.sobraPrevista >= 0 ? "text-green" : "text-red"}"><span>Sobra prevista</span><span>${formatCurrency(d.sobraPrevista)}</span></div>
    </div>
    ${d.grossMonthlyBudget > 0 && d.diasPassados > 0 ? sobraPaceHelpHtml(d) : ""}
  `;
  openTobaModal("modalSobra");
}

// v2.07: explicação do risquinho da barra (ritmo do orçamento).
function sobraPaceHelpHtml(d) {
  const isOver = d.ritmoDiff > 0.005;
  const diffAbs = Math.abs(d.ritmoDiff);
  const verdict = isOver
    ? `<div class="kv-row is-total text-red"><span>🔥 Acima do ritmo</span><span>${formatCurrency(diffAbs)}</span></div>`
    : `<div class="kv-row is-total text-green"><span>😎 Abaixo do ritmo</span><span>${formatCurrency(diffAbs)}</span></div>`;
  const tip = isOver
    ? `Passou do risco = tá gastando mais rápido que o orçamento aguenta. O pedaço listrado de vermelho é o excesso. Pra voltar pro risco é segurar a onda: cada dia que passa o risco anda ${formatCurrency(d.netDailyBudget)} pra frente. Bora economizar, chefia 💸`
    : `Barra antes do risco = tá no ritmo, sobrando. Segue assim que o mês fecha no verde 😎`;
  return `
    <hr class="divider" />
    <div class="sobra-block sobra-pace">
      <div class="sobra-pace-title">📍 O risquinho branco da barra</div>
      <p>É onde a barra <b>devia estar hoje</b> se você tivesse gastado certinho no ritmo do orçamento. Fixos e parcelas já entram inteiros na barra desde o dia 1, então o risco também já nasce com eles; o resto anda o orçamento livre de cada dia (o mesmo que enche o 🐖 Cofre).</p>
    </div>
    <div class="sobra-block kv-list">
      <div class="kv-row"><span>🔒 Contas fixas</span><span>${formatCurrency(d.fixedTotal)}</span></div>
      <div class="kv-row"><span>💳 Parcelas do mês</span><span>${formatCurrency(d.monthInstallmentsTotal)}</span></div>
      <div class="kv-row"><span>💵 Livre ${formatCurrency(d.netDailyBudget)}/dia × ${d.diasPassados} ${d.diasPassados === 1 ? "dia" : "dias"}</span><span>${formatCurrency(d.netDailyBudget * d.diasPassados)}</span></div>
      <div class="kv-row is-total text-blue"><span>📍 Devia estar em</span><span>${formatCurrency(d.ritmoHoje)}</span></div>
      <div class="kv-row"><span>💸 Gastou de verdade</span><span>${formatCurrency(d.totalMonthlySpent)}</span></div>
      ${verdict}
    </div>
    <p class="text-muted" style="font-size: 0.78rem; margin: 8px 0 0; line-height: 1.4">${tip} Esse número é o mesmo do 🐖 Cofre do mês, só que com o sinal trocado. Toque na barra pra abrir esta explicação.</p>
  `;
}

// Redesenha a tela depois de cada gravação no banco.
function onBankDataSaved() {
  renderDashboard();
  if (document.getElementById("tabHistory")?.classList.contains("active"))
    renderHistory();
  if (document.getElementById("tabInstallments")?.classList.contains("active"))
    renderInstallments();
  if (document.getElementById("tabFixed")?.classList.contains("active"))
    renderFixedExpenses();
}

function saveDailyBudget(input) {
  const val = parseFloat(input.value.replace(/\./g, "").replace(",", ".")) || 0;
  setMonthBudget(val);
  updateMonthlyProjection();
  saveDatabase();
}

function saveStartDate(input) {
  db.config.startDate = input.value;
  updateMonthlyProjection();
  saveDatabase();
}

/* ---------------------------------------------------------------------
 * Gastos automáticos (só no app Android, TobaAndroid/): o app lê as
 * notificações de compra do banco/carteira e guarda numa fila. Desde v1.47
 * a fila vira "pendentes" pra você aprovar (até a v1.46 entrava sozinha).
 * O gasto lançado leva `notifId` (opcional) para nunca entrar duas vezes;
 * só sai da fila depois de gravar no banco ou de você descartar.
 * ------------------------------------------------------------------- */
const AUTO_CATEGORY_HINTS = [
  [/uber|99 ?app|99pop|cabify|taxi|estacion|estapar|zona azul|sem parar|conectcar|veloe|pedagio/, "uber"],
  [/posto|shell|ipiranga|petrobras|br mania|combust/, "combustivel"],
  [/ifood|ifd\*|rappi|restaurante|lanchonete|padaria|burger|pizza|cafe|mc ?donald|subway|outback/, "comida"],
  [/mercado|supermerc|atacad|assai|carrefour|pao de acucar|hortifruti|sacolao/, "mercado"],
  [/farmacia|drogaria|droga raia|drogasil|pague menos|panvel|clinica|laborat/, "saude"],
  [/netflix|spotify|prime video|amazon prime|disney|hbo|youtube|globoplay|deezer|icloud|google one/, "assinaturas"],
  [/steam|playstation|psn|xbox|nintendo|epic games|riot|blizzard|battle\.?net|jagex/, "games"],
  [/petz|cobasi|petshop|pet shop|veterin/, "pets"],
  [/renner|riachuelo|c&a|zara|shein|centauro|netshoes|hering/, "roupas"],
  [/tarifa|anuidade|juros|multa|iof/, "taxas"],
];

function plainText(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

// Mesma loja de antes → mesma categoria. Senão, palpite pelo nome; senão "outros".
function guessExpenseCategory(description) {
  const key = plainText(description);
  for (let i = db.transactions.length - 1; i >= 0; i--) {
    const t = db.transactions[i];
    if (BANK_CATEGORIES[t.category] && plainText(t.description) === key) return t.category;
  }
  const hint = AUTO_CATEGORY_HINTS.find(([pattern]) => pattern.test(key));
  return hint ? hint[1] : "outros";
}

/* ---------------------------------------------------------------------
 * Compras pendentes (desde v1.47): a fila do app Android NÃO entra mais
 * sozinha no mês. Fica num card "🤖 N compras esperando você" e você lança
 * (editando antes, se quiser) ou descarta. A fila do app é o único lugar
 * onde a pendente mora (nada novo no TOBA_BANK_DB): só sai de lá com
 * ackPurchases DEPOIS de gravar o gasto (com notifId) ou de você descartar.
 * Funciona com o APK antigo (sem raw/old nos itens). O que já tem gasto com
 * o mesmo notifId é tirado da fila sozinho (lançado antes, não repete).
 * ------------------------------------------------------------------- */
let nativePending = [];

// v1.95/v1.96: nome e categoria ajustados na própria lista (✏️ Ajustar nome,
// 🏷️ Ajustar categoria). Ficam só na memória da página (id da pendente ->
// valor) até lançar; a pendente continua morando só na fila do app. O
// lançado ensina o palpite da próxima compra na mesma loja (guessExpenseCategory).
const pendingCategoryPick = {};
const pendingNamePick = {};
let pendingNameEditing = "";
// v2.06: 💳 Compra parcelada? (id da pendente -> nº de parcelas; 0 = à vista).
// Lançada parcelada vira item de db.installments (com notifId, igual o gasto).
const pendingParcelPick = {};
let pendingParcelOpen = "";
const PENDING_PARCEL_CHOICES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// "em 3x" / "3 parcelas" no texto da notificação = palpite de parcelado.
function guessPendingParcels(raw) {
  const m = plainText(raw).match(/\bem\s*(\d{1,2})\s*x\b|\b(\d{1,2})\s*parcelas\b/);
  const n = m ? parseInt(m[1] || m[2], 10) : 0;
  return n >= 2 && n <= 24 ? n : 0;
}

function pendingParcels(p) {
  return Object.prototype.hasOwnProperty.call(pendingParcelPick, p.id) ? pendingParcelPick[p.id] : guessPendingParcels(p.raw);
}

// Já lançada (gasto ou parcelada) com esse id da notificação?
function pendingAlreadySaved(id) {
  return db.transactions.some((t) => String(t.notifId) === id) || (db.installments || []).some((i) => String(i.notifId) === id);
}

// O que a pendente vira no banco: gasto à vista ou compra parcelada (valor = total da compra).
function pendingRecord(p, recordId) {
  const n = pendingParcels(p);
  if (n >= 2) {
    return { list: "installments", item: { id: recordId, description: p.desc, totalAmount: p.amount, totalInstallments: n, startDate: p.date, category: p.category, notifId: p.id } };
  }
  return { list: "transactions", item: { id: recordId, description: p.desc, amount: p.amount, category: p.category, date: p.date, notifId: p.id } };
}

// Grava várias pendentes de uma vez; se o salvar falhar, desfaz e tudo fica na fila.
function savePendingRecords(items) {
  const baseId = Date.now();
  const recs = items.map((p, i) => pendingRecord(p, (baseId + i).toString()));
  if (!db.installments) db.installments = [];
  recs.forEach((r) => db[r.list].push(r.item));
  if (!saveDatabase({ silent: true })) {
    const added = recs.map((r) => r.item);
    db.transactions = db.transactions.filter((t) => !added.includes(t));
    db.installments = db.installments.filter((t) => !added.includes(t));
    return false;
  }
  TOBA_NATIVE.ackPurchases(JSON.stringify(items.map((p) => p.id)));
  items.forEach((p) => {
    delete pendingCategoryPick[p.id];
    delete pendingNamePick[p.id];
    delete pendingParcelPick[p.id];
  });
  return true;
}

// Lê a fila do app, tira o lixo e o que já foi lançado; devolve as pendentes.
function readNativePending() {
  if (!TOBA_NATIVE || !isDbLoaded) return [];
  let raw;
  try {
    raw = JSON.parse(TOBA_NATIVE.getPendingPurchases() || "[]");
  } catch (err) {
    console.error("Fila de compras do app ilegível:", err);
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const drop = [];
  const list = [];
  raw.forEach((p) => {
    const id = String(p?.id || "");
    const amount = Math.round((Number(p?.amount) || 0) * 100) / 100;
    if (!id) return;
    if (amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.date))) {
      drop.push(id); // lixo
      return;
    }
    if (pendingAlreadySaved(id)) {
      drop.push(id); // já lançado numa abertura anterior
      return;
    }
    const orig = String(p.desc || "Compra no cartão").slice(0, 60);
    const desc = pendingNamePick[id] || orig;
    list.push({
      id, amount, desc, orig, date: p.date,
      app: String(p.app || ""),
      raw: String(p.raw || ""),
      old: p.old === true,
      category: BANK_CATEGORIES[pendingCategoryPick[id]] ? pendingCategoryPick[id] : guessExpenseCategory(desc),
    });
  });
  if (drop.length) TOBA_NATIVE.ackPurchases(JSON.stringify(drop));
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

// Mesmo valor + mesma loja + mesmo dia já lançado (ou em outra pendente): avisa, não bloqueia.
function findPendingTwin(p) {
  const same = (amount, desc, date) => Math.abs(amount - p.amount) < 0.005 && date === p.date && plainText(desc) === plainText(p.desc);
  if (db.transactions.some((t) => same(Number(t.amount) || 0, t.description, t.date))) return "já tem um gasto igual nesse dia";
  if (nativePending.some((o) => o.id !== p.id && same(o.amount, o.desc, o.date))) return "tem outra pendente igual";
  return "";
}

function refreshPendingPurchases() {
  nativePending = readNativePending();
  renderPendingCard();
  if (document.getElementById("pendingModal")?.classList.contains("active")) renderPendingList();
}

function renderPendingCard() {
  const box = document.getElementById("pendingPurchases");
  if (!box) return;
  const n = nativePending.length;
  if (!n) {
    box.innerHTML = "";
    return;
  }
  const total = nativePending.reduce((sum, p) => sum + p.amount, 0);
  box.innerHTML = `
    <button type="button" class="pending-card" data-click="openPendingPurchases">
      <span class="pending-card-icon">🤖<span class="pending-badge">${n}</span></span>
      <span class="pending-card-text">
        <strong>${n === 1 ? "1 compra do cartão esperando você" : `${n} compras do cartão esperando você`}</strong>
        <span>${formatCurrency(total)} no total · toque pra lançar ou descartar</span>
      </span>
      <span class="toba-hub-chevron">›</span>
    </button>`;
}

function renderPendingList() {
  const list = document.getElementById("pendingList");
  const n = nativePending.length;
  document.getElementById("pendingModalTitle").textContent = n ? `🤖 ${n} ${n === 1 ? "compra" : "compras"} pra aprovar` : "🤖 Compras pra aprovar";
  document.getElementById("pendingFooter").hidden = n < 2;
  document.getElementById("pendingAllBtn").textContent = `✅ Lançar todas (${formatCurrency(nativePending.reduce((s, p) => s + p.amount, 0))})`;
  if (!n) {
    list.innerHTML = tobaEmpty("🧘", "Nada esperando", "Todas as compras lidas já foram lançadas ou descartadas.", { compact: true });
    return;
  }
  list.innerHTML = nativePending.map((p) => {
    const twin = findPendingTwin(p);
    const cat = getBankCategory(p.category);
    const id = escapeHtml(p.id);
    const name = pendingNameEditing === p.id
      ? `<div class="pending-name-edit">
          <input type="text" class="form-control pending-name-input" id="pendingNameInput" maxlength="60" value="${escapeHtml(p.desc)}" data-change="savePendingName" data-id="${id}" enterkeyhint="done" autocomplete="off" />
          <button type="button" class="btn btn-primary pending-name-ok" data-click="savePendingName" data-id="${id}">✓</button>
        </div>`
      : `<button type="button" class="pending-cat-btn" data-click="editPendingName" data-id="${id}">
          <span class="pending-cat pending-name">${escapeHtml(p.desc)}</span>
          <span class="pending-cat-edit">✏️ Ajustar nome</span>
        </button>`;
    return `
      <div class="pending-item">
        <div class="pending-head">
          <strong>${formatCurrency(p.amount)}</strong>
          <span>${isoToBrDate(p.date)}${p.app ? ` · ${escapeHtml(p.app)}` : ""}</span>
        </div>
        ${name}
        <button type="button" class="pending-cat-btn" data-click="morePendingCategories" data-id="${id}">
          <span class="pending-cat">${cat.emoji} ${escapeHtml(cat.name)}</span>
          <span class="pending-cat-edit">🏷️ Ajustar categoria</span>
        </button>
        ${pendingParcelHtml(p)}
        ${p.old ? '<div class="pending-flag">⏳ Notificação antiga reenviada pelo app. Confere se não é repetida.</div>' : ""}
        ${twin ? `<div class="pending-flag">⚠️ Parece repetida: ${twin}.</div>` : ""}
        ${p.raw ? `<details class="pending-raw"><summary>Texto da notificação</summary><p>${escapeHtml(p.raw)}</p></details>` : ""}
        <div class="pending-actions">
          <button type="button" class="btn btn-secondary" data-click="discardPending" data-id="${id}">❌ Descartar</button>
          <button type="button" class="btn btn-primary" data-click="launchPending" data-id="${id}">✅ Lançar</button>
        </div>
      </div>`;
  }).join("");
  const input = document.getElementById("pendingNameInput");
  if (input) {
    input.focus();
    input.select();
  }
}

// 💳 Compra parcelada?: botão que abre os chips 2x…12x (tocar no escolhido de novo = à vista).
function pendingParcelHtml(p) {
  const id = escapeHtml(p.id);
  const n = pendingParcels(p);
  const open = pendingParcelOpen === p.id;
  const label = n >= 2 ? `💳 ${n}x de ${formatCurrency(p.amount / n)}` : "💳 À vista";
  const chips = open ? `
        <div class="pending-parcel-chips">
          <button type="button" class="pending-chip${n < 2 ? " is-on" : ""}" data-click="pickPendingParcels" data-id="${id}" data-n="0">À vista</button>
          ${PENDING_PARCEL_CHOICES.map((c) => `<button type="button" class="pending-chip${c === n ? " is-on" : ""}" data-click="pickPendingParcels" data-id="${id}" data-n="${c}">${c}x</button>`).join("")}
        </div>
        <p class="pending-parcel-hint">O valor da notificação é o total: ele é dividido nas parcelas, a 1ª no mês da compra.</p>` : "";
  return `
        <button type="button" class="pending-cat-btn${n >= 2 ? " is-parcel" : ""}${open ? " is-open" : ""}" data-click="togglePendingParcels" data-id="${id}">
          <span class="pending-cat">${label}</span>
          <span class="pending-cat-edit">${open ? "Fechar ▴" : "Compra parcelada?"}</span>
        </button>${chips}`;
}

function togglePendingParcels(el) {
  pendingParcelOpen = pendingParcelOpen === el.dataset.id ? "" : el.dataset.id;
  renderPendingList();
}

function pickPendingParcels(el) {
  const n = parseInt(el.dataset.n, 10) || 0;
  pendingParcelPick[el.dataset.id] = n >= 2 ? n : 0;
  pendingParcelOpen = "";
  renderPendingList();
}

// Troca a categoria de uma pendente. As outras da mesma loja que você ainda
// não ajustou vão junto (4 compras no mesmo mercado = 1 toque).
function setPendingCategory(id, category) {
  const p = nativePending.find((item) => item.id === id);
  if (!p || !BANK_CATEGORIES[category]) return;
  const key = plainText(p.orig);
  let others = 0;
  nativePending.forEach((o) => {
    if (o.id === id || (!pendingCategoryPick[o.id] && plainText(o.orig) === key)) {
      if (o.id !== id && o.category !== category) others++;
      o.category = category;
      pendingCategoryPick[o.id] = category;
    }
  });
  renderPendingList();
  const cat = getBankCategory(category);
  tobaToast(others ? `${cat.emoji} ${cat.name} (+${others} da mesma loja)` : `${cat.emoji} ${cat.name}`);
}

// 🏷️ Ajustar categoria: abre direto a gaveta completa de categorias.
function morePendingCategories(el) {
  const p = nativePending.find((item) => item.id === el.dataset.id);
  if (!p) return;
  openCategoryPickerFor(p.category, (category) => setPendingCategory(p.id, category));
}

// ✏️ Ajustar nome: vira campo de texto ali mesmo.
function editPendingName(el) {
  pendingNameEditing = el.dataset.id;
  renderPendingList();
}

// Grava o nome novo (na memória). As outras da mesma loja que você ainda não
// renomeou vão junto; categoria não ajustada ganha o palpite do nome novo.
function savePendingName(el, event) {
  const id = el.dataset.id;
  // Saiu do campo tocando noutro botão (ex.: ✅ Lançar): redesenha depois do toque, senão ele se perde.
  const redraw = () => (event?.type === "change" ? setTimeout(renderPendingList, 250) : renderPendingList());
  if (pendingNameEditing !== id) return; // Enter + ✓ chegam os dois: só o 1º vale
  const input = document.getElementById("pendingNameInput");
  const p = nativePending.find((item) => item.id === id);
  pendingNameEditing = "";
  const name = String(input?.value || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!p || !name || name === p.desc) {
    redraw();
    return;
  }
  const key = plainText(p.orig);
  nativePending.forEach((o) => {
    if (o.id !== id && (pendingNamePick[o.id] || plainText(o.orig) !== key)) return;
    o.desc = name;
    pendingNamePick[o.id] = name;
    if (!pendingCategoryPick[o.id]) o.category = guessExpenseCategory(name);
  });
  redraw();
}

function openPendingPurchases() {
  pendingNameEditing = "";
  pendingParcelOpen = "";
  refreshPendingPurchases();
  renderPendingList();
  openTobaModal("pendingModal");
}

// ✅ Lançar: grava direto com o nome e a categoria que estão na lista (v1.96;
// antes abria o formulário). Só tira da fila depois de gravar.
function launchPending(el) {
  const p = nativePending.find((item) => item.id === el.dataset.id);
  if (!p || !TOBA_NATIVE) return;
  if (pendingNameEditing === p.id) {
    const typed = String(document.getElementById("pendingNameInput")?.value || "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (typed) p.desc = typed;
    pendingNameEditing = "";
  }
  if (pendingAlreadySaved(p.id)) return; // toque duplo
  const n = pendingParcels(p);
  if (!savePendingRecords([p])) return; // fica na fila
  pendingParcelOpen = "";
  refreshPendingPurchases();
  renderPendingList();
  const cat = getBankCategory(p.category);
  tobaToast(`✅ ${formatCurrency(p.amount)}${n >= 2 ? ` em ${n}x` : ""} · ${p.desc} (${cat.emoji} ${cat.short || cat.name})`);
  if (!nativePending.length) closeTobaModal("pendingModal");
}

// Chamado pelo saveExpense quando o gasto veio de uma pendente.
function finishPendingLaunch(pendingId) {
  TOBA_NATIVE?.ackPurchases(JSON.stringify([pendingId]));
  refreshPendingPurchases();
  if (nativePending.length) setTimeout(() => openPendingPurchases(), 300);
}

async function discardPending(el) {
  const p = nativePending.find((item) => item.id === el.dataset.id);
  if (!p || !TOBA_NATIVE) return;
  const ok = await showPageMessage(`${formatCurrency(p.amount)} · ${p.desc} (${isoToBrDate(p.date)}) sai da lista e não volta mais.`, {
    title: "Descartar essa?", icon: "❌", confirm: true, confirmLabel: "Descartar",
  });
  if (!ok) return;
  TOBA_NATIVE.ackPurchases(JSON.stringify([p.id]));
  refreshPendingPurchases();
  tobaToast("❌ Descartada");
  if (nativePending.length) openPendingPurchases();
}

async function launchAllPending() {
  if (!nativePending.length) return;
  const items = [...nativePending];
  const total = items.reduce((s, p) => s + p.amount, 0);
  const parcelled = items.filter((p) => pendingParcels(p) >= 2).length;
  const ok = await showPageMessage(`${items.length} compras (${formatCurrency(total)}) entram com a categoria que está em cada uma${parcelled ? ` (${parcelled} parcelada${parcelled > 1 ? "s" : ""})` : ""}. Dá pra editar cada uma depois no histórico.`, {
    title: "Lançar todas?", icon: "✅", confirm: true, confirmLabel: "Lançar todas",
  });
  if (!ok) return;
  if (!savePendingRecords(items)) return; // fica tudo na fila
  closeTobaModal("pendingModal");
  refreshPendingPurchases();
  tobaToast(`✅ ${items.length} gastos lançados`);
}

const PURCHASE_LOG_STATUS = {
  detectada: "📥 Foi pras pendentes",
  ignorada: "🙈 Ignorada",
  repetida: "♻️ Repetida",
  fora: "🚫 App fora da lista",
};

function refreshNativeAutoSection() {
  const section = document.getElementById("nativeAutoSection");
  if (!section || !TOBA_NATIVE) return;
  section.hidden = false;
  const ok = TOBA_NATIVE.hasNotificationAccess();
  document.getElementById("nativeAccessDesc").textContent = ok
    ? "✅ Ligado: compras no cartão esperam seu ok"
    : "Desligado: toque para dar acesso";
  document.getElementById("nativeRestrictedBtn").hidden = ok;
}

async function openNativeAccess() {
  if (!TOBA_NATIVE) return;
  const go = await showPageMessage(
    "Na próxima tela, ligue o Toba em \"Acesso a notificações\". Ele só guarda notificações com R$ dos apps de banco e carteira, e nada sai do celular.\n\nSe a opção estiver cinza (\"configuração restrita\"), volte aqui e toque em ⚠️ Liberar configuração restrita.",
    { title: "Ler notificações de compra", icon: "🤖", confirm: true, confirmLabel: "Abrir", danger: false },
  );
  if (go) TOBA_NATIVE.openNotificationAccess();
}

function openPurchaseLog() {
  if (!TOBA_NATIVE) return;
  let log = [];
  try {
    log = JSON.parse(TOBA_NATIVE.getPurchaseLog() || "[]");
  } catch (err) {
    log = [];
  }
  const list = document.getElementById("purchaseLogList");
  if (!log.length) {
    list.innerHTML = tobaEmpty("🧾", "Nada lido ainda", "Faça uma compra no cartão e volte aqui.");
  } else {
    list.innerHTML = log
      .map((e) => {
        const when = new Date(Number(e.at) || 0);
        const time = `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
        const status = PURCHASE_LOG_STATUS[e.status] || escapeHtml(e.status);
        const reason = e.reason ? ` · ${escapeHtml(e.reason)}` : "";
        const allow = e.status === "fora"
          ? `<button type="button" class="chip-btn" data-click="allowNativeApp" data-pkg="${escapeHtml(e.pkg)}">Ler este app</button>`
          : "";
        return `
          <div class="purchase-log-item">
            <div class="purchase-log-head"><b>${escapeHtml(e.app || e.pkg)}</b><span>${isoToBrDate(toIsoDate(when))} ${time}</span></div>
            <div class="purchase-log-raw">${escapeHtml(e.raw)}</div>
            <div class="purchase-log-foot"><span>${status}${reason}</span>${allow}</div>
          </div>`;
      })
      .join("");
  }
  openTobaModal("purchaseLogModal");
}

// Texto puro do log, pra colar no WhatsApp / mandar pro suporte
async function copyPurchaseLog() {
  let log = [];
  try {
    log = JSON.parse(TOBA_NATIVE?.getPurchaseLog() || "[]");
  } catch (err) {
    log = [];
  }
  const fmt = (ms) => {
    const d = new Date(Number(ms) || 0);
    return `${isoToBrDate(toIsoDate(d))} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const text = log.map((e) => [
    `[${fmt(e.at)}]${e.when && Math.abs(Number(e.when) - Number(e.at)) > 60000 ? ` (compra: ${fmt(e.when)})` : ""} ${e.app || e.pkg} (${e.pkg})`,
    `  ${e.raw}`,
    `  → ${e.status}${e.reason ? ` · ${e.reason}` : ""}${e.amount ? ` · R$ ${e.amount} · ${e.desc || ""}` : ""}`,
  ].join("\n")).join("\n\n") || "(log vazio)";
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Copiado! Cola onde quiser");
  } catch (err) {
    showPageMessage(text, { title: "Copie o texto abaixo", icon: "📋" });
  }
}

function allowNativeApp(el) {
  if (!TOBA_NATIVE) return;
  TOBA_NATIVE.allowApp(el.dataset.pkg);
  el.replaceWith(document.createTextNode("✓ Liberado: as próximas entram"));
}

// O app chama ao voltar para a frente (compras feitas com o app fechado).
window.onTobaAppResume = () => {
  refreshPendingPurchases();
  refreshNativeAutoSection();
};

tobaActions({
  openNativeAccess,
  openNativeRestricted: () => TOBA_NATIVE && TOBA_NATIVE.openAppInfo(),
  openPurchaseLog,
  copyPurchaseLog,
  allowNativeApp,
  openPendingPurchases,
  launchPending,
  discardPending,
  morePendingCategories,
  editPendingName,
  savePendingName,
  togglePendingParcels,
  pickPendingParcels,
  launchAllPending,
  openExpenseReminder: () =>
    tobaOpenReminder({
      id: "gastos",
      title: "💸 Toba Bank",
      message: "Gastou algo hoje? Põe no Toba!",
      times: ["08:00", "14:00", "22:00"],
      days: ["MO", "TU", "WE", "TH", "FR", "SA", "SU"],
    }),
  newExpense: () => openExpenseModal(),
  editExpense: (el) => openExpenseModal(el.dataset.id),
  editInstallment: (el) => openEditInstallmentModal(el.dataset.id),
  editFixedExpense: (el) => editFixedExpense(el.dataset.id),
  switchTab: (el) => switchTab(el.dataset.tab),
  toggleCard: (el) => toggleCard(el.dataset.target),
  filterExpenseCategory,
  clearExpenseFilter: () => {
    expenseCategoryFilter = null;
    renderDashboard();
  },
  filterHistoryCategory,
  clearHistoryFilter: (el) => {
    delete historyCategoryFilter[el.dataset.month];
    refreshHistoryMonth(el.dataset.month);
  },
  openSobraHelp,
  openSettings: openGastosSettings,
  toggleStartDateArea,
  saveDailyBudget,
  saveStartDate,
  previewBudget,
  editBudget,
  cancelBudget,
  saveBudgetAsk,
  keepBudget,
  pickWalletDay,
  guessWhileTyping,
  pickExpenseCategory: () => openCategoryPickerFor(document.getElementById("expenseCategorySelect").value, (id) => setExpenseCategory(id, true)),
  undoDeleteExpense,
  saveExpense,
  deleteExpenseFromModal,
  saveEditedInstallment,
  deleteInstallmentFromEditModal,
  saveFixedExpense,
  deleteFixedFromModal,
  addFixedExpense,
  toggleInstallmentFields,
  updateInstallmentPreview,
});

document.addEventListener("DOMContentLoaded", () => {
  loadDatabase();
  renderDashboard();
  document.getElementById("expenseModal").addEventListener("toba:close", keepExpenseDraft);
  // O "+ Gasto" de baixo aparece quando o do cabeçalho some da tela
  new IntersectionObserver(([entry]) => {
    document.getElementById("floatingAdd").hidden = entry.isIntersecting;
  }).observe(document.querySelector(".toba-add-btn"));

  // Atalho do portal: TobaBank-Gastos.html?action=add_expense
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("action") === "add_expense") {
    openExpenseModal(null, /^\d{4}-\d{2}-\d{2}$/.test(urlParams.get("data") || "") ? urlParams.get("data") : null);
    // v2.94: outro app do Toba pode mandar o gasto pronto (?nome=&valor=&data=&cat=). Só preenche: gravar é no Salvar
    if (urlParams.get("nome")) document.getElementById("expenseDescInput").value = urlParams.get("nome").slice(0, 60);
    if (Number(urlParams.get("valor")) > 0) document.getElementById("expenseAmountInput").value = formatMoneyInput(Number(urlParams.get("valor")));
    if (urlParams.get("cat")) setExpenseCategory(urlParams.get("cat"), true);
    window.history.replaceState({}, document.title, window.location.pathname);
  }
  refreshPendingPurchases();
  // Tocou na notificação "💸 R$ X" do app: abre direto as pendentes
  if (urlParams.get("pending") === "1") {
    window.history.replaceState({}, document.title, window.location.pathname);
    if (nativePending.length) openPendingPurchases();
  }
});
