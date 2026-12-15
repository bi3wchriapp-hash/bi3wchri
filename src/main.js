// SoukMR (Bi3 w Chri) · app logic. Data comes from Supabase when VITE_SUPABASE_URL/ANON_KEY are set,
// otherwise from this browser only (preview mode with demo ads).
import './style.css';
import { ic, CATS, CITIES, sects, XF, CATX, xKey, T, SAMPLES } from './data.js';
import { LOCALE, FALLBACK, NAMES } from './i18n-extra.js';
import { createLocalBackend } from './backend/local.js';
import { createSupabaseBackend } from './backend/supabase.js';
import { registerSW } from 'virtual:pwa-register';

const SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const backend = SB_URL && SB_KEY ? createSupabaseBackend(SB_URL, SB_KEY) : createLocalBackend();
const live = backend.mode === 'supabase';
if (import.meta.env.PROD) registerSW({ immediate: true });

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let lang=ls.get('bwc_lang','ar');if(!T[lang])lang='ar';let ads=[],me='anon',loaded=false;
let favs=new Set(ls.get('bwc_favs',[])),hid=new Set(ls.get('bwc_hid',[]));
const F={q:'',cat:'',city:'',sect:'',x:'',min:'',max:'',sort:'new',view:'',seller:'',sellerN:''};
let prof=live?null:ls.get('bwc_prof',null);
const t=k=>T[lang]?.[k]??T[FALLBACK[lang]]?.[k]??T.fr[k];
const nm=o=>o[lang]??NAMES[o.fr]?.[lang]??o.fr;
const errT=(x,k)=>t(x&&x.code==='P0001'?'e_limit':k);
const L3=x=>(lang==='ar'?x[1]:lang==='fr'?x[2]:lang==='en'?(x[3]||x[2]):(NAMES[x[2]]?.[lang]||x[2]));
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
const pic=(a,pp)=>{const c=cat(a.c),I=imgsOf(a);const img=I.length?'<img src="'+esc(I[0])+'" alt="" loading="lazy">':'<svg viewBox="0 0 24 24">'+ic[c.i]+'</svg>';return '<div class="ph" style="--cc:'+c.c+'">'+img+(pp?'<span class="pp">'+esc(price(a))+'</span>'+(I.length>1?'<span class="pc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v13H4z" fill="currentColor"/></svg>'+I.length+'</span>':''):'')+'</div>'};
const gal=a=>{const I=imgsOf(a);if(I.length<2)return pic(a);return '<div class="gal"><div class="gt">'+I.map(s=>'<div class="ph"><img src="'+esc(s)+'" alt=""></div>').join('')+'</div><span class="gn">1/'+I.length+'</span><button class="gb pv" data-g="-1" aria-label="prev">‹</button><button class="gb nx" data-g="1" aria-label="next">›</button></div>'};
const xLabel=(k,v)=>{const d=XF[k];if(v==null||v==='')return '';if(d.o){const o=d.o.find(z=>z[0]===v);return o?(L3(o)):''}return d.f(v,lang)};
const xFacts=a=>(CATX[a.c]||[]).map(k=>xLabel(k,a.x&&a.x[k])).filter(Boolean);
let toastT;const toast=m=>{const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2600)};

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
  $('#langBtn').value=$('#welLang').value=lang;
  $('#q').placeholder=t('q');$('#pmin').placeholder=t('min');$('#pmax').placeholder=t('max');
  const co=CITIES.map(c=>'<option value="'+c[0]+'">'+esc(L3(c))+'</option>').join('');
  $('#city').innerHTML='<option value="">'+t('allc')+'</option>'+co;$('#city').value=F.city;
  $('#fcity').innerHTML=co;$('#acity').innerHTML=co;
  fillSect();fillX();
  const accL=t(!prof&&live&&me==='anon'?'login':'acc');$('#tabAccT').textContent=accL;$('#accBtnT').textContent=prof?.n||accL;
  $('#fcat').innerHTML=CATS.map(c=>'<option value="'+c.k+'">'+esc(nm(c))+'</option>').join('');
  $('#sort').innerHTML=['new','low','high'].map(s=>'<option value="'+s+'">'+t('s_'+s)+'</option>').join('');$('#sort').value=F.sort;
  $('#cats').innerHTML=CATS.map(c=>'<button class="cat'+(F.cat===c.k?' on':'')+'" data-c="'+c.k+'"><i style="--cc:'+c.c+'"><svg viewBox="0 0 24 24">'+ic[c.i]+'</svg></i>'+esc(nm(c))+'</button>').join('');
  applyMode();render();
}
function fillX(){const s=$('#xflt'),k=xKey(F.cat);s.hidden=!k;if(!k){F.x='';return}
  s.innerHTML='<option value="">'+esc(nm(XF[k]))+': '+t('anyx')+'</option>'+XF[k].o.map(o=>'<option value="'+o[0]+'">'+esc(L3(o))+'</option>').join('');s.value=F.x}
