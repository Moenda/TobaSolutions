/* =====================================================================
 * Toba Routine · Task: o quadro dos dias e a folha de encaixar (v3.15)
 * Cada dia é um poço do tamanho do tempo livre; cada task é uma peça do
 * tamanho do tempo dela. As contas moram no task-contas.js.
 * Depois do task-contas.js e antes do task.js (que chama daqui).
 * ===================================================================== */
const TASK_WELL_PX = 96; // altura do poço cheio
const TASK_WELL_MIN = 480; // 8 h enchem o poço; dia com mais que isso só mostra o número

let taskPick = null; // folha de encaixar aberta: { id, subject, replan, need, sug, board, picks: { data: min }, was, focus }

const taskStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const taskWeekShort = (iso) => ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(`${iso}T12:00:00`).getDay()];
const taskWeekLong = (iso) => ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(`${iso}T12:00:00`).getDay()];
const taskShortDate = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const taskHours = (min) => (min > 0 && min < 60 ? `${min}m` : routineFormatMinutes(min));

/* ---------------------------------------------------------------------
 * O quadro
 * ------------------------------------------------------------------- */
function taskPieceHtml(piece, px, cls = "") {
  return `<span class="tk-piece${piece.done ? " is-done" : ""}${cls}" data-session="${escapeHtml(String(piece.sessionId || ""))}" style="--rc:${tobaColorOf(piece.id)};height:${px}px">${px >= 15 ? escapeHtml(piece.emoji) : ""}</span>`;
}

// opts: { action, selected, ghosts: { data: min }, ghost: oneoff, deadline }
function taskBoardHtml(board, opts) {
  const today = board[0].date;
  return board.map((day) => {
    const ghostMin = (opts.ghosts || {})[day.date] || 0;
    const pieces = [...day.pieces];
    const used = pieces.reduce((sum, p) => sum + p.minutes, 0);
    const over = ghostMin > day.free;
    const scale = Math.min(1, TASK_WELL_MIN / Math.max(1, used + ghostMin)) * (TASK_WELL_PX / TASK_WELL_MIN);
    const px = (min) => Math.max(5, Math.round(min * scale));
    const total = Math.min(TASK_WELL_PX, Math.round(((used + Math.max(day.free, ghostMin)) * TASK_WELL_PX) / TASK_WELL_MIN));
    const left = Math.max(0, day.free - ghostMin);
    const late = opts.deadline && day.date > opts.deadline;
    const mark = day.busy ? day.busy.emoji : day.holiday ? day.holiday.emoji : "";
    const label = [
      `${taskWeekLong(day.date)} ${taskShortDate(day.date)}`,
      day.busy ? `dia tomado: ${day.busy.name}` : `${routineFormatMinutes(day.free)} livre`,
      day.holiday ? day.holiday.name : "",
      ...pieces.map((p) => `${p.name}, ${routineFormatMinutes(p.minutes)}${p.done ? ", feita" : ""}`),
      ghostMin ? `escolhido: ${routineFormatMinutes(ghostMin)}` : "",
      late ? "depois do prazo" : "",
    ].filter(Boolean).join(". ");
    const pressed = opts.ghosts ? Boolean(ghostMin) : day.date === opts.selected;
    return `
      <button type="button" class="tk-col${day.date === today ? " is-today" : ""}${pressed ? " is-on" : ""}${late ? " is-late" : ""}${day.load.hasWork ? "" : " is-easy"}" data-click="${opts.action}" data-date="${day.date}" aria-pressed="${pressed}" aria-label="${escapeHtml(label)}">
        <span class="tk-free${over ? " is-over" : ""}">${mark ? `<i>${escapeHtml(mark)}</i>` : ""}${day.busy ? "" : left ? taskHours(left) : over ? `+${taskHours(ghostMin - day.free)}` : "0"}</span>
        <span class="tk-well" style="height:${Math.max(total, 3)}px">
          ${pieces.map((p) => taskPieceHtml(p, px(p.minutes))).join("")}
          ${ghostMin ? taskPieceHtml({ id: opts.ghost.id, emoji: opts.ghost.emoji }, px(ghostMin), ` is-ghost${over ? " is-over" : ""}`) : ""}
        </span>
        <span class="tk-date"><small>${day.date === today ? "hoje" : taskWeekShort(day.date)}</small>${Number(day.date.slice(8, 10))}</span>
      </button>`;
  }).join("");
}

