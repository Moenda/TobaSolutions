/* =====================================================================
 * Toba Health · 👿 Boss do Sono (v3.25) · contas puras da tela
 * Só leitura, em cima do que calcSleepBoss() (health-metrics.js) já devolve. Nada daqui vai pro banco.
 * Testes: testes/boss-sono.test.js. Vai depois do health-metrics.js e antes do boss-sono.js.
 * ===================================================================== */

// Noites que ainda dá pra lutar neste nível, contando a de hoje (de madrugada "hoje" ainda é a noite de ontem pra hoje)
function calcBossNightsLeft(boss) {
  return boss.current.nights.filter((x) => x.date >= boss.tonight && !x.night).length;
}

/* Em que hora da noite a pessoa está: { phase: "day" | "phone" | "bed", phoneAt, bedAt, wakeAt, late, left, still }
 * phone = já é pra largar o celular; bed = passou da hora de deitar. still = golpe que ainda dá pra tirar. */
function calcBossNow(boss, now) {
  const target = boss.current.target;
  const bedAt = sleepBossAt(boss.tonight, target);
  const phoneAt = bedAt - SLEEP_BOSS_PHONE_WIN * 60000;
  const wake = Number(boss.plan.wake) || 0;
  const late = Math.floor((now - bedAt) / 60000);
  return {
    phase: now < phoneAt ? "day" : now < bedAt ? "phone" : "bed",
    phoneAt, bedAt, late,
    left: Math.max(0, Math.ceil((bedAt - now) / 60000)),
    wakeAt: wake ? sleepBossAt(boss.tonight, wake) : 0,
    still: late < SLEEP_BOSS_GRACE ? "full" : late < SLEEP_BOSS_SCRATCH ? "scratch" : "gone",
  };
}

// Quantos golpes faltam: { crits, beds, nights, can } (crítico = 20, só deitar na hora = 10)
function calcBossBlows(boss) {
  const left = boss.current.left, nights = calcBossNightsLeft(boss);
  return { left, nights, crits: Math.ceil(left / 20), beds: Math.ceil(left / 10), can: Math.ceil(left / 20) <= nights };
}

/* O nível acabou de virar e ainda não teve luta nova: { won, form, left, measured, target, diff } do nível que passou.
 * diff = minutos que a hora de deitar adiantou (negativo = ficou mais tarde). */
function calcBossNews(boss) {
  const w = boss.current;
  if (!w || w.measured) return null;
  const mine = boss.weeks.filter((x) => x.run === boss.run);
  const prev = mine[mine.indexOf(w) - 1];
  return prev ? { won: prev.won, defend: prev.defend, form: prev.form, left: prev.left, measured: prev.measured, target: w.target, diff: prev.target - w.target } : null;
}

/* A escada até o trono, um degrau por nível: [{ level, target, state: "won" | "now" | "next", form, final, weeks, start }]
 * weeks = tentativas daquele nível; start = quando chega nele se vencer tudo daqui pra frente. */
function calcBossRoad(boss) {
  const w = boss.current;
  if (!w) return [];
  const steps = [];
  boss.weeks.filter((x) => x.run === boss.run && !x.defend).forEach((x) => {
    const last = steps[steps.length - 1];
    if (last && last.level === x.level) { last.weeks.push(x); last.target = x.target; last.form = x.form; last.final = x.final; }
    else steps.push({ level: x.level, target: x.target, form: x.form, final: x.final, weeks: [x], start: x.start });
  });
  steps.forEach((s) => { s.state = s.weeks.some((x) => x.won) ? "won" : "now"; });
  if (!w.defend) {
    const p = boss.next || boss.plan;
    const step = Number(p.step) > 0 ? Number(p.step) : SLEEP_BOSS_STEP;
    calcSleepBossPlan({ from: w.target, goal: Number(p.goal), wake: 0, step }, watchMetricAddDays(w.end, 1)).forEach((x) => {
      const level = w.level + x.level, final = x.target === Number(p.goal);
      steps.push({ level, target: x.target, state: "next", final, weeks: [], start: x.start, form: final ? SLEEP_BOSS_FINAL : SLEEP_BOSS_FORMS[(level - 1) % SLEEP_BOSS_FORMS.length] });
    });
  }
  return steps;
}

// Escada de um treino que ainda nem começou (passo 3)
function calcBossPlanRoad(plan) {
  return plan.map((x, i) => ({ level: x.level, target: x.target, state: "next", final: i === plan.length - 1, weeks: [], start: x.start, form: i === plan.length - 1 ? SLEEP_BOSS_FINAL : SLEEP_BOSS_FORMS[i % SLEEP_BOSS_FORMS.length] }));
}

// Apps que comeram o sono, da hora do 📵 até dormir. nights = [{ date, target }] -> [{ pkg, sec, n (noites) }]
function calcBossThieves(healthData, nights) {
  const sum = {};
  nights.forEach(({ date, target }) => {
    const sl = sleepBossSleep(healthData, date);
    if (!sl) return;
    const win = SLEEP_BOSS_PHONE_WIN * 60000;
    const spy = calcSleepBossPhone(healthData, Math.min(sleepBossAt(date, target), sl.start) - win, sl.start);
    if (spy) spy.apps.forEach((a) => { const s = sum[a.pkg] || (sum[a.pkg] = { pkg: a.pkg, sec: 0, n: 0 }); s.sec += a.sec; s.n++; });
  });
  return Object.values(sum).filter((x) => x.sec >= 60).sort((a, b) => b.sec - a.sec);
}

// Sono por noite: 14 dias antes da campanha x as últimas 7 noites dela. null = pouca noite medida
function calcBossGain(healthData, boss) {
  const avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const before = [];
  for (let i = 1; i <= 14; i++) { const s = sleepBossSleep(healthData, watchMetricAddDays(boss.run.start, -i)); if (s) before.push(s.min); }
  const after = boss.weeks.filter((x) => x.run === boss.run).flatMap((x) => x.nights).filter((x) => x.night).slice(-7).map((x) => x.night.min);
  return before.length >= 3 && after.length >= 3 ? Math.round(avg(after) - avg(before)) : null;
}

/* Recomeçar: encerra a campanha viva na noite de ontem. A que nem teve a 1ª noite some; as outras ficam
 * no histórico pra sempre (XP e troféus saem delas). */
function bossCloseRuns(runs, tonight) {
  return (Array.isArray(runs) ? runs : []).filter((r) => r && (r.end || r.start < tonight)).map((r) => (r.end ? r : { ...r, end: watchMetricAddDays(tonight, -1) }));
}
