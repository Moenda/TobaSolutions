/* =====================================================================
 * Toba Routine · módulo Task (desde v1.42; tela nova na v3.15)
 * Tarefas que não são rotina (pintar o quarto, consertar a privada, ler um
 * livro): você diz quanto tempo leva, o Toba acha o dia e a task vira uma
 * peça que cai no tempo livre dele.
 * - task-contas.js   = contas puras (quadro, texto do nome, acerto dos dias)
 * - task-encaixe.js  = o quadro e a folha de escolher o dia
 * - aqui             = a página, criar/editar, detalhe e desfazer
 * Quem grava é o commitOneoffs (routine-plan.js): não gravou, volta tudo.
 * Banco: TOBA_ROUTINE_DB.oneoffs (formato no topo do routine-core.js).
 * ===================================================================== */
const ONEOFF_EMOJI_PICKS = ["🎨", "🍱", "🚽", "🔧", "📚", "✏️", "🧹", "📦", "🪴", "🛒", "🚗", "🧺", "🪑", "🩺"];
const ONEOFF_TIMES = [30, 60, 90, 120, 180, 240, 360];
const ONEOFF_CHUNKS = [30, 60, 90, 120];
const TASK_DONE_FIRST = 20;

let oneoffOpenId = null; // task aberta no detalhe
let oneoffTouched = {}; // o que a pessoa mexeu na folha: o chute não troca mais
let oneoffMinutes = 120; // tempo escolhido na folha
let oneoffChunk = 60;
let oneoffRead = null; // tempo e dia lidos do nome
let taskDay = toIsoDate(); // dia aberto no quadro
let taskToday = taskDay;
let taskDoneAll = false;
let taskUndoFn = null;
let taskUndoTimer = 0;

const taskHtml = (id, html) => {
  const box = document.getElementById(id);
  if (box.dataset.html === html) return; // o relógio passa aqui toda hora: só mexe se mudou
  box.dataset.html = html;
  box.innerHTML = html;
};

/* ---------------------------------------------------------------------
 * Gravar e desfazer. O desfazer volta só essa task
 * ------------------------------------------------------------------- */
function changeTask(oneoff, text, change) {
  const id = String(oneoff.id);
  const before = JSON.stringify(oneoff);
  hideTaskUndo();
  if (!commitOneoffs(change)) return false;
  if (text) offerTaskUndo(text, () => putTaskBack(id, JSON.parse(before)));
  return true;
}

function putTaskBack(id, copy) {
  const at = routineDb.oneoffs.findIndex((o) => String(o.id) === id);
  if (at >= 0) routineDb.oneoffs[at] = copy;
  else routineDb.oneoffs.push(copy);
}

function offerTaskUndo(text, fn) {
  taskUndoFn = fn;
  document.getElementById("tkUndoText").textContent = text;
  document.getElementById("tkUndo").hidden = false;
  clearTimeout(taskUndoTimer);
  taskUndoTimer = setTimeout(hideTaskUndo, 7000);
}

function hideTaskUndo() {
  clearTimeout(taskUndoTimer);
  taskUndoFn = null;
  document.getElementById("tkUndo").hidden = true;
}

function undoTask() {
  const fn = taskUndoFn;
  hideTaskUndo();
  if (!fn || !commitOneoffs(fn)) return;
  tobaToast("↩ Desfeito");
  renderTaskPage();
  tobaPlayerCheck({ silent: true });
}

/* ---------------------------------------------------------------------
 * Tela
 * ------------------------------------------------------------------- */
function oneoffMeta(oneoff, status, today) {
  const limit = taskDeadline(oneoff, today);
  return [
    status.doneMin && !oneoff.doneAt ? `falta ${routineFormatMinutes(Math.max(0, oneoff.minutes - status.doneMin))} de ${routineFormatMinutes(oneoff.minutes)}` : routineFormatMinutes(oneoff.minutes),
    oneoff.split ? "em pedaços" : "",
    routineOneoffWhen(oneoff) === "weekend" ? "na folga" : routineOneoffWhen(oneoff) === "weekday" ? "na semana" : "",
    limit ? `<b class="tk-limit${limit.level ? ` is-${limit.level}` : ""}">${limit.text}</b>` : "",
  ].filter(Boolean).join(" · ");
}

