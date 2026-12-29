/* =====================================================================
 * Toba Health · Pesagem · 📥 Colar do Cloba (v2.99)
 * O print da balança vai pro chat, o Cloba devolve o texto e ele entra aqui:
 *   PESAGEM | 29/12/2026 | 07:30
 *   - Peso | 82,50 kg
 *   - Gordura | 18,5 %
 * Uma linha por número, só "Peso" é obrigatório. Várias pesagens = vários
 * PESAGEM no mesmo texto. Nada é gravado antes da prévia.
 * Depende de health-core.js e pesagem.js (cores, rótulos e updateUI).
 * ===================================================================== */

// Nome da linha -> campo do weighIns, com o menor e o maior valor que faz sentido
const WEIGH_PASTE_FIELDS = [
  { key: "weight", names: ["peso", "peso atual"], min: 20, max: 350 },
  { key: "score", names: ["pontuacao corporal", "pontuacao", "nota"], min: 0, max: 100 },
  { key: "fat", names: ["gordura corporal", "gordura"], min: 2, max: 75 },
  { key: "muscle", names: ["massa muscular", "musculo", "musculos"], min: 10, max: 200 },
  { key: "water", names: ["agua", "agua corporal"], min: 15, max: 85 },
  { key: "bmr", names: ["metabolismo basal", "basal", "metabolismo"], min: 500, max: 6000 },
  { key: "visceral", names: ["gordura visceral", "visceral"], min: 1, max: 60 },
  { key: "protein", names: ["proteina", "proteinas"], min: 2, max: 40 },
  { key: "bone", names: ["massa ossea", "ossos", "osso"], min: 0.5, max: 10 },
  { key: "bodyAge", names: ["idade corporal", "idade"], min: 5, max: 120 },
];
// A balança mostra, mas o Toba calcula sozinho ou não guarda
const WEIGH_PASTE_IGNORED = ["imc", "peso ideal"];

const weighPasteClean = (line) => line.replace(/\*\*|`/g, "").trim();
const weighPasteIsHead = (line) => /^[^\p{L}\d]*pesagem\s*(\||:?$)/iu.test(line);
const weighPasteName = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").trim();

// "91,30 kg" -> 91.3 · "1.750 kcal" -> 1750 (ponto de milhar) · "29.3" -> 29.3
function weighPasteNumber(text) {
  const match = String(text || "").trim().match(/^(\d[\d.,]*)\s*(?:kg|kcal|%|anos?|a)?$/i);
  if (!match) return null;
  let digits = match[1];
  if (digits.includes(",")) digits = digits.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,2}\.\d{3}$/.test(digits)) digits = digits.replace(".", "");
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}

// Data escrita -> "AAAA-MM-DD". Sem ano = a última vez que esse dia passou. Futuro ou dia que não existe = ""
function weighPasteDay(col, today) {
  if (/^hoje$/i.test(col)) return today;
  if (/^ontem$/i.test(col)) return tobaAddDays(today, -1);
  const m = col.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/);
  if (!m) return "";
  const thisYear = Number(today.slice(0, 4));
  const years = m[3] ? [Number(m[3].length === 2 ? `20${m[3]}` : m[3])] : [thisYear, thisYear - 1];
  const days = years.map((y) => `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return days.find((d) => d <= today && !isNaN(new Date(`${d}T12:00:00`)) && toIsoDate(new Date(`${d}T12:00:00`)) === d) || "";
}

