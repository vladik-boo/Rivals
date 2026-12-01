// destruction: bullet impacts chip walls and floors (dents, chips, dust), explosions leave scorch craters and flying debris,
// and small cover (wooden crates and stalls, sandbags, plastic barriers, low brick walls) can be shot apart or blown up.
// Big structure (outer walls, buildings, stairs, anything with solid cover resting on it) never breaks, so maps stay playable.
// Breakable cover comes back each round, and in free-for-all after DS_BACK seconds once nobody stands in its spot.
// Online the host owns the hit points; guests get the broken/cracked state in every snapshot (dsSnap -> dsApply).
const DS_MAT={wood:{hp:150,bm:.4},plastic:{hp:170,bm:.35},sand:{hp:240,bm:.25},brick:{hp:340,bm:.08}};
const DS_EXP=3,DS_BACK=35,DS_DEB=150;
let debris=[];
const dsC=b=>b?b.dc||b.c:[.55,.55,.55];
// which boxes can break: soft material, small footprint, short, nothing unbreakable resting on top
function dsInit(m){
 m.brk=[];const C=m.col;
 for(let i=1;i<C.length;i++){const b=C[i],D=DS_MAT[b.mat];if(!D)continue;
  const w=b.b[0]-b.a[0],d=b.b[2]-b.a[2],h=b.b[1]-b.a[1];
  if(w*d>9||h>2.7||min(w,d)<.18||(b.mat==='brick'&&(h>1.6||b.a[1]>.05||min(w,d)<.9)))continue;b.br={hp:D.hp,mx:D.hp,bm:D.bm,dead:0,st:0,up:[]}}
 const ov=(p,q)=>p.a[0]<q.b[0]-.02&&p.b[0]>q.a[0]+.02&&p.a[2]<q.b[2]-.02&&p.b[2]>q.a[2]+.02;
 for(const b of C)if(b.br)for(const q of C)if(q!==b&&abs(q.a[1]-b.b[1])<.06&&ov(b,q))b.br.up.push(q);
 for(let ch=1;ch;){ch=0;for(const b of C)if(b.br&&b.br.up.some(q=>!q.br)){b.br=null;ch=1}}
 C.forEach((b,i)=>{if(b.br){b.br.i=i;m.brk.push(b)}});
}
// mesh of the standing boxes (+ decoration), rebuilt when something breaks or gets visibly cracked
function mapMesh(m){
 if(m.groups)for(const g of m.groups){gl.deleteBuffer(g.vao.b);gl.deleteVertexArray(g.vao.v)}
 const gr={};for(const b of m.all.concat(m.dec)){if(b.br&&b.br.dead)continue;const k=texOK&&b.t?b.t+'|'+b.s:'';(gr[k]=gr[k]||{t:texOK?b.t:null,s:b.s||1,v:[]});
  const c=b.br&&b.br.st?scl(b.c,1-b.br.st*.17):b.c;boxV(gr[k].v,...b.a,...b.b,c,b.p)}
 m.groups=Object.values(gr).map(g=>({tex:g.t,scale:g.s,vao:mkV(g.v)}));m.dirty=0;
}
// keep the core grid (fallback bot nav) in step with what still stands
function dsNav(b){const N=MAP.nav,r=.42;if(!N)return;
 for(let j=max(0,Math.floor(b.a[2]-r-N.oz));j<=min(N.nz-1,Math.floor(b.b[2]+r-N.oz));j++)for(let i=max(0,Math.floor(b.a[0]-r-N.ox));i<=min(N.nx-1,Math.floor(b.b[0]+r-N.ox));i++){
  const x=N.ox+i+.5,z=N.oz+j+.5;let t=0;for(const q of MAP.col)if(q.b[1]>0&&x>q.a[0]-r&&x<q.b[0]+r&&z>q.a[2]-r&&z<q.b[2]+r&&q.b[1]>t)t=q.b[1];N.h[j*N.nx+i]=t}}
function dsCol(){MAP.col=MAP.all.filter(b=>!(b.br&&b.br.dead))}
function dsBreak(b,fx=true){const r=b.br;if(!r||r.dead)return;r.dead=1;r.hp=0;r.back=DS_BACK;dsCol();dsNav(b);MAP.dirty=1;
 decals=decals.filter(d=>d.b!==b);for(const q of debris)q.rest=0; // anything lying on top falls
 if(fx){const c=[(b.a[0]+b.b[0])/2,(b.a[1]+b.b[1])/2,(b.a[2]+b.b[2])/2],sz=sub(b.b,b.a),n=clamp(Math.round(sz[0]*sz[1]*sz[2]*5),8,22);
  for(let i=0;i<n;i++)dsChunk([b.a[0]+rnd()*sz[0],b.a[1]+rnd()*sz[1],b.a[2]+rnd()*sz[2]],add(scl(nrm([rnd()-.5,rnd()*.8,rnd()-.5]),2+rnd()*5),[0,2,0]),.1+rnd()*.2,dsC(b));
  burst(c,14,scl(dsC(b),.9),3,.35,1,-1.5);sndAt('brk',c)}
 for(const q of r.up)dsBreak(q,fx);
 if(typeof BS!=='undefined'&&BS&&fx)try{BS.onNoise(b.a,25)}catch(x){}}