/* A peça cai no poço do dia dela, uma de cada vez, e assenta */
function dropTaskPieces(ids) {
  if (taskStill()) return;
  ids.map((id) => document.querySelector(`#tkBoard [data-session="${CSS.escape(String(id))}"]`)).filter(Boolean).forEach((el, i) => {
    const col = el.closest(".tk-col");
    const from = -Math.max(60, el.getBoundingClientRect().top - col.getBoundingClientRect().top + 70);
    const delay = 180 + i * 150;
    const time = 420;
    el.animate([
      { transform: `translateY(${from}px)`, opacity: 0, easing: "cubic-bezier(.5,0,.9,.6)" },
      { transform: `translateY(${from * 0.85}px)`, opacity: 1, offset: 0.15, easing: "cubic-bezier(.5,0,.9,.6)" },
      { transform: "none", opacity: 1 },
    ], { duration: time, delay, fill: "backwards" });
    el.animate([{ transform: "none" }, { transform: "scale(1.1,.78)" }, { transform: "scale(.98,1.06)" }, { transform: "none" }], { duration: 260, delay: delay + time, easing: "ease-out" });
    col.animate([{ transform: "none" }, { transform: "translateY(4px)" }, { transform: "none" }], { duration: 220, delay: delay + time, easing: "ease-out" });
  });
}

/* Feita: a peça acende igual linha completa. Terminou a task inteira = o poço todo pisca */
function clearTaskPiece(id, finished) {
  const el = document.querySelector(`#tkBoard [data-session="${CSS.escape(String(id))}"]`);
  if (!el || taskStill()) return;
  el.animate([{ filter: "brightness(1)" }, { filter: "brightness(3)" }, { filter: "brightness(1)" }, { filter: "brightness(2.4)" }, { filter: "brightness(1)" }], { duration: 520, easing: "ease-out" });
  if (finished) el.closest(".tk-well").animate([{ clipPath: "inset(0 0 0 0)", filter: "brightness(2)" }, { clipPath: "inset(0 50% 0 50%)", filter: "brightness(2)" }, { clipPath: "inset(0 0 0 0)", filter: "none" }], { duration: 520, delay: 380, easing: "cubic-bezier(.3,.1,.2,1)" });
}

/* ---------------------------------------------------------------------
 * Folha de encaixar
 * ------------------------------------------------------------------- */
// day = dia que a pessoa já apontou (tocou nele ou escreveu "sábado")
function openTaskPicker(oneoff, day = "") {
  const now = new Date();
  const today = toIsoDate(now);
  const { subject, replan, need, planned } = taskSubject(oneoff, today);
  if (!need) return;
  const db = taskDbWith(routineDb, subject);
  const sug = suggestRoutineOneoff(db, subject, { now });
  taskPick = { id: oneoff.id, subject, replan, need, sug, today, board: taskBoard(db, now), picks: {}, was: "", focus: "" };
  if (replan) planned.forEach((s) => { taskPick.picks[s.date] = (taskPick.picks[s.date] || 0) + s.minutes; });
  taskPick.was = replan ? JSON.stringify(taskPick.picks) : "";
  if (!replan) taskPickerSuggest();
  if (day >= today) {
    if (!subject.split) taskPick.picks = { [day]: need };
    else if (!taskPick.picks[day]) {
      // o dia dela entra; quem cede é o último pedaço do plano
      const minutes = taskPickSize(day, need);
      let cut = Math.max(0, minutes - taskPickLeft());
      Object.keys(taskPick.picks).sort().reverse().forEach((d) => {
        const take = Math.min(cut, taskPick.picks[d]);
        cut -= take;
        taskPick.picks[d] -= take;
        if (taskPick.picks[d] < 15) delete taskPick.picks[d];
      });
      taskPick.picks[day] = Math.min(minutes, taskPickLeft());
    }
    taskPick.focus = day;
  }
  document.getElementById("oneoffSuggestTitle").textContent = `${oneoff.emoji} ${oneoff.name}`;
  renderTaskPicker();
  closeTobaModal("oneoffDetail");
  openTobaModal("oneoffSuggest");
}

