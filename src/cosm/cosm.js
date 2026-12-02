/* Cosmetics: avatar look, weapon skins, emotes and redeem codes. Plain script, global COSM.
   State in localStorage 'versus.cosm'. Coins come from window.ECON (src/econ). Core draws the look (src/core/087-cosm.js),
   the Locker tab and the Codes window live in locker.js. All ids are append-only (they travel over the network). */
(function(){
'use strict';
const KEY='versus.cosm';
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
// ---- palettes (index 0 of COLORS = "team colour") ----
const COLORS=[null,0xe5484d,0xf2853a,0xf5c542,0x8fd14f,0x2fa86b,0x1fb5a8,0x35c2f0,0x3b6fe0,0x8456e0,0xd45bc4,0xf28bb0,0xf2f2f2,0x8a8f99,0x3a3d45,0x1b1c21,0x8a5a32,0xc9a26b];
const SKIN=[0xf1c9a5,0xffdbac,0xe0ac69,0xc68642,0x8d5524,0x5c3a1e,0x9be37a,0x8fb8ff];
const HAIRC=[0x2b1d14,0x5a3a1e,0xd9a441,0x1d1d1d,0xb23a1a,0xe8e2d4,0x3b6fe0,0xd45bc4,0x4fd18a];
// ---- avatar parts: boxes [x,y,z,sx,sy,sz,colour] in the head frame (head is a 0.42 cube at the origin, face = -Z)
// or the body frame (hip at the origin, torso spans y .04..0.62, back = +Z). colour: hex, or 'acc' (accessory colour),
// 'hair', 'shirt', 'glow' (accessory colour, emissive), 'gold'.
const HAIR={
 short:{p:0,b:[[0,.2,.02,.45,.1,.45,'hair']]},
 buzz:{p:0,b:[[0,.2,0,.43,.035,.43,'hair']]},
 long:{p:0,b:[[0,.2,.02,.45,.1,.45,'hair'],[0,-.02,.2,.45,.42,.08,'hair'],[.215,.04,.07,.04,.3,.3,'hair'],[-.215,.04,.07,.04,.3,.3,'hair']]},
 mohawk:{p:0,b:[[0,.2,0,.43,.03,.43,'hair'],[0,.28,.04,.08,.16,.42,'hair']]},
 spiky:{p:0,b:[[0,.2,.02,.45,.1,.45,'hair'],[-.12,.28,-.08,.09,.1,.09,'hair'],[.1,.3,-.06,.09,.12,.09,'hair'],[0,.31,.06,.1,.13,.1,'hair'],[-.12,.28,.12,.09,.1,.09,'hair'],[.12,.28,.13,.09,.1,.09,'hair']]},
 bun:{p:0,b:[[0,.2,.02,.45,.1,.45,'hair'],[0,.2,.27,.17,.17,.12,'hair']]},
 bald:{p:0,b:[]},
};
const HATS={
 none:{p:0,b:[]},
 cap:{p:0,b:[[0,.25,.01,.47,.11,.47,'acc'],[0,.215,-.3,.41,.03,.2,'acc'],[0,.31,.01,.06,.02,.06,0xffffff]]},
 headband:{p:100,b:[[0,.13,0,.46,.06,.46,'acc'],[.08,.1,.24,.06,.12,.04,'acc']]},
 beanie:{p:150,hide:1,b:[[0,.27,0,.47,.17,.47,'acc'],[0,.19,0,.48,.05,.48,0xf2f2f2],[0,.38,0,.12,.07,.12,0xf2f2f2]]},
 antenna:{p:150,b:[[0,.35,0,.03,.26,.03,0x8a8f99],[0,.5,0,.08,.08,.08,'glow']]},
 headphones:{p:250,b:[[0,.25,0,.48,.045,.1,0x222428],[.24,.03,0,.07,.17,.15,'acc'],[-.24,.03,0,.07,.17,.15,'acc']]},
 helmet:{p:300,hide:1,b:[[0,.25,0,.5,.14,.5,0x4a5a3a],[0,.18,0,.52,.05,.52,0x3a4a2e],[0,.25,-.255,.18,.06,.02,'acc']]},
 tophat:{p:400,hide:1,b:[[0,.22,0,.54,.03,.54,0x1a1a1e],[0,.39,0,.34,.3,.34,0x1a1a1e],[0,.27,0,.35,.06,.35,'acc']]},
 horns:{p:500,b:[[.17,.29,-.02,.08,.14,.08,0xeee6d0],[-.17,.29,-.02,.08,.14,.08,0xeee6d0],[.21,.39,-.05,.05,.1,.05,0xeee6d0],[-.21,.39,-.05,.05,.1,.05,0xeee6d0]]},
 halo:{p:900,b:[[0,.43,-.17,.38,.03,.04,'glow'],[0,.43,.17,.38,.03,.04,'glow'],[.17,.43,0,.04,.03,.38,'glow'],[-.17,.43,0,.04,.03,.38,'glow']]},
 crown:{p:1200,b:[[0,.27,0,.46,.08,.46,'gold'],[.19,.34,.19,.07,.08,.07,'gold'],[-.19,.34,.19,.07,.08,.07,'gold'],[.19,.34,-.19,.07,.08,.07,'gold'],[-.19,.34,-.19,.07,.08,.07,'gold'],[0,.35,-.21,.07,.1,.04,'gold'],[0,.27,-.235,.08,.05,.02,'glow']]},
};
const FACES={
 none:{p:0,b:[]},
 shades:{p:0,b:[[0,.04,-.224,.42,.075,.02,0x111216],[0,.07,0,.44,.02,.44,0x111216]]},
 mustache:{p:0,b:[[0,-.065,-.222,.17,.045,.02,'hair']]},
 eyepatch:{p:150,b:[[.09,.03,-.224,.11,.12,.02,0x111216],[0,.09,0,.44,.02,.44,0x111216]]},
 goggles:{p:200,b:[[0,.07,0,.45,.05,.45,0x2a2c33],[.09,.05,-.235,.14,.11,.03,'acc'],[-.09,.05,-.235,.14,.11,.03,'acc']]},
 mask:{p:250,b:[[0,-.09,-.224,.44,.17,.03,'acc'],[0,-.09,0,.44,.17,.44,'acc']]},
 visor:{p:300,b:[[0,.04,-.226,.45,.09,.03,'glow'],[.22,.04,-.1,.02,.09,.25,0x2a2c33],[-.22,.04,-.1,.02,.09,.25,0x2a2c33]]},
};
const BACKS={
 none:{p:0,b:[]},
 backpack:{p:200,b:[[0,.34,.26,.42,.44,.18,'acc'],[0,.2,.36,.32,.16,.04,0x2a2c33],[.15,.5,.1,.05,.12,.05,0x2a2c33],[-.15,.5,.1,.05,.12,.05,0x2a2c33]]},
 sword:{p:400,b:[[.13,.32,.21,.07,.62,.03,0xc8d0da],[.13,.66,.21,.22,.05,.07,0x6a4a2a],[.13,.76,.21,.05,.16,.05,0x3a2a1a],[.13,.86,.21,.08,.05,.08,'gold']]},
 cape:{p:500,b:[[0,.58,.19,.6,.06,.05,'acc'],[0,.18,.2,.58,.78,.03,'acc']]},
 jetpack:{p:700,b:[[.11,.36,.27,.15,.44,.17,0x9aa0a8],[-.11,.36,.27,.15,.44,.17,0x9aa0a8],[.11,.11,.27,.11,.07,.11,0x2a2c33],[-.11,.11,.27,.11,.07,.11,0x2a2c33],[.11,.03,.27,.07,.09,.07,'glow'],[-.11,.03,.27,.07,.09,.07,'glow']]},
 wings:{p:1000,b:[[.26,.5,.24,.36,.22,.03,'acc'],[-.26,.5,.24,.36,.22,.03,'acc'],[.42,.4,.25,.3,.16,.03,0xf2f2f2],[-.42,.4,.25,.3,.16,.03,0xf2f2f2],[.5,.3,.26,.2,.1,.03,0xf2f2f2],[-.5,.3,.26,.2,.1,.03,0xf2f2f2]]},
};
const SLOTS={hair:HAIR,hat:HATS,face:FACES,back:BACKS};
// ---- weapon skins: b body, t trim (dark parts), a accent, g glow; pat camo/stripe; fx animated. code:1 = only from a code.
const SKINS_W={
 default:{p:0},
 carbon:{p:200,b:0x26272b,t:0x0f1012,a:0xe8e8e8,g:0xffffff,pat:'stripe',c:[0x26272b,0x34363c]},
 crimson:{p:250,b:0x8e1d26,t:0x2a0c10,a:0xff4d5e,g:0xff6070},
 ocean:{p:300,b:0x1b5f8a,t:0x0c2638,a:0x6fe3ff,g:0x6fe3ff,pat:'stripe',c:[0x1b5f8a,0x2a86b8]},
 arctic:{p:350,b:0xdfe6ec,t:0x7d8a96,a:0x9fd8ff,g:0xbfe8ff,pat:'camo',c:[0xe8eef2,0xb9c4cc,0x8e9aa6]},
 woodland:{p:350,b:0x4a5a32,t:0x2a2a1e,a:0xb7a16a,g:0xd9ff8a,pat:'camo',c:[0x4a5a32,0x2f3b22,0x6b5a3a]},
 desert:{p:350,b:0xc9a873,t:0x6b5536,a:0xf0d9a8,g:0xffe3a8,pat:'camo',c:[0xd4b583,0xb08f5c,0x8a6e46]},
 toxic:{p:500,b:0x1f2a1c,t:0x0d120c,a:0x7dff3d,g:0x9dff3d,fx:'pulse'},
 neon:{p:800,b:0x15121f,t:0x0a0910,a:0xff3df0,g:0x3df0ff,fx:'neon'},
 gold:{p:1500,b:0xe3b13b,t:0x8a6a1e,a:0xfff1b0,g:0xfff1b0},
 glitch:{code:1,b:0x16161c,t:0x08080b,a:0xff2bd6,g:0x2bfff1,fx:'glitch'},
 mystery:{code:1,b:0x1d1238,t:0x0a0716,a:0x9d7bff,g:0xd8ccff,fx:'mystery'},
 legend:{code:1,b:0xe8b83d,t:0x3d1d6b,a:0xb06bff,g:0xc98bff,fx:'legend'},
 hidden:{code:1,b:0x101010,t:0x050505,a:0xffffff,g:0xffffff,fx:'rainbow'},
};
const EMOTES={groove:{p:0,dur:3},error:{code:1,dur:3}};
// ---- redeem codes: only salted hashes are shipped; one redeem per code per player
const CODES={
 '1bo4una30qa':{coins:500},'19gyhtmb6kz':{coins:1000},'ou04glfy9c':{skin:'glitch'},'2csssm8wam0':{skin:'mystery'},
 'mpqpwbo3tb':{coins:250},'1o6fiaspjbd':{coins:750},'131898hatx6':{emote:'error'},'910pzja5be':{coins:300},
 '298zqs6p3b4':{coins:500},'23nf3ml9fza':{coins:1500},'wphxuqosm2':{skin:'legend'},'cmwxi13dik':{skin:'hidden'},
};
function hash(s,seed=0x5eed){let a=0xdeadbeef^seed,b=0x41c6ce57^seed;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)}
const norm=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,24);

