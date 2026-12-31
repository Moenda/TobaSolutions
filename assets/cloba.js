/* =====================================================================
 * 🔮 Pergunte ao Cloba (v3.36) · a tela
 * Lê os bancos, pergunta pro clobaAnswer (cloba-responde.js) e desenha. Aqui só se guarda
 * toba_cloba_ask (últimas perguntas e as que ele não soube), que fica neste aparelho. Quem grava em banco
 * é só o ✍️ anotar (cloba-anota.js + cloba-anota-tela.js, v3.37), no toque da pessoa.
 * ===================================================================== */
const CLOBA_ASK_KEY = "toba_cloba_ask";
const clEl = (id) => document.getElementById(id);
const clRich = (t) => escapeHtml(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const cl = { cx: null, at: 0, last: null, n: 0, tab: 1, charts: {} };

function clobaPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(CLOBA_ASK_KEY) || "{}") || {}; } catch (err) { p = {}; }
  const list = (x) => (Array.isArray(x) ? x.filter((t) => typeof t === "string") : []);
  return { recent: list(p.recent), missed: list(p.missed) };
}
function clobaPrefsSave(p) {
  try { localStorage.setItem(CLOBA_ASK_KEY, JSON.stringify(p)); } catch (err) { /* conveniência: sem espaço, segue sem guardar */ }
}
function clobaRemember(key, text, max) {
  const p = clobaPrefs();
  p[key] = [text, ...p[key].filter((t) => clobaNorm(t) !== clobaNorm(text))].slice(0, max);
  clobaPrefsSave(p);
}
// Voltou de outro app com dado novo: lê de novo
function clobaFresh(force = false) {
  if (force || !cl.cx || Date.now() - cl.at > 60000 || cl.cx.today !== toIsoDate()) { cl.cx = clobaRead(); cl.at = Date.now(); }
  return cl.cx;
}

/* ---------- gráficos ---------- */
const clChip = (text, q) => `<button type="button" class="cl-chip" data-click="clobaTap" data-q="${escapeHtml(q)}">${escapeHtml(text)}</button>`;

