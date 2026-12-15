// Preview backend: everything stays in this browser (localStorage). Used when no Supabase keys are set.
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
};

export function createLocalBackend() {
  let uid = ls.get('bwc_me', null);
  if (!uid) { uid = 'l' + Math.random().toString(36).slice(2, 10); ls.set('bwc_me', uid) }
  let adsCb = null;
  const localAds = () => ls.get('bwc_local', []);
  const push = () => adsCb && adsCb(localAds());

  return {
    mode: 'local',
    hasChat: false,
    needsCode: false,
    async init() { return uid },
    uid: () => uid,
    async getProfile() { return ls.get('bwc_prof', null) },
    async saveProfile(p) { ls.set('bwc_prof', p) },
    async deleteAccount() { try { localStorage.removeItem('bwc_prof') } catch {} },
    async signOut() {},
    watchAds(cb) { adsCb = cb; push() },
    async saveAd(a, photos, id) {
      const rec = { ...a, img: photos[0], more: photos.length > 1 ? photos.slice(1, 5) : undefined, by: uid };
      if (!photos.length) delete rec.img;
      rec.id = id || 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      ls.set('bwc_local', [rec, ...localAds().filter(z => z.id !== rec.id)]);
      push();
      return rec.id;
    },
    async setMyAdsPhone(cc, phone) { ls.set('bwc_local', localAds().map(a => a.by === uid ? { ...a, ...(cc ? { cc } : {}), ph: phone } : a)); push() },
    async deleteAd(id) { ls.set('bwc_local', localAds().filter(a => a.id !== id)); push() },
    async report(rep) { const L = ls.get('bwc_reports', []); L.push(rep); ls.set('bwc_reports', L) },
    watchInbox() {},
    async sendMessage() { throw new Error('chat not available in preview') },
  };
}
