/* =====================================================================
 * Toba Routine · 🏠 Toba Launcher (v2.82, APK 4.3) · tela de ajustes
 * A tela inicial é do APK (HomeActivity.java). Os ajustes moram SÓ no APK
 * (TOBA_NATIVE.launcherStatus/launcherCfg): são deste celular, não vão pro
 * banco nem pra nuvem. Hora de deitar/acordar vem do 👿 Boss do Sono quando
 * ele tá ligado (só leitura).
 * ===================================================================== */
let launcherState = null;

const launcherHasBridge = () => Boolean(TOBA_NATIVE && typeof TOBA_NATIVE.launcherStatus === "function");

function launcherRead() {
  if (!launcherHasBridge()) return;
  try {
    launcherState = JSON.parse(TOBA_NATIVE.launcherStatus());
    launcherState.notif = TOBA_NATIVE.hasNotificationAccess();
  } catch (err) {
    console.error("launcher", err);
    launcherState = null;
  }
}

// As horas que valem agora: do Boss quando tá sincronizado, senão as da mão
function launcherHours(cfg) {
  const boss = launcherFeed().sleep;
  const live = Boolean(boss && boss.bed);
  const synced = live && cfg.sync !== false;
  return { boss, live, synced, bed: synced ? boss.bed : cfg.bed, wake: (synced && boss.wake) || cfg.wake };
}

// Anel de 24 h com meia-noite em cima: apagado = hora de dormir
function launcherDayRing({ bed, wake }) {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const [a, b] = [min(bed), min(wake)];
  const day = "var(--c-ouro)";
  const night = "var(--c-roxo)";
  const parts = a > b
    ? [{ value: b, color: night }, { value: a - b, color: day }, { value: 1440 - a, color: night }]
    : [{ value: a, color: day }, { value: b - a, color: night }, { value: 1440 - b, color: day }];
  return tobaRing({ parts, total: 1440, top: "Deita", value: escapeHtml(bed), bottom: `acorda ${escapeHtml(wake)}`, label: `Modo noite: deita ${bed}, acorda ${wake}` });
}

function launcherTopHtml(s) {
  if (s.on && s.isDefault) {
    const h = launcherHours(s.cfg);
    return `<section class="card toba-hero"><div class="toba-hero-main">${launcherDayRing(h)}
      <div class="toba-hero-side"><div class="toba-hero-top"><span class="toba-hero-label">Hoje</span><span class="toba-hero-chip" style="--rc:var(--green)">Ligado</span></div>
        ${s.saved ? `<div class="toba-hero-big">${s.saved} <small>${s.saved === 1 ? "vez" : "vezes"}</small></div><div class="toba-hero-line">✋ Tu deixou o app quieto. Orgulho!</div>`
    : `<div class="toba-hero-big is-text">É a tua tela inicial</div><div class="toba-hero-line">Aperta o Home e olha ele lá.</div>`}
        ${h.synced ? `<div class="toba-hero-line">${h.boss.icon} No horário do Boss</div>` : ""}</div></div></section>`;
  }
  if (s.on) {
    return `<section class="card ln-top"><b>🟡 Falta escolher ele</b><p>Na tela que abrir, toca em <strong>Toba</strong>.</p>
      <div class="ln-actions"><button type="button" class="btn btn-primary" data-click="launcherPick">Escolher a tela inicial</button>
      <button type="button" class="btn btn-secondary" data-click="launcherOff">Deixa pra lá</button></div></section>`;
  }
  return `<section class="card ln-top"><b>Celular que te ajuda a largar o celular</b><p>De dia mostra a tua vez. De noite os apps que sugam vão dormir.</p>
    <div class="ln-actions"><button type="button" class="btn btn-primary" data-click="launcherOn">🚀 Ligar o Toba Launcher</button></div></section>
    ${s.crashed ? `<section class="card"><p>⚠️ Ele caiu 3 vezes seguidas e se desligou sozinho pra não te prender. Me conta o que tu tava fazendo.</p></section>` : ""}`;
}

