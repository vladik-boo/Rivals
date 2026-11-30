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
  for(const o of ents){if(o===b||!o.alive||!enemy(b,o))continue;const c=[o.pos[0],o.pos[1]+o.h-.4,o.pos[2]],v=sub(c,be),d=len(v);if(d>95)continue;let s=d*(o===b.aggro?.5:1);if(s<bs&&!rayWorld(be,scl(v,1/d),d)){bs=s;best=o}}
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

