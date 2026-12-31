/* =====================================================================
 * Toba Turism · 🧺 Vários de uma vez no 📍 Toba Places (v3.35)
 * Cola um texto com um monte de lugares, confere, desmarca o que não presta
 * e só então grava. Uma lista por categoria (🍣 Omakase, ☕ Cafés...).
 * - Lê 3 jeitos (turismParseMany): o textin do modelo (TOBA LUGARES), o
 *   texto do 📤 Mandar e lista solta de qualquer chat (números, tópicos, tabela).
 * - Nada vai pro banco antes do "Pôr na lista" (tudo num turismCommit só).
 * - Lista 👥 junto nunca recebe nada sem a pessoa escolher ela.
 * Contas puras em cima (testes/places-varios.test.js), tela embaixo.
 * ===================================================================== */

/* ---------------------------------------------------------------------
 * Tipo do lugar pelo texto. A ordem importa: o mais específico primeiro.
 * Só as keys (TURISM_KINDS) são gravadas; as palavras podem mudar à vontade.
 * ------------------------------------------------------------------- */
const MANY_KIND_WORDS = [
  ["japonesa", /\b(omakase|sushi|sushis|japones|japonesa|japoneses|japa|izakaya|lamen|ramen|temakeria)\b/],
  ["coreana", /\b(corean[oa]s?|korean)\b/],
  ["chinesa", /\b(chines|chinesa|chineses)\b/],
  ["peruana", /\b(peruan[oa]s?|ceviche|cevicheria)\b/],
  ["pizza", /\b(pizzas?|pizzarias?)\b/],
  ["italiana", /\b(italian[oa]s?|cantinas?|trattoria|osteria|massas)\b/],
  ["arabe", /\b(arabes?|libanes|libanesa|esfihas?|esfiharia)\b/],
  ["mexicana", /\b(mexican[oa]s?|taqueria|tacos)\b/],
  ["indiana", /\b(indian[oa]s?)\b/],
  ["nordestina", /\b(nordestin[oa]s?)\b/],
  ["churrasco", /\b(churrasco|churrascarias?|parrilla|steakhouse|carnes)\b/],
  ["hamburguer", /\b(hamburguer|hamburgueres|hamburguerias?|burgers?|burguer)\b/],
  ["mar", /\b(frutos do mar|peixaria)\b/],
  ["vegana", /\b(vegan[oa]s?|vegetarian[oa]s?)\b/],
  ["rua", /\b(comida de rua|street food|food truck)\b/],
  ["padaria", /\b(padarias?|boulangerie)\b/],
  ["doceria", /\b(docerias?|confeitarias?|patisserie|doces|sobremesas?)\b/],
  ["sorvete", /\b(sorvetes?|sorveterias?|gelatos?|gelateria)\b/],
  ["cafe", /\b(cafes?|cafeterias?|coffee|torrefacao)\b/],
  ["drinks", /\b(drinks?|coquetelaria|speakeasy|vinhos?|wine)\b/],
  ["boteco", /\b(botecos?|bar|bares|choperia|cervejaria)\b/],
  ["brasileira", /\b(brasileir[oa]s?)\b/],
  ["exposicao", /\b(exposicao|exposicoes|galerias?)\b/],
  ["museu", /\b(museus?)\b/],
  ["mirante", /\b(mirantes?|rooftops?)\b/],
  ["parque", /\b(parques?|pracas?|jardim botanico)\b/],
  ["show", /\b(shows?|musica ao vivo)\b/],
  ["teatro", /\b(teatros?)\b/],
  ["cinema", /\b(cinemas?|cine)\b/],
  ["balada", /\b(baladas?|clubs?)\b/],
  ["feira", /\b(feiras?|feirinhas?)\b/],
  ["livraria", /\b(livrarias?|sebos?)\b/],
  ["games", /\b(games?|fliperamas?|arcades?)\b/],
  ["trilha", /\b(trilhas?|cachoeiras?)\b/],
  ["praia", /\b(praias?)\b/],
  ["hotel", /\b(hotel|hoteis|pousadas?|hospedagem)\b/],
  ["loja", /\b(lojas?|comprinhas)\b/],
];

