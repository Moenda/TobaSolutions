/* =====================================================================
 * Portal Toba Solutions (index.html)
 * - Depende de toba-common.js, de TobaBank/js/bank-metrics.js (o card do
 *   Bank usa o MESMO cálculo da tela de Gastos: calcBankMonthSummary) e de
 *   TobaHealth/js/health-metrics.js (card do Health), de toba-player.js
 *   (card do Perfil do jogador no topo) e de TobaRoutine/js/routine-metrics.js
 *   + routine-alerts.js (card do Routine e avisos das tarefas) e de
 *   TobaKitchen/js/kitchen-recipes.js (linha do card do Kitchen) e de
 *   TobaRacing/js/racing-metrics.js (linha do card do Racing, desde v1.51) e de
 *   TobaDiet/js/diet-foods.js + diet-metrics.js (linha do card do Ozemtoba, v2.58).
 * - Preferências de UI: "toba_modules_config" (ordem/visibilidade dos
 *   cards), "toba_bank_card_config" (o que o card do Bank mostra),
 *   "toba_health_card_config" (o que o card do Health mostra),
 *   "toba_routine_card_config" (o que o card do Routine mostra, desde v1.43).
 * - Backup GERAL: { "<chave localStorage>": "<valor como TEXTO>" }.
 *   Não mude o formato: backups antigos precisam continuar restaurando.
 * ===================================================================== */
const MODULES_KEY = "toba_modules_config";
const BANK_CARD_KEY = "toba_bank_card_config";
const HEALTH_CARD_KEY = "toba_health_card_config";
const ROUTINE_CARD_KEY = "toba_routine_card_config";

const BANK_CARD_DEFAULTS = {
  type: "personalizado",
  orcamento: true,
  cofre: true,
  gastos: true,
  sobra: true,
  addGasto: true,
  privacy: false,
};

// Números que dá pra ligar no card do Health. A key é o que fica salvo em
// toba_health_card_config.metrics: não renomeie; número novo = item novo.
// v2.17: app "fit" = número dos treinos, que aparece no card do 🏋️ Toba Fit
// (mesma config salva, mesmas chavinhas: só mudou de card).
const HEALTH_CARD_METRICS = [
  { key: "peso", label: "⚖️ Peso atual", on: true },
  { key: "pesoMes", label: "📉 Peso no mês", on: true },
  { key: "treinos", label: "🏋️ Treinos no mês", on: true, app: "fit" },
  { key: "km", label: "📍 Km no mês", on: true, app: "fit" },
  { key: "semana", label: "📅 Treinos na semana", on: false, app: "fit" },
  { key: "kcal", label: "🔥 Calorias no mês", on: false, app: "fit" },
  { key: "minutos", label: "⏱️ Tempo treinado no mês", on: false, app: "fit" },
  { key: "saitama", label: "👊 Reps do Saitama no mês", on: false, app: "fit" },
  { key: "gordura", label: "🧈 Gordura (última pesagem)", on: false },
];
const isFitMetric = (m) => m.app === "fit";

const HEALTH_CARD_DEFAULTS = {
  type: "personalizado",
  metrics: Object.fromEntries(HEALTH_CARD_METRICS.map((m) => [m.key, m.on])),
  links: true,
  privacy: false,
};

// Números do card do Routine (desde v1.43). Mesma regra do Health: a key é
// gravada em toba_routine_card_config.metrics, número novo = item novo.
const ROUTINE_CARD_METRICS = [
  { key: "hoje", label: "✅ Tarefas de hoje", on: true },
  { key: "livreSemana", label: "🆓 Tempo livre na semana", on: true },
  { key: "mes", label: "📆 Tarefas feitas no mês", on: true },
  { key: "tasks", label: "🛠️ Tasks em aberto", on: true },
  { key: "livreHoje", label: "⏳ Tempo livre hoje", on: false },
  { key: "semana", label: "📅 Feitas na semana", on: false },
  { key: "amanha", label: "🌅 Agendadas pra amanhã", on: false },
  { key: "atrasadas", label: "⏰ Atrasadas", on: false },
  { key: "streak", label: "🔥 Maior sequência", on: false },
  { key: "xp", label: "⭐ XP da rotina no mês", on: false },
];

const ROUTINE_CARD_DEFAULTS = {
  type: "personalizado",
  metrics: Object.fromEntries(ROUTINE_CARD_METRICS.map((m) => [m.key, m.on])),
  links: true,
  todayList: false, // v1.48: lista das tarefas de hoje no card (marca dali)
};
const ROUTINE_CARD_LIST_MAX = 8;

// Cada item guarda a referência do <a> original: reordenar só move o nó.
let portalCards = [];

/* ---------------------------------------------------------------------
 * Ordem e visibilidade dos cards
 * ------------------------------------------------------------------- */
function loadPortalCards() {
  const grid = document.getElementById("modulesGrid");
  portalCards = [...grid.querySelectorAll(".app-card")].map((card) => ({
    id: card.dataset.id,
    title: card.querySelector(".app-title").textContent,
    icon: card.querySelector(".app-icon").textContent,
    visible: true,
    element: card,
  }));

  const saved = localStorage.getItem(MODULES_KEY);
  if (!saved) return;
  try {
    const parsed = JSON.parse(saved);
    const ordered = [];
    // Aplica a ordem salva aos apps que ainda existem. App novo (ex.: 🏋️ Toba Fit
    // na v2.17) entra logo depois do card que vem antes dele no index.html
    // (o Fit nasce do lado do Health); sem vizinho salvo, vai pro fim.
    const dom = portalCards.slice();
    parsed.forEach((item) => {
      const found = portalCards.find((c) => c.id === item.id);
      if (found && !ordered.includes(found)) {
        found.visible = item.visible;
        ordered.push(found);
      }
    });
    dom.forEach((c, i) => {
      if (ordered.includes(c)) return;
      const prev = i > 0 ? ordered.indexOf(dom[i - 1]) : -1;
      if (prev >= 0) ordered.splice(prev + 1, 0, c);
      else ordered.push(c);
    });
    portalCards = ordered;
  } catch (e) {
    console.error("Erro ao ler a ordem dos apps", e);
  }
}

function savePortalCards() {
  try {
    localStorage.setItem(
      MODULES_KEY,
      JSON.stringify(portalCards.map((c) => ({ id: c.id, visible: c.visible }))),
    );
    tobaSaved();
  } catch (e) {
    showPageMessage("A memória do navegador encheu e a ordem não foi salva.", { title: "Não salvou", icon: "💾" });
  }
}

