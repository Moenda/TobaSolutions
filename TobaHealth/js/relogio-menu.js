/*
 * Toba Health · 🩻 Raio-X · 🎛️ Menu de quadradinhos (v2.69)
 *
 * Pedido do Rafa: "os quadradinho lá em cima e vc clica e vai abrindo, tipo os troféu...
 * com destaque de cor... os card por conteúdo". Antes a tela era uma tira comprida e os
 * atalhos rolavam a página até lá embaixo. Agora cada assunto é um quadradinho com cor
 * própria e o número do dia; tocar abre o conteúdo logo embaixo do menu, um por vez.
 * Só mostra e esconde: quem desenha cada bloco continua sendo o renderWatch*() dele.
 *   - watchUi.tab = assunto aberto (undefined = o padrão; "" = tudo fechado). Só na memória.
 *   - Rolou e o menu saiu da tela: aparece a barrinha (#wmDock) com os mesmos assuntos.
 * Assunto novo = item no WM_TABS + <section class="wm-sec" data-tab> no HTML.
 */

const wmPct = (v, goal) => (goal > 0 ? Math.max(0, Math.min(100, Math.round((v / goal) * 100))) : null);

/* val(sel, isToday) devolve { v: texto, u?: unidade miudinha, pct?: 0 a 100 da barrinha } ou null (sem dado = "--") */
const WM_TABS = [
  {
    id: "focus", icon: "🎯", name: "Foco", color: "#e3b341", empty: "O Cloba precisa de uns 4 dias de sono ou de passos pra escolher o foco da semana.",
    val(sel, isToday) {
      if (!isToday) return { v: "só hoje" };
      const habits = wdtHabits();
      if (!habits.some((h) => h.k !== "strength")) return null;
      const h = wdtPickFocus(habits);
      return h ? { v: h.name, pct: wmPct(h.v, h.goal) } : { v: "Em dia 😎", pct: 100 };
    },
  },
  {
    id: "move", icon: "👟", name: "Passos", color: "#3fb950", empty: "Nada do relógio nesse dia.",
    val(sel) { const v = watchMetricVal("steps", sel); return v === null ? null : { v: watchInt(v), pct: wmPct(v, watchGoals().steps) }; },
  },
  {
    id: "sleep", icon: "😴", name: "Sono", color: "#58a6ff", empty: "Sem noite registrada.",
    val(sel) { const v = watchMetricVal("sleep", sel); return v === null ? null : { v: watchHours(v), pct: wmPct(v, watchGoals().sleepMin) }; },
  },
  {
    id: "food", icon: "🍽️", name: "Ozemtoba", color: "#ff9f43",
    empty: "Nada anotado ainda. Anota o que comeu no Ozemtoba e a conta aparece aqui.", go: ["../TobaDiet/TobaDiet-Index.html", "🍽️ Abrir o Ozemtoba"],
    val(sel) { const x = wdtDay(sel); return !x || !x.day.log.length ? null : { v: watchInt(x.kcal), u: "kcal", pct: wmPct(x.kcal, x.day.goal.kcal) }; },
  },
  {
    id: "cloba", icon: "🤡", name: "Cloba", color: "#ff6b9d", empty: "O Cloba ainda não tem o que falar desse dia. Milagre.",
    val(sel) { const r = wndScore(sel); return r ? { v: String(r.score), u: "de 100", pct: r.score } : null; },
  },
  {
    id: "body", icon: "🧬", name: "Corpo", color: "#2dd4bf", empty: "O relógio ainda não mandou stress, oxigênio nem temperatura.",
    val(sel) {
      for (const metric of ["energy", "stress"]) {
        const t = WATCH_BODY_TILES.find((x) => x.metric === metric);
        const last = t && watchBodyTileValue(t, sel);
        if (last) return { v: watchInt(last.v), u: metric === "energy" ? "energy" : "stress", pct: wmPct(last.v, 100) };
      }
      return null;
    },
  },
  {
    id: "scale", icon: "⚖️", name: "Balança", color: "#c084fc", empty: "Nenhuma pesagem ainda.",
    val() {
      const list = watchScaleList().filter((w) => Number(w.weight) > 0);
      return list.length ? { v: `${Number(list[list.length - 1].weight).toFixed(1).replace(".", ",")}`, u: "kg" } : null;
    },
  },
  {
    id: "trend", icon: "📈", name: "Evolução", color: "#a3e635", empty: "Precisa de duas semanas de relógio pra comparar.",
    val() { const t = watchUi.trend; return t ? { v: `▲${t.good} ▼${t.bad}`, pct: wmPct(t.good, t.good + t.bad) } : null; },
  },
  {
    id: "history", icon: "🗓️", name: "Histórico", color: "#818cf8", empty: "Nada do relógio ainda.",
    val(sel) {
      const ym = sel.slice(0, 7);
      const dates = Object.keys(watchDays()).filter((d) => d.startsWith(ym) && watchHasData(watchDay(d)));
      if (!dates.length) return null;
      const m = watchMonthSummary(dates, watchGoals());
      return { v: `🏆 ${m.hit}`, u: m.hit === 1 ? "dia" : "dias", pct: wmPct(m.hit, m.stepDays) }; // dias na meta no mês
    },
  },
];

function wmSection(id) {
  return document.querySelector(`#wmPanel .wm-sec[data-tab="${id}"]`);
}

