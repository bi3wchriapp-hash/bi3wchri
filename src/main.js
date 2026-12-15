// SoukMR (Bi3 w Chri) · app logic. Data comes from Supabase when VITE_SUPABASE_URL/ANON_KEY are set,
// otherwise from this browser only (preview mode with demo ads).
import './style.css';
import { ic, CATS, CITIES, sects, T, SAMPLES } from './data.js';
import { art, stage } from './art.js';
let inVT=false; // true while a category switch animation runs
let popFav=''; // the heart that was just tapped (plays a small pop)
import { XF, CATX, TILE, MAIN, SECOND, cleanX, optsFor, shown, DEPS } from './fields.js';
import { LOCALE, FALLBACK, NAMES } from './i18n-extra.js';
import { createLocalBackend } from './backend/local.js';
import { createSupabaseBackend } from './backend/supabase.js';
import { registerSW } from 'virtual:pwa-register';
import * as taste from './taste.js';

const SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const backend = SB_URL && SB_KEY ? createSupabaseBackend(SB_URL, SB_KEY) : createLocalBackend();
const live = backend.mode === 'supabase';
if (import.meta.env.PROD) registerSW({ immediate: true });

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let lang=ls.get('bwc_lang','ar');if(!T[lang])lang='ar';let ads=[],me='anon',loaded=false;
let favs=new Set(ls.get('bwc_favs',[])),hid=new Set(ls.get('bwc_hid',[]));
const F={q:'',cat:'',city:'',sect:'',xf:{},min:'',max:'',sort:'new',view:'',seller:'',sellerN:''};
let prof=live?null:ls.get('bwc_prof',null);
if(taste.known())F.sort='fy'; // someone we know: open on "For you"
const t=k=>T[lang]?.[k]??T[FALLBACK[lang]]?.[k]??T.fr[k];
const nm=o=>o[lang]??NAMES[o.fr]?.[lang]??(FALLBACK[lang]==='en'?o.en:null)??o.fr;
const errT=(x,k)=>t(x&&x.code==='P0001'?'e_limit':k);
const L3=x=>(lang==='ar'?x[1]:lang==='fr'?x[2]:lang==='en'?(x[3]||x[2]):(NAMES[x[2]]?.[lang]||(FALLBACK[lang]==='en'&&x[3])||x[2]));
const cat=k=>CATS.find(c=>c.k===k)||CATS[CATS.length-1];
const cityN=k=>{const c=CITIES.find(x=>x[0]===k);return c?(L3(c)):''};
const sectN=(c,s)=>{const x=sects(c).find(y=>y[0]===s);return x?(L3(x)):''};
const place=a=>[sectN(a.city,a.sec),cityN(a.city)].filter(Boolean).join(lang==='ar'?'، ':', ');
const optS=(c,all)=>(all?'<option value="">'+t('alls')+'</option>':'')+sects(c).map(s=>'<option value="'+s[0]+'">'+esc(L3(s))+'</option>').join('');
const price=a=>a.p==null||a.p===''?t('talk'):Number(a.p).toLocaleString('fr-FR')+' '+t('cur');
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
const imgsOf=a=>[a.img,...(Array.isArray(a.more)?a.more:[])].filter(okImg).slice(0,5);
const pic=(a,pp)=>{const c=cat(a.c),I=imgsOf(a);const img=I.length?'<img src="'+esc(I[0])+'" alt="" loading="lazy">':art(c.k);return '<div class="ph'+(I.length?'':' noimg')+'" style="--cc:'+c.c+';'+stage(c.k)+'">'+img+(pp?'<span class="pp">'+esc(price(a))+'</span>'+(I.length>1?'<span class="pc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v13H4z" fill="currentColor"/></svg>'+I.length+'</span>':''):'')+'</div>'};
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
let toastT;const toast=m=>{const e=$('#toast');e.classList.remove('tap');e.onclick=null;e.textContent=m;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2600)};

