/* =====================================================================
 * Toba Drive · mapa da tela do carro (Android Auto, desde v1.78 / APK 1.7)
 * - O WebMap.java (TobaAndroid/app/auto/) desenha ESTA página na tela do carro
 *   (tela virtual em cima da Surface da Car App Library). Mesmo Mapbox Standard
 *   do 🧭 Toba Drive do celular: prédios 3D, luz do mapa pelo horário (v2.02;
 *   antes era pelo farol do carro).
 * - O Java manda tudo por window.tobaAuto:
 *     config({ dark, mode3d, skin, pad:{t,r,b,l} })   pad = área livre (px CSS)
 *     car({ lat, lon, head, speed })                   ~1 por segundo
 *     route({ id, pts:[[lat,lon]...], jams:[[i0,i1,nível]], dest:[lat,lon] } | null)
 *     progress({ seg, along } | null)                  along = metros já rodados
 *     pan(dx,dy) / scale(dz,fx,fy) / recenter()       v1.80: arrastar, pinçar e 🎯 centralizar
 *     overview({ route, origin:[lat,lon], alts:[[[lat,lon]...]] } | null)  prévia antes do "Bora!"
 *                                                     (v1.80: alts = outros caminhos, em cinza)
 *     hud({ nav, state, speed, limit, limitSrc (v2.38), icon, dist, street, exit, eta, min, left, traffic, rerouting })
 * - A página avisa o Java: TobaAuto.ready() com o mapa pronto, TobaAuto.fail(motivo)
 *   se não der (aí o carro volta pro mapa de imagens, MapRenderer).
 * - v2.19: as listrinhas de trânsito das ruas só aparecem num corredor em volta das rotas
 *   (prévia = todos os caminhos, navegando = a rota ativa): o celular não esquenta pintando a cidade.
 * - Sem trânsito da cidade inteira (Rafa: "cidade toda verde"): só os trechos
 *   parados do TomTom em cima da própria rota (amarelo/vermelho/vinho, igual v1.72).
 * - Nada aqui grava no localStorage: 3D/2D e skin ficam no app (toba_auto).
 * - v2.02 (UI FOXA CLOBA DRIVER): painel bem maior (régua = cartão "🏁 Chegou" do
 *   Android Auto), chegada em 2 linhas no canto de baixo à direita, rua atual sempre
 *   centralizada debaixo da seta e a câmera sobe o carro pra cima do painel de baixo.
 * ===================================================================== */
const AM_STYLE = "mapbox://styles/mapbox/standard";
// mesma ordem do CarMap.SKINS (Java): o botão 🎨 do carro troca a LUZ do mapa
// (igual a 🌗 do Toba Drive do celular). light null = Auto, pelo horário (v2.02, amLightByClock).
// A rota fica sempre no mesmo azul.
const AM_ROUTE = { route: "#3b82f6", casing: "#1e3a8a", theme: "default" };
const AM_SKINS = [
  { id: "auto", light: null, ...AM_ROUTE },
  // v2.05: Amanhecer saiu (Rafa: "ninguém usa, é feioso"). Fica o lugar (índice do Java/prefs);
  // o APK 3.0 pula ele no 🎨 e o APK antigo que cair aqui ganha o Dia.
  { id: "dawn", light: "day", ...AM_ROUTE },
  { id: "day", light: "day", ...AM_ROUTE },
  { id: "dusk", light: "dusk", ...AM_ROUTE },
  { id: "night", light: "night", ...AM_ROUTE },
];
const AM_JAM_COLORS = { 1: "#facc15", 2: "#ef4444", 3: "#b91c1c" };
const AM_PITCH_3D = 60;
// v2.05: rota GROSSONA na tela do carro (Rafa: "ainda tá pequeno as linhas"), aparecendo por trás dos prédios.
// O carro anda em zoom ~16.5, então é ali que a linha tem que encorpar.
const AM_W_CASING = ["interpolate", ["linear"], ["zoom"], 11, 7, 15, 14, 16.5, 19, 18, 28, 19, 34];
const AM_W_LINE = ["interpolate", ["linear"], ["zoom"], 11, 4.5, 15, 9.5, 16.5, 13, 18, 20, 19, 25];
const AM_SEE_THROUGH = 0.55;
// v2.06 (ideia do Rafa): nada de faixa de trânsito separada. A PRÓPRIA linha azul da rota vira
// amarelo / vermelho / vinho nos trechos lentos (line-gradient por line-progress, estilo Google Maps).
// Na v2.03 a faixa ia por baixo (o azul tampava) e na v2.05 era uma 2ª linha por cima: o Rafa
// seguia vendo só azul. Uma linha só, sem camada pra sumir.
const AM_W_CITY_TRAFFIC = ["interpolate", ["linear"], ["zoom"], 10, 2, 13, 3.4, 15, 5, 16, 6.5, 18, 10, 19, 12];
// v2.20 (Rafa: "tamo na nasa pai? otimiza"): 20 quadros por segundo SÓ enquanto a seta anda
// (era 30, sempre, até parado no sinal). Parado = a câmera nem é tocada; o laço só dá uma
// conferida leve a cada 400 ms (mudou o painel, voltou do 🎯) e acorda na hora com GPS novo.
const AM_FRAME_MS = 50;
const AM_IDLE_MS = 400;
const AM_READY_WAIT_MS = 20000;
// v2.22: 🏁 velocímetro = a skin do 🎨 do Toba Drive (toba_drive_prefs › speedo). max = fundo
// da escala do ponteiro, igual ao DRIVE_SPEEDOS (drive-metrics.js). Cores no auto-map.css (.am-sp-*).
const AM_SPEEDO_MAX = { toba: 160, hud: 160, lcd: 160, drift: 180, neon: 200, nitro: 220, carbono: 200, ouro: 240, lenda: 300 };
// número sobe/desce de 1 em 1 até a velocidade nova, em passinhos (não um laço por quadro)
const AM_SPEED_STEP_MS = 90;

const am = {
  map: null,
  ready: false,
  styleOk: false,
  cfg: { dark: true, mode3d: true, skin: 0, pad: { t: 0, r: 0, b: 0, l: 0 } },
  appliedLook: "",
  car: null, // { from:{lat,lon,head}, to:{...}, t0, dur, speed }
  route: null, // { id, pts, cum, len, jams, dest }
  along: 0,
  // v2.05: metros já rodados nas rotas anteriores da MESMA viagem (troca de rota no Y / recálculo).
  // A barrinha soma isso e não volta pro 0. Desligar o carro recarrega a página e zera (ok pro Rafa).
  tripDone: 0,
  overview: null,
  hud: null,
  zoom: 16.5,
  free: false, // v1.80: câmera solta (arrastou o mapa) até o 🎯 centralizar
  lastFrame: 0,
  lastPuck: "",
  floor: 0, // v2.02: px do painel de baixo debaixo da seta (a câmera sobe o carro pra cima dele)
  carImg: "", // v2.34: figurinha do carango/seta na tela (am-arrow-<cor> / am-veh-<tipo>-<cor>)
  speedo: "", // v2.22: skin do velocímetro na tela
  speedShown: 0, // v2.22: número que tá na tela (anda até a velocidade de verdade)
  speedWant: 0,
  speedTimer: 0,
};

/* ---------- avisar o Java ---------- */
function amNative() {
  return typeof window.TobaAuto === "object" && window.TobaAuto ? window.TobaAuto : null;
}

function amFail(why) {
  console.warn("Mapa do carro:", why);
  const n = amNative();
  if (n && typeof n.fail === "function") n.fail(String(why));
  else amNote(`🗺️ ${why}`);
}

