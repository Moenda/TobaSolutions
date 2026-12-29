/* =====================================================================
 * Toba Turism · 👥 Lista junto: a mesma lista em mais de um celular (v3.18)
 * Local primeiro: a lista continua inteira no TOBA_TURISM_DB de cada um. A
 * nuvem (Firestore, shared/{sid}) só junta o que cada pessoa mudou.
 *
 *   shared/{sid}               { name, emoji, city, owner, ids: [uid], names: { uid: nome }, open, at }
 *   shared/{sid}/places/{pid}  dados do lugar (SHARE_FIELDS) + people: { uid: o que essa pessoa achou } + gone
 *
 * - O lugar é de todos; o Fui, a nota e o comentário são de cada um (people[uid]).
 * - Junta campo por campo contra a última cópia combinada (place.base, que mora
 *   DENTRO do banco: um banco velho traz a base velha e não desfaz nada).
 * - Sumir daqui nunca apaga lá: só apaga o que foi marcado em list.gone.
 * - Gravação sem toque da pessoa só depois do tobaCloudSettled().
 * - Tudo que chega passa pelo shareClean (dado de outra conta) e a tela escapa.
 * Regras: firebase/firestore.rules. Contas puras primeiro (testes/dupla.test.js).
 * ===================================================================== */
const SHARE_FIELDS = ["name", "url", "address", "region", "note", "tags", "kind", "lat", "lng", "pinBy", "addedAt", "by"];
const SHARE_LIMITS = { name: 80, url: 500, address: 160, region: 40, note: 300 };
const SHARE_ID_RE = /^[a-z0-9]{24}$/;
const SHARE_PLACE_RE = /^[A-Za-z0-9-]{1,40}$/;
const SHARE_MAX = 8;
const SHARE_GONE_WAIT = 8000; // apagar só sobe depois que o ↩ Desfazer sumiu

const shareSame = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const shareText = (v, max) => (v === null || v === undefined ? "" : String(v).slice(0, max));

