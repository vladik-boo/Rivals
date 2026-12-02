// test hook
const TEST=/[?&]test=1/.test(location.search);
let fpsA=60,lastStepRender=0;
window.__game={ready:true,version:typeof BUILD!=='undefined'?BUILD.version:'0.0.0',build:typeof BUILD!=='undefined'?BUILD.build:'',
 maps:()=>MAPID.slice(),weapons:()=>Object.keys(W),
 start(mapId,o={}){const mi=typeof mapId==='number'?mapId:MAPID.indexOf(mapId)>=0?MAPID.indexOf(mapId):(+mapId||0);OPT.map=mi;OPT.mode=o.mode!==undefined?(typeof o.mode==='string'?max(0,MODEID.indexOf(o.mode)):o.mode):2;if(o.weapon&&GUNS.includes(o.weapon))OPT.gun=GUNS.indexOf(o.weapon);OPT.load={secondary:o.secondary||'pi',melee:o.melee||'kn'};OPT.armor=o.armor!=null?o.armor:0;OPT.diff=o.difficulty!=null?o.difficulty:OPT.diff;OPT.players=o.bots!==undefined?1+o.bots:null;OPT.teams=o.teams||null;startMatch();return true},
 state(){const sc=G.state==='menu'?'menu':G.state==='end'?'over':G.paused?'paused':'playing';return{scene:sc,map:MAP?MAPID[MAP.id]:null,weapon:P?P.ws[P.wi]:null,hp:P?P.hp:0,shield:P?P.sh:0,coins:typeof ECON!=='undefined'?ECON.coins:0,ammo:P?P.ammo[P.wi]:0,kills:P?P.k:0,deaths:P?P.d:0,fps:Math.round(fpsA),spectating:SPEC&&SPEC.alive?SPEC.name:null,round:G.round,score:[G.sa,G.sb],mode:G.mode?MODEID[OPT.mode]:null,obj:modeState(),
  player:P?{x:P.pos[0],y:P.pos[1],z:P.pos[2],yaw:P.yaw,pitch:P.pitch,alive:P.alive}:null,bots:ents.filter(e=>e.bot).map((e,i)=>({id:i,name:e.name,team:e.team,hp:e.hp,x:e.pos[0],y:e.pos[1],z:e.pos[2],alive:e.alive,kills:e.k}))}},
 input:{move(f,s){KEYS.KeyW=f>0?1:0;KEYS.KeyS=f<0?1:0;KEYS.KeyD=s>0?1:0;KEYS.KeyA=s<0?1:0},look(dy,dp){if(P){P.yaw+=dy;P.pitch=clamp(P.pitch+dp,-1.5,1.5)}},fire(b){MB[0]=b?1:0},jump(){KEYS.Space=1;setTimeout(()=>KEYS.Space=0,120)},reload(){P&&reload(P)},
  spectate(d){specCycle(d)},switchWeapon(i){if(!P)return;if(typeof i==='string')i=P.ws.indexOf(i);switchW(P,i)},freezeRounds(){G.rs='live'},
  gadget(id,hold){if(!P)return false;if(hold===true){gdPress(id,true);return gdHold===id}if(hold===false){gdPress(id,false);return true}return gdUse(P,id||P.gsel)},nextGadget(d){gdNext(d||1)}},
 gadgets:()=>gdState(),
 destruct:()=>dsState(),
 step(ms){const n=Math.max(1,Math.round(ms/(1000/60)));for(let i=0;i<n;i++)if(G.state==='play'&&(!G.paused||NETG.on))update(1/60);specUpdate();const t=performance.now();if(t-lastStepRender>120){lastStepRender=t;render(1/60);hud(1/60)}},
 debug:{get touch(){return TCH},get OB(){return OB},modeGoals,keys:KEYS,get G(){return G},get ents(){return ents},get P(){return P},get rockets(){return rockets},explode,damage,tryFire,gd:GDX,ds:{breakAll(){if(MAP.brk)for(const b of MAP.brk)dsBreak(b)},hit(i,d){const b=MAP.all[i];if(b)dsDmg(b,d)},blast(p,r,d){dsBlast(p,r||4.5,d||105)},snap:()=>dsSnap(),apply:s=>dsApply(s),update:dt=>dsUpdate(dt)}}};

