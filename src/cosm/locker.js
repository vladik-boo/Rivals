/* Locker tab (avatar look, weapon skins, emotes) and the Codes window. Registers itself as a UI extension (window.UIEXT,
   see src/ui/ui.js) so the menu code stays untouched. Previews are SVG drawn from the same box data the game renders. */
(function(){
'use strict';
if(typeof window==='undefined'||!window.COSM)return;
const C=window.COSM,I=window.I18N;
const EN={'lk.tab':'Locker','lk.avatar':'Avatar','lk.skins':'Weapon skins','lk.emotes':'Emotes','lk.codes':'Codes',
 'lk.shirt':'Shirt','lk.pants':'Pants','lk.shoes':'Shoes','lk.acc':'Accessory colour','lk.skin':'Skin','lk.hairC':'Hair colour','lk.hair':'Hair','lk.hat':'Headgear','lk.face':'Face','lk.back':'Back',
 'lk.team':'Team colour','lk.turn':'Turn around','lk.reset':'Reset look','lk.trying':'Trying on','lk.buy':'Buy','lk.equip':'Equip','lk.equipped':'Equipped','lk.codeonly':'Code only',
 'lk.all':'Use on all weapons','lk.weapon':'Weapon','lk.emotehint':'Press B in a match to play your emote. You see yourself from the outside while it plays.',
 'lk.teamhint':'In team matches your chest shows your team colour so everyone can tell sides apart. Sleeves, pants and accessories are always yours.',
 'lk.need':'Need {n} more',
 'h.short':'Short','h.buzz':'Buzz','h.long':'Long','h.mohawk':'Mohawk','h.spiky':'Spiky','h.bun':'Bun','h.bald':'Bald',
 'a.none':'None','a.cap':'Cap','a.headband':'Headband','a.beanie':'Beanie','a.antenna':'Antenna','a.headphones':'Headphones','a.helmet':'Helmet','a.tophat':'Top hat','a.horns':'Horns','a.halo':'Halo','a.crown':'Crown',
 'f.shades':'Shades','f.mustache':'Mustache','f.eyepatch':'Eyepatch','f.goggles':'Goggles','f.mask':'Bandana','f.visor':'Neon visor',
 'b.backpack':'Backpack','b.sword':'Sword','b.cape':'Cape','b.jetpack':'Jetpack','b.wings':'Wings',
 's.default':'Factory','s.carbon':'Carbon','s.crimson':'Crimson','s.ocean':'Ocean','s.arctic':'Arctic camo','s.woodland':'Woodland camo','s.desert':'Desert camo','s.toxic':'Toxic','s.neon':'Neon wave','s.gold':'Gold',
 's.glitch':'Glitch','s.mystery':'Mystery','s.legend':'Legendary','s.hidden':'404',
 'e.groove':'Groove','e.error':'Error 999',
 'rd.title':'Redeem a code','rd.ph':'Enter code','rd.go':'Redeem','rd.hint':'Codes give coins, skins and emotes. Each code works once per player.','rd.secret':'Psst… one code is hidden somewhere inside the game.',
 'rd.invalid':'That code doesn\'t exist.','rd.used':'You already redeemed this code.','rd.empty':'Type a code first.','rd.coins':'+{n} coins!','rd.item':'Unlocked: {name}','rd.count':'Codes redeemed: {n}','rd.close':'Close','rd.see':'Open Locker'};
const RU={'lk.tab':'Гардероб','lk.avatar':'Персонаж','lk.skins':'Скины оружия','lk.emotes':'Эмоции','lk.codes':'Коды',
 'lk.shirt':'Кофта','lk.pants':'Штаны','lk.shoes':'Обувь','lk.acc':'Цвет аксессуаров','lk.skin':'Кожа','lk.hairC':'Цвет волос','lk.hair':'Причёска','lk.hat':'Голова','lk.face':'Лицо','lk.back':'Спина',
 'lk.team':'Цвет команды','lk.turn':'Повернуть','lk.reset':'Сбросить образ','lk.trying':'Примерка','lk.buy':'Купить','lk.equip':'Надеть','lk.equipped':'Надето','lk.codeonly':'Только по коду',
 'lk.all':'На всё оружие','lk.weapon':'Оружие','lk.emotehint':'Нажмите B в матче, чтобы показать эмоцию. Пока она идёт, вы видите себя со стороны.',
 'lk.teamhint':'В командных матчах грудь окрашена в цвет команды, чтобы было видно, кто за кого. Рукава, штаны и аксессуары всегда ваши.',
 'lk.need':'Не хватает {n}',
 'h.short':'Короткая','h.buzz':'Ёжик','h.long':'Длинные','h.mohawk':'Ирокез','h.spiky':'Колючки','h.bun':'Пучок','h.bald':'Лысый',
 'a.none':'Нет','a.cap':'Кепка','a.headband':'Повязка','a.beanie':'Шапка','a.antenna':'Антенна','a.headphones':'Наушники','a.helmet':'Каска','a.tophat':'Цилиндр','a.horns':'Рога','a.halo':'Нимб','a.crown':'Корона',
 'f.shades':'Очки','f.mustache':'Усы','f.eyepatch':'Повязка на глаз','f.goggles':'Гогглы','f.mask':'Бандана','f.visor':'Неоновый визор',
 'b.backpack':'Рюкзак','b.sword':'Меч','b.cape':'Плащ','b.jetpack':'Джетпак','b.wings':'Крылья',
 's.default':'Заводской','s.carbon':'Карбон','s.crimson':'Багровый','s.ocean':'Океан','s.arctic':'Арктика','s.woodland':'Лесной камуфляж','s.desert':'Пустынный камуфляж','s.toxic':'Токсичный','s.neon':'Неоновая волна','s.gold':'Золото',
 's.glitch':'Глитч','s.mystery':'Тайна','s.legend':'Легендарный','s.hidden':'404',
 'e.groove':'Танец','e.error':'Ошибка 999',
 'rd.title':'Ввести код','rd.ph':'Введите код','rd.go':'Активировать','rd.hint':'Коды дают монеты, скины и эмоции. Каждый код работает один раз.','rd.secret':'Тсс… один код спрятан где-то в самой игре.',
 'rd.invalid':'Такого кода нет.','rd.used':'Вы уже активировали этот код.','rd.empty':'Сначала введите код.','rd.coins':'+{n} монет!','rd.item':'Открыто: {name}','rd.count':'Активировано кодов: {n}','rd.close':'Закрыть','rd.see':'В гардероб'};
if(I)I.add({en:EN,ru:RU});
const T=(k,v)=>I?I.t(k,v):String(EN[k]||k).replace(/\{(\w+)\}/g,(m,x)=>v&&v[x]!=null?v[x]:m);
const UI=()=>window.UI,E=()=>window.ECON;
const css=c=>`rgb(${c.map(v=>Math.round(v*255)).join(',')})`;
const hexc=h=>'#'+h.toString(16).padStart(6,'0');
const COIN='<svg viewBox="0 0 24 24" class="cn"><circle cx="12" cy="12" r="10" fill="#ffc93c"/><circle cx="12" cy="12" r="7" fill="none" stroke="#b8860b" stroke-width="1.6"/><path d="M12 7.5v9M9.8 9.5h3.4a1.5 1.5 0 010 3h-2.4a1.5 1.5 0 000 3h3.4" stroke="#8a5a00" stroke-width="1.5" fill="none"/></svg>';
const GIFT='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 10h18v4H3zM4 14h16v8H4z" opacity=".85"/><path d="M11 10h2v12h-2z" fill="#1a1a1a" opacity=".35"/><path d="M12 10c-2-4-7-5-7-2s4 2 7 2zm0 0c2-4 7-5 7-2s-4 2-7 2z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const LOCK='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 10V7a5 5 0 0110 0v3h1v11H6V10zm2 0h6V7a3 3 0 00-6 0z"/></svg>';
let sub='avatar',tryOn={},turned=false,wsel=null,flash='';

/* ---- avatar SVG (front or back view), from the same boxes the renderer uses ---- */
function avatarSVG(look,back,small){
 const cz=C.colors(look,[.23,.51,.96],true),hip=.82,R=[],dk=[.12,.12,.14];
 const box=(x,y,z,sx,sy,sz,c,e)=>R.push({x,y,z,sx,sy,sz,c,e});
 for(const s of[-1,1]){box(s*.15,.45,0,.21,.74,.23,cz.pants);box(s*.15,.05,-.06,.2,.1,.3,cz.shoe)}
 box(0,hip+.04,0,.64,.12,.36,dk);box(0,hip+.33,0,.62,.58,.34,cz.torso);
 for(const s of[-1,1]){box(s*.39,hip+.31,0,.15,.56,.15,cz.arm);box(s*.39,hip+.0,0,.1,.1,.1,cz.skin)}
 box(0,hip+.88,0,.42,.42,.42,cz.skin);for(const s of[-1,1])box(s*.09,hip+.91,-.212,.07,.1,.02,dk);
 for(const b of C.boxes(look,cz)){const o=b.f==='head'?hip+.88:hip,q=b.b;box(q[0],o+q[1],q[2],q[3],q[4],q[5],b.c,b.e)}
 const sg=back?1:-1;// screen x = -x from the front, +x from the back
 R.sort((a,b)=>back?(a.z-a.sz/2)-(b.z-b.sz/2):(b.z+b.sz/2)-(a.z+a.sz/2));
 const S=100,W=small?140:220,H=small?150:260,ox=W/2,oy=H-(small?6:12),k=small?.62:1;
 let s=`<svg viewBox="0 0 ${W} ${H}" class="av">`;
 s+=`<ellipse cx="${ox}" cy="${oy}" rx="${46*k}" ry="${8*k}" fill="rgba(0,0,0,.35)"/>`;
 for(const r of R){const x=ox+(sg*r.x-r.sx/2)*S*k,y=oy-(r.y+r.sy/2)*S*k,w=r.sx*S*k,h=r.sy*S*k;
  s+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2,w/4).toFixed(1)}" fill="${css(r.c)}" stroke="rgba(0,0,0,.28)" stroke-width="1"${r.e?' class="glow" style="color:'+css(r.c)+'"':''}/>`;
  if(h>10&&w>10)s+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.min(h*.18,6).toFixed(1)}" fill="rgba(255,255,255,.14)" pointer-events="none"/>`}
 return s+'</svg>'}
