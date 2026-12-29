/* =====================================================================
 * Toba Drive · regras puras (desde v1.65)
 * - Só LÊ (recebe o banco por parâmetro); nunca grava. Usado no hub, no
 *   Toba Drive e no card do portal (que carrega este arquivo sozinho).
 * - Conta de mapa: distância (haversine), rumo, projeção do GPS na rota,
 *   polyline do roteador e o texto/voz das manobras em pt-BR.
 * ===================================================================== */

const DRIVE_EARTH_M = 6371008.8;

function driveSafeDb(db) {
  const d = db && typeof db === "object" ? db : {};
  return {
    favorites: Array.isArray(d.favorites) ? d.favorites : [],
    recent: Array.isArray(d.recent) ? d.recent : [],
    trips: Array.isArray(d.trips) ? d.trips : [],
  };
}

// Resumo pro hub e pro portal: viagens/km do mês e da vida toda
function calcDriveSummary(db, today = new Date()) {
  const d = driveSafeDb(db);
  const month = toIsoDate(today).slice(0, 7);
  const trips = d.trips.filter((t) => t && typeof t.date === "string");
  const monthTrips = trips.filter((t) => t.date.startsWith(month));
  const sumKm = (list) => list.reduce((acc, t) => acc + (Number(t.km) || 0), 0);
  const last = [...trips].sort((a, b) => (Number(b.endedAt) || 0) - (Number(a.endedAt) || 0))[0] || null;
  return {
    trips: trips.length,
    km: sumKm(trips),
    monthTrips: monthTrips.length,
    monthKm: sumKm(monthTrips),
    arrived: trips.filter((t) => t.arrived).length,
    favorites: d.favorites.length,
    last,
  };
}

/* ---------- geometria ---------- */
function driveRad(deg) {
  return (deg * Math.PI) / 180;
}

