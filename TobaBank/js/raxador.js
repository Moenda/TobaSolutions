/* =====================================================================
 * Toba Bank · Raxador (divisão de contas)
 * Depende de ../assets/toba-common.js, bank-core.js e raxador-contas.js
 * (as contas moram lá, em centavos). Tela nova na v3.04.
 * ===================================================================== */
const RAX_KINDS = [
  { value: "✈️ Viagem", label: "✈️ Viagem", bank: "viagens" },
  { value: "🥩 Churrasco", label: "🥩 Churras", bank: "role" },
  { value: "🎉 Festinha / Rolê", label: "🎉 Festa", bank: "role" },
  { value: "🛒 Compras / Outros", label: "🛒 Compras", bank: "mercado" },
];

let raxOpenId = null;       // rolê aberto
let raxDraft = null;        // folha do rolê: { id, kind, people: [{ orig, name }], me }
let raxSplitDraft = null;   // folha do gasto: { id, mode, payer, rows: [{ name, on, text }] }
let raxEaten = 0;           // fatias que a pizza já mostrou comidas (pra animar só a nova)
let raxFreshPix = "";       // Pix que acabou de ser marcado

const raxMoney = (cents) => formatCurrency(cents / 100);
const raxGroups = () => db.splitterGroups || [];
const raxFind = (id) => raxGroups().find((g) => String(g.id) === String(id));
const raxEl = (id) => document.getElementById(id);
const raxEmoji = (g) => (g.category ? g.category.trim().split(" ")[0] : "🍕");
const raxNewId = () => `${Date.now()}`;

// Cor pela ordem no rolê: duas pessoas do mesmo rolê nunca ficam iguais (até 10)
const RAX_COLORS = ["azul", "laranja", "verde", "rosa", "roxo", "ouro", "agua", "coral", "lima", "anil"];
function raxColor(names, name) {
  const i = Math.max(0, names.indexOf(name));
  return `var(--c-${RAX_COLORS[i % RAX_COLORS.length]})`;
}

function raxFace(names, name, extra = "") {
  const letter = [...String(name || "?").trim()][0] || "?";
  return `<span class="rx-face${extra}" style="--cc:${raxColor(names, name)}" aria-hidden="true">${escapeHtml(letter.toUpperCase())}</span>`;
}

const raxSay = (name, me) => (name === me ? "Tu" : escapeHtml(name));

/* ---------------------------------------------------------------------
 * Lista de rolês
 * ------------------------------------------------------------------- */
function raxStatus(g, calc, me) {
  if (!calc.total) return { text: "Nenhum gasto ainda", cls: "" };
  if (calc.settled) return { text: "Tudo quitado 🍻", cls: "text-green" };
  const mine = calc.people.find((p) => p.name === me)?.balance || 0;
  if (mine > 0) return { text: `Tu recebe ${raxMoney(mine)}`, cls: "text-green" };
  if (mine < 0) return { text: `Tu deve ${raxMoney(-mine)}`, cls: "text-red" };
  return { text: `${calc.pix.length === 1 ? "Falta" : "Faltam"} ${calc.pix.length} Pix`, cls: "text-gold" };
}

function raxCardHtml(g) {
  const calc = calcRax(g);
  const names = raxNames(g);
  const me = raxMe(raxGroups(), g);
  const st = g.isFinished ? { text: "Encerrado", cls: "" } : raxStatus(g, calc, me);
  const faces = names.slice(0, 5).map((n) => raxFace(names, n)).join("");
  const more = names.length > 5 ? `<span class="rx-face is-more">+${names.length - 5}</span>` : "";
  return `
    <div class="rx-card${g.isFinished ? " is-done" : ""}" role="button" tabindex="0" data-click="openGroup" data-id="${escapeHtml(g.id)}">
      <span class="expense-icon" style="--cc:${tobaColorOf(g.category || "🍕")}" aria-hidden="true">${escapeHtml(raxEmoji(g))}</span>
      <span class="rx-card-name">${escapeHtml(g.name)}<small>${isoToBrDate(g.date)}</small></span>
      <b class="rx-card-total">${raxMoney(calc.total)}</b>
      <span class="rx-card-foot">
        <span class="rx-faces" role="img" aria-label="${escapeHtml(names.join(", "))}">${faces}${more}</span>
        <span class="rx-card-status ${st.cls}">${st.text}</span>
      </span>
    </div>`;
}

function renderSplitterScreen() {
  const groups = [...raxGroups()].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const active = groups.filter((g) => !g.isFinished);
  const done = groups.filter((g) => g.isFinished);

  raxEl("splitterActiveContainer").innerHTML = active.length
    ? active.map(raxCardHtml).join("")
    : tobaEmpty("🍕", "Nenhum rolê rolando", "Toque em <b>+ Rolê</b> e pare de fazer conta no guardanapo.");

  // Quanto falta pra tu, somando os rolês abertos
  let owed = 0, owe = 0;
  active.forEach((g) => {
    const mine = calcRax(g).people.find((p) => p.name === raxMe(groups, g))?.balance || 0;
    if (mine > 0) owed += mine;
    else owe -= mine;
  });
  const line = [
    owed ? `<span>Tu tem a receber<b class="text-green">${raxMoney(owed)}</b></span>` : "",
    owe ? `<span>Tu tem a pagar<b class="text-red">${raxMoney(owe)}</b></span>` : "",
  ].join("");
  raxEl("splitterMine").hidden = !line;
  raxEl("splitterMine").innerHTML = line;

  raxEl("splitterDone").hidden = !done.length;
  raxEl("splitterDoneCount").textContent = done.length;
  raxEl("splitterFinishedContainer").innerHTML = done.map(raxCardHtml).join("");
}

