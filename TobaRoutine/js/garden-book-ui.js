/* =====================================================================
 * Toba Routine · 🌱 Toba Garden · tela do 📚 Enciclopédia + 🩻 Raio-X 5000 (desde v2.47)
 * - Subpágina dentro do TobaRoutine-Garden.html (#gdBook): a lista do jardim
 *   some e o cabeçalho vira "📚 Enciclopédia" com o ‹ voltando um passo.
 * - Telas: home (busca, dica da estação, no teu jardim, todas), ficha da
 *   planta (foto real, como reconhecer, cuidados, gatos e cães, problemas
 *   comuns), Raio-X (quem tá estranha + o que tá vendo = laudo) e, desde
 *   v2.48, 🧭 Guia de planta (cômodo + luz + ar + cuidado = recomendação) e,
 *   desde v2.50, 🌳 Modo Floresta (o apê cômodo por cômodo: onde pendurar,
 *   chão e janela, Floresta-ômetro e coleção de espécies).
 * - Só lê o routineDb, com UMA exceção: o Modo Floresta grava a luz de cada
 *   cômodo e o 🐱 em garden.home (saveRoutineDb). Conteúdo e regras em
 *   garden-book.js.
 * - Fotos com crossorigin: o sw.js guarda no cache "toba-plants-v1" e o botão
 *   📶 baixa todas de uma vez pro offline. Sem foto (offline e nunca vista)
 *   aparece o emoji no lugar.
 * ===================================================================== */
let gardenBookStack = []; // [{ view: "home"|"kind"|"xray"|"guide"|"forest", kind?, plantId? }]
let gardenGuideState = { room: "", light: "", humid: "", care: 2, petSafe: false, all: false };
let gardenXrayState = { plantId: "", kind: "", syms: [], pickKind: false };
const GARDEN_XRAY_MAX_SYMS = 3;
const GARDEN_PETS = {
  bad: { emoji: "🙀", label: "Tóxica pra pets", cls: "is-bad" },
  meh: { emoji: "😼", label: "Cuidado com pets", cls: "is-meh" },
  ok: { emoji: "😺", label: "Segura pra pets", cls: "is-ok" },
};

/* ---------------- Peças ---------------- */

function gardenPhotoHtml(photo, emoji, cls = "") {
  const url = gardenPhotoUrl(photo);
  return `<span class="gd-photo ${cls}${url ? "" : " is-broken"}" data-emoji="${escapeHtml(emoji)}">${url ? `<img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" />` : ""}</span>`;
}

function gardenKindPhotoHtml(kind, cls = "") {
  const book = gardenBookOf(kind);
  const k = GARDEN_KINDS[kind] || GARDEN_KINDS.outro;
  return gardenPhotoHtml(book && book.photo, k.emoji, cls);
}

function gardenPetsBadge(book) {
  if (!book || !book.pets) return "";
  const p = GARDEN_PETS[book.pets[0]] || GARDEN_PETS.meh;
  return `<span class="gd-pet ${p.cls}">${p.emoji} ${p.label}</span>`;
}

function gardenMyKinds() {
  const counts = {};
  gardenActivePlants(routineDb).forEach((p) => { counts[p.kind] = (counts[p.kind] || 0) + 1; });
  return counts;
}

function gardenBookKinds() {
  return Object.keys(GARDEN_KINDS).filter((k) => k !== "outro");
}

/* ---------------- Navegação ---------------- */

function gardenBookOpen(entry, reset = false) {
  if (reset) gardenBookStack = [];
  gardenBookStack.push(entry);
  ["gdHero", "gdToday", "gdList", "gdGone"].forEach((id) => { document.getElementById(id).hidden = true; });
  document.getElementById("gdBook").hidden = false;
  document.querySelector(".toba-header-actions").hidden = true;
  renderGardenBook();
  window.scrollTo(0, 0);
}

function gardenBookBack() {
  gardenBookStack.pop();
  if (!gardenBookStack.length) return closeGardenBook();
  renderGardenBook();
  window.scrollTo(0, 0);
}

function closeGardenBook() {
  gardenBookStack = [];
  ["gdHero", "gdToday", "gdList", "gdGone"].forEach((id) => { document.getElementById(id).hidden = false; });
  document.getElementById("gdBook").hidden = true;
  document.querySelector(".toba-header-actions").hidden = false;
  tobaSetHeader({ page: "🌱 Garden" });
  renderGarden();
  window.scrollTo(0, 0);
}

function openGardenBook(el) {
  const kind = el && el.dataset && el.dataset.kind;
  if (kind && GARDEN_KINDS[kind]) {
    ["gardenDetail", "gardenSheet"].forEach((id) => closeTobaModal(id));
    const fromBook = !document.getElementById("gdBook").hidden;
    gardenBookOpen({ view: "kind", kind }, !fromBook);
    return;
  }
  gardenBookOpen({ view: "home" }, true);
}

function openGardenXray(el) {
  const id = (el && el.dataset && el.dataset.id) || "";
  const plant = id ? gardenFind(id) : null;
  const kind = plant ? plant.kind : (el && el.dataset && el.dataset.kind) || "";
  closeTobaModal("gardenDetail");
  gardenXrayState = { plantId: plant ? plant.id : "", kind: GARDEN_KINDS[kind] ? kind : "", syms: [], pickKind: false };
  const fromBook = !document.getElementById("gdBook").hidden;
  gardenBookOpen({ view: "xray" }, !fromBook);
}

