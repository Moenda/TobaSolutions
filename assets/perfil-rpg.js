/* =====================================================================
 * 🗡️ Toba RPG (v2.23) · telona do Perfil (Toba-Perfil.html)
 * Abas Ficha / Boss / Diário + explosão do boss derrotado + Cemitério.
 * Cálculo em assets/toba-rpg.js (calcRpg, só leitura); desenhos em rpg-art.js.
 * Grava SÓ playerDb.rpg.seenBoss (pra explosão passar uma vez por boss).
 * Animação só enquanto está na tela: nada roda escondido (celular não esquenta).
 * ===================================================================== */
let rpgOpen = false;
let rpgTab = "ficha";
let rpgCache = null; // { state, data }

function rpgData(state) {
  if (rpgCache && rpgCache.state === state) return rpgCache.data;
  let data = null;
  try {
    data = calcRpg(state.today);
  } catch (err) {
    console.error("Toba RPG: erro no cálculo", err);
  }
  rpgCache = { state, data };
  return data;
}

function rpgBossPending(data) {
  const cur = data && data.current;
  if (!cur || !cur.defeated) return false;
  const seen = playerDb.rpg && playerDb.rpg.seenBoss;
  return seen !== cur.monday;
}

// Botão no card do Perfil (embaixo do 🎉 Temporada)
function renderProfileRpgButton(state) {
  const data = rpgData(state);
  const cur = data && data.current;
  const pending = rpgBossPending(data);
  const live = cur && cur.status === "live";
  const icon = data ? RPG_CLASSES[data.classId].icon : "🗡️";
  return `<button type="button" class="pf-rpg-btn${pending ? " is-loot" : ""}" data-click="openRpg" aria-label="Toba RPG">
      <span class="pf-rpg-btn-icon">${icon}</span><span>RPG</span>${pending ? `<i class="pf-rpg-dot is-loot" aria-hidden="true">!</i>` : live ? `<i class="pf-rpg-dot" aria-hidden="true"></i>` : ""}
    </button>`;
}

/* ---------------------------------------------------------------------
 * Pedaços pixel
 * ------------------------------------------------------------------- */
function rpgSegBar(ratio, color, segs = 10) {
  const full = Math.round(Math.max(0, Math.min(1, ratio)) * segs);
  return `<span class="rpg-seg" style="--c:${color}">${Array.from({ length: segs }, (_, i) => `<i class="${i < full ? "on" : ""}"></i>`).join("")}</span>`;
}

function rpgHearts(left, total) {
  return `<span class="rpg-hearts" aria-label="${left} de ${total} corações">${Array.from({ length: total }, (_, i) => `<i class="${i < left ? "on" : ""}"></i>`).join("")}</span>`;
}

function rpgNum(n) {
  return formatPlayerNumber(n);
}

// ❔ pequeno do lado de um título (v2.26: "? em tudo explicando bonito")
function rpgQ(topic, label) {
  return `<button type="button" class="rpg-q is-mini" data-click="rpgHelp" data-attr="${topic}" aria-label="${escapeHtml(label)}">?</button>`;
}

/* ---------------------------------------------------------------------
 * 📜 Ficha
 * ------------------------------------------------------------------- */
function renderRpgFicha(state, data) {
  const look = getPlayerLook(state);
  const cls = data.cls;
  const attrs = data.attrs.map((a) => {
    const up = a.level - a.before;
    return `<div class="rpg-attr">
      <span class="rpg-attr-icon">${a.icon}</span>
      <span class="rpg-attr-main">
        <span class="rpg-attr-top"><span class="rpg-attr-name">${a.name}</span>${a.today > 0 ? `<span class="rpg-chip">${"⭐".repeat(Math.min(3, a.today))} hoje</span>` : ""}${up > 0 ? `<span class="rpg-chip is-up">▲${up} na semana</span>` : ""}</span>
        ${rpgSegBar(a.ratio, a.color)}
      </span>
      <span class="rpg-attr-lv" style="color:${a.color}">${a.level}</span>
      <button type="button" class="rpg-q" data-click="rpgHelp" data-attr="${a.id}" aria-label="Como funciona ${a.name}">?</button>
    </div>`;
  }).join("");
  return `
    <section class="rpg-card rpg-stage">
      <div class="rpg-hero-wrap">${rpgHeroSvg(data.classId, "rpg-hero")}</div>
      <div class="rpg-hero-info">
        <div class="rpg-name">${escapeHtml(look.title.name)}</div>
        <div class="rpg-class">${cls.icon} ${escapeHtml(data.className)} ${rpgQ("classes", "Como a classe é escolhida")}</div>
        <div class="rpg-class-line">${escapeHtml(cls.line)}</div>
        <div class="rpg-lv-row"><span class="rpg-lv">NV ${state.level}</span><span class="rpg-power">PODER ${data.power}</span>${rpgQ("nivel", "Como o nível sobe")}</div>
        ${rpgSegBar(state.ratio, "#e3b341", 12)}
        <div class="rpg-xp">${rpgNum(state.into)}/${rpgNum(state.need)} XP</div>
      </div>
    </section>
    <div class="rpg-sub">ATRIBUTOS <small>1 a 99</small> ${rpgQ("grind", "Como os atributos sobem")}</div>
    <section class="rpg-card rpg-attrs">${attrs}</section>
    <p class="rpg-note">A classe sai do maior atributo. Tudo vem do que tu já fez nos apps: o histórico antigo conta, nada aqui muda os outros apps.</p>`;
}

/* ---------------------------------------------------------------------
 * 👹 Boss
 * ------------------------------------------------------------------- */
const RPG_WEEKDAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];

function rpgDayValue(boss, value) {
  if (boss.id === "lich") return value ? rpgFmtSleep(value) : "–";
  if (boss.id === "kraken") return value ? rpgFmt(value, 1) : "–";
  if (boss.id === "goblin") return "";
  if (!value) return "–";
  return value >= 10000 ? `${rpgFmt(value / 1000, 1)}k` : rpgFmt(value);
}

// v2.38 🔎 Tocar no dia da semana do boss = a conta daquele dia (Rafa: "clicar no dia e
// mostrar a matemática e de onde vem"). Mesmo modal do ❔, uma ideia por linha.
function rpgDayInfoLines(b, day, s, data) {
  const H = (t) => ["#", t];
  const km = (v) => `${rpgFmt(v || 0, 1)} km`;
  const fmt = (v) => (b.id === "lich" ? rpgFmtSleep(v || 0) : b.id === "kraken" ? km(v) : `${rpgFmt(v || 0)} ${b.unit || ""}`.trim());
  const lines = [];
  if (b.id === "kraken") {
    const ride = s.rideEq || 0;
    const walk = Math.max(0, (s.trainKm || 0) - ride);
    lines.push(H("🧮 DE ONDE VEM"),
      ["⌚ Relógio no dia", km(s.km)],
      ["🏋 Treinos do dia", `${km(s.trainKm)}\nCaminhada ${km(walk)}${s.rideKm ? `\nBike/elíptico ${km(s.rideKm)} pedalados = ${km(ride)}` : ""}`],
      ["Vale o MAIOR dos dois", `Hoje vale: ${km(Math.max(s.km || 0, s.trainKm || 0))}\nUm NÃO soma no outro.`],
      ["🚴 Bike vale metade", "2 km pedalados = 1 km andado.\nPedalar é mais fácil que andar."],
      ["🚴 Bike ajuda quando?", "Só somando com caminhada de TREINO.\nNão soma com o km do relógio."],
      ["🤖 Caminhada automática", "Não conta como treino no RPG."]);
  } else if (b.id === "dragao") {
    lines.push(H("🧮 DE ONDE VEM"),
      ["⌚ Passos do relógio", `${rpgFmt(s.steps || 0)} passos`],
      ["🚴 Bike aqui não conta", "O Dragão só come passo de verdade."]);
  } else if (b.id === "golem") {
    lines.push(H("🧮 DE ONDE VEM"),
      ["💪 Repetições do dia", `${rpgFmt(s.reps || 0)} reps`],
      ["Vale tudo", "Saitama, elástico, treino do relógio."],
      ["🤖 Treino automático", "Não conta."]);
  } else if (b.id === "lich") {
    lines.push(H("🧮 DE ONDE VEM"),
      ["😴 Sono da noite", rpgFmtSleep(s.sleepMin || 0)],
      ["Qual noite?", "A que TERMINOU nesse dia."]);
  } else if (b.id === "hidra") {
    lines.push(H("🧮 DE ONDE VEM"),
      ["✅ Tarefas feitas", `${rpgFmt(s.tasks || 0)} no Routine`]);
  } else if (b.id === "goblin") {
    const bud = s.budget;
    lines.push(H("🧮 DE ONDE VEM"),
      ["💸 Gasto até esse dia", bud ? `R$ ${rpgFmt(Math.round(bud.spent))}` : "Sem orçamento nesse mês."],
      ["🎯 Ritmo do orçamento", bud ? `R$ ${rpgFmt(Math.round(bud.net))}` : "–"],
      ["Golpe", "Gasto no ritmo ou abaixo = golpe.\nO dia de hoje só fecha amanhã."]);
  }
  return lines;
}

function rpgDayInfo(i) {
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const cur = data && data.current;
  const day = cur && cur.days[i];
  if (!day) return;
  const b = cur.boss;
  const s = (data.series && data.series[day.date]) || {};
  const fmt = (v) => (b.id === "lich" ? rpgFmtSleep(v || 0) : b.id === "kraken" ? `${rpgFmt(v || 0, 1)} km` : b.id === "goblin" ? "" : `${rpgFmt(v || 0)} ${b.unit || ""}`.trim());
  const result = day.future ? "· Ainda não chegou."
    : day.pending ? "… Fecha amanhã."
      : day.hit ? (day.revived ? "⚔ Golpe! (item reviveu o dia)" : "⚔ Golpe no boss!")
        : day.today ? "… Ainda dá tempo hoje."
          : "✗ Não bateu.";
  const lines = [
    ["#", `🎯 ${b.icon} ${b.name.toUpperCase()}`],
    ...(b.id === "goblin" ? [] : [
      ["Meta do dia", `${fmt(day.target)}${day.cut ? `\n(item tirou ${Math.round(day.cut * 100)}%)` : ""}${day.up ? `\n(🔥 desafio somou ${Math.round(day.up * 100)}%)` : ""}`],
      ["Teu valor", fmt(day.value)],
    ]),
    ["Resultado", result],
    ...(day.items && day.items.length ? [["🎒 Itens nesse dia", day.items.join(" ")]] : []),
    ...(day.up ? [["🔥 Desafio de item", `Meta ${Math.round(day.up * 100)}% maior.\n${day.won ? "BATEU! Prêmio:" : "Prêmio se bater:"} ${[day.win && day.win.heart ? `golpe vale ${day.win.heart + 1} ❤️` : "", day.win && day.win.battle ? `+${day.win.battle} ⚔️ luta do loot` : "", day.win && day.win.xp ? `+${Math.round(day.win.xp * 100)}% XP` : ""].filter(Boolean).join(", ")}`]] : []),
    ...rpgDayInfoLines(b, day, s, data),
  ];
  document.getElementById("rpgHelpTitle").textContent = `📅 ${RPG_WEEKDAYS[i]} ${isoToBrDate(day.date).slice(0, 5)}`;
  document.getElementById("rpgHelpBody").innerHTML = rpgHelpHtml(lines);
  openTobaModal("rpgHelpModal");
}

