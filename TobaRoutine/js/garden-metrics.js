/* =====================================================================
 * Toba Routine · 🌱 Toba Garden: regras puras (desde v2.45)
 * - Catálogo das plantas (GARDEN_KINDS) e das escolhas do vaso.
 * - "Caixinha d'água" de cada vaso: 100% logo depois de regar, vai
 *   esvaziando por dia conforme a evaporação (ET0 do Open-Meteo), o vaso, a
 *   luz e o lugar. Ao ar livre a chuva enche de novo. Chegou no "seco" da
 *   espécie (dryTo) = dia de regar.
 * - Previsão: cache em localStorage["toba_garden_weather"] (conveniência deste
 *   aparelho, quem grava é o garden.js). Sem cache = média do mês em SP.
 * - 🧪 Adubo (desde v2.51): garden.feeds separado do log da rega (não mexe na
 *   caixinha); de quanto em quanto tempo cada espécie come em GARDEN_FEED_EVERY.
 * - Nada aqui grava no TOBA_ROUTINE_DB. Formato do garden em routine-core.js.
 * - Também carregado onde tem routine-alerts.js (portal, Rotina, Task,
 *   Agenda, Calendar): o aviso de rega opcional vai na mesma lista do Android.
 * ===================================================================== */
const GARDEN_WEATHER_KEY = "toba_garden_weather";
const GARDEN_REF_ET0 = 3.5; // mm/dia de um dia "normal" (a base de cada espécie foi pensada nele)
const GARDEN_SP = { lat: -23.55, lng: -46.63, name: "São Paulo" };
// Média de evaporação (mm/dia) de SP por mês: usada sem previsão
const GARDEN_MONTH_ET0 = [4.6, 4.5, 3.9, 3.2, 2.6, 2.3, 2.5, 3.1, 3.5, 4.0, 4.4, 4.6];
const GARDEN_SIM_MAX_DAYS = 90;