function clobaBarsHtml(c) {
  const known = c.bars.filter((b) => b.v !== null);
  const max = Math.max(...known.map((b) => b.v), c.goal ? c.goal.v : 0, 0) || 1;
  const n = c.bars.length;
  const step = n > 12 ? Math.ceil(n / 6) : 1;
  return `<div class="cl-bars${n > 16 ? " is-tight" : ""}" style="--n:${n}">
    ${c.goal ? `<span class="cl-goal" style="bottom:${(c.goal.v / max) * 100}%"><em>meta ${escapeHtml(c.goal.f)}</em></span>` : ""}
    ${c.bars.map((b, i) => `<i class="${b.v === null ? "is-none" : ""}${b.dim ? " is-dim" : ""}" data-i="${i}" style="height:${b.v === null ? 0 : Math.max(b.v > 0 ? 3 : 0, (b.v / max) * 100)}%"></i>`).join("")}
  </div><div class="cl-axis" style="--n:${n}">${c.bars.map((b, i) => `<span>${i % step === 0 ? escapeHtml(b.l) : ""}</span>`).join("")}</div>`;
}
function clobaFit2(pts) {
  const mx = clobaAvg(pts.map((p) => p.x)), my = clobaAvg(pts.map((p) => p.y));
  const d = pts.reduce((t, p) => t + (p.x - mx) ** 2, 0);
  const b = d ? pts.reduce((t, p) => t + (p.x - mx) * (p.y - my), 0) / d : 0;
  return (x) => my + b * (x - mx);
}
function clobaPlot(c) {
  // pontos em 0..100 (x) por 0..100 (y); o SVG estica e as bolinhas são HTML por cima, sempre redondas
  const dots = c.type === "dots";
  const raw = dots ? c.pts.map((p, i) => ({ ...p, i })) : c.bars.map((b, i) => ({ x: b.x ?? i, y: b.v, i })).filter((p) => p.y !== null);
  const xs = raw.map((p) => p.x), ys = raw.map((p) => p.y).concat(c.goal ? [c.goal.v] : []);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (v) => (x1 > x0 ? 3 + ((v - x0) / (x1 - x0)) * 94 : 50), Y = (v) => (y1 > y0 ? 92 - ((v - y0) / (y1 - y0)) * 84 : 50);
  const pts = raw.map((p) => ({ i: p.i, x: X(p.x), y: Y(p.y) }));
  const fit = c.trend && raw.length > 2 ? clobaFit2(raw) : null;
  const clip = (v) => Math.min(99, Math.max(1, v));
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("");
  return { pts, y0, y1, x0, x1, html: `<div class="cl-plot${dots ? " is-dots" : ""}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="cl-grid" d="M0 8H100M0 50H100M0 92H100"/>
      ${c.goal ? `<path class="cl-ref" d="M0 ${Y(c.goal.v)}H100"/>` : ""}
      ${dots ? "" : `<path class="cl-area" d="${path}L${pts[pts.length - 1].x} 100L${pts[0].x} 100Z"/><path class="cl-line" d="${path}"/>`}
      ${fit ? `<path class="cl-ref" d="M${X(x0)} ${clip(Y(fit(x0)))}L${X(x1)} ${clip(Y(fit(x1)))}"/>` : ""}
    </svg>
    ${pts.map((p) => `<i data-i="${p.i}" style="left:${p.x}%;top:${p.y}%"${!dots && pts.length > 16 ? ' class="is-quiet"' : ""}></i>`).join("")}
  </div>` };
}
function clobaHeatHtml(c) {
  const cell = (d, i) => (d ? `<button type="button" class="cl-cell" data-click="clobaCell" data-i="${i}" aria-label="${escapeHtml(`${d.t}: ${d.f}`)}"><span style="--l:${d.e}"></span><span class="is-move" style="--l:${d.m}"></span><em>${Number(d.iso.slice(8))}</em></button>` : '<span class="cl-cell is-off"></span>');
  return `<div class="cl-heat">${["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => `<b>${d}</b>`).join("")}${c.rows.flat().map(cell).join("")}</div>
    <div class="cl-legend"><span><i class="is-food"></i>em cima, comeu</span><span><i class="is-move"></i>embaixo, queimou</span><span>cor forte = número alto</span></div>`;
}
function clobaChartHtml(c, id) {
  if (!c) return "";
  let marks, body, foot = "", start;
  if (c.type === "heat") {
    marks = c.rows.flat().map((d) => d && { t: d.t, f: d.f });
    body = clobaHeatHtml(c);
    start = marks.reduce((last, m, i) => (m ? i : last), 0);
  } else if (c.type === "bars") {
    marks = c.bars; body = clobaBarsHtml(c);
    start = c.bars.findIndex((b) => b.hi); if (start < 0) start = c.bars.reduce((l, b, i) => (b.v !== null ? i : l), 0);
  } else {
    const plot = clobaPlot(c);
    marks = c.type === "dots" ? c.pts : c.bars; body = plot.html; cl.charts[id] = { pts: plot.pts };
    start = c.type === "dots" ? 0 : c.bars.reduce((l, b, i) => (b.v !== null ? i : l), 0);
    const hi = c.type !== "dots" ? c.bars.findIndex((b) => b.hi) : -1; if (hi >= 0) start = hi;
    if (c.type === "dots") { start = c.pts.length - 1; foot = `<div class="cl-dots-x"><span>${escapeHtml(c.xf(plot.x0))}</span><b>${escapeHtml(c.xName)} ›</b><span>${escapeHtml(c.xf(plot.x1))}</span></div>`; body = `<div class="cl-dots-y"><b>${escapeHtml(c.yName)}</b> · de ${escapeHtml(c.yf(plot.y0))} a ${escapeHtml(c.yf(plot.y1))}</div>${body}`; }
    else { const s = c.bars.length > 5 ? [0, Math.floor((c.bars.length - 1) / 2), c.bars.length - 1] : c.bars.map((_, i) => i); foot = `<div class="cl-line-x">${s.map((i) => `<span>${escapeHtml(c.bars[i].l)}</span>`).join("")}</div>`; }
    if (c.goal) foot += `<div class="cl-legend"><span><i class="is-ref"></i>meta: ${escapeHtml(c.goal.f)}</span></div>`;
    else if (c.trend) foot += `<div class="cl-legend"><span><i class="is-ref"></i>${c.type === "dots" ? "pra onde os pontos apontam" : "tendência"}</span></div>`;
  }
  cl.charts[id] = { ...(cl.charts[id] || {}), marks, type: c.type, at: start };
  const m = marks[start] || {};
  return `<div class="cl-chart" id="${id}" ${c.type === "heat" ? "" : `tabindex="0" role="slider" aria-label="Gráfico ${escapeHtml(c.what || "")}: use as setas" aria-valuemin="0" aria-valuemax="${marks.length - 1}" aria-valuenow="${start}" aria-valuetext="${escapeHtml(`${m.t}: ${m.f}`)}"`}>
    <div class="cl-read"><span>${escapeHtml(m.t || "")}</span><b>${escapeHtml(m.f || "")}</b></div>${body}${foot}</div>`;
}
function clobaPick2(id, i) {
  const c = cl.charts[id], box = clEl(id);
  if (!c || !box || !c.marks[i]) return;
  c.at = i;
  box.querySelector(".cl-read").innerHTML = `<span>${escapeHtml(c.marks[i].t)}</span><b>${escapeHtml(c.marks[i].f)}</b>`;
  box.querySelectorAll(".is-on").forEach((x) => x.classList.remove("is-on"));
  const el = box.querySelector(`[data-i="${i}"]`);
  if (el) el.classList.add("is-on");
  if (c.type !== "heat") { box.setAttribute("aria-valuenow", i); box.setAttribute("aria-valuetext", `${c.marks[i].t}: ${c.marks[i].f}`); }
}
function clobaChartBind(id) {
  const c = cl.charts[id], box = clEl(id);
  if (!c || !box) return;
  clobaPick2(id, c.at);
  if (c.type === "heat") return;
  const area = box.querySelector(".cl-bars, .cl-plot");
  const at = (e) => {
    const r = area.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
    if (c.type === "bars") return Math.min(c.marks.length - 1, Math.max(0, Math.floor((x / 100) * c.marks.length)));
    const far = (p) => (c.type === "dots" ? Math.hypot(((p.x - x) * r.width) / 100, ((p.y - y) * r.height) / 100) : Math.abs(p.x - x));
    return c.pts.reduce((a, p) => (far(p) < far(a) ? p : a)).i;
  };
  area.addEventListener("pointerdown", (e) => clobaPick2(id, at(e)));
  area.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) clobaPick2(id, at(e)); });
  box.addEventListener("keydown", (e) => {
    const go = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!go) return;
    e.preventDefault();
    clobaPick2(id, Math.min(c.marks.length - 1, Math.max(0, c.at + go)));
  });
}