function toggleDoneGroups(el) {
  const open = raxEl("splitterDone").classList.toggle("expanded");
  el.setAttribute("aria-expanded", String(open));
}

/* ---------------------------------------------------------------------
 * 🍕 A pizza: cada fatia é um Pix. Pagou, a fatia some.
 * ------------------------------------------------------------------- */
function raxPizza(total, eaten) {
  const n = Math.max(1, total);
  const xy = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)].map((v) => v.toFixed(2)).join(" ");
  };
  const wedge = (from, to, r) =>
    n === 1
      ? `<circle cx="50" cy="50" r="${r}"/>`
      : `<path d="M50 50L${xy(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${xy(to, r)}Z"/>`;
  let html = '<circle class="rx-plate" cx="50" cy="50" r="48"/>';
  for (let i = 0; i < n; i++) {
    const from = (360 / n) * i, to = (360 / n) * (i + 1), mid = (from + to) / 2;
    const gone = i < eaten;
    if (gone && i < raxEaten) continue; // essa já foi faz tempo
    const [dx, dy] = xy(mid, 26).split(" ").map((v) => v - 50);
    const spots = n > 6 ? [[mid, 29]] : [[mid, 14], [mid - 68 / n, 30], [mid + 68 / n, 30]];
    html += `<g class="rx-slice${gone ? " is-eaten" : ""}" style="--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px;--i:${i}">
      <g class="rx-crust">${wedge(from, to, 44)}</g><g class="rx-cheese">${wedge(from, to, 37)}</g>
      <g class="rx-pep">${spots.map(([d, r]) => { const [x, y] = xy(d, r).split(" "); return `<circle cx="${x}" cy="${y}" r="4.6"/>`; }).join("")}</g></g>`;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${html}</svg>`;
}

/* ---------------------------------------------------------------------
 * Rolê aberto
 * ------------------------------------------------------------------- */
function openSplitterGroupView(groupId) {
  const g = raxFind(groupId);
  if (!g) return;
  raxOpenId = String(g.id);
  raxEaten = (g.payments || []).length;
  raxFreshPix = "";
  raxEl("rxTotal").rollShown = raxCents(0);
  renderGroup();
  switchView("splitterDetail");
  const view = raxEl("viewSplitterDetail");
  view.classList.remove("is-opening");
  void view.offsetWidth;
  view.classList.add("is-opening");
}

function renderGroup() {
  const g = raxFind(raxOpenId);
  if (!g) return;
  const calc = calcRax(g);
  const names = raxNames(g);
  const me = raxMe(raxGroups(), g);
  const mine = calc.people.find((p) => p.name === me);

  raxEl("detailSplitterTitle").textContent = `${raxEmoji(g)} ${g.name}`;
  raxEl("viewSplitterDetail").classList.toggle("is-finished", !!g.isFinished);

  // Topo: quanto deu, a pizza e a tua situação
  rollMoney(raxEl("rxTotal"), calc.total / 100);
  const eaten = calc.payments.length;
  const slices = eaten + calc.pix.length;
  const clean = calc.total > 0 && calc.settled;
  raxEl("rxPizza").innerHTML = raxPizza(slices || 6, slices ? eaten : 0) + (clean && slices ? '<span class="rx-cheers">🍻</span>' : "");
  raxEl("rxPizza").classList.toggle("is-clean", clean && slices > 0);
  raxEaten = eaten;
  let line = "";
  if (!calc.total) line = "Ninguém gastou nada ainda.";
  else if (g.isFinished) line = calc.settled ? "Encerrado e quitado 🍻" : "Rolê encerrado.";
  else if (calc.settled) line = '<b class="text-green">Tudo quitado!</b> Ninguém deve nada 🍻';
  else if (mine && mine.balance > 0) line = `Tu recebe <b class="text-green">${raxMoney(mine.balance)}</b>`;
  else if (mine && mine.balance < 0) line = `Tu deve <b class="text-red">${raxMoney(-mine.balance)}</b>`;
  else if (mine) line = "Tu tá quite, falta o resto da tropa.";
  else line = `${calc.pix.length === 1 ? "Falta" : "Faltam"} <b>${calc.pix.length} Pix</b> pra quitar`;
  raxEl("rxLine").innerHTML = line;

  raxEl("openAddSplitterExpenseBtn").hidden = g.isFinished;
  raxEl("rxShareBtn").hidden = !calc.total;

  // Sem saber quem é "tu", o Toba pergunta uma vez
  raxEl("rxWho").hidden = !!me || !calc.total || g.isFinished;
  raxEl("rxWhoChips").innerHTML = names.map((n) => `<button type="button" class="rx-chip" data-click="pickMe" data-name="${escapeHtml(n)}">${raxFace(names, n)}${escapeHtml(n)}</button>`).join("");

  renderPix(g, calc, names, me);
  renderPeople(g, calc, names, me);
  renderExpenses(g, names, me);

  const finish = raxEl("splitterToggleFinishBtnView");
  finish.hidden = !calc.total && !g.isFinished;
  finish.textContent = g.isFinished ? "🔄 Reabrir rolê" : "🏁 Encerrar rolê";
  finish.className = `btn ${clean && !g.isFinished ? "btn-primary" : "btn-secondary"} rx-finish`;
}

function renderPix(g, calc, names, me) {
  raxEl("rxPixTitle").hidden = !calc.total || (g.isFinished && !calc.payments.length);
  const mineFirst = (a, b) => (b.from === me || b.to === me) - (a.from === me || a.to === me);
  const row = (p, done) => {
    const verb = done ? "pagou" : "paga";
    const who = `<b>${raxSay(p.from, me)}</b> ${done ? "já " : ""}${p.to === me ? `te ${verb}` : `${verb} <b>${escapeHtml(p.to)}</b>`}`;
    const cents = done ? p.cents : p.amount;
    const label = `${p.from} pagou ${raxMoney(cents)} pra ${p.to}`;
    const btn = g.isFinished ? "" : done
      ? `<button type="button" class="toba-go" aria-pressed="true" aria-label="Desfazer: ${escapeHtml(label)}" data-click="undoPix" data-id="${escapeHtml(p.id)}">✓</button>`
      : `<button type="button" class="toba-go" aria-pressed="false" aria-label="Marcar: ${escapeHtml(label)}" data-click="payPix" data-from="${escapeHtml(p.from)}" data-to="${escapeHtml(p.to)}" data-cents="${cents}">✓</button>`;
    return `<div class="rx-pix${done ? " is-paid" : ""}${done && p.id === raxFreshPix ? " is-fresh" : ""}">
      <span class="rx-pix-faces">${raxFace(names, p.from)}<i aria-hidden="true">›</i>${raxFace(names, p.to)}</span>
      <span class="rx-pix-text"><span>${who}</span><strong>${raxMoney(cents)}</strong></span>${btn}</div>`;
  };
  // encerrado sem marcar nada (rolê antigo): não fica cobrando
  const open = g.isFinished ? [] : [...calc.pix].sort(mineFirst);
  raxEl("rxPix").innerHTML = calc.total
    ? open.map((p) => row(p, false)).join("") + calc.payments.map((p) => row(p, true)).join("")
    : "";
}

function renderPeople(g, calc, names, me) {
  const people = calc.people.filter((p) => p.paid || p.used || p.balance);
  raxEl("rxPeopleBox").hidden = !people.length;
  const max = Math.max(1, ...people.map((p) => Math.abs(p.balance)));
  raxEl("rxPeople").innerHTML = people.map((p) => {
    const w = (Math.abs(p.balance) / max) * 50;
    const side = p.balance > 0 ? "is-plus" : "is-minus";
    const value = p.balance > 0
      ? `<b class="text-green">recebe ${raxMoney(p.balance)}</b>`
      : p.balance < 0 ? `<b class="text-red">deve ${raxMoney(-p.balance)}</b>` : "<b>quite ✓</b>";
    return `<div class="rx-person" style="--cc:${raxColor(names, p.name)}">
      ${raxFace(names, p.name)}
      <span class="rx-person-top"><span class="rx-person-name">${escapeHtml(p.name)}${p.name === me ? ' <em>tu</em>' : ""}${p.gone ? " <em>saiu do rolê</em>" : ""}</span>${value}</span>
      <span class="rx-balance" aria-hidden="true">${p.balance ? `<i class="${side}" style="width:${w.toFixed(1)}%"></i>` : ""}</span>
      <span class="rx-person-sub">pagou ${raxMoney(p.paid)}, usou ${raxMoney(p.used)}</span>
    </div>`;
  }).join("");

  // Minha parte vira gasto no Gastos (só com toque: a compra pode já estar lá)
  const mine = people.find((p) => p.name === me);
  const tx = g.txId ? (db.transactions || []).find((t) => String(t.id) === String(g.txId)) : null;
  const btn = raxEl("rxToBank");
  btn.hidden = !mine || !mine.used;
  if (btn.hidden) return;
  const same = tx && raxCents(tx.amount) === mine.used;
  btn.disabled = !!same;
  btn.textContent = same
    ? `✅ Tua parte já tá no Gastos`
    : tx ? `👛 Mudar pra ${raxMoney(mine.used)} no Gastos` : `👛 Pôr ${raxMoney(mine.used)} no Gastos`;
}

function renderExpenses(g, names, me) {
  const list = raxEl("splitterExpensesList");
  const expenses = [...(g.expenses || [])];
  if (!expenses.length) {
    list.innerHTML = tobaEmpty("🧾", "Nenhum gasto no rolê", g.isFinished ? "" : "Alguém pagou algo? Toque em <b>+ Gasto</b>.", { compact: true });
    return;
  }
  const dayOf = (e) => e.date || g.date || "";
  expenses.sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || (parseInt(b.id) || 0) - (parseInt(a.id) || 0));
  let day = null;
  list.innerHTML = expenses.map((e) => {
    const parts = raxExpenseParts(e, g.members || []);
    const who = Object.keys(parts).filter((n) => parts[n] > 0);
    const mine = parts[me] || 0;
    const split = who.length === names.length ? "pra todos" : who.length === 1 ? (who[0] === e.payer ? "só pra si" : `pra ${who[0] === me ? "tu" : escapeHtml(who[0])}`) : `pra ${who.length}`;
    const head = dayOf(e) !== day ? `<div class="rx-day">${isoToBrDate(dayOf(e))}</div>` : "";
    day = dayOf(e);
    return `${head}<div class="expense-item" role="button" tabindex="0" data-click="editSplitterExpense" data-id="${escapeHtml(e.id)}">
      ${raxFace(names, e.payer)}
      <span class="expense-details"><span class="expense-desc">${escapeHtml(e.desc)}</span>
      <span class="expense-meta">${raxSay(e.payer, me)} pagou ${split}</span></span>
      <span class="rx-exp-side"><b>${formatCurrency(e.amount)}</b>${me ? `<small>${mine ? `tua parte ${raxMoney(mine)}` : "tu tá fora"}</small>` : ""}</span>
    </div>`;
  }).join("");
}

function pickMe(el) {
  const name = el.dataset.name;
  bankCommit(() => { raxFind(raxOpenId).me = name; });
}

/* ---------------------------------------------------------------------
 * Pix pago, encerrar, mandar no grupo, minha parte no Gastos
 * ------------------------------------------------------------------- */
function payPix(el) {
  const { from, to, cents } = el.dataset;
  const id = raxNewId();
  raxFreshPix = id;
  tobaSaved("");
  const ok = bankCommit(() => {
    const g = raxFind(raxOpenId);
    if (!g.payments) g.payments = [];
    g.payments.push({ id, from, to, amount: Number(cents) / 100, date: toIsoDate() });
  });
  if (!ok) return;
  tobaSaved(calcRax(raxFind(raxOpenId)).settled ? "🍻 Rolê quitado! Ninguém deve nada" : `✅ ${from} pagou ${raxMoney(Number(cents))}`);
  const done = document.querySelector(`[data-click="undoPix"][data-id="${id}"]`);
  done?.focus({ preventScroll: true });
}

function undoPix(el) {
  raxFreshPix = "";
  bankCommit(() => {
    const g = raxFind(raxOpenId);
    g.payments = (g.payments || []).filter((p) => String(p.id) !== el.dataset.id);
  });
}

async function toggleSplitterFinished() {
  const g = raxFind(raxOpenId);
  if (!g) return;
  const calc = calcRax(g);
  if (!g.isFinished && !calc.settled) {
    const left = calc.pix.reduce((a, p) => a + p.amount, 0);
    const ok = await showPageMessage(`Ainda ${calc.pix.length === 1 ? "falta" : "faltam"} ${calc.pix.length} Pix, no total de ${raxMoney(left)}. Encerrar assim mesmo?`, {
      title: "Tem gente devendo", icon: "👀", confirm: true, confirmLabel: "Encerrar",
    });
    if (!ok) return;
  }
  const ending = !g.isFinished;
  const ok = bankCommit(() => {
    const x = raxFind(raxOpenId);
    x.isFinished = !x.isFinished;
  });
  if (ok && ending) {
    tobaSaved("🏁 Rolê encerrado");
    switchView("splitter");
  }
}

function raxShareText(g) {
  const calc = calcRax(g);
  const lines = [`🍕 *${g.name}*`, `Deu ${raxMoney(calc.total)} no total`, ""];
  if (calc.settled) lines.push("Tudo quitado! 🍻");
  else calc.pix.forEach((p) => lines.push(`👉 *${p.from}* paga ${raxMoney(p.amount)} pra *${p.to}*`));
  calc.payments.forEach((p) => lines.push(`✅ ${p.from} já pagou ${raxMoney(p.cents)} pra ${p.to}`));
  lines.push("", "🧾 *Gastos*");
  (g.expenses || []).forEach((e) => lines.push(`- ${e.desc}: ${formatCurrency(e.amount)} (${e.payer} pagou)`));
  lines.push("", "👥 *Parte de cada um*");
  calc.people.filter((p) => p.used).forEach((p) => lines.push(`- ${p.name}: ${raxMoney(p.used)}`));
  return lines.join("\n").replace(/\u00a0/g, " ");
}

async function shareGroup() {
  const g = raxFind(raxOpenId);
  if (!g) return;
  const text = raxShareText(g);
  if (navigator.share) {
    try {
      await navigator.share({ title: g.name, text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return; // desistiu de mandar
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Copiado! Cola no grupo da tropa.");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

async function sendPartToBank() {
  const g = raxFind(raxOpenId);
  const me = raxMe(raxGroups(), g);
  const mine = calcRax(g).people.find((p) => p.name === me);
  if (!mine || !mine.used) return;
  const old = g.txId && (db.transactions || []).some((t) => String(t.id) === String(g.txId));
  const today = toIsoDate();
  const date = g.date && g.date < today ? g.date : today;
  if (!old) {
    const ok = await showPageMessage(`Entram ${raxMoney(mine.used)} no Gastos, no dia ${isoToBrDate(date)}. Se tu já lançou lá alguma compra desse rolê, ela conta duas vezes.`, {
      title: "Lançar tua parte?", icon: "👛", confirm: true, confirmLabel: "Lançar",
    });
    if (!ok) return;
  }
  const id = raxNewId();
  const saved = bankCommit(() => {
    const x = raxFind(raxOpenId);
    const tx = old && db.transactions.find((t) => String(t.id) === String(x.txId));
    if (tx) tx.amount = mine.used / 100;
    else {
      if (!db.transactions) db.transactions = [];
      const kind = RAX_KINDS.find((k) => k.value === x.category);
      db.transactions.push({ id, description: `🍕 ${x.name}`, amount: mine.used / 100, category: kind ? kind.bank : "role", date });
      x.txId = id;
    }
  });
  if (saved) tobaSaved(`👛 ${raxMoney(mine.used)} no Gastos`);
}

/* ---------------------------------------------------------------------
 * Folha do rolê: criar e editar
 * ------------------------------------------------------------------- */
function openGroupSheet(g) {
  const known = raxGroups().map((x) => raxMe(raxGroups(), x)).filter(Boolean);
  const me = g ? raxMe(raxGroups(), g) : known[known.length - 1] || "";
  raxDraft = {
    id: g ? String(g.id) : "",
    kind: g ? g.category : RAX_KINDS[2].value,
    people: g ? (g.members || []).map((n) => ({ orig: n, name: n })) : [{ orig: "", name: me }],
    me: g ? (g.members || []).indexOf(me) : 0,
  };
  raxEl("groupSheetTitle").textContent = g ? "✏️ Editar rolê" : "🍕 Novo rolê";
  raxEl("groupName").value = g ? g.name : "";
  raxEl("groupDate").value = g ? g.date : toIsoDate();
  raxEl("groupAddPerson").value = "";
  raxEl("groupDelete").hidden = !g;
  raxEl("groupSave").textContent = g ? "Salvar" : "Criar rolê";
  renderKinds();
  renderDraftPeople();
  openTobaModal("groupModal");
  if (!g) setTimeout(() => raxEl("groupName").focus(), 100);
}

function renderKinds() {
  const kinds = RAX_KINDS.some((k) => k.value === raxDraft.kind) || !raxDraft.kind
    ? RAX_KINDS : [...RAX_KINDS, { value: raxDraft.kind, label: raxDraft.kind }]; // rolê antigo com outro tipo
  raxEl("groupKinds").innerHTML = kinds.map((k) =>
    `<button type="button" class="rx-chip" aria-pressed="${k.value === raxDraft.kind}" data-click="pickKind" data-kind="${escapeHtml(k.value)}">${escapeHtml(k.label)}</button>`).join("");
}

function renderDraftPeople() {
  raxEl("groupPeople").innerHTML = raxDraft.people.map((p, i) => `
    <div class="rx-edit-person">
      <span class="rx-face" style="--cc:var(--c-${RAX_COLORS[i % RAX_COLORS.length]})" aria-hidden="true">${escapeHtml(([...p.name.trim()][0] || "?").toUpperCase())}</span>
      <input type="text" class="form-control" id="groupPerson${i}" value="${escapeHtml(p.name)}" placeholder="${i ? "Nome" : "Teu nome"}" aria-label="Nome da pessoa ${i + 1}" autocomplete="off" maxlength="30" data-input="typePerson" data-index="${i}">
      <button type="button" class="rx-me" aria-pressed="${raxDraft.me === i}" aria-label="Sou eu" data-click="pickDraftMe" data-index="${i}">eu</button>
      <button type="button" class="rx-x" aria-label="Tirar ${escapeHtml(p.name || "essa pessoa")}" data-click="removePerson" data-index="${i}">✕</button>
    </div>`).join("");
  // Quem já rachou contigo antes: só tocar
  const here = raxDraft.people.map((p) => p.name.trim().toLowerCase());
  const seen = new Map();
  raxGroups().forEach((g) => (g.members || []).forEach((n) => seen.set(n, (seen.get(n) || 0) + 1)));
  const known = [...seen].sort((a, b) => b[1] - a[1]).map(([n]) => n).filter((n) => !here.includes(n.toLowerCase())).slice(0, 8);
  raxEl("groupKnown").hidden = !known.length;
  raxEl("groupKnown").innerHTML = known.map((n) => `<button type="button" class="rx-chip" data-click="addKnown" data-name="${escapeHtml(n)}">+ ${escapeHtml(n)}</button>`).join("");
}

function addDraftPerson(name) {
  // "Gon, Killua" de uma vez também vale
  name.split(",").map((n) => n.trim()).filter(Boolean).forEach((n) => {
    if (raxDraft.people.some((p) => p.name.trim().toLowerCase() === n.toLowerCase())) return;
    raxDraft.people.push({ orig: "", name: n });
  });
  renderDraftPeople();
}

function addTypedPerson() {
  const input = raxEl("groupAddPerson");
  if (input.value.trim()) addDraftPerson(input.value);
  input.value = "";
  input.focus();
}

function typePerson(el) {
  raxDraft.people[Number(el.dataset.index)].name = el.value;
  el.previousElementSibling.textContent = ([...el.value.trim()][0] || "?").toUpperCase();
}

function removePerson(el) {
  const i = Number(el.dataset.index);
  const p = raxDraft.people[i];
  const g = raxDraft.id && raxFind(raxDraft.id);
  if (g && p.orig && raxHasHistory(g, p.orig)) {
    showPageMessage(`${escapeHtml(p.orig)} já tá em algum gasto ou Pix desse rolê. Tira dos gastos primeiro, ou só troca o nome aqui.`, { title: "Não dá pra tirar", icon: "🧾" });
    return;
  }
  raxDraft.people.splice(i, 1);
  if (raxDraft.me === i) raxDraft.me = -1;
  else if (raxDraft.me > i) raxDraft.me--;
  renderDraftPeople();
}

function saveGroup() {
  if (raxEl("groupAddPerson").value.trim()) addTypedPerson(); // digitou e não tocou no +
  const name = raxEl("groupName").value.trim();
  const date = raxEl("groupDate").value;
  const people = raxDraft.people.map((p, i) => ({ orig: p.orig, name: p.name.trim(), me: i === raxDraft.me })).filter((p) => p.name || p.orig);
  const warn = (text, title, icon, focus) => showPageMessage(text, { title, icon }).then(() => focus && raxEl(focus)?.focus());
  if (!name) return warn("Dá um nome pro rolê!", "Quase lá", "✍️", "groupName");
  if (!date) return warn("Quando foi o rolê?", "Faltou a data", "📅", "groupDate");
  if (people.some((p) => !p.name)) return warn("Tem gente sem nome na lista.", "Quem é esse?", "👤");
  const low = people.map((p) => p.name.toLowerCase());
  const twice = people.find((p, i) => low.indexOf(p.name.toLowerCase()) !== i);
  if (twice) return warn(`Tem mais de um "${escapeHtml(twice.name)}". Bota um apelido pra diferenciar.`, "Nome repetido", "👯");
  if (people.length < (raxDraft.id ? 1 : 2)) return warn("Bota pelo menos mais uma pessoa pra rachar.", "Rolê de um só?", "🥲", "groupAddPerson");

  const id = raxDraft.id || raxNewId();
  const isNew = !raxDraft.id;
  const mine = people.find((p) => p.me)?.name;
  const ok = bankCommit(() => {
    if (!db.splitterGroups) db.splitterGroups = [];
    let g = raxFind(id);
    if (!g) {
      g = { id, name, category: raxDraft.kind, date, members: [], expenses: [], isFinished: false };
      db.splitterGroups.push(g);
    }
    raxRename(g, Object.fromEntries(people.filter((p) => p.orig && p.orig !== p.name).map((p) => [p.orig, p.name])));
    Object.assign(g, { name, category: raxDraft.kind, date, members: people.map((p) => p.name) });
    if (mine) g.me = mine;
    else delete g.me;
  });
  if (!ok) return; // a folha fica aberta com tudo que foi digitado
  closeTobaModal("groupModal");
  if (isNew) openSplitterGroupView(id);
}

async function deleteSplitterGroup() {
  const ok = await showPageMessage("O rolê e todos os gastos dele somem. Sem volta!", {
    title: "Apagar rolê?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!ok) return;
  const id = raxDraft.id;
  if (!bankCommit(() => { db.splitterGroups = raxGroups().filter((g) => String(g.id) !== id); })) return;
  closeTobaModal("groupModal");
  switchView("splitter");
}

/* ---------------------------------------------------------------------
 * Folha do gasto
 * ------------------------------------------------------------------- */
function openSplitterExpenseModal(expenseId = null) {
  const g = raxFind(raxOpenId);
  if (!g) return;
  if (g.isFinished) {
    showPageMessage("Esse rolê tá encerrado. Reabre ele pra mexer nos gastos.", { title: "Rolê encerrado", icon: "🏁" });
    return;
  }
  const exp = expenseId ? (g.expenses || []).find((e) => String(e.id) === String(expenseId)) : null;
  if (expenseId && !exp) return;
  const members = g.members || [];
  if (!members.length) {
    showPageMessage("Toque no ✏️ e bota a tropa primeiro.", { title: "Rolê sem ninguém", icon: "👥" });
    return;
  }

  // Quem saiu da lista mas tá neste gasto continua aparecendo
  const weights = exp ? raxWeights(exp, members) : Object.fromEntries(members.map((n) => [n, 1]));
  const names = [...new Set([...members, ...(exp ? [exp.payer, ...Object.keys(weights)] : [])])].filter(Boolean);
  const on = Object.values(weights);
  const sum = on.reduce((a, v) => a + v, 0);
  const equal = on.every((v) => Math.abs(v - on[0]) < 0.06);
  const pct = (n) => ((weights[n] || 0) / sum) * 100;
  const round = names.every((n) => Math.abs(pct(n) - Math.round(pct(n) * 10) / 10) < 1e-6);
  const mode = equal ? "igual" : round ? "pct" : "valor";
  const parts = exp ? raxExpenseParts(exp, members) : {};
  raxSplitDraft = {
    id: exp ? String(exp.id) : "",
    mode,
    payer: exp ? exp.payer : raxMe(raxGroups(), g) || members[0],
    names,
    rows: names.map((name) => ({
      name,
      on: (weights[name] || 0) > 0,
      text: equal || !weights[name] ? "" : mode === "pct" ? String(Math.round(pct(name) * 10) / 10).replace(".", ",") : formatMoneyInput((parts[name] || 0) / 100),
    })),
  };
  raxEl("splitterExpenseModalTitle").textContent = exp ? "✏️ Editar gasto" : "💸 Novo gasto";
  raxEl("splitterExpenseAmount").value = exp ? formatMoneyInput(exp.amount) : "";
  raxEl("splitterExpenseDesc").value = exp ? exp.desc : "";
  raxEl("splitterExpenseDate").value = exp ? exp.date || g.date : g.date || toIsoDate();
  raxEl("deleteSplitterExpenseBtn").hidden = !exp;
  renderPayers();
  renderSplitMode();
  openTobaModal("newSplitterExpenseModal");
  if (!exp) setTimeout(() => raxEl("splitterExpenseAmount").focus(), 100);
}

function renderPayers() {
  const { names, payer } = raxSplitDraft;
  raxEl("payerChips").innerHTML = names.map((n) =>
    `<button type="button" class="rx-chip" aria-pressed="${n === payer}" data-click="pickPayer" data-name="${escapeHtml(n)}">${raxFace(names, n)}${escapeHtml(n)}</button>`).join("");
}

function renderSplitMode() {
  const { mode, rows, names } = raxSplitDraft;
  document.querySelectorAll("#splitModes [data-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  });
  raxEl("splitterExpenseSharesContainer").innerHTML = rows.map((r, i) => {
    const input = mode === "igual" || !r.on ? "" : `<span class="rx-share-input">
      <input type="text" class="form-control${mode === "valor" ? " smart-money" : ""}" inputmode="${mode === "valor" ? "numeric" : "decimal"}" value="${escapeHtml(r.text)}" aria-label="${mode === "valor" ? "Valor" : "Porcentagem"} de ${escapeHtml(r.name)}" autocomplete="off" data-input="typeShare" data-index="${i}">${mode === "pct" ? "%" : ""}</span>`;
    return `<div class="rx-share${r.on ? "" : " is-off"}">
      <button type="button" class="rx-share-who" aria-pressed="${r.on}" data-click="toggleShare" data-index="${i}">${raxFace(names, r.name)}<span>${escapeHtml(r.name)}</span></button>
      ${input}<b class="rx-share-part" data-part="${i}"></b></div>`;
  }).join("");
  updateSplit();
}

function readSplit() {
  const { mode, rows } = raxSplitDraft;
  const total = raxCents(getMoney("splitterExpenseAmount"));
  const value = (r) => {
    if (mode === "igual" || !r.text.trim()) return null;
    return mode === "valor" ? Number(r.text.replace(/\./g, "").replace(",", ".")) || 0 : parseTobaDecimal(r.text) || 0;
  };
  return { total, ...raxReadSplit(mode, rows.map((r) => ({ name: r.name, on: r.on, value: value(r) })), total) };
}

// Só os textos mudam: quem tá digitando não perde o campo
function updateSplit() {
  const { mode, rows } = raxSplitDraft;
  const s = readSplit();
  rows.forEach((r, i) => {
    const part = document.querySelector(`[data-part="${i}"]`);
    const input = document.querySelector(`#splitterExpenseSharesContainer input[data-index="${i}"]`);
    const cents = s.parts[r.name] || 0;
    part.hidden = mode === "valor" && r.on;
    part.textContent = !r.on ? "fora" : s.total ? raxMoney(cents) : "";
    if (input) {
      input.placeholder = mode === "valor"
        ? (cents ? formatMoneyInput(cents / 100) : "0,00")
        : String(Math.round((s.shares[r.name] || 0) * 10) / 10).replace(".", ",");
    }
  });
  const hint = raxEl("splitHint");
  const unit = mode === "valor" ? raxMoney(Math.abs(s.left)) : `${String(Math.abs(s.left) / 1000).replace(".", ",")}%`;
  const text = {
    ninguem: "Toque em quem entra na conta.",
    passou: `Passou ${unit} do total.`,
    falta: `Ainda ${mode === "valor" && s.left === 100 ? "falta" : "faltam"} ${unit}.`,
    "sobrou-nada": "Já fechou o total: tira quem ficou em branco ou bota o valor dele.",
  }[s.error] || (mode === "igual" ? "Toque num nome pra tirar da conta." : "Quem ficar em branco divide o que sobrar.");
  const bad = !!s.error && (mode === "pct" || s.total > 0 || s.error === "ninguem");
  hint.textContent = bad || mode !== "valor" || s.total ? text : "Bota o valor do gasto lá em cima primeiro.";
  hint.classList.toggle("is-bad", bad);
}

