/* =====================================================================
 * 🗡️ Toba RPG (v2.23) · pixel art 16-bit ORIGINAL, feito em código
 * Cada sprite é uma grade de letras (uma letra = uma cor da paleta, "." =
 * transparente) virando SVG de <rect>. Sem imagem, sem arquivo, nada no banco.
 * Só da página Toba-Perfil.html (antes do perfil-rpg.js).
 * ===================================================================== */

const RPG_INK = "#14121f"; // contorno

// Herói: 18 × 22. Letras: K contorno, S pele, s pele sombra, H cabelo, h cabelo sombra,
// E olho, A armadura, a sombra, G detalhe dourado, b cinto, P calça, B bota, M boca
const RPG_HERO_BASE = [
  "..................",
  "......KKKKKK......",
  ".....KHHHHHHK.....",
  "....KHHhHHHHHK....",
  "....KHHHHHHHhK....",
  "....KHSSSSSSHK....",
  "....KSSESSESSK....",
  "....KSSSSSSSSK....",
  "....KsSSMMSSsK....",
  ".....KsSSSSsK.....",
  "....KKKAAAAKKK....",
  "...KSAAAAaAAAASK..",
  "...KSKAAGGAAKKSK..",
  "...KSKAaAAaAK.SK..",
  "...KsKAAAAAAK.sK..",
  "....KKbbbGbbKKK...",
  ".....KPPPPPPK.....",
  ".....KPPKKPPK.....",
  ".....KPPK.KPPK....",
  "....KBBBK.KBBBK...",
  "....KKKKK.KKKKK...",
  "..................",
];

// Arma/acessório de cada classe por cima do herói (mesmo tamanho; "." = não pinta)
const RPG_HERO_GEAR = {
  forca: [ // 🪓 machadão
    "...............WW.",
    "..............WWWK",
    ".............WWWwK",
    "..............WWwK",
    "...............dK.",
    "...............d..",
    "...............d..",
    "...............d..",
    "...............d..",
    "...............d..",
    "...............d..",
    "...............d..",
    "...............d..",
    "..............Sd..",
    "...............d..",
  ],
  vigor: [ // 🏹 arco + capuz
    "......KKKKKK......",
    ".....KCCCCCCK.....",
    "....KCCCCCCCCK....",
    "....KCcCCCCcCK....",
    "....KC......CK....",
    ".d................",
    ".dK...............",
    "..dK..............",
    "..d.K.............",
    "..d..K............",
    "..d...K...........",
    "..d..K............",
    "..d.K.............",
    "..dK..............",
    ".dK...............",
    ".d................",
  ],
  sabedoria: [ // 🔮 chapéu de mago + cajado com orbe
    "........KK......OO",
    ".......KCCK....OOoO",
    "......KCCGCK...OooO",
    ".....KCCCCCCK...OO.",
    "...KKCCCCCCCCKK.d..",
    "....KK......KK..d..",
    "................d..",
    "................d..",
    "................d..",
    "................d..",
    "................d..",
    "................d..",
    "................d..",
    "...............Sd..",
    "................d..",
    "................d..",
    "................d..",
  ],
  ouro: [ // 💰 saco de moedas + moedinha
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "...............GG.",
    "..............GggG",
    "...............GG.",
    "..KK..............",
    ".KbbK.............",
    "KbGbbK............",
    "KbbbbK............",
    ".KKKK.............",
  ],
  paladino: [ // 🛡️ escudo + espada
    "................W.",
    "................W.",
    "...............WWw",
    "...............WWw",
    "...............WWw",
    "...............WWw",
    "...............WWw",
    "...............WWw",
    "...............WWw",
    "..............GGGG",
    "................d.",
    "KKKKK...........d.",
    "KWWWK.........S.d.",
    "KWGWK.............",
    "KWGWK.............",
    "KWWWK.............",
    ".KWK..............",
    "..K...............",
  ],
  aldeao: [ // 🧹 vassoura
    "..................",
    "..................",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "................d.",
    "...............Sd.",
    "................d.",
    "...............YYY",
    "..............YYYY",
    "..............YyYy",
    "..............Y.Y.",
  ],
};