// base = dias entre regas num vaso médio de plástico, meia-luz, dentro de casa.
// dryTo = até onde a terra pode secar (0 = seca total, 50 = sempre úmida).
// A key é gravada (plants[].kind): nunca renomear, só acrescentar.
const GARDEN_KINDS = {
  jiboia: { name: "Jiboia", emoji: "🌿", base: 7, dryTo: 30, water: "Rega quando os 2 cm de cima secarem.", light: "Meia-luz. Sol forte queima a folha.", tip: "Folha amarela de montão = água demais.", joke: "Cresce mais que boleto." },
  espada: { name: "Espada-de-são-jorge", emoji: "🗡️", base: 18, dryTo: 0, water: "Só quando a terra secar TODA.", light: "Aguenta sombra e sol.", tip: "Água parada no meio das folhas apodrece.", joke: "Praticamente imortal. Igual o Cloba." },
  zamioculca: { name: "Zamioculca", emoji: "🌱", base: 18, dryTo: 0, water: "Só com a terra bem seca.", light: "Sombra ou meia-luz.", tip: "Guarda água na raiz: esquecer não mata, afogar mata.", joke: "A planta de quem esquece que tem planta." },
  costela: { name: "Costela-de-adão", emoji: "🍃", base: 8, dryTo: 30, water: "Rega quando a parte de cima secar.", light: "Bastante luz, sem sol direto.", tip: "Passa pano úmido nas folhas pra brilhar.", joke: "Cada folha nova é um evento." },
  samambaia: { name: "Samambaia", emoji: "🌾", base: 3.5, dryTo: 50, water: "Terra sempre úmida, nunca encharcada.", light: "Meia-sombra.", tip: "Gosta de ar úmido: borrifa água nas folhas no calor.", joke: "Diva. Secou, fez drama." },
  suculenta: { name: "Suculenta", emoji: "🪴", base: 14, dryTo: 0, water: "Só com a terra seca até o fundo.", light: "Sol direto ou muita luz.", tip: "Sem luz ela estica toda (fica pernuda).", joke: "Bebe pouco, tipo o Gon." },
  cacto: { name: "Cacto", emoji: "🌵", base: 21, dryTo: 0, water: "Bem pouca água, só com tudo seco.", light: "Sol direto.", tip: "No frio quase não precisa de água.", joke: "O camelo das plantas." },
  liriodapaz: { name: "Lírio-da-paz", emoji: "🤍", base: 5, dryTo: 40, water: "Murchou um pouco = tá pedindo água.", light: "Meia-sombra.", tip: "Folha caída volta em horas depois da rega.", joke: "Desmaia pra chamar atenção." },
  orquidea: { name: "Orquídea", emoji: "🌸", base: 7, dryTo: 20, water: "Rega a casca/substrato e deixa escorrer tudo.", light: "Bastante luz, sem sol do meio-dia.", tip: "Raiz verde = hidratada; prateada = sede.", joke: "Chique. Exige respeito." },
  manjericao: { name: "Manjericão", emoji: "🌿", base: 2.5, dryTo: 50, water: "Terra úmida sempre.", light: "Sol de manhã (umas 4 h).", tip: "Corta as flores pra folha continuar crescendo.", joke: "Molho de tomate agradece." },
  hortela: { name: "Hortelã", emoji: "🍃", base: 2.5, dryTo: 55, water: "Adora água: nunca deixa secar.", light: "Meia-luz ou sol da manhã.", tip: "Espalha rápido: vaso próprio, longe das outras.", joke: "Invade o vaso do vizinho." },
  alecrim: { name: "Alecrim", emoji: "🌲", base: 6, dryTo: 20, water: "Deixa secar entre as regas.", light: "Sol direto.", tip: "Água demais mata mais que falta.", joke: "Cheiro de churrasco do bom." },
  babosa: { name: "Babosa", emoji: "🌵", base: 16, dryTo: 0, water: "Só com a terra seca.", light: "Sol ou muita luz.", tip: "Folha murcha e fina = sede; mole e escura = água demais.", joke: "Farmacinha de vaso." },
  anturio: { name: "Antúrio", emoji: "❤️", base: 5, dryTo: 40, water: "Terra levemente úmida.", light: "Bastante luz, sem sol direto.", tip: "Gosta de umidade no ar.", joke: "Coração de plástico que é de verdade." },
  calathea: { name: "Maranta", emoji: "🎨", base: 4, dryTo: 50, water: "Úmida sempre, sem encharcar.", light: "Sombra clara.", tip: "Ponta da folha queimada = ar seco ou água com cloro.", joke: "Fecha as folhas de noite. Vai dormir." },
  pimenta: { name: "Pimenta", emoji: "🌶️", base: 3, dryTo: 40, water: "Úmida, com mais água na frutificação.", light: "Sol direto.", tip: "Flor caindo no calor = sede.", joke: "Ardida que nem a Diablo season." },
  ficus: { name: "Figueira-lira", emoji: "🌳", base: 8, dryTo: 30, water: "Rega quando os 3 cm de cima secarem.", light: "Muita luz, perto da janela.", tip: "Não gosta de mudar de lugar: larga folha.", joke: "Planta de revista. Frescurenta." },
  peperomia: { name: "Peperômia", emoji: "🍀", base: 9, dryTo: 25, water: "Deixa secar um pouco entre as regas.", light: "Meia-luz.", tip: "Folha grossa guarda água: segura uns dias sem.", joke: "Fofinha e de boa." },
  // desde v2.48
  rafia: { name: "Palmeira-ráfia", emoji: "🌴", base: 8, dryTo: 30, water: "Rega quando os 2 cm de cima secarem.", light: "Meia-sombra. Aguenta pouca luz, sol forte queima.", tip: "Ponta marrom = ar seco ou água com cloro.", joke: "Palmeira de praia que virou concurseira: vive de boa no escritório." },
  aglaonema: { name: "Café-de-salão", emoji: "🪷", base: 8, dryTo: 30, water: "Rega quando a parte de cima secar.", light: "Sombra clara ou meia-luz. Sem sol direto.", tip: "Quanto mais verde a folha, mais sombra ela aguenta.", joke: "Planta de recepção de dentista. Aguenta tudo, até a playlist." },
  bromelia: { name: "Bromélia", emoji: "🌺", base: 6, dryTo: 40, water: "Água no copinho do meio e terra levemente úmida.", light: "Bastante claridade, sem sol forte.", tip: "Troca a água do copinho toda semana (dengue não!).", joke: "O copinho d'água mais famoso do jardim." },
  // desde v2.51
  clorofito: { name: "Clorofito", emoji: "🌱", base: 6, dryTo: 30, water: "Rega quando a parte de cima secar.", light: "Meia-luz ou bastante claridade.", tip: "Ponta marrom = cloro ou flúor da água: usa água descansada.", joke: "Bota filhote pendurado igual aranha. Fábrica de muda grátis." },
  filodendro: { name: "Filodendro", emoji: "💚", base: 7, dryTo: 30, water: "Rega quando os 2 cm de cima secarem.", light: "Meia-luz ou sombra clara.", tip: "Caule comprido e pelado = pouca luz. Poda que ele enche.", joke: "Primo da jiboia com folha de coração. Romântico." },
  singonio: { name: "Singônio", emoji: "🍃", base: 6, dryTo: 35, water: "Terra levemente úmida, sem encharcar.", light: "Meia-luz. Sol forte queima.", tip: "Quanto mais branca a folha, mais luz ela pede.", joke: "Folha em flecha: aponta pra onde tá a luz." },
  begonia: { name: "Begônia", emoji: "🌸", base: 5, dryTo: 35, water: "Rega na terra, nunca nas folhas.", light: "Bastante claridade, sem sol direto.", tip: "Folha molhada pega fungo (pó branco). Molha só a terra.", joke: "Bolinha branca na folha. Dálmata das plantas." },
  dracena: { name: "Pau-d'água", emoji: "🌴", base: 10, dryTo: 15, water: "Deixa secar bem entre as regas.", light: "Meia-luz. Aguenta sombra.", tip: "Ponta marrom = cloro da água ou adubo demais.", joke: "Pau-d'água: tronco com topete. Visual de anos 90." },
  pacova: { name: "Pacová", emoji: "🌿", base: 7, dryTo: 30, water: "Rega quando a parte de cima secar.", light: "Meia-sombra ou claridade.", tip: "Folha brilhante e grossa: passa pano pra tirar o pó.", joke: "Folhona brasileira raiz. Patriota do jardim." },
  hoya: { name: "Flor-de-cera", emoji: "🌺", base: 10, dryTo: 15, water: "Deixa secar entre as regas: folha grossa guarda água.", light: "Bastante claridade. Um pouco de sol da manhã ajuda a florir.", tip: "Não corta o cabinho seco da flor: ela floresce ali de novo.", joke: "Flor que parece de plástico, cheirinho de perfume de vó." },
  lavanda: { name: "Lavanda", emoji: "💜", base: 5, dryTo: 15, water: "Deixa secar entre as regas. Odeia encharcar.", light: "Sol direto, o máximo possível.", tip: "Terra drenada e vaso de barro: raiz úmida mata.", joke: "Cheiro de spa. Chora sem sol." },
  salsinha: { name: "Salsinha", emoji: "🌿", base: 3, dryTo: 45, water: "Terra sempre úmida.", light: "Sol da manhã ou meia-luz.", tip: "Colhe os talos de fora: o miolo continua crescendo.", joke: "A parceira oficial da cebolinha." },
  cebolinha: { name: "Cebolinha", emoji: "🧅", base: 3, dryTo: 45, water: "Terra úmida, sem encharcar.", light: "Sol direto ou bastante sol da manhã.", tip: "Corta a 3 cm da terra que ela brota de novo.", joke: "Cortou, brotou. Regeneração de boss." },
  tomate: { name: "Tomate-cereja", emoji: "🍅", base: 2, dryTo: 45, water: "Úmida sempre, rega na terra (não molha a folha).", light: "Sol direto, 6 horas ou mais.", tip: "Precisa de tutor (estaca) e vaso grande.", joke: "Salada que cresce na varanda. Fome agradece." },
  morango: { name: "Morango", emoji: "🍓", base: 3, dryTo: 40, water: "Úmida, sem encharcar. Não molha a fruta.", light: "Sol direto pelo menos de manhã.", tip: "Corta os estolões (raminhos compridos) se quer mais fruta.", joke: "Sobremesa de vaso. Os pássaros também acham." },
  // desde v2.52
  comigo: { name: "Comigo-ninguém-pode", emoji: "🛡️", base: 7, dryTo: 30, water: "Quando a parte de cima secar.", light: "Meia-luz ou sombra clara. Sem sol direto.", tip: "A seiva irrita pele e boca: luva na poda e longe dos pets.", joke: "O segurança da porta de casa. Mau-olhado não passa." },
  areca: { name: "Palmeira-areca", emoji: "🌴", base: 5, dryTo: 35, water: "Terra levemente úmida, sem encharcar.", light: "Bastante claridade. Aguenta sol da manhã.", tip: "Ponta seca = ar seco ou água com cloro.", joke: "Clima de resort no meio da sala." },
  violeta: { name: "Violeta", emoji: "💜", base: 5, dryTo: 30, water: "Na terra ou pelo pratinho, nunca nas folhas.", light: "Claridade, sem sol direto.", tip: "Folha molhada mancha e apodrece.", joke: "Aprovada pela vovó. Floresce o ano todo se tratar bem." },
  kalanchoe: { name: "Flor-da-fortuna", emoji: "🌼", base: 12, dryTo: 5, water: "Só com a terra seca.", light: "Sol da manhã ou muita luz.", tip: "Pra florir de novo precisa de noites longas (outono).", joke: "Suculenta que resolveu virar florista." },
  jade: { name: "Árvore-da-fortuna", emoji: "🪙", base: 16, dryTo: 0, water: "Só com a terra seca até o fundo.", light: "Sol direto ou muita luz.", tip: "Folha murcha e enrugada = sede; mole = água demais.", joke: "Dizem que atrai dinheiro. O Bank ainda não confirmou." },
  croton: { name: "Cróton", emoji: "🍂", base: 5, dryTo: 35, water: "Terra levemente úmida.", light: "Muita luz e um pouco de sol pra ficar colorido.", tip: "Odeia mudar de lugar e vento frio: larga folha.", joke: "Folha que parece pintada no recreio." },
  asplenio: { name: "Asplênio", emoji: "🪺", base: 5, dryTo: 40, water: "Na terra, em volta, sem jogar no miolo.", light: "Meia-sombra.", tip: "Água parada no centro apodrece a roseta.", joke: "Ninho sem passarinho. Ainda." },
  chifre: { name: "Chifre-de-veado", emoji: "🦌", base: 6, dryTo: 35, water: "Molha a raiz/placa e borrifa as folhas.", light: "Claridade sem sol direto.", tip: "A folha marrom da base é o escudo dela: não arranca.", joke: "Troféu de caça vegano." },
  avenca: { name: "Avenca", emoji: "🌿", base: 2.5, dryTo: 55, water: "Sempre úmida. Secou uma vez, ela desmaia.", light: "Sombra clara.", tip: "Ar úmido é tudo: banheiro claro é o paraíso dela.", joke: "A samambaia que faz terapia." },
  ripsalis: { name: "Cacto-macarrão", emoji: "🍝", base: 7, dryTo: 25, water: "Quando a parte de cima secar.", light: "Meia-luz, sem sol forte.", tip: "É cacto de floresta: bebe mais que cacto comum.", joke: "Miojo pendurado. Fica pronto em 3 minutos de rega." },
  elastica: { name: "Falsa-seringueira", emoji: "🌳", base: 9, dryTo: 25, water: "Quando os 3 cm de cima secarem.", light: "Muita luz, perto da janela.", tip: "Passa pano na folha: brilha e respira melhor.", joke: "Folha de borracha. Quica? Melhor não testar." },
  dinheiro: { name: "Dinheiro-em-penca", emoji: "💸", base: 4, dryTo: 40, water: "Úmida, sem encharcar.", light: "Meia-luz.", tip: "Poda as pontas que ela enche e cascateia.", joke: "Penca de dinheiro que não paga boleto." },
  pilea: { name: "Planta-chinesa-do-dinheiro", emoji: "🟢", base: 7, dryTo: 30, water: "Quando a parte de cima secar.", light: "Claridade, sem sol direto.", tip: "Gira o vaso toda semana: ela entorta pra luz.", joke: "Folha de moedinha. Mais uma promessa de riqueza." },
  colar: { name: "Colar-de-pérolas", emoji: "📿", base: 14, dryTo: 5, water: "Só com a terra seca. Pérola murcha = sede.", light: "Muita claridade, um pouco de sol da manhã.", tip: "Raiz rasa: vaso pequeno e terra de suculenta.", joke: "Bijuteria natural. Gato acha que é brinquedo (não deixa)." },
  lambari: { name: "Lambari", emoji: "🐟", base: 5, dryTo: 35, water: "Úmida, sem encharcar.", light: "Bastante claridade: no escuro perde o roxo.", tip: "Galhinho na água vira muda em dias.", joke: "Brilha que nem escama de peixe. Nome justo." },
  // desde v2.53
  batom: { name: "Planta-batom", emoji: "💄", base: 6, dryTo: 30, water: "Quando a parte de cima secar. Gosta de ar úmido.", light: "Bastante claridade, sem sol direto.", tip: "Pouca luz = nada de flor. Depois da florada, poda as ramas.", joke: "Flor saindo do tubinho igual batom. Glamour de vaso." },
  columeia: { name: "Columéia", emoji: "🐠", base: 6, dryTo: 30, water: "Quando a parte de cima secar. Sem encharcar.", light: "Bastante claridade, só sol fraco da manhã.", tip: "Folha grossa guarda água: segura uns dias sem rega.", joke: "Florzinha laranja com cara de peixinho. Nemo de vaso." },
  bambu: { name: "Bambu-da-sorte", emoji: "🎋", base: 4, dryTo: 55, water: "Na terra: sempre úmida. Na água: raiz coberta e água trocada toda semana.", light: "Meia-luz, longe do sol forte. Aguenta pouca luz.", tip: "Água filtrada ou descansada: o cloro amarela as folhas.", joke: "Não é bambu e sorte não é garantida. Mas é bonito." },
  benjamina: { name: "Ficus-benjamina", emoji: "🌳", base: 7, dryTo: 30, water: "Quando os 2 cm de cima secarem.", light: "Muita claridade. A variegada quer mais luz ainda.", tip: "Mudou de lugar, derrubou folha. Escolhe o canto e deixa quieta.", joke: "Fica de mal e larga as folhas só porque tu mexeu nela." },
  outro: { name: "Outra planta", emoji: "🪴", base: 7, dryTo: 30, water: "Confere a terra com o dedo antes de regar.", light: "Depende da planta.", tip: "Usa o 🤚 Conferi: o Garden aprende o ritmo dela.", joke: "Mistério botânico." },
};