function setSplitMode(el) {
  const d = raxSplitDraft;
  if (d.mode === el.dataset.mode) return;
  d.mode = el.dataset.mode;
  d.rows.forEach((r) => (r.text = "")); // R$ e % não se misturam
  renderSplitMode();
}

function toggleShare(el) {
  const i = Number(el.dataset.index);
  const r = raxSplitDraft.rows[i];
  r.on = !r.on;
  r.text = "";
  renderSplitMode();
  document.querySelector(`[data-click="toggleShare"][data-index="${i}"]`)?.focus({ preventScroll: true });
}

function saveSplitterExpense() {
  const s = readSplit();
  const d = raxSplitDraft;
  const warn = (text, title, icon, focus) => showPageMessage(text, { title, icon }).then(() => focus && raxEl(focus)?.focus());
  if (s.total <= 0) return warn("Quanto deu essa conta?", "Faltou o valor", "✍️", "splitterExpenseAmount");
  if (s.error) return warn(raxEl("splitHint").textContent, "A conta não fecha", "🧮");
  const date = raxEl("splitterExpenseDate").value;
  if (!date) return warn("Que dia foi esse gasto?", "Faltou a data", "📅", "splitterExpenseDate");
  const id = d.id || raxNewId();
  const data = { id, desc: raxEl("splitterExpenseDesc").value.trim() || "Gasto do rolê", amount: s.total / 100, payer: d.payer, date, shares: s.shares };
  raxFreshPix = "";
  const ok = bankCommit(() => {
    const g = raxFind(raxOpenId);
    if (!g.expenses) g.expenses = [];
    const i = g.expenses.findIndex((e) => String(e.id) === id);
    if (i < 0) g.expenses.push(data);
    else {
      const { involved, ...old } = g.expenses[i]; // a divisão nova substitui a do formato antigo
      g.expenses[i] = { ...old, ...data };
    }
  });
  if (ok) closeTobaModal("newSplitterExpenseModal");
}

