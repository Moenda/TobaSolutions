/* =====================================================================
 * Toba Racing · ⛽ Combustível (desde v1.51, tela refeita na v3.07)
 * Junta a tela: quadradinhos, 🩻 Raio-X, lista, 📅 paradas do mês e a folha
 * do abastecimento. O painel mora em combustivel-painel.js e os gráficos em
 * combustivel-graficos.js (os dois vêm antes). Contas em racing-metrics.js.
 * ===================================================================== */
const FUEL_MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const FUEL_WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// v2.40: estado de tela (só na memória)
const fuelUi = {
  xMonth: "", // mês do 🩻 Raio-X ("" = agora)
  chart: "kml", // key de FUEL_CHARTS
  point: null, // ponto tocado no gráfico (null = o último)
  sheetMonth: "", // mês aberto na folha 📅 Gasto no mês
};

function fuelMonthLabel(key, long = true) {
  const [y, m] = key.split("-").map(Number);
  const name = FUEL_MONTHS_SHORT[m - 1] || "?";
  return long ? `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}` : `${name}/${String(y).slice(-2)}`;
}

const fuelStops = (n) => `${n} ${n === 1 ? "parada" : "paradas"}`;

// Mês de agora sem parada ainda (dia 1, por exemplo)? Abre no mês passado
function fuelStartMonth() {
  const now = toIsoDate().slice(0, 7);
  return racingSortedFuelings(racingDb).some((f) => f.date.startsWith(now)) ? now : racingAddMonths(now, -1);
}

function renderFuelScreen() {
  const s = calcRacingSummary(racingDb);
  fuelUi.point = null;
  renderFuelPanel(s);
  renderFuelStats(s);
  renderFuelDuel(s);
  renderFuelXray(s);
  renderFuelChart(s, true);
  renderFuelList(s);
  if (document.getElementById("fuelMonthSheet").classList.contains("active")) renderFuelMonthSheet();
}

function renderFuelStats(s) {
  const box = document.getElementById("fuelStats");
  const every = calcRacingInterval(racingDb);
  box.hidden = !every && !s.avgKml;
  if (box.hidden) return;
  const tile = (color, label, value, sub) => `
    <div class="toba-stat is-tint" style="--rc:var(--c-${color})">
      <span class="toba-stat-label">${label}</span>
      <span class="toba-stat-value">${value}</span>
      <span class="toba-stat-sub">${sub}</span>
    </div>`;
  const best = s.segments.find((x) => x.kml === s.bestKml);
  const tanks = s.segments.reduce((sum, x) => sum + x.tanks, 0);
  box.innerHTML = (s.avgKml
    ? tile("azul", "📊 Média", `${formatRacingKml(s.avgKml)} <small>km/l</small>`, `em ${tanks} ${tanks === 1 ? "tanque" : "tanques"}`)
      + tile("ouro", "🏆 Recorde", `${formatRacingKml(s.bestKml)} <small>km/l</small>`, `em ${isoToBrDate(best.date)}`)
      + tile("verde", "🛣️ Custo por km", s.costPerKm ? formatCurrency(s.costPerKm) : "--", s.costPerKm ? `${formatCurrency(s.costPerKm * 100)} em 100 km` : "anota o total pago")
    : "")
    + `<button type="button" class="toba-stat is-tint${s.avgKml ? "" : " is-wide"}" style="--rc:var(--c-laranja)" data-click="openFuelMonth">
      <span class="toba-stat-label">⏱️ Ritmo</span>
      <span class="toba-stat-value">${every ? `${formatRacingDays(every.avgDays)}` : "--"}</span>
      <span class="toba-stat-sub">${every ? (every.late ? `era pra ser ${isoToBrDate(every.next).slice(0, 5)}` : `próxima por ${isoToBrDate(every.next).slice(0, 5)}`) : "precisa de 2 paradas"} <b class="fu-more">›</b></span>
    </button>`;
}

/* ---------------------------------------------------------------------
 * 🩻 Raio-X do combustível (v2.40): mês x mês anterior + frase do Cloba
 * ------------------------------------------------------------------- */
