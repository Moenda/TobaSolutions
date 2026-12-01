/* =====================================================================
 * Toba Racing · hub repaginado (v2.40)
 * Desenha o 🩻 Raio-X do mês, o card 🛠️ Correções e Customizações e as análises
 * (🚦 trânsito, 🏆 rotas, 📸 radares/limites, 💸 custo por km, 🔥 sequência e conquistas).
 * Contas em racing-stats.js (só leitura). Lê o TOBA_DRIVE_DB pelo driveHubRead()
 * (racing-drive.js) e o TOBA_RACING_DB pelo racingDb (racing-core.js). Não grava nada.
 * ===================================================================== */

const rcx = {
  month: "", // "AAAA-MM" do Raio-X ("" = mês de agora)
  period: "90", // id de RCX_PERIODS das análises (só na memória)
  openRoute: "",
};

function rcxDrive() {
  const got = driveHubRead();
  return got ? got.db : { favorites: [], trips: [] };
}

function rcxMonthName(key) {
  return driveHubMonthLabel(key, true);
}

// Chip ▲▼ contra o mês passado. better: "up" (mais é melhor), "down" (menos é melhor), "" (neutro)
function rcxDeltaChip(cur, prev, better = "up") {
  if (!prev && !cur) return '<span class="rcx-delta">=</span>';
  if (!cur) return '<span class="rcx-delta">·</span>';
  if (!prev) return '<span class="rcx-delta is-new">novo</span>';
  const d = cur / prev - 1;
  if (Math.abs(d) < 0.02) return '<span class="rcx-delta">=</span>';
  const up = d > 0;
  const good = better === "" ? "" : (up === (better === "up") ? " is-good" : " is-bad");
  return `<span class="rcx-delta${good}">${up ? "▲" : "▼"} ${Math.min(999, Math.round(Math.abs(d) * 100))}%</span>`;
}

function rcxRow(icon, label, value, chip, prevText) {
  return `
    <div class="rcx-row">
      <span class="rcx-row-label">${icon} ${label}</span>
      <span class="rcx-row-value">${value}</span>
      <span class="rcx-row-cmp">${chip}<small>${prevText}</small></span>
    </div>`;
}

function rcxHelpBtn(topic) {
  return `<button type="button" class="rcx-help" data-click="openRacingHelp" data-topic="${topic}" aria-label="Como funciona">❔</button>`;
}

/* ---------------------------------------------------------------------
 * 🩻 Raio-X do mês
 * ------------------------------------------------------------------- */
// Mês de agora ainda sem viagem nem abastecimento (dia 1, por exemplo)? Abre no mês passado.
function rcxDefaultMonth() {
  const now = toIsoDate().slice(0, 7);
  const db = rcxDrive();
  const has = (db.trips || []).some((t) => t && String(t.date || "").startsWith(now))
    || (racingDb.fuelings || []).some((f) => f && String(f.date || "").startsWith(now));
  return has ? now : racingAddMonths(now, -1);
}

