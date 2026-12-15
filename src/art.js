// SoukMR "Gallery" look: original drawings for each category (no stock icons).
// Each drawing sits on a soft pastel "stage" (day) or a deep tinted stage (night).
const ART = {
car: p => `
 <ellipse cx="122" cy="142" rx="104" ry="7" fill="${p.sh}"/>
 <path d="M18 116 Q20 94 46 89 L80 69 Q90 61 106 61 L150 61 Q166 61 178 73 L198 88 Q222 92 224 110 L224 122 Q224 130 216 130 L26 130 Q18 130 18 122 Z" fill="${p.a}"/>
 <path d="M18 112 L224 112 L224 122 Q224 130 216 130 L26 130 Q18 130 18 122Z" fill="${p.b}"/>
 <path d="M86 74 L106 67 L132 67 L132 88 L72 88 Z" fill="${p.g}"/>
 <path d="M140 67 L150 67 Q161 67 169 75 L181 88 L140 88 Z" fill="${p.g}"/>
 <rect x="206" y="96" width="16" height="7" rx="3" fill="${p.l}"/>
 <rect x="18" y="98" width="10" height="7" rx="3" fill="${p.l}" opacity=".8"/>
 <circle cx="64" cy="128" r="19" fill="${p.d}"/><circle cx="64" cy="128" r="8" fill="${p.l}"/>
 <circle cx="184" cy="128" r="19" fill="${p.d}"/><circle cx="184" cy="128" r="8" fill="${p.l}"/>`,
home: p => `
 <ellipse cx="120" cy="142" rx="100" ry="7" fill="${p.sh}"/>
 <rect x="150" y="70" width="64" height="68" fill="${p.b}"/>
 <path d="M150 70 l8 -10 l8 10 l8 -10 l8 10 l8 -10 l8 10 l8 -10 l8 10Z" fill="${p.b}"/>
 <rect x="30" y="46" width="124" height="92" fill="${p.a}"/>
 <path d="M30 46 l10 -14 l10 14 l10 -14 l10 14 l10 -14 l10 14 l10 -14 l10 14 l10 -14 l10 14 l10 -14 l12 14Z" fill="${p.a}"/>
 <path d="M76 138 V104 Q76 86 92 86 Q108 86 108 104 V138Z" fill="${p.d}"/>
 <rect x="44" y="64" width="18" height="18" rx="2" fill="${p.d}"/><rect x="122" y="64" width="18" height="18" rx="2" fill="${p.d}"/>
 <rect x="172" y="88" width="20" height="14" rx="2" fill="${p.d}" opacity=".85"/>
 <path d="M30 120 H154" stroke="${p.l}" stroke-width="3" opacity=".5"/>`,
phone: p => `
 <ellipse cx="120" cy="146" rx="56" ry="6" fill="${p.sh}"/>
 <g transform="rotate(-10 120 80)">
 <rect x="84" y="8" width="76" height="136" rx="16" fill="${p.d}"/>
 <rect x="90" y="14" width="64" height="124" rx="11" fill="${p.a}"/>
 <circle cx="122" cy="40" r="20" fill="${p.l}" opacity=".9"/>
 <rect x="98" y="72" width="48" height="8" rx="4" fill="${p.l}" opacity=".7"/>
 <rect x="98" y="86" width="32" height="8" rx="4" fill="${p.l}" opacity=".45"/>
 <rect x="98" y="108" width="48" height="20" rx="8" fill="${p.b}"/>
 <rect x="110" y="18" width="24" height="6" rx="3" fill="${p.d}"/></g>`,
elec: p => `
 <ellipse cx="120" cy="144" rx="96" ry="6" fill="${p.sh}"/>
 <rect x="42" y="22" width="156" height="98" rx="10" fill="${p.d}"/>
 <rect x="50" y="30" width="140" height="82" rx="5" fill="${p.a}"/>
 <path d="M50 112 L120 52 L190 112Z" fill="${p.b}" opacity=".55"/>
 <circle cx="160" cy="54" r="12" fill="${p.l}" opacity=".85"/>
 <path d="M24 122 H216 L204 138 H36Z" fill="${p.b}"/><rect x="100" y="124" width="40" height="4" rx="2" fill="${p.d}" opacity=".4"/>`,
sofa: p => `
 <ellipse cx="120" cy="146" rx="100" ry="6" fill="${p.sh}"/>
 <rect x="44" y="50" width="152" height="54" rx="20" fill="${p.a}"/>
 <rect x="30" y="86" width="180" height="40" rx="14" fill="${p.b}"/>
 <rect x="22" y="74" width="34" height="56" rx="14" fill="${p.a}"/>
 <rect x="184" y="74" width="34" height="56" rx="14" fill="${p.a}"/>
 <path d="M120 54 V100" stroke="${p.d}" stroke-width="3" opacity=".25"/>
 <rect x="40" y="128" width="8" height="14" rx="2" fill="${p.d}"/><rect x="192" y="128" width="8" height="14" rx="2" fill="${p.d}"/>
 <rect x="150" y="62" width="30" height="26" rx="8" fill="${p.l}" opacity=".9" transform="rotate(10 165 75)"/>`,
wear: p => `
 <ellipse cx="120" cy="148" rx="70" ry="5" fill="${p.sh}"/>
 <path d="M96 14 Q120 26 144 14 L184 34 L170 62 L158 56 L172 144 H68 L82 56 L70 62 L56 34Z" fill="${p.a}"/>
 <path d="M80 80 H160 M76 104 H164 M72 128 H168" stroke="${p.b}" stroke-width="7"/>
 <path d="M80 92 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6" stroke="${p.l}" stroke-width="3" fill="none"/>
 <path d="M104 16 Q120 34 136 16" stroke="${p.d}" stroke-width="4" fill="none"/>`,
camel: p => `
 <ellipse cx="116" cy="146" rx="84" ry="6" fill="${p.sh}"/>
 <path d="M48 92 Q50 70 72 66 Q84 34 106 46 Q118 56 124 52 Q138 40 152 58 Q160 70 166 74 L174 50 Q176 30 192 28 Q206 26 212 36 L204 40 Q196 40 192 50 L184 86 Q178 104 158 104 L64 104 Q48 104 48 92Z" fill="${p.a}"/>
 <path d="M70 100 L66 144 H76 L82 100Z M96 100 L94 144 H104 L106 100Z M140 100 L140 144 H150 L150 100Z M162 98 L166 144 H176 L172 96Z" fill="${p.b}"/>
 <path d="M84 52 Q96 48 104 58 Q114 66 124 60 Q134 54 144 62 L140 74 H86Z" fill="${p.l}" opacity=".9"/>
 <path d="M86 58 H142" stroke="${p.d}" stroke-width="3" stroke-dasharray="6 5"/>
 <circle cx="200" cy="34" r="2.5" fill="${p.d}"/>`,
job: p => `
 <ellipse cx="120" cy="146" rx="86" ry="6" fill="${p.sh}"/>
 <path d="M96 40 V30 Q96 22 104 22 H136 Q144 22 144 30 V40" stroke="${p.d}" stroke-width="9" fill="none"/>
 <rect x="40" y="40" width="160" height="100" rx="14" fill="${p.a}"/>
 <path d="M40 74 H200" stroke="${p.b}" stroke-width="10"/>
 <rect x="108" y="66" width="24" height="18" rx="4" fill="${p.l}"/>`,
tool: p => `
 <ellipse cx="120" cy="146" rx="70" ry="6" fill="${p.sh}"/>
 <g transform="rotate(40 120 80)"><rect x="112" y="40" width="16" height="104" rx="8" fill="${p.a}"/>
 <path d="M96 14 Q96 44 120 44 Q144 44 144 14 L132 14 L132 28 Q120 34 108 28 L108 14Z" fill="${p.a}"/></g>
 <g transform="rotate(-40 120 80)"><rect x="113" y="20" width="14" height="70" rx="3" fill="${p.l}"/>
 <rect x="106" y="86" width="28" height="58" rx="10" fill="${p.b}"/></g>`,
gear: p => `
 <ellipse cx="120" cy="148" rx="64" ry="6" fill="${p.sh}"/>
 <circle cx="120" cy="80" r="64" fill="${p.d}"/>
 <circle cx="120" cy="80" r="64" fill="none" stroke="${p.b}" stroke-width="8" stroke-dasharray="10 8"/>
 <circle cx="120" cy="80" r="38" fill="${p.a}"/>
 <circle cx="120" cy="80" r="12" fill="${p.d}"/>
 ${[0,72,144,216,288].map(r=>`<rect x="116" y="46" width="8" height="18" rx="4" fill="${p.l}" transform="rotate(${r} 120 80)"/>`).join('')}`,
perfume: p => `
 <ellipse cx="122" cy="146" rx="92" ry="6" fill="${p.sh}"/>
 <rect x="110" y="40" width="28" height="18" rx="3" fill="${p.d}"/>
 <rect x="102" y="12" width="44" height="32" rx="8" fill="${p.c}"/>
 <rect x="110" y="18" width="8" height="20" rx="4" fill="#fff" opacity=".35"/>
 <rect x="70" y="56" width="108" height="88" rx="22" fill="${p.a}"/>
 <path d="M70 96 H178 V122 Q178 144 156 144 H92 Q70 144 70 122Z" fill="${p.b}"/>
 <rect x="84" y="66" width="12" height="56" rx="6" fill="${p.l}" opacity=".55"/>
 <rect x="104" y="80" width="40" height="22" rx="4" fill="${p.l}" opacity=".85"/>
 <rect x="186" y="112" width="40" height="30" rx="8" fill="${p.l}"/>
 <rect x="182" y="102" width="48" height="14" rx="6" fill="${p.c}"/>
 <path d="M36 142 V112 Q36 106 42 106 H50 Q56 106 56 112 V142Z" fill="${p.d}"/><path d="M40 106 V88 L52 80 V106Z" fill="${p.c}"/>`,
box: p => `
 <ellipse cx="120" cy="148" rx="80" ry="6" fill="${p.sh}"/>
 <path d="M120 20 L196 52 L120 84 L44 52Z" fill="${p.l}"/>
 <path d="M44 52 L120 84 V144 L44 112Z" fill="${p.a}"/>
 <path d="M196 52 L120 84 V144 L196 112Z" fill="${p.b}"/>
 <path d="M82 36 L158 68 V92" stroke="${p.d}" stroke-width="8" fill="none" opacity=".35"/>`
};

