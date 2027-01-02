/* =====================================================================
 * 🗡️ Toba RPG (v2.23) · regras puras, SÓ LEITURA
 * - Lê TOBA_HEALTH_DB, TOBA_ROUTINE_DB, TOBA_BANK_DB e TOBA_DRIVE_DB direto
 *   do localStorage e nunca grava nada em nenhum deles.
 * - Tudo é CALCULADO (igual ao XP do Perfil): atributos, classe, boss da
 *   semana e o 🏆 Cemitério dos Bosses saem do histórico. Apagou um treino,
 *   o número desce junto; o histórico antigo já conta.
 * - O único dado gravado é playerDb.rpg.seenBoss (toba-player.js / perfil-rpg.js):
 *   a segunda-feira do último boss cuja explosão já passou na tela.
 * - Carregado ANTES do toba-player.js em toda página do player (as conquistas
 *   rpg-* entram no álbum por calcRpgPlayer dentro do computePlayer).
 *   Precisa do health-metrics.js antes (calcWorkoutLift, kg igual ao Hall).
 * ===================================================================== */

// Atributos 1–99 (v2.27, conta refeita com o Rafa: "pra chegar no 99, 50% do ano monstro,
// 40% top e 10% ok"). Cada dia vira estrelas: ⭐ dia ok, ⭐⭐ dia top, ⭐⭐⭐ dia monstro.
// 99 = RPG_STARS_99 estrelas nos últimos 365 dias (RPG_WINDOW) = exatamente esse ano.
// nível = 1 + 98 × (estrelas ÷ 99)^0,75: o começo anda, o fim é grind.
// Ids gravados em lugar nenhum, mas não renomear (aparecem nas classes).
const RPG_STARS_99 = Math.round(365 * (0.5 * 3 + 0.4 * 2 + 0.1 * 1)); // 876
const RPG_ATTRS = [
  { id: "forca", icon: "💪", name: "Força", short: "FOR", color: "#f85149" },
  { id: "vigor", icon: "🦵", name: "Vigor", short: "VIG", color: "#3fb950" },
  { id: "sabedoria", icon: "🧠", name: "Sabedoria", short: "SAB", color: "#a371f7" },
  { id: "ouro", icon: "💰", name: "Ouro", short: "OUR", color: "#e3b341" },
].map((a) => ({ ...a, day: 3, T: RPG_STARS_99 }));
const RPG_MAX = 99;
const RPG_WINDOW = 365; // dias que contam pro atributo
const RPG_CURVE = 0.75;
const RPG_SLEEP_OK = 360; // 6 h: piso do Lich
// 📏 Régua do jogador: o "dia normal" dele (MEDIANA do histórico inteiro). Não sobe a cada
// recorde (um dia de 30 mil passos não mexe na mediana) e tem teto, pra nunca virar
// "100 km por dia". Pouco dado ainda = régua padrão até juntar RPG_RULER_MIN dias.
const RPG_RULER_MIN = 14;
const RPG_RULER_DEFAULT = { stepsBase: 6000, liftBase: 150, tasksBase: 4 };

// Classe = maior atributo. Equilibrado (diferença ≤ 3 com todos 10+) = Paladino.
const RPG_CLASSES = {
  forca: { icon: "⚔️", name: "Bárbaro", line: "Resolve tudo no braço. Até pote de azeitona." },
  vigor: { icon: "🏹", name: "Andarilho", line: "Conhece cada calçada torta de SP pelo nome." },
  sabedoria: { icon: "🔮", name: "Mago", line: "Dorme bem, risca tarefa e ainda solta feitiço." },
  ouro: { icon: "💰", name: "Mercador", line: "Pix só sai com autorização do conselho de anciões." },
  paladino: { icon: "🛡️", name: "Paladino", line: "Equilibrado igual café coado na V60: na medida." },
  aldeao: { icon: "🐣", name: "Aldeão", line: "Todo herói começou varrendo a taverna." },
};

function rpgPct(vals, p) {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))];
}

// Média "aparada" (tira os 10% mais baixos e os 10% mais altos): um recorde ou um dia
// largado não mexe nela. É a "tua média" que o ❔ mostra.
function rpgAvg(vals) {
  if (!vals.length) return 0;
  const s = [...vals].sort((x, y) => x - y);
  const cut = Math.floor(s.length * 0.1);
  const mid = s.slice(cut, s.length - cut);
  return mid.reduce((acc, v) => acc + v, 0) / mid.length;
}

