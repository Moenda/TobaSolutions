/* =====================================================================
 * ⚔️ Toba RPG · Batalha do Loot (v2.30, ideia do Rafa: "toda semana tem o loot que
 * dropa 3 itens... aparece o boss, teu boneco, o boss solta uns poder, aparece uns
 * lugar na tela pra clicar, se clica rápido deu crítico... ULTRA BATALHA").
 * - 🎁 Loot da semana: 1 vez por semana (segunda a domingo). Tela de abertura com a
 *   explicação e as animações; a luta só começa no botão.
 * - 🥊 Treinar: a mesma luta quando quiser, loot DE MENTIRINHA (não grava nada).
 * - Grava SÓ no fim da luta de verdade: playerDb.rpg.loot[segunda] e os itens de
 *   batalha gastos em playerDb.rpg.used. A mochila é calculada (toba-rpg.js).
 * - Tempo do jogo anda só com a aba visível (rAF + relógio próprio): saiu do app, pausa.
 * - Trilha da batalha ORIGINAL ("Porrada na Taverna"), Web Audio na hora, nada de arquivo.
 * Precisa do perfil-rpg.js (rpgAudio, rpgMusicStart/Stop, rpgHelpHtml) e do rpg-art.js.
 * ===================================================================== */

// v2.32 (Rafa: "acertei tudo crítico, dificulta"): 3-3-4-5-5 e a 6ª onda é a ☠️ ULTIMATE
// (6 alvos no mais rápido). Cada onda mais rápida e com menos espaço entre um alvo e outro;
// crítico só no começo do círculo (32%), boss com mais vida.
const RPG_BT = {
  waves: [3, 3, 4, 5, 5, 6], // alvos por onda (a última = ultimate)
  window: [1300, 1100, 950, 820, 720, 640], // ms pra tocar antes do círculo fechar
  gaps: [460, 400, 350, 300, 260, 210], // ms entre um alvo e outro na onda
  charge: 1050, // ms do boss carregando o golpe
  ultCharge: 2300, // ms da ultimate carregando (tela escurece)
  critFrac: 0.32, // tocou no começo do círculo = CRÍTICO
  // v2.35 (Rafa: "tem que chegar no ultimate sempre em toda luta"): o boss SEGURA no osso
  // (lastStand = 20% da vida) até a ☠️ ULTIMATE e só cai nela. Acertando tudo sem crítico
  // ele chega no osso e cai na ultimate; errando uns 2-3 fica apertado; crítico = nota S.
  bossHp: 300,
  lastStand: 0.2,
  heroHp: 5,
  dmg: 10,
  crit: 20,
}

// Golpes de cada boss (nome na tela + o que voa até o alvo)
const RPG_BOSS_MOVES = {
  golem: [["Chuva de Brita", "🪨"], ["Soco de Concreto", "🧱"], ["Betoneira Giratória", "🌀"]],
  dragao: [["Bafo de Sofá", "🔥"], ["Controle Remoto Voador", "📺"], ["Soneca Flamejante", "💤"]],
  kraken: [["Tentáculo de Engarrafamento", "🚗"], ["Jato de Tinta", "💧"], ["Onda da Marginal", "🌊"]],
  lich: [["Insônia Sombria", "💀"], ["Despertador Maldito", "⏰"], ["Rolagem Infinita", "📱"]],
  hidra: [["Mais Uma Tarefa", "📋"], ["Cabeça Extra", "🐍"], ["Reunião Que Podia Ser E-mail", "📧"]],
  goblin: [["Pix Fantasma", "💸"], ["Promoção Relâmpago", "🏷️"], ["Frete Grátis Acima de R$ 299", "📦"]],
};

// ☠️ ULTIMATE de cada boss (6ª onda) e a cor de cada golpe (efeito na tela)
const RPG_BOSS_ULT = {
  golem: ["Avalanche de Concreto Armado", "🧱", "#9aa4b1"],
  dragao: ["Maratona de Série no Sofá Infernal", "🔥", "#ff7b3a"],
  kraken: ["Engarrafamento das Oito Faixas", "🌊", "#3fa9ff"],
  lich: ["Madrugada Sem Fim", "💀", "#a371f7"],
  hidra: ["Segunda-Feira Eterna", "🐍", "#3fb950"],
  goblin: ["Black Friday do Abismo", "💸", "#f2c14e"],
};
const RPG_MOVE_FX = ["rain", "beam", "swirl"]; // 1º, 2º e 3º golpe de cada boss

const RPG_GRADE_INFO = {
  S: { color: "#f2c14e", line: "Nocaute sem erro e chuva de crítico. Lenda." },
  A: { color: "#3fb950", line: "Nocaute! O boss foi dormir mais cedo." },
  B: { color: "#58a6ff", line: "Boa luta. Ele saiu mancando." },
  C: { color: "#9da7b3", line: "Apanhou, mas voltou com loot. Isso é coragem." },
};

let rpgBt = null; // estado da tela (abertura, luta ou baú)

/* ---------------------------------------------------------------------
 * Baú pixel (fechado e aberto)
 * ------------------------------------------------------------------- */
const RPG_CHEST_PAL = { K: "#14121f", W: "#8a5a2b", w: "#5e3b1a", G: "#f2c14e", g: "#b8860b", L: "#fff1a8", D: "#2a1a0c" };
const RPG_CHEST_CLOSED = [
  "................",
  "..KKKKKKKKKKKK..",
  ".KWWWWWWWWWWWWK.",
  ".KWwWWWWWWWWwWK.",
  ".KGGGGGGGGGGGGK.",
  ".KWWWWWGGWWWWWK.",
  ".KKKKKKGLGKKKKK.",
  ".KWWWWWGGWWWWWK.",
  ".KWwWWWWWWWWwWK.",
  ".KGGGGGGGGGGGGK.",
  ".KWWWWWWWWWWWWK.",
  "..KKKKKKKKKKKK..",
];
const RPG_CHEST_OPEN = [
  "..KKKKKKKKKKKK..",
  ".KWWWWWWWWWWWWK.",
  ".KGGGGGGGGGGGGK.",
  "..KKKKKKKKKKKK..",
  ".KDDDDDDDDDDDDK.",
  ".KDLDDDDDDDDLDK.",
  ".KKKKKKGGKKKKKK.",
  ".KWWWWWGGWWWWWK.",
  ".KWwWWWWWWWWwWK.",
  ".KGGGGGGGGGGGGK.",
  ".KWWWWWWWWWWWWK.",
  "..KKKKKKKKKKKK..",
];
function rpgChestSvg(open, cls = "") {
  return rpgSvg(16, 12, rpgGridRects(open ? RPG_CHEST_OPEN : RPG_CHEST_CLOSED, RPG_CHEST_PAL), cls);
}

/* ---------------------------------------------------------------------
 * 🔊 Som da batalha (trilha + efeitos), sempre no rpgAudio do perfil-rpg.js
 * ------------------------------------------------------------------- */
const RPG_BT_BPM = 156;
// Mi menor, pra frente: cada número = colcheia; -1 segura; 0 pausa
const RPG_BT_LEAD = [
  64, 0, 67, 0, 71, -1, 69, 67, 66, -1, 64, 0, 62, -1, 64, -1,
  64, 0, 67, 0, 71, -1, 72, 71, 69, -1, 71, -1, 74, -1, -1, 0,
  76, -1, 74, 72, 71, -1, 69, -1, 67, -1, 69, 71, 72, -1, 71, 69,
  67, -1, 66, -1, 64, -1, 62, -1, 64, -1, -1, -1, 0, 0, 71, 74,
];
const RPG_BT_BASS = [40, 40, 36, 38, 40, 36, 38, 35];

function rpgBtSoundOn() {
  return Boolean(getPlayerPrefs().sound);
}

function rpgBtCtx() {
  if (!rpgBtSoundOn()) return null;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    rpgAudio = rpgAudio || new Ctx();
    if (rpgAudio.state === "suspended") rpgAudio.resume().catch(() => {});
    if (!rpgBt) return null;
    if (!rpgBt.gain) {
      rpgBt.gain = rpgAudio.createGain();
      rpgBt.gain.gain.value = 1;
      rpgBt.gain.connect(rpgAudio.destination);
    }
    return rpgAudio;
  } catch (err) {
    return null;
  }
}

