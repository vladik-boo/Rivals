// gadgets — a utility slot next to the weapons: bandage (small heal), medkit (full heal), frag grenade,
// firecracker (stun: shaky aim, slow, ringing), smoke bomb (blocks sight, bots included) and snare trap (roots).
// Throwables fly on a physics arc (gravity + bounces) with an aim preview while the key / button is held.
// Charges refill on every spawn; each gadget has a cooldown. No self-damage, no team damage (same rules as weapons).
// Keys: 4-9 = gadget by number (hold to aim, release to throw), G = selected gadget, T = next gadget.
// Shop: window.GADGETS is the catalog; ownership comes from window.ECON.owns(id) when present.
const GD={
 bandage:{k:'heal',heal:30,use:.6,cd:3,ch:3,price:0,c:0xf4efe6,a:0x4ade80},
 medkit:{k:'heal',heal:100,use:1.5,cd:15,ch:1,price:300,c:0xe5484d,a:0xffffff},
 frag:{k:'throw',fuse:2.1,cd:5,ch:2,price:0,dmg:120,r:5.5,c:0x56663c,a:0xffc94a},
 cracker:{k:'throw',fuse:1.3,cd:6,ch:2,price:150,dmg:15,r:6.5,stun:2.6,c:0xe23b3b,a:0xffe14a},
 smoke:{k:'throw',fuse:1.2,cd:8,ch:2,price:200,r:5,life:11,c:0x8d97a3,a:0xd9dee5},
 trap:{k:'throw',cd:6,ch:2,price:350,dmg:24,root:2.5,r:1.25,c:0x4a3a2c,a:0xff4d3d,life:90}};
const GDIDS=Object.keys(GD),GG=20,GSPD=17;
const GDSTR={en:{'g.bandage':'Bandage','g.medkit':'Medkit','g.frag':'Frag grenade','g.cracker':'Firecracker','g.smoke':'Smoke bomb','g.trap':'Snare trap',
 'g.full':'Health is full','g.snared':'SNARED!','g.stunned':'STUNNED!','g.empty':'No {name} left','g.healed':'+{n} HP','t.gadget':'GADGET'},
 ru:{'g.bandage':'Бинт','g.medkit':'Аптечка','g.frag':'Граната','g.cracker':'Петарда','g.smoke':'Дымовая шашка','g.trap':'Капкан',
 'g.full':'Здоровье полное','g.snared':'КАПКАН!','g.stunned':'ОГЛУШЕНИЕ!','g.empty':'{name}: больше нет','g.healed':'+{n} ОЗ','t.gadget':'ГАДЖЕТ'}};
if(window.I18N)I18N.add(GDSTR);else Object.assign(TRS,GDSTR.en);
const gdName=id=>tr('g.'+id);
const GDICON={
 bandage:'<rect x="2" y="8.5" width="20" height="7" rx="3.5" transform="rotate(-35 12 12)" fill="#f4efe6"/><rect x="9" y="8.5" width="6" height="7" transform="rotate(-35 12 12)" fill="#e2cfae"/>',
 medkit:'<rect x="3" y="7" width="18" height="13" rx="3" fill="#e5484d"/><rect x="9" y="4" width="6" height="4" rx="1" fill="none" stroke="#e5484d" stroke-width="2"/><path d="M12 10v7M8.5 13.5h7" stroke="#fff" stroke-width="2.6"/>',
 frag:'<circle cx="12" cy="14" r="7" fill="#6b7d47"/><rect x="9" y="4" width="6" height="4" rx="1" fill="#c8c8c8"/><path d="M15 6l4 5" stroke="#ffc94a" stroke-width="2"/><path d="M6 14h12M12 8v13" stroke="#3f4a2a" stroke-width="1.4"/>',
 cracker:'<rect x="9" y="8" width="6" height="13" rx="2" fill="#e23b3b"/><path d="M12 8q1-3 3-4" stroke="#ddd" fill="none" stroke-width="1.5"/><circle cx="15.5" cy="3.5" r="2" fill="#ffe14a"/><path d="M9 12h6M9 16h6" stroke="#ffe14a" stroke-width="1.5"/>',
 smoke:'<rect x="8" y="11" width="8" height="10" rx="2" fill="#8d97a3"/><circle cx="8.5" cy="8" r="3.4" fill="#d9dee5"/><circle cx="14" cy="6" r="3.8" fill="#eef1f4"/><circle cx="18.5" cy="9" r="2.6" fill="#c9cfd8"/>',
 trap:'<path d="M2 17h20" stroke="#8a8f96" stroke-width="2.5"/><path d="M3 15l2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6" fill="none" stroke="#d6d9de" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="20" r="2" fill="#ff4d3d"/>'};
const gdSvg=id=>`<svg viewBox="0 0 24 24" width="26" height="26">${GDICON[id]}</svg>`;
// catalog for the shop / UI
window.GADGETS={ids:GDIDS.slice(),get list(){return GDIDS.map(id=>({id,name:gdName(id),price:GD[id].price,charges:GD[id].ch,cooldown:GD[id].cd,kind:GD[id].k,icon:gdSvg(id)}))},icon:gdSvg,name:gdName};

let gdPops=[],gdUid=0,gdNades=[],gdClouds=[],gdTraps=[],gdFx=[],gdEnts=null,gdRound=-1,gdCam=[0,0,0],gdCamYaw=0,gdFlash=0,gdHold=null,gdStats={uses:0,botUses:0,byId:{}};
const gdOwned=(e,id)=>{if(e.bot||e!==P)return true;const E=window.ECON;if(E&&typeof E.owns==='function')try{return!!E.owns(id)}catch(x){}return true};
function gdReset(e){e.gch={};e.gcd={};for(const id of GDIDS){e.gch[id]=gdOwned(e,id)?GD[id].ch:0;e.gcd[id]=0}e.gUse=null;e.stun=0;e.root=0;e.glock=0;
 if(!e.gsel||!e.gch[e.gsel])e.gsel=GDIDS.find(id=>e.gch[id]>0)||'frag'}
