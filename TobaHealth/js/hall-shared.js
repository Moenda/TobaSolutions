/* =====================================================================
 * Toba Health · Hall dos Heróis: cálculo puro + boneco do mapa de calor
 * (desde v1.47). Usado no Treinos (Hall de cada mês, página do treino) e no
 * Perfil do jogador (Hall dos Heróis da vida toda).
 * - Só lê: tudo recebe o banco do Health (healthData) por parâmetro e nada
 *   é gravado. Não depende de health-core.js nem de treinos.js.
 * - Carregue depois do toba-common.js e do health-metrics.js (catálogo,
 *   MUSCLE_SPLITS/MUSCLE_REF_KG, calcStrengthLift/calcWorkoutLift).
 * ===================================================================== */

function formatWorkoutNumber(value, maximumFractionDigits = 1) {
  return Number(value || 0).toLocaleString("pt-BR", {
    maximumFractionDigits,
  });
}

function getHallGroupName(groupId) {
  return STRENGTH_GROUPS.find((group) => group.id === groupId)?.name || groupId;
}

// Calorias aproximadas por porção, da mais leve para a mais pesada.
const WORKOUT_FOOD_EQUIVALENTS = [
  { icon: "🍬", one: "brigadeiro", name: "brigadeiros", kcal: 80, note: "80 kcal por unidade. Se foi de colher, a matemática descansa." },
  { icon: "🧀", one: "pão de queijo", name: "pães de queijo", kcal: 90, note: "90 kcal cada. Ninguém come só um, a gente sabe." },
  { icon: "🍺", one: "latinha de cerveja", name: "latinhas de cerveja", kcal: 150, note: "150 kcal por lata. Hidratação, tecnicamente." },
  { icon: "🍣", one: "temaki completo", name: "temakis completos", kcal: 230, note: "230 kcal. Não aquele mini que some em duas mordidas." },
  { icon: "🥟", one: "coxinha", name: "coxinhas", kcal: 250, note: "250 kcal de pura felicidade de padaria." },
  { icon: "🍕", one: "fatia de pizza", name: "fatias de pizza", kcal: 275, note: "275 kcal, com queijo puxando fio e calabresa em hora extra." },
  { icon: "🥮", one: "pastel de feira", name: "pastéis de feira", kcal: 300, note: "300 kcal. Com caldo de cana, vira outra conversa." },
  { icon: "🥣", one: "açaí de 500 ml", name: "açaís de 500 ml", kcal: 450, note: "450 kcal com granola e leite condensado, claro." },
  { icon: "🍔", one: "Big Mac", name: "Big Macs", kcal: 550, note: "550 kcal. O molho especial não conta como salada." },
  { icon: "🍲", one: "prato de feijoada", name: "pratos de feijoada", kcal: 700, note: "700 kcal e uma soneca garantida." },
  { icon: "🥪", one: "X-tudo", name: "X-tudos", kcal: 900, note: "900 kcal. O \"tudo\" não está de brincadeira." },
  { icon: "🍱", one: "rodízio de japonês completo", name: "rodízios de japonês completos", kcal: 2000, note: "2.000 kcal. Aqui a meta é sair rolando." },
];

/* ---------------------------------------------------------------------
 * Frases do resumo de cada página (Hall do mês no Treinos e Hall do Perfil)
 * ------------------------------------------------------------------- */
function pickTagline(value, tiers) {
  const tier = tiers.find((item) => value < item.below);
  return (tier || tiers[tiers.length - 1]).text;
}

