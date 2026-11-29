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
        <div class="rpg-class">${cls.icon} ${escapeHtml(data.className)}</div>
        <div class="rpg-class-line">${escapeHtml(cls.line)}${data.asphalt ? " 🚗 E ainda manja do asfalto." : ""}</div>
        <div class="rpg-lv-row"><span class="rpg-lv">NV ${state.level}</span><span class="rpg-power">PODER ${data.power}</span></div>
        ${rpgSegBar(state.ratio, "#e3b341", 12)}
        <div class="rpg-xp">${rpgNum(state.into)}/${rpgNum(state.need)} XP</div>
      </div>
    </section>
    <div class="rpg-sub">ATRIBUTOS <small>1 a 99</small></div>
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
  let html = "";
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
    if (won) status = `<div class="rpg-stamp">⚔️ DERROTADO</div><p class="rpg-boss-line">${escapeHtml(b.death)} Caiu ${isoToBrDate(cur.killDate).slice(0, 5)}${cur.extra ? ` e ainda levou ${cur.extra} ${cur.extra === 1 ? "porrada" : "porradas"} de bônus` : ""}.</p>
      <button type="button" class="rpg-btn" data-click="rpgReplay">▶ Ver a explosão de novo</button>`;
    else if (fled) status = `<p class="rpg-boss-line">💨 Fugiu com ${cur.left} ${cur.left === 1 ? "coração" : "corações"}. Nada se perde: segunda tem boss novo.</p>`;
    else {
      const can = cur.left <= daysLeft;
      status = `<p class="rpg-boss-line">Faltam <strong>${cur.left}</strong> ${cur.left === 1 ? "golpe" : "golpes"} e ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"} na semana. ${can ? (cur.left === 0 ? "" : "Dá tempo. Bora! 👊") : "Esse escapa, mas falhar não tira nada. 😅"}</p>`;
    }
    html += `<section class="rpg-card rpg-stage rpg-boss-card${won ? " is-dead" : ""}">
      <div class="rpg-boss-hp">${rpgHearts(cur.left, cur.hp)}<span>${cur.left}/${cur.hp}</span></div>
      <div class="rpg-boss-wrap">${rpgBossSvg(b.id, `rpg-boss${won ? " is-dead" : ""}`)}</div>
      <div class="rpg-boss-name">${b.icon} ${escapeHtml(b.name)}</div>
      <p class="rpg-lore">${escapeHtml(b.lore)}</p>
      <div class="rpg-quest"><span>🎯 DESAFIO</span><strong>${escapeHtml(b.task(cur.target))}</strong><small>Tirado da tua média das 4 semanas antes. Cada dia batido = 1 coração a menos.</small></div>
      <div class="rpg-week">${days}</div>
      ${status}
      <div class="rpg-loot-hint">🎁 Loot: troféu + avatar ${b.icon} no 🧱 Personalizar${data.killsByBoss[b.id] ? ` (já tem: ${data.killsByBoss[b.id]}× derrotado)` : ""}</div>
    </section>`;
  }

  // 🏆 Cemitério dos Bosses
  const graves = [...data.graveyard].reverse();
  const bestiary = RPG_BOSSES.map((b) => {
    const n = data.killsByBoss[b.id] || 0;
    return `<span class="rpg-beast${n ? "" : " is-unknown"}">${n ? rpgBossSvg(b.id) : rpgBossSvg(b.id, "is-shadow")}<small>${n ? `${n}×` : "???"}</small></span>`;
  }).join("");
  html += `<div class="rpg-sub">🏆 CEMITÉRIO DOS BOSSES <small>${graves.length}</small></div>
    <section class="rpg-card">
      <div class="rpg-bestiary">${bestiary}</div>
      ${graves.length ? `<div class="rpg-graves">${graves.slice(0, 60).map((w) => `
        <div class="rpg-grave">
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
  const stat = a ? [
    ["Agora", `nível ${a.level} com ${rpgNum(a.points)} pontos${a.next ? `; o ${a.level + 1} chega em ${rpgNum(a.next)}` : " (MÁXIMO!)"}.`],
    ["Hoje", `+${rpgNum(a.today)} pontos.`],
    ["Semana", `+${rpgNum(a.week)} pontos (semana passada: ${rpgNum(a.lastWeek)}).`],
  ] : [];
  const lvl = (k) => ["Degrau", `nível = 1 + √(pontos ÷ ${k}). Cada nível pede mais que o anterior: 99 é coisa de lenda.`];
  if (attrId === "forca") return { title: "💪 Força", lines: [
    ["Vem de", "toda repetição dos treinos: Saitama, elástico, força, treino em casa."],
    ["Conta", "1 ponto por rep + 1 ponto a cada 100 kg levantados (o mesmo kg do Hall dos Heróis)."],
    lvl(25), ...stat] };
  if (attrId === "vigor") return { title: "🦵 Vigor", lines: [
    ["Vem de", "passos do relógio + km de treino (caminhada, bike, elíptico)."],
    ["Conta", "1 ponto a cada 100 passos + 5 pontos por km de treino."],
    lvl(12), ...stat] };
  if (attrId === "sabedoria") return { title: "🧠 Sabedoria", lines: [
    ["Sono", `noite de 7h+ = 30 pontos, de 6h+ = 15 (a noite conta no dia em que acordou).`],
    ["Tarefas", "cada tarefa marcada no Routine (rotina ou sessão de Task) = 10 pontos, até 100 por dia."],
    lvl(12), ...stat] };
  if (attrId === "ouro") return { title: "💰 Ouro", lines: [
    ["Vem de", "dia que fechou dentro do ritmo do orçamento no Gastos (o Cofre não ficou negativo)."],
    ["Conta", "60 pontos por dia no ritmo. Mês sem orçamento diário não conta."],
    ["Hoje", "o dia de hoje conta de cara, mas pode sair se estourar até a meia-noite."],
    lvl(7.5), ...stat.filter((x) => x[0] !== "Hoje")] };
  return { title: "🤡 Papo do Cloba", lines: [
    ["O que é", "teu Toba virou RPG. Tudo que tu já fez nos apps vira atributo, classe e porrada em boss."],
    ["Atributos", "💪 Força, 🦵 Vigor, 🧠 Sabedoria e 💰 Ouro, de 1 a 99. Toca no ? de cada um pra ver a conta."],
    ["Classe", "sai do maior atributo: ⚔️ Bárbaro, 🏹 Andarilho, 🔮 Mago ou 💰 Mercador. Tudo parelho (10+) = 🛡️ Paladino."],
    ["Do Asfalto", `${RPG_ASPHALT_MIN} chegadas no 🧭 Toba Drive e tua classe ganha o sobrenome.`],
    ["Nível e XP", "os mesmos do Perfil. Boss derrotado vira troféu, e troféu dá XP."],
    ["Boss da semana", "toda segunda nasce um boss com desafio tirado da tua média das 4 semanas antes. Cada dia batido tira 1 coração."],
    ["Derrotou", "troféu no álbum + avatar do boss no 🧱 Personalizar + explosão na tela."],
    ["Falhou", "não tira nada. O boss foge e segunda vem outro."],
    ["Cemitério", "todo boss que tu já derrubou, desde o começo do teu histórico."],
    ["Diário", "o que deu XP hoje e na semana, com os atributos subindo."],
    ["Teus dados", "o RPG só LÊ os outros apps. Nunca muda nem apaga nada."],
  ] };
}

function rpgShowHelp(attrId) {
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  const help = rpgHelpLines(attrId, data);
  document.getElementById("rpgHelpTitle").textContent = help.title;
  document.getElementById("rpgHelpBody").innerHTML = help.lines
    .map(([label, text]) => `<p class="rpg-help-line"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(text)}</p>`).join("");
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
  const palette = Object.values(RPG_BOSS_ART[b.id].pal).filter((c) => c !== RPG_INK);
  // pedacinhos da explosão e do confete: posições sorteadas só agora (a animação acontece uma vez)
  const shards = reduced ? "" : Array.from({ length: 44 }, (_, i) => {
    const ang = (i / 44) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 70 + Math.random() * 110;
    return `<i class="rpg-shard" style="--dx:${Math.round(Math.cos(ang) * dist)}px;--dy:${Math.round(Math.sin(ang) * dist)}px;--c:${palette[i % palette.length]};--d:${Math.round(Math.random() * 120)}ms"></i>`;
  }).join("");
  const party = ["#f85149", "#e3b341", "#3fb950", "#58a6ff", "#bc8cff", "#f778ba"];
  const confetti = reduced ? "" : Array.from({ length: 36 }, (_, i) => `<i class="rpg-conf" style="left:${Math.round(Math.random() * 100)}%;--c:${party[i % party.length]};--d:${1300 + Math.round(Math.random() * 900)}ms;--t:${1600 + Math.round(Math.random() * 1400)}ms;--r:${Math.round(Math.random() * 720 - 360)}deg"></i>`).join("");
  const loot = PLAYER_AVATARS.find((x) => x.achievement === `rpg-b-${b.id}`);
  const overlay = document.createElement("div");
  overlay.id = "rpgKill";
  overlay.className = `rpg-kill${reduced ? " is-reduced" : ""}`;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", `Boss derrotado: ${b.name}`);
  overlay.innerHTML = `
    <div class="rpg-kill-flash"></div>
    <div class="rpg-kill-stage">
      <div class="rpg-kill-boss">${rpgBossSvg(b.id)}</div>
      <div class="rpg-kill-shards">${shards}</div>
    </div>
    <div class="rpg-kill-title">⚔️ BOSS<br>DERROTADO</div>
    <div class="rpg-kill-name">${b.icon} ${escapeHtml(b.name)}</div>
    <div class="rpg-kill-loot"><span class="rpg-kill-chest">${loot ? loot.icon : "🎁"}</span><small>LOOT: troféu + avatar ${loot ? loot.icon : ""}</small></div>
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

tobaActions({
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