function rpgBtTone(freq, at, len, type, vol, toFreq = 0) {
  const ctx = rpgBtCtx();
  if (!ctx || !rpgBt || !rpgBt.gain) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.setValueAtTime(vol, at + Math.max(0.015, len - 0.04));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(g).connect(rpgBt.gain);
  osc.start(at);
  osc.stop(at + len + 0.02);
}

function rpgBtNoise(at, len, vol, high) {
  const ctx = rpgBtCtx();
  if (!ctx || !rpgBt || !rpgBt.gain) return;
  if (!rpgNoise) {
    rpgNoise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
    const ch = rpgNoise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = rpgNoise;
  f.type = high ? "highpass" : "lowpass";
  f.frequency.value = high ? 5000 : 500;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(f).connect(g).connect(rpgBt.gain);
  src.start(at);
  src.stop(at + Math.min(0.2, len) + 0.02);
}

// Efeitos: cada um é uma frasezinha 8-bit
function rpgBtSfx(kind, extra) {
  const ctx = rpgBtCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const m = (n) => 440 * Math.pow(2, (n - 69) / 12);
  if (kind === "spawn") rpgBtTone(1046, t, 0.05, "square", 0.03);
  // PEW: tiro 8-bit descendo (ultimate = dois tiros mais graves)
  if (kind === "pew") {
    rpgBtTone(extra ? 1100 : 1600, t, 0.13, "square", 0.05, extra ? 160 : 260);
    if (extra) rpgBtTone(800, t + 0.05, 0.12, "sawtooth", 0.03, 120);
  }
  if (kind === "whoosh") { rpgBtNoise(t, 0.2, 0.16, true); rpgBtTone(300, t, 0.35, "square", 0.025, 1200); }
  if (kind === "beam") { rpgBtTone(220, t, 0.6, "square", 0.035, 880); rpgBtTone(223, t, 0.6, "square", 0.03, 884); }
  if (kind === "ultimate") {
    rpgBtTone(110, t, 1.6, "square", 0.04, 880);
    rpgBtTone(55, t, 1.6, "triangle", 0.18, 110);
    for (let k = 0; k < 10; k++) rpgBtNoise(t + k * 0.16, 0.08, 0.05 + k * 0.02, true);
    [[76, 1.65], [79, 1.75], [83, 1.85], [88, 1.95]].forEach(([n, d]) => rpgBtTone(m(n), t + d, 0.14, "square", 0.07));
    rpgBtNoise(t + 1.7, 0.2, 0.45, false);
  }
  if (kind === "fanfare") [[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.1], [84, 0.3, 0.45]].forEach(([n, s0, l]) => rpgBtTone(m(n), t + s0, l, "square", 0.07));
  if (kind === "hit") { rpgBtTone(m(76), t, 0.05, "square", 0.06); rpgBtTone(m(81), t + 0.05, 0.07, "square", 0.06); rpgBtNoise(t, 0.06, 0.12, true); }
  if (kind === "crit") { [79, 83, 86, 91].forEach((n, i) => rpgBtTone(m(n), t + i * 0.045, 0.07, "square", 0.07)); rpgBtNoise(t, 0.18, 0.25, false); rpgBtNoise(t, 0.1, 0.12, true); }
  if (kind === "hurt") { rpgBtTone(220, t, 0.28, "sawtooth", 0.08, 70); rpgBtNoise(t, 0.2, 0.3, false); }
  if (kind === "charge") rpgBtTone(180, t, 0.75, "square", 0.04, 900);
  if (kind === "count") rpgBtTone(m(extra ? 84 : 72), t, extra ? 0.35 : 0.12, "square", 0.07);
  if (kind === "ko") {
    rpgBtNoise(t, 0.2, 0.4, false);
    [[55, 0, 0.1], [50, 0.1, 0.1], [43, 0.2, 0.3]].forEach(([n, s, l]) => rpgBtTone(m(n), t + s, l, "sawtooth", 0.09));
    [[72, 0.7, 0.1], [72, 0.82, 0.1], [72, 0.94, 0.1], [76, 1.06, 0.25], [74, 1.36, 0.1], [76, 1.48, 0.1], [79, 1.6, 0.5]].forEach(([n, s, l]) => rpgBtTone(m(n), t + s, l, "square", 0.08));
  }
  if (kind === "lose") [[67, 0, 0.2], [63, 0.22, 0.2], [60, 0.44, 0.2], [55, 0.66, 0.6]].forEach(([n, s, l]) => rpgBtTone(m(n), t + s, l, "triangle", 0.12));
  if (kind === "shake") rpgBtNoise(t, 0.08, 0.2, false);
  if (kind === "open") { rpgBtNoise(t, 0.2, 0.3, false); [72, 76, 79, 84, 88].forEach((n, i) => rpgBtTone(m(n), t + 0.1 + i * 0.06, 0.12, "square", 0.06)); }
  if (kind === "item") {
    const r = extra || "comum";
    const seq = r === "lendario" ? [84, 88, 91, 96, 91, 96] : r === "epico" ? [79, 83, 86, 91] : r === "raro" ? [76, 79, 84] : [72, 76];
    seq.forEach((n, i) => rpgBtTone(m(n), t + i * 0.07, 0.1, "square", 0.065));
    if (r === "lendario") rpgBtTone(m(48), t, 0.6, "triangle", 0.15);
  }
}

// v2.31 ⚔️ "Fúria do Boss" (composição ORIGINAL do Toba): a trilha DA LUTA, mais tensa.
// Mi menor harmônico (o Ré# puxa tensão), 172 BPM, baixo martelando com meio-tom.
const RPG_FIGHT_BPM = 172;
const RPG_FIGHT_LEAD = [
  76, 0, 76, 77, 76, -1, 74, -1, 72, -1, 71, -1, 72, 74, 75, -1,
  76, 0, 76, 77, 76, -1, 79, -1, 77, -1, 76, -1, 75, -1, 71, -1,
  79, -1, 77, 76, 77, -1, 76, 74, 76, -1, 72, -1, 71, -1, -1, 0,
  72, 72, 74, 74, 75, 75, 76, 76, 77, -1, 79, -1, 83, -1, -1, 0,
];
const RPG_FIGHT_BASS = [40, 40, 41, 40, 43, 41, 40, 39];
const RPG_SONGS = {
  intro: { lead: RPG_BT_LEAD, bass: RPG_BT_BASS, bpm: RPG_BT_BPM, fight: false },
  fight: { lead: RPG_FIGHT_LEAD, bass: RPG_FIGHT_BASS, bpm: RPG_FIGHT_BPM, fight: true },
};

function rpgBtMusicTick() {
  if (!rpgBt || !rpgBt.music || !rpgAudio || rpgAudio.state !== "running") return;
  const song = RPG_SONGS[rpgBt.song] || RPG_SONGS.intro;
  const step = 60 / song.bpm / 2;
  if (rpgBt.musicAt < rpgAudio.currentTime) rpgBt.musicAt = rpgAudio.currentTime + 0.05;
  const m = (n) => 440 * Math.pow(2, (n - 69) / 12);
  while (rpgBt.musicAt < rpgAudio.currentTime + 0.25) {
    const at = rpgBt.musicAt;
    const i = rpgBt.musicStep % song.lead.length;
    const note = song.lead[i];
    if (note > 0) {
      let hold = 1;
      while (song.lead[(i + hold) % song.lead.length] === -1) hold += 1;
      rpgBtTone(m(note), at, step * hold * 0.92, "square", song.fight ? 0.04 : 0.035);
    }
    const root = song.bass[Math.floor(i / 8)];
    if (song.fight) {
      // baixo em semicolcheia (2 por passo): raiz, raiz, oitava, raiz
      const half = step / 2;
      [root, root, root + 12, root].slice(0, 2).forEach((n, k) => rpgBtTone(m(i % 2 && k ? root + 12 : n), at + k * half, half * 0.8, "triangle", 0.12));
      // pulso de tensão (quinta e oitava, baixinho) nos contratempos
      if (i % 2) rpgBtTone(m(root + 31), at, step * 0.5, "square", 0.012);
      const beat = i % 8;
      if (beat === 0 || beat === 3 || beat === 6) rpgBtNoise(at, 0.12, 0.3, false); // bumbo
      if (beat === 2 || beat === 6) rpgBtNoise(at, 0.09, 0.16, true); // caixa
      rpgBtNoise(at + half, 0.02, 0.03, true); // chimbal
    } else {
      rpgBtTone(m(i % 2 ? root + 12 : root), at, step * 0.85, "triangle", 0.11);
      if (i % 2 === 0) rpgBtNoise(at, 0.1, 0.22, false);
      else rpgBtNoise(at, 0.03, 0.04, true);
    }
    rpgBt.musicAt += step;
    rpgBt.musicStep += 1;
  }
}

// song: "intro" (tela de abertura) ou "fight" (a luta); at = hora exata no relógio de áudio
function rpgBtMusicStart(song, at) {
  if (!rpgBt || rpgBt.music || !rpgMusicOn() || document.hidden) return;
  if (!rpgBtCtx()) return;
  if (song) rpgBt.song = song;
  if (!rpgBt.song) rpgBt.song = "intro";
  rpgBt.music = true;
  rpgBt.musicStep = 0;
  rpgBt.musicAt = at || rpgAudio.currentTime + 0.1;
  rpgBt.musicTimer = setInterval(rpgBtMusicTick, 90);
  rpgBtMusicTick();
}

function rpgBtMusicStop() {
  if (!rpgBt) return;
  rpgBt.music = false;
  if (rpgBt.musicTimer) clearInterval(rpgBt.musicTimer);
  rpgBt.musicTimer = null;
}

// v2.31 🎺 vinheta de entrada da luta (ORIGINAL). depois: mais longa e sem o grave que
// parecia "navio buzinando" (Rafa). 3 partes, só pulso/triângulo/ruído:
// A) corrida rápida em pares de oitava subindo meio-tom a meio-tom (1,2 s)
// B) 4 pancadas de acorde com meio-tom de tensão (0,8 s)
// C) virada de caixa crescendo (0,6 s) e a "Fúria do Boss" engata no tempo 1.
const RPG_STINGER_LEN = 2.6;
function rpgBtStinger() {
  const ctx = rpgBtCtx();
  if (!ctx || !rpgMusicOn()) return 0;
  const t = ctx.currentTime + 0.03;
  const m = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // A) corrida
  for (let k = 0; k < 12; k++) {
    rpgBtTone(m(64 + k), t + k * 0.1, 0.045, "square", 0.04 + k * 0.002);
    rpgBtTone(m(76 + k), t + k * 0.1 + 0.05, 0.045, "square", 0.04 + k * 0.002);
  }
  for (let k = 0; k < 6; k++) rpgBtTone(m(52 + k * 2), t + k * 0.2, 0.18, "triangle", 0.1);
  // B) pancadas: Mi menor, Fá (meio-tom acima), Mi menor, Ré# diminuto
  const b = t + 1.2;
  [[64, 67, 71, 40], [65, 69, 72, 41], [64, 67, 71, 40], [63, 66, 69, 39]].forEach((ch, i) => {
    const at = b + i * 0.2;
    ch.slice(0, 3).forEach((n) => rpgBtTone(m(n + 12), at, 0.14, "square", 0.04));
    rpgBtTone(m(ch[3] + 12), at, 0.16, "triangle", 0.14);
    rpgBtNoise(at, 0.08, 0.22, false);
  });
  // C) virada de caixa (semicolcheias crescendo) + nota segurada no agudo
  const c = t + 2.0;
  for (let k = 0; k < 8; k++) rpgBtNoise(c + k * 0.075, 0.05, 0.06 + k * 0.025, true);
  rpgBtTone(m(83), c, 0.55, "square", 0.035);
  rpgBtTone(m(71), c, 0.55, "square", 0.03);
  return t + RPG_STINGER_LEN;
}

// v2.31 🌀 transição de entrada (ORIGINAL): 3 flashes, faixas pixeladas fechando a tela de
// lados alternados, o boss encarando no meio e as faixas abrindo pra luta.
function rpgBtTransition(el, done) {
  const reduced = rpgBt.reduced;
  const tr = document.createElement("div");
  tr.className = `rpg-bt-trans${reduced ? " is-reduced" : ""}`;
  const stripes = Array.from({ length: 14 }, (_, i) => `<i class="rpg-bt-stripe ${i % 2 ? "is-r" : "is-l"}" style="--i:${i}"></i>`).join("");
  tr.innerHTML = `<div class="rpg-bt-trans-flash"></div>${stripes}
    <div class="rpg-bt-trans-face">${rpgBossSvg(rpgBt.boss.id, "", rpgBt.art)}<b>⚔️ ${escapeHtml(rpgBt.boss.name.toUpperCase())}<br>TE ENCAROU!</b></div>`;
  el.appendChild(tr);
  rpgBtVibrate([30, 60, 30, 60, 30]);
  // v2.31: segura o boss encarando até a vinheta acabar (2,6 s) e abre colado na música
  rpgBt.timers.push(setTimeout(() => tr.classList.add("is-open"), reduced ? 300 : 2350));
  rpgBt.timers.push(setTimeout(() => { tr.remove(); }, reduced ? 700 : 2850));
  rpgBt.timers.push(setTimeout(done, reduced ? 350 : 2400));
}

function rpgBtVibrate(pattern) {
  if (getPlayerPrefs().vibrate && navigator.vibrate) navigator.vibrate(pattern);
}

/* ---------------------------------------------------------------------
 * 🎁 Abertura (não começa a luta direto: explicação + animação + botão)
 * ------------------------------------------------------------------- */
function rpgBtBoss(data, training) {
  const cur = data && data.current;
  if (!training && cur) return { boss: cur.boss, art: cur.rgb ? "rgb" : cur.golden };
  // treino ou semana sem boss: um boss sorteado pra apanhar
  const pool = RPG_BOSSES;
  return { boss: pool[Math.floor(Math.random() * pool.length)], art: false };
}

function rpgLootDone(data) {
  return !data || rpgLootWeek(data).left <= 0; // v2.41: +1 luta por item de 🔥 desafio batido
}

function rpgBattleItemsHave() {
  const inv = rpgInventory();
  return RPG_ITEMS.filter((x) => x.fx.battle && inv[x.id]).map((x) => ({ item: x, have: inv[x.id] }));
}

function rpgLootOpen(training = false) {
  const data = tobaPlayerState ? rpgData(tobaPlayerState) : null;
  if (!data) return;
  if (!training && rpgLootDone(data)) {
    showPageMessage("O loot dessa semana já saiu. Segunda tem baú novo! 🎁\nQuer mais uma luta? Bate um item de 🔥 desafio.\nQuer treinar? Toca em 🥊 Treinar.", { title: "Baú vazio", icon: "🎁" });
    return;
  }
  rpgLootClose({ keepHistory: true });
  rpgMusicStop();
  const { boss, art } = rpgBtBoss(data, training);
  // v2.35: a batalha ganha um passo no histórico. O voltar do celular (inclusive o gesto
  // da borda, que o Rafa disparava sem querer tocando alvo na esquerda) cai em rpgBtBackGuard.
  if (!history.state?.bt) history.pushState({ rpg: 1, bt: 1 }, "");
  rpgBt = { phase: "intro", training, boss, art, classId: data.classId, monday: data.monday, today: data.today, picked: new Set(), raf: 0, timers: [] };
  const el = document.createElement("div");
  el.id = "rpgBattle";
  el.className = `rpg-bt${training ? " is-training" : ""}`;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", training ? "Treino de batalha" : "Loot da semana");
  document.body.appendChild(el);
  document.body.classList.add("rpg-bt-on");
  rpgLootIntroRender();
  rpgBtMusicStart("intro");
}

function rpgLootIntroRender() {
  const el = document.getElementById("rpgBattle");
  if (!el || !rpgBt) return;
  const { training, boss, art } = rpgBt;
  const items = training ? [] : rpgBattleItemsHave();
  const H = (t) => ["#", t];
  const lines = [
    H("⚔️ COMO É A LUTA"),
    ["O boss solta poder", "Aparece um alvo na tela."],
    ["⚔️ Zona de combate", "Os alvos só aparecem no meio da tela.\nDá pra jogar com uma mão."],
    ["Toca no alvo", "Antes do círculo fechar."],
    ["💥 Tocou rapidinho?", "Enquanto o círculo tá AMARELO = CRÍTICO.\nDano dobrado."],
    ["🛡️ Vida do boss", "Ele segura no osso até a ULTIMATE.\nSó cai na 6ª onda.\nAcertando tudo, nem precisa de crítico."],
    ["Pra que crítico?", "Derruba mais rápido.\nE vale nota S: loot mais raro."],
    ["😵 Deixou passar?", "O poder acerta teu boneco.\nTu perde 1 ❤️ e o combo zera."],
    ["6 ondas", "Cada onda vem mais rápida.\nO amarelo some cada vez mais cedo."],
    ["☠️ 6ª onda", "A ULTIMATE do boss.\nA tela escurece e vêm 6 tiros no talo."],
    H(training ? "🤡 PRÊMIO DE MENTIRINHA" : "🎁 PRÊMIO"),
    ...(training ? [
      ["Treino", "A luta é igual.\nO loot no fim é de mentirinha.\nNada vai pra mochila."],
      ["Quantas vezes?", "Quantas quiser. 🥊"],
    ] : [
      ["2 itens", "Garantidos. Mesmo se apanhar."],
      ["3º item", "Só com combo perfeito:\nnenhum alvo pode passar."],
      ["Nota S, A, B ou C", "Quanto melhor a nota, mais raro o item."],
      ["1 vez por semana", "Fugiu no meio? Conta como nota C."],
      ["🔥 Luta extra", "Bateu o desafio de um item de 🔥?\nGanha mais uma luta na semana."],
    ]),
  ];
  const pick = items.length ? `
    <div class="rpg-bt-sec">🎒 LEVAR PRA LUTA <small>até 2</small></div>
    <div class="rpg-bt-picks">${items.map(({ item, have }) => `<button type="button" class="rpg-bt-pick${rpgBt.picked.has(item.id) ? " on" : ""}" data-click="rpgLootPick" data-item="${item.id}" style="--rc:${RPG_RARITIES[item.rarity].color}">
      <span class="rpg-bt-pick-icon">${item.icon}</span><span><strong>${escapeHtml(item.name)}${have > 1 ? ` ×${have}` : ""}</strong><small>${escapeHtml(rpgItemFxText(item).replace("Batalha do Loot: ", ""))}</small></span></button>`).join("")}</div>` : "";
  el.innerHTML = `
    <div class="rpg-bt-intro">
      <div class="rpg-bt-title">${training ? "🥊 TREINO" : "🎁 LOOT DA SEMANA"}</div>
      <div class="rpg-bt-vs">
        <div class="rpg-bt-vs-hero">${rpgHeroSvg(rpgBt.classId, "rpg-bt-idle")}</div>
        <div class="rpg-bt-vs-mid"><span class="rpg-bt-vs-x">VS</span>${rpgChestSvg(false, "rpg-bt-chest-mini")}</div>
        <div class="rpg-bt-vs-boss">${rpgBossSvg(boss.id, "rpg-bt-breathe", art)}</div>
        <i class="rpg-bt-spark" style="--x:18%;--y:22%;--d:0s"></i><i class="rpg-bt-spark" style="--x:72%;--y:14%;--d:.6s"></i><i class="rpg-bt-spark" style="--x:48%;--y:70%;--d:1.2s"></i><i class="rpg-bt-spark" style="--x:86%;--y:62%;--d:1.8s"></i>
      </div>
      <div class="rpg-bt-bossname">${boss.icon} ${escapeHtml(boss.name)}</div>
      <div class="rpg-help rpg-bt-help">${rpgHelpHtml(lines)}</div>
      ${pick}
      <button type="button" class="rpg-btn rpg-bt-go" data-click="rpgBattleStart">⚔️ COMEÇAR A LUTA</button>
      <button type="button" class="rpg-btn rpg-bt-back" data-click="rpgLootClose">Voltar</button>
    </div>`;
}

function rpgLootPick(btn) {
  if (!rpgBt || rpgBt.phase !== "intro") return;
  const id = btn && btn.dataset ? btn.dataset.item : "";
  if (!RPG_ITEM[id]) return;
  if (rpgBt.picked.has(id)) rpgBt.picked.delete(id);
  else if (rpgBt.picked.size < 2) rpgBt.picked.add(id);
  else {
    showPageMessage("Só cabem 2 itens no cinto. Tira um pra pôr outro. 🎒", { title: "Cinto cheio", icon: "🎒" });
    return;
  }
  const y = window.scrollY;
  const box = document.getElementById("rpgBattle");
  const sc = box ? box.scrollTop : 0;
  rpgLootIntroRender();
  if (box) box.scrollTop = sc;
  window.scrollTo(0, y);
}

// v2.35: voltar do celular com a batalha aberta. Na luta (e na entrada/saída) o voltar é
// ignorado (devolve o passo no histórico); na abertura e no baú fecha só a batalha.
// Retorna true quando tratou o popstate (o Perfil não mexe em mais nada).
let rpgBtSkipPop = false;
function rpgBtBackGuard(event) {
  if (rpgBtSkipPop) { rpgBtSkipPop = false; return true; }
  if (!rpgBt || !document.getElementById("rpgBattle") || event.state?.bt) return false;
  if (rpgBt.phase === "intro" || rpgBt.phase === "chest") {
    rpgLootClose({ fromHistory: true });
    return Boolean(event.state?.rpg);
  }
  history.pushState({ rpg: 1, bt: 1 }, "");
  return true;
}

function rpgLootClose({ fromHistory = false, keepHistory = false } = {}) {
  const hadBattle = Boolean(rpgBt || document.getElementById("rpgBattle"));
  if (rpgBt) {
    cancelAnimationFrame(rpgBt.raf);
    (rpgBt.timers || []).forEach(clearTimeout);
    rpgBtMusicStop();
    if (rpgBt.gain) {
      const g = rpgBt.gain;
      setTimeout(() => { try { g.disconnect(); } catch (err) { /* já foi */ } }, 1500);
    }
  }
  rpgBt = null;
  const el = document.getElementById("rpgBattle");
  if (el) el.remove();
  document.body.classList.remove("rpg-bt-on", "rpg-shake");
  // fechou por botão: tira o passo da batalha do histórico sem o Perfil reagir
  if (hadBattle && !fromHistory && !keepHistory && history.state?.bt) { rpgBtSkipPop = true; history.back(); }
  if (rpgOpen) rpgMusicStart();
}

/* ---------------------------------------------------------------------
 * ⚔️ A luta
 * ------------------------------------------------------------------- */
function rpgBattleStart() {
  if (!rpgBt || rpgBt.phase !== "intro") return;
  const el = document.getElementById("rpgBattle");
  const fx = { shield: 0, slow: 0, crit: 0, luck: false, magnet: false };
  rpgBt.picked.forEach((id) => {
    const f = RPG_ITEM[id].fx;
    if (f.battle === "shield") fx.shield += f.n;
    if (f.battle === "slow") fx.slow += f.n;
    if (f.battle === "crit") fx.crit += f.n;
    if (f.battle === "luck") fx.luck = true;
    if (f.battle === "magnet") fx.magnet = true;
  });
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Object.assign(rpgBt, {
    phase: "fight", fx, reduced,
    t: 0, last: 0, queue: [], targets: [], nextId: 1,
    bossHp: RPG_BT.bossHp, heroHp: RPG_BT.heroHp + fx.shield, heroMax: RPG_BT.heroHp + fx.shield,
    hits: 0, crits: 0, misses: 0, total: 0, combo: 0, bestCombo: 0, wave: 0, ko: false, lost: false,
    critFrac: Math.min(0.7, RPG_BT.critFrac + fx.crit),
    moves: RPG_BOSS_MOVES[rpgBt.boss.id] || RPG_BOSS_MOVES.golem,
  });
  const b = rpgBt.boss;
  el.innerHTML = `
    <div class="rpg-bt-fight">
      <div class="rpg-bt-hud">
        <div class="rpg-bt-hud-name">${b.icon} ${escapeHtml(b.name)}</div>
        <div class="rpg-bt-hp"><i id="rpgBtHp"></i><span id="rpgBtHpTxt">${RPG_BT.bossHp}</span></div>
        <div class="rpg-bt-wave" id="rpgBtWave">ONDA 0/${RPG_BT.waves.length}</div>
      </div>
      <div class="rpg-bt-arena" id="rpgBtArena">
        <div class="rpg-bt-floor"></div>
        <div class="rpg-bt-boss" id="rpgBtBoss">${rpgBossSvg(b.id, "", rpgBt.art)}</div>
        <div class="rpg-bt-hero" id="rpgBtHero">${rpgHeroSvg(rpgBt.classId)}</div>
        <div class="rpg-bt-banner" id="rpgBtBanner"></div>
        <div class="rpg-bt-big" id="rpgBtBig"></div>
      </div>
      <div class="rpg-bt-foot">
        <div class="rpg-bt-hearts" id="rpgBtHearts"></div>
        <div class="rpg-bt-combo" id="rpgBtCombo"></div>
        <button type="button" class="rpg-bt-flee" data-click="rpgBattleFlee">🏳️ ${rpgBt.training ? "Sair" : "Fugir"}</button>
      </div>
    </div>`;
  rpgBtHud();
  requestAnimationFrame(rpgBtZoneDraw);
  // 3, 2, 1, LUTA!
  let at = 200;
  [["3", false], ["2", false], ["1", false], ["LUTA!", true]].forEach(([txt, go]) => {
    rpgBt.queue.push({ at, fn: () => { rpgBtBig(txt, go ? "is-start" : ""); rpgBtSfx("count", go); } });
    at += 650;
  });
  // ondas
  const last = RPG_BT.waves.length - 1;
  RPG_BT.waves.forEach((count, w) => {
    const win = RPG_BT.window[w] * (1 + rpgBt.fx.slow);
    const gap = RPG_BT.gaps[w] * (1 + rpgBt.fx.slow);
    const ult = w === last;
    rpgBt.queue.push({ at, fn: () => (ult ? rpgBtUltimate(w) : rpgBtCharge(w)) });
    at += ult ? RPG_BT.ultCharge : RPG_BT.charge;
    for (let i = 0; i < count; i++) {
      rpgBt.queue.push({ at: at + i * gap, fn: () => rpgBtSpawn(win) });
    }
    at += (count - 1) * gap + win + (ult ? 900 : 650);
    if (ult) rpgBt.queue.push({ at: at - 500, fn: () => rpgBtUltimateEnd() });
  });
  rpgBt.queue.push({ at, fn: () => rpgBtEnd() });
  // v2.31: vinheta + transição; a "Fúria do Boss" engata colada na vinheta e a luta começa
  rpgBtMusicStop();
  const engage = rpgBtStinger();
  if (engage) rpgBtMusicStart("fight", engage);
  rpgBtTransition(el, () => {
    if (!rpgBt || rpgBt.phase !== "fight") return;
    if (!engage) rpgBtMusicStart("fight");
    rpgBt.last = performance.now();
    rpgBt.raf = requestAnimationFrame(rpgBtFrame);
  });
}

function rpgBtFrame(now) {
  if (!rpgBt || rpgBt.phase !== "fight") return;
  const dt = Math.min(50, now - rpgBt.last);
  rpgBt.last = now;
  if (!document.hidden) rpgBt.t += dt; // saiu do app = pausa
  const t = rpgBt.t;
  while (rpgBt.queue.length && rpgBt.queue[0].at <= t && rpgBt.phase === "fight") rpgBt.queue.shift().fn();
  if (!rpgBt || rpgBt.phase !== "fight") return;
  rpgBt.targets.forEach((tg) => {
    if (tg.done) return;
    const p = (t - tg.born) / tg.win;
    if (p >= 1) { rpgBtMiss(tg); return; }
    tg.el.style.setProperty("--p", p.toFixed(3));
    tg.el.classList.toggle("is-crit", p < rpgBt.critFrac);
  });
  rpgBt.raf = requestAnimationFrame(rpgBtFrame);
}

function rpgBtBig(text, cls = "") {
  const el = document.getElementById("rpgBtBig");
  if (!el) return;
  el.className = `rpg-bt-big ${cls}`;
  el.textContent = text;
  void el.offsetWidth;
  el.classList.add("show");
}

function rpgBtHud() {
  if (!rpgBt) return;
  const hp = document.getElementById("rpgBtHp");
  if (hp) hp.style.width = `${Math.max(0, (rpgBt.bossHp / RPG_BT.bossHp) * 100)}%`;
  const hpt = document.getElementById("rpgBtHpTxt");
  if (hpt) hpt.textContent = Math.max(0, Math.round(rpgBt.bossHp));
  const hearts = document.getElementById("rpgBtHearts");
  if (hearts) hearts.innerHTML = rpgHearts(rpgBt.heroHp, rpgBt.heroMax);
  const combo = document.getElementById("rpgBtCombo");
  if (combo) {
    combo.innerHTML = rpgBt.combo >= 2 ? `COMBO <b>×${rpgBt.combo}</b>` : `💥 ${rpgBt.crits}`;
    combo.classList.toggle("is-hot", rpgBt.combo >= 5);
  }
  const wave = document.getElementById("rpgBtWave");
  if (wave) wave.textContent = `ONDA ${rpgBt.wave}/${RPG_BT.waves.length}`;
}

function rpgBtMove(w) {
  if (w === RPG_BT.waves.length - 1) {
    const u = RPG_BOSS_ULT[rpgBt.boss.id] || RPG_BOSS_ULT.golem;
    return { name: u[0], shot: u[1], color: u[2], fx: "ult" };
  }
  const [name, shot] = rpgBt.moves[w % rpgBt.moves.length];
  const u = RPG_BOSS_ULT[rpgBt.boss.id] || RPG_BOSS_ULT.golem;
  return { name, shot, color: u[2], fx: RPG_MOVE_FX[w % RPG_MOVE_FX.length] };
}

function rpgBtCharge(w) {
  if (!rpgBt) return;
  rpgBt.wave = w + 1;
  rpgBt.move = rpgBtMove(w);
  rpgBtHud();
  const banner = document.getElementById("rpgBtBanner");
  if (banner) {
    banner.className = "rpg-bt-banner";
    banner.innerHTML = `<small>${rpgBt.boss.icon} usou</small>${escapeHtml(rpgBt.move.name.toUpperCase())}!`;
    void banner.offsetWidth;
    banner.classList.add("show");
  }
  const boss = document.getElementById("rpgBtBoss");
  if (boss) { boss.classList.remove("is-charge"); void boss.offsetWidth; boss.classList.add("is-charge"); }
  rpgBtSfx("charge");
  rpgBtSkillFx(rpgBt.move);
}

// ✨ efeito de tela de cada golpe: chuva do projétil, raio cruzando a arena ou redemoinho
function rpgBtSkillFx(move, big = false) {
  const arena = document.getElementById("rpgBtArena");
  if (!arena || rpgBt.reduced) return;
  const fx = document.createElement("div");
  fx.className = `rpg-bt-skill is-${move.fx}`;
  fx.style.setProperty("--mc", move.color);
  const n = big ? 26 : move.fx === "rain" ? 14 : move.fx === "swirl" ? 12 : 6;
  fx.innerHTML = Array.from({ length: n }, (_, i) => {
    const x = Math.round(Math.random() * 100);
    const d = Math.round(Math.random() * 500);
    const a = Math.round((i / n) * 360);
    return `<i style="--x:${x}%;--d:${d}ms;--a:${a}deg;--y:${Math.round(10 + Math.random() * 70)}%">${move.fx === "beam" ? "" : move.shot}</i>`;
  }).join("");
  arena.appendChild(fx);
  rpgBt.timers.push(setTimeout(() => fx.remove(), big ? 2400 : 1300));
  rpgBtSfx(move.fx === "beam" ? "beam" : "whoosh");
}

// ☠️ ULTIMATE: tela escurece, boss cresce e brilha, energia sugando pra ele, nome dourado
function rpgBtUltimate(w) {
  if (!rpgBt) return;
  rpgBt.wave = w + 1;
  rpgBt.move = rpgBtMove(w);
  rpgBtHud();
  const el = document.getElementById("rpgBattle");
  if (el) el.classList.add("is-ult");
  const arena = document.getElementById("rpgBtArena");
  if (arena && !rpgBt.reduced) {
    const suck = document.createElement("div");
    suck.className = "rpg-bt-suck";
    suck.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--d:${(i % 6) * 120}ms"></i>`).join("");
    arena.appendChild(suck);
    rpgBt.timers.push(setTimeout(() => suck.remove(), 2300));
  }
  const banner = document.getElementById("rpgBtBanner");
  if (banner) {
    banner.className = "rpg-bt-banner is-ult";
    banner.innerHTML = `<small>☠️ ULTIMATE ☠️</small>${escapeHtml(rpgBt.move.name.toUpperCase())}!!!`;
    void banner.offsetWidth;
    banner.classList.add("show");
  }
  const boss = document.getElementById("rpgBtBoss");
  if (boss) boss.classList.add("is-ult");
  rpgBtSfx("ultimate");
  rpgBtVibrate([80, 60, 80, 60, 200]);
  rpgBt.timers.push(setTimeout(() => {
    if (!rpgBt || rpgBt.phase !== "fight") return;
    rpgBtSkillFx(rpgBt.move, true);
    if (!rpgBt.reduced) {
      document.body.classList.add("rpg-shake");
      setTimeout(() => document.body.classList.remove("rpg-shake"), 450);
    }
  }, 1700));
}

function rpgBtUltimateEnd() {
  const el = document.getElementById("rpgBattle");
  if (el) el.classList.remove("is-ult");
  const boss = document.getElementById("rpgBtBoss");
  if (boss) boss.classList.remove("is-ult");
}

// Lugar do alvo: longe dos outros alvos vivos (pra dar pra tocar com o dedão)
// v2.35 ⚔️ Zona de combate (Rafa: "meus dedos não têm 20 cm"): os alvos só nascem numa faixa
// no meio da tela, um pouco acima e abaixo do centro, e longe das bordas (na borda o Android
// entende o toque como gesto de voltar). Volta os limites do CENTRO do alvo, em % da arena.
const RPG_BT_ZONE = { top: 30, bottom: 66, side: 88 }; // side = px do centro do alvo até a borda
function rpgBtZone() {
  const arena = document.getElementById("rpgBtArena");
  const w = (arena && arena.clientWidth) || 360;
  const pad = Math.min(30, (RPG_BT_ZONE.side / w) * 100);
  return { x0: pad, x1: 100 - pad, y0: RPG_BT_ZONE.top, y1: RPG_BT_ZONE.bottom };
}

// desenha a zona (a moldura cobre o alvo inteiro, que tem 66 px)
function rpgBtZoneDraw() {
  const arena = document.getElementById("rpgBtArena");
  if (!arena || arena.querySelector(".rpg-bt-zone")) return;
  const z = rpgBtZone();
  const el = document.createElement("div");
  el.className = "rpg-bt-zone";
  el.style.left = `calc(${z.x0}% - 40px)`;
  el.style.right = `calc(${100 - z.x1}% - 40px)`;
  el.style.top = `calc(${z.y0}% - 40px)`;
  el.style.bottom = `calc(${100 - z.y1}% - 40px)`;
  el.innerHTML = '<span>⚔️ ZONA DE COMBATE</span>';
  arena.insertBefore(el, arena.firstChild.nextSibling);
}

function rpgBtSpot() {
  const live = rpgBt.targets.filter((x) => !x.done);
  const z = rpgBtZone();
  let best = null;
  for (let i = 0; i < 14; i++) {
    const x = z.x0 + Math.random() * (z.x1 - z.x0);
    const y = z.y0 + Math.random() * (z.y1 - z.y0);
    const far = live.every((o) => Math.hypot(o.x - x, (o.y - y) * 1.3) > 19);
    best = { x, y };
    if (far) break;
  }
  return best;
}

function rpgBtSpawn(win) {
  if (!rpgBt || rpgBt.phase !== "fight") return;
  const arena = document.getElementById("rpgBtArena");
  if (!arena) return;
  const { x, y } = rpgBtSpot();
  const shot = rpgBt.move ? rpgBt.move.shot : "💥";
  const tg = { id: rpgBt.nextId++, x, y, born: rpgBt.t, win, done: false };
  rpgBt.total += 1;
  // o poder sai do boss e voa até o lugar do alvo
  if (!rpgBt.reduced) {
    const proj = document.createElement("i");
    proj.className = "rpg-bt-proj";
    proj.textContent = shot;
    proj.style.left = "78%";
    proj.style.top = "26%";
    arena.appendChild(proj);
    requestAnimationFrame(() => { proj.style.left = `${x}%`; proj.style.top = `${y}%`; proj.classList.add("go"); });
    setTimeout(() => proj.remove(), 320);
  }
  const el = document.createElement("button");
  el.type = "button";
  el.className = `rpg-bt-target is-crit${rpgBt.move && rpgBt.move.fx === "ult" ? " is-ult" : ""}`;
  el.style.left = `${x}%`;
  el.style.top = `${y}%`;
  el.setAttribute("aria-label", "Tocar no alvo");
  el.innerHTML = `<span class="rpg-bt-ring"></span><span class="rpg-bt-core">${shot}</span>`;
  el.addEventListener("pointerdown", (ev) => { ev.preventDefault(); rpgBtTap(tg); }, { passive: false });
  arena.appendChild(el);
  tg.el = el;
  rpgBt.targets.push(tg);
  rpgBtSfx("pew", rpgBt.move && rpgBt.move.fx === "ult");
}

function rpgBtPop(x, y, text, cls) {
  const arena = document.getElementById("rpgBtArena");
  if (!arena) return;
  const n = document.createElement("span");
  n.className = `rpg-bt-pop ${cls || ""}`;
  n.style.left = `${x}%`;
  n.style.top = `${y}%`;
  n.textContent = text;
  arena.appendChild(n);
  setTimeout(() => n.remove(), 900);
  if (rpgBt.reduced || cls === "is-miss") return;
  for (let i = 0; i < (cls === "is-crit" ? 10 : 6); i++) {
    const s = document.createElement("i");
    const a = Math.random() * Math.PI * 2;
    const d = 26 + Math.random() * 34;
    s.className = "rpg-bt-spk";
    s.style.left = `${x}%`;
    s.style.top = `${y}%`;
    s.style.setProperty("--dx", `${Math.round(Math.cos(a) * d)}px`);
    s.style.setProperty("--dy", `${Math.round(Math.sin(a) * d)}px`);
    s.style.setProperty("--c", cls === "is-crit" ? "#f2c14e" : "#ffffff");
    arena.appendChild(s);
    setTimeout(() => s.remove(), 500);
  }
}

// ⚔️ corte do herói no alvo (X no crítico)
function rpgBtSlash(x, y, crit) {
  const arena = document.getElementById("rpgBtArena");
  if (!arena || rpgBt.reduced) return;
  const sl = document.createElement("i");
  sl.className = `rpg-bt-slash${crit ? " is-crit" : ""}`;
  sl.style.left = `${x}%`;
  sl.style.top = `${y}%`;
  arena.appendChild(sl);
  setTimeout(() => sl.remove(), 380);
}

function rpgBtAnim(id, cls, ms = 380) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

function rpgBtTap(tg) {
  if (!rpgBt || rpgBt.phase !== "fight" || tg.done) return;
  tg.done = true;
  const p = (rpgBt.t - tg.born) / tg.win;
  const crit = p < rpgBt.critFrac;
  rpgBt.combo += 1;
  rpgBt.bestCombo = Math.max(rpgBt.bestCombo, rpgBt.combo);
  rpgBt.hits += 1;
  if (crit) rpgBt.crits += 1;
  const dmg = (crit ? RPG_BT.crit : RPG_BT.dmg) + Math.min(8, Math.floor(rpgBt.combo / 5) * 2);
  rpgBt.bossHp -= dmg;
  // 🛡️ antes da ULTIMATE o boss não cai: segura no osso
  const ult = rpgBt.wave >= RPG_BT.waves.length;
  const floor = Math.round(RPG_BT.bossHp * RPG_BT.lastStand);
  if (!ult && rpgBt.bossHp < floor) {
    rpgBt.bossHp = floor;
    if (!rpgBt.stand) {
      rpgBt.stand = true;
      const bar = document.querySelector(".rpg-bt-hp");
      if (bar) bar.classList.add("is-lock");
      setTimeout(() => rpgBtPop(50, 22, "🛡️ SEGUROU NO OSSO PRA ULTIMATE!", "is-crit"), 300);
    }
  }
  if (ult) { const bar = document.querySelector(".rpg-bt-hp.is-lock"); if (bar) bar.classList.remove("is-lock"); }
  tg.el.classList.add("is-hit");
  setTimeout(() => tg.el && tg.el.remove(), 260);
  rpgBtPop(tg.x, tg.y, crit ? `💥 CRÍTICO −${dmg}` : `−${dmg}`, crit ? "is-crit" : "");
  rpgBtSlash(tg.x, tg.y, crit);
  rpgBtAnim("rpgBtHero", "is-attack");
  rpgBtAnim("rpgBtBoss", "is-hurt");
  rpgBtSfx(crit ? "crit" : "hit");
  if (crit) {
    rpgBtVibrate(25);
    if (!rpgBt.reduced) rpgBtAnim("rpgBattle", "is-flash", 160);
  }
  rpgBtHud();
  if (rpgBt.bossHp <= 0) {
    rpgBt.ko = true;
    rpgBtEnd();
  }
}

function rpgBtMiss(tg) {
  if (!rpgBt || tg.done) return;
  tg.done = true;
  rpgBt.misses += 1;
  rpgBt.combo = 0;
  rpgBt.heroHp -= 1;
  tg.el.classList.add("is-miss");
  setTimeout(() => tg.el && tg.el.remove(), 300);
  // o poder segue até o boneco
  const arena = document.getElementById("rpgBtArena");
  if (arena && !rpgBt.reduced) {
    const proj = document.createElement("i");
    proj.className = "rpg-bt-proj is-bad";
    proj.textContent = tg.el.querySelector(".rpg-bt-core").textContent;
    proj.style.left = `${tg.x}%`;
    proj.style.top = `${tg.y}%`;
    arena.appendChild(proj);
    requestAnimationFrame(() => { proj.style.left = "18%"; proj.style.top = "72%"; proj.classList.add("go"); });
    setTimeout(() => proj.remove(), 320);
  }
  rpgBtPop(18, 58, "AI! −1 ❤️", "is-miss");
  rpgBtAnim("rpgBtHero", "is-hurt", 420);
  rpgBtSfx("hurt");
  rpgBtVibrate([40, 30, 40]);
  if (!rpgBt.reduced) {
    document.body.classList.add("rpg-shake");
    setTimeout(() => document.body.classList.remove("rpg-shake"), 420);
  }
  rpgBtHud();
  if (rpgBt.heroHp <= 0) {
    rpgBt.lost = true;
    rpgBtEnd();
  }
}

function rpgBattleFlee() {
  if (!rpgBt || rpgBt.phase !== "fight") return;
  if (rpgBt.training) {
    rpgLootClose();
    return;
  }
  showPageMessage("Fugir conta como nota C: tu ainda leva 2 itens, mas o loot da semana acaba aqui.", {
    title: "Fugir da luta?", icon: "🏳️", confirm: true, confirmLabel: "Fugir", danger: true,
  }).then((ok) => {
    if (!ok || !rpgBt || rpgBt.phase !== "fight") return;
    rpgBt.lost = true;
    rpgBt.fled = true;
    rpgBtEnd();
  });
}

function rpgBtGrade() {
  const { ko, misses, crits, hits, total, lost } = rpgBt;
  if (lost) return "C";
  if (ko && misses === 0 && crits >= Math.ceil(hits * 0.5)) return "S";
  if (ko) return "A";
  if (total && hits / total >= 0.6) return "B";
  return "C";
}

function rpgBtEnd() {
  if (!rpgBt || rpgBt.phase !== "fight") return;
  rpgBt.phase = "end";
  cancelAnimationFrame(rpgBt.raf);
  // alvo que ainda tava na tela no nocaute não conta (nem acerto, nem erro)
  rpgBt.targets.forEach((tg) => { if (!tg.done) { rpgBt.total -= 1; tg.done = true; if (tg.el) tg.el.remove(); } });
  const grade = rpgBtGrade();
  const perfect = !rpgBt.lost && rpgBt.misses === 0 && rpgBt.hits > 0;
  const items = rpgRollLoot(grade, { perfect, luck: rpgBt.fx.luck, magnet: rpgBt.fx.magnet });
  rpgBt.result = { grade, perfect, items };
  // grava na hora (luta de verdade): se fechar o app no baú, o loot já tá na mochila
  if (!rpgBt.training) rpgLootSave(grade, perfect, items);
  const boss = document.getElementById("rpgBtBoss");
  rpgBtMusicStop();
  rpgBtUltimateEnd();
  if (rpgBt.ko) {
    if (boss) boss.classList.add("is-ko");
    rpgBtExplode();
    rpgBtBig("K.O.!", "is-ko");
    rpgBtSfx("ko");
    rpgBtVibrate([60, 40, 140]);
  } else if (rpgBt.lost) {
    const hero = document.getElementById("rpgBtHero");
    if (hero) hero.classList.add("is-down");
    rpgBtBig(rpgBt.fled ? "FUGIU! 💨" : "NOCAUTEADO 😵", "is-lose");
    rpgBtSfx("lose");
  } else {
    rpgBtBig("TEMPO!", "is-go");
    rpgBtSfx("count", true);
  }
  // 🌀 saída: faixas fecham com VITÓRIA/DERROTA e abrem no baú
  rpgBt.timers.push(setTimeout(() => rpgBtExit(), 1900));
}

// 💥 boss explodindo em pedaços (nocaute)
function rpgBtExplode() {
  const arena = document.getElementById("rpgBtArena");
  if (!arena || rpgBt.reduced) return;
  const u = RPG_BOSS_ULT[rpgBt.boss.id] || RPG_BOSS_ULT.golem;
  const cols = [u[2], "#ffffff", "#f2c14e", "#f85149"];
  const box = document.createElement("div");
  box.className = "rpg-bt-boom";
  box.innerHTML = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
    const d = 60 + Math.random() * 120;
    return `<i style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;--c:${cols[i % cols.length]};--d:${Math.round(Math.random() * 150)}ms"></i>`;
  }).join("");
  arena.appendChild(box);
}

