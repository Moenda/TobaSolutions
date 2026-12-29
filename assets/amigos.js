/* =====================================================================
 * Toba · página Toba dos amigos (Toba-Amigos.html, desde v1.61)
 * v3.24: a lista virou corrida do mês (cada amigo numa raia), novidades da
 * tropa e o duelo no cabo de guerra. Contas em amigos-contas.js.
 * Depende de toba-common, toba-cloud, toba-player (+ os *-metrics) e
 * toba-social.js. Não grava nenhum banco TOBA_*: só a vitrine/amizades na
 * nuvem e o cache toba_social_state.
 * ===================================================================== */
const AM = {
  phase: "loading", // loading | offline | login | off | on
  friends: null,
  requests: [],
  cached: 0, // hora da lista guardada neste aparelho (0 = veio da nuvem agora)
  friend: null, // { uid, name, vitrine, ghost }
  tab: "duelo", // v1.63: Duelo vem primeiro
  race: "mes",
  openMods: new Set(["fit"]),
  moreNews: false,
  openCats: new Set(["amizade"]),
  filter: "todos",
  editing: false,
  shareDraft: null,
  pendingAdd: "",
};

const AM_TIER_ORDER = ["rgb", "lenda", "ouro", "prata", "bronze"];
const AM_TIER_ICON = { rgb: "🌈", lenda: "💎", ouro: "🥇", prata: "🥈", bronze: "🥉" };

function amEl(id) {
  return document.getElementById(id);
}

function amAgo(ms) {
  if (!ms) return "";
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

function amShortDate(iso) {
  if (!iso || typeof iso !== "string") return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y.slice(2)}` : "";
}

function amNum(value, dec = 0) {
  const n = Number(value) || 0;
  return n.toLocaleString("pt-BR", { maximumFractionDigits: dec, minimumFractionDigits: 0 });
}

function amPlayerName(v) {
  return (v && v.name) || "Amigo";
}

/* ---------------------------------------------------------------------
 * Eu (sempre completo: na minha tela eu vejo tudo meu)
 * ------------------------------------------------------------------- */
function amMine() {
  const state = tobaPlayerState;
  if (!state) return null;
  const me = typeof TOBA_CLOUD !== "undefined" && TOBA_CLOUD.user ? socialMyState() : socialReadState();
  const show = {};
  SOCIAL_SECTIONS.forEach((s) => { show[s.id] = true; });
  const v = socialBuildVitrine(state, { ...me, show });
  v.name = "Você";
  v.isMe = true;
  return v;
}

/* ---------------------------------------------------------------------
 * 👻 Cloba fantasma (v1.62; só na tela, nada vai pra nuvem)
 * Copia o teu Toba e mexe um pouco: uns kg a mais, uns troféus a menos,
 * meio aleatório. O sorteio muda uma vez por dia (mesmo dia = mesmo Cloba).
 * ------------------------------------------------------------------- */
function amSeeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function amDaySeed(today) {
  let h = 2166136261;
  for (const ch of `cloba-${today}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function amShiftDate(iso, days, today) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return today;
  d.setDate(d.getDate() + days);
  const out = toIsoDate(d);
  return out > today ? today : out;
}

function amGhostVitrine() {
  const mine = amMine();
  const today = toIsoDate();
  const rnd = amSeeded(amDaySeed(today));
  const between = (a, b) => a + rnd() * (b - a);
  const myState = tobaPlayerState;
  const progress = new Map((myState ? myState.achievements : []).map((a) => [a.id, a.progress || 0]));
  const ach = {};
  PLAYER_ACHIEVEMENTS.forEach((a) => {
    const have = mine && mine.ach[a.id];
    if (a.season && !have) return; // festa: o fantasma só tem as que tu tem
    const near = progress.get(a.id) || 0;
    // Troféu pra menos: perde uns que tu tem, pega poucos que tu tá quase pegando
    const chance = have ? 0.84 : a.tier === "rgb" ? 0 : a.tier === "lenda" ? 0.02 : near >= 0.6 ? 0.3 : near >= 0.3 ? 0.08 : 0.02;
    if (rnd() < chance) ach[a.id] = have ? amShiftDate(have, Math.round(between(-25, 25)), today) : amShiftDate(today, -Math.round(between(1, 60)), today);
  });
  const stats = {};
  SOCIAL_STATS.forEach((s) => {
    const base = mine ? Number(mine.stats[s.key]) || 0 : 0;
    // Peso (kg levantado e balança) um pouco pra mais; o resto pra cima ou pra baixo
    const mult = s.key === "liftKg" ? between(1.03, 1.18) : s.key === "peso" ? between(1.01, 1.06) : between(0.82, 1.2);
    const fake = base * mult; // zero continua zero: ele copia, não inventa
    stats[s.key] = s.dec ? Math.round(fake * 10) / 10 : Math.round(fake);
  });
  stats.peso = mine && mine.stats.peso ? stats.peso : null;
  stats.trophies = Object.keys(ach).length;
  stats.xp = Math.max(0, Math.round((mine ? Number(mine.xp) || 0 : 0) * between(0.88, 1.12)));
  const info = playerLevelInfo(stats.xp);
  stats.level = info.level;
  // Mapa de calor: o teu, com um ou outro músculo trocado de cor
  const heat = {};
  Object.entries((mine && mine.heat) || {}).forEach(([group, level]) => {
    const next = Math.min(5, Math.max(1, level + Math.round(between(-1.4, 1.4))));
    heat[group] = next;
  });
  if (typeof STRENGTH_GROUPS !== "undefined" && rnd() < 0.6) {
    const g = STRENGTH_GROUPS[Math.floor(rnd() * STRENGTH_GROUPS.length)];
    if (!heat[g.id]) heat[g.id] = 1 + Math.floor(rnd() * 2);
  }
  const show = socialDefaultShow();
  show.peso = Boolean(stats.peso);
  return {
    v: 1,
    name: "Cloba 👻",
    username: "Cloba",
    look: { avatar: "👻", frame: "ectoplasma", color: "#7ee787", ring: "", bg: "ecto", titleIcon: "👻", title: "Fantasma do Toba" },
    level: info.level,
    xp: stats.xp,
    into: info.into,
    need: info.need,
    ratio: info.ratio,
    show,
    stats,
    ach,
    heat,
    achTotal: PLAYER_ACHIEVEMENTS.length,
    updatedAt: Date.now(),
  };
}

/* ---------------------------------------------------------------------
 * Lista (gate, pedidos, amigos)
 * ------------------------------------------------------------------- */
function amRenderGate() {
  const gate = amEl("amGate");
  if (AM.phase === "on") {
    gate.innerHTML = "";
    return;
  }
  const cards = {
    loading: AM.friends ? "" : `<div class="am-gate"><span>⏳</span><p>Chamando a nuvem...</p></div>`,
    offline: `<div class="am-gate"><span>📴</span><p><b>Sem internet agora.</b> ${AM.friends ? "Dá pra comparar com o que eu já tinha visto." : "O Cloba 👻 joga offline."}</p><button type="button" class="chip-btn" data-click="amRefresh">Tentar de novo</button></div>`,
    login: `<div class="am-gate"><span>☁️</span><p><b>Entra na Conta Toba</b> pra visitar o Toba dos amigos e mostrar o teu.</p><button type="button" class="chip-btn" data-click="tobaCloudOpen">Entrar</button></div>`,
    off: `<div class="am-gate"><span>🤝</span><p><b>Liga teu Toba social:</b> escolhe um @ e o que a tropa pode ver. O 💰 Bank nunca aparece.</p><button type="button" class="chip-btn" data-click="amOpenShare">🚀 Ligar</button></div>`,
  };
  gate.innerHTML = cards[AM.phase] || "";
}

function amRenderRequests() {
  const box = amEl("amRequests");
  if (!AM.requests.length) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `
    <div class="section-title">🔔 Pedidos de amizade <span class="am-count">${AM.requests.length}</span></div>
    ${AM.requests.map((r) => `
      <div class="card am-request">
        <span class="am-request-text"><strong>@${escapeHtml(r.name || "alguém")}</strong><small>quer correr contigo, ${escapeHtml(amAgo(r.at))}</small></span>
        <span class="am-request-btns">
          <button type="button" class="btn btn-primary" data-click="amAccept" data-uid="${escapeHtml(r.uid)}">Aceitar</button>
          <button type="button" class="btn btn-secondary" data-click="amReject" data-uid="${escapeHtml(r.uid)}" aria-label="Recusar">✕</button>
        </span>
      </div>`).join("")}`;
}

