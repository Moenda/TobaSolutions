/* =====================================================================
 * Toba Routine · regras puras da Agenda (v3.23)
 * Régua do dia com a noite dobrada, brechas, a resposta do topo, o que fica
 * lado a lado e a hora nova de quem foi arrastado. Não grava nada, não mexe na
 * tela. Depende de routine-metrics.js.
 * ===================================================================== */
const AGENDA_MIN_GAP = 30; // brecha a partir de 30 min
const AGENDA_MIN_FOLD = 120; // só dobra 2 h de sono pra cima
const AGENDA_SNAP = 15; // arrastar anda de 15 em 15 min

const agendaToTime = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// "1h30", "45m": cabe na coluna de 42 px da semana
function agendaShortMinutes(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  return total && total < 60 ? `${total}m` : routineFormatMinutes(total).replace(" min", "m");
}

/* Pedaços em que TODOS os dias da tela só dormem: [[início, fim]]. Coisa marcada
 * no meio da noite (com 30 min de respiro) não fica escondida na dobra. */
function calcAgendaFolds(agendas) {
  let folds = null;
  agendas.forEach((agenda) => {
    let free = agenda.blocks.filter((b) => b.kind === "sleep").map((b) => [b.start, b.end]);
    [...agenda.timed, ...agenda.blocks.filter((b) => b.kind !== "sleep")].forEach((item) => {
      const from = Math.floor(item.start / 60) * 60 - 30;
      const to = Math.ceil(Math.max(item.end, item.start + 1) / 60) * 60;
      free = free.flatMap(([a, b]) => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]].filter(([x, y]) => y > x)));
    });
    folds = folds === null ? free : folds.flatMap(([a, b]) => free.map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x));
  });
  // Dobra só o que encosta na meia-noite (a noite), não a soneca do meio do dia
  return (folds || []).filter(([a, b]) => b - a >= 30 && (a === 0 || b === 1440)).sort((x, y) => x[0] - y[0]);
}

/* Régua: minuto -> px, com as dobras valendo `foldPx`. `ends` = acaba às 24 h */
function buildAgendaScale(folds, hourPx, foldPx) {
  const used = folds.reduce((sum, [a, b]) => sum + b - a, 0) >= AGENDA_MIN_FOLD ? folds : [];
  const parts = [];
  let cursor = 0;
  let top = 0;
  const push = (start, end, fold) => {
    const px = fold ? foldPx : ((end - start) / 60) * hourPx;
    parts.push({ start, end, fold, top, px });
    top += px;
  };
  used.forEach(([a, b]) => {
    if (a > cursor) push(cursor, a, false);
    push(a, b, true);
    cursor = b;
  });
  if (cursor < 1440) push(cursor, 1440, false);
  const y = (min) => {
    const m = Math.max(0, Math.min(1440, min));
    const part = parts.find((p) => m <= p.end) || parts[parts.length - 1];
    return part.top + ((m - part.start) / (part.end - part.start)) * part.px;
  };
  const at = (px) => {
    const v = Math.max(0, Math.min(top, px));
    const part = parts.find((p) => v <= p.top + p.px) || parts[parts.length - 1];
    return part.start + ((v - part.top) / part.px) * (part.end - part.start);
  };
  return { parts, height: top, y, at, folds: parts.filter((p) => p.fold) };
}

// Intervalos [início, fim] sem nada do dia fixo nem coisa com horário
function calcAgendaGaps(agenda, from = 0) {
  if (agenda.allDay.some((e) => e.busy)) return []; // dia tomado
  const busy = [...agenda.blocks, ...agenda.timed].map((i) => [i.start, Math.max(i.end, i.start)]).sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let cursor = from;
  busy.forEach(([start, end]) => {
    if (start - cursor >= AGENDA_MIN_GAP) gaps.push([cursor, start]);
    cursor = Math.max(cursor, end);
  });
  if (1440 - cursor >= AGENDA_MIN_GAP) gaps.push([cursor, 1440]);
  return gaps;
}

const agendaIsMarkable = (i) => ["routine", "oneoff", "garden"].includes(i.kind);

function calcAgendaDone(agenda) {
  const all = [...agenda.timed, ...agenda.untimed].filter(agendaIsMarkable);
  return { done: all.filter((i) => i.done).length, total: all.length };
}