// now = "AAAA-MM-DDTHH:MM"
function weighParsePaste(text, now) {
  const today = now.slice(0, 10);
  const found = [];
  const errors = [];
  let current = null;
  String(text || "").split(/\r?\n/).forEach((raw) => {
    const line = weighPasteClean(raw);
    if (!line) return;
    if (weighPasteIsHead(line)) {
      current = { day: today, time: "", values: {}, bad: false };
      line.split("|").slice(1).map((c) => c.trim()).filter(Boolean).forEach((col) => {
        const hour = col.match(/^(\d{1,2})[:h](\d{2})?$/i);
        if (hour && Number(hour[1]) < 24 && Number(hour[2] || 0) < 60) {
          current.time = `${hour[1].padStart(2, "0")}:${hour[2] || "00"}`;
          return;
        }
        const day = weighPasteDay(col, today);
        if (day) current.day = day;
        else { errors.push(`Não entendi a data "${col}"`); current.bad = true; }
      });
      found.push(current);
      return;
    }
    // o chat às vezes come o tracinho da lista: com "|" é número do mesmo jeito
    if (!current || !line.includes("|")) return;
    const cols = line.replace(/^[-•*]\s*/, "").split("|").map((c) => c.trim());
    const name = weighPasteName(cols[0]);
    if (WEIGH_PASTE_IGNORED.includes(name)) return;
    const field = WEIGH_PASTE_FIELDS.find((f) => f.names.includes(name));
    if (!field) { errors.push(`Não conheço "${cols[0]}"`); return; }
    const value = weighPasteNumber(cols[1]);
    if (value === null || value < field.min || value > field.max) { errors.push(`${cols[0]} com valor estranho: "${cols[1] || ""}"`); return; }
    current.values[field.key] = value;
  });
  const weighs = [];
  found.forEach((w) => {
    if (w.bad) return;
    if (!w.values.weight) { errors.push(`Faltou o peso na pesagem de ${isoToBrDate(w.day)}`); return; }
    const date = `${w.day}T${w.time || (w.day === today ? now.slice(11, 16) : "12:00")}`;
    const twin = weighs.find((x) => x.date === date); // a mesma pesagem veio repetida no texto
    if (twin) Object.assign(twin.values, w.values);
    else weighs.push({ date, hasTime: Boolean(w.time), values: w.values });
  });
  return { weighs, errors };
}

// Pra onde vai cada pesagem: completa uma que já existe no dia ou entra como nova.
// choice[i] = id escolhido na prévia ("" = nova)
function weighPasteRows(list, weighs, choice = {}) {
  const used = new Set();
  return weighs.map((w, i) => {
    const sameDay = list.filter((x) => String(x.date).slice(0, 10) === w.date.slice(0, 10) && !used.has(String(x.id)));
    const auto = sameDay.find((x) => String(x.date).slice(0, 16) === w.date)
      || sameDay.find((x) => Math.abs(Number(x.weight) - w.values.weight) < 0.06)
      || (w.hasTime ? null : sameDay[0]);
    const wanted = i in choice ? choice[i] : auto ? String(auto.id) : "";
    const target = sameDay.find((x) => String(x.id) === wanted) || null;
    if (target) used.add(String(target.id));
    return { ...w, target, sameDay };
  });
}

// Lista nova, sem mexer na antiga. Completar só troca os números que vieram no texto.
// Devolve também a pesagem de cada linha, na ordem das rows
function weighPasteApply(list, rows, metricKeys, firstId) {
  const next = [...list];
  let id = firstId;
  const entries = rows.map((r) => {
    if (r.target) {
      const entry = { ...r.target, ...r.values };
      if (String(entry.date).length <= 10) entry.date = r.date; // backup antigo só tinha o dia
      next[next.indexOf(r.target)] = entry;
      return entry;
    }
    while (next.some((x) => String(x.id) === String(id))) id += 1;
    const entry = { id, date: r.date };
    metricKeys.forEach((key) => { entry[key] = null; });
    Object.assign(entry, r.values);
    next.push(entry);
    return entry;
  });
  return { list: next, entries };
}

/* ---------------------------------------------------------------------
 * Tela
 * ------------------------------------------------------------------- */
let weighPasteChoice = {};
let weighPasteReady = null;

function weighPasteNow() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function openWeighPaste() {
  closeTobaModal("weighModal");
  weighPasteChoice = {};
  document.getElementById("weighPasteText").value = "";
  renderWeighPaste();
  openTobaModal("weighPasteModal");
  weighPasteFromClipboard();
}

// Já copiou no chat? O texto entra sozinho. Só usa o que é pesagem; sem permissão, a pessoa cola
async function weighPasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    const box = document.getElementById("weighPasteText");
    if (!text.split(/\r?\n/).some((l) => weighPasteIsHead(weighPasteClean(l)))) return;
    if (box.value.trim() || !document.getElementById("weighPasteModal").classList.contains("active")) return;
    box.value = text;
    renderWeighPaste();
  } catch (e) { /* sem clipboard: segue no colar normal */ }
}

