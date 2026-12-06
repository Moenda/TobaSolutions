/* =====================================================================
 * Toba Routine · 🌱 Toba Garden · 📚 Enciclopédia + 🩻 Raio-X 5000 (desde v2.47)
 * Só conteúdo e regra pura: nada aqui grava no TOBA_ROUTINE_DB nem mexe na tela
 * (a tela mora em garden-book-ui.js).
 * - GARDEN_BOOK: a ficha de cada planta do catálogo (mesma key do GARDEN_KINDS).
 *   Foto real do Wikimedia Commons (licença livre; autor e licença no link da
 *   ficha). O sw.js guarda as fotos já vistas no cache "toba-plants-v1".
 * - GARDEN_SYMPTOMS: o que dá pra ver na planta (folha amarela, flor no
 *   manjericão...) e os suspeitos de sempre de cada sintoma.
 * - gardenXray(): o laudo do Raio-X. Junta o problema clássico da espécie com
 *   as pistas do próprio vaso (barrinha de água, furo, luz, calor).
 * - Kind nova no GARDEN_KINDS sem ficha aqui: a tela usa só os textos do
 *   GARDEN_KINDS (nada quebra).
 * ===================================================================== */
const GARDEN_PHOTO_CACHE = "toba-plants-v1"; // mesmo nome do sw.js
const GARDEN_PHOTO_BASE = "https://upload.wikimedia.org/wikipedia/commons/thumb/";

