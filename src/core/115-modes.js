// objective game modes: Capture the Flag (ctf), Vault Raid (heist), Wipeout (wipe), Last Stand (sd, battle royale)
// Host-authoritative like the rest of the rules: the host runs modeUpdate, guests get modeSnap() through the net snapshot.
// Map objective points come from MAPS.get(id).obj = {flag:{a,b}, safe:{a,b}, mid, big} (team a = blue = team 0);
// maps without them get points derived from the team spawns.
const MODE_CFG={ctf:{goal:3,time:480,resp:4},heist:{time:300,resp:4},wipe:{time:300,resp:3},sd:{hold:20,shrink:110,rmin:5,dps:12}};
const VAULT_W=2.2,VAULT_H=1.8,FLAG_R=1.6;
const OB={flags:[],vaults:[],zone:null,tA:0,win:-1,ev:0,sdOut:0,annT:0};
const objOn=()=>!!(G.mode&&G.mode.obj);
const modeK=()=>G.mode&&G.mode.obj;
const isTeam=()=>!G.mode||!G.mode.ffa;
// snap a point to walkable ground near it (core nav heightmap: lowest nearby cell around the point's own floor)
function objSnap(p){const N=MAP.nav;if(!N)return p.slice();const ci=clamp(Math.floor(p[0]-N.ox),1,N.nx-2),cj=clamp(Math.floor(p[2]-N.oz),1,N.nz-2);
 let best=null,bd=1e9;for(let r=0;r<10&&!best;r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){if(i<1||j<1||i>=N.nx-1||j>=N.nz-1)continue;const h=N.h[j*N.nx+i];
  if(abs(h-(p[1]||0))>.7)continue;let ok=1;for(let b=-1;b<=1&&ok;b++)for(let a=-1;a<=1;a++)if(abs(N.h[(j+b)*N.nx+i+a]-h)>.05){ok=0;break}if(!ok)continue;
  const d=hyp(i-ci,j-cj);if(d<bd){bd=d;best=[N.ox+i+.5,h,N.oz+j+.5]}}
 return best||p.slice()}
const cen=l=>{const s=[0,0,0];for(const p of l){s[0]+=p[0];s[1]+=p[1]||0;s[2]+=p[2]}return scl(s,1/l.length)};
function objPoints(){
 const o=MAP.src&&MAP.src.obj,v=a=>Array.isArray(a)&&a.length>=3?[+a[0],+a[1]||0,+a[2]]:null;
 let A=null,B=null;
 if(MAP.sa&&MAP.sa.length&&MAP.sb&&MAP.sb.length){A=cen(MAP.sa);B=cen(MAP.sb)}
 else{const s=[...MAP.spawns].sort((a,b)=>a[2]-b[2]),n=max(1,(s.length/4)|0);A=s.length?cen(s.slice(0,n)):[0,0,-MAP.D/3];B=s.length?cen(s.slice(-n)):[0,0,MAP.D/3]}
 A[1]=0;B[1]=0;
 const fa=o&&o.flag&&v(o.flag.a),fb=o&&o.flag&&v(o.flag.b),sa=o&&o.safe&&v(o.safe.a),sb=o&&o.safe&&v(o.safe.b),mid=o&&v(o.mid);
 // derived points: the spawn centroid pulled a bit toward the middle so a base isn't inside the spawn cluster
 const pull=p=>objSnap([p[0]*.8,0,p[2]*.8]);
 return{flag:[fa||pull(A),fb||pull(B)],safe:[sa||pull(A),sb||pull(B)],mid:mid||[0,0,0],big:!!(o&&o.big)}}

// ---- vaults: real boxes in the collision world (bullets, rockets and melee hit them) ----
function vaultClear(){if(!MAP)return;MAP.all=MAP.all.filter(b=>!b.vault);MAP.col=MAP.col.filter(b=>!b.vault)}
function vaultMake(t,p,hp){const w=VAULT_W/2,b={a:[p[0]-w,p[1],p[2]-w],b:[p[0]+w,p[1]+VAULT_H,p[2]+w],c:[.3,.32,.36],p:0,vault:1,team:t,mat:'metal'};MAP.all.push(b);MAP.col.push(b);
 return{team:t,pos:p,hp,max:hp,box:b,hitT:0}}
