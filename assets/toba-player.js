/* =====================================================================
 * Toba · Perfil do jogador (XP, nível, streak, conquistas)
 * Um perfil só para o Toba inteiro. Carregue depois do toba-common.js, do
 * TobaHealth/js/health-metrics.js (catálogo, escalas do Hall e kg levantado)
 * do TobaRoutine/js/routine-metrics.js (XP das tarefas, desde v1.41) e do
 * TobaKitchen/js/kitchen-recipes.js (conquistas da cozinha, desde v1.44), do
 * TobaRacing/js/racing-metrics.js e do TobaTurism/js/turism-metrics.js (conquistas
 * da pista e dos rolês, desde v1.56) e do TobaRacing/TobaDrive/js/drive-metrics.js (conquistas
 * do 🧭 Toba Drive, desde v1.67; pode vir em qualquer ponto antes do player):
 *   toba-common.js -> health-metrics.js -> routine-metrics.js -> kitchen-recipes.js
 *     -> racing-metrics.js -> turism-metrics.js -> drive-metrics.js -> toba-player.js
 * Sem routine-metrics.js, kitchen-recipes.js, racing-metrics.js, turism-metrics.js ou drive-metrics.js o
 * cálculo fica "incompleto" (state.ok = false) e
 * nada é comemorado nem gravado, para o XP não oscilar entre as telas.
 *
 * PRINCÍPIO: o XP é CALCULADO, nunca somado.
 * - computePlayer() relê os treinos do TOBA_HEALTH_DB e as tarefas do
 *   TOBA_ROUTINE_DB e devolve XP, nível,
 *   streak, recordes e conquistas. Apagou um treino? O XP dele some junto.
 *   Não existe XP duplicado e o histórico antigo já conta.
 * - O TOBA_PLAYER_DB só guarda o que não dá para calcular:
 *   { v: 1, createdAt: "AAAA-MM-DD",
 *     settings: { weeklyGoal: 1..7 },              // meta do streak (dias de treino por semana)
 *     seen: { xp, level, achievements: [ids] },    // o que já foi comemorado
 *     equipped: { title, avatar, frame, color, bg } } // recompensas escolhidas ("" = automático; bg desde v1.62)
 *   Campo novo: default em createEmptyPlayerDb() E em normalizePlayerDb().
 * - toba_player_prefs: { sound, vibrate } (preferência de tela).
 * - Ids de conquista/recompensa são gravados em seen/equipped: nunca troque.
 *
 * Nas páginas: tobaPlayerCheck({ reason }) depois de gravar algo que vale XP.
 * Ele compara com o "seen", mostra +XP / medalhas / level up e avisa a tela
 * com o evento "toba:player" (detail = estado calculado).
 * ===================================================================== */
const PLAYER_KEY = "TOBA_PLAYER_DB";
const PLAYER_BACKUP_KEY = "TOBA_PLAYER_DB_AUTO_BACKUP";
const PLAYER_PREFS_KEY = "toba_player_prefs";

/* ---------------------------------------------------------------------
 * Regras de XP
 * ------------------------------------------------------------------- */
const PLAYER_XP = {
  workoutBase: 40, // qualquer treino registrado
  perMinute: 1, minutesCap: 90,
  perSet: 3, setsCap: 60, // séries feitas (força / personalizado)
  per10Reps: 1, repsCap: 60, // flexão + abdominal + agachamento
  perKm: 8, kmCap: 80,
  dayCap: 300, // teto de XP de treino por dia (recorde, conquista e streak ficam fora)
  record: 30, recordsPerWorkout: 3,
};
const PLAYER_TIERS = {
  bronze: { name: "Bronze", xp: 50 },
  prata: { name: "Prata", xp: 150 },
  ouro: { name: "Ouro", xp: 400 },
  lenda: { name: "Lendária", xp: 1000 },
  rgb: { name: "🌈 RGB Ultra Rara", xp: 2500 }, // v2.25: só o boss RGB do Toba RPG
};
// Bônus a cada vez que um streak alcança o marco (vale de novo depois de quebrar)
const PLAYER_STREAK_MILESTONES = [
  { days: 7, xp: 100 },
  { days: 30, xp: 300 },
  { days: 100, xp: 1000 },
  { days: 365, xp: 3000 },
];

// XP para ir do nível n para o n+1: 60·n + 3·n², arredondado para dezenas.
function playerXpToNext(level) {
  return Math.round((60 * level + 3 * level * level) / 10) * 10;
}

function playerLevelInfo(xp) {
  let level = 1;
  let start = 0;
  while (level < 999 && xp >= start + playerXpToNext(level)) {
    start += playerXpToNext(level);
    level += 1;
  }
  const need = playerXpToNext(level);
  return { level, start, need, into: xp - start, next: start + need, ratio: Math.min(1, (xp - start) / need) };
}

const PLAYER_LEVEL_TITLES = [
  { min: 1, icon: "🐣", name: "Frango de Academia" },
  { min: 5, icon: "🍗", name: "Frango com Pré-Treino" },
  { min: 10, icon: "🐀", name: "Rato de Academia" },
  { min: 15, icon: "🧱", name: "Shape em Obras" },
  { min: 20, icon: "🎖️", name: "Herói Classe C" },
  { min: 25, icon: "🥉", name: "Herói Classe B" },
  { min: 30, icon: "🥈", name: "Herói Classe A" },
  { min: 40, icon: "🥇", name: "Herói Classe S" },
  { min: 50, icon: "🤖", name: "Discípulo do Careca" },
  { min: 60, icon: "👊", name: "Saitama" },
];

function playerLevelTitle(level) {
  return [...PLAYER_LEVEL_TITLES].reverse().find((t) => level >= t.min) || PLAYER_LEVEL_TITLES[0];
}

const PLAYER_LEVEL_LINES = [
  { below: 5, lines: ["O frango bateu as asinhas! 🐣", "Saiu do ovo. Agora é só não voltar pro sofá.", "Pequeno passo pro frango, grande passo pro shape."] },
  { below: 10, lines: ["O pré-treino bateu. Segura o coração!", "Já dá pra postar foto no espelho da academia.", "A balança começou a te respeitar."] },
  { below: 20, lines: ["A recepção da academia já sabe seu nome.", "Shape em obras: a prefeitura liberou o alvará.", "O personal já anda com medo de você."] },
  { below: 30, lines: ["A Associação de Heróis quer seu currículo.", "Monstros da vizinhança já mudaram de bairro.", "Você virou referência no grupo da família."] },
  { below: 50, lines: ["Classe S. O careca já te segue no Insta.", "As barras dobram só de você olhar.", "Você não treina: você dá manutenção na lenda."] },
  { below: Infinity, lines: ["OK. 👊", "Um soco. Só um. E o shape veio.", "Você ficou careca de tanto treinar? Respeito."] },
];

const PLAYER_XP_LINES = [
  "O shape agradece.",
  "Mais um tijolo no castelo.",
  "O careca aprova.",
  "A barra de XP sentiu.",
  "Isso aí, monstro!",
  "Frango hoje, lenda amanhã.",
];

/* ---------------------------------------------------------------------
 * Conquistas
 * metric(stats) -> número; desbloqueia quando chega em goal.
 * ------------------------------------------------------------------- */
const PLAYER_ACHIEVEMENT_CATS = [
  { id: "treinos", name: "🏋️ Treinos" },
  { id: "peso", name: "💪 Peso levantado" },
  { id: "multidao", name: "🐘 Manadas & multidões" },
  { id: "distancia", name: "🌍 Distância" },
  { id: "energia", name: "🔥 Energia" },
  { id: "raiox", name: "🩻 Raio-X" }, // v2.04: 🏅 Nota do Dia e 🌬️ respirar (só troféu, sem XP por dia)
  { id: "screen", name: "📱 Toba Screen" }, // v2.08: detox do celular (calcScreenTimeline, só troféu)
  { id: "saitama", name: "👊 Saitama" },
  { id: "musculos", name: "🗺️ Mapa de calor" },
  { id: "recordes", name: "📈 Recordes" },
  { id: "streak", name: "🔥 Streak" },
  { id: "pesagem", name: "⚖️ Pesagem" },
  { id: "rotina", name: "✅ Rotina" },
  { id: "jardim", name: "🌱 Garden" }, // v2.54: plantas do Toba Garden (calcGardenPlayer, só troféu)
  { id: "dieta", name: "🍽️ Ozemtoba" }, // v2.59: dia a dia da dieta (calcDietPlayer, só troféu)
  { id: "cozinha", name: "🍳 Cozinha" },
  { id: "pista", name: "🏁 Pista" },
  { id: "roles", name: "🌎 Rolês" },
  { id: "amizade", name: "🤝 Amizade" },
  { id: "rpg", name: "🗡️ Toba RPG" }, // v2.23: bosses da semana (assets/toba-rpg.js, só troféu)
  { id: "sazonal", name: "🎉 Sazonais" },
];

/* ---------------------------------------------------------------------
 * Temporadas (v1.63): as festas do mundo no Toba. Usou o Toba na janela da
 * festa = troféu "Participou do ... AAAA" (cat "sazonal"). Conta qualquer
 * coisa feita no dia (treino, tarefa, receita, abastecida, rolê...) ou só
 * abrir o Toba (playerDb.seasons guarda essa visita). O troféu de qualquer
 * ano libera pra sempre os itens com season: id no 🧱 Personalizar.
 * Troféu de festa que já passou e a pessoa não pegou some do álbum (não
 * pesa no %); os das próximas festas aparecem uns 45 dias antes.
 * Festa com data que muda: Páscoa/Carnaval calculados, as lunares em tabela
 * (ano fora da tabela = sem troféu naquele ano; é só aumentar a tabela).
 * ------------------------------------------------------------------- */
const PLAYER_SEASON_FIRST_YEAR = 2026;
const PLAYER_SEASON_SOON_DAYS = 45;