// photo: [caminho do thumb a partir do GARDEN_PHOTO_BASE, arquivo no Commons, autor, licença]
// pets: "bad" tóxica · "meh" irrita / depende · "ok" segura (fonte: lista da ASPCA)
const GARDEN_BOOK = {
  jiboia: {
    sci: "Epipremnum aureum",
    aka: "Pothos, hera-do-diabo",
    photo: ["6/62/Money_Plant_%28Epipremnum_aureum%29_4.jpg/500px-Money_Plant_%28Epipremnum_aureum%29_4.jpg", "Money_Plant_(Epipremnum_aureum)_4.jpg", "Mokkie", "CC BY-SA 3.0"],
    look: [
      "Folha em forma de coração, lisinha e brilhante.",
      "Verde com rajadas amarelas ou brancas.",
      "Cresce pendurada ou subindo, com raizinhas saindo do caule.",
    ],
    care: {
      water: "Quando os 2 a 3 cm de cima da terra secarem.",
      light: "Luz clara sem sol direto. Aguenta sombra, mas perde as rajadas.",
      prune: "Corta o ramo comprido logo acima de um nó (a bolinha do caule).",
      feed: "Adubo líquido NPK 10-10-10 uma vez por mês, na primavera e no verão.",
      pot: "Vaso com furo. Troca de vaso a cada 2 anos, mais ou menos.",
    },
    bonus: "O pedaço que você cortou vira muda num copo d'água em 2 semanas.",
    pets: ["bad", "Tóxica: irrita boca e estômago de gato e cachorro."],
    summer: "Cresce a mil: hora de podar e fazer mudas.",
    winter: "Bebe bem menos. Espaça a rega.",
    problems: [
      { sym: "yellow", title: "Folha amarela de montão", cause: "Água demais. A raiz fica sem ar e começa a apodrecer.", fix: "Deixa a terra secar mais entre as regas e confere se o furo do vaso não tá entupido." },
      { sym: "spots", title: "Mancha marrom seca e crocante", cause: "Sede forte ou sol direto queimando a folha.", fix: "Tira do sol da tarde e rega assim que os 2 cm de cima secarem." },
      { sym: "leggy", title: "Ficou verdona, sem rajado e com folha pequena", cause: "Pouca luz. Ela gasta energia esticando em vez de colorir.", fix: "Leva pra mais perto da janela (sem sol batendo direto)." },
    ],
  },
  espada: {
    sci: "Dracaena trifasciata",
    aka: "Sansevieria, língua-de-sogra",
    photo: ["f/fb/Snake_Plant_%28Sansevieria_trifasciata_%27Laurentii%27%29.jpg/500px-Snake_Plant_%28Sansevieria_trifasciata_%27Laurentii%27%29.jpg", "Snake_Plant_(Sansevieria_trifasciata_'Laurentii').jpg", "Mokkie", "CC BY-SA 3.0"],
    look: [
      "Folhas em pé, duras e pontudas como espadas.",
      "Faixas de verde-escuro e verde-claro atravessadas.",
      "Muitas têm a borda amarela.",
    ],
    care: {
      water: "Só quando a terra secar TODA. No inverno, uma vez por mês basta.",
      light: "Vai de sombra a sol. Pro sol direto, acostuma aos poucos.",
      prune: "Folha feia sai cortada rente à terra.",
      feed: "Duas ou três vezes no verão, adubo fraquinho.",
      pot: "Vaso de barro e terra de cacto. Lotou o vaso? Divide a touceira.",
    },
    bonus: "Nunca deixa água parada no meio das folhas: apodrece por dentro.",
    pets: ["bad", "Tóxica: dá vômito e enjoo em gato e cachorro."],
    summer: "Mesmo no calor, rega só com a terra seca até o fundo.",
    winter: "Quase não bebe. Esquecer ela no inverno é cuidado.",
    problems: [
      { sym: "mushy", title: "Base mole e escura", cause: "Podridão por água demais. É o jeito nº1 de matar uma espada.", fix: "Tira do vaso, corta o que tá mole, deixa secar 2 dias e replanta em terra seca." },
      { sym: "drop", title: "Folha tombando", cause: "Água demais ou pouca luz deixando a folha fraca.", fix: "Para de regar até secar tudo e leva pra um lugar mais claro." },
      { sym: "tips", title: "Ponta marrom", cause: "Rega irregular ou sol forte de repente.", fix: "Pode cortar a ponta seca seguindo o formato da folha. Rega com mais constância." },
    ],
  },
  zamioculca: {
    sci: "Zamioculcas zamiifolia",
    aka: "ZZ, planta-zz",
    photo: ["c/cf/Zamioculcas_zamiifolia_1.jpg/500px-Zamioculcas_zamiifolia_1.jpg", "Zamioculcas_zamiifolia_1.jpg", "WeFt", "CC BY-SA 3.0"],
    look: [
      "Folhinhas brilhantes, parecendo de cera, em pares.",
      "Ficam ao longo de hastes grossas que saem direto da terra.",
      "Embaixo da terra tem uma batata que guarda água.",
    ],
    care: {
      water: "Só com a terra bem seca. Uma rega a cada 2 ou 3 semanas.",
      light: "Sombra ou meia-luz. Sol direto queima.",
      prune: "Haste amarela sai inteira, cortada na base.",
      feed: "Duas ou três vezes na primavera e no verão.",
      pot: "Vaso com furo. A batata cresce e pode rachar vaso de plástico.",
    },
    bonus: "É lenta mesmo. Broto novo é festa 🎉",
    pets: ["bad", "Tóxica: irrita boca e estômago de gato e cachorro."],
    summer: "É a época de broto novo. Rega quando secar, sem pressa.",
    winter: "Quase dorme. Rega bem pouco.",
    problems: [
      { sym: "yellow", title: "Haste e folhas amarelando", cause: "Água demais. A batata apodrece fácil.", fix: "Deixa secar total. Batata mole? Corta a parte podre e replanta em terra seca." },
      { sym: "drop", title: "Haste deitando", cause: "Pouca luz ou água demais.", fix: "Lugar mais claro e rega só com a terra seca." },
      { sym: "spots", title: "Mancha marrom queimada", cause: "Sol direto.", fix: "Tira do sol. A mancha não some, mas as folhas novas vêm lisas." },
    ],
  },
  costela: {
    sci: "Monstera deliciosa",
    aka: "monstera",
    photo: ["d/d4/New_Monstera_Deliciosa_Leaf.jpg/500px-New_Monstera_Deliciosa_Leaf.jpg", "New Monstera Deliciosa Leaf.jpg", "Kittykittymaomao", "CC BY-SA 4.0"],
    look: [
      "Folhas enormes, recortadas e com furos.",
      "Folha jovem nasce inteira, em forma de coração.",
      "Solta raízes grossas pelo caule (raízes aéreas).",
    ],
    care: {
      water: "Quando os 3 a 5 cm de cima secarem.",
      light: "Bastante luz, sem sol direto. Pouca luz = folha sem recorte.",
      prune: "Folha velha sai rente ao caule. Pedaço com nó e raiz aérea vira muda.",
      feed: "Uma vez por mês na primavera e no verão.",
      pot: "Gosta de um tutor (bastão de fibra) pra subir.",
    },
    bonus: "Passa um pano úmido nas folhas: pega mais luz e fica brilhando.",
    pets: ["bad", "Tóxica: irrita boca e estômago de gato e cachorro."],
    summer: "Solta folha nova direto. Adubo e tutor em dia.",
    winter: "Cresce devagar. Rega menos.",
    problems: [
      { sym: "nohole", title: "Folha nova sem furo nem recorte", cause: "Pouca luz, ou a planta ainda é jovem.", fix: "Mais luz (sem sol direto) e paciência: o recorte vem com a idade." },
      { sym: "yellow", title: "Folha amarelando", cause: "Água demais, ou a raiz já lotou o vaso.", fix: "Espaça a rega. Raiz saindo pelo furo? Vaso maior na primavera." },
      { sym: "tips", title: "Borda marrom e seca", cause: "Ar seco ou sede.", fix: "Rega com mais constância e deixa longe do ar-condicionado." },
    ],
  },
  samambaia: {
    sci: "Nephrolepis exaltata",
    aka: "Samambaia-americana, samambaia-de-boston",
    photo: ["3/30/Boston_Fern_%282873392811%29.png/500px-Boston_Fern_%282873392811%29.png", "Boston_Fern_(2873392811).png", "Homer Edward Price", "CC BY 2.0"],
    look: [
      "Folhas compridas e arqueadas, cheias de folhinhas miúdas dos dois lados.",
      "Fica linda pendurada, caindo pra fora do vaso.",
    ],
    care: {
      water: "Terra sempre úmida. No verão, vaso pendurado pode pedir água todo dia.",
      light: "Meia-sombra, luz clara. Sol forte queima.",
      prune: "Folha seca sai pela base. No fim do inverno, faz uma faxina geral.",
      feed: "Adubo fraquinho uma vez por mês, na primavera e no verão.",
      pot: "Nada de xaxim (é proibido). Usa vaso de fibra de coco ou plástico.",
    },
    bonus: "Borrifa água nas folhas nos dias de calor seco. Ela ama.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Calor seco é o terror dela: rega e borrifa mais.",
    winter: "Corta a rega pela metade e faz a faxina das folhas secas.",
    problems: [
      { sym: "drop", title: "Chuva de folhinhas secas", cause: "Ar seco ou terra secou demais.", fix: "Rega antes de secar e borrifa as folhas. Folhinha que secou não volta: corta." },
      { sym: "bugs", title: "Bolinhas marrons embaixo da folha", cause: "Se tão em fileiras certinhas, são esporos (é assim que ela se reproduz). Se saem com a unha e tão bagunçadas, é cochonilha.", fix: "Esporo: relaxa, é normal. Cochonilha: cotonete com álcool 70% e isola a planta." },
      { sym: "yellow", title: "Amarelando por inteiro", cause: "Sol direto ou água parada no prato.", fix: "Meia-sombra e esvazia o pratinho depois de regar." },
    ],
  },
  suculenta: {
    sci: "Echeveria e parentes",
    aka: "Rosinha-de-pedra, echeveria",
    photo: ["8/85/Echeveria_elegans_-_1.jpg/500px-Echeveria_elegans_-_1.jpg", "Echeveria_elegans_-_1.jpg", "Eria Wei", "CC BY-SA 4.0"],
    look: [
      "Roseta de folhas gordinhas, tipo uma flor de cera.",
      "Folhas cheias de água, às vezes com um pozinho branco por cima.",
    ],
    care: {
      water: "Encharca e espera secar até o fundo. Nunca borrifa.",
      light: "Sol direto umas 4 horas, ou a janela mais clara da casa.",
      prune: "Esticou? Corta o topo, deixa cicatrizar 2 dias e planta de novo.",
      feed: "Quase nada. Duas vezes no verão já tá ótimo.",
      pot: "Vaso de barro com furo e terra bem arenosa.",
    },
    bonus: "Folha que cai vira muda: deixa ela deitada na terra seca.",
    pets: ["meh", "Depende: echeveria é segura, mas jade e kalanchoe são tóxicas."],
    summer: "Pode regar mais, sempre esperando secar.",
    winter: "Rega bem menos. Frio + terra molhada = podridão.",
    problems: [
      { sym: "leggy", title: "Esticou toda, com espaço entre as folhas", cause: "Pouca luz: ela cresce procurando sol.", fix: "Leva pro sol aos poucos. A parte esticada não volta: corta e replanta o topo." },
      { sym: "mushy", title: "Folha mole, transparente ou preta", cause: "Água demais.", fix: "Para de regar, tira as folhas podres e confere se o vaso tem furo." },
      { sym: "red", title: "Pontinha vermelha ou rosada", cause: "Estresse de sol (bom!). É o protetor solar dela.", fix: "Se a folha tá firme, nada a fazer: tá linda." },
      { sym: "wrinkled", title: "Folha murcha e enrugada", cause: "Sede: ela gastou a água guardada.", fix: "Rega bem. Em 1 ou 2 dias fica gordinha de novo." },
    ],
  },
  cacto: {
    sci: "Família Cactaceae",
    aka: "Cactos em geral (mamilária, mandacaru...)",
    photo: ["c/cd/Mammillaria_prolifera_in_a_pot.jpg/500px-Mammillaria_prolifera_in_a_pot.jpg", "Mammillaria prolifera in a pot.jpg", "Surtsicna", "CC BY 4.0"],
    look: [
      "Caule grosso e verde, sem folhas.",
      "Espinhos saindo de bolinhas felpudas (as aréolas).",
    ],
    care: {
      water: "No verão, a cada 2 ou 3 semanas. No inverno, quase nada.",
      light: "Sol direto, o máximo que der.",
      prune: "Não precisa. Os filhotes que nascem do lado viram mudas.",
      feed: "Adubo de cacto duas vezes no verão.",
      pot: "Vaso de barro com furo e terra de cacto com areia.",
    },
    bonus: "Pra mexer: enrola num jornal dobrado. Seus dedos agradecem.",
    pets: ["meh", "A maioria não é tóxica, mas o espinho machuca."],
    summer: "É quando cresce e pode florir. Rega com a terra seca.",
    winter: "Praticamente sem água.",
    problems: [
      { sym: "mushy", title: "Base mole e marrom", cause: "Podridão por água demais.", fix: "Difícil voltar. Corta a parte saudável de cima, deixa secar 1 semana e replanta." },
      { sym: "leggy", title: "Crescendo fino e torto", cause: "Pouca luz: ele estica atrás do sol.", fix: "Sol direto, acostumando aos poucos." },
      { sym: "spots", title: "Mancha branca ou amarela do lado do sol", cause: "Queimadura de sol repentino.", fix: "Sombra parcial por uns dias e volta pro sol aos poucos." },
    ],
  },
  liriodapaz: {
    sci: "Spathiphyllum",
    aka: "espatifilo",
    photo: ["4/49/Peace_lily_-_1_-_cropped.jpg/500px-Peace_lily_-_1_-_cropped.jpg", "Peace_lily_-_1_-_cropped.jpg", "W.carter", "CC BY-SA 4.0"],
    look: [
      "Folhas verde-escuras, brilhantes e compridas.",
      "Flor branca em forma de vela, com uma espiga no meio.",
    ],
    care: {
      water: "Murchou um pouquinho = tá pedindo água. Úmida, sem encharcar.",
      light: "Meia-sombra. Com mais luz, dá mais flor.",
      prune: "Flor velha (verde ou marrom) sai cortada rente à base.",
      feed: "Adubo de flor uma vez por mês, na primavera e no verão.",
      pot: "Raiz saindo pelo furo = hora do vaso maior.",
    },
    bonus: "Ela desmaia de sede e levanta em poucas horas depois da rega.",
    pets: ["bad", "Tóxica: irrita boca e estômago de gato e cachorro."],
    summer: "Bebe muito. Confere a terra a cada 2 ou 3 dias.",
    winter: "Rega menos e não espera flor.",
    problems: [
      { sym: "wilt", title: "Desmaiou inteira", cause: "Sede. É o drama favorito dela.", fix: "Rega bem e espera: em poucas horas ela levanta." },
      { sym: "tips", title: "Pontas marrons", cause: "Ar seco, cloro da água ou adubo demais.", fix: "Água descansada de um dia pro outro e adubo mais fraco." },
      { sym: "noflower", title: "Não dá flor", cause: "Pouca luz ou falta de adubo.", fix: "Lugar mais claro (sem sol direto) e adubo de flor na primavera." },
    ],
  },
  orquidea: {
    sci: "Phalaenopsis",
    aka: "Orquídea-borboleta",
    photo: ["9/90/Phalaenopsis_%28aka%29.jpg/500px-Phalaenopsis_%28aka%29.jpg", "Phalaenopsis (aka).jpg", "André Karwath", "CC BY-SA 2.5"],
    look: [
      "Folhas largas e grossas, saindo em pares.",
      "Raízes grossas, verdes ou prateadas, pra fora do vaso.",
      "Haste comprida com flores em forma de borboleta.",
    ],
    care: {
      water: "Uma vez por semana: mergulha o vaso 10 minutos e deixa escorrer tudo.",
      light: "Bastante claridade, sem sol do meio-dia. Janela do nascente é perfeita.",
      prune: "Acabou a flor? Corta a haste acima do 2º ou 3º nó (pode rebrotar).",
      feed: "Adubo de orquídea bem fraquinho, a cada 15 dias.",
      pot: "Casca de pinus em vaso com furos. Terra comum mata.",
    },
    bonus: "Raiz verde = hidratada. Raiz prateada = sede.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Mais rega e mais adubo: é a época de folha e raiz.",
    winter: "Noite fria ajuda ela a soltar a haste de flor.",
    problems: [
      { sym: "wrinkled", title: "Folha mole e enrugada", cause: "Sede, ou raiz podre que não consegue beber.", fix: "Tira do vaso e olha a raiz. Firme = sede. Marrom e mole = corta e troca a casca." },
      { sym: "budsdrop", title: "Botões caindo antes de abrir", cause: "Mudou de lugar, levou corrente de ar fria ou ficou perto de fruta madurando.", fix: "Escolhe um cantinho e deixa ela quieta lá." },
      { sym: "mushy", title: "Miolo podre", cause: "Água parada no meio das folhas.", fix: "Rega só a casca e seca o miolo com papel." },
      { sym: "noflower", title: "Não floresce de novo", cause: "Falta diferença de temperatura entre dia e noite, ou pouca luz.", fix: "Mais claridade. No outono, deixa ela pegar o friozinho da noite." },
    ],
  },
  manjericao: {
    sci: "Ocimum basilicum",
    aka: "Alfavaca, basilicão",
    photo: ["9/97/Ocimum_basilicum_8zz.jpg/500px-Ocimum_basilicum_8zz.jpg", "Ocimum_basilicum_8zz.jpg", "David J. Stang", "CC BY-SA 4.0"],
    look: [
      "Folhas verdes, macias e brilhantes, com cheiro forte.",
      "Caule quadrado (passa o dedo que dá pra sentir).",
    ],
    care: {
      water: "Terra úmida sempre. No verão, vaso pequeno pode pedir água todo dia.",
      light: "Sol de 4 a 6 horas por dia.",
      prune: "Colhe sempre de cima, cortando logo acima de um par de folhas.",
      feed: "Húmus de minhoca uma vez por mês.",
      pot: "Vaso médio pra cima, com furo.",
    },
    bonus: "Cada corte certo vira dois galhos novos. Quanto mais come, mais cresce.",
    pets: ["ok", "Seguro pra gato e cachorro."],
    summer: "Temporada de pesto. Colhe sem dó.",
    winter: "Sofre no frio: deixa no lugar mais quente e ensolarado.",
    problems: [
      { sym: "flower", title: "Deu flor (pendão no topo)", cause: "Ela tá virando semente. Para de fazer folha e as folhas amargam.", fix: "Corta o pendão logo abaixo da flor, junto com o primeiro par de folhas. Ela ramifica e volta a encher.", photo: ["d/d0/Starr_080103-1288_Ocimum_basilicum.jpg/500px-Starr_080103-1288_Ocimum_basilicum.jpg", "Starr 080103-1288 Ocimum basilicum.jpg", "Forest & Kim Starr", "CC BY 3.0"] },
      { sym: "wilt", title: "Murchou no calor", cause: "Sede: vaso pequeno no sol seca rápido.", fix: "Rega na hora. No verão, rega de manhã cedo." },
      { sym: "spots", title: "Manchas pretas nas folhas", cause: "Frio ou fungo por folha molhada.", fix: "Rega só na terra e tira do vento frio." },
      { sym: "red", title: "Folha arroxeada", cause: "Frio ou falta de fósforo. Algumas variedades são roxas mesmo.", fix: "Lugar mais quente e um adubo com fósforo." },
    ],
  },
  hortela: {
    sci: "Mentha",
    aka: "Menta",
    photo: ["b/b0/Mint-leaves-2007.jpg/500px-Mint-leaves-2007.jpg", "Mint-leaves-2007.jpg", "Kham Tran", "CC BY 3.0"],
    look: [
      "Folhas serrilhadas e enrugadinhas, com cheiro refrescante.",
      "Caule quadrado.",
      "Espalha por baixo da terra e invade tudo.",
    ],
    care: {
      water: "Nunca deixa secar.",
      light: "Meia-luz ou sol da manhã.",
      prune: "Corta rente que ela rebrota mais cheia. Tira as flores.",
      feed: "Húmus de minhoca uma vez por mês.",
      pot: "Vaso só dela, largo e baixo.",
    },
    bonus: "Lotou o vaso? Divide o torrão em dois e ganha uma planta de brinde.",
    pets: ["meh", "Em quantidade, pode dar vômito em gato e cachorro."],
    summer: "Bebe muito. Rega todo dia se tiver no sol.",
    winter: "Pode murchar a parte de cima: corta rente que volta na primavera.",
    problems: [
      { sym: "spots", title: "Pontinhos laranja embaixo da folha", cause: "Ferrugem, um fungo.", fix: "Tira as folhas doentes, rega só na terra e deixa o ar circular." },
      { sym: "leggy", title: "Fina, pernuda e com pouca folha", cause: "Pouca luz.", fix: "Sol da manhã e uma poda rente pra recomeçar." },
      { sym: "yellow", title: "Amarelando", cause: "Vaso lotado de raiz ou falta de adubo.", fix: "Divide o torrão ou passa pra um vaso maior, com húmus." },
    ],
  },
  alecrim: {
    sci: "Salvia rosmarinus",
    aka: "Rosmarinus",
    photo: ["a/a3/Rosemary_in_bloom.JPG/500px-Rosemary_in_bloom.JPG", "Rosemary_in_bloom.JPG", "Margalob", "CC BY-SA 4.0"],
    look: [
      "Folhinhas finas como agulha, verde-acinzentadas.",
      "Cheiro forte de resina quando você esfrega.",
      "Florzinhas azul-lilás.",
    ],
    care: {
      water: "Deixa secar entre as regas. Água demais mata mais que falta.",
      light: "Sol direto, 6 horas ou mais.",
      prune: "Corta as pontas depois da florada. Nunca corta na parte de pau sem folha.",
      feed: "Pouco. Uma vez na primavera basta.",
      pot: "Vaso de barro e terra com areia, bem drenada.",
    },
    bonus: "Colhe as pontas pro churrasco: é poda e tempero ao mesmo tempo.",
    pets: ["ok", "Seguro pra gato e cachorro."],
    summer: "Aguenta o calor de boa. Rega só com a terra seca.",
    winter: "Espaça bem a rega.",
    problems: [
      { sym: "drop", title: "Secou e escureceu do nada", cause: "Raiz podre por água demais. É o maior matador de alecrim.", fix: "Para de regar, confere o furo e passa pra terra com areia." },
      { sym: "mold", title: "Pó branco nas folhas", cause: "Oídio (fungo), por pouca ventilação.", fix: "Lugar mais arejado e corta os galhos tomados." },
      { sym: "leggy", title: "Pernudo e ralinho", cause: "Pouco sol.", fix: "Sol direto e poda leve das pontas." },
    ],
  },
  babosa: {
    sci: "Aloe vera",
    aka: "Aloe, erva-babosa",
    photo: ["0/07/Aloe_vera_plant_in_flower_pot.jpg/500px-Aloe_vera_plant_in_flower_pot.jpg", "Aloe vera plant in flower pot.jpg", "Praneethpjv", "CC BY-SA 4.0"],
    look: [
      "Folhas grossas e carnudas em roseta, com dentinhos na borda.",
      "Quando jovem, tem pintinhas brancas.",
      "Dentro tem o gel transparente.",
    ],
    care: {
      water: "Só com a terra seca. No inverno, bem pouco.",
      light: "Sol ou muita luz.",
      prune: "Corta a folha de fora rente à base. Os filhotes viram mudas.",
      feed: "Quase nunca. Uma vez no verão.",
      pot: "Vaso de barro e terra de cacto.",
    },
    bonus: "O líquido amarelo da folha cortada é laxante forte: não come.",
    pets: ["bad", "Tóxica: dá vômito e diarreia em gato e cachorro."],
    summer: "Pode regar um pouco mais, sempre com a terra seca.",
    winter: "Uma rega por mês, se tanto.",
    problems: [
      { sym: "wrinkled", title: "Folha fina e enrugada", cause: "Sede.", fix: "Rega bem e espera engordar." },
      { sym: "mushy", title: "Folha mole e escura", cause: "Água demais.", fix: "Para de regar, tira as folhas podres e confere o furo." },
      { sym: "drop", title: "Folhas deitando e abrindo", cause: "Pouca luz.", fix: "Mais sol, acostumando aos poucos." },
      { sym: "red", title: "Ficou marrom-avermelhada", cause: "Estresse de sol forte de repente ou sede.", fix: "Meia-sombra por uns dias e rega com a terra seca." },
    ],
  },
  anturio: {
    sci: "Anthurium andraeanum",
    aka: "",
    photo: ["8/8b/AnthuriumAndraenum.jpg/500px-AnthuriumAndraenum.jpg", "AnthuriumAndraenum.jpg", "Fanghong", "CC BY 2.5"],
    look: [
      "\"Flor\" vermelha brilhante em forma de coração, com uma espiga no meio.",
      "Folhas verdes também em coração.",
    ],
    care: {
      water: "Terra levemente úmida. Sem encharcar.",
      light: "Muita luz, sem sol direto.",
      prune: "Flor velha e folha amarela saem cortadas na base.",
      feed: "Adubo de flor (mais fósforo) uma vez por mês.",
      pot: "Terra aerada, com casca e fibra de coco.",
    },
    bonus: "A parte vermelha nem é a flor: é uma folha modificada. A flor é a espiga.",
    pets: ["bad", "Tóxico: irrita boca e estômago de gato e cachorro."],
    summer: "Gosta de ar úmido: borrifa em volta nos dias secos.",
    winter: "Rega menos e protege do vento frio.",
    problems: [
      { sym: "noflower", title: "Não floresce", cause: "Pouca luz.", fix: "Mais claridade (sem sol direto) e adubo de flor." },
      { sym: "yellow", title: "Folha amarela", cause: "Água demais.", fix: "Deixa a superfície secar entre as regas." },
      { sym: "spots", title: "Mancha marrom com borda amarela", cause: "Fungo ou bactéria por folha molhada.", fix: "Corta as folhas doentes e rega só na terra." },
    ],
  },
  calathea: {
    sci: "Goeppertia (Calathea) e Maranta",
    aka: "calateia, planta-rezadeira",
    photo: ["5/5c/Calathea_lancifolia_kz1.jpg/500px-Calathea_lancifolia_kz1.jpg", "Calathea_lancifolia_kz1.jpg", "Krzysztof Ziarnek", "CC BY-SA 4.0"],
    look: [
      "Folhas com desenhos pintados, como se fossem feitos à mão.",
      "Embaixo, a folha costuma ser roxa.",
      "À noite as folhas sobem e fecham.",
    ],
    care: {
      water: "Úmida sempre. Usa água filtrada ou descansada de um dia pro outro.",
      light: "Sombra clara. Sol desbota os desenhos.",
      prune: "Folha seca sai pela base.",
      feed: "Adubo fraco uma vez por mês, na primavera e no verão.",
      pot: "Vaso com furo e terra fofa.",
    },
    bonus: "Ela é sensível ao cloro: água de filtro deixa as pontas lindas.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Ar seco é o vilão: borrifa em volta e deixa longe do ar-condicionado.",
    winter: "Rega menos, mas não deixa secar total.",
    problems: [
      { sym: "tips", title: "Ponta e borda queimadas", cause: "Ar seco, cloro ou flúor da água.", fix: "Água filtrada e ar mais úmido (pratinho com pedra e água embaixo)." },
      { sym: "curl", title: "Folha enrolando", cause: "Sede ou ar muito seco.", fix: "Rega assim que a superfície secar e borrifa em volta." },
      { sym: "bugs", title: "Teia fininha embaixo das folhas", cause: "Ácaro, que ama ar seco.", fix: "Chuveirinho nas folhas e borrifo frequente." },
    ],
  },
  pimenta: {
    sci: "Capsicum",
    aka: "Pimenteira",
    photo: ["6/62/Tabasco_peppers.JPG/500px-Tabasco_peppers.JPG", "Tabasco_peppers.JPG", "autor desconhecido", "Domínio público"],
    look: [
      "Arbusto com flores brancas pequenas.",
      "Frutinhos que mudam de cor: verde, amarelo, laranja, vermelho.",
    ],
    care: {
      water: "Úmida, sem encharcar. Mais água quando tá dando fruto.",
      light: "Sol direto, 6 horas ou mais.",
      prune: "Tira os galhos secos. Depois da colheita, poda leve.",
      feed: "Adubo com potássio quando florir.",
      pot: "Vaso médio ou grande, com furo.",
    },
    bonus: "Sem abelha em casa? Balança a planta de leve quando florir: ajuda a virar fruto.",
    pets: ["meh", "Irrita boca e estômago: deixa fora do alcance."],
    summer: "Temporada de fruto. Rega firme todo dia de calor.",
    winter: "Desacelera. Rega menos e espera a primavera.",
    problems: [
      { sym: "budsdrop", title: "Flor cai sem virar fruto", cause: "Calor forte (32° pra cima), sede ou falta de polinização.", fix: "Rega regular, sombra leve nas tardes mais quentes e balança a planta." },
      { sym: "curl", title: "Folha enrolada ou manchada", cause: "Pulgão ou ácaro.", fix: "Olha embaixo das folhas. Água com sabão neutro resolve no começo." },
      { sym: "spots", title: "Fruto com a ponta escura e podre", cause: "Rega irregular (falta cálcio chegando no fruto).", fix: "Rega na mesma medida sempre, sem secar e encharcar." },
    ],
  },
  ficus: {
    sci: "Ficus lyrata",
    aka: "fícus-lira",
    photo: ["2/21/Ficus_lyrata_13zz.jpg/500px-Ficus_lyrata_13zz.jpg", "Ficus lyrata 13zz.jpg", "David J. Stang", "CC BY-SA 4.0"],
    look: [
      "Folhas enormes e duras em forma de violino (lira).",
      "Nervuras bem marcadas.",
    ],
    care: {
      water: "Quando os 3 a 5 cm de cima secarem.",
      light: "Muita luz, colada na janela.",
      prune: "Na primavera, corta o topo pra ela ramificar.",
      feed: "Uma vez por mês na primavera e no verão.",
      pot: "Escolheu o lugar? Não muda mais. Ela odeia mudança.",
    },
    bonus: "Gira o vaso um pouquinho por mês pra crescer reta.",
    pets: ["bad", "Tóxica: a seiva irrita boca, pele e estômago."],
    summer: "Folha nova chegando. Adubo em dia.",
    winter: "Longe de janela com vento frio.",
    problems: [
      { sym: "drop", title: "Largando folha", cause: "Mudou de lugar, pegou vento frio ou ficou no escuro.", fix: "Lugar fixo, claro e sem corrente de ar. Para de mexer nela." },
      { sym: "spots", title: "Manchas marrons no meio da folha", cause: "Água demais apodrecendo a raiz.", fix: "Deixa secar mais entre as regas e confere o furo." },
      { sym: "tips", title: "Borda marrom e seca", cause: "Sede ou ar seco.", fix: "Rega com mais constância." },
    ],
  },
  peperomia: {
    sci: "Peperomia obtusifolia e parentes",
    aka: "planta-de-borracha-bebê",
    photo: ["1/19/Peperomia_obtusifolia_3-OB9.jpg/500px-Peperomia_obtusifolia_3-OB9.jpg", "Peperomia_obtusifolia_3-OB9.jpg", "Jerzy Opioła", "CC BY-SA 4.0"],
    look: [
      "Folhas grossas, redondinhas e brilhantes, parecendo de borracha.",
      "Às vezes solta uma espiguinha fina (é a flor).",
    ],
    care: {
      water: "Deixa secar a metade de cima entre as regas.",
      light: "Meia-luz, claridade sem sol forte.",
      prune: "Corta as pontas pra ficar cheia. A ponta cortada vira muda.",
      feed: "Pouco. Duas ou três vezes no verão.",
      pot: "Vaso pequeno, com furo. Ela gosta de vaso justinho.",
    },
    bonus: "A folha grossa guarda água: ela segura uns dias de esquecimento.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Confere a terra 2 vezes por semana.",
    winter: "Rega bem menos.",
    problems: [
      { sym: "red", title: "Folha avermelhada", cause: "Estresse: sol direto forte, frio ou sede. É o protetor solar da folha. Algumas peperômias já nascem com borda vermelha.", fix: "Tira do sol da tarde e mantém a rega regular. Folha firme e brilhante = só bronzeado." },
      { sym: "mushy", title: "Folha mole e caindo", cause: "Água demais apodrecendo o caule.", fix: "Para de regar até secar. Caule preto? Salva as pontas boas como muda." },
      { sym: "wrinkled", title: "Folha murcha e enrugada", cause: "Sede.", fix: "Rega bem. Ela recupera rápido." },
    ],
  },
  // desde v2.48
  rafia: {
    sci: "Rhapis excelsa",
    aka: "palmeira-dama",
    photo: ["0/0c/Arya_-_Rhapis_excelsa_at_hotel_citradream_Cirebon_2019_0.jpg/500px-Arya_-_Rhapis_excelsa_at_hotel_citradream_Cirebon_2019_0.jpg", "Arya - Rhapis excelsa at hotel citradream Cirebon 2019 0.jpg", "Aris riyanto", "CC BY-SA 4.0"],
    look: [
      "Vários caules finos saindo da terra, cobertos de uma fibra marrom (parece ráfia).",
      "Folhas em leque, divididas em \"dedos\" largos.",
    ],
    care: {
      water: "Quando os 2 a 3 cm de cima secarem. Nunca encharcada.",
      light: "Meia-sombra ou claridade. Aguenta sombra. Sol direto queima.",
      prune: "Folha seca sai cortada rente ao caule. Ponta marrom dá pra aparar no formato da folha.",
      feed: "Adubo de folhagem fraquinho, uma vez por mês na primavera e no verão.",
      pot: "Cresce devagar: troca de vaso a cada 2 ou 3 anos. Vaso com furo.",
    },
    bonus: "Uma das plantas mais tranquilas pra dentro de casa: lenta, elegante e perdoa sombra.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa as folhas nos dias secos e rega quando a parte de cima secar.",
    winter: "Rega menos. Ela quase para de crescer.",
    problems: [
      { sym: "tips", title: "Ponta marrom", cause: "Ar seco, cloro da água ou adubo demais.", fix: "Água descansada de um dia pro outro, menos adubo e apara a ponta seca." },
      { sym: "yellow", title: "Folha amarelando", cause: "Sol direto ou água demais.", fix: "Meia-sombra e deixa a parte de cima secar entre as regas." },
      { sym: "bugs", title: "Casquinha marrom grudada na folha", cause: "Cochonilha, que adora palmeira.", fix: "Algodão com álcool 70% e isola a planta das outras." },
    ],
  },
  aglaonema: {
    sci: "Aglaonema",
    aka: "aglaonema",
    photo: ["b/b9/Aglaonema_commutatum_%27Silver_Queen%27_01.jpg/500px-Aglaonema_commutatum_%27Silver_Queen%27_01.jpg", "Aglaonema commutatum 'Silver Queen' 01.jpg", "Digigalos", "CC BY-SA 3.0"],
    look: [
      "Folhas largas e compridas, com manchas prateadas, rosas ou vermelhas.",
      "Caule curtinho: as folhas saem quase da terra.",
    ],
    care: {
      water: "Quando a parte de cima secar.",
      light: "Sombra clara ou meia-luz. As coloridas pedem mais claridade.",
      prune: "Folha velha amarela sai pela base.",
      feed: "Adubo fraquinho uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo e terra fofa.",
    },
    bonus: "Quanto mais verde a folha, mais sombra ela aguenta. As rosadas querem mais luz.",
    pets: ["bad", "Tóxica: irrita boca e estômago de gato e cachorro."],
    summer: "Gosta do calor úmido. Rega quando a superfície secar.",
    winter: "Odeia frio: longe da janela gelada e do vento.",
    problems: [
      { sym: "yellow", title: "Folha amarela", cause: "Água demais.", fix: "Deixa a parte de cima secar entre as regas." },
      { sym: "spots", title: "Mancha clara queimada", cause: "Sol direto.", fix: "Tira do sol. As folhas novas vêm lisas." },
      { sym: "curl", title: "Folha enrolando ou com borda escura", cause: "Frio ou corrente de ar.", fix: "Lugar protegido, longe de janela aberta no inverno." },
    ],
  },
  bromelia: {
    sci: "Guzmania, Aechmea e parentes",
    aka: "",
    photo: ["7/7c/Guzmania_lingulata_-_5723.jpg/500px-Guzmania_lingulata_-_5723.jpg", "Guzmania lingulata - 5723.jpg", "Amada44", "CC BY-SA 3.0"],
    look: [
      "Roseta de folhas em forma de copo, que segura água no meio.",
      "\"Flor\" colorida no centro (vermelha, rosa, amarela) que dura meses.",
    ],
    care: {
      water: "Água no copinho do meio e terra só levemente úmida.",
      light: "Bastante claridade, sem sol forte. Algumas aguentam sol da manhã.",
      prune: "Depois da flor, a planta-mãe vai morrendo e solta filhotes. Separa quando tiverem um terço do tamanho dela.",
      feed: "Quase nada. Adubo bem fraquinho no copinho, de vez em quando.",
      pot: "Vaso pequeno e terra bem aerada (com casca).",
    },
    bonus: "Troca a água do copinho toda semana: água parada vira berçário de mosquito da dengue 🦟",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Confere o copinho: no calor ele seca rápido. E troca a água toda semana.",
    winter: "Deixa o copinho com pouca água. Frio com água parada apodrece.",
    problems: [
      { sym: "wilt", title: "Murchando depois da flor", cause: "É o ciclo dela: floresce uma vez e passa o bastão pros filhotes.", fix: "Normal! Cuida dos filhotes que nascem na base e separa quando crescerem." },
      { sym: "mushy", title: "Miolo podre", cause: "Água parada e suja no copinho, ou frio.", fix: "Esvazia, lava o copinho e põe água limpa. No inverno, menos água." },
      { sym: "tips", title: "Ponta marrom", cause: "Ar seco ou sal acumulado da água.", fix: "Água filtrada e borrifo nos dias secos." },
    ],
  },  // desde v2.51
  clorofito: {
    sci: "Chlorophytum comosum",
    aka: "gravatinha, planta-aranha",
    photo: ["7/7f/Spider_plant_02.jpg/500px-Spider_plant_02.jpg", "Spider plant 02.jpg", "Umasoyee", "CC BY-SA 4.0"],
    look: [
      "Tufo de folhas finas e compridas, verdes ou com listra branca no meio.",
      "Solta hastes compridas com mudinhas penduradas na ponta.",
    ],
    care: {
      water: "Quando a parte de cima secar. A raiz gorda guarda água.",
      light: "Meia-luz ou bastante claridade. Sol forte desbota.",
      prune: "Folha seca sai pela base. As mudinhas penduradas viram planta nova num copo d'água.",
      feed: "Adubo de folhagem fraquinho, uma vez por mês na primavera e no verão.",
      pot: "Cresce rápido e enche o vaso de raiz: troca de vaso todo ano.",
    },
    bonus: "Uma das plantas mais fáceis que existe. Ótima pra vaso pendurado.",
    pets: ["ok", "Segura pra gato e cachorro (gato adora mordiscar, mas não faz mal)."],
    summer: "Rega mais vezes e pode dar as mudinhas pros amigos.",
    winter: "Rega menos. Ela segura bem o frio de SP.",
    problems: [
      { sym: "tips", title: "Ponta marrom", cause: "Cloro ou flúor da água, ou ar seco.", fix: "Água descansada de um dia pro outro (ou da chuva) e apara a ponta no formato da folha." },
      { sym: "yellow", title: "Folha amarela e mole", cause: "Água demais.", fix: "Deixa secar a parte de cima entre as regas e confere o furo do vaso." },
      { sym: "slow", title: "Não solta muda", cause: "Pouca luz ou vaso grande demais.", fix: "Mais claridade. Ela solta mais muda quando o vaso fica apertadinho." },
    ],
  },
  filodendro: {
    sci: "Philodendron hederaceum",
    aka: "filodendro-brasil, filodendro-coração",
    photo: ["0/02/%28Arya%29_Philodendron_cordatum_at_Citradream_Hotel_Cirebon_2019_0.jpg/500px-%28Arya%29_Philodendron_cordatum_at_Citradream_Hotel_Cirebon_2019_0.jpg", "(Arya) Philodendron cordatum at Citradream Hotel Cirebon 2019 0.jpg", "Aris riyanto", "CC BY-SA 4.0"],
    look: [
      "Folha em formato de coração, fininha e brilhante.",
      "Rama comprida que pende ou sobe. Parece jiboia, mas a folha é mais fina e pontuda.",
    ],
    care: {
      water: "Quando os 2 cm de cima secarem.",
      light: "Meia-luz ou sombra clara. Sem sol direto.",
      prune: "Corta a rama comprida acima de um nó: ela enche e a ponta vira muda na água.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo. Fica linda pendurada.",
    },
    bonus: "Muda fácil: um pedaço com nó num copo d'água solta raiz em duas semanas.",
    pets: ["bad", "Tóxica pra gato e cachorro: irrita boca e garganta. Pendura no alto."],
    summer: "Borrifa as folhas nos dias secos.",
    winter: "Rega menos e não poda. Ela descansa.",
    problems: [
      { sym: "leggy", title: "Rama comprida e pelada", cause: "Pouca luz: ela estica procurando claridade.", fix: "Mais perto da janela e poda pra encher." },
      { sym: "yellow", title: "Folha amarela", cause: "Água demais (a mais comum).", fix: "Deixa secar a parte de cima antes de regar." },
      { sym: "curl", title: "Folha enrolando", cause: "Sede ou ar seco.", fix: "Confere a terra com o dedo e borrifa as folhas." },
    ],
  },
  singonio: {
    sci: "Syngonium podophyllum",
    aka: "planta-flecha",
    photo: ["8/84/Syngonium_podophyllum_%28_Arrowhead_plant%29_001.jpg/500px-Syngonium_podophyllum_%28_Arrowhead_plant%29_001.jpg", "Syngonium podophyllum ( Arrowhead plant) 001.jpg", "Jeremyida002", "CC BY-SA 4.0"],
    look: [
      "Folha em formato de flecha, verde com o miolo branco, creme ou rosado.",
      "Folha nova enroladinha. Com a idade vira trepadeira.",
    ],
    care: {
      water: "Terra levemente úmida. Deixa secar só a parte de cima.",
      light: "Meia-luz. As mais brancas e rosas pedem mais claridade.",
      prune: "Poda as ramas compridas pra ficar cheia. As pontas viram muda na água.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo e terra fofa.",
    },
    bonus: "Cresce rápido e muda de forma: a folha de flecha vira folha recortada quando ela fica adulta.",
    pets: ["bad", "Tóxica pra gato e cachorro: irrita boca e garganta."],
    summer: "Rega mais e borrifa as folhas.",
    winter: "Rega menos. Sem corrente de ar gelado.",
    problems: [
      { sym: "leggy", title: "Esticado e perdendo a cor", cause: "Pouca luz: a folha clara fica toda verde e o caule estica.", fix: "Mais claridade, sem sol direto. A cor volta nas folhas novas." },
      { sym: "yellow", title: "Folha amarela", cause: "Água demais ou vaso sem saída.", fix: "Deixa secar a parte de cima e confere o furo." },
      { sym: "tips", title: "Ponta marrom", cause: "Ar seco.", fix: "Borrifa e afasta do ar-condicionado." },
    ],
  },
  begonia: {
    sci: "Begonia (ex.: Begonia maculata)",
    aka: "begônia-asa-de-anjo, begônia-maculata",
    photo: ["d/df/Begonia_maculata3073316230.jpg/500px-Begonia_maculata3073316230.jpg", "Begonia maculata3073316230.jpg", "Cliff (Arlington, VA)", "CC BY 2.0"],
    look: [
      "Folha comprida em forma de asa, verde-escura com bolinhas prateadas.",
      "Avesso da folha vermelho. Dá cachinhos de flor branca ou rosa.",
    ],
    care: {
      water: "Na terra, quando a parte de cima secar. Nunca molha as folhas.",
      light: "Bastante claridade, sem sol direto.",
      prune: "Corta o caule comprido acima de um nó pra ela encher.",
      feed: "Adubo fraquinho a cada 2 semanas na primavera e no verão.",
      pot: "Vaso com furo e terra bem drenada. Raiz encharcada apodrece.",
    },
    bonus: "Gosta de ar úmido, mas folha molhada pega fungo. Põe uma bandeja com pedrinhas e água embaixo do vaso.",
    pets: ["bad", "Tóxica pra gato e cachorro, principalmente a raiz."],
    summer: "Rega mais vezes e deixa o ar úmido em volta (bandeja com água).",
    winter: "Rega menos. Ela não gosta de frio abaixo de 15°.",
    problems: [
      { sym: "mold", title: "Pó branco na folha", cause: "Oídio: fungo que vem com folha molhada e ar parado.", fix: "Tira as folhas atacadas, não molha mais as folhas e deixa o ar circular." },
      { sym: "drop", title: "Folha caindo", cause: "Frio, corrente de ar ou mudança de lugar.", fix: "Lugar fixo, sem vento gelado." },
      { sym: "mushy", title: "Caule mole na base", cause: "Água demais: podridão.", fix: "Corta a parte boa e faz muda na água. Terra mais seca na próxima." },
    ],
  },
  dracena: {
    sci: "Dracaena fragrans",
    aka: "dracena",
    photo: ["7/78/Corn_Plant_%28Dracaena_fragrans_%27Massangeana%27%29.jpg/500px-Corn_Plant_%28Dracaena_fragrans_%27Massangeana%27%29.jpg", "Corn Plant (Dracaena fragrans 'Massangeana').jpg", "Mokkie", "CC BY-SA 3.0"],
    look: [
      "Tronco grosso e pelado com um tufo de folhas compridas no alto.",
      "Folhas largas, verdes ou com faixa amarela no meio.",
    ],
    care: {
      water: "Deixa secar bem entre as regas. Água demais é o que mais mata.",
      light: "Meia-luz. Aguenta sombra, só cresce mais devagar.",
      prune: "Folha seca de baixo sai puxando devagar. O tronco dá pra cortar que ele brota de novo.",
      feed: "Adubo fraquinho a cada mês e meio, só na primavera e no verão.",
      pot: "Vaso com furo e pesado (ela fica alta e tomba).",
    },
    bonus: "Aguenta escritório, sombra e esquecimento. Sensível a cloro e flúor da água.",
    pets: ["bad", "Tóxica pra gato e cachorro: vômito e baba."],
    summer: "Rega quando secar e tira o pó das folhas com pano úmido.",
    winter: "Rega bem menos. Ela quase para.",
    problems: [
      { sym: "tips", title: "Ponta marrom", cause: "Cloro ou flúor da água, ou adubo demais.", fix: "Água descansada ou filtrada e menos adubo." },
      { sym: "yellow", title: "Folhas de baixo amarelando", cause: "Normal quando é uma ou outra. Muitas de uma vez = água demais.", fix: "Tira as velhas e espaça a rega." },
      { sym: "mushy", title: "Tronco mole", cause: "Podridão por água demais.", fix: "Corta acima da parte mole e deixa secar antes de replantar." },
    ],
  },
  pacova: {
    sci: "Philodendron martianum",
    aka: "",
    photo: ["9/93/Philodendron-Martianum_sp.jpg/500px-Philodendron-Martianum_sp.jpg", "Philodendron-Martianum sp.jpg", "Aureonatal", "CC BY-SA 4.0"],
    look: [
      "Folhas compridas, grossas e brilhantes, saindo em roseta.",
      "Cabinho da folha gordo e esponjoso.",
    ],
    care: {
      water: "Quando a parte de cima secar.",
      light: "Meia-sombra ou claridade. Aguenta um pouco de sol da manhã.",
      prune: "Só tira folha velha seca pela base.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo. Fica bonita em vaso médio no chão.",
    },
    bonus: "Brasileira da Mata Atlântica: aguenta bem o clima de SP.",
    pets: ["bad", "Tóxica pra gato e cachorro: irrita boca e garganta."],
    summer: "Passa pano nas folhas e borrifa nos dias secos.",
    winter: "Rega menos.",
    problems: [
      { sym: "yellow", title: "Folha amarelando", cause: "Água demais ou sol forte.", fix: "Deixa secar entre as regas e tira do sol do meio-dia." },
      { sym: "spots", title: "Mancha marrom seca", cause: "Queimadura de sol.", fix: "Meia-sombra. A mancha não volta, mas a folha nova vem bonita." },
      { sym: "bugs", title: "Bolinhas brancas no cabinho", cause: "Cochonilha.", fix: "Algodão com álcool 70% e repete na semana seguinte." },
    ],
  },
  hoya: {
    sci: "Hoya carnosa",
    aka: "hoya",
    photo: ["5/57/Hoya_carnosa_1.jpg/500px-Hoya_carnosa_1.jpg", "Hoya carnosa 1.jpg", "Acroterion", "CC BY-SA 4.0"],
    look: [
      "Folha grossa e brilhante, tipo cera.",
      "Buquê redondo de florzinhas em estrela, rosadas, que parecem de porcelana.",
    ],
    care: {
      water: "Deixa secar entre as regas: a folha grossa guarda água.",
      light: "Bastante claridade. Um pouco de sol da manhã ajuda a florir.",
      prune: "Não corta o cabinho onde saiu flor: ela floresce de novo no mesmo lugar.",
      feed: "Adubo de flor (NPK 4-14-8) uma vez por mês na primavera e no verão.",
      pot: "Gosta de vaso apertado: flore mais assim.",
    },
    bonus: "Rama comprida fica linda pendurada ou subindo num arco. A flor tem cheirinho à noite.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Rega quando secar e aproveita a florada.",
    winter: "Rega bem pouco. Não muda de lugar quando tem botão.",
    problems: [
      { sym: "noflower", title: "Não dá flor", cause: "Pouca luz, vaso grande demais ou planta ainda nova.", fix: "Mais claridade, vaso apertado e adubo de flor. Paciência: pode levar 2 anos." },
      { sym: "budsdrop", title: "Botão caindo", cause: "Mudou de lugar ou ficou sem água.", fix: "Com botão, não mexe nela." },
      { sym: "wrinkled", title: "Folha murcha e enrugada", cause: "Sede (ou raiz podre que não bebe mais).", fix: "Confere a terra: seca = rega; molhada = raiz podre, deixa secar." },
    ],
  },
  lavanda: {
    sci: "Lavandula angustifolia",
    aka: "alfazema",
    photo: ["3/34/Lavandula_angustifolia_%28English_lavender%29_%28SaatPilot%29.jpg/500px-Lavandula_angustifolia_%28English_lavender%29_%28SaatPilot%29.jpg", "Lavandula angustifolia (English lavender) (SaatPilot).jpg", "Steffen Bauer (www.saatpilot.de)", "CC BY 4.0"],
    look: [
      "Arbustinho de folha fina e acinzentada, com cheiro forte.",
      "Espigas de flor roxa no alto das hastes.",
    ],
    care: {
      water: "Deixa secar entre as regas. Odeia terra encharcada.",
      light: "Sol direto, o máximo possível (6 horas ou mais).",
      prune: "Depois da florada, corta um terço das hastes. Nunca corta no tronco lenhoso.",
      feed: "Pouco: um adubo fraquinho a cada mês e meio. Adubo demais tira o perfume.",
      pot: "Vaso de barro com furo e terra misturada com areia.",
    },
    bonus: "Dentro de casa ela sofre: o lugar dela é janela com muito sol ou varanda.",
    pets: ["meh", "Pode dar enjoo em gato e cachorro se comerem."],
    summer: "Sol à vontade. Rega quando secar.",
    winter: "Quase sem água. Ela aguenta bem o frio.",
    problems: [
      { sym: "mushy", title: "Base preta e mole", cause: "Raiz podre: água demais ou vaso sem saída.", fix: "Terra mais arenosa, vaso de barro e só rega com tudo seco." },
      { sym: "leggy", title: "Esticada e sem flor", cause: "Pouco sol.", fix: "Lugar com sol direto e poda depois da flor." },
      { sym: "yellow", title: "Folha amarela", cause: "Água demais ou ar úmido.", fix: "Espaça a rega e deixa num lugar ventilado." },
    ],
  },
  salsinha: {
    sci: "Petroselinum crispum",
    aka: "salsa",
    photo: ["0/0b/Petroselinum_crispum_003.JPG/500px-Petroselinum_crispum_003.JPG", "Petroselinum crispum 003.JPG", "H. Zell", "CC BY-SA 3.0"],
    look: [
      "Folha recortada em três partes, verde-forte, lisa ou crespa.",
      "Talos finos saindo todos do centro.",
    ],
    care: {
      water: "Terra sempre úmida, sem encharcar.",
      light: "Sol da manhã ou meia-luz. Sol forte da tarde murcha.",
      prune: "Colhe os talos de fora, rente à base. O miolo continua produzindo.",
      feed: "Adubo orgânico (húmus ou chorume) a cada 3 semanas.",
      pot: "Vaso fundo: a raiz é comprida.",
    },
    bonus: "Dura uns 2 anos. Quando começa a soltar flor, a folha fica amarga: hora de plantar outra.",
    pets: ["meh", "Em pouca quantidade não faz mal. Muito pode irritar a pele no sol."],
    summer: "Rega todo dia nos dias quentes e protege do sol da tarde.",
    winter: "Cresce mais devagar, mas segue produzindo.",
    problems: [
      { sym: "yellow", title: "Folhas de fora amarelando", cause: "Falta de colheita, de adubo ou de água.", fix: "Colhe as velhas, aduba e mantém úmida." },
      { sym: "flower", title: "Soltou haste de flor", cause: "Fim do ciclo (segundo ano) ou calor forte.", fix: "Corta a haste pra ganhar tempo. Já planta semente nova." },
      { sym: "wilt", title: "Murcha no calor", cause: "Sede ou sol forte da tarde.", fix: "Rega e muda pra sol só de manhã." },
    ],
  },
  cebolinha: {
    sci: "Allium fistulosum",
    aka: "cebolinha-verde",
    photo: ["8/8a/Starr-150325-0535-Allium_fistulosum-in_pots-Residences_Sand_Island-Midway_Atoll_%2824898280789%29.jpg/500px-Starr-150325-0535-Allium_fistulosum-in_pots-Residences_Sand_Island-Midway_Atoll_%2824898280789%29.jpg", "Starr-150325-0535-Allium fistulosum-in pots-Residences Sand Island-Midway Atoll (24898280789).jpg", "Forest and Kim Starr", "CC BY 3.0 US"],
    look: [
      "Folhas finas, ocas e compridas, verde-escuras, em touceira.",
      "Base branquinha, tipo uma cebola bem fina.",
    ],
    care: {
      water: "Terra úmida, sem encharcar.",
      light: "Sol direto ou bastante sol da manhã.",
      prune: "Corta a uns 3 cm da terra: brota de novo em poucos dias.",
      feed: "Chorume ou húmus a cada 3 semanas: ela come bastante.",
      pot: "Jardineira comprida funciona bem.",
    },
    bonus: "Dá pra plantar o pé que sobrou da cebolinha do mercado: a base com raiz pega fácil.",
    pets: ["bad", "Tóxica pra gato e cachorro (como cebola e alho): longe deles."],
    summer: "Rega mais e colhe sempre pra ela não endurecer.",
    winter: "Cresce mais devagar.",
    problems: [
      { sym: "yellow", title: "Ponta amarela", cause: "Falta de adubo ou de água.", fix: "Chorume diluído e rega regular." },
      { sym: "flower", title: "Soltou bolinha de flor", cause: "Normal no calor ou com a planta velha.", fix: "Corta a haste da flor pra folha continuar macia." },
      { sym: "leggy", title: "Fininha e caída", cause: "Pouco sol.", fix: "Lugar com sol direto." },
    ],
  },
  tomate: {
    sci: "Solanum lycopersicum var. cerasiforme",
    aka: "tomatinho",
    photo: ["2/23/Tomato_plant_2026_G2.jpg/500px-Tomato_plant_2026_G2.jpg", "Tomato plant 2026 G2.jpg", "George Chernilevsky", "CC BY 4.0"],
    look: [
      "Folha recortada e peluda, com cheiro forte quando esfrega.",
      "Cachos de florzinha amarela que viram tomatinhos.",
    ],
    care: {
      water: "Úmida sempre, rega na terra. Sem pular dia no calor.",
      light: "Sol direto, 6 horas ou mais. Sem isso não dá fruto.",
      prune: "Tira os brotinhos que nascem na axila (entre o caule e o galho) pra concentrar nos frutos.",
      feed: "Come muito: adubo a cada 2 semanas. Quando florir, NPK 4-14-8.",
      pot: "Vaso grande (20 litros ou mais) e tutor (estaca) pra amarrar.",
    },
    bonus: "Rega irregular racha o tomate e dá fundo preto. Constância é tudo.",
    pets: ["meh", "Folha e caule verdes fazem mal. O tomate maduro não."],
    summer: "Rega todo dia, às vezes duas vezes. Colhe quando ficar vermelho.",
    winter: "Produz pouco. Melhor plantar na primavera.",
    problems: [
      { sym: "spots", title: "Fundo do tomate preto", cause: "Rega irregular (falta cálcio chegando no fruto).", fix: "Rega constante, sem secar e encharcar." },
      { sym: "budsdrop", title: "Flor caindo sem virar fruto", cause: "Calor forte, sede ou falta de polinização.", fix: "Rega regular e dá umas batidinhas no cacho de flor pra soltar o pólen." },
      { sym: "yellow", title: "Folhas de baixo amarelando", cause: "Fome (falta adubo) ou fungo pela folha molhada.", fix: "Aduba, tira as folhas de baixo e rega só na terra." },
    ],
  },
  morango: {
    sci: "Fragaria × ananassa",
    aka: "morangueiro",
    photo: ["1/1b/Strawberry_plant_in_pot_1.jpg/500px-Strawberry_plant_in_pot_1.jpg", "Strawberry plant in pot 1.jpg", "Mokkie", "CC BY-SA 4.0"],
    look: [
      "Folhas de 3 partes com a borda serrilhada.",
      "Flor branca de 5 pétalas com o miolo amarelo.",
    ],
    care: {
      water: "Úmida, sem encharcar. Rega na terra, não na fruta.",
      light: "Sol direto pelo menos de manhã.",
      prune: "Corta os estolões (raminhos compridos) se quer mais fruta. Ou deixa pra fazer muda.",
      feed: "Adubo a cada 2 semanas. Na flor, NPK 4-14-8.",
      pot: "Vaso largo ou jardineira, com furo. Palha por cima da terra protege a fruta.",
    },
    bonus: "Muda nova sai do estolão: encosta a mudinha num vasinho com terra e corta quando pegar.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Rega todo dia no calor e colhe sempre.",
    winter: "Produz no fim do inverno e na primavera: é a época dele no Brasil.",
    problems: [
      { sym: "mold", title: "Fruta com mofo cinza", cause: "Fungo da umidade: fruta encostando na terra molhada.", fix: "Palha embaixo da fruta e rega só na terra." },
      { sym: "noflower", title: "Só folha, nada de flor", cause: "Pouco sol ou adubo com muito nitrogênio.", fix: "Mais sol e adubo de flor." },
      { sym: "spots", title: "Mancha roxa na folha", cause: "Mancha de fungo da folha molhada.", fix: "Tira as folhas manchadas e não molha as folhas." },
    ],
  },  // desde v2.52
  comigo: {
    sci: "Dieffenbachia",
    aka: "diefembáquia",
    photo: ["3/31/Rostlina_v_kv%C4%9Btin%C3%A1%C4%8Di.jpg/500px-Rostlina_v_kv%C4%9Btin%C3%A1%C4%8Di.jpg", "Rostlina v květináči.jpg", "Dezidor", "CC BY 3.0"],
    look: [
      "Folhas grandes e largas, verdes com manchas ou miolo branco-creme.",
      "Caule grosso e reto, tipo uma canetinha de bambu.",
    ],
    care: {
      water: "Quando a parte de cima secar.",
      light: "Meia-luz ou sombra clara. Sol direto queima.",
      prune: "Caule alto e pelado pode ser cortado: brota de novo. Usa luva!",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo e terra fofa.",
    },
    bonus: "Clássica de entrada de casa no Brasil. Parece aglaonema, mas é maior e tem caule.",
    pets: ["bad", "Tóxica pra gato, cachorro e criança: a seiva queima a boca. Longe deles."],
    summer: "Rega quando secar e limpa o pó das folhas.",
    winter: "Rega menos e protege do vento frio.",
    problems: [
      { sym: "yellow", title: "Folhas de baixo amarelando", cause: "Normal uma ou outra. Muitas = água demais.", fix: "Tira as velhas e espaça a rega." },
      { sym: "leggy", title: "Caule comprido e pelado", cause: "Pouca luz ou idade.", fix: "Mais claridade. Corta o topo pra brotar embaixo (luva!)." },
      { sym: "curl", title: "Folha caída e enrolada", cause: "Frio ou sede.", fix: "Confere a terra e tira de corrente de ar gelado." },
    ],
  },
  areca: {
    sci: "Dypsis lutescens",
    aka: "areca-bambu",
    photo: ["4/4b/Dypsis_lutescens1.jpg/500px-Dypsis_lutescens1.jpg", "Dypsis lutescens1.jpg", "KENPEI", "CC BY-SA 3.0"],
    look: [
      "Vários caules finos amarelados saindo juntos da terra.",
      "Folhas compridas em arco, divididas em muitos folíolos finos.",
    ],
    care: {
      water: "Terra levemente úmida. Deixa secar só a parte de cima.",
      light: "Bastante claridade. Sol da manhã ajuda.",
      prune: "Só tira folha seca rente ao caule.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso grande com furo. Cresce em touceira.",
    },
    bonus: "Uma das palmeiras mais vendidas pra apartamento. Gosta de ar úmido.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa as folhas nos dias secos e rega mais.",
    winter: "Rega menos.",
    problems: [
      { sym: "tips", title: "Ponta marrom", cause: "Ar seco, cloro da água ou sede.", fix: "Água descansada, borrifo e rega regular." },
      { sym: "yellow", title: "Folha amarelando", cause: "Sol forte da tarde ou falta de adubo.", fix: "Tira do sol forte e aduba na primavera." },
      { sym: "bugs", title: "Teia fininha nas folhas", cause: "Ácaro, que adora ar seco.", fix: "Lava as folhas no chuveiro e borrifa mais vezes." },
    ],
  },
  violeta: {
    sci: "Saintpaulia (Streptocarpus)",
    aka: "violeta-africana",
    photo: ["5/51/Saintpaulia_ionantha_01.JPG/500px-Saintpaulia_ionantha_01.JPG", "Saintpaulia ionantha 01.JPG", "Sanja565658", "CC BY-SA 3.0"],
    look: [
      "Roseta baixinha de folhas redondas e peludinhas.",
      "Florzinhas roxas, rosas ou brancas no meio da roseta.",
    ],
    care: {
      water: "Na terra ou pelo pratinho (tira a sobra depois de 30 min). Nunca nas folhas.",
      light: "Claridade sem sol direto, tipo perto de janela com cortina.",
      prune: "Tira flor murcha e folha velha de baixo.",
      feed: "Adubo de flor bem fraquinho a cada 2 ou 3 semanas.",
      pot: "Vaso pequeno: ela flore mais apertadinha.",
    },
    bonus: "Usa água em temperatura ambiente: água gelada mancha a folha.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Longe do sol forte e do calor da janela.",
    winter: "Rega menos e longe do vidro frio.",
    problems: [
      { sym: "spots", title: "Mancha clara na folha", cause: "Água gelada ou molhou a folha no sol.", fix: "Água em temperatura ambiente, só na terra." },
      { sym: "noflower", title: "Não dá flor", cause: "Pouca luz ou vaso grande.", fix: "Mais claridade (sem sol direto) e vaso menor." },
      { sym: "mushy", title: "Miolo podre", cause: "Água no centro da roseta ou demais.", fix: "Rega pelo pratinho e deixa secar um pouco." },
    ],
  },
  kalanchoe: {
    sci: "Kalanchoe blossfeldiana",
    aka: "kalanchoe, calanchoê",
    photo: ["f/fa/Kalanchoe_blossfeldiana_%28Florist_Kalanchoe%29.jpg/500px-Kalanchoe_blossfeldiana_%28Florist_Kalanchoe%29.jpg", "Kalanchoe blossfeldiana (Florist Kalanchoe).jpg", "Sabalo22", "CC0"],
    look: [
      "Folhas grossas e brilhantes com borda recortada.",
      "Buquê de florzinhas miúdas vermelhas, laranjas, amarelas ou rosas.",
    ],
    care: {
      water: "Só com a terra seca. É suculenta.",
      light: "Sol da manhã ou muita claridade.",
      prune: "Corta as hastes das flores secas rente às folhas.",
      feed: "Adubo de flor fraquinho a cada mês e meio na primavera.",
      pot: "Vaso com furo e terra de suculenta.",
    },
    bonus: "Florada dura semanas. Pra florir de novo precisa de noites longas, como no outono.",
    pets: ["bad", "Tóxica pra gato e cachorro."],
    summer: "Sol da manhã e rega só com a terra seca.",
    winter: "Quase sem água. É quando ela prepara os botões.",
    problems: [
      { sym: "noflower", title: "Não flore de novo", cause: "Luz demais à noite (lâmpada) ou pouca luz de dia.", fix: "No outono, deixa ela no escuro de noite (umas 14 h) por umas 6 semanas." },
      { sym: "mushy", title: "Caule mole", cause: "Água demais.", fix: "Deixa secar e corta a parte podre." },
      { sym: "leggy", title: "Esticada", cause: "Pouco sol.", fix: "Mais luz e poda pra ela fechar." },
    ],
  },
  jade: {
    sci: "Crassula ovata",
    aka: "jade, planta-jade",
    photo: ["6/6b/Crassula_ovata_2012.jpg/500px-Crassula_ovata_2012.jpg", "Crassula ovata 2012.jpg", "JLPC", "CC BY-SA 3.0"],
    look: [
      "Arbustinho de tronco grosso, tipo um bonsai.",
      "Folhas gordas e ovais, verde-brilhante, às vezes com borda vermelha.",
    ],
    care: {
      water: "Só com a terra seca até o fundo.",
      light: "Sol direto ou muita luz.",
      prune: "Poda dá formato de arvorezinha. O galho cortado vira muda.",
      feed: "Adubo de suculenta a cada 2 meses na primavera e no verão.",
      pot: "Vaso pesado com furo (ela tomba) e terra de suculenta.",
    },
    bonus: "Vive décadas. Borda vermelha na folha é sol bom, não doença.",
    pets: ["bad", "Tóxica pra gato e cachorro."],
    summer: "Sol à vontade e rega quando secar tudo.",
    winter: "Quase sem água.",
    problems: [
      { sym: "wrinkled", title: "Folha murcha e enrugada", cause: "Sede.", fix: "Rega bem até escorrer e deixa secar de novo." },
      { sym: "drop", title: "Folha caindo mole", cause: "Água demais.", fix: "Para de regar até secar tudo." },
      { sym: "leggy", title: "Galho comprido e fino", cause: "Pouco sol.", fix: "Lugar com sol direto e poda." },
    ],
  },
  croton: {
    sci: "Codiaeum variegatum",
    aka: "",
    photo: ["f/fa/Codiaeum_variegatum_1DS-II_4-5299.jpg/500px-Codiaeum_variegatum_1DS-II_4-5299.jpg", "Codiaeum variegatum 1DS-II 4-5299.jpg", "SAplants", "CC BY-SA 4.0"],
    look: [
      "Folhas grossas e coloridas: verde, amarelo, laranja, vermelho.",
      "Nervuras bem marcadas, às vezes de outra cor.",
    ],
    care: {
      water: "Terra levemente úmida.",
      light: "Muita luz. Um pouco de sol deixa ele mais colorido.",
      prune: "Poda na primavera pra ficar cheio. Seiva branca irrita: luva.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo.",
    },
    bonus: "Quanto mais luz, mais cor. No escuro ele fica verde e sem graça.",
    pets: ["bad", "Tóxica pra gato e cachorro."],
    summer: "Rega mais e borrifa as folhas.",
    winter: "Longe de vento frio: ele larga folha.",
    problems: [
      { sym: "drop", title: "Largou um monte de folha", cause: "Mudou de lugar, frio ou corrente de ar.", fix: "Lugar fixo e protegido. Ele se recupera." },
      { sym: "red", title: "Perdeu a cor", cause: "Pouca luz.", fix: "Mais claridade, com um pouco de sol." },
      { sym: "bugs", title: "Teia fininha", cause: "Ácaro do ar seco.", fix: "Lava as folhas e borrifa mais vezes." },
    ],
  },
  asplenio: {
    sci: "Asplenium nidus",
    aka: "ninho-de-passarinho",
    photo: ["d/da/Starr-090623-1444-Asplenium_nidus-habit_and_sori-Nahiku-Maui_%2824335949904%29.jpg/500px-Starr-090623-1444-Asplenium_nidus-habit_and_sori-Nahiku-Maui_%2824335949904%29.jpg", "Starr-090623-1444-Asplenium nidus-habit and sori-Nahiku-Maui (24335949904).jpg", "Forest and Kim Starr", "CC BY 3.0 US"],
    look: [
      "Roseta de folhas inteiras, largas e onduladas, verde-claro brilhante.",
      "Miolo marrom e peludinho, tipo um ninho.",
    ],
    care: {
      water: "Terra úmida, rega em volta. Nada de água parada no miolo.",
      light: "Meia-sombra.",
      prune: "Só tira folha velha seca.",
      feed: "Adubo de folhagem fraquinho uma vez por mês no verão.",
      pot: "Vaso pequeno e terra leve (com casca).",
    },
    bonus: "Samambaia que não solta folhinha: perfeita pro banheiro claro.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa e rega mais.",
    winter: "Rega menos.",
    problems: [
      { sym: "mushy", title: "Miolo podre", cause: "Água parada no centro.", fix: "Rega na terra, em volta, nunca no miolo." },
      { sym: "tips", title: "Ponta marrom", cause: "Ar seco.", fix: "Borrifa e põe perto de outras plantas." },
      { sym: "spots", title: "Pontinhos marrons em fila embaixo da folha", cause: "São os esporos (sementes) dela.", fix: "Normal! Não é praga." },
    ],
  },
  chifre: {
    sci: "Platycerium bifurcatum",
    aka: "platicério",
    photo: ["5/5a/Platycerium_bifurcatum_kz01.jpg/500px-Platycerium_bifurcatum_kz01.jpg", "Platycerium bifurcatum kz01.jpg", "Krzysztof Ziarnek, Kenraiz", "CC BY-SA 4.0"],
    look: [
      "Folhas compridas e divididas na ponta, tipo chifre de veado.",
      "Folha redonda e chata na base, que gruda no suporte e fica marrom.",
    ],
    care: {
      water: "Molha a raiz/placa quando estiver seca e borrifa as folhas.",
      light: "Claridade sem sol direto.",
      prune: "Nada: a folha marrom da base é proteção, não tira.",
      feed: "Adubo foliar fraquinho uma vez por mês no verão.",
      pot: "Placa de madeira, cachepô de fibra ou vaso com casca. Fica linda na parede.",
    },
    bonus: "Na natureza ela vive em tronco de árvore, sem terra.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa todo dia nos dias secos.",
    winter: "Rega menos.",
    problems: [
      { sym: "mushy", title: "Base preta e mole", cause: "Água demais na base.", fix: "Deixa secar entre as regas." },
      { sym: "wilt", title: "Chifres murchos", cause: "Sede ou ar seco.", fix: "Mergulha a base na água por uns minutos e borrifa." },
      { sym: "spots", title: "Pó marrom embaixo da ponta", cause: "Esporos.", fix: "Normal, não é doença." },
    ],
  },
  avenca: {
    sci: "Adiantum raddianum",
    aka: "adianto",
    photo: ["1/1a/Adiantum_raddianum_kz1.JPG/500px-Adiantum_raddianum_kz1.JPG", "Adiantum raddianum kz1.JPG", "Krzysztof Ziarnek, Kenraiz", "CC BY-SA 4.0"],
    look: [
      "Folhinhas miúdas e delicadas, em leque.",
      "Cabinho preto e fino, tipo fio de cabelo.",
    ],
    care: {
      water: "Sempre úmida. Se secar uma vez, ela murcha toda.",
      light: "Sombra clara.",
      prune: "Folha seca sai rente à terra: brota nova.",
      feed: "Adubo fraquinho uma vez por mês no verão.",
      pot: "Vaso com furo e terra fofa, sempre úmida.",
    },
    bonus: "Ar úmido é tudo. Banheiro com claridade é o lugar perfeito.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Rega quase todo dia e borrifa.",
    winter: "Segue úmida, só um pouco menos.",
    problems: [
      { sym: "wilt", title: "Murchou toda", cause: "Secou a terra.", fix: "Rega bem e corta o que secou: ela rebrota da raiz." },
      { sym: "tips", title: "Folhinhas secando", cause: "Ar seco ou vento.", fix: "Lugar abafado e úmido, longe do ar-condicionado." },
      { sym: "yellow", title: "Amarelando", cause: "Sol direto.", fix: "Sombra clara." },
    ],
  },
  ripsalis: {
    sci: "Rhipsalis baccifera",
    aka: "ripsális",
    photo: ["3/3d/Rhipsalis_baccifera_%28Cactaceae%29.jpg/500px-Rhipsalis_baccifera_%28Cactaceae%29.jpg", "Rhipsalis baccifera (Cactaceae).jpg", "Juan Carlos Fonseca Mata", "CC BY-SA 4.0"],
    look: [
      "Cacto sem espinho, de galhinhos finos e compridos pendurados.",
      "Parece um tufo de macarrão verde.",
    ],
    care: {
      water: "Quando a parte de cima secar. Bebe mais que cacto comum.",
      light: "Meia-luz, sem sol forte.",
      prune: "Pedaço cortado vira muda.",
      feed: "Adubo fraquinho a cada mês e meio na primavera.",
      pot: "Vaso pendurado e terra leve.",
    },
    bonus: "É cacto da Mata Atlântica: vive pendurado em árvore, na sombra.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa nos dias quentes.",
    winter: "Rega menos.",
    problems: [
      { sym: "yellow", title: "Amarelando", cause: "Sol forte ou água demais.", fix: "Meia-luz e deixa secar a parte de cima." },
      { sym: "wrinkled", title: "Galhos murchos", cause: "Sede.", fix: "Rega bem." },
      { sym: "drop", title: "Galhinho quebrando", cause: "Normal: é assim que ela se espalha.", fix: "Planta o pedaço que caiu." },
    ],
  },
  elastica: {
    sci: "Ficus elastica",
    aka: "fícus-elástica, árvore-da-borracha",
    photo: ["1/16/Rosales_-_Ficus_elastica_1.jpg/500px-Rosales_-_Ficus_elastica_1.jpg", "Rosales - Ficus elastica 1.jpg", "DenesFeri", "CC BY-SA 4.0"],
    look: [
      "Folhas grandes, grossas e brilhantes, verde-escuras ou bordô.",
      "Folha nova sai enrolada numa capinha vermelha.",
    ],
    care: {
      water: "Quando os 3 cm de cima secarem.",
      light: "Muita luz, perto da janela.",
      prune: "Corta o topo pra ela engrossar. Seiva branca irrita: luva.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso pesado com furo.",
    },
    bonus: "Bem mais tranquila que a figueira-lira. Passa pano úmido nas folhas.",
    pets: ["bad", "Seiva irritante pra gato e cachorro."],
    summer: "Rega quando secar e limpa as folhas.",
    winter: "Rega menos. Não muda de lugar.",
    problems: [
      { sym: "drop", title: "Folhas caindo", cause: "Mudou de lugar, frio ou água demais.", fix: "Lugar fixo, claro, e rega só quando secar." },
      { sym: "leggy", title: "Comprida e com pouca folha", cause: "Pouca luz.", fix: "Perto da janela e poda o topo." },
      { sym: "yellow", title: "Folha amarela", cause: "Água demais.", fix: "Espaça a rega." },
    ],
  },
  dinheiro: {
    sci: "Callisia repens",
    aka: "dinheirinho",
    photo: ["3/31/Creeping_inchplant_%28Lat._Callisia_repens%29.jpg/500px-Creeping_inchplant_%28Lat._Callisia_repens%29.jpg", "Creeping inchplant (Lat. Callisia repens).jpg", "Humoyun Mehridinov", "CC BY-SA 4.0"],
    look: [
      "Folhinhas pequenas e redondas, grudadas em ramas finas.",
      "Forma um tapete ou cascata. O avesso pode ser arroxeado.",
    ],
    care: {
      water: "Úmida, sem encharcar.",
      light: "Meia-luz. Com mais luz fica arroxeada.",
      prune: "Poda as pontas pra encher. As pontas viram muda.",
      feed: "Adubo fraquinho uma vez por mês no verão.",
      pot: "Vaso pendurado ou prateleira alta.",
    },
    bonus: "Cresce rapidinho e enche o vaso. Muda fácil pros amigos.",
    pets: ["meh", "Pode irritar a pele de gato e cachorro."],
    summer: "Rega mais.",
    winter: "Rega menos.",
    problems: [
      { sym: "leggy", title: "Ramas peladas", cause: "Pouca luz.", fix: "Mais claridade e poda." },
      { sym: "mushy", title: "Ramas podres na base", cause: "Água demais.", fix: "Deixa secar um pouco entre as regas." },
      { sym: "wilt", title: "Murcha", cause: "Sede.", fix: "Rega: ela levanta rápido." },
    ],
  },
  pilea: {
    sci: "Pilea peperomioides",
    aka: "pilea, planta-panqueca",
    photo: ["d/d0/Pilea_peperomioides_-_%D0%91%D0%BE%D1%82%D0%B0%D0%BD%D0%B8%D1%87%D0%BA%D0%B0_%D0%B3%D1%80%D0%B0%D0%B4%D0%B8%D0%BD%D0%B0_%D0%A1%D0%BA%D0%BE%D0%BF%D1%98%D0%B5_%282%29.jpg/500px-Pilea_peperomioides_-_%D0%91%D0%BE%D1%82%D0%B0%D0%BD%D0%B8%D1%87%D0%BA%D0%B0_%D0%B3%D1%80%D0%B0%D0%B4%D0%B8%D0%BD%D0%B0_%D0%A1%D0%BA%D0%BE%D0%BF%D1%98%D0%B5_%282%29.jpg", "Pilea peperomioides - Ботаничка градина Скопје (2).jpg", "Dandarmkd", "CC BY-SA 4.0"],
    look: [
      "Folhas redondas e chatas, tipo moeda, presas pelo centro num cabinho.",
      "Caule central de onde saem as folhas.",
    ],
    care: {
      water: "Quando a parte de cima secar.",
      light: "Claridade, sem sol direto.",
      prune: "Os filhotes que brotam da terra viram plantas novas.",
      feed: "Adubo fraquinho uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo.",
    },
    bonus: "Gira o vaso toda semana: ela entorta pro lado da luz.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Rega quando secar.",
    winter: "Rega menos.",
    problems: [
      { sym: "curl", title: "Folha em formato de cúpula", cause: "Luz demais ou de menos.", fix: "Claridade sem sol direto." },
      { sym: "yellow", title: "Folhas de baixo amarelando", cause: "Água demais ou idade.", fix: "Espaça a rega." },
      { sym: "leggy", title: "Caule comprido e torto", cause: "Pouca luz de um lado só.", fix: "Mais luz e gira o vaso." },
    ],
  },
  colar: {
    sci: "Curio rowleyanus (Senecio rowleyanus)",
    aka: "colar-de-pérola",
    photo: ["3/3e/Curio_rowleyanus_syn._Senecio_rowleyanus_2019-04-14_02.jpg/500px-Curio_rowleyanus_syn._Senecio_rowleyanus_2019-04-14_02.jpg", "Curio rowleyanus syn. Senecio rowleyanus 2019-04-14 02.jpg", "Agnieszka Kwiecień, Nova", "CC BY-SA 4.0"],
    look: [
      "Ramas finas pendentes cheias de bolinhas verdes, tipo ervilhas.",
      "Florzinhas brancas com cheiro de canela.",
    ],
    care: {
      water: "Só com a terra seca. Pérola murcha = sede.",
      light: "Muita claridade, um pouco de sol da manhã.",
      prune: "Pedaço de rama na terra seca vira muda.",
      feed: "Adubo de suculenta a cada mês e meio no verão.",
      pot: "Vaso pequeno pendurado e terra de suculenta.",
    },
    bonus: "Rega demais é o que mais mata. Na dúvida, espera.",
    pets: ["bad", "Tóxica pra gato e cachorro. Pendura bem alto."],
    summer: "Rega quando secar.",
    winter: "Quase sem água.",
    problems: [
      { sym: "wrinkled", title: "Pérolas murchas", cause: "Sede.", fix: "Rega bem e deixa secar de novo." },
      { sym: "mushy", title: "Pérolas moles e escuras", cause: "Água demais.", fix: "Para de regar e salva as ramas boas como muda." },
      { sym: "leggy", title: "Ramas peladas em cima", cause: "Pouca luz.", fix: "Mais claridade." },
    ],
  },
  lambari: {
    sci: "Tradescantia zebrina",
    aka: "trapoeraba-roxa, zebrina",
    photo: ["2/2e/20260317_Tradescantia_zebrina_01.jpg/500px-20260317_Tradescantia_zebrina_01.jpg", "20260317 Tradescantia zebrina 01.jpg", "Flocci Nivis", "CC BY 4.0"],
    look: [
      "Folhas com listras prateadas e verdes por cima, roxas por baixo.",
      "Ramas que pendem ou se espalham.",
    ],
    care: {
      water: "Úmida, sem encharcar.",
      light: "Bastante claridade: no escuro perde o roxo.",
      prune: "Poda as pontas pra encher. Galhinho na água vira muda.",
      feed: "Adubo fraquinho uma vez por mês no verão.",
      pot: "Vaso pendurado ou prateleira.",
    },
    bonus: "Cresce rápido. Uma das mudas mais fáceis que existe.",
    pets: ["meh", "Pode irritar a pele de gato e cachorro."],
    summer: "Rega mais.",
    winter: "Rega menos.",
    problems: [
      { sym: "leggy", title: "Rama comprida e pelada", cause: "Pouca luz ou idade.", fix: "Poda e replanta as pontas no mesmo vaso." },
      { sym: "red", title: "Perdeu o roxo", cause: "Pouca luz.", fix: "Mais claridade." },
      { sym: "tips", title: "Ponta seca", cause: "Ar seco ou sede.", fix: "Rega regular." },
    ],
  },  // desde v2.53
  batom: {
    sci: "Aeschynanthus (ex.: A. radicans, A. pulcher)",
    aka: "flor-batom, eschinanto",
    photo: ["8/8a/Lipstick_plant_%28Aeschynanthus_pulcher%29_flowers_and_leaves.jpg/500px-Lipstick_plant_%28Aeschynanthus_pulcher%29_flowers_and_leaves.jpg", "Lipstick plant (Aeschynanthus pulcher) flowers and leaves.jpg", "Pseudopanax at English Wikipedia", "Public domain"],
    look: [
      "Ramas pendentes com folhas pequenas, grossas e brilhantes, em pares.",
      "Flor vermelha saindo de um tubinho escuro, igual batom saindo do estojo.",
    ],
    care: {
      water: "Quando a parte de cima secar. Gosta de ar úmido, não de terra encharcada.",
      light: "Bastante claridade, sem sol direto.",
      prune: "Depois da florada, corta as ramas compridas: ela enche e floresce mais.",
      feed: "Adubo de flor (NPK 4-14-8) uma vez por mês na primavera e no verão.",
      pot: "Vaso pendurado com furo e terra leve (com casca).",
    },
    bonus: "Prima da columéia e da violeta. Muda fácil: pedaço de rama na terra úmida.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa as folhas nos dias secos. É quando ela floresce.",
    winter: "Rega menos e longe de vento frio (abaixo de 15° ela larga folha).",
    problems: [
      { sym: "noflower", title: "Não dá flor", cause: "Pouca luz ou falta de adubo de flor.", fix: "Mais claridade (sem sol direto) e NPK 4-14-8 na primavera." },
      { sym: "drop", title: "Folha caindo", cause: "Frio, vento ou água demais.", fix: "Lugar protegido e deixa secar a parte de cima." },
      { sym: "leggy", title: "Ramas peladas", cause: "Idade ou pouca luz.", fix: "Poda depois da florada e mais claridade." },
    ],
  },
  columeia: {
    sci: "Nematanthus (ex.: N. gregarius, N. wettsteinii)",
    aka: "peixinho, planta-peixinho",
    photo: ["1/1d/Nematanthus_gregarius_-_Kew_Gardens.JPG/500px-Nematanthus_gregarius_-_Kew_Gardens.JPG", "Nematanthus gregarius - Kew Gardens.JPG", "Dinkum", "CC0"],
    look: [
      "Folhinhas pequenas, grossas e brilhantes, verde-escuras.",
      "Flor laranja estufada, tipo um peixinho de boca aberta.",
    ],
    care: {
      water: "Quando a parte de cima secar. Sem encharcar.",
      light: "Bastante claridade, só sol fraco da manhã.",
      prune: "Poda as pontas depois da florada pra ela fechar.",
      feed: "Adubo de flor uma vez por mês na primavera e no verão.",
      pot: "Vaso pequeno pendurado, terra leve com furo.",
    },
    bonus: "Brasileira da Mata Atlântica! Flore melhor com o vaso apertadinho.",
    pets: ["ok", "Segura pra gato e cachorro."],
    summer: "Borrifa nos dias secos e aproveita a florada.",
    winter: "Rega menos. Ela descansa.",
    problems: [
      { sym: "noflower", title: "Não flore", cause: "Pouca luz ou vaso grande.", fix: "Mais claridade e vaso apertado." },
      { sym: "drop", title: "Folhinhas caindo", cause: "Água demais, frio ou sede forte.", fix: "Confere a terra e protege do vento frio." },
      { sym: "mushy", title: "Caule mole na base", cause: "Terra encharcada.", fix: "Deixa secar e salva as pontas como muda." },
    ],
  },
  bambu: {
    sci: "Dracaena sanderiana",
    aka: "bambu-da-felicidade, lucky bamboo",
    photo: ["d/d0/A_trio_of_plantae_%22Dracaena_Sanderiana%22.jpg/500px-A_trio_of_plantae_%22Dracaena_Sanderiana%22.jpg", "A trio of plantae \"Dracaena Sanderiana\".jpg", "Just some student on the web", "CC BY-SA 4.0"],
    look: [
      "Hastes verdes e lisas com gominhos, retas ou enroladas em espiral.",
      "Tufinho de folhas compridas e finas no alto de cada haste.",
    ],
    care: {
      water: "Na água: raiz sempre coberta e água trocada toda semana. Na terra: úmida, sem encharcar.",
      light: "Claridade sem sol direto. Sol forte queima e amarela.",
      prune: "Corta os brotos laterais compridos. A haste cortada não cresce mais pra cima.",
      feed: "Na água: uma gotinha de adubo líquido a cada 2 meses. Mais que isso amarela.",
      pot: "Vaso de vidro com pedrinhas ou vaso com terra e furo.",
    },
    bonus: "É primo do pau-d'água, não é bambu. O Garden conta a rega como vaso de terra: se mora na água, usa o 🤚 pra ver o nível.",
    pets: ["bad", "Tóxico pra gato e cachorro: vômito e baba."],
    summer: "Na água, troca 2 vezes por semana no calorão: esquenta e dá limo.",
    winter: "Longe da janela fria. Ele odeia friagem.",
    problems: [
      { sym: "yellow", title: "Haste ou folha amarelando", cause: "Cloro da água, sol direto ou adubo demais.", fix: "Água filtrada, tira do sol e corta o adubo." },
      { sym: "mushy", title: "Haste mole e com cheiro", cause: "Água parada apodrecendo a base.", fix: "Lava a raiz, corta a parte podre e troca a água." },
      { sym: "tips", title: "Ponta marrom", cause: "Cloro ou flúor da água, ou ar seco.", fix: "Água descansada de um dia pro outro." },
    ],
  },
  benjamina: {
    sci: "Ficus benjamina",
    aka: "figueira-benjamina, ficus variegado, beijamina",
    photo: ["0/05/Ficus_benjamina_variegata_in_pot_D130210.jpg/500px-Ficus_benjamina_variegata_in_pot_D130210.jpg", "Ficus benjamina variegata in pot D130210.jpg", "Tangopaso", "Domínio público"],
    look: [
      "Arvorezinha de galhos finos e caídos, cheia de folhinhas pontudas.",
      "A variegada tem folha verde com borda branca ou creme.",
    ],
    care: {
      water: "Quando os 2 cm de cima secarem. Nunca deixa água no pratinho.",
      light: "Muita claridade, perto da janela. A variegada precisa de mais luz que a verde.",
      prune: "Aceita poda pra dar forma. Sai um leite branco: luva e pano.",
      feed: "Adubo de folhagem uma vez por mês na primavera e no verão.",
      pot: "Vaso com furo. Troca de vaso só a cada 2 ou 3 anos.",
    },
    bonus: "Muda de lugar, larga folha. Depois se acostuma e volta a encher.",
    pets: ["bad", "Tóxico pra gato e cachorro: o leite irrita boca e pele."],
    summer: "Rega mais e borrifa as folhas nos dias secos.",
    winter: "Longe de vento frio e do ar-condicionado. Rega menos.",
    problems: [
      { sym: "drop", title: "Derrubando folha", cause: "Mudou de lugar, friagem, vento ou pouca luz.", fix: "Deixa num canto claro e fixo. Ela se acostuma em semanas." },
      { sym: "yellow", title: "Folha amarela caindo", cause: "Água demais ou pratinho cheio.", fix: "Espaça a rega e esvazia o pratinho." },
      { sym: "leggy", title: "Galho comprido, ralo e perdendo o branco", cause: "Pouca luz: a variegada estica e volta pro verde.", fix: "Leva pra mais perto da janela e poda as pontas compridas." },
    ],
  },
};