// Paleta do herói por classe
const RPG_HERO_COLORS = {
  forca: { H: "#e0662c", h: "#a8431b", A: "#a8392b", a: "#6e2219", C: "#6e2219", c: "#4a1610" },
  vigor: { H: "#7a4b2a", h: "#55331c", A: "#3f8f4f", a: "#2a6236", C: "#2f6e3c", c: "#1e4a28" },
  sabedoria: { H: "#c9c9d6", h: "#8f8fa3", A: "#6b4bc4", a: "#45308a", C: "#5a3db0", c: "#3a2775" },
  ouro: { H: "#2b2b3a", h: "#16161f", A: "#b07a2a", a: "#7a521a", C: "#7a521a", c: "#4f3410" },
  paladino: { H: "#f2c14e", h: "#b88a26", A: "#9fb3c8", a: "#64788f", C: "#3d6fb6", c: "#264a7d" },
  aldeao: { H: "#7a4b2a", h: "#55331c", A: "#a89070", a: "#77654c", C: "#77654c", c: "#4f4232" },
};
const RPG_HERO_FIXED = {
  K: RPG_INK, S: "#f4c08a", s: "#c98a5a", E: RPG_INK, M: "#a04a3a", G: "#f2c14e", g: "#b88a26",
  b: "#6b4320", P: "#3d4a6b", B: "#4a2f1c", W: "#dfe7f0", w: "#8796a8", d: "#7a4b2a",
  O: "#9be7ff", o: "#3fb8e8", Y: "#d9b44a", y: "#a8862b",
};

