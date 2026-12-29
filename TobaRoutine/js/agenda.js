/* =====================================================================
 * Toba Routine · Agenda (desde v1.46)
 * 24 h em Dia ou Semana. v3.23: a noite dobrada, o tempo livre de cada dia na
 * faixa de cima, ✓ direto no bloco, tocar na brecha cria evento naquela hora e
 * segurar + arrastar muda a hora (evento ou rotina), com desfazer.
 * O que cai em cada hora sai de calcRoutineDayAgenda (routine-metrics.js); régua,
 * brechas e resposta do topo, do agenda-contas.js.
 * Tocar no evento abre a folha dele (routine-events.js); na rotina, a folha com
 * ✏️ Editar (routine-task-sheet.js, a mesma da Rotina).
 * URL: ?view=day|week&date=AAAA-MM-DD (navegar atualiza a URL).
 * ===================================================================== */
const AGENDA_HOUR_PX = { day: 62, week: 32 };
const AGENDA_FOLD_PX = { day: 44, week: 44 };
const AGENDA_MIN_EVENT = { day: 44, week: 24 }; // altura mínima (px): dá pra ler e tocar
const AGENDA_HOLD_MS = 380; // segurar pra arrastar

const agendaState = readAgendaUrl();
let agendaScrolled = false;
let agendaClockTimer = null;
let agendaTouch = null;
let agendaTaskOpen = null; // { taskId, date } da folha da tarefa
let agendaNightOpen = false; // noite desdobrada (só nesta visita)
let agendaScaleNow = null; // régua do que está na tela
let agendaDrag = null; // { el, item, date, start, top, grab, moved }
let agendaMotion = ""; // "next" | "prev" | "open": a animação da próxima vez que desenhar
let agendaOpenAt = 0; // coluna tocada na semana (0 a 1), de onde o dia abre

function readAgendaUrl() {
  const params = new URLSearchParams(location.search);
  const date = params.get("date");
  return {
    view: params.get("view") === "day" ? "day" : "week",
    date: routineIsIso(date) ? date : toIsoDate(),
  };
}

function writeAgendaUrl() {
  const url = `${location.pathname}?view=${agendaState.view}&date=${agendaState.date}`;
  try {
    history.replaceState(null, "", url);
  } catch (err) {
    // file:// ou navegador chato: só não lembra a posição
  }
}