// keep spawns out of a vault
function modeFixSpawn(e){for(const v of OB.vaults){const b=v.box,r=RAD+.05;if(e.pos[0]>b.a[0]-r&&e.pos[0]<b.b[0]+r&&e.pos[2]>b.a[2]-r&&e.pos[2]<b.b[2]+r){
 const dx=e.pos[0]-v.pos[0],dz=e.pos[2]-v.pos[2],L=hyp(dx,dz)||1;e.pos[0]=v.pos[0]+dx/L*(VAULT_W*.75+.6);e.pos[2]=v.pos[2]+dz/L*(VAULT_W*.75+.6)}}}
function vaultDmg(v,dm,by){if(!v||v.hp<=0||G.rs!=='live'||G.state!=='play')return;if(by&&by.team===v.team)return;
 v.hp=max(0,v.hp-dm);v.hitT=.12;if(by===P){G.hm=1;G.hmk=0;G.hmh=0;snd('hit',.6)}
 if(v.hp<=0){sndAt('ex',add(v.pos,[0,1,0]));burst(add(v.pos,[0,1,0]),40,[1,.75,.2],10,.25,1,8,1);modeAnn('vault',v.team)}}
// weapon hit on a box from tryFire/meleeHit (dm is raw weapon damage)
function vaultHit(b,dm,by){const v=OB.vaults.find(x=>x.box===b);if(!v||!by||by.team===v.team)return;const d=max(1,Math.round(dm*DMG_SCALE));
 if(NETG.guest){if(by===P){NETG.vh&&NETG.vh(v.team,d);G.hm=1;G.hmk=0;G.hmh=0;snd('hit',.6);v.hitT=.12}return}vaultDmg(v,d,by)}
function modeBlast(pt,R,dmg,owner){if(NETG.guest||!OB.vaults.length)return;for(const v of OB.vaults){const b=v.box,q=[clamp(pt[0],b.a[0],b.b[0]),clamp(pt[1],b.a[1],b.b[1]),clamp(pt[2],b.a[2],b.b[2])],d=len(sub(q,pt));if(d>R)continue;
 const k=1-max(0,d-1)/(R-1);if(owner&&owner.team!==v.team)vaultDmg(v,max(1,Math.round(dmg*k*DMG_SCALE)),owner)}}
// melee swing that found no fighter: maybe it hits a vault in front
function vaultMelee(e,w){if(!OB.vaults.length)return;const o=eye(e),f=fwdOf(e.yaw,e.pitch),h=rayWorld(o,f,w.rng+.4);if(h&&h.b&&h.b.vault)vaultHit(h.b,w.dmg,e)}

// ---- start / spawn ----
function modeStart(){
 vaultClear();OB.flags=[];OB.vaults=[];OB.zone=null;OB.win=-1;OB.tA=0;OB.sdOut=0;OB.annT=0;OB.last=null;G.obT=0;
 const k=modeK();if(!k){modeHud(true);return}
 const pt=objPoints();OB.pts=pt;
 if(k==='ctf')OB.flags=[0,1].map(t=>({team:t,home:pt.flag[t].slice(),pos:pt.flag[t].slice(),car:null,st:'home',dropT:0}));
 if(k==='heist'){const n=[ents.filter(e=>e.team===0).length,ents.filter(e=>e.team===1).length];OB.vaults=[0,1].map(t=>vaultMake(t,pt.safe[t].slice(),1500+800*max(1,n[1-t])))}
 if(k==='sd'){const r0=hyp(MAP.W,MAP.D)/2+2;OB.zone={c:pt.mid.slice(),r0,r:r0,t:0}}
 if(k==='wipe')G.goalW=clamp(5*max(ents.filter(e=>e.team===0).length,ents.filter(e=>e.team===1).length),8,30);
 // bot roles: about a third of each team defends
 const cnt=[0,0];for(const e of ents){const t=e.team?1:0;e.role=e.bot&&(cnt[t]++%3===2)?'def':'atk';e.goal=null;e.carry=null}
 modeHud(true);
}
function modeIntro(){const k=modeK();showMsg(tr('m.'+k),tr('m.'+k+'.how',{n:k==='wipe'?G.goalW:MODE_CFG.ctf.goal}),3.5);snd('go')}

