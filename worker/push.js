// SoukMR phone notifications (web push) for chat messages, price offers and saved searches (migration 018).
//
//  • GET  /api/push/key    is it switched on, and the public key a browser needs to subscribe.
//  • POST /api/push/kick   called by the app right after sending a message or an offer, so the other person's
//                          phone rings within seconds. It carries no data: the database decides who gets what.
//  • Every minute (Cloudflare "cron", see wrangler.jsonc) the same check runs for everything else.
//
// Free: browsers' own push services (Google, Apple, Mozilla, Microsoft) deliver, no account needed.
// The only secret is EMAIL_KEY (already in Cloudflare since migration 017). The push identity (VAPID keys) is made
// here once and kept in the closed part of the database. Until 018 is run, everything here quietly stays off.
//
// Standards: RFC 8291 (encryption), RFC 8188 (aes128gcm), RFC 8292 (VAPID).

const LANGS = ['ar', 'fr', 'en', 'de', 'es', 'ff', 'wo'];
const FALLBACK = { ff: 'fr', wo: 'fr' };
const SUBJECT = 'https://soukmr.com';
const BATCH = 15; // the free plan allows 10 ms of computing and 50 requests per run

// ───────────────────────── Texts ─────────────────────────
const NB = '\u00a0';
const arAds = n => n === 2 ? 'إعلانان جديدان' : n % 100 >= 3 && n % 100 <= 10 ? n + ' إعلانات جديدة' : n % 100 >= 11 ? n + ' إعلانًا جديدًا' : n + ' إعلان جديد';
const arMsgs = n => n === 2 ? 'رسالتان جديدتان' : n % 100 >= 3 && n % 100 <= 10 ? n + ' رسائل جديدة' : n % 100 >= 11 ? n + ' رسالة جديدة' : n + ' رسالة جديدة';
const TX = {
  ar: { cur: 'أوقية جديدة', offer: p => 'عرض سعر: ' + p, counter: p => 'عرض مقابل: ' + p, accept: p => 'قبل السعر: ' + p, refuse: p => 'رفض العرض: ' + p, withdraw: p => 'سحب العرض: ' + p,
    msgs: arMsgs, ad1: 'إعلان جديد', ads: arAds, open: 'رسالة جديدة' },
  fr: { cur: 'MRU', offer: p => 'Offre de prix' + NB + ': ' + p, counter: p => 'Contre-offre' + NB + ': ' + p, accept: p => 'Prix accepté' + NB + ': ' + p, refuse: p => 'Offre refusée' + NB + ': ' + p, withdraw: p => 'Offre retirée' + NB + ': ' + p,
    msgs: n => n + ' nouveaux messages', ad1: 'Nouvelle annonce', ads: n => n + ' nouvelles annonces', open: 'Nouveau message' },
  en: { cur: 'MRU', offer: p => 'Price offer: ' + p, counter: p => 'Counter-offer: ' + p, accept: p => 'Price accepted: ' + p, refuse: p => 'Offer refused: ' + p, withdraw: p => 'Offer withdrawn: ' + p,
    msgs: n => n + ' new messages', ad1: 'New ad', ads: n => n + ' new ads', open: 'New message' },
  de: { cur: 'MRU', offer: p => 'Preisvorschlag: ' + p, counter: p => 'Gegenvorschlag: ' + p, accept: p => 'Preis angenommen: ' + p, refuse: p => 'Vorschlag abgelehnt: ' + p, withdraw: p => 'Vorschlag zurückgezogen: ' + p,
    msgs: n => n + ' neue Nachrichten', ad1: 'Neue Anzeige', ads: n => n + ' neue Anzeigen', open: 'Neue Nachricht' },
  es: { cur: 'MRU', offer: p => 'Oferta de precio: ' + p, counter: p => 'Contraoferta: ' + p, accept: p => 'Precio aceptado: ' + p, refuse: p => 'Oferta rechazada: ' + p, withdraw: p => 'Oferta retirada: ' + p,
    msgs: n => n + ' mensajes nuevos', ad1: 'Nuevo anuncio', ads: n => n + ' anuncios nuevos', open: 'Mensaje nuevo' },
};
const clean = (s, max) => {
  const x = [...String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim()];
  return x.length > max ? x.slice(0, max - 1).join('') + '…' : x.join('');
};
const num = n => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, NB);

// What the phone shows. r = one row of push_due(). Short keys: t title, b text, g tag (replaces the older one), u page to open.
export function pushPayload(r) {
  const l = LANGS.includes(r.lang) ? r.lang : 'ar', L = FALLBACK[l] || l, T = TX[L], d = r.data || {};
  const price = d.price == null ? '' : num(d.price) + ' ' + T.cur;
  const base = { l: L, d: L === 'ar' ? 'rtl' : 'ltr' };
  if (r.kind === 'ads') {
    const n = Math.max(1, Number(d.n) || 1), one = clean(d.title, 80) + (price ? ' · ' + price : '');
    return { ...base, k: 'ads', t: (n > 1 ? T.ads(n) : T.ad1) + ' · ' + clean(d.label, 60), b: one, g: 'search-' + d.search, u: '/#/s/' + d.search };
  }
  const n = Math.max(1, Number(d.n) || 1), act = { offer: 'offer', counter: 'counter', accept: 'accept', refuse: 'refuse', close: 'refuse', withdraw: 'withdraw' }[d.act];
  const text = act && price ? T[act](price) : clean(d.body, 160) || T.open;
  const ad = clean(d.title, 60);
  return { ...base, k: 'msg', t: clean(d.name, 40) || 'SoukMR', b: (n > 1 ? T.msgs(n) + ' · ' : '') + text + (ad ? '\n' + ad : ''), g: 'chat-' + d.conv, u: '/#/chat/' + d.conv };
}