function renderGardenBook() {
  const top = gardenBookStack[gardenBookStack.length - 1];
  if (!top) return;
  const page = top.view === "xray" ? "🩻 Raio-X 5000" : top.view === "guide" ? "🧭 Guia de planta" : top.view === "forest" ? "🌳 Modo Floresta" : top.view === "kind" ? "📚 Ficha" : "📚 Enciclopédia";
  tobaSetHeader({ page, back: "gardenBookBack" });
  const body = document.getElementById("gdBook");
  if (top.view === "kind") body.innerHTML = gardenKindHtml(top.kind);
  else if (top.view === "xray") body.innerHTML = gardenXrayHtml();
  else if (top.view === "guide") body.innerHTML = gardenGuideHtml();
  else if (top.view === "forest") body.innerHTML = gardenForestHtml();
  else {
    body.innerHTML = gardenBookHomeHtml();
    gardenPhotoStatus();
  }
}

/* ---------------- 📚 Home ---------------- */

function gardenBookTile(kind, mine) {
  const k = GARDEN_KINDS[kind];
  const book = gardenBookOf(kind);
  const search = gardenNorm(`${k.name} ${GARDEN_ALIASES[kind] || ""} ${book ? `${book.sci} ${book.aka}` : ""}`);
  return `<button type="button" class="gd-tile" data-click="openGardenBook" data-kind="${kind}" data-search="${escapeHtml(search)}">
    ${gardenKindPhotoHtml(kind, "gd-tile-photo")}
    ${mine ? `<span class="gd-tile-mine">🌿 ${mine}</span>` : ""}
    <span class="gd-tile-name">${escapeHtml(k.name)}</span>
    ${book ? `<span class="gd-tile-sci">${escapeHtml(book.sci)}</span>` : ""}
    <span class="gd-tile-tags"><span>💧 ~${Math.max(1, Math.round(k.base))} d</span>${book && book.pets ? `<span class="${GARDEN_PETS[book.pets[0]].cls}" title="${GARDEN_PETS[book.pets[0]].label}">${GARDEN_PETS[book.pets[0]].emoji} ${book.pets[0] === "ok" ? "Pet ok" : book.pets[0] === "bad" ? "Tóxica" : "Cuidado"}</span>` : ""}</span>
  </button>`;
}

function gardenSeasonHtml(kind = "") {
  const key = gardenSeason();
  const season = GARDEN_SEASONS[key];
  const book = kind ? gardenBookOf(kind) : null;
  const own = book ? (key === "summer" || key === "spring" ? book.summer : book.winter) : "";
  const lines = own ? [own] : season.tips;
  return `<div class="gd-season is-${key}">
    <div class="gd-season-head"><span>${season.emoji}</span><strong>${kind ? `Agora, no ${season.name.toLowerCase()}` : `${season.name} em SP`}</strong></div>
    ${lines.map((t) => `<p>${escapeHtml(t)}</p>`).join("")}
  </div>`;
}

function gardenBookHomeHtml() {
  const mine = gardenMyKinds();
  const all = gardenBookKinds();
  const myKinds = all.filter((k) => mine[k]);
  return `
    <section class="gd-book-hero">
      <span class="gd-book-hero-icon">📚</span>
      <span class="gd-book-hero-text">
        <strong>Enciclopédia do Garden</strong>
        <span>${all.length} plantas com foto real.</span>
        <span>Cuidados e o Raio-X dos problemas.</span>
      </span>
    </section>
    <input type="search" class="form-control gd-search" id="gardenBookSearch" placeholder="🔎 Buscar (nome, apelido, científico)" data-input="filterGardenBook" autocomplete="off" />
    <button type="button" class="gd-xray-cta" data-click="openGardenXray">
      <span class="gd-xray-cta-icon">🩻</span>
      <span class="gd-xray-cta-text"><strong>Raio-X 5000</strong><span>Tua planta tá estranha?</span><span>Me conta o que tá vendo.</span></span>
      <span class="toba-hub-chevron">›</span>
    </button>
    <button type="button" class="gd-xray-cta is-forest" data-click="openGardenForest">
      <span class="gd-xray-cta-icon">🌳</span>
      <span class="gd-xray-cta-text"><strong>Modo Floresta</strong><span>Teu apê cômodo por cômodo.</span><span>Onde pendurar, pôr no chão e na janela.</span></span>
      <span class="toba-hub-chevron">›</span>
    </button>
    <button type="button" class="gd-xray-cta is-guide" data-click="openGardenGuide">
      <span class="gd-xray-cta-icon">🧭</span>
      <span class="gd-xray-cta-text"><strong>Guia de planta</strong><span>Me conta como é o cantinho.</span><span>Eu digo quem vai feliz lá.</span></span>
      <span class="toba-hub-chevron">›</span>
    </button>
    ${gardenSeasonHtml()}
    ${myKinds.length ? `<div class="gd-book-group"><div class="section-title">🌿 No teu jardim</div><div class="gd-tiles">${myKinds.map((k) => gardenBookTile(k, mine[k])).join("")}</div></div>` : ""}
    <div class="gd-book-group"><div class="section-title">📚 Todas as plantas</div><div class="gd-tiles">${all.map((k) => gardenBookTile(k, mine[k])).join("")}</div></div>
    <p class="gd-pick-none" id="gardenBookNone" hidden>Nenhuma planta com esse nome. Tenta o nome científico 🤓</p>
    <div class="gd-offline">
      <div class="gd-offline-text">
        <strong>📶 Fotos pro offline</strong>
        <span id="gardenPhotoStatus">Conferindo...</span>
      </div>
      <button type="button" class="chip-btn" data-click="saveGardenPhotos" id="gardenPhotoBtn">⬇️ Guardar</button>
    </div>
    <p class="gd-credit">📷 Fotos do Wikimedia Commons, com licença livre.</p>
    <p class="gd-credit">Autor e licença de cada uma ficam na ficha da planta.</p>`;
}