// v2.36 🦵 Vigor mais duro e SEM esteira (Rafa: "se tirar 4k?", "tem que dar pra atingir",
// "não quero ter que subir a média 25% toda semana"):
// - os primeiros 4.000 passos do dia não contam (é andar pela casa); bike/elíptico conta metade (1 km = 500 passos, v2.43);
// - a régua é a MEDIANA do que passou de 4 mil, de todo o histórico ANTES do mês;
// - fica TRAVADA o mês inteiro e cada dia ganha a estrela pela régua do mês dele:
//   estrela ganha nunca some (melhorar não tira estrela de dia antigo);
// - ⭐ 90% da régua · ⭐⭐ +10% · ⭐⭐⭐ +25% (do que passa de 4 mil).
const RPG_VIGOR_FREE = 4000;
// v2.43 🚴 bike/elíptico vale METADE (Rafa: "pedalar é fácil; 9 km a pé = 18 km de bike"):
// no Kraken 2 km pedalados = 1 km andado; no Vigor 1 km pedalado = 500 passos.
// Vale a partir da semana de 30/11/2026: semana, estrela e boss antigos ficam como estavam.
const RPG_RIDE_KM = 0.5;
const RPG_RIDE_FROM = "2026-11-30";
function rpgRideFactor(date) { return date >= RPG_RIDE_FROM ? RPG_RIDE_KM : 1; }
function rpgVigorVal(d) {
  return Math.max(0, d.steps - RPG_VIGOR_FREE) + d.rideEq * 1000;
}
function rpgMedian(vals) {
  if (!vals.length) return 0;
  const s = [...vals].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function rpgVigorThr(med) {
  const m = Math.max(500, med);
  const a = RPG_VIGOR_FREE + rpgRound(m * 0.9, 100);
  const b = Math.max(a + 100, RPG_VIGOR_FREE + rpgRound(m * 1.1, 100));
  const c = Math.max(b + 100, RPG_VIGOR_FREE + rpgRound(m * 1.25, 100));
  return [a, b, c];
}
// régua de cada mês ("2026-11" → [⭐, ⭐⭐, ⭐⭐⭐] em passos do dia, já com os 4 mil)
function rpgVigorRulers(series, today) {
  const dates = Object.keys(series).sort();
  const val = (date) => (series[date].steps + series[date].rideEq * 1000 > 0 ? rpgVigorVal(series[date]) : null);
  const all = dates.map(val).filter((v) => v != null);
  const fallback = all.length >= RPG_RULER_MIN ? rpgMedian(all) : RPG_RULER_DEFAULT.stepsBase - RPG_VIGOR_FREE;
  const months = [...new Set(dates.map((d) => d.slice(0, 7)).concat(today.slice(0, 7)))].sort();
  const out = {};
  months.forEach((mo) => {
    const before = dates.filter((d) => d < `${mo}-01`).map(val).filter((v) => v != null);
    out[mo] = { thr: rpgVigorThr(before.length >= RPG_RULER_MIN ? rpgMedian(before) : fallback), own: before.length >= RPG_RULER_MIN };
  });
  return out;
}

// v2.29 (Rafa: "tua média = ⭐⭐, passou 10% = ⭐⭐⭐"). Régua igual pra todo atributo:
// ⭐ chegou perto (80% da média) · ⭐⭐ bateu a média · ⭐⭐⭐ passou 10% da média.
// A média é do histórico inteiro, então anda devagar (nunca pula a cada recorde).
function rpgRuler(series, sleepGoal, today) {
  const days = Object.values(series);
  const pick = (fn) => days.map(fn).filter((v) => v > 0);
  const steps = pick((d) => d.steps + d.rideEq * 1000);
  const lift = pick((d) => d.reps + d.kg / 100);
  const tasks = pick((d) => d.tasks);
  const D = RPG_RULER_DEFAULT;
  const vigorMonths = rpgVigorRulers(series, today || Object.keys(series).sort().pop() || "2000-01-01");
  const vigorNow = vigorMonths[(today || "").slice(0, 7)] || Object.values(vigorMonths).pop() || { thr: rpgVigorThr(RPG_RULER_DEFAULT.stepsBase - RPG_VIGOR_FREE), own: false };
  const own = { steps: vigorNow.own, lift: lift.length >= 8, tasks: tasks.length >= RPG_RULER_MIN };
  // 💪 pontos de treino (1 repetição = 1, 100 kg = 1)
  const fAvg = Math.max(10, Math.round(own.lift ? rpgAvg(lift) : D.liftBase));
  // 🧠 tarefas por dia
  const tAvg = Math.max(1, Math.round(own.tasks ? rpgAvg(tasks) : D.tasksBase));
  const stars = (avg, step) => [Math.max(step, rpgRound(avg * 0.8, step)), avg, Math.max(avg + step, rpgRound(avg * 1.1, step))];
  return {
    own,
    days: { steps: steps.length, lift: lift.length, tasks: tasks.length },
    vigor: vigorNow.thr, // v2.36: régua travada do mês (antes: stars(sAvg, 100))
    vigorMonths,
    forca: stars(fAvg, 1),
    tasks: [tAvg, Math.max(tAvg + 1, Math.ceil(tAvg * 1.1))],
    sleep: sleepGoal,
  };
}

// 🧠 ⭐ dormiu a meta OU fez a média de tarefas · ⭐⭐ os dois · ⭐⭐⭐ os dois + 10% de tarefas
function rpgWisdomStars(sleepMin, tasks, ruler) {
  const sl = sleepMin >= ruler.sleep;
  const tk = tasks >= ruler.tasks[0];
  if (sl && tasks >= ruler.tasks[1]) return 3;
  if (sl && tk) return 2;
  return sl || tk ? 1 : 0;
}

// Estrelas do dia: 0 nada, 1 ⭐ ok, 2 ⭐⭐ top, 3 ⭐⭐⭐ monstro
function rpgStarsOf(v, [ok, top, mon]) {
  return v >= mon ? 3 : v >= top ? 2 : v >= ok ? 1 : 0;
}

// Bosses da semana: um por semana, em rodízio entre os que têm dado.
// id NUNCA muda (vira conquista rpg-b-<id> e o item do Perfil).
const RPG_BOSSES = [
  { id: "golem", attr: "forca", icon: "🗿", name: "Golem de Concreto da Marginal", unit: "reps",
    task: (t) => `Treinar com ${rpgFmt(t)}+ reps no dia`,
    lore: "Feito do concreto que sobrou da obra da Marginal. Só cai na base da repetição.",
    death: "Virou brita. A prefeitura já vai usar pra tapar buraco." },
  { id: "dragao", attr: "vigor", icon: "🐲", name: "Dragão do Sedentarismo", unit: "passos",
    task: (t) => `${rpgFmt(t)}+ passos no dia`,
    lore: "Dorme no sofá em cima de uma pilha de controle remoto. Odeia passo.",
    death: "Tomou tanto passo na cara que foi morar numa academia." },
  { id: "kraken", attr: "vigor", icon: "🦑", name: "Kraken do Sofá", unit: "km",
    task: (t) => `${rpgFmt(t, 1)}+ km no dia`,
    lore: "Oito tentáculos, todos segurando você no sofá. Só solta com quilômetro.",
    death: "Foi devolvido pro fundo do mar. O sofá agradece." },
  { id: "lich", attr: "sabedoria", icon: "💀", name: "Lich da Insônia", unit: "min",
    task: (t) => `Dormir ${rpgFmtSleep(t)}+ na noite`,
    lore: "Rouba o sono de quem rola o feed às 2h da manhã. Fraco contra travesseiro.",
    death: "Dormiu pra sempre. Literalmente. Que descanse em paz (e em silêncio)." },
  { id: "hidra", attr: "sabedoria", icon: "🐍", name: "Hidra da Procrastinação", unit: "tarefas",
    task: (t) => `${t}+ ${t === 1 ? "tarefa feita" : "tarefas feitas"} no dia`,
    lore: "Corta uma tarefa, nascem duas. Só morre riscando a lista todo dia.",
    death: "Todas as cabeças riscadas. Até a do \"amanhã eu faço\"." },
  { id: "goblin", attr: "ouro", icon: "👺", name: "Goblin do Pix", unit: "dias",
    task: () => "Fechar o dia dentro do ritmo do Gastos",
    lore: "Mora no app do banco e sussurra \"compra, tá barato\". Odeia orçamento.",
    death: "Ficou sem saldo e foi despejado do app do banco." },
];
const RPG_EPOCH = "2024-01-01"; // segunda-feira: base do rodízio

// ✨ Boss DOURADO (v2.25, ideia do Rafa): cada 10 vitórias contra UM boss dão 1 🎟️ ficha
// lendária DAQUELE boss (10 Krakens = ficha de Kraken). Na semana em que ele aparece, gastar
// a ficha deixa ele dourado = dobro de dificuldade e dobro de XP. A escolha fica em
// playerDb.rpg.golden (segundas-feiras).
// v2.42 (Rafa: "100 bosses pra 1 RGB, 600 semanas, tamo apelando"; "1 ano pra completar
// todos os boss RGB"): ficha dourada = cada 3 vitórias contra QUALQUER boss, vale em qualquer
// boss; ficha RGB = cada 2 dourados. Simulado: jogador bom (ganha ~95% normal, 85% dourado,
// 70% RGB) fecha os 6 RGB em ~70 semanas; perfeito ~43; normal ~2 anos e meio.
// O contador novo começa na semana de 30/11/2026; a sobra das fichas da regra velha continua.
const RPG_TICKET_EVERY = 3; // Rafa: "a cada 3 normal = ficha dourada"
const RPG_TICKET_START = "2026-11-30";
const RPG_TICKET_OLD = 10; // regra velha (até 30/11): sobra continua valendo
const RPG_RGB_OLD = 10;
const RPG_BOSS_XP = 100; // XP por boss derrotado (dourado = ×2)
const RPG_GOLD_HOW = {
  golem: "dobro de reps no dia",
  dragao: "dobro do extra de passos acima da tua média",
  kraken: "dobro de km no dia",
  lich: "a meta de sono inteira e 2 noites a mais",
  hidra: "dobro de tarefas no dia",
  goblin: "os 7 dias da semana no ritmo",
};

// 🎟️ ficha dourada (v2.42: uma pilha só, vale em qualquer boss). Pra não mexer no resto do
// código, devolve { bossId: mesma ficha } + all. next = vitórias que faltam pra próxima.
function rpgTickets(graveyard, weeks) {
  // 🏅 Rafa: "deixa as fichas antigas, conquista é conquista": o que sobrou da regra velha
  // (10 vitórias contra o MESMO boss = 1 ficha dele) até a semana de 30/11 continua valendo,
  // e agora vale em qualquer boss. A ficha gasta na semana de 30/11 sai dessa sobra.
  let old = 0;
  RPG_BOSSES.forEach((b) => {
    const kills = graveyard.filter((w) => w.boss.id === b.id && w.monday < RPG_TICKET_START).length;
    const used = weeks.filter((w) => w.boss.id === b.id && w.golden && w.monday <= RPG_TICKET_START).length;
    old += Math.max(0, Math.floor(kills / RPG_TICKET_OLD) - used);
  });
  const kills = graveyard.filter((w) => w.monday >= RPG_TICKET_START).length;
  const used = weeks.filter((w) => w.golden && w.monday > RPG_TICKET_START).length;
  const earned = Math.floor(kills / RPG_TICKET_EVERY);
  const all = { have: old + Math.max(0, earned - used), earned, old, next: RPG_TICKET_EVERY - (kills % RPG_TICKET_EVERY) };
  const out = { all };
  RPG_BOSSES.forEach((b) => { out[b.id] = all; });
  return out;
}

// 🌈 Boss RGB PISCANTE (v2.25, ideia do Rafa): cada 10 bosses DOURADOS derrotados (de
// qualquer tipo) dão 1 🌈 ficha RGB, que vale no boss de qualquer semana. RGB = TRIPLO da
// meta do boss e tem que bater os 7 dias da semana. Triplo de XP + troféu ULTRA RARO.
// Gravado em playerDb.rpg.rgb (segundas-feiras).
const RPG_RGB_EVERY = 2; // v2.42: era 10
const RPG_RGB_HOW = {
  golem: "triplo de reps no dia, os 7 dias",
  dragao: "triplo do extra de passos acima da tua média, os 7 dias",
  kraken: "triplo de km no dia, os 7 dias",
  lich: "a meta de sono inteira, as 7 noites",
  hidra: "triplo de tarefas no dia, os 7 dias",
  goblin: "os 7 dias da semana no ritmo",
};
const RPG_MODE_XP = { "": 1, gold: 2, rgb: 3 };

/* ---------------------------------------------------------------------
 * 🎒 Inventário e itens (v2.30, ideia do Rafa: "ter um inventário... item lendário
 * remove 1 vida do boss, item que tira 5% do boss de hoje... uns 30 itens").
 * - Item NÃO é guardado como "quantidade": a mochila é CALCULADA =
 *   tudo que dropou na ⚔️ Batalha do Loot (playerDb.rpg.loot[segunda].items)
 *   menos tudo que foi usado (playerDb.rpg.used = [{ id, date, monday }]).
 * - Efeito no boss (rpgBossWeek): cut = desafio do dia mais baixo (só naquele dia),
 *   heart = tira 1 ❤️, revive = conta ONTEM como batido, xp = +50% de XP do boss.
 *   Efeito na batalha (battle): shield/slow/luck/crit/magnet, gasto ao começar a luta.
 * - Ids NUNCA mudam (ficam gravados no loot e no used).
 * ------------------------------------------------------------------- */
const RPG_RARITIES = {
  comum: { name: "Comum", color: "#9da7b3", order: 0 },
  raro: { name: "Raro", color: "#58a6ff", order: 1 },
  epico: { name: "Épico", color: "#bc8cff", order: 2 },
  lendario: { name: "Lendário", color: "#f2c14e", order: 3 },
};
const RPG_ITEMS = [
  // ⚪ comuns
  { id: "pocao-acida", icon: "🧪", name: "Poção Ácida", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Derrete um pedacinho do desafio. Cheiro de limpa-forno." },
  { id: "pao-queijo", icon: "🧀", name: "Pão de Queijo da Taverna", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Quentinho. A moral sobe, o desafio desce." },
  { id: "cafe-v60", icon: "☕", name: "Café Coado na V60", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Na medida. Igual Paladino." },
  { id: "bolacha", icon: "🍪", name: "Bolacha (ou Biscoito)", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "O boss parou pra discutir o nome. Perdeu tempo." },
  { id: "meia-sorte", icon: "🧦", name: "Meia da Sorte", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Furada no dedão. Funciona mesmo assim." },
  { id: "garrafinha", icon: "🥤", name: "Garrafinha d'Água", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Hidratação: o buff que ninguém leva a sério." },
  { id: "balao", icon: "🎈", name: "Balão de Festa Murcho", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Estoura do lado do boss. Susto barato." },
  { id: "vela", icon: "🕯️", name: "Vela de Aniversário Usada", rarity: "comum", fx: { cut: 0.05, when: "today" }, joke: "Faz um pedido: desafio 5% menor." },
  { id: "bandaid", icon: "🩹", name: "Band-aid do Cloba", rarity: "comum", fx: { battle: "shield", n: 1 }, joke: "Não cura nada, mas tu se sente protegido." },
  { id: "banana", icon: "🍌", name: "Banana Pré-Treino", rarity: "comum", fx: { battle: "slow", n: 0.15 }, joke: "Potássio puro. Os alvos ficam com preguiça." },
  // 🔵 raros
  { id: "elixir-azul", icon: "💙", name: "Elixir Azul", rarity: "raro", fx: { cut: 0.1, when: "today" }, joke: "Gosto de chiclete de tutti-frutti. Mas funciona." },
  { id: "marmita", icon: "🍱", name: "Marmita da Mãe", rarity: "raro", fx: { cut: 0.1, when: "today" }, joke: "Arroz soltinho e amor. O boss sente o cheiro e amolece." },
  { id: "fone", icon: "🎧", name: "Fone com Playlist de Treino", rarity: "raro", fx: { cut: 0.1, when: "today" }, joke: "Toca a música certa e o corpo vai sozinho." },
  { id: "pergaminho", icon: "📜", name: "Pergaminho Anti-Preguiça", rarity: "raro", fx: { cut: 0.1, when: "today2" }, joke: "Escrito por um monge que acordava 5h. Sem soneca." },
  { id: "mapa", icon: "🗺️", name: "Mapa Rabiscado", rarity: "raro", fx: { cut: 0.1, when: "today2" }, joke: "Atalho desenhado num guardanapo de padaria." },
  { id: "cristal", icon: "🔮", name: "Cristal Roxo de Feira", rarity: "raro", fx: { cut: 0.15, when: "today" }, joke: "Custou R$ 10 na feira hippie. Pior que funciona." },
  { id: "escudo", icon: "🛡️", name: "Escudo de Tampa de Panela", rarity: "raro", fx: { battle: "shield", n: 2 }, joke: "Faz um barulho horrível. O boss erra de susto." },
  { id: "trevo", icon: "🍀", name: "Trevo de 4 Folhas", rarity: "raro", fx: { battle: "luck", n: 1 }, joke: "Achado no canteiro da Marginal. Sorte pura." },
  { id: "lupa", icon: "🔍", name: "Lupa do Crítico", rarity: "raro", fx: { battle: "crit", n: 0.2 }, joke: "Mostra o ponto fraco do boss. Ele tem vários." },
  // 🟣 épicos
  { id: "ampulheta", icon: "⏳", name: "Ampulheta Rachada", rarity: "epico", fx: { cut: 0.15, when: "yday" }, joke: "Comprada num brechó do futuro. Rachada, mas ainda volta 1 dia." },
  { id: "trombeta", icon: "📯", name: "Trombeta de Guerra", rarity: "epico", fx: { cut: 0.1, when: "rest" }, joke: "Toca e o exército inteiro acorda. Até o vizinho." },
  { id: "caldeirao", icon: "🍲", name: "Sopa da Vó no Caldeirão", rarity: "epico", fx: { cut: 0.2, when: "today" }, joke: "Receita secreta. Ninguém sabe o que tem. Ninguém pergunta." },
  { id: "espelho", icon: "🪞", name: "Espelho Que Mente", rarity: "epico", fx: { cut: 0.25, when: "today" }, joke: "Mostra o boss menor do que ele é. E ele acredita." },
  { id: "varinha", icon: "🪄", name: "Varinha de Espetinho", rarity: "epico", fx: { xp: 0.5 }, joke: "Cheiro de churrasco. O XP vem atrás do cheiro." },
  { id: "ima", icon: "🧲", name: "Ímã de Loot", rarity: "epico", fx: { battle: "magnet", n: 1 }, joke: "Puxa o 3º item mesmo sem combo perfeito." },
  { id: "cronometro", icon: "⏱️", name: "Cronômetro Congelado", rarity: "epico", fx: { battle: "slow", n: 0.35 }, joke: "O tempo anda devagar. Os alvos também." },
  // 🟡 lendários
  { id: "coracao-dragao", icon: "❤️‍🔥", name: "Coração de Dragão", rarity: "lendario", fx: { heart: 1 }, joke: "Ainda quente. O dragão nem percebeu que ficou sem." },
  { id: "espada-cloba", icon: "🗡️", name: "Espada Lendária do Cloba", rarity: "lendario", fx: { heart: 1 }, joke: "Forjada com a teimosia de quem nunca pula treino." },
  { id: "pena-fenix", icon: "🪶", name: "Pena de Fênix", rarity: "lendario", fx: { revive: "yday" }, joke: "A fênix renasce das cinzas. Teu ontem também." },
  { id: "estrela-cadente", icon: "🌟", name: "Estrela Cadente", rarity: "lendario", fx: { heart: 1, xp: 0.5 }, joke: "Faz um pedido. O boss não vai gostar." },
  // 🔥 v2.41 itens de DESAFIO (ideia do Rafa): deixam o desafio de HOJE mais difícil (up),
  // mas se tu bater, ganha o prêmio (win): heart = o golpe vale +N ❤️, xp = +% de XP do boss
  // se ele cair, battle = +1 ⚔️ Batalha do Loot nessa semana. Não vale no Goblin.
  { id: "pimenta", icon: "🌶️", name: "Pimenta do Desafio", rarity: "comum", fx: { up: 0.15, win: { heart: 1 } }, joke: "Arde na boca, arde na perna. Vale a pena." },
  { id: "corda", icon: "🪢", name: "Corda de Pular Embolada", rarity: "comum", fx: { up: 0.15, win: { xp: 0.25 } }, joke: "Primeiro desembola. Depois pula. Depois chora." },
  { id: "tenis-furado", icon: "👟", name: "Tênis Furado", rarity: "comum", fx: { up: 0.2, win: { heart: 1 } }, joke: "Entra pedrinha. Tu anda mais bravo. Bate mais forte." },
  { id: "sino", icon: "🔔", name: "Sino do Desafio", rarity: "comum", fx: { up: 0.2, win: { xp: 0.3 } }, joke: "Tocou o sino: o boss sabe que tu veio pra briga." },
  { id: "halter-pet", icon: "🏋️", name: "Halter de Garrafa PET", rarity: "raro", fx: { up: 0.25, win: { heart: 1 } }, joke: "Cheio de areia da praia. Pesa mais do que parece." },
  { id: "megafone", icon: "📣", name: "Megafone do Treinador", rarity: "raro", fx: { up: 0.25, win: { xp: 0.4 } }, joke: "MAIS UMA! MAIS UMA! (era a última, ele mentiu)" },
  { id: "mochila-pedra", icon: "🪨", name: "Mochila de Pedra", rarity: "raro", fx: { up: 0.3, win: { battle: 1 } }, joke: "Treino de monge. Tirou a mochila? Ganhou outra luta." },
  { id: "gelo-cafe", icon: "🧊", name: "Gelo no Café", rarity: "raro", fx: { up: 0.3, win: { xp: 0.5 } }, joke: "Café gelado no inverno. Sofrimento escolhido." },
  { id: "dado-torto", icon: "🎲", name: "Dado Viciado ao Contrário", rarity: "raro", fx: { up: 0.3, win: { heart: 1 } }, joke: "Sempre cai no pior número. Tu ganha mesmo assim." },
  { id: "furacao", icon: "🌪️", name: "Furacão de Bolso", rarity: "epico", fx: { up: 0.4, win: { battle: 1 } }, joke: "Bagunça o dia inteiro. No fim, mais uma luta." },
  { id: "bigorna", icon: "🔨", name: "Bigorna no Bolso", rarity: "epico", fx: { up: 0.4, win: { heart: 2 } }, joke: "Rasga a calça. Mas o golpe vale por três." },
  { id: "vulcao", icon: "🌋", name: "Vulcão Portátil", rarity: "epico", fx: { up: 0.4, win: { xp: 1 } }, joke: "Não leva no avião. Dobra o XP do boss." },
  { id: "mascara", icon: "🎭", name: "Máscara de Gladiador", rarity: "epico", fx: { up: 0.35, win: { battle: 1 } }, joke: "A plateia grita. Tu volta pra arena." },
  { id: "coroa-teimoso", icon: "👑", name: "Coroa do Rei Teimoso", rarity: "lendario", fx: { up: 0.5, win: { heart: 1, battle: 1 } }, joke: "Pesa meio desafio. O rei não desiste nunca." },
  { id: "meteoro", icon: "☄️", name: "Meteoro na Mochila", rarity: "lendario", fx: { up: 0.5, win: { heart: 2, xp: 0.5 } }, joke: "Metade do céu nas costas. O boss vê e treme." },
];
const RPG_ITEM = Object.fromEntries(RPG_ITEMS.map((x) => [x.id, x]));
// Chance de cada raridade por nota da batalha (soma 100)
const RPG_DROP_ODDS = {
  S: { comum: 30, raro: 36, epico: 24, lendario: 10 },
  A: { comum: 45, raro: 34, epico: 17, lendario: 4 },
  B: { comum: 60, raro: 29, epico: 10, lendario: 1 },
  C: { comum: 75, raro: 21, epico: 4, lendario: 0 },
};
const RPG_RARITY_ORDER = ["comum", "raro", "epico", "lendario"];

function rpgPlayerRpg() {
  try {
    return (typeof playerDb !== "undefined" && playerDb && playerDb.rpg) || {};
  } catch (err) {
    return {};
  }
}

// [{ id, date, monday }] de itens usados (boss ou batalha)
function rpgItemUses() {
  const u = rpgPlayerRpg().used;
  return Array.isArray(u) ? u.filter((x) => x && RPG_ITEM[x.id] && rpgIso(x.date) && rpgIso(x.monday)) : [];
}

// { segunda: { date, grade, hits, crits, misses, total, ko, perfect, items: [ids] } }
function rpgLootLog() {
  const l = rpgPlayerRpg().loot;
  return l && typeof l === "object" && !Array.isArray(l) ? l : {};
}

// ⚔️ Batalhas do Loot da semana (v2.41): 1 + as ganhas com item de 🔥 desafio.
// Chaves: "segunda" (1ª luta) e "segunda#2", "segunda#3"... (extras).
function rpgLootWeek(data) {
  const log = rpgLootLog();
  const m = data && data.monday;
  if (!m) return { keys: [], last: null, left: 0, allowed: 0, next: "" };
  const keys = Object.keys(log).filter((k) => k === m || k.startsWith(`${m}#`)).sort();
  const allowed = 1 + ((data.current && data.current.monday === m && data.current.extraFights) || 0);
  let n = 2;
  while (log[`${m}#${n}`]) n += 1;
  return { keys, last: keys.length ? log[keys[keys.length - 1]] : null, left: Math.max(0, allowed - keys.length), allowed, next: log[m] ? `${m}#${n}` : m };
}

// 🎒 mochila = dropado − usado. { id: quantidade } (só o que tem > 0)
function rpgInventory() {
  const have = {};
  Object.values(rpgLootLog()).forEach((r) => (Array.isArray(r && r.items) ? r.items : []).forEach((id) => {
    if (RPG_ITEM[id]) have[id] = (have[id] || 0) + 1;
  }));
  rpgItemUses().forEach((u) => { if (have[u.id]) have[u.id] -= 1; });
  Object.keys(have).forEach((id) => { if (have[id] <= 0) delete have[id]; });
  return have;
}

// Explicação curta do efeito (uma linha), usada no inventário e na batalha
function rpgItemFxText(item) {
  const f = item.fx;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const parts = [];
  if (f.heart) parts.push(`Tira ${f.heart} ❤️ do boss da semana`);
  if (f.revive) parts.push("ONTEM conta como batido");
  if (f.cut && f.when === "today") parts.push(`Desafio de HOJE ${pct(f.cut)} menor`);
  if (f.cut && f.when === "today2") parts.push(`Desafio de hoje e amanhã ${pct(f.cut)} menor`);
  if (f.cut && f.when === "rest") parts.push(`Desafio ${pct(f.cut)} menor de hoje até domingo`);
  if (f.cut && f.when === "yday") parts.push(`Refaz ONTEM com desafio ${pct(f.cut)} menor`);
  if (f.xp) parts.push(`+${pct(f.xp)} de XP se o boss cair`);
  if (f.up) {
    parts.push(`🔥 Desafio de HOJE ${pct(f.up)} MAIOR`);
    const w = f.win || {};
    const prize = [];
    if (w.heart) prize.push(`o golpe vale ${w.heart + 1} ❤️`);
    if (w.battle) prize.push(`+${w.battle} ⚔️ Batalha do Loot na semana`);
    if (w.xp) prize.push(`+${pct(w.xp)} de XP se o boss cair`);
    parts.push(`Bateu? ${prize.join(" e ")}`);
  }
  if (f.battle === "shield") parts.push(`Batalha do Loot: começa com +${f.n} ❤️`);
  if (f.battle === "slow") parts.push(`Batalha do Loot: alvos ${pct(f.n)} mais lentos`);
  if (f.battle === "luck") parts.push("Batalha do Loot: 1º item sobe uma raridade");
  if (f.battle === "crit") parts.push("Batalha do Loot: crítico mais fácil");
  if (f.battle === "magnet") parts.push("Batalha do Loot: 3º item garantido");
  return parts.join(". ");
}

// Sorteia o loot. opts: { perfect, luck, magnet }; rand = Math.random (teste passa outro)
function rpgRollLoot(grade, opts = {}, rand = Math.random) {
  const odds = RPG_DROP_ODDS[grade] || RPG_DROP_ODDS.C;
  const rollRarity = (floor = 0) => {
    let r = rand() * 100;
    let pick = "comum";
    for (const k of RPG_RARITY_ORDER) {
      if (r < odds[k]) { pick = k; break; }
      r -= odds[k];
    }
    return RPG_RARITY_ORDER[Math.max(floor, RPG_RARITY_ORDER.indexOf(pick))];
  };
  const pickItem = (rarity) => {
    const pool = RPG_ITEMS.filter((x) => x.rarity === rarity);
    return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))].id;
  };
  const out = [];
  const first = rollRarity();
  const up = opts.luck ? RPG_RARITY_ORDER[Math.min(3, RPG_RARITY_ORDER.indexOf(first) + 1)] : first;
  out.push(pickItem(up));
  out.push(pickItem(rollRarity()));
  if (opts.perfect || opts.magnet) out.push(pickItem(rollRarity(1))); // 3º: raro ou melhor
  return out;
}

// Pode usar esse item no boss agora? { ok, why }
function rpgCanUseItem(itemId, data) {
  const item = RPG_ITEM[itemId];
  if (!item) return { ok: false, why: "Item desconhecido." };
  if (item.fx.battle) return { ok: false, why: "Esse é de batalha: tu escolhe ele na tela do 🎁 Loot da semana, antes de começar a luta." };
  const cur = data && data.current;
  if (!cur) return { ok: false, why: "Ainda não tem boss essa semana." };
  if (cur.defeated) return { ok: false, why: "O boss da semana já caiu. Guarda pro próximo! 🎒" };
  if (cur.status !== "live") return { ok: false, why: "Essa semana já acabou." };
  const today = data.today;
  if (rpgItemUses().some((u) => u.date === today && !RPG_ITEM[u.id].fx.battle)) return { ok: false, why: "Um item por dia. Amanhã tem mais! 🎒" };
  const yday = tobaAddDays(today, -1);
  const f = item.fx;
  const dayOf = (date) => cur.days.find((d) => d.date === date);
  if (f.cut && cur.boss.id === "goblin") return { ok: false, why: "O 👺 Goblin não aceita desconto. Dinheiro é dinheiro. Usa um lendário." };
  if (f.when === "yday" || f.revive) {
    if (yday < cur.monday) return { ok: false, why: "Ontem foi semana passada. Esse item só volta um dia dentro da semana." };
    if (dayOf(yday) && dayOf(yday).hit) return { ok: false, why: "Ontem tu já bateu. Não precisa! 💪" };
  }
  if (f.cut && f.when === "today" && dayOf(today) && dayOf(today).hit) return { ok: false, why: "Hoje tu já bateu. Guarda pra um dia difícil. 🎒" };
  if (f.up && cur.boss.id === "goblin") return { ok: false, why: "O 👺 Goblin não aceita desafio. Dinheiro é dinheiro." };
  if (f.up && dayOf(today) && dayOf(today).hit) return { ok: false, why: "Hoje tu já bateu. Desafio é ANTES de bater! Usa amanhã cedo. 🔥" };
  return { ok: true, why: "" };
}

function rpgRgbWeeks() {
  try {
    const g = typeof playerDb !== "undefined" && playerDb && playerDb.rpg && playerDb.rpg.rgb;
    return new Set(Array.isArray(g) ? g.filter(rpgIso) : []);
  } catch (err) {
    return new Set();
  }
}

function rpgRgbSetup(boss, setup, sleepGoal, ruler) {
  const low = ruler ? ruler.vigor[1] : RPG_RULER_DEFAULT.stepsBase;
  if (boss.id === "golem") return { target: setup.target * 3, hp: 7 };
  if (boss.id === "dragao") return { target: rpgRound(low + Math.max(500, setup.target - low) * 3, 500), hp: 7 };
  if (boss.id === "kraken") return { target: setup.target * 3, hp: 7 };
  if (boss.id === "lich") return { target: Math.max(sleepGoal, setup.target), hp: 7 };
  if (boss.id === "hidra") return { target: setup.target * 3, hp: 7 };
  return { target: 1, hp: 7 };
}

function rpgGoldenWeeks() {
  try {
    const g = typeof playerDb !== "undefined" && playerDb && playerDb.rpg && playerDb.rpg.golden;
    return new Set(Array.isArray(g) ? g.filter(rpgIso) : []);
  } catch (err) {
    return new Set();
  }
}

// Desafio do boss dourado: "o dobro" de verdade onde dá (semana só tem 7 dias)
function rpgGoldSetup(boss, setup, sleepGoal, ruler) {
  const low = ruler ? ruler.vigor[1] : RPG_RULER_DEFAULT.stepsBase;
  if (boss.id === "golem") return { target: setup.target * 2, hp: setup.hp };
  if (boss.id === "dragao") return { target: rpgRound(low + Math.max(500, setup.target - low) * 2, 500), hp: setup.hp };
  if (boss.id === "kraken") return { target: setup.target * 2, hp: setup.hp };
  if (boss.id === "lich") return { target: Math.max(sleepGoal, setup.target), hp: Math.min(7, setup.hp + 2) };
  if (boss.id === "hidra") return { target: setup.target * 2, hp: setup.hp };
  return { target: 1, hp: 7 };
}

// Falas do Cloba quando o boss cai (sorteio fixo pela semana)
const RPG_KILL_LINES = [
  "Nunca foi sorte, Cloba. Nunca foi sorte. 🙏",
  "Chama o SAMU pro boss que aqui é só treino.",
  "Esse boss vai precisar de um ano de terapia.",
  "O Killua viu e já tá pedindo autógrafo.",
  "Diablo IV? Fichinha. Aqui é Toba RPG.",
  "Dropou loot e dignidade. Só uma das duas presta.",
  "O Gon tá cheirando o loot. Deixa ele.",
  "Boss nerfado na base da disciplina. GG EZ.",
];

/* ---------------------------------------------------------------------
 * Ajudinhas
 * ------------------------------------------------------------------- */
function rpgFmt(n, decimals = 0) {
  return Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function rpgFmtSleep(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function rpgIso(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function rpgReadRaw(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { ok: true, data: {} };
    const data = JSON.parse(raw);
    return { ok: Boolean(data && typeof data === "object" && !Array.isArray(data)), data: data && typeof data === "object" ? data : {} };
  } catch (err) {
    return { ok: false, data: {} };
  }
}

function rpgMonday(iso) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toIsoDate(date);
}

function rpgDaysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
}

function rpgDay(series, date) {
  if (!series[date]) series[date] = { reps: 0, kg: 0, steps: 0, km: 0, trainKm: 0, rideKm: 0, rideEq: 0, sleepMin: 0, tasks: 0, ritmo: null, ouroStars: 0, trained: false, xp: { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 } };
  return series[date];
}

/* ---------------------------------------------------------------------
 * 💰 Ouro: dias dentro do ritmo do orçamento (mesma conta do Cofre do Gastos:
 * orçamento diário líquido × dias passados − gasto à vista do mês ≥ 0).
 * Mês sem orçamento diário = não conta. Só lê o TOBA_BANK_DB.
 * ------------------------------------------------------------------- */
function rpgBankStart(bank) {
  const s = String((bank.config && bank.config.startDate) || "");
  if (s.includes("/")) {
    const [d, m, y] = s.split("/");
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return rpgIso(s) ? s : "";
}

// stars (opcional) recebe as estrelas do 💰: ⭐ no ritmo, ⭐⭐ no ritmo e o dia não
// passou do orçamento do dia, ⭐⭐⭐ no ritmo gastando até metade do orçamento do dia.
// 💰 ⭐ até 20% acima do orçamento do dia · ⭐⭐ dentro · ⭐⭐⭐ 10% abaixo (ou mais)
function rpgGoldStars(spent, net) {
  if (!(net > 0)) return 0;
  const e = 0.005;
  return spent <= net * 0.9 + e ? 3 : spent <= net + e ? 2 : spent <= net * 1.2 + e ? 1 : 0;
}

function rpgBankRitmo(bank, today, stars = null, budget = null) {
  const out = {};
  const months = bank && bank.months && typeof bank.months === "object" ? bank.months : {};
  const spent = {};
  (Array.isArray(bank.transactions) ? bank.transactions : []).forEach((t) => {
    if (!t || !rpgIso(t.date)) return;
    spent[t.date] = (spent[t.date] || 0) + (Number(t.amount) || 0);
  });
  const start = rpgBankStart(bank);
  const thisMonth = today.slice(0, 7);
  Object.keys(months).filter((mk) => /^\d{4}-\d{2}$/.test(mk) && mk <= thisMonth).forEach((mk) => {
    const base = Number(months[mk] && months[mk].dailyBudget) || 0;
    if (base <= 0) return;
    const [y, m] = mk.split("-").map(Number);
    const total = new Date(y, m, 0).getDate();
    const snap = months[mk].fixedExpensesSnapshot;
    const fixedList = mk < thisMonth && Array.isArray(snap) ? snap : ((bank.config && bank.config.fixedExpenses) || []);
    const fixed = fixedList.reduce((acc, f) => acc + (Number(f && f.amount) || 0), 0);
    let inst = 0;
    (Array.isArray(bank.installments) ? bank.installments : []).forEach((p) => {
      if (!p || !p.startDate) return;
      const [sy, sm] = String(p.startDate).split("-").map(Number);
      const n = Number(p.totalInstallments) || 1;
      const diff = (y - sy) * 12 + (m - sm);
      if (diff >= 0 && diff < n) inst += (Number(p.totalAmount) || 0) / n;
    });
    const net = Math.max(base - inst / total - fixed / total, 0);
    if (net <= 0) return;
    let passed = 0;
    let cum = 0;
    for (let d = 1; d <= total; d++) {
      const iso = `${mk}-${String(d).padStart(2, "0")}`;
      if (iso > today) break;
      if (start && iso < start) continue;
      passed += 1;
      cum += spent[iso] || 0;
      out[iso] = cum <= net * passed + 0.005;
      if (stars) {
        // v2.29: 💰 só o dia, contra o orçamento do dia (igual aos outros: 10% de folga = ⭐⭐⭐)
        const daySpent = spent[iso] || 0;
        stars[iso] = rpgGoldStars(daySpent, net);
      }
      if (budget) budget[iso] = { net, spent: spent[iso] || 0 };
    }
  });
  return out;
}

/* ---------------------------------------------------------------------
 * Série por dia de tudo que dá ponto de atributo
 * ------------------------------------------------------------------- */
function rpgBuildSeries(today) {
  const series = {};
  const health = rpgReadRaw("TOBA_HEALTH_DB");
  const routine = rpgReadRaw("TOBA_ROUTINE_DB");
  const bank = rpgReadRaw("TOBA_BANK_DB");
  const drive = rpgReadRaw("TOBA_DRIVE_DB");
  const h = health.data;

  // 💪 Força + 🦵 km de treino
  (Array.isArray(h.workouts) ? h.workouts : []).forEach((w) => {
    if (!w || !rpgIso(w.date) || w.date > today) return;
    // 🤖 treino que o relógio gravou sozinho (caminhada automática) NÃO é exercício no RPG
    if (w.auto) return;
    const day = rpgDay(series, w.date);
    day.trained = true;
    if (typeof calcWorkoutLift === "function") {
      const lift = calcWorkoutLift(w, h);
      day.reps += Number(lift.reps) || 0;
      day.kg += Number(lift.kg) || 0;
    }
    const dist = Number(w.distanceKm) || 0;
    if (w.type === "walking") day.trainKm += dist;
    // 🚴 bike/elíptico não dá passo no relógio e pedalar é mais fácil: vale metade
    // (Kraken: 2 km = 1 km de treino; Vigor: 1 km = 500 passos). rideKm = km de verdade, rideEq = o que vale.
    if (["bike", "elliptical"].includes(w.type)) { const eq = dist * rpgRideFactor(w.date); day.rideKm += dist; day.rideEq += eq; day.trainKm += eq; }
  });

  // ⌚ passos, km e sono do relógio
  const watchDays = h.watch && h.watch.days && typeof h.watch.days === "object" ? h.watch.days : {};
  Object.keys(watchDays).forEach((date) => {
    if (!rpgIso(date) || date > today) return;
    const w = watchDays[date] || {};
    const steps = Number(w.steps) || 0;
    const km = (Number(w.distanceM) || 0) / 1000;
    const sleep = w.sleep && Number(w.sleep.min) > 0 ? Number(w.sleep.min) : 0;
    if (!steps && !km && !sleep) return;
    const day = rpgDay(series, date);
    day.steps = steps;
    day.km = km;
    day.sleepMin = sleep;
  });
  const sleepGoal = Math.max(RPG_SLEEP_OK, Number(h.watch && h.watch.goals && h.watch.goals.sleepMin) || 450);

  // ✅ tarefas do Routine (rotina marcada + sessões de Task feitas)
  const r = routine.data;
  (Array.isArray(r.log) ? r.log : []).forEach((entry) => {
    if (!entry || !rpgIso(entry.date) || entry.date > today) return;
    rpgDay(series, entry.date).tasks += 1;
  });
  (Array.isArray(r.oneoffs) ? r.oneoffs : []).forEach((o) => {
    (o && Array.isArray(o.sessions) ? o.sessions : []).forEach((s) => {
      if (!s || !s.doneAt || !rpgIso(s.date) || s.date > today) return;
      rpgDay(series, s.date).tasks += 1;
    });
  });

  // 💰 ritmo do Gastos
  const ouroStars = {};
  const budget = {};
  const ritmo = rpgBankRitmo(bank.data, today, ouroStars, budget);
  Object.keys(ritmo).forEach((date) => {
    const d = rpgDay(series, date);
    d.ritmo = ritmo[date];
    d.ouroStars = ouroStars[date] || 0;
    if (budget[date]) d.budget = budget[date];
  });

  // ⭐ estrelas de cada dia, na régua do jogador (xp = estrelas, 0 a 3)
  const ruler = rpgRuler(series, sleepGoal, today);
  Object.keys(series).forEach((date) => {
    const d = series[date];
    d.xp.forca = rpgStarsOf(d.reps + d.kg / 100, ruler.forca);
    const vm = ruler.vigorMonths[date.slice(0, 7)];
    d.xp.vigor = rpgStarsOf(rpgVigorVal(d) + RPG_VIGOR_FREE, vm ? vm.thr : ruler.vigor);
    d.xp.sabedoria = rpgWisdomStars(d.sleepMin, d.tasks, ruler);
    d.xp.ouro = d.ouroStars;
  });

  const trips = drive.data && Array.isArray(drive.data.trips) ? drive.data.trips : [];
  const arrived = trips.filter((t) => t && t.arrived && rpgIso(t.date) && t.date <= today).length;
  return {
    series, sleepGoal, arrived, ruler,
    ok: health.ok && routine.ok && bank.ok && drive.ok,
    has: { health: Boolean(h.workouts || h.watch), routine: Boolean(r.log), bank: Object.keys(ritmo).length > 0, drive: trips.length > 0 },
  };
}

// "paladino"/"aldeao" pelos níveis, ou "" (= classe do maior atributo)
function rpgClassOf(levels) {
  const max = Math.max(...levels);
  const min = Math.min(...levels);
  if (max <= 2) return "aldeao";
  if (max - min <= 3 && min >= 10) return "paladino";
  return "";
}

function rpgAttrLevel(points, T) {
  const p = Math.max(0, Math.min(1, points / T));
  return Math.min(RPG_MAX, 1 + Math.floor(98 * Math.pow(p, RPG_CURVE) + 1e-9));
}

// Pontos (na janela de 365 dias) pra estar no nível
function rpgAttrNeed(level, T) {
  return T * Math.pow((level - 1) / 98, 1 / RPG_CURVE);
}

/* ---------------------------------------------------------------------
 * 👹 Boss da semana
 * ------------------------------------------------------------------- */
function rpgRound(n, step) {
  return Math.round(n / step) * step;
}

// Desafio do boss tirado da média dos 28 dias ANTES da segunda-feira.
function rpgBossSetup(boss, series, monday, sleepGoal) {
  const vals = [];
  let trained = 0;
  for (let i = 28; i >= 1; i--) {
    const d = series[tobaAddDays(monday, -i)];
    if (!d) continue;
    if (boss.id === "golem" && d.reps > 0) { vals.push(d.reps); trained += 1; }
    if (boss.id === "dragao" && d.steps > 0) vals.push(d.steps);
    if (boss.id === "kraken" && (d.km + d.trainKm) > 0) vals.push(Math.max(d.km, d.trainKm));
    if (boss.id === "lich" && d.sleepMin > 0) vals.push(d.sleepMin);
    if (boss.id === "hidra" && d.tasks > 0) vals.push(d.tasks);
    if (boss.id === "goblin" && d.ritmo !== null) vals.push(d.ritmo ? 1 : 0);
  }
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const need = { golem: 2, dragao: 10, kraken: 10, lich: 10, hidra: 7, goblin: 10 }[boss.id];
  if (vals.length < need) return null;
  if (boss.id === "golem") return { target: Math.max(30, rpgRound(avg * 0.8, 5)), hp: Math.min(5, Math.max(2, Math.round(trained / 4))) };
  if (boss.id === "dragao") return { target: Math.max(3000, rpgRound(avg * 1.05, 500)), hp: 5 };
  if (boss.id === "kraken") return { target: Math.max(2, rpgRound(avg * 1.05, 0.5)), hp: 4 };
  if (boss.id === "lich") return { target: Math.min(sleepGoal, Math.max(RPG_SLEEP_OK, rpgRound(avg + 10, 5))), hp: 5 };
  if (boss.id === "hidra") return { target: Math.max(1, Math.round(avg)), hp: 5 };
  return { target: 1, hp: 5 };
}

function rpgBossValue(boss, d) {
  if (!d) return 0;
  return { golem: d.reps, dragao: d.steps, kraken: Math.max(d.km, d.trainKm), lich: d.sleepMin, hidra: d.tasks, goblin: d.ritmo ? 1 : 0 }[boss.id] || 0;
}

// mode: "" normal, "gold" ✨ dourado, "rgb" 🌈 RGB piscante
// uses (v2.30): itens 🎒 usados nessa semana [{ id, date }] (só os de boss contam aqui)
function rpgBossWeek(series, monday, today, sleepGoal, mode = "", ruler = null, uses = []) {
  const golden = mode === "gold";
  const rgb = mode === "rgb";
  const options = RPG_BOSSES.map((boss) => ({ boss, setup: rpgBossSetup(boss, series, monday, sleepGoal) })).filter((x) => x.setup);
  if (!options.length) return null;
  const weekNo = Math.floor(rpgDaysBetween(RPG_EPOCH, monday) / 7);
  const pick = options[((weekNo % options.length) + options.length) % options.length];
  const { boss } = pick;
  const baseSetup = pick.setup;
  const setup = rgb ? rpgRgbSetup(boss, baseSetup, sleepGoal, ruler) : golden ? rpgGoldSetup(boss, baseSetup, sleepGoal, ruler) : baseSetup;
  const sunday = tobaAddDays(monday, 6);
  // 🎒 efeitos dos itens: desconto por dia, corações arrancados por dia, dia revivido, XP
  const cut = {};
  const icons = {};
  const bonus = {};
  const revived = new Set();
  let xpMul = 1;
  const up = {};
  const win = {};
  const mark = (date, icon) => { (icons[date] = icons[date] || []).push(icon); };
  (uses || []).forEach((u) => {
    const item = RPG_ITEM[u.id];
    if (!item || item.fx.battle || u.date < monday || u.date > sunday) return;
    const f = item.fx;
    const yday = tobaAddDays(u.date, -1);
    if (f.cut && boss.id !== "goblin") {
      let dates = [u.date];
      if (f.when === "today2") dates = [u.date, tobaAddDays(u.date, 1)];
      if (f.when === "yday") dates = [yday];
      if (f.when === "rest") for (let d = tobaAddDays(u.date, 1); d <= sunday; d = tobaAddDays(d, 1)) dates.push(d);
      dates.filter((d) => d >= monday && d <= sunday).forEach((d) => { cut[d] = Math.min(0.5, (cut[d] || 0) + f.cut); mark(d, item.icon); });
    }
    if (f.revive && yday >= monday) { revived.add(yday); mark(yday, item.icon); }
    if (f.heart) { bonus[u.date] = (bonus[u.date] || 0) + f.heart; mark(u.date, item.icon); }
    if (f.xp) xpMul = Math.max(xpMul, 1 + f.xp);
    // 🔥 desafio: meta de hoje maior, prêmio se bater
    if (f.up && boss.id !== "goblin") {
      up[u.date] = Math.min(1, (up[u.date] || 0) + f.up);
      const w = (win[u.date] = win[u.date] || { heart: 0, xp: 0, battle: 0 });
      const fw = f.win || {};
      w.heart += fw.heart || 0;
      w.xp = Math.max(w.xp, fw.xp || 0);
      w.battle += fw.battle || 0;
      mark(u.date, item.icon);
    }
  });
  let extraFights = 0;
  const days = [];
  let hits = 0;
  let itemHits = 0;
  let killDate = "";
  for (let i = 0; i < 7; i++) {
    const date = tobaAddDays(monday, i);
    const d = series[date];
    const value = rpgBossValue(boss, d);
    const future = date > today;
    // 👺 Goblin: o dia de hoje ainda não fechou (pode estourar até a meia-noite)
    const pending = boss.id === "goblin" && date === today;
    const mul = 1 - (cut[date] || 0) + (up[date] || 0);
    const target = mul !== 1 ? (boss.id === "hidra" ? Math.max(1, Math.ceil(setup.target * mul)) : setup.target * mul) : setup.target;
    const real = !future && !pending && (boss.id === "goblin" ? Boolean(d && d.ritmo === true) : value >= target - 1e-9);
    const hit = real || (!future && revived.has(date));
    if (hit) {
      hits += 1;
      if (hits === setup.hp && !killDate) killDate = date;
    }
    // 🔥 bateu o desafio do item: prêmio
    const won = real && win[date] ? win[date] : null;
    if (won) {
      if (won.heart) {
        hits += won.heart;
        itemHits += won.heart;
        if (hits >= setup.hp && !killDate) killDate = date;
      }
      if (won.xp) xpMul = Math.max(xpMul, 1 + won.xp);
      extraFights += won.battle;
    }
    if (bonus[date] && !future) {
      hits += bonus[date];
      itemHits += bonus[date];
      if (hits >= setup.hp && !killDate) killDate = date;
    }
    days.push({ date, value, hit, future, pending, today: date === today, target, cut: cut[date] || 0, up: up[date] || 0, win: win[date] || null, won: Boolean(won), revived: revived.has(date) && !real, items: icons[date] || [] });
  }
  const defeated = hits >= setup.hp;
  const status = defeated ? "won" : sunday < today ? "fled" : "live";
  const lines = RPG_KILL_LINES;
  return {
    monday, sunday, boss, golden, rgb, mode, xp: Math.round(RPG_BOSS_XP * RPG_MODE_XP[mode] * (defeated ? xpMul : 1)), xpMul, itemHits, baseTarget: baseSetup.target, baseHp: baseSetup.hp, target: setup.target, hp: setup.hp, hits: Math.min(hits, setup.hp), extra: Math.max(0, hits - setup.hp),
    left: Math.max(0, setup.hp - hits), defeated, killDate, status, days, weekNo, extraFights,
    line: lines[((weekNo % lines.length) + lines.length) % lines.length],
  };
}

/* ---------------------------------------------------------------------
 * Tudo junto: calcRpg(today) -> ficha, boss da semana e cemitério
 * ------------------------------------------------------------------- */
function calcRpg(todayInput) {
  const today = rpgIso(todayInput) ? todayInput : toIsoDate(todayInput || new Date());
  const built = rpgBuildSeries(today);
  const { series } = built;
  const dates = Object.keys(series).sort();
  const monday = rpgMonday(today);
  const lastMonday = tobaAddDays(monday, -7);

  const totals = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 }; // últimos 365 dias
  const totalsBefore = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 }; // janela que fechou domingo passado
  const winStart = tobaAddDays(today, -(RPG_WINDOW - 1));
  const beforeEnd = tobaAddDays(monday, -1);
  const beforeStart = tobaAddDays(beforeEnd, -(RPG_WINDOW - 1));
  const todayPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  const weekPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  const lastWeekPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  dates.forEach((date) => {
    const xp = series[date].xp;
    RPG_ATTRS.forEach((a) => {
      if (date >= winStart) totals[a.id] += xp[a.id];
      if (date >= beforeStart && date <= beforeEnd) totalsBefore[a.id] += xp[a.id];
      if (date === today) todayPts[a.id] += xp[a.id];
      if (date >= monday) weekPts[a.id] += xp[a.id];
      else if (date >= lastMonday) lastWeekPts[a.id] += xp[a.id];
    });
  });
  // nível do atributo antes desta semana (pra mostrar ▲ quanto subiu)
  const attrs = RPG_ATTRS.map((a) => {
    const level = rpgAttrLevel(totals[a.id], a.T);
    const before = rpgAttrLevel(totalsBefore[a.id], a.T);
    const floor = rpgAttrNeed(level, a.T);
    const next = level >= RPG_MAX ? null : rpgAttrNeed(level + 1, a.T);
    const ratio = next === null ? 1 : Math.min(1, (totals[a.id] - floor) / (next - floor));
    return { ...a, points: totals[a.id], level, before, ratio, next, today: todayPts[a.id], week: weekPts[a.id], lastWeek: lastWeekPts[a.id] };
  });

  // Classe
  const sorted = [...attrs].sort((a, b) => b.level - a.level || b.points / b.k - a.points / a.k);
  let classId = rpgClassOf(attrs.map((a) => a.level)) || sorted[0].id;
  const cls = RPG_CLASSES[classId];
  const className = cls.name; // v2.27: sem "do Asfalto" (Rafa: "não encaixou no RPG")
  const power = attrs.reduce((s, a) => s + a.level, 0);

  // Bosses: toda semana desde o 1º dado (+28 dias de média) até a atual
  const graveyard = [];
  const weeks = []; // toda semana com boss, em ordem (quests de sequência e 7 de 7)
  const fights = {}; // { bossId: { seen, won, fled, last } } = toda semana que ele apareceu
  let current = null;
  const goldenWeeks = rpgGoldenWeeks();
  const rgbWeeks = rpgRgbWeeks();
  const usesBy = {};
  rpgItemUses().forEach((u) => { (usesBy[u.monday] = usesBy[u.monday] || []).push(u); });
  let rgbUsed = 0;
  if (dates.length) {
    let m = tobaAddDays(rpgMonday(dates[0]), 7);
    let guard = 0;
    while (m <= monday && guard < 1500) {
      const week = rpgBossWeek(series, m, today, built.sleepGoal, rgbWeeks.has(m) ? "rgb" : goldenWeeks.has(m) ? "gold" : "", built.ruler, usesBy[m] || []);
      if (week && m === monday) current = week;
      if (week) {
        fights[week.boss.id] = fights[week.boss.id] || { seen: 0, won: 0, fled: 0, last: "", goldUsed: 0 };
        if (week.golden) fights[week.boss.id].goldUsed += 1;
        if (week.rgb) rgbUsed += 1;
        const f = fights[week.boss.id];
        f.seen += 1;
        if (week.defeated) f.won += 1;
        else if (week.status === "fled") f.fled += 1;
        f.last = week.monday;
      }
      if (week) weeks.push(week);
      if (week && week.defeated) graveyard.push(week);
      m = tobaAddDays(m, 7);
      guard += 1;
    }
  }
  // Ficha só pode ser gasta se o boss turbinado ainda dá pra matar nos dias que sobram
  const could = (mode) => {
    if (!current || current.status !== "live" || current.golden || current.rgb) return false;
    const w = rpgBossWeek(series, monday, today, built.sleepGoal, mode, built.ruler, usesBy[monday] || []);
    return Boolean(w) && w.left <= w.days.filter((d) => d.future || d.today || d.pending).length;
  };
  const canGold = could("gold");
  const canRgb = could("rgb");
  const killsByBoss = {};
  graveyard.forEach((w) => { killsByBoss[w.boss.id] = (killsByBoss[w.boss.id] || 0) + 1; });

  return {
    today, monday, series, attrs, classId, cls, className, arrived: built.arrived, power,
    current, graveyard, weeks, killsByBoss, fights, canGold, canRgb,
    tickets: rpgTickets(graveyard, weeks),
    goldKills: graveyard.filter((w) => w.golden).length,
    rgbKills: graveyard.filter((w) => w.rgb).length,
    rgbTicket: (() => {
      // sobra da regra velha (10 dourados = 1 RGB) continua valendo
      const oldGk = graveyard.filter((w) => w.golden && w.monday < RPG_TICKET_START).length;
      const oldUsed = weeks.filter((w) => w.rgb && w.monday < RPG_TICKET_START).length;
      const old = Math.max(0, Math.floor(oldGk / RPG_RGB_OLD) - oldUsed);
      const gk = graveyard.filter((w) => w.golden && w.monday >= RPG_TICKET_START).length;
      const used = weeks.filter((w) => w.rgb && w.monday >= RPG_TICKET_START).length;
      const earned = Math.floor(gk / RPG_RGB_EVERY);
      return { have: old + Math.max(0, earned - used), earned, old, next: RPG_RGB_EVERY - (gk % RPG_RGB_EVERY), rgbUsedAll: rgbUsed };
    })(), sleepGoal: built.sleepGoal, ruler: built.ruler, ok: built.ok, has: built.has,
  };
}

/* ---------------------------------------------------------------------
 * Conquistas do RPG (cat "rpg"): entram no álbum do Perfil pelo computePlayer.
 * Item novo do Perfil = avatar com achievement: "rpg-b-<boss>" (toba-player.js).
 * ------------------------------------------------------------------- */
const RPG_ACHIEVEMENTS = [
  ...RPG_BOSSES.map((b) => ({
    id: `rpg-b-${b.id}`, cat: "rpg", tier: "prata", icon: b.icon, name: `Caiu: ${b.name}`,
    desc: `${b.death} Dropou o avatar ${b.icon} no 🧱 Personalizar.`,
    hint: `Derrote o ${b.name} quando ele aparecer como boss da semana (🗡️ Toba RPG no Perfil).`,
    metric: (s) => s[`rpgB_${b.id}`], goal: 1,
  })),
  { id: "rpg-1", cat: "rpg", tier: "bronze", icon: "🗡️", name: "Primeiro sangue (pixelado)", desc: "Primeiro boss da semana derrotado. Os bosses já tão comentando no grupo deles.", hint: "Derrote um boss da semana no 🗡️ Toba RPG.", metric: (s) => s.rpgBosses, goal: 1 },
  { id: "rpg-5", cat: "rpg", tier: "prata", icon: "⚔️", name: "Matador de chefão", desc: "5 bosses no chão. O sindicato dos bosses abriu processo.", hint: "Derrote 5 bosses da semana.", metric: (s) => s.rpgBosses, goal: 5 },
  { id: "rpg-10", cat: "rpg", tier: "ouro", icon: "🏹", name: "Caçador de Bosses", desc: "10 bosses derrotados. Teu nome tá no cartaz de procurado do submundo.", hint: "Derrote 10 bosses da semana.", metric: (s) => s.rpgBosses, goal: 10, title: "🗡️ Caçador de Bosses" },
  { id: "rpg-25", cat: "rpg", tier: "ouro", icon: "🪦", name: "Coveiro oficial", desc: "25 túmulos no Cemitério dos Bosses. Já dá pra cobrar visita.", hint: "Derrote 25 bosses da semana.", metric: (s) => s.rpgBosses, goal: 25 },
  { id: "rpg-52", cat: "rpg", tier: "lenda", icon: "👑", name: "Um ano de pancadaria", desc: "52 bosses: um ano inteiro de semana vencida. Nunca foi sorte, Cloba. Nunca foi sorte.", hint: "Derrote 52 bosses da semana.", metric: (s) => s.rpgBosses, goal: 52, title: "👑 Rei dos Bosses" },
  { id: "rpg-ouro", cat: "rpg", tier: "ouro", icon: "✨", name: "Midas da porrada", desc: "Derrotou um boss DOURADO. Dobro de suor, dobro de XP, e o boss virou barra de ouro.", hint: "Derrote o mesmo boss 10 vezes, ganhe a 🎟️ ficha lendária dele e derrote ele DOURADO.", metric: (s) => s.rpgGold, goal: 1, title: "✨ Midas da Porrada" },
  { id: "rpg-ouro5", cat: "rpg", tier: "lenda", icon: "🏛️", name: "Tesouro dos bosses", desc: "5 bosses dourados no chão. O Banco Central quer saber de onde veio tanto ouro.", hint: "Derrote 5 bosses dourados.", metric: (s) => s.rpgGold, goal: 5 },
  { id: "rpg-rgb", cat: "rpg", tier: "rgb", icon: "🌈", name: "BOSS RGB PISCANTE", desc: "Derrubou um boss RGB: triplo de meta, os 7 dias da semana sem falhar um. Isso não é treino, é setup gamer com LED. ULTRA RARO.", hint: "Derrote 10 bosses DOURADOS, ganhe a 🌈 ficha RGB e derrote o boss RGB batendo os 7 dias da semana.", metric: (s) => s.rpgRgb, goal: 1, title: "🌈 Lenda RGB" },
  // ⚔️ Quests do RPG (v2.26, pedido do Rafa: "vê se não falta mais")
  { id: "rpg-7de7", cat: "rpg", tier: "prata", icon: "📅", name: "7 de 7", desc: "Bateu a meta do boss TODOS os dias da semana. Ele já tava morto na sexta, e tu continuou batendo no caixão.", hint: "Bata a meta do boss da semana nos 7 dias (segunda a domingo).", metric: (s) => s.rpgPerfect, goal: 1 },
  { id: "rpg-7de7x10", cat: "rpg", tier: "lenda", icon: "🗓️", name: "Calendário de sangue", desc: "10 semanas de 7 de 7. O boss já pede folga no domingo.", hint: "Feche 10 semanas batendo a meta do boss nos 7 dias.", metric: (s) => s.rpgPerfect, goal: 10 },
  { id: "rpg-seq4", cat: "rpg", tier: "ouro", icon: "🔥", name: "Ninguém foge", desc: "4 semanas seguidas sem boss fugir. A notícia correu no submundo.", hint: "Derrote o boss da semana 4 semanas seguidas.", metric: (s) => s.rpgStreak, goal: 4 },
  { id: "rpg-seq12", cat: "rpg", tier: "lenda", icon: "☄️", name: "Trimestre do terror", desc: "12 semanas seguidas de boss no chão. Os bosses fizeram greve.", hint: "Derrote o boss da semana 12 semanas seguidas.", metric: (s) => s.rpgStreak, goal: 12, title: "☄️ Terror dos Bosses" },
  { id: "rpg-50", cat: "rpg", tier: "ouro", icon: "🧪", name: "Meio caminho do 99", desc: "Um atributo no 50. No RuneScape isso é só 1/4 do XP. Aqui também tá longe, mas é bonito.", hint: "Leve qualquer atributo do RPG ao nível 50.", metric: (s) => s.rpgAttrMax, goal: 50 },
  { id: "rpg-99", cat: "rpg", tier: "lenda", icon: "💎", name: "Capa do 99", desc: "Um atributo no MÁXIMO: 876⭐ em um ano. Pode usar a capa.", hint: "Leve qualquer atributo do RPG ao 99.", metric: (s) => s.rpgAttrMax, goal: 99, title: "💎 Capa do 99" },
  { id: "rpg-paladino", cat: "rpg", tier: "ouro", icon: "🛡️", name: "Paladino de verdade", desc: "Os quatro atributos parelhos e no 30+. Nem só braço, nem só perna, nem só planilha.", hint: "Fique com os 4 atributos a 3 níveis um do outro, todos no 30 ou mais.", metric: (s) => s.rpgPaladin30, goal: 1 },
  { id: "rpg-4x99", cat: "rpg", tier: "rgb", icon: "👑", name: "Quatro noventa e nove", desc: "Força, Vigor, Sabedoria e Ouro no 99 AO MESMO TEMPO. Isso não existe. Tu existe?", hint: "Os 4 atributos no 99 no mesmo dia.", metric: (s) => s.rpgAll99, goal: 1, title: "👑 Max Total" },
  { id: "rpg-zoo-ouro", cat: "rpg", tier: "lenda", icon: "🏆", name: "Bestiário de ouro", desc: "Derrubou cada tipo de boss na versão DOURADA. O zoológico virou joalheria.", hint: "Derrote cada um dos bosses na versão ✨ dourada.", metric: (s) => s.rpgGoldKinds, goal: RPG_BOSSES.length },
  { id: "rpg-rgb3", cat: "rpg", tier: "rgb", icon: "🖥️", name: "Setup completo", desc: "3 bosses RGB no chão. Teclado, mouse e gabinete piscando em sincronia.", hint: "Derrote 3 bosses 🌈 RGB.", metric: (s) => s.rpgRgb, goal: 3 },
  { id: "rpg-zoo-rgb", cat: "rpg", tier: "rgb", icon: "🦄", name: "Arco-íris completo", desc: "Todos os tipos de boss derrotados no RGB. Nem o Cloba acreditou, e olha que ele escreveu isso.", hint: "Derrote cada um dos bosses na versão 🌈 RGB.", metric: (s) => s.rpgRgbKinds, goal: RPG_BOSSES.length, mystery: true },
  // 👿 Boss do Sono (v2.58)
  { id: "rpg-sono1", cat: "rpg", tier: "bronze", icon: "👿", name: "Primeira noite de paz", desc: "Venceu o primeiro nível do Boss do Sono. O travesseiro te aplaudiu de pé.", hint: "Vença um nível do 👿 Boss do Sono (Toba Health).", metric: (s) => s.sonoWins, goal: 1 },
  { id: "rpg-sono-crit", cat: "rpg", tier: "prata", icon: "💥", name: "Dedo longe do Short", desc: "10 noites críticas: deitou na hora e largou o celular. O algoritmo tá em terapia.", hint: "Faça 10 noites com crítico no 👿 Boss do Sono.", metric: (s) => s.sonoCrits, goal: 10 },
  { id: "rpg-sono-trono", cat: "rpg", tier: "ouro", icon: "🛌", name: "Rei do Travesseiro", desc: "Derrotou a forma final do Lich da Insônia. A madrugada não te conhece mais.", hint: "Chegue na hora de deitar final do 👿 Boss do Sono.", metric: (s) => s.sonoThrone, goal: 1, title: "🛌 Rei do Travesseiro" },
  { id: "rpg-sono-defesa", cat: "rpg", tier: "lenda", icon: "👑", name: "Trono blindado", desc: "12 semanas defendendo o trono. Agora dormir cedo é quem tu é.", hint: "Defenda o trono do 👿 Boss do Sono por 12 semanas.", metric: (s) => s.sonoDefends, goal: 12 },
  // 👹 Boss da Dieta (v2.58)
  { id: "rpg-dieta1", cat: "rpg", tier: "bronze", icon: "🍗", name: "Coxinha no chão", desc: "Venceu o primeiro nível do Boss da Dieta. Foi pra marmita dormir em paz.", hint: "Vença um nível do 👹 Boss da Dieta (Ozemtoba).", metric: (s) => s.dietWins, goal: 1 },
  { id: "rpg-dieta-crit", cat: "rpg", tier: "prata", icon: "💥", name: "Regra é regra", desc: "15 dias críticos: todas as refeições do plano, sem inventar moda.", hint: "Faça 15 dias com crítico no 👹 Boss da Dieta.", metric: (s) => s.dietCrits, goal: 15 },
  { id: "rpg-dieta-trono", cat: "rpg", tier: "ouro", icon: "🍱", name: "Rei da Marmita", desc: "Derrubou o Dragão da Larica. A geladeira agora te obedece.", hint: "Vença a forma final do 👹 Boss da Dieta.", metric: (s) => s.dietThrone, goal: 1, title: "🍱 Rei da Marmita" },
  { id: "rpg-dieta-defesa", cat: "rpg", tier: "lenda", icon: "👑", name: "Marmita blindada", desc: "12 semanas defendendo o trono. Isso não é mais dieta, é quem tu é.", hint: "Defenda o trono do 👹 Boss da Dieta por 12 semanas.", metric: (s) => s.dietDefends, goal: 12 },
  // 🎒 Inventário e ⚔️ Batalha do Loot (v2.30)
  { id: "rpg-loot1", cat: "rpg", tier: "bronze", icon: "🎁", name: "Abriu o baú", desc: "Primeira Batalha do Loot. O baú rangeu, tu sorriu.", hint: "Faça a 🎁 Batalha do Loot da semana no 🗡️ Toba RPG (aba 🎒 Mochila).", metric: (s) => s.rpgLoots, goal: 1 },
  { id: "rpg-loot10", cat: "rpg", tier: "prata", icon: "🎒", name: "Mochila de aventureiro", desc: "10 semanas de loot. A mochila já tem cheiro de taverna.", hint: "Faça a Batalha do Loot em 10 semanas.", metric: (s) => s.rpgLoots, goal: 10 },
  { id: "rpg-perfeito", cat: "rpg", tier: "prata", icon: "🎯", name: "Combo perfeito", desc: "Batalha do Loot sem deixar UM alvo passar. O boss pediu replay.", hint: "Acerte todos os alvos numa Batalha do Loot (treino não conta).", metric: (s) => s.rpgPerfectLoot, goal: 1 },
  { id: "rpg-nota-s", cat: "rpg", tier: "ouro", icon: "🎖️", name: "Nota S", desc: "Nocaute, zero erro e muito crítico. Professor de Educação Física chorou.", hint: "Tire nota S numa Batalha do Loot (treino não conta).", metric: (s) => s.rpgGradeS, goal: 1 },
  { id: "rpg-crit100", cat: "rpg", tier: "ouro", icon: "💥", name: "Cem críticos", desc: "100 CRÍTICOS somando todas as Batalhas do Loot. Dedo de pianista.", hint: "Some 100 críticos nas Batalhas do Loot (treino não conta).", metric: (s) => s.rpgCrits, goal: 100 },
  { id: "rpg-lendario", cat: "rpg", tier: "lenda", icon: "🌟", name: "Brilho lendário", desc: "Dropou um item LENDÁRIO. O baú até tremeu.", hint: "Tire um item lendário na Batalha do Loot.", metric: (s) => s.rpgLegendDrop, goal: 1 },
  { id: "rpg-golpe", cat: "rpg", tier: "prata", icon: "🗡️", name: "Golpe de item", desc: "Usou um item da mochila no boss. Estratégia é treino também.", hint: "Use um item da 🎒 Mochila no boss da semana.", metric: (s) => s.rpgItemsUsed, goal: 1 },
  { id: "rpg-colecao", cat: "rpg", tier: "lenda", icon: "📦", name: "Colecionador da taverna", desc: "Já teve TODOS os itens do Toba RPG. O Cloba vai ter que forjar mais.", hint: "Tire cada um dos itens na Batalha do Loot pelo menos uma vez.", metric: (s) => s.rpgItemKinds, goal: RPG_ITEMS.length, mystery: true },
  { id: "rpg-zoo", cat: "rpg", tier: "lenda", icon: "📖", name: "Bestiário completo", desc: "Derrotou todos os tipos de boss do Toba. O Cloba vai ter que inventar mais.", hint: "Derrote cada um dos bosses do Toba RPG pelo menos uma vez.", metric: (s) => s.rpgKinds, goal: RPG_BOSSES.length, mystery: true },
];

/* =====================================================================
 * 👹 Boss da Dieta (v2.58): campanha do Ozemtoba, à parte do rodízio.
 * Mora aqui (e não no diet-metrics.js) porque o Perfil soma o XP em toda
 * página e já carrega este arquivo. Só lê o TOBA_DIET_DB (data.boss.runs).
 * O dano vem de SEGUIR o plano: comer menos ou pular nunca machuca o boss.
 * Contas do dia iguais às do dietDay (diet-metrics.js): mudou lá, mude aqui.
 * ===================================================================== */
const DIET_BOSS_FORMS = [
  { icon: "🍗", name: "Coxinha Mutante", hp: 60, lore: "Nasceu numa estufa de padaria às 6h e nunca mais esfriou." },
  { icon: "🥤", name: "Gosma do Refri 2 Litros", hp: 70, lore: "Dorme na porta da geladeira. Sussurra \"só um golinho\"." },
  { icon: "🍕", name: "Borda Recheada Assassina", hp: 80, lore: "Ataca toda sexta à noite, com cupom de desconto." },
  { icon: "🍩", name: "Bruxa da Rosquinha", hp: 90, lore: "Joga feitiço de granulado em quem passa perto da copa do trampo." },
];
const DIET_BOSS_FINAL = { icon: "🐉", name: "Dragão da Larica, forma final", hp: 100, lore: "Acorda às 23h com fome de tudo. Fraco contra marmita pronta." };
const DIET_BOSS_XP = 100;
const DIET_BOSS_XP_DEFEND = 50;
const DIET_BOSS_FREE_MAX = 2; // dias sem refeição no plano que ainda dão dano, por nível

// Dano de um dia: 10 pelas refeições certinhas, 5 pela proteína, 5 do crítico
function calcDietBossDay(data, iso, today) {
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const num = (v) => (v !== null && v !== undefined && Number(v) > 0 ? Number(v) : null);
  const frozen = iso < today && data.days && data.days[iso] && typeof data.days[iso] === "object" ? data.days[iso] : null;
  const wd = new Date(`${iso}T12:00:00`).getDay();
  const plan = list(data.plan && data.plan.slots);
  const slots = frozen && Array.isArray(frozen.slots) ? list(frozen.slots) : plan.filter((s) => (Array.isArray(s.days) ? s.days.includes(wd) : true) && list(s.items).length);
  const goal = frozen || data.goal || {};
  const log = list(data.log).filter((l) => l.date === iso);
  // mesma regra da dietMatchLog (diet-metrics.js): plano trocado, a anotação acha a refeição pelo nome
  const plain = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
  const match = {};
  slots.forEach((s) => { const l = log.find((x) => x.slotId === s.id); if (l) match[s.id] = l; });
  const lost = log.filter((l) => l.slotId && !l.off && !slots.some((s) => s.id === l.slotId));
  slots.forEach((s) => {
    const i = match[s.id] ? -1 : lost.findIndex((l) => plain(l.name) === plain(s.name));
    if (i >= 0) match[s.id] = lost.splice(i, 1)[0];
  });
  const ok = slots.filter((s) => { const l = match[s.id]; return l && (l.status === "ok" || l.near); }).length;
  const ate = log.filter((l) => !l.pending && l.status !== "skip");
  const sum = (k) => ate.reduce((t, l) => t + (Number(l[k]) || 0), 0);
  const due = slots.length;
  const pending = log.some((l) => l.pending);
  const marked = slots.filter((s) => match[s.id]).length;
  const protOk = Boolean(num(goal.p) && sum("p") >= num(goal.p)); // pros troféus do dia a dia (calcDietPlayer)
  if (!due) return { iso, free: true, due, ok, marked, protOk, over: false, logged: log.length, meals: plan.length ? 10 : 0, prot: 0, crit: false, pending, dmg: plan.length ? 10 : 0 };
  const all = ok === due;
  const over = Boolean(num(goal.kcal) && sum("kcal") > num(goal.kcal) * 1.1);
  const meals = Math.round((10 * ok) / due);
  const prot = (num(goal.p) ? sum("p") >= num(goal.p) * 0.9 : all) ? 5 : 0;
  const crit = Boolean(all && !pending && !over);
  return { iso, free: false, due, ok, marked, protOk, over, logged: log.length, meals, prot, crit, pending, dmg: meals + prot + (crit ? 5 : 0) };
}

/* Campanha inteira: { active, run, current, weeks, wins, defends, level }.
 * week = { start, end, level, final, defend, form, hp, days: [{ date, future, day }], dmg, left, won, killDate, status, xp } */
function calcDietBoss(data, today = toIsoDate()) {
  const db = data && typeof data === "object" ? data : {};
  const runs = (db.boss && Array.isArray(db.boss.runs) ? db.boss.runs : []).filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.start))
    // duas lutas abertas juntas (dava pra criar até a v3.51) são uma só: vale a primeira
    .filter((r, i, all) => r.end || all.findIndex((x) => x && !x.end) === i);
  const run = runs.find((r) => !r.end) || null;
  const weeks = [];
  let current = null;
  let level = 1; // parar e voltar não recomeça: segue no nível em que estava
  let fails = 0;
  runs.forEach((r) => {
    let start = r.start;
    for (let guard = 0; start <= today && (!r.end || start <= r.end) && guard < 1000; guard += 1) {
      const defend = level > DIET_BOSS_FORMS.length + 1;
      const final = level > DIET_BOSS_FORMS.length;
      const form = final ? DIET_BOSS_FINAL : DIET_BOSS_FORMS[level - 1];
      const soft = !defend && fails >= 2;
      const hp = soft ? form.hp - 15 : form.hp;
      const end = tobaAddDays(start, 6);
      const days = [];
      let dmg = 0;
      let free = 0;
      let logged = 0;
      let killDate = "";
      for (let i = 0; i < 7; i += 1) {
        const date = tobaAddDays(start, i);
        const day = date <= today && (!r.end || date <= r.end) ? calcDietBossDay(db, date, today) : null;
        if (day) {
          if (day.free && (free += 1) > DIET_BOSS_FREE_MAX) day.dmg = 0;
          if (day.logged) logged += 1;
          dmg += day.dmg;
        }
        if (dmg >= hp && !killDate) killDate = date;
        days.push({ date, future: date > today, day });
      }
      const won = Boolean(killDate);
      const week = { run: r, start, end, level, final, defend, form, soft, hp, days, dmg, won, killDate, left: Math.max(0, hp - dmg),
        status: won ? "won" : end < today || r.end ? "fled" : "live", xp: defend ? DIET_BOSS_XP_DEFEND : DIET_BOSS_XP };
      weeks.push(week);
      if (r === run && today <= end) current = week;
      if (won) { level += 1; fails = 0; } else if (end < today && logged >= 4) fails += 1; // semana sem anotar não conta como derrota
      start = tobaAddDays(end, 1);
    }
  });
  return { active: Boolean(run), run, current, weeks, level, wins: weeks.filter((w) => w.won && !w.defend).length, defends: weeks.filter((w) => w.won && w.defend).length };
}

// Linha do tempo pro computePlayer: um passo por boss derrotado (no dia em que caiu).
function calcRpgPlayer(today) {
  const rpg = calcRpg(today);
  const stats = { rpgBosses: 0, rpgKinds: 0, rpgGold: 0, rpgRgb: 0, rpgGoldKinds: 0, rpgRgbKinds: 0, rpgPerfect: 0, rpgStreak: 0, rpgAttrMax: 0, rpgAll99: 0, rpgPaladin30: 0,
    rpgLoots: 0, rpgPerfectLoot: 0, rpgGradeS: 0, rpgCrits: 0, rpgLegendDrop: 0, rpgItemsUsed: 0, rpgItemKinds: 0,
    sonoWins: 0, sonoCrits: 0, sonoThrone: 0, sonoDefends: 0,
    dietWins: 0, dietCrits: 0, dietThrone: 0, dietDefends: 0 };
  RPG_BOSSES.forEach((b) => { stats[`rpgB_${b.id}`] = 0; });
  const zero = { ...stats };
  const goldKinds = new Set();
  const rgbKinds = new Set();
  const steps = []; // { date, apply } em ordem de data; o mesmo dia vira um passo só
  rpg.graveyard.forEach((w) => steps.push({ date: w.killDate, apply: () => {
    stats.rpgBosses += 1;
    stats[`rpgB_${w.boss.id}`] += 1;
    stats.rpgKinds = RPG_BOSSES.filter((b) => stats[`rpgB_${b.id}`] > 0).length;
    if (w.golden) { stats.rpgGold += 1; goldKinds.add(w.boss.id); stats.rpgGoldKinds = goldKinds.size; }
    if (w.rgb) { stats.rpgRgb += 1; rgbKinds.add(w.boss.id); stats.rpgRgbKinds = rgbKinds.size; }
  } }));
  // v2.26: 📅 7 de 7 (meta batida nos 7 dias) e 🔥 sequência de semanas sem boss fugir
  let streak = 0;
  let prevMonday = "";
  rpg.weeks.forEach((w) => {
    if (w.days.every((d) => d.hit)) steps.push({ date: w.sunday, apply: () => { stats.rpgPerfect += 1; } });
    if (prevMonday && tobaAddDays(prevMonday, 7) !== w.monday) streak = 0; // semana sem boss quebra
    prevMonday = w.monday;
    if (w.defeated) {
      streak += 1;
      const now = streak;
      steps.push({ date: w.killDate, apply: () => { stats.rpgStreak = Math.max(stats.rpgStreak, now); } });
    } else if (w.status === "fled") streak = 0;
  });
  // v2.26: 🧪/💎/👑/🛡️ níveis dos atributos dia a dia (janela de 365 dias andando)
  const dates = Object.keys(rpg.series).sort();
  if (dates.length) {
    const sum = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
    let best = { max: 0, all: 0, pal: 0 };
    for (let date = dates[0], guard = 0; date <= rpg.today && guard < 8000; date = tobaAddDays(date, 1), guard += 1) {
      const add = rpg.series[date];
      const drop = rpg.series[tobaAddDays(date, -RPG_WINDOW)];
      RPG_ATTRS.forEach((a) => {
        sum[a.id] += add ? add.xp[a.id] : 0;
        sum[a.id] -= drop ? drop.xp[a.id] : 0;
      });
      const levels = RPG_ATTRS.map((a) => rpgAttrLevel(sum[a.id], a.T));
      const max = Math.max(...levels);
      const all = levels.every((l) => l >= RPG_MAX) ? 1 : 0;
      const pal = rpgClassOf(levels) === "paladino" && Math.min(...levels) >= 30 ? 1 : 0;
      if (max > best.max || all > best.all || pal > best.pal) {
        best = { max: Math.max(best.max, max), all: Math.max(best.all, all), pal: Math.max(best.pal, pal) };
        const snap = { ...best };
        steps.push({ date, apply: () => { stats.rpgAttrMax = snap.max; stats.rpgAll99 = snap.all; stats.rpgPaladin30 = snap.pal; } });
      }
    }
  }
  // v2.30: 🎁 Batalha do Loot e 🎒 itens usados (treino nunca grava nada)
  const kinds = new Set();
  Object.values(rpgLootLog()).forEach((r) => {
    if (!r || !rpgIso(r.date) || r.date > rpg.today) return;
    const items = (Array.isArray(r.items) ? r.items : []).filter((id) => RPG_ITEM[id]);
    steps.push({ date: r.date, apply: () => {
      stats.rpgLoots += 1;
      if (r.perfect) stats.rpgPerfectLoot += 1;
      if (r.grade === "S") stats.rpgGradeS += 1;
      stats.rpgCrits += Math.max(0, Number(r.crits) || 0);
      items.forEach((id) => { kinds.add(id); if (RPG_ITEM[id].rarity === "lendario") stats.rpgLegendDrop += 1; });
      stats.rpgItemKinds = kinds.size;
    } });
  });
  rpgItemUses().forEach((u) => {
    if (u.date > rpg.today || RPG_ITEM[u.id].fx.battle) return;
    steps.push({ date: u.date, apply: () => { stats.rpgItemsUsed += 1; } });
  });
  // 👿 Boss do Sono (v2.58, campanha do Health; regras em health-metrics.js)
  const sono = typeof calcSleepBoss === "function" ? calcSleepBoss(rpgReadRaw("TOBA_HEALTH_DB").data) : { weeks: [] };
  sono.weeks.forEach((w) => {
    w.nights.forEach((x) => { if (x.night && x.night.crit) steps.push({ date: x.date, apply: () => { stats.sonoCrits += 1; } }); });
    if (!w.won) return;
    steps.push({ date: w.killDate, apply: () => {
      if (w.defend) stats.sonoDefends += 1; else stats.sonoWins += 1;
      if (w.final && !w.defend) stats.sonoThrone = 1;
    } });
  });
  // 👹 Boss da Dieta (v2.58, campanha do Ozemtoba)
  const dietRaw = rpgReadRaw("TOBA_DIET_DB");
  const diet = calcDietBoss(dietRaw.data, today || toIsoDate());
  diet.weeks.forEach((w) => {
    w.days.forEach((x) => { if (x.day && x.day.crit) steps.push({ date: x.date, apply: () => { stats.dietCrits += 1; } }); });
    if (!w.won) return;
    steps.push({ date: w.killDate, apply: () => {
      if (w.defend) stats.dietDefends += 1; else stats.dietWins += 1;
      if (w.final && !w.defend) stats.dietThrone = 1;
    } });
  });
  steps.sort((x, y) => x.date.localeCompare(y.date));
  const timeline = [];
  steps.forEach((st) => {
    st.apply();
    const last = timeline[timeline.length - 1];
    if (last && last.date === st.date) last.stats = { ...stats };
    else timeline.push({ date: st.date, stats: { ...stats } });
  });
  // v2.25: boss derrotado dá XP (dourado = dobro)
  const events = rpg.graveyard.map((w) => ({
    date: w.killDate, kind: "boss", xp: w.xp, icon: w.rgb ? "🌈" : w.golden ? "✨" : w.boss.icon,
    label: `${w.rgb ? "Boss RGB" : w.golden ? "Boss DOURADO" : "Boss"}: ${w.boss.name}`,
  }));
  // 👿 Boss do Sono: XP por nível vencido (metade na defesa do trono)
  sono.weeks.filter((w) => w.won).forEach((w) => events.push({
    date: w.killDate, kind: "boss", xp: w.xp, icon: w.form.icon,
    label: w.defend ? "Boss do Sono: trono defendido" : `Boss do Sono: ${w.form.name}`,
  }));
  diet.weeks.filter((w) => w.won).forEach((w) => events.push({
    date: w.killDate, kind: "boss", xp: w.xp, icon: w.form.icon,
    label: w.defend ? "Boss da Dieta: trono defendido" : `Boss da Dieta: ${w.form.name}`,
  }));
  return { ok: rpg.ok && dietRaw.ok, timeline, zero, rpg, events };
}
