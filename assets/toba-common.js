/* =====================================================================
 * Toba Solutions · funções comuns de TODOS os apps (Bank, Health, ...)
 * Carregue ANTES do core do app:
 *   <script src="../assets/toba-common.js"></script>
 *   <script src="js/<app>-core.js"></script>
 *
 * O que tem aqui (uma cópia só, para todos os apps):
 * - Datas, dinheiro e decimais: toIsoDate, isoToBrDate, formatCurrency,
 *   formatMoneyInput, getMoney, parseTobaDecimal, formatDec1/formatDec2...
 * - escapeHtml: TODO texto digitado pelo usuário passa por aqui antes de
 *   entrar num innerHTML.
 * - Ações sem onclick no HTML: data-click / data-change / data-input /
 *   data-submit apontam para funções registradas com tobaActions({...}).
 * - Modais (.toba-modal), aviso/confirmação (showPageMessage), "Salvo ✓"
 *   (tobaSaved), estado vazio (tobaEmpty) e a engrenagem ⚙️ padrão com
 *   "Dados & Backup" (tobaSetupApp).
 * - tobaWheelPicker: régua de arrastar para escolher número sem teclado.
 * - tobaNotify (notificação com o app aberto) e tobaOpenReminder (lembrete
 *   com horário pela agenda do celular, arquivo .ics).
 * - TOBA_NATIVE / tobaIsApp(): ponte com o app Android (TobaAndroid/); no
 *   navegador é null e tudo funciona como site.
 *
 * Este arquivo NÃO grava nada no localStorage: cada core continua dono do
 * próprio banco.
 * ===================================================================== */

/* ---------------------------------------------------------------------
 * Datas
 * ------------------------------------------------------------------- */

// Data local no formato gravado no banco ("AAAA-MM-DD"). Nunca use
// toISOString().slice(0, 10) para dado gravado: é UTC e erra o dia à noite.
function toIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// v2.21: soma (ou tira, com n negativo) dias de uma data "AAAA-MM-DD". Meio-dia local pra
// troca de horário de verão nunca pular nem repetir dia. Única conta de "dia + n" do Toba:
// playerAddDays, kitchenAddDays, routineAddDays, watchAddDays, screenAddDays, tmesAddDays e
// watchMetricAddDays são só apelidos dela (os nomes ficam porque muita coisa chama).
function tobaAddDays(iso, n) {
  // v2.84: caminho rápido (milhares de chamadas por tela): só calendário, sem fuso. Data
  // estranha, dia 29-31 ou n quebrado segue na conta de sempre, com o mesmo resultado.
  const days = Number(n) || 0;
  const hit = Number.isInteger(days) && /^([1-9]\d{3})-(0[1-9]|1[0-2])-(0[1-9]|1\d|2[0-8])/.exec(iso);
  if (hit) {
    const day = Number(hit[3]) + days;
    if (day >= 1 && day <= 28) return `${hit[1]}-${hit[2]}-${day < 10 ? "0" : ""}${day}`;
    const utc = new Date(Date.UTC(Number(hit[1]), Number(hit[2]) - 1, day));
    const month = utc.getUTCMonth() + 1;
    const date = utc.getUTCDate();
    return `${utc.getUTCFullYear()}-${month < 10 ? "0" : ""}${month}-${date < 10 ? "0" : ""}${date}`;
  }
  const date = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  date.setDate(date.getDate() + (Number(n) || 0));
  return toIsoDate(date);
}

