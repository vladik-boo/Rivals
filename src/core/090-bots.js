// bots
function pathDir(b,goal,dt){
 const gi=cellOf(goal[0],goal[2]),si=cellOf(b.pos[0],b.pos[2]);b.pt-=dt;
 if(!b.path||b.pg!==gi||b.pt<=0){b.path=astar(si,gi);b.pg=gi;b.pt=.9+rnd()*.6;b.pi=0}
 const p=b.path;while(b.pi<p.length&&hyp(p[b.pi].x-b.pos[0],p[b.pi].z-b.pos[2])<.6)b.pi++;
 if(b.pi>=p.length){const v=[goal[0]-b.pos[0],goal[2]-b.pos[2]],L=hyp(...v)||1;return[v[0]/L,v[1]/L]}
 if(b.pi+1<p.length&&p[b.pi+1].h<=b.pos[1]+.5&&p[b.pi].h<=b.pos[1]+.5)b.pi+= hyp(p[b.pi].x-b.pos[0],p[b.pi].z-b.pos[2])<1.2?1:0;
 const wp=p[b.pi],v=[wp.x-b.pos[0],wp.z-b.pos[2]],L=hyp(...v)||1;
 if(wp.h>b.pos[1]+.62&&L<1.6)b.wj=1;
 return[v[0]/L,v[1]/L];
}
function botUpdate(b,dt){
 const D=DIFF[OPT.diff],w=W[b.ws[b.wi]],frz=G.rs==='pre';b.wj=0;
 b.tk-=dt;
 if(b.tk<=0){b.tk=.16+rnd()*.12;let best=null,bs=1e9;const be=eye(b);
  for(const o of ents){if(o===b||!o.alive||!enemy(b,o))continue;const c=[o.pos[0],o.pos[1]+o.h-.4,o.pos[2]],v=sub(c,be),d=len(v);if(d>95)continue;let s=d*(o===b.aggro?.5:1);if(s<bs&&!rayWorld(be,scl(v,1/d),d)&&!smokeBlocks(be,c)){bs=s;best=o}}
  if(best!==b.tgt){b.tgt=best;if(best)b.react=D.react*(.7+rnd()*.6)}
  if(best){b.ls=best.pos.slice();b.lst=0}}
 b.lst+=dt;if(b.tgt&&!b.tgt.alive)b.tgt=null;
 let wish=[0,0],jump=false,sp=7.2;const t=b.tgt;
 if(t){const v=[t.pos[0]-b.pos[0],t.pos[2]-b.pos[2]],d=hyp(...v)||1,n=[v[0]/d,v[1]/d];
  b.stT-=dt;if(b.stT<=0){b.stT=.4+rnd()*1.1;b.st=rnd()<.5?-1:1;if(rnd()<D.jump)jump=true}
  let mv=[0,0];if(d>w.pr+3||w.melee)mv=pathDir(b,t.pos,dt);else if(d<w.pr-3)mv=[-n[0],-n[1]];
  const s=w.melee?0:.85;wish=[mv[0]+-n[1]*b.st*s,mv[1]+n[0]*b.st*s];if(w.melee)sp=8.4;
 }else{let goal=null;if(b.ls&&b.lst<5)goal=b.ls;else{let nd=1e9;for(const o of ents)if(o.alive&&enemy(b,o)){const d=hyp(o.pos[0]-b.pos[0],o.pos[2]-b.pos[2]);if(d<nd){nd=d;goal=o.pos}}}
  if(goal&&hyp(goal[0]-b.pos[0],goal[2]-b.pos[2])>1.5){wish=pathDir(b,goal,dt);sp=9}
  if(b.ammo[b.wi]<w.mag*.5)reload(b)}
 const wl=hyp(...wish);if(wl>0)wish=[wish[0]/wl*sp,wish[1]/wl*sp];
 if(wl>0&&hyp(b.vel[0],b.vel[2])<1.2&&b.ground){b.stk+=dt;if(b.stk>.35){jump=true;b.st=-b.st;b.pt=0;b.stk=0}}else b.stk=0;
 if(frz)wish=[0,0],jump=false;
 // aim
 let dy=b.yaw,dp=0;
 if(t){b.aoT-=dt;const be=eye(b),dist=len(sub(t.pos,b.pos));if(b.aoT<=0){b.aoT=.3+rnd()*.35;const e=D.err*dist*(1+hyp(t.vel[0],t.vel[2])*.06);b.ao=[(rnd()-.5)*2*e,(rnd()-.5)*e,(rnd()-.5)*2*e]}
  const ty=w.proj?.2:(OPT.diff==2&&rnd()<.02?t.h-.25:t.h-.6),tp=[t.pos[0]+b.ao[0],t.pos[1]+ty+b.ao[1],t.pos[2]+b.ao[2]],v=sub(tp,be);
  dy=atan2(-v[0],-v[2]);dp=atan2(v[1],hyp(v[0],v[2]));}
 else if(wl>0)dy=atan2(-wish[0],-wish[1]);
 const k=min(1,dt*D.turn);b.yaw+=wrap(dy-b.yaw)*k;b.pitch+=(dp-b.pitch)*k;
 if(t&&!frz){b.react-=dt;const err=abs(wrap(dy-b.yaw))+abs(dp-b.pitch),d=len(sub(t.pos,b.pos));
  if(b.react<=0&&err<(w.scope?.02:max(.04,1/d))&&(!w.melee||d<3))tryFire(b)}
 phys(b,dt,wish,jump||b.wj,false);
}