function playerEasterIso(year) {
  // Algoritmo de Meeus/Jones/Butcher (calendário gregoriano)
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function playerSeasonRange(year, from, to) {
  return [`${year}-${from}`, `${year}-${to || from}`];
}

function playerSeasonFromTable(table, year, before, after) {
  const day = table[year];
  if (!day) return null;
  return [playerAddDays(day, -before), playerAddDays(day, after)];
}

const PLAYER_CHINESE_NY = { 2026: "2026-02-17", 2027: "2027-02-06", 2028: "2028-01-26", 2029: "2029-02-13", 2030: "2030-02-03" };
const PLAYER_DIWALI = { 2026: "2026-11-08", 2027: "2027-10-29", 2028: "2028-10-17", 2029: "2029-11-05", 2030: "2030-10-26" };

// Ordem = ordem no ano. range(ano) => [início, fim] ("AAAA-MM-DD", inclusivo).
const PLAYER_SEASONS = [
  { id: "ano-novo", icon: "🎆", label: "Ano Novo", of: "do Ano Novo", when: "na virada (31/12 a 07/01)", range: (y) => [`${y - 1}-12-31`, `${y}-01-07`], desc: (y) => `Começou ${y} com o Toba aberto. Meta de ano novo que dura mais de uma semana: raridade.` },
  { id: "ano-chines", icon: "🧧", label: "Ano Novo Chinês", of: "do Ano Novo Chinês", when: "no Ano Novo Chinês", range: (y) => playerSeasonFromTable(PLAYER_CHINESE_NY, y, 0, 6), desc: (y) => `Pegou o Ano Novo Chinês de ${y}. Envelope vermelho de XP na conta.` },
  { id: "carnaval", icon: "🎭", label: "Carnaval", of: "do Carnaval", when: "no Carnaval (sexta à Quarta de Cinzas)", range: (y) => { const e = playerEasterIso(y); return [playerAddDays(e, -51), playerAddDays(e, -46)]; }, desc: (y) => `Pulou o Carnaval de ${y} com o Toba no bolso. Bloquinho e shape, os dois.` },
  { id: "pi", icon: "🥧", label: "Dia do Pi", of: "do Dia do Pi", when: "no Dia do Pi (14/03)", range: (y) => playerSeasonRange(y, "03-14"), desc: (y) => `Usou o Toba no 3,14 de ${y}. Nerd, mas monstro.` },
  { id: "st-patrick", icon: "☘️", label: "St. Patrick's", of: "do St. Patrick's", when: "no St. Patrick's (17/03)", range: (y) => playerSeasonRange(y, "03-17"), desc: (y) => `Achou o trevo de 4 folhas no St. Patrick's ${y}. Sorte é treinar.` },
  { id: "pascoa", icon: "🐰", label: "Páscoa", of: "da Páscoa", when: "na semana da Páscoa", range: (y) => { const e = playerEasterIso(y); return [playerAddDays(e, -7), playerAddDays(e, 1)]; }, desc: (y) => `Achou o Toba na Páscoa de ${y}. O ovo de chocolate a gente queima depois.` },
  { id: "terra", icon: "🌱", label: "Dia da Terra", of: "do Dia da Terra", when: "no Dia da Terra (22/04)", range: (y) => playerSeasonRange(y, "04-22"), desc: (y) => `Dia da Terra ${y}. O planeta agradece cada km a pé.` },
  { id: "star-wars", icon: "🛸", label: "May the 4th", of: "do May the 4th", when: "no May the 4th (04/05)", range: (y) => playerSeasonRange(y, "05-04"), desc: (y) => `May the 4th ${y}. Que a força (no supino) esteja com você.` },
  { id: "junina", icon: "🔥", label: "Arraiá", of: "do Arraiá", when: "em junho (Festa Junina)", range: (y) => playerSeasonRange(y, "06-01", "06-30"), desc: (y) => `Passou no Arraiá do Toba ${y}. Quentão liberado, dieta não.` },
  { id: "namorados", icon: "💘", label: "Dia dos Namorados", of: "do Dia dos Namorados", when: "no Dia dos Namorados (12/06)", range: (y) => playerSeasonRange(y, "06-12"), desc: (y) => `Dia dos Namorados ${y} e você aqui. O Toba também te ama.` },
  { id: "rock", icon: "🎸", label: "Dia do Rock", of: "do Dia do Rock", when: "no Dia do Rock (13/07)", range: (y) => playerSeasonRange(y, "07-13"), desc: (y) => `Dia do Rock ${y}. Treino com solo de guitarra conta dobrado (não conta).` },
  { id: "gamer", icon: "🕹️", label: "Dia do Gamer", of: "do Dia do Gamer", when: "no Dia do Gamer (29/08)", range: (y) => playerSeasonRange(y, "08-29"), desc: (y) => `Dia do Gamer ${y}. Você zera a vida real, o Toba é o save.` },
  { id: "oktoberfest", icon: "🥨", label: "Oktoberfest", of: "da Oktoberfest", when: "na Oktoberfest (20/09 a 05/10)", range: (y) => playerSeasonRange(y, "09-20", "10-05"), desc: (y) => `Oktoberfest ${y}. Pretzel na mão, Toba na outra.` },
  { id: "criancas", icon: "🪁", label: "Dia das Crianças", of: "do Dia das Crianças", when: "no Dia das Crianças (12/10)", range: (y) => playerSeasonRange(y, "10-12"), desc: (y) => `Dia das Crianças ${y}. A criança interior quer conquista, e ganhou.` },
  { id: "halloween", icon: "🎃", label: "Halloween", of: "do Halloween", when: "em outubro (Halloween)", range: (y) => playerSeasonRange(y, "10-01", "10-31"), desc: (y) => `Encarou o Halloween do Toba ${y}. Doce ou treino? Os dois, monstro.` },
  { id: "muertos", icon: "💀", label: "Día de Muertos", of: "do Día de Muertos", when: "no Día de Muertos (01 e 02/11)", range: (y) => playerSeasonRange(y, "11-01", "11-02"), desc: (y) => `Día de Muertos ${y}. Os ancestrais viram você treinar e se orgulharam.` },
  { id: "diwali", icon: "🪔", label: "Diwali", of: "do Diwali", when: "no Diwali (festa das luzes)", range: (y) => playerSeasonFromTable(PLAYER_DIWALI, y, 2, 2), desc: (y) => `Acendeu a lamparina no Diwali ${y}. Festa das luzes e do shape.` },
  { id: "natal", icon: "🎄", label: "Natal", of: "do Natal", when: "em dezembro (Natal)", range: (y) => playerSeasonRange(y, "12-01", "12-30"), desc: (y) => `Bateu ponto no Natal do Toba ${y}. O peru que lute.` },
];

// Datas das festas de um ano, calculadas uma vez só (a Páscoa saía de novo pra cada dia do histórico)
const playerSeasonYears = new Map();
function playerSeasonsOfYear(y) {
  let list = playerSeasonYears.get(y);
  if (!list) {
    list = PLAYER_SEASONS.map((season) => ({ season, range: season.range(y) })).filter((x) => x.range);
    playerSeasonYears.set(y, list);
  }
  return list;
}

// Festas que pegam essa data "AAAA-MM-DD": [{ season, year, key, start, end }]
function playerSeasonsOn(iso) {
  const year = Number(String(iso || "").slice(0, 4));
  const hits = [];
  [year, year + 1].forEach((y) => {
    if (y < PLAYER_SEASON_FIRST_YEAR) return;
    playerSeasonsOfYear(y).forEach(({ season, range }) => {
      if (iso >= range[0] && iso <= range[1]) hits.push({ season, year: y, key: `${season.id}-${y}`, start: range[0], end: range[1] });
    });
  });
  return hits;
}

function buildPlayerSeasonAchievements() {
  const lastYear = Math.max(PLAYER_SEASON_FIRST_YEAR, Number(toIsoDate().slice(0, 4)) + 1);
  const list = [];
  for (let year = PLAYER_SEASON_FIRST_YEAR; year <= lastYear; year++) {
    PLAYER_SEASONS.forEach((season) => {
      const range = season.range(year);
      if (!range) return;
      list.push({
        id: `ss-${season.id}-${year}`, cat: "sazonal", tier: "prata", icon: season.icon,
        name: `Participou ${season.of} ${year}`,
        desc: season.desc(year),
        hint: `Use o Toba ${season.when} de ${year}. Vale treino, tarefa ou só passar aqui.`,
        metric: (s) => s[`season-${season.id}-${year}`] || 0, goal: 1,
        season: season.id, year, start: range[0], end: range[1],
      });
    });
  }
  return list;
}

// Troféu de festa aparece se: pegou, a festa tá rolando/vem aí (45 dias), ou o amigo pegou.
function isPlayerSeasonShown(a, today, unlocked) {
  if (!a.season || unlocked) return true;
  return a.end >= today && a.start <= playerAddDays(today, PLAYER_SEASON_SOON_DAYS);
}

// Tamanho do livro de receitas pra conquista "Zerou o livro" (sem kitchen-recipes.js = inalcançável)
const KITCHEN_BOOK_SIZE = typeof KITCHEN_RECIPES !== "undefined" ? KITCHEN_RECIPES.length : Infinity;

const PLAYER_SAITAMA_GOAL = 100 * 365 * 3 * 3; // 100 de cada por dia durante 3 anos

// Nível das conquistas de peso, por id (ver buildPlayerAchievements).
const PLAYER_LIFT_TIERS = {
  "lift-gato": "bronze", "lift-caramelo": "bronze", "lift-pessoa": "bronze", "lift-moto": "bronze",
  "lift-leao": "prata", "lift-piano": "prata", "lift-fusca": "prata", "lift-hipopotamo": "prata", "lift-elefante": "prata",
  "lift-onibus": "ouro", "lift-boeing": "ouro", "lift-liberdade": "ouro", "lift-cristo": "ouro",
  "lift-eiffel": "lenda", "lift-titanic": "lenda",
  // v1.47
  "lift-tanque": "prata", "lift-rodotrem": "prata", "lift-baleia": "prata",
  "lift-a380": "ouro", "lift-747-lotado": "ouro", "lift-falcon9": "ouro", "lift-trem-bala": "ouro",
  "lift-belaz": "ouro", "lift-longa-marcha": "ouro", "lift-baalbek": "ouro",
};

/* Manadas & multidões (v1.47): coleções de coisa pesada. Mesmo número do
 * Hall (kg levantado da vida toda), com o peso de cada item tirado da escala
 * WORKOUT_LIFT_EQUIVALENTS (boi e torcedor têm peso próprio aqui).
 * XP = metade do nível (é o mesmo número que já dá os marcos sozinhos).
 * mystery: bloqueada aparece como ??? (com dica e barra). Ids gravados no
 * seen do perfil: nunca troque. */
const PLAYER_CROWD_XP = { bronze: 25, prata: 75, ouro: 200, lenda: 500 };
const PLAYER_BOI_KG = 500; // boi gordo vivo, ~500 kg
const PLAYER_TORCEDOR_KG = 75;
const PLAYER_MARACANA = 78838; // lugares do Maracanã

function buildPlayerCrowdAchievements() {
  const kg = (id) => WORKOUT_LIFT_EQUIVALENTS.find((item) => item.id === id)?.size || 0;
  const fmt = (value) => (value >= 1000 ? `${Number((value / 1000).toFixed(1)).toLocaleString("pt-BR")} t` : `${value.toLocaleString("pt-BR")} kg`);
  const arca = 2 * ["lift-gato", "lift-caramelo", "lift-leao", "lift-hipopotamo", "lift-elefante", "lift-baleia"].reduce((sum, id) => sum + kg(id), 0);
  const items = [
    { id: "gr-gatos", tier: "bronze", icon: "🐈", name: "Gateiro profissional", count: 50, each: kg("lift-gato"), unit: "gatos", desc: "Uma colônia inteira no colo, e nenhum pediu.", hint: "Miau em escala industrial." },
    { id: "gr-caramelos", tier: "bronze", icon: "🐕", name: "Abrigo de caramelos", count: 100, each: kg("lift-caramelo"), unit: "caramelos", desc: "Adotou todos de uma vez. No supino.", hint: "Patrimônio nacional, no atacado." },
    { id: "gr-leoes", tier: "bronze", icon: "🦁", name: "Bando do Rei Leão", count: 20, each: kg("lift-leao"), unit: "leões", desc: "Hakuna matata pra lombar.", hint: "Juba, rugido e uma savana inteira." },
    { id: "gr-metro", tier: "prata", icon: "🚇", name: "Vagão do metrô às 18h", count: 300, each: kg("lift-pessoa"), unit: "pessoas", desc: "Lotado, abafado e você ainda segurou a porta.", hint: "Hora do rush em São Paulo." },
    { id: "gr-fuscas", tier: "prata", icon: "🚗", name: "Estacionamento de Fuscas", count: 50, each: kg("lift-fusca"), unit: "Fuscas", desc: "Um encontro de antigos inteiro, sem manobrista.", hint: "Um pátio cheio de besouro." },
    { id: "gr-elefantes", tier: "prata", icon: "🐘", name: "Manada de elefantes", count: 10, each: kg("lift-elefante"), unit: "elefantes", desc: "A manada inteira, com tromba e tudo.", hint: "Um monte de bicho de tromba.", title: "🐘 Dono da Manada" },
    { id: "gr-boiada", tier: "ouro", icon: "🐂", name: "Passando a boiada", count: 300, each: PLAYER_BOI_KG, unit: "bois", desc: "Uma boiada inteira. O peão pediu demissão.", hint: "Muuuuita coisa passando." },
    { id: "gr-arca", tier: "ouro", icon: "🛶", name: "Arca de Noé", goalKg: arca, conta: `2 de cada bicho do Hall: gato, caramelo, leão, hipopótamo, elefante e baleia-azul = ${fmt(arca)}`, desc: "Dois de cada. O dilúvio que espere.", hint: "Dois de cada bicho, rumo ao barco.", title: "🛶 Capitão Noé" },
    { id: "gr-baleias", tier: "ouro", icon: "🐳", name: "Família de baleias", count: 5, each: kg("lift-baleia"), unit: "baleias-azuis", desc: "Pai, mãe e três filhotes. Natação nunca mais.", hint: "Uma família do maior bicho do mundo." },
    { id: "gr-onibus", tier: "ouro", icon: "🚌", name: "Garagem de ônibus", count: 50, each: kg("lift-onibus"), unit: "ônibus", desc: "A frota toda. O motorista ficou a pé.", hint: "Uma garagem inteira de busão." },
    { id: "gr-desfile", tier: "ouro", icon: "🪖", name: "Desfile de 7 de Setembro", count: 12, each: kg("lift-tanque"), unit: "tanques Leopard 2", desc: "Os blindados do desfile, em fila indiana, nas suas costas.", hint: "Feriado, Esplanada e esteira de blindado.", title: "🪖 General do Supino" },
    { id: "gr-maracana", tier: "lenda", icon: "🏟️", name: "Maracanã lotado", count: PLAYER_MARACANA, each: PLAYER_TORCEDOR_KG, unit: "torcedores", desc: "O estádio inteiro, com a torcida cantando.", hint: "Uma final inteira de arquibancada.", title: "🏟️ Levanta Arquibancada" },
    { id: "gr-aeroporto", tier: "lenda", icon: "✈️", name: "Pátio de aeroporto", count: 20, each: kg("lift-747-lotado"), unit: "Boeings 747 lotados", desc: "O pátio inteiro de jumbos prontos pra decolar.", hint: "Um pátio cheio de jumbo lotado.", title: "✈️ Controlador de Pátio" },
  ];
  return items.map((item) => {
    const goal = item.goalKg || item.count * item.each;
    const conta = item.conta || `${item.count.toLocaleString("pt-BR")} ${item.unit} × ${fmt(item.each)} = ${fmt(goal)}`;
    return {
      id: item.id, cat: "multidao", tier: item.tier, icon: item.icon, name: item.name, mystery: true,
      desc: `${item.desc} (${conta})`,
      hint: `${item.hint} Some ${fmt(goal)} levantados.`,
      metric: (s) => s.liftKg, goal, xp: PLAYER_CROWD_XP[item.tier], title: item.title,
    };
  });
}

// Bloqueada e escondida (lendária ou secreta): mostra ??? no lugar do nome.
function isPlayerAchievementHidden(a, state) {
  return (a.tier === "lenda" || a.mystery) && !state.unlockedIds.has(a.id);
}

function buildPlayerAchievements() {
  const list = [
    { id: "tr-1", cat: "treinos", tier: "bronze", icon: "🐣", name: "Primeiro passo", desc: "Registrou o primeiro treino. O sofá sentiu sua falta.", hint: "Registre 1 treino.", metric: (s) => s.workouts, goal: 1 },
    { id: "tr-10", cat: "treinos", tier: "bronze", icon: "🔟", name: "Pegou gosto", desc: "10 treinos. Já não é fogo de palha.", hint: "Registre 10 treinos.", metric: (s) => s.workouts, goal: 10 },
    { id: "tr-50", cat: "treinos", tier: "prata", icon: "🎟️", name: "Frequentador assíduo", desc: "50 treinos. A catraca te conhece.", hint: "Registre 50 treinos.", metric: (s) => s.workouts, goal: 50 },
    { id: "tr-100", cat: "treinos", tier: "ouro", icon: "💯", name: "Centenário", desc: "100 treinos. Isso já é estilo de vida.", hint: "Registre 100 treinos.", metric: (s) => s.workouts, goal: 100, title: "💯 Rato Centenário" },
    { id: "tr-250", cat: "treinos", tier: "ouro", icon: "🏛️", name: "Mobília da academia", desc: "250 treinos. Cobram IPTU de você lá.", hint: "Registre 250 treinos.", metric: (s) => s.workouts, goal: 250 },
    { id: "tr-500", cat: "treinos", tier: "lenda", icon: "🗿", name: "Patrimônio da academia", desc: "500 treinos. Tombado pelo patrimônio histórico.", hint: "Registre 500 treinos.", metric: (s) => s.workouts, goal: 500, title: "🗿 Patrimônio Tombado" },
    { id: "tr-tipos", cat: "treinos", tier: "prata", icon: "🎭", name: "Multiatleta", desc: "Fez 4 tipos diferentes de treino. Versátil igual canivete suíço.", hint: "Faça 4 tipos diferentes de treino.", metric: (s) => s.types, goal: 4 },
    { id: "tr-fds", cat: "treinos", tier: "bronze", icon: "📅", name: "Guerreiro de fim de semana", desc: "Treinou no sábado E no domingo. O churrasco esperou.", hint: "Treine no sábado e no domingo da mesma semana.", metric: (s) => s.weekend, goal: 1 },
    // v1.84: alongamento (🧘, pedido no pino do dente) e caminhada com GPS
    { id: "al-1", cat: "treinos", tier: "bronze", icon: "🧘", name: "Elástico de escritório", desc: "Primeiro alongamento. A cadeira gamer sentiu sua falta.", hint: "Faça 1 alongamento (▶ Iniciar treino › 🧘).", metric: (s) => s.stretch, goal: 1 },
    { id: "al-10", cat: "treinos", tier: "prata", icon: "🪢", name: "Borracha escolar", desc: "10 alongamentos. Estica, mas não arrebenta.", hint: "Faça 10 alongamentos.", metric: (s) => s.stretch, goal: 10 },
    { id: "al-30", cat: "treinos", tier: "ouro", icon: "🦒", name: "Homem-elástico", desc: "30 alongamentos. O Senhor Fantástico pediu umas dicas.", hint: "Faça 30 alongamentos.", metric: (s) => s.stretch, goal: 30, title: "🧘 Elástico Lendário" },
    // v1.87: 🏠 treinos em casa (HIIT, Tabata, força, abdômen, sem pulo)
    { id: "tc-1", cat: "treinos", tier: "bronze", icon: "🏠", name: "Academia na sala", desc: "Primeiro treino em casa. O tapete virou tatame.", hint: "Faça 1 treino em casa (▶ Iniciar treino › 🏠).", metric: (s) => s.homeWorkouts, goal: 1 },
    { id: "tc-10", cat: "treinos", tier: "prata", icon: "🛋️", name: "O vizinho de baixo reclamou", desc: "10 treinos em casa. O síndico já sabe seu nome.", hint: "Faça 10 treinos em casa.", metric: (s) => s.homeWorkouts, goal: 10 },
    { id: "tc-30", cat: "treinos", tier: "ouro", icon: "🏡", name: "Personal de si mesmo", desc: "30 treinos em casa. Mensalidade de academia: R$ 0,00.", hint: "Faça 30 treinos em casa.", metric: (s) => s.homeWorkouts, goal: 30, title: "🏠 Rato de Sala" },
    { id: "tc-todos", cat: "treinos", tier: "prata", icon: "🎛️", name: "Cardápio completo", desc: "Fez todos os 5 treinos em casa (HIIT, Tabata, sem pulo, força e abdômen).", hint: "Faça cada um dos 5 treinos em casa pelo menos 1 vez.", metric: (s) => s.homePlans, goal: 5 },
    // v2.06: 🟣 treino com elástico (o dia do puxa, alternando com o Saitama)
    { id: "el-1", cat: "treinos", tier: "bronze", icon: "🪢", name: "Estilingue humano", desc: "Primeiro treino com elástico. As costas acordaram do coma.", hint: "Faça 1 treino com elástico (▶ Iniciar treino › 🏠 › 💪 Força).", metric: (s) => s.elasticWorkouts, goal: 1 },
    { id: "el-10", cat: "treinos", tier: "prata", icon: "🏹", name: "Arqueiro de apê", desc: "10 treinos com elástico. O Killua já foge quando vê a borracha.", hint: "Faça 10 treinos com elástico.", metric: (s) => s.elasticWorkouts, goal: 10 },
    { id: "el-30", cat: "treinos", tier: "ouro", icon: "🦍", name: "Costas de gorila", desc: "30 treinos com elástico. A camiseta M não passa mais no ombro.", hint: "Faça 30 treinos com elástico.", metric: (s) => s.elasticWorkouts, goal: 30, title: "🦍 Costas de Gorila" },
    { id: "el-cores", cat: "treinos", tier: "prata", icon: "🌈", name: "Arco-íris de borracha", desc: "Usou os 4 elásticos do kit (azul, roxo, preto e verde).", hint: "Use cada uma das 4 cores de elástico em algum treino.", metric: (s) => s.elasticBands, goal: 4 },
    { id: "el-todos", cat: "treinos", tier: "bronze", icon: "🎒", name: "Kit completo", desc: "Fez os 4 treinos com elástico (corpo todo, um elástico só, costas e bíceps).", hint: "Faça cada um dos 4 treinos com elástico pelo menos 1 vez.", metric: (s) => s.elasticPlans, goal: 4 },
    { id: "el-alterna", cat: "treinos", tier: "prata", icon: "☯️", name: "Empurra e puxa", desc: "10 vezes um dia de 👊 Saitama colado num dia de 🟣 elástico. Equilíbrio de monge.", hint: "Faça Saitama num dia e elástico no dia seguinte (ou o contrário), 10 vezes.", metric: (s) => s.elasticAlternate, goal: 10 },
    { id: "cm-gps", cat: "distancia", tier: "bronze", icon: "🛰️", name: "Rastreado pelo satélite", desc: "Primeira caminhada gravada com GPS no Toba.", hint: "Grave 1 caminhada/corrida ao vivo com GPS.", metric: (s) => s.gpsWalks, goal: 1 },
    { id: "cm-gps10", cat: "distancia", tier: "prata", icon: "🗺️", name: "Cartógrafo de bairro", desc: "10 rolês com GPS. Já dá pra desenhar o mapa da vila.", hint: "Grave 10 caminhadas/corridas com GPS.", metric: (s) => s.gpsWalks, goal: 10 },
  ];
  // Nível de cada marco fixado por id (desde v1.47): antes era pela posição na
  // lista, e marco novo no meio mudaria o nível (e o XP) das conquistas antigas.
  const liftTitles = { "lift-cristo": "🙌 Abraçador de Cristo", "lift-titanic": "🚢 Rebocador de Titanic" };
  const liftArticles = { "lift-pessoa": "uma", "lift-moto": "uma", "lift-liberdade": "a", "lift-cristo": "o", "lift-eiffel": "a", "lift-titanic": "o", "lift-baleia": "uma", "lift-baalbek": "a" };
  WORKOUT_LIFT_EQUIVALENTS.forEach((item) => list.push({
    id: item.id, cat: "peso", tier: PLAYER_LIFT_TIERS[item.id] || "ouro", icon: item.icon,
    name: `Levantou ${liftArticles[item.id] || "um"} ${item.one}`,
    desc: `${item.note} (${Number(item.size).toLocaleString("pt-BR")} kg no total)`,
    hint: `Some ${Number(item.size).toLocaleString("pt-BR")} kg levantados.`,
    metric: (s) => s.liftKg, goal: item.size, title: liftTitles[item.id],
  }));
  list.push(...buildPlayerCrowdAchievements());
  const kmTier = (i) => (i < 3 ? "bronze" : i < 6 ? "prata" : i < 9 ? "ouro" : "lenda");
  WORKOUT_DISTANCE_DESTINATIONS.forEach((item, i) => list.push({
    id: item.id, cat: "distancia", tier: kmTier(i), icon: item.icon, name: item.label,
    desc: `Você ${item.done}. ${item.note}`,
    hint: `Some ${Number(item.size).toLocaleString("pt-BR")} km (treinos + o dia a dia do relógio).`,
    // v1.91: km dos treinos + km do dia a dia do relógio (só conquista, sem XP)
    metric: (s) => s.km + s.watchKm, goal: item.size,
    title: item.id === "km-mundo" ? "🌍 Magalhães de Tênis" : item.id === "km-lua" ? "🌕 Astronauta de Chinelo" : undefined,
  }));
  // v2.09: 🚴 bike (pedido do Rafa, chegou a bike ergométrica). Os km da bike também somam nos destinos acima.
  list.push(
    { id: "bk-1", cat: "distancia", tier: "bronze", icon: "🚴", name: "Saiu do cabide", desc: "Primeira pedalada com km. A bike deixou de ser varal de roupa!", hint: "Faça 1 treino de bike com os km anotados.", metric: (s) => s.bikeRides, goal: 1 },
    { id: "bk-100", cat: "distancia", tier: "prata", icon: "🚲", name: "Ciclovia da Paulista", desc: "100 km pedalados sem sair do lugar. O Killua e o Gon já nem ligam mais pro barulho.", hint: "Pedale 100 km de bike.", metric: (s) => s.bikeKm, goal: 100 },
    { id: "bk-500", cat: "distancia", tier: "ouro", icon: "⛰️", name: "Serra do Rio do Rastro", desc: "500 km de pedal. As coxas pediram aumento.", hint: "Pedale 500 km de bike.", metric: (s) => s.bikeKm, goal: 500 },
    { id: "bk-3500", cat: "distancia", tier: "lenda", icon: "🇫🇷", name: "Tour de France de pijama", desc: "3.500 km, o tamanho do Tour de France. Sem doping, só café coado.", hint: "Pedale 3.500 km de bike.", metric: (s) => s.bikeKm, goal: 3500, title: "🚴 Pogačar da Sala" },
  );
  list.push(
    { id: "kcal-1k", cat: "energia", tier: "bronze", icon: "🕯️", name: "Fogareiro", desc: "1.000 kcal queimadas. Já dá pra uma pizza (fatia, hein).", hint: "Queime 1.000 kcal.", metric: (s) => s.kcal, goal: 1000 },
    { id: "kcal-10k", cat: "energia", tier: "prata", icon: "🍖", name: "Churrasqueira", desc: "10.000 kcal. A picanha pede licença.", hint: "Queime 10.000 kcal.", metric: (s) => s.kcal, goal: 10000 },
    { id: "kcal-50k", cat: "energia", tier: "ouro", icon: "🏭", name: "Alto-forno", desc: "50.000 kcal. A siderúrgica quer te contratar.", hint: "Queime 50.000 kcal.", metric: (s) => s.kcal, goal: 50000 },
    { id: "kcal-100k", cat: "energia", tier: "lenda", icon: "☢️", name: "Reator nuclear", desc: "100.000 kcal. A Eletrobras está de olho.", hint: "Queime 100.000 kcal.", metric: (s) => s.kcal, goal: 100000, title: "☢️ Reator Humano" },
    // v2.04: 🏅 Nota do Dia do Cloba (calcWatchNotaTimeline, health-metrics.js: só dias fechados) e 🌬️ Respirar 1 min
    { id: "nd-1", cat: "raiox", tier: "bronze", icon: "🏅", name: "Nota de respeito", desc: "Primeiro dia com Nota do Cloba 70+. Sono, passo, fogo e cabeça no lugar.", hint: "Feche um dia com 🏅 Nota do Dia 70+ no 🩻 Raio-X.", metric: (s) => s.notaGood, goal: 1 },
    { id: "nd-7", cat: "raiox", tier: "prata", icon: "🔗", name: "Semana redonda", desc: "7 dias SEGUIDOS com nota 70+. A canetada pode esperar.", hint: "Feche 7 dias seguidos com 🏅 Nota do Dia 70+.", metric: (s) => s.notaSeq, goal: 7 },
    { id: "nd-90", cat: "raiox", tier: "prata", icon: "🌟", name: "Dia de capa de revista", desc: "Um dia com nota 90+. Foto pro Instagram (que tu nem tem).", hint: "Feche um dia com 🏅 Nota do Dia 90+.", metric: (s) => s.notaBest, goal: 90 },
    { id: "nd-50", cat: "raiox", tier: "ouro", icon: "📚", name: "Aluno nota 7", desc: "50 dias com nota 70+. O boletim tá lindo.", hint: "Feche 50 dias com 🏅 Nota do Dia 70+.", metric: (s) => s.notaGood, goal: 50 },
    { id: "nd-30", cat: "raiox", tier: "ouro", icon: "💎", name: "Mês de vitrine", desc: "30 dias seguidos com nota 70+. Isso não é dieta, é vida nova.", hint: "Feche 30 dias seguidos com 🏅 Nota do Dia 70+.", metric: (s) => s.notaSeq, goal: 30, title: "🏅 Nota Dez do Cloba" },
    { id: "nd-100", cat: "raiox", tier: "lenda", icon: "💯", name: "Gabaritou o Cloba", desc: "Nota 100 num dia: dormiu, andou, queimou, ficou zen e treinou. Nunca foi sorte.", hint: "???", metric: (s) => s.notaBest, goal: 100, mystery: true },
    // v2.08: 📱 Toba Screen (calcScreenTimeline, health-metrics.js: só dias fechados, sem XP por dia)
    { id: "sc-1", cat: "screen", tier: "bronze", icon: "📱", name: "Raio-X do dedão", desc: "Primeiro dia inteiro com o tempo de tela medido. O Cloba tá de olho. 👀", hint: "Libere o Acesso ao uso no 📱 Toba Screen e feche um dia.", metric: (s) => s.scrDays, goal: 1 },
    { id: "sc-meta1", cat: "screen", tier: "bronze", icon: "🎯", name: "Dentro da meta", desc: "Fechou um dia dentro da 🎯 meta de tela.", hint: "Feche um dia dentro da 🎯 do 📱 Toba Screen.", metric: (s) => s.scrGood, goal: 1 },
    { id: "sc-mao", cat: "screen", tier: "bronze", icon: "🤚", name: "Mão leve", desc: "Um dia com menos de 30 desbloqueios. O dedão tirou folga.", hint: "Feche um dia com menos de 30 desbloqueios.", metric: (s) => s.scrLowU, goal: 1 },
    { id: "sc-meta7", cat: "screen", tier: "prata", icon: "🔗", name: "Semana no controle", desc: "7 dias SEGUIDOS dentro da meta de tela.", hint: "Feche 7 dias seguidos dentro da 🎯 de tela.", metric: (s) => s.scrSeq, goal: 7 },
    { id: "sc-2h", cat: "screen", tier: "prata", icon: "🌳", name: "Tocou grama", desc: "Um dia inteiro com menos de 2 h de tela. Lá fora tem até passarinho.", hint: "Feche um dia com menos de 2 h de tela.", metric: (s) => s.scrU2h, goal: 1 },
    { id: "sc-cama7", cat: "screen", tier: "prata", icon: "🛏️", name: "Cama é pra dormir", desc: "7 noites largando o celular 30 min+ antes de pegar no sono.", hint: "Largue o celular 30 min antes de dormir (com o sono do relógio no 🩻 Raio-X) em 7 noites.", metric: (s) => s.scrBed, goal: 7 },
    { id: "sc-manha10", cat: "screen", tier: "prata", icon: "☕", name: "Café antes da tela", desc: "10 manhãs com 30 min+ sem celular depois de acordar. A V60 agradece.", hint: "Fique 30 min sem celular depois de acordar em 10 manhãs.", metric: (s) => s.scrMorning, goal: 10 },
    { id: "sc-meta30", cat: "screen", tier: "ouro", icon: "📵", name: "Monge digital", desc: "30 dias SEGUIDOS dentro da meta de tela. Iluminado.", hint: "Feche 30 dias seguidos dentro da 🎯 de tela.", metric: (s) => s.scrSeq, goal: 30, title: "📵 Monge digital" },
    { id: "sc-cama30", cat: "screen", tier: "ouro", icon: "🌙", name: "Noite analógica", desc: "30 noites largando o celular 30 min+ antes de dormir.", hint: "Largue o celular 30 min antes de dormir em 30 noites.", metric: (s) => s.scrBed, goal: 30 },
    { id: "sc-semana", cat: "screen", tier: "ouro", icon: "📉", name: "Semana desintoxicada", desc: "Uma semana (seg a dom) com 20% menos tela que a anterior.", hint: "Feche uma semana com 20% menos tela que a de antes.", metric: (s) => s.scrWeek, goal: 1 },
    { id: "sc-1h", cat: "screen", tier: "lenda", icon: "🧘", name: "Modo Amish", desc: "Um dia inteiro com menos de 1 h de celular. Tu existe mesmo?", hint: "???", metric: (s) => s.scrU1h, goal: 1, mystery: true },
    { id: "rs-1", cat: "raiox", tier: "bronze", icon: "🌬️", name: "Primeiro suspiro", desc: "Fez a respiração guiada de 1 minuto inteira. O stress piscou.", hint: "Faça o 🌬️ Respirar 1 min no 😤 Stress do Raio-X.", metric: (s) => s.breaths, goal: 1 },
    { id: "rs-10", cat: "raiox", tier: "prata", icon: "🫁", name: "Pulmão de monge", desc: "10 respirações guiadas. O trânsito da Marginal nem te pega mais.", hint: "Faça 10 respirações guiadas.", metric: (s) => s.breaths, goal: 10 },
    { id: "rs-50", cat: "raiox", tier: "ouro", icon: "🧘", name: "Dalai Cloba", desc: "50 respirações guiadas. Paz interior nível templo.", hint: "Faça 50 respirações guiadas.", metric: (s) => s.breaths, goal: 50, title: "🧘 Dalai Cloba" },
    { id: "st-fa", cat: "saitama", tier: "bronze", icon: "🥚", name: "Fã do careca", desc: "10 treinos do Saitama. Já pode comprar a capa.", hint: "Faça 10 treinos do Saitama.", metric: (s) => s.saitamaWorkouts, goal: 10 },
    { id: "st-dia", cat: "saitama", tier: "prata", icon: "👊", name: "Dia do careca", desc: "100 flexões, 100 abdominais e 100 agachamentos no mesmo dia.", hint: "Faça 100 de cada no mesmo dia (Saitama).", metric: (s) => s.carecaDay, goal: 1 },
    { id: "st-completo", cat: "saitama", tier: "ouro", icon: "🦲", name: "Careca completo", desc: "100/100/100 e 10 km de caminhada/corrida no mesmo dia. Cadê o cabelo?", hint: "100 de cada + um treino de Caminhada / Corrida somando 10 km, no mesmo dia.", metric: (s) => s.carecaFull, goal: 1, title: "🦲 Careca Honorário" },
    { id: "st-1", cat: "saitama", tier: "bronze", icon: "🌱", name: "1% do careca", desc: "1% das repetições de 3 anos de Saitama.", hint: "Chegue a 1% da meta de 3 anos do Saitama.", metric: (s) => s.saitamaReps, goal: PLAYER_SAITAMA_GOAL * 0.01 },
    { id: "st-10", cat: "saitama", tier: "prata", icon: "🌿", name: "10% do careca", desc: "10% do treino lendário. O careca acenou.", hint: "Chegue a 10% da meta de 3 anos do Saitama.", metric: (s) => s.saitamaReps, goal: PLAYER_SAITAMA_GOAL * 0.1 },
    { id: "st-50", cat: "saitama", tier: "ouro", icon: "🌳", name: "Meio careca", desc: "Metade do treino lendário. Começou a cair o cabelo?", hint: "Chegue a 50% da meta de 3 anos do Saitama.", metric: (s) => s.saitamaReps, goal: PLAYER_SAITAMA_GOAL * 0.5 },
    { id: "st-100", cat: "saitama", tier: "lenda", icon: "🦸", name: "O próprio careca", desc: "Você fez os 3 anos do Saitama. Um soco resolve tudo agora.", hint: "Complete a meta de 3 anos do Saitama.", metric: (s) => s.saitamaReps, goal: PLAYER_SAITAMA_GOAL, title: "👊 O Próprio Careca" },
    { id: "mu-todos", cat: "musculos", tier: "prata", icon: "🗺️", name: "Corpo completo", desc: "Treinou todos os grupos musculares pelo menos uma vez.", hint: "Treine todos os músculos do mapa de calor.", metric: (s) => s.groups, goal: STRENGTH_GROUPS.length },
    { id: "mu-mes", cat: "musculos", tier: "ouro", icon: "🦵", name: "Não pula perna", desc: "Todos os grupos musculares no mesmo mês. Simetria é tudo.", hint: "Treine todos os músculos no mesmo mês.", metric: (s) => s.monthGroups, goal: STRENGTH_GROUPS.length, title: "🦵 Não Pula Perna" },
    { id: "pr-1", cat: "recordes", tier: "bronze", icon: "📈", name: "Superou a si mesmo", desc: "Primeiro recorde pessoal batido.", hint: "Bata um recorde pessoal.", metric: (s) => s.records, goal: 1 },
    { id: "pr-10", cat: "recordes", tier: "prata", icon: "🚀", name: "Viciado em recorde", desc: "10 recordes pessoais. O você de ontem chora.", hint: "Bata 10 recordes pessoais.", metric: (s) => s.records, goal: 10 },
    { id: "pr-50", cat: "recordes", tier: "ouro", icon: "🏆", name: "Máquina de recordes", desc: "50 recordes pessoais. Já pode cobrar ingresso.", hint: "Bata 50 recordes pessoais.", metric: (s) => s.records, goal: 50, title: "📈 Máquina de Recordes" },
    { id: "sk-7", cat: "streak", tier: "bronze", icon: "🔥", name: "Uma semana pegando fogo", desc: "Streak de 7 dias.", hint: "Chegue a um streak de 7 dias.", metric: (s) => s.streakBest, goal: 7 },
    { id: "sk-30", cat: "streak", tier: "prata", icon: "🌋", name: "Um mês de vulcão", desc: "Streak de 30 dias. Hábito criado.", hint: "Chegue a um streak de 30 dias.", metric: (s) => s.streakBest, goal: 30 },
    { id: "sk-100", cat: "streak", tier: "ouro", icon: "☄️", name: "Inquebrável", desc: "Streak de 100 dias. Nem feriado te para.", hint: "Chegue a um streak de 100 dias.", metric: (s) => s.streakBest, goal: 100, title: "🔥 Inquebrável" },
    { id: "sk-365", cat: "streak", tier: "lenda", icon: "🌞", name: "Um ano pegando fogo", desc: "Streak de 365 dias. Você é o sol agora.", hint: "Chegue a um streak de 365 dias.", metric: (s) => s.streakBest, goal: 365, title: "🌞 Um Ano Pegando Fogo" },
    { id: "wi-10", cat: "pesagem", tier: "bronze", icon: "⚖️", name: "Amigo da balança", desc: "10 pesagens registradas.", hint: "Registre 10 pesagens.", metric: (s) => s.weighIns, goal: 10 },
    { id: "wi-50", cat: "pesagem", tier: "prata", icon: "📏", name: "Íntimo da balança", desc: "50 pesagens. Ela já sabe seu signo.", hint: "Registre 50 pesagens.", metric: (s) => s.weighIns, goal: 50 },
    { id: "rt-1", cat: "rotina", tier: "bronze", icon: "🧹", name: "Adulto funcional", desc: "Primeira tarefa da rotina feita. Sua mãe sorriu.", hint: "Marque uma tarefa no Toba Routine.", metric: (s) => s.routineTasks, goal: 1 },
    { id: "rt-50", cat: "rotina", tier: "prata", icon: "🏠", name: "Dono de casa", desc: "50 tarefas feitas. A casa agradece.", hint: "Faça 50 tarefas da rotina.", metric: (s) => s.routineTasks, goal: 50 },
    { id: "rt-250", cat: "rotina", tier: "ouro", icon: "💼", name: "CEO da própria vida", desc: "250 tarefas. Já pode dar palestra de produtividade.", hint: "Faça 250 tarefas da rotina.", metric: (s) => s.routineTasks, goal: 250, title: "💼 CEO da Própria Vida" },
    { id: "rt-monge", cat: "rotina", tier: "prata", icon: "🧘", name: "Monge tibetano", desc: "10 tarefas difíceis feitas. Proatividade nível templo.", hint: "Faça 10 tarefas difíceis.", metric: (s) => s.routineHard, goal: 10 },
    { id: "rt-sono", cat: "rotina", tier: "bronze", icon: "😴", name: "Sono de bebê", desc: "7 dias seguidos dormindo na hora. O travesseiro te ama.", hint: "Faça 7 seguidas uma tarefa de dormir na hora.", metric: (s) => s.routineSleepSeq, goal: 7 },
    { id: "rt-seq7", cat: "rotina", tier: "bronze", icon: "⛓️", name: "Hábito de ferro", desc: "7 vezes seguidas a mesma tarefa.", hint: "Faça 7 vezes seguidas a mesma tarefa.", metric: (s) => s.routineBestSeq, goal: 7 },
    { id: "rt-seq30", cat: "rotina", tier: "ouro", icon: "🔩", name: "Hábito de titânio", desc: "30 vezes seguidas a mesma tarefa. Virou piloto automático.", hint: "Faça 30 vezes seguidas a mesma tarefa.", metric: (s) => s.routineBestSeq, goal: 30 },
    { id: "rt-seq100", cat: "rotina", tier: "lenda", icon: "🛡️", name: "Hábito de vibranium", desc: "100 vezes seguidas. Nem o Thanos te para.", hint: "Faça 100 vezes seguidas a mesma tarefa.", metric: (s) => s.routineBestSeq, goal: 100, title: "🛡️ Inabalável" },
    { id: "rt-perfeito", cat: "rotina", tier: "prata", icon: "✨", name: "Dia perfeito", desc: "Todas as tarefas do dia feitas no dia.", hint: "Faça todas as tarefas de um dia (mínimo 2) no próprio dia.", metric: (s) => s.routinePerfect, goal: 1 },
    { id: "rt-perfeito7", cat: "rotina", tier: "ouro", icon: "🌟", name: "7 dias perfeitos", desc: "Sete dias com tudo feito. Quem é você e o que fez com o preguiçoso?", hint: "Tenha 7 dias perfeitos.", metric: (s) => s.routinePerfect, goal: 7 },
    { id: "tk-1", cat: "rotina", tier: "bronze", icon: "🛠️", name: "Resolvedor", desc: "Primeira task terminada. Saiu do 'um dia eu faço'.", hint: "Termine uma task no Toba Routine.", metric: (s) => s.routineOneoffs, goal: 1 },
    { id: "tk-10", cat: "rotina", tier: "prata", icon: "🧰", name: "Faz-tudo", desc: "10 tasks terminadas. O marido de aluguel tá com medo da concorrência.", hint: "Termine 10 tasks.", metric: (s) => s.routineOneoffs, goal: 10 },
    { id: "tk-grande", cat: "rotina", tier: "prata", icon: "🧱", name: "Pedreiro de fim de semana", desc: "Terminou uma task de 4 horas ou mais. Merece uma cerveja.", hint: "Termine uma task de 4 h ou mais.", metric: (s) => s.routineBigOneoff, goal: 1 },
    { id: "tk-50", cat: "rotina", tier: "ouro", icon: "🏗️", name: "Empreiteiro", desc: "50 tasks terminadas. Já pode abrir CNPJ.", hint: "Termine 50 tasks.", metric: (s) => s.routineOneoffs, goal: 50, title: "🏗️ Empreiteiro" },
    // 🌱 Toba Garden (desde v2.54; números de calcGardenPlayer, lidos do TOBA_ROUTINE_DB.garden)
    { id: "gd-1", cat: "jardim", tier: "bronze", icon: "🌱", name: "Mão na terra", desc: "Primeira planta no Toba Garden. Agora ela depende de você.", hint: "Cadastre uma planta no 🌱 Garden.", metric: (s) => s.gardenPlanted, goal: 1 },
    { id: "gd-5", cat: "jardim", tier: "bronze", icon: "🪴", name: "Cantinho verde", desc: "5 plantas vivas ao mesmo tempo. Já tem cheiro de mato.", hint: "Tenha 5 plantas vivas no Garden.", metric: (s) => s.gardenAlive, goal: 5 },
    { id: "gd-15", cat: "jardim", tier: "prata", icon: "🌿", name: "Selva urbana", desc: "15 plantas vivas. O síndico já desconfia.", hint: "Tenha 15 plantas vivas no Garden.", metric: (s) => s.gardenAlive, goal: 15 },
    { id: "gd-30", cat: "jardim", tier: "ouro", icon: "🌳", name: "Floresta Amazônica", desc: "30 plantas vivas. Teu apê tem clima próprio.", hint: "Tenha 30 plantas vivas no Garden.", metric: (s) => s.gardenAlive, goal: 30, title: "🌳 Guardião da Floresta" },
    { id: "gd-agua10", cat: "jardim", tier: "bronze", icon: "💧", name: "Regador", desc: "10 regas marcadas. Constância de quem ama.", hint: "Marque 10 regas no Garden.", metric: (s) => s.gardenWaters, goal: 10 },
    { id: "gd-agua100", cat: "jardim", tier: "prata", icon: "🚿", name: "Chuva de verão", desc: "100 regas. As plantas já te chamam de São Pedro.", hint: "Marque 100 regas no Garden.", metric: (s) => s.gardenWaters, goal: 100 },
    { id: "gd-agua500", cat: "jardim", tier: "ouro", icon: "🌧️", name: "Senhor das águas", desc: "500 regas. A Sabesp mandou flores.", hint: "Marque 500 regas no Garden.", metric: (s) => s.gardenWaters, goal: 500 },
    { id: "gd-dedo", cat: "jardim", tier: "bronze", icon: "🤚", name: "Dedo verde", desc: "Conferiu a terra 10 vezes antes de regar. Sabedoria de vó.", hint: "Use o 🤚 Conferi 10 vezes.", metric: (s) => s.gardenChecks, goal: 10 },
    { id: "gd-adubo", cat: "jardim", tier: "bronze", icon: "🧪", name: "Primeiro rango", desc: "Primeira adubação. Planta alimentada é planta feliz.", hint: "Marque um 🧪 Adubei no Garden.", metric: (s) => s.gardenFeeds, goal: 1 },
    { id: "gd-adubo50", cat: "jardim", tier: "prata", icon: "🍽️", name: "Chef do adubo", desc: "50 adubações. Restaurante estrelado de planta.", hint: "Marque 50 adubações no Garden.", metric: (s) => s.gardenFeeds, goal: 50 },
    { id: "gd-chorume", cat: "jardim", tier: "prata", icon: "🪣", name: "Chorume power", desc: "10 adubos com chorume da composteira. Lixo virando vida.", hint: "Adube 10 vezes com 🪣 chorume.", metric: (s) => s.gardenChorume, goal: 10 },
    { id: "gd-especies", cat: "jardim", tier: "prata", icon: "📖", name: "Colecionador", desc: "10 espécies diferentes já passaram pelo teu jardim.", hint: "Tenha 10 espécies diferentes do catálogo.", metric: (s) => s.gardenSpecies, goal: 10 },
    { id: "gd-especies25", cat: "jardim", tier: "ouro", icon: "🔬", name: "Botânico", desc: "25 espécies diferentes. Já pode dar aula no Ibirapuera.", hint: "Tenha 25 espécies diferentes do catálogo.", metric: (s) => s.gardenSpecies, goal: 25, title: "🔬 Botânico" },
    { id: "gd-cantos", cat: "jardim", tier: "bronze", icon: "🏠", name: "Casa verde", desc: "Planta em 4 cantos diferentes da casa (cômodos, varanda, ar livre).", hint: "Tenha plantas em 4 cantos diferentes.", metric: (s) => s.gardenSpots, goal: 4 },
    { id: "gd-90", cat: "jardim", tier: "prata", icon: "🎂", name: "Pegou!", desc: "Uma planta viva há 90 dias. Sobreviveu ao período de teste.", hint: "Mantenha uma planta viva por 90 dias.", metric: (s) => s.gardenOldest, goal: 90 },
    { id: "gd-365", cat: "jardim", tier: "lenda", icon: "🌸", name: "Planta veterana", desc: "Uma planta viva há 1 ano. Mais tempo que muito namoro.", hint: "Mantenha uma planta viva por 365 dias.", metric: (s) => s.gardenOldest, goal: 365, title: "🌸 Mão Verde" },
    // 🍽️ Ozemtoba (desde v2.59; números de calcDietPlayer, lidos do TOBA_DIET_DB). Nunca premiar comer menos nem perder peso
    { id: "dt-1", cat: "dieta", tier: "bronze", icon: "🍴", name: "Primeira garfada", desc: "A primeira refeição marcada. Daqui pra frente nada passa batido.", hint: "Toque no 🍴 de uma refeição no Ozemtoba.", metric: (s) => s.dietMeals, goal: 1 },
    { id: "dt-100", cat: "dieta", tier: "prata", icon: "🍛", name: "Bom de garfo", desc: "100 refeições do plano marcadas. O garfo já sabe o caminho.", hint: "Marque 100 refeições do plano.", metric: (s) => s.dietMeals, goal: 100 },
    { id: "dt-conta7", cat: "dieta", tier: "bronze", icon: "🧮", name: "Agora eu sei", desc: "7 dias com tudo anotado. Acabou o sem noção nenhuma.", hint: "Tenha 7 dias com todas as refeições marcadas e nada esperando conta.", metric: (s) => s.dietClosed, goal: 7 },
    { id: "dt-conta30", cat: "dieta", tier: "prata", icon: "🔎", name: "Nada escapa", desc: "30 dias com tudo anotado. Nem farelo passa.", hint: "Tenha 30 dias com todas as refeições marcadas e nada esperando conta.", metric: (s) => s.dietClosed, goal: 30 },
    { id: "dt-regra7", cat: "dieta", tier: "bronze", icon: "🔥", name: "Uma semana na regra", desc: "7 dias seguidos na regra. Pegou no tranco.", hint: "Fique 7 dias seguidos na regra.", metric: (s) => s.dietStreak, goal: 7 },
    { id: "dt-regra30", cat: "dieta", tier: "ouro", icon: "🔥", name: "Ordem na casa", desc: "30 dias seguidos na regra. Virou hábito.", hint: "Fique 30 dias seguidos na regra.", metric: (s) => s.dietStreak, goal: 30 },
    { id: "dt-regra100", cat: "dieta", tier: "lenda", icon: "🌋", name: "Lenda da regra", desc: "100 dias seguidos na regra. Isso já é estilo de vida.", hint: "Fique 100 dias seguidos na regra.", metric: (s) => s.dietStreak, goal: 100 },
    { id: "dt-prot7", cat: "dieta", tier: "bronze", icon: "🥩", name: "Carne no osso", desc: "7 dias batendo a meta de proteína.", hint: "Bata a meta de proteína em 7 dias.", metric: (s) => s.dietProt, goal: 7 },
    { id: "dt-prot30", cat: "dieta", tier: "ouro", icon: "🦍", name: "Monstro da proteína", desc: "30 dias batendo a proteína. O músculo mandou um abraço.", hint: "Bata a meta de proteína em 30 dias.", metric: (s) => s.dietProt, goal: 30 },
    { id: "dt-confesso", cat: "dieta", tier: "prata", icon: "🕵️", name: "Réu confesso", desc: "10 comidas fora do plano anotadas. Honestidade vale mais que perfeição.", hint: "Anote 10 comidas em 🍰 Comi outra coisa.", metric: (s) => s.dietOff, goal: 10 },
    { id: "dt-chef", cat: "dieta", tier: "prata", icon: "🍙", name: "Chef do Toba", desc: "10 pratos salvos. O cardápio da casa é teu.", hint: "Salve 10 pratos em 🥚 Comidas.", metric: (s) => s.dietDishes, goal: 10 },
    { id: "dt-variado", cat: "dieta", tier: "prata", icon: "🌈", name: "Prato colorido", desc: "40 comidas diferentes já passaram pelo teu prato. Enjoar? Nunca.", hint: "Coma 40 comidas diferentes.", metric: (s) => s.dietFoods, goal: 40 },
    // Toba Kitchen (desde v1.44; números de calcKitchenPlayer em kitchen-recipes.js)
    { id: "kt-1", cat: "cozinha", tier: "bronze", icon: "🍳", name: "Adeus, miojo", desc: "Primeira receita do livro feita. O miojo sentiu a traição.", hint: "Faça uma receita do Toba Kitchen.", metric: (s) => s.kitchenCooked, goal: 1 },
    { id: "kt-10", cat: "cozinha", tier: "prata", icon: "👨‍🍳", name: "Cozinheiro de respeito", desc: "10 receitas feitas. A vizinhança já sente o cheiro.", hint: "Faça 10 receitas.", metric: (s) => s.kitchenCooked, goal: 10 },
    { id: "kt-50", cat: "cozinha", tier: "ouro", icon: "🔪", name: "Chef de cozinha", desc: "50 receitas feitas. O Jacquin aprovaria (talvez).", hint: "Faça 50 receitas.", metric: (s) => s.kitchenCooked, goal: 50, title: "👨‍🍳 Chef Toba" },
    { id: "kt-100", cat: "cozinha", tier: "lenda", icon: "🏆", name: "MasterChef Toba", desc: "100 receitas feitas. É uma vergonha pra profissão... dos outros.", hint: "Faça 100 receitas.", metric: (s) => s.kitchenCooked, goal: 100, title: "🏆 MasterChef" },
    { id: "kt-livro", cat: "cozinha", tier: "ouro", icon: "📖", name: "Zerou o livro", desc: "Fez todas as receitas do livro. Receita nova chegou? Tranca de novo até fazer ela também (DLC de comida).", hint: "Faça todas as receitas do Livro de Receitas.", metric: (s) => s.kitchenDistinct, goal: KITCHEN_BOOK_SIZE },
    { id: "kt-tipos", cat: "cozinha", tier: "prata", icon: "🍽️", name: "Cardápio completo", desc: "Já fez café, almoço, lanche, janta e sobremesa.", hint: "Faça uma receita de cada refeição (café, almoço, lanche, janta e sobremesa).", metric: (s) => s.kitchenMeals, goal: 5 },
    { id: "kt-dia", cat: "cozinha", tier: "ouro", icon: "🌞", name: "Rango o dia inteiro", desc: "Café, almoço e janta feitos no mesmo dia. iFood chorou.", hint: "Faça café, almoço e janta no mesmo dia.", metric: (s) => s.kitchenFullDay, goal: 1 },
    { id: "kt-gambiarra", cat: "cozinha", tier: "bronze", icon: "🩹", name: "Gambiarra gourmet", desc: "Fez a receita faltando um ingrediente. Ninguém percebeu (mentira).", hint: "Faça uma receita faltando 1 ingrediente (marcado no 🧺 O que tem aí?).", metric: (s) => s.kitchenImprovised, goal: 1 },
    { id: "kt-gambiarra10", cat: "cozinha", tier: "ouro", icon: "🧪", name: "Cientista maluco", desc: "10 receitas com ingrediente faltando. Isso já é outra receita.", hint: "Faça 10 receitas faltando 1 ingrediente.", metric: (s) => s.kitchenImprovised, goal: 10, title: "🧪 Rei da Gambiarra" },
    { id: "kt-casa", cat: "cozinha", tier: "bronze", icon: "🏠", name: "Prato da casa", desc: "A mesma receita 5 vezes. Já é tradição de família.", hint: "Faça a mesma receita 5 vezes.", metric: (s) => s.kitchenRepeat, goal: 5 },
    { id: "kt-paciencia", cat: "cozinha", tier: "prata", icon: "🫘", name: "Paciência de feijoada", desc: "Fez uma receita de 2 horas ou mais. Mereceu a sesta.", hint: "Faça uma receita de 2 h ou mais.", metric: (s) => s.kitchenLong, goal: 1 },
    { id: "kt-formiga", cat: "cozinha", tier: "bronze", icon: "🐜", name: "Formiga", desc: "5 sobremesas feitas. O dentista mandou um abraço.", hint: "Faça 5 sobremesas.", metric: (s) => s.kitchenSweet, goal: 5 },
    { id: "kt-larica", cat: "cozinha", tier: "bronze", icon: "🌙", name: "Larica da madrugada", desc: "Cozinhou entre meia-noite e 5 da manhã. A geladeira tem câmera.", hint: "Termine uma receita entre 0h e 5h.", metric: (s) => s.kitchenNight, goal: 1 },
    { id: "kt-semana", cat: "cozinha", tier: "prata", icon: "📅", name: "Semana no controle", desc: "7 receitas da programação feitas na mesma semana. Planejou e cumpriu!", hint: "Marque 7 receitas da Programação da Semana como feitas na mesma semana.", metric: (s) => s.kitchenWeekPlan, goal: 7 },
    // 🍦 Sorvetes Ninja CREAMi (v2.18): potes comidos (calcKitchenPlayer, kitchen-recipes.js)
    { id: "kt-ice-1", cat: "cozinha", tier: "bronze", icon: "🥶", name: "Brain freeze", desc: "Primeiro pote da Ninja CREAMi. A testa doeu, mas valeu.", hint: "Coma um pote de sorvete (🍦 Sorvetes no Livro de Receitas).", metric: (s) => s.kitchenIce, goal: 1 },
    { id: "kt-ice-10", cat: "cozinha", tier: "prata", icon: "🍨", name: "Sorveteiro da quebrada", desc: "10 potes batidos. O carrinho de sorvete da esquina tá com medo.", hint: "Coma 10 potes de sorvete.", metric: (s) => s.kitchenIce, goal: 10 },
    { id: "kt-ice-50", cat: "cozinha", tier: "ouro", icon: "🥷", name: "Ninja do freezer", desc: "50 potes. A CREAMi já te chama pelo nome.", hint: "Coma 50 potes de sorvete.", metric: (s) => s.kitchenIce, goal: 50, title: "🥷 Ninja do Sorvete" },
    { id: "kt-ice-sabores", cat: "cozinha", tier: "prata", icon: "🌈", name: "Pote arco-íris", desc: "6 sabores diferentes de sorvete. Baskin Robbins mandou currículo.", hint: "Coma potes de 6 sorvetes diferentes (receitas ou potes teus).", metric: (s) => s.kitchenIceFlavors, goal: 6 },
    { id: "kt-ice-fruta", cat: "cozinha", tier: "bronze", icon: "🍓", name: "Só fruta, juro", desc: "5 sorbets só de fruta. A nutri chorou de alegria.", hint: "Coma 5 potes de sorbet só de fruta.", metric: (s) => s.kitchenIceFruit, goal: 5 },
    { id: "kt-ice-monstro", cat: "cozinha", tier: "prata", icon: "💪", name: "Pote monstro", desc: "Um pote com 50 g de proteína ou mais. Sorvete que conta como treino (quase).", hint: "Coma um pote de sorvete com 50 g de proteína ou mais.", metric: (s) => s.kitchenIceMonster, goal: 1 },
    { id: "kt-ice-semana", cat: "cozinha", tier: "ouro", icon: "🧊", name: "Semana gelada", desc: "5 potes na mesma semana. Isso não é dieta, é estilo de vida.", hint: "Coma 5 potes de sorvete na mesma semana (seg a dom).", metric: (s) => s.kitchenIceWeek, goal: 5 },
    // Toba Racing (desde v1.56; números de calcRacingPlayer em racing-metrics.js)
    { id: "rc-1", cat: "pista", tier: "bronze", icon: "🏁", name: "Pit stop inaugural", desc: "Primeiro abastecimento anotado. A largada foi dada.", hint: "Anote um abastecimento no Toba Racing.", metric: (s) => s.racingFuelings, goal: 1 },
    { id: "rc-10", cat: "pista", tier: "prata", icon: "⛽", name: "O frentista sabe seu nome", desc: "10 abastecimentos anotados. Já ganha bala no caixa.", hint: "Anote 10 abastecimentos.", metric: (s) => s.racingFuelings, goal: 10 },
    { id: "rc-50", cat: "pista", tier: "ouro", icon: "🛢️", name: "Sócio do posto", desc: "50 abastecimentos. Seu nome tá na parede do posto.", hint: "Anote 50 abastecimentos.", metric: (s) => s.racingFuelings, goal: 50 },
    { id: "rc-km1000", cat: "pista", tier: "bronze", icon: "🛣️", name: "Pé na estrada", desc: "1.000 km rodados desde o primeiro abastecimento anotado.", hint: "Rode 1.000 km (pelo odômetro anotado).", metric: (s) => s.racingKm, goal: 1000 },
    { id: "rc-km10000", cat: "pista", tier: "prata", icon: "🚗", name: "Estradeiro", desc: "10.000 km no odômetro do Toba. O banco já tem o formato de você.", hint: "Rode 10.000 km.", metric: (s) => s.racingKm, goal: 10000 },
    { id: "rc-km50000", cat: "pista", tier: "lenda", icon: "🚚", name: "Caminhoneiro honorário", desc: "50.000 km. Já dá pra ter adesivo de Jesus no vidro.", hint: "Rode 50.000 km.", metric: (s) => s.racingKm, goal: 50000, title: "🚚 Rei da Estrada" },
    { id: "rc-medido", cat: "pista", tier: "bronze", icon: "🧮", name: "Cientista do km/l", desc: "Primeiro km/l medido de tanque cheio a tanque cheio.", hint: "Anote dois abastecimentos de tanque cheio.", metric: (s) => s.racingSegments, goal: 1 },
    { id: "rc-medido10", cat: "pista", tier: "prata", icon: "📊", name: "Planilha ambulante", desc: "10 tanques medidos. A Petrobras te consulta.", hint: "Meça 10 tanques (cheio a cheio).", metric: (s) => s.racingSegments, goal: 10 },
    { id: "rc-eco", cat: "pista", tier: "bronze", icon: "🍃", name: "Pé de pluma", desc: "Um tanque 3% melhor que a sua média. O planeta mandou um beijo.", hint: "Faça um tanque com km/l 3% acima da sua média.", metric: (s) => s.racingEco, goal: 1 },
    { id: "rc-eco5", cat: "pista", tier: "ouro", icon: "🧘", name: "Monge do acelerador", desc: "5 tanques de pé leve. Zen até no trânsito da Marginal.", hint: "Faça 5 tanques de pé leve.", metric: (s) => s.racingEco, goal: 5, title: "🧘 Monge do Acelerador" },
    { id: "rc-etanol", cat: "pista", tier: "bronze", icon: "🌽", name: "Movido a milho", desc: "Abasteceu com etanol. O carro virou pamonha.", hint: "Anote um abastecimento de etanol.", metric: (s) => s.racingEthanol, goal: 1 },
    { id: "rc-viagem", cat: "pista", tier: "prata", icon: "🏖️", name: "Bate e volta", desc: "Um tanque só com 500 km ou mais. Pegou estrada, hein!", hint: "Rode 500 km num trecho de tanque cheio a cheio.", metric: (s) => s.racingRoad, goal: 500 },
    { id: "rc-dor", cat: "pista", tier: "bronze", icon: "😭", name: "Doeu no bolso", desc: "Um abastecimento de R$ 300 ou mais. Choro na bomba.", hint: "Anote um abastecimento de R$ 300+.", metric: (s) => s.racingBigFill, goal: 300 },
    // Toba Racing · 🧭 Toba Drive (desde v1.67; números de calcDrivePlayer em drive-metrics.js). Só viagem que chegou conta.
    { id: "dv-1", cat: "pista", tier: "bronze", icon: "🧭", name: "Largada no GPS", desc: "Primeira navegação até o fim no Toba. O Cloba agora é teu copiloto.", hint: "Chegue a um destino pelo 🧭 Toba Drive.", metric: (s) => s.driveArrived, goal: 1 },
    { id: "dv-10", cat: "pista", tier: "prata", icon: "🗺️", name: "GPS de carne e osso", desc: "10 chegadas pelo Toba Drive. Já sabe o caminho, mas liga o Toba por amor.", hint: "Chegue a 10 destinos pelo Toba Drive.", metric: (s) => s.driveArrived, goal: 10 },
    { id: "dv-50", cat: "pista", tier: "ouro", icon: "🛰️", name: "Satélite particular", desc: "50 chegadas. A NASA pediu teu histórico emprestado.", hint: "Chegue a 50 destinos pelo Toba Drive.", metric: (s) => s.driveArrived, goal: 50, title: "🛰️ Satélite do Toba" },
    { id: "dv-km100", cat: "pista", tier: "bronze", icon: "🛣️", name: "Cem conto de asfalto", desc: "100 km navegados com o Toba.", hint: "Some 100 km em viagens que chegaram pelo Toba Drive.", metric: (s) => s.driveKm, goal: 100 },
    { id: "dv-km1000", cat: "pista", tier: "ouro", icon: "🌎", name: "Mil e uma rotas", desc: "1.000 km navegados. O GPS já te chama pelo nome.", hint: "Some 1.000 km navegados.", metric: (s) => s.driveKm, goal: 1000 },
    { id: "dv-tobasten", cat: "pista", tier: "ouro", icon: "⚡", name: "DANDANDAN MAX TOBASTEN", desc: "Rota de 10 min+ feita 10% antes do previsto. O trânsito abriu o mar pra você.", hint: "Chegue 10% antes do previsto numa rota de 10 min ou mais (sem pisar fundo: o Cloba te quer inteiro).", metric: (s) => s.driveTobasten, goal: 1, title: "⚡ Max Tobasten" },
    { id: "dv-tobasten5", cat: "pista", tier: "lenda", icon: "🏆", name: "Tobasten pentacampeão", desc: "5 vezes Max Tobasten. Interlagos tá ligando.", hint: "Faça o Max Tobasten 5 vezes.", metric: (s) => s.driveTobasten, goal: 5 },
    { id: "dv-pontual", cat: "pista", tier: "prata", icon: "⏱️", name: "Relógio suíço", desc: "Chegou certinho no horário previsto (3% pra mais ou pra menos).", hint: "Numa rota de 10 min+, chegue dentro de 3% do previsto.", metric: (s) => s.driveSwiss, goal: 1 },
    { id: "dv-noite", cat: "pista", tier: "bronze", icon: "🌙", name: "Corujão do asfalto", desc: "Navegou saindo entre 22h e 5h. Só você e os gatos na rua.", hint: "Chegue a um destino saindo entre 22h e 5h.", metric: (s) => s.driveNight, goal: 1 },
    // v1.68: modo dirigir ULTRA (ghost race, radar, velocímetro, posto, Places, resumo)
    { id: "dv-ghost", cat: "pista", tier: "prata", icon: "👻", name: "Exorcista", desc: "Bateu o próprio fantasma numa rota repetida. Buuu pra ele!", hint: "Faça uma rota que você já fez (mesma saída e destino) mais rápido que o seu recorde.", metric: (s) => s.driveGhost, goal: 1 },
    { id: "dv-ghost10", cat: "pista", tier: "ouro", icon: "🔦", name: "Caça-fantasmas", desc: "10 fantasmas derrotados. Who you gonna call? Toba!", hint: "Bata o fantasma 10 vezes.", metric: (s) => s.driveGhost, goal: 10, title: "🔦 Caça-fantasmas" },
    { id: "dv-radar10", cat: "pista", tier: "prata", icon: "📸", name: "Sorria, você NÃO foi filmado", desc: "Passou por 10 radares dentro do limite. A prefeitura chorou.", hint: "Passe por 10 radares navegando, sem estourar o limite.", metric: (s) => s.driveRadars, goal: 10 },
    { id: "dv-zen", cat: "pista", tier: "prata", icon: "😇", name: "Pé de anjo", desc: "Viagem de 20 min+ sem passar do limite nenhuma vez.", hint: "Navegue 20 min ou mais sem o velocímetro ficar vermelho.", metric: (s) => s.driveZen, goal: 1 },
    { id: "dv-posto", cat: "pista", tier: "bronze", icon: "⛽", name: "Pit stop guiado", desc: "Foi até um posto pelo ⛽ do Toba Drive. Box, box, box!", hint: "Toque em ⛽ Posto perto no Toba Drive e chegue lá.", metric: (s) => s.driveFuel, goal: 1 },
    { id: "dv-places", cat: "pista", tier: "bronze", icon: "📍", name: "Do mapa pro rolê", desc: "Chegou num lugar do Toba Places navegando pelo Toba.", hint: "Escolha um lugar do Places no Toba Drive e chegue lá.", metric: (s) => s.drivePlaces, goal: 1 },
    { id: "dv-share", cat: "pista", tier: "bronze", icon: "📤", name: "Influencer do asfalto", desc: "Mandou o resumo da viagem pra tropa. Like, compartilha e ativa o sininho.", hint: "No fim de uma viagem, toque em 📤 Tropa.", metric: (s) => s.driveShared, goal: 1 },
    { id: "dv-longa", cat: "pista", tier: "prata", icon: "🏖️", name: "Destino: praia", desc: "Uma viagem só com 80 km ou mais. Desceu a serra!", hint: "Chegue a um destino rodando 80 km+ numa viagem só.", metric: (s) => s.driveLongest, goal: 80 },
    // v1.70: destravam velocímetros (DRIVE_SPEEDOS em drive-metrics.js)
    { id: "dv-noite5", cat: "pista", tier: "prata", icon: "🌃", name: "Underground", desc: "5 navegações saindo entre 22h e 5h. A cidade é tua pista (no limite, piloto).", hint: "Chegue a 5 destinos saindo entre 22h e 5h. Destrava o velocímetro 💜 Underground.", metric: (s) => s.driveNight, goal: 5 },
    { id: "dv-km500", cat: "pista", tier: "prata", icon: "🔵", name: "Nitro no tanque", desc: "500 km navegados com o Toba. O velocímetro ganhou nitro.", hint: "Some 500 km navegados. Destrava o velocímetro 🔵 Nitro.", metric: (s) => s.driveKm, goal: 500 },
    { id: "dv-zen5", cat: "pista", tier: "ouro", icon: "🧘", name: "Motorista de comercial", desc: "5 viagens de 20 min+ sem passar do limite. Dá pra gravar propaganda de seguro.", hint: "Faça 5 viagens de 20 min+ sem o velocímetro ficar vermelho. Destrava o velocímetro ⬛ Fibra de carbono.", metric: (s) => s.driveZen, goal: 5 },
    // Toba Turism · Places (desde v1.56; números de calcTurismPlayer em turism-metrics.js)
    { id: "tu-1", cat: "roles", tier: "bronze", icon: "📍", name: "Caderninho aberto", desc: "Primeiro lugar na lista. O rolê começa no papel.", hint: "Ponha um lugar numa lista do Toba Places.", metric: (s) => s.turismAdded, goal: 1 },
    { id: "tu-listas", cat: "roles", tier: "bronze", icon: "🗂️", name: "Organizado do rolê", desc: "5 listas criadas. Café, bar, parque... tem lista pra tudo.", hint: "Crie 5 listas no Toba Places.", metric: (s) => s.turismLists, goal: 5 },
    { id: "tu-50", cat: "roles", tier: "prata", icon: "📚", name: "Guia Michelin de bolso", desc: "50 lugares anotados. Nunca mais \"não sei o que fazer no fds\".", hint: "Anote 50 lugares.", metric: (s) => s.turismAdded, goal: 50 },
    { id: "tu-fui", cat: "roles", tier: "bronze", icon: "✅", name: "Saiu de casa!", desc: "Foi no primeiro lugar da lista. O sofá ficou com ciúmes.", hint: "Marque um lugar como ✅ Fui.", metric: (s) => s.turismVisits, goal: 1 },
    { id: "tu-fui10", cat: "roles", tier: "prata", icon: "🧭", name: "Rolezeiro", desc: "10 lugares visitados. Já é figurinha carimbada.", hint: "Visite 10 lugares das listas.", metric: (s) => s.turismVisits, goal: 10 },
    { id: "tu-fui50", cat: "roles", tier: "ouro", icon: "🌎", name: "Embaixador do rolê", desc: "50 lugares visitados. Os garçons já te cumprimentam.", hint: "Visite 50 lugares.", metric: (s) => s.turismVisits, goal: 50, title: "🌎 Rei do Rolê" },
    { id: "tu-fui100", cat: "roles", tier: "lenda", icon: "🗺️", name: "Atlas humano", desc: "100 lugares visitados. O Google Maps pede dica pra você.", hint: "Visite 100 lugares.", metric: (s) => s.turismVisits, goal: 100, title: "🗺️ Atlas Humano" },
    { id: "tu-top", cat: "roles", tier: "prata", icon: "🔥", name: "Caçador de joias", desc: "5 lugares nota 🔥 Top demais. Faro de ouro.", hint: "Dê 🔥 Top demais pra 5 lugares.", metric: (s) => s.turismTop, goal: 5 },
    { id: "tu-cilada", cat: "roles", tier: "bronze", icon: "💩", name: "Cilada, Bino!", desc: "Foi num lugar que nem valia. Faz parte da jornada.", hint: "Dê 💩 Nem vale pra um lugar.", metric: (s) => s.turismNem, goal: 1 },
    { id: "tu-maratona", cat: "roles", tier: "prata", icon: "🏃", name: "Maratona de rolê", desc: "3 lugares da lista no mesmo dia. Que disposição!", hint: "Visite 3 lugares no mesmo dia.", metric: (s) => s.turismSameDay, goal: 3 },
    { id: "tu-cidades", cat: "roles", tier: "ouro", icon: "✈️", name: "Turista de verdade", desc: "Visitou lugares de listas de 3 cidades diferentes.", hint: "Visite lugares em 3 cidades (pela cidade da lista).", metric: (s) => s.turismCities, goal: 3 },
    { id: "tu-zerou", cat: "roles", tier: "ouro", icon: "🏆", name: "Zerou a lista", desc: "Visitou todos os lugares de uma lista com 5 ou mais. Platina!", hint: "Visite todos os lugares de uma lista (com 5+ lugares).", metric: (s) => s.turismZerou, goal: 1 },
    { id: "tu-tipos", cat: "roles", tier: "ouro", icon: "🍱", name: "Paladar sem fronteiras", desc: "Visitou 10 tipos diferentes de lugar (italiana, japa, parque...).", hint: "Visite lugares de 10 tipos diferentes (escolha o tipo no lugar).", metric: (s) => s.turismKinds, goal: 10 },
    { id: "tu-fregues", cat: "roles", tier: "prata", icon: "🔁", name: "Freguês", desc: "10 lugares que você iria de novo. Já tem os seus cantinhos.", hint: "Marque 🔁 Iria de novo em 10 lugares.", metric: (s) => s.turismAgain, goal: 10 },
    { id: "tu-garimpo", cat: "roles", tier: "bronze", icon: "🤑", name: "Garimpeiro", desc: "5 lugares que valeram cada real. Bom e barato existe!", hint: "Marque 🤑 Valeu cada real em 5 lugares.", metric: (s) => s.turismValue, goal: 5 },
    // Toba dos amigos (desde v1.61; números de calcSocialPlayer, lidos do toba_social_state)
    { id: "am-vitrine", cat: "amizade", tier: "bronze", icon: "🪟", name: "Vitrine aberta", desc: "Escolheu teu @ e abriu o Toba pra tropa. Agora não tem mais como esconder o shape.", hint: "Ligue o Toba social em 🤝 Toba dos amigos.", metric: (s) => s.socialOn, goal: 1 },
    { id: "am-1", cat: "amizade", tier: "bronze", icon: "🤝", name: "Primeiro parça", desc: "Primeiro amigo no Toba. Sozinho ninguém levanta um Titanic.", hint: "Tenha 1 amigo no Toba dos amigos.", metric: (s) => s.socialFriends, goal: 1 },
    { id: "am-3", cat: "amizade", tier: "prata", icon: "👥", name: "Tropa formada", desc: "3 amigos no Toba. Já dá pra montar o trio da bancada.", hint: "Tenha 3 amigos no Toba.", metric: (s) => s.socialFriends, goal: 3 },
    { id: "am-5", cat: "amizade", tier: "ouro", icon: "🚐", name: "Bonde do Toba", desc: "5 amigos no Toba. A van da tropa lotou.", hint: "Tenha 5 amigos no Toba.", metric: (s) => s.socialFriends, goal: 5, title: "🚐 Dono do Bonde" },
    { id: "am-10", cat: "amizade", tier: "lenda", icon: "🏟️", name: "Tobalândia", desc: "10 amigos no Toba. Isso já é uma torcida organizada.", hint: "Tenha 10 amigos no Toba.", metric: (s) => s.socialFriends, goal: 10, title: "🏟️ Presidente da Torcida" },
    { id: "am-duelo", cat: "amizade", tier: "bronze", icon: "⚔️", name: "X1 marcado", desc: "Abriu o comparador contra um amigo de verdade. Que vença o mais monstro.", hint: "Compare teus troféus com um amigo.", metric: (s) => s.socialDuels, goal: 1 },
    { id: "am-placar", cat: "amizade", tier: "prata", icon: "👑", name: "Amassou no placar", desc: "Ganhou o placar do 📊 Duelo contra um amigo. Pode printar e mandar no grupo.", hint: "Ganhe o placar do Duelo contra um amigo.", metric: (s) => s.socialBeat, goal: 1 },
    { id: "am-placar3", cat: "amizade", tier: "ouro", icon: "🦁", name: "Rei da tropa", desc: "Ganhou o placar contra 3 amigos diferentes. Nunca foi sorte.", hint: "Ganhe o placar do Duelo contra 3 amigos diferentes.", metric: (s) => s.socialBeat, goal: 3, title: "🦁 Rei da Tropa" },
    { id: "am-fantasma", cat: "amizade", tier: "bronze", icon: "👻", name: "Caça-fantasma", desc: "Adicionou o Cloba fantasma 👻 e encarou o X1. Ele copia teu Toba, mas o shape é de mentira.", hint: "Adicione o Cloba fantasma no Toba dos amigos.", metric: (s) => s.socialGhost, goal: 1, mystery: true },
  );
  return list;
}

// v2.23: RPG_ACHIEVEMENTS vem do assets/toba-rpg.js (carregado antes deste arquivo)
const PLAYER_ACHIEVEMENTS = [
  ...buildPlayerAchievements(),
  ...(typeof RPG_ACHIEVEMENTS !== "undefined" ? RPG_ACHIEVEMENTS : []),
  ...buildPlayerSeasonAchievements(),
];

/* ---------------------------------------------------------------------
 * Recompensas (só visuais). Liberadas por nível ou por conquista.
 * ------------------------------------------------------------------- */
// Ordem = ordem na tela do 🧱 Personalizar. Ids gravados em equipped: nunca troque.
// extra: true (v1.62) = liberado por nível, mas o "automático" não troca pra ele.
const PLAYER_AVATARS = [
  { id: "pintinho", icon: "🐣", level: 1 },
  { id: "macaco", icon: "🐒", level: 3, extra: true },
  { id: "frango", icon: "🐔", level: 5 },
  { id: "sapo", icon: "🐸", level: 7, extra: true },
  { id: "rato", icon: "🐀", level: 10 },
  { id: "pinguim", icon: "🐧", level: 12, extra: true },
  { id: "lontra", icon: "🦦", level: 15, extra: true },
  { id: "urso", icon: "🐻", level: 18, extra: true },
  { id: "gorila", icon: "🦍", level: 20 },
  { id: "tubarao", icon: "🦈", level: 25, extra: true },
  { id: "heroi", icon: "🦸", level: 30 },
  { id: "ninja", icon: "🥷", level: 35, extra: true },
  { id: "dragao", icon: "🐉", level: 40, extra: true },
  { id: "alien", icon: "👽", level: 45, extra: true },
  { id: "robo", icon: "🤖", level: 50 },
  { id: "unicornio", icon: "🦄", level: 55, extra: true },
  { id: "soco", icon: "👊", level: 60 },
  { id: "rei", icon: "👑", level: 75, extra: true },
  { id: "gato", icon: "🐈", achievement: "lift-gato" },
  { id: "caramelo", icon: "🐕", achievement: "lift-caramelo" },
  { id: "leao", icon: "🦁", achievement: "lift-leao" },
  { id: "elefante", icon: "🐘", achievement: "lift-elefante" },
  { id: "baleia", icon: "🐋", achievement: "lift-baleia" },
  { id: "foguete", icon: "🚀", achievement: "lift-falcon9" },
  { id: "navio", icon: "🚢", achievement: "lift-titanic" },
  { id: "boi", icon: "🐂", achievement: "gr-boiada" },
  { id: "planeta", icon: "🌍", achievement: "km-mundo" },
  { id: "foguinho", icon: "🔥", achievement: "sk-7" },
  { id: "vulcao", icon: "🌋", achievement: "sk-30" },
  { id: "careca", icon: "🦲", achievement: "st-completo" },
  { id: "cerebro", icon: "🧠", achievement: "pr-10" },
  { id: "monge", icon: "🧘", achievement: "rt-monge" },
  { id: "chef", icon: "🧑‍🍳", achievement: "kt-10" },
  { id: "pizza", icon: "🍕", achievement: "kt-larica" },
  { id: "piloto", icon: "🏎️", achievement: "rc-10" },
  { id: "milho", icon: "🌽", achievement: "rc-etanol" },
  { id: "raio", icon: "⚡", achievement: "dv-tobasten" },
  { id: "ovni", icon: "🛸", achievement: "dv-50" },
  { id: "bussola", icon: "🧭", achievement: "tu-fui10" },
  { id: "parca", icon: "🤜", achievement: "am-3" },
  { id: "trofeu", icon: "🏆", achievement: "am-placar" },
  { id: "fantasma", icon: "👻", achievement: "am-fantasma" },
  // 🗡️ Toba RPG (v2.23): loot dos bosses da semana (conquistas rpg-* do toba-rpg.js)
  { id: "rpg-golem", icon: "🗿", achievement: "rpg-b-golem" },
  { id: "rpg-dragao", icon: "🐲", achievement: "rpg-b-dragao" },
  { id: "rpg-kraken", icon: "🦑", achievement: "rpg-b-kraken" },
  { id: "rpg-lich", icon: "💀", achievement: "rpg-b-lich" },
  { id: "rpg-hidra", icon: "🐍", achievement: "rpg-b-hidra" },
  { id: "rpg-goblin", icon: "👺", achievement: "rpg-b-goblin" },
  { id: "rpg-espada", icon: "🗡️", achievement: "rpg-10" },
  { id: "rpg-coroa", icon: "🫅", achievement: "rpg-52" },
  { id: "rpg-rgb", icon: "🌈", achievement: "rpg-rgb" },
  { id: "rpg-capa", icon: "💎", achievement: "rpg-99" }, // v2.26
  { id: "rpg-arcoiris", icon: "🌠", achievement: "rpg-zoo-rgb" }, // v2.26
  // Sazonais (v1.63): liberam com o troféu "Participou do ..." de qualquer ano
  { id: "festeiro", icon: "🥳", season: "ano-novo" },
  { id: "champanhe", icon: "🍾", season: "ano-novo" },
  { id: "envelope", icon: "🧧", season: "ano-chines" },
  { id: "lanterna", icon: "🏮", season: "ano-chines" },
  { id: "mascara", icon: "🎭", season: "carnaval" },
  { id: "tamborim", icon: "🥁", season: "carnaval" },
  { id: "torta", icon: "🥧", season: "pi" },
  { id: "trevo", icon: "🍀", season: "st-patrick" },
  { id: "coelho", icon: "🐰", season: "pascoa" },
  { id: "ovo", icon: "🥚", season: "pascoa" },
  { id: "arvore", icon: "🌳", season: "terra" },
  { id: "disco-voador", icon: "🛸", season: "star-wars" },
  { id: "caipira", icon: "🤠", season: "junina" },
  { id: "pescaria", icon: "🎣", season: "junina" },
  { id: "cupido", icon: "💘", season: "namorados" },
  { id: "guitarra", icon: "🎸", season: "rock" },
  { id: "fliperama", icon: "🕹️", season: "gamer" },
  { id: "pretzel", icon: "🥨", season: "oktoberfest" },
  { id: "pipa", icon: "🪁", season: "criancas" },
  { id: "ursinho", icon: "🧸", season: "criancas" },
  { id: "abobora", icon: "🎃", season: "halloween" },
  { id: "morcego", icon: "🦇", season: "halloween" },
  { id: "vampiro", icon: "🧛", season: "halloween" },
  { id: "caveira", icon: "💀", season: "muertos" },
  { id: "lamparina", icon: "🪔", season: "diwali" },
  { id: "noel", icon: "🎅", season: "natal" },
  { id: "boneco-neve", icon: "⛄", season: "natal" },
  { id: "rena", icon: "🦌", season: "natal" },
];
const PLAYER_FRAMES = [
  { id: "simples", name: "Simples", level: 1 },
  { id: "bronze", name: "Bronze", level: 5 },
  { id: "neon", name: "Neon", level: 10, extra: true },
  { id: "prata", name: "Prata", level: 15 },
  { id: "esmeralda", name: "Esmeralda", level: 20, extra: true },
  { id: "ouro", name: "Ouro", level: 25 },
  { id: "rubi", name: "Rubi", level: 30, extra: true },
  { id: "diamante", name: "Diamante", level: 40 },
  { id: "galaxia", name: "Galáxia", level: 45, extra: true },
  { id: "chamas", name: "Em chamas", level: 50 },
  { id: "rgb", name: "Gamer RGB", level: 55, extra: true },
  { id: "lendaria", name: "Lendária", level: 60, extra: true },
  { id: "brasa", name: "Brasa", achievement: "sk-100" },
  { id: "arquibancada", name: "Arquibancada", achievement: "gr-maracana" },
  { id: "zen", name: "Zen", achievement: "rt-seq30" },
  { id: "toalha", name: "Toalha de mesa", achievement: "kt-50" },
  { id: "bandeirada", name: "Bandeirada", achievement: "rc-50" },
  { id: "passaporte", name: "Passaporte", achievement: "tu-fui50" },
  { id: "tropa", name: "Tropa", achievement: "am-5" },
  { id: "ectoplasma", name: "Ectoplasma", achievement: "am-fantasma" },
  { id: "fogos", name: "Fogos", season: "ano-novo" },
  { id: "confete", name: "Confete", season: "carnaval" },
  { id: "casca-de-ovo", name: "Ovo de Páscoa", season: "pascoa" },
  { id: "sabre", name: "Sabre de luz", season: "star-wars" },
  { id: "bandeirinhas", name: "Bandeirinhas", season: "junina" },
  { id: "teia", name: "Teia de aranha", season: "halloween" },
  { id: "cempasuchil", name: "Cempasúchil", season: "muertos" },
  { id: "pisca-pisca", name: "Pisca-pisca", season: "natal" },
];
// Cor = selo do nível e o aro da moldura Simples. Gradiente pede "badge" (cor
// sólida pra quem ainda está numa versão antiga) e só usa hex + "Ndeg".
const PLAYER_COLORS = [
  { id: "azul", name: "Azul", color: "#58a6ff", level: 1 },
  { id: "verde", name: "Verde", color: "#3fb950", level: 3 },
  { id: "ciano", name: "Ciano", color: "#39d0d8", level: 6, extra: true },
  { id: "laranja", name: "Laranja", color: "#f0883e", level: 8, extra: true },
  { id: "roxo", name: "Roxo", color: "#bc8cff", level: 10 },
  { id: "lima", name: "Lima", color: "#a3e635", level: 12, extra: true },
  { id: "coral", name: "Coral", color: "#ff7b72", level: 15 },
  { id: "dourado", name: "Dourado", color: "#e3b341", level: 20 },
  { id: "gelo", name: "Gelo", color: "#e6edf3", level: 25, extra: true },
  { id: "rosa", name: "Rosa", color: "#f778ba", level: 30 },
  { id: "vermelho", name: "Vermelho", color: "#f85149", level: 35, extra: true },
  { id: "por-do-sol", name: "Pôr do sol", color: "linear-gradient(135deg,#f85149,#f0883e,#e3b341)", badge: "#f0883e", level: 38, extra: true },
  { id: "oceano", name: "Oceano", color: "linear-gradient(135deg,#1f6feb,#39d0d8)", badge: "#39d0d8", level: 42, extra: true },
  { id: "arcoiris", name: "Arco-íris", color: "linear-gradient(90deg,#f85149,#e3b341,#3fb950,#58a6ff,#bc8cff)", badge: "#bc8cff", level: 45 },
  { id: "vaporwave", name: "Vaporwave", color: "linear-gradient(135deg,#f778ba,#bc8cff,#58a6ff)", badge: "#f778ba", level: 52, extra: true },
  { id: "ouro-branco", name: "Ouro branco", color: "linear-gradient(135deg,#fff8c5,#e3b341,#f0f6fc)", badge: "#e3b341", level: 60, extra: true },
  { id: "brasil", name: "Brasil", color: "linear-gradient(135deg,#2ea043,#e3b341,#1f6feb)", badge: "#2ea043", achievement: "gr-maracana" },
  { id: "matrix", name: "Matrix", color: "linear-gradient(180deg,#56d364,#0f5323)", badge: "#56d364", achievement: "pr-50" },
  { id: "ecto", name: "Ecto", color: "linear-gradient(135deg,#a5f3fc,#7ee787)", badge: "#7ee787", achievement: "am-fantasma" },
  { id: "champanhe", name: "Champanhe", color: "linear-gradient(135deg,#fff8c5,#e3b341,#f0f6fc)", badge: "#e3b341", season: "ano-novo" },
  { id: "lanterna", name: "Lanterna", color: "linear-gradient(135deg,#f85149,#e3b341)", badge: "#f85149", season: "ano-chines" },
  { id: "sapucai", name: "Sapucaí", color: "linear-gradient(90deg,#f778ba,#e3b341,#3fb950,#39d0d8)", badge: "#f778ba", season: "carnaval" },
  { id: "trevo", name: "Trevo", color: "linear-gradient(135deg,#7ee787,#1a7f37)", badge: "#3fb950", season: "st-patrick" },
  { id: "chocolate", name: "Chocolate", color: "linear-gradient(135deg,#d4a373,#7f4f24)", badge: "#b5835a", season: "pascoa" },
  { id: "paixao", name: "Paixão", color: "linear-gradient(135deg,#f778ba,#f85149)", badge: "#f778ba", season: "namorados" },
  { id: "quentao", name: "Quentão", color: "linear-gradient(135deg,#e3b341,#f0883e,#da3633)", badge: "#f0883e", season: "junina" },
  { id: "abobora", name: "Abóbora", color: "linear-gradient(135deg,#f0883e,#8957e5)", badge: "#f0883e", season: "halloween" },
  { id: "diwali", name: "Diwali", color: "linear-gradient(135deg,#e3b341,#db61a2)", badge: "#e3b341", season: "diwali" },
  { id: "natal", name: "Natal", color: "linear-gradient(135deg,#f85149,#f0f6fc,#2ea043)", badge: "#f85149", season: "natal" },
];
// Fundo do círculo do avatar (desde v1.62). "ultimate" = vitrine da ULTIMATE EDITION.
// O desenho de cada um fica em toba-player.css (.tp-bg-<id>).
const PLAYER_BGS = [
  { id: "padrao", name: "Padrão", level: 1 },
  { id: "noite", name: "Noite", level: 4 },
  { id: "floresta", name: "Floresta", level: 8 },
  { id: "vinho", name: "Vinho", level: 12 },
  { id: "por-do-sol", name: "Pôr do sol", level: 18 },
  { id: "oceano", name: "Oceano", level: 22 },
  { id: "menta", name: "Menta", level: 28 },
  { id: "uva", name: "Uva", level: 32 },
  { id: "lava", name: "Lava", level: 38 },
  { id: "aurora", name: "Aurora", level: 45, ultimate: true },
  { id: "galaxia", name: "Galáxia", level: 52, ultimate: true },
  { id: "ouro-liquido", name: "Ouro líquido", level: 60, ultimate: true },
  { id: "estrada", name: "Estrada", achievement: "rc-km10000" },
  { id: "praia", name: "Praia", achievement: "tu-fui50" },
  { id: "toalha", name: "Piquenique", achievement: "kt-50" },
  { id: "maracana", name: "Maracanã", achievement: "gr-maracana" },
  { id: "ecto", name: "Ectoplasma", achievement: "am-fantasma", ultimate: true },
  { id: "holografico", name: "Holográfico", achievement: "lift-titanic", ultimate: true },
  { id: "vibranium", name: "Vibranium", achievement: "rt-seq100", ultimate: true },
  // Sazonais (v1.63): fx = efeito que roda por cima do card do Perfil (renderPlayerFx)
  { id: "reveillon", name: "Réveillon", season: "ano-novo", ultimate: true, fx: "pop", fxIcons: ["🎆", "🎇", "✨"] },
  { id: "ano-chines", name: "Lanternas", season: "ano-chines", ultimate: true, fx: "rise", fxIcons: ["🏮"] },
  { id: "carnaval", name: "Sapucaí", season: "carnaval", ultimate: true, fx: "confetti" },
  { id: "pascoa", name: "Caça aos ovos", season: "pascoa", ultimate: true, fx: "pop", fxIcons: ["🥚", "🐣", "🌷", "🍫"] },
  { id: "espaco", name: "Galáxia distante", season: "star-wars", ultimate: true, fx: "stars" },
  { id: "arraia", name: "Arraiá", season: "junina", ultimate: true, fx: "flags" },
  { id: "halloween", name: "Noite das bruxas", season: "halloween", ultimate: true, fx: "bats" },
  { id: "muertos", name: "Altar de muertos", season: "muertos", ultimate: true, fx: "rise", fxIcons: ["🌼", "🕯️"] },
  { id: "diwali", name: "Festa das luzes", season: "diwali", ultimate: true, fx: "rise", fxIcons: ["🪔", "✨"] },
  { id: "neve", name: "Neve caindo", season: "natal", ultimate: true, fx: "snow" },
];

// Texto de "como libera" de um item sazonal
function playerSeasonNeed(item) {
  const season = PLAYER_SEASONS.find((s) => s.id === item.season);
  return season ? `${season.icon} ${season.label}` : "Temporada";
}

// Efeito animado do Fundo escolhido, por cima do card (neve, morcego, fogos...).
// Posições fixas (sem Math.random) pra não pular a cada redesenho.
function renderPlayerFx(bgId) {
  const bg = PLAYER_BGS.find((item) => item.id === bgId);
  if (!bg || !bg.fx) return "";
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const party = ["#f85149", "#e3b341", "#3fb950", "#58a6ff", "#bc8cff", "#f778ba"];
  let inner = "";
  if (bg.fx === "flags") {
    inner = many(18, (i) => `<i style="--c:${party[i % party.length]};--d:${(i % 4) * 0.3}s"></i>`);
  } else if (bg.fx === "bats") {
    inner = [[12, 0, 9], [30, 2.6, 11], [55, 5.1, 8], [20, 7.4, 10], [42, 9.8, 12]].map(([top, delay, dur], i) =>
      `<i style="top:${top}%;animation-delay:${delay}s;animation-duration:${dur}s;font-size:${0.9 + (i % 3) * 0.25}rem">🦇</i>`).join("") + "<b>🎃</b>";
  } else if (bg.fx === "snow" || bg.fx === "confetti") {
    const confetti = bg.fx === "confetti";
    inner = many(confetti ? 30 : 26, (i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${-((i * 1.7) % 9).toFixed(1)}s;animation-duration:${(confetti ? 5 : 7) + (i % 5)}s;--s:${3 + (i % 3) * 2}px;--x:${(i % 2 ? 1 : -1) * (8 + (i % 4) * 6)}px${confetti ? `;--c:${party[i % party.length]}` : ""}"></i>`);
  } else if (bg.fx === "stars") {
    inner = many(22, (i) => `<i style="left:${(i * 41) % 100}%;top:${(i * 29) % 100}%;animation-delay:${-((i * 0.7) % 3).toFixed(1)}s;--s:${1 + (i % 3)}px"></i>`);
  } else {
    // pop (aparece e some no lugar) e rise (sobe devagar): emojis do fxIcons
    const icons = bg.fxIcons || ["✨"];
    const n = bg.fx === "rise" ? 9 : 8;
    inner = many(n, (i) => `<i style="left:${(i * 43 + 6) % 92}%;top:${(i * 31 + 8) % 80}%;animation-delay:${-(i * 0.9).toFixed(1)}s;animation-duration:${(bg.fx === "rise" ? 8 : 3.2) + (i % 3)}s;font-size:${0.9 + (i % 3) * 0.3}rem">${icons[i % icons.length]}</i>`);
  }
  return `<span class="tp-fx tp-fx-${bg.fx}" aria-hidden="true">${inner}</span>`;
}

function isPlayerRewardUnlocked(item, state) {
  if (item.achievement) return state.unlockedIds.has(item.achievement);
  if (item.season) return [...state.unlockedIds].some((id) => id.startsWith(`ss-${item.season}-`));
  return state.level >= (item.level || 1);
}

// O que aparece no perfil: escolhido (se ainda liberado) ou o melhor liberado.
function getPlayerLook(state) {
  const eq = playerDb.equipped;
  const pick = (list, id) => {
    const chosen = list.find((item) => item.id === id && isPlayerRewardUnlocked(item, state));
    if (chosen) return chosen;
    // "extra" (v1.62) só entra se a pessoa escolher: o automático continua igual ao de antes
    const byLevel = list.filter((item) => !item.achievement && !item.season && !item.extra && isPlayerRewardUnlocked(item, state));
    return byLevel[byLevel.length - 1] || list[0];
  };
  const levelTitle = playerLevelTitle(state.level);
  const titles = getPlayerTitles(state).filter((t) => t.unlocked);
  const title = titles.find((t) => t.id === eq.title) || { id: "", icon: levelTitle.icon, name: levelTitle.name };
  // Fundo: escolhido ou o "padrao" (não troca sozinho quando sobe de nível).
  const bg = PLAYER_BGS.find((item) => item.id === eq.bg && isPlayerRewardUnlocked(item, state)) || PLAYER_BGS[0];
  return { avatar: pick(PLAYER_AVATARS, eq.avatar), frame: pick(PLAYER_FRAMES, eq.frame), color: pick(PLAYER_COLORS, eq.color), bg, title };
}

// Títulos: os de nível já alcançados + os que vêm de conquistas.
function getPlayerTitles(state) {
  const fromLevels = PLAYER_LEVEL_TITLES.map((t) => ({ id: `nivel-${t.min}`, icon: t.icon, name: t.name, need: `Nível ${t.min}`, unlocked: state.level >= t.min }));
  const fromAchievements = PLAYER_ACHIEVEMENTS.filter((a) => a.title).map((a) => {
    const [icon, ...rest] = a.title.split(" ");
    return { id: `conq-${a.id}`, icon, name: rest.join(" "), need: isPlayerAchievementHidden(a, state) ? "Conquista ???" : `Conquista: ${a.name}`, unlocked: state.unlockedIds.has(a.id) };
  });
  return [...fromLevels, ...fromAchievements];
}

/* ---------------------------------------------------------------------
 * Banco do perfil (TOBA_PLAYER_DB)
 * ------------------------------------------------------------------- */
let isPlayerDbLoaded = false;
let playerIsNew = false;

function createEmptyPlayerDb() {
  return {
    v: 1,
    createdAt: toIsoDate(),
    settings: { weeklyGoal: 3 },
    seen: { xp: 0, level: 1, achievements: [] },
    equipped: { title: "", avatar: "", frame: "", color: "", bg: "" },
  };
}

function normalizePlayerDb(db) {
  if (!db || typeof db !== "object" || Array.isArray(db)) throw new Error("Formato de perfil inválido");
  const isObj = (value) => value && typeof value === "object" && !Array.isArray(value);
  if (!db.v) db.v = 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(db.createdAt || ""))) db.createdAt = toIsoDate();
  if (!isObj(db.settings)) db.settings = {};
  const goal = Math.round(Number(db.settings.weeklyGoal));
  db.settings.weeklyGoal = goal >= 1 && goal <= 7 ? goal : 3;
  if (!isObj(db.seen)) db.seen = {};
  db.seen.xp = Math.max(0, Number(db.seen.xp) || 0);
  db.seen.level = Math.max(1, Math.round(Number(db.seen.level)) || 1);
  db.seen.achievements = Array.isArray(db.seen.achievements) ? db.seen.achievements.map(String) : [];
  if (!isObj(db.equipped)) db.equipped = {};
  ["title", "avatar", "frame", "color", "bg"].forEach((key) => {
    db.equipped[key] = typeof db.equipped[key] === "string" ? db.equipped[key] : "";
  });
  // v1.63 (opcional): visitas nas temporadas { "halloween-2026": "2026-10-31" }
  if (db.seasons !== undefined) {
    const seasons = {};
    if (isObj(db.seasons)) Object.keys(db.seasons).forEach((key) => {
      if (/^[a-z-]+-\d{4}$/.test(key) && /^\d{4}-\d{2}-\d{2}$/.test(String(db.seasons[key]))) seasons[key] = db.seasons[key];
    });
    db.seasons = seasons;
  }
  // v2.23 (opcional): 🗡️ Toba RPG { seenBoss: "AAAA-MM-DD" } = segunda do último boss que já explodiu na tela
  if (db.rpg !== undefined) {
    const seenBoss = isObj(db.rpg) && /^\d{4}-\d{2}-\d{2}$/.test(String(db.rpg.seenBoss)) ? db.rpg.seenBoss : "";
    // v2.25 (opcional): golden = segundas em que gastou 🎟️ ficha lendária (boss dourado)
    const golden = isObj(db.rpg) && Array.isArray(db.rpg.golden) ? [...new Set(db.rpg.golden.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort() : [];
    // v2.25 (opcional): rgb = segundas em que gastou 🌈 ficha RGB (boss RGB piscante)
    const rgb = isObj(db.rpg) && Array.isArray(db.rpg.rgb) ? [...new Set(db.rpg.rgb.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort() : [];
    // v2.30 (opcional): 🎁 loot = { segunda: { date, grade, hits, crits, misses, total, ko, perfect, items: [ids] } }
    // (uma Batalha do Loot por semana) e used = [{ id, date, monday }] (itens da 🎒 gastos)
    const iso = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d));
    const itemId = (id) => typeof id === "string" && /^[a-z0-9-]{2,40}$/.test(id);
    const loot = {};
    if (isObj(db.rpg) && isObj(db.rpg.loot)) Object.keys(db.rpg.loot).forEach((m) => {
      const r = db.rpg.loot[m];
      // v2.41: lutas extras da semana = "segunda#2", "segunda#3"...
      if (!/^\d{4}-\d{2}-\d{2}(#\d{1,2})?$/.test(String(m)) || !isObj(r) || !iso(r.date)) return;
      const n = (v) => Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
      loot[m] = {
        date: r.date, grade: ["S", "A", "B", "C"].includes(r.grade) ? r.grade : "C",
        hits: n(r.hits), crits: n(r.crits), misses: n(r.misses), total: n(r.total), ko: Boolean(r.ko), perfect: Boolean(r.perfect),
        items: (Array.isArray(r.items) ? r.items : []).filter(itemId).slice(0, 5),
      };
    });
    const used = isObj(db.rpg) && Array.isArray(db.rpg.used)
      ? db.rpg.used.filter((u) => isObj(u) && itemId(u.id) && iso(u.date) && iso(u.monday)).map((u) => ({ id: u.id, date: u.date, monday: u.monday })).slice(-2000)
      : [];
    db.rpg = {};
    if (seenBoss) db.rpg.seenBoss = seenBoss;
    if (golden.length) db.rpg.golden = golden;
    if (rgb.length) db.rpg.rgb = rgb;
    if (Object.keys(loot).length) db.rpg.loot = loot;
    if (used.length) db.rpg.used = used;
  }
  return db;
}

// v3.30: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openPlayerDb(raw, db) {
  tobaDbOpen(PLAYER_KEY, raw, db, { normalize: normalizePlayerDb, sets: ["seen.achievements", "rpg.golden", "rpg.rgb", "rpg.used"] });
  return db;
}

function loadPlayerDb() {
  let raw = null;
  try {
    raw = localStorage.getItem(PLAYER_KEY);
  } catch (err) {
    return createEmptyPlayerDb();
  }
  if (raw === null) {
    isPlayerDbLoaded = true;
    playerIsNew = true;
    return openPlayerDb(null, createEmptyPlayerDb());
  }
  try {
    const db = normalizePlayerDb(JSON.parse(raw));
    try {
      localStorage.setItem(PLAYER_BACKUP_KEY, raw);
    } catch (err) {
      console.warn("Aviso ao atualizar auto-backup do perfil:", err);
    }
    isPlayerDbLoaded = true;
    return openPlayerDb(raw, db);
  } catch (err) {
    // Ilegível: guarda o texto original (uma cópia por conteúdo) e não grava nada.
    try {
      const prefix = PLAYER_KEY + "_CORRUPT_";
      let exists = false;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix) && localStorage.getItem(key) === raw) exists = true;
      }
      if (!exists) localStorage.setItem(prefix + Date.now(), raw);
    } catch (copyErr) {
      console.warn("Não consegui guardar a cópia do perfil ilegível:", copyErr);
    }
    console.error("Perfil do jogador ilegível:", err);
    return createEmptyPlayerDb();
  }
}

let playerDb = loadPlayerDb();

function savePlayerDb(options = {}) {
  if (!isPlayerDbLoaded) return false;
  // v2.20: cópia "se der, deu" e, sem espaço, grava sem a cópia (tobaStoreDb no toba-common)
  if (!tobaDbWrite(PLAYER_KEY, PLAYER_BACKUP_KEY, playerDb, options)) return false;
  playerIsNew = false;
  return true;
}

function getPlayerPrefs() {
  const defaults = { sound: true, vibrate: true };
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER_PREFS_KEY) || "{}");
    return { ...defaults, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch (err) {
    return defaults;
  }
}