const gdHas=(e,id)=>e.gch&&e.gch[id]>0;
function gdCan(e,id){return!!GD[id]&&e.alive&&gdHas(e,id)&&!(e.gcd[id]>0)&&!e.gUse&&!(e.glock>0)&&G.rs!=='pre'}
function gdToast(t,c){if(UIX&&UIX.hud&&UIX.hud.toast)UIX.hud.toast(t,c);else showMsg('',t,1.4)}
// start using a gadget; for throwables vel overrides the aim (bots). Returns true or a reason string.
function gdUse(e,id,vel,org){
 const g=GD[id];if(!g)return'unknown';
 if(!gdHas(e,id)){if(e===P)gdToast(tr('g.empty',{name:gdName(id)}),'#ff8a7a');return'empty'}
 if(!gdCan(e,id))return'busy';
 if(g.k==='heal'&&e.hp>=100){if(e===P)gdToast(tr('g.full'),'#9fe6b0');return'full'}
 e.gch[id]--;e.gcd[id]=g.cd;e.glock=.5;e.swap=max(e.swap,.3);e.gsel=id;gdStats.uses++;if(e.bot)gdStats.botUses++;gdStats.byId[id]=(gdStats.byId[id]||0)+1;
 if(g.k==='heal'){e.gUse={id,t:g.use};gdSnd(id==='medkit'?'zip':'rip',e===P?null:e.pos);if(gdGuest()&&e===P)NETG.gu({id});return true}
 const f=fwdOf(e.yaw,e.pitch),ey=eye(e);let o=add(ey,add(scl(f,.35),add(scl(rightOf(e.yaw),.22),[0,-.12,0])));
 const dv=sub(o,ey),dl=len(dv);if(rayWorld(ey,scl(dv,1/dl),dl+.1))o=ey;
 if(org)o=org.slice();const v=vel||gdThrowVel(e);
 gdSnd('throw',e===P?null:o);
 if(gdGuest()){if(e===P)NETG.gu({id,o:o.map(gdR),v:v.map(gdR)});return true}
 gdNades.push({id,p:o,v,o:e,t:0,rot:rnd()*6,spin:6+rnd()*6,rest:0,gt:0,uid:++gdUid});gdEvt({e:'t',p:o.map(gdR),o:ents.indexOf(e)});return true}
function gdThrowVel(e){const d=nrm(add(fwdOf(e.yaw,e.pitch),[0,.2,0]));return add(scl(d,GSPD),scl(e.vel,.45))}
// projectile step: gravity, bounce off the map boxes, roll with friction, rest
function gdMove(q,dt,sim){
 if(q.rest)return;q.v[1]-=GG*dt;const st=scl(q.v,dt),L=len(st);if(L<1e-6)return;
 const d=scl(st,1/L),h=rayWorld(q.p,d,L+.09);
 if(h&&h.t<=L+.09){q.p=add(q.p,scl(d,max(0,h.t-.09)));const n=h.n,vn=dot(q.v,n),sp=len(q.v);
  const vt=sub(q.v,scl(n,vn));q.v=add(scl(vt,.72),scl(n,-vn*.38));
  if(n[1]>.6){q.gt=.12;if(abs(q.v[1])<1.6)q.v[1]=0}
  if(!sim&&sp>3)gdSnd('bounce',q.p,min(1,sp/14));
 }else q.p=add(q.p,st);
 if(q.gt>0){q.gt-=dt;const k=Math.exp(-dt*4);q.v[0]*=k;q.v[2]*=k;if(hyp(q.v[0],q.v[2])<.35&&abs(q.v[1])<.5){q.rest=1;q.v=[0,0,0]}}
}
// preview arc for the player while aiming a throwable
function gdArc(e,id){const g=GD[id],f=fwdOf(e.yaw,e.pitch),ey=eye(e);const q={p:add(ey,add(scl(f,.35),add(scl(rightOf(e.yaw),.22),[0,-.12,0]))),v:gdThrowVel(e),rest:0,gt:0};
 const pts=[q.p.slice()],end=g.fuse||3;pts.hit=-1;for(let t=0;t<end&&t<3&&!q.rest;t+=1/30){gdMove(q,1/60,1);gdMove(q,1/60,1);pts.push(q.p.slice());if(pts.hit<0&&q.gt>0)pts.hit=pts.length-1}return pts}

// effects
function gdFragFx(p){sndAt('ex',p);dsBlast(p,GD.frag.r,GD.frag.dmg);burst(p,30,[1,.62,.18],10,.22,.5,8,1);burst(p,16,[.32,.32,.34],4,.4,1.2,-2);burst(p,10,[.2,.2,.18],12,.07,.6,22);gdFx.push({p:add(p,[0,.3,0]),t:.28,l:.28,s:3.2,c:[1,.7,.3],add:1})}
function gdFrag(p,o){const g=GD.frag;gdFragFx(p);gdEvt({e:'b',p:p.map(gdR)});if(BS)try{BS.onNoise(p,45)}catch(x){}
 for(const x of ents){if(!x.alive)continue;if(x!==o&&o&&!enemy(o,x))continue;const c=[x.pos[0],x.pos[1]+.9,x.pos[2]],v=sub(c,p),d=len(v);if(d>g.r)continue;
  if(d>.3&&rayWorld(p,scl(v,1/d),d))continue;const k=1-max(0,d-1)/(g.r-1);x.vel=add(x.vel,add(scl(nrm(v),9*k),[0,3.5*k,0]));x.ground=false;
  if(x!==o)damage(x,Math.round(g.dmg*k),o,false,'frag')}}
function gdCracker(q){const g=GD.cracker,p=q.p,o=q.o;gdPops.push({p:p.slice(),n:0,pt:0});gdEvt({e:'c',p:p.map(gdR)});if(BS)try{BS.onNoise(p,40)}catch(x){}
 for(const x of ents){if(!x.alive||x===o||(o&&!enemy(o,x)))continue;const c=eye(x),v=sub(c,p),d=len(v);if(d>g.r)continue;if(d>.3&&rayWorld(p,scl(v,1/d),d))continue;
  const k=1-.5*d/g.r;x.stun=max(x.stun||0,g.stun*k);damage(x,Math.round(g.dmg*k),o,false,'cracker');
  if(x===P&&x.alive)gdStunFx(k)}}