async function deleteSplitterExpenseFromModal() {
  const ok = await showPageMessage("Esse gasto sai da divisão do rolê.", {
    title: "Apagar gasto?", icon: "🗑️", confirm: true, confirmLabel: "Apagar",
  });
  if (!ok) return;
  const id = raxSplitDraft.id;
  if (bankCommit(() => {
    const g = raxFind(raxOpenId);
    g.expenses = (g.expenses || []).filter((e) => String(e.id) !== id);
  })) closeTobaModal("newSplitterExpenseModal");
}

/* NAVEGAÇÃO ENTRE AS TELAS DO MÓDULO */
function switchView(viewName) {
  const detail = viewName === "splitterDetail";
  raxEl("viewSplitter").classList.toggle("active", !detail);
  raxEl("viewSplitterDetail").classList.toggle("active", detail);
  window.scrollTo(0, 0);
  // "+ Rolê" só faz sentido na lista; no detalhe o "‹" volta para ela.
  raxEl("headerAddBtn").hidden = detail;
  if (detail) {
    tobaSetHeader({ page: "🍕 Raxador › Rolê", back: "backToSplitter" });
  } else {
    raxOpenId = null;
    tobaSetHeader({ page: "🍕 Raxador" });
    renderSplitterScreen();
  }
}

