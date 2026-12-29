/* =====================================================================
 * Toba Routine · contas do Task (desde v3.15)
 * Só conta, nada de tela nem de gravar: o quadro dos próximos dias (quanto
 * sobra e que peças já caíram em cada um), o texto "pintar o quarto 3h até
 * sexta" e o acerto dos dias quando a task muda de tamanho.
 * Depois do routine-metrics.js e do routine-dates.js. Teste: testes/task.test.js
 * ===================================================================== */

/* Os próximos dias: [{ date, free, load, busy, off, holiday, pieces: [{ id, sessionId, emoji, name, minutes, done }] }].
 * free já desconta as peças; o "poço" do dia é free + peças. */
function taskBoard(db, now = new Date(), days = ROUTINE_PLAN_DAYS) {
  const today = toIsoDate(now);
  const plan = routineDayPlan(db);
  return Array.from({ length: days }, (_, i) => {
    const date = routineAddDays(today, i);
    const load = calcRoutineDayLoad(db, date, { now });
    const pieces = [];
    routineOneoffsOf(db).forEach((o) => {
      if (o.archivedAt) return;
      (o.sessions || []).forEach((s) => {
        if (s.date === date && (s.doneAt || !o.doneAt)) pieces.push({ id: o.id, sessionId: s.id, emoji: o.emoji || "🛠️", name: o.name, minutes: Number(s.minutes) || 0, done: Boolean(s.doneAt) });
      });
    });
    pieces.sort((a, b) => Number(b.done) - Number(a.done) || b.minutes - a.minutes);
    const holiday = typeof calendarHoliday === "function" ? calendarHoliday(date) : null;
    const busy = load.eventList.find((e) => e.busy) || null;
    return { date, free: load.free, load, pieces, busy, holiday: holiday && !holiday.optional ? holiday : null, off: Boolean(routineHolidayOff(plan, date)) };
  });
}

/* A task do jeito que vai pro quadro de escolher o dia. Inteira com dia marcado, ou tudo
 * já com dia = remarcar: os dias que ainda não foram saem, pra escolher de novo. */
function taskSubject(oneoff, today) {
  const st = routineOneoffStatus(oneoff, today);
  const replan = st.planned.length > 0 && (!oneoff.split || !st.toPlan);
  const sessions = replan ? oneoff.sessions.filter((s) => s.doneAt || s.date < today) : oneoff.sessions;
  const subject = { ...oneoff, sessions };
  const need = Math.max(0, st.total - st.doneMin - (replan ? 0 : st.plannedMin));
  return { subject, replan, need, planned: st.planned };
}

// Banco de mentira com a task do jeito do `subject` (pra conta do quadro)
function taskDbWith(db, subject) {
  return { ...db, oneoffs: routineOneoffsOf(db).map((o) => (String(o.id) === String(subject.id) ? subject : o)) };
}

/* Põe os dias escolhidos: [{ date, minutes }]. Já tem pedaço aberto no mesmo dia = soma nele.
 * Devolve os ids das sessões que caíram (pra animar). */
function taskPlace(oneoff, picks, { replan, today, newId }) {
  if (replan) oneoff.sessions = oneoff.sessions.filter((s) => s.doneAt || s.date < today);
  return picks.map((pick) => {
    const same = oneoff.sessions.find((s) => s.date === pick.date && !s.doneAt);
    if (same) {
      same.minutes += pick.minutes;
      return same.id;
    }
    const session = { id: newId(), date: pick.date, minutes: pick.minutes };
    oneoff.sessions.push(session);
    return session.id;
  });
}

/* A task mudou de tamanho ou de jeito: os dias marcados acompanham. Nunca mexe no que já foi feito. */
function taskRefit(oneoff, today, now = Date.now()) {
  if (oneoff.doneAt) return;
  const st = routineOneoffStatus(oneoff, today);
  const left = st.total - st.doneMin;
  const drop = (gone) => { oneoff.sessions = oneoff.sessions.filter((s) => !gone.includes(s)); };
  if (left <= 0) {
    drop(st.planned);
    if (st.doneMin) oneoff.doneAt = now;
    return;
  }
  if (!oneoff.split) {
    if (st.planned.length === 1) st.planned[0].minutes = left;
    else drop(st.planned); // eram vários pedaços e virou uma coisa só: escolhe o dia de novo
    return;
  }
  let extra = st.plannedMin - left;
  [...st.planned].sort((a, b) => b.date.localeCompare(a.date)).forEach((s) => {
    if (extra <= 0) return;
    const cut = Math.min(extra, s.minutes);
    extra -= cut;
    if (s.minutes - cut < 15) drop([s]);
    else s.minutes -= cut;
  });
}