function gdStunFx(k){gdFlash=1;gdSnd('ring',null,k);gdToast(tr('g.stunned'),'#ffe14a')}
function gdCloud(cp,uid){const g=GD.smoke,c={p:cp.slice(),t:0,life:g.life,r:g.r,puffs:[],uid};
 for(let i=0;i<26;i++){const a=rnd()*PI*2,rr=sqrt(rnd())*.8,y=(rnd()-.35)*.9;c.puffs.push({o:[cos(a)*rr,y,sin(a)*rr],s:.38+rnd()*.25,ph:rnd()*6,sh:.8+rnd()*.25})}
 return c}
function gdSmoke(p){const c=gdCloud(add(p,[0,1.1,0]),++gdUid);gdClouds.push(c);gdSnd('hiss',p)}
const gdCloudR=c=>c.r*min(1,c.t/1.1)*(c.t>c.life-1.5?max(.3,(c.life-c.t)/1.5):1);
// line of sight through smoke: blocked when the segment passes through a cloud (or one end is deep inside)
function smokeBlocks(a,b){for(const c of gdClouds){const r=gdCloudR(c)*.85;if(r<.6)continue;const ab=sub(b,a),L2=dot(ab,ab)||1e-6,t=clamp(dot(sub(c.p,a),ab)/L2,0,1),q=add(a,scl(ab,t));
 const dy=(q[1]-c.p[1])*.8;if(hyp(q[0]-c.p[0],dy,q[2]-c.p[2])<r)return true}return false}
function gdLos(a,b){const v=sub(b,a),d=len(v);return d<1e-3||(!rayWorld(a,scl(v,1/d),d)&&!smokeBlocks(a,b))}
// stun aim wobble for bots (applied to their commands in botsUpdate)
const gdJit=(e,ax)=>e.stun>0?(sin(G.time*(ax?9.3:11.7)+(e.walk||0))*(ax?.12:.3))*min(1,e.stun/1.2):0;

function gdEntTimers(e,dt){if(!e.gch)gdReset(e);for(const id in e.gcd)if(e.gcd[id]>0)e.gcd[id]-=dt;e.glock-=dt;
 if(e.stun>0)e.stun-=dt;if(e.root>0){e.root-=dt;e.slide=0;e.vel[0]*=.5;e.vel[2]*=.5}
 if(e.gUse){if(!e.alive){e.gUse=null;return}e.cd=max(e.cd,.06);e.gUse.t-=dt;if(rnd()<.4)burst(add(e.pos,[(rnd()-.5)*.8,.4+rnd(),(rnd()-.5)*.8]),1,[.35,1,.5],1.2,.06,.6,-2,1);
  if(e.gUse.t<=0){const g=GD[e.gUse.id],n=Math.round(min(100,e.hp+g.heal)-e.hp);e.hp=min(100,e.hp+g.heal);e.gUse=null;gdHealFx(e);if(e===P)gdToast(tr('g.healed',{n}),'#4ade80');gdEvt({e:'h',i:ents.indexOf(e)})}}}

// input: number keys pick a gadget (hold to aim, release to throw); G uses the selected one; T cycles; touch button the same
const GDKEYS=['Digit4','Digit5','Digit6','Digit7','Digit8','Digit9'],gdPrev={};
function gdPress(id,on){if(!P||!P.alive){gdHold=null;return}
 if(on){const g=GD[id];if(!g)return;P.gsel=id;if(g.k==='heal'){gdUse(P,id);return}if(!gdHas(P,id)){gdUse(P,id);return}gdHold=id}
 else if(gdHold&&(!id||gdHold===id)){const h=gdHold;gdHold=null;gdUse(P,h)}}
function gdNext(d=1){if(!P||!P.gch)return;const av=GDIDS.filter(id=>P.gch[id]>0),l=av.length?av:GDIDS;let i=l.indexOf(P.gsel);P.gsel=l[(i+d+l.length)%l.length];gdToast(gdName(P.gsel),'#ffd24a')}
function gdInput(){
 const on=G.state==='play'&&!G.paused&&P&&P.alive;
 for(let i=0;i<GDKEYS.length;i++){const k=GDKEYS[i],d=!!KEYS[k];if(on&&d!==!!gdPrev[k])gdPress(GDIDS[i],d);gdPrev[k]=d}
 const gk=!!KEYS.KeyG;if(on&&gk!==!!gdPrev.G)gdPress(P.gsel,gk);gdPrev.G=gk;
 const tk=!!KEYS.KeyT;if(on&&tk&&!gdPrev.T)gdNext(1);gdPrev.T=tk;
 if(!on)gdHold=null}

function gdClear(){gdNades=[];gdClouds=[];gdTraps=[];gdFx=[];gdPops=[];gdHold=null;gdFlash=0}
function gdResets(L){if(gdEnts!==L){gdEnts=L;gdClear();gdRound=G.round;for(const e of L)gdReset(e)}
 if(gdRound!==G.round){gdRound=G.round;gdClear();for(const e of L)gdReset(e)}
 for(const e of L){if(e.alive&&!e.gAlive)gdReset(e);e.gAlive=e.alive}}
function gdWobble(dt){if(P&&P.alive&&P.stun>0){const k=min(1,P.stun/1.3),t=G.time;P.yaw+=(sin(t*7.1)*.9+sin(t*17.3)*.5)*k*dt*1.4;P.pitch=clamp(P.pitch+(sin(t*5.3)*.7+sin(t*13.9)*.4)*k*dt*1.1,-1.5,1.5)}}
function gdSnapFx(p){gdSnd('snap',p);burst(add(p,[0,.2,0]),10,[.75,.78,.82],4,.06,.4,14,0)}
function gdHealFx(e){burst(add(e.pos,[0,1,0]),14,[.35,1,.5],2.5,.09,.8,-3,1);gdSnd('heal',e===P?null:e.pos)}
function gdFxUpdate(dt){
 for(let i=gdPops.length;i--;){const q=gdPops[i];q.pt-=dt;if(q.pt<=0){q.n++;q.pt=.07+rnd()*.07;const pp=add(q.p,[(rnd()-.5)*.8,.2+rnd()*.6,(rnd()-.5)*.8]);
  burst(pp,7,[[1,.9,.3],[1,.35,.3],[.5,.8,1],[1,1,1]][q.n%4],6,.08,.3,6,1);gdFx.push({p:pp,t:.12,l:.12,s:1.1,c:[1,.95,.75],add:1});gdSnd('pop',pp,.8+rnd()*.2)}
  if(q.n>=8)gdPops.splice(i,1)}
 for(let i=gdFx.length;i--;)if((gdFx[i].t-=dt)<=0)gdFx.splice(i,1)}