const DEF_LOOK={shirt:0,pants:14,shoes:15,acc:2,skin:0,hairC:0,hair:'short',hat:'none',face:'none',back:'none'};
const COLOR_KEYS={shirt:COLORS,pants:COLORS,shoes:COLORS,acc:COLORS,skin:SKIN,hairC:HAIRC};
const ls={};const emit=(e,d)=>(ls[e]||[]).forEach(f=>{try{f(d)}catch(err){console.error(err)}});
const fresh=()=>({look:Object.assign({},DEF_LOOK),owned:[],wsk:{},codes:[],emote:'groove'});
let S=load();
function cleanLook(v){const o=Object.assign({},DEF_LOOK);if(!v||typeof v!=='object')return o;
 for(const k in COLOR_KEYS){const n=v[k]|0;if(n>=0&&n<COLOR_KEYS[k].length&&!(k!=='shirt'&&COLOR_KEYS[k][n]==null))o[k]=n}
 for(const k in SLOTS)if(typeof v[k]==='string'&&SLOTS[k][v[k]])o[k]=v[k];return o}
function load(){const s=fresh();try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){
 s.look=cleanLook(v.look);if(Array.isArray(v.owned))s.owned=v.owned.filter(x=>typeof x==='string');
 if(v.wsk&&typeof v.wsk==='object')for(const w in v.wsk)if(SKINS_W[v.wsk[w]])s.wsk[w]=v.wsk[w];
 if(Array.isArray(v.codes))s.codes=v.codes.filter(x=>typeof x==='string');if(EMOTES[v.emote])s.emote=v.emote}}catch(e){}return s}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}emit('change')}