/* ---- weapon side view with a skin ---- */
function gunSVG(w,skin,big){const gm=C.gm&&C.gm[w];if(!gm)return'';const acc=C.hex(C.ac&&C.ac[w]||0xffffff),t=1.3;
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const P=gm.map((p,i)=>{const kc=C.gunCol(skin,i,p[6],acc,t);const a=-p[2]-p[5]/2,b=-p[2]+p[5]/2,c=p[1]-p[4]/2,d=p[1]+p[4]/2;x0=Math.min(x0,a);x1=Math.max(x1,b);y0=Math.min(y0,c);y1=Math.max(y1,d);return{a,b,c,d,x:p[0],c0:kc[0],e:kc[1]}});
 P.sort((p,q)=>p.x-q.x);const Wd=x1-x0,Hd=y1-y0,sc=Math.min((big?260:120)/Wd,(big?110:54)/Hd),W=Wd*sc+8,H=Hd*sc+8;
 let s=`<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" class="gun fx-${(C.SKINS[skin]||{}).fx||'none'}">`;
 for(const p of P)s+=`<rect x="${(4+(p.a-x0)*sc).toFixed(1)}" y="${(4+(y1-p.d)*sc).toFixed(1)}" width="${Math.max(1,(p.b-p.a)*sc).toFixed(1)}" height="${Math.max(1,(p.d-p.c)*sc).toFixed(1)}" fill="${css(p.c0)}"${p.e?' class="glow" style="color:'+css(p.c0)+'"':''}/>`;
 return s+'</svg>'}