function filterGardenBook() {
  const q = gardenNorm(document.getElementById("gardenBookSearch").value);
  let any = false;
  document.querySelectorAll("#gdBook .gd-book-group").forEach((grp) => {
    let shown = 0;
    grp.querySelectorAll(".gd-tile").forEach((b) => {
      const hit = !q || b.dataset.search.includes(q);
      b.hidden = !hit;
      if (hit) shown++;
    });
    grp.hidden = !shown;
    if (shown) any = true;
  });
  document.getElementById("gardenBookNone").hidden = any;
}

/* ---------------- 📚 Ficha da planta ---------------- */

function gardenCareRows(kind) {
  const k = GARDEN_KINDS[kind] || GARDEN_KINDS.outro;
  const book = gardenBookOf(kind);
  const care = book ? book.care : { water: k.water, light: k.light };
  return [
    ["💧", "Rega", care.water],
    ["☀️", "Luz", care.light],
    ["✂️", "Poda", care.prune],
    ["🧪", "Adubo", care.feed],
    ["🪴", "Vaso e terra", care.pot],
  ].filter((r) => r[2]);
}

function gardenKindHtml(kind) {
  const k = GARDEN_KINDS[kind] || GARDEN_KINDS.outro;
  const book = gardenBookOf(kind);
  const photo = book && book.photo;
  const myPlants = gardenActivePlants(routineDb).filter((p) => p.kind === kind);
  const pets = book && book.pets ? GARDEN_PETS[book.pets[0]] : null;
  return `
    <section class="gd-kind-hero">
      ${gardenKindPhotoHtml(kind, "gd-kind-photo")}
      <span class="gd-kind-hero-text">
        <strong>${escapeHtml(k.emoji)} ${escapeHtml(k.name)}</strong>
        ${book ? `<em>${escapeHtml(book.sci)}</em>` : ""}
        ${book && book.aka ? `<span>Também chamada de ${escapeHtml(book.aka)}</span>` : ""}
      </span>
    </section>
    ${photo ? `<a class="gd-photo-credit" href="${escapeHtml(gardenPhotoPage(photo))}" target="_blank" rel="noopener">📷 ${escapeHtml(photo[2])} · ${escapeHtml(photo[3])} · Wikimedia Commons ↗</a>` : ""}
    <div class="gd-kind-quick">
      <span><b>💧</b>~${Math.max(1, Math.round(k.base))} dias</span>
      <span><b>${/sol direto/i.test(k.light) ? "☀️" : /sombra/i.test(k.light) ? "🌥️" : "⛅"}</b>${/sol direto/i.test(k.light) ? "Sol" : /sombra/i.test(k.light) ? "Sombra" : "Meia-luz"}</span>
      ${pets ? `<span class="${pets.cls}"><b>${pets.emoji}</b>${pets.label.replace(" pra pets", "")}</span>` : ""}
    </div>
    ${myPlants.length ? `<div class="gd-block gd-block-mine">
      <div class="gd-block-title">🌿 No teu jardim</div>
      <div class="gd-mine-row">${myPlants.map((p) => `<button type="button" class="chip-btn" data-click="openGardenDetail" data-id="${escapeHtml(p.id)}">${escapeHtml(p.emoji || k.emoji)} ${escapeHtml(gardenPlantName(p))}</button>`).join("")}</div>
    </div>` : ""}
    ${book && book.look ? `<div class="gd-block">
      <div class="gd-block-title">🔎 Como reconhecer</div>
      ${book.look.map((t) => `<p>${escapeHtml(t)}</p>`).join("")}
    </div>` : ""}
    <div class="gd-block">
      <div class="gd-block-title">🧑‍🌾 Cuidados</div>
      ${gardenCareRows(kind).map(([e, label, text]) => `<div class="gd-care-row"><span class="gd-care-emoji">${e}</span><span><b>${label}</b><span>${escapeHtml(text)}</span></span></div>`).join("")}
    </div>
    ${pets ? `<div class="gd-block gd-pets ${pets.cls}">
      <div class="gd-block-title">${pets.emoji} Gatos e cachorros</div>
      <p>${escapeHtml(book.pets[1])}</p>
      ${book.pets[0] === "bad" ? "<p>Gato curioso? Pendura alto ou deixa num cômodo fechado 🐾</p>" : ""}
    </div>` : ""}
    ${gardenSeasonHtml(kind)}
    ${book && book.problems && book.problems.length ? `<div class="gd-block-title gd-xray-title">🩻 Raio-X: problemas comuns</div>
      ${book.problems.map((pr) => gardenProblemHtml(pr)).join("")}` : ""}
    <div class="gd-block gd-cloba">
      <div class="gd-block-title">💡 Dica do Cloba</div>
      ${book && book.bonus ? `<p>${escapeHtml(book.bonus)}</p>` : `<p>${escapeHtml(k.tip)}</p>`}
      <p class="gd-joke">🤡 ${escapeHtml(k.joke)}</p>
    </div>
    <div class="gd-kind-actions">
      <button type="button" class="btn btn-secondary btn-block" data-click="openGardenXray" data-kind="${kind}"${myPlants.length === 1 ? ` data-id="${escapeHtml(myPlants[0].id)}"` : ""}>🩻 A minha tá estranha</button>
      <button type="button" class="btn btn-primary btn-block" data-click="plantGardenKind" data-kind="${kind}">🌱 Plantar uma dessas</button>
    </div>`;
}