function manyKind(text) {
  const t = turismNorm(text);
  if (!t) return null;
  const same = TURISM_KINDS.find((k) => turismNorm(k.label) === t.replace(/^[^a-z]+/, ""));
  if (same) return same.key;
  return MANY_KIND_WORDS.find(([, re]) => re.test(t))?.[0] || null;
}

// "date, aceita pet" → keys conhecidas (o que não existe é ignorado)
function manyTags(text) {
  const parts = String(text || "").split(/[,;/]/).map((t) => turismNorm(t).replace(/^[^a-z]+/, "")).filter(Boolean);
  return TURISM_TAGS.filter((t) => parts.includes(turismNorm(t.label)) || parts.includes(t.key)).map((t) => t.key);
}

// Tira a maquiagem do markdown e as marcas de fonte dos chats
function manyClean(text) {
  return String(text || "")
    .replace(/\\\|/g, "|")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, label, url) => (TURISM_MAPS_URL_RE.test(url) ? `${label} ${url}` : label))
    .replace(/【[^】]*】|\[\d+\]/g, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|\s)\*(\S[^*]*)\*(?=\s|$|[.,;:])/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

function manyHead(text) {
  const m = manyClean(text).replace(/^#+\s*/, "").replace(/:$/, "").match(/^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)?\s*(.*)$/u);
  const name = m[2].replace(/^\d+\s*[.)]\s*/, "").trim().slice(0, 40).trim();
  const kind = manyKind(name);
  return { emoji: m[1] || turismKind(kind)?.icon || "📍", name, kind, places: [] };
}

function manyPlace(name) {
  return { name: name.replace(/^["“”]+|["“”]+$/g, "").trim().slice(0, 80).trim(), region: "", address: "", url: "", note: "", buzz: "", tags: [], kind: null };
}

function manyAdd(place, field, text, max) {
  const add = manyClean(text);
  if (add) place[field] = `${place[field] ? `${place[field]} ` : ""}${add}`.slice(0, max);
}

// Link do Maps no meio do texto vai pro link do lugar; o resto do texto volta
function manyTakeUrl(place, text) {
  return text.replace(/https?:\/\/[^\s<>"')]+/gi, (url) => {
    if (!place.url && TURISM_MAPS_URL_RE.test(url)) place.url = url.slice(0, 500);
    return "";
  });
}

const MANY_FIELDS = [
  ["buzz", /^(ultimas |principais )?(resenhas?|reviews?|avaliacoes|o que (andam )?(falam|falando|dizem|estao falando))( recentes)?$/],
  ["address", /^(enderecos?|onde fica|local|localizacao)$/],
  ["region", /^(bairro|regiao)$/],
  ["kind", /^(tipo|categoria|culinaria|cozinha)$/],
  ["tags", /^(marcas|tags)$/],
  ["url", /^(link|links|maps|google maps|mapa|site)$/],
  ["note", /^(sobre|descricao|por que( ir)?|por que vale( a pena)?|destaques?|o que e|obs|dica)$/],
];

// "SOBRE | texto" ou "Sobre: texto" → { field, value }; senão null
function manyField(text) {
  const m = text.match(/^([^|:]{2,40}?)\s*[|:]\s*(.*)$/);
  if (!m) return null;
  const label = turismNorm(m[1]).replace(/^[^a-z]+/, "").replace(/[?]$/, "");
  const hit = MANY_FIELDS.find(([, re]) => re.test(label));
  return hit ? { field: hit[0], value: m[2] } : null;
}

