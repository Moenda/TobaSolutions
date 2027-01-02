/* =====================================================================
 * ✍️ Pergunte ao Cloba · anotar (v3.37)
 * "Tomei um wheyzin agora, adiciona lá no ozemtoba" -> rascunho -> a pessoa confere -> grava.
 * EXCEÇÃO QUE GRAVA no TOBA_DIET_DB fora do diet-core.js (só no toque em "Anotar"):
 * - lê o banco na hora, só ACRESCENTA uma anotação em log e guarda por tobaStoreDb (com a cópia);
 * - refeição que já tem anotação nunca é trocada: entra por fora;
 * - banco ilegível ou que não existe = não grava.
 * Contas e foto dos valores: as do diet-metrics.js, nunca conta própria. Regras em docs/diet.md.
 * ===================================================================== */
const CLOBA_DIET_KEY = "TOBA_DIET_DB";
const CLOBA_CMD = "(?:adiciona(?:r|ria)?|adicione|anota(?:r)?|anote|bota(?:r)?|coloca(?:r)?|coloque|poe|lanca(?:r)?|lance|registra(?:r)?|registre|marca(?:r)?|marque|inclui(?:r)?|inclua|acrescenta(?:r)?|joga(?:r)?|salva(?:r)?)";
const CLOBA_CMD_RE = new RegExp(` ${CLOBA_CMD}(?= )`);
const CLOBA_ATE = "(?:comi|tomei|bebi|almocei|jantei|lanchei|ceei|belisquei|devorei|matei|traguei|mandei|to comendo|to tomando|to bebendo|acabei de (?:comer|tomar|beber|almocar|jantar|lanchar))";
const CLOBA_ATE_RE = new RegExp(` ${CLOBA_ATE}(?= )`);
// Tem cara de pergunta: aí é com o clobaUnderstand
const CLOBA_ASKING = / (?:quant[oa]s?|qual|quais|quando|onde|quem|por que|porque|sera|media|vezes|que horas|o que(?! (?:tava|estava|tinha|tem|era) (?:n[oa] )?plan)|mais que|menos que|mais do que|menos do que)(?= )/;
// "comi muito", "comi bem": não é comida
const CLOBA_NOT_FOOD = /^(?:bem|mal|muit[oa]|pouc[oa]|demais|menos|mais|tudo|nada|fora|errado|certo|besteira|porcaria|bastante|melhor|pior|direito|caloria|calorias|proteina|proteinas|carboidratos?|gorduras?|dieta|banho|remedio|sol|chuva|um susto|susto|vergonha|cuidado|coragem|uma surra|surra|agua)$/;
const CLOBA_FOOD_ALIAS = { whey: "whey protein", "whey protein": "whey protein", "shake de whey": "whey protein", "whei": "whey protein", wey: "whey protein", shake: "whey protein", breja: "cerveja", cerva: "cerveja", refri: "refrigerante", dogao: "hot dog", "pao na chapa": "pao frances", "x salada": "x burguer", burger: "x burguer", hamburguer: "x burguer", ovo: "ovo", omelete: "ovo mexido", cafezin: "cafe" };
const CLOBA_MEAL_WORDS = [
  { re: / (?:(?:n[oa]|do|da|de|pr[oa]|meu|minha|o) )?cafe da manha(?= )/, key: "cafe", name: "Café da manhã", time: "08:00" },
  { re: / (?:(?:n[oa]|do|da|de|pr[oa]|meu|minha|o) )(?:meu )?almoco(?= )/, key: "almoco", name: "Almoço", time: "12:30" },
  { re: / (?:(?:n[oa]|do|da|de|pr[oa]|meu|minha|a|o) )(?:minha )?(?:janta|jantar)(?= )/, key: "jant", name: "Janta", time: "20:00" },
  { re: / (?:n[oa]|do|da|de|pr[oa]) (?:meu )?pre ?treino(?= )/, key: "pre", name: "Pré-treino", time: "17:00" },
  { re: / (?:n[oa]|do|pr[oa]) (?:meu )?lanche(?: da (?:tarde|manha))?(?= )/, key: "lanche", name: "Lanche", time: "16:00" },
  { re: / (?:n[oa]|da|pr[oa]) (?:minha )?ceia(?= )/, key: "ceia", name: "Ceia", time: "22:00" },
];
// Pediu pra anotar coisa que ele ainda não grava: leva até a tela certa
const CLOBA_NOTE_OTHER = [
  { re: / (?:gasto|gastos|gastei|paguei|comprei|reais|conta|bank)(?= )/, e: "💸", c: "var(--c-ouro)", t: "Gasto novo", app: "o formulário do Gastos", href: "TobaBank/TobaBank-Gastos.html?action=add_expense" },
  { re: / (?:compras?|mercado)(?= )/, e: "🛒", c: "var(--c-verde)", t: "Lista de compras", app: "a Lista de compras", href: "TobaKitchen/TobaKitchen-Compras.html?aba=escolher" },
  { re: / (?:treino|treinei|corrida|corri|caminhada|caminhei|pedal|pedalei|musculacao|flexoes|flexao)(?= )/, e: "🏋️", c: "var(--c-coral)", t: "Treino novo", app: "os Treinos", href: "TobaFit/TobaFit-Treinos.html" },
  { re: / (?:peso|pesei|pesagem|balanca)(?= )/, e: "⚖️", c: "var(--c-lima)", t: "Pesagem nova", app: "a Pesagem", href: "TobaHealth/TobaHealth-Pesagem.html" },
  { re: / (?:abasteci|tanque|gasolina|etanol|combustivel)(?= )/, e: "⛽", c: "var(--c-azul)", t: "Tanque novo", app: "o Combustível", href: "TobaRacing/TobaRacing-Combustivel.html?add=1" },
  { re: / (?:evento|compromisso|reuniao|aniversario|calendar|calendario)(?= )/, e: "📆", c: "var(--c-anil)", t: "Evento novo", app: "o Calendar", href: "TobaRoutine/TobaRoutine-Calendar.html" },
  { re: / (?:tarefa|tarefas|task|lembrete|rotina)(?= )/, e: "✅", c: "var(--c-ouro)", t: "Tarefa nova", app: "o Task", href: "TobaRoutine/TobaRoutine-Task.html" },
  { re: / (?:planta|plantas|rega|reguei)(?= )/, e: "🌱", c: "var(--c-verde)", t: "Rega", app: "o Garden", href: "TobaRoutine/TobaRoutine-Garden.html" },
];

