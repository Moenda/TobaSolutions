/* =====================================================================
 * Toba Routine · folha de evento do Calendar (desde v1.49)
 * Criar / editar / apagar um evento (cirurgia, churrasco, viagem...).
 * Usado pelo Calendar e pela Agenda, depois do routine-core.js. Quem grava
 * é o saveRoutineDb() do core; formato em routine-core.js (events).
 * Cada página pode definir onRoutineEventsChanged(date, info) para redesenhar
 * (info = { id, kind: "new"|"edit"|"gone"|"back" }).
 * v3.12: precisa do routine-dates.js antes (feriado e leitor de "sábado 13h").
 * ===================================================================== */
const ROUTINE_EVENT_EMOJI_PICKS = ["📅", "🏥", "🩺", "🦷", "💈", "🍖", "🍽️", "🎂", "🎉", "🍻", "✈️", "🏖️", "💍", "💘", "🎬", "🎸", "🎮", "⚽", "🏃", "💼", "📚", "📝", "📦", "🔧", "🐱", "👶", "⛪", "💸"];

let routineEventEmojiTouched = false; // escolheu o emoji: o chute pelo nome para de trocar
let routineEventBusyTouched = false;
let routineEventYearlyTouched = false;
let routineEventAllDayTouched = false;
let routineEventWhenTouched = false; // escolheu dia ou hora na mão: o texto do nome não manda mais
let routineEventRead = null; // dia e hora lidos do nome, esperando o toque no botão
let routineEventPlace = ""; // id do lugar do Toba Places (v3.17), quando o evento veio de lá
let routineEventUndo = null;
let routineEventUndoTimer = 0;

const ROUTINE_EVENT_HTML = `
<div class="toba-modal" id="eventSheet" role="dialog" aria-modal="true" aria-labelledby="eventSheetTitle">
  <div class="toba-sheet">
    <div class="toba-sheet-header">
      <h3 id="eventSheetTitle">📅 Novo evento</h3>
      <button type="button" class="close-btn" data-close aria-label="Fechar">✕</button>
    </div>
    <form data-submit="saveRoutineEvent">
      <input type="hidden" id="eventId" />
      <div class="rt-name-row">
        <div class="form-group rt-emoji-group">
          <label for="eventEmojiBtn">Emoji</label>
          <button type="button" id="eventEmojiBtn" class="form-control rt-emoji-input ev-emoji-btn" data-click="toggleEventEmojis" aria-expanded="false" aria-controls="eventEmojiBox">📅</button>
          <input type="hidden" id="eventEmoji" />
        </div>
        <div class="form-group rt-name-group">
          <label for="eventName">Evento</label>
          <input type="text" id="eventName" class="form-control" maxlength="60" placeholder="Ex: Churras sábado 13h" autocomplete="off" data-input="guessRoutineEvent" />
        </div>
      </div>
      <button type="button" class="ev-read" id="eventReadBtn" data-click="useEventRead" hidden></button>
      <div class="ev-emoji-box" id="eventEmojiBox" hidden>
        <div class="rt-emoji-picks" id="eventEmojiPicks"></div>
        <label class="ev-emoji-other"><span>Outro emoji</span><input type="text" id="eventEmojiOther" class="form-control" maxlength="8" autocomplete="off" data-input="typeEventEmoji" /></label>
      </div>

      <div class="form-group">
        <label for="eventDate">📆 Dia</label>
        <div class="ev-days" id="eventDays"></div>
        <input type="date" id="eventDate" class="form-control" data-change="eventDateChanged" />
        <span class="rt-help" id="eventDateHelp" aria-live="polite"></span>
      </div>
      <label class="check-row"><span>🌞 Dia inteiro (sem hora)</span><input type="checkbox" id="eventAllDay" data-change="touchEventAllDay" /></label>

      <div id="eventTimeGroup" class="rt-event-group">
        <div class="rt-time-row">
          <div class="form-group"><label for="eventTime">Começa</label><input type="time" id="eventTime" class="form-control" data-change="eventStartChanged" /></div>
          <div class="form-group"><label for="eventEnd">Termina</label><input type="time" id="eventEnd" class="form-control" data-change="updateEventForm" /></div>
        </div>
        <span class="rt-help" id="eventTimeHelp" aria-live="polite"></span>
      </div>

      <div id="eventAllDayGroup" class="rt-event-group">
        <div class="form-group">
          <label for="eventEndDate">Até (se durar mais de um dia)</label>
          <input type="date" id="eventEndDate" class="form-control" data-change="updateEventForm" />
        </div>
        <label class="check-row"><span>🚫 Dia tomado (o Toba não põe task)</span><input type="checkbox" id="eventBusy" data-change="touchEventBusy" /></label>
      </div>

      <label class="check-row"><span>🔁 Todo ano nesse dia</span><input type="checkbox" id="eventYearly" data-change="touchEventYearly" /></label>
      <label class="check-row"><span id="eventRemindLabel">🔔 Avisar</span><input type="checkbox" id="eventRemind" /></label>

      <div class="form-group">
        <label for="eventNote">📝 Observação (opcional)</label>
        <textarea id="eventNote" class="form-control" rows="2" maxlength="300" placeholder="Ex: jejum de 8 h, levar os exames"></textarea>
      </div>

      <a class="btn btn-secondary ev-share" id="eventPlaceLink" hidden>🎟️ Abrir no Toba Places</a>
      <button type="button" class="btn btn-secondary ev-share" id="eventShareBtn" data-click="shareRoutineEvent" hidden>📤 Mandar no grupo</button>

      <div class="toba-sheet-footer">
        <div class="btn-row">
          <button type="button" class="btn btn-danger btn-grow-1" id="deleteEventBtn" data-click="deleteRoutineEvent" hidden>🗑️ Apagar</button>
          <button type="submit" class="btn btn-primary btn-grow-2">Salvar</button>
        </div>
      </div>
    </form>
  </div>
</div>`;

