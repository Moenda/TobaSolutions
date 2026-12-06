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
    aka: "Monstera, costela-de-adão",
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
    aka: "Espatifilo, lírio-da-paz",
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
    aka: "Antúrio",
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
    aka: "Calateia, planta-rezadeira",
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
    aka: "Figueira-lira",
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
    aka: "café-de-salão",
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
    aka: "bromélia",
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

// ctx: { kind, plant?, status? (gardenPlantStatus), month }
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
    if (p && p.hole === false) clues.push("o vaso não tem furo");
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

/* ---------------- 🌳 Modo Floresta (desde v2.50) ---------------- */

// Onde a planta fica bonita: hang = 🪝 pendurada, floor = 🪴 no chão, shelf = 🪟 janela/prateleira/mesa
const GARDEN_FORM = {
  jiboia: ["hang", "shelf"],
  espada: ["floor", "shelf"],
  zamioculca: ["floor", "shelf"],
  costela: ["floor"],
  samambaia: ["hang"],
  suculenta: ["shelf"],
  cacto: ["shelf"],
  liriodapaz: ["floor", "shelf"],
  orquidea: ["shelf"],
  manjericao: ["shelf"],
  hortela: ["shelf", "hang"],
  alecrim: ["shelf"],
  babosa: ["shelf"],
  anturio: ["shelf"],
  calathea: ["shelf", "floor"],
  pimenta: ["shelf"],
  ficus: ["floor"],
  peperomia: ["shelf"],
  rafia: ["floor"],
  aglaonema: ["floor", "shelf"],
  bromelia: ["shelf", "hang"],
};
const GARDEN_SLOTS = [
  { key: "hang", emoji: "🪝", label: "Pendurar", hint: "Gancho no teto, suporte de parede ou prateleira alta" },
  { key: "floor", emoji: "🪴", label: "No chão", hint: "Vaso grande num canto" },
  { key: "shelf", emoji: "🪟", label: "Janela ou prateleira", hint: "Peitoril, estante ou mesa" },
];
// Cômodos do apê no Modo Floresta (varanda = spot "porch")
const GARDEN_FOREST_ROOMS = ["sala", "quarto", "banheiro", "cozinha", "escritorio", "varanda"];
// Floresta-ômetro: plantas vivas no jardim
const GARDEN_FOREST_LEVELS = [
  { min: 0, emoji: "🏜️", name: "Deserto" },
  { min: 1, emoji: "🌱", name: "Primeiro broto" },
  { min: 4, emoji: "🌿", name: "Cantinho verde" },
  { min: 8, emoji: "🪴", name: "Jardim de apê" },
  { min: 15, emoji: "🌴", name: "Selva urbana" },
  { min: 25, emoji: "🌳", name: "Floresta Amazônica" },
];

function gardenForestRoomInfo(key) {
  if (key === "varanda") return { key, label: "Varanda", emoji: "🪟", humid: "normal" };
  const r = GARDEN_ROOMS[key];
  return r ? { key, label: r.label, emoji: r.emoji, humid: r.humid } : null;
}

// Plantas vivas de um cômodo (varanda = spot porch)
function gardenForestPlantsIn(plants, key) {
  return plants.filter((p) => (key === "varanda" ? p.spot === "porch" : p.spot === "in" && p.room === key));
}

// Recomendação por lugar do cômodo: a melhor planta de cada jeito (pendurar, chão, janela).
// pets: tóxica só entra no 🪝 (no alto, longe do gato). Prefere espécie que ainda não tem.
function gardenForestPicks(roomKey, light, pets, ownedKinds) {
  const info = gardenForestRoomInfo(roomKey);
  if (!info || !light) return [];
  const res = gardenGuide({ light, humid: info.humid, care: 2, petSafe: false });
  const used = new Set();
  return GARDEN_SLOTS.map((slot) => {
    const options = res.top
      .filter((r) => (GARDEN_FORM[r.kind] || []).includes(slot.key))
      .filter((r) => !(pets && r.pets === "bad" && slot.key !== "hang"))
      .map((r) => ({ ...r, rank: r.score - (ownedKinds[r.kind] ? 3 : 0) - (used.has(r.kind) ? 10 : 0) }))
      .sort((a, b) => b.rank - a.rank);
    const best = options[0] || null;
    if (best) used.add(best.kind);
    return { slot, pick: best, alt: options.slice(1, 3).map((o) => o.kind) };
  });
}

function gardenForestLevel(count) {
  let level = GARDEN_FOREST_LEVELS[0];
  let next = null;
  GARDEN_FOREST_LEVELS.forEach((l, i) => {
    if (count >= l.min) {
      level = l;
      next = GARDEN_FOREST_LEVELS[i + 1] || null;
    }
  });
  return { level, next };
}