// ---- announcements (host calls them; guests derive them from snapshot diffs) ----
function modeAnn(kind,team,who){if(G.state!=='play')return;const mine=P&&team===P.team,name=who?who.name:'';
 const col=team?'#ff6a6a':'#5fb0ff',T_=team?tr('m.red'):tr('m.blue');let txt='';
 if(kind==='take')txt=who===P?tr('m.youTook'):tr('m.took',{name,team:T_});
 else if(kind==='drop')txt=tr('m.dropped',{team:T_});
 else if(kind==='ret')txt=tr('m.returned',{team:T_});
 else if(kind==='cap'){txt=tr(team===P.team?'m.weCap':'m.theyCap');snd(team===P.team?'kill':'hurt',.8)}
 else if(kind==='vault'){txt=tr(mine?'m.ourVault':'m.theirVault')}
 else if(kind==='storm'){txt=tr('m.storm')}
 if(!txt)return;if(UIX&&UIX.hud.toast)UIX.hud.toast(txt,kind==='cap'?(team===P.team?'#7dff8a':'#ff6a6a'):col);else showMsg('',txt,2);if(kind==='take'||kind==='ret')snd('go',.6)}

// ---- host rules ----
function modeUpdate(dt){
 const k=modeK(),C=MODE_CFG[k];G.obT+=dt;
 if(k!=='sd')for(const e of ents)if(!e.alive){e.resp-=dt;if(e.resp<=0){spawn(e,pickSpawn(e,e.team));modeFixSpawn(e)}}
 if(k==='ctf')ctfUpdate(dt);
 else if(k==='heist'){for(const v of OB.vaults)v.hitT-=dt;const[a,b]=OB.vaults;G.sa=Math.round(100*(1-b.hp/b.max));G.sb=Math.round(100*(1-a.hp/a.max));
  if(a.hp<=0||b.hp<=0)return modeEnd(b.hp<=0&&a.hp>0?0:a.hp<=0&&b.hp>0?1:-1)}
 else if(k==='wipe'){if(G.sa>=G.goalW||G.sb>=G.goalW)return modeEnd(G.sa>=G.goalW?0:1)}
 else if(k==='sd')return sdUpdate(dt);
 if(G.obT>C.time){if(G.sa!==G.sb)return modeEnd(G.sa>G.sb?0:1);if(!OB.ot){OB.ot=1;showMsg(tr('m.ot'),tr('m.otHow'),2.5)}if(G.obT>C.time+120)return modeEnd(-1)}
 OB.ev-=dt;if(OB.ev<=0){OB.ev=.4;modeGoals()}
}
function modeEnd(team){if(G.state!=='play')return;OB.win=team;endMatch(modeK()==='sd'?team===ents.indexOf(P):team>=0&&team===P.team)}
function ctfUpdate(dt){
 for(const f of OB.flags){const own=f.team;
  if(f.car){const c=f.car;if(!c.alive||!ents.includes(c)){f.car=null;c.carry=null;f.st='drop';f.dropT=15;f.pos=[c.pos[0],max(0,c.pos[1]),c.pos[2]];modeAnn('drop',own);continue}
   f.pos=c.pos.slice();
   const home=OB.flags[1-own];// carrier's own flag must be home to score
   if(home.st==='home'&&hyp(c.pos[0]-home.home[0],c.pos[2]-home.home[2])<FLAG_R+.4&&abs(c.pos[1]-home.home[1])<2.2){
    f.car=null;c.carry=null;f.st='home';f.pos=f.home.slice();if(c.team)G.sb++;else G.sa++;c.caps=(c.caps||0)+1;modeAnn('cap',c.team,c);
    if(c===P&&typeof ECON!=='undefined'&&ECON.grant){ECON.grant(15);UIX&&UIX.hud.coins&&UIX.hud.coins(ECON.coins,15,false)}
    if((c.team?G.sb:G.sa)>=MODE_CFG.ctf.goal)return modeEnd(c.team)}
   continue}
  if(f.st==='drop'){f.dropT-=dt;if(f.dropT<=0){f.st='home';f.pos=f.home.slice();modeAnn('ret',own);continue}}
  for(const e of ents){if(!e.alive||e.carry)continue;if(hyp(e.pos[0]-f.pos[0],e.pos[2]-f.pos[2])>FLAG_R||abs(e.pos[1]-f.pos[1])>2.2)continue;
   if(e.team===own){if(f.st==='drop'){f.st='home';f.pos=f.home.slice();modeAnn('ret',own,e);break}}
   else{f.car=e;e.carry=f;f.st='car';modeAnn('take',own,e);break}}}
}
function sdUpdate(dt){
 const z=OB.zone,C=MODE_CFG.sd;z.t+=dt;const s=clamp((z.t-C.hold)/C.shrink,0,1);
 if(z.t>=C.hold&&!OB.sdAnn){OB.sdAnn=1;modeAnn('storm')}
 z.r=z.r0+(C.rmin-z.r0)*s;
 for(const e of ents){if(!e.alive)continue;const out=hyp(e.pos[0]-z.c[0],e.pos[2]-z.c[2])-z.r;if(out>0){e.zd=(e.zd||0)+dt*(C.dps+s*10);if(e.zd>=1){const d=Math.floor(e.zd);e.zd-=d;e.lastDmg=0;damage(e,d,null,false,'')}}else e.zd=0}
 const al=ents.filter(e=>e.alive);
 if(!P.alive&&!OB.place){OB.place=al.length+1;showMsg(tr('m.place',{n:OB.place}),'',4);if(!NETG.on)OB.endT=4.5}
 if(OB.endT&&(OB.endT-=dt)<=0)return modeEnd(-1);
 if(al.length<=1){OB.place=OB.place||1;return modeEnd(al.length?ents.indexOf(al[0]):-1)}
 OB.ev-=dt;if(OB.ev<=0){OB.ev=.4;modeGoals()}
}
// ---- bot objectives: e.goal = {x,y,z,r,u} (r: close enough, u: urgent, keep going while fighting) ----
const gp=(p,r,u)=>({x:p[0],y:p[1]||0,z:p[2],r,u:u?1:0});
function modeGoals(){
 const k=modeK();
 for(const e of ents){if(!e.bot||!e.alive){continue}e.goal=null;const t=e.team;
  if(k==='ctf'){const my=OB.flags[t],en=OB.flags[1-t],dEn=hyp(e.pos[0]-en.pos[0],e.pos[2]-en.pos[2]);
   if(e.carry)e.goal=gp(my.home,1,1);
   else if(my.car)e.goal=gp(my.car.pos,3,e.role==='def'||hyp(e.pos[0]-my.car.pos[0],e.pos[2]-my.car.pos[2])<25);
   else if(my.st==='drop')e.goal=gp(my.pos,.8,1);
   else if(en.car&&en.car!==e&&e.role!=='def')e.goal=gp(en.car.pos,5,0);
   else if(e.role==='def')e.goal=gp(my.home,7,0);
   else e.goal=gp(en.pos,.8,dEn<14)}
  else if(k==='heist'){const v=OB.vaults[e.role==='def'?t:1-t];e.goal=gp(v.pos,e.role==='def'?9:11,0)}
  else if(k==='wipe'){let b=null,bd=1e9;for(const o of ents)if(o.alive&&o.team!==t){const d=hyp(o.pos[0]-e.pos[0],o.pos[2]-e.pos[2]);if(d<bd){bd=d;b=o}}if(b)e.goal=gp(b.pos,10,0)}
  else if(k==='sd'){const z=OB.zone,d=hyp(e.pos[0]-z.c[0],e.pos[2]-z.c[2]);e.goal=d>z.r-2?gp(z.c,max(2,z.r*.45),1):gp(z.c,max(3,z.r*.8),0)}
 }
}
// heist: a bot without a fight in front of it shoots the enemy vault when it can see it
function modeBotCmd(b,i,c){
 if(modeK()!=='heist'||G.rs!=='live')return;const v=OB.vaults[1-b.team];if(!v||v.hp<=0)return;
 let busy=false;if(BS&&BS.debug){const d=BS.debug(i);busy=d&&d.target!=null&&(d.state==='chase'||d.state==='strafe')}if(busy)return;
 const w=W[b.ws[b.wi]],o=eye(b),tp=[v.pos[0]+(rnd()-.5)*.6,v.pos[1]+VAULT_H*.5+(rnd()-.5)*.4,v.pos[2]+(rnd()-.5)*.6],d=sub(tp,o),L=len(d);
 if(L>(w.melee?w.rng+.8:max(14,(w.pr||10)*2.2)))return;const h=rayWorld(o,scl(d,1/L),L+1);if(!h||h.b!==v.box)return;
 c.yaw=atan2(-d[0],-d[2]);c.pitch=atan2(d[1],hyp(d[0],d[2]));c.fire=true;if(w.melee)c.moveX=c.moveZ=0}