function launcherFixesHtml(s) {
  const list = [
    [s.usage, "launcherUsage", "Acesso ao uso desligado", "Sem ele eu não sei quantas vezes tu abriu cada app."],
    [s.notif, "launcherNotif", "Acesso às notificações desligado", "badges" in s.cfg ? "Sem ele não aparece quantas mensagens novas tem." : "Sem ele não aparece a música tocando."],
  ].filter(([ok]) => ok === false);
  return list.length ? `<section class="card"><div class="card-title">🚧 Pra ficar redondo</div>${list.map(([, act, title, body]) => `
    <div class="ln-fix"><span><strong>${title}</strong><small>${body}</small></span><button type="button" class="btn btn-primary btn-sm" data-click="${act}">Arrumar</button></div>`).join("")}</section>` : "";
}

/* ---------------- Peças ---------------- */

// Ajustes novos precisam do APK 4.4; no 4.3 aparece só o que ele entende
const launcherIs44 = () => typeof TOBA_NATIVE.launcherApps === "function";

// Do APK 4.6 em diante: 🍄 Cogumelos e a tela limpa
const launcherIs46 = () => "clean" in launcherState.cfg;
// Do APK 4.7 em diante: 🌦️ clima
const launcherIs47 = () => "weather" in launcherState.cfg;

// Do APK 4.8 em diante: 💬 cartão do Cloba e apps vigiados
const launcherIs48 = () => "talk" in launcherState.cfg;

const LAUNCHER_PALS = [["floresta", "Floresta"], ["aurora", "Aurora"], ["oceano", "Oceano"], ["brasa", "Brasa"]];

const LAUNCHER_COLORS = {
  talk: "var(--c-coral)", lock: "var(--c-roxo)", gray: "var(--muted)", favs: "var(--c-ouro)", hidden: "var(--c-azul)", byUse: "var(--c-verde)", drain: "var(--c-coral)",
  clean: "var(--c-azul)", weather: "var(--c-ouro)", card: "var(--c-coral)", foot: "var(--c-verde)", alarm: "var(--c-ouro)", events: "var(--c-azul)", media: "var(--c-rosa)", badges: "var(--c-verde)", toba: "var(--c-roxo)", cloba: "var(--c-coral)",
};

const launcherSwitch = (key, icon, title, body, on = launcherState.cfg[key]) => `
  <label class="toba-row${on ? " is-lit" : ""}" style="--rc:${LAUNCHER_COLORS[key]}"><span class="toba-row-icon" aria-hidden="true">${icon}</span>
    <span class="toba-row-body"><span class="toba-row-name">${title}</span><span class="toba-row-sub">${body}</span></span>
    <input type="checkbox" data-change="launcherFlag" data-k="${key}"${on ? " checked" : ""} /></label>`;

const launcherLink = (what, icon, title, body, count) => `
  <button type="button" class="toba-row" style="--rc:${LAUNCHER_COLORS[what]}" data-click="launcherList" data-v="${what}"><span class="toba-row-icon" aria-hidden="true">${icon}</span>
    <span class="toba-row-body"><span class="toba-row-name">${title}</span><span class="toba-row-sub">${body}</span></span>
    <span class="toba-row-num"><b>${count}</b><small>${count === 1 ? "app" : "apps"}</small></span></button>`;

function launcherNightHtml(cfg) {
  const { boss, live, synced } = launcherHours(cfg);
  if (synced) {
    return `<div class="toba-row is-lit" style="--rc:var(--c-roxo)"><span class="toba-row-icon" aria-hidden="true">${boss.icon}</span>
      <span class="toba-row-body"><span class="toba-row-name">Sincronizado com o Boss do Sono</span><span class="toba-row-sub">Mudou lá, muda aqui.</span></span></div>
      ${launcherIs44() ? `<button type="button" class="btn btn-secondary" data-click="launcherSync" data-v="0">Escolher os horários na mão</button>` : ""}`;
  }
  return `<button type="button" class="btn btn-primary" data-click="launcherSync" data-v="1">👿 Sincronizar com o Boss do Sono</button>
    <p class="ln-gap">${live ? `O Boss quer: deita ${boss.bed}${boss.wake ? `, acorda ${boss.wake}` : ""}.` : "Sem luta rolando ainda. O botão te leva pro desafio, e os horários vêm de lá."}</p>
    <div class="ln-hours"><label>Deitar<input type="time" class="form-control" value="${escapeHtml(cfg.bed)}" data-change="launcherHour" data-k="bed" /></label>
    <label>Acordar<input type="time" class="form-control" value="${escapeHtml(cfg.wake)}" data-change="launcherHour" data-k="wake" /></label></div>`;
}

