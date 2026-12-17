// Guesses the language an ad is written in, so it can be translated for readers of other languages.
// Used by the app (to skip asking when the ad is already in the reader's language) and by the Worker.
// Answers 'ar', 'fr', 'en', 'es', 'de', or '' when it can't tell (then the ad is shown as written).

// Short, very common words, plus everyday marketplace words. Words shared by two languages are left out.
const WORDS = {
  fr: 'le les des une est et pour avec dans sur pas très tres bon bonne bien neuf neuve état etat prix vendre vends vend à au aux du je nous vous il elle chambre chambres maison voiture jamais occasion porté porte utilisé utilise propre location louer cuisine salon quartier marché garantie mois jour avec livraison possible urgent excellent excellente qualité qualite plus moins tout toute tous'.split(' '),
  en: 'the and for with in on is are not very good great new used condition price sell selling sale for rent room rooms house car never clean kitchen month day delivery available brand original warranty only one this that it my your we you'.split(' '),
  es: 'el los las una y para con es muy bueno buena nuevo nueva estado precio vendo venta casa coche nunca usado alquiler habitación cocina mes día entrega disponible solo esto mi su'.split(' '),
  de: 'der die das und für mit ist nicht sehr gut neu neue gebraucht zustand preis verkaufe verkauf haus auto nie zimmer küche monat tag lieferung verfügbar nur ein eine mein ich wir sie'.split(' '),
  // Wolof and Pulaar can't be translated well yet: recognise them so they are shown as written.
  wo: 'ak ci dafa dafay nga ngi yi bi gi woon dinaa dinga mën bëgg jënd jaay xaalis rekk waaw déedéet'.split(' '),
  ff: 'e ko ɗum ɗo ngam ɓe nde ndee haa jogii yiɗi soodde yeeyde'.split(' '),
};
const SET = Object.fromEntries(Object.entries(WORDS).map(([l, w]) => [l, new Set(w)]));
// Letters only one of the Latin languages uses.
const MARKS = { fr: /[éèêëàâçîïôûùœ]/, es: /[ñ¿¡áíóú]/, de: /[äöüß]/, wo: /[ëñŋ]/, ff: /[ɓɗŋƴ]/ };

export function detectLang(text) {
  const s = String(text || '');
  const arabic = (s.match(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
  const latin = (s.match(/[A-Za-zÀ-ʯ]/g) || []).length;
  if (!arabic && !latin) return '';
  if (arabic >= latin) return 'ar';
  const words = s.toLowerCase().split(/[^a-zß-ʯ']+/).filter(Boolean);
  const score = {};
  for (const l in SET) {
    score[l] = words.reduce((n, w) => n + (SET[l].has(w) ? 1 : 0), 0) + (MARKS[l] && MARKS[l].test(s.toLowerCase()) ? 1 : 0);
  }
  const best = Object.keys(score).sort((a, b) => score[b] - score[a]);
  // Need at least one clue, and a clear winner; otherwise don't guess.
  if (!score[best[0]] || score[best[0]] === score[best[1]]) return '';
  return best[0] === 'wo' || best[0] === 'ff' ? '' : best[0];
}

// Languages the translator can write into. Pulaar and Wolof readers see the app's French, so they get French.
export const TR_TO = { ar: 'ar', fr: 'fr', en: 'en', es: 'es', de: 'de', ff: 'fr', wo: 'fr' };
