/* =====================================================================
 * 🔮 Pergunte ao Cloba (v3.36) · entender a pergunta
 * Texto livre -> { period, vs, mode, metrics, ... }. Só regra, sem tela e sem gravar.
 * Ordem: tira o período ("últimos 7 dias"), acha os assuntos pela frase mais comprida,
 * conserta letra trocada ("dromi") e descobre o que a pessoa quer (média, recorde, x...).
 * ===================================================================== */
const CLOBA_MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const CLOBA_MONTH_SHOW = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const CLOBA_WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const CLOBA_WEEKDAY_SHOW = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const CLOBA_NUMBERS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, noventa: 90 };
// Palavrinha que não muda o assunto. "com", "x" e "vs" ficam: elas cruzam coisas.
const CLOBA_STOP = new Set(("a o as os um uma uns umas de do da dos das em no na nos nas ao aos pra para pro por pelo pela e ou que qual quais quanto quanta quantos quantas quando onde quem eu tu voce vc me te se meu minha meus minhas teu tua "
  + "to tou ta tao esta estou estao foi foram era sou tem tenho tinha ter ja ai la aqui so mais menos muito muita mesmo isso esse essa este esta nesse nessa neste nesta ser cloba toba ei opa ae favor pf mostra mostrar me diz diga fala conta ve veja saber quero queria ver "
  + "costumo normalmente geralmente tipo dia dias semana mes ano hoje ate agora desde entre geral lindao mano pai painho brother").split(" "));

const clobaMonthKey = (iso, add = 0) => racingAddMonths(iso.slice(0, 7), add);
const clobaMonthEnd = (key) => tobaAddDays(`${racingAddMonths(key, 1)}-01`, -1);
const clobaMonday = (iso) => kitchenWeekMonday(iso);
const clobaDm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/* ---------- período ---------- */
function clobaMakePeriod(kind, today, arg = 0) {
  const p = (from, to, label, extra = {}) => ({ kind, from, to: to > today ? today : to, full: to, label, ...extra });
  if (kind === "last") return p(tobaAddDays(today, 1 - arg), today, arg === 1 ? "hoje" : `últimos ${arg} dias`, { n: arg });
  if (kind === "day") {
    const ago = watchMetricDayNum(today) - watchMetricDayNum(arg);
    return p(arg, arg, ago === 0 ? "hoje" : ago === 1 ? "ontem" : ago === 2 ? "anteontem" : `${CLOBA_WEEKDAY_SHOW[new Date(`${arg}T12:00:00`).getDay()]}, ${clobaDm(arg)}`);
  }
  if (kind === "week") { const m = tobaAddDays(clobaMonday(today), arg * 7); return p(m, tobaAddDays(m, 6), arg === 0 ? "essa semana" : arg === -1 ? "semana passada" : `semana de ${clobaDm(m)}`, { at: arg }); }
  if (kind === "month") {
    const cur = today.slice(0, 7);
    const name = CLOBA_MONTH_SHOW[Number(arg.slice(5)) - 1];
    return p(`${arg}-01`, clobaMonthEnd(arg), arg === cur ? "esse mês" : arg === racingAddMonths(cur, -1) ? "mês passado" : `${name}${arg.slice(0, 4) === cur.slice(0, 4) ? "" : ` de ${arg.slice(0, 4)}`}`, { month: arg });
  }
  if (kind === "year") return p(`${arg}-01-01`, `${arg}-12-31`, String(arg) === today.slice(0, 4) ? "esse ano" : `${arg}`, { year: arg });
  if (kind === "all") return p("2000-01-01", today, "desde o começo");
  return p(arg[0], arg[1], arg[2] || `${clobaDm(arg[0])} a ${clobaDm(arg[1])}`);
}