// O que é do lugar (igual pra todo mundo). Serve pro lugar daqui e pro que chega da nuvem.
function shareCore(p) {
  const out = {};
  Object.keys(SHARE_LIMITS).forEach((k) => {
    out[k] = shareText(p[k], SHARE_LIMITS[k]);
  });
  if (out.url && !/^https?:\/\//i.test(out.url)) out.url = "";
  out.tags = (Array.isArray(p.tags) ? p.tags : []).filter((t) => typeof t === "string").map((t) => t.slice(0, 20)).slice(0, 20);
  out.kind = typeof p.kind === "string" && p.kind ? p.kind.slice(0, 20) : null;
  const pin = turismHasPin(p) && Math.abs(Number(p.lat)) <= 90 && Math.abs(Number(p.lng)) <= 180;
  out.lat = pin ? Number(p.lat) : null;
  out.lng = pin ? Number(p.lng) : null;
  out.pinBy = p.pinBy === "mao" ? "mao" : "";
  out.addedAt = Number(p.addedAt) || 0;
  out.by = shareText(p.by, 128);
  return out;
}

// O que é só da pessoa: ⭐ quero muito, Fui, nota e comentário. Nada disso = null.
function shareMine(p) {
  if (!p || typeof p !== "object") return null;
  const been = p.status === "been";
  const hot = p.hot === true && !been;
  if (!been && !hot) return null;
  const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
  const pick = (list, key) => (been && list.some((x) => x.key === key) ? key : null);
  return {
    hot,
    status: been ? "been" : "want",
    rating: pick(TURISM_RATINGS, p.rating),
    value: pick(TURISM_VALUES, p.value),
    again: pick(TURISM_AGAIN, p.again),
    review: been ? shareText(p.review, 500) : "",
    visitedAt: been && isDay(p.visitedAt) ? p.visitedAt : null,
    visits: been && Array.isArray(p.visits) ? p.visits.filter(isDay).slice(0, 200) : [],
  };
}

function shareApplyMine(p, mine) {
  const m = mine || { status: "want", rating: null, value: null, again: null, review: "", visitedAt: null, visits: [] };
  Object.assign(p, { status: m.status, rating: m.rating, value: m.value, again: m.again, review: m.review, visitedAt: m.visitedAt });
  if (m.visits.length) p.visits = m.visits.slice();
  else delete p.visits;
  if (m.hot) p.hot = true;
  else delete p.hot;
}

function shareApplyCore(p, core, fields = SHARE_FIELDS) {
  fields.forEach((k) => {
    if ((k === "pinBy" || k === "by") && !core[k]) delete p[k];
    else p[k] = k === "tags" ? core.tags.slice() : core[k];
  });
  if (turismHasPin(p)) p.geoMiss = false;
}

// Documento da nuvem → { core, people, gone } só com o que a gente conhece
function shareClean(data) {
  const people = {};
  Object.entries(data && data.people && typeof data.people === "object" ? data.people : {}).slice(0, 40).forEach(([uid, m]) => {
    const mine = shareMine(m);
    if (mine) people[uid] = mine;
  });
  return { core: shareCore(data || {}), people, gone: Boolean(data && data.gone === true) };
}

const shareOthersBeen = (p) => Object.values(p.others || {}).some((m) => m.status === "been");

/* Junta a lista daqui com a da nuvem. Mexe no db (passe uma cópia) e devolve
 * { changed, send: [{ id, data }], news: [{ kind, uid, name }] }. */
function shareMerge(db, listId, remote, me, now = Date.now()) {
  const list = db.lists.find((l) => l.id === listId);
  const before = JSON.stringify(db);
  const out = { changed: false, send: [], news: [] };
  const mineHere = new Map(db.places.filter((p) => p.listId === listId).map((p) => [p.id, p]));
  const elsewhere = new Set(db.places.filter((p) => p.listId !== listId).map((p) => p.id));
  let gone = Array.isArray(list.gone) ? list.gone : [];
  const drop = new Set();

  remote.forEach((r, id) => {
    if (elsewhere.has(id)) return;
    const p = mineHere.get(id);
    const { [me]: rawMine, ...others } = r.people;
    const theirs = rawMine || null;
    if (!p) {
      const mark = gone.find((g) => g.id === id);
      if (r.gone) {
        gone = gone.filter((g) => g !== mark);
        return;
      }
      if (mark && !Object.values(others).some((m) => m.status === "been")) {
        if (now - mark.at >= SHARE_GONE_WAIT) out.send.push({ id, data: { gone: true } });
        return;
      }
      gone = gone.filter((g) => g !== mark); // alguém já carimbou: o lugar fica
      const fresh = { id, listId, geoMiss: false };
      shareApplyCore(fresh, r.core);
      shareApplyMine(fresh, theirs);
      fresh.base = { core: r.core, mine: theirs };
      if (Object.keys(others).length) fresh.others = others;
      db.places.push(fresh);
      if (r.core.by !== me) out.news.push({ kind: "novo", uid: r.core.by, name: r.core.name });
      return;
    }
    const core = shareCore(p);
    const mine = shareMine(p);
    if (r.gone) {
      // Apagaram lá, mas alguém tem carimbo nele: volta. Sem carimbo de ninguém: sai daqui também.
      if (mine?.status === "been" || Object.values(others).some((m) => m.status === "been")) {
        out.send.push({ id, data: { ...core, people: { [me]: mine }, gone: false } });
      } else {
        drop.add(id);
        out.news.push({ kind: "saiu", uid: "", name: p.name });
      }
      return;
    }
    const base = p.base && p.base.core ? p.base : null;
    const send = {};
    const take = [];
    SHARE_FIELDS.forEach((k) => {
      if (shareSame(core[k], r.core[k])) return;
      if (!base || shareSame(core[k], base.core[k])) take.push(k);
      else send[k] = core[k]; // mudou aqui: vale o daqui
    });
    // Pino anda em par: nunca misturar a latitude de um com a longitude do outro
    if (["lat", "lng", "pinBy"].some((k) => k in send)) ["lat", "lng", "pinBy"].forEach((k) => {
      send[k] = core[k];
      if (take.includes(k)) take.splice(take.indexOf(k), 1);
    });
    if (take.length) shareApplyCore(p, r.core, take);
    if (!shareSame(mine, theirs)) {
      const mineSame = base ? shareSame(mine, base.mine) : !mine;
      if (mineSame) shareApplyMine(p, theirs);
      else send.people = { [me]: mine };
    }
    Object.entries(others).forEach(([uid, m]) => {
      const was = p.others?.[uid];
      if (m.status === "been" && was?.status !== "been") out.news.push({ kind: "fui", uid, name: p.name });
      else if (m.hot && !was?.hot) out.news.push({ kind: p.hot ? "match" : "hot", uid, name: p.name });
    });
    p.base = { core: r.core, mine: theirs };
    if (Object.keys(others).length) p.others = others;
    else delete p.others;
    if (Object.keys(send).length) out.send.push({ id, data: send });
  });

  // Só tem aqui: sobe inteiro
  mineHere.forEach((p, id) => {
    if (remote.has(id) || !SHARE_PLACE_RE.test(id)) return;
    if (!p.by) p.by = me;
    out.send.push({ id, data: { ...shareCore(p), people: { [me]: shareMine(p) }, gone: false } });
  });
  gone = gone.filter((g) => remote.has(g.id));
  if (gone.length) list.gone = gone;
  else delete list.gone;
  if (drop.size) db.places = db.places.filter((p) => !drop.has(p.id));
  out.changed = JSON.stringify(db) !== before;
  return out;
}

// Dados da lista (nome, emoji, cidade): mesma regra. Devolve o que tem que subir.
function shareMergeMeta(list, sid, data, me) {
  const remote = { name: shareText(data.name, 40) || "Lista", emoji: shareText(data.emoji, 16) || "📍", city: shareText(data.city, 40) };
  const base = list.share?.base;
  const send = {};
  Object.keys(remote).forEach((k) => {
    if (shareSame(list[k], remote[k])) return;
    if (!base || shareSame(list[k], base[k])) list[k] = remote[k];
    else send[k] = shareText(list[k], k === "emoji" ? 16 : 40);
  });
  const names = {};
  Object.entries(data.names && typeof data.names === "object" ? data.names : {}).slice(0, 40).forEach(([uid, n]) => {
    names[uid] = shareText(n, 20) || "Alguém";
  });
  list.share = { id: sid, me, owner: shareText(data.owner, 128), ids: (Array.isArray(data.ids) ? data.ids : []).map(String), names, open: data.open === true, base: remote };
  return send;
}

// Vira lista só tua de novo, com tudo que tem dentro (os carimbos dos outros saem)
function shareStrip(db, listId) {
  const list = db.lists.find((l) => l.id === listId);
  if (list) {
    delete list.share;
    delete list.gone;
  }
  db.places.filter((p) => p.listId === listId).forEach((p) => {
    delete p.base;
    delete p.others;
    delete p.by;
  });
}

function shareInviteId(text) {
  const m = String(text || "").match(/convite=([a-z0-9]{24})(?![a-z0-9])/i);
  return m ? m[1].toLowerCase() : "";
}

/* ---------------------------------------------------------------------
 * Nuvem
 * ------------------------------------------------------------------- */
const placesShare = {
  on: false, // já ligou os ouvintes nesta página
  lists: new Map(), // sid -> dados da lista (nuvem)
  places: new Map(), // sid -> Map(id -> shareClean) completo
  stops: new Map(), // sid -> parar de ouvir
  flying: new Map(), // "sid/id" -> { text, at } já enviado, esperando voltar
  joining: "", // acabou de entrar: abre quando chegar
  first: new Set(), // sid que ainda não encheu (sem avisos de novidade)
  timer: 0,
  busy: false,
  again: false,
  bad: "", // erro da última subida
};

const shareUid = () => (typeof TOBA_CLOUD !== "undefined" && TOBA_CLOUD.user ? TOBA_CLOUD.user.uid : "");
const shareRef = (sid) => TOBA_CLOUD.db.collection("shared").doc(sid);
const shareDenied = (err) => /permission-denied/.test((err && err.code) || "");
const shareListOf = (sid) => turismDb.lists.find((l) => l.share?.id === sid && l.share.me === shareUid());
const shareIsMine = (list) => Boolean(list?.share && (!shareUid() || list.share.me === shareUid()));

function shareName(list, uid) {
  return list?.share?.names?.[uid] || "Alguém";
}

function sharePeople(list) {
  const me = list.share.me;
  return [me, ...list.share.ids.filter((id) => id !== me)];
}

// Liga (uma vez) quando a conta estiver pronta. Sem conta ou sem internet: a lista segue normal aqui.
async function shareStart() {
  if (placesShare.on || typeof tobaCloudReadState !== "function" || !tobaCloudReadState().uid) return;
  placesShare.on = true;
  try {
    await tobaCloudBoot();
  } catch (err) {
    placesShare.on = false; // volta no "online"
    return;
  }
  const uid = shareUid();
  if (!uid) {
    placesShare.on = false;
    return;
  }
  TOBA_CLOUD.db.collection("shared").where("ids", "array-contains", uid).onSnapshot({ includeMetadataChanges: true }, (snap) => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    const seen = new Set();
    snap.docs.forEach((doc) => {
      seen.add(doc.id);
      placesShare.lists.set(doc.id, doc.data());
      shareListen(doc.id);
    });
    [...placesShare.lists.keys()].filter((sid) => !seen.has(sid)).forEach(shareForget);
    turismDb.lists.filter((l) => l.share?.me === uid && !seen.has(l.share.id)).forEach((l) => shareCheckLost(l.share.id));
    shareSoon();
  }, (err) => {
    placesShare.on = false;
    if (!shareDenied(err)) console.warn("[Places junto]", err);
  });
}