function dsRestore(b){const r=b.br;if(!r)return;r.dead=0;r.hp=r.mx;r.st=0;dsCol();dsNav(b);MAP.dirty=1}
// hit points (host / offline only): a cracked look at 2/3 and 1/3 health, then it breaks
function dsDmg(b,dm){const r=b&&b.br;if(!r||r.dead||NETG.guest||dm<=0)return;r.hp-=dm;if(r.hp<=0){dsBreak(b);return}
 const st=r.hp<r.mx/3?2:r.hp<r.mx*2/3?1:0;if(st!==r.st){r.st=st;MAP.dirty=1;dsDust(b,6)}}
function dsDust(b,n){const s=sub(b.b,b.a);for(let i=0;i<n;i++)dsChunk([b.a[0]+rnd()*s[0],b.b[1],b.a[2]+rnd()*s[2]],[(rnd()-.5)*3,2+rnd()*2,(rnd()-.5)*3],.06+rnd()*.06,dsC(b))}
function dsChunk(p,v,s,c){if(debris.length>=DS_DEB)debris.shift();const k=.75+rnd()*.35;
 debris.push({p,v,s:[s*(.6+rnd()*.8),s*(.4+rnd()*.6),s*(.6+rnd()*.8)],c:[c[0]*k,c[1]*k,c[2]*k],r:[rnd()*6,rnd()*6],w:[(rnd()-.5)*14,(rnd()-.5)*14],t:5+rnd()*3,rest:0})}
function dsDecal(p,n,b,s,c,flat,lay=1){const ax=n[0]?0:n[1]?1:2,base=add(p,scl(n,.006));
 for(let k=0;k<lay;k++){if(decals.length>120)decals.shift();const f=1-k/(lay+.5),sz=[s*f*(.8+rnd()*.4),s*f*(.8+rnd()*.4),s*f*(.8+rnd()*.4)];sz[ax]=.01+k*.002;
  const o=k?[(rnd()-.5)*s*.15,0,(rnd()-.5)*s*.15]:[0,0,0];o[ax]=k*.002;
  decals.push({m:M(T(...add(base,o)),ax===1&&flat?RY(rnd()*PI):I(),S(...sz)),c:scl(c,1-k/(lay+1)),b})}}
// a bullet meets a wall or the floor: a dent (darkened surface colour), chips that bounce, a little dust
function dsImpact(p,n,b,wk,dmg){if(!n)return;const w=W[wk]||{},c=dsC(b),big=min(1,(dmg||20)/60);
 burst(add(p,scl(n,.05)),3,[1,.85,.4],3,.05,.2,14,1);
 burst(add(p,scl(n,.08)),2+big*3|0,scl(c,1.1),1.2+big,.09+big*.1,.5+big*.3,-.6);
 const k=w.pel?rnd()<.4?1:0:1+big*3|0;for(let i=0;i<k;i++)dsChunk(add(p,scl(n,.06)),add(scl(n,1.5+rnd()*2.5),[(rnd()-.5)*2.4,1+rnd()*2,(rnd()-.5)*2.4]),.03+big*.04,c);
 dsDecal(p,n,b,.09+big*.12,scl(c,.42),1,2);
 if(b&&b.br)dsDmg(b,(dmg||0)*b.br.bm)}
// another player's shot seen online: find the surface behind the tracer end for the same effect
function dsShotFx(a,p,wk){const v=sub(p,a),L=len(v);if(L<.1)return;const d=scl(v,1/L),h=rayWorld(a,d,L+.25);if(h&&h.t>L-.3)dsImpact(add(a,scl(d,h.t)),h.n,h.b,wk,W[wk]?W[wk].dmg*(W[wk].pel?.3:1):20)}
// explosion: scorch crater on the floor / nearby walls, a ring of flying debris, heavy damage to breakable cover
function dsBlast(pt,R,dmg){
 const dn=rayWorld(add(pt,[0,.2,0]),[0,-1,0],1.6);
 if(dn){const f=add(pt,[0,.2-dn.t,0]),c=dsC(dn.b);dsDecal(f,[0,1,0],dn.b,R*.55,scl(c,.42),1,3);
  for(let i=0;i<6;i++){const a=rnd()*PI*2,r=R*(.15+rnd()*.25);dsDecal(add(f,[cos(a)*r,0,sin(a)*r]),[0,1,0],dn.b,R*(.12+rnd()*.12),scl(c,.3),1)}
  for(let i=0;i<12;i++){const a=rnd()*PI*2,sp=3+rnd()*6;dsChunk(add(f,[cos(a)*.4,.1,sin(a)*.4]),[cos(a)*sp*.6,4+rnd()*5,sin(a)*sp*.6],.05+rnd()*.11,c)}
  burst(f,8,scl(c,1.05),4,.3,1.2,-1)}
 for(const d of[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]]){const h=rayWorld(pt,d,1.4);if(h&&h.b!==(dn&&dn.b)){const q=add(pt,scl(d,h.t)),c=dsC(h.b);dsDecal(q,h.n,h.b,R*.42,scl(c,.4),0,2);for(let i=0;i<5;i++)dsChunk(add(q,scl(h.n,.1)),add(scl(h.n,3+rnd()*4),[(rnd()-.5)*3,2+rnd()*3,(rnd()-.5)*3]),.05+rnd()*.1,c)}}
 if(!MAP.brk||NETG.guest)return;
 for(const b of MAP.brk){if(b.br.dead)continue;const q=[clamp(pt[0],b.a[0],b.b[0]),clamp(pt[1],b.a[1],b.b[1]),clamp(pt[2],b.a[2],b.b[2])],d=len(sub(q,pt));if(d>R)continue;
  dsDmg(b,dmg*DS_EXP*(1-d/R*.7))}}
