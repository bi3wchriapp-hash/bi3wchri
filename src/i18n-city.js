// "Other town" in the city lists: for towns and villages that are not in the list.
// The typed name is saved in the ad's neighbourhood field (ads.sec) with city 'other'.
// Pulaar and Wolof fall back to French for the longer sentences.
export const T_CITY = {
  ar: { f_town: 'اسم مدينتك أو قريتك', townPh: 'مثال: شنقيط', e_town: 'اكتب اسم مدينتك أو قريتك (حرفان على الأقل).', allTowns: 'كل المدن الأخرى' },
  fr: { f_town: 'Nom de votre ville ou village', townPh: 'Ex. : Chinguetti', e_town: 'Écrivez le nom de votre ville ou village (au moins 2 lettres).', allTowns: 'Toutes les autres villes' },
  en: { f_town: 'Name of your town or village', townPh: 'e.g. Chinguetti', e_town: 'Write the name of your town or village (at least 2 letters).', allTowns: 'All other towns' },
  de: { f_town: 'Name deiner Stadt oder deines Dorfes', townPh: 'z. B. Chinguetti', e_town: 'Schreibe den Namen deiner Stadt oder deines Dorfes (mindestens 2 Buchstaben).', allTowns: 'Alle anderen Orte' },
  es: { f_town: 'Nombre de tu ciudad o pueblo', townPh: 'Ej.: Chinguetti', e_town: 'Escribe el nombre de tu ciudad o pueblo (al menos 2 letras).', allTowns: 'Todas las demás ciudades' },
  ff: { f_town: 'Innde wuro maa' },
  wo: { f_town: 'Turu sa dëkk' }
};
// Name of the "Other town" entry in the other languages (keyed by its French name, like NAMES).
export const CITY_NAMES = { 'Autre ville': { de: 'Anderer Ort', es: 'Otra ciudad', ff: 'Wuro goɗngo', wo: 'Beneen dëkk' } };
// Clean a typed town name: one line, single spaces, at most 40 characters.
export const cleanTown = v => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