/* ---------- contas ---------- */
function amDist(a, b) {
  const R = 6371008.8;
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dp = p2 - p1;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function amAngleDiff(from, to) {
  let d = (((to - from) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

function amSkin() {
  return AM_SKINS[((am.cfg.skin % AM_SKINS.length) + AM_SKINS.length) % AM_SKINS.length];
}

function amLine(pts) {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: pts.map((p) => [p[1], p[0]]) } };
}

function amEmpty() {
  return { type: "FeatureCollection", features: [] };
}

/* ---------- seta do carro (desenhada aqui, deitada no chão) ---------- */
function amArrowImage(color) {
  const size = 96;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  g.translate(size / 2, size / 2);
  g.beginPath();
  g.moveTo(0, -38);
  g.lineTo(28, 30);
  g.lineTo(0, 16);
  g.lineTo(-28, 30);
  g.closePath();
  g.shadowColor = "rgba(0,0,0,0.45)";
  g.shadowBlur = 8;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 6;
  g.lineJoin = "round";
  g.strokeStyle = "#ffffff";
  g.stroke();
  return g.getImageData(0, 0, size, size);
}

/* ---------- setas do painel ---------- */
function amIcon(key, exit) {
  if (key === "arrive") return '<span class="am-flag">🏁</span>';
  if (key === "roundabout") {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="4.5"/><path d="M12 22v-7.5"/><path d="M15.2 6.8 19 3"/><path d="M15 3h4v4"/>${exit ? `<text x="12" y="12.6" font-size="6.5" fill="#fff" stroke="none" text-anchor="middle" font-weight="900">${exit}</text>` : ""}</svg>`;
  }
  if (key === "uturn") {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21V9a5 5 0 0 0-10 0v4"/><path d="M2 10l3 4 3-4"/></svg>';
  }
  const ang = { straight: 0, slight_right: 45, right: 90, sharp_right: 135, slight_left: -45, left: -90, sharp_left: -135 }[key] ?? 0;
  const r = (ang * Math.PI) / 180;
  const x0 = 12;
  const y0 = 11;
  const len = ang === 0 ? 8 : 7;
  const x1 = x0 + Math.sin(r) * len;
  const y1 = y0 - Math.cos(r) * len;
  const head = (a) => [x1 + Math.sin(r + a) * -4.5, y1 - Math.cos(r + a) * -4.5];
  const h1 = head(0.6);
  const h2 = head(-0.6);
  const stem = ang === 0 ? `M12 22V${y1 + 1}` : `M12 22V${y0}L${x1.toFixed(2)} ${y1.toFixed(2)}`;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${stem}"/><path d="M${h1[0].toFixed(2)} ${h1[1].toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}L${h2[0].toFixed(2)} ${h2[1].toFixed(2)}"/></svg>`;
}

// v1.80: uma faixa: setinha de cada direção que ela permite; acesa = a que é pra seguir
const AM_LANE_ANG = { STRAIGHT: 0, SLIGHT_RIGHT: 40, RIGHT: 90, SHARP_RIGHT: 130, SLIGHT_LEFT: -40, LEFT: -90, SHARP_LEFT: -130 };
function amLaneHtml(l) {
  const dirs = Array.isArray(l.d) && l.d.length ? l.d : ["STRAIGHT"];
  const go = Boolean(l.f);
  const paths = dirs.map((d) => {
    if (d === "LEFT_U_TURN" || d === "RIGHT_U_TURN") {
      const m = d === "LEFT_U_TURN" ? 1 : -1;
      return `<path d="M${12 + 2 * m} 21V10a${4} ${4} 0 0 ${m > 0 ? 0 : 1} ${-8 * m} 0v3"/>`;
    }
    const ang = AM_LANE_ANG[d] ?? 0;
    const r = (ang * Math.PI) / 180;
    const x1 = 12 + Math.sin(r) * 7;
    const y1 = 11 - Math.cos(r) * 7;
    const hd = (a) => [x1 - Math.sin(r + a) * 4, y1 + Math.cos(r + a) * 4];
    const h1 = hd(0.6);
    const h2 = hd(-0.6);
    const stem = ang === 0 ? "M12 21V5" : `M12 21V11L${x1.toFixed(1)} ${y1.toFixed(1)}`;
    return `<path d="${stem}"/><path d="M${h1[0].toFixed(1)} ${h1[1].toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}L${h2[0].toFixed(1)} ${h2[1].toFixed(1)}"/>`;
  }).join("");
  return `<div class="am-lane${go ? " is-go" : ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${paths}</svg></div>`;
}

/* ---------- painel ---------- */
function amNote(text) {
  const el = document.getElementById("amNote");
  el.hidden = !text;
  el.textContent = text || "";
}

function amRenderHud() {
  const h = am.hud || {};
  const turn = document.getElementById("amTurn");
  const navOn = Boolean(h.nav) && !am.overview;
  turn.hidden = !navOn;
  if (navOn) {
    const wait = Boolean(h.rerouting) || !h.icon;
    turn.classList.toggle("is-wait", wait);
    document.getElementById("amTurnIcon").innerHTML = wait ? '<span class="am-flag">🔄</span>' : amIcon(h.icon, h.exit);
    document.getElementById("amTurnDist").textContent = wait ? "Recalculando…" : h.dist || "";
    document.getElementById("amTurnStreet").textContent = wait ? "Calma que o Cloba acha outro caminho" : h.street || "";
  }
  const speed = Math.max(0, Math.round(Number(h.speed) || 0));
  // v1.80: limite da rua também sem rota (o app pega no TomTom pela rua onde o carro tá)
  const limit = am.overview ? 0 : Math.round(Number(h.limit) || 0);
  amRenderSpeed(speed, limit);
  document.getElementById("amBottom").hidden = Boolean(am.overview);
  const lim = document.getElementById("amLimit");
  lim.hidden = !(limit > 0);
  document.getElementById("amLimitNum").textContent = limit > 0 ? String(limit) : "";
  // v2.38 (APK 4.0): letrinha embaixo da placa: ✏ = correção do Rafa (APK velho não manda). v2.39: o T da TomTom saiu
  const src = limit > 0 ? String(h.limitSrc || "") : "";
  lim.dataset.src = src === "fix" ? "✏" : "";
  lim.classList.toggle("is-fix", src === "fix");
  // v1.80: faixas (do TomTom) embaixo da manobra
  const lanesEl = document.getElementById("amLanes");
  const lanes = navOn && !h.rerouting && Array.isArray(h.lanes) ? h.lanes : null;
  lanesEl.hidden = !lanes;
  if (lanes) lanesEl.innerHTML = lanes.map(amLaneHtml).join("");
  // v1.80: rua atual embaixo no meio
  const road = document.getElementById("amRoad");
  road.hidden = Boolean(am.overview) || !h.road;
  road.textContent = h.road || "";
  amRenderRadar();
  const eta = document.getElementById("amEta");
  eta.hidden = !navOn || !h.eta;
  if (navOn && h.eta) {
    // v2.02: 2 linhas grandes: minutos (cor do trânsito) em cima, 🏁 hora de chegada · km embaixo
    const clock = document.getElementById("amEtaClock");
    clock.textContent = `${h.min} min`;
    clock.className = `is-t${Number(h.traffic) || 1}`;
    document.getElementById("amEtaAt").textContent = `🏁 ${h.eta}`;
    document.getElementById("amEtaLeft").textContent = h.left || "";
  }
  amPlaceRoad();
  amRenderBar();
  amJokeCheck(h);
  amRenderArrive(h);
}

/* ---------- v2.36: 🏁 tela de chegada (APK 3.9 manda hud.arrive; APK velho segue com o cartão nativo) ----------
 * Rafa: na chegada o cartão nativo do Auto encolhia a área livre e o velocímetro ia pro meio.
 * Agora o Java não mostra o cartão e a página desenha: carimbo CHEGOU!, a MESMA piada da voz,
 * resumo (km, minutos, 😇 Pé de anjo) e uma festinha sorteada (confete, fogos, pódio MAX TOBASTEN
 * ou o Cloba dançando). Toda animação acaba sozinha em ~4 s (celular frio); o cartão some quando o
 * Java volta pro "parado" (20 s) ou começa outra rota. */
const AM_PARTY = ["confete", "fogos", "podio", "cloba"];
const AM_PARTY_MS = 4500;
const amArrive = { key: "", timer: 0, last: "" };

function amEsc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function amRenderArrive(h) {
  const box = document.getElementById("amArrive");
  if (!box) return;
  const a = h && h.state === "arrived" && h.arrive && !am.overview ? h.arrive : null;
  if (!a) {
    if (!box.hidden) {
      box.hidden = true;
      amClearParty();
      amArrive.key = "";
    }
    return;
  }
  const key = `${a.joke}|${a.km}|${a.min}|${a.dest || ""}`;
  if (key === amArrive.key) return;
  amArrive.key = key;
  // 😇 Pé de anjo sempre ganha o pódio; o resto sorteia (sem repetir a última festa)
  let party = a.clean ? "podio" : AM_PARTY[Math.floor(Math.random() * AM_PARTY.length)];
  if (!a.clean && party === amArrive.last) party = AM_PARTY[(AM_PARTY.indexOf(party) + 1) % AM_PARTY.length];
  amArrive.last = party;
  const km = Number(a.km) || 0;
  const chips = [];
  if (km > 0) chips.push(`🛣️ ${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`);
  if (a.min) chips.push(`⏱️ ${a.min} min`);
  if (a.clean) chips.push("😇 Pé de anjo");
  if (a.sim) chips.push("🧪 Simulado");
  const title = party === "podio" ? "🏆 MAX TOBASTEN" : "CHEGOU!";
  box.innerHTML = `
    <div class="am-arr-card">
      <div class="am-arr-stamp"><span class="am-arr-flag">🏁</span><b>${title}</b></div>
      ${a.dest ? `<div class="am-arr-dest">em ${amEsc(a.dest)}</div>` : ""}
      ${a.joke ? `<div class="am-arr-joke">🤡 ${amEsc(a.joke)}</div>` : ""}
      ${chips.length ? `<div class="am-arr-chips">${chips.map((c) => `<span>${c}</span>`).join("")}</div>` : ""}
    </div>`;
  box.className = `am-arrive is-${party}`;
  box.hidden = false;
  amParty(party);
}

// festinha de ~4 s, depois some tudo (nada fica animando parado)
function amParty(kind) {
  amClearParty();
  const fx = document.getElementById("amFx");
  if (!fx) return;
  const rnd = (a, b) => a + Math.random() * (b - a);
  let html = "";
  if (kind === "confete") {
    const colors = ["#facc15", "#ef4444", "#22c55e", "#3b82f6", "#ec4899", "#a855f7", "#fb923c"];
    for (let i = 0; i < 40; i += 1) {
      html += `<i class="am-fx-conf" style="left:${rnd(2, 98).toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${rnd(0, 0.9).toFixed(2)}s;--dx:${rnd(-60, 60).toFixed(0)}px;--rot:${rnd(360, 1080).toFixed(0)}deg"></i>`;
    }
  } else if (kind === "fogos") {
    const colors = ["#facc15", "#f472b6", "#22d3ee", "#a3e635", "#fb923c"];
    for (let b = 0; b < 5; b += 1) {
      const x = rnd(12, 88).toFixed(0);
      const y = rnd(12, 55).toFixed(0);
      const c = colors[b % colors.length];
      const delay = (b * 0.55).toFixed(2);
      for (let i = 0; i < 12; i += 1) {
        const ang = (i / 12) * Math.PI * 2;
        html += `<i class="am-fx-spark" style="left:${x}%;top:${y}%;background:${c};box-shadow:0 0 8px ${c};animation-delay:${delay}s;--dx:${(Math.cos(ang) * 90).toFixed(0)}px;--dy:${(Math.sin(ang) * 90).toFixed(0)}px"></i>`;
      }
    }
  } else if (kind === "podio") {
    html = `<div class="am-fx-podio"><span class="am-fx-bubbly">🍾</span><span class="am-fx-cup">🏆</span><span class="am-fx-bubbly is-r">🍾</span></div>`;
    for (let i = 0; i < 18; i += 1) {
      html += `<i class="am-fx-gold" style="left:${rnd(72, 92).toFixed(1)}%;animation-delay:${rnd(0, 1.4).toFixed(2)}s;--dx:${rnd(-90, 90).toFixed(0)}px"></i>`;
    }
  } else {
    html = `<div class="am-fx-cloba"><span>🤡</span><span class="am-fx-notes">🎶</span></div>`;
  }
  fx.innerHTML = html;
  fx.hidden = false;
  amArrive.timer = setTimeout(amClearParty, AM_PARTY_MS);
}

function amClearParty() {
  clearTimeout(amArrive.timer);
  amArrive.timer = 0;
  const fx = document.getElementById("amFx");
  if (fx) {
    fx.innerHTML = "";
    fx.hidden = true;
  }
}

// v2.02: rua atual SEMPRE no meio, debaixo da seta (antes deslizava pra direita e saía do centro).
// Cabe entre a velocidade (esquerda) e a chegada (direita)? fica embaixo, com a largura que sobra.
// Tela dividida apertada? sobe pra cima delas, ainda no meio. No fim mede quanto do painel de
// baixo fica debaixo da seta (am.floor) pra câmera subir o carro pra cima dele.
function amPlaceRoad() {
  const hudEl = document.getElementById("amHud");
  const road = document.getElementById("amRoad");
  const bottomEl = document.getElementById("amBottom");
  const etaEl = document.getElementById("amEta");
  if (!hudEl || !road) return;
  const hud = hudEl.getBoundingClientRect();
  if (!(hud.width > 0)) return;
  // tela dividida (Spotify do lado): chegada em 3 linhas estreitas pra rua caber no meio
  document.body.classList.toggle("am-narrow", hud.width < 620);
  const gap = 12;
  const mid = hud.left + hud.width / 2;
  const shown = (el) => el && !el.hidden;
  if (shown(road)) {
    road.style.bottom = "";
    road.style.maxWidth = "";
    // v2.39: velocímetro foi pra direita e a chegada pra esquerda: cada bloco conta pelo lado onde está
    let leftEdge = hud.left;
    let rightEdge = hud.right;
    [bottomEl, etaEl].forEach((el) => {
      if (!shown(el)) return;
      const r = el.getBoundingClientRect();
      if (r.left + r.width / 2 < mid) leftEdge = Math.max(leftEdge, r.right);
      else rightEdge = Math.min(rightEdge, r.left);
    });
    const room = 2 * Math.min(mid - leftEdge, rightEdge - mid) - 2 * gap;
    road.classList.remove("is-tight");
    if (room >= 150) {
      road.style.maxWidth = `${Math.floor(room)}px`;
      // nome comprido não coube? fonte um tico menor antes das reticências
      if (road.scrollWidth > road.clientWidth + 1) road.classList.add("is-tight");
    } else {
      const rowH = Math.max(
        shown(bottomEl) ? bottomEl.getBoundingClientRect().height : 0,
        shown(etaEl) ? etaEl.getBoundingClientRect().height : 0,
      );
      road.style.bottom = `${Math.round(10 + rowH + 8)}px`;
      road.style.maxWidth = `${Math.floor(hud.width * 0.8)}px`;
    }
  }
  // quanto do painel de baixo tá na coluna do meio (onde a seta anda)
  let floor = 0;
  [bottomEl, etaEl, road].forEach((el) => {
    if (!shown(el)) return;
    const r = el.getBoundingClientRect();
    if (r.left < mid + 45 && r.right > mid - 45) floor = Math.max(floor, hud.bottom - r.top);
  });
  am.floor = floor > 0 ? Math.round(floor + 10) : 0;
}

// v1.81: barrinha de progresso até o destino (rodado ÷ tamanho da rota)
function amRenderBar() {
  const bar = document.getElementById("amEtaBar");
  if (!bar) return;
  const r = am.route;
  const done = (am.tripDone || 0) + am.along;
  const f = r && r.len > 0 ? Math.max(0, Math.min(1, done / (am.tripDone + r.len))) : 0;
  bar.style.width = `${(f * 100).toFixed(1)}%`;
}

/* ---------- camadas ---------- */
function amAddLayers() {
  const map = am.map;
  const skin = amSkin();
  map.addSource("am-route", { type: "geojson", lineMetrics: true, data: amEmpty() });
  map.addSource("am-dest", { type: "geojson", data: amEmpty() });
  map.addSource("am-car", { type: "geojson", data: amEmpty() });
  map.addSource("am-alts", { type: "geojson", data: amEmpty() });
  // v1.80: outros caminhos da prévia, cinza por baixo da rota escolhida
  map.addLayer({
    id: "am-alts",
    type: "line",
    source: "am-alts",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#94a3b8",
      "line-opacity": 0.85,
      "line-width": ["interpolate", ["linear"], ["zoom"], 11, 5, 15, 10, 16.5, 13, 18, 20],
      "line-emissive-strength": 1,
      "line-occlusion-opacity": AM_SEE_THROUGH,
    },
  });
  map.addLayer({
    id: "am-route-casing",
    type: "line",
    source: "am-route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": skin.casing,
      "line-width": AM_W_CASING,
      "line-trim-offset": [0, 0],
      "line-occlusion-opacity": AM_SEE_THROUGH, // v1.80: rota aparece "atrás" dos prédios
    },
  });
  map.addLayer({
    id: "am-route-line",
    type: "line",
    source: "am-route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": skin.route,
      // v2.06: a PRÓPRIA linha muda de cor no trânsito (ideia do Rafa): degradê por trecho (amRouteGradient)
      "line-gradient": amRouteGradient(null),
      "line-width": AM_W_LINE,
      "line-trim-offset": [0, 0],
      "line-emissive-strength": 1,
      "line-occlusion-opacity": AM_SEE_THROUGH,
    },
  });
  // v1.80: 🏁 bandeirinha em pé no destino
  map.addImage("am-flag", amEmojiImage("🏁", 64), { pixelRatio: 2 });
  map.addLayer({
    id: "am-dest-flag",
    type: "symbol",
    source: "am-dest",
    layout: {
      "icon-image": "am-flag",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 16, 1, 19, 1.3],
      "icon-anchor": "bottom-left",
      "icon-offset": [-6, 0],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: { "icon-emissive-strength": 1, "icon-occlusion-opacity": 0.7 },
  });
  // v1.80: 📸 radares (OpenStreetMap) com a plaquinha do limite
  map.addSource("am-radars", { type: "geojson", data: amEmpty() });
  map.addImage("am-radar", amEmojiImage("📸", 44), { pixelRatio: 2 });
  map.addLayer({
    id: "am-radar",
    type: "symbol",
    source: "am-radars",
    minzoom: 12,
    layout: {
      "icon-image": "am-radar",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.6, 16, 0.9, 19, 1.1],
      "icon-anchor": "bottom",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "text-field": ["case", [">", ["get", "lim"], 0], ["to-string", ["get", "lim"]], ""],
      "text-size": 12,
      "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
      "text-anchor": "top",
      "text-offset": [0, 0.15],
      "text-allow-overlap": true,
    },
    paint: {
      "icon-emissive-strength": 1,
      "icon-occlusion-opacity": 0.7,
      "text-color": "#111111",
      "text-halo-color": "#ffffff",
      "text-halo-width": 2.5,
      "text-emissive-strength": 1,
    },
  });
  map.addImage("am-arrow", amArrowImage(skin.route), { pixelRatio: 2 });
  map.addLayer({
    id: "am-car-arrow",
    type: "symbol",
    source: "am-car",
    layout: {
      "icon-image": "am-arrow",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.55, 16, 0.78, 19, 1],
      "icon-rotate": ["get", "head"],
      "icon-rotation-alignment": "map",
      "icon-pitch-alignment": "map",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: { "icon-emissive-strength": 1, "icon-occlusion-opacity": 1 },
  });
  amApplyCar(); // v2.34: carango/seta do 🎨 do celular
  amAddTraffic();
}

/* ---------- v2.22: 🏁 velocímetro Need for Speed do Toba Drive ---------- */
function amApplySpeedo() {
  let p = {};
  try {
    p = JSON.parse(localStorage.getItem("toba_drive_prefs") || "{}") || {};
  } catch (err) {
    p = {};
  }
  const id = AM_SPEEDO_MAX[p.speedo] ? p.speedo : "toba";
  if (id === am.speedo) return;
  am.speedo = id;
  const box = document.getElementById("amSpeed");
  if (!box) return;
  box.className = box.className.replace(/\bam-sp-\S+/g, "").trim();
  box.classList.add(`am-sp-${id}`);
  amRenderSpeed(am.speedWant, am.speedLimit || 0);
}

// ponteiro/arco: o CSS desliza o --p em 0,9 s (≈ uma leitura do GPS), então ele vai
// subindo junto com o carro. O número conta de 1 em 1 até a velocidade nova.
function amRenderSpeed(speed, limit) {
  const box = document.getElementById("amSpeed");
  if (!box) return;
  const max = AM_SPEEDO_MAX[am.speedo] || 160;
  am.speedWant = speed;
  am.speedLimit = limit;
  box.style.setProperty("--p", Math.min(1, speed / max).toFixed(3));
  box.classList.toggle("is-over", limit > 0 && speed > limit + 3);
  const tick = document.getElementById("amSpeedTick");
  tick.hidden = !(limit > 0);
  if (limit > 0) box.style.setProperty("--q", Math.min(1, limit / max).toFixed(3));
  amSpeedCount();
}

function amSpeedCount() {
  if (am.speedTimer) return;
  const step = () => {
    const d = am.speedWant - am.speedShown;
    if (!d) {
      am.speedTimer = 0;
      return;
    }
    // pulo grande (ex.: GPS voltou) anda mais rápido, mas sem passar de ~1 s
    am.speedShown += Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / 4));
    document.getElementById("amSpeedNum").textContent = String(am.speedShown);
    am.speedTimer = setTimeout(step, AM_SPEED_STEP_MS);
  };
  step();
}

/* ---------- v2.34: carango DESENHADO deitado no chão (estilo Waze) ----------
 * A v2.22 usava o modelo 3D do celular, mas no carro ele ficava esquisito (Rafa testou
 * 2026-11-29): a rota vazava por cima dele (line-occlusion-opacity desenha a rota de
 * novo por cima de tudo que é 3D), sumia atrás dos prédios e visto de trás parecia uma
 * caixa. Agora é uma figurinha vista de cima, na mesma camada da seta (am-car-arrow,
 * symbol com icon-occlusion-opacity 1 = sempre por cima da rota e dos prédios).
 * ➤ Seta clássica no celular = a seta de sempre. A cor é a do 🎨 do celular (só pinta o
 * carango: a rota do carro é sempre azul, com o trânsito em amarelo/vermelho). */
