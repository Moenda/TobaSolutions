/* =====================================================================
 * Toba Racing · ⛽ Combustível (desde v1.51)
 * Abastecimentos (odômetro, litros, preço, total, tanque cheio) e o
 * histórico de km/l. Contas em racing-metrics.js; banco em racing-core.js.
 * ===================================================================== */
const RACING_CHART_MAX = 12; // últimos trechos no gráfico
const RACING_PRICE_MAX = 20; // v2.40: últimos abastecimentos no gráfico do preço do litro
const FUEL_MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const FUEL_WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// v2.40: estado de tela (só na memória)
const fuelUi = {
  xMonth: "", // mês do 🩻 Raio-X ("" = agora)
  chart: "kml", // kml | spent | price
  sheetMonth: "", // mês aberto na folha 📅 Gasto no mês
};

function fuelMonthLabel(key, long = true) {
  const [y, m] = key.split("-").map(Number);
  const name = FUEL_MONTHS_SHORT[m - 1] || "?";
  return long ? `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}` : `${name}/${String(y).slice(-2)}`;
}

function renderFuelScreen() {
  const s = calcRacingSummary(racingDb);
  renderFuelHero(s);
  renderFuelStats(s);
  renderFuelXray(s);
  renderFuelChart(s);
  renderFuelEthanol(s);
  renderFuelList(s);
  if (document.getElementById("fuelMonthSheet")?.classList.contains("active")) renderFuelMonthSheet();
}

function renderFuelHero(s) {
  const box = document.getElementById("fuelHero");
  if (!s.count) {
    box.innerHTML = `<div class="rc-hero is-empty">
      ${tobaEmpty("🏁", "Nenhum abastecimento ainda", "Na próxima vez que encher o tanque, toca em + Abastecer e anota o odômetro. É a largada!", { compact: true })}
      <button type="button" class="chip-btn rc-help-btn" data-open="fuelHelpSheet">🧮 Como funciona o km/l?</button>
    </div>`;
    return;
  }
  if (!s.lastSegment) {
    const text = s.waitingFull
      ? "Largada anotada! No próximo tanque cheio sai o seu primeiro km/l."
      : "Pra medir o km/l, o Toba precisa de um abastecimento com tanque cheio. Marca \"Encheu o tanque\" no próximo.";
    box.innerHTML = `<div class="rc-hero is-waiting">
      <div class="rc-hero-flag">🚦</div>
      <div class="rc-hero-text"><b>Aquecendo os pneus...</b><span>${text}</span></div>
      <button type="button" class="chip-btn rc-help-btn" data-open="fuelHelpSheet">🧮 Como funciona?</button>
    </div>`;
    return;
  }
  const badge = racingTrendBadge(s.trend);
  const seg = s.lastSegment;
  // Conta-giros: o último tanque contra o teu recorde
  const best = Math.max(Number(s.bestKml) || 0, seg.kml);
  const color = !badge ? "var(--racing)" : badge.cls === "is-eco" ? "var(--c-verde)" : badge.cls === "is-heavy" ? "var(--red)" : "var(--c-ouro)";
  box.innerHTML = `<div class="rc-hero ${badge ? badge.cls : ""}">
    <div class="toba-hero-main">
      ${tobaRing({ parts: [{ value: seg.kml, color }], total: best, top: "Último", value: formatRacingKml(seg.kml), bottom: "km/l", label: `Último tanque: ${formatRacingKml(seg.kml)} km por litro. Recorde ${formatRacingKml(best)}` })}
      <div class="toba-hero-side">
        <div class="toba-hero-top">
          <span class="toba-hero-label">Rodou no tanque</span>
          <button type="button" class="rc-hero-help" data-open="fuelHelpSheet" aria-label="Como o km/l é calculado">?</button>
        </div>
        <div class="toba-hero-big">${formatRacingKm(seg.km)} <small>km</small></div>
        <div class="toba-hero-line">com ${formatRacingLiters(seg.liters)} L</div>
        <div class="toba-hero-line">${isoToBrDate(seg.startDate).slice(0, 5)} → ${isoToBrDate(seg.date).slice(0, 5)}</div>
      </div>
    </div>
    ${badge
      ? `<div class="rc-badge"><span class="rc-badge-icon">${badge.icon}</span><span><b>${badge.label}</b> ${badge.text}</span></div>`
      : '<div class="rc-badge"><span class="rc-badge-icon">🏎️</span><span><b>Primeira volta!</b> Com mais um tanque cheio o Toba já compara com a sua média.</span></div>'}
  </div>`;
}