function driveDist(a, b) {
  // a, b = [lat, lng] (metros)
  const dLat = driveRad(b[0] - a[0]);
  const dLng = driveRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(driveRad(a[0])) * Math.cos(driveRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * DRIVE_EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function driveBearing(a, b) {
  const y = Math.sin(driveRad(b[1] - a[1])) * Math.cos(driveRad(b[0]));
  const x = Math.cos(driveRad(a[0])) * Math.sin(driveRad(b[0])) - Math.sin(driveRad(a[0])) * Math.cos(driveRad(b[0])) * Math.cos(driveRad(b[1] - a[1]));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

// Polyline do Google/Valhalla (precision 6 no Valhalla, 5 no OSRM)
function driveDecodePolyline(str, precision = 6) {
  const factor = 10 ** precision;
  const out = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte;
      do {
        byte = str.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < str.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    out.push([lat / factor, lng / factor]);
  }
  return out;
}

// Metros acumulados em cada ponto da rota
function driveCumulative(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i += 1) cum.push(cum[i - 1] + driveDist(coords[i - 1], coords[i]));
  return cum;
}

// Projeta o ponto p no segmento a-b (plano local, serve pra poucos km)
function driveProjectOnSegment(p, a, b) {
  const kx = Math.cos(driveRad(p[0])) * 111320;
  const ky = 110540;
  const ax = (a[1] - p[1]) * kx;
  const ay = (a[0] - p[0]) * ky;
  const bx = (b[1] - p[1]) * kx;
  const by = (b[0] - p[0]) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? -(ax * dx + ay * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = ax + t * dx;
  const py = ay + t * dy;
  return { t, dist: Math.sqrt(px * px + py * py) };
}

// Onde o carro está na rota: segmento, metros andados na rota e distância da linha.
// Procura primeiro perto do último segmento (rápido e não "pula" pra outra perna
// que passa perto); se lá estiver longe, procura na rota toda.
function driveLocateOnRoute(route, p, hintSeg = 0) {
  const { coords, cum } = route;
  if (!coords || coords.length < 2) return null;
  const scan = (from, to) => {
    let best = null;
    for (let i = Math.max(0, from); i < Math.min(coords.length - 1, to); i += 1) {
      const pr = driveProjectOnSegment(p, coords[i], coords[i + 1]);
      if (!best || pr.dist < best.dist) {
        const segLen = cum[i + 1] - cum[i];
        best = { seg: i, dist: pr.dist, along: cum[i] + pr.t * segLen };
      }
    }
    return best;
  };
  let best = scan(hintSeg - 3, hintSeg + 80);
  if (!best || best.dist > 60) {
    const all = scan(0, coords.length);
    if (all && (!best || all.dist < best.dist)) best = all;
  }
  return best;
}

/* ---------- v2.13: grudar na rota com rumo e continuidade ----------
 * Caso do Rafa (Imigrantes -> Bandeirantes): no trevo a rota passa por baixo do viaduto,
 * dá a volta na alça e sobe passando POR CIMA do mesmo lugar (a linha cruza ela mesma).
 * O "mais perto" do driveLocateOnRoute pulava pra pista de cima e o limite ia junto.
 * Aqui um pedaço só vale se o rumo dele bate com o do GPS (até 60°, andando a 15 km/h+)
 * e se fica perto de onde o carro estava (até 40 m pra trás; pra frente, o que dá pra
 * andar no tempo desde a última leitura). O resto é só "candidato a pulo" (jump).
 * Mesma conta do RouteSnap.java do Android Auto. */
const DRIVE_SNAP_MAX_TURN = 60;
const DRIVE_SNAP_BEHIND_M = 40;
const DRIVE_SNAP_AHEAD_M = 60;
const DRIVE_SNAP_NEAR_M = 80;

function driveAngleDiff(a, b) {
  const d = (((b - a) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

// st = { heading (graus|null), speed (m/s), along (m da última leitura aceita|null), dt (s) }
function driveSnapOnRoute(route, p, st = {}) {
  const { coords, cum } = route || {};
  const out = { best: null, jump: null };
  if (!coords || coords.length < 2) return out;
  const speed = Number(st.speed) || 0;
  const useHead = Number.isFinite(st.heading) && speed > 4;
  const hasPrev = Number.isFinite(st.along);
  const dt = Math.max(0, Math.min(600, Number(st.dt) || 0));
  const ahead = hasPrev ? st.along + DRIVE_SNAP_AHEAD_M + dt * Math.max(speed * 1.8, 20) : Infinity;
  const behind = hasPrev ? st.along - DRIVE_SNAP_BEHIND_M : -Infinity;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const pr = driveProjectOnSegment(p, coords[i], coords[i + 1]);
    if (pr.dist > DRIVE_SNAP_NEAR_M) continue;
    const segLen = cum[i + 1] - cum[i];
    if (useHead && segLen > 3 && driveAngleDiff(driveBearing(coords[i], coords[i + 1]), st.heading) > DRIVE_SNAP_MAX_TURN) continue;
    const hit = { seg: i, dist: pr.dist, along: cum[i] + pr.t * segLen };
    if (hit.along >= behind && hit.along <= ahead) {
      if (!out.best || hit.dist < out.best.dist) out.best = hit;
    } else if (!out.jump || hit.dist < out.jump.dist) {
      out.jump = hit;
    }
  }
  return out;
}

/* ---------- v2.13: limite com 3 fontes (✏ correção > TomTom > OpenStreetMap) ----------
 * v2.15 (Rafa: "deixa só o TomTom, mais confiável"): o OpenStreetMap SAIU do limite.
 * Vale ✏ correção > TomTom; onde a TomTom não sabe, fica sem placa. route.osm não é mais
 * preenchido (gameLoadOsmLimits não é chamado), então a correção por via do OSM não roda
 * e vale o trecho mais perto + o pedaço com o mesmo limite TomTom em volta.
 * (Rafa: a TomTom é a principal; o OSM só tapa buraco onde a TomTom não sabe.)
 * route.limits = TomTom ({from, to, kmh}); route.osm = { kmh: [], way: [] } por trecho
 * (driveMatchOsm, vias do Overpass); fixes = TOBA_DRIVE_DB.limitFixes. Resultado fica em
 * route.limArr (o que vale) + route.limTT/route.limOsm (pro ✏ mostrar quem disse o quê).
 * Mesma regra do LimitMatch.java do Android Auto. */
const DRIVE_OSM_NEAR_M = 15;
const DRIVE_OSM_SAME_DIR = 35;
const DRIVE_FIX_NEAR_M = 25;
const DRIVE_FIX_SAME_DIR = 35;
const DRIVE_FIX_SPREAD_M = 400;

/* ---------- v2.38: ✏ correção por TRECHO + filtro do "pontinho" da TomTom ----------
 * Sherlock da Rua Jorge Valim (Casa Verde): a placa de verdade é 20 e depois 30, uma troca
 * só. A TomTom manda 30 → 80 → 20 → 30 → 20 → 30 (a HERE também serrilha 20/30). O OSM nem
 * tem limite lá. Então:
 * 1) driveSmoothLimits: pedaço da TomTom com 60+ em menos de 300 m, espremido entre ruas de
 *    até 40 (o "80" da esquina), vira o maior vizinho; pedacinho de menos de 40 m entre dois
 *    iguais vira o vizinho. Só mexe no número da TomTom, nunca na ✏ correção.
 * 2) ✏ correção com path = o trecho desenhado no mapinha (▶ começo e ⏹ fim, pela rua de
 *    verdade). Vale em todo trecho de qualquer rota que passe por cima dele (até 15 m) no
 *    mesmo sentido (both = nos dois). Correção velha (só ponto) segue a regra de antes.
 * Mesma regra do LimitMatch.java do Android Auto (APK 4.0). */
const DRIVE_PATH_NEAR_M = 15;
const DRIVE_PATH_SAME_DIR = 35;
const DRIVE_PATH_MAX_PTS = 150;
const DRIVE_SPIKE_MAX_M = 300;
const DRIVE_SPIKE_MIN_KMH = 60;
const DRIVE_SPIKE_NEIGHBOR_KMH = 40;
const DRIVE_CRUMB_M = 40;

// tt = limite da TomTom por trecho, cum = metros acumulados -> mesmo tamanho, sem pontinho
function driveSmoothLimits(tt, cum) {
  const out = tt.slice();
  const runs = [];
  tt.forEach((v, i) => {
    const last = runs[runs.length - 1];
    if (last && last.kmh === v) last.to = i + 1;
    else runs.push({ from: i, to: i + 1, kmh: v });
  });
  runs.forEach((r, k) => {
    if (!r.kmh) return;
    const len = (Number(cum?.[r.to]) || 0) - (Number(cum?.[r.from]) || 0);
    const prev = runs[k - 1];
    const next = runs[k + 1];
    const nb = [prev, next].filter((x) => x && x.kmh > 0);
    if (!nb.length) return;
    let put = 0;
    if (len < DRIVE_SPIKE_MAX_M && r.kmh >= DRIVE_SPIKE_MIN_KMH && nb.every((x) => x.kmh <= DRIVE_SPIKE_NEIGHBOR_KMH)) {
      put = Math.max(...nb.map((x) => x.kmh));
    } else if (len < DRIVE_CRUMB_M && prev && next && prev.kmh > 0 && prev.kmh === next.kmh) {
      put = prev.kmh;
    }
    if (put) for (let i = r.from; i < r.to; i += 1) out[i] = put;
  });
  return out;
}

// Trecho desenhado válido? [[lat,lng], ...] com 2+ pontos
function driveFixPath(f) {
  const p = f && Array.isArray(f.path) ? f.path : null;
  return p && p.length >= 2 ? p : null;
}

// Ponto x trecho desenhado: { dist (m), head (rumo do pedaço mais perto), along (m do ▶) }
function drivePathNear(p, path) {
  let best = { dist: Infinity, head: 0, along: 0 };
  let acc = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const len = driveDist(path[i], path[i + 1]);
    const pr = driveProjectOnSegment(p, path[i], path[i + 1]);
    if (pr.dist < best.dist) best = { dist: pr.dist, head: driveBearing(path[i], path[i + 1]), along: acc + pr.t * len };
    acc += len;
  }
  return best;
}

// Caixinha do trecho (com folga de ~30 m), guardada no próprio array do desenho
function drivePathBox(path) {
  if (path._box) return path._box;
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  path.forEach(([la, lo]) => {
    s = Math.min(s, la);
    n = Math.max(n, la);
    w = Math.min(w, lo);
    e = Math.max(e, lo);
  });
  const pad = 0.0003;
  Object.defineProperty(path, "_box", { value: [s - pad, w - pad, n + pad, e + pad], enumerable: false });
  return path._box;
}

// O trecho (rumo "head" num ponto "p") tá em cima da correção com trecho? (sentido junto)
function drivePathHit(f, p, head, nearM = DRIVE_PATH_NEAR_M) {
  const path = driveFixPath(f);
  if (!path) return false;
  const [s, w, n, e] = drivePathBox(path);
  if (p[0] < s || p[0] > n || p[1] < w || p[1] > e) return false;
  const hit = drivePathNear(p, path);
  if (hit.dist > nearM) return false;
  const diff = driveAngleDiff(hit.head, head);
  return diff <= DRIVE_PATH_SAME_DIR || (Boolean(f.both) && diff >= 180 - DRIVE_PATH_SAME_DIR);
}

// Tamanho do trecho em metros
function drivePathLength(path) {
  let m = 0;
  for (let i = 0; i < (path?.length || 0) - 1; i += 1) m += driveDist(path[i], path[i + 1]);
  return m;
}

// Encolhe o desenho pra no máximo DRIVE_PATH_MAX_PTS pontos (mantém ▶ e ⏹), 6 casas
function driveSlimPath(path) {
  const pts = (path || []).filter((q) => Array.isArray(q) && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1])))
    .map((q) => [Math.round(Number(q[0]) * 1e6) / 1e6, Math.round(Number(q[1]) * 1e6) / 1e6]);
  const clean = pts.filter((q, i) => !i || driveDist(q, pts[i - 1]) >= 1);
  if (clean.length <= DRIVE_PATH_MAX_PTS) return clean;
  const step = (clean.length - 1) / (DRIVE_PATH_MAX_PTS - 1);
  const out = [];
  for (let k = 0; k < DRIVE_PATH_MAX_PTS; k += 1) out.push(clean[Math.round(k * step)]);
  return out;
}

// Correção mais perto de um ponto solto (sem rota), no mesmo sentido; null = nenhuma
function driveFixNear(fixes, p, head) {
  if (!Number.isFinite(head)) return null;
  let best = null;
  let bestD = 30;
  (Array.isArray(fixes) ? fixes : []).forEach((f) => {
    if (!f || !Number(f.kmh)) return;
    if (driveFixPath(f)) {
      if (drivePathHit(f, p, head, 20)) {
        best = f;
        bestD = 0;
      }
      return;
    }
    if (driveAngleDiff(Number(f.head), head) > DRIVE_FIX_SAME_DIR) return;
    const d = driveDist(p, [Number(f.lat), Number(f.lng)]);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  });
  return best;
}

// "60" -> 60; "60 km/h" -> 60; "40 mph" -> 64; "BR:urban", "none", "50;60" -> 0
function driveParseMaxspeed(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  const m = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*(km\/h|kmh|kph|mph)?$/);
  if (!m) return 0;
  let v = Number(m[1]);
  if (m[2] === "mph") v *= 1.609344;
  const k = Math.round(v);
  return k >= 5 && k < 200 ? k : 0;
}

