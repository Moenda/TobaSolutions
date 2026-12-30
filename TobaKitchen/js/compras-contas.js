/* =====================================================================
 * Toba Kitchen · regras puras da Lista de compras (v3.14)
 * Lê texto ("2 leite, pão francês" ou a lista inteira do WhatsApp), adivinha
 * a seção, diz o que já tá no carrinho e mexe na quantidade. Não grava nada.
 * Depende de kitchen-recipes.js.
 * ===================================================================== */

// Palpite de seção pela palavra inteira (com ou sem "s" no fim). Só sugere.
const SHOP_AISLE_HINTS = [
  ["mercearia", ["batata palha", "leite de coco", "leite em po", "creme de avela", "extrato de tomate", "molho", "biscoito", "bolacha"]],
  ["higiene", ["papel higienico", "sabonete", "shampoo", "xampu", "condicionador", "pasta de dente", "creme dental", "escova de dente", "desodorante", "fio dental", "absorvente", "barbeador", "lamina", "cotonete", "hidratante", "protetor solar", "enxaguante"]],
  ["limpeza", ["detergente", "sabao", "amaciante", "agua sanitaria", "desinfetante", "esponja", "saco de lixo", "papel toalha", "papel aluminio", "papel filme", "alcool", "multiuso", "lustra moveis", "vassoura", "rodo", "pano", "guardanapo", "vela", "lampada", "pilha"]],
  ["pet", ["racao", "areia", "sache", "petisco", "gato", "cachorro"]],
  ["chas", ["hibisco", "mulungu", "camomila", "cavalinha", "moringa", "erva cidreira", "erva-cidreira", "capim santo", "capim-santo", "boldo", "carqueja", "melissa", "passiflora", "valeriana", "erva mate", "erva-mate", "cranberry", "uva passa", "cha"]],
  ["temperos", ["tempero", "pimenta", "oregano", "cominho", "paprica", "colorau", "louro", "canela", "vinagre", "sal", "curry"]],
  ["padaria", ["pao", "bisnaguinha", "torrada", "bolo", "croissant", "sonho"]],
  ["acougue", ["carne", "frango", "linguica", "bacon", "picanha", "patinho", "costela", "costelinha", "file", "peixe", "salmao", "tilapia", "camarao", "alcatra", "maminha", "hamburguer", "salsicha", "asa"]],
  ["frios", ["leite", "iogurte", "queijo", "presunto", "requeijao", "manteiga", "margarina", "peito de peru", "creme de leite", "mortadela", "salame", "ovo", "sorvete"]],
  ["bebidas", ["agua", "refri", "refrigerante", "suco", "cerveja", "breja", "vinho", "energetico", "isotonico", "coca", "guarana", "vodka", "gin", "gelo", "carvao"]],
  ["horti", ["fruta", "alface", "tomate", "cebola", "batata", "cenoura", "maca", "laranja", "mamao", "uva", "morango", "limao", "limoes", "abacaxi", "melancia", "pepino", "brocolis", "couve", "rucula", "melao", "pera", "kiwi", "goiaba", "abobrinha", "abobora", "berinjela", "beterraba", "mandioca", "cheiro verde", "coentro"]],
  ["mercearia", ["cafe", "arroz", "feijao", "macarrao", "acucar", "farinha", "oleo", "azeite", "aveia", "granola", "chocolate", "atum", "sardinha", "milho", "ervilha", "lentilha", "fuba", "azeitona", "mel", "geleia", "gelatina", "salgadinho", "castanha", "amendoim"]],
];

// Corredor de um nome digitado, ou null
function shopGuessAisle(name) {
  const norm = kitchenNormalizeText(name);
  if (!norm) return null;
  const like = kitchenShopLike(name);
  if (like && kitchenNormalizeText(like.name) === norm) return like.aisle;
  const text = ` ${norm.replace(/[^a-z0-9-]+/g, " ")} `;
  const hit = SHOP_AISLE_HINTS.map(([aisle, words]) => {
    const word = words.filter((w) => text.includes(` ${w} `) || text.includes(` ${w}s `)).sort((a, b) => b.length - a.length)[0];
    return word ? { aisle, at: text.indexOf(` ${word}`), size: word.length } : null;
  }).filter(Boolean).sort((a, b) => a.at - b.at || b.size - a.size)[0];
  // "Papel toalha X" bate no catálogo inteiro; "Pasta de amendoim" também
  if (like && (!hit || hit.at > 0 || kitchenNormalizeText(like.name).length >= hit.size)) return like.aisle;
  return hit ? hit.aisle : null;
}

