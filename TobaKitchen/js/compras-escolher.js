/* =====================================================================
 * Toba Kitchen · 🧺 Escolher da Lista de compras (v3.14; saiu do compras.js)
 * - Prateleira em quadradinhos por corredor: tocou põe, tocou de novo tira.
 * - O campo de cima busca E escreve: "2 leite, pão francês" ou a lista inteira
 *   colada do WhatsApp (shopReadText).
 * - Dock embaixo: quantidade do último que entrou.
 * - 🔁 Repetir a última compra e 🍽️ Puxar da dieta (v2.88).
 * Carrega antes do compras.js; só chama as funções dele dentro de funções.
 * ===================================================================== */
let pickQuery = "";
let pickLast = null; // id do extra que entrou por último (o dock mexe nele)
let shopDietReady = false;

/* ---------------------------------------------------------------------
 * Prateleiras
 * ------------------------------------------------------------------- */
// Catálogo + o que a pessoa já digitou (na lista ou em compras passadas)
function pickItems() {
  const catalog = kitchenShopCatalog();
  const known = new Set(catalog.map((i) => kitchenNormalizeText(i.name)));
  const typed = [];
  kitchenExtrasOf(kitchenDb).filter((x) => !x.itemId).concat(kitchenDb.extrasRecent).forEach((x) => {
    const norm = kitchenNormalizeText(x.name);
    if (known.has(norm)) return;
    known.add(norm);
    const aisle = kitchenAisle(x.aisle) ? x.aisle : "outros";
    typed.push({ id: null, name: String(x.name).trim(), emoji: (kitchenShopLike(x.name) || {}).emoji || kitchenAisle(aisle).icon, aisle });
  });
  return catalog.concat(typed).sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}

function pickTile(item, row, twin) {
  const state = row ? (row.got ? "is-got" : twin || row.extra ? "is-on" : "is-recipe") : "";
  const data = item.id ? `data-item="${escapeHtml(item.id)}"` : `data-name="${escapeHtml(item.name)}" data-aisle="${item.aisle}"`;
  const tag = !row ? "" : row.got ? "no carrinho" : state === "is-recipe" ? "🍳 receita" : row.amountText;
  return `<button type="button" class="sh-tile ${state}" data-click="togglePick" ${data} data-focus="p-${escapeHtml(item.id || item.name)}" aria-pressed="${Boolean(row)}"><i aria-hidden="true">${item.emoji}</i><span>${escapeHtml(item.name.replace(/\s*\(.*\)$/, ""))}</span>${tag ? `<b>${escapeHtml(tag)}</b>` : ""}</button>`;
}

function renderPick() {
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : "";
  const v = shopView(kitchenDb, shopMonday);
  const byName = new Map(v.all.filter((i) => !v.paid.includes(i)).map((i) => [kitchenNormalizeText(i.info.name), i]));
  const byItem = new Map(kitchenDb.extras.filter((x) => x.itemId).map((x) => [x.itemId, String(x.id)]));
  const rowOf = (item) => byName.get(kitchenNormalizeText(item.name)) || (item.id && byItem.has(item.id) ? v.all.find((i) => i.key === byItem.get(item.id)) : null) || null;
  const read = shopReadText(pickQuery);
  const q = read.length === 1 ? kitchenNormalizeText(read[0].item ? read[0].item.name : read[0].name) : "";
  const all = pickItems().filter((i) => !q || kitchenNormalizeText(i.name).includes(q) || (read[0] && kitchenNormalizeText(i.name).includes(kitchenNormalizeText(pickQuery))));
  const groups = kitchenAisles(kitchenDb).map((a) => {
    const items = all.filter((i) => i.aisle === a.key).map((item) => ({ item, row: rowOf(item) }));
    const n = items.filter((i) => i.row).length;
    return { ...a, items, n, label: n ? shopPlural(n, "na lista", "na lista") : "" };
  }).filter((g) => g.items.length);
  renderTyped(read, groups.some((g) => g.items.some((i) => kitchenNormalizeText(i.item.name) === q)), all.length);
  const many = read.length > 1;
  setShopStrip("pickStrip", shopStripHtml(groups, "jumpAisle"));
  document.getElementById("pickStrip").hidden = Boolean(pickQuery.trim());
  document.getElementById("pickGroups").innerHTML = many ? "" : groups.map((g) => `
    <section class="sh-shelf" id="pick-${g.key}" data-aisle-box="${g.key}" style="--rc:${g.color}">
      <h3><i>${g.icon}</i>${g.name}${g.n ? `<span>${g.n}</span>` : ""}</h3>
      <div class="sh-tiles">${g.items.map((i) => pickTile(i.item, i.row, i.row && i.row.twinId)).join("")}</div>
    </section>`).join("");
  document.getElementById("pickClear").hidden = !pickQuery;
  document.getElementById("pickQuick").innerHTML = pickQuery ? "" : `${shopRepeatHtml()}${shopDietReady ? '<button type="button" class="sh-tool" data-click="openDietShop"><i>🍽️</i>Puxar da dieta</button>' : ""}`;
  renderDock(v);
  if (focus) {
    const back = document.querySelector(`[data-focus="${CSS.escape(focus)}"]`);
    if (back) back.focus({ preventScroll: true });
  }
  shopSpy();
}

