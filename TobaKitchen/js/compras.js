/* =====================================================================
 * Toba Kitchen · Lista de compras (js/compras.js, desde v1.53; refeita na v3.14)
 * - 🧺 Escolher (compras-escolher.js): as prateleiras em quadradinhos.
 * - 🛒 Lista: corredor por corredor, na ordem do mercado da pessoa. Tocou na
 *   linha = foi pro carrinho; tocou na quantidade = folha do item.
 * - Ingrediente de receita: marcado fica em db.shopping[segunda].checked.
 * - Escolhido: mora em db.extras com o próprio "checked", vale pra qualquer
 *   semana até sair da lista. Igual a um ingrediente = uma linha só.
 * - 🏁 Fechar a compra: limpa o carrinho e guarda em db.lastTrip.
 * Contas em compras-contas.js. Toda gravação passa pelo kitchenCommit.
 * ===================================================================== */
const SHOP_LINGER_MS = 1100; // tocou: a linha espera no lugar, pra próxima não pular debaixo do dedo
let shopMonday = initialShopWeek();
let shopThisWeek = kitchenWeekMonday();
let shopLinger = new Set(); // já no carrinho, ainda no lugar
let shopLingerTimer = 0;
let shopUndoFn = null;
let shopUndoTimer = 0;
let shopItem = null; // { key, extra } aberto na folha
let shopWakeLock = null;

const shopCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shopListOpen = () => !document.getElementById("viewList").hidden;
const shopPlural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const shopItemKey = (i) => `${i.extra ? "x" : "i"}:${i.key}`;

function initialShopWeek() {
  const param = new URLSearchParams(window.location.search).get("semana");
  return param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? kitchenWeekMonday(param) : kitchenWeekMonday();
}

function shopWeekLabel(monday) {
  return `${isoToBrDate(monday).slice(0, 5)} a ${isoToBrDate(kitchenAddDays(monday, 6)).slice(0, 5)}`;
}

function shopWeekName(monday) {
  if (monday === shopThisWeek) return "Receitas desta semana";
  if (monday === kitchenAddDays(shopThisWeek, 7)) return "Receitas da semana que vem";
  return `Receitas de ${shopWeekLabel(monday)}`;
}

/* ---------------------------------------------------------------------
 * Movimento: quem muda de lugar desliza, e o emoji voa até o carrinho
 * ------------------------------------------------------------------- */
function shopFlip(render) {
  if (shopCalm()) return render();
  const before = new Map([...document.querySelectorAll("[data-flip]")].map((el) => [el.dataset.flip, el.getBoundingClientRect().top]));
  render();
  document.querySelectorAll("[data-flip]").forEach((el) => {
    const old = before.get(el.dataset.flip);
    const top = el.getBoundingClientRect().top;
    if (old === undefined || Math.abs(old - top) < 1 || top > window.innerHeight + 200) return;
    el.animate([{ transform: `translateY(${old - top}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
}

function shopFly(from, emoji, target) {
  if (shopCalm() || !from || !target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (!b.width) return;
  const ghost = document.createElement("span");
  ghost.className = "sh-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = emoji;
  ghost.style.left = `${a.left + a.width / 2 - 16}px`;
  ghost.style.top = `${a.top + a.height / 2 - 16}px`;
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  ghost.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) scale(1.35)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.55)`, opacity: 0.7 },
  ], { duration: 460, easing: "ease-in-out" }).finished.catch(() => {}).then(() => {
    ghost.remove();
    if (target.isConnected) target.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 220 });
  });
}

// Carrinho grande se ele tá na tela; senão, o da faixa presa em cima
function shopCartTarget() {
  const big = document.querySelector("#shopHero .sh-cart");
  if (big && big.getBoundingClientRect().bottom > 70) return big;
  return document.querySelector("#listStrip .sh-strip-cart");
}

/* ---------------------------------------------------------------------
 * Faixa dos corredores (nas duas abas): fica presa em cima, diz onde você
 * está e leva pro corredor tocado
 * ------------------------------------------------------------------- */
function shopStripHtml(groups, action, first = "") {
  return first + groups.map((g) => `
    <button type="button" class="sh-stop${g.done ? " is-done" : ""}${g.n ? " has-n" : ""}" style="--rc:${g.color}" data-click="${action}" data-aisle="${g.key}" aria-label="${escapeHtml(g.name)}${g.label ? `: ${g.label}` : ""}"><i>${g.icon}</i>${g.done ? "<b>✓</b>" : g.n ? `<b>${g.n}</b>` : ""}</button>`).join("");
}

function setShopStrip(id, html) {
  const strip = document.getElementById(id);
  const at = strip.scrollLeft;
  strip.innerHTML = html;
  strip.scrollLeft = at;
}