function manySet(place, field, value) {
  const text = manyTakeUrl(place, value).trim();
  if (field === "buzz") manyAdd(place, "buzz", text, TURISM_BUZZ_MAX);
  else if (field === "note") manyAdd(place, "note", text, 300);
  else if (field === "address") manyAdd(place, "address", text, 160);
  else if (field === "region") place.region = text.slice(0, 40);
  else if (field === "kind") place.kind = manyKind(text);
  else if (field === "tags") place.tags = manyTags(text);
}

/* O textin do modelo. O chat às vezes come o "- " do começo ou quebra a linha:
 *   TOBA LUGARES | São Paulo
 *   LISTA | 🍣 | Japonês omakase
 *   - Nome | bairro | tipo | marcas | endereço
 *   SOBRE | texto
 *   RESENHAS | texto */
function manyParseTextin(text) {
  const out = { city: "", sections: [] };
  let sec = null;
  let place = null;
  let last = null; // campo que uma linha quebrada continua
  let started = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = manyClean(raw);
    if (!line || /^[-=]{3,}$/.test(line)) {
      last = null;
      continue;
    }
    const cells = line.split("|").map((c) => c.trim());
    const head = turismNorm(cells[0]).replace(/^[^a-z]+/, "");
    if (/^toba lugares/.test(head)) {
      out.city = (cells[1] || "").slice(0, 40);
      started = true;
      continue;
    }
    if (!started) continue; // papo antes do textin
    if (/^lista\b/.test(head) && (cells.length > 1 || /^lista\s*:/.test(head))) {
      sec = manyHead(cells.length > 1 ? cells.slice(1).filter(Boolean).join(" ") : line.replace(/^.*?:/, ""));
      out.sections.push(sec);
      place = last = null;
      continue;
    }
    const field = manyField(line.replace(/^[-•*]\s*/, ""));
    if (field && place) {
      manySet(place, field.field, field.value);
      last = field.field;
      continue;
    }
    const marked = /^[-•*]\s+/.test(line);
    if (marked || cells.length >= 3) {
      const [name, region = "", kind = "", tags = "", ...address] = cells;
      place = manyPlace(name.replace(/^[-•*]\s*/, ""));
      Object.assign(place, { region: region.slice(0, 40), kind: manyKind(kind), tags: manyTags(tags) });
      manySet(place, "address", address.filter(Boolean).join(", "));
      if (!sec) out.sections.push(sec = { emoji: "📍", name: "", kind: null, places: [] });
      if (place.name) sec.places.push(place);
      last = null;
    } else if (place && last) manySet(place, last, line);
  }
  return out;
}