function applyPortalCards(draw = true) {
  const grid = document.getElementById("modulesGrid");
  portalCards.forEach((c) => {
    grid.appendChild(c.element);
    c.element.hidden = !c.visible;
  });
  if (draw && typeof renderPortalViews === "function") renderPortalViews();
}

function renderOrderList() {
  const last = portalCards.length - 1;
  document.getElementById("configList").innerHTML = portalCards
    .map((c, index) => `
      <div class="order-item${c.visible ? "" : " is-hidden"}">
        <span class="order-item-left"><span>${c.icon}</span><span>${escapeHtml(c.title)}</span></span>
        <div class="order-btns">
          <button type="button" class="chip-btn order-toggle${c.visible ? " is-on" : ""}" data-click="toggleModule" data-index="${index}">${c.visible ? "👁️ Visível" : "🙈 Oculto"}</button>
          <button type="button" class="action-icon-btn" data-click="moveModule" data-index="${index}" data-dir="-1" ${index === 0 ? "disabled" : ""} aria-label="Subir">⬆️</button>
          <button type="button" class="action-icon-btn" data-click="moveModule" data-index="${index}" data-dir="1" ${index === last ? "disabled" : ""} aria-label="Descer">⬇️</button>
        </div>
      </div>
    `)
    .join("");
}

function toggleModule(index) {
  portalCards[index].visible = !portalCards[index].visible;
  savePortalCards();
  applyPortalCards();
  renderOrderList();
}

function moveModule(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= portalCards.length) return;
  [portalCards[index], portalCards[target]] = [portalCards[target], portalCards[index]];
  savePortalCards();
  applyPortalCards();
  renderOrderList();
}

/* ---------------------------------------------------------------------
 * Card do Toba Bank
 * ------------------------------------------------------------------- */
function getBankCardConfig() {
  const saved = localStorage.getItem(BANK_CARD_KEY);
  if (saved) {
    try {
      return { ...BANK_CARD_DEFAULTS, ...JSON.parse(saved) };
    } catch (e) {
      console.error("Erro ao ler a configuração do card Toba Bank", e);
    }
  }
  return { ...BANK_CARD_DEFAULTS };
}

function saveBankCardConfig(cfg) {
  try {
    localStorage.setItem(BANK_CARD_KEY, JSON.stringify(cfg));
  } catch (e) {
    console.error("Não consegui salvar a configuração do card", e);
  }
  renderBankCard(cfg);
}

// Mesmo cálculo da tela de Gastos, para o card nunca mostrar outro número.
function obterMetricasReaisTobaBank() {
  const vazio = { patrimonio: 0, disponivel: 0, saidas: 0, sobra: 0 };
  const rawData = localStorage.getItem("TOBA_BANK_DB");
  if (!rawData) return vazio;
  let db;
  try {
    db = JSON.parse(rawData);
  } catch (e) {
    console.error("Erro ao ler os dados do Toba Bank", e);
    return vazio;
  }
  if (!db || typeof db !== "object") return vazio;
  const resumo = calcBankMonthSummary(db);
  return {
    disponivel: resumo.todayAvailable,
    patrimonio: resumo.vaultBalance,
    saidas: resumo.totalMonthlySpent,
    sobra: resumo.sobraPrevista,
  };
}

function renderBankCard(cfg) {
  const topAction = document.getElementById("tobaBankCardTopAction");
  const desc = document.getElementById("tobaBankDesc");
  const body = document.getElementById("tobaBankCustomBody");

  if (cfg.type === "simples") {
    desc.hidden = false;
    body.hidden = true;
    topAction.innerHTML = '<span class="badge badge-active">✨ Ativo</span>';
    return;
  }

  desc.hidden = true;
  body.hidden = false;
  topAction.innerHTML = `<span class="eye-toggle-btn" role="button" tabindex="0" data-click="toggleBankPrivacy" aria-label="${cfg.privacy ? "Mostrar valores" : "Esconder valores"}">${cfg.privacy ? "👁️ Mostrar" : "🙈 Esconder"}</span>`;

  const m = obterMetricasReaisTobaBank();
  const money = (val) => (cfg.privacy ? "R$ ***" : formatCurrency(val));
  const color = (val, alwaysRed = false) => (cfg.privacy ? "" : alwaysRed || val < 0 ? "text-red" : "text-green");
  const tile = (label, val, alwaysRed) => `
    <div class="toba-stat">
      <span class="toba-stat-label">${label}</span>
      <span class="toba-stat-value ${color(val, alwaysRed)}">${money(val)}</span>
    </div>`;

  let html = "";
  if (cfg.orcamento) html += tile("💵 Livre hoje", m.disponivel);
  if (cfg.cofre) html += tile("💎 Cofre", m.patrimonio);
  if (cfg.gastos) html += tile("🔥 Gastos mês", m.saidas, true);
  if (cfg.sobra) html += tile("🎯 Sobra", m.sobra);
  document.getElementById("tobaBankMetricsGrid").innerHTML = html;
  document.getElementById("tobaBankMetricsGrid").hidden = !html;
  document.getElementById("tobaBankQuickAddBtn").hidden = !cfg.addGasto;
}

function fillBankCardForm(cfg) {
  const isCustom = cfg.type !== "simples";
  document.getElementById("radioPersonalizado").checked = isCustom;
  document.getElementById("radioSimples").checked = !isCustom;
  document.getElementById("radioPersonalizadoLabel").classList.toggle("active", isCustom);
  document.getElementById("radioSimplesLabel").classList.toggle("active", !isCustom);
  document.getElementById("tbCustomDrawer").hidden = !isCustom;
  document.getElementById("chkOrcamento").checked = cfg.orcamento;
  document.getElementById("chkCofre").checked = cfg.cofre;
  document.getElementById("chkGastos").checked = cfg.gastos;
  document.getElementById("chkSobra").checked = cfg.sobra;
  document.getElementById("chkAddGasto").checked = cfg.addGasto;
  document.getElementById("chkPrivacy").checked = cfg.privacy;
}

function updateBankCardConfigFromUI() {
  const cfg = {
    type: document.getElementById("radioPersonalizado").checked ? "personalizado" : "simples",
    orcamento: document.getElementById("chkOrcamento").checked,
    cofre: document.getElementById("chkCofre").checked,
    gastos: document.getElementById("chkGastos").checked,
    sobra: document.getElementById("chkSobra").checked,
    addGasto: document.getElementById("chkAddGasto").checked,
    privacy: document.getElementById("chkPrivacy").checked,
  };
  fillBankCardForm(cfg);
  saveBankCardConfig(cfg);
  tobaSaved();
}