// ---- online (host-authoritative, see src/core/155-net.js): guests send 'gu' (use), host sends 'gx' (one-off visuals)
// and a full gadget state in every snapshot (gdSnap → gdApply), so dropped snapshots don't matter.
const gdR=v=>Math.round(v*100)/100;
const gdGuest=()=>NETG.on&&NETG.guest;
function gdEvt(m){if(NETG.on&&!NETG.guest)NETG.gx(m)}
function gdSnap(){return{n:gdNades.map(q=>[q.uid,GDIDS.indexOf(q.id),...q.p.map(gdR),...q.v.map(gdR),q.rest?1:0]),c:gdClouds.map(c=>[c.uid,...c.p.map(gdR),gdR(c.t)]),
 r:gdTraps.map(t=>[t.uid,...t.p.map(gdR),t.o?ents.indexOf(t.o):-1,gdR(t.t),gdR(t.snap),gdR(t.yaw||0)]),
 s:ents.map((e,i)=>e.stun>0||e.root>0?[i,gdR(max(0,e.stun||0)),gdR(max(0,e.root||0))]:null).filter(Boolean)}}
function gdApply(d){
 const byU=(L,u)=>L.find(x=>x.uid===u);
 gdNades=d.n.map(a=>{const q=byU(gdNades,a[0])||{uid:a[0],id:GDIDS[a[1]],t:0,rot:rnd()*6,spin:6+rnd()*6,gt:0,o:null};q.p=a.slice(2,5);q.v=a.slice(5,8);q.rest=a[8];return q});
 gdClouds=d.c.map(a=>{let c=byU(gdClouds,a[0]);if(!c){c=gdCloud(a.slice(1,4),a[0]);gdSnd('hiss',c.p)}if(abs(c.t-a[4])>.3)c.t=a[4];return c});
 gdTraps=d.r.map(a=>{let t=byU(gdTraps,a[0]);if(!t){t={uid:a[0]};gdSnd('set',a.slice(1,4))}t.p=a.slice(1,4);t.o=a[4]>=0?ents[a[4]]:null;if(abs((t.t||0)-a[5])>.3)t.t=a[5];if(!a[6])t.snap=0;else if(!t.snap)t.snap=a[6];t.yaw=a[7];return t});
 const st=new Map(d.s.map(a=>[a[0],a]));
 ents.forEach((e,i)=>{const a=st.get(i),sn=a?a[1]:0,ro=a?a[2]:0;
  if(e===P&&P.alive){if(sn>(P.stun||0)+.4)gdStunFx(.8);if(ro>(P.root||0)+.4){gdToast(tr('g.snared'),'#ff7a6a');P.vel[0]=P.vel[2]=0}}
  e.stun=sn;e.root=ro})}
function gdGuestUpdate(dt){
 gdResets(ents);gdEntTimers(P,dt);gdInput();gdWobble(dt);gdFlash=max(0,gdFlash-dt*.9);
 for(const e of ents)if(e!==P){if(e.stun>0)e.stun-=dt;if(e.root>0)e.root-=dt}
 for(const q of gdNades){q.t+=dt;q.rot+=q.spin*dt*(q.rest?0:1);gdMove(q,dt/2);gdMove(q,dt/2);if(q.id==='smoke'&&gdClouds.some(c=>hyp(c.p[0]-q.p[0],c.p[2]-q.p[2])<1.5)&&rnd()<.5)parts.push({p:add(q.p,[0,.15,0]),v:[(rnd()-.5)*.8,1.5+rnd(),(rnd()-.5)*.8],t:.9,l:.9,s:.16,c:[.82,.84,.87],g:-.5,e:0})}
 for(const c of gdClouds)c.t=min(c.life-.01,c.t+dt);
 for(const t of gdTraps){t.t+=dt;if(t.snap)t.snap+=dt}
 gdFxUpdate(dt)}
// host: a guest used a gadget (its own charges/cooldowns are checked on the guest; the host keeps the charge count)
function gdNetUse(e,m){if(!e||e.bot||!e.alive||!GD[m.id]||!gdHas(e,m.id))return;e.gcd[m.id]=0;e.glock=0;if(e.gUse&&GD[m.id].k!=='heal')e.gUse=null;
 if(GD[m.id].k==='heal'){if(!e.gUse)gdUse(e,m.id);return}
 const ok=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);let o=ok(m.o)?m.o:eye(e),v=ok(m.v)?m.v:gdThrowVel(e);
 if(len(sub(o,eye(e)))>3)o=eye(e);const L=len(v);if(L>30)v=scl(v,30/L);gdUse(e,m.id,v,o)}
// guest: one-off visuals from the host
function gdNetFx(m){const p=Array.isArray(m.p)?m.p:null;
 if(m.e==='b'&&p)gdFragFx(p);else if(m.e==='c'&&p)gdPops.push({p,n:0,pt:0});else if(m.e==='n'&&p)gdSnapFx(p);
 else if(m.e==='t'&&p&&ents[m.o]!==P)gdSnd('throw',p);else if(m.e==='h'){const e=ents[m.i];if(e&&e!==P)gdHealFx(e)}}