const AM_CAR_ROUTE_COLORS = { laranja: "#fb923c", azul: "#3b82f6", verde: "#22c55e", rosa: "#ec4899", roxo: "#a855f7", ciano: "#22d3ee" }; // = DRIVE_ROUTE_COLORS
// id do DRIVE_VEHICLES -> desenho (gt = prêmio do MAX TOBASTEN que saiu do 🎨 na v1.83)
const AM_CAR_KIND = { seta: "arrow", gt: "carro", corujao: "viatura" };
const AM_CAR_SIZE = 1.3; // figurinha um tico maior que a seta (o carango é comprido)

// O que o Rafa escolheu no 🎨 do celular: { kind, color } (só lê, nunca grava)
function amCarPick() {
  let p = {};
  try {
    p = JSON.parse(localStorage.getItem("toba_drive_prefs") || "{}") || {};
  } catch (err) {
    p = {};
  }
  const id = typeof p.vehicle === "string" ? p.vehicle : "seta";
  let kind = AM_CAR_KIND[id] || id;
  if (kind !== "arrow" && !AM_CAR_DRAW[kind]) kind = "carro";
  const color = AM_CAR_ROUTE_COLORS[p.routeColor] || AM_CAR_ROUTE_COLORS.laranja;
  return { kind, color };
}

// troca seta <-> carango (e qual carango/cor). Só mexe se mudou.
function amApplyCar() {
  const map = am.map;
  if (!map || !map.getLayer("am-car-arrow")) return;
  const { kind, color } = amCarPick();
  const id = kind === "arrow" ? `am-arrow-${color.slice(1)}` : `am-veh-${kind}-${color.slice(1)}`;
  if (am.carImg === id) return;
  try {
    // v2.39: carango desenhado em 2x (AM_CAR_RES) = pixelRatio 4, mesmo tamanho na tela e mais nítido
    if (!map.hasImage(id)) map.addImage(id, kind === "arrow" ? amArrowImage(color) : amCarImage(kind, color), { pixelRatio: kind === "arrow" ? 2 : 2 * AM_CAR_RES });
    map.setLayoutProperty("am-car-arrow", "icon-image", id);
    const k = kind === "arrow" ? 1 : AM_CAR_SIZE;
    map.setLayoutProperty("am-car-arrow", "icon-size", ["interpolate", ["linear"], ["zoom"], 12, 0.55 * k, 16, 0.78 * k, 19, 1 * k]);
    am.carImg = id;
  } catch (err) {
    console.warn("Carango:", err);
    map.setLayoutProperty("am-car-arrow", "icon-image", "am-arrow");
    am.carImg = "am-arrow";
  }
}

/* desenhos (vistos de cima, frente pra CIMA, centro no meio). v2.39: "parece uma sulfite
 * amassada" (Rafa) → redesenhados com cara de 3D: sombra no chão, lataria com degradê
 * (borda escura, meio claro = carroceria arredondada), vidro com reflexo, teto com brilho,
 * retrovisor, pneu, farol e lanterna acesos. Canvas 128 x 128 lógico desenhado em 2x
 * (AM_CAR_RES): sai nítido na tela do carro. Cada um recebe o contexto já no centro e a cor. */
const AM_CAR_RES = 2;