const HALL_TAGLINES = {
  energy: [
    { below: 1, text: "Ainda não queimou nada. O brigadeiro agradece o descanso." },
    { below: 500, text: "Já dá pra justificar uma coxinha. Só uma." },
    { below: 3000, text: "Pode comer sem culpa. Com moderação, né, campeão." },
    { below: 20000, text: "O rodízio já te chama pelo nome." },
    { below: Infinity, text: "Você é um forno. Cuidado pra não derreter a academia." },
  ],
  distance: [
    { below: 1, text: "Ainda no ponto de partida. A estrada espera, sem pressa." },
    { below: 100, text: "Aquecendo as canelas. O GPS já sabe seu nome." },
    { below: 360, text: "Quase no Rio. Já pode separar a canga." },
    { below: 2690, text: "Passou do Rio! Falta pouco pra Manaus, leva repelente." },
    { below: 12220, text: "Já tá fora do país, e sem fila na imigração." },
    { below: Infinity, text: "Lenda do cardio. A Terra está ficando pequena pra você." },
  ],
  lifted: [
    { below: 1, text: "Nada levantado ainda. O chão tá te esperando pra umas flexões, ele é paciente." },
    { below: 500, text: "Fase de aquecimento. O ferro já sabe seu nome." },
    { below: 5000, text: "Agora sim! A galera da academia já te cumprimenta." },
    { below: 50000, text: "Respeitado no supino. O personal já te chama de lenda." },
    { below: 500000, text: "Isso não é treino, é mudança de apartamento." },
    { below: Infinity, text: "A prefeitura quer saber como você levanta isso. Você virou obra pública." },
  ],
  // saitama: % da meta de 3 anos do careca
  saitama: [
    { below: 0.0001, text: "O careca ainda nem sabe que você existe. Bora apresentar." },
    { below: 1, text: "O careca viu você de longe e acenou com a cabeça." },
    { below: 10, text: "O careca já comentou com o gato que você tem potencial." },
    { below: 50, text: "O careca está orgulhoso. Quase pediu seu autógrafo." },
    { below: Infinity, text: "Você já é o careca. Só falta a capa." },
  ],
};

/* ---------------------------------------------------------------------
 * Totais da vida toda (ou de um mês, passando só os treinos dele)
 * ------------------------------------------------------------------- */
function calcHallLifetimeStats(workouts, healthData) {
  return (workouts || []).reduce(
    (totals, workout) => {
      totals.count += 1;
      totals.durationMinutes += Number(workout.durationMinutes) || 0;
      totals.calories += Number(workout.calories) || 0;
      const distance = Number(workout.distanceKm) || 0;
      totals.distance += distance;
      if (workout.type === "walking" || workout.type === "saitama") {
        totals.walkDistance += distance;
      } else if (workout.type === "bike") {
        totals.bikeDistance += distance;
      } else if (workout.type === "elliptical") {
        totals.ellipticalDistance += distance;
      } else {
        totals.otherDistance += distance;
      }
      const lift = calcWorkoutLift(workout, healthData);
      totals.liftKg += lift.kg;
      totals.liftReps += lift.reps;
      if (workout.type === "saitama") {
        totals.pushups += Number(workout.pushups) || 0;
        totals.situps += Number(workout.situps) || 0;
        totals.squats += Number(workout.squats) || 0;
      }
      return totals;
    },
    { count: 0, durationMinutes: 0, calories: 0, distance: 0, walkDistance: 0, bikeDistance: 0, ellipticalDistance: 0, otherDistance: 0, pushups: 0, situps: 0, squats: 0, liftKg: 0, liftReps: 0 },
  );
}

/* Trabalho por grupo muscular de um treino (base do mapa de calor).
 * Devolve [{ group, exerciseId, reps, kg }] juntando os exercícios do treino
 * de força (grupo gravado no próprio treino) e os campos de peso do corpo
 * (flexão/agachamento/abdominal), que ganham grupo por BODYWEIGHT_FIELDS. */
function calcWorkoutMuscleWork(workout, healthData, { bodyweightOnly = false } = {}) {
  const items = [];
  const counts = Object.keys(BODYWEIGHT_FIELDS)
    .map((field) => [field, Number(workout[field]) || 0])
    .filter(([, count]) => count > 0);
  if (counts.length) {
    const bodyKg = calcBodyWeightOn(healthData, workout.date);
    counts.forEach(([field, count]) => {
      const info = BODYWEIGHT_FIELDS[field];
      items.push({ group: info.group, exerciseId: info.exerciseId, reps: count, kg: count * bodyKg * info.fraction });
    });
  }
  if (bodyweightOnly || !Array.isArray(workout.exercises)) return items;
  workout.exercises.forEach((exercise) => {
    const single = calcStrengthLift({ date: workout.date, exercises: [exercise] }, healthData);
    items.push({ group: exercise.group || "", exerciseId: exercise.exerciseId, reps: single.reps, kg: single.kg });
  });
  return items;
}