/* ---------- cartão da resposta ---------- */
function clobaCardHtml(a, id) {
  const tone = (g) => (g === true ? " is-good" : g === false ? " is-bad" : "");
  const row = (x) => {
    const tag = x.q ? "button" : "div";
    return `<${tag} class="cl-row"${x.q ? ` type="button" data-click="clobaTap" data-q="${escapeHtml(x.q)}"` : ""}>
      <span class="cl-row-e" aria-hidden="true">${escapeHtml(x.e || "•")}</span>
      <span class="cl-row-n"><b>${escapeHtml(x.n)}</b>${x.s ? `<small class="${tone(x.tone).trim()}">${escapeHtml(x.s)}</small>` : ""}${Number.isFinite(x.r) ? `<span class="cl-mini"><i style="width:${Math.max(2, Math.min(100, x.r * 100))}%"></i></span>` : ""}</span>
      ${x.v ? `<span class="cl-row-v">${escapeHtml(x.v)}</span>` : ""}${x.q ? '<span class="cl-row-go" aria-hidden="true">›</span>' : ""}</${tag}>`;
  };
  const pairMax = a.pair ? Math.max(...a.pair.map((x) => x.v || 0)) : 0;
  return `<article class="cl-card${a.empty || a.unknown ? " is-empty" : ""}" style="--rc:${a.color}">
    <header class="cl-top"><span class="cl-top-e${a.emoji.length > 3 ? " is-two" : ""}" aria-hidden="true">${escapeHtml(a.emoji)}</span><span><b>${escapeHtml(a.title)}</b>${a.period ? `<small>${escapeHtml(a.period)}</small>` : ""}</span></header>
    ${a.hero ? `<p class="cl-hero${a.hero.v.length > 14 ? " is-long" : ""}"><b>${escapeHtml(a.hero.v)}</b>${a.hero.s ? `<span>${escapeHtml(a.hero.s)}</span>` : ""}</p>` : ""}
    <p class="cl-say">${clRich(a.say)}</p>
    ${a.delta && !a.pair ? `<p class="cl-delta${tone(a.delta.good)}">${a.delta.dir > 0 ? "▲" : a.delta.dir < 0 ? "▼" : "＝"} ${escapeHtml(a.delta.t)}</p>` : ""}
    ${a.meter ? `<div class="cl-meter"><span><b>${escapeHtml(a.meter.l)}</b>${escapeHtml(a.meter.v)}${a.meter.of ? ` de ${escapeHtml(a.meter.of)}` : ""}</span><i class="${a.meter.down && a.meter.r > 1 ? "is-over" : ""}"><em style="width:${Math.min(100, Math.max(0, a.meter.r * 100))}%"></em></i></div>` : ""}
    ${a.pair ? `<div class="cl-pair">${a.pairTitle ? `<b class="cl-label">${escapeHtml(a.pairTitle)}</b>` : ""}${a.pair.map((x) => `<div class="${x.on ? "is-on" : ""}"><span>${escapeHtml(x.l)}${x.s ? ` <small>${escapeHtml(x.s)}</small>` : ""}</span><b>${escapeHtml(x.f)}</b>${x.v === null || !pairMax ? "" : `<i style="width:${Math.max(2, (x.v / pairMax) * 100)}%"></i>`}</div>`).join("")}</div>` : ""}
    ${clobaChartHtml(a.chart, id)}
    ${a.tiles.length ? `<div class="toba-stats">${a.tiles.map((t) => `<div class="toba-stat"><span class="toba-stat-label">${escapeHtml(t.l)}</span><span class="toba-stat-value">${escapeHtml(t.v)}</span>${t.s ? `<span class="toba-stat-sub">${escapeHtml(t.s)}</span>` : ""}</div>`).join("")}</div>` : ""}
    ${a.list.length ? `<div class="cl-list">${a.listTitle ? `<b class="cl-label">${escapeHtml(a.listTitle)}</b>` : ""}${a.list.map(row).join("")}</div>` : ""}
    ${a.notes.length ? `<ul class="cl-notes">${a.notes.map((n) => `<li>${clRich(n)}</li>`).join("")}</ul>` : ""}
    ${a.quip ? `<p class="cl-quip"><img src="icons/icon-192.png" alt="Cloba" width="28" height="28" /><span>${escapeHtml(a.quip)}</span></p>` : ""}
    ${a.app ? `<a class="cl-open" href="${escapeHtml(a.href)}">Abrir ${escapeHtml(a.app)} <span aria-hidden="true">›</span></a>` : ""}
  </article>
  ${a.more.length ? `<div class="cl-more">${a.more.slice(0, 4).map((m) => clChip(m.t, m.q)).join("")}</div>` : ""}`;
}