function agendaMonday(iso) {
  const weekday = (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;
  return routineAddDays(iso, -weekday);
}

const agendaClock = (minutes) => routineClock(minutes);

function agendaDayName(iso) {
  return TOBA_WEEK_DAYS[(new Date(`${iso}T12:00:00`).getDay() + 6) % 7][1];
}

function agendaShortDate(iso) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/* ---------------------------------------------------------------------
 * Navegação
 * ------------------------------------------------------------------- */
function setAgendaView(el) {
  const view = el.dataset.view === "day" ? "day" : "week";
  if (view === agendaState.view) return;
  agendaState.view = view;
  agendaScrolled = false;
  renderAgenda();
}

function agendaStep(direction) {
  agendaState.date = routineAddDays(agendaState.date, direction * (agendaState.view === "day" ? 1 : 7));
  agendaMotion = direction > 0 ? "next" : "prev";
  renderAgenda();
}

function agendaPrev() {
  agendaStep(-1);
}

function agendaNext() {
  agendaStep(1);
}

function agendaToday() {
  agendaState.date = toIsoDate();
  agendaScrolled = false;
  renderAgenda();
}

// Tocou num dia: na faixa do Dia troca de dia; na Semana a coluna abre
function openAgendaDay(el) {
  const date = el.dataset.date;
  if (!routineIsIso(date) || (agendaState.view === "day" && date === agendaState.date)) return;
  agendaMotion = agendaState.view === "week" ? "open" : date > agendaState.date ? "next" : "prev";
  agendaOpenAt = ((new Date(`${date}T12:00:00`).getDay() + 6) % 7 + 0.5) / 7;
  if (agendaState.view === "week") agendaScrolled = false;
  agendaState.view = "day";
  agendaState.date = date;
  renderAgenda();
}

function toggleAgendaNight() {
  agendaNightOpen = !agendaNightOpen;
  renderAgenda();
}

/* ---------------------------------------------------------------------
 * Desenho
 * ------------------------------------------------------------------- */
function renderAgenda() {
  if (agendaDrag) return; // o relógio não redesenha embaixo do dedo
  writeAgendaUrl();
  const now = new Date();
  const today = toIsoDate(now);
  const { view, date } = agendaState;
  const week = TOBA_WEEK_DAYS.map((_, i) => routineAddDays(agendaMonday(date), i));
  const weekAgendas = week.map((iso) => calcRoutineDayAgenda(routineDb, iso, today));
  const agendas = view === "day" ? weekAgendas.filter((a) => a.date === date) : weekAgendas;

  document.querySelectorAll("#agendaTabs .tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
    btn.setAttribute("aria-selected", String(btn.dataset.view === view));
  });
  const label = document.getElementById("agendaLabel");
  label.textContent = view === "day" ? agendaLongDate(date) : agendaWeekLabel(week);
  document.getElementById("agendaTodayBtn").hidden = view === "day" ? date === today : week.includes(today);
  // + Evento já nasce no dia que está na tela (na semana: hoje, se for esta semana)
  document.getElementById("agendaAddEvent").dataset.date = view === "day" ? date : week.includes(today) ? today : week[0];

  const sums = calcAgendaWeek(routineDb, weekAgendas, now);
  document.getElementById("agendaSummary").innerHTML = view === "day" ? renderAgendaDayAnswer(agendas[0], now) : renderAgendaWeekAnswer(sums, week.includes(today));
  document.getElementById("agendaNotice").innerHTML = routineDb.dayPlan.configured
    ? ""
    : `<button type="button" class="hint-box rt-notice-btn ag-notice" data-click="openDayPlan">⚠️ Teu dia fixo tá no chute (9h às 18h, dorme 23h30). Toca e conta como é o teu dia.</button>`;

  const folds = agendaNightOpen ? [] : calcAgendaFolds(agendas);
  agendaScaleNow = buildAgendaScale(folds, AGENDA_HOUR_PX[view], AGENDA_FOLD_PX[view]);
  const grid = document.getElementById("agendaGrid");
  grid.innerHTML = `
    <div class="ag-grid is-${view}${agendaMotion ? ` go-${agendaMotion}` : ""}" style="--cols:${agendas.length};--from:${Math.round(agendaOpenAt * 100)}%">
      ${renderAgendaStrip(sums, date, today)}
      ${view === "day" ? renderAgendaTopList(agendas[0]) : renderAgendaWeekTop(agendas)}
      <div class="ag-body" style="height:${agendaScaleNow.height}px">
        ${renderAgendaRuler()}
        ${agendas.map((a) => renderAgendaColumn(a, view, today, now)).join("")}
        ${renderAgendaFolds(agendas)}
      </div>
    </div>
    ${view === "week" ? renderAgendaLegend(agendas) : ""}`;
  agendaMotion = "";

  if (!agendaScrolled) {
    agendaScrolled = true;
    scrollAgendaToStart(agendas, today);
  }
}

const AGENDA_MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const agendaMonth = (iso) => AGENDA_MONTHS[Number(iso.slice(5, 7)) - 1];
const agendaLongDate = (iso) => `${eventWeekday(iso)}, ${Number(iso.slice(8))} de ${agendaMonth(iso)}`;

function agendaWeekLabel(week) {
  const [a, b] = [week[0], week[6]];
  const same = a.slice(5, 7) === b.slice(5, 7);
  return `${Number(a.slice(8))}${same ? "" : ` de ${agendaMonth(a).slice(0, 3)}`} a ${Number(b.slice(8))} de ${same ? agendaMonth(b) : agendaMonth(b).slice(0, 3)}`;
}

function renderAgendaDayAnswer(agenda, now) {
  const day = calcAgendaDay(routineDb, agenda, now);
  const holiday = calendarHoliday(agenda.date);
  const lines = [];
  let big;
  if (day.past) big = day.total ? `<b>${day.done} de ${day.total}</b> feitas` : "Dia sem nada marcado";
  else if (day.busyDay) big = "<b>Dia tomado</b>";
  else big = `<b>${day.free ? routineFormatMinutes(day.free) : "Zero"}</b> ${day.free ? "livre" : "sobrando"}`;
  if (holiday) lines.push(`${holiday.emoji} ${escapeHtml(holiday.name)}`);
  if (day.next) lines.push(`A seguir: ${escapeHtml(day.next.emoji)} ${escapeHtml(day.next.name)}, daqui ${routineFormatMinutes(day.next.start - day.nowMin)}`);
  if (day.best && day.free) lines.push(`Maior brecha: ${agendaClock(day.best[0])} às ${agendaClock(day.best[1])}`);
  const fits = day.fits ? `<a class="ag-fits" href="TobaRoutine-Task.html?open=${encodeURIComponent(day.fits.oneoff.id)}"><span>${escapeHtml(day.fits.oneoff.emoji || "🛠️")} Cabe: ${escapeHtml(day.fits.oneoff.name)}</span><b>${routineFormatMinutes(day.fits.need)} ›</b></a>` : "";
  return `<div class="ag-answer">
    <p class="ag-big">${big}${!day.past && day.total ? `<small>✓ ${day.done} de ${day.total}</small>` : ""}</p>
    ${lines.map((l) => `<p>${l}</p>`).join("")}
    ${fits}
  </div>`;
}