function gadgetsUpdate(dt){
 gdResets(ents);for(const e of ents)gdEntTimers(e,dt);
 gdInput();gdWobble(dt);
 gdFlash=max(0,gdFlash-dt*.9);
 for(let i=gdNades.length;i--;){const q=gdNades[i],g=GD[q.id];q.t+=dt;q.rot+=q.spin*dt*(q.rest?0:1);gdMove(q,dt/2);gdMove(q,dt/2);
  if(q.p[1]<-20){gdNades.splice(i,1);continue}
  if(q.id==='frag'&&q.t>=g.fuse){gdNades.splice(i,1);gdFrag(q.p,q.o);continue}
  if(q.id==='cracker'){if(q.t>=g.fuse){gdNades.splice(i,1);gdCracker(q)}continue}
  if(q.id==='smoke'){if(!q.cl&&(q.t>=g.fuse||q.rest)){q.cl=1;gdSmoke(q.p)}if(q.cl&&rnd()<.5)parts.push({p:add(q.p,[0,.15,0]),v:[(rnd()-.5)*.8,1.5+rnd(),(rnd()-.5)*.8],t:.9,l:.9,s:.16,c:[.82,.84,.87],g:-.5,e:0});if(q.t>g.life+g.fuse)gdNades.splice(i,1);continue}
  if(q.id==='trap'&&(q.rest||q.t>4)){gdNades.splice(i,1);const mine=gdTraps.filter(t=>t.o===q.o);if(mine.length>=2)gdTraps.splice(gdTraps.indexOf(mine[0]),1);
   gdTraps.push({p:q.p.slice(),o:q.o,t:0,snap:0,yaw:q.o?q.o.yaw:0,uid:++gdUid});gdSnd('set',q.p)}}
 for(let i=gdClouds.length;i--;){const c=gdClouds[i];c.t+=dt;if(c.t>=c.life)gdClouds.splice(i,1)}
 for(let i=gdTraps.length;i--;){const t=gdTraps[i],g=GD.trap;t.t+=dt;
  if(t.snap){t.snap+=dt;if(t.snap>1.6)gdTraps.splice(i,1);continue}
  if(t.t>g.life){gdTraps.splice(i,1);continue}if(t.t<.7)continue;
  for(const x of ents){if(!x.alive||x===t.o||(t.o&&!enemy(t.o,x)))continue;const dy=x.pos[1]-t.p[1];if(dy<-.6||dy>1.1||hyp(x.pos[0]-t.p[0],x.pos[2]-t.p[2])>g.r)continue;
   t.snap=.001;t.vic=x;x.root=max(x.root||0,g.root);x.vel[0]=x.vel[2]=0;x.slide=0;damage(x,g.dmg,t.o,false,'trap');gdSnapFx(t.p);gdEvt({e:'n',p:t.p.map(gdR)});
   if(x===P)gdToast(tr('g.snared'),'#ff7a6a');break}}
 gdFxUpdate(dt);
 gdBots(dt);
}

// bots: heal when safe, frag / firecracker visible enemies, smoke when hurt under fire, drop traps while roaming
function gdAimVel(o,tp,spd){const dx=tp[0]-o[0],dz=tp[2]-o[2],X=hyp(dx,dz)||.01,Y=tp[1]-o[1],v2=spd*spd,disc=v2*v2-GG*(GG*X*X+2*Y*v2);
 const th=disc<0?PI/4:atan2(v2-sqrt(disc),GG*X);return[dx/X*cos(th)*spd,sin(th)*spd,dz/X*cos(th)*spd]}
function gdBotThrow(b,id,tp){const err=[.12,.07,.03][OPT.diff]||.07,d=hyp(tp[0]-b.pos[0],tp[2]-b.pos[2]);tp=[tp[0]+(rnd()-.5)*2*err*d,tp[1],tp[2]+(rnd()-.5)*2*err*d];
 const o=eye(b),v=gdAimVel(o,tp,15);b.yaw=atan2(-v[0],-v[2]);return gdUse(b,id,v)}
function gdBots(dt){
 if(G.rs!=='live'&&isRounds())return;const D=OPT.diff|0;
 for(const b of ents){if(!b.bot||!b.alive)continue;b.gai=(b.gai==null?rnd()*.6:b.gai)-dt;if(b.gai>0)continue;b.gai=.5+rnd()*.5;
  if(b.gUse||b.glock>0)continue;const be=eye(b);let t=null,td=1e9;
  for(const o of ents){if(!o.alive||!enemy(b,o))continue;const d=len(sub(o.pos,b.pos));if(d<td&&d<40&&gdLos(be,eye(o))){td=d;t=o}}
  const safe=!t&&b.lastDmg>1.2;
  if(b.hp<45&&safe&&gdCan(b,'medkit')){gdUse(b,'medkit');continue}
  if(b.hp<75&&safe&&gdCan(b,'bandage')){gdUse(b,'bandage');continue}
  if(t){const tp=add(t.pos,scl([t.vel[0],0,t.vel[2]],.7));
   if(b.hp<40&&b.lastDmg<1&&gdCan(b,'smoke')&&rnd()<.35+.15*D){gdBotThrow(b,'smoke',add(b.pos,scl(nrm(sub(t.pos,b.pos)),3)));continue}
   if(td<8&&gdCan(b,'cracker')&&rnd()<.15+.1*D){gdBotThrow(b,'cracker',tp);continue}
   if(td>7&&td<26&&gdCan(b,'frag')&&rnd()<.08+.07*D){gdBotThrow(b,'frag',tp);continue}
  }else if(gdCan(b,'trap')&&hyp(b.vel[0],b.vel[2])>2&&rnd()<.03+.02*D&&!gdTraps.some(x=>hyp(x.p[0]-b.pos[0],x.p[2]-b.pos[2])<6)){
   const f=fwdOf(b.yaw,0);gdUse(b,'trap',[f[0]*2,3,f[2]*2])}}}

// sounds (procedural, own small graph on the game's AudioContext)
let gdAC=null,gdOut=null,gdNB=null,gdVolT=0;
function gdCtx(){const c=(GA&&GA.context)||AC;if(!c||c.state!=='running')return null;
 if(c!==gdAC){gdAC=c;gdOut=c.createGain();gdOut.connect(c.destination);gdNB=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=gdNB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1;gdVolT=0}
 if((gdVolT-=1)<=0){gdVolT=30;let v=.8;try{if(UIX&&UIX.getSettings){const s=UIX.getSettings();if(s&&s.volume!=null)v=s.volume/100}}catch(x){}gdOut.gain.value=.6*v}return c}
function gdN(c,o,t,du,f0,f1,ty,q,v){const s=c.createBufferSource();s.buffer=gdNB;const f=c.createBiquadFilter();f.type=ty;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+du);f.Q.value=q;
 const g=c.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+du);s.connect(f);f.connect(g);g.connect(o);s.start(t,rnd()*.5);s.stop(t+du)}
