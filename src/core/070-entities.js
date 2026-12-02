// entities
let ents=[],P=null,rockets=[],parts=[],tracers=[],decals=[],feed=[];
const G={state:'menu',paused:false,rs:'live',rt:0,round:1,sa:0,sb:0,goal:5,ffaGoal:20,orbit:0,t:0,mode:null,time:0,msgT:0};
const OPT={mode:0,map:0,diff:1,gun:0,sens:1};
try{Object.assign(OPT,JSON.parse(localStorage.getItem('versus')||'{}'))}catch(e){}OPT.armor=null;
const saveOpt=()=>{try{localStorage.setItem('versus',JSON.stringify(OPT))}catch(e){}};
function newEnt(name,team,bot,col,gun,sec,mel){sec=sec||'pi';mel=mel||'kn';const e={name,team,bot,bunny:bot,col:hx(col),skin:hx(SKINS[(rnd()*SKINS.length)|0]),hair:hx([0x2b1d14,0x5a3a1e,0xd9a441,0x1d1d1d,0xb23a1a][(rnd()*5)|0]),
 pos:[0,0,0],vel:[0,0,0],yaw:0,pitch:0,hp:100,alive:false,h:1.8,ground:false,k:0,d:0,ws:[gun,sec,mel],wi:0,ammo:[W[gun].mag,W[sec].mag,1],sh:0,shMax:0,streak:0,cd:0,rl:0,
 ads:false,at:0,walk:0,dead:9,sm:0,slide:0,kick:0,flash:0,swing:0,swap:0,lastDmg:9,resp:0,tk:0,react:0,tgt:null,ls:null,lst:99,stT:0,st:1,ao:[0,0,0],aoT:0,pt:0,path:null,pi:0,pg:-1,stk:0,mzw:null,bob:0};return e}