/* Lê tempo e dia escritos junto do nome: "Pintar o quarto 3h até sexta" ->
 * { name: "Pintar o quarto", minutes: 180, deadline: "AAAA-MM-DD", day: "" }.
 * "até/prazo" = prazo; dia sozinho ("sábado") = o dia que a pessoa quer. */
function taskReadText(raw, today) {
  let text = ` ${String(raw || "").normalize("NFC")} `;
  let minutes = 0;
  const words = { uma: 1, duas: 2, "três": 3, tres: 3, quatro: 4, cinco: 5, seis: 6 };
  const take = (regex, fn) => {
    if (minutes) return;
    const m = regex.exec(text);
    if (!m) return;
    const value = fn(m);
    if (!(value >= 5 && value <= 6000)) return;
    minutes = value;
    text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
  };
  const E = "(?=[\\s,.;)])";
  const before = "(?<!(?:às|as|das|até as|até às|dia) ?)(?<=[\\s,(])(?:(?:leva|umas|uns|por|de) )?"; // "às 9h" é relógio, não duração
  take(new RegExp(`${before}(\\d{1,2}) ?h(?:oras?)? ?e meia${E}`, "i"), (m) => +m[1] * 60 + 30);
  take(new RegExp(`${before}(\\d{1,2}) ?h(?:oras?)?(?: ?e ?)?(\\d{2})(?: ?min(?:utos)?)?${E}`, "i"), (m) => (+m[2] < 60 ? +m[1] * 60 + +m[2] : 0));
  take(new RegExp(`${before}(\\d{1,2})(?:[.,](5))? ?h(?:oras?)?${E}`, "i"), (m) => +m[1] * 60 + (m[2] ? 30 : 0));
  take(new RegExp(`${before}(\\d{1,3}) ?min(?:utos?)?${E}`, "i"), (m) => +m[1]);
  take(new RegExp(`${before}(uma|duas|três|tres|quatro|cinco|seis) horas?( e meia)?${E}`, "i"), (m) => words[m[1].toLowerCase()] * 60 + (m[2] ? 30 : 0));
  take(new RegExp(`${before}meia hora${E}`, "i"), () => 30);

  const read = typeof calendarReadText === "function" ? calendarReadText(text, today) : null;
  const date = read && read.date ? read.date : "";
  const limit = /(?<=^|\s)(at[eé]|prazo|antes d[eoa]|no m[aá]ximo)(?=\s|$|:)/i;
  const isLimit = Boolean(date) && limit.test(text);
  let name = (date ? read.name : text).replace(/\s+/g, " ").trim();
  if (isLimit) name = name.replace(new RegExp(`${limit.source}:?`, "i"), " ").replace(/\s+/g, " ").trim();
  name = name.replace(/[\s,;:-]+$|^[\s,;:-]+/g, "");
  if (!minutes && !date) return null;
  return { name, minutes: minutes ? Math.max(15, minutes) : 0, deadline: isLimit ? date : "", day: isLimit ? "" : date };
}

// Prazo em gente: { text, level: "late" | "soon" | "" }
function taskDeadline(oneoff, today) {
  if (!routineIsIso(oneoff.deadline) || oneoff.doneAt) return null;
  const days = routineDayDiff(today, oneoff.deadline);
  const short = `${oneoff.deadline.slice(8, 10)}/${oneoff.deadline.slice(5, 7)}`;
  if (days < 0) return { text: `prazo venceu ${short}`, level: "late" };
  if (days === 0) return { text: "prazo é hoje", level: "late" };
  if (days === 1) return { text: "prazo é amanhã", level: "soon" };
  return { text: `até ${short}`, level: days <= 3 ? "soon" : "" };
}

/* Fila: prazo mais perto primeiro, depois quem furou o dia, depois a mais antiga */
function taskQueue(db, today) {
  return routineOneoffsOf(db)
    .filter((o) => !o.archivedAt && !o.doneAt)
    .map((oneoff) => ({ oneoff, st: routineOneoffStatus(oneoff, today) }))
    .filter(({ st }) => st.toPlan > 0)
    .sort((a, b) => (a.oneoff.deadline || "9999").localeCompare(b.oneoff.deadline || "9999")
      || Number(b.st.missed.length > 0) - Number(a.st.missed.length > 0)
      || String(a.oneoff.createdAt).localeCompare(String(b.oneoff.createdAt)));
}

// Já fez uma igual? Tempo e jeito dela valem mais que o chute
function taskLastLike(db, name, skipId = "") {
  const plain = routinePlain(name).trim();
  if (plain.length < 3) return null;
  return routineOneoffsOf(db)
    .filter((o) => o.doneAt && String(o.id) !== String(skipId) && routinePlain(o.name).trim() === plain)
    .sort((a, b) => b.doneAt - a.doneAt)[0] || null;
}