function ensureEventSheet() {
  if (document.getElementById("eventSheet")) return;
  document.body.insertAdjacentHTML("beforeend", ROUTINE_EVENT_HTML);
}

function findRoutineEvent(id) {
  return (routineDb.events || []).find((e) => String(e.id) === String(id)) || null;
}

function newRoutineEventId() {
  return `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// date = dia já escolhido (tocou num dia do calendário / da agenda)
// at = { time, minutes } já escolhidos (tocou numa brecha da Agenda, v3.23)
function openEventSheet(event = null, date = "", at = null) {
  ensureEventSheet();
  const allDay = event ? routineEventIsAllDay(event) : false;
  document.getElementById("eventSheetTitle").textContent = event ? "✏️ Editar evento" : "📅 Novo evento";
  document.getElementById("eventId").value = event ? event.id : "";
  document.getElementById("eventName").value = event ? event.name : "";
  setEventEmoji(event ? event.emoji : "📅");
  document.getElementById("eventEmojiOther").value = "";
  showEventEmojis(false);
  document.getElementById("eventEmojiPicks").innerHTML = ROUTINE_EVENT_EMOJI_PICKS
    .map((emoji) => `<button type="button" class="rt-emoji-pick" data-click="pickEventEmoji" data-emoji="${emoji}" aria-label="Usar ${emoji}">${emoji}</button>`).join("");
  const dateInput = document.getElementById("eventDate");
  dateInput.value = event ? event.date : routineIsIso(date) ? date : toIsoDate();
  dateInput.dataset.last = dateInput.value;
  document.getElementById("eventAllDay").checked = allDay;
  document.getElementById("eventTime").value = event && !allDay ? event.time : at ? at.time : "12:00";
  document.getElementById("eventEnd").value = event && !allDay ? event.end || routineAddMinutesToTime(event.time, ROUTINE_EVENT_DEFAULT_MINUTES) : at ? routineAddMinutesToTime(at.time, at.minutes) : "13:00";
  document.getElementById("eventTime").dataset.last = document.getElementById("eventTime").value;
  document.getElementById("eventEndDate").value = event && event.endDate ? event.endDate : "";
  document.getElementById("eventBusy").checked = Boolean(event && event.busy);
  document.getElementById("eventYearly").checked = Boolean(event && event.yearly);
  document.getElementById("eventRemind").checked = event ? event.remind !== false : true;
  document.getElementById("eventNote").value = event ? event.note || "" : "";
  document.getElementById("deleteEventBtn").hidden = !event;
  document.getElementById("eventShareBtn").hidden = !event;
  routineEventEmojiTouched = routineEventBusyTouched = routineEventYearlyTouched = routineEventAllDayTouched = routineEventWhenTouched = Boolean(event);
  routineEventRead = null;
  routineEventPlace = event ? event.place || "" : "";
  document.getElementById("eventPlaceLink").hidden = !routineEventPlace;
  document.getElementById("eventPlaceLink").href = `../TobaTurism/TobaTurism-Places.html?lugar=${encodeURIComponent(routineEventPlace)}`;
  hideEventUndo();
  updateEventForm();
  renderEventRead();
  openTobaModal("eventSheet");
}

// "23:30" + 60 -> "00:30"
function routineAddMinutesToTime(hhmm, minutes) {
  const start = routineTimeToMin(hhmm);
  if (start === null) return "";
  const total = (start + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const EVENT_WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const eventWeekday = (iso) => EVENT_WEEKDAYS[new Date(`${iso}T12:00:00`).getDay()];

function updateEventForm() {
  const value = (id) => document.getElementById(id).value;
  const allDay = document.getElementById("eventAllDay").checked;
  const date = value("eventDate");
  const today = toIsoDate();
  document.getElementById("eventTimeGroup").hidden = allDay;
  document.getElementById("eventAllDayGroup").hidden = !allDay;
  document.getElementById("eventEndDate").min = date || "";
  document.getElementById("eventRemindLabel").textContent = allDay
    ? "🔔 Avisar (véspera 20h + no dia 8h)"
    : "🔔 Avisar (véspera 20h + 1h antes)";

  // Atalhos de dia: hoje, amanhã e o fim de semana que vem
  const picks = [[today, "Hoje"], [routineAddDays(today, 1), "Amanhã"]];
  for (let i = 2; i < 8; i++) {
    const day = routineAddDays(today, i);
    if (["Sábado", "Domingo"].includes(eventWeekday(day))) picks.push([day, eventWeekday(day).slice(0, 3)]);
  }
  document.getElementById("eventDays").innerHTML = picks
    .map(([day, label]) => `<button type="button" class="ev-day" data-click="pickEventDate" data-date="${day}" aria-pressed="${day === date}">${label}${label.length === 3 ? ` <small>${Number(day.slice(8))}</small>` : ""}</button>`).join("");

  const dateHelp = [];
  if (routineIsIso(date)) {
    const holiday = calendarHoliday(date);
    dateHelp.push(`${eventWeekday(date)}, ${routineEventCountdown({ date, time: "" }, today)}${holiday ? `. ${holiday.emoji} ${escapeHtml(holiday.name)}` : ""}`);
    // Já tem coisa nessa hora? Só avisa
    const id = value("eventId");
    const start = routineTimeToMin(value("eventTime"));
    const draft = { date, time: allDay ? "" : value("eventTime"), end: value("eventEnd") };
    const end = start === null ? 0 : start + routineEventSpan(draft);
    const clash = routineEventsOn(routineDb, date).filter((s) => String(s.event.id) !== id
      && (s.allDay ? s.event.busy : !allDay && start !== null && s.start < end && s.end > start));
    if (clash.length) dateHelp.push(`<b>⚠️ Já tem ${clash.slice(0, 2).map((s) => `${escapeHtml(s.event.emoji)} ${escapeHtml(s.event.name)}`).join(" e ")} ${allDay || clash[0].allDay ? "nesse dia" : "nessa hora"}</b>`);
  }
  document.getElementById("eventDateHelp").innerHTML = dateHelp.join("<br>");

  const start = routineTimeToMin(value("eventTime"));
  const end = routineTimeToMin(value("eventEnd"));
  let help = "";
  if (!allDay && start !== null && end !== null && end !== start) {
    help = `⏱️ ${routineFormatMinutes(routineSpan(value("eventTime"), value("eventEnd")))}`;
    if (end < start) help += ", termina no dia seguinte 🌙";
  }
  document.getElementById("eventTimeHelp").textContent = help;
}

// Mudou o dia: o "Até" anda junto (viagem de 3 dias continua de 3 dias)
function eventDateChanged() {
  routineEventWhenTouched = true;
  const input = document.getElementById("eventDate");
  const endInput = document.getElementById("eventEndDate");
  const last = input.dataset.last;
  if (routineIsIso(input.value) && routineIsIso(last) && routineIsIso(endInput.value) && endInput.value > last) {
    endInput.value = routineAddDays(input.value, routineDayDiff(last, endInput.value));
  }
  if (routineIsIso(input.value)) input.dataset.last = input.value;
  updateEventForm();
}

function pickEventDate(el) {
  document.getElementById("eventDate").value = el.dataset.date;
  eventDateChanged();
  const again = document.querySelector(`#eventDays [data-date="${el.dataset.date}"]`);
  if (again) again.focus({ preventScroll: true });
}

