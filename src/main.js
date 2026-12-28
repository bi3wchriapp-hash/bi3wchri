// SoukMR (Bi3 w Chri) · app logic. Data comes from Supabase when VITE_SUPABASE_URL/ANON_KEY are set,
// otherwise from this browser only (preview mode with demo ads).
import './style.css';
import { ic, CATS, CITIES, sects, T, SAMPLES } from './data.js';
import { art, stage } from './art.js';
let inVT=false; // true while a category switch animation runs
let popFav=''; // the heart that was just tapped (plays a small pop)
import { XF, CATX, TILE, MAIN, SECOND, cleanX, optsFor, shown, DEPS } from './fields.js';
import { LOCALE, FALLBACK, NAMES } from './i18n-extra.js';
import { cleanTown } from './i18n-city.js';
import { PROMO_ON } from './config.js';
import { createLocalBackend } from './backend/local.js';
import { createSupabaseBackend } from './backend/supabase.js';
import { registerSW } from 'virtual:pwa-register';
import * as taste from './taste.js';
import { trNeed, trGet, trLoad } from './translate.js';

const SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const backend = SB_URL && SB_KEY ? createSupabaseBackend(SB_URL, SB_KEY) : createLocalBackend();
const live = backend.mode === 'supabase';
if (import.meta.env.PROD) registerSW({ immediate: true });

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
// Language: soukmr.com/fr, /wo, /AR/ … or ?lang=fr opens the site in that language (and remembers it).
// Rule: the language chosen on this phone/computer wins. When signed in, a change is also saved to the account,
// so another device that never chose a language opens in it.
const LANGS=['ar','fr','en','de','es','ff','wo'];
const urlLang=(()=>{const seg=location.pathname.replace(/^\/+|\/+$/g,'').toLowerCase(),q=(new URLSearchParams(location.search).get('lang')||'').toLowerCase();
  const c=LANGS.includes(seg)?seg:LANGS.includes(q)?q:'';
  if(location.pathname!=='/'||new URLSearchParams(location.search).has('lang')){const sp=new URLSearchParams(location.search);sp.delete('lang');history.replaceState(null,'','/'+(String(sp)?'?'+sp:'')+location.hash)}
  return c})();