/* ---------------------------------------------------------------------
 * MAPA DE CALOR DOS MÚSCULOS (v1.30; esforço por peso desde v1.45)
 * Boneco em SVG (frente e costas), uma peça por grupo do STRENGTH_GROUPS.
 * Mede ESFORÇO (pts) por grupo: cada rep vale carga ÷ carga normal daquele
 * exercício pra um cara de 30 anos (MUSCLE_REF_KG; 1 pt = 1 rep na carga
 * normal), repartido entre os músculos do exercício (MUSCLE_SPLITS).
 * Pinta em 5 níveis comparando com o grupo mais treinado do período, do verde
 * (pouco) ao vermelho (o que mais treinou); cinza = nada.
 * Cardio (e km do Saitama/personalizado) entra como "reps equivalentes" por
 * km (CARDIO_MUSCLES, getMuscleExtras). Todo tipo de treino pinta.
 * ------------------------------------------------------------------- */
const MUSCLE_LAZY_LINES = {
  peito: "Peito em modo avião ✈️",
  costas: "Costas pedindo socorro 🆘",
  ombros: "Ombro de enfeite 🎀",
  biceps: "Bíceps só no story 📸",
  triceps: "Tríceps esquecido no armário 🧥",
  antebraco: "Antebraço só abrindo pote de pepino 🥒",
  quadriceps: "Perna? Que perna? 🦩",
  posterior: "Posterior tirando um cochilo 😴",
  gluteos: "Glúteo de licença 🍑",
  panturrilha: "Panturrilha de férias 🏖️",
  abdomen: "Tanquinho virou tanque de lavar 🫧",
};

/* O boneco (v3.19, redesenhado): frente e costas, cada um numa caixa de 100 x 206.
 * Só a metade esquerda é desenhada; a direita é o espelho (muscleMirror).
 * Peças = [grupo, desenho]. Quem monta o SVG é o drawMuscleBody (Treinos,
 * Perfil e Toba dos amigos): mudar o desenho aqui muda nos três. */