function gdO(c,o,t,du,f0,f1,ty,v,a=0){const s=c.createOscillator();s.type=ty;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(f1,t+du);const g=c.createGain();
 g.gain.setValueAtTime(a?.0001:v,t);if(a)g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+du);s.connect(g);g.connect(o);s.start(t);s.stop(t+du)}
const GDSND={
 throw:(c,o,t)=>gdN(c,o,t,.28,500,2200,'bandpass',1.4,.5),
 bounce:(c,o,t)=>{gdO(c,o,t,.07,1300+rnd()*500,900,'triangle',.35);gdN(c,o,t,.05,3000,1500,'bandpass',3,.3)},
 pop:(c,o,t)=>{gdN(c,o,t,.09,6000,900,'highpass',.7,1.2);gdO(c,o,t,.05,500,120,'square',.25)},
 hiss:(c,o,t)=>{gdN(c,o,t,.08,2000,800,'bandpass',2,.6);gdN(c,o,t+.05,2.6,5200,1400,'highpass',.4,.35)},
 snap:(c,o,t)=>{gdO(c,o,t,.18,950,700,'square',.25);gdO(c,o,t,.25,1420,1300,'triangle',.3);gdN(c,o,t,.08,4000,2000,'bandpass',2,.8)},
 set:(c,o,t)=>{gdO(c,o,t,.05,700,500,'square',.15);gdO(c,o,t+.12,.05,900,700,'square',.12)},
 rip:(c,o,t)=>{for(let i=0;i<5;i++)gdN(c,o,t+i*.07,.06,2500+rnd()*1500,1200,'bandpass',1.5,.35)},
 zip:(c,o,t)=>{gdN(c,o,t,.35,1500,4500,'bandpass',4,.4);gdO(c,o,t+.4,.08,600,500,'square',.12)},
 heal:(c,o,t)=>{gdO(c,o,t,.22,523,523,'sine',.25,.02);gdO(c,o,t+.08,.25,659,659,'sine',.22,.02);gdO(c,o,t+.16,.4,784,790,'sine',.22,.02)},
 ring:(c,o,t)=>{gdO(c,o,t,2.4,3900,3600,'sine',.12,.05);gdO(c,o,t,2.2,3950,3700,'sine',.06,.05)}};
function gdSnd(k,pos,vol=1){if(TESTM)return;try{const c=gdCtx();if(!c)return;let v=vol,p=0;
 if(pos){const d=sub(pos,gdCam),L=len(d);v=vol/(1+L*.08);if(v<.03)return;p=L>.1?dot(d,rightOf(gdCamYaw))/L*.8:0}
 const g=c.createGain();g.gain.value=v;if(c.createStereoPanner){const s=c.createStereoPanner();s.pan.value=clamp(p,-1,1);g.connect(s);s.connect(gdOut)}else g.connect(gdOut);GDSND[k](c,g,c.currentTime)}catch(x){}}

// rendering: props as shaded boxes, the aim arc as glowing dots, smoke and flashes as soft alpha sprites
const PGS=mkP(`uniform mat4 uVP;uniform vec3 uC,uR,uU;out vec2 v;
const vec2 Q[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
void main(){v=Q[gl_VertexID];gl_Position=uVP*vec4(uC+v.x*uR+v.y*uU,1);}`,
`in vec2 v;uniform vec4 uCol;uniform float uSd;out vec4 o;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
void main(){float d=length(v),n=vn(v*2.2+uSd)*.6+vn(v*4.7-uSd)*.4;float a=smoothstep(1.,.15,d+(n-.5)*.55)*uCol.a;if(a<.004)discard;o=vec4(uCol.rgb*(.82+.3*n+.12*v.y),a);}`);
function gdBox(m,c,e){cube(m,c,e||0)}
function gdDrawProp(id,p,rot,blink){const g=GD[id],c=hx(g.c),a=hx(g.a),b=M(T(...p),RY(rot),RX(rot*.7));
 if(id==='frag'){gdBox(M(b,S(.15,.17,.15)),c);gdBox(M(b,T(0,.11,0),S(.07,.05,.07)),[.7,.7,.72]);gdBox(M(b,T(.05,.05,0),S(.025,.13,.04)),a)}
 else if(id==='cracker'){gdBox(M(b,S(.07,.24,.07)),c);gdBox(M(b,T(0,0,0),S(.075,.04,.075)),a);gdBox(M(b,T(0,.15,0),S(.04,.04,.04)),[1,.8,.3],blink?1:0)}
 else if(id==='smoke'){gdBox(M(b,S(.12,.26,.12)),c);gdBox(M(b,T(0,.05,0),S(.125,.05,.125)),a);gdBox(M(b,T(0,.14,0),S(.06,.03,.06)),[.3,.3,.32])}
 else if(id==='trap')gdDrawTrap({p,t:1,snap:0,yaw:rot},1)}
function gdDrawTrap(t,thrown){const g=GD.trap,b=M(T(t.p[0],t.p[1]+.02,t.p[2]),RY(t.yaw||0)),mt=[.62,.64,.68],k=t.snap?min(1,t.snap*12):0,on=t.t>.7&&!t.snap;
 gdBox(M(b,S(.5,.04,.5)),hx(g.c));gdBox(M(b,T(0,.04,0),S(.16,.04,.16)),[.25,.25,.27]);
 for(const s of[-1,1]){const j=M(b,T(0,.04,0),RZ(s*(1-k)*1.45),T(0,.17,0));gdBox(M(j,S(.06,.34,.46)),mt);for(let i=-2;i<=2;i++)gdBox(M(j,T(0,.19,i*.09),S(.05,.06,.035)),[.85,.87,.9])}
 const col=t.o?t.o.col:hx(g.a);if(!thrown)gdBox(M(b,T(.19,.05,.19),S(.05,.05,.05)),on&&(t.t%1)<.25?col:[.2,.2,.2],on&&(t.t%1)<.25?1:0)}