function taskPickerSuggest() {
  const { sug, subject } = taskPick;
  taskPick.picks = {};
  if (subject.split) sug.options.forEach((s) => { taskPick.picks[s.date] = s.minutes; });
  else if (sug.fits) taskPick.picks[sug.options[0].date] = taskPick.need;
  taskPick.focus = Object.keys(taskPick.picks).sort()[0] || "";
}

const taskPickLeft = () => taskPick.need - Object.values(taskPick.picks).reduce((a, b) => a + b, 0);

// Quanto cabe de um pedaço nesse dia (folga = até 3× o pedaço)
function taskPickSize(date, left) {
  const day = taskPick.board.find((d) => d.date === date);
  const chunk = Math.max(30, Number(taskPick.subject.chunk) || 60);
  if (!day) return Math.min(left, chunk);
  const cap = day.load.weekend || !day.load.hasWork ? chunk * 3 : chunk;
  const room = Math.floor(Math.min(cap, day.free) / 15) * 15;
  return Math.min(left, room >= 30 ? room : chunk);
}

function taskPickSay() {
  const { picks, sug, subject, need, today, board, replan, was } = taskPick;
  const dates = Object.keys(picks).sort();
  const name = (iso) => (iso === today ? "HOJE" : iso === routineAddDays(today, 1) ? "AMANHÃ" : `${taskWeekLong(iso).toUpperCase()} ${taskShortDate(iso)}`);
  const late = subject.deadline && dates.some((d) => d > subject.deadline) ? `Passa do prazo (${taskShortDate(subject.deadline)}).` : "";
  if (!dates.length) {
    return !subject.split && !sug.fits
      ? [`Ixi, ${routineFormatMinutes(need)} de uma vez não cabe em nenhum dia${subject.deadline >= today ? " até o prazo" : ""} 😬`, "Fatia em pedaços ou toca num dia pra encaixar na marra."]
      : [subject.split && !sug.options.length ? "Não sobrou espaço nem pra um pedaço 😵" : "Toca num dia pra encaixar", "O número em cima de cada dia é o tempo livre."];
  }
  if (replan && JSON.stringify(picks) === was) {
    return [`TÁ MARCADA PRA ${name(dates[0])}${dates.length > 1 ? ` E MAIS ${dates.length - 1}` : ""}`, subject.split ? "Toca num dia pra mexer no pedaço dele." : "Toca em outro dia pra mudar."];
  }
  if (subject.split) {
    const left = taskPickLeft();
    return [`BORA FATIAR: ${dates.length === 1 ? `1 DIA, ${name(dates[0])}` : `${dates.length} DIAS ATÉ ${name(dates[dates.length - 1])}`}`, late || (left ? `Falta encaixar ${routineFormatMinutes(left)}. Toca em mais um dia.` : "Pedaço pequeno em dia de trampo, pedaço grande na folga.")];
  }
  const day = board.find((d) => d.date === dates[0]);
  if (!day) return [`${name(dates[0])}, LÁ NA FRENTE`, late || "Tá longe pra saber teu tempo livre, mas fica marcado."];
  if (day.busy) return [`DIA ${taskShortDate(day.date)} TÁ TOMADO: ${day.busy.name.toUpperCase()} ${day.busy.emoji}`, "Dá pra encaixar mesmo assim, mas olha lá hein."];
  if (day.free < need) return [`${name(day.date)} NÃO CABE: PASSA ${routineFormatMinutes(need - day.free).toUpperCase()}`, late || "Dá pra encaixar mesmo assim, se tu garante 😅"];
  const rest = day.free - need;
  const why = [day.off ? `é feriado, ${day.holiday.name}` : day.load.weekend ? "é fim de semana" : !day.load.hasWork ? "é dia de folga" : "", rest < 60 ? "vai ficar justo, hein" : `ainda sobra ${routineFormatMinutes(rest)}`].filter(Boolean).join(", ");
  const best = sug.fits && sug.options[0].date === day.date;
  return [best ? `OLHA PAI, MELHOR ${name(day.date)}, TU TÁ COM ${routineFormatMinutes(day.free).toUpperCase()} LIVRE` : `${name(day.date)} TAMBÉM ROLA`, late || `${why.charAt(0).toUpperCase()}${why.slice(1)}.`];
}