function rpgBtExit() {
  const el = document.getElementById("rpgBattle");
  if (!el || !rpgBt || rpgBt.phase !== "end") return;
  const win = rpgBt.ko || (!rpgBt.lost && rpgBt.total && rpgBt.hits / rpgBt.total >= 0.6);
  const tr = document.createElement("div");
  tr.className = `rpg-bt-trans is-exit${win ? "" : " is-lose"}${rpgBt.reduced ? " is-reduced" : ""}`;
  tr.innerHTML = `${Array.from({ length: 14 }, (_, i) => `<i class="rpg-bt-stripe ${i % 2 ? "is-r" : "is-l"}" style="--i:${i}"></i>`).join("")}
    <div class="rpg-bt-trans-face"><b>${win ? "🏆 VITÓRIA!" : rpgBt.fled ? "💨 FUGIU..." : "😵 DERROTA..."}</b><small>${win ? "Bora abrir o baú!" : "Mas o baú não te abandona."}</small></div>`;
  el.appendChild(tr);
  rpgBtSfx(win ? "fanfare" : "whoosh");
  rpgBt.timers.push(setTimeout(() => { if (rpgBt) rpgLootReward(); el.appendChild(tr); tr.classList.add("is-open"); }, rpgBt.reduced ? 300 : 1500));
  rpgBt.timers.push(setTimeout(() => tr.remove(), rpgBt.reduced ? 700 : 2000));
}

