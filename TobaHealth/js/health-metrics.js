/* =====================================================================
 * Toba Health · resumo do mês para o portal (card do Toba Health)
 * - Só lê o banco recebido; não grava nada e não depende de health-core.js
 *   (o portal carrega este arquivo sozinho, depois do toba-common.js).
 * - Treinos do mês seguem a MESMA regra de getWorkoutMonthStats (treinos.js):
 *   treinos do mês até hoje; flexão/abdominal/agachamento só do Saitama.
 *   Mudou a regra lá? Mude aqui também, senão o card e a tela não batem.
 * - Peso levantado fica de fora do card (o perfil do jogador usa).
 *
 * Também mora aqui (desde v1.40) o que precisa dar o MESMO número no portal
 * (perfil do jogador, toba-player.js) e na tela de Treinos:
 * - Catálogo de força (STRENGTH_GROUPS / STRENGTH_EXERCISES): os ids são
 *   referência gravada nos treinos; nunca renomeie nem remova um id.
 * - Escalas do Hall dos Heróis (cidades e pesos): o id de cada item é a
 *   conquista do perfil; nunca troque um id. Item novo entra na ordem de
 *   size; o nível da conquista (bronze...lenda) é fixado por id em
 *   PLAYER_LIFT_TIERS (toba-player.js), não pela posição na lista.
 * - Conta do peso levantado (calcStrengthLift / calcWorkoutLift): forca.js e
 *   treinos.js só chamam estas funções passando o healthDb.
 * Carregue ANTES de hall.js / forca.js / treinos.js.
 * ===================================================================== */

/* ---------------------------------------------------------------------
 * Catálogo de força
 * bodyweight (opcional): parte do peso do corpo que o exercício levanta.
 * alsoIn (opcional, desde v1.47): outros grupos onde o exercício também
 *   aparece na hora de escolher (só a lista; o grupo gravado é o `group`).
 * ------------------------------------------------------------------- */
const STRENGTH_GROUPS = [
  { id: "peito", name: "Peito" },
  { id: "costas", name: "Costas" },
  { id: "ombros", name: "Ombros" },
  { id: "biceps", name: "Bíceps" },
  { id: "triceps", name: "Tríceps" },
  { id: "antebraco", name: "Antebraço" },
  { id: "quadriceps", name: "Quadríceps" },
  { id: "posterior", name: "Posterior de coxa" },
  { id: "gluteos", name: "Glúteos" },
  { id: "panturrilha", name: "Panturrilha" },
  { id: "abdomen", name: "Abdômen" },
];

const STRENGTH_EXERCISES = [
  // Peito
  { id: "supino-reto-barra", name: "Supino reto (barra)", group: "peito" },
  { id: "supino-reto-halter", name: "Supino reto (halteres)", group: "peito" },
  { id: "supino-inclinado-barra", name: "Supino inclinado (barra)", group: "peito" },
  { id: "supino-inclinado-halter", name: "Supino inclinado (halteres)", group: "peito" },
  { id: "supino-declinado", name: "Supino declinado", group: "peito" },
  { id: "supino-maquina", name: "Supino na máquina", group: "peito" },
  { id: "crucifixo-halter", name: "Crucifixo (halteres)", group: "peito" },
  { id: "crossover", name: "Crossover (polia)", group: "peito" },
  { id: "peck-deck", name: "Peck deck (voador)", group: "peito" },
  { id: "flexao", name: "Flexão de braço", group: "peito", bodyweight: 0.64 },
  // Costas
  { id: "puxada-frente", name: "Puxada frontal (pulley)", group: "costas" },
  { id: "puxada-triangulo", name: "Puxada com triângulo", group: "costas" },
  { id: "barra-fixa", name: "Barra fixa", group: "costas", bodyweight: 0.95 },
  { id: "remada-curvada", name: "Remada curvada (barra)", group: "costas" },
  { id: "remada-baixa", name: "Remada baixa normal (polia)", group: "costas" },
  { id: "remada-baixa-unilateral", name: "Remada baixa unilateral (polia)", group: "costas" },
  { id: "remada-unilateral", name: "Remada unilateral (halter)", group: "costas" },
  { id: "remada-maquina", name: "Remada na máquina", group: "costas" },
  { id: "pulldown", name: "Pulldown (braço reto)", group: "costas" },
  { id: "terra", name: "Levantamento terra", group: "costas" },
  // Ombros
  { id: "desenvolvimento-halter", name: "Desenvolvimento (halteres)", group: "ombros" },
  { id: "desenvolvimento-barra", name: "Desenvolvimento militar (barra)", group: "ombros" },
  { id: "desenvolvimento-maquina", name: "Desenvolvimento na máquina", group: "ombros" },
  { id: "elevacao-lateral", name: "Elevação lateral", group: "ombros" },
  { id: "elevacao-frontal", name: "Elevação frontal", group: "ombros" },
  { id: "crucifixo-inverso", name: "Crucifixo inverso", group: "ombros" },
  { id: "encolhimento", name: "Encolhimento (trapézio)", group: "ombros" },
  { id: "face-pull", name: "Face pull", group: "ombros" },
  // Bíceps
  { id: "rosca-direta", name: "Rosca direta (barra)", group: "biceps" },
  { id: "rosca-alternada", name: "Rosca alternada (halteres)", group: "biceps" },
  { id: "rosca-martelo", name: "Rosca martelo", group: "biceps" },
  { id: "rosca-scott", name: "Rosca Scott", group: "biceps" },
  { id: "rosca-concentrada", name: "Rosca concentrada", group: "biceps" },
  { id: "rosca-polia", name: "Rosca na polia", group: "biceps" },
  // Tríceps
  { id: "triceps-pulley-corda", name: "Tríceps pulley (corda)", group: "triceps" },
  { id: "triceps-pulley-barra", name: "Tríceps pulley (barra)", group: "triceps" },
  { id: "triceps-testa", name: "Tríceps testa", group: "triceps" },
  { id: "triceps-frances", name: "Tríceps francês", group: "triceps" },
  { id: "triceps-coice", name: "Tríceps coice", group: "triceps" },
  { id: "mergulho", name: "Mergulho (paralelas)", group: "triceps", bodyweight: 0.9 },
  { id: "supino-fechado", name: "Supino fechado", group: "triceps" },
  // Antebraço
  { id: "rosca-punho", name: "Rosca de punho (flexão)", group: "antebraco" },
  { id: "rosca-punho-inversa", name: "Rosca de punho inversa (extensão)", group: "antebraco" },
  { id: "rosca-inversa", name: "Rosca inversa (pegada pronada)", group: "antebraco" },
  { id: "rosca-zottman", name: "Rosca Zottman", group: "antebraco" },
  { id: "rolo-punho", name: "Rolo de punho", group: "antebraco" },
  // Quadríceps
  { id: "agachamento-livre", name: "Agachamento livre", group: "quadriceps" },
  { id: "agachamento-corpo", name: "Agachamento (peso do corpo)", group: "quadriceps", bodyweight: 0.7 },
  { id: "agachamento-smith", name: "Agachamento no Smith", group: "quadriceps" },
  { id: "agachamento-hack", name: "Agachamento hack", group: "quadriceps" },
  { id: "agachamento-bulgaro", name: "Agachamento búlgaro", group: "quadriceps" },
  { id: "leg-press", name: "Leg press 45°", group: "quadriceps" },
  { id: "leg-press-90", name: "Leg press 90°", group: "quadriceps" },
  { id: "leg-press-180", name: "Leg press 180° (horizontal)", group: "quadriceps" },
  { id: "cadeira-extensora", name: "Cadeira extensora", group: "quadriceps" },
  { id: "afundo", name: "Afundo / passada", group: "quadriceps" },
  // Posterior de coxa
  { id: "mesa-flexora", name: "Mesa flexora", group: "posterior" },
  { id: "cadeira-flexora", name: "Cadeira flexora", group: "posterior" },
  { id: "stiff", name: "Stiff", group: "posterior" },
  // Glúteos
  { id: "elevacao-pelvica", name: "Elevação pélvica", group: "gluteos" },
  { id: "cadeira-abdutora", name: "Cadeira abdutora", group: "gluteos" },
  { id: "cadeira-adutora", name: "Cadeira adutora", group: "gluteos", alsoIn: ["quadriceps"] },
  { id: "gluteo-polia", name: "Glúteo na polia", group: "gluteos" },
  { id: "gluteo-maquina", name: "Glúteo na máquina (coice)", group: "gluteos" },
  // Panturrilha
  { id: "panturrilha-pe", name: "Panturrilha em pé", group: "panturrilha" },
  { id: "panturrilha-sentado", name: "Panturrilha sentado", group: "panturrilha" },
  { id: "panturrilha-leg", name: "Panturrilha no leg press", group: "panturrilha" },
  // Abdômen
  { id: "abdominal-crunch", name: "Abdominal (crunch)", group: "abdomen", bodyweight: 0.3 },
  { id: "abdominal-infra", name: "Abdominal infra (elevação de pernas)", group: "abdomen", bodyweight: 0.3 },
  { id: "abdominal-polia", name: "Abdominal na polia", group: "abdomen" },
  { id: "abdominal-maquina", name: "Abdominal na máquina", group: "abdomen" },
];

// Exercícios que aparecem na lista de um grupo (o dele + os do alsoIn).
function getStrengthExercisesInGroup(groupId) {
  return STRENGTH_EXERCISES.filter((exercise) => exercise.group === groupId || (exercise.alsoIn || []).includes(groupId));
}

/* ---------------------------------------------------------------------
 * DIVISÃO DO ESFORÇO ENTRE OS MÚSCULOS (mapa de calor, desde v1.45)
 * Nenhum exercício trabalha um músculo só: cada um reparte o esforço entre
 * os grupos do STRENGTH_GROUPS (fatias somam 1). O grupo do catálogo continua
 * sendo o "principal" (filtros e chips); isto aqui só pesa o mapa de calor.
 * Exercício fora da lista = 100% no grupo dele. Exercício novo no catálogo =
 * linha nova aqui (chave = id do exercício).
 * ------------------------------------------------------------------- */
const MUSCLE_SPLITS = {
  // Peito: empurrar leva tríceps e ombro junto
  "supino-reto-barra": { peito: 0.6, triceps: 0.25, ombros: 0.15 },
  "supino-reto-halter": { peito: 0.65, triceps: 0.2, ombros: 0.15 },
  "supino-inclinado-barra": { peito: 0.5, ombros: 0.3, triceps: 0.2 },
  "supino-inclinado-halter": { peito: 0.55, ombros: 0.3, triceps: 0.15 },
  "supino-declinado": { peito: 0.65, triceps: 0.25, ombros: 0.1 },
  "supino-maquina": { peito: 0.6, triceps: 0.25, ombros: 0.15 },
  "crucifixo-halter": { peito: 0.8, ombros: 0.15, biceps: 0.05 },
  "crossover": { peito: 0.8, ombros: 0.15, biceps: 0.05 },
  "peck-deck": { peito: 0.85, ombros: 0.15 },
  // Flexão: costas (escápula/serrátil) e abdômen (prancha) seguram o corpo
  "flexao": { peito: 0.55, triceps: 0.15, ombros: 0.1, costas: 0.1, abdomen: 0.1 },
  // Costas: puxar leva bíceps e antebraço (pegada)
  "puxada-frente": { costas: 0.65, biceps: 0.2, antebraco: 0.1, ombros: 0.05 },
  "puxada-triangulo": { costas: 0.6, biceps: 0.25, antebraco: 0.1, ombros: 0.05 },
  "barra-fixa": { costas: 0.55, biceps: 0.2, antebraco: 0.1, abdomen: 0.1, ombros: 0.05 },
  "remada-curvada": { costas: 0.55, biceps: 0.15, ombros: 0.1, posterior: 0.1, antebraco: 0.05, abdomen: 0.05 },
  "remada-baixa": { costas: 0.65, biceps: 0.2, ombros: 0.1, antebraco: 0.05 },
  "remada-baixa-unilateral": { costas: 0.65, biceps: 0.2, ombros: 0.1, antebraco: 0.05 },
  "remada-unilateral": { costas: 0.65, biceps: 0.2, ombros: 0.1, antebraco: 0.05 },
  "remada-maquina": { costas: 0.65, biceps: 0.2, ombros: 0.1, antebraco: 0.05 },
  "pulldown": { costas: 0.75, triceps: 0.1, ombros: 0.1, abdomen: 0.05 },
  "terra": { costas: 0.3, posterior: 0.25, gluteos: 0.25, quadriceps: 0.1, antebraco: 0.1 },
  // Ombros
  "desenvolvimento-halter": { ombros: 0.65, triceps: 0.25, peito: 0.1 },
  "desenvolvimento-barra": { ombros: 0.6, triceps: 0.25, abdomen: 0.1, peito: 0.05 },
  "desenvolvimento-maquina": { ombros: 0.65, triceps: 0.25, peito: 0.1 },
  "elevacao-lateral": { ombros: 0.9, costas: 0.1 },
  "elevacao-frontal": { ombros: 0.85, peito: 0.15 },
  "crucifixo-inverso": { ombros: 0.6, costas: 0.4 },
  "encolhimento": { costas: 0.5, ombros: 0.4, antebraco: 0.1 }, // trapézio fica nas costas do boneco
  "face-pull": { ombros: 0.6, costas: 0.3, biceps: 0.1 },
  // Bíceps: antebraço segura junto (martelo pega mais)
  "rosca-direta": { biceps: 0.8, antebraco: 0.2 },
  "rosca-alternada": { biceps: 0.8, antebraco: 0.2 },
  "rosca-martelo": { biceps: 0.6, antebraco: 0.4 },
  "rosca-scott": { biceps: 0.85, antebraco: 0.15 },
  "rosca-concentrada": { biceps: 0.9, antebraco: 0.1 },
  "rosca-polia": { biceps: 0.8, antebraco: 0.2 },
  // Tríceps
  "triceps-pulley-corda": { triceps: 0.95, antebraco: 0.05 },
  "triceps-pulley-barra": { triceps: 0.95, antebraco: 0.05 },
  "triceps-testa": { triceps: 0.95, antebraco: 0.05 },
  "triceps-frances": { triceps: 0.9, ombros: 0.1 },
  "triceps-coice": { triceps: 0.9, ombros: 0.1 },
  "mergulho": { triceps: 0.5, peito: 0.3, ombros: 0.2 },
  "supino-fechado": { triceps: 0.55, peito: 0.35, ombros: 0.1 },
  // Antebraço
  "rosca-punho": { antebraco: 1 },
  "rosca-punho-inversa": { antebraco: 1 },
  "rosca-inversa": { antebraco: 0.6, biceps: 0.4 },
  "rosca-zottman": { antebraco: 0.5, biceps: 0.5 },
  "rolo-punho": { antebraco: 0.9, ombros: 0.1 },
  // Quadríceps: agachar leva glúteo, posterior e o core segurando
  "agachamento-livre": { quadriceps: 0.45, gluteos: 0.25, posterior: 0.1, costas: 0.1, abdomen: 0.05, panturrilha: 0.05 },
  "agachamento-corpo": { quadriceps: 0.5, gluteos: 0.25, posterior: 0.1, panturrilha: 0.05, abdomen: 0.05, costas: 0.05 },
  "agachamento-smith": { quadriceps: 0.55, gluteos: 0.25, posterior: 0.1, panturrilha: 0.05, abdomen: 0.05 },
  "agachamento-hack": { quadriceps: 0.65, gluteos: 0.2, posterior: 0.1, panturrilha: 0.05 },
  "agachamento-bulgaro": { quadriceps: 0.45, gluteos: 0.35, posterior: 0.1, panturrilha: 0.05, abdomen: 0.05 },
  "leg-press": { quadriceps: 0.6, gluteos: 0.25, posterior: 0.1, panturrilha: 0.05 },
  "leg-press-90": { quadriceps: 0.6, gluteos: 0.25, posterior: 0.1, panturrilha: 0.05 },
  "leg-press-180": { quadriceps: 0.6, gluteos: 0.25, posterior: 0.1, panturrilha: 0.05 },
  "cadeira-extensora": { quadriceps: 1 },
  "afundo": { quadriceps: 0.45, gluteos: 0.3, posterior: 0.15, panturrilha: 0.05, abdomen: 0.05 },
  // Posterior de coxa
  "mesa-flexora": { posterior: 0.9, panturrilha: 0.1 },
  "cadeira-flexora": { posterior: 0.9, panturrilha: 0.1 },
  "stiff": { posterior: 0.55, gluteos: 0.25, costas: 0.15, antebraco: 0.05 },
  // Glúteos
  "elevacao-pelvica": { gluteos: 0.65, posterior: 0.2, quadriceps: 0.1, abdomen: 0.05 },
  "cadeira-abdutora": { gluteos: 1 },
  // Adutor fica na parte interna da coxa: o boneco não tem peça própria, então
  // vai pra coxa (frente e trás) e um pouco pro glúteo.
  "cadeira-adutora": { quadriceps: 0.55, posterior: 0.25, gluteos: 0.2 },
  "gluteo-polia": { gluteos: 0.8, posterior: 0.2 },
  "gluteo-maquina": { gluteos: 0.8, posterior: 0.2 },
  // Panturrilha
  "panturrilha-pe": { panturrilha: 1 },
  "panturrilha-sentado": { panturrilha: 1 },
  "panturrilha-leg": { panturrilha: 1 },
  // Abdômen: subir o tronco/pernas puxa o flexor do quadril (frente da coxa)
  "abdominal-crunch": { abdomen: 0.9, quadriceps: 0.1 },
  "abdominal-infra": { abdomen: 0.8, quadriceps: 0.2 },
  "abdominal-polia": { abdomen: 1 },
  "abdominal-maquina": { abdomen: 1 },
};