function togglePick(el) {
  const item = el.dataset.item ? kitchenShopItem(el.dataset.item) : { id: null, name: el.dataset.name, aisle: el.dataset.aisle };
  if (!item) return;
  const norm = kitchenNormalizeText(item.name);
  const extra = kitchenDb.extras.find((x) => (item.id && x.itemId === item.id) || kitchenNormalizeText(x.name) === norm);
  const recipe = shopView(kitchenDb, shopMonday).all.find((i) => !i.extra && kitchenNormalizeText(i.info.name) === norm);
  // Veio da receita (ou já tá no carrinho por ela): abre a folha, dá pra pedir a mais
  if (recipe) {
    shopItem = { key: recipe.key, extra: false };
    renderItem();
    openTobaModal("itemSheet");
    return;
  }
  if (extra) {
    if (pickLast === String(extra.id)) pickLast = null;
    dropExtra(extra.id, !extra.qty && extra.checked !== true); // sem quantidade: outro toque já devolve
    return;
  }
  let put = null;
  if (!kitchenCommit((db) => { put = shopPut(db, { name: item.name, aisle: item.aisle, itemId: item.id }); })) return;
  tobaUndoHide();
  pickLast = put.id;
  const icon = el.querySelector("i").getBoundingClientRect();
  renderAll();
  shopFly({ getBoundingClientRect: () => icon }, el.querySelector("i").textContent, document.querySelector("#pickDock .sh-dock-go"));
}

/* ---------------------------------------------------------------------
 * Dock: quantidade do último + ver a lista
 * ------------------------------------------------------------------- */
function renderDock(v) {
  const x = kitchenDb.extras.find((e) => String(e.id) === pickLast);
  const row = x && v.all.find((i) => i.key === pickLast || i.twinId === pickLast);
  document.getElementById("pickDock").innerHTML = `
    ${row ? `<span class="sh-dock-name">${row.info.emoji} ${escapeHtml(row.info.name)}</span>
    <span class="sh-dock-step">
      <button type="button" data-click="stepLast" data-dir="-1" data-focus="dk-" aria-label="Menos"${x.qty ? "" : " disabled"}>−</button>
      <b>${escapeHtml(x.qty || "qtd")}</b>
      <button type="button" data-click="stepLast" data-dir="1" data-focus="dk+" aria-label="Mais">+</button>
    </span>` : '<span class="sh-dock-name is-hint">Toca no que precisa</span>'}
    <button type="button" class="sh-dock-go" data-click="shopTab" data-tab="list" aria-label="Ver a lista, ${v.missing.length} pra pegar">🛒 <b>${v.missing.length}</b></button>`;
}

function stepLast(el) {
  const ok = kitchenCommit((db) => {
    const x = db.extras.find((e) => String(e.id) === pickLast);
    if (x) x.qty = shopStepQty(x.qty, Number(el.dataset.dir));
  });
  if (ok) renderAll();
}