function renderFuelStats(s) {
  const box = document.getElementById("fuelStats");
  if (!s.count) {
    box.innerHTML = "";
    return;
  }
  const tile = (color, label, value, sub, action = "") => (action
    ? `<button type="button" class="toba-stat is-tint rc-stat-btn" style="--rc:var(--c-${color})" data-click="${action}">
        <span class="toba-stat-label">${label}</span>
        <span class="toba-stat-value">${value}</span>
        <span class="toba-stat-sub">${sub} <b class="rc-drive-more">›</b></span>
      </button>`
    : `<div class="toba-stat is-tint" style="--rc:var(--c-${color})">
        <span class="toba-stat-label">${label}</span>
        <span class="toba-stat-value">${value}</span>
        <span class="toba-stat-sub">${sub}</span>
      </div>`);
  const every = calcRacingInterval(racingDb);
  box.innerHTML =
    tile("azul", "📊 Média geral", s.avgKml ? `${formatRacingKml(s.avgKml)} <small>km/l</small>` : "--", s.segments.length ? `${s.segments.length} ${s.segments.length === 1 ? "tanque medido" : "tanques medidos"}` : "falta 1 tanque cheio")
    + tile("ouro", "💸 Custo por km", s.costPerKm ? formatCurrency(s.costPerKm) : "--", s.totalKm ? `em ${formatRacingKm(s.totalKm)} km medidos` : "aparece com o km/l")
    + tile("coral", "📅 Gasto no mês", `${formatCurrency(s.monthSpent)}`, s.monthCount ? `${s.monthCount} ${s.monthCount === 1 ? "parada" : "paradas"} · ver datas` : "nenhuma parada no mês", "openFuelMonth")
    + tile("laranja", "⏱️ Ritmo", every ? `1 a cada ${formatRacingDays(every.avgDays)}` : "--", every ? (every.late ? `a próxima já devia ter sido ${isoToBrDate(every.next).slice(0, 5)}` : `próxima lá por ${isoToBrDate(every.next).slice(0, 5)}`) : "precisa de 2 paradas", "openFuelMonth")
    + (s.rangeKm
      ? tile("agua", "🛣️ Autonomia", `~${formatRacingKm(s.rangeKm)} <small>km</small>`, `tanque de ${s.tank} L cheio`)
      : tile("agua", "📍 Odômetro", s.lastOdometer ? `${formatRacingKm(s.lastOdometer)} <small>km</small>` : "--", "último anotado"))
    + tile("verde", "🏆 Melhor tanque", s.bestKml ? `${formatRacingKml(s.bestKml)} <small>km/l</small>` : "--", "o recorde do pé leve");
}

/* ---------------------------------------------------------------------
 * 🩻 Raio-X do combustível (v2.40): mês x mês anterior + frase do Cloba
 * ------------------------------------------------------------------- */
function fuelDeltaChip(cur, prev, better) {
  if (!cur && !prev) return '<span class="rcx-delta">=</span>';
  if (!prev || !cur) return '<span class="rcx-delta">·</span>';
  const d = cur / prev - 1;
  if (Math.abs(d) < 0.02) return '<span class="rcx-delta">=</span>';
  const up = d > 0;
  const good = better === "" ? "" : (up === (better === "up") ? " is-good" : " is-bad");
  return `<span class="rcx-delta${good}">${up ? "▲" : "▼"} ${Math.min(999, Math.round(Math.abs(d) * 100))}%</span>`;
}

function fuelXrayLine(c, p, isNow) {
  if (!c.count) return isNow ? "Nenhuma parada esse mês ainda. O tanque tá aguentando firme ou tu tá de bike? 🚲" : "Mês sem abastecer. O carro hibernou igual urso. 🐻";
  if (c.kml && p.kml && c.kml >= p.kml * 1.03) return `km/l subiu de ${formatRacingKml(p.kml)} pra ${formatRacingKml(c.kml)}. O pé direito virou pluma! 🍃`;
  if (c.kml && p.kml && c.kml <= p.kml * 0.97) return `km/l caiu de ${formatRacingKml(p.kml)} pra ${formatRacingKml(c.kml)}. Achou que era Interlagos? 🏎️`;
  if (c.avgPrice && p.avgPrice && c.avgPrice >= p.avgPrice * 1.03) return `O litro subiu de ${formatRacingPrice(p.avgPrice)} pra ${formatRacingPrice(c.avgPrice)}. O frentista agradece, o bolso chora. 😭`;
  if (c.avgPrice && p.avgPrice && c.avgPrice <= p.avgPrice * 0.97) return `O litro caiu pra ${formatRacingPrice(c.avgPrice)}. Caçador de posto barato detectado! 🎯`;
  if (p.spent && c.spent <= p.spent * 0.8) return `Gastou ${formatCurrency(p.spent - c.spent)} a menos que no mês passado. Sobrou pro café coado. ☕`;
  if (p.spent && c.spent >= p.spent * 1.2) return `Gastou ${formatCurrency(c.spent - p.spent)} a mais que no mês passado. Rodou muito ou o posto te passou a perna? 🤔`;
  return `${c.count} ${c.count === 1 ? "parada" : "paradas"} e ${formatCurrency(c.spent)} no mês. Constância de piloto. 🏁`;
}