function isoToBrDate(isoStr) {
  if (!isoStr || !isoStr.includes("-")) return isoStr || "";
  const [y, m, d] = isoStr.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function getCurrentMonthKey() {
  return toIsoDate().slice(0, 7);
}

function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

// "Outubro/26"
function formatMonthYearLabel(yearStr, monthIndex) {
  const date = new Date(yearStr, monthIndex, 1);
  const rawMonthName = date.toLocaleDateString("pt-BR", { month: "long" });
  const capitalizedMonth = rawMonthName.charAt(0).toUpperCase() + rawMonthName.slice(1);
  return `${capitalizedMonth}/${String(yearStr).slice(-2)}`;
}

/* ---------------------------------------------------------------------
 * Dinheiro (number em reais) e decimais
 * ------------------------------------------------------------------- */

function formatCurrency(val) {
  return (Number(val) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// "1.234,50" (sem R$), para preencher campos de dinheiro
function formatMoneyInput(value) {
  if (value === null || value === undefined || isNaN(value)) return "";
  return parseFloat(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Lê um campo de dinheiro pelo id. Campos "smart-money" vêm mascarados
// ("1.234,50"); os outros aceitam vírgula ou ponto.
function getMoney(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  let val = el.value;
  if (!val) return 0;

  if (el.classList.contains("smart-money")) {
    val = val.replace(/\./g, "").replace(",", ".");
    return parseFloat(val) || 0;
  }

  val = val.toString().trim();
  if (val.includes(",") && val.includes(".")) {
    if (val.indexOf(",") > val.indexOf(".")) {
      val = val.replace(/\./g, "").replace(",", ".");
    } else {
      val = val.replace(/,/g, "");
    }
  } else {
    val = val.replace(",", ".");
  }
  return parseFloat(val) || 0;
}

// Texto do Cloba (Pesagem e Combustível): data escrita -> "AAAA-MM-DD". Sem ano = a última vez que esse dia passou. Futuro ou dia que não existe = ""
function tobaPasteDay(col, today) {
  if (/^hoje$/i.test(col)) return today;
  if (/^ontem$/i.test(col)) return tobaAddDays(today, -1);
  const m = col.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/);
  if (!m) return "";
  const thisYear = Number(today.slice(0, 4));
  const years = m[3] ? [Number(m[3].length === 2 ? `20${m[3]}` : m[3])] : [thisYear, thisYear - 1];
  const days = years.map((y) => `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return days.find((d) => d <= today && !isNaN(new Date(`${d}T12:00:00`)) && toIsoDate(new Date(`${d}T12:00:00`)) === d) || "";
}

function parseTobaDecimal(valStr) {
  if (!valStr) return null;
  const parsed = parseFloat(valStr.toString().replace(",", "."));
  return isNaN(parsed) ? null : parsed;
}

function formatDec1(num) {
  return num === null || num === undefined ? "--" : num.toFixed(1).replace(".", ",");
}

function formatDec2(num) {
  return num === null || num === undefined ? "--" : num.toFixed(2).replace(".", ",");
}

// Máscara dos campos ".toba-mask-dec1/.toba-mask-dec2" (e ".toba-mask-int" e
// ".toba-mask-dec3", preço da bomba, desde v1.51): os dígitos viram décimos/centésimos e a vírgula entra
// sozinha (não depende do teclado). Ao completar o número, pula para o
// próximo campo de digitar do formulário (data/hora e caixinhas ficam de fora).
// Completar = data-digits (dígitos antes da vírgula, desde v1.51) + casas
// decimais; sem data-digits vale 2 antes da vírgula (3 no dec1, 4 no dec2) e
// o int não pula.
function tobaMaskDecimals(input) {
  if (input.classList.contains("toba-mask-dec1")) return 1;
  if (input.classList.contains("toba-mask-dec2")) return 2;
  if (input.classList.contains("toba-mask-dec3")) return 3;
  return 0;
}

function initTobaDecimalMasks() {
  document.querySelectorAll(".toba-mask-dec1, .toba-mask-dec2, .toba-mask-dec3, .toba-mask-int").forEach((input) => {
    if (input.dataset.maskReady) return;
    input.dataset.maskReady = "1";
    input.setAttribute("inputmode", tobaMaskDecimals(input) ? "decimal" : "numeric");

    input.addEventListener("input", (e) => {
      const el = e.target;
      // A classe é lida a cada tecla: a Pesagem troca as casas do peso na ⚙️.
      const decimals = tobaMaskDecimals(el);
      // Sem os zeros da frente: "0,91" + 9 são 3 dígitos (919), não 4. Contar o
      // zero fazia o peso pular de campo no 3º número (bug até a v1.50).
      const raw = el.value.replace(/\D/g, "");
      if (!raw) {
        el.value = "";
        return;
      }
      const digits = String(parseInt(raw, 10));

      el.value = decimals
        ? (parseInt(digits, 10) / 10 ** decimals).toFixed(decimals).replace(".", ",")
        : digits;

      if (!(e.inputType === "insertText" && e.data && !isNaN(e.data))) return;
      const intDigits = Number(el.dataset.digits) || (decimals ? 2 : 0);
      if (!intDigits || digits.length < intDigits + decimals) return;
      const form = el.closest("form");
      if (!form) return;
      const formInputs = Array.from(form.querySelectorAll(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="date"]):not([type="datetime-local"]):not([type="time"])',
      ));
      const next = formInputs[formInputs.indexOf(el) + 1];
      if (next) next.focus();
    });
  });
}

// Máscara dos campos de dinheiro (classe "smart-money"): "123" -> "1,23"
document.addEventListener("input", (e) => {
  if (!e.target.classList || !e.target.classList.contains("smart-money")) return;
  const digits = e.target.value.replace(/\D/g, "");
  if (digits === "") {
    e.target.value = "";
    return;
  }
  e.target.value = (parseInt(digits, 10) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
});

/* ---------------------------------------------------------------------
 * Texto seguro
 * ------------------------------------------------------------------- */

// "Pizza <b>" aparece como texto, não vira HTML.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

/* ---------------------------------------------------------------------
 * Ações: nada de onclick="..." no HTML.
 *   <button data-click="saveExpense">        -> tobaActions({ saveExpense(el, event) {...} })
 *   <select data-change="renderChart">
 *   <input  data-input="updatePreview">
 *   <form   data-submit="saveWeighIn">       (o envio padrão já é cancelado)
 *   <button data-close>                      fecha o modal onde está
 *   <button data-open="idDoModal">           abre um modal
 * Use data-id / data-index etc. para passar o item clicado.
 * Ação com nome errado aparece no console (e o teste acusa).
 * ------------------------------------------------------------------- */
const TOBA_ACTIONS = {};

function tobaActions(map) {
  Object.keys(map).forEach((name) => {
    if (TOBA_ACTIONS[name] && TOBA_ACTIONS[name] !== map[name]) {
      console.warn(`Ação "${name}" registrada duas vezes; vale a última.`);
    }
    TOBA_ACTIONS[name] = map[name];
  });
}

function runTobaAction(name, el, event) {
  const fn = TOBA_ACTIONS[name];
  if (typeof fn !== "function") {
    console.error(`Ação "${name}" não registrada (tobaActions).`);
    return;
  }
  try {
    const result = fn(el, event);
    if (result && typeof result.catch === "function") {
      result.catch((err) => console.error(`Erro na ação "${name}":`, err));
    }
  } catch (err) {
    console.error(`Erro na ação "${name}":`, err);
  }
}

// Lista ações do HTML atual sem função registrada (usado nos testes).
function tobaMissingActions(root = document) {
  const missing = new Set();
  ["click", "change", "input", "submit"].forEach((type) => {
    root.querySelectorAll(`[data-${type}]`).forEach((el) => {
      const name = el.dataset[type];
      if (name && typeof TOBA_ACTIONS[name] !== "function") missing.add(`${type}:${name}`);
    });
  });
  return [...missing];
}

/* ---------------------------------------------------------------------
 * 👆 Gráfico de passar o dedo (v3.49)
 *   <svg ${tobaSlide("Mapa das horas", "mapa")}> com os pedaços em [data-click]
 * Tocar num pedaço continua sendo o data-click dele. Por cima disso: arrastar
 * escolhe o pedaço mais perto do dedo, toque no vão pega o vizinho, e no teclado
 * (ou leitor de tela) as setas andam. `id` = único na tela: é por ele que o gráfico
 * é achado de novo quando a ação redesenha tudo. Letreiro = data-tip do pedaço
 * ou o [aria-live] do lado.
 * ------------------------------------------------------------------- */
function tobaSlide(label, id = label) {
  return `data-slide="${escapeHtml(id)}" role="slider" tabindex="0" aria-label="${escapeHtml(label)}" aria-valuemin="0" aria-valuenow="0" aria-valuetext="Setas pra andar pelo gráfico"`;
}

let tobaSliding = null; // { box, startX, startY, moved }
let tobaSlideEnd = 0;

function tobaSlideBox(box) {
  if (box.isConnected) return box;
  return [...document.querySelectorAll("[data-slide]")].find((x) => x.dataset.slide === box.dataset.slide && x.getClientRects().length) || null;
}

function tobaSlideNear(box, x, y) {
  let best = null, far = Infinity;
  box.querySelectorAll("[data-click]").forEach((el) => {
    const r = el.getBoundingClientRect();
    const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (d < far) { far = d; best = el; }
  });
  return best;
}

function tobaSlidePick(box, el) {
  const cells = [...box.querySelectorAll("[data-click]")];
  const at = cells.indexOf(el);
  if (at < 0 || Number(box.dataset.at ?? -1) === at) return box;
  box.dataset.at = at;
  runTobaAction(el.dataset.click, el, null);
  const now = tobaSlideBox(box); // a ação pode ter redesenhado o gráfico
  if (!now) return null;
  now.dataset.at = at;
  tobaSlideTell(now, el);
  return now;
}

function tobaSlideTell(box, el) {
  const tip = el.dataset.tip || box.parentElement.querySelector("[aria-live]")?.innerText || "";
  box.setAttribute("aria-valuemax", String(box.querySelectorAll("[data-click]").length - 1));
  box.setAttribute("aria-valuenow", box.dataset.at);
  box.setAttribute("aria-valuetext", tip.replace(/\s+/g, " ").trim());
}

document.addEventListener("pointerdown", (event) => {
  const box = event.target instanceof Element ? event.target.closest("[data-slide]") : null;
  if (!box || event.button) return;
  tobaSliding = { box, startX: event.clientX, startY: event.clientY, moved: false };
});

document.addEventListener("pointermove", (event) => {
  const s = tobaSliding;
  if (!s) return;
  if (!s.moved && Math.hypot(event.clientX - s.startX, event.clientY - s.startY) < 6) return;
  s.moved = true;
  const box = tobaSlideBox(s.box);
  if (!box) { tobaSliding = null; return; }
  const el = tobaSlideNear(box, event.clientX, event.clientY);
  s.box = (el && tobaSlidePick(box, el)) || box;
});

["pointerup", "pointercancel"].forEach((type) => document.addEventListener(type, () => {
  if (tobaSliding && tobaSliding.moved) tobaSlideEnd = Date.now();
  tobaSliding = null;
}));

// O "clique" que sobra depois de arrastar não conta; o que caiu no vão vai pro vizinho.
window.addEventListener("click", (event) => {
  const box = event.target instanceof Element ? event.target.closest("[data-slide]") : null;
  if (!box) return;
  const dragged = Date.now() - tobaSlideEnd < 400;
  const cell = event.target.closest("[data-click]");
  const onCell = cell && box.contains(cell);
  if (!dragged && onCell) {
    box.dataset.at = [...box.querySelectorAll("[data-click]")].indexOf(cell);
    setTimeout(() => { const now = tobaSlideBox(box); if (now) { now.dataset.at = box.dataset.at; tobaSlideTell(now, cell); } });
    return;
  }
  event.stopPropagation();
  if (dragged) return;
  const el = tobaSlideNear(box, event.clientX, event.clientY);
  if (el) tobaSlidePick(box, el);
}, true);

// Abas (role="tablist"): setas do teclado andam de uma pra outra (v3.51)
document.addEventListener("keydown", (event) => {
  const tab = event.target;
  if (event.defaultPrevented || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  if (!(tab instanceof Element) || !tab.matches('[role="tab"]')) return;
  const list = tab.closest('[role="tablist"]');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')].filter((t) => t.getClientRects().length);
  event.preventDefault();
  tabs[(tabs.indexOf(tab) + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length].focus();
});

document.addEventListener("keydown", (event) => {
  const box = event.target;
  if (!(box instanceof Element) || !box.matches("[data-slide]")) return;
  const cells = [...box.querySelectorAll("[data-click]")];
  if (!cells.length) return;
  const last = cells.length - 1;
  const at = Number(box.dataset.at ?? -1);
  // No mapa, a linha de baixo é o próximo dia: pula o tanto de pedaços de uma linha.
  const row = cells.filter((c) => c.getAttribute("y") === cells[0].getAttribute("y")).length;
  const up = row < cells.length ? -row : 1;
  const go = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: up, ArrowDown: -up }[event.key];
  let to = event.key === "Home" ? 0 : event.key === "End" ? last : null;
  if (to === null && !go) return;
  event.preventDefault();
  if (to === null) to = at < 0 ? (go > 0 ? 0 : last) : at + go;
  if (to < 0 || to > last) return;
  const now = tobaSlidePick(box, cells[to]);
  if (now && now !== document.activeElement) now.focus({ preventScroll: true });
});

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const closer = target.closest("[data-close]");
  if (closer) {
    const modal = closer.closest(".toba-modal");
    if (modal) closeTobaModal(modal.id);
    return;
  }

  const opener = target.closest("[data-open]");
  if (opener) {
    openTobaModal(opener.dataset.open);
    return;
  }

  // Toque no fundo escuro fecha (menos aviso e modal "static")
  if (target.classList.contains("toba-modal") && target.dataset.backdrop !== "static") {
    closeTobaModal(target.id);
    return;
  }

  const actionEl = target.closest("[data-click]");
  if (!actionEl || actionEl.disabled) return;
  if (actionEl.tagName === "A") event.preventDefault();
  runTobaAction(actionEl.dataset.click, actionEl, event);
});

document.addEventListener("change", (event) => {
  const el = event.target instanceof Element ? event.target.closest("[data-change]") : null;
  if (el) runTobaAction(el.dataset.change, el, event);
});

document.addEventListener("input", (event) => {
  const el = event.target instanceof Element ? event.target.closest("[data-input]") : null;
  if (el) runTobaAction(el.dataset.input, el, event);
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof Element) || !form.dataset.submit) return;
  event.preventDefault();
  runTobaAction(form.dataset.submit, form, event);
});

// Com uma folha aberta, o Tab dá a volta dentro dela em vez de ir pra tela de trás.
function keepTabInModal(event) {
  const sheet = [...document.querySelectorAll(".toba-modal.active > .toba-sheet")].pop();
  if (!sheet) return;
  const items = [...sheet.querySelectorAll("a[href], button, input, select, textarea, [tabindex='0']")]
    .filter((el) => !el.disabled && el.type !== "hidden" && el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const inside = sheet.contains(document.activeElement);
  if (event.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

// Elementos clicáveis que não são <button>/<a> (cards, linhas) também
// respondem ao Enter/Espaço do teclado.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    const open = [...document.querySelectorAll(".toba-modal.active")];
    const top = open[open.length - 1];
    if (top && top.dataset.backdrop !== "static") {
      if (top.id === "tobaDialog") resolveTobaDialog(false);
      else closeTobaModal(top.id);
    }
    return;
  }
  if (event.key === "Tab") {
    keepTabInModal(event);
    return;
  }
  if (event.key !== "Enter" && event.key !== " ") return;
  const el = event.target;
  if (!(el instanceof Element) || !el.matches("[data-click][role='button']")) return;
  event.preventDefault();
  runTobaAction(el.dataset.click, el, event);
});

/* ---------------------------------------------------------------------
 * Cabeçalho padrão (.toba-header): o "‹" sobe um nível.
 *   tobaSetHeader({ page: "📈 Gráficos", back: "backToInvestments" });
 *   tobaSetHeader({ page: "📈 Investimentos" });   // volta ao href do HTML (Hub)
 * ------------------------------------------------------------------- */
function tobaSetHeader({ page, back } = {}) {
  const pageEl = document.querySelector(".toba-header .toba-page");
  if (pageEl && page !== undefined) pageEl.textContent = page;
  document.querySelectorAll(".toba-header .toba-back, .toba-header .toba-titles").forEach((el) => {
    if (back) el.dataset.click = back;
    else delete el.dataset.click;
  });
  const backEl = document.querySelector(".toba-header .toba-back");
  if (backEl) {
    backEl.setAttribute("aria-label", back ? "Voltar" : backEl.dataset.label || "Voltar");
  }
}

// O nome da tela vira o título da página pro leitor de tela (v3.51). Quem já tem <h1> fica como está.
function tobaPageHeading() {
  const name = document.querySelector(".toba-header .toba-page") || document.querySelector(".toba-header .toba-app, .portal-logo");
  if (!name || document.querySelector("h1")) return;
  name.setAttribute("role", "heading");
  name.setAttribute("aria-level", "1");
}

/* ---------------------------------------------------------------------
 * Modais
 * ------------------------------------------------------------------- */
function openTobaModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return console.error(`Modal "${id}" não existe.`);
  // Modal que estava "atrás" fica acima de quem abriu depois dele
  document.body.appendChild(modal);
  modal.classList.add("active");
  const sheet = modal.querySelector(".toba-sheet");
  if (!sheet) return;
  sheet.scrollTop = 0;
  // Leitor de tela: anuncia que é uma janela e o nome dela
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  const title = sheet.querySelector("h3");
  if (title) {
    if (!title.id) title.id = `${id}Title`;
    sheet.setAttribute("aria-labelledby", title.id);
  }
}

function closeTobaModal(id) {
  const modal = document.getElementById(id);
  if (!modal || !modal.classList.contains("active")) return;
  modal.classList.remove("active");
  modal.dispatchEvent(new CustomEvent("toba:close"));
}

// Quando o teclado abre, rola o campo para o meio da folha (o botão
// principal já fica preso no rodapé).
document.addEventListener("focusin", (event) => {
  const el = event.target;
  if (!(el instanceof Element) || !el.matches("input, select, textarea")) return;
  if (!el.closest(".toba-sheet")) return;
  setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 280);
});

/* ---------------------------------------------------------------------
 * Aviso e confirmação (substitui alert/confirm/prompt)
 *   await showPageMessage("Texto", { title: "Título" });
 *   if (await showPageMessage("Apagar?", { confirm: true, confirmLabel: "Apagar" })) {...}
 * Opções: title, icon, confirm, confirmLabel, cancelLabel, danger (padrão
 * true quando confirm), okLabel.
 * ------------------------------------------------------------------- */
let tobaDialogQueue = Promise.resolve();

let tobaDialogResolver = null;

function showPageMessage(message, options = {}) {
  const run = () => new Promise((resolve) => {
    ensureTobaShell();
    const isConfirm = Boolean(options.confirm);
    const icon = options.icon ?? (isConfirm ? "🤔" : "");
    document.getElementById("tobaDialogIcon").textContent = icon;
    document.getElementById("tobaDialogIcon").style.display = icon ? "" : "none";
    document.getElementById("tobaDialogTitle").textContent = options.title || (isConfirm ? "Tem certeza?" : "Aviso");
    const text = document.getElementById("tobaDialogText");
    text.textContent = message;
    text.classList.toggle("is-short", String(message).length < 70);

    const cancelBtn = document.getElementById("tobaDialogCancel");
    const okBtn = document.getElementById("tobaDialogOk");
    cancelBtn.style.display = isConfirm ? "" : "none";
    cancelBtn.textContent = options.cancelLabel || "Cancelar";
    okBtn.textContent = isConfirm ? options.confirmLabel || "Confirmar" : options.okLabel || "Beleza 👍";
    okBtn.className = `btn ${isConfirm && options.danger !== false ? "btn-danger" : "btn-primary"}`;

    tobaDialogResolver = resolve;
    openTobaModal("tobaDialog");
    setTimeout(() => okBtn.focus({ preventScroll: true }), 50);
  });
  const next = tobaDialogQueue.then(run);
  tobaDialogQueue = next.catch(() => {});
  return next;
}

function resolveTobaDialog(confirmed) {
  closeTobaModal("tobaDialog");
  const resolve = tobaDialogResolver;
  tobaDialogResolver = null;
  // Espera a animação para o próximo aviso da fila não "piscar"
  setTimeout(() => resolve?.(confirmed), 120);
}

/* ---------------------------------------------------------------------
 * "Salvo ✓" (os cores chamam depois de gravar com sucesso)
 * ------------------------------------------------------------------- */
let tobaToastTimer = null;

let tobaSavedTimer = null;

function tobaToast(text) {
  ensureTobaShell();
  const toast = document.getElementById("tobaToast");
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(tobaToastTimer);
  tobaToastTimer = setTimeout(() => toast.classList.remove("show"), 1600);
}

/* ---------------------------------------------------------------------
 * ↩ Desfazer (v3.30): a barra de baixo de todo app
 *   tobaUndo("🗑️ Café saiu da lista", () => volta(), { ms });
 *   tobaUndoHide();   // mudou de tela ou de dia: o desfazer de antes não vale mais
 * `fn` devolveu false = não deu pra gravar, e a barra volta pra tentar de novo.
 * O lugar da barra é do CSS da página: <div class="undo-bar wk-undo" id="tobaUndoBar" hidden></div>
 * (sem ela no HTML, o app cria uma). Uma barra por página: a nova toma o lugar da velha.
 * ------------------------------------------------------------------- */
const TOBA_UNDO_MS = 7000;
let tobaUndoNow = null; // { text, fn, ms }
let tobaUndoTimer = null;

function tobaUndo(text, fn, { ms = TOBA_UNDO_MS } = {}) {
  let bar = document.getElementById("tobaUndoBar");
  if (!bar) {
    document.body.insertAdjacentHTML("beforeend", '<div class="undo-bar" id="tobaUndoBar" hidden></div>');
    bar = document.getElementById("tobaUndoBar");
  }
  bar.setAttribute("role", "status");
  bar.innerHTML = `<span>${escapeHtml(text)}</span><button type="button" data-click="tobaUndoRun">Desfazer</button>`;
  bar.hidden = false;
  tobaUndoNow = { text, fn, ms };
  clearTimeout(tobaUndoTimer);
  tobaUndoTimer = setTimeout(tobaUndoHide, ms);
}

function tobaUndoHide() {
  clearTimeout(tobaUndoTimer);
  tobaUndoNow = null;
  const bar = document.getElementById("tobaUndoBar");
  if (bar) bar.hidden = true;
}

function tobaUndoRun() {
  const undo = tobaUndoNow;
  tobaUndoHide();
  if (undo && undo.fn() === false && !tobaUndoNow) tobaUndo(undo.text, undo.fn, { ms: undo.ms });
}

// Várias gravações seguidas (digitando o orçamento) viram um aviso só.
function tobaSaved(text = "Salvo ✓") {
  clearTimeout(tobaSavedTimer);
  if (!text) return; // quem chamou já deu o recado do jeito dele
  tobaSavedTimer = setTimeout(() => tobaToast(text), 250);
}

/* ---------------------------------------------------------------------
 * Gravar um banco com a cópia de segurança (v2.20)
 *   const ok = tobaStoreDb("TOBA_X_DB", "TOBA_X_DB_AUTO_BACKUP", JSON.stringify(db));
 * - A cópia (<CHAVE>_AUTO_BACKUP = valor ANTERIOR) é "se der, deu": se ela não
 *   couber, o banco de verdade é gravado mesmo assim (antes, em 5 apps, a
 *   mudança se perdia junto com a cópia).
 * - Memória cheia até pro banco: a cópia sai (é igual ao que já tá gravado na
 *   chave principal) pra abrir espaço e tenta de novo. Avisa uma vez por página.
 * Devolve "ok", "nobackup" (gravou sem cópia) ou false (não gravou nada).
 * ------------------------------------------------------------------- */
let tobaLowSpaceWarned = false;

function tobaStoreDb(key, backupKey, text) {
  if (backupKey) {
    try {
      const previous = localStorage.getItem(key);
      if (previous) localStorage.setItem(backupKey, previous);
    } catch (backupErr) {
      console.warn("Cópia de segurança não coube:", backupErr);
    }
  }
  try {
    localStorage.setItem(key, text);
    return "ok";
  } catch (err) {
    console.warn("Banco não coube, tentando sem a cópia:", err);
  }
  if (!backupKey) return false;
  try {
    localStorage.removeItem(backupKey);
    localStorage.setItem(key, text);
  } catch (err) {
    console.error("Erro ao gravar no localStorage:", err);
    return false;
  }
  if (!tobaLowSpaceWarned) {
    tobaLowSpaceWarned = true;
    showPageMessage(
      "A memória do navegador encheu. Tua mudança foi salva, mas sem a cópia de segurança. Dá uma olhada no 📦 Espaço usado em ⚙️ → Dados & Backup.",
      { title: "Memória quase cheia", icon: "📦" },
    );
  }
  return "nobackup";
}

/* ---------------------------------------------------------------------
 * Guarda-banco (v3.30): duas telas abertas não apagam o trabalho uma da outra
 *   tobaDbOpen(KEY, raw, db, { normalize, sets, whole, once });  // logo depois de ler
 *   tobaDbWrite(KEY, BACKUP_KEY, db, { replace });               // no lugar do tobaStoreDb
 * Cada tela guarda o banco na memória. Se outra tela (ou aba) gravou depois que esta
 * leu, o write junta os dois: o que cada uma pôs, mudou ou apagou. As duas mexeram no
 * mesmo campo = vale quem gravou por último. O `db` recebido já sai com tudo junto.
 *   normalize: o "migrador" do app (o que tá gravado pode ser de versão velha)
 *   sets:  listas sem id que são um saco de valores ("pantry", "shopping.*.checked")
 *   whole: pedaço que não se mistura, vale inteiro ("screen.days.*")
 *   once:  { log: (x) => chave } = a mesma coisa marcada nas duas telas entra uma vez só
 *   replace: true = é pra trocar tudo mesmo (restaurar backup)
 * Devolve o mesmo do tobaStoreDb. Não gravou = o `db` fica como veio.
 * Quem grava de FORA do dono lê e grava na mesma hora: segue no tobaStoreDb.
 * ------------------------------------------------------------------- */
const TOBA_DB_SEEN = {};
const TOBA_DB_IDS = ["id", "at", "key", "start"];

function tobaDbOpen(key, raw, db, rules = {}) {
  TOBA_DB_SEEN[key] = { raw, base: JSON.stringify(db), rules };
}

// Outra tela gravou depois da última vez que esta leu ou gravou?
function tobaDbStale(key) {
  return Boolean(TOBA_DB_SEEN[key]) && localStorage.getItem(key) !== TOBA_DB_SEEN[key].raw;
}

function tobaDbWrite(key, backupKey, db, { replace = false } = {}) {
  const seen = TOBA_DB_SEEN[key];
  const now = localStorage.getItem(key);
  let merged = null;
  if (seen && !replace && now !== null && now !== seen.raw) {
    try {
      const saved = JSON.parse(now);
      merged = tobaDbMerge(JSON.parse(seen.base), db, seen.rules.normalize ? seen.rules.normalize(saved) : saved, seen.rules);
    } catch (err) {
      console.warn("O que a outra tela gravou não dá pra ler; vale o desta:", err);
    }
  }
  const text = JSON.stringify(merged || db);
  const stored = tobaStoreDb(key, backupKey, text);
  if (!stored) return false;
  if (merged) {
    Object.keys(db).forEach((k) => { if (!(k in merged)) delete db[k]; });
    Object.assign(db, JSON.parse(text));
  }
  if (seen) Object.assign(seen, { raw: text, base: text });
  return stored;
}

// Regra pura: base = como as duas leram; mine = esta tela; theirs = o que tá gravado
function tobaDbMerge(base, mine, theirs, rules = {}) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const at = (list, path) => (list || []).some((p) => {
    const want = p.split(".");
    return want.length === path.length && want.every((w, i) => w === "*" || w === path[i]);
  });
  // Mescla os itens de duas listas, cada um achado pela chave `of`. A ordem é a desta tela;
  // o novo da outra entra depois do vizinho que ele tinha lá.
  const mergeList = (b, m, t, of, join) => {
    const index = (list) => new Map(list.map((x) => [of(x), x]));
    const [bs, ms, ts] = [index(b), index(m), index(t)];
    const out = [];
    m.forEach((x) => {
      const k = of(x);
      if (ts.has(k)) out.push(join(bs.get(k), x, ts.get(k), k));
      else if (!bs.has(k) || !same(bs.get(k), x)) out.push(x); // novo daqui, ou lá apagou e aqui mudou: fica
    });
    let prev = null;
    t.forEach((x) => {
      const k = of(x);
      if (!ms.has(k) && (!bs.has(k) || !same(bs.get(k), x))) out.splice(prev === null ? 0 : out.findIndex((o) => of(o) === prev) + 1, 0, x);
      if (out.some((o) => of(o) === k)) prev = k;
    });
    return out;
  };
  const merge = (b, m, t, path) => {
    if (same(m, t) || same(b, t)) return m;
    if (same(b, m)) return t;
    if (at(rules.whole, path)) return m;
    if (isObj(m) && isObj(t)) {
      const from = isObj(b) ? b : {};
      const out = {};
      new Set([...Object.keys(m), ...Object.keys(t)]).forEach((k) => {
        const v = merge(from[k], m[k], t[k], [...path, k]);
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    if (!Array.isArray(m) || !Array.isArray(t)) return m === undefined ? t : m; // aqui apagou e lá mudou: fica o de lá
    const old = Array.isArray(b) ? b : [];
    if (at(rules.sets, path)) return mergeList(old, m, t, (x) => JSON.stringify(x), (_, x) => x);
    const id = TOBA_DB_IDS.find((k) => [old, m, t].every((list) => list.every((x) => isObj(x) && x[k] !== undefined && x[k] !== null)
      && new Set(list.map((x) => String(x[k]))).size === list.length));
    if (!id) return m;
    const out = mergeList(old, m, t, (x) => String(x[id]), (x, y, z, k) => merge(x, y, z, [...path, k]));
    const once = path.length === 1 && rules.once && rules.once[path[0]];
    if (!once) return out;
    // Só mexe no repetido que nasceu desta junção: o que já era repetido antes não é apagado
    const before = new Set(old.map((x) => String(x[id])));
    const mineIds = new Set(m.map((x) => String(x[id])));
    const keys = new Set(out.filter((x) => before.has(String(x[id])) || mineIds.has(String(x[id]))).map(once).filter(Boolean));
    return out.filter((x) => before.has(String(x[id])) || mineIds.has(String(x[id])) || !keys.has(once(x)));
  };
  return merge(base, mine, theirs, []);
}

/* ---------------------------------------------------------------------
 * Hub: número vivo do quadradinho (v2.72). Só leitura; sem número, some.
 *   tobaHubVal("hubFuelVal", "11,8", "km/l")
 * ------------------------------------------------------------------- */
function tobaHubVal(id, value, unit = "") {
  const el = document.getElementById(id);
  if (!el) return;
  const has = value !== null && value !== undefined && value !== "";
  el.hidden = !has;
  el.innerHTML = has ? `${escapeHtml(String(value))}${unit ? ` <small>${escapeHtml(unit)}</small>` : ""}` : "";
}

/* ---------------------------------------------------------------------
 * 🍽️ A cara do Toba (v2.87): roda, barrinha e cor. O CSS e o molde da linha
 * (.toba-row) estão no toba-common.css. Só desenho: quem chama faz a conta.
 *   tobaRing({ parts: [{ value, color, ahead }], total, top: "Feitas", value: "1", bottom: "de 5", label })
 *     ahead = fatia apagadinha (ainda vem); total = a volta inteira (sem ele, a soma)
 *   tobaMeter({ name: "🥩 Proteína", value: "56", of: "de 120 g", ratio: 0.46, color })
 * Textos vêm prontos de quem chama; nome digitado pela pessoa passa pelo escapeHtml() antes.
 * ------------------------------------------------------------------- */
const TOBA_COLORS = ["ouro", "verde", "azul", "laranja", "rosa", "agua", "roxo", "lima", "anil", "coral"].map((c) => `var(--c-${c})`);

// A mesma cor sempre pro mesmo id (ou nome)
function tobaColorOf(id) {
  let sum = 0;
  for (const ch of String(id)) sum = (sum * 31 + ch.charCodeAt(0)) % 9973;
  return TOBA_COLORS[sum % TOBA_COLORS.length];
}

// Cor pela hora do dia, as mesmas das refeições: manhã, almoço, tarde, noite, madrugada
function tobaTimeColor(time) {
  if (!/^\d{2}:\d{2}/.test(time || "")) return "var(--c-agua)";
  const hour = Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60;
  if (hour >= 4 && hour < 10) return "var(--c-ouro)";
  if (hour >= 4 && hour < 14.5) return "var(--c-verde)";
  if (hour >= 4 && hour < 18) return "var(--c-roxo)";
  if (hour >= 4 && hour < 21) return "var(--c-azul)";
  return "var(--c-anil)";
}

function tobaRing({ parts = [], total = 0, top = "", value = "", bottom = "", label = "" }) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const list = parts.filter((x) => Number(x.value) > 0);
  const scale = Math.max(Number(total) || 0, list.reduce((sum, x) => sum + Number(x.value), 0)) || 1;
  let at = 0;
  const arcs = list.map((x) => {
    const len = (Number(x.value) / scale) * C;
    const gap = list.length > 1 ? Math.min(2.5, len * 0.4) : 0;
    const html = `<circle cx="60" cy="60" r="${R}" style="stroke:${x.color}"${x.ahead ? ` class="is-ahead"` : ""} stroke-dasharray="${Math.max(len - gap, 0.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`;
    at += len;
    return html;
  }).join("");
  const text = String(value);
  return `<div class="toba-ring" role="img" aria-label="${escapeHtml(label || [top, text, bottom].filter(Boolean).join(" "))}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="${R}" class="is-track"/>${arcs}</g></svg>
    <div class="toba-ring-text">${top ? `<small>${top}</small>` : ""}<b${text.length > 5 ? ` class="is-long"` : ""}>${text}</b>${bottom ? `<small>${bottom}</small>` : ""}</div></div>`;
}

function tobaMeter({ name, value, of = "", ratio = 0, color = "" }) {
  const pct = Math.max(0, Math.min(1, Number(ratio) || 0)) * 100;
  return `<div class="toba-meter"${color ? ` style="--rc:${color}"` : ""}><span>${name}</span><b>${value}${of ? ` <small>${of}</small>` : ""}</b><span class="toba-meter-bar"><i style="width:${pct.toFixed(1)}%"></i></span></div>`;
}

/* ---------------------------------------------------------------------
 * Estado vazio
 *   el.innerHTML = tobaEmpty("🧾", "Nenhum gasto ainda", "Toque em + Gasto para começar.");
 * ------------------------------------------------------------------- */
function tobaEmpty(icon, title, hint = "", options = {}) {
  return `<div class="toba-empty${options.compact ? " is-compact" : ""}">
    <span class="toba-empty-icon">${icon}</span>
    <span class="toba-empty-title">${title}</span>
    ${hint ? `<span class="toba-empty-hint">${hint}</span>` : ""}
  </div>`;
}

/* ---------------------------------------------------------------------
 * Seletor de arrastar (régua horizontal), sem teclado
 *   const picker = tobaWheelPicker(el, {
 *     min: 0, max: 300, step: 1, value: 60,
 *     majorEvery: 5,               // traço maior a cada 5 valores (0 = todos iguais)
 *     unit: "kg",                  // aparece embaixo do valor do centro
 *     label: "Carga em kg",        // leitor de tela
 *     format: (v) => String(v),    // texto de cada valor
 *     onChange: (v) => {...},      // chamado a cada valor que passa pelo centro
 *   });
 *   picker.getValue(); picker.setValue(70); picker.destroy();
 * Dedo: rolagem nativa com scroll-snap (a página não rola junto).
 * Mouse: arrastar, rodinha e as setas ‹ ›. Teclado: ← → Home End.
 * Vibra de leve (se o aparelho deixar) a cada valor.
 * Só os valores perto do centro existem na tela (espaçadores fazem o resto da
 * largura): a régua pode ter milhares de valores sem pesar.
 * ------------------------------------------------------------------- */
const TOBA_WHEEL_ITEM = 52; // largura de cada valor, igual ao --wheel-item do CSS

function tobaWheelPicker(container, options = {}) {
  const min = Number(options.min) || 0;
  const step = Number(options.step) || 1;
  const count = Math.max(1, Math.floor(((Number(options.max) || 0) - min) / step) + 1);
  const majorEvery = Number(options.majorEvery) || 0;
  const format = options.format || ((v) => String(v));
  const valueAt = (i) => Math.round((min + i * step) * 1000) / 1000;
  const indexOf = (v) => Math.min(count - 1, Math.max(0, Math.round(((Number(v) || 0) - min) / step)));

  let index = indexOf(options.value ?? min);
  let silent = false; // mudança feita pelo código: não vibra nem avisa
  let styled = [];
  let frame = 0;

  container.innerHTML = `
    <div class="toba-wheel" role="slider" tabindex="0" aria-label="${escapeHtml(options.label || "")}" aria-valuemin="${valueAt(0)}" aria-valuemax="${valueAt(count - 1)}">
      <button type="button" class="toba-wheel-arrow" data-dir="-1" tabindex="-1" aria-hidden="true">‹</button>
      <div class="toba-wheel-track">
        <span class="toba-wheel-pad"></span><span class="toba-wheel-gap"></span><span class="toba-wheel-gap"></span><span class="toba-wheel-pad"></span>
      </div>
      <button type="button" class="toba-wheel-arrow" data-dir="1" tabindex="-1" aria-hidden="true">›</button>
      <span class="toba-wheel-marker" aria-hidden="true"></span>
      ${options.unit ? `<span class="toba-wheel-unit" aria-hidden="true">${escapeHtml(options.unit)}</span>` : ""}
    </div>`;
  const root = container.querySelector(".toba-wheel");
  const track = root.querySelector(".toba-wheel-track");
  const pads = track.querySelectorAll(".toba-wheel-pad");
  const [gapBefore, gapAfter] = track.querySelectorAll(".toba-wheel-gap");
  const itemEls = new Map(); // índice -> elemento, só a janela visível
  let shown = { from: 0, to: -1 };

  function makeItem(i) {
    const v = valueAt(i);
    const major = majorEvery ? v % (majorEvery * step) === 0 : true;
    const el = document.createElement("span");
    el.className = `toba-wheel-item${major ? " is-major" : ""}`;
    el.dataset.i = i;
    el.innerHTML = `<span class="toba-wheel-num">${escapeHtml(format(v))}</span><span class="toba-wheel-tick"></span>`;
    return el;
  }

  // Mantém no DOM só os valores visíveis + folga. O snap só "enxerga" o que
  // existe: a folga (~2000px de cada lado) cobre um peteleco forte no dedo.
  function renderWindow(pos) {
    const reach = Math.ceil(track.clientWidth / TOBA_WHEEL_ITEM / 2) + 40;
    const from = Math.max(0, Math.floor(pos) - reach);
    const to = Math.min(count - 1, Math.ceil(pos) + reach);
    if (from === shown.from && to === shown.to) return;
    itemEls.forEach((el, i) => {
      if (i < from || i > to) {
        el.remove();
        itemEls.delete(i);
      }
    });
    let anchor = gapBefore;
    for (let i = from; i <= to; i++) {
      let el = itemEls.get(i);
      if (!el) {
        el = makeItem(i);
        itemEls.set(i, el);
        anchor.after(el);
      }
      anchor = el;
    }
    gapBefore.style.width = `${from * TOBA_WHEEL_ITEM}px`;
    gapAfter.style.width = `${(count - 1 - to) * TOBA_WHEEL_ITEM}px`;
    shown = { from, to };
  }

  function buzz() {
    try {
      if (navigator.vibrate) navigator.vibrate(6);
    } catch (err) {
      /* sem vibração neste aparelho */
    }
  }

  // Destaca o centro e vai apagando/diminuindo os vizinhos (só os visíveis)
  function paint() {
    frame = 0;
    if (!track.clientWidth) return; // escondido: não dá para medir, mantém o valor
    const pos = track.scrollLeft / TOBA_WHEEL_ITEM;
    renderWindow(pos);
    styled.forEach((el) => {
      el.style.transform = "";
      el.style.opacity = "";
      el.classList.remove("is-center");
    });
    styled = [];
    const from = Math.max(0, Math.floor(pos) - 5);
    const to = Math.min(count - 1, Math.ceil(pos) + 5);
    for (let i = from; i <= to; i++) {
      const dist = Math.abs(i - pos);
      const el = itemEls.get(i);
      el.style.transform = `scale(${Math.max(0.62, 1.35 - dist * 0.24).toFixed(3)})`;
      el.style.opacity = Math.max(0.12, 1 - dist * 0.27).toFixed(3);
      if (dist < 0.5) el.classList.add("is-center");
      styled.push(el);
    }
    const next = Math.min(count - 1, Math.max(0, Math.round(pos)));
    if (next !== index) {
      index = next;
      root.setAttribute("aria-valuenow", valueAt(index));
      root.setAttribute("aria-valuetext", `${format(valueAt(index))}${options.unit ? " " + options.unit : ""}`);
      if (!silent) {
        buzz();
        if (options.onChange) options.onChange(valueAt(index));
      }
    }
  }

  function onScroll() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  // Espaços nas pontas para o primeiro e o último valor poderem ficar no centro
  let lastWidth = 0;
  function layout() {
    // O ResizeObserver avisa logo depois de montar: sem mudança de largura,
    // não recentraliza (senão cancela uma rolagem que já começou).
    if (!track.clientWidth || track.clientWidth === lastWidth) return;
    lastWidth = track.clientWidth;
    const pad = Math.max(0, (track.clientWidth - TOBA_WHEEL_ITEM) / 2);
    pads.forEach((el) => (el.style.width = `${pad}px`));
    renderWindow(index);
    silent = true;
    track.scrollLeft = index * TOBA_WHEEL_ITEM;
    paint();
    silent = false;
  }

  function goTo(i, smooth = true) {
    const target = Math.min(count - 1, Math.max(0, i));
    if (Math.abs(target - index) > 30) {
      // Pulo longo (Home/End): desenha o destino antes, senão o snap volta
      renderWindow(target);
      smooth = false;
    }
    track.scrollTo({ left: target * TOBA_WHEEL_ITEM, behavior: smooth ? "smooth" : "auto" });
  }

  // Mouse: arrastar como no dedo (o dedo usa a rolagem nativa)
  let drag = null;
  track.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag = { x: event.clientX, left: track.scrollLeft, moved: false };
    track.classList.add("is-dragging");
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 3) drag.moved = true;
    track.scrollLeft = drag.left - dx;
  });
  const endDrag = () => {
    if (!drag) return;
    track.classList.remove("is-dragging");
    const moved = drag.moved;
    drag = null;
    if (moved) {
      track.dataset.justDragged = "1";
      setTimeout(() => delete track.dataset.justDragged, 0);
    }
    goTo(Math.round(track.scrollLeft / TOBA_WHEEL_ITEM));
  };
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);

  // Tocar num valor leva ele para o centro
  track.addEventListener("click", (event) => {
    if (track.dataset.justDragged) return;
    const item = event.target.closest(".toba-wheel-item");
    if (item) goTo(Number(item.dataset.i));
  });

  // Rodinha do mouse (vertical) anda de 1 em 1; a horizontal do trackpad é nativa
  let wheelAcc = 0;
  track.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    wheelAcc += event.deltaY;
    if (Math.abs(wheelAcc) < 40) return;
    const dir = Math.sign(wheelAcc);
    wheelAcc = 0;
    goTo(index + dir);
  }, { passive: false });

  root.querySelectorAll(".toba-wheel-arrow").forEach((btn) => {
    btn.addEventListener("click", () => goTo(index + Number(btn.dataset.dir)));
  });

  root.addEventListener("keydown", (event) => {
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (moves[event.key]) goTo(index + moves[event.key]);
    else if (event.key === "Home") goTo(0);
    else if (event.key === "End") goTo(count - 1);
    else return;
    event.preventDefault();
  });

  track.addEventListener("scroll", onScroll, { passive: true });
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null;
  if (observer) observer.observe(track);
  root.setAttribute("aria-valuenow", valueAt(index));
  root.setAttribute("aria-valuetext", `${format(valueAt(index))}${options.unit ? " " + options.unit : ""}`);
  layout();

  return {
    getValue: () => valueAt(index),
    setValue(v, smooth = false) {
      const target = indexOf(v);
      if (target === index && !smooth) return;
      silent = true;
      index = target;
      renderWindow(target);
      track.scrollLeft = target * TOBA_WHEEL_ITEM;
      paint();
      silent = false;
    },
    destroy() {
      if (observer) observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      container.innerHTML = "";
    },
  };
}