// O período de antes, do mesmo tamanho (mês pela metade compara com a mesma metade)
function clobaBefore(p, today) {
  const n = clobaDays(p.from, p.to);
  if (p.kind === "week") { const from = tobaAddDays(p.from, -7); return { kind: "range", from, to: tobaAddDays(from, n - 1), label: p.at === 0 ? "semana passada" : "a semana antes", same: p.to < p.full }; }
  if (p.kind === "month") {
    const key = racingAddMonths(p.month, -1);
    const end = clobaMonthEnd(key);
    const to = p.to < p.full ? `${key}-${p.to.slice(8)}` : end;
    return { kind: "range", from: `${key}-01`, to: to > end ? end : to, label: CLOBA_MONTH_SHOW[Number(key.slice(5)) - 1], same: p.to < p.full, month: to >= end ? key : "" };
  }
  if (p.kind === "year") { const y = p.year - 1; return { kind: "range", from: `${y}-01-01`, to: p.to < p.full ? `${y}${p.to.slice(4)}` : `${y}-12-31`, label: String(y), same: p.to < p.full }; }
  if (p.kind === "all") return null;
  return { kind: "range", from: tobaAddDays(p.from, -n), to: tobaAddDays(p.from, -1), label: n === 1 ? (p.from === today ? "ontem" : "o dia antes") : `os ${n} dias antes` };
}