// Planta "Outra": quanto ela bebe (plants[].thirst)
const GARDEN_THIRST = {
  high: { label: "💦 Bebe muito", base: 3, dryTo: 50 },
  mid: { label: "💧 Normal", base: 7, dryTo: 30 },
  low: { label: "🏜️ Bebe pouco", base: 15, dryTo: 0 },
};

// As keys são gravadas: nunca renomear
const GARDEN_POTS = {
  S: { label: "Pequeno", hint: "até 15 cm", f: 1.35 },
  M: { label: "Médio", hint: "15 a 25 cm", f: 1 },
  L: { label: "Grande", hint: "25 cm+", f: 0.75 },
};
const GARDEN_MATERIALS = {
  plastic: { label: "Plástico", f: 1 },
  clay: { label: "Barro", f: 1.25 },
  self: { label: "Autoirrigável", f: 0.5 },
};
const GARDEN_LIGHTS = {
  shade: { label: "🌥️ Sombra", f: 0.8 },
  half: { label: "⛅ Meia-luz", f: 1 },
  sun: { label: "☀️ Sol direto", f: 1.3 },
};
// porch = varanda COBERTA (a chuva não chega). rain: a chuva chega na terra; weather: quanto o tempo lá fora pesa (1 = tudo)
const GARDEN_SPOTS = {
  in: { label: "🏠 Dentro", weather: 0.35, rain: false, f: 1 },
  porch: { label: "🪟 Varanda", weather: 1, rain: false, f: 1 },
  out: { label: "🌳 Ao ar livre", weather: 1, rain: true, f: 1.1 },
};

