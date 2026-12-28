/*
 * Toba Health · 🩻 Raio-X · 🍽️ Comida, foco da semana e cruzamentos (v2.63)
 *
 * Pedido do Rafa: "análise analisuda do ozemtoba, calorias e tals... informações precisas
 * pra eu continuar MELHORANDO COMO HUMANO". Carregado por último, depois dos outros relogio-*.js
 * e do diet-foods.js + diet-metrics.js (as contas da dieta são as de lá, não se repetem aqui).
 *   🎯 Foco da semana: o hábito mais longe da meta, com o próximo passo
 *   🍽️ Comida do dia: comeu x gastou, proteína e refeições
 *   🍽️ Comida em 7 dias: comeu x gastou de cada um e o saldo médio
 *   ⚖️ A conta bate com a balança?
 *   🔀 O que anda junto: só mostra diferença que passa no teste de Welch (wdtSplit)
 * Só LÊ o TOBA_DIET_DB e o TOBA_HEALTH_DB. Nada é gravado.
 *
 * Regras de precisão (não afrouxar):
 *   - dia sem anotação é "não sei", nunca 0 kcal;
 *   - média só com dia FECHADO: a regra do dietAnalysis + o total passar de metade do basal;
 *   - hoje nunca entra em média;
 *   - sem dado que chegue, a tela diz quanto falta em vez de chutar.
 */

const WDT_KEY = "TOBA_DIET_DB";
const WDT_MIN_AVG = 3;      // dias fechados pra mostrar uma média
const WDT_MIN_PACE = 5;     // dias fechados pra dizer o ritmo em kg por semana (igual ao Ozemtoba)
const WDT_SCALE = { weighs: 3, span: 14, closed: 10, share: 0.7 }; // pra comparar com a balança
const WDT_SCALE_TOL = 0.3;  // kg por semana: menos que isso é oscilação de água
const WDT_CROSS_MIN = 7;    // dias de cada lado do 🔀
const WDT_CROSS_BACK = 120;
const WDT_STRENGTH = ["strength", "custom", "saitama", "home"]; // treinos anotados que contam como força
const WDT_STRENGTH_GOAL = 2; // dias por semana (recomendação da OMS)

/* ---------------- Dados ---------------- */

const wdtCache = { raw: undefined, today: "", db: null, days: {} };