// The link in a notification e-mail: soukmr.com/#/chat/<chat id> opens that chat (after signing in if needed).
let pendingConv=(()=>{const m=/^#\/chat\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(location.hash);if(!m)return '';history.replaceState(null,'',location.pathname+location.search);return m[1].toLowerCase()})();
// The link in the "your ads expire soon" e-mail: soukmr.com/#/mine opens My ads (after signing in if needed).
let pendingMine=location.hash==='#/mine';if(pendingMine)history.replaceState(null,'',location.pathname+location.search);
let lang=urlLang||ls.get('bwc_lang','ar');if(!T[lang]||!LANGS.includes(lang))lang='ar';let langChosen=!!urlLang||ls.get('bwc_lang',null)!=null;if(urlLang)ls.set('bwc_lang',lang);let ads=[],me='anon',loaded=false;
let favs=new Set(ls.get('bwc_favs',[])),hid=new Set(ls.get('bwc_hid',[]));
const F={q:'',cat:'',city:'',sect:'',xf:{},min:'',max:'',sort:'new',view:'',seller:'',sellerN:'',st:''};
let prof=live?null:ls.get('bwc_prof',null);
if(taste.known())F.sort='fy'; // someone we know: open on "For you"
const t=k=>T[lang]?.[k]??T[FALLBACK[lang]]?.[k]??T.fr[k];
const nm=o=>o[lang]??NAMES[o.fr]?.[lang]??(FALLBACK[lang]==='en'?o.en:null)??o.fr;
const errT=(x,k)=>{const m=String(x&&x.message||'');return t(/name_reserved/.test(m)?'e_nameRes':/Too many photos/.test(m)?'maxPh':/phone_not_yours/.test(m)?'e_phOwn':/phone_not_verified/.test(m)?'e_phVer':x&&x.code==='P0001'?'e_limit':k)};
const L3=x=>(lang==='ar'?x[1]:lang==='fr'?x[2]:lang==='en'?(x[3]||x[2]):(NAMES[x[2]]?.[lang]||(FALLBACK[lang]==='en'&&x[3])||x[2]));
const cat=k=>CATS.find(c=>c.k===k)||CATS[CATS.length-1];
const cityN=k=>{const c=CITIES.find(x=>x[0]===k);return c?(L3(c)):''};
const sectN=(c,s)=>{if(c==='other')return cleanTown(s);const x=sects(c).find(y=>y[0]===s);return x?(L3(x)):''};
// "Other town": the person typed the town name, so show just that name.
const place=a=>a.city==='other'?(cleanTown(a.sec)||cityN('other')):[sectN(a.city,a.sec),cityN(a.city)].filter(Boolean).join(lang==='ar'?'، ':', ');
const townKey=v=>cleanTown(v).toLocaleLowerCase();
// Towns typed in "Other town" ads, for the neighbourhood filter (one entry per town, case ignored).
const otherTowns=()=>{const m=new Map();for(const a of ads)if(a.city==='other'&&!gone(a)){const n=cleanTown(a.sec),k=n.toLocaleLowerCase();if(n&&!m.has(k))m.set(k,n)}return [...m.values()].sort((x,y)=>x.localeCompare(y,LOCALE[lang]||'fr'))};
const syncTown=(city,sect,town)=>{const o=$(city).value==='other';$(sect).closest('label').hidden=o;$(town).closest('label').hidden=!o};
const optS=(c,all)=>c==='other'?(all?'<option value="">'+esc(t('allTowns'))+'</option>'+otherTowns().map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join(''):''):(all?'<option value="">'+t('alls')+'</option>':'')+sects(c).map(s=>'<option value="'+s[0]+'">'+esc(L3(s))+'</option>').join('');
const fmtN=n=>Number(n).toLocaleString('fr-FR');
let PU=ls.get('bwc_pu','new');if(PU!=='old')PU='new';
const hasP=a=>!(a.p==null||a.p==='');
const price=a=>!hasP(a)?t('talk'):fmtN(a.p)+' '+t('newU')+' · '+fmtN(a.p*10)+' '+t('oldU');
const priceShort=a=>!hasP(a)?t('talk'):(PU==='old'?fmtN(a.p*10)+' '+t('oldU'):fmtN(a.p)+' '+t('newU'));
const priceHTML=(a,c)=>{if(!hasP(a))return esc(t('talk'));const N=[fmtN(a.p),t(c?'newC':'newU')],O=[fmtN(a.p*10),t(c?'oldC':'oldU')],[m,s2]=PU==='old'?[O,N]:[N,O];
  return '<span class="pm"><bdi>'+m[0]+'</bdi> <span class="u">'+esc(m[1])+'</span></span><span class="po">≈ <bdi>'+s2[0]+'</bdi> '+esc(s2[1])+'</span>'};
const puSwitch=()=>'<span class="pus" role="group" aria-label="'+esc(t('puAria'))+'"><button type="button" data-pu="new" aria-pressed="'+(PU==='new')+'">'+esc(t('puNewS'))+'</button><button type="button" data-pu="old" aria-pressed="'+(PU==='old')+'">'+esc(t('puOldS'))+'</button></span>';
function setPU(u){PU=u==='old'?'old':'new';ls.set('bwc_pu',PU);document.querySelectorAll('[data-pid]').forEach(e=>{const a=ads.find(x=>x.id===e.dataset.pid);if(a)e.innerHTML=priceHTML(a,e.dataset.pc)});document.querySelectorAll('.pus button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pu===PU)));document.querySelectorAll('.pp[data-pp]').forEach(e=>{const a=ads.find(x=>x.id===e.dataset.pp);if(a)e.textContent=priceShort(a)});fillP();ofPU()}
// Price, mileage and year filters: a button that opens a sheet with "From" and "To" boxes you can type in,
// and under each a scroll wheel of quick steps (like big car marketplaces).
// Prices are kept in new ouguiya (MRU); the sheet shows and accepts the unit of the new/old switch, each step shows both.
const PSTEPS=[200,400,500,1000,2000,3000,5000,10000,15000,20000,50000,100000],PBIG=[200000,500000,1000000,2000000,5000000];
const pSteps=()=>['cars','realestate'].includes(F.cat)?PSTEPS.concat(PBIG):PSTEPS;
const latin=x=>String(x).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-0x660).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-0x6F0);
const CHEV='<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const isRng=k=>k==='price'||!!(XF[k]&&XF[k].steps);
const rSteps=k=>{if(k==='price')return pSteps();const st=XF[k].steps;return typeof st==='function'?st():st};
const rGet=k=>k==='price'?[F.min??'',F.max??'']:[F.xf[k+'|min']??'',F.xf[k+'|max']??''];
const rShow=(k,v)=>k==='price'&&PU==='old'?+v*10:+v;                 // stored value -> number shown
const rFmt=(k,v)=>v===''||v==null?'':k==='year'?String(v):fmtN(rShow(k,v));
const rUnit=k=>k==='price'?t(PU==='old'?'stO':'stN'):k==='km'?t('kmU'):'';
function rSet(k,lo,hi){lo=lo===''||lo==null?'':String(lo);hi=hi===''||hi==null?'':String(hi);
  if(k==='price'){F.min=lo;F.max=hi;render()}
  else{delete F.xf[k+'|min'];delete F.xf[k+'|max'];if(lo!=='')F.xf[k+'|min']=lo;if(hi!=='')F.xf[k+'|max']=hi;setXF(k+'|max',hi)}
  rBtns()}
// The short text on the button ("All", "150 000 km or less", "1 000 – 5 000 MRU").
function rSum(k){const [lo,hi]=rGet(k),a=rFmt(k,lo),b=rFmt(k,hi),u=rUnit(k);if(lo===''&&hi==='')return t('anyx');
  if(k==='km')return lo!==''&&hi!==''?t('kmRng')(a,b):hi!==''?t('kmLe')(b):t('kmGe')(a);
  const s=lo!==''&&hi!==''?a+' – '+b:hi!==''?t('pTo')+' '+b:t('pFrom')+' '+a;return u?s+' '+u:s}
const rBtn=(k,top)=>'<button type="button" class="rbtn'+(top?' bpr':'')+'" data-rng="'+k+'"'+(top?' id="pbtn"':'')+' aria-haspopup="dialog"><span>'+(top?'<small>'+esc(t('fPrice'))+'</small>':'')+'<b>'+esc(rSum(k))+'</b></span>'+CHEV+'</button>';
function rBtns(){document.querySelectorAll('.rbtn[data-rng]').forEach(b=>{b.querySelector('b').textContent=rSum(b.dataset.rng)})}
function fillP(){const w=$('#pbar');if(w)w.innerHTML=rBtn('price',1);rBtns();if($('#dlgRng').open)rDraw()}
const RH=44;let rKey='',lastCount=0;
function wheelItems(k){const st=rSteps(k);
  return '<div class="wi" role="option" data-v="">'+esc(t('anyx'))+'</div>'+st.map(v=>'<div class="wi" role="option" data-v="'+v+'">'+esc(rFmt(k,v))
    +(k==='price'?'<small>'+esc(fmtN(PU==='old'?v:v*10)+' '+t(PU==='old'?'stN':'stO'))+'</small>':'')+'</div>').join('')}
function rDraw(){const k=rKey,[lo,hi]=rGet(k),u=rUnit(k),ttl=k==='price'?t('fPrice'):nm(XF[k]);$('#rngH').textContent=ttl;$('#rngReset').textContent=t('rReset');
  const col=(end,v)=>'<div class="rcol" data-end="'+end+'"><label class="rbox"><span>'+esc(t(end==='min'?'bFrom':'bTo'))+'</span><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" data-rend="'+end+'" placeholder="'+esc(t('anyx'))+'" value="'+esc(rFmt(k,v))+'" aria-label="'+esc(ttl+' '+t(end==='min'?'bFrom':'bTo'))+'">'+(u?'<b>'+esc(u)+'</b>':'')+'</label>'
    +'<div class="wwrap"><div class="wheel" role="listbox" tabindex="0" aria-label="'+esc(ttl+' '+t(end==='min'?'bFrom':'bTo'))+'">'+wheelItems(k)+'</div></div></div>';
  $('#rngBody').innerHTML=(k==='price'?'<div class="rpu">'+puSwitch()+'<small>'+esc(puHint().slice(t('pfIn').length+1))+'</small></div>':'')+'<div class="rcols">'+col('min',lo)+col('max',hi)+'</div>';
  document.querySelectorAll('#rngBody .wheel').forEach(w=>wheelTo(w,rGet(k)[w.closest('.rcol').dataset.end==='min'?0:1],false));rCount()}
// Put the wheel on a value (or the nearest step for a typed value) without treating it as a pick.
function wheelTo(w,v,smooth){const it=[...w.children];let i=0;if(v!==''&&v!=null){let best=Infinity;it.forEach((e,j)=>{if(e.dataset.v==='')return;const d=Math.abs(+e.dataset.v-+v);if(d<best){best=d;i=j}})}
  const top=i*RH;wheelMark(w,i);if(Math.round(w.scrollTop)!==top){w._skip=1;w.scrollTo({top,behavior:smooth?'smooth':'auto'})}}
function wheelMark(w,i){[...w.children].forEach((e,j)=>{e.classList.toggle('on',j===i);e.setAttribute('aria-selected',String(j===i))})}
function wheelSettle(w){const i=Math.max(0,Math.min(w.children.length-1,Math.round(w.scrollTop/RH)));wheelMark(w,i);if(w._skip){w._skip=0;return}
  const end=w.closest('.rcol').dataset.end,v=w.children[i].dataset.v;let [lo,hi]=rGet(rKey);if(end==='min')lo=v;else hi=v;
  // A wheel pick that crosses the other end clears the other end.
  if(lo!==''&&hi!==''&&+lo>+hi){if(end==='min')hi='';else lo='';const o=$('#rngBody .rcol[data-end="'+(end==='min'?'max':'min')+'"]');o.querySelector('input').value='';wheelTo(o.querySelector('.wheel'),'',true)}
  if(String(end==='min'?rGet(rKey)[0]:rGet(rKey)[1])===String(v)&&String(lo)===String(rGet(rKey)[0])&&String(hi)===String(rGet(rKey)[1]))return;
  rSet(rKey,lo,hi);w.closest('.rcol').querySelector('input').value=rFmt(rKey,v);rCount()}
function rCount(){$('#rngShow').textContent=t('showN')(lastCount)}
function openRng(k){rKey=k;rDraw();$('#dlgRng').showModal();requestAnimationFrame(()=>document.querySelectorAll('#rngBody .wheel').forEach(w=>wheelTo(w,rGet(k)[w.closest('.rcol').dataset.end==='min'?0:1],false)))}
const puHint=()=>t('pfIn')+' 1\u00a0'+t('newU').replace(/ /g,'\u00a0')+' = 10\u00a0'+t('oldU').replace(/ /g,'\u00a0');
// Post form: the seller says which ouguiya they typed; we always store new ouguiya (MRU).
function syncPU(){const f=$('#pform');if(!f)return;const old=f.pu.value==='old',lab=$('#pLab');lab.dataset.t=old?'f_pOld':'f_pNew';lab.textContent=t(lab.dataset.t);
  const raw=f.p.value,v=+raw,pv=$('#pprev');if(raw===''||!isFinite(v)||v<0){pv.classList.remove('on');pv.textContent='1 '+t('newU')+' = 10 '+t('oldU');return}
  const m=Math.round(old?v/10:v),N='<span'+(old?'':' class="me"')+'><bdi>'+fmtN(m)+'</bdi> '+esc(t('newU'))+'</span>',O='<span'+(old?' class="me"':'')+'><bdi>'+fmtN(m*10)+'</bdi> '+esc(t('oldU'))+'</span>';
  pv.classList.add('on');pv.innerHTML=old?O+'<i>=</i>'+N:N+'<i>=</i>'+O}
document.addEventListener('click',e=>{const b=e.target.closest('.pus button');if(b){e.preventDefault();e.stopPropagation();setPU(b.dataset.pu)}},true);
const ago=ts=>{const m=Math.max(0,Math.round((Date.now()-ts)/6e4));if(m<1)return t('now');if(m<60)return t('ago')(m,'m');const h=Math.round(m/60);if(h<24)return t('ago')(h,'h');return t('ago')(Math.round(h/24),'d')};
const PH={'222':{re:/^[234]\d{7}$/,ex:'2X XX XX XX',f:p=>p.replace(/(\d{2})(?=\d)/g,'$1 ')},
'221':{re:/^[37]\d{8}$/,ex:'77 123 45 67',f:p=>p.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4')},
'212':{re:/^[5-7]\d{8}$/,ex:'06 12 34 56 78',f:p=>p.replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/,'$1 $2 $3 $4 $5')},
'213':{re:/^([5-7]\d{8}|[2-4]\d{7})$/,ex:'0551 23 45 67',f:p=>p.replace(/^(\d{3})(\d{2})(\d{2})(\d{2})$/,'$1 $2 $3 $4')},
'216':{re:/^[2-9]\d{7}$/,ex:'20 123 456',f:p=>p.replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3')},
'33':{re:/^[1-9]\d{8}$/,ex:'06 12 34 56 78',f:p=>p.replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/,'$1 $2 $3 $4 $5')},
'49':{re:/^[1-9]\d{6,10}$/,ex:'0151 23456789',f:p=>p.replace(/^(1[5-7]\d)(\d+)$/,'$1 $2')},
'34':{re:/^[6-9]\d{8}$/,ex:'612 34 56 78',f:p=>p.replace(/^(\d{3})(\d{2})(\d{2})(\d{2})$/,'$1 $2 $3 $4')},
'1':{re:/^[2-9]\d{9}$/,ex:'(555) 123-4567',f:p=>p.replace(/^(\d{3})(\d{3})(\d{4})$/,'($1) $2-$3')}};
const ccOf=a=>PH[a&&a.cc]?String(a.cc):'222';
const normPh=(cc,v)=>{let d=String(v||'').replace(/\D/g,'');const re=PH[cc]?PH[cc].re:/^\d+$/;if(re.test(d))return d;if(d.startsWith('00'+cc))d=d.slice(2+cc.length);else if(d.startsWith(cc)&&re.test(d.slice(cc.length)))d=d.slice(cc.length);if(!re.test(d)&&d[0]==='0'&&re.test(d.slice(1)))d=d.slice(1);return d};
const okPh=(cc,d)=>PH[cc].re.test(d);
const fmtPh=(cc,p)=>'+'+cc+' '+PH[cc].f(String(p));
document.querySelectorAll('select.cc').forEach(s=>s.addEventListener('change',()=>{s.nextElementSibling.placeholder=PH[s.value].ex}));
const okImg=v=>typeof v==='string'&&(v.startsWith('data:image/')||v.startsWith('https://')||v.startsWith('http://localhost')||v.startsWith('http://127.0.0.1'));
const imgsOf=a=>[a.img,...(Array.isArray(a.more)?a.more:[])].filter(okImg).slice(0,10);
const pic=(a,pp,i=9)=>{const c=cat(a.c),I=imgsOf(a);const img=I.length?'<img src="'+esc(I[0])+'" alt=""'+(i<4?(i?'':' fetchpriority="high"'):' loading="lazy"')+'>':art(c.k);return '<div class="ph'+(I.length?'':' noimg')+'" style="--cc:'+c.c+';'+stage(c.k)+'">'+img+(pp?'<span class="pp" data-pp="'+esc(a.id)+'">'+esc(priceShort(a))+'</span>'+(I.length>1?'<span class="pc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v13H4z" fill="currentColor"/></svg>'+I.length+'</span>':''):'')+'</div>'};
const gal=a=>{const I=imgsOf(a);if(I.length<2)return pic(a);return '<div class="gal"><div class="gt">'+I.map(s=>'<div class="ph"><img src="'+esc(s)+'" alt=""></div>').join('')+'</div><span class="gn">1/'+I.length+'</span><button class="gb pv" data-g="-1" aria-label="prev">‹</button><button class="gb nx" data-g="1" aria-label="next">›</button></div>'};
const xLabel=(k,v)=>{const d=XF[k];if(!d||v==null||v==='')return '';if(d.txt)return String(v);if(d.o){const o=d.o.find(z=>z[0]===v);return o?(L3(o)):''}return d.f(v,lang)};
const xFacts=a=>(TILE[a.c]||[]).map(k=>xLabel(k,a.x&&a.x[k]).replace(/\s*\(.*\)$/,'')).filter(Boolean);
const xRows=a=>(CATX[a.c]||[]).map(k=>[nm(XF[k]),xLabel(k,a.x&&a.x[k])]).filter(r=>r[1]);
// Does an ad match the detailed filters? skip = a field to ignore (used for chip counts).
const xOk=(a,skip)=>{const x=a.x||{};for(const k in F.xf){if(k===skip)continue;const v=F.xf[k];if(v===''||v==null)continue;
  const [f,end]=k.split('|');const d=XF[f];if(!d)continue;const av=x[f];
  if(end){if(av==null||av===''||(end==='min'?+av<+v:+av>+v))return false}
  else if(d.txt){if(!String(av||'').toLowerCase().includes(String(v).toLowerCase()))return false}
  else if(av!==v)return false}
  return true};
const xCount=()=>Object.values(F.xf).filter(v=>v!==''&&v!=null).length+(F.min!==''||F.max!==''?1:0);
// ── likes and star ratings ──
const HEART='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg>';
const STAR='<path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5-4.8-4.5 6.5-.8z"/>';
const fmt1=v=>Number(v).toLocaleString(lang==='ar'?'fr-FR':LOCALE[lang]||'fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
const starRow=avg=>'<span class="srow" aria-hidden="true"><svg viewBox="0 0 120 24">'+[0,1,2,3,4].map(i=>'<g transform="translate('+i*24+')">'+STAR+'</g>').join('')+'</svg><span style="width:'+Math.round(Math.max(0,Math.min(5,avg))/5*100)+'%"><svg viewBox="0 0 120 24">'+[0,1,2,3,4].map(i=>'<g transform="translate('+i*24+')">'+STAR+'</g>').join('')+'</svg></span></span>';
// Public average of one person, cached for a minute. Missing → fetched, then every [data-rt] of that person is filled in.
const rateCache=new Map();
function rateInfo(u){if(!live||!u||u==='anon'||!backend.ratingOf)return null;const c=rateCache.get(u);
  if(!c||(!c.busy&&c.ts<Date.now()-6e4)){rateCache.set(u,{...(c||{}),busy:1});backend.ratingOf(u).then(r=>({...r,ts:Date.now()}),()=>({err:1,ts:Date.now()})).then(r=>{rateCache.set(u,r);
    document.querySelectorAll('[data-rt]').forEach(e=>{if(e.dataset.rt===u)e.outerHTML=rateHtml(u,e.dataset.sz)})})}
  return c&&c.ts?c:null}
function rateHtml(u,sz=''){const r=rateInfo(u);const at=' data-rt="'+esc(u)+'" data-sz="'+sz+'"';
  if(!r)return '<span class="rt"'+at+'></span>';if(r.err)return '';
  if(!r.n)return sz==='c'?'<span class="rt"'+at+'></span>':'<span class="rt none"'+at+'>'+starRow(0)+esc(t('noRatings'))+'</span>';
  const lab=fmt1(r.avg)+' / 5 · '+t('ratingsN')(r.n);
  return sz==='c'?'<span class="rt c"'+at+' title="'+esc(lab)+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+STAR+'</svg><b>'+esc(fmt1(r.avg))+'</b> ('+r.n+')</span>'
    :'<span class="rt"'+at+' aria-label="'+esc(lab)+'">'+starRow(r.avg)+'<b>'+esc(fmt1(r.avg))+'</b><span>'+esc(t('ratingsN')(r.n))+'</span></span>'}
const likesOn=()=>live&&!!backend.hasLikes;
const likeLine=a=>a.lk?'<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg>'+esc(t('likesLine')(a.lk)):a.by===me?esc(t('noLikes')):'';
let toastT;// An open dialog sits above the page, so the message goes inside the top one to stay visible.
const toast=m=>{const e=$('#toast'),d=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(e.parentNode!==d)d.append(e);e.classList.remove('tap');e.onclick=null;e.textContent=m;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2600)};
// A toast that opens something when tapped (stays a little longer).
const toastTap=(m,fn)=>{toast(m);const e=$('#toast');e.classList.add('tap');e.onclick=()=>{e.classList.remove('on','tap');e.onclick=null;fn()};clearTimeout(toastT);toastT=setTimeout(()=>{e.classList.remove('on','tap');e.onclick=null},5000)};
// ── paid promotion: featured ads ("À la une"), business banners, requests (migration 011) ──
// Prices and banners come from the database. Payment (migration 016): the business pays SoukMR's
// Bankily / Masrvi / Sedad number from their own wallet app and types the transaction number from the SMS;
// the SoukMR admin checks it in their wallet and approves with one tap (Account > SoukMR admin).
let PROMO=null,myReqs=[],promoCtx=null,pendingPromo=null,bannerKey='',bannerPick={},PAYACC=[];const seenB=new Set(),PSEED=Math.random();
const PROMO_MAIL='bi3wchriapp@gmail.com';
const isPromo=a=>!!a&&a.pu>Date.now();
const pRank=id=>{let h=0;const s=String(id)+PSEED;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h};
const STARI='<svg class="si" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+STAR+'</svg>';
const CHECK='<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const COPYI='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const fmtDay=ts=>new Date(ts).toLocaleDateString(lang==='ar'?'ar-MR-u-nu-latn':LOCALE[lang]||'fr-FR',{day:'numeric',month:'long'});
const fmtWhen=ts=>new Date(ts).toLocaleString(lang==='ar'?'ar-MR-u-nu-latn':LOCALE[lang]||'fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const adOffers=()=>PROMO?PROMO.offers.filter(o=>o.kind==='ad'):[];
const canAdvertise=()=>!!PROMO&&PROMO.offers.some(o=>o.kind==='banner');
const payOn=()=>live&&!!backend.hasPay;
const WAL={bankily:'Bankily',masrvi:'Masrvi',sedad:'Sedad'};
const walChip=w=>'<span class="wchip w-'+esc(w)+'">'+esc(WAL[w]||w)+'</span>';
const num8=n=>String(n||'').replace(/(\d{2})(?=\d)/g,'$1 ');
// "+222 22 33 44 55" from a stored number such as 22222334455 (country code first).
const fullPh=p=>{p=String(p||'').replace(/\D/g,'');const cc=Object.keys(PH).sort((a,b)=>b.length-a.length).find(c=>p.startsWith(c)&&PH[c]);return cc?fmtPh(cc,p.slice(cc.length)):p?'+'+p:''};
// Money in the unit the visitor chose (new or old ouguiya), with the other one small.
const money=(n,cls)=>{const N=fmtN(n)+' '+t('newC'),O=fmtN(n*10)+' '+t('oldC'),[m,s]=PU==='old'?[O,N]:[N,O];return '<span class="money'+(cls?' '+cls:'')+'"><bdi>'+esc(m)+'</bdi><small>≈ <bdi>'+esc(s)+'</bdi></small></span>'};
const moneyT=n=>PU==='old'?fmtN(n*10)+' '+t('oldC'):fmtN(n)+' '+t('newC');
let ADMOFF=[];
const offerOf=k=>((PROMO&&PROMO.offers)||ADMOFF).find(o=>o.k===k);
const slotName=s=>!s||s==='home'?t('slotHome'):s==='all'?t('slotAll'):nm(cat(s));
const offerName=(r)=>{const o=offerOf(r.offer),d=r.days||(o&&o.days)||0;
  return r.kind==='ad'?t('featuredT2')+' · '+t('nDays')(d):t('bannerW')+' · '+slotName(r.slot||(o&&o.slot==='home'?'home':''))+(d?' · '+t('nDays')(d):'')};
// Promotion shows when switched on in config.js, or for the SoukMR admin who turned on "preview" on this device.
let isAdm=false;
const promoPrev=()=>isAdm&&ls.get('bwc_promoprev',false);
function loadPromo(){if(!(PROMO_ON||promoPrev())||!backend.promo)return;
  backend.promo().then(p=>{PROMO=p;if(p.demoFeatured)for(const a of SAMPLES)if(p.demoFeatured.includes(a.id))a.pu=Date.now()+5*864e5;
    bannerKey='';advShow();render();loadReqs()}).catch(()=>{});
  if(backend.payAccounts)backend.payAccounts().then(L=>{PAYACC=L}).catch(()=>{});
  if(backend.fetchPromoted)backend.fetchPromoted().then(L=>{if(!L.length)return;for(const a of L)extraAds.set(a.id,a);mergeAds();render()}).catch(()=>{})}
// My requests. A request that was approved or refused since my last visit is announced once.
let reqsAt=0;
function loadReqs(){if(!PROMO||!backend.myPromoRequests||(live&&me==='anon')){myReqs=[];fillPromoBox();accLabels2();return}
  const u=me;reqsAt=Date.now();backend.myPromoRequests().then(L=>{if(me!==u)return;myReqs=L;fillPromoBox();accLabels2();
    const ann=new Set(ls.get('bwc_preqann',[])),fresh=L.filter(r=>(r.st==='done'||r.st==='refused')&&r.rev>Date.now()-7*864e5&&!ann.has(r.id));
    if(fresh.length){for(const r of fresh)ann.add(r.id);ls.set('bwc_preqann',[...ann].slice(-100));setTimeout(()=>toastTap(t(fresh[0].st==='done'?'reqLive':'reqRefused'),openMyPromo),1200)}if($('#dlgMyPromo').open)renderMyPromo()}).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;if(Date.now()-reqsAt>3e4)loadReqs();admPoll()});
function advShow(){$('#footAdv').hidden=!canAdvertise();if($('#dlgAcc').open)accLabels()}
// One banner place on the home page and on each category page. Empty home place = "Your business here".
function bannerHtml(b,tag,at){const lab='<span class="plab">'+esc(t('adLabel'))+'</span>';tag=tag||'div';at=at||'';
  return b.img?'<'+tag+' class="pban pimg"'+at+'><img src="'+esc(b.img)+'" alt="'+esc(b.t||b.adv)+'">'+lab+'</'+tag+'>'
    :'<'+tag+' class="pban ptxt"'+at+'><span class="ptxtw"><span class="ptop">'+lab+'<small dir="auto">'+esc(b.adv)+'</small></span><b dir="auto">'+esc(b.t)+'</b>'+(b.b?'<span class="pbody" dir="auto">'+esc(b.b)+'</span>':'')+'</span>'+(b.link?'<span class="pbtn" dir="auto">'+esc(b.btn||t('learnMore'))+'</span>':'')+'</'+tag+'>'}
function renderPromo(){const el=$('#promo'),slot=PROMO&&!F.view?(F.cat||'home'):'';let b=null;
  if(slot){const now=Date.now(),C=PROMO.banners.filter(x=>x.end>now&&(x.slot===slot||x.slot==='all'));
    b=C.find(x=>x.id===bannerPick[slot])||C[Math.floor(Math.random()*C.length)]||null;if(b)bannerPick[slot]=b.id}
  const house=!b&&slot==='home'&&canAdvertise();
  const key=slot+'|'+(b?b.id:house?'h':'')+'|'+lang;if(key===bannerKey)return;bannerKey=key;
  el.hidden=!b&&!house;if(el.hidden){el.innerHTML='';return}
  el.setAttribute('aria-label',t(house?'advBiz':'adLabel'));
  if(house){el.innerHTML='<button type="button" class="pban house" data-adv><span class="ptxtw"><b>'+esc(t('houseT'))+'</b><span class="pbody">'+esc(t('houseS'))+'</span></span><span class="pbtn">'+esc(t('advBiz'))+'</span></button>';return}
  const tel=b.link.startsWith('tel:');
  el.innerHTML=bannerHtml(b,b.link?'a':'div',b.link?' href="'+esc(b.link)+'"'+(tel?'':' target="_blank" rel="noopener sponsored nofollow"')+' data-pb="'+b.id+'"':'');
  // A view counts once per visit; a picture banner only once its picture has loaded.
  const seen=()=>{if(!seenB.has(b.id)){seenB.add(b.id);backend.promoHit&&backend.promoHit(b.id,'view')}};
  const im=el.querySelector('img');if(!im)seen();else if(im.complete&&im.naturalWidth)seen();else im.addEventListener('load',seen,{once:true})}
// A banner picture that can't load hides the banner rather than showing a broken image.
$('#promo').addEventListener('error',e=>{if(e.target.tagName==='IMG')$('#promo').hidden=true},true);
$('#promo').addEventListener('click',e=>{if(e.target.closest('[data-adv]')){openPromo('banner');return}
  const a=e.target.closest('[data-pb]');if(a&&backend.promoHit)backend.promoHit(+a.dataset.pb,'click')});
// On my own ad: "Feature this ad", how long it stays featured, "finish paying", or "being checked".
function promoBoxHtml(a){if(!a||a.by!==me||a.sample||!adOffers().length||gone(a))return '';
  const R=myReqs.filter(r=>r.kind==='ad'&&r.ad===a.id),unpaid=R.find(r=>r.st==='unpaid'),wait=R.find(r=>r.st==='new'),on=isPromo(a);
  return (on?'<p class="pon">'+STARI+esc(t('promoUntil')(fmtDay(a.pu)))+'</p>':'')
    +(unpaid?'<p class="pwait">'+esc(t('waitPay')(moneyT(unpaid.amount)))+'</p><button type="button" class="btn promo" data-paynow="'+unpaid.id+'">'+esc(t('payNow'))+'</button>'
     :wait?'<p class="pwait">'+CHECK+esc(t(wait.tx?'payChecking':'reqWait'))+'</p>'
     :'<button type="button" class="btn promo" data-promote="'+esc(a.id)+'">'+STARI+esc(t(on?'extend':'promoteBtn'))+'</button>')}
function fillPromoBox(){const box=$('#adBody [data-pbox]');if(!box||!adOpen)return;box.innerHTML=promoBoxHtml(ads.find(x=>x.id===adOpen))}

// ── The "Feature this ad" / "Advertise" dialog: 1 choose → 2 pay (paid offers only) → 3 done ──
function openPromo(kind,adId){if(!PROMO)return;const offs=PROMO.offers.filter(o=>o.kind===kind);if(!offs.length)return;
  promoCtx={kind,ad:adId||null,offer:(offs[kind==='ad'?Math.min(1,offs.length-1):0]).k,step:'choose',v:{},pic:''};renderPromoDlg();if(!$('#dlgPromo').open)$('#dlgPromo').showModal()}
function openPay(req){if(!req)return;promoCtx={kind:req.kind,ad:req.ad,offer:req.offer,step:'pay',req,v:{},pic:''};renderPromoDlg();if(!$('#dlgPromo').open)$('#dlgPromo').showModal();$('#dlgPromo').scrollTop=0}
const promoNote=o=>{const ph=prof&&prof.ph?fmtPh(ccOf(prof),prof.ph):'',fr=o&&o.free>Date.now();
  const k=fr?(payOn()?'freeNote2':'freeNote'):payOn()?'payNote2':'payNote';
  return esc(t(k)(ph?'\u0001':'')).replace('\u0001','<bdi dir="ltr">'+esc(ph)+'</bdi>')};
// Turns what the business typed into a link: a phone number becomes WhatsApp, anything else a website.
function bizLink(v){v=String(v||'').trim();if(!v)return '';const d=v.replace(/[\s.()-]/g,'');
  if(/^\+?\d{8,15}$/.test(d)){const n=d.replace(/^\+/,'');return 'https://wa.me/'+(n.length===8?'222'+n:n.replace(/^00/,''))}
  if(/^https?:\/\//i.test(v))v=v.replace(/^http:/i,'https:');else v='https://'+v;
  return /^https:\/\/[^\s<>"]{3,}\.[^\s<>"]{2,}/.test(v)&&v.length<=300?v:'#bad'}
function promoVals(){const f=$('#promoForm'),v={};for(const n of ['biz','note','slot','head','body','link'])if(f[n])v[n]=f[n].value;return v}
function renderPromoDlg(){const c=promoCtx;if(!c)return;
  if(c.step==='pay')return renderPay();if(c.step==='done')return renderDone();
  const f=$('#promoForm'),a=c.ad&&ads.find(x=>x.id===c.ad),offs=PROMO.offers.filter(o=>o.kind===c.kind);
  if(f.biz||f.head)c.v=promoVals();
  $('#promoH').textContent=t(c.kind==='ad'?'promoAdT':'promoBizT');
  const o=offs.find(x=>x.k===c.offer),fr=o&&o.free>Date.now(),full=payOn()&&c.kind==='banner';
  const catOpts=CATS.map(x=>'<option value="'+x.k+'">'+esc(nm(x))+'</option>').join('');
  $('#promoBody').innerHTML=(a?'<div class="pad">'+pic(a)+'<span><b dir="auto">'+esc(a.t)+'</b><small>'+esc(priceShort(a))+'</small></span></div>':'')
    +'<ul class="pperks">'+(c.kind==='ad'?['pkA1','pkA2','pkA3']:['pkB1','pkB2','pkB3']).map(k=>'<li>'+CHECK+esc(t(k))+'</li>').join('')+'</ul>'
    +'<fieldset class="poffers"><legend>'+esc(t('chooseOffer'))+'</legend>'+offs.map(o=>'<label class="poff"><input type="radio" name="offer" value="'+esc(o.k)+'"'+(o.k===c.offer?' checked':'')+'><span class="pon1">'+esc((o.slot==='home'?t('slotHome')+' · ':o.slot==='category'?t('slotCat')+' · ':'')+t('nDays')(o.days))+'</span>'+(o.free>Date.now()?'<span class="pprice"><s><bdi>'+esc(moneyT(o.price))+'</bdi></s><b>'+esc(t('freeUntil')(fmtDay(o.free)))+'</b></span>':'<bdi class="pprice">'+esc(moneyT(o.price))+'</bdi>')+'</label>').join('')+'</fieldset>'
    +(c.kind==='banner'?'<label><span>'+esc(t('bizName'))+'</span><input name="biz" maxlength="60" autocomplete="organization" dir="auto"></label>'
      +(full?(o&&o.slot==='category'?'<label><span>'+esc(t('bWhere'))+'</span><select name="slot">'+catOpts+'</select></label>':'')
        +'<label><span>'+esc(t('bHead'))+'</span><input name="head" maxlength="80" dir="auto" data-bp></label>'
        +'<label><span>'+esc(t('bBody'))+'</span><input name="body" maxlength="160" dir="auto" data-bp></label>'
        +'<label><span>'+esc(t('bLink'))+'</span><input name="link" maxlength="300" dir="ltr" inputmode="url" autocomplete="off" placeholder="22 33 44 55 · www.…" data-bp><small class="hint">'+esc(t('bLinkH'))+'</small></label>'
        +'<div class="bpic"><span class="bpl">'+esc(t('bPic'))+'</span><div class="bpr">'+(c.pic?'<img src="'+esc(c.pic)+'" alt="">':'')+'<label class="btn call bpick">'+esc(t(c.pic?'s_change':'s_pick'))+'<input type="file" accept="image/*" name="bpicf" hidden></label>'+(c.pic?'<button type="button" class="lnk" data-bpicx>'+esc(t('s_remove'))+'</button>':'')+'</div><small class="hint">'+esc(t('bPicH'))+'</small></div>'
        +'<div class="bprev"><span class="bpl">'+esc(t('bPrev'))+'</span><div id="bPrevBox"></div></div>'
        +'<label><span>'+esc(t('bizNote2'))+'</span><textarea name="note" maxlength="500" dir="auto" style="min-height:70px"></textarea></label>'
       :'<label><span>'+esc(t('bizNote'))+'</span><textarea name="note" maxlength="500" dir="auto" style="min-height:80px"></textarea></label>'):'')
    +(!fr&&payOn()?stepsHtml(1):'')
    +'<p class="pnote">'+promoNote(o)+'</p>';
  const v=c.v;
  if(f.biz){f.biz.value=v.biz!=null?v.biz:(myShop&&myShop.open&&myShop.n)||prof?.n||'';f.note.value=v.note||''}
  if(f.slot)f.slot.value=v.slot||F.cat||'cars';if(f.head)f.head.value=v.head||'';if(f.body)f.body.value=v.body||'';if(f.link)f.link.value=v.link||'';
  bPreview();
  $('#promoErr').textContent='';$('#promoSend').hidden=false;
  $('#promoSend').textContent=t(live&&me==='anon'||!prof?'signToSend':!fr&&payOn()?'toPay':'sendReq');
  $('#promoMail').innerHTML=esc(t('orMail'))+' <a href="mailto:'+PROMO_MAIL+'?subject='+encodeURIComponent('SoukMR · '+t(c.kind==='ad'?'promoteBtn':'advBiz'))+(a?'&body='+encodeURIComponent(a.t):'')+'" dir="ltr">'+PROMO_MAIL+'</a>'}
// Live preview of the banner while the business types.
function bPreview(){const box=$('#bPrevBox'),f=$('#promoForm');if(!box||!promoCtx)return;
  const l=bizLink(f.link.value);
  box.innerHTML=bannerHtml({adv:f.biz.value.trim()||t('bizName'),t:f.head.value.trim()||f.biz.value.trim()||t('bHead'),b:f.body.value.trim(),img:promoCtx.pic,link:l&&l!=='#bad'?l:'',btn:''})}
$('#promoBody').addEventListener('input',e=>{if(e.target.closest('[data-bp]')||e.target.name==='biz')bPreview()});
$('#promoBody').addEventListener('change',async e=>{const c=promoCtx;if(!c)return;
  if(e.target.name==='offer'){c.v=promoVals();c.offer=e.target.value;renderPromoDlg();return}
  if(e.target.name==='bpicf'){const file=e.target.files&&e.target.files[0];if(!file)return;const d=await shrinkTo(file,1600,.85);if(!d){$('#promoErr').textContent=t('e_save');return}c.v=promoVals();c.pic=d;renderPromoDlg();return}
  if(e.target.name==='wal'){$('#promoBody .wpick').classList.remove('bad')}});
$('#promoBody').addEventListener('click',e=>{if(e.target.closest('[data-bpicx]')){promoCtx.v=promoVals();promoCtx.pic='';renderPromoDlg()}});

// Steps 1 · 2 · 3 at the top of the dialog.
const stepsHtml=cur=>'<div class="psteps3" aria-hidden="true">'+['stChoose','stPay','stCheck'].map((k,i)=>'<span'+(i+1<cur?' class="ok">'+CHECK:i+1===cur?' class="on"><i>'+(i+1)+'</i>':'><i>'+(i+1)+'</i>')+esc(t(k))+'</span>').join('')+'</div>';
// Step 2: pay SoukMR's number from your own wallet app, then type the transaction number from the SMS.
function renderPay(){const c=promoCtx,r=c.req,f=$('#promoForm'),keep=f.tx?{tx:f.tx.value,payer:f.payer.value,w:(document.querySelector('#promoBody [name=wal]:checked')||{}).value}:null;
  $('#promoH').textContent=t('payT');
  const has=PAYACC.length>0,w1=keep&&keep.w||(PAYACC.length===1?PAYACC[0].w:(r.w||''));
  const myPh=prof&&prof.ph?String(prof.ph):'';
  $('#promoBody').innerHTML=stepsHtml(2)
    +'<div class="paysum"><div><small>'+esc(offerName(r))+'</small>'+money(r.amount,'big')+'</div><div class="pcode"><small>'+esc(t('orderCode'))+'</small><b dir="ltr">'+esc(r.code)+'</b><button type="button" class="cpy" data-copy="'+esc(r.code)+'" aria-label="'+esc(t('copy'))+'">'+COPYI+'</button></div></div>'
    +(has?'<ol class="psteps">'
      +'<li><b>'+esc(t('payS1')(moneyT(r.amount)))+'</b><div class="wals">'+PAYACC.map(x=>'<div class="wal">'+walChip(x.w)+'<span class="wnum"><b dir="ltr">'+esc(num8(x.num))+'</b>'+(x.holder?'<small dir="auto">'+esc(x.holder)+'</small>':'')+'</span><button type="button" class="cpy" data-copy="'+esc(x.num)+'" aria-label="'+esc(t('copy'))+' '+esc(WAL[x.w])+'">'+COPYI+'<span>'+esc(t('copy'))+'</span></button></div>').join('')+'</div></li>'
      +'<li><b>'+esc(t('payS2'))+'</b><span class="hint">'+esc(t('payS2H')(r.code))+'</span></li>'
      +'<li><b>'+esc(t('payS3'))+'</b>'
        +'<fieldset class="wpick"><legend>'+esc(t('payWith'))+'</legend><div class="seg2">'+PAYACC.map(x=>'<label><input type="radio" name="wal" value="'+esc(x.w)+'"'+(x.w===w1?' checked':'')+'><span>'+esc(WAL[x.w])+'</span></label>').join('')+'</div></fieldset>'
        +'<label><span>'+esc(t('txL'))+'</span><input name="tx" class="txin" maxlength="40" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="send"><small class="hint">'+esc(t('txH'))+'</small></label>'
        +'<label><span>'+esc(t('payerL'))+'</span><input name="payer" type="tel" inputmode="numeric" maxlength="16" dir="ltr" autocomplete="tel"><small class="hint">'+esc(t('payerH'))+'</small></label>'
      +'</li></ol>'
      +'<p class="pnote">'+esc(t('payTrust'))+'</p>'
     :'<p class="pnote pwarn">'+esc(t('payNoAcc'))+'</p>');
  if(f.tx&&keep){f.tx.value=keep.tx;f.payer.value=keep.payer}else if(f.tx){f.tx.value=r.tx||'';f.payer.value=r.payer?(r.payer.length>8&&r.payer.startsWith(ccOf(prof))?r.payer.slice(ccOf(prof).length):r.payer):myPh}
  $('#promoErr').textContent='';
  $('#promoSend').hidden=!has;$('#promoSend').textContent=t('paidSend');
  $('#promoMail').innerHTML='<button type="button" class="flink" data-paylater>'+esc(t('payLater'))+'</button>'+(has?'':'<br>'+esc(t('orMail'))+' <a href="mailto:'+PROMO_MAIL+'?subject='+encodeURIComponent('SoukMR · '+r.code)+'" dir="ltr">'+PROMO_MAIL+'</a>')}
// Step 3: done.
function renderDone(){const c=promoCtx,paid=!!(c.req&&c.req.amount);
  $('#promoH').textContent=t(c.kind==='ad'?'promoAdT':'promoBizT');
  $('#promoBody').innerHTML=(paid?stepsHtml(3):'')
    +'<div class="pdone"><span class="pdck">'+CHECK+'</span><b>'+esc(t(paid?'donePaidT':'doneFreeT'))+'</b><p>'+esc(t(paid?'donePaid':'doneFree'))+'</p>'+(c.req&&c.req.code?'<small>'+esc(t('orderCode'))+' <bdi dir="ltr">'+esc(c.req.code)+'</bdi></small>':'')+'</div>';
  $('#promoErr').textContent='';$('#promoSend').hidden=false;$('#promoSend').textContent=t('okBtn');
  $('#promoMail').innerHTML=myReqs.length?'<button type="button" class="flink" data-mypromo>'+esc(t('myPromos'))+'</button>':''}
$('#promoMail').addEventListener('click',e=>{if(e.target.closest('[data-paylater]')){$('#dlgPromo').close();toast(t('payLaterT'));return}
  if(e.target.closest('[data-mypromo]')){$('#dlgPromo').close();openMyPromo()}});
const payErrT=x=>{const p=x&&x.pay;return t(p==='pay_tx_used'?'e_txUsed':p==='pay_tx'?'e_tx':p==='pay_phone'?'e_payer':p==='pay_wallet'?'e_wal':p==='pay_closed'?'e_payClosed':p==='Too many requests today'?'e_limit':'e_save')};
$('#promoForm').addEventListener('submit',async e=>{e.preventDefault();const c=promoCtx,f=e.target,er=$('#promoErr');if(!c)return;er.textContent='';
  if(c.step==='done'){$('#dlgPromo').close();return}
  const btn=$('#promoSend');
  if(c.step==='pay'){const w=(document.querySelector('#promoBody [name=wal]:checked')||{}).value||'';
    const tx=f.tx.value.replace(/[^A-Za-z0-9]/g,'').toUpperCase(),pd=f.payer.value.replace(/\D/g,'');
    if(!w){er.textContent=t('e_wal');$('#promoBody .wpick').classList.add('bad');return}
    if(tx.length<4||tx.length>30){er.textContent=t('e_tx');f.tx.focus();return}
    const payer=pd?(pd.length<=8?ccOf(prof)+pd:pd):'';
    if(payer&&(payer.length<8||payer.length>15)){er.textContent=t('e_payer');f.payer.focus();return}
    btn.disabled=true;
    try{await backend.payPromo(c.req.id,w,tx,payer);Object.assign(c.req,{st:'new',w,tx,payer,paid:Date.now()});const m=myReqs.find(x=>x.id===c.req.id);if(m)Object.assign(m,c.req);
      c.step='done';renderPromoDlg();$('#dlgPromo').scrollTop=0;fillPromoBox();loadReqs()}
    catch(x){er.textContent=payErrT(x);if(x&&x.pay==='pay_tx_used')f.tx.focus()}finally{btn.disabled=false}
    return}
  if(!prof||(live&&me==='anon')){pendingPromo={...c};$('#dlgPromo').close();toast(t('needAcc'));openAcc();return}
  const r={kind:c.kind,ad:c.ad,offer:c.offer};
  if(c.kind==='banner'){r.business=f.biz.value.trim();r.note=f.note.value.trim();if(!r.business){er.textContent=t('e_biz');f.biz.focus();return}
    if(f.head){r.headline=f.head.value.trim();r.body=f.body.value.trim();r.slot=f.slot?f.slot.value:'home';const l=bizLink(f.link.value);
      if(l==='#bad'){er.textContent=t('e_link');f.link.focus();return}r.link=l;r.pic=c.pic||''}}
  btn.disabled=true;
  try{const q=await backend.requestPromo(r);const req=q||{id:Date.now(),kind:c.kind,ad:c.ad,offer:c.offer,st:'new',ts:Date.now(),amount:0};
    myReqs.unshift(req);c.req=req;c.step=req.st==='unpaid'?'pay':'done';
    if(c.step==='pay'&&backend.payAccounts){try{PAYACC=await backend.payAccounts()}catch(x){}}
    renderPromoDlg();$('#dlgPromo').scrollTop=0;fillPromoBox();accLabels2()}
  catch(x){er.textContent=errT(x,'e_save')}finally{btn.disabled=false}});
$('#dlgPromo').addEventListener('close',()=>{promoCtx=null});
$('#accAdv').addEventListener('click',()=>{$('#dlgAcc').close();openPromo('banner')});
$('#footAdv').addEventListener('click',()=>openPromo('banner'));

// ── My promotions: every request with where it stands ──
const stLabel=r=>r.st==='unpaid'?t('stUnpaid'):r.st==='new'?t(r.amount?'stPaidChk':'stChk'):r.st==='done'?(r.end&&r.end<Date.now()?t('stEnded'):t('stLive')):r.st==='refused'?t('stRefused'):t('stCancelled');
const stCls=r=>r.st==='done'&&r.end&&r.end<Date.now()?'ended':r.st;
const whyT=r=>r.why?t('why_'+r.why):'';
function accLabels2(){const b=$('#accMyPromo');if(!b)return;b.hidden=!payOn()||!myReqs.length||!prof;
  const n=myReqs.filter(r=>r.st==='unpaid').length;b.innerHTML=esc(t('myPromos'))+(n?' <span class="abadge">'+n+'</span>':'')}
function openMyPromo(){renderMyPromo();if(!$('#dlgMyPromo').open)$('#dlgMyPromo').showModal()}
function renderMyPromo(){const L=myReqs.filter(r=>r.st!=='cancelled');
  $('#myPromoBody').innerHTML=!L.length?'<p class="cnote">'+esc(t('noPromos'))+'</p>':L.map(r=>{const a=r.ad&&ads.find(x=>x.id===r.ad);
    return '<article class="preq"><div class="prh"><span class="pst st-'+stCls(r)+'">'+esc(stLabel(r))+'</span><small dir="ltr">'+esc(r.code||'')+'</small></div>'
      +'<b dir="auto">'+esc(r.kind==='ad'?(a?a.t:r.adT):(r.head||r.biz))+'</b>'
      +'<small>'+esc(offerName(r))+' · '+(r.amount?'<bdi>'+esc(moneyT(r.amount))+'</bdi>':esc(t('freeW')))+'</small>'
      +(r.tx?'<small>'+walChip(r.w)+' <bdi dir="ltr">'+esc(r.tx)+'</bdi></small>':'')
      +(r.st==='done'&&r.end?'<small>'+esc(t(r.end<Date.now()?'endedOn':'liveUntil')(fmtDay(r.end)))+'</small>':'')
      +(r.st==='refused'?'<p class="pwhy">'+esc(whyT(r))+(r.whyNote?' · <bdi dir="auto">'+esc(r.whyNote)+'</bdi>':'')+'</p>'+(r.kind==='banner'||(a&&a.by===me)?'<div class="prb"><button type="button" class="flink" data-pagain="'+r.id+'">'+esc(t('tryAgain'))+'</button></div>':''):'')
      +(r.st==='unpaid'?'<div class="prb"><button type="button" class="btn promo" data-paynow="'+r.id+'">'+esc(t('payNow'))+'</button><button type="button" class="flink" data-pcancel="'+r.id+'">'+esc(t('cancelReq'))+'</button></div>'
       :r.st==='new'&&r.tx?'<div class="prb"><button type="button" class="flink" data-paynow="'+r.id+'">'+esc(t('fixTx'))+'</button></div>':'')
      +'</article>'}).join('')}
$('#myPromoBody').addEventListener('click',async e=>{
  const ag=e.target.closest('[data-pagain]');if(ag){const r=myReqs.find(x=>x.id===+ag.dataset.pagain);$('#dlgMyPromo').close();openPromo(r.kind,r.kind==='ad'?r.ad:null);return}
  const p=e.target.closest('[data-paynow]');if(p){const r=myReqs.find(x=>x.id===+p.dataset.paynow);$('#dlgMyPromo').close();if(backend.payAccounts){try{PAYACC=await backend.payAccounts()}catch(x){}}openPay(r);return}
  const c=e.target.closest('[data-pcancel]');if(c){if(c.dataset.sure!=='1'){c.dataset.sure='1';c.textContent=t('cancelSure');return}
    try{await backend.cancelPromo(+c.dataset.pcancel);const r=myReqs.find(x=>x.id===+c.dataset.pcancel);if(r)r.st='cancelled';renderMyPromo();accLabels2();fillPromoBox();toast(t('cancelled'))}catch(x){toast(payErrT(x))}}});
$('#accMyPromo').addEventListener('click',()=>{$('#dlgAcc').close();openMyPromo()});

// ── SoukMR admin: check payments and approve with one tap (only admins; the database refuses everyone else) ──
let admTab='check',admCount=null,admTimer=0,admBusy=false,admData={};
function admCheck(){if(!live||!backend.isAdmin||me==='anon'){setAdm(false);return}const u=me;backend.isAdmin().then(v=>{if(me===u)setAdm(v)}).catch(()=>setAdm(false))}
function setAdm(v){const was=isAdm;isAdm=!!v;$('#accAdmin').hidden=!isAdm;
  if(isAdm&&!was){admPoll();clearInterval(admTimer);admTimer=setInterval(admPoll,60000);if(promoPrev()&&!PROMO)loadPromo();
    if(backend.payAccounts)backend.payAccounts().then(L=>{PAYACC=L}).catch(()=>{});if(backend.promo)backend.promo().then(p=>{ADMOFF=p.offers}).catch(()=>{})}
  if(!isAdm){clearInterval(admTimer);admCount=null;admBadge()}}
function admPoll(){if(!isAdm||document.visibilityState==='hidden')return;backend.adminCounts().then(c=>{const old=admCount;admCount=c;admBadge();
  if(old&&c.check>old.check)toastTap(t('admNew'),()=>openAdmin('check'));if($('#dlgAdmin').open)admTabs()}).catch(()=>{})}
function admBadge(){const n=admCount?admCount.check:0;document.querySelectorAll('.abadge.adm').forEach(b=>{b.hidden=!n;b.textContent=n>9?'9+':n});
  const ab=$('#accAdmin');if(ab)ab.innerHTML=esc(t('admT'))+(n?' <span class="abadge">'+n+'</span>':'')}
function openAdmin(tab){admTab=tab||admTab;$('#dlgAdmin').showModal();admTabs();admLoad()}
function admTabs(){const c=admCount||{};const T=[['check','admCheck',c.check],['unpaid','admUnpaid',c.unpaid],['live','admLive',c.live],['done','admHist'],['set','admSet']];
  $('#admTabs').innerHTML=T.map(x=>'<button type="button" role="tab" class="chip'+(x[0]===admTab?' on':'')+'" aria-selected="'+(x[0]===admTab)+'" data-atab="'+x[0]+'">'+esc(t(x[1]))+(x[2]?' <small>'+x[2]+'</small>':'')+'</button>').join('')}
async function admLoad(){const tab=admTab,box=$('#admBody');box.setAttribute('aria-busy','true');
  if(tab==='set'){try{PAYACC=await backend.payAccounts()}catch(x){}if(admTab==='set')admSettings();box.removeAttribute('aria-busy');return}
  if(!admData[tab])box.innerHTML='<p class="cnote">…</p>';
  try{admData[tab]=tab==='live'?await backend.adminRunning():await backend.adminList(tab);if(admTab===tab)admRender()}
  catch(x){if(admTab===tab)box.innerHTML='<p class="cnote">'+esc(t(x&&x.pay==='admin_only'?'admOnly':'e_load'))+'</p>'}
  finally{box.removeAttribute('aria-busy')}}
const IC_TEL2='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const IC_WA2='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-2z" fill="currentColor"/></svg>';
function admCard(r){const tab=admTab,ph=String(r.phone||'').replace(/\D/g,'');
  const la=r.ad&&ads.find(x=>x.id===r.ad);
  const what=r.kind==='ad'?'<button type="button" class="adref" data-aad="'+esc(r.ad||'')+'">'+(la?pic(la):r.adPhoto?'<img src="'+esc(r.adPhoto)+'" alt="">':'')+'<span><b dir="auto">'+esc(r.adTitle||r.adT||'—')+'</b>'+(la?'<small>'+esc(priceShort(la))+'</small>':'')+'</span></button>'
    :'<div class="amini">'+bannerHtml({adv:r.biz||r.name,t:r.head||r.biz||r.name,b:r.body,img:r.img,link:r.link,btn:r.btn})+(r.link?'<a class="alink" href="'+esc(r.link)+'" target="_blank" rel="noopener nofollow" dir="ltr">'+esc(r.link.replace(/^https:\/\//,''))+'</a>':'')+'</div>';
  const pay=r.amount?'<div class="apay">'+money(r.amount,'big')+(r.tx?'<div class="atx">'+walChip(r.w)+'<b dir="ltr">'+esc(r.tx)+'</b><button type="button" class="cpy" data-copy="'+esc(r.tx)+'" aria-label="'+esc(t('copy'))+'">'+COPYI+'</button></div>'+(r.payer?'<small>'+esc(t('admFrom'))+' <bdi dir="ltr">'+esc(fullPh(r.payer))+'</bdi> · '+esc(ago(r.paid))+'</small>':'<small>'+esc(ago(r.paid))+'</small>'):'<small>'+esc(t('admNotPaid'))+'</small>')+'</div>'
    :'<div class="apay"><span class="free">'+esc(t('admFree'))+'</span></div>';
  const who='<div class="awho"><span class="av">'+esc((r.name||'?').charAt(0))+'</span><span class="awt"><b dir="auto">'+esc(r.name||'—')+'</b><small dir="ltr">'+esc(fullPh(ph))+'</small>'+(tab==='done'?'':'<small>'+esc(r.txSeen?t('admBefore')(r.txSeen):t('admFirst'))+'</small>')+'</span>'
    +(ph?'<a class="ia" href="tel:+'+esc(ph)+'" aria-label="'+esc(t('call'))+'">'+IC_TEL2+'</a><a class="ia" href="https://wa.me/'+esc(ph)+'?text='+encodeURIComponent('SoukMR · '+r.code)+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IC_WA2+'</a>':'')+'</div>';
  const hist=tab==='done'?'<p class="ahist"><span class="pst st-'+stCls(r)+'">'+esc(stLabel(r))+'</span> '+(r.rev?esc(fmtWhen(r.rev)):'')+(r.st==='refused'?' · '+esc(whyT(r))+(r.whyNote?' · <bdi dir="auto">'+esc(r.whyNote)+'</bdi>':''):'')+(r.st==='done'&&r.end?' · '+esc(t('liveUntil')(fmtDay(r.end))):'')+'</p>':'';
  const acts=tab==='check'?'<p class="hint ahint">'+esc(r.amount?t('admHint')(moneyT(r.amount),WAL[r.w]||'',r.tx):t('admHintFree'))+'</p><div class="aact"><button type="button" class="btn ok" data-aok="'+r.id+'">'+CHECK+esc(t('admApprove'))+'</button><button type="button" class="btn del" data-ano="'+r.id+'">'+esc(t('admRefuse'))+'</button></div>'
    :tab==='unpaid'?'<div class="aact"><button type="button" class="btn del" data-ano="'+r.id+'">'+esc(t('admRefuse'))+'</button></div>':'';
  const refuse=tab==='check'||tab==='unpaid'?'<div class="arf" data-arf="'+r.id+'" hidden><fieldset><legend>'+esc(t('admWhy'))+'</legend>'+['not_received','amount','tx_used','content','other'].filter(k=>r.amount||!['not_received','amount','tx_used'].includes(k)).map((k,i)=>'<label class="rr"><input type="radio" name="why'+r.id+'" value="'+k+'"'+(i?'':' checked')+'><span>'+esc(t('why_'+k))+'</span></label>').join('')+'</fieldset><label><span>'+esc(t('admWhyNote'))+'</span><textarea maxlength="300" dir="auto" style="min-height:64px"></textarea></label><button type="button" class="btn del" data-anosure="'+r.id+'">'+esc(t('admRefuseSure'))+'</button></div>':'';
  return '<article class="arq" data-rid="'+r.id+'"><header><span class="pk">'+esc(offerName(r))+'</span><code dir="ltr">'+esc(r.code)+'</code><time>'+esc(ago(r.ts))+'</time></header>'+what+pay+who+(r.note?'<p class="anote" dir="auto">“'+esc(r.note)+'”</p>':'')+hist+acts+refuse+'</article>'}
function admRender(){const tab=admTab,box=$('#admBody'),L=admData[tab]||[];
  if(tab==='live'){box.innerHTML=!L.length?'<p class="cnote">'+esc(t('admNoLive'))+'</p>':L.map(x=>'<div class="alive">'+(x.img?'<img src="'+esc(x.img)+'" alt="">':'<span class="aph">'+STARI+'</span>')+'<span class="awt"><b dir="auto">'+esc(x.t||'—')+'</b><small>'+esc(x.kind==='ad'?t('featuredT2'):t('bannerW')+' · '+slotName(x.slot))+' · '+esc(t('liveUntil')(fmtDay(x.end)))+'</small>'+(x.kind==='banner'?'<small>'+esc(t('admViews')(x.views||0,x.clicks||0))+'</small>':'')+'</span><button type="button" class="btn del sm" data-astop="'+esc(x.kind)+'|'+esc(x.ref)+'">'+esc(t('admStop'))+'</button></div>').join('');return}
  box.innerHTML=(tab==='check'&&!PAYACC.length?'<p class="pnote pwarn">'+esc(t('admNoNums'))+' <button type="button" class="flink" data-atab="set">'+esc(t('admSet'))+'</button></p>':'')
    +(!L.length?'<div class="aempty">'+CHECK+'<p>'+esc(t(tab==='check'?'admNone':'admNoneOther'))+'</p></div>':L.map(admCard).join(''))}
function admSettings(){const by={};for(const x of PAYACC)by[x.w]=x;
  $('#admBody').innerHTML='<form class="f aset" id="admPayF" novalidate><h3>'+esc(t('admNums'))+'</h3><p class="hint">'+esc(t('admNumsH'))+'</p>'
    +Object.keys(WAL).map(w=>'<fieldset class="awal"><legend>'+walChip(w)+'</legend><div class="two"><label><span>'+esc(t('admNum'))+'</span><input name="n_'+w+'" inputmode="numeric" maxlength="11" dir="ltr" placeholder="2X XX XX XX" value="'+esc(by[w]?num8(by[w].num):'')+'"></label><label><span>'+esc(t('admHolder'))+'</span><input name="h_'+w+'" maxlength="60" dir="auto" value="'+esc(by[w]?by[w].holder:'')+'"></label></div></fieldset>').join('')
    +'<p class="err" id="admPayErr"></p><button class="btn pri">'+esc(t('admSave'))+'</button></form>'
    +'<div class="aset aprev"><h3>'+esc(t('admVis'))+'</h3><p class="hint">'+esc(t(PROMO_ON?'admVisOn':'admVisOff'))+'</p>'
    +(PROMO_ON?'':'<label class="rr"><input type="checkbox" id="admPrev"'+(promoPrev()?' checked':'')+'><span>'+esc(t('admPrev'))+'</span></label>')+'</div>'}
$('#admTabs').addEventListener('click',e=>{const b=e.target.closest('[data-atab]');if(!b)return;admTab=b.dataset.atab;admTabs();admLoad()});
$('#admBody').addEventListener('change',e=>{if(e.target.id==='admPrev'){ls.set('bwc_promoprev',e.target.checked);if(e.target.checked){loadPromo();toast(t('admPrevOn'))}else{PROMO=null;bannerKey='';advShow();render();toast(t('admPrevOff'))}}});
$('#admBody').addEventListener('submit',async e=>{if(e.target.id!=='admPayF')return;e.preventDefault();const f=e.target,er=$('#admPayErr');er.textContent='';
  const rows=Object.keys(WAL).map(w=>({w,n:f['n_'+w].value.replace(/\D/g,''),h:f['h_'+w].value.trim()}));
  const bad=rows.find(x=>x.n&&!/^\d{8}$/.test(x.n));if(bad){er.textContent=t('e_num8')(WAL[bad.w]);f['n_'+bad.w].focus();return}
  const btn=f.querySelector('.pri');btn.disabled=true;
  try{for(const x of rows){const old=PAYACC.find(p=>p.w===x.w);if(!x.n&&!old)continue;if(old&&old.num===x.n&&old.holder===x.h)continue;await backend.adminSetPay(x.w,x.n,x.h)}
    PAYACC=await backend.payAccounts();toast(t('admSaved'));admSettings()}
  catch(x){er.textContent=t(x&&x.pay==='pay_number'?'e_num8x':'e_save')}finally{btn.disabled=false}});
$('#admBody').addEventListener('click',async e=>{if(admBusy)return;
  const tb=e.target.closest('[data-atab]');if(tb){admTab=tb.dataset.atab;admTabs();admLoad();return}
  const ad=e.target.closest('[data-aad]');if(ad&&ad.dataset.aad){const id=ad.dataset.aad;if(!ads.find(x=>x.id===id)){toast(t('admAdGone'));return}$('#dlgAdmin').close();openAd(id);return}
  const ok=e.target.closest('[data-aok]');
  if(ok){const id=+ok.dataset.aok;admBusy=true;ok.disabled=true;
    try{await backend.adminApprove(id);admDone(id,t('admApproved'));if(backend.fetchPromoted&&PROMO)loadPromo()}
    catch(x){toast(t(x&&x.pay==='pay_ad_gone'?'admAdGone':x&&x.pay==='pay_closed'?'admAlready':'e_save'));admLoad()}finally{admBusy=false;ok.disabled=false}return}
  const no=e.target.closest('[data-ano]');if(no){const p=$('#admBody [data-arf="'+no.dataset.ano+'"]');p.hidden=!p.hidden;if(!p.hidden)p.querySelector('input').focus();return}
  const ns=e.target.closest('[data-anosure]');
  if(ns){const id=+ns.dataset.anosure,p=ns.closest('.arf'),why=(p.querySelector('input:checked')||{}).value||'other',note=p.querySelector('textarea').value.trim();
    admBusy=true;ns.disabled=true;try{await backend.adminRefuse(id,why,note);admDone(id,t('admRefused'))}catch(x){toast(t(x&&x.pay==='pay_closed'?'admAlready':'e_save'));admLoad()}finally{admBusy=false;ns.disabled=false}return}
  const st=e.target.closest('[data-astop]');
  if(st){if(st.dataset.sure!=='1'){st.dataset.sure='1';st.textContent=t('admStopSure');return}const [k,ref]=st.dataset.astop.split('|');admBusy=true;
    try{await backend.adminStop(k,ref);toast(t('admStopped'));admLoad();admPoll();if(PROMO)loadPromo()}catch(x){toast(t('e_save'))}finally{admBusy=false}}});
// The card slides away; counts and lists refresh.
function admDone(id,msg){toast(msg);const el=$('#admBody [data-rid="'+id+'"]');admData.done=null;admData.live=null;
  const fin=()=>{admData[admTab]=(admData[admTab]||[]).filter(x=>x.id!==id);admRender();admPoll()};
  if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el.classList.add('gone');setTimeout(fin,260)}else fin()}
$('#accAdmin').addEventListener('click',()=>{$('#dlgAcc').close();openAdmin()});

// ── reserved / sold, ads that expire, and the seller's numbers (migration 019) ──
const DAY=864e5,SOON=7*DAY; // same 7 days as in the database (ad_renew)
const saleOn=()=>!!backend.hasSale;
const isSold=a=>!!a&&a.sale==='sold',isRes=a=>!!a&&a.sale==='reserved',isExp=a=>!!a&&!!a.exp&&a.exp<=Date.now();
const gone=a=>isSold(a)||isExp(a);                       // not in the lists any more
const isDue=a=>!isSold(a)&&!a.hiddenByMod&&!!a.exp&&a.exp-Date.now()<=SOON; // may be renewed
const inLists=a=>F.view==='mine'?true:F.view==='fav'?!isExp(a):!gone(a);
const myAds=()=>me==='anon'?[]:ads.filter(a=>a.by===me&&!a.sample);
const renewDays=()=>live&&amPro()?90:60;
// Whole days left, by the calendar: 0 = today, 1 = tomorrow.
const daysLeft=a=>{const d0=x=>{const d=new Date(x);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};return Math.round((d0(a.exp)-d0(Date.now()))/DAY)};
const saleTag=a=>isSold(a)?'<span class="tag tsale sold">'+esc(t('adSold'))+'</span>':a.by===me&&isExp(a)?'<span class="tag tsale exp">'+esc(t('adExp'))+'</span>':isRes(a)?'<span class="tag tsale res">'+esc(t('adRes'))+'</span>':'';
const EYEI='<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>';
const MSI={v:EYEI,l:'<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/>',
  c:'<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  o:'<path d="M3 12.5V4a1 1 0 0 1 1-1h8.5L21 11.5 12.5 20z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/>'};
const msIcon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+MSI[k]+'</svg>';
const MSL={v:'msV',l:'msL',c:'msC',o:'msO'};
let STATS=null,statsFor='',mineFor='';
const statOf=a=>{const s=STATS&&statsFor===me&&STATS.get(a.id);return {v:s?s.v:null,w:s?s.w:0,c:s?s.c:null,o:s?s.o:null,l:a.lk||0}};
const statSum=L=>{const r={v:null,w:0,c:null,o:null,l:0};for(const a of L){const s=statOf(a);r.l+=s.l;r.w+=s.w;for(const k of ['v','c','o'])if(s[k]!=null)r[k]=(r[k]||0)+s[k]}return r};
const statN=n=>n==null?'–':fmtN(n);
const tiles=s=>'<div class="mst4">'+['v','l','c','o'].map(k=>'<div>'+msIcon(k)+'<b>'+statN(s[k])+'</b><span>'+esc(t(MSL[k]))+'</span>'+(k==='v'&&s.w?'<small dir="auto">'+esc(t('msW')(fmtN(s.w)))+'</small>':'')+'</div>').join('')+'</div>';
const expLine=a=>isSold(a)?(a.sold?t('adSoldOn')(fmtDay(a.sold)):t('adSold')):isExp(a)?t('adEndD')(fmtDay(a.exp)):!a.exp?'':a.exp-Date.now()<=SOON?t('adLeft')(daysLeft(a)):t('adTill')(fmtDay(a.exp));
// Under my own ads in "My ads": the numbers, how long it stays online, and Renew when it is time.
const mineFoot=a=>{const s=statOf(a);return '<div class="mfoot"><span class="mst">'+['v','l','c','o'].map(k=>'<span title="'+esc(t(MSL[k]))+'" role="img" aria-label="'+esc(t(MSL[k])+': '+statN(s[k]))+'">'+msIcon(k)+'<b>'+statN(s[k])+'</b></span>').join('')+'</span>'
  +'<span class="mexp'+(isDue(a)?' due':'')+'">'+esc(expLine(a))+'</span>'+(isDue(a)?'<button type="button" class="btn renew" data-renew="'+esc(a.id)+'">'+esc(t('adRenew'))+'</button>':'')+'</div>'};
// The top of "My ads": what needs renewing, then all numbers together.
function renderMine(){const el=$('#mhead'),L=F.view==='mine'&&saleOn()&&loaded?myAds():[];el.hidden=!L.length;if(!L.length){el.innerHTML='';return}
  const D=L.filter(isDue),x=D.filter(isExp).length,n=D.length-x;
  el.innerHTML=(D.length?'<div class="mdue"><span>'+(x?'<b>'+esc(t('adEndN')(x))+'</b>':'')+(n?'<b>'+esc(t('adSoonN')(n))+'</b>':'')+'</span><button type="button" class="btn renew" data-renew="'+(D.length>1?'':esc(D[0].id))+'">'+esc(D.length>1?t('adRenewAll'):t('adRenew'))+'</button></div>':'')
    +'<h2>'+esc(t('msT'))+'</h2>'+tiles(statSum(L))+(live?'<small class="mnote">'+esc(t('msNote'))+'</small>':'')}
$('#mhead').addEventListener('click',e=>{const b=e.target.closest('[data-renew]');if(b)renewAds(b.dataset.renew,b)});
function renderAccStats(){const el=$('#astats'),L=prof&&saleOn()?myAds():[];el.hidden=!L.length;el.innerHTML=L.length?'<b>'+esc(t('msT'))+'</b>'+tiles(statSum(L)):''}
// In my own open ad: Available / Reserved / Sold, how long it stays online, the numbers.
function saleBoxHtml(a){if(!saleOn()||a.sample||a.by!==me)return '';const s=a.sale||'on';
  return '<section class="sbox"><b class="sbt" id="sbT">'+esc(t('adStT'))+'</b><div class="sseg" role="radiogroup" aria-labelledby="sbT">'
    +[['on','adOn'],['reserved','adRes'],['sold','adSold']].map(([k,l])=>'<button type="button" role="radio" class="s-'+k+'" data-sale="'+k+'" aria-checked="'+(s===k)+'">'+esc(t(l))+'</button>').join('')+'</div>'
    +'<small>'+esc(t(s==='sold'?'adSoldH':isExp(a)?'adEndH':s==='reserved'?'adResH':'adOnH'))+'</small>'
    +'<div class="sexp'+(isDue(a)?' due':'')+'"><span>'+esc(expLine(a))+'</span>'+(isDue(a)?'<button type="button" class="btn renew" data-renew="'+esc(a.id)+'">'+esc(t('adRenewN')(renewDays()))+'</button>':'')+'</div>'
    +tiles(statOf(a))+'</section>'}
function fillSaleBox(){const el=$('#adBody .sbox'),a=ads.find(x=>x.id===adOpen);if(el&&a)el.outerHTML=saleBoxHtml(a)}
// Change both copies of an ad kept in the page.
const patchAd=(id,x)=>{for(const a of [...baseAds,...extraAds.values()])if(a.id===id)Object.assign(a,x)};
let saleBusy=false;
async function setSale(id,s){const a=ads.find(x=>x.id===id);if(!a||saleBusy||(a.sale||'on')===s)return;saleBusy=true;
  const old={sale:a.sale,sold:a.sold};patchAd(id,{sale:s,sold:s==='sold'?Date.now():0});fillSaleBox();
  const f=document.querySelector('#adBody [data-sale="'+s+'"]');if(f)f.focus({preventScroll:true});
  try{await backend.setSale(id,s);toast(t(s==='sold'?'adSoldD':s==='reserved'?'adResD':'adOnD'))}
  catch(x){patchAd(id,old);toast(errT(x,'e_save'))}
  finally{saleBusy=false;if(adOpen===id&&$('#dlgAd').open)reopenAd(id);render()}}
const reopenAd=id=>{const d=$('#dlgAd'),sc=d.scrollTop,k=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.sale;openAd(id);d.scrollTop=sc;if(k){const b=document.querySelector('#adBody [data-sale="'+k+'"]');b&&b.focus({preventScroll:true})}};
// id '' = all my ads that are due.
async function renewAds(id,btn){if(btn)btn.disabled=true;
  try{const n=await backend.renewAd(id||null),L=myAds().filter(a=>id?a.id===id:isDue(a)),exp=Date.now()+renewDays()*DAY;
    if(n)for(const a of L)patchAd(a.id,{exp});toast(t('adRenewed')(fmtDay(exp)));
    await loadMine(true)}
  catch(x){toast(errT(x,'e_save'))}
  finally{if(btn)btn.disabled=false;render();if(id&&adOpen===id&&$('#dlgAd').open)reopenAd(id)}}
// All my ads (also old, sold and expired ones) and their numbers.
async function loadMine(force){if(!saleOn()||me==='anon')return;if(!force&&mineFor===me)return;const u=mineFor=me;
  if(live)try{const L=await backend.fetchSeller(u);if(me!==u)return;for(const a of L){extraAds.set(a.id,a);patchAd(a.id,a)}mergeAds()}catch(x){if(mineFor===u)mineFor='';return}
  render();if($('#dlgAcc').open){renderAccStats();accCount()}
  await loadStats();if(!force)expiryNote()}
const mineOpened=()=>{loadMine(true)};
async function loadStats(){if(!saleOn()||me==='anon')return;const u=me;try{const m=await backend.adStats();if(me!==u)return;STATS=m;statsFor=u}catch(x){return}
  if(F.view==='mine')render();if($('#dlgAcc').open)renderAccStats();if($('#dlgAd').open)fillSaleBox()}
const forgetMine=()=>{for(const [k,a] of extraAds)if(a.by===mineFor)extraAds.delete(k);mergeAds();mineFor='';STATS=null;statsFor=''};
function showMine(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());Object.assign(F,{q:'',cat:'',city:'',sect:'',xf:{},min:'',max:'',st:''});$('#q').value='';writeRoute(false);fillP();applyLang();showCat(false);setView('mine')}
// Heads-up, once a day: some of my ads expire within 7 days, or expired in the last two weeks.
function expiryNote(){const D=myAds().filter(a=>isDue(a)&&a.exp>Date.now()-14*DAY);if(!D.length||F.view==='mine')return;
  const key=me+'|'+new Date().toDateString();if(ls.get('bwc_expnote','')===key)return;
  const show=()=>{if(me==='anon'||F.view==='mine')return;if($('#toast').classList.contains('on')||$('#wel').classList.contains('on')){setTimeout(show,3000);return}
    ls.set('bwc_expnote',key);const x=D.filter(isExp).length;toastTap(x?t('adEndN')(x)+'. '+t('adTapRenew'):t('adSoonN')(D.length)+'. '+t('adTapRenew'),showMine)};
  setTimeout(show,1500)}
// Someone else's ad was opened: count one view a day for its seller.
const viewedNow=new Set();
function countView(a){if(!live||!saleOn()||a.sample||a.by===me||gone(a)||viewedNow.has(a.id))return;viewedNow.add(a.id);
  let v=ls.get('bwc_vid','');if(!v){v=Math.random().toString(36).slice(2,12)+Date.now().toString(36);ls.set('bwc_vid',v)}backend.adView(a.id,v)}

// ── Pro accounts (shops) and private accounts (migration 015) ──
// A member with an open shop is a Pro seller: shop page, Pro badge, more ads and photos.
// The "Verified shop" tick can only be given by SoukMR (database), never by the member.
let SHOPS=new Map(),myShop=null;const shopFull=new Map();
const shopsOn=()=>!!backend.hasShops;
const shopOf=u=>SHOPS.get(u)||null;
const isPro=u=>SHOPS.has(u);
const amPro=()=>!!(myShop&&myShop.open);
const maxPhotos=()=>amPro()?10:5;
const PROI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5 5 4h14l1.5 5.5a2.6 2.6 0 0 1-5.1.6 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-5-.6zM5 12.5V20h14v-7.5M10 20v-4.5h4V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const VTICK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 22l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 12 2.1 8.8l3-1.7.9-3.3 3.4.4z" fill="currentColor"/><path d="M8 12.5l2.6 2.5L16 9.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const proTag=()=>'<span class="protag" title="'+esc(t('proTagT'))+'">'+PROI+esc(t('proTag'))+'</span>';
const verTag=()=>'<span class="vshop" title="'+esc(t('shopVerT'))+'">'+VTICK+esc(t('shopVer'))+'</span>';
const verIcon=()=>'<span class="vsi" role="img" aria-label="'+esc(t('shopVer'))+'" title="'+esc(t('shopVerT'))+'">'+VTICK+'</span>';
// Round picture: the shop logo, or the first letter of the name.
const avHtml=(n,logo,cls='av',id)=>{const i=id?' id="'+id+'"':'';return logo&&okImg(logo)?'<span class="'+cls+' avimg"'+i+'><img src="'+esc(logo)+'" alt=""></span>':'<span class="'+cls+'"'+i+'>'+esc(String(n||'?').trim().charAt(0))+'</span>'};
function loadShops(){if(!backend.shops)return Promise.resolve();
  return backend.shops().then(L=>{SHOPS=new Map(L.map(x=>[x.id,x]));if(!$('#stype').options.length)applyLang();else render()},()=>{backend.hasShops=false;SHOPS=new Map()})}
async function loadMyShop(){myShop=null;if(!backend.myShop||(live&&me==='anon'))return;try{myShop=await backend.myShop()}catch(e){myShop=null}}
// Opening hours: {"1":[["08:00","13:00"],["16:00","22:00"]], ...} (0 = Sunday). A day that is missing is closed.
const DAYS=['1','2','3','4','5','6','0'];
const HM=/^([01]\d|2[0-3]):[0-5]\d$/;
const cleanHours=h=>{const o={};if(!h||typeof h!=='object')return o;for(const d of DAYS){const r=(Array.isArray(h[d])?h[d]:[]).filter(x=>Array.isArray(x)&&HM.test(x[0])&&HM.test(x[1])&&x[0]!==x[1]).slice(0,2);if(r.length)o[d]=r.map(x=>[x[0],x[1]])}return o};
const lcDate=()=>lang==='ar'?'ar-MR-u-nu-latn':LOCALE[lang]||'fr-FR';
const dayName=d=>new Intl.DateTimeFormat(lcDate(),{weekday:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,7+(+d))));
const mins=x=>(+x.slice(0,2))*60+(+x.slice(3));
// Shops are in Mauritania: "open now" uses Nouakchott time, wherever the visitor is.
function nowNKC(){try{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Nouakchott',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()),g=k=>(p.find(x=>x.type===k)||{}).value;
  return {d:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(g('weekday')),m:(+g('hour'))*60+(+g('minute'))}}catch(e){const n=new Date();return {d:n.getUTCDay(),m:n.getUTCHours()*60+n.getUTCMinutes()}}}
function openState(hours){const h=cleanHours(hours);if(!Object.keys(h).length)return null;const {d,m}=nowNKC();
  for(const [a,b] of h[d]||[]){const A=mins(a),B=mins(b);if(B>A?m>=A&&m<B:m>=A)return {on:1,txt:t('until')(b)}}
  for(const [a,b] of h[(d+6)%7]||[]){if(mins(b)<=mins(a)&&m<mins(b))return {on:1,txt:t('until')(b)}}
  const nx=(h[d]||[]).map(r=>r[0]).filter(a=>mins(a)>m).sort()[0];
  return {on:0,txt:nx?t('opensAt')(nx):''}}
const rangesTxt=r=>r.map(x=>x[0]+'–'+x[1]).join(', ');
function hoursHtml(hours){const h=cleanHours(hours);if(!Object.keys(h).length)return '';const today=String(nowNKC().d);
  return '<details class="shh"><summary>'+esc(t('s_hours'))+'</summary><table>'+DAYS.map(d=>'<tr'+(d===today?' class="today"':'')+'><th>'+esc(dayName(d))+'</th><td>'+(h[d]?'<bdi dir="ltr">'+esc(rangesTxt(h[d]))+'</bdi>':esc(t('dayClosed')))+'</td></tr>').join('')+'</table></details>'}
const sinceTxt=ts=>new Date(ts).toLocaleDateString(lcDate(),{month:'long',year:'numeric'});
async function shareSeller(u,n){const url=location.origin+'/#/u/'+u;
  try{if(navigator.share){await navigator.share({title:(n?n+' · ':'')+'SoukMR',url});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);toast(t('linkCopied'))}catch(e){toast(url)}}
const SHARE='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="19" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4" stroke="currentColor" stroke-width="2"/></svg>';
// Seller page: the shop's banner for a Pro seller, a simple card for a private seller, then all their ads.
function openSeller(u,n){F.seller=u;F.sellerN=n||F.sellerN||'';loadSeller(u);setView('seller')}
function loadSeller(u){
  if(live&&backend.fetchSeller)backend.fetchSeller(u).then(L=>{for(const a of L)extraAds.set(a.id,a);mergeAds();if(F.view==='seller'&&F.seller===u){if(!F.sellerN&&L[0])F.sellerN=L[0].n;render()}}).catch(()=>{});
  if(shopsOn()&&backend.shop)backend.shop(u).then(x=>{if(x)shopFull.set(u,x);else shopFull.delete(u);if(F.view==='seller'&&F.seller===u)render()}).catch(()=>{})}
function renderSeller(L){const el=$('#shead');if(F.view!=='seller'||!F.seller){el.hidden=true;el.innerHTML='';return}
  const u=F.seller,full=shopFull.get(u),sh=full&&full.open?full:(full?null:shopOf(u)),mine=u===me&&me!=='anon';
  const n=sh?sh.n:(F.sellerN||(ads.find(a=>a.by===u)||{}).n||'');
  const rate=live&&!String(u).startsWith('demo-')?rateHtml(u):'';
  const share='<button type="button" class="btn call shs" data-shshare>'+SHARE+'<span>'+esc(t('share'))+'</span></button>';
  el.hidden=false;
  if(sh){const st=openState(sh.hours),pl=place({city:sh.city,sec:sh.sec||''});
    el.className='shead pro';
    el.innerHTML='<div class="shc'+(sh.cover&&okImg(sh.cover)?'':' nocov')+'">'+(sh.cover&&okImg(sh.cover)?'<img src="'+esc(sh.cover)+'" alt="">':'')+'</div>'
      +'<div class="shm">'+avHtml(n,sh.logo,'shlg')+'<div class="shi"><h2><bdi>'+esc(n)+'</bdi></h2><div class="shb">'+proTag()+(sh.ver?verTag():'')
      +(st?'<span class="ost '+(st.on?'on':'off')+'">'+esc(t(st.on?'openNow':'closedNow'))+(st.txt?' · <bdi>'+esc(st.txt)+'</bdi>':'')+'</span>':'')+'</div>'
      +'<p class="shp">'+(pl?'<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="currentColor"/></svg> '+esc(pl):'')+(sh.addr?(pl?' · ':'')+'<span dir="auto">'+esc(sh.addr)+'</span>':'')+'</p>'
      +(full&&full.ts?'<small class="shs2">'+esc(t('since')(sinceTxt(full.ts)))+'</small>':'')+rate+'</div></div>'
      +(full&&full.about?'<p class="sha" dir="auto">'+esc(full.about)+'</p>':'')+(full?hoursHtml(full.hours):'')
      +'<div class="shx">'+share+(mine?'<button type="button" class="btn call" data-shedit>'+esc(t('editShop'))+'</button>':'')+'</div>';
  }else{
    el.className='shead priv';
    el.innerHTML='<div class="shm">'+avHtml(n,'','shlg')+'<div class="shi"><h2><bdi>'+esc(n)+'</bdi></h2>'+(shopsOn()?'<div class="shb"><span class="privtag">'+esc(t('privSeller'))+'</span></div>':'')+rate+'</div><div class="shx">'+share+'</div></div>';
  }}
$('#shead').addEventListener('click',e=>{
  if(e.target.closest('[data-shshare]')){const u=F.seller,sh=shopOf(u);shareSeller(u,sh?sh.n:F.sellerN);return}
  if(e.target.closest('[data-shedit]')){openShop();return}});
// ── shop editor ──
let shPics={logo:'',cover:''};
const shrinkTo=(f,max,q)=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(im.src);res(cv.toDataURL('image/jpeg',q))};im.onerror=()=>{URL.revokeObjectURL(im.src);res(null)};im.src=URL.createObjectURL(f)});
function drawShPics(){const f=$('#shform'),n=f.n.value.trim()||prof?.n||'?';
  $('#shCov').innerHTML=shPics.cover?'<img src="'+esc(shPics.cover)+'" alt="">':'';$('#shCov').classList.toggle('nocov',!shPics.cover);
  $('#shLogo').outerHTML=avHtml(n,shPics.logo,'shlg','shLogo');
  $('#shLogoX').hidden=!shPics.logo;$('#shCovX').hidden=!shPics.cover;
  $('#shLogoB').textContent=t(shPics.logo?'s_change':'s_pick');$('#shCovB').textContent=t(shPics.cover?'s_change':'s_pick')}
function hoursEd(h){h=cleanHours(h);
  $('#shHours').innerHTML=DAYS.map(d=>{const r=h[d]||[],on=r.length>0,a=r[0]||['09:00','19:00'],b=r[1];
    return '<div class="hr" data-day="'+d+'"><label class="hck"><input type="checkbox" data-hon'+(on?' checked':'')+'><span>'+esc(dayName(d))+'</span></label>'
      +'<span class="hts"'+(on?'':' hidden')+'><span class="hrg"><input type="time" data-h="0" value="'+a[0]+'" aria-label="'+esc(dayName(d))+' 1"><span>–</span><input type="time" data-h="1" value="'+a[1]+'" aria-label="'+esc(dayName(d))+' 1"></span>'
      +'<span class="hrg h2"'+(b?'':' hidden')+'><input type="time" data-h="2" value="'+(b?b[0]:'16:00')+'" aria-label="'+esc(dayName(d))+' 2"><span>–</span><input type="time" data-h="3" value="'+(b?b[1]:'22:00')+'" aria-label="'+esc(dayName(d))+' 2"><button type="button" class="hx" data-hrm aria-label="'+esc(t('s_remove'))+'">×</button></span>'
      +'<button type="button" class="lnk" data-hadd'+(b?' hidden':'')+'>+ '+esc(t('s_add'))+'</button></span>'
      +'<span class="hcl"'+(on?' hidden':'')+'>'+esc(t('dayClosed'))+'</span></div>'}).join('')
    +'<button type="button" class="lnk" data-hcopy>'+esc(t('s_copy'))+'</button>'}
function hoursVal(){const o={};$('#shHours').querySelectorAll('.hr').forEach(r=>{if(!r.querySelector('[data-hon]').checked)return;const v=k=>r.querySelector('[data-h="'+k+'"]').value;
  const L=[[v(0),v(1)]];if(!r.querySelector('.h2').hidden)L.push([v(2),v(3)]);const ok=L.filter(x=>HM.test(x[0])&&HM.test(x[1])&&x[0]!==x[1]);if(ok.length)o[r.dataset.day]=ok});return o}
$('#shHours').addEventListener('change',e=>{const r=e.target.closest('.hr');if(!r||!e.target.matches('[data-hon]'))return;const on=e.target.checked;r.querySelector('.hts').hidden=!on;r.querySelector('.hcl').hidden=on});
$('#shHours').addEventListener('click',e=>{const r=e.target.closest('.hr');
  if(e.target.closest('[data-hadd]')&&r){r.querySelector('.h2').hidden=false;e.target.closest('[data-hadd]').hidden=true;
    const e1=r.querySelector('[data-h="1"]'),s2=r.querySelector('[data-h="2"]');if(HM.test(e1.value)&&HM.test(s2.value)&&e1.value>s2.value)e1.value='13:00';return}
  if(e.target.closest('[data-hrm]')&&r){r.querySelector('.h2').hidden=true;r.querySelector('[data-hadd]').hidden=false;return}
  if(e.target.closest('[data-hcopy]')){const h=hoursVal(),first=DAYS.find(d=>h[d]);if(!first)return;const o={};for(const d of DAYS)o[d]=h[first];hoursEd(o)}});
function openShop(){if(!prof){toast(t('needAcc'));openAcc();return}
  const f=$('#shform'),s=myShop;$('#sherr').textContent='';
  f.n.value=s?s.n:prof.n||'';f.about.value=s?s.about:'';f.addr.value=s?s.addr:'';
  $('#shcity').innerHTML=CITIES.map(c=>'<option value="'+c[0]+'">'+esc(L3(c))+'</option>').join('');f.city.value=s?s.city:prof.city||'nkc';
  $('#shsect').innerHTML=optS(f.city.value,true);$('#shsect').value=s?s.sec:prof.sec||'';$('#shtown').value=f.city.value==='other'?cleanTown(s?s.sec:prof.sec):'';syncTown('#shcity','#shsect','#shtown');
  shPics={logo:s?s.logo:'',cover:s?s.cover:''};drawShPics();hoursEd(s?s.hours:{});
  if($('#dlgAcc').open)$('#dlgAcc').close();$('#dlgShop').showModal()}
$('#shcity').addEventListener('change',e=>{$('#shsect').innerHTML=optS(e.target.value,true);syncTown('#shcity','#shsect','#shtown');if(e.target.value==='other')$('#shtown').focus()});
$('#shform').n.addEventListener('input',()=>{if(!shPics.logo)drawShPics()});
for(const [k,max,q] of [['logo',320,.8],['cover',1200,.72]]){const K=k==='logo'?'Logo':'Cov';
  $('#sh'+K+'F').addEventListener('change',async e=>{const fl=e.target.files[0];e.target.value='';if(!fl)return;const d=await shrinkTo(fl,max,q);if(d){shPics[k]=d;drawShPics()}});
  $('#sh'+K+'X').addEventListener('click',()=>{shPics[k]='';drawShPics()})}
$('#shform').addEventListener('submit',async e=>{e.preventDefault();const f=e.target,er=$('#sherr');er.textContent='';
  const s={n:f.n.value.trim().replace(/\s+/g,' '),about:f.about.value.trim(),addr:f.addr.value.trim(),city:f.city.value,sec:$('#shsect').value,hours:hoursVal(),logo:shPics.logo,cover:shPics.cover};
  if(s.n.length<2||s.n.length>60){er.textContent=t('e_shopName');f.n.focus();return}
  if(s.city==='other'){s.sec=cleanTown($('#shtown').value);if(s.sec.length<2){er.textContent=t('e_town');$('#shtown').focus();return}}
  const btn=$('#shSave'),wasPro=amPro();btn.disabled=true;
  try{myShop=await backend.saveShop(s,true)}catch(x){er.textContent=errT(x,'e_save');return}finally{btn.disabled=false}
  shopFull.set(me,myShop);$('#dlgShop').close();toast(t(wasPro?'s_saved':'nowPro'));await loadShops();
  openSeller(me,myShop.n);window.scrollTo({top:0,behavior:'smooth'})});
const SUN='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const MOON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor"/></svg>';
let mode=ls.get('bwc_mode',null)||(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
function applyMode(){document.documentElement.dataset.mode=mode;const b=$('#modeBtn');b.innerHTML=mode==='light'?MOON:SUN;b.setAttribute('aria-label',t(mode==='light'?'toDark':'toLight'));b.title=b.getAttribute('aria-label');$('#amode').value=mode;
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=mode==='light'?'#f5f7f6':'#0b0d0c'}
const setMode=m=>{mode=m;ls.set('bwc_mode',m);applyMode()};
$('#modeBtn').addEventListener('click',()=>setMode(mode==='light'?'dark':'light'));
$('#amode').addEventListener('change',e=>setMode(e.target.value));
const saveLangAcc=()=>{if(prof&&backend.saveLang&&prof.lang!==lang){prof.lang=lang;backend.saveLang(lang).catch(()=>{})}};
function setLang(c){lang=c;langChosen=true;ls.set('bwc_lang',c);applyLang();saveLangAcc()}
// After sign-in: keep this device's choice (and save it to the account), or take the account's language on a new device.
function langFromProf(p){if(!p)return;if(langChosen)saveLangAcc();else if(LANGS.includes(p.lang)&&p.lang!==lang){lang=p.lang;ls.set('bwc_lang',lang)}langChosen=true}
function applyLang(){
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-tp]').forEach(e=>e.placeholder=t(e.dataset.tp));
  if($('#dlgAcc').open)accLabels();syncPU();
  $('#langBtn').value=$('#welLang').value=lang;
  $('#q').placeholder=matchMedia('(max-width:600px)').matches?t('find')+'…':t('q');$('#q').setAttribute('aria-label',t('find'));$('#city').setAttribute('aria-label',t('f_city'));$('#sect').setAttribute('aria-label',t('f_sector'));$('#sort').setAttribute('aria-label',t('sortBy'));fillP();$('#ftown').placeholder=$('#atown').placeholder=$('#shtown').placeholder=t('townPh');
  const co=CITIES.map(c=>'<option value="'+c[0]+'">'+esc(L3(c))+'</option>').join('');
  $('#city').innerHTML='<option value="">'+t('allc')+'</option>'+co;$('#city').value=F.city;
  $('#fcity').innerHTML=co;$('#acity').innerHTML=co;
  fillSect();renderPanel();
  const accL=t(!prof&&live&&me==='anon'?'login':'acc');$('#tabAccT').textContent=accL;$('#accBtnT').textContent=prof?.n||accL;
  $('#fcat').innerHTML=CATS.map(c=>'<option value="'+c.k+'">'+esc(nm(c))+'</option>').join('');
  if(F.sort==='fy'&&!taste.on())F.sort='new';
  $('#sort').innerHTML=(taste.on()?['fy','new','low','high']:['new','low','high']).map(s=>'<option value="'+s+'">'+t('s_'+s)+'</option>').join('');$('#sort').value=F.sort;
  $('#stype').innerHTML=[['','stAll'],['pro','stPro'],['priv','stPriv']].map(o=>'<option value="'+o[0]+'">'+esc(t(o[1]))+'</option>').join('');$('#stype').value=F.st;$('#stype').setAttribute('aria-label',t('stAria'));
  if($('#dlgShop').open){const h=hoursVal();hoursEd(h);drawShPics()}
  $('#cats').innerHTML=CATS.map(c=>'<button class="cat'+(F.cat===c.k?' on':'')+'" data-c="'+c.k+'" aria-pressed="'+(F.cat===c.k?'true':'false')+'"><span class="cst" style="'+stage(c.k)+'">'+art(c.k)+'</span><span class="cn">'+esc(nm(c))+'</span></button>').join('');
  bannerKey='';if($('#dlgPromo').open)renderPromoDlg();if($('#dlgMyPromo').open)renderMyPromo();if($('#dlgAdmin').open){admTabs();if(admTab==='set')admSettings();else admRender()}admBadge();
  applyMode();render();
}
const chip=(on,val,label,n)=>'<button type="button" class="chip'+(on?' on':'')+'" data-xv="'+esc(val)+'" aria-pressed="'+(on?'true':'false')+'">'+esc(label)+(n?'<small>'+n+'</small>':'')+'</button>';
const BACK='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const onCatPage=()=>!!F.cat&&!F.view;
// Category banner with the quick choices (rent or buy, brands, types…)
function renderHead(base){
  const h=$('#chead'),fb=$('#fbtn'),on=onCatPage();h.hidden=!on;fb.hidden=!on;$('#catPage').classList.toggle('oncat',on);
  if(!on){$('#xpanel').hidden=true;fb.setAttribute('aria-expanded','false');h.innerHTML='';return}
  const c=cat(F.cat),seg=SECOND[F.cat],mk=MAIN[F.cat],B=base.filter(a=>a.c===F.cat);
  const cnt=(k,v)=>B.filter(a=>(a.x||{})[k]===v&&xOk(a,k)).length;
  const n=xCount();$('#fcount').hidden=!n;$('#fcount').textContent=n;
  h.innerHTML='<div class="cban" style="--cc:'+c.c+';'+stage(c.k)+'">'
    +'<div class="cstage"><button type="button" class="cback" data-allcats>'+BACK+'<span>'+esc(t('allCats'))+'</span></button>'+art(c.k,'art cart')+'</div>'
    +'<div class="cinfo"><h2>'+esc(nm(c))+'</h2><p>'+esc(t('cs_'+c.k))+'</p>'
    +(seg?'<div class="seg" role="group" aria-label="'+esc(nm(XF[seg]))+'" data-xk="'+seg+'">'+chip(!F.xf[seg],'',t('anyx'))+optsFor(seg,F.xf).map(o=>chip(F.xf[seg]===o[0],o[0],L3(o))).join('')+'</div>':'')
    +'</div></div>'
    +(mk&&mk!==seg?'<div class="chips" role="group" aria-label="'+esc(nm(XF[mk]))+'" data-xk="'+mk+'">'+chip(!F.xf[mk],'',t('anyx'))+optsFor(mk,F.xf).map(o=>chip(F.xf[mk]===o[0],o[0],L3(o),cnt(mk,o[0]))).join('')+'</div>':'');
}
// The full filter panel for the open category.
function renderPanel(){const p=$('#xpanel');if(!F.cat){p.innerHTML='';return}
  const v=k=>esc(F.xf[k]??'');
  const pr='<label class="xprice"><span>'+esc(t('fPrice'))+'</span>'+rBtn('price')+'<small class="phint">'+esc(puHint().slice(t('pfIn').length+1))+'</small></label>';
  p.innerHTML='<div class="xgrid">'+(CATX[F.cat]||[]).filter(k=>shown(k,F.xf)).map(k=>{const d=XF[k],lab='<span>'+esc(nm(d))+'</span>';
    if(d.o)return '<label>'+lab+'<select data-xf="'+k+'"><option value="">'+esc(t('anyx'))+'</option>'+optsFor(k,F.xf).map(o=>'<option value="'+o[0]+'"'+(F.xf[k]===o[0]?' selected':'')+'>'+esc(L3(o))+'</option>').join('')+'</select></label>';
    if(d.steps)return '<label'+(k==='km'?' class="xwide"':'')+'>'+lab+rBtn(k)+'</label>';
    if(d.n)return '<label>'+lab+'<span class="rng"><input type="number" inputmode="numeric" min="0" data-xf="'+k+'|min" placeholder="'+esc(t('from'))+'" aria-label="'+esc(nm(d)+' '+t('from'))+'" value="'+v(k+'|min')+'"><input type="number" inputmode="numeric" min="0" data-xf="'+k+'|max" placeholder="'+esc(t('to'))+'" aria-label="'+esc(nm(d)+' '+t('to'))+'" value="'+v(k+'|max')+'"></span></label>';
    return '<label>'+lab+'<input type="search" autocomplete="off" data-xf="'+k+'" value="'+v(k)+'"></label>'}).join('')+pr
    +'</div><div class="xact"><button type="button" class="xreset" data-xreset>'+esc(t('reset'))+'</button><button type="button" class="xshow" data-xshow></button></div>'}
function fillSect(){
  const s=$('#sect');s.hidden=!F.city||(F.city==='other'&&!otherTowns().length);if(F.city){s.innerHTML=optS(F.city,1);s.value=F.sect}
}
const PLUS='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
function emptyHtml(){
  if(!onCatPage())return '<div class="empty"><b>'+t('none')+'</b>'+t('none2')+'</div>';
  const c=cat(F.cat),filtered=xCount()||F.q.trim()||F.city||F.min!==''||F.max!=='';
  return '<div class="empty ecat" style="--cc:'+c.c+';'+stage(c.k)+'"><i>'+art(c.k)+'</i><b>'+esc(filtered?t('noMatch'):t('emptyCat')(nm(c)))+'</b><span>'+esc(filtered?t('noMatch2'):t('emptyCat2'))+'</span>'
    +(filtered?'<button type="button" class="ebtn ghost" data-xreset>'+esc(t('reset'))+'</button>':'<button type="button" class="ebtn" data-postcat="'+c.k+'">'+PLUS+esc(t('postHere'))+'</button>')+'</div>'}
// One ad tile (home grid, category pages and the "For you" rows).
const shopLine=a=>{const sh=shopOf(a.by);return sh?'<span class="shl">'+(sh.logo&&okImg(sh.logo)?'<img src="'+esc(sh.logo)+'" alt="" loading="lazy">':'')+'<span class="shn" dir="auto">'+esc(sh.n)+'</span>'+(sh.ver?verIcon():'')+proTag()+'</span>':''};
const card=(a,i,mine)=>'<article class="ad'+(isPromo(a)&&!gone(a)?' promo':'')+(gone(a)?' gone':'')+'" tabindex="0" data-id="'+esc(a.id)+'">'+(saleTag(a)||(isPromo(a)?'<span class="tag ptag" title="'+esc(t('featuredT'))+'">'+STARI+esc(t('featured'))+'</span>':a.sample?'<span class="tag">'+t('sample')+'</span>':''))+'<button class="fav'+(favs.has(a.id)?' on':'')+(popFav===a.id?' pop':'')+(a.lk?' n':'')+'" data-f="'+esc(a.id)+'" aria-pressed="'+(favs.has(a.id)?'true':'false')+'" aria-label="'+esc(t(likesOn()?'like':'favs')+(a.lk?' · '+t('likesLine')(a.lk):''))+'">'+HEART+(a.lk?'<small>'+a.lk+'</small>':'')+'</button>'+pic(a,1,i)+'<div class="b"><span class="pr" data-pid="'+esc(a.id)+'" data-pc="1">'+priceHTML(a,1)+'</span><span class="tt">'+esc(a.t)+'</span>'+(xFacts(a).length?'<span class="xs">'+esc(xFacts(a).slice(0,3).join(' · '))+'</span>':'')+shopLine(a)+'<span class="mt"><span class="loc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="currentColor"/></svg> '+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span></span></div>'+(mine===true?mineFoot(a):'')+'</article>';
// Home only: "For you" (ads not opened yet that fit what this visitor looks at) and "Recently viewed".
// The order is worked out once per visit of a page, so liking or opening an ad never makes the list jump.
let gridSnap=null,rowSnap=null;const snapNow=()=>({sc:taste.scorer(),seen:new Set(taste.seen()),known:taste.known()});
let sortPicked=false; // the visitor chose an order themselves: keep it
const resnap=()=>{gridSnap=rowSnap=null;if(!sortPicked&&F.sort==='new'&&taste.known()){F.sort='fy';const s=$('#sort');if(s&&[...s.options].some(o=>o.value==='fy'))s.value='fy'}};
const homeView=()=>!F.cat&&!F.view&&!F.q.trim()&&F.min===''&&F.max==='';
const ARR=d=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7')+'" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const strip=(id,h,sub,L,extra)=>'<section class="frow" aria-labelledby="'+id+'"><div class="phd2"><div><h2 id="'+id+'">'+esc(h)+'</h2>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+(extra||'')
  +'<span class="sarr"><button type="button" class="sa" data-sa="-1" aria-label="'+esc(t('prevA'))+'">'+ARR(-1)+'</button><button type="button" class="sa" data-sa="1" aria-label="'+esc(t('nextA'))+'">'+ARR(1)+'</button></span></div>'
  +'<div class="strip">'+L.map(a=>card(a)).join('')+'</div></section>';
function renderPerso(base){const el=$('#perso');
  if(!loaded||!homeView()||!taste.on()){el.hidden=true;el.innerHTML='';return}
  const byId=new Map(base.map(a=>[a.id,a]));
  const rv=taste.seen().map(id=>byId.get(id)).filter(Boolean).slice(0,12);
  let fy=[];
  const S=rowSnap||(rowSnap=snapNow());
  if(S.known){const {sc,seen:rs}=S,per={},n=Date.now();
    fy=base.filter(a=>a.by!==me&&!rs.has(a.id)&&!favs.has(a.id)).map(a=>[sc(a)+0.1*Math.exp(-(n-a.ts)/(10*864e5)),a]).filter(x=>x[0]>=0.3).sort((x,y)=>y[0]-x[0]).map(x=>x[1])
      .filter(a=>(per[a.c]=(per[a.c]||0)+1)<=6).slice(0,10)}
  const keep=[...el.querySelectorAll('.strip')].map(s=>s.scrollLeft);
  const html=(fy.length>=2?strip('fyH',t('fyT'),t('fyS'),fy):'')+(rv.length?strip('rvH',t('rvT'),'',rv,'<button type="button" class="lnk hclr" data-hclr>'+esc(t('histClear'))+'</button>'):'');
  el.hidden=!html;el.innerHTML=html;el.querySelectorAll('.strip').forEach((s,i)=>{if(keep[i])s.scrollLeft=keep[i]})}
function clearHistory(){taste.clear();resnap();if(F.sort==='fy')F.sort='new';applyLang();toast(t('histCleared'))}
function render(){
  const q=F.q.trim().toLowerCase();
  const base=ads.filter(a=>inLists(a)&&!hid.has(a.id)&&(!F.city||a.city===F.city)&&(!F.sect||(F.city==='other'?townKey(a.sec)===townKey(F.sect):a.sec===F.sect))&&(F.view!=='seller'||a.by===F.seller)&&(!F.st||F.view==='seller'||(F.st==='pro')===isPro(a.by))&&(!q||(String(a.t)+' '+String(a.d||'')+' '+Object.values(a.x||{}).join(' ')+(a.city==='other'?' '+cleanTown(a.sec):'')).toLowerCase().includes(q))&&(F.min===''||(a.p!=null&&+a.p>=+F.min))&&(F.max===''||(a.p!=null&&+a.p<=+F.max))&&(F.view!=='fav'||favs.has(a.id))&&(F.view!=='mine'||a.by===me));
  let L=base.filter(a=>(!F.cat||a.c===F.cat)&&xOk(a));
  renderHead(base);renderSeller();renderMine();
  const sty=$('#stype');sty.hidden=!shopsOn()||!SHOPS.size||F.view==='seller';
  const pv=a=>a.p==null?Infinity:+a.p;
  const hv=a=>a.p==null?-1:+a.p;
  // "For you": what fits this visitor best, with a push for new ads so fresh things still come up.
  let fyv;if(F.sort==='fy'){const {sc,seen:sn}=gridSnap||(gridSnap=snapNow()),n=Date.now();fyv=new Map(L.map(a=>[a.id,sc(a)+0.3*Math.exp(-(n-a.ts)/(10*864e5))-(sn.has(a.id)?0.05:0)]))}
  L.sort(F.sort==='low'?(a,b)=>pv(a)-pv(b):F.sort==='high'?(a,b)=>hv(b)-hv(a):fyv?(a,b)=>fyv.get(b.id)-fyv.get(a.id)||b.ts-a.ts:(a,b)=>b.ts-a.ts);
  // Featured ads first (up to 4, in a different order on every visit so each paying seller gets the top spot).
  if(!F.view&&(F.sort==='new'||F.sort==='fy')){const P=L.filter(isPromo).sort((a,b)=>pRank(a.id)-pRank(b.id)).slice(0,4);if(P.length){const s=new Set(P);L=P.concat(L.filter(a=>!s.has(a)))}}
  renderPromo();
  const head=F.view==='fav'?t('favsT'):F.view==='mine'?t('mineT'):F.view==='seller'?t('sellerT')((shopOf(F.seller)||{}).n||F.sellerN):F.cat?nm(cat(F.cat)):t('all');
  const where=F.city==='other'&&F.sect?esc(cleanTown(F.sect)):F.city?esc(F.sect?sectN(F.city,F.sect)+(lang==='ar'?'، ':', '):'')+esc(cityN(F.city)):'';
  $('#title').innerHTML=onCatPage()?(loaded?esc(t('count')(L.length)):esc(t('loading')))+(where?'<span>'+where+'</span>':''):esc(head)+(where?' · '+where:'')+'<span>'+(loaded?t('count')(L.length):t('loading'))+'</span>'+(F.view==='seller'&&live&&!String(F.seller).startsWith('demo-')&&$('#shead').hidden?rateHtml(F.seller):'');
  lastCount=L.length;const xs=document.querySelector('[data-xshow]');if(xs)xs.textContent=t('showN')(L.length);if($('#dlgRng').open)rCount();
  $('#favBtn').classList.toggle('on',F.view==='fav');$('#mineBtn').classList.toggle('on',F.view==='mine');
  document.querySelectorAll('.tabs [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===F.view));
  if(!loaded){$('#grid').innerHTML='';return}
  renderPerso(base);
  $('#grid').innerHTML=L.length?L.map((a,i)=>card(a,i,F.view==='mine'&&saleOn()&&!a.sample)).join(''):emptyHtml();
}
function openAd(id){
  const a=ads.find(x=>x.id===id);if(!a)return;
  if(a.by!==me&&adOpen!==id){taste.viewed(a);countView(a)}
  const msg=encodeURIComponent(t('waMsg')+a.t);const ph=String(a.ph||'').replace(/\D/g,''),cc=ccOf(a),own=a.by===me,sold=isSold(a)&&!own,hasPh=ph.length>5&&!sold;
  // Live ads come without the phone number: a signed-in member fetches it (limited per day), a visitor is asked to sign in.
  const phWait=!sold&&live&&!a.sample&&a.hp&&!hasPh&&!!backend.adPhone,signed=!!(backend.uid&&backend.uid()),phSign=phWait&&!signed;
  if(phWait&&signed&&!a.phTry){a.phTry=1;backend.adPhone(a.id).then(r=>{if(r){a.ph=r.ph;a.cc=r.cc}else a.hp=false;if(adOpen===a.id&&$('#dlgAd').open)openAd(a.id)},e=>{a.phErr=e&&e.phone==='phone_limit'?'phLimit':'onlyChat';if(adOpen===a.id&&$('#dlgAd').open)openAd(a.id)})}
  const sh=!a.sample&&shopOf(a.by),sn=sh?sh.n:a.n,lk=favs.has(a.id);
  const AV=avHtml(sn,sh&&sh.logo),PT=sh?(sh.ver?verIcon():'')+proTag():'';
  const VB=live&&!a.sample?' <span class="vb" title="'+t('verifiedT')+'"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 22l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 12 2.1 8.8l3-1.7.9-3.3 3.4.4z" fill="currentColor"/><path d="M8 12.5l2.6 2.5L16 9.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'+t('verified')+'</span>':'';
  const masked=fmtPh(cc,ph).replace(/\d(?=(?:\D*\d){0,5}\D*$)/g,'•');
  const IC_CHAT='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const IC_WA='<svg width="25" height="25" viewBox="0 0 24 24"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-2z" fill="currentColor"/></svg>';
  const IC_TEL='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const chatAttr=' data-chat="'+esc(a.id)+'"';
  $('#adBody').innerHTML='<div class="phd"><span class="ring">'+AV+'</span><span><b dir="auto">'+esc(sn)+'</b>'+PT+VB+(live&&!a.sample?rateHtml(a.by,'c'):'')+'<br><small>'+esc(place(a))+' · '+esc(ago(a.ts))+'</small></span></div>'+gal(a)
  +'<div class="acts"><button class="ia'+(lk?' liked':'')+(own&&likesOn()?' own':'')+'" data-ff="'+esc(a.id)+'" aria-pressed="'+lk+'" aria-label="'+esc(t(likesOn()?'like':'favs'))+'"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg></button>'
  +(own||sold?'':'<button class="ia"'+chatAttr+' aria-label="'+t('msg')+'">'+IC_CHAT+'</button>')
  +(hasPh?'<a class="ia" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IC_WA+'</a><a class="ia" href="tel:+'+cc+ph+'" aria-label="'+t('call')+'">'+IC_TEL+'</a><button class="ia sp" data-copy="'+esc(fmtPh(cc,ph))+'" aria-label="copy"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>':'')+'</div>'
  +(sold?'<p class="sbar sold">'+esc(t('adSoldV'))+'</p>':isRes(a)&&!own?'<p class="sbar res">'+esc(t('adResV'))+'</p>':'')
  +(likesOn()&&!a.sample?'<p class="lks" aria-live="polite">'+likeLine(a)+'</p>':'')+'<div class="prow"><p class="pr" data-pid="'+esc(a.id)+'">'+priceHTML(a)+'</p>'+(hasP(a)?puSwitch():'')+'</div>'+(!own&&!sold&&!a.sample&&ofOn()?'<button type="button" class="btn ofad" data-ofad="'+esc(a.id)+'">'+TAGI+esc(t('ofBtn'))+'</button>':'')+'<h3 data-trt>'+esc(a.t)+'</h3><p class="trn" data-trn hidden></p><div class="facts">'+(isPromo(a)?'<span class="fpro" title="'+esc(t('featuredT'))+'">'+STARI+esc(t('featured'))+'</span>':'')+'<span>'+esc(nm(cat(a.c)))+'</span>'+'<span>'+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span>'+(a.neg?'<span>'+t('neg')+'</span>':'')+(a.sample?'<span>'+t('sample')+'</span>':'')+'</div>'
  +(xRows(a).length?'<h4 class="dth">'+esc(t('details'))+'</h4><dl class="dt">'+xRows(a).map(r=>'<div><dt>'+esc(r[0])+'</dt><dd dir="auto">'+esc(r[1])+'</dd></div>').join('')+'</dl>':'')+'<div class="desc" dir="auto" data-trd>'+esc(a.d||'')+'</div>'
  +saleBoxHtml(a)+(own?'<div class="pbox" data-pbox>'+promoBoxHtml(a)+'</div>':'<div class="tips"><b>'+t('safetyT')+'</b><ul><li>'+t('tip1')+'</li><li>'+t('tip2')+'</li><li>'+t('tip3')+'</li></ul></div>')
  +'<div class="seller"><div class="sl">'+AV+'<span><b dir="auto">'+esc(sn)+'</b>'+PT+VB+'<br><small>'+esc(sh?t('proTagT'):place(a))+'</small>'+(live&&!a.sample?'<br>'+rateHtml(a.by):'')+'</span><button class="lk'+(sh?' shopb':'')+'" data-seller="'+esc(a.by)+'" data-sn="'+esc(sn)+'">'+(sh?esc(t('shopAds')(ads.filter(x=>x.by===a.by&&!gone(x)).length)):t('sellerAds')+' ('+ads.filter(x=>x.by===a.by&&!gone(x)).length+')')+'</button></div>'
  +(live&&!own&&!a.sample&&backend.myRating?'<div class="rate" data-rate="'+esc(a.by)+'" data-rn="'+esc(sn)+'"></div>':'')
  +(hasPh?'<div class="num"><span>'+esc(masked)+'</span><button type="button" class="shownum" data-num="'+esc(fmtPh(cc,ph))+'">'+t('showNum')+'</button></div>'
    :phSign?'<div class="num"><span dir="ltr">+'+esc(cc)+' •• •• •• ••</span><button type="button" class="shownum" data-numsign>'+esc(t('signNum'))+'</button></div>'
    :phWait&&a.phErr?'<small style="color:var(--mut)">'+esc(t(a.phErr))+'</small>'
    :phWait?'<div class="num"><span dir="ltr">+'+esc(cc)+' •• •• •• ••</span></div>'
    :sold?'':'<small style="color:var(--mut)">'+t('onlyChat')+'</small>')
  +'<div class="btns">'+(own||sold?'':'<button class="btn chatb"'+chatAttr+'>'+IC_CHAT+t('msg')+'</button>')
  +(hasPh?'<a class="btn wa" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener">'+t('wa')+'</a><a class="btn call" href="tel:+'+cc+ph+'">'+t('call')+'</a>':'')
  +(own?'<button class="btn edit" data-edit="'+esc(a.id)+'">'+t('edit')+'</button><button class="btn del" data-del="'+esc(a.id)+'">'+t('del')+'</button>':'')+'</div></div>'
  +'<div class="sim" hidden></div>'
  +(own||a.sample?'':'<button class="danger rep" data-rep="'+esc(a.id)+'">'+t('report')+'</button>');
  adOpen=a.id;if(!$('#dlgAd').open)$('#dlgAd').showModal();
  fillRate();fillSim(a);trApply(a)}
// Automatic translation of the open ad's title and description into the reader's language.
// The ad is shown as written first; the translation replaces it when it arrives. If it can't be translated,
// nothing changes. "Show original" / "Show translation" switches back and forth for that ad.
const trOrig=new Set();
const langName=c=>{try{return new Intl.DisplayNames([LOCALE[lang]||'fr'],{type:'language'}).of(c)||c}catch(e){return c}};
function trApply(a){
  const box=$('#adBody');if(!box||adOpen!==a.id)return;
  const h=box.querySelector('[data-trt]'),d=box.querySelector('[data-trd]'),n=box.querySelector('[data-trn]');if(!h||!d||!n)return;
  const to=trNeed(a,lang,live);let e=to&&trGet(a,to);
  if(to&&!e){trLoad(a,to).then(()=>{if(adOpen===a.id&&$('#dlgAd').open)trApply(ads.find(x=>x.id===a.id)||a)});e=trGet(a,to)}
  const ok=e&&e.st==='ok',orig=!ok||trOrig.has(a.id);
  h.textContent=orig?a.t:e.t;d.textContent=orig?(a.d||''):e.d;
  n.hidden=!(e&&(e.st==='wait'||ok));
  n.innerHTML=!e?'':e.st==='wait'?'<span class="trw">'+esc(t('trWait'))+'</span>'
    :ok?'<span>'+esc(t(orig?'trOrig':'trAuto')(langName(e.from)))+'</span> · <button type="button" class="lk trb" data-trtog="'+esc(a.id)+'">'+esc(t(orig?'trShowT':'trShowO'))+'</button>':'';
}
// "Similar ads" under an open ad. On the live site, that category's newest ads are loaded once so there is enough to compare.
const simLoaded=new Set();
function fillSim(a){const box=$('#adBody .sim');if(!box)return;
  const L=taste.similar(a,ads.filter(x=>!hid.has(x.id)&&!gone(x)&&x.by!==me));
  box.hidden=!L.length;box.innerHTML=L.length?'<div class="phd2"><h4 class="dth">'+esc(t('simT'))+'</h4><span class="sarr"><button type="button" class="sa" data-sa="-1" aria-label="'+esc(t('prevA'))+'">'+ARR(-1)+'</button><button type="button" class="sa" data-sa="1" aria-label="'+esc(t('nextA'))+'">'+ARR(1)+'</button></span></div><div class="strip">'+L.map((x,i)=>card(x,i)).join('')+'</div>':'';
  if(live&&backend.fetchCat&&!simLoaded.has(a.c)){simLoaded.add(a.c);const c=a.c;backend.fetchCat(c).then(R=>{let n=0;for(const x of R)if(!extraAds.has(x.id)){extraAds.set(x.id,x);n++}if(!n)return;mergeAds();if(adOpen===a.id)fillSim(ads.find(x=>x.id===a.id)||a)}).catch(()=>simLoaded.delete(c))}
}
// ── my stars for the seller of the open ad ──
let adOpen=null,myRate={stars:0,can:false},pendingLike=null,pendingAd=null;
const rateBoxHtml=(name,st)=>{const k=st.stars||0,dis=!st.can&&!k;
  const note=st.loading?'':!prof?t('rateSignIn'):k?t('rateYours')(t('starN')(k)):st.can?t('rateTap'):t('rateAfterChat')(name);
  return '<b>'+esc(t('rateT')(name))+'</b><div class="sin'+(dis?' off':'')+'" role="radiogroup" aria-label="'+esc(t('rateT')(name))+'">'+[1,2,3,4,5].map(i=>'<button type="button" role="radio" class="'+(i<=k?'on':'')+'" data-star="'+i+'" aria-checked="'+(i===k)+'" aria-label="'+esc(t('starN')(i))+'"'+(st.loading?' disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+STAR+'</svg></button>').join('')+'</div>'
    +'<small>'+esc(note)+'</small>'+(k&&!st.loading?'<button type="button" class="unrate" data-unrate>'+esc(t('rateRemove'))+'</button>':'')};
async function fillRate(){const box=$('#adBody [data-rate]');if(!box)return;const u=box.dataset.rate,n=box.dataset.rn,id=adOpen;
  if(!prof){myRate={stars:0,can:false};box.innerHTML=rateBoxHtml(n,myRate);return}
  box.innerHTML=rateBoxHtml(n,{loading:1,stars:0,can:true});
  let st;try{st=await backend.myRating(u)}catch(x){box.remove();return}
  if(adOpen!==id||!box.isConnected)return;myRate=st;box.innerHTML=rateBoxHtml(n,st)}
async function rateClick(k){const box=$('#adBody [data-rate]');if(!box)return;const u=box.dataset.rate,n=box.dataset.rn;
  if(!prof){pendingAd=adOpen;$('#dlgAd').close();toast(t('rateSignIn'));openAcc();return}
  if(k===myRate.stars)return;
  if(k&&!myRate.can){toast(t('rateAfterChat')(n));return}
  const old=myRate;myRate={...old,stars:k};box.innerHTML=rateBoxHtml(n,myRate);
  try{await backend.rate(u,k);rateCache.delete(u);document.querySelectorAll('[data-rt]').forEach(e=>{if(e.dataset.rt===u)e.outerHTML=rateHtml(u,e.dataset.sz)});toast(t(k?'rated':'rateRemoved'))}
  catch(x){myRate=old;if(box.isConnected)box.innerHTML=rateBoxHtml(n,old);toast(errT(x,'e_save'))}}
// ── likes: a like is a favourite the seller can count. Needs an account on the live site. ──
function setLiked(id,on){if(on===favs.has(id))return;on?favs.add(id):favs.delete(id);ls.set('bwc_favs',[...favs]);
  if(likesOn())for(const a of [...baseAds,...extraAds.values()])if(a.id===id)a.lk=Math.max(0,(a.lk||0)+(on?1:-1));
  popFav=on?id:'';render();popFav='';document.querySelectorAll('#adBody [data-f]').forEach(b=>{if(b.dataset.f===id){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}});if(adOpen===id&&$('#dlgAd').open){const b=$('#adBody [data-ff]');if(b){b.classList.toggle('liked',on);b.setAttribute('aria-pressed',on)}const l=$('#adBody .lks');const a=ads.find(x=>x.id===id);if(l&&a)l.innerHTML=likeLine(a)}}
async function toggleLike(id){const a=ads.find(x=>x.id===id);
  if(!likesOn()||!a||a.sample){if(a&&!favs.has(id)&&a.by!==me)taste.ad(a,5);setLiked(id,!favs.has(id));return}
  if(a.by===me){toast(t('ownLike'));return}
  if(!prof){pendingLike=id;toast(t('likeNeedAcc'));openAcc();return}
  const on=!favs.has(id);setLiked(id,on);if(on)taste.ad(a,5);
  try{await backend.like(id,on)}catch(x){setLiked(id,!on);toast(errT(x,'e_save'))}}
// My likes come from the server. The first time an account signs in on this phone, hearts saved before are added to it.
let likesFor=null,likesP=null;
function loadLikes(){if(!likesOn()||me==='anon')return Promise.resolve();if(likesFor===me&&likesP)return likesP;likesFor=me;return likesP=fetchLikes(me)}
async function fetchLikes(u){
  let srv;try{srv=new Set(await backend.myLikes())}catch(x){if(likesFor===u){likesFor=null;likesP=null}return}
  const synced=ls.get('bwc_favsync',[]);
  let up=0;if(!synced.includes(u)){const add=[...favs].filter(id=>!srv.has(id)&&!/^s\d+$/.test(id)).slice(0,100);
    const res=await Promise.allSettled(add.map(id=>backend.like(id,true)));res.forEach((r,i)=>{if(r.status==='fulfilled'){srv.add(add[i]);up++}});
    ls.set('bwc_favsync',[...synced,u].slice(-20))}
  if(me!==u)return;favs=srv;ls.set('bwc_favs',[...favs]);render();if(up&&backend.reloadAds)backend.reloadAds()}
function clearLikes(){if(!likesOn())return;likesFor=null;likesP=null;favs=new Set();ls.set('bwc_favs',[]);render()}
// After signing in: finish what the person wanted to do.
async function afterSignIn(){loadReqs();loadMine();if(pendingMine){pendingMine=false;showMine()}await loadMyShop();if($('#dlgAcc').open)accLabels();if(pendingPromo){const c=pendingPromo;pendingPromo=null;openPromo(c.kind,c.ad)}await loadLikes();
  if(pendingLike){const id=pendingLike;pendingLike=null;if(!favs.has(id))toggleLike(id)}
  if(pendingAd){const id=pendingAd;pendingAd=null;openAd(id)}
  else if(adOpen&&$('#dlgAd').open){const sc=$('#dlgAd').scrollTop;openAd(adOpen);$('#dlgAd').scrollTop=sc}}
function setAds(list){baseAds=list;mergeAds();loaded=true;render();loadMine()}

// Open the chat from an e-mail link once my messages are loaded. Not one of my chats: show my messages instead.
function openPendingConv(){if(!pendingConv||!live||me==='anon')return;const c=chatList().find(x=>x.key===pendingConv);pendingConv='';
  closeWel();if(c){chatView={key:c.key,w:c.w,wn:c.wn,ad:c.ad,adT:c.adT};renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal()}else openInbox()}
async function boot(){
  readRoute();
  applyLang();if(F.cat)showCat(false);
  $('#live').textContent=t(live?'live':'local');$('#live').classList.toggle('ok',live);
  try{me=await backend.init()||'anon'}catch(e){me='anon'}
  if(live){
    try{prof=me!=='anon'?await backend.getProfile():null}catch(e){prof=null}
    loadMyShop();admCheck();
    langFromProf(prof);
    applyLang();
    backend.onAuth(async u=>{if(mineFor&&mineFor!==(u||'anon'))forgetMine();me=u||'anon';known=null;if(!u)myShop=null;if(u&&(codeStep||needPw))return;try{prof=u?await backend.getProfile():null}catch(e){prof=null}if(u)loadMyShop();admCheck();if(u&&(codeStep||needPw))return;applyLang();backend.reloadInbox&&backend.reloadInbox();loadReqs();if(u)loadLikes();else if(likesFor)clearLikes()});
    loadLikes();
    backend.watchInbox(L=>{const fresh=known&&me!=='anon'?L.filter(x=>x.f!==me&&!known.has(x.id)):[];known=me!=='anon'?new Set(L.map(x=>x.id)):null;inbox=L;badge();if(pendingConv&&me!=='anon'&&prof){openPendingConv();return}if($('#dlgChat').open)renderChat();if(fresh.length)newMsgAlert(fresh[fresh.length-1])});
    backend.watchAds(L=>setAds(L),()=>{$('#live').textContent=t('e_load');$('#live').classList.remove('ok');setAds([])});
  }else{
    me=backend.uid();prof=await backend.getProfile();await loadMyShop();
    backend.watchAds(L=>setAds([...L,...SAMPLES]));
  }
  loadShops().then(()=>{if(F.view==='seller'&&F.seller)loadSeller(F.seller)});if(live)setInterval(()=>{if(document.visibilityState==='visible')loadShops()},6e5);
  loadPromo();if(live&&PROMO_ON)setInterval(()=>{if(document.visibilityState==='visible')loadPromo()},6e5);
  welcome();
  shortcut();
  // E-mail link while signed out: sign in first, then the chat opens.
  if((pendingConv||pendingMine)&&live&&me==='anon'){closeWel();toast(t('needAcc'));openAcc()}
  else if(pendingMine){pendingMine=false;closeWel();showMine()}
}
// App shortcuts (long-press the app icon): /?go=post, /?go=msgs, /?go=favs
function shortcut(){
  const go=new URLSearchParams(location.search).get('go');
  const act={post:()=>openPost(),msgs:()=>openInbox(),favs:()=>$('#favBtn').click()}[go];
  if(!go)return;
  history.replaceState(null,'','/');
  if(!act)return;
  $('#wel').classList.remove('on');
  act();
}

$('#sform').addEventListener('submit',e=>{e.preventDefault();F.q=$('#q').value;taste.search(F.q);if(F.city!==$('#city').value){F.city=$('#city').value;taste.place(F.city);F.sect='';fillSect()}leaveSeller();F.view='';gridSnap=null;render();$('#title').scrollIntoView({behavior:'smooth',block:'start'})});
$('#city').addEventListener('change',()=>{F.city=$('#city').value;taste.place(F.city);F.sect='';fillSect();render()});
$('#sect').addEventListener('change',e=>{F.sect=e.target.value;render()});
// ── category pages: web address, back button, smooth change ──
const routeCat=()=>{const h=location.hash.replace(/^#\/?/,'');const i=h.indexOf('?');const c=i<0?h:h.slice(0,i);return {c:CATS.some(x=>x.k===c)?c:'',p:new URLSearchParams(i<0?'':h.slice(i+1))}};
// A seller's page has its own address too: soukmr.com/#/u/<member id> (shareable).
const routeSeller=()=>{const m=/^#\/u\/([A-Za-z0-9-]{4,40})$/.exec(location.hash);return m?m[1]:''};
function writeRoute(push){const qs=new URLSearchParams();for(const k in F.xf)if(F.xf[k]!==''&&F.xf[k]!=null)qs.set(k,F.xf[k]);
  const h=F.view==='seller'&&F.seller?'#/u/'+F.seller:F.cat?'#/'+F.cat+(String(qs)?'?'+qs:''):'';if(h===location.hash||(!h&&!location.hash))return;
  history[push?'pushState':'replaceState'](null,'',location.pathname+location.search+h)}
function readRoute(){const u=routeSeller();if(u){F.cat='';F.xf={};F.view='seller';if(F.seller!==u)F.sellerN='';F.seller=u;return}const r=routeCat();F.cat=r.c;F.xf={};if(r.c){for(const [k,v] of r.p){if((CATX[r.c]||[]).includes(k.split('|')[0]))F.xf[k]=String(v).slice(0,40)}pruneXF()}}
let extraAds=new Map(),baseAds=[];
function mergeAds(){const ids=new Set(baseAds.map(a=>a.id));ads=baseAds.concat([...extraAds.values()].filter(a=>!ids.has(a.id)))}
// The home feed holds the newest ads; a category page also loads that category's own newest ads from the server.
function fetchCat(){if(!live||!F.cat||!backend.fetchCat)return;const c=F.cat;
  backend.fetchCat(c).then(L=>{for(const a of L)extraAds.set(a.id,a);mergeAds();if(F.cat===c)render()}).catch(()=>{})}
function showCat(scroll){resnap();
  document.querySelectorAll('.cat').forEach(x=>{const on=x.dataset.c===F.cat;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false');if(on){const st=x.parentNode,r=x.getBoundingClientRect(),s=st.getBoundingClientRect();st.scrollBy({left:(r.left+r.width/2)-(s.left+s.width/2),behavior:inVT?'instant':'smooth'})}});
  if(!F.cat){const st=$('#cats');st.scrollTo({left:0,behavior:inVT?'instant':'smooth'})}
  $('#xpanel').hidden=true;$('#fbtn').setAttribute('aria-expanded','false');renderPanel();render();
  if(!inVT)for(const el of [$('#catPage'),$('#grid')]){el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')}
  if(scroll){const hd=document.querySelector('header'),off=getComputedStyle(hd).position==='sticky'?hd.offsetHeight:0;
    const el=off?$('#cats'):(F.cat?$('#catPage'):$('#cats'));const top=el.getBoundingClientRect().top+window.scrollY-off-(off?0:8);if(off?window.scrollY>top+4:Math.abs(window.scrollY-top)>4)window.scrollTo({top,behavior:'instant'})}
  fetchCat()}
function setCat(c,push=true){if(c&&c!==F.cat)taste.category(c);F.cat=c;F.xf={};F.view='';F.seller='';F.sellerN='';writeRoute(push);showCat(true)}
// Connected switch: the tapped category tile grows into the page header (and shrinks back on the way out).
function morph(next,update){
  const prev=onCatPage()?F.cat:'';
  if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches||prev===next){update();return}
  const tile=k=>k&&document.querySelector('.cat[data-c="'+k+'"]');
  const name=(el,on)=>{if(!el)return;const s=el.querySelector('.cst'),a=s&&s.querySelector('svg');if(s)s.style.viewTransitionName=on?'cstage':'';if(a)a.style.viewTransitionName=on?'cart':''};
  const hd=$('#chead');
  if(next){hd.classList.add('vt-off');name(tile(next),true)}
  inVT=true;
  let vt;try{vt=document.startViewTransition(()=>{name(tile(next),false);hd.classList.remove('vt-off');update();if(!next)name(tile(prev),true)})}
  catch(e){name(tile(next),false);hd.classList.remove('vt-off');inVT=false;update();return}
  vt.finished.finally(()=>{inVT=false;name(tile(prev),false);name(tile(next),false)});
}
const goCat=(c,push=true)=>morph(c,()=>setCat(c,push));
window.addEventListener('popstate',()=>{const u=routeSeller();if(u){readRoute();loadSeller(u);showCat(true);return}const r=routeCat();morph(r.c,()=>{readRoute();F.view='';F.seller='';showCat(true)})});
// Drop choices that no longer fit (e.g. melhfa after choosing Men, rooms after choosing land).
function pruneXF(){for(const k of CATX[F.cat]||[]){if(!shown(k,F.xf)){delete F.xf[k];delete F.xf[k+'|min'];delete F.xf[k+'|max'];continue}
  if(XF[k].o&&F.xf[k]&&!optsFor(k,F.xf).some(o=>o[0]===F.xf[k]))delete F.xf[k]}}
const setXF=(k,v)=>{if(v===''||v==null)delete F.xf[k];else{F.xf[k]=v;if(!k.includes('|'))taste.filter(F.cat,k,v)}pruneXF();writeRoute(false);render();if(DEPS.has(k)&&!$('#xpanel').hidden){const a=document.activeElement?.dataset?.xf;renderPanel();if(a){const el=$('#xpanel [data-xf="'+a+'"]');el&&el.focus({preventScroll:true})}}};
function resetFilters(){F.xf={};Object.assign(F,{q:'',city:'',sect:'',min:'',max:'',st:''});$('#stype').value='';$('#q').value='';$('#city').value='';fillP();fillSect();writeRoute(false);renderPanel();render()}
$('#fbtn').addEventListener('click',()=>{const p=$('#xpanel'),open=p.hidden;p.hidden=!open;$('#fbtn').setAttribute('aria-expanded',open?'true':'false');if(open){renderPanel();render();const f=p.querySelector('select,input');f&&f.focus({preventScroll:true})}});
$('#xpanel').addEventListener('input',e=>{const k=e.target.dataset.xf;if(k){setXF(k,String(e.target.value).trim());return}
});
$('#catPage').addEventListener('click',e=>{
  const c=e.target.closest('[data-xv]');if(c){const k=c.parentNode.dataset.xk;setXF(k,F.xf[k]===c.dataset.xv?'':c.dataset.xv);renderPanel();return}
  if(e.target.closest('[data-allcats]')){goCat('');return}
  if(e.target.closest('[data-xreset]')){resetFilters();return}
  if(e.target.closest('[data-xshow]')){$('#xpanel').hidden=true;$('#fbtn').setAttribute('aria-expanded','false');$('#grid').scrollIntoView({behavior:'smooth',block:'start'})}});
$('#grid').addEventListener('click',e=>{if(e.target.closest('[data-xreset]')){e.stopPropagation();resetFilters();return}const p=e.target.closest('[data-postcat]');if(p){e.stopPropagation();openPost(null,p.dataset.postcat)}},true);
const setView=v=>{const was=F.view;F.view=v;if(v==='mine')mineOpened();if(v!=='seller'){F.seller='';F.sellerN=''}if(v==='seller'||was==='seller')writeRoute(v==='seller'&&location.hash!=='#/u/'+F.seller);render();window.scrollTo({top:0,behavior:'smooth'})};
document.querySelectorAll('.tabs [data-v]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.v===''){Object.assign(F,{cat:'',q:'',xf:{}});writeRoute(true);renderPanel();$('#q').value='';document.querySelectorAll('.cat').forEach(x=>x.classList.remove('on'))}setView(b.dataset.v)}));
let pending=false;
function welcome(){if(!prof&&!ls.get('bwc_wel',0))$('#wel').classList.add('on')}
const closeWel=()=>{$('#wel').classList.remove('on');ls.set('bwc_wel',1)};
$('#welGo').addEventListener('click',()=>{closeWel();openAcc()});
$('#welLater').addEventListener('click',closeWel);
$('#welLang').addEventListener('change',e=>{setLang(e.target.value);if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
let codeStep=false,am='in',needPw=false,pendOld=null,shopTo='';
function accLabels(){const signedIn=!live||me!=='anon',anon=!signedIn,f=$('#aform');
  $('#accH').textContent=t(prof?'acc_t':needPw?(am==='up'?'upT':'resetT'):anon?(am==='in'?'login':am==='up'?'upT':'resetT'):'signup');
  $('#accSave').textContent=t(prof?'saveProf':needPw?'pwSaveBtn':anon?(am==='in'?'login':codeStep?'verify':'sendCode'):'signupBtn');
  const n=$('#accNote');n.dataset.t=needPw?'pwStepNote':anon?(am==='in'?'inNote':am==='up'?'upNote':'resetNote'):'acc_note';n.textContent=t(n.dataset.t);
  const l=$('#aPhL');l.dataset.t=live?'phoneNum':'f_phone';l.textContent=t(l.dataset.t);$('#aSum').hidden=!prof;
  document.querySelectorAll('#aform .upf').forEach(e=>e.hidden=(anon&&am!=='up')||needPw);
  $('#pwRow').hidden=!live||(anon&&am!=='in');const pl=$('#pwL');pl.dataset.t=anon?(am==='in'?'pw':'pwNew'):needPw?'pwNew':'pwChange';pl.textContent=t(pl.dataset.t);
  f.pw.autocomplete=anon&&am==='in'?'current-password':'new-password';$('#accOut').hidden=!(live&&signedIn)||needPw;
  $('#pwEye').setAttribute('aria-label',t(f.pw.type==='password'?'pwShow':'pwHide'));
  $('#accAdv').hidden=!canAdvertise()||!prof;accLabels2();$('#accAdmin').hidden=!isAdm||!prof;admBadge();
  $('#atype').hidden=!shopsOn()||(anon&&am!=='up')||needPw||codeStep;$('#atypeH').textContent=t(f.kind.value==='pro'?'typeProH':'typePrivH');
  $('#accShop').hidden=$('#accShopPage').hidden=!prof||!amPro();$('#apro').innerHTML=prof&&amPro()?proTag():'';
  $('#tbox').hidden=needPw||codeStep||(anon&&am!=='in');$('#aperso').value=taste.on()?'1':'';
  $('#amLinks').hidden=!anon;$('#amForgot').hidden=am!=='in';$('#amSwitch').textContent=t(am==='in'?'toUp':'toIn');
  renderEmail();
}
function setAm(m){am=m;codeStep=false;$('#codeRow').hidden=true;const f=$('#aform');f.code.value='';$('#aerr').textContent='';accLabels()}
const accCount=()=>{$('#acount').textContent=t('myCount')(ads.filter(a=>a.by===me&&!gone(a)).length)};
function openAcc(){
  const f=$('#aform');$('#aerr').textContent='';
  am='in';codeStep=false;needPw=false;pendOld=null;$('#codeRow').hidden=true;f.code.value='';f.pw.value='';f.pw.type='password';$('#pwEye').setAttribute('aria-pressed','false');
  const signedIn=!live||me!=='anon';
  f.kind.value=amPro()?'pro':'priv';
  accLabels();$('#accDel').hidden=!prof;$('#accOut').hidden=!(live&&signedIn);
  f.ph.disabled=f.cc.disabled=live&&signedIn;
  f.n.value=prof?.n||'';f.cc.value=ccOf(prof);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=prof?.ph||'';f.city.value=prof?.city||'nkc';$('#asect').innerHTML=optS(f.city.value);if(prof?.sec)$('#asect').value=prof.sec;$('#atown').value=f.city.value==='other'?cleanTown(prof?.sec):'';syncTown('#acity','#asect','#atown');
  $('#ashow').value=ls.get('bwc_showph',true)?'1':'';$('#alang').value=lang;$('#aav').textContent=(prof?.n||'?').charAt(0);$('#aname').textContent=prof?.n||t('needAcc');
  accCount();$('#arate').innerHTML=prof&&live?rateHtml(me):'';renderAccStats();$('#dlgAcc').showModal();
  loadEmail();loadStats();
}
$('#atype').addEventListener('change',()=>{$('#atypeH').textContent=t($('#aform').kind.value==='pro'?'typeProH':'typePrivH')});
$('#accShop').addEventListener('click',openShop);
$('#accShopPage').addEventListener('click',()=>{$('#dlgAcc').close();openSeller(me,myShop&&myShop.n);});
$('#amSwitch').addEventListener('click',()=>{setAm(am==='in'?'up':'in');$('#aform').pw.value=''});
$('#amForgot').addEventListener('click',()=>{setAm('reset');$('#aform').pw.value=''});
$('#pwEye').addEventListener('click',()=>{const i=$('#apw'),show=i.type==='password';i.type=show?'text':'password';$('#pwEye').setAttribute('aria-pressed',String(show));$('#pwEye').setAttribute('aria-label',t(show?'pwHide':'pwShow'))});
$('#tabAcc').addEventListener('click',openAcc);$('#accBtn').addEventListener('click',openAcc);
$('#acity').addEventListener('change',e=>{$('#asect').innerHTML=optS(e.target.value);syncTown('#acity','#asect','#atown');if(e.target.value==='other')$('#atown').focus()});
$('#fcity').addEventListener('change',e=>{$('#fsect').innerHTML=optS(e.target.value);syncTown('#fcity','#fsect','#ftown');if(e.target.value==='other')$('#ftown').focus()});
$('#alang').addEventListener('change',e=>{setLang(e.target.value);$('#aname').textContent=prof?.n||t('needAcc');accCount();renderAccStats();$('#arate').innerHTML=prof&&live?rateHtml(me):'';$('#live').textContent=t(live?'live':'local');accLabels()});
$('#aform').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;const p={n:f.n.value.trim(),cc:f.cc.value,ph:normPh(f.cc.value,f.ph.value),city:f.city.value,sec:$('#asect').value};
  p.lang=lang;const er=$('#aerr');er.textContent='';
  if(p.city==='other'){p.sec=cleanTown($('#atown').value);if(p.sec.length<2&&!$('#atown').closest('.upf').hidden){er.textContent=t('e_town');$('#atown').focus();return}}
  const anon=live&&me==='anon';
  if(!p.n&&!anon&&!needPw){er.textContent=t('e_name');return}if(p.ph&&!okPh(p.cc,p.ph)){er.textContent=t('e_phone');return}
  const btn=$('#accSave');btn.disabled=true;let pwChanged=false;
  try{
    if(anon){
      if(!p.ph){er.textContent=t('phoneReq');return}
      const pw=f.pw.value;
      const welcome=(old,msg)=>{prof=old;langFromProf(old);applyLang();backend.reloadInbox&&backend.reloadInbox();$('#dlgAcc').close();toast(t(msg));if(pending){pending=false;openPost()}if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}afterSignIn()};
      const verified=()=>{codeStep=false;$('#codeRow').hidden=true;f.code.value='';f.pw.value='';f.ph.disabled=f.cc.disabled=true;$('#accOut').hidden=false;accLabels()};
      if(am==='in'){
        if(!pw){er.textContent=t('e_login');f.pw.focus();return}
        try{me=await backend.signInPassword(p.cc,p.ph,pw)}catch(x){er.textContent=t(x&&x.status===429?'e_limit':'e_login');return}
        let old=null;try{old=await backend.getProfile()}catch(x){}
        if(old){welcome(old,'welcomeBack');return}
        verified();er.textContent=t('e_name');f.n.focus();return
      }
      if(am==='up'&&!p.n){er.textContent=t('e_name');f.n.focus();return}
      if(!codeStep){try{await backend.sendCode(p.cc,p.ph)}catch(x){er.textContent=t(x&&x.status===429?'e_limit':'e_sms');return}
        codeStep=true;$('#codeRow').hidden=false;btn.textContent=t('verify');f.code.focus();toast(t('codeSent'));return}
      const code=String(f.code.value).replace(/\D/g,'');
      try{me=await backend.verifyCode(p.cc,p.ph,code)}catch(x){er.textContent=t('e_code');return}
      pendOld=null;try{pendOld=await backend.getProfile()}catch(x){}
      needPw=true;prof=null;verified();f.pw.focus();return
    }else if(needPw){
      const pw=f.pw.value;if(pw.length<6){er.textContent=t('e_pw');f.pw.focus();return}
      try{await backend.setPassword(pw)}catch(x){er.textContent=t('e_pwSet');return}
      needPw=false;f.pw.value='';
      if(pendOld){const o=pendOld;pendOld=null;prof=o;langFromProf(o);applyLang();backend.reloadInbox&&backend.reloadInbox();$('#dlgAcc').close();toast(t(am==='reset'?'pwSaved':'welcomeBack'));if(pending){pending=false;openPost()}if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}afterSignIn();return}
      if(!p.n){accLabels();er.textContent=t('e_name');f.n.focus();return}
      accLabels();
    }else if(live&&f.pw.value){
      if(f.pw.value.length<6){er.textContent=t('e_pw');f.pw.focus();return}
      try{await backend.setPassword(f.pw.value)}catch(x){er.textContent=t('e_pwSet');return}
      f.pw.value='';pwChanged=true;
    }
    const isNew=!prof;
    try{await backend.saveProfile(p)}catch(x){er.textContent=errT(x,'e_save');return}
    prof=p;
    // Account type: Pro opens (or reopens) the shop, private closes it (nothing is deleted).
    if(shopsOn()){const want=f.kind.value==='pro';
      if(want&&!amPro()){if(myShop){try{await backend.setShopOpen(true);myShop.open=true;shopTo='pro';loadShops()}catch(x){}}else shopTo='new'}
      else if(!want&&amPro()){if(confirm(t('toPrivQ'))){try{await backend.setShopOpen(false);myShop.open=false;shopTo='priv';loadShops()}catch(x){}}else f.kind.value='pro'}}
    const show=!!f.showph.value;if(show!==ls.get('bwc_showph',true)){ls.set('bwc_showph',show);if(!isNew&&backend.setMyAdsPhone){try{await backend.setMyAdsPhone(show?p.cc:null,show?p.ph:'')}catch(x){}}}
    applyLang();$('#dlgAcc').close();toast(t(shopTo==='pro'?'nowPro':shopTo==='priv'?'nowPriv':isNew?'created':pwChanged?'pwSaved':'profSaved'));
    if(shopTo==='new'){shopTo='';pending=false;openShop()}
  }finally{btn.disabled=false;if(shopTo!=='new')shopTo=''}
  if(pending){pending=false;openPost()}
  if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}
  afterSignIn()});
$('#accOut').addEventListener('click',async()=>{await backend.signOut();forgetMine();me='anon';prof=null;myShop=null;inbox=[];known=null;badge();clearLikes();applyLang();$('#dlgAcc').close();toast(t('signedOut'))});
$('#accDel').addEventListener('click',async()=>{if(live&&!confirm(t('delAcc')+' ?'))return;
  try{await backend.deleteAccount()}catch(x){toast(t('e_save'));return}
  prof=null;myShop=null;taste.clear();resnap();loadShops();if(F.sort==='fy')F.sort='new';if(live){forgetMine();me='anon';inbox=[];known=null;badge();clearLikes()}
  applyLang();$('#dlgAcc').close();toast(t('accDel'))});
// ── E-mail notifications (migration 017): an optional address, proved by a code e-mailed to it, and an on/off switch.
// Signing in always stays phone number + password; the address is only used to tell the member about chats.
let em={on:false,st:null,mode:'',addr:'',busy:false};
const okMail=a=>/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/.test(a)&&!a.includes('..')&&a.length<=254;
const emKey=x=>{const c=typeof x==='string'?x:x&&(x.email||(/email_[a-z_]+/.exec(String(x.message||''))||[])[0]);return c&&T.fr[c]?c:'email_failed'};
const emErr=k=>{$('#emErr').textContent=k?t(k):''};
function renderEmail(){const b=$('#ebox'),s=em.st,show=live&&!!prof&&me!=='anon'&&em.on&&!!s&&!needPw&&!codeStep;b.hidden=!show;if(!show)return;
  const mode=em.mode||(s.pending?'code':s.email?'has':'add');
  $('#emAdd').hidden=mode!=='add';$('#emCode').hidden=mode!=='code';$('#emHas').hidden=mode!=='has';
  $('#emCancel').hidden=!(mode==='add'&&(s.email||s.pending));
  if(mode==='code')$('#emSent').textContent=t('emSent')(s.pending||em.addr);
  if(mode==='has'){$('#emShow').textContent=s.email;$('#emNotify').checked=!!s.notify}
  b.querySelectorAll('button,input').forEach(e=>e.disabled=em.busy)}
async function loadEmail(){em={on:false,st:null,mode:'',addr:'',busy:false};$('#emIn').value='';$('#emCodeIn').value='';emErr('');renderEmail();
  if(!live||me==='anon'||!prof||!backend.emailOn)return;const who=me;
  try{const on=await backend.emailOn();const st=on?await backend.emailStatus():null;if(who!==me)return;em.on=on;em.st=st}catch(x){em.on=false}
  renderEmail()}
async function emRun(fn){if(em.busy)return;em.busy=true;emErr('');renderEmail();try{await fn()}catch(x){emErr(emKey(x))}finally{em.busy=false;renderEmail()}}
async function emSendCode(addr){await backend.emailStart(addr,lang);em.addr=addr;em.st={...em.st,pending:addr};em.mode='code';$('#emCodeIn').value=''}
$('#emSend').addEventListener('click',()=>{const a=$('#emIn').value.trim().toLowerCase();if(!okMail(a)){emErr('email_bad');$('#emIn').focus();return}
  if(em.st&&em.st.email===a){emErr('email_same');return}
  emRun(async()=>{await emSendCode(a)}).then(()=>{if(em.mode==='code')$('#emCodeIn').focus()})});
$('#emResend').addEventListener('click',()=>{const a=(em.st&&em.st.pending)||em.addr;if(!a){em.mode='add';renderEmail();return}emRun(async()=>{await emSendCode(a);toast(t('emResent'))})});
$('#emOk').addEventListener('click',()=>{const c=$('#emCodeIn').value.replace(/\D/g,'');if(c.length!==6){emErr('email_bad_code');$('#emCodeIn').focus();return}
  emRun(async()=>{const r=await backend.emailConfirm(c);if(r!=='ok'){emErr(emKey(r));if(r==='email_expired'||r==='email_tries'||r==='email_nocode')$('#emCodeIn').value='';return}
    em.st=await backend.emailStatus();em.mode='';em.addr='';$('#emIn').value='';$('#emCodeIn').value='';toast(t('emDone'))})});
$('#emOther').addEventListener('click',()=>{em.mode='add';$('#emIn').value=(em.st&&em.st.pending)||em.addr||'';emErr('');renderEmail();$('#emIn').focus()});
$('#emChange').addEventListener('click',()=>{em.mode='add';$('#emIn').value='';emErr('');renderEmail();$('#emIn').focus()});
$('#emCancel').addEventListener('click',()=>{em.mode=em.st&&em.st.email?'has':'';emErr('');renderEmail()});
$('#emNotify').addEventListener('change',e=>{const on=e.target.checked;emRun(async()=>{try{await backend.emailNotify(on);em.st={...em.st,notify:on};toast(t(on?'emOnT':'emOffT'))}catch(x){em.st={...em.st,notify:!on};throw x}})});
$('#emDel').addEventListener('click',()=>{if(!confirm(t('emDelQ')))return;emRun(async()=>{await backend.emailRemove();em.st={email:null,notify:true,pending:null};em.mode='';em.addr='';toast(t('emRemoved'))})});
// Enter in these boxes must not save the whole Account form.
$('#emIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#emSend').click()}});
$('#emCodeIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#emOk').click()}});
$('#emCodeIn').addEventListener('input',e=>{const v=e.target.value.replace(/\D/g,'').slice(0,6);if(v!==e.target.value)e.target.value=v});
$('#dlgAcc').addEventListener('close',()=>{if(needPw){needPw=false;if(pendOld){prof=pendOld;pendOld=null;applyLang()}}if(!prof){pending=false;pendingChat=null;pendOfr=false;pendingLike=null;pendingAd=null;pendingPromo=null;pendingMine=false}});
// The range sheet (price, mileage, year).
document.addEventListener('click',e=>{const b=e.target.closest('.rbtn[data-rng]');if(b){e.preventDefault();openRng(b.dataset.rng)}});
$('#rngBody').addEventListener('scroll',e=>{const w=e.target;if(!w.classList||!w.classList.contains('wheel'))return;
  wheelMark(w,Math.round(w.scrollTop/RH));clearTimeout(w._t);w._t=setTimeout(()=>wheelSettle(w),110)},true);
$('#rngBody').addEventListener('click',e=>{const it=e.target.closest('.wi');if(!it)return;const w=it.parentNode;w._skip=0;w.scrollTo({top:[...w.children].indexOf(it)*RH,behavior:'smooth'})});
$('#rngBody').addEventListener('keydown',e=>{const w=e.target.closest('.wheel');if(!w||!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();w._skip=0;
  w.scrollTo({top:Math.max(0,Math.round(w.scrollTop/RH)+(e.key==='ArrowDown'?1:-1))*RH,behavior:'smooth'})});
$('#rngBody').addEventListener('input',e=>{const i=e.target.closest('[data-rend]');if(!i)return;const d=latin(i.value).replace(/\D/g,'').slice(0,12);
  const v=d===''?'':rKey==='price'&&PU==='old'?Math.round(+d/10):+d;let [lo,hi]=rGet(rKey);if(i.dataset.rend==='min')lo=v;else hi=v;rSet(rKey,lo,hi);
  wheelTo(i.closest('.rcol').querySelector('.wheel'),v,true);rCount()});
$('#rngBody').addEventListener('focusout',e=>{const i=e.target.closest('[data-rend]');if(i)i.value=rFmt(rKey,rGet(rKey)[i.dataset.rend==='min'?0:1])});
$('#rngBody').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('[data-rend]')){e.preventDefault();e.target.blur()}});
$('#rngReset').addEventListener('click',()=>{rSet(rKey,'','');rDraw()});
$('#rngShow').addEventListener('click',()=>{$('#dlgRng').close();if(!$('#xpanel').hidden){$('#xpanel').hidden=true;$('#fbtn').setAttribute('aria-expanded','false')}$('#grid').scrollIntoView({behavior:'smooth',block:'start'})});
$('#dlgRng').addEventListener('close',()=>{const b=document.querySelector('.rbtn[data-rng="'+rKey+'"]');b&&b.focus({preventScroll:true})});
$('#sort').addEventListener('change',e=>{F.sort=e.target.value;sortPicked=true;gridSnap=null;render()});
$('#cats').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;goCat(F.cat===b.dataset.c?'':b.dataset.c)});
$('#home').addEventListener('click',e=>{e.preventDefault();resnap();Object.assign(F,{q:'',cat:'',city:'',sect:'',xf:{},min:'',max:'',view:'',seller:'',sellerN:''});$('#q').value='';fillP();writeRoute(true);applyLang();window.scrollTo({top:0,behavior:'smooth'})});
const leaveSeller=()=>{if(F.view==='seller'||routeSeller()){F.seller='';F.sellerN='';F.view='';writeRoute(false)}};
$('#favBtn').addEventListener('click',()=>{const v=F.view==='fav'?'':'fav';leaveSeller();F.view=v;render()});
$('#mineBtn').addEventListener('click',()=>{const v=F.view==='mine'?'':'mine';leaveSeller();F.view=v;render();if(v)mineOpened()});
$('#stype').addEventListener('change',e=>{F.st=e.target.value;gridSnap=null;render()});
$('#langBtn').addEventListener('change',e=>{setLang(e.target.value);if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
const scrollStrip=b=>{const s=b.closest('.frow,.sim').querySelector('.strip');s.scrollBy({left:(+b.dataset.sa)*(document.documentElement.dir==='rtl'?-1:1)*s.clientWidth*.8,behavior:'smooth'})};
for(const g of [$('#grid'),$('#perso')]){
  g.addEventListener('click',e=>{const f=e.target.closest('[data-f]');if(f){e.stopPropagation();toggleLike(f.dataset.f);return}
    const rn=e.target.closest('[data-renew]');if(rn){e.stopPropagation();renewAds(rn.dataset.renew,rn);return}
    const sa=e.target.closest('[data-sa]');if(sa){scrollStrip(sa);return}
    if(e.target.closest('[data-hclr]')){clearHistory();return}
    const a=e.target.closest('[data-id]');if(a)openAd(a.dataset.id)});
  g.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.id)openAd(e.target.dataset.id)})}