const shopBar = () => document.getElementById(shopListOpen() ? "listBar" : "pickBar");

function jumpAisle(el) {
  const box = document.getElementById(`${shopListOpen() ? "list" : "pick"}-${el.dataset.aisle}`);
  if (!box) return;
  const top = box.getBoundingClientRect().top + window.scrollY - shopBar().offsetHeight - 6;
  window.scrollTo({ top, behavior: shopCalm() ? "auto" : "smooth" });
}

let shopSpyWait = false;
function shopSpy() {
  shopSpyWait = false;
  const bar = shopBar();
  const strip = bar.querySelector(".sh-strip");
  if (bar.hidden || !strip) return;
  const edge = bar.getBoundingClientRect().bottom + 24;
  const boxes = [...document.querySelectorAll(shopListOpen() ? "#shopList [data-aisle-box]" : "#pickGroups [data-aisle-box]")];
  const now = boxes.filter((b) => b.getBoundingClientRect().top <= edge).pop();
  strip.querySelectorAll(".sh-stop").forEach((stop) => {
    const on = Boolean(now) && stop.dataset.aisle === now.dataset.aisleBox;
    if (on && !stop.classList.contains("is-now")) strip.scrollTo({ left: stop.offsetLeft - strip.clientWidth / 2 + stop.offsetWidth / 2, behavior: shopCalm() ? "auto" : "smooth" });
    stop.classList.toggle("is-now", on);
  });
}

window.addEventListener("scroll", () => {
  if (shopSpyWait) return;
  shopSpyWait = true;
  requestAnimationFrame(shopSpy);
}, { passive: true });

/* ---------------------------------------------------------------------
 * 🛒 Lista
 * ------------------------------------------------------------------- */
// Onde cada coisa cai no carrinho (x, y, giro); de baixo pra cima
const SHOP_PILE = [[28, 38, -8], [50, 40, 6], [72, 38, -4], [93, 36, 12], [38, 20, 12], [61, 21, -10], [83, 19, 6], [50, 3, -6], [72, 2, 9]];

function shopCartHtml(got) {
  const last = got.slice(-SHOP_PILE.length);
  return `
    <button type="button" class="sh-cart${got.length ? " has-items" : ""}" data-click="jumpCart" aria-label="${got.length ? `Carrinho com ${shopPlural(got.length, "item", "itens")}` : "Carrinho vazio"}">
      <span class="sh-pile" aria-hidden="true">${last.map((i, n) => `<i style="left:${SHOP_PILE[n][0]}px;top:${SHOP_PILE[n][1]}px;--turn:${SHOP_PILE[n][2]}deg">${i.info.emoji}</i>`).join("")}</span>
      <svg viewBox="0 0 132 112" aria-hidden="true"><path class="sh-cart-basket" d="M22 44h96l-9 40H33z"/><path class="sh-cart-line" d="M4 22h11l18 62h76l9-40H22M29 58h86M32 71h80M48 44l5 40M70 44v40M93 44l-4 40M33 84l-4 9h82"/><circle cx="42" cy="101" r="6"/><circle cx="98" cy="101" r="6"/></svg>
    </button>`;
}

function renderShopHero(v) {
  const got = v.cart;
  const total = v.missing.length + got.length;
  const hero = document.getElementById("shopHero");
  const big = v.missing.length
    ? `<span class="sh-label">Falta pegar</span><strong class="sh-big">${v.missing.length}<small>${v.missing.length === 1 ? "item" : "itens"}</small></strong>`
    : total ? `<span class="sh-label">${shopPlural(got.length, "item", "itens")} no carrinho</span><strong class="sh-big is-text">Bora pro caixa!</strong>`
      : `<span class="sh-label">${v.paid.length ? "Compra feita" : "Lista vazia"}</span><strong class="sh-big is-text">${v.paid.length ? "Nada faltando" : "Bora encher?"}</strong>`;
  hero.classList.toggle("is-full", total > 0 && !v.missing.length);
  hero.innerHTML = `
    <div class="sh-hero-main">
      ${shopCartHtml(got)}
      <div class="sh-hero-side">${big}${total && !v.missing.length ? '<button type="button" class="btn kt-btn-fire" data-click="openCloseTrip">🏁 Fechar</button>' : ""}</div>
    </div>
    <div class="sh-week">
      <button type="button" class="round-btn" data-click="moveShopWeek" data-dir="-1" aria-label="Semana anterior">‹</button>
      <span>${shopWeekName(shopMonday)}</span>
      <button type="button" class="round-btn" data-click="moveShopWeek" data-dir="1" aria-label="Próxima semana">›</button>
    </div>`;
}