const SUN='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const MOON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor"/></svg>';
let mode=ls.get('bwc_mode',null)||(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
function applyMode(){document.documentElement.dataset.mode=mode;const b=$('#modeBtn');b.innerHTML=mode==='light'?MOON:SUN;b.setAttribute('aria-label',t(mode==='light'?'toDark':'toLight'));b.title=b.getAttribute('aria-label');$('#amode').value=mode;
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=mode==='light'?'#f5f7f6':'#0b0d0c'}
const setMode=m=>{mode=m;ls.set('bwc_mode',m);applyMode()};
$('#modeBtn').addEventListener('click',()=>setMode(mode==='light'?'dark':'light'));
$('#amode').addEventListener('change',e=>setMode(e.target.value));
function applyLang(){
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  if($('#dlgAcc').open)accLabels();
  $('#langBtn').value=$('#welLang').value=lang;
  $('#q').placeholder=matchMedia('(max-width:600px)').matches?t('find')+'…':t('q');$('#pmin').placeholder=t('min');$('#pmax').placeholder=t('max');
  const co=CITIES.map(c=>'<option value="'+c[0]+'">'+esc(L3(c))+'</option>').join('');
  $('#city').innerHTML='<option value="">'+t('allc')+'</option>'+co;$('#city').value=F.city;
  $('#fcity').innerHTML=co;$('#acity').innerHTML=co;
  fillSect();renderPanel();
  const accL=t(!prof&&live&&me==='anon'?'login':'acc');$('#tabAccT').textContent=accL;$('#accBtnT').textContent=prof?.n||accL;
  $('#fcat').innerHTML=CATS.map(c=>'<option value="'+c.k+'">'+esc(nm(c))+'</option>').join('');
  if(F.sort==='fy'&&!taste.on())F.sort='new';
  $('#sort').innerHTML=(taste.on()?['fy','new','low','high']:['new','low','high']).map(s=>'<option value="'+s+'">'+t('s_'+s)+'</option>').join('');$('#sort').value=F.sort;
  $('#cats').innerHTML=CATS.map(c=>'<button class="cat'+(F.cat===c.k?' on':'')+'" data-c="'+c.k+'" aria-pressed="'+(F.cat===c.k?'true':'false')+'"><span class="cst" style="'+stage(c.k)+'">'+art(c.k)+'</span><span class="cn">'+esc(nm(c))+'</span></button>').join('');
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
  const pr='<label><span>'+esc(t('f_price'))+'</span><span class="rng"><input type="number" inputmode="numeric" min="0" data-price="min" placeholder="'+esc(t('from'))+'" aria-label="'+esc(t('min'))+'" value="'+esc(F.min)+'"><input type="number" inputmode="numeric" min="0" data-price="max" placeholder="'+esc(t('to'))+'" aria-label="'+esc(t('max'))+'" value="'+esc(F.max)+'"></span></label>';
  p.innerHTML='<div class="xgrid">'+(CATX[F.cat]||[]).filter(k=>shown(k,F.xf)).map(k=>{const d=XF[k],lab='<span>'+esc(nm(d))+'</span>';
    if(d.o)return '<label>'+lab+'<select data-xf="'+k+'"><option value="">'+esc(t('anyx'))+'</option>'+optsFor(k,F.xf).map(o=>'<option value="'+o[0]+'"'+(F.xf[k]===o[0]?' selected':'')+'>'+esc(L3(o))+'</option>').join('')+'</select></label>';
    if(d.n)return '<label>'+lab+'<span class="rng"><input type="number" inputmode="numeric" min="0" data-xf="'+k+'|min" placeholder="'+esc(t('from'))+'" aria-label="'+esc(nm(d)+' '+t('from'))+'" value="'+v(k+'|min')+'"><input type="number" inputmode="numeric" min="0" data-xf="'+k+'|max" placeholder="'+esc(t('to'))+'" aria-label="'+esc(nm(d)+' '+t('to'))+'" value="'+v(k+'|max')+'"></span></label>';
    return '<label>'+lab+'<input type="search" autocomplete="off" data-xf="'+k+'" value="'+v(k)+'"></label>'}).join('')+pr
    +'</div><div class="xact"><button type="button" class="xreset" data-xreset>'+esc(t('reset'))+'</button><button type="button" class="xshow" data-xshow></button></div>'}
function fillSect(){
  const s=$('#sect');s.hidden=!F.city;if(F.city){s.innerHTML=optS(F.city,1);s.value=F.sect}
}
const PLUS='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
function emptyHtml(){
  if(!onCatPage())return '<div class="empty"><b>'+t('none')+'</b>'+t('none2')+'</div>';
  const c=cat(F.cat),filtered=xCount()||F.q.trim()||F.city||F.min!==''||F.max!=='';
  return '<div class="empty ecat" style="--cc:'+c.c+';'+stage(c.k)+'"><i>'+art(c.k)+'</i><b>'+esc(filtered?t('noMatch'):t('emptyCat')(nm(c)))+'</b><span>'+esc(filtered?t('noMatch2'):t('emptyCat2'))+'</span>'
    +(filtered?'<button type="button" class="ebtn ghost" data-xreset>'+esc(t('reset'))+'</button>':'<button type="button" class="ebtn" data-postcat="'+c.k+'">'+PLUS+esc(t('postHere'))+'</button>')+'</div>'}
// One ad tile (home grid, category pages and the "For you" rows).
const card=a=>'<article class="ad" tabindex="0" data-id="'+esc(a.id)+'">'+(a.sample?'<span class="tag">'+t('sample')+'</span>':'')+'<button class="fav'+(favs.has(a.id)?' on':'')+(popFav===a.id?' pop':'')+(a.lk?' n':'')+'" data-f="'+esc(a.id)+'" aria-pressed="'+(favs.has(a.id)?'true':'false')+'" aria-label="'+esc(t(likesOn()?'like':'favs')+(a.lk?' · '+t('likesLine')(a.lk):''))+'">'+HEART+(a.lk?'<small>'+a.lk+'</small>':'')+'</button>'+pic(a,1)+'<div class="b"><span class="pr">'+esc(price(a))+'</span><span class="tt">'+esc(a.t)+'</span>'+(xFacts(a).length?'<span class="xs">'+esc(xFacts(a).slice(0,3).join(' · '))+'</span>':'')+'<span class="mt"><span class="loc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="currentColor"/></svg> '+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span></span></div></article>';
// Home only: "For you" (ads not opened yet that fit what this visitor looks at) and "Recently viewed".
// The order is worked out once per visit of a page, so liking or opening an ad never makes the list jump.
let gridSnap=null,rowSnap=null;const snapNow=()=>({sc:taste.scorer(),seen:new Set(taste.seen()),known:taste.known()});
let sortPicked=false; // the visitor chose an order themselves: keep it
const resnap=()=>{gridSnap=rowSnap=null;if(!sortPicked&&F.sort==='new'&&taste.known()){F.sort='fy';const s=$('#sort');if(s&&[...s.options].some(o=>o.value==='fy'))s.value='fy'}};
const homeView=()=>!F.cat&&!F.view&&!F.q.trim()&&F.min===''&&F.max==='';
const ARR=d=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7')+'" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const strip=(id,h,sub,L,extra)=>'<section class="prow" aria-labelledby="'+id+'"><div class="phd2"><div><h2 id="'+id+'">'+esc(h)+'</h2>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+(extra||'')
  +'<span class="sarr"><button type="button" class="sa" data-sa="-1" aria-label="'+esc(t('prevA'))+'">'+ARR(-1)+'</button><button type="button" class="sa" data-sa="1" aria-label="'+esc(t('nextA'))+'">'+ARR(1)+'</button></span></div>'
  +'<div class="strip">'+L.map(card).join('')+'</div></section>';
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
  const base=ads.filter(a=>!hid.has(a.id)&&(!F.city||a.city===F.city)&&(!F.sect||a.sec===F.sect)&&(F.view!=='seller'||a.by===F.seller)&&(!q||(String(a.t)+' '+String(a.d||'')+' '+Object.values(a.x||{}).join(' ')).toLowerCase().includes(q))&&(F.min===''||(a.p!=null&&+a.p>=+F.min))&&(F.max===''||(a.p!=null&&+a.p<=+F.max))&&(F.view!=='fav'||favs.has(a.id))&&(F.view!=='mine'||a.by===me));
  let L=base.filter(a=>(!F.cat||a.c===F.cat)&&xOk(a));
  renderHead(base);
  const pv=a=>a.p==null?Infinity:+a.p;
  const hv=a=>a.p==null?-1:+a.p;
  // "For you": what fits this visitor best, with a push for new ads so fresh things still come up.
  let fyv;if(F.sort==='fy'){const {sc,seen:sn}=gridSnap||(gridSnap=snapNow()),n=Date.now();fyv=new Map(L.map(a=>[a.id,sc(a)+0.3*Math.exp(-(n-a.ts)/(10*864e5))-(sn.has(a.id)?0.05:0)]))}
  L.sort(F.sort==='low'?(a,b)=>pv(a)-pv(b):F.sort==='high'?(a,b)=>hv(b)-hv(a):fyv?(a,b)=>fyv.get(b.id)-fyv.get(a.id)||b.ts-a.ts:(a,b)=>b.ts-a.ts);
  const head=F.view==='fav'?t('favsT'):F.view==='mine'?t('mineT'):F.view==='seller'?t('sellerT')(F.sellerN):F.cat?nm(cat(F.cat)):t('all');
  const where=F.city?esc(F.sect?sectN(F.city,F.sect)+(lang==='ar'?'، ':', '):'')+esc(cityN(F.city)):'';
  $('#title').innerHTML=onCatPage()?(loaded?esc(t('count')(L.length)):esc(t('loading')))+(where?'<span>'+where+'</span>':''):esc(head)+(where?' · '+where:'')+'<span>'+(loaded?t('count')(L.length):t('loading'))+'</span>'+(F.view==='seller'&&live&&!String(F.seller).startsWith('demo-')?rateHtml(F.seller):'');
  const xs=document.querySelector('[data-xshow]');if(xs)xs.textContent=t('showN')(L.length);
  $('#favBtn').classList.toggle('on',F.view==='fav');$('#mineBtn').classList.toggle('on',F.view==='mine');
  document.querySelectorAll('.tabs [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===F.view));
  if(!loaded){$('#grid').innerHTML='';return}
  renderPerso(base);
  $('#grid').innerHTML=L.length?L.map(a=>card(a)).join(''):emptyHtml();
}
function openAd(id){
  const a=ads.find(x=>x.id===id);if(!a)return;
  if(a.by!==me&&adOpen!==id)taste.viewed(a);
  const msg=encodeURIComponent(t('waMsg')+a.t);const ph=String(a.ph||'').replace(/\D/g,''),cc=ccOf(a),hasPh=ph.length>5,own=a.by===me;
  const ini=esc(String(a.n||'?').trim().charAt(0)),lk=favs.has(a.id);
  const VB=live&&!a.sample?' <span class="vb" title="'+t('verifiedT')+'"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 22l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 12 2.1 8.8l3-1.7.9-3.3 3.4.4z" fill="currentColor"/><path d="M8 12.5l2.6 2.5L16 9.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'+t('verified')+'</span>':'';
  const masked=fmtPh(cc,ph).replace(/\d(?=(?:\D*\d){0,5}\D*$)/g,'•');
  const IC_CHAT='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const IC_WA='<svg width="25" height="25" viewBox="0 0 24 24"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-2z" fill="currentColor"/></svg>';
  const IC_TEL='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const chatAttr=' data-chat="'+esc(a.id)+'"';
  $('#adBody').innerHTML='<div class="phd"><span class="ring"><span class="av">'+ini+'</span></span><span><b>'+esc(a.n)+'</b>'+VB+(live&&!a.sample?rateHtml(a.by,'c'):'')+'<br><small>'+esc(place(a))+' · '+esc(ago(a.ts))+'</small></span></div>'+gal(a)
  +'<div class="acts"><button class="ia'+(lk?' liked':'')+(own&&likesOn()?' own':'')+'" data-ff="'+esc(a.id)+'" aria-pressed="'+lk+'" aria-label="'+esc(t(likesOn()?'like':'favs'))+'"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg></button>'
  +(own?'':'<button class="ia"'+chatAttr+' aria-label="'+t('msg')+'">'+IC_CHAT+'</button>')
  +(hasPh?'<a class="ia" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IC_WA+'</a><a class="ia" href="tel:+'+cc+ph+'" aria-label="'+t('call')+'">'+IC_TEL+'</a><button class="ia sp" data-copy="'+esc(fmtPh(cc,ph))+'" aria-label="copy"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>':'')+'</div>'
  +(likesOn()&&!a.sample?'<p class="lks" aria-live="polite">'+likeLine(a)+'</p>':'')+'<p class="pr">'+esc(price(a))+'</p><h3>'+esc(a.t)+'</h3><div class="facts"><span>'+esc(nm(cat(a.c)))+'</span>'+'<span>'+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span>'+(a.neg?'<span>'+t('neg')+'</span>':'')+(a.sample?'<span>'+t('sample')+'</span>':'')+'</div>'
  +(xRows(a).length?'<h4 class="dth">'+esc(t('details'))+'</h4><dl class="dt">'+xRows(a).map(r=>'<div><dt>'+esc(r[0])+'</dt><dd dir="auto">'+esc(r[1])+'</dd></div>').join('')+'</dl>':'')+'<div class="desc" dir="auto">'+esc(a.d||'')+'</div>'
  +(own?'':'<div class="tips"><b>'+t('safetyT')+'</b><ul><li>'+t('tip1')+'</li><li>'+t('tip2')+'</li><li>'+t('tip3')+'</li></ul></div>')
  +'<div class="seller"><div class="sl"><span class="av">'+ini+'</span><span><b>'+esc(a.n)+'</b>'+VB+'<br><small>'+esc(place(a))+'</small>'+(live&&!a.sample?'<br>'+rateHtml(a.by):'')+'</span><button class="lk" data-seller="'+esc(a.by)+'" data-sn="'+esc(a.n)+'">'+t('sellerAds')+' ('+ads.filter(x=>x.by===a.by).length+')</button></div>'
  +(live&&!own&&!a.sample&&backend.myRating?'<div class="rate" data-rate="'+esc(a.by)+'" data-rn="'+esc(a.n)+'"></div>':'')
  +(hasPh?'<div class="num"><span>'+esc(masked)+'</span><button type="button" class="shownum" data-num="'+esc(fmtPh(cc,ph))+'">'+t('showNum')+'</button></div>':'<small style="color:var(--mut)">'+t('onlyChat')+'</small>')
  +'<div class="btns">'+(own?'':'<button class="btn chatb"'+chatAttr+'>'+IC_CHAT+t('msg')+'</button>')
  +(hasPh?'<a class="btn wa" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener">'+t('wa')+'</a><a class="btn call" href="tel:+'+cc+ph+'">'+t('call')+'</a>':'')
  +(own?'<button class="btn edit" data-edit="'+esc(a.id)+'">'+t('edit')+'</button><button class="btn del" data-del="'+esc(a.id)+'">'+t('del')+'</button>':'')+'</div></div>'
  +'<div class="sim" hidden></div>'
  +(own||a.sample?'':'<button class="danger rep" data-rep="'+esc(a.id)+'">'+t('report')+'</button>');
  adOpen=a.id;if(!$('#dlgAd').open)$('#dlgAd').showModal();
  fillRate();fillSim(a)}
// "Similar ads" under an open ad. On the live site, that category's newest ads are loaded once so there is enough to compare.
const simLoaded=new Set();
function fillSim(a){const box=$('#adBody .sim');if(!box)return;
  const L=taste.similar(a,ads.filter(x=>!hid.has(x.id)));
  box.hidden=!L.length;box.innerHTML=L.length?'<div class="phd2"><h4 class="dth">'+esc(t('simT'))+'</h4><span class="sarr"><button type="button" class="sa" data-sa="-1" aria-label="'+esc(t('prevA'))+'">'+ARR(-1)+'</button><button type="button" class="sa" data-sa="1" aria-label="'+esc(t('nextA'))+'">'+ARR(1)+'</button></span></div><div class="strip">'+L.map(card).join('')+'</div>':'';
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
async function afterSignIn(){await loadLikes();
  if(pendingLike){const id=pendingLike;pendingLike=null;if(!favs.has(id))toggleLike(id)}
  if(pendingAd){const id=pendingAd;pendingAd=null;openAd(id)}
  else if(adOpen&&$('#dlgAd').open){const sc=$('#dlgAd').scrollTop;openAd(adOpen);$('#dlgAd').scrollTop=sc}}
function setAds(list){baseAds=list;mergeAds();loaded=true;render()}

async function boot(){
  readRoute();
  applyLang();if(F.cat)showCat(false);
  $('#live').textContent=t(live?'live':'local');$('#live').classList.toggle('ok',live);
  try{me=await backend.init()||'anon'}catch(e){me='anon'}
  if(live){
    try{prof=me!=='anon'?await backend.getProfile():null}catch(e){prof=null}
    if(prof&&prof.lang&&prof.lang!==lang){lang=prof.lang;ls.set('bwc_lang',lang)}
    applyLang();
    backend.onAuth(async u=>{me=u||'anon';known=null;if(u&&(codeStep||needPw))return;try{prof=u?await backend.getProfile():null}catch(e){prof=null}if(u&&(codeStep||needPw))return;applyLang();backend.reloadInbox&&backend.reloadInbox();if(u)loadLikes();else if(likesFor)clearLikes()});
    loadLikes();
    backend.watchInbox(L=>{const fresh=known&&me!=='anon'?L.filter(x=>x.f!==me&&!known.has(x.id)):[];known=me!=='anon'?new Set(L.map(x=>x.id)):null;inbox=L;badge();if($('#dlgChat').open)renderChat();if(fresh.length)newMsgAlert(fresh[fresh.length-1])});
    backend.watchAds(L=>setAds(L),()=>{$('#live').textContent=t('e_load');$('#live').classList.remove('ok');setAds([])});
  }else{
    me=backend.uid();prof=await backend.getProfile();
    backend.watchAds(L=>setAds([...L,...SAMPLES]));
  }
  welcome();
  shortcut();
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

$('#sform').addEventListener('submit',e=>{e.preventDefault();F.q=$('#q').value;taste.search(F.q);if(F.city!==$('#city').value){F.city=$('#city').value;taste.place(F.city);F.sect='';fillSect()}F.view='';gridSnap=null;render();$('#title').scrollIntoView({behavior:'smooth',block:'start'})});
$('#city').addEventListener('change',()=>{F.city=$('#city').value;taste.place(F.city);F.sect='';fillSect();render()});
$('#sect').addEventListener('change',e=>{F.sect=e.target.value;render()});
// ── category pages: web address, back button, smooth change ──
const routeCat=()=>{const h=location.hash.replace(/^#\/?/,'');const i=h.indexOf('?');const c=i<0?h:h.slice(0,i);return {c:CATS.some(x=>x.k===c)?c:'',p:new URLSearchParams(i<0?'':h.slice(i+1))}};
function writeRoute(push){const qs=new URLSearchParams();for(const k in F.xf)if(F.xf[k]!==''&&F.xf[k]!=null)qs.set(k,F.xf[k]);
  const h=F.cat?'#/'+F.cat+(String(qs)?'?'+qs:''):'';if(h===location.hash||(!h&&!location.hash))return;
  history[push?'pushState':'replaceState'](null,'',location.pathname+location.search+h)}
function readRoute(){const r=routeCat();F.cat=r.c;F.xf={};if(r.c){for(const [k,v] of r.p){if((CATX[r.c]||[]).includes(k.split('|')[0]))F.xf[k]=String(v).slice(0,40)}pruneXF()}}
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
window.addEventListener('popstate',()=>{const r=routeCat();morph(r.c,()=>{readRoute();F.view='';showCat(true)})});
// Drop choices that no longer fit (e.g. melhfa after choosing Men, rooms after choosing land).
function pruneXF(){for(const k of CATX[F.cat]||[]){if(!shown(k,F.xf)){delete F.xf[k];delete F.xf[k+'|min'];delete F.xf[k+'|max'];continue}
  if(XF[k].o&&F.xf[k]&&!optsFor(k,F.xf).some(o=>o[0]===F.xf[k]))delete F.xf[k]}}
const setXF=(k,v)=>{if(v===''||v==null)delete F.xf[k];else{F.xf[k]=v;if(!k.includes('|'))taste.filter(F.cat,k,v)}pruneXF();writeRoute(false);render();if(DEPS.has(k)&&!$('#xpanel').hidden){const a=document.activeElement?.dataset?.xf;renderPanel();if(a){const el=$('#xpanel [data-xf="'+a+'"]');el&&el.focus({preventScroll:true})}}};
function resetFilters(){F.xf={};Object.assign(F,{q:'',city:'',sect:'',min:'',max:''});$('#q').value='';$('#city').value='';$('#pmin').value='';$('#pmax').value='';fillSect();writeRoute(false);renderPanel();render()}
$('#fbtn').addEventListener('click',()=>{const p=$('#xpanel'),open=p.hidden;p.hidden=!open;$('#fbtn').setAttribute('aria-expanded',open?'true':'false');if(open){renderPanel();render();const f=p.querySelector('select,input');f&&f.focus({preventScroll:true})}});
$('#xpanel').addEventListener('input',e=>{const k=e.target.dataset.xf;if(k){setXF(k,String(e.target.value).trim());return}
  const pm=e.target.dataset.price;if(pm){F[pm]=e.target.value;$(pm==='min'?'#pmin':'#pmax').value=e.target.value;render()}});
$('#catPage').addEventListener('click',e=>{
  const c=e.target.closest('[data-xv]');if(c){const k=c.parentNode.dataset.xk;setXF(k,F.xf[k]===c.dataset.xv?'':c.dataset.xv);renderPanel();return}
  if(e.target.closest('[data-allcats]')){goCat('');return}
  if(e.target.closest('[data-xreset]')){resetFilters();return}
  if(e.target.closest('[data-xshow]')){$('#xpanel').hidden=true;$('#fbtn').setAttribute('aria-expanded','false');$('#grid').scrollIntoView({behavior:'smooth',block:'start'})}});
$('#grid').addEventListener('click',e=>{if(e.target.closest('[data-xreset]')){e.stopPropagation();resetFilters();return}const p=e.target.closest('[data-postcat]');if(p){e.stopPropagation();openPost(null,p.dataset.postcat)}},true);
const setView=v=>{F.view=v;if(v!=='seller'){F.seller='';F.sellerN=''}render();window.scrollTo({top:0,behavior:'smooth'})};
document.querySelectorAll('.tabs [data-v]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.v===''){Object.assign(F,{cat:'',q:'',xf:{}});writeRoute(true);renderPanel();$('#q').value='';document.querySelectorAll('.cat').forEach(x=>x.classList.remove('on'))}setView(b.dataset.v)}));
let pending=false;
function welcome(){if(!prof&&!ls.get('bwc_wel',0))$('#wel').classList.add('on')}
const closeWel=()=>{$('#wel').classList.remove('on');ls.set('bwc_wel',1)};
$('#welGo').addEventListener('click',()=>{closeWel();openAcc()});
$('#welLater').addEventListener('click',closeWel);
$('#welLang').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
let codeStep=false,am='in',needPw=false,pendOld=null;
function accLabels(){const signedIn=!live||me!=='anon',anon=!signedIn,f=$('#aform');
  $('#accH').textContent=t(prof?'acc_t':needPw?(am==='up'?'upT':'resetT'):anon?(am==='in'?'login':am==='up'?'upT':'resetT'):'signup');
  $('#accSave').textContent=t(prof?'saveProf':needPw?'pwSaveBtn':anon?(am==='in'?'login':codeStep?'verify':'sendCode'):'signupBtn');
  const n=$('#accNote');n.dataset.t=needPw?'pwStepNote':anon?(am==='in'?'inNote':am==='up'?'upNote':'resetNote'):'acc_note';n.textContent=t(n.dataset.t);
  const l=$('#aPhL');l.dataset.t=live?'phoneNum':'f_phone';l.textContent=t(l.dataset.t);$('#aSum').hidden=!prof;
  document.querySelectorAll('#aform .upf').forEach(e=>e.hidden=(anon&&am!=='up')||needPw);
  $('#pwRow').hidden=!live||(anon&&am!=='in');const pl=$('#pwL');pl.dataset.t=anon?(am==='in'?'pw':'pwNew'):needPw?'pwNew':'pwChange';pl.textContent=t(pl.dataset.t);
  f.pw.autocomplete=anon&&am==='in'?'current-password':'new-password';$('#accOut').hidden=!(live&&signedIn)||needPw;
  $('#pwEye').setAttribute('aria-label',t(f.pw.type==='password'?'pwShow':'pwHide'));
  $('#pbox').hidden=needPw||codeStep||(anon&&am!=='in');$('#aperso').value=taste.on()?'1':'';
  $('#amLinks').hidden=!anon;$('#amForgot').hidden=am!=='in';$('#amSwitch').textContent=t(am==='in'?'toUp':'toIn');
}
function setAm(m){am=m;codeStep=false;$('#codeRow').hidden=true;const f=$('#aform');f.code.value='';$('#aerr').textContent='';accLabels()}
function openAcc(){
  const f=$('#aform');$('#aerr').textContent='';
  am='in';codeStep=false;needPw=false;pendOld=null;$('#codeRow').hidden=true;f.code.value='';f.pw.value='';f.pw.type='password';$('#pwEye').setAttribute('aria-pressed','false');
  const signedIn=!live||me!=='anon';
  accLabels();$('#accDel').hidden=!prof;$('#accOut').hidden=!(live&&signedIn);
  f.ph.disabled=f.cc.disabled=live&&signedIn;
  f.n.value=prof?.n||'';f.cc.value=ccOf(prof);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=prof?.ph||'';f.city.value=prof?.city||'nkc';$('#asect').innerHTML=optS(f.city.value);if(prof?.sec)$('#asect').value=prof.sec;
  $('#ashow').value=ls.get('bwc_showph',true)?'1':'';$('#alang').value=lang;$('#aav').textContent=(prof?.n||'?').charAt(0);$('#aname').textContent=prof?.n||t('needAcc');
  $('#acount').textContent=t('myCount')(ads.filter(a=>a.by===me).length);$('#arate').innerHTML=prof&&live?rateHtml(me):'';$('#dlgAcc').showModal();
}
$('#amSwitch').addEventListener('click',()=>{setAm(am==='in'?'up':'in');$('#aform').pw.value=''});
$('#amForgot').addEventListener('click',()=>{setAm('reset');$('#aform').pw.value=''});
$('#pwEye').addEventListener('click',()=>{const i=$('#apw'),show=i.type==='password';i.type=show?'text':'password';$('#pwEye').setAttribute('aria-pressed',String(show));$('#pwEye').setAttribute('aria-label',t(show?'pwHide':'pwShow'))});
$('#tabAcc').addEventListener('click',openAcc);$('#accBtn').addEventListener('click',openAcc);
$('#acity').addEventListener('change',e=>{$('#asect').innerHTML=optS(e.target.value)});
$('#fcity').addEventListener('change',e=>{$('#fsect').innerHTML=optS(e.target.value)});
$('#alang').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();$('#aname').textContent=prof?.n||t('needAcc');$('#acount').textContent=t('myCount')(ads.filter(a=>a.by===me).length);$('#arate').innerHTML=prof&&live?rateHtml(me):'';$('#live').textContent=t(live?'live':'local');accLabels()});
$('#aform').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;const p={n:f.n.value.trim(),cc:f.cc.value,ph:normPh(f.cc.value,f.ph.value),city:f.city.value,sec:$('#asect').value};
  p.lang=lang;const er=$('#aerr');er.textContent='';
  const anon=live&&me==='anon';
  if(!p.n&&!anon&&!needPw){er.textContent=t('e_name');return}if(p.ph&&!okPh(p.cc,p.ph)){er.textContent=t('e_phone');return}
  const btn=$('#accSave');btn.disabled=true;let pwChanged=false;
  try{
    if(anon){
      if(!p.ph){er.textContent=t('phoneReq');return}
      const pw=f.pw.value;
      const welcome=(old,msg)=>{prof=old;if(old.lang&&old.lang!==lang){lang=old.lang;ls.set('bwc_lang',lang)}applyLang();backend.reloadInbox&&backend.reloadInbox();$('#dlgAcc').close();toast(t(msg));if(pending){pending=false;openPost()}if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}afterSignIn()};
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
      if(pendOld){const o=pendOld;pendOld=null;prof=o;if(o.lang&&o.lang!==lang){lang=o.lang;ls.set('bwc_lang',lang)}applyLang();backend.reloadInbox&&backend.reloadInbox();$('#dlgAcc').close();toast(t(am==='reset'?'pwSaved':'welcomeBack'));if(pending){pending=false;openPost()}if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}afterSignIn();return}
      if(!p.n){accLabels();er.textContent=t('e_name');f.n.focus();return}
      accLabels();
    }else if(live&&f.pw.value){
      if(f.pw.value.length<6){er.textContent=t('e_pw');f.pw.focus();return}
      try{await backend.setPassword(f.pw.value)}catch(x){er.textContent=t('e_pwSet');return}
      f.pw.value='';pwChanged=true;
    }
    const isNew=!prof;
    try{await backend.saveProfile(p)}catch(x){er.textContent=t('e_save');return}
    prof=p;
    const show=!!f.showph.value;if(show!==ls.get('bwc_showph',true)){ls.set('bwc_showph',show);if(!isNew&&backend.setMyAdsPhone){try{await backend.setMyAdsPhone(show?p.cc:null,show?p.ph:'')}catch(x){}}}
    applyLang();$('#dlgAcc').close();toast(t(isNew?'created':pwChanged?'pwSaved':'profSaved'));
  }finally{btn.disabled=false}
  if(pending){pending=false;openPost()}
  if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}
  afterSignIn()});