// Cômodo da planta dentro de casa (plants[].room, desde v2.48; só vale com spot "in").
// humid: o ar do cômodo (o 🧭 Guia e o aviso de lugar errado usam). f: quanto mexe na rega.
// As keys são gravadas: nunca renomear
const GARDEN_ROOMS = {
  sala: { label: "Sala", emoji: "🛋️", humid: "normal", f: 1 },
  quarto: { label: "Quarto", emoji: "🛏️", humid: "normal", f: 1 },
  banheiro: { label: "Banheiro", emoji: "🛁", humid: "humid", f: 0.85 },
  cozinha: { label: "Cozinha", emoji: "🍳", humid: "normal", f: 1 },
  escritorio: { label: "Escritório", emoji: "💻", humid: "normal", f: 1 },
};

// Cômodo valendo (só dentro de casa) ou null
function gardenRoom(plant) {
  return plant && plant.spot === "in" && GARDEN_ROOMS[plant.room] ? GARDEN_ROOMS[plant.room] : null;
}

// Nível da planta (pontos de cuidado)
const GARDEN_LEVELS = [
  { min: 0, emoji: "🌱", name: "Muda" },
  { min: 40, emoji: "🌿", name: "Brotinho" },
  { min: 120, emoji: "🪴", name: "Firmeza" },
  { min: 300, emoji: "🌳", name: "Raiz Forte" },
  { min: 600, emoji: "🌸", name: "Lenda do Jardim" },
];

function gardenIsIso(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function gardenOf(db) {
  const g = db && db.garden && typeof db.garden === "object" ? db.garden : {};
  return {
    plants: Array.isArray(g.plants) ? g.plants.filter((p) => p && p.id) : [],
    log: Array.isArray(g.log) ? g.log.filter((e) => e && e.plantId && gardenIsIso(e.date)) : [],
    feeds: Array.isArray(g.feeds) ? g.feeds.filter((f) => f && f.plantId && gardenIsIso(f.date)) : [],
    place: g.place && Number.isFinite(Number(g.place.lat)) ? g.place : null,
    remind: g.remind && typeof g.remind === "object" ? g.remind : { on: false, time: "08:00" },
    task: g.task !== false, // v2.85: rega nas tarefas do dia (ausente = ligada)
  };
}

function gardenActivePlants(db) {
  return gardenOf(db).plants.filter((p) => !p.archivedAt);
}

function gardenKind(plant) {
  return GARDEN_KINDS[plant && plant.kind] || GARDEN_KINDS.outro;
}

// base e dryTo da planta (a "Outra" usa o quanto bebe)
function gardenProfile(plant) {
  const kind = gardenKind(plant);
  if (plant && plant.kind === "outro") {
    const thirst = GARDEN_THIRST[plant.thirst] || GARDEN_THIRST.mid;
    return { base: thirst.base, dryTo: thirst.dryTo };
  }
  return { base: kind.base, dryTo: kind.dryTo };
}

/* ---------------- Previsão (cache do Open-Meteo) ---------------- */

// { at, lat, lng, days: { "AAAA-MM-DD": [et0, chuvaMm, máx, código, chanceChuva] } } ou null
function gardenReadWeather() {
  try {
    const data = JSON.parse(localStorage.getItem(GARDEN_WEATHER_KEY) || "null");
    return data && typeof data === "object" && data.days && typeof data.days === "object" ? data : null;
  } catch (err) {
    return null;
  }
}

function gardenDayWeather(weather, date) {
  const row = weather && weather.days ? weather.days[date] : null;
  if (Array.isArray(row) && Number.isFinite(Number(row[0]))) {
    return { et0: Number(row[0]), rain: Number(row[1]) || 0, tmax: Number(row[2]), code: Number(row[3]), prob: Number(row[4]), real: true };
  }
  const month = Number(String(date).slice(5, 7)) - 1;
  return { et0: GARDEN_MONTH_ET0[month] || GARDEN_REF_ET0, rain: 0, tmax: NaN, code: NaN, prob: NaN, real: false };
}

// Emoji do código do tempo (WMO)
function gardenWeatherEmoji(code) {
  if (!Number.isFinite(code)) return "❔";
  if (code === 0) return "☀️";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code <= 48) return "🌫️";
  if (code <= 57) return "🌦️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "🌨️";
  if (code <= 82) return "🌧️";
  return "⛈️";
}