function fuelDeltaChip(cur, prev, better) {
  if (!cur && !prev) return '<span class="rcx-delta">=</span>';
  if (!prev || !cur) return "";
  const d = cur / prev - 1;
  if (Math.abs(d) < 0.02) return '<span class="rcx-delta">=</span>';
  const up = d > 0;
  const good = better === "" ? "" : (up === (better === "up") ? " is-good" : " is-bad");
  return `<span class="rcx-delta${good}">${up ? "▲" : "▼"} ${Math.min(999, Math.round(Math.abs(d) * 100))}%</span>`;
}

function fuelXrayLine(c, p, isNow) {
  const sameBurn = c.burnedFuels === p.burnedFuels; // etanol faz menos km/l e custa menos: não é o pé nem o posto
  const sameBuy = c.boughtFuels === p.boughtFuels;
  if (!c.count) return isNow ? "Nenhuma parada esse mês ainda. O tanque tá aguentando firme ou tu tá de bike? 🚲" : "Mês sem abastecer. O carro hibernou igual urso. 🐻";
  if (sameBurn && c.kml && p.kml && c.kml >= p.kml * 1.03) return `km/l subiu de ${formatRacingKml(p.kml)} pra ${formatRacingKml(c.kml)}. O pé direito virou pluma! 🍃`;
  if (sameBurn && c.kml && p.kml && c.kml <= p.kml * 0.97) return `km/l caiu de ${formatRacingKml(p.kml)} pra ${formatRacingKml(c.kml)}. Achou que era Interlagos? 🏎️`;
  if (sameBuy && c.avgPrice && p.avgPrice && c.avgPrice >= p.avgPrice * 1.03) return `O litro subiu de ${formatRacingPrice(p.avgPrice)} pra ${formatRacingPrice(c.avgPrice)}. O frentista agradece, o bolso chora. 😭`;
  if (sameBuy && c.avgPrice && p.avgPrice && c.avgPrice <= p.avgPrice * 0.97) return `O litro caiu pra ${formatRacingPrice(c.avgPrice)}. Caçador de posto barato detectado! 🎯`;
  if (p.spent && c.spent <= p.spent * 0.8) return `Gastou ${formatCurrency(p.spent - c.spent)} a menos que no mês passado. Sobrou pro café coado. ☕`;
  if (p.spent && c.spent >= p.spent * 1.2) return `Gastou ${formatCurrency(c.spent - p.spent)} a mais que no mês passado. Rodou muito ou o posto te passou a perna? 🤔`;
  return `${fuelStops(c.count)} e ${formatCurrency(c.spent)} no mês. Constância de piloto. 🏁`;
}