// item ids: 'hat:crown', 'skin:gold', 'emote:error'
const itemDef=id=>{const[k,n]=String(id).split(':');return k==='skin'?SKINS_W[n]:k==='emote'?EMOTES[n]:SLOTS[k]?SLOTS[k][n]:null};
const EC=()=>(typeof window!=='undefined'&&window.ECON)||null;

// ---- weapon skin colouring (called per gun part per frame) ----
const H=hex;const cache={};const hc=h=>cache[h]||(cache[h]=H(h));
const hsv=(h,s,v)=>{h=((h%1)+1)%1*6;const i=h|0,f=h-i,p=v*(1-s),q=v*(1-s*f),t=v*(1-s*(1-f));return[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6]};
const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
const rh=(a,b)=>{let x=Math.imul(a*374761393+b*668265263,1274126177);x^=x>>>13;return((x>>>0)%1000)/1000};
// part: original colour (hex or 'A'/'E'), i: part index, accent: [r,g,b] weapon accent, t: seconds. Returns [colour, emissive 0/1].
function gunCol(id,i,part,accent,t){const s=SKINS_W[id];const em=part==='E'?1:0;
 if(!s||id==='default')return[part==='A'||part==='E'?accent:hc(part),em];
 const isA=part==='A'||part==='E',dark=!isA&&lum(hc(part))<.12;
 let c;if(isA)c=hc(em?s.g:s.a);else if(dark)c=hc(s.t);else c=s.pat?hc(s.c[(rh(i,7)*s.c.length)|0]):hc(s.b);
 switch(s.fx){
  case 'pulse':if(isA){const k=.6+.4*Math.sin(t*4);c=[c[0]*k,c[1]*k,c[2]*k]}break;
  case 'neon':if(isA)return[hsv(t*.25+i*.05,.85,1),1];if(!dark&&i%3===0)return[hsv(t*.25+.5,.7,.5),0];break;
  case 'glitch':{const q=Math.floor(t*14),r=rh(i,q);if(r<.12)return[hc(r<.06?s.a:s.g),1];if(isA)return[hc(q%2?s.a:s.g),1];
   if(rh(i,q>>2)<.25)c=[.22,.22,.28];break}
  case 'mystery':{if(isA)return[hsv(.72+Math.sin(t*.7)*.08,.6,1),1];const tw=rh(i,Math.floor(t*3));if(!dark&&tw<.08)return[[.9,.88,1],1];break}
  case 'legend':{const w=Math.sin(t*3-i*.7);if(!isA&&!dark&&w>.85)return[[1,.95,.7],1];if(isA){const k=.75+.25*Math.sin(t*5);return[[c[0]*k,c[1]*k,c[2]*k],1]}break}
  case 'rainbow':return[hsv(t*.35+i*.09,dark?.5:.9,dark?.35:1),isA||(i+Math.floor(t*6))%5===0?1:0];
 }
 return[c,em]}