function wdtDb() {
  let raw = null;
  try { raw = localStorage.getItem(WDT_KEY); } catch (err) { /* sem storage */ }
  const today = toIsoDate();
  if (raw !== wdtCache.raw || today !== wdtCache.today) {
    let db = null;
    try {
      const v = JSON.parse(raw || "null");
      db = v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch (err) {
      console.error("Banco da dieta ilegível; o Raio-X fica sem a comida.", err);
    }
    Object.assign(wdtCache, { raw, today, db, days: {} });
  }
  return wdtCache.db;
}

const wdtSigned = (v, txt) => `${v < 0 ? "−" : "+"}${txt}`;
const wdtKcal = (v) => wdtSigned(v, watchInt(Math.abs(v)));
const wdtKg = (v) => wdtSigned(v, `${Math.abs(v).toFixed(1).replace(".", ",")} kg`);
const wdtAvg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

// Basal que vale no dia: respeita o "🔥 Basal de onde?" das Calorias
function wdtBmr(iso) {
  const ok = (v) => (v >= 800 && v <= 4000 ? v : null);
  const scale = watchScaleBmrAt(iso);
  const own = watchBasalSource() === "watch" ? ok(watchHealthBmrOf(watchDay(iso))) : ok(scale && scale.v);
  if (own) return own;
  const spend = dietSpend(healthDb, dietBody(healthDb, toIsoDate()), toIsoDate());
  return spend ? spend.bmr : null;
}

/* Gasto do dia = (basal + ativas) ÷ 0,9, a mesma conta do dietSpend. Dia sem as ativas
 * do relógio (e hoje, que ainda não acabou) usa a média das 4 semanas, com est = true. */
function wdtSpend(iso) {
  const bmr = wdtBmr(iso);
  if (!bmr) return null;
  const d = watchDay(iso);
  let active = iso < toIsoDate() && d && Number(d.activeKcal) > 0 ? Number(d.activeKcal) : null;
  const est = active === null;
  if (est) {
    const vals = [];
    for (let i = 1; i <= 28; i++) {
      const x = watchDay(watchAddDays(toIsoDate(), -i));
      if (x && Number(x.activeKcal) > 0) vals.push(Number(x.activeKcal));
    }
    if (vals.length < 7) return null;
    active = wdtAvg(vals);
  }
  const total = (bmr + active) / 0.9;
  return { bmr, active, food: total - bmr - active, total, est };
}

/* O dia da dieta. state: "none" (nada anotado) | "part" (falta anotar ou falta a conta) |
 * "low" (fechado, mas com pouca comida demais pra ser o dia todo) | "closed" | "today" */
function wdtDay(iso) {
  const db = wdtDb();
  if (!db) return null;
  if (wdtCache.days[iso]) return wdtCache.days[iso];
  const today = toIsoDate();
  const first = dietFirstDay(db);
  if (!first || iso < first || iso > today) return null;
  const day = dietDay(db, iso, { today });
  let state = "none";
  if (iso === today) state = "today";
  else if (day.log.length) {
    // pergunta pro próprio dietAnalysis se o dia fechou: a regra mora num lugar só
    const closed = dietAnalysis(db, null, { today: watchAddDays(iso, 1), span: 1 }).closed === 1;
    const floor = (wdtBmr(iso) || 1600) / 2;
    state = !closed ? "part" : day.eaten.kcal < floor ? "low" : "closed";
  }
  return (wdtCache.days[iso] = { iso, day, state, kcal: day.eaten.kcal, p: day.eaten.partial.p ? null : day.eaten.p });
}

// Dias fechados entre `from` e `to`, já com o gasto e o saldo
function wdtClosed(from, to) {
  const out = [];
  for (let iso = from; iso <= to; iso = watchAddDays(iso, 1)) {
    const x = wdtDay(iso);
    if (!x || x.state !== "closed") continue;
    const spend = wdtSpend(iso);
    out.push({ ...x, spend, bal: spend ? x.kcal - spend.total : null });
  }
  return out;
}

function wdtStats(list) {
  const both = list.filter((x) => x.bal !== null);
  const prot = list.filter((x) => x.p !== null);
  return {
    n: list.length, kcal: wdtAvg(list.map((x) => x.kcal)),
    spendN: both.length, spend: wdtAvg(both.map((x) => x.spend.total)), bal: wdtAvg(both.map((x) => x.bal)),
    pN: prot.length, p: wdtAvg(prot.map((x) => x.p)),
    pHit: prot.filter((x) => x.day.goal.p && x.p >= x.day.goal.p * 0.9).length, // 90% da meta, igual ao Boss da Dieta
  };
}

/* ---------------- 🎯 Foco da semana ---------------- */

/* Cada hábito: média dos últimos 7 dias x a meta. gap = quanto falta em % da meta.
 * Caloria acima da meta conta em dobro (10% todo dia já segura o peso). */
function wdtHabits() {
  const today = toIsoDate();
  const yest = watchAddDays(today, -1);
  const goals = watchGoals();
  const out = [];
  const last7 = (key, end) => {
    const vals = [];
    for (let i = 0; i < 7; i++) {
      const v = watchMetricVal(key, watchAddDays(end, -i));
      if (v !== null) vals.push(v);
    }
    return vals;
  };
  const sleep = last7("sleep", today);
  if (sleep.length >= 4) {
    const v = wdtAvg(sleep);
    out.push({ k: "sleep", icon: "😴", name: "Sono", v, goal: goals.sleepMin, val: watchHours(Math.round(v)), meta: watchHours(goals.sleepMin), n: `${sleep.length} noites`, gap: 1 - v / goals.sleepMin });
  }
  const steps = last7("steps", yest);
  if (steps.length >= 4) {
    const v = wdtAvg(steps);
    out.push({ k: "steps", icon: "👟", name: "Passos", v, goal: goals.steps, val: watchInt(v), meta: watchInt(goals.steps), n: `${steps.length} dias`, gap: 1 - v / goals.steps });
  }
  const db = wdtDb();
  if (db && dietFirstDay(db)) {
    const list = wdtClosed(watchAddDays(today, -7), yest);
    const s = wdtStats(list);
    const goal = dietGoal(db);
    if (goal.kcal && s.n >= WDT_MIN_AVG) {
      const bmr = wdtBmr(yest);
      const low = Boolean(bmr && s.kcal < bmr * 0.9 && s.kcal < goal.kcal);
      const over = s.kcal / goal.kcal - 1;
      out.push({ k: "food", icon: "🍽️", name: "Calorias", v: s.kcal, goal: goal.kcal, val: watchInt(s.kcal), meta: `até ${watchInt(goal.kcal)}`, n: `${s.n} dias fechados`, gap: low ? (1 - s.kcal / goal.kcal) * 2 : over * 2, low, list });
    }
    if (goal.p && s.pN >= WDT_MIN_AVG) {
      out.push({ k: "protein", icon: "🥩", name: "Proteína", v: s.p, goal: goal.p, val: `${watchInt(s.p)} g`, meta: `${watchInt(goal.p)} g`, n: `${s.pN} dias fechados`, gap: 1 - s.p / goal.p });
    }
  }
  const workouts = Array.isArray(healthDb.workouts) ? healthDb.workouts.filter((w) => w && WDT_STRENGTH.includes(w.type)) : [];
  if (workouts.length) {
    const from = watchAddDays(today, -6);
    const n = new Set(workouts.filter((w) => w.date >= from && w.date <= today).map((w) => w.date)).size;
    out.push({ k: "strength", icon: "💪", name: "Força", v: n, goal: WDT_STRENGTH_GOAL, val: `${n} ${n === 1 ? "dia" : "dias"}`, meta: `${WDT_STRENGTH_GOAL} dias`, n: "7 dias", gap: 1 - n / WDT_STRENGTH_GOAL });
  }
  return out;
}

// O pior dos quatro primeiros. Força só vira foco quando o resto tá em dia.
function wdtPickFocus(habits) {
  const main = habits.filter((h) => h.k !== "strength" && h.gap >= 0.05).sort((a, b) => b.gap - a.gap);
  return main[0] || habits.find((h) => h.k === "strength" && h.gap > 0) || null;
}

// { title, why, step, go } de cada foco. go = botão no fim do card
function wdtFocusText(h) {
  const db = wdtDb();
  const metric = (label) => ({ label, metric: h.k });
  if (h.k === "sleep") {
    const tn = typeof wslTonight === "function" ? wslTonight(toIsoDate()) : null;
    const usual = tn && Number.isFinite(tn.usualBed) ? tn.usualBed : null;
    let step = "Escolhe uma hora pra deitar e segura ela a semana toda.";
    if (tn && usual !== null && usual - tn.bed >= 15) {
      const bed = Math.max(tn.bed, Math.round((usual - 30) / 15) * 15);
      const gain = Math.round(usual - bed);
      step = `Deita às ${watchAnClockText(bed)} hoje, ${gain} min antes do teu normal (${watchAnClockText(usual)}). Segurando 7 noites, são ${watchHours(gain * 7)} a mais de sono.`;
      if (bed - tn.bed >= 30) step += ` Depois vai descendo até ${watchAnClockText(tn.bed)}, que é a hora ideal.`;
    } else if (tn) step = `Deita perto das ${watchAnClockText(tn.bed)} hoje.`;
    return { title: "Dormir mais", why: `Tu dormiu ${h.val} por noite. A meta é ${h.meta}: faltam ${watchHours(Math.round(h.goal - h.v))}.`, step, go: metric("😴 Ver o sono") };
  }
  if (h.k === "steps") {
    const miss = Math.max(100, Math.round((h.goal - h.v) / 100) * 100);
    return { title: "Andar mais", why: `Média de ${h.val} passos por dia. A meta é ${h.meta}.`, step: `Faltam uns ${watchInt(miss)} por dia, coisa de ${Math.max(5, Math.round(miss / 500) * 5)} min de caminhada. Depois do almoço ou da janta já resolve.`, go: metric("👟 Ver os passos") };
  }
  if (h.k === "food") {
    if (h.low) return { title: "Comer o combinado", why: `Média de ${h.val} kcal, abaixo do que o teu corpo gasta parado.`, step: "Comer de menos cansa, dá fome e leva músculo junto. Fecha as refeições do plano antes de cortar mais.", go: { label: "🍽️ Abrir o Ozemtoba", href: "../TobaDiet/TobaDiet-Index.html" } };
    const over = Math.round(h.v - h.goal);
    const off = wdtAvg(h.list.map((x) => x.day.extras.filter((l) => !l.pending).reduce((s, l) => s + (Number(l.kcal) || 0), 0)));
    const step = off >= over * 0.5
      ? `O que veio de fora do plano somou ${watchInt(off)} kcal por dia. Mexe aí primeiro: uma beliscada a menos vale mais que cortar o almoço.`
      : "O excesso tá dentro das refeições do plano, não no que veio de fora. Confere as quantidades e as trocas.";
    return { title: "Voltar pra meta de calorias", why: `Média de ${h.val} kcal, ${watchInt(over)} acima da meta de ${watchInt(h.goal)}.`, step, go: metric("🍽️ Ver as calorias comidas") };
  }
  if (h.k === "protein") {
    const miss = Math.round(h.goal - h.v);
    const mine = db ? dietProtein(db) : null;
    const doses = mine && mine.p > 0 ? miss / mine.p : null;
    const dose = doses === null ? "" : ` Dá ${doses <= 0.6 ? "meia dose" : doses <= 1.2 ? "uma dose" : `umas ${Math.ceil(doses)} doses`} de ${mine.name}, ou um pouco mais de carne no prato.`;
    return { title: "Subir a proteína", why: `Média de ${h.val} por dia. A meta é ${h.meta}.`, step: `Faltam ${miss} g por dia.${dose} É ela que segura o músculo enquanto o peso desce.`, go: metric("🥩 Ver a proteína") };
  }
  const left = h.goal - h.v;
  return { title: "Encaixar o treino de força", why: `${h.v ? "Só 1 dia" : "Nenhum dia"} de força anotado nos últimos 7. O resto tá em dia.`, step: `Falta${left > 1 ? "m" : ""} ${left} pra fechar ${h.goal} na semana. Pode ser o elástico em casa.`, go: { label: "🏋️ Abrir o Toba Fit", href: "../TobaFit/TobaFit-Treinos.html" } };
}

function renderWatchFocus() {
  const el = document.getElementById("watchFocus");
  if (!el) return;
  // O foco fala de AGORA: olhando um dia que já passou ele só atrapalha
  const habits = watchSelDate() === toIsoDate() ? wdtHabits() : [];
  el.hidden = !habits.some((h) => h.k !== "strength");
  if (el.hidden) {
    el.innerHTML = "";
    return;
  }
  const h = wdtPickFocus(habits);
  const t = h ? wdtFocusText(h) : { title: "Tudo em dia", why: "Nenhum hábito longe da meta nos últimos 7 dias.", step: "Só repetir. Nunca foi sorte, Cloba. Nunca foi sorte. 🙏", go: null };
  const go = !t.go ? "" : t.go.href
    ? `<a class="wdt-go" href="${t.go.href}">${t.go.label} ›</a>`
    : `<button type="button" class="wdt-go" data-click="openWatchMetric" data-metric="${t.go.metric}">${t.go.label} ›</button>`;
  const rows = habits.map((x) => {
    const pct = Math.max(0, Math.min(100, Math.round((x.v / x.goal) * 100)));
    const cls = x.gap < 0.05 ? "is-good" : x.gap < 0.2 ? "is-mid" : "is-bad";
    return `<div class="wdt-habit ${cls}${h === x ? " is-focus" : ""}">
        <span class="wdt-habit-name">${x.icon} ${x.name}</span>
        <span class="wdt-track"><i style="width:${pct}%"></i></span>
        <span class="wdt-habit-val"><b>${escapeHtml(x.val)}</b><small>${x.k === "food" ? "" : "meta "}${escapeHtml(x.meta)}</small></span>
      </div>`;
  }).join("");
  el.innerHTML = `<div class="section-title wsl-title">🎯 Foco da semana ${wslQ("wdt-focus")}</div>
    <div class="card wdt-focus">
      <div class="wdt-focus-title">${h ? h.icon : "😎"} ${escapeHtml(t.title)}</div>
      <p class="wdt-focus-why">${escapeHtml(t.why)}</p>
      <p class="wdt-focus-step">👉 ${escapeHtml(t.step)}</p>
      ${go}
      <div class="wdt-habits"><div class="wdt-kicker">Média de 7 dias x meta</div>${rows}</div>
    </div>`;
}

/* ---------------- 🍽️ Comida do dia ---------------- */

const WDT_STATES = {
  none: "🤷 Nada anotado nesse dia. Não dá pra saber quanto foi, então ele não entra em média nenhuma.",
  low: "🤨 Pouca comida demais pra ser o dia inteiro. Deve ter faltado anotar algo, então ele fica fora das médias.",
};

function wdtMeals(x) {
  const mark = (s) => (!s.entry ? "○" : s.entry.pending ? "⏳" : s.entry.status === "skip" ? "✕" : s.entry.status === "ok" || s.entry.near ? "✓" : "🔁");
  const meals = x.day.slots.map((s) => `<span class="wdt-meal${s.entry ? "" : " is-open"}">${mark(s)} ${escapeHtml(s.slot.name || "Refeição")}${s.entry && s.entry.status !== "skip" && !s.entry.pending ? ` <b>${watchInt(Number(s.entry.kcal) || 0)}</b>` : ""}</span>`);
  const extras = x.day.extras.map((l) => `<span class="wdt-meal is-off">${l.pending ? "⏳" : "🍰"} ${escapeHtml(l.name || "Fora do plano")}${l.pending ? "" : ` <b>${watchInt(Number(l.kcal) || 0)}</b>`}</span>`);
  return meals.length + extras.length ? `<div class="wdt-meals">${[...meals, ...extras].join("")}</div>` : "";
}

function wdtBar(icon, label, v, max, color, txt, tick) {
  const w = Math.max(0, Math.min(100, (v / max) * 100));
  return `<div class="wdt-bar"><div class="wdt-bar-top"><span>${icon} ${label}</span><b>${txt}</b></div>
      <span class="wdt-track"><i style="width:${w.toFixed(1)}%;background:${color}"></i>${tick ? `<em style="left:${Math.min(99, (tick / max) * 100).toFixed(1)}%"></em>` : ""}</span></div>`;
}

function wdtDayHtml(iso) {
  const x = wdtDay(iso);
  if (!x) return "";
  const { day, state } = x;
  const goal = day.goal;
  const spend = wdtSpend(iso);
  const part = day.eaten.partial;
  if (state === "none") return `<p class="watch-muted">${WDT_STATES.none}</p>`;
  const max = Math.max(x.kcal, goal.kcal || 0, spend ? spend.total : 0) * 1.05 || 1;
  let verdict = "";
  if (state === "today") {
    const left = goal.kcal ? Math.round(goal.kcal - x.kcal) : null;
    verdict = left === null ? "Hoje ainda tá rolando." : left >= 0 ? `Sobram <b>${watchInt(left)} kcal</b> até a meta de ${watchInt(goal.kcal)}.` : `Passou <b>${watchInt(-left)} kcal</b> da meta de ${watchInt(goal.kcal)}.`;
  } else if (state === "closed" && spend) {
    const bal = x.kcal - spend.total;
    verdict = Math.abs(bal) < 100 ? "⚖️ Empatou: comeu quase o mesmo que gastou."
      : `${bal < 0 ? "📉 Comeu" : "📈 Comeu"} <b>${watchInt(Math.abs(bal))} kcal ${bal < 0 ? "a menos" : "a mais"}</b> do que gastou.`;
  } else if (state === "low") verdict = WDT_STATES.low;
  else if (state === "part") {
    const miss = day.due - day.logged;
    const why = [miss > 0 ? `${miss} ${miss === 1 ? "refeição" : "refeições"} sem anotar` : "", day.pending.length ? `${day.pending.length} esperando a conta` : ""].filter(Boolean).join(" e ");
    verdict = `✍️ Dia pela metade${why ? `: ${why}` : ""}. O número é o mínimo que tu comeu, sem saldo.`;
  }
  const est = spend && spend.est ? "~" : "";
  return `
    ${wdtBar("🍽️", "Comeu", x.kcal, max, "var(--gold-2)", `${watchInt(x.kcal)}${part.kcal || day.pending.length ? "+" : ""} kcal`, goal.kcal)}
    ${spend ? wdtBar("🔥", state === "today" ? "Deve gastar" : "Gastou", spend.total, max, "var(--coral)", `${est}${watchInt(spend.total)} kcal`) : ""}
    ${goal.kcal ? `<p class="wdt-legend"><i></i>meta ${watchInt(goal.kcal)} kcal</p>` : ""}
    <p class="wdt-verdict">${verdict}</p>
    ${goal.p ? wdtBar("🥩", "Proteína", day.eaten.p, Math.max(goal.p, day.eaten.p), day.eaten.p >= goal.p * 0.9 ? "var(--green)" : "var(--blue)", `${watchInt(day.eaten.p)}${part.p ? "+" : ""} de ${watchInt(goal.p)} g`) : ""}
    <div class="wdt-macros"><span>🍚 Carbo <b>${watchInt(day.eaten.c)}${part.c ? "+" : ""} g</b></span><span>🥑 Gordura <b>${watchInt(day.eaten.f)}${part.f ? "+" : ""} g</b></span></div>
    ${wdtMeals(x)}`;
}

function renderWatchDiet() {
  const el = document.getElementById("watchDiet");
  if (!el) return;
  const html = wdtDayHtml(watchSelDate());
  el.hidden = !html;
  el.innerHTML = html ? `<div class="section-title wsl-title">🍽️ Comida ${watchSelDate() === toIsoDate() ? "de hoje" : "do dia"} ${wslQ("wdt-day")}</div>
    <div class="card wdt-card">${html}<a class="wdt-go" href="../TobaDiet/TobaDiet-Index.html">🍽️ Abrir o Ozemtoba ›</a></div>` : "";
}

/* ---------------- 🍽️ Comida em 7 dias ---------------- */

function renderWatchDietWeek() {
  const el = document.getElementById("watchDietWeek");
  if (!el) return;
  const sel = watchSelDate();
  const today = toIsoDate();
  const from = watchAddDays(sel, -6); // 7 dias até o escolhido: semana de calendário nasceria vazia toda segunda
  const days = [];
  for (let i = 0; i < 7; i++) {
    const iso = watchAddDays(from, i);
    const x = wdtDay(iso);
    days.push({ iso, x, spend: x && iso < today ? wdtSpend(iso) : null });
  }
  el.hidden = !days.some((d) => d.x && d.x.day.log.length);
  if (el.hidden) {
    el.innerHTML = "";
    return;
  }
  const max = Math.max(...days.map((d) => Math.max(d.x ? d.x.kcal : 0, d.spend ? d.spend.total : 0))) || 1;
  const h = (v) => `${Math.max(3, (v / max) * 100).toFixed(1)}%`;
  const cols = days.map((d) => {
    const st = d.x ? d.x.state : "";
    const sure = st === "closed";
    const logged = d.x && d.x.day.log.length;
    return `<button type="button" class="watch-week-col${d.iso === sel ? " is-sel" : ""}" data-click="watchPickWeekDay" data-id="${d.iso}" aria-label="${escapeHtml(watchDateLong(d.iso))}">
        <span class="watch-week-val">${logged ? `${watchInt(d.x.kcal)}${sure ? "" : "+"}` : ""}</span>
        <span class="watch-week-bar wdt-pair">${logged ? `<span class="wdt-ate${sure ? "" : " is-part"}" style="height:${h(d.x.kcal)}"></span>` : "<span></span>"}${d.spend ? `<span class="wdt-spent" style="height:${h(d.spend.total)}"></span>` : "<span></span>"}</span>
        <span class="watch-week-name">${WATCH_WEEKDAYS[new Date(`${d.iso}T12:00:00`).getDay()]}</span>
        <span class="wdt-week-p">${logged ? `${watchInt(d.x.day.eaten.p)} g` : d.x ? "?" : ""}</span>
      </button>`;
  }).join("");
  const s = wdtStats(wdtClosed(from, sel));
  const prev = wdtStats(wdtClosed(watchAddDays(from, -7), watchAddDays(from, -1)));
  const past = days.filter((d) => d.x && d.iso < today).length;
  const lines = [];
  if (s.n >= WDT_MIN_AVG) {
    if (s.pN) lines.push(`🥩 Proteína: ${watchInt(s.p)} g por dia, na meta em ${s.pHit} de ${s.pN}.`);
    if (prev.n >= WDT_MIN_AVG) lines.push(`↩️ Nos 7 dias antes: comeu ${watchInt(prev.kcal)} por dia${prev.bal !== null ? `, saldo ${wdtKcal(prev.bal)}` : ""}.`);
  }
  const end = sel < today ? sel : watchAddDays(today, -1);
  const month = wdtStats(wdtClosed(watchAddDays(end, -27), end));
  if (month.spendN >= WDT_MIN_PACE) lines.push(`🔮 No ritmo dos ${month.spendN} dias fechados das últimas 4 semanas, a conta dá ${wdtKg((month.bal * 7) / DIET_KCAL_PER_KG)} por semana.`);
  else lines.push(`🔮 O ritmo em kg aparece com ${WDT_MIN_PACE} dias fechados. ${month.spendN ? `Tem ${month.spendN}.` : "Ainda não tem nenhum."}`);
  const tiles = s.n >= WDT_MIN_AVG
    ? `<div class="toba-stats is-3 watch-week-stats">
        ${watchAnTile("🍽️ Comeu", watchInt(s.kcal), "kcal por dia")}
        ${watchAnTile("🔥 Gastou", s.spend !== null ? watchInt(s.spend) : "--", "kcal por dia")}
        ${watchAnTile("⚖️ Saldo", s.bal !== null ? wdtKcal(s.bal) : "--", "kcal por dia")}
      </div>`
    : `<p class="wdt-verdict">A média aparece com ${WDT_MIN_AVG} dias fechados.</p>`;
  el.innerHTML = `<div class="section-title wsl-title">🍽️ Comida em 7 dias ${wslQ("wdt-week")}</div>
    <div class="card watch-week">
      <div class="watch-week-cols">${cols}</div>
      <p class="wdt-legend is-week"><span><i class="wdt-ate"></i>comeu</span><span><i class="wdt-spent"></i>gastou</span><span><i class="wdt-ate is-part"></i>incompleto</span><span>g = proteína</span></p>
      ${tiles}
      <p class="wdt-foot">✅ ${s.n} de ${past} ${past === 1 ? "dia fechado" : "dias fechados"}. Só eles entram na conta.</p>
      ${lines.map((l) => `<p class="wdt-foot">${escapeHtml(l)}</p>`).join("")}
    </div>`;
}

/* ---------------- ⚖️ A conta bate com a balança? ---------------- */

/* Só pesagem e comida do MESMO período (desde o 1º dia da dieta, até 4 semanas):
 * pesagem de antes da dieta não diz nada sobre ela. */
function wdtScaleCheck() {
  const db = wdtDb();
  const first = db ? dietFirstDay(db) : "";
  if (!first) return null;
  const today = toIsoDate();
  const back = watchAddDays(today, -28);
  const from = first > back ? first : back;
  const total = watchDaysBetween(from, today);
  const s = wdtStats(wdtClosed(from, watchAddDays(today, -1)));
  const body = dietBody(healthDb, today);
  const list = body ? body.list.filter((w) => w.iso >= from) : [];
  const span = list.length ? dietDayNumber(list[list.length - 1].iso) - dietDayNumber(list[0].iso) : 0;
  const share = total ? s.n / total : 0;
  const ready = list.length >= WDT_SCALE.weighs && span >= WDT_SCALE.span && s.spendN >= WDT_SCALE.closed && share >= WDT_SCALE.share;
  const out = { ready, first, from, total, s, weighs: list.length, span, share, last: body ? body.last.iso : "" };
  if (ready) {
    out.pace = dietSlope(list.map((w) => [dietDayNumber(w.iso), w.weight])) * 7;
    out.expected = (s.bal * 7) / DIET_KCAL_PER_KG;
    out.real = s.kcal - (out.pace / 7) * DIET_KCAL_PER_KG;
  }
  return out;
}

function renderWatchDietScale() {
  const el = document.getElementById("watchDietScale");
  if (!el) return;
  const c = watchSelDate() === toIsoDate() ? wdtScaleCheck() : null;
  el.hidden = !c;
  if (!c) {
    el.innerHTML = "";
    return;
  }
  let html;
  if (c.ready) {
    const diff = c.pace - c.expected; // + = a balança desceu menos do que a conta previa
    const verdict = Math.abs(diff) < WDT_SCALE_TOL
      ? "✅ Bateu, dentro da margem. Dá pra confiar na conta das calorias."
      : diff > 0
        ? `🕵️ O peso desceu menos do que a conta previa. Ou passou comida sem anotar, ou o relógio exagera nas calorias. Na prática, teu gasto parece ser uns ${watchInt(Math.round(c.real / 50) * 50)} kcal por dia, e não ${watchInt(Math.round(c.s.spend / 50) * 50)}.`
        : `🕵️ O peso desceu mais do que a conta previa. Pode ser água, ou tu gasta mais do que o relógio acha: uns ${watchInt(Math.round(c.real / 50) * 50)} kcal por dia.`;
    html = `<div class="toba-stats">
        ${watchAnTile("🧮 A conta diz", wdtKg(c.expected), "por semana")}
        ${watchAnTile("⚖️ A balança diz", wdtKg(c.pace), "por semana")}
      </div>
      <p class="wdt-verdict">${escapeHtml(verdict)}</p>
      <p class="wdt-foot">${c.s.n} dias fechados e ${c.weighs} pesagens em ${c.total} dias.</p>`;
  } else {
    const row = (ok, label, val) => `<div class="wdt-need${ok ? " is-ok" : ""}"><span>${ok ? "✓" : "○"} ${label}</span><b>${val}</b></div>`;
    const lead = !c.weighs
      ? "A balança ainda não viu essa dieta. A próxima pesagem vira o ponto de partida."
      : "Ainda é cedo. O peso balança 1 a 2 kg só de água, então o Cloba espera juntar isso:";
    html = `<p class="wdt-verdict">${lead}</p>
      ${row(c.weighs >= WDT_SCALE.weighs, "Pesagens desde o começo", `${c.weighs} de ${WDT_SCALE.weighs}`)}
      ${row(c.span >= WDT_SCALE.span, "Dias entre a 1ª e a última", `${c.span} de ${WDT_SCALE.span}`)}
      ${row(c.s.spendN >= WDT_SCALE.closed && c.share >= WDT_SCALE.share, "Dias de comida fechados", c.s.spendN >= WDT_SCALE.closed ? `${Math.round(c.share * 100)}% (precisa ${WDT_SCALE.share * 100}%)` : `${c.s.spendN} de ${WDT_SCALE.closed}`)}`;
  }
  el.innerHTML = `<div class="section-title wsl-title">⚖️ A conta bate com a balança? ${wslQ("wdt-scale")}</div><div class="card wdt-card">${html}</div>`;
}

/* ---------------- 🔀 O que anda junto ---------------- */

/* Divide os dias em dois grupos e compara a média. `strong` pede t de Welch >= 2,2 e
 * 5% de diferença: sem isso é acaso, e a tela diz "não muda". */
function wdtSplit(rows) {
  const a = rows.filter((r) => r.yes).map((r) => r.v);
  const b = rows.filter((r) => !r.yes).map((r) => r.v);
  const ready = a.length >= WDT_CROSS_MIN && b.length >= WDT_CROSS_MIN;
  if (!ready) return { ready, na: a.length, nb: b.length };
  const ma = wdtAvg(a), mb = wdtAvg(b);
  const variance = (l, m) => l.reduce((s, v) => s + (v - m) ** 2, 0) / (l.length - 1);
  const se = Math.sqrt(variance(a, ma) / a.length + variance(b, mb) / b.length);
  const t = se ? (ma - mb) / se : ma === mb ? 0 : Infinity;
  return { ready, na: a.length, nb: b.length, ma, mb, strong: Math.abs(t) >= 2.2 && Math.abs(ma - mb) / (Math.abs(mb) || 1) >= 0.05 };
}

function wdtMedian(vals) {
  const s = [...vals].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function wdtCrossList() {
  const today = toIsoDate();
  const dates = [];
  for (let i = WDT_CROSS_BACK; i >= 1; i--) dates.push(watchAddDays(today, -i));
  const sleepOf = (iso) => watchMetricVal("sleep", iso);
  const trained = (iso) => (watchDay(iso) ? watchAnTrained(watchDay(iso)) : null);
  const food = new Map();
  if (wdtDb()) dates.forEach((iso) => { const x = wdtDay(iso); if (x && x.state === "closed") food.set(iso, x.kcal); });
  const screenDaysOf = (healthDb.screen && healthDb.screen.days) || {};
  const screenOf = (iso) => { const d = screenDaysOf[iso]; return d && !d.cut ? screenDayMinutes(d) : null; };
  const kcal = (v) => `${watchInt(v)} kcal`;
  const hours = (v) => watchHours(Math.round(v));
  // of(iso) = o valor do lado; corta na mediana da pessoa (metade dos dias de cada lado)
  const byMedian = (valueOf, of) => {
    const rows = dates.map((iso) => ({ v: valueOf(iso), x: of(iso) })).filter((r) => r.v !== null && r.v !== undefined && r.x !== null);
    const cut = rows.length ? wdtMedian(rows.map((r) => r.x)) : 0;
    return { cut, rows: rows.map((r) => ({ v: r.v, yes: r.x > cut })) };
  };
  const byTest = (valueOf, test) => dates.map((iso) => ({ v: valueOf(iso), yes: test(iso) })).filter((r) => r.v !== null && r.v !== undefined && r.yes !== null);
  const eaten = (iso) => (food.has(iso) ? food.get(iso) : null);
  const list = [];
  if (food.size) {
    const s = byMedian(eaten, sleepOf);
    list.push({ icon: "😴", title: "Sono e fome", yes: `dormindo mais de ${hours(s.cut)}`, no: "dormindo menos", what: "comeu", fmt: kcal, r: wdtSplit(s.rows) });
    list.push({ icon: "🏋️", title: "Treino e comida", yes: "em dia de treino", no: "em dia sem treino", what: "comeu", fmt: kcal, r: wdtSplit(byTest(eaten, trained)) });
    list.push({ icon: "🍻", title: "Fim de semana", yes: "no sábado e no domingo", no: "de segunda a sexta", what: "comeu", fmt: kcal, r: wdtSplit(byTest(eaten, (iso) => [0, 6].includes(new Date(`${iso}T12:00:00`).getDay()))) });
  }
  const scr = byMedian(sleepOf, (iso) => screenOf(watchAddDays(iso, -1)));
  if (scr.rows.length) list.push({ icon: "📱", title: "Tela e sono", yes: `com mais de ${hours(scr.cut)} de tela na véspera`, no: "com menos tela", what: "dormiu", fmt: hours, r: wdtSplit(scr.rows) });
  list.push({ icon: "🏃", title: "Treino e sono", yes: "depois de dia com treino", no: "depois de dia sem treino", what: "dormiu", fmt: hours, r: wdtSplit(byTest(sleepOf, (iso) => trained(watchAddDays(iso, -1)))) });
  return list;
}

function renderWatchCross() {
  const el = document.getElementById("watchCross");
  if (!el) return;
  const list = watchSelDate() === toIsoDate() ? wdtCrossList() : [];
  const strong = list.filter((x) => x.r.ready && x.r.strong);
  const flat = list.filter((x) => x.r.ready && !x.r.strong);
  const wait = list.filter((x) => !x.r.ready && x.r.na + x.r.nb > 0);
  el.hidden = !(strong.length + flat.length + wait.length);
  if (el.hidden) {
    el.innerHTML = "";
    return;
  }
  const names = (l) => l.map((x) => `${x.icon} ${x.title}`).join(", ");
  el.innerHTML = `<div class="section-title wsl-title">🔀 O que anda junto ${wslQ("wdt-cross")}</div>
    <div class="card wdt-card">
      ${strong.map((x) => {
        const top = Math.max(x.r.ma, x.r.mb) * 1.05;
        return `<div class="wdt-cross"><div class="wdt-cross-title">${x.icon} ${x.title}</div>
          <p>Tu ${x.what} <b>${x.fmt(Math.abs(x.r.ma - x.r.mb))} ${x.r.ma > x.r.mb ? "a mais" : "a menos"}</b> ${escapeHtml(x.yes)}.</p>
          ${wdtBar("", `${escapeHtml(x.yes)} <small>(${x.r.na} dias)</small>`, x.r.ma, top, "var(--blue)", x.fmt(x.r.ma))}
          ${wdtBar("", `${escapeHtml(x.no)} <small>(${x.r.nb} dias)</small>`, x.r.mb, top, "var(--muted)", x.fmt(x.r.mb))}
        </div>`;
      }).join("")}
      ${flat.length ? `<p class="wdt-foot">🤝 Sem diferença clara: ${escapeHtml(names(flat))}.</p>` : ""}
      ${wait.length ? `<p class="wdt-foot">⏳ Juntando dias: ${escapeHtml(wait.map((x) => `${x.icon} ${x.title} (${Math.min(x.r.na, WDT_CROSS_MIN) + Math.min(x.r.nb, WDT_CROSS_MIN)} de ${WDT_CROSS_MIN * 2})`).join(", "))}.</p>` : ""}
    </div>`;
}

/* ---------------- Atalhos do topo ---------------- */

const WDT_JUMPS = [
  ["watchDiet", "🍽️ Comida"], ["watchCloba", "🤡 Papo"], ["watchSleep", "😴 Sono"], ["watchBody", "🧬 Corpo"], ["watchScale", "⚖️ Balança"],
  ["watchWeek", "🗓️ Semana"], ["watchTrend", "📈 Melhorando?"], ["watchCross", "🔀 Junto"], ["watchMonths", "📜 Meses"],
];

function renderWatchJump() {
  const el = document.getElementById("watchJump");
  if (!el) return;
  el.innerHTML = WDT_JUMPS.filter(([id]) => { const x = document.getElementById(id); return x && !x.hidden && x.innerHTML.trim(); })
    .map(([id, label]) => `<button type="button" class="chip-btn" data-click="wdtJump" data-id="${id}">${label}</button>`).join("");
}

/* ---------------- Encaixe no Raio-X ---------------- */

// 🍽️ e 🥩 viram assunto da análise: ganham de graça dia, semana, mês, ano e dia da semana
Object.assign(WATCH_METRICS, {
  food: {
    icon: "🍽️", name: "Calorias comidas", color: "var(--gold-2)", better: "none", noBest: true, diet: true,
    get: (d, date) => { const x = wdtDay(date); return x && x.state === "closed" ? x.kcal : undefined; },
    fmt: (v) => `${watchInt(v)} kcal`, unit: "",
    about: "O que tu anotou no Ozemtoba. Só entra dia fechado: refeições anotadas e nada esperando a conta.",
  },
  protein: {
    icon: "🥩", name: "Proteína", color: "var(--blue)", better: "up", diet: true,
    get: (d, date) => { const x = wdtDay(date); return x && x.state === "closed" && x.p !== null ? x.p : undefined; },
    fmt: (v) => `${watchInt(v)} g`, unit: "",
    goal: () => { const db = wdtDb(); return (db && dietGoal(db).p) || 0; },
    about: "Gramas de proteína anotadas no Ozemtoba, só nos dias fechados e com a proteína de tudo preenchida.",
  },
});
WATCH_TREND_KEYS.push("protein");

Object.assign(WSL_HELP, {
  "wdt-focus": {
    title: "❔ 🎯 Foco da semana",
    body: [
      ["🎯 Como o Cloba escolhe", "Compara a média dos teus últimos 7 dias com a tua meta e pega o hábito mais longe dela.\n**Caloria acima da meta** conta em dobro: 10% a mais todo dia já segura o peso.\n**Força** só vira foco quando o resto tá em dia. A meta é 2 dias por semana, a recomendação da OMS."],
      ["📏 Quando entra na conta", "**Sono e passos**: 4 dias com dado.\n**Comida**: 3 dias fechados.\n**Força**: treino anotado no Toba Fit."],
      ["🎨 As cores", "**Verde**: na meta ou bem perto.\n**Amarelo**: um pouco longe.\n**Vermelho**: 20% ou mais de distância."],
    ],
  },
  "wdt-day": {
    title: "❔ 🍽️ Comida do dia",
    body: [
      ["🍽️ Comeu", "A soma do que tu anotou no Ozemtoba.\nO **+** do lado do número avisa que falta conta: o valor real é maior."],
      ["🔥 Gastou", "**Basal**: o que o corpo gasta parado. Vem da balança, ou do relógio se tu escolheu isso nas Calorias.\n**Ativas**: o que tu queimou se mexendo, pelo relógio.\n**Digestão**: uns 10% do total.\n\nO **~** quer dizer estimado pela média de 4 semanas."],
      ["🎯 Dá pra confiar?", "É estimativa. Relógio e rótulo erram, e um dia sozinho diz pouco. A média de vários dias vale bem mais."],
      ["✍️ As marcas", "**✓** comeu o combinado\n**🔁** comeu diferente\n**✕** pulou\n**○** sem anotar\n**⏳** esperando a conta\n**🍰** fora do plano"],
    ],
  },
  "wdt-week": {
    title: "❔ 🍽️ Comida em 7 dias",
    body: [
      ["✅ Dia fechado", "Pelo menos 80% das refeições do plano anotadas, nada esperando a conta e um total que faz sentido pra um dia inteiro. Hoje nunca entra."],
      ["🤷 Dia sem anotação", "Fica fora. Se contasse como zero, a média ia dizer que tu comeu menos do que comeu."],
      ["⚖️ Saldo", "**Negativo**: gastou mais do que comeu, o peso tende a descer.\n**Positivo**: o contrário.\n\nCerca de 7.700 kcal valem 1 kg de gordura."],
    ],
  },
  "wdt-scale": {
    title: "❔ ⚖️ A conta bate com a balança?",
    body: [
      ["🧮 A conta", "O saldo médio dos dias fechados, transformado em kg por semana."],
      ["⚖️ A balança", "O ritmo das pesagens do mesmo período. Pesagem de antes da dieta não entra."],
      ["🕵️ Pra que serve", "Relógio e anotação erram. Quando os dois discordam por semanas, a balança mostra o teu gasto de verdade, e a meta de calorias pode ser ajustada por ele."],
      ["🤝 Quando bate", "Diferença menor que 0,3 kg por semana é oscilação de água."],
    ],
  },
  "wdt-cross": {
    title: "❔ 🔀 O que anda junto",
    body: [
      ["🔀 O que é", "O Cloba separa os teus dias em dois grupos e compara a média de cada um, nos últimos 4 meses."],
      ["🧪 Quando aparece", "Precisa de 7 dias de cada lado e de uma diferença grande demais pra ser só acaso. Senão ele diz que não achou diferença."],
      ["⚠️ Cuidado", "Andar junto não prova que um causa o outro. É pista pra testar, não sentença."],
    ],
  },
});

function renderWatchDietAll() {
  [renderWatchFocus, renderWatchDiet, renderWatchDietWeek, renderWatchDietScale, renderWatchCross, renderWatchJump].forEach((fn) => {
    try { fn(); } catch (err) { console.error(`Raio-X: erro em ${fn.name}`, err); } // a comida nunca derruba o resto do Raio-X
  });
}

tobaActions({
  wdtJump(el) {
    const x = document.getElementById(el.dataset.id);
    if (x) x.scrollIntoView({ behavior: "smooth", block: "start" });
  },
});

// Voltou do Ozemtoba (página guardada pelo navegador) ou anotou em outra aba: refaz as contas
window.addEventListener("pageshow", (e) => { if (e.persisted) renderWatch(); });
window.addEventListener("storage", (e) => { if (e.key === WDT_KEY) renderWatch(); });
