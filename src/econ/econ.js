/* Economy: coins, weapon unlocks and armor. Plain script, global ECON. State is kept in localStorage 'versus.econ'.
   Core awards coins (kill/headshot/streak/match end) and reads the equipped armor; UI shows the shop. */
(function(){
'use strict';
const KEY='versus.econ';
// starter weapons are free; everything else is bought with coins
const STARTER=['ar','smg','pi','kn','bandage','frag'];
const PRICES={cracker:150,smoke:200,medkit:300,trap:350,sg:250,mp:250,ax:300,rv:400,sr:600,dm:650,lmg:800,rl:900,as:1100,gl:1300,
 sw:350,sp:350,dg:450,hm:500,sh:700,br:700,rg:1000,mg:1200};
const ARMOR=[{id:'none',shield:0,price:0},{id:'light',shield:20,price:350},{id:'combat',shield:40,price:900},{id:'heavy',shield:60,price:1800}];
// coin rewards; scaled by bot difficulty
const REWARD={kill:10,head:15,streak:15,streakEvery:3,win:60,finish:20};
const DIFF_MULT={easy:.6,normal:1,hard:1.5};
const START_COINS=100;

const ls={};const emit=(e,d)=>(ls[e]||[]).forEach(f=>{try{f(d)}catch(err){console.error(err)}});
let S=load();
function fresh(){return{coins:START_COINS,owned:STARTER.slice(),armor:['none'],eqArmor:'none',total:0}}
function load(){let s=fresh();try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){
  s.coins=Math.max(0,v.coins|0);s.total=Math.max(0,v.total|0);
  if(Array.isArray(v.owned))s.owned=[...new Set(STARTER.concat(v.owned.filter(x=>typeof x==='string')))];
  if(Array.isArray(v.armor))s.armor=[...new Set(['none'].concat(v.armor.filter(x=>ARMOR.some(a=>a.id===x))))];
  if(s.armor.includes(v.eqArmor))s.eqArmor=v.eqArmor}}catch(e){}return s}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}emit('change',ECON.state())}
let session={earned:0,kills:0,heads:0,mult:1};

const ECON={
 STARTER,PRICES,ARMOR,REWARD,DIFF_MULT,
 get coins(){return S.coins},
 state(){return{coins:S.coins,owned:S.owned.slice(),armor:S.armor.slice(),eqArmor:S.eqArmor,total:S.total}},
 price(id){const a=ARMOR.find(x=>x.id===id);if(a)return a.price;return STARTER.includes(id)?0:(PRICES[id]!=null?PRICES[id]:0)},
 isArmor(id){return ARMOR.some(x=>x.id===id)},
 // unknown weapon ids (not priced) count as owned so new weapons from other threads are never stuck locked
 owns(id){if(ECON.isArmor(id))return S.armor.includes(id);return STARTER.includes(id)||PRICES[id]==null||S.owned.includes(id)},
 canBuy(id){return !ECON.owns(id)&&S.coins>=ECON.price(id)},
 buy(id){if(ECON.owns(id))return{ok:false,reason:'owned'};const p=ECON.price(id);if(S.coins<p)return{ok:false,reason:'coins',need:p-S.coins};
  S.coins-=p;if(ECON.isArmor(id)){S.armor.push(id);S.eqArmor=id}else S.owned.push(id);save();emit('buy',{id,price:p});return{ok:true}},
 equipArmor(id){if(!S.armor.includes(id))return false;S.eqArmor=id;save();return true},
 get armorId(){return S.eqArmor},
 shield(){const a=ARMOR.find(x=>x.id===S.eqArmor);return a?a.shield:0},
 // per-match accounting
 beginMatch(o){session={earned:0,kills:0,heads:0,mult:DIFF_MULT[o&&o.difficulty]||1};return session},
 get session(){return Object.assign({},session)},
 earn(n,reason){n=Math.max(0,Math.round(n*session.mult));if(!n)return 0;S.coins+=n;S.total+=n;session.earned+=n;save();emit('earn',{n,reason,coins:S.coins});return n},
 // a kill by the player: base + headshot bonus + streak bonus. Returns coins gained.
 kill(o){o=o||{};session.kills++;let n=REWARD.kill;if(o.head){n+=REWARD.head;session.heads++}if(o.streak&&o.streak%REWARD.streakEvery===0)n+=REWARD.streak;return ECON.earn(n,o.head?'head':'kill')},
 matchEnd(win){return ECON.earn(win?REWARD.win:REWARD.finish,win?'win':'finish')},
 on(e,f){(ls[e]=ls[e]||[]).push(f);return ECON},
 off(e,f){ls[e]=(ls[e]||[]).filter(x=>x!==f);return ECON},
 // test/debug helpers
 reset(){S=fresh();save()},
 grant(n){S.coins+=Math.max(0,n|0);save()},
 // spend coins on something outside the shop (cosmetics, src/cosm)
 spend(n){n=Math.max(0,n|0);if(S.coins<n)return false;S.coins-=n;save();return true},
 reload(){S=load();emit('change',ECON.state())},
};
if(typeof window!=='undefined'){window.ECON=ECON;
 // another tab bought something: pick it up
 window.addEventListener&&window.addEventListener('storage',e=>{if(e.key===KEY)ECON.reload()})}
if(typeof module!=='undefined')module.exports=ECON;
})();