/* ---------------------------------------------------------------------
 * Backup: download e leitura de .json
 * ------------------------------------------------------------------- */
function tobaDownloadJson(data, fileName) {
  const text = JSON.stringify(data, null, 2);
  // No app Android o WebView não baixa arquivo gerado pelo site: grava em Downloads/Toba.
  if (TOBA_NATIVE) {
    if (!TOBA_NATIVE.saveFile(fileName, "application/json", text)) {
      showPageMessage("Não consegui salvar o arquivo em Downloads.", { title: "Não salvou", icon: "💥" });
    }
    return;
  }
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Lê o arquivo escolhido num <input type="file"> e devolve o texto.
// Limpa o input para dar para escolher o mesmo arquivo de novo.
function tobaReadFile(input) {
  const file = input.files && input.files[0];
  input.value = "";
  if (!file) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/* ---------------------------------------------------------------------
 * Notificações do aparelho (sem servidor)
 *   tobaAskNotify()                 pede permissão (chame num toque do usuário)
 *   tobaNotify(title, body, { tag }) mostra, se já tiver permissão
 * Só funciona com o app aberto ou recém-minimizado: sem servidor não dá para
 * agendar. Lembrete com horário vai pela agenda (tobaOpenReminder).
 * ------------------------------------------------------------------- */
// App Android (TobaAndroid/): window.TobaNative existe; no navegador é null.
const TOBA_NATIVE = window.TobaNative || null;

// v1.86: versão do patch, mostrada embaixo do backup na ⚙️ ("APK 2.1 · Patch v1.86").
// TODO patch novo sobe aqui junto da entrada do PATCH-NOTES (CLAUDE.md seção 7).
const TOBA_PATCH_VERSION = "v3.51";

// v2.21: faxina de chave que ninguém lê mais (só apaga, nunca é dado do usuário).
// toba_mapbox_state = plano B do mapa clássico do Drive (v1.69), sem uso desde v1.70.
const TOBA_DEAD_KEYS = ["toba_mapbox_state"];
try { TOBA_DEAD_KEYS.forEach((k) => localStorage.removeItem(k)); } catch (e) { /* sem localStorage: nada a limpar */ }

// Versão do APK pelo User-Agent ("... TobaApp/2.1"); "" no navegador.
function tobaApkVersion() {
  const m = /TobaApp\/([\w.]+)/.exec(navigator.userAgent || "");
  return m ? m[1] : "";
}

function tobaIsApp() {
  return Boolean(TOBA_NATIVE);
}

// v1.80 (APK 1.8): manda os ⭐ favoritos do 🧭 Navegar (TOBA_DRIVE_DB) pro Android Auto.
// Roda em toda página aberta no app e a cada gravação do Drive. APK antigo: não faz nada.
function tobaShareDriveFavs(db) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoFavorites !== "function") return;
  try {
    const data = db || JSON.parse(localStorage.getItem("TOBA_DRIVE_DB") || "null");
    const favs = (data && Array.isArray(data.favorites) ? data.favorites : [])
      .filter((f) => f && Number.isFinite(Number(f.lat)) && Number.isFinite(Number(f.lng)))
      .map((f) => ({
        name: String(f.name || "Favorito"),
        emoji: String(f.emoji || "⭐"),
        address: String(f.address || ""),
        lat: Number(f.lat),
        lng: Number(f.lng),
      }));
    TOBA_NATIVE.autoFavorites(JSON.stringify(favs));
  } catch (err) {
    console.error("Não deu pra mandar os favoritos pro carro", err);
  }
}