const nameOf=(slot,id)=>T((slot==='hair'?'h.':slot==='hat'?'a.':slot==='face'?(id==='none'?'a.':'f.'):(id==='none'?'a.':'b.'))+id);
const owned=id=>C.owns(id);
function priceTag(id){const p=C.price(id),e=E(),poor=!e||e.coins<p;return `<button class="btn buy${poor?' poor':''}" data-cbuy="${id}" ${poor?'disabled':''}>${COIN}${p}${poor&&e?`<small>${T('lk.need',{n:p-e.coins})}</small>`:''}</button>`}
function swatches(k,list){const cur=C.look[k];return `<div class="sw">${list.map((h,i)=>h==null?`<button class="sq team${cur===i?' on':''}" data-clook="${k}" data-v="${i}" title="${T('lk.team')}"><i></i></button>`:`<button class="sq${cur===i?' on':''}" data-clook="${k}" data-v="${i}" style="background:${hexc(h)}"></button>`).join('')}</div>`}
function itemRow(slot){const D=C.SLOTS[slot],cur=C.look[slot],tr=tryOn[slot];
 return `<div class="items">${Object.keys(D).map(id=>{const full=slot+':'+id,own=owned(full),on=cur===id,tryc=tr===id&&!own;
  const lk=Object.assign(C.look,{[slot]:id});return `<button class="it${on?' on':''}${own?'':' lock'}${tryc?' try':''}" data-citem="${slot}" data-v="${id}">${slot==='hair'||slot==='hat'||slot==='face'?headSVG(lk):avatarSVG(lk,true,true)}<b>${nameOf(slot,id)}</b>${own?'':`<em>${COIN}${C.price(full)}</em>`}</button>`}).join('')}</div>`}