// O que dá pra ver na planta. Os suspeitos (causes) valem pra qualquer planta;
// o problema clássico da espécie (GARDEN_BOOK[kind].problems) vem antes.
// clue(ctx): pista tirada do próprio vaso (texto) ou "" se não tem.
const GARDEN_SYMPTOMS = {
  yellow: {
    emoji: "🟡", label: "Folha amarela",
    causes: [
      { id: "wet", emoji: "💦", title: "Água demais", why: "Raiz encharcada não respira e a folha amarela.", fix: ["Deixa a terra secar mais entre as regas.", "Esvazia o pratinho depois de regar.", "Confere se o furo do vaso não tá entupido."] },
      { id: "old", emoji: "🍂", title: "Folha velha", why: "Se é só a de baixo, uma por vez, é a planta se renovando.", fix: ["Tira a folha quando ela soltar fácil.", "Nada mais: é normal."] },
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "Sem luz a planta corta as folhas que não consegue manter.", fix: ["Leva pra mais perto da janela."] },
      { id: "hungry", emoji: "🧪", title: "Fome (falta adubo)", why: "Folha amarelando por igual, inclusive as novas, pode ser falta de nutriente.", fix: ["Adubo fraquinho uma vez por mês na primavera e no verão.", "Terra com mais de 2 anos? Troca."] },
    ],
  },
  spots: {
    emoji: "🟤", label: "Pontos ou manchas",
    causes: [
      { id: "fungus", emoji: "🍄", title: "Fungo ou bactéria", why: "Mancha escura com borda amarela aparece com folha molhada e pouco vento.", fix: ["Corta as folhas doentes.", "Rega só na terra, nunca nas folhas.", "Deixa o ar circular."] },
      { id: "burn", emoji: "☀️", title: "Queimadura de sol", why: "Mancha seca, clara ou marrom, do lado que pega sol.", fix: ["Tira do sol da tarde.", "A mancha não some, mas as folhas novas vêm lisas."] },
      { id: "pests", emoji: "🔍", title: "Bichinho sugando", why: "Pontinhos amarelos miúdos costumam ser ácaro ou tripes.", fix: ["Olha embaixo da folha com a lanterna do celular.", "Chuveirinho nas folhas e água com sabão neutro."] },
      { id: "wet", emoji: "💦", title: "Água demais", why: "Mancha marrom mole no meio da folha pode ser raiz sofrendo.", fix: ["Deixa a terra secar mais entre as regas."] },
    ],
  },
  tips: {
    emoji: "🔥", label: "Ponta seca ou queimada",
    causes: [
      { id: "dryair", emoji: "🏜️", title: "Ar seco", why: "Ar-condicionado e calor seco puxam a água da ponta da folha.", fix: ["Borrifa em volta da planta.", "Pratinho com pedras e água embaixo do vaso.", "Longe do ar-condicionado."] },
      { id: "thirst", emoji: "🥵", title: "Sede ou rega irregular", why: "Secou demais entre uma rega e outra.", fix: ["Rega com mais constância.", "Usa o 💧 Reguei pra o Garden pegar o ritmo."] },
      { id: "salt", emoji: "🧂", title: "Cloro ou adubo demais", why: "Sal acumulado na terra queima as pontas.", fix: ["Água filtrada ou descansada de um dia pro outro.", "Uma vez por mês, lava a terra deixando escorrer bastante água."] },
    ],
  },
  wilt: {
    emoji: "🥀", label: "Murcha ou caída",
    causes: [
      { id: "thirst", emoji: "🥵", title: "Sede", why: "Terra seca e folha mole = falta de água.", fix: ["Rega bem até escorrer pelo furo.", "Em poucas horas ela levanta."] },
      { id: "rot", emoji: "🫠", title: "Raiz podre", why: "Murcha com a terra MOLHADA é pior: a raiz parou de beber.", fix: ["Tira do vaso e olha a raiz.", "Marrom e mole sai cortada.", "Replanta em terra seca."] },
      { id: "heat", emoji: "🔥", title: "Calorão", why: "No pico do calor, muita planta murcha e volta à noite.", fix: ["Se voltou no fim do dia, tá tudo certo.", "Sombra leve nas tardes mais quentes."] },
    ],
  },
  mushy: {
    emoji: "🫠", label: "Mole, escura ou podre",
    causes: [
      { id: "rot", emoji: "🫠", title: "Podridão por água demais", why: "Água parada na terra apodrece raiz e caule.", fix: ["Para de regar.", "Corta tudo que tá mole.", "Deixa secar e replanta em terra seca, em vaso com furo."] },
      { id: "cold", emoji: "🥶", title: "Frio com terra molhada", why: "No frio a planta quase não bebe e a água fica parada.", fix: ["No inverno, rega bem menos."] },
    ],
  },
  wrinkled: {
    emoji: "🫗", label: "Murcha e enrugada (folha grossa)",
    causes: [
      { id: "thirst", emoji: "🥵", title: "Sede", why: "Folha grossa guarda água. Enrugou = gastou a reserva.", fix: ["Rega bem.", "Em 1 ou 2 dias ela engorda de novo."] },
      { id: "rot", emoji: "🫠", title: "Raiz podre", why: "Enrugada com a terra molhada: a raiz não consegue beber.", fix: ["Tira do vaso e olha a raiz.", "Corta a parte podre e replanta em terra seca."] },
    ],
  },
  leggy: {
    emoji: "🦒", label: "Esticada ou pernuda",
    causes: [
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "A planta estica procurando luz e fica com espaço entre as folhas.", fix: ["Leva pra perto da janela.", "Pra sol direto, acostuma aos poucos.", "A parte esticada não volta: poda ou faz muda."] },
    ],
  },
  red: {
    emoji: "🔴", label: "Avermelhada ou roxa",
    causes: [
      { id: "sunstress", emoji: "😎", title: "Estresse de sol", why: "A folha fabrica pigmento vermelho pra se proteger do sol forte.", fix: ["Folha firme? É só bronzeado.", "Quer verde de novo? Tira do sol da tarde."] },
      { id: "cold", emoji: "🥶", title: "Frio", why: "Noite fria deixa folha roxa ou avermelhada.", fix: ["Longe da janela gelada à noite."] },
      { id: "thirst", emoji: "🥵", title: "Sede", why: "Sede junto com sol forte também avermelha.", fix: ["Rega regular."] },
    ],
  },
  flower: {
    emoji: "🌼", label: "Deu flor",
    causes: [
      { id: "bolting", emoji: "✂️", title: "Tempero virando semente", why: "Manjericão, hortelã e outros temperos param de fazer folha depois que florescem.", fix: ["Corta o pendão logo abaixo da flor.", "Ela ramifica e volta a encher de folha."] },
      { id: "party", emoji: "🎉", title: "Planta feliz", why: "Em planta ornamental, flor é sinal de que tá tudo certo.", fix: ["Aproveita.", "Flor velha sai cortada na base."] },
    ],
  },
  noflower: {
    emoji: "🥲", label: "Não dá flor",
    causes: [
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "Flor gasta muita energia: sem luz não sai.", fix: ["Lugar mais claro."] },
      { id: "hungry", emoji: "🧪", title: "Falta adubo de flor", why: "Adubo com mais fósforo ajuda a florir.", fix: ["Adubo de flor uma vez por mês na primavera."] },
      { id: "season", emoji: "🗓️", title: "Não é a época", why: "Muita planta só floresce numa estação.", fix: ["Paciência: olha a ficha dela."] },
    ],
  },
  budsdrop: {
    emoji: "🫥", label: "Botão ou flor caindo",
    causes: [
      { id: "moved", emoji: "🔄", title: "Mudou de lugar", why: "Mudança de luz e temperatura faz a planta largar os botões.", fix: ["Escolhe um lugar e deixa ela quieta."] },
      { id: "heat", emoji: "🔥", title: "Calorão ou sede", why: "No estresse, a planta larga o que gasta mais: a flor.", fix: ["Rega regular nos dias quentes."] },
    ],
  },
  drop: {
    emoji: "🍂", label: "Folha caindo ou tombando",
    causes: [
      { id: "moved", emoji: "🔄", title: "Mudança ou vento frio", why: "Troca de lugar e corrente de ar assustam a planta.", fix: ["Lugar fixo, sem vento encanado."] },
      { id: "wet", emoji: "💦", title: "Água demais", why: "Raiz sofrendo larga folha.", fix: ["Deixa secar mais entre as regas."] },
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "Sem luz, a folha fica fraca e tomba.", fix: ["Lugar mais claro."] },
    ],
  },
  curl: {
    emoji: "🌀", label: "Folha enrolando",
    causes: [
      { id: "thirst", emoji: "🥵", title: "Sede", why: "A folha enrola pra perder menos água.", fix: ["Rega e confere a terra mais vezes."] },
      { id: "dryair", emoji: "🏜️", title: "Ar seco ou sol forte", why: "Calor seco faz a folha se fechar.", fix: ["Borrifa em volta e tira do sol da tarde."] },
      { id: "pests", emoji: "🔍", title: "Pulgão ou ácaro", why: "Bichinho sugando a folha nova deixa ela torta.", fix: ["Olha embaixo das folhas.", "Água com sabão neutro."] },
    ],
  },
  bugs: {
    emoji: "🐛", label: "Bichinho",
    causes: [
      { id: "mealy", emoji: "☁️", title: "Cochonilha", why: "Algodãozinho branco ou casquinha marrom grudada no caule.", fix: ["Cotonete com álcool 70%.", "Isola a planta das outras."] },
      { id: "aphid", emoji: "🟢", title: "Pulgão", why: "Bichinhos verdes ou pretos na ponta dos brotos.", fix: ["Jato de água.", "Água com sabão neutro."] },
      { id: "gnat", emoji: "🦟", title: "Mosquinha da terra", why: "Mosquinhas voando em volta do vaso: terra úmida demais.", fix: ["Deixa a superfície secar.", "Armadilha amarela de cola ajuda."] },
      { id: "mite", emoji: "🕸️", title: "Ácaro", why: "Teia fininha e pontinhos embaixo da folha, em ar seco.", fix: ["Chuveirinho nas folhas.", "Ar mais úmido."] },
    ],
  },
  mold: {
    emoji: "⚪", label: "Mofo ou pó branco",
    causes: [
      { id: "wet", emoji: "💦", title: "Terra úmida demais", why: "Mofo branco na superfície da terra vem de umidade parada.", fix: ["Raspa a camada de cima.", "Rega menos e deixa o ar circular."] },
      { id: "oidio", emoji: "🍄", title: "Oídio nas folhas", why: "Pó branco nas folhas é fungo de pouca ventilação.", fix: ["Lugar arejado.", "Corta as folhas tomadas."] },
    ],
  },
  nohole: {
    emoji: "🕳️", label: "Folha nova sem recorte",
    causes: [
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "Recorte e furo só vêm com luz boa.", fix: ["Mais luz, sem sol direto."] },
      { id: "young", emoji: "🍼", title: "Planta jovem", why: "Folha de planta nova nasce inteira.", fix: ["Paciência: vem com a idade."] },
    ],
  },
  slow: {
    emoji: "🐌", label: "Não cresce",
    causes: [
      { id: "season", emoji: "🗓️", title: "Inverno", why: "No frio quase toda planta desacelera.", fix: ["Normal. Ela volta na primavera."] },
      { id: "dark", emoji: "🌥️", title: "Pouca luz", why: "Sem luz não tem energia pra crescer.", fix: ["Lugar mais claro."] },
      { id: "tight", emoji: "🪴", title: "Vaso apertado", why: "Raiz enovelada saindo pelo furo trava o crescimento.", fix: ["Vaso um número maior na primavera."] },
    ],
  },
};
// Ordem dos chips no Raio-X
const GARDEN_SYMPTOM_ORDER = ["yellow", "spots", "tips", "wilt", "mushy", "wrinkled", "leggy", "red", "flower", "noflower", "budsdrop", "drop", "curl", "bugs", "mold", "nohole", "slow"];

