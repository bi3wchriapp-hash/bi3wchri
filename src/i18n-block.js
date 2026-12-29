// Texts for blocking a user (migration 010) and accepting the terms of use.
// Google Play and Apple both require these for apps with user posts and chat.
// Pulaar and Wolof fall back to French until a native speaker checks a translation.
// agreeH and postTermsH contain fixed links (HTML), never user text.
export const T_BLOCK = {
ar: {blk:'حظر هذا المستخدم',unblk:'إلغاء الحظر',blkQ:n=>'حظر '+n+'؟ لن ترى إعلاناته ولا رسائله، ولن يستطيع مراسلتك.',blkDone:n=>'تم حظر '+n,unblkDone:n=>'تم إلغاء حظر '+n,blkYou:n=>'لقد حظرت '+n+'.',blkT:'المستخدمون المحظورون',e_blk:'تعذّر الحظر، حاول مرة أخرى.',e_cantMsg:'لا يمكنك مراسلة هذا الشخص.',termsL:'شروط الاستخدام',
  agreeH:'أوافق على <a href="/terms.html" target="_blank" rel="noopener">شروط الاستخدام</a> و<a href="/privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a>.',e_agree:'وافق على شروط الاستخدام للمتابعة.',
  postTermsH:'بنشر الإعلان فإنك توافق على <a href="/terms.html" target="_blank" rel="noopener">شروط الاستخدام</a>.'},
fr: {blk:'Bloquer cet utilisateur',unblk:'Débloquer',blkQ:n=>'Bloquer '+n+' ? Vous ne verrez plus ses annonces ni ses messages, et cette personne ne pourra plus vous écrire.',blkDone:n=>'Utilisateur bloqué : '+n,unblkDone:n=>'Utilisateur débloqué : '+n,blkYou:n=>'Vous avez bloqué '+n+'.',blkT:'Utilisateurs bloqués',e_blk:'Action impossible, réessayez.',e_cantMsg:'Vous ne pouvez pas écrire à cette personne.',termsL:'Conditions d’utilisation',
  agreeH:'J’accepte les <a href="/terms.html" target="_blank" rel="noopener">conditions d’utilisation</a> et la <a href="/privacy.html" target="_blank" rel="noopener">politique de confidentialité</a>.',e_agree:'Acceptez les conditions d’utilisation pour continuer.',
  postTermsH:'En publiant, vous acceptez les <a href="/terms.html" target="_blank" rel="noopener">conditions d’utilisation</a>.'},
en: {blk:'Block this user',unblk:'Unblock',blkQ:n=>'Block '+n+'? You will no longer see their ads or messages, and they can no longer message you.',blkDone:n=>'Blocked: '+n,unblkDone:n=>'Unblocked: '+n,blkYou:n=>'You blocked '+n+'.',blkT:'Blocked users',e_blk:'That did not work, try again.',e_cantMsg:'You can’t message this person.',termsL:'Terms of use',
  agreeH:'I accept the <a href="/terms.html" target="_blank" rel="noopener">terms of use</a> and the <a href="/privacy.html" target="_blank" rel="noopener">privacy policy</a>.',e_agree:'Accept the terms of use to continue.',
  postTermsH:'By publishing, you accept the <a href="/terms.html" target="_blank" rel="noopener">terms of use</a>.'},
de: {blk:'Nutzer blockieren',unblk:'Blockierung aufheben',blkQ:n=>n+' blockieren? Du siehst dann keine Anzeigen und Nachrichten mehr von dieser Person, und sie kann dir nicht mehr schreiben.',blkDone:n=>'Blockiert: '+n,unblkDone:n=>'Nicht mehr blockiert: '+n,blkYou:n=>'Du hast '+n+' blockiert.',blkT:'Blockierte Nutzer',e_blk:'Das hat nicht geklappt, versuche es noch einmal.',e_cantMsg:'Du kannst dieser Person nicht schreiben.',termsL:'Nutzungsbedingungen',
  agreeH:'Ich akzeptiere die <a href="/terms.html" target="_blank" rel="noopener">Nutzungsbedingungen</a> und die <a href="/privacy.html" target="_blank" rel="noopener">Datenschutzerklärung</a>.',e_agree:'Akzeptiere die Nutzungsbedingungen, um fortzufahren.',
  postTermsH:'Mit dem Veröffentlichen akzeptierst du die <a href="/terms.html" target="_blank" rel="noopener">Nutzungsbedingungen</a>.'},
es: {blk:'Bloquear a este usuario',unblk:'Desbloquear',blkQ:n=>'¿Bloquear a '+n+'? Ya no verás sus anuncios ni sus mensajes, y no podrá escribirte.',blkDone:n=>'Bloqueado: '+n,unblkDone:n=>'Desbloqueado: '+n,blkYou:n=>'Has bloqueado a '+n+'.',blkT:'Usuarios bloqueados',e_blk:'No se pudo, inténtalo de nuevo.',e_cantMsg:'No puedes escribir a esta persona.',termsL:'Condiciones de uso',
  agreeH:'Acepto las <a href="/terms.html" target="_blank" rel="noopener">condiciones de uso</a> y la <a href="/privacy.html" target="_blank" rel="noopener">política de privacidad</a>.',e_agree:'Acepta las condiciones de uso para continuar.',
  postTermsH:'Al publicar, aceptas las <a href="/terms.html" target="_blank" rel="noopener">condiciones de uso</a>.'},
};
