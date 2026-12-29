/* =====================================================================
 * Toba Racing · ⛽ Combustível: o painel do carro (desde v3.07)
 * Conta-giros do último tanque, ponteiro do que sobrou e 🌽 ou ⛽?.
 * Só desenha: contas em racing-metrics.js e driveFuelEstimate (drive-metrics.js).
 * Vai antes do combustivel.js.
 * ===================================================================== */
const DIAL = { cx: 160, cy: 136, r: 120, max: 112 }; // ponteiro anda de -112 a 112 graus (0 = pra cima)
const TANK_BARS = 12;

// O que o painel mostrou por último: a mudança sai daí, pra dar pra ver o que o tanque novo fez
const dialShown = { angle: null, bars: null };

const fuelCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function dialPoint(angle, r) {
  const a = (angle * Math.PI) / 180;
  return [DIAL.cx + r * Math.sin(a), DIAL.cy - r * Math.cos(a)].map((n) => n.toFixed(1));
}

function dialArc(from, to, r) {
  const [x1, y1] = dialPoint(from, r);
  const [x2, y2] = dialPoint(to, r);
  return `M${x1} ${y1}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

// Régua do mostrador: os números do teu carro com folga dos dois lados, sempre redondos
function dialScale(segments) {
  const values = segments.map((x) => x.kml);
  let lo = values.length ? Math.max(0, Math.floor(Math.min(...values) - 1.5)) : 0;
  let hi = values.length ? Math.ceil(Math.max(...values) + 1) : 16;
  while (hi - lo < 6) {
    hi += 1;
    if (lo > 0) lo -= 1;
  }
  const step = [1, 2, 5, 10, 20].find((n) => (hi - lo) / n <= 9) || 50;
  return { lo, hi, step, angle: (v) => (Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * 2 - 1) * DIAL.max };
}

function dialSvg(s, ref) {
  const scale = dialScale(s.segments);
  const zone = (from, to, cls) => (to > from ? `<path d="${dialArc(scale.angle(from), scale.angle(to), DIAL.r)}" class="fu-zone ${cls}"/>` : "");
  const low = ref ? ref * (1 - RACING_TREND_MARGIN) : 0;
  const high = ref ? ref * (1 + RACING_TREND_MARGIN) : 0;
  const zones = ref
    ? zone(scale.lo, low, "is-heavy") + zone(high, scale.hi, "is-eco") + zone(low, high, "is-normal")
    : zone(scale.lo, scale.hi, "");
  let ticks = "";
  for (let v = scale.lo; v <= scale.hi + 1e-9; v += scale.step / 2) {
    const major = Number.isInteger((v - scale.lo) / scale.step);
    const a = scale.angle(v);
    const [x1, y1] = dialPoint(a, DIAL.r - 8);
    const [x2, y2] = dialPoint(a, DIAL.r - (major ? 19 : 13));
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="fu-tick${major ? " is-major" : ""}"/>`;
    if (major && s.segments.length) {
      const [x, y] = dialPoint(a, DIAL.r - 33);
      ticks += `<text x="${x}" y="${Number(y) + 5}" class="fu-tick-num">${v}</text>`;
    }
  }
  const best = s.bestKml ? dialPoint(scale.angle(s.bestKml), DIAL.r) : null;
  const label = s.lastSegment
    ? `Último tanque: ${formatRacingKml(s.lastSegment.kml)} km por litro. Recorde: ${formatRacingKml(s.bestKml)}.`
    : "Mostrador de km por litro, esperando o primeiro tanque";
  return {
    angle: s.lastSegment ? scale.angle(s.lastSegment.kml) : -DIAL.max,
    svg: `<svg class="fu-dial" viewBox="0 0 320 184" role="img" aria-label="${label}">
      ${zones}${ticks}
      ${best ? `<circle cx="${best[0]}" cy="${best[1]}" r="6.5" class="fu-best"/>` : ""}
      <g class="fu-needle" id="fuNeedle"><path d="M${DIAL.cx - 4.5} ${DIAL.cy + 16}L${DIAL.cx - 1.2} 34h2.4L${DIAL.cx + 4.5} ${DIAL.cy + 16}Z"/></g>
      <circle cx="${DIAL.cx}" cy="${DIAL.cy}" r="11" class="fu-hub"/>
    </svg>`,
  };
}