const enemy=(a,b)=>a.team!==b.team;
const eye=e=>[e.pos[0],e.pos[1]+e.h-.18-e.sm,e.pos[2]];
function hitboxes(e){const hh=.8-(1.8-e.h),x=e.pos[0],y=e.pos[1],z=e.pos[2];return[[[x-.36,y,z-.36],[x+.36,y+hh+.68,z+.36],0],[[x-.25,y+hh+.68,z-.25],[x+.25,y+hh+1.15,z+.25],1]]}
function spawn(e,pt){e.pos=[pt[0],pt[1]+.02,pt[2]];e.vel=[0,0,0];e.hp=100;e.sh=e.shMax||0;e.streak=0;e.alive=true;e.dead=0;e.h=1.8;e.wi=0;e.ammo=[W[e.ws[0]].mag,W[e.ws[1]].mag,1];e.rl=0;e.cd=.3;e.slide=0;e.tgt=null;e.ls=null;e.lst=99;e.path=null;e.lastDmg=9;e.yaw=pt.length>3?pt[3]:atan2(pt[0],pt[2]);e.pitch=0;e.sm=0;e.life=(e.life||0)+1;e.carry=null;if(OB.vaults.length)modeFixSpawn(e)}
function pickSpawn(e,side){
 let pool=MAP.spawns;
 if(side!==undefined&&MAP.sa&&MAP.sa.length){pool=(side?MAP.sb:MAP.sa).filter(p=>!ents.some(o=>o!==e&&o.alive&&hyp(o.pos[0]-p[0],o.pos[2]-p[2])<1.5));if(!pool.length)pool=side?MAP.sb:MAP.sa;return pool[(rnd()*pool.length)|0]}
 if(side!==undefined){const s=[...pool].sort((a,b)=>a[2]-b[2]),n=Math.max(4,(s.length/3)|0);pool=side?s.slice(-n):s.slice(0,n);pool=pool.filter(p=>!ents.some(o=>o!==e&&o.alive&&hyp(o.pos[0]-p[0],o.pos[2]-p[2])<2.5));if(!pool.length)pool=MAP.spawns}
 let best=pool[0],bs=-1;for(let i=0;i<10;i++){const p=pool[(rnd()*pool.length)|0];let d=1e9;for(const o of ents)if(o!==e&&o.alive&&enemy(o,e))d=min(d,hyp(o.pos[0]-p[0],o.pos[2]-p[2]));d+=rnd()*6;if(d>bs){bs=d;best=p}}
 return best;
}
const isRounds=()=>!G.mode.ffa&&!G.mode.obj;
function startMatch(){
 if(!MAP||MAP.id!==OPT.map)MAP=genMap(OPT.map);
 G.mode=Object.assign({},MODES[OPT.mode]);if(!G.mode.ffa&&OPT.teams&&OPT.mode)Object.assign(G.mode,OPT.teams);if(G.mode.ffa&&OPT.players)G.mode.ffa=OPT.players;ents=[];rockets=[];parts=[];tracers=[];dsReset();feed=[];renderFeed();
 const names=[...NAMES].sort(()=>rnd()-.5);let ni=0;const pk=a=>a[(rnd()*a.length)|0],bg=()=>GUNS[(rnd()*GUNS.length)|0];
 // bots carry any weapon (no unlocks); the player's loadout comes from the menu (owned weapons only)
 const L=OPT.load||{},sec=SECS.includes(L.secondary)?L.secondary:'pi',mel=MELEES.includes(L.melee)?L.melee:'kn',me=(c)=>newEnt(tr('c.you'),0,false,c,GUNS[OPT.gun]||'ar',sec,mel),
  bot=(t,c)=>{const b=newEnt(names[ni++%names.length],t,true,c,bg(),rnd()<.5?'pi':pk(SECS),pickMel());if(OPT.diff===2)b.shMax=20;return b};
 if(NETG.roster)NETG.build(names,newEnt);else if(G.mode.ffa){P=me(FFAC[0]);ents.push(P);for(let i=1;i<G.mode.ffa;i++)ents.push(bot(i,FFAC[i%FFAC.length]))}
 else{P=me(0x3b82f6);ents.push(P);for(let i=1;i<G.mode.a;i++)ents.push(bot(0,0x3b82f6));for(let i=0;i<G.mode.b;i++)ents.push(bot(1,0xef4444))}
 cosmAssign();P.shMax=OPT.armor!=null?OPT.armor:(typeof ECON!=='undefined'?ECON.shield():0);if(typeof ECON!=='undefined')ECON.beginMatch({difficulty:DIFFID[OPT.diff]});
 G.sa=G.sb=0;G.round=1;G.time=0;G.state='play';G.paused=false;
 if(NETG.guest)BS=null;else botsInit();
 modeStart();
 if(isRounds())startRound();else{for(const e of ents)spawn(e,pickSpawn(e,objOn()&&isTeam()?e.team:undefined));G.rs='live';if(objOn())modeIntro();else{showMsg(tr('c.fight'),tr('c.firstTo',{n:G.ffaGoal}),2);snd('go')}}
 $('menu').style.display=$('end').style.display=$('pause').style.display='none';$('hud').style.display='block';buildSlots();uiW=null;if(UIX){if(UIX.screen!=='none'){if(UIX.hideAll)UIX.hideAll();else document.querySelectorAll('#ui .scr:not(.hud)').forEach(x=>x.classList.remove('on'))}UIX.hud.show();UIX.hud.setRound(G.round)}
}
function startRound(){dsReset();for(const e of ents)e.alive=false;for(const e of ents)spawn(e,pickSpawn(e,e.team));G.rs='pre';G.rt=2.5;G.rtime=0;UIX&&UIX.hud.setRound(G.round);showMsg(tr('c.round',{n:G.round}),tr('c.score',{a:G.sa,b:G.sb}),2.5)}
function endMatch(win){if(NETG.onEnd(win))return;G.state='end';const coins=typeof ECON!=='undefined'?(ECON.matchEnd(win),{earned:ECON.session.earned,total:ECON.coins}):null;G.paused=false;if(document.exitPointerLock&&document.pointerLockElement)document.exitPointerLock();$('hud').style.display='none';
 modeHud(true);if(UIX){UIX.hud.hide();UIX.showRoundEnd({win,title:objOn()?tr('m.'+modeK())+' · '+tr(win?'c.victory':'c.defeat'):undefined,scores:isTeam()?{a:G.sa,b:G.sb}:modeK()==='sd'?{a:'#'+(OB.place||1),b:P.k}:{a:P.k,b:ents.reduce((m,e)=>max(m,e.k),0)},stats:[...ents].sort((a,b)=>b.k-a.k).map(e=>({name:e.name,team:isTeam()?(e.team?'b':'a'):(e===P?'a':'b'),kills:e.k,deaths:e.d,me:e===P})),final:true,coins});return}
 $('end').style.display='flex';
 $('res').textContent=win?tr('c.victory'):tr('c.defeat');$('res').style.color=win?'#ffd24a':'#ff6a6a';$('ends').innerHTML=scoreTable();}
function showMsg(a,b,t){$('msg').textContent=a;$('sub').textContent=b||'';G.msgT=t}

