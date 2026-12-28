// SoukMR e-mail notifications (migration 017).
//
// A member may add an e-mail address in Account (signing in still uses the phone number only).
//  • POST /api/email/start   e-mails a 6-digit code to the address; the member types it in the app,
//                            and the database (email_confirm) checks it.
//  • Every 2 minutes (Cloudflare "cron", see wrangler.jsonc) the Worker asks the database which chats have
//    unread messages or price offers for a member with e-mails on, and sends one e-mail per chat.
//    The database decides who gets what and keeps the anti-spam limits (see 017_email_notifications.sql).
//  • /api/email/unsub        the unsubscribe link in every e-mail (also Gmail's one-click unsubscribe).
//
// Sending uses Resend (free plan: 100 e-mails a day, 3,000 a month, no advertising added to the e-mails).
// Two secrets are set in Cloudflare, never in the code: RESEND_API_KEY (from resend.com) and
// EMAIL_KEY (made by migration 017). Until both exist, everything here quietly stays off.

const SITE = 'https://soukmr.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LANGS = ['ar', 'fr', 'en', 'de', 'es', 'ff', 'wo'];
// Pulaar and Wolof use the French texts, as in the app.
const FALLBACK = { ff: 'fr', wo: 'fr' };

export const emailOn = env => !!(env.RESEND_API_KEY && env.EMAIL_KEY && env.SUPABASE_URL && env.SUPABASE_ANON_KEY);