/* Régua de força: carga "normal" de cada exercício pra um cara comum de
 * 30 anos, ~80 kg, que treina faz um tempo (peso que ele faz 10 reps bem
 * feitas). Mesma unidade do calcStrengthLift: halteres = soma dos dois
 * (com "por halter" ligado); unilateral = carga de um lado; peso do corpo
 * já entra na conta (flexão ~48 kg, barra ~72 kg).
 * Intensidade da série = carga ÷ régua (presa entre 0,25 e 2): perna com
 * 200 kg no leg press e bíceps com 25 kg na rosca valem o MESMO esforço,
 * porque os dois estão na carga normal de cada um. Isso substitui o
 * "perna vale metade" (que errava pra perna leve e pra braço pesado).
 * Exercício novo no catálogo = régua nova aqui. */
const MUSCLE_REF_KG = {
  // Peito
  "supino-reto-barra": 60, "supino-reto-halter": 44, "supino-inclinado-barra": 50,
  "supino-inclinado-halter": 36, "supino-declinado": 60, "supino-maquina": 55,
  "crucifixo-halter": 24, "crossover": 30, "peck-deck": 45, "flexao": 48,
  // Costas
  "puxada-frente": 55, "puxada-triangulo": 55, "barra-fixa": 72, "remada-curvada": 50,
  "remada-baixa": 55, "remada-baixa-unilateral": 27, "remada-unilateral": 26,
  "remada-maquina": 55, "pulldown": 30, "terra": 90,
  // Ombros
  "desenvolvimento-halter": 28, "desenvolvimento-barra": 40, "desenvolvimento-maquina": 40,
  "elevacao-lateral": 14, "elevacao-frontal": 16, "crucifixo-inverso": 14,
  "encolhimento": 60, "face-pull": 25,
  // Bíceps
  "rosca-direta": 25, "rosca-alternada": 24, "rosca-martelo": 24, "rosca-scott": 22,
  "rosca-concentrada": 12, "rosca-polia": 25,
  // Tríceps
  "triceps-pulley-corda": 25, "triceps-pulley-barra": 30, "triceps-testa": 25,
  "triceps-frances": 20, "triceps-coice": 10, "mergulho": 68, "supino-fechado": 45,
  // Antebraço
  "rosca-punho": 20, "rosca-punho-inversa": 12, "rosca-inversa": 20, "rosca-zottman": 20, "rolo-punho": 8,
  // Quadríceps (agachamento sem peso é leve pra perna: régua acima do peso do corpo)
  "agachamento-livre": 60, "agachamento-corpo": 110, "agachamento-smith": 60, "agachamento-hack": 80,
  "agachamento-bulgaro": 20, "leg-press": 150,
  "leg-press-90": 100, // no 90° o peso sobe inteiro (no 45° só ~70% dele)
  "leg-press-180": 100, // horizontal de placas/cabo: o peso da pilha vai inteiro
  "cadeira-extensora": 45, "afundo": 20,
  // Posterior de coxa
  "mesa-flexora": 35, "cadeira-flexora": 35, "stiff": 50,
  // Glúteos
  "elevacao-pelvica": 70, "cadeira-abdutora": 50, "cadeira-adutora": 50, "gluteo-polia": 15, "gluteo-maquina": 30,
  // Panturrilha
  "panturrilha-pe": 60, "panturrilha-sentado": 40, "panturrilha-leg": 100,
  // Abdômen (abdominal é leve: 120 do Saitama ≈ 72 reps "normais")
  "abdominal-crunch": 40, "abdominal-infra": 40, "abdominal-polia": 35, "abdominal-maquina": 35,
};
const MUSCLE_INTENSITY_MIN = 0.25;
const MUSCLE_INTENSITY_MAX = 2;
// Série sem carga anotada (exercício que não é de peso do corpo): meio esforço.
const MUSCLE_NO_LOAD_INTENSITY = 0.5;
// Cardio e personalizado sem músculo: cada "rep equivalente" vale isto.
const MUSCLE_CARDIO_INTENSITY = 0.4;

// [[grupo, fatia], ...] do exercício; sem divisão = tudo no grupo dele.
function calcMuscleShares(exerciseId, fallbackGroup) {
  const split = MUSCLE_SPLITS[exerciseId];
  if (split) return Object.entries(split);
  return fallbackGroup ? [[fallbackGroup, 1]] : [];
}

// Intensidade de 1 rep com kgPerRep no exercício (1 = carga normal).
function calcMuscleIntensity(exerciseId, kgPerRep) {
  const ref = MUSCLE_REF_KG[exerciseId];
  if (!(kgPerRep > 0)) return MUSCLE_NO_LOAD_INTENSITY;
  if (!ref) return 1;
  return Math.min(MUSCLE_INTENSITY_MAX, Math.max(MUSCLE_INTENSITY_MIN, kgPerRep / ref));
}

// Esforço de um exercício do treino de força, série por série (mesma conta
// de carga do calcStrengthLift): { reps, kg, pts }. pts = reps × intensidade
// ("reps na carga normal"); quem divide entre os músculos é o mapa de calor.
function calcExerciseEffort(exercise, workoutDate, healthData) {
  const fraction = STRENGTH_EXERCISES.find((item) => item.id === exercise.exerciseId)?.bodyweight || 0;
  const bodyPart = fraction ? calcBodyWeightOn(healthData, workoutDate) * fraction : 0;
  const load = calcExerciseLoad(healthData, exercise.exerciseId);
  const loadFactor = load.perHand && !load.unilateral ? 2 : 1;
  const repsFactor = load.unilateral ? 2 : 1;
  const total = { reps: 0, kg: 0, pts: 0 };
  (exercise.sets || []).forEach((set) => {
    const reps = (Number(set.reps) || 0) * repsFactor;
    if (!(reps > 0)) return;
    const kg = (Number(set.kg) || 0) * loadFactor + bodyPart;
    total.reps += reps;
    total.kg += reps * kg;
    total.pts += reps * calcMuscleIntensity(exercise.exerciseId, kg);
  });
  return total;
}

const WORKOUT_DISTANCE_DESTINATIONS = [
  { id: "km-rio", icon: "🏖️", size: 360, label: "São Paulo → Rio de Janeiro", done: "foi de São Paulo ao Rio de Janeiro", note: "Com direito a biscoito Globo e farofa na areia." },
  { id: "km-buenos-aires", icon: "🧉", size: 1680, label: "São Paulo → Buenos Aires", done: "foi de São Paulo a Buenos Aires", note: "Alfajor, empanada e nenhuma conversa sobre o placar." },
  { id: "km-manaus", icon: "🌴", size: 2690, label: "São Paulo → Manaus", done: "foi de São Paulo a Manaus", note: "Repelente não é opcional." },
  { id: "km-nova-york", icon: "🗽", size: 7690, label: "São Paulo → Nova York", done: "foi de São Paulo a Nova York", note: "Pizza de rua e crise de identidade." },
  { id: "km-lisboa", icon: "🥐", size: 7940, label: "São Paulo → Lisboa", done: "foi de São Paulo a Lisboa", note: "Pastel de nata na chegada. Pode pedir o segundo." },
  { id: "km-madri", icon: "💃", size: 8390, label: "São Paulo → Madri", done: "foi de São Paulo a Madri", note: "Jantar só começa às 22h, vai se acostumando." },
  { id: "km-dubai", icon: "🏜️", size: 12220, label: "São Paulo → Dubai", done: "foi de São Paulo a Dubai", note: "O calor de lá faz o treino parecer sauna." },
  { id: "km-pequim", icon: "🥢", size: 17750, label: "São Paulo → Pequim", done: "foi de São Paulo a Pequim", note: "Com pato laqueado de recompensa." },
  { id: "km-toquio", icon: "🍣", size: 18550, label: "São Paulo → Tóquio", done: "foi de São Paulo a Tóquio", note: "Lá o temaki é de verdade, sem mini." },
  { id: "km-mundo", icon: "🌍", size: 40075, label: "Uma volta ao mundo", done: "deu a volta ao mundo", note: "Magalhães ficaria com inveja." },
  // v1.91: só pra zueira (com o dia a dia do relógio contando, um dia chega)
  { id: "km-lua", icon: "🌕", size: 384400, label: "Até a Lua", done: "foi andando até a Lua", note: "A NASA quer saber qual é o teu tênis." },
];

/* v1.91: km do dia a dia do relógio (🩻 Raio-X) pras conquistas de distância.
 * Só conquista, NUNCA XP de treino (andar até a padaria não é treino).
 * Por dia: o que o relógio mediu MENOS os km de caminhada/corrida que já
 * viraram treino nesse dia (esses já contam pelo treino), nunca negativo.
 * Bike e elíptico não são passo: seguem contando só pelo treino.
 * Devolve [{ date, km }] em ordem de data. */
function calcWatchExtraKm(healthData, today) {
  const days = healthData && healthData.watch && healthData.watch.days;
  if (!days || typeof days !== "object") return [];
  const walked = {};
  (Array.isArray(healthData.workouts) ? healthData.workouts : []).forEach((workout) => {
    if (!workout || (workout.type !== "walking" && workout.type !== "saitama")) return;
    walked[workout.date] = (walked[workout.date] || 0) + (Number(workout.distanceKm) || 0);
  });
  return Object.keys(days)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && (!today || date <= today))
    .sort()
    .map((date) => ({ date, km: Math.max(0, (Number(days[date] && days[date].distanceM) || 0) / 1000 - (walked[date] || 0)) }))
    .filter((item) => item.km > 0);
}

/* v1.92: recordes do dia a dia do relógio (pedido do Rafa: quem não faz
 * academia também bate recorde). Recorde = passou o melhor dia de passos (ou
 * de distância) dos ÚLTIMOS 365 DIAS (escolha do Rafa): com anos de histórico,
 * o "melhor da vida" travava num dia de 66 mil passos. Vale 1 por dia
 * (passo e km andam juntos) e só se a janela tiver metade dos dias com dado.
 * Devolve [{ date, label }] em ordem de data. */
const WATCH_RECORD_WINDOW = 365;
function calcWatchDayRecords(healthData, today) {
  const days = healthData && healthData.watch && healthData.watch.days;
  if (!days || typeof days !== "object") return [];
  const dates = Object.keys(days)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && (!today || date <= today))
    .sort();
  const dayNum = (iso) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
  const nums = dates.map(dayNum);
  const allSteps = dates.map((date) => Number((days[date] || {}).steps) || 0);
  const allMeters = dates.map((date) => Number((days[date] || {}).distanceM) || 0);
  // v3.48: o maior dos últimos 365 dias numa passada só. A fila guarda os candidatos do maior
  // pro menor (antes relia o ano inteiro a cada dia de histórico).
  const top = (values) => {
    const queue = [];
    return {
      add(i) { while (queue.length && values[queue[queue.length - 1]] <= values[i]) queue.pop(); queue.push(i); },
      best(from) { while (queue.length && queue[0] < from) queue.shift(); return queue.length ? Math.max(0, values[queue[0]]) : 0; },
    };
  };
  const topSteps = top(allSteps);
  const topMeters = top(allMeters);
  const out = [];
  let start = 0;
  let filled = 0;
  dates.forEach((date, i) => {
    if (i) {
      topSteps.add(i - 1);
      topMeters.add(i - 1);
      if (allSteps[i - 1] > 0) filled++;
    }
    while (start < i && nums[start] < nums[i] - WATCH_RECORD_WINDOW) {
      if (allSteps[start] > 0) filled--;
      start++;
    }
    if (filled < WATCH_RECORD_WINDOW / 2) return;
    const bestSteps = topSteps.best(start);
    const bestM = topMeters.best(start);
    const steps = allSteps[i];
    const meters = allMeters[i];
    if (steps > 0 && bestSteps > 0 && steps > bestSteps) {
      out.push({ date, label: `Melhor dia de passos em 1 ano: ${Math.round(steps).toLocaleString("pt-BR")}` });
    } else if (meters > 0 && bestM > 0 && meters > bestM) {
      out.push({ date, label: `Maior distância em 1 ano: ${(meters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km` });
    }
  });
  return out;
}

/* v2.04: 🏅 Nota do Dia do Cloba (0 a 100) e 🎯 meta adaptativa das calorias ativas.
 * Moram aqui porque o Raio-X (TobaHealth-Relogio.html) e o perfil do jogador (troféus nd-*,
 * toba-player.js) TÊM que dar o mesmo número. Só leem healthData.watch.days / workouts / goals.
 * Metas: as mesmas do Raio-X (watch.goals; padrão 8.000 passos e 7h30 de sono = WATCH_DEFAULT_GOALS). */
const WATCH_NOTA_DEFAULT_GOALS = { steps: 8000, sleepMin: 450 };
const WATCH_NOTA_WEIGHTS = { sleep: 30, steps: 25, active: 20, stress: 15, move: 10 };
const WATCH_NOTA_GOOD = 70; // dia "nota 70+" = conta pra sequência
const WATCH_KCAL_GOAL_DEFAULT = 300;

function watchMetricDayNum(iso) {
  return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
}

function watchMetricAddDays(iso, n) { return tobaAddDays(iso, n); } // v2.21: conta única no toba-common

/* 🎯 Meta adaptativa das ativas: a mediana dos 28 dias ANTES do dia (precisa de 7 com dado)
 * + 10%, arredondada de 10 em 10 (entre 150 e 1.500). Sem histórico = 300 kcal.
 * Sobe sozinha quando tu anda mais e desce (devagar) quando a vida aperta: sempre um passo à frente. */
function calcWatchKcalGoal(days, date, ready) {
  const vals = [];
  const num = ready ? watchMetricDayNum(date) : 0;
  for (let i = 1; i <= 28; i++) {
    const d = ready ? null : days && days[watchMetricAddDays(date, -i)];
    const v = ready ? ready.kcal.get(num - i) : d ? Number(d.activeKcal) : NaN;
    if (Number.isFinite(v) && v > 0) vals.push(v);
  }
  if (vals.length < 7) return { goal: WATCH_KCAL_GOAL_DEFAULT, base: null, n: vals.length };
  vals.sort((a, b) => a - b);
  const mid = vals.length >> 1;
  const base = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  const goal = Math.max(150, Math.min(1500, Math.round((base * 1.1) / 10) * 10));
  return { goal, base: Math.round(base), n: vals.length };
}