function renderAgendaWeekAnswer(sums, isThisWeek) {
  if (!sums.ahead) {
    const done = sums.days.reduce((n, d) => n + d.done, 0);
    const total = sums.days.reduce((n, d) => n + d.total, 0);
    return `<div class="ag-answer"><p class="ag-big">${total ? `<b>${done} de ${total}</b> feitas` : "Semana sem nada marcado"}</p></div>`;
  }
  return `<div class="ag-answer">
    <p class="ag-big"><b>${routineFormatMinutes(sums.total)}</b> livre${isThisWeek ? " até domingo" : " na semana"}</p>
    ${sums.best.free ? `<p>Dia mais folgado: ${eventWeekday(sums.best.date).toLowerCase()}, ${routineFormatMinutes(sums.best.free)}</p>` : "<p>Semana lotada, painho.</p>"}
  </div>`;
}

// Faixa dos 7 dias: o livre de quem vem, o ✓ de quem passou. A barrinha é o tamanho do livre.
function renderAgendaStrip(sums, date, today) {
  const top = Math.max(60, ...sums.days.map((d) => d.free || 0));
  return `<div class="ag-strip">
    <span class="ag-strip-label">livre</span>
    ${sums.days.map((d) => {
      const on = agendaState.view === "day" && d.date === date;
      const value = d.past ? (d.total ? `${d.done}/${d.total}` : "·") : agendaShortMinutes(d.free);
      const say = d.past ? `${d.done} de ${d.total} feitas` : `${routineFormatMinutes(d.free)} livre`;
      return `<button type="button" class="ag-day${on ? " is-on" : ""}${d.date === today ? " is-today" : ""}${d.past ? " is-past" : ""}" data-click="openAgendaDay" data-date="${d.date}" aria-label="${eventWeekday(d.date)} ${Number(d.date.slice(8))}, ${say}"${on ? ' aria-current="date"' : ""}>
        <span>${agendaDayName(d.date)}</span><strong>${Number(d.date.slice(8))}</strong><em>${value}</em>
        <i style="--fill:${d.past ? 0 : (d.free / top).toFixed(3)}"></i>
      </button>`;
    }).join("")}
  </div>`;
}

// Coisa que dá pra marcar daqui mesmo: rotina (hoje, ou atrasada que ainda vale) e sessão de task
function agendaCheckHtml(item, date) {
  if (item.kind === "oneoff") return `<button type="button" class="ag-check" data-click="toggleOneoffSession" data-id="${escapeHtml(item.id)}" data-session="${escapeHtml(item.session)}" aria-pressed="${item.done}" aria-label="${item.done ? "Desmarcar" : "Marcar"} ${escapeHtml(item.name)}">✓</button>`;
  if (item.kind !== "routine" || !agendaCanCheck(item, date)) return "";
  return `<button type="button" class="ag-check" data-click="agendaQuickCheck" data-id="${escapeHtml(item.id)}" data-date="${date}" aria-pressed="${item.done}" aria-label="${item.done ? "Desmarcar" : "Marcar"} ${escapeHtml(item.name)}">✓</button>`;
}

function agendaCanCheck(item, date) {
  if (item.done) return true;
  const today = toIsoDate();
  const task = findRoutineTask(item.id);
  if (!task || date > today) return false;
  return !["expired", "missed"].includes(routineOccurrenceStatus(task, date, routineDoneKeys(routineDb.log), routineSkippedKeys(routineDb), today));
}

const agendaTap = (item, date) => ({
  routine: `data-click="openAgendaTask" data-id="${escapeHtml(item.id)}" data-date="${date}"`,
  event: `data-click="openRoutineEvent" data-id="${escapeHtml(item.id)}"`,
  garden: 'data-click="openGarden"',
  oneoff: `data-click="openAgendaOneoff" data-id="${escapeHtml(item.id)}"`,
}[item.kind] || "");

const agendaStatusClass = (item) => `${item.done ? " is-done" : ""}${item.skipped ? " is-skipped" : ""}${item.missed ? " is-missed" : ""}`;