// ───────────────────────── Texts ─────────────────────────
const TX = {
  ar: {
    colon: ': ',
    dir: 'rtl',
    msg1: n => n + ' أرسل لك رسالة على SoukMR',
    msgN: (n, c) => c + ' رسائل جديدة من ' + n + ' على SoukMR',
    offer: n => n + ' قدّم لك عرض سعر على SoukMR',
    accept: n => n + ' قبل السعر على SoukMR',
    about: 'بخصوص الإعلان',
    open: 'افتح المحادثة',
    noReply: 'لا تردّ على هذا البريد: أجب في المحادثة على soukmr.com.',
    why: 'تصلك هذه الرسالة لأنك فعّلت إشعارات البريد في حسابك على SoukMR.',
    stop: 'إيقاف هذه الرسائل',
    orAcc: 'أو أوقفها من «حسابي» في التطبيق.',
    codeSubj: c => 'رمزك في SoukMR: ' + c,
    codeH: 'تأكيد بريدك الإلكتروني',
    codeP: 'اكتب هذا الرمز في SoukMR لتأكيد عنوان بريدك. الرمز صالح لمدة 15 دقيقة.',
    codeIgnore: 'إذا لم تطلب هذا الرمز، تجاهل هذه الرسالة: لن يحدث شيء.',
    unsubQ: 'إيقاف رسائل SoukMR على هذا البريد؟',
    unsubBtn: 'نعم، أوقفها',
    unsubDone: 'تم. لن تصلك رسائل عن المحادثات بعد الآن.',
    unsubBack: 'يمكنك إعادة تفعيلها في أي وقت من «حسابي».',
    unsubBad: 'هذا الرابط لم يعد صالحًا. يمكنك إيقاف الرسائل من «حسابي» في التطبيق.',
    toSite: 'الذهاب إلى SoukMR',
  },
  fr: {
    colon: ' : ',
    dir: 'ltr',
    msg1: n => n + ' vous a envoyé un message sur SoukMR',
    msgN: (n, c) => c + ' nouveaux messages de ' + n + ' sur SoukMR',
    offer: n => n + ' vous a fait une offre de prix sur SoukMR',
    accept: n => n + ' a accepté le prix sur SoukMR',
    about: 'À propos de l’annonce',
    open: 'Ouvrir la discussion',
    noReply: 'Ne répondez pas à cet e-mail : répondez dans la discussion sur soukmr.com.',
    why: 'Vous recevez cet e-mail car vous avez activé les notifications par e-mail dans votre compte SoukMR.',
    stop: 'Ne plus recevoir ces e-mails',
    orAcc: 'ou désactivez-les dans « Mon compte ».',
    codeSubj: c => 'Votre code SoukMR : ' + c,
    codeH: 'Confirmez votre adresse e-mail',
    codeP: 'Tapez ce code dans SoukMR pour confirmer votre adresse e-mail. Il est valable 15 minutes.',
    codeIgnore: 'Si vous n’avez pas demandé ce code, ignorez cet e-mail : rien ne se passera.',
    unsubQ: 'Ne plus recevoir les e-mails de SoukMR à cette adresse ?',
    unsubBtn: 'Oui, arrêter',
    unsubDone: 'C’est fait. Vous ne recevrez plus d’e-mails sur vos discussions.',
    unsubBack: 'Vous pouvez les réactiver à tout moment dans « Mon compte ».',
    unsubBad: 'Ce lien n’est plus valable. Vous pouvez arrêter les e-mails dans « Mon compte ».',
    toSite: 'Aller sur SoukMR',
  },
  en: {
    colon: ': ',
    dir: 'ltr',
    msg1: n => n + ' sent you a message on SoukMR',
    msgN: (n, c) => c + ' new messages from ' + n + ' on SoukMR',
    offer: n => n + ' made you a price offer on SoukMR',
    accept: n => n + ' accepted the price on SoukMR',
    about: 'About the ad',
    open: 'Open the chat',
    noReply: 'Please don’t reply to this email: answer in the chat on soukmr.com.',
    why: 'You get this email because you turned on email notifications in your SoukMR account.',
    stop: 'Stop these emails',
    orAcc: 'or switch them off in “My account”.',
    codeSubj: c => 'Your SoukMR code: ' + c,
    codeH: 'Confirm your email address',
    codeP: 'Type this code in SoukMR to confirm your email address. It works for 15 minutes.',
    codeIgnore: 'If you didn’t ask for this code, ignore this email: nothing will happen.',
    unsubQ: 'Stop SoukMR emails to this address?',
    unsubBtn: 'Yes, stop them',
    unsubDone: 'Done. You won’t get emails about your chats any more.',
    unsubBack: 'You can turn them back on at any time in “My account”.',
    unsubBad: 'This link no longer works. You can stop the emails in “My account”.',
    toSite: 'Go to SoukMR',
  },
  de: {
    colon: ': ',
    dir: 'ltr',
    msg1: n => n + ' hat dir auf SoukMR geschrieben',
    msgN: (n, c) => c + ' neue Nachrichten von ' + n + ' auf SoukMR',
    offer: n => n + ' hat dir auf SoukMR einen Preis vorgeschlagen',
    accept: n => n + ' hat den Preis auf SoukMR angenommen',
    about: 'Zur Anzeige',
    open: 'Chat öffnen',
    noReply: 'Bitte antworte nicht auf diese E-Mail, sondern im Chat auf soukmr.com.',
    why: 'Du bekommst diese E-Mail, weil du in deinem SoukMR-Konto E-Mail-Benachrichtigungen eingeschaltet hast.',
    stop: 'Diese E-Mails abbestellen',
    orAcc: 'oder in „Mein Konto“ ausschalten.',
    codeSubj: c => 'Dein SoukMR-Code: ' + c,
    codeH: 'Bestätige deine E-Mail-Adresse',
    codeP: 'Gib diesen Code in SoukMR ein, um deine E-Mail-Adresse zu bestätigen. Er gilt 15 Minuten.',
    codeIgnore: 'Wenn du diesen Code nicht angefordert hast, ignoriere diese E-Mail: Es passiert nichts.',
    unsubQ: 'Keine SoukMR-E-Mails mehr an diese Adresse?',
    unsubBtn: 'Ja, abbestellen',
    unsubDone: 'Erledigt. Du bekommst keine E-Mails mehr zu deinen Chats.',
    unsubBack: 'Du kannst sie jederzeit in „Mein Konto“ wieder einschalten.',
    unsubBad: 'Dieser Link gilt nicht mehr. Du kannst die E-Mails in „Mein Konto“ ausschalten.',
    toSite: 'Zu SoukMR',
  },
  es: {
    colon: ': ',
    dir: 'ltr',
    msg1: n => n + ' te ha enviado un mensaje en SoukMR',
    msgN: (n, c) => c + ' mensajes nuevos de ' + n + ' en SoukMR',
    offer: n => n + ' te ha hecho una oferta de precio en SoukMR',
    accept: n => n + ' ha aceptado el precio en SoukMR',
    about: 'Sobre el anuncio',
    open: 'Abrir el chat',
    noReply: 'No respondas a este correo: contesta en el chat de soukmr.com.',
    why: 'Recibes este correo porque activaste los avisos por correo en tu cuenta de SoukMR.',
    stop: 'Dejar de recibir estos correos',
    orAcc: 'o desactívalos en «Mi cuenta».',
    codeSubj: c => 'Tu código de SoukMR: ' + c,
    codeH: 'Confirma tu correo electrónico',
    codeP: 'Escribe este código en SoukMR para confirmar tu correo. Vale durante 15 minutos.',
    codeIgnore: 'Si no pediste este código, ignora este correo: no pasará nada.',
    unsubQ: '¿Dejar de recibir correos de SoukMR en esta dirección?',
    unsubBtn: 'Sí, dejar de recibirlos',
    unsubDone: 'Hecho. Ya no recibirás correos sobre tus chats.',
    unsubBack: 'Puedes volver a activarlos cuando quieras en «Mi cuenta».',
    unsubBad: 'Este enlace ya no es válido. Puedes desactivar los correos en «Mi cuenta».',
    toSite: 'Ir a SoukMR',
  },
};
// "Your ads expire soon" (migration 019). n = how many ads, d = the first date.
const EXP = {
  ar: { loc: 'ar-MR-u-nu-latn', h: n => (n === 1 ? 'إعلانك على SoukMR ينتهي قريبًا' : n === 2 ? 'إعلانان لك على SoukMR ينتهيان قريبًا' : n + (n % 100 >= 3 && n % 100 <= 10 ? ' إعلانات' : ' إعلانًا') + ' لك على SoukMR تنتهي قريبًا'),
    p: (n, d) => (n === 1 ? 'سيتوقف إعلانك عن الظهور يوم ' + d + '. جدّده بضغطة واحدة ليبقى منشورًا.' : 'سيتوقف أولها عن الظهور يوم ' + d + '. جدّدها بضغطة واحدة لتبقى منشورة.'),
    more: n => 'وغيرها (' + n + ')', b: 'افتح إعلاناتي', s: 'إذا بعت الغرض، ضع علامة «تم البيع» على الإعلان.' },
  fr: { loc: 'fr-FR', h: n => (n === 1 ? 'Votre annonce sur SoukMR expire bientôt' : n + ' de vos annonces sur SoukMR expirent bientôt'),
    p: (n, d) => (n === 1 ? 'Votre annonce ne sera plus visible après le ' + d + '. Renouvelez-la en un geste pour la garder en ligne.' : 'La première ne sera plus visible après le ' + d + '. Renouvelez-les en un geste pour les garder en ligne.'),
    more: n => 'et ' + n + (n === 1 ? ' autre' : ' autres'), b: 'Ouvrir mes annonces', s: 'Déjà vendu ? Marquez l’annonce comme vendue.' },
  en: { loc: 'en-GB', h: n => (n === 1 ? 'Your ad on SoukMR expires soon' : n + ' of your ads on SoukMR expire soon'),
    p: (n, d) => (n === 1 ? 'Your ad will no longer be visible after ' + d + '. Renew it with one tap to keep it online.' : 'The first one will no longer be visible after ' + d + '. Renew them with one tap to keep them online.'),
    more: n => 'and ' + n + ' more', b: 'Open my ads', s: 'Already sold? Mark the ad as sold.' },
  de: { loc: 'de-DE', h: n => (n === 1 ? 'Deine Anzeige auf SoukMR läuft bald ab' : n + ' deiner Anzeigen auf SoukMR laufen bald ab'),
    p: (n, d) => (n === 1 ? 'Deine Anzeige ist nach dem ' + d + ' nicht mehr sichtbar. Verlängere sie mit einem Tippen, damit sie online bleibt.' : 'Die erste ist nach dem ' + d + ' nicht mehr sichtbar. Verlängere sie mit einem Tippen, damit sie online bleiben.'),
    more: n => 'und ' + n + ' weitere', b: 'Meine Anzeigen öffnen', s: 'Schon verkauft? Markiere die Anzeige als verkauft.' },
  es: { loc: 'es-ES', h: n => (n === 1 ? 'Tu anuncio en SoukMR caduca pronto' : n + ' de tus anuncios en SoukMR caducan pronto'),
    p: (n, d) => (n === 1 ? 'Tu anuncio dejará de verse después del ' + d + '. Renuévalo con un toque para que siga en línea.' : 'El primero dejará de verse después del ' + d + '. Renuévalos con un toque para que sigan en línea.'),
    more: n => 'y ' + n + ' más', b: 'Abrir mis anuncios', s: '¿Ya lo has vendido? Marca el anuncio como vendido.' },
};
const txFor = l => TX[l] || TX[FALLBACK[l]] || TX.fr;
const langOf = l => (LANGS.includes(l) ? l : 'ar');

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Names and titles come from members: keep them short and on one line in subjects.
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ───────────────────────── E-mail design ─────────────────────────
// Simple and works in every e-mail app: one white card, the SoukMR logo, one green button.
function layout(l, inner, foot) {
  const T = txFor(l), dir = T.dir, al = dir === 'rtl' ? 'right' : 'left';
  return '<!DOCTYPE html><html lang="' + l + '" dir="' + dir + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>SoukMR</title></head>'
    + '<body style="margin:0;padding:0;background:#f4f2ee;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f2ee;"><tr><td align="center" style="padding:24px 12px;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e1d9;">'
    + '<tr><td style="background:#111614;padding:16px 24px;" dir="ltr" align="left">'
    + '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
    + '<td style="padding-right:10px;"><img src="' + SITE + '/icon-192.png" width="40" height="40" alt="" style="display:block;border-radius:10px;border:0;"></td>'
    + '<td style="font-family:Segoe UI,Tahoma,Arial,sans-serif;line-height:1.1;"><span style="font-size:22px;font-weight:700;color:#facc15;">Souk</span><span style="font-size:22px;font-weight:700;color:#3ee27a;">MR</span>'
    + '<br><span style="font-size:13px;color:#cfcac2;" dir="rtl">بيع و شري</span></td></tr></table></td></tr>'
    + '<tr><td dir="' + dir + '" align="' + al + '" style="padding:28px 24px 8px;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#141414;font-size:16px;line-height:1.55;text-align:' + al + ';">' + inner + '</td></tr>'
    + '<tr><td dir="' + dir + '" align="' + al + '" style="padding:8px 24px 24px;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#706c65;font-size:12px;line-height:1.5;text-align:' + al + ';border-top:1px solid #efece6;">' + foot + '</td></tr>'
    + '</table></td></tr></table></body></html>';
}
const button = (href, label) =>
  '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 18px;"><tr><td style="background:#0f8a5f;border-radius:12px;">'
  + '<a href="' + esc(href) + '" style="display:inline-block;padding:14px 26px;font-family:Segoe UI,Tahoma,Arial,sans-serif;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;">' + esc(label) + '</a></td></tr></table>';

