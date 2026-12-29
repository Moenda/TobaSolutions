/* =====================================================================
 * Portal · Visões da página inicial (v2.13)
 * ---------------------------------------------------------------------
 * Escolha na ⚙️ › Painel › 🖼️ Visão do painel:
 *   cards  = os cards completos de sempre (#modulesGrid, Configurador)
 *   linha  = uma linha enxuta por app, números em chips
 *   quad   = quadradinhos, 3 por linha, 1 número cada
 *   painel = ⭐ Meus widgets (portal-widgets.js)
 *
 * Os apps vêm dos próprios <a class="app-card"> do index.html (portalCards
 * do portal.js: mesma ordem e mesmo 👁️/🙈 da "Ordem dos apps"). App novo:
 *   1. copie um card no index.html (ver _molde-app/README.md): já aparece
 *      nas 4 visões, com ícone, nome, link e badge;
 *   2. quer número? acrescente uma entrada em PORTAL_APP_STATS abaixo,
 *      com a mesma data-id do card (items = o que dá pra escolher,
 *      read = os valores, só leitura do banco do app).
 *
 * Preferência: "toba_portal_view" = { view, pins, layout, slots, widgets }.
 *   widgets = a home da visão ⭐ (portal-widgets.js) · dayOff = 🧭 Teu dia desligado
 *   nas outras visões · dayBar/appsBar = esses widgets já entraram uma vez.
 *   pins, layout e slots são do painel antigo (v2.13/v2.14): seguem gravados e
 *   só servem pra montar os widgets de quem nunca abriu a visão nova.
 * Só UI: nenhum banco de app é gravado aqui.
 * ===================================================================== */

const PORTAL_VIEW_KEY = "toba_portal_view";
const PORTAL_VIEWS = [
  { id: "quad", icon: "▦", label: "Quadradinho", desc: "3 por linha" },
  { id: "linha", icon: "☰", label: "Linha", desc: "enxuta" },
  { id: "painel", icon: "⭐", label: "Meus widgets", desc: "tu monta" },
  { id: "cards", icon: "🃏", label: "Completo", desc: "cards de antes" },
];
const PORTAL_PINS_MAX = 8;
const PORTAL_VIEW_DEFAULTS = {
  view: "quad",
  pins: ["toba-bank:livre", "toba-health:peso", "toba-routine:hoje", "toba-racing:kml"],
  layout: "classico",
};

/* Moldes do painel da v2.14. A tela deles saiu na v3.20: ficam só porque quem nunca
 * abriu os ⭐ widgets ainda ganha os seus a partir dos slots (wgFromSlots). */
const PORTAL_SLOTS_MAX = 9;
const PORTAL_LAYOUTS = [
  { id: "classico", icon: "▦", label: "Clássico", sizes: "mmmmmmmm" },
  { id: "destaque", icon: "🌟", label: "Destaque", sizes: "bmmssssss" },
  { id: "mostrador", icon: "⌚", label: "Mostrador", sizes: "wsssmmsss" },
  { id: "mini", icon: "🔳", label: "Mini", sizes: "sssssssss" },
  { id: "faixas", icon: "☰", label: "Faixas", sizes: "wwwww" },
];

const portalSlotOk = (v) => typeof v === "string" && /^[a-z]+(-[a-z]+)*:[A-Za-z]+$|^app:[a-z-]+$|^x:[a-z]+$/.test(v);

function getPortalViewConfig() {
  const cfg = readPortalJson(PORTAL_VIEW_KEY, PORTAL_VIEW_DEFAULTS);
  if (!PORTAL_VIEWS.some((v) => v.id === cfg.view)) cfg.view = PORTAL_VIEW_DEFAULTS.view;
  cfg.pins = Array.isArray(cfg.pins) ? cfg.pins.filter((p) => typeof p === "string").slice(0, PORTAL_PINS_MAX) : [...PORTAL_VIEW_DEFAULTS.pins];
  if (!PORTAL_LAYOUTS.some((l) => l.id === cfg.layout)) cfg.layout = PORTAL_VIEW_DEFAULTS.layout;
  // v2.14: quem vem da v2.13 só tem pins -> viram os primeiros quadradinhos
  const src = Array.isArray(cfg.slots) ? cfg.slots : cfg.pins;
  const seen = new Set();
  cfg.slots = Array.from({ length: PORTAL_SLOTS_MAX }, (_, i) => {
    const v = src[i];
    if (!portalSlotOk(v) || seen.has(v)) return "";
    seen.add(v);
    return v;
  });
  // v2.17: ⭐ virou widgets (portal-widgets.js); quem não tem ainda ganha a partir dos slots
  if (typeof wgConfigWidgets === "function") cfg.widgets = wgConfigWidgets(cfg);
  return cfg;
}