// ---- net ----
const R2_=v=>Math.round(v*100)/100;
function modeSnap(){const k=modeK();if(!k)return null;const o={k,t:R2_(G.obT)};
 if(k==='ctf')o.f=OB.flags.map(f=>[R2_(f.pos[0]),R2_(f.pos[1]),R2_(f.pos[2]),f.car?ents.indexOf(f.car):-1,f.st==='home'?0:f.st==='car'?1:2]);
 if(k==='heist')o.v=OB.vaults.map(v=>Math.ceil(v.hp));
 if(k==='sd')o.z=R2_(OB.zone.r),o.zt=R2_(OB.zone.t);
 if(k==='wipe')o.g=G.goalW;
 return o}
function modeApply(o){if(!o||o.k!==modeK())return;G.obT=o.t;
 if(o.f)o.f.forEach((s,i)=>{const f=OB.flags[i];if(!f)return;const st=['home','car','drop'][s[4]],car=s[3]>=0?ents[s[3]]:null;
  if(st!==f.st){if(st==='car')modeAnn('take',f.team,car);else if(st==='drop')modeAnn('drop',f.team);else if(f.st==='drop')modeAnn('ret',f.team);else if(f.st==='car'&&f.car)modeAnn('cap',f.car.team,f.car)}
  if(f.car&&f.car!==car)f.car.carry=null;f.st=st;f.car=car;if(car)car.carry=f;f.pos=[s[0],s[1],s[2]]});
 if(o.v)o.v.forEach((hp,i)=>{const v=OB.vaults[i];if(!v)return;if(hp<v.hp)v.hitT=.12;if(hp<=0&&v.hp>0)modeAnn('vault',v.team);v.hp=hp});
 if(o.z!=null&&OB.zone){OB.zone.r=o.z;OB.zone.t=o.zt;if(o.zt>=MODE_CFG.sd.hold&&!OB.sdAnn){OB.sdAnn=1;modeAnn('storm')}}
 if(o.g)G.goalW=o.g}