function renderFuelXray(s) {
  const box = document.getElementById("fuelXray");
  if (!s.count) {
    box.innerHTML = "";
    return;
  }
  const now = toIsoDate().slice(0, 7);
  // mês de agora sem parada ainda (dia 1, por exemplo)? abre no mês passado
  if (!fuelUi.xMonth) fuelUi.xMonth = racingSortedFuelings(racingDb).some((f) => f.date.startsWith(now)) ? now : racingAddMonths(now, -1);
  const month = fuelUi.xMonth;
  const isNow = month === now;
  const prevKey = racingAddMonths(month, -1);
  const today = toIsoDate();
  const prevLast = new Date(Number(prevKey.slice(0, 4)), Number(prevKey.slice(5, 7)), 0).getDate();
  const prevUpTo = isNow ? `${prevKey}-${String(Math.min(Number(today.slice(8, 10)), prevLast)).padStart(2, "0")}` : "";
  const c = calcRacingMonth(racingDb, month, isNow ? today : "");
  const p = calcRacingMonth(racingDb, prevKey, prevUpTo);
  const first = racingSortedFuelings(racingDb).map((f) => f.date).sort()[0].slice(0, 7);
  const row = (icon, label, val, prevVal, chip) => `
    <div class="rcx-row">
      <span class="rcx-row-label"><i>${icon}</i>${label}</span>
      <span class="rcx-row-value">${val}</span>
      <span class="rcx-row-cmp">${chip}<small>${prevVal}</small></span>
    </div>`;
  const money = (v) => (v ? formatCurrency(v) : "--");
  box.innerHTML = `
    <section class="rcx-card" aria-label="Raio-X do combustível">
      <div class="rcx-top">
        <span class="rcx-title">🩻 Raio-X do combustível</span>
        <button type="button" class="rcx-help" data-open="fuelXrayHelp" aria-label="Como funciona">❔</button>
      </div>
      <div class="rcx-nav">
        <button type="button" class="rcx-nav-btn" data-click="fuelXrayMonth" data-d="-1" ${month > first ? "" : "disabled"} aria-label="Mês anterior">‹</button>
        <span class="rcx-nav-month">${fuelMonthLabel(month)}</span>
        <button type="button" class="rcx-nav-btn" data-click="fuelXrayMonth" data-d="1" ${isNow ? "disabled" : ""} aria-label="Próximo mês">›</button>
      </div>
      <div class="rcx-hero"><span class="rcx-hero-value">${formatCurrency(c.spent)}</span></div>
      <div class="rcx-hero-sub">${c.count} ${c.count === 1 ? "parada" : "paradas"} · ${formatRacingLiters(c.liters)} L</div>
      <div class="rcx-vs">vs ${FUEL_MONTHS_SHORT[Number(prevKey.slice(5, 7)) - 1]}${isNow ? ` até o dia ${Number(today.slice(8, 10))}` : ""}</div>
      <div class="rcx-rows">
        ${row("💸", "Gasto", money(c.spent), money(p.spent), fuelDeltaChip(c.spent, p.spent, "down"))}
        ${row("⛽", "Litros", `${formatRacingLiters(c.liters)} <small>L</small>`, `${formatRacingLiters(p.liters)} L`, fuelDeltaChip(c.liters, p.liters, ""))}
        ${row("🛑", "Paradas", String(c.count), String(p.count), fuelDeltaChip(c.count, p.count, ""))}
        ${row("💲", "Preço médio", c.avgPrice ? formatRacingPrice(c.avgPrice) : "--", p.avgPrice ? formatRacingPrice(p.avgPrice) : "--", fuelDeltaChip(c.avgPrice, p.avgPrice, "down"))}
        ${row("🏁", "km/l", c.kml ? formatRacingKml(c.kml) : "--", p.kml ? formatRacingKml(p.kml) : "--", fuelDeltaChip(c.kml, p.kml, "up"))}
        ${row("💸", "Por km", c.costPerKm ? formatCurrency(c.costPerKm) : "--", p.costPerKm ? formatCurrency(p.costPerKm) : "--", fuelDeltaChip(c.costPerKm, p.costPerKm, "down"))}
        ${row("🛣️", "Rodou", c.km ? `${formatRacingKm(c.km)} <small>km</small>` : "--", p.km ? `${formatRacingKm(p.km)} km` : "--", fuelDeltaChip(c.km, p.km, ""))}
      </div>
      <div class="rcx-cloba"><span class="rcx-cloba-face">🤡</span><span>${escapeHtml(fuelXrayLine(c, p, isNow))}</span></div>
    </section>`;
}

function fuelXrayMonth(el) {
  const now = toIsoDate().slice(0, 7);
  const next = racingAddMonths(fuelUi.xMonth || now, Number(el.dataset.d) || 0);
  fuelUi.xMonth = next >= now ? now : next;
  renderFuelXray(calcRacingSummary(racingDb));
}

// v2.40: 📈 Gráficos com abas (km/l por tanque, gasto por mês, preço do litro)
const FUEL_CHARTS = [
  { id: "kml", label: "🏁 km/l" },
  { id: "spent", label: "💸 Gasto/mês" },
  { id: "price", label: "💲 Preço/L" },
];

function renderFuelChart(s) {
  const box = document.getElementById("fuelChartBox");
  if (!s.count) {
    box.innerHTML = "";
    return;
  }
  const tabs = `<div class="rc-chips rc-chart-tabs">${FUEL_CHARTS.map((c) =>
    `<button type="button" class="chip-btn rc-pick${fuelUi.chart === c.id ? " is-on" : ""}" data-click="pickFuelChart" data-chart="${c.id}">${c.label}</button>`).join("")}</div>`;
  const body = fuelUi.chart === "spent" ? fuelSpentChart() : fuelUi.chart === "price" ? fuelPriceChart() : fuelKmlChart(s);
  box.innerHTML = `<div class="section-title">📈 Gráficos</div>${tabs}${body}`;
}

function pickFuelChart(el) {
  fuelUi.chart = el.dataset.chart;
  renderFuelChart(calcRacingSummary(racingDb));
}

function fuelChartEmpty(text) {
  return `<div class="card rc-chart-card">${tobaEmpty("📈", "Ainda sem gráfico", text, { compact: true })}</div>`;
}