// v2.13 (APK 3.4): ajustes do 🧭 Toba Drive pro Android Auto (ponte autoTuning):
// ✏ correções de limite (TOBA_DRIVE_DB.limitFixes) e 🧠 Fator Rafa (driveEtaFactor). O fator
// mora no drive-metrics.js: página que não carrega ele (Bank, Health...) não manda nada,
// pra não apagar o que o Drive/portal já mandou.
function tobaShareDriveTuning(db) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoTuning !== "function" || typeof driveEtaFactor !== "function") return;
  try {
    const data = db || JSON.parse(localStorage.getItem("TOBA_DRIVE_DB") || "null");
    const fixes = (data && Array.isArray(data.limitFixes) ? data.limitFixes : [])
      .filter((f) => f && Number.isFinite(Number(f.lat)) && Number.isFinite(Number(f.lng)) && Number.isFinite(Number(f.head)) && Number(f.kmh))
      .map((f) => ({
        lat: Number(f.lat),
        lng: Number(f.lng),
        head: Number(f.head),
        kmh: Number(f.kmh),
        ...(Number(f.way) ? { way: Number(f.way) } : {}),
        // v2.38 (APK 4.0): trecho desenhado (5 casas = ~1 m) e "nos dois sentidos"; APK velho ignora
        ...(Array.isArray(f.path) && f.path.length >= 2 ? { path: f.path.map((q) => [Math.round(q[0] * 1e5) / 1e5, Math.round(q[1] * 1e5) / 1e5]) } : {}),
        ...(f.both ? { both: true } : {}),
        at: Number(f.at) || 0,
      }))
      .sort((a, b) => a.at - b.at)
      .slice(-500); // v3.26: o app do carro recusa a lista inteira acima de 500 (as mais novas vão; no banco ficam todas)
    TOBA_NATIVE.autoTuning(JSON.stringify({ limitFixes: fixes, etaFactor: driveEtaFactor(data).f }));
  } catch (err) {
    console.error("Não deu pra mandar os ajustes pro carro", err);
  }
}