function clobaAskNow(text) {
  const raw = String(text || "").trim();
  if (!raw) return;
  const cx = clobaFresh();
  if (clobaNoteTurn(raw, cx)) return; // ✍️ "tomei um whey, anota aí" (cloba-anota-tela.js)
  let a;
  try {
    a = clobaAnswer(raw, cx, cl.last);
  } catch (err) {
    console.error("Cloba tropeçou:", err);
    a = { emoji: "💥", color: "var(--red)", title: "Tropecei aqui", say: "Deu ruim nessa conta. Teus dados tão intactos, eu só leio. Pergunta de outro jeito que eu tento de novo.", tiles: [], list: [], notes: [], more: [], unknown: true, q: null };
  }
  if (!a) return;
  if (a.q && a.q.metrics.length) cl.last = a.q;
  clobaRemember("recent", raw, 12);
  if (a.unknown) clobaRemember("missed", raw, 30);
  const id = `clChart${++cl.n}`;
  const box = clobaTurn(raw, clobaCardHtml(a, id));
  clobaChartBind(id);
  clobaSide();
  history.replaceState(null, "", `?q=${encodeURIComponent(raw)}`);
  clobaShow(box);
}
function clobaTurn(raw, html) {
  const box = document.createElement("section");
  box.className = "cl-turn";
  box.innerHTML = `<p class="cl-me">${escapeHtml(raw)}</p>${html}`;
  clEl("clHello").hidden = true;
  clEl("clFeed").appendChild(box);
  while (clEl("clFeed").children.length > 12) clEl("clFeed").firstElementChild.remove();
  return box;
}
function clobaShow(box) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 12, behavior: calm || cl.n === 1 ? "auto" : "smooth" }));
}