function shopRow(item) {
  const id = shopItemKey(item);
  const who = item.extra ? "" : item.recipes.length > 1 ? `pra ${item.recipes.length} receitas` : item.recipes[0] || "";
  const data = `data-key="${escapeHtml(item.key)}"${item.extra ? ' data-extra="1"' : ""}`;
  const name = escapeHtml(item.info.name);
  return `
    <div class="sh-row${item.got ? " is-got" : ""}" data-flip="${escapeHtml(id)}">
      <button type="button" class="sh-take" data-click="takeItem" ${data} data-focus="t-${escapeHtml(id)}" aria-pressed="${item.got}">
        <span class="sh-tick" aria-hidden="true">✓</span>
        <span class="sh-emoji" aria-hidden="true">${item.info.emoji}</span>
        <span class="sh-text"><span class="sh-name">${name}</span>${who ? `<span class="sh-for">${item.optional ? "opcional, " : ""}${escapeHtml(who)}</span>` : ""}</span>
      </button>
      <button type="button" class="sh-qty${item.amountText ? "" : " is-empty"}" data-click="openItem" ${data} data-focus="q-${escapeHtml(id)}" aria-label="${name}: ${item.amountText ? escapeHtml(item.amountText) : "sem quantidade"}, ajustar">${item.amountText ? escapeHtml(item.amountText) : "+ qtd"}</button>
    </div>`;
}

function renderShopping() {
  const v = shopView(kitchenDb, shopMonday);
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : "";
  const total = v.missing.length + v.cart.length;
  renderShopHero(v);

  const groups = v.shop.buy.map((g) => {
    const items = v.all.filter((i) => i.aisle.key === g.key);
    const left = items.filter((i) => !i.got).length;
    return { ...g, n: left, done: !left, label: left ? `${left} pra pegar` : "tudo pego", shown: items.filter((i) => !i.got || shopLinger.has(shopItemKey(i))), any: items.some((i) => !v.paid.includes(i)) };
  }).filter((g) => g.any);
  document.getElementById("listBar").hidden = !total;
  setShopStrip("listStrip", shopStripHtml(groups, "jumpAisle", `<button type="button" class="sh-strip-cart" data-click="jumpCart" aria-label="${v.cart.length} de ${total} no carrinho">🛒 <b>${v.cart.length}/${total}</b></button>`));

  document.getElementById("shopList").innerHTML = groups.filter((g) => g.shown.length).map((g) => `
    <section class="sh-aisle" id="list-${g.key}" data-aisle-box="${g.key}" style="--rc:${g.color}" data-flip="a:${g.key}">
      <h3><i>${g.icon}</i>${g.name}<span>${g.n || "✓"}</span></h3>
      ${g.shown.map(shopRow).join("")}
    </section>`).join("");

  renderShopCart(v);
  renderShopHome(v);
  renderShopTools(v, total);
  document.getElementById("tabList").textContent = `🛒 Lista${v.missing.length ? ` (${v.missing.length})` : ""}`;
  if (focus) {
    const back = document.querySelector(`[data-focus="${CSS.escape(focus)}"]`);
    if (back) back.focus({ preventScroll: true });
  }
  shopSpy();
}

function shopGotChip(i) {
  return `<button type="button" class="sh-got" data-click="takeItem" data-key="${escapeHtml(i.key)}"${i.extra ? ' data-extra="1"' : ""} aria-label="Devolver ${escapeHtml(i.info.name)} pra lista">${i.info.emoji} ${escapeHtml(i.info.name)}</button>`;
}

function renderShopCart(v) {
  const cart = v.cart.filter((i) => !shopLinger.has(shopItemKey(i)));
  document.getElementById("shopCart").innerHTML = `${cart.length ? `
    <section class="sh-aisle sh-in-cart" id="cartBox" data-flip="a:cart">
      <h3><i>🛒</i>No carrinho<span>${cart.length}</span></h3>
      <p>Pegou errado? Toca que volta pra lista.</p>
      <div class="sh-gots">${cart.map(shopGotChip).join("")}</div>
      ${v.missing.length ? '<button type="button" class="btn btn-secondary" data-click="openCloseTrip">🏁 Fechar a compra assim mesmo</button>' : ""}
    </section>` : ""}${v.paid.length ? `
    <details class="sh-aisle sh-paid"${document.querySelector(".sh-paid[open]") ? " open" : ""}>
      <summary>✅ ${shopPlural(v.paid.length, "ingrediente já comprado", "ingredientes já comprados")}<b aria-hidden="true">›</b></summary>
      <p>Faltou? Toca que volta pra lista.</p>
      <div class="sh-gots">${v.paid.map(shopGotChip).join("")}</div>
    </details>` : ""}`;
}