// Bosses: 20 × 18
const RPG_BOSS_ART = {
  golem: {
    pal: { K: RPG_INK, R: "#8a8f99", r: "#5c6069", L: "#b4bac4", E: "#5cf2ff", e: "#1fa7c4", M: "#3a3d44", Y: "#f2c14e" },
    grid: [
      "....................",
      "......KKKKKKKK......",
      ".....KLLRRRRRRK.....",
      "....KLRRRRRrRRRK....",
      "....KRREERREERRK....",
      "....KRReeRReeRRK....",
      "....KRRRRMMRRRRK....",
      "..KKKRRMMYYMMRRKKK..",
      ".KLRRKKRRRRRRKKRRrK.",
      "KLRRRRKRRrrRRKRRRRrK",
      "KRRrRRKRRRRRRKRRrRRK",
      "KRRRRRKRrRRRRKRRRRRK",
      ".KrrrKKRRRRrRKKrrrK.",
      "..KKK.KRRKKRRK.KKK..",
      "......KRRK.KRRK.....",
      ".....KLRRK.KRRrK....",
      ".....KKKKK.KKKKK....",
      "....................",
    ],
  },
  dragao: {
    pal: { K: RPG_INK, G: "#4caf50", g: "#2e7d32", L: "#a5d66b", W: "#f4f4f4", E: "#ffd54a", R: "#ff6b3d", r: "#ffb13d", P: "#8e5bd8" },
    grid: [
      "....................",
      "..KK..........KK....",
      ".KPPK........KPPK...",
      ".KPGGKKKKKKKKGGPK...",
      "..KGGGGGGGGGGGGK....",
      "..KGGEGGGGGGEGGK....",
      "..KGGKGGGGGGKGGK....",
      "..KGGGGGGGGGGGGKRr..",
      "...KGWKWKKWKWGKRrRr.",
      "...KGGGGGGGGGGK.rR..",
      "..KKLLLGGGGLLLKK....",
      ".KGKLLLLGGLLLLKGK...",
      "KGGKLLLLGGLLLLKGGK..",
      "KgGKKLLLLLLLLKKGgK..",
      ".KK.KGGGKKGGGK.KK.KK",
      "....KGGK..KGGK..KGGK",
      "...KgGGK..KGGgKKgGK.",
      "...KKKKK..KKKKKKKK..",
    ],
  },
  kraken: {
    pal: { K: RPG_INK, P: "#b04fd0", p: "#7a2f99", L: "#e08ff2", E: "#ffffff", e: RPG_INK, S: "#ffd1f2", C: "#6b4320", c: "#9a6a3a" },
    grid: [
      "........KKKK........",
      "......KKPPPPKK......",
      ".....KPLLPPPPPK.....",
      "....KPLPPPPPPPPK....",
      "....KPPEEPPEEPPK....",
      "....KPPEePPEePPK....",
      "....KPPPPPPPPPPK....",
      ".....KPPPSSPPPK.....",
      "..KK.KPPPPPPPPK.KK..",
      ".KPK.KPpPPPPpPK.KPK.",
      "KPK.KPPKPPPPKPPK.KPK",
      "KPK.KPKKPKKPKKPK.KPK",
      "KPPKPK.KPKKPK.KPKPPK",
      ".KPPK.KPK..KPK.KPPK.",
      "..KK..KPK..KPK..KK..",
      "CCCCCCKPPKKPPKCCCCCC",
      "cCcCcCCKKCCKKCCcCcCc",
      "CCCCCCCCCCCCCCCCCCCC",
    ],
  },
  lich: {
    pal: { K: RPG_INK, B: "#f1ecdc", b: "#bdb59c", E: "#7cff6b", P: "#5b2a86", p: "#3a1a58", G: "#f2c14e", Z: "#9be7ff" },
    grid: [
      "....G..G..G.........",
      "....GGGGGGG.....ZZZ.",
      "....KKKKKKKK...Z.Z..",
      "...KBBBBBBBBK...ZZZ.",
      "...KBBBBBBBBK...Z...",
      "...KBKKBBKKBK..ZZZ..",
      "...KBKEBBKEBK.......",
      "...KBBBBKBBBK.......",
      "....KBKBKBKBK.......",
      ".....KBBBBBK........",
      "...KKPPKKKPPKK......",
      "..KPPPPPPPPPPPK.....",
      ".KPPKPPPGPPPKPPK....",
      ".KBKKPPPGPPPKKBK....",
      "..K.KPPPPPPPPK.K....",
      "....KPpPPPPpPK......",
      "...KPPpPPPPpPPK.....",
      "...KKKKKKKKKKKK.....",
    ],
  },
  hidra: {
    pal: { K: RPG_INK, G: "#2fbf8f", g: "#1c7f5e", L: "#9cf2c9", E: "#ff3d3d", T: "#ff5c8a", W: "#ffffff" },
    grid: [
      "..KKK....KKK....KKK.",
      ".KGEGK..KGEGK..KGEGK",
      ".KGGGKT.KGGGKT.KGGGK",
      "..KGK.T..KGK.T..KGK.",
      "..KGK....KGK....KGK.",
      "...KGK...KGK...KGK..",
      "....KGK..KGK..KGK...",
      ".....KGKKKGKKKGK....",
      "......KGGGGGGGK.....",
      ".....KGLLLLLLLGK....",
      "....KGLLLLLLLLLGK...",
      "...KGGLLLLLLLLLGGK..",
      "...KGGGLLLLLLLGGGK..",
      "....KgGGGGGGGGGgK...",
      "....KGGKKGGGKKGGK...",
      "...KgGK.KGGK.KGgKK..",
      "...KKKK.KKKK.KKKgGK.",
      ".................KK.",
    ],
  },
  goblin: {
    pal: { K: RPG_INK, G: "#7cc142", g: "#4f8a24", E: "#ffde3d", T: "#ffffff", B: "#5a3a7a", b: "#3a2450", Y: "#f2c14e", y: "#b88a26", C: "#32bcad" },
    grid: [
      "....................",
      ".KK..............KK.",
      ".KGK....KKKK....KGK.",
      "..KGKKKKGGGGKKKKGK..",
      "...KGGGGGGGGGGGGK...",
      "....KGEKGGGGKEGK....",
      "....KGGGGGGGGGGK....",
      "....KGKTKTKTKTGK....",
      ".....KGGGGGGGGK.....",
      "...KKKBBBBBBBBKKK...",
      "..KGKBBBYYYYBBBKGK..",
      "..KGKBBYCCCCYBBKGK..",
      "..KGKBBYCYYCYBBKYYK.",
      "...KKBBYCCCCYBBKYyK.",
      ".....KBBYYYYBBK.KK..",
      ".....KbbKKKKbbK.....",
      "....KGGK....KGGK....",
      "....KKKK....KKKK....",
    ],
  },
};