$('#accOut').addEventListener('click',async()=>{await backend.signOut();me='anon';prof=null;inbox=[];known=null;badge();clearLikes();applyLang();$('#dlgAcc').close();toast(t('signedOut'))});
$('#accDel').addEventListener('click',async()=>{if(live&&!confirm(t('delAcc')+' ?'))return;
  try{await backend.deleteAccount()}catch(x){toast(t('e_save'));return}
  prof=null;taste.clear();resnap();if(F.sort==='fy')F.sort='new';if(live){me='anon';inbox=[];known=null;badge();clearLikes()}
  applyLang();$('#dlgAcc').close();toast(t('accDel'))});
$('#dlgAcc').addEventListener('close',()=>{if(needPw){needPw=false;if(pendOld){prof=pendOld;pendOld=null;applyLang()}}if(!prof){pending=false;pendingChat=null;pendingLike=null;pendingAd=null}});
$('#pmin').addEventListener('input',e=>{F.min=e.target.value;render()});
$('#pmax').addEventListener('input',e=>{F.max=e.target.value;render()});
$('#sort').addEventListener('change',e=>{F.sort=e.target.value;sortPicked=true;gridSnap=null;render()});
$('#cats').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;goCat(F.cat===b.dataset.c?'':b.dataset.c)});
$('#home').addEventListener('click',e=>{e.preventDefault();resnap();Object.assign(F,{q:'',cat:'',city:'',sect:'',xf:{},min:'',max:'',view:'',seller:'',sellerN:''});$('#q').value='';$('#pmin').value='';$('#pmax').value='';writeRoute(true);applyLang();window.scrollTo({top:0,behavior:'smooth'})});
$('#favBtn').addEventListener('click',()=>{F.view=F.view==='fav'?'':'fav';render()});
$('#mineBtn').addEventListener('click',()=>{F.view=F.view==='mine'?'':'mine';render()});
$('#langBtn').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
const scrollStrip=b=>{const s=b.closest('.prow,.sim').querySelector('.strip');s.scrollBy({left:(+b.dataset.sa)*(document.documentElement.dir==='rtl'?-1:1)*s.clientWidth*.8,behavior:'smooth'})};
for(const g of [$('#grid'),$('#perso')]){
  g.addEventListener('click',e=>{const f=e.target.closest('[data-f]');if(f){e.stopPropagation();toggleLike(f.dataset.f);return}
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
  const sc=e.target.closest('.sim [data-id]');if(sc){openAd(sc.dataset.id);$('#dlgAd').scrollTop=0;return}
  const cur=ads.find(x=>x.id===adOpen);
  if(cur&&cur.by!==me&&e.target.closest('[data-chat],a[href^="https://wa.me"],a[href^="tel:"],[data-num],[data-copy]'))taste.ad(cur,e.target.closest('[data-num],[data-copy]')?2:6);
  const gb=e.target.closest('[data-g]');if(gb){const g=gb.parentNode.querySelector('.gt');g.scrollBy({left:(+gb.dataset.g)*(document.documentElement.dir==='rtl'?-1:1)*g.clientWidth,behavior:'smooth'});return}
  const ed=e.target.closest('[data-edit]');if(ed){$('#dlgAd').close();openPost(ads.find(x=>x.id===ed.dataset.edit));return}
  const rp=e.target.closest('[data-rep]');if(rp){$('#dlgAd').close();openRep(rp.dataset.rep);return}
  const ch=e.target.closest('[data-chat]');if(ch){$('#dlgAd').close();startChat(ch.dataset.chat);return}
  const ff=e.target.closest('[data-ff]');if(ff){toggleLike(ff.dataset.ff);return}
  const st=e.target.closest('[data-star]');if(st){rateClick(+st.dataset.star);return}
  if(e.target.closest('[data-unrate]')){rateClick(0);return}
  const sn=e.target.closest('[data-num]');if(sn){sn.previousElementSibling.textContent=sn.dataset.num;sn.remove();return}
  const cp=e.target.closest('[data-copy]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.copy);toast(t('copied'))}catch(x){toast(cp.dataset.copy)}return}
  const s=e.target.closest('[data-seller]');if(s){F.seller=s.dataset.seller;F.sellerN=s.dataset.sn;$('#dlgAd').close();setView('seller');return}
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
  f.n.value=src.n||prof.n;f.cc.value=ccOf(src);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=src.ph||'';f.city.value=src.city||prof.city||'nkc';
  $('#fsect').innerHTML=optS(f.city.value);if(src.sec)$('#fsect').value=src.sec;
  const show=editing?!!editing.ph:ls.get('bwc_showph',true);$('#fsp').checked=show;$('#fsh').checked=!show;syncPh();
  if(!editing&&preCat)f.c.value=preCat;
  if(editing){f.t.value=editing.t;f.c.value=editing.c;f.p.value=editing.p??'';f.neg.checked=!!editing.neg;f.d.value=editing.d||''}
  renderXF(f.c.value,editing&&editing.x);
  photos=editing?imgsOf(editing):[];drawThumbs();
  $('#dlgPost').showModal()}
function syncPh(){const on=$('#fsp').checked,tel=$('#pform').ph.closest('label');tel.hidden=!on}
$('#fsp').addEventListener('change',syncPh);$('#fsh').addEventListener('change',syncPh);
$('#postBtn').addEventListener('click',()=>openPost(null,F.cat));$('#tabPost').addEventListener('click',()=>openPost(null,F.cat));

let photos=[];
const shrink=f=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,640/Math.max(im.width,im.height));const cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(im.src);res(cv.toDataURL('image/jpeg',.62))};im.onerror=()=>{URL.revokeObjectURL(im.src);res(null)};im.src=URL.createObjectURL(f)});
function drawThumbs(){$('#thumbs').innerHTML=photos.map((s,i)=>'<div class="th"><img src="'+esc(s)+'" alt=""><button type="button" data-rm="'+i+'" aria-label="remove">×</button>'+(i===0?'<span>'+t('cover')+'</span>':'')+'</div>').join('')}
$('#thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;photos.splice(+b.dataset.rm,1);drawThumbs()});
$('#fphoto').addEventListener('change',async e=>{const fs=[...e.target.files];e.target.value='';if(photos.length+fs.length>5)toast(t('maxPh'));for(const f of fs.slice(0,5-photos.length)){const d=await shrink(f);if(d)photos.push(d)}drawThumbs()});
$('#pform').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.target);const er=$('#perr');
  const a={t:String(fd.get('t')).trim(),c:fd.get('c'),city:fd.get('city'),sec:fd.get('sec'),p:fd.get('p')===''?null:Math.max(0,Math.round(+fd.get('p'))),neg:fd.get('neg')?1:0,d:String(fd.get('d')).trim(),n:String(fd.get('n')).trim(),cc:String(fd.get('cc')||'222'),ph:normPh(String(fd.get('cc')||'222'),fd.get('ph')),by:me,ts:Date.now()};
  const cx=cleanX(a.c,k=>fd.get('x_'+k));if(cx.err){er.textContent=cx.err==='year'?t('e_year'):t('e_num')(nm(XF[cx.err]));return}
  if(Object.keys(cx.x).length)a.x=cx.x;
  if(a.t.length<4){er.textContent=t('e_title');return}if(!a.n){er.textContent=t('e_name');return}if(!fd.get('sp'))a.ph='';else if(!okPh(a.cc,a.ph)){er.textContent=t('e_phone');return}
  const wasEd=editing;if(wasEd){a.ts=wasEd.ts;a.ed=Date.now()}
  const btn=e.target.querySelector('.pri');btn.disabled=true;
  try{await backend.saveAd(a,[...photos],wasEd?wasEd.id:null);
    e.target.reset();photos=[];drawThumbs();editing=null;$('#dlgPost').close();applyLang();if(wasEd)extraAds.delete(wasEd.id);else setCat(a.c);toast(t(wasEd?'updated':'ok'))}
  catch(x){er.textContent=errT(x,'e_save')}finally{btn.disabled=false}});

