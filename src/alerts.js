// Phone notifications (web push) and saved searches: the switch in Account, the "Alert me" button under the filters
// and the list of saved searches. Server side: worker/push.js and migration 018.
// Everything stays hidden until the server says it is switched on (/api/push/key).
//
// createAlerts(app) gets what it needs from main.js:
//   $, t, esc, toast, toastTap, ls, live, backend, F (the filters), lang(), me(), prof(), openAcc(),
//   label(crit) (the search in words), apply(crit) (show it), openChat(conversation id)
const BELL = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3.5h16L18 13V9a6 6 0 0 0-6-6zM10 19.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BELLOFF = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.5A6 6 0 0 1 18 9v4l1 1.8M6.2 8.5L6 9v4l-2 3.5h13M10 19.5a2 2 0 0 0 4 0M4 3l17 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BIN = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// JSON with the keys in order, to compare two searches.
const canon = v => v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);

export function createAlerts(app) {
  const { $, t, esc, toast, toastTap, ls, live, backend, F } = app;
  let key = '', list = null, on = false, busy = false, pending = null, pendingId = '', told = false, sureDel = '';
  const signed = () => live && app.me() !== 'anon' && !!app.prof();
  const ready = () => live && !!key;

  // ───────────── This device ─────────────
  const isIos = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  // '' = can be switched on; otherwise the text that explains what to do.
  const blocked = () => !supported ? (isIos && !installed ? 'ntIos' : 'ntNo') : Notification.permission === 'denied' ? 'ntDenied' : '';
  const registration = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no_sw')), 10000))]);
  const current = async () => { if (!supported) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null };
  const send = s => { const j = s.toJSON(); return backend.pushSave(j.endpoint, j.keys.p256dh, j.keys.auth, app.lang()) };
  async function subscribe() {
    const reg = await registration();
    let s = await reg.pushManager.getSubscription();
    // Made with another key (should never happen): start again.
    const old = s && s.options && s.options.applicationServerKey;
    if (old && b64u(old) !== key) { await s.unsubscribe(); s = null }
    if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) });
    await send(s);
  }
  // Must be called straight from a tap: browsers only show the question then.
  async function turnOn(quiet) {
    if (busy || !signed()) return false;
    if (blocked()) { draw(); return false }
    const ask = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
    busy = true; draw();
    try {
      if (await ask !== 'granted') return false;
      await subscribe();
      on = true; ls.set('bwc_push', app.me());
      if (!quiet) toast(t('ntOnT'));
      return true;
    } catch (e) { if (!quiet) toast(t('ntErr')); return false }
    finally { busy = false; draw() }
  }
  async function turnOff(quiet) {
    if (busy) return; busy = true; draw();
    try {
      const s = await current().catch(() => null);
      if (s) { await Promise.allSettled([backend.pushRemove(s.endpoint), s.unsubscribe()]) }
      on = false; ls.set('bwc_push', '');
      if (!quiet) toast(t('ntOffT'));
    } finally { busy = false; draw() }
  }
  // When the app opens: keep this device's registration fresh. A device used by someone else is switched off.
  async function sync() {
    if (!ready() || !signed() || !supported) { on = false; draw(); return }
    const who = app.me(), mine = ls.get('bwc_push', '') === who; let ok = false;
    try {
      const s = await current();
      if (s && !mine) await s.unsubscribe();
      else if (mine && Notification.permission === 'granted') { await subscribe(); ok = true }
    } catch (e) {}
    if (app.me() === who) { on = ok; draw() }
  }
  // Before signing out or deleting the account: this device stops getting that member's notifications.
  async function signingOut() {
    list = null; on = false; pending = null; last = '';
    if (!supported || !ready()) return;
    const s = await current().catch(() => null);
    if (s) await Promise.race([Promise.allSettled([backend.pushRemove(s.endpoint), s.unsubscribe()]), new Promise(ok => setTimeout(ok, 3000))]);
    draw();
  }
  // Read in the app: take the notification off the phone's screen.
  async function clear(tag) {
    try { const r = supported && await navigator.serviceWorker.getRegistration(); if (r) for (const n of await r.getNotifications({ tag })) n.close() } catch (e) {}
  }
  const switchHtml = id => { const why = blocked();
    return why ? '<p class="nhint">' + esc(t(why)) + '</p>'
      : '<label class="esw"><span>' + esc(t('ntSw')) + '</span><input type="checkbox" role="switch" id="' + id + '"' + (on ? ' checked' : '') + (busy ? ' disabled' : '') + '><span class="knob" aria-hidden="true"></span></label>' };

  // ───────────── The search on screen ─────────────
  // The filters in the form kept by the database (search_norm in migration 018).
  function crit() {
    const c = {}, q = F.q.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 60).trim();
    if (q) c.q = q;
    if (F.cat) c.cat = F.cat;
    if (F.city) { c.city = F.city; if (F.sect) c.sec = String(F.sect) }
    if (F.min !== '') c.min = String(F.min);
    if (F.max !== '') c.max = String(F.max);
    const x = {};
    if (F.cat) for (const k in F.xf) { const v = String(F.xf[k] ?? '').trim(); if (v) x[k] = v }
    if (Object.keys(x).length) c.xf = x;
    if (!Object.keys(c).length) return null;
    if (F.st) c.st = F.st;
    return c;
  }
  const savedAs = c => c && list ? list.find(s => canon(s.crit) === canon(c)) : null;
  let rowKey = '';
  function row() {
    const el = $('#svrow'), c = ready() && !F.view ? crit() : null, s = signed() ? savedAs(c) : null;
    const k = c ? app.lang() + (s ? '1' : '0') + (busy ? 'b' : '') : '';
    if (k === rowKey) return; rowKey = k;
    el.hidden = !c;
    el.innerHTML = !c ? '' : s ? '<button type="button" class="svb on" data-svlist>' + TICK + '<span>' + esc(t('svOn')) + '</span></button>'
      : '<button type="button" class="svb" data-svadd' + (busy ? ' disabled' : '') + '>' + BELL + '<span>' + esc(t('svBtn')) + '</span></button>';
  }
  async function load() {
    if (!ready() || !signed()) { list = null; draw(); return }
    const who = app.me();
    try { const L = await backend.mySearches(); if (app.me() !== who) return; list = L } catch (e) { list = list || [] }
    draw();
  }
  async function add(c) {
    try { await backend.searchSave(c, app.label(c)) }
    catch (e) { toast(t(/search_limit/.test(e && e.message) ? 'svLimit' : 'svErr')); if (/search_limit/.test(e && e.message)) openList(); return }
    await load();
    if (on) toast(t('svSaved')); else openList();
  }
  $('#svrow').addEventListener('click', async e => {
    if (e.target.closest('[data-svlist]')) { openList(); return }
    if (!e.target.closest('[data-svadd]')) return;
    const c = crit(); if (!c) return;
    if (!signed()) { pending = c; toast(t('needAcc')); app.openAcc(); return }
    // The browser's question first (it needs the tap), then save whatever the answer.
    if (!on && !blocked()) await turnOn(true);
    await add(c);
  });

  // ───────────── My saved searches ─────────────
  function openList() { sureDel = ''; drawList(); if (!$('#dlgSav').open) $('#dlgSav').showModal(); load() }
  function drawList() {
    if (!$('#savBody')) return;
    const L = list || [];
    $('#savBody').innerHTML = (L.length && !on ? '<div class="svpush"><p>' + esc(t('ntNote')) + '</p>'
        + (blocked() ? '<p class="nhint">' + esc(t(blocked())) + '</p>' : '<button type="button" class="btn pri" data-nton' + (busy ? ' disabled' : '') + '>' + BELL + esc(t('ntOnBtn')) + '</button>') + '</div>' : '')
      + (L.length ? '<ul class="svl">' + L.map(s => { const n = app.label(s.crit);
        return '<li><button type="button" class="svo" data-svo="' + s.id + '"><b dir="auto">' + esc(n) + '</b>' + (s.fresh ? '<small class="svn">' + esc(t('svNew')(s.fresh)) + '</small>' : '') + '</button>'
          + (sureDel === s.id ? '<span class="svq"><button type="button" class="btn del" data-svdy="' + s.id + '">' + esc(t('svDel')) + '</button><button type="button" class="btn call" data-svdn>' + esc(t('emCancel')) + '</button></span>'
            : '<button type="button" class="svi' + (s.notify ? ' on' : '') + '" data-svbell="' + s.id + '" aria-pressed="' + s.notify + '" aria-label="' + esc(t('svBell') + ' · ' + n) + '" title="' + esc(t('svBell')) + '">' + (s.notify ? BELL : BELLOFF) + '</button>'
            + '<button type="button" class="svi" data-svdel="' + s.id + '" aria-label="' + esc(t('svDel') + ' · ' + n) + '" title="' + esc(t('svDel')) + '">' + BIN + '</button>') + '</li>' }).join('') + '</ul>'
        : '<p class="cnote">' + esc(t('svNone')) + '</p>');
  }
  $('#savBody').addEventListener('click', async e => {
    const d = (a, el = e.target.closest('[data-' + a + ']')) => el && el.dataset[a];
    if (e.target.closest('[data-nton]')) { turnOn(); return }
    let id = d('svo'); if (id) { open(id); return }
    if (e.target.closest('[data-svdn]')) { sureDel = ''; drawList(); return }
    id = d('svdel'); if (id) { sureDel = id; drawList(); return }
    id = d('svdy');
    if (id) { try { await backend.searchDelete(id); sureDel = ''; list = (list || []).filter(s => s.id !== id); clear('search-' + id); toast(t('svDeleted')) } catch (x) { toast(t('svErr')) } draw(); return }
    id = d('svbell');
    if (id) { const s = (list || []).find(x => x.id === id); if (!s) return; const v = !s.notify;
      try { await backend.searchNotify(id, v); s.notify = v; toast(t(v ? 'svBellOn' : 'svBellOff')) } catch (x) { toast(t('svErr')) } draw() }
  });
  // Show a saved search (from the list, or from a tapped notification).
  function open(id) {
    const s = (list || []).find(x => x.id === id);
    if (!s) { toast(t('svGone')); openList(); return }
    document.querySelectorAll('dialog[open]').forEach(x => x.close());
    app.apply(s.crit); s.fresh = 0; draw(); clear('search-' + id);
    backend.searchSeen(id).catch(() => {});
  }

  // ───────────── Drawing ─────────────
  function draw() {
    const b = $('#nbox'), show = ready() && signed();
    b.hidden = !show; if (show) $('#nSw').innerHTML = switchHtml('nOn');
    const n = (list || []).reduce((a, s) => a + s.fresh, 0), sb = $('#accSav');
    sb.hidden = !show; sb.innerHTML = esc(t('svT')) + (n ? ' <span class="abadge">' + (n > 99 ? '99+' : n) + '</span>' : '');
    if ($('#dlgSav').open) drawList();
    row();
  }
  $('#nSw').addEventListener('change', e => { if (e.target.id === 'nOn') { if (e.target.checked) turnOn(); else turnOff() } });
  $('#accSav').addEventListener('click', () => { $('#dlgAcc').close(); openList() });

  // ───────────── Links from notifications: #/chat/<id> and #/s/<id> ─────────────
  function go(hash) {
    let m = /^#\/chat\/([0-9a-f-]{36})$/i.exec(hash || ''); if (m) { app.openChat(m[1].toLowerCase()); return }
    m = /^#\/s\/([0-9a-f-]{36})$/i.exec(hash || ''); if (!m) return;
    pendingId = m[1].toLowerCase(); goSearch();
  }
  async function goSearch() {
    if (!pendingId || !ready()) return;
    if (!signed()) { if (app.me() === 'anon') { app.closeWel(); toast(t('needAcc')); app.openAcc() } return }
    const id = pendingId; pendingId = ''; told = true; app.closeWel(); await load(); open(id);
  }
  if (supported) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'soukmr-open') go(e.data.hash) });

  let booted = null, job = null, jobFor = '', last = '';
  // The member changed (opened the app, signed in, signed out). Signing in calls this twice: one run is enough.
  function member() {
    const who = signed() ? app.me() : '';
    if (job && jobFor === who) return job;
    jobFor = who; const p = job = run().finally(() => { if (job === p) job = null });
    return p;
  }
  async function run() {
    if (!booted) return; await booted; if (!ready()) return;
    const who = signed() ? app.me() : '';
    if (who !== last) { last = who; list = null; on = false; draw() }
    if (!signed()) { on = false; draw(); if (pendingId) goSearch(); return }
    const c = pending; pending = null;
    await Promise.all([sync(), load()]);
    if (pendingId) { goSearch(); return }
    if (c) { await add(c); return }
    const n = (list || []).filter(s => s.fresh);
    if (n.length && !told) { told = true; toastTap(t('svNewT'), () => n.length === 1 ? open(n[0].id) : openList()) }
  }
  return {
    // Called once when the app starts. hash = a search link the app was opened with.
    start(hash) {
      if (!live || !backend.pushKey) return;
      if (hash) pendingId = hash;
      booted = backend.pushKey().then(k => { key = k || '' }, () => {});
      member();
    },
    member, signingOut, clear, row,
    lang() { rowKey = ''; draw(); if (on) current().then(s => s && send(s)).catch(() => {}) },
    // Right after sending a message or an offer: the other person's phone rings within seconds.
    kick() { if (ready()) fetch('/api/push/kick', { method: 'POST', keepalive: true }).catch(() => {}) },
  };
}