const MUSCLE_SKIN = "M50 2C43 2 41 8 41.4 14C41.8 19 43.6 22 44.4 25L44 30C40 33 33 34 28 35.5C22 37.2 19 42 18.8 49C18.5 55 17 60 15.4 66C13.6 73 11.8 81 10.5 90C9.8 95 7.8 99 7.4 104C7 109 9 112.4 11.4 111.6C14.4 110.6 15.4 106 16.4 101C18.2 93 21.2 84 23.2 76C24.7 70 26.2 64 27.2 58C28.4 66 31 72 31.8 80C32.6 87 31.4 92 30.4 99C29 109 29.4 122 31.8 134C32.9 140 33.3 145 32.9 151C32 160 33.3 170 36.2 182C37.3 187 36.8 191 34.8 195C33.2 198.4 35 200.4 39 200.4C43.2 200.4 45.2 198 45.1 194C44.9 188 44.5 182 45 174C45.6 165 45.2 157 45.7 148C46.6 136 48.5 122 49.4 109L50 106Z";
const MUSCLE_SHAPES = {
  front: [
    ["ombros", '<path d="M33 36.2C26 36.4 20.6 40 20 48C19.9 51.6 20.4 53.8 21.4 55C24.2 52.2 26.8 48.4 29 44.4C30.8 41.2 32.2 38.6 33 36.2Z"/>'],
    ["peito", '<path d="M34.8 37.4C32.6 42 30 46 28.8 50C29.2 56 34 59.4 40 59.4C45 59.4 48.4 58 49.2 55L49.2 39.4C44 37.2 39 36.6 34.8 37.4Z"/>'],
    ["biceps", '<path d="M27.2 51C23.6 53.8 20.6 57 19.6 62C18.6 67 18.6 71 20 74C22.6 73.4 24.6 70 25.6 66C26.6 61 27.6 56 27.2 51Z"/>'],
    ["antebraco", '<path d="M18.4 71.6C15.6 77 13.6 84 12 93C11.7 96 13 98 14.6 97.4C17.6 91 20.6 84 22.4 77C20.9 77.4 19.2 75.4 18.4 71.6Z"/>'],
    ["abdomen", '<path d="M41.8 61.6C44.6 61.6 47.4 61 49.2 60L49.2 67.4L41.8 68.2Z"/><path d="M41.8 69.8L49.2 69L49.2 76L41.8 76.6Z"/><path d="M41.8 78.2L49.2 77.6L49.2 85L41.8 85.4Z"/><path d="M41.8 87L49.2 86.6L49.2 103C45.6 99.4 42.8 94 41.8 87Z"/><path d="M33.4 60C35.6 61.4 38 62 40.2 62L40.2 87C38.6 91.4 36.4 93.8 34.4 94.4C33.9 90 34.2 86 33.7 81C33 74 31.4 68 33.4 60Z"/>'],
    ["quadriceps", '<path d="M32.2 100.6C30.8 110 31.2 121 33.6 132C34.5 136 35.8 138.6 37.4 139.2C38 128 37.2 114 35.6 103C34.6 101.8 33.4 101 32.2 100.6Z"/><path d="M36.8 102C38.2 112 39.6 124 39.6 138.4C42 138 43.5 134 44.5 129C46 121 46.6 113 44.2 107.4C41.6 104.6 39 102.8 36.8 102Z"/><path d="M46 125C45.5 130 43.6 135 41.6 139.4C42.8 142.4 45 141.8 45.5 138.6C46 134.6 46.4 129.6 46 125Z"/>'],
    ["panturrilha", '<path d="M35 150.6C33.6 158 34.6 168 37.6 179.6C39 172 39.2 160 38 151Z"/><path d="M43.6 151.4C45 158 44.5 168 42.2 178.6C41.4 168 41.6 158 43.6 151.4Z"/>'],
  ],
  back: [
    ["ombros", '<path d="M33.4 36.4C26.6 36.6 20.8 40 20 48C19.9 51.6 20.4 53.8 21.4 55C25 52 28.4 48 30.8 43.6C32.2 41 33.4 38.8 33.4 36.4Z"/>'],
    ["costas", '<path d="M49.2 25.4C47.2 29.4 43.6 32.4 36 35.6C40 38 43 42 45 48C46.6 53 48 58 49.2 62.4Z"/><path d="M33.8 41.6C31.6 46 29.4 50 28.8 54C29.4 62 32 70 36 77C40 80 45 79 49.2 76L49.2 66C46.4 59.4 45 52.4 42.4 47.4C40 44 37 42 33.8 41.6Z"/><path d="M49.2 78.6C46 81 42 82 37 80.8C37.4 84 37 87 36.4 89.4C41 88.2 46 90.4 49.2 94.6Z"/>'],
    ["triceps", '<path d="M27 52C23 54.4 20.4 58 19.4 63C18.5 68 19 72 20.5 75C23 73 25 69 26 64.6C27.1 60 27.4 56 27 52Z"/>'],
    ["antebraco", '<path d="M18.2 72.6C15.5 78 13.6 84 12 93C11.7 96 13 98 14.6 97.4C17.6 91 20.6 84 22.4 77.6C20.9 78 19 76.4 18.2 72.6Z"/>'],
    ["gluteos", '<path d="M36 91.4C32.6 95 31.2 101 31.8 107C35 111.4 44 112 49.2 107.4L49.2 97.4C46 93 40.5 91 36 91.4Z"/>'],
    ["posterior", '<path d="M32 111.4C31 119 32.2 128 34.8 137C35.9 140.6 37.3 141.8 38 140.8C38.7 131 38.7 121 38 113.4C36 113.2 33.8 112.4 32 111.4Z"/><path d="M39.7 113.6C40.5 123 40.3 132 40 141.6C42.4 141.4 44.5 137 45.5 131C46.8 124 48 117.4 48.6 111.4C46 113 43 113.8 39.7 113.6Z"/>'],
    ["panturrilha", '<path d="M34.4 149.4C32.9 157 34 166 37 172.4C39 170 39.6 162 39.2 150.4C37.8 148.8 36 148.6 34.4 149.4Z"/><path d="M41 150.4C41 160 41.4 168 43 172.6C45 167 45.6 158 44.6 150.4C43.5 148.8 42 148.8 41 150.4Z"/>'],
  ],
};