function shareForget(sid) {
  placesShare.stops.get(sid)?.();
  ["stops", "lists", "places"].forEach((k) => placesShare[k].delete(sid));
}

function shareListen(sid) {
  if (placesShare.stops.has(sid)) return;
  if (!shareListOf(sid)) placesShare.first.add(sid);
  placesShare.stops.set(sid, shareRef(sid).collection("places").onSnapshot({ includeMetadataChanges: true }, (snap) => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    placesShare.places.set(sid, new Map(snap.docs.map((d) => [d.id, shareClean(d.data())])));
    shareSoon();
  }, (err) => {
    placesShare.stops.delete(sid);
    if (!shareDenied(err)) console.warn("[Places junto]", err);
  }));
}

// A lista não veio mais na busca: me tiraram ou acabou. Confere antes de mexer; aqui fica a cópia inteira.
async function shareCheckLost(sid) {
  try {
    const doc = await shareRef(sid).get({ source: "server" });
    if (doc.exists && (doc.data().ids || []).includes(shareUid())) return;
  } catch (err) {
    if (!shareDenied(err)) return;
  }
  const list = shareListOf(sid);
  if (!list || !(await shareSettle())) return;
  const id = list.id;
  const name = list.name;
  shareFresh();
  if (turismCommit(() => shareStrip(turismDb, id))) {
    renderAll();
    showPageMessage(`A lista "${name}" não é mais compartilhada. Tudo que tinha nela continua aqui, só contigo.`, { title: "Agora é só tua", icon: "👤" });
  }
}

