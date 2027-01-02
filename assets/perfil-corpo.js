/* =====================================================================
 * Toba · 🔥 Meu corpo e 🗓️ ano de treino no Perfil (v3.19)
 * - Mapa de calor com período (7 dias, 30 dias, ano, vida ou um mês da
 *   faixa), ▶ evolução mês a mês, 🔋 descanso e a ficha de cada músculo.
 * - Só LÊ: tudo sai do hallData.loads (calcWorkoutMuscleLoad, hall-shared.js,
 *   a mesma conta do Treinos). Nada é gravado, nem preferência.
 * Contas puras em cima (testadas em testes/corpo.test.js), tela embaixo.
 * Carregue depois do perfil-hall.js e antes do perfil.js.
 * ===================================================================== */
const CORPO_PERIODS = [
  { id: "7", name: "7 dias", days: 7, title: "nos últimos 7 dias" },
  { id: "30", name: "30 dias", days: 30, title: "nos últimos 30 dias" },
  { id: "365", name: "1 ano", days: 365, title: "no último ano" },
  { id: "all", name: "Vida", days: 0, title: "na vida toda" },
];
const CORPO_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const CORPO_WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const CORPO_REST = {
  hot: { icon: "🔴", name: "Descansando", hint: "treinou ontem ou hoje" },
  ok: { icon: "🟢", name: "Pronto", hint: "2 a 7 dias de folga" },
  old: { icon: "🟣", name: "Esquecido", hint: "mais de 7 dias" },
};

/* ---------------------------------------------------------------------
 * Contas puras. loads = [{ date, items, workout }] em ordem de data
 * ------------------------------------------------------------------- */
// Treinos do período: id de CORPO_PERIODS ou um mês "AAAA-MM"
function corpoLoadsOf(loads, today, period) {
  if (/^\d{4}-\d{2}$/.test(period)) return loads.filter((l) => l.date.startsWith(period));
  const days = CORPO_PERIODS.find((p) => p.id === period)?.days || 0;
  if (!days) return loads;
  const from = tobaAddDays(today, 1 - days);
  return loads.filter((l) => l.date >= from && l.date <= today);
}

// Um item por mês, do primeiro treino até hoje, com os meses parados no meio
function corpoMonths(loads, today) {
  if (!loads.length) return [];
  const byMonth = {};
  loads.forEach((l) => (byMonth[l.date.slice(0, 7)] || (byMonth[l.date.slice(0, 7)] = [])).push(l));
  const months = [];
  let [y, m] = loads[0].date.slice(0, 7).split("-").map(Number);
  const last = today.slice(0, 7);
  for (let key = loads[0].date.slice(0, 7); key <= last; ) {
    const heat = sumMuscleLoads(byMonth[key] || []);
    months.push({ key, heat, days: new Set((byMonth[key] || []).map((l) => l.date)).size, pts: Object.values(heat).reduce((sum, h) => sum + h.effort, 0) });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
    key = `${y}-${String(m).padStart(2, "0")}`;
  }
  return months;
}

// O músculo mais forte de um mês só: a régua das cores da evolução
function corpoMonthMax(months) {
  return Math.max(0, ...months.flatMap((m) => Object.values(m.heat).map((h) => h.effort)));
}

function corpoLevel(effort, max) {
  return max && effort ? Math.min(5, Math.max(1, Math.ceil((effort / max) * 5))) : 0;
}

/* Descanso: último dia em que o músculo trabalhou DE VERDADE (metade ou mais
 * do melhor dia dele nos últimos 180 dias). Uma caminhadinha não conta como
 * treino de perna. days = null quando nunca treinou. */
function corpoRest(loads, today) {
  const from = tobaAddDays(today, -180);
  const byGroup = {};
  loads.forEach((l) => l.items.forEach((it) => {
    const days = byGroup[it.group] || (byGroup[it.group] = {});
    days[l.date] = (days[l.date] || 0) + it.effort;
  }));
  return STRENGTH_GROUPS.map(({ id }) => {
    const all = Object.entries(byGroup[id] || {});
    const recent = all.filter(([date]) => date >= from);
    const best = Math.max(0, ...(recent.length ? recent : all).map(([, pts]) => pts));
    const last = all.filter(([, pts]) => pts >= best * 0.5).map(([date]) => date).sort().pop() || "";
    const days = last ? playerDaysBetween(last, today) : null;
    return { group: id, last, days, state: days === null || days > 7 ? "old" : days < 2 ? "hot" : "ok" };
  });
}