function gardenProblemHtml(pr) {
  const sym = GARDEN_SYMPTOMS[pr.sym] || { emoji: "🩻" };
  return `<div class="gd-problem">
    <div class="gd-problem-head"><span class="gd-problem-emoji">${sym.emoji}</span><strong>${escapeHtml(pr.title)}</strong></div>
    ${pr.photo ? `${gardenPhotoHtml(pr.photo, sym.emoji, "gd-problem-photo")}<a class="gd-photo-credit" href="${escapeHtml(gardenPhotoPage(pr.photo))}" target="_blank" rel="noopener">📷 ${escapeHtml(pr.photo[2])} · ${escapeHtml(pr.photo[3])} ↗</a>` : ""}
    <p><b>🧐 Por quê:</b> ${escapeHtml(pr.cause)}</p>
    <p><b>🛠️ Resolve:</b> ${escapeHtml(pr.fix)}</p>
  </div>`;
}

// 🌱 Plantar uma dessas: abre o + Planta já no passo 2 com a espécie
function plantGardenKind(el) {
  const kind = GARDEN_KINDS[el.dataset.kind] ? el.dataset.kind : "outro";
  openGardenSheet(null);
  gardenPlantKind = kind;
  // Veio do 🧭 Guia: já marca o lugar e a luz que você contou
  const light = { dark: "shade", bright: "half", sun: "sun" }[el.dataset.light];
  if (light) gardenSetRadio("gdLight", light);
  if (el.dataset.room === "varanda") gardenSetRadio("gdSpot", "porch");
  else if (GARDEN_ROOMS[el.dataset.room]) {
    gardenSetRadio("gdSpot", "in");
    gardenSetRadio("gdRoom", el.dataset.room);
  }
  if (light) {
    const help = document.getElementById("gardenCopyHelp");
    help.hidden = false;
    help.textContent = "🧭 Lugar e luz vieram do Guia. Vaso e material, da última planta.";
  }
  updateGardenSheet();
  gardenSheetStep("info");
}

/* ---------------- 🩻 Raio-X 5000 ---------------- */

function gardenXrayCtx() {
  const plant = gardenXrayState.plantId ? gardenFind(gardenXrayState.plantId) : null;
  const kind = plant ? plant.kind : gardenXrayState.kind;
  return {
    kind,
    plant,
    status: plant && !plant.archivedAt ? gardenPlantStatus(plant, routineDb) : null,
    month: new Date().getMonth(),
  };
}

function gardenXrayHtml() {
  const s = gardenXrayState;
  const plants = gardenActivePlants(routineDb);
  const ctx = gardenXrayCtx();
  const who = ctx.plant ? gardenPlantName(ctx.plant) : ctx.kind ? GARDEN_KINDS[ctx.kind].name : "";
  const chosen = Boolean(ctx.kind);
  const result = chosen && s.syms.length ? gardenXray(ctx, s.syms).slice(0, 4) : [];
  return `
    <section class="gd-xray-hero">
      <span class="gd-xray-scan" aria-hidden="true"></span>
      <span class="gd-xray-hero-icon">🩻</span>
      <span class="gd-book-hero-text">
        <strong>Raio-X 5000</strong>
        <span>Escolhe a planta e o que tá vendo.</span>
        <span>O Dr. Cloba cruza com o vaso dela 🧠</span>
      </span>
    </section>

    <div class="gd-step${chosen ? " is-done" : ""}">
      <div class="gd-step-title"><span>1</span>Quem tá estranha?${who ? ` <b>${escapeHtml(who)}</b>` : ""}</div>
      <div class="gd-xray-plants">
        ${plants.map((p) => `<button type="button" class="gd-xray-plant${p.id === s.plantId ? " is-on" : ""}" data-click="pickXrayPlant" data-id="${escapeHtml(p.id)}">
          ${gardenKindPhotoHtml(p.kind, "gd-xray-thumb")}<span>${escapeHtml(gardenPlantName(p))}</span>
        </button>`).join("")}
        <button type="button" class="gd-xray-plant is-other${!s.plantId && s.kind ? " is-on" : ""}" data-click="toggleXrayKinds">
          <span class="gd-photo gd-xray-thumb is-broken" data-emoji="🔎"></span><span>${!s.plantId && s.kind ? escapeHtml(GARDEN_KINDS[s.kind].name) : "Outra espécie"}</span>
        </button>
      </div>
      ${s.pickKind ? `<div class="gd-kinds gd-xray-kinds">${gardenBookKinds().map((key) => `<button type="button" class="gd-kind${!s.plantId && key === s.kind ? " is-on" : ""}" data-click="pickXrayKind" data-kind="${key}">
        ${gardenKindPhotoHtml(key, "gd-kind-thumb")}<span>${escapeHtml(GARDEN_KINDS[key].name)}</span>
      </button>`).join("")}</div>` : ""}
    </div>

    <div class="gd-step${s.syms.length ? " is-done" : ""}${chosen ? "" : " is-locked"}">
      <div class="gd-step-title"><span>2</span>O que você tá vendo?</div>
      <span class="rt-help">Pode marcar até ${GARDEN_XRAY_MAX_SYMS}.</span>
      <div class="gd-syms">${GARDEN_SYMPTOM_ORDER.map((key) => {
        const sym = GARDEN_SYMPTOMS[key];
        const classic = chosen && gardenBookOf(ctx.kind) && gardenBookOf(ctx.kind).problems.some((pr) => pr.sym === key);
        return `<button type="button" class="gd-sym${s.syms.includes(key) ? " is-on" : ""}${classic ? " is-classic" : ""}" data-click="toggleXraySym" data-sym="${key}"${chosen ? "" : " disabled"}>
          <b>${sym.emoji}</b><span>${escapeHtml(sym.label)}</span>
        </button>`;
      }).join("")}</div>
      ${chosen ? `<span class="rt-help">⭐ = problema clássico dessa espécie.</span>` : ""}
    </div>

    ${result.length ? `<div class="gd-report">
      <div class="gd-report-head">🧾 Laudo do Dr. Cloba</div>
      ${result.map((r, i) => `<div class="gd-suspect${i === 0 ? " is-top" : ""}">
        <div class="gd-suspect-head">
          <span class="gd-suspect-emoji">${r.emoji}</span>
          <span class="gd-suspect-title">
            <small>${i === 0 ? "🎯 Suspeito nº1" : `Suspeito nº${i + 1}`}${r.classic ? " · ⭐ Clássico dessa espécie" : ""}</small>
            <strong>${escapeHtml(r.title)}</strong>
          </span>
        </div>
        ${r.photo ? gardenPhotoHtml(r.photo, r.emoji, "gd-problem-photo") : ""}
        <p><b>🧐 Por quê:</b> ${escapeHtml(r.why)}</p>
        ${r.clues.length ? `<p class="gd-clue"><b>🔎 Pista no vaso:</b> ${escapeHtml(r.clues.join(", "))}.</p>` : ""}
        <div class="gd-fix"><b>🛠️ Faz assim</b>${r.fix.map((f) => `<p>${escapeHtml(f)}</p>`).join("")}</div>
      </div>`).join("")}
      <div class="gd-report-tools">
        ${ctx.plant ? `<button type="button" class="chip-btn" data-click="openGardenCheck" data-id="${escapeHtml(ctx.plant.id)}">🤚 Conferir a terra</button>` : ""}
        <button type="button" class="chip-btn" data-click="openGardenBook" data-kind="${ctx.kind}">📚 Ficha: ${escapeHtml(GARDEN_KINDS[ctx.kind].name)}</button>
      </div>
      <p class="gd-credit">É um chute educado, não laudo de agrônomo 😅</p>
      <p class="gd-credit">Mudou alguma coisa? Volta aqui em uma semana.</p>
    </div>` : chosen ? `<p class="gd-xray-wait">👆 Marca o que tá vendo e o laudo aparece aqui.</p>` : ""}`;
}