function amRound(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

// k < 1 escurece, k > 1 clareia (puxa pro branco)
function amShade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255];
  const f = (v) => Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${ch.map(f).join(",")})`;
}

function amGrad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}

// lataria "redonda": escuro nas bordas, claro no meio (luz vindo de cima-esquerda)
function amBodyPaint(g, color, w) {
  return amGrad(g, -w / 2, 0, w / 2, 0, [
    [0, amShade(color, 0.78)],
    [0.18, amShade(color, 1.08)],
    [0.42, amShade(color, 1.38)],
    [0.62, amShade(color, 1.12)],
    [0.85, amShade(color, 0.98)],
    [1, amShade(color, 0.72)],
  ]);
}

// sombra macia no chão (deslocada pra baixo-direita)
function amDropShadow(g, draw) {
  g.save();
  g.shadowColor = "rgba(0,0,0,0.55)";
  g.shadowBlur = 10;
  g.shadowOffsetX = 2;
  g.shadowOffsetY = 5;
  g.fillStyle = "rgba(0,0,0,0.35)";
  draw();
  g.fill();
  g.restore();
}

// contorninho claro: aparece em mapa escuro e claro sem virar "adesivo"
// v2.39 (Rafa: "na tela fica meio apagada"): contorno branco cheio + brilho em volta
function amRim(g, width = 2.6) {
  g.save();
  g.shadowColor = "rgba(255,255,255,0.75)";
  g.shadowBlur = 6;
  g.lineWidth = width;
  g.strokeStyle = "#ffffff";
  g.stroke();
  g.restore();
}

function amTire(g, x, y, w, h) {
  amRound(g, x, y, w, h, 3);
  g.fillStyle = amGrad(g, x, 0, x + w, 0, [[0, "#050506"], [0.5, "#2b2d31"], [1, "#050506"]]);
  g.fill();
}

function amLight(g, x, y, w, h, color, glow) {
  g.save();
  g.shadowColor = glow;
  g.shadowBlur = 7;
  amRound(g, x, y, w, h, 2.5);
  g.fillStyle = color;
  g.fill();
  g.restore();
}

// vidro escuro com reflexo em diagonal
function amGlass(g, path, x0, y0, x1, y1) {
  path();
  g.fillStyle = amGrad(g, x0, y0, x1, y1, [[0, "#475569"], [0.55, "#1e293b"], [1, "#0f172a"]]);
  g.fill();
  g.save();
  path();
  g.clip();
  g.fillStyle = "rgba(255,255,255,0.4)";
  g.beginPath();
  g.moveTo(x0 + (x1 - x0) * 0.15, y1);
  g.lineTo(x0 + (x1 - x0) * 0.42, y0);
  g.lineTo(x0 + (x1 - x0) * 0.56, y0);
  g.lineTo(x0 + (x1 - x0) * 0.29, y1);
  g.closePath();
  g.fill();
  g.restore();
}

// contorno de carro de passeio: frente um tico mais estreita e redonda
function amSedanPath(g, w, l) {
  const x = -w / 2;
  const y = -l / 2;
  g.beginPath();
  g.moveTo(x + 9, y + 1);
  g.quadraticCurveTo(0, y - 2, w / 2 - 9, y + 1);
  g.quadraticCurveTo(w / 2 - 1, y + 3, w / 2, y + 16);
  g.lineTo(w / 2, y + l - 12);
  g.quadraticCurveTo(w / 2, y + l, w / 2 - 10, y + l);
  g.lineTo(x + 10, y + l);
  g.quadraticCurveTo(x, y + l, x, y + l - 12);
  g.lineTo(x, y + 16);
  g.quadraticCurveTo(x + 1, y + 3, x + 9, y + 1);
  g.closePath();
}

// carro de passeio (base de táxi, viatura, picape): w largura, l comprimento
function amDrawSedan(g, color, o = {}) {
  const w = o.w || 46;
  const l = o.l || 92;
  const x = -w / 2;
  const y = -l / 2;
  const body = () => amSedanPath(g, w, l);
  amDropShadow(g, body);
  // pneus aparecendo dos lados
  [y + 13, y + l - 29].forEach((wy) => {
    amTire(g, x - 3.5, wy, 7, 17);
    amTire(g, x + w - 3.5, wy, 7, 17);
  });
  // lataria
  body();
  g.fillStyle = amBodyPaint(g, color, w);
  g.fill();
  amRim(g);
  // capô: vinco no meio e brilho
  g.save();
  body();
  g.clip();
  g.fillStyle = amGrad(g, 0, y, 0, y + 26, [[0, "rgba(255,255,255,0.22)"], [1, "rgba(255,255,255,0)"]]);
  g.fillRect(x, y, w, 26);
  g.strokeStyle = "rgba(0,0,0,0.18)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-7, y + 5);
  g.lineTo(-5, y + 24);
  g.moveTo(7, y + 5);
  g.lineTo(5, y + 24);
  g.stroke();
  g.restore();
  // retrovisores
  g.fillStyle = amShade(color, 0.7);
  [[x - 4, y + 29], [x + w - 1, y + 29]].forEach(([mx, my]) => {
    g.beginPath();
    g.ellipse(mx + 2.5, my, 3.5, 2.4, 0, 0, Math.PI * 2);
    g.fill();
  });
  // para-brisa
  const ws = () => {
    g.beginPath();
    g.moveTo(x + 6, y + 27);
    g.quadraticCurveTo(0, y + 23, w / 2 - 6, y + 27);
    g.lineTo(w / 2 - 9, y + 41);
    g.lineTo(x + 9, y + 41);
    g.closePath();
  };
  amGlass(g, ws, x + 6, y + 24, w / 2 - 6, y + 41);
  if (o.bed) {
    // cabine curta + caçamba
    const roofH = 12;
    amRound(g, x + 9, y + 41, w - 18, roofH, 4);
    g.fillStyle = amGrad(g, x + 9, 0, w / 2 - 9, 0, [[0, amShade(color, 0.85)], [0.45, amShade(color, 1.3)], [1, amShade(color, 0.8)]]);
    g.fill();
    amGlass(g, () => amRound(g, x + 9, y + 53, w - 18, 5, 2), x + 9, y + 53, w / 2 - 9, y + 58);
    // caçamba com fundo e frisos
    amRound(g, x + 6, y + 61, w - 12, l - 67, 4);
    g.fillStyle = amGrad(g, 0, y + 61, 0, y + l - 6, [[0, "#0b1220"], [1, "#1f2937"]]);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.12)";
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 1; i <= 3; i += 1) {
      const fx = x + 6 + ((w - 12) * i) / 4;
      g.moveTo(fx, y + 64);
      g.lineTo(fx, y + l - 9);
    }
    g.stroke();
  } else {
    // janelas laterais (fio escuro dos dois lados do teto)
    g.fillStyle = "#0b1220";
    amRound(g, x + 5, y + 42, 4, 25, 2);
    g.fill();
    amRound(g, x + w - 9, y + 42, 4, 25, 2);
    g.fill();
    // teto com brilho
    amRound(g, x + 9, y + 41, w - 18, 27, 6);
    g.fillStyle = amGrad(g, x + 9, 0, w / 2 - 9, 0, [[0, amShade(color, 0.85)], [0.4, amShade(color, 1.35)], [1, amShade(color, 0.78)]]);
    g.fill();
    g.fillStyle = amGrad(g, 0, y + 41, 0, y + 68, [[0, "rgba(255,255,255,0.18)"], [1, "rgba(255,255,255,0)"]]);
    amRound(g, x + 9, y + 41, w - 18, 27, 6);
    g.fill();
    // vidro de trás
    const rw = () => {
      g.beginPath();
      g.moveTo(x + 9, y + 68);
      g.lineTo(w / 2 - 9, y + 68);
      g.lineTo(w / 2 - 7, y + 77);
      g.quadraticCurveTo(0, y + 79, x + 7, y + 77);
      g.closePath();
    };
    amGlass(g, rw, x + 7, y + 68, w / 2 - 7, y + 79);
    // tampa do porta-malas
    g.strokeStyle = "rgba(0,0,0,0.22)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x + 7, y + l - 7);
    g.lineTo(w / 2 - 7, y + l - 7);
    g.stroke();
  }
  // faróis (amarelinho aceso) e lanternas (vermelho aceso)
  amLight(g, x + 4, y + 2, 10, 5, "#fffbeb", "rgba(253,230,138,0.95)");
  amLight(g, x + w - 14, y + 2, 10, 5, "#fffbeb", "rgba(253,230,138,0.95)");
  amLight(g, x + 4, y + l - 5, 10, 4, "#f87171", "rgba(239,68,68,0.9)");
  amLight(g, x + w - 14, y + l - 5, 10, 4, "#f87171", "rgba(239,68,68,0.9)");
}

const AM_CAR_DRAW = {
  carro(g, c) {
    amDrawSedan(g, c);
  },
  taxi(g, c) {
    amDrawSedan(g, c);
    // luminoso TÁXI no teto
    g.save();
    g.shadowColor = "rgba(250,204,21,0.9)";
    g.shadowBlur = 6;
    amRound(g, -11, -3, 22, 10, 3);
    g.fillStyle = amGrad(g, 0, -3, 0, 7, [[0, "#fde047"], [1, "#eab308"]]);
    g.fill();
    g.restore();
    g.strokeStyle = "#111";
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = "#111";
    g.font = "900 7px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("TÁXI", 0, 2.3);
  },
  viatura(g, c) {
    amDrawSedan(g, c);
    // capô branco de viatura
    g.save();
    amSedanPath(g, 46, 92);
    g.clip();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.fillRect(-23, -46, 46, 18);
    g.restore();
    // giroflex vermelho e azul acesos
    amLight(g, -16, -4, 15, 8, "#ef4444", "rgba(239,68,68,1)");
    amLight(g, 1, -4, 15, 8, "#3b82f6", "rgba(59,130,246,1)");
    g.fillStyle = "#e5e7eb";
    g.fillRect(-1, -4, 2, 8);
  },
  picape(g, c) {
    amDrawSedan(g, c, { w: 50, l: 102, bed: true });
  },
  f1(g, c) {
    const body = () => {
      g.beginPath();
      g.moveTo(0, -52);
      g.quadraticCurveTo(7, -40, 8, -16);
      g.quadraticCurveTo(17, -8, 17, 8);
      g.lineTo(15, 26);
      g.quadraticCurveTo(0, 32, -15, 26);
      g.lineTo(-17, 8);
      g.quadraticCurveTo(-17, -8, -8, -16);
      g.quadraticCurveTo(-7, -40, 0, -52);
      g.closePath();
    };
    amDropShadow(g, body);
    // pneuzão de fora (largo e com faixa)
    [[-30, -36, 11, 19], [-30, 14, 12, 22], [19, -36, 11, 19], [18, 14, 12, 22]].forEach(([px, py, tw, th]) => {
      amTire(g, px, py, tw, th);
      g.fillStyle = "rgba(250,204,21,0.8)";
      g.fillRect(px + 1, py + th / 2 - 1, tw - 2, 2);
    });
    // braços da suspensão
    g.strokeStyle = "#1f2937";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-20, -27);
    g.lineTo(-6, -24);
    g.moveTo(20, -27);
    g.lineTo(6, -24);
    g.moveTo(-19, 24);
    g.lineTo(-12, 20);
    g.moveTo(19, 24);
    g.lineTo(12, 20);
    g.stroke();
    // asa da frente e de trás
    amRound(g, -27, -52, 54, 7, 2);
    g.fillStyle = amGrad(g, -27, 0, 27, 0, [[0, "#111"], [0.5, amShade(c, 1.1)], [1, "#111"]]);
    g.fill();
    amRound(g, -22, 33, 44, 10, 2);
    g.fillStyle = amGrad(g, 0, 33, 0, 43, [[0, amShade(c, 1.2)], [1, amShade(c, 0.5)]]);
    g.fill();
    // corpo
    body();
    g.fillStyle = amBodyPaint(g, c, 34);
    g.fill();
    amRim(g, 2);
    // halo e capacete
    g.strokeStyle = "#111827";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, -2, 8, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    g.beginPath();
    g.arc(0, 2, 6, 0, Math.PI * 2);
    g.fillStyle = amGrad(g, -6, -4, 6, 8, [[0, "#fef08a"], [1, "#ca8a04"]]);
    g.fill();
    g.fillStyle = "#0f172a";
    g.fillRect(-4, -1, 8, 2.5);
  },
  moto(g, c) {
    const body = () => amRound(g, -11, -27, 22, 52, 10);
    amDropShadow(g, body);
    amTire(g, -5, -48, 10, 22);
    amTire(g, -5, 26, 10, 22);
    // garfo e guidão
    g.fillStyle = "#9ca3af";
    amRound(g, -23, -24, 46, 4.5, 2);
    g.fill();
    g.fillStyle = "#111827";
    amRound(g, -25, -25, 6, 6.5, 2);
    g.fill();
    amRound(g, 19, -25, 6, 6.5, 2);
    g.fill();
    // tanque/carenagem
    body();
    g.fillStyle = amBodyPaint(g, c, 22);
    g.fill();
    amRim(g, 2);
    // piloto: ombros e capacete com viseira
    g.fillStyle = amGrad(g, -13, 0, 13, 0, [[0, "#111827"], [0.5, "#374151"], [1, "#111827"]]);
    g.beginPath();
    g.ellipse(0, 7, 13, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, 0, 9, 0, Math.PI * 2);
    g.fillStyle = amGrad(g, -8, -8, 8, 8, [[0, "#4b5563"], [1, "#030712"]]);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.beginPath();
    g.ellipse(-3, -4, 3, 2, -0.5, 0, Math.PI * 2);
    g.fill();
    amLight(g, -3, -46, 6, 4, "#fffbeb", "rgba(253,230,138,0.95)");
    amLight(g, -3, 44, 6, 3, "#f87171", "rgba(239,68,68,0.9)");
  },
  busao(g, c) {
    const w = 48;
    const l = 120;
    const body = () => amRound(g, -w / 2, -l / 2, w, l, 9);
    amDropShadow(g, body);
    [-l / 2 + 16, l / 2 - 34, l / 2 - 16].forEach((wy) => {
      amTire(g, -w / 2 - 3, wy, 6, 13);
      amTire(g, w / 2 - 3, wy, 6, 13);
    });
    body();
    g.fillStyle = amBodyPaint(g, c, w);
    g.fill();
    amRim(g);
    // vidrão da frente
    amGlass(g, () => amRound(g, -w / 2 + 4, -l / 2 + 3, w - 8, 10, 4), -w / 2 + 4, -l / 2 + 3, w / 2 - 4, -l / 2 + 13);
    // janelas dos lados
    g.fillStyle = "#0b1220";
    amRound(g, -w / 2 + 3, -l / 2 + 16, 4, l - 26, 2);
    g.fill();
    amRound(g, w / 2 - 7, -l / 2 + 16, 4, l - 26, 2);
    g.fill();
    // teto claro com o ar-condicionado
    amRound(g, -w / 2 + 9, -l / 2 + 16, w - 18, l - 26, 4);
    g.fillStyle = amGrad(g, -w / 2 + 9, 0, w / 2 - 9, 0, [[0, "#cbd5e1"], [0.45, "#f8fafc"], [1, "#cbd5e1"]]);
    g.fill();
    [[-l / 2 + 26, 18], [6, 24]].forEach(([ay, ah]) => {
      amRound(g, -10, ay, 20, ah, 3);
      g.fillStyle = "#94a3b8";
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.15)";
      g.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        g.beginPath();
        g.moveTo(-8, ay + (ah * i) / 4);
        g.lineTo(8, ay + (ah * i) / 4);
        g.stroke();
      }
    });
    // letreiro laranja
    g.fillStyle = "#fb923c";
    amRound(g, -10, -l / 2 + 17, 20, 5, 2);
    g.fill();
    amLight(g, -w / 2 + 4, -l / 2 + 0.5, 8, 3, "#fffbeb", "rgba(253,230,138,0.95)");
    amLight(g, w / 2 - 12, -l / 2 + 0.5, 8, 3, "#fffbeb", "rgba(253,230,138,0.95)");
    amLight(g, -w / 2 + 4, l / 2 - 4, 8, 3, "#f87171", "rgba(239,68,68,0.9)");
    amLight(g, w / 2 - 12, l / 2 - 4, 8, 3, "#f87171", "rgba(239,68,68,0.9)");
  },
  tartaruga(g) {
    const shell = () => {
      g.beginPath();
      g.ellipse(0, 0, 25, 31, 0, 0, Math.PI * 2);
    };
    amDropShadow(g, shell);
    // patinhas e cabeça
    g.fillStyle = amGrad(g, -30, 0, 30, 0, [[0, "#4d7c0f"], [0.5, "#84cc16"], [1, "#4d7c0f"]]);
    [[-27, -26], [17, -26], [-27, 15], [17, 15]].forEach(([px, py]) => {
      amRound(g, px, py, 10, 13, 5);
      g.fill();
    });
    g.beginPath();
    g.ellipse(0, -39, 9, 10, 0, 0, Math.PI * 2);
    g.fillStyle = "#84cc16";
    g.fill();
    g.fillStyle = "#111";
    g.beginPath();
    g.arc(-4, -42, 1.6, 0, Math.PI * 2);
    g.arc(4, -42, 1.6, 0, Math.PI * 2);
    g.fill();
    // casco com degradê redondo e hexágonos
    shell();
    const gr = g.createRadialGradient(-6, -8, 3, 0, 0, 32);
    gr.addColorStop(0, "#65a30d");
    gr.addColorStop(0.7, "#3f6212");
    gr.addColorStop(1, "#1a2e05");
    g.fillStyle = gr;
    g.fill();
    amRim(g, 2);
    g.strokeStyle = "rgba(190,242,100,0.65)";
    g.lineWidth = 1.6;
    const hex = (cx, cy, r) => {
      g.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.closePath();
      g.stroke();
    };
    hex(0, 0, 9);
    [[0, -17], [0, 17], [-14, -8], [14, -8], [-14, 9], [14, 9]].forEach(([hx, hy]) => hex(hx, hy, 7));
  },
  foguete(g, c) {
    const body = () => {
      g.beginPath();
      g.moveTo(0, -54);
      g.quadraticCurveTo(17, -30, 14, 34);
      g.lineTo(-14, 34);
      g.quadraticCurveTo(-17, -30, 0, -54);
      g.closePath();
    };
    amDropShadow(g, body);
    // fogo atrás (acesinho)
    g.save();
    g.shadowColor = "rgba(249,115,22,1)";
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(-10, 34);
    g.quadraticCurveTo(0, 70, 10, 34);
    g.closePath();
    g.fillStyle = amGrad(g, 0, 34, 0, 62, [[0, "#fde047"], [0.5, "#f97316"], [1, "rgba(239,68,68,0)"]]);
    g.fill();
    g.restore();
    // aletas
    g.beginPath();
    g.moveTo(-12, 10);
    g.lineTo(-27, 36);
    g.lineTo(27, 36);
    g.lineTo(12, 10);
    g.closePath();
    g.fillStyle = amGrad(g, -27, 0, 27, 0, [[0, amShade(c, 0.5)], [0.5, amShade(c, 1.15)], [1, amShade(c, 0.5)]]);
    g.fill();
    // corpo prateado
    body();
    g.fillStyle = amGrad(g, -15, 0, 15, 0, [[0, "#64748b"], [0.35, "#f8fafc"], [0.6, "#e2e8f0"], [1, "#475569"]]);
    g.fill();
    amRim(g, 2);
    // bico na cor
    g.save();
    body();
    g.clip();
    g.fillStyle = amBodyPaint(g, c, 30);
    g.fillRect(-16, -56, 32, 22);
    g.restore();
    // janelinha
    g.beginPath();
    g.arc(0, -10, 6.5, 0, Math.PI * 2);
    g.fillStyle = amGrad(g, -6, -16, 6, -4, [[0, "#bae6fd"], [1, "#0369a1"]]);
    g.fill();
    g.strokeStyle = "#94a3b8";
    g.lineWidth = 2;
    g.stroke();
  },
  ovni(g, c) {
    const disc = () => {
      g.beginPath();
      g.arc(0, 0, 40, 0, Math.PI * 2);
    };
    amDropShadow(g, disc);
    disc();
    const gr = g.createRadialGradient(-12, -12, 4, 0, 0, 42);
    gr.addColorStop(0, "#f1f5f9");
    gr.addColorStop(0.55, "#94a3b8");
    gr.addColorStop(1, "#334155");
    g.fillStyle = gr;
    g.fill();
    amRim(g, 2);
    g.strokeStyle = "rgba(15,23,42,0.35)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.stroke();
    // luzinhas acesas na cor
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      amLight(g, Math.sin(a) * 33 - 3, Math.cos(a) * 33 - 3, 6, 6, amShade(c, 1.3), c);
    }
    // cúpula de vidro com o ET
    g.beginPath();
    g.arc(0, 0, 17, 0, Math.PI * 2);
    g.fillStyle = amGrad(g, -14, -14, 14, 14, [[0, "rgba(186,230,253,0.95)"], [1, "rgba(8,145,178,0.95)"]]);
    g.fill();
    g.fillStyle = "#a3e635";
    g.beginPath();
    g.ellipse(0, -2, 6, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#111";
    g.beginPath();
    g.ellipse(-2.5, -3, 1.6, 2.4, 0, 0, Math.PI * 2);
    g.ellipse(2.5, -3, 1.6, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.ellipse(-7, -8, 4, 2.5, -0.7, 0, Math.PI * 2);
    g.fill();
  },
  fantasma(g) {
    const ghost = () => {
      g.beginPath();
      g.moveTo(-28, 38);
      g.lineTo(-28, -10);
      g.arc(0, -10, 28, Math.PI, 0);
      g.lineTo(28, 38);
      for (let i = 0; i < 4; i += 1) g.quadraticCurveTo(21 - i * 14, 28, 14 - i * 14, 38);
      g.closePath();
    };
    amDropShadow(g, ghost);
    ghost();
    g.fillStyle = amGrad(g, -28, 0, 28, 0, [[0, "#cbd5e1"], [0.4, "#ffffff"], [1, "#94a3b8"]]);
    g.fill();
    g.strokeStyle = "rgba(148,163,184,0.9)";
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = "#111827";
    g.beginPath();
    g.ellipse(-10, -12, 5, 8, 0, 0, Math.PI * 2);
    g.ellipse(10, -12, 5, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(-11, -15, 1.8, 0, Math.PI * 2);
    g.arc(9, -15, 1.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#111827";
    g.beginPath();
    g.ellipse(0, 10, 6, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(244,114,182,0.45)";
    g.beginPath();
    g.ellipse(-17, 2, 5, 3, 0, 0, Math.PI * 2);
    g.ellipse(17, 2, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
  },
};

function amCarImage(kind, color) {
  const size = 128 * AM_CAR_RES;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  g.scale(AM_CAR_RES, AM_CAR_RES);
  g.translate(64, 64);
  g.lineJoin = "round";
  (AM_CAR_DRAW[kind] || AM_CAR_DRAW.carro)(g, color);
  return g.getImageData(0, 0, size, size);
}

const AM_TRAFFIC_BASE_FILTER = ["match", ["get", "congestion"], ["moderate", "heavy", "severe"], true, false];

// v1.80: 🚦 trânsito das ruas em volta (Mapbox Traffic), SÓ amarelo / vermelho / vinho,
// por baixo da rota (v2.05: mais grosso ainda; o da PRÓPRIA rota é a cor da linha azul, v2.06).
// Rua livre (verde) não aparece.
function amAddTraffic() {
  const map = am.map;
  am.trafficSig = null; // v2.19: camada nova = corredor tem que ser aplicado de novo
  try {
    map.addSource("am-traffic", { type: "vector", url: "mapbox://mapbox.mapbox-traffic-v1" });
    map.addLayer({
      id: "am-traffic",
      type: "line",
      source: "am-traffic",
      "source-layer": "traffic",
      filter: AM_TRAFFIC_BASE_FILTER,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["match", ["get", "congestion"], "severe", AM_JAM_COLORS[3], "heavy", AM_JAM_COLORS[2], AM_JAM_COLORS[1]],
        "line-width": AM_W_CITY_TRAFFIC,
        "line-offset": ["interpolate", ["linear"], ["zoom"], 12, 1, 16, 3, 19, 6],
        "line-opacity": 0.9,
        "line-emissive-strength": 1,
        "line-occlusion-opacity": AM_SEE_THROUGH,
      },
    }, "am-alts");
    // v2.07: casa o trânsito ao vivo na rota (a TomTom só manda na hora de traçar)
    setInterval(() => {
      if (!amLiveDue()) return; // v2.20: parado e nada mudou = nem calcula
      try {
        amMatchLiveTraffic();
      } catch (err) {
        console.warn("Trânsito ao vivo na rota:", err?.message || err);
      }
    }, AM_LIVE_TRAFFIC_MS);
    setInterval(() => {
      try {
        map.getSource("am-traffic")?.reload();
      } catch (err) {
        /* carregando */
      }
      // v2.20: trânsito novo chegou = casa na rota uns segundos depois (os pedaços carregando)
      setTimeout(() => {
        am.liveLast = null;
      }, 6000);
    }, 120000);
  } catch (err) {
    console.warn("Trânsito do Mapbox não entrou:", err?.message || err);
  }
}

// emoji desenhado num quadradinho (bandeira, radar)
function amEmojiImage(emoji, size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${Math.round(size * 0.8)}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  g.shadowColor = "rgba(0,0,0,0.4)";
  g.shadowBlur = 4;
  g.fillText(emoji, size / 2, size / 2 + size * 0.04);
  return g.getImageData(0, 0, size, size);
}

// v2.02: Auto = pelo horário do celular (pedido do Rafa, no lugar do farol do carro):
// v2.05 (sem amanhecer): 6h–17h dia · 17h–19h30 entardecer · 19h30–6h noite
function amLightByClock(d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  if (m >= 6 * 60 && m < 17 * 60) return "day";
  if (m >= 17 * 60 && m < 19 * 60 + 30) return "dusk";
  return "night";
}

// Luz do mapa: a da skin escolhida, ou Auto pelo horário
function amLight() {
  return amSkin().light || amLightByClock();
}

function amApplySkin() {
  const map = am.map;
  if (!map || !am.styleOk) return;
  const skin = amSkin();
  map.setPaintProperty("am-route-line", "line-color", skin.route);
  map.setPaintProperty("am-route-casing", "line-color", skin.casing);
  amPaintRouteTraffic(am.overview ? am.overview.route : am.route); // v2.06: degradê usa o azul da skin
  // (v2.34: a seta/carango do carro usa a cor do 🎨 do celular, amApplyCar: não muda aqui)
  document.documentElement.style.setProperty("--am-accent", skin.route);
  amApplyLook(true);
}

// Luz (Auto = pelo horário) + tema da skin + 3D: só mexe se mudou
function amApplyLook(force = false) {
  const map = am.map;
  if (!map || !am.styleOk) return;
  const skin = amSkin();
  const light = amLight();
  const look = `${light}|${skin.theme}|${am.cfg.mode3d}`;
  if (!force && look === am.appliedLook) return;
  am.appliedLook = look;
  const set = (k, v) => {
    try {
      map.setConfigProperty("basemap", k, v);
    } catch (err) {
      /* propriedade que esta versão do Standard não conhece: ignora */
    }
  };
  set("lightPreset", light);
  set("theme", skin.theme);
  set("show3dObjects", Boolean(am.cfg.mode3d));
  const dark = light === "night" || light === "dusk";
  document.body.classList.toggle("am-dark", dark);
  document.body.classList.toggle("am-light", !dark);
}

/* ---------- rota ---------- */
// v2.05: rota nova é da mesma viagem se o destino é o mesmo (até 250 m, igual à continuação da v2.03)
function amSameDest(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  return amDist(a, b) <= 250;
}

function amSetRouteData(r) {
  if (!am.map || !am.styleOk) return;
  am.map.getSource("am-route").setData(r ? amLine(r.pts) : amEmpty());
  am.map.getSource("am-dest").setData(r && r.dest
    ? { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [r.dest[1], r.dest[0]] } }
    : amEmpty());
  amPaintRouteTraffic(r);
  amUpdateTrim();
  amUpdateTrafficArea(); // v2.19: trânsito da cidade só em volta da rota
}

// v2.06: cor da linha ao longo da rota. Azul onde tá livre, amarelo/vermelho/vinho nos trechos
// de trânsito. v2.07: nível por pedaço da rota = o maior entre a TomTom (r.jams, só da hora que a
// rota foi traçada) e o trânsito AO VIVO do Mapbox casado na rota (r.live, amMatchLiveTraffic).
function amRouteLevels(r) {
  const n = r.pts.length - 1;
  const lv = new Uint8Array(Math.max(0, n));
  const put = (list) => (Array.isArray(list) ? list : []).forEach((j) => {
    for (let i = Math.max(0, j.a); i < Math.min(n, j.b); i++) if (j.lvl > lv[i]) lv[i] = j.lvl;
  });
  put(r.jams);
  put(r.live);
  return lv;
}

function amRouteGradient(r) {
  const blue = amSkin().route;
  const flat = ["interpolate", ["linear"], ["line-progress"], 0, blue, 1, blue];
  if (!r || !Array.isArray(r.pts) || r.pts.length < 2 || !(r.len > 0)) return flat;
  const lv = amRouteLevels(r);
  const stops = []; // [entrada, cor, ...] sempre subindo (exigência do step)
  let cur = 0;
  for (let i = 0; i <= lv.length; i++) {
    const l = i < lv.length ? lv[i] : 0;
    if (l === cur) continue;
    let f = Math.min(1, r.cum[i] / r.len);
    if (f >= 1) break;
    f = Math.max(f, stops.length ? stops[stops.length - 2] + 1e-7 : 1e-7);
    stops.push(f, l ? AM_JAM_COLORS[l] || AM_JAM_COLORS[1] : blue);
    cur = l;
  }
  return stops.length ? ["step", ["line-progress"], blue, ...stops] : flat;
}

/* ---------- v2.07: trânsito AO VIVO casado na rota ----------
 * A TomTom só manda o trânsito na hora de traçar/recalcular. O Mapbox Traffic (o mesmo das
 * listrinhas das ruas em volta) atualiza a cada 2 min: aqui a gente pega as linhas dele que
 * passam EM CIMA da rota (até 14 m) e no MESMO sentido (até 35°; as linhas do Mapbox são
 * desenhadas no sentido do fluxo, então pista contrária e rua paralela ficam de fora) e pinta
 * o pedaço da rota. Só da posição do carro até 6 km pra frente. Não gasta TomTom. */
const AM_LIVE_TRAFFIC_MS = 20000; // de quanto em quanto CONFERE se precisa casar de novo (v2.20)
// v2.20: só casa de novo se a rota mudou, se andou 400 m (o casamento já olha 6 km pra frente)
// ou se o trânsito do Mapbox recarregou (a cada 2 min). Parado no congestionamento = 1x a cada 2 min.
const AM_LIVE_MOVE_M = 400;
const AM_LIVE_MAX_AGE_MS = 150000;
const AM_LIVE_NEAR_M = 14;
const AM_LIVE_HEAD_DEG = 35;
const AM_LIVE_AHEAD_M = 6000;
const AM_LIVE_MIN_RUN_M = 40;
const AM_LIVE_LVL = { moderate: 1, heavy: 2, severe: 3 };

function amLiveSegments() {
  const map = am.map;
  let feats = [];
  try {
    feats = map.querySourceFeatures("am-traffic", { sourceLayer: "traffic" });
  } catch (err) {
    return [];
  }
  const out = [];
  feats.forEach((f) => {
    const lvl = AM_LIVE_LVL[f.properties && f.properties.congestion];
    if (!lvl || !f.geometry) return;
    const g = f.geometry;
    const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
    lines.forEach((line) => {
      for (let i = 1; i < line.length; i++) out.push({ a: line[i - 1], b: line[i], lvl });
    });
  });
  return out;
}

// metros locais (equiretangular) em volta de lat0: [x, y]
function amLocalXY(lng, lat, lat0) {
  const k = 111320;
  return [lng * k * Math.cos((lat0 * Math.PI) / 180), lat * k];
}

function amSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  const x = a[0] + t * dx - p[0];
  const y = a[1] + t * dy - p[1];
  return Math.sqrt(x * x + y * y);
}

function amHeadDiff(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// v2.20: precisa casar o trânsito de novo agora?
function amLiveDue() {
  const r = am.overview ? null : am.route;
  if (!r) return false;
  const last = am.liveLast;
  if (!last || last.id !== r.id) return true;
  if (Math.abs(am.along - last.along) >= AM_LIVE_MOVE_M) return true;
  return performance.now() - last.at >= AM_LIVE_MAX_AGE_MS;
}

function amMatchLiveTraffic() {
  const map = am.map;
  const r = am.overview ? null : am.route;
  if (!map || !am.styleOk || !r || !map.getSource("am-traffic")) return;
  am.liveLast = { id: r.id, along: am.along, at: performance.now() };
  const segs = amLiveSegments();
  const lat0 = r.pts[0][0];
  // grade de ~60 m com os pedaços de trânsito
  const CELL = 60;
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / CELL)}|${Math.floor(y / CELL)}`;
  segs.forEach((s) => {
    const A = amLocalXY(s.a[0], s.a[1], lat0);
    const B = amLocalXY(s.b[0], s.b[1], lat0);
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 0.5) return;
    const head = (Math.atan2(B[0] - A[0], B[1] - A[1]) * 180) / Math.PI;
    const item = { A, B, head, lvl: s.lvl };
    const steps = Math.max(1, Math.ceil(len / CELL));
    const seen = new Set();
    for (let k = 0; k <= steps; k++) {
      const x = A[0] + ((B[0] - A[0]) * k) / steps;
      const y = A[1] + ((B[1] - A[1]) * k) / steps;
      const c = key(x, y);
      if (seen.has(c)) continue;
      seen.add(c);
      if (!grid.has(c)) grid.set(c, []);
      grid.get(c).push(item);
    }
  });
  const n = r.pts.length - 1;
  const lv = new Uint8Array(Math.max(0, n));
  if (grid.size) {
    for (let i = 0; i < n; i++) {
      if (r.cum[i + 1] < am.along - 30) continue;
      if (r.cum[i] > am.along + AM_LIVE_AHEAD_M) break;
      const P = amLocalXY(r.pts[i][1], r.pts[i][0], lat0);
      const Q = amLocalXY(r.pts[i + 1][1], r.pts[i + 1][0], lat0);
      const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
      if (len < 0.5) continue;
      const head = (Math.atan2(Q[0] - P[0], Q[1] - P[1]) * 180) / Math.PI;
      // amostra o pedaço da rota a cada ~15 m; pinta se a maioria das amostras casar
      const k = Math.max(1, Math.round(len / 15));
      let hits = 0;
      let best = 0;
      for (let s = 0; s <= k; s++) {
        const X = [P[0] + ((Q[0] - P[0]) * s) / k, P[1] + ((Q[1] - P[1]) * s) / k];
        const cx = Math.floor(X[0] / CELL);
        const cy = Math.floor(X[1] / CELL);
        let got = 0;
        for (let gx = cx - 1; gx <= cx + 1 && !got; gx++) {
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            const list = grid.get(`${gx}|${gy}`);
            if (!list) continue;
            for (const it of list) {
              if (amHeadDiff(it.head, head) > AM_LIVE_HEAD_DEG) continue;
              if (amSegDist(X, it.A, it.B) > AM_LIVE_NEAR_M) continue;
              got = Math.max(got, it.lvl);
            }
          }
        }
        if (got) {
          hits++;
          best = Math.max(best, got);
        }
      }
      if (hits * 2 >= k + 1) lv[i] = best;
    }
  }
  // vira trechos [a, b, nível]; trecho curtinho (< 40 m) é ruído e fica azul
  const live = [];
  let i = 0;
  while (i < n) {
    if (!lv[i]) {
      i++;
      continue;
    }
    const a = i;
    let top = 0;
    while (i < n && lv[i]) top = Math.max(top, lv[i++]);
    if (r.cum[i] - r.cum[a] >= AM_LIVE_MIN_RUN_M) live.push({ a, b: i, lvl: top });
  }
  const sig = live.map((j) => `${j.a}-${j.b}-${j.lvl}`).join(",");
  if (sig === r.liveSig) return;
  r.live = live;
  r.liveSig = sig;
  amPaintRouteTraffic(r);
}