/* Nota do dia: 😴 sono 30 + 👟 passos 25 + 🔥 ativas 20 + 😤 stress 15 + 🏃 se mexer de propósito 10.
 * Cada parte vale 0 a 1; parte sem dado sai da conta (o resto vira 100%). Precisa dos passos
 * e de mais 1 parte. Devolve { score, parts: [{ k, f (0-1), w, v, goal? }] } ou null. */
// `ready` (v3.48, opcional) = watchScoreReady(healthData): o que toda nota consulta, lido uma vez só.
function calcWatchDayScore(healthData, date, ready) {
  const w = healthData && healthData.watch;
  const days = w && w.days && typeof w.days === "object" ? w.days : null;
  const d = days && days[date];
  if (!d || typeof d !== "object") return null;
  const g = (w && w.goals) || {};
  const goalSteps = Number(g.steps) > 0 ? Number(g.steps) : WATCH_NOTA_DEFAULT_GOALS.steps;
  const goalSleep = Number(g.sleepMin) > 0 ? Number(g.sleepMin) : WATCH_NOTA_DEFAULT_GOALS.sleepMin;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const parts = [];
  const steps = Number(d.steps);
  if (!(steps > 0)) return null;
  parts.push({ k: "steps", w: WATCH_NOTA_WEIGHTS.steps, f: clamp(steps / goalSteps), v: steps, goal: goalSteps });
  const sleepMin = watchSleepTotal(days, d, date);
  if (sleepMin > 0) parts.push({ k: "sleep", w: WATCH_NOTA_WEIGHTS.sleep, f: clamp((sleepMin / goalSleep - 0.5) / 0.5), v: sleepMin, goal: goalSleep });
  const active = Number(d.activeKcal);
  if (active > 0) {
    const kg = calcWatchKcalGoal(days, date, ready).goal;
    parts.push({ k: "active", w: WATCH_NOTA_WEIGHTS.active, f: clamp(active / kg), v: active, goal: kg });
  }
  const stress = Number(d.stress);
  if (d.stress !== undefined && d.stress !== null && Number.isFinite(stress)) {
    parts.push({ k: "stress", w: WATCH_NOTA_WEIGHTS.stress, f: clamp((70 - stress) / 45), v: stress });
  }
  // 🏃 se mexeu de propósito: treino do Toba no dia ou exercício do relógio de 15 min+.
  // Descanso depois de 2 dias seguidos de treino vale 60% (descanso também é treino).
  const moved = (iso) => {
    const dd = days[iso];
    const ex = dd && Array.isArray(dd.ex) ? dd.ex : [];
    if (ex.some((x) => x && Number(x.end) - Number(x.start) >= 15 * 60000)) return true;
    if (ready) return ready.trained.has(iso);
    return (Array.isArray(healthData.workouts) ? healthData.workouts : []).some((x) => x && x.date === iso);
  };
  const mv = moved(date) ? 1 : moved(watchMetricAddDays(date, -1)) && moved(watchMetricAddDays(date, -2)) ? 0.6 : 0;
  parts.push({ k: "move", w: WATCH_NOTA_WEIGHTS.move, f: mv, v: mv });
  if (parts.length < 3) return null;
  const tw = parts.reduce((a, p) => a + p.w, 0);
  const score = Math.round((100 * parts.reduce((a, p) => a + p.w * p.f, 0)) / tw);
  return { score, parts };
}

// Dias com treino e calorias ativas por número do dia, pra dar a nota de muitos dias de uma vez.
function watchScoreReady(healthData) {
  const days = healthData.watch.days;
  const trained = new Set();
  (Array.isArray(healthData.workouts) ? healthData.workouts : []).forEach((x) => { if (x) trained.add(x.date); });
  const kcal = new Map();
  Object.keys(days).forEach((date) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && days[date]) kcal.set(watchMetricDayNum(date), Number(days[date].activeKcal));
  });
  return { trained, kcal };
}

/* Todas as notas até `today` (inclusive), em ordem de data: [{ date, score }]. */
function calcWatchDayScores(healthData, today) {
  const days = healthData && healthData.watch && healthData.watch.days;
  if (!days || typeof days !== "object") return [];
  const ready = watchScoreReady(healthData);
  return Object.keys(days)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && (!today || date <= today))
    .sort()
    .map((date) => {
      const r = calcWatchDayScore(healthData, date, ready);
      return r ? { date, score: r.score } : null;
    })
    .filter(Boolean);
}

/* Troféus da nota (só dias FECHADOS, antes de `today`): melhor nota, dias 70+ e a maior
 * sequência de dias SEGUIDOS (calendário) com 70+. Devolve [{ date, best, good, seq }] na
 * ordem das datas, com os números acumulados até aquele dia (pro computePlayer). */
function calcWatchNotaTimeline(healthData, today) {
  const list = calcWatchDayScores(healthData, today).filter((x) => !today || x.date < today);
  const out = [];
  let best = 0, good = 0, seq = 0, seqBest = 0, prev = null;
  list.forEach((x) => {
    best = Math.max(best, x.score);
    if (x.score >= WATCH_NOTA_GOOD) {
      good++;
      seq = prev && watchMetricDayNum(x.date) - watchMetricDayNum(prev) === 1 ? seq + 1 : 1;
      prev = x.date;
    } else {
      seq = 0;
      prev = null;
    }
    seqBest = Math.max(seqBest, seq);
    out.push({ date: x.date, best, good, seq: seqBest });
  });
  return out;
}

/* 🌬️ Respirações guiadas de 1 min (watch.breaths = [{ at: ms, s: segundos }]) feitas inteiras
 * (50 s+), em ordem: [{ date, n }] com o total acumulado. */