// Overpass (out tags geom) -> [{ id, kmh, back, oneway, pts: [[lat,lng]] }] (compacto, vai pro cache)
function driveOsmWaysFromOverpass(json) {
  return (json?.elements || [])
    .filter((el) => el && el.type === "way" && Array.isArray(el.geometry) && el.geometry.length >= 2)
    .map((el) => {
      const t = el.tags || {};
      const all = driveParseMaxspeed(t.maxspeed);
      const fwd = driveParseMaxspeed(t["maxspeed:forward"]);
      const bwd = driveParseMaxspeed(t["maxspeed:backward"]);
      const ow = String(t.oneway || "");
      const oneway = ow === "-1" ? -1
        : ["yes", "true", "1"].includes(ow) || t.junction === "roundabout" || (t.highway === "motorway" && ow !== "no") ? 1 : 0;
      return {
        id: Number(el.id) || 0,
        kmh: fwd || all,
        back: bwd || all,
        oneway,
        pts: el.geometry.map((g) => [Math.round(g.lat * 1e6) / 1e6, Math.round(g.lon * 1e6) / 1e6]),
      };
    });
}

// Pra cada trecho da rota: a via do OSM mais perto do meio dele (até 15 m) no MESMO sentido
// (mão dupla vale no contrário). Via sem maxspeed também conta: se a mais perto não tem
// limite, o OSM "não sabe" e fica o do TomTom (a marginal do lado não rouba o limite).
function driveMatchOsm(route, ways) {
  const coords = route?.coords || [];
  const n = Math.max(0, coords.length - 1);
  const out = { kmh: new Array(n).fill(0), way: new Array(n).fill(0) };
  if (!n || !Array.isArray(ways) || !ways.length) return out;
  const G = 0.002;
  const key = (a, b) => `${a}:${b}`;
  const grid = new Map();
  ways.forEach((w, wi) => {
    for (let k = 0; k < w.pts.length - 1; k += 1) {
      const [a0, a1] = [Math.min(w.pts[k][0], w.pts[k + 1][0]), Math.max(w.pts[k][0], w.pts[k + 1][0])];
      const [b0, b1] = [Math.min(w.pts[k][1], w.pts[k + 1][1]), Math.max(w.pts[k][1], w.pts[k + 1][1])];
      for (let a = Math.floor(a0 / G); a <= Math.floor(a1 / G); a += 1) {
        for (let b = Math.floor(b0 / G); b <= Math.floor(b1 / G); b += 1) {
          const kk = key(a, b);
          if (!grid.has(kk)) grid.set(kk, []);
          grid.get(kk).push([wi, k]);
        }
      }
    }
  });
  for (let i = 0; i < n; i += 1) {
    const a = coords[i];
    const b = coords[i + 1];
    if (driveDist(a, b) < 0.5) continue;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const head = driveBearing(a, b);
    const ca = Math.floor(mid[0] / G);
    const cb = Math.floor(mid[1] / G);
    let bestD = DRIVE_OSM_NEAR_M;
    let found = null;
    const seen = new Set();
    for (let da = -1; da <= 1; da += 1) {
      for (let db = -1; db <= 1; db += 1) {
        for (const [wi, k] of grid.get(key(ca + da, cb + db)) || []) {
          const sk = wi * 100000 + k;
          if (seen.has(sk)) continue;
          seen.add(sk);
          const w = ways[wi];
          const d = driveProjectOnSegment(mid, w.pts[k], w.pts[k + 1]).dist;
          if (d > bestD) continue;
          const diff = driveAngleDiff(driveBearing(w.pts[k], w.pts[k + 1]), head);
          let v;
          if (diff <= DRIVE_OSM_SAME_DIR && w.oneway !== -1) v = w.kmh;
          else if (diff >= 180 - DRIVE_OSM_SAME_DIR && w.oneway !== 1) v = w.back;
          else continue;
          bestD = d;
          found = { kmh: v || 0, way: w.id };
        }
      }
    }
    if (found) {
      out.kmh[i] = found.kmh;
      out.way[i] = found.way;
    }
  }
  return out;
}

