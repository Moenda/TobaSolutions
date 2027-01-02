/* =====================================================================
 * 🔮 Pergunte ao Cloba (v3.36) · os assuntos
 * Cada assunto é uma régua de dia: day(cx, "AAAA-MM-DD") -> número ou null.
 * Com isso qualquer assunto responde total, média, recorde, comparação e
 * cruza com qualquer outro (cloba-responde.js). SÓ LEITURA: nada aqui grava.
 *
 * Assunto = { id, emoji, name (no meio da frase), color, app, href, words,
 *   agg: "sum" (o total é a resposta) | "both" (média, com total do lado) | "avg" | "last" (vale a última medida),
 *   say (frase do total, {v}), unit ("noite", "dia"...), fmt, def (período padrão),
 *   zero: dia sem registro vale 0 · partial: hoje ainda tá rolando, fica fora da média
 *   good: "up" | "down" | null · full(cx, iso): o dia tá anotado inteiro? · goal(cx, iso)
 *   night: é da noite que ACABA no dia · spans(cx): vale por trecho, não por dia (km/l) }
 * words: frases sem acento e sem palavrinha (de, o, meu...). "dorm*" = começa com. "~andei" = fraca, só vale sozinha.
 * Assunto novo = item novo em CLOBA_METRICS. testes/cloba.test.js confere que todo exemplo é entendido.
 * ===================================================================== */
const CLOBA_DBS = {
  health: "TOBA_HEALTH_DB", diet: "TOBA_DIET_DB", bank: "TOBA_BANK_DB", racing: "TOBA_RACING_DB",
  drive: "TOBA_DRIVE_DB", routine: "TOBA_ROUTINE_DB", kitchen: "TOBA_KITCHEN_DB", turism: "TOBA_TURISM_DB",
};

const clobaNorm = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const clobaIsIso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const clobaNum = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const clobaPos = (v) => (Number(v) > 0 ? Number(v) : null);
const clobaDays = (from, to) => watchMetricDayNum(to) - watchMetricDayNum(from) + 1;

