/* =====================================================================
 * 🧭 Teu dia na home (v3.20): a tela. Contas no dia-contas.js.
 * Nos ⭐ widgets é o widget x_dia (anda, sai e volta como os outros);
 * nas outras visões fica no #portalDay e desliga na ⚙️ › Painel.
 * Marcar tarefa/rega = toggleRoutineFromCard (portal.js); marcar refeição =
 * dietApplyNativeBites, a mesma regra do launcher. Nada novo gravado.
 * ===================================================================== */
let diaPick = ""; // peça tocada no trilho ("" = a da vez)
let diaScroll = null; // onde o dedo deixou o trilho
let diaSeen = null; // peças feitas no último desenho (pra animar só a que mudou)
let diaShown = ""; // peça grande do último desenho
let diaMeal = null; // última refeição marcada daqui: { slotId, logId }

function diaRead(ctx) {
  const db = (key) => {
    const v = ctx ? null : wgReadDb(key);
    return v && !Array.isArray(v) ? v : null;
  };
  const part = ctx
    ? { routine: ctx.routineDb, health: ctx.health, kitchen: ctx.kitchenDb, diet: wgReadDb("TOBA_DIET_DB") }
    : { routine: readRoutineDbRaw(), health: db("TOBA_HEALTH_DB"), kitchen: db("TOBA_KITCHEN_DB"), diet: db("TOBA_DIET_DB") };
  try {
    return calcDia(part);
  } catch (err) {
    console.error("Teu dia", err);
    return null;
  }
}

const DIA_STATE = { now: "Agora", late: "Te esperando", next: "Depois disso", loose: "Quando der" };

// O botão redondo: marca, desmarca ou abre o app da peça
function diaButton(x) {
  const name = escapeHtml(x.name);
  if (x.kind === "task" || x.kind === "garden") {
    return `<button type="button" class="dl-go${x.done ? " is-done" : ""}" data-click="toggleRoutineFromCard" data-id="${escapeHtml(x.id)}" aria-pressed="${x.done}" aria-label="${x.done ? "Desmarcar" : "Marcar como feita"}: ${name}">✓</button>`;
  }
  if (x.kind === "meal" && (!x.done || (diaMeal && diaMeal.slotId === x.id))) {
    return `<button type="button" class="dl-go${x.done ? " is-done" : ""}" data-click="diaEat" data-id="${escapeHtml(x.id)}" aria-pressed="${x.done}" aria-label="${x.done ? "Desmarcar" : "Comi igual ao plano"}: ${name}">✓</button>`;
  }
  return `<a class="dl-go is-link" href="${escapeHtml(x.href)}" aria-label="Abrir: ${name}">›</a>`;
}

function diaTomorrow() {
  const routine = readRoutineDbRaw();
  if (!routine) return "";
  const day = tobaAddDays(toIsoDate(), 1);
  const first = calcRoutineDayAgenda(routine, day, toIsoDate()).timed.filter((x) => !x.fromYesterday)[0];
  return first ? `Amanhã começa ${diaClock(first.start)}: ${first.emoji} ${first.name}` : "Amanhã tá livre até agora";
}

function diaHeroHtml(dia, nowMin) {
  const next = diaNext(dia, nowMin);
  const all = [...dia.items, ...dia.loose];
  const picked = diaPick ? all.find((x) => x.key === diaPick) : null;
  if (!picked) diaPick = "";
  const item = picked || (next && next.item);
  const swap = item && item.key !== diaShown ? " is-swap" : "";
  diaShown = item ? item.key : "";
  if (!item) {
    const bed = dia.items.find((x) => x.kind === "bed" && x.at > nowMin);
    return `<div class="dl-hero is-paid"><span class="dl-emoji" aria-hidden="true">🔥</span><span class="dl-text"><b class="dl-name">${dia.total ? "Dia pago, monstro" : "Nada pra marcar hoje"}</b><span class="dl-sub">${bed ? `🛌 Cama às ${diaClock(bed.at)}. ` : ""}${escapeHtml(diaTomorrow())}</span></span></div>`;
  }
  if (!picked && nowMin < 240 && next.state === "next" && item.at - nowMin > 120) {
    diaShown = "";
    return `<div class="dl-hero is-paid is-bed"><span class="dl-emoji" aria-hidden="true">😴</span><span class="dl-text"><b class="dl-name">Vai dormir, monstro</b><span class="dl-sub">A próxima é só às ${diaClock(item.at)}: ${escapeHtml(item.emoji)} ${escapeHtml(item.name)}</span></span></div>`;
  }
  const state = picked ? (item.done ? "Feito" : item.at === null ? "Quando der" : "Às " + diaClock(item.at)) : DIA_STATE[next.state];
  const label = !picked && next.state === "next" ? "A próxima" : state;
  const when = !picked && next.state === "now" && item.end !== null ? `até ${diaClock(item.end)}` : item.at === null || picked ? diaWhen(item, nowMin) : next.state === "late" ? `desde ${diaClock(item.at)}` : `${diaClock(item.at)} · ${diaWhen(item, nowMin)}`;
  return `<div class="dl-hero is-${item.kind}${swap}${!picked && next.state === "late" ? " is-late" : ""}">
      <a class="dl-tap" href="${escapeHtml(item.href)}" aria-label="Abrir: ${escapeHtml(item.name)}"></a>
      <span class="dl-emoji" aria-hidden="true">${escapeHtml(item.emoji)}</span>
      <span class="dl-text">
        <span class="dl-when"><b>${label}</b> ${(item.done && picked) || (!picked && next.state === "now" && item.kind !== "event") ? "" : when}</span>
        <b class="dl-name">${escapeHtml(item.name)}</b>
        ${item.sub ? `<span class="dl-sub">${escapeHtml(item.sub)}</span>` : ""}
      </span>
      ${diaButton(item)}
    </div>`;
}

