// SoukMR Worker: serves the built app (dist/) and one small API, /api/translate,
// which translates an ad's title and description into the reader's language.
//
// Cost: free. It uses Cloudflare Workers AI (free plan: 10,000 "neurons" a day, about 1,000 ads),
// and keeps every translation in Cloudflare's cache, so each ad is translated once per language.
// When the free amount is used up, or anything else goes wrong, the app simply shows the ad as written.
import { detectLang } from '../src/langdetect.js';

const MODEL = '@cf/meta/m2m100-1.2b';
const TO = new Set(['ar', 'fr', 'en', 'es', 'de']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DESCR = 3000; // longer descriptions: only the start is translated, the rest stays as written
const CHUNK = 450;      // the model works best on short pieces
const KEEP = 60 * 60 * 24 * 30; // keep a translation 30 days (a changed ad gets a new one at once)

const json = (body, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

// Split one line into short pieces at sentence ends (or spaces) so the model gets short texts.
function pieces(line) {
  const out = [];
  let rest = line.trim();
  while (rest.length > CHUNK) {
    let cut = Math.max(...['. ', '! ', '? ', '، ', '؟ ', ', '].map(m => rest.lastIndexOf(m, CHUNK)));
    if (cut < CHUNK / 3) cut = rest.lastIndexOf(' ', CHUNK);
    if (cut < CHUNK / 3) cut = CHUNK - 1;
    out.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) out.push(rest);
  return out;
}

// Text with no letters (prices, phone numbers, "2015") is kept as is.
const hasLetters = s => /\p{L}/u.test(s);

async function translateText(env, text, from, to) {
  if (!text || !hasLetters(text)) return text;
  const r = await env.AI.run(MODEL, { text, source_lang: from, target_lang: to });
  const out = String(r?.translated_text ?? '').trim();
  // An empty or runaway answer means the model got lost: show the ad as written instead.
  if (!out || out.length > text.length * 4 + 40) throw new Error('bad_output');
  return out;
}

async function translateAd(env, ad, to) {
  const title = String(ad.title || ''), descr = String(ad.descr || '');
  const from = detectLang(title + '\n' + descr);
  if (!from) return { from: '', none: 'unknown' };
  if (from === to) return { from, same: true };
  const head = descr.slice(0, MAX_DESCR), tail = descr.slice(MAX_DESCR);
  // Each line of the description is translated on its own, so the seller's line breaks survive.
  const lines = head.split('\n').map(pieces);
  const all = lines.flat();
  if (all.length > 30) return { from, none: 'long' };
  const [t, ...D] = await Promise.all([title, ...all].map(x => translateText(env, x, from, to)));
  let i = 0;
  const d = descr ? lines.map(P => P.map(() => D[i++]).join(' ')).join('\n') + tail : '';
  return { from, to, t, d };
}

async function handleTranslate(request, env, ctx) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '', to = url.searchParams.get('to') || '';
  if (!UUID.test(id) || !TO.has(to)) return json({ none: 'bad_request' }, 400);
  if (!env.AI || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ none: 'off' }, 503);

  // Only real, active ads can be translated: the text is read from the database here, never taken from the visitor.
  const q = env.SUPABASE_URL + '/rest/v1/ads?select=id,title,descr,created_at,updated_at&status=eq.active&id=eq.' + id;
  const r = await fetch(q, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + env.SUPABASE_ANON_KEY } });
  if (!r.ok) return json({ none: 'db' }, 502);
  const ad = (await r.json())[0];
  if (!ad) return json({ none: 'not_found' }, 404);

  // One saved translation per ad, language and version of the ad (an edit makes a new version).
  const ver = Date.parse(ad.updated_at || ad.created_at) || 0;
  const key = new Request(url.origin + '/__tr/v1/' + id + '/' + to + '/' + ver);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

  let out;
  try { out = await translateAd(env, ad, to) }
  catch (e) { return json({ none: 'failed' }, 503) } // not saved: tried again next time
  out.v = ver;
  ctx.waitUntil(cache.put(key, json(out, 200, 'public, max-age=' + KEEP)));
  return json(out);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/translate') {
      if (request.method !== 'GET') return json({ none: 'method' }, 405);
      try { return await handleTranslate(request, env, ctx) }
      catch (e) { return json({ none: 'failed' }, 500) }
    }
    return env.ASSETS.fetch(request);
  },
};

export { translateAd };
