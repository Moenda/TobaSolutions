/* =====================================================================
 * Toba Routine · módulo Calendar (desde v1.49, folhinha na v3.12)
 * Eventos com dia marcado: cirurgia dia 04/11, churrasco no sábado,
 * viagem de 3 dias. Não é rotina (não repete na semana) nem task (não
 * precisa achar dia). Topo = folhinha de parede no dia do próximo evento:
 * ao abrir, as folhas dos dias que faltam são arrancadas. Embaixo, o mês
 * (viagem é uma faixa só), o dia aberto dentro dele, "Depois vem" e "Já foi".
 * Criar/editar é na folha de routine-events.js (a mesma da Agenda).
 * Os eventos também aparecem na Agenda, descontam do tempo livre e o
 * "dia tomado" não recebe task (regras em routine-metrics.js).
 * Banco: TOBA_ROUTINE_DB.events (formato no topo do routine-core.js).
 * URL: ?date=AAAA-MM-DD abre com esse dia escolhido.
 * ===================================================================== */
const CALENDAR_PAST_STEP = 30; // "Já foi" mostra de 30 em 30
const CALENDAR_LANES = 2; // faixas de viagem por semana; o resto vira "+1"
const CALENDAR_LEAVES = 7; // no máximo 7 folhas voando, mesmo faltando 80 dias
const CALENDAR_MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const calendarState = (() => {
  const date = new URLSearchParams(location.search).get("date");
  const today = toIsoDate();
  const selected = routineIsIso(date) ? date : today;
  return { month: selected.slice(0, 7), selected, today, pastOpen: false, pastShown: CALENDAR_PAST_STEP };
})();

const calendarStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const calendarColor = (event) => tobaColorOf(event.emoji); // mesmo emoji, mesma cor
const calendarShortDate = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const calendarMonthName = (iso) => CALENDAR_MONTHS[Number(iso.slice(5, 7)) - 1];

function calendarMonthLabel(month) {
  const name = calendarMonthName(month);
  return `${name[0].toUpperCase()}${name.slice(1)} <span>${month.slice(0, 4)}</span>`;
}

function calendarAddMonths(month, delta) {
  const date = new Date(`${month}-15T12:00:00`);
  date.setMonth(date.getMonth() + delta);
  return toIsoDate(date).slice(0, 7);
}

// Vermelho de folhinha: domingo e feriado
function calendarIsRed(iso) {
  const holiday = calendarHoliday(iso);
  return new Date(`${iso}T12:00:00`).getDay() === 0 || Boolean(holiday && !holiday.optional);
}

/* ---------------------------------------------------------------------
 * Topo: a folhinha
 * ------------------------------------------------------------------- */
function calendarLeafHtml(iso) {
  const moon = calendarMoon(iso);
  return `
    <span class="cal-leaf-month">${calendarMonthName(iso)}</span>
    <strong class="${calendarIsRed(iso) ? "is-red" : ""}">${Number(iso.slice(8))}</strong>
    <span class="cal-leaf-week">${eventWeekday(iso).toLowerCase()} <i title="${moon.name}">${moon.emoji}</i></span>`;
}

// O que dizer do próximo: { leaf: dia da folha, count, when }
function calendarNextInfo(event, now) {
  const today = toIsoDate(now);
  const days = routineDayDiff(today, event.date);
  const allDay = routineEventIsAllDay(event);
  const last = routineEventLastDay(event);
  const day = (iso) => `${eventWeekday(iso).toLowerCase()}, ${calendarShortDate(iso)}`;
  const start = allDay ? 0 : routineTimeToMin(event.time);
  const hours = allDay ? "" : `${routineClock(start)} às ${routineClock(start + routineEventSpan(event))}`;
  if (days > 0) return { leaf: event.date, count: days === 1 ? "É amanhã" : `Faltam ${days} dias`, when: last !== event.date ? `Até ${day(last)}` : hours || "Dia inteiro" }; // o dia já está na folhinha
  if (allDay) {
    const total = routineDayDiff(event.date, last) + 1;
    return { leaf: today, count: total > 1 ? `Dia ${1 - days} de ${total}` : "É hoje!", when: total > 1 ? `Até ${day(last)}` : "Dia inteiro" };
  }
  const left = Math.ceil((new Date(`${event.date}T${event.time}:00`) - now) / 60000);
  return { leaf: today, count: left > 0 ? `Começa em ${routineFormatMinutes(left)}` : "Rolando agora", when: left > 0 ? `Hoje, ${hours}` : `Vai até ${routineClock(start + routineEventSpan(event))}` };
}