// Mudou o começo: o fim anda junto (mantém a duração de antes, ou 1 h)
function eventStartChanged() {
  routineEventWhenTouched = true;
  const startInput = document.getElementById("eventTime");
  const endInput = document.getElementById("eventEnd");
  const prev = startInput.dataset.last || "";
  const keep = routineTimeToMin(prev) !== null && routineTimeToMin(endInput.value) !== null && endInput.value !== prev;
  const span = keep ? routineSpan(prev, endInput.value) : ROUTINE_EVENT_DEFAULT_MINUTES;
  if (routineTimeToMin(startInput.value) !== null) endInput.value = routineAddMinutesToTime(startInput.value, span);
  startInput.dataset.last = startInput.value;
  updateEventForm();
}

function setEventEmoji(emoji) {
  document.getElementById("eventEmoji").value = emoji;
  document.getElementById("eventEmojiBtn").textContent = emoji;
}

function showEventEmojis(open) {
  document.getElementById("eventEmojiBox").hidden = !open;
  document.getElementById("eventEmojiBtn").setAttribute("aria-expanded", String(open));
}

function toggleEventEmojis() {
  showEventEmojis(document.getElementById("eventEmojiBox").hidden);
}

function pickEventEmoji(el) {
  setEventEmoji(el.dataset.emoji);
  routineEventEmojiTouched = true;
  showEventEmojis(false);
  document.getElementById("eventEmojiBtn").focus({ preventScroll: true });
}