function renderFuelXray(s) {
  const box = document.getElementById("fuelXray");
  box.hidden = !s.count;
  if (!s.count) return;
  const now = toIsoDate().slice(0, 7);
  const month = fuelUi.xMonth || fuelStartMonth();
  const isNow = month === now;
  const prevKey = racingAddMonths(month, -1);
  const today = toIsoDate();
  const prevLast = new Date(Number(prevKey.slice(0, 4)), Number(prevKey.slice(5, 7)), 0).getDate();
  const prevUpTo = isNow ? `${prevKey}-${String(Math.min(Number(today.slice(8, 10)), prevLast)).padStart(2, "0")}` : "";
  const c = calcRacingMonth(racingDb, month, isNow ? today : "");
  const p = calcRacingMonth(racingDb, prevKey, prevUpTo);
  const first = racingSortedFuelings(racingDb).map((f) => f.date).sort()[0].slice(0, 7);
  const vs = `${FUEL_MONTHS_SHORT[Number(prevKey.slice(5, 7)) - 1]}${isNow ? ` até o dia ${Number(today.slice(8, 10))}` : ""}`;
  // Combustível diferente nos dois meses: mostra a diferença, sem dizer se é boa
  const burn = c.burnedFuels === p.burnedFuels ? "up" : "";
  const buy = c.boughtFuels === p.boughtFuels ? "down" : "";
  const row = (icon, label, val, prevVal, chip) => `
    <div class="rcx-row">
      <span class="rcx-row-label"><i>${icon}</i>${label}</span>
      <span class="rcx-row-value">${val}</span>
      <span class="rcx-row-cmp">${chip}<small>${prevVal}</small></span>
    </div>`;
  box.innerHTML = `
    <section class="rcx-card" aria-label="Raio-X do combustível">
      <div class="rcx-top">
        <span class="rcx-title">🩻 Raio-X do combustível</span>
        <button type="button" class="fu-help" data-open="fuelXrayHelp" aria-label="Como funciona">?</button>
      </div>
      <div class="rcx-nav">
        <button type="button" class="rcx-nav-btn" data-click="fuelXrayMonth" data-d="-1" ${month > first ? "" : "disabled"} aria-label="Mês anterior">‹</button>
        <span class="rcx-nav-month">${fuelMonthLabel(month)}</span>
        <button type="button" class="rcx-nav-btn" data-click="fuelXrayMonth" data-d="1" ${isNow ? "disabled" : ""} aria-label="Próximo mês">›</button>
      </div>
      <button type="button" class="fu-month" data-click="openFuelMonth" data-month="${month}">
        <span class="fu-month-value">${formatCurrency(c.spent)}</span>
        <span class="fu-month-sub">${c.count ? `${fuelStops(c.count)}, ver as datas ›` : "nenhuma parada"}</span>
      </button>
      ${c.spent && p.spent ? `<p class="fu-month-vs">${fuelDeltaChip(c.spent, p.spent, "down")} ${vs}: ${formatCurrency(p.spent)}</p>` : `<p class="fu-month-vs">${vs}: ${p.count ? formatCurrency(p.spent) : "sem parada"}</p>`}
      <div class="rcx-rows">
        ${row("⛽", "Litros", `${formatRacingLiters(c.liters)} <small>L</small>`, `${formatRacingLiters(p.liters)} L`, fuelDeltaChip(c.liters, p.liters, ""))}
        ${row("💲", "Preço médio", c.avgPrice ? formatRacingPrice(c.avgPrice) : "--", p.avgPrice ? formatRacingPrice(p.avgPrice) : "--", fuelDeltaChip(c.avgPrice, p.avgPrice, buy))}
        ${row("🏁", "km/l", c.kml ? formatRacingKml(c.kml) : "--", p.kml ? formatRacingKml(p.kml) : "--", fuelDeltaChip(c.kml, p.kml, burn))}
        ${row("💸", "Por km", c.costPerKm ? formatCurrency(c.costPerKm) : "--", p.costPerKm ? formatCurrency(p.costPerKm) : "--", fuelDeltaChip(c.costPerKm, p.costPerKm, buy))}
        ${row("🛣️", "Rodou", c.km ? `${c.kmEst ? "~" : ""}${formatRacingKm(c.km)} <small>km</small>` : "--", p.km ? `${p.kmEst ? "~" : ""}${formatRacingKm(p.km)} km` : "--", fuelDeltaChip(c.km, p.km, ""))}
      </div>
      <div class="rcx-cloba"><span class="rcx-cloba-face">🤡</span><span>${escapeHtml(fuelXrayLine(c, p, isNow))}</span></div>
    </section>`;
}

function fuelXrayMonth(el) {
  const now = toIsoDate().slice(0, 7);
  const next = racingAddMonths(fuelUi.xMonth || fuelStartMonth(), Number(el.dataset.d) || 0);
  fuelUi.xMonth = next > now ? now : next;
  renderFuelXray(calcRacingSummary(racingDb));
}

/* ---------------------------------------------------------------------
 * 🧾 Abastecimentos, separados por mês
 * ------------------------------------------------------------------- */
function renderFuelList(s) {
  const list = document.getElementById("fuelList");
  document.getElementById("fuelListTitle").hidden = !s.count;
  const byEnd = new Map(s.segments.map((seg) => [seg.toId, seg]));
  let month = "";
  list.innerHTML = racingSortedFuelings(racingDb).reverse().map((f) => {
    const key = f.date.slice(0, 7);
    const head = key === month ? "" : `<div class="fu-list-month"><span>${fuelMonthLabel(key)}</span><span>${formatCurrency(calcRacingMonth(racingDb, key).spent)}</span></div>`;
    month = key;
    return head + fuelRowHtml(f, byEnd.get(String(f.id)), s, "editFueling", FUEL_MONTHS_SHORT[Number(f.date.slice(5, 7)) - 1]);
  }).join("");
}