// "Limões" e "limão", "ovos" e "ovo" são a mesma compra
const shopStem = (text) => kitchenNormalizeText(text).split(/\s+/).map((w) => (w.length < 4 && w !== "ovos" ? w : w.replace(/(oes|aes)$/, "ao").replace(/([aeiou])s$/, "$1"))).join(" ");

function shopFindItem(name, shelf = kitchenShopCatalog()) {
  const norm = kitchenNormalizeText(name);
  const catalog = shelf.filter((i) => i.id);
  return catalog.find((i) => kitchenNormalizeText(i.name) === norm) || catalog.find((i) => shopStem(i.name) === shopStem(name)) || null;
}

const SHOP_UNITS = "kg|kilos?|quilos?|gramas?|g|ml|litros?|l|un|unidades?|caixas?|caixinhas?|cx|latas?|pacotes?|pct|garrafas?|potes?|saquinhos?|sacos?|fardos?|duzias?|dúzias?|maços?|macos?|pés?|bandejas?";
const SHOP_UNIT_SHORT = { kilo: "kg", kilos: "kg", quilo: "kg", quilos: "kg", grama: "g", gramas: "g", litro: "L", litros: "L", l: "L", un: "", unidade: "", unidades: "", pct: "pacote" };

function shopQtyText(n, unit) {
  const clean = String(n).replace(".", ",");
  const low = String(unit || "").toLowerCase();
  const name = low in SHOP_UNIT_SHORT ? SHOP_UNIT_SHORT[low] : low;
  return name ? `${clean} ${name}` : clean;
}

/* Um item por linha, vírgula ou ponto e vírgula. Devolve [{ name, qty, item }].
 * Também entende a lista que o próprio Toba manda (pula título, seção e "Confere se tem").
 * `shelf` = shopShelf(db), pra achar pelo nome que a pessoa deu. */