function renderCalendarNext(now, upcoming) {
  const today = toIsoDate(now);
  const next = upcoming[0];
  const box = document.getElementById("calHero");
  const holiday = next ? null : calendarNextHoliday(today);
  const info = next ? calendarNextInfo(next, now) : { leaf: today };
  const behind = Math.min(4, next ? Math.max(0, routineDayDiff(info.leaf, routineEventLastDay(next))) + 2 : 2);
  const hd = holiday ? routineDayDiff(today, holiday.date) : 0;
  const html = `
    <button type="button" class="cal-leaf" style="--behind:${behind}" data-click="showCalendarLeaf" data-date="${info.leaf}" aria-label="Ver ${calendarShortDate(info.leaf)} no mês">
      <span class="cal-leaf-page">${calendarLeafHtml(info.leaf)}</span>
    </button>
    ${next ? `
    <button type="button" class="cal-next-body" style="--rc:${calendarColor(next)}" data-click="openRoutineEvent" data-id="${escapeHtml(next.id)}">
      <span class="cal-next-count">${info.count}</span>
      <span class="cal-next-name">${escapeHtml(next.emoji)} ${escapeHtml(next.name)}</span>
      <span class="cal-next-when">${info.when}</span>
      ${next.note ? `<span class="cal-next-note">📝 ${escapeHtml(next.note)}</span>` : ""}
    </button>` : `
    <div class="cal-next-body">
      <span class="cal-next-name">Nada marcado</span>
      <span class="cal-next-when">Próximo feriado: ${holiday.emoji} ${holiday.name}, ${hd === 0 ? "é hoje" : hd === 1 ? "amanhã" : `em&nbsp;${hd}&nbsp;dias`}</span>
      <button type="button" class="cal-next-add" data-click="newRoutineEvent">+ Marcar um rolê</button>
    </div>`}`;
  if (box.dataset.html === html) return; // o relógio passa aqui toda hora: só mexe se mudou
  box.dataset.html = html;
  box.innerHTML = html;
}

/* Arranca as folhas de hoje até o dia do evento, uma por dia (faltando muito, pula
 * algumas). Uma vez por evento por dia; tocar na folhinha repete. */