// Em cima da grade (Dia): evento de dia inteiro e o que não tem hora
function renderAgendaTopList(agenda) {
  const items = [...agenda.allDay, ...agenda.untimed];
  if (!items.length) return "";
  return `<div class="ag-top">${items.map((item) => {
    const meta = item.kind === "event" ? (item.busy ? "dia tomado" : "dia inteiro") : item.kind === "garden" ? "Garden" : item.minutes ? routineFormatMinutes(item.minutes) : "";
    const tap = agendaTap(item, agenda.date);
    return `<div class="ag-line-item is-${item.kind}${agendaStatusClass(item)}">
      <${tap ? "button type=\"button\"" : "span"} class="ag-line-main" ${tap}><i>${escapeHtml(item.emoji)}</i><b>${escapeHtml(item.name)}</b>${meta ? `<small>${meta}</small>` : ""}</${tap ? "button" : "span"}>
      ${agendaCheckHtml(item, agenda.date)}
    </div>`;
  }).join("")}</div>`;
}

function renderAgendaWeekTop(agendas) {
  if (!agendas.some((a) => a.allDay.length || a.untimed.length)) return "";
  return `<div class="ag-allday"><span class="ag-allday-label">sem hora</span>${agendas.map((a) => {
    const items = [...a.allDay, ...a.untimed]; // evento de dia inteiro primeiro
    const shown = items.slice(0, 2).map((i) => `<span class="is-${i.kind}${i.done ? " is-done" : ""}">${escapeHtml(i.emoji)}</span>`).join("");
    return `<button type="button" class="ag-allday-cell" data-click="openAgendaDay" data-date="${a.date}" aria-label="${eventWeekday(a.date)}: ${items.length} sem hora">${shown}${items.length > 2 ? `<em>+${items.length - 2}</em>` : ""}</button>`;
  }).join("")}</div>`;
}

function renderAgendaRuler() {
  const { parts, y } = agendaScaleNow;
  const hours = [];
  // Hora colada na dobra não aparece: a faixa da noite já diz ela
  const edges = parts.filter((p) => p.fold).flatMap((p) => [p.start, p.end]);
  parts.filter((p) => !p.fold).forEach((p) => {
    for (let h = Math.ceil(p.start / 60); h * 60 <= p.end; h += 1) if (h > 0 && h < 24 && !edges.includes(h * 60)) hours.push(h);
  });
  return `<div class="ag-ruler" aria-hidden="true">${[...new Set(hours)].map((h) => `<span style="top:${y(h * 60)}px">${String(h).padStart(2, "0")}h</span>`).join("")}</div>`;
}

// A noite: uma faixa só, por cima de todas as colunas. Tocar desdobra.
function renderAgendaFolds() {
  const { folds, parts } = agendaScaleNow;
  if (!folds.length) {
    const sleeps = agendaNightOpen && parts.length === 1;
    return sleeps ? '<button type="button" class="ag-fold is-close" data-click="toggleAgendaNight">Dobrar a noite</button>' : "";
  }
  return folds.map((f) => `
    <button type="button" class="ag-fold" data-click="toggleAgendaNight" style="top:${f.top}px;height:${f.px}px" aria-label="Mostrar a madrugada hora por hora">
      😴 ${f.start === 0 ? `Dorme até ${agendaClock(f.end)}` : `Dorme às ${agendaClock(f.start)}`}
    </button>`).join("");
}