/* ---------------------------------------------------------------------
 * Card do Toba Health (só leitura do TOBA_HEALTH_DB)
 * ------------------------------------------------------------------- */
function readPortalJson(key, defaults) {
  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") return { ...defaults, ...parsed };
    } catch (e) {
      console.error(`Erro ao ler ${key}`, e);
    }
  }
  return { ...defaults };
}

function writePortalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(`Não consegui salvar ${key}`, e);
    return false;
  }
}

function getHealthCardConfig() {
  const cfg = readPortalJson(HEALTH_CARD_KEY, HEALTH_CARD_DEFAULTS);
  // Número novo na lista entra com o padrão dele, sem mexer nas escolhas.
  cfg.metrics = { ...HEALTH_CARD_DEFAULTS.metrics, ...(cfg.metrics || {}) };
  return cfg;
}

// v2.84: o mesmo resumo é pedido por cards, visões e widgets no mesmo desenho. Enquanto o
// banco não mudar (e no mesmo minuto), devolve a conta pronta. Só leitura: ninguém altera o retorno.
const portalMemoStore = {};
function portalMemo(dbKey, calc) {
  const raw = localStorage.getItem(dbKey);
  const minute = Math.floor(Date.now() / 60000);
  const hit = portalMemoStore[dbKey];
  if (hit && hit.minute === minute && hit.raw === raw) return hit.value;
  const value = calc();
  portalMemoStore[dbKey] = { raw, minute, value };
  return value;
}

// Resumo do Routine (null = banco ilegível)
function obterResumoTobaRoutine() {
  return portalMemo("TOBA_ROUTINE_DB", () => {
    const data = readRoutineDbRaw();
    return data ? calcRoutineSummary(data) : null;
  });
}

// Banco do Health ilegível ou ausente = resumo vazio (o portal nunca grava nele).
function obterResumoTobaHealth() {
  return portalMemo("TOBA_HEALTH_DB", lerResumoTobaHealth);
}

function lerResumoTobaHealth() {
  let data = null;
  const raw = localStorage.getItem("TOBA_HEALTH_DB");
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.error("Erro ao ler os dados do Toba Health", e);
    }
  }
  return calcHealthSummary(data);
}

function formatPortalNumber(value, digits = 1) {
  return Number(value || 0).toLocaleString("pt-BR", { maximumFractionDigits: digits });
}

function formatKg(value) {
  return `${Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`;
}

function formatDaysAgo(days) {
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}

// Peso: descer é verde, subir é vermelho (igual à tela da Pesagem).
function weightDiffHtml(diff, privacy) {
  if (diff === null || Math.abs(diff) < 0.005) return privacy ? "** kg" : "0 kg";
  if (privacy) return "** kg";
  const cls = diff < 0 ? "text-green" : "text-red";
  return `<span class="${cls}">${diff < 0 ? "▼" : "▲"} ${formatKg(Math.abs(diff))}</span>`;
}

function buildHealthTile(key, h, privacy) {
  const tile = (label, value, sub = "") => `
    <div class="toba-stat">
      <span class="toba-stat-label">${label}</span>
      <span class="toba-stat-value">${value}</span>
      ${sub ? `<span class="toba-stat-sub">${sub}</span>` : ""}
    </div>`;
  const plural = (n, one, many) => `${formatPortalNumber(n, 0)} ${n === 1 ? one : many}`;
  const perDay = (value) => (h.elapsedDays ? value / h.elapsedDays : 0);

  switch (key) {
    case "peso":
      if (h.weight === null) return tile("⚖️ Peso", "--", "sem pesagem ainda");
      return tile(
        "⚖️ Peso",
        privacy ? "** kg" : formatKg(h.weight),
        h.weightDiff !== null && Math.abs(h.weightDiff) >= 0.005
          ? `${weightDiffHtml(h.weightDiff, privacy)} vs anterior`
          : formatDaysAgo(h.weightDaysAgo),
      );
    case "pesoMes":
      if (h.weightMonthDiff === null) return tile("📉 Peso no mês", "--", h.weight === null ? "sem pesagem ainda" : "pese de novo pra comparar");
      return tile("📉 Peso no mês", weightDiffHtml(h.weightMonthDiff, privacy), plural(h.weighInsMonth, "pesagem", "pesagens"));
    case "treinos":
      return tile("🏋️ Treinos mês", `<span class="text-green">${plural(h.monthCount, "treino", "treinos")}</span>`, `em ${h.monthActiveDays} de ${h.elapsedDays} dias`);
    case "km":
      return tile("📍 Km no mês", `<span class="text-blue">${formatPortalNumber(h.monthKm, 2)} km</span>`, `${formatPortalNumber(perDay(h.monthKm), 2)} km/dia`);
    case "semana":
      return tile("📅 Semana", `<span class="text-green">${plural(h.weekCount, "treino", "treinos")}</span>`, "desde segunda");
    case "kcal":
      return tile("🔥 Calorias", `<span class="text-gold">${formatPortalNumber(h.monthCalories, 0)} kcal</span>`, `${formatPortalNumber(perDay(h.monthCalories), 0)} kcal/dia`);
    case "minutos": {
      const hours = Math.floor(h.monthMinutes / 60);
      const mins = Math.round(h.monthMinutes % 60);
      return tile("⏱️ Tempo mês", `${formatPortalNumber(h.monthMinutes, 0)} min`, hours ? `${hours}h${String(mins).padStart(2, "0")} no mês` : "no mês");
    }
    case "saitama":
      return tile("👊 Saitama", `<span class="text-coral">${formatPortalNumber(h.monthSaitamaReps, 0)} reps</span>`, "flex + abd + agach");
    case "gordura":
      if (h.fat === null) return tile("🧈 Gordura", "--", "sem dado na pesagem");
      return tile("🧈 Gordura", privacy ? "**%" : `${formatPortalNumber(h.fat, 1)}%`, formatDaysAgo(h.weightDaysAgo));
    default:
      return "";
  }
}