function tearCalendarLeaves(from, to) {
  const leaf = document.querySelector("#calHero .cal-leaf");
  const days = routineDayDiff(from, to);
  if (!leaf || days < 1 || calendarStill() || typeof leaf.animate !== "function") return;
  leaf.querySelectorAll(".is-torn").forEach((el) => el.remove());
  const count = Math.min(days, CALENDAR_LEAVES);
  const page = leaf.querySelector(".cal-leaf-page");
  for (let i = 0; i < count; i++) {
    const day = routineAddDays(from, Math.round((i * days) / count));
    const torn = document.createElement("span");
    torn.className = "cal-leaf-page is-torn";
    torn.setAttribute("aria-hidden", "true");
    torn.innerHTML = calendarLeafHtml(day);
    torn.style.zIndex = String(count - i + 1);
    leaf.appendChild(torn);
    const side = i % 2 ? 1 : -1;
    // Começa devagar e vai acelerando, feito quem arranca várias
    const delay = 260 + (i ? 240 * (1 - 0.78 ** i) / 0.22 : 0);
    const anim = torn.animate([
      { transform: "none", opacity: 1 },
      { transform: `rotate(${side * 5}deg) translate(${side * 4}px, 8px)`, opacity: 1, offset: 0.25 },
      { transform: `rotate(${side * 34}deg) translate(${side * 46}px, 150px)`, opacity: 0 },
    ], { duration: 520, delay, easing: "cubic-bezier(.45,0,.75,.5)", fill: "both" });
    anim.onfinish = () => torn.remove();
    if (i === count - 1) {
      page.animate([{ transform: "none" }, { transform: "rotate(-2.2deg)" }, { transform: "rotate(1.2deg)" }, { transform: "none" }], { duration: 420, delay: delay + 180, easing: "ease-out" });
      const label = document.querySelector("#calHero .cal-next-count");
      if (label) label.animate([{ transform: "scale(1)" }, { transform: "scale(1.09)" }, { transform: "scale(1)" }], { duration: 360, delay: delay + 200, easing: "ease-out" });
    }
  }
}

function tearCalendarOnOpen() {
  const next = routineUpcomingEvents(routineDb)[0];
  const today = toIsoDate();
  if (!next || next.date <= today) return;
  const key = `${next.id}|${next.date}|${today}`;
  try {
    if (sessionStorage.getItem("toba_calendar_torn") === key) return;
    sessionStorage.setItem("toba_calendar_torn", key);
  } catch (err) {
    // sem sessionStorage: arranca toda vez
  }
  tearCalendarLeaves(today, next.date);
}

function showCalendarLeaf(el) {
  const date = el.dataset.date;
  tearCalendarLeaves(toIsoDate(), date);
  if (date !== calendarState.selected || date.slice(0, 7) !== calendarState.month) goCalendar(date);
}

/* ---------------------------------------------------------------------
 * O mês
 * ------------------------------------------------------------------- */
// Uma semana: cada dia com os emojis, e os eventos de vários dias em faixa
function calendarWeek(days) {
  const singles = days.map(() => []);
  const spans = new Map();
  const busy = days.map(() => false);
  days.forEach((day, i) => {
    routineEventsOn(routineDb, day).forEach((slot) => {
      const event = slot.event;
      if (slot.fromYesterday) return;
      if (slot.allDay && event.busy) busy[i] = true;
      if (routineEventLastDay(event) === event.date) {
        singles[i].push(event);
        return;
      }
      const key = `${event.id}|${event.date}`;
      if (!spans.has(key)) spans.set(key, { event, from: i, to: i });
      spans.get(key).to = i;
    });
  });
  const lanes = [];
  const extra = days.map(() => 0);
  [...spans.values()].sort((a, b) => a.from - b.from || b.to - a.to).forEach((span) => {
    let lane = lanes.findIndex((to) => to < span.from);
    if (lane < 0) lane = lanes.length;
    if (lane >= CALENDAR_LANES) {
      for (let i = span.from; i <= span.to; i++) extra[i] += 1;
      return;
    }
    lanes[lane] = span.to;
    span.lane = lane;
  });
  return { singles, busy, extra, lanes: lanes.length, spans: [...spans.values()].filter((s) => s.lane !== undefined) };
}

