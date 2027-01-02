/* =====================================================================
 * ✍️ Pergunte ao Cloba · o cartão de anotar (v3.37)
 * Rascunho -> a pessoa ajusta e toca em Anotar -> gravado, com Desfazer no próprio cartão.
 * Regras e gravação no cloba-anota.js; aqui é só tela. Vem antes do cloba.js.
 * ===================================================================== */
const clNotes = {}; // id do cartão -> rascunho (só memória: fechou a tela sem anotar, não ficou nada)
let clNoteLast = "";

// Devolve true se a frase era pra anotar (e já desenhou)
function clobaNoteTurn(raw, cx) {
  let note = null;
  try { note = clobaNote(raw, cx, clNotes[clNoteLast] || null); } catch (err) { console.error("Cloba tropeçou ao anotar:", err); }
  if (!note) { clNoteLast = ""; return false; }
  const id = `clNote${++cl.n}`;
  if (note.fixed) { // "foram 2 scoops": o cartão de cima dá lugar a esse
    const old = document.querySelector(`[data-note="${clNoteLast}"]`);
    if (old) old.closest(".cl-turn").remove();
    delete clNotes[clNoteLast];
  }
  clNotes[id] = note;
  clNoteLast = note.kind === "food" ? id : "";
  const box = clobaNoteTurnBox(raw, id);
  history.replaceState(null, "", location.pathname); // recarregar a tela não pode anotar de novo
  clobaShow(box, clobaNoteSpeak(id));
  return true;
}
const clobaNoteTurnBox = (raw, id) => clobaTurn(raw, `<div data-note="${id}">${clobaNoteHtml(id)}</div>`, { note: id });
function clobaNoteSpeak(id) {
  const d = clNotes[id];
  return d.kind === "other" ? d.other.t : d.saved ? "Anotado no Ozemtoba" : d.done ? "Já tava anotado" : "Confere e toca em Anotar";
}
// `focus` = pra onde vai o foco (o botão que tinha ele acabou de ser trocado); sem achar, vai pro título do cartão
function clobaNoteDraw(id, focus = null) {
  const box = document.querySelector(`[data-note="${id}"]`);
  if (!box) return;
  box.innerHTML = clobaNoteHtml(id);
  if (focus !== null) { const el = (focus && box.querySelector(focus)) || box.querySelector(".cl-title"); if (el) el.focus({ preventScroll: true }); }
  clobaTalkSave();
}
// Gravou ou desfez: os outros rascunhos abertos conferem de novo se já tem igual
const clobaNoteOthers = (id) => Object.keys(clNotes).filter((k) => k !== id && clNotes[k].kind === "food" && !clNotes[k].saved).forEach((k) => clobaNoteDraw(k));
// Voltou pra tela: o que foi anotado por aqui ainda tá lá? (pode ter sido tirado no Ozemtoba)
function clobaNoteBackIn(d, cx) {
  if (d.saved && !(Array.isArray(cx.diet.log) ? cx.diet.log : []).some((l) => l && l.id === d.saved.id)) d.saved = null;
  return d;
}

function clobaNoteCard(emoji, color, title, period, body, foot = "") {
  return `<article class="cl-card" style="--rc:${color}">
    <header class="cl-top"><span class="cl-top-e" aria-hidden="true">${escapeHtml(emoji)}</span><span><h2 class="cl-title" tabindex="-1">${escapeHtml(title)}</h2>${period ? `<small>${escapeHtml(period)}</small>` : ""}</span></header>
    ${body}${foot}</article>`;
}
const clobaNoteOpen = (href, text) => `<a class="cl-open" href="${escapeHtml(href)}">${escapeHtml(text)} <span aria-hidden="true">›</span></a>`;
function clobaNoteWhen(d) {
  const today = toIsoDate();
  return `${d.date === today ? "hoje" : d.date === tobaAddDays(today, -1) ? "ontem" : clobaShortDay(d.date)} · ${d.time}`;
}