// Junta tudo em route.limArr. fixes = [{ lat, lng, head, kmh (-1 = sem limite), way? }]
function driveBuildLimits(route, fixes = []) {
  const coords = route?.coords || [];
  const n = Math.max(0, coords.length - 1);
  const tt = new Array(n).fill(0);
  (route?.limits || []).forEach((l) => {
    for (let i = Math.max(0, l.from); i < Math.min(n, Math.max(l.to, l.from + 1)); i += 1) tt[i] = l.kmh;
  });
  const osm = route?.osm?.kmh || [];
  // v2.38: sem o "pontinho" da TomTom (o 80 da esquina na Jorge Valim)
  const ttRaw = tt.slice();
  const ttSmooth = driveSmoothLimits(tt, route?.cum || driveCumulative(coords));
  ttSmooth.forEach((v, i) => {
    tt[i] = v;
  });
  const out = tt.slice(); // v2.15: só TomTom (osm fica de fora mesmo se vier)
  void osm;
  const fixOf = new Array(n).fill(""); // id da ✏ correção que vale em cada trecho
  const heads = [];
  for (let i = 0; i < n; i += 1) heads.push(driveBearing(coords[i], coords[i + 1]));
  const list = (Array.isArray(fixes) ? fixes : []).slice().sort((a, b) => (Number(a?.at) || 0) - (Number(b?.at) || 0));
  // mais nova por último: ganha onde duas se encostam
  list.forEach((f) => {
    if (!f || !Number(f.kmh)) return;
    const val = f.kmh < 0 ? 0 : Number(f.kmh);
    // 0) v2.38: correção com trecho desenhado = todo pedaço da rota em cima dele
    if (driveFixPath(f)) {
      for (let i = 0; i < n; i += 1) {
        if (driveDist(coords[i], coords[i + 1]) < 0.5) continue;
        const mid = [(coords[i][0] + coords[i + 1][0]) / 2, (coords[i][1] + coords[i + 1][1]) / 2];
        if (drivePathHit(f, mid, heads[i])) {
          out[i] = val;
          fixOf[i] = f.id || "";
        }
      }
      return;
    }
    if (!Number.isFinite(Number(f.lat)) || !Number.isFinite(Number(f.head))) return;
    // 1) a via do OSM inteira, no mesmo sentido da correção
    const way = Number(f.way) || 0;
    let byWay = false;
    if (way && route?.osm?.way) {
      route.osm.way.forEach((w, i) => {
        if (w === way && driveAngleDiff(heads[i], f.head) <= 45) {
          out[i] = val;
          fixOf[i] = f.id || "";
          byWay = true;
        }
      });
    }
    if (byWay) return;
    // 2) sem via: trecho mais perto (mesmo sentido) e o pedaço com o mesmo limite do TomTom em volta (400 m)
    let seed = -1;
    let bestD = DRIVE_FIX_NEAR_M;
    for (let i = 0; i < n; i += 1) {
      if (driveAngleDiff(heads[i], f.head) > DRIVE_FIX_SAME_DIR) continue;
      const d = driveProjectOnSegment([Number(f.lat), Number(f.lng)], coords[i], coords[i + 1]).dist;
      if (d < bestD) {
        bestD = d;
        seed = i;
      }
    }
    if (seed < 0) return;
    const base = tt[seed];
    const at = route.cum[seed];
    const put = (i) => {
      out[i] = val;
      fixOf[i] = f.id || "";
    };
    put(seed);
    for (let i = seed + 1; i < n && tt[i] === base && route.cum[i] - at <= DRIVE_FIX_SPREAD_M; i += 1) put(i);
    for (let i = seed - 1; i >= 0 && tt[i] === base && at - route.cum[i + 1] <= DRIVE_FIX_SPREAD_M; i -= 1) put(i);
  });
  route.limFix = fixOf;
  route.limTT = tt;
  route.limTTRaw = ttRaw; // v2.38: o que a TomTom mandou de verdade (o ✏ mostra quando o filtro mexeu)
  route.limArr = out;
  return out;
}

/* ---------- v2.13: chegada pelo tempo de cada trecho da TomTom ----------
 * A TomTom manda o tempo (com trânsito) até cada manobra (steps[].time). Entre uma manobra
 * e outra a conta é pela distância só daquele pedaço. Antes era regra de três da rota
 * toda: rodovia livre no começo deixava a parte travada do fim "rápida" demais.
 * route.live = { adj, base }: acerto do trânsito de agora (checkTraffic), encolhe junto. */
// [[metros, segundos desde o começo]] da rota. TomTom manda o tempo ACUMULADO até cada
// manobra; Valhalla manda quanto cada manobra dura (aí soma). OSRM/sem tempo: [] (regra de três).
function driveRouteTimeline(route) {
  if (route?._tl) return route._tl;
  const cum = route?.cum || [];
  const steps = route?.steps || [];
  const out = [];
  if (route?.provider === "tomtom") {
    steps.forEach((s) => out.push([cum[s.idx], Number(s.time) || 0]));
  } else if (route?.provider === "valhalla" || route?.provider === "osrm") {
    let acc = 0;
    steps.forEach((s) => {
      out.push([cum[s.idx], acc]);
      acc += Number(s.time) || 0;
    });
  }
  if (route) route._tl = out;
  return out;
}

function driveRouteTimeLeft(route, along) {
  const total = Number(route?.duration) || 0;
  const cum = route?.cum || [];
  const len = cum[cum.length - 1] || Number(route?.distance) || 0;
  let tPrev = 0;
  let dPrev = 0;
  let at = null;
  for (const [d, t] of driveRouteTimeline(route)) {
    if (!(t > 0) || !Number.isFinite(d) || t < tPrev || d < dPrev || t > total) continue;
    if (d >= along) {
      const span = d - dPrev;
      at = span <= 0 ? t : tPrev + ((t - tPrev) * (along - dPrev)) / span;
      break;
    }
    tPrev = t;
    dPrev = d;
  }
  if (at === null) {
    const span = len - dPrev;
    at = span <= 0 ? total : tPrev + ((total - tPrev) * Math.max(0, along - dPrev)) / span;
  }
  let left = Math.max(0, total - Math.min(total, at));
  const live = route?.live;
  if (live && live.base > 0) left = Math.max(0, left + live.adj * Math.min(1, left / live.base));
  return left;
}

/* ---------- v2.13: 🧠 Fator Rafa ----------
 * Quanto tu costuma levar a mais (ou a menos) que a previsão da TomTom, pelas tuas
 * viagens que chegaram (celular e carro): mediana das últimas 20 com previsão de 5 min+,
 * tirando o tempo parado (posto, mercado). Viagem que caiu e voltou, juntada ou que tu
 * mudou de ideia no caminho (2x a previsão) fica fora. Precisa de 3+; vale de 0,85 a 1,35.
 * Só muda a chegada mostrada: o etaS gravado (conquistas de tempo) continua o da TomTom. */
const DRIVE_ETA_MIN_TRIPS = 3;

function driveEtaFactor(db) {
  const trips = driveSafeDb(db).trips
    .filter((t) => t && t.arrived && Number(t.etaS) >= 300 && !t.joined && !t.parts && !(Array.isArray(t.autoAts) && t.autoAts.length > 1))
    .sort((a, b) => (Number(b.startedAt) || 0) - (Number(a.startedAt) || 0));
  const ratios = [];
  for (const t of trips) {
    const s = ((Number(t.endedAt) || 0) - (Number(t.startedAt) || 0) - (Number(t.stopMs) || 0)) / 1000;
    const r = s / Number(t.etaS);
    if (r >= 0.5 && r <= 2) ratios.push(r);
    if (ratios.length >= 20) break;
  }
  if (ratios.length < DRIVE_ETA_MIN_TRIPS) return { f: 1, n: ratios.length };
  ratios.sort((a, b) => a - b);
  const mid = ratios.length / 2;
  const med = ratios.length % 2 ? ratios[Math.floor(mid)] : (ratios[mid - 1] + ratios[mid]) / 2;
  return { f: Math.round(Math.max(0.85, Math.min(1.35, med)) * 100) / 100, n: ratios.length };
}

/* ---------- textos ---------- */
function driveFormatKm(m) {
  const km = (Number(m) || 0) / 1000;
  if (km < 10) return km.toFixed(1).replace(".", ",");
  return String(Math.round(km));
}

// Distância curta pra tela: "350 m", "1,2 km"
function driveFormatDist(m) {
  const v = Math.max(0, Number(m) || 0);
  if (v < 1000) return `${v < 100 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50} m`;
  return `${driveFormatKm(v)} km`;
}

// Distância falada: "300 metros", "1,5 quilômetro"
function driveSpokenDist(m) {
  const v = Math.max(0, Number(m) || 0);
  if (v < 1000) return `${v < 100 ? Math.max(10, Math.round(v / 10) * 10) : Math.round(v / 50) * 50} metros`;
  const km = Math.round(v / 100) / 10;
  const txt = String(km).replace(".", ",");
  return `${txt} ${km < 2 ? "quilômetro" : "quilômetros"}`;
}