function typeEventEmoji() {
  const value = document.getElementById("eventEmojiOther").value.trim();
  if (!value) return;
  setEventEmoji(value);
  routineEventEmojiTouched = true;
}

function touchEventBusy() {
  routineEventBusyTouched = true;
}

function touchEventYearly() {
  routineEventYearlyTouched = true;
}

function touchEventAllDay() {
  routineEventWhenTouched = true;
  routineEventAllDayTouched = true;
  updateEventForm();
}

// Chute pelo nome: emoji; cirurgia/viagem/mudança = dia inteiro tomado; aniversário = todo ano.
// Mudou de nome: o chute anda junto. O que a pessoa mexeu na mão, o chute não toca.
function guessRoutineEvent() {
  const name = document.getElementById("eventName").value;
  const guess = routineGuessEvent(name) || { emoji: "📅" };
  if (!routineEventEmojiTouched) setEventEmoji(guess.emoji);
  if (!routineEventBusyTouched) document.getElementById("eventBusy").checked = Boolean(guess.busy);
  if (!routineEventYearlyTouched) document.getElementById("eventYearly").checked = Boolean(guess.yearly);
  if (!routineEventAllDayTouched) document.getElementById("eventAllDay").checked = Boolean(guess.busy || guess.yearly);
  routineEventRead = calendarReadText(name, toIsoDate());
  renderEventRead();
  updateEventForm();
}