function amPaintRouteTraffic(r) {
  const map = am.map;
  if (!map || !am.styleOk) return;
  try {
    map.setPaintProperty("am-route-line", "line-gradient", amRouteGradient(r));
  } catch (err) {
    console.warn("Cor do trânsito na rota não entrou:", err?.message || err);
  }
}

function amPrepRoute(r) {
  if (!r || !Array.isArray(r.pts) || r.pts.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + amDist(r.pts[i - 1], r.pts[i]));
  const len = cum[cum.length - 1] || 1;
  const jams = (Array.isArray(r.jams) ? r.jams : []).map((j) => {
    const a = Math.max(0, Math.min(r.pts.length - 1, j[0] | 0));
    const b = Math.max(a, Math.min(r.pts.length - 1, j[1] | 0));
    return { a, b, lvl: j[2] | 0, endM: cum[b] };
  }).filter((j) => j.b > j.a);
  return { id: r.id, pts: r.pts, cum, len, jams, dest: Array.isArray(r.dest) ? r.dest : null };
}

// Rota já rodada some (trim); o trânsito vai junto porque é a cor da própria linha (v2.06)
function amUpdateTrim() {
  const map = am.map;
  if (!map || !am.styleOk) return;
  const r = am.overview ? null : am.route;
  const frac = r ? Math.max(0, Math.min(0.999, am.along / r.len)) : 0;
  map.setPaintProperty("am-route-line", "line-trim-offset", [0, frac]);
  map.setPaintProperty("am-route-casing", "line-trim-offset", [0, frac]);
  // v2.06: o trânsito agora é a cor da própria linha (amRouteGradient): o trim já esconde o que passou
}

/* ---------- câmera e carro (a cada quadro) ---------- */
function amCarNow(now) {
  const c = am.car;
  if (!c) return null;
  const t = c.dur > 0 ? Math.min(1, (now - c.t0) / c.dur) : 1;
  return {
    lat: c.from.lat + (c.to.lat - c.from.lat) * t,
    lon: c.from.lon + (c.to.lon - c.from.lon) * t,
    head: (((c.from.head + amAngleDiff(c.from.head, c.to.head) * t) % 360) + 360) % 360,
  };
}

function amCamPad(mode3d) {
  const p = am.cfg.pad;
  const h = window.innerHeight || 480;
  // v2.02: o painel de baixo (rua/chegada) não cobre a seta: ela fica logo acima dele
  const floor = Math.min(am.floor || 0, Math.max(0, (h - p.t - p.b) * 0.4));
  const free = Math.max(80, h - p.t - p.b - floor);
  // carro no terço de baixo da área livre (mais longe pra frente no 3D)
  const lower = mode3d ? 0.5 : 0.36;
  return { top: p.t + free * lower, bottom: p.b + floor, left: p.l, right: p.r };
}

// v2.20: o laço só roda solto (requestAnimationFrame) enquanto tem coisa mexendo
const amLoop = { raf: 0, idle: 0 };

function amSchedule(idle) {
  if (amLoop.raf || amLoop.idle) return;
  if (idle) {
    amLoop.idle = setTimeout(() => {
      amLoop.idle = 0;
      amSchedule(false);
    }, AM_IDLE_MS);
  } else {
    amLoop.raf = requestAnimationFrame(amFrame);
  }
}

// GPS novo, 🎯 centralizar, painel mudou: acorda o laço na hora
function amWake() {
  if (amLoop.idle) {
    clearTimeout(amLoop.idle);
    amLoop.idle = 0;
  }
  amSchedule(false);
}

function amFrame(now) {
  amLoop.raf = 0;
  if (!am.styleOk || am.overview) return amSchedule(true);
  if (now - am.lastFrame < AM_FRAME_MS) return amSchedule(false);
  am.lastFrame = now;
  const p = amCarNow(now);
  if (!p) return amSchedule(true);
  const sliding = am.car.dur > 0 && now - am.car.t0 < am.car.dur; // seta deslizando até o GPS novo
  const key = `${p.lat.toFixed(7)},${p.lon.toFixed(7)},${p.head.toFixed(1)}`;
  if (key !== am.lastPuck) {
    am.lastPuck = key;
    am.map.getSource("am-car").setData({ type: "Feature", properties: { head: p.head }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } });
  }
  if (am.free) return amSchedule(!sliding); // v1.80: arrastou o mapa: a seta anda, a câmera fica
  const kmh = (am.car.speed || 0) * 3.6;
  const mode3d = Boolean(am.cfg.mode3d);
  // zoom abre um tico em velocidade de avenida/estrada
  const want = (mode3d ? 17.3 : 16.6) - Math.max(0, Math.min(1, (kmh - 40) / 60)) * 1.4 - (am.route ? 0 : 0.5);
  am.zoom += (want - am.zoom) * 0.05;
  if (Math.abs(want - am.zoom) < 0.004) am.zoom = want; // assentou: para de mexer
  const padding = amCamPad(mode3d);
  // v2.20: câmera igual à do último quadro = não chama o jumpTo (cada um redesenha o 3D inteiro)
  const cam = `${key}|${am.zoom.toFixed(3)}|${mode3d ? 1 : 0}|${Math.round(padding.top)},${Math.round(padding.bottom)},${Math.round(padding.left)},${Math.round(padding.right)}`;
  if (cam !== am.lastCam) {
    am.lastCam = cam;
    am.map.jumpTo({
      center: [p.lon, p.lat],
      bearing: p.head,
      pitch: mode3d ? AM_PITCH_3D : 0,
      zoom: am.zoom,
      padding,
    });
  }
  amSchedule(!sliding && am.zoom === want);
}

function amSetAlts(alts) {
  if (!am.map || !am.styleOk) return;
  const src = am.map.getSource("am-alts");
  if (!src) return;
  src.setData(alts && alts.length
    ? { type: "FeatureCollection", features: alts.map((a) => amLine(a)) }
    : amEmpty());
}

