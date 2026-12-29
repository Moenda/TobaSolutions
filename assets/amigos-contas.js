/* =====================================================================
 * Toba dos amigos · contas puras (v3.24)
 * Corrida do mês, placar do duelo, o que falta pra virar uma coroa e as
 * novidades da tropa. Só lê vitrines (a minha e as dos amigos): não grava e
 * não mexe na tela. Depende de toba-common, toba-player e toba-social.
 * Vitrine de amigo é dado de fora: número passa por Number, data por checagem.
 * ===================================================================== */
const AM_RACES = [
  { id: "mes", tab: "XP do mês", key: "monthXp", section: "base", month: true, one: "XP", many: "XP" },
  { id: "treinos", tab: "Treinos", key: "monthWorkouts", section: "treinos", month: true, one: "treino", many: "treinos" },
  { id: "streak", tab: "Streak", key: "streak", section: "treinos", one: "dia", many: "dias" },
  { id: "vida", tab: "Vida toda", key: "xp", section: "base", one: "XP", many: "XP" },
];

// Duelo por módulo (v1.62): cada app do Toba com o emoji dele na frente.
const AM_DUEL_MODULES = [
  { id: "fit", icon: "🏋️", name: "Toba Fit", sections: ["treinos"], heat: true }, // v2.17: treinos saíram do Health
  { id: "perfil", icon: "🎮", name: "Toba Perfil", sections: ["base"] },
  { id: "routine", icon: "⚡", name: "Toba Routine", sections: ["rotina"] },
  { id: "kitchen", icon: "🍳", name: "Toba Kitchen", sections: ["cozinha"] },
  { id: "racing", icon: "🏁", name: "Toba Racing", sections: ["racing"] },
  { id: "tourism", icon: "🌎", name: "Toba Tourism", sections: ["places"] },
  { id: "health", icon: "🫀", name: "Toba Health", sections: ["peso"] },
];
const AM_MONTH_KEYS = ["monthXp", "monthWorkouts"]; // valem só no mês em que a vitrine subiu
const AM_STREAK_DAYS = 8; // streak de quem não abre o Toba há mais que isso já pode ter quebrado
const AM_NOT_CHASE = ["level", "xp", "trophies", "streakBest", "routineBestSeq"]; // saem de outra coisa ou demoram: não são "falta pouco"

// v2.83: o que vem da vitrine do amigo é texto de fora. Data só passa se for data.
function amCleanDate(value) {
  const found = typeof value === "string" ? value.match(/^\d{4}-\d{2}-\d{2}/) : null;
  return found ? found[0] : "";
}

const amUpdatedDay = (v) => (Number(v && v.updatedAt) > 0 ? toIsoDate(new Date(Number(v.updatedAt))) : "");

/* Número de uma vitrine pra comparar: { value } ou { why }.
 * why: "escondido" (não mostra esse app), "mes" (a vitrine é de outro mês),
 * "velho" (streak de quem sumiu) ou "falta" (versão antiga, sem o número). */
function amStatOf(v, key, section, today) {
  if (!v.isMe && section !== "base" && !(v.show || {})[section]) return { value: null, why: "escondido" };
  const day = v.isMe ? today : amUpdatedDay(v);
  if (AM_MONTH_KEYS.includes(key) && day.slice(0, 7) !== today.slice(0, 7)) return { value: null, why: "mes" };
  if (key === "streak" && (!day || tobaAddDays(day, AM_STREAK_DAYS) < today)) return { value: null, why: "velho" };
  const raw = key === "xp" ? v.xp : (v.stats || {})[key];
  const value = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(value) ? { value: Math.max(0, value), why: "" } : { value: null, why: "falta" };
}

/* A corrida: `runners` = [{ uid, v }] (eu com v.isMe). Quem não tem número fica
 * no fim, sem posição. Empate divide a posição. */
function calcAmRace(runners, raceId, today) {
  const race = AM_RACES.find((r) => r.id === raceId) || AM_RACES[0];
  const lanes = runners.map(({ uid, v }) => ({ uid, v, me: Boolean(v.isMe), ...amStatOf(v, race.key, race.section, today) }))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || Number(b.me) - Number(a.me));
  const top = Math.max(0, ...lanes.map((l) => l.value || 0));
  const placed = lanes.filter((l) => l.value !== null);
  lanes.forEach((lane) => {
    lane.at = lane.value !== null && top ? lane.value / top : 0;
    lane.place = lane.value === null ? 0 : 1 + placed.filter((o) => o.value > lane.value).length;
  });
  const me = lanes.find((l) => l.me) || null;
  const ahead = me && me.value !== null ? placed.filter((l) => l.value > me.value).pop() || null : null;
  const behind = me && me.value !== null ? placed.find((l) => !l.me && l.value <= me.value) || null : null;
  return { race, lanes, top, me, ahead, behind, running: placed.length };
}

/* Placar do duelo. Cada número vale uma coroa pra quem tem mais; o peso não vale. */
function calcAmDuel(mine, v, today) {
  let me = 0;
  let him = 0;
  const modules = AM_DUEL_MODULES.map((mod) => {
    const hidden = mod.sections[0] !== "base" && !(v.show || {})[mod.sections[0]];
    const rows = SOCIAL_STATS.filter((s) => mod.sections.includes(s.section)).map((s) => {
      const a = amStatOf(mine, s.key, s.section, today);
      const b = amStatOf(v, s.key, s.section, today);
      const counts = !s.noCrown && a.value !== null && b.value !== null;
      const win = !counts || a.value === b.value ? "" : a.value > b.value ? "me" : "him";
      return { stat: s, a: a.value, b: b.value, why: b.why, win };
    }).filter((r) => r.stat.key !== "peso" || (r.a !== null && r.b !== null)); // peso só com os dois à mostra
    const score = { me: rows.filter((r) => r.win === "me").length, him: rows.filter((r) => r.win === "him").length };
    me += score.me;
    him += score.him;
    return { ...mod, hidden, rows, ...score };
  }).filter((mod) => mod.rows.length);
  return { me, him, modules, chase: calcAmChase(modules) };
}

// As coroas mais perto de virar: onde o amigo ganha por pouco
function calcAmChase(modules, max = 3) {
  return modules.flatMap((m) => (m.hidden ? [] : m.rows))
    .filter((r) => r.win === "him" && !AM_NOT_CHASE.includes(r.stat.key))
    .map((r) => {
      const step = r.stat.dec ? 0.1 : 1;
      return { stat: r.stat, need: Math.round((r.b - r.a + step) * 10) / 10, close: r.a / r.b };
    })
    .sort((x, y) => y.close - x.close || x.need - y.need)
    .slice(0, max);
}

// Troféus que os amigos pegaram nos últimos dias, juntos por amigo e dia
function calcAmNews(friends, today, days = 14) {
  const from = tobaAddDays(today, -days);
  const known = new Map(PLAYER_ACHIEVEMENTS.map((a) => [a.id, a]));
  return friends.flatMap((f) => {
    const byDay = {};
    Object.entries((f.vitrine && f.vitrine.ach) || {}).forEach(([id, raw]) => {
      const date = amCleanDate(raw);
      if (known.has(id) && date >= from && date <= today) (byDay[date] = byDay[date] || []).push(known.get(id));
    });
    return Object.entries(byDay).map(([date, items]) => ({ uid: f.uid, v: f.vitrine, date, items }));
  }).sort((a, b) => b.date.localeCompare(a.date) || b.items.length - a.items.length);
}