/* ---------------- 🎨 Tela: o espelho do celular (v3.47) ---------------- */

// O que dá pra ligar na tela inicial: [chave, emoji, nome, o que faz]. Só entra o que o APK entende
function launcherParts(cfg) {
  const own = (key, ...rest) => (key in cfg ? [[key, ...rest]] : []);
  const day = cfg.clean ? [] : [
    launcherIs48() ? ["card", "💬", "Cartão do Cloba", "Eu falo do teu dia e mostro a próxima coisa."] : ["card", "🍴", "Cartão da vez", "A refeição ou tarefa da hora."],
    ["foot", "📌", "Quadrados", launcherState.tiles ? "Os três são teus. Toca neles aqui embaixo pra trocar." : "Tarefas, plantas e Boss da Dieta."],
  ];
  return [
    ...own("clean", "🧹", "Tela limpa", "De dia, só relógio, apps e o Cloba."),
    ...day,
    ...own("weather", "🌦️", "Clima", cfg.clean ? "A próxima hora numa linha." : "Hoje e amanhã: 7h, 12h, 16h e 20h."),
    ["alarm", "⏰", "Despertador", "A hora do Tobarme embaixo do relógio."],
    ["events", "📅", "Evento", "O que vem no Toba Calendar."],
    ["media", "🎵", "Música", "Pausa e pula sem abrir o app."],
    ...own("badges", "✉️", "Mensagens", "Quantas tem, do lado do app."),
    ...(cfg.clean ? [] : [["toba", "🏰", "Botão do Toba", launcherIs47() ? "Mais atalhos, embaixo do Cloba." : "Mais atalhos, no fim da fileira de baixo."]]),
    ["cloba", "🤖", "Botão do Cloba", "Um toque e a gente conversa."],
    ["gray", "🩶", "Ícones sem cor", "Colorido chama o dedo. Cinza não."],
  ];
}

// Ícone de verdade do app, se o 📱 Toba Screen já trouxe; senão a primeira letra
let launcherIcons = null;
function launcherAppIcon(a) {
  if (!launcherIcons) {
    try { launcherIcons = JSON.parse(localStorage.getItem("toba_screen_icons")) || {}; } catch (err) { launcherIcons = {}; }
  }
  const src = launcherIcons[a.pkg];
  return `<i class="ln-ico" style="--rc:${tobaColorOf(a.pkg)}" aria-hidden="true">${/^data:image\/png;base64,[\w+/=]+$/.test(src || "") ? `<img src="${src}" alt="" />` : escapeHtml([...a.name][0] || "?")}</i>`;
}

let launcherFresh = ""; // parte que acabou de ligar: aparece com um pulinho

// Desenho da tela inicial com o que tá ligado agora, na mesma ordem do HomeActivity. As horas e os textos são de exemplo
function launcherMirrorHtml(cfg) {
  const has = (key) => cfg[key] && !(cfg.clean && ["card", "foot", "toba"].includes(key));
  const part = (key, html) => (has(key) ? `<span class="ln-m-${key}${launcherFresh === key ? " is-fresh" : ""}">${html}</span>` : "");
  const apps = launcherAppList();
  const favs = launcherFavList().map((k) => apps.find((a) => a.key === k)).filter(Boolean).slice(0, 5);
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const tiles = launcherState.tiles && cfg.slots ? cfg.slots.map((id) => launcherState.tiles.find((t) => t.id === id)).filter(Boolean).map((t) => t.emoji) : ["📌", "🌱", "👹"];
  return `<div class="ln-mirror ln-pal-${cfg.bg === "meu" ? "meu" : cfg.pal}${cfg.gray ? " is-gray" : ""}" role="img" aria-label="Como a tua tela inicial fica">
    <span class="ln-m-clock">${time}</span>
    <span class="ln-m-line">${part("alarm", `⏰ ${escapeHtml(launcherHours(cfg).wake)}`)}${part("events", "📅 Evento")}</span>
    ${part("weather", cfg.clean ? "🌤️ 24°" : ["🌤️", "☀️", "⛅", "🌧️"].map((e, i) => `<u>${[7, 12, 16, 20][i]}h<b>${e}</b></u>`).join(""))}
    ${part("card", launcherIs48() ? "<b>Bora beber água, pai?</b><u></u>" : "<b>Almoço</b><u></u>")}
    ${part("media", "🎵<u></u><b>❚❚</b>")}
    <span class="ln-m-apps">${favs.map((a, i) => `<span>${launcherAppIcon(a)}${escapeHtml(a.name)}${i === 0 && cfg.badges ? "<em>3</em>" : ""}</span>`).join("") || "<span>Sem app ainda</span>"}</span>
    ${has("foot") || has("cloba") || has("toba") ? `<span class="ln-m-base">${part("foot", tiles.map((e) => `<u>${e}</u>`).join(""))}${has("cloba") || has("toba") ? `<span class="ln-m-dock">${part("cloba", "🤖")}${part("toba", "🏰")}</span>` : ""}</span>` : ""}
  </div>`;
}