function rpgLootSave(grade, perfect, items) {
  if (!isPlayerDbLoaded) {
    showPageMessage("Não consegui ler o perfil salvo, então o loot não foi guardado. Tenta de novo depois.", { title: "Perfil travado", icon: "🛡️" });
    return;
  }
  const rpg = { ...(playerDb.rpg || {}) };
  const loot = { ...(rpg.loot || {}) };
  // v2.41: 1ª luta = chave "segunda"; extras ganhas com 🔥 desafio = "segunda#2", "#3"...
  const wk = rpgLootWeek({ monday: rpgBt.monday, current: tobaPlayerState ? (rpgData(tobaPlayerState) || {}).current : null });
  if (wk.left <= 0) return; // já usou as lutas dessa semana
  loot[wk.next] = {
    date: rpgBt.today, grade, hits: rpgBt.hits, crits: rpgBt.crits, misses: rpgBt.misses,
    total: rpgBt.total, ko: rpgBt.ko, perfect, items,
  };
  const used = Array.isArray(rpg.used) ? [...rpg.used] : [];
  rpgBt.picked.forEach((id) => used.push({ id, date: rpgBt.today, monday: rpgBt.monday }));
  playerDb.rpg = { ...rpg, loot, used };
  if (savePlayerDb()) tobaSaved();
  rpgCache = null;
}