// 🏠 Básicos das receitas + o que tá marcado no "O que tem aí?"
function renderShopHome(v) {
  const list = [...v.shop.staples.map((i) => ({ ...i, staple: 1 })), ...v.shop.home];
  document.getElementById("shopHome").innerHTML = list.length ? `
    <section class="sh-aisle sh-home" data-flip="a:home">
      <h3><i>🏠</i>Confere em casa</h3>
      <p>As receitas usam e você deve ter. Acabou? Toca que vai pra lista.</p>
      <div class="sh-gots">${list.map((i) => `<button type="button" class="sh-got" data-click="homeRanOut" data-key="${escapeHtml(i.key)}"${i.staple ? ' data-staple="1"' : ""}>${i.info.emoji} ${escapeHtml(i.info.name)}</button>`).join("")}</div>
    </section>` : "";
}

function renderShopTools(v, total) {
  const empty = !total && !v.paid.length;
  const tool = (action, icon, name, on = null) => `<button type="button" class="sh-tool${on ? " is-on" : ""}" data-click="${action}"${on === null ? "" : ` aria-pressed="${on}"`}><i>${icon}</i>${name}</button>`;
  document.getElementById("shopTools").innerHTML = `
    ${empty ? '<button type="button" class="btn kt-btn-fire sh-wide" data-click="shopTab" data-tab="pick">🧺 Escolher nas prateleiras</button>' : ""}
    ${v.missing.length ? '<button type="button" class="btn kt-btn-fire sh-wide" data-click="copyShopping">📤 Mandar a lista</button>' : ""}
    ${total ? "" : shopRepeatHtml()}
    ${shopDietReady ? tool("openDietShop", "🍽️", "Puxar da dieta") : ""}
    ${total ? tool("toggleAwake", "🔆", "Tela sempre acesa", shopAwake()) : ""}
    ${total ? tool("openOrder", "🔀", "Meu caminho no mercado") : ""}
    ${v.cart.length ? tool("uncheckAll", "↺", "Devolver tudo pra lista") : ""}`;
}

/* Tocou na linha: grava, o emoji voa, e a linha só sai do lugar quando o dedo descansa */
function takeItem(el) {
  const ref = { key: el.dataset.key, extra: Boolean(el.dataset.extra), monday: shopMonday };
  const on = el.getAttribute("aria-pressed") === "false";
  const fromCart = !el.hasAttribute("aria-pressed");
  const id = shopItemKey(ref);
  const before = shopView(kitchenDb, shopMonday);
  const item = before.all.find((i) => shopItemKey(i) === id);
  if (!item) return renderShopping();
  const ok = kitchenCommit((db) => {
    kitchenCheckShopItem(db, { ...ref, checked: on });
    if (!on && db.lastTrip && db.lastTrip.monday === shopMonday) db.lastTrip.keys = db.lastTrip.keys.filter((k) => k !== ref.key);
  });
  if (!ok) return renderShopping();
  hideUndo();
  if (on) shopLinger.add(id);
  else shopLinger.delete(id);
  if (fromCart) return shopFlip(renderShopping);
  const icon = el.querySelector(".sh-emoji").getBoundingClientRect();
  renderShopping();
  if (on) {
    shopFly({ getBoundingClientRect: () => icon }, item.info.emoji, shopCartTarget());
    if (navigator.vibrate) navigator.vibrate(12);
  }
  clearTimeout(shopLingerTimer);
  shopLingerTimer = setTimeout(settleShop, SHOP_LINGER_MS);
}

function settleShop() {
  clearTimeout(shopLingerTimer);
  if (!shopLinger.size) return;
  shopLinger = new Set();
  if (!shopListOpen()) return;
  shopFlip(renderShopping);
  // Pegou o último lá embaixo: sobe pro carrinho cheio e o 🏁
  if (document.querySelector("#shopHero.is-full") && !document.querySelector(".toba-modal.active")) window.scrollTo({ top: 0, behavior: shopCalm() ? "auto" : "smooth" });
}

function jumpCart() {
  settleShop();
  const box = document.getElementById("cartBox");
  if (!box) return tobaToast("🛒 Carrinho vazio. Toca no que for pegando.");
  window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - shopBar().offsetHeight - 6, behavior: shopCalm() ? "auto" : "smooth" });
}

