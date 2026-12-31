/* =====================================================================
 * Ozemtoba -> 🛒 Lista de compras (v2.88). Regra pura: só lê.
 * dietShopping() soma o plano dos próximos dias e devolve em jeito de mercado:
 * cozido vira cru, fruta e ovo em unidade, salada vira os ingredientes.
 * Quem mostra e grava é o Toba Kitchen (compras.js, dono da lista).
 * Depende de toba-common, kitchen-recipes.js, diet-foods.js e diet-metrics.js.
 * ===================================================================== */
const DIET_SHOP_DAYS = 7;
const DIET_SHOP_AISLES = { prot: "acougue", carbo: "mercearia", verde: "horti", fruta: "horti", leite: "frios", gordura: "mercearia", bebida: "bebidas", doce: "mercearia", extra: "outros" };

/* Exceções, por id do DIET_FOODS (o resto sai da categoria e do nome):
 * item = id do catálogo da Compras (kitchenShopCatalog)
 * un = gramas de uma unidade inteira (compra contando) · pack = [nome, nomes, g] (lata, pote)
 * raw = quanto cru dá 1 g cozido (o que tem no 🥚 O básico vem de lá)
 * has = costuma ter em casa: vem desmarcado e sem quantidade */
const DIET_SHOP = {
  "ovo": { item: "i-ovo", un: 45 }, "ovo-frito": { item: "i-ovo", un: 50 }, "ovo-mexido": { item: "i-ovo", un: 50 }, "clara": { item: "i-ovo", un: 30 },
  "frango-peito": { item: "i-frango" }, "frango-desfiado": { item: "i-frango" }, "frango-milanesa": { item: "i-frango", raw: 1.1 },
  "frango-sobrecoxa": { name: "Sobrecoxa de frango", raw: 1.4 }, "frango-coxa": { item: "coxa-frango", raw: 1.4 },
  "patinho": { name: "Patinho" }, "alcatra": { name: "Alcatra" }, "maminha": { name: "Maminha" }, "contra-file": { name: "Contrafilé" }, "picanha": { name: "Picanha" },
  "carne-moida": { item: "carne-moida" }, "costela": { name: "Costela", raw: 1.6 }, "lombo": { name: "Lombo de porco" }, "bisteca": { raw: 1.4 },
  "linguica": { raw: 1.2 }, "linguica-frango": { raw: 1.2 }, "hamburguer": { name: "Hambúrguer", raw: 1.3 }, "camarao": { name: "Camarão", raw: 1.3 },
  "atum": { item: "i-atum", pack: ["lata", "latas", 110] }, "atum-oleo": { item: "i-atum", pack: ["lata", "latas", 110] },
  "sardinha": { name: "Sardinha em lata", aisle: "mercearia", pack: ["lata", "latas", 84] },
  "whey": { name: "Whey", aisle: "mercearia" }, "tofu": { aisle: "frios" }, "presunto": { item: "presunto" }, "peito-peru": { item: "peito-peru" },
  "arroz": { item: "arroz" }, "feijao": { item: "feijao" }, "feijao-preto": { item: "i-feijao-preto" }, "lentilha": { raw: 0.4 }, "grao-bico": { name: "Grão-de-bico", raw: 0.45 },
  "macarrao": { item: "macarrao" }, "macarrao-bolonhesa": { item: "macarrao", raw: 0.35 }, "polenta": { name: "Fubá", raw: 0.2 }, "cuscuz": { name: "Flocão de milho", raw: 0.4 },
  "batata-cozida": { item: "batata" }, "batata-doce": { item: "i-batata-doce" }, "mandioca": { aisle: "horti" }, "mandioquinha": { aisle: "horti" },
  "milho": { item: "milho-lata", pack: ["lata", "latas", 170] },
  "pao-frances": { item: "pao-frances", un: 50 }, "pao-integral": { aisle: "padaria", slice: 25 }, "pao-queijo": { name: "Pão de queijo", aisle: "frios" }, "torrada": { item: "torrada" },
  "tapioca": { item: "i-tapioca" }, "aveia": { item: "i-aveia" }, "granola": { item: "granola" },
  "leite-desnatado": { item: "leite" }, "leite-semi": { item: "leite" }, "leite-integral": { item: "leite" }, "leite-po-desnatado": { aisle: "mercearia" },
  "iogurte": { item: "iogurte" }, "iogurte-proteico": { name: "Iogurte proteico zero", pack: ["pote", "potes", 160] }, "requeijao": { item: "requeijao" }, "mussarela": { item: "i-queijo" },
  "alface": { item: "alface", pack: ["pé", "pés", 250] }, "rucula": { pack: ["maço", "maços", 150] }, "espinafre": { pack: ["maço", "maços", 200] }, "agriao": { pack: ["maço", "maços", 150] },
  "couve-crua": { item: "i-couve", pack: ["maço", "maços", 200] }, "acelga": { pack: ["pé", "pés", 800] }, "almeirao": { pack: ["maço", "maços", 200] }, "escarola": { pack: ["pé", "pés", 300] }, "couve": { item: "i-couve", pack: ["maço", "maços", 200] },
  "tomate": { item: "i-tomate", un: 100 }, "pepino": { item: "pepino", un: 250 }, "cenoura-crua": { item: "cenoura", un: 120 }, "cenoura": { item: "cenoura", un: 120 },
  "pimentao": { item: "pimentao", un: 180 }, "cebola": { item: "i-cebola", un: 120 }, "beterraba": { un: 150 }, "abobrinha": { un: 250 }, "chuchu": { un: 300 }, "berinjela": { un: 300 },
  "palmito": { name: "Palmito", aisle: "mercearia", pack: ["vidro", "vidros", 300] }, "brocolis": { item: "brocolis" }, "legumes-vapor": { name: "Legumes pra cozinhar" },
  "banana": { item: "i-banana", un: 75 }, "banana-nanica": { item: "i-banana", un: 90 }, "maca": { item: "maca", un: 150 }, "laranja": { item: "i-laranja", un: 180 }, "mexerica": { un: 135 },
  "manga": { un: 250 }, "pera": { un: 130 }, "kiwi": { un: 94 }, "goiaba": { un: 170 }, "mamao": { item: "mamao" }, "abacate": { item: "i-abacate" }, "acai": { name: "Polpa de açaí", pack: ["polpa", "polpas", 100] },
  "azeitona": { aisle: "mercearia", has: true }, "azeite": { item: "i-azeite", has: true }, "oleo": { item: "i-oleo", has: true }, "manteiga": { item: "i-manteiga", has: true },
  "maionese": { item: "i-maionese", has: true }, "creme-leite": { item: "i-creme-leite" }, "acucar": { item: "i-acucar", has: true }, "mel": { has: true }, "cafe": { item: "cafe", has: true },
  "suco-laranja": { item: "suco" }, "refri": { name: "Refrigerante de cola", pack: ["lata", "latas", 350] }, "guarana": { pack: ["lata", "latas", 350] }, "refri-zero": { name: "Refrigerante zero", pack: ["lata", "latas", 350] },
  "cerveja": { item: "cerveja", pack: ["lata", "latas", 350] }, "energetico-zero": { name: "Energético zero", pack: ["lata", "latas", 250] },
  "molho-tomate": { item: "molho-tomate" }, "shoyu": { item: "shoyu", has: true }, "ketchup": { item: "ketchup", has: true }, "mostarda": { item: "mostarda", has: true },
  "pipoca": { item: "pipoca" }, "miojo": { item: "miojo", pack: ["pacote", "pacotes", 80] }, "batata-chips": { aisle: "mercearia" },
};