function renderRacingXray() {
  const box = document.getElementById("rcxBox");
  const now = toIsoDate().slice(0, 7);
  if (!rcx.month) rcx.month = rcxDefaultMonth();
  const month = rcx.month;
  const x = calcRacingXray(rcxDrive(), racingDb, month);
  const c = x.cur;
  const p = x.prev;
  const prevName = DRIVE_HUB_MONTHS[Number(x.prevKey.slice(5, 7)) - 1];
  const firstMonth = [x.first, racingSortedFuelings(racingDb)[0]?.date.slice(0, 7) || ""].filter(Boolean).sort()[0] || now;
  const canBack = month > firstMonth;
  const canFwd = month < now;
  const km = (v) => `${driveHubKmText(v)} <small>km</small>`;
  const dur = (s) => (s >= 60 ? driveFormatDuration(s) : "--");
  const money = (v) => (v ? formatCurrency(v) : "--");
  const rows = [
    rcxRow("🛣️", "Km", km(c.km), rcxDeltaChip(c.km, p.km, ""), `${driveHubKmText(p.km)} km`),
    rcxRow("🧭", "Viagens", String(c.trips), rcxDeltaChip(c.trips, p.trips, ""), String(p.trips)),
    rcxRow("⏱️", "Ao volante", dur(c.secs), rcxDeltaChip(c.secs, p.secs, ""), dur(p.secs)),
    rcxRow("⚡", "Média", c.kmh ? `${Math.round(c.kmh)} <small>km/h</small>` : "--", rcxDeltaChip(c.kmh, p.kmh, "up"), p.kmh ? `${Math.round(p.kmh)} km/h` : "--"),
    rcxRow("🚦", "No trânsito", c.lostS >= 60 ? driveFormatDuration(c.lostS) : "0 min", rcxDeltaChip(c.lostS, p.lostS, "down"), p.lostS >= 60 ? driveFormatDuration(p.lostS) : "0 min"),
    rcxRow("⛽", "Combustível", money(x.fuelCur.spent), rcxDeltaChip(x.fuelCur.spent, x.fuelPrev.spent, "down"), money(x.fuelPrev.spent)),
    rcxRow("🏁", "km/l", x.fuelCur.kml ? formatRacingKml(x.fuelCur.kml) : "--", x.fuelCur.kml && x.fuelPrev.kml ? rcxDeltaChip(x.fuelCur.kml, x.fuelPrev.kml, "up") : '<span class="rcx-delta">·</span>', x.fuelPrev.kml ? formatRacingKml(x.fuelPrev.kml) : "--"),
    rcxRow("📸", "Radares", String(c.radars), rcxDeltaChip(c.radars, p.radars, ""), String(p.radars)),
  ].join("");
  const costLine = x.cost && c.km
    ? `<div class="rcx-cost">💸 As viagens do Toba saíram <b>~${formatCurrency(x.driveCost)}</b> de combustível <small>(${formatCurrency(x.cost.value)} por km)</small></div>`
    : "";
  box.innerHTML = `
    <section class="rcx-card" aria-label="Raio-X do mês">
      <div class="rcx-top">
        <span class="rcx-title">🩻 Raio-X do mês</span>
        ${rcxHelpBtn("xray")}
      </div>
      <div class="rcx-nav">
        <button type="button" class="rcx-nav-btn" data-click="racingXrayMonth" data-d="-1" ${canBack ? "" : "disabled"} aria-label="Mês anterior">‹</button>
        <span class="rcx-nav-month">${escapeHtml(rcxMonthName(month))}</span>
        <button type="button" class="rcx-nav-btn" data-click="racingXrayMonth" data-d="1" ${canFwd ? "" : "disabled"} aria-label="Próximo mês">›</button>
      </div>
      <div class="rcx-hero">
        <span class="rcx-hero-value">${driveHubKmText(c.km)}</span><span class="rcx-hero-unit">km</span>
      </div>
      <div class="rcx-hero-sub">${c.trips} ${c.trips === 1 ? "viagem" : "viagens"} em ${c.days} ${c.days === 1 ? "dia" : "dias"}${c.arrived ? ` · 🏁 ${c.arrived} ${c.arrived === 1 ? "chegada" : "chegadas"}` : ""}</div>
      <div class="rcx-vs">vs ${prevName}${x.isNow ? ` até o dia ${x.upToDay}` : ""}</div>
      <div class="rcx-rows">${rows}</div>
      ${costLine}
      <div class="rcx-cloba"><span class="rcx-cloba-face">🤡</span><span>${escapeHtml(x.line)}</span></div>
    </section>`;
}

function racingXrayMonth(el) {
  const now = toIsoDate().slice(0, 7);
  const next = racingAddMonths(rcx.month || now, Number(el.dataset.d) || 0);
  rcx.month = next >= now ? now : next;
  renderRacingXray();
}

/* ---------------------------------------------------------------------
 * 🛠️ Correções e Customizações (card fixo; abre a folha do Toba Drive)
 * ------------------------------------------------------------------- */
