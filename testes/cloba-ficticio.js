/* Bancos INVENTADOS pro 🔮 Pergunte ao Cloba (testes e olhada na tela). Nada aqui é de gente de verdade.
 * De propósito: dorme mais = km/l maior; mais celular = menos sono; peso descendo 0,35 kg por semana. */
function dia(iso, n) { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function bancos(hoje = "2027-03-18", dias = 120) {
  const H = 3600000;
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ms = (iso, h) => new Date(`${iso}T00:00:00`).getTime() + h * H;
  const health = { age: 30, height: 178, gender: "Masculino", weighIns: [], workouts: [], strengthRoutines: [], exerciseSettings: {}, watch: { v: 1, goals: { sleepMin: 450, steps: 8000 }, days: {} }, screen: { v: 1, goal: 180, apps: { "com.video": { n: "VideoTok" }, "com.papo": { n: "PapoZap" } }, days: {} } };
  const diet = { version: 1, goal: { kcal: 2100, p: 150, fat: 15 }, plan: { slots: [{ id: "s-1", time: "12:00", name: "Almoço", days: [0, 1, 2, 3, 4, 5, 6], place: "casa", items: [{ ref: "f:arroz", qty: 200, m: "g" }] }, { id: "s-2", time: "20:00", name: "Janta", days: [0, 1, 2, 3, 4, 5, 6], place: "casa", items: [{ ref: "f:arroz", qty: 150, m: "g" }] }], start: null, prev: null }, picks: {}, dishes: [], foods: [], spoons: {}, labels: {}, log: [], days: {} };
  const bank = { version: 29, config: { startDate: dia(hoje, -dias), fixedExpenses: [{ id: "1", name: "Aluguel", amount: 1200, category: "moradia" }] }, months: { [hoje.slice(0, 7)]: { dailyBudget: 160 } }, transactions: [], installments: [{ id: "9", description: "Cadeira", totalAmount: 900, totalInstallments: 6, startDate: dia(hoje, -60), category: "casa" }],
    investmentFunds: [{ id: "f1", name: "CDB do Cloba", isCofrinho: false, deposits: [{ id: "d", date: dia(hoje, -200), amount: 5000 }], withdrawals: [], balanceLogs: [{ id: "b", date: dia(hoje, -5), amount: 5300 }] }, { id: "f2", name: "Viagem", isCofrinho: true, deposits: [{ id: "e", date: dia(hoje, -50), amount: 800 }], withdrawals: [], balanceLogs: [] }], splitterGroups: [] };
  const racing = { version: 1, car: { name: "Carango", tank: 45 }, fuelings: [] };
  const drive = { version: 1, favorites: [], recent: [], trips: [] };
  const routine = { version: 1, tasks: [{ id: "t1", name: "Lavar a louça", emoji: "🍽️", time: "21:00", difficulty: "easy", recurrence: { type: "daily" }, createdAt: dia(hoje, -60) }], log: [], oneoffs: [], events: [{ id: "e1", name: "Churras da tropa", emoji: "🍖", date: dia(hoje, 1), time: "13:00", end: "18:00" }], skipped: [] };
  const kitchen = { version: 1, plan: [{ id: "p1", date: hoje, meal: "janta", name: "Pizza", emoji: "🍕" }], cooked: [], shopping: {}, pantry: [], extras: [] };
  const turism = { version: 1, lists: [{ id: "l1", name: "Rolês", city: "Clobópolis" }], places: [{ id: "a", listId: "l1", name: "Bar do Cloba", status: "want", addedAt: 1 }, { id: "b", listId: "l1", name: "Parque do Gon", status: "been", visitedAt: dia(hoje, -9) }] };
  let odo = 10000, desde = 0, soma = 0, litrosDe = dia(hoje, -dias);
  racing.fuelings.push({ id: "f-0", date: litrosDe, odometer: odo, liters: 40, price: 6, total: 240, fuel: "gasolina", full: true });
  for (let i = dias; i >= 0; i -= 1) {
    const d = dia(hoje, -i), ontem = dia(d, -1), fds = [0, 6].includes(new Date(`${d}T12:00:00`).getDay());
    const fase = Math.sin(i / 9); // semanas boas e ruins de sono
    const min = Math.round(420 + fase * 50 + (r() - 0.5) * 40), acorda = ms(d, fds ? 8.5 : 6.2);
    const tela = Math.round(200 - fase * 60 + (r() - 0.5) * 30) * 60;
    health.watch.days[d] = { steps: Math.round((i ? 6500 : 3000) + r() * 5000), activeKcal: Math.round((i ? 350 : 120) + r() * 300), distanceM: Math.round(4000 + r() * 3000), hrAvg: 72, restHr: Math.round(60 - fase * 3), stress: Math.round(40 - fase * 10), spo2: 96,
      sleep: { start: acorda - (min + 20) * 60000, end: acorda, min, deep: 70, light: min - 160, rem: 90, awake: 20 }, at: ms(d, 12) };
    health.screen.days[ontem] = { t: tela, on: tela, u: 60 + Math.round(r() * 30), pk: 90, h: Array(24).fill(0), hu: Array(24).fill(0), a: { "com.video": Math.round(tela * 0.5), "com.papo": Math.round(tela * 0.3) }, at: ms(ontem, 23) };
    if (i % 4 === 0) health.weighIns.push({ id: ms(d, 7), date: `${d}T07:00`, weight: +(82 + i * 0.05 + (r() - 0.5) * 0.4).toFixed(2), fat: +(20 + i * 0.02).toFixed(1), muscle: 60, bmr: 1780, water: 55, visceral: 8, bodyAge: 31 });
    if (i % 3 === 1) health.workouts.push({ id: `w${i}`, type: i % 2 ? "strength" : "bike", title: "Treino", date: d, durationMinutes: 45, calories: 300, distanceKm: i % 2 ? null : 12, pushups: i % 2 ? 40 : null, exercises: i % 2 ? [{ exerciseId: "supino-reto-barra", name: "Supino reto (barra)", group: "peito", sets: [{ reps: 8, kg: 40 + Math.round((dias - i) / 10) * 2 }] }] : undefined, notes: "" });
    if (i < 60) {
      const kcal = Math.round(1850 + r() * 350);
      diet.log.push({ id: `l-${i}-1`, date: d, at: ms(d, 12), time: "12:00", name: "Almoço", slotId: "s-1", status: "ok", kcal: Math.round(kcal * 0.6), p: 80, c: 90, f: 30, items: [{ ref: "f:arroz", n: "Arroz", kcal: 200 }] });
      if (i) diet.log.push({ id: `l-${i}-2`, date: d, at: ms(d, 20), time: "20:00", name: i % 7 ? "Janta" : "Pizza da firma", slotId: "s-2", status: i % 7 ? "ok" : "swap", off: i % 7 ? undefined : true, kcal: Math.round(kcal * 0.4), p: 60, c: 60, f: 20 });
    }
    if (i % 2 === 0) bank.transactions.push({ id: `b${i}`, description: ["Mercado do Zé", "Uber", "iFood", "Farmácia"][i % 8 / 2 | 0], amount: Math.round(20 + r() * 90), category: ["mercado", "uber", "comida", "saude"][i % 8 / 2 | 0], date: d });
    if (!fds) { const km = 14 + r() * 6; soma += km; drive.trips.push({ id: `t${i}`, date: d, startedAt: ms(d, 8), endedAt: ms(d, 8) + km * 2 * 60000 * (1.05 - fase * 0.08), name: i % 5 ? "Firma" : "Casa da tropa", km, etaS: km * 120, arrived: true }); }
    routine.log.push(...(i && i < 60 && i % 5 ? [{ taskId: "t1", date: d, at: ms(d, 21) }] : []));
    desde += fase;
    if (i !== dias && i % 9 === 0) { // tanque: rende mais quando o sono do trecho foi bom
      const media = desde / 9; desde = 0; odo += 380;
      racing.fuelings.push({ id: `f-${i}`, date: d, odometer: odo, liters: +(380 / (11 + media * 1.5 + (r() - 0.5) * 0.3)).toFixed(2), price: 6, total: 210, fuel: "gasolina", full: true });
    }
  }
  return { TOBA_HEALTH_DB: health, TOBA_DIET_DB: diet, TOBA_BANK_DB: bank, TOBA_RACING_DB: racing, TOBA_DRIVE_DB: drive, TOBA_ROUTINE_DB: routine, TOBA_KITCHEN_DB: kitchen, TOBA_TURISM_DB: turism };
}
module.exports = { bancos, dia };