// Redesenha a tela depois de cada gravação no banco.
function onBankDataSaved() {
  raxEl("viewSplitterDetail").classList.remove("is-opening"); // a entrada só toca ao abrir
  if (raxOpenId && raxFind(raxOpenId)) renderGroup();
  else renderSplitterScreen();
}

tobaActions({
  newSplitterGroup: () => openGroupSheet(null),
  editGroup: () => openGroupSheet(raxFind(raxOpenId)),
  saveGroup,
  pickKind: (el) => { raxDraft.kind = el.dataset.kind; renderKinds(); },
  typePerson,
  addTypedPerson,
  addKnown: (el) => addDraftPerson(el.dataset.name),
  pickDraftMe: (el) => { raxDraft.me = Number(el.dataset.index); renderDraftPeople(); },
  removePerson,
  openGroup: (el) => openSplitterGroupView(el.dataset.id),
  backToSplitter: () => switchView("splitter"),
  toggleDoneGroups,
  pickMe,
  payPix,
  undoPix,
  shareGroup,
  sendPartToBank,
  toggleSplitterFinished,
  deleteSplitterGroup,
  newSplitterExpense: () => openSplitterExpenseModal(),
  editSplitterExpense: (el) => openSplitterExpenseModal(el.dataset.id),
  pickPayer: (el) => { raxSplitDraft.payer = el.dataset.name; renderPayers(); },
  setSplitMode,
  toggleShare,
  typeShare: (el) => { raxSplitDraft.rows[Number(el.dataset.index)].text = el.value; updateSplit(); },
  updateSplit: () => updateSplit(),
  saveSplitterExpense,
  deleteSplitterExpenseFromModal,
});

// Enter no "adicionar pessoa" põe a pessoa em vez de salvar o rolê
document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.target.id !== "groupAddPerson") return;
  if (!event.target.value.trim()) return;
  event.preventDefault();
  addTypedPerson();
});

document.addEventListener("DOMContentLoaded", () => {
  loadDatabase();
  switchView("splitter");
  // v3.17: o Toba Places manda o rolê pronto (?novo=<nome>&data=). Só preenche: gravar é no Criar rolê
  const params = new URLSearchParams(window.location.search);
  if (!params.get("novo") || !isDbLoaded) return;
  window.history.replaceState({}, document.title, window.location.pathname);
  openGroupSheet(null);
  raxEl("groupName").value = params.get("novo").slice(0, 60);
  if (/^\d{4}-\d{2}-\d{2}$/.test(params.get("data") || "")) raxEl("groupDate").value = params.get("data");
});