/* ---------- v2.19: 🚦 trânsito da cidade SÓ em volta das rotas ----------
 * Rafa: "na tela de escolher a rota a cidade toda tá pintada com o trânsito… o celular fica quente".
 * Na prévia o mapa abre a cidade inteira e o Mapbox desenhava TODA rua parada dela. Agora as
 * listrinhas do am-traffic só aparecem num corredor em volta dos caminhos: na prévia = rota
 * escolhida + os cinzas; navegando = só a rota ativa. Sem rota (andando livre) segue como era.
 * Corredor = quadradinhos de ~400 m que a rota toca + os vizinhos (≈ 400–800 m pra cada lado),
 * juntados num polígono só (filtro "within" do Mapbox; o contorno é por par/ímpar, então
 * buraco e pedaço solto funcionam). Só recalcula quando o caminho muda.
 * O casamento ao vivo na rota (amMatchLiveTraffic) não muda: ele lê a fonte, não a camada. */
const AM_CORRIDOR_CELL_M = 400;
const AM_CORRIDOR_MAX_CELLS = 6000;

function amCorridorRings(lines, cellM) {
  const lat0 = lines[0][0][0];
  const dLat = cellM / 111320;
  const dLng = cellM / (111320 * Math.max(0.2, Math.cos((lat0 * Math.PI) / 180)));
  const touched = new Set();
  const mark = (lat, lng) => touched.add(`${Math.floor(lng / dLng)}|${Math.floor(lat / dLat)}`);
  lines.forEach((pts) => {
    for (let i = 0; i < pts.length; i++) {
      mark(pts[i][0], pts[i][1]);
      if (!i) continue;
      const d = amDist(pts[i - 1], pts[i]);
      const k = Math.ceil(d / (cellM / 2));
      for (let s = 1; s < k; s++) {
        mark(pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * s) / k, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * s) / k);
      }
    }
  });
  const cells = new Set();
  touched.forEach((c) => {
    const [x, y] = c.split("|").map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) cells.add(`${x + dx}|${y + dy}`);
  });
  if (cells.size > AM_CORRIDOR_MAX_CELLS) return null;
  // bordas dos quadradinhos que não têm vizinho do lado, sempre no mesmo giro
  const edges = new Map();
  const addEdge = (ax, ay, bx, by) => {
    const k = `${ax}|${ay}`;
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push([bx, by]);
  };
  cells.forEach((c) => {
    const [x, y] = c.split("|").map(Number);
    if (!cells.has(`${x}|${y - 1}`)) addEdge(x, y, x + 1, y);
    if (!cells.has(`${x + 1}|${y}`)) addEdge(x + 1, y, x + 1, y + 1);
    if (!cells.has(`${x}|${y + 1}`)) addEdge(x + 1, y + 1, x, y + 1);
    if (!cells.has(`${x - 1}|${y}`)) addEdge(x, y + 1, x, y);
  });
  const rings = [];
  edges.forEach((list, k0) => {
    while (list.length) {
      const [sx, sy] = k0.split("|").map(Number);
      const ring = [[sx, sy]];
      let cur = list.pop();
      let guard = 0;
      while (guard++ < 100000) {
        ring.push(cur);
        if (cur[0] === sx && cur[1] === sy) break;
        const next = edges.get(`${cur[0]}|${cur[1]}`);
        if (!next || !next.length) break;
        cur = next.pop();
      }
      if (ring.length < 4) continue;
      // tira os pontos do meio de lado reto (polígono menor = filtro mais leve)
      const slim = [ring[0]];
      for (let i = 1; i < ring.length - 1; i++) {
        const a = slim[slim.length - 1];
        const b = ring[i];
        const c = ring[i + 1];
        if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) slim.push(b);
      }
      slim.push(ring[ring.length - 1]);
      rings.push(slim.map(([x, y]) => [x * dLng, y * dLat]));
    }
  });
  return rings.length ? rings : null;
}

function amTrafficLines() {
  if (am.overview) {
    const o = am.overview;
    const alts = Array.isArray(o.alts) ? o.alts.filter((a) => Array.isArray(a) && a.length > 1) : [];
    return [o.route.pts, ...alts];
  }
  return am.route ? [am.route.pts] : [];
}

function amUpdateTrafficArea() {
  const map = am.map;
  if (!map || !am.styleOk || !map.getLayer("am-traffic")) return;
  const lines = amTrafficLines();
  const sig = lines.map((l) => `${l.length}:${l[0]}:${l[l.length - 1]}`).join("/");
  if (sig === am.trafficSig) return;
  am.trafficSig = sig;
  let filter = AM_TRAFFIC_BASE_FILTER;
  if (lines.length) {
    let rings = null;
    for (let cell = AM_CORRIDOR_CELL_M; !rings && cell <= AM_CORRIDOR_CELL_M * 8; cell *= 2) rings = amCorridorRings(lines, cell);
    if (rings) filter = ["all", AM_TRAFFIC_BASE_FILTER, ["within", { type: "Polygon", coordinates: rings }]];
  }
  try {
    map.setFilter("am-traffic", filter);
  } catch (err) {
    console.warn("Corredor do trânsito não entrou:", err?.message || err);
    try {
      map.setFilter("am-traffic", AM_TRAFFIC_BASE_FILTER);
    } catch (e) {
      /* fica o que tinha */
    }
  }
}

function amShowOverview() {
  const o = am.overview;
  if (!o || !am.styleOk) return;
  const r = o.route;
  amSetRouteData(r);
  const alts = Array.isArray(o.alts) ? o.alts.filter((a) => Array.isArray(a) && a.length > 1) : [];
  amSetAlts(alts);
  amUpdateTrafficArea(); // v2.19: corredor = rota + caminhos cinzas
  const pts = r.pts.slice();
  alts.forEach((a) => a.forEach((pt) => pts.push(pt)));
  if (Array.isArray(o.origin)) pts.push(o.origin);
  let s = 90;
  let w = 180;
  let n = -90;
  let e = -180;
  pts.forEach((pt) => {
    s = Math.min(s, pt[0]);
    n = Math.max(n, pt[0]);
    w = Math.min(w, pt[1]);
    e = Math.max(e, pt[1]);
  });
  const p = am.cfg.pad;
  try {
    am.map.fitBounds([[w, s], [e, n]], {
      padding: { top: p.t + 40, bottom: p.b + 40, left: p.l + 40, right: p.r + 40 },
      bearing: 0,
      pitch: 0,
      duration: 0,
      maxZoom: 16,
    });
  } catch (err) {
    /* área livre pequena demais pro enquadramento: fica onde está */
  }
}


/* ---------- 📸 radares (v1.80): OpenStreetMap pelo Overpass (v2.13: + Pardal + ✏ do Rafa) ----------
 * Caixas de ~4 km em volta do carro. Falhou = segue sem radar.
 * v2.03 (pedidos do Rafa):
 * - VOZ UMA VEZ SÓ por radar, número redondo e por extenso ("Radar a trezentos metros"),
 *   na distância pela velocidade: até 60 km/h a 200 m, 60–120 km/h a 400 m, mais de 120 a 500 m.
 *   Depois disso só a plaquinha 📸 na tela (aparece a até 500 m).
 * - RADAR DA PONTE: além de estar a até 18 m da rota, o radar tem que estar na MESMA via e no
 *   MESMO sentido. O Overpass agora traz junto as ruas do radar (a via em que ele tá ou, se ele
 *   tá do lado da pista, a via mais perto a até 15 m) e o "direction" dele; rua que cruza a rota (ponte/viaduto por cima ou
 *   túnel por baixo) fica com rumo virado e não avisa. Radar sem rua conhecida = regra antiga.
 *   Cache novo (toba_auto_radar_cache), porque o do Toba Drive do celular não tem as ruas.
 */
const AM_RADAR_TILE = 0.04;
const AM_RADAR_WARN_M = 500; // plaquinha na tela a partir daqui
const AM_RADAR_CACHE_KEY = "toba_auto_radar_cache"; // v2.03: só do carro (linhas com rumo das ruas)
const AM_RADAR_CACHE_DAYS = 7;
const AM_RADAR_ROAD_TOL = 35; // rumo da rota x rumo da rua do radar (graus, mão ou contramão)
const AM_RADAR_DIR_TOL = 50; // rumo da rota x "direction" do radar (graus)
const AM_RADAR_WAY_SKIP = /^(footway|cycleway|path|steps|pedestrian|track|bridleway|corridor|platform|proposed|construction|elevator|via_ferrata)$/;
const AM_OVERPASS = [
  "https://overpass-api.de/api/interpreter?data=",
  "https://overpass.private.coffee/api/interpreter?data=",
  "https://overpass.kumi.systems/api/interpreter?data=",
];
const amRadar = { tiles: new Set(), list: new Map(), warned: new Set(), busy: false, near: null, fixSig: null, fixAt: 0 };
const AM_RADAR_FIX_CHECK_MS = 20000; // v2.45: de quanto em quanto confere se o celular mexeu nos 📸/🚫

// v2.45: "assinatura" das ✏ marcações de radar do celular (TOBA_DRIVE_DB.radarFixes)
function amRadarFixSig() {
  if (typeof tobaRadarFixes !== "function") return "";
  return tobaRadarFixes().map((f) => `${f.id}:${f.kind}:${f.at || 0}`).join("|");
}

// v2.45: o Rafa mexeu num 📸/🚫 com o Auto aberto: a caixa de radares já carregada ficava com
// a lista velha até fechar o Auto (radar tirado continuava no mapa, o novo não aparecia).
// Agora a caixa é refeita (Overpass e Pardal vêm do cache: não gasta internet).
function amRadarFixesCheck(force) {
  const now = Date.now();
  if (!force && now - amRadar.fixAt < AM_RADAR_FIX_CHECK_MS) return;
  amRadar.fixAt = now;
  const sig = amRadarFixSig();
  if (amRadar.fixSig === null) {
    amRadar.fixSig = sig;
    return;
  }
  if (sig === amRadar.fixSig) return;
  amRadar.fixSig = sig;
  amRadar.tiles.clear(); // a próxima volta do amRadarCheck recarrega a caixa do carro
}

// v2.03: distância da voz pela velocidade (m/s)
function amRadarSayAt(speed) {
  const kmh = (speed || 0) * 3.6;
  return kmh > 120 ? 500 : kmh >= 60 ? 400 : 200;
}

// v2.03: "trezentos metros" (de 100 em 100, por extenso: o TTS não inventa "trezentos e cinquenta")
const AM_HUNDREDS = ["", "cem", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
function amSpokenRound(m) {
  const h = Math.max(1, Math.min(9, Math.round(m / 100)));
  return `${AM_HUNDREDS[h]} metros`;
}

function amBearing(a, b) {
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function amAngle(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function amRadarLimit(v) {
  const n = parseInt(String(v || ""), 10);
  return Number.isFinite(n) && n >= 10 && n <= 150 ? n : 0;
}

// "direction" do OSM: 90 / "90;270" / "NE" / "forward" / "backward" (forward = sentido da via)
const AM_CARDINAL = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
function amRadarDirs(tag, wayHead) {
  if (!tag) return [];
  const out = [];
  String(tag).split(";").forEach((raw) => {
    const v = raw.trim().toUpperCase();
    if (!v) return;
    if (v === "FORWARD" && Number.isFinite(wayHead)) out.push(wayHead);
    else if (v === "BACKWARD" && Number.isFinite(wayHead)) out.push((wayHead + 180) % 360);
    else if (v in AM_CARDINAL) out.push(AM_CARDINAL[v]);
    else {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0 && n <= 360) out.push(n % 360);
    }
  });
  return out;
}

function amRadarCache() {
  try {
    return JSON.parse(localStorage.getItem(AM_RADAR_CACHE_KEY) || "{}") || {};
  } catch (err) {
    return {};
  }
}

// rumo da via no ponto mais perto do radar (e a distância até ela)
function amWayNear(way, lat, lon) {
  const g = way.geometry || [];
  const k = Math.cos((lat * Math.PI) / 180) * 111320;
  let best = null;
  for (let i = 0; i < g.length - 1; i++) {
    const a = [(g[i].lon - lon) * k, (g[i].lat - lat) * 110540];
    const b = [(g[i + 1].lon - lon) * k, (g[i + 1].lat - lat) * 110540];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, (-a[0] * dx - a[1] * dy) / len2));
    const off = Math.hypot(a[0] + t * dx, a[1] + t * dy);
    if (!best || off < best.off) best = { off, head: amBearing([g[i].lat, g[i].lon], [g[i + 1].lat, g[i + 1].lon]) };
  }
  return best;
}

// linha do cache: [lat, lng, limite, [rumos das vias], [sentidos do radar]]
async function amRadarBox(s, w, n, e) {
  const key = [s, w, n, e].map((v) => v.toFixed(2)).join(",");
  const hit = amRadarCache()[key];
  if (hit && Date.now() - hit.t < AM_RADAR_CACHE_DAYS * 86400000 && Array.isArray(hit.r)) return hit.r;
  const b = `(${s},${w},${n},${e})`;
  const q = encodeURIComponent(`[out:json][timeout:25];(node[highway=speed_camera]${b};node[enforcement=maxspeed]${b};)->.a;relation[enforcement=maxspeed]${b}->.r;node(r.r:"device")->.d;(.a;.d;)->.c;.c out body 500;.r out body;(way(bn.c)[highway];way(around.c:15)[highway];)->.w;.w out geom 1500;`);
  let json = null;
  for (const base of AM_OVERPASS) {
    try {
      const res = await fetch(base + q);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      json = await res.json();
      break;
    } catch (err) {
      /* próximo espelho */
    }
  }
  if (!json) throw new Error("Overpass fora");
  const relLimit = new Map();
  const relDir = new Map();
  const nodes = [];
  const ways = [];
  (json.elements || []).forEach((el) => {
    if (el.type === "relation") {
      const lim = amRadarLimit(el.tags?.maxspeed);
      (el.members || []).forEach((m) => {
        if (m.type !== "node" || m.role !== "device") return;
        if (lim) relLimit.set(m.ref, lim);
        if (el.tags?.direction) relDir.set(m.ref, el.tags.direction);
      });
    } else if (el.type === "node") nodes.push(el);
    else if (el.type === "way" && Array.isArray(el.geometry) && el.geometry.length > 1 && !AM_RADAR_WAY_SKIP.test(el.tags?.highway || "")) ways.push(el);
  });
  const seen = new Set();
  const rows = [];
  nodes.forEach((el) => {
    const lat = Number(el.lat);
    const lng = Number(el.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || seen.has(el.id)) return;
    seen.add(el.id);
    // a via em que o radar tá (nó dela); se ele tá do lado da pista, as vias a até 15 m
    const own = ways.filter((wy) => Array.isArray(wy.nodes) && wy.nodes.includes(el.id));
    const pool = own.length ? own : ways;
    let ownHead = NaN;
    const near = pool.map((wy) => amWayNear(wy, lat, lng)).filter((x) => x && (own.length || x.off <= 15));
    if (own.length && near.length) ownHead = near[0].head;
    // do lado da pista: vale a via mais perto (e as que estão quase tão perto, até +4 m)
    const closest = near.reduce((m, x) => Math.min(m, x.off), Infinity);
    const heads = near.filter((x) => own.length || x.off <= closest + 4).map((x) => Math.round(x.head));
    const dirs = amRadarDirs(el.tags?.direction || el.tags?.["camera:direction"] || relDir.get(el.id), ownHead).map(Math.round);
    rows.push([Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6, amRadarLimit(el.tags?.maxspeed) || relLimit.get(el.id) || 0, heads, dirs]);
  });
  try {
    const all = amRadarCache();
    all[key] = { t: Date.now(), r: rows };
    Object.keys(all).sort((a, b2) => all[b2].t - all[a].t).slice(15).forEach((k) => delete all[k]);
    localStorage.setItem(AM_RADAR_CACHE_KEY, JSON.stringify(all));
  } catch (err) {
    /* sem storage: só não guarda */
  }
  return rows;
}

