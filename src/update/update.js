// UPDATER — version info, update banner, release notes, "what's new" after an update.
// The build defines BUILD = {version, build, date, releases:[{version,date,notes:{en:[],ru:[]}}]}
// and publishes the same object as version.json next to index.html. A running game polls
// version.json; when its build id differs, a banner at the top offers the release notes and an
// Update button (reload with a cache-busting query). Opened from file:// the check is skipped.
// Language: I18N.lang (i18n module) if present, else localStorage 'versus.lang', else browser.
var UPDATER=(()=>{
 const B=typeof BUILD!=='undefined'?BUILD:{version:'0.0.0',build:'dev',date:'',releases:[]};
 const STR={
  en:{avail:'Update available · v{v}',build:'New build available',notes:"What's new",update:'Update',later:'Later',updated:'Updated to v{v}',
   title:'Release notes',isnew:'new',cur:'current',close:'Close',fixes:'Fixes and improvements',ready:'v{v} is ready',latest:'You have the latest version'},
  ru:{avail:'Доступно обновление · v{v}',build:'Доступна новая сборка',notes:'Что нового',update:'Обновить',later:'Позже',updated:'Игра обновлена до v{v}',
   title:'Список изменений',isnew:'новое',cur:'текущая',close:'Закрыть',fixes:'Исправления и улучшения',ready:'Готова версия v{v}',latest:'У вас последняя версия'}};
 const I=()=>typeof I18N!=='undefined'?I18N:null;
 if(I()&&I().add){const d={};for(const l in STR){d[l]={};for(const k in STR[l])d[l]['upd.'+k]=STR[l][k]}try{I().add(d)}catch(e){}}
 const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
 const lang=()=>{const i=I();let l=i&&i.lang||ls.get('versus.lang')||(navigator.language||'en');l=String(l).slice(0,2).toLowerCase();return STR[l]?l:'en'};
 const t=(k,v={})=>(STR[lang()][k]||STR.en[k]).replace(/\{(\w+)\}/g,(_,n)=>v[n]!=null?v[n]:'');
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const cmp=(a,b)=>{const p=v=>String(v).split('-')[0].split('.').map(Number);const x=p(a),y=p(b);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0};
 const canCheck=typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
 let remote=null,dismissed=null,root,bar,modal,toast,tag,lastCheck=0,modalMode=null;

 // ---------- DOM ----------
 const h=(tagName,cls,html)=>{const e=document.createElement(tagName);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
 function mount(){
  if(root||!document.body)return;
  root=h('div');root.id='upd';
  // Keep clicks on our UI away from the game (pointer lock, firing).
  for(const ev of ['mousedown','mouseup','click','pointerdown','wheel'])root.addEventListener(ev,e=>e.stopPropagation());
  bar=h('div','u-bar');toast=h('div','u-toast');tag=h('button','u-tag');modal=h('div','u-modal');
  root.append(bar,toast,tag,modal);document.body.appendChild(root);
  tag.onclick=()=>showNotes();
  modal.onclick=e=>{if(e.target===modal)closeNotes()};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('on')){e.stopPropagation();e.preventDefault();closeNotes()}},true);
  render();
 }
 function render(){
  if(!root)return;
  tag.textContent=`VERSUS v${B.version} · ${t('notes')}`;
  const r=remote&&remote.build!==B.build&&dismissed!==remote.build?remote:null;
  if(r){
   const newer=cmp(r.version,B.version)>0;
   bar.innerHTML=`<span class="u-dot"></span><b class="u-open">${esc(newer?t('avail',{v:r.version}):t('build'))}</b>`+
    `<button class="u-open u-ghost">${esc(t('notes'))}</button><button class="u-go">${esc(t('update'))}</button><button class="u-x" title="${esc(t('later'))}">×</button>`;
   bar.querySelectorAll('.u-open').forEach(b=>b.onclick=()=>showNotes('update'));
   bar.querySelector('.u-go').onclick=apply;bar.querySelector('.u-x').onclick=dismiss;
   bar.classList.add('on')}
  else bar.classList.remove('on');
  if(modal.classList.contains('on'))fillNotes();
  if(toast.classList.contains('on'))fillToast();
 }

 // ---------- release notes ----------
 let since=null; // version the "new" marks are relative to
 function releases(){const m=new Map();for(const r of [...(remote&&remote.releases||[]),...(B.releases||[])])if(!m.has(r.version))m.set(r.version,r);return [...m.values()].sort((a,b)=>cmp(b.version,a.version))}
 function fillNotes(){
  const L=lang(),upd=modalMode==='update'&&remote&&remote.build!==B.build,ref=upd?B.version:since;
  const top=upd?remote.version:B.version;
  let html=`<div class="u-pn"><button class="u-x">×</button><h2>${esc(t('title'))}</h2>`;
  if(upd)html+=`<p class="u-sub">${esc(t('ready',{v:remote.version}))}</p>`;
  if(upd&&!(cmp(remote.version,B.version)>0))html+=`<p class="u-fix">• ${esc(t('fixes'))}</p>`;
  html+='<div class="u-list">';
  for(const r of releases()){
   if(cmp(r.version,top)>0)continue;
   const isNew=ref&&cmp(r.version,ref)>0,isCur=r.version===B.version;
   const items=(r.notes&&(r.notes[L]||r.notes.en))||[];
   html+=`<section class="${isNew?'new':''}"><h3>v${esc(r.version)}${r.date?` <small>${esc(r.date)}</small>`:''}${isNew?` <em>${esc(t('isnew'))}</em>`:''}${isCur?` <i>${esc(t('cur'))}</i>`:''}</h3><ul>${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`}
  html+='</div><div class="u-btns">';
  if(upd)html+=`<button class="u-go">${esc(t('update'))}</button>`;
  html+=`<button class="u-ghost u-close">${esc(upd?t('later'):t('close'))}</button></div></div>`;
  modal.innerHTML=html;
  modal.querySelectorAll('.u-x,.u-close').forEach(b=>b.onclick=closeNotes);
  const go=modal.querySelector('.u-go');if(go)go.onclick=apply;
 }
 function showNotes(mode){mount();modalMode=mode||null;if(document.exitPointerLock&&document.pointerLockElement)document.exitPointerLock();fillNotes();modal.classList.add('on');hideToast()}
 function closeNotes(){modal&&modal.classList.remove('on')}

 // ---------- after an update ----------
 function fillToast(){toast.innerHTML=`<b>${esc(t('updated',{v:B.version}))}</b><button class="u-go">${esc(t('notes'))}</button><button class="u-x">×</button>`;
  toast.querySelector('.u-go').onclick=()=>showNotes();toast.querySelector('.u-x').onclick=hideToast}
 function hideToast(){toast&&toast.classList.remove('on')}
 function afterUpdate(){
  let seen=null;try{seen=JSON.parse(ls.get('versus.seen')||'null')}catch(e){}
  ls.set('versus.seen',JSON.stringify({version:B.version,build:B.build}));
  try{const u=new URL(location.href);if(u.searchParams.has('v')){u.searchParams.delete('v');history.replaceState(null,'',u.pathname+u.search+u.hash)}}catch(e){}
  if(seen&&seen.build&&seen.build!==B.build){since=cmp(B.version,seen.version)>0?seen.version:null;mount();fillToast();toast.classList.add('on');setTimeout(hideToast,20000)}
 }

 // ---------- check & apply ----------
 async function check(url){
  if(!canCheck&&!url)return null;lastCheck=Date.now();
  try{const res=await fetch(url||('version.json?t='+Date.now()),{cache:'no-store'});if(!res.ok)return null;
   const j=await res.json();if(!j||typeof j.version!=='string'||typeof j.build!=='string')return null;
   if(cmp(j.version,B.version)<0)return null; // never offer a downgrade
   remote=j;render();return j}
  catch(e){return null}
 }
 function apply(){
  const r=remote;if(!r)return;
  try{const u=new URL(location.href);u.searchParams.set('v',r.build);location.replace(u.toString())}catch(e){location.reload()}
 }
 function dismiss(){if(remote)dismissed=remote.build;render()}

 // ---------- boot ----------
 function tick(){ // version tag only while a menu is open
  if(!tag)return;const ui=typeof UI!=='undefined'?UI:null;
  const menu=!document.pointerLockElement&&(ui&&ui.screen?ui.screen!=='none':!!document.querySelector('#menu.on,#menu:not([hidden])'));
  tag.classList.toggle('on',!!menu);root.classList.toggle('play',!menu)}
 function boot(){
  mount();afterUpdate();setInterval(tick,500);tick();
  const I18=I();if(I18&&I18.on)I18.on('change',render);addEventListener('langchange',render);addEventListener('storage',e=>{if(e.key==='versus.lang')render()});
  if(canCheck){setTimeout(check,3000);setInterval(check,10*60e3);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>60e3)check()})}
 }
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else setTimeout(boot,0)}
 return{get version(){return B.version},get build(){return B.build},info:B,get remote(){return remote},check,apply,dismiss,showNotes,closeNotes,cmp,lang,t,render};
})();
if(typeof module!=='undefined')module.exports=UPDATER;
