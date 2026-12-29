/* =====================================================================
 * Toba Racing · ⛽ Combustível · 📥 Colar do Cloba (v3.09)
 * O recibo do posto vai pro chat, o Cloba devolve o texto e ele entra aqui:
 *   TANQUE | 10/06/2026
 *   - Combustível | gasolina
 *   - Litros | 40,00
 *   - Total | 240,00
 * Só data e litros são obrigatórios. Pode vir também Preço, Odômetro, Encheu
 * (sim/não) e Obs. Vários tanques = vários TANQUE no mesmo texto. Sem odômetro
 * entra assim mesmo (ver racingSortedFuelings). Nada é gravado antes da prévia.
 * Vai depois do combustivel.js (fuelRowHtml e renderFuelScreen).
 * ===================================================================== */
const fuelPasteClean = (line) => line.replace(/\*\*|`/g, "").trim();
const fuelPasteIsHead = (line) => /^[^\p{L}\d]*tanque\s*(\||:?$)/iu.test(line);
const fuelPastePlain = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// "R$ 1.271,61" -> 1271.61 · "43,88 L" -> 43.88 · odômetro "45.320 km" -> 45320 (whole = ponto é sempre milhar)
function fuelPasteNumber(text, whole = false) {
  const match = String(text || "").trim().match(/^(?:R\$\s*)?(\d[\d.,]*)\s*(?:km|l|litros?|reais)?$/i);
  if (!match) return null;
  let digits = match[1];
  if (whole || digits.includes(",")) digits = digits.replace(/\./g, "").replace(",", ".");
  const value = Number(digits);
  return Number.isFinite(value) && value > 0 ? value : null;
}

// Nome da linha -> campo. O nome do combustível pode vir como no recibo ("Shell V-Power Gasolina")
const FUEL_PASTE_FIELDS = {
  litros: ["liters", (v) => fuelPasteNumber(v)],
  quantidade: ["liters", (v) => fuelPasteNumber(v)],
  total: ["total", (v) => fuelPasteNumber(v)],
  valor: ["total", (v) => fuelPasteNumber(v)],
  preco: ["price", (v) => fuelPasteNumber(v)],
  odometro: ["odometer", (v) => Math.round(fuelPasteNumber(v, true)) || null],
  combustivel: ["fuel", (v) => (RACING_FUELS.find((f) => fuelPastePlain(v).includes(f.key)) || {}).key || null],
  encheu: ["full", (v) => ({ sim: true, nao: false })[fuelPastePlain(v)] ?? null],
  obs: ["note", (v) => v.slice(0, 80)],
};

function fuelParsePaste(text, today) {
  const found = [];
  const errors = [];
  let current = null;
  String(text || "").split(/\r?\n/).forEach((raw) => {
    const line = fuelPasteClean(raw);
    if (!line) return;
    if (fuelPasteIsHead(line)) {
      const col = (line.split("|")[1] || "").trim();
      const date = tobaPasteDay(col, today);
      if (!date) errors.push(col ? `Não entendi a data "${col}"` : "Faltou a data de um tanque");
      current = { date, values: {} };
      found.push(current);
      return;
    }
    // o chat às vezes come o tracinho da lista: com "|" é linha do mesmo jeito
    if (!current || !line.includes("|")) return;
    const [name, value = ""] = line.replace(/^[-•*]\s*/, "").split("|").map((c) => c.trim());
    const field = Object.hasOwn(FUEL_PASTE_FIELDS, fuelPastePlain(name)) ? FUEL_PASTE_FIELDS[fuelPastePlain(name)] : null;
    if (!field) { errors.push(`Não conheço "${name}"`); return; }
    const read = field[1](value);
    if (read === null) errors.push(`${name} com valor estranho: "${value}"`);
    else current.values[field[0]] = read;
  });
  const tanks = [];
  found.forEach(({ date, values: v }) => {
    if (!date) return;
    if (!v.liters && v.total && v.price) v.liters = Math.round((v.total / v.price) * 100) / 100;
    if (!v.liters) { errors.push(`Faltaram os litros do tanque de ${isoToBrDate(date)}`); return; }
    const total = v.total || (v.price ? Math.round(v.liters * v.price * 100) / 100 : null);
    tanks.push({
      date, odometer: v.odometer || null, liters: v.liters,
      price: v.price || (total ? Math.round((total / v.liters) * 1000) / 1000 : null),
      total, fuel: v.fuel || RACING_FUELS[0].key, full: v.full !== false, missed: false, note: v.note || "",
    });
  });
  return { tanks, errors };
}

/* O que cada tanque colado vira, sem gravar: "new" entra, "odo" completa o odômetro de um que já tava
 * anotado sem ele, "same" já tá lá (colar de novo não duplica). Devolve também a lista nova. */
function fuelPastePlan(db, tanks, now) {
  let list = [...db.fuelings];
  const warnings = [];
  const used = new Set();
  const rows = tanks.map((tank, i) => {
    let data = tank;
    const twin = list.find((f) => f && !used.has(String(f.id)) && f.date === data.date && Math.abs(racingNum(f.liters) - data.liters) < 0.02);
    const fills = !twin || !racingNum(twin.odometer);
    const clash = fills ? racingOdoClash({ ...db, fuelings: list }, data, twin ? twin.id : "") : null;
    if (clash) {
      warnings.push(`O odômetro ${formatRacingKm(data.odometer)} não bate com o de ${isoToBrDate(clash.date)} (${formatRacingKm(clash.odometer)} km). Deixei sem.`);
      data = { ...data, odometer: null };
    }
    const kind = !twin ? "new" : fills && data.odometer ? "odo" : "same";
    const entry = kind === "new" ? { id: `f-${now}-p${i}`, ...data, createdAt: now + i } : kind === "odo" ? { ...twin, odometer: data.odometer } : twin;
    list = kind === "new" ? [...list, entry] : list.map((f) => (f === twin ? entry : f));
    used.add(String(entry.id));
    if (kind !== "same") racingFuelingDoubts({ ...db, fuelings: list }, entry, entry.id).forEach((d) => warnings.push(`${isoToBrDate(entry.date).slice(0, 5)}: ${d} Confere?`));
    return { id: String(entry.id), kind };
  });
  return { rows, list, warnings };
}

/* ---------- Tela ---------- */
let fuelPasteReady = null;

function openFuelPaste() {
  closeTobaModal("fuelSheet");
  fuelInput("fuelPasteText").value = "";
  renderFuelPaste();
  openTobaModal("fuelPasteSheet");
  fuelPasteFromClipboard();
}

// Já copiou no chat? O texto entra sozinho. Só usa o que é tanque; sem permissão, a pessoa cola
async function fuelPasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    const box = fuelInput("fuelPasteText");
    if (!text.split(/\r?\n/).some((l) => fuelPasteIsHead(fuelPasteClean(l)))) return;
    if (box.value.trim() || !fuelInput("fuelPasteSheet").classList.contains("active")) return;
    box.value = text;
    renderFuelPaste();
  } catch (e) { /* sem clipboard: segue no colar normal */ }
}

function renderFuelPaste() {
  const text = fuelInput("fuelPasteText").value;
  const result = fuelInput("fuelPasteResult");
  const save = fuelInput("fuelPasteSave");
  fuelPasteReady = null;
  save.hidden = true;
  if (!text.trim()) { result.innerHTML = ""; return; }

  const { tanks, errors } = fuelParsePaste(text, toIsoDate());
  const plan = fuelPastePlan(racingDb, tanks, Date.now());
  const say = (msg, cls = "") => `<p class="fu-paste-say ${cls}">${msg}</p>`;
  const warnings = [...errors, ...plan.warnings].map((w) => say(`⚠️ ${escapeHtml(w)}`, "is-warn")).join("");
  if (!tanks.length) {
    result.innerHTML = warnings || say("Não achei nenhum tanque aí. O texto do Cloba começa com <b>TANQUE</b>.");
    return;
  }

  const after = { ...racingDb, fuelings: plan.list };
  const s = calcRacingSummary(after);
  const shown = new Map(racingSortedFuelings(after).map((f) => [String(f.id), f]));
  const byEnd = new Map(s.segments.map((seg) => [seg.toId, seg]));
  const tag = { new: "", odo: "📍 Já tava anotado. Ganha o odômetro.", same: "✓ Já tá anotado. Não entra de novo." };
  const fresh = plan.rows.filter((r) => r.kind === "new").map((r) => shown.get(r.id));
  const changed = plan.rows.filter((r) => r.kind !== "same").length;
  result.innerHTML = `${warnings}<div class="toba-list">${plan.rows.map((r) => {
    const f = shown.get(r.id);
    return `<div class="fu-paste-row is-${r.kind}">${fuelRowHtml(f, byEnd.get(r.id), s, "", FUEL_MONTHS_SHORT[Number(f.date.slice(5, 7)) - 1])}${tag[r.kind] ? say(tag[r.kind]) : ""}</div>`;
  }).join("")}</div>
    ${fresh.length ? say(`Soma <b>${formatCurrency(fresh.reduce((a, f) => a + racingNum(f.total), 0))}</b> em ${formatRacingLiters(fresh.reduce((a, f) => a + racingNum(f.liters), 0))} L. Só entra aqui, no Toba Bank não muda nada.`) : ""}
    ${fresh.some((f) => f.odoEst) ? say("Sem odômetro não sai o km/l de cada um. O próximo tanque cheio com odômetro mede todos juntos.") : ""}`;
  if (!changed) return;
  fuelPasteReady = { list: plan.list, changed };
  save.hidden = false;
  save.textContent = changed > 1 ? `✓ Anotar os ${changed}` : "✓ Anotar";
}

function saveFuelPaste() {
  if (!fuelPasteReady) return;
  const { list, changed } = fuelPasteReady;
  if (!racingCommit(() => { racingDb.fuelings = list; }, { silent: true })) return; // o texto fica na folha
  fuelPasteReady = null;
  hideFuelUndo();
  closeTobaModal("fuelPasteSheet");
  renderFuelScreen();
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "racing" });
  tobaToast(changed > 1 ? `⛽ ${changed} tanques anotados` : "⛽ Tanque anotado");
  scrollTo({ top: 0, behavior: fuelCalm() ? "auto" : "smooth" });
}

tobaActions({
  openFuelPaste,
  fuelPastePreview: renderFuelPaste,
  saveFuelPaste,
});