export function unsubUrl(tok, l) { return SITE + '/api/email/unsub?t=' + encodeURIComponent(tok) + '&l=' + langOf(l) }
// No language in the link: the language chosen on the member's phone or computer stays as it is.
export function chatUrl(conv) { return SITE + '/#/chat/' + conv }

// The e-mail about new messages in one chat. r = one row of email_due().
export function messageEmail(r) {
  const l = langOf(r.lang), T = txFor(l);
  const name = clean(r.from_name, 40) || 'SoukMR', title = clean(r.ad_title, 80), n = Math.max(1, Number(r.n) || 1);
  const act = r.offer_act || '';
  const subject = act === 'offer' || act === 'counter' ? T.offer(name) : act === 'accept' ? T.accept(name) : n > 1 ? T.msgN(name, n) : T.msg1(name);
  const link = chatUrl(r.conv), unsub = unsubUrl(r.unsub, l);
  const preview = clean(r.body, 200);
  const inner = '<h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#141414;">' + esc(subject) + '</h1>'
    + (title ? '<p style="margin:0 0 12px;color:#706c65;font-size:14px;">' + esc(T.about + T.colon) + '<b style="color:#141414;" dir="auto">' + esc(title) + '</b></p>' : '')
    + (preview ? '<div dir="auto" style="background:#f4f2ee;border-radius:12px;padding:12px 14px;font-size:15px;color:#141414;white-space:pre-wrap;word-break:break-word;">' + esc(preview) + '</div>' : '')
    + button(link, T.open)
    + '<p style="margin:0;color:#706c65;font-size:13px;">' + esc(T.noReply) + '</p>';
  const foot = esc(T.why) + '<br><a href="' + esc(unsub) + '" style="color:#0f8a5f;">' + esc(T.stop) + '</a> ' + esc(T.orAcc);
  const text = subject + '\n\n' + (title ? T.about + T.colon + title + '\n' : '') + (preview ? '\n' + preview + '\n' : '') + '\n' + T.open + T.colon + link
    + '\n\n' + T.noReply + '\n\n—\n' + T.why + '\n' + T.stop + T.colon + unsub;
  return { subject, html: layout(l, inner, foot), text, unsub };
}