// "Churras sábado 13h" -> botão "Pôr sáb 20/12, 13h"
function renderEventRead() {
  const read = routineEventRead;
  const btn = document.getElementById("eventReadBtn");
  btn.hidden = !read;
  if (!read) return;
  const short = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
  const parts = [];
  if (read.date) parts.push(`${eventWeekday(read.date).slice(0, 3).toLowerCase()} ${short(read.date)}${read.endDate ? ` até ${short(read.endDate)}` : ""}`);
  if (read.time) parts.push(`${routineClock(routineTimeToMin(read.time))}${read.end ? ` às ${routineClock(routineTimeToMin(read.end))}` : ""}`);
  btn.innerHTML = `<span>✨ Entendi:</span> <b>${parts.join(", ")}</b> <em>Usar</em>`;
}

function applyEventRead() {
  const read = routineEventRead;
  if (!read) return;
  if (read.date) {
    document.getElementById("eventDate").value = read.date;
    document.getElementById("eventDate").dataset.last = read.date;
    document.getElementById("eventEndDate").value = read.endDate;
  }
  if (read.time || read.endDate) {
    document.getElementById("eventAllDay").checked = !read.time;
    routineEventAllDayTouched = true;
  }
  if (read.time) {
    const startInput = document.getElementById("eventTime");
    startInput.value = startInput.dataset.last = read.time;
    document.getElementById("eventEnd").value = read.end || routineAddMinutesToTime(read.time, ROUTINE_EVENT_DEFAULT_MINUTES);
  }
  if (read.name) document.getElementById("eventName").value = read.name;
  routineEventRead = null;
  renderEventRead();
  updateEventForm();
}

function useEventRead() {
  applyEventRead();
  document.getElementById("eventName").focus({ preventScroll: true });
}

function readEventForm() {
  const allDay = document.getElementById("eventAllDay").checked;
  const date = document.getElementById("eventDate").value;
  const time = allDay ? "" : document.getElementById("eventTime").value;
  let end = allDay ? "" : document.getElementById("eventEnd").value;
  if (end === time) end = "";
  const endDate = allDay ? document.getElementById("eventEndDate").value : "";
  return {
    name: document.getElementById("eventName").value.trim(),
    emoji: document.getElementById("eventEmoji").value.trim() || "📅",
    date,
    time,
    end: routineTimeToMin(end) === null ? "" : end,
    endDate: routineIsIso(endDate) && endDate > date ? endDate : "",
    busy: allDay && document.getElementById("eventBusy").checked,
    yearly: document.getElementById("eventYearly").checked,
    remind: document.getElementById("eventRemind").checked,
    note: document.getElementById("eventNote").value.trim().slice(0, 300),
  };
}

function saveRoutineEvent() {
  // Escreveu "sábado 13h" e foi direto no Salvar: vale o que ele escreveu
  if (!routineEventWhenTouched) applyEventRead();
  const data = readEventForm();
  if (!data.yearly) delete data.yearly; // ausente = uma vez só
  if (!data.name) {
    showPageMessage("Dá um nome pro evento, chefia. Cirurgia? Churras? 🍖", { title: "Faltou o nome", icon: "✍️" });
    return;
  }
  if (!routineIsIso(data.date)) {
    showPageMessage("Escolhe o dia do evento.", { title: "Faltou o dia", icon: "📆" });
    return;
  }
  if (!document.getElementById("eventAllDay").checked && routineTimeToMin(data.time) === null) {
    showPageMessage("Coloca a hora que começa (ou marca 🌞 Dia inteiro).", { title: "Faltou a hora", icon: "🕐" });
    return;
  }
  const existing = findRoutineEvent(document.getElementById("eventId").value);
  let id = existing ? existing.id : "";
  if (existing) {
    const before = JSON.stringify(existing);
    delete existing.yearly;
    Object.assign(existing, data);
    if (!saveRoutineDb()) {
      Object.keys(existing).forEach((key) => delete existing[key]);
      Object.assign(existing, JSON.parse(before));
      return;
    }
  } else {
    const event = { id: newRoutineEventId(), ...data, ...(routineEventPlace ? { place: routineEventPlace } : {}), createdAt: toIsoDate() };
    id = event.id;
    routineDb.events.push(event);
    if (!saveRoutineDb()) {
      routineDb.events = routineDb.events.filter((e) => e !== event);
      return;
    }
  }
  closeTobaModal("eventSheet");
  // Aniversário marcado com data que já passou: mostra a próxima vez
  const next = data.yearly && routineUpcomingEvents(routineDb).find((e) => String(e.id) === String(id));
  routineEventsChanged(next ? next.date : data.date, { id, kind: existing ? "edit" : "new" });
}

