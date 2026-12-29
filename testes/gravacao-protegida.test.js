/* v2.78: quem grava o banco de um app estando FORA dele também usa o tobaStoreDb.
 * Memória quase cheia = salva sem a cópia. Banco ilegível = não grava nada por cima. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const COMUM = "assets/toba-common.js";
const PORTAL = [COMUM, "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-alerts.js", "TobaKitchen/js/kitchen-recipes.js", "assets/portal.js", "assets/portal-widgets.js"];
const evento = { preventDefault() {}, stopPropagation() {} };
const recheio = "x".repeat(3000); // faz a cópia pesar mais que a folga

function portal() {
  const t = carregar(PORTAL);
  t.rodar("syncRoutineAlerts = renderRoutineCard = renderKitchenCard = tobaPlayerCheck = renderPortalViews = () => {}");
  t.hoje = t.rodar("toIsoDate()");
  return t;
}
const rotina = () => ({ version: 1, recheio, tasks: [{ id: "t1", name: "Regar o cacto do Cloba", emoji: "🌵", difficulty: "easy", recurrence: { type: "daily" }, createdAt: "2026-01-01" }], log: [], skipped: [] });

// Cada caso: banco de partida, como gravar e como saber que gravou
const CASOS = {
  "tarefa pela home": () => {
    const t = portal();
    return { t, chave: "TOBA_ROUTINE_DB", banco: rotina(), gravar: () => t.rodar("toggleRoutineFromCard(el, ev)", { el: { dataset: { id: "t1" } }, ev: evento }), gravou: (db) => db.log.length === 1 && db.log[0].date === t.hoje };
  },
  "compra pelo widget": () => {
    const t = portal();
    return { t, chave: "TOBA_KITCHEN_DB", banco: { version: 1, recheio, extras: [{ id: "e1", name: "Café", checked: false }] }, gravar: () => t.rodar("wgShopToggle(el, ev)", { el: { dataset: { key: "e1", extra: "1" } }, ev: evento }), gravou: (db) => db.extras[0].checked === true };
  },
  "✅ Feito da notificação": () => {
    const fila = [];
    const t = carregar([COMUM, "TobaRoutine/js/routine-metrics.js"], { native: { getDoneTasks: () => JSON.stringify(fila), ackDoneTasks: (x) => { t.ack = JSON.parse(x); } } });
    t.hoje = t.rodar("toIsoDate()");
    fila.push({ taskId: "t1", date: t.hoje, at: Date.now() });
    return { t, chave: "TOBA_ROUTINE_DB", banco: rotina(), gravar: () => t.rodar("routineAbsorbNativeDone()"), gravou: (db) => db.log.length === 1 && t.ack.length === 1 };
  },
  "viagem vinda do carro": () => {
    const t = carregar([COMUM]);
    const at = Date.now() - 3600000;
    t.rodar("tobaReadAutoTrips = () => viagens", { viagens: [{ at, end: at + 1800000, km: 12, dest: "Padoca do Cloba", arrived: true }] });
    return { t, chave: "TOBA_DRIVE_DB", banco: { version: 1, recheio, favorites: [], recent: [], trips: [] }, gravar: () => t.rodar("tobaSyncAutoTrips()"), gravou: (db) => db.trips.length === 1 };
  },
  "Drive pelo hub do Racing": () => {
    const t = carregar([COMUM, "TobaRacing/js/racing-drive.js"]);
    return { t, chave: "TOBA_DRIVE_DB", banco: { version: 1, recheio, favorites: [], recent: [], trips: [] }, gravar: () => t.rodar('driveHubWrite((db) => { db.favorites.push({ id: "f1", name: "Padoca" }); })'), gravou: (db) => db.favorites.length === 1 };
  },
};

Object.entries(CASOS).forEach(([nome, montar]) => {
  test(`${nome}: com espaço, salva e guarda a cópia do valor anterior`, () => {
    const { t, chave, banco, gravar, gravou } = montar();
    const antes = JSON.stringify(banco);
    t.memoria.setItem(chave, antes);
    gravar();
    assert.ok(gravou(t.ler(chave)));
    assert.equal(t.memoria.getItem(`${chave}_AUTO_BACKUP`), antes);
    assert.equal(t.ler(chave).recheio, recheio, "o resto do banco volta como estava");
  });

  test(`${nome}: a cópia não cabe e mesmo assim salva`, () => {
    const { t, chave, banco, gravar, gravou } = montar();
    t.memoria.setItem(chave, JSON.stringify(banco));
    t.memoria.limite = JSON.stringify(banco).length + 1000;
    gravar();
    assert.ok(gravou(t.ler(chave)));
  });

  test(`${nome}: sem espaço nenhum, o banco fica como estava`, () => {
    const { t, chave, banco, gravar } = montar();
    const antes = JSON.stringify(banco);
    t.memoria.setItem(chave, antes);
    t.memoria.limite = 100;
    gravar();
    assert.equal(t.memoria.getItem(chave), antes);
    assert.equal(t.ack, undefined, "a notificação continua na fila");
  });

  test(`${nome}: banco ilegível não é tocado`, () => {
    const { t, chave, gravar } = montar();
    t.memoria.setItem(chave, "{quebrado");
    gravar();
    assert.equal(t.memoria.getItem(chave), "{quebrado");
  });
});