function muscleMirror(shape) {
  return `${shape}<g transform="matrix(-1 0 0 1 100 0)">${shape}</g>`;
}

// levelOf(grupo) => 0 a 5; attrsOf(grupo) => atributos extras da peça
function drawMuscleBody(levelOf, { attrsOf = null, className = "", role = "img", label = "Mapa de calor dos músculos, frente e costas" } = {}) {
  const part = ([group, shape]) => `<g class="muscle lv-${levelOf(group)}" data-muscle="${group}"${attrsOf ? attrsOf(group) : ""}><title>${escapeHtml(getHallGroupName(group))}</title>${muscleMirror(shape)}</g>`;
  const side = (x, name, parts) => `
      <g transform="translate(${x} 0)">
        <g class="muscle-base">${muscleMirror(`<path d="${MUSCLE_SKIN}"/>`)}</g>
        ${parts.map(part).join("")}
        <text x="50" y="211" class="muscle-side">${name}</text>
      </g>`;
  return `
    <svg class="muscle-map${className}" viewBox="4 0 192 213" role="${role}" aria-label="${label}">
      ${side(0, "frente", MUSCLE_SHAPES.front)}${side(100, "costas", MUSCLE_SHAPES.back)}
    </svg>`;
}

// Cardio também pinta, mas leve: cada km vira "reps equivalentes" por grupo.
// Sem distância, estima pelo tempo (km por minuto de cada atividade).
// Alongamento (v1.84) não está aqui: pinta pelo que esticou (calcStretchMuscleItems).
// Treino em casa (v1.87) também não: pinta por exercício (calcHomeMuscleItems).
const CARDIO_MUSCLES = {
  walking: { kmPerMin: 0.1, perKm: { panturrilha: 12, quadriceps: 6, gluteos: 4, posterior: 3 } },
  bike: { kmPerMin: 0.3, perKm: { quadriceps: 5, panturrilha: 2, gluteos: 2 } },
  elliptical: { kmPerMin: 0.13, perKm: { quadriceps: 6, gluteos: 4, panturrilha: 4, posterior: 2 } },
};

function getCardioKm(workout) {
  const cardio = CARDIO_MUSCLES[workout.type];
  if (!cardio) return 0;
  return Number(workout.distanceKm) || (Number(workout.durationMinutes) || 0) * cardio.kmPerMin;
}

// "Todo exercício conta": além do cardio puro, os km do Saitama e do treino
// personalizado entram como caminhada/corrida. O personalizado sem distância
// (só séries×reps ou só minutos) não diz o músculo, então espalha leve no corpo todo.
// Devolve [[grupo, reps, pts]]: cada rep equivalente vale MUSCLE_CARDIO_INTENSITY.
function getMuscleExtras(workout) {
  const items = [];
  const addMap = (perKm, km) => Object.entries(perKm).forEach(([group, value]) => {
    const reps = Math.round(km * value);
    items.push([group, reps, reps * MUSCLE_CARDIO_INTENSITY]);
  });
  const km = getCardioKm(workout);
  if (km > 0) addMap(CARDIO_MUSCLES[workout.type].perKm, km);
  const loose = Number(workout.distanceKm) || 0;
  if ((workout.type === "saitama" || workout.type === "custom") && loose > 0) {
    addMap(CARDIO_MUSCLES.walking.perKm, loose);
  } else if (workout.type === "custom") {
    const reps = (Number(workout.sets) || 0) * (Number(workout.reps) || 0) || Number(workout.durationMinutes) || 0;
    const each = Math.max(1, Math.round(reps / STRENGTH_GROUPS.length));
    if (reps > 0) STRENGTH_GROUPS.forEach((group) => items.push([group.id, each, each * MUSCLE_CARDIO_INTENSITY]));
  }
  // v1.84: alongamento pinta de leve o que esticou (catálogo em health-metrics.js)
  if (workout.type === "stretch" && typeof calcStretchMuscleItems === "function") {
    calcStretchMuscleItems(workout).forEach(([group, reps]) => items.push([group, reps, reps * MUSCLE_CARDIO_INTENSITY]));
  }
  // v1.87: treino em casa (HIIT, Tabata, força...) pinta pelo que cada exercício trabalhou
  if (workout.type === "home" && typeof calcHomeMuscleItems === "function") {
    calcHomeMuscleItems(workout).forEach((item) => items.push(item));
  }
  return items;
}

