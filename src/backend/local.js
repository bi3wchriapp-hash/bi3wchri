// Preview backend: everything stays in this browser (localStorage). Used when no Supabase keys are set.
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
};

export function createLocalBackend() {
  let uid = ls.get('bwc_me', null);
  if (!uid) { uid = 'l' + Math.random().toString(36).slice(2, 10); ls.set('bwc_me', uid) }
  let adsCb = null;
  const localAds = () => ls.get('bwc_local', []).map(a => ({ exp: (a.ts || Date.now()) + 60 * 864e5, sale: 'on', ...a }));
  const change = (id, x) => { ls.set('bwc_local', localAds().map(a => (id ? a.id === id : a.exp - Date.now() <= 7 * 864e5 && a.sale !== 'sold') ? { ...a, ...x } : a)); push() };
  const push = () => adsCb && adsCb(localAds());

  return {
    mode: 'local',
    hasChat: false,
    needsCode: false,
    async init() { return uid },
    uid: () => uid,
    async getProfile() { return ls.get('bwc_prof', null) },
    async saveProfile(p) { ls.set('bwc_prof', p) },
    async saveLang(l) { const p = ls.get('bwc_prof', null); if (p) ls.set('bwc_prof', { ...p, lang: l }) },
    async deleteAccount() { try { localStorage.removeItem('bwc_prof'); localStorage.removeItem('bwc_shop') } catch {} },
    async signOut() {},
    watchAds(cb) { adsCb = cb; push() },
    async saveAd(a, photos, id) {
      const old = id && localAds().find(z => z.id === id);
      const rec = { ...(old ? { exp: old.exp, sale: old.sale, sold: old.sold } : {}), ...a, img: photos[0], more: photos.length > 1 ? photos.slice(1, 10) : undefined, by: uid };
      if (!photos.length) delete rec.img;
      rec.id = id || 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      ls.set('bwc_local', [rec, ...localAds().filter(z => z.id !== rec.id)]);
      push();
      return rec.id;
    },
    async setMyAdsPhone(cc, phone) { ls.set('bwc_local', localAds().map(a => a.by === uid ? { ...a, ...(cc ? { cc } : {}), ph: phone } : a)); push() },
    async deleteAd(id) { ls.set('bwc_local', localAds().filter(a => a.id !== id)); push() },
    // Reserved / sold and renewing (preview): in this browser only. No numbers, nobody else sees these ads.
    hasSale: true,
    async setSale(id, state) { change(id, { sale: state, sold: state === 'sold' ? Date.now() : 0 }) },
    async renewAd(id) { change(id, { exp: Date.now() + 60 * 864e5 }); return 1 },
    async adStats() { return new Map() },
    async report(rep) { const L = ls.get('bwc_reports', []); L.push(rep); ls.set('bwc_reports', L) },
    // Preview of paid promotion: two demo ads featured, one demo banner on the Cars page.
    async promo() {
      return {
        banners: [{ id: 1, slot: 'cars', adv: 'Garage Al Amal', t: 'Vidange + diagnostic offerts', b: 'Tevragh Zeina · ouvert 7j/7 · pièces d’origine', img: '', link: 'tel:+22220000000', btn: 'Appeler', end: Date.now() + 864e5 * 20 }],
        offers: [{ k: 'ad3', kind: 'ad', days: 3, price: 100, slot: '', free: Date.parse('2027-01-15T00:00:00Z') }, { k: 'ad7', kind: 'ad', days: 7, price: 200, slot: '', free: Date.parse('2027-01-15T00:00:00Z') }, { k: 'ad30', kind: 'ad', days: 30, price: 600, slot: '', free: Date.parse('2027-01-15T00:00:00Z') },
          { k: 'cat30', kind: 'banner', days: 30, price: 3000, slot: 'category', free: Date.parse('2027-01-15T00:00:00Z') }, { k: 'home30', kind: 'banner', days: 30, price: 6000, slot: 'home', free: Date.parse('2027-01-15T00:00:00Z') }],
        demoFeatured: ['s2', 's6'],
      };
    },
    promoHit() {},
    async requestPromo(r) { const L = ls.get('bwc_preq', []); L.unshift({ id: Date.now(), kind: r.kind, ad: r.ad || null, offer: r.offer, st: 'new', ts: Date.now() }); ls.set('bwc_preq', L.slice(0, 50)) },
    async myPromoRequests() { return ls.get('bwc_preq', []) },
    // Pro accounts (preview): my shop lives in this browser only.
    hasShops: true,
    async shops() { const s = ls.get('bwc_shop', null); return s && s.open ? [{ id: uid, n: s.n, logo: s.logo, ver: false, city: s.city }] : [] },
    async shop(id) { const s = ls.get('bwc_shop', null); return id === uid && s ? { ...s, id: uid } : null },
    async myShop() { const s = ls.get('bwc_shop', null); return s ? { ...s, id: uid } : null },
    async saveShop(s, open = true) { const r = { ...s, id: uid, open, ver: false, ts: ls.get('bwc_shop', {}).ts || Date.now() }; ls.set('bwc_shop', r); return r },
    async setShopOpen(open) { const s = ls.get('bwc_shop', null); if (s) ls.set('bwc_shop', { ...s, open }) },
    async fetchSeller(id) { return localAds().filter(a => a.by === id) },
    watchInbox() {},
    async sendMessage() { throw new Error('chat not available in preview') },
  };
}
