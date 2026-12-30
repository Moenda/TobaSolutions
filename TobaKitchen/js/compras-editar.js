/* =====================================================================
 * Toba Kitchen · ✏️ Editar item da Lista de compras (v3.28)
 * Segurou o dedo num item (tudo que tem data-hold), nas prateleiras, na lista
 * ou no carrinho: abre a folha com nome, corredor e emoji. A regra é a
 * shopEditItem (compras-contas.js). Carrega antes do compras.js; só chama as
 * funções dele dentro de funções.
 * ===================================================================== */
const SHOP_HOLD_MS = 450;
const SHOP_HOLD_SLIP = 10; // mexeu mais que isso (px): tá rolando a tela, não segurando
let shopHold = null; // { el, x, y, timer } com o dedo em cima
let shopHeld = false; // já abriu: o toque que sobra quando solta não vale
let shopEdit = null; // { ref: { itemId } | { name }, was, name, aisle, emoji }

/* ---------------------------------------------------------------------
 * Segurar o dedo (no computador, botão direito)
 * ------------------------------------------------------------------- */
const holdTarget = (event) => (event.target instanceof Element ? event.target.closest("[data-hold]") : null);

function stopHold() {
  if (shopHold) {
    clearTimeout(shopHold.timer);
    shopHold.el.classList.remove("is-held");
  }
  shopHold = null;
}

function fireHold(el) {
  stopHold();
  if (document.querySelector(".toba-modal.active")) return;
  shopHeld = true;
  if (navigator.vibrate) navigator.vibrate(18);
  openEdit(el);
}