let inbox=[],chatView=null,pendingChat=null,seen=ls.get('bwc_seen',{}),known=null;
// A message for me arrived while I'm not looking at that conversation: show who wrote, tap to open it.
function newMsgAlert(x){const v=chatView;if($('#dlgChat').open&&v&&v!=='list'&&v.key===x.chat&&document.visibilityState==='visible')return;
  const e=$('#toast');toast(t('newMsg')(String(x.fn||x.wn||'').trim()||'…',String(x.x).slice(0,60)));clearTimeout(toastT);toastT=setTimeout(()=>{e.classList.remove('on','tap');e.onclick=null},6000);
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
  if(chatView==='list'){chatShown='';$('#chatBack').hidden=true;$('#chatForm').hidden=true;$('#chatH').textContent=t('msgs');
    if(!backend.hasChat){b.innerHTML='<p class="cnote">'+t('chatOff')+'</p>';return}
    const L=chatList();b.innerHTML=L.length?L.map(c=>'<button class="cl'+(c.un?' un':'')+'" data-k="'+esc(c.key)+'"><span class="ring"><span class="av">'+esc(String(c.wn||'?').trim().charAt(0))+'</span></span><span class="tx"><b>'+esc(c.wn)+'</b><small>'+esc(c.adT)+'</small><small dir="auto">'+(c.last.f===me?tick(c.last)+t('you')+': ':'')+esc(c.last.x)+'</small></span><span class="tm">'+esc(tm(c.last.ts))+'</span>'+(c.un?'<span class="dot"></span>':'')+'</button>').join(''):'<p class="cnote">'+t('noChats')+'</p>';return}
  const v=chatView;$('#chatBack').hidden=false;$('#chatForm').hidden=false;$('#chatH').textContent=v.wn||'';
  const a=ads.find(x=>x.id===v.ad);const M=inbox.filter(x=>x.chat===v.key).sort((x,y)=>x.ts-y.ts);
  b.innerHTML='<button class="adref" data-ad="'+esc(v.ad)+'">'+(a?pic(a):'')+'<span><small style="color:var(--mut)">'+t('about')+'</small><br><b>'+esc(v.adT)+'</b>'+(a?' · '+esc(price(a)):'')+'</span></button>'
    +'<p class="cnote" style="padding:4px 10px 10px">'+t('privNote')+'</p>'+(String(v.w).startsWith('demo-')?'<p class="cnote">'+t('demoChat')+'</p>':'')
    +M.map(x=>'<div dir="auto" class="bub '+(x.f===me?'me':'them')+'">'+esc(x.x)+(x.f===me&&x.rc?'<small class="st" dir="'+document.documentElement.dir+'"><span class="t">'+esc(tm(x.ts))+'</span>'+tick(x)+'</small>':'<small>'+esc(tm(x.ts))+'</small>')+'</div>').join('');
  if(M.length){seen[v.key]=M[M.length-1].ts;ls.set('bwc_seen',seen);badge()}
  if(v.key&&backend.markRead&&document.visibilityState==='visible'){const U=M.filter(x=>x.f!==me&&x.rc&&!x.rd);if(U.length){U.forEach(x=>{x.rd=x.dl=true});badge();backend.markRead(v.key)}}
  // Stay where the person is reading when only the ticks changed; jump to the end for new messages.
  const shown=v.key+':'+M.length;b.scrollTop=shown===chatShown&&!atEnd?keep:b.scrollHeight;chatShown=shown}
