/* =====================================================================
 * Toba Racing · ⛽ Combustível: gráficos (v2.40, refeitos na v3.07)
 * km/l por tanque, gasto por mês e preço do litro num desenho só. Tocar
 * num ponto mostra os números dele em cima. Vai antes do combustivel.js.
 * ===================================================================== */
const FUEL_CHART_MAX = 14; // pontos na tela (mais que isso o dedo não acerta)
const FUEL_COLORS = { gasolina: "var(--c-laranja)", etanol: "var(--c-verde)", diesel: "var(--c-azul)" };
const fuelColor = (key) => FUEL_COLORS[key] || FUEL_COLORS.gasolina;

const FUEL_CHARTS = {
  kml: {
    label: "km/l",
    aria: "km por litro dos últimos tanques",
    empty: "Com 2 tanques medidos, de cheio a cheio, a linha do km/l aparece aqui.",
    fmt: (v) => formatRacingKml(v),
    read: (v) => `${formatRacingKml(v)} km/l`,
    points: (s) => s.segments.map((x) => ({
      v: x.kml, date: isoToBrDate(x.date).slice(0, 5), color: fuelColor(x.fuels[0]), fuel: x.fuels.length > 1 ? "mistura" : x.fuels[0],
      sub: `${x.tanks > 1 ? `${x.tanks} tanques juntos até` : "Tanque de"} ${isoToBrDate(x.date)}, ${formatRacingKm(x.km)} km`,
    })),
  },
  spent: {
    label: "Gasto por mês",
    aria: "Gasto com combustível por mês",
    empty: "Anota o total pago e o gasto de cada mês aparece aqui.",
    bars: true,
    min: 1,
    fmt: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1).replace(".", ",")}k` : String(Math.round(v))),
    read: (v) => formatCurrency(v),
    points: () => {
      const months = calcRacingMonths(racingDb, 12);
      const first = months.findIndex((m) => m.spent);
      return first < 0 ? [] : months.slice(Math.min(first, months.length - 6)).map((m) => ({
        v: m.spent, date: FUEL_MONTHS_SHORT[Number(m.month.slice(5, 7)) - 1], color: "var(--racing)",
        sub: `${fuelMonthLabel(m.month)}, ${fuelStops(m.count)}`,
      }));
    },
  },
  price: {
    label: "Preço do litro",
    aria: "Preço do litro nos últimos abastecimentos",
    empty: "Com 2 abastecimentos com preço, a linha do litro aparece aqui.",
    fmt: (v) => formatDec2(v),
    read: (v) => `${formatRacingPrice(v)} o litro`,
    points: () => racingSortedFuelings(racingDb).filter((f) => racingNum(f.price) > 0).map((f) => ({
      v: racingNum(f.price), date: isoToBrDate(f.date).slice(0, 5), color: fuelColor(f.fuel), fuel: f.fuel,
      sub: `${racingFuel(f.fuel).name} em ${isoToBrDate(f.date)}`,
    })),
  },
};

function renderFuelChart(s, fresh = false) {
  const box = document.getElementById("fuelChartBox");
  box.hidden = !s.count;
  if (!s.count) return;
  const kind = FUEL_CHARTS[fuelUi.chart];
  const list = kind.points(s).slice(-FUEL_CHART_MAX);
  const tabs = Object.entries(FUEL_CHARTS).map(([id, c]) =>
    `<button type="button" class="fu-tab" data-click="pickFuelChart" data-chart="${id}" aria-pressed="${fuelUi.chart === id}">${c.label}</button>`).join("");
  box.innerHTML = `<div class="section-title">📈 Gráficos</div>
    <div class="fu-tabs">${tabs}</div>
    <div class="card fu-chart-card">${list.length < (kind.min || 2) ? tobaEmpty("📈", "Ainda sem gráfico", kind.empty, { compact: true }) : fuelChartHtml(kind, list, fresh)}</div>`;
}

function fuelChartHtml(kind, list, fresh) {
  const [w, h, top, bottom, pad] = [320, 176, 26, kind.bars ? 24 : 36, 20];
  const values = list.map((p) => p.v);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const room = (high - low || high * 0.1 || 1) * 0.12;
  const [min, max] = kind.bars ? [0, high || 1] : [low - room, high + room];
  const y = (v) => top + (1 - (v - min) / (max - min)) * (h - top - bottom);
  const slot = kind.bars ? (w - 8) / list.length : (w - pad * 2) / (list.length - 1);
  const x = (i) => (kind.bars ? 4 + slot * (i + 0.5) : pad + slot * i);
  const pick = Math.min(fuelUi.point ?? list.length - 1, list.length - 1);
  // Números na tela: o maior, o menor e o escolhido. O resto é só tocar.
  const named = new Set(kind.bars ? list.map((p, i) => i) : [pick, values.indexOf(high), values.lastIndexOf(low)]);
  const dated = new Set(kind.bars ? list.map((p, i) => i) : [0, Math.round((list.length - 1) / 2), list.length - 1]);
  const num = (i) => `<text x="${x(i).toFixed(1)}" y="${(y(values[i]) + (kind.bars ? -6 : values[i] === low && low < high ? 20 : -11)).toFixed(1)}" class="fu-chart-num${i === pick ? " is-pick" : ""}">${values[i] ? kind.fmt(values[i]) : ""}</text>`;
  const marks = list.map((p, i) => (kind.bars
    ? `<rect x="${(x(i) - Math.min(13, slot * 0.36)).toFixed(1)}" y="${y(p.v).toFixed(1)}" width="${Math.min(26, slot * 0.72).toFixed(1)}" height="${(h - bottom - y(p.v)).toFixed(1)}" rx="4" class="fu-bar${i === pick ? " is-pick" : ""}" style="--i:${i}"/>`
    : `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i === pick ? 6.5 : 4}" class="fu-dot${i === pick ? " is-pick" : ""}" style="--i:${i};fill:${p.color}"/>`)).join("");
  const hits = list.map((p, i) => `<rect x="${(x(i) - slot / 2).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${h}" fill="transparent" class="fu-hit" data-click="pickFuelPoint" data-index="${i}"/>`).join("");
  const fuels = [...new Set(list.map((p) => p.fuel).filter(Boolean))];
  return `<div class="fu-chart-read" aria-live="polite"><b>${kind.read(values[pick])}</b><span>${list[pick].sub}</span></div>
    <svg class="fu-chart${fresh ? " is-new" : ""}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${kind.aria}">
      ${kind.bars ? "" : `<line x1="${x(pick).toFixed(1)}" x2="${x(pick).toFixed(1)}" y1="${top - 6}" y2="${h - bottom}" class="fu-guide"/><polyline pathLength="1" points="${list.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}" class="fu-line"/>`}
      ${marks}
      ${[...named].map(num).join("")}
      ${[...dated].map((i) => `<text x="${x(i).toFixed(1)}" y="${h - 5}" class="fu-chart-date">${list[i].date}</text>`).join("")}
      ${hits}
    </svg>
    ${fuels.length > 1 ? `<div class="fu-legend">${fuels.map((k) => `<span><i style="background:${fuelColor(k)}"></i>${k === "mistura" ? "Mistura" : racingFuel(k).name}</span>`).join("")}</div>` : ""}`;
}

function pickFuelChart(el) {
  fuelUi.chart = el.dataset.chart;
  fuelUi.point = null;
  renderFuelChart(calcRacingSummary(racingDb), true);
  document.querySelector(`.fu-tab[data-chart="${fuelUi.chart}"]`).focus({ preventScroll: true });
}

function pickFuelPoint(el) {
  fuelUi.point = Number(el.dataset.index);
  renderFuelChart(calcRacingSummary(racingDb));
}