// Quem mais precisa hoje: fora os que estão descansando, os parados há mais tempo
function corpoPicks(rest, n = 3) {
  return rest.filter((r) => r.state !== "hot")
    .sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999)).slice(0, n);
}

// O que trabalhou o músculo: [{ source, effort, share, last }], do maior pro menor
function corpoSources(loads, group) {
  const by = {};
  let total = 0;
  loads.forEach((l) => l.items.forEach((it) => {
    if (it.group !== group) return;
    const s = by[it.source] || (by[it.source] = { source: it.source, effort: 0, last: "" });
    s.effort += it.effort;
    total += it.effort;
    if (l.date > s.last) s.last = l.date;
  }));
  return Object.values(by).map((s) => ({ ...s, share: s.effort / total })).sort((a, b) => b.effort - a.effort);
}

// Pontos do músculo por semana (segunda a domingo), a última é esta
function corpoWeeks(loads, group, today, n = 12) {
  const first = tobaAddDays(playerMonday(today), -7 * (n - 1));
  const weeks = Array.from({ length: n }, (_, i) => ({ monday: tobaAddDays(first, i * 7), pts: 0 }));
  loads.forEach((l) => {
    const i = Math.floor(playerDaysBetween(first, l.date) / 7);
    if (l.date < first || !weeks[i]) return;
    l.items.forEach((it) => { if (it.group === group) weeks[i].pts += it.effort; });
  });
  return weeks;
}

/* O ano em quadradinhos: 53 semanas até hoje. level 1 a 4 por comparação com os
 * teus próprios dias (quartos), 0 = sem treino. */
function corpoYear(loads, today) {
  const start = tobaAddDays(playerMonday(today), -52 * 7);
  const byDay = {};
  loads.forEach((l) => {
    if (l.date < start || l.date > today) return;
    const day = byDay[l.date] || (byDay[l.date] = { date: l.date, pts: 0, workouts: [] });
    day.pts += l.items.reduce((sum, it) => sum + it.effort, 0);
    day.workouts.push(l.workout);
  });
  const trained = Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date));
  const order = trained.map((d) => d.pts).sort((a, b) => a - b);
  trained.forEach((d) => {
    // empate fica no meio do grupo dele, senão quem treina sempre igual ficaria tudo fraco
    const place = (order.filter((p) => p < d.pts).length + order.filter((p) => p <= d.pts).length) / 2 / order.length;
    d.level = 1 + Math.min(3, Math.floor(place * 4));
  });
  const months = {};
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  trained.forEach((d) => {
    months[d.date.slice(0, 7)] = (months[d.date.slice(0, 7)] || 0) + 1;
    weekdays[new Date(`${d.date}T12:00:00`).getDay()] += 1;
  });
  const topMonth = Object.entries(months).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] || null;
  return { start, today, byDay, trained, topMonth, topWeekday: trained.length ? weekdays.indexOf(Math.max(...weekdays)) : -1 };
}

/* ---------------------------------------------------------------------
 * Tela
 * ------------------------------------------------------------------- */
const corpoView = { mode: "heat", period: "30", timer: 0, day: "" };
let corpoYearData = null;

function corpoMonthName(key) {
  return `${CORPO_MONTHS[Number(key.slice(5, 7)) - 1]}/${key.slice(2, 4)}`;
}

function corpoDaysText(days) {
  if (days === null) return "nunca";
  return days <= 0 ? "hoje" : days === 1 ? "ontem" : `há ${formatWorkoutNumber(days, 0)} dias`;
}

function corpoShort(group) {
  return getHallGroupName(group).replace(" de coxa", "");
}