function homeRanOut(el) {
  const id = el.dataset.key;
  const info = kitchenIngredient(id);
  const staple = Boolean(el.dataset.staple);
  let put = null;
  const ok = kitchenCommit((db) => {
    if (staple) put = shopPut(db, { name: info.name, aisle: info.aisle, itemId: `i-${id}` });
    else {
      db.pantry = db.pantry.filter((p) => p !== id);
      kitchenCheckShopItem(db, { key: id, extra: false, monday: shopMonday, checked: false });
    }
  });
  if (!ok) return;
  shopFlip(renderShopping);
  offerUndo(`${info.emoji} ${info.name} foi pra lista`, (db) => {
    if (staple) db.extras = db.extras.filter((x) => String(x.id) !== put.id);
    else if (!db.pantry.includes(id)) db.pantry.push(id);
  });
}

function uncheckAll() {
  const v = shopView(kitchenDb, shopMonday);
  const refs = v.cart.map((i) => ({ key: i.key, extra: Boolean(i.extra), monday: shopMonday }));
  if (!refs.length) return;
  if (!kitchenCommit((db) => refs.forEach((r) => kitchenCheckShopItem(db, { ...r, checked: false })))) return;
  shopLinger = new Set();
  shopFlip(renderShopping);
  window.scrollTo({ top: 0, behavior: shopCalm() ? "auto" : "smooth" });
  offerUndo(`↺ ${shopPlural(refs.length, "item voltou", "itens voltaram")} pra lista`, (db) => refs.forEach((r) => kitchenCheckShopItem(db, { ...r, checked: true })));
}

/* ---------------------------------------------------------------------
 * Folha do item
 * ------------------------------------------------------------------- */
function openItem(el) {
  shopItem = { key: el.dataset.key, extra: Boolean(el.dataset.extra) };
  settleShop();
  renderItem();
  if (shopItem) openTobaModal("itemSheet");
}

const shopItemNow = () => shopView(kitchenDb, shopMonday).all.find((i) => shopItem && i.key === shopItem.key && Boolean(i.extra) === shopItem.extra) || null;
const shopItemExtra = () => (shopItem.extra ? kitchenDb.extras.find((x) => String(x.id) === shopItem.key) : kitchenShopTwin(kitchenDb, shopItem.key)) || null;

function renderItem() {
  const item = shopItemNow();
  if (!item) {
    shopItem = null;
    closeTobaModal("itemSheet");
    return;
  }
  const x = shopItemExtra();
  const qty = x ? x.qty : "";
  const q = shopReadQty(qty);
  const units = SHOP_QTY_UNITS.some((u) => u[0] === q.unit) ? SHOP_QTY_UNITS : [...SHOP_QTY_UNITS, [q.unit, q.unit, 1]];
  document.getElementById("itemTitle").textContent = `${item.info.emoji} ${item.info.name}`;
  document.getElementById("itemBody").innerHTML = `
    ${item.parts ? `<div class="sh-parts">${item.parts.map((p) => `<div><span>${p.emoji} ${escapeHtml(p.name)}</span><b>${escapeHtml(p.text)}</b></div>`).join("")}</div>` : ""}
    <div class="sh-label">${item.parts ? "Levar a mais" : "Quanto levar"}</div>
    <div class="sh-step">
      <button type="button" class="round-btn" data-click="stepItem" data-dir="-1" aria-label="Menos"${qty ? "" : " disabled"}>−</button>
      <strong aria-live="polite">${qty ? escapeHtml(qty) : item.parts ? "nada" : "sem quantidade"}</strong>
      <button type="button" class="round-btn" data-click="stepItem" data-dir="1" aria-label="Mais">+</button>
    </div>
    <div class="kt-chips is-wrap sh-units">${units.map((u) => `<button type="button" class="chip-btn kt-chip${qty && u[0].toLowerCase() === q.unit.toLowerCase() ? " is-on" : ""}" data-click="unitItem" data-unit="${escapeHtml(u[0])}">${escapeHtml(u[1])}</button>`).join("")}</div>
    ${x && !x.itemId && !item.parts ? `<div class="sh-label">Em que corredor fica?</div>
    <div class="kt-chips is-wrap sh-units">${KITCHEN_AISLES.map((a) => `<button type="button" class="chip-btn kt-chip${item.info.aisle === a.key ? " is-on" : ""}" data-click="aisleItem" data-aisle="${a.key}">${a.icon} ${a.short || a.name}</button>`).join("")}</div>` : ""}
    <div class="sh-item-acts">
      ${item.parts && !item.got ? '<button type="button" class="btn btn-secondary" data-click="haveItem">🏠 Já tenho em casa</button>' : ""}
      ${item.parts ? "" : '<button type="button" class="btn btn-secondary" data-click="dropItem">🗑️ Tirar da lista</button>'}
    </div>`;
}