// Quem dá pra ver agora: a lista da nuvem ou, enquanto ela não chega, a guardada
function amOkFriends() {
  return (AM.friends || []).filter((f) => f.status === "ok" && f.vitrine);
}

const AM_MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const amMonthName = () => AM_MONTH_NAMES[Number(toIsoDate().slice(5, 7)) - 1];
const amCount = (n, race) => `${amNum(n)} ${Number(n) === 1 ? race.one : race.many}`;

// A corrida: uma raia por pessoa, na ordem. Tocar na raia abre o duelo.
function amRenderFriends() {
  const box = amEl("amFriends");
  const mine = amMine();
  if (!mine) {
    box.innerHTML = `<div class="am-gate"><span>⏳</span><p>Calculando teu Perfil...</p></div>`;
    return;
  }
  const real = amOkFriends();
  const runners = [{ uid: "me", v: mine }, ...real.map((f) => ({ uid: f.uid, v: f.vitrine }))];
  if (socialGhostAdded()) runners.push({ uid: "ghost", v: amGhostVitrine() });
  const run = calcAmRace(runners, AM.race, toIsoDate());
  const before = amLaneSpots();
  box.innerHTML = `
    ${amRaceAnswer(run, runners.length)}
    <div class="tab-nav am-races" role="tablist" aria-label="O que tá valendo">
      ${AM_RACES.map((race) => `<button type="button" role="tab" class="tab-btn${race.id === AM.race ? " active" : ""}" aria-selected="${race.id === AM.race}" data-click="amRace" data-id="${race.id}">${race.tab}</button>`).join("")}
    </div>
    <div class="am-track">
      ${run.lanes.map((lane) => amLaneHtml(lane, run.race)).join("")}
      ${amEmptyLanes(runners.length)}
    </div>
    ${AM.cached ? `<p class="am-cached">📴 Do jeito que eu vi ${escapeHtml(amAgo(AM.cached))}.</p>` : ""}
    ${amNewsHtml(real)}
    ${amWaitingHtml()}`;
  amMoveLanes(before);
}

function amRaceAnswer(run, total) {
  const { me, ahead, behind, race, running } = run;
  const when = race.month ? `em ${amMonthName()}` : race.id === "streak" ? "no streak" : "na vida toda";
  if (total < 2) return `<div class="am-answer"><p class="am-big">Corrida de ${amMonthName()}</p><p>Tá correndo contra o vento. Chama alguém pra raia do lado.</p></div>`;
  if (!me || me.value === null) return "";
  let line;
  if (!run.top) line = "Ninguém saiu da largada. O primeiro que se mexer lidera.";
  else if (ahead) line = `${ahead.value - me.value === 1 ? "Falta" : "Faltam"} <b>${amCount(ahead.value - me.value, race)}</b> pra encostar em ${escapeHtml(amPlayerName(ahead.v))}.`;
  else if (behind && behind.value === me.value) line = `Empate com ${escapeHtml(amPlayerName(behind.v))}. Qualquer coisinha decide.`;
  else if (behind) line = `<b>${amCount(me.value - behind.value, race)}</b> na frente de ${escapeHtml(amPlayerName(behind.v))}. Não dorme no ponto.`;
  else line = "Só tu tem número aqui por enquanto.";
  return `<div class="am-answer"><p class="am-big"><b>${run.top ? me.place : "–"}º</b> de ${running} ${when}</p><p>${line}</p></div>`;
}

function amLaneHtml(lane, race) {
  const v = lane.v;
  const why = {
    escondido: "🙈 escondeu esse app",
    mes: "sumiu este mês",
    velho: `visto ${amAgo(v.updatedAt)}`,
    falta: "sem esse número ainda",
  }[lane.why];
  const color = /^#[0-9a-fA-F]{3,8}$/.test(v.look?.color || "") ? v.look.color : "#58a6ff";
  const click = lane.me ? "amOpenShare" : lane.uid === "ghost" ? "amOpenGhost" : "amOpenFriend";
  const name = escapeHtml(amPlayerName(v));
  const value = lane.value === null ? why : amCount(lane.value, race);
  const body = `
      <span class="am-lane-top"><b>${lane.place ? `${lane.place}º` : "–"}</b><strong>${name}</strong><span>${escapeHtml(value)}</span></span>
      <span class="am-lane-run"><i style="transform:scaleX(${lane.at.toFixed(4)})"></i><span class="am-runner" style="--at:${lane.at.toFixed(4)}">${socialAvatar(v, "sm")}</span></span>`;
  const cls = `am-lane${lane.me ? " is-me" : ""}${lane.place === 1 && lane.value ? " is-first" : ""}${lane.value === null ? " is-out" : ""}`;
  return lane.me
    ? `<div class="${cls}" data-lane="me" style="--rc:${color}">${body}</div>`
    : `<button type="button" class="${cls}" data-lane="${escapeHtml(lane.uid)}" data-uid="${escapeHtml(lane.uid)}" data-click="${click}" style="--rc:${color}" aria-label="Duelo com ${name}, ${escapeHtml(value)}">${body}</button>`;
}

// Raia vazia = convite. Com pouca gente correndo elas aparecem sozinhas.
function amEmptyLanes(total) {
  const out = [];
  if (!socialGhostAdded()) out.push(`<button type="button" class="am-lane is-empty" data-click="amAddGhost"><span>👻</span><span><strong>Chamar o Cloba fantasma</strong><small>Ele copia teu Toba e mexe um pouquinho. Aceita na hora, até sem conta.</small></span></button>`);
  if (total < 4) out.push(`<button type="button" class="am-lane is-empty" data-click="amOpenAdd"><span>➕</span><span><strong>Raia livre</strong><small>Chama alguém da tropa pelo @.</small></span></button>`);
  return out.join("");
}

// Trocou o que tá valendo: quem subiu passa por cima, sem pular
function amLaneSpots() {
  const spots = {};
  document.querySelectorAll("#amFriends [data-lane]").forEach((el) => {
    spots[el.dataset.lane] = { top: el.getBoundingClientRect().top, at: Number(el.querySelector(".am-runner").style.getPropertyValue("--at")) };
  });
  return spots;
}

function amMoveLanes(before) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const first = !Object.keys(before).length;
  document.querySelectorAll("#amFriends [data-lane]").forEach((el) => {
    const old = before[el.dataset.lane];
    const runner = el.querySelector(".am-runner");
    const bar = el.querySelector(".am-lane-run i");
    const at = Number(runner.style.getPropertyValue("--at"));
    const from = old ? old.at : 0;
    const ease = { duration: first ? 700 : 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    const dy = old ? old.top - el.getBoundingClientRect().top : 0;
    if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], ease);
    if (from === at) return;
    const room = runner.parentElement.clientWidth - runner.offsetWidth;
    runner.animate([{ transform: `translateX(${from * room}px)` }, { transform: `translateX(${at * room}px)` }], ease);
    bar.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${at})` }], ease);
  });
}

// 📣 Troféus novos da tropa (segredo continua segredo até TU pegar)
function amNewsHtml(friends) {
  const all = calcAmNews(friends, toIsoDate());
  if (!all.length) return "";
  const shown = AM.moreNews ? all.slice(0, 20) : all.slice(0, 3);
  const today = toIsoDate();
  const day = (date) => (date === today ? "hoje" : date === tobaAddDays(today, -1) ? "ontem" : isoToBrDate(date).slice(0, 5));
  return `
    <div class="section-title">📣 Novidades da tropa</div>
    <div class="am-news">
      ${shown.map((n) => {
        const names = n.items.map((a) => (amIsSecret(a) ? "troféu secreto" : a.name));
        const what = names.length === 1 ? names[0] : `${names.length} troféus: ${names.slice(0, 2).join(", ")}${names.length > 2 ? "..." : ""}`;
        return `<button type="button" class="am-new" data-click="amOpenNews" data-uid="${escapeHtml(n.uid)}" data-ids="${n.items.map((a) => a.id).join(" ")}">
          <span class="tp-medal tp-tier-${n.items[0].tier}">${amIsSecret(n.items[0]) ? "❓" : n.items[0].icon}</span>
          <span><strong>${escapeHtml(amPlayerName(n.v))}</strong> pegou ${escapeHtml(what)}</span>
          <small>${day(n.date)}</small>
        </button>`;
      }).join("")}
      ${all.length > shown.length && !AM.moreNews ? `<button type="button" class="am-more" data-click="amMoreNews">Ver mais ${all.length - shown.length}</button>` : ""}
    </div>`;
}

function amIsSecret(a) {
  const my = tobaPlayerState && tobaPlayerState.achievements.find((x) => x.id === a.id);
  return Boolean(my && !my.unlocked && isPlayerAchievementHidden(my, tobaPlayerState));
}

function amOpenNews(el) {
  const f = amOkFriends().find((x) => x.uid === el.dataset.uid);
  if (!f) return;
  const ids = el.dataset.ids.split(" ");
  PLAYER_ACHIEVEMENTS.filter((a) => ids.includes(a.id)).forEach((a) => AM.openCats.add(a.cat));
  amOpenFriend({ dataset: { uid: f.uid } }, "trofeus");
  if (ids.length === 1) return amOpenTrophy({ dataset: { id: ids[0] } });
  document.querySelector(`#amTabBody [data-id="${ids[0]}"]`)?.scrollIntoView({ block: "center" });
}