function renderRpgBoss(state, data) {
  const cur = data.current;
  let html = `<div class="rpg-sub">👹 BOSS DA SEMANA ${rpgQ("bosses", "Como funcionam os bosses: normal, dourado e RGB")}</div>`;
  if (!cur) {
    html += `<section class="rpg-card rpg-empty">
      <div class="rpg-empty-art">${rpgBossSvg("golem", "rpg-boss is-shadow")}</div>
      <p><strong>Nenhum boss nasceu ainda.</strong> O boss da semana sai da tua média das 4 semanas antes da segunda. Precisa de uns dias de treino, passos do relógio, sono, tarefas do Routine ou orçamento no Gastos.</p>
    </section>`;
  } else {
    const b = cur.boss;
    const won = cur.defeated;
    const fled = cur.status === "fled";
    const daysLeft = cur.days.filter((d) => d.future || d.today || d.pending).length;
    const days = cur.days.map((d, i) => {
      const cls = d.hit ? "is-hit" : d.future ? "is-future" : d.pending ? "is-pending" : d.today ? "is-today" : "is-miss";
      const mark = d.hit ? "⚔" : d.future ? "·" : d.pending ? "…" : d.today ? "…" : "✗";
      return `<button type="button" class="rpg-day ${cls}" data-click="rpgDayInfo" data-i="${i}" aria-label="Ver a conta de ${RPG_WEEKDAYS[i]}"><b>${RPG_WEEKDAYS[i]}</b><i>${mark}</i><small>${rpgDayValue(b, d.value)}</small>${d.items && d.items.length ? `<em class="rpg-day-item">${d.items.slice(0, 2).join("")}</em>` : ""}</button>`;
    }).join("");
    let status;
    if (won) status = `<div class="rpg-stamp">${cur.rgb ? "🌈 RGB " : cur.golden ? "✨ DOURADO " : "⚔️ "}DERROTADO</div><p class="rpg-boss-line">${escapeHtml(b.death)} Caiu ${isoToBrDate(cur.killDate).slice(0, 5)}${cur.extra ? ` e ainda levou ${cur.extra} ${cur.extra === 1 ? "porrada" : "porradas"} de bônus` : ""}.</p>
      <button type="button" class="rpg-btn" data-click="rpgReplay">▶ Ver a explosão de novo</button>`;
    else if (fled) status = `<p class="rpg-boss-line">💨 Fugiu com ${cur.left} ${cur.left === 1 ? "coração" : "corações"}. Nada se perde: segunda tem boss novo.</p>`;
    else {
      const can = cur.left <= daysLeft;
      status = `<p class="rpg-boss-line">Faltam <strong>${cur.left}</strong> ${cur.left === 1 ? "golpe" : "golpes"} e ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"} na semana. ${can ? (cur.left === 0 ? "" : "Dá tempo. Bora! 👊") : "Esse escapa, mas falhar não tira nada. 😅"}</p>`;
    }
    const modeArt = cur.rgb ? "rgb" : cur.golden;
    const modeTag = cur.rgb ? " RGB" : cur.golden ? " DOURADO" : "";
    const modeIcon = cur.rgb ? "🌈 " : cur.golden ? "✨ " : "";
    const modeNote = cur.rgb
      ? `🌈 RGB: ${escapeHtml(RPG_RGB_HOW[b.id])} (o normal seria ${escapeHtml(b.task(cur.baseTarget))}, ${cur.baseHp} dias). Falhou um dia, já era. Triplo de XP.`
      : cur.golden ? `✨ Dourado: ${escapeHtml(RPG_GOLD_HOW[b.id])} (o normal seria ${escapeHtml(b.task(cur.baseTarget))}, ${cur.baseHp} dias). Dobro de XP.` : "Tirado da tua média das 4 semanas antes. Cada dia batido = 1 coração a menos.";
    html += `<section class="rpg-card rpg-stage rpg-boss-card${won ? " is-dead" : ""}${cur.rgb ? " is-rgb" : ""}">
      <div class="rpg-boss-hp">${rpgHearts(cur.left, cur.hp)}<span>${cur.left}/${cur.hp}</span></div>
      <div class="rpg-boss-wrap">${rpgBossSvg(b.id, `rpg-boss${won ? " is-dead" : ""}`, modeArt)}</div>
      <button type="button" class="rpg-boss-name" data-click="rpgBossInfo" data-boss="${b.id}">${modeIcon}${b.icon} ${escapeHtml(b.name)}${modeTag} <span class="rpg-q-mini">?</span></button>
      <p class="rpg-lore">${escapeHtml(b.lore)}</p>
      <div class="rpg-quest"><span>🎯 DESAFIO</span><strong>${escapeHtml(b.task(cur.target))}</strong>${(() => {
        const td = cur.days.find((d) => d.today);
        return td && td.cut ? `<em class="rpg-quest-cut">${td.items.join("")} Hoje com item: ${escapeHtml(b.task(td.target))}</em>` : "";
      })()}<small>${modeNote}</small></div>
      <div class="rpg-week">${days}</div>
      <p class="rpg-week-tip">🔎 Toca num dia pra ver a conta</p>
      ${status}
      <div class="rpg-loot-hint">🎁 Loot: ${cur.xp} XP${cur.xpMul > 1 && !won ? " (+50% com item)" : ""} + troféu${cur.rgb ? " 🌈 ULTRA RARO" : ""} + avatar ${b.icon} no 🧱 Personalizar${data.killsByBoss[b.id] ? ` (já tem: ${data.killsByBoss[b.id]}× derrotado)` : ""}</div>
      ${rpgTicketBox(cur, data)}
      ${!won && !fled ? `<button type="button" class="rpg-btn rpg-bag-btn" data-click="rpgShowTab" data-tab="mochila">🎒 Usar item da mochila${Object.keys(rpgInventory()).length ? "" : " (vazia)"}</button>` : ""}
    </section>`;
  }

  // 👿 Boss do Sono (v2.58): campanha à parte, mora no Toba Health
  const sono = calcSleepBoss(rpgReadRaw("TOBA_HEALTH_DB").data);
  const sw = sono.current;
  html += `<div class="rpg-sub">👿 BOSS DO SONO</div>
    <a class="rpg-ticket-row rpg-sono-link" href="./TobaHealth/TobaHealth-Boss.html"><span>${sw ? sw.form.icon : "💀"}</span><span><strong>${sw ? escapeHtml(sw.form.name) : "O Lich te desafiou"}</strong><small>${sw ? (sw.won ? "Derrotado nesse nível!" : `Vida ${sw.left}/${SLEEP_BOSS_HP}. Deitar ${sleepBossClock(sw.target)}.`) : "Bora dormir mais cedo, um nível por vez."}</small></span><b>›</b></a>`;

  // 👹 Boss da Dieta (v2.58): campanha à parte, mora no Ozemtoba
  const dw = calcDietBoss(rpgReadRaw("TOBA_DIET_DB").data).current;
  html += `<div class="rpg-sub">👹 BOSS DA DIETA</div>
    <a class="rpg-ticket-row rpg-sono-link" href="./TobaDiet/TobaDiet-Index.html?boss=1"><span>${dw ? dw.form.icon : "🍗"}</span><span><strong>${dw ? escapeHtml(dw.form.name) : "A Coxinha Mutante te desafiou"}</strong><small>${dw ? (dw.won ? "Derrotado nesse nível!" : `Vida ${dw.left}/${dw.hp}. Segue o plano que ele cai.`) : "Cada refeição do plano é um golpe."}</small></span><b>›</b></a>`;

  // 🏆 Cemitério dos Bosses
  const graves = [...data.graveyard].reverse();
  const bestiary = RPG_BOSSES.map((b) => {
    const n = data.killsByBoss[b.id] || 0;
    return `<button type="button" class="rpg-beast${n ? "" : " is-unknown"}" data-click="rpgBossInfo" data-boss="${b.id}" aria-label="Ver o boss">${n ? rpgBossSvg(b.id) : rpgBossSvg(b.id, "is-shadow")}<small>${n ? `${n}×` : "???"}</small></button>`;
  }).join("");
  html += `<div class="rpg-sub">🏆 CEMITÉRIO DOS BOSSES <small>${graves.length}</small> ${rpgQ("cemiterio", "Cemitério e fichas")}</div>
    <section class="rpg-card">
      <p class="rpg-note rpg-tap">👆 Toca num boss pra ver a ficha dele.</p>
      <div class="rpg-bestiary">${bestiary}</div>
      ${graves.length ? `<div class="rpg-graves">${graves.slice(0, 60).map((w) => `
        <div class="rpg-grave${w.rgb ? " is-rgb" : w.golden ? " is-gold" : ""}" role="button" tabindex="0" data-click="rpgBossInfo" data-boss="${w.boss.id}">
          ${rpgTombSvg()}
          <span class="rpg-grave-text"><strong>${w.boss.icon} ${escapeHtml(w.boss.name)}</strong><span>Caiu ${isoToBrDate(w.killDate)} · semana de ${isoToBrDate(w.monday).slice(0, 5)}</span></span>
        </div>`).join("")}</div>${graves.length > 60 ? `<p class="rpg-note">E mais ${graves.length - 60} túmulos lá no fundo. Respeita os mortos. 🕯️</p>` : ""}`
        : `<p class="rpg-note">Ninguém enterrado ainda. O coveiro tá de braço cruzado. 🪦</p>`}
    </section>`;
  return html;
}

/* ---------------------------------------------------------------------
 * 🎒 Mochila (v2.30): loot da semana, fichas e os 30 itens
 * ------------------------------------------------------------------- */
function rpgItemSeen() {
  const seen = new Set();
  Object.values(rpgLootLog()).forEach((r) => (Array.isArray(r && r.items) ? r.items : []).forEach((id) => seen.add(id)));
  return seen;
}