function driveFormatDuration(s) {
  const min = Math.max(1, Math.round((Number(s) || 0) / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

function driveFormatClock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* ---------- manobras ----------
 * Cada passo da rota vira { idx, type, icon, text, alert, pre, street }:
 *   idx   = ponto da rota onde a manobra acontece
 *   type  = "depart" | "arrive" | "left" | "right" | "slight-left" | ... (pra seta)
 *   text  = o que aparece na faixa de cima
 *   alert = frase falada de longe ("Em 300 metros, " + alert)
 *   pre   = frase falada na hora ("Vire à direita na Rua X")
 */
const DRIVE_ARROWS = {
  depart: "⬆️",
  straight: "⬆️",
  "slight-right": "↗️",
  right: "➡️",
  "sharp-right": "↘️",
  "slight-left": "↖️",
  left: "⬅️",
  "sharp-left": "↙️",
  uturn: "↩️",
  roundabout: "🔄",
  merge: "⤴️",
  ramp: "↗️",
  ferry: "⛴️",
  arrive: "🏁",
};

// Tipos do Valhalla (https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/)
const DRIVE_VALHALLA_TYPES = {
  1: "depart", 2: "depart", 3: "depart",
  4: "arrive", 5: "arrive", 6: "arrive",
  7: "straight", 8: "straight",
  9: "slight-right", 10: "right", 11: "sharp-right",
  12: "uturn", 13: "uturn",
  14: "sharp-left", 15: "left", 16: "slight-left",
  17: "straight", 18: "ramp", 19: "ramp", 20: "ramp", 21: "ramp",
  22: "straight", 23: "slight-right", 24: "slight-left",
  25: "merge", 26: "roundabout", 27: "roundabout",
  28: "ferry", 29: "ferry",
  37: "merge", 38: "merge",
};

function driveArrow(type) {
  return DRIVE_ARROWS[type] || "⬆️";
}

// OSRM só manda tipo + direção + nome da rua: o texto em pt-BR sai daqui
const DRIVE_OSRM_SIDE = {
  left: { type: "left", verb: "Vire à esquerda" },
  right: { type: "right", verb: "Vire à direita" },
  "slight left": { type: "slight-left", verb: "Mantenha-se à esquerda" },
  "slight right": { type: "slight-right", verb: "Mantenha-se à direita" },
  "sharp left": { type: "sharp-left", verb: "Vire bem à esquerda" },
  "sharp right": { type: "sharp-right", verb: "Vire bem à direita" },
  uturn: { type: "uturn", verb: "Faça o retorno" },
  straight: { type: "straight", verb: "Siga em frente" },
};

function driveOsrmStepText(step) {
  const m = step.maneuver || {};
  const name = step.name || step.ref || "";
  const on = name ? ` na ${name}` : "";
  const side = DRIVE_OSRM_SIDE[m.modifier] || DRIVE_OSRM_SIDE.straight;
  if (m.type === "depart") return { type: "depart", pre: `Siga${name ? ` pela ${name}` : " em frente"}` };
  if (m.type === "arrive") return { type: "arrive", pre: "Você chegou ao destino" };
  if (m.type === "roundabout" || m.type === "rotary" || m.type === "roundabout turn") {
    const exit = Number(m.exit) || 0;
    return { type: "roundabout", pre: `Na rotatória, pegue a ${exit ? `${exit}ª saída` : "saída"}${on}` };
  }
  if (m.type === "exit roundabout" || m.type === "exit rotary") return { type: "roundabout", pre: `Saia da rotatória${on}` };
  if (m.type === "merge") return { type: "merge", pre: `Entre${on || " na via"}` };
  if (m.type === "on ramp") return { type: "ramp", pre: `Pegue o acesso${on}` };
  if (m.type === "off ramp") return { type: "ramp", pre: `Pegue a saída${on}` };
  if (m.type === "fork") return { type: side.type, pre: `Na bifurcação, ${side.verb.toLowerCase()}${on}` };
  if (m.type === "continue" || m.type === "new name") {
    if (!m.modifier || m.modifier === "straight") return { type: "straight", pre: `Continue${name ? ` pela ${name}` : " em frente"}` };
  }
  return { type: side.type, pre: `${side.verb}${on}` };
}

function driveLowerFirst(text) {
  const t = String(text || "").trim();
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : "";
}

function driveStripDot(text) {
  return String(text || "").trim().replace(/[.!]+$/, "");
}

/* ---------- rota normalizada ----------
 * { provider, coords: [[lat,lng]], cum: [m], distance: m, duration: s, steps: [...] }
 */
function driveRouteFromValhalla(json) {
  const leg = json?.trip?.legs?.[0];
  if (!leg || !leg.shape) return null;
  const coords = driveDecodePolyline(leg.shape, 6);
  const cum = driveCumulative(coords);
  const steps = (leg.maneuvers || []).map((m) => {
    const type = DRIVE_VALHALLA_TYPES[m.type] || "straight";
    const pre = driveStripDot(m.verbal_pre_transition_instruction || m.instruction);
    const alert = driveStripDot(m.verbal_transition_alert_instruction || m.verbal_succinct_transition_instruction || pre);
    return {
      idx: Math.min(coords.length - 1, Number(m.begin_shape_index) || 0),
      type,
      icon: driveArrow(type),
      text: driveStripDot(m.instruction || pre),
      alert,
      pre,
      street: (m.street_names || m.begin_street_names || [])[0] || "",
      time: Number(m.time) || 0,
    };
  });
  const summary = json.trip.summary || leg.summary || {};
  return {
    provider: "valhalla",
    coords,
    cum,
    distance: (Number(summary.length) || 0) * 1000 || cum[cum.length - 1],
    duration: Number(summary.time) || 0,
    steps,
  };
}

// TomTom Routing v1 (v1.66): maneuver -> nosso tipo de seta
const DRIVE_TOMTOM_TYPES = {
  DEPART: "depart",
  ARRIVE: "arrive", ARRIVE_LEFT: "arrive", ARRIVE_RIGHT: "arrive",
  STRAIGHT: "straight", FOLLOW: "straight", SWITCH_PARALLEL_ROAD: "straight", SWITCH_MAIN_ROAD: "straight",
  KEEP_RIGHT: "slight-right", BEAR_RIGHT: "slight-right", TURN_RIGHT: "right", SHARP_RIGHT: "sharp-right",
  KEEP_LEFT: "slight-left", BEAR_LEFT: "slight-left", TURN_LEFT: "left", SHARP_LEFT: "sharp-left",
  MAKE_UTURN: "uturn", TRY_MAKE_UTURN: "uturn",
  ROUNDABOUT_CROSS: "roundabout", ROUNDABOUT_RIGHT: "roundabout", ROUNDABOUT_LEFT: "roundabout", ROUNDABOUT_BACK: "roundabout",
  ENTER_MOTORWAY: "merge", ENTER_FREEWAY: "merge", ENTER_HIGHWAY: "merge", ENTRANCE_RAMP: "ramp",
  TAKE_EXIT: "ramp", MOTORWAY_EXIT_LEFT: "ramp", MOTORWAY_EXIT_RIGHT: "ramp",
  TAKE_FERRY: "ferry",
};

// Trechos de trânsito da rota: { from, to (índices em coords), level 1-4 }
function driveTomTomJams(route) {
  return (route?.sections || [])
    .filter((s) => s && s.sectionType === "TRAFFIC" && Number.isFinite(s.startPointIndex) && Number.isFinite(s.endPointIndex))
    .map((s) => ({
      from: s.startPointIndex,
      to: s.endPointIndex,
      level: s.simpleCategory === "ROAD_CLOSURE" ? 4 : Math.max(1, Math.min(4, Number(s.magnitudeOfDelay) || 1)),
      delay: Number(s.delayInSeconds) || 0,
    }));
}

// Limite de velocidade por trecho (v1.68): [{ from, to (índices em coords), kmh }]
function driveTomTomLimits(route) {
  return (route?.sections || [])
    .filter((s) => s && /SPEED_?LIMIT/i.test(String(s.sectionType || "")) && Number.isFinite(s.startPointIndex) && Number.isFinite(s.endPointIndex))
    .map((s) => ({ from: s.startPointIndex, to: s.endPointIndex, kmh: Number(s.maxSpeedLimitInKmh || s.speedLimitInKmh || s.maxSpeedInKmh) || 0 }))
    .filter((s) => s.kmh > 0);
}

// Limite no ponto "seg" da rota (índice do segmento onde o carro está) ou null.
// v2.13: com o OSM e a ✏ correção (driveBuildLimits) quando já foi juntado.
function driveLimitAt(route, seg) {
  if (Array.isArray(route?.limArr)) return route.limArr[seg] || null;
  const hit = (route?.limits || []).find((l) => seg >= l.from && seg < l.to);
  return hit ? hit.kmh : null;
}

// Lentidão do caminho em segundos (v1.70): tempo com o trânsito de agora menos o
// tempo de rua vazia (computeTravelTimeFor=all). O trafficDelayInSeconds sozinho
// só conta acidente/bloqueio, por isso antes quase sempre dava "caminho livre".
function driveTomTomDelay(sum) {
  const incidents = Number(sum?.trafficDelayInSeconds) || 0;
  const travel = Number(sum?.travelTimeInSeconds) || 0;
  const free = Number(sum?.noTrafficTravelTimeInSeconds) || 0;
  return Math.max(incidents, free > 0 && travel > free ? Math.round(travel - free) : 0);
}

function driveRouteFromTomTom(json) {
  const r = json?.routes?.[0];
  const points = (r?.legs || []).flatMap((leg) => leg?.points || []);
  if (!r || points.length < 2) return null;
  const coords = points.map((p) => [Number(p.latitude), Number(p.longitude)]);
  const cum = driveCumulative(coords);
  const steps = (r.guidance?.instructions || []).map((ins) => {
    const type = DRIVE_TOMTOM_TYPES[ins.maneuver] || "straight";
    let pre = driveStripDot(String(ins.message || "").replace(/<[^>]*>/g, ""));
    if (!pre) pre = type === "arrive" ? "Você chegou ao destino" : `Siga${ins.street ? ` pela ${ins.street}` : " em frente"}`;
    return {
      idx: Math.max(0, Math.min(coords.length - 1, Number(ins.pointIndex) || 0)),
      type,
      icon: driveArrow(type),
      text: pre,
      alert: pre,
      pre,
      street: ins.street || "",
      time: Number(ins.travelTimeInSeconds) || 0,
    };
  });
  const sum = r.summary || {};
  return {
    provider: "tomtom",
    coords,
    cum,
    distance: Number(sum.lengthInMeters) || cum[cum.length - 1],
    duration: Number(sum.travelTimeInSeconds) || 0,
    trafficDelay: driveTomTomDelay(sum),
    jams: driveTomTomJams(r),
    limits: driveTomTomLimits(r),
    steps,
  };
}

function driveRouteFromOsrm(json) {
  const r = json?.routes?.[0];
  const line = r?.geometry?.coordinates;
  if (!r || !Array.isArray(line) || line.length < 2) return null;
  const coords = line.map(([lng, lat]) => [lat, lng]);
  const cum = driveCumulative(coords);
  const raw = (r.legs?.[0]?.steps || []);
  let cursor = 0;
  const steps = raw.map((s) => {
    const loc = s.maneuver?.location;
    // ponto da rota mais perto da manobra, andando sempre pra frente
    if (Array.isArray(loc)) {
      const p = [loc[1], loc[0]];
      let best = cursor;
      let bestD = Infinity;
      for (let i = cursor; i < Math.min(coords.length, cursor + 400); i += 1) {
        const d = driveDist(p, coords[i]);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
        if (bestD < 2) break;
      }
      cursor = best;
    }
    const t = driveOsrmStepText(s);
    return {
      idx: cursor,
      type: t.type,
      icon: driveArrow(t.type),
      text: t.pre,
      alert: t.pre,
      pre: t.pre,
      street: s.name || "",
      time: Number(s.duration) || 0,
    };
  });
  return { provider: "osrm", coords, cum, distance: Number(r.distance) || cum[cum.length - 1], duration: Number(r.duration) || 0, steps };
}

// Próxima manobra a partir de "along" (metros andados na rota)
function driveNextStep(route, along) {
  const steps = route.steps || [];
  for (let i = 0; i < steps.length; i += 1) {
    const at = route.cum[steps[i].idx] ?? 0;
    if (steps[i].type === "depart") continue;
    if (at > along + 8) return { index: i, step: steps[i], dist: at - along };
  }
  const last = steps[steps.length - 1] || null;
  return last ? { index: steps.length - 1, step: last, dist: Math.max(0, route.distance - along) } : null;
}

/* ---------- conquistas do Perfil (v1.67) ----------
 * Números em ordem de data pro computePlayer() (toba-player.js) conferir as
 * conquistas "dv-*". Só viagem que CHEGOU conta (encerrar no meio não vale).
 * etaS = previsão da rota na hora do 🚀 Partiu (viagem antiga não tem: não
 * entra nas de tempo). "Max Tobasten" = rota de 10 min+ feita em 90% do
 * previsto ou menos; "Relógio suíço" = dentro de 3% do previsto.
 */
const DRIVE_TOBASTEN_MIN_ETA_S = 600;
const DRIVE_TOBASTEN_RATIO = 0.9;
const DRIVE_SWISS_MARGIN = 0.03;
const DRIVE_ZEN_MIN_S = 20 * 60;

/* ---------- 👻 Ghost race (v1.68) ----------
 * Fantasma = a viagem mais rápida que CHEGOU no mesmo destino (até 150 m)
 * saindo do mesmo lugar (até 400 m). Precisa de startLat/startLng (viagens
 * desde v1.68). Devolve { s (segundos), km, date } ou null.
 */
function driveFindGhost(db, start, dest) {
  const d = driveSafeDb(db);
  let best = null;
  d.trips.forEach((t) => {
    if (!t || !t.arrived || !Number.isFinite(Number(t.startLat)) || !Number.isFinite(Number(t.lat))) return;
    if (driveDist([Number(t.startLat), Number(t.startLng)], [start.lat, start.lng]) > 400) return;
    if (driveDist([Number(t.lat), Number(t.lng)], [dest.lat, dest.lng]) > 150) return;
    const s = ((Number(t.endedAt) || 0) - (Number(t.startedAt) || 0)) / 1000;
    if (s < 60) return;
    if (!best || s < best.s) best = { s, km: Number(t.km) || 0, date: t.date };
  });
  return best;
}

/* ---------- ⛽ Combustível (v1.68): autonomia estimada pro Toba Drive ----------
 * Só com tanque cadastrado e média de km/l no Toba Racing, e se o último
 * abastecimento foi de tanque cheio. Desconta os km navegados DEPOIS do dia
 * do abastecimento (o que rodou sem o Toba Drive não entra: é um chute pra baixo).
 * Devolve { range, used, left, low } ou null. Só LÊ os dois bancos.
 */
function driveFuelEstimate(racingDb, driveData, summaryFn) {
  if (typeof summaryFn !== "function") return null;
  const s = summaryFn(racingDb);
  if (!s || !s.rangeKm || !s.lastFill || !s.lastFill.full) return null;
  // v3.07: viagem do MESMO dia conta se saiu depois de o abastecimento ter sido anotado naquele dia
  const at = Number(s.lastFill.createdAt) || 0;
  const noted = at && toIsoDate(new Date(at)) === s.lastFill.date;
  const used = driveSafeDb(driveData).trips
    .filter((t) => t && typeof t.date === "string" && (t.date > s.lastFill.date || (noted && t.date === s.lastFill.date && Number(t.startedAt) > at)))
    .reduce((sum, t) => sum + (Number(t.km) || 0), 0);
  const left = Math.max(0, s.rangeKm - used);
  return { range: s.rangeKm, used, left, low: left <= Math.max(60, s.rangeKm * 0.2) };
}

/* ---------- 🌙 Noite automática (v1.68): pôr e nascer do sol (conta da NOAA, aproximada) ---------- */
function driveSunTimes(lat, lng, date = new Date()) {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
  const gamma = (2 * Math.PI / 365) * (day - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma);
  const cosH = (Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl))) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosH > 1 || cosH < -1) return null; // sol da meia-noite / noite polar
  const ha = Math.acos(cosH) / rad;
  const base = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const rise = base + (720 - 4 * (lng + ha) - eqt) * 60000;
  const set = base + (720 - 4 * (lng - ha) - eqt) * 60000;
  return { rise, set };
}