// Card do Perfil: corpo do mês + o mais quente, o devendo e o pronto pra hoje
function renderProfileCorpo() {
  const box = document.getElementById("pfCorpo");
  if (!box || !hallData) return;
  const { loads, today } = hallData;
  const recent = corpoLoadsOf(loads, today, "30");
  const heat = sumMuscleLoads(recent);
  if (!loads.length) {
    box.innerHTML = `
      <a class="card co-card is-empty" href="TobaFit/TobaFit-Treinos.html">
        ${drawMuscleBody(() => 0)}
        <span class="co-card-side"><strong>Esse corpo ainda tá apagado</strong><span>Registra um treino e cada músculo acende na cor do esforço.</span><span class="co-go">🏋️ Ir pro treino</span></span>
      </a>`;
    return;
  }
  const ranked = Object.entries(heat).sort((a, b) => b[1].effort - a[1].effort);
  const pick = corpoPicks(corpoRest(loads, today), 2);
  const line = (label, value, cls = "") => `<span class="co-line${cls}"><small>${label}</small><b>${value}</b></span>`;
  box.innerHTML = `
    <button type="button" class="card co-card" data-click="openHallPage" data-page="muscles">
      ${drawMuscleBody((group) => getMuscleLevel(heat, group), { label: "Teu corpo nos últimos 30 dias" })}
      <span class="co-card-side">
        ${ranked.length ? line("🔥 Mais quente", corpoShort(ranked[0][0]), " is-hot") : line("🛋️ Últimos 30 dias", "Sem treino")}
        ${pick.length ? line("🔋 Bora hoje", pick.map((r) => corpoShort(r.group)).join(" e "), " is-pick") : line("🔋 Hoje", "Tudo descansando")}
        ${line("📅 Em 30 dias", `${new Set(recent.map((l) => l.date)).size} ${new Set(recent.map((l) => l.date)).size === 1 ? "treino" : "dias de treino"}`)}
        <span class="co-go">Abrir o corpo ›</span>
      </span>
    </button>`;
}

function renderHallMusclePage(data) {
  corpoStop();
  if (!data.loads.length) {
    return tobaEmpty("🛋️", "Nenhum músculo acordado ainda", "Registra um treino no 🏋️ Toba Fit que o boneco começa a pegar fogo.", { compact: true });
  }
  data.months = corpoMonths(data.loads, data.today);
  corpoView.mode = "heat";
  corpoView.period = corpoLoadsOf(data.loads, data.today, "30").length ? "30" : "all";
  return `
    <div class="co-modes" role="tablist" style="--i:0">
      <button type="button" role="tab" data-click="corpoMode" data-mode="heat">🔥 Treinado</button>
      <button type="button" role="tab" data-click="corpoMode" data-mode="rest">🔋 Descanso</button>
    </div>
    <section class="card co-stage" style="--i:1">
      <div class="co-stage-top" id="coTop" aria-live="polite"></div>
      ${renderMuscleMap(hallData.heat, { interactive: true, scope: "corpo" })}
      <div id="coLegend"></div>
      <div id="coTime"></div>
    </section>
    <div id="coInfo" class="co-info" style="--i:2"></div>`;
}