/* ---------------------------------------------------------------------
 * 🎁 Baú: nota, baú tremendo, abrindo e os itens saindo um a um
 * ------------------------------------------------------------------- */
function rpgLootReward() {
  const el = document.getElementById("rpgBattle");
  if (!el || !rpgBt || !rpgBt.result) return;
  rpgBt.phase = "chest";
  const { grade, perfect, items } = rpgBt.result;
  const g = RPG_GRADE_INFO[grade];
  const fake = rpgBt.training;
  const slots = items.map((id, i) => {
    const it = RPG_ITEM[id];
    return `<div class="rpg-bt-item" data-i="${i}" style="--rc:${RPG_RARITIES[it.rarity].color}">
      <span class="rpg-bt-item-icon">${it.icon}</span>
      <span class="rpg-bt-item-txt"><small>${RPG_RARITIES[it.rarity].name.toUpperCase()}</small><strong>${escapeHtml(it.name)}</strong><span>${escapeHtml(rpgItemFxText(it))}</span></span>
      ${fake ? `<i class="rpg-bt-fake">DE MENTIRINHA 🤡</i>` : ""}
    </div>`;
  });
  if (items.length < 3) slots.push(`<div class="rpg-bt-item is-locked" data-i="${items.length}"><span class="rpg-bt-item-icon">🔒</span><span class="rpg-bt-item-txt"><small>3º ITEM</small><strong>Combo perfeito</strong><span>Não deixa nenhum alvo passar que ele sai.</span></span></div>`);
  el.innerHTML = `
    <div class="rpg-bt-reward">
      ${fake ? `<div class="rpg-bt-fakebar">🥊 TREINO · LOOT DE MENTIRINHA 🤡</div>` : ""}
      <div class="rpg-bt-grade" style="--gc:${g.color}"><small>NOTA</small><b>${grade}</b></div>
      <p class="rpg-bt-gline">${escapeHtml(g.line)}</p>
      <div class="rpg-bt-stats">
        <span><b>${rpgBt.hits}/${rpgBt.total}</b>acertos</span>
        <span><b>${rpgBt.crits}</b>💥 críticos</span>
        <span><b>×${rpgBt.bestCombo}</b>maior combo</span>
        <span><b>${rpgBt.ko ? "SIM" : "não"}</b>nocaute</span>
      </div>
      <div class="rpg-bt-chestbox" id="rpgBtChest">
        <div class="rpg-bt-rays"></div>
        ${rpgChestSvg(false, "rpg-bt-chest")}
      </div>
      <div class="rpg-bt-items">${slots.join("")}</div>
      <div class="rpg-bt-after" id="rpgBtAfter">
        ${fake
          ? `<p class="rpg-note">Nada disso foi pra mochila. Era só zoeira. 🤡</p>
             <button type="button" class="rpg-btn rpg-bt-go" data-click="rpgLootAgain">🥊 Treinar de novo</button>`
          : `<p class="rpg-note">${perfect ? "COMBO PERFEITO! 3 itens! 🎯" : "Guardado na 🎒 Mochila."} Segunda tem baú novo.</p>`}
        <button type="button" class="rpg-btn rpg-bt-back" data-click="rpgLootFinish">${fake ? "Sair" : "Ver a mochila 🎒"}</button>
      </div>
    </div>`;
  const chest = document.getElementById("rpgBtChest");
  const reduced = rpgBt.reduced;
  const step = (ms, fn) => rpgBt.timers.push(setTimeout(() => { if (rpgBt && rpgBt.phase === "chest") fn(); }, reduced ? Math.min(ms, 300) : ms));
  // treme, treme, treme... abre!
  [500, 900, 1300].forEach((ms) => step(ms, () => { rpgBtAnim("rpgBtChest", "is-shake", 300); rpgBtSfx("shake"); }));
  step(1750, () => {
    chest.innerHTML = `<div class="rpg-bt-rays on"></div>${rpgChestSvg(true, "rpg-bt-chest is-open")}`;
    chest.classList.add("is-open");
    rpgBtSfx("open");
    rpgBtVibrate(40);
  });
  const all = [...el.querySelectorAll(".rpg-bt-item")];
  all.forEach((node, i) => step(2250 + i * 750, () => {
    node.classList.add("show");
    const id = items[i];
    if (id) {
      rpgBtSfx("item", RPG_ITEM[id].rarity);
      if (RPG_ITEM[id].rarity === "lendario") { node.classList.add("is-legend"); rpgBtVibrate([30, 30, 30, 30, 90]); }
    }
  }));
  step(2250 + all.length * 750, () => {
    const after = document.getElementById("rpgBtAfter");
    if (after) after.classList.add("show");
  });
}

function rpgLootAgain() {
  rpgLootOpen(true);
}

function rpgLootFinish() {
  const training = rpgBt && rpgBt.training;
  rpgLootClose();
  if (!training) {
    rpgTab = "mochila";
    tobaPlayerCheck({ silent: false });
    if (tobaPlayerState) renderRpg(tobaPlayerState);
  }
}

document.addEventListener("visibilitychange", () => {
  if (!rpgBt) return;
  if (document.hidden) rpgBtMusicStop();
  else if (rpgBt.phase === "intro" || rpgBt.phase === "fight") rpgBtMusicStart();
  if (!document.hidden && rpgBt.phase === "fight") rpgBt.last = performance.now();
});

tobaActions({
  rpgLootOpen: (el) => rpgLootOpen(el && el.dataset && el.dataset.mode === "treino"),
  rpgLootPick: (el) => rpgLootPick(el),
  rpgLootClose: () => rpgLootClose(),
  rpgBattleStart: () => rpgBattleStart(),
  rpgBattleFlee: () => rpgBattleFlee(),
  rpgLootAgain: () => rpgLootAgain(),
  rpgLootFinish: () => rpgLootFinish(),
});