function renderHealthCard(cfg) {
  const topAction = document.getElementById("tobaHealthCardTopAction");
  const desc = document.getElementById("tobaHealthDesc");
  const body = document.getElementById("tobaHealthCustomBody");

  if (cfg.type === "simples") {
    desc.hidden = false;
    body.hidden = true;
    topAction.innerHTML = "";
    return;
  }

  // Sem nenhuma pesagem (ex.: amigo que só usa o Bank): fica a frase do card
  // e só os atalhos, em vez de um monte de "--". Os treinos são do card do Fit (v2.17).
  const h = obterResumoTobaHealth();
  const isEmpty = h.weight === null || !HEALTH_CARD_METRICS.some((m) => !isFitMetric(m) && cfg.metrics[m.key]);
  desc.hidden = !isEmpty;
  body.hidden = isEmpty && !cfg.links;
  const hasWeight = cfg.metrics.peso || cfg.metrics.pesoMes || cfg.metrics.gordura;
  topAction.innerHTML = hasWeight
    ? `<span class="eye-toggle-btn is-health" role="button" tabindex="0" data-click="toggleHealthPrivacy" aria-label="${cfg.privacy ? "Mostrar o peso" : "Esconder o peso"}">${cfg.privacy ? "👁️ Mostrar" : "🙈 Esconder"}</span>`
    : "";

  const html = isEmpty ? "" : HEALTH_CARD_METRICS.filter((m) => !isFitMetric(m) && cfg.metrics[m.key])
    .map((m) => buildHealthTile(m.key, h, cfg.privacy))
    .join("");
  const grid = document.getElementById("tobaHealthMetricsGrid");
  grid.innerHTML = html;
  grid.hidden = !html;
  document.getElementById("tobaHealthQuickRow").hidden = !cfg.links;
}

/* ---------------------------------------------------------------------
 * Card do 🏋️ Toba Fit (v2.17): os números de treino que eram do card do
 * Health. Mesma config (toba_health_card_config) e mesmo banco (TOBA_HEALTH_DB),
 * só leitura.
 * ------------------------------------------------------------------- */
function renderFitCard(cfg) {
  const desc = document.getElementById("tobaFitDesc");
  const body = document.getElementById("tobaFitCustomBody");
  if (!desc || !body) return;
  if (cfg.type === "simples") {
    desc.hidden = false;
    body.hidden = true;
    return;
  }
  const h = obterResumoTobaHealth();
  const isEmpty = h.lastWorkoutDaysAgo === null || !HEALTH_CARD_METRICS.some((m) => isFitMetric(m) && cfg.metrics[m.key]);
  desc.hidden = !isEmpty;
  body.hidden = isEmpty && !cfg.links;
  const html = isEmpty ? "" : HEALTH_CARD_METRICS.filter((m) => isFitMetric(m) && cfg.metrics[m.key])
    .map((m) => buildHealthTile(m.key, h, cfg.privacy))
    .join("");
  const grid = document.getElementById("tobaFitMetricsGrid");
  grid.innerHTML = html;
  grid.hidden = !html;
  document.getElementById("tobaFitQuickRow").hidden = !cfg.links;
}

function fillHealthCardForm(cfg) {
  const isCustom = cfg.type !== "simples";
  document.getElementById("radioHealthPersonalizado").checked = isCustom;
  document.getElementById("radioHealthSimples").checked = !isCustom;
  document.getElementById("radioHealthPersonalizadoLabel").classList.toggle("active", isCustom);
  document.getElementById("radioHealthSimplesLabel").classList.toggle("active", !isCustom);
  document.getElementById("thCustomDrawer").hidden = !isCustom;
  // v2.17: duas turmas na mesma folha, 🫀 card do Health e 🏋️ card do Fit
  const row = (m) => `
    <label class="check-row"><span>${m.label}</span><input type="checkbox" data-metric="${m.key}" data-change="updateHealthCardConfig"${cfg.metrics[m.key] ? " checked" : ""} /></label>`;
  document.getElementById("healthCardChecks").innerHTML =
    `<div class="check-list-hint">🫀 No card do Toba Health</div>${HEALTH_CARD_METRICS.filter((m) => !isFitMetric(m)).map(row).join("")}` +
    `<div class="check-list-hint">🏋️ No card do Toba Fit</div>${HEALTH_CARD_METRICS.filter(isFitMetric).map(row).join("")}`;
  document.getElementById("chkHealthLinks").checked = cfg.links;
  document.getElementById("chkHealthPrivacy").checked = cfg.privacy;
}

function updateHealthCardConfigFromUI() {
  const metrics = {};
  document.querySelectorAll("#healthCardChecks [data-metric]").forEach((input) => {
    metrics[input.dataset.metric] = input.checked;
  });
  const cfg = {
    type: document.getElementById("radioHealthPersonalizado").checked ? "personalizado" : "simples",
    metrics,
    links: document.getElementById("chkHealthLinks").checked,
    privacy: document.getElementById("chkHealthPrivacy").checked,
  };
  fillHealthCardForm(cfg);
  writePortalJson(HEALTH_CARD_KEY, cfg);
  renderHealthCard(cfg);
  renderFitCard(cfg);
  tobaSaved();
}

/* ---------------------------------------------------------------------
 * Card do Toba Routine (só leitura do TOBA_ROUTINE_DB)
 * ------------------------------------------------------------------- */
function getRoutineCardConfig() {
  const cfg = readPortalJson(ROUTINE_CARD_KEY, ROUTINE_CARD_DEFAULTS);
  cfg.metrics = { ...ROUTINE_CARD_DEFAULTS.metrics, ...(cfg.metrics || {}) };
  return cfg;
}

// Linha "hoje" (card simples): como era até a v1.42
function renderRoutineChips(data) {
  const box = document.getElementById("routineCardToday");
  const today = data ? calcRoutineToday(data) : null;
  if (!today || !today.tasks) {
    box.hidden = true;
    return;
  }
  const parts = [today.total ? `✅ ${today.done}/${today.total} hoje` : "🏖️ Nada agendado hoje"];
  if (today.overdue) parts.push(`⏰ ${today.overdue} ${today.overdue === 1 ? "atrasada" : "atrasadas"}`);
  box.innerHTML = parts.map((part) => `<span class="routine-chip">${part}</span>`).join("");
  box.hidden = false;
}