// Depois que a página entrou na tela: pinta. Também a cada troca de modo/período.
function paintCorpo({ scroll = false } = {}) {
  const view = document.getElementById("pfHallView");
  if (hallPage !== "muscles" || !view.querySelector(".co-stage")) return;
  const { loads, today, months } = hallData;
  const { mode, period } = corpoView;
  view.querySelectorAll(".co-modes button").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.mode === mode);
    b.setAttribute("aria-selected", String(b.dataset.mode === mode));
  });
  if (mode === "rest") return paintCorpoRest(view, corpoRest(loads, today));

  const isMonth = /^\d{4}-\d{2}$/.test(period);
  const month = isMonth ? months.find((m) => m.key === period) : null;
  const heat = isMonth ? month.heat : sumMuscleLoads(corpoLoadsOf(loads, today, period));
  const max = isMonth ? corpoMonthMax(months) : Math.max(0, ...Object.values(heat).map((h) => h.effort));
  view.querySelectorAll("[data-muscle]").forEach((g) => {
    g.setAttribute("class", `muscle lv-${corpoLevel(heat[g.dataset.muscle]?.effort, max)}`);
  });
  const ranked = Object.entries(heat).sort((a, b) => b[1].effort - a[1].effort);
  const days = new Set(corpoLoadsOf(loads, today, period).map((l) => l.date)).size;
  const when = isMonth ? `em ${corpoMonthName(period)}` : CORPO_PERIODS.find((p) => p.id === period).title;
  document.getElementById("coTop").innerHTML = ranked.length
    ? `<strong>${corpoShort(ranked[0][0])} em chamas 🔥</strong><span>${days} ${days === 1 ? "dia" : "dias"} de treino ${when}</span>`
    : `<strong>Corpo no modo avião ✈️</strong><span>Nenhum treino ${when}</span>`;
  document.getElementById("coLegend").innerHTML = `
    <div class="muscle-legend" aria-hidden="true"><span>pouco</span><i class="lv-1"></i><i class="lv-2"></i><i class="lv-3"></i><i class="lv-4"></i><i class="lv-5"></i><span>pegando fogo</span></div>
    ${isMonth ? '<p class="co-note">Cor comparada com o teu mês mais forte.</p>' : ""}`;

  const time = document.getElementById("coTime");
  if (!time.querySelector(".co-strip")) {
    const top = Math.max(1, ...months.map((m) => m.pts));
    time.innerHTML = `
      <div class="co-periods" role="group" aria-label="Período">${CORPO_PERIODS.map((p) => `<button type="button" data-click="corpoPeriod" data-period="${p.id}">${p.name}</button>`).join("")}</div>
      ${months.length > 1 ? `
      <div class="co-evo"><span>📈 Mês a mês</span><button type="button" data-click="corpoPlay" id="coPlay">▶ Ver a evolução</button></div>
      <div class="co-strip">${months.map((m) => `
        <button type="button" data-click="corpoPeriod" data-period="${m.key}" aria-label="${corpoMonthName(m.key)}, ${m.days} dias de treino"><i style="--h:${Math.round((m.pts / top) * 100)}%"></i><span>${corpoMonthName(m.key)}</span></button>`).join("")}</div>` : ""}`;
    const strip = time.querySelector(".co-strip");
    if (strip) strip.scrollLeft = strip.scrollWidth;
  }
  time.querySelectorAll("[data-period]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.period === period);
    b.setAttribute("aria-pressed", String(b.dataset.period === period));
  });
  const active = time.querySelector(".co-strip .is-active");
  if (scroll && active) {
    const strip = active.parentElement;
    strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.offsetWidth / 2, behavior: hallReducedMotion() ? "auto" : "smooth" });
  }
  if (corpoView.timer) return; // tocando a evolução: a lista de baixo fica parada

  const shape = getBodyShape(heat);
  const asleep = STRENGTH_GROUPS.filter((g) => !heat[g.id]);
  document.getElementById("coInfo").innerHTML = !ranked.length ? "" : `
    <section class="card co-shape">
      <span class="co-shape-icon">${shape.icon}</span>
      <span class="co-shape-body"><strong>${shape.name}</strong><span>${shape.note}</span></span>
      <span class="pfh-split is-in" aria-hidden="true"><i style="--w:${shape.upperPct}%"></i></span>
      <span class="pfh-split-legend"><span>💪 Tronco ${shape.upperPct}%</span><span>🦵 Perna ${shape.lowerPct}%</span></span>
    </section>
    <div class="pfh-section-title">🏅 Ranking <span>${when}</span></div>
    <section class="card co-rank">${ranked.map(([group, h], i) => `
      <button type="button" data-click="showMuscleHeat" data-group="${group}">
        <span class="co-rank-pos">${["🥇", "🥈", "🥉"][i] || `${i + 1}º`}</span>
        <span class="co-rank-name">${corpoShort(group)}</span>
        <span class="muscle-rank-bar"><span class="lv-${corpoLevel(h.effort, max)}" style="width:${Math.max(6, (h.effort / ranked[0][1].effort) * 100)}%"></span></span>
        <span class="co-rank-value">${formatWorkoutNumber(h.effort, 0)} pts</span>
      </button>`).join("")}
      ${asleep.length ? `<p class="co-asleep">${asleep.length === 1 ? "Ficou de fora" : "Ficaram de fora"}: <b>${asleep.map((g) => corpoShort(g.id)).join(", ")}</b>. ${MUSCLE_LAZY_LINES[asleep[0].id]}</p>` : ""}
      <p class="co-note">1 pt = 1 repetição na carga normal do exercício. Caminhada, bike e alongamento também contam, mais leve.</p>
    </section>`;
}