function modeGuestTick(dt){for(const v of OB.vaults)v.hitT-=dt;if(modeK()==='sd'&&P&&!P.alive&&!OB.place){OB.place=ents.filter(e=>e.alive).length+1;showMsg(tr('m.place',{n:OB.place}),'',4)}}
// did the local player win (guests decide from the synced state)
function modeMine(){const k=modeK();if(k==='sd')return OB.win>=0?ents[OB.win]===P:P.alive;return OB.win>=0?OB.win===P.team:(G.sa!==G.sb&&(G.sa>G.sb)===(P.team===0))}

// ---- drawing ----
const TCOL=[[.25,.6,1],[1,.3,.3]];
function modeDraw(vp,ey){
 const k=modeK();if(!k||G.state==='menu')return;const tm=G.time;
 for(const f of OB.flags){const c=TCOL[f.team],h=f.home;
  // base pad + ring of posts (stays at home)
  cube(M(T(h[0],h[1]+.04,h[2]),S(2.6,.08,2.6)),scl(c,.55));cube(M(T(h[0],h[1]+.09,h[2]),S(1.8,.06,1.8)),c,f.st==='home'?.6:.15);
  for(let i=0;i<4;i++){const a=i*PI/2+PI/4;cube(M(T(h[0]+cos(a)*1.5,h[1]+.35,h[2]+sin(a)*1.5),S(.14,.7,.14)),[.85,.85,.9])}
  let p=f.pos,base,s=1;if(f.car){const e=f.car;base=M(T(e.pos[0],e.pos[1]+.6,e.pos[2]),RY(e.yaw),T(0,0,.32));s=.7;if(e===P&&!SPEC)continue}
  else base=M(T(p[0],p[1],p[2]),RY(tm*.6));
  cube(M(base,T(0,1.3*s,0),S(.07,2.6*s,.07)),[.9,.9,.95]);
  const wv=sin(tm*6)*.08;cube(M(base,T(.5*s,2.25*s,0),RY(wv),S(1*s,.62*s,.04)),c,.35);cube(M(base,T(0,2.62*s,0),S(.16,.16,.16)),[1,.85,.3],1);
  if(!f.car)cube(M(T(p[0],p[1]+6,p[2]),S(.05,12,.05)),c,1)}// light beam: visible from afar
 for(const v of OB.vaults){const c=TCOL[v.team],p=v.pos,hk=v.hp/v.max,j=v.hitT>0?(rnd()-.5)*.06:0;if(v.hp<=0){cube(M(T(p[0],p[1]+.3,p[2]),S(VAULT_W*1.05,.6,VAULT_W*1.05)),[.15,.15,.17]);continue}
  const b=M(T(p[0]+j,p[1],p[2]+j));
  cube(M(b,T(0,VAULT_H/2,0),S(VAULT_W,VAULT_H,VAULT_W)),v.hitT>0?[.7,.7,.75]:[.28+.2*(1-hk),.3,.34]);
  for(const sx of[-1,1])for(const sz of[-1,1])cube(M(b,T(sx*VAULT_W*.48,VAULT_H/2,sz*VAULT_W*.48),S(.12,VAULT_H+.04,.12)),c,.6);
  for(const[dx,dz,ry]of[[0,1,0],[0,-1,PI],[1,0,PI/2],[-1,0,-PI/2]]){const fm=M(b,T(dx*(VAULT_W/2+.02),VAULT_H*.55,dz*(VAULT_W/2+.02)),RY(ry));cube(M(fm,S(.62,.62,.04)),[.18,.19,.22]);cube(M(fm,RZ(tm*.5+dx),S(.5,.08,.06)),[.8,.8,.85]);cube(M(fm,S(.16,.16,.08)),c,1)}
  // HP bar on top
  cube(M(b,T(0,VAULT_H+.12,0),S(VAULT_W*.9,.1,.22)),[.1,.1,.1]);cube(M(b,T(-VAULT_W*.45*(1-hk),VAULT_H+.16,0),S(VAULT_W*.9*hk,.12,.24)),hk>.3?c:[1,.8,.2],1);
  cube(M(T(p[0],p[1]+8,p[2]),S(.06,16,.06)),c,.9)}
 // storm edge: an energy fence of thin posts and glowing rails (no blending in this renderer, so lines instead of a wall)
 if(OB.zone){const z=OB.zone,n=clamp(Math.round(z.r*2.2),16,72),seg=z.r*PI*2/n,col=[.78,.35,1],ph=(tm*.6)%1;
  for(let i=0;i<n;i++){const a=(i+ph)/n*PI*2,x=z.c[0]+cos(a)*z.r,zz=z.c[2]+sin(a)*z.r;
   if(abs(x)>MAP.W/2+3||abs(zz)>MAP.D/2+3||hyp(x-ey[0],zz-ey[2])>70)continue;cube(M(T(x,4.5,zz),S(.07,10,.07)),col,1);
   const am=a+PI/n,rx=z.c[0]+cos(am)*z.r*cos(PI/n),rz=z.c[2]+sin(am)*z.r*cos(PI/n);for(const y of[.12,1.6,3.4])cube(M(T(rx,y,rz),RY(-am-PI/2),S(seg,y<.5?.12:.05,y<.5?.12:.05)),col,1)}}
 modeMarkers(vp)}