// v2.13: Overpass (com as ruas) + Pardal (CET/DER/Inmetro, drive-radar.js) + ✏ marcações do
// Rafa (📸/🚫 do celular, TOBA_DRIVE_DB.radarFixes: mesma origem, mesmo banco). Um dos dois
// (Overpass ou Pardal) basta; os dois fora = tenta essa caixa de novo em 5 min.
function amRadarLoad(lat, lon) {
  const ty = Math.floor(lat / AM_RADAR_TILE);
  const tx = Math.floor(lon / AM_RADAR_TILE);
  const key = `${ty},${tx}`;
  if (amRadar.busy || amRadar.tiles.has(key)) return;
  amRadar.busy = true;
  const r2 = (v) => Math.round(v * 100) / 100;
  const s = r2(ty * AM_RADAR_TILE - 0.02);
  const w = r2(tx * AM_RADAR_TILE - 0.02);
  const n = r2(s + AM_RADAR_TILE + 0.04);
  const e = r2(w + AM_RADAR_TILE + 0.04);
  const hasDb = typeof tobaRadarMerge === "function";
  const pardalP = hasDb && tobaRadarInSp(s, w, n, e) ? tobaRadarPardal().catch(() => null) : Promise.resolve(null);
  Promise.all([amRadarBox(s, w, n, e).catch(() => null), pardalP])
    .then(([rows, pardal]) => {
      if (!rows && !pardal) throw new Error("sem radar");
      amRadar.tiles.add(key);
      if (amRadar.fixSig === null) amRadar.fixSig = amRadarFixSig();
      const base = (rows || []).map(([la, lo, lim, heads, dirs]) => ({
        lat: la,
        lng: lo,
        lim: lim || 0,
        heads: Array.isArray(heads) ? heads : [],
        dirs: Array.isArray(dirs) ? dirs : [],
      }));
      const all = hasDb ? tobaRadarMerge(base, [s, w, n, e], pardal, tobaRadarFixes()) : base;
      // a caixa inteira vem de novo: o que tava nela e não veio (desligado, 🚫) sai
      amRadar.list.forEach((r, id) => {
        if (r.lat >= s && r.lat <= n && r.lon >= w && r.lon <= e) amRadar.list.delete(id);
      });
      all.forEach((r) => {
        const id = `${r.lat},${r.lng}`;
        amRadar.list.set(id, { lat: r.lat, lon: r.lng, lim: r.lim || 0, heads: r.heads || [], dirs: r.dirs || [] });
      });
      if (amRadar.list.size > 600) {
        // guarda só os mais perto
        const keep = [...amRadar.list.entries()].sort((a, b) => amDist([lat, lon], [a[1].lat, a[1].lon]) - amDist([lat, lon], [b[1].lat, b[1].lon])).slice(0, 400);
        amRadar.list = new Map(keep);
      }
      amRadarDraw();
    })
    .catch(() => {
      amRadar.tiles.add(key); // não insiste nessa caixa agora
      setTimeout(() => amRadar.tiles.delete(key), 300000);
    })
    .finally(() => {
      amRadar.busy = false;
    });
}

function amRadarDraw() {
  const src = am.map && am.styleOk && am.map.getSource("am-radars");
  if (!src) return;
  src.setData({
    type: "FeatureCollection",
    features: [...amRadar.list.values()].map((r) => ({ type: "Feature", properties: { lim: r.lim }, geometry: { type: "Point", coordinates: [r.lon, r.lat] } })),
  });
}

// v2.03: o radar vale pra quem anda nesse rumo? (mesma via e mesmo sentido)
function amRadarFits(r, head) {
  if (!Number.isFinite(head)) return true;
  if (r.dirs && r.dirs.length) return r.dirs.some((d) => amAngle(d, head) <= AM_RADAR_DIR_TOL);
  if (r.heads && r.heads.length) return r.heads.some((h) => amAngle(h, head) <= AM_RADAR_ROAD_TOL || amAngle(h, head) >= 180 - AM_RADAR_ROAD_TOL);
  return true; // radar sem rua conhecida: regra antiga (só a distância)
}

// v1.82: radar está NA ROTA, na frente? (até 18 m da linha; pista do outro sentido fica fora)
// v2.03: e na mesma via/sentido da rota naquele trecho (ponte por cima não conta)
const AM_RADAR_ROUTE_M = 18;
const AM_RADAR_SIDE_M = 12; // sem rota: até 12 m pro lado da linha reta do rumo

function amRadarOnRoute(r, lat, lon) {
  const rt = am.route;
  if (!rt || rt.pts.length < 2) return null;
  const k = Math.cos((lat * Math.PI) / 180) * 111320;
  const toXY = (pt) => [(pt[1] - lon) * k, (pt[0] - lat) * 110540];
  const p = toXY([r.lat, r.lon]);
  let best = null;
  for (let i = 0; i < rt.pts.length - 1; i++) {
    if (rt.cum[i + 1] < am.along - 30) continue;
    if (rt.cum[i] > am.along + AM_RADAR_WARN_M + 50) break;
    const a = toXY(rt.pts[i]);
    const b = toXY(rt.pts[i + 1]);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    const off = Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    if (off > AM_RADAR_ROUTE_M || (best && off >= best.off) || len2 < 1) continue;
    if (!amRadarFits(r, amBearing(rt.pts[i], rt.pts[i + 1]))) continue;
    best = { off, along: rt.cum[i] + t * Math.sqrt(len2) };
  }
  return best;
}

// radar na frente do carro: plaquinha (até 500 m) + voz UMA vez (distância pela velocidade)
function amRadarCheck(lat, lon, head, speed) {
  amRadarFixesCheck(false);
  amRadarLoad(lat, lon);
  let best = null;
  const routed = Boolean(am.route) && !am.overview;
  amRadar.list.forEach((r, id) => {
    const d = amDist([lat, lon], [r.lat, r.lon]);
    if (d > AM_RADAR_WARN_M + 60) return;
    let ahead;
    if (routed) {
      // com rota: só radar em cima da rota, na frente e na mesma via/sentido
      const on = amRadarOnRoute(r, lat, lon);
      if (!on) return;
      ahead = on.along - am.along;
      if (ahead < -5 || ahead > AM_RADAR_WARN_M) return;
    } else {
      // sem rota: na frente (até 30°), no máximo 12 m pro lado do rumo e na via/sentido do carro
      const diff = Math.abs(((amBearing([lat, lon], [r.lat, r.lon]) - head + 540) % 360) - 180);
      const side = d * Math.sin((Math.min(diff, 90) * Math.PI) / 180);
      if ((diff > 30 || side > AM_RADAR_SIDE_M) && d > 25) return;
      if (d > AM_RADAR_WARN_M) return;
      if (!amRadarFits(r, head)) return;
      ahead = d;
    }
    if (!best || ahead < best.d) best = { id, d: Math.max(0, ahead), lim: r.lim };
  });
  const moving = (speed || 0) > 3;
  amRadar.near = best && moving ? best : null;
  if (best && moving && !amRadar.warned.has(best.id) && best.d <= amRadarSayAt(speed) + 20) {
    amRadar.warned.add(best.id);
    const n = amNative();
    // v2.05: no ⚠️ Só alertas a fala é curtinha, sem o limite ("Radar em trezentos metros").
    // No 🔊 Tudo continua com o limite. audioMode() só existe no APK 3.0+.
    let mode = 0;
    try {
      mode = n && typeof n.audioMode === "function" ? Number(n.audioMode()) || 0 : 0;
    } catch (err) {
      mode = 0;
    }
    const line = mode === 1
      ? `Radar em ${amSpokenRound(best.d)}.`
      : `Radar a ${amSpokenRound(best.d)}.${best.lim ? ` Limite ${best.lim}.` : ""}`;
    if (n && typeof n.say === "function") n.say(line);
  }
  amRenderRadar();
}

function amRenderRadar() {
  const el = document.getElementById("amRadar");
  if (!el) return;
  const r = am.overview ? null : amRadar.near;
  el.hidden = !r;
  if (!r) return;
  const m = r.d < 1000 ? `${Math.max(10, Math.round(r.d / 10) * 10)} m` : `${(r.d / 1000).toFixed(1).replace(".", ",")} km`;
  el.innerHTML = `<span class="am-radar-ic">📸</span>${r.lim ? `<b>${r.lim}</b>` : "<b>Radar</b>"}<span>${m}</span>`;
}


/* ---------- 🤡 Cloba no carro (v1.81): piadinha nos marcos da viagem ----------
 * Uma vez por viagem cada marco. Aparece numa pílula e fala (respeita o 🔇 do carro).
 * Nunca fala em cima de manobra: espera a próxima ficar a mais de 400 m.
 * {min}, {km}, {limit} trocados na hora.
 * v2.09: marcos de tempo escalonados (amTimePlan) + m120/m60/m30 + mais piadas.
 */
const AM_JOKES = {
  start: [
    "Partiu! Cinto no peito e fé no Cloba.",
    "{min} minutos de viagem. Playlist no talo e bora!",
    "Bora que bora, piloto. O copiloto aqui nem tem carta, mas tem opinião.",
    "Motor ligado. Já foi no banheiro? Depois não adianta chorar.",
    "Rota traçada. Se der ruim, a culpa é do GPS. Se der bom, nunca foi sorte.",
    "Partiu! Hoje o copiloto tá de bom humor, aproveita.",
    "Bora, piloto. Missão do dia: chegar inteiro e sem multa. XP garantido.",
    "Saindo! Se esqueceu alguma coisa, finge que foi de propósito.",
    "Viagem iniciada. Loot no final: chegar em casa e tirar o tênis.",
    "Partiu! Hoje a missão é simples: chegar. O resto é DLC.",
    "Cinto, café e coragem. Bora, piloto!",
    "{min} minutos de rota. Dá tempo de três músicas boas e uma ruim que você não pula.",
    "Viagem começando. O Cloba já tá de olho na estrada. Num olho só, o outro tá no pagode.",
  ],
  half: [
    "Metade do caminho! Daqui pra frente é ladeira abaixo. Modo de dizer, não solta o freio.",
    "Cinquenta por cento concluído. Barra de loading do Toba tá orgulhosa.",
    "Metade já foi. A outra metade tá te esperando com um café.",
    "Meio caminho andado. Literalmente. O Cloba não perde uma.",
    "Metade! Se fosse dungeon do Diablo, agora vinha o chefão.",
    "Cinquenta por cento. Já pode ir esquentando a água da V60.",
    "Metade do caminho. Os gatos já tão te esperando na porta. Ou dormindo, mais provável.",
    "Chegou na metade. Checkpoint salvo, pode morrer tranquilo. Brincadeira, não morre não.",
    "Metade! Se essa viagem fosse café, agora era a hora de mexer a V60.",
    "Meio caminho! Barra de vida cheia, poção sobrando. Segue o baile.",
    "Metade do caminho e nenhuma multa. Tô ficando emocionado.",
    "Cinquenta por cento. Igual bateria de celular: daqui pra frente vai rapidinho.",
  ],
  ten: [
    "Faltam 10 minutos. Segura o xixi que tá chegando!",
    "Dez minutinhos. Já pode ir pensando onde vai estacionar.",
    "10 minutos pra chegar. Se tá com fome, segura que é logo ali.",
    "Faltam dez. Hora de ensaiar a cara de quem não se atrasou.",
    "Dez minutos. Tempo exato de uma música e meia de pagode.",
    "Faltam 10. Se tiver atrasado, já começa a inventar a desculpa.",
    "Dez minutinhos. Barra de XP da viagem quase cheia.",
    "Dez minutos! Se tiver alguém esperando, essa é a hora de mandar o famoso já tô chegando. No sinal vermelho, hein.",
    "Faltam dez. A barrinha de loading tá quase no fim, só não trava agora.",
    "Dez minutinhos. Dá tempo de mais um refrão bem cantado.",
  ],
  five: [
    "Cinco minutos! Avisa o povo que tá chegando. Por áudio não, tá dirigindo!",
    "Faltam 5. Arruma o cabelo no retrovisor no próximo sinal vermelho.",
    "Cinco minutos. O xixi agradece a paciência.",
    "Cinco minutos! Reta final, não vacila agora.",
    "Faltam 5. Desliga o modo Velozes e Furiosos e liga o modo baliza.",
    "Cinco minutos. Já dá pra sentir o cheiro de casa. Ou do vizinho fritando alguma coisa.",
    "Cinco minutos! Começa a procurar a vaga com os olhos de águia.",
    "Faltam 5. Momento perfeito pra fingir que sabe fazer baliza de primeira.",
    "Cinco minutos. Já pode tirar a mão do volante. Mentira! Mentira! Segura aí.",
  ],
  last: [
    "Último quilômetro! Nunca foi sorte, Cloba.",
    "Tá logo ali. Olho na vaga, piloto!",
    "Chegando! Pode tirar o pé que o Cloba assume. Mentira, não assume.",
    "Último quilômetro. Se tiver vaga na porta, foi o Cloba que guardou.",
    "Tá chegando! Agora só falta a baliza, a parte que separa os homens dos meninos.",
    "Reta final! Missão quase cumprida, piloto.",
    "Último quilômetro! Os gatos já ouviram o barulho do motor.",
    "Logo ali! Prepara a cara de quem dirigiu que nem piloto de Fórmula 1.",
  ],
  jam: [
    "Trânsito parado na frente. Respira e coloca um pagodinho.",
    "Vai ter fila. Mais parado que fila de banco no quinto dia útil.",
    "Lentidão pesada. Dá tempo de pensar na vida. Ou não.",
    "Trânsito na frente. Isso aqui é mais lento que respawn de boss raro.",
    "Lentidão à vista. Bom momento pra cantar alto, ninguém tá ouvindo. Só eu.",
    "Vem fila aí. Paciência é atributo, e tu tá upando agora.",
    "Trânsito pesado. Mais travado que servidor em dia de lançamento.",
    "Trânsito na frente. Hora de fazer cara de paisagem pro motorista do lado.",
    "Fila à vista. Mais devagar que download de patch do Diablo em wifi de rodoviária.",
  ],
  speeding: [
    "Ô Max Tobasten, aqui é {limit}! Multa não dá XP.",
    "Calma, Velozes e Furiosos 47. O limite é {limit}.",
    "Pé no freio, piloto! {limit} aqui, não é Interlagos.",
    "Opa, aqui é {limit}! Radar não aceita desculpa, piloto.",
    "Devagar, Toretto! O limite é {limit} e o boleto da multa é real.",
    "Tá voando, hein! {limit} aqui. O Cloba quer chegar vivo.",
  ],
  m120: [
    "Faltam duas horas. Estrada longa, então combina comigo: água, pausa e nada de cochilo.",
    "Duas horas pro destino. Dá tempo de ouvir um álbum inteiro. Dois, se for de pagode.",
    "Faltam duas horinhas. O Cloba tá firme, e você? Se cansar, para num posto.",
  ],
  m60: [
    "Falta uma hora. Já passou do aquecimento, agora é jogo valendo.",
    "Uma hora pra chegar. Se der fome, o Cloba aprova parada pra pão de queijo.",
    "Uma horinha. Bom momento pra conferir a água e esticar as costas no banco.",
    "Falta uma hora. Estrada boa é estrada com paciência. E com playlist.",
  ],
  m30: [
    "Meia hora pra chegar! Episódio de série que você nem viu passar.",
    "Faltam 30 minutos. Daqui pra frente é só administrar a vitória.",
    "Meia hora. Já dá pra ir pensando no que vai comer quando chegar.",
    "Trinta minutinhos. O Cloba já tá ensaiando a comemoração.",
  ],
  long: [
    "Mais de uma hora de estrada. Se bater o sono, para num posto. O Cloba espera.",
    "Viagem longa, hein. Água do lado e pausa a cada duas horas, combinado?",
    "Estrada comprida! Se o olho pesar, para. Cochilo no volante não tem respawn.",
    "Viagem de mais de uma hora. Hidrata, piloto. O Cloba não sabe fazer massagem cardíaca.",
  ],
};
const amJoke = { id: null, done: new Set(), pending: null, shownAt: 0, lastSpeed: 0, timer: null, startMin: 0, plan: null, markAt: 0 };