function setPlayerPrefs(prefs) {
  try {
    localStorage.setItem(PLAYER_PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch (err) {
    return false;
  }
}

/* ---------------------------------------------------------------------
 * Cálculo (só leitura)
 * ------------------------------------------------------------------- */
const PLAYER_WORKOUT_ICONS = { saitama: "👊", walking: "🚶", bike: "🚴", elliptical: "🏃", strength: "💪", custom: "🏋️", stretch: "🧘", home: "🏠" };

function playerNum(value) {
  return Number(value) || 0;
}

function playerIsIso(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function playerAddDays(iso, days) { return tobaAddDays(iso, days); } // v2.21: conta única no toba-common

function playerDaysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
}

function playerMonday(iso) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toIsoDate(date);
}

function readPlayerSource(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { ok: true, data: {} };
    const data = JSON.parse(raw);
    return { ok: Boolean(data && typeof data === "object" && !Array.isArray(data)), data: data || {} };
  } catch (err) {
    return { ok: false, data: {} };
  }
}

// XP de um treino (antes do teto do dia), com as partes para o extrato.
function calcPlayerWorkoutXp(workout) {
  const r = PLAYER_XP;
  let sets = 0;
  if (Array.isArray(workout.exercises)) {
    workout.exercises.forEach((exercise) => (exercise.sets || []).forEach((set) => {
      if (playerNum(set.reps) > 0) sets += 1;
    }));
  } else {
    sets = Math.max(0, Math.round(playerNum(workout.sets)));
  }
  const reps = playerNum(workout.pushups) + playerNum(workout.situps) + playerNum(workout.squats);
  const parts = {
    base: r.workoutBase,
    minutes: Math.min(Math.round(Math.max(0, playerNum(workout.durationMinutes)) * r.perMinute), r.minutesCap),
    sets: Math.min(sets * r.perSet, r.setsCap),
    reps: Math.min(Math.floor(Math.max(0, reps) / 10) * r.per10Reps, r.repsCap),
    km: Math.min(Math.round(Math.max(0, playerNum(workout.distanceKm)) * r.perKm), r.kmCap),
  };
  return { total: parts.base + parts.minutes + parts.sets + parts.reps + parts.km, parts };
}