function diaTrackHtml(dia, nowMin, fresh) {
  if (!dia.items.length || !diaShown && nowMin < 240) return ""; // de madrugada o trilho seria só um risco vazio
  const { from, to } = diaRange(dia, nowMin);
  const px = 46;
  const pad = 23;
  const x = (min) => pad + ((min - from) / 60) * px;
  const track = diaTrack(dia.items, { from, pxHour: px, pad });
  const width = Math.ceil(Math.max(x(to) + pad, track.width));
  const railY = track.lanes * 48 + 8;
  const hours = [];
  for (let h = from; h <= to; h += 120) hours.push(`<span class="dl-hour" style="left:${x(h)}px">${Math.floor((h % 1440) / 60)}h</span>`);
  const blocks = dia.blocks.map((b) => {
    const a = x(Math.max(b.start, from));
    const z = x(Math.min(b.end, to));
    return z > a ? `<i class="dl-block" style="left:${a}px;width:${z - a}px"></i>` : "";
  }).join("");
  const pins = track.pins.map((p) => {
    const it = p.item;
    const late = !it.done && it.can && it.at < nowMin;
    const cls = `dl-pin is-${it.kind}${it.done ? " is-done" : ""}${late ? " is-late" : ""}${fresh.has(it.key) ? " is-new" : ""}${it.key === diaShown ? " is-on" : ""}`;
    const top = (track.lanes - 1 - p.lane) * 48;
    return `<i class="dl-stem${it.done ? " is-done" : ""}" style="left:${p.x}px;top:${top + 42}px;height:${railY - top - 42}px"></i><button type="button" class="${cls}" style="left:${p.left - pad}px;top:${top}px" data-click="diaPickPin" data-key="${escapeHtml(it.key)}" aria-pressed="${it.key === diaShown}" aria-label="${escapeHtml(`${diaClock(it.at)} ${it.name}${it.done ? ", feito" : late ? ", passou da hora" : ""}`)}"><span>${escapeHtml(it.emoji)}</span></button>`;
  }).join("");
  return `<div class="dl-scroll" data-now="${x(nowMin)}"><div class="dl-track" style="width:${width}px;height:${railY + 26}px;--rail:${railY}px">
      <i class="dl-rail"></i>${blocks}<i class="dl-gone" style="width:${x(nowMin)}px"></i>${hours.join("")}${pins}<i class="dl-now" style="left:${x(nowMin)}px"></i>
    </div></div>`;
}

function diaLooseHtml(dia, fresh) {
  const list = dia.loose.filter((x) => !(x.done && !x.can));
  const chips = list.slice(0, 5).map((x) => {
    const inner = `<span aria-hidden="true">${x.done ? "✓" : escapeHtml(x.emoji)}</span><span class="dl-chip-name">${escapeHtml(x.name)}</span>`;
    const cls = `dl-chip${x.done ? " is-done" : ""}${fresh.has(x.key) ? " is-new" : ""}`;
    return x.can
      ? `<button type="button" class="${cls}" data-click="toggleRoutineFromCard" data-id="${escapeHtml(x.id)}" aria-pressed="${x.done}" aria-label="${x.done ? "Desmarcar" : "Marcar como feita"}: ${escapeHtml(x.name)}">${inner}</button>`
      : `<a class="${cls} is-link" href="${escapeHtml(x.href)}">${inner}</a>`;
  });
  if (list.length > 5) chips.push(`<a class="dl-chip is-link" href="${DIA_LINKS.task}">＋${list.length - 5}</a>`);
  if (dia.late) chips.unshift(`<a class="dl-chip is-late" href="${DIA_LINKS.task}"><span aria-hidden="true">⏰</span><span class="dl-chip-name">${dia.late} ${dia.late === 1 ? "atrasada" : "atrasadas"}</span></a>`);
  return chips.length ? `<div class="dl-loose">${chips.join("")}</div>` : "";
}