function launcherLookHtml(cfg) {
  const mine = cfg.bg === "meu";
  const scene = (id, name) => { const on = id === "meu" ? mine : !mine && cfg.pal === id; return `<button type="button" class="ln-pal ln-pal-${id}${on ? " is-on" : ""}" aria-pressed="${on}" data-click="launcherPal" data-v="${id}"><span>${name}</span></button>`; };
  const parts = launcherParts(cfg);
  const said = parts.find(([key]) => key === launcherSaid);
  return `<section class="card ln-look">${launcherMirrorHtml(cfg)}
      <div class="ln-pals">${launcherIs46() ? scene("cogumelos", "Cogumelos") : ""}${LAUNCHER_PALS.map(([id, name]) => scene(id, name)).join("")}${scene("meu", "🖼️ Meu papel de parede")}</div></section>
    <section class="card"><div class="card-title">👆 Toca e olha mudar</div>
      <div class="ln-parts">${parts.map(([key, icon, name]) => `<button type="button" class="ln-part${cfg[key] ? " is-on" : ""}" style="--rc:${LAUNCHER_COLORS[key]}" aria-pressed="${Boolean(cfg[key])}" data-click="launcherPart" data-k="${key}"><span aria-hidden="true">${icon}</span>${name}</button>`).join("")}</div>
      <p class="ln-said" role="status">${said ? `<b>${said[2]}:</b> ${said[3]}` : "Aceso aparece na tela inicial. Apagado, não."}</p>
      ${cfg.foot && !cfg.clean && launcherState.tiles ? `<div class="ln-sub">Os teus três quadrados</div>${launcherSlotsHtml(cfg)}` : ""}</section>
    ${mine ? `<p class="ln-note">Fica o papel de parede do teu celular, com um véu escuro pra ler bem.</p>` : `<section class="card">${launcherSwitch("lock", "🔒", "Tela de bloqueio junto", "Mesma cena, mudando com a hora.")}</section>`}`;
}
let launcherSaid = ""; // última parte tocada: a explicação dela fica embaixo

function launcherAppsHtml(cfg) {
  const apps = launcherAppList();
  const favs = launcherFavList().filter((k) => apps.some((a) => a.key === k));
  return `<section class="card"><div class="card-title">📱 Na lista e na tela</div>
      ${launcherLink("favs", "⭐", "Na tela inicial", "Quais aparecem e em que ordem.", favs.length)}
      ${launcherLink("hidden", "🙈", "Escondidos", "Somem da lista. A busca ainda acha.", apps.filter((a) => a.hidden).length)}
      ${launcherSwitch("byUse", "🔝", "Mais usados primeiro", "Em cada letra, o que tu mais abre.")}</section>
    ${launcherIs48() ? launcherTalkHtml(cfg) : ""}${cfg.talk ? "" : launcherBrakeHtml(cfg)}`;
}

function launcherBrakeHtml(cfg) {
  return `<section class="card"><div class="card-title">✋ Freio</div>
      <p>Quantos segundos o app que suga espera antes de abrir?</p>
      <div class="ln-chips">${[5, 10, 20].map((n) => `<button type="button" class="chip-btn${n === cfg.sec ? " is-on" : ""}" aria-pressed="${n === cfg.sec}" data-click="launcherSec" data-v="${n}">${n} s</button>`).join("")}</div>
      ${launcherIs44() ? launcherLink("drain", "🧲", "Apps com freio", "Quem te suga e quem tá liberado.", launcherAppList().filter((a) => a.drain).length)
    : `<p class="ln-gap">Pra escolher quais apps têm freio, segura o app na lista do launcher.</p>`}</section>`;
}