async function shareSettle() {
  if (tobaCloudSettled()) return true;
  return (await tobaCloudSync("share")) && tobaCloudSettled();
}

// Outra aba ou a nuvem trocaram o banco guardado: relê antes de juntar
function shareFresh() {
  if (localStorage.getItem(TURISM_KEY) !== turismRaw) turismDb = loadTurismDb();
}

function shareSoon(wait = 250) {
  clearTimeout(placesShare.timer);
  placesShare.timer = setTimeout(shareRun, wait);
}

async function shareRun() {
  if (!placesShare.lists.size || !isTurismDbLoaded) return;
  if (placesShare.busy) {
    placesShare.again = true;
    return;
  }
  // Pessoa no meio de uma folha ou digitando a busca: espera, nada pula na mão dela
  if (document.querySelector(".toba-modal.active:not(#duoSheet)") || document.activeElement?.id === "placesFind") {
    shareSoon(1500);
    return;
  }
  placesShare.busy = true;
  try {
    if (!(await shareSettle())) {
      shareSoon(20000);
      return;
    }
    shareFresh();
    for (const sid of [...placesShare.lists.keys()]) if (placesShare.places.has(sid)) await shareRunList(sid);
  } catch (err) {
    console.warn("[Places junto]", err);
  } finally {
    placesShare.busy = false;
    if (placesShare.again) {
      placesShare.again = false;
      shareSoon();
    }
  }
}

async function shareRunList(sid) {
  const me = shareUid();
  const data = placesShare.lists.get(sid);
  const remote = placesShare.places.get(sid);
  if (!me || !data || !remote) return;
  const next = JSON.parse(JSON.stringify(turismDb));
  let list = next.lists.find((l) => l.share?.id === sid && l.share.me === me);
  if (!list) {
    // Não tem aqui (acabou de entrar, aparelho novo ou backup antigo): reusa a lista que já tem esses lugares
    const home = next.places.find((p) => remote.has(p.id))?.listId;
    list = next.lists.find((l) => l.id === home && !l.share);
    if (!list) {
      list = { id: `s-${sid}`, name: "", emoji: "📍", city: "", createdAt: Date.now() };
      next.lists.push(list);
    }
  }
  const before = JSON.stringify(list);
  const meta = shareMergeMeta(list, sid, data, me);
  const res = shareMerge(next, list.id, remote, me);
  if (res.changed || JSON.stringify(list) !== before) {
    if (!turismCommit(() => { turismDb = next; })) return; // memória cheia: já avisou
    shareRender();
    if (document.getElementById("duoSheet").classList.contains("active") && !shareInvite) renderDuo(); // alguém entrou com a folha aberta
  }
  if (placesShare.joining === sid) {
    placesShare.joining = "";
    openList({ dataset: { id: list.id } });
    tobaToast("👥 Entrou! A lista agora é de vocês.");
  } else if (!placesShare.first.has(sid)) shareNews(turismFindList(list.id), res.news);
  placesShare.first.delete(sid);
  if ((turismFindList(list.id)?.gone || []).length) setTimeout(shareSoon, SHARE_GONE_WAIT);
  await shareSend(sid, res.send, meta);
}