// "Lentilha cozida (escorrida)" -> "Lentilha": no mercado ela tá crua
const dietShopName = (name) => String(name).replace(/\s*\(.*?\)/g, "").replace(/\s+(cozid|grelhad|assad|refogad|cru)[oa]?s?$/i, "").trim();

// 1.430 g -> "1,5 kg" (arredonda pra cima: faltar é pior que sobrar)
function dietShopWeight(g, liquid) {
  if (g > 950) return `${dietFormatNumber(Math.ceil(g / 100) / 10, 1)} ${liquid ? "L" : "kg"}`;
  return `${Math.ceil(g / 50) * 50} ${liquid ? "ml" : "g"}`;
}

/* O que comprar pro plano, de `today` até `span` dias:
 * [{ key, itemId, name, emoji, aisle, qty, state, on }]
 * state: "" | "casa" (marcado no 🧺 "O que tem aí?") | "lista" (já tá pra comprar, escolhido ou pelas receitas da semana) | "has" (costuma ter) | "tua" (comida da pessoa)
 * on = vem marcado. Lanche de rua (cat "fora") não é compra de mercado. */
function dietShopping(db, today, { kitchenDb = null, span = DIET_SHOP_DAYS } = {}) {
  const catalog = kitchenShopCatalog();
  const rows = new Map();
  const put = (spec, amount) => {
    const item = spec.item ? catalog.find((i) => i.id === spec.item) : catalog.find((i) => kitchenNormalizeText(i.name) === kitchenNormalizeText(spec.name));
    const name = (item ? item.name : spec.name).slice(0, 40);
    const key = kitchenNormalizeText(name);
    if (!rows.has(key)) rows.set(key, { key, itemId: item ? item.id : null, name, emoji: spec.emoji || (item && item.emoji) || "🛒", aisle: item ? item.aisle : spec.aisle, has: Boolean(spec.has), mine: Boolean(spec.mine), amounts: new Map() });
    if (amount) rows.get(key).amounts.set(amount.unit, { ...amount, total: ((rows.get(key).amounts.get(amount.unit) || {}).total || 0) + amount.total });
  };
  const putFood = (id, food, g) => {
    const rule = DIET_SHOP[id] || {};
    if (food.cat === "fora" && !DIET_SHOP[id]) return;
    const basic = KITCHEN_BASICS.find((b) => b.raw && b.foods.includes(id));
    const spec = { item: rule.item, name: rule.name || dietShopName(food.name), emoji: food.emoji, aisle: rule.aisle || DIET_SHOP_AISLES[food.cat] || "outros", has: rule.has };
    const raw = g * (rule.raw || (basic && basic.raw) || 1);
    if (rule.un) put(spec, { unit: "un", total: g / rule.un, names: ["un", "un"] });
    else if (rule.slice) put(spec, { unit: "fatia", total: g / rule.slice, names: ["fatia", "fatias"] });
    else if (rule.pack) put(spec, { unit: rule.pack[0], total: raw / rule.pack[2], names: rule.pack });
    else put(spec, { unit: "g", total: raw, liquid: food.unit === "ml" });
  };

  for (let i = 0; i < span; i += 1) {
    dietSlotsOn(db, tobaAddDays(today, i)).flatMap((s) => s.items || []).forEach((entry) => {
      const info = dietItemInfo(db, entry, kitchenDb);
      if (!info.food || !(info.qty > 0)) return;
      const kind = String(info.ref).slice(0, 2);
      const id = String(info.ref).slice(2);
      if (info.sal) {
        DIET_SALAD.filter((x) => info.sal.includes(x.id)).forEach((x) => putFood(x.id, dietFood(db, `f:${x.id}`), x.g * info.qty));
      } else if (kind === "k:") {
        kitchenScaledIngredients(kitchenRecipe(id), info.qty).filter((x) => !x.optional && !x.info.staple).forEach((x) => {
          const names = KITCHEN_UNITS[x.unit] || ["", ""];
          put({ item: `i-${x.id}`, name: x.info.name, aisle: x.info.aisle }, x.amount === null ? null : { unit: x.unit, total: x.amount, names, liquid: x.unit === "ml" });
        });
      } else if (kind === "i:") {
        kitchenIceItemsOf(kitchenDb, kitchenIceRecipe(kitchenDb, id)).filter((x) => !x.optional).forEach((x) => {
          const ing = kitchenIceIng(x.ing);
          if (ing && !ing.staple) put({ item: catalog.some((c) => c.id === `ice-${x.ing}`) ? `ice-${x.ing}` : null, name: ing.shop || ing.name, emoji: ing.emoji, aisle: ing.aisle || "mercearia" }, { unit: "pote de sorvete", total: info.qty, names: ["sorvete", "sorvetes"] });
        });
      } else if (kind === "u:") {
        put({ name: info.food.name, emoji: info.food.emoji, aisle: DIET_SHOP_AISLES[info.food.cat] || "outros", mine: true }, info.g === null ? null : { unit: "g", total: info.g, liquid: info.food.unit === "ml" });
      } else if (info.g !== null) {
        putFood(id, info.food, info.g);
      }
    });
  }

  const pantry = new Set(kitchenDb && Array.isArray(kitchenDb.pantry) ? kitchenDb.pantry.map((id) => `i-${id}`) : []);
  const planned = kitchenDb ? kitchenPlanToBuy(kitchenDb, kitchenWeekMonday(today)).flatMap((e) => (kitchenRecipe(e.recipeId) || { ingredients: [] }).ingredients.map((x) => `i-${x.id}`)) : [];
  const listed = new Set(kitchenExtrasOf(kitchenDb).filter((x) => x.checked !== true).flatMap((x) => [x.itemId, kitchenNormalizeText(x.name)]).filter(Boolean).concat(planned));
  return [...rows.values()].map((r) => {
    const text = (a) => (a.unit === "g" || a.unit === "ml" ? dietShopWeight(a.total, a.liquid) : `${dietFormatNumber(Math.ceil(a.total - 0.05), 0)} ${Math.ceil(a.total - 0.05) > 1 ? a.names[1] : a.names[0]}`);
    const qty = r.has ? "" : [...r.amounts.values()].map(text).reduce((out, t) => (out.length + t.length > 17 && out ? out : out ? `${out} + ${t}` : t), "");
    const state = listed.has(r.itemId) || listed.has(r.key) ? "lista" : r.itemId && pantry.has(r.itemId) ? "casa" : r.has ? "has" : r.mine ? "tua" : "";
    return { key: r.key, itemId: r.itemId, name: r.name, emoji: r.emoji, aisle: r.aisle || "outros", qty, state, on: state === "" };
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}