function launcherNightCard(cfg) {
  return `<section class="card"><div class="card-title">🌙 Modo noite</div>${launcherNightHtml(cfg)}</section>
    ${launcherIs44() && cfg.talk ? `<section class="card">${launcherLink("drain", "💤", "Dormem de noite", "Somem da tela na hora de dormir.", launcherAppList().filter((a) => a.drain).length)}</section>` : ""}`;
}

// Os 3 quadrados de baixo, na ordem da tela. A lista do que cabe vem do APK (4.5 em diante)
function launcherSlotsHtml(cfg) {
  return `<div class="ln-slots">${cfg.slots.map((id, i) => {
    const t = launcherState.tiles.find((x) => x.id === id);
    return `<button type="button" class="ln-slot" data-click="launcherSlot" data-i="${i}" aria-label="Quadrado ${i + 1}: ${escapeHtml(t.name)}. Trocar"><span aria-hidden="true">${t.emoji}</span>${escapeHtml(t.name)}</button>`;
  }).join("")}</div>`;
}

let launcherSlotAt = 0;

function renderLauncherSlots() {
  const now = launcherState.cfg.slots;
  document.getElementById("launcherSlotList").innerHTML = launcherState.tiles.map((t) => `
    <button type="button" class="ln-slot${now[launcherSlotAt] === t.id ? " is-on" : ""}" aria-pressed="${now[launcherSlotAt] === t.id}" data-click="launcherSlotPick" data-id="${t.id}"><span aria-hidden="true">${t.emoji}</span>${escapeHtml(t.name)}</button>`).join("");
}

// 💬 Recado (sem espera) ou o freio antigo: um dos dois
function launcherTalkHtml(cfg) {
  const count = (k) => launcherAppList().filter((a) => a[k]).length;
  return `<section class="card"><div class="card-title">💬 Quando tu abre um app que vicia</div>
    <div class="ln-chips">${[["1", "Eu te aviso"], ["0", "Espera antes"]].map(([v, name]) => `<button type="button" class="chip-btn${cfg.talk === (v === "1") ? " is-on" : ""}" aria-pressed="${cfg.talk === (v === "1")}" data-click="launcherTalk" data-v="${v}">${name}</button>`).join("")}</div>
    ${cfg.talk ? `<p class="ln-gap">O app abre na hora, com um recado tipo "Eita, 17 vezes hoje... Já deu 1h16 de Joguinho, pai".</p>
      ${launcherLink("talk", "👀", "Apps vigiados", "Tu escolhe quais.", count("talk"))}` : `<p class="ln-gap">O app faz uma contagem antes de abrir.</p>`}</section>`;
}

/* ---------------- Lista de apps (folha) ---------------- */

let launcherApps = null;
let launcherSheet = "";

function launcherAppList() {
  if (launcherApps) return launcherApps;
  try {
    launcherApps = JSON.parse(TOBA_NATIVE.launcherApps());
  } catch (err) {
    console.error("launcher", err);
    launcherApps = [];
  }
  return launcherApps;
}

function launcherFavList(next) {
  try {
    return JSON.parse(TOBA_NATIVE.launcherFavs(next ? JSON.stringify(next) : null));
  } catch (err) {
    console.error("launcher", err);
    return [];
  }
}

const LAUNCHER_SHEETS = {
  talk: { title: "💬 Apps vigiados", hint: "Abriu um desses, eu conto quantas vezes e quanto tempo já foi." },
  night: { title: "🌙 Dormem de noite", hint: "Somem da tela inicial na hora de dormir." },
  drain: { title: "✋ Apps com freio", hint: "Liga nos que te sugam." },
  hidden: { title: "🙈 Apps escondidos", hint: "Liga nos que tu não quer ver na lista." },
  favs: { title: "⭐ Na tela inicial", hint: "Cabem 5. De noite ficam os 4 primeiros." },
};