/* A resposta do topo no Dia: quanto sobra, a maior brecha, o que vem agora e a task
 * da fila que cabe. */
function calcAgendaDay(db, agenda, now = new Date()) {
  const today = toIsoDate(now);
  const past = agenda.date < today;
  const isToday = agenda.date === today;
  const nowMin = isToday ? now.getHours() * 60 + now.getMinutes() : 0;
  const load = past ? null : calcRoutineDayLoad(db, agenda.date, { now });
  const free = load ? load.free : 0;
  const gaps = past ? [] : calcAgendaGaps(agenda, nowMin);
  const best = gaps.reduce((a, g) => (!a || g[1] - g[0] > a[1] - a[0] ? g : a), null);
  const next = isToday ? agenda.timed.find((i) => i.start > nowMin && !i.done && !i.skipped) || null : null;
  const fits = !past && best && free >= AGENDA_MIN_GAP
    ? routineOneoffsOf(db).filter((o) => !o.archivedAt).map((o) => ({ oneoff: o, need: routineOneoffStatus(o, today).toPlan }))
      .filter((x) => x.need > 0 && x.need <= free && !(routineIsIso(x.oneoff.deadline) && x.oneoff.deadline < agenda.date))
      .sort((a, b) => (a.oneoff.deadline || "9999").localeCompare(b.oneoff.deadline || "9999"))[0] || null
    : null;
  return { past, isToday, nowMin, free, busyDay: agenda.allDay.some((e) => e.busy), gaps, best, next, fits, ...calcAgendaDone(agenda) };
}

// Semana: livre de cada dia que ainda vem, a soma e o mais folgado
function calcAgendaWeek(db, agendas, now = new Date()) {
  const today = toIsoDate(now);
  const days = agendas.map((a) => ({ date: a.date, past: a.date < today, ...calcAgendaDone(a), free: a.date < today ? null : calcRoutineDayLoad(db, a.date, { now }).free }));
  const ahead = days.filter((d) => !d.past);
  return { days, total: ahead.reduce((sum, d) => sum + d.free, 0), best: ahead.reduce((a, d) => (!a || d.free > a.free ? d : a), null), ahead: ahead.length };
}

// Lado a lado quando dois se encostam (com a altura mínima contando)
function layoutAgendaItems(items, scale, minPx) {
  const placed = items.map((item) => {
    const top = scale.y(item.start);
    const height = Math.max(minPx, scale.y(item.end) - top);
    return { item, top, height, bottom: top + height, col: 0, cols: 1 };
  }).sort((a, b) => a.top - b.top);
  let group = [];
  let groupEnd = -1;
  const closeGroup = () => {
    const cols = group.reduce((max, p) => Math.max(max, p.col + 1), 1);
    group.forEach((p) => { p.cols = cols; });
    group = [];
  };
  placed.forEach((p) => {
    // Os do fim do dia sobem pra caber em cima da meia-noite
    if (p.bottom > scale.height) {
      p.top = Math.max(0, scale.height - p.height);
      p.bottom = p.top + p.height;
    }
    if (group.length && p.top >= groupEnd - 0.5) closeGroup();
    const used = group.filter((g) => g.bottom > p.top + 0.5).map((g) => g.col);
    while (used.includes(p.col)) p.col += 1;
    group.push(p);
    groupEnd = group.length === 1 ? p.bottom : Math.max(groupEnd, p.bottom);
  });
  if (group.length) closeGroup();
  return placed;
}

// Quem pode ser arrastado: rotina com hora e evento que cabe inteiro nesse dia
function agendaCanMove(item) {
  if (item.kind === "routine") return true;
  return item.kind === "event" && !item.fromYesterday && !item.toTomorrow;
}

// Minuto novo, de 15 em 15, sem passar da meia-noite (nem dos dois lados)
function snapAgendaStart(item, minute) {
  const span = Math.max(0, item.end - item.start);
  const last = Math.floor((1440 - Math.max(span, AGENDA_SNAP)) / AGENDA_SNAP) * AGENDA_SNAP;
  return Math.max(0, Math.min(last, Math.round(minute / AGENDA_SNAP) * AGENDA_SNAP));
}