function renderRacingTools() {
  const db = rcxDrive();
  const r = calcRacingRadars(db, []);
  const prefs = (() => {
    try {
      return JSON.parse(localStorage.getItem("toba_drive_prefs") || "{}") || {};
    } catch (err) {
      return {};
    }
  })();
  const veh = typeof driveVehicle === "function" ? driveVehicle(prefs.vehicle) : null;
  const tile = (tool, icon, title, sub, badge = 0) => `
    <a class="rcx-tool" href="TobaDrive/TobaDrive.html?tools=${tool}">
      <span class="rcx-tool-ic">${icon}${badge ? `<i class="rcx-tool-badge">${badge}</i>` : ""}</span>
      <b>${title}</b>
      <small>${sub}</small>
    </a>`;
  document.getElementById("rcxTools").innerHTML = `
    <section class="rcx-block rcx-tools-card">
      <div class="rcx-block-head">
        <a class="rcx-block-title" href="TobaDrive/TobaDrive.html?tools=1">🛠️ Correções e Customizações</a>
        ${rcxHelpBtn("tools")}
      </div>
      <div class="rcx-tools">
        ${tile("style", "🎨", "Carango", veh ? `${escapeHtml(veh.icon)} ${escapeHtml(veh.name)}` : "e velocímetro")}
        ${tile("fixes", "✏", "Limites", r.limitFixes ? `${r.limitFixes} ${r.limitFixes === 1 ? "trecho" : "trechos"}` : "corrigir placa")}
        ${tile("radar", "📸", "Radares", r.radarAdd || r.radarDel ? `${r.radarAdd} 📸 · ${r.radarDel} 🚫` : "marcar no mapa")}
        ${tile("reports", "📍", "Do carro", r.reports ? "pra conferir" : "nada pendente", r.reports)}
      </div>
    </section>`;
}

/* ---------------------------------------------------------------------
 * 📊 Análises (período: 30 dias / 90 dias / tudo)
 * ------------------------------------------------------------------- */
function renderRacingPeriod() {
  document.getElementById("rcxPeriod").innerHTML = RCX_PERIODS.map((p) =>
    `<button type="button" class="chip-btn rc-pick${rcx.period === p.id ? " is-on" : ""}" data-click="pickRacingPeriod" data-p="${p.id}">${p.label}</button>`).join("");
}

function pickRacingPeriod(el) {
  rcx.period = el.dataset.p;
  rcx.openRoute = "";
  renderRacingAnalysis();
}

function rcxBars(items, opts = {}) {
  const max = Math.max(...items.map((i) => i.v), 0) || 1;
  return `<div class="rcx-bars${opts.cls ? ` ${opts.cls}` : ""}">${items.map((i) => `
    <span class="rcx-bar${i.hot ? " is-hot" : ""}${i.cool ? " is-cool" : ""}${i.n ? "" : " is-empty"}">
      <small class="rcx-bar-val">${i.n ? i.text : ""}</small>
      <span class="rcx-bar-track"><i style="height:${i.n ? Math.max(4, Math.round((i.v / max) * 100)) : 0}%"></i></span>
      <small class="rcx-bar-lbl">${i.label}</small>
    </span>`).join("")}</div>`;
}