function renderRpgMochila(state, data) {
  const inv = rpgInventory();
  const seen = rpgItemSeen();
  const wk = rpgLootWeek(data);
  const done = wk.left > 0 ? null : wk.last; // v2.41: luta extra do 🔥 desafio reabre o baú
  const count = Object.values(inv).reduce((s, n) => s + n, 0);
  let html = `<div class="rpg-sub">🎁 LOOT DA SEMANA ${rpgQ("loot", "Como funciona o loot da semana")}</div>
    <section class="rpg-card rpg-loot-card${done ? " is-done" : ""}">
      <div class="rpg-loot-chest">${rpgChestSvg(Boolean(done), done ? "" : "rpg-loot-glow")}</div>
      ${done ? `<p class="rpg-loot-title">Baú aberto! Nota <b>${done.grade}</b></p>
        <div class="rpg-loot-got">${(done.items || []).filter((id) => RPG_ITEM[id]).map((id) => `<button type="button" class="rpg-loot-mini" data-click="rpgItemInfo" data-item="${id}" style="--rc:${RPG_RARITIES[RPG_ITEM[id].rarity].color}">${RPG_ITEM[id].icon}</button>`).join("")}</div>
        <p class="rpg-note">Segunda tem baú novo. 🗓️</p>`
        : wk.keys.length ? `<p class="rpg-loot-title">🔥 Luta extra liberada!</p>
        <p class="rpg-note">Tu bateu um desafio de item.<br>Mais um baú te esperando.${wk.left > 1 ? `<br>Sobram ${wk.left} lutas.` : ""}</p>
        <button type="button" class="rpg-btn rpg-loot-btn" data-click="rpgLootOpen">🎁 Luta extra</button>`
        : `<p class="rpg-loot-title">O baú da semana tá esperando.</p>
        <p class="rpg-note">Uma luta rápida contra o boss.<br>2 itens garantidos. O 3º é pra quem não erra.</p>
        <button type="button" class="rpg-btn rpg-loot-btn" data-click="rpgLootOpen">🎁 Loot da semana</button>`}
      <button type="button" class="rpg-btn rpg-train-btn" data-click="rpgLootOpen" data-mode="treino">🥊 Treinar <small>(loot de mentirinha)</small></button>
    </section>`;
  // 🎟️ fichas (calculadas: vitórias contra o boss)
  const ta = data.tickets.all;
  const tickets = ta.have > 0 ? [`<button type="button" class="rpg-ticket-row" data-click="rpgShowTab" data-tab="boss"><span>🎟️</span><span><strong>Ficha dourada</strong><small>Vale em qualquer boss.</small></span><b>×${ta.have}</b></button>`] : [];
  if (data.rgbTicket.have > 0) tickets.push(`<button type="button" class="rpg-ticket-row is-rgb" data-click="rpgShowTab" data-tab="boss"><span>🌈</span><span><strong>Ficha RGB</strong><small>Vale em qualquer boss.</small></span><b>×${data.rgbTicket.have}</b></button>`);
  html += `<div class="rpg-sub">🎟️ FICHAS ${rpgQ("fichas", "Como ganha ficha dourada e RGB")}</div>
    <section class="rpg-card">${tickets.length ? tickets.join("") : `<p class="rpg-note">Nenhuma ficha ainda.<br>Cada 3 bosses vencidos = 1 🎟️ dourada.<br>Falta${ta.next === 1 ? "" : "m"} ${ta.next} ${ta.next === 1 ? "vitória" : "vitórias"}.${data.rgbTicket.earned || data.goldKills ? "" : "<br>Cada 2 dourados = 1 🌈 RGB."}</p>`}</section>`;
  // 🎒 os 30 itens: tem (cor), já teve (apagado), nunca viu (???)
  const order = (x) => RPG_RARITIES[x.rarity].order;
  const rank = (x) => (inv[x.id] ? 2 : seen.has(x.id) ? 1 : 0);
  const slots = [...RPG_ITEMS].sort((a, b) => rank(b) - rank(a) || order(b) - order(a)).map((it) => {
    const n = inv[it.id] || 0;
    const known = n > 0 || seen.has(it.id);
    return `<button type="button" class="rpg-slot${n ? "" : known ? " is-empty" : " is-unknown"}" data-click="rpgItemInfo" data-item="${it.id}" style="--rc:${RPG_RARITIES[it.rarity].color}" aria-label="${known ? escapeHtml(it.name) : "Item desconhecido"}">
      <span>${known ? it.icon : "❓"}</span>${n > 1 ? `<b>×${n}</b>` : n === 1 ? "" : ""}</button>`;
  }).join("");
  html += `<div class="rpg-sub">🎒 ITENS <small>${count} na mochila · ${seen.size}/${RPG_ITEMS.length} descobertos</small> ${rpgQ("itens", "Como funcionam os itens")}</div>
    <section class="rpg-card">
      <p class="rpg-note rpg-tap">👆 Toca num item pra ver e usar.</p>
      <div class="rpg-slots">${slots}</div>
      <div class="rpg-rarity-key">${RPG_RARITY_ORDER.map((r) => `<span style="--rc:${RPG_RARITIES[r].color}">${RPG_RARITIES[r].name}</span>`).join("")}</div>
    </section>`;
  return html;
}

function rpgItemInfo(id) {
  const it = RPG_ITEM[id];
  if (!it) return;
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const n = rpgInventory()[id] || 0;
  const known = n > 0 || rpgItemSeen().has(id);
  const rar = RPG_RARITIES[it.rarity];
  const H = (t) => ["#", t];
  document.getElementById("rpgHelpTitle").textContent = known ? `${it.icon} ${it.name}` : "❓ Item misterioso";
  if (!known) {
    document.getElementById("rpgHelpBody").innerHTML = `
      <div class="rpg-iteminfo-art" style="--rc:${rar.color}"><span>❓</span></div>
      ${rpgHelpHtml([H("👀 AINDA NÃO DROPOU"), ["Raridade", rar.name], ["O que é?", "Só descobre quando cair do baú.\nFaz a 🎁 Batalha do Loot!"]])}`;
    openTobaModal("rpgHelpModal");
    return;
  }
  const fx = rpgItemFxText(it).split(". ").filter(Boolean).join(".\n");
  let action = "";
  if (n > 0 && it.fx.battle) action = `<p class="rpg-note rpg-iteminfo-note">⚔️ Item de batalha: escolhe ele na tela do 🎁 Loot da semana, antes de começar a luta.</p>`;
  else if (n > 0) {
    const can = rpgCanUseItem(id, data);
    action = can.ok
      ? `<button type="button" class="rpg-btn rpg-use-btn" data-click="rpgUseItem" data-item="${id}">✨ Usar agora no ${escapeHtml(data.current.boss.name.split(" ")[0])}</button>`
      : `<p class="rpg-note rpg-iteminfo-note">${escapeHtml(can.why)}</p>`;
  }
  document.getElementById("rpgHelpBody").innerHTML = `
    <div class="rpg-iteminfo-art is-${it.rarity}" style="--rc:${rar.color}"><span>${it.icon}</span></div>
    ${rpgHelpHtml([
      H(`${rar.name.toUpperCase()}`),
      ["O que faz", `${fx}.`],
      ["Na mochila", n ? `${n}` : "Nenhum agora (já teve)."],
      H("🤡 CLOBA CONTA"),
      ["História", it.joke],
    ])}
    ${action}`;
  openTobaModal("rpgHelpModal");
}

async function rpgUseItem(id) {
  const it = RPG_ITEM[id];
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  if (!it || !data || !(rpgInventory()[id] > 0)) return;
  const can = rpgCanUseItem(id, data);
  if (!can.ok) {
    showPageMessage(can.why, { title: "Agora não", icon: it.icon });
    return;
  }
  if (!isPlayerDbLoaded) {
    showPageMessage("Não consegui ler o perfil salvo, então não dá pra usar item agora.", { title: "Perfil travado", icon: "🛡️" });
    return;
  }
  closeTobaModal("rpgHelpModal");
  const ok = await showPageMessage(`${rpgItemFxText(it)}.\nNo ${data.current.boss.name}.\nO item some da mochila e não volta.`, {
    title: `Usar ${it.name}?`, icon: it.icon, confirm: true, confirmLabel: "Usar!", danger: false,
  });
  if (!ok) return;
  const rpg = { ...(playerDb.rpg || {}) };
  const used = Array.isArray(rpg.used) ? [...rpg.used] : [];
  used.push({ id, date: data.today, monday: data.monday });
  playerDb.rpg = { ...rpg, used };
  if (savePlayerDb()) tobaSaved();
  rpgCache = null;
  rpgUseFx(it);
  rpgTab = "boss";
  if (tobaPlayerState) renderRpg(tobaPlayerState);
  tobaPlayerCheck({ silent: false });
}

