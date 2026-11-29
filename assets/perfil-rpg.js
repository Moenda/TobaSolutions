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
        <span class="rpg-attr-top"><span class="rpg-attr-name">${a.name}</span>${a.today > 0 ? `<span class="rpg-chip">+${rpgNum(a.today)} hoje</span>` : ""}${up > 0 ? `<span class="rpg-chip is-up">▲${up} na semana</span>` : ""}</span>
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
        <div class="rpg-class-line">${escapeHtml(cls.line)}${data.asphalt ? " 🚗 E ainda manja do asfalto." : ""}</div>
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
      return `<span class="rpg-day ${cls}"><b>${RPG_WEEKDAYS[i]}</b><i>${mark}</i><small>${rpgDayValue(b, d.value)}</small></span>`;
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
      <div class="rpg-quest"><span>🎯 DESAFIO</span><strong>${escapeHtml(b.task(cur.target))}</strong><small>${modeNote}</small></div>
      <div class="rpg-week">${days}</div>
      ${status}
      <div class="rpg-loot-hint">🎁 Loot: ${cur.xp} XP + troféu${cur.rgb ? " 🌈 ULTRA RARO" : ""} + avatar ${b.icon} no 🧱 Personalizar${data.killsByBoss[b.id] ? ` (já tem: ${data.killsByBoss[b.id]}× derrotado)` : ""}</div>
      ${rpgTicketBox(cur, data)}
    </section>`;
  }

  // 🏆 Cemitério dos Bosses
  const graves = [...data.graveyard].reverse();
  const bestiary = RPG_BOSSES.map((b) => {
    const n = data.killsByBoss[b.id] || 0;
    const t = data.tickets[b.id];
    return `<button type="button" class="rpg-beast${n ? "" : " is-unknown"}" data-click="rpgBossInfo" data-boss="${b.id}" aria-label="Ver o boss">${n ? rpgBossSvg(b.id) : rpgBossSvg(b.id, "is-shadow")}<small>${n ? `${n}×` : "???"}</small>${t.have ? `<i class="rpg-ticket-badge">🎟️${t.have > 1 ? t.have : ""}</i>` : ""}</button>`;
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
  const gains = (key) => data.attrs.filter((a) => a[key] > 0).map((a) => `<span class="rpg-gain" style="--c:${a.color}">${a.icon} +${rpgNum(a[key])} ${a.short}</span>`).join("")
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
  const body = rpgTab === "boss" ? renderRpgBoss(state, data) : rpgTab === "diario" ? renderRpgDiary(state, data) : renderRpgFicha(state, data);
  view.innerHTML = `
    <div class="rpg-top">
      <div class="rpg-logo">TOBA RPG</div>
      <button type="button" class="rpg-cloba" data-click="rpgHelp" data-attr="" aria-label="Papo do Cloba: como funciona">❔ Papo do Cloba</button>
    </div>
    <div class="rpg-tabs" role="tablist">${RPG_TABS.map((t) => `<button type="button" class="rpg-tab${t.id === rpgTab ? " active" : ""}" data-click="rpgShowTab" data-tab="${t.id}" role="tab" aria-selected="${t.id === rpgTab}">${t.name}${t.id === "boss" && pending ? `<i class="pf-rpg-dot is-loot">!</i>` : ""}</button>`).join("")}</div>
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
}