function renderRacingTraffic(trips, lostMap) {
  const t = calcRacingTraffic(trips, lostMap);
  const box = document.getElementById("rcxTraffic");
  const head = `<div class="rcx-block-head"><span class="rcx-block-title">🚦 Trânsito</span>${rcxHelpBtn("traffic")}</div>`;
  if (t.n < 3) {
    box.innerHTML = `<section class="rcx-block">${head}${tobaEmpty("🚦", "Pouca viagem pra julgar", "Com umas 3 viagens de 2 min+ nesse período o Cloba já diz onde você perde tempo.", { compact: true })}</section>`;
    return;
  }
  const hot = t.worstHour ? t.worstHour.id : "";
  const cool = t.bestHour && t.bestHour !== t.worstHour ? t.bestHour.id : "";
  const hours = rcxBars(t.hours.map((h) => ({
    label: h.label, n: h.n, v: h.lostPct, text: `${Math.round(h.lostPct * 100)}%`, hot: h.id === hot, cool: h.id === cool,
  })));
  const lines = [];
  if (t.worstHour) lines.push(`<div class="rcx-line"><b>😤 Pior horário</b><span>saindo ${t.worstHour.name}: ${Math.round(t.worstHour.lostPct * 100)}% da viagem é trânsito</span></div>`);
  if (t.bestHour && t.bestHour !== t.worstHour) lines.push(`<div class="rcx-line"><b>😎 Melhor horário</b><span>saindo ${t.bestHour.name}: ${Math.round(t.bestHour.lostPct * 100)}%</span></div>`);
  if (t.worstDay) lines.push(`<div class="rcx-line"><b>📅 Pior dia</b><span>${t.worstDay.name}: perde ~${driveFormatDuration(t.worstDay.lostAvg)} por viagem</span></div>`);
  if (t.worstTrip) lines.push(`<div class="rcx-line"><b>🐌 Pior viagem</b><span>${escapeHtml(t.worstTrip.trip.name || "Destino")} em ${isoToBrDate(t.worstTrip.trip.date).slice(0, 5)}: ${driveFormatDuration(t.worstTrip.lost)} parado</span></div>`);
  box.innerHTML = `
    <section class="rcx-block">
      ${head}
      <div class="rcx-big"><span class="rcx-big-value text-red">${t.lostS >= 60 ? driveFormatDuration(t.lostS) : "0 min"}</span><span class="rcx-big-sub">perdidos no trânsito em ${t.n} ${t.n === 1 ? "viagem" : "viagens"}</span></div>
      <div class="rcx-pills">
        <span class="rcx-pill">${Math.round(t.pct * 100)}% do tempo ao volante</span>
        <span class="rcx-pill">~${driveFormatDuration(t.perTrip)} por viagem</span>
      </div>
      <div class="rcx-sub-title">Quanto da viagem é trânsito, pela hora que saiu</div>
      ${hours}
      <div class="rcx-lines">${lines.join("")}</div>
    </section>`;
}