function weighPasteTile(key, entry, before) {
  const meta = getMetricMeta(key);
  if (!meta) return "";
  const old = before ? Number(before[key]) || 0 : 0;
  const diff = old ? entry[key] - old : 0;
  const type = key === "weight" ? "dec2" : meta.type;
  const text = formatMetricValue(Math.round(Math.abs(diff) * 100) / 100, type);
  const moved = diff && /[1-9]/.test(text);
  const good = diff > 0 === metricUpIsGood(key);
  const color = escapeHtml(meta.color || WEIGH_COLORS[key] || "var(--c-azul)");
  return `<div class="toba-stat is-center" style="--st: ${color}">
    <span class="toba-stat-label">${escapeHtml(meta.short || meta.label)}</span>
    <span class="toba-stat-value" style="color: ${color}">${formatMetricValue(entry[key], type)}${escapeHtml(meta.unit)}</span>
    ${moved ? `<span class="toba-stat-sub ${good ? "text-green" : "text-red"}">${diff < 0 ? "▼" : "▲"} ${text}</span>` : ""}
  </div>`;
}

function renderWeighPaste() {
  const text = document.getElementById("weighPasteText").value;
  const result = document.getElementById("weighPasteResult");
  const save = document.getElementById("weighPasteSave");
  weighPasteReady = null;
  save.hidden = true;
  if (!text.trim()) { result.innerHTML = ""; return; }

  const { weighs, errors } = weighParsePaste(text, weighPasteNow());
  const rows = weighPasteRows(healthDb.weighIns, weighs, weighPasteChoice);
  const { list, entries } = weighPasteApply(healthDb.weighIns, rows, healthDb.metricsOrder.map((m) => m.key), Date.now());
  const warnings = errors.map((e) => `<p class="weigh-paste-error">⚠️ ${escapeHtml(e)}</p>`).join("");
  if (!rows.length) {
    result.innerHTML = warnings || `<p class="weigh-paste-hint">Não achei nenhuma pesagem aí. O texto do Cloba começa com <b>PESAGEM</b>.</p>`;
    return;
  }

  const shown = ["weight", ...healthDb.metricsOrder.map((m) => m.key)];
  result.innerHTML = warnings + rows.map((r, i) => {
    const entry = entries[i];
    const at = new Date(entry.date).getTime();
    const before = list.filter((x) => x !== entry && new Date(x.date).getTime() < at).sort((a, b) => new Date(b.date) - new Date(a.date))[0] || null;
    const hour = (x) => (String(x.date).length > 10 ? `Completar a das ${String(x.date).slice(11, 16)}` : "Completar a do dia");
    const chip = (id, label, on) => `<button type="button" class="compare-chip${on ? " is-on" : ""}" data-click="weighPasteTo" data-i="${i}" data-id="${escapeHtml(id)}" aria-pressed="${on}">${escapeHtml(label)}</button>`;
    return `<div class="card weigh-paste-card">
      <div class="weigh-paste-top"><b>${formatWeighDate(entry.date)}</b><small>${before ? `contra ${isoToBrDate(String(before.date).slice(0, 10))}` : "primeira pesagem"}</small></div>
      ${r.sameDay.length ? `<p class="weigh-paste-hint">Já tem pesagem nesse dia:</p><div class="weigh-paste-chips">${r.sameDay.map((x) => chip(String(x.id), hour(x), x === r.target)).join("")}${chip("", "Entrar como nova", !r.target)}</div>` : ""}
      ${r.target ? `<p class="weigh-paste-hint">🔁 Troca só os números que vieram no texto. Não vira pesagem repetida.</p>` : ""}
      <div class="toba-stats is-3">${shown.filter((key) => r.values[key] !== undefined).map((key) => weighPasteTile(key, entry, before)).join("")}</div>
    </div>`;
  }).join("");
  weighPasteReady = rows;
  save.hidden = false;
  save.textContent = rows.length > 1 ? `✓ Anotar as ${rows.length}` : "✓ Anotar";
}

function saveWeighPaste() {
  if (!weighPasteReady) return;
  const old = healthDb.weighIns;
  const { list, entries } = weighPasteApply(old, weighPasteReady, healthDb.metricsOrder.map((m) => m.key), Date.now());
  healthDb.weighIns = list;
  // Não gravou: volta como estava e deixa o texto na folha
  if (!saveHealthDb({ silent: true })) { healthDb.weighIns = old; return; }
  weighPasteReady = null;
  closeTobaModal("weighPasteModal");
  tobaToast(entries.length > 1 ? `⚖️ ${entries.length} pesagens anotadas` : `⚖️ Anotado: ${formatDec2(entries[0].weight)} kg`);
  updateUI();
}

tobaActions({
  openWeighPaste,
  weighPastePreview: () => { weighPasteChoice = {}; renderWeighPaste(); },
  weighPasteTo: (el) => { weighPasteChoice[el.dataset.i] = el.dataset.id; renderWeighPaste(); },
  saveWeighPaste,
});