// Linha de um abastecimento (na lista e nas paradas do mês)
function fuelRowHtml(f, seg, s, action, under) {
  const fuel = racingFuel(f.fuel);
  // Verde/vermelho contra a média do MESMO combustível
  const avg = seg ? calcRacingAverage(racingSameFuel(s.segments, seg)).kml : null;
  const tags = [f.full ? "" : "não encheu", f.missed ? "🙈 pulou um antes" : "", seg && seg.tanks > 1 ? `🔗 ${seg.tanks} tanques juntos` : ""].filter(Boolean);
  return `
    <div class="toba-row fu-row" style="--rc:${fuelColor(fuel.key)}" ${action ? `role="button" tabindex="0" data-click="${action}" data-id="${escapeHtml(f.id)}"` : ""}>
      <span class="toba-row-icon is-date" title="${fuel.name}">${f.date.slice(8, 10)}<small>${under}</small></span>
      <span class="toba-row-body">
        <span class="toba-row-name">${fuel.icon} ${formatRacingLiters(f.liters)} L <em>${formatRacingPrice(f.price)}</em></span>
        <span class="toba-row-sub">${!f.odoEst ? `${formatRacingKm(f.odometer)} km no painel` : s.avgKml && f.odometer ? `~${formatRacingKm(f.odometer)} km, estimado` : "sem odômetro"}</span>
        ${tags.length ? `<span class="toba-row-sub is-tag">${tags.join(", ")}</span>` : ""}
        ${f.note ? `<span class="toba-row-sub">📝 ${escapeHtml(f.note)}</span>` : ""}
      </span>
      <span class="toba-row-num"><b>${f.total ? formatCurrency(f.total) : "--"}</b>${seg ? `<small class="${seg.kml >= avg * (1 - RACING_TREND_MARGIN) ? "text-green" : "text-red"}">${formatRacingKml(seg.kml)} km/l</small>` : ""}</span>
    </div>`;
}

/* ---------------------------------------------------------------------
 * 📅 Gasto no mês (v2.40, pedido do Rafa): tocar no gasto/ritmo abre as datas das
 * paradas do mês, quantos dias entre uma e outra e "1 abastecimento a cada X dias".
 * ------------------------------------------------------------------- */