// Gasto de cada mês (últimos 12), o mês de agora mais forte, com a linha da média dos meses com parada
function fuelSpentChart() {
  const months = calcRacingMonths(racingDb, 12);
  const firstIdx = months.findIndex((m) => m.count);
  const list = firstIdx < 0 ? [] : months.slice(Math.max(0, Math.min(firstIdx, months.length - 6)));
  if (!list.some((m) => m.spent)) return fuelChartEmpty("Anota abastecimentos com o total pago e o gasto de cada mês aparece aqui.");
  const w = 320;
  const h = 140;
  const padX = 8;
  const top = 18;
  const bottom = 20;
  const max = Math.max(...list.map((m) => m.spent)) * 1.15 || 1;
  const y = (v) => top + (1 - v / max) * (h - top - bottom);
  const slot = (w - padX * 2) / list.length;
  const bar = Math.min(22, slot * 0.62);
  const now = toIsoDate().slice(0, 7);
  const withSpent = list.filter((m) => m.spent > 0 && m.month !== now);
  const avg = withSpent.length ? withSpent.reduce((a, m) => a + m.spent, 0) / withSpent.length : 0;
  const bars = list.map((m, i) => {
    const x = padX + slot * i + (slot - bar) / 2;
    const yy = y(m.spent);
    const k = m.spent >= 1000 ? `${(m.spent / 1000).toFixed(1).replace(".", ",")}k` : String(Math.round(m.spent));
    return `
      <rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${bar.toFixed(1)}" height="${Math.max(0, h - bottom - yy).toFixed(1)}" rx="4" class="rc-bar-month${m.month === now ? " is-now" : ""}"/>
      ${m.spent ? `<text x="${(x + bar / 2).toFixed(1)}" y="${(yy - 4).toFixed(1)}" class="rc-bar-label" text-anchor="middle">${k}</text>` : ""}
      <text x="${(x + bar / 2).toFixed(1)}" y="${h - 6}" class="rc-bar-date" text-anchor="middle">${FUEL_MONTHS_SHORT[Number(m.month.slice(5, 7)) - 1]}</text>`;
  }).join("");
  const avgY = avg ? y(avg) : null;
  return `
    <div class="card rc-chart-card">
      <svg class="rc-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gasto com combustível por mês">
        ${bars}
        ${avgY !== null ? `<line x1="${padX}" x2="${w - padX}" y1="${avgY.toFixed(1)}" y2="${avgY.toFixed(1)}" class="rc-avg-line"/>` : ""}
      </svg>
      <div class="rc-chart-legend"><span><i class="rc-dot is-good" style="background:var(--racing)"></i>mês de agora</span>${avg ? `<span><i class="rc-dash"></i>média ${formatCurrency(avg)}</span>` : ""}</div>
    </div>`;
}

