// Ad translation on the reader's side. The Worker (worker/index.js) does the translating and remembers it;
// here we only decide whether an ad needs it, ask once, and keep the answer for this visit.
// Whenever anything is missing or fails, the answer is "no" and the ad is shown exactly as written.
import { detectLang, TR_TO } from './langdetect.js';

const mem = new Map();
const RETRY = 60000; // after a failure, ask again at the earliest a minute later
const keyOf = (a, to) => a.id + '|' + to + '|' + (a.ed || a.ts || 0);

// The language to translate this ad into for this reader, or '' when there is nothing to do.
export function trNeed(a, lang, live) {
  if (!live || !a || a.sample || !/^[0-9a-f-]{36}$/i.test(String(a.id))) return '';
  const to = TR_TO[lang];
  if (!to) return '';
  const from = detectLang(String(a.t || '') + '\n' + String(a.d || ''));
  return from && from !== to ? to : '';
}

export const trGet = (a, to) => mem.get(keyOf(a, to));

export function trLoad(a, to) {
  const k = keyOf(a, to), old = mem.get(k);
  if (old && (old.st !== 'no' || Date.now() - old.at < RETRY)) return old.p || Promise.resolve(old);
  const e = { st: 'wait' };
  mem.set(k, e);
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctl && ctl.abort(), 20000);
  e.p = fetch('/api/translate?id=' + encodeURIComponent(a.id) + '&to=' + to, { signal: ctl && ctl.signal })
    .then(r => r.ok ? r.json() : null)
    .then(j => (j && typeof j.t === 'string' ? Object.assign(e, { st: 'ok', from: j.from, t: j.t, d: String(j.d || '') }) : Object.assign(e, { st: j && (j.same || j.none === 'unknown') ? 'same' : 'no', at: Date.now() })))
    .catch(() => Object.assign(e, { st: 'no', at: Date.now() }))
    .finally(() => { clearTimeout(timer); delete e.p });
  return e.p;
}