function buildRoutineTile(key, r) {
  const tile = (label, value, sub = "") => `
    <div class="toba-stat">
      <span class="toba-stat-label">${label}</span>
      <span class="toba-stat-value">${value}</span>
      ${sub ? `<span class="toba-stat-sub">${sub}</span>` : ""}
    </div>`;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const t = r.today;
  switch (key) {
    case "hoje":
      if (!t.total) return tile("✅ Hoje", "🏖️ Livre", "nada agendado");
      return tile("✅ Hoje", `<span class="${t.done === t.total ? "text-green" : ""}">${t.done}/${t.total}</span>`,
        t.done === t.total ? "tudo feito 🔥" : `faltam ${t.total - t.done}`);
    case "livreHoje":
      return tile("⏳ Livre hoje", `<span class="text-blue">${routineFormatMinutes(r.freeToday)}</span>`, "até a hora de dormir");
    case "livreSemana":
      return tile("🆓 Livre semana", `<span class="text-blue">${routineFormatMinutes(r.freeWeek)}</span>`,
        r.weekDaysLeft === 1 ? "só hoje (domingo)" : `hoje até domingo`);
    case "mes":
      return tile("📆 Feitas mês", `<span class="text-green">${r.monthDone}</span>`,
        r.monthSessions ? `+ ${plural(r.monthSessions, "sessão", "sessões")} de task` : plural(r.monthDone, "tarefa", "tarefas"));
    case "semana":
      return tile("📅 Semana", `<span class="text-green">${r.weekDone}</span>`, "desde segunda");
    case "tasks":
      return tile("🛠️ Tasks", `${r.oneoffsOpen}`,
        r.oneoffsToday ? `🎯 ${r.oneoffsToday} pra hoje` : r.oneoffsQueue ? `📥 ${r.oneoffsQueue} na fila` : "em aberto");
    case "amanha":
      return tile("🌅 Amanhã", `${r.tomorrow}`, r.tomorrow === 1 ? "agendada" : "agendadas");
    case "atrasadas":
      return tile("⏰ Atrasadas", `<span class="${t.overdue ? "text-red" : "text-green"}">${t.overdue}</span>`, t.overdue ? "bora zerar" : "em dia 😎");
    case "streak":
      if (!r.streak.len) return tile("🔥 Sequência", "0", "faça hoje e comece");
      return tile("🔥 Sequência", `<span class="text-gold">${plural(r.streak.len, "seguida", "seguidas")}</span>`, `${r.streak.emoji} ${escapeHtml(r.streak.name)}`);
    case "xp":
      return tile("⭐ XP no mês", `<span class="text-gold">${r.monthXp}</span>`, "rotina + tasks");
    default:
      return "";
  }
}

// Lista das tarefas de hoje (v1.48, opção do configurador). Tocar marca/
// desmarca direto daqui (toggleRoutineFromCard), igual ao ✅ da Rotina.
function renderRoutineTodayList(cfg, data) {
  const box = document.getElementById("routineCardList");
  if (!box) return;
  const list = cfg.todayList && data ? calcRoutineTodayList(data) : [];
  box.hidden = !list.length;
  if (!list.length) {
    box.innerHTML = "";
    return;
  }
  const shown = list.length > ROUTINE_CARD_LIST_MAX
    ? [...list.filter((t) => !t.done), ...list.filter((t) => t.done)].slice(0, ROUTINE_CARD_LIST_MAX)
    : list;
  const rest = list.length - shown.length;
  box.innerHTML = shown.map((t) => `
    <span class="rc-task${t.done ? " is-done" : ""}" role="button" tabindex="0" data-click="toggleRoutineFromCard" data-id="${escapeHtml(t.id)}" aria-pressed="${t.done}" aria-label="${t.done ? "Desmarcar" : "Marcar como feita"}: ${escapeHtml(t.name)}">
      <span class="rc-check" aria-hidden="true">${t.done ? "✓" : ""}</span>
      <span class="rc-name">${escapeHtml(t.emoji)} ${escapeHtml(t.name)}</span>
      ${t.time ? `<span class="rc-time">${escapeHtml(t.time)}</span>` : ""}
    </span>`).join("")
    + (rest > 0 ? `<span class="rc-more">+ ${rest} na Rotina</span>` : "");
}

// v2.78: mesma gravação protegida dos apps (a cópia não impede salvar)
function savePortalRoutine(data) {
  if (!tobaStoreDb("TOBA_ROUTINE_DB", "TOBA_ROUTINE_DB_AUTO_BACKUP", JSON.stringify(data))) {
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  syncRoutineAlerts(data);
  return true;
}

// Grava só o log do TOBA_ROUTINE_DB (regra da Rotina: routineToggleDone).
// O resto do banco volta como estava; ilegível = não grava nada.
function toggleRoutineFromCard(el, event) {
  event.preventDefault();
  event.stopPropagation();
  const raw = localStorage.getItem("TOBA_ROUTINE_DB");
  let data = null;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch (err) {
    data = null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.tasks)) {
    showPageMessage("Não consegui ler os dados do Toba Routine, então nada foi gravado. Abre a Rotina pra conferir.", { title: "Dados protegidos", icon: "🛡️" });
    return;
  }
  const today = toIsoDate();
  // 💧 v2.85: a rega do Garden (não é tarefa gravada: a regra é a gardenToggleTask)
  if (el.dataset.id === GARDEN_TASK_ID) {
    const res = gardenToggleTask(data, today);
    if (["done", "undone"].includes(res.result) && !savePortalRoutine(data)) return;
    renderPortalPanels();
    if (res.result) tobaToast(gardenTaskToast(res));
    tobaPlayerCheck();
    return;
  }
  // v2.46: o widget ✅ Tarefas de hoje manda data-date nas atrasadas (vermelhas):
  // só marca se ainda for atrasada de verdade (mesma regra da Rotina), vale metade do XP
  const lateDate = routineIsIso(el.dataset.date) && el.dataset.date < today ? el.dataset.date : "";
  const day = lateDate || today;
  const task = data.tasks.find((t) => t && String(t.id) === String(el.dataset.id) && !t.archivedAt);
  const log = Array.isArray(data.log) ? data.log : [];
  const lateOk = task && lateDate && isRoutineTaskDue(task, day)
    && routineOccurrenceStatus(task, day, routineDoneKeys(log), routineSkippedKeys(data), today) === "overdue";
  if (!task || !isRoutineTaskDue(task, day) || (lateDate && !lateOk)) {
    renderRoutineCard();
    if (typeof renderPortalViews === "function") renderPortalViews();
    return;
  }
  const wasDone = routineToggleDone(data, task, day, today).result === "undone"; // v2.79: mesma regra da Rotina
  if (!savePortalRoutine(data)) return;
  renderRoutineCard();
  // v2.17: o widget ✅ Tarefas de hoje da home marca por aqui também
  if (typeof renderPortalViews === "function") renderPortalViews();
  if (wasDone) {
    tobaToast("↩ Desmarcada (o XP saiu junto)");
    tobaPlayerCheck();
  } else if (lateDate) {
    tobaToast(`⏰ Atrasada feita! +${Math.round(routineDifficulty(task.difficulty).xp / 2)} XP (metade) 🐢`);
    tobaPlayerCheck({ reason: `${task.emoji || "✅"} ${routineDoneLine(task.difficulty, true)}` });
  } else {
    tobaPlayerCheck({ reason: `${task.emoji || "✅"} ${routineDoneLine(task.difficulty, false)}` });
  }
}