const launcherFold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function renderLauncherSheet() {
  const what = launcherSheet;
  const q = launcherFold(document.getElementById("launcherSearch").value.trim());
  const favs = what === "favs" ? launcherFavList() : [];
  const on = (a) => (what === "favs" ? favs.includes(a.key) : a[what]);
  const list = launcherAppList().filter((a) => !((what === "drain" || what === "talk") && a.lock) && (!q || launcherFold(a.name).includes(q)));
  // ligados primeiro (favoritos na ordem da tela)
  const rank = (a) => (what === "favs" && on(a) ? favs.indexOf(a.key) : on(a) ? 50 : 100);
  const rows = [...list].sort((a, b) => rank(a) - rank(b)).map((a) => `<div class="ln-app"><label>${launcherAppIcon(a)}<span>${escapeHtml(a.name)}${what === "favs" && on(a) ? `<small>${favs.filter((k) => launcherAppList().some((x) => x.key === k)).indexOf(a.key) + 1}º da tela</small>` : ""}</span>
    <input type="checkbox" data-change="launcherApp" data-id="${escapeHtml(what === "favs" ? a.key : a.pkg)}"${on(a) ? " checked" : ""} /></label>
    ${what === "favs" && favs.indexOf(a.key) > 0 ? `<button type="button" class="toba-icon-btn" data-click="launcherUp" data-id="${escapeHtml(a.key)}" aria-label="Subir ${escapeHtml(a.name)}">↑</button>` : ""}</div>`);
  document.getElementById("launcherSheetList").innerHTML = rows.join("") || tobaEmpty("🔎", "Não achei esse app", "Tenta outro pedaço do nome.");
}

/* ---------------- Página ---------------- */

const LAUNCHER_TABS = ["tela", "apps", "noite"];
let launcherTab = LAUNCHER_TABS.find((t) => t === new URLSearchParams(location.search).get("tab")) || "tela";

function renderLauncher() {
  const body = document.getElementById("launcherBody");
  if (!launcherState) {
    body.innerHTML = tobaEmpty("🏠", TOBA_NATIVE ? "Precisa do APK novo" : "Só no app do Android", TOBA_NATIVE ? "Instala o APK novo por cima do Toba e volta aqui." : "Navegador não vira tela inicial. Abre pelo app Toba no celular.");
    return;
  }
  const s = launcherState;
  const tabs = document.getElementById("launcherTabs");
  tabs.hidden = !launcherIs44();
  tabs.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === launcherTab);
    b.setAttribute("aria-current", b.dataset.tab === launcherTab ? "page" : "false");
  });
  document.getElementById("launcherTop").innerHTML = launcherTopHtml(s) + launcherFixesHtml(s);
  body.innerHTML = launcherIs44() ? { tela: launcherLookHtml, apps: launcherAppsHtml, noite: launcherNightCard }[launcherTab](s.cfg)
    : `${launcherNightCard(s.cfg)}${launcherBrakeHtml(s.cfg)}<section class="card"><p>🎁 No APK 4.4 chegam aqui: cores, tela de bloqueio, favoritos, apps escondidos, música e os botões do Toba e do Cloba.</p></section>`;
  document.getElementById("launcherEnd").innerHTML = s.on && s.isDefault ? `<button type="button" class="btn btn-secondary" data-click="launcherOff">↩️ Voltar pro launcher antigo</button>` : "";
  launcherFresh = "";
}

function launcherSave(patch) {
  const ok = TOBA_NATIVE.launcherCfg(JSON.stringify({ ...launcherState.cfg, ...patch }));
  launcherRefresh();
  if (ok) tobaSaved();
}

function launcherRefresh() {
  launcherRead();
  renderLauncher();
}

