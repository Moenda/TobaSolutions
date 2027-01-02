/* =====================================================================
 * 🔮 Pergunte ao Cloba (v3.36) · perguntas com resposta própria
 * O que não é uma régua por dia: "tô emagrecendo?", cofre, tarefas de hoje, etanol, plantas...
 * Item = { re (texto sem acento), fn(cx, q) -> resposta ou null, no? (não vale se casar), cross? (vale mesmo cruzando) }
 * null = deixa pra conta normal. As regras são as mesmas funções que os apps usam. Só leitura.
 * ===================================================================== */
const clobaCard = (emoji, color, title, app, href, q, rest = {}) => ({ emoji, color, title, period: "", app, href, tiles: [], notes: [], list: [], more: [], q, ...rest });
const clobaKg = (v) => `${clobaN(Math.abs(v), 2)} kg`;
const clobaOf = (map, from, to) => Object.keys(map).filter((d) => d >= from && d <= to).sort().flatMap((d) => map[d]);
const clobaEventName = (e) => ({ e: e.emoji || "📌", n: e.name || "Evento", s: `${clobaShortDay(e.date)} · ${routineEventWhen(e)}`, v: "" });

/* ---------- 📉 tô emagrecendo? ---------- */
function clobaSlim(cx, q) {
  const body = dietBody(cx.health, cx.today);
  const a = clobaCard("📉", "var(--c-lima)", "Tô emagrecendo?", "Pesagem", CLOBA_LINKS.pesagem, q, { more: [{ t: "🥓 E a gordura?", q: "gordura do corpo nos últimos 90 dias" }, { t: "🗺️ Caloria x exercício", q: "mapa de caloria x exercício" }, { t: "🔍 O que mexe no peso?", q: "o que mexe com meu peso?" }] });
  if (!body) return { ...a, empty: true, say: "Sem pesagem não tem como saber, brother. Sobe na balança e anota que eu passo a acompanhar.", more: [] };
  const p = q.period && clobaDays(q.period.from, q.period.to) >= 10 ? q.period : clobaMakePeriod("last", cx.today, 28);
  const list = body.list.filter((w) => w.iso >= p.from && w.iso <= p.to);
  const span = list.length ? clobaDays(list[0].iso, list[list.length - 1].iso) - 1 : 0;
  a.period = clobaPeriodText(p);
  const m = clobaMetric("peso");
  a.chart = clobaLine((list.length > 1 ? list : body.list.slice(-20)).map((w) => ({ iso: w.iso, v: w.weight })), m);
  if (list.length < 3 || span < 10) {
    const two = body.list.slice(-2);
    a.empty = true;
    a.say = `Ainda não dá pra cravar. Pra separar gordura de água eu preciso de **3 pesagens em 10 dias ou mais**, e ${clobaIn(p)} tem ${list.length}.`;
    if (two.length === 2) a.tiles.push({ l: "Última", v: m.fmt(two[1].weight), s: clobaDm(two[1].iso) }, { l: "Antes dela", v: m.fmt(two[0].weight), s: clobaDm(two[0].iso) });
    a.notes.push("Uma pesagem só muda até 1 kg de água e comida, por isso não conto uma contra a outra.");
    return a;
  }
  const pace = dietSlope(list.map((w) => [dietDayNumber(w.iso), w.weight])) * 7;
  const first = list[0], last = list[list.length - 1];
  const down = pace <= -0.1, up = pace >= 0.1;
  const ago = watchMetricDayNum(cx.today) - watchMetricDayNum(last.iso);
  a.hero = { v: down ? "Sim!" : up ? "Não, subindo" : "Peso parado", s: `${pace > 0 ? "+" : pace < 0 ? "−" : ""}${clobaKg(pace)} por semana` };
  a.say = down ? `Tá sim! O ritmo é de **${clobaKg(pace)} a menos por semana**.` : up ? `Por enquanto não: o ritmo é de **${clobaKg(pace)} a mais por semana**.` : "Tá estável. O peso vai e volta, mas a linha tá reta.";
  a.chart = clobaLine(list.map((w) => ({ iso: w.iso, v: w.weight })), m, true);
  if (/\bquant[oa]s?\b/.test(q.text)) {
    a.say = a.say.replace(/^(?:Tá sim! |Por enquanto não: )(.)/, (x, c) => c.toUpperCase()); // "quantos kg perdi?": o total primeiro, o ritmo fica na frase
    const d = last.weight - first.weight;
    a.title = d <= 0 ? "Quanto perdi" : "Quanto ganhei";
    a.hero = { v: `${d > 0 ? "+" : d < 0 ? "−" : ""}${clobaKg(d)}`, s: `de ${clobaDm(first.iso)} a ${clobaDm(last.iso)}` };
  }
  a.tiles.push({ l: "Hoje", v: m.fmt(last.weight), s: ago ? `em ${clobaDm(last.iso)}` : "agora" });
  const fat = list.filter((w) => w.fat > 0);
  if (fat.length >= 2) {
    const f0 = fat[0], f1 = fat[fat.length - 1];
    const dFat = (f1.weight * f1.fat - f0.weight * f0.fat) / 100;
    const dLean = f1.weight - f0.weight - dFat;
    const sign = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${clobaN(Math.abs(v), 1)} kg`;
    a.tiles.push({ l: "De gordura", v: sign(dFat), s: `desde ${clobaDm(f0.iso)}` }, { l: "Massa magra", v: sign(dLean), s: "músculo, água, osso" });
    const lost = Math.min(0, dFat) + Math.min(0, dLean);
    if (down && dLean < -0.3 && dLean < dFat) a.say += " Só que saiu **mais massa magra que gordura**, então capricha na proteína e na força.";
    else if (down && dLean < -0.3 && dLean / lost > 1 / 3) a.say += ` Só que **${clobaN((dLean / lost) * 100)}% do que saiu foi massa magra**, então capricha na proteína e na força.`;
    else if (down && dFat < -0.2) a.say += " E a maior parte é gordura, que é o que interessa.";
    if (up && dLean > 0.3 && dFat <= 0.2) a.say += " Mas a gordura não subiu: o que entrou foi massa magra.";
  }
  const x = dietAnalysis(cx.diet, cx.health, { today: cx.today, kitchenDb: cx.kitchen });
  if (x.expected !== null) a.tiles.push({ l: "Pela comida", v: `${x.expected > 0 ? "+" : "−"}${clobaKg(x.expected)}`, s: "esperado por semana" });
  if (ago > 7) a.notes.push(`Tua última pesagem tem ${ago} dias. Uma nova deixa isso mais certeiro.`);
  a.notes.push(`Olhei a tendência de ${list.length} pesagens, não só a primeira contra a última.`);
  if (body.bmi && body.bmi < 18.5) a.notes.push("Teu peso já tá abaixo do saudável pra tua altura. Aqui o jogo não é perder mais: vale falar com um médico.");
  else if (down && -pace > body.weight * 0.01) a.notes.push("Tá rápido: passa de 1% do peso por semana. Vai com calma pra não perder músculo.");
  a.quip = body.bmi && body.bmi < 20 ? "Saúde primeiro, brother. 💚" : down ? "O Ozemtoba tá funcionando, monstro. 🔥" : up ? "Calma que balança mente mais que pescador. 🎣" : "Platô também é fase do jogo. 👊";
  return a;
}

/* ---------- 📋 como foi minha semana ---------- */
function clobaRecap(cx, q) {
  const p = q.period || (/\b(?:meu|do|o) dia\b/.test(q.text) ? clobaMakePeriod("day", cx.today, cx.today) : clobaMakePeriod("last", cx.today, 7));
  const before = clobaBefore(p, cx.today);
  const a = clobaCard("📋", "var(--c-agua)", "Teu resumo", "Toba", "index.html", q, { period: clobaPeriodText(p), listTitle: "Toca em um pra abrir" });
  let good = 0, bad = 0, seen = 0, big = null;
  ["sono", "passos", "treinos", "kcal", "proteina", "peso", "tela", "gasto", "carro_km", "tarefas", "roles"].forEach((id) => {
    const m = clobaMetric(id);
    const s = clobaSeries(cx, m, clobaFit(cx, m, p));
    if (!s.known.length || (m.zero && !s.sum)) return;
    const o = before ? clobaSeries(cx, m, before) : null;
    const useAvg = !m.zero && m.agg !== "last";
    const v = m.agg === "last" ? s.known[s.known.length - 1].v : useAvg ? s.avg : s.sum;
    const w = !o || !o.known.length || (m.zero && o.cut) ? null : m.agg === "last" ? o.known[o.known.length - 1].v : useAvg ? o.avg : o.sum;
    const d = p.from === p.to ? null : clobaDelta(m, v, w, "antes");
    // mudança pequena é a vida normal: aparece na linha, mas não conta como melhorou nem piorou
    if (d && d.dir && (d.size === null ? m.agg === "last" && Math.abs(v - w) < 0.3 : d.size < 10)) d.good = null;
    if (d) seen += 1;
    if (d && d.good !== null) d.good ? good++ : bad++;
    if (d && d.good !== null && d.size && (!big || d.size > big.size)) big = { n: m.name, t: d.t.replace(/ que antes$/, ""), size: d.size };
    a.list.push({ e: m.emoji, n: clobaCap(m.name), s: d ? (d.dir ? d.t : "igual a antes") : "", tone: d ? d.good : null, v: m.fmt(v) + (useAvg && p.from !== p.to ? ` /${m.unit || "dia"}` : ""), q: `${m.name} ${p.kind === "last" ? `nos ${p.label}` : p.label}` });
  });
  if (!a.list.length) return { ...a, empty: true, say: `Não achei nada anotado ${clobaIn(p)}.` };
  a.say = good || bad ? `${clobaCap(clobaIn(p))}: **${good}** ${good === 1 ? "coisa melhorou" : "coisas melhoraram"} e **${bad}** ${bad === 1 ? "piorou" : "pioraram"} contra o período de antes.${big ? ` O que mais mudou foi **${big.n}**: ${big.t}.` : ""}` : seen ? `${clobaCap(clobaIn(p))} foi tudo no mesmo ritmo de antes.` : `Olha o que rolou ${clobaIn(p)}.`;
  a.more = [{ t: "📅 Mês inteiro", q: "como foi meu mês?" }, { t: "📉 Tô emagrecendo?", q: "tô emagrecendo?" }, { t: "😴 Sono x celular", q: "o celular atrapalha meu sono?" }];
  a.quip = good > bad ? "Semana de respeito, monstro. 🔥" : bad > good ? "Semana de provação. A próxima é nossa. 👊" : "Empate técnico com a vida. 🤝";
  return a;
}

/* ---------- ✅ rotina e agenda ---------- */
function clobaToday(cx, q) {
  const a = clobaCard("✅", "var(--c-ouro)", "Tarefas de hoje", "Rotina", CLOBA_LINKS.rotina, q, { more: [{ t: "⏰ Atrasadas", q: "o que tá atrasado?" }, { t: "📆 Próximos eventos", q: "próximos compromissos" }] });
  const list = calcRoutineTodayList(cx.routine, cx.today);
  if (!list.length) return { ...a, empty: true, say: "Nenhuma tarefa marcada pra hoje. Folga ou esquecimento, tu que sabe. 😂" };
  const open = list.filter((t) => !t.done);
  a.hero = { v: open.length ? `Faltam ${open.length}` : "Zerou!", s: `${list.length - open.length} de ${list.length} feitas` };
  if (open.length === 1) a.hero.v = "Falta 1";
  a.meter = { l: "Hoje", v: `${list.length - open.length}`, of: `${list.length}`, r: (list.length - open.length) / list.length };
  a.say = open.length ? `Ainda falta: **${open.slice(0, 3).map((t) => t.name).join(", ")}**${open.length > 3 ? ` e mais ${open.length - 3}` : ""}.` : "Tudo feito por hoje. Pode deitar no sofá com a consciência limpa.";
  a.list = [...open, ...list.filter((t) => t.done)].slice(0, 12).map((t) => ({ e: t.emoji, n: t.name, s: t.time, v: t.done ? "✓ feita" : "" }));
  return a;
}
function clobaLate(cx, q) {
  const list = calcRoutineOverdueList(cx.routine, cx.today);
  const a = clobaCard("⏰", "var(--c-coral)", "Atrasadas", "Rotina", CLOBA_LINKS.rotina, q, { more: [{ t: "✅ E hoje?", q: "o que falta fazer hoje?" }] });
  if (!list.length) return { ...a, thin: !clobaList(cx.routine, "tasks").length, say: "Nada atrasado nos últimos 7 dias. **Limpo!**", hero: { v: "Zero", s: "atrasadas" }, quip: "Quem é esse ser humano organizado? 🧐" };
  a.hero = { v: `${list.length}`, s: list.length === 1 ? "atrasada" : "atrasadas" };
  a.say = `Tem **${list.length} ${list.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"}** que ainda ${list.length === 1 ? "dá" : "dão"} pra fazer.`;
  a.list = list.slice(0, 10).map((t) => ({ e: t.emoji, n: t.name, s: t.ago === 1 ? "de ontem" : `de ${t.ago} dias atrás` }));
  return a;
}
function clobaEvents(cx, q) {
  const wd = (/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)\b/.exec(q.text) || [])[1];
  const ahead = wd ? (CLOBA_WEEKDAYS.indexOf(wd) - new Date(`${cx.today}T12:00:00`).getDay() + 7) % 7 : 0;
  const tomorrow = /\bamanha\b/.test(q.text) || ahead === 1, today = /\bhoje\b/.test(q.text) || Boolean(wd && !ahead);
  const later = ahead > 1 ? tobaAddDays(cx.today, ahead) : ""; // "tenho algo sábado?"
  const when = later ? clobaCap(CLOBA_WEEKDAY_SHOW[CLOBA_WEEKDAYS.indexOf(wd)]) : tomorrow ? "Amanhã" : "Hoje";
  const a = clobaCard("📆", "var(--c-azul)", later ? `${when}, ${clobaDm(later)}` : tomorrow ? "Amanhã" : today ? "Hoje na agenda" : "Próximos compromissos", "Calendar", "./TobaRoutine/TobaRoutine-Calendar.html", q, { more: [{ t: "✅ Tarefas de hoje", q: "o que falta fazer hoje?" }] });
  if (tomorrow || today || later) {
    const iso = later || (tomorrow ? tobaAddDays(cx.today, 1) : cx.today);
    const ev = routineEventsOn(cx.routine, iso).map((x) => ({ ...clobaEventName(x.event), s: routineEventWhen(x.event) }));
    const tasks = tomorrow || later || /\bten?ho?\b/.test(q.text) ? calcRoutineTodayList(cx.routine, iso).filter((t) => !t.done).map((t) => ({ e: t.emoji, n: t.name, s: t.time || "tarefa" })) : [];
    a.list = [...ev, ...tasks].slice(0, 12);
    a.hero = { v: `${ev.length}`, s: ev.length === 1 ? "compromisso" : "compromissos" };
    a.say = ev.length ? `${when} tem **${ev.map((x) => x.n).join(", ")}**${tasks.length ? ` e ${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"} da rotina` : ""}.` : `Nenhum compromisso ${when.toLowerCase()}${tasks.length ? `, só ${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"} da rotina` : ""}.`;
    return a;
  }
  const list = routineUpcomingEvents(cx.routine, cx.now);
  if (!list.length) return { ...a, empty: true, say: "Teu Calendar tá vazio daqui pra frente. Bora marcar um churras? 🍖" };
  a.hero = { v: clobaCap(routineEventCountdown(list[0], cx.today)), s: list[0].name };
  a.say = `O próximo é **${list[0].name}**, ${routineEventCountdown(list[0], cx.today)}.`;
  a.list = list.slice(0, 8).map((e) => ({ ...clobaEventName(e), v: routineEventCountdown(e, cx.today) }));
  return a;
}

/* ---------- 💸 grana ---------- */
function clobaWallet(cx, q) {
  const s = calcBankMonthSummary(cx.bank, cx.now);
  const a = clobaCard("👛", "var(--c-ouro)", "Tua grana hoje", "Gastos", CLOBA_LINKS.gastos, q, { period: "esse mês", more: [{ t: "🏷️ Onde gasto mais?", q: "onde eu mais gasto?" }, { t: "📊 Contra o mês passado", q: "gastei mais que mês passado?" }, { t: "🧾 Maior compra", q: "qual foi minha maior compra?" }] });
  if (!s.baseDailyBudget) return { ...a, empty: true, say: "Falta tu me dizer o orçamento por dia lá no Gastos. Com ele eu digo quanto ainda pode." };
  const end = /\b(fechar|fecha|fim do mes|final do mes|vai sobrar|previsao|vou gastar)\b/.test(q.text);
  const vault = /\b(cofre|sobr\w*|economiz\w*|guardei)\b/.test(q.text) && !end;
  const over = s.sobraPrevista < 0;
  if (end) { a.hero = { v: clobaMoney(s.projecaoTotalMes), s: "previsão do mês" }; a.say = `Nesse ritmo tu fecha o mês gastando **${clobaMoney(s.projecaoTotalMes)}**: ${over ? `**${clobaMoney(-s.sobraPrevista)} acima** do orçamento` : `sobram **${clobaMoney(s.sobraPrevista)}** do orçamento`}.`; }
  else if (vault) { a.hero = { v: clobaMoney(s.vaultBalance), s: "no cofre do mês" }; a.say = s.vaultBalance >= 0 ? `Até hoje tão sobrando **${clobaMoney(s.vaultBalance)}** do orçamento.` : `O cofre tá furado em **${clobaMoney(-s.vaultBalance)}** até hoje.`; }
  else { a.hero = { v: clobaMoney(s.todayAvailable), s: "livre hoje" }; a.say = s.todayAvailable > 0 ? `Hoje tu ainda pode gastar **${clobaMoney(s.todayAvailable)}**.` : `Hoje já era: passou **${clobaMoney(-s.todayAvailable)}**.${s.recoveryDays ? ` Com ${s.recoveryDays} ${s.recoveryDays === 1 ? "dia" : "dias"} sem gastar volta pro azul.` : ""}`; }
  a.tiles = [{ l: "Livre hoje", v: clobaMoney(s.todayAvailable), s: "" }, { l: "Cofre", v: clobaMoney(s.vaultBalance), s: "até hoje" }, { l: "Gasto do mês", v: clobaMoney(s.totalMonthlySpent), s: `de ${clobaMoney(s.grossMonthlyBudget)}` }, { l: "Deve fechar em", v: clobaMoney(s.projecaoTotalMes), s: "nesse ritmo" }];
  if (s.grossMonthlyBudget) a.meter = { l: "Mês", v: clobaMoney(s.totalMonthlySpent), of: clobaMoney(s.grossMonthlyBudget), r: s.totalMonthlySpent / s.grossMonthlyBudget, down: true };
  a.quip = clobaPick(over || s.todayAvailable < 0 ? CLOBA_QUIPS.money.bad : CLOBA_QUIPS.money.good, q.raw);
  return a;
}
function clobaTopCats(cx, q) {
  const p = q.period || clobaMakePeriod("month", cx.today, cx.today.slice(0, 7));
  const list = clobaOf(clobaBuys(cx), p.from, p.to).map((t) => ({ c: clobaCat(t.category), v: Number(t.amount) || 0 }));
  if (p.kind === "month") calcBankActiveInstallments(cx.bank, p.month).forEach((x) => list.push({ c: clobaCat(x.category), v: x.amount }));
  const a = clobaCard("🏷️", "var(--c-ouro)", "Pra onde vai a grana", "Gastos", CLOBA_LINKS.gastos, q, { period: clobaPeriodText(p), more: [{ t: "🧾 Maior compra", q: "qual foi minha maior compra?" }, { t: "📅 Dia que mais gasto", q: "gastos por dia da semana" }] });
  const cats = {};
  list.forEach(({ c, v }) => { cats[c.name] = cats[c.name] || { c, v: 0, n: 0 }; cats[c.name].v += v; cats[c.name].n += 1; });
  const rank = Object.values(cats).sort((x, y) => y.v - x.v);
  if (!rank.length) return { ...a, empty: true, say: `Nenhum gasto ${clobaIn(p)}. Ou tu virou monge ou esqueceu de anotar.` };
  const total = clobaSum(rank, (r) => r.v);
  a.hero = { v: clobaCap(rank[0].c.name), s: `${clobaN((rank[0].v / total) * 100)}% do que gastou` };
  a.say = `Quem mais come tua grana é **${rank[0].c.name}**: **${clobaMoney(rank[0].v)}** ${clobaIn(p)}.`;
  a.list = rank.slice(0, 8).map((r) => ({ e: r.c.emoji, n: clobaCap(r.c.name), s: `${r.n}x`, v: clobaMoney(r.v), r: r.v / rank[0].v, q: `quanto gastei com ${r.c.name}` }));
  a.notes.push(p.kind === "month" ? "Tem parcela junto. Conta fixa fica de fora." : "Só o que foi à vista.");
  a.quip = clobaPick(CLOBA_QUIPS.money.any, q.raw);
  return a;
}
function clobaBigBuys(cx, q) {
  const p = q.period || clobaMakePeriod("all", cx.today);
  const list = clobaOf(clobaBuys(cx), p.from, p.to).sort((x, y) => y.amount - x.amount).slice(0, 5);
  const a = clobaCard("🧾", "var(--c-ouro)", "Maiores compras", "Gastos", CLOBA_LINKS.gastos, q, { period: clobaPeriodText(p), more: [{ t: "🏷️ Onde gasto mais?", q: "onde eu mais gasto?" }] });
  if (!list.length) return { ...a, empty: true, say: `Nenhuma compra ${clobaIn(p)}.` };
  a.hero = { v: clobaMoney(list[0].amount), s: list[0].description || "Gasto" };
  a.say = `A maior facada foi **${list[0].description || "um gasto"}**: **${clobaMoney(list[0].amount)}** em ${isoToBrDate(list[0].date)}.`;
  a.list = list.map((t) => ({ e: clobaCat(t.category).emoji, n: t.description || "Gasto", s: isoToBrDate(t.date), v: clobaMoney(t.amount), r: t.amount / list[0].amount }));
  a.notes.push("Só compra à vista. As parceladas eu conto em \"minhas parcelas\".");
  return a;
}
function clobaBills(cx, q) {
  const key = cx.today.slice(0, 7);
  const inst = calcBankActiveInstallments(cx.bank, key), fixed = (cx.bank.config || {}).fixedExpenses || [];
  const onlyFixed = /\bfix[oa]s?\b/.test(q.text) && !/parcel/.test(q.text), onlyInst = /parcel/.test(q.text) && !/\bfix/.test(q.text);
  const a = clobaCard("🧾", "var(--c-ouro)", onlyFixed ? "Contas fixas" : onlyInst ? "Tuas parcelas" : "Parcelas e contas fixas", "Gastos", CLOBA_LINKS.gastos, q, { period: "esse mês", more: [{ t: "👛 Livre hoje", q: "quanto posso gastar hoje?" }] });
  const rows = [...(onlyFixed ? [] : inst.map((x) => ({ e: clobaCat(x.category).emoji, n: x.description || "Parcela", s: `${x.currentParcel} de ${x.totalInstallments}`, x: x.amount }))), ...(onlyInst ? [] : fixed.map((x) => ({ e: "📌", n: x.name || "Conta fixa", s: "todo mês", x: Number(x.amount) || 0 })))].sort((x, y) => y.x - x.x);
  if (!rows.length) return { ...a, empty: true, say: `Nenhuma ${onlyFixed ? "conta fixa" : "parcela"} esse mês. Que sonho.` };
  const total = clobaSum(rows, (r) => r.x);
  a.hero = { v: clobaMoney(total), s: "esse mês" };
  a.say = `Esse mês já sai comprometido com **${clobaMoney(total)}** em ${rows.length} ${rows.length === 1 ? "conta" : "contas"}.`;
  a.list = rows.slice(0, 10).map((r) => ({ ...r, v: clobaMoney(r.x), r: r.x / rows[0].x }));
  if (!onlyFixed && inst.length) a.tiles.push({ l: "Ainda falta pagar", v: clobaMoney(clobaSum(inst, (x) => x.amount * (x.totalInstallments - x.currentParcel + 1))), s: "de parcela, contando esse mês" });
  return a;
}
function clobaInvest(cx, q) {
  const funds = clobaList(cx.bank, "investmentFunds").filter((f) => !f.isFinished);
  const a = clobaCard("📈", "var(--c-verde)", "Teus investimentos", "Investimentos", "./TobaBank/TobaBank-Investimento.html", q, { more: [{ t: "👛 E a grana do mês?", q: "quanto sobrou esse mês?" }] });
  if (!funds.length) return { ...a, empty: true, say: "Nenhum investimento ativo por aqui ainda." };
  const rows = funds.map((f) => ({ f, v: fundBalance(f), s: f.isCofrinho ? null : getFundStats(f) })).sort((x, y) => y.v - x.v);
  const total = clobaSum(rows, (r) => r.v);
  const profit = clobaSum(rows, (r) => (r.s ? r.s.profit : clobaSum(r.f.withdrawals, (w) => w.amount)));
  a.hero = { v: clobaMoney(total), s: "guardado" };
  a.say = `Tu tem **${clobaMoney(total)}** guardado, e já rendeu **${clobaMoney(profit)}**.`;
  a.list = rows.slice(0, 8).map((r) => ({ e: r.f.isCofrinho ? "🐷" : "📈", n: r.f.name || "Investimento", s: r.s ? `rendeu ${clobaMoney(r.s.profit)}` : "cofrinho", v: clobaMoney(r.v), r: total ? r.v / rows[0].v : 0 }));
  a.notes.push("Vale o último saldo que tu anotou em cada um, antes do imposto.");
  a.quip = "Nunca foi sorte. Foi juros compostos. 🙏";
  return a;
}

/* ---------- 🚗 carro ---------- */
function clobaCarTalk(cx, q) {
  const s = calcRacingSummary(cx.racing, cx.now);
  const a = clobaCard("⛽", "var(--c-agua)", "O carango", "Combustível", CLOBA_LINKS.tanque, q, { more: [{ t: "⛽ Km por litro", q: "km por litro" }, { t: "💸 Gasto no posto", q: "gasto com combustível esse mês" }, { t: "😴 Sono x km/l", q: "tem relação do meu sono com dirigir com mais eficiência?" }] });
  if (!s.count) return { ...a, empty: true, say: "Ainda não tem abastecimento anotado, então não tenho o que contar do carro.", more: [] };
  if (/etanol|alcool|gasolina ou|compensa/.test(q.text) && /\bou\b|compensa|melhor|vale/.test(q.text)) {
    a.title = "Etanol ou gasolina?"; a.emoji = "🌽";
    if (!s.ethanol) return { ...a, empty: true, say: "Falta o preço da gasolina de algum abastecimento pra eu fazer essa conta." };
    const e = s.ethanol;
    a.hero = e.worth === null ? { v: `Até ${clobaMoney(e.breakEven)}`, s: "etanol compensa" } : { v: e.worth ? "Etanol" : "Gasolina", s: "nos últimos preços" };
    a.say = `Com a gasolina a ${clobaMoney(e.gasPrice)}, etanol compensa até **${clobaMoney(e.breakEven)}** o litro.${e.worth === null ? "" : ` O último que tu pagou foi ${clobaMoney(e.ethanolPrice)}, então **${e.worth ? "vai de etanol" : "vai de gasolina"}**.`}`;
    a.notes.push(e.own ? `Usei o rendimento do teu carro: com etanol ele faz ${clobaN(e.ratio * 100)}% do que faz com gasolina.` : "Usei a regra dos 70%. Com tanque cheio dos dois combustíveis eu uso a conta do teu carro.");
    return a;
  }
  if (/autonomia|roda ainda|tanque cheio|quantos km (?:da|faz)/.test(q.text)) {
    if (!s.rangeKm) return { ...a, empty: true, say: "Me falta o tamanho do tanque (na ⚙️ do Racing) ou dois tanques cheios pra medir o km/l." };
    a.title = "Autonomia"; a.hero = { v: `${clobaN(s.rangeKm)} km`, s: "com tanque cheio" };
    a.say = `Tanque cheio de ${clobaN(s.tank)} litros dá uns **${clobaN(s.rangeKm)} km** no teu ritmo.`;
    return a;
  }
  if (/custo|custa|por km|cada km/.test(q.text)) {
    if (!s.costPerKm) return { ...a, empty: true, say: "Pra custo por km eu preciso de dois tanques cheios com preço." };
    a.title = "Custo por km"; a.hero = { v: clobaMoney(s.costPerKm), s: "por km" };
    a.say = `Cada km rodado te custa **${clobaMoney(s.costPerKm)}** de combustível. Cem km dão ${clobaMoney(s.costPerKm * 100)}.`;
    return a;
  }
  const f = s.lastFill;
  a.title = "Último abastecimento"; a.hero = { v: s.lastFillDaysAgo === 0 ? "Hoje" : s.lastFillDaysAgo === 1 ? "Ontem" : `${s.lastFillDaysAgo} dias`, s: s.lastFillDaysAgo > 1 ? `atrás, ${clobaShortDay(f.date)}` : clobaShortDay(f.date) };
  a.say = `Tu abasteceu em **${isoToBrDate(f.date)}**: ${clobaN(f.liters, 1)} litros de ${clobaFuelName(f.fuel || "gasolina")}${f.price ? ` a ${clobaMoney(f.price)}` : ""}.`;
  a.tiles.push({ l: "Total", v: clobaMoney(f.total), s: "" });
  return a;
}
function clobaTripsTalk(cx, q) {
  const p = q.period || clobaMakePeriod("all", cx.today);
  const list = clobaOf(clobaTrips(cx), p.from, p.to);
  const a = clobaCard("🧭", "var(--c-azul)", "Tuas viagens", "Toba Drive", "./TobaRacing/TobaDrive/TobaDrive.html", q, { period: clobaPeriodText(p), more: [{ t: "🚗 Km no mês", q: "quanto andei de carro esse mês" }, { t: "🚦 Horas no volante", q: "tempo no carro esse mês" }] });
  if (!list.length) return { ...a, empty: true, say: `Nenhuma viagem do Toba Drive ${clobaIn(p)}.` };
  if (/\b(maior|longa|longe|recorde)\b/.test(q.text)) {
    const top = [...list].sort((x, y) => (Number(y.km) || 0) - (Number(x.km) || 0)).slice(0, 5);
    a.title = "Maior viagem"; a.hero = { v: `${clobaN(top[0].km, 1)} km`, s: top[0].name || "sem nome" };
    a.say = `A mais longa foi até **${top[0].name || "um lugar sem nome"}**, em ${isoToBrDate(top[0].date)}: **${clobaN(top[0].km, 1)} km**.`;
    a.list = top.map((t) => ({ e: "🚗", n: t.name || "Sem nome", s: isoToBrDate(t.date), v: `${clobaN(t.km, 1)} km`, r: t.km / top[0].km }));
    return a;
  }
  const by = {};
  list.forEach((t) => { const k = t.name || "Sem nome"; by[k] = by[k] || { n: 0, km: 0 }; by[k].n += 1; by[k].km += Number(t.km) || 0; });
  const rank = Object.entries(by).sort((x, y) => y[1].n - x[1].n || y[1].km - x[1].km).slice(0, 6);
  a.title = "Pra onde tu mais vai"; a.hero = { v: `${rank[0][1].n}x`, s: rank[0][0] };
  a.say = `Teu destino campeão é **${rank[0][0]}**, com **${rank[0][1].n}** ${rank[0][1].n === 1 ? "ida" : "idas"}.`;
  a.list = rank.map(([n, x]) => ({ e: "📍", n, s: `${clobaN(x.km, 1)} km no total`, v: `${x.n}x`, r: x.n / rank[0][1].n }));
  return a;
}

/* ---------- 🍽️ comida ---------- */
function clobaAte(cx, q) {
  const iso = q.period && q.period.from === q.period.to ? q.period.to : cx.today;
  const d = clobaDiet(cx, iso);
  const a = clobaCard("🍽️", "var(--c-laranja)", "O que tu comeu", "Ozemtoba", "./TobaDiet/TobaDiet-Index.html", q, { period: clobaPeriodText(clobaMakePeriod("day", cx.today, iso)), more: [{ t: "🔥 Semana de calorias", q: "quantas calorias comi nos últimos 7 dias" }, { t: "🥩 Proteína", q: "quanta proteína comi nos últimos 7 dias" }] });
  const log = d.log.filter((l) => l.status !== "skip");
  if (!log.length) return { ...a, empty: true, say: "Nada anotado nesse dia. Ou foi jejum ou foi preguiça. 😂" };
  a.hero = { v: `${clobaN(d.eaten.kcal)} kcal`, s: d.goal.kcal ? `de ${clobaN(d.goal.kcal)}` : "no total" };
  a.say = `Foram **${log.length} ${log.length === 1 ? "refeição" : "refeições"}**, com **${clobaN(d.eaten.kcal)} kcal** e ${clobaN(d.eaten.p)} g de proteína.`;
  if (d.goal.kcal) a.meter = { l: "Calorias", v: clobaN(d.eaten.kcal), of: `${clobaN(d.goal.kcal)} kcal`, r: d.eaten.kcal / d.goal.kcal, down: true };
  a.list = log.map((l) => { const items = (Array.isArray(l.items) ? l.items : []).map((i) => i && i.n).filter(Boolean); return { e: l.off ? "🍕" : "🍴", n: l.name || items[0] || "Refeição", s: [l.time, items.slice(0, 4).join(", ")].filter(Boolean).join(" · "), v: l.pending ? "contando" : clobaPos(l.kcal) ? `${clobaN(l.kcal)} kcal` : "" }; });
  if (d.pending.length) a.notes.push(`${d.pending.length} ${d.pending.length === 1 ? "refeição tá esperando" : "refeições tão esperando"} a conta, então o total ainda sobe.`);
  return a;
}
function clobaDinner(cx, q) {
  const s = calcKitchenSummary(cx.kitchen, cx.today);
  const next = clobaDiet(cx, cx.today).open.map((x) => ({ e: "🍽️", n: x.slot.name || "Refeição", s: x.slot.time || "", v: x.totals.kcal ? `${clobaN(x.totals.kcal)} kcal` : "" }));
  const a = clobaCard("🍳", "var(--c-coral)", "O que tem pra comer", "Semana", "./TobaKitchen/TobaKitchen-Semana.html", q, { period: "hoje", more: [{ t: "🛒 Lista de compras", q: "o que falta comprar?" }] });
  a.list = [...s.todayPlan.map((r) => ({ e: r.emoji || "🍳", n: r.name, s: "na programação da semana" })), ...next];
  if (!a.list.length) return { ...a, empty: true, say: "Nada programado pra hoje. O destino te chama pro ovo mexido. 🍳" };
  a.say = s.todayPlan.length ? `Hoje a cozinha manda **${s.todayPlan.map((r) => r.name).join(" e ")}**.` : `No plano ainda ${next.length === 1 ? "falta" : "faltam"} **${next.map((x) => x.n).join(", ")}**.`;
  return a;
}
function clobaShop(cx, q) {
  const monday = kitchenWeekMonday(cx.today);
  const n = kitchenShoppingPending(cx.kitchen, monday);
  const a = clobaCard("🛒", "var(--c-verde)", "Lista de compras", "Compras", "./TobaKitchen/TobaKitchen-Compras.html", q, { period: "essa semana", more: [{ t: "🍳 O que tem pra comer?", q: "o que tem pra jantar?" }] });
  if (!n) return { ...a, thin: true, hero: { v: "Zerada", s: "nada pra pegar" }, say: "A lista da semana tá limpa. **Nada pra comprar.**" };
  const checked = new Set((((cx.kitchen.shopping || {})[monday] || {}).checked) || []);
  a.hero = { v: `${n}`, s: n === 1 ? "item faltando" : "itens faltando" };
  a.say = `Ainda ${n === 1 ? "falta" : "faltam"} **${n} ${n === 1 ? "item" : "itens"}** pra pegar no mercado.`;
  a.list = kitchenShoppingList(cx.kitchen, monday).buy.flatMap((g) => g.items).filter((i) => (i.extra ? !i.checked : !checked.has(i.key))).slice(0, 12).map((i) => ({ e: (i.info && i.info.emoji) || "🛒", n: (i.info && i.info.name) || "Item" }));
  return a;
}

/* ---------- 🪴 📍 🎮 o resto ---------- */
function clobaPlants(cx, q) {
  const s = gardenSummary(cx.routine, cx.today);
  const a = clobaCard("🪴", "var(--c-verde)", "Tuas plantas", "Garden", "./TobaRoutine/TobaRoutine-Garden.html", q);
  if (!s.total) return { ...a, empty: true, say: "Teu Garden ainda não tem planta. Adota uma suculenta que ela perdoa tudo. 🌵" };
  const row = (x, v) => ({ e: x.plant.emoji || "🪴", n: x.plant.name || "Planta", v });
  a.hero = s.water.length ? { v: `${s.water.length}`, s: "com sede hoje" } : { v: "Ninguém", s: "com sede hoje" };
  a.say = s.water.length ? `Hoje tem que regar **${s.water.map((x) => x.plant.name).join(", ")}**.` : `Ninguém precisa de água hoje.${s.soon.length ? ` Amanhã é a vez de **${s.soon.map((x) => x.plant.name).join(", ")}**.` : ""}`;
  a.list = [...s.water.map((x) => row(x, "regar hoje")), ...s.rain.map((x) => row(x, "vem chuva")), ...s.soon.map((x) => row(x, "amanhã"))].slice(0, 10);
  if (s.check.length) a.notes.push(`${s.check.length} ${s.check.length === 1 ? "planta nunca teve" : "plantas nunca tiveram"} rega anotada, então não sei delas.`);
  return a;
}
function clobaGo(cx, q) {
  const db = turismSafeDb(cx.turism);
  const list = placesSuggestOrder(placesWanted(db), { day: watchMetricDayNum(cx.today) });
  const a = clobaCard("📍", "var(--c-rosa)", "Bora pra onde?", "Toba Places", CLOBA_LINKS.places, q, { more: [{ t: "📍 Lugares que já fui", q: "lugares que visitei desde sempre" }] });
  if (!list.length) return { ...a, empty: true, say: "Tua lista de lugares pra ir tá vazia. Enche o Places que eu escolho por ti." };
  a.hero = { v: list[0].name || "Um lugar aí", s: "meu palpite de hoje" };
  a.say = `Hoje eu iria no **${list[0].name || "primeiro da lista"}**.${list.length > 1 ? " Se não rolar, tem mais aqui embaixo." : ""}`;
  a.list = list.slice(0, 5).map((p) => ({ e: "📍", n: p.name || "Lugar", s: ((db.lists.find((l) => l.id === p.listId) || {}).name) || "" }));
  a.quip = `${list.length} ${list.length === 1 ? "lugar" : "lugares"} na fila. O sofá que lute. 🛋️`;
  return a;
}
function clobaPlayer(cx, q) {
  const s = typeof computePlayer === "function" ? computePlayer({ today: cx.now }) : null;
  const a = clobaCard("🎮", "var(--c-roxo)", "Teu jogador", "Perfil", "Toba-Perfil.html", q, { more: [{ t: "📋 Resumo da semana", q: "como foi minha semana?" }] });
  if (!s || !s.ok) return { ...a, empty: true, say: "Não consegui ler teu perfil agora. Abre ele direto que lá tem tudo." };
  const got = s.unlockedIds.size;
  a.thin = !s.xp;
  a.hero = { v: `Nível ${s.level}`, s: s.title ? `${s.title.icon} ${s.title.name}` : "" };
  a.say = `Tu tá no **nível ${s.level}**, com **${clobaN(s.xp)} XP** e **${got} de ${s.achievements.length}** conquistas.`;
  a.tiles = [{ l: "XP", v: clobaN(s.xp), s: "no total" }, { l: "Conquistas", v: `${got}`, s: `de ${s.achievements.length}` }];
  const events = s.events.filter((e) => e.date >= tobaAddDays(cx.today, -6));
  if (events.length) a.tiles.push({ l: "XP da semana", v: clobaN(clobaSum(events, (e) => e.xp)), s: "7 dias" });
  if (/\bxp\b/.test(q.text) && /\bsemana|7 dias\b/.test(q.text) && events.length) { const xp = clobaN(clobaSum(events, (e) => e.xp)); a.hero = { v: `${xp} XP`, s: "em 7 dias" }; a.say = `Tu ganhou **${xp} XP** nos últimos 7 dias e tá no **nível ${s.level}**.`; }
  a.quip = "Nunca foi sorte, Cloba. Nunca foi sorte. 🙏";
  return a;
}
/* ---------- v3.53: perguntas de todo dia que ele não sabia ---------- */
// "quanto falta de proteína hoje?", "quantas calorias posso comer?"
function clobaLeft(cx, q) {
  const m = q.metrics[0];
  if (!m || !["kcal", "proteina", "passos", "ativas"].includes(m.id) || (q.period && q.period.from !== cx.today)) return null;
  const goal = clobaPos(m.goal(cx, cx.today));
  if (!goal) return null;
  const now = m.day(cx, cx.today) || 0, left = goal - now;
  const a = clobaCard(m.emoji, m.color, `${clobaCap(m.name)} de hoje`, m.app, m.href, q, { more: [{ t: "📅 Últimos 7 dias", q: `${m.name} nos últimos 7 dias` }] });
  a.meter = { l: "Até agora", v: m.fmt(now), of: m.fmt(goal), r: now / goal, down: m.id === "kcal" };
  a.hero = { v: m.fmt(Math.abs(left)), s: left > 0 ? "até a meta" : "além da meta" };
  a.say = left > 0 ? `${m.id === "kcal" ? "Ainda cabem" : "Faltam"} **${m.fmt(left)}** pra fechar a meta de hoje.` : m.id === "kcal" ? `Hoje já passou **${m.fmt(-left)}** da meta. Um dia não muda nada, segue o plano.` : "Meta de hoje **batida**!";
  return a;
}
// "quando chego em 75 kg?"
function clobaTarget(cx, q) {
  const goal = Number((/\b(\d{2,3})(?: ?(?:kg|quilos?))\b/.exec(q.text) || [])[1]);
  const body = dietBody(cx.health, cx.today);
  if (!goal || !body) return null;
  const a = clobaCard("🎯", "var(--c-lima)", `Rumo aos ${goal} kg`, "Pesagem", CLOBA_LINKS.pesagem, q, { more: [{ t: "📉 Tô emagrecendo?", q: "tô emagrecendo?" }] });
  const diff = goal - body.weight;
  if (Math.abs(diff) < 0.1) return { ...a, hero: { v: "Chegou!", s: `${clobaN(body.weight, 2)} kg` }, say: "Tu já tá lá. **Meta batida.** 👊" };
  a.hero = { v: clobaKg(diff), s: diff < 0 ? "a menos" : "a mais" };
  a.say = `Tu tá com **${clobaN(body.weight, 2)} kg**, então ${diff < 0 ? "faltam" : "falta ganhar"} **${clobaKg(diff)}**.`;
  const bmi = body.bmi ? (body.bmi / body.weight) * goal : null;
  if (bmi && bmi < 18.5) { a.say += " Só que esse peso fica **abaixo do saudável** pra tua altura. Esse plano eu não faço, vale conversar com um médico."; a.quip = "Saúde primeiro, brother. 💚"; return a; }
  const list = body.list.filter((w) => w.iso >= tobaAddDays(cx.today, -27));
  const pace = list.length >= 3 && clobaDays(list[0].iso, list[list.length - 1].iso) > 10 ? dietSlope(list.map((w) => [dietDayNumber(w.iso), w.weight])) * 7 : 0;
  const weeks = pace ? diff / pace : 0;
  if (weeks > 0 && Math.abs(pace) >= 0.1 && weeks <= 104) { a.tiles.push({ l: "Teu ritmo", v: `${pace > 0 ? "+" : "−"}${clobaKg(pace)}`, s: "por semana" }, { l: "Chega em", v: weeks < 1.5 ? "1 semana" : `${clobaN(weeks)} semanas`, s: `perto de ${isoToBrDate(tobaAddDays(cx.today, Math.round(weeks * 7)))}` }); a.notes.push("É o ritmo das últimas 4 semanas esticado. Peso não anda em linha reta, então é só uma ideia."); }
  else a.notes.push(pace ? "No ritmo de agora não dá pra prever a data: o peso tá parado ou indo pro outro lado." : "Pra dar uma data eu preciso de 3 pesagens em 10 dias ou mais.");
  return a;
}
function clobaRankCard(a, rank, fmt, say) {
  a.hero = { v: rank[0].n, s: fmt(rank[0].v) };
  a.say = say;
  a.list = rank.slice(0, 8).map((r) => ({ e: r.e, n: r.n, v: fmt(r.v), r: r.v / rank[0].v, ...(r.q ? { q: r.q } : {}) }));
  return a;
}
function clobaTopApps(cx, q) {
  const p = q.period || clobaMakePeriod("last", cx.today, 7);
  const a = clobaCard("📱", "var(--c-anil)", "Apps que mais uso", "Toba Screen", CLOBA_LINKS.tela, q, { period: clobaPeriodText(p), more: [{ t: "📱 Tempo total", q: "quanto tempo fiquei no celular nos últimos 7 dias" }] });
  const names = (cx.health.screen && cx.health.screen.apps) || {}, sum = {};
  Object.entries(screenMetricDays(cx.health)).filter(([d]) => d >= p.from && d <= p.to).forEach(([, x]) => Object.entries((x && x.a) || {}).forEach(([k, s]) => { sum[k] = (sum[k] || 0) + (Number(s) || 0) / 60; }));
  const rank = Object.entries(sum).filter(([, v]) => v >= 1).map(([k, v]) => { const n = (names[k] && names[k].n) || k; return { e: "📱", n, v, q: names[k] ? `quanto tempo no ${n}` : "" }; }).sort((x, y) => y.v - x.v);
  if (!rank.length) return { ...a, empty: true, say: `Não tenho tempo de tela ${clobaIn(p)}.` };
  return clobaRankCard(a, rank, clobaTime, `O campeão é **${rank[0].n}**, com **${clobaTime(rank[0].v)}** ${clobaIn(p)}.`);
}
function clobaTopFoods(cx, q) {
  const p = q.period || clobaMakePeriod("last", cx.today, 30);
  const a = clobaCard("🍽️", "var(--c-laranja)", "O que tu mais come", "Ozemtoba", CLOBA_LINKS.dieta, q, { period: clobaPeriodText(p), more: [{ t: "🔥 Calorias", q: "quantas calorias comi nos últimos 7 dias" }] });
  const sum = {};
  clobaOf(clobaMeals(cx), p.from, p.to).filter((l) => l.status !== "skip").forEach((l) => { const seen = new Set(); clobaList(l, "items").forEach((i) => { const k = clobaNorm(i.n); if (!k || seen.has(k)) return; seen.add(k); sum[k] = sum[k] || { e: dietEmoji(i.e, i.n) || "🍽️", n: i.n, v: 0, q: `quantas vezes comi ${i.n}` }; sum[k].v += 1; }); });
  const rank = Object.values(sum).sort((x, y) => y.v - x.v);
  if (!rank.length) return { ...a, empty: true, say: `Não achei comida anotada item a item ${clobaIn(p)}.` };
  return clobaRankCard(a, rank, clobaTimes, `Quem mais aparece no teu prato é **${rank[0].n}**: **${clobaTimes(rank[0].v)}** ${clobaIn(p)}.`);
}
// "quando treinei perna?"
const CLOBA_MUSCLE_WORDS = [[/\bpernas?\b/, "perna", ["quadriceps", "posterior", "gluteos", "panturrilha"]], [/\bpeito\b/, "peito", ["peito"]], [/\bcostas\b/, "costas", ["costas"]], [/\bombros?\b/, "ombro", ["ombros"]], [/\bbracos?\b/, "braço", ["biceps", "triceps"]], [/\bbiceps\b/, "bíceps", ["biceps"]], [/\btriceps\b/, "tríceps", ["triceps"]], [/\bgluteos?\b/, "glúteo", ["gluteos"]], [/\babdom\w+\b/, "abdômen", ["abdomen"]]];
function clobaMuscleWhen(cx, q) {
  const hit = CLOBA_MUSCLE_WORDS.find(([re]) => re.test(q.text));
  if (!hit) return null;
  const [, name, groups] = hit;
  const by = clobaByDay(cx, "workForce", () => clobaList(cx.health, "workouts").filter((w) => !["walking", "bike", "elliptical", "stretch"].includes(w.type))); // pedal e caminhada mexem a perna, mas não são "treino de perna"
  // alvo de verdade: o grupo levou pelo menos metade do esforço do músculo mais usado no dia
  const days = Object.keys(by).sort().filter((d) => { const h = calcMuscleHeat(by[d], cx.health); const e = (g) => (h[g] || {}).effort || 0; const top = Math.max(0, ...STRENGTH_GROUPS.map((g) => e(g.id))); return top > 0 && Math.max(...groups.map(e)) >= top / 2; });
  const a = clobaCard("💪", "var(--c-coral)", `Treino de ${name}`, "Treinos", CLOBA_LINKS.treinos, q, { more: [{ t: "💪 Músculo mais treinado", q: "qual músculo treinei mais?" }] });
  if (!days.length) return { ...a, empty: true, say: `Não achei treino de **${name}** anotado.` };
  const last = days[days.length - 1], ago = watchMetricDayNum(cx.today) - watchMetricDayNum(last);
  a.hero = { v: ago === 0 ? "Hoje" : ago === 1 ? "Ontem" : `${ago} dias`, s: ago > 1 ? `atrás, ${clobaShortDay(last)}` : clobaShortDay(last) };
  a.say = `O último treino que pegou **${name}** foi em **${isoToBrDate(last)}**.`;
  a.list = days.slice(-5).reverse().map((d) => ({ e: "🏋️", n: clobaShortDay(d), s: by[d].map((w) => w.title).filter(Boolean).join(", ") }));
  a.listTitle = "As últimas vezes";
  return a;
}
function clobaBedtime(cx, q) {
  const boss = calcSleepBoss(cx.health, cx.now);
  const tip = calcSleepBossSuggest(cx.health, cx.today);
  const at = boss.current ? boss.current.target : tip.goal;
  const a = clobaCard("🛌", "var(--c-anil)", "Que horas dormir", "Boss do Sono", "./TobaHealth/TobaHealth-Boss.html", q, { period: "essa noite", more: [{ t: "🛌 Que horas eu durmo?", q: "que horas eu durmo nos últimos 14 dias" }, { t: "📱 O celular atrapalha?", q: "o celular atrapalha meu sono?" }] });
  a.hero = { v: sleepBossClock(at), s: boss.current ? "pra bater no boss" : "na cama" };
  a.say = boss.current ? `Pra dar dano no **${boss.current.form.name}** é deitar até **${sleepBossClock(at)}**.` : `Pra dormir ${clobaTime(tip.need)} e acordar ${sleepBossClock(tip.wake)}, a cama te espera às **${sleepBossClock(at)}**.`;
  if (tip.measured) a.tiles.push({ l: "Tu costuma", v: sleepBossClock(tip.stats.bed), s: `média de ${tip.nights} noites` }, { l: "Dormindo", v: clobaTime(tip.stats.min), s: "por noite" });
  else { a.thin = true; a.notes.push("Ainda tem menos de 3 noites medidas, então isso é a conta padrão."); }
  return a;
}
function clobaMuscles(cx, q) {
  const p = q.period || clobaMakePeriod("last", cx.today, 30);
  const heat = calcMuscleHeat(clobaOf(clobaWorkouts(cx), p.from, p.to), cx.health);
  const rank = STRENGTH_GROUPS.map((g) => ({ n: g.name, v: (heat[g.id] || {}).effort || 0 })).sort((x, y) => y.v - x.v);
  const a = clobaCard("💪", "var(--c-coral)", "Músculos", "Perfil", "Toba-Perfil.html", q, { period: clobaPeriodText(p), more: [{ t: "🏗️ Peso levantado", q: "quanto peso levantei esse mês" }] });
  if (!rank[0].v) return { ...a, empty: true, say: `Nenhum músculo acordou ${clobaIn(p)}. O boneco tá frio.` };
  const cold = rank.filter((r) => !r.v), low = rank[rank.length - 1];
  a.hero = { v: rank[0].n, s: "o mais castigado" };
  a.say = `Quem mais apanhou foi **${rank[0].n}**. ${cold.length ? `Nem viu treino: **${cold.map((c) => c.n).join(", ")}**.` : `O mais folgado é **${low.n}**.`}`;
  a.list = rank.filter((r) => r.v).map((r) => ({ e: "💪", n: r.n, v: `${clobaN((r.v / rank[0].v) * 100)}%`, r: r.v / rank[0].v }));
  a.notes.push("100% é o músculo mais treinado do período; os outros são contra ele.");
  return a;
}
// "meu recorde no supino"
function clobaLift(cx, q) {
  const words = clobaBare(q.rest.replace(/\b(recorde|maior|melhor|carga|peso|levantei|levanto|maximo|ultima|vez|fiz|quanto|quantos|kg|evolucao)\b/g, " "));
  if (words.length < 4) return null;
  const hits = STRENGTH_EXERCISES.filter((e) => words.split(" ").every((w) => clobaHas(e.name, w)));
  if (!hits.length) return null;
  const ids = new Set(hits.map((e) => e.id));
  const sets = clobaOf(clobaWorkouts(cx), "2000-01-01", cx.today).flatMap((w) => (Array.isArray(w.exercises) ? w.exercises : []).filter((e) => e && ids.has(e.exerciseId)).flatMap((e) => (e.sets || []).filter((s) => Number(s.reps) > 0).map((s) => ({ iso: w.date, reps: Number(s.reps), kg: Number(s.kg) || 0, name: (STRENGTH_EXERCISES.find((x) => x.id === e.exerciseId) || {}).name }))));
  const a = clobaCard("🏋️", "var(--c-coral)", clobaCap(words), "Treinos", CLOBA_LINKS.treinos, q, { more: [{ t: "🏗️ Peso levantado no mês", q: "quanto peso levantei esse mês" }, { t: "💪 Músculo mais treinado", q: "qual músculo treinei mais?" }] });
  if (!sets.length) return { ...a, empty: true, say: `Não achei nenhuma série de **${words}** nos teus treinos.` };
  const best = {};
  sets.forEach((s) => { if (!best[s.iso] || s.kg > best[s.iso].kg || (s.kg === best[s.iso].kg && s.reps > best[s.iso].reps)) best[s.iso] = s; });
  const days = Object.keys(best).sort().map((d) => best[d]);
  const top = days.reduce((x, d) => (d.kg > x.kg || (d.kg === x.kg && d.reps > x.reps) ? d : x));
  const show = (s) => (s.kg ? `${clobaN(s.kg, 1)} kg x ${s.reps}` : `${s.reps} reps`);
  a.hero = { v: show(top), s: isoToBrDate(top.iso) };
  a.say = `Teu recorde de **${top.name}** é **${show(top)}**, em ${isoToBrDate(top.iso)}.`;
  const useKg = top.kg > 0;
  if (days.length > 1) a.chart = clobaLine(days.map((d) => ({ iso: d.iso, v: useKg ? d.kg : d.reps })), { fmt: useKg ? clobaUnit("kg", 1) : clobaUnit("reps") });
  a.list = days.slice(-5).reverse().map((d) => ({ e: "🏋️", n: d.name, s: clobaShortDay(d.iso), v: show(d) }));
  a.listTitle = "As últimas";
  return a;
}
function clobaBmi(cx, q) {
  const b = dietBody(cx.health, cx.today);
  const a = clobaCard("📏", "var(--c-lima)", "Teu IMC", "Pesagem", CLOBA_LINKS.pesagem, q, { more: [{ t: "📉 Tô emagrecendo?", q: "tô emagrecendo?" }] });
  if (!b || !b.bmi) return { ...a, empty: true, say: "Preciso de uma pesagem e da tua altura (na ⚙️ do Health) pra calcular." };
  const band = b.bmi < 18.5 ? "abaixo do peso" : b.bmi < 25 ? "na faixa saudável" : b.bmi < 30 ? "em sobrepeso" : "em obesidade";
  a.hero = { v: clobaN(b.bmi, 1), s: band };
  a.say = `Teu IMC é **${clobaN(b.bmi, 1)}**, ${band} pela tabela da OMS.`;
  a.notes.push("IMC não separa músculo de gordura. O percentual de gordura conta mais da história.");
  return a;
}
function clobaHelp(cx, q) {
  return clobaCard("🔮", "var(--c-roxo)", "O que eu sei fazer", "", "", q, {
    say: "Pergunta do teu jeito, até com letra trocada. Eu procuro nos teus apps e faço a conta na hora.",
    list: [["✍️", "Anotar o que tu comeu", "tomei um whey agora"], ["😴", "Sono, celular e corpo", "quanto dormi nos últimos 7 dias"], ["🍽️", "Comida e peso", "tô emagrecendo?"], ["💸", "Grana", "onde eu mais gasto?"], ["🚗", "Carro", "quanto andei de carro esse mês"], ["🏋️", "Treino", "quantas vezes treinei esse mês"], ["🔗", "Uma coisa com a outra", "o celular atrapalha meu sono?"]].map(([e, n, s]) => ({ e, n, s, q: s })),
    listTitle: "Toca num exemplo",
    notes: ["Vale período: ontem, últimos 15 dias, mês passado, março, de 01/03 a 10/03.", "Vale recorde, média, comparar, por dia da semana e última vez.", "Tudo é feito no teu celular. Nada sai daqui."],
  });
}
const clobaJoke = (emoji, say) => (cx, q) => clobaCard(emoji, "var(--c-roxo)", "Papo do Cloba", "", "", q, { say, joke: true, more: [{ t: "🔮 O que tu sabe?", q: "o que você sabe responder?" }] });

const CLOBA_SPECIALS = [
  { re: /^(ajuda|help|oi|ola|e ai|eai|fala|salve|bom dia|boa tarde|boa noite)(?: cloba| mano| pai| brother)?$|\bo que (?:voce |vc |tu )?(?:sabe|consegue|responde|pode responder|da pra perguntar)\b|\bque posso perguntar\b|\bcomo funciona\b/, fn: clobaHelp },
  { re: /\bsentido da vida\b|\b42\b$/, fn: clobaJoke("🌌", "**42.** Mas com café coado fica **43**.") },
  { re: /\b(voce|vc|tu) (?:me ama|gosta de mim|e gay|e real|existe)\b/, fn: clobaJoke("🤡", "Eu sou um monte de conta com emoji, mas a parceria é **real**. 👊") },
  { re: /^(?:cloba )?quem e (?:voce|vc|tu|o cloba)\b/, fn: clobaJoke("🤡", "Eu sou o **Cloba**, sucessor do Toba. Leio teus apps, faço a conta na hora e zoo de graça.") },
  { re: /^(?:muito )?(?:obrigad[oa]|valeu|vlw|brigad[oa]|tmj|show|top)\b/, fn: clobaJoke("👊", "Tamo junto, **monstro**. Precisou, pergunta.") },
  { re: /\bpiada\b/, fn: clobaJoke("😂", "Sabe o que o sofá falou pro tênis? **\"Quanto tempo que tu não me deixa em paz?\"** Nem eu entendi.") },
  { re: /\b(killua|gon)\b.*\b(melhor|favorito|lindo|bonito)\b|\b(melhor|favorito) gato\b/, fn: clobaJoke("🐈", "Não me mete nessa treta. **Os dois**, e quem manda na casa são eles.") },
  { re: /\bforam? sorte|foi sorte|nunca foi sorte\b/, fn: clobaJoke("🙏", "**Nunca foi sorte, Cloba. Nunca foi sorte.**") },
  { re: /\b(?:chego|chegar|falta\w*)\b.*\b\d{2,3} ?(?:kg|quilos?)\b/, fn: clobaTarget },
  { re: /\b(?:falta\w*|posso comer|cabe\w*|resta\w*)\b/, fn: clobaLeft },
  { re: /\b(?:qual|quais|que) apps?\b.*\bmais\b|\bapps? (?:que )?(?:eu )?mais\b/, cross: true, fn: clobaTopApps },
  { re: /\b(?:comidas?|alimentos?|que) (?:que )?(?:eu )?(?:mais (?:como|comi)|(?:como|comi) mais)\b(?! que)/, no: /\bdia\b/, fn: clobaTopFoods },
  { re: /\b(?:quando|ultim[oa]|quanto tempo)\b.*\btrein\w+\b|\btrein\w+\b.*\bquando\b/, fn: clobaMuscleWhen },
  { re: /\bquant[oa]s? (?:kg|quilos?) (?:eu )?(?:ja )?(?:perdi|ganhei)\b|\bquanto (?:eu )?(?:ja )?perdi\b(?! (?:de |no |na |com )?(?:dinheiro|grana|caloria|gordura|musculo|massa))/, fn: clobaSlim },
  { re: /\b(emagre\w*|engord\w*|perdendo peso|ganhando peso|perdi peso|ganhei peso|perdi quilos|perdi kg|perdendo gordura|secando|to mais magro|to mais gordo)\b/, fn: clobaSlim },
  { re: /\bimc\b|massa corporal/, fn: clobaBmi },
  { re: /\b(resumo|resume|resumao|balanco)\b|\bcomo (?:eu )?(?:foi|ta|esta|to|estou|ando|vai|fui|anda)\b(?: (?:a |o )?(?:minha |meu )?(?:semana|mes|ano|vida|dia|eu|ontem|hoje|indo|saude|no geral|passad[ao]))*$/, plain: true, fn: clobaRecap },
  { re: /\batrasad[ao]s?\b|\bto devendo\b/, fn: clobaLate },
  { re: /\b(falta fazer|tenho (?:que|pra|de) fazer|tarefas? (?:de |pra |tem )?hoje|tarefas? falta\w*|faltam? tarefas?|que fazer hoje|pra fazer hoje|o que falta hoje|proximas? tarefas?)\b/, fn: clobaToday },
  { re: /\b(amanha|compromissos?|eventos?|agenda|calendario|proximo role|marcado)\b|\b(?:(?:tenho|tem) (?:algo|alguma coisa|algum|pra|marcado|na|no)\b|que (?:eu )?tenho\b).*\b(?:hoje|domingo|segunda|terca|quarta|quinta|sexta|sabado)\b/, plain: true, no: /\b(?:caloria\w*|exercicio|comprar|livre|pra gastar)\b/, fn: clobaEvents },
  { re: /\b(posso gastar|livre hoje|tenho livre|cofre|sobrou|sobrando|vai sobrar|sobra|fechar o mes|fecha o mes|orcamento|estour\w+|jaca|economizei)\b/, fn: clobaWallet },
  { re: /\b(onde|que|no que|com que|em que)\b.*\b(mais gast\w+|gast\w+ mais)\b|\b(categoria\w*|pra onde vai)\b|\bmaiores gastos\b/, no: /\bque dia|dia que|que mes|mes que|\bmes (?:eu )?mais|dia da semana\b/, fn: clobaTopCats },
  { re: /\bmaior (?:compra|gasto|facada)\b|\bcompra mais cara\b|\bgasto mais caro\b|\bmaiores compras\b/, fn: clobaBigBuys },
  { re: /\bparcel\w+\b|\b(?:contas?|gastos?|despesas?) fix[ao]s?\b/, fn: clobaBills },
  { re: /\b(invest\w+|rendeu|rendendo|rendimentos?|cofrinhos?|cdb|patrimonio|poupanca|guardado)\b/, no: /rendimento do carro|\bcarro\b/, fn: clobaInvest },
  { re: /\b(etanol|alcool)\b.*\b(ou|compensa|vale)\b|\b(ou|compensa|vale)\b.*\b(etanol|alcool)\b|\bautonomia\b|\btanque cheio\b|\bcusto por km\b|\bcust[ao] (?:cada|o|um|meu|do) km\b|\bultim[oa] (?:vez que )?(?:abasteci\w*|tanque)\b/, fn: clobaCarTalk },
  { re: /\b(onde (?:eu )?mais (?:vou|fui|dirijo)|vou mais|destinos?|maior viagem|viagem mais longa|mais longe)\b/, fn: clobaTripsTalk },
  { re: /\bo que (?:eu )?(?:comi|almocei|jantei)\b|\bque (?:eu )?comi (?:hoje|ontem)\b/, fn: clobaAte },
  { re: /\b(?:pra|para) (?:jantar|almocar|comer|almoco|janta|cozinhar)\b|\bo que (?:eu )?(?:como|cozinho|janto|almoco)\b/, fn: clobaDinner },
  { re: /\b(lista de compras|falta comprar|comprar no mercado|preciso comprar|tenho que comprar)\b/, fn: clobaShop },
  { re: /\b(plantas?|regar|rega|jardim|garden|vasos?)\b/, fn: clobaPlants },
  { re: /\b(onde (?:eu )?(?:ir|vou|vamos|posso ir)|pra onde (?:eu )?(?:vou|ir|vamos)|sugere (?:um )?(?:lugar|role)|que lugar|lugar(?:es)? (?:pra|para) (?:ir|visitar|conhecer)|onde comer|onde jantar)\b/, fn: clobaGo },
  { re: /\b(nivel|xp|conquistas?|trofeus?|level|perfil)\b/, fn: clobaPlayer },
  { re: /\bque horas? (?:eu )?(?:devo|deveria|tenho que|preciso|vou ter que|e bom) (?:ir )?(?:dormir|deitar)\b|\bhora (?:de|pra) dormir hoje\b/, fn: clobaBedtime },
  { re: /\bmusculo\w*\b.*\b(mais|menos|trein\w+|falta\w*|parad\w+|esquec\w+|descans\w+|frio)\b|\b(mais|menos|trein\w+)\b.*\bmusculos?\b|\bgrupo muscular\b/, no: /\bmassa|\bkg\b| x /, cross: true, fn: clobaMuscles },
  { re: /\b(supino|agachamento livre|agachamento (?:com )?barra|terra|rosca|remada|desenvolvimento|leg press|crucifixo|puxada|triceps|elevacao|stiff|panturrilha|barra fixa|prancha|crossover|voador|extensora|flexora|afundo|bulgaro)\b/, fn: clobaLift },
];
