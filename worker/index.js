// SoukMR Worker: serves the built app (dist/) and a small API:
//  • /api/translate translates an ad's title and description into the reader's language;
//  • /api/email/* and a job every 2 minutes send e-mail notifications (see worker/email.js);
//  • /api/push/* and a job every minute send phone notifications (see worker/push.js).
//
// Cost: free. It uses Cloudflare Workers AI (free plan: 10,000 "neurons" a day, about 1,000 ads or more),
// and keeps every translation in Cloudflare's cache, so each ad is translated once per language.
// When the free amount is used up, or anything else goes wrong, the app simply shows the ad as written.
import { detectLang } from '../src/langdetect.js';
import { handleEmail, sendDue } from './email.js';
import { handlePush, pushDue } from './push.js';

// Main translator: a general AI model that reads the whole ad and its category, so words like
// "مسك" (musk, in Perfume) are understood. Backup: a plain translation model, used only if the main one fails.
const LLM = '@cf/google/gemma-4-26b-a4b-it';
const MODEL = '@cf/meta/m2m100-1.2b';
const NAMES = { ar: 'Arabic', fr: 'French', en: 'English', es: 'Spanish', de: 'German' };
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

// Reads the model's answer whatever shape it comes in, and returns { t, d } or throws.
function readLlm(r, title, descr) {
  let txt = r?.choices?.[0]?.message?.content ?? r?.response ?? '';
  if (typeof txt !== 'string') txt = JSON.stringify(txt);
  txt = txt.replace(/<think>[\s\S]*?<\/think>/g, '');
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('no_json');
  const j = JSON.parse(txt.slice(a, b + 1));
  const t = String(j.t ?? j.title ?? '').trim(), d = String(j.d ?? j.description ?? '').trim();
  const sane = (o, i) => o.length <= i.length * 4 + 40;
  if (!t || !sane(t, title) || (descr && !d) || !sane(d, descr)) throw new Error('bad_output');
  return { t, d: descr ? d : '' };
}

async function translateLlm(env, ad, from, to, title, descr) {
  const messages = [
    { role: 'system', content: 'You translate classified ads for SoukMR, a marketplace in Mauritania. Translate the title and the description of the ad from '
      + NAMES[from] + ' into ' + NAMES[to] + '. The text may contain Hassaniya (Mauritanian Arabic) words: translate their meaning. '
      + 'Use the category to understand the words. Keep brand names, model names, numbers, prices, phone numbers and place names as they are. '
      + 'Keep the line breaks. Do not add or remove anything. Answer only with JSON: {"t": "translated title", "d": "translated description"}' },
    { role: 'user', content: JSON.stringify({ category: ad.cat || '', title, description: descr }) },
  ];
  const opts = { messages, temperature: 0.1, max_completion_tokens: 3000 };
  let r;
  try { r = await env.AI.run(LLM, { ...opts, chat_template_kwargs: { enable_thinking: false } }) } // no "thinking out loud": faster, cheaper
  catch (e) { r = await env.AI.run(LLM, opts) }
  return readLlm(r, title, descr);
}

async function translateAd(env, ad, to) {
  const title = String(ad.title || ''), descr = String(ad.descr || '');
  const from = detectLang(title + '\n' + descr);
  if (!from) return { from: '', none: 'unknown' };
  if (from === to) return { from, same: true };
  const head = descr.slice(0, MAX_DESCR), tail = descr.slice(MAX_DESCR);
  try { const r = await translateLlm(env, ad, from, to, title, head); return { from, to, t: r.t, d: r.d + tail, m: 'llm' } }
  catch (e) { /* use the backup translator below */ }
  // Each line of the description is translated on its own, so the seller's line breaks survive.
  const lines = head.split('\n').map(pieces);
  const all = lines.flat();
  if (all.length > 30) return { from, none: 'long' };
  const [t, ...D] = await Promise.all([title, ...all].map(x => translateText(env, x, from, to)));
  let i = 0;
  const d = descr ? lines.map(P => P.map(() => D[i++]).join(' ')).join('\n') + tail : '';
  return { from, to, t, d, m: 'basic' };
}

async function handleTranslate(request, env, ctx) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '', to = url.searchParams.get('to') || '';
  if (!UUID.test(id) || !TO.has(to)) return json({ none: 'bad_request' }, 400);
  if (!env.AI || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ none: 'off' }, 503);

  // Only real, active ads can be translated: the text is read from the database here, never taken from the visitor.
  const q = env.SUPABASE_URL + '/rest/v1/ads?select=id,title,descr,cat,created_at,updated_at&status=eq.active&id=eq.' + id;
  const r = await fetch(q, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + env.SUPABASE_ANON_KEY } });
  if (!r.ok) return json({ none: 'db' }, 502);
  const ad = (await r.json())[0];
  if (!ad) return json({ none: 'not_found' }, 404);

  // One saved translation per ad, language and version of the ad (an edit makes a new version).
  const ver = Date.parse(ad.updated_at || ad.created_at) || 0;
  const key = new Request(url.origin + '/__tr/v2/' + id + '/' + to + '/' + ver);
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
    if (url.pathname.startsWith('/api/email/')) {
      try { return await handleEmail(request, env, url) }
      catch (e) { return json({ error: 'email_failed' }, 500) }
    }
    if (url.pathname.startsWith('/api/push/')) {
      try { return await handlePush(request, env, url, ctx) }
      catch (e) { return json({ error: 'push_failed' }, 500) }
    }
    return env.ASSETS.fetch(request);
  },
  // Two jobs (see "crons" in wrangler.jsonc), each in its own run so each has its own share of the free plan:
  // every minute phone notifications, every 2 minutes e-mails about messages and offers still unread.
  async scheduled(event, env, ctx) {
    ctx.waitUntil((event.cron === '* * * * *' ? pushDue(env) : sendDue(env)).catch(() => {}));
  },
};

export { translateAd };