function fillSect(){
  const s=$('#sect');s.hidden=!F.city;if(F.city){s.innerHTML=optS(F.city,1);s.value=F.sect}
}
function render(){
  const q=F.q.trim().toLowerCase();
  let L=ads.filter(a=>!hid.has(a.id)&&(!F.cat||a.c===F.cat)&&(!F.x||(a.x&&a.x[xKey(F.cat)]===F.x))&&(!F.city||a.city===F.city)&&(!F.sect||a.sec===F.sect)&&(F.view!=='seller'||a.by===F.seller)&&(!q||(String(a.t)+' '+String(a.d||'')).toLowerCase().includes(q))&&(F.min===''||(a.p!=null&&+a.p>=+F.min))&&(F.max===''||(a.p!=null&&+a.p<=+F.max))&&(F.view!=='fav'||favs.has(a.id))&&(F.view!=='mine'||a.by===me));
  const pv=a=>a.p==null?Infinity:+a.p;
  const hv=a=>a.p==null?-1:+a.p;
  L.sort(F.sort==='low'?(a,b)=>pv(a)-pv(b):F.sort==='high'?(a,b)=>hv(b)-hv(a):(a,b)=>b.ts-a.ts);
  const head=F.view==='fav'?t('favsT'):F.view==='mine'?t('mineT'):F.view==='seller'?t('sellerT')(F.sellerN):F.cat?nm(cat(F.cat)):t('all');
  $('#title').innerHTML=esc(head)+(F.city?' · '+esc(F.sect?sectN(F.city,F.sect)+(lang==='ar'?'، ':', '):'')+esc(cityN(F.city)):'')+'<span>'+(loaded?t('count')(L.length):t('loading'))+'</span>';
  $('#favBtn').classList.toggle('on',F.view==='fav');$('#mineBtn').classList.toggle('on',F.view==='mine');
  document.querySelectorAll('.tabs [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===F.view));
  if(!loaded){$('#grid').innerHTML='';return}
  $('#grid').innerHTML=L.length?L.map(a=>'<article class="ad" tabindex="0" data-id="'+esc(a.id)+'">'+(a.sample?'<span class="tag">'+t('sample')+'</span>':'')+'<button class="fav'+(favs.has(a.id)?' on':'')+'" data-f="'+esc(a.id)+'" aria-label="'+t('favs')+'"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg></button>'+pic(a,1)+'<div class="b"><span class="tt">'+esc(a.t)+'</span>'+(xFacts(a).length?'<span class="xs">'+esc(xFacts(a).slice(0,3).join(' · '))+'</span>':'')+'<span class="mt"><span class="loc"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="currentColor"/></svg> '+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span></span></div></article>').join(''):'<div class="empty"><b>'+t('none')+'</b>'+t('none2')+'</div>';
}
function openAd(id){
  const a=ads.find(x=>x.id===id);if(!a)return;
  const msg=encodeURIComponent(t('waMsg')+a.t);const ph=String(a.ph||'').replace(/\D/g,''),cc=ccOf(a),hasPh=ph.length>5,own=a.by===me;
  const ini=esc(String(a.n||'?').trim().charAt(0)),lk=favs.has(a.id);
  const VB=live&&!a.sample?' <span class="vb" title="'+t('verifiedT')+'"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 22l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 12 2.1 8.8l3-1.7.9-3.3 3.4.4z" fill="currentColor"/><path d="M8 12.5l2.6 2.5L16 9.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'+t('verified')+'</span>':'';
  const masked=fmtPh(cc,ph).replace(/\d(?=(?:\D*\d){0,5}\D*$)/g,'•');
  const IC_CHAT='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const IC_WA='<svg width="25" height="25" viewBox="0 0 24 24"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-2z" fill="currentColor"/></svg>';
  const IC_TEL='<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const chatAttr=' data-chat="'+esc(a.id)+'"';
  $('#adBody').innerHTML='<div class="phd"><span class="ring"><span class="av">'+ini+'</span></span><span><b>'+esc(a.n)+'</b>'+VB+'<br><small>'+esc(place(a))+' · '+esc(ago(a.ts))+'</small></span></div>'+gal(a)
  +'<div class="acts"><button class="ia'+(lk?' liked':'')+'" data-ff="'+esc(a.id)+'" aria-label="'+t('favs')+'"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" fill="currentColor"/></svg></button>'
  +(own?'':'<button class="ia"'+chatAttr+' aria-label="'+t('msg')+'">'+IC_CHAT+'</button>')
  +(hasPh?'<a class="ia" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IC_WA+'</a><a class="ia" href="tel:+'+cc+ph+'" aria-label="'+t('call')+'">'+IC_TEL+'</a><button class="ia sp" data-copy="'+esc(fmtPh(cc,ph))+'" aria-label="copy"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>':'')+'</div>'
  +'<p class="pr">'+esc(price(a))+'</p><h3>'+esc(a.t)+'</h3><div class="facts"><span>'+esc(nm(cat(a.c)))+'</span>'+xFacts(a).map(x=>'<span dir="auto">'+esc(x)+'</span>').join('')+'<span>'+esc(place(a))+'</span><span>'+esc(ago(a.ts))+'</span>'+(a.neg?'<span>'+t('neg')+'</span>':'')+(a.sample?'<span>'+t('sample')+'</span>':'')+'</div><div class="desc">'+esc(a.d||'')+'</div>'
  +(own?'':'<div class="tips"><b>'+t('safetyT')+'</b><ul><li>'+t('tip1')+'</li><li>'+t('tip2')+'</li><li>'+t('tip3')+'</li></ul></div>')
  +'<div class="seller"><div class="sl"><span class="av">'+ini+'</span><span><b>'+esc(a.n)+'</b>'+VB+'<br><small>'+esc(place(a))+'</small></span><button class="lk" data-seller="'+esc(a.by)+'" data-sn="'+esc(a.n)+'">'+t('sellerAds')+' ('+ads.filter(x=>x.by===a.by).length+')</button></div>'
  +(hasPh?'<div class="num"><span>'+esc(masked)+'</span><button type="button" class="shownum" data-num="'+esc(fmtPh(cc,ph))+'">'+t('showNum')+'</button></div>':'<small style="color:var(--mut)">'+t('onlyChat')+'</small>')
  +'<div class="btns">'+(own?'':'<button class="btn chatb"'+chatAttr+'>'+IC_CHAT+t('msg')+'</button>')
  +(hasPh?'<a class="btn wa" href="https://wa.me/'+cc+ph+'?text='+msg+'" target="_blank" rel="noopener">'+t('wa')+'</a><a class="btn call" href="tel:+'+cc+ph+'">'+t('call')+'</a>':'')
  +(own?'<button class="btn edit" data-edit="'+esc(a.id)+'">'+t('edit')+'</button><button class="btn del" data-del="'+esc(a.id)+'">'+t('del')+'</button>':'')+'</div></div>'
  +(own||a.sample?'':'<button class="danger rep" data-rep="'+esc(a.id)+'">'+t('report')+'</button>');
  $('#dlgAd').showModal();
}
function setAds(list){ads=list;loaded=true;render()}

async function boot(){
  applyLang();
  $('#live').textContent=t(live?'live':'local');$('#live').classList.toggle('ok',live);
  try{me=await backend.init()||'anon'}catch(e){me='anon'}
  if(live){
    try{prof=me!=='anon'?await backend.getProfile():null}catch(e){prof=null}
    if(prof&&prof.lang&&prof.lang!==lang){lang=prof.lang;ls.set('bwc_lang',lang)}
    applyLang();
    backend.onAuth(async u=>{me=u||'anon';try{prof=u?await backend.getProfile():null}catch(e){prof=null}applyLang();backend.reloadInbox&&backend.reloadInbox()});
    backend.watchInbox(L=>{inbox=L;badge();if($('#dlgChat').open)renderChat()});
    backend.watchAds(L=>setAds(L),()=>{$('#live').textContent=t('e_load');$('#live').classList.remove('ok');setAds([])});
  }else{
    me=backend.uid();prof=await backend.getProfile();
    backend.watchAds(L=>setAds([...L,...SAMPLES]));
  }
  welcome();
}

$('#sform').addEventListener('submit',e=>{e.preventDefault();F.q=$('#q').value;if(F.city!==$('#city').value){F.city=$('#city').value;F.sect='';fillSect()}F.view='';render();$('#title').scrollIntoView({behavior:'smooth',block:'start'})});
$('#city').addEventListener('change',()=>{F.city=$('#city').value;F.sect='';fillSect();render()});
$('#sect').addEventListener('change',e=>{F.sect=e.target.value;render()});
$('#xflt').addEventListener('change',e=>{F.x=e.target.value;render()});
const setView=v=>{F.view=v;if(v!=='seller'){F.seller='';F.sellerN=''}render();window.scrollTo({top:0,behavior:'smooth'})};
document.querySelectorAll('.tabs [data-v]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.v===''){Object.assign(F,{cat:'',q:'',x:''});fillX();$('#q').value='';document.querySelectorAll('.cat').forEach(x=>x.classList.remove('on'))}setView(b.dataset.v)}));
let pending=false;
function welcome(){if(!prof&&!ls.get('bwc_wel',0))$('#wel').classList.add('on')}
const closeWel=()=>{$('#wel').classList.remove('on');ls.set('bwc_wel',1)};
$('#welGo').addEventListener('click',()=>{closeWel();openAcc()});
$('#welLater').addEventListener('click',closeWel);
$('#welLang').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
let codeStep=false,am='in';
function accLabels(){const signedIn=!live||me!=='anon',anon=!signedIn,f=$('#aform');
  $('#accH').textContent=t(prof?'acc_t':anon?(am==='in'?'login':am==='up'?'upT':'resetT'):'signup');
  $('#accSave').textContent=t(prof?'saveProf':anon?(am==='in'?'login':codeStep?'verify':'sendCode'):'signupBtn');
  const n=$('#accNote');n.dataset.t=anon?(am==='in'?'inNote':am==='up'?'upNote':'resetNote'):'acc_note';n.textContent=t(n.dataset.t);
  const l=$('#aPhL');l.dataset.t=signedIn?'f_phone':'phoneNum';l.textContent=t(l.dataset.t);$('#aSum').hidden=!prof;
  document.querySelectorAll('#aform .upf').forEach(e=>e.hidden=anon&&am!=='up');
  $('#pwRow').hidden=!live;const pl=$('#pwL');pl.dataset.t=anon?(am==='in'?'pw':'pwNew'):'pwChange';pl.textContent=t(pl.dataset.t);
  f.pw.autocomplete=anon&&am==='in'?'current-password':'new-password';
  $('#pwEye').setAttribute('aria-label',t(f.pw.type==='password'?'pwShow':'pwHide'));
  $('#amLinks').hidden=!anon;$('#amForgot').hidden=am!=='in';$('#amSwitch').textContent=t(am==='in'?'toUp':'toIn');
}
function setAm(m){am=m;codeStep=false;$('#codeRow').hidden=true;const f=$('#aform');f.code.value='';$('#aerr').textContent='';accLabels()}
function openAcc(){
  const f=$('#aform');$('#aerr').textContent='';
  am='in';codeStep=false;$('#codeRow').hidden=true;f.code.value='';f.pw.value='';f.pw.type='password';$('#pwEye').setAttribute('aria-pressed','false');
  const signedIn=!live||me!=='anon';
  accLabels();$('#accDel').hidden=!prof;$('#accOut').hidden=!(live&&signedIn);
  f.ph.disabled=f.cc.disabled=live&&signedIn;
  f.n.value=prof?.n||'';f.cc.value=ccOf(prof);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=prof?.ph||'';f.city.value=prof?.city||'nkc';$('#asect').innerHTML=optS(f.city.value);if(prof?.sec)$('#asect').value=prof.sec;
  $('#ashow').value=ls.get('bwc_showph',true)?'1':'';$('#alang').value=lang;$('#aav').textContent=(prof?.n||'?').charAt(0);$('#aname').textContent=prof?.n||t('needAcc');
  $('#acount').textContent=t('myCount')(ads.filter(a=>a.by===me).length);$('#dlgAcc').showModal();
}
$('#amSwitch').addEventListener('click',()=>{setAm(am==='in'?'up':'in');$('#aform').pw.value=''});
$('#amForgot').addEventListener('click',()=>{setAm('reset');$('#aform').pw.value=''});
$('#pwEye').addEventListener('click',()=>{const i=$('#apw'),show=i.type==='password';i.type=show?'text':'password';$('#pwEye').setAttribute('aria-pressed',String(show));$('#pwEye').setAttribute('aria-label',t(show?'pwHide':'pwShow'))});
$('#tabAcc').addEventListener('click',openAcc);$('#accBtn').addEventListener('click',openAcc);
$('#acity').addEventListener('change',e=>{$('#asect').innerHTML=optS(e.target.value)});
$('#fcity').addEventListener('change',e=>{$('#fsect').innerHTML=optS(e.target.value)});
$('#alang').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();$('#aname').textContent=prof?.n||t('needAcc');$('#acount').textContent=t('myCount')(ads.filter(a=>a.by===me).length);$('#live').textContent=t(live?'live':'local');accLabels()});
$('#aform').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;const p={n:f.n.value.trim(),cc:f.cc.value,ph:normPh(f.cc.value,f.ph.value),city:f.city.value,sec:$('#asect').value};
  p.lang=lang;const er=$('#aerr');er.textContent='';
  const anon=live&&me==='anon';
  if(!p.n&&!anon){er.textContent=t('e_name');return}if(p.ph&&!okPh(p.cc,p.ph)){er.textContent=t('e_phone');return}
  const btn=$('#accSave');btn.disabled=true;let pwChanged=false;
  try{
    if(anon){
      if(!p.ph){er.textContent=t('phoneReq');return}
      const pw=f.pw.value;
      const welcome=(old,msg)=>{prof=old;if(old.lang&&old.lang!==lang){lang=old.lang;ls.set('bwc_lang',lang)}applyLang();backend.reloadInbox&&backend.reloadInbox();$('#dlgAcc').close();toast(t(msg));if(pending){pending=false;openPost()}if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}};
      const verified=()=>{codeStep=false;$('#codeRow').hidden=true;f.code.value='';f.pw.value='';f.ph.disabled=f.cc.disabled=true;$('#accOut').hidden=false;accLabels()};
      if(am==='in'){
        if(!pw){er.textContent=t('e_login');f.pw.focus();return}
        try{me=await backend.signInPassword(p.cc,p.ph,pw)}catch(x){er.textContent=t(x&&x.status===429?'e_limit':'e_login');return}
        let old=null;try{old=await backend.getProfile()}catch(x){}
        if(old){welcome(old,'welcomeBack');return}
        verified();er.textContent=t('e_name');f.n.focus();return
      }
      if(pw.length<6){er.textContent=t('e_pw');f.pw.focus();return}
      if(am==='up'&&!p.n){er.textContent=t('e_name');f.n.focus();return}
      if(!codeStep){try{await backend.sendCode(p.cc,p.ph)}catch(x){er.textContent=t(x&&x.status===429?'e_limit':'e_sms');return}
        codeStep=true;$('#codeRow').hidden=false;btn.textContent=t('verify');f.code.focus();toast(t('codeSent'));return}
      const code=String(f.code.value).replace(/\D/g,'');
      try{me=await backend.verifyCode(p.cc,p.ph,code)}catch(x){er.textContent=t('e_code');return}
      let pwOk=true;try{await backend.setPassword(pw)}catch(x){pwOk=false}
      let old=null;try{old=await backend.getProfile()}catch(x){}
      if(old){welcome(old,pwOk?(am==='reset'?'pwSaved':'welcomeBack'):'e_pwSet');return}
      const wasUp=am==='up';verified();
      if(!pwOk){er.textContent=t('e_pwSet');return}
      if(!wasUp||!p.n){er.textContent=t('e_name');f.n.focus();return}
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
  if(pendingChat){const id=pendingChat;pendingChat=null;startChat(id)}});
$('#accOut').addEventListener('click',async()=>{await backend.signOut();me='anon';prof=null;inbox=[];badge();applyLang();$('#dlgAcc').close();toast(t('signedOut'))});
$('#accDel').addEventListener('click',async()=>{if(live&&!confirm(t('delAcc')+' ?'))return;
  try{await backend.deleteAccount()}catch(x){toast(t('e_save'));return}
  prof=null;if(live){me='anon';inbox=[];badge()}
  applyLang();$('#dlgAcc').close();toast(t('accDel'))});
$('#dlgAcc').addEventListener('close',()=>{if(!prof){pending=false;pendingChat=null}});
$('#pmin').addEventListener('input',e=>{F.min=e.target.value;render()});
$('#pmax').addEventListener('input',e=>{F.max=e.target.value;render()});
$('#sort').addEventListener('change',e=>{F.sort=e.target.value;render()});
$('#cats').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;F.cat=F.cat===b.dataset.c?'':b.dataset.c;F.x='';fillX();F.view='';document.querySelectorAll('.cat').forEach(x=>x.classList.toggle('on',x.dataset.c===F.cat));render()});
$('#home').addEventListener('click',e=>{e.preventDefault();Object.assign(F,{q:'',cat:'',city:'',sect:'',x:'',min:'',max:'',view:'',seller:'',sellerN:''});$('#q').value='';$('#pmin').value='';$('#pmax').value='';applyLang()});
$('#favBtn').addEventListener('click',()=>{F.view=F.view==='fav'?'':'fav';render()});
$('#mineBtn').addEventListener('click',()=>{F.view=F.view==='mine'?'':'mine';render()});
$('#langBtn').addEventListener('change',e=>{lang=e.target.value;ls.set('bwc_lang',lang);applyLang();if($('#live').textContent)$('#live').textContent=t(live?'live':'local')});
$('#grid').addEventListener('click',e=>{const f=e.target.closest('[data-f]');if(f){e.stopPropagation();const id=f.dataset.f;favs.has(id)?favs.delete(id):favs.add(id);ls.set('bwc_favs',[...favs]);render();return}const a=e.target.closest('[data-id]');if(a)openAd(a.dataset.id)});
$('#grid').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.id)openAd(e.target.dataset.id)});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$('#adBody').addEventListener('scroll',e=>{const g=e.target;if(!g.classList||!g.classList.contains('gt'))return;const i=Math.round(Math.abs(g.scrollLeft)/g.clientWidth)+1;g.parentNode.querySelector('.gn').textContent=i+'/'+g.children.length},true);
$('#adBody').addEventListener('click',async e=>{const gb=e.target.closest('[data-g]');if(gb){const g=gb.parentNode.querySelector('.gt');g.scrollBy({left:(+gb.dataset.g)*(document.documentElement.dir==='rtl'?-1:1)*g.clientWidth,behavior:'smooth'});return}
  const ed=e.target.closest('[data-edit]');if(ed){$('#dlgAd').close();openPost(ads.find(x=>x.id===ed.dataset.edit));return}
  const rp=e.target.closest('[data-rep]');if(rp){$('#dlgAd').close();openRep(rp.dataset.rep);return}
  const ch=e.target.closest('[data-chat]');if(ch){$('#dlgAd').close();startChat(ch.dataset.chat);return}
  const ff=e.target.closest('[data-ff]');if(ff){const id=ff.dataset.ff;favs.has(id)?favs.delete(id):favs.add(id);ls.set('bwc_favs',[...favs]);ff.classList.toggle('liked',favs.has(id));render();return}
  const sn=e.target.closest('[data-num]');if(sn){sn.previousElementSibling.textContent=sn.dataset.num;sn.remove();return}
  const cp=e.target.closest('[data-copy]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.copy);toast(t('copied'))}catch(x){toast(cp.dataset.copy)}return}
  const s=e.target.closest('[data-seller]');if(s){F.seller=s.dataset.seller;F.sellerN=s.dataset.sn;$('#dlgAd').close();setView('seller');return}
  const b=e.target.closest('[data-del]');if(!b)return;const id=b.dataset.del;
  if(live&&!confirm(t('del')+' ?'))return;
  try{await backend.deleteAd(id);$('#dlgAd').close();toast(t('deleted'))}catch(err){toast(t('e_save'))}});
let editing=null;
function renderXF(c,v){v=v||{};$('#xf').innerHTML=(CATX[c]||[]).map(k=>{const d=XF[k],val=v[k]??'';return '<label><span>'+esc(nm(d))+'</span>'+(d.o?'<select name="x_'+k+'"><option value="">—</option>'+d.o.map(o=>'<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+esc(L3(o))+'</option>').join('')+'</select>':'<input name="x_'+k+'" type="number" inputmode="numeric" min="'+(d.min??0)+'"'+(d.max?' max="'+d.max+'"':'')+' value="'+esc(val)+'">')+'</label>'}).join('')}
$('#fcat').addEventListener('change',e=>{const old={};$('#xf').querySelectorAll('[name^=x_]').forEach(i=>old[i.name.slice(2)]=i.value);renderXF(e.target.value,old)});
function openPost(ad){if(!prof){pending=true;toast(t('needAcc'));openAcc();return}
  const f=$('#pform');$('#perr').textContent='';f.reset();editing=ad&&ad.by===me?ad:null;
  $('#postH').textContent=t(editing?'editT':'newad');$('#postSave').textContent=t(editing?'saveEd':'publish');
  const src=editing||prof;
  f.n.value=src.n||prof.n;f.cc.value=ccOf(src);f.ph.placeholder=PH[f.cc.value].ex;f.ph.value=src.ph||'';f.city.value=src.city||prof.city||'nkc';
  $('#fsect').innerHTML=optS(f.city.value);if(src.sec)$('#fsect').value=src.sec;
  const show=editing?!!editing.ph:ls.get('bwc_showph',true);$('#fsp').checked=show;$('#fsh').checked=!show;syncPh();
  if(editing){f.t.value=editing.t;f.c.value=editing.c;f.p.value=editing.p??'';f.neg.checked=!!editing.neg;f.d.value=editing.d||''}
  renderXF(f.c.value,editing&&editing.x);
  photos=editing?imgsOf(editing):[];drawThumbs();
  $('#dlgPost').showModal()}
function syncPh(){const on=$('#fsp').checked,tel=$('#pform').ph.closest('label');tel.hidden=!on}
$('#fsp').addEventListener('change',syncPh);$('#fsh').addEventListener('change',syncPh);
$('#postBtn').addEventListener('click',()=>openPost());$('#tabPost').addEventListener('click',()=>openPost());

let photos=[];
const shrink=f=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,640/Math.max(im.width,im.height));const cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(im.src);res(cv.toDataURL('image/jpeg',.62))};im.onerror=()=>{URL.revokeObjectURL(im.src);res(null)};im.src=URL.createObjectURL(f)});
function drawThumbs(){$('#thumbs').innerHTML=photos.map((s,i)=>'<div class="th"><img src="'+esc(s)+'" alt=""><button type="button" data-rm="'+i+'" aria-label="remove">×</button>'+(i===0?'<span>'+t('cover')+'</span>':'')+'</div>').join('')}
$('#thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;photos.splice(+b.dataset.rm,1);drawThumbs()});
$('#fphoto').addEventListener('change',async e=>{const fs=[...e.target.files];e.target.value='';if(photos.length+fs.length>5)toast(t('maxPh'));for(const f of fs.slice(0,5-photos.length)){const d=await shrink(f);if(d)photos.push(d)}drawThumbs()});
$('#pform').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.target);const er=$('#perr');
  const a={t:String(fd.get('t')).trim(),c:fd.get('c'),city:fd.get('city'),sec:fd.get('sec'),p:fd.get('p')===''?null:Math.max(0,Math.round(+fd.get('p'))),neg:fd.get('neg')?1:0,d:String(fd.get('d')).trim(),n:String(fd.get('n')).trim(),cc:String(fd.get('cc')||'222'),ph:normPh(String(fd.get('cc')||'222'),fd.get('ph')),by:me,ts:Date.now()};
  const x={};for(const k of CATX[a.c]||[]){const v=fd.get('x_'+k);if(v==null||v==='')continue;if(XF[k].n){const nv=Math.round(+v);if(!isFinite(nv)||nv<(XF[k].min??0)||(XF[k].max&&nv>XF[k].max)){er.textContent=t(k==='year'?'e_year':'e_save');return}x[k]=nv}else x[k]=String(v)}
  if(Object.keys(x).length)a.x=x;
  if(a.t.length<4){er.textContent=t('e_title');return}if(!a.n){er.textContent=t('e_name');return}if(!fd.get('sp'))a.ph='';else if(!okPh(a.cc,a.ph)){er.textContent=t('e_phone');return}
  const wasEd=editing;if(wasEd){a.ts=wasEd.ts;a.ed=Date.now()}
  const btn=e.target.querySelector('.pri');btn.disabled=true;
  try{await backend.saveAd(a,[...photos],wasEd?wasEd.id:null);
    e.target.reset();photos=[];drawThumbs();editing=null;$('#dlgPost').close();if(!wasEd)Object.assign(F,{view:'',cat:'',x:''});applyLang();toast(t(wasEd?'updated':'ok'))}
  catch(x){er.textContent=errT(x,'e_save')}finally{btn.disabled=false}});

