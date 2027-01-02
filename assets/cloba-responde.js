/* =====================================================================
 * 🔮 Pergunte ao Cloba (v3.36) · fazer a conta e montar a resposta
 * clobaAnswer(texto, cx, prev) -> { emoji, color, title, say, hero, delta, tiles, chart, list, notes, quip, more, href, app, q }
 * Só leitura e sem tela (o desenho é do cloba.js). Texto com **negrito**; o que veio da pessoa sai cru daqui e é
 * escapado na tela. Regra de ouro: faltou dado, fala que faltou. Nunca chutar.
 * ===================================================================== */
const CLOBA_PAIR_MIN = 10;   // dias dos dois lados pra falar de relação
const CLOBA_PAIR_MIN_SPAN = 5; // tanques
const CLOBA_SIGNAL = 2;      // |r| x raiz(n - 1): daqui pra cima não é só sorte (~95%)
const CLOBA_SCAN_SIGNAL = 3; // olhando muitos assuntos de uma vez a régua sobe, senão sempre "acha" algo

const clobaPick = (list, seed) => list[[...String(seed)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
const clobaAvg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const clobaCap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const clobaShortDay = (iso) => `${CLOBA_WEEKDAY_SHOW[new Date(`${iso}T12:00:00`).getDay()].slice(0, 3)} ${clobaDm(iso)}`;
const clobaArt = (m) => (m.fem ? (m.plural ? "as" : "a") : m.plural ? "os" : "o");
const clobaYour = (m) => (m.fem ? (m.plural ? "tuas" : "tua") : m.plural ? "teus" : "teu");

/* ---------- série de um assunto num período ---------- */
function clobaSeries(cx, m, p) {
  const first = clobaFirst(cx, m);
  const from = first && first > p.from ? first : p.from;
  const out = { m, p, from, to: p.to, first, cut: Boolean(first && first > p.from && p.kind !== "all"), days: [] };
  if (!first || from > p.to) return { ...out, known: [], fair: [], sum: 0, avg: null, half: 0 };
  for (let iso = from; iso <= p.to; iso = tobaAddDays(iso, 1)) {
    const v = m.day(cx, iso);
    if (v !== null) out.days.push({ iso, v, ok: !(m.partial && iso === cx.today) && (!m.full || m.full(cx, iso)) });
  }
  out.known = out.days;
  const fair = out.days.filter((d) => d.ok);
  out.fair = fair.length ? fair : out.days; // só tem hoje: vale o que tem
  out.sum = out.days.reduce((t, d) => t + d.v, 0);
  out.avg = clobaAvg(out.fair.map((d) => d.v));
  out.half = out.days.filter((d) => !d.ok && d.iso !== cx.today).length;
  return out;
}

function clobaDefault(cx, m) {
  if (m.def === "mes") return clobaMakePeriod("month", cx.today, cx.today.slice(0, 7));
  if (m.def === "tudo") return clobaMakePeriod("all", cx.today);
  return clobaMakePeriod("last", cx.today, m.def || 7);
}
// "Últimos 7 dias" de coisa que hoje ainda tá rolando = 7 dias fechados, até ontem
function clobaFit(cx, m, p) {
  if (p.kind !== "last" || p.n < 2 || !m.partial || m.zero) return p;
  return { ...p, from: tobaAddDays(p.from, -1), to: tobaAddDays(p.to, -1), closed: true };
}
const clobaPeriodText = (p) => (p.kind === "all" ? "desde o começo" : /^\d\d\/.* a /.test(p.label) ? p.label : p.from === p.to ? (/\d/.test(p.label) ? p.label : `${p.label}, ${clobaDm(p.to)}`) : `${p.label} · ${clobaDm(p.from)} a ${clobaDm(p.to)}`);
const clobaIn = (p) => (/^(hoje|ontem|anteontem|desde|no )/.test(p.label) ? p.label : /^últimos/.test(p.label) ? `nos ${p.label}` : /^últimas/.test(p.label) ? `nas ${p.label}` : /^último/.test(p.label) ? `no ${p.label}`
  : /^(essa|esse)/.test(p.label) ? `n${p.label}` : p.label === "mês passado" ? "no mês passado" : p.label === "semana passada" ? "na semana passada" : p.kind === "day" ? `${/^(?:domingo|sábado)/.test(p.label) ? "no" : /^[a-zç]/.test(p.label) ? "na" : "em"} ${p.label}` : /^(semana)/.test(p.label) ? `na ${p.label}` : p.kind === "range" ? `de ${p.label}` : `em ${p.label}`);

/* ---------- gráfico ---------- */
function clobaBars(s, { best = "", goal = null } = {}) {
  const span = clobaDays(s.from, s.to);
  const m = s.m;
  const isSum = m.agg === "sum";
  const map = new Map(s.days.map((d) => [d.iso, d]));
  const bars = [];
  if (span <= 31) {
    for (let iso = s.from; iso <= s.to; iso = tobaAddDays(iso, 1)) {
      const d = map.get(iso);
      const wd = CLOBA_WEEKDAY_SHOW[new Date(`${iso}T12:00:00`).getDay()].slice(0, 3);
      bars.push({ l: span <= 10 ? wd : iso.slice(8), v: d ? d.v : null, f: d ? m.fmt(d.v) : "sem dado", t: clobaShortDay(iso), dim: Boolean(d && !d.ok), hi: iso === best });
    }
  } else {
    const byMonth = span > 190;
    const groups = new Map();
    for (let iso = byMonth ? `${s.from.slice(0, 7)}-01` : clobaMonday(s.from); iso <= s.to; iso = byMonth ? `${racingAddMonths(iso.slice(0, 7), 1)}-01` : tobaAddDays(iso, 7)) groups.set(byMonth ? iso.slice(0, 7) : iso, []);
    s.days.forEach((d) => { if (isSum || d.ok) groups.get(byMonth ? d.iso.slice(0, 7) : clobaMonday(d.iso)).push(d); });
    groups.forEach((list, key) => {
      const v = list.length ? (isSum ? list.reduce((t, d) => t + d.v, 0) : clobaAvg(list.map((d) => d.v))) : null;
      bars.push({ l: byMonth ? CLOBA_MONTH_SHOW[Number(key.slice(5)) - 1].slice(0, 3) : clobaDm(key), v, f: v === null ? "sem dado" : `${m.fmt(v)}${isSum ? "" : " de média"}`, t: byMonth ? `${CLOBA_MONTH_SHOW[Number(key.slice(5)) - 1]} de ${key.slice(0, 4)}` : `semana de ${clobaDm(key)}`, hi: list.some((d) => d.iso === best) });
    });
    goal = isSum ? null : goal;
  }
  if (bars.filter((b) => b.v !== null).length < 2) return null;
  const line = m.agg === "last" || m.clock || (m.agg === "avg" && !m.night);
  return { type: line ? "line" : "bars", bars, goal: goal ? { v: goal, f: m.fmt(goal) } : null, what: span <= 31 ? "por dia" : span <= 190 ? "por semana" : "por mês" };
}

function clobaDelta(m, now, before, label) {
  if (now === null || before === null || before === undefined) return null;
  const diff = now - before;
  const size = m.clock || m.agg === "last" || !before ? null : Math.abs(diff / before) * 100;
  const flat = m.clock ? Math.abs(diff) < 5 : m.agg === "last" ? Math.abs(diff) < 0.05 : size !== null && size < 2;
  if (flat || diff === 0) return { t: `igual ${/^os? /.test(label) ? "a" : /^a /.test(label) ? "à" : "a "}${label.replace(/^a /, " ")}`, good: null, dir: 0 };
  const how = m.clock ? `${clobaTime(Math.abs(diff))} mais ${diff > 0 ? "tarde" : "cedo"}` : size === null ? `${diff > 0 ? "+" : "−"}${m.fmt(Math.abs(diff))}` : `${clobaN(size)}% ${diff > 0 ? "a mais" : "a menos"}`;
  return { t: `${how} que ${label}`, good: m.good ? (diff > 0) === (m.good === "up") : null, dir: diff > 0 ? 1 : -1, size };
}
// "esse mês com o mês passado": mês pela metade contra mês inteiro não vale. Devolve [período, o de antes, o de antes inteiro]
function clobaVersus(p, p2, today) {
  const open = (x) => x.full && x.to < x.full;
  const prior = (x, y) => x.kind === y.kind && y.to === tobaAddDays(x.from, -1);
  if (open(p2) && prior(p2, p)) [p, p2] = [p2, p]; // falou o mês passado primeiro
  return open(p) && prior(p, p2) ? [p, clobaBefore(p, today), p2] : [p, p2, null];
}

/* ---------- papo do Cloba ---------- */
const CLOBA_QUIPS = {
  sono: { good: ["Travesseiro mandou um abraço. 😴", "Dormindo igual gato em cima do roteador. 🐈"], bad: ["O Boss do Sono tá te vendo com esse celular na cama. 👿", "Café coado não é personalidade, é sintoma. ☕"], any: ["Dormir é o único treino que dá pra fazer deitado."] },
  move: { good: ["Panturrilha pedindo aumento. 🦵", "O sofá abriu boletim de desaparecimento. 🛋️"], bad: ["O sofá já decorou teu formato. 🛋️", "Bora buscar água na cozinha que já conta. 🚶"], any: ["Cada passo é um tapa na cara do sofá."] },
  work: { good: ["Tá maluco, monstro. Nunca foi sorte. 💪", "O elástico pediu arrego. 🟣"], bad: ["O treino tá com saudade. Mentira, tá é rindo de tu. 😂"], any: ["Shape não vem por PIX, mas tá vindo. 💪"] },
  food: { any: ["Eu não julgo. Só anoto. E julgo um pouquinho. 🍽️", "Colherada anotada é colherada honesta. 🥄"] },
  money: { good: ["O cofre até respirou. 🐷", "Mão de vaca nível lendário. 🐄"], bad: ["A carteira pediu medida protetiva. 💸", "O cartão tá quente, deixa ele esfriar. 🔥"], any: ["Dinheiro não some. Ele só vai morar em outro lugar. 💸"] },
  car: { any: ["Volante é boss fight com ar-condicionado. 🚗", "O carango mandou dizer que também quer carinho. 🚗"] },
  tela: { good: ["Teu polegar tirou férias. 👍"], bad: ["Teu polegar tá mais sarado que tu. 👍", "O algoritmo já te chama de sócio. 🤖"], any: ["Só mais um vídeo, disse ele, em 2019. 📱"] },
  any: { good: ["Nunca foi sorte, Cloba. Nunca foi sorte. 🙏"], bad: ["Calma que o jogo é longo, brother. 👊"], any: ["Conta feita na unha, direto dos teus apps. 🤡", "Pode perguntar mais que eu tô de folga. 🔮"] },
};
function clobaQuip(m, delta, seed) {
  const key = m.night ? "sono" : m.group === "work" ? "work" : ["passos", "pe", "ativas"].includes(m.id) ? "move" : CLOBA_QUIPS[m.group] ? m.group : "any";
  const set = CLOBA_QUIPS[key];
  const mood = delta && delta.good !== null ? (delta.good ? "good" : "bad") : "any";
  return clobaPick(set[mood] || set.any, seed);
}

/* ---------- perguntas que puxam a próxima ---------- */
function clobaMore(m, mode, p) {
  const name = m.name.replace(/"/g, "");
  const out = [];
  if (mode !== "compare" && !m.spans) out.push(p && p.kind === "month" ? { t: "📊 Contra o mês passado", q: `${name} comparado com o mês passado` } : { t: "📊 Contra antes", q: `compara ${name} nos últimos 30 dias` });
  if (mode !== "best" && !m.spans) out.push({ t: "🏆 Recorde", q: `recorde de ${name}` });
  if (mode !== "weekday" && !m.spans && m.agg !== "last") out.push({ t: "📅 Por dia da semana", q: `${name} por dia da semana` });
  out.push({ t: "🔍 O que mexe nisso?", q: `o que mexe com ${name}?` });
  return out;
}

const clobaBase = (m, q, p) => ({ emoji: m.emoji, color: m.color, title: clobaCap(m.name), period: p ? clobaPeriodText(p) : "", href: m.href, app: m.app, tiles: [], notes: [], list: [], more: clobaMore(m, q.mode, p), q });

function clobaNotes(cx, s) {
  const { m, p } = s;
  const out = [];
  const span = clobaDays(s.from, s.to);
  if (s.cut) out.push(`Só tenho ${m.name} a partir de ${isoToBrDate(s.first)}, então a conta começa aí.`);
  if (!m.zero && m.agg !== "last" && s.known.length < span) out.push(`Tem dado de ${s.known.length} ${s.known.length === 1 ? (m.night ? "noite" : "dia") : m.night ? "noites" : "dias"} dos ${span}. O resto ficou fora da média, não virou zero.`);
  if (s.half) out.push(`${s.half} ${s.half === 1 ? "dia anotado pela metade ficou" : "dias anotados pela metade ficaram"} fora da média.`);
  if (p.closed) out.push("Contei até ontem, porque hoje ainda tá rolando.");
  else if (m.partial && p.to === cx.today && p.from < p.to && m.agg !== "sum") out.push("Hoje ainda tá rolando, então não entrou na média.");
  return out;
}

function clobaEmpty(cx, m, q, p) {
  const first = clobaFirst(cx, m);
  const a = clobaBase(m, q, p);
  const say = !first ? `Ainda não tenho nada de **${m.name}** guardado. Assim que o ${m.app} tiver, eu respondo.`
    : p.to < first ? `Nessa época eu nem existia pra isso: ${clobaArt(m)} **${m.name}** ${m.plural ? "começam" : "começa"} em ${isoToBrDate(first)}.`
      : `Não achei **${m.name}** ${clobaIn(p)}. O dado existe em outros dias, só nesses que não.`;
  return { ...a, empty: true, say, more: first ? [{ t: "Ver desde o começo", q: `${m.name.replace(/"/g, "")} desde sempre` }] : [] };
}

/* ---------- 1 assunto ---------- */
function clobaOne(cx, q) {
  const m = q.metrics[0];
  if (m.spans) return clobaSpan(cx, q, m);
  const wide = { best: true, worst: true, when: true, weekday: true };
  let p = q.period || (wide[q.mode] ? clobaMakePeriod("all", cx.today) : q.mode === "goal" || q.mode === "over" ? clobaMakePeriod("last", cx.today, 30) : clobaDefault(cx, m));
  const versus = q.mode === "compare" && q.period2 && m.agg !== "last" ? clobaVersus(p, q.period2, cx.today) : null;
  if (versus) p = versus[0];
  p = clobaFit(cx, m, p);
  const s = clobaSeries(cx, m, p);
  if (!s.known.length) return clobaEmpty(cx, m, q, p);
  if (q.mode === "over") return clobaOver(cx, q, m, p, s);
  if (q.byMonth && m.agg !== "last") return clobaTopMonth(cx, q, m);
  if (q.mode === "best" || q.mode === "worst") return clobaExtreme(cx, q, m, p, s);
  if (q.mode === "when") return clobaWhen(cx, q, m, p, s);
  if (q.mode === "weekday") return clobaWeekday(cx, q, m, p, s);
  const goalDay = m.goal ? clobaPos(m.goal(cx, p.to)) : null;
  if (q.mode === "goal" && m.goal) return clobaGoal(cx, q, m, p, s);
  if (m.agg === "last") return clobaBody(cx, q, m, p, s);

  const a = clobaBase(m, q, p);
  const one = p.from === p.to && !(q.mode === "compare" && p.to < p.full); // dia 1º comparando o mês continua sendo o mês
  const prevP = versus ? versus[1] : clobaBefore(p, cx.today);
  const prev = prevP && prevP.from <= prevP.to ? clobaSeries(cx, m, prevP) : null;
  // período de antes sem dado inteiro não serve de régua pra total
  const prevOk = prev && prev.known.length && (m.zero ? !prev.cut : prev.known.length >= Math.min(3, clobaDays(prevP.from, prevP.to)));
  const useAvg = m.agg !== "sum" || !m.zero;
  const base = one ? clobaSeries(cx, m, { kind: "range", from: tobaAddDays(p.from, -28), to: tobaAddDays(p.from, -1), label: "" }) : null;
  a.delta = one
    ? base.known.length >= 7 && !m.zero ? clobaDelta(m, s.sum, base.avg, `${clobaYour(m)} média de 28 dias`.replace(/^(teu|teus|tuas) média/, "tua média")) : null
    : prevOk ? clobaDelta(m, useAvg ? s.avg : s.sum, useAvg ? prev.avg : prev.sum, prevP.label) : null;
  const unit = m.unit || "dia";
  const total = m.agg === "avg" ? "" : (m.say || `${clobaCap(m.name)}: **{v}**`).replace("{v}", m.fmt(s.sum));
  if (m.agg === "avg") {
    a.hero = { v: m.fmt(s.avg), s: one ? p.label : m.night ? "de média por noite" : "de média" };
    a.say = one ? `${clobaCap(clobaYour(m))} ${m.name} ${clobaIn(p)}: **${m.fmt(s.avg)}**.` : `${clobaCap(clobaYour(m))} ${m.name} ficou em **${m.fmt(s.avg)}** de média ${clobaIn(p)}.`;
  } else if (one) {
    a.hero = { v: m.fmt(s.sum), s: p.label };
    a.say = `${total} ${clobaIn(p)}${m.partial && p.to === cx.today ? " até agora" : ""}.`;
  } else if (m.agg === "both") {
    a.hero = { v: m.fmt(s.avg), s: `por ${unit}` };
    a.say = `${total} ${clobaIn(p)}. Dá **${m.fmt(s.avg)}** por ${unit}, na média.`;
    a.tiles.push({ l: "Total", v: m.fmt(s.sum), s: `${s.known.length} ${unit === "noite" ? (s.known.length === 1 ? "noite" : "noites") : s.known.length === 1 ? "dia" : "dias"}` });
  } else {
    a.hero = { v: m.fmt(s.sum), s: p.label };
    a.say = `${total} ${clobaIn(p)}.`;
    if (q.mode === "avg" && s.fair.length > 1) { // pediu média: a média vem na frente (coisa rara vira por semana)
      const k = s.avg < 1 && s.fair.length >= 7 ? 7 : 1;
      a.asked = true;
      a.hero = { v: m.fmt(s.avg * k), s: k > 1 ? "por semana, na média" : `por ${unit}, na média` };
      a.say = `Dá **${m.fmt(s.avg * k)}** por ${k > 1 ? "semana" : unit}, na média. ${total} ${clobaIn(p)}.`;
    }
    const per = m.money || m.fmt === clobaMoney || ["passos", "pe"].includes(m.id) || s.avg >= 1;
    if (a.asked) a.tiles.push({ l: "Total", v: m.fmt(s.sum), s: p.label });
    else if (per && s.fair.length > 1) a.tiles.push({ l: "Por dia", v: m.fmt(s.avg), s: "de média" });
    if (m.zero) { const n = s.known.filter((d) => d.v > 0).length; a.tiles.push({ l: `Dias com ${m.name}`, v: `${n}`, s: `de ${clobaDays(s.from, s.to)}` }); }
  }
  if (s.known.some((d) => d.v < 0)) a.tiles = a.tiles.filter((t) => !t.l.startsWith("Dias com"));

  if (!one) {
    const pool = s.fair.filter((d) => !m.zero || d.v > 0);
    if (pool.length > 1) {
      const top = pool.reduce((x, d) => (d.v > x.v ? d : x));
      const low = pool.reduce((x, d) => (d.v < x.v ? d : x));
      a.tiles.push({ l: m.clock ? "Mais tarde" : "Maior", v: m.fmt(top.v), s: clobaShortDay(top.iso) });
      if (!m.zero) a.tiles.push({ l: m.clock ? "Mais cedo" : "Menor", v: m.fmt(low.v), s: clobaShortDay(low.iso) });
    }
    if (q.mode === "compare" && prevOk) {
      const x = useAvg ? s.avg : s.sum, y = useAvg ? prev.avg : prev.sum;
      a.pair = [{ l: clobaCap(p.label), v: m.clock ? null : x, f: m.fmt(x), on: true }, { l: clobaCap(prevP.label) + (prevP.same ? ", mesmo ponto" : ""), v: m.clock ? null : y, f: m.fmt(y) }];
      a.say = `${clobaCap(clobaArt(m))} **${m.name}** ${m.plural ? "deram" : "deu"} **${m.fmt(x)}**${useAvg ? " de média" : ""} ${clobaIn(p)}, contra **${m.fmt(y)}** ${prevP.kind === "range" ? `${/^os /.test(prevP.label) ? "n" : /^(semana|a semana)/.test(prevP.label) ? "na " : "em "}${prevP.label.replace(/^a semana/, "semana")}` : clobaIn(prevP)}. ${a.delta && a.delta.dir ? `É **${a.delta.t.replace(/ que .*/, "")}**.` : "Empate técnico."}`;
      a.hero = null;
      if (prevP.same) a.notes.push(`Comparei até o mesmo ponto: ${clobaDm(prevP.from)} a ${clobaDm(prevP.to)}.`);
      else if (p.to < p.full) a.notes.push(`${clobaCap(p.label)} ainda não acabou, então a comparação é até hoje.`);
      if (prevP.same && !useAvg) {
        const whole = clobaSeries(cx, m, { ...prevP, to: p.kind === "year" ? `${prevP.from.slice(0, 4)}-12-31` : tobaAddDays(p.from, -1) });
        if (whole.known.length && !whole.cut) a.notes.push(`${clobaCap(prevP.label)} inteiro fechou em **${m.fmt(whole.sum)}**.`);
      }
      if (p.to < p.full && clobaDays(p.from, p.to) <= 3) a.notes.push("Tá no comecinho ainda, então é cedo pra cravar.");
    } else if (q.mode === "compare") {
      a.notes.push(prevP ? `Queria comparar com ${prevP.label}, mas não tem dado inteiro de lá.` : "Desde o começo não tem um antes pra comparar.");
    }
    a.chart = a.pair && s.known.length < 3 ? null : clobaBars(s, { goal: goalDay });
    a.table = s.known;
  } else if (goalDay && !m.zero) {
    a.meter = { l: "Meta", v: m.fmt(s.sum), of: m.fmt(goalDay), r: s.sum / goalDay };
  }
  if (m.id === "sono") clobaSleepExtra(cx, a, s, one);
  if (m.night && one) a.notes.push(`É a noite que terminou em ${clobaShortDay(p.to)}.`);
  if (m.money) clobaMoneyExtra(cx, a, m, p, s);
  if (m.id === "posto" || m.id === "litros") {
    const list = s.known.flatMap((d) => clobaFuel(cx)[d.iso] || []);
    const priced = list.filter((f) => Number(f.price) > 0);
    if (priced.length) a.tiles.push({ l: "Preço médio", v: clobaMoney(clobaSum(priced, (f) => f.price * f.liters) / clobaSum(priced, (f) => f.liters)), s: "por litro" });
  }
  a.notes.push(...clobaNotes(cx, s));
  a.quip = clobaQuip(m, a.delta, `${q.raw}${cx.today}`);
  a.tiles = a.tiles.slice(0, 4);
  return a;
}

function clobaSleepExtra(cx, a, s, one) {
  const goal = s.m.goal(cx);
  if (!one) { const hit = s.known.filter((d) => d.v >= goal).length; a.tiles.push({ l: `Na meta de ${clobaTime(goal)}`, v: `${hit} de ${s.known.length}`, s: "noites" }); a.tiles = a.tiles.filter((t) => t.l !== "Menor"); return; }
  const n = clobaNight(cx, s.to);
  const bed = clobaBed(cx, s.to);
  if (bed) a.tiles.push({ l: "Dormiu", v: sleepBossClock((bed.start - sleepBossAt(s.to, 0)) / 60000), s: "" }, { l: "Acordou", v: sleepBossClock((bed.end - sleepBossAt(s.to, 0)) / 60000), s: "" });
  if (n && n.deep) a.tiles.push({ l: "Profundo", v: clobaTime(n.deep), s: "" });
  if (n && n.rem) a.tiles.push({ l: "REM", v: clobaTime(n.rem), s: "" });
}

/* 💸 Mês do Gastos = à vista + parcelas + contas fixas, igual à tela dele */
function clobaMonthBills(cx, key, match = null) {
  const inst = calcBankActiveInstallments(cx.bank, key).filter((x) => !match || match(x));
  const start = normalizeBankStartDate((cx.bank.config || {}).startDate);
  const snap = ((cx.bank.months || {})[key] || {}).fixedExpensesSnapshot;
  const fixed = start && key < start.slice(0, 7) ? [] : (key === cx.today.slice(0, 7) ? null : snap) || (cx.bank.config || {}).fixedExpenses || [];
  return { inst: clobaSum(inst, (x) => x.amount), fixed: match ? 0 : clobaSum(fixed, (x) => x.amount) };
}
function clobaMoneyExtra(cx, a, m, p, s) {
  const list = s.known.flatMap((d) => (clobaBuys(cx)[d.iso] || []).filter((t) => !m.match || m.match(t)));
  if (a.asked) a.notes.push("Só o que foi à vista, sem parcela nem conta fixa.");
  else if (p.kind === "month" && !a.pair) {
    const x = clobaMonthBills(cx, p.month, m.match);
    if (x.inst || x.fixed) {
      const all = s.sum + x.inst + x.fixed;
      a.hero = { v: clobaMoney(all), s: p.label };
      a.say = `${m.say.replace("{v}", clobaMoney(all))} ${clobaIn(p)}, já com ${[x.inst && "parcela", x.fixed && "conta fixa"].filter(Boolean).join(" e ")}.`;
      a.tiles = [{ l: "À vista", v: clobaMoney(s.sum), s: "" }, ...(x.inst ? [{ l: "Parcelas", v: clobaMoney(x.inst), s: "do mês" }] : []), ...(x.fixed ? [{ l: "Contas fixas", v: clobaMoney(x.fixed), s: "do mês" }] : []), ...a.tiles.filter((t) => t.l === "Por dia").map((t) => ({ ...t, s: "à vista" }))];
      if (a.delta) a.delta.t = `à vista: ${a.delta.t}`;
    }
  } else if (p.from !== p.to) a.notes.push("Só o que foi à vista, sem parcela nem conta fixa.");
  if (!list.length) return;
  if (!m.match) {
    const cats = {};
    list.forEach((t) => { const c = clobaCat(t.category); cats[c.name] = cats[c.name] || { c, v: 0 }; cats[c.name].v += Number(t.amount) || 0; });
    a.list = Object.values(cats).sort((x, y) => y.v - x.v).slice(0, 5).map(({ c, v }) => ({ e: c.emoji, n: clobaCap(c.name), v: clobaMoney(v), r: v / s.sum, q: `quanto gastei com ${c.name}${/^(últimos|desde)/.test(p.label) || p.kind === "range" ? "" : ` ${p.label}`}` }));
    a.listTitle = "Pra onde foi (à vista)";
  } else {
    a.list = [...list].sort((x, y) => y.amount - x.amount).slice(0, 5).map((t) => ({ e: "🧾", n: t.description || "Gasto", s: clobaShortDay(t.date), v: clobaMoney(t.amount) }));
    a.listTitle = `Os maiores de ${list.length}`;
  }
}

/* ---------- balança ---------- */
function clobaBody(cx, q, m, p, s) {
  const a = clobaBase(m, q, p);
  const list = s.known;
  const last = list[list.length - 1], first = list[0];
  const ago = watchMetricDayNum(cx.today) - watchMetricDayNum(last.iso);
  a.hero = { v: m.fmt(last.v), s: ago === 0 ? "hoje" : ago === 1 ? "ontem" : `em ${clobaDm(last.iso)}` };
  const past = p.to < cx.today; // "quanto eu pesava em janeiro"
  a.say = past ? `${clobaCap(clobaYour(m))} ${m.name} tava em **${m.fmt(last.v)}** em ${isoToBrDate(last.iso)}, a última pesagem ${/^(hoje|ontem|anteontem)/.test(p.label) ? "do dia" : "do período"}.` : `${clobaCap(clobaYour(m))} ${m.name} tá em **${m.fmt(last.v)}**${ago > 1 ? `, pela pesagem de ${ago} dias atrás` : ""}.`;
  if (list.length > 1) {
    a.delta = clobaDelta(m, last.v, first.v, clobaDm(first.iso));
    if (a.delta) a.delta.t = a.delta.dir ? a.delta.t.replace(" que ", " desde ") : `igual desde ${clobaDm(first.iso)}`;
    const high = list.reduce((x, d) => (d.v > x.v ? d : x)), low = list.reduce((x, d) => (d.v < x.v ? d : x));
    a.tiles.push({ l: "Mudou", v: `${last.v > first.v ? "+" : last.v < first.v ? "−" : ""}${m.fmt(Math.abs(last.v - first.v))}`, s: `desde ${clobaDm(first.iso)}` }, { l: "Mais alto", v: m.fmt(high.v), s: clobaDm(high.iso) }, { l: "Mais baixo", v: m.fmt(low.v), s: clobaDm(low.iso) }, { l: "Pesagens", v: `${list.length}`, s: "no período" });
  } else a.notes.push("Só tem uma pesagem nesse período. Com a próxima eu já digo se subiu ou desceu.");
  a.chart = clobaLine(list, m);
  if (m.id === "peso") a.more.unshift({ t: "📉 Tô emagrecendo?", q: "tô emagrecendo?" });
  a.quip = clobaQuip(m, a.delta, `${q.raw}${cx.today}`);
  return a;
}
function clobaLine(list, m, trend = null) {
  if (list.length < 2) return null;
  const every = Math.max(1, Math.ceil(list.length / 60));
  const pts = list.filter((_, i) => i % every === 0 || i === list.length - 1);
  return { type: "line", dated: true, bars: pts.map((d) => ({ l: clobaDm(d.iso), x: watchMetricDayNum(d.iso), v: d.v, f: m.fmt(d.v), t: clobaShortDay(d.iso) })), trend, what: "cada pesagem" };
}

/* ---------- recorde, última vez, dia da semana, meta ---------- */
function clobaExtreme(cx, q, m, p, s) {
  const a = clobaBase(m, q, p);
  const low = q.mode === "worst" ? m.good !== "down" : m.good === "down" && /\bmelhor\b/.test(q.text);
  const pool = s.fair.filter((d) => !m.zero || d.v > 0);
  if (!pool.length) return clobaEmpty(cx, m, q, p);
  const rank = [...pool].sort((x, y) => (low ? x.v - y.v : y.v - x.v) || (x.iso < y.iso ? 1 : -1));
  const top = rank[0];
  a.title = `${m.clock ? (low ? "Mais cedo" : "Mais tarde") : low ? "O mais baixo" : "Recorde"} · ${m.name}`;
  a.hero = { v: m.fmt(top.v), s: `${CLOBA_WEEKDAY_SHOW[new Date(`${top.iso}T12:00:00`).getDay()]}, ${isoToBrDate(top.iso)}` };
  a.say = `${m.clock ? (low ? "O mais cedo" : "O mais tarde") : low ? "O ponto mais baixo" : "O pico"} de **${m.name}** foi **${m.fmt(top.v)}**, em ${isoToBrDate(top.iso)}.`;
  if (s.avg !== null && pool.length > 2) a.tiles.push({ l: "Tua média", v: m.fmt(clobaAvg(pool.map((d) => d.v))), s: m.zero ? "nos dias que teve" : p.kind === "all" ? "de sempre" : "no período" });
  a.list = rank.slice(0, 5).map((d, i) => ({ e: ["🥇", "🥈", "🥉", "4º", "5º"][i], n: clobaShortDay(d.iso), s: d.iso.slice(0, 4), v: m.fmt(d.v), r: m.clock ? null : d.v / Math.max(...rank.slice(0, 5).map((x) => x.v)) }));
  a.listTitle = "O pódio";
  if (m.money && clobaBuys(cx)[top.iso]) {
    const big = clobaBuys(cx)[top.iso].filter((t) => !m.match || m.match(t)).sort((x, y) => y.amount - x.amount)[0];
    if (big) a.notes.push(`Nesse dia a maior facada foi ${big.description || "um gasto"}: ${clobaMoney(big.amount)}.`);
  }
  a.notes.push(...clobaNotes(cx, s).slice(0, 1));
  a.quip = clobaPick(["Anota no pergaminho. 📜", "Isso vai pro museu do Toba. 🏛️", "Nunca foi sorte. 🙏"], q.raw);
  return a;
}

// "quantas vezes dormi mais de 8 horas?"
function clobaOver(cx, q, m, p, s) {
  const a = clobaBase(m, q, p);
  const pool = s.known.filter((d) => d.ok || p.from === p.to);
  const hit = pool.filter((d) => (q.over.less ? d.v < q.over.v : d.v > q.over.v));
  const what = `${q.over.less ? "menos" : "mais"} de ${m.fmt(q.over.v)}`;
  const day = m.night ? "noite" : "dia";
  a.hero = { v: `${hit.length} de ${pool.length}`, s: `${day}s com ${what}` };
  a.say = hit.length ? `Teve **${hit.length} ${hit.length === 1 ? day : `${day}s`}** com ${what} de ${m.name} ${clobaIn(p)}.`.replace(/(passos|kcal|km|treinos) de \1/, "$1") : `Nenhum${m.night ? "a" : ""} ${day} com ${what} ${clobaIn(p)}.`;
  a.meter = { l: "Do período", v: `${Math.round((hit.length / Math.max(1, pool.length)) * 100)}%`, of: "", r: hit.length / Math.max(1, pool.length) };
  a.list = hit.slice(-6).reverse().map((d) => ({ e: m.emoji, n: clobaShortDay(d.iso), v: m.fmt(d.v) }));
  a.listTitle = "As últimas vezes";
  a.chart = clobaBars(s, { goal: q.over.v });
  a.notes.push(...clobaNotes(cx, s));
  return a;
}
// "qual mês eu mais gastei?" (mês com menos de 5 dias de dado não entra na disputa)
function clobaTopMonth(cx, q, m) {
  const s = clobaSeries(cx, m, clobaMakePeriod("all", cx.today));
  const a = clobaBase(m, q, s.p);
  const months = {};
  s.fair.forEach((d) => { (months[d.iso.slice(0, 7)] = months[d.iso.slice(0, 7)] || []).push(d.v); });
  const total = m.agg === "sum" && m.zero;
  const rows = Object.entries(months).filter(([, l]) => l.length >= 5).map(([k, l]) => { const sum = l.reduce((x, y) => x + y, 0); const b = m.money ? clobaMonthBills(cx, k, m.match) : { inst: 0, fixed: 0 }; return { k, v: total ? sum + b.inst + b.fixed : sum / l.length }; });
  if (!rows.length) return { ...a, empty: true, say: `Ainda não tem um mês com dado suficiente de **${m.name}**.` };
  const low = q.mode === "worst";
  const rank = [...rows].sort((x, y) => (low ? x.v - y.v : y.v - x.v));
  const name = (k) => `${CLOBA_MONTH_SHOW[Number(k.slice(5)) - 1]} de ${k.slice(0, 4)}`;
  a.title = `Mês a mês · ${m.name}`;
  a.hero = { v: clobaCap(CLOBA_MONTH_SHOW[Number(rank[0].k.slice(5)) - 1]), s: rank[0].k.slice(0, 4) };
  a.say = `O mês com ${low ? "menos" : "mais"} **${m.name}** foi **${name(rank[0].k)}**: ${m.fmt(rank[0].v)}${total ? "" : " de média"}.`;
  const top = Math.max(...rows.map((r) => r.v));
  a.list = rank.slice(0, 6).map((r) => ({ e: "📅", n: clobaCap(name(r.k)), s: r.k === cx.today.slice(0, 7) ? "ainda rolando" : "", v: m.fmt(r.v), r: m.clock || top <= 0 ? null : r.v / top, q: `${m.name.replace(/"/g, "")} em ${name(r.k)}` }));
  if (m.money) a.notes.push(m.match ? "Conta à vista e parcela." : "Conta à vista, parcela e conta fixa.");
  return a;
}

function clobaWhen(cx, q, m, p, s) {
  const a = clobaBase(m, q, null);
  const pool = s.known.filter((d) => !m.zero || d.v > 0);
  if (!pool.length) return clobaEmpty(cx, m, q, p);
  const last = pool[pool.length - 1];
  const ago = watchMetricDayNum(cx.today) - watchMetricDayNum(last.iso);
  a.hero = { v: ago === 0 ? "Hoje" : ago === 1 ? "Ontem" : `${ago} dias`, s: ago > 1 ? `atrás, ${clobaShortDay(last.iso)}` : clobaShortDay(last.iso) };
  a.say = `A última vez de **${m.name}** foi ${ago === 0 ? "**hoje**" : ago === 1 ? "**ontem**" : `em **${isoToBrDate(last.iso)}**, faz ${ago} dias`}: ${m.fmt(last.v)}.`;
  if (pool.length > 2) {
    const gaps = pool.slice(-11).slice(1).map((d, i) => watchMetricDayNum(d.iso) - watchMetricDayNum(pool.slice(-11)[i].iso));
    a.tiles.push({ l: "Costuma ser", v: `${clobaN(clobaAvg(gaps), 1)} dias`, s: "de intervalo" }, { l: "No total", v: `${pool.length}`, s: "dias" });
  }
  a.list = pool.slice(-5).reverse().map((d) => ({ e: m.emoji, n: clobaShortDay(d.iso), v: m.fmt(d.v) }));
  a.listTitle = "As últimas";
  return a;
}

function clobaWeekday(cx, q, m, p, s) {
  const a = clobaBase(m, q, p);
  const groups = DIET_WEEK.map((w) => ({ w, list: s.fair.filter((d) => new Date(`${d.iso}T12:00:00`).getDay() === w).map((d) => d.v) }));
  const ok = groups.filter((g) => g.list.length);
  if (ok.length < 3) return { ...clobaEmpty(cx, m, q, p), say: `Ainda tem pouco dia de **${m.name}** pra separar por dia da semana.` };
  const rows = ok.map((g) => ({ ...g, v: clobaAvg(g.list) }));
  const top = rows.reduce((x, r) => (r.v > x.v ? r : x)), low = rows.reduce((x, r) => (r.v < x.v ? r : x));
  const say = (w) => (w === 0 || w === 6 ? `no **${CLOBA_WEEKDAY_SHOW[w]}**` : `na **${CLOBA_WEEKDAY_SHOW[w]}**`);
  a.say = m.clock ? `Mais tarde ${say(top.w)} (${m.fmt(top.v)}) e mais cedo ${say(low.w)} (${m.fmt(low.v)}).` : `O pico de ${m.name} é ${say(top.w)}, com **${m.fmt(top.v)}** de média. O mais baixo é ${say(low.w)}, com ${m.fmt(low.v)}.`;
  const min = Math.min(...groups.map((g) => g.list.length));
  a.chart = { type: m.clock || m.agg === "last" ? "line" : "bars", what: "média de cada dia", bars: groups.map((g) => { const v = clobaAvg(g.list); return { l: CLOBA_WEEKDAY_SHOW[g.w].slice(0, 3), v, f: v === null ? "sem dado" : m.fmt(v), t: `${CLOBA_WEEKDAY_SHOW[g.w]} · ${g.list.length} ${g.list.length === 1 ? "dia" : "dias"}`, hi: g.w === top.w }; }) };
  if (min < 4) a.notes.push("Tem dia da semana com menos de 4 registros, então ainda pode mudar bastante.");
  a.notes.push(...clobaNotes(cx, s).slice(0, 1));
  a.quip = clobaPick(["Segunda-feira é boss, todo mundo sabe. 👹", "Teu corpo tem agenda própria. 📅"], q.raw);
  return a;
}

function clobaGoal(cx, q, m, p, s) {
  const a = clobaBase(m, q, p);
  const days = s.fair.map((d) => ({ ...d, g: clobaPos(m.goal(cx, d.iso)) })).filter((d) => d.g);
  if (!days.length) return { ...clobaOne(cx, { ...q, mode: "avg" }) };
  const hit = days.filter((d) => (m.goalDown ? d.v <= d.g : d.v >= d.g));
  const goal = days[days.length - 1].g;
  a.title = `Meta · ${m.name}`;
  a.hero = { v: `${hit.length} de ${days.length}`, s: m.night ? "noites na meta" : "dias na meta" };
  a.say = `Tu bateu a meta de ${m.name} em **${hit.length} de ${days.length}** ${m.night ? "noites" : "dias"} ${clobaIn(p)}. Hoje ela é ${m.goalDown ? "ficar até" : ""} **${m.fmt(goal)}**.`.replace("é  ", "é ");
  a.meter = { l: "Aproveitamento", v: `${Math.round((hit.length / days.length) * 100)}%`, of: "", r: hit.length / days.length };
  a.tiles.push({ l: "Média", v: m.fmt(s.avg), s: "no período" });
  a.chart = clobaBars(s, { goal });
  a.notes.push(...clobaNotes(cx, s));
  a.quip = hit.length / days.length >= 0.7 ? "Meta tomou uma surra. 🔥" : "A meta tá rindo, mas eu acredito em tu. 👊";
  return a;
}

/* ---------- km/l (vale por tanque) ---------- */
const clobaFuelName = (key) => key.split("+").map((k) => racingFuel(k).label || racingFuel(k).name || k).join(" + ").toLowerCase();
function clobaSpan(cx, q, m) {
  const p = q.period || clobaMakePeriod("all", cx.today);
  const all = m.spans(cx);
  const list = all.filter((x) => x.to >= p.from && x.to <= p.to);
  const a = clobaBase(m, q, p);
  if (!list.length) return { ...a, empty: true, say: all.length ? `Nenhum tanque fechou ${clobaIn(p)}. Km/l só sai de tanque cheio a tanque cheio.` : "Pra km/l eu preciso de **dois tanques cheios** com o odômetro anotado. Ainda não tem.", more: all.length ? [{ t: "Ver desde o começo", q: "km por litro desde sempre" }] : [] };
  const kml = (xs) => clobaSum(xs, (x) => x.km) / clobaSum(xs, (x) => x.w);
  const last = list[list.length - 1];
  const best = list.reduce((x, d) => (d.v > x.v ? d : x)), worst = list.reduce((x, d) => (d.v < x.v ? d : x));
  if (q.mode === "best" || q.mode === "worst") {
    const x = q.mode === "best" ? best : worst;
    a.hero = { v: m.fmt(x.v), s: `tanque de ${clobaDm(x.to)}` };
    a.say = `Teu ${q.mode === "best" ? "melhor" : "pior"} tanque fez **${m.fmt(x.v)}**, fechado em ${isoToBrDate(x.to)}, com ${clobaFuelName(x.fuel)}.`;
  } else {
    a.hero = { v: m.fmt(kml(list)), s: "de média" };
    a.say = `Teu carro faz **${m.fmt(kml(list))}** de média em ${list.length} ${list.length === 1 ? "tanque" : "tanques"}. O último fez **${m.fmt(last.v)}**.`;
  }
  a.tiles.push({ l: "Melhor", v: m.fmt(best.v), s: clobaDm(best.to) }, { l: "Pior", v: m.fmt(worst.v), s: clobaDm(worst.to) });
  [...new Set(list.map((x) => x.fuel))].slice(0, 2).forEach((f) => { const xs = list.filter((x) => x.fuel === f); if (xs.length < list.length) a.tiles.push({ l: clobaCap(clobaFuelName(f)), v: m.fmt(kml(xs)), s: `${xs.length} ${xs.length === 1 ? "tanque" : "tanques"}` }); });
  if (list.length > 1) a.chart = { type: "bars", what: "por tanque", bars: list.slice(-14).map((x) => ({ l: clobaDm(x.to), v: x.v, f: m.fmt(x.v), t: `${clobaDm(x.from)} a ${clobaDm(x.to)} · ${clobaFuelName(x.fuel)}`, hi: x === best })) };
  a.notes.push("Km/l é medido de tanque cheio a tanque cheio, não por dia.");
  a.more = [{ t: "😴 Sono x km/l", q: "tem relação do meu sono com dirigir com mais eficiência?" }, { t: "🔍 O que mexe nisso?", q: "o que mexe com km por litro?" }, { t: "⛽ Etanol ou gasolina?", q: "etanol ou gasolina?" }];
  a.quip = clobaQuip(m, null, q.raw + cx.today);
  return a;
}

/* ---------- cruzar dois assuntos ---------- */
function clobaRanks(list) {
  const order = list.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const out = Array(list.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j += 1;
    for (let k = i; k <= j; k += 1) out[order[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return out;
}
// Spearman: olha se um sobe quando o outro sobe, sem se assustar com um dia maluco
function clobaRho(pairs) {
  const a = clobaRanks(pairs.map((x) => x.a)), b = clobaRanks(pairs.map((x) => x.b));
  const ma = clobaAvg(a), mb = clobaAvg(b);
  let n = 0, da = 0, db = 0;
  a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); da += (v - ma) ** 2; db += (b[i] - mb) ** 2; });
  return da && db ? n / Math.sqrt(da * db) : 0;
}
/* Pares { iso, a, b }. lag 1 = A do dia de ANTES (o treino de ontem com a noite que acabou hoje).
 * Assunto por tanque: a média do outro nos dias daquele tanque. */
function clobaPairs(cx, A, B, p, lag = 0) {
  if (A.spans && B.spans) return { pairs: [], unit: "tanque" };
  if (A.spans || B.spans) {
    const span = A.spans ? A : B, day = A.spans ? B : A;
    let list = span.spans(cx).filter((x) => x.to >= p.from && x.to <= p.to);
    // etanol sempre faz menos km/l: compara só tanque do combustível mais usado
    const fuels = {};
    list.forEach((x) => { fuels[x.fuel] = (fuels[x.fuel] || 0) + 1; });
    const fuel = Object.keys(fuels).sort((x, y) => fuels[y] - fuels[x])[0];
    const mixed = Object.keys(fuels).length > 1;
    list = list.filter((x) => x.fuel === fuel);
    const pairs = [];
    list.forEach((x) => {
      const s = clobaSeries(cx, day, { kind: "range", from: x.from, to: x.to, label: "" });
      const need = day.group === "car" ? 1 : Math.min(3, Math.ceil(clobaDays(x.from, x.to) / 2));
      if (s.cut || s.fair.length < need || s.avg === null) return;
      pairs.push({ iso: x.to, a: A.spans ? x.v : s.avg, b: A.spans ? s.avg : x.v, t: `tanque ${clobaDm(x.from)} a ${clobaDm(x.to)}` });
    });
    return { pairs, unit: "tanque", fuel: mixed ? fuel : "", tanks: list.length };
  }
  const sa = clobaSeries(cx, A, p);
  const map = new Map(clobaSeries(cx, B, p).fair.map((d) => [d.iso, d.v]));
  const pairs = [];
  sa.fair.forEach((d) => { const iso = tobaAddDays(d.iso, lag); if (map.has(iso) && !(B.partial && iso === cx.today)) pairs.push({ iso, a: d.v, b: map.get(iso), t: clobaShortDay(iso) }); });
  return { pairs, unit: "dia" };
}
function clobaRelation(cx, A, B, p, lag = 0) {
  const r = clobaPairs(cx, A, B, p, lag);
  const min = r.unit === "tanque" ? CLOBA_PAIR_MIN_SPAN : CLOBA_PAIR_MIN;
  const n = r.pairs.length;
  if (n < min) return { ...r, n, min, level: "few" };
  // sem variação não tem o que relacionar
  const yes = r.pairs.filter((x) => x.a > 0).length;
  const zero = A.zero && yes >= 3 && n - yes >= 3;
  const mid = [...r.pairs].map((x) => x.a).sort((x, y) => x - y)[Math.floor(n / 2)];
  const hi = r.pairs.filter((x) => (zero ? x.a > 0 : x.a >= mid)), lo = r.pairs.filter((x) => (zero ? !(x.a > 0) : x.a < mid));
  if (hi.length < 2 || lo.length < 2) return { ...r, n, min, level: "flat" };
  const rho = clobaRho(r.pairs);
  const z = Math.abs(rho) * Math.sqrt(n - 1);
  return { ...r, n, min, rho, z, zero, mid, hi: { n: hi.length, b: clobaAvg(hi.map((x) => x.b)), a: clobaAvg(hi.map((x) => x.a)) }, lo: { n: lo.length, b: clobaAvg(lo.map((x) => x.b)), a: clobaAvg(lo.map((x) => x.a)) }, level: z >= CLOBA_SIGNAL ? "sim" : z >= 1.3 ? "talvez" : "nao" };
}

// "mais sono", "stress mais alto", "hora de dormir mais tarde"
const clobaHigh = (m) => (m.clock ? `${m.name} mais tarde` : m.agg === "sum" || m.agg === "both" || m.unit === "noite" ? `mais ${m.name}` : `${m.name} mais ${m.fem ? "alta" : "alto"}${m.plural ? "s" : ""}`);
const clobaGoes = (m, up) => (m.clock ? `${m.plural ? "ficam" : "fica"} mais ${up ? "tarde" : "cedo"}` : up ? (m.plural ? "sobem" : "sobe") : m.plural ? "caem" : "cai");
function clobaCrossAnswer(cx, q) {
  let [A, B] = q.metrics;
  const food = [A, B].find((m) => m.id === "kcal"), move = [A, B].find((m) => m.group === "work" || m.id === "ativas");
  if (food && move && (/\bmapa|calor\b|calendario|exercicio/.test(q.text) || q.metrics.some((m) => m.id === "ativas"))) return clobaHeat(cx, q, move);
  if (A.spans) [A, B] = [B, A]; // o tanque é sempre o resultado
  const p = q.period && clobaDays(q.period.from, q.period.to) >= 14 ? q.period : A.spans || B.spans ? clobaMakePeriod("all", cx.today) : clobaMakePeriod("last", cx.today, 90);
  const lag = q.lag || (B.night && !A.night) ? 1 : 0;
  const r = clobaRelation(cx, A, B, p, lag);
  const a = { emoji: `${A.emoji}${B.emoji}`, color: A.color, title: `${clobaCap(A.name)} x ${B.name}`, period: clobaPeriodText(p), href: B.href, app: B.app, tiles: [], notes: [], list: [], q,
    more: [{ t: `🔍 O que mexe com ${B.name}?`, q: `o que mexe com ${B.name}?` }, { t: `${A.emoji} Só ${A.name}`, q: `${A.name} nos últimos 30 dias` }, { t: `${B.emoji} Só ${B.name}`, q: B.spans ? B.name : `${B.name} nos últimos 30 dias` }] };
  if (q.period && p !== q.period) a.notes.push("Pra ver relação precisa de mais dias que isso, então olhei um período maior.");
  if (r.level === "few") {
    const what = r.unit === "tanque" ? "tanques" : "dias";
    a.empty = true;
    a.say = `Ainda não dá pra cravar. Preciso de pelo menos **${r.min} ${what}** com ${clobaArt(A)} ${A.name} e ${clobaArt(B)} ${B.name} juntos, e tem **${r.n}**.`;
    if (r.unit === "tanque") a.notes.push(`Tanques fechados${r.fuel ? ` de ${clobaFuelName(r.fuel)}` : ""}: ${r.tanks || 0}. Cada um precisa de noites ou dias medidos no meio.`);
    clobaMates(cx, a, A, B, p, lag);
    a.quip = "Volta mais tarde que essa pergunta é boa demais pra morrer aqui. 🔮";
    return a;
  }
  if (r.level === "flat") { a.empty = true; a.say = `${clobaCap(clobaArt(A))} **${A.name}** quase não ${A.plural ? "mudaram" : "mudou"} no período, então não dá pra saber se mexe com ${clobaArt(B)} ${B.name}.`; return a; }
  const up = r.rho > 0;
  const hiName = r.zero ? `Dia com ${A.name}` : A.clock ? `Depois das ${A.fmt(r.mid)}` : `A partir de ${A.fmt(r.mid)}`;
  const loName = r.zero ? "Dia sem" : A.clock ? "Antes disso" : "Abaixo disso";
  const nights = lag || (A.night && B.night);
  a.hero = { v: r.level === "sim" ? "Tem relação" : r.level === "talvez" ? "Suspeito" : "Nada a ver", s: `${r.n} ${r.unit === "tanque" ? "tanques" : nights ? "noites" : "dias"} na conta` };
  const both = `com ${r.zero ? A.name : clobaHigh(A)}, ${clobaArt(B)} ${B.name} ${B.plural ? "dão" : "dá"} **${B.fmt(r.hi.b)}**; ${r.zero ? "sem" : "no resto"}, **${B.fmt(r.lo.b)}**`;
  a.say = r.level === "sim" ? `Tem sim! Quando ${clobaArt(A)} **${A.name}** ${clobaGoes(A, true)}, ${clobaArt(B)} **${B.name}** ${B.plural ? "costumam" : "costuma"} ${B.clock ? `ficar mais ${up ? "tarde" : "cedo"}` : up ? "subir" : "cair"} ${lag ? "na noite seguinte" : "junto"}. ${clobaCap(both)}.`
    : r.level === "talvez" ? `Tem um cheirinho de relação, mas ainda pode ser sorte. ${clobaCap(both)}.`
      : `Até aqui, uma coisa não liga pra outra. ${clobaCap(both)}.`;
  a.pair = [{ l: hiName, v: B.clock || r.hi.b < 0 || r.lo.b < 0 ? null : r.hi.b, f: B.fmt(r.hi.b), s: `${r.hi.n}x`, on: true }, { l: loName, v: B.clock || r.hi.b < 0 || r.lo.b < 0 ? null : r.lo.b, f: B.fmt(r.lo.b), s: `${r.lo.n}x` }];
  a.pairTitle = clobaCap(B.name);
  a.chart = { type: "dots", pts: r.pairs.map((x) => ({ x: x.a, y: x.b, t: x.t, f: `${A.fmt(x.a)} e ${B.fmt(x.b)}` })), xName: A.name, yName: B.name, xf: A.fmt, yf: B.fmt, trend: r.level === "sim" };
  if (r.fuel) a.notes.push(`Só comparei tanque de ${clobaFuelName(r.fuel)}, porque outro combustível muda o km/l sozinho.`);
  if (r.unit === "tanque") a.notes.push(`Cada ponto é um tanque: ${clobaArt(A)} ${A.name} é a média dos dias entre um tanque cheio e outro.`);
  if (lag) a.notes.push(`Comparei ${clobaArt(A)} ${A.name} de um dia com a noite logo depois dele.`);
  a.notes.push("Andar junto não prova que um causa o outro. É pista, não sentença.");
  clobaMates(cx, a, A, B, p, lag);
  a.quip = r.level === "sim" ? "Sherlock Cloba nunca dorme. 🕵️" : r.level === "talvez" ? "Pista fraca, mas eu tô de olho. 👀" : "Fui atrás do culpado e ele tinha álibi. 🕵️";
  return a;
}
// "dirigir com eficiência" não é só km/l: junta a folga contra o GPS e a velocidade
function clobaMates(cx, a, A, B, p, lag) {
  if (!B.mates) return;
  const rows = B.mates.map(clobaMetric).filter((m) => m && m.id !== A.id).map((m) => ({ m, r: clobaRelation(cx, A, m, clobaMakePeriod("last", cx.today, 180), lag) })).filter((x) => x.r.rho !== undefined);
  a.list = rows.map(({ m, r }) => ({ e: m.emoji, n: clobaCap(m.name), s: r.level === "sim" ? `${clobaGoes(m, r.rho > 0)} quando ${clobaArt(A)} ${A.name} ${clobaGoes(A, true)}` : r.level === "talvez" ? "só suspeita, ainda pode ser sorte" : "sem relação até aqui", q: `${A.name} x ${m.name}` }));
  if (a.list.length) a.listTitle = "E no volante, dia por dia";
}

/* ---------- "o que mexe com X?" ---------- */
function clobaFam(m) {
  if (m.night) return "sono";
  if (["passos", "pe", "ativas"].includes(m.id) || m.group === "work") return "move";
  return m.group || (m.agg === "last" ? "corpo" : m.id);
}
function clobaScan(cx, q) {
  const B = q.metrics[0];
  const p = B.spans ? clobaMakePeriod("all", cx.today) : q.period && clobaDays(q.period.from, q.period.to) >= 30 ? q.period : clobaMakePeriod("last", cx.today, 180);
  const a = { ...clobaBase(B, q, p), title: `O que mexe com ${B.name}` };
  let looked = 0;
  const found = [];
  CLOBA_METRICS.forEach((A) => {
    if (A.id === B.id || A.id === "nota" || A.spans || A.agg === "last" || !clobaFirst(cx, A)) return;
    if (clobaFam(A) === clobaFam(B) && !(B.id === "sono" && A.id === "deitar")) return;
    const lag = B.night && !A.night ? 1 : 0;
    const r = clobaRelation(cx, A, B, p, lag);
    if (r.rho === undefined) return;
    looked += 1;
    found.push({ A, r });
  });
  // um por família: passos, km e calorias queimadas contam a mesma história
  const fams = new Set();
  const real = found.sort((x, y) => y.r.z - x.r.z).filter((x) => x.r.z >= (B.spans ? CLOBA_SIGNAL : CLOBA_SCAN_SIGNAL)).filter((x) => { const f = clobaFam(x.A); if (fams.has(f)) return false; fams.add(f); return true; }).slice(0, 5);
  a.more = [];
  if (!looked) return { ...a, empty: true, say: `Ainda não tem dia suficiente de **${B.name}** junto com outros assuntos pra eu investigar.`, more: clobaMore(B, "", null).slice(0, 2) };
  a.hero = { v: `${real.length}`, s: real.length === 1 ? `pista em ${looked} assuntos` : `pistas em ${looked} assuntos` };
  if (!real.length) {
    a.say = `Fucei **${looked} assuntos** e nenhum mostrou relação forte com ${clobaArt(B)} ${B.name}. Melhor falar isso do que inventar.`;
    a.list = found.slice(0, 3).map(({ A }) => ({ e: A.emoji, n: clobaCap(A.name), s: "o mais perto, mas fraco", q: `${A.name} x ${B.name}` }));
  } else {
    a.say = `Quem mais anda junto com ${clobaArt(B)} **${B.name}** é ${clobaArt(real[0].A)} **${real[0].A.name}**: quando ${clobaGoes(real[0].A, true)}, ${clobaArt(B)} ${B.name} ${clobaGoes(B, real[0].r.rho > 0)}.`;
    a.list = real.map(({ A, r }) => ({ e: A.emoji, n: clobaCap(A.name), s: r.zero ? `com: ${B.fmt(r.hi.b)} · sem: ${B.fmt(r.lo.b)}` : A.clock ? `tarde: ${B.fmt(r.hi.b)} · cedo: ${B.fmt(r.lo.b)}` : `mais: ${B.fmt(r.hi.b)} · menos: ${B.fmt(r.lo.b)}`, r: Math.min(1, Math.abs(r.rho)), q: `${A.name} x ${B.name}` }));
  }
  a.listTitle = real.length ? "As pistas, da mais forte pra mais fraca" : "Os que chegaram mais perto";
  a.notes.push("Toca numa pista pra ver os pontos.", "Andar junto não prova que um causa o outro.");
  a.quip = real.length ? "Sherlock Cloba nunca dorme. 🕵️" : "Todo mundo com álibi. Suspeito. 🕵️";
  return a;
}

/* ---------- 🗺️ mapa de caloria x exercício ---------- */
function clobaHeat(cx, q, move) {
  const weeks = q.period ? Math.max(2, Math.min(9, Math.ceil(clobaDays(q.period.from, q.period.to) / 7))) : 5;
  const end = q.period ? q.period.to : cx.today;
  const from = tobaAddDays(clobaMonday(end), -7 * (weeks - 1));
  const p = { kind: "range", from, to: end, label: `${weeks} semanas` };
  const kcal = clobaMetric("kcal"), act = clobaMetric("ativas"), wk = clobaMetric("treino_kcal");
  const eat = clobaSeries(cx, kcal, p);
  let burn = clobaSeries(cx, act, p);
  const byWatch = burn.known.length >= 3;
  if (!byWatch) burn = clobaSeries(cx, wk, p);
  const a = { emoji: "🗺️", color: kcal.color, title: "Caloria x exercício", period: clobaPeriodText(p), href: "./TobaHealth/TobaHealth-Relogio.html", app: "Raio-X", tiles: [], notes: [], list: [], q,
    more: [{ t: "📉 Tô emagrecendo?", q: "tô emagrecendo?" }, { t: "🍽️ Só as calorias", q: "calorias comidas nos últimos 30 dias" }, { t: "🔥 Só o gasto", q: "calorias queimadas nos últimos 30 dias" }, { t: "🏆 Dia que mais comi", q: "recorde de calorias comidas" }] };
  if (!eat.known.length && !burn.known.length) return { ...a, empty: true, say: "Ainda não tem comida nem exercício anotado nessas semanas pra montar o mapa." };
  const E = new Map(eat.known.map((d) => [d.iso, d])), M = new Map(burn.known.map((d) => [d.iso, d]));
  const scale = (list) => { const v = list.map((d) => d.v).filter((x) => x > 0).sort((x, y) => x - y); return v.length ? { lo: v[0], hi: v[v.length - 1] } : null; };
  const se = scale(eat.fair), sm = scale(burn.fair);
  const lvl = (v, s) => (!s || !(v > 0) ? 0 : s.hi === s.lo ? 3 : 1 + Math.min(4, Math.max(0, Math.floor(((v - s.lo) / (s.hi - s.lo)) * 5))));
  const rows = [];
  for (let w = 0; w < weeks; w += 1) {
    rows.push(Array.from({ length: 7 }, (_, i) => {
      const iso = tobaAddDays(from, w * 7 + i);
      if (iso > cx.today) return null;
      const e = E.get(iso), m = M.get(iso);
      return { iso, e: e ? lvl(e.v, se) : 0, m: m ? lvl(m.v, sm) : 0, t: clobaShortDay(iso), f: `${e ? `comeu ${kcal.fmt(e.v)}${e.ok ? "" : iso === cx.today ? " até agora" : " (anotado pela metade)"}` : "sem comida anotada"} · ${m && m.v > 0 ? `queimou ${kcal.fmt(m.v)}` : byWatch ? "sem relógio" : "sem treino"}` };
    }));
  }
  a.chart = { type: "heat", rows };
  const trained = (iso) => (clobaWorkouts(cx)[iso] || []).length > 0;
  const on = eat.fair.filter((d) => trained(d.iso)), off = eat.fair.filter((d) => !trained(d.iso));
  const body = dietBody(cx.health, cx.today);
  const spend = dietSpend(cx.health, body, cx.today);
  const both = eat.fair.filter((d) => M.has(d.iso) && M.get(d.iso).ok);
  if (spend && byWatch && both.length >= 3) {
    const bal = clobaAvg(both.map((d) => d.v - (spend.bmr + M.get(d.iso).v) / 0.9));
    a.hero = { v: `${bal > 0 ? "+" : "−"}${clobaN(Math.abs(bal))} kcal`, s: bal > 0 ? "sobrando por dia" : "de déficit por dia" };
    a.say = bal < -50 ? `Na média tu come **${clobaN(-bal)} kcal a menos** do que gasta por dia. É assim que a balança desce.` : bal > 50 ? `Na média tu come **${clobaN(bal)} kcal a mais** do que gasta por dia.` : "Na média tu come quase igual ao que gasta. Peso parado é o esperado.";
    a.notes.push(`Gasto do dia = basal ${spend.src} + o que o relógio mediu. É estimativa. Contei ${both.length} dias com os dois.`);
  } else {
    a.say = "Em cima o que tu comeu, embaixo o que tu queimou. Quanto mais forte a cor, maior o número daquele dia.";
    a.notes.push("Pra dizer se sobra ou falta caloria, preciso de 3 dias com comida e relógio, e uma pesagem.");
  }
  if (on.length >= 2 && off.length >= 2) { a.tiles.push({ l: "Dia com treino", v: kcal.fmt(clobaAvg(on.map((d) => d.v))), s: `comeu, ${on.length} dias` }, { l: "Dia sem treino", v: kcal.fmt(clobaAvg(off.map((d) => d.v))), s: `comeu, ${off.length} dias` }); }
  if (eat.avg !== null) a.tiles.push({ l: "Comeu", v: kcal.fmt(eat.avg), s: "por dia" });
  if (burn.avg !== null) a.tiles.push({ l: byWatch ? "Queimou" : "Treinos", v: kcal.fmt(byWatch ? burn.avg : burn.sum), s: byWatch ? "se mexendo, por dia" : "no total" });
  if (eat.half) a.notes.push(`${eat.half} ${eat.half === 1 ? "dia anotado pela metade ficou" : "dias anotados pela metade ficaram"} fora das médias.`);
  a.quip = "Boca fechada não entra mosca, nem brigadeiro. 🍫";
  return a;
}

/* ---------------------------------------------------------------------
 * A porta de entrada
 * ------------------------------------------------------------------- */
function clobaUnknown(cx, q) {
  const topics = [["📋 Como foi minha semana?", "como foi minha semana?"], ["😴 Quanto dormi?", "quanto dormi nos últimos 7 dias"], ["💸 Onde mais gasto?", "onde eu mais gasto?"], ["🔮 O que tu sabe?", "o que você sabe responder?"]];
  return { emoji: "🤔", color: "var(--muted)", title: "Essa eu não peguei", period: "", tiles: [], list: [], unknown: true, q,
    say: "Não entendi essa, e **não vou inventar número**. Eu só sei o que tá nos teus apps do Toba. Tenta com o assunto e o período, tipo \"passos na semana passada\".",
    notes: ["Guardei a pergunta aqui no celular. Copia e me manda no chat, que eu aprendo."], more: topics.map(([t, x]) => ({ t, q: x })) };
}
function clobaAnswer(raw, cx, prev = null) {
  const q = clobaUnderstand(raw, cx, prev);
  if (!q.raw) return null;
  let a = null;
  if (!q.follow) {
    for (const s of CLOBA_SPECIALS) {
      if (!s.re.test(q.text) || (s.no && s.no.test(q.text)) || (q.cross && !s.cross) || (s.plain && q.metrics.length && !q.weak)) continue;
      a = s.fn(cx, q);
      if (a) break;
    }
  }
  if (!a && q.missing) {
    const eat = !q.metrics.some((m) => m.money);
    a = { ...clobaCard(eat ? "🍴" : "🧾", eat ? "var(--c-laranja)" : "var(--c-ouro)", eat ? "Não achei essa comida" : "Não achei esse gasto", eat ? "Ozemtoba" : "Gastos", eat ? CLOBA_LINKS.dieta : CLOBA_LINKS.gastos, q), empty: true,
      say: eat ? `Procurei **"${q.missing}"** no que tu anotou e não achei nenhuma vez.` : `Procurei **"${q.missing}"** nas compras e nas categorias e não achei nada.`,
      more: eat ? [{ t: "🍽️ Calorias da semana", q: "quantas calorias comi nos últimos 7 dias" }] : [{ t: "💸 Tudo do mês", q: "quanto gastei esse mês" }, { t: "🏷️ Onde gasto mais", q: "onde eu mais gasto?" }] };
  }
  if (!a && q.metrics.length) a = q.cross ? clobaCrossAnswer(cx, q) : q.scan ? clobaScan(cx, q) : clobaOne(cx, q);
  if (!a) a = clobaUnknown(cx, q);
  if (cx.broken.length) a.notes.push("Um dos teus bancos não abriu direito, então pode faltar coisa nessa conta.");
  return a;
}

/* Prateleiras de perguntas prontas (a tela mostra só o que tem dado; o teste confere que TODAS são entendidas) */
const CLOBA_SHELVES = [
  { e: "⭐", n: "Pro dia", c: "var(--c-ouro)", list: ["Quanto posso gastar hoje?", "O que falta fazer hoje?", "Quanto de caloria eu comi?", "Quanto tempo dormi nos últimos 7 dias?", "Como foi minha semana?", "Tô emagrecendo?"] },
  { e: "✍️", n: "Anotar", c: "var(--c-agua)", note: true, list: ["Tomei um whey agora", "Almocei o que tava no plano", "Comi 2 ovos e uma banana", "Comi 2 fatias de pizza ontem às 21h", "Tomei um copo de leite com whey"] },
  { e: "🔗", n: "Cruzar", c: "var(--c-roxo)", list: ["Tem relação do meu sono com dirigir com mais eficiência?", "Mapa de caloria x exercício", "O celular atrapalha meu sono?", "O que mexe com meu sono?", "O treino ajuda meu sono?", "Sono x gastos", "Stress x celular", "Passos x calorias comidas"] },
  { e: "😴", n: "Sono", c: "var(--c-anil)", list: ["Quanto tempo dormi nos últimos 7 dias?", "Que horas eu durmo?", "Que horas devo dormir hoje?", "Qual minha melhor noite de sono?", "Sono por dia da semana", "Quanto sono profundo eu tenho?"] },
  { e: "🍽️", n: "Comida", c: "var(--c-laranja)", list: ["Quanto de caloria eu comi?", "Quanta proteína comi essa semana?", "O que eu comi ontem?", "Quantas vezes saí da dieta?", "Bati a meta de proteína?", "O que tem pra jantar?"] },
  { e: "⚖️", n: "Corpo", c: "var(--c-lima)", list: ["Tô emagrecendo?", "Como tá minha gordura?", "Como foi minha semana?", "Quantos passos dei ontem?", "Meu batimento de repouso", "Meu stress na semana"] },
  { e: "🏋️", n: "Treino", c: "var(--c-coral)", list: ["Quantas vezes treinei esse mês?", "Quanto peso levantei esse mês?", "Qual músculo treinei mais?", "Quando foi a última vez que treinei?", "Quantos km pedalei esse mês?", "Recorde de flexões"] },
  { e: "💸", n: "Grana", c: "var(--c-ouro)", list: ["Quanto posso gastar hoje?", "Onde eu mais gasto?", "Gastei mais que mês passado?", "Qual foi minha maior compra?", "Quanto gastei com mercado?", "Como vai fechar o mês?", "Quanto tenho investido?"] },
  { e: "🚗", n: "Carro", c: "var(--c-azul)", list: ["Quanto de carro eu andei?", "Quantos km por litro meu carro faz?", "Etanol ou gasolina?", "Onde eu mais vou de carro?", "Quanto tempo passei no carro?", "Quanto gastei de combustível?"] },
  { e: "📱", n: "Celular", c: "var(--c-agua)", list: ["Quanto tempo fiquei no celular?", "Quantas vezes desbloqueei o celular ontem?", "Tempo de tela por dia da semana", "Celular x passos"] },
  { e: "✅", n: "Dia a dia", c: "var(--c-verde)", list: ["O que falta fazer hoje?", "O que tá atrasado?", "Próximos compromissos", "Alguma planta com sede?", "O que falta comprar?", "Pra onde eu vou hoje?", "Qual meu nível?"] },
];
// Só pergunta que tem resposta de verdade nos dados dessa pessoa
// A aba que combina com a resposta (pra "Mais perguntas" abrir no assunto)
const CLOBA_SHELF_OF = { "Raio-X": "Sono", "Boss do Sono": "Sono", Ozemtoba: "Comida", Pesagem: "Corpo", Treinos: "Treino", Gastos: "Grana", Investimentos: "Grana", "Toba Drive": "Carro", "Combustível": "Carro", "Toba Screen": "Celular", Rotina: "Dia a dia", Calendar: "Dia a dia", Garden: "Dia a dia" };
function clobaShelfAt(a) {
  const name = a.q && a.q.cross ? "Cruzar" : CLOBA_SHELF_OF[a.app];
  return Math.max(0, CLOBA_SHELVES.findIndex((s) => s.n === name));
}
function clobaShelf(cx, shelf) {
  if (shelf.note) return cx.diet.plan ? shelf.list.filter((t) => { const n = clobaNote(t, cx); return n && !n.done; }) : [];
  return clobaMemo(cx, `shelf:${shelf.n}`, () => shelf.list.filter((t) => { const a = clobaAnswer(t, cx); return a && !a.empty && !a.unknown && !a.thin; }));
}