function renderAgendaColumn(agenda, view, today, now) {
  const week = view === "week";
  const { y } = agendaScaleNow;
  const isToday = agenda.date === today;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const px = (a, b) => `top:${y(a)}px;height:${Math.max(0, y(b) - y(a))}px`;
  const parts = [];

  // Dia fixo (faixas de fundo)
  agenda.blocks.forEach((block) => {
    const height = y(block.end) - y(block.start);
    let label = "";
    if (!week && height >= 18) {
      const name = block.kind === "commute" ? `${escapeHtml(block.emoji)} ${escapeHtml(block.name)} (${block.leg})` : `${escapeHtml(block.emoji)} ${escapeHtml(block.name)}`;
      label = `<span class="ag-band-label">${name}<small>${agendaClock(block.start)} às ${agendaClock(block.end)}</small></span>`;
    } else if (week && height >= 26) {
      label = `<span class="ag-band-label">${escapeHtml(block.emoji)}</span>`;
    }
    parts.push(`<div class="ag-band is-${block.kind}${block.fromYesterday ? " is-wake" : ""}" style="${px(block.start, block.end)}">${label}</div>`);
  });

  if (isToday) parts.push(`<div class="ag-gone" style="${px(0, nowMin)}"></div>`);

  const placed = layoutAgendaItems(agenda.timed, agendaScaleNow, AGENDA_MIN_EVENT[view]);

  // Brechas: tocar cria evento naquela hora (começa embaixo do bloco curto, que é desenhado maior)
  if (agenda.date >= today) {
    calcAgendaGaps(agenda, isToday ? nowMin : 0).forEach(([start, end]) => {
      const top = placed.reduce((max, p) => (p.top <= max + 1 ? Math.max(max, p.bottom) : max), y(start));
      const tall = y(end) - top;
      if (tall < 14) return;
      const pos = `top:${top}px;height:${tall}px`;
      parts.push(week || tall < 26
        ? `<div class="ag-gap" style="${pos}"></div>`
        : `<button type="button" class="ag-gap" data-click="agendaTapGap" data-date="${agenda.date}" data-start="${start}" data-end="${end}" style="${pos}" aria-label="Livre das ${agendaClock(start)} às ${agendaClock(end)}, criar evento"><span>+ ${routineFormatMinutes(end - start)} livre</span></button>`);
    });
  }

  // Coisa com hora (por cima, lado a lado quando batem)
  placed.forEach(({ item, col, cols, top, height }) => {
    const overBand = !week && agenda.blocks.some((b) => b.kind !== "commute" && b.start < Math.max(item.end, item.start + 1) && b.end > item.start);
    const left = overBand ? 32 : 0;
    const width = (100 - left) / cols;
    const pos = `top:${top}px;height:${height}px;left:calc(${left + col * width}% + 2px);width:calc(${width}% - 4px)`;
    const cls = `ag-event is-${item.kind}${agendaStatusClass(item)}`;
    if (week) {
      parts.push(`<div class="${cls}" style="${pos}">${escapeHtml(item.emoji)}</div>`);
      return;
    }
    const when = item.kind === "event" ? (item.fromYesterday ? `até ${agendaClock(item.end)}` : item.when) : `${agendaClock(item.start)}${item.minutes ? ` · ${routineFormatMinutes(item.minutes)}` : ""}`;
    const status = item.skipped ? " · deixada" : item.missed ? " · passou" : "";
    const move = agendaCanMove(item) ? ` data-move="${item.kind}" data-start="${item.start}" data-end="${item.end}"` : "";
    parts.push(`<div class="${cls}" data-id="${escapeHtml(item.id)}" data-date="${agenda.date}"${move} style="${pos}">
      <button type="button" class="ag-event-main" ${agendaTap(item, agenda.date)}><b>${escapeHtml(item.emoji)} ${escapeHtml(item.name)}</b><span data-when>${when}${status}</span></button>
      ${cols <= 2 ? agendaCheckHtml(item, agenda.date) : ""}
    </div>`);
  });

  if (isToday) parts.push(`<div class="ag-now" style="top:${y(nowMin)}px">${week ? "" : `<b>${agendaClock(nowMin)}</b>`}</div>`);

  const tag = week ? "button" : "div";
  const attrs = week ? ` type="button" data-click="openAgendaDay" data-date="${agenda.date}" aria-label="Abrir ${eventWeekday(agenda.date)}"` : "";
  return `<${tag} class="ag-col${isToday ? " is-today" : ""}${agenda.date < today ? " is-past" : ""}"${attrs}>${parts.join("")}</${tag}>`;
}

// Legenda só do que aparece nesta semana
function renderAgendaLegend(agendas) {
  const has = (list, kind) => agendas.some((a) => a[list].some((i) => i.kind === kind));
  const names = [];
  if (has("blocks", "work")) names.push(["work", "Trampo"]);
  if (has("blocks", "commute")) names.push(["commute", "Transporte"]);
  if (has("blocks", "custom")) names.push(["custom", "Fixo"]);
  if (has("timed", "routine")) names.push(["routine", "Rotina"]);
  if (has("timed", "event") || has("allDay", "event")) names.push(["event", "Evento"]);
  names.push(["free", "Livre"]);
  return `<div class="ag-legend">${names.map(([key, name]) => `<span><i class="ag-dot is-${key}"></i>${name}</span>`).join("")}</div>`;
}

// Abre já na hora que interessa: agora (hoje) ou a hora de acordar. Cabeça da grade fica à vista.
function scrollAgendaToStart(agendas, today) {
  const grid = document.querySelector(".ag-body");
  if (!grid) return;
  const now = new Date();
  if (!agendas.some((a) => a.date === today)) return void window.scrollTo(0, 0);
  const nowY = agendaScaleNow.y(now.getHours() * 60 + now.getMinutes());
  const top = grid.getBoundingClientRect().top + window.scrollY;
  // Dá pra ver o agora sem rolar? Fica no topo, com a resposta à vista
  if (top + nowY < window.innerHeight * 0.75) return void window.scrollTo(0, 0);
  window.scrollTo({ top: Math.max(0, top + nowY - window.innerHeight * 0.4), behavior: "auto" });
}