// 🏙️ Luz do mapa 3D (v1.69, Mapbox lightPreset): pôr do sol numa janela em volta do sol
// (v2.05: amanhecer saiu, Rafa achou feioso; antes do sol nascer é noite, depois é dia)
function driveLightPreset(lat, lng, now = Date.now()) {
  const t = driveSunTimes(lat, lng, new Date(now));
  if (!t) return "day";
  const min = 60000;
  if (now >= t.set - 40 * min && now <= t.set + 45 * min) return "dusk";
  return now > t.rise && now < t.set ? "day" : "night";
}

/* ---------- 🤡 Cloba copiloto (v1.68): piadinha quinta série faz parte do DNA ----------
 * {limit}, {dist}, {min}, {pct} são trocados na hora. Nunca fala em cima de manobra
 * (drive.js só chama com a próxima manobra longe).
 */
const DRIVE_COPILOT_LINES = {
  start: [
    "Partiu! Cinto no peito e fé no Cloba.",
    "Bora que bora, piloto. Hoje tem MAX TOBASTEN?",
    "Segura o volante que o copiloto aqui nem tem carta.",
    "Motor ligado, playlist no talo e o Cloba no comando. Quer dizer, tu no comando. Eu só falo.",
  ],
  traffic: [
    "Trânsito na frente, pai. Respira e coloca um pagodinho.",
    "Vai ter fila. Mais parado que fila de banco no quinto dia útil.",
    "Lentidão de {min} minutos. Dá tempo de pensar na vida. Ou não.",
  ],
  ahead: [
    "Tá voando baixo! Ritmo de MAX TOBASTEN, DANDANDAN!",
    "{pct} por cento antes do previsto. O Waze tá com inveja.",
    "Se continuar assim, a previsão vai pedir desculpa.",
  ],
  ghostAhead: [
    "Deixou o fantasma comendo poeira. Buuu pra ele!",
    "O fantasma ficou pra trás. Nem assombração te alcança.",
  ],
  ghostBehind: [
    "O fantasma tá na frente, pai. E ele nem paga IPVA!",
    "Tem um fantasma te passando. Esse aí não respeita nem o além.",
  ],
  speeding: [
    "Ô Toretto, aqui é {limit}! Multa não dá XP.",
    "Calma, Velozes e Furiosos 47. O limite é {limit}.",
    "Pé no freio, piloto! {limit} aqui, não é Interlagos.",
  ],
  radar: [
    "Radar em {dist}. Sorria... ou melhor, não!",
    "Olha o radar ali na frente. Pé leve que o bolso agradece.",
    "Radar chegando. Hoje não, prefeitura!",
  ],
  reroute: [
    "Errou o caminho? Relaxa, eu também erraria. Mentira.",
    "O Cloba nunca se perde. Só faz turismo.",
  ],
  idle: [
    "Pergunta séria: pavê ou pá comê?",
    "Já bebeu água hoje? O motor agradece, o piloto também.",
    "Sabia que o Gon e o Killua dirigem melhor que muito motorista por aí?",
    "Esse silêncio aí... é concentração ou tá pensando no RuneScape?",
    "Fato: carro com adesivo de família no vidro anda vinte por cento mais devagar. Fonte: o Cloba.",
  ],
  fuel: [
    "Tanque na reserva, hein. Bora num posto antes de empurrar o carango?",
  ],
};