function savePortalViewConfig(cfg) {
  const pins = cfg.slots.filter((v) => v && !/^(app|x):/.test(v)).slice(0, PORTAL_PINS_MAX);
  // v2.22: appsBar = 1 -> já ganhou a 📱 Barra de apps (portal-widgets.js wgWithAppsBar)
  if (!writePortalJson(PORTAL_VIEW_KEY, { view: cfg.view, pins, layout: cfg.layout, slots: cfg.slots, widgets: cfg.widgets, ...(cfg.appsBar ? { appsBar: 1 } : {}), ...(cfg.dayBar ? { dayBar: 1 } : {}), ...(cfg.dayOff ? { dayOff: true } : {}) })) {
    showPageMessage("A memória do navegador encheu e a visão não foi salva.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  return true;
}

/* ---------------------------------------------------------------------
 * Números de cada app (só leitura, mesmas contas dos cards completos)
 * Cada read() devolve { <key>: { value, tone?, sub? } } ou null (sem dados).
 * tone: "green" | "red" | "blue" | "gold" | "coral" | ""
 * ------------------------------------------------------------------- */
function portalReadJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch (e) {
    console.error(`Erro ao ler ${key}`, e);
    return null;
  }
}

const PORTAL_FIT_KEYS = ["treinos", "km", "semana", "kcal", "minutos", "saitama"];

const PORTAL_APP_STATS = {
  "toba-bank": {
    items: [
      { key: "livre", label: "💵 Livre hoje", short: "livre hoje" },
      { key: "cofre", label: "💎 Cofre", short: "no cofre" },
      { key: "gastos", label: "🔥 Gastos mês", short: "gasto no mês" },
      { key: "sobra", label: "🎯 Sobra", short: "sobra prevista" },
    ],
    // Linha/quadradinho seguem o Configurador do card (Simples = sem número)
    lineKeys: () => {
      const cfg = getBankCardConfig();
      if (cfg.type === "simples") return [];
      return [cfg.orcamento && "livre", cfg.cofre && "cofre", cfg.gastos && "gastos", cfg.sobra && "sobra"].filter(Boolean);
    },
    read: () => {
      if (!localStorage.getItem("TOBA_BANK_DB")) return null;
      const m = obterMetricasReaisTobaBank();
      const privacy = getBankCardConfig().privacy;
      const money = (v) => (privacy ? "R$ ***" : formatCurrency(v));
      const tone = (v) => (privacy ? "" : v < 0 ? "red" : "green");
      return {
        livre: { value: money(m.disponivel), tone: tone(m.disponivel) },
        cofre: { value: money(m.patrimonio), tone: tone(m.patrimonio) },
        gastos: { value: money(m.saidas), tone: privacy ? "" : "red" },
        sobra: { value: money(m.sobra), tone: tone(m.sobra) },
      };
    },
  },

  "toba-health": {
    items: [
      { key: "peso", label: "⚖️ Peso", short: "peso" },
      { key: "pesoMes", label: "📉 Peso no mês", short: "no mês" },
      { key: "gordura", label: "🧈 Gordura", short: "gordura" },
    ],
    // v2.17: os números de treino foram pro 🏋️ Toba Fit (mesmo banco); read() segue devolvendo
    // todos, então "toba-health:treinos" de quem tinha continua com valor
    lineKeys: () => {
      const cfg = getHealthCardConfig();
      if (cfg.type === "simples") return [];
      return HEALTH_CARD_METRICS.filter((m) => cfg.metrics[m.key] && m.app !== "fit" && PORTAL_FIT_KEYS.indexOf(m.key) < 0).map((m) => m.key);
    },
    read: () => {
      const h = obterResumoTobaHealth();
      if (h.weight === null && h.lastWorkoutDaysAgo === null) return null;
      const privacy = getHealthCardConfig().privacy;
      const n = (v, d = 1) => formatPortalNumber(v, d);
      const plural = (v, one, many) => `${n(v, 0)} ${v === 1 ? one : many}`;
      const diff = (d) => {
        if (d === null) return { value: "--" };
        if (privacy) return { value: "** kg" };
        if (Math.abs(d) < 0.005) return { value: "0 kg" };
        return { value: `${d < 0 ? "▼" : "▲"} ${formatKg(Math.abs(d))}`, tone: d < 0 ? "green" : "red" };
      };
      const hours = Math.floor(h.monthMinutes / 60);
      return {
        peso: h.weight === null
          ? { value: "--", sub: "sem pesagem" }
          : { value: privacy ? "** kg" : formatKg(h.weight), sub: formatDaysAgo(h.weightDaysAgo) },
        pesoMes: diff(h.weightMonthDiff),
        treinos: { value: plural(h.monthCount, "treino", "treinos"), tone: "green" },
        km: { value: `${n(h.monthKm, 1)} km`, tone: "blue" },
        semana: { value: plural(h.weekCount, "treino", "treinos"), tone: "green" },
        kcal: { value: `${n(h.monthCalories, 0)} kcal`, tone: "gold" },
        minutos: { value: hours ? `${hours}h${String(Math.round(h.monthMinutes % 60)).padStart(2, "0")}` : `${n(h.monthMinutes, 0)} min` },
        saitama: { value: `${n(h.monthSaitamaReps, 0)} reps`, tone: "coral" },
        gordura: h.fat === null ? { value: "--" } : { value: privacy ? "**%" : `${n(h.fat, 1)}%` },
      };
    },
  },

  // v2.17: 🏋️ Toba Fit (divisão do Health): lê o mesmo TOBA_HEALTH_DB
  "toba-fit": {
    items: [
      { key: "treinos", label: "🏋️ Treinos mês", short: "no mês" },
      { key: "semana", label: "📅 Treinos semana", short: "na semana" },
      { key: "km", label: "📍 Km no mês", short: "no mês" },
      { key: "kcal", label: "🔥 Calorias mês", short: "no mês" },
      { key: "minutos", label: "⏱️ Tempo mês", short: "treinado" },
      { key: "saitama", label: "👊 Saitama mês", short: "reps" },
    ],
    lineKeys: () => {
      const cfg = getHealthCardConfig();
      if (cfg.type === "simples") return [];
      const keys = HEALTH_CARD_METRICS.filter((m) => cfg.metrics[m.key] && PORTAL_FIT_KEYS.indexOf(m.key) >= 0).map((m) => m.key);
      return keys.length ? keys : ["treinos", "semana"];
    },
    read: () => PORTAL_APP_STATS["toba-health"].read(),
  },

  "toba-kitchen": {
    items: [
      { key: "hoje", label: "🍽️ Cozinha hoje", short: "hoje", wide: true },
      { key: "feitas", label: "👨‍🍳 Receitas feitas", short: "feitas" },
    ],
    read: () => {
      if (typeof calcKitchenSummary !== "function") return null;
      const k = calcKitchenSummary(portalReadJson("TOBA_KITCHEN_DB"));
      if (!k.todayPlan.length && !k.cookedTotal) return null;
      const out = { feitas: { value: `${k.cookedTotal}`, tone: "gold" } };
      if (k.todayPlan.length === 1) out.hoje = { value: `${k.todayPlan[0].emoji} ${k.todayPlan[0].name}` };
      else if (k.todayPlan.length) out.hoje = { value: `${k.todayPlan.map((r) => r.emoji).join(" ")} ${k.todayPlan.length} receitas` };
      return out;
    },
  },

  "toba-routine": {
    items: [
      { key: "hoje", label: "✅ Tarefas hoje", short: "hoje" },
      { key: "livreSemana", label: "🆓 Livre semana", short: "livre" },
      { key: "mes", label: "📆 Feitas mês", short: "no mês" },
      { key: "tasks", label: "🛠️ Tasks", short: "tasks" },
      { key: "livreHoje", label: "⏳ Livre hoje", short: "livre hoje" },
      { key: "semana", label: "📅 Feitas semana", short: "na semana" },
      { key: "amanha", label: "🌅 Amanhã", short: "amanhã" },
      { key: "atrasadas", label: "⏰ Atrasadas", short: "atrasadas" },
      { key: "streak", label: "🔥 Sequência", short: "seguidas" },
      { key: "xp", label: "⭐ XP rotina mês", short: "XP" },
    ],
    lineKeys: () => {
      const cfg = getRoutineCardConfig();
      if (cfg.type === "simples") return ["hoje", "atrasadas"];
      return ROUTINE_CARD_METRICS.filter((m) => cfg.metrics[m.key]).map((m) => m.key);
    },
    read: () => {
      const r = obterResumoTobaRoutine();
      if (!r || r.isEmpty) return null;
      const t = r.today;
      return {
        hoje: t.total
          ? { value: `${t.done}/${t.total}`, tone: t.done === t.total ? "green" : "", sub: t.done === t.total ? "tudo feito 🔥" : `faltam ${t.total - t.done}` }
          : { value: "🏖️ livre", sub: "nada agendado" },
        livreSemana: { value: routineFormatMinutes(r.freeWeek), tone: "blue" },
        mes: { value: `${r.monthDone}`, tone: "green" },
        tasks: { value: `${r.oneoffsOpen}` },
        livreHoje: { value: routineFormatMinutes(r.freeToday), tone: "blue" },
        semana: { value: `${r.weekDone}`, tone: "green" },
        amanha: { value: `${r.tomorrow}` },
        atrasadas: { value: `${t.overdue}`, tone: t.overdue ? "red" : "green" },
        streak: { value: `${r.streak.len}`, tone: "gold" },
        xp: { value: `${r.monthXp}`, tone: "gold" },
      };
    },
  },

  "toba-racing": {
    items: [
      { key: "kml", label: "🏁 Último tanque", short: "km/l" },
      { key: "media", label: "📊 Média km/l", short: "média" },
      { key: "gasto", label: "⛽ Combustível mês", short: "no mês" },
      { key: "drive", label: "🧭 Km navegados", short: "navegados" },
    ],
    read: () => {
      if (typeof calcRacingSummary !== "function") return null;
      const s = calcRacingSummary(portalReadJson("TOBA_RACING_DB"));
      const out = {};
      if (s.lastKml) {
        const badge = racingTrendBadge(s.trend);
        out.kml = { value: `${formatRacingKml(s.lastKml)} km/l${badge ? ` ${badge.icon}` : ""}` };
        if (s.avgKml) out.media = { value: `${formatRacingKml(s.avgKml)}` };
      }
      if (s.monthSpent) out.gasto = { value: formatCurrency(s.monthSpent), tone: "red" };
      if (typeof calcDriveSummary === "function") {
        const d = calcDriveSummary(portalReadJson("TOBA_DRIVE_DB"));
        if (d.monthKm) out.drive = { value: `${driveFormatKm(d.monthKm * 1000)} km`, tone: "blue" };
      }
      return Object.keys(out).length ? out : null;
    },
  },

  "toba-diet": {
    items: [
      { key: "left", label: "🔥 Calorias que faltam", short: "kcal faltam" },
      { key: "protein", label: "🥩 Proteína de hoje", short: "proteína" },
      { key: "streak", label: "📋 Dias na regra", short: "na regra" },
    ],
    read: () => {
      if (typeof calcDietSummary !== "function") return null;
      const s = calcDietSummary(portalReadJson("TOBA_DIET_DB"), { kitchenDb: portalReadJson("TOBA_KITCHEN_DB") });
      if (!s) return null;
      const out = {};
      if (s.left !== null) out.left = { value: dietFormatNumber(s.left), tone: s.left < 0 ? "red" : "green" };
      if (s.day.log.length) out.protein = { value: `${dietFormatNumber(s.day.eaten.p)} g`, tone: "blue" };
      if (s.streak) out.streak = { value: `${s.streak}`, tone: "gold" };
      return Object.keys(out).length ? out : null;
    },
  },

  "toba-turism": {
    items: [
      { key: "want", label: "📌 Lugares pra ir", short: "pra ir" },
      { key: "been", label: "✅ Visitados", short: "visitados" },
    ],
    read: () => {
      if (typeof calcTurismSummary !== "function") return null;
      const s = calcTurismSummary(portalReadJson("TOBA_TURISM_DB"));
      if (!s.want && !s.been) return null;
      return { want: { value: `${s.want}`, tone: "blue" }, been: { value: `${s.been}`, tone: "green" } };
    },
  },
};

// Cada render lê os bancos uma vez só por app.
function portalReadAllStats() {
  const out = {};
  Object.entries(PORTAL_APP_STATS).forEach(([id, def]) => {
    try {
      out[id] = def.read() || null;
    } catch (e) {
      console.error(`Erro ao montar os números do ${id}`, e);
      out[id] = null;
    }
  });
  return out;
}

// Chaves que aparecem na linha/quadradinho (Configurador manda; sem ele, todas)
function portalLineStats(appId, values) {
  const def = PORTAL_APP_STATS[appId];
  if (!def || !values) return [];
  const keys = def.lineKeys ? def.lineKeys() : def.items.map((i) => i.key);
  return keys
    .map((key) => {
      const item = def.items.find((i) => i.key === key);
      return item && values[key] ? { ...item, ...values[key] } : null;
    })
    .filter(Boolean);
}

/* ---------------------------------------------------------------------
 * Desenho
 * ------------------------------------------------------------------- */
function portalAppInfo(c) {
  const el = c.element;
  const badge = el.querySelector(".badge-beta, .badge-dev");
  const desc = el.querySelector(".app-desc");
  return {
    id: c.id,
    icon: c.icon,
    title: c.title,
    short: c.title.replace(/^Toba\s+/i, ""),
    href: el.getAttribute("href") || "#",
    soon: el.classList.contains("is-soon"),
    soonMsg: el.dataset.msg || "",
    badge: badge ? (badge.classList.contains("badge-dev") ? "soon" : "beta") : "",
    desc: desc ? desc.textContent.replace(/\s+/g, " ").trim() : "",
  };
}

// Atributos do link: app em breve abre o aviso em vez de navegar.
function portalLinkAttrs(app, cls) {
  return `data-app="${escapeHtml(app.id)}" ` + (app.soon
    ? `href="#" class="${cls} is-soon" data-click="soonApp" data-msg="${escapeHtml(app.soonMsg)}"`
    : `href="${escapeHtml(app.href)}" class="${cls}"`);
}

const portalTone = (tone) => (tone ? ` is-${tone}` : "");

function renderPortalLine(apps, stats, pending) {
  return `<div class="pv-rows">${apps.map((app) => {
    const chips = portalLineStats(app.id, stats[app.id]).slice(0, 3);
    const alert = app.id === "toba-bank" && pending.count ? `<span class="pv-alert">🤖${pending.count}</span>` : "";
    const badge = app.badge ? `<span class="badge ${app.badge === "soon" ? "badge-dev" : "badge-beta"}">${app.badge === "soon" ? "Em breve" : "Beta"}</span>` : "";
    const body = chips.length
      ? `<span class="pv-chips">${chips.map((s) => `<span class="pv-chip">${escapeHtml(s.label.split(" ")[0])} <b class="${portalTone(s.tone).trim()}">${escapeHtml(s.value)}</b></span>`).join("")}</span>`
      : `<span class="pv-desc">${escapeHtml(app.desc)}</span>`;
    return `<a ${portalLinkAttrs(app, "pv-row")}>
      <span class="pv-icon">${app.icon}</span>
      <span class="pv-main"><span class="pv-title">${escapeHtml(app.title)}${badge}${alert}</span>${body}</span>
      ${app.soon ? "" : '<span class="toba-hub-chevron">›</span>'}
    </a>`;
  }).join("")}</div>`;
}

function renderPortalQuad(apps, stats, pending) {
  return `<div class="pv-grid">${apps.map((app) => {
    const s = portalLineStats(app.id, stats[app.id])[0];
    const alert = app.id === "toba-bank" && pending.count ? `<span class="pv-alert is-corner">🤖${pending.count}</span>` : "";
    const num = app.soon
      ? '<span class="pv-sq-tag">em breve</span>'
      : s
        ? `<span class="pv-sq-num${portalTone(s.tone)}${/\d/.test(s.value) ? "" : " is-text"}">${escapeHtml(s.value.replace(` ${s.short}`, ""))}</span><span class="pv-sq-tag">${escapeHtml(s.short)}</span>`
        : "";
    return `<a ${portalLinkAttrs(app, "pv-sq")} aria-label="${escapeHtml(app.title)}">
      ${alert}
      <span class="pv-sq-icon">${app.icon}</span>
      <span class="pv-sq-name">${escapeHtml(app.short)}</span>
      ${num}
    </a>`;
  }).join("")}</div>`;
}

/* ---------------------------------------------------------------------
 * Extras que os widgets usam + segurar um widget pra montar
 * ------------------------------------------------------------------- */
const PORTAL_EXTRAS = [
  {
    key: "hora",
    label: "🕐 Relógio",
    short: "agora",
    read: () => {
      const d = new Date();
      const week = d.toLocaleDateString("pt-BR", { weekday: "long" });
      return {
        value: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
        sub: `${week} · ${d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")}`,
        clock: true,
      };
    },
  },
  {
    key: "aprovar",
    label: "🤖 Pra aprovar",
    short: "pra aprovar",
    href: "./TobaBank/TobaBank-Gastos.html?pending=1",
    read: (ctx) => {
      if (!(TOBA_NATIVE && typeof TOBA_NATIVE.getPendingPurchases === "function")) return { value: "--", sub: "só no app Android" };
      const { count, total } = ctx.pending;
      return count
        ? { value: `${count}`, tone: "red", sub: `${formatCurrency(total)} esperando` }
        : { value: "0", tone: "green", sub: "nada esperando 😎" };
    },
  },
];

let painelEditing = false;

function setPainelEditing(on) {
  painelEditing = !!on;
  renderPortalViews();
}

// Relógio do quadradinho 🕐: acerta o número sem redesenhar a página.
// v2.20: só trabalha com o 🕐 na tela e a aba à vista (antes rodava sempre)
setInterval(() => {
  if (document.hidden) return;
  const clocks = document.querySelectorAll("#portalViews .pv-clock");
  if (!clocks.length) return;
  const ex = PORTAL_EXTRAS.find((e) => e.key === "hora").read();
  clocks.forEach((el) => {
    el.textContent = el.dataset.clock === "sub" ? ex.sub : ex.value;
  });
}, 15000);

// Segurar um quadradinho (~0,5 s) entra no modo de montar, igual no relógio
let painelPress = null;
let painelSkipClick = false;
document.addEventListener("pointerdown", (event) => {
  painelSkipClick = false; // toque novo = gesto novo
  const tile = event.target instanceof Element ? event.target.closest("#portalViews .wg") : null;
  if (!tile || painelEditing || tile.closest(".wg-gal-preview")) return;
  clearTimeout(painelPress?.timer);
  painelPress = {
    x: event.clientX,
    y: event.clientY,
    timer: setTimeout(() => {
      painelPress = null;
      painelSkipClick = true;
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* sem vibrar, tudo bem */ }
      setPainelEditing(true);
    }, 550),
  };
});
document.addEventListener("pointermove", (event) => {
  if (painelPress && Math.hypot(event.clientX - painelPress.x, event.clientY - painelPress.y) > 10) {
    clearTimeout(painelPress.timer);
    painelPress = null;
  }
});
["pointerup", "pointercancel"].forEach((type) => document.addEventListener(type, () => {
  if (painelPress) clearTimeout(painelPress.timer);
  painelPress = null;
}));
// O toque que segurou não pode abrir o app nem a folha logo em seguida
document.addEventListener("click", (event) => {
  if (!painelSkipClick) return;
  painelSkipClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);
document.addEventListener("contextmenu", (event) => {
  if (event.target instanceof Element && event.target.closest("#portalViews .wg")) event.preventDefault();
});

// v3.20: o que mudou de número desde o último desenho acende a borda uma vez
function portalSnapshot(box) {
  return new Map([...box.querySelectorAll(".wg[data-wid]:not(.is-bar), .pv-sq[data-app], .pv-row[data-app]")]
    .filter((el) => !el.querySelector(".pv-clock"))
    .map((el) => [el.dataset.wid || el.dataset.app, el.textContent]));
}

function renderPortalViews() {
  const box = document.getElementById("portalViews");
  const before = box ? portalSnapshot(box) : new Map();
  drawPortalViews();
  if (!before.size || painelEditing) return;
  portalSnapshot(box).forEach((text, id) => {
    if (before.has(id) && before.get(id) !== text) box.querySelector(`[data-wid="${CSS.escape(id)}"], [data-app="${CSS.escape(id)}"]`).classList.add("is-changed");
  });
}

function drawPortalViews() {
  const box = document.getElementById("portalViews");
  const grid = document.getElementById("modulesGrid");
  if (!box || !grid || !portalCards.length) return;
  const cfg = getPortalViewConfig();
  const isCards = cfg.view === "cards";
  renderPortalDay(cfg); // v3.20: 🧭 Teu dia (nos ⭐ widgets ele é um widget)
  grid.hidden = !isCards;
  box.hidden = isCards;
  box.dataset.view = cfg.view;
  if (cfg.view !== "painel") painelEditing = false;
  if (isCards) {
    box.innerHTML = "";
    return;
  }
  const apps = portalCards.filter((c) => c.visible).map(portalAppInfo);
  if (cfg.view === "painel") {
    box.innerHTML = renderPortalWidgets(apps, cfg); // v2.17
    diaAfterRender();
    return;
  }
  const stats = portalReadAllStats();
  const pending = portalPendingInfo();
  if (cfg.view === "linha") box.innerHTML = renderPortalLine(apps, stats, pending);
  else box.innerHTML = renderPortalQuad(apps, stats, pending);
}

/* ---------------------------------------------------------------------
 * ⚙️ › Painel: escolha da visão e dos números do Meu painel
 * ------------------------------------------------------------------- */
function renderPortalViewPicker() {
  const box = document.getElementById("portalViewPicker");
  if (!box) return;
  const cfg = getPortalViewConfig();
  box.innerHTML = PORTAL_VIEWS.map((v) => `
    <button type="button" class="pv-pick" data-click="setPortalView" data-view="${v.id}" aria-pressed="${cfg.view === v.id}">
      <span class="pv-pick-icon">${v.icon}</span>
      <span class="pv-pick-text"><b>${v.label}</b><span>${v.desc}</span></span>
    </button>`).join("");
  const pinsBtn = document.getElementById("portalPinsMenuDesc");
  const dayCheck = document.getElementById("chkDiaHome");
  if (dayCheck) {
    dayCheck.checked = !cfg.dayOff;
    dayCheck.closest("label").hidden = cfg.view === "painel";
  }
  if (pinsBtn) {
    const n = Array.isArray(cfg.widgets) ? cfg.widgets.length : 0;
    pinsBtn.textContent = `🧩 ${n} ${n === 1 ? "widget" : "widgets"} na home · cor de cada app, tamanho e o que abre`;
  }
}

function setPortalView(view) {
  const cfg = getPortalViewConfig();
  if (!PORTAL_VIEWS.some((v) => v.id === view) || cfg.view === view) return;
  cfg.view = view;
  if (!savePortalViewConfig(cfg)) return;
  renderPortalViewPicker();
  renderPortalViews();
  tobaToast(`${PORTAL_VIEWS.find((v) => v.id === view).icon} Visão ${PORTAL_VIEWS.find((v) => v.id === view).label}`);
}

tobaActions({
  setPortalView: (el) => setPortalView(el.dataset.view),
  painelEdit: () => setPainelEditing(true),
  painelEditDone: () => {
    setPainelEditing(false);
    tobaToast("✔ Painel montado 😎");
  },
  // ⚙️ › Painel › ⭐ Montar o Meu painel: vai pra visão do painel já montando
  openPinsConfig: () => {
    const cfg = getPortalViewConfig();
    if (cfg.view !== "painel") {
      cfg.view = "painel";
      if (!savePortalViewConfig(cfg)) return;
    }
    closeTobaModal("settingsModal");
    painelEditing = true;
    renderPortalViewPicker();
    renderPortalViews();
    const box = document.getElementById("portalViews");
    if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
  },
});

// Mexeu no Configurador de cards ou na Ordem dos apps: redesenha a visão
// quando a folha fecha (toba:close não borbulha, então escuta na captura).
document.addEventListener("toba:close", () => {
  renderPortalViewPicker();
  renderPortalViews();
}, true);

document.addEventListener("DOMContentLoaded", renderPortalViewPicker);