// Preço do litro em cada abastecimento (últimos 20), bolinha na cor do combustível
function fuelPriceChart() {
  const list = [...racingDb.fuelings]
    .filter((f) => f && racingIsIso(f.date) && racingNum(f.price) > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || racingNum(a.odometer) - racingNum(b.odometer))
    .slice(-RACING_PRICE_MAX);
  if (list.length < 2) return fuelChartEmpty("Com 2 abastecimentos com preço por litro, a linha do preço aparece aqui.");
  const w = 320;
  const h = 140;
  const padX = 14;
  const top = 20;
  const bottom = 20;
  const prices = list.map((f) => racingNum(f.price));
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const span = hi - lo || hi * 0.1 || 1;
  const min = lo - span * 0.25;
  const max = hi + span * 0.35;
  const x = (i) => padX + (i * (w - padX * 2)) / (list.length - 1);
  const y = (v) => top + (1 - (v - min) / (max - min)) * (h - top - bottom);
  const pts = list.map((f, i) => `${x(i).toFixed(1)},${y(racingNum(f.price)).toFixed(1)}`).join(" ");
  const hiIdx = prices.indexOf(hi);
  const loIdx = prices.indexOf(lo);
  const lab = (i, cls) => `<text x="${Math.min(w - 22, Math.max(22, x(i))).toFixed(1)}" y="${(y(prices[i]) + (cls === "hi" ? -7 : 14)).toFixed(1)}" class="rc-bar-label" text-anchor="middle">${prices[i].toFixed(2).replace(".", ",")}</text>`;
  const step = Math.max(1, Math.ceil(list.length / 6));
  const dates = list.map((f, i) => ((i % step === 0 && list.length - 1 - i >= step / 2) || i === list.length - 1
    ? `<text x="${x(i).toFixed(1)}" y="${h - 6}" class="rc-bar-date" text-anchor="middle">${isoToBrDate(f.date).slice(0, 5)}</text>` : "")).join("");
  const used = [...new Set(list.map((f) => f.fuel || RACING_FUELS[0].key))];
  return `
    <div class="card rc-chart-card">
      <svg class="rc-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Preço do litro nos últimos abastecimentos">
        <polyline points="${pts}" class="rc-line"/>
        ${list.map((f, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(racingNum(f.price)).toFixed(1)}" r="3.4" class="rc-line-dot is-${escapeHtml(f.fuel || "gasolina")}"/>`).join("")}
        ${lab(hiIdx, "hi")}${loIdx !== hiIdx ? lab(loIdx, "lo") : ""}
        ${dates}
      </svg>
      <div class="rc-chart-legend">${used.map((k) => `<span><i class="rc-dot" style="background:${k === "etanol" ? "var(--green)" : k === "diesel" ? "var(--gold-2)" : "var(--racing)"}"></i>${racingFuel(k).name}</span>`).join("")}<span>maior ${formatRacingPrice(hi)} · menor ${formatRacingPrice(lo)}</span></div>
    </div>`;
}

// Barras de km/l por tanque (últimos 12) com a linha da média
function fuelKmlChart(s) {
  const segs = s.segments.slice(-RACING_CHART_MAX);
  if (segs.length < 2) return fuelChartEmpty("Com 2 tanques medidos (cheio a cheio) as barrinhas do km/l aparecem aqui.");
  const w = 320;
  const h = 130;
  const padX = 10;
  const top = 18;
  const bottom = 20;
  const max = Math.max(...segs.map((x) => x.kml), s.avgKml || 0) * 1.12;
  const min = Math.max(0, Math.min(...segs.map((x) => x.kml)) * 0.75);
  const y = (v) => top + (1 - (v - min) / (max - min || 1)) * (h - top - bottom);
  const slot = (w - padX * 2) / segs.length;
  const bar = Math.min(26, slot * 0.62);
  const bars = segs.map((seg, i) => {
    const x = padX + slot * i + (slot - bar) / 2;
    const yy = y(seg.kml);
    const good = !s.avgKml || seg.kml >= s.avgKml;
    return `
      <rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${bar.toFixed(1)}" height="${(h - bottom - yy).toFixed(1)}" rx="4" class="${good ? "rc-bar-good" : "rc-bar-bad"}"/>
      <text x="${(x + bar / 2).toFixed(1)}" y="${(yy - 4).toFixed(1)}" class="rc-bar-label" text-anchor="middle">${formatRacingKml(seg.kml)}</text>
      <text x="${(x + bar / 2).toFixed(1)}" y="${h - 6}" class="rc-bar-date" text-anchor="middle">${isoToBrDate(seg.date).slice(0, 5)}</text>`;
  }).join("");
  const avgY = s.avgKml ? y(s.avgKml) : null;
  return `
    <div class="card rc-chart-card">
      <svg class="rc-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="km/l dos últimos tanques">
        ${bars}
        ${avgY !== null ? `<line x1="${padX}" x2="${w - padX}" y1="${avgY.toFixed(1)}" y2="${avgY.toFixed(1)}" class="rc-avg-line"/>` : ""}
      </svg>
      <div class="rc-chart-legend"><span><i class="rc-dot is-good"></i>na média ou melhor</span><span><i class="rc-dot is-bad"></i>abaixo da média</span><span><i class="rc-dash"></i>média</span></div>
    </div>`;
}

// Etanol x gasolina: até quanto o etanol compensa (com o rendimento do seu carro, se já deu pra medir)
function renderFuelEthanol(s) {
  const box = document.getElementById("fuelEthanol");
  const e = s.ethanol;
  if (!e) {
    box.innerHTML = "";
    return;
  }
  const verdict = e.worth === null
    ? ""
    : e.worth
      ? `<span class="text-green">Último etanol (${formatRacingPrice(e.ethanolPrice)}) compensou! 🌽</span>`
      : `<span class="text-gold">Último etanol (${formatRacingPrice(e.ethanolPrice)}) saiu mais caro que a gasolina.</span>`;
  box.innerHTML = `
    <div class="card rc-ethanol">
      <div class="rc-ethanol-title">🌽 Etanol ou ⛽ gasolina?</div>
      <div class="rc-ethanol-main">Com a gasolina a <b>${formatRacingPrice(e.gasPrice)}</b>, o etanol compensa até <b class="text-green">${formatRacingPrice(e.breakEven)}</b>.</div>
      <div class="rc-ethanol-sub text-muted">${e.own ? `No seu carro o etanol rende ${Math.round(e.ratio * 100)}% da gasolina (medido nos seus tanques).` : "Regra da bomba: etanol rende ~70% da gasolina. Com um tanque cheio de cada, o Toba usa o número do SEU carro."}</div>
      ${verdict ? `<div class="rc-ethanol-sub">${verdict}</div>` : ""}
    </div>`;
}

// Cor do combustível na lista
const FUEL_COLORS = { gasolina: "var(--c-laranja)", etanol: "var(--c-verde)", diesel: "var(--c-azul)" };

function renderFuelList(s) {
  const list = document.getElementById("fuelList");
  document.getElementById("fuelCount").textContent = s.count ? `${s.count}` : "";
  if (!s.count) {
    list.innerHTML = "";
    return;
  }
  const byEnd = new Map(s.segments.map((seg) => [seg.toId, seg]));
  const sorted = racingSortedFuelings(racingDb).reverse();
  list.innerHTML = sorted.map((f) => {
    const fuel = racingFuel(f.fuel);
    const seg = byEnd.get(String(f.id));
    const chips = [];
    if (seg) {
      const good = !s.avgKml || seg.kml >= s.avgKml;
      chips.push(`<span class="rc-chip ${good ? "is-good" : "is-bad"}">🏁 ${formatRacingKml(seg.kml)} km/l · ${formatRacingKm(seg.km)} km</span>`);
    }
    if (!f.full) chips.push('<span class="rc-chip">½ parcial</span>');
    if (f.missed) chips.push('<span class="rc-chip is-warn">🙈 pulou um</span>');
    return `
      <div class="toba-row rc-fuel" style="--rc:${FUEL_COLORS[fuel.key] || "var(--racing)"}" role="button" tabindex="0" data-click="editFueling" data-id="${escapeHtml(f.id)}">
        <span class="toba-row-icon is-date" title="${fuel.name}">${f.date.slice(8, 10)}<small>${FUEL_MONTHS_SHORT[Number(f.date.slice(5, 7)) - 1].toLowerCase()}${f.date.slice(0, 4) === toIsoDate().slice(0, 4) ? "" : ` ${f.date.slice(2, 4)}`}</small></span>
        <span class="toba-row-body">
          <span class="toba-row-name">${fuel.icon} ${formatRacingLiters(f.liters)} L <em>${formatRacingPrice(f.price)}/L</em></span>
          <span class="toba-row-sub">📍 ${formatRacingKm(f.odometer)} km</span>
          ${chips.length ? `<span class="rc-fuel-chips">${chips.join("")}</span>` : ""}
          ${f.note ? `<span class="toba-row-sub">📝 ${escapeHtml(f.note)}</span>` : ""}
        </span>
        <span class="toba-row-num"><b>${f.total ? formatCurrency(f.total) : "--"}</b></span>
      </div>`;
  }).join("");
}

/* ---------------------------------------------------------------------
 * 📅 Gasto no mês (v2.40, pedido do Rafa): tocar no gasto/ritmo abre as datas das
 * paradas do mês, quantos dias entre uma e outra e "1 abastecimento a cada X dias".
 * ------------------------------------------------------------------- */
function openFuelMonth() {
  const now = toIsoDate().slice(0, 7);
  // mês de agora sem parada ainda? abre no mês passado (o ‹ › anda)
  fuelUi.sheetMonth = racingSortedFuelings(racingDb).some((f) => f.date.startsWith(now)) ? now : racingAddMonths(now, -1);
  renderFuelMonthSheet();
  openTobaModal("fuelMonthSheet");
}

function fuelSheetMonthGo(el) {
  const now = toIsoDate().slice(0, 7);
  const next = racingAddMonths(fuelUi.sheetMonth || now, Number(el.dataset.d) || 0);
  fuelUi.sheetMonth = next > now ? now : next;
  renderFuelMonthSheet();
}

function fuelWeekday(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return FUEL_WEEK[new Date(y, m - 1, d).getDay()];
}

function renderFuelMonthSheet() {
  const now = toIsoDate().slice(0, 7);
  const month = fuelUi.sheetMonth || now;
  const all = racingSortedFuelings(racingDb);
  const first = all.length ? all.map((f) => f.date).sort()[0].slice(0, 7) : now;
  const m = calcRacingMonth(racingDb, month);
  const byDate = [...m.fuelings].sort((a, b) => a.date.localeCompare(b.date) || racingNum(a.odometer) - racingNum(b.odometer));
  const general = calcRacingInterval(racingDb);
  // ritmo do mês: intervalos entre as paradas do mês, contando a última do mês anterior
  const before = all.filter((f) => f.date < `${month}-01`).map((f) => f.date).sort().slice(-1);
  const monthEvery = byDate.length ? calcRacingInterval(null, new Date(), [...before.map((date) => ({ date })), ...byDate]) : null;
  const byEnd = new Map(calcRacingSegments(racingDb).map((seg) => [seg.toId, seg]));
  let prevDate = before[0] || "";
  const rows = byDate.map((f) => {
    const gap = prevDate && prevDate !== f.date ? racingDaysBetween(prevDate, f.date) : null;
    prevDate = f.date;
    const seg = byEnd.get(String(f.id));
    const fuel = racingFuel(f.fuel);
    return `
      ${gap !== null ? `<div class="rc-gap-chip">↕ ${formatRacingDays(gap)} depois</div>` : ""}
      <div class="toba-row rc-fuel" style="--rc:${FUEL_COLORS[fuel.key] || "var(--racing)"}" role="button" tabindex="0" data-click="editFuelingFromMonth" data-id="${escapeHtml(f.id)}">
        <span class="toba-row-icon is-date" title="${fuel.name}">${f.date.slice(8, 10)}<small>${fuelWeekday(f.date).slice(0, 3).toLowerCase()}</small></span>
        <span class="toba-row-body">
          <span class="toba-row-name">${fuel.icon} ${formatRacingLiters(f.liters)} L <em>${formatRacingPrice(f.price)}/L</em></span>
          ${seg || !f.full ? `<span class="toba-row-sub">${[f.full ? "" : "½ parcial", seg ? `🏁 ${formatRacingKml(seg.kml)} km/l` : ""].filter(Boolean).join(" · ")}</span>` : ""}
        </span>
        <span class="toba-row-num"><b>${f.total ? formatCurrency(f.total) : "--"}</b></span>
      </div>`;
  }).join("");
  const lines = [];
  if (monthEvery && byDate.length) lines.push(`<div class="rcx-line"><b>⏱️ Nesse mês</b><span>1 abastecimento a cada <b class="text-racing">${formatRacingDays(monthEvery.avgDays)}</b></span></div>`);
  if (general) {
    lines.push(`<div class="rcx-line"><b>📊 No geral</b><span>1 a cada ${formatRacingDays(general.avgDays)} (últimas ${general.gaps.length + 1} paradas)</span></div>`);
    lines.push(`<div class="rcx-line"><b>${general.late ? "⏰ Atrasado" : "🔮 Próxima"}</b><span>${general.late ? `pelo ritmo, devia ter abastecido em ${isoToBrDate(general.next).slice(0, 5)} (${formatRacingDays(general.late)} atrás)` : `lá por ${isoToBrDate(general.next).slice(0, 5)} (${fuelWeekday(general.next)})`}</span></div>`);
    if (general.gaps.length > 1) lines.push(`<div class="rcx-line"><b>↔️ Intervalo</b><span>o mais curto foi ${formatRacingDays(general.shortest)} e o mais longo ${formatRacingDays(general.longest)}</span></div>`);
  }
  document.getElementById("fuelMonthNav").innerHTML = `
    <div class="rcx-nav">
      <button type="button" class="rcx-nav-btn" data-click="fuelSheetMonthGo" data-d="-1" ${month > first ? "" : "disabled"} aria-label="Mês anterior">‹</button>
      <span class="rcx-nav-month">${fuelMonthLabel(month)}</span>
      <button type="button" class="rcx-nav-btn" data-click="fuelSheetMonthGo" data-d="1" ${month < now ? "" : "disabled"} aria-label="Próximo mês">›</button>
    </div>`;
  document.getElementById("fuelMonthBody").innerHTML = `
    <div class="toba-stats">
      <div class="toba-stat"><span class="toba-stat-label">💸 Gasto</span><span class="toba-stat-value text-red">${formatCurrency(m.spent)}</span><span class="toba-stat-sub">${formatRacingLiters(m.liters)} L</span></div>
      <div class="toba-stat"><span class="toba-stat-label">🛑 Paradas</span><span class="toba-stat-value">${m.count}</span><span class="toba-stat-sub">${m.avgPrice ? `${formatRacingPrice(m.avgPrice)}/L em média` : "no mês"}</span></div>
    </div>
    ${lines.length ? `<div class="rcx-lines">${lines.join("")}</div>` : ""}
    <div class="section-title">🗓️ Datas</div>
    ${byDate.length ? `<div class="toba-list">${rows}</div>` : tobaEmpty("⛽", "Nenhuma parada nesse mês", "Anda pros lados com ‹ › pra ver outro mês.", { compact: true })}`;
}

function editFuelingFromMonth(el) {
  const f = racingDb.fuelings.find((x) => String(x.id) === el.dataset.id);
  if (f) openFuelSheet(f); // abre por cima; ao salvar, a folha do mês se acerta (renderFuelScreen)
}

/* ---------------------------------------------------------------------
 * Folha do abastecimento
 * ------------------------------------------------------------------- */
function renderFuelTypeChips(selected) {
  document.getElementById("fuelType").value = selected;
  document.getElementById("fuelTypeChips").innerHTML = RACING_FUELS.map((f) => `
    <button type="button" class="chip-btn rc-fuel-chip${f.key === selected ? " is-on" : ""}" data-click="pickFuelType" data-fuel="${f.key}" aria-pressed="${f.key === selected}">${f.icon} ${f.name}</button>`).join("");
}

// Odômetro do abastecimento anterior/seguinte (pra avisar e validar)
function fuelNeighbors(odometer, ignoreId) {
  const others = racingSortedFuelings(racingDb).filter((f) => String(f.id) !== String(ignoreId));
  const prev = [...others].reverse().find((f) => racingNum(f.odometer) < odometer) || null;
  const next = others.find((f) => racingNum(f.odometer) > odometer) || null;
  const same = others.find((f) => racingNum(f.odometer) === odometer) || null;
  return { prev, next, same, last: others[others.length - 1] || null };
}

function updateOdoHint() {
  const id = document.getElementById("fuelId").value;
  const odo = parseInt(document.getElementById("fuelOdometer").value, 10) || 0;
  const { last, prev } = fuelNeighbors(odo || Infinity, id);
  const hint = document.getElementById("fuelOdoHint");
  const ref = odo ? prev : last;
  if (!ref) {
    hint.textContent = "";
    return;
  }
  const diff = odo ? odo - racingNum(ref.odometer) : null;
  hint.innerHTML = diff
    ? `Desde ${isoToBrDate(ref.date).slice(0, 5)}: <b>${formatRacingKm(diff)} km</b> rodados`
    : `Último anotado: <b>${formatRacingKm(ref.odometer)} km</b> em ${isoToBrDate(ref.date)}`;
}

function openFuelSheet(fueling = null) {
  const sorted = racingSortedFuelings(racingDb);
  const lastFuel = sorted.length ? sorted[sorted.length - 1].fuel : RACING_FUELS[0].key;
  document.getElementById("fuelSheetTitle").textContent = fueling ? "✏️ Editar abastecimento" : "⛽ Abastecimento";
  document.getElementById("fuelId").value = fueling ? fueling.id : "";
  document.getElementById("fuelDate").value = fueling ? fueling.date : toIsoDate();
  document.getElementById("fuelOdometer").value = fueling ? String(Math.round(racingNum(fueling.odometer))) : "";
  document.getElementById("fuelLiters").value = fueling ? formatDec2(racingNum(fueling.liters)) : "";
  document.getElementById("fuelPrice").value = fueling && racingNum(fueling.price) > 0 ? racingNum(fueling.price).toFixed(3).replace(".", ",") : "";
  document.getElementById("fuelTotal").value = fueling && racingNum(fueling.total) > 0 ? formatMoneyInput(fueling.total) : "";
  document.querySelectorAll(".rc-calc").forEach((el) => {
    if (el.value) el.dataset.user = "1";
    else delete el.dataset.user;
  });
  renderFuelTypeChips(fueling ? fueling.fuel || RACING_FUELS[0].key : lastFuel || RACING_FUELS[0].key);
  document.getElementById("fuelFull").checked = fueling ? fueling.full !== false : true;
  document.getElementById("fuelMissed").checked = fueling ? !!fueling.missed : false;
  document.getElementById("fuelNote").value = fueling ? fueling.note || "" : "";
  document.getElementById("deleteFuelBtn").hidden = !fueling;
  updateOdoHint();
  openTobaModal("fuelSheet");
}

function readFuelNumber(field) {
  if (field === "total") return getMoney("fuelTotal");
  const el = document.getElementById(field === "liters" ? "fuelLiters" : "fuelPrice");
  return parseTobaDecimal(el.value) || 0;
}

// Preencheu 2 dos 3 (litros, preço, total)? O Toba calcula o que falta.
function onFuelCalcInput(el) {
  if (el.value.trim()) el.dataset.user = "1";
  else delete el.dataset.user;
  const fields = Array.from(document.querySelectorAll(".rc-calc"));
  const typed = fields.filter((f) => f.dataset.user);
  if (typed.length !== 2) return;
  const target = fields.find((f) => !f.dataset.user);
  const liters = readFuelNumber("liters");
  const price = readFuelNumber("price");
  const total = readFuelNumber("total");
  if (target.dataset.calc === "total" && liters && price) target.value = formatMoneyInput(Math.round(liters * price * 100) / 100);
  if (target.dataset.calc === "price" && liters && total) target.value = (total / liters).toFixed(3).replace(".", ",");
  if (target.dataset.calc === "liters" && price && total) target.value = (total / price).toFixed(2).replace(".", ",");
}

function saveFueling() {
  const id = document.getElementById("fuelId").value;
  const odometer = parseInt(document.getElementById("fuelOdometer").value, 10) || 0;
  const liters = readFuelNumber("liters");
  let price = readFuelNumber("price");
  let total = readFuelNumber("total");
  if (!odometer) {
    showPageMessage("Anota o odômetro (os km do painel). É dele que sai o km/l!", { title: "Faltou o odômetro", icon: "📍" });
    return;
  }
  if (!liters) {
    showPageMessage("Quantos litros entraram? Tá na bomba ou no cupom.", { title: "Faltou os litros", icon: "⛽" });
    return;
  }
  if (!total && price) total = Math.round(liters * price * 100) / 100;
  if (!price && total) price = Math.round((total / liters) * 1000) / 1000;
  const date = document.getElementById("fuelDate").value || toIsoDate();
  const { prev, next, same } = fuelNeighbors(odometer, id);
  if (same) {
    showPageMessage(`Já tem um abastecimento com ${formatRacingKm(odometer)} km (${isoToBrDate(same.date)}). Confere o odômetro?`, { title: "Odômetro repetido", icon: "📍" });
    return;
  }
  if ((prev && prev.date > date) || (next && next.date < date)) {
    const ref = prev && prev.date > date ? prev : next;
    showPageMessage(`O odômetro não bate com a data: em ${isoToBrDate(ref.date)} o carro marcava ${formatRacingKm(ref.odometer)} km. Confere a data ou os km?`, { title: "Viagem no tempo?", icon: "🕰️" });
    return;
  }
  const data = {
    date,
    odometer,
    liters,
    price: price || null,
    total: total || null,
    fuel: document.getElementById("fuelType").value || RACING_FUELS[0].key,
    full: document.getElementById("fuelFull").checked,
    missed: document.getElementById("fuelMissed").checked,
    note: document.getElementById("fuelNote").value.trim(),
  };
  const existing = racingDb.fuelings.find((f) => String(f.id) === String(id));
  const before = calcRacingSummary(racingDb).segments.length;
  if (existing) Object.assign(existing, data);
  else racingDb.fuelings.push({ id: racingNewId("f"), ...data, createdAt: Date.now() });
  if (!saveRacingDb({ silent: true })) return;
  closeTobaModal("fuelSheet");
  renderFuelScreen();
  // Conquistas da pista no Perfil na hora (toba-player.js nesta página desde v1.56)
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "racing" });
  const after = calcRacingSummary(racingDb);
  if (!existing && after.segments.length > before && after.lastSegment) {
    const badge = racingTrendBadge(after.trend);
    tobaToast(`🏁 ${formatRacingKml(after.lastSegment.kml)} km/l${badge ? ` · ${badge.icon} ${badge.label}` : ""}`);
  } else {
    tobaSaved();
  }
  if (!existing) offerFuelToBank(data);
}

// 💸 v2.94: abasteceu e o gasto não tá no Bank? Oferece com o formulário pronto (quem grava é o Gastos)
async function offerFuelToBank(data) {
  let bank = null;
  let pending = [];
  try {
    bank = JSON.parse(localStorage.getItem("TOBA_BANK_DB") || "null");
    if (TOBA_NATIVE && typeof TOBA_NATIVE.getPendingPurchases === "function") pending = JSON.parse(TOBA_NATIVE.getPendingPurchases() || "[]");
  } catch (err) {
    return; // Bank ilegível: quem avisa é ele
  }
  if (!racingBankOffer(bank, pending, data)) return;
  const ok = await showPageMessage(`Esse tanque de ${formatCurrency(data.total)} ainda não tá no Toba Bank. Lança lá também?`, { title: "E o bolso?", icon: "💸", confirm: true, danger: false, confirmLabel: "Lançar", cancelLabel: "Agora não" });
  if (!ok) return;
  location.href = `../TobaBank/TobaBank-Gastos.html?${new URLSearchParams({ action: "add_expense", nome: "Combustível", valor: data.total, data: data.date, cat: "combustivel" })}`;
}

async function deleteFueling() {
  const id = document.getElementById("fuelId").value;
  if (!(await showPageMessage("Apagar este abastecimento? O km/l dos tanques em volta é recalculado.", { title: "Apagar abastecimento", icon: "🗑️", confirm: true, confirmLabel: "Apagar" }))) return;
  racingDb.fuelings = racingDb.fuelings.filter((f) => String(f.id) !== String(id));
  if (!saveRacingDb()) return;
  closeTobaModal("fuelSheet");
  renderFuelScreen();
}

function onRacingDataReplaced() {
  renderFuelScreen();
}

tobaActions({
  newFueling: () => openFuelSheet(),
  editFueling: (el) => openFuelSheet(racingDb.fuelings.find((f) => String(f.id) === el.dataset.id)),
  saveFueling,
  deleteFueling,
  pickFuelType: (el) => renderFuelTypeChips(el.dataset.fuel),
  // v2.40
  fuelXrayMonth,
  pickFuelChart,
  openFuelMonth,
  fuelSheetMonthGo,
  editFuelingFromMonth,
});

// Depois das máscaras (elas formatam o campo no mesmo "input"), por isso o setTimeout
document.querySelectorAll(".rc-calc").forEach((el) => el.addEventListener("input", () => setTimeout(() => onFuelCalcInput(el), 0)));
document.getElementById("fuelOdometer").addEventListener("input", updateOdoHint);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) renderFuelScreen();
});

initTobaDecimalMasks();
renderFuelScreen();
// Atalho do hub/portal: ?add=1 já abre a folha
if (new URLSearchParams(location.search).get("add") === "1") openFuelSheet();