async function shareSend(sid, items, meta) {
  const at = Date.now();
  const fresh = (key, data) => {
    const text = JSON.stringify(data);
    const last = placesShare.flying.get(key);
    if (last && last.text === text && at - last.at < 15000) return false;
    placesShare.flying.set(key, { text, at });
    return true;
  };
  const jobs = items.filter((x) => fresh(`${sid}/${x.id}`, x.data));
  const put = (writer, x) => writer.set(shareRef(sid).collection("places").doc(x.id), { ...x.data, at }, { merge: true });
  try {
    if (Object.keys(meta).length && fresh(sid, meta)) await shareRef(sid).update({ ...meta, at });
    for (let i = 0; i < jobs.length; i += 300) {
      const batch = TOBA_CLOUD.db.batch();
      jobs.slice(i, i + 300).forEach((x) => put(batch, x));
      await batch.commit();
    }
    placesShare.bad = "";
  } catch (err) {
    placesShare.bad = shareDenied(err) ? "A nuvem recusou uma mudança. Ela continua salva aqui." : "Sem internet agora. Sobe quando voltar.";
    console.warn("[Places junto]", err);
  }
}

// Redesenha sem a lista andar embaixo do dedo
function shareRender() {
  const seen = [...document.querySelectorAll("[data-place]")].find((el) => el.offsetParent && el.getBoundingClientRect().top >= 0);
  const top = seen?.getBoundingClientRect().top;
  renderAll();
  const same = seen && window.scrollY > 40 && document.querySelector(`[data-place="${CSS.escape(seen.dataset.place)}"]`);
  if (same) window.scrollBy(0, same.getBoundingClientRect().top - top);
}

function shareNews(list, news) {
  if (!news.length || !list) return;
  const say = { novo: "🎟️ {q} pôs {n}", fui: "🛂 {q} foi no {n}", hot: "⭐ {q} quer muito ir no {n}", match: "💘 Deu match: {n}!", saiu: "🗑️ {n} saiu da lista" };
  const first = news.find((x) => x.kind === "match") || news[0];
  tobaToast(say[first.kind].replace("{q}", () => shareName(list, first.uid)).replace("{n}", () => first.name) + (news.length > 1 ? ` e mais ${news.length - 1}` : ""));
  if (first.kind === "match") sharePop(first.name);
}

/* ---------------------------------------------------------------------
 * 👥 Folha "Montar junto"
 * ------------------------------------------------------------------- */
function shareFace(list, uid) {
  const name = shareName(list, uid);
  return `<span class="pl-face" style="--rc:${tobaColorOf(uid)}" aria-hidden="true">${escapeHtml(([...name][0] || "?").toUpperCase())}</span>`;
}

// Faixa embaixo do nome da lista
function shareStripHtml(list) {
  if (!list.share) return `<button type="button" class="pl-duo" data-click="openDuo"><i>👥</i>Montar junto com alguém</button>`;
  const others = sharePeople(list).slice(1);
  const names = others.map((id) => shareName(list, id));
  const text = !shareIsMine(list) ? "Compartilhada em outra conta" : names.length ? `Junto com ${names.length > 2 ? `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}` : names.join(" e ")}` : "Convite esperando alguém entrar";
  return `<button type="button" class="pl-duo is-on" data-click="openDuo"><span class="pl-faces">${sharePeople(list).slice(0, 4).map((id) => shareFace(list, id)).join("")}</span>${escapeHtml(text)}</button>`;
}

function shareDefaultName() {
  const used = turismDb.lists.map((l) => l.share?.names?.[shareUid()]).find(Boolean);
  return used || shareText(TOBA_CLOUD.user?.displayName, 20);
}