// Escolhido muda a quantidade dele; ingrediente de receita ganha (ou perde) um "a mais"
function setItemQty(next) {
  const item = shopItemNow();
  if (!item) return;
  const ok = kitchenCommit((db) => {
    const x = shopItem.extra ? db.extras.find((e) => String(e.id) === shopItem.key) : kitchenShopTwin(db, shopItem.key);
    if (x && (next || shopItem.extra)) x.qty = next;
    else if (x) db.extras = db.extras.filter((e) => e !== x);
    else if (next) {
      shopPut(db, { name: item.info.name, aisle: item.info.aisle || "mercearia", qty: next, itemId: `i-${item.key}` });
      kitchenShopTwin(db, item.key).checked = item.got;
    }
  });
  if (!ok) return;
  renderItem();
  renderAll();
}

function unitItem(el) {
  const x = shopItemExtra();
  setItemQty(shopSwapUnit(x ? x.qty : "", el.dataset.unit));
}

function stepItem(el) {
  const x = shopItemExtra();
  setItemQty(shopStepQty(x ? x.qty : "", Number(el.dataset.dir)));
}

function aisleItem(el) {
  if (!kitchenCommit((db) => { db.extras.find((x) => String(x.id) === shopItem.key).aisle = el.dataset.aisle; })) return;
  renderItem();
  renderAll();
}

function haveItem() {
  const { key } = shopItem;
  const info = kitchenIngredient(key);
  const twin = shopItemExtra();
  const ok = kitchenCommit((db) => {
    if (!db.pantry.includes(key)) db.pantry.push(key);
    if (twin) db.extras = db.extras.filter((x) => x.id !== twin.id);
  });
  if (!ok) return;
  closeTobaModal("itemSheet");
  shopFlip(renderAll);
  offerUndo(`🏠 ${info.name}: tem em casa`, (db) => {
    db.pantry = db.pantry.filter((p) => p !== key);
    if (twin) db.extras.push(twin);
  });
}

function dropItem() {
  const id = shopItem.key;
  closeTobaModal("itemSheet");
  dropExtra(id);
}

// Tira um escolhido da lista (a folha e o quadradinho usam)
function dropExtra(id, quiet = false) {
  const x = kitchenDb.extras.find((e) => String(e.id) === String(id));
  if (!x) return false;
  const copy = { ...x };
  const ok = kitchenCommit((db) => {
    db.extras = db.extras.filter((e) => String(e.id) !== String(id));
    if (!copy.itemId) shopRemember(db, copy);
  });
  if (!ok) return false;
  shopFlip(renderAll);
  if (!quiet) {
    offerUndo(`🗑️ ${copy.name} saiu da lista`, (db) => {
      if (!db.extras.some((e) => String(e.id) === String(id))) db.extras.push(copy);
    });
  }
  return true;
}

/* ---------------------------------------------------------------------
 * 🔀 Caminho no mercado
 * ------------------------------------------------------------------- */
function renderOrder() {
  const list = kitchenAisles(kitchenDb).filter((a) => a.key !== "outros");
  document.getElementById("orderRows").innerHTML = list.map((a, n) => `
    <div class="sh-order" style="--rc:${a.color}" data-flip="o:${a.key}">
      <b>${n + 1}</b><span>${a.icon} ${a.name}</span>
      <button type="button" class="round-btn" data-click="moveAisle" data-aisle="${a.key}" data-dir="-1" data-focus="u-${a.key}" aria-label="${a.name}: passar antes"${n ? "" : " disabled"}>↑</button>
      <button type="button" class="round-btn" data-click="moveAisle" data-aisle="${a.key}" data-dir="1" data-focus="d-${a.key}" aria-label="${a.name}: passar depois"${n < list.length - 1 ? "" : " disabled"}>↓</button>
    </div>`).join("") + (kitchenDb.aisleOrder.length ? '<button type="button" class="btn btn-secondary" data-click="resetOrder">↺ Voltar à ordem de sempre</button>' : "");
}

function openOrder() {
  settleShop();
  renderOrder();
  openTobaModal("orderSheet");
}

function moveAisle(el) {
  const keys = kitchenAisles(kitchenDb).map((a) => a.key).filter((k) => k !== "outros");
  const from = keys.indexOf(el.dataset.aisle);
  const to = from + Number(el.dataset.dir);
  if (from < 0 || to < 0 || to >= keys.length) return;
  [keys[from], keys[to]] = [keys[to], keys[from]];
  const focus = el.dataset.focus;
  if (!kitchenCommit((db) => { db.aisleOrder = keys; })) return;
  shopFlip(renderOrder);
  renderAll();
  const back = document.querySelector(`[data-focus="${focus}"]:not(:disabled)`);
  if (back) back.focus({ preventScroll: true });
}