// waypoint markers (DOM) projected on screen
const MK=document.createElement('div');MK.id='mk';document.body.appendChild(MK);
const MO=document.createElement('div');MO.id='mo';document.body.appendChild(MO);
const MV=document.createElement('div');MV.id='mv';document.body.appendChild(MV);
{const s=document.createElement('style');s.textContent=`#mk{position:fixed;inset:0;pointer-events:none;z-index:40}#mk i{position:absolute;transform:translate(-50%,-100%);font:800 12px/1.1 system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 3px #000;white-space:nowrap;font-style:normal}
#mk i b{display:block;margin:0 auto 2px;width:22px;height:22px;border-radius:50%;border:2px solid #fff;background:var(--c);box-shadow:0 0 10px var(--c);font-size:12px;line-height:18px}
#mo{position:fixed;left:50%;top:78px;transform:translateX(-50%);z-index:41;pointer-events:none;display:none;font:700 13px/1.25 system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 3px #000;background:rgba(12,15,28,.55);padding:5px 12px;border-radius:10px;white-space:nowrap}
#mo .r{display:flex;gap:10px;align-items:center;justify-content:center}#mo .bar{width:120px;height:8px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}#mo .bar i{display:block;height:100%}
#mo .hot{color:#ffd24a}#mo .bad{color:#ff8080}
#mv{position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;background:radial-gradient(ellipse at center,rgba(150,60,255,.08) 40%,rgba(150,60,255,.55));transition:opacity .25s}
@media (max-width:700px){#mo{top:64px;font-size:11px}#mo .bar{width:80px}}`;document.head.appendChild(s)}
let mkK='';
function modeMarkers(vp){
 const L=[];if(objOn()&&G.state==='play'&&P){const k=modeK();
  const add_=(p,y,col,ic,txt)=>{const q=[p[0],p[1]+y,p[2]],x=vp[0]*q[0]+vp[4]*q[1]+vp[8]*q[2]+vp[12],yy=vp[1]*q[0]+vp[5]*q[1]+vp[9]*q[2]+vp[13],w=vp[3]*q[0]+vp[7]*q[1]+vp[11]*q[2]+vp[15];
   let sx=x/w,sy=yy/w;if(w<.1){sx=-sx*1e3;sy=-1}const cx=clamp(sx,-.92,.92),cy=clamp(sy,-.85,.88);L.push([(cx+1)/2*100,(1-cy)/2*100,col,ic,txt+' '+Math.round(hyp(q[0]-P.pos[0],q[2]-P.pos[2]))+'m'])};
  const cs=t=>t?'#ff4d5e':'#3fa9ff';
  if(k==='ctf')for(const f of OB.flags){if(f.car===P)continue;const mine=f.team===P.team;add_(f.pos,f.car?2.6:3.2,cs(f.team),'⚑',f.car?(mine?tr('m.kill'):tr('m.escort')):f.st==='drop'?(mine?tr('m.return'):tr('m.take')):mine?tr('m.defend'):tr('m.take'))}
  if(k==='ctf'&&P.carry){const h=OB.flags[P.team].home;add_(h,2,'#ffd24a','★',tr('m.home'))}
  if(k==='heist')for(const v of OB.vaults)if(v.hp>0)add_(v.pos,VAULT_H+.8,cs(v.team),'▣',(v.team===P.team?tr('m.defend'):tr('m.attack'))+' '+Math.ceil(v.hp/v.max*100)+'%')
  if(k==='sd'&&OB.zone&&P.alive&&hyp(P.pos[0]-OB.zone.c[0],P.pos[2]-OB.zone.c[2])>OB.zone.r-3)add_(OB.zone.c,1,'#b06bff','◎',tr('m.safe'))}
 const key=L.map(x=>x.map(v=>typeof v==='number'?v.toFixed(1):v).join()).join('|');if(key===mkK)return;mkK=key;
 MK.innerHTML=L.map(([x,y,c,ic,t])=>`<i style="left:${x}%;top:${y}%;--c:${c}"><b>${ic}</b>${esc(t)}</i>`).join('')}