const MUSCLE_CARDIO_NAMES = { walking: "Caminhada", bike: "Bike", elliptical: "Elíptico", saitama: "Km do Saitama", stretch: "Alongamento", home: "Treino em casa" };

/* Tudo que um treino fez em cada músculo (v3.19): [{ group, effort, reps, kg, source }].
 * effort (pts) = reps × intensidade × fatia do músculo; reps e kg também vêm
 * repartidos pela fatia. source = o que trabalhou ("Remada baixa", "Caminhada"),
 * texto cru: escapar na tela. É a única conta do mapa de calor. */
function calcWorkoutMuscleLoad(workout, healthData) {
  const list = [];
  const add = (group, reps, kg, pts, source) => {
    if (!group || !(reps > 0) || !(pts > 0)) return;
    list.push({ group, effort: pts, reps, kg, source });
  };
  const nameOf = (id, saved) => String(saved || STRENGTH_EXERCISES.find((item) => item.id === id)?.name || "Exercício");
  const addSplit = (exerciseId, group, work, source) => calcMuscleShares(exerciseId, group)
    .forEach(([target, share]) => add(target, work.reps * share, work.kg * share, work.pts * share, source));
  calcWorkoutMuscleWork(workout, healthData, { bodyweightOnly: true }).forEach((item) => {
    const pts = item.reps * calcMuscleIntensity(item.exerciseId, item.kg / item.reps);
    addSplit(item.exerciseId, item.group, { reps: item.reps, kg: item.kg, pts }, nameOf(item.exerciseId));
  });
  const extra = MUSCLE_CARDIO_NAMES[workout.type] || String(workout.title || "Treino livre");
  getMuscleExtras(workout).forEach(([group, reps, pts]) => add(group, reps, 0, pts, extra));
  if (Array.isArray(workout.exercises)) {
    workout.exercises.forEach((exercise) => {
      addSplit(exercise.exerciseId, exercise.group, calcExerciseEffort(exercise, workout.date, healthData), nameOf(exercise.exerciseId, exercise.name));
    });
  }
  return list;
}

// Junta vários treinos já medidos ([{ date, items }]) num mapa só
function sumMuscleLoads(loads) {
  const heat = {};
  loads.forEach(({ date, items }) => items.forEach((it) => {
    const item = heat[it.group] || (heat[it.group] = { effort: 0, reps: 0, kg: 0, lastDate: "" });
    item.effort += it.effort;
    item.reps += it.reps;
    item.kg += it.kg;
    if (String(date) > item.lastDate) item.lastDate = String(date);
  }));
  return heat;
}

// Soma por grupo: { peito: { effort, reps, kg, lastDate }, ... }
function calcMuscleHeat(workouts, healthData) {
  return sumMuscleLoads((workouts || []).map((workout) => ({ date: workout.date, items: calcWorkoutMuscleLoad(workout, healthData) })));
}

function getMuscleLevel(heat, group) {
  const max = Math.max(0, ...Object.values(heat).map((item) => item.effort));
  const effort = heat[group]?.effort || 0;
  return max && effort ? Math.max(1, Math.ceil((effort / max) * 5)) : 0;
}

// interactive: cada músculo vira botão (data-click="showMuscleHeat"; cada
// página registra a sua ação)
function renderMuscleMap(heat, { interactive = false, scope = "" } = {}) {
  return drawMuscleBody((group) => getMuscleLevel(heat, group), {
    className: interactive ? " is-interactive" : "",
    role: interactive ? "group" : "img",
    attrsOf: interactive
      ? (group) => ` role="button" tabindex="0" data-click="showMuscleHeat" data-group="${group}" data-scope="${escapeHtml(scope)}" aria-label="${getHallGroupName(group)}"`
      : null,
  });
}