// v2.02 (APK 2.7): viagem feita SÓ no Android Auto entra no histórico do 🧭 Toba Drive.
// O carro guarda um diário (toba_auto › trips: {at, end, km, dest, lat, lon, arrived, source:"auto", sim?})
// e a ponte TOBA_NATIVE.autoTrips() entrega. Aqui vira viagem do TOBA_DRIVE_DB.trips com
// source "auto" e autoAt = at (o id do carro). Regras:
// - viagem de teste do botão Simular (sim) e de mentirinha (< 300 m sem chegar) ficam fora;
// - o celular seguiu a mesma rota (horário encosta numa viagem dele)? não duplica: a do
//   celular ganha autoAt e, se o carro rodou mais (o celular entrou no meio), fica com o km do carro;
// - apagou do histórico? o at vai pro autoSkip e ela nunca volta.
const TOBA_AUTO_TRIP_GAP_MS = 2 * 60 * 1000;
// v2.03: a viagem caiu no meio (Android Auto reiniciou, recálculo travou e tu parou e
// começou de novo) e tu seguiu pro MESMO destino em até 15 min sem ter chegado? é a MESMA
// viagem: junta na anterior (km somados, fim novo). Só vale pra viagem nova: o que já tá
// no histórico fica como está.
// v2.05: PARADA no caminho (posto, mercado) também: até 1 hora parado, sem ter chegado, e
// seguiu pro mesmo destino = a mesma viagem com uma parada (stops). Pra parada que virou
// viagem separada (ex.: botou o posto como destino), o histórico do Racing tem 🔗 Juntar.
const TOBA_TRIP_CONTINUE_MS = 60 * 60 * 1000;
const TOBA_TRIP_STOP_MS = 3 * 60 * 1000; // parado mais que isso no meio = conta como parada
const TOBA_TRIP_CONTINUE_M = 250;