function calcWatchBreaths(healthData, today) {
  const list = healthData && healthData.watch && Array.isArray(healthData.watch.breaths) ? healthData.watch.breaths : [];
  const iso = (ms) => {
    const d = new Date(Number(ms));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  let n = 0;
  return list
    .filter((b) => b && Number(b.s) >= 50 && Number.isFinite(Number(b.at)))
    .map((b) => iso(b.at))
    .filter((date) => !today || date <= today)
    .sort()
    .map((date) => ({ date, n: ++n }));
}

const WORKOUT_LIFT_EQUIVALENTS = [
  { id: "lift-gato", icon: "🐈", one: "gato", name: "gatos", size: 4, note: "Levantado sem ele aprovar." },
  { id: "lift-caramelo", icon: "🐕", one: "cachorro caramelo", name: "cachorros caramelo", size: 12, note: "O patrimônio nacional, no supino." },
  { id: "lift-pessoa", icon: "🧍", one: "pessoa adulta", name: "pessoas adultas", size: 75, note: "Sem reclamar de ninguém." },
  { id: "lift-moto", icon: "🏍️", one: "moto CG", name: "motos CG", size: 115, note: "Entrega por aplicativo, só que no ar." },
  { id: "lift-leao", icon: "🦁", one: "leão", name: "leões", size: 190, note: "E ele nem rugiu." },
  { id: "lift-piano", icon: "🎹", one: "piano de cauda", name: "pianos de cauda", size: 500, note: "Música para os ouvidos, dor para a coluna." },
  { id: "lift-fusca", icon: "🚗", one: "Fusca", name: "Fuscas", size: 830, note: "Sem a mudança de casa dentro." },
  { id: "lift-hipopotamo", icon: "🦛", one: "hipopótamo", name: "hipopótamos", size: 1500, note: "Parece fofo, pesa uma tonelada e meia." },
  { id: "lift-elefante", icon: "🐘", one: "elefante", name: "elefantes", size: 5500, note: "A tromba não ajuda." },
  { id: "lift-onibus", icon: "🚌", one: "ônibus urbano", name: "ônibus urbanos", size: 12000, note: "Vazio, mas a lotação já saiu na foto." },
  // v1.47: marcos novos com o peso real de cada coisa (fonte no PATCH-NOTES)
  { id: "lift-tanque", icon: "🪖", one: "tanque Leopard 2", name: "tanques Leopard 2", size: 62300, note: "62 t de blindado. A esteira da academia nunca mais vai te assustar." },
  { id: "lift-rodotrem", icon: "🚛", one: "rodotrem carregado", name: "rodotrens carregados", size: 74000, note: "O bitrenzão de 9 eixos da BR, com 74 t de soja. Sem parar no posto pro pastel." },
  { id: "lift-baleia", icon: "🐋", one: "baleia-azul", name: "baleias-azuis", size: 110000, note: "O maior bicho que já existiu (~110 t). E você nem molhou o cabelo." },
  { id: "lift-boeing", icon: "✈️", one: "Boeing 747 (vazio)", name: "Boeings 747 (vazios)", size: 180000, note: "Decolagem por sua conta e risco." },
  { id: "lift-liberdade", icon: "🗽", one: "Estátua da Liberdade", name: "Estátuas da Liberdade", size: 204000, note: "Tocha inclusa." },
  { id: "lift-a380", icon: "🛬", one: "Airbus A380 (vazio)", name: "Airbus A380 (vazios)", size: 277000, note: "O avião de dois andares. A escada fica por sua conta." },
  { id: "lift-747-lotado", icon: "🛫", one: "Boeing 747 lotado", name: "Boeings 747 lotados", size: 397000, note: "Agora com passageiro, mala e o carrinho do lanche. Peso máximo de decolagem." },
  { id: "lift-falcon9", icon: "🚀", one: "foguete Falcon 9", name: "foguetes Falcon 9", size: 549000, note: "Na plataforma, de tanque cheio. Não acende o isqueiro." },
  { id: "lift-cristo", icon: "🙌", one: "Cristo Redentor", name: "Cristos Redentores", size: 635000, note: "De braços abertos, mas agora quem abraça é você." },
  { id: "lift-trem-bala", icon: "🚄", one: "trem-bala japonês", name: "trens-bala japoneses", size: 715000, note: "16 vagões de Shinkansen. Pontual até no supino." },
  { id: "lift-belaz", icon: "⛏️", one: "BelAZ 75710 carregado", name: "BelAZ 75710 carregados", size: 810000, note: "O maior caminhão do mundo, com 450 t de pedra na caçamba. Quebra-molas nem sente." },
  { id: "lift-longa-marcha", icon: "🐉", one: "foguete Longa Marcha 5", name: "foguetes Longa Marcha 5", size: 870000, note: "O foguetão da China. Até o dragão ficou com dor na lombar." },
  { id: "lift-baalbek", icon: "🗿", one: "Pedra da Grávida de Baalbek", name: "Pedras da Grávida de Baalbek", size: 1000000, note: "Monólito romano de ~1.000 t no Líbano. Os romanos largaram na pedreira. Você não." },
  { id: "lift-eiffel", icon: "🗼", one: "Torre Eiffel", name: "Torres Eiffel", size: 10100000, note: "Paris que me perdoe, mas a torre veio junto." },
  { id: "lift-titanic", icon: "🚢", one: "Titanic", name: "Titanics", size: 52000000, note: "Sem iceberg, sem drama e sem Celine Dion." },
];

/* ---------------------------------------------------------------------
 * PESO LEVANTADO (só cálculo; nada é gravado, vale para treinos antigos)
 * - Musculação: carga × repetições das séries com carga; tipo de carga de
 *   exerciseSettings (por halter dobra a carga, unilateral dobra as reps).
 * - Peso do corpo: flexão/agachamento/abdominal (Saitama) e exercícios do
 *   catálogo com bodyweight somam reps × peso do corpo × fração. Peso do
 *   corpo = pesagem mais recente até a data do treino (padrão 75 kg).
 * ------------------------------------------------------------------- */
const BODYWEIGHT_DEFAULT_KG = 75;
// Campos soltos do treino Saitama -> exercício do catálogo (grupo muscular
// do mapa de calor) e parte do corpo levantada.
const BODYWEIGHT_FIELDS = {
  pushups: { exerciseId: "flexao", group: "peito", fraction: 0.64 }, // ~64% do corpo
  squats: { exerciseId: "agachamento-corpo", group: "quadriceps", fraction: 0.7 }, // ~70%
  situps: { exerciseId: "abdominal-crunch", group: "abdomen", fraction: 0.3 }, // ~30% (tronco)
};

function calcBodyWeightOn(healthData, dateStr) {
  const day = String(dateStr || "");
  // v3.48: uma passada só, sem ordenar a lista toda a cada treino. Empate na data: vale a última da lista.
  let first = null;
  let last = null;
  let firstDate = "";
  let lastDate = "";
  const until = day ? `${day.slice(0, 10)}~` : ""; // "~" vem depois do "T07:30": pega a pesagem de qualquer hora do dia
  for (const w of healthData?.weighIns || []) {
    if (!w || !(Number(w.weight) > 0)) continue;
    const date = String(w.date);
    if (!first || date < firstDate) { first = w; firstDate = date; }
    if (date <= until && (!last || date >= lastDate)) { last = w; lastDate = date; }
  }
  // Treino antes da 1ª pesagem usa a 1ª pesagem
  return first ? Number((last || first).weight) : BODYWEIGHT_DEFAULT_KG;
}

function calcExerciseLoad(healthData, exerciseId) {
  const saved = healthData?.exerciseSettings?.[exerciseId] || {};
  return { perHand: saved.load === "perHand", unilateral: saved.unilateral === true };
}

// Treino de força: { kg, reps, sets }. Por halter: a carga anotada é de uma
// mão, então dobra. Unilateral: as reps são por lado, então dobram (halter +
// unilateral = um halter por vez: só as reps).
function calcStrengthLift(workout, healthData) {
  const totals = { kg: 0, reps: 0, sets: 0 };
  let bodyKg = null;
  (workout.exercises || []).forEach((exercise) => {
    const fraction = STRENGTH_EXERCISES.find((item) => item.id === exercise.exerciseId)?.bodyweight || 0;
    if (fraction && bodyKg === null) bodyKg = calcBodyWeightOn(healthData, workout.date);
    const bodyPart = fraction ? bodyKg * fraction : 0;
    const load = calcExerciseLoad(healthData, exercise.exerciseId);
    const loadFactor = load.perHand && !load.unilateral ? 2 : 1;
    const repsFactor = load.unilateral ? 2 : 1;
    (exercise.sets || []).forEach((set) => {
      const reps = (Number(set.reps) || 0) * repsFactor;
      const kg = (Number(set.kg) || 0) * loadFactor + bodyPart;
      if (reps > 0) totals.sets += 1;
      if (reps > 0 && kg > 0) {
        totals.kg += reps * kg;
        totals.reps += reps;
      }
    });
  });
  return totals;
}

// Qualquer treino: { kg, reps } (força, personalizado antigo e peso do corpo).
function calcWorkoutLift(workout, healthData) {
  const body = { kg: 0, reps: 0 };
  const counts = Object.keys(BODYWEIGHT_FIELDS)
    .map((field) => [field, Number(workout[field]) || 0])
    .filter(([, count]) => count > 0);
  if (counts.length) {
    const bodyKg = calcBodyWeightOn(healthData, workout.date);
    counts.forEach(([field, count]) => {
      body.kg += count * bodyKg * BODYWEIGHT_FIELDS[field].fraction;
      body.reps += count;
    });
  }
  // v2.06: 🟣 treino com elástico conta reps × kg do elástico (pedido do Rafa)
  if (workout.type === "home" && typeof calcElasticLift === "function") {
    const band = calcElasticLift(workout, healthData);
    body.kg += band.kg;
    body.reps += band.reps;
  }
  if (Array.isArray(workout.exercises)) {
    const strength = calcStrengthLift(workout, healthData);
    return { kg: strength.kg + body.kg, reps: strength.reps + body.reps };
  }
  const weight = Number(workout.weightKg) || 0;
  if (weight <= 0) return body;
  const sets = Math.max(Number(workout.sets) || 1, 1);
  const reps = Math.max(Number(workout.reps) || 1, 1);
  return { kg: weight * sets * reps + body.kg, reps: sets * reps + body.reps };
}

function calcHealthSummary(healthData, referenceDate = new Date()) {
  const data = healthData && typeof healthData === "object" ? healthData : {};
  const today = toIsoDate(referenceDate);
  const monthKey = today.slice(0, 7);
  const isIso = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
  const num = (value) => Number(value) || 0;

  /* ---------- Pesagens ---------- */
  // Mais recente primeiro (mesma ordem da tela de Pesagem). Data igual: o
  // id maior (Date.now()) é o registro mais novo.
  // A Pesagem grava "AAAA-MM-DDTHH:MM" (data e hora): as contas usam o dia
  // (v1.51; antes só pesagem com "AAAA-MM-DD" puro entrava no card).
  const weighIns = (Array.isArray(data.weighIns) ? data.weighIns : [])
    .filter((w) => w && isIso(String(w.date || "").slice(0, 10)) && num(w.weight) > 0)
    .map((w) => ({ ...w, date: String(w.date).slice(0, 10), at: String(w.date) }))
    .filter((w) => w.date <= today)
    .sort((a, b) => b.at.localeCompare(a.at) || num(b.id) - num(a.id));
  const latest = weighIns[0] || null;
  const previous = weighIns[1] || null;
  // Base do mês: última pesagem antes do mês; sem ela, a primeira do mês.
  const beforeMonth = weighIns.find((w) => w.date < `${monthKey}-01`);
  const inMonth = weighIns.filter((w) => w.date.startsWith(monthKey));
  const monthBase = beforeMonth || inMonth[inMonth.length - 1] || null;
  const daysSince = (iso) =>
    Math.round((new Date(`${today}T12:00:00`) - new Date(`${iso}T12:00:00`)) / 86400000);

  /* ---------- Treinos ---------- */
  const workouts = (Array.isArray(data.workouts) ? data.workouts : []).filter(
    (w) => w && isIso(w.date) && w.date <= today,
  );
  const monthWorkouts = workouts.filter((w) => w.date.startsWith(monthKey));
  const saitama = monthWorkouts.filter((w) => w.type === "saitama");
  const sum = (field, items = monthWorkouts) => items.reduce((total, w) => total + num(w[field]), 0);

  const monday = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekStart = toIsoDate(monday);
  const lastWorkout = workouts.reduce((best, w) => (!best || w.date > best.date ? w : best), null);

  return {
    weight: latest ? num(latest.weight) : null,
    weightDate: latest ? latest.date : "",
    weightDaysAgo: latest ? daysSince(latest.date) : null,
    weightDiff: latest && previous ? num(latest.weight) - num(previous.weight) : null,
    weightMonthDiff: latest && monthBase && monthBase !== latest ? num(latest.weight) - num(monthBase.weight) : null,
    weighInsMonth: inMonth.length,
    fat: latest && latest.fat !== null && latest.fat !== undefined && latest.fat !== "" ? num(latest.fat) : null,
    monthCount: monthWorkouts.length,
    monthActiveDays: new Set(monthWorkouts.map((w) => w.date)).size,
    elapsedDays: referenceDate.getDate(),
    monthMinutes: sum("durationMinutes"),
    monthCalories: sum("calories"),
    monthKm: sum("distanceKm"),
    monthSaitamaReps: sum("pushups", saitama) + sum("situps", saitama) + sum("squats", saitama),
    weekCount: workouts.filter((w) => w.date >= weekStart).length,
    todayWorkouts: workouts.filter((w) => w.date === today),
    lastWorkoutDaysAgo: lastWorkout ? daysSince(lastWorkout.date) : null,
  };
}

/* =====================================================================
 * 🧘 ALONGAMENTO (v1.84): catálogo e planos de 10 e 20 min.
 * Mora aqui (e não em sessao-alongamento.js) porque o mapa de calor
 * (hall-shared.js) do portal, do Perfil e do Toba-Amigos também precisa
 * saber que músculo cada alongamento estica.
 * - Os `id` de STRETCH_EXERCISES e STRETCH_PLANS ficam gravados no treino
 *   (workout.stretch.plan / workout.stretch.held): nunca renomeie nem apague.
 *   Pode mudar nome, texto e tempo à vontade.
 * - groups: fatia de cada grupo do STRENGTH_GROUPS (somam 1). O "relax"
 *   não tem grupo (não pinta o boneco).
 * - sides: true = faz um lado e depois o outro (o tempo vale por lado).
 * ===================================================================== */
const STRETCH_PREP_SECONDS = 5; // "Prepara..." antes de cada posição
const STRETCH_REPS_PER_MINUTE = 6; // mapa de calor: 1 min segurando = 6 reps leves

const STRETCH_EXERCISES = [
  { id: "bracos-circulo", name: "Círculos de braço", how: "Braços abertos na altura do ombro. Faz círculos pequenos e vai aumentando. Na metade, troca o sentido.", tip: "Aquecimento: devagar e sem tranco.", groups: { ombros: 1 }, sides: false },
  { id: "pescoco", name: "Pescoço de lado", how: "Leva a orelha na direção do ombro. A mão do mesmo lado só apoia na cabeça, sem puxar forte.", tip: "Ombro de baixo relaxado, longe da orelha.", groups: { ombros: 0.6, costas: 0.4 }, sides: true },
  { id: "ombro-cruzado", name: "Ombro cruzado", how: "Braço esticado na frente do peito. A outra mão abraça o cotovelo e puxa pra perto.", tip: "Não gira o tronco junto.", groups: { ombros: 0.7, costas: 0.3 }, sides: true },
  { id: "triceps-nuca", name: "Tríceps atrás da cabeça", how: "Cotovelo pra cima, mão descendo pelas costas. A outra mão empurra o cotovelo de leve.", tip: "Cabeça reta, sem empurrar o pescoço pra frente.", groups: { triceps: 0.8, ombros: 0.2 }, sides: true },
  { id: "peito-porta", name: "Peito no batente", how: "Antebraço apoiado no batente da porta (ou na parede), cotovelo na altura do ombro. Dá um passinho à frente e gira o corpo pro outro lado.", tip: "Sentiu no peito, parou ali. Nada de dor no ombro.", groups: { peito: 0.8, ombros: 0.2 }, sides: true },
  { id: "antebraco", name: "Punho e antebraço", how: "Braço esticado pra frente, palma pra cima. A outra mão puxa os dedos pra baixo e pra trás.", tip: "Bom pra quem vive no celular e no mouse.", groups: { antebraco: 0.8, biceps: 0.2 }, sides: true },
  { id: "gato-vaca", name: "Gato e vaca", how: "De quatro, mãos embaixo dos ombros. Solta o ar arredondando as costas (gato) e puxa o ar afundando a barriga e olhando pra frente (vaca). Bem devagar.", tip: "Um ciclo a cada respiração.", groups: { costas: 0.6, abdomen: 0.4 }, sides: false },
  { id: "crianca", name: "Postura da criança", how: "Senta nos calcanhares, joelhos afastados, e deita o tronco pra frente com os braços esticados no chão.", tip: "Testa pode descansar no chão ou numa almofada.", groups: { costas: 0.6, gluteos: 0.2, ombros: 0.2 }, sides: false },
  { id: "esfinge", name: "Esfinge", how: "Deitado de barriga pra baixo, apoia nos antebraços e levanta o peito. Quadril fica no chão.", tip: "Ombros longe das orelhas, sem forçar a lombar.", groups: { abdomen: 0.7, costas: 0.3 }, sides: false },
  { id: "torcao", name: "Torção sentado", how: "Sentado, uma perna esticada e a outra cruzada por cima com o pé no chão. Gira o tronco pro lado do joelho dobrado, cotovelo encostado nele.", tip: "Cresce a coluna antes de girar.", groups: { costas: 0.6, gluteos: 0.2, abdomen: 0.2 }, sides: true },
  { id: "quadriceps", name: "Quadríceps em pé", how: "Em pé, segura o pé atrás e leva o calcanhar perto do bumbum. Joelhos juntos, apoia a outra mão na parede.", tip: "Contrai o bumbum de leve que estica mais.", groups: { quadriceps: 1 }, sides: true },
  { id: "posterior", name: "Posterior em pé", how: "Um pé à frente com o calcanhar no chão e a ponta pra cima. Dobra a outra perna e leva o quadril pra trás, coluna reta.", tip: "É o quadril que vai pra trás, não as costas que curvam.", groups: { posterior: 0.8, panturrilha: 0.2 }, sides: true },
  { id: "afundo-quadril", name: "Afundo do quadril", how: "Um joelho no chão (com almofada) e o outro pé na frente. Empurra o quadril pra frente devagar, tronco reto.", tip: "Pra quem passa o dia sentado: esse é o ouro.", groups: { quadriceps: 0.6, gluteos: 0.4 }, sides: true },
  { id: "figura4", name: "Glúteo (figura 4)", how: "Deitado de costas, cruza o tornozelo em cima do joelho da outra perna. Puxa a coxa de baixo na direção do peito.", tip: "Cabeça e ombros no chão, relaxados.", groups: { gluteos: 0.8, posterior: 0.2 }, sides: true },
  { id: "panturrilha", name: "Panturrilha na parede", how: "Mãos na parede, uma perna atrás esticada com o calcanhar no chão. Dobra o joelho da frente e leva o corpo pra parede.", tip: "Ponta do pé de trás apontando pra frente.", groups: { panturrilha: 1 }, sides: true },
  { id: "borboleta", name: "Borboleta", how: "Sentado, junta as solas dos pés e deixa os joelhos caírem pros lados. Segura os pés e cresce a coluna.", tip: "Nada de quicar os joelhos.", groups: { gluteos: 0.5, quadriceps: 0.5 }, sides: false },
  { id: "relax", name: "Respira e relaxa", how: "Deitado de barriga pra cima, braços soltos. Puxa o ar em 4 tempos e solta em 6.", tip: "Mandíbula solta e dentes sem encostar 🦷", groups: {}, sides: false },
];

// steps: [id, segundos segurando (por lado)]. O "relax" do fim completa o tempo
// do plano (prep de 5 s antes de cada posição entra na conta).
const STRETCH_PLANS = [
  {
    id: "s10", name: "Alongamento 10 min", short: "10 min", icon: "🧘", minutes: 10,
    desc: "Rapidinho: pescoço, ombro, costas e perna.",
    steps: [["pescoco", 25], ["ombro-cruzado", 25], ["triceps-nuca", 25], ["peito-porta", 25], ["gato-vaca", 45], ["crianca", 45], ["quadriceps", 25], ["posterior", 25], ["panturrilha", 25], ["borboleta", 40], ["relax", 0]],
  },
  {
    id: "s20", name: "Alongamento 20 min", short: "20 min", icon: "🧘‍♂️", minutes: 20,
    desc: "Completão: do pescoço à panturrilha, com aquecimento e quadril.",
    steps: [["bracos-circulo", 40], ["pescoco", 30], ["ombro-cruzado", 30], ["triceps-nuca", 30], ["peito-porta", 30], ["antebraco", 25], ["gato-vaca", 75], ["crianca", 75], ["esfinge", 40], ["torcao", 30], ["quadriceps", 35], ["posterior", 35], ["afundo-quadril", 35], ["figura4", 35], ["panturrilha", 30], ["borboleta", 75], ["relax", 0]],
  },
];

function getStretchExercise(id) {
  return STRETCH_EXERCISES.find((item) => item.id === id) || null;
}

function getStretchPlan(id) {
  return STRETCH_PLANS.find((plan) => plan.id === id) || null;
}

// Linha do tempo do plano: [{ kind: "prep"|"hold", exerciseId, side: ""|"R"|"L", secs }]
// O último "relax" (0 s) fica com o que sobra até fechar os minutos do plano.
function buildStretchSteps(planId) {
  const plan = getStretchPlan(planId);
  if (!plan) return [];
  const steps = [];
  plan.steps.forEach(([exerciseId, secs]) => {
    const exercise = getStretchExercise(exerciseId);
    if (!exercise) return;
    (exercise.sides ? ["R", "L"] : [""]).forEach((side) => {
      steps.push({ kind: "prep", exerciseId, side, secs: STRETCH_PREP_SECONDS });
      steps.push({ kind: "hold", exerciseId, side, secs: Number(secs) || 0 });
    });
  });
  const used = steps.reduce((sum, step) => sum + step.secs, 0);
  const last = steps[steps.length - 1];
  if (last && !last.secs) last.secs = Math.max(20, plan.minutes * 60 - used);
  return steps;
}

// Segundos segurados por exercício. Treino ao vivo grava `stretch.held`;
// anotado na mão (sem held) usa o plano inteiro como se tivesse feito tudo.
function getStretchHeld(workout) {
  const stretch = workout && workout.stretch && typeof workout.stretch === "object" ? workout.stretch : {};
  if (stretch.held && typeof stretch.held === "object" && !Array.isArray(stretch.held)) return stretch.held;
  const held = {};
  buildStretchSteps(stretch.plan || "").forEach((step) => {
    if (step.kind === "hold") held[step.exerciseId] = (held[step.exerciseId] || 0) + step.secs;
  });
  return held;
}

// Mapa de calor do alongamento: [[grupo, reps equivalentes]] (pinta leve).
function calcStretchMuscleItems(workout) {
  if (!workout || workout.type !== "stretch") return [];
  const items = [];
  Object.entries(getStretchHeld(workout)).forEach(([exerciseId, secs]) => {
    const exercise = getStretchExercise(exerciseId);
    if (!exercise) return;
    const reps = ((Number(secs) || 0) / 60) * STRETCH_REPS_PER_MINUTE;
    Object.entries(exercise.groups || {}).forEach(([group, share]) => {
      const value = Math.round(reps * share * 10) / 10;
      if (value > 0) items.push([group, value]);
    });
  });
  return items;
}

/* =====================================================================
 * 🏠 TREINOS EM CASA (v1.87): HIIT, Tabata, força e core sem equipamento.
 * Mora aqui (e não em sessao-casa.js) pelo mesmo motivo do alongamento:
 * o mapa de calor do portal, do Perfil e do Toba-Amigos precisa saber que
 * músculo cada exercício trabalha.
 * - Os `id` de HOME_EXERCISES e HOME_PLANS ficam gravados no treino
 *   (workout.home.plan / workout.home.done): nunca renomeie nem apague.
 *   Pode mudar nome, texto e tempo à vontade.
 * - groups: fatia de cada grupo do STRENGTH_GROUPS (somam 1).
 * - rpm: repetições "equivalentes" por minuto (só pro mapa de calor).
 * - effort: intensidade de cada rep no mapa de calor (peso do corpo ~0,5–0,8).
 * - jump: true = tem pulo (o plano "sem pulo" não usa nenhum desses).
 * ===================================================================== */
const HOME_PREP_SECONDS = 10; // "Prepara..." antes do 1º exercício

const HOME_EXERCISES = [
  { id: "polichinelo", name: "Polichinelo", how: "Pula abrindo pernas e braços ao mesmo tempo, volta fechando. Ritmo constante.", tip: "Aterrissa na ponta do pé, joelho macio.", groups: { panturrilha: 0.35, ombros: 0.25, quadriceps: 0.2, gluteos: 0.2 }, rpm: 50, effort: 0.4, jump: true },
  { id: "polichinelo-passo", name: "Polichinelo sem pulo", how: "Abre uma perna pro lado subindo os braços, volta e troca de perna. Sem pular.", tip: "Vizinho de baixo agradece 🙏", groups: { ombros: 0.3, quadriceps: 0.3, gluteos: 0.2, panturrilha: 0.2 }, rpm: 40, effort: 0.35 },
  { id: "agachamento", name: "Agachamento", how: "Pés na largura do ombro. Leva o quadril pra trás e pra baixo como se fosse sentar, sobe empurrando o chão.", tip: "Joelho acompanha a ponta do pé, calcanhar no chão.", groups: { quadriceps: 0.5, gluteos: 0.35, posterior: 0.15 }, rpm: 22, effort: 0.7 },
  { id: "agachamento-salto", name: "Agachamento com salto", how: "Agacha e sobe explodindo num salto. Aterrissa já descendo pro próximo.", tip: "Cansou? Vira agachamento normal, sem vergonha.", groups: { quadriceps: 0.45, gluteos: 0.35, panturrilha: 0.2 }, rpm: 16, effort: 0.9, jump: true },
  { id: "flexao", name: "Flexão", how: "Mãos um pouco mais abertas que o ombro, corpo reto da cabeça ao pé. Desce o peito até perto do chão e sobe.", tip: "Pesou? Apoia os joelhos no chão. Vale igual.", groups: { peito: 0.55, triceps: 0.25, ombros: 0.2 }, rpm: 16, effort: 0.8 },
  { id: "prancha", name: "Prancha", how: "Antebraços no chão, cotovelo embaixo do ombro, corpo reto. Segura firme.", tip: "Bumbum nem lá em cima nem caído. Respira!", groups: { abdomen: 0.7, ombros: 0.15, gluteos: 0.15 }, rpm: 12, effort: 0.6 },
  { id: "afundo", name: "Afundo alternado", how: "Dá um passo grande pra frente e desce até o joelho de trás quase encostar no chão. Volta e troca a perna.", tip: "Tronco reto, joelho da frente não passa muito do pé.", groups: { quadriceps: 0.5, gluteos: 0.35, posterior: 0.15 }, rpm: 18, effort: 0.7 },
  { id: "ponte", name: "Ponte de glúteo", how: "Deitado de barriga pra cima, joelhos dobrados. Sobe o quadril apertando o bumbum e desce devagar.", tip: "Empurra pelo calcanhar, sem arquear a lombar.", groups: { gluteos: 0.6, posterior: 0.3, abdomen: 0.1 }, rpm: 22, effort: 0.6 },
  { id: "abdominal", name: "Abdominal", how: "Deitado, joelhos dobrados, mãos no peito ou atrás da orelha. Tira os ombros do chão contraindo a barriga.", tip: "Não puxa o pescoço: olha pro teto.", groups: { abdomen: 1 }, rpm: 25, effort: 0.5 },
  { id: "bicicleta", name: "Abdominal bicicleta", how: "Deitado, ombros fora do chão. Leva o cotovelo no joelho do outro lado, pedalando as pernas.", tip: "Devagar vale mais que rápido e torto.", groups: { abdomen: 0.85, quadriceps: 0.15 }, rpm: 30, effort: 0.5 },
  { id: "escalador", name: "Escalador", how: "Na posição de flexão, traz um joelho no peito e troca rápido, como se corresse no chão.", tip: "Ombro em cima da mão, quadril baixo.", groups: { abdomen: 0.45, quadriceps: 0.25, ombros: 0.3 }, rpm: 50, effort: 0.45 },
  { id: "skipping", name: "Skipping (joelho alto)", how: "Corre no lugar subindo os joelhos na altura do quadril e mexendo os braços.", tip: "No plano sem pulo vira marcha alta, sem impacto.", groups: { quadriceps: 0.4, panturrilha: 0.3, abdomen: 0.3 }, rpm: 60, effort: 0.35 },
  { id: "burpee", name: "Burpee", how: "Agacha, mãos no chão, joga os pés pra trás (prancha), volta os pés e sobe com um pulinho.", tip: "O exercício mais odiado do mundo. Vai no teu ritmo.", groups: { quadriceps: 0.3, peito: 0.25, ombros: 0.15, abdomen: 0.15, gluteos: 0.15 }, rpm: 10, effort: 1, jump: true },
  { id: "mergulho-cadeira", name: "Mergulho na cadeira", how: "De costas pra uma cadeira firme, mãos no assento. Dobra os cotovelos descendo o quadril e sobe.", tip: "Cadeira encostada na parede! Sem rodinha, pelo amor.", groups: { triceps: 0.7, ombros: 0.2, peito: 0.1 }, rpm: 18, effort: 0.7 },
  { id: "superman", name: "Super-Homem", how: "Deitado de barriga pra baixo, braços esticados pra frente. Tira braços e pernas do chão e segura 1 segundo.", tip: "Olha pro chão, pescoço reto.", groups: { costas: 0.7, gluteos: 0.3 }, rpm: 20, effort: 0.5 },
  { id: "boxe", name: "Boxe de sombra", how: "Base de luta, guarda alta. Solta jab e direto alternando, girando o quadril em cada soco.", tip: "Soco no ar, nunca no Killua 🐈", groups: { ombros: 0.45, abdomen: 0.25, triceps: 0.15, costas: 0.15 }, rpm: 70, effort: 0.3 },
  { id: "panturrilha-pe", name: "Elevação de panturrilha", how: "Em pé, sobe na ponta dos pés o mais alto que der e desce devagar.", tip: "Apoia a mão na parede pra não balançar.", groups: { panturrilha: 1 }, rpm: 30, effort: 0.5 },
  { id: "cadeira-parede", name: "Cadeirinha na parede", how: "Costas na parede, desce até a coxa ficar paralela ao chão, como se sentasse numa cadeira invisível. Segura.", tip: "Queimou? É a coxa ficando forte. Segura mais 5.", groups: { quadriceps: 0.75, gluteos: 0.25 }, rpm: 14, effort: 0.7 },
  // v2.06: 🟣 elástico (super band de loop, sem âncora na porta). band: true
  // = usa elástico (chip de cor); lvl = nível sugerido no 1º treino (1 = o mais
  // leve, 4 = o mais forte); sides: true = um lado só (v2.13: vira dois blocos
  // com o tempo CHEIO cada, ✋ esquerdo e ✋ direito); sideOpt: true = dá pra
  // fazer com os dois braços juntos OU um de cada vez (a pessoa escolhe no 👐).
  { id: "remada-curvada", name: "Remada curvada", how: "Pisa no meio do elástico com os dois pés, inclina o tronco pra frente com as costas retas e o joelho dobradinho. Puxa as pontas até a barriga, cotovelo raspando no corpo, e volta devagar.", tip: "Aperta as escápulas lá em cima, como se segurasse um lápis entre elas.", groups: { costas: 0.6, biceps: 0.2, ombros: 0.1, antebraco: 0.1 }, rpm: 14, effort: 0.7, band: true, lvl: 3 },
  { id: "remada-sentada", name: "Remada sentada", how: "Sentado no chão, pernas esticadas e o elástico passado na sola dos pés. Puxa as pontas até a barriga com o peito aberto e volta controlando.", tip: "Tronco parado: quem puxa é o braço e as costas, não o balanço.", groups: { costas: 0.6, biceps: 0.2, ombros: 0.1, antebraco: 0.1 }, rpm: 14, effort: 0.65, band: true, lvl: 2 },
  { id: "encolhimento", name: "Encolhimento", how: "Pisa no elástico com os dois pés, pontas na mão e braços esticados do lado do corpo. Sobe os ombros em direção à orelha, segura 1 s e desce devagar.", tip: "Só o ombro sobe: braço esticado o tempo todo, sem girar.", groups: { costas: 0.8, ombros: 0.2 }, rpm: 20, effort: 0.5, band: true, lvl: 3 },
  { id: "thruster-elastico", name: "Agachamento com desenvolvimento", how: "Pisa no elástico, pontas na altura do ombro. Agacha e, na subida, já empurra as mãos lá pra cima até esticar os braços. Desce as mãos e agacha de novo.", tip: "Um movimento só: a força da perna ajuda a empurrar.", groups: { quadriceps: 0.4, ombros: 0.35, gluteos: 0.15, triceps: 0.1 }, rpm: 14, effort: 0.8, band: true, lvl: 2, bodyFrac: 0.7 },
  { id: "abdominal-crunch-elastico", name: "Abdominal com elástico", how: "Deitado, joelhos dobrados, o elástico passando por trás das costas e as pontas nas mãos perto do joelho. Sobe o tronco contraindo a barriga contra o elástico e desce devagar.", tip: "Olha pro teto e não puxa o pescoço.", groups: { abdomen: 1 }, rpm: 20, effort: 0.55, band: true, lvl: 1, bodyFrac: 0.3 },
  { id: "coice-gluteo", name: "Coice de glúteo", how: "De quatro, o elástico preso nas mãos no chão e passando pela sola de um pé. Empurra o pé pra trás e pra cima esticando a perna e volta devagar.", tip: "Primeiro a perna esquerda, depois a direita, cada uma com o tempo inteiro (a voz avisa a troca). Sem arquear a lombar.", groups: { gluteos: 0.75, posterior: 0.25 }, rpm: 16, effort: 0.55, band: true, lvl: 1, sides: true, bodyFrac: 0.15 },
  { id: "face-pull", name: "Face pull sentado", how: "Sentado no chão, pernas esticadas e o elástico na sola dos pés. Puxa as pontas na direção do rosto abrindo os cotovelos lá no alto, até as mãos passarem do lado da orelha. Volta devagar.", tip: "Cotovelo mais alto que a mão e peito aberto: é o ombro de trás que trabalha.", groups: { ombros: 0.6, costas: 0.4 }, rpm: 16, effort: 0.5, band: true, lvl: 1 },
  { id: "crucifixo-invertido", name: "Crucifixo invertido", how: "Pisa no elástico, tronco inclinado pra frente, uma ponta em cada mão. Abre os braços pros lados com o cotovelo quase esticado, feito asa, e desce devagar.", tip: "Sobe só até a altura do ombro. Pescoço solto.", groups: { ombros: 0.6, costas: 0.4 }, rpm: 16, effort: 0.45, band: true, lvl: 1 },
  { id: "terra-elastico", name: "Levantamento terra com elástico", how: "Pisa no elástico com os pés na largura do quadril, dobra o quadril pra trás e segura as pontas. Sobe empurrando o quadril pra frente até ficar em pé, apertando o bumbum.", tip: "Costas retas SEMPRE. Quem levanta é o quadril, não a lombar.", groups: { posterior: 0.35, gluteos: 0.35, costas: 0.2, antebraco: 0.1 }, rpm: 14, effort: 0.75, band: true, lvl: 4, bodyFrac: 0.5 },
  { id: "remada-unilateral", name: "Remada com um braço", how: "Passo à frente pisando no elástico com o pé da frente, mão livre no joelho. Puxa a ponta com a outra mão até a cintura e volta devagar.", tip: "Primeiro o braço esquerdo, depois o direito, cada um com o tempo inteiro (a voz avisa a troca).", groups: { costas: 0.6, biceps: 0.25, ombros: 0.15 }, rpm: 14, effort: 0.65, band: true, lvl: 2, sides: true },
  { id: "rosca-direta", name: "Rosca direta", how: "Pisa no meio do elástico, pontas na mão com a palma pra cima. Sobe as mãos até o ombro dobrando só o cotovelo e desce devagar.", tip: "Cotovelo colado no corpo. Se o ombro mexe junto, o elástico tá pesado.", groups: { biceps: 0.8, antebraco: 0.2 }, rpm: 16, effort: 0.65, band: true, lvl: 2, sideOpt: true },
  { id: "rosca-martelo", name: "Rosca martelo", how: "Igual a rosca, mas com as palmas viradas uma pra outra (pegada de martelo). Sobe até o ombro e desce devagar.", tip: "Engrossa o braço de lado e o antebraço. Popeye aprova 🥬", groups: { biceps: 0.6, antebraco: 0.4 }, rpm: 16, effort: 0.6, band: true, lvl: 2, sideOpt: true },
  { id: "rosca-inversa", name: "Rosca inversa", how: "Igual a rosca, mas com a palma virada pra baixo. Sobe até o ombro e desce devagar.", tip: "Pesa mais que a rosca normal: vai de elástico mais leve.", groups: { antebraco: 0.55, biceps: 0.45 }, rpm: 16, effort: 0.55, band: true, lvl: 1, sideOpt: true },
  { id: "agachamento-elastico", name: "Agachamento com elástico", how: "Pisa no elástico com os pés na largura do ombro e segura as pontas na altura do ombro. Agacha levando o quadril pra trás e sobe empurrando o chão.", tip: "O elástico pesa mais lá em cima: termina a subida apertando o bumbum.", groups: { quadriceps: 0.5, gluteos: 0.35, posterior: 0.15 }, rpm: 16, effort: 0.75, band: true, lvl: 4, bodyFrac: 0.7 },
  { id: "supino-chao", name: "Supino deitado com elástico", how: "Deitado de barriga pra cima, joelhos dobrados, o elástico passando pelas costas na altura do peito. Uma ponta em cada mão: empurra pro teto até esticar os braços e desce devagar.", tip: "Cotovelo a uns 45° do corpo, não aberto em T. Ombro agradece.", groups: { peito: 0.6, triceps: 0.25, ombros: 0.15 }, rpm: 16, effort: 0.65, band: true, lvl: 2 },
  { id: "triceps-cabeca", name: "Tríceps acima da cabeça", how: "Um braço por vez: pisa numa ponta do elástico com o pé de trás e segura a outra com a mão atrás da cabeça, cotovelo apontando pro teto. A outra mão segura o cotovelo parado. Estica o braço pra cima e volta devagar. (O do vídeo é na porta: esse é o sem porta.)", tip: "Cotovelo parado perto da orelha: só o antebraço mexe. Primeiro o esquerdo, depois o direito, cada um com o tempo inteiro.", groups: { triceps: 0.85, ombros: 0.15 }, rpm: 16, effort: 0.55, band: true, lvl: 1, sides: true },
  { id: "abdominal-elastico", name: "Abdominal sentado com elástico", how: "Sentado, pernas esticadas, o elástico passando pela sola dos pés e por trás das costas. Inclina o tronco pra trás devagar contra o elástico, segura 1 s e volta.", tip: "Barriga encolhida e lombar firme: quem segura é o abdômen.", groups: { abdomen: 0.85, quadriceps: 0.15 }, rpm: 18, effort: 0.5, band: true, lvl: 1, bodyFrac: 0.3 },
  { id: "desenvolvimento-elastico", name: "Desenvolvimento com elástico", how: "Pisa no elástico, pontas na altura do ombro com a palma pra frente. Empurra as mãos pra cima até esticar os braços e desce devagar.", tip: "Barriga firme, sem arquear a lombar pra trás.", groups: { ombros: 0.7, triceps: 0.3 }, rpm: 14, effort: 0.6, band: true, lvl: 1 },
];

// list: exercícios de cada volta; work/rest em segundos; roundRest = descanso
// entre as voltas (no lugar do rest normal). met = gasto pra estimar kcal.
// cat = bloco da seção 🏠 do ▶ Iniciar treino ("cardio" ou "forca").
const HOME_PLANS = [
  {
    id: "hiit10", cat: "cardio", name: "HIIT 10 min", short: "HIIT 10", icon: "🔥", met: 8,
    desc: "40 s pegado, 20 s respira. Sobe o coração rapidinho.",
    work: 40, rest: 20, rounds: 2, roundRest: 20,
    list: ["polichinelo", "agachamento-salto", "escalador", "skipping", "burpee"],
  },
  {
    id: "tabata4", cat: "cardio", name: "Tabata 4 min", short: "Tabata 4", icon: "⚡", met: 8.5,
    desc: "8 tiros de 20 s com 10 s de folga. Curto e cruel.",
    work: 20, rest: 10, rounds: 4, roundRest: 10,
    list: ["agachamento", "escalador"],
  },
  {
    id: "silencioso15", cat: "cardio", name: "Cardio sem pulo 15 min", short: "Sem pulo 15", icon: "🤫", met: 5.5,
    desc: "Sem impacto nenhum: dá pra fazer de madrugada no apê.",
    work: 40, rest: 20, rounds: 3, roundRest: 20,
    list: ["polichinelo-passo", "boxe", "agachamento", "skipping", "panturrilha-pe"],
  },
  {
    id: "forca20", cat: "forca", name: "Força em casa 20 min", short: "Força 20", icon: "💪", met: 5,
    desc: "Circuito de peso do corpo: perna, peito, braço e core.",
    work: 45, rest: 15, rounds: 3, roundRest: 90,
    list: ["agachamento", "flexao", "afundo", "mergulho-cadeira", "ponte", "prancha"],
  },
  {
    id: "core10", cat: "forca", name: "Abdômen 10 min", short: "Abdômen 10", icon: "🍫", met: 4,
    desc: "Tanquinho em construção: barriga, lombar e prancha.",
    work: 40, rest: 20, rounds: 2, roundRest: 20,
    list: ["abdominal", "prancha", "bicicleta", "superman", "cadeira-parede"],
  },
  // v2.06: 🟣 elástico (cat "elastico"). Ids começam com "el-": a conquista
  // tc-todos (os 5 de sem equipamento) não conta esses; el-todos conta.
  {
    id: "el-corpo", cat: "elastico", name: "Corpo todo com elástico", short: "Corpo todo", icon: "🧍", met: 5,
    desc: "O do vídeo do Roman: peito, costas, ombro, bíceps, tríceps, perna e abdômen.",
    work: 40, rest: 20, rounds: 3, roundRest: 45,
    list: ["supino-chao", "remada-sentada", "desenvolvimento-elastico", "rosca-direta", "triceps-cabeca", "agachamento-elastico", "abdominal-elastico"],
  },
  {
    id: "el-um", cat: "elastico", name: "Um elástico só", short: "Um elástico", icon: "🎯", met: 5,
    desc: "O vídeo \"What can you do with just one band?\": costas, peito, braço, trapézio, ombro, perna, abdômen e glúteo.",
    work: 40, rest: 20, rounds: 2, roundRest: 45,
    list: ["remada-curvada", "supino-chao", "rosca-martelo", "triceps-cabeca", "encolhimento", "thruster-elastico", "abdominal-crunch-elastico", "coice-gluteo"],
  },
  {
    id: "el-costas", cat: "elastico", name: "Costas com elástico", short: "Costas", icon: "🦍", met: 4.5,
    desc: "O do vídeo: remada sentada, face pull, remada curvada, crucifixo invertido e terra. Só puxar.",
    work: 45, rest: 20, rounds: 3, roundRest: 60,
    list: ["remada-sentada", "face-pull", "remada-curvada", "crucifixo-invertido", "terra-elastico"],
  },
  {
    id: "el-biceps", cat: "elastico", name: "Bíceps com elástico", short: "Bíceps", icon: "🥬", met: 4,
    desc: "Braço de Popeye: três roscas e uma remada pra fechar.",
    work: 40, rest: 20, rounds: 3, roundRest: 45,
    list: ["rosca-direta", "remada-unilateral", "rosca-martelo", "rosca-inversa"],
  },
];

function getHomeExercise(id) {
  return HOME_EXERCISES.find((item) => item.id === id) || null;
}

function getHomePlan(id) {
  return HOME_PLANS.find((plan) => plan.id === id) || null;
}

/* ---------------------------------------------------------------------
 * 🟣 Elástico (v2.06): as 4 super bands do kit do Rafa. O id da cor fica
 * gravado no treino (home.bands = { exerciseId: corId }) junto com o nível
 * na hora (home.levels = { exerciseId: 1..4 }): o mapa de calor das outras
 * páginas usa o nível sem precisar saber a ordem que a pessoa escolheu.
 * A ordem (do mais leve pro mais forte) é pref do Treinos (elasticOrder).
 * ------------------------------------------------------------------- */
// kg = meio da faixa do anúncio do kit do Rafa (Odin Fit, Mercado Livre):
// azul 4,5–16, roxo 14–27, preto 18–36, verde 23–57 kg.
const ELASTIC_BANDS = [
  { id: "azul", name: "Azul", dot: "🔵", color: "#388bfd", kg: 10 },
  { id: "roxo", name: "Roxo", dot: "🟣", color: "#a371f7", kg: 20.5 },
  { id: "preto", name: "Preto", dot: "⚫", color: "#5a636e", kg: 27 },
  { id: "verde", name: "Verde", dot: "🟢", color: "#3fb950", kg: 40 },
];
const ELASTIC_LEVEL_EFFORT = { 1: 0.85, 2: 1, 3: 1.15, 4: 1.3 };
// kg de cada nível pro treino anotado na mão (sem kg gravado). A pessoa
// troca o kg de cada cor (pref elasticKg); o kg usado fica
// gravado no treino (home.kg = { exerciseId: kg }), então mudar depois não
// mexe nos treinos antigos.
const ELASTIC_LEVEL_KG = { 1: 10, 2: 20.5, 3: 27, 4: 40 };

// v2.57 (pedido do Rafa: "faz muito mais sentido ser por repetição e não por tempo"):
// treino de elástico novo é SÉRIES × REPS, igual a academia. O treino salvo ganha
// home.mode "sets" + home.sets { exerciseId: [reps de cada série] }; exercício de um
// lado só (sides ou roscas ✋ em home.split) = reps de CADA lado (conta os dois).
// home.done continua existindo (segundos equivalentes = reps × 60 / rpm) pra quem
// ainda lê o tempo (mapa de calor, Hall) dar a MESMA conta de reps.
const ELASTIC_SET_REPS = 12; // alvo padrão da série (abdominal/encolhimento: 15)
const ELASTIC_SET_MAX = 50;

function elasticClampReps(value) {
  return Math.min(ELASTIC_SET_MAX, Math.max(1, Math.round(Number(value) || ELASTIC_SET_REPS)));
}

function elasticDefaultReps(exerciseId) {
  return (getHomeExercise(exerciseId)?.rpm || 14) >= 18 ? 15 : ELASTIC_SET_REPS;
}

function isHomeSetsWorkout(workout) {
  const home = workout && workout.home && typeof workout.home === "object" ? workout.home : null;
  return Boolean(home && home.mode === "sets" && home.sets && typeof home.sets === "object");
}

// { exerciseId: [reps, reps, ...] } só com número válido (treino por séries)
function getHomeSets(workout) {
  if (!isHomeSetsWorkout(workout)) return null;
  const out = {};
  Object.entries(workout.home.sets).forEach(([id, list]) => {
    if (!getHomeExercise(id) || !Array.isArray(list)) return;
    const reps = list.map((n) => Math.round(Number(n) || 0)).filter((n) => n > 0);
    if (reps.length) out[id] = reps;
  });
  return out;
}

// Reps de verdade por exercício (já com os 2 lados no ✋)
function getHomeSetReps(workout) {
  const sets = getHomeSets(workout);
  if (!sets) return null;
  const opts = homeStepOpts(workout.home);
  const out = {};
  Object.entries(sets).forEach(([id, list]) => {
    out[id] = list.reduce((a, b) => a + b, 0) * (homeIsSplit(id, opts) ? 2 : 1);
  });
  return out;
}

// Segundos equivalentes (pro home.done): reps × 60 / rpm, sem arredondar
function homeSetsDone(setReps) {
  const done = {};
  Object.entries(setReps || {}).forEach(([id, reps]) => {
    const rpm = getHomeExercise(id)?.rpm || 14;
    if (reps > 0) done[id] = Math.round((reps * 60 / rpm) * 1000) / 1000;
  });
  return done;
}

// Kg levantado do treino com elástico: reps × kg. Por séries (v2.57) = reps de
// verdade; treino antigo por tempo = reps estimadas (segundos × rpm).
// Anotado na mão (sem kg gravado) usa o nível sugerido de cada exercício.
// bodyFrac: exercício que também levanta o corpo (agachamento, terra,
// abdominal, coice) soma a fatia do peso do corpo, igual o Saitama.
function calcElasticLift(workout, healthData) {
  const out = { kg: 0, reps: 0 };
  const home = workout && workout.home && typeof workout.home === "object" ? workout.home : null;
  if (!home || !isElasticPlan(home.plan || "")) return out;
  const kgMap = home.kg && typeof home.kg === "object" ? home.kg : {};
  const setReps = getHomeSetReps(workout);
  Object.entries(setReps || getHomeDone(workout)).forEach(([exerciseId, value]) => {
    const exercise = getHomeExercise(exerciseId);
    if (!exercise || !exercise.band) return;
    const reps = setReps ? value : Math.round(((Number(value) || 0) / 60) * (exercise.rpm || 14));
    let kg = Number(kgMap[exerciseId]) > 0 ? Number(kgMap[exerciseId]) : ELASTIC_LEVEL_KG[exercise.lvl || 2];
    if (exercise.bodyFrac) kg += calcBodyWeightOn(healthData, workout.date) * exercise.bodyFrac;
    if (reps > 0 && kg > 0) {
      out.kg += reps * kg;
      out.reps += reps;
    }
  });
  return out;
}

function getElasticBand(id) {
  return ELASTIC_BANDS.find((band) => band.id === id) || null;
}

function isElasticPlan(planOrId) {
  const id = typeof planOrId === "string" ? planOrId : planOrId && planOrId.id;
  return String(id || "").startsWith("el-");
}

// v2.13 (pedido do Rafa): exercício de um lado só ganha o tempo CHEIO em
// cada lado: ✋ esquerdo, "Troca de lado" (HOME_SWAP_SECONDS) e ✋ direito.
// Antes (v2.06) era um bloco só com "troca de lado" na metade.
const HOME_SWAP_SECONDS = 6;

// Esse exercício vai lado a lado? sides = sempre; sideOpt = só se a pessoa
// escolheu "um braço por vez" (opts.split = [ids]). opts.legacy = linha do
// tempo de antes da v2.13 (treino ao vivo começado antes / anotado antes).
function homeIsSplit(exerciseId, opts = {}) {
  if (opts.legacy) return false;
  const exercise = getHomeExercise(exerciseId);
  if (!exercise) return false;
  if (exercise.sides) return true;
  return Boolean(exercise.sideOpt && Array.isArray(opts.split) && opts.split.includes(exerciseId));
}

// Opções da linha do tempo de um treino salvo (home.split gravado desde v2.13)
function homeStepOpts(home) {
  const data = home && typeof home === "object" ? home : {};
  return Array.isArray(data.split) ? { split: data.split } : { legacy: true };
}

// Linha do tempo: [{ kind: "prep"|"work"|"swap"|"rest", exerciseId, secs, round, side? }]
// O "rest" já mostra o PRÓXIMO exercício (exerciseId = o que vem depois).
// v2.13: side "L"/"R" no work do exercício lado a lado; "swap" = a troca.
function buildHomeSteps(planId, opts = {}) {
  const plan = getHomePlan(planId);
  if (!plan) return [];
  const list = plan.list.filter((id) => getHomeExercise(id));
  if (!list.length) return [];
  const steps = [{ kind: "prep", exerciseId: list[0], secs: HOME_PREP_SECONDS, round: 1, side: homeIsSplit(list[0], opts) ? "L" : "" }];
  for (let round = 1; round <= plan.rounds; round += 1) {
    list.forEach((exerciseId, index) => {
      if (homeIsSplit(exerciseId, opts)) {
        steps.push({ kind: "work", exerciseId, secs: plan.work, round, side: "L" });
        steps.push({ kind: "swap", exerciseId, secs: HOME_SWAP_SECONDS, round, side: "R" });
        steps.push({ kind: "work", exerciseId, secs: plan.work, round, side: "R" });
      } else {
        steps.push({ kind: "work", exerciseId, secs: plan.work, round });
      }
      const lastOfRound = index === list.length - 1;
      if (lastOfRound && round === plan.rounds) return; // acabou: sem descanso no fim
      const secs = lastOfRound ? plan.roundRest : plan.rest;
      const next = lastOfRound ? list[0] : list[index + 1];
      if (secs > 0) steps.push({ kind: "rest", exerciseId: next, secs, round: lastOfRound ? round + 1 : round, side: homeIsSplit(next, opts) ? "L" : "" });
    });
  }
  return steps;
}

function getHomePlanSeconds(planId, opts = {}) {
  return buildHomeSteps(planId, opts).reduce((sum, step) => sum + step.secs, 0);
}

// Segundos trabalhados por exercício. Ao vivo grava `home.done`; anotado na
// mão (sem done) conta o plano inteiro como se tivesse feito tudo.
function getHomeDone(workout) {
  const home = workout && workout.home && typeof workout.home === "object" ? workout.home : {};
  if (home.done && typeof home.done === "object" && !Array.isArray(home.done)) return home.done;
  const setReps = getHomeSetReps(workout); // v2.57: por séries sem done
  if (setReps) return homeSetsDone(setReps);
  const done = {};
  buildHomeSteps(home.plan || "", homeStepOpts(home)).forEach((step) => {
    if (step.kind === "work") done[step.exerciseId] = (done[step.exerciseId] || 0) + step.secs;
  });
  return done;
}

// Mapa de calor do treino em casa: [[grupo, reps equivalentes, pts]].
// Treino em casa anotado como "Outro" (sem plano) espalha leve no corpo todo.
function calcHomeMuscleItems(workout) {
  if (!workout || workout.type !== "home") return [];
  const items = [];
  const done = getHomeDone(workout);
  // v2.06: elástico mais forte pinta mais (nível gravado no treino)
  const levels = workout.home && typeof workout.home.levels === "object" && workout.home.levels ? workout.home.levels : {};
  const bandEffort = (exerciseId) => ELASTIC_LEVEL_EFFORT[Number(levels[exerciseId])] || 1;
  Object.entries(done).forEach(([exerciseId, secs]) => {
    const exercise = getHomeExercise(exerciseId);
    if (!exercise) return;
    const reps = ((Number(secs) || 0) / 60) * (exercise.rpm || 20);
    Object.entries(exercise.groups || {}).forEach(([group, share]) => {
      const value = Math.round(reps * share * 10) / 10;
      if (value > 0) items.push([group, value, Math.round(value * (exercise.effort || 0.5) * bandEffort(exerciseId) * 10) / 10]);
    });
  });
  if (!items.length) {
    const minutes = Number(workout.durationMinutes) || 0;
    const each = Math.max(1, Math.round(minutes / 2));
    if (minutes > 0) STRENGTH_GROUPS.forEach((group) => items.push([group.id, each, each * MUSCLE_CARDIO_INTENSITY]));
  }
  return items;
}

/* =====================================================================
 * 📱 Toba Screen (v2.08) · regras puras (tela em TobaHealth/js/screen*.js, troféus sc-* no
 * toba-player.js). Só leem healthData.screen (APK 3.1, "Acesso ao uso"):
 *   screen.days["AAAA-MM-DD"] = { t (s nos apps), on, u (desbloqueios), pk, h: [24 s],
 *     s: "seg.dur.app.u.k ..." (cada vez que a tela acendeu: segundo do dia em que começou,
 *     duração em s, s dentro de app, desbloqueou 0/1, índice do app em sk), sk: [pacotes], ... }
 *   screen.goal = minutos por dia (ausente/0 = 🧠 automática).
 * ===================================================================== */
const SCREEN_GOAL_DEFAULT = 240;
const SCREEN_BED_GOOD_MIN = 30;   // largou o celular 30 min+ antes de dormir
const SCREEN_MORNING_GOOD_MIN = 30;

function screenMetricDays(healthData) {
  const d = healthData && healthData.screen && healthData.screen.days;
  return d && typeof d === "object" && !Array.isArray(d) ? d : {};
}

// minutos de tela do dia (null = sem dado)
function screenDayMinutes(day) {
  return day && Number.isFinite(Number(day.t)) ? Number(day.t) / 60 : null;
}

// 🎯 Meta: a escolhida, ou 🧠 automática = mediana dos 28 dias antes −10% (de 15 em 15 min, 1h a 12h)
function calcScreenGoal(healthData, date) {
  const s = healthData && healthData.screen;
  const fixed = s && Number(s.goal) > 0 ? Number(s.goal) : 0;
  if (fixed) return { goal: fixed, auto: false, base: null };
  const days = screenMetricDays(healthData);
  const vals = [];
  for (let i = 1; i <= 28; i++) {
    const v = screenDayMinutes(days[watchMetricAddDays(date, -i)]);
    if (v !== null && v > 0) vals.push(v);
  }
  if (vals.length < 7) return { goal: SCREEN_GOAL_DEFAULT, auto: true, base: null };
  vals.sort((a, b) => a - b);
  const mid = vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2;
  const goal = Math.min(720, Math.max(60, Math.round((mid * 0.9) / 15) * 15));
  return { goal, auto: true, base: mid };
}

// Sessões do dia: [{ start, end (ms), app (s), pkg, u (bool) }] em ordem
function screenDaySessions(day, date) {
  if (!day || typeof day.s !== "string" || !day.s) return [];
  const base = new Date(`${date}T00:00:00`).getTime();
  const keys = Array.isArray(day.sk) ? day.sk : [];
  return day.s.split(" ").map((x) => {
    const p = x.split(".");
    if (p.length < 4) return null;
    const sec = Number(p[0]), dur = Number(p[1]);
    if (!Number.isFinite(sec) || !Number.isFinite(dur)) return null;
    const start = base + sec * 1000;
    return { start, end: start + dur * 1000, app: Number(p[2]) || 0, u: p[3] === "1", pkg: keys[Number(p[4])] || "" };
  }).filter(Boolean).sort((a, b) => a.start - b.start);
}

// 😴 x 📱 da noite que ACABOU no dia (watch.days[date].sleep): quanto tempo antes de dormir largou
// o celular (bed, min; 0 = usou até pegar no sono), quanto depois de acordar pegou (morning, min),
// e quantas vezes acendeu a tela no meio da noite (wake / wakeMin). null = sem sono ou sem tela.
function calcScreenNight(healthData, date) {
  const w = healthData && healthData.watch && healthData.watch.days && healthData.watch.days[date];
  const sl = w && w.sleep;
  if (!sl || !Number(sl.start) || !Number(sl.end) || Number(sl.end) <= Number(sl.start)) return null;
  const days = screenMetricDays(healthData);
  const prev = watchMetricAddDays(date, -1);
  if (!days[date] && !days[prev]) return null;
  const all = [...screenDaySessions(days[prev], prev), ...screenDaySessions(days[date], date)];
  if (!all.length) return null;
  const S = Number(sl.start), E = Number(sl.end);
  const before = all.filter((x) => x.start < S && x.app > 0);
  const lastEnd = before.length ? Math.max(...before.map((x) => x.end)) : null;
  const inside = all.filter((x) => x.start >= S && x.start < E && x.u);
  const after = all.filter((x) => x.start >= E && x.u && x.app > 0);
  const firstAfter = after.length ? after[0].start : null;
  const hasEvening = Boolean(days[prev]) || before.length > 0;
  return {
    sleepStart: S, sleepEnd: E,
    lastEnd,
    bed: hasEvening && lastEnd !== null ? Math.max(0, Math.round((S - lastEnd) / 60000)) : null,
    morning: firstAfter !== null ? Math.round((firstAfter - E) / 60000) : null,
    firstAfter,
    wake: inside.length,
    wakeMin: Math.round(inside.reduce((a, x) => a + (Math.min(x.end, E) - x.start), 0) / 60000),
  };
}

/* Troféus 📱 (só dias FECHADOS, antes de `today`), números acumulados em ordem de data:
 * days (dias medidos), good (na meta), seq (maior sequência de dias seguidos na meta),
 * u2h/u1h (dias abaixo de 2 h / 1 h), lowU (dias com menos de 30 desbloqueios),
 * bed (noites largando o celular 30 min+ antes), morning (manhãs 30 min+ sem celular), week (semanas 20% mais leves). */
function calcScreenTimeline(healthData, today) {
  const days = screenMetricDays(healthData);
  const list = Object.keys(days).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (!today || d < today) && screenDayMinutes(days[d]) !== null && !days[d].cut).sort();
  const out = [];
  let n = 0, good = 0, seq = 0, seqBest = 0, prev = null, u2h = 0, u1h = 0, lowU = 0, bed = 0, morning = 0, week = 0;
  const weekSum = {};
  list.forEach((date) => {
    const day = days[date];
    const min = screenDayMinutes(day);
    if (min < 5 && !(Number(day.u) > 0)) return; // dia com o celular desligado não conta
    n++;
    const g = calcScreenGoal(healthData, date).goal;
    if (min <= g) {
      good++;
      seq = prev && watchMetricDayNum(date) - watchMetricDayNum(prev) === 1 ? seq + 1 : 1;
      prev = date;
    } else {
      seq = 0;
      prev = null;
    }
    seqBest = Math.max(seqBest, seq);
    if (min < 120) u2h++;
    if (min < 60) u1h++;
    if (Number(day.u) > 0 && Number(day.u) < 30) lowU++;
    const night = calcScreenNight(healthData, date);
    if (night && night.bed !== null && night.bed >= SCREEN_BED_GOOD_MIN) bed++;
    if (night && night.morning !== null && night.morning >= SCREEN_MORNING_GOOD_MIN) morning++;
    // semana seg-dom fechada (o domingo fecha): 20% abaixo da anterior, as duas com 5+ dias
    const wd = new Date(`${date}T12:00:00`).getDay();
    const mon = watchMetricAddDays(date, -((wd + 6) % 7));
    const ws = weekSum[mon] || (weekSum[mon] = { s: 0, n: 0 });
    ws.s += min;
    ws.n++;
    if (wd === 0) {
      const pw = weekSum[watchMetricAddDays(mon, -7)];
      if (pw && pw.n >= 5 && ws.n >= 5 && ws.s / ws.n <= (pw.s / pw.n) * 0.8) week++;
    }
    out.push({ date, days: n, good, seq: seqBest, u2h, u1h, lowU, bed, morning, week });
  });
  return out;
}