// Ligou o carro: o ponteiro varre até o fim e volta. Tanque novo: vai do antigo pro novo.
function swingNeedle(angle) {
  const needle = document.getElementById("fuNeedle");
  const from = dialShown.angle;
  dialShown.angle = angle;
  needle.style.transform = `rotate(${angle}deg)`;
  if (fuelCalm() || from === angle) return;
  const at = (a, offset) => ({ transform: `rotate(${a}deg)`, offset, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  if (from === null) needle.animate([at(-DIAL.max, 0), at(DIAL.max, 0.42), at(angle, 1)], { duration: 1500 });
  else needle.animate([at(from, 0), at(angle, 1)], { duration: 1100, delay: 250, fill: "backwards" });
}

function renderFuelPanel(s) {
  const box = document.getElementById("fuelPanel");
  const seg = s.lastSegment;
  const badge = racingTrendBadge(s.trend);
  const same = seg ? racingSameFuel(s.segments, seg) : [];
  const ref = same.length > 1 ? calcRacingAverage(same.slice(0, -1)).kml : null;
  const dial = dialSvg(s, ref);
  const name = racingDb.car.name;
  box.className = `fu-panel ${badge ? badge.cls : ""}`;
  box.innerHTML = `
    <div class="fu-panel-top">
      <span class="fu-plate">${name ? escapeHtml(name) : seg ? "Último tanque" : "Painel do carro"}</span>
      <button type="button" class="fu-help" data-open="fuelHelpSheet" aria-label="Como o km/l é calculado">?</button>
    </div>
    ${dial.svg}
    <div class="fu-read">${seg ? `<b>${formatRacingKml(seg.kml)}</b><span>km/l</span>` : "<b>--</b><span>km/l</span>"}</div>
    ${fuelVerdict(s, seg, badge)}
    ${seg && s.waitingOdo ? `<p class="fu-waiting"><b>⏳ ${s.waitingOdo === 1 ? "1 tanque" : `${s.waitingOdo} tanques`} sem odômetro.</b> Enche o próximo até a bomba desarmar e anota o painel: sai o km/l de verdade dos ${s.waitingOdo + 1} juntos.</p>` : ""}
    ${s.count ? fuelTankHtml(s) : ""}`;
  swingNeedle(dial.angle);
  fillTank();
}

function fuelVerdict(s, seg, badge) {
  const say = (title, text) => `<p class="fu-verdict"><b>${title}</b> ${text}</p>`;
  if (!s.count) {
    return `${say("Bora dar a largada?", "Encheu o tanque? Anota o odômetro, o valor e os litros. No segundo tanque cheio sai o teu km/l.")}
      <button type="button" class="btn btn-primary fu-start" data-click="newFueling">⛽ Anotar o primeiro</button>`;
  }
  if (!seg) {
    return s.waitingFull
      ? say("🚦 Aquecendo os pneus.", "Largada anotada! No próximo tanque cheio sai o teu primeiro km/l.")
      : say("🚦 Falta um tanque cheio.", "Enche até a bomba desarmar e marca \"Encheu o tanque\". É dali que a conta começa.");
  }
  const facts = `<div class="fu-facts"><span><b>${formatRacingKm(seg.km)}</b> km</span><span>com <b>${formatRacingLiters(seg.liters)}</b> L</span>${seg.tanks > 1 ? `<span><b>${seg.tanks}</b> tanques juntos</span>` : ""}<span>de ${isoToBrDate(seg.startDate).slice(0, 5)} a ${isoToBrDate(seg.date).slice(0, 5)}</span></div>`;
  const fuel = seg.fuels.length === 1 ? racingFuel(seg.fuels[0]).name.toLowerCase() : "mistura";
  if (!badge) {
    return say("🏎️ Primeira volta!", s.segments.length > 1 ? `Primeiro tanque medido de ${fuel}. No próximo o Toba já compara.` : "Com mais um tanque cheio o Toba já compara com a tua média.") + facts;
  }
  const pct = Math.abs(Math.round(s.trend.diff * 100));
  const record = s.segments.length > 2 && seg.kml >= s.bestKml;
  if (s.trend.status === "eco") return say(record ? "🏆 Recorde novo!" : "🟢 Pé leve!", `${pct}% melhor que a tua média de ${fuel}.${record ? " O pé virou pluma." : " Economia raiz!"}`) + facts;
  if (s.trend.status === "pesado") return say("🔴 Pé de chumbo!", `${pct}% pior que a tua média de ${fuel}. Achou que era Interlagos?`) + facts;
  return say("🟡 Na média.", `Igualzinho aos outros tanques de ${fuel}. Constância de piloto.`) + facts;
}

/* ---------- ⛽ Quanto sobrou: a MESMA conta do aviso do Toba Drive ---------- */
let fuelDrive = null; // viagens do Toba Drive, lidas uma vez por abertura

function readFuelDrive() {
  try {
    fuelDrive = JSON.parse(localStorage.getItem("TOBA_DRIVE_DB") || "null");
  } catch (err) {
    fuelDrive = null; // ilegível: quem avisa é o Toba Drive
  }
}

function fuelTankHtml(s) {
  if (!s.tank) {
    return `<button type="button" class="fu-tank fu-tank-ask" data-click="openCarSheet">
      <span><b>Quantos litros cabem no tanque?</b><small>Conta pro Toba e ele mostra até onde dá pra ir.</small></span><span aria-hidden="true">›</span>
    </button>`;
  }
  if (!s.rangeKm) return "";
  const est = driveFuelEstimate(racingDb, fuelDrive, () => s);
  if (!est) return `<div class="fu-tank"><p class="fu-tank-text"><b>Cheio, roda uns ${formatRacingKm(s.rangeKm)} km</b><small>O último foi parcial, então não dá pra saber quanto sobrou.</small></p></div>`;
  const on = Math.ceil((est.left / est.range) * TANK_BARS);
  return `<div class="fu-tank${est.low ? " is-low" : ""}">
    <div class="fu-tank-gauge" id="fuTank" data-on="${on}" role="img" aria-label="Tanque em ${Math.round((est.left / est.range) * 100)}%"><i>0</i>${"<span></span>".repeat(TANK_BARS)}<i>1</i></div>
    <p class="fu-tank-text"><b>${est.low ? "Reserva chegando: até uns" : "Ainda dá pra uns"} ${formatRacingKm(est.left)} km</b><small>${est.used >= 1 ? `Já foram ${formatRacingKm(est.used)} km no Toba Drive. Rodou sem ele? Sobra menos.` : "Contando com o tanque cheio. Desconta sozinho o que tu rodar com o Toba Drive."}</small></p>
  </div>`;
}

// As barrinhas acendem uma a uma, saindo de onde o tanque tava
function fillTank() {
  const gauge = document.getElementById("fuTank");
  if (!gauge) return;
  const on = Number(gauge.dataset.on);
  const from = Math.min(dialShown.bars ?? 0, on);
  dialShown.bars = on;
  gauge.querySelectorAll("span").forEach((bar, i) => {
    bar.classList.toggle("is-on", i < on);
    if (i >= from && i < on) bar.style.animation = `fuBar 260ms ${300 + (i - from) * 55}ms backwards`;
  });
}

/* ---------- 🌽 ou ⛽? Digita os preços da bomba e o Toba decide ---------- */
const duelTyped = {}; // preço que a pessoa digitou manda; nada é gravado

function renderFuelDuel(s) {
  const flex = s.count && s.segments.concat(s.lastFill).some((x) => x.fuels ? x.fuels.some((k) => k !== "diesel") : x.fuel !== "diesel");
  document.getElementById("fuelDuel").hidden = !flex;
  if (!flex) return;
  const e = s.ethanol || {};
  [["duelGas", e.gasPrice], ["duelEta", e.ethanolPrice]].forEach(([id, price]) => {
    if (!(id in duelTyped)) document.getElementById(id).value = price ? formatDec2(price) : "";
  });
  decideDuel(s);
}

function decideDuel(s = calcRacingSummary(racingDb)) {
  const price = (id) => {
    const v = parseTobaDecimal(document.getElementById(id).value) || 0;
    return v >= 1 ? v : null; // "0,05" é só o começo de quem tá digitando
  };
  const duel = calcFuelDuel(price("duelGas"), price("duelEta"), s);
  document.getElementById("duelGasBox").classList.toggle("is-winner", duel.winner === "gasolina");
  document.getElementById("duelEtaBox").classList.toggle("is-winner", duel.winner === "etanol");
  const own = s.ethanol && s.ethanol.own;
  const rule = own
    ? `No teu carro o etanol rende ${Math.round(duel.ratio * 100)}% da gasolina.`
    : "Conta com o etanol rendendo 70% da gasolina, a regra da bomba. Medindo um tanque de cada, vale o número do teu carro.";
  document.getElementById("duelSay").innerHTML = !duel.winner
    ? `<b>${duel.breakEven ? `Etanol compensa até ${formatCurrency(duel.breakEven)}` : "Põe os preços da bomba"}</b><small>${rule}</small>`
    : `<b>${duel.winner === "etanol" ? "🌽 Vai de etanol" : "⛽ Vai de gasolina"}${duel.save >= 0.01 ? `: economiza ${formatCurrency(duel.save)} a cada 100 km` : ""}</b><small>${rule} Compensa até ${formatCurrency(duel.breakEven)}.</small>`;
}

function onDuelInput(el) {
  duelTyped[el.id] = true;
  decideDuel();
}