// Quem ainda não corre: esperando aceitar, desligou, saiu
function amWaitingHtml() {
  const order = { pending: 1, off: 2, gone: 3, error: 4 };
  const list = AM.phase === "on" ? (AM.friends || []).filter((f) => f.status !== "ok").sort((a, b) => order[a.status] - order[b.status]) : [];
  if (!list.length) return "";
  const texts = { pending: "ainda não aceitou", off: "desligou o Toba social", gone: "recusou ou desfez a amizade", error: "não deu pra carregar agora" };
  return `
    <div class="section-title">⏳ Fora da pista</div>
    <div class="am-news">${list.map((f) => `
      <div class="am-new">
        <span><strong>@${escapeHtml(f.name || "amigo")}</strong> ${texts[f.status] || texts.error}</span>
        ${f.status === "error" ? "" : `<button type="button" class="am-more" data-click="amRemove" data-uid="${escapeHtml(f.uid)}">${f.status === "pending" ? "Cancelar" : "Tirar"}</button>`}
      </div>`).join("")}</div>`;
}

function amRenderHome() {
  amRenderGate();
  const me = socialMyState();
  const at = amEl("amMyAt");
  if (at) at.textContent = AM.phase === "on" && me.username ? socialAt(me.username) : "Meu @";
  if (AM.phase === "on") amRenderRequests();
  else amEl("amRequests").innerHTML = "";
  amRenderFriends();
}

async function amLoadLists() {
  try {
    const [friends, requests] = await Promise.all([socialListFriends(), socialListRequests()]);
    AM.friends = friends;
    AM.requests = requests;
    AM.cached = 0;
    socialSaveFriends(friends);
    friends.filter((f) => f.status === "ok").forEach((f) => socialNoteFact("friends", f.uid));
  } catch (err) {
    console.warn("amigos: não carregou", err);
    AM.friends = AM.friends || [];
    tobaToast("📴 Não deu pra falar com a nuvem agora");
  }
  amRenderHome();
}

// v3.24: a tropa da última visita aparece na hora (e sem internet)
function amUseSavedFriends() {
  const saved = socialSavedFriends();
  if (!saved || AM.friends) return;
  AM.friends = saved.list;
  AM.cached = saved.at;
}

async function amStart() {
  AM.phase = "loading";
  amUseSavedFriends();
  amRenderHome();
  try {
    await socialReady();
  } catch (err) {
    AM.phase = "offline";
    amRenderHome();
    return;
  }
  socialHookAuth();
}

// Chamado pelo socialHookAuth a cada troca de conta (entrou/saiu)
async function amOnUser(user) {
  if (!user) {
    AM.phase = "login";
    AM.friends = null;
    AM.cached = 0;
    AM.requests = [];
    amRenderHome();
    return;
  }
  AM.phase = "loading";
  amRenderHome();
  try {
    const mine = await socialLoadMine();
    AM.phase = mine.on ? "on" : "off";
    if (!mine.on) {
      AM.friends = null;
      AM.cached = 0;
    }
  } catch (err) {
    AM.phase = "offline";
  }
  amRenderHome();
  if (AM.phase === "on") {
    await amLoadLists();
    if (AM.pendingAdd) amOpenAdd(null, AM.pendingAdd);
  } else if (AM.phase === "off" && AM.pendingAdd) {
    tobaToast("Escolhe teu @ primeiro e já adiciono o amigo 👊");
    amOpenShare();
  }
  // Veio do Perfil (?open=share|add): abre a folha certa
  if (AM.pendingShare && (AM.phase === "on" || AM.phase === "off")) {
    AM.pendingShare = false;
    amOpenShare();
  } else if (AM.pendingAddOpen && (AM.phase === "on" || AM.phase === "off")) {
    AM.pendingAddOpen = false;
    amOpenAdd();
  }
}

/* ---------------------------------------------------------------------
 * Adicionar amigo
 * ------------------------------------------------------------------- */
// Abre sempre: o @cloba (fantasma) funciona até sem conta e sem internet.
function amOpenAdd(el, prefill = "") {
  amEl("amAddInput").value = prefill || "";
  amEl("amAddError").hidden = true;
  openTobaModal("amAddModal");
  setTimeout(() => amEl("amAddInput").focus(), 50);
}

async function amAddSubmit() {
  const input = amEl("amAddInput");
  const err = amEl("amAddError");
  const btn = amEl("amAddBtn");
  err.hidden = true;
  // 👻 @cloba nunca vai pra nuvem: entra na lista na hora
  if (socialUsernameId(input.value) === SOCIAL_GHOST_ID) {
    socialSetGhost(true);
    closeTobaModal("amAddModal");
    tobaToast("👻 @Cloba aceitou na hora (ele não tem vida social)");
    amRenderHome();
    setTimeout(() => amOpenGhost(), 350);
    return;
  }
  if (AM.phase !== "on") {
    const typed = socialCleanUsername(input.value);
    if (AM.phase === "offline" || AM.phase === "loading") {
      err.textContent = "Sem nuvem agora. Amigo de verdade precisa de internet (o @cloba funciona offline 👻).";
      err.hidden = false;
      return;
    }
    closeTobaModal("amAddModal");
    AM.pendingAdd = typed;
    if (AM.phase === "login") {
      tobaToast("Entra na Conta Toba primeiro e já mando o pedido 👊");
      tobaCloudOpen();
    } else {
      tobaToast("Escolhe teu @ primeiro e já adiciono o amigo 👊");
      amOpenShare();
    }
    return;
  }
  btn.disabled = true;
  try {
    const res = await socialAddByUsername(input.value);
    if (!res.ok) {
      err.textContent = res.msg;
      err.hidden = false;
      return;
    }
    // Ele já tinha me pedido? Adicionar = aceitar (o pedido some).
    if (AM.requests.some((r) => r.uid === res.uid)) await socialReject(res.uid).catch(() => {});
    AM.pendingAdd = "";
    closeTobaModal("amAddModal");
    tobaToast(`🤝 Pedido mandado pra @${res.name}!`);
    await amLoadLists();
  } catch (e) {
    err.textContent = tobaCloudErrorText(e);
    err.hidden = false;
  } finally {
    btn.disabled = false;
  }
}

async function amAccept(el) {
  const req = AM.requests.find((r) => r.uid === el.dataset.uid);
  if (!req) return;
  el.disabled = true;
  try {
    await socialAccept(req.uid, req);
    tobaToast(`🤝 Agora você e @${req.name} são da mesma tropa!`);
    await amLoadLists();
  } catch (e) {
    el.disabled = false;
    showPageMessage(tobaCloudErrorText(e), { title: "Não deu", icon: "📴" });
  }
}

async function amReject(el) {
  const req = AM.requests.find((r) => r.uid === el.dataset.uid);
  if (!req) return;
  const ok = await showPageMessage(`@${req.name} não vai ver teu Toba. Dá pra adicionar depois se quiser.`, { title: "Recusar o pedido?", icon: "🙅", confirm: true, confirmLabel: "Recusar" });
  if (!ok) return;
  try {
    await socialReject(req.uid);
  } catch (e) {
    showPageMessage(tobaCloudErrorText(e), { title: "Não deu", icon: "📴" });
    return;
  }
  await amLoadLists();
}