function playerBestSet(sets) {
  let best = null;
  (sets || []).forEach((set) => {
    const reps = playerNum(set.reps);
    const kg = playerNum(set.kg);
    if (!reps) return;
    if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = { reps, kg };
  });
  return best;
}

/* Streak "dias + meta semanal": conta DIAS desde o 1º treino da sequência.
 * Não quebra enquanto toda semana (seg–dom) fechada tiver pelo menos
 * `goal` dias com treino. A semana atual só quebra quando já não dá mais
 * para bater a meta nos dias que sobram. */
function calcPlayerStreak(trainingDays, goal, today) {
  const currentMonday = playerMonday(today);
  const week = {
    monday: currentMonday,
    days: [0, 1, 2, 3, 4, 5, 6].map((i) => playerAddDays(currentMonday, i)),
    count: 0, goal, met: false, possible: true,
  };
  const daySet = new Set(trainingDays);
  week.trained = week.days.map((day) => daySet.has(day));
  week.count = week.trained.filter(Boolean).length;
  week.met = week.count >= goal;
  const sunday = playerAddDays(currentMonday, 6);
  const daysLeft = playerDaysBetween(today, sunday) + (daySet.has(today) ? 0 : 1);
  week.daysLeft = daysLeft;
  week.possible = week.met || week.count + daysLeft >= goal;

  const result = { current: 0, best: 0, start: "", runs: [], week };
  if (!trainingDays.length) return result;

  const byWeek = {};
  trainingDays.forEach((day) => {
    const monday = playerMonday(day);
    (byWeek[monday] || (byWeek[monday] = [])).push(day);
  });

  let run = null;
  const closeRun = (endIso) => {
    if (!run) return;
    run.end = endIso;
    run.length = playerDaysBetween(run.start, endIso) + 1;
    result.runs.push(run);
    run = null;
  };
  for (let monday = playerMonday(trainingDays[0]); monday <= currentMonday; monday = playerAddDays(monday, 7)) {
    const days = (byWeek[monday] || []).sort();
    if (monday === currentMonday) {
      if (week.possible && (run || days.length)) {
        if (!run) run = { start: days[0] };
        run.alive = true;
        closeRun(today);
      } else {
        closeRun(playerAddDays(run ? run.lastWeek : monday, 6));
      }
    } else if (days.length >= goal) {
      if (!run) run = { start: days[0] };
      run.lastWeek = monday;
    } else {
      closeRun(playerAddDays(run ? run.lastWeek : monday, 6));
    }
  }
  const alive = result.runs.find((item) => item.alive);
  result.current = alive ? alive.length : 0;
  result.start = alive ? alive.start : "";
  result.best = result.runs.reduce((best, item) => Math.max(best, item.length), 0);
  return result;
}