/* ---------- formatos ---------- */
const clobaN = (v, d = 0) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: d });
function clobaTime(min) {
  const m = Math.round(Math.abs(min));
  const h = Math.floor(m / 60);
  return `${min < 0 && m ? "−" : ""}${h ? `${clobaN(h)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`}`;
}
const clobaMoney = (v) => formatCurrency(v).replace(/\u00a0/g, " ");
const clobaUnit = (unit, d = 0) => (v) => `${clobaN(v, d)}${unit ? ` ${unit}` : ""}`;
const clobaCount = (one, many) => (v) => `${clobaN(v, 1)} ${clobaN(v, 1) === "1" ? one : many}`;
const clobaTimes = (v) => `${clobaN(v, 1)} ${v === 1 ? "vez" : "vezes"}`;

/* ---------- leitura dos bancos ---------- */
function clobaRead(now = new Date()) {
  const cx = { now, today: toIsoDate(now), broken: [], memo: {} };
  Object.entries(CLOBA_DBS).forEach(([key, name]) => {
    cx[key] = {};
    try {
      const data = JSON.parse(localStorage.getItem(name) || "{}");
      if (data && typeof data === "object" && !Array.isArray(data)) cx[key] = data;
      else cx.broken.push(key);
    } catch (err) {
      cx.broken.push(key);
    }
  });
  return cx;
}
function clobaMemo(cx, key, fn) {
  if (!(key in cx.memo)) cx.memo[key] = fn();
  return cx.memo[key];
}
const clobaList = (db, key) => (Array.isArray(db && db[key]) ? db[key].filter((x) => x && typeof x === "object") : []);
// { "AAAA-MM-DD": [itens] }
function clobaByDay(cx, key, list, dayOf = (x) => String(x.date || "").slice(0, 10)) {
  return clobaMemo(cx, `by:${key}`, () => {
    const out = {};
    list().forEach((x) => { const d = dayOf(x); if (clobaIsIso(d) && d <= cx.today) (out[d] = out[d] || []).push(x); });
    return out;
  });
}
const clobaWatchDays = (cx) => (cx.health.watch && cx.health.watch.days && typeof cx.health.watch.days === "object" ? cx.health.watch.days : {});
const clobaWatch = (cx, iso) => clobaWatchDays(cx)[iso] || null;
const clobaWorkouts = (cx) => clobaByDay(cx, "work", () => clobaList(cx.health, "workouts"));
const clobaWeighs = (cx) => clobaByDay(cx, "weigh", () => clobaList(cx.health, "weighIns").filter((w) => Number(w.weight) > 0).sort((a, b) => String(a.date).localeCompare(String(b.date))));
const clobaTrips = (cx) => clobaByDay(cx, "trip", () => clobaList(cx.drive, "trips"));
const clobaBuys = (cx) => clobaByDay(cx, "buy", () => clobaList(cx.bank, "transactions"));
const clobaFuel = (cx) => clobaByDay(cx, "fuel", () => clobaList(cx.racing, "fuelings"));
const clobaMeals = (cx) => clobaByDay(cx, "meal", () => clobaList(cx.diet, "log"));
const clobaDone = (cx) => clobaByDay(cx, "done", () => clobaList(cx.routine, "log"));
const clobaCooked = (cx) => clobaByDay(cx, "cook", () => clobaList(cx.kitchen, "cooked"));
const clobaVisits = (cx) => clobaByDay(cx, "visit", () => turismSafeDb(cx.turism).places.flatMap((p) => placeVisits(p).map((date) => ({ date, place: p }))));
const clobaScreen = (cx, iso) => screenMetricDays(cx.health)[iso] || null;
const clobaDiet = (cx, iso) => clobaMemo(cx, `diet:${iso}`, () => dietDay(cx.diet, iso, { today: cx.today, kitchenDb: cx.kitchen }));
const clobaNight = (cx, iso) => clobaMemo(cx, `night:${iso}`, () => watchNightSleep(clobaWatchDays(cx), clobaWatch(cx, iso), iso) || null);
const clobaBed = (cx, iso) => clobaMemo(cx, `bed:${iso}`, () => sleepBossSleep(cx.health, iso));

const clobaSum = (list, fn) => (list || []).reduce((t, x) => t + (Number(fn(x)) || 0), 0);
const clobaFirst = (cx, m) => clobaMemo(cx, `first:${m.id}`, () => {
  if (m.spans) return (m.spans(cx)[0] || {}).from || "";
  const days = Object.keys(m.src(cx)).filter((d) => clobaIsIso(d) && d <= cx.today).sort();
  return m.zero ? days[0] || "" : days.find((d) => m.day(cx, d) !== null) || "";
});

const clobaTripMin = (t) => Math.max(0, ((Number(t.endedAt) || 0) - (Number(t.startedAt) || 0) - (Number(t.stopMs) || 0)) / 60000);
const clobaDietFull = (cx, iso) => { const d = clobaDiet(cx, iso); return !d.pending.length && !d.eaten.partial.kcal && (!d.due || d.logged / d.due >= DIET_OK_SHARE); };

/* ---------- fábricas ---------- */
const CLOBA_LINKS = {
  raiox: "./TobaHealth/TobaHealth-Relogio.html", pesagem: "./TobaHealth/TobaHealth-Pesagem.html", treinos: "./TobaFit/TobaFit-Treinos.html",
  tela: "./TobaRoutine/TobaRoutine-Screen.html", dieta: "./TobaDiet/TobaDiet-Index.html?tab=analise", gastos: "./TobaBank/TobaBank-Gastos.html",
  tanque: "./TobaRacing/TobaRacing-Combustivel.html", pista: "./TobaRacing/TobaRacing-Index.html", rotina: "./TobaRoutine/TobaRoutine-Rotina.html",
  receitas: "./TobaKitchen/TobaKitchen-Receitas.html", places: "./TobaTurism/TobaTurism-Places.html",
};
const clobaWatchMetric = (id, key, rest, scale = 1) => ({ id, app: "Raio-X", href: CLOBA_LINKS.raiox, color: "var(--c-azul)", agg: "avg", src: clobaWatchDays, def: 7,
  day: (cx, iso) => { const v = clobaPos((clobaWatch(cx, iso) || {})[key]); return v === null ? null : v * scale; }, ...rest });
const clobaBodyMetric = (id, key, rest) => ({ id, app: "Pesagem", href: CLOBA_LINKS.pesagem, color: "var(--c-lima)", agg: "last", src: clobaWeighs, def: 90,
  day: (cx, iso) => { const list = (clobaWeighs(cx)[iso] || []).filter((w) => clobaPos(w[key]) !== null); return list.length ? Number(list[list.length - 1][key]) : null; }, ...rest });
const clobaWorkMetric = (id, fn, rest) => ({ id, app: "Treinos", href: CLOBA_LINKS.treinos, color: "var(--c-coral)", agg: "sum", zero: true, partial: true, good: "up", src: clobaWorkouts, def: 30, group: "work",
  day: (cx, iso) => clobaSum(clobaWorkouts(cx)[iso], (w) => fn(w, cx)), ...rest });
const clobaKm = (type) => (w) => (w.type === type ? w.distanceKm : 0);
const clobaFoodMetric = (id, key, rest) => ({ id, app: "Ozemtoba", href: CLOBA_LINKS.dieta, color: "var(--c-laranja)", agg: "both", unit: "dia", partial: true, src: clobaMeals, def: 7, group: "food",
  day: (cx, iso) => { const d = clobaDiet(cx, iso); return d.log.some((l) => !l.pending && l.status !== "skip") ? d.eaten[key] : null; },
  full: (cx, iso) => clobaDietFull(cx, iso) && !clobaDiet(cx, iso).eaten.partial[key], ...rest });
const clobaTripMetric = (id, fn, rest) => ({ id, app: "Toba Drive", href: CLOBA_LINKS.pista, color: "var(--c-azul)", src: clobaTrips, def: "mes", group: "car",
  day: (cx, iso) => { const list = clobaTrips(cx)[iso] || []; return list.length || rest.zero ? fn(list) : null; }, ...rest });

const CLOBA_METRICS = [
  /* 😴 sono */
  { id: "sono", emoji: "😴", name: "sono", color: "var(--c-roxo)", app: "Raio-X", href: CLOBA_LINKS.raiox, agg: "both", unit: "noite", say: "Tu dormiu **{v}**", good: "up", night: true, def: 7,
    words: ["sono", "dorm*", "durmo", "durmi*", "noite sono", "tempo dormi", "horas sono", "soneca", "descanso", "descansei"], src: clobaWatchDays, fmt: clobaTime,
    day: (cx, iso) => clobaPos((clobaNight(cx, iso) || {}).min), goal: (cx) => clobaPos(((cx.health.watch || {}).goals || {}).sleepMin) || WATCH_NOTA_DEFAULT_GOALS.sleepMin },
  { id: "sono_fundo", emoji: "🌊", name: "sono profundo", color: "var(--c-anil)", app: "Raio-X", href: CLOBA_LINKS.raiox, agg: "avg", unit: "noite", good: "up", night: true, def: 7,
    words: ["sono profundo", "sono pesado", "profundo"], src: clobaWatchDays, fmt: clobaTime, day: (cx, iso) => clobaPos((clobaNight(cx, iso) || {}).deep) },
  { id: "sono_rem", emoji: "💭", name: "sono REM", color: "var(--c-roxo)", app: "Raio-X", href: CLOBA_LINKS.raiox, agg: "avg", unit: "noite", good: "up", night: true, def: 7,
    words: ["sono rem", "rem", "sonhei", "sonhando"], src: clobaWatchDays, fmt: clobaTime, day: (cx, iso) => clobaPos((clobaNight(cx, iso) || {}).rem) },
  { id: "deitar", emoji: "🛌", name: "hora de dormir", fem: true, color: "var(--c-anil)", app: "Boss do Sono", href: "./TobaHealth/TobaHealth-Boss.html", agg: "avg", clock: true, good: "down", night: true, def: 7,
    words: ["hora dorm*", "horas dorm*", "horario dorm*", "hora deit*", "horas deit*", "hora vou dormir", "deitar", "deitei", "deito", "fui dormir", "vou dormir", "dormi tarde", "dormir tarde", "durmo tarde", "hora durmo", "horas durmo"], src: clobaWatchDays, fmt: sleepBossClock,
    day: (cx, iso) => { const s = clobaBed(cx, iso); return s ? (s.start - sleepBossAt(iso, 0)) / 60000 : null; } },
  { id: "acordar", emoji: "⏰", name: "hora de acordar", fem: true, color: "var(--c-ouro)", app: "Raio-X", href: CLOBA_LINKS.raiox, agg: "avg", clock: true, good: null, night: true, def: 7,
    words: ["acordar", "acordei", "acordo", "acordando", "hora acord*", "horas acord*", "levantar cama"], src: clobaWatchDays, fmt: sleepBossClock,
    day: (cx, iso) => { const s = clobaBed(cx, iso); return s ? (s.end - sleepBossAt(iso, 0)) / 60000 : null; } },

  /* ⌚ corpo pelo relógio */
  clobaWatchMetric("passos", "steps", { emoji: "👟", name: "passos", plural: true, agg: "sum", say: "Tu deu **{v}**", unit: "dia", fmt: clobaUnit("passos"), good: "up", partial: true, color: "var(--c-verde)",
    words: ["passos", "passo", "~andei", "~andando", "~ando"], goal: (cx) => clobaPos(((cx.health.watch || {}).goals || {}).steps) || WATCH_NOTA_DEFAULT_GOALS.steps }),
  clobaWatchMetric("pe", "distanceM", { emoji: "🚶", name: "distância a pé", fem: true, agg: "sum", say: "Tu andou **{v}** a pé", fmt: clobaUnit("km", 1), good: "up", partial: true, color: "var(--c-verde)",
    words: ["andei pe", "km pe", "pe", "distancia pe", "quilometros pe", "andar pe", "andando pe"] }, 0.001),
  clobaWatchMetric("ativas", "activeKcal", { emoji: "🔥", name: "calorias queimadas", plural: true, fem: true, agg: "both", unit: "dia", say: "Tu queimou **{v}** se mexendo", fmt: clobaUnit("kcal"), good: "up", partial: true, color: "var(--c-coral)", group: "move",
    words: ["calorias ativas", "caloria ativa", "queim*", "gastei caloria*", "gasto caloria*", "caloria* gast*", "kcal gast*", "gastei kcal", "gasto calorico", "calorias queim*", "caloria* perd*", "perdi caloria*"],
    goal: (cx, iso) => calcWatchKcalGoal(clobaWatchDays(cx), iso).goal }),
  clobaWatchMetric("coracao", "hrAvg", { emoji: "❤️", name: "batimento médio", fmt: clobaUnit("bpm"), good: null, partial: true, color: "var(--c-coral)", words: ["batimento*", "coracao", "bpm", "frequencia cardiaca", "cardiaco"] }),
  clobaWatchMetric("repouso", "restHr", { emoji: "💓", name: "batimento de repouso", fmt: clobaUnit("bpm"), good: "down", color: "var(--c-coral)", words: ["repouso", "batimento* repouso", "coracao repouso", "bpm repouso", "coracao parado"] }),
  clobaWatchMetric("stress", "stress", { emoji: "😤", name: "stress", fmt: clobaUnit("de 100"), good: "down", partial: true, color: "var(--c-ouro)", words: ["stress", "estresse", "estressad*", "stressad*", "nervoso", "tensao", "tenso"] }),
  clobaWatchMetric("oxigenio", "spo2", { emoji: "🫁", name: "oxigênio", fmt: (v) => `${clobaN(v, 1)}%`, good: "up", color: "var(--c-agua)", words: ["oxigenio", "spo2", "saturacao", "oxigenacao"] }),
  clobaWatchMetric("respiracao", "resp", { emoji: "🌬️", name: "respiração", fem: true, fmt: clobaUnit("por min", 1), good: null, color: "var(--c-agua)", words: ["respiracao", "respirando", "respiro"] }),
  clobaWatchMetric("pele", "temp", { emoji: "🌡️", name: "temperatura da pele", fem: true, fmt: clobaUnit("°C", 1), good: null, color: "var(--c-laranja)", words: ["temperatura", "temperatura pele", "febre"] }),
  { id: "nota", emoji: "🩻", name: "nota do dia", fem: true, color: "var(--c-verde)", app: "Raio-X", href: CLOBA_LINKS.raiox, agg: "avg", good: "up", partial: true, def: 7, fmt: clobaUnit("de 100"), src: clobaWatchDays,
    words: ["nota", "nota dia", "nota raio x", "pontuacao dia"], day: (cx, iso) => clobaMemo(cx, `nota:${iso}`, () => { const s = calcWatchDayScore(cx.health, iso); return s ? s.score : null; }) },

  /* ⚖️ balança */
  clobaBodyMetric("peso", "weight", { emoji: "⚖️", name: "peso", fmt: clobaUnit("kg", 2), good: "down", words: ["emagre*", "engord*", "peso", "pesava", "pesar", "pesagem", "pesagens", "pesando", "pesei", "balanca", "quilos", "pesado hoje"] }),
  clobaBodyMetric("gordura", "fat", { emoji: "🥓", name: "gordura do corpo", fem: true, fmt: (v) => `${clobaN(v, 1)}%`, good: "down", color: "var(--c-ouro)", words: ["gordura", "gordura corpo", "gordura corporal", "percentual gordura", "bf", "gordo"] }),
  clobaBodyMetric("musculo", "muscle", { emoji: "💪", name: "massa muscular", fem: true, fmt: clobaUnit("kg", 1), good: "up", color: "var(--c-coral)", words: ["musculo*", "massa muscular", "massa magra", "muscular"] }),
  clobaBodyMetric("agua_corpo", "water", { emoji: "💧", name: "água do corpo", fem: true, fmt: (v) => `${clobaN(v, 1)}%`, good: "up", color: "var(--c-azul)", words: ["agua corpo", "agua corporal", "hidratacao", "hidratado"] }),
  clobaBodyMetric("visceral", "visceral", { emoji: "🫃", name: "gordura visceral", fem: true, fmt: clobaUnit("", 1), good: "down", color: "var(--c-ouro)", words: ["visceral", "gordura visceral", "barriga", "pochete"] }),
  clobaBodyMetric("basal", "bmr", { emoji: "🛋️", name: "metabolismo basal", fmt: clobaUnit("kcal"), good: "up", color: "var(--c-laranja)", words: ["basal", "metabolismo", "metabolismo basal", "tmb"] }),
  clobaBodyMetric("idade_corpo", "bodyAge", { emoji: "🧓", name: "idade corporal", fem: true, fmt: clobaUnit("anos"), good: "down", color: "var(--c-anil)", words: ["idade corporal", "idade corpo", "idade"] }),

  /* 🏋️ treinos */
  clobaWorkMetric("treinos", () => 1, { emoji: "🏋️", name: "treinos", plural: true, say: "Tu treinou **{v}**", fmt: clobaTimes, words: ["treino", "treinos", "treinei", "treinar", "treinando", "academia", "malhei", "malhar", "musculacao"] }),
  clobaWorkMetric("treino_min", (w) => w.durationMinutes, { emoji: "⏱️", name: "tempo de treino", say: "Tu passou **{v}** treinando", fmt: clobaTime, words: ["tempo treino*", "tempo treinei", "tempo treinando", "minutos treino", "horas treino", "horas treinei", "exercicio*", "exercitei", "atividade fisica", "malhacao"] }),
  clobaWorkMetric("treino_kcal", (w) => w.calories, { emoji: "🥵", name: "calorias dos treinos", plural: true, fem: true, say: "Teus treinos queimaram **{v}**", fmt: clobaUnit("kcal"), words: ["calorias treino*", "caloria treino*", "kcal treino*", "queimei treino*", "queimei treinando"] }),
  clobaWorkMetric("kg", (w, cx) => calcWorkoutLift(w, cx.health).kg, { emoji: "🏗️", name: "peso levantado", say: "Tu levantou **{v}**", fmt: (v) => (v >= 10000 ? `${clobaN(v / 1000, 1)} toneladas` : `${clobaN(v)} kg`), words: ["levantei", "levantado", "peso levant*", "kg levant*", "quilos levant*", "carga", "toneladas", "peso treino"] }),
  clobaWorkMetric("corrida", clobaKm("walking"), { emoji: "🏃", name: "caminhada e corrida", fem: true, say: "Tu fez **{v}** de caminhada e corrida", fmt: clobaUnit("km", 1), words: ["caminhada*", "caminhei", "caminhando", "corrida", "corridas", "corri", "correndo", "correr"] }),
  clobaWorkMetric("bike", clobaKm("bike"), { emoji: "🚴", name: "bike", fem: true, say: "Tu pedalou **{v}**", fmt: clobaUnit("km", 1), words: ["bike", "bicicleta", "pedalei", "pedal*", "ergometrica", "spinning"] }),
  clobaWorkMetric("eliptico", clobaKm("elliptical"), { emoji: "🎿", name: "elíptico", say: "Tu fez **{v}** de elíptico", fmt: clobaUnit("km", 1), words: ["eliptico", "transport"] }),
  clobaWorkMetric("saitama", (w) => (w.type === "saitama" ? 1 : 0), { emoji: "👊", name: "Saitama", say: "Tu fez o Saitama **{v}**", fmt: clobaTimes, words: ["saitama", "careca"] }),
  clobaWorkMetric("flexao", (w) => w.pushups, { emoji: "🫸", name: "flexões", plural: true, fem: true, say: "Tu fez **{v}**", fmt: clobaUnit("flexões"), words: ["flexao", "flexoes"] }),
  clobaWorkMetric("abdominal", (w) => w.situps, { emoji: "🍫", name: "abdominais", plural: true, say: "Tu fez **{v}**", fmt: clobaUnit("abdominais"), words: ["abdominal", "abdominais", "abs"] }),
  clobaWorkMetric("agachamento", (w) => w.squats, { emoji: "🦵", name: "agachamentos", plural: true, say: "Tu fez **{v}**", fmt: clobaUnit("agachamentos"), words: ["agachamento", "agachamentos", "agachei"] }),
  clobaWorkMetric("alongamento", (w) => (w.type === "stretch" ? 1 : 0), { emoji: "🧘", name: "alongamento", say: "Tu alongou **{v}**", fmt: clobaTimes, words: ["alongamento*", "alonguei", "alongar", "along*"] }),

  /* 🍽️ comida */
  clobaFoodMetric("kcal", "kcal", { emoji: "🍽️", name: "calorias comidas", plural: true, fem: true, say: "Tu comeu **{v}**", fmt: clobaUnit("kcal"), good: null, words: ["caloria*", "kcal", "caloria* comi*", "comi caloria*", "comendo caloria*", "comi", "~como", "comendo", "~comida", "comer", "alimentacao", "dieta"], goal: (cx, iso) => clobaDiet(cx, iso).goal.kcal, goalDown: true }),
  clobaFoodMetric("proteina", "p", { emoji: "🥩", name: "proteína", fem: true, say: "Tu comeu **{v}** de proteína", fmt: clobaUnit("g"), good: "up", color: "var(--c-coral)", words: ["proteina*", "comi proteina*", "prot"], goal: (cx, iso) => clobaDiet(cx, iso).goal.p }),
  clobaFoodMetric("carbo", "c", { emoji: "🍚", name: "carboidrato", say: "Tu comeu **{v}** de carbo", fmt: clobaUnit("g"), good: null, color: "var(--c-ouro)", words: ["carbo*", "comi carbo*"] }),
  clobaFoodMetric("gord_comida", "f", { emoji: "🥑", name: "gordura da comida", fem: true, say: "Tu comeu **{v}** de gordura", fmt: clobaUnit("g"), good: null, color: "var(--c-lima)", words: ["gordura comi*", "comi gordura*", "gorduras", "gordura comida"] }),
  { id: "fora", emoji: "🍕", name: "comida fora da dieta", fem: true, color: "var(--c-rosa)", app: "Ozemtoba", href: CLOBA_LINKS.dieta, agg: "sum", zero: true, partial: true, good: "down", def: 30, src: clobaMeals, fmt: clobaTimes, say: "Tu saiu da dieta **{v}**", group: "food",
    words: ["fora dieta", "furei", "furei dieta", "furar dieta", "sai dieta", "besteira", "lixo", "escorreguei", "comi fora dieta"], day: (cx, iso) => (clobaMeals(cx)[iso] || []).filter((l) => l.off).length },

  /* 📱 tela */
  { id: "tela", emoji: "📱", name: "tempo de celular", color: "var(--c-anil)", app: "Toba Screen", href: CLOBA_LINKS.tela, agg: "both", unit: "dia", partial: true, good: "down", def: 7, fmt: clobaTime, say: "Tu ficou **{v}** no celular", src: (cx) => screenMetricDays(cx.health), group: "tela",
    words: ["celular", "tela", "tempo tela", "tempo celular", "telefone", "viciado celular", "scroll"], day: (cx, iso) => screenDayMinutes(clobaScreen(cx, iso)), goal: (cx, iso) => calcScreenGoal(cx.health, iso).goal, goalDown: true },
  { id: "desbloqueio", emoji: "🔓", name: "desbloqueios do celular", plural: true, color: "var(--c-anil)", app: "Toba Screen", href: CLOBA_LINKS.tela, agg: "both", unit: "dia", partial: true, good: "down", def: 7, fmt: clobaTimes, say: "Tu desbloqueou o celular **{v}**", src: (cx) => screenMetricDays(cx.health), group: "tela",
    words: ["desbloque*", "desbloquei celular", "peguei celular", "pego celular", "abri celular", "vezes celular", "vezes peguei celular"], day: (cx, iso) => clobaPos((clobaScreen(cx, iso) || {}).u) },

  /* 💸 grana */
  { id: "gasto", emoji: "💸", name: "gastos", plural: true, color: "var(--c-ouro)", app: "Gastos", href: CLOBA_LINKS.gastos, agg: "sum", zero: true, partial: true, good: "down", def: "mes", fmt: clobaMoney, say: "Tu gastou **{v}**", src: clobaBuys, money: true, group: "money",
    words: ["gastei", "gasto", "gastos", "gastando", "gastar", "dinheiro", "grana", "paguei", "torrei", "comprei", "compras cartao", "despesa*"], day: (cx, iso) => clobaSum(clobaBuys(cx)[iso], (t) => t.amount) },

  /* 🚗 carro */
  clobaTripMetric("carro_km", (list) => clobaSum(list, (t) => t.km), { emoji: "🚗", name: "km de carro", plural: true, agg: "sum", zero: true, partial: true, good: null, fmt: clobaUnit("km", 1), say: "Tu rodou **{v}** de carro",
    words: ["carro", "carango", "rodei", "rodar", "dirigi", "dirigindo", "dirigir", "km rodad*", "km carro", "andei carro", "estrada", "volante"] }),
  clobaTripMetric("viagens", (list) => list.length, { emoji: "🧭", name: "corridas de carro", plural: true, fem: true, agg: "sum", zero: true, partial: true, good: null, fmt: clobaTimes, say: "Tu saiu de carro **{v}**", words: ["viagens carro", "corridas carro", "sai carro", "vezes carro", "vezes sai carro", "vezes dirigi", "vezes peguei carro", "peguei carro"] }),
  clobaTripMetric("carro_min", (list) => clobaSum(list, clobaTripMin), { emoji: "🚦", name: "tempo no carro", agg: "sum", zero: true, partial: true, good: "down", fmt: clobaTime, say: "Tu passou **{v}** no volante", words: ["tempo carro", "horas carro", "tempo dirigindo", "horas dirigindo", "tempo volante", "tempo transito", "transito", "horas transito", "horas volante"] }),
  clobaTripMetric("carro_vel", (list) => { const min = clobaSum(list, clobaTripMin); const km = clobaSum(list, (t) => t.km); return min >= 5 && km > 0 ? (km / min) * 60 : null; }, { emoji: "💨", name: "velocidade média no carro", fem: true, agg: "avg", good: null, fmt: clobaUnit("km/h"), words: ["velocidade", "velocidade media", "velocidade carro", "rapido carro", "dirigi rapido", "correndo carro"] }),
  clobaTripMetric("carro_eta", (list) => { const a = list.map(driveTripAhead).filter((x) => x !== null); return a.length ? (a.reduce((t, x) => t + x, 0) / a.length) * 100 : null; }, { emoji: "🏁", name: "folga contra a previsão do GPS", fem: true, agg: "avg", good: "up", fmt: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${clobaN(Math.abs(v), 1)}%`, words: ["previsao gps", "gps", "cheguei antes", "chegar antes", "chego antes"] }),
  { id: "kml", emoji: "⛽", name: "km por litro", color: "var(--c-agua)", app: "Combustível", href: CLOBA_LINKS.tanque, agg: "avg", good: "up", def: "tudo", fmt: clobaUnit("km/l", 1), group: "car", mates: ["carro_eta", "carro_vel"],
    words: ["km/l", "kml", "km litro", "km l", "consumo", "consumo carro", "eficien*", "dirig* eficien*", "dirigir maior eficiencia", "dirigir melhor", "dirijo melhor", "carro eficien*", "rendimento carro", "carro bebendo", "carro bebe", "carro gastando", "carro economic*", "economia combustivel"],
    spans: (cx) => clobaMemo(cx, "kml", () => calcRacingSegments(cx.racing).map((s) => ({ from: s.startDate, to: s.date, v: s.kml, w: s.liters, km: s.km, fuel: [...s.fuels].sort().join("+") }))) },
  { id: "posto", emoji: "⛽", name: "gasto com combustível", color: "var(--c-ouro)", app: "Combustível", href: CLOBA_LINKS.tanque, agg: "sum", zero: true, partial: true, good: "down", def: "mes", fmt: clobaMoney, say: "Tu deixou **{v}** no posto", src: clobaFuel, group: "car",
    words: ["posto", "gasolina", "combustivel", "etanol", "alcool", "tanque", "abasteci*", "abastecer", "gastei gasolina", "gastei combustivel", "gastei posto", "gasto gasolina", "gasto combustivel", "gastei alcool", "gastei etanol"], day: (cx, iso) => clobaSum(clobaFuel(cx)[iso], (f) => f.total) },
  { id: "litros", emoji: "🛢️", name: "litros abastecidos", plural: true, color: "var(--c-agua)", app: "Combustível", href: CLOBA_LINKS.tanque, agg: "sum", zero: true, partial: true, good: null, def: "mes", fmt: clobaUnit("litros", 1), say: "Tu botou **{v}** no tanque", src: clobaFuel, group: "car",
    words: ["litros", "litros gasolina", "litros combustivel", "litros abasteci", "litros etanol"], day: (cx, iso) => clobaSum(clobaFuel(cx)[iso], (f) => f.liters) },

  /* ✅ rotina, cozinha, rolê */
  { id: "tarefas", emoji: "✅", name: "tarefas feitas", plural: true, fem: true, color: "var(--c-ouro)", app: "Rotina", href: CLOBA_LINKS.rotina, agg: "sum", zero: true, partial: true, good: "up", def: 7, fmt: clobaCount("tarefa", "tarefas"), say: "Tu fez **{v}**", src: clobaDone, group: "task",
    words: ["tarefas fiz", "tarefas feitas", "tarefa*", "rotina", "fiz tarefas", "produtiv*", "afazeres"], day: (cx, iso) => (clobaDone(cx)[iso] || []).length },
  { id: "receitas", emoji: "👨‍🍳", name: "receitas feitas", plural: true, fem: true, color: "var(--c-coral)", app: "Toba Kitchen", href: CLOBA_LINKS.receitas, agg: "sum", zero: true, partial: true, good: "up", def: 30, fmt: clobaCount("receita", "receitas"), say: "Tu cozinhou **{v}**", src: clobaCooked,
    words: ["receita*", "cozinhei", "cozinhando", "cozinhar", "cozinha"], day: (cx, iso) => (clobaCooked(cx)[iso] || []).length },
  { id: "roles", emoji: "📍", name: "lugares visitados", plural: true, color: "var(--c-rosa)", app: "Toba Places", href: CLOBA_LINKS.places, agg: "sum", zero: true, good: "up", def: "mes", fmt: clobaCount("lugar", "lugares"), say: "Tu foi em **{v}**", src: clobaVisits,
    words: ["lugares", "lugar", "role", "roles", "visitei", "lugares fui", "restaurantes fui", "restaurante*", "passeio", "passeios"], day: (cx, iso) => (clobaVisits(cx)[iso] || []).length },
];
const clobaMetric = (id) => CLOBA_METRICS.find((m) => m.id === id) || null;

/* ---------------------------------------------------------------------
 * Assuntos que nascem do que a pessoa tem: categoria e loja do Gastos,
 * comida anotada, app do celular e tarefa da rotina.
 * ------------------------------------------------------------------- */
const CLOBA_CATS = [
  { ids: ["moradia"], emoji: "🏠", name: "moradia", words: ["moradia", "aluguel", "condominio"] },
  { ids: ["contas"], emoji: "💡", name: "contas da casa", words: ["contas", "luz", "agua", "internet", "contas casa"] },
  { ids: ["casa"], emoji: "🛋️", name: "casa e reparos", words: ["casa", "moveis", "reparo", "reparos", "eletrodomestico"] },
  { ids: ["mercado"], emoji: "🛒", name: "mercado", words: ["mercado", "supermercado", "feira"] },
  { ids: ["comida"], emoji: "🍔", name: "comida fora", words: ["comida", "restaurante", "restaurantes", "lanche", "delivery", "almoco", "comer", "comida fora"] },
  { ids: ["role"], emoji: "🎉", name: "rolês e bares", words: ["role", "roles", "bar", "bares", "balada", "festa", "cerveja"] },
  { ids: ["viagens"], emoji: "✈️", name: "viagens", words: ["viagem", "viagens", "hotel"] },
  { ids: ["assinaturas"], emoji: "📺", name: "assinaturas", words: ["assinatura", "assinaturas", "streaming"] },
  { ids: ["games"], emoji: "🎮", name: "games", words: ["game", "games", "jogo", "jogos"] },
  { ids: ["combustivel"], emoji: "⛽", name: "combustível", words: ["combustivel", "gasolina", "posto", "etanol", "alcool"] },
  { ids: ["combustivel", "carro"], emoji: "🚗", name: "carro", words: ["carro", "carango"] },
  { ids: ["uber"], emoji: "🚕", name: "Uber e estacionamento", words: ["uber", "estacionamento", "taxi", "99"] },
  { ids: ["saude"], emoji: "💊", name: "saúde", words: ["saude", "farmacia", "remedio", "remedios", "medico", "dentista"] },
  { ids: ["pets"], emoji: "🐱", name: "pets", words: ["pet", "pets", "gato", "gatos", "racao", "killua", "gon"] },
  { ids: ["cuidados"], emoji: "🧴", name: "cuidados", words: ["cuidados", "cabelo", "barbeiro", "corte"] },
  { ids: ["roupas"], emoji: "👕", name: "roupas", words: ["roupa", "roupas", "tenis", "sapato"] },
  { ids: ["estudos"], emoji: "📚", name: "estudos", words: ["estudo", "estudos", "curso", "cursos", "livro", "livros"] },
  { ids: ["presentes"], emoji: "🎁", name: "presentes", words: ["presente", "presentes"] },
  { ids: ["taxas"], emoji: "💸", name: "taxas e juros", words: ["taxa", "taxas", "juros", "imposto", "impostos"] },
  { ids: ["investimentos"], emoji: "📈", name: "investimentos", words: ["investimentos"] },
  { ids: ["outros"], emoji: "📦", name: "outros", words: ["outros"] },
];
const clobaCat = (id) => CLOBA_CATS.find((c) => c.ids.length === 1 && c.ids[0] === id) || CLOBA_CATS[CLOBA_CATS.length - 1];
const clobaHas = (text, words) => ` ${clobaNorm(text).replace(/[^a-z0-9]+/g, " ")} `.includes(` ${words} `) || (words.length >= 4 && clobaNorm(text).replace(/[^a-z0-9]+/g, " ").includes(words));

function clobaCatMetric(cat) {
  const match = (t) => cat.ids.includes(t.category);
  return { ...clobaMetric("gasto"), id: `cat:${cat.ids.join("+")}`, emoji: cat.emoji, name: `gastos com ${cat.name}`, say: `Tu gastou **{v}** com ${cat.name}`, match,
    day: (cx, iso) => clobaSum((clobaBuys(cx)[iso] || []).filter(match), (t) => t.amount) };
}
function clobaShopMetric(cx, words) {
  const match = (t) => clobaHas(t.description, words);
  if (![...clobaList(cx.bank, "transactions"), ...clobaList(cx.bank, "installments")].some(match)) return null;
  return { ...clobaMetric("gasto"), id: `loja:${words}`, emoji: "🧾", name: `gastos com "${words}"`, say: `Tu gastou **{v}** com "${words}"`, match,
    day: (c, iso) => clobaSum((clobaBuys(c)[iso] || []).filter(match), (t) => t.amount) };
}
function clobaEatMetric(cx, words) {
  const one = words.length > 4 && words.endsWith("s") ? words.slice(0, -1) : words;
  const match = (l) => !l.pending && l.status !== "skip" && [l.name, ...(Array.isArray(l.items) ? l.items : []).map((i) => i && i.n)].some((n) => clobaHas(n, words) || clobaHas(n, one));
  if (!clobaList(cx.diet, "log").some(match)) return null;
  return { id: `comi:${words}`, emoji: "🍴", name: words, color: "var(--c-laranja)", app: "Ozemtoba", href: CLOBA_LINKS.dieta, agg: "sum", zero: true, partial: true, good: null, def: 30, src: clobaMeals, fmt: clobaTimes, say: `Tu comeu ${words} **{v}**`, group: "food", exact: true,
    day: (c, iso) => (clobaMeals(c)[iso] || []).filter(match).length };
}
function clobaAppMetric(cx, words) {
  const apps = (cx.health.screen && cx.health.screen.apps) || {};
  const hits = Object.keys(apps).filter((k) => apps[k] && clobaHas(apps[k].n, words));
  if (!hits.length) return null;
  const name = hits.map((k) => apps[k].n).sort((a, b) => a.length - b.length)[0];
  return { ...clobaMetric("tela"), id: `app:${words}`, name: `tempo de ${name}`, say: `Tu ficou **{v}** no ${name}`, goal: null, agg: "both", exact: true,
    day: (c, iso) => { const d = clobaScreen(c, iso); return d ? clobaSum(hits, (k) => (d.a || {})[k]) / 60 : null; } };
}
function clobaTaskMetric(cx, words) {
  const hits = clobaList(cx.routine, "tasks").filter((t) => clobaHas(t.name, words));
  if (!hits.length) return null;
  const ids = new Set(hits.map((t) => String(t.id)));
  return { ...clobaMetric("tarefas"), id: `task:${words}`, emoji: hits[0].emoji || "✅", name: hits.length === 1 ? `"${hits[0].name}"` : `tarefas com "${words}"`, plural: false, fem: false, fmt: clobaTimes, say: `Tu marcou ${hits.length === 1 ? `"${hits[0].name}"` : `tarefas com "${words}"`} **{v}**`, exact: true, def: 30,
    day: (c, iso) => (clobaDone(c)[iso] || []).filter((l) => ids.has(String(l.taskId))).length };
}