const MANY_ITEM_RE = /^(\s*)(?:#+\s*)?(\d{1,3}[.)]|[-•*–]|📌|✅)\s+(.*)$/u;

// "Nome (Bairro) - Bairro: descrição" → lugar
function manyLoose(text) {
  const raw = text.trim();
  const bold = raw.match(/^\*\*(.+?)\*\*\s*(.*)$/);
  const probe = manyPlace("");
  const clean = manyTakeUrl(probe, manyClean(raw)).trim();
  let name = clean;
  let rest = "";
  if (bold) {
    name = manyClean(bold[1]);
    rest = manyTakeUrl(probe, manyClean(bold[2]));
  } else {
    const cut = clean.match(/\s+[-–—|]\s+|:\s+/);
    if (cut) {
      name = clean.slice(0, cut.index);
      rest = clean.slice(cut.index + cut[0].length);
    }
  }
  const place = { ...manyPlace(name.replace(/:$/, "")), url: probe.url };
  const paren = (bold ? rest : place.name).match(bold ? /^\s*\(([^()]{3,40})\)/ : /\s*\(([^()]{3,40})\)$/);
  if (paren && manyIsRegion(paren[1])) {
    place.region = paren[1].trim();
    if (bold) rest = rest.slice(paren[0].length);
    else place.name = place.name.slice(0, paren.index).trim();
  }
  rest = rest.replace(/^[\s\-–—:,|]+/, "");
  if (!place.region) {
    const [first] = rest.split(/\s+[-–—|]\s+|:\s+|\.\s+/);
    if (manyIsRegion(first)) {
      place.region = first.trim();
      rest = rest.slice(first.length).replace(/^[\s\-–—:,.|]+/, "");
    }
  }
  manyAdd(place, "note", rest, 300);
  return place;
}

// Bairro tem cara de nome próprio curto: "Pinheiros", "Vila Madalena"
function manyIsRegion(text) {
  const t = String(text || "").trim().replace(/\.$/, "");
  if (!t || t.length > 30 || /\d|[!?]/.test(t) || manyKind(t)) return false;
  const words = t.split(/\s+/);
  return words.length <= 4 && words.every((w) => /^\p{Lu}/u.test(w) || /^(da|de|do|das|dos|e)$/.test(w));
}

// Tabela em markdown: as colunas vêm do título
function manyParseTable(lines) {
  const at = lines.findIndex((l) => /^\s*\|?[\s:|-]*-{2,}[\s:|-]*\|[\s:|-]*$/.test(l));
  if (at < 1) return null;
  const cellsOf = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const roles = cellsOf(lines[at - 1]).map((c, i) => manyField(`${manyClean(c)}:`)?.field || (i === 0 || /^(nome|lugar|restaurante)/.test(turismNorm(manyClean(c))) ? "name" : "note"));
  const nameAt = roles.lastIndexOf("name"); // "# | Nome | ..." usa a do nome
  const places = [];
  for (const l of lines.slice(at + 1)) {
    if (!l.includes("|")) break;
    const cells = cellsOf(l);
    const place = manyPlace(manyClean(cells[nameAt] || ""));
    if (!place.name) continue;
    cells.forEach((c, i) => {
      if (roles[i] && roles[i] !== "name") manySet(place, roles[i], manyClean(c));
    });
    places.push(place);
  }
  return places.length ? { city: "", sections: [{ emoji: "📍", name: "", kind: null, places }] } : null;
}

// Lista solta de qualquer chat
function manyParseLoose(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim() && !/^\s*[-=*_]{3,}\s*$/.test(l));
  const table = manyParseTable(lines);
  if (table) return table;
  const rows = lines.map((l) => {
    const m = l.match(MANY_ITEM_RE);
    const isHash = /^\s*#/.test(l);
    return { raw: l, isHash, mark: m ? (/^\d/.test(m[2]) ? "num" : "dot") : "", indent: m ? m[1].length : 0, body: m ? m[3] : l };
  });
  const isLabel = (r) => Boolean(manyField(manyClean(r.body)));
  const nums = rows.filter((r) => r.mark === "num");
  const dots = rows.filter((r) => r.mark === "dot" && !isLabel(r));
  const numsAreHeads = nums.length > 0 && dots.length > nums.length && nums.every((r) => manyKind(manyClean(r.body)) && !/\s[-–—]\s|:\s/.test(manyClean(r.body)));
  const mark = nums.length > 1 && !numsAreHeads ? "num" : dots.length ? "dot" : "";
  const base = Math.min(...rows.filter((r) => r.mark === mark && !(mark === "dot" && isLabel(r))).map((r) => r.indent));
  const out = { city: "", sections: [] };
  let sec = null;
  let place = null;
  const open = (head) => out.sections.push(sec = head);
  for (const r of rows) {
    const clean = manyClean(r.body);
    const isItem = mark ? r.mark === mark && r.indent <= base + 1 && !isLabel(r) : !r.isHash && !/:$/.test(clean) && !isLabel(r) && !/^https?:/i.test(clean) && clean.length <= 90;
    if (isItem) {
      place = manyLoose(r.body);
      if (!sec) open({ emoji: "📍", name: "", kind: null, places: [] });
      if (place.name) sec.places.push(place);
      continue;
    }
    const field = manyField(clean);
    if (place && field) manySet(place, field.field, field.value);
    else if (r.isHash || (numsAreHeads && r.mark === "num") || (!r.mark && clean.length <= 60 && (/:$/.test(clean) || (/^\s*\*\*.+\*\*:?\s*$/.test(r.raw) && manyKind(clean))))) {
      place = null;
      open(manyHead(r.body));
    } else if (place && (r.mark || /^\s/.test(r.raw) || /^\s*https?:/i.test(r.raw))) manySet(place, "note", clean);
  }
  return out;
}