/* v2.09 (ideia da Milena): avisos de tempo escalonados.
 * Antes: viagem de 22 min falava a metade (11 min) e logo depois "faltam 10".
 * Agora o plano sai da duração no começo da viagem (startMin):
 * - metade só em viagem de 12 min ou mais;
 * - marcos fixos de "falta X" (2 h, 1 h, 30, 10, 5 min): 10 e 5 só se a viagem for
 *   maior que eles + 4 min; 30 min, 1 h e 2 h só em viagem 1,5x maior que o marco;
 * - marco fixo perto demais da metade sai (folga = 1/5 da viagem, entre 4 e 20 min).
 * Ex.: 18–34 min = metade + 5; 35–60 min = metade + 10 + 5; 1h40 = metade + 30 + 10 + 5;
 *      3 h = 2 h + metade + 1 h + 30 + 10 + 5.
 * Na hora H: falou um marco, os outros que já estão a menos de 4 min dele são pulados
 * (trânsito faz os minutos pularem; nunca dois avisos colados).
 */
const AM_TIME_MARKS = [
  { kind: "m120", at: 120 },
  { kind: "m60", at: 60 },
  { kind: "m30", at: 30 },
  { kind: "ten", at: 10 },
  { kind: "five", at: 5 },
];
const AM_TIME_GAP_MIN = 4;

function amTimePlan(totalMin) {
  const total = Number(totalMin) || 0;
  const half = total >= 12 ? total / 2 : null;
  const gap = Math.min(20, Math.max(AM_TIME_GAP_MIN, total / 5));
  // marco de 30 min pra cima só em viagem 1,5x maior que ele (senão cola no começo)
  const fits = (m) => total >= (m.at > 10 ? m.at * 1.5 : m.at + AM_TIME_GAP_MIN);
  const left = AM_TIME_MARKS.filter((m) => fits(m) && (half === null || Math.abs(m.at - half) >= gap)).map((m) => m.kind);
  return { half: half !== null, left };
}

function amTimeMarks(frac, min, want) {
  const plan = amJoke.plan;
  if (!plan || amJoke.pending) return;
  const skipNear = (now) => {
    // pula os marcos que ficaram a menos de 4 min do que acabou de falar
    AM_TIME_MARKS.forEach((m) => {
      if (m.at > now - AM_TIME_GAP_MIN && m.at <= now + AM_TIME_GAP_MIN) amJoke.done.add(m.kind);
    });
  };
  if (plan.half && !amJoke.done.has("half") && frac >= 0.5 && frac < 0.7) {
    want("half");
    amJoke.markAt = Date.now();
    skipNear(min);
    return;
  }
  for (const m of AM_TIME_MARKS) {
    if (!plan.left.includes(m.kind) || amJoke.done.has(m.kind)) continue;
    // janela: chegou no marco e ainda não passou muito dele (5 min: até 2; 10: até 5...)
    const floor = m.at <= 5 ? 2 : m.at <= 10 ? 5 : m.at * 0.75;
    if (min <= m.at && min > floor) {
      want(m.kind, { min });
      amJoke.markAt = Date.now();
      skipNear(min);
      if (frac >= 0.4) amJoke.done.add("half"); // metade ficou colada: não fala mais
      return;
    }
    if (min <= floor) amJoke.done.add(m.kind); // passou do marco sem falar (ex.: manobra): esquece
  }
}

function amJokeLine(kind, vars) {
  const list = AM_JOKES[kind] || [];
  if (!list.length) return "";
  const line = list[Math.floor(Math.random() * list.length)];
  return line.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
}

// manobra perto? (h.dist = "170 m" / "1,2 km")
function amTurnNear(h) {
  const d = String(h.dist || "");
  const m = d.match(/^([0-9]+)\s*m$/);
  return Boolean(m) && Number(m[1]) < 400;
}

function amJokeCheck(h) {
  if (!h || !h.nav || am.overview || !am.route) return;
  // v2.05: piada segue a VIAGEM (troca de rota / recálculo pro mesmo destino não reinicia os marcos)
  if (amJoke.id !== am.route.id && !(am.tripDone > 0 && amJoke.id !== null)) {
    amJoke.id = am.route.id;
    amJoke.done = new Set();
    amJoke.pending = null;
    amJoke.startMin = Number(h.min) || 0;
    amJoke.plan = null;
    amJoke.markAt = 0;
  }
  const min = Number(h.min) || 0;
  amJoke.id = am.route.id;
  const total = (am.tripDone || 0) + am.route.len;
  const frac = total > 0 ? ((am.tripDone || 0) + am.along) / total : 0;
  const left = Math.max(0, am.route.len - am.along);
  const want = (kind, vars = {}) => {
    if (amJoke.done.has(kind) || amJoke.pending) return;
    amJoke.done.add(kind);
    amJoke.pending = amJokeLine(kind, { min, ...vars });
  };
  // um marco por vez, do mais urgente pro menos
  if (frac < 0.05 && amJoke.startMin >= 8) want("start");
  if (amJoke.startMin >= 60 && frac > 0.08) want("long");
  if (Number(h.traffic) === 3 && frac < 0.9) want("jam");
  // v2.09 (ideia da Milena): marcos de tempo planejados pela duração da viagem, sem aviso colado
  if (!amJoke.plan) amJoke.plan = amTimePlan(amJoke.startMin);
  amTimeMarks(frac, min, want);
  // v2.09: "último quilômetro" não cola no "faltam 5" (2 min de folga)
  if (left <= 1000 && left > 250 && am.route.len > 4000 && Date.now() - (amJoke.markAt || 0) > 120000) want("last");
  const kmh = Number(h.speed) || 0;
  const lim = Number(h.limit) || 0;
  if (lim > 0 && kmh > lim + 12 && !amJoke.pending && Date.now() - amJoke.lastSpeed > 300000) {
    amJoke.lastSpeed = Date.now();
    amJoke.done.delete("speeding");
    want("speeding", { limit: lim });
  }
  if (amJoke.pending && !amTurnNear(h) && !h.rerouting) {
    const text = amJoke.pending;
    amJoke.pending = null;
    amJokeShow(text);
  }
}

function amJokeShow(text) {
  const el = document.getElementById("amCloba");
  if (el) {
    el.textContent = `🤡 ${text}`;
    el.hidden = false;
    clearTimeout(amJoke.timer);
    amJoke.timer = setTimeout(() => {
      el.hidden = true;
    }, 7000);
  }
  const n = amNative();
  if (n && typeof n.say === "function") n.say(text);
}

/* ---------- API do Java (window.tobaAuto) ---------- */
window.tobaAuto = {
  config(c) {
    if (!c) return;
    const skinBefore = am.cfg.skin;
    am.cfg = { ...am.cfg, ...c, pad: { ...am.cfg.pad, ...(c.pad || {}) } };
    const p = am.cfg.pad;
    const root = document.documentElement.style;
    root.setProperty("--am-t", `${p.t}px`);
    root.setProperty("--am-r", `${p.r}px`);
    root.setProperty("--am-b", `${p.b}px`);
    root.setProperty("--am-l", `${p.l}px`);
    amPlaceRoad();
    if (skinBefore !== am.cfg.skin) amApplySkin();
    else amApplyLook();
    if (am.overview) amShowOverview();
  },
  car(c) {
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return;
    const now = performance.now();
    const to = { lat: c.lat, lon: c.lon, head: Number(c.head) || 0 };
    if (!am.car) {
      am.car = { from: to, to, t0: now, dur: 0, speed: c.speed || 0 };
      amNote("");
      amWake();
      return;
    }
    const cur = amCarNow(now) || to;
    // pulo grande (GPS voltou, simulação nova): não desliza pela cidade toda
    const jump = amDist([cur.lat, cur.lon], [to.lat, to.lon]) > 300;
    am.car = { from: jump ? to : cur, to, t0: now, dur: Math.max(250, Math.min(1500, now - (am.car.at || now - 1000))), speed: c.speed || 0, at: now };
    amWake(); // v2.20: GPS novo acorda o mapa
    amRadarCheck(to.lat, to.lon, to.head, c.speed || 0);
  },
  route(r) {
    amApplyCar(); // v2.22: trocou de carango no celular? pega na rota nova (barato: só compara o id)
    amApplySpeedo();
    const old = am.route;
    const nr = amPrepRoute(r);
    if (nr && old && nr.id === old.id) {
      // mesma rota mandada de novo: não mexe no que já rodou
    } else if (nr && old && amSameDest(old.dest, nr.dest)) {
      am.tripDone += am.along; // v2.05: trocou de rota / recalculou pro mesmo destino = mesma viagem
    } else {
      am.tripDone = 0;
    }
    am.route = nr;
    am.along = 0;
    // v2.07: rota nova já sai casando o trânsito ao vivo (sem esperar os 20 s)
    setTimeout(() => {
      try {
        amMatchLiveTraffic();
      } catch (err) {
        /* mapa carregando */
      }
    }, 1500);
    if (!am.overview) amSetRouteData(am.route);
  },
  progress(p) {
    am.along = p && Number.isFinite(p.along) ? p.along : 0;
    // v2.20: só apaga o pedaço rodado de 5 em 5 m (cada troca redesenha a linha inteira)
    if (!am.overview && (am.trimAt === undefined || Math.abs(am.along - am.trimAt) >= 5 || am.along < am.trimAt)) {
      am.trimAt = am.along;
      amUpdateTrim();
    }
    amRenderBar();
  },
  overview(o) {
    const r = o ? amPrepRoute(o.route) : null;
    am.overview = r ? { route: r, origin: o.origin, alts: o.alts } : null;
    if (am.overview) amShowOverview();
    else {
      amSetAlts(null);
      amSetRouteData(am.route);
      am.lastCam = ""; // v2.20: saiu da prévia = câmera volta pro carro na hora
      amWake();
    }
    amRenderHud();
  },
  // v1.80: arrastar / pinçar na tela do carro solta a câmera; 🎯 centralizar volta atrás do carro
  pan(dx, dy) {
    if (!am.map || !am.styleOk) return;
    am.free = true;
    am.map.panBy([Number(dx) || 0, Number(dy) || 0], { duration: 0 });
  },
  scale(dz, fx, fy) {
    if (!am.map || !am.styleOk) return;
    am.free = true;
    const z = Math.max(3, Math.min(20, am.map.getZoom() + (Number(dz) || 0)));
    am.map.zoomTo(z, { duration: 200, around: am.map.unproject([Number(fx) || 0, Number(fy) || 0]) });
  },
  recenter() {
    am.free = false;
    am.lastCam = ""; // v2.20: volta a câmera pro carro na hora
    amWake();
    if (am.overview) amShowOverview();
  },
  hud(h) {
    am.hud = h || null;
    amRenderHud();
  },
};

/* ---------- abrir o mapa ---------- */
(function amStart() {
  amApplySpeedo(); // v2.22
  amRenderHud();
  if (!window.mapboxgl) {
    amFail("não carregou o Mapbox (sem internet?)");
    return;
  }
  if (typeof TOBA_MAPBOX_TOKEN !== "string" || !TOBA_MAPBOX_TOKEN.startsWith("pk.")) {
    amFail("sem token do Mapbox");
    return;
  }
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) {
      amFail("sem WebGL na tela do carro");
      return;
    }
  } catch (err) {
    amFail("sem WebGL na tela do carro");
    return;
  }
  const skin = amSkin();
  let map;
  try {
    map = new mapboxgl.Map({
      container: "amMap",
      accessToken: TOBA_MAPBOX_TOKEN,
      style: AM_STYLE,
      config: {
        basemap: {
          lightPreset: amLight(),
          theme: skin.theme,
          showPointOfInterestLabels: false,
          showTransitLabels: false,
        },
      },
      center: [-46.6333, -23.5505],
      zoom: 15,
      pitch: 0,
      interactive: false,
      language: "pt",
      attributionControl: false,
      logoPosition: "top-right", // v2.02: embaixo à direita agora é a chegada
      fadeDuration: 0,
      preserveDrawingBuffer: false,
    });
  } catch (err) {
    amFail(`Mapbox: ${err.message || err}`);
    return;
  }
  am.map = map;
  map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");
  const wait = setTimeout(() => {
    if (!am.styleOk) amFail("o Mapbox demorou demais");
  }, AM_READY_WAIT_MS);
  map.on("error", (ev) => {
    const st = Number(ev?.error?.status) || 0;
    if (!am.styleOk && st >= 400 && st < 500) {
      clearTimeout(wait);
      amFail(`Mapbox recusou (${st})`);
    }
  });
  map.once("style.load", () => {
    clearTimeout(wait);
    try {
      amAddLayers();
    } catch (err) {
      amFail(`camadas: ${err.message || err}`);
      return;
    }
    am.styleOk = true;
    amApplyLook(true);
    amRadarDraw();
    if (am.overview) amShowOverview();
    else amSetRouteData(am.route);
    if (!am.car) amNote(amNative() ? "📡 Procurando o GPS…" : "🚘 Mapa do Android Auto (abre no carro pelo app Toba)");
    const n = amNative();
    if (n && typeof n.ready === "function") n.ready();
    am.ready = true;
    amWake(); // v2.20: laço que dorme quando o carro para
    // v2.02: luz pelo horário: confere a cada minuto (só troca quando vira a faixa)
    setInterval(() => amApplyLook(), 60000);
  });
  window.addEventListener("resize", () => {
    map.resize();
    amPlaceRoad();
  });
  // v2.22: mudou o carango/cor no 🎨 do celular com o carro ligado: troca na hora
  window.addEventListener("storage", (ev) => {
    if (ev.key === "TOBA_DRIVE_DB") {
      amRadarFixesCheck(true); // v2.45: 📸/🚫 novo no celular vale na hora
      return;
    }
    if (ev.key !== "toba_drive_prefs") return;
    amApplySpeedo();
    if (am.styleOk) amApplyCar();
  });
})();