/* ---------------------------------------------------------------------
 * Escrever ou colar
 * ------------------------------------------------------------------- */
const pickEmoji = (r) => (r.item || kitchenShopLike(r.name) || { emoji: kitchenAisle(shopGuessAisle(r.name) || "outros").icon }).emoji;

// `tiles` = quadradinhos que a busca achou
function renderTyped(read, exact, tiles) {
  const box = document.getElementById("typedBox");
  const only = read[0];
  // Busca de uma palavra que já tem quadradinho: o quadradinho resolve
  if (!only || (read.length === 1 && exact && !only.qty)) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `
    ${read.length > 1 ? `<div class="sh-parts">${read.map((r) => `<div><span>${pickEmoji(r)} ${escapeHtml(r.name)}</span><b>${escapeHtml(r.qty)}</b></div>`).join("")}</div>` : ""}
    <button type="button" class="btn ${read.length === 1 && tiles && !only.qty ? "btn-secondary" : "kt-btn-fire"}" data-click="addTyped">➕ Pôr ${read.length > 1 ? `os ${read.length}` : `${escapeHtml(only.name)}${only.qty ? ` (${escapeHtml(only.qty)})` : ""}`} na lista</button>`;
}

function fitSearch(el) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight + 2, 132)}px`;
}

function filterPick(el) {
  pickQuery = el.value;
  fitSearch(el);
  renderPick();
}

function clearSearch() {
  const input = document.getElementById("pickSearch");
  input.value = "";
  filterPick(input);
}

function addTyped(el, event) {
  const read = shopReadText(pickQuery);
  if (!read.length) return;
  // "banan" + Enter com um quadradinho só na tela: é ele
  const tiles = document.querySelectorAll("#pickGroups .sh-tile");
  if (event && event.type !== "click" && read.length === 1 && !read[0].item && tiles.length === 1 && tiles[0].dataset.item) {
    read[0].item = kitchenShopItem(tiles[0].dataset.item);
    read[0].name = read[0].item.name;
  }
  addShopItems(read.map((r) => ({ name: r.name, aisle: r.item ? r.item.aisle : shopGuessAisle(r.name) || "outros", qty: r.qty, itemId: r.item ? r.item.id : null })), (done) => {
    clearSearch();
    if (done.length === 1) pickLast = done[0].id;
    renderAll();
  });
}

/* Vários de uma vez, com desfazer que só tira (ou volta) o que entrou agora */
function addShopItems(list, after) {
  const before = new Map(kitchenDb.extras.map((x) => [String(x.id), { ...x }]));
  let done = [];
  if (!kitchenCommit((db) => { done = list.map((i) => shopPut(db, i)).filter(Boolean); })) return;
  if (after) after(done);
  else renderAll();
  const fresh = done.filter((d) => d.was !== "same");
  if (!fresh.length && !list.some((i) => i.qty)) {
    tobaToast(list.length === 1 ? `👀 ${list[0].name} já tá na lista` : "👀 Tudo isso já tá na lista");
    return;
  }
  offerUndo(list.length === 1 ? `🛒 ${list[0].name} na lista` : `🛒 ${done.length} na lista`, (db) => {
    done.forEach((d) => {
      const old = before.get(d.id);
      if (!old) db.extras = db.extras.filter((x) => String(x.id) !== d.id);
      else Object.assign(db.extras.find((x) => String(x.id) === d.id) || {}, { checked: old.checked, qty: old.qty });
    });
  });
}

// Enter no campo põe na lista; colar várias linhas continua valendo
document.getElementById("pickSearch").addEventListener("beforeinput", (event) => {
  if (event.inputType !== "insertLineBreak" && event.inputType !== "insertParagraph") return;
  event.preventDefault();
  addTyped(null, event);
});

/* ---------------------------------------------------------------------
 * 🔁 Repetir a última compra
 * ------------------------------------------------------------------- */
function shopRepeatItems() {
  if (!kitchenDb.lastTrip) return [];
  const missing = new Set(shopView(kitchenDb, shopMonday).missing.map((i) => kitchenNormalizeText(i.info.name)));
  return kitchenDb.lastTrip.items.filter((i) => !missing.has(kitchenNormalizeText((kitchenShopItem(i.itemId) || i).name)));
}

function shopRepeatHtml() {
  const items = shopRepeatItems();
  if (!items.length) return "";
  const at = Number(kitchenDb.lastTrip.at) ? ` de ${isoToBrDate(toIsoDate(new Date(kitchenDb.lastTrip.at))).slice(0, 5)}` : "";
  return `<button type="button" class="sh-tool" data-click="repeatTrip"><i>🔁</i>Repetir a compra${at} (${items.length})</button>`;
}

function repeatTrip() {
  addShopItems(shopRepeatItems().map((i) => ({ name: i.name, aisle: i.aisle, qty: i.qty || "", itemId: i.itemId || null })));
}

/* ---------------------------------------------------------------------
 * 🍽️ Puxar da dieta (v2.88): o plano do Ozemtoba (só leitura) vira escolhidos.
 * A conta é a dietShopping() do TobaDiet/js/diet-shopping.js.
 * ------------------------------------------------------------------- */
const DIET_SHOP_WHY = { lista: "já tá na lista", casa: "tem em casa", has: "confere se tem", tua: "comida tua" };
let dietShopRows = [];

function readDietPlanDb() {
  try {
    const db = JSON.parse(localStorage.getItem("TOBA_DIET_DB") || "null");
    return db && typeof db === "object" ? db : null;
  } catch (err) {
    return null; // dieta ilegível: só não oferece (quem cuida é o Ozemtoba)
  }
}

shopDietReady = dietPlanSlots(readDietPlanDb()).length > 0;

function openDietShop() {
  dietShopRows = dietShopping(readDietPlanDb(), toIsoDate(), { kitchenDb });
  if (!dietShopRows.length) {
    showPageMessage("Não achei comida no teu plano. Monta ele no Ozemtoba › Plano e volta aqui.", { title: "Sem plano ainda", icon: "🍽️" });
    return;
  }
  renderDietShop();
  openTobaModal("dietShopSheet");
}

function renderDietShop() {
  const row = (r) => `
    <label class="kt-shop-item">
      <input type="checkbox" data-change="toggleDietShop" data-key="${escapeHtml(r.key)}"${r.on ? " checked" : ""} />
      <span class="kt-shop-text"><span class="kt-shop-name">${escapeHtml(r.emoji)} ${escapeHtml(r.name)}</span>${r.state ? `<span class="kt-shop-for">${DIET_SHOP_WHY[r.state]}</span>` : ""}</span>
      ${r.qty ? `<span class="kt-shop-qty">${escapeHtml(r.qty)}</span>` : ""}
    </label>`;
  document.getElementById("dietShopRows").innerHTML = kitchenAisles(kitchenDb).map((a) => {
    const rows = dietShopRows.filter((r) => r.aisle === a.key);
    return rows.length ? `<div class="kt-aisle">${a.icon} ${a.name}</div>${rows.map(row).join("")}` : "";
  }).join("");
  renderDietShopGo();
}

function renderDietShopGo() {
  const n = dietShopRows.filter((r) => r.on).length;
  const go = document.getElementById("dietShopGo");
  go.disabled = !n;
  go.textContent = n ? `🛒 Pôr ${n} na lista` : "Marca pelo menos um";
}

function toggleDietShop(el) {
  const row = dietShopRows.find((r) => r.key === el.dataset.key);
  if (row) row.on = el.checked;
  renderDietShopGo();
}

// Item que já existe não duplica: volta a faltar, com a quantidade do plano
function saveDietShop() {
  const picked = dietShopRows.filter((r) => r.on);
  if (!picked.length) return;
  addShopItems(picked.map((r) => ({ name: r.name, aisle: r.aisle, qty: r.qty, itemId: r.itemId })), () => {
    closeTobaModal("dietShopSheet");
    setShopTab("list");
  });
}

tobaActions({
  filterPick,
  clearSearch,
  addTyped,
  togglePick,
  stepLast,
  repeatTrip,
  openDietShop,
  toggleDietShop,
  saveDietShop,
});