async function amRemove(el) {
  const uid = el.dataset.uid;
  const f = (AM.friends || []).find((x) => x.uid === uid);
  const name = f ? (f.vitrine ? amPlayerName(f.vitrine) : f.name) : "esse amigo";
  const ok = await showPageMessage(`Vocês param de ver o Toba um do outro na hora. Dá pra adicionar de novo depois.`, { title: `Desfazer com @${name}?`, icon: "💔", confirm: true, confirmLabel: "Desfazer" });
  if (!ok) return;
  if (!navigator.onLine || !(await socialRemove(uid))) {
    showPageMessage("Não falei com a nuvem, então nada mudou. Tenta de novo com internet.", { title: "Não deu", icon: "📴" });
    return;
  }
  if (AM.friend && AM.friend.uid === uid) amCloseFriend();
  await amLoadLists();
}

/* ---------------------------------------------------------------------
 * Compartilhar / ligar / editar
 * ------------------------------------------------------------------- */
function amShareLink(username) {
  const base = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
  return `${base}Toba-Amigos.html?add=${encodeURIComponent(username)}`;
}

function amOpenShare() {
  if (AM.phase === "login") return tobaCloudOpen();
  if (AM.phase !== "on" && AM.phase !== "off") return;
  const me = socialMyState();
  AM.editing = AM.phase === "off";
  AM.shareDraft = { username: me.username || socialDefaultName(), show: { ...me.show } };
  amRenderShare();
  openTobaModal("amShareModal");
}

function amRenderShare() {
  const me = socialMyState();
  const body = amEl("amShareBody");
  const footer = amEl("amShareFooter");
  footer.hidden = false;
  if (AM.editing) {
    const d = AM.shareDraft;
    const chips = SOCIAL_SECTIONS.map((s) => `<button type="button" class="tc-chip${d.show[s.id] ? " is-on" : ""}" data-click="amToggleSection" data-id="${s.id}">${s.icon} ${escapeHtml(s.name)}</button>`).join("");
    body.innerHTML = `
      <div class="form-group">
        <label for="amUsername" class="am-label-help">Teu username <button type="button" class="am-help-btn" data-click="amHelp" data-help="username" aria-label="Sobre o username">❔</button></label>
        <div class="am-at-field">
          <span>@</span>
          <input class="form-control" id="amUsername" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="ClobaMonstro" value="${escapeHtml(d.username)}" data-input="amDraftName" />
        </div>
        <small class="am-hint">É assim que a tropa te acha e te vê. Letras, números, _ e ponto. Maiúscula vale só pro visual.</small>
      </div>
      <div class="toba-settings-label am-label-help">O que os amigos veem <button type="button" class="am-help-btn" data-click="amHelp" data-help="privacidade" aria-label="O que os amigos veem">❔</button></div>
      <div class="tc-chips">
        <span class="tc-chip is-on is-fixed">⭐ Nível, XP e troféus</span>
        ${chips}
        <span class="tc-chip is-locked">💰 Bank 🔒 nunca</span>
      </div>
      <p class="am-hint">Desligado = os números e os troféus daquele app somem da tua vitrine. Ninguém vê treino por treino, tarefa, receita, lugar ou dinheiro: só os totais.</p>
      <div class="tc-error" id="amShareError" hidden></div>`;
    footer.innerHTML = `<button type="button" class="btn btn-primary" id="amShareSave" data-click="amShareSave">${AM.phase === "on" ? "💾 Salvar" : "🚀 Ligar meu Toba social"}</button>`;
    return;
  }
  const link = amShareLink(me.username);
  body.innerHTML = `
    <div class="am-share-at">${escapeHtml(socialAt(me.username))}</div>
    <p class="toba-sheet-text am-center">Manda teu @ (ou o link) pra tropa. Quem te adicionar aparece em 🔔 Pedidos pra você aceitar.</p>
    <div class="am-share-link">${escapeHtml(link)}</div>
    <div class="toba-menu">
      <button type="button" class="toba-menu-btn" data-click="amShareSend">
        <span class="toba-menu-icon">📤</span>
        <span class="toba-menu-text"><span class="toba-menu-title">Mandar meu @</span><span class="toba-menu-desc">WhatsApp, Telegram, o que tiver aí</span></span>
      </button>
      <button type="button" class="toba-menu-btn" data-click="amShareCopy">
        <span class="toba-menu-icon">📋</span>
        <span class="toba-menu-text"><span class="toba-menu-title">Copiar o link</span><span class="toba-menu-desc">Abre direto o Adicionar com teu @</span></span>
      </button>
      <button type="button" class="toba-menu-btn" data-click="amShareEdit">
        <span class="toba-menu-icon">✏️</span>
        <span class="toba-menu-text"><span class="toba-menu-title">Trocar @ ou o que aparece</span><span class="toba-menu-desc">${SOCIAL_SECTIONS.filter((s) => me.show[s.id]).map((s) => s.icon).join(" ") || "Só nível e troféus"}</span></span>
        <span class="toba-hub-chevron">›</span>
      </button>
      <button type="button" class="toba-menu-btn is-danger" data-click="amShareOff">
        <span class="toba-menu-icon">🔕</span>
        <span class="toba-menu-text"><span class="toba-menu-title">Desligar meu Toba social</span><span class="toba-menu-desc">Tua vitrine some e o @ fica livre</span></span>
      </button>
    </div>`;
  footer.innerHTML = "";
  footer.hidden = true;
}

