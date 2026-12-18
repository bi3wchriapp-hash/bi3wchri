// "For you": learns what this visitor likes from what they open, like, search and filter.
// Everything stays in this browser (localStorage key bwc_taste). Nothing is sent to the server.
// Interest fades with time (half-life 3 weeks) so the feed follows what the person looks at now.
import { XF, CATX } from './fields.js';

const KEY = 'bwc_taste', OFF = 'bwc_perso_off', HL = 21 * 864e5, MAXK = 60, MAXSEEN = 30;
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.v === 1 ? v : null } catch { return null } };
const blank = () => ({ v: 1, cat: {}, x: {}, city: {}, q: {}, pr: {}, seen: [] });
let T = load() || blank();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)) } catch {} };
const now = () => Date.now();
const eff = (e, t = now()) => (e ? e[0] * Math.pow(0.5, (t - e[1]) / HL) : 0);
function bump(map, k, w) {
  if (k == null || k === '') return;
  const t = now(); map[k] = [eff(map[k], t) + w, t];
  const ks = Object.keys(map);
  if (ks.length > MAXK) ks.sort((a, b) => eff(map[a], t) - eff(map[b], t)).slice(0, ks.length - MAXK).forEach(k2 => delete map[k2]);
}
// The detail values of an ad worth learning: brand, type, rent/buy… (+ the model name typed by the seller).
function feats(a) {
  const x = a.x || {}, out = [];
  for (const k of CATX[a.c] || []) {
    const d = XF[k], v = x[k];
    if (v == null || v === '') continue;
    if (d && d.o) out.push(a.c + '|' + k + '|' + v);
    else if (k === 'model') out.push(a.c + '|model|' + String(v).trim().toLowerCase().slice(0, 30));
  }
  return out;
}
const words = s => String(s || '').toLowerCase().split(/[\s,.;:!?()«»"'’\-_/]+/).filter(w => w.length >= 3 && !/^\d+$/.test(w)).slice(0, 6);

export const on = () => { try { return !localStorage.getItem(OFF) } catch { return true } };
export function setOn(v) { try { v ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1') } catch {} if (!v) clear() }
export function clear() { T = blank(); try { localStorage.removeItem(KEY) } catch {} }
// Is there enough to say something about this person?
export const known = () => on() && Object.keys(T.cat).some(k => eff(T.cat[k]) >= 2);

// Signals. w: 1 = glance (open a category), 3 = opened an ad, 5 = liked, 6 = contacted the seller.
export function ad(a, w = 3) {
  if (!on() || !a || !a.c) return;
  bump(T.cat, a.c, w);
  for (const f of feats(a)) bump(T.x, f, w * 0.8);
  if (a.city) bump(T.city, a.city, w * 0.4);
  if (a.p != null && a.p !== '' && +a.p > 0) {
    const l = Math.log(+a.p), e = T.pr[a.c];
    T.pr[a.c] = e ? [e[0] + (l - e[0]) * Math.min(0.5, w / (e[1] + w)), Math.min(20, e[1] + w / 3)] : [l, w / 3];
  }
  save();
}
export function viewed(a) {
  if (!on() || !a) return;
  T.seen = [a.id, ...T.seen.filter(i => i !== a.id)].slice(0, MAXSEEN);
  ad(a, 3);
}
export function category(c) { if (on() && c) { bump(T.cat, c, 1); save() } }
export function filter(c, k, v) { if (on() && c && XF[k] && XF[k].o && v) { bump(T.x, c + '|' + k + '|' + v, 2); bump(T.cat, c, 1); save() } }
export function place(city) { if (on() && city) { bump(T.city, city, 2); save() } }
export function search(q) { if (!on()) return; const W = words(q); if (!W.length) return; for (const w of W) bump(T.q, w, 2); save() }
export const seen = () => (on() ? T.seen.slice() : []);
export function forget(id) { T.seen = T.seen.filter(i => i !== id); save() }

// How well an ad fits this person: 0 (nothing known) to about 1.
// A frozen copy: later clicks do not change the scores it gives.
export function scorer() {
  const T = JSON.parse(JSON.stringify(load() || blank())), t = now(), mx = m => Math.max(1e-9, ...Object.values(m).map(e => eff(e, t)));
  const mc = mx(T.cat), mxx = mx(T.x), mci = mx(T.city), mq = mx(T.q);
  const Q = Object.keys(T.q);
  return a => {
    if (!on()) return 0;
    let s = 0.45 * eff(T.cat[a.c], t) / mc;
    const F = feats(a); if (F.length) { let fx = 0; for (const f of F) fx += eff(T.x[f], t) / mxx; s += 0.25 * Math.min(1, fx) }
    if (a.city) s += 0.1 * eff(T.city[a.city], t) / mci;
    const e = T.pr[a.c]; if (e && a.p != null && a.p !== '' && +a.p > 0) s += 0.1 * Math.exp(-Math.abs(Math.log(+a.p) - e[0])) * Math.min(1, e[1] / 2);
    if (Q.length) { const tx = String(a.t || '').toLowerCase() + ' ' + Object.values(a.x || {}).join(' ').toLowerCase(); let b = 0; for (const w of Q) if (tx.includes(w)) b = Math.max(b, eff(T.q[w], t) / mq); s += 0.1 * b }
    return s;
  };
}
// Ads like this one (same category, same brand/type, same town, similar price). Works without any history.
export function similar(a, list, n = 8) {
  const F = new Set(feats(a)), lp = a.p != null && a.p !== '' && +a.p > 0 ? Math.log(+a.p) : null;
  return list.filter(b => b.id !== a.id && b.c === a.c).map(b => {
    let s = 1; for (const f of feats(b)) if (F.has(f)) s += 1;
    if (b.city === a.city && (a.city !== 'other' || String(b.sec || '').trim().toLowerCase() === String(a.sec || '').trim().toLowerCase())) s += 0.5;
    if (lp != null && b.p != null && +b.p > 0) s += Math.exp(-Math.abs(Math.log(+b.p) - lp));
    return [s + Math.max(0, 1 - (now() - b.ts) / (60 * 864e5)) * 0.3, b];
  }).sort((x, y) => y[0] - x[0]).slice(0, n).map(x => x[1]);
}