function driveCopilotLine(kind, vars = {}) {
  const list = DRIVE_COPILOT_LINES[kind] || [];
  if (!list.length) return "";
  const line = list[Math.floor(Math.random() * list.length)];
  return line.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
}

// Quanto a viagem foi mais rápida que o previsto (0.12 = 12% antes). null = sem previsão.
function driveTripAhead(trip) {
  const eta = Number(trip?.etaS) || 0;
  const took = ((Number(trip?.endedAt) || 0) - (Number(trip?.startedAt) || 0)) / 1000;
  if (eta < DRIVE_TOBASTEN_MIN_ETA_S || took <= 0) return null;
  return 1 - took / eta;
}

function driveTripIsNight(trip) {
  const h = new Date(Number(trip?.startedAt) || 0).getHours();
  return h >= 22 || h < 5;
}

function calcDrivePlayer(data, today) {
  const d = driveSafeDb(data);
  const trips = d.trips
    .filter((t) => t && t.arrived && typeof t.date === "string" && t.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (Number(a.endedAt) || 0) - (Number(b.endedAt) || 0));
  const stats = { driveArrived: 0, driveKm: 0, driveNight: 0, driveLongest: 0, driveTobasten: 0, driveSwiss: 0,
    driveGhost: 0, driveRadars: 0, driveZen: 0, driveFuel: 0, drivePlaces: 0, driveShared: 0 };
  const timeline = trips.map((t) => {
    const km = Number(t.km) || 0;
    stats.driveArrived += 1;
    stats.driveKm = Math.round((stats.driveKm + km) * 10) / 10;
    stats.driveLongest = Math.max(stats.driveLongest, km);
    if (driveTripIsNight(t)) stats.driveNight += 1;
    const ahead = driveTripAhead(t);
    if (ahead !== null && ahead >= 1 - DRIVE_TOBASTEN_RATIO) stats.driveTobasten += 1;
    if (ahead !== null && Math.abs(ahead) <= DRIVE_SWISS_MARGIN) stats.driveSwiss += 1;
    // v1.68
    if (t.ghostWin === true) stats.driveGhost += 1;
    stats.driveRadars += Math.max(0, Number(t.radars) || 0);
    if (t.cleanSpeed === true && ((Number(t.endedAt) || 0) - (Number(t.startedAt) || 0)) >= DRIVE_ZEN_MIN_S * 1000) stats.driveZen += 1;
    if (t.fuelStop === true) stats.driveFuel += 1;
    if (t.placeId) stats.drivePlaces += 1;
    if (t.shared === true) stats.driveShared += 1;
    return { date: t.date, stats: { ...stats } };
  });
  return { stats, timeline };
}