// ✨ animação do item voando no boss
function rpgUseFx(it) {
  const old = document.getElementById("rpgUseFx");
  if (old) old.remove();
  const f = it.fx;
  const txt = f.heart ? `−${f.heart} ❤️` : f.revive ? "ONTEM VALEU!" : f.cut ? `−${Math.round(f.cut * 100)}%` : f.xp ? "+50% XP" : "✨";
  const el = document.createElement("div");
  el.id = "rpgUseFx";
  el.className = `rpg-usefx is-${it.rarity}`;
  el.style.setProperty("--rc", RPG_RARITIES[it.rarity].color);
  el.innerHTML = `<span class="rpg-usefx-icon">${it.icon}</span><b>${txt}</b>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1800);
  if (getPlayerPrefs().vibrate && navigator.vibrate) navigator.vibrate([30, 40, 80]);
  if (!getPlayerPrefs().sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    rpgAudio = rpgAudio || new Ctx();
    if (rpgAudio.state === "suspended") rpgAudio.resume();
    const t = rpgAudio.currentTime + 0.02;
    const seq = it.rarity === "lendario" ? [72, 76, 79, 84, 88, 91] : [72, 79, 84];
    seq.forEach((n, i) => {
      const o = rpgAudio.createOscillator();
      const g = rpgAudio.createGain();
      o.type = "square";
      o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
      g.gain.setValueAtTime(0.0001, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.06, t + i * 0.07 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.12);
      o.connect(g).connect(rpgAudio.destination);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.14);
    });
  } catch (err) {
    // sem som, segue
  }
}

/* ---------------------------------------------------------------------
 * 📖 Diário
 * ------------------------------------------------------------------- */
function rpgDiaryJoke(xp) {
  if (xp <= 0) return "Hoje tá mais parado que fila do INSS. Bora pelo menos um alongamento? 🧘";
  if (xp < 100) return "Começou devagar, igual Windows atualizando. Mas começou. 🐢";
  if (xp < 300) return "Dia honesto de aventureiro. A taverna aprova. 🍺";
  if (xp < 600) return "Tá farmando XP igual RuneScape de madrugada. 🔥";
  return "Isso não é um dia, é uma DLC inteira. Nunca foi sorte. 😎";
}

function renderRpgDiary(state, data) {
  const today = state.today;
  const monday = data.monday;
  const week = state.events.filter((e) => e.date >= monday && e.date <= today && e.xp > 0);
  const todayEvents = week.filter((e) => e.date === today);
  const sum = (list) => list.reduce((s, e) => s + e.xp, 0);
  const todayXp = sum(todayEvents);
  const weekXp = sum(week);
  const row = (e) => `<div class="rpg-log"><span class="rpg-log-icon">${e.icon}</span><span class="rpg-log-text">${escapeHtml(e.label)}${e.n > 1 ? ` <b class="rpg-log-n">×${e.n}</b>` : ""}</span><span class="rpg-log-xp">+${rpgNum(e.xp)}</span></div>`;
  // mesma coisa várias vezes no dia (ex.: 4 tarefas iguais) vira uma linha só com ×4
  const rows = (list) => {
    const merged = [];
    list.forEach((e) => {
      const same = merged.find((m) => m.label === e.label && m.icon === e.icon);
      if (same) { same.xp += e.xp; same.n += 1; } else merged.push({ ...e, n: 1 });
    });
    return merged.map(row).join("");
  };
  const gains = (key) => data.attrs.filter((a) => a[key] > 0).map((a) => `<span class="rpg-gain" style="--c:${a.color}">${a.icon} +${rpgNum(a[key])}⭐ ${a.short}</span>`).join("")
    || `<span class="rpg-note">Nenhum atributo subiu ainda.</span>`;
  const byDay = {};
  week.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });
  const days = Object.keys(byDay).filter((d) => d !== today).sort().reverse().map((d) => {
    const i = (new Date(`${d}T12:00:00`).getDay() + 6) % 7;
    return `<div class="rpg-sub is-small">${RPG_WEEKDAYS[i]} ${isoToBrDate(d).slice(0, 5)} <small>+${rpgNum(sum(byDay[d]))} XP</small></div>
      <section class="rpg-card rpg-logs">${rows(byDay[d])}</section>`;
  }).join("");
  const vsLast = data.attrs.map((a) => {
    const diff = a.week - a.lastWeek;
    return `<div class="kv-row"><span>${a.icon} ${a.name}</span><strong>${rpgNum(a.week)} <small class="${diff >= 0 ? "text-green" : "text-coral"}">${diff >= 0 ? "▲" : "▼"} ${rpgNum(Math.abs(diff))}</small></strong></div>`;
  }).join("");
  return `
    <div class="rpg-sub">📖 DIÁRIO DO HERÓI ${rpgQ("diario", "Como o Diário funciona")}</div>
    <section class="rpg-card rpg-diary-head">
      <div class="rpg-diary-xp"><span>HOJE</span><strong>+${rpgNum(todayXp)} XP</strong></div>
      <div class="rpg-diary-xp"><span>SEMANA</span><strong>+${rpgNum(weekXp)} XP</strong></div>
      <p class="rpg-diary-joke">🤡 ${rpgDiaryJoke(todayXp)}</p>
      <div class="rpg-gains">${gains("today")}</div>
    </section>
    <div class="rpg-sub">HOJE</div>
    <section class="rpg-card rpg-logs">${todayEvents.length ? rows(todayEvents) : `<p class="rpg-note">Nada deu XP hoje (ainda). Passos, sono e Gastos sobem atributo mesmo sem XP. 👆</p>`}</section>
    ${days}
    <div class="rpg-sub">ATRIBUTOS NA SEMANA <small>x semana passada</small></div>
    <section class="rpg-card"><div class="kv-list">${vsLast}</div></section>`;
}

/* ---------------------------------------------------------------------
 * Telona
 * ------------------------------------------------------------------- */
const RPG_TABS = [
  { id: "ficha", name: "📜 Ficha" },
  { id: "boss", name: "👹 Boss" },
  { id: "mochila", name: "🎒 Mochila" }, // v2.30
  { id: "diario", name: "📖 Diário" },
];

function renderRpg(state) {
  if (!rpgOpen || !state) return;
  const view = document.getElementById("pfRpgView");
  const data = rpgData(state);
  if (!data) {
    view.innerHTML = `<section class="rpg-card"><p class="rpg-note">O RPG tropeçou no cálculo. Os teus dados estão intactos (o RPG só lê). Tenta abrir de novo. 🛠️</p></section>`;
    return;
  }
  const pending = rpgBossPending(data);
  const body = rpgTab === "boss" ? renderRpgBoss(state, data) : rpgTab === "mochila" ? renderRpgMochila(state, data) : rpgTab === "diario" ? renderRpgDiary(state, data) : renderRpgFicha(state, data);
  const lootReady = data.current && rpgLootWeek(data).left > 0;
  view.innerHTML = `
    <div class="rpg-top">
      <div class="rpg-logo">TOBA RPG</div>
      <span class="rpg-top-btns">
        <button type="button" class="rpg-cloba rpg-music-btn" data-click="rpgMusicToggle" aria-label="${rpgMusicOn() ? "Desligar a música" : "Ligar a música"}">${rpgMusicOn() ? "🔊" : "🔇"}</button>
        <button type="button" class="rpg-cloba" data-click="rpgHelp" data-attr="" aria-label="Papo do Cloba: como funciona">❔ Papo do Cloba</button>
      </span>
    </div>
    <div class="rpg-tabs" role="tablist">${RPG_TABS.map((t) => `<button type="button" class="rpg-tab${t.id === rpgTab ? " active" : ""}" data-click="rpgShowTab" data-tab="${t.id}" role="tab" aria-selected="${t.id === rpgTab}">${t.name}${(t.id === "boss" && pending) || (t.id === "mochila" && lootReady) ? `<i class="pf-rpg-dot is-loot">!</i>` : ""}</button>`).join("")}</div>
    <div class="rpg-body">${body}</div>`;
}

function openRpg({ push = true } = {}) {
  if (!tobaPlayerState) return;
  rpgOpen = true;
  document.getElementById("pfMainView").hidden = true;
  document.getElementById("pfRpgView").hidden = false;
  document.body.classList.add("rpg-on");
  tobaSetHeader({ page: "🗡️ Toba RPG", back: "closeRpg" });
  if (push) history.pushState({ rpg: 1 }, "");
  const data = rpgData(tobaPlayerState);
  if (push && rpgBossPending(data)) rpgTab = "boss";
  renderRpg(tobaPlayerState);
  window.scrollTo(0, 0);
  if (push && rpgBossPending(data)) setTimeout(() => rpgPlayKill(data.current, true), 450);
  else rpgMusicStart();
}

function closeRpg({ fromHistory = false } = {}) {
  if (!rpgOpen) return;
  if (!fromHistory && history.state?.rpg) {
    history.back();
    return;
  }
  rpgOpen = false;
  if (typeof rpgLootClose === "function") rpgLootClose({ fromHistory, keepHistory: true }); // v2.30: batalha aberta some junto
  rpgMusicStop();
  rpgStopKill();
  document.getElementById("pfRpgView").hidden = true;
  document.getElementById("pfRpgView").innerHTML = "";
  document.getElementById("pfMainView").hidden = false;
  document.body.classList.remove("rpg-on");
  tobaSetHeader({ page: "🎮 Perfil do jogador", back: "" });
  if (tobaPlayerState) renderProfileHero(tobaPlayerState);
  window.scrollTo(0, 0);
}

/* ---------------------------------------------------------------------
 * ❔ Papo do Cloba (rótulo em negrito, um item por linha)
 * ------------------------------------------------------------------- */
function rpgHelpLines(attrId, data) {
  const a = data && data.attrs.find((x) => x.id === attrId);
  const H = (t) => ["#", t];
  const ru = data && data.ruler;
  const n = (v) => rpgNum(Math.round(v));
  const hm = (min) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, "0")}`;
  const R = (v) => `R$ ${rpgNum(Math.round(v))}`;
  const td = data && data.series ? data.series[data.today] : null;
  // v2.29 (Rafa: "explica usando o ponto da própria skill", "humanos precisam de oxigênio"):
  // cada atributo fala na unidade dele (passos, treino, sono/tarefas, R$), uma ideia por
  // linha, nada de estrela acumulada. Régua: um amigo que nunca viu o app entende de primeira.
  // [rótulo, texto]: rótulo em cima, texto embaixo; "\n" no texto = nova linha.
  const level = a ? [
    H("📊 TEU NÍVEL"),
    a.next
      ? [`Nível ${a.level}`, `A barrinha embaixo do nome mostra quanto falta pro ${a.level + 1}.`]
      : [`Nível ${a.level}`, "MÁXIMO! 💎 Agora é só manter."],
  ] : [];
  const rule = (thr) => [
    H("⭐ COMO GANHA ESTRELA"),
    ["⭐ Chegou perto", `${thr[0]} (80% da média)`],
    ["⭐⭐ Bateu a média", `${thr[1]}`],
    ["⭐⭐⭐ Passou da média", `${thr[2]} (10% a mais)`],
  ];
  const p99 = (top, normal) => [
    H("🏔️ PRO 99"),
    ["Faz isso por 1 ano", `Metade dos dias: ${top}.\nQuase todo o resto: ${normal}.`],
    ["Dia ruim?", "Não tira nada. Só não soma."],
    ["Parou de vez?", "Cai devagarinho. Voltou, sobe de novo."],
  ];
  const still = (key, txt) => (ru && !ru.own[key] ? ["Ainda aprendendo", txt] : null);
  const L = (...rows) => rows.filter(Boolean);
  // quanto falta pra próxima estrela (valor de hoje contra os 3 degraus)
  const next = (v, thr, fmt) => {
    const i = thr.findIndex((t) => v < t);
    if (i < 0) return "⭐⭐⭐ garantidas! 🔥";
    return `Falta ${fmt(thr[i] - v)} pra ${"⭐".repeat(i + 1)}`;
  };

  if (attrId === "vigor" && ru) {
    // v2.36: só conta o que passa de 4 mil; régua do mês travada (sem esteira)
    const v = ru.vigor;
    const today = td ? td.steps + td.rideKm * 1000 : 0;
    return { title: "🦵 Vigor", lines: L(
      H("🦵 COMO CONTA"),
      ["Os primeiros 4.000 passos", "Não contam.\nIsso é andar pela casa. 🏠"],
      ["🚴 Bike e elíptico", "Vale metade: 1 km conta como 500 passos."],
      H("📏 TUA RÉGUA DO MÊS"),
      ["Teu dia normal", `${n(Math.round((v[0] + v[1]) / 200) * 100)} passos\n(metade dos teus dias passa disso)`],
      still("steps", "Pouco dia registrado ainda.\nEm 2 semanas esse número vira o teu."),
      ["Travada o mês todo", "Só muda no dia 1.\nEstrela que tu ganhou nunca some."],
      H("⭐ COMO GANHA ESTRELA"),
      ["⭐ Quase", `${n(v[0])} passos`],
      ["⭐⭐ Passou do normal", `${n(v[1])} passos`],
      ["⭐⭐⭐ Dia monstro", `${n(v[2])} passos`],
      H("📅 HOJE"),
      ["Até agora", `${n(today)} passos`],
      ["Próxima estrela", next(today, v, (x) => `${n(x)} passos`)],
      ...p99(`${n(v[2])}+ passos`, `${n(v[1])}+ passos`),
      ["Melhorou?", "A régua anda junto, mas devagar.\nÉ a mediana de TODO o teu histórico."],
      ...level) };
  }
  if (attrId === "forca" && ru) {
    const f = ru.forca;
    const today = td ? td.reps + td.kg / 100 : 0;
    return { title: "💪 Força", lines: L(
      H("💪 COMO CONTA"),
      ["Cada repetição", "1 ponto"],
      ["Cada 100 kg levantados", "1 ponto"],
      ["Vale tudo", "Saitama, elástico, treino do relógio."],
      H("💪 TUA MÉDIA"),
      ["Num dia de treino", `${n(f[1])} pontos`],
      still("lift", "Pouco treino registrado ainda.\nEm umas 8 sessões esse número vira o teu."),
      ...rule(f.map((x) => `${n(x)} pontos`)),
      ["Dia de descanso", "Não ganha estrela, mas não perde nada."],
      H("📅 HOJE"),
      ["Até agora", `${n(today)} pontos`],
      ["Próxima estrela", next(today, f, (x) => `${n(x)} pontos`)],
      ...p99(`treino de ${n(f[2])}+ pontos`, `treino de ${n(f[1])}+`),
      ...level) };
  }
  if (attrId === "sabedoria" && ru) {
    const t = ru.tasks;
    const sl = td ? td.sleepMin : 0;
    const tk = td ? td.tasks : 0;
    const okSl = sl >= ru.sleep;
    const tasksTxt = (q) => `${q} ${q === 1 ? "tarefa" : "tarefas"}`;
    const now = rpgWisdomStars(sl, tk, ru);
    const missing = now >= 3 ? "⭐⭐⭐ garantidas! 🔥"
      : now === 2 ? `Falta ${tasksTxt(t[1] - tk)} pra ⭐⭐⭐`
      : okSl ? `Falta ${tasksTxt(t[0] - tk)} pra ⭐⭐`
      : tk >= t[0] ? `Dormir ${hm(ru.sleep)} hoje à noite dá ⭐⭐`
      : `Falta ${tasksTxt(t[0] - tk)} pra ⭐`;
    return { title: "🧠 Sabedoria", lines: L(
      H("🧠 TUAS METAS"),
      ["😴 Sono", `${hm(ru.sleep)} por noite (a meta do Raio-X)`],
      ["✅ Tarefas do Routine", `${tasksTxt(t[0])} por dia (tua média)`],
      still("tasks", "Pouca tarefa registrada ainda.\nEm 2 semanas a média vira a tua."),
      H("⭐ COMO GANHA ESTRELA"),
      ["⭐ Bateu uma", `Dormiu ${hm(ru.sleep)}\nOU fez ${tasksTxt(t[0])}`],
      ["⭐⭐ Bateu as duas", `Dormiu ${hm(ru.sleep)}\nE fez ${tasksTxt(t[0])}`],
      ["⭐⭐⭐ Passou da média", `Dormiu ${hm(ru.sleep)}\nE fez ${tasksTxt(t[1])}`],
      H("📅 HOJE"),
      ["Sono", sl ? (okSl ? `${hm(sl)} ✅` : `${hm(sl)} (a meta é ${hm(ru.sleep)})`) : "Ainda não veio do relógio."],
      ["Tarefas", `${tasksTxt(tk)}${tk >= t[0] ? " ✅" : ""}`],
      ["Próxima estrela", missing],
      ...p99(`dormir a meta e fazer ${tasksTxt(t[1])}`, `dormir a meta e fazer ${tasksTxt(t[0])}`),
      ...level) };
  }
  if (attrId === "ouro" && ru) {
    const b = td && td.budget;
    const thr = b ? [b.net * 1.2, b.net, b.net * 0.9] : null;
    let left = "Tem orçamento do dia no Gastos? Sem ele, Ouro não ganha estrela.";
    if (b) {
      const k = thr.reduce((acc, x, i) => (b.spent <= x + 0.005 ? i + 1 : acc), 0);
      left = k === 0 ? "Hoje passou do limite. Amanhã tem mais! 💸"
        : `Dá pra gastar mais ${R(thr[k - 1] - b.spent)} e ainda ficar com ${"⭐".repeat(k)}`;
    }
    return { title: "💰 Ouro", lines: L(
      H("💰 TEU ORÇAMENTO"),
      ["Pra gastar hoje", b ? `${R(b.net)}
É o orçamento do dia do Gastos,
já tirando contas fixas e parcelas.` : "Não achei orçamento do dia no Gastos."],
      H("⭐ COMO GANHA ESTRELA"),
      ["⭐ Passou um pouquinho", b ? `Gastou até ${R(thr[0])} (20% acima)` : "Gastou até 20% acima do orçamento"],
      ["⭐⭐ Ficou no orçamento", b ? `Gastou até ${R(thr[1])}` : "Gastou até o orçamento do dia"],
      ["⭐⭐⭐ Sobrou", b ? `Gastou até ${R(thr[2])} (10% a menos)` : "Gastou 10% a menos que o orçamento"],
      H("📅 HOJE"),
      ["Gastou", b ? R(b.spent) : "—"],
      ["Estrelas", left],
      ["Atenção", "O dia só fecha à meia-noite. 👀"],
      ...p99("gastar 10% abaixo do orçamento", "ficar dentro dele"),
      ...level) };
  }
  const topic = rpgHelpTopic(attrId, data);
  if (topic) return topic;
  return { title: "🤡 Papo do Cloba", lines: [
    H("🎮 O QUE É"),
    ["Teu Toba virou RPG", "O que tu faz nos apps\nvira atributo, classe e porrada em boss."],
    ["Teus dados", "O RPG só olha.\nNunca muda nem apaga nada."],
    H("📜 TUA FICHA"),
    ["4 atributos", "💪 Força, 🦵 Vigor, 🧠 Sabedoria e 💰 Ouro.\nCada um vai do 1 ao 99."],
    ["Estrelas", "Bateu tua média no dia = ⭐⭐.\nPassou 10% = ⭐⭐⭐.\nAs estrelas enchem a barrinha e tu sobe de nível."],
    ["Pro 99", "1 ano passando da média em metade dos dias\ne batendo ela quase todo o resto."],
    ["Classe", "Vem do teu atributo mais alto."],
    H("👹 BOSS DA SEMANA"),
    ["Toda segunda", "Chega um boss com um desafio do teu tamanho."],
    ["Cada dia que tu cumpre", "Tira 1 ❤️ dele."],
    ["Zerou", "XP, troféu, avatar e explosão. 💥"],
    ["Não zerou até domingo", "Ele foge. Não tira nada de ti."],
    H("✨ VERSÕES TURBO"),
    ["✨ Dourado", "Venceu 3 bosses (qualquer um)?\nGanha ficha pra chamar o boss dourado:\nmais difícil, dobro de XP."],
    ["🌈 RGB", "Venceu 2 dourados?\nGanha a ficha RGB:\no mais difícil de todos."],
    ["🎯 Meta", "Os 6 bosses em RGB.\nJogando bem: pouco mais de 1 ano."],
    H("🎒 MOCHILA"),
    ["Toda semana", "Um baú: luta rápida contra o boss.\n2 itens garantidos."],
    ["Itens", "Deixam o desafio menor\nou arrancam ❤️ do boss."],
    ["🥊 Treinar", "Luta de mentirinha, quando quiser."],
    H("❔ DÚVIDA?"),
    ["Toca no ?", "Todo título do RPG tem um. 🤡"],
  ] };
}