function closeRpg({ fromHistory = false } = {}) {
  if (!rpgOpen) return;
  if (!fromHistory && history.state?.rpg) {
    history.back();
    return;
  }
  rpgOpen = false;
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
  // v2.27: tudo em blocos (Rafa: "2 tão clobados bonitinhos e 2 parecem bloco de notas")
  const stat = a ? [
    H("📊 TEU ATRIBUTO AGORA"),
    ["Nível", `${a.level}${a.next ? ` (o ${a.level + 1} chega em ${rpgNum(Math.ceil(a.next))} pontos)` : " MÁXIMO! 💎"}.`],
    ["Pontos", `${rpgNum(a.points)} nos últimos 365 dias.`],
    ...(attrId === "ouro" ? [] : [["Hoje", `+${rpgNum(a.today)} pontos.`]]),
    ["Semana", `+${rpgNum(a.week)} pontos (semana passada: ${rpgNum(a.lastWeek)}).`],
  ] : [];
  const grind = (a2) => [
    H("🏔️ GRIND"),
    ["Dia monstro", `${rpgNum(a2.day)} pontos, o máximo que um dia vale.`],
    ["Pro 99", `um ANO inteiro de dia monstro (${rpgNum(a2.T)} pontos), igual RuneScape. O começo voa, o fim é grind.`],
    ["Forma", "vale o que tu fez nos últimos 365 dias. Parou de vez? O atributo vai derretendo devagar, igual perder o shape."],
  ];
  const A = (id) => RPG_ATTRS.find((x) => x.id === id);
  const ru = (data && data.ruler) || { ...RPG_RULER_DEFAULT, own: {}, days: {} };
  const mine = (key, what, min) => (ru.own[key]
    ? `tirado de ${rpgNum(ru.days[key])} ${what} teus.`
    : `régua padrão por enquanto: com ${min} ${what} ela vira a TUA (tem ${rpgNum(ru.days[key] || 0)}).`);
  const hm = (min) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, "0")}`;
  const goal = (data && data.sleepGoal) || 450;
  if (attrId === "forca") return { title: "💪 Força", lines: [
    H("📥 DE ONDE VEM"),
    ["Treinos", "toda repetição: Saitama, elástico, força, treino em casa."],
    ["Conta", "1 ponto por rep + 1 a cada 100 kg levantados (o mesmo kg do Hall dos Heróis)."],
    ["Não conta", "🤖 treino que o relógio gravou sozinho."],
    H("📏 TUA RÉGUA"),
    ["Treino top", `${rpgNum(ru.liftTop)} pontos num dia: ${mine("lift", "dias de treino", 8)}`],
    ["Dia cheio", "treino do tamanho do teu top = dia monstro inteiro. Metade do top = metade."],
    ...grind(A("forca")), ...stat] };
  if (attrId === "vigor") return { title: "🦵 Vigor", lines: [
    H("📥 DE ONDE VEM"),
    ["Passos", "do relógio, todo dia. Valem 3/4 do dia monstro."],
    ["Treino", "km de caminhada, bike e elíptico feitos de propósito. Valem o outro 1/4."],
    ["Não conta", "🤖 caminhada automática como treino (os passos dela já entram nos passos)."],
    H("📏 TUA RÉGUA"),
    ["Dia parado", `${rpgNum(ru.stepsLow)} passos (30% dos teus dias ficam abaixo). Até aí é rotina e não conta.`],
    ["Dia top", `${rpgNum(ru.stepsTop)} passos (só 5% dos teus dias passam): ${mine("steps", "dias de relógio", RPG_RULER_MIN)}`],
    ["Treino top", `${rpgNum(ru.kmTop)} km.`],
    ...grind(A("vigor")), ...stat] };
  if (attrId === "sabedoria") return { title: "🧠 Sabedoria", lines: [
    H("📥 DE ONDE VEM"),
    ["😴 Sono", "1/3 do dia monstro. A noite conta no dia em que tu acordou."],
    ["✅ Tarefas", "2/3: rotina e sessões de Task marcadas no Routine."],
    H("📏 TUA RÉGUA"),
    ["Meta de sono", `${hm(goal)} (a do Raio-X). Bateu = cheio; até 1 h a menos = metade.`],
    ["Dia top", `${rpgNum(ru.tasksTop)} tarefas: ${mine("tasks", "dias com tarefa", RPG_RULER_MIN)}`],
    ...grind(A("sabedoria")), ...stat] };
  if (attrId === "ouro") return { title: "💰 Ouro", lines: [
    H("📥 DE ONDE VEM"),
    ["Gastos", "dia que fechou dentro do ritmo do orçamento (o Cofre não ficou negativo)."],
    ["Sem orçamento", "mês sem orçamento diário não conta."],
    H("📏 TUA RÉGUA"),
    ["Dia no ritmo", `${rpgNum(A("ouro").day)} pontos, cheio. O ritmo já é o TEU orçamento.`],
    ["Hoje", "conta de cara, mas pode sair se tu estourar até a meia-noite. 👀"],
    ...grind(A("ouro")), ...stat] };
  const topic = rpgHelpTopic(attrId, data);
  if (topic) return topic;
  return { title: "🤡 Papo do Cloba", lines: [
    H("🎮 O QUE É"),
    ["Teu Toba", "virou RPG. Tudo que tu já fez nos apps vira atributo, classe e porrada em boss."],
    ["Teus dados", "o RPG só LÊ os outros apps. Nunca muda nem apaga nada."],
    H("📜 FICHA"),
    ["Atributos", "💪 Força, 🦵 Vigor, 🧠 Sabedoria e 💰 Ouro, de 1 a 99. Toca no ? de cada um pra ver a conta."],
    ["Pro 99", "um ano inteiro de dia monstro, igual RuneScape. Vale a forma dos últimos 365 dias."],
    ["Tua régua", "nada de número chutado: dia parado e dia top saem do TEU histórico."],
    ["Classe", "sai do maior atributo: ⚔️ Bárbaro, 🏹 Andarilho, 🔮 Mago ou 💰 Mercador. Tudo parelho (10+) = 🛡️ Paladino."],
    ["Do Asfalto", `${RPG_ASPHALT_MIN} chegadas no 🧭 Toba Drive e tua classe ganha o sobrenome.`],
    ["Nível e XP", "os mesmos do Perfil. Boss derrotado dá XP e troféu."],
    H("👹 BOSS DA SEMANA"),
    ["Segunda", "nasce um boss com desafio tirado da tua média das 4 semanas antes. Cada dia batido tira 1 coração."],
    ["Derrotou", "100 XP + troféu + avatar do boss no 🧱 Personalizar + explosão na tela."],
    ["Falhou", "não tira nada. O boss foge e segunda vem outro."],
    H("✨ FICHAS"),
    ["🎟️ Lendária", "10 vitórias contra o mesmo boss = 1 ficha dele. Ele vem ✨ DOURADO: dobro de meta, dobro de XP."],
    ["🌈 RGB", "10 bosses dourados (de qualquer tipo) = 1 ficha RGB. Triplo da meta, os 7 dias, triplo de XP e troféu ULTRA RARO."],
    H("📖 E MAIS"),
    ["Cemitério", "todo boss que tu já derrubou, desde o começo do teu histórico."],
    ["Diário", "o que deu XP hoje e na semana, com os atributos subindo."],
    ["Dúvida?", "todo título do RPG tem um ? do lado. Toca sem medo. 🤡"],
  ] };
}

// v2.26 (Rafa: "? em tudo explicando bonito, cloba mode, rpgtoba mode"). Rótulo começando com
// "#" vira título de bloco; o resto é "rótulo: texto", um por linha.
function rpgHelpTopic(topic, data) {
  const A = (id) => RPG_ATTRS.find((x) => x.id === id);
  if (topic === "classes") {
    const top = data ? [...data.attrs].sort((a, b) => b.level - a.level)[0] : null;
    const why = !data ? null
      : data.classId === "paladino" ? "teus 4 atributos tão parelhos (até 3 níveis de diferença) e todos no 10+. Equilíbrio de monge."
      : data.classId === "aldeao" ? "ainda tá tudo no 1 ou 2. Todo herói começou varrendo a taverna, relaxa."
      : `teu maior atributo é ${top.icon} ${top.name} (${top.level}).`;
    return { title: "🎭 Classes", lines: [
      ...(data ? [["Tu é", `${data.cls.icon} ${data.className}: ${why}`]] : []),
      ["#", "⚔️ COMO A CLASSE É ESCOLHIDA"],
      ["Sozinha", "tu não escolhe: o Toba olha teu maior atributo e te veste. Mudou o shape, muda a classe. Sem taxa de troca no ferreiro."],
      ["Desempate", "dois atributos no mesmo nível? Ganha o que tá mais perto do próximo nível."],
      ["#", "📜 AS CLASSES"],
      ["⚔️ Bárbaro", `💪 Força no topo. ${RPG_CLASSES.forca.line}`],
      ["🏹 Andarilho", `🦵 Vigor no topo. ${RPG_CLASSES.vigor.line}`],
      ["🔮 Mago", `🧠 Sabedoria no topo. ${RPG_CLASSES.sabedoria.line}`],
      ["💰 Mercador", `💰 Ouro no topo. ${RPG_CLASSES.ouro.line}`],
      ["🛡️ Paladino", `classe secreta: os 4 atributos a no máximo 3 níveis um do outro, todos no 10+. ${RPG_CLASSES.paladino.line}`],
      ["🐣 Aldeão", `tudo no 1 ou 2. ${RPG_CLASSES.aldeao.line}`],
      ["#", "🚗 SOBRENOME"],
      ["do Asfalto", `${RPG_ASPHALT_MIN} chegadas no 🧭 Toba Drive e tua classe ganha o sobrenome. "Mago do Asfalto" soa bem, admite.`],
      ["Visual", "o boneco troca de roupa e de arma com a classe. Bárbaro de machado, Mago de cajado e por aí vai."],
    ] };
  }
  if (topic === "nivel") return { title: "⭐ Nível do herói", lines: [
    ["NV", "é o mesmo nível do teu Perfil, com o mesmo XP. O RPG não inventa XP paralelo: tu é um herói só."],
    ["XP vem de", "treino, tarefa do Routine, receita, rolê, troféu e agora boss derrotado. Tudo que já dava XP no Toba."],
    ["#", "🗡️ XP DOS BOSSES"],
    ["Normal", `${rpgNum(RPG_BOSS_XP)} XP.`],
    ["✨ Dourado", `${rpgNum(RPG_BOSS_XP * 2)} XP.`],
    ["🌈 RGB", `${rpgNum(RPG_BOSS_XP * 3)} XP. Mais o troféu que pisca.`],
    ["#", "💪 PODER"],
    ["Poder", "a soma dos 4 atributos. Máximo 396 (4 × 99). Se tu chegar lá, o Cloba se aposenta."],
    ["Atributo ≠ XP", "atributo sobe com a tua forma (passo, sono, treino, orçamento). XP sobe com o que tu FEZ. Dá pra ter NV alto e atributo baixo: é o herói aposentado que vive de glória passada. 👴"],
  ] };
  if (topic === "grind") {
    const days = (lv) => Math.round(365 * Math.pow((lv - 1) / 98, 1 / RPG_CURVE));
    return { title: "📈 Grind dos atributos", lines: [
      ["#", "🏔️ COMO SOBE"],
      ["Dia monstro", "é bater o TEU dia top em tudo daquele atributo (a tua régua sai do teu histórico, toca no ? de cada atributo pra ver)."],
      ["Pro 99", "um ANO inteiro de dia monstro, igual RuneScape. Nada de 99 em 2 meses."],
      ["Curva", "o começo voa e o fim é grind de verdade:"],
      ["NV 10", `~${days(10)} dias monstro.`],
      ["NV 50", `~${days(50)} dias monstro.`],
      ["NV 80", `~${days(80)} dias monstro.`],
      ["NV 99", "365 dias monstro. Bem-vindo ao endgame. 🫡"],
      ["#", "🧱 MÁXIMO POR DIA"],
      ["Teto", "nenhum dia vale mais que um dia monstro. Passou do teu top? Lindo, mas não ganha extra. Um dia insano não pula 10 níveis."],
      ["💪 Força", `até ${rpgNum(A("forca").day)} pontos por dia.`],
      ["🦵 Vigor", `até ${rpgNum(A("vigor").day)} pontos por dia.`],
      ["🧠 Sabedoria", `até ${rpgNum(A("sabedoria").day)} pontos por dia.`],
      ["💰 Ouro", `até ${rpgNum(A("ouro").day)} pontos por dia.`],
      ["#", "⏳ FORMA"],
      ["365 dias", "só conta o último ano. Cada dia que fica velho sai da conta. Parou de vez? O atributo derrete devagar, igual perder o shape. Voltou? Sobe de novo."],
      ["▲ na semana", "o chip mostra quantos níveis tu subiu desde domingo."],
    ] };
  }
  if (topic === "bosses") return { title: "👹 Bosses da semana", lines: [
    ["#", "🥚 COMO NASCE"],
    ["Segunda", "toda segunda nasce um boss. Eles fazem rodízio, e só aparece quem tem dado teu nas 4 semanas antes."],
    ["Desafio", "sai da TUA média dessas 4 semanas, com um tiquinho a mais. Nada de meta de influencer."],
    ["❤️ Corações", "cada dia que tu bate a meta tira 1 coração. Zerou, ele explode."],
    ["Fugiu", "acabou a semana com coração sobrando? Ele foge. Não tira nada de ti, só o orgulho."],
    ["👺 Goblin", "o dia dele só conta depois da meia-noite, porque dá pra estourar o orçamento até o último Pix."],
    ["#", "⚔️ NORMAL"],
    ["Como", `meta da tua média, mata em 2 a 5 dias. ${rpgNum(RPG_BOSS_XP)} XP + troféu + avatar do boss.`],
    ["#", "✨ DOURADO"],
    ["Como ganha", `cada ${RPG_TICKET_EVERY} vitórias contra o MESMO boss = 1 🎟️ ficha lendária dele.`],
    ["Como usa", "na semana em que ele aparecer, aperta o botão dourado. Gasta na segunda pra ter a semana inteira."],
    ["Como é", `dobro de meta (dobro de reps, de km, de tarefas…), ${rpgNum(RPG_BOSS_XP * 2)} XP e uma explosão toda em ouro.`],
    ["#", "🌈 RGB PISCANTE"],
    ["Como ganha", `cada ${RPG_RGB_EVERY} bosses DOURADOS derrotados (de qualquer tipo) = 1 🌈 ficha RGB.`],
    ["Como usa", "vale em qualquer boss. Também na segunda, senão não dá tempo."],
    ["Como é", `TRIPLO da meta e tem que bater os 7 dias. Falhou um, ele foge rindo. ${rpgNum(RPG_BOSS_XP * 3)} XP, boss piscando arco-íris e troféu ultra raro.`],
    ["#", "🛑 REGRAS DA CASA"],
    ["Não dá mais", "se o boss turbinado já não dá pra matar nos dias que sobram, o botão da ficha some. Ficha não se perde à toa."],
    ["Sem volta", "gastou a ficha, já era. O Cloba não aceita devolução."],
  ] };
  if (topic === "cemiterio") return { title: "🏆 Cemitério dos Bosses", lines: [
    ["#", "🪦 OS TÚMULOS"],
    ["Túmulos", "todo boss que tu já derrubou, desde o começo do teu histórico. ✨ dourado e 🌈 arco-íris têm túmulo chique."],
    ["#", "📖 O BESTIÁRIO"],
    ["Bestiário", "os 6 bosses lá em cima. Toca em qualquer um pra ver a ficha: como mata, loot, placar, quando caiu."],
    ["🎟️ no bicho", "aparece no bestiário quando tu tem ficha lendária daquele boss."],
    ["???", "boss que tu nunca matou fica de sombra. O mistério é parte do charme."],
  ] };
  if (topic === "diario") return { title: "📖 Diário do Herói", lines: [
    ["#", "🪶 O QUE O ESCRIBA ANOTA"],
    ["Hoje", "tudo que te deu XP hoje, com o atributo que subiu junto."],
    ["Semana", "dia a dia desde segunda. Repetiu a mesma coisa? Vira ×2, ×3 pra não encher linguiça."],
    ["#", "📊 NA BALANÇA"],
    ["Atributos", "quanto cada atributo andou na semana contra a semana passada. Verde subiu, vermelho é preguiça (com carinho)."],
    ["Sem XP", "passo, sono e Gastos sobem atributo mesmo sem dar XP. Não aparece na lista, mas tá contando."],
  ] };
  return null;
}

// Linhas do ❔: ["#", título] = bloco com título pixel; [rótulo, texto] = um item por linha
function rpgHelpHtml(lines) {
  return lines.map(([label, text]) => (label === "#"
    ? `<p class="rpg-help-sec">${escapeHtml(text)}</p>`
    : `<p class="rpg-help-line"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(text)}</p>`)).join("");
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
    html += `<p class="rpg-note rpg-gold-note">🎟️ Ficha lendária do ${escapeHtml(b.name.split(" ")[0])}: ${t.have ? `tu tem ${t.have}` : `faltam ${t.next} ${t.next === 1 ? "vitória" : "vitórias"} contra ele`}.</p>`;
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
  golem: "Treinar no dia com as reps acima de 80% da tua média de dia de treino. Mata em 2 a 5 dias, conforme quantos dias tu treinou nas 4 semanas antes.",
  dragao: "Passar da tua média de passos (+5%) no dia. Mata em 5 dias.",
  kraken: "Andar mais km que a tua média (+5%) no dia. Mata em 4 dias.",
  lich: "Dormir mais que a tua média (+10 min), entre 6h e a tua meta de sono. Mata em 5 noites.",
  hidra: "Riscar pelo menos a tua média de tarefas do Routine no dia. Mata em 5 dias.",
  goblin: "Fechar o dia dentro do ritmo do orçamento no Gastos. O dia só conta depois da meia-noite. Mata em 5 dias.",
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
    ["Normal", `${rpgNum(RPG_BOSS_XP)} XP + troféu "Caiu: ${b.name}" + avatar ${loot ? loot.icon : b.icon} no 🧱 Personalizar.`],
    ["✨ Dourado", `${rpgNum(RPG_BOSS_XP * 2)} XP.`],
    ["🌈 RGB", `${rpgNum(RPG_BOSS_XP * 3)} XP.`],
    H("🎟️ FICHAS"),
    ["✨ Dourada", t.have ? `tu tem ${t.have}! Usa na semana em que ele aparecer: ${RPG_GOLD_HOW[b.id]}.` : `faltam ${t.next} ${t.next === 1 ? "vitória" : "vitórias"} contra ele (cada 10 = 1 ficha). Dourado = ${RPG_GOLD_HOW[b.id]}.`],
    ["🌈 RGB", data && data.rgbTicket.have ? `tu tem ${data.rgbTicket.have}! Vale em qualquer boss: ${RPG_RGB_HOW[b.id]}.` : `a cada 10 bosses dourados (de qualquer tipo) = 1. RGB = ${RPG_RGB_HOW[b.id]}.`],
    H("📊 PLACAR"),
    ["Apareceu", f.seen ? `${f.seen} ${f.seen === 1 ? "semana" : "semanas"}${isNow ? " (tá aí AGORA)" : f.last ? `, a última na semana de ${isoToBrDate(f.last).slice(0, 5)}` : ""}.` : "ainda nunca. Ele aparece quando tu tem dado do atributo dele nas 4 semanas antes da segunda."],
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
  },
});