// Tem alguma coisa desenhada nessa seção?
function wmFilled(id) {
  const sec = wmSection(id);
  return Boolean(sec) && [...sec.children].some((x) => !x.classList.contains("wm-empty") && !x.hidden && x.innerHTML.trim());
}

// Qual assunto tá aberto de verdade: o 🎯 Foco só existe em hoje, em dia passado abre o 👟
function wmCurrent() {
  if (watchUi.tab === "") return "";
  const isToday = watchSelDate() === toIsoDate();
  if (watchUi.tab === undefined) return isToday && wmFilled("focus") ? "focus" : "move";
  return watchUi.tab === "focus" && !isToday ? "move" : watchUi.tab;
}

function wmTileValue(t, sel, isToday) {
  try { return t.val(sel, isToday); } catch (err) {
    console.error(`Raio-X: erro no quadradinho ${t.id}`, err); // um número nunca derruba o menu
    return null;
  }
}

// 🌙 a hora de deitar de hoje + a porta do 👿 Boss, embaixo da noite (só em hoje)
function renderWatchBed() {
  const el = document.getElementById("watchBed");
  if (!el) return;
  const line = watchSelDate() === toIsoDate() ? wslTonightLine(toIsoDate()) : "";
  el.hidden = !line;
  el.innerHTML = line ? `<p class="wm-bed">${escapeHtml(line.replace(" O porquê tá no 😴 Sono.", ""))}</p>
    <a class="wdt-go" href="TobaHealth-Boss.html">👿 Abrir o Boss do Sono ›</a>` : "";
}

function renderWatchMenu() {
  const el = document.getElementById("watchMenu");
  if (!el) return;
  try { renderWatchBed(); } catch (err) { console.error("Raio-X: erro na hora de deitar", err); }
  const sel = watchSelDate();
  const isToday = sel === toIsoDate();
  const cur = wmCurrent();
  el.classList.toggle("has-open", Boolean(cur));
  el.innerHTML = WM_TABS.map((t) => {
    const x = wmTileValue(t, sel, isToday);
    const on = t.id === cur;
    return `<button type="button" class="wm-tile${on ? " is-on" : ""}${x ? "" : " is-none"}" style="--wm:${t.color}" data-click="wmPick" data-id="${t.id}" aria-expanded="${on}" aria-controls="wmPanel">
        <span class="wm-name"><span class="wm-icon" aria-hidden="true">${t.icon}</span>${t.name}</span>
        <b class="wm-val">${x ? escapeHtml(x.v) : "--"}${x && x.u ? ` <small>${escapeHtml(x.u)}</small>` : ""}</b>
        <span class="wm-bar">${x && x.pct !== null && x.pct !== undefined ? `<i style="width:${x.pct}%"></i>` : ""}</span>
      </button>`;
  }).join("");
  const dock = document.getElementById("wmDock");
  if (dock) dock.innerHTML = WM_TABS.map((t) => `<button type="button" class="wm-dot${t.id === cur ? " is-on" : ""}" style="--wm:${t.color}" data-click="wmPick" data-id="${t.id}" data-dock="1" aria-label="${t.name}">${t.icon}</button>`).join("");
  document.getElementById("wmHint").hidden = Boolean(cur);
  WM_TABS.forEach((t) => {
    const sec = wmSection(t.id);
    if (!sec) return;
    sec.style.setProperty("--wm", t.color);
    sec.hidden = t.id !== cur;
    let empty = sec.querySelector(".wm-empty");
    if (wmFilled(t.id)) {
      if (empty) empty.remove();
    } else if (!empty) {
      empty = document.createElement("div");
      empty.className = "card wm-empty";
      empty.innerHTML = `<p>${t.icon} ${escapeHtml(t.empty)}</p>${t.go ? `<a class="wdt-go" href="${t.go[0]}">${t.go[1]} ›</a>` : ""}`;
      sec.append(empty);
    }
  });
}

tobaActions({
  wmPick(el) {
    const id = el.dataset.id;
    const dock = Boolean(el.dataset.dock);
    const goToday = id === "focus" && watchSelDate() !== toIsoDate();
    const close = !dock && !goToday && wmCurrent() === id; // tocar de novo fecha, igual os troféus
    watchUi.tab = close ? "" : id;
    if (goToday) watchSetDate(toIsoDate()); // o foco fala de agora: volta pra hoje
    else renderWatchMenu();
    const sec = close ? null : wmSection(id);
    if (sec) {
      sec.classList.remove("is-in");
      void sec.offsetWidth; // recomeça a animação
      sec.classList.add("is-in");
    }
    // o foco do teclado continua no quadradinho, que acabou de ser redesenhado
    const again = document.querySelector(`#${dock ? "wmDock" : "watchMenu"} [data-id="${id}"]`);
    if (again) again.focus({ preventScroll: true });
    // pela barrinha a pessoa tá no meio de outro assunto: começa o novo do topo
    if (dock) window.scrollTo(0, document.getElementById("wmPanel").getBoundingClientRect().top + window.scrollY - document.getElementById("wmDock").offsetHeight - 14);
  },
});

(function wmSetupDock() {
  const menu = document.getElementById("watchMenu");
  const dock = document.getElementById("wmDock");
  if (!menu || !dock || typeof IntersectionObserver !== "function") return;
  new IntersectionObserver(([e]) => {
    dock.classList.toggle("is-up", !e.isIntersecting && e.boundingClientRect.bottom < 0);
  }).observe(menu);
})();