// Grade -> <rect>s (junta as letras iguais lado a lado numa tira só)
function rpgGridRects(grid, palette, ox = 0, oy = 0) {
  let out = "";
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const color = palette[ch];
      if (ch === "." || !color) { x += 1; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run += 1;
      out += `<rect x="${x + ox}" y="${y + oy}" width="${run}" height="1" fill="${color}"/>`;
      x += run;
    }
  });
  return out;
}

function rpgSvg(w, h, inner, cls = "") {
  return `<svg class="rpg-px ${cls}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${inner}</svg>`;
}

// Boneco do jogador conforme a classe
function rpgHeroSvg(classId, cls = "") {
  const colors = { ...RPG_HERO_FIXED, ...(RPG_HERO_COLORS[classId] || RPG_HERO_COLORS.aldeao) };
  const shadow = `<rect x="4" y="21" width="10" height="1" fill="rgba(0,0,0,0.35)"/>`;
  let base = RPG_HERO_BASE;
  // capuz/chapéu cobrem o cabelo: tira o topo do cabelo antes de pintar por cima
  return rpgSvg(18, 22, shadow + rpgGridRects(base, colors) + rpgGridRects(RPG_HERO_GEAR[classId] || [], colors), cls);
}

// ✨ v2.25: versão DOURADA (cada cor vira um tom de ouro pela claridade; contorno fica)
const RPG_GOLD_RAMP = ["#4a2f00", "#7a5200", "#a8761a", "#d9a42e", "#f2c14e", "#ffe08a", "#fff6cf"];
function rpgGoldPalette(pal) {
  const out = {};
  Object.keys(pal).forEach((k) => {
    const c = pal[k];
    if (c === RPG_INK || !/^#[0-9a-f]{6}$/i.test(c)) { out[k] = c; return; }
    const n = parseInt(c.slice(1), 16);
    const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    out[k] = RPG_GOLD_RAMP[Math.min(RPG_GOLD_RAMP.length - 1, Math.floor(lum * RPG_GOLD_RAMP.length))];
  });
  return out;
}

// golden: true/"gold" = ✨ paleta dourada; "rgb" = dourada + classe is-rgb (pisca arco-íris no CSS)
function rpgBossSvg(bossId, cls = "", golden = false) {
  const art = RPG_BOSS_ART[bossId];
  if (!art) return "";
  const rgb = golden === "rgb";
  return rpgSvg(20, 18, rpgGridRects(art.grid, golden ? rpgGoldPalette(art.pal) : art.pal), `${cls}${rgb ? " is-rgb" : ""}`.trim());
}

// Lápide pixel do Cemitério
function rpgTombSvg() {
  const pal = { K: RPG_INK, S: "#8a8f99", s: "#5c6069", L: "#b4bac4", G: "#3f8f4f", g: "#2a6236", T: "#14121f" };
  return rpgSvg(12, 12, rpgGridRects([
    "...KKKKKK...",
    "..KLSSSSSK..",
    ".KLSSTSSSsK.",
    ".KSSTTTSSsK.",
    ".KSSSTSSSsK.",
    ".KSSSTSSSsK.",
    ".KSSSSSSSsK.",
    ".KSTTTTTSsK.",
    ".KSSSSSSSsK.",
    ".KsssssssssK",
    "GGgGGGGGgGGG",
    "gGGGgGGGGgGg",
  ], pal), "rpg-tomb");
}