// Colours per category: st = day stage, sd = night stage, a/b/d/l/g = drawing colours.
export const PAL = {
  cars:{st:'#DDE4F3',sd:'#25304A',a:'#F4F3EF',b:'#D6D4CC',d:'#1A1A1A',l:'#FFD27A',g:'#9FB4D9'},
  realestate:{st:'#F3E4CC',sd:'#3A2F21',a:'#EBD3AA',b:'#D6B07A',d:'#5E3B1A',l:'#fff',g:'#fff'},
  phones:{st:'#F4DADE',sd:'#3D262B',a:'#E9A5B0',b:'#fff',d:'#2A1E24',l:'#fff',g:'#fff'},
  electronics:{st:'#D5EAE5',sd:'#1F3532',a:'#2E4A4A',b:'#9BCFC4',d:'#101A1A',l:'#F4E2B0',g:'#fff'},
  house:{st:'#EDDACB',sd:'#3B2A20',a:'#C4865F',b:'#A46946',d:'#3E2416',l:'#F6E7D3',g:'#fff'},
  fashion:{st:'#E6DCF0',sd:'#2F2642',a:'#8C68B8',b:'#E3B65A',d:'#2E1D45',l:'#fff',g:'#fff'},
  beauty:{st:'#F5E1DA',sd:'#3D2A29',a:'#F3C9B9',b:'#E39F87',c:'#D6A03F',d:'#3B2420',l:'#fff',g:'#fff'},
  animals:{st:'#EFE3C2',sd:'#3A3120',a:'#C08A4A',b:'#9A672F',d:'#3C2410',l:'#C8463C',g:'#fff'},
  jobs:{st:'#D7E7DD',sd:'#20332A',a:'#4A7360',b:'#2F5141',d:'#13241A',l:'#E9C77E',g:'#fff'},
  services:{st:'#DCE5F5',sd:'#232E45',a:'#5E80C4',b:'#2D3B5E',d:'#16203A',l:'#EBEBEB',g:'#fff'},
  parts:{st:'#E2E3E5',sd:'#2B2C30',a:'#5A5F67',b:'#C9A24A',d:'#16181B',l:'#C9A24A',g:'#fff'},
  other:{st:'#EBE2D2',sd:'#36302A',a:'#CBA878',b:'#AE8A58',d:'#3E2E17',l:'#F6E7CB',g:'#fff'}
};
const KIND = {cars:'car',realestate:'home',phones:'phone',electronics:'elec',house:'sofa',fashion:'wear',beauty:'perfume',animals:'camel',jobs:'job',services:'tool',parts:'gear',other:'box'};
// The drawing for a category, as SVG markup.
export const art = (c, cls = 'art') => {const p = PAL[c] || PAL.other;
  return '<svg class="' + cls + '" viewBox="0 0 240 160" aria-hidden="true" focusable="false">' + ART[KIND[c] || 'box'](Object.assign({sh:'rgba(0,0,0,.13)'}, p)) + '</svg>'};
// Inline CSS variables for a category's stage colours.
export const stage = c => {const p = PAL[c] || PAL.other; return '--st:' + p.st + ';--sd:' + p.sd};