function tobaTripDist(a, b) {
  const R = 6371008.8;
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// A viagem nova (startedAt, lat, lng) continua a última do banco? devolve ela (ou null)
function tobaTripToContinue(trips, next) {
  if (!Array.isArray(trips) || !next) return null;
  const start = Number(next.startedAt) || 0;
  const lat = Number(next.lat);
  const lng = Number(next.lng);
  if (!start || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  let prev = null;
  trips.forEach((t) => {
    if (t && (Number(t.endedAt) || 0) <= start + TOBA_AUTO_TRIP_GAP_MS && (!prev || (Number(t.endedAt) || 0) > (Number(prev.endedAt) || 0))) prev = t;
  });
  if (!prev || prev.arrived) return null;
  const gap = start - (Number(prev.endedAt) || 0);
  if (gap < -TOBA_AUTO_TRIP_GAP_MS || gap > TOBA_TRIP_CONTINUE_MS) return null;
  const pl = Number(prev.lat);
  const pg = Number(prev.lng);
  if (!Number.isFinite(pl) || !Number.isFinite(pg) || prev.lat === null) return null;
  return tobaTripDist([pl, pg], [lat, lng]) <= TOBA_TRIP_CONTINUE_M ? prev : null;
}

// Gruda o pedaço novo na viagem anterior (mexe em prev)
function tobaJoinTrip(prev, part) {
  // v2.05: ficou parado um tempo entre os pedaços? conta como parada no caminho
  const gap = (Number(part.startedAt) || 0) - (Number(prev.endedAt) || 0);
  if (gap > TOBA_TRIP_STOP_MS) {
    prev.stops = (Number(prev.stops) || 0) + 1;
    prev.stopMs = (Number(prev.stopMs) || 0) + gap; // tempo parado (sai da média de km/h)
  }
  prev.endedAt = Math.max(Number(prev.endedAt) || 0, Number(part.endedAt) || 0);
  prev.km = Math.round(((Number(prev.km) || 0) + (Number(part.km) || 0)) * 10) / 10;
  if (part.arrived) prev.arrived = true;
  if (part.maxKmh) prev.maxKmh = Math.max(Number(prev.maxKmh) || 0, Number(part.maxKmh) || 0);
  if (part.radars) prev.radars = (Number(prev.radars) || 0) + Number(part.radars);
  if (part.cleanSpeed === false) prev.cleanSpeed = false;
  if (part.fuelStop) prev.fuelStop = true;
  if (part.placeId && !prev.placeId) prev.placeId = part.placeId;
  if (part.ghostWin !== undefined) prev.ghostWin = part.ghostWin;
  prev.joined = (Number(prev.joined) || 1) + 1;
  return prev;
}

// todos os "at" do carro que essa viagem já tem (autoAt + os que grudaram nela)
function tobaTripAutoAts(t) {
  const out = [];
  if (t && Number(t.autoAt)) out.push(Number(t.autoAt));
  if (t && Array.isArray(t.autoAts)) t.autoAts.forEach((n) => Number(n) && out.push(Number(n)));
  return out;
}

function tobaTripAddAutoAt(t, at) {
  if (!t.autoAt) {
    t.autoAt = at;
    return;
  }
  if (Number(t.autoAt) === at) return;
  const list = Array.isArray(t.autoAts) ? t.autoAts.map(Number) : [];
  if (!list.includes(at)) list.push(at);
  t.autoAts = list.slice(-20);
}

// v2.14 (APK 3.5): 📍 Marcar pra conferir no Android Auto (botão estilo Waze). O carro só
// anota o lugar (toba_auto › reports: {at, kind "radar"|"limit"|"check", lat, lng, head, kmh,
// limit, street, nav}); a ponte entrega e o 🧭 Toba Drive guarda em TOBA_DRIVE_DB.reports pra
// corrigir com calma no celular. Depois de guardar, avisa o carro pra apagar (autoReportsDone).
function tobaReadAutoReports() {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoReports !== "function") return [];
  try {
    const arr = JSON.parse(TOBA_NATIVE.autoReports() || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (err) {
    return [];
  }
}

function tobaAutoReportsDone(ats) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoReportsDone !== "function" || !Array.isArray(ats) || !ats.length) return;
  try {
    TOBA_NATIVE.autoReportsDone(JSON.stringify(ats.map(Number)));
  } catch (err) {
    /* fica no carro e entra de novo na próxima (o "at" não duplica) */
  }
}

function tobaReadAutoTrips() {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.autoTrips !== "function") return [];
  try {
    const arr = JSON.parse(TOBA_NATIVE.autoTrips() || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (err) {
    return [];
  }
}

// Junta as viagens do carro no banco do Drive (mexe no objeto). Devolve quantas mudaram.
// v2.13: mesma regra do gameTripExtras do celular: limite conhecido em 50%+ do tempo e
// menos de 3 s acima (o carro só conta estouro de 4 s+ seguidos). null = APK antigo.
function tobaAutoClean(c, at, end) {
  if (!c || c.limitS === undefined || c.limitS === null) return null;
  const secs = Math.max(1, (end - at) / 1000);
  return Number(c.limitS) >= secs * 0.5 && (Number(c.overS) || 0) < 3;
}

function tobaMergeAutoTrips(db, carTrips = tobaReadAutoTrips()) {
  if (!db || !Array.isArray(db.trips) || !Array.isArray(carTrips) || !carTrips.length) return 0;
  const skip = new Set((Array.isArray(db.autoSkip) ? db.autoSkip : []).map(Number));
  // v2.03: "at" -> viagem do banco (autoAt e os autoAts das viagens que grudaram)
  const owner = new Map();
  db.trips.forEach((t) => tobaTripAutoAts(t).forEach((at) => owner.set(at, t)));
  let changed = 0;
  carTrips.forEach((c) => {
    const at = Number(c && c.at);
    if (!at || c.sim === true || skip.has(at)) return;
    const end = Math.max(at, Number(c.end) || at);
    const km = Math.round((Number(c.km) || 0) * 10) / 10;
    const mine = owner.get(at);
    if (mine) {
      // v2.03: o carro continuou essa viagem (mesmo "at", fim e km maiores): atualiza a que já entrou
      let upd = false;
      if (end > (Number(mine.endedAt) || 0) + 30000 && Number(mine.autoAt) === at && !(Array.isArray(mine.autoAts) && mine.autoAts.length)) {
        mine.endedAt = end;
        upd = true;
      }
      if (km > (Number(mine.km) || 0) && Number(mine.autoAt) === at && !(Array.isArray(mine.autoAts) && mine.autoAts.length)) {
        mine.km = km;
        upd = true;
      }
      if (c.arrived && !mine.arrived) {
        mine.arrived = true;
        upd = true;
      }
      // v2.13: o carro continuou: o 😇 limpo também é refeito com o tempo todo
      const clean = tobaAutoClean(c, at, end);
      if (clean !== null && Number(mine.autoAt) === at && mine.source === "auto" && mine.cleanSpeed !== clean) {
        mine.cleanSpeed = clean;
        upd = true;
      }
      if (upd) changed += 1;
      return;
    }
    if (km < 0.3 && !c.arrived) return;
    const twin = db.trips.find((t) => t && t.source !== "auto"
      && (Number(t.startedAt) || 0) <= end + TOBA_AUTO_TRIP_GAP_MS
      && (Number(t.endedAt) || Number(t.startedAt) || 0) >= at - TOBA_AUTO_TRIP_GAP_MS);
    changed += 1;
    if (twin) {
      tobaTripAddAutoAt(twin, at); // v2.03: guarda os dois "at" (antes um apagava o outro)
      owner.set(at, twin);
      if (km > (Number(twin.km) || 0)) {
        twin.km = km;
        twin.startedAt = Math.min(Number(twin.startedAt) || at, at);
      }
      if (c.arrived) twin.arrived = true;
      // v2.13: o celular não contou o limite (modo jogo desligado)? fica o do carro
      const clean = tobaAutoClean(c, at, end);
      if (clean !== null && twin.cleanSpeed === undefined) twin.cleanSpeed = clean;
      return;
    }
    const lat = Number(c.lat);
    const lng = Number(c.lon ?? c.lng);
    const okPoint = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
    const part = {
      id: `t-auto-${at}`,
      date: toIsoDate(new Date(at)),
      startedAt: at,
      endedAt: end,
      name: String(c.dest || "Destino"),
      lat: okPoint ? lat : null,
      lng: okPoint ? lng : null,
      km,
      arrived: Boolean(c.arrived),
      source: "auto",
      autoAt: at,
    };
    // v2.13 (APK 3.4): o carro manda o tempo no limite (😇 Pé de anjo / 🧘 Motorista de
    // comercial) e a previsão da TomTom do começo (🧠 Fator Rafa). APK antigo não manda.
    const clean = tobaAutoClean(c, at, end);
    if (clean !== null) part.cleanSpeed = clean;
    if (Number(c.eta) > 0) part.etaS = Math.round(Number(c.eta));
    // v2.03: viagem do carro que caiu e voltou pro mesmo destino = a mesma viagem
    const prev = okPoint ? tobaTripToContinue(db.trips, part) : null;
    if (prev) {
      tobaJoinTrip(prev, part);
      tobaTripAddAutoAt(prev, at);
      owner.set(at, prev);
      return;
    }
    db.trips.push(part);
    owner.set(at, part);
  });
  if (changed) {
    db.trips.sort((a, b) => (Number(a.startedAt) || 0) - (Number(b.startedAt) || 0));
    // v2.20: sem corte de 500 (apagava viagem antiga e os km do Drive desciam)
  }
  return changed;
}

// Fora do Toba Drive (hub do Racing, portal...): junta direto no localStorage.
// No Toba Drive quem junta é o drive-core (no driveDb da memória, pra não gravar por cima).
function tobaSyncAutoTrips() {
  if (window.TOBA_DRIVE_LIVE) return 0;
  const cars = tobaReadAutoTrips();
  if (!cars.length) return 0;
  let raw = null;
  let db;
  try {
    raw = localStorage.getItem("TOBA_DRIVE_DB");
    db = raw ? JSON.parse(raw) : { version: 1, favorites: [], recent: [], trips: [] };
  } catch (err) {
    return 0; // banco ilegível: não grava por cima
  }
  if (!db || typeof db !== "object" || Array.isArray(db)) return 0;
  if (!Array.isArray(db.trips)) db.trips = [];
  const n = tobaMergeAutoTrips(db, cars);
  if (!n) return 0;
  return tobaStoreDb("TOBA_DRIVE_DB", "TOBA_DRIVE_DB_AUTO_BACKUP", JSON.stringify(db)) ? n : 0; // v2.78
}

const TOBA_ICON_URL = (() => {
  try {
    return new URL("../icons/icon-192.png", document.currentScript.src).href;
  } catch (err) {
    return "";
  }
})();

function tobaCanNotify() {
  return "Notification" in window && Notification.permission === "granted";
}

async function tobaAskNotify() {
  if (TOBA_NATIVE) {
    if (!TOBA_NATIVE.canPostNotifications()) TOBA_NATIVE.requestNotificationPermission();
    return TOBA_NATIVE.canPostNotifications();
  }
  if (!("Notification" in window)) return false;
  if (Notification.permission !== "default") return Notification.permission === "granted";
  try {
    return (await Notification.requestPermission()) === "granted";
  } catch (err) {
    return false;
  }
}

async function tobaNotify(title, body, options = {}) {
  if (!tobaCanNotify()) return false;
  const config = {
    body,
    icon: TOBA_ICON_URL,
    badge: TOBA_ICON_URL,
    tag: options.tag || "toba",
    renotify: true,
    vibrate: options.vibrate || [250, 120, 250],
    data: { url: location.href },
  };
  try {
    // No Android só o service worker pode mostrar notificação.
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.showNotification(title, config);
    else new Notification(title, config);
    return true;
  } catch (err) {
    console.warn("Notificação não mostrada:", err);
    return false;
  }
}

/* ---------------------------------------------------------------------
 * Lembrete na agenda (.ics): o calendário do celular é quem avisa no
 * horário, mesmo com o app fechado e offline. Nada é gravado no banco.
 *   tobaOpenReminder({
 *     id: "pesagem",                  // fixo: importar de novo atualiza em vez de duplicar
 *     title: "⚖️ Hora da pesagem",    // título do evento
 *     message: "texto do aviso",
 *     times: ["07:30"],               // um evento por horário (dá para editar na folha)
 *     days: ["MO"],                   // MO TU WE TH FR SA SU
 *   });
 * ------------------------------------------------------------------- */
const TOBA_WEEK_DAYS = [
  ["MO", "Seg"], ["TU", "Ter"], ["WE", "Qua"], ["TH", "Qui"], ["FR", "Sex"], ["SA", "Sáb"], ["SU", "Dom"],
];

let tobaReminderConfig = null;

function tobaIcsEscape(text) {
  return String(text || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function tobaIcsDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

// Primeiro dia (de hoje em diante) que cai num dos dias escolhidos: a
// agenda exige que o início bata com a repetição.
function tobaIcsFirstDate(time, days) {
  const [h, m] = time.split(":").map(Number);
  const jsDays = days.map((code) => (TOBA_WEEK_DAYS.findIndex(([c]) => c === code) + 1) % 7);
  const date = new Date();
  date.setHours(h, m, 0, 0);
  for (let i = 0; i < 7 && !jsDays.includes(date.getDay()); i++) date.setDate(date.getDate() + 1);
  return date;
}

function tobaBuildIcs({ id, title, message, times, days }) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const url = location.href.split(/[?#]/)[0];
  const rule = days.length === 7 ? "FREQ=DAILY" : `FREQ=WEEKLY;BYDAY=${days.join(",")}`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Toba Solutions//Lembretes//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  times.forEach((time) => {
    lines.push(
      "BEGIN:VEVENT",
      `UID:toba-${id}-${time.replace(":", "")}@toba-solutions`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${tobaIcsDate(tobaIcsFirstDate(time, days))}`,
      "DURATION:PT5M",
      `RRULE:${rule}`,
      `SUMMARY:${tobaIcsEscape(title)}`,
      `DESCRIPTION:${tobaIcsEscape(`${message}\n${url}`)}`,
      `URL:${url}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${tobaIcsEscape(message)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

function tobaDownloadIcs(config, fileName) {
  const blob = new Blob([tobaBuildIcs(config)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TOBA_REMINDER_HTML = `
<div class="toba-modal" id="tobaReminderModal" role="dialog" aria-modal="true" aria-labelledby="tobaReminderTitle">
  <div class="toba-sheet">
    <div class="toba-sheet-header">
      <h3 id="tobaReminderTitle">🔔 Lembrete</h3>
      <button type="button" class="close-btn" data-close aria-label="Fechar">✕</button>
    </div>
    <form data-submit="tobaSaveReminder">
      <p class="toba-sheet-text toba-reminder-msg" id="tobaReminderText"></p>
      <div class="form-group">
        <label>Horário</label>
        <div class="toba-reminder-times" id="tobaReminderTimes"></div>
      </div>
      <div class="form-group">
        <label>Dias</label>
        <div class="toba-days" id="tobaReminderDays"></div>
      </div>
      <p class="toba-reminder-help" id="tobaReminderHelp"></p>
      <div class="toba-sheet-footer">
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="tobaReminderOff" data-click="tobaClearReminder" hidden>Desligar</button>
          <button type="submit" class="btn btn-primary" id="tobaReminderSave">📅 Criar na agenda</button>
        </div>
      </div>
    </form>
  </div>
</div>`;

function tobaOpenReminder(config) {
  if (!document.getElementById("tobaReminderModal")) document.body.insertAdjacentHTML("beforeend", TOBA_REMINDER_HTML);
  tobaReminderConfig = config;
  // No app o próprio Toba avisa (alarme do Android); no navegador vai pela agenda.
  let saved = null;
  if (TOBA_NATIVE) {
    try {
      saved = JSON.parse(TOBA_NATIVE.getReminder(config.id) || "null");
    } catch (err) {
      saved = null;
    }
  }
  const times = saved?.times?.length ? saved.times : config.times;
  const days = saved?.days?.length ? saved.days : config.days;
  document.getElementById("tobaReminderHelp").innerHTML = TOBA_NATIVE
    ? `O Toba avisa nesses horários, mesmo com o app fechado.${saved ? " <b>Ligado.</b>" : ""}`
    : "Baixa um arquivo de agenda. Abra ele e toque em <b>Adicionar</b>: o calendário do celular avisa no horário, mesmo com o app fechado. Para mudar depois, crie de novo (substitui) ou apague na agenda.";
  document.getElementById("tobaReminderSave").textContent = TOBA_NATIVE ? (saved ? "🔔 Salvar" : "🔔 Ligar lembrete") : "📅 Criar na agenda";
  document.getElementById("tobaReminderOff").hidden = !saved;
  document.getElementById("tobaReminderTitle").textContent = config.title;
  document.getElementById("tobaReminderText").textContent = `Aviso: "${config.message}"`;
  document.getElementById("tobaReminderTimes").innerHTML = times
    .map((time, i) => `<input type="time" class="form-control" value="${escapeHtml(time)}" required aria-label="Horário ${i + 1}" />`)
    .join("");
  document.getElementById("tobaReminderDays").innerHTML = TOBA_WEEK_DAYS
    .map(([code, label]) => `<label class="toba-day"><input type="checkbox" value="${code}"${days.includes(code) ? " checked" : ""} /><span>${label}</span></label>`)
    .join("");
  openTobaModal("tobaReminderModal");
}

tobaActions({
  tobaUndoRun,
  tobaSaveReminder: async (form) => {
    if (!tobaReminderConfig) return;
    const times = [...new Set([...form.querySelectorAll("#tobaReminderTimes input")].map((input) => input.value).filter(Boolean))].sort();
    const days = [...form.querySelectorAll("#tobaReminderDays input:checked")].map((input) => input.value);
    if (!times.length || !days.length) {
      showPageMessage("Escolha pelo menos um horário e um dia.", { title: "Faltou escolher", icon: "🗓️" });
      return;
    }
    if (TOBA_NATIVE) {
      const { id, title, message } = tobaReminderConfig;
      const url = location.href.split(/[?#]/)[0];
      if (!TOBA_NATIVE.setReminder(id, JSON.stringify({ title, message, times, days, url }))) {
        showPageMessage("Não consegui ligar o lembrete.", { title: "Ops", icon: "😵" });
        return;
      }
      tobaAskNotify();
      closeTobaModal("tobaReminderModal");
      tobaToast(`🔔 Lembrete ligado: ${times.join(", ")}`);
      return;
    }
    tobaDownloadIcs({ ...tobaReminderConfig, times, days }, `toba-lembrete-${tobaReminderConfig.id}.ics`);
    closeTobaModal("tobaReminderModal");
    tobaToast("📅 Arquivo baixado: abra para pôr na agenda");
  },
  tobaClearReminder: () => {
    if (!TOBA_NATIVE || !tobaReminderConfig) return;
    TOBA_NATIVE.clearReminder(tobaReminderConfig.id);
    closeTobaModal("tobaReminderModal");
    tobaToast("🔕 Lembrete desligado");
  },
});

/* ---------------------------------------------------------------------
 * Engrenagem ⚙️ padrão: "Configurações" = itens da página + Dados & Backup
 *   tobaSetupApp({
 *     name: "Toba Bank",
 *     exportBackup: () => {...},            // baixa o .json do app
 *     importBackup: async (text) => {...},  // recebe o texto do arquivo
 *     resetData: async () => {...},         // apaga só os dados do app (opcional)
 *     dataHint: "texto",                    // opcional: explica o backup
 *   });
 * O que for só da página fica num <div id="tobaSettingsExtra" hidden> no
 * HTML; ele é movido para dentro da folha de configurações.
 * Qualquer botão com data-click="openSettings" abre a folha.
 * ------------------------------------------------------------------- */
const TOBA_APP = { name: "Toba", exportBackup: null, importBackup: null, resetData: null, dataHint: "" };

function tobaSetupApp(config) {
  Object.assign(TOBA_APP, config);
}

const TOBA_SHELL_HTML = `
<div class="toba-modal toba-dialog" id="tobaDialog" data-backdrop="static" role="alertdialog" aria-modal="true" aria-labelledby="tobaDialogTitle">
  <div class="toba-dialog-box">
    <div class="toba-dialog-icon" id="tobaDialogIcon"></div>
    <div class="toba-dialog-title" id="tobaDialogTitle"></div>
    <div class="toba-dialog-text" id="tobaDialogText"></div>
    <div class="toba-dialog-actions">
      <button type="button" class="btn btn-secondary" id="tobaDialogCancel" data-click="tobaDialogCancel">Cancelar</button>
      <button type="button" class="btn btn-primary" id="tobaDialogOk" data-click="tobaDialogOk">OK</button>
    </div>
  </div>
</div>
<div class="toba-toast" id="tobaToast" role="status" aria-live="polite"></div>`;

const TOBA_SETTINGS_HTML = `
<div class="toba-modal" id="settingsModal" role="dialog" aria-modal="true" aria-labelledby="settingsModalTitle">
  <div class="toba-sheet">
    <div class="toba-sheet-header">
      <h3 id="settingsModalTitle">⚙️ Configurações</h3>
      <button type="button" class="close-btn" data-close aria-label="Fechar">✕</button>
    </div>
    <div id="tobaSettingsSlot"></div>
    <div class="toba-settings-section">
      <div class="toba-settings-label">💾 Dados</div>
      <button type="button" class="toba-menu-btn" data-open="tobaDataModal">
        <span class="toba-menu-icon">💾</span>
        <span class="toba-menu-text">
          <span class="toba-menu-title">Dados &amp; Backup</span>
          <span class="toba-menu-desc" id="tobaDataMenuDesc">Baixar, restaurar ou apagar os dados</span>
        </span>
        <span class="toba-hub-chevron">›</span>
      </button>
    </div>
    <p class="toba-version-line" id="tobaVersionLine"></p>
  </div>
</div>
<div class="toba-modal" id="tobaDataModal" role="dialog" aria-modal="true" aria-labelledby="tobaDataModalTitle">
  <div class="toba-sheet">
    <div class="toba-sheet-header">
      <h3 id="tobaDataModalTitle">💾 Dados &amp; Backup</h3>
      <button type="button" class="close-btn" data-close aria-label="Fechar">✕</button>
    </div>
    <p class="toba-sheet-text" id="tobaDataHint"></p>
    <div class="toba-menu">
      <button type="button" class="toba-menu-btn" data-click="tobaExportBackup">
        <span class="toba-menu-icon">📥</span>
        <span class="toba-menu-text">
          <span class="toba-menu-title">Baixar backup</span>
          <span class="toba-menu-desc">Salva um arquivo .json no aparelho</span>
        </span>
        <span class="toba-hub-chevron">›</span>
      </button>
      <button type="button" class="toba-menu-btn" data-click="tobaPickBackup">
        <span class="toba-menu-icon">📤</span>
        <span class="toba-menu-text">
          <span class="toba-menu-title">Restaurar backup</span>
          <span class="toba-menu-desc">Escolhe um .json e troca os dados atuais</span>
        </span>
        <span class="toba-hub-chevron">›</span>
      </button>
      <button type="button" class="toba-menu-btn" data-click="tobaOpenSpace">
        <span class="toba-menu-icon">📦</span>
        <span class="toba-menu-text">
          <span class="toba-menu-title">Espaço usado</span>
          <span class="toba-menu-desc" id="tobaSpaceMenuDesc">Quanto da memória do navegador cada app ocupa</span>
        </span>
        <span class="toba-hub-chevron">›</span>
      </button>
    </div>
    <input type="file" id="tobaImportInput" accept=".json,application/json" hidden data-change="tobaImportBackup" />
    <div class="toba-settings-section" id="tobaDangerSection">
      <div class="toba-settings-label is-danger">☢️ Zona de perigo</div>
      <button type="button" class="toba-menu-btn is-danger" data-click="tobaResetData" id="tobaResetBtn">
        <span class="toba-menu-icon">🗑️</span>
        <span class="toba-menu-text">
          <span class="toba-menu-title" id="tobaResetTitle">Apagar tudo</span>
          <span class="toba-menu-desc">Não dá para desfazer. Baixe um backup antes!</span>
        </span>
      </button>
    </div>
  </div>
</div>
<div class="toba-modal" id="tobaSpaceModal" role="dialog" aria-modal="true" aria-labelledby="tobaSpaceModalTitle">
  <div class="toba-sheet">
    <div class="toba-sheet-header">
      <h3 id="tobaSpaceModalTitle">📦 Espaço usado</h3>
      <button type="button" class="close-btn" data-close aria-label="Fechar">✕</button>
    </div>
    <div id="tobaSpaceBody"></div>
  </div>
</div>`;

function ensureTobaShell() {
  if (document.getElementById("tobaDialog")) return;
  document.body.insertAdjacentHTML("beforeend", TOBA_SHELL_HTML);
}

function ensureTobaSettings() {
  if (document.getElementById("settingsModal")) return;
  document.body.insertAdjacentHTML("beforeend", TOBA_SETTINGS_HTML);
  const extra = document.getElementById("tobaSettingsExtra");
  if (extra) {
    extra.hidden = false;
    document.getElementById("tobaSettingsSlot").appendChild(extra);
  }
  document.getElementById("tobaDataHint").textContent = TOBA_APP.dataHint ||
    `O backup é um arquivo .json só com os dados do ${TOBA_APP.name}. Guarde no Drive de vez em quando, vai que...`;
  document.getElementById("tobaResetTitle").textContent = `Apagar tudo do ${TOBA_APP.name}`;
  const apk = tobaApkVersion();
  document.getElementById("tobaVersionLine").textContent =
    `${apk ? `APK ${apk}` : "Site"} · Patch ${TOBA_PATCH_VERSION}`;
  // Sem resetData (ex.: portal), a zona de perigo nem aparece.
  if (!TOBA_APP.resetData) {
    document.getElementById("tobaDangerSection").hidden = true;
    document.getElementById("tobaDataMenuDesc").textContent = "Baixar ou restaurar o backup";
  }
}

function openDataModal() {
  ensureTobaSettings();
  openTobaModal("settingsModal");
}

function closeDataModal() {
  closeTobaModal("tobaDataModal");
  closeTobaModal("settingsModal");
}

tobaActions({
  tobaDialogOk: () => resolveTobaDialog(true),
  tobaDialogCancel: () => resolveTobaDialog(false),
  openSettings: openDataModal,
  tobaExportBackup: () => {
    if (TOBA_APP.exportBackup) TOBA_APP.exportBackup();
  },
  tobaPickBackup: () => document.getElementById("tobaImportInput").click(),
  tobaImportBackup: async (input) => {
    let text;
    try {
      text = await tobaReadFile(input);
    } catch (err) {
      showPageMessage("Não consegui abrir esse arquivo.", { title: "Arquivo ilegível", icon: "😵" });
      return;
    }
    if (text !== null && TOBA_APP.importBackup) await TOBA_APP.importBackup(text);
  },
  tobaResetData: () => {
    if (TOBA_APP.resetData) return TOBA_APP.resetData();
  },
  tobaOpenSpace: () => {
    document.getElementById("tobaSpaceBody").innerHTML = renderTobaSpace();
    openTobaModal("tobaSpaceModal");
  },
});

/* ---------------------------------------------------------------------
 * 📦 Espaço usado (v2.20, pedido do Rafa: "não sei quanto tá minha DB")
 * Só LÊ o localStorage. O navegador guarda texto em UTF-16 (2 bytes por
 * letra) e o Chrome/WebView do app aguentam ~10 MB por site (chave + valor).
 * Cópia = <CHAVE>_AUTO_BACKUP / _PRE_..._BACKUP / _CORRUPT_ (segurança, não é dado novo).
 * Cache = coisa que se baixa de novo sozinha (ícones, radares, séries do treino...).
 * ------------------------------------------------------------------- */
const TOBA_SPACE_LIMIT = 10 * 1024 * 1024;
const TOBA_SPACE_APPS = [
  { id: "health", label: "Health + Fit", emoji: "🫀", re: /^(TOBA_HEALTH|toba_health|toba_screen)/i },
  { id: "bank", label: "Bank", emoji: "🏦", re: /^(TOBA_BANK|toba_bank)/i },
  { id: "drive", label: "Drive", emoji: "🧭", re: /^(TOBA_DRIVE|toba_drive|toba_tomtom|toba_auto)/i },
  { id: "routine", label: "Routine", emoji: "✅", re: /^(TOBA_ROUTINE|toba_routine)/i },
  { id: "kitchen", label: "Kitchen", emoji: "🍳", re: /^(TOBA_KITCHEN|toba_kitchen)/i },
  { id: "diet", label: "Ozemtoba", emoji: "🍽️", re: /^(TOBA_DIET|toba_diet)/i },
  { id: "racing", label: "Racing", emoji: "🏎️", re: /^(TOBA_RACING|toba_racing)/i },
  { id: "turism", label: "Tourism", emoji: "🌎", re: /^(TOBA_TURISM|toba_turism)/i },
  { id: "player", label: "Perfil", emoji: "🎮", re: /^(TOBA_PLAYER|toba_player)/i },
  { id: "cloud", label: "Conta e amigos", emoji: "☁️", re: /^(toba_cloud|toba_social)/i },
];

function tobaSpaceKind(key) {
  if (/_AUTO_BACKUP$|_PRE_[A-Z_]*BACKUP$|_CORRUPT_/i.test(key)) return "copy";
  if (/^TOBA_[A-Z]+_DB$/.test(key)) return "data";
  if (/(_cache|_icons|_ex_detail|_state|_nospeed)$/i.test(key)) return "cache";
  return "prefs";
}

function tobaSpaceRead() {
  const apps = new Map();
  const other = { id: "other", label: "Outros", emoji: "🧩" };
  let total = 0;
  let count = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === null) continue;
      const value = localStorage.getItem(key) || "";
      const bytes = (key.length + value.length) * 2;
      const app = TOBA_SPACE_APPS.find((a) => a.re.test(key)) || other;
      if (!apps.has(app.id)) apps.set(app.id, { ...app, data: 0, copy: 0, cache: 0, prefs: 0, total: 0 });
      const row = apps.get(app.id);
      row[tobaSpaceKind(key)] += bytes;
      row.total += bytes;
      total += bytes;
      count += 1;
    }
  } catch (err) {
    return null;
  }
  return { total, count, apps: [...apps.values()].sort((a, b) => b.total - a.total) };
}

function tobaSpaceFmt(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} MB`;
  return `${Math.max(bytes ? 1 : 0, Math.round(bytes / 1024)).toLocaleString("pt-BR")} KB`;
}

function renderTobaSpace() {
  const r = tobaSpaceRead();
  if (!r) return `<p class="toba-sheet-text">Não consegui ler a memória do navegador agora.</p>`;
  const pct = Math.min(100, Math.round((r.total / TOBA_SPACE_LIMIT) * 100));
  const level = pct >= 80 ? "is-bad" : pct >= 60 ? "is-warn" : "is-ok";
  const copies = r.apps.reduce((sum, a) => sum + a.copy, 0);
  const cloba = pct >= 80
    ? "🚨 Tá apertado, painho! Baixa um backup geral agora. Se encher, o Toba ainda salva, mas sem a cópia de segurança."
    : pct >= 60
      ? "👀 Passou da metade. Ainda tem chão, mas fica de olho de vez em quando."
      : "😎 Sobra espaço pra caramba. Pode lançar dado à vontade.";
  const rows = r.apps.map((a) => {
    const w = r.total ? Math.max(1, Math.round((a.total / r.total) * 100)) : 0;
    const bits = [
      a.data ? `banco ${tobaSpaceFmt(a.data)}` : "",
      a.copy ? `cópias ${tobaSpaceFmt(a.copy)}` : "",
      a.cache ? `cache ${tobaSpaceFmt(a.cache)}` : "",
      a.prefs ? `ajustes ${tobaSpaceFmt(a.prefs)}` : "",
    ].filter(Boolean).join(" · ");
    return `<div class="toba-space-row">
      <div class="toba-space-top"><span>${a.emoji} ${a.label}</span><strong>${tobaSpaceFmt(a.total)}</strong></div>
      <div class="toba-space-bar"><span style="width:${w}%"></span></div>
      <div class="toba-space-sub">${bits}</div>
    </div>`;
  }).join("");
  return `
    <div class="toba-space-hero ${level}">
      <div class="toba-space-big">${tobaSpaceFmt(r.total)}</div>
      <div class="toba-space-of">de ~${tobaSpaceFmt(TOBA_SPACE_LIMIT)} · ${pct}%</div>
      <div class="toba-space-meter"><span style="width:${Math.max(pct, 1)}%"></span></div>
    </div>
    <p class="toba-sheet-text">${cloba}</p>
    <div class="toba-space-list">${rows}</div>
    <p class="toba-sheet-text toba-space-foot">Neste aparelho, ${r.count} chaves no total. ${copies ? `${tobaSpaceFmt(copies)} são cópias de segurança. A cópia do valor anterior de cada banco (_AUTO_BACKUP) o Toba tira sozinho se precisar de espaço pra salvar; as outras ficam.` : ""} O limite é uma estimativa (~10 MB no app e no Chrome). A ☁️ Conta Toba não tem esse limite.</p>`;
}

document.addEventListener("DOMContentLoaded", () => {
  ensureTobaShell();
  ensureTobaSettings();
  tobaPageHeading();
  tobaSyncAutoTrips(); // v2.02: viagens do Android Auto pro histórico do Drive
  tobaShareDriveFavs();
  tobaShareDriveTuning(); // v2.13
});