$('#dlgAd').addEventListener('close',()=>{adOpen=null;rowSnap=null;if(!$('#perso').hidden||homeView())render()});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$('#adBody').addEventListener('scroll',e=>{const g=e.target;if(!g.classList||!g.classList.contains('gt'))return;const i=Math.round(Math.abs(g.scrollLeft)/g.clientWidth)+1;g.parentNode.querySelector('.gn').textContent=i+'/'+g.children.length},true);
$('#adBody').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.id){openAd(e.target.dataset.id);$('#dlgAd').scrollTop=0}});
$('#adBody').addEventListener('click',async e=>{
  const sf=e.target.closest('[data-f]');if(sf){toggleLike(sf.dataset.f);return}
  const sa=e.target.closest('[data-sa]');if(sa){scrollStrip(sa);return}
  const sl=e.target.closest('[data-sale]');if(sl){setSale(adOpen,sl.dataset.sale);return}
  const rn=e.target.closest('[data-renew]');if(rn){renewAds(rn.dataset.renew,rn);return}
  const sc=e.target.closest('.sim [data-id]');if(sc){openAd(sc.dataset.id);$('#dlgAd').scrollTop=0;return}
  const cur=ads.find(x=>x.id===adOpen);
  if(cur&&cur.by!==me&&e.target.closest('[data-chat],[data-ofad],a[href^="https://wa.me"],a[href^="tel:"],[data-num],[data-copy]'))taste.ad(cur,e.target.closest('[data-num],[data-copy]')?2:6);
  const gb=e.target.closest('[data-g]');if(gb){const g=gb.parentNode.querySelector('.gt');g.scrollBy({left:(+gb.dataset.g)*(document.documentElement.dir==='rtl'?-1:1)*g.clientWidth,behavior:'smooth'});return}
  const pm=e.target.closest('[data-promote]');if(pm){const id=pm.dataset.promote;$('#dlgAd').close();openPromo('ad',id);return}
  const pn=e.target.closest('[data-paynow]');if(pn){const r=myReqs.find(x=>x.id===+pn.dataset.paynow);$('#dlgAd').close();if(backend.payAccounts){try{PAYACC=await backend.payAccounts()}catch(x){}}openPay(r);return}
  const ed=e.target.closest('[data-edit]');if(ed){$('#dlgAd').close();openPost(ads.find(x=>x.id===ed.dataset.edit));return}
  const rp=e.target.closest('[data-rep]');if(rp){$('#dlgAd').close();openRep(rp.dataset.rep);return}
  const ch=e.target.closest('[data-chat]');if(ch){$('#dlgAd').close();startChat(ch.dataset.chat);return}
  const oa=e.target.closest('[data-ofad]');if(oa){$('#dlgAd').close();startChat(oa.dataset.ofad,true);return}
  const ff=e.target.closest('[data-ff]');if(ff){toggleLike(ff.dataset.ff);return}
  const st=e.target.closest('[data-star]');if(st){rateClick(+st.dataset.star);return}
  if(e.target.closest('[data-unrate]')){rateClick(0);return}
  if(e.target.closest('[data-numsign]')){$('#dlgAd').close();toast(t('needAcc'));openAcc();return}
  const sn=e.target.closest('[data-num]');if(sn){sn.previousElementSibling.textContent=sn.dataset.num;sn.remove();return}
  const tg=e.target.closest('[data-trtog]');if(tg){const id=tg.dataset.trtog;trOrig.has(id)?trOrig.delete(id):trOrig.add(id);const a=ads.find(x=>x.id===id);if(a)trApply(a);return}
  const cp=e.target.closest('[data-copy]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.copy);toast(t('copied'))}catch(x){toast(cp.dataset.copy)}return}
  const s=e.target.closest('[data-seller]');if(s){$('#dlgAd').close();F.sellerN='';openSeller(s.dataset.seller,s.dataset.sn);return}
  const b=e.target.closest('[data-del]');if(!b)return;const id=b.dataset.del;
  if(live&&!confirm(t('del')+' ?'))return;
  try{await backend.deleteAd(id);extraAds.delete(id);$('#dlgAd').close();toast(t('deleted'))}catch(err){toast(t('e_save'))}});
let editing=null;
const sugOpts=(c,k,v)=>(XF[k].sug?XF[k].sug(c,v||{}):[]).map(x=>'<option value="'+esc(x)+'">').join('');
const xVals=()=>{const v={};$('#xf').querySelectorAll('[name^=x_]').forEach(i=>v[i.name.slice(2)]=i.value);return v};
function renderXF(c,v){v=v||{};$('#xf').innerHTML=(CATX[c]||[]).filter(k=>shown(k,v)).map(k=>{const d=XF[k],val=v[k]??'',lab='<span>'+esc(nm(d))+'</span>';
  if(d.o)return '<label>'+lab+'<select name="x_'+k+'"><option value="">—</option>'+optsFor(k,v).map(o=>'<option value="'+o[0]+'"'+(o[0]===String(val)?' selected':'')+'>'+esc(L3(o))+'</option>').join('')+'</select></label>';
  if(d.n)return '<label>'+lab+'<input name="x_'+k+'" type="number" inputmode="numeric" min="'+(d.min??0)+'"'+(d.max?' max="'+d.max+'"':'')+' value="'+esc(val)+'"></label>';
  return '<label>'+lab+'<input name="x_'+k+'" maxlength="'+(d.max||40)+'" autocomplete="off" list="sug_'+k+'" value="'+esc(val)+'"><datalist id="sug_'+k+'">'+sugOpts(c,k,v)+'</datalist></label>'}).join('')}
$('#xf').addEventListener('change',e=>{const n=String(e.target.name||'').slice(2);if(!DEPS.has(n))return;renderXF($('#fcat').value,xVals());const el=$('#xf [name="x_'+n+'"]');el&&el.focus({preventScroll:true})});
$('#fcat').addEventListener('change',e=>renderXF(e.target.value,xVals()));
function openPost(ad,preCat){if(!prof){pending=true;toast(t('needAcc'));openAcc();return}
  const f=$('#pform');$('#perr').textContent='';f.reset();editing=ad&&ad.by===me?ad:null;
  $('#postH').textContent=t(editing?'editT':'newad');$('#postSave').textContent=t(editing?'saveEd':'publish');
  const src=editing||prof;
  f.n.value=src.n||prof.n;f.cc.value=ccOf(src);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=src.ph||(editing&&editing.hp?prof.ph:'')||'';f.city.value=src.city||prof.city||'nkc';
  $('#fsect').innerHTML=optS(f.city.value);if(src.sec)$('#fsect').value=src.sec;$('#ftown').value=f.city.value==='other'?cleanTown(src.sec):'';syncTown('#fcity','#fsect','#ftown');
  const show=editing?!!(editing.ph||editing.hp):ls.get('bwc_showph',true);$('#fsp').checked=show;$('#fsh').checked=!show;syncPh();
  if(!editing&&preCat)f.c.value=preCat;
  f.pu.value=editing?'new':ls.get('bwc_pin','new')==='old'?'old':'new';
  if(editing){f.t.value=editing.t;f.c.value=editing.c;f.p.value=editing.p??'';f.neg.checked=!!editing.neg;f.d.value=editing.d||''}
  syncPU();renderXF(f.c.value,editing&&editing.x);
  photos=editing?imgsOf(editing):[];drawThumbs();
  const pl=$('#fphL');pl.dataset.t=maxPhotos()>5?'f_photos10':'f_photos';pl.textContent=t(pl.dataset.t);
  $('#dlgPost').showModal()}
function syncPh(){const on=$('#fsp').checked,tel=$('#pform').ph.closest('label');tel.hidden=!on}
$('#fprice').addEventListener('input',syncPU);$('#pform').addEventListener('change',e=>{if(e.target.name==='pu')syncPU()});
$('#fsp').addEventListener('change',syncPh);$('#fsh').addEventListener('change',syncPh);
$('#postBtn').addEventListener('click',()=>openPost(null,F.cat));$('#tabPost').addEventListener('click',()=>openPost(null,F.cat));

let photos=[];
const shrink=f=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,640/Math.max(im.width,im.height));const cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(im.src);res(cv.toDataURL('image/jpeg',.62))};im.onerror=()=>{URL.revokeObjectURL(im.src);res(null)};im.src=URL.createObjectURL(f)});
function drawThumbs(){$('#thumbs').innerHTML=photos.map((s,i)=>'<div class="th"><img src="'+esc(s)+'" alt=""><button type="button" data-rm="'+i+'" aria-label="remove">×</button>'+(i===0?'<span>'+t('cover')+'</span>':'')+'</div>').join('')}
$('#thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;photos.splice(+b.dataset.rm,1);drawThumbs()});
$('#fphoto').addEventListener('change',async e=>{const fs=[...e.target.files];e.target.value='';const mx=maxPhotos();if(photos.length+fs.length>mx)toast(t(mx>5?'maxPh10':'maxPh'));for(const f of fs.slice(0,Math.max(0,mx-photos.length))){const d=await shrink(f);if(d)photos.push(d)}drawThumbs()});
$('#pform').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.target);const er=$('#perr');
  const a={t:String(fd.get('t')).trim(),c:fd.get('c'),city:fd.get('city'),sec:fd.get('sec'),p:fd.get('p')===''||!isFinite(+fd.get('p'))?null:Math.max(0,Math.round(fd.get('pu')==='old'?+fd.get('p')/10:+fd.get('p'))),neg:fd.get('neg')?1:0,d:String(fd.get('d')).trim(),n:String(fd.get('n')).trim(),cc:String(fd.get('cc')||'222'),ph:normPh(String(fd.get('cc')||'222'),fd.get('ph')),by:me,ts:Date.now()};
  const cx=cleanX(a.c,k=>fd.get('x_'+k));if(cx.err){er.textContent=cx.err==='year'?t('e_year'):t('e_num')(nm(XF[cx.err]));return}
  if(Object.keys(cx.x).length)a.x=cx.x;
  if(a.t.length<4){er.textContent=t('e_title');return}
  if(a.city==='other'){a.sec=cleanTown(fd.get('town'));if(a.sec.length<2){er.textContent=t('e_town');$('#ftown').focus();return}}if(!a.n){er.textContent=t('e_name');return}if(!fd.get('sp'))a.ph='';else if(!okPh(a.cc,a.ph)){er.textContent=t('e_phone');return}
  const wasEd=editing;if(wasEd){a.ts=wasEd.ts;a.ed=Date.now()}
  if(!wasEd&&a.p!=null)ls.set('bwc_pin',fd.get('pu')==='old'?'old':'new');
  const btn=e.target.querySelector('.pri');btn.disabled=true;
  try{await backend.saveAd(a,[...photos],wasEd?wasEd.id:null);
    e.target.reset();photos=[];drawThumbs();editing=null;$('#dlgPost').close();applyLang();if(wasEd)extraAds.delete(wasEd.id);else setCat(a.c);toast(t(wasEd?'updated':'ok'))}
  catch(x){er.textContent=errT(x,'e_save')}finally{btn.disabled=false}});