// Apagou: grava e oferece o Desfazer (devolve só ele, no mesmo id)
function deleteRoutineEvent() {
  const event = findRoutineEvent(document.getElementById("eventId").value);
  if (!event) return;
  const index = routineDb.events.indexOf(event);
  routineDb.events = routineDb.events.filter((e) => e !== event);
  if (!saveRoutineDb({ silent: true })) {
    routineDb.events.splice(Math.max(0, index), 0, event);
    return;
  }
  closeTobaModal("eventSheet");
  const when = document.getElementById("eventDate").dataset.last;
  routineEventsChanged("", { id: event.id, kind: "gone" });
  offerEventUndo(`🗑️ ${event.emoji} ${event.name} saiu`, () => {
    if (findRoutineEvent(event.id)) return;
    routineDb.events.push(event);
    if (!saveRoutineDb({ silent: true })) {
      routineDb.events = routineDb.events.filter((e) => e !== event);
      return;
    }
    routineEventsChanged(when, { id: event.id, kind: "back" });
  });
}

function offerEventUndo(text, fn) {
  if (!document.getElementById("eventUndoBar")) {
    document.body.insertAdjacentHTML("beforeend", `<div class="undo-bar ev-undo" id="eventUndoBar" role="status" hidden><span id="eventUndoText"></span><button type="button" data-click="undoRoutineEvent">Desfazer</button></div>`);
  }
  routineEventUndo = fn;
  document.getElementById("eventUndoText").textContent = text;
  document.getElementById("eventUndoBar").hidden = false;
  clearTimeout(routineEventUndoTimer);
  routineEventUndoTimer = setTimeout(hideEventUndo, 7000);
}

function hideEventUndo() {
  clearTimeout(routineEventUndoTimer);
  routineEventUndo = null;
  const bar = document.getElementById("eventUndoBar");
  if (bar) bar.hidden = true;
}

function undoRoutineEvent() {
  const fn = routineEventUndo;
  hideEventUndo();
  if (fn) fn();
}

// Texto pronto pro grupo, com o que está na folha agora
async function shareRoutineEvent() {
  const data = readEventForm();
  if (!data.name || !routineIsIso(data.date)) return;
  const day = (iso) => `${eventWeekday(iso)}, ${iso.slice(8)}/${iso.slice(5, 7)}`;
  const lines = [`${data.emoji} ${data.name}`, `📆 ${day(data.date)}${data.endDate ? ` até ${day(data.endDate)}` : ""}`];
  if (data.time) lines.push(`🕐 ${routineClock(routineTimeToMin(data.time))}${data.end ? ` às ${routineClock(routineTimeToMin(data.end))}` : ""}`);
  if (data.note) lines.push(`📝 ${data.note}`);
  const text = lines.join("\n");
  if (navigator.share) {
    try {
      await navigator.share({ title: data.name, text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return; // desistiu de mandar
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Copiado! Cola no grupo da tropa.");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

function routineEventsChanged(date, info = {}) {
  if (typeof onRoutineEventsChanged === "function") onRoutineEventsChanged(date, info);
}

tobaActions({
  newRoutineEvent: (el) => openEventSheet(null, el && el.dataset ? el.dataset.date : ""),
  openRoutineEvent: (el) => {
    const event = findRoutineEvent(el.dataset.id);
    if (event) openEventSheet(event);
  },
  saveRoutineEvent,
  deleteRoutineEvent,
  updateEventForm,
  eventStartChanged,
  eventDateChanged,
  pickEventDate,
  toggleEventEmojis,
  pickEventEmoji,
  typeEventEmoji,
  touchEventBusy,
  touchEventYearly,
  touchEventAllDay,
  useEventRead,
  shareRoutineEvent,
  undoRoutineEvent,
  guessRoutineEvent,
});