function paintCorpoRest(view, rest) {
  corpoStop();
  const by = Object.fromEntries(rest.map((r) => [r.group, r]));
  view.querySelectorAll("[data-muscle]").forEach((g) => g.setAttribute("class", `muscle rs-${by[g.dataset.muscle].state}`));
  const picks = corpoPicks(rest);
  document.getElementById("coTop").innerHTML = picks.length
    ? `<strong>Bora ${picks.slice(0, 2).map((r) => corpoShort(r.group).toLowerCase()).join(" e ")}?</strong><span>Quem tá parado há mais tempo</span>`
    : `<strong>Hoje é dia de sofá 🛋️</strong><span>Todo mundo treinou ontem ou hoje</span>`;
  document.getElementById("coLegend").innerHTML = `<ul class="co-rest-key">${Object.entries(CORPO_REST).map(([id, r]) => `<li><i class="rs-${id}"></i><b>${r.name}</b><span>${r.hint}</span></li>`).join("")}</ul>`;
  document.getElementById("coTime").innerHTML = "";
  document.getElementById("coInfo").innerHTML = `
    <section class="card co-rank">${[...rest].sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999)).map((r) => `
      <button type="button" class="is-rest" data-click="showMuscleHeat" data-group="${r.group}">
        <i class="co-dot rs-${r.state}"></i><span class="co-rank-name">${corpoShort(r.group)}</span><span class="co-rank-value">${corpoDaysText(r.days)}</span>
      </button>`).join("")}
      <p class="co-note">Conta de guardanapo pelos teus treinos: vale o dia em que o músculo trabalhou de verdade, não só de tabela. Dor ou cansaço mandam mais que o Toba.</p>
    </section>
    <a class="btn btn-primary co-train" href="TobaFit/TobaFit-Treinos.html">🏋️ Ir pro treino</a>`;
}

function corpoStop() {
  clearTimeout(corpoView.timer);
  corpoView.timer = 0;
  const btn = document.getElementById("coPlay");
  if (btn) btn.textContent = "▶ Ver a evolução";
}

// ▶ Passa os meses um por um (até os 24 últimos) e para no de hoje
function corpoPlay() {
  if (corpoView.timer) {
    corpoStop();
    return paintCorpo();
  }
  const keys = hallData.months.slice(-24).map((m) => m.key);
  const step = () => {
    if (hallPage !== "muscles" || !keys.length) {
      corpoStop();
      return paintCorpo();
    }
    corpoView.period = keys.shift();
    corpoView.timer = setTimeout(step, 750);
    paintCorpo({ scroll: true });
  };
  step();
  document.getElementById("coPlay").textContent = "⏸ Parar";
}