let moK='';
function modeHud(clear){
 const on=!clear&&objOn()&&G.state==='play'&&P&&!G.paused;MO.style.display=on?'block':'none';if(!on){if(MK.innerHTML)MK.innerHTML='',mkK='';MV.style.opacity=0;return}
 const k=modeK();let h='';
 if(k==='ctf'){const st=f=>f.car?(f.car===P?`<span class="hot">${tr('m.youHave')}</span>`:esc(f.car.name)):f.st==='drop'?tr('m.stDrop'):tr('m.stHome'),[a,b]=OB.flags;
  h=P.carry?`<span class="hot">${tr('m.bringHome')}</span>`:`<span style="color:#7cc4ff">⚑ ${st(a)}</span> · <span style="color:#ff8a94">⚑ ${st(b)}</span>`}
 else if(k==='heist'){const bar=v=>`<div class="bar"><i style="width:${v.hp/v.max*100}%;background:${v.team?'#ff4d5e':'#3fa9ff'}"></i></div>`;h=`<div class="r">▣ ${bar(OB.vaults[0])}<span>${Math.ceil(OB.vaults[0].hp)}</span> · <span>${Math.ceil(OB.vaults[1].hp)}</span>${bar(OB.vaults[1])} ▣</div>`}
 else if(k==='wipe')h=tr('m.wipeHud',{n:G.goalW});
 else if(k==='sd'){const z=OB.zone,C=MODE_CFG.sd,al=ents.filter(e=>e.alive).length,out=P.alive&&hyp(P.pos[0]-z.c[0],P.pos[2]-z.c[2])>z.r;
  h=tr('m.alive',{n:al})+' · '+(z.t<C.hold?tr('m.stormIn',{n:Math.ceil(C.hold-z.t)}):z.r>C.rmin+.1?tr('m.stormMove'):tr('m.stormFull'))+(out?` · <span class="bad">${tr('m.outside')}</span>`:'');MV.style.opacity=out?1:0}
 if(k!=='sd')MV.style.opacity=0;
 if(OB.ot)h+=` · <span class="hot">${tr('m.ot')}</span>`;
 if(h!==moK){moK=h;MO.innerHTML=h}}
// scoreboard numbers + timer in the UI module's HUD
function modeUiHud(h){const k=modeK(),C=MODE_CFG[k];
 if(k==='sd'){const al=ents.filter(e=>e.alive).length;h.setScore(al,P.k,tr('m.leftKills'));h.setTimer(OB.zone?max(0,MODE_CFG.sd.hold+MODE_CFG.sd.shrink-OB.zone.t):0);return}
 h.setScore(G.sa,G.sb,k==='ctf'?C.goal:k==='wipe'?G.goalW:tr('m.dmgPct'));h.setTimer(max(0,C.time-G.obT))}