/* ---------- carango no mapa (v1.67) ----------
 * O que aparece no lugar da bolinha com seta. "need" usa os mesmos números do
 * calcDrivePlayer (e a mesma meta da conquista "achievement" do Perfil), então
 * destrava junto. face: "arrow" = seta 3D, "model" = carango 3D de verdade
 * (drive-models.js, model = qual modelo; v1.70 só o GT, v1.77 TODOS, porque a
 * Milena achou o emoji de lado "nada a ver" no mapa 3D). O emoji (icon) fica só
 * no 🎨 e na bolinha de skin. O id nunca muda (fica no toba_drive_prefs); item novo = linha nova.
 * v1.83: o 🏎️ "Toba GT 3D" saiu da lista (Rafa: carrão de corrida é prêmio do MAX TOBASTEN,
 * não vem de graça). Quem estava com "gt" volta pra seta sozinho (driveVehicle cai no [0]).
 */
const DRIVE_VEHICLES = [
  { id: "seta", icon: "➤", name: "Seta clássica", face: "arrow" },
  { id: "carro", icon: "🚗", name: "Carrinho", face: "model", model: "carro" },
  { id: "tartaruga", icon: "🐢", name: "Modo Marginal", face: "model", model: "tartaruga" },
  { id: "moto", icon: "🏍️", name: "Motoca", face: "model", model: "moto", achievement: "dv-1", need: (s) => s.driveArrived >= 1 },
  { id: "taxi", icon: "🚕", name: "Táxi", face: "model", model: "taxi", achievement: "dv-10", need: (s) => s.driveArrived >= 10 },
  { id: "corujao", icon: "🚓", name: "Viatura", face: "model", model: "viatura", achievement: "dv-noite", need: (s) => s.driveNight >= 1 },
  { id: "busao", icon: "🚌", name: "Busão", face: "model", model: "busao", achievement: "dv-km100", need: (s) => s.driveKm >= 100 },
  { id: "picape", icon: "🛻", name: "Picape", face: "model", model: "picape", achievement: "dv-longa", need: (s) => s.driveLongest >= 80 },
  { id: "f1", icon: "🏎️", name: "Max Tobasten", face: "model", model: "f1", achievement: "dv-tobasten", need: (s) => s.driveTobasten >= 1 },
  { id: "foguete", icon: "🚀", name: "Foguete", face: "model", model: "foguete", achievement: "dv-km1000", need: (s) => s.driveKm >= 1000 },
  { id: "ovni", icon: "🛸", name: "OVNI", face: "model", model: "ovni", achievement: "dv-50", need: (s) => s.driveArrived >= 50 },
  { id: "fantasma", icon: "👻", name: "Fantasma", face: "model", model: "fantasma", achievement: "dv-ghost", need: (s) => s.driveGhost >= 1 },
];

/* ---------- 🏁 velocímetros (v1.70, estilo Need for Speed) ----------
 * Skin do velocímetro navegando (classe .dv-sp-<id> no drive.css). Destravam
 * igual aos carangos: meta da conquista "achievement" calculada na hora, nunca
 * gravada. max = fundo da escala do ponteiro (km/h). O id nunca muda.
 */
const DRIVE_SPEEDOS = [
  { id: "toba", icon: "🟠", name: "Toba", max: 160 },
  { id: "hud", icon: "⚪", name: "HUD limpo", max: 160 },
  { id: "lcd", icon: "📟", name: "Painel do Uno", max: 160, achievement: "dv-1", need: (s) => s.driveArrived >= 1 },
  { id: "drift", icon: "🇯🇵", name: "Drift Tóquio", max: 180, achievement: "dv-ghost", need: (s) => s.driveGhost >= 1 },
  { id: "neon", icon: "💜", name: "Underground", max: 200, achievement: "dv-noite5", need: (s) => s.driveNight >= 5 },
  { id: "nitro", icon: "🔵", name: "Nitro", max: 220, achievement: "dv-km500", need: (s) => s.driveKm >= 500 },
  { id: "carbono", icon: "⬛", name: "Fibra de carbono", max: 200, achievement: "dv-zen5", need: (s) => s.driveZen >= 5 },
  { id: "ouro", icon: "🥇", name: "Max Tobasten", max: 240, achievement: "dv-tobasten", need: (s) => s.driveTobasten >= 1 },
  { id: "lenda", icon: "🌈", name: "Lendário", max: 300, achievement: "dv-50", need: (s) => s.driveArrived >= 50 },
];

// Cores da linha da rota (v1.67)
const DRIVE_ROUTE_COLORS = [
  { id: "laranja", color: "#fb923c", name: "Cone" },
  { id: "azul", color: "#3b82f6", name: "Azul" },
  { id: "verde", color: "#22c55e", name: "Verde" },
  { id: "rosa", color: "#ec4899", name: "Rosa" },
  { id: "roxo", color: "#a855f7", name: "Roxo" },
  { id: "ciano", color: "#22d3ee", name: "Neon" },
];

function driveVehicle(id) {
  return DRIVE_VEHICLES.find((v) => v.id === id) || DRIVE_VEHICLES[0];
}

function driveVehicleUnlocked(vehicle, stats) {
  return !vehicle.need || Boolean(stats && vehicle.need(stats));
}

function driveSpeedo(id) {
  return DRIVE_SPEEDOS.find((v) => v.id === id) || DRIVE_SPEEDOS[0];
}

// Ponto da rota a "along" metros do começo (pra grudar o carango na linha): [lat, lng]
function drivePointAlong(route, seg, along) {
  const { coords, cum } = route || {};
  if (!coords || coords.length < 2) return null;
  const i = Math.max(0, Math.min(coords.length - 2, seg));
  const len = (cum[i + 1] - cum[i]) || 1;
  const t = Math.max(0, Math.min(1, (along - cum[i]) / len));
  const a = coords[i];
  const b = coords[i + 1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Links de fuga: Google Maps e Waze já navegando até o ponto
function driveGoogleMapsUrl(dest) {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=driving&dir_action=navigate`;
}

function driveWazeUrl(dest) {
  return `https://waze.com/ul?ll=${dest.lat},${dest.lng}&navigate=yes`;
}