function renderRoutineCard(cfg = getRoutineCardConfig()) {
  const desc = document.getElementById("tobaRoutineDesc");
  const body = document.getElementById("tobaRoutineCustomBody");
  if (!body) return;
  const data = readRoutineDbRaw();
  renderRoutineTodayList(cfg, data);

  if (cfg.type === "simples") {
    renderRoutineChips(data);
    desc.hidden = false;
    body.hidden = true;
    return;
  }

  // Sem tarefa nenhuma: fica a frase e os atalhos, sem um monte de zeros.
  document.getElementById("routineCardToday").hidden = true;
  const r = data ? obterResumoTobaRoutine() : null;
  const isEmpty = !r || r.isEmpty;
  desc.hidden = !isEmpty;
  body.hidden = isEmpty && !cfg.links;
  const html = isEmpty ? "" : ROUTINE_CARD_METRICS.filter((m) => cfg.metrics[m.key])
    .map((m) => buildRoutineTile(m.key, r))
    .join("");
  const grid = document.getElementById("tobaRoutineMetricsGrid");
  grid.innerHTML = html;
  grid.hidden = !html;
  document.getElementById("tobaRoutineQuickRow").hidden = !cfg.links;
}

function fillRoutineCardForm(cfg) {
  const isCustom = cfg.type !== "simples";
  document.getElementById("radioRoutinePersonalizado").checked = isCustom;
  document.getElementById("radioRoutineSimples").checked = !isCustom;
  document.getElementById("radioRoutinePersonalizadoLabel").classList.toggle("active", isCustom);
  document.getElementById("radioRoutineSimplesLabel").classList.toggle("active", !isCustom);
  document.getElementById("trCustomDrawer").hidden = !isCustom;
  document.getElementById("routineCardChecks").innerHTML = ROUTINE_CARD_METRICS.map((m) => `
    <label class="check-row"><span>${m.label}</span><input type="checkbox" data-metric="${m.key}" data-change="updateRoutineCardConfig"${cfg.metrics[m.key] ? " checked" : ""} /></label>`).join("");
  document.getElementById("chkRoutineLinks").checked = cfg.links;
  document.getElementById("chkRoutineTodayList").checked = cfg.todayList === true;
}

function updateRoutineCardConfigFromUI() {
  const metrics = {};
  document.querySelectorAll("#routineCardChecks [data-metric]").forEach((input) => {
    metrics[input.dataset.metric] = input.checked;
  });
  const cfg = {
    type: document.getElementById("radioRoutinePersonalizado").checked ? "personalizado" : "simples",
    metrics,
    links: document.getElementById("chkRoutineLinks").checked,
    todayList: document.getElementById("chkRoutineTodayList").checked,
  };
  fillRoutineCardForm(cfg);
  writePortalJson(ROUTINE_CARD_KEY, cfg);
  renderRoutineCard(cfg);
  tobaSaved();
}

/* ---------------------------------------------------------------------
 * Card do Toba Kitchen: o que tem pra hoje na programação e o contador
 * (só leitura do TOBA_KITCHEN_DB; nomes das receitas vêm do catálogo)
 * ------------------------------------------------------------------- */
function renderKitchenCard() {
  const box = document.getElementById("kitchenCardToday");
  if (!box || typeof calcKitchenSummary !== "function") return;
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem("TOBA_KITCHEN_DB") || "null");
  } catch (e) {
    console.error("Erro ao ler os dados do Toba Kitchen", e);
  }
  const k = calcKitchenSummary(data);
  const parts = [];
  if (k.todayPlan.length === 1) parts.push(`🍽️ Hoje: ${k.todayPlan[0].emoji} ${escapeHtml(k.todayPlan[0].name)}`);
  else if (k.todayPlan.length) parts.push(`🍽️ Hoje: ${k.todayPlan.map((r) => r.emoji).join(" ")} ${k.todayPlan.length} receitas`);
  if (k.cookedTotal) parts.push(`👨‍🍳 ${k.cookedTotal} ${k.cookedTotal === 1 ? "receita feita" : "receitas feitas"}`);
  box.innerHTML = parts.map((part) => `<span class="routine-chip">${part}</span>`).join("");
  box.hidden = !parts.length;
}

/* ---------------------------------------------------------------------
 * Card do Toba Racing (v1.51): km/l do último tanque e o gasto do mês
 * (só leitura do TOBA_RACING_DB, contas do racing-metrics.js)
 * ------------------------------------------------------------------- */
function renderRacingCard() {
  const box = document.getElementById("racingCardToday");
  if (!box || typeof calcRacingSummary !== "function") return;
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem("TOBA_RACING_DB") || "null");
  } catch (e) {
    console.error("Erro ao ler os dados do Toba Racing", e);
  }
  const s = calcRacingSummary(data);
  const parts = [];
  if (s.lastKml) {
    const badge = racingTrendBadge(s.trend);
    parts.push(`🏁 ${formatRacingKml(s.lastKml)} km/l${badge ? ` ${badge.icon}` : ""}`);
    if (s.avgKml) parts.push(`📊 média ${formatRacingKml(s.avgKml)}`);
  }
  if (s.monthSpent) parts.push(`⛽ ${formatCurrency(s.monthSpent)} no mês`);
  // 🧭 Toba Drive (dentro do Racing desde v1.66; pasta TobaRacing/TobaDrive/ desde v1.83): km do mês pelo GPS
  if (typeof calcDriveSummary === "function") {
    let drive = null;
    try {
      drive = JSON.parse(localStorage.getItem("TOBA_DRIVE_DB") || "null");
    } catch (e) {
      console.error("Erro ao ler os dados do Toba Drive", e);
    }
    const d = calcDriveSummary(drive);
    if (d.monthKm) parts.push(`🧭 ${driveFormatKm(d.monthKm * 1000)} km navegados`);
  }
  box.innerHTML = parts.map((part) => `<span class="routine-chip">${part}</span>`).join("");
  box.hidden = !parts.length;
}

/* ---------------------------------------------------------------------
 * Card do Toba Turism (v1.55): lugares pra ir / já visitados do Toba Places
 * (só leitura do TOBA_TURISM_DB, contas do turism-metrics.js)
 * ------------------------------------------------------------------- */
