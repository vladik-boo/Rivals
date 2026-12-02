// ui bridge — uses window.UI (src/ui) when present, else the built-in fallback menus/HUD
const UIX=window.UI||null;
const WIC={ar:'rifle',smg:'smg',sg:'shotgun',sr:'sniper',rl:'rocket',pi:'pistol',kn:'blade'};
const MODEID=['duel','teams','ffa','ctf','heist','wipeout','showdown'],DIFFID=['easy','normal','hard'];
let uiW=null,uiFov=0;
function uiApplySettings(s){if(!s)return;if(s.sensitivity)OPT.sens=s.sensitivity;if(s.fov)uiFov=s.fov;if(GA&&s.volume!=null)GA.setMasterVolume(s.volume/100)}
function uiInit(){
 if(!UIX)return;document.body.classList.add('extui');
 UIX.init();
 const st=w=>({dmg:min(1,w.dmg*(w.pel||1)/100),rate:min(1,.06/w.rate),range:min(1,(w.pr||1)/30)});
 UIX.setCatalog({title:'VERSUS',subtitle:'arena shooter · one file · everything drawn by code',
  modes:[{id:'duel',name:'Duel',desc:'1 vs 1, first to 5 rounds'},{id:'teams',name:'Teams',desc:'3 vs 3, first to 5 rounds'},{id:'ffa',name:'Free for all',desc:'8 fighters, first to 20'},
   {id:'ctf',name:'Capture the Flag',desc:'Steal the enemy flag, bring it home',team:1},{id:'heist',name:'Vault Raid',desc:'Crack the enemy vault first',team:1},{id:'wipeout',name:'Wipeout',desc:'Team takedown race',team:1},{id:'showdown',name:'Last Stand',desc:'One life, shrinking storm',ffa:1}],
  maps:MAPID.map((id,i)=>({id,name:MAPN[i],desc:['Sunny square with a raised plaza','Shipping containers and lanes','Desert pyramid at sunset','Clean training blocks','Train platforms and footbridges','Huge desert canyon with a fort','Rooftops and bridges at dusk','Steel works with catwalks'][i],bg:['linear-gradient(160deg,#9fd0ff,#e8b27a 60%,#5a3a2a)','linear-gradient(160deg,#b8c6d6,#d8452f 55%,#22324a)','linear-gradient(160deg,#ffb784,#c9a46a 50%,#3b4f8c)','linear-gradient(160deg,#e6f4ff,#5ecbff 55%,#1d3a5a)','linear-gradient(160deg,#f6d05a,#4f7fc9 55%,#1c2340)','linear-gradient(160deg,#ffe0a8,#d9894a 50%,#6b3a22)','linear-gradient(160deg,#ff9a6b,#7a4fb8 55%,#1d1838)','linear-gradient(160deg,#ffc27a,#b5532e 50%,#2b2a30)'][i]})),
  difficulties:DIFF.map((d,i)=>({id:DIFFID[i],name:d.n})),
  weapons:Object.keys(W).filter(k=>!W[k].gadget).map(k=>Object.assign({id:k,name:W[k].n,slot:W[k].slot,type:W[k].t},st(W[k])))});
 uiApplySettings(UIX.getSettings());
 UIX.on('settings',uiApplySettings);
 UIX.on('start',c=>{OPT.mode=max(0,MODEID.indexOf(c.mode));OPT.map=max(0,MAPID.indexOf(c.map));OPT.diff=max(0,DIFFID.indexOf(c.difficulty));const lo=c.loadout||{},own=id=>typeof ECON==='undefined'||ECON.owns(id),g=GUNS.indexOf(lo.primary);if(g>=0&&own(lo.primary))OPT.gun=g;else if(!own(GUNS[OPT.gun]))OPT.gun=0;
  OPT.load={secondary:SECS.includes(lo.secondary)&&own(lo.secondary)?lo.secondary:'pi',melee:MELEES.includes(lo.melee)&&own(lo.melee)?lo.melee:'kn'};OPT.armor=null;saveOpt();
  OPT.teams=c.teams&&c.mode!=='duel'?{a:clamp(c.teams.a|0,1,6),b:clamp(c.teams.b|0,1,6)}:null;OPT.players=c.players?clamp(c.players|0,2,12):null;
  if(!TESTM)auInit();startMatch();lock()});
 UIX.on('resume',()=>{G.paused=false;lock()});
 UIX.on('quit',()=>{G.state='menu';G.paused=false;$('hud').style.display='none';UIX.hud.hide()});
 $('menu').style.display='none';UIX.showMenu();
}
function uiHud(){
 if(!UIX||G.state!=='play'||!P)return;const h=UIX.hud,V=SPEC&&SPEC.alive?SPEC:P,w=W[V.ws[V.wi]];
 if(uiW!==V.ws[V.wi]){uiW=V.ws[V.wi];h.setWeapon(uiW);h.setMagSize(w.mag||0)}
 h.setHealth(V.hp,100);if(h.setArmor)h.setArmor(V.sh,V.shMax);if(w.melee)h.setAmmo(null);else h.setAmmo(V.ammo[V.wi],'∞');h.setReloading(V.rl>0);
 let sp=w.melee?0:(P.ads?w.ads:w.sp);if(!P.ground)sp=sp*1.5+.01;if(!P.ads)sp+=hyp(P.vel[0],P.vel[2])*.0012;h.setCrosshairSpread(sp*12);
 h.setCrosshairVisible(P.alive&&!P.tp&&!(w.scope&&P.at>.3));
 if(objOn())modeUiHud(h);
 else if(isRounds()){h.setScore(G.sa,G.sb);h.setTimer(G.rs==='live'?max(0,120-G.rtime):G.rt)}
 else{const lead=ents.reduce((a,b)=>b.k>a.k?b:a);h.setScore(P.k,lead===P?ents.filter(e=>e!==P).reduce((m,e)=>max(m,e.k),0):lead.k,G.ffaGoal);h.setTimer(G.time)}
}
function uiDamageDir(by){if(!by||by===P)return 0;const v=sub(by.pos,P.pos),a=atan2(-v[0],-v[2]);return -wrap(a-P.yaw)}