function renderTaskPage() {
  const now = new Date();
  const today = toIsoDate(now);
  if (today !== taskToday) { // virou o dia com a tela aberta
    if (taskDay === taskToday || taskDay < today) taskDay = today;
    taskToday = today;
  }
  const board = taskBoard(routineDb, now);
  const day = board.find((d) => d.date === taskDay) || board[0];
  const queue = taskQueue(routineDb, today);
  const list = routineOneoffsOf(routineDb).filter((o) => !o.archivedAt);

  renderTaskTop(board, queue, list, today);
  taskHtml("tkBoard", taskBoardHtml(board, { action: "openTaskDay", selected: day.date }));
  renderTaskDay(day, queue, today);
  renderTaskNotice(board, today);
  renderTaskQueue(queue, list, today);
  renderTaskAhead(list, day.date, today);
  renderTaskDone(list, today);
}

// A resposta do dia: o que é hoje, ou onde tem espaço
function renderTaskTop(board, queue, list, today) {
  const open = list.filter((o) => !o.doneAt);
  const mine = board[0].pieces;
  const left = mine.filter((p) => !p.done);
  const next = open.flatMap((o) => o.sessions.filter((s) => !s.doneAt && s.date > today).map((s) => ({ o, s }))).sort((a, b) => a.s.date.localeCompare(b.s.date))[0];
  let title;
  let line;
  if (left.length) {
    title = left.length === 1 ? `Hoje é dia de ${left[0].emoji} ${left[0].name}` : `Hoje tem ${left.length} tasks`;
    line = left.length === 1 ? `Leva ${routineFormatMinutes(left[0].minutes)}. Bora?` : `Dá ${routineFormatMinutes(left.reduce((sum, p) => sum + p.minutes, 0))} no total. Bora?`;
  } else if (queue.length) {
    const best = suggestRoutineOneoff(routineDb, queue[0].oneoff, { now: new Date() });
    const at = best.fits && best.options[0];
    title = queue.length === 1 ? "1 task esperando dia" : `${queue.length} tasks esperando dia`;
    line = at ? `${queue[0].oneoff.emoji} ${queue[0].oneoff.name} cabe ${taskOn(at.date, today)}.` : "A fila não anda sozinha 🐌";
  } else if (next) {
    title = mine.length ? "Por hoje já deu 👏" : "Hoje tá livre de task";
    line = `Próxima: ${next.o.emoji} ${next.o.name}, ${describeOneoffDay(next.s.date, today).toLowerCase()}.`;
  } else {
    title = mine.length ? "Por hoje já deu 👏" : "Nada na fila";
    line = "Aquela prateleira torta agradece o esquecimento 🪑";
  }
  taskHtml("tkTop", `<h2 class="tk-say" id="tkSay">${escapeHtml(title)}</h2><p class="tk-line">${escapeHtml(line)}</p>`);
}

const taskOn = (iso, today) => (iso === today ? "hoje" : iso === routineAddDays(today, 1) ? "amanhã" : `${["SA", "SU"].includes(routineWeekCode(iso)) ? "no" : "na"} ${taskWeekLong(iso)}, ${taskShortDate(iso)}`);

function renderTaskDay(day, queue, today) {
  const load = day.load;
  const clock = (e) => `${routineClock(e.start)} às ${routineClock(e.end)}`;
  const taken = [
    ...load.items.filter((i) => i.kind !== "sleep").map((i) => `${i.emoji} ${i.name} ${routineFormatMinutes(i.minutes)}`),
    load.routine ? `🔁 Rotina ${routineFormatMinutes(load.routine)}` : "",
    ...load.eventList.map((e) => `${e.emoji} ${e.name}${e.allDay ? "" : ` ${clock(e)}`}`),
    day.holiday ? `${day.holiday.emoji} ${day.holiday.name}` : "",
  ].filter(Boolean);
  const rows = day.pieces.map((p) => {
    const oneoff = findRoutineOneoff(p.id);
    return renderOneoffSessionRow(oneoff, oneoff.sessions.find((s) => String(s.id) === String(p.sessionId)), { today });
  }).join("");
  const fits = day.busy ? [] : queue.filter(({ oneoff, st }) => (oneoff.split
    ? day.free >= Math.min(30, st.toPlan) && !day.pieces.some((p) => String(p.id) === String(oneoff.id))
    : day.free >= taskSubject(oneoff, today).need)).slice(0, 4);
  taskHtml("tkDay", `
    <div class="tk-day-head">
      <strong>${day.date === today ? "Hoje" : `${taskWeekLong(day.date).charAt(0).toUpperCase()}${taskWeekLong(day.date).slice(1)}, ${taskShortDate(day.date)}`}</strong>
      <span>${day.busy ? "dia tomado" : `${routineFormatMinutes(day.free)} livre`}</span>
      <a href="TobaRoutine-Agenda.html?view=day&date=${day.date}">Agenda ›</a>
    </div>
    ${taken.length ? `<p class="tk-taken">${taken.map((t) => `<span>${escapeHtml(t)}</span>`).join("")}</p>` : ""}
    ${rows ? `<div class="rt-list">${rows}</div>` : ""}
    ${fits.length ? `<div class="tk-fits"><span>Cabe aqui</span><div>${fits.map(({ oneoff }) => `<button type="button" class="tk-chip" style="--rc:${tobaColorOf(oneoff.id)}" data-click="placeOnDay" data-id="${escapeHtml(oneoff.id)}" data-date="${day.date}">${escapeHtml(oneoff.emoji)} ${escapeHtml(oneoff.name)}</button>`).join("")}</div></div>` : ""}`);
}