/* ---------- ideias, recentes e o que ele não soube ---------- */
function clobaTabs() {
  clEl("clTabs").innerHTML = CLOBA_SHELVES.map((s, i) => `<button type="button" role="tab" aria-selected="${i === cl.tab}" style="--rc:${s.c}" data-click="clobaTab" data-i="${i}"><span aria-hidden="true">${s.e}</span>${s.n}</button>`).join("");
  const s = CLOBA_SHELVES[cl.tab];
  const list = clobaShelf(clobaFresh(), s);
  clEl("clShelf").style.setProperty("--rc", s.c);
  clEl("clShelf").innerHTML = list.length ? list.map((t) => `<button type="button" data-click="clobaTap" data-q="${escapeHtml(t)}">${escapeHtml(t)}<span aria-hidden="true">›</span></button>`).join("") : tobaEmpty(s.e, "Ainda não tem dado disso", s.note ? "Monta teu Ozemtoba uma vez que eu passo a anotar por aqui." : s.n === "Cruzar" ? "Preciso de uns 10 dias de duas coisas pra comparar." : "Usa o app uns dias que as perguntas aparecem aqui.");
}
function clobaSide() {
  const p = clobaPrefs();
  clEl("clRecent").innerHTML = p.recent.length ? `<b class="cl-label">Tuas últimas</b><div class="cl-more">${p.recent.slice(0, 6).map((t) => clChip(t, t)).join("")}</div>` : "";
  clEl("clMissed").innerHTML = p.missed.length ? `<details class="cl-missed"><summary>🧠 ${p.missed.length} ${p.missed.length === 1 ? "pergunta que eu não soube" : "perguntas que eu não soube"}</summary><ul>${p.missed.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul><div class="cl-missed-go"><button type="button" class="btn btn-secondary" data-click="clobaCopyMissed">📋 Copiar pra mandar pro Cloba</button><button type="button" class="btn btn-secondary" data-click="clobaClearMissed">🧹 Limpar</button></div></details>` : "";
}
function clobaHintList(text) {
  const words = clobaBare(clobaClean(text)).split(" ").filter((w) => w.length > 1);
  if (!words.length) return [];
  const pool = [...clobaPrefs().recent, ...CLOBA_SHELVES.flatMap((s) => s.list)];
  const seen = new Set();
  const score = (t) => { const own = clobaBare(clobaClean(t)).split(" "); return words.filter((w) => own.some((o) => o.startsWith(w.slice(0, 5)))).length; };
  return pool.filter((t) => { const k = clobaNorm(t).replace(/\W/g, ""); return !seen.has(k) && seen.add(k); }).map((t) => ({ t, s: score(t) })).filter((x) => x.s && clobaNorm(x.t) !== clobaNorm(text)).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.t);
}

tobaActions({
  clobaAsk() { const i = clEl("clInput"); const t = i.value; i.value = ""; i.blur(); clEl("clHints").hidden = true; clobaAskNow(t); },
  clobaTap(el) { clEl("clInput").value = ""; clEl("clHints").hidden = true; clobaAskNow(el.dataset.q); },
  clobaTab(el) { cl.tab = Number(el.dataset.i); clobaTabs(); clEl("clTabs").children[cl.tab].scrollIntoView({ block: "nearest", inline: "center" }); },
  clobaCell(el) { clobaPick2(el.closest(".cl-chart").id, Number(el.dataset.i)); },
  clobaHint(el) {
    const list = el.value.trim().length > 1 ? clobaHintList(el.value) : [];
    clEl("clHints").hidden = !list.length;
    clEl("clHints").innerHTML = list.map((t) => `<button type="button" data-click="clobaTap" data-q="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join("");
  },
  async clobaCopyMissed() {
    const text = `Cloba, essas tu não soube responder:\n${clobaPrefs().missed.map((t) => `- ${t}`).join("\n")}`;
    try { await navigator.clipboard.writeText(text); tobaToast("Copiado ✓"); } catch (err) { showPageMessage(text, { title: "Copia daqui", icon: "📋" }); }
  },
  clobaClearMissed() { clobaPrefsSave({ ...clobaPrefs(), missed: [] }); clobaSide(); },
});

(() => {
  clobaFresh(true);
  clobaTabs();
  clobaSide();
  const q = new URLSearchParams(location.search).get("q");
  if (q) clobaAskNow(q.slice(0, 160));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) cl.at = 0; });
  window.addEventListener("pageshow", (e) => { if (e.persisted) cl.at = 0; });
})();