/* =====================================================================
 * 👿 Boss do Sono (v2.58) · regras puras (tela em TobaHealth/js/boss-sono.js, avisos no
 * routine-alerts.js, XP e troféus no toba-rpg.js, widget no portal-widgets.js). Só leem:
 *   sleepBoss.runs = [{ start: dia em que ACORDA da 1ª noite, from, goal, end?, step?, wake?, need?, adj? }]  (sem end = campanha viva)
 *   v2.67: step = min por nível (ausente = 20), wake/need = hora de acordar e sono escolhidos,
 *   adj = [{ at, goal, step, wake, need }] = meta mudada no meio: vale pros níveis que começam em `at` ou depois.
 *   from/goal = minutos depois do MEIO-DIA (22:30 = 630, 01:00 = 780): assim a meia-noite não quebra a conta.
 * Cada nível dura 7 noites. A hora de deitar adianta SLEEP_BOSS_STEP min por nível vencido, até o goal;
 * perdeu 2 seguidos = o passo cai pra metade. Chegou no goal e venceu = 🛡️ defesa do trono, toda semana.
 * ===================================================================== */
const SLEEP_BOSS_STEP = 20;
const SLEEP_BOSS_STEP_SOFT = 10;
const SLEEP_BOSS_HP = 70;
const SLEEP_BOSS_GRACE = 20;     // min pra pegar no sono depois da hora de deitar
const SLEEP_BOSS_SCRATCH = 45;   // até aqui ainda é raspão
const SLEEP_BOSS_PHONE_WIN = 30; // min antes de dormir em que o celular não pode
const SLEEP_BOSS_PHONE_OK = 180; // s perdoados nessa janela (despertador, uma mensagem)
const SLEEP_BOSS_XP = 100;
const SLEEP_BOSS_XP_DEFEND = 50;
const SLEEP_BOSS_FORMS = [
  { icon: "👺", name: "Goblin do Feed Infinito", hue: 90, lore: "Pequeno, chato e nunca acaba. Igual o feed." },
  { icon: "🧟", name: "Zumbi do Só Mais Um", hue: 200, lore: "Já viu \"só mais um\" 47 vezes hoje." },
  { icon: "🤖", name: "Algoritmo Sussurrante", hue: 300, lore: "Sabe exatamente qual vídeo te segura até 1h." },
  { icon: "👹", name: "Ogro do Autoplay", hue: 330, lore: "Não precisa nem do teu dedo. O próximo já começou." },
  { icon: "🗿", name: "Gárgula da Luz Azul", hue: 25, lore: "Brilha na tua cara no escuro e chama de aconchego." },
  { icon: "🧛", name: "Vampiro do Café das 16h", hue: 260, lore: "Chupa teu sono de canudinho, coado na hora." },
  { icon: "🦅", name: "Harpia da Notificação", hue: 150, lore: "Plim. Plim. Ninguém te chamou, era promoção." },
];
const SLEEP_BOSS_FINAL = { icon: "💀", name: "Lich da Insônia, forma final", hue: 0, lore: "O dono da madrugada. Fraco contra travesseiro." };