/* ---------------- Caixinha d'água ---------------- */

// Quanto (%) a caixinha esvazia num dia
function gardenDailyUse(plant, day) {
  const profile = gardenProfile(plant);
  const spot = GARDEN_SPOTS[plant.spot] || GARDEN_SPOTS.in;
  const ratio = Math.min(2.2, Math.max(0.35, day.et0 / GARDEN_REF_ET0));
  const weatherF = 1 + (ratio - 1) * spot.weather;
  const f = (GARDEN_POTS[plant.pot] || GARDEN_POTS.M).f
    * (GARDEN_MATERIALS[plant.material] || GARDEN_MATERIALS.plastic).f
    * (GARDEN_LIGHTS[plant.light] || GARDEN_LIGHTS.half).f
    * spot.f
    * (gardenRoom(plant) ? gardenRoom(plant).f : 1)
    * (plant.hole === false ? (plant.drain ? 0.92 : 0.85) : 1) // 🪨 drenagem no fundo (desde v2.51) ajuda um pouco
    * (Number(plant.learn) || 1)
    * weatherF;
  return ((100 - profile.dryTo) / Math.max(1, profile.base)) * f;
}

// Chuva que chega no vaso (%): só ao ar livre, a partir de 1 mm
function gardenRainGain(plant, day) {
  const spot = GARDEN_SPOTS[plant.spot] || GARDEN_SPOTS.in;
  if (!spot.rain || day.rain < 1) return 0;
  return Math.min(100, day.rain * 10);
}

// Último "marco" da caixinha: rega (100%), conferi úmida/seca ou o chute inicial.
// "Úmida" garante pelo menos meio vaso, mas não tira água: conferir no dia seguinte da rega
// derrubava a caixinha pra metade (até a v3.08) e a planta "secava" antes da hora.
function gardenStartPoint(plant, log, weather = gardenReadWeather()) {
  const profile = gardenProfile(plant);
  const half = profile.dryTo + (100 - profile.dryTo) * 0.5;
  const events = log.filter((e) => String(e.plantId) === String(plant.id)).sort((a, b) => (a.at || 0) - (b.at || 0));
  if (!events.length) return { date: gardenIsIso(plant.createdAt) ? plant.createdAt : toIsoDate(), level: half, guess: true };
  let i = events.length - 1;
  while (i > 0 && events[i].kind === "wet") i -= 1;
  let point = null;
  events.slice(i).forEach((e) => {
    let level = 100;
    if (e.kind === "dry") level = profile.dryTo;
    if (e.kind === "wet") level = point ? Math.max(half, gardenSimulate(plant, point, e.date, weather).level) : half;
    point = { date: e.date, level, guess: false };
  });
  return point;
}

// Simula do marco até achar o dia do seco (ou o limite). Devolve o nível de hoje e o dia de regar.
function gardenSimulate(plant, start, today, weather) {
  const profile = gardenProfile(plant);
  let level = start.level;
  let due = level <= profile.dryTo ? start.date : null;
  let todayLevel = start.date >= today ? level : null;
  let day = start.date;
  const limit = tobaAddDays(start.date > today ? start.date : today, GARDEN_SIM_MAX_DAYS); // conta a partir de hoje: rega antiga também chega no nível de hoje
  while (day < limit) {
    if (day >= today && due) break;
    day = tobaAddDays(day, 1);
    const w = gardenDayWeather(weather, day);
    level = Math.min(100, Math.max(0, level - gardenDailyUse(plant, w) + gardenRainGain(plant, w)));
    if (day === today) todayLevel = level;
    if (!due && level <= profile.dryTo + 0.01) due = day;
    if (due && level > profile.dryTo + 0.01 && day <= today) due = null; // a chuva encheu de novo
  }
  if (todayLevel === null) todayLevel = level;
  return { level: todayLevel, due: due || tobaAddDays(today, GARDEN_SIM_MAX_DAYS) };
}

/* ---------------- 🧪 Adubo (desde v2.51) ---------------- */

// Tipos de adubo: a key é gravada (feeds[].type), nunca renomear. water = costuma ir na água da rega.
const GARDEN_FEED_TYPES = {
  chorume: { emoji: "🪣", label: "Chorume", hint: "Da composteira", water: true, tip: "Dilui 1 parte pra 10 de água (cor de chá fraco). Puro queima a raiz." },
  foliar: { emoji: "🍃", label: "Foliar", hint: "Borrifa na folha", water: false, tip: "Borrifa frente e verso de manhã cedo ou no fim da tarde. No sol forte queima." },
  npk: { emoji: "🧂", label: "NPK 10-10-10", hint: "Granulado", water: false, tip: "Uma colher de chá na borda do vaso, longe do caule. Rega logo depois." },
  flor: { emoji: "🌸", label: "NPK 4-14-8", hint: "Pra flor e fruta", water: false, tip: "Mais fósforo: ajuda a florir e a dar fruto." },
  humus: { emoji: "🪱", label: "Húmus / bokashi", hint: "Por cima da terra", water: false, tip: "Camada fina por cima da terra. Não queima." },
  outro: { emoji: "🧪", label: "Outro", hint: "Qualquer outro", water: false, tip: "Segue a dose da embalagem. Na dúvida, metade." },
};