function openFuelMonth(el) {
  fuelUi.sheetMonth = el.dataset.month || fuelStartMonth();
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
  const s = calcRacingSummary(racingDb);
  const byEnd = new Map(s.segments.map((seg) => [seg.toId, seg]));
  let prevDate = before[0] || "";
  const rows = byDate.map((f) => {
    const gap = prevDate && prevDate !== f.date ? racingDaysBetween(prevDate, f.date) : null;
    prevDate = f.date;
    return `${gap !== null ? `<div class="fu-gap">↓ ${formatRacingDays(gap)} depois</div>` : ""}${fuelRowHtml(f, byEnd.get(String(f.id)), s, "editFuelingFromMonth", fuelWeekday(f.date))}`;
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
 * ✍️ Folha do abastecimento
 * ------------------------------------------------------------------- */
const fuelInput = (id) => document.getElementById(id);

function renderFuelTypeChips(selected) {
  fuelInput("fuelType").value = selected;
  fuelInput("fuelTypeChips").innerHTML = RACING_FUELS.map((f) => `
    <button type="button" class="fu-type" style="--rc:${fuelColor(f.key)}" data-click="pickFuelType" data-fuel="${f.key}" aria-pressed="${f.key === selected}">${f.icon} ${f.name}</button>`).join("");
}

function openFuelSheet(fueling = null) {
  const last = racingSortedFuelings(racingDb).pop();
  const f = fueling || {};
  fuelInput("fuelSheetTitle").textContent = fueling ? "✏️ Editar abastecimento" : "⛽ Abastecimento";
  fuelInput("fuelId").value = f.id || "";
  fuelInput("fuelDate").value = f.date || toIsoDate();
  fuelInput("fuelDate").max = toIsoDate();
  fuelInput("fuelOdometer").value = f.odometer ? String(Math.round(racingNum(f.odometer))) : "";
  fuelInput("fuelLiters").value = f.liters ? formatDec2(racingNum(f.liters)) : "";
  fuelInput("fuelPrice").value = racingNum(f.price) > 0 ? racingNum(f.price).toFixed(3).replace(".", ",") : "";
  fuelInput("fuelTotal").value = racingNum(f.total) > 0 ? formatMoneyInput(f.total) : "";
  document.querySelectorAll("#fuelSheet [data-calc]").forEach((el) => {
    if (el.value) el.dataset.user = "1";
    else delete el.dataset.user;
  });
  renderFuelTypeChips(f.fuel || (last && last.fuel) || RACING_FUELS[0].key);
  fuelInput("fuelFull").checked = f.full !== false;
  fuelInput("fuelMissed").checked = !!f.missed;
  fuelInput("fuelNote").value = f.note || "";
  fuelInput("deleteFuelBtn").hidden = !fueling;
  fuelInput("fuelPasteOpen").hidden = !!fueling;
  updateFuelHints();
  openTobaModal("fuelSheet");
}

function readFuelNumber(field) {
  if (field === "total") return getMoney("fuelTotal");
  return parseTobaDecimal(fuelInput(field === "liters" ? "fuelLiters" : "fuelPrice").value) || 0;
}

function writeFuelNumber(field, value) {
  if (field === "total") fuelInput("fuelTotal").value = formatMoneyInput(Math.round(value * 100) / 100);
  else if (field === "price") fuelInput("fuelPrice").value = value.toFixed(3).replace(".", ",");
  else fuelInput("fuelLiters").value = value.toFixed(2).replace(".", ",");
}

// Preencheu 2 dos 3 (total, litros, preço)? O Toba calcula o que falta.
function onFuelCalcInput(el) {
  if (el.value.trim()) el.dataset.user = "1";
  else delete el.dataset.user;
  const fields = [...document.querySelectorAll("#fuelSheet [data-calc]")];
  const target = fields.find((f) => !f.dataset.user);
  if (target && fields.filter((f) => f.dataset.user).length === 2) solveFuel(target.dataset.calc);
  updateFuelHints();
}

function solveFuel(field) {
  const [liters, price, total] = [readFuelNumber("liters"), readFuelNumber("price"), readFuelNumber("total")];
  if (field === "total" && liters && price) writeFuelNumber("total", liters * price);
  if (field === "price" && liters && total) writeFuelNumber("price", total / liters);
  if (field === "liters" && price && total) writeFuelNumber("liters", total / price);
}

// Mexeu num campo com os 3 já preenchidos e a conta não fecha mais? Acerta o outro lado (os litros ficam quietos)
function settleFuelCalc(el) {
  const [liters, price, total] = [readFuelNumber("liters"), readFuelNumber("price"), readFuelNumber("total")];
  if (!liters || !price || !total || Math.abs(liters * price - total) <= Math.max(0.05, total * 0.005)) return;
  solveFuel(el.dataset.calc === "total" ? "price" : "total");
  updateFuelHints();
}

function readFuelForm() {
  const liters = readFuelNumber("liters");
  let price = readFuelNumber("price");
  let total = readFuelNumber("total");
  if (!total && price) total = Math.round(liters * price * 100) / 100;
  if (!price && total && liters) price = Math.round((total / liters) * 1000) / 1000;
  return {
    date: fuelInput("fuelDate").value || toIsoDate(),
    odometer: parseInt(fuelInput("fuelOdometer").value, 10) || null,
    liters,
    price: price || null,
    total: total || null,
    fuel: fuelInput("fuelType").value || RACING_FUELS[0].key,
    full: fuelInput("fuelFull").checked,
    missed: fuelInput("fuelMissed").checked,
    note: fuelInput("fuelNote").value.trim(),
  };
}

// Embaixo do odômetro: último anotado, palpite de quem digitou só o final e quanto rodou.
// Embaixo do tanque: o km/l que vai dar, antes de salvar.
function updateFuelHints() {
  const id = fuelInput("fuelId").value;
  const data = readFuelForm();
  const { prev, last } = racingNeighbors(racingDb, data.odometer || Infinity, id);
  const newest = racingSortedFuelings(racingDb).pop();
  // Tem tanque sem odômetro no fim? O painel já andou: o palpite parte do estimado mais um tanque
  const expect = newest && newest.odoEst ? newest.odometer + racingNum(newest.liters) * (calcRacingSummary(racingDb).avgKml || 0) : 0;
  const guess = !id && last ? racingOdoGuess(fuelInput("fuelOdometer").value, last.odometer, expect) : null;
  const chip = fuelInput("fuelOdoGuess");
  chip.hidden = !guess;
  if (guess) {
    chip.dataset.km = guess;
    chip.textContent = `É ${formatRacingKm(guess)}?`;
  }
  const ref = data.odometer && prev ? prev : last;
  fuelInput("fuelOdoHint").innerHTML = !ref
    ? "Os km totais que aparecem no painel."
    : data.odometer > racingNum(ref.odometer)
      ? `Rodou <b>${formatRacingKm(data.odometer - racingNum(ref.odometer))} km</b> desde ${isoToBrDate(ref.date).slice(0, 5)}`
      : `Último anotado: <b>${formatRacingKm(ref.odometer)} km</b>`;
  const seg = data.odometer && data.liters && !guess ? racingPreviewSegment(racingDb, data, id) : null;
  fuelInput("fuelPreview").innerHTML = seg ? `🏁 ${seg.tanks > 1 ? `Os ${seg.tanks} juntos dão` : "Esse tanque dá"} <b>${formatRacingKml(seg.kml)} km/l</b>` : "";
}

function useOdoGuess(el) {
  fuelInput("fuelOdometer").value = el.dataset.km;
  updateFuelHints();
  fuelInput("fuelTotal").focus();
}

async function saveFueling() {
  const id = fuelInput("fuelId").value;
  const data = readFuelForm();
  const stop = (text, title, icon) => showPageMessage(text, { title, icon });
  if (!data.liters) return stop("Quantos litros entraram? Tá na bomba ou no cupom. Com o total e o preço o Toba também descobre.", "Faltaram os litros", "⛽");
  if (data.date > toIsoDate()) return stop("Essa data ainda não chegou. Confere?", "Voltou do futuro?", "🕰️");
  const old = racingDb.fuelings.find((f) => String(f.id) === String(id));
  // v3.09: esqueceu de olhar o painel? Dá pra anotar assim mesmo
  if (!data.odometer && !(old && !racingNum(old.odometer))
    && !(await showPageMessage("Sem ele esse tanque não ganha km/l só dele, mas os litros entram na conta do próximo tanque cheio com odômetro. Se der pra olhar o painel, é melhor.", { title: "Faltou o odômetro", icon: "📍", confirm: true, danger: false, confirmLabel: "Salvar sem ele", cancelLabel: "Vou olhar" }))) return;
  const ref = racingOdoClash(racingDb, data, id);
  if (ref && racingNum(ref.odometer) === data.odometer) return stop(`Já tem um abastecimento com ${formatRacingKm(data.odometer)} km (${isoToBrDate(ref.date)}). Confere o odômetro?`, "Odômetro repetido", "📍");
  if (ref) return stop(`O odômetro não bate com a data: em ${isoToBrDate(ref.date)} o carro marcava ${formatRacingKm(ref.odometer)} km. Confere a data ou os km?`, "Viagem no tempo?", "🕰️");
  const doubts = racingFuelingDoubts(racingDb, data, id);
  if (doubts.length && !(await showPageMessage(`${doubts.join(" ")} É isso mesmo?`, { title: "Confere pra mim?", icon: "🤨", confirm: true, danger: false, confirmLabel: "É isso", cancelLabel: "Corrigir" }))) return;
  const before = calcRacingSummary(racingDb).segments.length;
  const saved = racingCommit(() => {
    const existing = racingDb.fuelings.find((f) => String(f.id) === String(id));
    if (existing) Object.assign(existing, data);
    else racingDb.fuelings.push({ id: racingNewId("f"), ...data, createdAt: Date.now() });
  }, { silent: true });
  if (!saved) return; // a folha fica aberta com tudo que foi digitado
  hideFuelUndo();
  closeTobaModal("fuelSheet");
  renderFuelScreen();
  // Conquistas da pista no Perfil na hora (toba-player.js nesta página desde v1.56)
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "racing" });
  tobaSaved();
  if (id) return;
  // Subiu pro painel: dá pra ver o ponteiro andar e o tanque encher antes de perguntar do Bank
  scrollTo({ top: 0, behavior: fuelCalm() ? "auto" : "smooth" });
  setTimeout(() => offerFuelToBank(data), calcRacingSummary(racingDb).segments.length > before ? 2000 : 900);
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

// Apaga na hora e deixa o "Desfazer" por uns segundos.
let undoFueling = null;
let undoFuelTimer = null;

function deleteFueling() {
  const item = racingDb.fuelings.find((f) => String(f.id) === fuelInput("fuelId").value);
  if (!item || !racingCommit(() => { racingDb.fuelings = racingDb.fuelings.filter((f) => f !== item); }, { silent: true })) return;
  closeTobaModal("fuelSheet");
  renderFuelScreen();
  undoFueling = item;
  fuelInput("undoText").textContent = `Apagou o tanque de ${isoToBrDate(item.date).slice(0, 5)}`;
  fuelInput("undoBar").hidden = false;
  clearTimeout(undoFuelTimer);
  undoFuelTimer = setTimeout(hideFuelUndo, 7000);
}

function hideFuelUndo() {
  clearTimeout(undoFuelTimer);
  undoFueling = null;
  fuelInput("undoBar").hidden = true;
}

function undoDeleteFueling() {
  const item = undoFueling;
  if (!item || !racingCommit(() => racingDb.fuelings.push(item), { silent: true })) return;
  hideFuelUndo();
  renderFuelScreen();
  tobaSaved("Voltou ✓");
}

function onRacingDataReplaced() {
  hideFuelUndo();
  renderFuelScreen();
}

tobaActions({
  newFueling: () => openFuelSheet(),
  editFueling: (el) => openFuelSheet(racingDb.fuelings.find((f) => String(f.id) === el.dataset.id)),
  saveFueling,
  deleteFueling,
  undoDeleteFueling,
  pickFuelType: (el) => {
    renderFuelTypeChips(el.dataset.fuel);
    document.querySelector(`.fu-type[data-fuel="${el.dataset.fuel}"]`).focus({ preventScroll: true });
  },
  updateFuelHints,
  useOdoGuess,
  pickFuelPoint,
  fuelXrayMonth,
  pickFuelChart,
  openFuelMonth,
  fuelSheetMonthGo,
  editFuelingFromMonth,
});

// Depois das máscaras (elas formatam o campo no mesmo "input"), por isso o setTimeout
document.querySelectorAll("#fuelSheet [data-calc]").forEach((el) => {
  el.addEventListener("input", () => setTimeout(() => onFuelCalcInput(el), 0));
  el.addEventListener("change", () => settleFuelCalc(el));
});
fuelInput("fuelOdometer").addEventListener("input", () => setTimeout(updateFuelHints, 0));
document.querySelectorAll("#fuelDuel input").forEach((el) => {
  el.addEventListener("input", () => setTimeout(() => onDuelInput(el), 0));
  // Tocou: some o preço velho pra digitar o da bomba. Saiu sem digitar: ele volta.
  el.addEventListener("focus", () => {
    if (el.value) el.placeholder = el.value;
    el.value = "";
  });
  el.addEventListener("blur", () => {
    if (!el.value && el.placeholder !== "0,00") el.value = el.placeholder;
    decideDuel();
  });
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  readFuelDrive();
  renderFuelScreen();
});

initTobaDecimalMasks();
readFuelDrive();
renderFuelScreen();
// Atalho do hub/portal: ?add=1 já abre a folha
if (new URLSearchParams(location.search).get("add") === "1") openFuelSheet();