function pickXrayPlant(el) {
  const plant = gardenFind(el.dataset.id);
  if (!plant) return;
  gardenXrayState.plantId = plant.id;
  gardenXrayState.kind = plant.kind;
  gardenXrayState.pickKind = false;
  renderGardenBook();
}

function toggleXrayKinds() {
  gardenXrayState.pickKind = !gardenXrayState.pickKind;
  renderGardenBook();
}

function pickXrayKind(el) {
  gardenXrayState.plantId = "";
  gardenXrayState.kind = GARDEN_KINDS[el.dataset.kind] ? el.dataset.kind : "";
  gardenXrayState.pickKind = false;
  renderGardenBook();
}

function toggleXraySym(el) {
  const key = el.dataset.sym;
  const syms = gardenXrayState.syms;
  if (syms.includes(key)) gardenXrayState.syms = syms.filter((s) => s !== key);
  else if (syms.length >= GARDEN_XRAY_MAX_SYMS) {
    tobaToast(`Até ${GARDEN_XRAY_MAX_SYMS} sintomas por laudo 🩻`);
    return;
  } else syms.push(key);
  const first = gardenXrayState.syms.length === 1 && gardenXrayState.syms[0] === key;
  renderGardenBook();
  // 1º sintoma marcado: desce até o laudo
  const report = document.querySelector("#gdBook .gd-report");
  if (first && report) report.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------- 🧭 Guia de planta (desde v2.48) ---------------- */

function openGardenGuide() {
  closeTobaModal("gardenDetail");
  const fromBook = !document.getElementById("gdBook").hidden;
  gardenBookOpen({ view: "guide" }, !fromBook);
}

function gardenGuideOpt(action, key, on, emoji, label, hint = "") {
  return `<button type="button" class="gd-guide-opt${on ? " is-on" : ""}" data-click="${action}" data-key="${key}">
    <b>${emoji}</b><span>${escapeHtml(label)}</span>${hint ? `<small>${escapeHtml(hint)}</small>` : ""}
  </button>`;
}

function gardenGuideHtml() {
  const g = gardenGuideState;
  const room = GARDEN_GUIDE_ROOMS.find((r) => r.key === g.room);
  const ready = Boolean(g.light && g.humid);
  const mine = gardenMyKinds();
  let result = "";
  if (ready) {
    const res = gardenGuide(g);
    const shown = g.all ? res.top : res.top.slice(0, 6);
    const where = room ? `${room.to} ${room.emoji}` : "pro teu cantinho";
    result = `<div class="gd-report">
      <div class="gd-report-head">🌿 O Cloba recomenda ${escapeHtml(where)}</div>
      ${shown.length ? shown.map((r, i) => {
        const k = GARDEN_KINDS[r.kind];
        return `<div class="gd-guide-pick${i === 0 ? " is-top" : ""}">
          <div class="gd-guide-pick-top">
            ${gardenKindPhotoHtml(r.kind, "gd-guide-photo")}
            <span class="gd-guide-pick-text">
              <small>${i === 0 ? "🏆 Escolha nº1" : r.fit === "perfect" ? "💚 Combina demais" : "👍 Combina"}${mine[r.kind] ? " · 🌿 Já tem" : ""}</small>
              <strong>${escapeHtml(k.emoji)} ${escapeHtml(k.name)}</strong>
              ${r.why.map((w) => `<span>${escapeHtml(w)}</span>`).join("")}
              ${r.pets === "bad" ? "<span class=\"gd-guide-warn\">🙀 Tóxica pra pets: deixa no alto.</span>" : ""}
            </span>
          </div>
          <div class="gd-guide-actions">
            <button type="button" class="chip-btn" data-click="openGardenBook" data-kind="${r.kind}">📚 Ficha</button>
            <button type="button" class="chip-btn" data-click="plantGardenKind" data-kind="${r.kind}" data-light="${g.light}" data-room="${g.room}">🌱 Plantar</button>
          </div>
        </div>`;
      }).join("") : `<p class="gd-xray-wait">Nenhuma planta do catálogo curte esse canto${g.petSafe ? " e é segura pra pets" : ""} 😬 Tenta mudar a luz ou o ar.</p>`}
      ${res.top.length > shown.length ? `<button type="button" class="gd-gone" data-click="toggleGuideAll">＋ Mostrar mais ${res.top.length - shown.length}</button>` : ""}
      ${res.nope.length ? `<div class="gd-block gd-guide-nope">
        <div class="gd-block-title">🙅 Melhor não</div>
        ${res.nope.slice(0, 5).map((n) => `<div class="gd-nope-row">
          ${gardenKindPhotoHtml(n.kind, "gd-nope-photo")}
          <span><b>${escapeHtml(GARDEN_KINDS[n.kind].name)}</b><span>${escapeHtml(n.why)}</span></span>
        </div>`).join("")}
        ${res.nope.length > 5 ? `<p class="gd-credit">E mais ${res.nope.length - 5} que não curtem esse canto.</p>` : ""}
      </div>` : ""}
      <p class="gd-credit">Plantou? O Garden cuida da rega daqui pra frente 💧</p>
    </div>`;
  }
  return `
    <section class="gd-book-hero is-guide">
      <span class="gd-book-hero-icon">🧭</span>
      <span class="gd-book-hero-text">
        <strong>Guia de planta</strong>
        <span>Me conta como é o cantinho.</span>
        <span>Eu digo quem vai viver feliz lá.</span>
      </span>
    </section>

    <div class="gd-step${g.room ? " is-done" : ""}">
      <div class="gd-step-title"><span>1</span>Onde vai ficar?</div>
      <div class="gd-guide-grid is-3">${GARDEN_GUIDE_ROOMS.map((r) => gardenGuideOpt("pickGuideRoom", r.key, r.key === g.room, r.emoji, r.label)).join("")}</div>
    </div>

    <div class="gd-step${g.light ? " is-done" : ""}">
      <div class="gd-step-title"><span>2</span>Como é a luz?</div>
      <div class="gd-guide-grid is-3 is-tall">${GARDEN_GUIDE_LIGHT.map((o) => gardenGuideOpt("pickGuideLight", o.key, o.key === g.light, o.emoji, o.label, o.hint)).join("")}</div>
    </div>

    <div class="gd-step${g.humid ? " is-done" : ""}">
      <div class="gd-step-title"><span>3</span>E o ar?</div>
      <div class="gd-guide-grid is-3 is-tall">${GARDEN_GUIDE_HUMID.map((o) => gardenGuideOpt("pickGuideHumid", o.key, o.key === g.humid, o.emoji, o.label, o.hint)).join("")}</div>
      ${room && room.key === "banheiro" ? "<span class=\"rt-help\">🛁 Banheiro já vem como úmido.</span>" : ""}
    </div>

    <div class="gd-step is-done">
      <div class="gd-step-title"><span>4</span>E você?</div>
      <div class="gd-guide-grid is-3">${GARDEN_GUIDE_CARE.map((o) => gardenGuideOpt("pickGuideCare", o.key, o.key === g.care, o.emoji, o.label)).join("")}</div>
      <label class="check-row gd-guide-pet"><span>🐱 Só as seguras pra pets</span><input type="checkbox" data-change="toggleGuidePets"${g.petSafe ? " checked" : ""} /></label>
    </div>

    ${result || `<p class="gd-xray-wait">👆 Escolhe a luz e o ar que a recomendação aparece aqui.</p>`}`;
}

function gardenGuideRerender(scroll) {
  const y = window.scrollY;
  renderGardenBook();
  window.scrollTo(0, y);
  const report = document.querySelector("#gdBook .gd-report");
  if (scroll && report) report.scrollIntoView({ behavior: "smooth", block: "start" });
}

function pickGuideRoom(el) {
  const room = GARDEN_GUIDE_ROOMS.find((r) => r.key === el.dataset.key);
  if (!room) return;
  gardenGuideState.room = room.key;
  gardenGuideState.humid = room.humid; // chute pelo cômodo, dá pra trocar no 3
  gardenGuideRerender(false);
}

function pickGuideLight(el) {
  const first = !gardenGuideState.light;
  gardenGuideState.light = el.dataset.key;
  gardenGuideState.all = false;
  gardenGuideRerender(first && Boolean(gardenGuideState.humid));
}

function pickGuideHumid(el) {
  const first = !gardenGuideState.humid;
  gardenGuideState.humid = el.dataset.key;
  gardenGuideState.all = false;
  gardenGuideRerender(first && Boolean(gardenGuideState.light));
}

function pickGuideCare(el) {
  gardenGuideState.care = Number(el.dataset.key) || 2;
  gardenGuideRerender(false);
}

function toggleGuidePets(el) {
  gardenGuideState.petSafe = el.checked;
  gardenGuideRerender(false);
}

function toggleGuideAll() {
  gardenGuideState.all = true;
  gardenGuideRerender(false);
}

/* ---------------- 🌳 Modo Floresta (desde v2.50) ---------------- */

const GARDEN_FOREST_LIGHT_SHORT = { dark: "Sombra", bright: "Claro", sun: "Sol direto" };

function gardenHome() {
  const g = gardenDb();
  const home = g.home && typeof g.home === "object" ? g.home : {};
  return { rooms: home.rooms && typeof home.rooms === "object" ? home.rooms : {}, pets: home.pets === true };
}

function openGardenForest() {
  closeTobaModal("gardenDetail");
  const fromBook = !document.getElementById("gdBook").hidden;
  gardenBookOpen({ view: "forest" }, !fromBook);
}

function gardenForestRoomHtml(key, home, plants, owned) {
  const info = gardenForestRoomInfo(key);
  const light = home.rooms[key] ? home.rooms[key].light : "";
  const here = gardenForestPlantsIn(plants, key);
  const picks = light ? gardenForestPicks(key, light, home.pets, owned) : [];
  return `<div class="gd-room${light ? "" : " is-new"}">
    <div class="gd-room-head">
      <span class="gd-room-emoji">${info.emoji}</span>
      <span class="gd-room-title"><strong>${escapeHtml(info.label)}</strong><small>${here.length ? `🌿 ${here.length} planta${here.length > 1 ? "s" : ""}` : "Nenhuma planta ainda"}${info.humid === "humid" ? " · 💦 úmido" : ""}</small></span>
    </div>
    ${here.length ? `<div class="gd-room-have">${here.map((p) => `<button type="button" class="gd-room-chip" data-click="openGardenDetail" data-id="${escapeHtml(p.id)}">${escapeHtml(p.emoji || GARDEN_KINDS[p.kind].emoji)} ${escapeHtml(gardenPlantName(p))}${gardenPlantFitWarn(p) ? " 🙅" : ""}</button>`).join("")}</div>` : ""}
    <div class="gd-room-ask">${light ? "" : "<b>Como é a luz aqui?</b>"}</div>
    <div class="gd-room-light">${GARDEN_GUIDE_LIGHT.map((o) => `<button type="button" class="gd-room-light-btn${o.key === light ? " is-on" : ""}" data-click="setForestLight" data-room="${key}" data-light="${o.key}">${o.emoji} ${GARDEN_FOREST_LIGHT_SHORT[o.key]}</button>`).join("")}</div>
    ${picks.map(({ slot, pick, alt }) => pick ? `<div class="gd-slot">
      <span class="gd-slot-tag">${slot.emoji}<small>${escapeHtml(slot.label)}</small></span>
      <button type="button" class="gd-slot-plant" data-click="openGardenBook" data-kind="${pick.kind}">
        ${gardenKindPhotoHtml(pick.kind, "gd-slot-photo")}
        <span class="gd-slot-text">
          <strong>${escapeHtml(GARDEN_KINDS[pick.kind].name)}${owned[pick.kind] ? " <small>🌿 já tem</small>" : ""}</strong>
          <span>${escapeHtml(pick.why[0])}</span>
          ${pick.pets === "bad" ? `<span class="gd-guide-warn">🙀 Tóxica: ${slot.key === "hang" ? "lá no alto, longe do gato" : "longe dos pets"}</span>` : ""}
          ${alt.length ? `<span class="gd-slot-alt">Ou: ${alt.map((k) => escapeHtml(GARDEN_KINDS[k].name)).join(", ")}</span>` : ""}
        </span>
      </button>
      <button type="button" class="gd-act" data-click="plantGardenKind" data-kind="${pick.kind}" data-light="${light}" data-room="${key}" aria-label="Plantar ${escapeHtml(GARDEN_KINDS[pick.kind].name)} aqui">🌱</button>
    </div>` : `<div class="gd-slot is-empty"><span class="gd-slot-tag">${slot.emoji}<small>${escapeHtml(slot.label)}</small></span><span class="gd-slot-none">Nada do catálogo curte isso aqui 😬</span></div>`).join("")}
  </div>`;
}

function gardenForestHtml() {
  const home = gardenHome();
  const plants = gardenActivePlants(routineDb);
  const owned = gardenMyKinds();
  const all = gardenBookKinds().filter((k) => GARDEN_BOOK[k]);
  const have = all.filter((k) => owned[k]).length;
  const { level, next } = gardenForestLevel(plants.length);
  const pct = next ? Math.round(((plants.length - level.min) / (next.min - level.min)) * 100) : 100;
  const homeless = plants.filter((p) => p.spot === "in" && !GARDEN_ROOMS[p.room]).length;
  return `
    <section class="gd-book-hero is-forest">
      <span class="gd-book-hero-icon">🌳</span>
      <span class="gd-book-hero-text">
        <strong>Modo Floresta</strong>
        <span>Bora transformar o apê numa selva.</span>
        <span>Conta a luz de cada cômodo e eu monto o plano.</span>
      </span>
    </section>

    <div class="gd-forest-meter">
      <span class="gd-forest-level">${level.emoji}</span>
      <span class="gd-forest-meter-text">
        <small>🌳 Floresta-ômetro</small>
        <strong>${escapeHtml(level.name)}</strong>
        <span>${plants.length} planta${plants.length === 1 ? "" : "s"} viva${plants.length === 1 ? "" : "s"}${next ? `. Falta${next.min - plants.length > 1 ? "m" : ""} ${next.min - plants.length} pra ${next.emoji} ${escapeHtml(next.name)}` : ". Nível máximo 👑"}</span>
        <span class="gd-gauge is-xp"><span style="width:${Math.max(4, pct)}%"></span></span>
      </span>
    </div>

    <div class="gd-block gd-collection">
      <div class="gd-block-title">📖 Coleção: ${have} de ${all.length} espécies</div>
      <div class="gd-collection-grid">${all.map((k) => `<button type="button" class="gd-collect${owned[k] ? " is-have" : ""}" data-click="openGardenBook" data-kind="${k}" aria-label="${escapeHtml(GARDEN_KINDS[k].name)}">${gardenKindPhotoHtml(k, "gd-collect-photo")}</button>`).join("")}</div>
      <p class="gd-credit">${have >= all.length ? "Zerou a coleção! Lenda botânica 🏆" : "As apagadas ainda faltam. Toca pra ver a ficha."}</p>
    </div>

    <label class="check-row gd-forest-pets"><span>🐱 Tem pet em casa<small>Tóxica só entra pendurada, lá no alto</small></span><input type="checkbox" data-change="toggleForestPets"${home.pets ? " checked" : ""} /></label>

    <div class="section-title">🏠 Teu apê</div>
    ${GARDEN_FOREST_ROOMS.map((key) => gardenForestRoomHtml(key, home, plants, owned)).join("")}
    ${homeless ? `<p class="gd-credit">🚪 ${homeless} planta${homeless > 1 ? "s" : ""} dentro de casa sem cômodo. Edita ela${homeless > 1 ? "s" : ""} pra aparecer${homeless > 1 ? "em" : ""} aqui.</p>` : ""}
    <p class="gd-credit">🪝 Pendurar: gancho no teto, suporte de parede ou prateleira alta.</p>
    <p class="gd-credit">🌱 do lado de cada planta já abre o cadastro com o cômodo e a luz.</p>`;
}

function gardenSaveHome(change) {
  if (!isRoutineDbLoaded) return saveRoutineDb();
  const g = gardenDb();
  const before = g.home;
  const home = gardenHome();
  g.home = { rooms: { ...home.rooms }, pets: home.pets };
  change(g.home);
  if (!saveRoutineDb({ silent: true })) {
    g.home = before;
    return false;
  }
  return true;
}

function setForestLight(el) {
  const key = el.dataset.room;
  const light = el.dataset.light;
  if (!GARDEN_FOREST_ROOMS.includes(key) || !["dark", "bright", "sun"].includes(light)) return;
  if (!gardenSaveHome((home) => { home.rooms[key] = { light }; })) return;
  gardenGuideRerender(false);
}

function toggleForestPets(el) {
  if (!gardenSaveHome((home) => { home.pets = el.checked; })) return;
  tobaToast(el.checked ? "🐱 Modo pet: tóxica só pendurada no alto" : "🐱 Modo pet desligado");
  gardenGuideRerender(false);
}

/* ---------------- 📶 Fotos pro offline ---------------- */

async function gardenPhotoStatus() {
  const label = document.getElementById("gardenPhotoStatus");
  if (!label) return;
  const urls = gardenAllPhotoUrls();
  if (typeof caches === "undefined") {
    label.textContent = "Esse navegador não guarda foto offline.";
    document.getElementById("gardenPhotoBtn").hidden = true;
    return;
  }
  try {
    const cache = await caches.open(GARDEN_PHOTO_CACHE);
    const keys = new Set((await cache.keys()).map((r) => r.url));
    const have = urls.filter((u) => keys.has(u)).length;
    label.textContent = have >= urls.length ? `✅ Todas as ${urls.length} guardadas.` : `${have} de ${urls.length} guardadas (as que você já viu).`;
    document.getElementById("gardenPhotoBtn").hidden = have >= urls.length;
  } catch (err) {
    label.textContent = "Não deu pra conferir agora.";
  }
}

async function saveGardenPhotos() {
  const btn = document.getElementById("gardenPhotoBtn");
  if (!navigator.onLine) {
    tobaToast("📵 Sem internet agora. Tenta no Wi-Fi.");
    return;
  }
  if (btn) btn.disabled = true;
  const urls = gardenAllPhotoUrls();
  let ok = 0;
  // Passa pelo sw.js (que guarda no cache "toba-plants-v1"); sem sw, guarda direto
  const cache = typeof caches !== "undefined" ? await caches.open(GARDEN_PHOTO_CACHE) : null;
  const controlled = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
  for (const url of urls) {
    try {
      const res = await fetch(url, { mode: "cors" });
      if (res.ok) {
        ok++;
        if (cache && !controlled) await cache.put(url, res.clone());
      }
    } catch (err) {
      console.warn("Foto não veio:", url, err);
    }
  }
  if (btn) btn.disabled = false;
  tobaToast(ok >= urls.length ? `📶 ${ok} fotos guardadas pro offline` : `📶 ${ok} de ${urls.length} fotos guardadas`);
  setTimeout(gardenPhotoStatus, 600);
}

// Foto que não carregou (offline e nunca vista): mostra o emoji no lugar
document.addEventListener("error", (event) => {
  const img = event.target;
  if (img && img.tagName === "IMG" && img.parentElement && img.parentElement.classList.contains("gd-photo")) {
    img.parentElement.classList.add("is-broken");
    img.remove();
  }
}, true);

tobaActions({
  openGardenBook,
  openGardenXray,
  gardenBookBack,
  filterGardenBook,
  plantGardenKind,
  pickXrayPlant,
  toggleXrayKinds,
  pickXrayKind,
  toggleXraySym,
  saveGardenPhotos,
  openGardenGuide,
  openGardenForest,
  setForestLight,
  toggleForestPets,
  pickGuideRoom,
  pickGuideLight,
  pickGuideHumid,
  pickGuideCare,
  toggleGuidePets,
  toggleGuideAll,
});