/* Acha os períodos do texto (já sem acento). Devolve { list: [períodos na ordem], rest } */
function clobaPeriods(text, today) {
  // "esse mês ou no passado" = mês passado
  let rest = ` ${text} `.replace(/ (semana|mes|ano)( (?:atual )?(?:ou|com|que|do que|contra|e) (?:n?[oa]|d[oa]) )(passad[oa])(?= )/, " $1$2$1 $3");
  const list = [];
  const take = (re, make) => {
    rest = rest.replace(re, (...m) => {
      const hit = make(m);
      if (!hit) return m[0];
      list.push({ at: m[m.length - 2], p: hit });
      return " ".repeat(Math.max(1, m[0].length)); // mesmo tamanho: a ordem dos períodos não se perde
    });
  };
  const make = (kind, arg) => clobaMakePeriod(kind, today, arg);
  const cur = today.slice(0, 7);
  const isoOf = (d, m, y) => {
    const mm = String(m).padStart(2, "0"), dd = String(d).padStart(2, "0");
    let year = y ? Number(String(y).length === 2 ? `20${y}` : y) : Number(today.slice(0, 4));
    if (!y && `${year}-${mm}-${dd}` > today) year -= 1;
    const iso = `${year}-${mm}-${dd}`;
    return Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && dd <= clobaMonthEnd(`${year}-${mm}`).slice(8) ? iso : "";
  };
  const D = "(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?";
  const monthRe = CLOBA_MONTHS.join("|");
  const monthOf = (name, y) => { const mm = String(CLOBA_MONTHS.indexOf(name) + 1).padStart(2, "0"); const year = y ? Number(y) : `${today.slice(0, 4)}-${mm}` > cur ? Number(today.slice(0, 4)) - 1 : Number(today.slice(0, 4)); return `${year}-${mm}`; };
  take(new RegExp(` (?:de |do dia |entre )?${D} (?:a|ate|e|ao) (?:o dia )?${D}(?= )`, "g"), (m) => { const a = isoOf(m[1], m[2], m[3]), b = isoOf(m[4], m[5], m[6]); return a && b ? make("range", a <= b ? [a, b] : [b, a]) : null; });
  take(new RegExp(` desde (?:o dia |dia )?${D}(?= )`, "g"), (m) => { const a = isoOf(m[1], m[2], m[3]); return a ? make("range", [a, today, `desde ${clobaDm(a)}`]) : null; });
  take(new RegExp(` desde (?:o mes de |mes de )?(${monthRe})(?: (?:de )?(20\\d\\d))?(?= )`, "g"), (m) => { const k = monthOf(m[1], m[2]); return make("range", [`${k}-01`, today, `desde ${CLOBA_MONTH_SHOW[Number(k.slice(5)) - 1]}`]); });
  take(new RegExp(` (?:no dia |dia |em )?${D}(?= )`, "g"), (m) => { const a = isoOf(m[1], m[2], m[3]); return a && a <= today ? make("day", a) : null; });
  take(new RegExp(` (?:no )?dia (\\d{1,2}) de (${monthRe})(?: de (20\\d\\d))?(?= )`, "g"), (m) => { const a = isoOf(m[1], CLOBA_MONTHS.indexOf(m[2]) + 1, m[3]); return a && a <= today ? make("day", a) : null; });
  take(/ (?:no )?dia (\d{1,2})(?= )/g, (m) => { let a = `${cur}-${m[1].padStart(2, "0")}`; if (a > today) a = `${racingAddMonths(cur, -1)}-${m[1].padStart(2, "0")}`; return Number(m[1]) >= 1 && a.slice(8) <= clobaMonthEnd(a.slice(0, 7)).slice(8) ? make("day", a) : null; });
  take(new RegExp(` (?:no mes de |em |de |do mes de |mes de |do )?(${monthRe})(?: (?:de )?(20\\d\\d))?(?= )`, "g"), (m) => make("month", monthOf(m[1], m[2])));
  // "há 2 dias" é aquele dia, não os últimos 2
  take(/ (?:ha|faz) (\d{1,3}) dias?(?: atras)?(?= )| (\d{1,3}) dias? atras(?= )/g, (m) => { const n = Number(m[1] || m[2]); return n ? make("day", tobaAddDays(today, -n)) : null; });
  take(/ (?:n?os |n?as |d?os |d?as |em |por |faz )?(?:ultim[oa]s? |passad[oa]s )?(\d{1,4}) (dia|semana|mes|mese|ano)s?(?: atras| passad[oa]s| pra ca)?(?= )/g, (m) => {
    const n = Number(m[1]) * { dia: 1, semana: 7, mes: 30, mese: 30, ano: 365 }[m[2]];
    return n >= 1 && n <= 4000 ? { ...make("last", n), label: m[2] === "dia" ? (n === 1 ? "hoje" : `últimos ${n} dias`) : `${m[2] === "semana" || m[1] === "1" ? (m[2] === "semana" ? "últimas" : "último") : "últimos"} ${m[1]} ${{ semana: m[1] === "1" ? "semana" : "semanas", mes: "mês", mese: "meses", ano: m[1] === "1" ? "ano" : "anos" }[m[2]]}` } : null;
  });
  take(/ (?:n[oa] |d[oa] |[oa] )?(?:quinzena|quinze dias)(?= )/g, () => make("last", 15));
  take(/ (?:que |n[oa] |d[oa] |[oa] )?(semana|mes|ano) (?:passad[oa]|anterior|retrasad[oa])(?= )/g, (m) => { const back = /retrasad/.test(m[0]) ? -2 : -1; return m[1] === "semana" ? make("week", back) : m[1] === "mes" ? make("month", racingAddMonths(cur, back)) : make("year", Number(today.slice(0, 4)) + back); });
  take(/ (?:n[oa] |d[oa] |[oa] )?ultim[oa] (semana|mes|ano)(?= )/g, (m) => ({ ...make("last", { semana: 7, mes: 30, ano: 365 }[m[1]]) }));
  take(/ (?:n[oa] |d[oa] |[oa] |ness[ea] |nest[ea] |dess[ea] |dest[ea] |ess[ea] |est[ea] )(semana|mes|ano)(?: atual| todo| toda| inteir[oa])?(?= )/g, (m) => (/^ (?:d?[oa]) /.test(m[0]) && /semana/.test(m[0]) && / dia (?:$)/.test(rest.slice(0, m[m.length - 2]) + " ") ? null : m[1] === "semana" ? make("week", 0) : m[1] === "mes" ? make("month", cur) : make("year", Number(today.slice(0, 4)))));
  take(/ (?:n[oa] |[oa] |ness[ea] |ess[ea] |d[oa] )?(?:ultimo )?(?:fim de semana|final de semana|fds|findi)(?: passado)?(?= )/g, () => { const dow = new Date(`${today}T12:00:00`).getDay(); const sat = tobaAddDays(today, dow === 6 ? 0 : -(dow + 1)); return make("range", [sat, tobaAddDays(sat, 1), "no fim de semana"]); });
  take(/ (?:de |antes de )anteontem(?= )| anteontem(?= )| antes de ontem(?= )/g, () => make("day", tobaAddDays(today, -2)));
  take(/ (?:de |a noite de )?ontem(?: a noite)?(?= )/g, () => make("day", tobaAddDays(today, -1)));
  take(/ (?:n?ess[ea]|n?est[ea]|a|d?a) (?:noite|madrugada)(?: passada)?(?= )| noite passada(?= )| ultima noite(?= )/g, () => make("day", today));
  take(/ (?:de |ate )?(?:hoje|agora ha pouco)(?: em dia)?(?= )/g, (m) => (/ ate hoje/.test(m[0]) ? make("all") : make("day", today)));
  take(/ (?:de |em )?(?:toda (?:a )?(?:minha )?(?:vida|historia)|a vida (?:toda|inteira)|na vida(?: toda| inteira)?|todos os tempos|no total|ao todo|(?:desde )?(?:sempre|o comeco|o inicio)|historico|de todos)(?= )/g, () => make("all"));
  take(/ (?:em |de )(20[2-9]\d)(?= )/g, (m) => make("year", Number(m[1])));
  take(/ (?:n[ao] |d[ae] |ess[ea] |ultim[ao] )(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?: feira)?(?: passad[ao])?(?= )/g, (m) => { const back = (new Date(`${today}T12:00:00`).getDay() - CLOBA_WEEKDAYS.indexOf(m[1]) + 7) % 7; return make("day", tobaAddDays(today, -(back || (/passad|ultim/.test(m[0]) ? 7 : 0)))); });
  // solto: "comi sushi sábado", "passos de segunda com sábado" (o de hoje ou o último que passou)
  take(/ (domingo|sabado|(?:segunda|terca|quarta|quinta|sexta)(?: feira| *$))(?: passad[ao])?(?= |$)/g, (m) => make("day", tobaAddDays(today, -((new Date(`${today}T12:00:00`).getDay() - CLOBA_WEEKDAYS.indexOf(m[1].trim().split(" ")[0]) + 7) % 7))));
  list.sort((a, b) => a.at - b.at);
  return { list: list.map((x) => x.p), rest: rest.replace(/\s+/g, " ").trim() };
}