function clobaNoteHtml(id) {
  const d = clNotes[id];
  if (d.kind === "other") {
    const set = new URLSearchParams(String(d.other.href).split("?")[1] || "");
    const money = Number(set.get("valor")), name = set.get("nome");
    if (money || name) return clobaNoteCard(d.other.e, d.other.c, d.other.t, "", `<p class="cl-say">Já deixei ${[money ? `<b>${escapeHtml(formatCurrency(money))}</b>` : "", name ? `<b>${escapeHtml(name)}</b>` : ""].filter(Boolean).join(" em ")} no formulário. Falta só conferir e salvar lá no Gastos.</p>`, clobaNoteOpen(d.other.href, "Conferir no Gastos"));
    return clobaNoteCard(d.other.e, d.other.c, d.other.t, "", `<p class="cl-say">${d.other.say || `Por enquanto eu só <b>anoto comida</b>. Esse aí eu te levo até ${escapeHtml(d.other.app)}.`}</p>`, clobaNoteOpen(d.other.href, d.other.say ? "Abrir Ozemtoba" : "Abrir e anotar"));
  }
  const cx = clobaFresh();
  const color = "var(--c-laranja)";
  const open = clobaNoteOpen(`TobaDiet/TobaDiet-Index.html?tab=hoje`, "Abrir Ozemtoba");
  if (!cx.diet.plan) return clobaNoteCard("🍽️", color, "Anotar no Ozemtoba", "", '<p class="cl-say">Não achei os dados do teu Ozemtoba aqui, então <b>não gravei nada</b>. Abre ele uma vez e volta que eu anoto.</p>', open);
  const day = dietDay(cx.diet, d.date, { today: cx.today, kitchenDb: cx.kitchen });
  if (d.saved) return clobaNoteDone(id, d, day, color, open);
  if (d.done) return clobaNoteCard("✅", color, d.meal, clobaNoteWhen(d), `<p class="cl-say">Teu <b>${escapeHtml(d.meal)}</b> já tá anotado nesse dia. Não mexi em nada.</p>`, open);

  const infos = clobaDraftItems(d).map((i) => dietItemInfo(cx.diet, i, cx.kitchen));
  const sum = dietSum(d.count ? [d.count] : infos);
  const rows = infos.map((x, i) => {
    const it = d.items[i];
    const like = (it.like || []).filter((r) => r !== it.ref).slice(0, 4).map((r) => dietFood(cx.diet, r, cx.kitchen)).filter(Boolean);
    const say = [x.kcal === null ? "sem conta" : `${dietFormatNumber(x.kcal)} kcal`, x.p === null ? "" : `${dietFormatNumber(x.p)} g de proteína`].filter(Boolean).join(" · ");
    return `<div class="cl-eat">
      <span class="cl-row-e" aria-hidden="true">${escapeHtml(dietEmoji(x.e, x.n) || "🍽️")}</span>
      <span class="cl-row-n"><b>${escapeHtml(x.n)}</b><small>${escapeHtml(say)}</small></span>
      <button type="button" class="cl-eat-x" data-click="clobaNoteDrop" data-id="${id}" data-i="${i}" aria-label="Tirar ${escapeHtml(x.n)}">✕</button>
      <div class="cl-step"><button type="button" data-click="clobaNoteStep" data-id="${id}" data-i="${i}" data-d="-1" aria-label="Menos">−</button><b>${escapeHtml(dietMeasureText(x.m, x.qty, x.food))}${x.g !== null && x.m !== "g" ? ` <small>${escapeHtml(dietMeasureText("g", x.g, x.food))}</small>` : ""}</b><button type="button" data-click="clobaNoteStep" data-id="${id}" data-i="${i}" data-d="1" aria-label="Mais">＋</button></div>
      ${it.guess ? `<p class="cl-eat-tip">${it.lost ? "Não sei converter esse tanto." : "Tu não falou quanto."} ${it.why ? `Pus o ${it.why}.` : "Confere aí."}</p>`.replace("o da última", "igual o da última") : ""}
      ${!it.sure && like.length ? `<p class="cl-eat-tip">Era outra?</p><div class="cl-eat-like">${like.map((f) => `<button type="button" class="cl-chip" data-click="clobaNoteSwap" data-id="${id}" data-i="${i}" data-ref="${escapeHtml(f.ref)}">${escapeHtml(f.emoji)} ${escapeHtml(f.name)}</button>`).join("")}</div>` : ""}
    </div>`;
  }).join("");
  const waits = d.unknown.map((n) => `<div class="cl-eat"><span class="cl-row-e" aria-hidden="true">⏳</span><span class="cl-row-n"><b>${escapeHtml(n)}</b><small>Não conheço, então não chuto a conta</small></span></div>`).join("");
  const count = d.count ? `<div class="cl-eat"><span class="cl-row-e" aria-hidden="true">${escapeHtml(dietEmoji("", d.count.name) || "🍽️")}</span><span class="cl-row-n"><b>${escapeHtml(d.count.name)}</b><small>Com a conta que tu falou</small></span></div>` : "";
  const twin = clobaNoteTwin(cx.diet, d);
  d.twin = twin ? twin.id : ""; // o aviso que a pessoa tá vendo (clobaNoteGo só repete se ela viu)
  const kcal = d.unknown.length ? '<p class="cl-hero is-long"><b>⏳ conta depois</b></p>' : `<p class="cl-hero"><b>${sum.partial.kcal ? "+" : ""}${dietFormatNumber(sum.kcal)}</b><span>kcal${sum.p ? ` · ${dietFormatNumber(sum.p)} g de proteína` : ""}</span></p>`;
  // pra onde vai: por fora ou numa refeição do plano que ainda tá aberta
  const slots = d.ok ? [] : day.open.filter((s) => s.slot.items.length || s.slot.id === d.slotId).slice(0, 4);
  const pick = (sid, text) => `<button type="button" class="cl-chip" aria-pressed="${d.slotId === sid}" data-click="clobaNoteDest" data-id="${id}" data-slot="${escapeHtml(sid)}">${escapeHtml(text)}</button>`;
  const dest = slots.length ? `<div><b class="cl-label">Onde entra</b><div class="cl-eat-like">${pick("", "🍰 Por fora")}${slots.map((s) => pick(s.slot.id, `🍴 ${s.slot.name} ${s.slot.time}`)).join("")}</div></div>` : "";
  const notes = [
    twin ? `⚠️ Já tem <b>${escapeHtml(twin.name.slice(0, 60))}</b> às ${escapeHtml(twin.time)}. Só anota se comeu de novo.` : "",
    d.taken ? `Teu <b>${escapeHtml(d.taken)}</b> já tá anotado, então esse entra por fora, sem mexer nele.` : "",
    d.slotId && !d.ok ? "Vale como a refeição inteira do plano." : "",
    d.unknown.length && d.items.length ? "Com uma comida sem conta, a anotação toda espera." : "",
    d.unknown.length ? "Depois tu põe as calorias no Ozemtoba, ou usa o <b>Copiar pro Cloba</b> de lá." : "",
  ].filter(Boolean);
  if (!d.items.length && !d.unknown.length && !d.count) return clobaNoteCard("🍽️", color, "Anotar no Ozemtoba", "", '<p class="cl-say">Tirou tudo, então não tem o que anotar. 😂</p>' + (d.gone ? `<button type="button" class="btn btn-secondary cl-eat-go" data-click="clobaNoteUndrop" data-id="${id}">↩ Voltar ${escapeHtml(clobaNoteGoneName(d, cx))}</button>` : ""));
  return clobaNoteCard(d.ok ? "🍴" : "✍️", color, d.ok ? `${d.meal} do plano` : "Anotar no Ozemtoba", clobaNoteWhen(d),
    `${kcal}<div class="cl-eats">${count}${rows}${waits}</div>${dest}${notes.length ? `<ul class="cl-notes">${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : ""}
    <button type="button" class="btn btn-primary cl-eat-go" data-click="clobaNoteGo" data-id="${id}">${d.unknown.length ? "⏳ Anotar assim mesmo" : twin ? "✅ Anotar mais um" : "✅ Anotar"}</button>`);
}
function clobaNoteGoneName(d, cx) { const f = dietFood(cx.diet, d.gone.it.ref, cx.kitchen); return f ? f.name : "a comida"; }

function clobaNoteDone(id, d, day, color, open) {
  const goal = day.goal.kcal;
  const e = d.saved.entry;
  const left = goal ? goal - day.eaten.kcal : null;
  const say = e.pending ? `Anotei <b>${escapeHtml(e.name.slice(0, 80))}</b>. A conta fica esperando.` : `Tá lá: <b>${escapeHtml(e.name.slice(0, 80))}</b>, ${dietFormatNumber(e.kcal)} kcal.`;
  const today = d.date === toIsoDate();
  const meter = goal ? `<div class="cl-meter"><span><b>${today ? "Teu dia agora" : "Como ficou o dia"}</b>${dietFormatNumber(day.eaten.kcal)} de ${dietFormatNumber(goal)} kcal</span><i class="${left < 0 ? "is-over" : ""}"><em style="width:${Math.min(100, (day.eaten.kcal / goal) * 100)}%"></em></i></div>` : "";
  const prot = day.goal.p ? `<div class="cl-meter"><span><b>Proteína</b>${dietFormatNumber(day.eaten.p)} de ${dietFormatNumber(day.goal.p)} g</span><i><em style="width:${Math.min(100, (day.eaten.p / day.goal.p) * 100)}%"></em></i></div>` : "";
  return clobaNoteCard("✅", "var(--c-verde)", "Anotado no Ozemtoba", clobaNoteWhen(d),
    `<p class="cl-say">${say}</p>${meter}${prot}<button type="button" class="btn btn-secondary cl-eat-go" data-click="clobaNoteBack" data-id="${id}">↩ Desfazer</button>`, open);
}

const clobaNoteOf = (el) => clNotes[el.dataset.id];
function clobaNoteReload() { cl.at = 0; clobaFresh(true); clobaTabs(); }

tobaActions({
  clobaNoteStep(el) {
    const it = clobaNoteOf(el).items[Number(el.dataset.i)];
    const up = Number(el.dataset.d) > 0;
    const step = it.m === "g" ? (it.qty > 100 || (up && it.qty === 100) ? 50 : 10) : it.ref.startsWith("i:") ? 0.25 : 0.5;
    it.qty = Math.max(it.m === "g" ? 5 : step, Math.round((it.qty + (up ? step : -step)) * 100) / 100);
    it.guess = false;
    clobaNoteOf(el).ok = false;
    clobaNoteKeep(el);
  },
  clobaNoteDrop(el) {
    const d = clobaNoteOf(el), i = Number(el.dataset.i);
    d.gone = { i, it: d.items.splice(i, 1)[0], ok: d.ok };
    d.ok = false;
    clobaNoteDraw(el.dataset.id, d.items.length ? `.cl-eat-x[data-i="${Math.min(i, d.items.length - 1)}"]` : '[data-click="clobaNoteUndrop"]');
  },
  clobaNoteUndrop(el) {
    const d = clobaNoteOf(el);
    if (!d || !d.gone) return;
    d.items.splice(d.gone.i, 0, d.gone.it);
    d.ok = d.gone.ok;
    d.gone = null;
    clobaNoteDraw(el.dataset.id, '[data-click="clobaNoteGo"]');
  },
  clobaNoteSwap(el) {
    const it = clobaNoteOf(el).items[Number(el.dataset.i)], cx = clobaFresh();
    const food = dietFood(cx.diet, el.dataset.ref, cx.kitchen);
    if (!food) return;
    const old = it.ref;
    const keep = it.m === food.unit || (it.m === "g" && food.unit !== "un" && food.unit !== "por") || food.m[it.m];
    const usual = clobaUsualAmount(cx, food);
    Object.assign(it, { ref: food.ref, like: [old, ...it.like.filter((r) => r !== food.ref)] }, keep && !it.guess ? {} : { qty: usual.qty, m: usual.m, guess: true, why: usual.why });
    clobaNoteDraw(el.dataset.id, `[data-click="clobaNoteSwap"][data-i="${el.dataset.i}"]`);
  },
  clobaNoteDest(el) { clobaNoteOf(el).slotId = el.dataset.slot; clobaNoteKeep(el); },
  clobaNoteGo(el) {
    const id = el.dataset.id, d = clNotes[id];
    if (!d || d.saved) return;
    const twin = clobaNoteTwin(clobaFresh(true).diet, d);
    if (twin && twin.id !== d.twin) { clobaNoteDraw(id, '[data-click="clobaNoteGo"]'); tobaToast("Opa, já tem um igual. Confere aí"); return; }
    const r = clobaNoteSave(d, clobaFresh(true).kitchen);
    if (r.err === "tomada") { d.taken = d.meal || "refeição"; d.slotId = ""; if (d.ok) d.done = true; clobaNoteReload(); clobaNoteDraw(id, ""); tobaToast("Já tinham anotado essa refeição"); return; }
    if (r.err) { showPageMessage(r.err === "espaco" ? "A memória do navegador encheu e isso não foi salvo. Baixa um backup e libera espaço." : "Não consegui ler teu Ozemtoba, então nada foi gravado por cima.", { title: "Não salvou", icon: r.err === "espaco" ? "💾" : "🛡️" }); return; }
    d.saved = r;
    clNoteLast = "";
    clobaNoteReload();
    clobaNoteDraw(id, '[data-click="clobaNoteBack"]');
    clobaNoteOthers(id);
    clobaTell(clobaNoteSpeak(id));
  },
  clobaNoteBack(el) {
    const id = el.dataset.id, d = clNotes[id];
    if (!d || !d.saved) return;
    if (!clobaNoteUndo(d.saved.id)) { showPageMessage("Não consegui desfazer agora. Abre o Ozemtoba e tira por lá.", { title: "Não desfez", icon: "💾" }); return; }
    d.saved = null;
    clobaNoteReload();
    clobaNoteDraw(id, '[data-click="clobaNoteGo"]');
    clobaNoteOthers(id);
    tobaToast("Desfeito, saiu do Ozemtoba ↩");
  },
});
// Redesenha sem perder o foco do botão (quem usa teclado ou toca − − −)
function clobaNoteKeep(el) {
  const sel = Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join("");
  clobaNoteDraw(el.dataset.id);
  const again = document.querySelector(sel);
  if (again) again.focus({ preventScroll: true });
}