document.addEventListener("pointerdown", (event) => {
  stopHold();
  shopHeld = false;
  const el = holdTarget(event);
  if (!el || !event.isPrimary || event.button) return;
  shopHold = { el, x: event.clientX, y: event.clientY, timer: setTimeout(() => fireHold(el), SHOP_HOLD_MS) };
  el.classList.add("is-held");
});
document.addEventListener("pointermove", (event) => {
  if (shopHold && Math.hypot(event.clientX - shopHold.x, event.clientY - shopHold.y) > SHOP_HOLD_SLIP) stopHold();
});
["pointerup", "pointercancel"].forEach((name) => document.addEventListener(name, stopHold));
window.addEventListener("scroll", stopHold, { passive: true });
document.addEventListener("contextmenu", (event) => {
  const el = holdTarget(event);
  if (!el) return;
  event.preventDefault();
  fireHold(el);
});
window.addEventListener("click", (event) => {
  if (!shopHeld || !event.detail) return; // detail 0 = teclado
  shopHeld = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

/* ---------------------------------------------------------------------
 * A folha
 * ------------------------------------------------------------------- */
// Quadradinho (data-item / data-name), linha da lista (data-key) -> { itemId } do catálogo ou { name } do digitado
function editRefOf(data) {
  if (data.item) return { itemId: data.item };
  if (data.name) return { name: data.name };
  if (!data.extra) return { itemId: `i-${data.key}` };
  const x = kitchenDb.extras.find((e) => String(e.id) === data.key);
  if (!x) return null;
  if (kitchenShopItem(x.itemId)) return { itemId: x.itemId };
  const same = shopShelf(kitchenDb).find((i) => i.id && shopSameName(i.name, x.name));
  return same ? { itemId: same.id } : { name: x.name };
}

function openEdit(el) {
  settleShop();
  const ref = editRefOf(el.dataset);
  const item = ref && shopShelf(kitchenDb).find((i) => (ref.itemId ? i.id === ref.itemId : !i.id && shopSameName(i.name, ref.name)));
  if (!item) return;
  const base = kitchenShopItem(ref.itemId);
  const auto = base ? base.emoji : shopAutoEmoji(item.name, item.aisle);
  const now = { name: item.name, aisle: item.aisle, emoji: item.emoji === auto ? "" : item.emoji };
  shopEdit = { ref, base, was: now, ...now };
  document.getElementById("editName").value = item.name;
  document.getElementById("editError").textContent = "";
  document.getElementById("editNote").hidden = !base;
  document.getElementById("editActs").innerHTML = base
    ? base.name !== item.name || base.aisle !== item.aisle || base.emoji !== item.emoji ? '<button type="button" class="btn btn-secondary" data-click="editReset">↺ Voltar como era</button>' : ""
    : '<button type="button" class="btn btn-secondary" data-click="editForget">🗑️ Apagar de vez</button>';
  renderEdit();
  openTobaModal("editSheet");
}

const editAuto = () => (shopEdit.base ? shopEdit.base.emoji : shopAutoEmoji(shopEdit.name, shopEdit.aisle));

// Os emojis do corredor escolhido, com o de agora na frente
function renderEdit() {
  const auto = editAuto();
  const now = shopEdit.emoji || auto;
  const list = [...new Set([shopEdit.was.emoji, auto, kitchenAisle(shopEdit.aisle).icon, ...kitchenShopCatalog().filter((i) => i.aisle === shopEdit.aisle).map((i) => i.emoji)].filter(Boolean))];
  if (!list.includes(now)) list.unshift(now);
  document.getElementById("editTitle").textContent = `${now} Editar item`;
  document.getElementById("editAisles").innerHTML = kitchenAisles(kitchenDb).map((a) => `<button type="button" class="chip-btn kt-chip${shopEdit.aisle === a.key ? " is-on" : ""}" data-click="editAisle" data-aisle="${a.key}" aria-pressed="${shopEdit.aisle === a.key}">${a.icon} ${a.short || a.name}</button>`).join("");
  document.getElementById("editEmojis").innerHTML = list.map((e) => `<button type="button" class="chip-btn kt-chip${e === now ? " is-on" : ""}" data-click="editEmoji" data-emoji="${escapeHtml(e)}" aria-pressed="${e === now}">${escapeHtml(e)}</button>`).join("");
}

function editTyping(el) {
  shopEdit.name = el.value;
  document.getElementById("editError").textContent = "";
  renderEdit();
}

function editAisle(el) {
  shopEdit.aisle = el.dataset.aisle;
  renderEdit();
}

function editEmoji(el) {
  shopEdit.emoji = el.dataset.emoji === editAuto() ? "" : el.dataset.emoji;
  renderEdit();
}

function saveEdit() {
  const { ref, was, name, aisle, emoji } = shopEdit;
  putEdit(ref, was, { name, aisle, emoji });
}

function editReset() {
  const { ref, was, base } = shopEdit;
  putEdit(ref, was, { name: base.name, aisle: base.aisle, emoji: "" });
}

function putEdit(ref, was, next) {
  // Confere antes numa cópia: nome repetido não grava nada
  const why = shopEditItem(JSON.parse(JSON.stringify(kitchenDb)), ref, next);
  if (why) {
    document.getElementById("editError").textContent = why === "empty" ? "Põe um nome aí." : "Já tem outro item com esse nome.";
    document.getElementById("editName").focus();
    return;
  }
  if (!kitchenCommit((db) => { shopEditItem(db, ref, next); })) return;
  closeTobaModal("editSheet");
  shopFlip(renderAll);
  const back = ref.itemId ? ref : { name: next.name };
  if (JSON.stringify(was) !== JSON.stringify(next)) offerUndo(`✏️ ${next.name.trim()} arrumado`, (db) => { shopEditItem(db, back, was); });
}

function editForget() {
  const { name } = shopEdit.ref;
  let undo = null;
  if (!kitchenCommit((db) => { undo = shopForget(db, name); })) return;
  closeTobaModal("editSheet");
  shopFlip(renderAll);
  offerUndo(`🗑️ ${name} apagado`, undo);
}

// ✏️ da folha do item
function editItem() {
  const { key, extra } = shopItem;
  closeTobaModal("itemSheet");
  openEdit({ dataset: { key, extra: extra ? "1" : "" } });
}

tobaActions({ editTyping, editAisle, editEmoji, saveEdit, editReset, editForget, editItem });