/* Ficha do músculo (tocou no corpo ou no ranking) */
function openMuscleCard(group) {
  const { loads, today } = hallData;
  corpoStop();
  const name = getHallGroupName(group);
  const sources = corpoSources(loads, group);
  document.getElementById("muscleSheetTitle").textContent = `💪 ${name}`;
  const body = document.getElementById("muscleSheetBody");
  if (!sources.length) {
    body.innerHTML = tobaEmpty("😴", MUSCLE_LAZY_LINES[group] || name, "Nenhum treino pegou esse músculo ainda.", { compact: true });
    openTobaModal("muscleSheet");
    return;
  }
  const rest = corpoRest(loads, today).find((r) => r.group === group);
  const sum = (from, to) => loads.filter((l) => l.date > from && l.date <= to).reduce((t, l) => t + l.items.reduce((s, it) => s + (it.group === group ? it.effort : 0), 0), 0);
  const now30 = sum(tobaAddDays(today, -30), today);
  const old30 = sum(tobaAddDays(today, -60), tobaAddDays(today, -30));
  const diff = old30 ? Math.round((now30 / old30 - 1) * 100) : null;
  const trend = diff === null ? (now30 ? "Voltou a trabalhar esse mês" : "Parado nos últimos 60 dias")
    : Math.abs(diff) < 5 ? "Mesmo ritmo dos 30 dias de antes" : diff > 0 ? `${formatWorkoutNumber(diff, 0)}% a mais que nos 30 dias de antes` : `${formatWorkoutNumber(-diff, 0)}% a menos que nos 30 dias de antes`;
  const weeks = corpoWeeks(loads, group, today);
  const top = Math.max(1, ...weeks.map((w) => w.pts));
  body.innerHTML = `
    <div class="co-m-head">
      <span class="co-m-when rs-${rest.state}"><small>Último treino forte</small><b>${corpoDaysText(rest.days)}</b></span>
      <span class="co-m-state"><b>${CORPO_REST[rest.state].icon} ${CORPO_REST[rest.state].name}</b><span>${trend}</span></span>
    </div>
    <div class="co-m-title">Últimas 12 semanas</div>
    <div class="co-m-weeks" role="img" aria-label="Esforço por semana, a última é esta">${weeks.map((w, i) => `<i class="${i === 11 ? "is-now" : ""}" style="--h:${Math.round((w.pts / top) * 100)}%"></i>`).join("")}</div>
    <div class="co-m-axis"><span>${isoToBrDate(weeks[0].monday).slice(0, 5)}</span><span>esta semana</span></div>
    <div class="co-m-title">Quem mais trabalhou ele</div>
    <ul class="co-m-list">${sources.slice(0, 5).map((s) => `<li><span class="co-m-src">${escapeHtml(s.source)}</span><b>${formatWorkoutNumber(s.share * 100, 0)}%</b><span class="muscle-rank-bar"><span style="width:${Math.max(3, s.share * 100)}%"></span></span><small>último ${corpoDaysText(playerDaysBetween(s.last, today))}</small></li>`).join("")}</ul>`;
  openTobaModal("muscleSheet");
}

/* 🗓️ O ano em quadradinhos (dentro do card do streak) */
function renderProfileYear() {
  const box = document.getElementById("pfYear");
  if (!box || !hallData) return;
  const year = corpoYear(hallData.loads, hallData.today);
  corpoYearData = year;
  if (!year.trained.length) {
    box.innerHTML = "";
    return;
  }
  const step = 15;
  let cells = "";
  const labels = [];
  let lastMonth = "";
  for (let i = 0; ; i++) {
    const date = tobaAddDays(year.start, i);
    if (date > year.today) break;
    const col = Math.floor(i / 7);
    const month = date.slice(5, 7);
    if (i % 7 === 0 && month !== lastMonth) {
      const last = labels[labels.length - 1];
      if (last && col - last.col < 2) labels.pop(); // mês que só tem uma semana aqui: o nome batia no vizinho
      if (col < 51) labels.push({ col, name: CORPO_MONTHS[Number(month) - 1] });
      lastMonth = month;
    }
    cells += `<rect x="${col * step}" y="${15 + (i % 7) * step}" width="12" height="12" rx="3" class="yr-${year.byDay[date]?.level || 0}" data-day="${date}"/>`;
  }
  box.innerHTML = `
    <div class="co-year-title"><b>${year.trained.length} ${year.trained.length === 1 ? "dia" : "dias"} de treino em um ano</b></div>
    <div class="co-year-scroll" tabindex="0" role="group" aria-label="Ano de treino, rola pro lado"><svg viewBox="0 0 ${53 * step} 121" width="${53 * step}" height="121" role="img" aria-label="${year.trained.length} dias de treino no último ano" id="coYearMap">${labels.map((l) => `<text x="${l.col * step}" y="9">${l.name}</text>`).join("")}${cells}</svg></div>
    <div class="co-year-key" aria-hidden="true"><span>de boa</span><i class="yr-1"></i><i class="yr-2"></i><i class="yr-3"></i><i class="yr-4"></i><span>monstro</span></div>
    <div class="co-year-day">
      <button type="button" class="round-btn" data-click="corpoDayStep" data-step="-1" aria-label="Treino anterior">‹</button>
      <span id="coDay" aria-live="polite"></span>
      <button type="button" class="round-btn" data-click="corpoDayStep" data-step="1" aria-label="Próximo treino">›</button>
    </div>
    <p class="co-note">Mês mais forte: <b>${corpoMonthName(year.topMonth[0])}</b>, com ${year.topMonth[1]} ${year.topMonth[1] === 1 ? "dia" : "dias"}. Teu dia é <b>${CORPO_WEEKDAYS[year.topWeekday]}</b>.</p>`;
  const scroll = box.querySelector(".co-year-scroll");
  scroll.scrollLeft = scroll.scrollWidth;
  corpoPickDay(year.byDay[corpoView.day] || corpoView.day > year.start ? corpoView.day || year.trained[year.trained.length - 1].date : year.trained[year.trained.length - 1].date);
}