// ---- BOTS module glue (from src/bots/_core-glue.js)
let BS=null;
function botsInit(){
 BS=null;if(typeof BOTS==='undefined')return;
 const ext=typeof MAPS!=='undefined'&&MAPS.nav&&MAP.src?MAPS.nav(MAP.src):null;
 const nav=ext||{
  path:(a,b)=>{const p=astar(cellOf(a[0],a[2]),cellOf(b[0],b[2]));let h=a[1];
   return p.length?p.map(q=>{const f=q.h-h>.62?1:0;h=q.h;return[q.x,q.h,q.z,f]}):null},
  random:r=>{const N=MAP.nav;for(let i=0;i<200;i++){const c=(r()*N.nx*N.nz)|0;if(N.h[c]<1.5)return[N.ox+c%N.nx+.5,N.h[c],N.oz+((c/N.nx)|0)+.5]}return[0,0,0]}};
 BS=BOTS.create({nav,map:{cover:MAP.cover,patrol:MAP.patrol},weapons:W,
  world:{los:gdLos},
  difficulty:['easy','normal','hard'][OPT.diff]||'normal',seed:(rnd()*1e9)|0});
 ents.forEach((e,i)=>{if(e.bot)BS.add({id:i,team:e.team})});
}
function botsUpdate(dt){
 const snap={time:G.time,entities:ents.map((e,i)=>{const w=W[e.ws[e.wi]];return{id:i,team:e.team,alive:e.alive,hp:e.hp,maxHp:100,
  pos:e.pos,vel:e.vel,yaw:e.yaw,pitch:e.pitch,eye:e.h-.18,weapon:e.ws[e.wi],weapons:e.ws,
  mag:w.melee?1:e.ammo[e.wi],magSize:w.melee?1:w.mag,reloading:e.rl>0,goal:e.goal||null}})};
 const cm=BS.update(dt,snap),frz=G.rs==='pre';
 ents.forEach((b,i)=>{if(!b.bot||!b.alive)return;const c=cm.get(i);if(!c)return;
  if(objOn())modeBotCmd(b,i,c);
  if(c.weapon){const k=b.ws.indexOf(c.weapon);if(k>=0)switchW(b,k)}
  if(c.reload)reload(b);
  b.yaw=c.yaw+gdJit(b,0);b.pitch=c.pitch+gdJit(b,1);
  const sp=(c.crouch?3.6:c.sprint?9.6:7.2)*(W[b.ws[b.wi]].mv||1),wish=frz?[0,0]:[c.moveX*sp,c.moveZ*sp];
  if(c.fire&&!frz)tryFire(b);
  phys(b,dt,wish,!frz&&c.jump,c.crouch);
 });
}