let inbox=[],chatView=null,pendingChat=null,seen=ls.get('bwc_seen',{}),known=null;
// A message for me arrived while I'm not looking at that conversation: show who wrote, tap to open it.
function newMsgAlert(x){const v=chatView;if($('#dlgChat').open&&v&&v!=='list'&&v.key===x.chat&&document.visibilityState==='visible')return;
  const e=$('#toast');toast(t('newMsg')(String(x.fn||x.wn||'').trim()||'…',String(msgText(x)).slice(0,60)));clearTimeout(toastT);toastT=setTimeout(()=>{e.classList.remove('on','tap');e.onclick=null},6000);
  e.classList.add('tap');e.onclick=()=>{e.classList.remove('on','tap');e.onclick=null;chatView={key:x.chat,w:x.w,wn:x.wn,ad:x.ad,adT:x.adT};renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal()};
  try{if(navigator.vibrate&&navigator.userActivation?.hasBeenActive)navigator.vibrate(60)}catch(_){}}
function chatList(){const m=new Map();
  for(const x of inbox){const c=m.get(x.chat)||{key:x.chat,ad:x.ad,adT:x.adT,w:x.w,wn:x.wn,msgs:[]};c.msgs.push(x);if(x.f!==me&&x.fn)c.wn=x.fn;m.set(x.chat,c)}
  return [...m.values()].map(c=>{c.msgs.sort((a,b)=>a.ts-b.ts);c.last=c.msgs[c.msgs.length-1];c.un=c.msgs.some(x=>x.f!==me&&(x.rc?!x.rd:x.ts>(seen[c.key]||0)));return c}).sort((a,b)=>b.last.ts-a.last.ts)}