// The e-mail "your ads expire soon". r = one row of ad_expiry_due().
export function expiryEmail(r) {
  const l = langOf(r.lang), T = txFor(l), E = EXP[l] || EXP[FALLBACK[l]] || EXP.fr;
  const n = Math.max(1, Number(r.n) || 1), titles = (r.titles || []).slice(0, 5).map(x => clean(x, 80)).filter(Boolean);
  const day = new Date(r.first_at).toLocaleDateString(E.loc, { day: 'numeric', month: 'long', timeZone: 'Africa/Nouakchott' });
  const subject = E.h(n), p = E.p(n, day), more = n > titles.length ? E.more(n - titles.length) : '';
  const link = SITE + '/#/mine', unsub = unsubUrl(r.unsub, l);
  const inner = '<h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#141414;">' + esc(subject) + '</h1>'
    + '<div style="background:#f4f2ee;border-radius:12px;padding:12px 14px;font-size:15px;color:#141414;">'
    + titles.map(x => '<div dir="auto" style="padding:2px 0;font-weight:700;">' + esc(x) + '</div>').join('') + (more ? '<div>' + esc(more) + '</div>' : '') + '</div>'
    + '<p style="margin:14px 0 0;">' + esc(p) + '</p>' + button(link, E.b)
    + '<p style="margin:0;color:#706c65;font-size:13px;">' + esc(E.s) + '</p>';
  const foot = esc(T.why) + '<br><a href="' + esc(unsub) + '" style="color:#0f8a5f;">' + esc(T.stop) + '</a> ' + esc(T.orAcc);
  const text = subject + '\n\n' + titles.map(x => '• ' + x).join('\n') + (more ? '\n' + more : '') + '\n\n' + p + '\n\n' + E.b + T.colon + link + '\n\n' + E.s
    + '\n\n—\n' + T.why + '\n' + T.stop + T.colon + unsub;
  return { subject, html: layout(l, inner, foot), text, unsub };
}