// Estações em SP (hemisfério sul). month = 0..11
const GARDEN_SEASONS = {
  summer: { emoji: "☀️", name: "Verão", tips: ["Calor e chuva forte no fim da tarde.", "Rega de manhã cedo: menos água evapora.", "Vaso ao ar livre: o Garden segura a rega quando vem chuva."] },
  autumn: { emoji: "🍂", name: "Outono", tips: ["As plantas desaceleram.", "Diminui o adubo.", "Boa época pra dividir touceira de espada e zamioculca."] },
  winter: { emoji: "🥶", name: "Inverno", tips: ["Quase toda planta bebe menos.", "Terra molhada + frio = podridão.", "Sem adubo até a primavera."] },
  spring: { emoji: "🌸", name: "Primavera", tips: ["Volta o crescimento.", "Melhor época pra trocar de vaso e podar.", "Recomeça o adubo uma vez por mês."] },
};

function gardenSeason(month = new Date().getMonth()) {
  if (month === 11 || month <= 1) return "summer";
  if (month <= 4) return "autumn";
  if (month <= 7) return "winter";
  return "spring";
}

function gardenBookOf(kind) {
  return GARDEN_BOOK[kind] || null;
}

function gardenPhotoUrl(photo) {
  return photo && photo[0] ? GARDEN_PHOTO_BASE + photo[0] : "";
}