async function openDuo() {
  const list = turismFindList(placesState.listId);
  if (!list) return;
  hidePlacesUndo();
  renderDuo();
  openTobaModal("duoSheet");
  if (!shareUid() && tobaCloudReadState().uid) {
    await tobaCloudBoot().catch(() => {});
    renderDuo();
  }
}

function renderDuo({ invite = null } = {}) {
  const list = invite ? null : turismFindList(placesState.listId);
  const body = document.getElementById("duoBody");
  const foot = document.getElementById("duoFoot");
  const nameField = `<div class="form-group"><label for="duoName">Como tu aparece pra eles</label><input type="text" id="duoName" class="form-control" maxlength="20" autocomplete="off" placeholder="Ex: Cloba" value="${escapeHtml(shareDefaultName())}" /></div>`;
  document.getElementById("duoTitle").textContent = invite ? "👥 Te chamaram" : "👥 Montar junto";
  if (!shareUid()) {
    body.innerHTML = `<p class="toba-sheet-text">${invite ? "Pra entrar na lista" : "Pra ter a mesma lista em dois celulares"}, cada pessoa precisa entrar na sua ☁️ Conta Toba. É só e-mail e senha.</p>`;
    foot.innerHTML = '<button type="button" class="btn btn-primary" data-click="duoLogin">☁️ Entrar na conta</button>';
    return;
  }
  if (invite) {
    const people = Object.entries(invite.names || {}).filter(([uid]) => (invite.ids || []).includes(uid)).map(([, n]) => shareText(n, 20));
    body.innerHTML = `<div class="pl-invite"><i>${escapeHtml(shareText(invite.emoji, 16))}</i><b>${escapeHtml(shareText(invite.name, 40))}</b><span>com ${escapeHtml(people.join(" e "))}</span></div>${nameField}
      <p class="toba-sheet-text">Tu vê e mexe nos lugares dessa lista, e eles veem teu Fui e tua nota nela. Tuas outras listas continuam só tuas.</p>`;
    foot.innerHTML = '<button type="button" class="btn btn-primary" data-click="duoJoin">🎟️ Entrar na lista</button>';
    return;
  }
  if (!list) return;
  if (!list.share) {
    body.innerHTML = `<ul class="pl-facts pl-duo-how">
        <li><i>🎟️</i><span>Os dois põem lugar e aparece nos dois celulares.</span></li>
        <li><i>🛂</i><span>Cada um carimba e dá a sua nota. O outro vê.</span></li>
        <li><i>💘</i><span>Os dois marcaram ⭐ Quero muito? Deu match.</span></li>
        <li><i>🔒</i><span>Só essa lista vai, com as anotações, notas e comentários dela.</span></li>
      </ul>${nameField}`;
    foot.innerHTML = '<button type="button" class="btn btn-primary" data-click="duoCreate">👥 Criar o convite</button>';
    return;
  }
  if (!shareIsMine(list)) {
    body.innerHTML = '<p class="toba-sheet-text">Essa lista é compartilhada em outra Conta Toba. Entra com aquela conta na ☁️ pra ela voltar a conversar com os outros. Aqui ela continua inteira.</p>';
    foot.innerHTML = '<button type="button" class="btn btn-secondary" data-close>Beleza</button>';
    return;
  }
  const share = list.share;
  body.innerHTML = `<div class="pl-people">${sharePeople(list).map((uid) => `<div>${shareFace(list, uid)}<b>${escapeHtml(shareName(list, uid))}</b><span>${uid === share.me ? "tu" : ""}</span>${share.owner === share.me && uid !== share.me ? `<button type="button" data-click="duoKick" data-id="${escapeHtml(uid)}" aria-label="Tirar ${escapeHtml(shareName(list, uid))} da lista">Tirar</button>` : ""}</div>`).join("")}</div>
    ${share.open ? '<p class="toba-sheet-text">O convite vale pra uma pessoa. Quem abrir entra na lista, então manda só pra quem é da casa.</p>' : ""}
    ${placesShare.bad ? `<p class="toba-sheet-text">⚠️ ${placesShare.bad}</p>` : ""}
    <button type="button" class="pl-leave" data-click="duoLeave">👋 Sair (a lista fica só tua aqui)</button>`;
  foot.innerHTML = share.open
    ? '<button type="button" class="btn btn-primary" data-click="duoSend">📤 Mandar o convite</button>'
    : share.ids.length < SHARE_MAX ? '<button type="button" class="btn btn-secondary" data-click="duoInvite">➕ Chamar mais alguém</button>' : "";
}

function duoLogin() {
  closeTobaModal("duoSheet");
  tobaCloudOpen();
}