// The e-mail with the 6-digit code that proves the address is the member's.
export function codeEmail(code, lang) {
  const l = langOf(lang), T = txFor(l);
  const inner = '<h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#141414;">' + esc(T.codeH) + '</h1>'
    + '<p style="margin:0 0 18px;">' + esc(T.codeP) + '</p>'
    + '<p dir="ltr" style="margin:0 0 18px;text-align:center;"><span style="display:inline-block;font-family:Consolas,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#141414;background:#f4f2ee;border-radius:12px;padding:12px 20px;">' + esc(code) + '</span></p>';
  const foot = esc(T.codeIgnore);
  return { subject: T.codeSubj(code), html: layout(l, inner, foot), text: T.codeH + '\n\n' + T.codeP + '\n\n' + code + '\n\n' + T.codeIgnore };
}

// ───────────────────────── Sending (Resend) ─────────────────────────
// Answers 'ok', 'retry' (busy or down: try again later) or 'fail' (refused for good).
export async function sendMail(env, { to, subject, html, text, unsub, idem }) {
  const headers = {};
  if (unsub) { headers['List-Unsubscribe'] = '<' + unsub + '>'; headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click' }
  const body = { from: env.EMAIL_FROM || 'SoukMR <notifications@soukmr.com>', to: [to], subject, html, text, headers };
  let r;
  try {
    r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json', ...(idem ? { 'idempotency-key': idem } : {}) },
      body: JSON.stringify(body),
    });
  } catch (e) { return 'retry' }
  if (r.ok) return 'ok';
  return r.status === 429 || r.status >= 500 ? 'retry' : 'fail';
}