function gardenPhotoPage(photo) {
  return photo && photo[1] ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo[1].replace(/ /g, "_"))}` : "";
}

// Todas as fotos da enciclopédia (pra guardar pro offline)
function gardenAllPhotoUrls() {
  const urls = [];
  Object.values(GARDEN_BOOK).forEach((b) => {
    if (b.photo) urls.push(gardenPhotoUrl(b.photo));
    (b.problems || []).forEach((p) => { if (p.photo) urls.push(gardenPhotoUrl(p.photo)); });
  });
  return urls;
}

/* ---------------- 🩻 Raio-X 5000 ---------------- */

// ctx: { kind, plant?, status? (gardenPlantStatus), feed? (gardenFeedStatus), month }
// Pistas do próprio vaso pra cada suspeito. Texto curto, com o número que o Garden sabe.
function gardenXrayClue(id, ctx) {
  const p = ctx.plant;
  const st = ctx.status;
  const known = st && !st.guess;
  const fill = known ? Math.round(st.fill) : null;
  const kind = GARDEN_KINDS[ctx.kind] || GARDEN_KINDS.outro;
  const sunLover = /sol direto/i.test(kind.light);
  const cold = gardenSeason(ctx.month) === "winter";
  const hot = gardenSeason(ctx.month) === "summer" || (st && st.hot);
  const clues = [];
  if (id === "wet" || id === "rot" || id === "gnat") {
    if (p && p.hole === false) clues.push(p.drain ? "o vaso não tem furo (a drenagem ajuda, mas não faz milagre)" : "o vaso não tem furo");
    if (fill !== null && fill >= 60) clues.push(`a barrinha tá em ${fill}%`);
    if (p && p.material === "self" && gardenProfile(p).dryTo <= 10) clues.push("autoirrigável pra planta que gosta de secar");
    if (cold && id !== "gnat") clues.push("no frio ela bebe menos");
    if (p && gardenRoom(p) && gardenRoom(p).humid === "humid") clues.push(`${gardenRoom(p).label.toLowerCase()} é úmido`);
  }
  if (id === "thirst") {
    if (fill !== null && fill <= 20) clues.push(`a barrinha tá em ${fill}%`);
    if (st && st.late) clues.push(`tá ${st.late} dia${st.late > 1 ? "s" : ""} atrasada na rega`);
    if (p && p.pot === "S") clues.push("vaso pequeno seca rápido");
    if (p && p.material === "clay") clues.push("barro puxa água");
  }
  if (id === "dark") {
    if (p && p.light === "shade") clues.push(sunLover ? "ela gosta de sol e tá na sombra" : "ela tá na sombra");
    else if (p && p.light === "half" && sunLover) clues.push("ela gosta de sol direto e tá na meia-luz");
  }
  if (id === "burn" || id === "sunstress") {
    if (p && p.light === "sun" && !sunLover) clues.push("ela prefere sem sol direto e tá no sol");
    else if (p && p.light === "sun") clues.push("tá no sol direto");
  }
  if (id === "dryair" || id === "heat") {
    if (st && st.hot) clues.push("calorão na previsão");
    else if (hot) clues.push("é verão");
    if (p && p.spot === "porch" && id === "heat") clues.push("varanda pega o calor todo");
  }
  if (id === "hungry" && ctx.feed) {
    if (ctx.feed.state === "never") clues.push("nunca adubou ela aqui no Garden");
    else if (ctx.feed.state === "hungry") clues.push(`último adubo faz ${ctx.feed.days} dias`);
  }
  if (id === "cold" && cold) clues.push("é inverno");
  if (id === "season" && cold) clues.push("é inverno");
  if (id === "bolting" && /manjericao|hortela/.test(ctx.kind)) clues.push(`${kind.name.toLowerCase()} é tempero`);
  return clues;
}

// Qual suspeito genérico o problema clássico da espécie é (pra herdar as pistas do
// vaso e não repetir o mesmo suspeito duas vezes no laudo). "" = nenhum.
function gardenProblemCause(pr) {
  const t = `${pr.title} ${pr.cause}`.toLowerCase();
  if (pr.sym === "flower") return "bolting";
  if (/água demais|água parada|podrid|encharc/.test(t)) return ["mushy", "wilt", "wrinkled"].includes(pr.sym) ? "rot" : "wet";
  if (/estresse de sol|protetor solar/.test(t)) return "sunstress";
  if (/^sede|sede\b/.test(t)) return "thirst";
  if (/pouca luz|pouco sol/.test(t)) return "dark";
  if (/sol direto|queimadura/.test(t)) return "burn";
  if (/ar seco/.test(t)) return "dryair";
  if (/mudou de lugar|mudança/.test(t)) return "moved";
  return "";
}

// Laudo: lista de suspeitos em ordem. Clássico da espécie primeiro, depois quem tem pista no vaso.
// Retorna [{ emoji, title, why, fix: [..], clues: [..], classic: bool, photo? }]
function gardenXray(ctx, symptoms) {
  const book = gardenBookOf(ctx.kind);
  const out = [];
  const seen = new Set();
  symptoms.forEach((sym) => {
    const info = GARDEN_SYMPTOMS[sym];
    if (!info) return;
    (book ? book.problems : []).filter((pr) => pr.sym === sym).forEach((pr) => {
      const as = gardenProblemCause(pr);
      if (as) seen.add(as);
      const clues = as ? gardenXrayClue(as, ctx) : [];
      out.push({ key: `classic-${sym}-${pr.title}`, emoji: info.emoji, title: pr.title, why: pr.cause, fix: [pr.fix], clues, classic: true, photo: pr.photo || null, score: 100 + clues.length * 25 });
    });
    info.causes.forEach((c, i) => {
      if (seen.has(c.id)) return;
      seen.add(c.id);
      const clues = gardenXrayClue(c.id, ctx);
      // flor só é "tempero virando semente" em tempero; senão é festa
      let score = 40 - i * 5 + clues.length * 25;
      if (c.id === "bolting" && !/manjericao|hortela|alecrim/.test(ctx.kind)) score -= 60;
      if (c.id === "party" && /manjericao|hortela/.test(ctx.kind)) score -= 60;
      if ((c.id === "cold" || c.id === "season") && gardenSeason(ctx.month) === "summer") score -= 30;
      out.push({ key: `${sym}-${c.id}`, emoji: c.emoji, title: c.title, why: c.why, fix: c.fix, clues, classic: false, photo: null, score });
    });
  });
  return out.filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
}

/* ---------------- 🧭 Guia de planta (desde v2.48) ---------------- */

// Quanto cada planta curte cada canto: 2 = ama, 1 = aguenta, 0 = não rola.
// light: dark = sombra o dia todo · bright = claro sem sol direto · sun = sol direto
// humid: humid = úmido (banheiro) · normal · dry = seco (ar-condicionado)
// care: 1 = perdoa esquecimento · 2 = normal · 3 = gosta de atenção
// Kind nova sem linha aqui não entra no guia (nada quebra).
const GARDEN_FIT = {
  jiboia: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  espada: { light: { dark: 1, bright: 2, sun: 2 }, humid: { humid: 1, normal: 2, dry: 2 }, care: 1 },
  zamioculca: { light: { dark: 2, bright: 2, sun: 0 }, humid: { humid: 1, normal: 2, dry: 2 }, care: 1 },
  costela: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  samambaia: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 3 },
  suculenta: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 1 },
  cacto: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 1 },
  liriodapaz: { light: { dark: 2, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  orquidea: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 3 },
  manjericao: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 3 },
  hortela: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  alecrim: { light: { dark: 0, bright: 0, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 2 },
  babosa: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 1 },
  anturio: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 2 },
  calathea: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 3 },
  pimenta: { light: { dark: 0, bright: 0, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 2 },
  ficus: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 3 },
  peperomia: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 1, normal: 2, dry: 2 }, care: 1 },
  rafia: { light: { dark: 2, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  aglaonema: { light: { dark: 2, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  bromelia: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  // desde v2.51
  clorofito: { light: { dark: 1, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  filodendro: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  singonio: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  begonia: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 2 },
  dracena: { light: { dark: 2, bright: 2, sun: 0 }, humid: { humid: 1, normal: 2, dry: 2 }, care: 1 },
  pacova: { light: { dark: 1, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  hoya: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  lavanda: { light: { dark: 0, bright: 0, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 2 },
  salsinha: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 2 },
  cebolinha: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 1 },
  tomate: { light: { dark: 0, bright: 0, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 3 },
  morango: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 3 },
  // desde v2.52
  comigo: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  areca: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  violeta: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 2 },
  kalanchoe: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 1 },
  jade: { light: { dark: 0, bright: 1, sun: 2 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 1 },
  croton: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  asplenio: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 2 },
  chifre: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 2 },
  avenca: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 1, dry: 0 }, care: 3 },
  ripsalis: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  elastica: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 1 },
  dinheiro: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  pilea: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 1 },
  colar: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 0, normal: 2, dry: 2 }, care: 2 },
  lambari: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  // desde v2.53
  batom: { light: { dark: 0, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 2 },
  columeia: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  bambu: { light: { dark: 1, bright: 2, sun: 0 }, humid: { humid: 2, normal: 2, dry: 1 }, care: 1 },
  benjamina: { light: { dark: 0, bright: 2, sun: 1 }, humid: { humid: 1, normal: 2, dry: 1 }, care: 2 },
};

// As perguntas do guia (keys não são gravadas, só tela)
const GARDEN_GUIDE_ROOMS = [
  { key: "sala", to: "pra tua sala", emoji: "🛋️", label: "Sala", humid: "normal" },
  { key: "quarto", to: "pro teu quarto", emoji: "🛏️", label: "Quarto", humid: "normal" },
  { key: "banheiro", to: "pro teu banheiro", emoji: "🛁", label: "Banheiro", humid: "humid" },
  { key: "cozinha", to: "pra tua cozinha", emoji: "🍳", label: "Cozinha", humid: "normal" },
  { key: "escritorio", to: "pro teu escritório", emoji: "💻", label: "Escritório", humid: "dry" },
  { key: "varanda", to: "pra tua varanda", emoji: "🪟", label: "Varanda", humid: "normal" },
];
const GARDEN_GUIDE_LIGHT = [
  { key: "dark", emoji: "🌥️", label: "Sombra o dia todo", hint: "Claro, mas o sol nunca bate" },
  { key: "bright", emoji: "🌤️", label: "Bem claro", hint: "Sol bate pouco ou só de manhã" },
  { key: "sun", emoji: "☀️", label: "Sol direto", hint: "Umas 4 horas ou mais" },
];
const GARDEN_GUIDE_HUMID = [
  { key: "humid", emoji: "💦", label: "Úmido", hint: "Banheiro, chuveiro, vapor" },
  { key: "normal", emoji: "🌬️", label: "Normal", hint: "Janela, ar circulando" },
  { key: "dry", emoji: "🏜️", label: "Seco", hint: "Ar-condicionado, aquecedor" },
];
const GARDEN_GUIDE_CARE = [
  { key: 1, emoji: "🫠", label: "Esqueço de regar" },
  { key: 2, emoji: "🙂", label: "Rego direitinho" },
  { key: 3, emoji: "🧑‍🌾", label: "Adoro cuidar" },
];

// Recomenda plantas pro canto. a = { light, humid, care, petSafe }
// Retorna { top: [{ kind, score, fit: "perfect"|"good", why: [..] }], nope: [{ kind, why }] }
function gardenGuide(a) {
  const top = [];
  const nope = [];
  Object.keys(GARDEN_FIT).forEach((kind) => {
    const fit = GARDEN_FIT[kind];
    const book = GARDEN_BOOK[kind];
    if (!GARDEN_KINDS[kind] || !book) return;
    const l = fit.light[a.light];
    const h = fit.humid[a.humid];
    const pets = book.pets ? book.pets[0] : "meh";
    if (!l || !h) {
      const why = !l
        ? (a.light === "sun" ? "Sol direto queima ela." : a.light === "dark" ? "Precisa de mais luz que isso." : "Quer sol direto de verdade.")
        : (a.humid === "humid" ? "Umidade demais apodrece." : "Ar seco demais pra ela.");
      nope.push({ kind, why });
      return;
    }
    if (a.petSafe && pets === "bad") return;
    let score = l * 3 + h * 2;
    if (a.care === 1) score += fit.care === 1 ? 3 : fit.care === 3 ? -4 : 0;
    if (a.care === 3 && fit.care === 3) score += 1;
    if (pets === "bad") score -= 1;
    const why = [];
    why.push(l === 2
      ? { dark: "🌥️ Ama sombra.", bright: "🌤️ Ama claridade sem sol direto.", sun: "☀️ Ama sol direto." }[a.light]
      : { dark: "🌥️ Aguenta a sombra.", bright: "🌤️ Aguenta bem.", sun: "☀️ Aguenta o sol." }[a.light]);
    why.push(h === 2
      ? { humid: "💦 Adora umidade.", normal: "🌬️ Curte o ar normal da casa.", dry: "🏜️ Nem liga pro ar seco." }[a.humid]
      : { humid: "💦 Aguenta a umidade.", normal: "🌬️ Vai bem.", dry: "🏜️ Aguenta o ar seco, com borrifo." }[a.humid]);
    if (fit.care === 1) why.push("🫠 Perdoa esquecimento.");
    if (fit.care === 3) why.push(a.care === 1 ? "⚠️ Pede atenção: não é pra quem esquece." : "🧑‍🌾 Pede atenção, mas retribui.");
    top.push({ kind, score, fit: l === 2 && h === 2 ? "perfect" : "good", why, pets });
  });
  top.sort((x, y) => y.score - x.score || GARDEN_KINDS[x.kind].name.localeCompare(GARDEN_KINDS[y.kind].name));
  return { top, nope };
}

// 🙅 Lugar errado (desde v2.48): a planta cadastrada tá num canto que ela não curte?
// Usa a mesma tabela do Guia. Retorna null (tá ok / sem tabela) ou { text, better }.
const GARDEN_LIGHT_TO_FIT = { shade: "dark", half: "bright", sun: "sun" };

function gardenPlantFitWarn(plant) {
  const fit = plant && GARDEN_FIT[plant.kind];
  if (!fit) return null;
  const light = GARDEN_LIGHT_TO_FIT[plant.light] || "bright";
  const room = gardenRoom(plant);
  const humid = room ? room.humid : "normal";
  const k = GARDEN_KINDS[plant.kind] || GARDEN_KINDS.outro;
  let text = "";
  if (fit.humid[humid] === 0) text = `${k.name} ${room ? `no ${room.label.toLowerCase()}` : "nesse lugar"}? Umidade demais apodrece ela.`;
  else if (fit.light[light] === 0) {
    text = light === "sun" ? `${k.name} no sol direto? Queima a folha.` : light === "dark" ? `${k.name} na sombra? Ela precisa de mais luz.` : `${k.name} quer sol direto de verdade.`;
  }
  if (!text) return null;
  const lights = Object.keys(fit.light).filter((x) => fit.light[x] === 2);
  const names = { dark: "🌥️ sombra", bright: "🌤️ claridade sem sol direto", sun: "☀️ sol direto" };
  const better = `Ela fica feliz com ${lights.map((x) => names[x]).join(" ou ")}${fit.humid.humid === 0 ? ", longe de banheiro" : ""}.`;
  return { text, better };
}