function headSVG(look){// just the head, bigger
 const cz=C.colors(look,[.23,.51,.96],true),R=[{x:0,y:0,z:0,sx:.42,sy:.42,sz:.42,c:cz.skin},{x:.09,y:.03,z:-.212,sx:.07,sy:.1,sz:.02,c:[.12,.12,.14]},{x:-.09,y:.03,z:-.212,sx:.07,sy:.1,sz:.02,c:[.12,.12,.14]},{x:0,y:-.3,z:0,sx:.5,sy:.18,sz:.3,c:cz.torso}];
 for(const b of C.boxes(look,cz))if(b.f==='head'){const q=b.b;R.push({x:q[0],y:q[1],z:q[2],sx:q[3],sy:q[4],sz:q[5],c:b.c,e:b.e})}
 R.sort((a,b)=>(b.z+b.sz/2)-(a.z+a.sz/2));const S=110,ox=50,oy=58;let s='<svg viewBox="0 0 100 100" class="av">';
 for(const r of R)s+=`<rect x="${(ox+(-r.x-r.sx/2)*S).toFixed(1)}" y="${(oy-(r.y+r.sy/2)*S).toFixed(1)}" width="${(r.sx*S).toFixed(1)}" height="${(r.sy*S).toFixed(1)}" rx="1.5" fill="${css(r.c)}" stroke="rgba(0,0,0,.28)"${r.e?' class="glow" style="color:'+css(r.c)+'"':''}/>`;
 return s+'</svg>'}

function avatarHTML(){const look=Object.assign(C.look,tryOn),tk=Object.keys(tryOn).find(k=>!owned(k+':'+tryOn[k]));
 return `<div class="lk-av"><div class="stage">${avatarSVG(look,turned)}
  ${tk?`<div class="tryon"><span>${T('lk.trying')}: <b>${nameOf(tk,tryOn[tk])}</b></span>${priceTag(tk+':'+tryOn[tk])}</div>`:''}
  <div class="row2"><button class="btn" data-cturn="1">↻ ${T('lk.turn')}</button><button class="btn" data-creset="1">${T('lk.reset')}</button></div>
  <div class="hint">${T('lk.teamhint')}</div></div>
 <div class="opts">
  <div class="sec"><h3>${T('lk.shirt')}</h3>${swatches('shirt',C.COLORS)}</div>
  <div class="sec"><h3>${T('lk.pants')}</h3>${swatches('pants',C.COLORS)}</div>
  <div class="sec"><h3>${T('lk.shoes')}</h3>${swatches('shoes',C.COLORS)}</div>
  <div class="sec"><h3>${T('lk.skin')}</h3>${swatches('skin',C.SKIN)}</div>
  <div class="sec"><h3>${T('lk.hair')}</h3>${itemRow('hair')}${swatches('hairC',C.HAIRC)}</div>
  <div class="sec"><h3>${T('lk.hat')}</h3>${itemRow('hat')}</div>
  <div class="sec"><h3>${T('lk.face')}</h3>${itemRow('face')}</div>
  <div class="sec"><h3>${T('lk.back')}</h3>${itemRow('back')}</div>
  <div class="sec"><h3>${T('lk.acc')}</h3>${swatches('acc',C.COLORS)}</div>
 </div></div>`}