// ───────────────────────── Database ─────────────────────────
async function rpc(env, fn, args) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + env.SUPABASE_ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((data && data.message) || 'db_' + r.status); e.status = r.status; throw e }
  return data;
}

// Who is signed in? The app sends the member's sign-in token; Supabase answers with the account.
async function signedInUser(env, request) {
  const m = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') || '');
  if (!m) return null;
  const r = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + m[1] } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u && UUID.test(u.id || '') ? u : null;
}

// ───────────────────────── Web addresses ─────────────────────────
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function page(l, inner, status = 200) {
  const T = txFor(l), dir = T.dir;
  const html = '<!DOCTYPE html><html lang="' + l + '" dir="' + dir + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex"><title>SoukMR</title><link rel="icon" href="/favicon.ico">'
    + '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4f2ee;color:#141414;font:16px/1.55 "Segoe UI",Tahoma,Arial,sans-serif;padding:20px;box-sizing:border-box}'
    + '.c{max-width:440px;width:100%;background:#fff;border:1px solid #e5e1d9;border-radius:16px;padding:28px 24px;text-align:center}'
    + '.lg{display:inline-flex;align-items:center;gap:10px;margin-bottom:18px;direction:ltr}.lg img{width:40px;height:40px;border-radius:10px}.lg b{font-size:22px}.s{color:#c8920a}.m{color:#0f8a5f}'
    + 'h1{font-size:19px;margin:0 0 10px}p{margin:0 0 16px;color:#4a4740}button,.b{display:inline-block;border:0;border-radius:12px;background:#0f8a5f;color:#fff;font:700 16px "Segoe UI",Tahoma,Arial,sans-serif;padding:13px 24px;cursor:pointer;text-decoration:none}'
    + 'a.l{color:#0f8a5f}@media (prefers-color-scheme:dark){body{background:#121212;color:#f2f0ec}.c{background:#1b1b1b;border-color:#2a2a2a}p{color:#b5b0a8}.s{color:#facc15}.m{color:#3ee27a}a.l{color:#3ee27a}}</style></head>'
    + '<body><div class="c"><div class="lg"><img src="/icon-192.png" alt=""><b><span class="s">Souk</span><span class="m">MR</span></b></div>' + inner + '</div></body></html>';
  return new Response(html, { status, headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  } });
}

async function handleUnsub(request, env, url) {
  const l = langOf(url.searchParams.get('l') || ''), T = txFor(l);
  let tok = url.searchParams.get('t') || '';
  if (request.method === 'POST') {
    // From our own page (form field t) or from the e-mail app's one-click button (t in the address).
    const f = await request.formData().catch(() => null);
    if (f && f.get('t')) tok = String(f.get('t'));
  }
  if (!UUID.test(tok)) return page(l, '<p>' + esc(T.unsubBad) + '</p><a class="b" href="/' + l + '">' + esc(T.toSite) + '</a>', 400);
  if (request.method !== 'POST') {
    // A click on the link only shows a question (some e-mail apps open links on their own to check them).
    return page(l, '<h1>' + esc(T.unsubQ) + '</h1><form method="post" action="/api/email/unsub?l=' + l + '"><input type="hidden" name="t" value="' + esc(tok) + '"><button type="submit">' + esc(T.unsubBtn) + '</button></form>');
  }
  if (!emailOn(env)) return page(l, '<p>' + esc(T.unsubBad) + '</p>', 503);
  let got;
  try { got = await rpc(env, 'email_unsub', { k: env.EMAIL_KEY, tok }) } catch (e) { return page(l, '<p>' + esc(T.unsubBad) + '</p>', 503) }
  if (!got) return page(l, '<p>' + esc(T.unsubBad) + '</p><a class="b" href="/' + l + '">' + esc(T.toSite) + '</a>', 404);
  const L = langOf(got), U = txFor(L);
  return page(L, '<h1>' + esc(U.unsubDone) + '</h1><p>' + esc(U.unsubBack) + '</p><a class="b" href="/' + L + '">' + esc(U.toSite) + '</a>');
}