// De quantos em quantos dias cada espécie come na primavera/verão (inverno = o dobro). Sem linha = 30.
const GARDEN_FEED_EVERY = {
  espada: 60, zamioculca: 60, cacto: 60, babosa: 60, suculenta: 45, lavanda: 45, hoya: 30, dracena: 45,
  jade: 60, colar: 45, kalanchoe: 45, ripsalis: 45, violeta: 20, bambu: 60,
  orquidea: 15, manjericao: 20, hortela: 20, salsinha: 20, cebolinha: 20, pimenta: 15, tomate: 15, morango: 15,
};

function gardenFeedEvery(plant, today = toIsoDate()) {
  const base = GARDEN_FEED_EVERY[plant.kind] || 30;
  const month = Number(today.slice(5, 7));
  return month >= 5 && month <= 8 ? base * 2 : base; // maio a agosto: inverno no Brasil, ela descansa
}

function gardenFeedsOf(db) {
  return gardenOf(db).feeds;
}

// state: "never" (nunca adubou aqui) | "ok" | "soon" (até 3 dias) | "hungry" (passou do tempo)
function gardenFeedStatus(plant, db, today = toIsoDate()) {
  const list = gardenFeedsOf(db).filter((f) => String(f.plantId) === String(plant.id)).sort((a, b) => (b.at || 0) - (a.at || 0));
  const every = gardenFeedEvery(plant, today);
  const last = list[0] || null;
  if (!last) return { state: "never", last: null, every, days: null, left: null, count: 0 };
  const days = Math.max(0, Math.round((new Date(`${today}T12:00:00`) - new Date(`${last.date}T12:00:00`)) / 86400000));
  const left = every - days;
  return { state: left < 0 ? "hungry" : left <= 3 ? "soon" : "ok", last, every, days, left, count: list.length };
}