function weapons(){const L=UI()&&UI().getLoadout?UI().getLoadout():{},list=(C.weapons||Object.keys(C.gm||{})).filter(w=>!E()||E().owns(w));
 const first=[L.primary,L.secondary,L.melee].filter(w=>w&&list.includes(w));return[...first,...list.filter(w=>!first.includes(w))]}
function skinsHTML(){const ws=weapons();if(!wsel||!ws.includes(wsel))wsel=ws[0];const cur=C.skinOf(wsel);
 const card=s=>{const d=C.SKINS[s],id='skin:'+s,own=owned(id),on=cur===s;
  return `<div class="card sk${on?' on':''}${own?'':' lock'}${d.code?' code':''}" data-cskin="${s}">${gunSVG(wsel,s)}<b>${T('s.'+s)}</b>
   <div class="act">${own?(on?`<button class="btn eq" disabled>${T('lk.equipped')}</button>`:`<button class="btn" data-cskin="${s}">${T('lk.equip')}</button>`):d.code?`<span class="co">${LOCK}${T('lk.codeonly')}</span>`:priceTag(id)}</div></div>`};
 return `<div class="lk-sk"><div class="wsel">${ws.map(w=>`<button class="${w===wsel?'on':''}" data-cw="${w}">${T('w.'+w)}</button>`).join('')}</div>
  <div class="big">${gunSVG(wsel,cur,true)}<div><b>${T('w.'+wsel)}</b><span>${T('s.'+cur)}</span>${cur!=='default'?`<button class="btn" data-call="${cur}">${T('lk.all')}</button>`:''}</div></div>
  <div class="row">${Object.keys(C.SKINS).sort((a,b)=>(owned('skin:'+b)-owned('skin:'+a))||((C.SKINS[a].code?1e4:C.SKINS[a].p)-(C.SKINS[b].code?1e4:C.SKINS[b].p))).map(card).join('')}</div></div>`}
function emotesHTML(){const cur=C.emote;return `<div class="lk-em"><div class="hint">${T('lk.emotehint')}</div><div class="row">${Object.keys(C.EMOTES).map(id=>{const own=owned('emote:'+id),d=C.EMOTES[id];
 return `<div class="card em${cur===id?' on':''}${own?'':' lock'}"><i class="emi ${id}">${id==='error'?'ERR<br>999':'♪'}</i><b>${T('e.'+id)}</b><div class="act">${own?(cur===id?`<button class="btn eq" disabled>${T('lk.equipped')}</button>`:`<button class="btn" data-cemote="${id}">${T('lk.equip')}</button>`):d.code?`<span class="co">${LOCK}${T('lk.codeonly')}</span>`:priceTag('emote:'+id)}</div></div>`}).join('')}</div></div>`}
function lockerHTML(){return `<div class="col locker"><div class="seg lsub">${['avatar','skins','emotes'].map(s=>`<button class="${s===sub?'on':''}" data-csub="${s}">${T('lk.'+s)}</button>`).join('')}<button data-codes="1">${GIFT}${T('lk.codes')}</button></div>
 ${sub==='avatar'?avatarHTML():sub==='skins'?skinsHTML():emotesHTML()}</div>`}
const refresh=()=>UI()&&UI().refresh();