function renderTurismCard() {
  const box = document.getElementById("turismCardToday");
  if (!box || typeof calcTurismSummary !== "function") return;
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem("TOBA_TURISM_DB") || "null");
  } catch (e) {
    console.error("Erro ao ler os dados do Toba Turism", e);
  }
  const s = calcTurismSummary(data);
  const parts = [];
  if (s.want) parts.push(`📌 ${s.want} ${s.want === 1 ? "lugar pra ir" : "lugares pra ir"}`);
  if (s.been) parts.push(`✅ ${s.been} já ${s.been === 1 ? "visitado" : "visitados"}`);
  if (!parts.length && s.lists) parts.push(`🗂️ ${s.lists} ${s.lists === 1 ? "lista" : "listas"}`);
  box.innerHTML = parts.map((part) => `<span class="routine-chip">${part}</span>`).join("");
  box.hidden = !parts.length;
}

/* ---------------------------------------------------------------------
 * Card do Ozemtoba (v2.58): quanto falta hoje, próxima refeição e pendentes
 * (só leitura do TOBA_DIET_DB, contas do diet-metrics.js)
 * ------------------------------------------------------------------- */
function renderDietCard() {
  const box = document.getElementById("dietCardToday");
  if (!box || typeof calcDietSummary !== "function") return;
  let data = null;
  let kitchenDb = null;
  try {
    data = JSON.parse(localStorage.getItem("TOBA_DIET_DB") || "null");
    kitchenDb = JSON.parse(localStorage.getItem("TOBA_KITCHEN_DB") || "null");
  } catch (e) {
    console.error("Erro ao ler os dados do Ozemtoba", e);
  }
  const s = calcDietSummary(data, { kitchenDb });
  const parts = [];
  if (!s) {
    box.hidden = true;
    return;
  }
  if (s.left !== null) parts.push(s.left >= 0 ? `🔥 Faltam ${dietFormatNumber(s.left)} kcal` : `🔥 Passou ${dietFormatNumber(-s.left)} kcal`);
  if (s.next) parts.push(`${s.next.slot.time} ${escapeHtml(s.next.slot.name)}`);
  if (s.pending) parts.push(`⏳ ${s.pending} sem conta`);
  box.innerHTML = parts.map((part) => `<span class="routine-chip">${part}</span>`).join("");
  box.hidden = !parts.length;
}

// App Android (v1.47): compras lidas das notificações esperando aprovação
// no Gastos. Só lê a fila do app e o TOBA_BANK_DB (tira o que já foi lançado).
// Também usado pelas visões da página inicial (portal-views.js, bolinha 🤖 no Bank).
function portalPendingInfo() {
  let count = 0;
  let total = 0;
  if (TOBA_NATIVE && typeof TOBA_NATIVE.getPendingPurchases === "function") {
    try {
      const queue = JSON.parse(TOBA_NATIVE.getPendingPurchases() || "[]");
      const bank = JSON.parse(localStorage.getItem("TOBA_BANK_DB") || "{}") || {};
      const launched = new Set((Array.isArray(bank.transactions) ? bank.transactions : []).map((t) => String(t?.notifId || "")));
      (Array.isArray(queue) ? queue : []).forEach((p) => {
        const amount = Number(p?.amount) || 0;
        if (!p?.id || amount <= 0 || launched.has(String(p.id))) return;
        count += 1;
        total += amount;
      });
    } catch (err) {
      count = 0;
      total = 0;
    }
  }
  return { count, total };
}

function renderPortalPending() {
  const box = document.getElementById("portalPending");
  if (!box) return;
  const { count, total } = portalPendingInfo();
  box.hidden = !count;
  box.innerHTML = count
    ? `<span class="portal-pending-icon">🤖<b>${count}</b></span><span class="portal-pending-text"><strong>${count === 1 ? "1 compra do cartão" : `${count} compras do cartão`} esperando aprovação</strong><span>${formatCurrency(total)} · toque pra lançar ou descartar no Gastos</span></span><span class="toba-hub-chevron">›</span>`
    : "";
}

function renderPortalPanels() {
  routineAbsorbAuto(); // 🤖 v2.92: treinou, pesou, anotou a dieta = a tarefa já aparece feita
  renderPortalPending();
  renderBankCard(getBankCardConfig());
  const healthCfg = getHealthCardConfig();
  renderHealthCard(healthCfg);
  renderFitCard(healthCfg);
  renderRoutineCard();
  renderKitchenCard();
  renderRacingCard();
  renderTurismCard();
  renderDietCard();
  // v2.13: visão da página inicial escolhida na ⚙️ (portal-views.js)
  if (typeof renderPortalViews === "function") renderPortalViews();
  tobaPlayerCheck();
  // App Android: refaz os avisos das tarefas a cada abertura (o portal é a tela mais aberta)
  syncRoutineAlerts(readRoutineDbRaw());
}

// O perfil do jogador avisa quando recalcula (e já comemora o que for novo)
document.addEventListener("toba:player", (event) => {
  const card = document.getElementById("playerCard");
  if (card) card.innerHTML = renderPlayerCard(event.detail);
});

/* ---------------------------------------------------------------------
 * Backup GERAL (todas as chaves do navegador, valores como texto)
 * ------------------------------------------------------------------- */
function exportAllData() {
  const backupData = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    backupData[key] = localStorage.getItem(key);
  }
  tobaDownloadJson(backupData, `toba_solutions_backup_completo_${toIsoDate()}.json`);
}

async function importAllData(text) {
  let importedData;
  try {
    importedData = JSON.parse(text);
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup válido (ou veio corrompido).", { title: "Arquivo inválido", icon: "😵" });
    return;
  }
  // Backup geral = { "<chave>": "<texto>" } com chaves do Toba. Barra o
  // backup de um app só (Bank/Health), que gravaria lixo no navegador.
  const entries =
    importedData && typeof importedData === "object" && !Array.isArray(importedData)
      ? Object.entries(importedData)
      : [];
  const isGeneralBackup =
    entries.length > 0 &&
    entries.every(([, value]) => typeof value === "string") &&
    entries.some(([key]) => /^toba_/i.test(key));
  if (!isGeneralBackup) {
    showPageMessage(
      "Este arquivo não é um backup geral do Toba. Backup do Bank ou do Health se restaura dentro do próprio app (⚙️ → Dados & Backup).",
      { title: "Backup errado", icon: "🙅" },
    );
    return;
  }
  const confirmed = await showPageMessage(
    "Os dados atuais de TODOS os apps Toba serão substituídos pelos do arquivo. Bora?",
    { title: "Restaurar tudo?", icon: "⚠️", confirm: true, confirmLabel: "Restaurar" },
  );
  if (!confirmed) return;
  const result = restoreAllEntries(entries);
  if (!result.ok) {
    await showPageMessage(
      "Os bancos do backup não couberam na memória do navegador, então NADA foi trocado: teus dados continuam como estavam. Libere espaço (📦 Espaço usado, aqui na ⚙️) e tente de novo.",
      { title: "Não deu pra restaurar", icon: "💾" },
    );
    return;
  }
  const extra = result.skipped
    ? ` (${result.skipped} preferência${result.skipped > 1 ? "s" : ""} ou cópia${result.skipped > 1 ? "s" : ""} de segurança não couberam, mas os bancos entraram inteiros)`
    : "";
  await showPageMessage(`Backup de todo o ecossistema restaurado!${extra}`, { title: "Tudo de volta", icon: "✨" });
  location.reload();
}