// Fatos do Toba dos amigos (toba-social.js grava em toba_social_state.facts):
// { onAt, friends: { uid: data }, duels: { uid: data }, beat: { uid: data }, ghostAt }.
// Amigo que já passou continua contando (desfazer não tira conquista). Ilegível = nada.
function calcSocialPlayer(today) {
  let facts = null;
  try {
    const raw = JSON.parse(localStorage.getItem("toba_social_state") || "null");
    facts = raw && raw.facts && typeof raw.facts === "object" ? raw.facts : null;
  } catch (err) {
    facts = null;
  }
  if (!facts) return [];
  const steps = [];
  const add = (date, key) => {
    if (playerIsIso(date) && date <= today) steps.push({ date, key });
  };
  add(facts.onAt, "socialOn");
  add(facts.ghostAt, "socialGhost");
  ["friends", "duels", "beat"].forEach((group) => {
    const map = facts[group] && typeof facts[group] === "object" ? facts[group] : {};
    Object.keys(map).forEach((uid) => add(map[uid], group));
  });
  steps.sort((a, b) => a.date.localeCompare(b.date));
  const stats = { socialOn: 0, socialFriends: 0, socialDuels: 0, socialBeat: 0, socialGhost: 0 };
  const names = { friends: "socialFriends", duels: "socialDuels", beat: "socialBeat" };
  return steps.map((step) => {
    if (step.key === "socialOn" || step.key === "socialGhost") stats[step.key] = 1;
    else stats[names[step.key]] += 1;
    return { date: step.date, stats: { ...stats } };
  });
}