function click(b){const d=b.dataset;
 if(d.codes){openCodes();return true}
 if(d.csub){sub=d.csub;tryOn={};refresh();return true}
 if(d.clook){C.setLook(d.clook,+d.v);refresh();return true}
 if(d.citem){const id=d.citem+':'+d.v;if(owned(id)){delete tryOn[d.citem];C.setLook(d.citem,d.v)}else{for(const k in tryOn)if(!owned(k+':'+tryOn[k]))delete tryOn[k];tryOn[d.citem]=d.v}if(d.citem==='back'&&d.v!=='none')turned=true;else if(d.citem!=='back')turned=false;refresh();return true}
 if(d.cbuy){const r=C.buy(d.cbuy);if(r.ok){const[k,v]=d.cbuy.split(':');if(k==='skin')C.equipSkin(wsel,v);else if(k==='emote')C.setEmote(v);else{C.setLook(k,v);delete tryOn[k]}}refresh();return true}
 if(d.cturn){turned=!turned;refresh();return true}
 if(d.creset){tryOn={};C.resetLook();refresh();return true}
 if(d.cw){wsel=d.cw;refresh();return true}
 if(d.call){C.equipSkin(wsel,d.call,weapons());refresh();return true}
 if(d.cskin){if(owned('skin:'+d.cskin))C.equipSkin(wsel,d.cskin);refresh();return true}
 if(d.cemote){C.setEmote(d.cemote);refresh();return true}
 return false}

/* ---- Codes window ---- */
let modal=null;
function openCodes(msg){if(!modal){modal=document.createElement('div');modal.id='codes';document.body.appendChild(modal);
  modal.addEventListener('mousedown',e=>e.stopPropagation());
  modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-rclose]'))return closeCodes();if(e.target.closest('[data-rgo]'))return submit();if(e.target.closest('[data-rsee]')){closeCodes();sub='skins';UI()&&UI().setTab('locker')}});
  modal.addEventListener('keydown',e=>{if(e.key==='Enter')submit();if(e.key==='Escape')closeCodes();e.stopPropagation()})}
 flash=msg||'';drawCodes();modal.classList.add('on');const i=modal.querySelector('input');if(i)setTimeout(()=>i.focus(),30)}
function closeCodes(){if(modal)modal.classList.remove('on')}
function drawCodes(){if(!modal)return;const v=modal.querySelector('input'),val=v?v.value:'';
 modal.innerHTML=`<div class="box"><button class="x" data-rclose="1" aria-label="${T('rd.close')}">×</button><div class="gift">${GIFT}</div><h2>${T('rd.title')}</h2>
 <div class="in"><input maxlength="24" placeholder="${T('rd.ph')}" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${val.replace(/"/g,'')}"><button class="go" data-rgo="1">${T('rd.go')}</button></div>
 <div class="msg">${flash}</div><p>${T('rd.hint')}</p><p class="sec">${T('rd.secret')}</p><small>${T('rd.count',{n:C.redeemed()})}</small></div>`}
function submit(){const i=modal.querySelector('input'),r=C.redeem(i.value);
 if(!r.ok){flash=`<span class="bad">${T('rd.'+r.reason)}</span>`;drawCodes();const b=modal.querySelector('.box');b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');return}
 const nm=r.skin?T('s.'+r.skin):r.emote?T('e.'+r.emote):'';i.value='';
 flash=`<span class="ok">${r.coins?COIN+T('rd.coins',{n:r.coins}):T('rd.item',{name:nm})}</span>${r.skin?`<div class="prev">${gunSVG('ar',r.skin,true)}</div><button class="btn" data-rsee="1">${T('rd.see')}</button>`:''}`;
 if(r.skin){wsel='ar';C.equipSkin('ar',r.skin)}drawCodes();refresh()}
if(I)I.on('change',()=>{if(modal&&modal.classList.contains('on'))drawCodes()});
C.on('change',()=>{});
C.open=openCodes;C.close=closeCodes;C.avatarSVG=avatarSVG;C.gunSVG=gunSVG;

(window.UIEXT=window.UIEXT||[]).push({tab:'locker',label:()=>T('lk.tab'),html:lockerHTML,click,
 top:()=>`<button class="codesbtn" data-codes="1" title="${T('rd.title')}">${GIFT}<span>${T('lk.codes')}</span></button>`});
})();