/* v2.20: restaurar sem parar no meio.
 * 1) Bancos (TOBA_*_DB) primeiro, tudo ou nada: não coube = sai a cópia _AUTO_BACKUP
 *    deste aparelho (é cópia, não dado) e tenta de novo; ainda não coube = volta
 *    os bancos como estavam e nada muda.
 * 2) Preferências e o resto depois; 3) cópias de segurança/caches por último.
 *    Do 2 e 3, o que não couber é pulado (os bancos já estão inteiros). */
function restoreKind(key) {
  if (/^TOBA_[A-Z]+_DB$/.test(key)) return 0;
  if (/_AUTO_BACKUP$|_PRE_[A-Z_]*BACKUP$|_CORRUPT_|^toba_screen_icons$|^toba_health_ex_detail$|_cache$/i.test(key)) return 2;
  return 1;
}

function restoreAllEntries(entries) {
  const dbs = entries.filter(([key]) => restoreKind(key) === 0);
  const before = new Map(dbs.map(([key]) => [key, localStorage.getItem(key)]));
  const writeDbs = () => {
    dbs.forEach(([key, value]) => localStorage.setItem(key, value));
  };
  try {
    writeDbs();
  } catch (err) {
    console.warn("Bancos não couberam; abrindo espaço com as cópias _AUTO_BACKUP:", err);
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && /_AUTO_BACKUP$/.test(key)) localStorage.removeItem(key);
      }
      writeDbs();
    } catch (err2) {
      console.error("Restauração cancelada, voltando os bancos:", err2);
      before.forEach((value, key) => {
        try {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        } catch (rollbackErr) {
          // tira o valor novo (abre espaço) e põe o antigo, que cabia antes
          try {
            localStorage.removeItem(key);
            localStorage.setItem(key, value);
          } catch (rollbackErr2) {
            console.error("Não voltou", key, rollbackErr2);
          }
        }
      });
      return { ok: false, skipped: 0 };
    }
  }
  let skipped = 0;
  [1, 2].forEach((kind) => {
    entries.filter(([key]) => restoreKind(key) === kind).forEach(([key, value]) => {
      try {
        localStorage.setItem(key, value);
      } catch (err) {
        skipped += 1;
      }
    });
  });
  return { ok: true, skipped };
}

tobaSetupApp({
  name: "Toba Solutions",
  exportBackup: exportAllData,
  importBackup: importAllData,
  dataHint: "Backup geral: um .json com TODOS os apps Toba (Bank, Health, Routine, Kitchen, Ozemtoba, Racing e preferências) de uma vez. Backup de um app só se restaura dentro dele.",
});

tobaActions({
  soonApp: (el) => showPageMessage(el.dataset.msg, { title: "Em breve", icon: "🚧" }),
  quickAddExpense: (el, event) => {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = "./TobaBank/TobaBank-Gastos.html?action=add_expense";
  },
  toggleBankPrivacy: (el, event) => {
    event.preventDefault();
    const cfg = getBankCardConfig();
    cfg.privacy = !cfg.privacy;
    fillBankCardForm(cfg);
    saveBankCardConfig(cfg);
  },
  toggleHealthPrivacy: (el, event) => {
    event.preventDefault();
    const cfg = getHealthCardConfig();
    cfg.privacy = !cfg.privacy;
    writePortalJson(HEALTH_CARD_KEY, cfg);
    renderHealthCard(cfg);
  },
  goHealthPage: (el, event) => {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = `./TobaHealth/${el.dataset.page}`;
  },
  goFitPage: (el, event) => {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = `./TobaFit/${el.dataset.page}`;
  },
  openHealthCardConfig: () => {
    fillHealthCardForm(getHealthCardConfig());
    openTobaModal("healthCardModal");
  },
  updateHealthCardConfig: updateHealthCardConfigFromUI,
  openRoutineCardConfig: () => {
    fillRoutineCardForm(getRoutineCardConfig());
    openTobaModal("routineCardModal");
  },
  updateRoutineCardConfig: updateRoutineCardConfigFromUI,
  toggleRoutineFromCard,
  goRoutinePage: (el, event) => {
    event.preventDefault();
    event.stopPropagation();
    window.location.href = `./TobaRoutine/${el.dataset.page}`;
  },
  openBankCardConfig: () => {
    fillBankCardForm(getBankCardConfig());
    openTobaModal("bankCardModal");
  },
  updateBankCardConfig: updateBankCardConfigFromUI,
  openOrderConfig: () => {
    renderOrderList();
    openTobaModal("orderModal");
  },
  toggleModule: (el) => toggleModule(Number(el.dataset.index)),
  moveModule: (el) => moveModule(Number(el.dataset.index), Number(el.dataset.dir)),
});

// 🔮 Um exemplo de pergunta por dia na barrinha (v3.36). Todos são conferidos no testes/cloba.test.js
const PORTAL_CLOBA_ASKS = ["Quanto eu dormi essa semana?", "Tô emagrecendo?", "Onde eu mais gasto?", "Quanto andei de carro esse mês?", "O celular atrapalha meu sono?", "Como foi minha semana?", "Qual músculo treinei mais?"];

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("clobaAskHint").textContent = PORTAL_CLOBA_ASKS[new Date().getDay()];
  loadPortalCards();
  applyPortalCards(false); // quem desenha é o renderPortalPanels aqui embaixo (era desenhado 2 vezes)
  fillBankCardForm(getBankCardConfig());
  renderPortalPanels();
  startRoutineWatcher(readRoutineDbRaw);
  setTimeout(() => gardenWeatherQuiet(readRoutineDbRaw(), () => { renderPortalPanels(); syncRoutineAlerts(readRoutineDbRaw()); }), 2500); // 💧 a chuva de hoje muda a rega
});

// Voltou de um app pelo "‹" (ou reabriu o PWA): o navegador pode
// reaproveitar a página antiga; redesenha os números dos cards.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) renderPortalPanels();
});
document.addEventListener("toba:cloud-ok", () => {
  if (routineAbsorbAuto()) renderPortalPanels();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") renderPortalPanels();
});