// minutos depois do meio-dia -> "22:30"
function sleepBossClock(min) {
  const m = (((Math.round(min) + 720) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// instante (ms) de "min depois do meio-dia" da noite que ACABA em `date`
function sleepBossAt(date, min) {
  return new Date(`${watchMetricAddDays(date, -1)}T12:00:00`).getTime() + min * 60000;
}

/* A noite que acaba em `date`, como { start, end, min }. O relógio parte a noite em pedaços quando a pessoa
 * acorda no meio, e o maior vira o `sleep` e o resto vira cochilo: aqui pedaços com até 1 h entre eles voltam
 * a ser uma noite só. Cochilo de tarde sozinho no dia não é noite (null). */
const SLEEP_BOSS_NIGHT = [420, 1200]; // dormiu entre 19:00 e 08:00
const SLEEP_BOSS_GAP = 60;
const SLEEP_BOSS_MIN_NIGHT = 90;
function sleepPieces(days, iso) {
  const sl = days[iso] && days[iso].sleep;
  return sl ? [sl, ...(Array.isArray(sl.naps) ? sl.naps : [])] : [];
}
// Noites que acabam em `date`, da maior pra menor: [{ start, end, min, parts: [{ x (o pedaço do banco), iso (dia onde mora) }] }]
function sleepNightGroups(days, date) {
  const lo = sleepBossAt(date, SLEEP_BOSS_NIGHT[0]), hi = sleepBossAt(date, SLEEP_BOSS_NIGHT[1]);
  // pedaço que acabou antes da meia-noite mora no dia anterior
  const parts = [watchMetricAddDays(date, -1), date]
    .flatMap((iso) => sleepPieces(days, iso).map((x) => ({ x, iso, start: Number(x && x.start), end: Number(x && x.end), min: Number(x && x.min) || 0 })))
    .filter((p) => p.start >= lo && p.start <= hi && p.end > p.start)
    .sort((a, b) => a.start - b.start);
  const nights = [];
  parts.forEach((p) => {
    const last = nights[nights.length - 1];
    if (last && p.start - last.end <= SLEEP_BOSS_GAP * 60000) { last.end = Math.max(last.end, p.end); last.min += p.min; last.parts.push(p); }
    else nights.push({ start: p.start, end: p.end, min: p.min, parts: [p] });
  });
  return nights.sort((a, b) => b.min - a.min);
}
function sleepBossSleep(healthData, date) {
  const best = sleepNightGroups((healthData && healthData.watch && healthData.watch.days) || {}, date)[0];
  return best && best.min >= SLEEP_BOSS_MIN_NIGHT ? { start: best.start, end: best.end, min: best.min } : null;
}

/* v2.70: a noite INTEIRA pra mostrar (Raio-X e widgets da home), pela mesma conta do Boss do Sono.
 * SÓ LEITURA: devolve um objeto novo no formato de `sleep` e nunca mexe no banco, que segue com os pedaços como
 * o relógio mandou. Noite de um pedaço só = o próprio objeto do banco. Não gravar o que sai daqui. */
function sleepNightOf(days, iso) {
  const own = sleepPieces(days, iso);
  if (!own.length) return null;
  const g = sleepNightGroups(days, iso).find((n) => n.parts.some((p) => p.iso === iso));
  if (!g || g.min < SLEEP_BOSS_MIN_NIGHT) return null;
  // quem dorme de dia: o sono maior segue sendo a noite (o da noite seguinte não entra na comparação)
  const eve = sleepBossAt(watchMetricAddDays(iso, 1), SLEEP_BOSS_NIGHT[0]);
  const inG = new Set(g.parts.map((p) => p.x));
  return own.some((x) => !inG.has(x) && !(Number(x.start) >= eve) && Number(x.min) > g.min) ? null : g;
}
function sleepMergeParts(g) {
  const ps = g.parts;
  const big = ps.reduce((a, p) => (p.min > a.min ? p : a), ps[0]).x;
  const sum = (k) => ps.reduce((a, p) => a + (Number(p.x[k]) || 0), 0);
  const off = (t) => Math.round((t - g.start) / 60000);
  const out = { start: g.start, end: g.end, min: g.min, deep: sum("deep"), light: sum("light"), rem: sum("rem"), awake: sum("awake") };
  // linha do tempo: cada pedaço no seu minuto, e o intervalo entre eles = acordado
  const segs = [];
  const add = (t, o, dur) => {
    const last = segs[segs.length - 1];
    if (dur <= 0) return;
    if (last && last.t === t && o - (last.o + last.dur) <= 1) last.dur = o + dur - last.o;
    else segs.push({ t, o, dur });
  };
  let until = g.start;
  ps.forEach((p) => {
    const gap = Math.round((p.start - until) / 60000);
    if (gap > 0) { out.awake += gap; add("a", off(until), gap); }
    const st = String(p.x.st || "").match(/[adlrs]\d+\.\d+/g);
    if (st) st.forEach((k) => { const [o, dur] = k.slice(1).split(".").map(Number); add(k[0], off(p.start) + o, dur); });
    else add("s", off(p.start), off(p.end) - off(p.start));
    until = Math.max(until, p.end);
  });
  if (ps.some((p) => p.x.st)) out.st = segs.map((x) => `${x.t}${x.o}.${x.dur}`).join(" ");
  // batimento, oxigênio...: cada bloco vai pro minuto certo; pedaço sem série fica em branco
  const bk = Number(big.bk) || Number((ps.find((p) => Number(p.x.bk) > 0) || { x: {} }).x.bk) || 0;
  if (bk) {
    ["hr", "ox", "rr", "tp"].forEach((k) => {
      const from = ps.filter((p) => Number(p.x.bk) === bk && Array.isArray(p.x[k]));
      if (!from.length) return;
      const arr = Array(Math.ceil(off(g.end) / bk)).fill(null);
      from.forEach((p) => p.x[k].forEach((v, i) => { const at = Math.round(off(p.start) / bk) + i; if (v !== null && at < arr.length) arr[at] = v; }));
      out[k] = arr;
    });
    out.bk = bk;
  }
  const lows = ps.map((p) => Number(p.x.hrLow)).filter((v) => v > 0);
  if (lows.length) out.hrLow = Math.min(...lows);
  if (ps.some((p) => p.x.oxLowSec !== undefined)) out.oxLowSec = sum("oxLowSec");
  // nota, eficiência e recuperação do Samsung valem só pro pedaço dele: ficam de fora da noite juntada
  return out;
}
// `d` = o dia do banco (watch.days[iso]); `iso` pode faltar. Sem sono = undefined.
function watchNightSleep(days, d, iso) {
  const s = d && d.sleep;
  if (!s) return undefined;
  const end = Number(s.end);
  if (!iso && end > 0) {
    const near = toIsoDate(new Date(end));
    iso = [near, watchMetricAddDays(near, -1), watchMetricAddDays(near, 1)].find((x) => days[x] === d); // viagem: o fuso pode ter mudado o dia
  }
  if (!iso || !(end > Number(s.start))) return s;
  const g = sleepNightOf(days, iso);
  const next = watchMetricAddDays(iso, 1);
  const after = sleepNightOf(days, next);
  const gone = new Set((after ? after.parts : []).filter((p) => p.iso === iso).map((p) => p.x)); // já é da noite seguinte
  if (!gone.size && (!g || (g.parts.length === 1 && g.parts[0].x === s))) return s;
  const own = sleepPieces(days, iso);
  let rest = own.filter((x) => !gone.has(x));
  let main;
  if (g) {
    const inG = new Set(g.parts.map((p) => p.x));
    main = g.parts.length === 1 ? { ...g.parts[0].x } : sleepMergeParts(g);
    rest = rest.filter((x) => !inG.has(x));
  } else {
    const best = rest.reduce((a, x) => (!a || Number(x.min) > Number(a.min) ? x : a), null);
    if (!best) return undefined;
    main = { ...best };
    rest = rest.filter((x) => x !== best);
  }
  const known = own.slice(1).reduce((a, x) => a + (Number(x.min) || 0), 0);
  const lost = Math.max(0, (Number(s.napMin) || 0) - known); // cochilo antigo sem horário
  const napMin = rest.reduce((a, x) => a + (Number(x.min) || 0), 0) + lost;
  delete main.naps;
  delete main.napMin;
  if (napMin > 0) main.napMin = napMin;
  if (rest.length) main.naps = rest.map((x) => ({ ...x, naps: undefined, napMin: undefined })).sort((a, b) => a.start - b.start);
  return main;
}
// Sono do dia com cochilo, pra 🩻 Nota: nunca menor que o que está no banco (a Nota dá troféu e não pode descer)
function watchSleepTotal(days, d, iso) {
  const of = (s) => (s && Number(s.min) > 0 ? Number(s.min) + (Number(s.napMin) || 0) : 0);
  return Math.max(of(d && d.sleep), of(watchNightSleep(days, d, iso)));
}

// noite de "hoje" = o dia em que vai acordar (até as 5h ainda é a noite de ontem pra hoje)
function sleepBossTonight(now = new Date()) {
  return watchMetricAddDays(toIsoDate(new Date(now.getTime() - 5 * 3600000)), 1);
}

// Uso do celular entre dois instantes: { sec, apps: [{ pkg, sec }] }. null = sem leitura que cubra isso
function calcSleepBossPhone(healthData, from, to) {
  const days = screenMetricDays(healthData);
  const dates = [...new Set([toIsoDate(new Date(from)), toIsoDate(new Date(to))])];
  if (dates.some((d) => !days[d] || typeof days[d].s !== "string")) return null;
  // leitura feita ANTES da noite não prova que largou o celular
  const last = dates[dates.length - 1];
  if (![last, watchMetricAddDays(last, 1), watchMetricAddDays(last, 2)].some((d) => days[d] && Number(days[d].at) >= to)) return null;
  let sec = 0;
  const apps = {};
  dates.forEach((d) => screenDaySessions(days[d], d).forEach((x) => {
    const over = (Math.min(x.end, to) - Math.max(x.start, from)) / 1000;
    if (over <= 0 || !(x.app > 0)) return;
    const used = Math.min(over, x.app);
    sec += used;
    if (x.pkg) apps[x.pkg] = (apps[x.pkg] || 0) + used;
  }));
  return { sec: Math.round(sec), apps: Object.entries(apps).map(([pkg, s]) => ({ pkg, sec: Math.round(s) })).sort((a, b) => b.sec - a.sec) };
}

// Segundos de celular na meia hora antes de dormir. Dia podado (90+ dias) usa o resumo `pb` (screenPrune)
function calcSleepBossPhoneSec(healthData, date) {
  const sl = sleepBossSleep(healthData, date);
  if (!sl) return null;
  const live = calcSleepBossPhone(healthData, Number(sl.start) - SLEEP_BOSS_PHONE_WIN * 60000, Number(sl.start));
  if (live) return live.sec;
  const day = screenMetricDays(healthData)[date];
  return day && Number.isFinite(day.pb) ? day.pb : null;
}

// Dano de uma noite. null = o relógio não mediu
function calcSleepBossNight(healthData, date, target) {
  const sl = sleepBossSleep(healthData, date);
  if (!sl) return null;
  const late = Math.round((Number(sl.start) - sleepBossAt(date, target)) / 60000);
  const bed = late <= SLEEP_BOSS_GRACE ? 10 : late <= SLEEP_BOSS_SCRATCH ? 5 : 0;
  const phoneSec = calcSleepBossPhoneSec(healthData, date);
  const phoneOk = phoneSec === null ? null : phoneSec <= SLEEP_BOSS_PHONE_OK;
  // sem leitura do celular, deitar na hora vale 15 (senão o nível ficava impossível)
  const phone = phoneOk ? 5 : phoneOk === null && bed === 10 ? 5 : 0;
  const crit = Boolean(phoneOk && bed === 10);
  return { date, start: Number(sl.start), min: Number(sl.min) || 0, late, bed, phoneSec, phoneOk, phone, crit, dmg: bed + phone + (crit ? 5 : 0) };
}

function sleepBossRuns(healthData) {
  const sb = healthData && healthData.sleepBoss;
  return (sb && Array.isArray(sb.runs) ? sb.runs : []).filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.start) && Number(r.from) > 0 && Number(r.goal) > 0);
}

/* Campanha inteira: { active, run, current (nível da noite de hoje), weeks, wins, defends, done, tonight }.
 * week = { start, end, level, target, defend, final, form, nights: [{ date, future, night }], dmg, left, won, killDate, status, xp } */
function calcSleepBoss(healthData, now = new Date()) {
  const tonight = sleepBossTonight(now);
  const today = toIsoDate(now);
  const weeks = [];
  const runs = sleepBossRuns(healthData);
  const run = runs.find((r) => !r.end) || null;
  let current = null;
  runs.forEach((r) => {
    const adj = (Array.isArray(r.adj) ? r.adj : []).filter((x) => x && x.at && Number(x.goal) > 0).sort((a, b) => (a.at < b.at ? -1 : 1));
    let hold = Number(r.from), level = 1, fails = 0, start = r.start;
    for (let guard = 0; start <= tonight && (!r.end || start <= r.end) && guard < 1000; guard++) {
      const plan = [...adj].reverse().find((x) => x.at <= start) || r;
      const goal = Number(plan.goal), step = Number(plan.step) > 0 ? Number(plan.step) : SLEEP_BOSS_STEP;
      const defend = hold <= goal;
      const target = defend ? goal : Math.max(goal, hold - (fails >= 2 ? Math.min(step, SLEEP_BOSS_STEP_SOFT) : step));
      const final = target === goal;
      const end = watchMetricAddDays(start, 6);
      const nights = [];
      let dmg = 0, measured = 0, killDate = "";
      for (let i = 0; i < 7; i++) {
        const date = watchMetricAddDays(start, i);
        const night = date <= today && (!r.end || date <= r.end) ? calcSleepBossNight(healthData, date, target) : null;
        if (night) { measured++; dmg += night.dmg; }
        if (dmg >= SLEEP_BOSS_HP && !killDate) killDate = date;
        nights.push({ date, future: date > today, tonight: date === tonight, night });
      }
      const won = dmg >= SLEEP_BOSS_HP;
      const week = {
        run: r, plan, start, end, level, target, defend, final, nights, measured, dmg, won, killDate,
        form: final ? SLEEP_BOSS_FINAL : SLEEP_BOSS_FORMS[(level - 1) % SLEEP_BOSS_FORMS.length],
        left: Math.max(0, SLEEP_BOSS_HP - dmg), status: won ? "won" : end <= today || r.end ? "fled" : "live",
        soft: !defend && fails >= 2, xp: defend ? SLEEP_BOSS_XP_DEFEND : SLEEP_BOSS_XP,
      };
      weeks.push(week);
      if (r === run && tonight >= start && tonight <= end) current = week;
      if (won) { hold = target; fails = 0; if (!defend) level++; }
      else if (measured >= 4) fails++; // semana sem relógio não conta como derrota
      start = watchMetricAddDays(end, 1);
    }
  });
  // `plan` = meta que vale hoje; `next` = mudança marcada pro próximo nível
  const plan = current ? current.plan : run;
  const next = run && current ? (run.adj || []).find((x) => x && x.at > current.start) || null : null;
  return {
    active: Boolean(run), run, plan, next, current, weeks, tonight, today,
    wins: weeks.filter((w) => w.won && !w.defend).length,
    defends: weeks.filter((w) => w.won && w.defend).length,
    done: Boolean(current) && (current.defend || (current.won && current.final)),
  };
}

/* Quanto sono é saudável, pela IDADE (National Sleep Foundation: thensf.org/sleep-duration). Peso, altura e
 * sexo não entram em nenhuma recomendação oficial: não inventar fórmula aqui. Tudo em minutos por noite. */
const SLEEP_HEALTHY = [
  { key: "teen", label: "14 a 17 anos", from: 0, lo: 480, hi: 600 },
  { key: "adult", label: "18 a 64 anos", from: 18, lo: 420, hi: 540 },
  { key: "senior", label: "65 ou mais", from: 65, lo: 420, hi: 480 },
];
function calcSleepHealthy(age, key = "") {
  const n = Number(age);
  return SLEEP_HEALTHY.find((x) => x.key === key) || (n >= 14 ? [...SLEEP_HEALTHY].reverse().find((x) => n >= x.from) : null);
}

/* Como a pessoa dorme HOJE: MÉDIA das últimas 14 noites medidas (nos últimos 30 dias; noite sem relógio fica fora,
 * não vira zero). bed/wake em min depois do meio-dia, `awake` = min na cama sem dormir. null = menos de 3 noites */
function calcSleepBossStats(healthData, today = toIsoDate()) {
  const list = [];
  for (let i = 0; i < 30 && list.length < 14; i++) {
    const date = watchMetricAddDays(today, -i);
    const sl = sleepBossSleep(healthData, date);
    if (!sl) continue;
    const zero = sleepBossAt(date, 0), wd = new Date(`${date}T12:00:00`).getDay();
    list.push({ date, off: wd === 0 || wd === 6, min: sl.min, bed: (sl.start - zero) / 60000, wake: (sl.end - zero) / 60000 });
  }
  if (list.length < 3) return null;
  const avg = (arr, k) => (arr.length ? arr.reduce((t, x) => t + x[k], 0) / arr.length : null);
  const work = list.filter((x) => !x.off), off = list.filter((x) => x.off);
  const min = avg(list, "min"), bed = avg(list, "bed"), wake = avg(list, "wake");
  return {
    list, nights: list.length, min, bed, wake, awake: Math.min(60, Math.max(0, wake - bed - min)),
    work: work.length ? { n: work.length, min: avg(work, "min"), wake: avg(work, "wake") } : null,
    off: off.length ? { n: off.length, min: avg(off, "min"), wake: avg(off, "wake") } : null,
  };
}

const sleepBossTen = (v) => Math.round(v / 10) * 10;

// Hora de dormir = acordar − sono − o tempo que passa acordado na cama
function sleepBossGoal(wake, need, awake = 0) {
  return Math.min(1020, Math.max(480, sleepBossTen(wake - need - awake)));
}

/* Valores que já vêm preenchidos: { stats, healthy, from, wake, need, awake, goal, measured, nights }.
 * Sono: a meta do Raio-X se ela é saudável; senão 7h30 (adulto). Acordar: despertador do Raio-X ou o costume. */
function calcSleepBossSuggest(healthData, today = toIsoDate(), ageKey = "") {
  const stats = calcSleepBossStats(healthData, today);
  const healthy = calcSleepHealthy(healthData && healthData.age, ageKey);
  const g = (healthData && healthData.watch && healthData.watch.goals) || {};
  const wake = Number(g.wakeWk) > 0 && Number(g.wakeWk) < 720 ? Number(g.wakeWk) + 720
    : stats && stats.work && stats.work.n >= 3 ? Math.min(1430, sleepBossTen(stats.work.wake)) : 1140;
  const range = healthy || SLEEP_HEALTHY[1];
  const mine = Number(g.sleepMin) > 0 ? Number(g.sleepMin) : 0;
  const need = mine >= range.lo && mine <= range.hi ? mine : range.lo + 30;
  const awake = stats ? sleepBossTen(stats.awake) : 0;
  const goal = sleepBossGoal(wake, need, awake);
  return { measured: Boolean(stats), nights: stats ? stats.nights : 0, stats, healthy, wake, need, awake, goal, from: stats ? Math.max(goal, sleepBossTen(stats.bed)) : goal + 120 };
}

// Treino previsto se vencer todo nível: [{ level, start, target, sleep }] (sleep = min que dá pra dormir acordando em `wake`)
function calcSleepBossPlan({ from, goal, wake, awake = 0, step = SLEEP_BOSS_STEP }, start) {
  const out = [];
  for (let hold = from; hold > goal && out.length < 100;) {
    hold = Math.max(goal, hold - step);
    out.push({ level: out.length + 1, start: watchMetricAddDays(start, out.length * 7), target: hold, sleep: wake - hold - awake });
  }
  return out;
}

/* Muda a meta sem mexer no que já foi lutado. Sem nenhuma noite medida = troca a campanha no lugar (mesmo começo);
 * senão a meta nova entra no próximo nível. Devolve { run, at } (at = "" quando vale já). */
function sleepBossRetarget(boss, next) {
  const { run, current } = boss;
  const plan = { goal: next.goal, step: next.step, wake: next.wake, need: next.need };
  const fought = boss.weeks.some((w) => w.run === run && w.measured > 0);
  if (!fought) {
    const out = { ...run, ...plan, from: Math.max(next.goal, next.from) };
    delete out.adj;
    return { run: out, at: "" };
  }
  const at = current.measured ? watchMetricAddDays(current.end, 1) : current.start;
  return { run: { ...run, adj: [...(run.adj || []).filter((x) => x && x.at < at), { at, ...plan }] }, at: at > current.start ? at : "" };
}

/* Horários da noite: [{ id, at (ms), icon, title, body }]. Café e treino ficam presos na hora FINAL (regra que não muda toda semana) */
function calcSleepBossRitual(boss) {
  if (!boss || !boss.current) return [];
  const { target } = boss.current;
  const at = (min) => sleepBossAt(boss.tonight, min);
  return [
    { id: "cafe", at: at(Math.max(0, Number(boss.plan.goal) - 600)), icon: "☕", title: "Último café", body: "Depois disso, só descafeinado." },
    { id: "treino", at: at(Number(boss.plan.goal) - 150), icon: "🚴", title: "Treino acabado", body: "Corpo precisa esfriar pra dormir." },
    { id: "celular", at: at(target - SLEEP_BOSS_PHONE_WIN), icon: "📵", title: "Celular longe da cama", body: "Carregando em outro canto. Vale crítico!" },
    { id: "cama", at: at(target), icon: "🛌", title: "Deitar", body: `Tem ${SLEEP_BOSS_GRACE} min pra pegar no sono.` },
  ];
}

const SLEEP_BOSS_ALERTS = [
  { min: -60, title: "{icon} O boss tá chegando", lines: ["Falta 1 h pra deitar. Banho, dente, roupa de amanhã. Bora fechar o dia.", "1 h pra cama ({hora}). Adianta tudo agora e chega na luta descansado."] },
  { min: -SLEEP_BOSS_PHONE_WIN, title: "📵 Larga o celular agora", lines: ["Põe pra carregar longe da cama. É daqui que sai o golpe CRÍTICO.", "O próximo Short é igual ao anterior. Celular fora, travesseiro dentro."] },
  { min: 0, title: "🛌 Hora do golpe: DEITA", lines: ["Se tu tá lendo isso, o {nome} tá ganhando. Apaga essa tela.", "Vai dormir, guerreiro. O {nome} não aguenta travesseiro."] },
];

// Avisos dos próximos dias, no formato do buildRoutineAlerts (routine-alerts.js). Nada depois da hora de deitar.
function sleepBossAlerts(healthData, now = Date.now(), days = 3, url = "") {
  const sb = healthData && healthData.sleepBoss;
  if (!sb || sb.alerts === false) return [];
  const boss = calcSleepBoss(healthData, new Date(now));
  if (!boss.current) return [];
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = watchMetricAddDays(boss.tonight, i);
    // depois do fim do nível usa a mesma hora: a próxima abertura do Toba acerta com o nível novo
    SLEEP_BOSS_ALERTS.forEach((a, level) => {
      const at = sleepBossAt(date, boss.current.target + a.min);
      if (at <= now) return;
      const { form, target } = boss.current;
      const fill = (t) => t.replace("{icon}", form.icon).replace("{nome}", form.name).replace("{hora}", sleepBossClock(target));
      out.push({ key: `sleep-boss|${date}|${level}`, at, title: fill(a.title), body: fill(a.lines[watchMetricDayNum(date) % a.lines.length]), url, taskId: "sleep-boss", date });
    });
  }
  return out;
}