// 🌱 Toba Garden (v2.54): números do TOBA_ROUTINE_DB.garden em ordem de data, só conquistas.
// Fica DENTRO do toba-player.js (como a amizade): não precisa do garden-metrics.js nas páginas.
// Planta apagada de vez some da conta; a do 🪦 cemitério conta até o dia em que saiu.
function calcGardenPlayer(routineData, today) {
  const g = routineData && routineData.garden && typeof routineData.garden === "object" ? routineData.garden : {};
  const plants = (Array.isArray(g.plants) ? g.plants : []).filter((p) => p && p.id && playerIsIso(p.createdAt) && p.createdAt <= today);
  const ids = new Set(plants.map((p) => String(p.id)));
  const steps = [];
  const add = (date, fn) => {
    if (playerIsIso(date) && date <= today) steps.push({ date, fn });
  };
  const alive = new Set();
  const species = new Set();
  const spots = new Set();
  const born = {};
  const stats = { gardenPlanted: 0, gardenAlive: 0, gardenWaters: 0, gardenChecks: 0, gardenFeeds: 0, gardenChorume: 0, gardenSpecies: 0, gardenSpots: 0, gardenOldest: 0 };
  plants.forEach((p) => {
    const id = String(p.id);
    const gone = playerIsIso(p.archivedAt) ? p.archivedAt : "";
    add(p.createdAt, () => {
      stats.gardenPlanted += 1;
      alive.add(id);
      born[id] = p.createdAt;
      if (p.kind && p.kind !== "outro") species.add(p.kind);
      const spot = p.spot === "in" ? (p.room ? `in-${p.room}` : "") : p.spot === "porch" || p.spot === "out" ? p.spot : "";
      if (spot) spots.add(spot);
    });
    if (gone) add(gone, () => alive.delete(id));
    [90, 365].forEach((n) => {
      const date = playerAddDays(p.createdAt, n);
      if (!gone || gone > date) add(date, () => { stats.gardenOldest = Math.max(stats.gardenOldest, n); });
    });
  });
  (Array.isArray(g.log) ? g.log : []).forEach((e) => {
    if (!e || !ids.has(String(e.plantId)) || e.first) return;
    if (e.kind === "water" || e.kind === undefined) add(e.date, () => { stats.gardenWaters += 1; });
    else if (e.kind === "wet" || e.kind === "dry") add(e.date, () => { stats.gardenChecks += 1; });
  });
  (Array.isArray(g.feeds) ? g.feeds : []).forEach((f) => {
    if (!f || !ids.has(String(f.plantId))) return;
    add(f.date, () => {
      stats.gardenFeeds += 1;
      if (f.type === "chorume") stats.gardenChorume += 1;
    });
  });
  steps.sort((a, b) => a.date.localeCompare(b.date));
  const timeline = [];
  steps.forEach((step) => {
    step.fn();
    stats.gardenAlive = alive.size;
    stats.gardenSpecies = species.size;
    stats.gardenSpots = spots.size;
    const last = timeline[timeline.length - 1];
    if (last && last.date === step.date) last.stats = { ...stats };
    else timeline.push({ date: step.date, stats: { ...stats } });
  });
  return timeline;
}