/* ---------- letra trocada ---------- */
function clobaNear(a, b) {
  // 1 letra a mais, a menos, trocada ou vizinha invertida
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const A = a.slice(i), B = b.slice(i);
  return A.slice(1) === B.slice(1) || A.slice(1) === B || A === B.slice(1) || (A.length > 1 && A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2));
}
const CLOBA_KNOWN = ["quanto", "quantos", "quantas", "quando", "dormindo", "dormir", "dormi", "durmo", "ultimos", "ultimas", "ultimo", "ultima", "semana", "semanas", "ontem", "passada", "passado", "calorias", "caloria", "queimei", "exercicio", "exercicios", "emagrecendo", "emagreci",
  "engordando", "engordei", "relacao", "compara", "comparar", "comparado", "recorde", "melhor", "maior", "menor", "media", "eficiencia", "eficiente", "influencia", "proteina", "investimentos", "investido", "compromisso", "atrasadas", "conquistas", "desbloqueei", "tarefas", "receitas", "plantas",
  // certas do jeito que tão: sem isso "compra" virava "compara" e "posso" virava "passo"
  "posso", "compra", "comprar", "compras", "falta", "faltam", "faltando", "fazer", "preciso", "tenho", "jantar", "almocar", "planta", "lugar", "nivel", "parcela", "parcelas", "fixas", "fechar", "fecha", "sobrou", "sobrar", "sobrando", "devo", "deveria", "amanha", "proximo", "proximos", "proxima", "proximas", "compromissos",
  "sobra", "estourar", "estourei", "estourou", "chego", "chegar", "pesava", "peito", "costas", "ombro", "braco", "perna", "pernas", "obrigado", "evento", "eventos", "resumo", "cofre", "sentido", "melhores", "maiores", "menores", "pouco", "tanto", "tarde", "tardes", "manha", "noites", "minutos", "horas", "costumo", "sempre", "nunca", "depois", "antes", "durante", "quase", "junto", "perto", "longe", "conta", "conquista", "trofeu", "trofeus", "xadrez", "capital"];
let clobaVocabCache = null;
function clobaVocab() {
  if (clobaVocabCache) return clobaVocabCache;
  const words = new Set([...CLOBA_KNOWN, ...CLOBA_MONTHS, ...CLOBA_WEEKDAYS]);
  [...CLOBA_METRICS, ...CLOBA_CATS].forEach((m) => m.words.forEach((w) => w.replace("~", "").split(" ").forEach((x) => { if (!x.endsWith("*")) words.add(x); })));
  const stems = [...new Set(CLOBA_METRICS.flatMap((m) => m.words.flatMap((w) => w.replace("~", "").split(" ").filter((x) => x.endsWith("*")).map((x) => x.slice(0, -1)))))].filter((s) => s.length >= 4);
  clobaVocabCache = { words, stems, long: [...words].filter((w) => w.length >= 5) };
  return clobaVocabCache;
}
function clobaFixTypos(text, own = null) {
  const v = clobaVocab();
  return text.split(" ").map((w) => {
    if (w.length < 5 || !/^[a-z]+$/.test(w) || v.words.has(w) || CLOBA_STOP.has(w) || v.stems.some((s) => w.startsWith(s)) || (own && own(w))) return w;
    return v.long.find((k) => k[0] === w[0] && clobaNear(w, k)) || v.long.find((k) => clobaNear(w, k)) || w;
  }).join(" ");
}

