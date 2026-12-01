// physics / raycast
const RAD=.38;
function rayAABB(o,d,a,b,mx){let t0=0,t1=mx,ax=-1,sg=0;for(let k=0;k<3;k++){if(abs(d[k])<1e-9){if(o[k]<a[k]||o[k]>b[k])return null;continue}const iv=1/d[k];let ta=(a[k]-o[k])*iv,tb=(b[k]-o[k])*iv,s=-1;if(ta>tb){const q=ta;ta=tb;tb=q;s=1}if(ta>t0){t0=ta;ax=k;sg=s}if(tb<t1)t1=tb;if(t0>t1)return null}if(ax<0)return null;const n=[0,0,0];n[ax]=sg;return{t:t0,n}}
function rayWorld(o,d,mx){let best=null;for(const b of MAP.col){const r=rayAABB(o,d,b.a,b.b,best?best.t:mx);if(r){best=r;r.b=b}}return best}
const overl=(e,b)=>e.pos[0]+RAD>b.a[0]&&e.pos[0]-RAD<b.b[0]&&e.pos[2]+RAD>b.a[2]&&e.pos[2]-RAD<b.b[2]&&e.pos[1]+e.h>b.a[1]&&e.pos[1]<b.b[1];
function blockedAt(e,y){const o=e.pos[1];e.pos[1]=y+.001;const r=MAP.col.some(b=>overl(e,b));e.pos[1]=o;return r}
function moveEnt(e,dt){
 for(const ax of[0,2]){e.pos[ax]+=e.vel[ax]*dt;
  for(const b of MAP.col){if(!overl(e,b))continue;const up=b.b[1]-e.pos[1];
   if(up>0&&up<=(e.ground?.62:.3)&&!blockedAt(e,b.b[1])){e.pos[1]=b.b[1];e.sm=(e.sm||0)+up;continue}
   e.pos[ax]=e.pos[ax]<(b.a[ax]+b.b[ax])/2?b.a[ax]-RAD-1e-4:b.b[ax]+RAD+1e-4;e.vel[ax]=0}}
 const py=e.pos[1];e.pos[1]+=e.vel[1]*dt;const was=e.wasG;
 for(const b of MAP.col){if(!overl(e,b))continue;if(py+e.h<=b.a[1]+.05&&e.vel[1]>0){e.pos[1]=b.a[1]-e.h-1e-4;e.vel[1]=0}else{e.pos[1]=b.b[1];if(e.vel[1]<-9&&!was)e.land=1;e.vel[1]=0;e.ground=true}}
}
function phys(e,dt,wish,jump,crouch){
 if(e.root>0){wish=[0,0];jump=false}else if(e.stun>0)wish=[wish[0]*.6,wish[1]*.6]; // gadgets: snare trap roots, firecracker slows
 const th=e.slide>0?1.0:crouch?1.25:1.8;if(th>e.h&&blockedAt(e,e.pos[1]+.05)){}else e.h+=(th-e.h)*min(1,dt*12);
 // jump buffer (a tap just before landing still jumps) + coyote time (just after leaving a ledge)
 if(jump&&!e.jw)e.jb=.2;e.jw=jump;e.jb=(e.jb||0)-dt;e.coy=e.ground?.1:(e.coy||0)-dt;
 if(e.jb>0&&e.coy>0&&e.vel[1]<=.1){e.vel[1]=7.3;e.ground=false;e.jb=0;e.coy=0;e.slide=0;e.jumped=1}else if(jump&&e.ground&&e.jw&&e.vel[1]<=.1&&e.bunny){e.vel[1]=7.3;e.ground=false}
 const acc=e.ground?(e.slide>0?3:62):14,dx=wish[0]-e.vel[0],dz=wish[1]-e.vel[2],L=hyp(dx,dz),mv=acc*dt;
 if(L<=mv){e.vel[0]=wish[0];e.vel[2]=wish[1]}else{e.vel[0]+=dx/L*mv;e.vel[2]+=dz/L*mv}
 e.vel[1]=max(e.vel[1]-22*dt,-45);
 // ground is re-detected over all substeps (resetting per substep lost it on flat ground -> jumps were ignored)
 e.wasG=e.ground;e.ground=false;const n=Math.ceil(dt/.01);for(let i=0;i<n;i++)moveEnt(e,dt/n);
 e.sm=(e.sm||0)*Math.exp(-dt*14);
 if(e.pos[1]<-15&&e.alive)damage(e,999,null,false,'');
}