function openInbox(){chatView='list';renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal()}
function startChat(id){const a=ads.find(x=>x.id===id);if(!a)return;
  if(!prof){pendingChat=id;toast(t('needAcc'));openAcc();return}
  if(!backend.hasChat){toast(t('chatOff'));return}
  const ex=inbox.find(m=>m.ad===a.id&&m.w===a.by);
  chatView={key:ex?ex.chat:null,w:a.by,wn:a.n,ad:a.id,adT:a.t};renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal();setTimeout(()=>$('#chatIn').focus(),50)}
$('#msgBtn').addEventListener('click',openInbox);$('#tabMsg').addEventListener('click',openInbox);
$('#chatBack').addEventListener('click',()=>{chatView='list';renderChat()});
// Coming back to the app with a conversation open counts as seeing its new messages.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&$('#dlgChat').open&&chatView&&chatView!=='list')renderChat()});
$('#chatBody').addEventListener('click',e=>{const c=e.target.closest('[data-k]');if(c){const x=chatList().find(y=>y.key===c.dataset.k);if(x){chatView={key:x.key,w:x.w,wn:x.wn,ad:x.ad,adT:x.adT};renderChat()}return}
  const r=e.target.closest('[data-ad]');if(r&&ads.some(a=>a.id===r.dataset.ad)){$('#dlgChat').close();openAd(r.dataset.ad)}});
$('#chatForm').addEventListener('submit',async e=>{e.preventDefault();const inp=$('#chatIn');const x=inp.value.trim();const v=chatView;if(!x||!v||v==='list'||!backend.hasChat||!prof)return;
  inp.value='';
  try{v.key=await backend.sendMessage(v,x,prof.n);if(chatView===v)renderChat()}
  catch(err){inp.value=x;toast(errT(err,'e_send'))}});
$('#aperso').addEventListener('change',e=>{taste.setOn(!!e.target.value);resnap();if(!taste.on()&&F.sort==='fy')F.sort='new';applyLang()});
$('#histClr').addEventListener('click',clearHistory);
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