/* ---------- assuntos ---------- */
const clobaBare = (text) => text.split(" ").filter((w) => w && !CLOBA_STOP.has(w)).join(" ");
function clobaPhraseRe(phrase) {
  return new RegExp(` ${phrase.split(" ").map((w) => (w.endsWith("*") ? `${w.slice(0, -1).replace(/[/]/g, "\\/")}[a-z]*` : w.replace(/[/]/g, "\\/"))).join(" ")}(?= )`);
}
let clobaPhraseCache = null;
function clobaPhrases() {
  if (!clobaPhraseCache) {
    clobaPhraseCache = CLOBA_METRICS.flatMap((m) => [...m.words, clobaClean(m.name)].map((w) => ({ m, weak: w[0] === "~", w: clobaBare(w.replace("~", "")) }))).filter((x) => x.w).map((x) => ({ ...x, re: clobaPhraseRe(x.w) }))
      .sort((a, b) => b.w.split(" ").length - a.w.split(" ").length || b.w.length - a.w.length);
  }
  return clobaPhraseCache;
}

// Devolve os assuntos na ordem em que aparecem: [{ m, at, weak }], e o que sobrou sem dono
function clobaTopics(text) {
  let left = ` ${clobaBare(text)} `;
  const hits = [];
  clobaPhrases().forEach(({ m, re, weak }) => {
    const x = re.exec(left);
    if (!x) return;
    hits.push({ m, at: x.index, weak });
    left = left.slice(0, x.index) + ` ${"#".repeat(x[0].length - 1)}` + left.slice(x.index + x[0].length);
  });
  const strong = hits.filter((h) => !h.weak);
  const seen = new Set();
  const list = (strong.length ? strong : hits).sort((a, b) => a.at - b.at).filter((h) => !seen.has(h.m.id) && seen.add(h.m.id));
  return { list, left: left.replace(/#+/g, " ").replace(/\s+/g, " ").trim() };
}

/* ---------- o que a pessoa quer ---------- */
const CLOBA_CROSS = /\b(relacao|tem a ver|correlacao|cruza|cruzar|cruzamento|combina|influencia|influenciam|afeta|afetam|atrapalha|atrapalham|ajuda|ajudam|interfere|mexe|depende|por causa|vs|versus|contra)\b| x /;
const CLOBA_CAUSE = /\b(influencia|influenciam|afeta|afetam|atrapalha|atrapalham|ajuda|ajudam|interfere|mexe)\b/;
const CLOBA_COMPARE = /\b(compar\w*|vs|versus|em relacao|do que|melhor que|pior que|mais que|menos que|diferenca|evolu\w*|mudou|melhorando|piorando|melhorou|piorou|aumentou|diminuiu|aumentando|diminuindo|subindo|caindo|subiu|caiu|tendencia)\b/;
function clobaMode(t) {
  if (/\b(dia da semana|dias da semana|qual dia da semana)\b/.test(t)) return "weekday";
  const day = /\b(?:qual|que) dia (?:eu )?(\w+) (mais|menos)\b/.exec(t.replace(/\b(mais|menos) (\w+[oei])\b/, "$2 $1")); // "gasto mais" = costume; "gastei mais" = recorde
  if (day) return /o$/.test(day[1]) ? "weekday" : day[2] === "mais" ? "best" : "worst";
  if (/\b(bati a meta|bati minha meta|bater a meta|na meta|meta)\b/.test(t)) return "goal";
  if (/\b(ultima vez|quando foi|faz quanto tempo|quanto tempo faz|ha quanto tempo|quando eu|ultim[oa])\b|^quando \w+[ei]i\b/.test(t)) return "when";
  if (/\b(recorde|recordes|maximo|maior|melhor|que dia (?:eu )?mais|dia (?:em )?que (?:eu )?mais|dia que mais|dia mais)\b/.test(t) && !/\b(melhor|maior) que\b/.test(t)) return "best";
  if (/\b(pior|minimo|menor|dia (?:em )?que (?:eu )?menos|que dia (?:eu )?menos|dia que menos|dia menos)\b/.test(t) && !/\b(pior|menor) que\b/.test(t)) return "worst";
  if (CLOBA_COMPARE.test(t)) return "compare";
  if (/\b(media|por dia|por noite|costumo|normalmente|geralmente)\b/.test(t)) return "avg";
  return "";
}

function clobaClean(text) {
  return clobaNorm(text).replace(/(\d)\s*x\s*(\d)/g, "$1x$2").replace(/km\s*\/\s*l\b/g, "kml").replace(/×/g, " x ").replace(/[^a-z0-9/ ]+/g, " ").replace(/(^|\s)\/|\/(\s|$)/g, " ")
    .split(/\s+/).filter(Boolean).map((w) => (CLOBA_NUMBERS[w] && !/^uma?$/.test(w) ? String(CLOBA_NUMBERS[w]) : w)).join(" ");
}

/* A pergunta inteira. prev = o entendimento da pergunta anterior ("e no mês passado?") */
function clobaUnderstand(raw, cx, prev = null) {
  const plain = clobaClean(raw);
  const own = (w) => clobaOwnWords(cx).has(w);
  const text = clobaFixTypos(plain, own);
  const { list: periods, rest: said } = clobaPeriods(text, cx.today);
  const rest = said.replace(/\bcom (?=(?:mais |maior |melhor |menos |menor )?eficien)/g, ""); // "dirigir com mais eficiência" é um assunto só
  const q = { raw: String(raw || "").trim(), text, rest, period: periods[0] || null, period2: periods[1] || null, mode: /\b(mais|menos|melhor|pior|maior|menor) (?:do )?que\b/.test(text) && periods.length ? "compare" : clobaMode(rest), metrics: [], cross: false, scan: false, lag: false };
  const topics = clobaTopics(rest.replace(/\bquantas horas\b(?! (?:sao|eu (?:fui|vou)|(?:fui|vou)))/g, "tempo").replace(/\b(tempo|horas|minutos|eu) (?:eu )?passo\b/g, "$1")); // "quantas horas dormi" não é a hora de dormir; "tempo que passo no carro" não é passo
  let metrics = topics.list.map((h) => h.m);
  q.weak = topics.list.length > 0 && topics.list.every((h) => h.weak);

  // grana com sobrenome: "gastei com uber", "quanto foi no ifood"
  if (metrics.some((m) => m.money)) {
    const name = clobaMoneyName(rest, cx);
    const others = metrics.filter((m) => !m.money && !name.eats.includes(m.id));
    metrics = [name.metric || clobaMetric("gasto"), ...others];
    q.missing = name.missing;
    // a ordem da pergunta importa no "x"
    if (topics.list[0] && !topics.list[0].m.money && others[0] && topics.list[0].m.id === others[0].id) metrics = [...others, metrics[0]];
  } else {
    const dyn = clobaOwnTopic(rest, topics, cx);
    if (dyn) metrics = dyn.add ? [...metrics, dyn.metric] : [dyn.metric];
    q.missing = dyn ? "" : clobaLostName(rest, topics);
  }

  // posto sem abastecimento anotado: vale o que tá no Gastos
  if (!clobaList(cx.racing, "fuelings").length) metrics = metrics.map((m) => (m.id === "posto" ? clobaCatMetric(CLOBA_CATS.find((c) => c.ids.join() === "combustivel")) : m));

  // o mais específico manda: "km de carro" não é "carro x km"
  const marked = CLOBA_CROSS.test(` ${rest} `);
  if (!marked && metrics.some((m) => m.id === "posto")) metrics = metrics.filter((m) => m.id !== "gasto"); // "quanto paguei no último tanque"
  if (metrics.length > 1 && !marked) {
    const groups = new Set();
    metrics = metrics.filter((m) => { const g = m.group || m.id; if (groups.has(g)) return false; groups.add(g); return true; });
  }
  q.metrics = metrics.slice(0, 2);
  q.cross = q.metrics.length === 2;
  q.scan = q.metrics.length === 1 && (CLOBA_CAUSE.test(rest) || /\b(o que|que coisa|quem) (?:mais )?(?:mexe|muda|combina)|por que|porque|relacao\b/.test(rest)) && !/\bquanto\b/.test(rest);
  // "gasto mais quando durmo pouco?": quem vem depois do "quando" é a causa
  if (q.cross && !/^quando\b/.test(rest) && clobaTopics(rest.split(/ quando /)[1] || "").list.some((h) => h.m.id === q.metrics[1].id)) q.metrics.reverse();
  // "o treino atrapalha meu sono?" = o treino de ontem com a noite que veio depois
  q.lag = q.cross && CLOBA_CAUSE.test(rest) && Boolean(q.metrics[1].night) && !q.metrics[0].night;
  if (!q.metrics.length && prev && prev.metrics.length && (q.period || q.mode) && clobaBare(topics.left.replace(/\b(com|x|vs|compar\w*|melhor|pior|maior|menor|recorde|media|meta|passad\w*|noite|ultim\w*|tempo|vez|vezes|total)\b/g, "")).length < 3) {
    Object.assign(q, { metrics: prev.metrics, cross: prev.cross, lag: prev.lag, follow: true, mode: q.mode || prev.mode, period: q.period || prev.period });
  }
  // "mais que mês passado?" = esse mês contra o passado
  if (q.mode === "compare" && periods.length === 1 && /passad|anterior/.test(text) && ["week", "month", "year"].includes(q.period.kind)) q.period = clobaMakePeriod(q.period.kind, cx.today, { week: 0, month: cx.today.slice(0, 7), year: Number(cx.today.slice(0, 4)) }[q.period.kind]);
  if (periods.length > 1 && !q.cross) q.mode = q.mode || "compare";
  // "dormi mais de 8 horas quantas vezes?" e "qual mês eu mais gastei?"
  const over = /\b(mais|menos|acima|abaixo|passei) de (\d+)(?:h(\d\d)?\b)?(?: (mil|horas?|h|min|minutos)\b)?(?! (?:dias?|semanas?|mes|meses|anos?)\b)/.exec(text);
  if (over && q.metrics.length === 1 && !q.metrics[0].clock) {
    const n = Number(over[2]) * (over[4] === "mil" ? 1000 : 1);
    const time = q.metrics[0].fmt === clobaTime && !/^min/.test(over[4] || "");
    Object.assign(q, { mode: "over", over: { less: /menos|abaixo/.test(over[1]), v: time ? n * 60 + Number(over[3] || 0) : n } });
  }
  q.byMonth = /\b(?:qual|que) (?:foi )?(?:o )?(?:meu )?mes\b(?! passad)|\bmes (?:em )?que\b|\b(?:melhor|pior) mes\b/.test(text) && q.metrics.length === 1;
  if (q.byMonth && q.mode !== "worst") q.mode = /\bmenos\b/.test(rest) ? "worst" : "best";
  if (periods.length > 1 && marked && !q.cross) q.mode = "compare";
  // "quantos lugares já visitei": desde sempre. Grana, comida e passo seguem no período de costume
  if (!q.period && !q.mode && /\bja\b/.test(text) && q.metrics.length === 1 && ["roles", "receitas", "viagens", "treinos", "saitama"].includes(q.metrics[0].id)) q.period = clobaMakePeriod("all", cx.today);
  return q;
}

/* ---------- nomes que só essa pessoa tem ---------- */
function clobaOwnWords(cx) {
  return clobaMemo(cx, "own", () => {
    const out = new Set();
    const add = (t) => clobaNorm(t).split(/[^a-z0-9]+/).forEach((w) => { if (w.length >= 3) out.add(w); });
    clobaList(cx.bank, "transactions").forEach((t) => add(t.description));
    clobaList(cx.diet, "log").forEach((l) => { add(l.name); (Array.isArray(l.items) ? l.items : []).forEach((i) => add(i && i.n)); });
    Object.values((cx.health.screen && cx.health.screen.apps) || {}).forEach((a) => add(a && a.n));
    clobaList(cx.routine, "tasks").forEach((t) => add(t.name));
    return out;
  });
}
const CLOBA_MONEY_NOISE = /^(com|gast\w*|gasto|gastos|dinheiro|grana|paguei|pago|torrei|comprei|compras?|reais|real|tudo|coisa|coisas|x|vs|cada|recorde|maior|menor|melhor|pior|que|compar\w*|despesas?|relacao|influencia|semana|quase|demais|dia|dias|sobrou|cartao|tempo|vez|vezes|total|media|meta|subindo|caindo|aumentou|diminuiu|\d+)$/;
function clobaMoneyName(rest, cx) {
  // só o que vem depois da palavra de grana: "quando durmo mal eu gasto mais com uber". Depois do "x" já é o outro assunto
  const cut = (rest.split(/ (?:x|vs|versus) /).find((part) => clobaTopics(part).list.some((h) => h.m.money)) || rest).replace(/^.*?\b(gast\w+|paguei|torrei|comprei|despesas?|dinheiro|grana)\b/, "");
  const words = (cut || "").split(" ").filter((w) => w && !CLOBA_STOP.has(w) && !CLOBA_MONEY_NOISE.test(w));
  const crossed = CLOBA_CROSS.test(` ${rest} `);
  const phrase = words.join(" ");
  if (!phrase) return { metric: null, eats: [], missing: "" };
  const eatsOf = (w) => clobaTopics(w).list.map((h) => h.m.id);
  const many = CLOBA_CATS.filter((c) => c.ids.length === 1 && words.some((w) => c.words.includes(w)));
  if (many.length > 1 && !CLOBA_CATS.some((c) => c.words.includes(phrase))) return { metric: clobaCatMetric({ ids: many.flatMap((c) => c.ids), emoji: many[0].emoji, name: many.map((c) => c.name).join(" e ") }), eats: eatsOf(phrase), missing: "" };
  const cat = CLOBA_CATS.find((c) => c.words.includes(phrase)) || CLOBA_CATS.find((c) => words.some((w) => c.words.includes(w)));
  if (cat) return { metric: clobaCatMetric(cat), eats: crossed ? [] : eatsOf(phrase), missing: "" };
  const shop = clobaShopMetric(cx, phrase) || (words[0].length >= 3 ? clobaShopMetric(cx, words[0]) : null);
  if (shop) return { metric: shop, eats: crossed ? [] : eatsOf(phrase), missing: "" };
  return { metric: null, eats: [], missing: eatsOf(phrase).length ? "" : phrase };
}
// comida, app do celular e tarefa pelo nome
function clobaOwnTopic(rest, topics, cx) {
  const noise = /^(com|x|vs|versus|comi|bebi|tomei|usei|uso|usar|fiquei|fico|fiz|faco|app|relacao|influencia\w*|afeta|atrapalha|ajuda|compar\w*|melhor|pior|maior|menor|recorde|ultima|mexe|\d+|semana|caloria|passad\w*|tempo|vez|vezes|total|media|meta|hora|horas)$/;
  const words = topics.left.split(" ").filter((w) => w.length >= 3 && !noise.test(w));
  const ate = /\b(comi|bebi|tomei|como|comer|beber)\b/.test(rest);
  if (!words.length) return null;
  const only = topics.list.map((h) => h.m);
  const soft = only.length === 0 || topics.list.every((h) => h.weak) || (ate && only.length === 1 && only[0].id === "kcal" && !/\bcaloria|\bkcal/.test(rest)) || (only.length === 1 && only[0].id === "tela") || (only.length === 1 && only[0].id === "tarefas");
  const crossed = CLOBA_CROSS.test(` ${rest} `);
  if (!soft && !(crossed && only.length === 1)) return null;
  const tries = [words.join(" "), ...words];
  const makers = ate ? [clobaEatMetric] : only[0] && only[0].id === "tarefas" ? [clobaTaskMetric] : [clobaAppMetric, clobaEatMetric, clobaTaskMetric];
  for (const text of tries) for (const make of makers) { const metric = make(cx, text); if (metric) return { metric, add: crossed && only.length === 1 && !soft }; }
  return null;
}
// "quantas vezes comi pizza" sem pizza anotada: melhor dizer que não achou do que responder outra coisa
function clobaLostName(rest, topics) {
  const m = /\b(?:vezes|vez) (?:que |eu )*(?:comi|bebi|tomei) (.+)$/.exec(rest) || /\bcomi (?:uma? |o |a )?([a-z]{4,})$/.exec(rest);
  if (!m || topics.list.length !== 1 || topics.list[0].m.id !== "kcal") return "";
  const name = clobaBare(m[1]);
  return /^(caloria\w*|kcal|demais|fora|tudo|bem|mal|melhor|menos)/.test(name) ? "" : name;
}