// v2.26 (Rafa: "? em tudo explicando bonito"), reescrito na v2.29: uma ideia por linha.
function rpgHelpTopic(topic, data) {
  if (topic === "classes") {
    const top = data ? [...data.attrs].sort((a, b) => b.level - a.level)[0] : null;
    const why = !data ? null
      : data.classId === "paladino" ? "Teus 4 atributos tão parelhos.\nEquilíbrio de monge."
      : data.classId === "aldeao" ? "Tá tudo no começo ainda.\nTodo herói começou varrendo a taverna."
      : `Teu atributo mais alto é ${top.icon} ${top.name}.`;
    return { title: "🎭 Classes", lines: [
      ...(data ? [["#", "🪪 TU É"], [`${data.cls.icon} ${data.className}`, why]] : []),
      ["#", "⚔️ COMO FUNCIONA"],
      ["Tu não escolhe", "A classe vem do teu atributo mais alto."],
      ["Mudou o shape?", "Muda a classe.\nO boneco troca de roupa e de arma junto."],
      ["#", "📜 AS CLASSES"],
      ["⚔️ Bárbaro", "💪 Força mais alta"],
      ["🏹 Andarilho", "🦵 Vigor mais alto"],
      ["🔮 Mago", "🧠 Sabedoria mais alta"],
      ["💰 Mercador", "💰 Ouro mais alto"],
      ["🛡️ Paladino (secreta)", "Os 4 atributos quase iguais"],
      ["🐣 Aldeão", "Quem tá começando"],
    ] };
  }
  if (topic === "nivel") return { title: "⭐ Nível do herói", lines: [
    ["#", "🧙 NÍVEL"],
    ["NV", "O mesmo nível do teu Perfil.\nTu é um herói só."],
    ["De onde vem o XP", "De tudo que tu faz no Toba:\ntreino, tarefa, receita, rolê, troféu e boss."],
    ["#", "💪 PODER"],
    ["Poder", "Os 4 atributos somados.\nQuanto mais alto, mais casca-grossa."],
    ["#", "🤔 E OS ATRIBUTOS?"],
    ["XP", "É o que tu já FEZ.\nNunca cai."],
    ["Atributo", "É a tua FORMA de agora.\nSe parar, cai devagar."],
  ] };
  if (topic === "grind") return { title: "📈 Como o atributo sobe", lines: [
    ["#", "⭐ TODO DIA"],
    ["Cada atributo tem a tua média", "Passos, treino, sono, tarefas e gasto.\nToca no ? de cada um pra ver o teu número."],
    ["⭐ Chegou perto", "80% da média"],
    ["⭐⭐ Bateu", "a média"],
    ["⭐⭐⭐ Passou", "10% acima da média"],
    ["🦵 Vigor é mais duro", "Os primeiros 4 mil passos não contam.\n⭐⭐ = 10% acima do normal, ⭐⭐⭐ = 25%.\nA régua fica travada o mês todo."],
    ["#", "📈 BARRINHA"],
    ["As estrelas enchem a barrinha", "Cheia = sobe 1 nível.\nIgual barra de XP de jogo."],
    ["No começo", "Sobe rapidinho."],
    ["Lá em cima", "Cada nível pede mais."],
    ["Pro 99", "1 ano passando da média em metade dos dias\ne batendo ela quase todo o resto."],
    ["#", "⏳ JUSTO"],
    ["Dia ruim", "Não tira nada. Só não soma."],
    ["Parou de vez", "Cai devagarinho.\nVoltou, sobe de novo."],
    ["A média", "Anda devagar junto contigo.\nUm recorde sozinho não mexe nela."],
  ] };
  if (topic === "bosses") return { title: "👹 Bosses da semana", lines: [
    ["#", "🥚 COMO FUNCIONA"],
    ["Toda segunda", "Chega um boss novo.\nO desafio dele vem do teu último mês."],
    ["Cada dia que tu cumpre", "Tira 1 ❤️ dele.\nZerou, ele explode. 💥"],
    ["Chegou domingo e sobrou ❤️?", "Ele foge.\nNão tira nada de ti, só o orgulho."],
    ["👺 Goblin", "O do dinheiro.\nO dia dele só fecha à meia-noite."],
    ["#", "⚔️ NORMAL"],
    ["Prêmio", `${rpgNum(RPG_BOSS_XP)} XP + troféu + avatar dele`],
    ["#", "✨ DOURADO"],
    ["Como pega", "Venceu 3 bosses (qualquer um)?\nGanha 1 🎟️ ficha dourada."],
    ["Como usa", "Quando ele aparecer, toca no botão dourado.\nDe preferência na segunda."],
    ["Como é", `Dobro de difícil.\n${rpgNum(RPG_BOSS_XP * 2)} XP. Explode em ouro.`],
    ["#", "🌈 RGB"],
    ["Como pega", "Venceu 2 bosses dourados?\nGanha 1 🌈 ficha RGB."],
    ["Como é", `Triplo de difícil.\nTem que cumprir os 7 dias.\n${rpgNum(RPG_BOSS_XP * 3)} XP + troféu ultra raro.`],
    ["#", "⚠️ ATENÇÃO"],
    ["Ficha gasta", "Não volta."],
    ["Semana que já não dá", "O botão nem aparece."],
  ] };
  if (topic === "cemiterio") return { title: "🏆 Cemitério dos Bosses", lines: [
    ["#", "🪦 TÚMULOS"],
    ["Aqui jaz", "Todo boss que tu já derrubou."],
    ["Dourado e RGB", "Ganham túmulo chique."],
    ["#", "📖 BESTIÁRIO"],
    ["Toca num bicho", "Vê a ficha dele:\ncomo vence, prêmio e placar."],
    ["🎟️ Fichas", "Na 🎒 Mochila.\nValem em qualquer boss."],
    ["Sombra", "Boss que tu nunca venceu."],
  ] };
  if (topic === "diario") return { title: "📖 Diário do Herói", lines: [
    ["#", "🪶 O QUE TEM AQUI"],
    ["Hoje", "O que te deu XP hoje."],
    ["Semana", "Dia a dia desde segunda."],
    ["Atributos", "Estrelas da semana de cada um,\ncontra a semana passada."],
    ["Passo, sono e gasto", "Dão estrela mesmo sem dar XP."],
  ] };
  // v2.30 🎒 Mochila
  if (topic === "loot") return { title: "🎁 Loot da semana", lines: [
    ["#", "🎁 O BAÚ"],
    ["Toda semana", "Tem 1 baú pra abrir.\nDe segunda a domingo."],
    ["🔥 Baú extra", "Bateu o desafio de um item de 🔥?\nGanha mais uma luta na semana."],
    ["Como abre", "Numa luta rápida contra o boss."],
    ["#", "⚔️ A LUTA"],
    ["O boss solta poder", "Aparece um alvo na tela."],
    ["Toca no alvo", "Antes do círculo fechar."],
    ["⚔️ Zona de combate", "Os alvos só aparecem no meio da tela."],
    ["💥 Círculo amarelo", "Tocou nessa hora = CRÍTICO.\nDano dobrado."],
    ["😵 Deixou passar", "Tu perde 1 ❤️ e o combo zera."],
    ["🛡️ Vida do boss", "Ele segura no osso até a ULTIMATE.\nSó cai na 6ª onda.\nAcertando tudo, nem precisa de crítico."],
    ["🔥 Combo", "Cada 5 acertos seguidos\no golpe bate mais forte."],
    ["#", "🏆 NOTA"],
    ["S", "Nocaute, nenhum erro e metade crítico."],
    ["A", "Nocaute."],
    ["B", "Acertou mais da metade."],
    ["C", "O resto. Ainda ganha loot!"],
    ["#", "🎒 PRÊMIO"],
    ["2 itens", "Garantidos. Sempre."],
    ["3º item", "Combo perfeito: nenhum alvo passou."],
    ["Nota alta", "Item mais raro."],
    ["#", "🎲 LOOT RATE"],
    ["@drop", ""],
    ["Como ler", "Chance de CADA item sair daquela raridade.\nDepois sorteia qual item dentro dela."],
    ["3º item", "Nunca vem comum.\nA chance do comum vira raro."],
    ["🍀 Trevo", "Sobe 1 raridade o 1º item."],
    ["#", "🥊 TREINAR"],
    ["Quando quiser", "Mesma luta, loot de mentirinha.\nNada vai pra mochila."],
  ] };
  if (topic === "fichas") return { title: "🎟️ Fichas", lines: [
    ["#", "🎟️ FICHA DOURADA"],
    ["Como ganha", "Vence 3 bosses, qualquer um.\nGanha 1 ficha. Vale em qualquer boss."],
    ["Como usa", "Em qualquer semana:\ntoca no botão dourado no 👹 Boss.\nMelhor na segunda (dá a semana toda)."],
    ["O que faz", "Boss dourado: mais difícil, dobro de XP."],
    ["#", "🌈 FICHA RGB"],
    ["Como ganha", "Vence 2 bosses dourados."],
    ["🎯 Todos em RGB", "Jogando bem, dá pra fechar os 6\nem pouco mais de 1 ano."],
    ["O que faz", "Boss RGB piscante: o mais difícil.\nTriplo de XP e troféu ultra raro."],
  ] };
  if (topic === "itens") return { title: "🎒 Itens", lines: [
    ["#", "🎒 DE ONDE VEM"],
    ["Baú da semana", "Cada item sai da 🎁 Batalha do Loot."],
    ["Já usou?", "Some da mochila."],
    ["#", "✨ COMO USA"],
    ["Toca no item", "Vê o que ele faz e toca em Usar."],
    ["1 por dia", "Só 1 item no boss por dia."],
    ["⚔️ De batalha", "Esses tu leva pra luta do loot.\nAté 2 por luta."],
    ["#", "💎 RARIDADE"],
    ["⚪ Comum", "Desafio de hoje 5% menor."],
    ["🔵 Raro", "10% a 15% menor, ou ajuda na luta."],
    ["🟣 Épico", "Volta ontem, vale a semana toda\nou dá +50% de XP."],
    ["🟡 Lendário", "Arranca 1 ❤️ do boss na hora."],
    ["#", "🔥 ITENS DE DESAFIO"],
    ["O que fazem", "Deixam o desafio de HOJE mais difícil.\nDe 15% a 50% a mais."],
    ["Bateu?", "Ganha prêmio."],
    ["❤️ Golpe forte", "O golpe do dia vale 2 ou 3 corações."],
    ["⚔️ Luta extra", "Mais uma Batalha do Loot na semana."],
    ["✨ XP", "Mais XP quando o boss cair."],
    ["Não bateu?", "Não perde nada além do dia.\nO item foi embora."],
    ["Quando usar", "De manhã, ANTES de bater a meta."],
    ["#", "👺 ATENÇÃO"],
    ["Goblin", "Não aceita desconto nem desafio.\nNele só funciona lendário."],
    ["❓", "Item que nunca dropou fica escondido."],
  ] };
  return null;
}