// Linha curta: top 3 + a zoeira com quem ficou de fora
function describeMuscleHeat(heat) {
  const ranked = Object.entries(heat).sort((a, b) => b[1].effort - a[1].effort);
  const lazy = STRENGTH_GROUPS.find((group) => !heat[group.id]);
  return {
    top: ranked.slice(0, 3).map(([group]) => getHallGroupName(group)),
    lazy: lazy ? MUSCLE_LAZY_LINES[lazy.id] : "",
  };
}

// Ranking com barras (mês, página do treino e Perfil)
function renderMuscleRank(heat) {
  const ranked = Object.entries(heat).sort((a, b) => b[1].effort - a[1].effort);
  if (!ranked.length) return "";
  const max = ranked[0][1].effort;
  return `<ul class="muscle-rank">${ranked.map(([group, item]) => `
    <li>
      <span class="muscle-rank-name">${getHallGroupName(group).replace(" de coxa", "")}</span>
      <span class="muscle-rank-bar"><span class="lv-${getMuscleLevel(heat, group)}" style="width:${Math.max(6, (item.effort / max) * 100)}%"></span></span>
      <span class="muscle-rank-value">${formatWorkoutNumber(item.effort, 0)} pts</span>
    </li>`).join("")}
  </ul>`;
}

// Texto do toque num músculo (Treinos e Perfil)
function describeMuscleTap(heat, group) {
  const item = heat[group];
  const name = getHallGroupName(group);
  if (!item) return MUSCLE_LAZY_LINES[group] || `${name}: nada por aqui`;
  const days = Math.round((new Date(`${toIsoDate(new Date())}T12:00:00`) - new Date(`${item.lastDate}T12:00:00`)) / 86400000);
  const when = days <= 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`;
  return `${name}: ${formatWorkoutNumber(item.effort, 0)} pts · ~${formatWorkoutNumber(item.reps, 0)} reps · último ${when}`;
}

/* ---------------------------------------------------------------------
 * FORMATO DO CORPO (vida toda): tronco x perna em esforço (pts).
 * ------------------------------------------------------------------- */
const MUSCLE_UPPER = ["peito", "costas", "ombros", "biceps", "triceps", "antebraco", "abdomen"];

function getBodyShape(heat) {
  let upper = 0;
  let lower = 0;
  Object.entries(heat).forEach(([group, item]) => {
    if (MUSCLE_UPPER.includes(group)) upper += item.effort;
    else lower += item.effort;
  });
  const total = upper + lower;
  const upperPct = total ? Math.round((upper / total) * 100) : 0;
  let shape = { icon: "▭", name: "Retângulo", note: "Tronco e perna no mesmo ritmo. Equilíbrio de monge shaolin 🧘" };
  if (upper > lower * 1.3) shape = { icon: "🔻", name: "Triângulo invertido", note: "Shape V chegando... mas cuidado com a perna de sabiá 🐦" };
  else if (lower > upper * 1.3) shape = { icon: "🔺", name: "Triângulo", note: "Perna de jogador, peito de goleiro reserva 🦵" };
  return { ...shape, upperPct, lowerPct: total ? 100 - upperPct : 0 };
}

/* ---------------------------------------------------------------------
 * Escadas de marcos (peso, distância): onde você está e o próximo
 * items em ordem crescente de size.
 * ------------------------------------------------------------------- */
function calcHallLadder(total, items) {
  const done = items.filter((item) => total >= item.size);
  const current = done[done.length - 1] || null;
  const next = items.find((item) => total < item.size) || null;
  const from = current ? current.size : 0;
  const ratio = next ? Math.max(0, Math.min(1, (total - from) / (next.size - from))) : 1;
  return { done, current, next, from, ratio, remaining: next ? next.size - total : 0 };
}

// Kg com unidade amigável: 850 kg, 12,4 t, 1.000 t, 10,1 mil t
function formatHallKg(kg, digits = 1) {
  const value = Number(kg) || 0;
  if (value < 1000) return `${formatWorkoutNumber(value, 0)} kg`;
  if (value < 10000000) return `${formatWorkoutNumber(value / 1000, value < 100000 ? digits : 0)} t`;
  return `${formatWorkoutNumber(value / 1000000, digits)} mil t`;
}