// ───────────────────────── Encryption ─────────────────────────
const enc = new TextEncoder();
const b64u = buf => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { out.set(x, i); i += x.length } return out };
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));

// The text is encrypted for one device: the push service that carries it can't read it.
export async function encryptFor(p256dh, auth, text) {
  const uaPub = unb64u(p256dh), secret = unb64u(auth), P = { name: 'ECDH', namedCurve: 'P-256' };
  const me = await crypto.subtle.generateKey(P, true, ['deriveBits']);
  const myPub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', uaPub, P, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(secret, shared, cat(enc.encode('WebPush: info\0'), uaPub, myPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, cat(enc.encode(text), Uint8Array.of(2))));
  return cat(salt, Uint8Array.of(0, 0, 16, 0), Uint8Array.of(myPub.length), myPub, body); // record size 4096
}

// The website's identity and its signed pass for one push service, valid 12 hours and reused until 1 hour before the end.
async function newKeys() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const j = await crypto.subtle.exportKey('jwk', k.privateKey);
  return { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), priv: j.d };
}
export async function signJwt(id, aud, exp) {
  const p = unb64u(id.pub);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), d: id.priv }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64u(enc.encode(JSON.stringify({ aud, exp, sub: SUBJECT })));
  return head + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)));
}

// ───────────────────────── Database ─────────────────────────
const pushReady = env => !!(env.EMAIL_KEY && env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
async function rpc(env, fn, args) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + env.SUPABASE_ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ k: env.EMAIL_KEY, ...args }),
  });
  if (!r.ok) { const e = new Error('db_' + r.status); e.status = r.status; throw e }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function identity(env) {
  let id = (await rpc(env, 'push_identity', {}))[0];
  if (!id) { const k = await newKeys(); id = (await rpc(env, 'push_identity', { new_pub: k.pub, new_priv: k.priv }))[0] }
  return id;
}

// ───────────────────────── Sending ─────────────────────────
// Answers 'ok', 'gone' (the device no longer exists), 'retry' (busy or down) or 'fail' (refused for good).
async function sendOne(r, id, jwt) {
  const p = pushPayload(r);
  const body = await encryptFor(r.p256dh, r.auth, JSON.stringify(p));
  let res;
  try {
    res = await fetch(r.endpoint, {
      method: 'POST', redirect: 'manual',
      headers: { authorization: 'vapid t=' + jwt + ', k=' + id.pub, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: r.kind === 'msg' ? '86400' : '43200', urgency: r.kind === 'msg' ? 'high' : 'normal' },
      body,
    });
    await res.body?.cancel();
  } catch (e) { return 'retry' }
  if (res.ok) return 'ok';
  if (res.status === 404 || res.status === 410) return 'gone';
  return res.status === 429 || res.status >= 500 ? 'retry' : 'fail';
}

export async function pushDue(env) {
  if (!pushReady(env)) return { off: true };
  const rows = await rpc(env, 'push_due', { max_rows: BATCH }) || [];
  if (new Date().getUTCMinutes() === 7) await rpc(env, 'push_tidy', {}).catch(() => {});
  if (!rows.length) return { sent: 0 };
  const id = await identity(env), now = Math.floor(Date.now() / 1000), jwts = {};
  for (const aud of new Set(rows.map(r => new URL(r.endpoint).origin))) {
    const old = id.jwts && id.jwts[aud];
    if (old && old.exp > now + 3600) { jwts[aud] = old.t; continue }
    const exp = now + 12 * 3600;
    jwts[aud] = await signJwt(id, aud, exp);
    await rpc(env, 'push_jwt', { aud, tok: jwts[aud], exp }).catch(() => {});
  }
  const res = await Promise.all(rows.map(r => sendOne(r, id, jwts[new URL(r.endpoint).origin]).catch(() => 'fail')));
  const ids = rows.filter((_, i) => res[i] !== 'retry').map(r => r.id), gone = rows.filter((_, i) => res[i] === 'gone').map(r => r.sub_id);
  await rpc(env, 'push_done', { ids, gone });
  return { sent: res.filter(x => x === 'ok').length, res };
}

// ───────────────────────── Web addresses ─────────────────────────
const json = (body, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

export async function handlePush(request, env, url, ctx) {
  if (url.pathname === '/api/push/key') {
    if (request.method !== 'GET') return json({ error: 'method' }, 405);
    if (!pushReady(env)) return json({ on: false });
    try { const id = await identity(env); return id ? json({ on: true, key: id.pub }, 200, 'public, max-age=3600') : json({ on: false }) }
    catch (e) { return json({ on: false }) } // 018 not run yet
  }
  if (url.pathname === '/api/push/kick') {
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({ error: 'origin' }, 403);
    // 4 seconds later: someone with the chat open has read the message by then and gets no notification.
    if (pushReady(env)) ctx.waitUntil(new Promise(ok => setTimeout(ok, 4000)).then(() => pushDue(env)).catch(() => {}));
    return json({ ok: true }, 202);
  }
  return json({ error: 'not_found' }, 404);
}