function gadgetsDraw(vp,cam,ey){
 gdCam=ey;gdCamYaw=atan2(-cam[8],-cam[10]);
 if(G.state!=='menu'){
  for(const q of gdNades)gdDrawProp(q.id,q.p,q.rot,(q.t*8|0)%2);
  for(const t of gdTraps)gdDrawTrap(t,0);
  for(const e of ents)if(e.root>0&&e.alive){const b=T(e.pos[0],e.pos[1]+.03,e.pos[2]);for(let i=0;i<6;i++){const a=i/6*PI*2+G.time;gdBox(M(b,RY(a),T(.42,.06,0),S(.05,.12,.24)),[.7,.72,.76])}}
  if(gdHold&&P&&P.alive&&G.state==='play'){const pts=gdArc(P,gdHold),a=hx(GD[gdHold].a),g=GD[gdHold];
   const H=pts.hit>0?pts.hit:pts.length-1;for(let i=8;i<=H;i+=2){const s=.05+.02*((i/2|0)%2);gdBox(M(T(...pts[i]),S(s,s,s)),a,1)}
   for(let i=H+1;i<pts.length;i+=3)gdBox(M(T(...pts[i]),S(.035,.035,.035)),a,1);
   const L=pts[H],r=g.r?min(g.r,5.5):.6,n=Math.round(10+r*4);for(let i=0;i<n;i++){const an=i/n*PI*2+G.time*.6;gdBox(M(T(L[0]+cos(an)*r,L[1]+.05,L[2]+sin(an)*r),RY(-an),S(.08,.04,.3)),a,1)}}}
 // sprites: smoke puffs (sorted far to near) and additive flashes
 const R=[cam[0],cam[1],cam[2]],U=[cam[4],cam[5],cam[6]],sp=[];
 for(const c of gdClouds){const rc=gdCloudR(c),al=min(1,c.t*2)*(c.t>c.life-2?max(0,(c.life-c.t)/2):1);
  for(const u of c.puffs){const ph=u.ph+c.t*.25,p=add(c.p,[u.o[0]*rc+sin(ph)*.25,u.o[1]*rc*.7+c.t*.04,u.o[2]*rc+cos(ph*1.3)*.25]);sp.push({p,s:u.s*rc*1.5+.4,c:[.8*u.sh,.82*u.sh,.86*u.sh],a:.78*al,sd:u.ph*7,d:len(sub(p,ey))})}}
 if(sp.length||gdFx.length){gl.useProgram(PGS);gl.bindVertexArray(EMPTY);f32.set(vp);gl.uniformMatrix4fv(PGS.u.uVP,false,f32);gl.enable(gl.BLEND);gl.depthMask(false);
  sp.sort((a,b)=>b.d-a.d);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const draw=(p,s,c,a,sd)=>{gl.uniform3fv(PGS.u.uC,p);gl.uniform3fv(PGS.u.uR,scl(R,s));gl.uniform3fv(PGS.u.uU,scl(U,s));gl.uniform4f(PGS.u.uCol,c[0],c[1],c[2],a);gl.uniform1f(PGS.u.uSd,sd);gl.drawArrays(gl.TRIANGLES,0,6)};
  for(const q of sp)draw(q.p,q.s,q.c,q.a,q.sd);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);for(const f of gdFx){const k=f.t/f.l;draw(f.p,f.s*(1.3-k*.3),f.c,k,3)}
  gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(PM);CP=PM;gl.bindVertexArray(CUBE.v)}
 // in-smoke haze for the camera
 let hz=0;for(const c of gdClouds){const rc=gdCloudR(c);if(rc>.5)hz=max(hz,clamp(1.15-len(sub(ey,c.p))/rc,0,1)*min(1,c.t*2)*(c.t>c.life-2?max(0,(c.life-c.t)/2):1))}
 gdHud(hz);
}

// HUD: gadget tiles (key, icon, charges, cooldown sweep) + touch button + stun / smoke overlays
const gdCss=document.createElement('style');gdCss.textContent=`
#gdh{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:12;display:none;gap:6px;pointer-events:none;font-family:system-ui,sans-serif}
#gdh .gt{position:relative;width:46px;height:46px;border-radius:11px;background:rgba(14,17,28,.62);border:2px solid rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;color:#fff}
#gdh .gt.on{border-color:#ffd24a;box-shadow:0 0 12px rgba(255,210,74,.35)}#gdh .gt.no{opacity:.35}
#gdh .gt.hold{transform:translateY(-4px);border-color:#fff}
#gdh .gt i{position:absolute;inset:0;border-radius:9px;pointer-events:none}
#gdh .gt b{position:absolute;right:3px;bottom:1px;font:800 12px system-ui;text-shadow:0 1px 2px #000}
#gdh .gt small{position:absolute;left:4px;top:1px;font:700 10px system-ui;opacity:.65}
#gdh .gt u{position:absolute;inset:auto 0 -5px;height:3px;border-radius:2px;background:#4ade80;transform-origin:left;text-decoration:none}
#gdfx{position:fixed;inset:0;z-index:9;pointer-events:none;opacity:0;background:radial-gradient(circle,#fff 0,#fffbe6 45%,rgba(255,240,200,.75) 100%)}
#gdsm{position:fixed;inset:0;z-index:9;pointer-events:none;opacity:0;background:radial-gradient(circle,rgba(200,205,212,.92),rgba(170,176,186,.97))}
#gtc{position:fixed;inset:0;z-index:51;pointer-events:none;display:none}
#gtc.on{display:block}
#gtc button{pointer-events:auto;position:absolute;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:none;border:2px solid rgba(255,255,255,.55);background:rgba(20,24,36,.45);color:#fff;border-radius:50%;padding:0;display:flex;align-items:center;justify-content:center;font:800 11px system-ui}
#gtc .gb{width:64px;height:64px;right:calc(4% + 178px);bottom:calc(26% + 24px);flex-direction:column}
#gtc .gb.dn{background:rgba(255,210,74,.75);color:#1a1a1a}#gtc .gb.no{opacity:.45}
#gtc .gb b{position:absolute;right:-2px;bottom:-2px;min-width:20px;height:20px;border-radius:10px;background:#ffd24a;color:#1a1a1a;font:800 12px/20px system-ui}
#gtc .gb i{position:absolute;inset:-2px;border-radius:50%;pointer-events:none}
#gtc .gs{width:40px;height:40px;right:calc(4% + 190px);bottom:calc(26% + 100px);font-size:18px}
body.touch #gdh{bottom:auto;top:10px;transform:translateX(-50%) scale(.78);transform-origin:top center}`;
document.head.appendChild(gdCss);
const gdEl=document.createElement('div');gdEl.id='gdh';document.body.appendChild(gdEl);
const gdFxEl=document.createElement('div');gdFxEl.id='gdfx';document.body.appendChild(gdFxEl);
const gdSmEl=document.createElement('div');gdSmEl.id='gdsm';document.body.appendChild(gdSmEl);
const gdTc=document.createElement('div');gdTc.id='gtc';gdTc.innerHTML='<button class="gb" data-g="use"><span></span><i></i><b></b></button><button class="gs" data-g="next">⟳</button>';document.body.appendChild(gdTc);
(()=>{const gb=gdTc.querySelector('.gb');let tid=null,lx=0,ly=0;
 gdTc.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();for(const t of e.changedTouches){const b=t.target.closest&&t.target.closest('button');if(!b)continue;
  if(b.dataset.g==='next')gdNext(1);else if(P&&P.alive){tid=t.identifier;lx=t.clientX;ly=t.clientY;gb.classList.add('dn');gdPress(P.gsel,true)}}},{passive:false});
 gdTc.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===tid&&P&&P.alive&&G.state==='play'&&!G.paused){const s=.0055*OPT.sens;P.yaw-=(t.clientX-lx)*s;P.pitch=clamp(P.pitch-(t.clientY-ly)*s,-1.5,1.5);lx=t.clientX;ly=t.clientY}},{passive:false});
 const end=e=>{for(const t of e.changedTouches)if(t.identifier===tid){tid=null;gb.classList.remove('dn');gdPress(null,false)}};
 gdTc.addEventListener('touchend',end);gdTc.addEventListener('touchcancel',end)})();