function shopReadText(text, shelf = kitchenShopCatalog()) {
  const out = [];
  const lines = String(text || "").split("\n").filter((l) => !/^\s*(🧂\s*confere se tem|🛒\s*lista do toba)/iu.test(l));
  lines.join("\n").split(/\n|;|,(?!\d)/).forEach((raw) => {
    let line = raw.replace(/^\s*\[[ xX]?\]/, "").replace(/^[^\p{L}\p{N}]+/u, "").replace(/^\d{1,2}[.)]\s+/, "").replace(/\s+/g, " ").trim();
    if (!line) return;
    if (KITCHEN_AISLES.some((a) => kitchenNormalizeText(a.name) === kitchenNormalizeText(line)) && /^\s*[^\p{L}\p{N}\s]/u.test(raw)) return;
    let qty = "";
    const lead = line.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(?:x\\s+|x(?=\\p{L})|(${SHOP_UNITS})\\s+(?:de\\s+)?|\\s)(?=\\p{L})(.+)$`, "iu"));
    const tail = line.match(new RegExp(`^(.*\\p{L}\\)?)\\s*(?:[:=-]\\s*|\\s)x?\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:x|(${SHOP_UNITS}))?$`, "iu"));
    if (lead) {
      qty = shopQtyText(lead[1], lead[2]);
      line = lead[3];
    } else if (tail) {
      qty = shopQtyText(tail[2], tail[3]);
      line = tail[1];
    } else {
      const words = line.match(/^(.+?):\s*(.+)$/); // "Ovo: 2 colheres de sopa"
      if (words) {
        line = words[1];
        qty = words[2];
      }
    }
    const item = shopFindItem(line, shelf);
    // "pão e leite" são dois; "Queijo e presunto" também, menos quando o catálogo tem o nome inteiro
    const names = !item && !qty && / e /i.test(line) ? line.split(/ e /i).map((p) => p.trim()).filter(Boolean) : [line];
    names.forEach((n) => {
      const name = n.replace(/[.!]+$/, "").trim().slice(0, 40);
      if (!name) return;
      const found = shopFindItem(name, shelf);
      const label = found ? found.name : name.charAt(0).toUpperCase() + name.slice(1);
      if (out.some((o) => kitchenNormalizeText(o.name) === kitchenNormalizeText(label))) return;
      out.push({ name: label, qty: qty.slice(0, 20), item: found });
    });
  });
  return out;
}

/* Põe na lista mexendo só em db.extras. Igual não duplica: volta a faltar.
 * Devolve { id, was } ("new" | "back" | "same"); was "same" = já tava faltando. */
function shopPut(db, { name, aisle, qty = "", itemId = null }) {
  const clean = String(name || "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (!clean) return null;
  const norm = kitchenNormalizeText(clean);
  const same = db.extras.find((x) => (itemId && x.itemId === itemId) || kitchenNormalizeText(x.name) === norm);
  if (same) {
    const was = same.checked === true ? "back" : "same";
    same.checked = false;
    if (qty) same.qty = String(qty).slice(0, 20);
    else if (was === "back") same.qty = "";
    return { id: String(same.id), was };
  }
  const extra = { id: kitchenNewId("x"), name: clean, aisle: kitchenAisle(aisle) ? aisle : "outros", qty: String(qty || "").trim().slice(0, 20), checked: false, addedAt: Date.now() };
  if (itemId) extra.itemId = String(itemId);
  db.extras.push(extra);
  return { id: extra.id, was: "new" };
}

const SHOP_QTY_UNITS = [["", "un", 1], ["kg", "kg", 0.5], ["g", "g", 100], ["L", "L", 1], ["ml", "ml", 100], ["caixa", "caixa", 1], ["pacote", "pacote", 1], ["lata", "lata", 1], ["garrafa", "garrafa", 1]];

// "1,5 kg" <-> { n, unit }. O que não dá pra ler ("um punhado") fica como está em `raw`
function shopReadQty(text) {
  const raw = String(text || "").trim();
  if (!raw) return { n: 0, unit: "", raw: "" };
  const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  return m ? { n: Number(m[1].replace(",", ".")), unit: m[2].trim(), raw: "" } : { n: 0, unit: "", raw };
}

function shopStepQty(text, dir) {
  const q = shopReadQty(text);
  const step = (SHOP_QTY_UNITS.find((u) => u[0].toLowerCase() === q.unit.toLowerCase()) || [0, 0, 1])[2];
  const n = Math.max(0, Math.round((q.n + dir * step) * 100) / 100);
  return n ? shopQtyText(n, q.unit) : "";
}

// Trocar a unidade: "2" un -> "500 g" faz mais sentido que "2 g"
function shopSwapUnit(text, unit) {
  const q = shopReadQty(text);
  const small = unit === "g" || unit === "ml";
  const wasSmall = q.unit === "g" || q.unit === "ml";
  const n = small && !wasSmall ? 500 : !small && wasSmall ? 1 : q.n || 1;
  return shopQtyText(n, unit);
}

/* Tudo que a tela mostra: a lista, o que falta, o que tá no carrinho e o que
 * já foi pago nessa semana (ingrediente de receita de uma compra fechada). */
function shopView(db, monday) {
  const shop = kitchenShoppingList(db, monday);
  const week = db.shopping[monday];
  const checked = new Set(week && Array.isArray(week.checked) ? week.checked : []);
  const paid = new Set(db.lastTrip && db.lastTrip.monday === monday ? db.lastTrip.keys : []);
  const all = shop.buy.flatMap((g) => g.items.map((i) => ({ ...i, aisle: g, got: i.extra ? i.checked : checked.has(i.key) })));
  const isPaid = (i) => i.got && !i.extra && paid.has(i.key);
  return { shop, all, missing: all.filter((i) => !i.got), cart: all.filter((i) => i.got && !isPaid(i)), paid: all.filter(isPaid) };
}

/* 🏁 Fecha a compra: o que tava no carrinho sai da lista. Escolhido sai de
 * extras; ingrediente segue marcado na semana dele e vira "já comprado". */
function shopClose(db, monday, now) {
  const { cart } = shopView(db, monday);
  if (!cart.length) return 0;
  const gone = db.extras.filter((x) => x.checked === true && cart.some((i) => i.key === String(x.id) || i.twinId === String(x.id)));
  const items = cart.map((i) => {
    const x = gone.find((e) => i.key === String(e.id) || i.twinId === String(e.id));
    const itemId = x ? x.itemId : `i-${i.key}`;
    return { ...(itemId ? { itemId } : {}), name: i.info.name, aisle: x ? x.aisle : i.info.aisle || "mercearia", qty: x ? x.qty : "" };
  });
  const old = db.lastTrip && db.lastTrip.monday === monday ? db.lastTrip.keys : [];
  db.lastTrip = { at: now, monday, keys: [...new Set([...old, ...cart.filter((i) => !i.extra).map((i) => i.key)])], items };
  db.extras = db.extras.filter((x) => !gone.includes(x));
  gone.filter((x) => !x.itemId).reverse().forEach((x) => shopRemember(db, x));
  return cart.length;
}

// Digitado que sai da lista segue como quadradinho (mais novo primeiro, sem repetir)
function shopRemember(db, x) {
  const norm = kitchenNormalizeText(x.name);
  db.extrasRecent = [{ name: String(x.name).trim(), aisle: x.aisle }].concat(db.extrasRecent.filter((r) => kitchenNormalizeText(r.name) !== norm)).slice(0, KITCHEN_RECENT_MAX);
}

/* ---------------------------------------------------------------------
 * ✏️ Editar item (v3.28)
 * ------------------------------------------------------------------- */
const shopSameName = (a, b) => kitchenNormalizeText(a) === kitchenNormalizeText(b);

// Emoji que o digitado ganha sozinho: o do parecido no catálogo ou o do corredor
const shopAutoEmoji = (name, aisle) => (kitchenShopLike(name) || {}).emoji || (kitchenAisle(aisle) || kitchenAisle("outros")).icon;

// Tudo que aparece nas prateleiras: catálogo + o que a pessoa digitou (id null), A–Z, do jeito que ela deixou
function shopShelf(db) {
  const out = kitchenShopCatalog().map((i) => kitchenShopLook(db, i.id, i));
  const known = new Set(out.map((i) => kitchenNormalizeText(i.name)));
  kitchenExtrasOf(db).filter((x) => !x.itemId).concat(db.extrasRecent).forEach((x) => {
    const norm = kitchenNormalizeText(x.name);
    if (known.has(norm)) return;
    known.add(norm);
    const aisle = kitchenAisle(x.aisle) ? x.aisle : "outros";
    out.push(kitchenShopLook(db, null, { id: null, name: String(x.name).trim(), emoji: shopAutoEmoji(x.name, aisle), aisle }));
  });
  return out.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}

/* Muda nome, corredor e emoji ("" = automático) de um item: ref = { itemId } do
 * catálogo ou { name } do digitado. Vale na prateleira, na lista e no 🔁 Repetir.
 * Devolve "" se mudou, "empty" sem nome ou "taken" se outro item já tem o nome. */
function shopEditItem(db, ref, next) {
  const base = kitchenShopItem(ref.itemId);
  const name = String(next.name || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const aisle = kitchenAisle(next.aisle) ? next.aisle : "outros";
  if (!name) return "empty";
  const isMe = (i) => (base ? i.id === base.id : !i.id && shopSameName(i.name, ref.name));
  if (shopShelf(db).some((i) => !isMe(i) && shopSameName(i.name, name))) return "taken";
  const shown = base ? kitchenShopLook(db, base.id, base).name : ref.name;
  const mine = (x) => (base && x.itemId === base.id) || (!x.itemId && shopSameName(x.name, shown));
  const trip = db.lastTrip ? db.lastTrip.items : [];
  [...db.extras, ...db.extrasRecent, ...trip].filter(mine).forEach((x) => Object.assign(x, { name, aisle }, base ? { itemId: base.id } : {}));
  if (!db.shopEdits) db.shopEdits = {};
  const auto = base ? base.emoji : shopAutoEmoji(name, aisle);
  const edit = {};
  if (base && name !== base.name) edit.name = name;
  if (base && aisle !== base.aisle) edit.aisle = aisle;
  if (next.emoji && next.emoji !== auto) edit.emoji = String(next.emoji);
  delete db.shopEdits[kitchenShopEditKey(base && base.id, ref.name)];
  if (Object.keys(edit).length) db.shopEdits[kitchenShopEditKey(base && base.id, name)] = edit;
  return "";
}

// Apaga um digitado de vez (lista, prateleira e última compra). Devolve o desfazer
function shopForget(db, name) {
  const mine = (x) => !x.itemId && shopSameName(x.name, name);
  const key = kitchenShopEditKey(null, name);
  const edit = db.shopEdits && db.shopEdits[key];
  const at = db.lastTrip ? db.lastTrip.at : null;
  const gone = { extras: db.extras.filter(mine), recent: db.extrasRecent.filter(mine), trip: at === null ? [] : db.lastTrip.items.filter(mine) };
  db.extras = db.extras.filter((x) => !mine(x));
  db.extrasRecent = db.extrasRecent.filter((x) => !mine(x));
  if (gone.trip.length) db.lastTrip.items = db.lastTrip.items.filter((x) => !mine(x));
  if (edit) delete db.shopEdits[key];
  return (back) => {
    back.extras.push(...gone.extras);
    back.extrasRecent.unshift(...gone.recent);
    if (gone.trip.length && back.lastTrip && back.lastTrip.at === at) back.lastTrip.items.push(...gone.trip);
    if (edit) back.shopEdits[key] = edit;
  };
}