function renderTaskPicker() {
  const { picks, sug, subject, today, board, replan, was, focus } = taskPick;
  const [title, why] = taskPickSay();
  const dates = Object.keys(picks).sort();
  const left = taskPickLeft();
  document.getElementById("pickSay").innerHTML = `<strong>${escapeHtml(title)}</strong><span>${escapeHtml(why)}</span>`;
  const active = document.activeElement && document.activeElement.closest("#pickBoard") ? document.activeElement.dataset.date : "";
  document.getElementById("pickBoard").innerHTML = taskBoardHtml(board, { action: "tapPickDay", ghosts: picks, ghost: subject, deadline: subject.deadline >= today ? subject.deadline : "" });
  if (active) document.querySelector(`#pickBoard [data-date="${active}"]`).focus({ preventScroll: true });

  const step = subject.split && picks[focus] ? `
    <div class="tk-step">
      <span>${describeOneoffDay(focus, today)}</span>
      <button type="button" data-click="stepPick" data-by="-15" aria-label="Tirar 15 minutos"${picks[focus] <= 15 ? " disabled" : ""}>−</button>
      <b>${routineFormatMinutes(picks[focus])}</b>
      <button type="button" data-click="stepPick" data-by="15" aria-label="Pôr 15 minutos"${left < 1 ? " disabled" : ""}>+</button>
      <button type="button" class="is-text" data-click="dropPick">Tirar</button>
    </div>` : "";
  const far = dates.filter((d) => !board.some((b) => b.date === d));
  document.getElementById("pickMore").innerHTML = `
    ${step}
    ${subject.split && far.length ? `<div class="tk-far-list">${far.map((d) => `<button type="button" class="tk-chip${d === focus ? " is-on" : ""}" data-click="tapPickDay" data-date="${d}">${describeOneoffDay(d, today)} · ${routineFormatMinutes(picks[d])}</button>`).join("")}</div>` : ""}
    <label class="tk-far"><span>Mais pra frente</span><input type="date" class="form-control" min="${today}" value="${!subject.split && far[0] ? far[0] : ""}" data-change="pickFarDay" /></label>
    ${routineDb.dayPlan.configured ? "" : `<button type="button" class="hint-box rt-notice-btn tk-guess" data-click="openDayPlan">🕰️ Conta como é teu dia (sono, trampo, busão) que a conta fica certeira.</button>`}`;

  const same = replan && JSON.stringify(picks) === was;
  const bestKey = subject.split ? "" : sug.fits ? sug.options[0].date : "";
  const label = !dates.length ? "Escolhe um dia" : dates.length === 1 ? `Encaixar ${dates[0] === today ? "hoje" : dates[0] === routineAddDays(today, 1) ? "amanhã" : `${taskWeekLong(dates[0])}`}` : `Encaixar ${dates.length} dias`;
  const slice = !subject.split && !sug.fits; // não cabe inteira em lugar nenhum
  if (slice && !dates.length) {
    document.getElementById("pickFooter").innerHTML = `<button type="button" class="btn btn-primary" data-click="splitAndSuggest">🍕 Fatiar em pedaços</button>`;
    return;
  }
  document.getElementById("pickFooter").innerHTML = `
    ${slice ? `<button type="button" class="btn btn-secondary btn-grow-1" data-click="splitAndSuggest">🍕 Fatiar</button>` : ""}
    ${same || (bestKey && !picks[bestKey]) ? `<button type="button" class="btn btn-secondary btn-grow-1" data-click="pickBest">🔮 Toba escolhe</button>` : ""}
    <button type="button" class="btn btn-primary btn-grow-2" data-click="confirmPick"${!dates.length || same ? " disabled" : ""}>${label}</button>`;
}

