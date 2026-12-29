/* =====================================================================
 * Toba Routine · datas do Calendar (desde v3.12)
 * Só conta, nada de tela nem de banco: feriados do Brasil, fase da lua e o
 * leitor de "churras sábado 13h". Usado pelo Calendar e pela Agenda (folha
 * de evento). Depois do routine-metrics.js. Teste: testes/calendar.test.js
 * ===================================================================== */

// Páscoa (conta de Meeus/Jones/Butcher)
function calendarEaster(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/* Feriados nacionais. optional = ponto facultativo (nem todo mundo folga).
 * Estadual e municipal ficam de fora: mudam de cidade pra cidade. */
const CALENDAR_FIXED_HOLIDAYS = [
  ["01-01", "Ano Novo", "🎆"], ["04-21", "Tiradentes", "🇧🇷"], ["05-01", "Dia do Trabalho", "🛠️"],
  ["09-07", "Independência", "🇧🇷"], ["10-12", "Nossa Senhora Aparecida", "🙏"], ["11-02", "Finados", "🕯️"],
  ["11-15", "Proclamação da República", "🇧🇷"], ["11-20", "Consciência Negra", "✊🏿"], ["12-25", "Natal", "🎄"],
];
const calendarHolidayCache = {};

function calendarHolidays(year) {
  if (calendarHolidayCache[year]) return calendarHolidayCache[year];
  const out = {};
  const add = (date, name, emoji, optional = false) => {
    if (!out[date]) out[date] = { date, name, emoji, optional };
  };
  CALENDAR_FIXED_HOLIDAYS.forEach(([md, name, emoji]) => {
    if (md === "11-20" && year < 2024) return; // virou nacional em 2024
    add(`${year}-${md}`, name, emoji);
  });
  const easter = calendarEaster(year);
  add(routineAddDays(easter, -48), "Carnaval", "🎭", true);
  add(routineAddDays(easter, -47), "Carnaval", "🎭", true);
  add(routineAddDays(easter, -2), "Sexta-feira Santa", "✝️");
  add(easter, "Páscoa", "🐣", true);
  add(routineAddDays(easter, 60), "Corpus Christi", "⛪", true);
  calendarHolidayCache[year] = out;
  return out;
}

const calendarHoliday = (iso) => calendarHolidays(Number(iso.slice(0, 4)))[iso] || null;

// O próximo feriado de verdade (sem ponto facultativo), hoje incluso
function calendarNextHoliday(today) {
  const year = Number(today.slice(0, 4));
  return [year, year + 1].flatMap((y) => Object.values(calendarHolidays(y)))
    .filter((h) => !h.optional && h.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}

// Lua do dia, igual folhinha de padaria. Mês lunar médio: pode errar por um dia
const CALENDAR_MOONS = [["🌑", "Lua nova"], ["🌒", "Lua crescente"], ["🌓", "Quarto crescente"], ["🌔", "Quase cheia"], ["🌕", "Lua cheia"], ["🌖", "Lua minguante"], ["🌗", "Quarto minguante"], ["🌘", "Quase nova"]];

function calendarMoon(iso) {
  const days = (Date.parse(`${iso}T15:00:00Z`) - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  const phase = (((days / 29.530588853) % 1) + 1) % 1;
  const [emoji, name] = CALENDAR_MOONS[Math.round(phase * 8) % 8];
  return { emoji, name };
}

/* Lê o dia e a hora que a pessoa escreveu junto do nome:
 * "Churras sábado 13h às 18h" -> { name: "Churras", date, time: "13:00", end: "18:00", endDate: "" }.
 * Sem dia nem hora = null. Só sugere: quem aplica é o toque no botão da folha. */
const CALENDAR_READ_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const CALENDAR_READ_WEEK = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

function calendarReadText(raw, today) {
  const text = String(raw || "").normalize("NFC");
  // Sem acento e minúsculo, mas com as letras no mesmo lugar (pra cortar o nome depois)
  let plain = Array.from({ length: text.length }, (_, i) => {
    const c = text[i].normalize("NFD")[0].toLowerCase();
    return c.length === 1 ? c : text[i];
  }).join("");
  const cuts = [];
  const take = (regex, fn) => {
    const m = regex.exec(plain);
    if (!m || fn(m) === false) return false;
    cuts.push([m.index, m.index + m[0].length]);
    plain = plain.slice(0, m.index) + " ".repeat(m[0].length) + plain.slice(m.index + m[0].length); // não lê duas vezes
    return true;
  };
  const out = { date: "", endDate: "", time: "", end: "" };

  const year = Number(today.slice(0, 4));
  const real = (y, m, d) => {
    const date = new Date(y, m - 1, d, 12);
    return date.getMonth() === m - 1 && date.getDate() === d ? toIsoDate(date) : "";
  };
  // Dia e mês sem ano: já passou = ano que vem
  const next = (d, m, from = today) => {
    for (let y = Number(from.slice(0, 4)); y < year + 9; y++) {
      const iso = real(y, m, d);
      if (iso && iso >= from) return iso;
    }
    return "";
  };
  const withYear = (d, m, y, from) => (y ? real(Number(y) < 100 ? 2000 + Number(y) : Number(y), m, d) : next(d, m, from));
  const month = (word) => CALENDAR_READ_MONTHS.indexOf(word.slice(0, 3)) + 1;
  const M = "(jan(?:eiro)?|fev(?:ereiro)?|mar(?:co)?|abr(?:il)?|maio?|jun(?:ho)?|jul(?:ho)?|ago(?:sto)?|set(?:embro)?|out(?:ubro)?|nov(?:embro)?|dez(?:embro)?)";
  const L = "(?:^|(?<=[\\s,(]))";
  const E = "(?=$|[\\s,.;)!])";
  const range = (from, to) => {
    if (!from || !to || to < from || routineDayDiff(from, to) > 90) return false;
    out.date = from;
    out.endDate = to > from ? to : "";
    return true;
  };

  // 20/12 a 02/01 | 20 a 23/12 | 20 a 23 de dezembro | 20/12 | 20 de dezembro | dia 20
  take(new RegExp(`${L}(?:de |do dia |dia )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))? ?(?:a|ate|-) ?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?${E}`), (m) => {
    const from = withYear(+m[1], +m[2], m[3]);
    return range(from, from && withYear(+m[4], +m[5], m[6], from));
  })
    || take(new RegExp(`${L}(?:de |do dia |dia )?(\\d{1,2}) ?(?:a|ate|-) ?(\\d{1,2})(?:/(\\d{1,2})| de ${M})${E}`), (m) => {
      const mm = m[3] ? +m[3] : month(m[4]);
      const from = next(+m[1], mm);
      return range(from, from && next(+m[2], mm, from));
    })
    || take(new RegExp(`${L}(?:no dia |dia )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?${E}`), (m) => Boolean(out.date = withYear(+m[1], +m[2], m[3])))
    || take(new RegExp(`${L}(?:no dia |dia )?(\\d{1,2}) de ${M}(?: de (\\d{4}))?${E}`), (m) => Boolean(out.date = withYear(+m[1], month(m[2]), m[3])))
    || take(new RegExp(`${L}(?:no )?dia (\\d{1,2})${E}`), (m) => {
      for (let i = 0; i < 12 && !out.date; i++) {
        const at = new Date(year, Number(today.slice(5, 7)) - 1 + i, 1, 12);
        const iso = real(at.getFullYear(), at.getMonth() + 1, +m[1]);
        if (iso && iso >= today) out.date = iso;
      }
      return Boolean(out.date);
    })
    || take(new RegExp(`${L}depois de amanha${E}`), () => Boolean(out.date = routineAddDays(today, 2)))
    || take(new RegExp(`${L}amanha${E}`), () => Boolean(out.date = routineAddDays(today, 1)))
    || take(new RegExp(`${L}hoje${E}`), () => Boolean(out.date = today))
    // Nome do dia = o próximo dele (dito no próprio dia, é o da semana que vem)
    || take(new RegExp(`${L}(?:n[oa] |nest[ea] )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?(?: que vem)?${E}`), (m) => {
      const now = new Date(`${today}T12:00:00`).getDay();
      out.date = routineAddDays(today, (CALENDAR_READ_WEEK.indexOf(m[1]) - now + 7) % 7 || 7);
      return true;
    });

  const clock = (h, min) => (+h < 24 && +(min || 0) < 60 ? `${String(+h).padStart(2, "0")}:${String(+(min || 0)).padStart(2, "0")}` : "");
  const T = "(\\d{1,2})(?:(?:h|:)(\\d{2})|h| horas)";
  take(new RegExp(`${L}(?:das |de )?(\\d{1,2})(?:(?:h|:)(\\d{2})?)? ?(?:as|ate as|ate|a|-) ?${T}${E}`), (m) => {
    const start = clock(m[1], m[2]);
    const end = clock(m[3], m[4]);
    if (!start || !end || start === end) return false;
    out.time = start;
    out.end = end;
    return true;
  })
    || take(new RegExp(`${L}(?:as |a partir das )?${T}${E}`), (m) => Boolean(out.time = clock(m[1], m[2])))
    || take(new RegExp(`${L}as (\\d{1,2})${E}`), (m) => Boolean(out.time = clock(m[1])))
    || take(new RegExp(`${L}(?:ao )?meio[- ]dia${E}`), () => Boolean(out.time = "12:00"));

  if (!out.date && !out.time) return null;
  if (out.endDate) out.time = out.end = ""; // vários dias = dia inteiro
  const name = text.split("").filter((_, i) => !cuts.some(([a, b]) => i >= a && i < b)).join("")
    .replace(/\s+/g, " ").replace(/\s+([,.;!)])/g, "$1").replace(/[\s,;-]+$|^[\s,;-]+/g, "");
  return { ...out, name };
}