function badge(){const n=chatList().filter(c=>c.un).length;document.querySelectorAll('.badge').forEach(b=>{b.hidden=!n;b.textContent=n>9?'9+':n})}
// Read receipts on my messages: 1 tick sent, 2 ticks delivered, 2 coloured ticks seen.
const TK1='<path d="M1.5 6.5l3.5 3.5 7-7.5"/>',TK2=TK1+'<path d="M8.5 9.5l.5.5 7-7.5"/>';
const tick=x=>x.rc?'<span class="tk'+(x.rd?' rd':x.dl?' dl':'')+'" role="img" aria-label="'+esc(t(x.rd?'tkRd':x.dl?'tkDl':'tkSent'))+'" title="'+esc(t(x.rd?'tkRd':x.dl?'tkDl':'tkSent'))+'"><svg viewBox="0 0 17 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(x.rd||x.dl?TK2:TK1)+'</svg></span>':'';
const tm=ts=>{const d=new Date(ts),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString(LOCALE[lang]||'fr-FR',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString(LOCALE[lang]||'fr-FR',{day:'numeric',month:'short'})};
let chatShown='';
function renderChat(){const b=$('#chatBody');const keep=b.scrollTop,atEnd=b.scrollHeight-b.scrollTop-b.clientHeight<40;
  if(chatView==='list'){chatShown='';closeOf();$('#ofOpen').hidden=true;$('#chatBack').hidden=true;$('#chatForm').hidden=true;$('#chatH').textContent=t('msgs');
    if(!backend.hasChat){b.innerHTML='<p class="cnote">'+t('chatOff')+'</p>';return}
    const L=chatList();b.innerHTML=L.length?L.map(c=>'<button class="cl'+(c.un?' un':'')+'" data-k="'+esc(c.key)+'"><span class="ring"><span class="av">'+esc(String(c.wn||'?').trim().charAt(0))+'</span></span><span class="tx"><b>'+esc(c.wn)+'</b><small>'+esc(c.adT)+'</small><small dir="auto">'+(c.last.f===me?tick(c.last)+t('you')+': ':'')+esc(msgText(c.last))+'</small></span><span class="tm">'+esc(tm(c.last.ts))+'</span>'+(c.un?'<span class="dot"></span>':'')+'</button>').join(''):'<p class="cnote">'+t('noChats')+'</p>';return}
  const v=chatView;$('#chatBack').hidden=false;$('#chatForm').hidden=false;$('#chatH').textContent=v.wn||'';
  const a=ads.find(x=>x.id===v.ad);const M=inbox.filter(x=>x.chat===v.key).sort((x,y)=>x.ts-y.ts);
  if(ofMode&&ofMode.v!==v)closeOf();const ofs=ofState(M),oo=$('#ofOpen');oo.hidden=!(ofOn()&&v.ad&&!isSold(a)&&!String(v.w).startsWith('demo-'));oo.setAttribute('aria-label',t('ofBtn'));oo.title=t('ofBtn');
  b.innerHTML='<button class="adref" data-ad="'+esc(v.ad)+'">'+(a?pic(a):'')+'<span><small style="color:var(--mut)">'+t('about')+'</small><br><b>'+esc(v.adT)+'</b>'+(a?' · '+esc(price(a)):'')+(isSold(a)?' · <span class="cst2">'+esc(t('adSold'))+'</span>':isRes(a)?' · <span class="cst2">'+esc(t('adRes'))+'</span>':'')+'</span></button>'
    +(ofs.deal?'<div class="ofag"><span>🤝 '+esc(t('ofAgreed'))+'</span><span class="ofp">'+priceHTML({p:ofs.deal.p})+'</span></div>':'')
    +'<p class="cnote" style="padding:4px 10px 10px">'+t('privNote')+'</p>'+(String(v.w).startsWith('demo-')?'<p class="cnote">'+t('demoChat')+'</p>':'')
    +M.map(x=>x.oa&&x.of?ofMsg(x,a):'<div dir="auto" class="bub '+(x.f===me?'me':'them')+'">'+esc(x.x)+(x.f===me&&x.rc?'<small class="st" dir="'+document.documentElement.dir+'"><span class="t">'+esc(tm(x.ts))+'</span>'+tick(x)+'</small>':'<small>'+esc(tm(x.ts))+'</small>')+'</div>').join('');
  if(M.length){seen[v.key]=M[M.length-1].ts;ls.set('bwc_seen',seen);badge()}
  if(v.key&&backend.markRead&&document.visibilityState==='visible'){const U=M.filter(x=>x.f!==me&&x.rc&&!x.rd);if(U.length){U.forEach(x=>{x.rd=x.dl=true});badge();backend.markRead(v.key)}}
  // Stay where the person is reading when only the ticks changed; jump to the end for new messages.
  const shown=v.key+':'+M.length;b.scrollTop=shown===chatShown&&!atEnd?keep:b.scrollHeight;chatShown=shown}
function openInbox(){chatView='list';renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal()}
function startChat(id,of){const a=ads.find(x=>x.id===id);if(!a)return;
  if(!prof){pendingChat=id;pendOfr=!!of;toast(t('needAcc'));openAcc();return}
  if(pendOfr){of=true;pendOfr=false}
  if(!backend.hasChat){toast(t('chatOff'));return}
  const ex=inbox.find(m=>m.ad===a.id&&m.w===a.by);
  chatView={key:ex?ex.chat:null,w:a.by,wn:a.n,ad:a.id,adT:a.t};renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal();
  if(of&&a.by!==me)openOf({});else setTimeout(()=>$('#chatIn').focus(),50)}
$('#msgBtn').addEventListener('click',openInbox);$('#tabMsg').addEventListener('click',openInbox);
$('#chatBack').addEventListener('click',()=>{chatView='list';renderChat()});
// Coming back to the app with a conversation open counts as seeing its new messages.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&$('#dlgChat').open&&chatView&&chatView!=='list')renderChat()});
$('#chatBody').addEventListener('click',e=>{const ob=e.target.closest('[data-of]');if(ob){ofAct(ob);return}
  const c=e.target.closest('[data-k]');if(c){const x=chatList().find(y=>y.key===c.dataset.k);if(x){chatView={key:x.key,w:x.w,wn:x.wn,ad:x.ad,adT:x.adT};renderChat()}return}
  const r=e.target.closest('[data-ad]');if(r&&ads.some(a=>a.id===r.dataset.ad)){$('#dlgChat').close();openAd(r.dataset.ad)}});
$('#chatForm').addEventListener('submit',async e=>{e.preventDefault();const inp=$('#chatIn');const x=inp.value.trim();const v=chatView;if(!x||!v||v==='list'||!backend.hasChat||!prof)return;
  inp.value='';
  // Show the message straight away (faded) until the server has it; the next refresh replaces it.
  const b=$('#chatBody'),tmp=document.createElement('div');tmp.className='bub me sending';tmp.dir='auto';tmp.textContent=x;
  const sm=document.createElement('small');sm.className='st';sm.textContent=tm(Date.now());tmp.append(sm);b.append(tmp);b.scrollTop=b.scrollHeight;
  try{v.key=await backend.sendMessage(v,x,prof.n);if(chatView===v)renderChat()}
  catch(err){tmp.remove();inp.value=x;toast(errT(err,'e_send'))}});
$('#aperso').addEventListener('change',e=>{taste.setOn(!!e.target.value);resnap();if(!taste.on()&&F.sort==='fy')F.sort='new';applyLang()});
$('#histClr').addEventListener('click',clearHistory);
// ── Price offers in chat (migration 013): propose a price, accept, refuse, other price, refuse for good ──
// The database decides who may do what; this only draws the cards and buttons.
let ofAsk=null,ofBusy=0,ofMode=null,pendOfr=false;
const TAGI='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12.5V4a1 1 0 0 1 1-1h8.5L21 11.5 12.5 20z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/></svg>';
function ofOn(){return live&&!!backend.hasOffers}
// The newest offer of a chat, the one waiting (if any), the agreed price, and whether my offers were refused for good.
function ofState(M){let last=null,deal=null;for(const x of M){const o=x.of;if(!o)continue;if(!last||o.id>last.id)last=o;if(o.st==='accepted'&&(!deal||o.id>deal.id))deal=o}
  return {last,pend:last&&last.st==='pending'?last:null,deal,shut:!!(last&&last.st==='closed'&&last.f===me)}}
// One line for the chat list and the new-message alert.
function msgText(x){if(!x.oa||!x.of)return x.x;const p=priceShort({p:x.of.p});
  return x.oa==='offer'?t('ofPv')(p):x.oa==='counter'?t('ofPvC')(p):x.oa==='accept'?'🤝 '+t('ofDeal')+' · '+p:x.oa==='refuse'?'❌ '+t('ofEvRef')+' · '+p:x.oa==='close'?'⛔ '+t('ofEvFin')+' · '+p:'↩ '+t('ofEvWd')+' · '+p}
function ofMsg(x,a){const o=x.of,mine=x.f===me,who=esc(mine?t('you'):(x.fn||'')),when=esc(tm(x.ts)),dis=ofBusy?' disabled':'',oid=' data-oid="'+o.id+'"';
  if(x.oa==='accept')return '<div class="ofd" role="group"><span class="ofdl">🤝 '+esc(t('ofDeal'))+'</span><span class="ofp">'+priceHTML({p:o.p})+'</span><small>'+who+' · '+when+'</small></div>';
  if(x.oa!=='offer'&&x.oa!=='counter'){const k=x.oa==='refuse'?['❌','ofEvRef']:x.oa==='close'?['⛔','ofEvFin']:['↩','ofEvWd'];
    return '<p class="ofs">'+k[0]+' '+esc(t(k[1]))+' · <bdi>'+esc(priceShort({p:o.p}))+'</bdi><small>'+who+' · '+when+'</small>'+(x.oa==='close'&&o.f===me?'<b>'+esc(t('ofFinYou'))+'</b>':'')+'</p>'}
  const st=o.st;let h='<div class="ofc '+(mine?'me':'them')+' st-'+st+'"><div class="ofh"><span class="ofl">'+TAGI+esc(t(x.oa==='counter'?'ofCT':'ofT'))+'</span><span class="ofst">'+esc(t('ofSt_'+st))+'</span></div>'
    +'<div class="ofp">'+priceHTML({p:o.p})+'</div>'+(st==='pending'&&a&&hasP(a)?'<small class="ofa">'+esc(t('ofAdP')(priceShort(a)))+'</small>':'');
  if(st==='pending'){
    if(ofAsk&&ofAsk.id===o.id)h+='<div class="ofq"><p>'+esc(ofAsk.act==='accept'?t('ofAccQ')(priceShort({p:o.p})):t('ofFinQ'))+'</p><div class="ofbt"><button type="button" class="btn '+(ofAsk.act==='accept'?'ok':'del')+'" data-of="yes"'+oid+dis+'>'+esc(t('ofYes'))+'</button><button type="button" class="btn sec" data-of="no"'+oid+dis+'>'+esc(t('ofNo'))+'</button></div></div>';
    else if(o.to===me)h+='<div class="ofbt"><button type="button" class="btn ok" data-of="accept"'+oid+dis+'>'+esc(t('ofAcc'))+'</button><button type="button" class="btn sec" data-of="counter"'+oid+dis+'>'+esc(t('ofOther'))+'</button><button type="button" class="btn sec" data-of="refuse"'+oid+dis+'>'+esc(t('ofRef'))+'</button></div><button type="button" class="offin" data-of="close"'+oid+dis+'>'+esc(t('ofFin'))+'</button>';
    else h+='<div class="ofw"><span>'+esc(t('ofWait'))+'</span><button type="button" class="ofwd" data-of="withdraw"'+oid+dis+'>'+esc(t('ofWd'))+'</button></div>'}
  return h+(mine&&x.rc?'<small class="st" dir="'+document.documentElement.dir+'"><span class="t">'+when+'</span>'+tick(x)+'</small>':'<small class="st">'+when+'</small>')+'</div>'}
function ofErr(x){const k={offer_price:'e_ofPrice',offer_closed:'e_ofClosed',offer_limit_chat:'e_ofLimC',offer_limit_day:'e_ofLimD',offer_ad_gone:'e_ofGone',offer_done:'e_ofDone',offer_own_ad:'e_ofOwn'}[x&&x.offer];
  if(k)return t(k);if(x&&x.offer==='offer_pending'){const v=chatView,s=v&&v!=='list'?ofState(inbox.filter(y=>y.chat===v.key)):{};return t(s.pend&&s.pend.f===me?'e_ofMine':'e_ofTheirs')}
  return errT(x,'e_send')}
async function ofAct(b){if(ofBusy||!prof)return;const id=+b.dataset.oid,act=b.dataset.of;
  if(act==='no'){ofAsk=null;renderChat();return}
  if(act==='accept'||act==='close'){ofAsk={id,act};renderChat();return}
  if(act==='counter'){const x=inbox.find(y=>y.of&&y.of.id===id);openOf({counter:id,their:x?x.of.p:0});return}
  const real=act==='yes'?(ofAsk&&ofAsk.id===id?ofAsk.act:null):act;ofAsk=null;if(!real)return;
  ofBusy=id;renderChat();
  try{await backend.answerOffer(id,real,null,prof.n)}catch(x){toast(ofErr(x));backend.reloadInbox&&backend.reloadInbox()}finally{ofBusy=0;if($('#dlgChat').open)renderChat()}}
// The small form above the message box: type a price in new or old ouguiya, see the other unit, send.
function openOf(m){const v=chatView;if(!v||v==='list'||!ofOn())return;if(!prof){toast(t('needAcc'));openAcc();return}
  if(!m.counter){const s=ofState(inbox.filter(y=>y.chat===v.key));
    if(s.pend){toast(t(s.pend.f===me?'e_ofMine':'e_ofTheirs'));const c=$('#chatBody .ofc.st-pending');if(c)c.scrollIntoView({block:'center',behavior:'smooth'});return}
    if(s.shut){toast(t('e_ofClosed'));return}}
  ofAsk=null;ofMode={v,...m};drawOf();$('#ofBox').hidden=false;setTimeout(()=>{const i=$('#ofIn');if(i)i.focus()},50)}
function closeOf(){ofMode=null;const f=$('#ofBox');if(!f.hidden||f.innerHTML){f.hidden=true;f.innerHTML=''}}
function drawOf(){const m=ofMode,a=ads.find(x=>x.id===m.v.ad),f=$('#ofBox'),old=$('#ofIn')?$('#ofIn').value:'';
  f.innerHTML='<div class="ofh2"><b>'+TAGI+esc(t(m.counter?'ofNewT':'ofBtn'))+'</b><button type="button" class="x" data-ofc aria-label="'+esc(t('ofX'))+'">×</button></div>'
    +(m.counter?'<small class="ofa">'+esc(t('ofTheir')(priceShort({p:m.their})))+'</small>':a&&hasP(a)?'<small class="ofa">'+esc(t('ofAdP')(priceShort(a)))+'</small>':'')
    +'<div class="ofr"><input id="ofIn" type="number" inputmode="numeric" min="1" step="1" max="999999999999" dir="ltr" aria-label="'+esc(t('ofYour'))+'" placeholder="'+esc(t('ofYour'))+'" value="'+esc(old)+'">'+puSwitch()+'</div>'
    +'<p class="pprev" id="ofV" aria-live="polite"></p><p class="ofe" id="ofE" role="alert"></p>'
    +'<button class="btn ofgo">'+esc(t('ofSend'))+'</button><small class="ofn">'+esc(t('ofNote'))+'</small>';
  ofPrev()}
// The typed price in new ouguiya (what we store): null = empty, 0 = not valid.
function ofVal(){const i=$('#ofIn');if(!i)return null;const raw=i.value.trim(),v=+raw;if(raw==='')return null;if(!isFinite(v))return 0;const m=Math.round(PU==='old'?v/10:v);return m>=1&&m<=1e11?m:0}
function ofPrev(){const pv=$('#ofV');if(!pv)return;const m=ofVal(),old=PU==='old';
  if(!m){pv.classList.remove('on');pv.textContent=puHint();return}
  const N='<span'+(old?'':' class="me"')+'><bdi>'+fmtN(m)+'</bdi> '+esc(t('newU'))+'</span>',O='<span'+(old?' class="me"':'')+'><bdi>'+fmtN(m*10)+'</bdi> '+esc(t('oldU'))+'</span>';
  pv.classList.add('on');pv.innerHTML=old?O+'<i>=</i>'+N:N+'<i>=</i>'+O}
function ofPU(){if(ofMode&&!$('#ofBox').hidden)ofPrev();if($('#dlgChat').open&&chatView&&chatView!=='list')renderChat()}
$('#ofOpen').addEventListener('click',()=>{if(ofMode&&!ofMode.counter){closeOf();return}openOf({})});
$('#ofBox').addEventListener('click',e=>{if(e.target.closest('[data-ofc]'))closeOf()});
$('#ofBox').addEventListener('input',()=>{ofPrev();$('#ofE').textContent=''});
$('#ofBox').addEventListener('submit',async e=>{e.preventDefault();const m=ofMode,btn=e.target.querySelector('.ofgo');if(!m||!prof||btn.disabled)return;const p=ofVal();
  if(!p){$('#ofE').textContent=t('e_ofPrice');$('#ofIn').focus();return}
  // A card button may still be finishing (its answer is in, the refresh not yet): the database keeps the order right.
  btn.disabled=true;ofBusy=-1;
  try{if(m.counter)await backend.answerOffer(m.counter,'counter',p,prof.n);else m.v.key=await backend.makeOffer(m.v,p,prof.n);
    if(ofMode===m)closeOf()}
  catch(x){if(ofMode===m)$('#ofE').textContent=ofErr(x);backend.reloadInbox&&backend.reloadInbox()}
  finally{ofBusy=0;btn.disabled=false;if($('#dlgChat').open&&chatView===m.v)renderChat()}});
$('#dlgChat').addEventListener('close',()=>{closeOf();ofAsk=null});
$('#accMine').addEventListener('click',()=>{$('#dlgAcc').close();setView('mine')});
let repId=null;
function openRep(id){const a=ads.find(x=>x.id===id);if(!a)return;if(live&&!prof){toast(t('needAcc'));openAcc();return}repId=id;const f=$('#rform');f.reset();$('#rerr').textContent='';$('#repAd').textContent=a.t;
  $('#repR').innerHTML=['scam','sold','cat','bad','other'].map(r=>'<label class="rr"><input type="radio" name="r" value="'+r+'">'+esc(t('r_'+r))+'</label>').join('');$('#dlgRep').showModal()}
$('#rform').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;const r=f.r&&[...f.querySelectorAll('[name=r]')].find(i=>i.checked);if(!r){$('#rerr').textContent=t('r_pick');return}
  const a=ads.find(x=>x.id===repId)||{};const rep={ad:repId,adT:String(a.t||'').slice(0,80),seller:a.by||'',r:r.value,note:String(f.note.value).trim().slice(0,500),from:me,ts:Date.now()};
  const btn=f.querySelector('.pri');btn.disabled=true;
  let msg='reported';
  try{try{await backend.report(rep)}catch(x){if(!x.dup)throw x;msg='reportDup'}
    hid.add(repId);ls.set('bwc_hid',[...hid]);$('#dlgRep').close();render();toast(t(msg))}catch(x){$('#rerr').textContent=errT(x,'e_send')}finally{btn.disabled=false}});

boot();