const MTR={en:{'m.ctf':'CAPTURE THE FLAG','m.ctf.how':'Bring the enemy flag to your base · first to {n}','m.heist':'VAULT RAID','m.heist.how':'Crack the enemy vault, guard your own',
 'm.wipe':'WIPEOUT','m.wipe.how':'Every takedown scores · first team to {n}','m.sd':'LAST STAND','m.sd.how':'One life · the storm closes in · be the last one standing',
 'm.blue':'Blue','m.red':'Red','m.youTook':'You have the flag! Bring it home','m.took':'{name} took the {team} flag','m.dropped':'{team} flag dropped','m.returned':'{team} flag returned',
 'm.weCap':'Your team captured the flag!','m.theyCap':'The enemy captured your flag!','m.ourVault':'Your vault was cracked!','m.theirVault':'Enemy vault cracked!','m.storm':'The storm is closing in!',
 'm.ot':'OVERTIME','m.otHow':'Next score wins','m.place':'You placed #{n}','m.kill':'Stop carrier','m.escort':'Escort','m.return':'Return','m.take':'Take','m.defend':'Defend','m.attack':'Attack',
 'm.home':'Your base','m.safe':'Safe zone','m.youHave':'YOU','m.stDrop':'dropped','m.stHome':'home','m.bringHome':'★ You have the flag! Bring it to your base','m.wipeHud':'Each takedown = 1 point · first to {n}',
 'm.alive':'{n} alive','m.stormIn':'Storm in {n}s','m.stormMove':'Storm closing','m.stormFull':'Final circle','m.outside':'IN THE STORM!','m.leftKills':'alive · kills','m.dmgPct':'vault damage %'},
 ru:{'m.ctf':'ЗАХВАТ ФЛАГА','m.ctf.how':'Принесите вражеский флаг на свою базу · до {n}','m.heist':'НАЛЁТ НА СЕЙФ','m.heist.how':'Взломайте вражеский сейф, защитите свой',
 'm.wipe':'ЗАЧИСТКА','m.wipe.how':'Каждое устранение — очко · до {n}','m.sd':'ПОСЛЕДНИЙ ГЕРОЙ','m.sd.how':'Одна жизнь · буря сжимается · останьтесь последним',
 'm.blue':'Синих','m.red':'Красных','m.youTook':'Флаг у вас! Несите на базу','m.took':'{name} взял флаг {team}','m.dropped':'Флаг {team} брошен','m.returned':'Флаг {team} возвращён',
 'm.weCap':'Ваша команда захватила флаг!','m.theyCap':'Враги захватили ваш флаг!','m.ourVault':'Ваш сейф взломан!','m.theirVault':'Вражеский сейф взломан!','m.storm':'Буря сжимается!',
 'm.ot':'ОВЕРТАЙМ','m.otHow':'Следующее очко побеждает','m.place':'Ваше место: #{n}','m.kill':'Останови','m.escort':'Прикрой','m.return':'Верни','m.take':'Возьми','m.defend':'Защищай','m.attack':'Атакуй',
 'm.home':'Ваша база','m.safe':'Безопасная зона','m.youHave':'ВЫ','m.stDrop':'брошен','m.stHome':'на базе','m.bringHome':'★ Флаг у вас! Несите на базу','m.wipeHud':'Устранение = 1 очко · до {n}',
 'm.alive':'В живых: {n}','m.stormIn':'Буря через {n} с','m.stormMove':'Буря сжимается','m.stormFull':'Последний круг','m.outside':'ВЫ В БУРЕ!','m.leftKills':'живых · убийств','m.dmgPct':'урон сейфу %'}};
Object.assign(TRS,MTR.en);if(window.I18N)I18N.add(MTR);
// test hook view of the objective state
function modeState(){const k=modeK();if(!k)return null;const o={kind:k,time:G.obT,goal:k==='ctf'?MODE_CFG.ctf.goal:k==='wipe'?G.goalW:null};
 if(k==='ctf')o.flags=OB.flags.map(f=>({team:f.team,state:f.st,carrier:f.car?f.car.name:null,carrierIsMe:f.car===P,x:f.pos[0],y:f.pos[1],z:f.pos[2],home:f.home.slice()}));
 if(k==='heist')o.vaults=OB.vaults.map(v=>({team:v.team,hp:v.hp,max:v.max,x:v.pos[0],y:v.pos[1],z:v.pos[2]}));
 if(k==='sd')o.zone={x:OB.zone.c[0],z:OB.zone.c[2],r:OB.zone.r,t:OB.zone.t},o.alive=ents.filter(e=>e.alive).length,o.place=OB.place||null;
 return o}