function duoNameValue() {
  const input = document.getElementById("duoName");
  const name = input.value.trim().slice(0, 20);
  if (!name) {
    tobaToast("✍️ Escreve teu nome primeiro");
    input.focus();
  }
  return name;
}

// Toque que fala com a nuvem: trava o botão, avisa se deu ruim
async function duoCloud(el, job) {
  if (!navigator.onLine) {
    showPageMessage("Isso precisa de internet. Tenta de novo quando voltar.", { title: "Sem internet", icon: "📡" });
    return;
  }
  if (el) el.disabled = true;
  try {
    await job();
  } catch (err) {
    console.warn("[Places junto]", err);
    showPageMessage(shareDenied(err)
      ? "A nuvem do Toba ainda não liberou a lista compartilhada. Nada mudou aqui; tenta de novo mais tarde."
      : "Não consegui falar com a nuvem agora. Nada mudou aqui.", { title: "Não rolou", icon: "☁️" });
  } finally {
    if (el) el.disabled = false;
  }
}

function duoCreate(el) {
  const list = turismFindList(placesState.listId);
  const name = duoNameValue();
  if (!list || !name || list.share) return;
  duoCloud(el, async () => {
    const me = shareUid();
    const sid = [...crypto.getRandomValues(new Uint8Array(24))].map((n) => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
    const data = { name: shareText(list.name, 40), emoji: shareText(list.emoji, 16), city: shareText(list.city, 40), owner: me, ids: [me], names: { [me]: name }, open: true, at: Date.now() };
    await shareRef(sid).set(data);
    const id = list.id;
    if (!turismCommit(() => shareMergeMeta(turismFindList(id), sid, data, me))) {
      await shareRef(sid).delete();
      return;
    }
    placesShare.lists.set(sid, data);
    shareListen(sid);
    shareStart();
    renderAll();
    renderDuo();
  });
}

async function duoSend() {
  const list = turismFindList(placesState.listId);
  if (!list?.share) return;
  const url = new URL(window.location.href);
  url.search = `?convite=${list.share.id}`;
  url.hash = "";
  const text = `${list.emoji} Bora montar a lista "${list.name}" junto comigo no Toba Places?\n\n${url.href}\n\nUsa o app do Toba no celular? Copia essa mensagem inteira e cola em Places › 📥 Colar lista.`;
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    tobaToast("📋 Convite copiado! Cola no WhatsApp.");
  } catch (err) {
    showPageMessage(text, { title: "Copia daqui", icon: "📋" });
  }
}

function duoInvite(el) {
  const list = turismFindList(placesState.listId);
  if (!list?.share) return;
  duoCloud(el, async () => {
    await shareRef(list.share.id).update({ open: true, at: Date.now() });
    turismCommit(() => { turismFindList(list.id).share.open = true; });
    renderDuo();
  });
}

async function duoKick(el) {
  const list = turismFindList(placesState.listId);
  const uid = el.dataset.id;
  const ok = await showPageMessage(`${shareName(list, uid)} para de ver o que mudar na lista. O que já tem no celular de lá continua lá.`, { title: "Tirar da lista?", icon: "👋", confirm: true, confirmLabel: "Tirar" });
  if (!ok) return;
  duoCloud(el, async () => {
    await shareRef(list.share.id).update({ ids: firebase.firestore.FieldValue.arrayRemove(uid), open: false, at: Date.now() });
    turismCommit(() => {
      const share = turismFindList(list.id).share;
      share.ids = share.ids.filter((x) => x !== uid);
      share.open = false;
    });
    renderAll();
    renderDuo();
  });
}