let gdSig='';
function gdHud(hz){
 const show=G.state==='play'&&P&&P.alive&&P.gch;gdEl.style.display=show?'flex':'none';
 const tOn=show&&!G.paused&&typeof TCH!=='undefined'&&TCH.on&&!TCH.mouse;gdTc.classList.toggle('on',!!tOn);
 gdFxEl.style.opacity=G.state==='play'?min(1,gdFlash*1.3).toFixed(3):0;
 const blur=P&&P.alive&&P.stun>0?min(4,P.stun*2.2):0;cv.style.filter=blur>.05&&G.state==='play'?`blur(${blur.toFixed(1)}px)`:'';
 gdSmEl.style.opacity=G.state==='play'?(hz*.9).toFixed(3):0;
 if(!show)return;
 const ids=GDIDS.filter(id=>gdOwned(P,id)),sig=ids.join()+'|'+I18N_lang();
 if(sig!==gdSig){gdSig=sig;gdEl.innerHTML=ids.map(id=>`<div class="gt" data-id="${id}" title="${gdName(id)}"><small>${GDIDS.indexOf(id)+4}</small>${gdSvg(id)}<i></i><b></b><u></u></div>`).join('')}
 for(const el of gdEl.children){const id=el.dataset.id,n=P.gch[id]|0,cd=max(0,P.gcd[id]||0),g=GD[id];
  el.classList.toggle('on',P.gsel===id);el.classList.toggle('no',!n);el.classList.toggle('hold',gdHold===id);
  el.querySelector('b').textContent=n;el.querySelector('i').style.background=cd>0&&n?`conic-gradient(rgba(0,0,0,.62) ${(cd/g.cd*360).toFixed(0)}deg,transparent 0)`:'';
  const u=el.querySelector('u');const us=P.gUse&&P.gUse.id===id;u.style.display=us?'block':'none';if(us)u.style.transform=`scaleX(${(1-P.gUse.t/g.use).toFixed(3)})`}
 if(tOn){const gb=gdTc.querySelector('.gb'),id=P.gsel,n=P.gch[id]|0,cd=max(0,P.gcd[id]||0);if(gb.dataset.id!==id){gb.dataset.id=id;gb.querySelector('span').innerHTML=gdSvg(id)}
  gb.querySelector('b').textContent=n;gb.classList.toggle('no',!n);gb.querySelector('i').style.background=cd>0&&n?`conic-gradient(rgba(0,0,0,.55) ${(cd/GD[id].cd*360).toFixed(0)}deg,transparent 0)`:''}}
// test / debug surface (wired into window.__game by 150-hook)
function gdState(){return{ids:GDIDS.slice(),owned:P?GDIDS.filter(id=>gdOwned(P,id)):[],charges:P&&P.gch?Object.assign({},P.gch):{},cooldowns:P&&P.gcd?Object.assign({},P.gcd):{},selected:P&&P.gsel,
 using:P&&P.gUse?P.gUse.id:null,holding:gdHold,stun:P?max(0,P.stun||0):0,root:P?max(0,P.root||0):0,nades:gdNades.map(q=>({id:q.id,x:q.p[0],y:q.p[1],z:q.p[2],rest:!!q.rest})),
 clouds:gdClouds.map(c=>({x:c.p[0],y:c.p[1],z:c.p[2],r:gdCloudR(c)})),traps:gdTraps.map(t=>({x:t.p[0],y:t.p[1],z:t.p[2],snapped:!!t.snap})),stats:JSON.parse(JSON.stringify(gdStats))}}
const GDX={GD,use:gdUse,press:gdPress,next:gdNext,reset:gdReset,smokeBlocks,los:gdLos,arc:gdArc,
 spawn(id,pos,vel,owner,t0){gdNades.push({id,p:pos.slice(),v:(vel||[0,0,0]).slice(),o:owner||null,t:t0||0,rot:0,spin:0,rest:0,gt:0,uid:++gdUid});return gdNades.length},
 trap(pos,owner){gdTraps.push({p:pos.slice(),o:owner||null,t:1,snap:0,yaw:0,uid:++gdUid});return gdTraps.length},
 smoke(pos,age){gdSmoke(pos);if(age)gdClouds[gdClouds.length-1].t=age;return gdClouds.length},clear:gdClear};