// ---- look -> colours and boxes for the renderer ----
function colors(look,team,ffa){look=cleanLook(look);const tc=team||[.23,.51,.96];const sh=look.shirt?hex(COLORS[look.shirt]):tc;
 return{torso:ffa?sh:tc,arm:sh,pants:hex(COLORS[look.pants]),shoe:hex(COLORS[look.shoes]),acc:hex(COLORS[look.acc]),skin:hex(SKIN[look.skin]),hair:hex(HAIRC[look.hairC]),gold:[1,.78,.24]}}
// -> [{f:'head'|'body', b:[x,y,z,sx,sy,sz], c:[r,g,b], e:0|1}]
function boxes(look,cz){look=cleanLook(look);const out=[],hat=HATS[look.hat];
 const col=k=>typeof k==='number'?hex(k):k==='glow'?cz.acc:k==='shirt'?cz.arm:cz[k]||[1,0,1];
 const add=(f,list)=>{for(const b of list)out.push({f,b:b.slice(0,6),c:col(b[6]),e:b[6]==='glow'?1:0})};
 add('head',hat.hide?HAIR.buzz.b:HAIR[look.hair].b);add('head',hat.b);add('head',FACES[look.face].b);add('body',BACKS[look.back].b);return out}
function random(rng){rng=rng||Math.random;const pick=o=>{const k=Object.keys(o);return k[(rng()*k.length)|0]};
 return{l:{shirt:1+((rng()*(COLORS.length-1))|0),pants:1+((rng()*(COLORS.length-1))|0),shoes:13+((rng()*3)|0),acc:1+((rng()*(COLORS.length-1))|0),skin:(rng()*6)|0,hairC:(rng()*6)|0,
  hair:pick(HAIR),hat:rng()<.4?pick(HATS):'none',face:rng()<.25?pick(FACES):'none',back:rng()<.2?pick(BACKS):'none'},w:{}}}