// Qualquer texto → { city, sections: [{ emoji, name, kind, places }] } (só seção com lugar)
function turismParseMany(text) {
  const raw = String(text || "");
  let out;
  if (/toba\s+lugares/i.test(raw)) out = manyParseTextin(raw);
  else if (/^\s*(📌|✅)/mu.test(raw) && /lista do Toba Places|^\s*🗺/mu.test(raw)) {
    const old = turismParseListText(raw);
    out = { city: old.city, sections: [{ emoji: old.emoji, name: old.name || "Lista recebida", kind: null, places: old.places }] };
  } else out = manyParseLoose(raw);
  out.sections = out.sections.filter((s) => s.places.length);
  out.sections.forEach((s) => s.places.forEach((p) => {
    const first = turismNorm(p.name).split(/\s+/)[0];
    p.kind = p.kind || manyKind(first) || s.kind || null;
    p.region = p.region || turismRegionFromAddress(p.address);
  }));
  return out;
}

// Texto compartilhado com o Toba é uma lista? (Um lugar só do Maps segue no caminho dele)
function turismLooksMany(text) {
  if (/toba\s+lugares/i.test(text) || /lista do Toba Places/.test(text)) return true;
  return (String(text).match(/^\s*(?:#+\s*)?(\d{1,3}[.)]|[-•*])\s+\S/gm) || []).length >= 3;
}

/* Pra onde vai cada seção. Lista 👥 junto nunca entra sozinha: quem tá nela veria
 * na hora. one = id da lista que recebe tudo (escolha da pessoa); sem ela, uma
 * lista por categoria (junta na de mesmo nome e cidade, se for só tua). */
function manyTargets(db, sections, city, one = "") {
  const chosen = one ? db.lists.find((l) => l.id === one) : null;
  return sections.map((s) => {
    if (chosen) return chosen;
    const name = s.name || "Quero conhecer";
    return db.lists.find((l) => !l.share && turismNorm(l.name) === turismNorm(name) && turismNorm(l.city) === turismNorm(city)) || { id: "", name, emoji: s.emoji, city };
  });
}

// Marca quem já existe (em qualquer lista) ou veio repetido no texto: entra desmarcado
function manyCheck(db, sections) {
  const lists = new Map(db.lists.map((l) => [l.id, l]));
  const have = new Map();
  db.places.forEach((p) => lists.has(p.listId) && !have.has(turismNorm(p.name)) && have.set(turismNorm(p.name), `${p.status === "been" ? "Já foi" : "Já tem"}: ${lists.get(p.listId).name}`));
  sections.forEach((s) => s.places.forEach((p) => {
    const key = turismNorm(p.name);
    p.twin = have.get(key) || "";
    p.on = !p.twin;
    if (!p.twin) have.set(key, "Repetido no texto");
  }));
  return sections;
}

// Monta o que vai pro banco: { lists: [novas], places: [novos] }. Não mexe no db.
function manyBuild(db, sections, city, one, now) {
  const out = { lists: [], places: [] };
  const targets = manyTargets(db, sections, city, one);
  sections.forEach((s, i) => {
    const picked = s.places.filter((p) => p.on);
    if (!picked.length) return;
    let list = targets[i];
    if (!list.id) {
      list = out.lists.find((l) => turismNorm(l.name) === turismNorm(list.name)) || { ...list, id: turismNewId("l"), createdAt: now - out.lists.length };
      if (!out.lists.includes(list)) out.lists.push(list);
    }
    picked.forEach((p) => {
      let id = turismNewId("p");
      while (out.places.some((x) => x.id === id)) id = turismNewId("p");
      out.places.push({
        id, listId: list.id, name: p.name, url: p.url, address: p.address, region: p.region, note: p.note, ...(p.buzz ? { buzz: p.buzz } : {}),
        tags: p.tags, kind: p.kind, status: "want", rating: null, value: null, again: null, review: "", visitedAt: null, // o "já fui" é de quem mandou
        lat: null, lng: null, ...turismCoordsFromUrl(p.url), geoMiss: false, addedAt: now - out.places.length, // mantém a ordem do texto
      });
    });
  });
  return out;
}

// O modelo que a pessoa manda pra IA que vai garimpar
function manyAskText({ wish = "", city = "", skip = [] } = {}) {
  return `Pesquisa na internet lugares pra eu conhecer${city ? ` em ${city}` : ""} e monta uma lista.

O que eu quero: ${wish || "[escreve aqui: japonês omakase, japonês chique, peruano, italiano, café...]"}

Como a gente vai fazer:
1. Primeiro me mostra as opções e a gente filtra conversando.
2. Quando eu disser "manda o textin", responde só com UM bloco de código no formato abaixo, com os que ficaram.

TOBA LUGARES | ${city || "Cidade"}

LISTA | 🍣 | Japonês omakase
- Nome do lugar | bairro | tipo | marcas | rua e número
SOBRE | o que é, o que pedir e a faixa de preço
RESENHAS | resumo das resenhas mais recentes: o que elogiam, o que reclamam e de quando são

Regras do textin:
- Uma linha LISTA pra cada categoria, com um emoji e um nome curto (até 40 letras).
- Cada lugar tem a linha dele, a SOBRE e a RESENHAS. Sem | dentro dos textos.
- SOBRE até 280 letras. RESENHAS até 450 letras.
- tipo é um destes: ${TURISM_KINDS.map((k) => k.label).join(", ")}.
- marcas, separadas por vírgula, só se for verdade: Date, Com a tropa, Barato, Ocasião especial, Dá pra trampar, Aceita pet, Abre tarde, Nota alta. Não sabe? Deixa vazio, mas mantém os |.
- Confere se o lugar ainda está aberto e se o endereço é esse mesmo.
- Não inventa resenha: usa só o que tu achou de verdade. Não achou? Escreve "não achei resenha recente".
- Não repete o mesmo lugar em duas listas.${skip.length ? `\n\nEsses eu já tenho, não precisa trazer: ${skip.join(", ")}.` : ""}`;
}

/* ---------------------------------------------------------------------
 * Tela
 * ------------------------------------------------------------------- */
const placesMany = { city: "", sections: [], one: "", home: "", kind: "" };

function openImport() {
  placesMany.home = placesState.listId || "";
  document.getElementById("importText").value = "";
  openTobaModal("importSheet");
}

// Da folha do "Lugar novo" pro monte
function openImportFromPlace() {
  closeTobaModal("placeSheet");
  openImport();
}

async function pasteMany() {
  const area = document.getElementById("importText");
  try {
    const text = await readClipboardForPlaces();
    if (!text.trim()) throw new Error("vazio");
    area.value = text;
    importList();
  } catch (err) {
    area.focus();
    tobaToast("Segura o dedo no campo › Colar 👆");
  }
}

async function copyManyAsk() {
  const list = turismFindList(placesMany.home);
  const city = list ? list.city : placesState.city || TURISM_DEFAULT_CITY;
  const skip = (list ? placesOfList(list.id) : []).slice(0, 60).map((p) => p.name);
  const text = manyAskText({ wish: document.getElementById("manyWish").value.trim(), city, skip });
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Copiei! Agora cola lá no chat");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

function importList() {
  const text = document.getElementById("importText").value;
  const invite = shareInviteId(text);
  if (invite) {
    closeTobaModal("importSheet");
    openInvite(invite);
    return;
  }
  openMany(text);
}

function openMany(text) {
  const parsed = turismParseMany(text);
  if (!parsed.sections.length) {
    showPageMessage("Não achei nenhum lugar nesse texto. Cola a lista inteira, com um lugar por linha.", { title: "Hmm 🤔", icon: "📥" });
    return;
  }
  const home = turismFindList(placesMany.home);
  Object.assign(placesMany, {
    city: parsed.city || (home ? home.city : placesState.city || TURISM_DEFAULT_CITY),
    sections: manyCheck(turismDb, parsed.sections),
    // Colou de dentro de uma lista e veio uma categoria só, sem nome: é pra ela (se for só tua)
    one: home && !home.share && parsed.sections.length === 1 && !parsed.sections[0].name ? home.id : "",
    kind: "",
  });
  closeTobaModal("importSheet");
  renderMany();
  openTobaModal("manySheet");
}

const manyAll = () => placesMany.sections.flatMap((s) => s.places);
const manyShown = (p) => !placesMany.kind || p.kind === placesMany.kind;

function renderMany() {
  const m = placesMany;
  const all = manyAll();
  const targets = manyTargets(turismDb, m.sections, m.city, m.one);
  const home = turismFindList(m.home);
  document.getElementById("manyWhere").innerHTML = home
    ? chipHtml({ label: m.sections.length > 1 ? "🗂️ Uma lista por categoria" : "🗂️ Lista separada", on: !m.one, action: "pickManyWhere", data: { id: "" } })
      + chipHtml({ label: `${escapeHtml(home.emoji)} Tudo em ${escapeHtml(home.name)}`, on: m.one === home.id, action: "pickManyWhere", data: { id: home.id } })
    : "";
  const shared = Boolean(m.one && home?.share);
  document.getElementById("manyShared").hidden = !shared;
  const kinds = TURISM_KINDS.filter((k) => all.some((p) => p.kind === k.key));
  renderKeepScroll("#manyKinds", () => {
    document.getElementById("manyKinds").innerHTML = kinds.length > 1
      ? kinds.map((k) => chipHtml({ label: `${k.icon} ${k.label}`, on: m.kind === k.key, action: "filterMany", data: { key: k.key } })).join("")
      : "";
  });
  document.getElementById("manyList").innerHTML = m.sections.map((s, si) => {
    const rows = s.places.map((p, pi) => ({ p, pi })).filter(({ p }) => manyShown(p));
    if (!rows.length) return "";
    const t = targets[si];
    const on = rows.some(({ p }) => p.on);
    return `<section class="pl-many-group">
      <div class="pl-many-head"><span><b>${escapeHtml(t.emoji)} ${escapeHtml(m.one ? s.name || t.name : t.name)}</b><small>${t.id ? `entra na ${escapeHtml(t.name)}` : "lista nova"}</small></span>
        <button type="button" class="chip-btn" data-click="toggleManyGroup" data-section="${si}">${on ? "Tirar todos" : "Pôr todos"}</button></div>
      ${rows.map(({ p, pi }) => manyRowHtml(p, si, pi)).join("")}
    </section>`;
  }).join("");
  renderManyGo();
}

function manyRowHtml(p, si, pi) {
  const kind = turismKind(p.kind);
  const where = [kind?.label, p.region].filter(Boolean).join(" · ");
  return `<button type="button" class="pl-many" role="checkbox" aria-checked="${p.on}" data-click="toggleMany" data-section="${si}" data-index="${pi}" style="--rc:${kind ? tobaColorOf(kind.key) : "var(--turism)"}">
    <i class="pl-many-icon" aria-hidden="true">${kind ? kind.icon : "📌"}</i>
    <span class="pl-many-text"><b>${escapeHtml(p.name)}</b>${where ? `<em>${escapeHtml(where)}</em>` : ""}${p.twin ? `<strong>👯 ${escapeHtml(p.twin)}</strong>` : ""}${p.note ? `<span>${escapeHtml(p.note)}</span>` : ""}${p.buzz ? `<span>🗣️ ${escapeHtml(p.buzz)}</span>` : ""}</span>
    <i class="pl-many-check" aria-hidden="true">✓</i>
  </button>`;
}

function renderManyGo() {
  const all = manyAll();
  const n = all.filter((p) => p.on).length;
  document.getElementById("manyCount").textContent = `${n} de ${all.length} vão entrar. Toca pra tirar ou pôr.`;
  const go = document.getElementById("manyGo");
  go.disabled = !n;
  go.textContent = n ? `🎟️ Pôr ${n} ${n === 1 ? "lugar" : "lugares"}` : "Marca pelo menos um";
}

// Só a linha tocada muda: a lista não pula embaixo do dedo
function toggleMany(el) {
  const p = placesMany.sections[Number(el.dataset.section)]?.places[Number(el.dataset.index)];
  if (!p) return;
  p.on = !p.on;
  el.setAttribute("aria-checked", String(p.on));
  const group = placesMany.sections[Number(el.dataset.section)].places.filter(manyShown);
  el.closest(".pl-many-group").querySelector(".pl-many-head .chip-btn").textContent = group.some((x) => x.on) ? "Tirar todos" : "Pôr todos";
  renderManyGo();
}

function toggleManyGroup(el) {
  const rows = placesMany.sections[Number(el.dataset.section)].places.filter(manyShown);
  const on = !rows.some((p) => p.on);
  rows.forEach((p) => {
    p.on = on && !p.twin; // repetido só entra se tocar nele
  });
  if (on && !rows.some((p) => p.on)) tobaToast("👯 Tu já tem todos esses");
  renderMany();
}

function pickManyWhere(el) {
  placesMany.one = el.dataset.id;
  renderMany();
}

function filterMany(el) {
  placesMany.kind = placesMany.kind === el.dataset.key ? "" : el.dataset.key;
  renderMany();
}

function saveMany() {
  const m = placesMany;
  const made = manyBuild(turismDb, m.sections, m.city, m.one, Date.now());
  if (!made.places.length) return;
  if (!turismCommit(() => {
    turismDb.lists.push(...made.lists);
    turismDb.places.push(...made.places);
  })) return; // não coube: a folha fica aberta e nada muda
  closeTobaModal("manySheet");
  const homes = [...new Set(made.places.map((p) => p.listId))];
  Object.assign(placesState, { listId: homes.length === 1 ? homes[0] : null, mode: "list", filter: "want", tag: null, kind: null, region: null });
  setListUrl(placesState.listId);
  renderAll();
  window.scrollTo(0, 0);
  turismPlayerCheck();
  const n = made.places.length;
  offerPlacesUndo(`🎟️ ${n} ${n === 1 ? "lugar" : "lugares"}${homes.length > 1 ? ` em ${homes.length} listas` : ""}`, () => undoMany(made), { ms: 25000 }); // a festa de troféu tapa a tela por uns segundos
  made.places.forEach((p) => turismGeocodeOne(p));
}

// ↩ Tira só o que essa colada pôs. Lista nova que já ganhou outro lugar fica.
function undoMany(made) {
  const ids = new Set(made.places.map((p) => p.id));
  turismDb.places = turismDb.places.filter((p) => !ids.has(p.id));
  const fresh = new Set(made.lists.map((l) => l.id));
  turismDb.lists = turismDb.lists.filter((l) => !fresh.has(l.id) || turismDb.places.some((p) => p.listId === l.id));
  made.places.forEach((p) => {
    const home = turismDb.lists.find((l) => l.id === p.listId);
    if (home?.share) home.gone = [...(home.gone || []), { id: p.id, at: Date.now() }];
  });
}

tobaActions({
  openImport,
  openImportFromPlace,
  importList,
  pasteMany,
  copyManyAsk,
  toggleMany,
  toggleManyGroup,
  pickManyWhere,
  filterMany,
  saveMany,
});