/* ---------------------------------------------------------------------
 * Brecha tocada: evento novo já na hora do dedo
 * ------------------------------------------------------------------- */
function agendaTapGap(el, event) {
  const start = Number(el.dataset.start);
  const end = Number(el.dataset.end);
  let at = start;
  if (event && event.clientY) at = agendaScaleNow.at(event.clientY - document.querySelector(".ag-body").getBoundingClientRect().top);
  // Meia hora cheia dentro da brecha; brecha que começa quebrada (agora, 14h07) arredonda pra cima
  const first = Math.ceil(start / AGENDA_SNAP) * AGENDA_SNAP;
  const begin = Math.max(first, Math.min(Math.floor(at / 30) * 30, end - AGENDA_MIN_GAP));
  openEventSheet(null, el.dataset.date, { time: agendaToTime(Math.min(begin, 1425)), minutes: Math.min(60, Math.max(AGENDA_SNAP, end - begin)) });
}

/* ---------------------------------------------------------------------
 * Segurar e arrastar: muda a hora (evento ou rotina)
 * ------------------------------------------------------------------- */
function bindAgendaDrag() {
  const grid = document.getElementById("agendaGrid");
  let hold = 0;
  let origin = null;
  let swallow = false; // o clique que vem depois de soltar não abre a folha
  const cancelHold = () => {
    clearTimeout(hold);
    hold = 0;
  };
  grid.addEventListener("pointerdown", (event) => {
    swallow = false;
    const el = event.target.closest(".ag-event[data-move]");
    if (!el || event.button || event.target.closest(".ag-check")) return;
    origin = { x: event.clientX, y: event.clientY };
    cancelHold();
    hold = setTimeout(() => startAgendaDrag(el, origin.y), AGENDA_HOLD_MS);
  });
  window.addEventListener("pointermove", (event) => {
    if (hold && !agendaDrag && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 9) cancelHold();
    if (agendaDrag) moveAgendaDrag(event.clientY);
  });
  // Sem isto o celular rola a página em vez de levar o bloco
  grid.addEventListener("touchmove", (event) => {
    if (!agendaDrag) return;
    if (event.cancelable) event.preventDefault();
    moveAgendaDrag(event.touches[0].clientY);
  }, { passive: false });
  const drop = (keep) => {
    cancelHold();
    if (!agendaDrag) return;
    swallow = true;
    endAgendaDrag(keep);
  };
  window.addEventListener("pointerup", () => drop(true));
  window.addEventListener("touchend", () => drop(true));
  window.addEventListener("touchcancel", () => drop(false));
  window.addEventListener("pointercancel", () => { if (!agendaDrag) cancelHold(); });
  window.addEventListener("keydown", (event) => { if (event.key === "Escape") drop(false); });
  window.addEventListener("scroll", () => { if (!agendaDrag) cancelHold(); }, { passive: true });
  grid.addEventListener("contextmenu", (event) => { if (event.target.closest(".ag-event[data-move]")) event.preventDefault(); });
  grid.addEventListener("click", (event) => {
    if (!swallow) return;
    swallow = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
}

function startAgendaDrag(el, clientY) {
  if (!el.isConnected || document.querySelector(".toba-modal.active")) return;
  const item = { kind: el.dataset.move, id: el.dataset.id, start: Number(el.dataset.start), end: Number(el.dataset.end) };
  hideEventUndo();
  agendaDrag = { el, item, minute: item.start, grab: clientY - el.getBoundingClientRect().top, y: clientY, frame: 0 };
  el.classList.add("is-lifted");
  if (navigator.vibrate) navigator.vibrate(25);
  const edge = () => { // perto da borda da tela a página anda junto
    if (!agendaDrag) return;
    const gap = 90;
    const speed = agendaDrag.y < gap ? agendaDrag.y - gap : agendaDrag.y > window.innerHeight - gap ? agendaDrag.y - window.innerHeight + gap : 0;
    if (speed) {
      window.scrollBy(0, speed / 8);
      moveAgendaDrag(agendaDrag.y);
    }
    agendaDrag.frame = requestAnimationFrame(edge);
  };
  agendaDrag.frame = requestAnimationFrame(edge);
}

function moveAgendaDrag(clientY) {
  const { el, item, grab } = agendaDrag;
  agendaDrag.y = clientY;
  const top = clientY - grab - document.querySelector(".ag-body").getBoundingClientRect().top;
  const minute = snapAgendaStart(item, agendaScaleNow.at(top));
  if (minute === agendaDrag.minute) return;
  agendaDrag.minute = minute;
  el.style.top = `${Math.min(agendaScaleNow.y(minute), agendaScaleNow.height - el.offsetHeight)}px`;
  el.querySelector("[data-when]").textContent = item.end > item.start ? `${agendaClock(minute)} às ${agendaClock(minute + item.end - item.start)}` : agendaClock(minute);
}

function endAgendaDrag(keep) {
  const { el, item, minute, frame } = agendaDrag;
  cancelAnimationFrame(frame);
  agendaDrag = null;
  el.classList.remove("is-lifted");
  if (keep && minute !== item.start) moveAgendaItem(item, minute);
  else renderAgenda();
}

function moveAgendaItem(item, minute) {
  const target = item.kind === "event" ? findRoutineEvent(item.id) : findRoutineTask(item.id);
  if (!target) return renderAgenda();
  const before = { time: target.time, end: target.end };
  const put = (time, end) => {
    const old = { time: target.time, end: target.end };
    target.time = time;
    if (item.kind === "event") target.end = end;
    if (saveRoutineDb({ silent: true })) return true;
    target.time = old.time;
    if (item.kind === "event") target.end = old.end;
    return false;
  };
  const end = item.kind === "event" ? agendaToTime((minute + item.end - item.start) % 1440) : "";
  const saved = put(agendaToTime(minute), end);
  renderAgenda();
  if (!saved) return;
  const every = item.kind === "routine" && target.recurrence.type !== "situational" ? ", todo dia dela" : "";
  offerEventUndo(`${target.emoji} ${target.name}: ${agendaClock(minute)}${every}`, () => {
    if (target.time !== agendaToTime(minute)) return; // mudou de novo depois
    if (put(before.time, before.end)) renderAgenda();
  });
}

/* ---------------------------------------------------------------------
 * Arrastar pro lado troca de dia/semana
 * ------------------------------------------------------------------- */
function bindAgendaSwipe() {
  const grid = document.getElementById("agendaGrid");
  grid.addEventListener("touchstart", (event) => {
    const t = event.touches[0];
    agendaTouch = t && event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  grid.addEventListener("touchend", (event) => {
    const t = event.changedTouches[0];
    if (!agendaTouch || !t || agendaDrag) return;
    const dx = t.clientX - agendaTouch.x;
    const dy = t.clientY - agendaTouch.y;
    agendaTouch = null;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    agendaStep(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function startAgendaClock() {
  clearInterval(agendaClockTimer);
  agendaClockTimer = setInterval(() => {
    if (document.visibilityState === "visible") renderAgenda();
  }, 60 * 1000);
}

function onRoutinePlanChanged() {
  renderAgenda();
}

function onRoutineDataReplaced() {
  syncRoutineAlerts(routineDb);
  renderAgenda();
}

/* ---------------------------------------------------------------------
 * Tarefa da rotina tocada (v1.49): concluir aqui mesmo ou editar
 * ------------------------------------------------------------------- */
const AGENDA_TASK_STATUS = {
  done: "✅ Feita",
  skipped: "🗑️ Deixada pra lá",
  today: "⏳ Pra fazer",
  overdue: "⏰ Atrasada (vale metade)",
  expired: "⌛ Expirou (não passa pro dia seguinte)",
  missed: "🙈 Passou batido",
};

function openAgendaTask(el) {
  const task = findRoutineTask(el.dataset.id);
  if (!task || !routineIsIso(el.dataset.date)) return;
  agendaTaskOpen = { taskId: String(task.id), date: el.dataset.date };
  renderAgendaTaskSheet();
  openTobaModal("agendaTaskSheet");
}

function renderAgendaTaskSheet() {
  const task = agendaTaskOpen && findRoutineTask(agendaTaskOpen.taskId);
  if (!task) return;
  const { date } = agendaTaskOpen;
  const today = toIsoDate();
  const status = routineOccurrenceStatus(task, date, routineDoneKeys(routineDb.log), routineSkippedKeys(routineDb), today);
  const entry = routineDb.log.find((e) => e.taskId === String(task.id) && e.date === date);
  const done = Boolean(entry);
  const diff = routineDifficulty(task.difficulty);
  const late = status === "overdue";
  const future = date > today;
  const statusText = done
    ? `✅ Feita ${toIsoDate(new Date(entry.doneAt)) === date ? "" : `em ${agendaShortDate(toIsoDate(new Date(entry.doneAt)))} `}às ${agendaClock(new Date(entry.doneAt).getHours() * 60 + new Date(entry.doneAt).getMinutes())}`
    : future ? "📅 Ainda não chegou o dia" : AGENDA_TASK_STATUS[status] || "";
  const meta = [
    task.time ? `⏰ ${task.time}` : "📌 sem horário",
    `${diff.icon} ${diff.name}`,
    `+${late ? Math.round(diff.xp / 2) : diff.xp} XP`,
  ].join(" · ");
  const canCheck = done || (!future && status !== "expired" && status !== "missed");
  document.getElementById("agendaTaskTitle").textContent = `${task.emoji} ${task.name}`;
  document.getElementById("agendaTaskBody").innerHTML = `
    <p class="toba-sheet-text">${agendaDayName(date)}, ${agendaShortDate(date)}${date === today ? " · hoje" : ""}</p>
    <div class="toba-row rt-task${late ? " is-late" : ""}${done ? " is-done" : ""}" style="--rc:${tobaTimeColor(task.time)}" id="agendaTaskRow">
      <span class="toba-row-icon">${escapeHtml(task.emoji)}</span>
      <div class="toba-row-body">
        <span class="toba-row-name">${done ? "Feita! 🎉" : canCheck ? "Toca na bolinha quando fizer" : "Não dá pra marcar esse dia"}</span>
        <span class="toba-row-sub">${meta}</span>
      </div>
      <button type="button" class="toba-go rt-check" data-click="agendaToggleTask" aria-pressed="${done}"${canCheck ? "" : " disabled"} aria-label="${done ? "Desmarcar" : "Marcar como feita"}">✓</button>
    </div>
    <p class="rt-help">${statusText}${done ? " · tocar na bolinha desmarca" : ""}</p>`;
}

// ✓ direto no bloco (v3.23): a mesma marcação da folha
function agendaQuickCheck(el) {
  const task = findRoutineTask(el.dataset.id);
  if (task) markAgendaTask(task, el.dataset.date, el.closest(".ag-event, .ag-line-item"));
}

function agendaToggleTask() {
  const task = agendaTaskOpen && findRoutineTask(agendaTaskOpen.taskId);
  if (task) markAgendaTask(task, agendaTaskOpen.date, document.getElementById("agendaTaskRow"));
}

function markAgendaTask(task, date, row) {
  if (date > toIsoDate() && !routineDb.log.some((e) => e.taskId === String(task.id) && e.date === date)) {
    showPageMessage(`Calma, "${task.name}" é de ${agendaShortDate(date)}. Marca no dia 😅`, { title: "Ainda não", icon: "📅" });
    return;
  }
  const { result, entry } = routineToggleOccurrence(task, date);
  if (!result) return;
  if (result === "expired") {
    routineExpiredMessage(task);
    return;
  }
  if (result === "undone") {
    tobaToast("↩ Desmarcada (o XP saiu junto)");
    tobaPlayerCheck();
  } else {
    const late = routineIsLate(entry);
    if (row) row.classList.add("is-popping");
    tobaPlayerCheck({ reason: `${task.emoji} ${routineDoneLine(task.difficulty, late)}` });
  }
  setTimeout(() => {
    if (document.getElementById("agendaTaskSheet").classList.contains("active")) renderAgendaTaskSheet();
    renderAgenda();
  }, result === "done" ? 350 : 0);
}

function agendaEditTask() {
  const task = agendaTaskOpen && findRoutineTask(agendaTaskOpen.taskId);
  if (!task) return;
  closeTobaModal("agendaTaskSheet");
  openTaskSheet(task);
}

// Folha da tarefa (routine-task-sheet.js) salvou ou apagou
function onRoutineTaskSaved() {
  renderAgenda();
}

// Calendar (v1.49): criou/editou evento aqui. Avisos do Android refeitos a cada gravação.
function onRoutineEventsChanged() {
  renderAgenda();
}

function onRoutineDataSaved() {
  syncRoutineAlerts(routineDb);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  routineAbsorbAuto();
  renderAgenda();
});
document.addEventListener("toba:cloud-ok", () => {
  if (routineAbsorbAuto()) renderAgenda();
});

tobaActions({
  openGarden: () => { location.href = "TobaRoutine-Garden.html"; },
  setAgendaView,
  agendaPrev,
  agendaNext,
  agendaToday,
  openAgendaDay,
  toggleAgendaNight,
  agendaTapGap,
  agendaQuickCheck,
  openAgendaOneoff: (el) => { location.href = `TobaRoutine-Task.html?open=${encodeURIComponent(el.dataset.id)}`; },
  openAgendaTask,
  agendaToggleTask,
  agendaEditTask,
});

bindAgendaDrag(); // antes do swipe: soltar um bloco não troca de dia
bindAgendaSwipe();
routineAbsorbAuto(); // 🤖 v2.92
renderAgenda();
startAgendaClock();