function bumpPick(date) {
  const el = document.querySelector(`#pickBoard [data-date="${date}"] .is-ghost`);
  if (el && !taskStill()) el.animate([{ transform: "translateY(-46px)", opacity: 0.2 }, { transform: "none", opacity: 1, offset: 0.7 }, { transform: "scale(1.08,.86)", offset: 0.84 }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.4,0,.6,1)" });
}

function choosePickDay(date) {
  const { subject, picks, need, today } = taskPick;
  if (!routineIsIso(date) || date < today) return;
  const fresh = !picks[date];
  if (!subject.split) taskPick.picks = { [date]: need };
  else if (fresh) {
    const left = taskPickLeft();
    if (left < 1) {
      tobaToast("Já tá tudo encaixado. Tira de um dia pra pôr em outro.");
      return;
    }
    picks[date] = taskPickSize(date, left);
  }
  taskPick.focus = date;
  renderTaskPicker();
  if (fresh) bumpPick(date);
}

function confirmPick() {
  const oneoff = taskPick && findRoutineOneoff(taskPick.id);
  const picks = taskPick ? Object.entries(taskPick.picks).map(([date, minutes]) => ({ date, minutes })).sort((a, b) => a.date.localeCompare(b.date)) : [];
  if (!oneoff || !picks.length) return;
  const today = toIsoDate();
  if (picks[0].date < today) { // virou o dia com a folha aberta
    openTaskPicker(oneoff);
    return;
  }
  const { replan } = taskPick;
  let ids = [];
  const ok = changeTask(oneoff, `📅 ${oneoff.emoji} ${picks.length > 1 ? `${picks.length} dias marcados` : describeOneoffDay(picks[0].date, today)}`, () => {
    ids = taskPlace(oneoff, picks, { replan, today, newId: () => newRoutineOneoffId("s") });
  });
  if (!ok) return; // não gravou: a folha fica aberta
  closeTobaModal("oneoffSuggest");
  taskDay = picks[0].date <= routineAddDays(today, ROUTINE_PLAN_DAYS - 1) ? picks[0].date : today;
  renderTaskPage();
  document.querySelector(".tk-card").scrollIntoView({ block: "start", behavior: taskStill() ? "auto" : "smooth" });
  dropTaskPieces(ids);
}

tobaActions({
  tapPickDay: (el) => choosePickDay(el.dataset.date),
  pickFarDay: (el) => choosePickDay(el.value),
  stepPick: (el) => {
    const { picks, focus } = taskPick;
    const by = Number(el.dataset.by);
    picks[focus] = Math.max(15, picks[focus] + (by > 0 ? Math.min(by, taskPickLeft()) : by));
    renderTaskPicker();
    const again = document.querySelector(`#pickMore [data-by="${el.dataset.by}"]`);
    if (again) again.focus({ preventScroll: true });
  },
  dropPick: () => {
    delete taskPick.picks[taskPick.focus];
    taskPick.focus = "";
    renderTaskPicker();
  },
  pickBest: () => {
    taskPickerSuggest();
    renderTaskPicker();
    Object.keys(taskPick.picks).forEach(bumpPick);
  },
  confirmPick,
  splitAndSuggest: () => {
    const oneoff = taskPick && findRoutineOneoff(taskPick.id);
    if (!oneoff || !commitOneoffs(() => { oneoff.split = true; })) return;
    renderTaskPage();
    openTaskPicker(oneoff);
  },
});