// 🍽️ Ozemtoba (v2.59): dia a dia do TOBA_DIET_DB em ordem de data, só conquistas (o boss é do toba-rpg.js).
// A conta do dia é a do calcDietBossDay. "Na regra" = 80% das refeições certinhas e até 10% acima da meta;
// dia livre ou esperando conta não soma nem quebra a sequência, igual ao dietStreak do app.
// Só premia anotar, seguir o plano e comer a proteína: nunca comer menos.
function calcDietPlayer(data, today) {
  if (typeof calcDietBossDay !== "function") return [];
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const byDate = {};
  list(data.log).forEach((l) => { if (playerIsIso(l.date) && l.date <= today) (byDate[l.date] = byDate[l.date] || []).push(l); });
  const dishes = {};
  list(data.dishes).forEach((d) => {
    const ms = Number(String(d.id || "").split("-")[1]); // "d-<ts>-<rand>": o dia em que foi salvo
    const made = ms > 0 ? toIsoDate(new Date(ms)) : today;
    const date = made <= today ? made : today;
    dishes[date] = (dishes[date] || 0) + 1;
  });
  const first = [...Object.keys(byDate), ...Object.keys(dishes)].sort()[0];
  if (!first) return [];
  const stats = { dietMeals: 0, dietClosed: 0, dietStreak: 0, dietProt: 0, dietOff: 0, dietDishes: 0, dietFoods: 0 };
  const foods = new Set();
  const timeline = [];
  let run = 0;
  for (let date = first; date <= today; date = playerAddDays(date, 1)) {
    const log = byDate[date] || [];
    const day = calcDietBossDay({ ...data, log }, date, today);
    stats.dietMeals += log.filter((l) => l.slotId && (l.status === "ok" || l.status === "swap")).length;
    stats.dietOff += log.filter((l) => l.off).length;
    stats.dietDishes += dishes[date] || 0;
    if (day.protOk) stats.dietProt += 1;
    log.forEach((l) => list(l.items).forEach((i) => { if (i.ref) foods.add(i.ref); }));
    stats.dietFoods = foods.size;
    const done = day.due > 0 && day.marked === day.due;
    if (done && !day.pending) stats.dietClosed += 1;
    if (day.due) {
      const ruled = day.ok / day.due >= 0.8 && !day.over;
      if (ruled && !day.pending && (done || date < today)) run += 1;
      else if (!ruled && date < today) run = 0;
      stats.dietStreak = Math.max(stats.dietStreak, run);
    }
    if (log.length || dishes[date]) timeline.push({ date, stats: { ...stats } });
  }
  return timeline;
}

function computePlayer(options = {}) {
  const today = toIsoDate(options.today || new Date());
  const goal = playerDb.settings.weeklyGoal;
  const healthSource = readPlayerSource("TOBA_HEALTH_DB");
  const health = healthSource.data;
  const events = []; // { date, kind, xp, icon, label }
  const unlockedAt = {}; // { achievementId: "AAAA-MM-DD" }

  const statsNow = {
    workouts: 0, kcal: 0, km: 0, watchKm: 0, bikeKm: 0, bikeRides: 0, liftKg: 0, saitamaReps: 0, saitamaWorkouts: 0,
    carecaDay: 0, carecaFull: 0, groups: 0, monthGroups: 0, records: 0,
    weekend: 0, types: 0, weighIns: 0, streakBest: 0,
    routineTasks: 0, routineHard: 0, routineBestSeq: 0, routineSleepSeq: 0, routinePerfect: 0,
    routineOneoffs: 0, routineBigOneoff: 0,
    gardenPlanted: 0, gardenAlive: 0, gardenWaters: 0, gardenChecks: 0, gardenFeeds: 0, gardenChorume: 0, gardenSpecies: 0, gardenSpots: 0, gardenOldest: 0, // v2.54 (🌱 Garden)
    dietMeals: 0, dietClosed: 0, dietStreak: 0, dietProt: 0, dietOff: 0, dietDishes: 0, dietFoods: 0, // v2.59 (🍽️ Ozemtoba)
    kitchenCooked: 0, kitchenDistinct: 0, kitchenMeals: 0, kitchenFullDay: 0, kitchenImprovised: 0,
    kitchenRepeat: 0, kitchenLong: 0, kitchenSweet: 0, kitchenNight: 0, kitchenWeekPlan: 0,
    kitchenIce: 0, kitchenIceFlavors: 0, kitchenIceFruit: 0, kitchenIceMonster: 0, kitchenIceWeek: 0, // v2.18 (🍦)
    racingFuelings: 0, racingKm: 0, racingSegments: 0, racingEco: 0, racingEthanol: 0, racingBigFill: 0, racingFuelTypes: 0, racingRoad: 0,
    turismLists: 0, turismAdded: 0, turismVisits: 0, turismTop: 0, turismNem: 0, turismCities: 0,
    turismKinds: 0, turismSameDay: 0, turismAgain: 0, turismValue: 0, turismZerou: 0,
    socialOn: 0, socialFriends: 0, socialDuels: 0, socialBeat: 0, socialGhost: 0,
    stretch: 0, gpsWalks: 0, // v1.84
    homeWorkouts: 0, homePlans: 0, // v1.87
    elasticWorkouts: 0, elasticPlans: 0, elasticBands: 0, elasticAlternate: 0, // v2.06
    notaGood: 0, notaBest: 0, notaSeq: 0, breaths: 0, // v2.04 (🩻 Raio-X)
    scrDays: 0, scrGood: 0, scrSeq: 0, scrU2h: 0, scrU1h: 0, scrLowU: 0, scrBed: 0, scrMorning: 0, scrWeek: 0, // v2.08 (📱 Toba Screen)
  };
  // v3.48: o `stats` anota sozinho o que mudou. Antes cada dia de histórico comparava os ~100 números.
  const changed = new Set();
  const stats = new Proxy(statsNow, {
    set(target, key, value) {
      if (!(key in target) || !Object.is(target[key], value)) changed.add(key);
      target[key] = value;
      return true;
    },
  });
  const activeDays = new Set(); // dias com alguma coisa feita (pras temporadas)
  // Anota quais números cada conquista leu (statReaders: número -> conquistas).
  let firstCheck = true;
  let readingAchievement = null;
  const statReaders = new Map();
  const statsSpy = new Proxy(statsNow, {
    get(target, key) {
      let readers = statReaders.get(key);
      if (!readers) statReaders.set(key, readers = new Set());
      readers.add(readingAchievement);
      return target[key];
    },
  });
  const checkAchievements = (date, active = true) => {
    if (active) activeDays.add(date);
    // v2.84: só refaz a conta das conquistas que leem um número que mudou desde a última
    // conferência (antes eram todas, a cada dia de histórico, e a tela travava quase 1 s).
    let todo = null;
    if (firstCheck) {
      firstCheck = false;
      todo = new Set(PLAYER_ACHIEVEMENTS);
    }
    changed.forEach((key) => {
      const readers = statReaders.get(key);
      if (readers) readers.forEach((a) => (todo || (todo = new Set())).add(a));
    });
    changed.clear();
    if (!todo) return;
    todo.forEach((a) => {
      if (unlockedAt[a.id]) return;
      readingAchievement = a;
      if (a.metric(statsSpy) >= a.goal) unlockedAt[a.id] = date;
    });
  };

  /* ---------- Treinos (em ordem de data) ---------- */
  const workouts = (Array.isArray(health.workouts) ? health.workouts : [])
    .map((workout, index) => ({ workout, index }))
    .filter(({ workout }) => workout && playerIsIso(workout.date) && workout.date <= today)
    .sort((a, b) => a.workout.date.localeCompare(b.workout.date) || a.index - b.index)
    .map(({ workout }) => workout);

  const dayXp = {};
  const bestSets = {};
  let bestKm = 0;
  let bestReps = 0;
  // v1.91: km do dia a dia do relógio entram na ordem das datas (só conquistas)
  const watchKmDays = typeof calcWatchExtraKm === "function" ? calcWatchExtraKm(health, today) : [];
  let watchKmIndex = 0;
  // v1.92: recorde do dia a dia (mais passos ou mais km num dia) conta pros
  // troféus de recorde e aparece no histórico, mas sem os +30 XP do recorde de treino
  const watchRecordDays = typeof calcWatchDayRecords === "function" ? calcWatchDayRecords(health, today) : [];
  let watchRecordIndex = 0;
  // v2.04: 🏅 Nota do Dia (dias fechados) e 🌬️ respirações, também na ordem das datas (só conquistas)
  const watchNotaDays = typeof calcWatchNotaTimeline === "function" ? calcWatchNotaTimeline(health, today) : [];
  let watchNotaIndex = 0;
  const watchBreathDays = typeof calcWatchBreaths === "function" ? calcWatchBreaths(health, today) : [];
  let watchBreathIndex = 0;
  // v2.08: 📱 Toba Screen (dias fechados, só conquistas)
  const screenDaysTl = typeof calcScreenTimeline === "function" ? calcScreenTimeline(health, today) : [];
  let screenIndex = 0;
  const flushWatchKm = (untilDate) => {
    while (screenIndex < screenDaysTl.length && (!untilDate || screenDaysTl[screenIndex].date <= untilDate)) {
      const x = screenDaysTl[screenIndex++];
      stats.scrDays = x.days;
      stats.scrGood = x.good;
      stats.scrSeq = x.seq;
      stats.scrU2h = x.u2h;
      stats.scrU1h = x.u1h;
      stats.scrLowU = x.lowU;
      stats.scrBed = x.bed;
      stats.scrMorning = x.morning;
      stats.scrWeek = x.week;
      checkAchievements(x.date, false);
    }
    while (watchNotaIndex < watchNotaDays.length && (!untilDate || watchNotaDays[watchNotaIndex].date <= untilDate)) {
      const n = watchNotaDays[watchNotaIndex++];
      stats.notaBest = n.best;
      stats.notaGood = n.good;
      stats.notaSeq = n.seq;
      checkAchievements(n.date, false);
    }
    while (watchBreathIndex < watchBreathDays.length && (!untilDate || watchBreathDays[watchBreathIndex].date <= untilDate)) {
      const b = watchBreathDays[watchBreathIndex++];
      stats.breaths = b.n;
      checkAchievements(b.date, false);
    }
    while (watchKmIndex < watchKmDays.length && (!untilDate || watchKmDays[watchKmIndex].date <= untilDate)) {
      const step = watchKmDays[watchKmIndex++];
      stats.watchKm += step.km;
      checkAchievements(step.date, false);
    }
    while (watchRecordIndex < watchRecordDays.length && (!untilDate || watchRecordDays[watchRecordIndex].date <= untilDate)) {
      const rec = watchRecordDays[watchRecordIndex++];
      events.push({ date: rec.date, kind: "record", xp: 0, icon: "⌚", label: rec.label });
      stats.records += 1;
      checkAchievements(rec.date, false);
    }
  };
  const types = new Set();
  const homePlans = new Set(); // v1.87: planos diferentes do 🏠 Treinos em casa
  // v2.06: 🟣 elástico (planos "el-*"): planos e cores usados + dias de
  // Saitama colados em dia de elástico (cada par de dias conta 1 vez)
  const elasticPlans = new Set();
  const elasticBands = new Set();
  const pushDays = new Set();
  const pullDays = new Set();
  const alternatePairs = new Set();
  const markAlternate = (date, mine, other) => {
    if (mine.has(date)) return;
    mine.add(date);
    [playerAddDays(date, -1), playerAddDays(date, 1)].forEach((near) => {
      if (other.has(near)) alternatePairs.add([date, near].sort().join("|"));
    });
    stats.elasticAlternate = alternatePairs.size;
  };
  const groups = new Set();
  const monthGroups = {};
  const weekendDays = {};
  // Careca (v1.50): 100/100/100 somando os Saitamas do DIA + 10 km de
  // Caminhada / Corrida no mesmo dia (km antigos gravados no Saitama contam).
  const carecaDays = {};
  workouts.forEach((workout) => {
    const date = workout.date;
    flushWatchKm(date);
    const icon = PLAYER_WORKOUT_ICONS[workout.type] || "🏅";
    const xp = calcPlayerWorkoutXp(workout).total;
    const used = dayXp[date] || 0;
    const granted = Math.max(0, Math.min(xp, PLAYER_XP.dayCap - used));
    dayXp[date] = used + granted;
    events.push({ date, kind: "workout", xp: granted, icon, label: String(workout.title || "Treino"), capped: granted < xp });

    // Recordes pessoais (a 1ª vez de um exercício não conta)
    const records = [];
    (Array.isArray(workout.exercises) ? workout.exercises : []).forEach((exercise) => {
      const best = playerBestSet(exercise.sets);
      if (!best || !exercise.exerciseId) return;
      const before = bestSets[exercise.exerciseId];
      if (before && (best.kg > before.kg || (best.kg === before.kg && best.reps > before.reps))) {
        records.push(`${exercise.name || exercise.exerciseId}: ${best.kg ? `${best.kg.toLocaleString("pt-BR")} kg × ${best.reps}` : `${best.reps} reps`}`);
      }
      if (!before || best.kg > before.kg || (best.kg === before.kg && best.reps > before.reps)) bestSets[exercise.exerciseId] = best;
    });
    const km = playerNum(workout.distanceKm);
    if (km > 0 && bestKm > 0 && km > bestKm) records.push(`Maior distância: ${km.toLocaleString("pt-BR")} km`);
    bestKm = Math.max(bestKm, km);
    const reps = playerNum(workout.pushups) + playerNum(workout.situps) + playerNum(workout.squats);
    if (reps > 0 && bestReps > 0 && reps > bestReps) records.push(`Mais reps do Saitama: ${reps.toLocaleString("pt-BR")}`);
    bestReps = Math.max(bestReps, reps);
    records.forEach((label, i) => {
      events.push({ date, kind: "record", xp: i < PLAYER_XP.recordsPerWorkout ? PLAYER_XP.record : 0, icon: "📈", label });
    });

    // Números acumulados para as conquistas
    stats.workouts += 1;
    stats.kcal += playerNum(workout.calories);
    stats.km += km;
    if (workout.type === "bike" && km > 0) { // v2.09: 🚴 troféus da bike (os km já somam no stats.km)
      stats.bikeKm += km;
      stats.bikeRides += 1;
    }
    stats.liftKg += calcWorkoutLift(workout, health).kg;
    stats.records += records.length;
    if (workout.type === "saitama") {
      stats.saitamaWorkouts += 1;
      stats.saitamaReps += reps;
    }
    if (workout.type === "saitama" || workout.type === "walking") {
      const day = carecaDays[date] || (carecaDays[date] = { p: 0, s: 0, q: 0, km: 0 });
      day.km += km;
      if (workout.type === "saitama") {
        day.p += playerNum(workout.pushups);
        day.s += playerNum(workout.situps);
        day.q += playerNum(workout.squats);
      }
      if (day.p >= 100 && day.s >= 100 && day.q >= 100) {
        stats.carecaDay = 1;
        if (day.km >= 10) stats.carecaFull = 1;
      }
    }
    if (workout.type === "stretch") stats.stretch += 1;
    if (workout.type === "home") {
      stats.homeWorkouts += 1;
      const plan = workout.home && workout.home.plan ? String(workout.home.plan) : "";
      if (plan.startsWith("el-")) { // v2.06: elástico não entra no "Cardápio completo" (os 5 sem equipamento)
        stats.elasticWorkouts += 1;
        elasticPlans.add(plan);
        stats.elasticPlans = elasticPlans.size;
        Object.values(workout.home.bands && typeof workout.home.bands === "object" ? workout.home.bands : {}).forEach((band) => elasticBands.add(String(band)));
        stats.elasticBands = elasticBands.size;
        markAlternate(date, pullDays, pushDays);
      } else if (plan) {
        homePlans.add(plan);
      }
      stats.homePlans = homePlans.size;
    }
    if (workout.type === "saitama") markAlternate(date, pushDays, pullDays);
    if (workout.type === "walking" && workout.mode === "gps") stats.gpsWalks += 1;
    if (workout.type) types.add(workout.type);
    stats.types = types.size;
    const month = date.slice(0, 7);
    const monthSet = monthGroups[month] || (monthGroups[month] = new Set());
    const addGroup = (group) => {
      if (!group) return;
      groups.add(group);
      monthSet.add(group);
    };
    (Array.isArray(workout.exercises) ? workout.exercises : []).forEach((exercise) => {
      if ((exercise.sets || []).some((set) => playerNum(set.reps) > 0)) addGroup(exercise.group);
    });
    Object.keys(BODYWEIGHT_FIELDS).forEach((field) => {
      if (playerNum(workout[field]) > 0) addGroup(BODYWEIGHT_FIELDS[field].group);
    });
    stats.groups = groups.size;
    stats.monthGroups = Math.max(stats.monthGroups, monthSet.size);
    const weekDay = new Date(`${date}T12:00:00`).getDay();
    if (weekDay === 6 || weekDay === 0) {
      const monday = playerMonday(date);
      const flags = weekendDays[monday] || (weekendDays[monday] = {});
      flags[weekDay] = true;
      if (flags[6] && flags[0]) stats.weekend = 1;
    }
    checkAchievements(date);
  });
  flushWatchKm();

  /* ---------- Pesagens ---------- */
  // A pesagem grava data E hora ("AAAA-MM-DDTHH:MM", campo datetime-local):
  // conta pelo dia (até a v1.50 só "AAAA-MM-DD" passava e tudo dava 0).
  const weighDates = (Array.isArray(health.weighIns) ? health.weighIns : [])
    .map((w) => ({ w, day: String((w && w.date) || "").slice(0, 10) }))
    .filter(({ w, day }) => w && playerIsIso(day) && playerNum(w.weight) > 0 && day <= today)
    .map(({ day }) => day)
    .sort();
  weighDates.forEach((date) => {
    stats.weighIns += 1;
    checkAchievements(date);
  });

  /* ---------- Streak ---------- */
  const trainingDays = [...new Set(workouts.map((w) => w.date))].sort();
  const streak = calcPlayerStreak(trainingDays, goal, today);
  streak.runs.forEach((run) => {
    PLAYER_STREAK_MILESTONES.forEach((m) => {
      if (run.length < m.days) return;
      const date = playerAddDays(run.start, m.days - 1);
      events.push({ date, kind: "streak", xp: m.xp, icon: "🔥", label: `Streak de ${m.days} dias` });
      stats.streakBest = Math.max(stats.streakBest, m.days);
      checkAchievements(date);
    });
  });
  stats.streakBest = streak.best;

  /* ---------- Rotina (TOBA_ROUTINE_DB) ---------- */
  const routineSource = readPlayerSource("TOBA_ROUTINE_DB");
  const hasRoutineRules = typeof calcRoutinePlayer === "function";
  if (hasRoutineRules) {
    const routine = calcRoutinePlayer(routineSource.data, today);
    events.push(...routine.events);
    routine.timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
  } else {
    console.warn("toba-player: routine-metrics.js não carregado; XP da rotina fora da conta.");
  }
  /* ---------- 🌱 Garden (TOBA_ROUTINE_DB.garden, desde v2.54): só conquistas ---------- */
  calcGardenPlayer(routineSource.data, today).forEach((step) => {
    Object.assign(stats, step.stats);
    checkAchievements(step.date);
  });

  /* ---------- 🍽️ Ozemtoba (TOBA_DIET_DB, desde v2.59): só conquistas ---------- */
  const dietSource = readPlayerSource("TOBA_DIET_DB");
  calcDietPlayer(dietSource.data, today).forEach((step) => {
    Object.assign(stats, step.stats);
    checkAchievements(step.date);
  });

  /* ---------- Cozinha (TOBA_KITCHEN_DB, desde v1.44): só conquistas ---------- */
  const kitchenSource = readPlayerSource("TOBA_KITCHEN_DB");
  const hasKitchenRules = typeof calcKitchenPlayer === "function";
  if (hasKitchenRules) {
    calcKitchenPlayer(kitchenSource.data, today).timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
  } else {
    console.warn("toba-player: kitchen-recipes.js não carregado; conquistas da cozinha fora da conta.");
  }

  /* ---------- Pista (TOBA_RACING_DB) e Rolês (TOBA_TURISM_DB), desde v1.56: só conquistas ---------- */
  const racingSource = readPlayerSource("TOBA_RACING_DB");
  const hasRacingRules = typeof calcRacingPlayer === "function";
  if (hasRacingRules) {
    calcRacingPlayer(racingSource.data, today).timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
  } else {
    console.warn("toba-player: racing-metrics.js não carregado; conquistas da pista fora da conta.");
  }
  // 🧭 Toba Drive (TOBA_DRIVE_DB, desde v1.67): só conquistas
  const driveSource = readPlayerSource("TOBA_DRIVE_DB");
  const hasDriveRules = typeof calcDrivePlayer === "function";
  if (hasDriveRules) {
    // v1.68: começa os números do Toba Drive em zero (sem viagem nenhuma eles nem existiam e a barrinha enchia)
    Object.assign(stats, calcDrivePlayer({}, today).stats);
    calcDrivePlayer(driveSource.data, today).timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
  } else {
    console.warn("toba-player: drive-metrics.js não carregado; conquistas do Toba Drive fora da conta.");
  }
  // 🗡️ Toba RPG (v2.23, assets/toba-rpg.js): bosses da semana, só conquistas (lê Health/Routine/Bank/Drive)
  const hasRpgRules = typeof calcRpgPlayer === "function";
  if (hasRpgRules) {
    const rpgPlayer = calcRpgPlayer(today);
    Object.assign(stats, rpgPlayer.zero);
    rpgPlayer.timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
    (rpgPlayer.events || []).forEach((e) => events.push(e)); // v2.25: XP por boss (dourado ×2)
  } else {
    console.warn("toba-player: toba-rpg.js não carregado; bosses do Toba RPG fora da conta.");
  }
  const turismSource = readPlayerSource("TOBA_TURISM_DB");
  const hasTurismRules = typeof calcTurismPlayer === "function";
  if (hasTurismRules) {
    calcTurismPlayer(turismSource.data, today).timeline.forEach((step) => {
      Object.assign(stats, step.stats);
      checkAchievements(step.date);
    });
  } else {
    console.warn("toba-player: turism-metrics.js não carregado; conquistas dos rolês fora da conta.");
  }
  /* ---------- Amizade (toba_social_state, desde v1.61): só conquistas ---------- */
  calcSocialPlayer(today).forEach((step) => {
    Object.assign(stats, step.stats);
    checkAchievements(step.date);
  });
  checkAchievements(today, false);

  /* ---------- Temporadas (v1.63): primeiro dia ativo na janela da festa ---------- */
  const seasonVisits = playerDb.seasons && typeof playerDb.seasons === "object" ? playerDb.seasons : {};
  Object.keys(seasonVisits).forEach((key) => {
    if (playerIsIso(seasonVisits[key]) && seasonVisits[key] <= today) activeDays.add(seasonVisits[key]);
  });
  const seasonFirst = {};
  activeDays.forEach((date) => {
    playerSeasonsOn(date).forEach((hit) => {
      if (!seasonFirst[hit.key] || date < seasonFirst[hit.key]) seasonFirst[hit.key] = date;
    });
  });
  Object.keys(seasonFirst).sort((a, b) => seasonFirst[a].localeCompare(seasonFirst[b])).forEach((key) => {
    stats[`season-${key}`] = 1;
    checkAchievements(seasonFirst[key], false);
  });

  /* ---------- Conquistas ---------- */
  const achievements = PLAYER_ACHIEVEMENTS.map((a) => {
    const value = Number(a.metric(stats)) || 0; // número que não existe = 0 (v1.68: barrinha cheia em conquista trancada)
    const date = unlockedAt[a.id] || "";
    return { ...a, value, date, unlocked: Boolean(date), progress: Math.min(1, a.goal ? value / a.goal : 0), xp: a.xp ?? PLAYER_TIERS[a.tier].xp };
  }).filter((a) => isPlayerSeasonShown(a, today, a.unlocked)); // festa perdida some do álbum
  achievements.filter((a) => a.unlocked).forEach((a) => {
    events.push({ date: a.date, kind: "achievement", xp: a.xp, icon: a.icon, label: `Conquista: ${a.name}` });
  });

  events.sort((a, b) => a.date.localeCompare(b.date));
  const xp = events.reduce((sum, e) => sum + e.xp, 0);
  const info = playerLevelInfo(xp);
  const unlockedIds = new Set(achievements.filter((a) => a.unlocked).map((a) => a.id));
  return {
    ok: healthSource.ok && routineSource.ok && hasRoutineRules && kitchenSource.ok && hasKitchenRules
      && racingSource.ok && hasRacingRules && turismSource.ok && hasTurismRules && driveSource.ok && hasDriveRules && hasRpgRules && dietSource.ok,
    today,
    xp,
    ...info,
    title: playerLevelTitle(info.level),
    streak,
    stats: statsNow,
    achievements,
    unlockedIds,
    events,
  };
}