function corpoPickDay(date, { follow = false } = {}) {
  const year = corpoYearData;
  if (!year || !date) return;
  corpoView.day = date;
  const map = document.getElementById("coYearMap");
  map.querySelector(".is-picked")?.classList.remove("is-picked");
  const cell = map.querySelector(`[data-day="${date}"]`);
  cell?.classList.add("is-picked");
  if (follow && cell) {
    const wrap = map.parentElement;
    const x = Number(cell.getAttribute("x"));
    if (x < wrap.scrollLeft + 20 || x > wrap.scrollLeft + wrap.clientWidth - 30) wrap.scrollTo({ left: x - wrap.clientWidth / 2, behavior: hallReducedMotion() ? "auto" : "smooth" });
  }
  const day = year.byDay[date];
  const head = `${CORPO_WEEKDAYS[new Date(`${date}T12:00:00`).getDay()].slice(0, 3)}, ${isoToBrDate(date)}`;
  const minutes = (day?.workouts || []).reduce((sum, w) => sum + (Number(w.durationMinutes) || 0), 0);
  document.getElementById("coDay").innerHTML = day
    ? `<b>${day.workouts.map((w) => escapeHtml(w.title || MUSCLE_CARDIO_NAMES[w.type] || "Treino")).join(" + ")}</b><small>${head}${minutes ? ` · ${formatWorkoutNumber(minutes, 0)} min` : ""}</small>`
    : `<b>Descanso 😴</b><small>${head}</small>`;
}

tobaActions({
  corpoMode: (el) => {
    corpoStop();
    corpoView.mode = el.dataset.mode;
    paintCorpo();
  },
  corpoPeriod: (el) => {
    corpoStop();
    corpoView.period = el.dataset.period;
    paintCorpo({ scroll: true });
  },
  corpoPlay,
  showMuscleHeat: (el) => openMuscleCard(el.dataset.group),
  corpoDayStep: (el) => {
    const list = corpoYearData.trained.map((d) => d.date);
    const next = Number(el.dataset.step) > 0 ? list.find((d) => d > corpoView.day) : [...list].reverse().find((d) => d < corpoView.day);
    if (next) corpoPickDay(next, { follow: true });
    else tobaToast(Number(el.dataset.step) > 0 ? "Esse foi o último. O próximo é contigo 💪" : "Não tem treino antes desse no último ano");
  },
});

// Quadradinho é pequeno pro dedo: vale o mais perto de onde tocou
document.addEventListener("click", (event) => {
  const map = event.target instanceof Element ? event.target.closest("#coYearMap") : null;
  if (!map || !corpoYearData) return;
  const box = map.getBoundingClientRect();
  const col = Math.max(0, Math.min(52, Math.floor((event.clientX - box.left) / 15)));
  const row = Math.max(0, Math.min(6, Math.floor((event.clientY - box.top - 15) / 15)));
  const date = tobaAddDays(corpoYearData.start, col * 7 + row);
  if (date <= corpoYearData.today) corpoPickDay(date);
});