function renderRacingRoutes(trips, cost) {
  const box = document.getElementById("rcxRoutes");
  const routes = calcRacingRoutes(trips, rcxDrive().favorites).filter((r) => r.count >= 2).slice(0, 5);
  const head = `<div class="rcx-block-head"><span class="rcx-block-title">🏆 Top rotas</span>${rcxHelpBtn("routes")}</div>`;
  if (!routes.length) {
    box.innerHTML = `<section class="rcx-block">${head}${tobaEmpty("🗺️", "Nenhuma rota repetida", "Foi pro mesmo lugar 2 vezes nesse período? Ela aparece aqui com tempo médio e recorde.", { compact: true })}</section>`;
    return;
  }
  const maxCount = routes[0].count;
  box.innerHTML = `
    <section class="rcx-block">
      ${head}
      <div class="rcx-routes">${routes.map((r, i) => {
        const open = rcx.openRoute === r.key;
        const sub = [
          `${r.count}×`,
          r.avgS ? `⏱️ ${driveFormatDuration(r.avgS)} em média` : "",
          `${driveHubKmText(r.avgKm)} km`,
        ].filter(Boolean).join(" · ");
        let more = "";
        if (open) {
          const days = [1, 2, 3, 4, 5, 6, 0].map((d) => {
            const hit = r.days.find((x) => x.day === d);
            return { label: RCX_WEEK[d], n: hit ? hit.n : 0, v: hit ? hit.avg : 0, text: hit ? `${Math.round(hit.avg / 60)}′` : "", hot: r.worstDay && hit === r.worstDay, cool: r.bestDay && hit === r.bestDay };
          });
          more = `
            <div class="rcx-route-more">
              <div class="rcx-lines">
                ${r.best ? `<div class="rcx-line"><b>🥇 Recorde</b><span>${driveFormatDuration(r.best.s)} em ${isoToBrDate(r.best.date).slice(0, 5)}, saindo ${driveFormatClock(r.best.at)}</span></div>` : ""}
                ${r.worst ? `<div class="rcx-line"><b>🐢 Pior vez</b><span>${driveFormatDuration(r.worst.s)} em ${isoToBrDate(r.worst.date).slice(0, 5)}, saindo ${driveFormatClock(r.worst.at)}</span></div>` : ""}
                ${r.bestDay ? `<div class="rcx-line"><b>😎 Melhor dia</b><span>${RCX_WEEK_LONG[r.bestDay.day]} (${driveFormatDuration(r.bestDay.avg)} em média)</span></div>` : ""}
                ${r.worstDay ? `<div class="rcx-line"><b>😤 Pior dia</b><span>${RCX_WEEK_LONG[r.worstDay.day]} (${driveFormatDuration(r.worstDay.avg)} em média)</span></div>` : ""}
                ${cost ? `<div class="rcx-line"><b>💸 Cada ida</b><span>~${formatCurrency(r.avgKm * cost.value)} de combustível</span></div>` : ""}
              </div>
              ${r.timed >= 2 ? `<div class="rcx-sub-title">Tempo médio por dia da semana (minutos)</div>${rcxBars(days)}` : ""}
              ${r.lat !== null ? `<button type="button" class="btn btn-primary btn-sm" data-click="goRacingRoute" data-key="${escapeHtml(r.key)}">🧭 Ir de novo</button>` : ""}
            </div>`;
        }
        return `
          <div class="toba-list-item rcx-route${open ? " is-open" : ""}" role="button" tabindex="0" data-click="toggleRacingRoute" data-key="${escapeHtml(r.key)}">
            <span class="rcx-route-row">
              <span class="rcx-route-rank">${r.emoji ? escapeHtml(r.emoji) : ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"][i]}</span>
              <span class="rcx-route-text"><b>${escapeHtml(r.name)}</b><small>${sub}</small>
                <span class="rc-drive-bar"><i style="width:${Math.round((r.count / maxCount) * 100)}%"></i></span></span>
              <span class="rcx-route-go">${open ? "▾" : "›"}</span>
            </span>
            ${more}
          </div>`;
      }).join("")}</div>
    </section>`;
}

function toggleRacingRoute(el) {
  rcx.openRoute = rcx.openRoute === el.dataset.key ? "" : el.dataset.key;
  renderRacingAnalysis();
}

function goRacingRoute(el, event) {
  if (event) event.stopPropagation();
  const r = calcRacingRoutes(rcxTrips(rcxDrive()), rcxDrive().favorites).find((x) => x.key === el.dataset.key);
  if (r && r.lat !== null) driveHubGo({ lat: r.lat, lng: r.lng, name: r.name });
}

function renderRacingRadars(trips) {
  const db = rcxDrive();
  const r = calcRacingRadars(db, trips, rcxSince(rcx.period));
  const box = document.getElementById("rcxRadars");
  const pct = r.judged ? Math.round((r.clean / r.judged) * 100) : null;
  const tile = (label, value, sub) => `
    <div class="toba-stat">
      <span class="toba-stat-label">${label}</span>
      <span class="toba-stat-value">${value}</span>
      <span class="toba-stat-sub">${sub}</span>
    </div>`;
  const lines = [];
  if (r.topStreet) {
    const bits = [r.topStreet.lim ? `${r.topStreet.lim} ✏` : "", r.topStreet.radar ? `${r.topStreet.radar} 📸` : "", r.topStreet.car ? `${r.topStreet.car} 📍` : ""].filter(Boolean).join(", ");
    lines.push(`<div class="rcx-line"><b>🎯 Rua que mais pega</b><span>${escapeHtml(r.topStreet.name)} (${bits})</span></div>`);
  }
  if (r.maxTrip) lines.push(`<div class="rcx-line"><b>🏎️ Mais rápido</b><span>${r.maxKmh} km/h indo pra ${escapeHtml(r.maxTrip.name || "Destino")} em ${isoToBrDate(r.maxTrip.date).slice(0, 5)}</span></div>`);
  if (r.limitNew || r.radarNew) lines.push(`<div class="rcx-line"><b>🆕 No período</b><span>${r.limitNew} ✏ ${r.limitNew === 1 ? "limite corrigido" : "limites corrigidos"} e ${r.radarNew} 📸 ${r.radarNew === 1 ? "radar marcado" : "radares marcados"}</span></div>`);
  box.innerHTML = `
    <section class="rcx-block">
      <div class="rcx-block-head"><span class="rcx-block-title">📸 Radares e limites</span>${rcxHelpBtn("radars")}</div>
      <div class="toba-stats">
        ${tile("📸 Radares", String(r.radars), "passados no limite")}
        ${tile("😇 Viagem limpa", pct === null ? "--" : `${pct}%`, pct === null ? "precisa do modo jogo" : `${r.clean} de ${r.judged} sem estourar`)}
        ${tile("✏ Correções", String(r.limitFixes), "trechos de limite")}
        ${tile("🚫 / 📸", `${r.radarDel} / ${r.radarAdd}`, "radar tirado / marcado")}
      </div>
      ${lines.length ? `<div class="rcx-lines">${lines.join("")}</div>` : ""}
    </section>`;
}

function renderRacingCost(trips, cost) {
  const box = document.getElementById("rcxCost");
  const head = `<div class="rcx-block-head"><span class="rcx-block-title">💸 Custo por km</span>${rcxHelpBtn("cost")}</div>`;
  if (!cost) {
    box.innerHTML = `<section class="rcx-block">${head}${tobaEmpty("⛽", "Falta o combustível", "Anota 2 abastecimentos de tanque cheio no ⛽ Combustível e o Cloba cruza o R$ por km com as tuas viagens.", { compact: true })}</section>`;
    return;
  }
  const km = trips.reduce((a, t) => a + (Number(t.km) || 0), 0);
  const days = Math.max(1, trips.length ? Math.round((new Date(`${toIsoDate()}T12:00:00`) - new Date(`${(rcxSince(rcx.period) || trips[0].date)}T12:00:00`)) / 86400000) + 1 : 1);
  const perMonth = (km * cost.value * 30) / days;
  const s = calcRacingSummary(racingDb);
  box.innerHTML = `
    <section class="rcx-block">
      ${head}
      <div class="rcx-big"><span class="rcx-big-value text-racing">${formatCurrency(cost.value)}</span><span class="rcx-big-sub">por km rodado${cost.kml ? ` (${formatRacingKml(cost.kml)} km/l de média)` : " (gasto ÷ km do odômetro)"}</span></div>
      <div class="rcx-lines">
        <div class="rcx-line"><b>🧭 Viagens do Toba</b><span>${driveHubKmText(km)} km ≈ ${formatCurrency(km * cost.value)}</span></div>
        ${trips.length ? `<div class="rcx-line"><b>📅 No ritmo de agora</b><span>~${formatCurrency(perMonth)} por mês só nas viagens do Toba</span></div>` : ""}
        <div class="rcx-line"><b>🔟 10 km</b><span>${formatCurrency(cost.value * 10)}: um pão de queijo e um café</span></div>
        ${s.rangeKm ? `<div class="rcx-line"><b>⛽ Tanque cheio</b><span>${formatCurrency(s.rangeKm * cost.value)} pra rodar ~${formatRacingKm(s.rangeKm)} km</span></div>` : ""}
      </div>
    </section>`;
}

function renderRacingStreak(allTrips) {
  const box = document.getElementById("rcxStreak");
  const st = calcRacingStreak(allTrips);
  let ach = [];
  let got = 0;
  let total = 0;
  try {
    if (typeof computePlayer === "function") {
      const list = computePlayer().achievements.filter((a) => a.cat === "pista");
      total = list.length;
      got = list.filter((a) => a.unlocked).length;
      ach = list.filter((a) => !a.unlocked).sort((a, b) => b.progress - a.progress).slice(0, 3);
    }
  } catch (err) {
    console.error("Conquistas da pista", err);
  }
  const num = (v) => Math.round(v).toLocaleString("pt-BR");
  box.innerHTML = `
    <section class="rcx-block">
      <div class="rcx-block-head"><span class="rcx-block-title">🔥 Sequência e conquistas</span>${rcxHelpBtn("streak")}</div>
      <div class="toba-stats">
        <div class="toba-stat"><span class="toba-stat-label">🔥 Sequência</span><span class="toba-stat-value">${st.weeks} <small>${st.weeks === 1 ? "semana" : "semanas"}</small></span><span class="toba-stat-sub">${st.pending ? "roda essa semana pra não zerar" : st.weeks ? "seguidas com o carro na rua" : "bora começar"}</span></div>
        <div class="toba-stat"><span class="toba-stat-label">🏆 Recorde</span><span class="toba-stat-value">${st.best} <small>${st.best === 1 ? "semana" : "semanas"}</small></span><span class="toba-stat-sub">${st.monthDays} ${st.monthDays === 1 ? "dia" : "dias"} no volante esse mês</span></div>
      </div>
      ${total ? `
        <div class="rcx-sub-title">🏁 Conquistas da Pista: ${got} de ${total}</div>
        <div class="rcx-ach">${ach.map((a) => `
          <div class="rcx-ach-row">
            <span class="rcx-ach-ic">${a.icon}</span>
            <span class="rcx-ach-text"><b>${escapeHtml(a.name)}</b><small>${escapeHtml(a.hint)}</small>
              <span class="rc-drive-bar"><i style="width:${Math.round(a.progress * 100)}%"></i></span></span>
            <span class="rcx-ach-num">${num(a.value)}<small>/${num(a.goal)}</small></span>
          </div>`).join("")}</div>
        <a class="btn btn-outline btn-sm rcx-rpg-btn" href="../Toba-Perfil.html">🗡️ Ver álbum e Toba RPG no Perfil</a>` : ""}
    </section>`;
}

function renderRacingAnalysis() {
  renderRacingPeriod();
  const all = rcxTrips(rcxDrive());
  const trips = rcxPeriodTrips(all, rcx.period);
  const lostMap = calcRacingLostMap(all, calcRacingRoutes(all, rcxDrive().favorites));
  const cost = calcRacingCostPerKm(racingDb);
  renderRacingTraffic(trips, lostMap);
  renderRacingRoutes(trips, cost);
  renderRacingRadars(trips);
  renderRacingCost(trips, cost);
  renderRacingStreak(all);
}

function renderRacingHubAll() {
  renderRacingXray();
  renderRacingTools();
  renderRacingAnalysis();
}

/* ---------------------------------------------------------------------
 * ❔ Ajuda: uma ideia por linha, rótulo em negrito
 * ------------------------------------------------------------------- */
const RACING_HUB_HELP = {
  xray: ["🩻 Raio-X do mês", [
    ["O que é", "o mês escolhido contra o mês anterior, juntando o 🧭 Toba Drive com o ⛽ Combustível."],
    ["Mês de agora", "compara só até o mesmo dia do mês passado (dia 15 contra dia 15), pra não ser covardia."],
    ["‹ ›", "anda pelos meses."],
    ["▲▼ verde", "melhorou (menos trânsito, menos gasto, mais km/l, média mais alta)."],
    ["▲▼ vermelho", "piorou."],
    ["▲▼ cinza", "não é bom nem ruim (rodar mais ou menos é contigo)."],
    ["Ao volante", "tempo dirigindo, sem o tempo parado no posto ou no mercado."],
    ["💸 Viagens do Toba", "os km das viagens vezes o R$ por km do teu combustível."],
  ]],
  traffic: ["🚦 Trânsito", [
    ["Tempo perdido", "quanto a viagem demorou a mais do que no teu ritmo livre."],
    ["Rota repetida", "o ritmo livre é o da tua viagem mais rápida pro mesmo destino (minutos por km)."],
    ["Rota nova", "o ritmo livre é o das tuas viagens mais rápidas de distância parecida."],
    ["Barrinhas", "quanto da viagem foi trânsito, pela hora que você saiu. Vermelha = a pior, verde = a melhor."],
    ["Pior dia", "o dia da semana que mais perde tempo por viagem."],
    ["Fica de fora", "viagem com menos de 2 minutos ou menos de 1 km."],
    ["Período", "os chips 30 dias / 90 dias / Tudo valem pra todas as análises."],
  ]],
  routes: ["🏆 Top rotas", [
    ["Rota", "viagens pro mesmo destino (até 200 m de diferença), saindo de onde for."],
    ["Nome", "se o destino é um ⭐ favorito, aparece o nome e o emoji dele."],
    ["Toca na rota", "abre recorde, pior vez, melhor e pior dia da semana e o custo de cada ida."],
    ["Barrinhas", "tempo médio em cada dia da semana. Verde = o mais rápido, vermelha = o mais lento."],
    ["Aparece", "rota com 2 viagens ou mais no período."],
  ]],
  radars: ["📸 Radares e limites", [
    ["📸 Radares", "radares que você passou navegando com o modo jogo, dentro do limite."],
    ["😇 Viagem limpa", "viagem sem estourar o limite (velocímetro vermelho por 4 s seguidos)."],
    ["✏ Correções", "trechos de limite que você corrigiu (valem aqui e no Android Auto)."],
    ["🚫 / 📸", "radares que você disse que não existem e radares que marcou."],
    ["🎯 Rua que mais pega", "a rua com mais correção ✏, radar 📸/🚫 e 📍 do carro somados."],
    ["Mexer", "no card 🛠️ Correções e Customizações, aqui em cima."],
  ]],
  cost: ["💸 Custo por km", [
    ["De onde vem", "tudo que pagou nos tanques medidos dividido pelos km deles (tanque cheio a cheio)."],
    ["Sem tanque medido", "o gasto dos últimos 3 meses dividido pelos km do odômetro."],
    ["Viagens do Toba", "km das viagens do período vezes esse R$ por km."],
    ["No ritmo de agora", "o mesmo, esticado pra 30 dias."],
    ["Fica de fora", "o que rodou sem o Toba Drive aberto (o odômetro do ⛽ pega tudo)."],
  ]],
  streak: ["🔥 Sequência e conquistas", [
    ["Sequência", "semanas seguidas (segunda a domingo) com pelo menos 1 viagem no Toba Drive."],
    ["Semana de agora", "ainda sem viagem não zera: vale até domingo."],
    ["Conquistas", "as 3 da 🏁 Pista mais perto de destravar, com a barrinha do quanto falta."],
    ["Toba RPG", "as conquistas dão XP no Perfil e aparecem no álbum, junto do 🗡️ Toba RPG."],
  ]],
  tools: ["🛠️ Correções e Customizações", [
    ["🎨 Carango", "troca o carrinho e o velocímetro do mapa."],
    ["✏ Limites", "corrige a placa de velocidade de um trecho."],
    ["📸 Radares", "marca radar novo ou tira um que não existe, no mapa."],
    ["📍 Do carro", "o que você marcou no 🚘 Android Auto pra conferir com calma."],
    ["Vale onde", "no celular e no Android Auto."],
  ]],
};

function racingHelpHtml(lines) {
  return lines.map(([label, text]) => `<p class="rcx-help-line"><b>${label}</b>: ${text}</p>`).join("");
}

function openRacingHelp(el) {
  const h = RACING_HUB_HELP[el.dataset.topic];
  if (!h) return;
  document.getElementById("rcxHelpTitle").textContent = h[0];
  document.getElementById("rcxHelpText").innerHTML = racingHelpHtml(h[1]);
  openTobaModal("rcxHelpSheet");
}

// Apagou, juntou ou separou viagem nas folhas do racing-drive.js (que só chamam o
// renderDriveHub): o Raio-X e as análises se acertam junto.
const rcxBaseDriveHub = renderDriveHub;
// eslint-disable-next-line no-func-assign
renderDriveHub = function renderDriveHubAndStats() {
  rcxBaseDriveHub();
  renderRacingHubAll();
};

tobaActions({
  racingXrayMonth,
  pickRacingPeriod,
  toggleRacingRoute,
  goRacingRoute,
  openRacingHelp,
});