/* ---------------------------------------------------------------------
 * Som e vibração (opcionais; sons gerados pelo navegador, sem arquivo)
 * ------------------------------------------------------------------- */
let playerAudio = null;

function playPlayerSound(kind) {
  if (!getPlayerPrefs().sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    playerAudio = playerAudio || new Ctx();
    if (playerAudio.state === "suspended") playerAudio.resume();
    const notes = {
      xp: [[784, 0, 0.09], [1047, 0.08, 0.14]],
      achievement: [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.1], [1047, 0.27, 0.25]],
      levelup: [[392, 0, 0.12], [523, 0.12, 0.12], [659, 0.24, 0.12], [784, 0.36, 0.14], [1047, 0.5, 0.45], [1319, 0.5, 0.45]],
    }[kind] || [];
    const now = playerAudio.currentTime;
    notes.forEach(([freq, start, length]) => {
      const osc = playerAudio.createOscillator();
      const gain = playerAudio.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.12, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
      osc.connect(gain).connect(playerAudio.destination);
      osc.start(now + start);
      osc.stop(now + start + length + 0.05);
    });
  } catch (err) {
    // Sem som, sem drama.
  }
}

function playerVibrate(pattern) {
  if (!getPlayerPrefs().vibrate || !navigator.vibrate) return;
  // Antes do 1º toque na página o navegador recusa (e reclama no console)
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch (err) {
    // Aparelho sem vibração
  }
}

/* ---------------------------------------------------------------------
 * Pedaços de tela reaproveitados (portal, perfil, Treinos)
 * ------------------------------------------------------------------- */
function formatPlayerNumber(value) {
  return Math.round(Number(value) || 0).toLocaleString("pt-BR");
}

function renderPlayerAvatar(state, size = "md") {
  const look = getPlayerLook(state);
  return `<span class="tp-avatar is-${size} tp-frame-${look.frame.id} tp-bg-${look.bg.id}" style="${playerColorStyle(look.color)}" aria-hidden="true">
    <span class="tp-avatar-icon">${look.avatar.icon}</span>
    <span class="tp-avatar-level">${state.level}</span>
  </span>`;
}

// Variáveis de cor do avatar: --tp-color (sólida), --tp-ring/--tp-badge (gradiente).
function playerColorStyle(colorItem) {
  const color = colorItem.color || "#58a6ff";
  if (!color.startsWith("linear")) return `--tp-color:${color};`;
  return `--tp-color:${colorItem.badge || "#bc8cff"};--tp-ring:${color};--tp-badge:${color};`;
}

function renderPlayerBar(ratio, extraClass = "") {
  return `<span class="tp-bar${extraClass}"><span class="tp-bar-fill" style="width:${Math.round(ratio * 1000) / 10}%"></span></span>`;
}

function describePlayerWeek(streak) {
  const w = streak.week;
  if (w.met) return `Meta da semana batida (${w.count}/${w.goal}) ✅`;
  if (!w.possible) return `Semana perdida (${w.count}/${w.goal}). Segunda recomeça.`;
  return `${w.count}/${w.goal} dias de treino nesta semana`;
}

// Card do portal (um <a> inteiro, leva ao perfil)
function renderPlayerCard(state) {
  const look = getPlayerLook(state);
  const streak = state.streak;
  return `
    ${renderPlayerAvatar(state, "md")}
    <span class="tp-card-body">
      <span class="tp-card-top">
        <span class="tp-card-title">${look.title.icon} ${escapeHtml(look.title.name)}</span>
        <span class="tp-streak-pill${streak.current ? " is-on" : ""}" aria-label="${streak.current} ${streak.current === 1 ? "dia" : "dias"} de streak">🔥 ${streak.current}</span>
      </span>
      <span class="tp-card-level">Nível ${state.level} · ${formatPlayerNumber(state.into)}/${formatPlayerNumber(state.need)} XP</span>
      ${renderPlayerBar(state.ratio)}
      <span class="tp-card-sub">${describePlayerWeek(streak)}</span>
    </span>`;
}

// Faixa do Treinos: streak + nível, leva ao perfil
function renderPlayerStrip(state, href) {
  const streak = state.streak;
  return `
    <a class="tp-strip" href="${href}">
      <span class="tp-strip-fire${streak.current ? " is-on" : ""}">🔥</span>
      <span class="tp-strip-text">
        <strong>${streak.current} ${streak.current === 1 ? "dia" : "dias"} de streak</strong>
        <span>${describePlayerWeek(streak)}</span>
      </span>
      <span class="tp-strip-level">Nv. ${state.level}${renderPlayerBar(state.ratio, " is-mini")}</span>
      <span class="tp-strip-arrow" aria-hidden="true">›</span>
    </a>`;
}

/* ---------------------------------------------------------------------
 * Comemorações (fila: uma de cada vez)
 * ------------------------------------------------------------------- */
let playerCelebrations = Promise.resolve();

function queuePlayerCelebration(fn) {
  playerCelebrations = playerCelebrations.then(fn).catch((err) => console.error("Comemoração:", err));
  return playerCelebrations;
}

function playerRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function playerOverlayRoot() {
  let root = document.getElementById("tpLayer");
  if (!root) {
    root = document.createElement("div");
    root.id = "tpLayer";
    root.className = "tp-layer";
    document.body.appendChild(root);
  }
  return root;
}

// Aparece no topo, conta o número subindo e enche a barra.
function showPlayerXpGain(amount, before, after, reason) {
  return new Promise((resolve) => {
    const root = playerOverlayRoot();
    const el = document.createElement("div");
    el.className = "tp-xp-pop";
    el.setAttribute("role", "status");
    const leveled = after.level > before.level;
    el.innerHTML = `
      <span class="tp-xp-amount">+<span data-count>0</span> XP</span>
      <span class="tp-xp-reason">${escapeHtml(reason || playerRandom(PLAYER_XP_LINES))}</span>
      <span class="tp-xp-level">Nível ${before.level}${leveled ? ` → ${after.level} 🎉` : ""}</span>
      ${renderPlayerBar(before.ratio)}`;
    root.appendChild(el);
    playPlayerSound("xp");
    playerVibrate(40);
    const counter = el.querySelector("[data-count]");
    const fill = el.querySelector(".tp-bar-fill");
    const started = performance.now();
    const duration = Math.min(1400, 500 + amount * 3);
    const tick = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      counter.textContent = formatPlayerNumber(amount * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    requestAnimationFrame(() => {
      el.classList.add("show");
      setTimeout(() => {
        fill.style.width = leveled ? "100%" : `${after.ratio * 100}%`;
      }, 150);
    });
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      el.classList.remove("show");
      setTimeout(() => {
        el.remove();
        resolve();
      }, 300);
    };
    el.addEventListener("click", close);
    setTimeout(close, 2600);
  });
}

function showPlayerAchievement(a) {
  return new Promise((resolve) => {
    const root = playerOverlayRoot();
    const el = document.createElement("div");
    el.className = `tp-ach-pop tp-tier-${a.tier}`;
    el.setAttribute("role", "status");
    el.innerHTML = `
      <span class="tp-medal tp-tier-${a.tier}">${a.icon}</span>
      <span class="tp-ach-text">
        <span class="tp-ach-kicker">🏅 Conquista ${PLAYER_TIERS[a.tier].name}!</span>
        <strong>${escapeHtml(a.name)}</strong>
        <span>+${formatPlayerNumber(a.xp)} XP${a.title ? ` · título ${escapeHtml(a.title)}` : ""}</span>
      </span>`;
    root.appendChild(el);
    playPlayerSound("achievement");
    playerVibrate([60, 40, 60]);
    requestAnimationFrame(() => el.classList.add("show"));
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      el.classList.remove("show");
      setTimeout(() => {
        el.remove();
        resolve();
      }, 300);
    };
    el.addEventListener("click", close);
    setTimeout(close, 3200);
  });
}

function playerConfetti(box) {
  const pieces = ["🎉", "✨", "💪", "🔥", "⭐", "🏆", "🍗", "💥"];
  let html = "";
  for (let i = 0; i < 26; i++) {
    const left = Math.random() * 100;
    const delay = Math.random() * 0.8;
    const time = 1.8 + Math.random() * 1.6;
    html += `<span class="tp-confetti" style="left:${left}%;animation-delay:${delay}s;animation-duration:${time}s">${playerRandom(pieces)}</span>`;
  }
  box.insertAdjacentHTML("beforeend", html);
}

// Tela cheia: level up ou boas-vindas. Fecha só no botão.
function showPlayerBigScreen({ kicker, big, title, line, extra = "", button = "Bora! 💪", sound = "levelup" }) {
  return new Promise((resolve) => {
    const root = playerOverlayRoot();
    const el = document.createElement("div");
    el.className = "tp-big";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "tpBigTitle");
    el.innerHTML = `
      <div class="tp-big-rays" aria-hidden="true"></div>
      <div class="tp-big-box">
        <div class="tp-big-kicker">${kicker}</div>
        <div class="tp-big-number">${big}</div>
        <div class="tp-big-title" id="tpBigTitle">${title}</div>
        <p class="tp-big-line">${line}</p>
        ${extra}
        <button type="button" class="btn btn-primary tp-big-btn">${button}</button>
      </div>`;
    root.appendChild(el);
    playerConfetti(el);
    playPlayerSound(sound);
    playerVibrate([80, 60, 80, 60, 200]);
    requestAnimationFrame(() => el.classList.add("show"));
    const btn = el.querySelector(".tp-big-btn");
    setTimeout(() => btn.focus({ preventScroll: true }), 300);
    btn.addEventListener("click", () => {
      el.classList.remove("show");
      setTimeout(() => {
        el.remove();
        resolve();
      }, 300);
    });
  });
}

function rewardsBetween(fromLevel, toLevel) {
  const inRange = (item) => !item.achievement && !item.season && item.level > fromLevel && item.level <= toLevel;
  const parts = [];
  PLAYER_AVATARS.filter(inRange).forEach((item) => parts.push(`${item.icon} Avatar novo`));
  PLAYER_FRAMES.filter(inRange).forEach((item) => parts.push(`🖼️ Moldura ${item.name}`));
  PLAYER_COLORS.filter(inRange).forEach((item) => parts.push(`🎨 Cor ${item.name}`));
  PLAYER_BGS.filter(inRange).forEach((item) => parts.push(`${item.ultimate ? "✨" : "🖌️"} Fundo ${item.name}`));
  PLAYER_LEVEL_TITLES.filter((t) => t.min > fromLevel && t.min <= toLevel).forEach((t) => parts.push(`${t.icon} Título ${t.name}`));
  return parts;
}

function showPlayerLevelUp(fromLevel, state) {
  const title = playerLevelTitle(state.level);
  const lines = (PLAYER_LEVEL_LINES.find((t) => state.level < t.below) || PLAYER_LEVEL_LINES[0]).lines;
  const rewards = rewardsBetween(fromLevel, state.level);
  const jumped = state.level - fromLevel;
  return showPlayerBigScreen({
    kicker: jumped > 1 ? `LEVEL UP ×${jumped}!` : "LEVEL UP!",
    big: `<span class="tp-big-small">Nível</span> ${state.level}`,
    title: `${title.icon} ${escapeHtml(title.name)}`,
    line: playerRandom(lines),
    extra: rewards.length
      ? `<div class="tp-big-rewards"><span>🎁 Desbloqueou:</span>${rewards.map((r) => `<span class="tp-chip">${r}</span>`).join("")}</div>`
      : "",
  });
}

function showPlayerWelcome(state) {
  const unlocked = state.achievements.filter((a) => a.unlocked).length;
  return showPlayerBigScreen({
    kicker: "🎮 PERFIL DE JOGADOR LIBERADO",
    big: `<span class="tp-big-small">Você já é nível</span> ${state.level}`,
    title: `${state.title.icon} ${escapeHtml(state.title.name)}`,
    line: `Contei seus treinos antigos: ${formatPlayerNumber(state.xp)} XP e ${unlocked} ${unlocked === 1 ? "conquista" : "conquistas"}${state.streak.current ? `, com streak de ${state.streak.current} ${state.streak.current === 1 ? "dia" : "dias"} 🔥` : ""}. Daqui pra frente, cada treino sobe a barra.`,
    button: "Bora subir de nível! 🚀",
  });
}

/* ---------------------------------------------------------------------
 * Conferência: calcula, compara com o "seen", comemora e avisa a tela
 * ------------------------------------------------------------------- */
let tobaPlayerState = null;
let playerCheckTimer = null;
let playerCheckReason = "";

function tobaPlayerCheck({ reason = "", silent = false } = {}) {
  if (reason) playerCheckReason = reason;
  clearTimeout(playerCheckTimer);
  playerCheckTimer = setTimeout(() => {
    const why = playerCheckReason;
    playerCheckReason = "";
    runPlayerCheck(why, silent);
  }, 200);
}

// Abriu o Toba no mês da temporada: grava a visita (uma vez por temporada).
function markPlayerSeasonVisit() {
  if (!isPlayerDbLoaded || playerIsNew) return;
  const today = toIsoDate();
  const hits = playerSeasonsOn(today);
  if (!hits.length) return;
  if (!playerDb.seasons || typeof playerDb.seasons !== "object") playerDb.seasons = {};
  const fresh = hits.filter((hit) => !playerDb.seasons[hit.key]);
  if (!fresh.length) return;
  fresh.forEach((hit) => { playerDb.seasons[hit.key] = today; });
  savePlayerDb();
}

function runPlayerCheck(reason, silent) {
  let state;
  try {
    markPlayerSeasonVisit();
  } catch (err) {
    console.warn("Perfil do jogador: não marquei a temporada", err);
  }
  try {
    state = computePlayer();
  } catch (err) {
    console.error("Perfil do jogador: erro no cálculo", err);
    return null;
  }
  tobaPlayerState = state;
  document.dispatchEvent(new CustomEvent("toba:player", { detail: state }));
  // Algum banco ilegível ou perfil travado: só mostra, não comemora nem grava.
  if (!state.ok || !isPlayerDbLoaded) return state;

  const seen = playerDb.seen;
  const unlocked = state.achievements.filter((a) => a.unlocked);
  if (playerIsNew) {
    seen.xp = state.xp;
    seen.level = state.level;
    seen.achievements = unlocked.map((a) => a.id);
    savePlayerDb();
    if (state.xp > 0 && !silent) queuePlayerCelebration(() => showPlayerWelcome(state));
    return state;
  }

  const before = playerLevelInfo(seen.xp);
  const gained = state.xp - seen.xp;
  const fresh = unlocked.filter((a) => !seen.achievements.includes(a.id)).sort((a, b) => a.date.localeCompare(b.date));
  const leveled = state.level > seen.level;
  if (gained === 0 && !fresh.length && state.level === seen.level) return state;

  if (!silent) {
    if (gained > 0) queuePlayerCelebration(() => showPlayerXpGain(gained, before, state, reason));
    fresh.forEach((a) => queuePlayerCelebration(() => showPlayerAchievement(a)));
    if (leveled) {
      const fromLevel = seen.level;
      queuePlayerCelebration(() => showPlayerLevelUp(fromLevel, state));
    }
  }
  seen.xp = state.xp;
  seen.level = state.level; // perdeu XP (apagou treino): desce sem aviso
  seen.achievements = [...new Set([...seen.achievements, ...fresh.map((a) => a.id)])];
  savePlayerDb();
  return state;
}