const COSM={
 COLORS,SKIN,HAIRC,HAIR,HATS,FACES,BACKS,SLOTS,SKINS:SKINS_W,EMOTES,DEF_LOOK,hex,
 get look(){return Object.assign({},S.look)},
 setLook(k,v){const n=Object.assign({},S.look,{[k]:v});const c=cleanLook(n);if(c[k]!==v&&String(c[k])!==String(v))return false;
  if(SLOTS[k]&&!COSM.owns(k+':'+v))return false;S.look=c;save();return true},
 resetLook(){S.look=Object.assign({},DEF_LOOK);save()},
 price(id){const d=itemDef(id);return d&&!d.code?d.p|0:0},
 isCode(id){const d=itemDef(id);return!!(d&&d.code)},
 owns(id){const d=itemDef(id);if(!d)return false;return(!d.code&&!(d.p>0))||S.owned.includes(id)},
 buy(id){const d=itemDef(id);if(!d)return{ok:false,reason:'unknown'};if(COSM.owns(id))return{ok:false,reason:'owned'};if(d.code)return{ok:false,reason:'code'};
  const E=EC(),p=d.p|0;if(!E||E.coins<p)return{ok:false,reason:'coins',need:p-(E?E.coins:0)};if(!E.spend(p))return{ok:false,reason:'coins'};
  S.owned.push(id);save();emit('buy',{id,price:p});return{ok:true}},
 // weapon skins: owned skins apply to any weapon, equipped per weapon
 skinOf(w){return S.wsk[w]||'default'},
 equipSkin(w,s,all){if(!SKINS_W[s]||!COSM.owns('skin:'+s))return false;if(all&&Array.isArray(all))for(const x of all)S.wsk[x]=s;else S.wsk[w]=s;save();return true},
 get emote(){return COSM.owns('emote:'+S.emote)?S.emote:'groove'},
 setEmote(id){if(!EMOTES[id]||!COSM.owns('emote:'+id))return false;S.emote=id;save();return true},
 // codes
 redeemed(){return S.codes.length},
 redeem(code){const c=norm(code);if(c.length<3)return{ok:false,reason:'empty'};const h=hash('versus:'+c),r=CODES[h];
  if(!r)return{ok:false,reason:'invalid'};if(S.codes.includes(h))return{ok:false,reason:'used'};
  S.codes.push(h);let item=null;
  if(r.coins){const E=EC();if(E)E.grant(r.coins)}
  if(r.skin){item='skin:'+r.skin;if(!S.owned.includes(item))S.owned.push(item)}
  if(r.emote){item='emote:'+r.emote;if(!S.owned.includes(item))S.owned.push(item);S.emote=r.emote}
  save();const out=Object.assign({ok:true,code:c,item},r);emit('redeem',out);return out},
 // renderer helpers
 gunCol,colors,boxes,random,cleanLook,
 // what other players need to draw me
 net(loadout){const w={};for(const k of loadout||Object.keys(S.wsk))if(S.wsk[k]&&S.wsk[k]!=='default')w[k]=S.wsk[k];return{l:Object.assign({},S.look),w,em:COSM.emote}},
 clean(v){v=v&&typeof v==='object'?v:{};const w={};if(v.w&&typeof v.w==='object')for(const k of Object.keys(v.w).slice(0,24))if(SKINS_W[v.w[k]]&&/^\w{1,8}$/.test(k))w[k]=v.w[k];
  return{l:cleanLook(v.l),w,em:EMOTES[v.em]?v.em:'groove'}},
 on(e,f){(ls[e]=ls[e]||[]).push(f);return COSM},
 off(e,f){ls[e]=(ls[e]||[]).filter(x=>x!==f);return COSM},
 reset(){S=fresh();save()},
 reload(){S=load();emit('change')},
 _hash:c=>hash('versus:'+norm(c)),
};
if(typeof window!=='undefined'){window.COSM=COSM;window.addEventListener&&window.addEventListener('storage',e=>{if(e.key===KEY)COSM.reload()})}
if(typeof module!=='undefined')module.exports=COSM;
})();