// Linhas do ❔: ["#", título] vira bloco; [rótulo, texto] = rótulo em cima, texto embaixo,
// "\n" quebra linha (v2.29: "humanos precisam de oxigênio durante a leitura").
// v2.33 🎲 tabela de loot rate (RPG_DROP_ODDS), estilo tabela de drop de jogo
function rpgDropTableHtml() {
  const head = RPG_RARITY_ORDER.map((k) => `<th style="color:${RPG_RARITIES[k].color}">${escapeHtml(RPG_RARITIES[k].name)}</th>`).join("");
  const rows = ["S", "A", "B", "C"].map((g) => `<tr><th class="rpg-drop-grade is-${g.toLowerCase()}">${g}</th>${RPG_RARITY_ORDER.map((k) => {
    const v = RPG_DROP_ODDS[g][k];
    return `<td style="color:${v ? RPG_RARITIES[k].color : "inherit"}"${v ? "" : ' class="is-zero"'}>${v ? `${v}%` : "—"}</td>`;
  }).join("")}</tr>`).join("");
  return `<table class="rpg-drop"><thead><tr><th>Nota</th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function rpgHelpHtml(lines) {
  return lines.map(([label, text]) => (label === "@drop" ? rpgDropTableHtml() : label === "#"
    ? `<p class="rpg-help-sec">${escapeHtml(text)}</p>`
    : `<div class="rpg-help-line"><strong>${escapeHtml(label)}</strong>${String(text == null ? "" : text).split("\n").map((t) => `<span>${escapeHtml(t)}</span>`).join("")}</div>`)).join("");
}

function rpgShowHelp(attrId) {
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const help = rpgHelpLines(attrId, data);
  document.getElementById("rpgHelpTitle").textContent = help.title;
  document.getElementById("rpgHelpBody").innerHTML = help.lines
    .map((x) => rpgHelpHtml([x])).join("");
  openTobaModal("rpgHelpModal");
}

/* ---------------------------------------------------------------------
 * 💥 BOSS DERROTADO: treme, pisca, explode em pixels, tela treme,
 * loot caindo, confete pixel e piada do Cloba. Tudo montado na hora e
 * apagado no fim (nada fica animando escondido).
 * ------------------------------------------------------------------- */
let rpgKillTimers = [];
let rpgAudio = null;

/* ---------------------------------------------------------------------
 * 🎵 Trilha do RPG (v2.28, pedido do Rafa: "música de RPG épica 8 bits no menu").
 * Composição ORIGINAL do Toba ("Tema da Taverna do Cloba"), tocada na hora pelo Web
 * Audio: pulso (melodia), triângulo (baixo) e ruído (bumbo/chimbal). Nada de arquivo.
 * Só toca com a telona do RPG aberta, aba visível, som do Perfil ligado e
 * toba_player_prefs.rpgMusic ≠ false (botão 🔊/🔇). Para na explosão do boss e ao sair.
 * ------------------------------------------------------------------- */
const RPG_BPM = 132;
// Ré menor épico: i – VI – VII – V. 8 colcheias por compasso; -1 = segura, 0 = pausa.
const RPG_SONG_LEAD = [
  62, -1, 65, -1, 69, -1, 67, 65, 64, -1, 62, -1, 57, -1, -1, 0,
  58, -1, 62, -1, 65, -1, 70, -1, 67, -1, -1, 65, 64, -1, 60, -1,
  69, -1, 72, -1, 74, -1, 72, 69, 70, -1, 69, -1, 67, -1, 65, -1,
  67, -1, 69, -1, 72, -1, 76, -1, 73, -1, -1, -1, 69, -1, 0, 0,
];
const RPG_SONG_BASS = [38, 38, 34, 36, 38, 34, 36, 33]; // um por compasso
let rpgMusicTimer = null;
let rpgMusicStep = 0;
let rpgMusicAt = 0;
let rpgMusicGain = null;
let rpgNoise = null;

function rpgMusicOn() {
  const prefs = getPlayerPrefs();
  return Boolean(prefs.sound) && prefs.rpgMusic !== false;
}

function rpgMidi(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function rpgTone(freq, at, len, type, vol) {
  const osc = rpgAudio.createOscillator();
  const g = rpgAudio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.setValueAtTime(vol, at + Math.max(0.02, len - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(g).connect(rpgMusicGain);
  osc.start(at);
  osc.stop(at + len + 0.02);
}

function rpgHit(at, len, vol, hp) {
  if (!rpgNoise) {
    rpgNoise = rpgAudio.createBuffer(1, Math.floor(rpgAudio.sampleRate * 0.2), rpgAudio.sampleRate);
    const ch = rpgNoise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const src = rpgAudio.createBufferSource();
  const f = rpgAudio.createBiquadFilter();
  const g = rpgAudio.createGain();
  src.buffer = rpgNoise;
  f.type = hp ? "highpass" : "lowpass";
  f.frequency.value = hp ? 6000 : 400;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(f).connect(g).connect(rpgMusicGain);
  src.start(at);
  src.stop(at + len + 0.02);
}

function rpgMusicTick() {
  if (!rpgAudio || !rpgMusicGain) return;
  const step = 60 / RPG_BPM / 2;
  // navegador ainda não deixou tocar (abriu sem toque): espera o 1º toque, sem acumular nota
  if (rpgAudio.state !== "running") {
    rpgMusicAt = rpgAudio.currentTime + 0.1;
    return;
  }
  while (rpgMusicAt < rpgAudio.currentTime + 0.25) {
    const i = rpgMusicStep % RPG_SONG_LEAD.length;
    const note = RPG_SONG_LEAD[i];
    if (note > 0) {
      let hold = 1;
      while (RPG_SONG_LEAD[(i + hold) % RPG_SONG_LEAD.length] === -1) hold += 1;
      rpgTone(rpgMidi(note), rpgMusicAt, step * hold * 0.95, "square", 0.045);
    }
    const bar = Math.floor(i / 8);
    const root = RPG_SONG_BASS[bar];
    rpgTone(rpgMidi(i % 2 ? root + 12 : root), rpgMusicAt, step * 0.9, "triangle", 0.12);
    if (i % 4 === 0) rpgHit(rpgMusicAt, 0.12, 0.25, false);
    if (i % 2 === 1) rpgHit(rpgMusicAt, 0.03, 0.03, true);
    rpgMusicAt += step;
    rpgMusicStep += 1;
  }
}

function rpgMusicStart() {
  if (!rpgOpen || rpgMusicTimer || !rpgMusicOn() || document.hidden || document.getElementById("rpgKill") || document.getElementById("rpgBattle")) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    rpgAudio = rpgAudio || new Ctx();
    if (rpgAudio.state === "suspended") {
      rpgAudio.resume().catch(() => {});
      document.addEventListener("pointerdown", () => { if (rpgAudio) rpgAudio.resume().catch(() => {}); }, { once: true });
    }
    rpgMusicGain = rpgAudio.createGain();
    rpgMusicGain.gain.setValueAtTime(0.0001, rpgAudio.currentTime);
    rpgMusicGain.gain.exponentialRampToValueAtTime(1.2, rpgAudio.currentTime + 1.2);
    rpgMusicGain.connect(rpgAudio.destination);
    rpgMusicAt = rpgAudio.currentTime + 0.1;
    rpgMusicTimer = setInterval(rpgMusicTick, 90);
    rpgMusicTick();
  } catch (err) {
    rpgMusicStop();
  }
}

function rpgMusicStop() {
  if (rpgMusicTimer) clearInterval(rpgMusicTimer);
  rpgMusicTimer = null;
  if (rpgMusicGain && rpgAudio) {
    const g = rpgMusicGain;
    try {
      g.gain.cancelScheduledValues(rpgAudio.currentTime);
      g.gain.setValueAtTime(g.gain.value || 0.0001, rpgAudio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, rpgAudio.currentTime + 0.25);
      setTimeout(() => g.disconnect(), 400);
    } catch (err) {
      g.disconnect();
    }
  }
  rpgMusicGain = null;
}

function rpgMusicToggle() {
  const on = !rpgMusicOn();
  setPlayerPrefs({ ...getPlayerPrefs(), rpgMusic: on, ...(on ? { sound: true } : {}) });
  if (on) rpgMusicStart();
  else rpgMusicStop();
  const btn = document.querySelector(".rpg-music-btn");
  if (btn) {
    btn.textContent = on ? "🔊" : "🔇";
    btn.setAttribute("aria-label", on ? "Desligar a música" : "Ligar a música");
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) rpgMusicStop();
  else rpgMusicStart();
});

function rpgChiptune() {
  if (!getPlayerPrefs().sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    rpgAudio = rpgAudio || new Ctx();
    if (rpgAudio.state === "suspended") rpgAudio.resume();
    const now = rpgAudio.currentTime;
    // boom (ruído descendo) + fanfarra 8-bit
    const notes = [[196, 0, 0.08, "sawtooth"], [147, 0.08, 0.1, "sawtooth"], [98, 0.18, 0.25, "sawtooth"],
      [523, 1.0, 0.1, "square"], [523, 1.12, 0.1, "square"], [523, 1.24, 0.1, "square"], [659, 1.36, 0.3, "square"],
      [587, 1.7, 0.12, "square"], [659, 1.84, 0.12, "square"], [784, 1.98, 0.5, "square"]];
    notes.forEach(([freq, start, len, type]) => {
      const osc = rpgAudio.createOscillator();
      const gain = rpgAudio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.07, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + len);
      osc.connect(gain).connect(rpgAudio.destination);
      osc.start(now + start);
      osc.stop(now + start + len + 0.05);
    });
  } catch (err) {
    // sem som, segue a festa
  }
}

function rpgStopKill() {
  rpgKillTimers.forEach(clearTimeout);
  rpgKillTimers = [];
  const el = document.getElementById("rpgKill");
  if (el) el.remove();
  document.body.classList.remove("rpg-shake");
}

function rpgPlayKill(week, markSeen) {
  if (!week || !week.defeated) return;
  rpgStopKill();
  rpgMusicStop(); // a explosão tem a fanfarra dela; a trilha volta no "Pegar o loot"
  const b = week.boss;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const palette = Object.values(week.golden || week.rgb ? rpgGoldPalette(RPG_BOSS_ART[b.id].pal) : RPG_BOSS_ART[b.id].pal).filter((c) => c !== RPG_INK);
  // pedacinhos da explosão e do confete: posições sorteadas só agora (a animação acontece uma vez)
  const shards = reduced ? "" : Array.from({ length: 44 }, (_, i) => {
    const ang = (i / 44) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 70 + Math.random() * 110;
    return `<i class="rpg-shard" style="--dx:${Math.round(Math.cos(ang) * dist)}px;--dy:${Math.round(Math.sin(ang) * dist)}px;--c:${palette[i % palette.length]};--d:${Math.round(Math.random() * 120)}ms"></i>`;
  }).join("");
  const party = ["#f85149", "#e3b341", "#3fb950", "#58a6ff", "#bc8cff", "#f778ba"];
  if (week.rgb) palette.push(...party);
  const confetti = reduced ? "" : Array.from({ length: 36 }, (_, i) => `<i class="rpg-conf" style="left:${Math.round(Math.random() * 100)}%;--c:${party[i % party.length]};--d:${1300 + Math.round(Math.random() * 900)}ms;--t:${1600 + Math.round(Math.random() * 1400)}ms;--r:${Math.round(Math.random() * 720 - 360)}deg"></i>`).join("");
  const loot = PLAYER_AVATARS.find((x) => x.achievement === `rpg-b-${b.id}`);
  const overlay = document.createElement("div");
  overlay.id = "rpgKill";
  overlay.className = `rpg-kill${reduced ? " is-reduced" : ""}${week.rgb ? " is-rgb" : ""}`;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", `Boss derrotado: ${b.name}`);
  overlay.innerHTML = `
    <div class="rpg-kill-flash"></div>
    <div class="rpg-kill-stage">
      <div class="rpg-kill-boss">${rpgBossSvg(b.id, "", week.rgb ? "rgb" : week.golden)}</div>
      <div class="rpg-kill-shards">${shards}</div>
    </div>
    <div class="rpg-kill-title">${week.rgb ? "🌈 BOSS<br>RGB<br>DERROTADO" : week.golden ? "✨ BOSS<br>DOURADO<br>DERROTADO" : "⚔️ BOSS<br>DERROTADO"}</div>
    <div class="rpg-kill-name">${b.icon} ${escapeHtml(b.name)}</div>
    <div class="rpg-kill-loot"><span class="rpg-kill-chest">${loot ? loot.icon : "🎁"}</span><small>LOOT: ${week.xp} XP + troféu${week.rgb ? " ULTRA RARO" : ""} + avatar ${loot ? loot.icon : ""}</small></div>
    <p class="rpg-kill-joke">🤡 ${escapeHtml(week.line)}</p>
    <button type="button" class="rpg-btn rpg-kill-ok" data-click="rpgCloseKill">Pegar o loot 🎒</button>
    <div class="rpg-kill-confetti">${confetti}</div>`;
  document.body.appendChild(overlay);
  rpgChiptune();
  if (!reduced) {
    rpgKillTimers.push(setTimeout(() => {
      document.body.classList.add("rpg-shake");
      if (getPlayerPrefs().vibrate && navigator.vibrate) navigator.vibrate([60, 40, 120]);
    }, 900));
    rpgKillTimers.push(setTimeout(() => document.body.classList.remove("rpg-shake"), 1400));
  }
  // limpa o confete depois que cai (fica só o texto parado, nada animando)
  rpgKillTimers.push(setTimeout(() => {
    const c = overlay.querySelector(".rpg-kill-confetti");
    if (c) c.remove();
  }, 5000));
  if (markSeen && isPlayerDbLoaded) {
    playerDb.rpg = { ...(playerDb.rpg || {}), seenBoss: week.monday };
    savePlayerDb();
  }
}

// 🎟️ Caixinha da ficha lendária no boss da semana
function rpgTicketBox(cur, data) {
  const b = cur.boss;
  const t = data.tickets[b.id];
  const r = data.rgbTicket;
  if (cur.golden || cur.rgb) return "";
  const live = cur.status === "live";
  let html = "";
  const late = (kind) => `<p class="rpg-note rpg-gold-note">${kind} Tu tem ficha, mas essa semana já não dá pra matar ele turbinado. Guarda pra semana que vem (gasta na segunda, que dá a semana inteira).</p>`;
  if (live && t.have > 0 && !data.canGold) html += late("🎟️");
  else if (live && t.have > 0) {
    html += `<button type="button" class="rpg-btn rpg-gold-btn" data-click="rpgUseTicket" data-kind="gold">🎟️ Usar ficha lendária (${t.have}): boss DOURADO</button>
      <p class="rpg-note rpg-gold-note">Dourado = ${escapeHtml(RPG_GOLD_HOW[b.id])}, dobro de XP. Não dá pra voltar atrás.</p>`;
  } else {
    html += `<p class="rpg-note rpg-gold-note">🎟️ Ficha dourada: ${t.have ? `tu tem ${t.have}` : `falta${t.next === 1 ? "" : "m"} ${t.next} ${t.next === 1 ? "vitória" : "vitórias"} contra qualquer boss`}. 🌈 RGB: ${r.have ? `tu tem ${r.have}` : `falta${r.next === 1 ? "" : "m"} ${r.next} ${r.next === 1 ? "dourado" : "dourados"}`}.</p>`;
  }
  if (live && r.have > 0 && !data.canRgb) html += late("🌈");
  else if (live && r.have > 0) {
    html += `<button type="button" class="rpg-btn rpg-rgb-btn" data-click="rpgUseTicket" data-kind="rgb">🌈 Usar ficha RGB (${r.have}): boss RGB PISCANTE</button>
      <p class="rpg-note rpg-gold-note">RGB = ${escapeHtml(RPG_RGB_HOW[b.id])}, triplo de XP e troféu ultra raro. Não dá pra voltar atrás.</p>`;
  } else if (data.goldKills || r.earned) {
    html += `<p class="rpg-note rpg-gold-note">🌈 Ficha RGB: ${r.have ? `tu tem ${r.have}` : `faltam ${r.next} ${r.next === 1 ? "boss dourado" : "bosses dourados"}`}.</p>`;
  }
  return html;
}

async function rpgUseTicket(kind = "gold") {
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const cur = data && data.current;
  const isRgb = kind === "rgb";
  if (!cur || cur.golden || cur.rgb || cur.status !== "live") return;
  if (isRgb ? !data.rgbTicket.have || !data.canRgb : !data.tickets[cur.boss.id].have || !data.canGold) return;
  if (!isPlayerDbLoaded) {
    showPageMessage("Não consegui ler o perfil salvo, então não dá pra gastar a ficha agora.", { title: "Perfil travado", icon: "🛡️" });
    return;
  }
  const ok = await showPageMessage(
    isRgb
      ? `O ${cur.boss.name} vira 🌈 RGB PISCANTE até domingo: ${RPG_RGB_HOW[cur.boss.id]}. Falhou um dia, ele foge. Vale o triplo de XP e o troféu ultra raro. A ficha some na hora e não volta.`
      : `O ${cur.boss.name} vira DOURADO até domingo: ${RPG_GOLD_HOW[cur.boss.id]}, valendo o dobro de XP. A ficha some na hora e não volta.`,
    { title: isRgb ? "Gastar a ficha RGB?" : "Gastar a ficha lendária?", icon: isRgb ? "🌈" : "🎟️", confirm: true, confirmLabel: isRgb ? "LIGA O RGB!" : "Bora, DOURADO!", danger: false },
  );
  if (!ok) return;
  const key = isRgb ? "rgb" : "golden";
  const set = new Set((playerDb.rpg && Array.isArray(playerDb.rpg[key])) ? playerDb.rpg[key] : []);
  set.add(cur.monday);
  playerDb.rpg = { ...(playerDb.rpg || {}), [key]: [...set].sort() };
  if (savePlayerDb()) tobaSaved();
  rpgCache = null;
  tobaPlayerCheck({ silent: true });
}

// 📖 Ficha de um boss (do bestiário, do túmulo ou do boss da semana), em qualquer semana
const RPG_ATTR_NAMES = { forca: "💪 Força", vigor: "🦵 Vigor", sabedoria: "🧠 Sabedoria", ouro: "💰 Ouro" };
const RPG_BOSS_HOW = {
  golem: "Treinar com 80% das reps de um treino teu normal.\nMata em 2 a 5 dias\n(depende de quanto tu treinou no último mês).",
  dragao: "Passar 5% da tua média de passos.\nMata em 5 dias.",
  kraken: "Andar 5% mais km que a tua média.\nMata em 4 dias.",
  lich: "Dormir 10 min a mais que a tua média\n(entre 6h e a tua meta de sono).\nMata em 5 noites.",
  hidra: "Riscar a tua média de tarefas do Routine.\nMata em 5 dias.",
  goblin: "Fechar o dia no ritmo do orçamento do Gastos.\nO dia só conta depois da meia-noite.\nMata em 5 dias.",
};

function rpgShowBoss(bossId) {
  const b = RPG_BOSSES.find((x) => x.id === bossId);
  if (!b) return;
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const f = (data && data.fights[b.id]) || { seen: 0, won: 0, fled: 0, last: "" };
  const kills = data ? data.graveyard.filter((w) => w.boss.id === b.id) : [];
  const first = kills[0];
  const lastKill = kills[kills.length - 1];
  const isNow = data && data.current && data.current.boss.id === b.id;
  const known = kills.length > 0;
  const loot = PLAYER_AVATARS.find((x) => x.achievement === `rpg-b-${b.id}`);
  const t = data ? data.tickets[b.id] : { have: 0, next: RPG_TICKET_EVERY };
  const H = (x) => ["#", x];
  const lines = [
    H("⚔️ COMO MATA"),
    ["Atributo", RPG_ATTR_NAMES[b.attr]],
    ["Desafio", RPG_BOSS_HOW[b.id]],
    H("🎁 LOOT"),
    ["Normal", `${rpgNum(RPG_BOSS_XP)} XP\nTroféu "Caiu: ${b.name}"\nAvatar ${loot ? loot.icon : b.icon} no 🧱 Personalizar`],
    ["✨ Dourado", `${rpgNum(RPG_BOSS_XP * 2)} XP`],
    ["🌈 RGB", `${rpgNum(RPG_BOSS_XP * 3)} XP`],
    H("🎟️ FICHAS"),
    ["✨ Ficha dourada", t.have ? `Tu tem ${t.have}! 🎟️\nVale em qualquer boss.\nDourado = ${RPG_GOLD_HOW[b.id]}.` : `${t.next === 1 ? "Falta 1 vitória" : `Faltam ${t.next} vitórias`} contra qualquer boss.\nCada 3 vitórias = 1 ficha.\nDourado = ${RPG_GOLD_HOW[b.id]}.`],
    ["🌈 Ficha RGB", data && data.rgbTicket.have ? `Tu tem ${data.rgbTicket.have}! Vale em qualquer boss.\nRGB = ${RPG_RGB_HOW[b.id]}.` : `Cada 2 bosses dourados = 1 ficha.\nRGB = ${RPG_RGB_HOW[b.id]}.`],
    H("📊 PLACAR"),
    ["Apareceu", f.seen ? `${f.seen} ${f.seen === 1 ? "semana" : "semanas"}${isNow ? "\nTá aí AGORA! ⚔️" : f.last ? `\nA última na semana de ${isoToBrDate(f.last).slice(0, 5)}.` : ""}` : "Ainda nunca.\nEle aparece quando tu tem dado do atributo dele\nnas 4 semanas antes da segunda."],
    ["Vitórias", `${f.won}${f.won ? " ⚔️" : ""}`],
    ["Fugas", `${f.fled}${f.fled ? " 💨" : ""}`],
  ];
  if (first) lines.push(["1ª vitória", isoToBrDate(first.killDate)]);
  if (lastKill && lastKill !== first) lines.push(["Última", isoToBrDate(lastKill.killDate)]);
  if (known) lines.push(H("🪦 COMO MORREU"), ["Cloba conta", b.death]);
  document.getElementById("rpgHelpTitle").textContent = `${b.icon} ${b.name}`;
  document.getElementById("rpgHelpBody").innerHTML = `
    <div class="rpg-bossinfo-art${known ? "" : " is-unknown"}">${rpgBossSvg(b.id, known ? "rpg-boss" : "rpg-boss is-shadow")}</div>
    <p class="rpg-help-line rpg-bossinfo-lore">${escapeHtml(b.lore)}</p>
    ${rpgHelpHtml(lines)}`;
  openTobaModal("rpgHelpModal");
}

tobaActions({
  rpgBossInfo: (el) => rpgShowBoss(el.dataset.boss),
  rpgUseTicket: (el) => rpgUseTicket(el.dataset.kind || "gold"),
  openRpg: () => openRpg(),
  closeRpg: () => closeRpg(),
  rpgShowTab: (el) => {
    rpgTab = el.dataset.tab;
    if (tobaPlayerState) renderRpg(tobaPlayerState);
  },
  rpgHelp: (el) => rpgShowHelp(el.dataset.attr || ""),
  rpgReplay: () => {
    const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
    if (data && data.current) rpgPlayKill(data.current, false);
  },
  rpgCloseKill: () => {
    rpgStopKill();
    if (tobaPlayerState) renderRpg(tobaPlayerState);
    rpgMusicStart();
  },
  rpgMusicToggle: () => rpgMusicToggle(),
  rpgItemInfo: (el) => rpgItemInfo(el.dataset.item),
  rpgDayInfo: (el) => rpgDayInfo(Number(el.dataset.i)),
  rpgUseItem: (el) => rpgUseItem(el.dataset.item),
});
