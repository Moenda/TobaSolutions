/* =====================================================================
 * Toba Turism · contas puras do 📍 Toba Places (desde v3.16)
 * Nada aqui mexe em tela nem grava: textos do Maps e do 📤 Mandar, busca,
 * distância, sugestão do rolê, ordem do roteiro e visitas de um lugar.
 * Testes em testes/places.test.js. Depende só do turism-metrics.js.
 * ===================================================================== */
const TURISM_MAPS_URL_RE = /(google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps)/i;

// "Tá a fim de quê?": filtros da sugestão. Só aparece o que tem lugar.
const PLACES_MOODS = [
  { key: "comer", label: "🍽️ Comer", ok: (p) => turismKind(p.kind)?.group === "comer" },
  { key: "passear", label: "🎡 Passear", ok: (p) => turismKind(p.kind)?.group === "passeio" },
  { key: "date", label: "💑 Date", ok: (p) => p.tags.includes("date") },
  { key: "tropa", label: "👥 Com a tropa", ok: (p) => p.tags.includes("tropa") },
  { key: "barato", label: "💸 Barato", ok: (p) => p.tags.includes("barato") },
  { key: "pet", label: "🐾 Aceita pet", ok: (p) => p.tags.includes("pet") },
];
const PLACES_FAR_KM = 80;
const PLACES_OPEN_AIR = ["parque", "mirante", "trilha", "praia", "feira", "esporte"]; // chuva estraga
const PLACES_WEEK = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function turismHasPin(p) {
  return Boolean(p) && p.lat !== null && p.lng !== null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));
}