function dsUpdate(dt){
 if(MAP&&MAP.brk&&!NETG.guest&&G.mode&&!isRounds())for(const b of MAP.brk){const r=b.br;if(!r.dead||(r.back-=dt)>0)continue;
  if(ents.some(e=>e.alive&&overl(e,b))){r.back=1;continue}dsRestore(b);burst([(b.a[0]+b.b[0])/2,b.b[1],(b.a[2]+b.b[2])/2],8,[.9,.9,.85],2,.2,.6,-1)}
 for(let i=debris.length;i--;){const q=debris[i];if((q.t-=dt)<=0){debris.splice(i,1);continue}if(q.rest)continue;
  q.v[1]-=22*dt;const o=q.p;q.p=add(o,scl(q.v,dt));q.r[0]+=q.w[0]*dt;q.r[1]+=q.w[1]*dt;
  const hs=q.s[1]/2;for(const b of MAP.col){if(q.p[0]<b.a[0]||q.p[0]>b.b[0]||q.p[2]<b.a[2]||q.p[2]>b.b[2]||q.p[1]-hs>b.b[1]||q.p[1]<b.a[1])continue;
   if(o[1]-hs>=b.b[1]-.05){q.p[1]=b.b[1]+hs;q.v[1]*=-.28;q.v[0]*=.55;q.v[2]*=.55;q.w=scl(q.w,.5);if(abs(q.v[1])<.8&&hyp(q.v[0],q.v[2])<.5){q.rest=1;q.r[0]=Math.round(q.r[0]/(PI/2))*PI/2}}
   else{q.p=[o[0],q.p[1],o[2]];q.v[0]*=-.35;q.v[2]*=-.35}break}
  if(q.p[1]<-5)q.t=0}}
function dsDraw(){for(const d of decals)cube(d.m,d.c);
 for(const q of debris){const k=min(1,q.t/.6);cube(M(T(...q.p),RY(q.r[1]),RX(q.r[0]),S(q.s[0]*k,q.s[1]*k,q.s[2]*k)),q.c)}}
function dsReset(){debris=[];decals=[];if(!MAP||!MAP.brk)return;let ch=0;for(const b of MAP.brk){const r=b.br;if(r.dead||r.hp<r.mx){r.dead=0;r.hp=r.mx;r.st=0;ch=1}}if(ch){dsCol();for(const b of MAP.brk)dsNav(b);MAP.dirty=1}}
// online: one char per breakable box, 0-2 = crack stage, 3 = broken
const dsSnap=()=>MAP&&MAP.brk?MAP.brk.map(b=>b.br.dead?3:b.br.st).join(''):'';
function dsApply(s){if(!MAP||!MAP.brk||typeof s!=='string'||s.length!==MAP.brk.length)return;
 MAP.brk.forEach((b,i)=>{const v=+s[i],r=b.br;if(v===3){if(!r.dead)dsBreak(b)}else{if(r.dead)dsRestore(b);if(r.st!==v){r.st=v;MAP.dirty=1}}})}
const dsState=()=>({breakable:MAP&&MAP.brk?MAP.brk.length:0,broken:MAP&&MAP.brk?MAP.brk.filter(b=>b.br.dead).length:0,cracked:MAP&&MAP.brk?MAP.brk.filter(b=>!b.br.dead&&b.br.st).length:0,
 decals:decals.length,debris:debris.length,boxes:MAP&&MAP.brk?MAP.brk.map(b=>({i:b.br.i,mat:b.mat,hp:b.br.hp,dead:!!b.br.dead,c:[(b.a[0]+b.b[0])/2,(b.a[1]+b.b[1])/2,(b.a[2]+b.b[2])/2],top:b.b[1]})):[]});
