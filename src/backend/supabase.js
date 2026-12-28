// Live backend on Supabase: phone sign-in by SMS code, ads, photos, chat and reports.
// Tables and security rules are in supabase/schema.sql.
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'ad-photos';

export function createSupabaseBackend(url, key) {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  let uid = null;
  let myName = '';

  const publicUrl = path => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const pathOf = u => { const i = u.indexOf('/' + BUCKET + '/'); return i < 0 ? null : decodeURIComponent(u.slice(i + BUCKET.length + 2)) };

  const toAd = r => {
    const I = (r.photos || []).map(publicUrl);
    return {
      id: r.id, t: r.title, c: r.cat, city: r.city, sec: r.sec, p: r.price, neg: r.neg ? 1 : 0, d: r.descr,
      x: r.extra || {}, n: r.seller_name, cc: r.cc, ph: r.phone || '', hp: r.has_phone ?? !!r.phone, by: r.user_id,
      ts: Date.parse(r.created_at), ed: r.updated_at ? Date.parse(r.updated_at) : undefined,
      img: I[0], more: I.length > 1 ? I.slice(1) : undefined, hiddenByMod: r.status !== 'active', lk: r.like_count || 0,
      pu: r.promo_until ? Date.parse(r.promo_until) : 0, exp: r.expires_at ? Date.parse(r.expires_at) : 0,
      sale: r.sale || 'on', sold: r.sold_at ? Date.parse(r.sold_at) : 0,
    };
  };

  // Ads are read WITHOUT the phone column: since migration 014 nobody can read it directly, and a signed-in
  // member gets one seller's number through adPhone(). Until 014 is run, has_phone doesn't exist yet,
  // so fall back to the old "everything" read (which then still includes the phone).
  const AD_COLS = 'id,user_id,title,cat,city,sec,price,neg,descr,extra,photos,seller_name,cc,status,report_count,created_at,updated_at,expires_at,like_count,promo_until,has_phone';
  // Until 019 is run, sale (reserved/sold) doesn't exist yet: read without it and hide those features.
  const COLS = [AD_COLS + ',sale,sold_at', AD_COLS, '*'];
  let colsAt = 0;
  const readAds = async build => {
    for (;;) {
      const at = colsAt;
      const r = await build(sb.from('ads').select(COLS[at]), at === 0);
      if (r.error && at < COLS.length - 1 && (r.error.code === '42703' || /has_phone|sold_at|sale/.test(r.error.message || ''))) { colsAt = Math.max(colsAt, at + 1); continue }
      if (!r.error) api.hasSale = at === 0;
      return r;
    }
  };
  // Lists leave out ads sold more than a week ago (the app hides sold ads itself; the fresh ones are still
  // sent so that a list already open learns that they are sold). My own ads always come.
  const noOld = q => q.or('sale.neq.sold,sold_at.gt.' + new Date(Date.now() - 7 * 864e5).toISOString() + (uid ? ',user_id.eq.' + uid : ''));

  const SHOP_COLS = 'id,name,about,hours,city,sec,address,logo,cover,open,verified,created_at';
  const toShop = r => ({
    id: r.id, n: r.name, about: r.about || '', hours: r.hours || {}, city: r.city, sec: r.sec || '', addr: r.address || '',
    logo: r.logo ? publicUrl(r.logo) : '', cover: r.cover ? publicUrl(r.cover) : '', open: !!r.open, ver: !!r.verified,
    ts: Date.parse(r.created_at),
  });

  const dataUrlToBlob = async d => (await fetch(d)).blob();
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  // Promotion requests (migrations 011 + 016)
  const REQ_COLS = 'id,kind,ad_id,ad_title,offer,status,created_at,amount,days,order_code,wallet,tx_ref,payer_phone,paid_at,reviewed_at,refuse_reason,refuse_note,business,note,slot,headline,body,link,button,image,starts_at,ends_at';
  const promoPic = f => !f ? '' : /^[0-9a-f-]{36}\//.test(f) ? publicUrl(f) : sb.storage.from('promo').getPublicUrl(f).data.publicUrl;
  const T0 = v => v ? Date.parse(v) : 0;
  const toReq = r => ({
    id: r.id, kind: r.kind, ad: r.ad_id, adT: r.ad_title || '', offer: r.offer, st: r.status, ts: T0(r.created_at),
    amount: r.amount || 0, days: r.days || 0, code: r.order_code || '', w: r.wallet || '', tx: r.tx_ref || '', payer: r.payer_phone || '',
    paid: T0(r.paid_at), rev: T0(r.reviewed_at), why: r.refuse_reason || '', whyNote: r.refuse_note || '',
    biz: r.business || '', note: r.note || '', slot: r.slot || '', head: r.headline || '', body: r.body || '', link: r.link || '',
    btn: r.button || '', img: promoPic(r.image), start: T0(r.starts_at), end: T0(r.ends_at),
  });
  const payErr = e => { const m = /(pay_[a-z_]+|admin_only|Too many requests today)/.exec(e.message || ''); if (m) e.pay = m[1]; return e };

  // Debounced reloads driven by realtime events
  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms) } };

  // Read receipts: only the person who received a message can mark it (see migration 007).
  // One call at a time; a request that comes in meanwhile runs once more right after.
  const serial = fn => { let busy = false, again = false;
    const run = async () => { if (busy) { again = true; return } busy = true;
      try { do { again = false; await fn() } while (again) } catch {} finally { busy = false } };
    return run };
  // The offer functions answer with a short code such as offer_pending; keep it for the app to translate.
  const offerErr = e => { const m = /offer_[a-z_]+/.exec(e?.message || ''); if (m) e.offer = m[0]; return e };
  const markDelivered = serial(() => uid && sb.rpc('mark_delivered'));
  const readers = new Map();

  const api = {
    mode: 'supabase',
    hasChat: true,
    needsCode: true,
    client: sb,
    uid: () => uid,

    async init() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user?.id || null;
      return uid;
    },

    // ── E-mail notifications (migration 017 + worker/email.js). Signing in still uses the phone only. ──
    // Is it switched on? Needs the database part (017) AND the e-mail secrets in Cloudflare.
    async emailOn() {
      if (!uid) return false;
      const [w, s] = await Promise.all([
        fetch('/api/email/on', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        sb.rpc('email_status'),
      ]);
      return !!(w && w.on && !s.error);
    },
    // { email: confirmed address or null, notify: true/false, pending: address waiting for its code or null }
    async emailStatus() {
      const { data, error } = await sb.rpc('email_status');
      if (error) throw error;
      return data || { email: null, notify: true, pending: null };
    },
    // E-mails a 6-digit code to the address. Errors carry a short code in .email (email_wait, email_bad…).
    async emailStart(email, lang) {
      const { data } = await sb.auth.getSession();
      const tok = data.session?.access_token;
      if (!tok) { const e = new Error('email_signin'); e.email = 'email_signin'; throw e }
      let r, j = null;
      try {
        r = await fetch('/api/email/start', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ email, lang }) });
        j = await r.json().catch(() => null);
      } catch (x) { const e = new Error('email_failed'); e.email = 'email_failed'; throw e }
      if (!r.ok || !j || !j.ok) { const c = (j && j.error) || 'email_failed'; const e = new Error(c); e.email = c; throw e }
    },
    // Answers 'ok' or a short code: email_bad_code, email_expired, email_tries, email_nocode.
    async emailConfirm(code) {
      const { data, error } = await sb.rpc('email_confirm', { code });
      if (error) throw error;
      return data;
    },
    async emailNotify(on) { const { error } = await sb.rpc('email_set_notify', { on_: !!on }); if (error) throw error },
    async emailRemove() { const { error } = await sb.rpc('email_remove'); if (error) throw error },

    onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => { const n = s?.user?.id || null; if (n !== uid) { uid = n; cb(uid) } }) },

    async sendCode(cc, phone) {
      const { error } = await sb.auth.signInWithOtp({ phone: '+' + cc + phone });
      if (error) throw error;
    },

    async verifyCode(cc, phone, token) {
      const { data, error } = await sb.auth.verifyOtp({ phone: '+' + cc + phone, token, type: 'sms' });
      if (error) throw error;
      uid = data.user.id;
      return uid;
    },

    async signInPassword(cc, phone, password) {
      const { data, error } = await sb.auth.signInWithPassword({ phone: '+' + cc + phone, password });
      if (error) throw error;
      uid = data.user.id;
      return uid;
    },

    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error && error.code !== 'same_password') throw error;
    },

    async signOut() { await sb.auth.signOut(); uid = null },

    async getProfile() {
      if (!uid) return null;
      const { data } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (!data) return null;
      myName = data.name;
      return { n: data.name, cc: data.cc, ph: data.phone, city: data.city, sec: data.sec, lang: data.lang };
    },

    async saveProfile(p) {
      if (!uid) throw new Error('not signed in');
      const { error } = await sb.from('profiles').upsert({ id: uid, name: p.n, cc: p.cc, phone: p.ph || '', city: p.city, sec: p.sec || '', lang: p.lang || 'ar' });
      if (error) throw error;
      myName = p.n;
    },

    // Only the language, so a change on one device follows the account to the next.
    async saveLang(l) {
      if (!uid) return;
      const { error } = await sb.from('profiles').update({ lang: l }).eq('id', uid);
      if (error) throw error;
    },

    async deleteAccount() {
      if (!uid) return;
      // Storage can't list folders for app users, so collect the photo paths from the user's own ads.
      const { data: mine } = await sb.from('ads').select('photos').eq('user_id', uid);
      const files = (mine || []).flatMap(r => r.photos || []);
      if (api.hasShops) {
        const { data: sh } = await sb.from('shops').select('logo,cover').eq('id', uid).maybeSingle();
        if (sh) files.push(...[sh.logo, sh.cover].filter(Boolean));
      }
      if (files.length) await sb.storage.from(BUCKET).remove(files);
      const { error } = await sb.rpc('delete_me');
      if (error) throw error;
      await sb.auth.signOut({ scope: 'local' }); // the user no longer exists on the server
      uid = null;
    },

    watchAds(cb, onError) {
      const load = async () => {
        const { data, error } = await readAds((q, s) => (s ? noOld(q) : q).order('created_at', { ascending: false }).limit(500));
        if (error) { onError && onError(error); return }
        cb(data.map(toAd).filter(a => !a.hiddenByMod || a.by === uid));
      };
      load();
      // Refresh every minute while the page is visible, and when the visitor comes back to it.
      // (Live push of ads was turned off in migration 014 because it sent whole rows, phone included.)
      setInterval(() => { if (document.visibilityState === 'visible') load() }, 60000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load() });
      api.reloadAds = load;
    },

    // The newest ads of one category (a category page shows more than the home feed's 500).
    async fetchCat(cat) {
      const { data, error } = await readAds((q, s) => (s ? noOld(q) : q).eq('cat', cat).order('created_at', { ascending: false }).limit(500));
      if (error) throw error;
      return data.map(toAd).filter(a => !a.hiddenByMod || a.by === uid);
    },

    // photos: list of image URLs already stored, or data: URLs of new photos (max 5, Pro sellers 10: checked by the database)
    async saveAd(a, photos, id) {
      if (!uid) throw new Error('not signed in');
      const paths = [];
      for (const p of photos.slice(0, 10)) {
        if (p.startsWith('data:')) {
          const path = uid + '/' + rid() + '.jpg';
          const { error } = await sb.storage.from(BUCKET).upload(path, await dataUrlToBlob(p), { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (error) throw error;
          paths.push(path);
        } else {
          const path = pathOf(p);
          if (path) paths.push(path);
        }
      }
      const row = {
        title: a.t, cat: a.c, city: a.city, sec: a.sec || '', price: a.p, neg: !!a.neg, descr: a.d || '',
        extra: a.x || {}, photos: paths, seller_name: a.n, cc: a.cc || '222', phone: a.ph || '',
      };
      if (id) {
        const { data: old } = await sb.from('ads').select('photos').eq('id', id).maybeSingle();
        const { error } = await sb.from('ads').update(row).eq('id', id);
        if (error) throw error;
        const gone = (old?.photos || []).filter(p => !paths.includes(p));
        if (gone.length) sb.storage.from(BUCKET).remove(gone);
      } else {
        const { data, error } = await sb.from('ads').insert(row).select('id').single();
        if (error) throw error;
        id = data.id;
      }
      api.reloadAds && api.reloadAds();
      return id;
    },

    // Show (cc + number) or hide (empty number) the phone on all of this user's ads.
    async setMyAdsPhone(cc, phone) {
      if (!uid) return;
      const { error } = await sb.from('ads').update(cc ? { cc, phone } : { phone: '' }).eq('user_id', uid);
      if (error) throw error;
      api.reloadAds && api.reloadAds();
    },

    async deleteAd(id) {
      const { data: old } = await sb.from('ads').select('photos').eq('id', id).maybeSingle();
      const { error } = await sb.from('ads').delete().eq('id', id);
      if (error) throw error;
      if (old?.photos?.length) sb.storage.from(BUCKET).remove(old.photos);
      api.reloadAds && api.reloadAds();
    },

    async report(rep) {
      const { error } = await sb.from('reports').insert({ ad_id: rep.ad, reason: rep.r, note: rep.note || '' });
      if (error && error.code === '23505') { const e = new Error('duplicate'); e.dup = true; throw e }
      if (error) throw error;
    },

    // ── Paid promotion (migration 011): featured ads, business banners, prices, requests ──
    // Everything the app needs at once. Fails (and the app hides promotion) until migration 011 is run.
    async promo() {
      const [b, o] = await Promise.all([
        sb.from('promo_banners').select('id,slot,advertiser,title,body,image,link,button,ends_at').limit(100),
        sb.from('promo_offers').select('key,kind,days,price,slot,sort,free_until').order('sort'),
      ]);
      if (b.error) throw b.error;
      if (o.error) throw o.error;
      // Pictures you upload are in Storage > promo; pictures sent by a business with their request stay in their own folder.
      const pic = f => !f ? '' : /^[0-9a-f-]{36}\//.test(f) ? publicUrl(f) : sb.storage.from('promo').getPublicUrl(f).data.publicUrl;
      return {
        banners: b.data.map(r => ({ id: r.id, slot: r.slot, adv: r.advertiser, t: r.title, b: r.body, img: pic(r.image), link: r.link || '', btn: r.button, end: Date.parse(r.ends_at) })),
        offers: o.data.map(r => ({ k: r.key, kind: r.kind, days: r.days, price: r.price, slot: r.slot, free: r.free_until ? Date.parse(r.free_until) : 0 })),
      };
    },
    // Featured ads that are older than the newest 500 still need to be shown first.
    async fetchPromoted() {
      const { data, error } = await readAds(q => q.gt('promo_until', new Date().toISOString()).limit(60));
      if (error) throw error;
      return data.map(toAd).filter(a => !a.hiddenByMod);
    },
    // One seller's phone number, for a signed-in member (limited per day by the database).
    // null when the ad has no number to show. err.code 'phone_limit' when the daily limit is reached.
    async adPhone(id) {
      if (!uid) return null;
      const { data, error } = await sb.rpc('ad_phone', { ad: id });
      if (error) { const m = /phone_[a-z_]+/.exec(error.message || ''); if (m) error.phone = m[0]; throw error }
      const r = Array.isArray(data) ? data[0] : data;
      return r && r.phone ? { cc: r.cc, ph: r.phone } : null;
    },
    promoHit(id, kind) { sb.rpc('promo_hit', { banner: id, kind }).then(() => {}, () => {}) },
    // r: {kind:'ad'|'banner', ad, offer, business, note, slot, headline, body, link, button, pic (data: URL)}
    // Returns the saved request (the database sets the amount, the order code and the status).
    async requestPromo(r) {
      if (!uid) throw new Error('not signed in');
      const row = { kind: r.kind, ad_id: r.kind === 'ad' ? r.ad : null, offer: r.offer || '', business: r.business || '', note: r.note || '' };
      if (api.hasPay && r.kind === 'banner') {
        Object.assign(row, { slot: r.slot || '', headline: r.headline || '', body: r.body || '', link: r.link || null, button: r.button || '' });
        if (r.pic) {
          const path = uid + '/banner-' + rid() + '.jpg';
          const { error } = await sb.storage.from(BUCKET).upload(path, await dataUrlToBlob(r.pic), { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (error) throw error;
          row.image = path;
        }
      }
      const { data, error } = await sb.from('promo_requests').insert(row).select(api.hasPay ? REQ_COLS : 'id,kind,ad_id,offer,status,created_at').single();
      if (error) { if (row.image) sb.storage.from(BUCKET).remove([row.image]); throw error }
      return toReq(data);
    },
    // My requests (newest first), with their payment state.
    async myPromoRequests() {
      if (!uid) return [];
      let { data, error } = await sb.from('promo_requests').select(REQ_COLS).eq('user_id', uid).order('created_at', { ascending: false }).limit(50);
      if (error) {
        // Before migration 016 the payment columns don't exist yet.
        ({ data, error } = await sb.from('promo_requests').select('id,kind,ad_id,offer,status,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(50));
        if (error) throw error;
        api.hasPay = false;
      } else api.hasPay = true;
      return data.map(toReq);
    },

    // ── Paying for a promotion (migration 016): pay to SoukMR's wallet number, type the transaction number ──
    hasPay: false,
    // SoukMR's Bankily / Masrvi / Sedad numbers: [{w, num, holder}]
    async payAccounts() {
      const { data, error } = await sb.from('pay_accounts').select('wallet,number,holder,sort').order('sort');
      if (error) throw error;
      api.hasPay = true;
      return data.map(r => ({ w: r.wallet, num: r.number, holder: r.holder }));
    },
    // err.pay = 'pay_tx_used' | 'pay_tx' | 'pay_phone' | 'pay_wallet' | 'pay_closed' …
    async payPromo(id, wallet, tx, payer) {
      const { error } = await sb.rpc('promo_pay', { req: id, wallet, tx, payer: payer || null });
      if (error) throw payErr(error);
    },
    async cancelPromo(id) {
      const { error } = await sb.rpc('promo_cancel', { req: id });
      if (error) throw payErr(error);
    },

    // ── SoukMR admin (migration 016). Every function is refused by the database for non-admins. ──
    async isAdmin() {
      if (!uid) return false;
      const { data, error } = await sb.rpc('is_app_admin');
      return !error && data === true;
    },
    async adminCounts() {
      const { data, error } = await sb.rpc('admin_promo_counts');
      if (error) throw error;
      return data;
    },
    // which: 'check' (paid, to approve) | 'unpaid' | 'done' (history)
    async adminList(which) {
      const { data, error } = await sb.rpc('admin_promo_list', { which });
      if (error) throw error;
      return data.map(r => ({ ...toReq(r), uid: r.user_id, name: r.name, phone: r.phone, adPhoto: r.ad_photo ? publicUrl(r.ad_photo) : '', adTitle: r.ad_title, txSeen: r.tx_seen }));
    },
    async adminApprove(id) { const { error } = await sb.rpc('admin_promo_approve', { req: id }); if (error) throw payErr(error) },
    async adminRefuse(id, reason, note) { const { error } = await sb.rpc('admin_promo_refuse', { req: id, reason, note: note || '' }); if (error) throw payErr(error) },
    async adminRunning() {
      const { data, error } = await sb.rpc('admin_promo_running');
      if (error) throw error;
      return data.map(r => ({ kind: r.kind, ref: r.ref, t: r.title, who: r.who, img: r.photo ? (r.kind === 'ad' ? publicUrl(r.photo) : promoPic(r.photo)) : '', slot: r.slot, end: Date.parse(r.ends_at), views: r.views, clicks: r.clicks }));
    },
    async adminStop(kind, ref) { const { error } = await sb.rpc('admin_promo_stop', { kind, ref }); if (error) throw error },
    async adminSetPay(wallet, number, holder) { const { error } = await sb.rpc('admin_set_pay_account', { wallet, number, holder: holder || '' }); if (error) throw payErr(error) },


    // ── Pro accounts / shops (migration 015). A member with an open shop is a Pro seller. ──
    // Until 015 is run the table doesn't exist: hasShops stays false and the app shows no Pro features.
    hasShops: false,
    // All open shops, small version for badges on cards: [{id, n, logo, ver, city}]
    async shops() {
      const { data, error } = await sb.from('shops').select('id,name,logo,verified,city').eq('open', true).limit(5000);
      if (error) throw error;
      api.hasShops = true;
      return data.map(r => ({ id: r.id, n: r.name, logo: r.logo ? publicUrl(r.logo) : '', ver: !!r.verified, city: r.city }));
    },
    // One shop in full (null when there is none or it is closed and not mine).
    async shop(id) {
      const { data, error } = await sb.from('shops').select(SHOP_COLS).eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? toShop(data) : null;
    },
    async myShop() {
      if (!uid) return null;
      return api.shop(uid);
    },
    // s: {n, about, hours, city, sec, addr, logo, cover}; logo/cover are a stored URL, a data: URL of a new picture, or ''.
    async saveShop(s, open = true) {
      if (!uid) throw new Error('not signed in');
      const { data: old } = await sb.from('shops').select('logo,cover').eq('id', uid).maybeSingle();
      const had = !!old;
      const pic = async (v, name) => {
        if (!v) return '';
        if (!v.startsWith('data:')) return pathOf(v) || '';
        const path = uid + '/shop-' + name + '-' + rid() + '.jpg';
        const { error } = await sb.storage.from(BUCKET).upload(path, await dataUrlToBlob(v), { contentType: 'image/jpeg', cacheControl: '31536000' });
        if (error) throw error;
        return path;
      };
      const row = {
        name: s.n, about: s.about || '', hours: s.hours || {}, city: s.city || 'nkc', sec: s.sec || '',
        address: s.addr || '', logo: await pic(s.logo, 'logo'), cover: await pic(s.cover, 'cover'), open,
      };
      // Insert the first time, update after (members may not change the id column, so no upsert).
      const { data, error } = had
        ? await sb.from('shops').update(row).eq('id', uid).select(SHOP_COLS).single()
        : await sb.from('shops').insert({ id: uid, ...row }).select(SHOP_COLS).single();
      if (error) throw error;
      const gone = [old?.logo, old?.cover].filter(f => f && f !== row.logo && f !== row.cover);
      if (gone.length) sb.storage.from(BUCKET).remove(gone);
      return toShop(data);
    },
    // Switch between Pro (open shop) and private (shop closed, everything kept for later).
    async setShopOpen(open) {
      if (!uid) return;
      const { error } = await sb.from('shops').update({ open }).eq('id', uid);
      if (error) throw error;
    },
    // All online ads of one seller (a seller page shows more than what the home feed holds).
    async fetchSeller(id) {
      const { data, error } = await readAds(q => q.eq('user_id', id).order('created_at', { ascending: false }).limit(500));
      if (error) throw error;
      return data.map(toAd).filter(a => !a.hiddenByMod || a.by === uid);
    },

    // ── Reserved / sold, renewing, and the seller's numbers (migration 019) ──
    hasSale: false,
    // state: 'on' | 'reserved' | 'sold'
    async setSale(id, state) {
      const { error } = await sb.rpc('ad_set_sale', { ad: id, state });
      if (error) throw error;
      api.reloadAds && api.reloadAds();
    },
    // Renew one ad, or all of mine that are due (id = null). Returns how many were renewed.
    async renewAd(id) {
      const { data, error } = await sb.rpc('ad_renew', id ? { ad: id } : {});
      if (error) throw error;
      return data || 0;
    },
    // Counts one view per person, ad and day. who = a random number kept in this browser.
    adView(id, who) { sb.rpc('ad_view', { ad: id, who }).then(() => {}, () => {}) },
    // Map: ad id -> {v: views, w: views in the last 7 days, c: chats, o: price offers}
    async adStats() {
      const { data, error } = await sb.rpc('my_ad_stats');
      if (error) throw error;
      return new Map(data.map(r => [r.ad_id, { v: +r.views, w: +r.week, c: +r.chats, o: +r.offers }]));
    },

    // ── Likes (a like is a favourite that the seller and others can count) ──
    hasLikes: true,
    // Ids of the ads I liked.
    async myLikes() {
      if (!uid) return [];
      const { data, error } = await sb.from('ad_likes').select('ad_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      return data.map(r => r.ad_id);
    },
    async like(id, on) {
      if (!uid) throw new Error('not signed in');
      const { error } = on ? await sb.from('ad_likes').insert({ ad_id: id }) : await sb.from('ad_likes').delete().eq('ad_id', id).eq('user_id', uid);
      if (error && error.code !== '23505') throw error; // 23505 = already liked
    },

    // ── Star ratings ──
    // Public summary of one person: {avg, n}
    async ratingOf(who) {
      const { data, error } = await sb.from('user_ratings').select('avg,n').eq('user_id', who).maybeSingle();
      if (error) throw error;
      return { avg: data ? Number(data.avg) : 0, n: data ? data.n : 0 };
    },
    // The stars I gave this person (0 = none) and whether I may rate them (we both wrote in a chat).
    async myRating(who) {
      if (!uid || who === uid) return { stars: 0, can: false };
      const [r, c] = await Promise.all([
        sb.from('ratings').select('stars').eq('user_id', who).eq('rater_id', uid).maybeSingle(),
        sb.rpc('can_rate', { target: who }),
      ]);
      if (r.error) throw r.error;
      if (c.error) throw c.error;
      return { stars: r.data ? r.data.stars : 0, can: !!c.data };
    },
    // stars 1-5 saves or changes my rating; 0 removes it.
    async rate(who, stars) {
      if (!uid) throw new Error('not signed in');
      const { error } = stars
        ? await sb.from('ratings').upsert({ user_id: who, rater_id: uid, stars }, { onConflict: 'user_id,rater_id' })
        : await sb.from('ratings').delete().eq('user_id', who).eq('rater_id', uid);
      if (error) throw error;
    },

    // Messages in the app's flat shape: {chat, ad, adT, w, wn, x, ts, f, fn}
    watchInbox(cb) {
      const load = async () => {
        if (!uid) { cb([]); return }
        const { data: convs } = await sb.from('conversations').select('*').order('created_at', { ascending: false }).limit(200);
        if (!convs?.length) { cb([]); return }
        const byId = new Map(convs.map(c => [c.id, c]));
        const ids = [...byId.keys()];
        const [{ data: msgs }, offs] = await Promise.all([
          sb.from('messages').select('*').in('conversation_id', ids).order('created_at', { ascending: false }).limit(1000),
          sb.from('price_offers').select('id,conversation_id,from_id,to_id,price,status,created_at').in('conversation_id', ids).order('id', { ascending: false }).limit(1000),
        ]);
        // Price offers need migration 013; until it is run the app simply doesn't offer them.
        if (!offs.error) api.hasOffers = true;
        const offers = new Map((offs.data || []).map(o => [o.id, { id: o.id, chat: o.conversation_id, f: o.from_id, to: o.to_id, p: Number(o.price), st: o.status, ts: Date.parse(o.created_at) }]));
        cb((msgs || []).map(m => {
          const c = byId.get(m.conversation_id); const iAmBuyer = c.buyer_id === uid;
          return { chat: c.id, ad: c.ad_id, adT: c.ad_title, w: iAmBuyer ? c.seller_id : c.buyer_id, wn: iAmBuyer ? c.seller_name : c.buyer_name,
            x: m.body, ts: Date.parse(m.created_at), f: m.sender_id, fn: m.sender_name, id: String(m.id),
            rc: 'read_at' in m, dl: !!m.delivered_at, rd: !!m.read_at,
            oa: m.offer_act || '', of: m.offer_id ? offers.get(m.offer_id) || null : null };
        }));
        // My app has now received the messages sent to me: tell the senders (2 ticks).
        if ((msgs || []).some(m => m.sender_id !== uid && 'delivered_at' in m && !m.delivered_at)) markDelivered();
      };
      api.reloadInbox = load;
      // Are price offers switched on (migration 013)? Signed-out visitors may not read offers at all,
      // so asking would only print a 401 error in the browser: the feature exists for them, no question needed.
      // Signed-in people get the answer here (and again from load() below).
      if (!uid) api.hasOffers = true;
      else sb.from('price_offers').select('id').limit(1).then(r => { if (!r.error || r.error.code === '42501') api.hasOffers = true }, () => {});
      load();
      const reload = debounce(load, 200);
      let joined = false;
      sb.channel('inbox').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, reload)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, reload)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversations' }, reload)
        // After a lost connection the live link comes back, but what was sent meanwhile isn't replayed: fetch it.
        .subscribe(st => { if (st === 'SUBSCRIBED') { if (joined) reload(); joined = true } });
      // Phones pause the live link when the app is in the background or the screen is off.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reload() });
      addEventListener('online', reload);
      addEventListener('focus', reload);
      setInterval(() => { if (document.visibilityState === 'visible') load() }, 30000);
    },

    // ── Price offers (migration 013). Errors carry a short code in .offer (see offerErr). ──
    hasOffers: false,
    // Propose a price in this chat (view.key) or, for a new chat, about view.ad. Returns the chat id.
    async makeOffer(view, price, fromName) {
      if (!uid) throw new Error('not signed in');
      const { data, error } = await sb.rpc('offer_make', { conv: view.key || null, ad: view.key ? null : view.ad, price, my_name: fromName || myName });
      if (error) throw offerErr(error);
      try { api.reloadInbox && await api.reloadInbox() } catch {}
      return data;
    },
    // act: accept | refuse | close (refuse for good) | counter (with price) | withdraw
    async answerOffer(id, act, price, fromName) {
      if (!uid) throw new Error('not signed in');
      const { error } = await sb.rpc('offer_answer', { offer: id, act, price: price ?? null, my_name: fromName || myName });
      if (error) throw offerErr(error);
      try { api.reloadInbox && await api.reloadInbox() } catch {}
    },

    // I saw the messages sent to me in this conversation (2 coloured ticks for the sender).
    async markRead(convId) {
      if (!uid || !convId) return;
      if (!readers.has(convId)) readers.set(convId, serial(() => uid && sb.rpc('mark_read', { conv: convId })));
      return readers.get(convId)();
    },

    // view: {key, ad, adT, w, wn}; key is a conversation id, or null for a new chat. Returns the conversation id.
    async sendMessage(view, text, fromName) {
      let key = view.key;
      if (!key) {
        const { data: found } = await sb.from('conversations').select('id').eq('ad_id', view.ad).eq('buyer_id', uid).maybeSingle();
        if (found) key = found.id;
        else {
          const { data, error } = await sb.from('conversations').insert({
            ad_id: view.ad, ad_title: String(view.adT || '').slice(0, 80), buyer_id: uid, seller_id: view.w,
            buyer_name: fromName || myName, seller_name: view.wn || '',
          }).select('id').single();
          if (error) throw error;
          key = data.id;
        }
      }
      const { error } = await sb.from('messages').insert({ conversation_id: key, body: text, sender_name: fromName || myName });
      if (error) throw error;
      // Wait for the refreshed list so the sent message is on screen before we return.
      try { api.reloadInbox && await api.reloadInbox() } catch {}
      return key;
    },
  };
  return api;
}