async function duoLeave(el) {
  const list = turismFindList(placesState.listId);
  if (!list?.share) return;
  const { id: sid, me, ids, owner } = list.share;
  const alone = ids.length < 2;
  const ok = await showPageMessage(alone
    ? "A lista volta a ser só tua, com tudo que tem nela. O convite para de valer."
    : "A lista fica inteira aqui, mas o que tu mudar não chega mais nos outros, e vice-versa. Tuas notas de agora continuam aparecendo pra eles.", { title: "Sair da lista junto?", icon: "👋", confirm: true, confirmLabel: "Sair" });
  if (!ok) return;
  duoCloud(el, async () => {
    if (alone) {
      const docs = (await shareRef(sid).collection("places").get()).docs;
      for (let i = 0; i < docs.length; i += 300) {
        const batch = TOBA_CLOUD.db.batch();
        docs.slice(i, i + 300).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await shareRef(sid).delete();
    } else {
      await shareRef(sid).update({
        ids: firebase.firestore.FieldValue.arrayRemove(me), open: false, at: Date.now(),
        ...(owner === me ? { owner: ids.find((x) => x !== me) } : {}),
      });
    }
    shareForget(sid);
    turismCommit(() => shareStrip(turismDb, list.id));
    closeTobaModal("duoSheet");
    renderAll();
    tobaToast("👤 Agora a lista é só tua");
  });
}

/* ---------------------------------------------------------------------
 * Convite que chegou (?convite= no link, ou o texto no 📥 Colar)
 * ------------------------------------------------------------------- */
let shareInvite = "";

async function openInvite(sid) {
  if (!SHARE_ID_RE.test(sid)) return;
  shareInvite = sid;
  if (tobaCloudReadState().uid) await tobaCloudBoot().catch(() => {});
  if (!shareUid()) {
    renderDuo({ invite: {} });
    openTobaModal("duoSheet");
    // Entrou na conta: o convite segue daqui (a página pode recarregar; o link guarda ele)
    document.addEventListener("toba:cloud-ok", () => openInvite(sid), { once: true });
    return;
  }
  const mine = shareListOf(sid);
  if (mine) {
    clearInvite();
    openList({ dataset: { id: mine.id } });
    return;
  }
  try {
    const doc = await shareRef(sid).get();
    if (!doc.exists) throw Object.assign(new Error("sumiu"), { code: "permission-denied" });
    const data = doc.data();
    if ((data.ids || []).includes(shareUid())) { // já entrei por outro aparelho
      clearInvite();
      placesShare.joining = sid;
      shareStart();
      return;
    }
    renderDuo({ invite: data });
    openTobaModal("duoSheet");
  } catch (err) {
    const gone = shareDenied(err);
    if (gone) clearInvite();
    showPageMessage(gone ? "Esse convite já foi usado ou cancelado. Pede um novo pra quem te chamou." : "Não consegui abrir o convite agora. Confere a internet e abre o link de novo.", { title: gone ? "Convite vencido" : "Sem internet", icon: "🎟️" });
  }
}

function clearInvite() {
  shareInvite = "";
  const url = new URL(window.location.href);
  url.searchParams.delete("convite");
  history.replaceState(null, "", url.pathname + url.search);
}

function duoJoin(el) {
  const name = duoNameValue();
  const sid = shareInvite;
  if (!name || !sid) return;
  duoCloud(el, async () => {
    const me = shareUid();
    await shareRef(sid).update({ ids: firebase.firestore.FieldValue.arrayUnion(me), [`names.${me}`]: name, open: false, at: Date.now() });
    clearInvite();
    placesShare.joining = sid;
    closeTobaModal("duoSheet");
    tobaToast("🎟️ Trazendo os lugares...");
    shareStart();
  });
}

/* ---------------------------------------------------------------------
 * ⭐ Quero muito e 💘 match
 * ------------------------------------------------------------------- */
const shareHotOthers = (p) => Object.entries(p.others || {}).filter(([, m]) => m.hot).map(([uid]) => uid);
const shareIsMatch = (p) => p.status === "want" && p.hot === true && shareHotOthers(p).length > 0;

function toggleHot(el) {
  const p = turismFindPlace(el.dataset.id);
  if (!p) return;
  if (!turismCommit(() => {
    if (p.hot) delete p.hot;
    else p.hot = true;
  })) return;
  el.classList.toggle("is-on", Boolean(p.hot));
  el.setAttribute("aria-pressed", String(Boolean(p.hot)));
  renderAll();
  if (shareIsMatch(p)) {
    tobaToast("💘 Deu match! Bora marcar o dia");
    sharePop(p.name);
  }
}

// Os dois corações batem no meio da tela
function sharePop() {
  if (placesCalm()) return;
  const el = document.createElement("div");
  el.className = "pl-match";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = "<i>⭐</i><i>⭐</i><b>💘</b>";
  document.body.appendChild(el);
  if (navigator.vibrate) navigator.vibrate([20, 60, 40]);
  setTimeout(() => el.remove(), 1500);
}

tobaActions({ openDuo, duoLogin, duoCreate, duoSend, duoInvite, duoKick, duoLeave, duoJoin, toggleHot });

function onTurismSaved() {
  shareSoon(1200);
}

document.addEventListener("toba:cloud-ok", () => {
  shareStart();
  shareSoon();
});
window.addEventListener("online", () => {
  shareStart();
  shareSoon();
});
