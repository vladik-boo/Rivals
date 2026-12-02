// online play glue (src/net = NET: lobby + connections). Host-authoritative: the host runs rules, HP, bots, rockets;
// each guest simulates its own movement/aim, reports hits; everyone else is drawn from host snapshots (interpolated).
// All hooks are no-ops offline: NETG.on=false, NETG.guest=false.
const NETG=(()=>{
 const N=window.NET||null;
 const X={on:false,guest:false,roster:null,remote:new Map(),me:-1,ended:false};
 const R2=v=>Math.round(v*100)/100,R3=v=>Math.round(v*1000)/1000;
 const idx=e=>ents.indexOf(e);
 const send=(m,to,u)=>{if(N)N.send(m,to,u)};
 const others=(m,except,u)=>{for(const[pid]of X.remote)if(pid!==except)send(m,pid,u)};
 let sendT=0,lastSnap=null;
 // interpolation buffers: entity -> [{t,pos,vel,yaw,pitch,h}]
 const buf=new Map(),DELAY=.1;let clock=0;
 function push(e,s){let b=buf.get(e);if(!b||s.reset){b=[];buf.set(e,b)}b.push(Object.assign({t:clock},s));if(b.length>20)b.shift()}
 const lerpA=(a,b,k)=>a+wrap(b-a)*k;
 function interp(e){const b=buf.get(e);if(!b||!b.length)return;const t=clock-DELAY;let i=b.length-1;while(i>0&&b[i-1].t>t)i--;
  const B=b[i],A=i>0?b[i-1]:B,k=B.t>A.t?clamp((t-A.t)/(B.t-A.t),0,1.5):1,L=(x,y)=>x+(y-x)*k;
  // extrapolate a little past the newest sample, never far
  e.pos=[L(A.pos[0],B.pos[0]),L(A.pos[1],B.pos[1]),L(A.pos[2],B.pos[2])];e.vel=B.vel.slice();e.yaw=lerpA(A.yaw,B.yaw,min(k,1));e.pitch=L(A.pitch,B.pitch);e.h=L(A.h,B.h)}

 function reset(){X.on=X.guest=false;X.roster=null;X.remote.clear();X.me=-1;X.ended=false;buf.clear()}
 // ---- roster (host) ----
 function makeRoster(room){
  const s=room.settings,ps=room.players,ro=[],bot=s.bots;
  if(s.mode==='ffa'||s.mode==='showdown'){for(const p of ps)ro.push({n:p.name,tm:ro.length,g:p.gun,s:p.sec,m:p.mel,o:p.id,lk:N&&p.id===N.id?cosmMine():p.lk});
   if(bot)while(ro.length<max(2,s.players))ro.push({n:null,tm:ro.length,b:1,lk:CZ?CZ.random(rnd):null});}
  else for(const t of[0,1]){const hs=ps.filter(p=>p.team===t);for(const p of hs)ro.push({n:p.name,tm:t,g:p.gun,s:p.sec,m:p.mel,o:p.id,lk:N&&p.id===N.id?cosmMine():p.lk});
   const want=s.mode==='duel'?1:t?s.teams.b:s.teams.a;if(bot)for(let i=hs.length;i<want;i++)ro.push({n:null,tm:t,b:1,lk:CZ?CZ.random(rnd):null})}
  return ro}
 function cfgFrom(s){return{mode:MODEID.indexOf(s.mode),map:max(0,MAPID.indexOf(s.map)),diff:max(0,['easy','normal','hard'].indexOf(s.diff))}}
 function applyCfg(c,ro){OPT.mode=c.mode<0?1:c.mode;OPT.map=c.map;OPT.diff=c.diff;OPT.teams=null;OPT.players=null;X.roster=ro}
 // called from startMatch (replaces the default entity list)
 X.build=(names,mk)=>{let ni=0;const bg=()=>GUNS[(rnd()*GUNS.length)|0],ffa=!!G.mode.ffa;
  X.roster.forEach((r,i)=>{const col=ffa?FFAC[i%FFAC.length]:r.tm?0xef4444:0x3b82f6;
   if(r.b&&!r.n)r.n=names[ni++%names.length];if(!r.g)r.g=bg();if(r.b){if(!SECS.includes(r.s))r.s=rnd()<.5?'pi':SECS[(rnd()*SECS.length)|0];if(!MELEES.includes(r.m))r.m=pickMel()}
   const e=r.b?mk(r.n,r.tm,true,col,r.g,r.s,r.m):mk(r.n,r.tm,false,col,W[r.g]&&GUNS.includes(r.g)?r.g:'ar',SECS.includes(r.s)?r.s:'pi',MELEES.includes(r.m)?r.m:'kn');e.owner=r.o||null;e.lkNet=r.lk||(r.b?null:{});ents.push(e);
   if(r.o&&N&&r.o===N.id){P=e;X.me=i}else if(r.o)X.remote.set(r.o,e)});
  if(!P){P=ents[0]}P.name=tr('c.you');
  if(X.guest)X.remote.clear()};
 function hostStart(room){
  reset();const ro=makeRoster(room),c=cfgFrom(room.settings);X.on=true;applyCfg(c,ro);
  if(!TESTM)auInit();startMatch();lock();
  send({k:'start',c,ro:X.roster.map(r=>({n:r.n,tm:r.tm,g:r.g,s:r.s,m:r.m,o:r.o||null,b:r.b?1:0,lk:r.lk||null}))});}
 function guestStart(m){
  if(!m.ro.some(r=>r.o===N.id))return;// joined after the roster was made: wait in the lobby
  reset();X.on=X.guest=true;applyCfg(m.c,m.ro);
  if(!TESTM)auInit();startMatch();for(const e of ents)e.life=0;lock();N.hide();if(!locked&&!TCH.on)showMsg(tr('n.clickplay'),'',4)}

 // ---- hooks from core ----
 X.onFire=(e,wk,ends)=>{if(!X.on)return;const m={k:'sh',o:idx(e),w:wk,b:ends?ends.slice(0,6).map(p=>p.map(R2)):[]};
  if(X.guest){if(e===P)send(m)}else others(m,e.owner)};
 X.onRocket=r=>{if(!X.on)return;const m={k:'rk',o:idx(r.o),p:r.p.map(R3),v:r.v.map(R3),w:r.w};if(X.guest){if(r.o===P)send(m)}else others(m,r.o.owner)};
 // guest: never applies damage itself; its own bullets/melee are reported to the host (rockets are judged by the host)
 X.onDamage=(e,dm,by,head,wk)=>{if(!X.on)return false;
  if(X.guest){if(by===P&&e!==P&&!(W[wk]&&W[wk].proj)){send({k:'hit',v:idx(e),d:dm,h:head?1:0,w:wk});G.hm=1;G.hmk=0;snd(head?'head':'hit');G.hmh=head?1:0;UIX&&UIX.hud.hit(false,!!head)}
   else if(!by&&e===P)send({k:'fall'});return true}
  if(e.owner&&by!==e)send({k:'dmg',by:by?idx(by):-1,d:dm},e.owner);return false};
 X.onKill=(e,by,wk,head)=>{if(!X.on||X.guest)return;send({k:'kill',v:idx(e),by:by?idx(by):-1,w:wk||'',h:head?1:0})};
 X.onEnd=win=>{if(!X.on)return false;if(X.ended)return true;X.ended=true;
  if(!X.guest)send({k:'end',s:[G.sa,G.sb],w:OB.win});
  const mine=X.guest?(objOn()?modeMine():isRounds()?(G.sa>G.sb)===(P.team===0):ents.reduce((a,b)=>b.k>a.k?b:a)===P):win;modeHud(true);
  showMsg(tr(mine?'c.victory':'c.defeat'),isTeam()?tr('c.score',{a:G.sa,b:G.sb}):'',4);G.rs='post';
  setTimeout(()=>toLobby(mine),4000);return true};
 function toLobby(win){if(!X.on)return;const was=X.ended;reset();G.state='menu';G.paused=false;$('hud').style.display='none';
  if(document.exitPointerLock&&document.pointerLockElement)document.exitPointerLock();
  if(UIX){UIX.hud.hide();if(UIX.hideAll)UIX.hideAll()}if(N){N.backToLobby();if(was&&win!=null)N.toast&&N.toast(tr(win?'c.victory':'c.defeat'))}}

 // ---- host side ----
 X.hostPre=dt=>{clock+=dt;for(const e of X.remote.values())if(e.alive&&!e.bot&&e._bl===e.life)interp(e)};
 function hostMsg(m,pid){const e=X.remote.get(pid);
  if(m.k==='p'){if(!e||e.bot||!e.alive||m.l!==e.life)return;push(e,{reset:e._bl!==e.life,pos:m.p,vel:m.v,yaw:m.y,pitch:m.pi,h:m.h});e._bl=e.life;if(e.wi!==m.wi&&m.wi>=0&&m.wi<3)e.wi=m.wi;e.ads=!!(m.f&1);e.ground=!!(m.f&2);e.slide=m.f&4?.5:0;e.rl=m.f&8?1:0;return}
  if(!e)return;
  if(m.k==='gu'){gdNetUse(e,m);return}
  if(m.k==='sh'){fx(m);others(m,pid);return}
  if(m.k==='rk'){if(!e.alive)return;const r={p:m.p,v:m.v,o:e,t:0,w:W[m.w]&&W[m.w].proj?m.w:'rl'};rockets.push(r);others(m,pid);sndAt(r.w,m.p);return}
  if(m.k==='hit'){const v=ents[m.v];if(!v||!e.alive)return;damage(v,clamp(+m.d||0,0,400),e,!!m.h,W[m.w]?m.w:e.ws[e.wi]);return}
  if(m.k==='fall'){if(e.alive)damage(e,999,null,false,'');return}
  if(m.k==='vh'){const v=OB.vaults[m.vt];if(v&&e.alive)vaultDmg(v,clamp(+m.d||0,0,200),e);return}
  if(m.k==='em'){if(CZ&&CZ.EMOTES[m.id]&&emoteStart(e,m.id))others({k:'em',o:idx(e),id:m.id},pid);return}
  if(m.k==='quit'){toBot(pid);return}
 }
 function toBot(pid){const e=X.remote.get(pid);if(!e)return;X.remote.delete(pid);buf.delete(e);e.bot=true;e.bunny=true;e.owner=null;if(BS)try{BS.add({id:idx(e),team:e.team})}catch(x){}}
 function snapshot(){return{k:'s',t:R2(G.time),g:[G.rs,R2(G.rt),R2(G.rtime||0),G.sa,G.sb,G.round],
  e:ents.map(e=>[R2(e.pos[0]),R2(e.pos[1]),R2(e.pos[2]),R2(e.vel[0]),R2(e.vel[1]),R2(e.vel[2]),R3(e.yaw),R3(e.pitch),R2(e.h),Math.ceil(e.hp),e.alive?1:0,e.wi,e.life|0,e.k,e.d,(e.ground?2:0)|(e.ads?1:0)|(e.slide>0?4:0)|(e.rl>0?8:0)]),gd:gdSnap(),ds:dsSnap(),mo:modeSnap()}}

 // ---- guest side ----
 function fx(m){const e=ents[m.o];if(!e||e===P)return;e.flash=.05;
  const w=W[m.w];if(w&&w.melee){e.swing=.3;sndAt(m.w,eye(e));return}sndAt(m.w,eye(e));const mz=muzzle(e);for(const b of m.b){tracers.push(w&&w.pierce?{a:mz,b,t:.22,w:.05,c:hx(AC_[m.w])}:{a:mz,b,t:.06});dsShotFx(eye(e),b,m.w)}}
 function guestMsg(m){
  if(m.k==='start'){guestStart(m);return}
  if(!X.guest)return;
  if(m.k==='s'){lastSnap=m;const g=m.g;
   if(g[0]!==G.rs){if(g[0]==='pre')showMsg(tr('c.round',{n:g[5]}),tr('c.score',{a:g[3],b:g[4]}),2.5);else if(g[0]==='live'&&G.rs==='pre'){showMsg(tr('c.fight'),'',1);snd('go')}
    else if(g[0]==='post'&&isRounds())showMsg(tr(g[4]>G.sb?'c.redRound':'c.blueRound'),tr('c.score',{a:g[3],b:g[4]}),3)}
   if(g[5]!==G.round&&UIX)UIX.hud.setRound(g[5]);if(m.gd)try{gdApply(m.gd)}catch(x){console.warn("gdApply",x)}if(m.ds!=null)try{dsApply(m.ds)}catch(x){}if(m.mo)try{modeApply(m.mo)}catch(x){console.warn('modeApply',x)}
   [G.rs,G.rt,G.rtime,G.sa,G.sb,G.round]=g;
   m.e.forEach((s,i)=>{const e=ents[i];if(!e)return;const alive=!!s[10],life=s[12];
    e.hp=s[9];e.k=s[13];e.d=s[14];
    if(e===P){
     if(life!==e.life&&alive){spawn(P,[s[0],s[1],s[2],s[6]]);e.life=life;buildSlots()}
     else if(e.alive&&!alive){e.alive=false;e.dead=0}
     return}
    if(life!==e.life){e.life=life;e.dead=0;push(e,{reset:1,pos:[s[0],s[1],s[2]],vel:[s[3],s[4],s[5]],yaw:s[6],pitch:s[7],h:s[8]})}
    else push(e,{pos:[s[0],s[1],s[2]],vel:[s[3],s[4],s[5]],yaw:s[6],pitch:s[7],h:s[8]});
    if(e.alive&&!alive)e.dead=0;e.alive=alive;if(s[11]!==e.wi&&s[11]>=0&&s[11]<3){e.wi=s[11]}const f=s[15];e.ground=!!(f&2);e.ads=!!(f&1);e.slide=f&4?.5:0;e.rl=f&8?1:0});
   return}
  if(m.k==='sh'){fx(m);return}
  if(m.k==='gx'){gdNetFx(m);return}
  if(m.k==='rk'){const o=ents[m.o];if(o&&o!==P){const w=W[m.w]&&W[m.w].proj?m.w:'rl';rockets.push({p:m.p,v:m.v,o,t:0,w});sndAt(w,m.p)}return}
  if(m.k==='kill'){const v=ents[m.v],by=m.by>=0?ents[m.by]:null;if(v&&v.alive){if(v===P)P.killer=by;kill(v,by,m.w||null,!!m.h)}return}
  if(m.k==='dmg'){const by=m.by>=0?ents[m.by]:null;G.vig=min(1,G.vig+m.d*DMG_SCALE/60);snd('hurt',.6);UIX&&UIX.hud.damage(uiDamageDir(by));return}
  if(m.k==='em'){const e=ents[m.o];if(e&&e!==P&&CZ&&CZ.EMOTES[m.id])emoteStart(e,m.id);return}
  if(m.k==='end'){if(m.s){G.sa=m.s[0];G.sb=m.s[1]}if(m.w!=null)OB.win=m.w;X.onEnd(false);return}
  if(m.k==='abort'){toLobby(null);return}
 }
 X.guestUpdate=dt=>{clock+=dt;
  G.time+=dt;G.msgT-=dt;G.vig=max(0,(G.vig||0)-dt*1.5);G.hm=max(0,(G.hm||0)-dt*5);
  for(const e of ents){if(e===P){entTimers(e,dt);continue}e.cd-=dt;e.flash-=dt;e.swing-=dt;e.swap-=dt;e.kick*=Math.exp(-dt*12);e.walk+=hyp(e.vel[0],e.vel[2])*dt*1.7;if(typeof ANIM!=='undefined')ANIM.tick(e,W[e.ws[e.wi]],dt);if(!e.alive)e.dead+=dt;interp(e)}
  if(P.alive)playerUpdate(dt);
  for(let i=rockets.length;i--;){const r=rockets[i];r.t+=dt;const rg=W[r.w||'rl'].grav;if(rg)r.v[1]-=rg*dt;const st=scl(r.v,dt),L=len(st),d=scl(st,1/L);const h=trace(r.o,r.p,d,L);
   if(h.t<L||r.t>4){rockets.splice(i,1);explode(add(r.p,scl(d,max(0,h.t-.15))),r.o,r.w);continue}
   r.p=add(r.p,st);if(rnd()<.8)parts.push({p:r.p.slice(),v:[(rnd()-.5),(rnd()-.5)+.5,(rnd()-.5)],t:.6,l:.6,s:.18,c:[.8,.8,.82],g:-1,e:0})}
  for(let i=parts.length;i--;){const q=parts[i];q.t-=dt;if(q.t<=0){parts.splice(i,1);continue}q.v[1]-=q.g*dt;q.p=add(q.p,scl(q.v,dt));if(q.p[1]<0){q.p[1]=0;q.v[1]*=-.3;q.v[0]*=.7;q.v[2]*=.7}}
  for(let i=tracers.length;i--;)if((tracers[i].t-=dt)<=0)tracers.splice(i,1);
  let fc=0;for(const f of feed)if((f.t-=dt)<=0)fc=1;if(fc){feed=feed.filter(f=>f.t>0);renderFeed()}
  cosmTick(dt);secretTick();gdGuestUpdate(dt);dsUpdate(dt);modeGuestTick(dt)};
 // network send loop (both roles)
 X.tick=dt=>{if(!X.on||G.state!=='play')return;sendT-=dt;
  if(X.guest){if(sendT<=0){sendT=1/30;if(P.alive)send({k:'p',l:P.life,p:P.pos.map(R3),v:P.vel.map(R2),y:R3(P.yaw),pi:R3(P.pitch),h:R2(P.h),wi:P.wi,f:(P.ads?1:0)|(P.ground?2:0)|(P.slide>0?4:0)|(P.rl>0?8:0)},null,true)}}
  else if(sendT<=0){sendT=1/20;send(snapshot(),null,true)}};
 // leaving a running match from the pause menu
 // gadgets (src/core/085-gadgets.js): guest use -> host, host one-off visuals -> guests (reliable channel)
 X.gu=m=>{if(X.on&&X.guest)send(Object.assign({k:'gu'},m))};
 X.gx=m=>{if(X.on&&!X.guest)send(Object.assign({k:'gx'},m))};
 // vault raid: a guest's own hit on a vault -> host
 X.vh=(t,d)=>{if(X.on&&X.guest)send({k:'vh',vt:t,d})};// (key t is taken by the transport)
 X.emote=(e,id)=>{if(!X.on)return;if(X.guest)send({k:'em',id});else others({k:'em',o:idx(e),id})};
 X.quit=()=>{if(!X.on)return;if(X.guest)send({k:'quit'});else send({k:'abort'});toLobby(null)};

 if(N){
  if(window.I18N)I18N.add({en:{'n.clickplay':'Click to play'},ru:{'n.clickplay':'Кликните, чтобы играть'}});
  N.on('hoststart',hostStart);
  N.on('game',(m,from)=>{if(N.role==='host')hostMsg(m,from);else guestMsg(m)});
  N.on('peerleave',pid=>{if(X.on&&!X.guest)toBot(pid)});
  N.on('hostlost',()=>{if(X.on&&X.guest){reset();G.state='menu';$('hud').style.display='none';if(UIX){UIX.hud.hide();if(UIX.hideAll)UIX.hideAll()}N.show()}});
  if(UIX)UIX.on('quit',()=>{if(X.on)X.quit()});
 }
 return X;
})();