function renderTaskNotice(board, today) {
  const plan = routineDb.dayPlan;
  if (!plan.configured) {
    taskHtml("tkNotice", `<button type="button" class="hint-box rt-notice-btn tk-guess" data-click="openDayPlan">🕰️ O Toba tá chutando seu dia (trampo 9h–18h, dorme 23h30). Toque pra contar como é de verdade e a sugestão fica certeira.</button>`);
    return;
  }
  const day = plan.holidaysOff === undefined && board.find((d) => d.holiday && d.load.hasWork);
  taskHtml("tkNotice", day ? `
    <div class="hint-box tk-ask">
      <p>${day.holiday.emoji} ${describeOneoffDay(day.date, today)} é ${escapeHtml(day.holiday.name)}. Tu folga em feriado nacional?</p>
      <div class="btn-row"><button type="button" class="btn btn-secondary" data-click="answerHoliday" data-off="">Trampo igual 😭</button><button type="button" class="btn btn-secondary" data-click="answerHoliday" data-off="1">Folgo 😎</button></div>
    </div>` : "");
}

function answerHoliday(el) {
  const plan = routineDb.dayPlan;
  plan.holidaysOff = Boolean(el.dataset.off);
  if (!saveRoutineDb()) {
    delete plan.holidaysOff;
    return;
  }
  renderTaskPage();
}

function renderTaskQueue(queue, list, today) {
  taskHtml("tkQueue", queue.length ? `
    <div class="section-title">Esperando dia</div>
    <div class="rt-list">${queue.map(({ oneoff: o, st }) => {
      const missed = st.missed.length ? st.missed.map((s) => taskShortDate(s.date)).slice(-2).join(" e ") : "";
      return `
      <div class="toba-row rt-task is-list" role="button" tabindex="0" data-click="openOneoff" data-id="${escapeHtml(o.id)}" style="--rc:${tobaColorOf(o.id)}">
        <span class="toba-row-icon">${escapeHtml(o.emoji)}</span>
        <div class="toba-row-body">
          <span class="toba-row-name">${escapeHtml(o.name)}</span>
          <span class="toba-row-sub">${oneoffMeta(o, st, today)}${st.plannedMin ? ` · ${routineFormatMinutes(st.toPlan)} sem dia` : ""}${missed ? ` · <b class="tk-limit is-soon">furou ${missed} 🙈</b>` : ""}</span>
        </div>
        <button type="button" class="btn btn-sm btn-primary tk-find" data-click="findDay" data-id="${escapeHtml(o.id)}" aria-label="Achar o dia: ${escapeHtml(o.name)}">🔮 Dia?</button>
      </div>`;
    }).join("")}</div>`
    : list.length ? "" : tobaEmpty("🛠️", "Nenhuma task ainda", "Toque em + Task: pintar o quarto, fazer as marmitas, ler aquele livro..."));
}

// O que já tem dia, menos o dia aberto no quadro (ele já mostra)
function renderTaskAhead(list, openDay, today) {
  const ahead = list.filter((o) => !o.doneAt).flatMap((o) => o.sessions.filter((s) => !s.doneAt && s.date >= today && s.date !== openDay).map((s) => ({ o, s })))
    .sort((a, b) => a.s.date.localeCompare(b.s.date));
  taskHtml("tkPlanned", ahead.length ? `
    <div class="section-title">Já tem dia</div>
    <div class="tk-ahead">${ahead.map(({ o, s }, i) => `
      <button type="button" class="tk-ahead-row" data-click="openOneoff" data-id="${escapeHtml(o.id)}" style="--rc:${tobaColorOf(o.id)}">
        <span class="tk-ahead-day">${i && ahead[i - 1].s.date === s.date ? "" : describeOneoffDay(s.date, today)}</span>
        <span class="tk-ahead-name">${escapeHtml(o.emoji)} ${escapeHtml(o.name)}</span>
        <span class="tk-ahead-min">${routineFormatMinutes(s.minutes)}</span>
      </button>`).join("")}</div>` : "");
}