/* ---------- ler a frase ---------- */
// Minúscula, sem acento, só com a pontuação que separa comida (vírgula) ou número (1,5 · 21:30)
function clobaNoteText(raw) {
  const t = clobaNorm(raw).replace(/½/g, " 0,5 ").replace(/(\d)\.(\d)/g, "$1,$2").replace(/(\d),(\d)/g, "$1#$2").replace(/(\d):(\d)/g, "$1@$2")
    .replace(/[,;+&]/g, " | ").replace(/[.!\n]+/g, " | ").replace(/[^a-z0-9|#@/ ]+/g, " ").replace(/#/g, ",").replace(/@/g, ":");
  return ` ${t.split(/\s+/).filter(Boolean).map((w) => (CLOBA_NUMBERS[w] ? String(CLOBA_NUMBERS[w]) : w)).join(" ")} `;
}

// Hora escrita: "às 21h", "15:30", "8 da noite". Devolve { time, rest }
function clobaNoteTime(text) {
  let time = "";
  const rest = text.replace(/ (?:(?:as|a|la pelas|pelas|umas|por volta d[ae]s?) )?(\d{1,2})(?:(?::|h)(\d{2})?|(?= (?:horas?|da (?:manha|tarde|noite)) ))(?: ?h(?:oras?|rs)?)?(?: (da (?:manha|tarde|noite)))?(?= )/, (all, h, m, part) => {
    let hour = Number(h);
    if (/tarde|noite/.test(part || "") && hour < 12) hour += 12;
    if (hour > 23 || Number(m || 0) > 59) return all;
    time = `${String(hour).padStart(2, "0")}:${m || "00"}`;
    return " ";
  }).replace(/ ao? meio dia(?= )/, () => { time = time || "12:00"; return " "; });
  return { time, rest };
}

// "bolinho" -> bolo, "wheyzin" -> whey, "bananas" -> banana, "pães" -> pão
function clobaFoodForms(name) {
  const one = (w) => {
    const out = [w];
    const small = w.match(/^(.{2,}?)z?in(?:h[oa]s?)?$/);
    if (small) out.push(w.replace(/zin(?:h[oa]s?)?$/, ""), ...["o", "a", "e", ""].map((v) => small[1] + v));
    if (/[aeiou]s$/.test(w)) out.push(w.slice(0, -1));
    if (/aezinhos$|oezinhos$/.test(w)) out.push(w.replace(/[oa]ezinhos$/, "ao"));
    if (/oes$|aes$/.test(w)) out.push(w.replace(/[oa]es$/, "ao"));
    if (/[rlz]es$/.test(w)) out.push(w.slice(0, -2));
    return [...new Set(out)];
  };
  const words = name.split(" ");
  const forms = [name, words.map((w) => one(w).pop()).join(" ")];
  one(words[0]).forEach((w) => forms.push([w, ...words.slice(1)].join(" ")));
  const last = words.length - 1;
  if (last > 0) one(words[last]).forEach((w) => forms.push([...words.slice(0, last), w].join(" ")));
  return [...new Set(forms)];
}

/* Acha a comida pelo nome. sure = nome igual; senão é palpite (a tela mostra as parecidas pra trocar).
 * Também vale o que ela já anotou com esse nome (inclusive o que veio no 📥 Colar). */
function clobaFindFood(cx, name) {
  const db = cx.diet;
  const forms = clobaFoodForms(name).flatMap((f) => (CLOBA_FOOD_ALIAS[f] ? [CLOBA_FOOD_ALIAS[f], f] : [f]));
  const alike = () => dietSearch(db, forms.find((f) => dietSearch(db, f, cx.kitchen).length) || name, cx.kitchen).slice(0, 5).map((f) => f.ref);
  for (const f of forms) { const hit = dietFindExact(db, f, cx.kitchen); if (hit) return { food: hit, sure: true, like: alike() }; }
  const old = clobaList(db, "log").slice().reverse().flatMap((l) => clobaList(l, "items")).find((i) => forms.includes(dietNormalizeText(i.n)) && dietFood(db, i.ref, cx.kitchen));
  if (old) return { food: dietFood(db, old.ref, cx.kitchen), sure: true, like: [] };
  for (const f of forms) { const hit = dietSearch(db, f, cx.kitchen)[0]; if (hit && f.length > 2) return { food: hit, sure: false, like: alike() }; }
  return null;
}

// Quanto, quando ela não falou: o da última vez que comeu, senão o do plano, senão uma medida
function clobaUsualAmount(cx, food) {
  const okay = (i) => i && i.ref === food.ref && Number(i.qty) > 0 && dietItemInfo(cx.diet, i, cx.kitchen).kcal !== null;
  const last = clobaList(cx.diet, "log").slice().sort((a, b) => Number(b.at) - Number(a.at)).flatMap((l) => clobaList(l, "items")).find(okay);
  if (last) return { qty: last.qty, m: last.m, why: "da última vez" };
  const plan = dietPlanSlots(cx.diet).flatMap((s) => dietMenusOf(s).flat()).find(okay);
  if (plan) return { qty: plan.qty, m: plan.m, why: "do teu plano" };
  return { ...clobaPortion(food), why: "" };
}
// Sem pista nenhuma: uma porção de gente, não uma colher só
function clobaPortion(food) {
  const one = clobaOneMeasure(food);
  if (one.m !== "cs") return one;
  const big = ["file", "bife", "prato", "porcao", "concha", "peg", "escum", "serv", "un", "pote", "polpa"].find((k) => food.m[k]);
  return big ? { qty: 1, m: big } : { qty: ["carbo", "prot"].includes(food.cat) ? 3 : 1, m: "cs" };
}
function clobaOneMeasure(food) {
  if (food.unit === "por" || food.unit === "un") return { qty: food.ref.startsWith("i:") ? 0.5 : 1, m: food.unit };
  const spoon = dietSpoonOf(food);
  return spoon ? { qty: 1, m: spoon } : { qty: 100, m: "g" };
}

/* "2 colheres de arroz" -> { qty: 2, m: "cs", name: "arroz" }. m "" = só o número; qty 0 = não falou */
function clobaReadAmount(text) {
  let t = text.trim().replace(/^(?:de|do|da|o|a|os|as|meu|minha|uns|umas|mais) /, "").replace(/^(?:um |uma )?(?:pouco|pouquinho|bocado|tiquinho) de /, "").replace(/^(?:meio|meia|metade de?(?: um| uma)?) /, "0,5 ");
  t = t.replace(/^(\d+)\/(\d+) /, (all, a, b) => (Number(b) ? `${String(Math.round((a / b) * 100) / 100).replace(".", ",")} ` : all));
  t = t.replace(/^(\d+(?:,\d+)?) ?(?:kg|kilos?|quilos?|litros?|l)(?= |$)/, (all, n) => `${Number(n.replace(",", ".")) * 1000}`.replace(".", ",") + (/l(?:itros?)?$/.test(all) ? " ml" : " g")); // "1 kg de picanha", "meio litro de suco"
  const m = t.match(/^(\d+(?:,\d+)?) ?(.*)$/);
  let qty = m ? Number(m[1].replace(",", ".")) : 0;
  let words = (m ? m[2] : t).split(" ").filter(Boolean);
  const half = words.findIndex((w, i) => w === "e" && /^mei[oa]$/.test(words[i + 1] || ""));
  if (m && half >= 0 && half <= 3) { qty += 0.5; words.splice(half, 2); }
  for (let n = Math.min(4, words.length); n >= 1; n -= 1) {
    let head = words.slice(0, n).join(" ");
    let rest = words.slice(n).join(" ").replace(/^(?:de|do|da) /, "");
    const amount = dietParseAmount(`1 ${head}`);
    if (!amount || (!m && amount.m === "g")) continue; // "g arroz" sem número não é medida
    if (!rest && n > 1 && / d[eo] /.test(` ${head} `)) continue; // "colheres de arroz" sozinho: arroz é a comida
    return { qty: qty || 1, m: amount.m === "porcao" ? "porcao" : amount.m, name: rest, said: true };
  }
  return { qty, m: "", name: words.join(" ").replace(/^(?:de|do|da) /, ""), said: Boolean(m) };
}

// Um pedaço da frase -> item do rascunho; null = não achou a comida
function clobaNoteItem(cx, part) {
  const amount = clobaReadAmount(part.replace(/^(\d+(?:,\d+)?) (.+) (?:de|em|na|no) (lata|copo|long neck|pote|garrafa)$/, "$1 $3 de $2").replace(/^(\D.*) (?:de|em|na) (lata|long neck)$/, "1 $2 de $1"));
  if (!amount.name || CLOBA_NOT_FOOD.test(amount.name)) return null;
  let hit = clobaFindFood(cx, amount.name);
  if (!hit && / (?:da|do|na|no) /.test(amount.name)) { // "feijoada da firma"
    hit = clobaFindFood(cx, amount.name.replace(/ (?:da|do|na|no) .*$/, ""));
    if (hit) hit = { ...hit, sure: false };
  }
  if (!hit) return null;
  return { ...clobaFitAmount(cx, hit.food, amount), sure: hit.sure, like: hit.like.filter((r) => r !== hit.food.ref) };
}
// Encaixa o que ela falou nas medidas que essa comida tem
function clobaFitAmount(cx, food, amount) {
  const usual = clobaUsualAmount(cx, food);
  const base = { ref: food.ref };
  if (!amount.said) return { ...base, qty: usual.qty, m: usual.m, guess: true, why: usual.why };
  const one = clobaOneMeasure(food);
  if (food.unit === "por" || food.unit === "un") return { ...base, qty: amount.m === "g" ? one.qty : amount.qty, m: one.m, guess: amount.m === "g", why: "" };
  if (amount.m === "g" || (amount.m && food.m[amount.m])) return { ...base, qty: amount.qty, m: amount.m };
  const twin = { pedaco: "fatia", fatia: "pedaco", copao: "copo", xicc: "xic", prato: "porcao", porcao: "prato" }[amount.m];
  if (twin && food.m[twin]) return { ...base, qty: amount.qty, m: twin };
  if (!amount.m && /^f:pizza/.test(food.ref)) return { ...base, qty: amount.qty * 8, m: "fatia" }; // "meia pizza" = 4 fatias
  if ((!amount.m || amount.m === "un") && food.m.lata) return { ...base, qty: amount.qty, m: "lata" }; // "uma cerveja"
  if ((!amount.m || amount.m === "un") && food.m.un) return { ...base, qty: amount.qty, m: "un" }; // "2 ovos mexidos"
  // "2 whey" = 2 scoops; "um arroz" não diz quanto
  if ((!amount.m || amount.m === "un" || amount.m === "porcao") && one.m !== "cs" && one.m !== "g") return { ...base, qty: amount.qty, m: one.m };
  return { ...base, qty: usual.qty, m: usual.m, guess: true, lost: true, why: usual.why }; // falou, mas essa comida não tem essa medida
}

// Separa as comidas: o pedaço mais comprido que existe no catálogo ganha ("bolacha de água e sal" é uma só)
function clobaNoteSplit(cx, text) {
  const parts = text.split("|").map((p) => p.trim()).filter(Boolean).flatMap((p) => {
    const bits = p.split(/ (?=(?:e(?! mei[oa])|com|mais) )/);
    const out = [];
    for (let i = 0; i < bits.length;) {
      let n = bits.length - i;
      for (; n > 1; n -= 1) { const it = clobaNoteItem(cx, bits.slice(i, i + n).join(" ").replace(/^(?:e|com|mais) /, "")); if (it && it.sure) break; }
      out.push(bits.slice(i, i + n).join(" ").replace(/^(?:e|com|mais) /, ""));
      i += n;
    }
    return out;
  });
  return parts.map((p) => p.trim().replace(/(?: (?:e|com|mais))+$/, "")).filter((p) => p && !/^(?:e|com|mais|depois|tambem|so|ai|la|pf|favor|valeu)$/.test(p));
}

// "gastei 50 no mercado": o formulário do Gastos já abre com o valor e o nome (o ?valor= e ?nome= que o Combustível usa)
function clobaSpendHref(raw, t, cx, href) {
  const found = clobaPeriods(t.replace(/\|/g, " , "), cx.today);
  const day = found.list[0] && found.list[0].from === found.list[0].to ? found.list[0].from : "";
  // o número com "reais" ou centavos ganha; "um gasto" não é R$ 1
  const nums = [...found.rest.matchAll(/ (\d+(?:,\d{1,2})?)( (?:reais|conto|contos|pila|pilas))?(?: e (\d{2}))?(?= )/g)];
  const money = nums.find((m) => m[2] || m[1].includes(",")) || nums.sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  const name = found.rest.match(/ (?:n[oa]|com|de) ((?!\d)[a-z][a-z0-9 ]{1,40}?)(?= (?:n[oa]|com|de \d|,|\d)| *$)/);
  const q = {};
  if (money) q.valor = Number(money[1].replace(",", ".")) + (money[3] ? Number(money[3]) / 100 : 0);
  if (name) q.nome = clobaSaidName(raw, name[1].trim()).replace(/^./, (c) => c.toUpperCase());
  if (day && day < cx.today) q.data = day;
  return `${href}${Object.keys(q).length ? `&${new URLSearchParams(q)}` : ""}`;
}

/* A frase inteira -> rascunho, "leva pra outra tela" ou null (não é pra anotar).
 * prev = rascunho aberto: "foram 2 scoops" conserta ele. */
function clobaNote(raw, cx, prev = null) {
  const asked = /\?\s*$/.test(String(raw || "").trim());
  let t = clobaNoteText(raw).replace(/( (?:dia|em|no dia|desde))? ([123])\/([2-4])(?= )/g, (all, pre, a, b) => (pre || Number(a) >= Number(b) ? all : ` ${String(Math.round((a / b) * 100) / 100).replace(".", ",")}`)); // "1/2 abacate" não é 1º de fevereiro
  const cmd = CLOBA_CMD_RE.test(t);
  const ate = CLOBA_ATE_RE.test(t);
  // "não comi nada", "pulei o almoço": não é comida. Quem marca o ✕ é o Ozemtoba
  const skip = new RegExp(` (?:nao|nem) (?:eu )?${CLOBA_ATE}(?= )| pulei (?:o |a )?(?:almoco|janta|jantar|cafe|lanche|ceia)(?= )`).test(t);
  if (skip) return asked || CLOBA_ASKING.test(t) ? null : { kind: "other", other: { e: "🍽️", c: "var(--c-laranja)", t: "Refeição pulada", app: "o Ozemtoba", say: "Não comeu, não tem o que anotar. Pra marcar que pulou, toca no <b>✕</b> da refeição lá no Ozemtoba.", href: "TobaDiet/TobaDiet-Index.html?tab=hoje" } };
  if (prev && !ate && !cmd && !asked) { const fixed = clobaNoteFix(cx, t, prev); if (fixed) return fixed; }
  const spent = !ate && !asked && !cmd && / (?:gastei|paguei|comprei)(?= ).* \d/.test(t) && !/ (?:mais|menos|\d+ (?:dias?|semanas?|mes(?:es)?|anos?))(?= )/.test(t); // "gastei 50 no mercado"
  t = t.replace(/ (?:antes|depois|no fim|durante) d[oe] (?:treino|treinar|academia|corrida|correr|trabalho|trampo|dormir)(?= )/g, " "); // "whey depois do treino" não é treino novo
  if (CLOBA_ASKING.test(t) || (asked && !cmd) || (!cmd && !ate && !spent)) return null;
  const diet = / (?:ozemtoba|ozentoba|ozempic|dieta|comida|refeicao)(?= )/.test(t);
  // "anota um gasto de 30 no mercado"
  if (!ate && !diet) {
    const other = CLOBA_NOTE_OTHER.find((o) => o.re.test(t));
    if (spent && clobaPeriods(t, cx.today).list.some((x) => x.from !== x.to)) return null; // "gastei 50 esse mês?"
    if (other) return { kind: "other", other: other.t === "Gasto novo" ? { ...other, href: clobaSpendHref(raw, t, cx, other.href) } : other };
  }
  // quando
  const found = clobaPeriods(t.replace(/\|/g, " , "), cx.today);
  if (found.list.some((x) => x.from !== x.to)) return null; // "essa semana", "mês passado": é pergunta
  const date = found.list[0] ? found.list[0].from : cx.today;
  if (date > cx.today) return null;
  t = ` ${found.rest.replace(/,(?!\d)/g, " | ").split(/\s+/).filter(Boolean).join(" ")} `;
  const clock = clobaNoteTime(t);
  t = clock.rest;
  if (!clock.time) { // "ontem à noite", "de manhã": a hora aproximada, se já passou
    const part = / (?:de|a|pela|ontem|ontem a|hoje de) (manha|tarde|noite|madrugada)(?= )/.exec(clobaNoteText(raw));
    const about = part ? { manha: "08:00", tarde: "16:00", noite: "20:00", madrugada: "02:00" }[part[1]] : "";
    if (about && (date < cx.today || about <= dietTimeNow(cx.now))) clock.time = about;
  }
  // qual refeição
  let meal = null;
  CLOBA_MEAL_WORDS.forEach((w) => { if (!meal && w.re.test(t)) { meal = w; t = t.replace(w.re, " "); } });
  if (!meal && / (?:almocei|acabei de almocar)(?= )/.test(t)) meal = CLOBA_MEAL_WORDS[1];
  if (!meal && / (?:jantei|acabei de jantar)(?= )/.test(t)) meal = CLOBA_MEAL_WORDS[2];
  const fromPlan = / (?:o que (?:tava|estava|tinha|tem|era)|(?:o )?d[oe]|n[oa]|conforme|certinho|igual(?: a?o)?) (?:(?:n?o|meu|d[oa]) )*plano(?= )| certinho(?= )/.test(t);
  t = t.replace(/ (?:o que (?:tava|estava|tinha|tem|era)|(?:o )?d[oe]|n[oa]|conforme|certinho|igual(?: a?o)?) (?:(?:n?o|meu|d[oa]) )*plano(?= )| certinho(?= )/, " ");
  // tira o "pedido" e o que só enfeita
  t = t.replace(new RegExp(` (?:que )?(?:eu )?${CLOBA_ATE}(?= )`, "g"), " | ")
    .replace(new RegExp(` (?:e )?(?:me )?(?:pode |da pra |consegue |vai )?${CLOBA_CMD}(?: (?:la|ai|isso|isto|esse|essa|pra mim|pra eu|por favor|pf|que|ele|ela))*(?= )`, "g"), " | ")
    .replace(/ (?:(?:la|ai) )?(?:n[oa]|pr[oa]|ao?|do|da) (?:meu |minha |toba )?(?:ozemtoba|ozentoba|ozempic|dieta|app|toba|comida|refeicao)(?= )/g, " | ")
    .replace(/ (?:ozemtoba|ozentoba)(?= )/g, " | ")
    .replace(/ (?:agora(?: pouco| mesmo| ha pouco)?|agorinha|ha pouco|por favor|cloba|mano|pai|painho|brother|entao|tambem|ainda|ja|ai|la|aqui|hein|blz|beleza|valeu|obrigado|em casa|no trampo|no trabalho|na rua|na firma)(?= )/g, " ")
    .replace(/ (?:de manha|de tarde|a tarde|de noite|a noite|de madrugada)(?= )/g, " ").replace(/ +/g, " ");
  if (/ (?:tomei|bebi) /.test(clobaNoteText(raw))) t = t.replace(/ (?:minha |a )?proteina(?= )/, " whey");
  const day = dietDay(cx.diet, date, { today: cx.today, kitchenDb: cx.kitchen });
  const slotOf = (key) => day.slots.find((s) => !s.entry && dietNormalizeText(s.slot.name).includes(key)) || day.slots.find((s) => dietNormalizeText(s.slot.name).includes(key)) || null;
  const row = meal ? slotOf(meal.key) : null;
  const now = dietTimeNow(cx.now);
  const draft = { kind: "food", date, time: clock.time || (meal && !(date === cx.today && ate && !cmd && meal.time > now) && (date < cx.today || Math.abs(Number(meal.time.slice(0, 2)) - Number(now.slice(0, 2))) > 2) ? (row ? row.slot.time : meal.time) : now), items: [], unknown: [], slotId: "", meal: meal ? meal.name : "", ok: false };

  const kcal = t.match(/ (?:de |com |deu |deram |uns |umas )*(\d+(?:,\d+)?) (?:kcal|calorias?|cal)(?= )/);
  if (kcal) {
    const name = t.replace(kcal[0], " ").replace(/\|/g, " ").replace(/ +/g, " ").trim().replace(/^(?:1|um|uma|de|e|mais) /, "");
    const p = name.match(/(?: e| com)? ?(\d+(?:,\d+)?) ?g? (?:de )?(?:proteinas?|prot)\b/);
    const n = (x) => Number(x.replace(",", "."));
    draft.count = { kcal: n(kcal[1]), p: p ? n(p[1]) : null, c: null, f: null, name: clobaSaidName(raw, (p ? name.replace(p[0], "") : name).trim().replace(/^(?:o|a|os|as) /, "")) || (meal ? meal.name.toLowerCase() : "comida") };
    return draft;
  }
  clobaNoteSplit(cx, t).forEach((part) => {
    const it = clobaNoteItem(cx, part);
    if (it) { draft.items.push(it); return; }
    const name = clobaReadAmount(part).name || part;
    if (name && !CLOBA_NOT_FOOD.test(name) && !/^\d+$/.test(name)) draft.unknown.push(clobaSaidName(raw, part));
  });
  if (!draft.items.length && !draft.unknown.length) {
    // "almocei", "jantei certinho", "comi o almoço do plano": a refeição do plano inteira
    const s = row || (fromPlan ? dietCurrentSlot(day, now) : null);
    if (!s || !s.slot.items.length || !(ate || cmd)) return null;
    return { ...draft, meal: s.slot.name, slotId: s.slot.id, ok: true, done: Boolean(s.entry), time: s.slot.time, items: s.slot.items.map(({ ref, qty, m, sal }) => ({ ref, qty, m, ...(sal ? { sal } : {}) })) };
  }
  // Não conheço nada disso: só anota o nome se ela mandou anotar, ou se disse que comeu
  if (!draft.items.length && !cmd && !/ (?:comi|almocei|jantei|lanchei|belisquei|devorei|acabei de (?:comer|almocar|jantar|lanchar))(?= )/.test(clobaNoteText(raw))) return null;
  if (!draft.items.length && !ate && !diet) return null;
  // pra onde vai
  if (row) {
    if (row.entry) draft.taken = row.slot.name;
    else draft.slotId = row.slot.id;
  } else {
    const same = clobaSameSlot(cx, day, draft, now);
    if (same) { draft.slotId = same.id; if (draft.items.every((i) => i.guess)) draft.items = same.items.map(({ ref, qty, m }) => ({ ref, qty, m, sure: true, like: [] })); }
  }
  return draft;
}
// O nome do jeito que ela escreveu, com acento
function clobaSaidName(raw, part) {
  const words = part.split(" ");
  const own = String(raw).split(/[\s,;.!]+/).filter(Boolean);
  const at = own.findIndex((w, i) => words.every((x, k) => { const o = clobaNorm(own[i + k] || ""); return o === x || String(CLOBA_NUMBERS[o] || "") === x; }));
  return (at >= 0 ? own.slice(at, at + words.length).join(" ") : part).slice(0, 80);
}
// O que ela comeu é exatamente uma refeição do plano que ainda tá aberta, e já é hora dela (3 h pra cada lado)
function clobaSameSlot(cx, day, draft, now) {
  if (draft.unknown.length || !draft.items.length) return null;
  const refs = (list) => list.map((i) => i.ref).sort().join("|");
  const min = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  const near = (s) => draft.date !== cx.today || Math.abs(min(s.slot.time) - min(draft.time || now)) <= 180;
  const hit = day.open.find((s) => s.slot.items.length && refs(s.slot.items) === refs(draft.items) && near(s));
  return hit ? hit.slot : null;
}
// "foram 2 scoops", "era 40 g": acerta a quantidade do rascunho aberto (só com uma comida)
function clobaNoteFix(cx, t, prev) {
  if (prev.kind !== "food" || prev.saved || prev.items.length !== 1 || prev.unknown.length) return null;
  const m = t.replace(/ (?:na verdade|nao|foram|foi|era|eram|so|e|mas|cloba)(?= )/g, " ").replace(/\|/g, " ").replace(/ +/g, " ").trim();
  if (!/^(?:\d|mei[oa] )/.test(m)) return null;
  const amount = clobaReadAmount(m);
  if (amount.name) return null;
  const food = dietFood(cx.diet, prev.items[0].ref, cx.kitchen);
  const fit = clobaFitAmount(cx, food, amount);
  return fit.guess ? null : { ...prev, ok: false, items: [{ ...prev.items[0], ...fit, guess: false }], fixed: true };
}

/* ---------- conferir e gravar ---------- */
const clobaDraftItems = (draft) => draft.items.map(({ ref, qty, m, sal }) => ({ ref, qty, m, ...(sal ? { sal } : {}) }));

// A anotação pronta, no formato do log do Ozemtoba (docs/diet.md)
function clobaDraftEntry(db, draft, kitchenDb, now = Date.now()) {
  const day = dietDay(db, draft.date, { today: toIsoDate(new Date(now)), kitchenDb });
  const row = draft.slotId ? day.slots.find((s) => s.slot.id === draft.slotId) : null;
  if (draft.slotId && (!row || row.entry)) return null; // anotaram no meio: nunca troca
  const base = { id: `l-${now}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`, date: draft.date, at: now, time: draft.time, slotId: row ? row.slot.id : "", ...(row ? {} : { off: true }) };
  const items = clobaDraftItems(draft);
  if (draft.count) {
    const partial = {};
    const x = Object.fromEntries(["kcal", "p", "c", "f"].map((k) => { if (draft.count[k] === null) partial[k] = true; return [k, draft.count[k] || 0]; }));
    return { ...base, name: row ? row.slot.name : draft.count.name.slice(0, 300), ...(row ? { status: "swap" } : {}), ...x, ...(Object.keys(partial).length ? { partial } : {}) };
  }
  const snap = dietSnapshot(db, items, kitchenDb);
  const names = [...snap.items.map((x) => `${x.n}, ${dietMeasureText(x.m, x.qty, dietFood(db, x.ref, kitchenDb))}`), ...draft.unknown];
  const name = row ? row.slot.name : names.join(" + ").slice(0, 300);
  // tem comida sem conta: a anotação inteira espera (⏳), com tudo escrito no nome
  if (draft.unknown.length) return { ...base, name: names.join(" + ").slice(0, 300), ...(row ? { status: "swap" } : {}), pending: true, kcal: null };
  if (!row) return { ...base, name, ...snap };
  const key = (list) => list.map((i) => `${i.ref}:${i.qty}:${i.m}`).sort().join("|");
  if (key(items) === key(row.slot.items)) return { ...base, name, status: "ok", ...snap };
  const near = row.totals.kcal && !snap.partial && Math.abs(snap.kcal - row.totals.kcal) <= row.totals.kcal * DIET_NEAR_SHARE; // a regra do dtMarkSwap
  return { ...base, name, status: "swap", ...(near ? { near: true } : {}), ...snap };
}

function clobaDietRead() {
  try {
    const db = JSON.parse(localStorage.getItem(CLOBA_DIET_KEY) || "null");
    return db && typeof db === "object" && !Array.isArray(db) && db.plan && typeof db.plan === "object" ? db : null;
  } catch (err) {
    return null;
  }
}
const clobaDietWrite = (db) => Boolean(tobaStoreDb(CLOBA_DIET_KEY, `${CLOBA_DIET_KEY}_AUTO_BACKUP`, JSON.stringify(db)));

// Grava. Devolve { id } ou { err: "banco"|"tomada"|"espaco" }
function clobaNoteSave(draft, kitchenDb, now = Date.now()) {
  const db = clobaDietRead();
  if (!db || (db.log !== undefined && !Array.isArray(db.log))) return { err: "banco" };
  const entry = clobaDraftEntry(db, draft, kitchenDb, now);
  if (!entry) return { err: "tomada" };
  db.log = [...(db.log || []), entry];
  dietFreezeInto(db, toIsoDate(new Date(now)));
  dietFreezeInto(db, draft.date);
  return clobaDietWrite(db) ? { id: entry.id, entry } : { err: "espaco" };
}
// Tira só o que foi anotado por aqui
function clobaNoteUndo(id) {
  const db = clobaDietRead();
  if (!db || !Array.isArray(db.log)) return false;
  const left = db.log.filter((l) => !l || l.id !== id);
  if (left.length === db.log.length) return true;
  db.log = left;
  return clobaDietWrite(db);
}
// Já tem a mesma comida anotada há pouco? (apertou duas vezes, ou já tinha marcado no app)
function clobaNoteTwin(db, draft) {
  const min = (x) => Number(String(x).slice(0, 2)) * 60 + Number(String(x).slice(3, 5));
  const refs = draft.items.map((i) => i.ref);
  return dietLogOn(db, draft.date).find((l) => l.time && Math.abs(min(l.time) - min(draft.time)) <= 60 && clobaList(l, "items").some((i) => refs.includes(i.ref))) || null;
}