let inbox=[],chatView=null,pendingChat=null,seen=ls.get('bwc_seen',{});
function chatList(){const m=new Map();
  for(const x of inbox){const c=m.get(x.chat)||{key:x.chat,ad:x.ad,adT:x.adT,w:x.w,wn:x.wn,msgs:[]};c.msgs.push(x);if(x.f!==me&&x.fn)c.wn=x.fn;m.set(x.chat,c)}
  return [...m.values()].map(c=>{c.msgs.sort((a,b)=>a.ts-b.ts);c.last=c.msgs[c.msgs.length-1];c.un=c.msgs.some(x=>x.f!==me&&x.ts>(seen[c.key]||0));return c}).sort((a,b)=>b.last.ts-a.last.ts)}
function badge(){const n=chatList().filter(c=>c.un).length;document.querySelectorAll('.badge').forEach(b=>{b.hidden=!n;b.textContent=n>9?'9+':n})}
const tm=ts=>{const d=new Date(ts),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString(LOCALE[lang]||'fr-FR',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString(LOCALE[lang]||'fr-FR',{day:'numeric',month:'short'})};
function renderChat(){const b=$('#chatBody');
  if(chatView==='list'){$('#chatBack').hidden=true;$('#chatForm').hidden=true;$('#chatH').textContent=t('msgs');
    if(!backend.hasChat){b.innerHTML='<p class="cnote">'+t('chatOff')+'</p>';return}
    const L=chatList();b.innerHTML=L.length?L.map(c=>'<button class="cl'+(c.un?' un':'')+'" data-k="'+esc(c.key)+'"><span class="ring"><span class="av">'+esc(String(c.wn||'?').trim().charAt(0))+'</span></span><span class="tx"><b>'+esc(c.wn)+'</b><small>'+esc(c.adT)+'</small><small dir="auto">'+(c.last.f===me?t('you')+': ':'')+esc(c.last.x)+'</small></span><span class="tm">'+esc(tm(c.last.ts))+'</span>'+(c.un?'<span class="dot"></span>':'')+'</button>').join(''):'<p class="cnote">'+t('noChats')+'</p>';return}
  const v=chatView;$('#chatBack').hidden=false;$('#chatForm').hidden=false;$('#chatH').textContent=v.wn||'';
  const a=ads.find(x=>x.id===v.ad);const M=inbox.filter(x=>x.chat===v.key).sort((x,y)=>x.ts-y.ts);
  b.innerHTML='<button class="adref" data-ad="'+esc(v.ad)+'">'+(a?pic(a):'')+'<span><small style="color:var(--mut)">'+t('about')+'</small><br><b>'+esc(v.adT)+'</b>'+(a?' · '+esc(price(a)):'')+'</span></button>'
    +'<p class="cnote" style="padding:4px 10px 10px">'+t('privNote')+'</p>'+(String(v.w).startsWith('demo-')?'<p class="cnote">'+t('demoChat')+'</p>':'')
    +M.map(x=>'<div dir="auto" class="bub '+(x.f===me?'me':'th')+'">'+esc(x.x)+'<small>'+esc(tm(x.ts))+'</small></div>').join('');
  if(M.length){seen[v.key]=M[M.length-1].ts;ls.set('bwc_seen',seen);badge()}
  b.scrollTop=b.scrollHeight}
function openInbox(){chatView='list';renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal()}
function startChat(id){const a=ads.find(x=>x.id===id);if(!a)return;
  if(!prof){pendingChat=id;toast(t('needAcc'));openAcc();return}
  if(!backend.hasChat){toast(t('chatOff'));return}
  const ex=inbox.find(m=>m.ad===a.id&&m.w===a.by);
  chatView={key:ex?ex.chat:null,w:a.by,wn:a.n,ad:a.id,adT:a.t};renderChat();if(!$('#dlgChat').open)$('#dlgChat').showModal();setTimeout(()=>$('#chatIn').focus(),50)}
$('#msgBtn').addEventListener('click',openInbox);$('#tabMsg').addEventListener('click',openInbox);
$('#chatBack').addEventListener('click',()=>{chatView='list';renderChat()});
$('#chatBody').addEventListener('click',e=>{const c=e.target.closest('[data-k]');if(c){const x=chatList().find(y=>y.key===c.dataset.k);if(x){chatView={key:x.key,w:x.w,wn:x.wn,ad:x.ad,adT:x.adT};renderChat()}return}
  const r=e.target.closest('[data-ad]');if(r&&ads.some(a=>a.id===r.dataset.ad)){$('#dlgChat').close();openAd(r.dataset.ad)}});
$('#chatForm').addEventListener('submit',async e=>{e.preventDefault();const inp=$('#chatIn');const x=inp.value.trim();const v=chatView;if(!x||!v||v==='list'||!backend.hasChat||!prof)return;
  inp.value='';
  try{v.key=await backend.sendMessage(v,x,prof.n);if(chatView===v)renderChat()}
  catch(err){inp.value=x;toast(errT(err,'e_send'))}});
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