function renderTaskDone(list, today) {
  const done = list.filter((o) => o.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  const box = document.getElementById("tkDone");
  if (!done.length) {
    taskHtml("tkDone", "");
    return;
  }
  const wasOpen = Boolean(box.querySelector("details[open]"));
  const day = (o) => toIsoDate(new Date(o.doneAt));
  const month = done.filter((o) => day(o).startsWith(today.slice(0, 7))).length;
  const shown = taskDoneAll ? done : done.slice(0, TASK_DONE_FIRST);
  taskHtml("tkDone", `<details class="rt-more tk-done"><summary>✅ Feitas (${done.length})${month ? ` · ${month} neste mês` : ""}</summary><div class="tk-ahead">${shown.map((o) => `
      <button type="button" class="tk-ahead-row" data-click="openOneoff" data-id="${escapeHtml(o.id)}">
        <span class="tk-ahead-day">${taskShortDate(day(o))}${day(o).slice(0, 4) === today.slice(0, 4) ? "" : `/${day(o).slice(2, 4)}`}</span>
        <span class="tk-ahead-name">${escapeHtml(o.emoji)} ${escapeHtml(o.name)}</span>
        <span class="tk-ahead-min">${routineFormatMinutes(o.minutes)}</span>
      </button>`).join("")}</div>
      ${shown.length < done.length ? `<button type="button" class="btn btn-secondary rt-wide-btn" data-click="showAllDone">Ver as ${done.length}</button>` : ""}</details>`);
  if (wasOpen) box.querySelector("details").open = true;
}

/* ---------------------------------------------------------------------
 * Criar / editar
 * ------------------------------------------------------------------- */
function taskTimeChips(boxId, values, current, action, other) {
  const known = values.includes(current);
  document.getElementById(boxId).innerHTML = values.map((v) => `<button type="button" class="tk-time" data-click="${action}" data-min="${v}" aria-pressed="${v === current}">${routineFormatMinutes(v)}</button>`).join("")
    + (other ? `<button type="button" class="tk-time" data-click="openOtherTime" aria-pressed="${!known}">${known ? "Outro" : routineFormatMinutes(current)}</button>`
      : known ? "" : `<button type="button" class="tk-time" data-click="${action}" data-min="${current}" aria-pressed="true">${routineFormatMinutes(current)}</button>`);
}

function setOneoffMinutes(minutes) {
  oneoffMinutes = minutes;
  taskTimeChips("oneoffTimes", ONEOFF_TIMES, minutes, "pickOneoffTime", true);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const top = Math.max(40, h);
  const mins = [...new Set([0, 15, 30, 45, m])].sort((a, b) => a - b);
  document.getElementById("oneoffHours").innerHTML = Array.from({ length: top + 1 }, (_, i) => `<option value="${i}"${i === h ? " selected" : ""}>${i} h</option>`).join("");
  document.getElementById("oneoffMins").innerHTML = mins.map((v) => `<option value="${v}"${v === m ? " selected" : ""}>${v} min</option>`).join("");
}

function setOneoffChunk(minutes) {
  oneoffChunk = minutes;
  taskTimeChips("oneoffChunks", ONEOFF_CHUNKS, minutes, "pickOneoffChunk", false);
}

function setOneoffEmoji(emoji) {
  document.getElementById("oneoffEmoji").value = emoji;
  document.getElementById("oneoffEmojiBtn").textContent = emoji;
}

function showOneoffEmojis(show) {
  document.getElementById("oneoffEmojiBox").hidden = !show;
  document.getElementById("oneoffEmojiBtn").setAttribute("aria-expanded", String(show));
}

function setOneoffWhen(when) {
  const input = document.querySelector(`input[name="oneoffWhen"][value="${when}"]`);
  if (input) input.checked = true;
}

const readOneoffWhen = () => document.querySelector('input[name="oneoffWhen"]:checked')?.value || "any";

function setOneoffSplit(split) {
  document.getElementById("oneoffSplit").checked = split;
  document.getElementById("oneoffChunkGroup").hidden = !split;
}

function setOneoffDeadline(iso) {
  document.getElementById("oneoffDeadline").value = iso;
  document.getElementById("oneoffDeadlineClear").hidden = !iso;
}

function openOneoffSheet(oneoff = null) {
  const today = toIsoDate();
  document.getElementById("oneoffSheetTitle").textContent = oneoff ? "✏️ Editar task" : "➕ Nova task";
  document.getElementById("oneoffId").value = oneoff ? oneoff.id : "";
  document.getElementById("oneoffName").value = oneoff ? oneoff.name : "";
  setOneoffEmoji(oneoff ? oneoff.emoji : "🛠️");
  showOneoffEmojis(false);
  document.getElementById("oneoffEmojiOther").value = "";
  document.getElementById("oneoffEmojiPicks").innerHTML = ONEOFF_EMOJI_PICKS
    .map((emoji) => `<button type="button" class="rt-emoji-pick" data-click="pickOneoffEmoji" data-emoji="${emoji}" aria-label="Usar ${emoji}">${emoji}</button>`).join("");
  setOneoffMinutes(oneoff ? oneoff.minutes : 120);
  document.getElementById("oneoffTimeOther").hidden = true;
  setOneoffChunk(oneoff ? oneoff.chunk : 60);
  setOneoffSplit(Boolean(oneoff && oneoff.split));
  setOneoffWhen(oneoff ? routineOneoffWhen(oneoff) : "any");
  setOneoffDeadline(oneoff ? oneoff.deadline : "");
  document.getElementById("oneoffDeadline").min = oneoff && oneoff.deadline && oneoff.deadline < today ? oneoff.deadline : today; // prazo vencido não trava o Salvar
  document.getElementById("deleteOneoffBtn").hidden = !oneoff;
  document.getElementById("saveOneoffBtn").textContent = oneoff ? "Salvar" : "Salvar e achar o dia 🔮";
  oneoffTouched = oneoff ? { time: true, split: true, when: true, emoji: true, deadline: true, edit: true } : {};
  oneoffRead = null;
  renderOneoffGuess("");
  hideTaskUndo();
  closeTobaModal("oneoffDetail");
  openTobaModal("oneoffSheet");
}

function renderOneoffGuess(text) {
  document.getElementById("oneoffGuess").textContent = text || (oneoffTouched.edit ? "" : "Escreve do teu jeito que o Toba entende o tempo e o prazo.");
}

/* A cada letra: lê o que a pessoa escreveu ("3h até sexta"), senão usa a última vez que
 * ela fez a mesma task, senão chuta pelo nome. Nunca troca o que ela já mexeu. */
function guessOneoff() {
  if (oneoffTouched.edit) return;
  const today = toIsoDate();
  const raw = document.getElementById("oneoffName").value;
  oneoffRead = taskReadText(raw, today);
  const name = oneoffRead ? oneoffRead.name : raw.trim();
  const past = taskLastLike(routineDb, name);
  const guess = past ? { ...past, heavy: false } : routineGuessOneoff(name);
  const when = past ? routineOneoffWhen(past) : guess && guess.heavy ? "weekend" : "any";
  const minutes = (oneoffRead && oneoffRead.minutes) || (guess && guess.minutes) || 120;
  if (!oneoffTouched.emoji) setOneoffEmoji(guess ? guess.emoji : "🛠️");
  if (!oneoffTouched.time) setOneoffMinutes(minutes);
  // Disse que leva pouco: não faz sentido fatiar no chute
  if (!oneoffTouched.split) setOneoffSplit(Boolean(guess && guess.split && minutes > (past ? past.chunk : 60)));
  if (!oneoffTouched.split && past) setOneoffChunk(past.chunk);
  if (!oneoffTouched.when) setOneoffWhen(when);
  if (!oneoffTouched.deadline) setOneoffDeadline(oneoffRead ? oneoffRead.deadline : "");
  const bits = [
    oneoffRead && oneoffRead.minutes ? routineFormatMinutes(oneoffRead.minutes) : "",
    oneoffRead && oneoffRead.deadline ? `prazo ${describeOneoffDay(oneoffRead.deadline, today).toLowerCase()}` : "",
    oneoffRead && oneoffRead.day ? `dia: ${describeOneoffDay(oneoffRead.day, today).toLowerCase()}` : "",
  ].filter(Boolean);
  if (bits.length) renderOneoffGuess(`✨ Entendi: ${bits.join(", ")}`);
  else if (past) renderOneoffGuess(`🔁 Da última vez tu pôs ${routineFormatMinutes(past.minutes)}`);
  else if (guess && !oneoffTouched.time) renderOneoffGuess(`🤖 Chute do Toba: ${routineFormatMinutes(guess.minutes)}. Ajusta se ele viajou.`);
  else renderOneoffGuess("");
}

function saveOneoff() {
  const today = toIsoDate();
  const existing = findRoutineOneoff(document.getElementById("oneoffId").value);
  const raw = document.getElementById("oneoffName").value.trim();
  const read = existing ? null : taskReadText(raw, today);
  const name = (read && read.name ? read.name : raw).slice(0, 60);
  if (!name) {
    showPageMessage("Dá um nome pra task, chefia.", { title: "Faltou o nome", icon: "✍️" });
    return;
  }
  if (oneoffMinutes < 15) {
    showPageMessage("Coloca pelo menos 15 minutos. Menos que isso é só fazer agora 😂", { title: "Tempo curto demais", icon: "⏱️" });
    return;
  }
  const when = readOneoffWhen();
  const data = {
    name,
    emoji: document.getElementById("oneoffEmoji").value.trim() || "🛠️",
    minutes: oneoffMinutes,
    split: document.getElementById("oneoffSplit").checked,
    chunk: oneoffChunk,
    when,
    heavy: when === "weekend", // leitores antigos
    deadline: document.getElementById("oneoffDeadline").value || "",
  };
  if (existing) {
    const ok = changeTask(existing, "", () => {
      Object.assign(existing, data);
      taskRefit(existing, today);
    });
    if (!ok) return;
    tobaSaved();
    closeTobaModal("oneoffSheet");
    renderTaskPage();
    tobaPlayerCheck({ silent: true });
    return;
  }
  const target = { id: newRoutineOneoffId("o"), ...data, createdAt: today, sessions: [] };
  if (!commitOneoffs(() => { routineDb.oneoffs.push(target); })) return;
  closeTobaModal("oneoffSheet");
  renderTaskPage();
  openTaskPicker(target, read ? read.day : "");
}

function deleteOneoff() {
  const oneoff = findRoutineOneoff(document.getElementById("oneoffId").value);
  if (!oneoff) return;
  const ok = changeTask(oneoff, `🗑️ ${oneoff.emoji} ${oneoff.name} saiu`, () => {
    if (oneoff.sessions.some((s) => s.doneAt)) {
      oneoff.archivedAt = toIsoDate(); // tem XP: fica guardada, só some da tela
      oneoff.sessions = oneoff.sessions.filter((s) => s.doneAt);
    } else {
      routineDb.oneoffs = routineDb.oneoffs.filter((o) => o !== oneoff);
    }
  });
  if (!ok) return;
  closeTobaModal("oneoffSheet");
  renderTaskPage();
}

/* ---------------------------------------------------------------------
 * Detalhe
 * ------------------------------------------------------------------- */
function openOneoff(id) {
  const oneoff = findRoutineOneoff(id);
  if (!oneoff || oneoff.archivedAt) return;
  oneoffOpenId = oneoff.id;
  renderOneoffDetail();
  openTobaModal("oneoffDetail");
}

function renderOneoffDetail() {
  const oneoff = findRoutineOneoff(oneoffOpenId);
  if (!oneoff) return;
  const today = toIsoDate();
  const st = routineOneoffStatus(oneoff, today);
  document.getElementById("oneoffDetailTitle").textContent = `${oneoff.emoji} ${oneoff.name}`;
  const sessions = [...oneoff.sessions].sort((a, b) => a.date.localeCompare(b.date));
  const xp = oneoff.sessions.filter((s) => s.doneAt).reduce((sum, s) => sum + routineOneoffXp(s.minutes), 0);
  document.getElementById("oneoffDetailBody").innerHTML = `
    <p class="tk-detail-meta">${oneoffMeta(oneoff, st, today)}</p>
    ${oneoff.split && !oneoff.doneAt ? `<div class="rt-progress"><span style="width:${Math.round(st.ratio * 100)}%"></span></div>` : ""}
    ${sessions.length ? `<div class="tk-days">${sessions.map((s) => {
      const late = !s.doneAt && s.date < today;
      return `
      <div class="tk-day-row${s.doneAt ? " is-done" : ""}" style="--rc:${tobaColorOf(oneoff.id)}">
        <span class="tk-day-when">${describeOneoffDay(s.date, today)}${late ? " <b class=\"tk-limit is-soon\">furou 🙈</b>" : ""}</span>
        <span>${routineFormatMinutes(s.minutes)}</span>
        <span class="tk-day-xp">+${routineOneoffXp(s.minutes)} XP</span>
        ${s.doneAt ? "" : `<button type="button" class="tk-x" data-click="removeOneoffSession" data-session="${escapeHtml(s.id)}" aria-label="Tirar ${describeOneoffDay(s.date, today)}">✕</button>`}
        <button type="button" class="toba-go rt-check" data-click="toggleOneoffSession" data-id="${escapeHtml(oneoff.id)}" data-session="${escapeHtml(s.id)}" aria-pressed="${Boolean(s.doneAt)}" aria-label="${s.doneAt ? "Desmarcar" : "Marcar como feita"}: ${describeOneoffDay(s.date, today)}">✓</button>
      </div>`;
    }).join("")}</div>` : ""}
    <p class="rt-help">${oneoff.doneAt ? `Terminada em ${taskShortDate(toIsoDate(new Date(oneoff.doneAt)))}, rendeu ${xp} XP. Bonito de ver 👏` : `Cada hora feita vale ${ROUTINE_ONEOFF_XP.perHour} XP, fora do teto da rotina.`}</p>
    ${oneoff.doneAt
      ? `<button type="button" class="btn btn-secondary rt-wide-btn" data-click="reopenOneoff">Ainda não acabou</button>`
      : `<button type="button" class="btn btn-secondary rt-wide-btn" data-click="finishOneoff">✅ Já terminei</button>`}`;
  document.getElementById("detailMainBtn").textContent = oneoff.doneAt ? "🔁 Fazer de novo" : st.toPlan ? "🔮 Achar o dia" : "📅 Mudar o dia";
}

function detailMain() {
  const oneoff = findRoutineOneoff(oneoffOpenId);
  if (!oneoff) return;
  if (!oneoff.doneAt) {
    openTaskPicker(oneoff);
    return;
  }
  // Fazer de novo: uma task nova igual (a feita fica com o XP dela)
  const { name, emoji, minutes, split, chunk, when, heavy } = oneoff;
  const copy = { id: newRoutineOneoffId("o"), name, emoji, minutes, split, chunk, when, heavy, deadline: "", createdAt: toIsoDate(), sessions: [] };
  if (!commitOneoffs(() => { routineDb.oneoffs.push(copy); })) return;
  renderTaskPage();
  openTaskPicker(copy);
}

function removeOneoffSession(el) {
  const oneoff = findRoutineOneoff(oneoffOpenId);
  const session = oneoff && oneoff.sessions.find((s) => String(s.id) === String(el.dataset.session));
  if (!session || session.doneAt) return;
  const ok = changeTask(oneoff, `📅 ${describeOneoffDay(session.date)} saiu`, () => {
    oneoff.sessions = oneoff.sessions.filter((s) => s !== session);
  });
  if (!ok) return;
  closeTobaModal("oneoffDetail");
  renderTaskPage();
}

// "Já terminei": marca o que falta como uma sessão feita hoje (vale o XP dela)
function finishOneoff(el) {
  const oneoff = findRoutineOneoff(oneoffOpenId);
  if (!oneoff || oneoff.doneAt) return;
  const today = toIsoDate();
  const left = Math.max(0, oneoff.minutes - routineOneoffStatus(oneoff, today).doneMin);
  const id = newRoutineOneoffId("s");
  const ok = changeTask(oneoff, `✅ ${oneoff.emoji} ${oneoff.name}: terminada`, () => {
    oneoff.sessions = oneoff.sessions.filter((s) => s.doneAt || s.date < today);
    if (left) oneoff.sessions.push({ id, date: today, minutes: left, doneAt: Date.now() });
    oneoff.doneAt = Date.now();
  });
  if (!ok) return;
  if (left) floatOneoffXp(el, `+${routineOneoffXp(left)} XP`);
  closeTobaModal("oneoffDetail");
  taskDay = today;
  renderTaskPage();
  clearTaskPiece(id, true);
  tobaPlayerCheck({ reason: `${oneoff.emoji} ${oneoff.name}: DONE! 🎉` });
}

// "Ainda não acabou": desmarca o último pedaço feito (o XP dele sai junto)
function reopenOneoff() {
  const oneoff = findRoutineOneoff(oneoffOpenId);
  if (!oneoff) return;
  const today = toIsoDate();
  const ok = changeTask(oneoff, `${oneoff.emoji} ${oneoff.name} voltou`, () => {
    delete oneoff.doneAt;
    const last = oneoff.sessions.filter((s) => s.doneAt).sort((a, b) => b.doneAt - a.doneAt)[0];
    if (!last) return;
    delete last.doneAt;
    if (last.date < today) last.date = today; // volta pra hoje, não pro dia que passou
  });
  if (!ok) return;
  closeTobaModal("oneoffDetail");
  renderTaskPage();
  tobaPlayerCheck();
}

// Chamado pelo toggleOneoffSession (routine-plan.js) depois de gravar
function onOneoffSessionToggled(sessionId, { done, finished }) {
  hideTaskUndo();
  if (document.getElementById("oneoffDetail").classList.contains("active")) renderOneoffDetail();
  renderTaskPage();
  if (done) clearTaskPiece(sessionId, finished);
}

/* ---------------------------------------------------------------------
 * Início
 * ------------------------------------------------------------------- */
function onRoutinePlanChanged() {
  renderTaskPage();
  if (document.getElementById("oneoffDetail").classList.contains("active")) renderOneoffDetail();
  // Contou o dia de dentro da folha de encaixar: refaz a conta
  if (document.getElementById("oneoffSuggest").classList.contains("active") && taskPick) {
    const oneoff = findRoutineOneoff(taskPick.id);
    if (oneoff) openTaskPicker(oneoff);
  }
}

function onRoutineDataSaved() {
  syncRoutineAlerts(routineDb);
}

function onRoutineDataReplaced() {
  syncRoutineAlerts(routineDb);
  hideTaskUndo();
  renderTaskPage();
  tobaPlayerCheck({ silent: true });
}

tobaActions({
  newOneoff: () => openOneoffSheet(),
  openOneoff: (el) => openOneoff(el.dataset.id),
  openOneoffFromRow: (el) => openOneoff(el.dataset.id),
  openTaskDay: (el) => {
    taskDay = el.dataset.date;
    renderTaskPage();
    const again = document.querySelector(`#tkBoard [data-date="${taskDay}"]`);
    if (again) again.focus({ preventScroll: true });
  },
  placeOnDay: (el) => {
    const oneoff = findRoutineOneoff(el.dataset.id);
    if (oneoff) openTaskPicker(oneoff, el.dataset.date);
  },
  findDay: (el) => {
    const oneoff = findRoutineOneoff(el.dataset.id);
    if (oneoff) openTaskPicker(oneoff);
  },
  editOneoffFromDetail: () => {
    const oneoff = findRoutineOneoff(oneoffOpenId);
    if (oneoff) openOneoffSheet(oneoff);
  },
  detailMain,
  answerHoliday,
  showAllDone: () => {
    taskDoneAll = true;
    renderTaskPage();
  },
  undoTask,
  saveOneoff,
  deleteOneoff,
  guessOneoff,
  pickOneoffTime: (el) => {
    oneoffTouched.time = true;
    document.getElementById("oneoffTimeOther").hidden = true;
    setOneoffMinutes(Number(el.dataset.min));
  },
  openOtherTime: () => {
    oneoffTouched.time = true;
    document.getElementById("oneoffTimeOther").hidden = false;
    document.getElementById("oneoffHours").focus({ preventScroll: true });
  },
  touchOneoffTime: () => {
    oneoffTouched.time = true;
    setOneoffMinutes((Number(document.getElementById("oneoffHours").value) || 0) * 60 + (Number(document.getElementById("oneoffMins").value) || 0));
  },
  pickOneoffChunk: (el) => {
    oneoffTouched.split = true;
    setOneoffChunk(Number(el.dataset.min));
  },
  touchOneoffSplit: (el) => {
    oneoffTouched.split = true;
    setOneoffSplit(el.checked);
  },
  touchOneoffWhen: () => {
    oneoffTouched.when = true;
  },
  touchOneoffDeadline: (el) => {
    oneoffTouched.deadline = true;
    setOneoffDeadline(el.value);
  },
  clearOneoffDeadline: () => {
    oneoffTouched.deadline = true;
    setOneoffDeadline("");
  },
  toggleOneoffEmojis: () => showOneoffEmojis(document.getElementById("oneoffEmojiBox").hidden),
  pickOneoffEmoji: (el) => {
    oneoffTouched.emoji = true;
    setOneoffEmoji(el.dataset.emoji);
    showOneoffEmojis(false);
  },
  typeOneoffEmoji: (el) => {
    if (!el.value.trim()) return;
    oneoffTouched.emoji = true;
    setOneoffEmoji(el.value.trim());
  },
  removeOneoffSession,
  finishOneoff,
  reopenOneoff,
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") renderTaskPage();
});
document.addEventListener("toba:player", () => renderTaskPage());
// O tempo livre de hoje encolhe com a hora, e o dia vira com a tela aberta
setInterval(() => {
  if (!document.hidden) renderTaskPage();
}, 60000);

renderTaskPage();
tobaPlayerCheck();
// Veio da Rotina: ?open=<id da task>
(() => {
  const params = new URLSearchParams(location.search);
  if (params.has("open")) {
    history.replaceState(null, "", location.pathname);
    openOneoff(params.get("open"));
  }
})();