async function amShareSave() {
  const btn = amEl("amShareSave");
  const err = amEl("amShareError");
  const d = AM.shareDraft;
  d.username = amEl("amUsername").value;
  const problem = socialUsernameError(d.username);
  if (problem) {
    err.textContent = problem;
    err.hidden = false;
    return;
  }
  if (!tobaPlayerState || !tobaPlayerState.ok) {
    err.textContent = "Teu Perfil ainda não terminou de calcular (ou algum banco não pôde ser lido). Tenta de novo em 1 segundo.";
    err.hidden = false;
    return;
  }
  btn.disabled = true;
  err.hidden = true;
  try {
    const wasOn = AM.phase === "on";
    const res = await socialEnable({ username: d.username, show: d.show });
    if (!res.ok) {
      err.textContent = res.msg;
      err.hidden = false;
      return;
    }
    AM.phase = "on";
    AM.editing = false;
    amRenderShare();
    tobaToast(wasOn ? "Salvo ✓" : `🎉 Agora você é ${socialAt(res.state.username)}!`);
    await amLoadLists();
    if (AM.pendingAdd) {
      closeTobaModal("amShareModal");
      amOpenAdd(null, AM.pendingAdd);
    }
  } catch (e) {
    err.textContent = tobaCloudErrorText(e);
    err.hidden = false;
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
}

async function amCopyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

async function amShareSend() {
  const me = socialMyState();
  return amSendText(`Bora ver quem é mais monstro no Toba? 🏆 Me adiciona: ${socialAt(me.username)}`, amShareLink(me.username));
}

// Manda pelo Compartilhar do celular; sem ele, copia
async function amSendText(text, link = "") {
  if (navigator.share) {
    try {
      await navigator.share(link ? { title: "Toba dos amigos", text, url: link } : { text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  const full = link ? `${text}\n${link}` : text;
  const ok = await amCopyText(full);
  if (ok) tobaToast("📋 Copiado! Cola no zap da tropa");
  else showPageMessage(full, { title: "Copia e manda", icon: "📤" });
}

async function amShareCopy() {
  const ok = await amCopyText(amShareLink(socialMyState().username));
  if (ok) tobaToast("📋 Link copiado!");
  else showPageMessage(amShareLink(socialMyState().username), { title: "Copia o link", icon: "📋" });
}

async function amShareOff() {
  const ok = await showPageMessage("Tua vitrine some da nuvem e os amigos param de ver teu Toba. Tua lista de amigos fica guardada: ligou de novo, volta tudo.", { title: "Desligar o Toba social?", icon: "🔕", confirm: true, confirmLabel: "Desligar" });
  if (!ok) return;
  try {
    await socialDisable();
    AM.phase = "off";
    closeTobaModal("amShareModal");
    amRenderHome();
    tobaToast("🔕 Toba social desligado");
  } catch (e) {
    showPageMessage(tobaCloudErrorText(e), { title: "Não deu", icon: "📴" });
  }
}

/* ---------------------------------------------------------------------
 * Toba do amigo + comparador
 * ------------------------------------------------------------------- */
function amOpenFriend(el, tab = "duelo") {
  const f = amOkFriends().find((x) => x.uid === el.dataset.uid);
  if (!f) return;
  AM.friend = { uid: f.uid, vitrine: f.vitrine, ghost: false };
  AM.tab = tab;
  AM.filter = "todos";
  amShowFriend();
}

function amOpenGhost() {
  if (!tobaPlayerState) return tobaToast("⏳ Calculando teu Perfil...");
  if (!socialGhostAdded()) socialSetGhost(true);
  AM.friend = { uid: "ghost", vitrine: amGhostVitrine(), ghost: true };
  AM.tab = "duelo";
  AM.filter = "todos";
  amShowFriend();
}

function amShowFriend() {
  if (AM.friend.ghost) socialNoteFact("ghostAt");
  else socialNoteFact("duels", AM.friend.uid);
  amEl("amMainView").hidden = true;
  amEl("amFriendView").hidden = false;
  tobaSetHeader({ page: `⚔️ ${amPlayerName(AM.friend.vitrine)}`, back: "amCloseFriend" });
  AM.pull = true;
  amRenderFriend();
  window.scrollTo(0, 0);
}

function amCloseFriend() {
  AM.friend = null;
  closeTobaModal("amAchModal");
  amEl("amFriendView").hidden = true;
  amEl("amMainView").hidden = false;
  tobaSetHeader({ page: "🤝 Toba dos amigos" });
  amRenderFriends();
}

// Tem o troféu? Seção escondida = null (não sabemos).
function amHas(v, a) {
  const section = SOCIAL_CAT_SECTION[a.cat] || "base";
  if (!v.isMe && section !== "base" && !(v.show || {})[section]) return null;
  return amCleanDate((v.ach || {})[a.id]);
}

function amTierCounts(v) {
  const counts = { rgb: 0, lenda: 0, ouro: 0, prata: 0, bronze: 0 };
  const byId = new Map(PLAYER_ACHIEVEMENTS.map((a) => [a.id, a]));
  Object.keys(v.ach || {}).forEach((id) => {
    const a = byId.get(id);
    if (a && counts[a.tier] !== undefined) counts[a.tier] += 1;
  });
  return counts;
}

// Troféus que entram na conta (v1.63): festa perdida por você E pelo amigo some.
function amAchList() {
  const today = toIsoDate();
  const mine = (amMine() || {}).ach || {};
  const his = (AM.friend && AM.friend.vitrine && AM.friend.vitrine.ach) || {};
  return PLAYER_ACHIEVEMENTS.filter((a) => isPlayerSeasonShown(a, today, Boolean(mine[a.id] || his[a.id])));
}

function amVisibleTotal(v) {
  if (v.isMe) return amAchList().length;
  return amAchList().filter((a) => amHas(v, a) !== null).length;
}

// Cabo de guerra: o nó vai pro lado de quem tem mais coroa
const amKnot = (me, him) => (me + him ? 50 + ((him - me) / (me + him)) * 40 : 50);

function amRopeHtml(me, him, extra = "") {
  return `<span class="am-rope${extra}" aria-hidden="true"><i style="left:${amKnot(me, him).toFixed(1)}%"></i></span>`;
}

function amArenaHtml(mine, v, duel) {
  const side = (who, extra) => `
      <div class="am-side${extra}">
        ${socialAvatar(who, "md")}
        <strong>${escapeHtml(amPlayerName(who))}</strong>
      </div>`;
  const name = escapeHtml(amPlayerName(v));
  const gap = duel.me - duel.him;
  const far = Math.abs(gap) > (duel.me + duel.him) * 0.35; // uns 2 pra 1
  const verdict = !duel.me && !duel.him ? "Zero a zero. Quem se mexer primeiro sai na frente."
    : gap > 0 ? (far ? "Tu tá amassando. 😎🔥" : "Tu tá na frente, mas o cabo tá esticado.")
      : gap < 0 ? (far ? `${name} tá te arrastando. Bora treinar! 💪` : `${name} puxa mais, por pouco.`)
        : "Empate técnico. Nunca foi sorte. 🙏";
  return `
    <section class="am-arena" aria-label="Placar: você ${duel.me}, ${name} ${duel.him}">
      <div class="am-arena-top">
        ${side(mine, duel.me > duel.him ? " is-win" : "")}
        <p class="am-score"><b class="${gap > 0 ? "is-win" : ""}">${duel.me}</b><span>x</span><b class="${gap < 0 ? "is-win" : ""}">${duel.him}</b></p>
        ${side(v, duel.him > duel.me ? " is-win" : "")}
      </div>
      ${amRopeHtml(duel.me, duel.him, " is-big")}
      <p class="am-verdict">${verdict}</p>
    </section>`;
}

function amRenderFriend() {
  const mine = amMine();
  const box = amEl("amFriendView");
  if (!mine || !AM.friend) {
    box.innerHTML = `<div class="am-gate"><span>⏳</span><p>Calculando teu Perfil...</p></div>`;
    return;
  }
  const v = AM.friend.vitrine;
  const duel = calcAmDuel(mine, v, toIsoDate());
  if (duel.me > duel.him && !AM.friend.ghost) setTimeout(() => AM.friend && socialNoteFact("beat", AM.friend.uid), 0);
  const tabs = [["duelo", "Duelo"], ["trofeus", "Troféus"], ["perfil", "Vitrine"]];
  const old = amUpdatedDay(v);
  const stale = !AM.friend.ghost && old && old.slice(0, 7) !== toIsoDate().slice(0, 7)
    ? `<p class="am-stale">🕸️ ${escapeHtml(amPlayerName(v))} não abre o Toba desde ${isoToBrDate(old).slice(0, 5)}. Os números do mês não contam.</p>` : "";
  box.innerHTML = `
    ${amArenaHtml(mine, v, duel)}
    ${stale}
    <div class="tab-nav am-tabs" role="tablist">
      ${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${AM.tab === id}" class="tab-btn${AM.tab === id ? " active" : ""}" data-click="amTab" data-tab="${id}">${label}</button>`).join("")}
    </div>
    <div id="amTabBody"></div>`;
  amRenderTab(mine, v, duel);
  if (AM.pull) amPullRope();
  AM.pull = false;
}

// Abriu o duelo: o nó sai do meio, treme e para em quem tá ganhando
function amPullRope() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const knot = document.querySelector(".am-rope.is-big i");
  if (!knot || !knot.animate) return;
  const end = parseFloat(knot.style.left);
  const d = end - 50;
  knot.animate([{ left: "50%" }, { left: `${50 - d * 0.35}%`, offset: 0.25 }, { left: `${50 + d * 0.55}%`, offset: 0.55 }, { left: `${50 + d * 0.4}%`, offset: 0.7 }, { left: `${end}%` }], { duration: 1100, easing: "ease-in-out" });
  document.querySelectorAll(".am-arena .tp-avatar").forEach((el, i) => el.animate([{ transform: "none" }, { transform: `rotate(${i ? 9 : -9}deg) translateX(${i ? 4 : -4}px)`, offset: 0.4 }, { transform: "none" }], { duration: 1100, easing: "ease-in-out" }));
}

function amRenderTab(mine, v, duel = calcAmDuel(mine, v, toIsoDate())) {
  const body = amEl("amTabBody");
  if (AM.tab === "trofeus") body.innerHTML = amTrophiesHtml(mine, v);
  else if (AM.tab === "perfil") body.innerHTML = amFriendProfileHtml(v);
  else body.innerHTML = amDuelHtml(mine, v, duel);
}

function amTrophiesHtml(mine, v) {
  const myState = tobaPlayerState;
  const mineById = new Map(myState.achievements.map((a) => [a.id, a]));
  const filters = [["todos", "Todos"], ["eu", "Só eu"], ["ele", `Só ${amPlayerName(v).split(" ")[0]}`], ["dois", "Os dois"], ["ninguem", "Ninguém"]];
  const achList = amAchList();
  const hisName = escapeHtml(amPlayerName(v).split(" ")[0]);
  const rowsByCat = PLAYER_ACHIEVEMENT_CATS.map((cat) => {
    const items = achList.filter((a) => a.cat === cat.id);
    if (!items.length) return "";
    const hidden = items.every((a) => amHas(v, a) === null);
    const myCount = items.filter((a) => amHas(mine, a)).length;
    const hisCount = hidden ? null : items.filter((a) => amHas(v, a)).length;
    const rows = items.filter((a) => {
      const m = Boolean(amHas(mine, a));
      const h = amHas(v, a);
      switch (AM.filter) {
        case "eu": return m && !h;
        case "ele": return !m && Boolean(h);
        case "dois": return m && Boolean(h);
        case "ninguem": return !m && h !== null && !h;
        default: return true;
      }
    }).map((a) => {
      const my = mineById.get(a.id) || a;
      const myDate = amHas(mine, a);
      const hisDate = amHas(v, a);
      const mystery = !myDate && isPlayerAchievementHidden(my, myState);
      const myCell = myDate ? `<span class="am-cell is-got">✅<small>${amShortDate(myDate)}</small></span>`
        : `<span class="am-cell">🔒<small>${Math.floor((my.progress || 0) * 100)}%</small></span>`;
      const hisCell = hisDate === null ? `<span class="am-cell is-hidden">🙈<small>escondido</small></span>`
        : hisDate ? `<span class="am-cell is-got">✅<small>${amShortDate(hisDate)}</small></span>`
          : `<span class="am-cell">🔒</span>`;
      const first = myDate && hisDate ? (myDate < hisDate ? " is-me-first" : myDate > hisDate ? " is-him-first" : "") : "";
      return `
        <button type="button" class="am-trow${myDate || hisDate ? " is-some" : ""}${first}" data-click="amOpenTrophy" data-id="${a.id}">
          <span class="tp-medal tp-tier-${a.tier}${myDate ? "" : " is-locked"}">${mystery ? "❓" : a.icon}</span>
          <span class="am-trow-name"><strong>${mystery ? "???" : escapeHtml(a.name)}</strong><small>${PLAYER_TIERS[a.tier].name}${mystery && hisDate ? " · já pegou 👀" : ""}</small></span>
          ${myCell}${hisCell}
        </button>`;
    }).join("");
    if (!rows) return "";
    const open = AM.filter !== "todos" || AM.openCats.has(cat.id);
    return `
      <details class="am-cat" data-cat="${cat.id}"${open ? " open" : ""}>
        <summary class="am-cat-head">
          <span class="am-cat-top">
            <span class="am-cat-name">${cat.name}&nbsp;<span class="am-cat-chev" aria-hidden="true">›</span></span>
          </span>
          <span class="am-cat-bars">
            ${amCatBar("Você", myCount, items.length, hisCount !== null && myCount > hisCount)}
            ${amCatBar(hisName, hisCount, items.length, hisCount !== null && hisCount > myCount)}
          </span>
        </summary>
        <div class="am-cat-cols"><span></span><span></span><span>Você</span><span>${hisName}</span></div>
        ${rows}
      </details>`;
  }).join("");
  return `
    ${amMedalsHtml(mine, v)}
    <div class="tc-chips am-filters">${filters.map(([id, label]) => `<button type="button" class="tc-chip${AM.filter === id ? " is-on" : ""}" data-click="amFilter" data-filter="${id}" aria-pressed="${AM.filter === id}">${escapeHtml(label)}</button>`).join("")}</div>
    ${rowsByCat || tobaEmpty("🤷", "Nada nesse filtro", "Troca o filtro ali em cima.")}`;
}

// Quadro de medalhas: quanto cada um tem de cada cor
function amMedalsHtml(mine, v) {
  const line = (who) => {
    const counts = amTierCounts(who);
    const got = amAchList().filter((a) => amHas(who, a)).length;
    return `<tr><th scope="row">${escapeHtml(amPlayerName(who))}</th>${AM_TIER_ORDER.map((t) => `<td class="${counts[t] ? "" : "is-zero"}">${counts[t]}</td>`).join("")}<td class="am-medal-sum">${got}<small>/${amVisibleTotal(who)}</small></td></tr>`;
  };
  return `<table class="am-medals"><thead><tr><td></td>${AM_TIER_ORDER.map((t) => `<th scope="col" aria-label="${PLAYER_TIERS[t].name}">${AM_TIER_ICON[t]}</th>`).join("")}<th scope="col" aria-label="Total">🏆</th></tr></thead><tbody>${line(mine)}${line(v)}</tbody></table>`;
}

// Barrinha de % da categoria (v1.63, estilo PS5): quem tá na frente ganha 👑
function amCatBar(name, count, total, win) {
  if (count === null) return `<span class="am-cb is-hidden"><span class="am-cb-top"><small>${name}</small><b>🙈</b></span>${renderPlayerBar(0)}</span>`;
  return `<span class="am-cb${win ? " is-win" : ""}"><span class="am-cb-top"><small>${win ? "👑 " : ""}${name}</small><b>${count} de ${total}</b></span>${renderPlayerBar(total ? count / total : 0)}</span>`;
}

function amOpenTrophy(el) {
  const a = PLAYER_ACHIEVEMENTS.find((x) => x.id === el.dataset.id);
  if (!a || !AM.friend) return;
  const mine = amMine();
  const v = AM.friend.vitrine;
  const my = tobaPlayerState.achievements.find((x) => x.id === a.id) || a;
  const myDate = amHas(mine, a);
  const hisDate = amHas(v, a);
  const mystery = !myDate && isPlayerAchievementHidden(my, tobaPlayerState);
  const name = amPlayerName(v);
  let first = "";
  if (myDate && hisDate) first = myDate < hisDate ? "⚡ Você pegou primeiro!" : myDate > hisDate ? `⚡ ${escapeHtml(name)} pegou primeiro` : "🤝 Pegaram no mesmo dia";
  amEl("amAchTitle").textContent = mystery ? "🏆 Troféu secreto" : "🏆 Troféu";
  amEl("amAchBody").innerHTML = `
    <div class="pf-ach-detail">
      <span class="tp-medal tp-tier-${a.tier} is-big${myDate ? "" : " is-locked"}">${mystery ? "❓" : a.icon}</span>
      <strong>${mystery ? "???" : escapeHtml(a.name)}</strong>
      <span class="pf-tier pf-tier-${a.tier}">${PLAYER_TIERS[a.tier].name} · +${formatPlayerNumber(my.xp ?? PLAYER_TIERS[a.tier].xp)} XP</span>
      <p>${mystery ? "Segredo. Desbloqueia pra descobrir. 🤫" : escapeHtml(myDate ? a.desc : a.hint)}</p>
      <div class="am-ach-two">
        <span><b>Você</b>${myDate ? `✅ ${isoToBrDate(myDate)}` : `🔒 ${Math.floor((my.progress || 0) * 100)}%`}</span>
        <span><b>${escapeHtml(name)}</b>${hisDate === null ? "🙈 escondeu" : hisDate ? `✅ ${escapeHtml(isoToBrDate(hisDate))}` : "🔒 ainda não"}</span>
      </div>
      ${first ? `<span class="tp-chip">${first}</span>` : ""}
    </div>`;
  openTobaModal("amAchModal");
}

// Boneco do mapa de calor a partir dos níveis 1-5 da vitrine (sem os pontos crus).
function amMuscleMap(levels) {
  if (typeof drawMuscleBody !== "function") return "";
  return drawMuscleBody((group) => Math.min(5, Math.max(0, Math.round(Number((levels || {})[group]) || 0))));
}

function amHeatHtml(mine, v, shown) {
  const name = escapeHtml(amPlayerName(v).split(" ")[0]);
  const hisLevels = shown ? v.heat : null;
  const sum = (lv) => Object.values(lv || {}).reduce((t, n) => t + (Number(n) || 0), 0);
  let line = "";
  if (hisLevels && mine.heat) {
    const a = Object.keys(mine.heat).length;
    const b = Object.keys(hisLevels).length;
    line = a > b ? "Tu treina mais músculo diferente. Corpo completo vibes. 💪" : b > a ? `${name} espalha mais o treino. Bora variar! 🔥` : sum(mine.heat) >= sum(hisLevels) ? "Mesma quantidade de músculo, mas o teu tá mais quente. 🌶️" : `Empate de músculo, mas o de ${name} tá mais quente. 🥵`;
  }
  return `
    <div class="am-heat">
      <div class="am-heat-title">🔥 Mapa de calor <small>(vida toda)</small></div>
      <div class="am-heat-two">
        <figure><figcaption>Você</figcaption>${mine.heat ? amMuscleMap(mine.heat) : `<div class="am-heat-empty">Sem treino ainda 🦗</div>`}</figure>
        <figure><figcaption>${name}</figcaption>${!shown ? `<div class="am-heat-empty">🙈 escondido</div>` : hisLevels ? amMuscleMap(hisLevels) : `<div class="am-heat-empty">⏳ aparece quando o Toba de ${name} atualizar</div>`}</figure>
      </div>
      ${line ? `<p class="am-heat-line">${line}</p>` : ""}
    </div>`;
}

function amDuelHtml(mine, v, duel) {
  const name = escapeHtml(amPlayerName(v).split(" ")[0]);
  const fmt = (x, s) => {
    if (x === null) return "--";
    const unit = s.unit === "dias" && Number(x) === 1 ? "dia" : s.unit;
    return `${amNum(x, s.dec || 0)}${unit ? ` <small>${unit}</small>` : ""}`;
  };
  const rowHtml = (r) => {
    const sum = (r.a || 0) + (r.b || 0);
    const hisWhy = { escondido: "🙈", mes: "sumiu", velho: "sumiu" }[r.why];
    return `
        <div class="am-duel-row${r.win ? ` is-${r.win}` : ""}">
          <span class="am-duel-val">${fmt(r.a, r.stat)}</span>
          <span class="am-duel-label">${r.stat.icon} ${escapeHtml(r.stat.label)}</span>
          <span class="am-duel-val is-right">${hisWhy ? `<small>${hisWhy}</small>` : fmt(r.b, r.stat)}</span>
          ${sum && r.b !== null && !r.stat.noCrown ? `<i class="am-split" style="--me:${((r.a || 0) / sum * 100).toFixed(1)}%"></i>` : ""}
        </div>`;
  };
  const chase = duel.chase.map((c) => `
      <li><span>${c.stat.icon} ${escapeHtml(c.stat.label)}</span><b>+${amNum(c.need, c.stat.dec || 0)}${c.stat.unit ? ` ${c.stat.unit}` : ""}</b></li>`).join("");
  return `
    ${chase ? `<section class="am-chase"><h3>👑 Coroa mais perto de virar</h3><ul>${chase}</ul></section>` : ""}
    <div class="am-mods">
      ${duel.modules.map((mod) => `
      <details class="am-mod" data-mod="${mod.id}"${AM.openMods.has(mod.id) ? " open" : ""}>
        <summary>
          <span class="am-mod-name">${mod.icon} ${mod.name}</span>
          ${mod.hidden ? `<span class="am-mod-hidden">🙈 escondido</span>` : mod.id === "health" ? "" : `${amRopeHtml(mod.me, mod.him)}<span class="am-mod-score"><b class="${mod.me > mod.him ? "is-win" : ""}">${mod.me}</b> x <b class="${mod.him > mod.me ? "is-win" : ""}">${mod.him}</b></span>`}
        </summary>
        <div class="am-duel">${mod.rows.map(rowHtml).join("")}</div>
        ${mod.heat ? amHeatHtml(mine, v, !mod.hidden) : ""}
      </details>`).join("")}
    </div>
    <button type="button" class="btn btn-secondary am-tease" data-click="amTease">📣 ${duel.me > duel.him ? `Zoar ${name}` : duel.him > duel.me ? "Pedir revanche" : "Chamar pro desempate"}</button>`;
}

// Zoeira pronta pro grupo: só o placar, nada além do que tá na tela
function amTease() {
  const mine = amMine();
  if (!mine || !AM.friend) return;
  const v = AM.friend.vitrine;
  const duel = calcAmDuel(mine, v, toIsoDate());
  const name = AM.friend.ghost ? "o Cloba fantasma" : amPlayerName(v);
  const score = `${Math.max(duel.me, duel.him)} x ${Math.min(duel.me, duel.him)}`;
  const text = duel.me > duel.him ? `Tô amassando ${name} no Toba: ${score} 👑 Nunca foi sorte.`
    : duel.him > duel.me ? `${name[0].toUpperCase()}${name.slice(1)} tá ganhando de mim no Toba: ${score}. Por enquanto. 😤`
      : `Eu e ${name} empatados no Toba: ${score}. Alguém vai ter que treinar hoje. 🙏`;
  return amSendText(text);
}

function amFriendProfileHtml(v) {
  const name = escapeHtml(amPlayerName(v));
  const shares = SOCIAL_SECTIONS.filter((s) => (v.show || {})[s.id]).map((s) => `<span class="tp-chip">${s.icon} ${escapeHtml(s.name)}</span>`).join("");
  return `
    <section class="card pf-hero am-hero">
      ${typeof renderPlayerFx === "function" && /^[a-z0-9-]+$/.test(v.look?.bg || "") ? `<span class="pf-hero-glow tp-bg-${v.look.bg}" aria-hidden="true"></span>${renderPlayerFx(v.look.bg)}` : ""}
      ${socialAvatar(v, "lg")}
      <div class="pf-hero-title">${escapeHtml(v.look?.titleIcon || "")} ${escapeHtml(v.look?.title || "")}</div>
      <div class="pf-hero-level">${name} · Nível ${Number(v.level) || 1}</div>
      ${renderPlayerBar(Number(v.ratio) || 0)}
      <div class="pf-hero-xp"><span>${formatPlayerNumber(v.into)} / ${formatPlayerNumber(v.need)} XP</span><span>✨ ${formatPlayerNumber(v.xp)} XP total</span></div>
      ${AM.friend && AM.friend.ghost ? `<p class="am-updated">Ele copia teu Toba e mexe um pouquinho todo dia. É de mentira e só existe na tua tela.</p>` : ""}
      <div class="am-updated">${v.username ? `${escapeHtml(socialAt(v.username))} · ` : ""}atualizado ${escapeHtml(amAgo(v.updatedAt) || "--")}</div>
    </section>
    <div class="section-title">👀 O que ${AM.friend && AM.friend.ghost ? "o Cloba" : name} mostra</div>
    <div class="tc-chips">${shares || `<span class="tp-chip">⭐ Só nível e troféus</span>`}</div>
    ${AM.friend && !AM.friend.ghost ? `<button type="button" class="btn btn-secondary am-unfriend" data-click="amRemove" data-uid="${escapeHtml(AM.friend.uid)}">💔 Desfazer amizade</button>` : ""}
    ${AM.friend && AM.friend.ghost ? `<button type="button" class="btn btn-secondary am-unfriend" data-click="amRemoveGhost">👻 Mandar o Cloba embora</button>` : ""}`;
}

/* ---------------------------------------------------------------------
 * ❔ Ajuda (jeito Toberson de explicar)
 * ------------------------------------------------------------------- */
const AM_HELP = {
  geral: {
    title: "🤝 Como funciona o Toba dos amigos",
    html: `
      <p><b>1. Escolhe teu @.</b> Em 📤 Meu @ tu cria um username (tipo <b>@ClobaMonstro</b>). Ninguém mais pega o mesmo.</p>
      <p><b>2. Chama a tropa.</b> Manda teu @ ou o link pros amigos. Ou toca em ➕ e digita o @ deles.</p>
      <p><b>3. Aceita o pedido.</b> Quem te adicionar aparece em 🔔 Pedidos. Aceitou, um vê o Toba do outro.</p>
      <p><b>4. Corre.</b> Cada amigo tem uma raia e quem tem mais vai na frente. O mês zera pra todo mundo no dia 1º, então ninguém larga perdendo.</p>
      <p><b>5. X1.</b> Toca na raia do amigo e compara: Duelo dos números, Troféus estilo PS5 e a Vitrine do amigo.</p>
      <p>🔒 Teus dados de verdade nunca saem daqui: o amigo vê só um <b>resumo</b> (nível, troféus e totais). O 💰 Bank não aparece nunca, nem se tu pedir com jeitinho.</p>
      <p>👻 Sem amigo ainda? Adiciona o <b>@cloba</b>: o Cloba fantasma copia teu Toba, mexe um pouquinho e vira teu sparring. Funciona até sem conta.</p>`,
  },
  privacidade: {
    title: "🙈 O que os amigos veem",
    html: `
      <p>Sempre: teu <b>@</b>, avatar, título, <b>nível, XP e troféus</b>.</p>
      <p>Cada chip ligado mostra os <b>totais</b> daquele app: 🏋️ treinos, kg levantado, km, streak · ✅ tarefas feitas · 🍳 pratos feitos · 🏁 abastecidas, km e viagens do Toba Drive · 📍 lugares e cidades.</p>
      <p>Desligou um chip? Os números e os troféus daquele app somem da tua vitrine (o amigo vê 🙈).</p>
      <p>⚖️ <b>Teu peso</b> vem desligado. Só aparece se tu ligar.</p>
      <p>Nunca aparece: 💰 Bank, treino por treino, nome de tarefa, receita, lista de lugares, endereço. Isso fica só contigo. 🤐</p>
      <p>A vitrine se atualiza sozinha quando teu Perfil muda (abrindo o portal, o Perfil ou esta tela).</p>`,
  },
  username: {
    title: "🏷️ Username",
    html: `
      <p>É o teu nome na tropa: <b>3 a 20</b> letras sem acento, números, <b>_</b> ou ponto.</p>
      <p>Maiúscula é só visual: <b>@ClobaMonstro</b> e <b>@clobamonstro</b> são o mesmo, então ninguém te imita trocando uma letrinha. 😏</p>
      <p>O <b>@cloba</b> é do fantasma 👻, esse ninguém pega.</p>
      <p>Dá pra trocar quando quiser. O @ antigo fica livre e os amigos continuam amigos.</p>`,
  },
  trofeus: {
    title: "🏆 Comparar troféus",
    html: `
      <p>Igual o comparador do PS5: cada categoria mostra quantos troféus cada um pegou e uma barrinha pra cada um. Quem tá na frente ganha 👑.</p>
      <p>Abre a categoria e cada linha é um troféu, com <b>Você</b> de um lado e o amigo do outro.</p>
      <p>✅ + data = pegou. 🔒 = ainda não (do teu lado mostra quanto falta em %). 🙈 = o amigo escondeu esse app.</p>
      <p>⚡ do lado de quem pegou <b>primeiro</b>. Toca no troféu pra ver os detalhes.</p>
      <p>Os filtros mostram o que <b>só tu tem</b> (pra tirar sarro), o que <b>só o amigo tem</b> (pra correr atrás), o que os dois têm e o que ninguém pegou.</p>
      <p>❓ Troféu secreto continua secreto até TU pegar. Se o amigo já tem, aparece "já pegou 👀".</p>
      <p>🎉 Sazonais: troféu de festa (Páscoa, Halloween, Natal...). Festa que passou e ninguém pegou some da conta.</p>
      <p>🥉 Bronze · 🥈 Prata · 🥇 Ouro · 💎 Lendária.</p>`,
  },
  duelo: {
    title: "👑 Placar do Duelo",
    html: `
      <p>O duelo é separado por app do Toba: 🎮 Perfil, 🫀 Health, 🏋️ Fit, ⚡ Routine, 🍳 Kitchen, 🏁 Racing e 🌎 Tourism. Cada um tem o placarzinho dele.</p>
      <p>Cada número vale um ponto pra quem tiver mais: ganhou a linha, leva a 👑.</p>
      <p>O placar soma as coroas. Empate na linha não vale ponto, e o ⚖️ peso não tem coroa (não é competição de quem pesa mais 😂).</p>
      <p>O nó do cabo vai pro lado de quem tem mais coroa.</p>
      <p>Linha 🙈 = o amigo escondeu aquele app, então não conta. Se ele sumiu e não abriu o Toba neste mês, os números do mês dele também não contam.</p>
      <p>🔥 No 🏋️ Fit tem o mapa de calor dos dois lado a lado: dá pra ver quem pula perna. 🦩</p>
      <p>Ganhou o placar contra um amigo de verdade? Tem troféu 🤝 Amizade esperando por ti. (Ganhar do Cloba não conta, ele é de mentira. 👻)</p>`,
  },
  adicionar: {
    title: "➕ Adicionar amigo",
    html: `
      <p>Digita o <b>@</b> do amigo (sem o @ também vale). Ele recebe o pedido em 🔔.</p>
      <p>👻 Digita <b>cloba</b> pra adicionar o Cloba fantasma: ele aceita na hora e funciona até sem conta.</p>
      <p>Mandou o pedido? Ele já pode ver o teu Toba. Tu vê o dele quando ele <b>aceitar</b>.</p>
      <p>Mudou de ideia? Toca em <b>Cancelar</b> na lista. Desfazer a amizade corta o acesso dos dois na hora. 💔</p>`,
  },
};

function amHelp(key) {
  const help = AM_HELP[key] || AM_HELP.geral;
  amEl("amHelpTitle").textContent = help.title;
  amEl("amHelpBody").innerHTML = help.html;
  openTobaModal("amHelpModal");
}

/* ---------------------------------------------------------------------
 * Ações e partida
 * ------------------------------------------------------------------- */
tobaActions({
  amRefresh: () => {
    if (AM.phase === "offline" || AM.phase === "loading") return amStart();
    if (AM.phase === "on") return amLoadLists().then(() => {
      if (AM.friend && !AM.friend.ghost) {
        const f = (AM.friends || []).find((x) => x.uid === AM.friend.uid && x.status === "ok");
        if (f) {
          AM.friend.vitrine = f.vitrine;
          amRenderFriend();
        } else amCloseFriend();
      }
    });
    return null;
  },
  amOpenAdd: () => amOpenAdd(),
  amAddSubmit,
  amAccept,
  amReject,
  amRemove,
  amOpenShare,
  amShareSave,
  amShareSend,
  amShareCopy,
  amShareOff,
  amShareEdit: () => {
    const me = socialMyState();
    AM.editing = true;
    AM.shareDraft = { username: me.username, show: { ...me.show } };
    amRenderShare();
  },
  amToggleSection: (el) => {
    const id = el.dataset.id;
    AM.shareDraft.show[id] = !AM.shareDraft.show[id];
    el.classList.toggle("is-on", AM.shareDraft.show[id]);
  },
  amDraftName: (el) => {
    AM.shareDraft.username = el.value;
  },
  amOpenFriend,
  amOpenGhost,
  amAddGhost: () => amOpenAdd(null, "cloba"),
  amRemoveGhost: async () => {
    const ok = await showPageMessage("Ele some da tua lista. Saudade bateu? É só adicionar o @cloba de novo.", { title: "Mandar o Cloba embora?", icon: "👻", confirm: true, confirmLabel: "Tchau, Cloba" });
    if (!ok) return;
    socialSetGhost(false);
    amCloseFriend();
    amRenderHome();
    tobaToast("👻 O Cloba vazou. Volta quando quiser.");
  },
  amCloseFriend,
  amTab: (el) => {
    AM.tab = el.dataset.tab;
    amRenderFriend();
  },
  amFilter: (el) => {
    AM.filter = el.dataset.filter;
    amRenderTab(amMine(), AM.friend.vitrine);
  },
  amOpenTrophy,
  amHelp: (el) => amHelp(el.dataset.help !== "geral" || !AM.friend ? el.dataset.help : { duelo: "duelo", trofeus: "trofeus", perfil: "privacidade" }[AM.tab]),
  amRace: (el) => {
    AM.race = el.dataset.id;
    amRenderFriends();
  },
  amMoreNews: () => {
    AM.moreNews = true;
    amRenderFriends();
  },
  amOpenNews,
  amTease,
});

document.addEventListener("toba:social-user", (event) => amOnUser(event.detail));
document.addEventListener("toba:player", () => {
  if (!AM.friend) amRenderFriends();
  if (AM.friend) {
    if (AM.friend.ghost) AM.friend.vitrine = amGhostVitrine();
    amRenderFriend();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(location.search);
  // Tira o ?add=/?open= da barra: recarregar não abre de novo
  if (location.search) history.replaceState(null, "", location.pathname);
  AM.pendingAdd = socialCleanUsername(params.get("add") || "");
  const open = params.get("open");
  if (open === "ghost") setTimeout(() => (socialGhostAdded() ? amOpenGhost() : amOpenAdd(null, "cloba")), 400);
  if (open === "share") AM.pendingShare = true;
  if (open === "add" && !AM.pendingAdd) AM.pendingAddOpen = true;
  amRenderHome();
  tobaPlayerCheck();
  amStart();
});

// Lembra quais categorias de troféu ficaram abertas (o redesenho não fecha)
document.addEventListener("toggle", (event) => {
  const el = event.target;
  if (!(el instanceof Element)) return;
  if (el.matches(".am-mod")) {
    if (el.open) AM.openMods.add(el.dataset.mod);
    else AM.openMods.delete(el.dataset.mod);
    return;
  }
  if (!el.matches(".am-cat") || AM.filter !== "todos") return;
  if (el.open) AM.openCats.add(el.dataset.cat);
  else AM.openCats.delete(el.dataset.cat);
}, true);