tobaActions({
  async launcherOn() {
    const ok = await showPageMessage("O Android vai abrir a lista de telas iniciais. Toca em Toba. Teu launcher antigo continua instalado, e dá pra voltar pra ele quando quiser.", { title: "Bora ligar?", icon: "🏠", confirm: true, confirmLabel: "Bora", danger: false });
    if (!ok) return;
    TOBA_NATIVE.launcherOn(true);
    launcherRefresh();
  },
  launcherOff() {
    TOBA_NATIVE.launcherOn(false);
    launcherRefresh();
    tobaToast("Desligado. O Home volta pro outro launcher.");
  },
  launcherPick: () => TOBA_NATIVE.launcherPick(),
  launcherUsage: () => TOBA_NATIVE.screenAsk(),
  launcherNotif: () => TOBA_NATIVE.openNotificationAccess(),
  launcherSec: (el) => launcherSave({ sec: Number(el.dataset.v) }),
  launcherTalk: (el) => launcherSave({ talk: el.dataset.v === "1" }),
  launcherHour: (el) => { if (el.value) launcherSave({ [el.dataset.k]: el.value }); },
  // Sem luta: liga a sincronia e leva pro desafio (os horários aparecem sozinhos quando ela começar)
  launcherSync(el) {
    const on = el.dataset.v === "1";
    const boss = launcherFeed().sleep;
    if (on && !(boss && boss.bed)) {
      launcherSave({ sync: true });
      location.href = "../TobaHealth/TobaHealth-Boss.html";
      return;
    }
    // na mão começa dos horários do Boss, não do zero
    launcherSave(on || !boss ? { sync: on } : { sync: false, bed: boss.bed, ...(boss.wake ? { wake: boss.wake } : {}) });
  },
  launcherTab(el) {
    launcherTab = el.dataset.tab;
    history.replaceState(null, "", `?tab=${launcherTab}`);
    renderLauncher();
  },
  launcherPart(el) {
    const key = el.dataset.k;
    launcherSaid = key;
    launcherFresh = key;
    launcherSave({ [key]: !launcherState.cfg[key] });
    const again = document.querySelector(`[data-click="launcherPart"][data-k="${key}"]`);
    if (again) again.focus({ preventScroll: true });
  },
  async launcherFlag(el) {
    const key = el.dataset.k;
    if (key === "lock" && el.checked) {
      const ok = await showPageMessage("A foto que tá hoje na tela de bloqueio sai pra entrar a cena do Toba. Desligando aqui, ela passa a mostrar o papel de parede do celular. Se quiser a foto de antes, é só escolher ela de novo na galeria.", { title: "Trocar a tela de bloqueio?", icon: "🔒", confirm: true, confirmLabel: "Trocar", danger: false });
      if (!ok) {
        el.checked = false;
        return;
      }
    }
    launcherSave({ [key]: el.checked });
  },
  launcherPal: (el) => launcherSave(el.dataset.v === "meu" ? { bg: "meu" } : { bg: "toba", pal: el.dataset.v }),
  launcherSlot(el) {
    launcherSlotAt = Number(el.dataset.i);
    renderLauncherSlots();
    openTobaModal("launcherSlotSheet");
  },
  // Já tava em outro quadrado = os dois trocam de lugar
  launcherSlotPick(el) {
    const slots = [...launcherState.cfg.slots];
    const old = slots.indexOf(el.dataset.id);
    if (old >= 0) slots[old] = slots[launcherSlotAt];
    slots[launcherSlotAt] = el.dataset.id;
    closeTobaModal("launcherSlotSheet");
    launcherSave({ slots });
  },
  launcherList(el) {
    launcherSheet = el.dataset.v;
    const sheet = LAUNCHER_SHEETS[launcherSheet === "drain" && launcherState.cfg.talk ? "night" : launcherSheet];
    document.getElementById("launcherSheetTitle").textContent = sheet.title;
    document.getElementById("launcherSheetHint").textContent = sheet.hint;
    document.getElementById("launcherSearch").value = "";
    renderLauncherSheet();
    openTobaModal("launcherSheet");
  },
  launcherFind: () => renderLauncherSheet(),
  launcherApp(el) {
    const id = el.dataset.id;
    if (launcherSheet === "favs") {
      const known = launcherAppList().map((a) => a.key);
      const favs = launcherFavList().filter((k) => k !== id && known.includes(k)); // app desinstalado não ocupa vaga
      if (el.checked && favs.length >= 5) {
        el.checked = false;
        tobaToast("Cabem 5. Tira um antes.");
        return;
      }
      launcherFavList(el.checked ? [...favs, id] : favs);
      renderLauncherSheet();
    } else {
      TOBA_NATIVE.launcherMark(id, launcherSheet, el.checked);
      launcherAppList().forEach((a) => { if (a.pkg === id) a[launcherSheet] = el.checked; });
    }
    renderLauncher();
    tobaSaved();
  },
  launcherUp(el) {
    const favs = launcherFavList();
    const i = favs.indexOf(el.dataset.id);
    if (i > 0) [favs[i - 1], favs[i]] = [favs[i], favs[i - 1]];
    launcherFavList(favs);
    renderLauncherSheet();
  },
});

window.onTobaAppResume = () => {
  launcherApps = null; // pode ter instalado app novo
  launcherRefresh();
};
launcherRefresh();