// Situação da planta hoje
//   state: "water" (regar hoje/atrasada) | "rain" (devia regar, mas vem chuva) | "soon" (amanhã) | "ok" | "check" (nunca registrou)
function gardenPlantStatus(plant, db, today = toIsoDate(), weather = gardenReadWeather()) {
  const g = gardenOf(db);
  const profile = gardenProfile(plant);
  const start = gardenStartPoint(plant, g.log, weather);
  const sim = gardenSimulate(plant, start, today, weather);
  const daysLeft = Math.round((new Date(`${sim.due}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
  const span = 100 - profile.dryTo;
  const fill = span > 0 ? Math.max(0, Math.min(100, ((sim.level - profile.dryTo) / span) * 100)) : 0;
  let state = daysLeft <= 0 ? "water" : daysLeft === 1 ? "soon" : "ok";
  let rainMm = 0;
  if (state === "water" && (GARDEN_SPOTS[plant.spot] || {}).rain) {
    const t = gardenDayWeather(weather, today);
    const tm = gardenDayWeather(weather, tobaAddDays(today, 1));
    rainMm = Math.max(t.real ? t.rain : 0, tm.real ? tm.rain : 0);
    if (rainMm >= 4) state = "rain";
  }
  if (start.guess && state !== "water") state = "check";
  const hot = [0, 1, 2].some((i) => gardenDayWeather(weather, tobaAddDays(today, i)).tmax >= 32);
  return { level: sim.level, fill, due: sim.due, daysLeft, late: Math.max(0, -daysLeft), state, rainMm: Math.round(rainMm), hot, guess: start.guess };
}

// Pontos de uma rega no dia `date`, com o que tinha no vaso antes dela:
// 10 na hora certa · 6 no meio · 4 atrasou feio · 1 afogou
function gardenWaterPoints(plant, before, date, weather = gardenReadWeather()) {
  const profile = gardenProfile(plant);
  const sim = gardenSimulate(plant, gardenStartPoint(plant, before, weather), date, weather);
  const span = 100 - profile.dryTo;
  const fill = span > 0 ? ((sim.level - profile.dryTo) / span) * 100 : 0;
  const lateDays = Math.round((new Date(`${date}T12:00:00`) - new Date(`${sim.due}T12:00:00`)) / 86400000);
  if (fill > 70) return 1;
  if (lateDays > 2) return 4;
  return fill <= 25 ? 10 : 6;
}

// Pontos de cuidado e nível. Cada rega guarda os pontos dela (log[].pts, v3.10): a previsão só vive
// 45 dias, então recalcular o passado mudava ponto antigo e a planta podia descer de nível.
function gardenPlantCare(plant, db, weather = gardenReadWeather()) {
  const events = gardenOf(db).log.filter((e) => String(e.plantId) === String(plant.id)).sort((a, b) => (a.at || 0) - (b.at || 0));
  let points = 0;
  let onTime = 0;
  let waters = 0;
  events.forEach((entry, i) => {
    if (entry.kind !== "water" || entry.first) return;
    waters += 1;
    const pts = Number.isFinite(entry.pts) ? entry.pts : gardenWaterPoints(plant, events.slice(0, i), entry.date, weather);
    points += pts;
    if (pts >= 10) onTime += 1;
  });
  // Conferir a terra também é cuidado
  points += events.filter((e) => e.kind === "wet" || e.kind === "dry").length * 3;
  let level = GARDEN_LEVELS[0];
  GARDEN_LEVELS.forEach((l) => {
    if (points >= l.min) level = l;
  });
  const next = GARDEN_LEVELS.find((l) => l.min > points) || null;
  return { points, waters, onTime, level, next };
}

// Anota os pontos das regas que ainda não têm. Muda o banco recebido, não grava. Rodar 2x dá no mesmo.
function gardenKeepPoints(db) {
  const g = gardenOf(db);
  if (!g.log.some((e) => e.kind === "water" && !e.first && !Number.isFinite(e.pts))) return;
  const weather = gardenReadWeather();
  g.plants.forEach((plant) => {
    const events = g.log.filter((e) => String(e.plantId) === String(plant.id)).sort((a, b) => (a.at || 0) - (b.at || 0));
    events.forEach((e, i) => {
      if (e.kind === "water" && !e.first && !Number.isFinite(e.pts)) e.pts = gardenWaterPoints(plant, events.slice(0, i), e.date, weather);
    });
  });
}

// De quantos em quantos dias ela vem sendo regada (média das últimas 6 vezes). null = ainda não dá pra saber
function gardenRhythm(plant, db) {
  const dates = [...new Set(gardenOf(db).log.filter((e) => String(e.plantId) === String(plant.id) && e.kind === "water" && !e.first).map((e) => e.date))].sort().slice(-7);
  if (dates.length < 3) return null;
  return Math.max(1, Math.round((new Date(`${dates[dates.length - 1]}T12:00:00`) - new Date(`${dates[0]}T12:00:00`)) / 86400000 / (dates.length - 1)));
}

// Os próximos 7 dias: quem precisa de água em cada um (a próxima rega de cada planta)
function gardenWeek(summary, today = toIsoDate()) {
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const date = tobaAddDays(today, i);
    return { date, plants: summary.list.filter(({ status }) => status.state !== "rain" && (i === 0 ? status.state === "water" : status.due === date)).map((x) => x.plant) };
  });
}

// Resumo do jardim (hub e card)
function gardenSummary(db, today = toIsoDate()) {
  const weather = gardenReadWeather();
  const plants = gardenActivePlants(db);
  const list = plants.map((plant) => ({ plant, status: gardenPlantStatus(plant, db, today, weather) }));
  return {
    total: plants.length,
    water: list.filter((x) => x.status.state === "water"),
    rain: list.filter((x) => x.status.state === "rain"),
    soon: list.filter((x) => x.status.state === "soon"),
    check: list.filter((x) => x.status.state === "check"),
    list,
  };
}

/* ---------------- Aviso de rega (opcional, desligado por padrão) ---------------- */

const GARDEN_PAGE_URL = (() => {
  try {
    return new URL("../TobaRoutine-Garden.html", document.currentScript.src).href;
  } catch (err) {
    return "TobaRoutine/TobaRoutine-Garden.html";
  }
})();

const GARDEN_ALERT_LINES = [
  "Elas tão com sede, chefia. Bora de regador 💧",
  "Dia de molhar as meninas 🌿",
  "Cloba avisa: terra seca à vista 🏜️",
  "Rega rapidinho e segue o baile 🪴",
];

// Um aviso por dia (no horário escolhido) nos dias com planta pra regar.
// taskId "garden-water": o "✅ Feito" do Android só vira ciente (routineApplyNativeDone).
function gardenAlerts(db, now = Date.now(), days = 3) {
  const g = gardenOf(db);
  if (!g.remind || g.remind.on !== true) return [];
  const time = /^\d{2}:\d{2}$/.test(String(g.remind.time || "")) ? g.remind.time : "08:00";
  const plants = gardenActivePlants(db);
  if (!plants.length) return [];
  const today = toIsoDate(new Date(now));
  const weather = gardenReadWeather();
  const alerts = [];
  for (let i = 0; i < days; i++) {
    const day = tobaAddDays(today, i);
    const at = new Date(`${day}T${time}:00`).getTime();
    if (at <= now) continue;
    const due = plants.filter((plant) => {
      if (g.log.some((e) => String(e.plantId) === String(plant.id) && e.date === day && e.kind !== "dry")) return false;
      const st = gardenPlantStatus(plant, db, day, weather);
      return st.state === "water";
    });
    if (!due.length) continue;
    const first = `${due[0].emoji || gardenKind(due[0]).emoji} ${due[0].name || gardenKind(due[0]).name}`;
    alerts.push({
      key: `garden-water|${day}|0`,
      at,
      title: `💧 Dia de regar: ${first}${due.length > 1 ? ` e mais ${due.length - 1}` : ""}`,
      body: GARDEN_ALERT_LINES[Math.floor(Math.random() * GARDEN_ALERT_LINES.length)],
      url: GARDEN_PAGE_URL,
      taskId: "garden-water",
      date: day,
    });
  }
  return alerts;
}

/* ---------------- 💧 A rega como tarefa do dia (v2.85) ----------------
 * Não é tarefa gravada em `tasks`: sai da conta da caixinha, então regar no Garden risca aqui e marcar
 * aqui rega no Garden. Aparece na Rotina, na Agenda, na home, no launcher e na notificação, sempre com
 * o mesmo id do aviso (GARDEN_TASK_ID, no routine-metrics.js). Uma por dia, com todas as plantas dentro. Não regou = segue hoje
 * amanhã (a planta continua com sede), por isso nunca vira "atrasada". Não dá XP (regra do Garden).
 * Desliga na ⚙️ do Garden (`garden.task: false`). */
const gardenIsWatered = (e, day) => e.kind === "water" && !e.first && e.date === day;

// { id, emoji, name, sub, time, done, late, plants: [id] } ou null (nada pra regar nesse dia).
// Dia futuro: só quem seca naquele dia (a de hoje ainda pode ser regada hoje).
function gardenTask(db, day = toIsoDate(), today = toIsoDate()) {
  const g = gardenOf(db);
  if (!g.task || day < today) return null;
  const plants = gardenActivePlants(db);
  const weather = gardenReadWeather();
  const due = plants.map((plant) => ({ plant, status: gardenPlantStatus(plant, db, day, weather) }))
    .filter(({ status }) => status.state === "water" && (day === today || status.due === day));
  const done = !due.length;
  const list = done ? plants.filter((p) => g.log.some((e) => String(e.plantId) === String(p.id) && gardenIsWatered(e, day))) : due.map((x) => x.plant);
  if (!list.length) return null;
  const names = list.map((p) => p.name || gardenKind(p).name);
  return {
    id: GARDEN_TASK_ID, emoji: "💧", name: names.length === 1 ? `Regar ${names[0]}` : `Regar ${names.length} plantas`,
    sub: names.length === 1 ? "" : names.join(", "), time: g.remind && g.remind.on === true ? g.remind.time || "" : "",
    done, late: done ? 0 : Math.max(...due.map((x) => x.status.late)), plants: list.map((p) => String(p.id)),
  };
}

// Rega quem estava com sede no dia `day`. Muda o banco recebido, não grava. Devolve quantas.
// Quem já foi regada ou conferida depois disso não tem sede na conta, então não repete.
function gardenWaterDue(db, day = toIsoDate(), at = Date.now()) {
  if (!db.garden || typeof db.garden !== "object") return 0;
  const weather = gardenReadWeather();
  const due = gardenActivePlants(db).filter((plant) => gardenPlantStatus(plant, db, day, weather).state === "water");
  const date = toIsoDate(new Date(at));
  const fresh = due.map((plant, i) => ({ id: `w-${at}-${i}${Math.random().toString(36).slice(2, 6)}`, plantId: String(plant.id), date, at, kind: "water", via: "task", pts: gardenWaterPoints(plant, gardenOf(db).log, date, weather) }));
  if (fresh.length) db.garden.log = [...(Array.isArray(db.garden.log) ? db.garden.log : []), ...fresh];
  return fresh.length;
}

// Toque na tarefa de hoje. Não grava. "done" regou · "undone" tirou as regas que vieram da tarefa ·
// "manual" foi regada planta por planta no Garden (desfaz lá) · "" não tinha o que fazer.
function gardenToggleTask(db, today = toIsoDate(), at = Date.now()) {
  const task = gardenTask(db, today, today);
  if (!task) return { result: "" };
  if (!task.done) return { result: "done", count: gardenWaterDue(db, today, at) };
  const keep = db.garden.log.filter((e) => !(e && gardenIsWatered(e, today) && e.via === "task"));
  if (keep.length === db.garden.log.length) return { result: "manual" };
  db.garden.log = keep;
  return { result: "undone" };
}

const gardenTaskToast = ({ result, count }) => ({
  done: `💧 ${count === 1 ? "Planta regada" : `${count} plantas regadas`}. O Garden já tá sabendo 🌿`,
  undone: "↩ Rega desfeita, no Garden também",
  manual: "Essa rega foi marcada no Garden. Pra desfazer, abre a planta lá 🌱",
})[result] || "";

/* ---------------- Previsão (Open-Meteo, grátis e sem chave) ----------------
 * Morava no garden.js até a v2.84. A Rotina e a home também buscam, senão a tarefa de regar não veria a
 * chuva de quem não abre o Garden. No máximo a cada 3 h. Devolve true se veio previsão nova. */
const GARDEN_WEATHER_MAX_AGE = 3 * 60 * 60 * 1000;
const GARDEN_WEATHER_KEEP_DAYS = 45;
let gardenWeatherBusy = false;

async function gardenFetchWeather(db, { force = false } = {}) {
  if (gardenWeatherBusy) return false;
  const place = gardenOf(db).place || GARDEN_SP;
  const cache = gardenReadWeather();
  const samePlace = cache && Math.abs(Number(cache.lat) - place.lat) < 0.05 && Math.abs(Number(cache.lng) - place.lng) < 0.05;
  if (!force && samePlace && Date.now() - Number(cache.at || 0) < GARDEN_WEATHER_MAX_AGE) return false;
  gardenWeatherBusy = true;
  try {
    const url = "https://api.open-meteo.com/v1/forecast"
      + `?latitude=${place.lat.toFixed(3)}&longitude=${place.lng.toFixed(3)}`
      + "&daily=et0_fao_evapotranspiration,precipitation_sum,temperature_2m_max,weather_code,precipitation_probability_max"
      + "&past_days=14&forecast_days=7&timezone=auto";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const d = data && data.daily;
    if (!d || !Array.isArray(d.time)) throw new Error("Resposta sem previsão");
    // Junta com o que já tinha (mesmo lugar): guarda o passado pra conta da caixinha
    const days = samePlace && cache.days ? { ...cache.days } : {};
    d.time.forEach((date, i) => {
      const et0 = Number(d.et0_fao_evapotranspiration?.[i]);
      if (!gardenIsIso(date) || !Number.isFinite(et0)) return;
      days[date] = [
        Math.round(et0 * 100) / 100,
        Math.round((Number(d.precipitation_sum?.[i]) || 0) * 10) / 10,
        Math.round(Number(d.temperature_2m_max?.[i])),
        Number(d.weather_code?.[i]),
        Number(d.precipitation_probability_max?.[i]),
      ];
    });
    const oldest = tobaAddDays(toIsoDate(), -GARDEN_WEATHER_KEEP_DAYS);
    Object.keys(days).forEach((date) => {
      if (date < oldest) delete days[date];
    });
    try {
      localStorage.setItem(GARDEN_WEATHER_KEY, JSON.stringify({ at: Date.now(), lat: place.lat, lng: place.lng, days }));
    } catch (err) {
      console.warn("Cache da previsão não coube:", err);
    }
    return true;
  } finally {
    gardenWeatherBusy = false;
  }
}

// Home e Rotina: só com planta no jardim, calado, depois da tela pronta
function gardenWeatherQuiet(db, onNew) {
  if (!db || !gardenActivePlants(db).length) return;
  gardenFetchWeather(db).then((fresh) => { if (fresh) onNew(); }).catch((err) => console.warn("Previsão do Garden não veio:", err));
}

// O routine-metrics.js carrega antes e não sabia regar: agora sabe (fila do "✅ Feito")
if (typeof routineAbsorbNativeDone === "function") routineAbsorbNativeDone();