function calendarMonthHtml(month, selected, today) {
  const first = `${month}-01`;
  const start = routineAddDays(first, -((new Date(`${first}T12:00:00`).getDay() + 6) % 7));
  const rows = [];
  for (let w = 0; w < 6; w++) {
    const days = Array.from({ length: 7 }, (_, i) => routineAddDays(start, w * 7 + i));
    if (w && days[0].slice(0, 7) !== month) break;
    const week = calendarWeek(days);
    const cells = days.map((day, i) => {
      const events = week.singles[i];
      const holiday = calendarHoliday(day);
      const total = events.length + week.extra[i];
      const shown = total > 2 ? 1 : 2;
      const more = total - Math.min(shown, events.length);
      const names = [...events, ...week.spans.filter((s) => s.from <= i && s.to >= i).map((s) => s.event)].map((e) => e.name);
      const label = [`${eventWeekday(day)} ${Number(day.slice(8))} de ${calendarMonthName(day)}`, holiday ? holiday.name : "", ...names, week.busy[i] ? "dia tomado" : ""].filter(Boolean).join(", ");
      const classes = ["cal-day", day.slice(0, 7) !== month ? "is-out" : "", day === today ? "is-today" : "", day < today ? "is-past" : "", calendarIsRed(day) ? "is-red" : "", week.busy[i] ? "is-busy" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${classes}" data-click="selectCalendarDay" data-date="${day}" aria-pressed="${day === selected}"${day === today ? ' aria-current="date"' : ""} aria-label="${escapeHtml(label)}">
        <strong>${Number(day.slice(8))}</strong>
        <span class="cal-day-emojis">${events.slice(0, shown).map((e) => `<i data-event="${escapeHtml(e.id)}">${escapeHtml(e.emoji)}</i>`).join("")}${more > 0 ? `<em>+${more}</em>` : ""}</span>
      </button>`;
    }).join("");
    const bands = week.spans.map((s) => {
      const opens = days[s.from] === s.event.date;
      const closes = days[s.to] === routineEventLastDay(s.event);
      return `<span class="cal-band${opens ? " is-open" : ""}${closes ? " is-close" : ""}${days[s.to] < today ? " is-past" : ""}" data-event="${escapeHtml(s.event.id)}" style="--from:${s.from};--len:${s.to - s.from + 1};--lane:${s.lane};--rc:${calendarColor(s.event)}">${escapeHtml(s.event.emoji)}${s.to > s.from ? ` <b>${escapeHtml(s.event.name)}</b>` : ""}</span>`;
    }).join("");
    rows.push(`<div class="cal-week" style="--lanes:${week.lanes}">${cells}${bands}</div>`);
  }
  return rows.join("");
}

function renderCalendarMonth(today, slide = 0) {
  const { month, selected } = calendarState;
  document.getElementById("calMonthLabel").innerHTML = calendarMonthLabel(month);
  document.getElementById("calTodayBtn").hidden = month === today.slice(0, 7) && selected === today;
  const grid = document.getElementById("calGrid");
  grid.innerHTML = calendarMonthHtml(month, selected, today);
  if (slide && !calendarStill() && typeof grid.animate === "function") {
    grid.animate([{ transform: `translateX(${slide * 34}px)`, opacity: 0.15 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.8,.3,1)" });
  }
  const holidays = Object.values(calendarHolidays(Number(month.slice(0, 4)))).filter((h) => h.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  // Carnaval são dois dias: um botão só
  document.getElementById("calHolidays").innerHTML = holidays.filter((h, i) => !i || holidays[i - 1].name !== h.name)
    .map((h) => `<button type="button" class="${h.optional ? "is-optional" : ""}" data-click="selectCalendarDay" data-date="${h.date}"><b>${Number(h.date.slice(8))}</b> ${h.emoji} ${h.name}</button>`).join("");
}

/* ---------------------------------------------------------------------
 * O dia aberto, dentro do mês
 * ------------------------------------------------------------------- */
function calendarRowHtml(event, { when, lead, side = "", past = false }) {
  return `
    <button type="button" class="cal-row${past ? " is-past" : ""}" style="--rc:${calendarColor(event)}" data-click="openRoutineEvent" data-id="${escapeHtml(event.id)}">
      ${lead}
      <span class="cal-row-body">
        <span class="cal-row-name">${escapeHtml(event.name)}</span>
        <span class="cal-row-when">${when}${event.yearly ? " 🔁" : ""}${event.busy ? " 🚫" : ""}${event.remind === false ? " 🔕" : ""}</span>
        ${event.note ? `<span class="cal-row-note">📝 ${escapeHtml(event.note)}</span>` : ""}
      </span>
      ${side}
    </button>`;
}

function renderCalendarDay(now) {
  const today = toIsoDate(now);
  const day = calendarState.selected;
  const slots = routineEventsOn(routineDb, day);
  const holiday = calendarHoliday(day);
  const name = day === today ? "Hoje" : day === routineAddDays(today, 1) ? "Amanhã" : eventWeekday(day);
  const load = day >= today && routineDb.dayPlan && routineDb.dayPlan.configured ? calcRoutineDayLoad(routineDb, day, { now }) : null;
  const notes = [];
  if (holiday) notes.push(`${holiday.emoji} ${holiday.name}${holiday.optional ? " (nem todo mundo folga)" : ", feriado"}`);
  if (slots.some((s) => s.allDay && s.event.busy)) notes.push("🚫 Dia tomado: o Toba não marca task aqui");
  else if (load) notes.push(load.free > 0 ? `🕰️ ${routineFormatMinutes(load.free)} livres` : "🕰️ Sem tempo livre");
  const rows = slots.map((slot) => calendarRowHtml(slot.event, {
    when: slot.fromYesterday ? `Desde ontem, até ${routineClock(slot.end)}` : routineEventWhen(slot.event).replace("–", " às ").replace(" · ", ", "),
    lead: `<span class="cal-row-icon">${escapeHtml(slot.event.emoji)}</span>`,
    past: routineEventEndAt(slot.event) <= now.getTime(),
  })).join("");
  document.getElementById("calDay").innerHTML = `
    <div class="cal-open-head">
      <h3>${name}<span>${Number(day.slice(8))} de ${calendarMonthName(day)}</span></h3>
      <button type="button" class="cal-open-add" data-click="newRoutineEvent" data-date="${day}" aria-label="Novo evento em ${calendarShortDate(day)}">+</button>
    </div>
    ${notes.length ? `<p class="cal-open-notes">${notes.map((n) => `<span>${n}</span>`).join("")}</p>` : ""}
    ${rows || (holiday ? "" : `<p class="cal-open-empty">Nada marcado nesse dia.</p>`)}
    <a class="cal-agenda-link" href="TobaRoutine-Agenda.html?view=day&date=${day}">Ver hora por hora na Agenda ›</a>`;
}

/* ---------------------------------------------------------------------
 * Depois vem / Já foi
 * ------------------------------------------------------------------- */
function calendarMiniLeaf(iso) {
  return `<span class="cal-mini"><small>${eventWeekday(iso).slice(0, 3).toLowerCase()}</small><b class="${calendarIsRed(iso) ? "is-red" : ""}">${Number(iso.slice(8))}</b></span>`;
}

function calendarListRow(event, today, past = false) {
  const days = routineDayDiff(today, event.date);
  const count = past || days < 0 ? "" : days === 0 ? "hoje" : days === 1 ? "amanhã" : `${days} dias`;
  const last = routineEventLastDay(event);
  const when = last !== event.date ? `Até ${calendarShortDate(last)}` : routineEventWhen(event).replace("–", " às ");
  return calendarRowHtml(event, { when: `${escapeHtml(event.emoji)} ${when}`, lead: calendarMiniLeaf(event.date), side: count ? `<span class="cal-row-count">${count}</span>` : "", past });
}

function calendarByMonth(events, today, past) {
  let month = today.slice(0, 7); // o mês de agora não precisa de título
  return events.map((event) => {
    const m = event.date.slice(0, 7);
    const head = m !== month ? `<h3 class="cal-list-month">${calendarMonthName(m)}${m.slice(0, 4) !== today.slice(0, 4) ? ` de ${m.slice(0, 4)}` : ""}</h3>` : "";
    month = m;
    return head + calendarListRow(event, today, past);
  }).join("");
}

function renderCalendarLists(today, upcoming) {
  const after = upcoming.slice(1); // o primeiro já é a folhinha
  document.getElementById("calUpcoming").innerHTML = after.length ? `<h2 class="cal-list-title">Depois vem</h2><div class="cal-list">${calendarByMonth(after, today, false)}</div>` : "";

  const ahead = new Set(upcoming.map((e) => String(e.id)));
  const past = routineEventsOf(routineDb).filter((e) => !ahead.has(String(e.id)))
    .sort((a, b) => routineEventSortKey(b).localeCompare(routineEventSortKey(a)));
  const { pastOpen, pastShown } = calendarState;
  document.getElementById("calPast").innerHTML = past.length ? `
    <button type="button" class="cal-past-btn" data-click="toggleCalendarPast" aria-expanded="${pastOpen}"><span>Já foi</span><b>${past.length}</b><i>›</i></button>
    ${pastOpen ? `<div class="cal-list">${calendarByMonth(past.slice(0, pastShown), today, true)}</div>
    ${past.length > pastShown ? `<button type="button" class="btn btn-secondary" data-click="moreCalendarPast">Ver mais ${Math.min(CALENDAR_PAST_STEP, past.length - pastShown)}</button>` : ""}` : ""}` : "";
}

function toggleCalendarPast() {
  calendarState.pastOpen = !calendarState.pastOpen;
  renderCalendar();
}

function moreCalendarPast() {
  calendarState.pastShown += CALENDAR_PAST_STEP;
  renderCalendar();
}

/* ---------------------------------------------------------------------
 * Tela inteira
 * ------------------------------------------------------------------- */
function renderCalendar({ slide = 0 } = {}) {
  const now = new Date();
  const today = toIsoDate(now);
  if (today !== calendarState.today) { // virou o dia com a tela aberta
    if (calendarState.selected === calendarState.today) {
      calendarState.selected = today;
      calendarState.month = today.slice(0, 7);
    }
    calendarState.today = today;
  }
  const upcoming = routineUpcomingEvents(routineDb, now);
  calendarState.ahead = upcoming.map((e) => e.id).join();
  renderCalendarNext(now, upcoming);
  renderCalendarMonth(today, slide);
  renderCalendarDay(now);
  renderCalendarLists(today, upcoming);
}

/* ---------------------------------------------------------------------
 * Navegação
 * ------------------------------------------------------------------- */
function goCalendar(date) {
  const before = calendarState.month;
  calendarState.selected = date;
  calendarState.month = date.slice(0, 7);
  writeCalendarUrl();
  renderCalendar({ slide: Math.sign(calendarState.month.localeCompare(before)) });
}

function selectCalendarDay(el) {
  const date = el.dataset.date;
  if (!routineIsIso(date)) return;
  goCalendar(date);
  const again = document.querySelector(`#calGrid [data-date="${date}"]`);
  if (again) again.focus({ preventScroll: true });
  if (!calendarStill()) document.getElementById("calDay").animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
}

function calendarMonthStep(delta) {
  const month = calendarAddMonths(calendarState.month, delta);
  const today = toIsoDate();
  // Escolhe o dia 1 (ou hoje, se voltou pro mês de hoje)
  goCalendar(month === today.slice(0, 7) ? today : `${month}-01`);
}

function writeCalendarUrl() {
  try {
    history.replaceState(null, "", `${location.pathname}?date=${calendarState.selected}`);
  } catch (err) {
    // file:// ou navegador chato: só não lembra o dia
  }
}

// Arrastar o mês de lado: ele acompanha o dedo e troca
function bindCalendarSwipe() {
  const grid = document.getElementById("calGrid");
  let touch = null;
  const drop = () => {
    touch = null;
    grid.style.transform = "";
  };
  grid.addEventListener("touchstart", (event) => {
    const t = event.touches[0];
    touch = t && event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  grid.addEventListener("touchmove", (event) => {
    const t = event.touches[0];
    if (!touch || !t || calendarStill()) return;
    const dx = t.clientX - touch.x;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(t.clientY - touch.y) * 1.5) grid.style.transform = `translateX(${dx * 0.35}px)`;
  }, { passive: true });
  grid.addEventListener("touchcancel", drop, { passive: true });
  grid.addEventListener("touchend", (event) => {
    const t = event.changedTouches[0];
    const from = touch;
    drop();
    if (!from || !t) return;
    const dx = t.clientX - from.x;
    const dy = t.clientY - from.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
    calendarMonthStep(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* ---------------------------------------------------------------------
 * Ganchos
 * ------------------------------------------------------------------- */
// Salvou: o emoji cai no dia dele (só depois de gravado)
function stampCalendarEvent(id) {
  if (calendarStill()) return;
  const marks = document.querySelectorAll(`#calGrid [data-event="${CSS.escape(String(id))}"]`);
  marks.forEach((mark) => {
    if (mark.classList.contains("cal-band")) mark.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
    else mark.animate([{ transform: "translateY(-46px) scale(2.6) rotate(-14deg)", opacity: 0 }, { transform: "scale(0.86)", opacity: 1, offset: 0.62 }, { transform: "scale(1.12)", offset: 0.8 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,.1,.3,1)" });
  });
}

function onRoutineEventsChanged(date, info = {}) {
  const first = () => (routineUpcomingEvents(routineDb)[0] || {}).id;
  if (routineIsIso(date)) goCalendar(date);
  else renderCalendar();
  if (info.kind === "gone") return;
  if (info.id) stampCalendarEvent(info.id);
  // Virou o próximo? A folhinha corre até ele
  if (info.id && info.id === first()) tearCalendarOnOpen();
}

function onRoutineDataSaved() {
  syncRoutineAlerts(routineDb);
}

function onRoutineDataReplaced() {
  syncRoutineAlerts(routineDb);
  renderCalendar();
}

function onRoutinePlanChanged() {
  renderCalendar();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") renderCalendar();
});

// "Começa em 40min" anda sozinho; virou o dia, a tela vira junto
setInterval(() => {
  if (document.hidden) return;
  const now = new Date();
  const upcoming = routineUpcomingEvents(routineDb, now);
  // Virou o dia ou um evento acabou: redesenha tudo
  if (toIsoDate(now) !== calendarState.today || upcoming.map((e) => e.id).join() !== calendarState.ahead) renderCalendar();
  else renderCalendarNext(now, upcoming);
}, 20000);

tobaActions({
  selectCalendarDay,
  showCalendarLeaf,
  toggleCalendarPast,
  moreCalendarPast,
  calendarPrev: () => calendarMonthStep(-1),
  calendarNext: () => calendarMonthStep(1),
  calendarToday: () => goCalendar(toIsoDate()),
});

bindCalendarSwipe();
renderCalendar();
tearCalendarOnOpen();
syncRoutineAlerts(isRoutineDbLoaded ? routineDb : null);

// v2.94: outro app do Toba manda o evento pronto (?novo=<nome>&emoji=&nota=&date=). Só preenche: gravar é no Salvar
(() => {
  const params = new URLSearchParams(location.search);
  const name = params.get("novo");
  if (!name || !isRoutineDbLoaded) return;
  openEventSheet(null, params.get("date") || "");
  document.getElementById("eventName").value = name.slice(0, 60);
  document.getElementById("eventNote").value = (params.get("nota") || "").slice(0, 300);
  routineEventPlace = (params.get("lugar") || "").slice(0, 60); // v3.17: veio do Toba Places
  if (params.get("emoji")) {
    setEventEmoji(params.get("emoji").slice(0, 8));
    routineEventEmojiTouched = true;
  }
  writeCalendarUrl(); // recarregou a página: não abre de novo
})();