function turismNorm(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function turismParseShared(text) {
  const raw = String(text || "");
  const urls = raw.match(/https?:\/\/[^\s<>"']+/gi) || [];
  const url = urls.find((u) => TURISM_MAPS_URL_RE.test(u)) || urls[0] || "";
  const lines = [];
  raw.replace(/https?:\/\/[^\s<>"']+/gi, "").split(/\r?\n/).forEach((line) => {
    const clean = line.trim().replace(/^["“”']+|["“”']+$/g, "").trim();
    if (!clean || /^(google maps|ver no google maps|check out)/i.test(clean)) return;
    if (lines.length && turismNorm(lines[lines.length - 1]) === turismNorm(clean)) return; // título repetido no texto
    lines.push(clean);
  });
  let name = lines[0] || "";
  if (!name && url) {
    const m = url.match(/\/maps\/place\/([^/@?]+)/);
    if (m) {
      try {
        name = decodeURIComponent(m[1].replace(/\+/g, " "));
      } catch (err) {
        name = m[1].replace(/\+/g, " ");
      }
    }
  }
  return { name: name.slice(0, 80), address: (lines[1] || "").slice(0, 160), url: url.slice(0, 500) };
}

function turismRegionCounts(places) {
  const map = new Map();
  places.forEach((p) => {
    const label = String(p.region || "").trim();
    if (!label) return;
    const norm = turismNorm(label);
    const cur = map.get(norm) || { norm, label, count: 0 };
    cur.count += 1;
    map.set(norm, cur);
  });
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt-BR"));
}

function sortPlaces(places) {
  return places.slice().sort((a, b) => {
    if (a.status !== b.status) return a.status === "want" ? -1 : 1;
    if (a.status === "been") return String(b.visitedAt || "").localeCompare(String(a.visitedAt || "")) || (b.addedAt || 0) - (a.addedAt || 0);
    return (b.addedAt || 0) - (a.addedAt || 0);
  });
}

function placeVerdict(p) {
  return [turismRating(p.rating), turismValue(p.value), turismAgain(p.again)].filter(Boolean).map((x) => `${x.icon} ${x.label}`);
}

function turismListText(list) {
  const places = sortPlaces(placesOfList(list.id));
  const lines = [`${list.emoji} ${list.name}${list.city ? ` · ${list.city}` : ""}`, "(lista do Toba Places 📍)"];
  places.forEach((p) => {
    const r = turismRating(p.rating);
    lines.push("");
    lines.push(`${p.status === "been" ? "✅" : "📌"} ${p.name}${p.status === "been" && r ? ` (${r.icon} ${r.label})` : ""}`);
    if (p.region) lines.push(`🏘️ ${p.region}`);
    if (p.address) lines.push(`📍 ${p.address}`);
    lines.push(`🗺️ ${turismMapsUrl(p, list)}`);
    if (p.note) lines.push(`📝 ${p.note.replace(/\s*\n\s*/g, " ")}`);
    if (p.buzz) lines.push(`🗣️ ${p.buzz.replace(/\s*\n\s*/g, " ")}`); // v3.35
    const kind = turismKind(p.kind);
    const tags = [...(kind ? [kind] : []), ...p.tags.map((k) => turismTag(k)).filter(Boolean)];
    if (tags.length) lines.push(`🏷️ ${tags.map((t) => `${t.icon} ${t.label}`).join(", ")}`);
    if (p.status === "been") {
      const extra = [turismValue(p.value), turismAgain(p.again)].filter(Boolean);
      if (extra.length) lines.push(`💬 ${extra.map((x) => `${x.icon} ${x.label}`).join(", ")}`);
      if (p.review) lines.push(`✍️ ${p.review.replace(/\s*\n\s*/g, " ")}`); // v1.65; o 📥 Colar ignora (lá tudo entra como "quero ir")
    }
  });
  return lines.join("\n");
}

function turismNoVs(text) {
  return String(text || "").replace(/️/g, "").trim();
}

function turismParseListText(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim());
  const headerLine = lines.find((l) => l && !/^(📌|✅)/u.test(l)) || "";
  const head = headerLine.match(/^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*(.*)$/u);
  const headText = head ? head[2] : headerLine;
  const [name, city] = headText.split(" · ");
  const out = { emoji: head ? head[1] : "📍", name: (name || "").trim().slice(0, 40), city: (city || "").trim().slice(0, 40), places: [] };
  let cur = null;
  lines.forEach((line) => {
    if (/^(📌|✅)/u.test(line)) {
      const been = line.startsWith("✅");
      let body = line.replace(/^(📌|✅)\s*/u, "");
      let rating = null;
      const m = body.match(/\s*\(([^()]+)\)\s*$/);
      if (m) {
        const r = TURISM_RATINGS.find((x) => m[1].includes(x.label));
        if (r) {
          rating = r.key;
          body = body.slice(0, m.index);
        }
      }
      cur = { name: body.trim().slice(0, 80), status: been ? "been" : "want", rating, url: "", address: "", region: "", note: "", tags: [], kind: null };
      if (cur.name) out.places.push(cur);
      return;
    }
    if (!cur) return;
    // Alguns apps tiram o "️" do emoji: compara só o desenho base
    const rest = (base) => (line.startsWith(base) ? line.slice(base.length).replace(/^️/, "").trim() : null);
    const url = rest("\u{1F5FA}"); // 🗺️
    const address = rest("📍");
    const region = rest("\u{1F3D8}"); // 🏘️
    const note = rest("📝");
    const buzz = rest("\u{1F5E3}"); // 🗣️
    const tags = rest("\u{1F3F7}"); // 🏷️
    if (url !== null) {
      // Link de busca gerado pelo Toba não precisa ser guardado: o nome já basta
      cur.url = /google\.com\/maps\/search\/\?api=1/.test(url) ? "" : url.slice(0, 500);
    } else if (address !== null) cur.address = address.slice(0, 160);
    else if (region !== null) cur.region = region.slice(0, 40);
    else if (note !== null) cur.note = note.slice(0, 300);
    else if (buzz !== null) cur.buzz = buzz.slice(0, TURISM_BUZZ_MAX);
    else if (tags !== null) {
      tags.split(",").map((t) => turismNoVs(t)).forEach((item) => {
        const kind = TURISM_KINDS.find((k) => turismNoVs(`${k.icon} ${k.label}`) === item);
        if (kind) cur.kind = kind.key;
        const tag = TURISM_TAGS.find((t) => turismNoVs(`${t.icon} ${t.label}`) === item || item.endsWith(t.label));
        if (tag && !cur.tags.includes(tag.key)) cur.tags.push(tag.key);
      });
    }
  });
  return out;
}

function turismKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function turismMedian(nums) {
  const s = nums.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* ---------------------------------------------------------------------
 * Distância, espera e visitas
 * ------------------------------------------------------------------- */
function placeKm(p, me) {
  return me && turismHasPin(p) ? turismKm(me, p) : null;
}

function placeKmText(km) {
  if (km === null || !Number.isFinite(km)) return "";
  if (km < 0.95) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return km < 10 ? `${km.toFixed(1).replace(".", ",")} km` : `${Math.round(km)} km`;
}

// Há quanto tempo o lugar tá esperando ("" = sem data)
function placeWaitText(addedAt, now) {
  const at = Number(addedAt) || 0;
  if (!at || at > now) return "";
  const days = Math.floor((now - at) / 864e5);
  if (days < 1) return "entrou hoje";
  if (days < 14) return `há ${days} ${days === 1 ? "dia" : "dias"}`;
  if (days < 60) return `há ${Math.floor(days / 7)} semanas`;
  if (days < 365) return `há ${Math.floor(days / 30)} meses`;
  const years = Math.floor(days / 365);
  return `há ${years} ${years === 1 ? "ano" : "anos"}`;
}

const placeOthersHot = (p) => Object.values(p.others || {}).some((m) => m && m.hot);

// Todas as idas, da primeira pra última (visitedAt + "fui de novo")
function placeVisits(p) {
  if (!p || p.status !== "been") return [];
  return [...new Set([p.visitedAt, ...(Array.isArray(p.visits) ? p.visits : [])].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "")))].sort();
}

function placeLastVisit(p) {
  return placeVisits(p).pop() || "";
}

/* ---------------------------------------------------------------------
 * Busca em todas as listas (sem acento; todas as palavras têm que bater)
 * ------------------------------------------------------------------- */
function placesSearch(db, text) {
  const words = turismNorm(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lists = new Map(db.lists.map((l) => [l.id, l]));
  return sortPlaces(db.places.filter((p) => {
    const list = lists.get(p.listId);
    if (!list) return false;
    const hay = turismNorm([p.name, p.region, p.address, p.note, p.buzz, p.review, turismKind(p.kind)?.label, ...p.tags.map((k) => turismTag(k)?.label), list.name, list.city].filter(Boolean).join(" "));
    return words.every((w) => hay.includes(w));
  }));
}

/* ---------------------------------------------------------------------
 * 🎟️ Sugestão do rolê
 * Com GPS = do mais perto pro mais longe. Sem GPS = quem espera há mais
 * tempo primeiro, começando num ponto diferente a cada dia.
 * ------------------------------------------------------------------- */
function placesWanted(db, { city = null, mood = null } = {}) {
  const lists = new Map(db.lists.map((l) => [l.id, l]));
  const rule = PLACES_MOODS.find((m) => m.key === mood);
  return db.places.filter((p) => {
    const list = lists.get(p.listId);
    return p.status === "want" && list && (!city || String(list.city || "").trim() === city) && (!rule || rule.ok(p));
  });
}

// wet = vai chover hoje: o que é ao ar livre vai pro fim da fila.
function placesSuggestOrder(places, { me = null, day = 0, wet = false } = {}) {
  if (wet) {
    const dry = places.filter((p) => !PLACES_OPEN_AIR.includes(p.kind));
    if (dry.length && dry.length < places.length) return [...placesSuggestOrder(dry, { me, day }), ...placesSuggestOrder(places.filter((p) => !dry.includes(p)), { me, day })];
  }
  if (me && places.some((p) => turismHasPin(p))) {
    return places.slice().sort((a, b) => (placeKm(a, me) ?? Infinity) - (placeKm(b, me) ?? Infinity) || (a.addedAt || 0) - (b.addedAt || 0));
  }
  // ⭐ Quero muito fura a fila dia sim, dia não (todo dia, se forem 3 ou mais). 💘 match primeiro.
  const hot = places.filter((p) => p.hot);
  if (hot.length && hot.length < places.length && (hot.length > 2 || day % 2 === 0)) {
    const match = hot.filter((p) => placeOthersHot(p));
    const first = match.length ? match : hot;
    return [...placesSuggestOrder(first, { day }), ...placesSuggestOrder(places.filter((p) => !first.includes(p)), { day: 1 })];
  }
  const old = places.slice().sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
  const at = old.length ? day % old.length : 0;
  return [...old.slice(at), ...old.slice(0, at)];
}

// O lugar do dia: o que tá marcado pra hoje no Calendar manda; senão, a fila. É o do widget da home e a base do placesOnOpen.
function placesOfDay(places, { plans = {}, today = toIsoDate(), ...order } = {}) {
  const now = places.filter((p) => plans[p.id] && plans[p.id].date <= today);
  if (now.length) return now.sort((a, b) => String(plans[a.id].time).localeCompare(String(plans[b.id].time)))[0];
  return placesSuggestOrder(places, { ...order, day: Math.floor(new Date(`${today}T12:00:00`).getTime() / 864e5) })[0] || null;
}

/* ---------------------------------------------------------------------
 * 📅 e ☔: o que os outros Tobas sabem (só leitura do que chega por parâmetro)
 * ------------------------------------------------------------------- */
// { idDoLugar: próximo evento do Calendar }. Liga pelo lugar gravado no evento ou pelo nome igual.
function placesPlans(events, places) {
  const out = {};
  const byName = new Map();
  places.forEach((p) => byName.set(turismNorm(p.name), byName.has(turismNorm(p.name)) ? null : p.id)); // nome repetido não vale
  const ids = new Set(places.map((p) => p.id));
  (Array.isArray(events) ? events : []).forEach((e) => {
    const id = ids.has(String(e.place || "")) ? String(e.place) : byName.get(turismNorm(e.name));
    if (id && !out[id]) out[id] = e;
  });
  return out;
}

// "hoje, 20h", "amanhã", "sábado, 13h30", "14/02"
function placePlanText(event, today) {
  const days = Math.round((new Date(`${event.date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5);
  const day = days <= 0 ? "hoje" : days === 1 ? "amanhã" : days < 7 ? PLACES_WEEK[new Date(`${event.date}T12:00:00`).getDay()] : `${event.date.slice(8)}/${event.date.slice(5, 7)}`;
  const m = String(event.time || "").match(/^(\d{2}):(\d{2})$/);
  return m ? `${day}, ${Number(m[1])}h${m[2] === "00" ? "" : m[2]}` : day;
}

// Previsão guardada pelo Garden diz chuva hoje? Só vale se foi buscada há menos de 1 dia e meio.
function placesWet(weather, today, now) {
  const row = weather && weather.days && weather.days[today];
  if (!Array.isArray(row) || !(now - Number(weather.at) < 36 * 36e5)) return false;
  return Number(row[4]) >= 60 && Number(row[1]) >= 1;
}

// Categoria do Bank pro gasto do rolê
function placeBankCategory(kind) {
  if (["boteco", "drinks"].includes(kind) || turismKind(kind)?.group === "passeio") return kind === "hotel" ? "viagens" : "role";
  return "comida";
}

// v3.39: "Bora hoje?" sorteado a cada abertura. Marcado pra hoje e 📍 Perto de mim seguem a placesOfDay;
// com chuva só entra lugar coberto (se tiver) e ⭐ Quero muito entra com 3 bilhetes. avoid = o da última vez.
function placesOnOpen(places, { me = null, plans = {}, today = toIsoDate(), wet = false, avoid = "", random = Math.random } = {}) {
  const planned = places.some((p) => plans[p.id] && plans[p.id].date <= today);
  if (planned || (me && places.some((p) => turismHasPin(p)))) return placesOfDay(places, { me, plans, today, wet });
  const dry = wet ? places.filter((p) => !PLACES_OPEN_AIR.includes(p.kind)) : [];
  const pool = dry.length ? dry : places;
  const hot = pool.filter((p) => p.hot);
  return placesDraw([...pool, ...hot, ...hot], { avoid, random });
}

// Sorteio: nunca repete o que já tá na tela. Com GPS, sorteia só na redondeza (os 5 mais perto).
function placesDraw(places, { me = null, avoid = "", random = Math.random } = {}) {
  const others = places.filter((p) => p.id !== avoid);
  const from = others.length ? others : places;
  const pool = me && from.some((p) => turismHasPin(p)) ? placesSuggestOrder(from, { me }).filter((p) => turismHasPin(p)).slice(0, 5) : from;
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] : null;
}

/* ---------------------------------------------------------------------
 * 🧭 Roteiro
 * ------------------------------------------------------------------- */
function placesRouteKm(stops, me) {
  const path = [...(me ? [me] : []), ...stops.filter((p) => turismHasPin(p))];
  return path.slice(1).reduce((sum, p, i) => sum + turismKm(path[i], p), 0);
}

// Melhor ordem: sempre a parada mais perto da última, testando cada começo (sem pino = no fim)
function placesRouteOrder(places, me = null) {
  const pinned = places.filter((p) => turismHasPin(p));
  const loose = places.filter((p) => !turismHasPin(p));
  if (pinned.length < 2) return [...pinned, ...loose];
  const walk = (first) => {
    const left = pinned.slice();
    const out = [];
    let at = first;
    while (left.length) {
      const next = left.reduce((best, p) => (turismKm(at, p) < turismKm(at, best) ? p : best));
      left.splice(left.indexOf(next), 1);
      out.push(next);
      at = next;
    }
    return out;
  };
  const tries = me ? [walk(me)] : pinned.map((p) => walk(p));
  return [...tries.reduce((best, t) => (placesRouteKm(t, me) < placesRouteKm(best, me) ? t : best)), ...loose];
}

// Começo do roteiro: os 3 mais juntinhos (ou, com GPS, os 3 mais perto de ti)
function placesRouteStart(places, me = null, size = 3) {
  const pinned = places.filter((p) => turismHasPin(p));
  if (pinned.length < 2) return places.slice(0, size);
  const around = (from) => pinned.slice().sort((a, b) => turismKm(from, a) - turismKm(from, b)).slice(0, size);
  if (me) return placesRouteOrder(around(me), me);
  return pinned.map((p) => placesRouteOrder(around(p))).reduce((best, t) => (placesRouteKm(t) < placesRouteKm(best) ? t : best));
}
