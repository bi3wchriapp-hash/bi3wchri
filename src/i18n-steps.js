// From/To sheet with scroll wheels for the price, mileage and year filters. Pulaar and Wolof fall back to French.
// stN/stO: short names of the new and old ouguiya shown in each price step ("200 new · 2,000 old").
export const T_STEPS = {
  ar: { bFrom: 'من', bTo: 'إلى', rReset: 'إعادة ضبط', kmU: 'كم', kmLeU: 'كم أو أقل', kmGeU: 'كم أو أكثر', fPrice: 'السعر', stN: 'جديدة', stO: 'قديمة', pMin: 'أقل سعر', pMax: 'أعلى سعر', pFrom: 'من', pTo: 'إلى',
    kmLe: n => n + ' كم أو أقل', kmGe: n => n + ' كم أو أكثر', kmRng: (a, b) => a + ' – ' + b + ' كم' },
  fr: { bFrom: 'De', bTo: 'À', rReset: 'Réinitialiser', kmU: 'km', kmLeU: 'km ou moins', kmGeU: 'km ou plus', fPrice: 'Prix', stN: 'MRU', stO: 'UM', pMin: 'Prix min', pMax: 'Prix max', pFrom: 'de', pTo: 'à',
    kmLe: n => n + ' km ou moins', kmGe: n => n + ' km ou plus', kmRng: (a, b) => a + ' – ' + b + ' km' },
  en: { bFrom: 'From', bTo: 'To', rReset: 'Reset', kmU: 'km', kmLeU: 'km or less', kmGeU: 'km or more', fPrice: 'Price', stN: 'new', stO: 'old', pMin: 'Min price', pMax: 'Max price', pFrom: 'from', pTo: 'to',
    kmLe: n => n + ' km or less', kmGe: n => n + ' km or more', kmRng: (a, b) => a + ' – ' + b + ' km' },
  de: { bFrom: 'Ab', bTo: 'Bis', rReset: 'Zurücksetzen', kmU: 'km', kmLeU: 'km oder weniger', kmGeU: 'km oder mehr', fPrice: 'Preis', stN: 'neu', stO: 'alt', pMin: 'Preis ab', pMax: 'Preis bis', pFrom: 'ab', pTo: 'bis',
    kmLe: n => 'bis ' + n + ' km', kmGe: n => 'ab ' + n + ' km', kmRng: (a, b) => a + ' – ' + b + ' km' },
  es: { bFrom: 'Desde', bTo: 'Hasta', rReset: 'Restablecer', kmU: 'km', kmLeU: 'km o menos', kmGeU: 'km o más', fPrice: 'Precio', stN: 'MRU', stO: 'UM', pMin: 'Precio mín.', pMax: 'Precio máx.', pFrom: 'desde', pTo: 'hasta',
    kmLe: n => n + ' km o menos', kmGe: n => n + ' km o más', kmRng: (a, b) => a + ' – ' + b + ' km' },
  ff: { fPrice: 'Coggu' },
  wo: { fPrice: 'Njëg' }
};