function renderDia(dia = diaRead()) {
  if (!dia) return `<div class="dl"><p class="wg-empty">Deu ruim pra montar o dia 💩 Os teus dados tão inteiros.</p></div>`;
  const now = new Date();
  const nowMin = diaNowMin(now);
  const title = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }).replace("-feira", "");
  if (dia.isEmpty) {
    return `<section class="dl" aria-label="Teu dia"><div class="dl-head"><b>${title}</b></div>
      <div class="dl-hero is-paid"><span class="dl-emoji" aria-hidden="true">🧭</span><span class="dl-text"><b class="dl-name">Teu dia aparece aqui</b><span class="dl-sub">Tarefa, evento, refeição e hora de dormir, tudo na mesma linha.</span></span></div>
      <div class="dl-loose"><a class="dl-chip is-link" href="${DIA_LINKS.task}">⚡ Criar tarefa</a><a class="dl-chip is-link" href="${DIA_LINKS.event}">📅 Marcar evento</a></div></section>`;
  }
  const doneNow = new Set([...dia.items, ...dia.loose].filter((x) => x.done && x.can).map((x) => x.key));
  const fresh = new Set(diaSeen ? [...doneNow].filter((k) => !diaSeen.has(k)) : []);
  diaSeen = doneNow;
  if (fresh.has(diaPick)) diaPick = ""; // marcou: a próxima entra no lugar
  const hero = diaHeroHtml(dia, nowMin);
  return `<section class="dl" aria-label="Teu dia">
      <div class="dl-head"><b>${title}</b>${dia.total ? `<span class="dl-count${dia.done === dia.total ? " is-all" : ""}"><b>${dia.done}</b> de ${dia.total}</span>` : ""}</div>
      ${hero}${diaTrackHtml(dia, nowMin, fresh)}${diaLooseHtml(dia, fresh)}
    </section>`;
}

// Depois de desenhar: o trilho volta pra onde o dedo deixou, ou mostra o agora
function diaAfterRender() {
  const box = document.querySelector(".dl-scroll");
  if (!box) return;
  box.scrollLeft = diaScroll === null ? Math.max(0, Number(box.dataset.now) - box.clientWidth * 0.32) : diaScroll;
  box.addEventListener("scroll", () => {
    if (box.isConnected && box.dataset.touched) diaScroll = box.scrollLeft;
  }, { passive: true });
  ["touchstart", "wheel", "mousedown"].forEach((t) => box.addEventListener(t, () => { box.dataset.touched = "1"; }, { passive: true }));
}

// Só o pedaço do dia (o relógio andou, tocou num pino): o resto da home nem pisca
function diaRedraw() {
  const old = document.querySelector("#portalDay .dl, #portalViews .wg.is-dia .dl");
  if (!old || painelEditing) return;
  const key = document.activeElement && document.activeElement.closest(".dl") ? document.activeElement.dataset.key : "";
  old.outerHTML = renderDia();
  diaAfterRender();
  if (key) document.querySelector(`.dl-pin[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

function renderPortalDay(cfg) {
  const box = document.getElementById("portalDay");
  if (!box) return;
  const show = cfg.view !== "painel" && !cfg.dayOff;
  box.hidden = !show;
  box.innerHTML = show ? renderDia() : "";
  diaAfterRender();
}

function diaEat(el) {
  const slotId = String(el.dataset.id);
  const fail = (msg) => showPageMessage(msg, { title: "Não salvou", icon: "💾" });
  let db = null;
  try {
    db = JSON.parse(localStorage.getItem("TOBA_DIET_DB") || "null");
  } catch (err) {
    db = null;
  }
  if (!db || typeof db !== "object" || Array.isArray(db) || !db.plan) return fail("Não consegui ler os dados do Ozemtoba, então nada foi gravado.");
  const undo = diaMeal && diaMeal.slotId === slotId ? diaMeal : null;
  let name = "";
  if (undo) {
    if (Array.isArray(db.log)) db.log = db.log.filter((l) => String(l.id) !== undo.logId);
  } else {
    if (!dietApplyNativeBites(db, [{ slotId, date: toIsoDate() }], wgReadDb("TOBA_KITCHEN_DB")).added) return renderPortalPanels();
    name = db.log[db.log.length - 1].name;
  }
  const logId = undo ? "" : String(db.log[db.log.length - 1].id);
  if (!tobaStoreDb("TOBA_DIET_DB", "TOBA_DIET_DB_AUTO_BACKUP", JSON.stringify(db))) return fail("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.");
  diaMeal = undo ? null : { slotId, logId };
  renderPortalPanels();
  tobaToast(undo ? "↩ Desmarcada" : `🍽️ ${name} no papo!`);
}

tobaActions({
  diaPickPin: (el) => {
    diaPick = diaPick === el.dataset.key ? "" : el.dataset.key;
    diaRedraw();
  },
  diaEat,
  toggleDiaOff: (el) => {
    const cfg = getPortalViewConfig();
    cfg.dayOff = !el.checked;
    if (!savePortalViewConfig(cfg)) {
      el.checked = !el.checked;
      return;
    }
    renderPortalViews();
    tobaSaved();
  },
});

// O "agora" anda sozinho, só com a tela aberta
let diaMinute = -1;
setInterval(() => {
  if (document.hidden) return;
  const min = diaNowMin(new Date());
  if (min === diaMinute) return;
  const first = diaMinute < 0;
  diaMinute = min;
  if (!first) diaRedraw();
}, 5000);