async function handleStart(request, env) {
  if (!emailOn(env)) return json({ error: 'email_off' }, 503);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'email_origin' }, 403);
  const u = await signedInUser(env, request);
  if (!u) return json({ error: 'email_signin' }, 401);
  const b = await request.json().catch(() => ({}));
  const addr = String(b.email || '').trim().toLowerCase().slice(0, 254);
  let row;
  try { row = (await rpc(env, 'email_code_new', { k: env.EMAIL_KEY, uid: u.id, addr }))[0] }
  catch (e) {
    const m = /email_[a-z]+/.exec(e.message || '');
    return json({ error: m ? m[0] : 'email_failed' }, m ? 400 : 502);
  }
  if (!row || !row.code) return json({ error: 'email_failed' }, 502);
  const lang = LANGS.includes(b.lang) ? b.lang : row.lang;
  const res = await sendMail(env, { to: addr, ...codeEmail(row.code, lang) });
  if (res !== 'ok') return json({ error: 'email_send' }, 502);
  return json({ ok: true });
}

export async function handleEmail(request, env, url) {
  const p = url.pathname;
  if (p === '/api/email/on') return json({ on: emailOn(env) });
  if (p === '/api/email/unsub') {
    if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method' }, 405);
    return handleUnsub(request, env, url);
  }
  if (p === '/api/email/start') {
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    return handleStart(request, env);
  }
  return json({ error: 'not_found' }, 404);
}

// ───────────────────────── Every 2 minutes ─────────────────────────
export async function sendDue(env) {
  if (!emailOn(env)) return { off: true };
  // "Your ads expire soon", every half hour (fails quietly until migration 019 is run).
  // It has its own error handling so that it can never hold up the chat e-mails.
  if (new Date().getUTCMinutes() % 30 < 2) await sendExpiry(env).catch(() => {});
  const rows = await rpc(env, 'email_due', { k: env.EMAIL_KEY, max_rows: 40 });
  const retry = [];
  let sent = 0;
  for (const r of rows || []) {
    const m = messageEmail(r);
    const res = await sendMail(env, { to: r.to_email, subject: m.subject, html: m.html, text: m.text, unsub: m.unsub, idem: 'soukmr-msg-' + r.log_id });
    if (res === 'ok') sent++;
    else if (res === 'retry') retry.push(r.log_id);
    await new Promise(ok => setTimeout(ok, 600)); // the e-mail service takes about 2 e-mails a second
  }
  if (retry.length) await rpc(env, 'email_unlog', { k: env.EMAIL_KEY, ids: retry }).catch(() => {});
  // Once an hour, forget old log lines.
  if (new Date().getUTCMinutes() < 2) await rpc(env, 'email_tidy', { k: env.EMAIL_KEY }).catch(() => {});
  return { sent, retry: retry.length };
}

async function sendExpiry(env) {
  const rows = await rpc(env, 'ad_expiry_due', { k: env.EMAIL_KEY, max_rows: 5 });
  const retry = [];
  for (const r of rows || []) {
    const m = expiryEmail(r);
    const res = await sendMail(env, { to: r.to_email, subject: m.subject, html: m.html, text: m.text, unsub: m.unsub, idem: 'soukmr-exp-' + r.log_id });
    if (res === 'retry') retry.push(r.log_id);
    await new Promise(ok => setTimeout(ok, 600));
  }
  if (retry.length) await rpc(env, 'ad_expiry_unlog', { k: env.EMAIL_KEY, ids: retry }).catch(() => {});
}