function resetOrder() {
  if (!kitchenCommit((db) => { db.aisleOrder = []; })) return;
  shopFlip(renderOrder);
  renderAll();
}

/* ---------------------------------------------------------------------
 * 🏁 Fechar a compra
 * ------------------------------------------------------------------- */
function openCloseTrip() {
  settleShop();
  const v = shopView(kitchenDb, shopMonday);
  if (!v.cart.length) return;
  const rows = v.shop.buy.map((g) => ({ g, items: v.cart.filter((i) => i.aisle.key === g.key) })).filter((r) => r.items.length);
  document.getElementById("closeBody").innerHTML = `
    <div class="sh-receipt">
      ${rows.map((r) => `<div><span>${r.g.icon} ${r.g.name}</span><b>${r.items.length}</b></div>`).join("")}
      <div class="is-total"><span>No carrinho</span><b>${shopPlural(v.cart.length, "item", "itens")}</b></div>
    </div>
    ${v.missing.length ? `<p class="toba-sheet-text">${v.missing.length === 1 ? "1 que faltou continua" : `${v.missing.length} que faltaram continuam`} na lista.</p>` : ""}`;
  document.getElementById("closeTotal").value = "";
  openTobaModal("closeSheet");
}

function closeTrip(el) {
  const total = getMoney("closeTotal");
  if (el.dataset.spend && !(total > 0)) {
    document.getElementById("closeTotal").focus();
    tobaToast("💸 Quanto deu a compra?");
    return;
  }
  const before = { extras: kitchenDb.extras.map((x) => ({ ...x })), trip: kitchenDb.lastTrip && JSON.parse(JSON.stringify(kitchenDb.lastTrip)) };
  let n = 0;
  if (!kitchenCommit((db) => { n = shopClose(db, shopMonday, Date.now()); }) || !n) return;
  closeTobaModal("closeSheet");
  if (el.dataset.spend) {
    location.href = `../TobaBank/TobaBank-Gastos.html?${new URLSearchParams({ action: "add_expense", nome: "Mercado", valor: total, data: toIsoDate(), cat: "mercado" })}`;
    return;
  }
  window.scrollTo(0, 0);
  const cart = document.querySelector("#shopHero .sh-cart");
  const done = () => {
    renderAll();
    offerUndo(`🏁 Compra fechada: ${shopPlural(n, "item", "itens")}`, (db) => {
      before.extras.forEach((x) => { if (x.checked && !db.extras.some((e) => e.id === x.id)) db.extras.push(x); });
      db.lastTrip = before.trip;
    });
  };
  if (shopCalm() || !cart) return done();
  // O carrinho cheio vai embora pro caixa e volta vazio
  cart.animate([{ transform: "none" }, { transform: "translateX(-10px) rotate(-3deg)", offset: 0.2 }, { transform: "translateX(420px)" }], { duration: 620, easing: "ease-in", fill: "forwards" }).finished.catch(() => {}).then(() => {
    done();
    const fresh = document.querySelector("#shopHero .sh-cart");
    if (fresh) fresh.animate([{ transform: "translateX(-160px)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });
}

/* ---------------------------------------------------------------------
 * 📤 Mandar a lista: só o que falta + os básicos pra conferir
 * ------------------------------------------------------------------- */
function shoppingText() {
  const v = shopView(kitchenDb, shopMonday);
  const lines = ["🛒 Lista do Toba"];
  v.shop.buy.forEach((group) => {
    const items = v.missing.filter((i) => i.aisle.key === group.key);
    if (!items.length) return;
    lines.push("", `${group.icon} ${group.name}`);
    items.forEach((i) => lines.push(`• ${i.info.name}${i.amountText ? `: ${i.amountText}` : ""}`));
  });
  if (v.shop.staples.length) lines.push("", `🧂 Confere se tem: ${v.shop.staples.map((i) => i.info.name.toLowerCase()).join(", ")}`);
  return lines.join("\n");
}

async function copyShopping() {
  const text = shoppingText();
  if (navigator.share) {
    try {
      await navigator.share({ title: "Lista de compras", text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return; // desistiu de mandar
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Lista copiada! Cola no WhatsApp.");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

/* ---------------------------------------------------------------------
 * 🔆 Tela acesa (desligada até a pessoa pedir; mora no toba_kitchen_prefs)
 * ------------------------------------------------------------------- */
function shopPrefs() {
  try {
    return JSON.parse(localStorage.getItem("toba_kitchen_prefs") || "{}") || {};
  } catch (err) {
    return {};
  }
}

const shopAwake = () => shopPrefs().shopAwake === true;

function toggleAwake() {
  const on = !shopAwake();
  try {
    localStorage.setItem("toba_kitchen_prefs", JSON.stringify({ ...shopPrefs(), shopAwake: on }));
  } catch (err) {
    console.error("Não consegui salvar a preferência", err);
  }
  applyShopAwake();
  tobaToast(on ? "🔆 Tela acesa enquanto a Lista tá aberta" : "🌙 A tela pode apagar sozinha");
  renderShopping();
}

async function applyShopAwake() {
  const on = shopAwake() && shopListOpen() && !document.hidden;
  if (TOBA_NATIVE && typeof TOBA_NATIVE.keepScreenOn === "function") {
    TOBA_NATIVE.keepScreenOn(on);
    return;
  }
  if (!on) {
    if (shopWakeLock) shopWakeLock.release().catch(() => {});
    shopWakeLock = null;
    return;
  }
  if (!("wakeLock" in navigator) || shopWakeLock) return;
  try {
    shopWakeLock = await navigator.wakeLock.request("screen");
    shopWakeLock.addEventListener("release", () => { shopWakeLock = null; });
  } catch (err) {
    shopWakeLock = null; // navegador não deixou: a lista segue igual
  }
}

/* ---------------------------------------------------------------------
 * ↩ Desfazer (só o que aquela ação fez)
 * ------------------------------------------------------------------- */
function offerUndo(text, fn) {
  shopUndoFn = fn;
  document.getElementById("undoText").textContent = text;
  document.getElementById("undoBar").hidden = false;
  clearTimeout(shopUndoTimer);
  shopUndoTimer = setTimeout(hideUndo, 7000);
}

function hideUndo() {
  clearTimeout(shopUndoTimer);
  shopUndoFn = null;
  document.getElementById("undoBar").hidden = true;
}

function undoShop() {
  const fn = shopUndoFn;
  hideUndo();
  if (!fn || !kitchenCommit(fn)) return;
  shopFlip(renderAll);
  tobaToast("↩ Desfeito");
}

/* ---------------------------------------------------------------------
 * Abas, ações e abertura
 * ------------------------------------------------------------------- */
function setShopTab(tab) {
  const isPick = tab === "pick";
  shopLinger = new Set();
  hideUndo();
  document.getElementById("tabPick").classList.toggle("active", isPick);
  document.getElementById("tabList").classList.toggle("active", !isPick);
  document.getElementById("viewPick").hidden = !isPick;
  document.getElementById("viewList").hidden = isPick;
  window.scrollTo(0, 0);
  renderAll();
  applyShopAwake();
}

function renderAll() {
  if (!shopListOpen()) renderPick();
  renderShopping();
}

function onKitchenDataReplaced() {
  shopDietReady = dietPlanSlots(readDietPlanDb()).length > 0;
  renderAll();
}

tobaActions({
  moveShopWeek: (el) => {
    shopMonday = kitchenAddDays(shopMonday, 7 * Number(el.dataset.dir));
    shopLinger = new Set();
    hideUndo();
    renderAll();
  },
  shopTab: (el) => setShopTab(el.dataset.tab),
  jumpAisle,
  jumpCart,
  takeItem,
  homeRanOut,
  uncheckAll,
  openItem,
  stepItem,
  unitItem,
  aisleItem,
  haveItem,
  dropItem,
  openOrder,
  moveAisle,
  resetOrder,
  openCloseTrip,
  closeTrip,
  copyShopping,
  toggleAwake,
  undoShop,
});

// Voltou pra página: relê o banco (a home também marca) e vira a semana se virou
function refreshShop() {
  if (document.querySelector(".toba-modal.active")) return;
  const now = kitchenWeekMonday();
  if (shopMonday === shopThisWeek) shopMonday = now;
  shopThisWeek = now;
  kitchenDb = loadKitchenDb();
  onKitchenDataReplaced();
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshShop();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshShop();
  applyShopAwake();
});
window.addEventListener("pagehide", () => {
  if (shopAwake() && TOBA_NATIVE && typeof TOBA_NATIVE.keepScreenOn === "function") TOBA_NATIVE.keepScreenOn(false);
});

// Lista vazia abre no Escolher; com coisa, abre na Lista (?aba=escolher força)
const startTab = new URLSearchParams(window.location.search).get("aba");
setShopTab(startTab === "escolher" || !shopView(kitchenDb, shopMonday).all.length ? "pick" : "list");

// Veio do Ozemtoba › Plano (?dieta=1): já abre a folha
if (new URLSearchParams(window.location.search).get("dieta")) {
  history.replaceState(null, "", window.location.pathname);
  openDietShop();
}
