// combat
function spread(f,s){if(s<=0)return f;const r=nrm(abs(f[1])>.99?crs(f,[1,0,0]):crs(f,[0,1,0])),u=crs(r,f),a=rnd()*PI*2,m=s*sqrt(rnd());return nrm(add(f,add(scl(r,cos(a)*m),scl(u,sin(a)*m))))}
function trace(e,o,d,mx){const wh=rayWorld(o,d,mx);let t=wh?wh.t:mx,he=null,head=0;
 for(const x of ents){if(x===e||!x.alive||!enemy(e,x))continue;for(const[a,b,h]of hitboxes(x)){const r=rayAABB(o,d,a,b,t);if(r&&r.t<t){t=r.t;he=x;head=h}}}
 return{t,p:add(o,scl(d,t)),e:he,head,n:!he&&wh&&wh.t===t?wh.n:null}}
function burst(p,n,c,sp,sz,life,g=14,e=0){for(let i=0;i<n&&parts.length<500;i++){const v=nrm([rnd()-.5,rnd()-.5+.3,rnd()-.5]);parts.push({p:p.slice(),v:scl(v,sp*(.4+rnd()*.8)),t:life*(.6+rnd()*.6),l:life,s:sz*(.6+rnd()*.7),c,g,e})}}
function reload(e){const w=W[e.ws[e.wi]];if(e.rl>0||w.melee||e.ammo[e.wi]>=w.mag)return;e.rl=w.rel;if(e===P)snd('rel',.8)}
function switchW(e,i){if(i===e.wi||i<0||i>2)return;e.wi=i;e.rl=0;e.cd=max(e.cd,.28);e.swap=.28;e.ads=false;if(e===P)buildSlots()}
function muzzle(e){if(e===P&&P.mzw)return P.mzw;if(e.mzw)return e.mzw;return add(eye(e),add(scl(fwdOf(e.yaw,e.pitch),.7),add(scl(rightOf(e.yaw),.2),[0,-.25,0])))}
const fall=(w,d)=>!w.fo||d<w.fo?1:max(.55,1-(d-w.fo)/(w.fo*2));
function tryFire(e){
 const wk=e.ws[e.wi],w=W[wk];if(e.cd>0||e.rl>0||!e.alive)return false;
 const o=eye(e),f=fwdOf(e.yaw,e.pitch);
 if(w.melee){e.cd=w.rate;e.swing=.3;sndAt('kn',o);let best=null,bd=w.rng+.4;
  for(const x of ents){if(x===e||!x.alive||!enemy(e,x))continue;const c=[x.pos[0],x.pos[1]+x.h*.6,x.pos[2]],v=sub(c,o),d=len(v);if(d<bd&&dot(scl(v,1/d),f)>.55&&!rayWorld(o,scl(v,1/d),d)){bd=d;best=x}}
  NETG.onFire(e,wk,null);if(best){burst([best.pos[0],best.pos[1]+1.1,best.pos[2]],6,best.col,4,.08,.4);damage(best,w.dmg,e,false,wk)}return true}
 if(e.ammo[e.wi]<=0){reload(e);return false}
 e.ammo[e.wi]--;e.cd=w.rate;e.flash=.05;
 let sp=e.ads?w.ads:w.sp;if(!e.ground)sp=sp*1.5+.01;if(!e.ads)sp+=hyp(e.vel[0],e.vel[2])*.0012;if(e.h<1.6)sp*=.75;if(e.bot&&w.scope)sp=.004;
 sndAt(wk,o);if(BS)try{BS.onNoise(e.pos,35)}catch(x){}
 if(e===P){P.kick+=w.kick;P.pitch=min(1.5,P.pitch+w.kick*.5);P.yaw+=(rnd()-.5)*w.kick*.25}
 const mz=muzzle(e);
 if(w.proj){const rk={p:add(o,scl(f,.6)),v:scl(spread(f,sp),w.spd||42),o:e,t:0,w:wk};rockets.push(rk);NETG.onRocket(rk);if(e.ammo[e.wi]<=0)reload(e);return true}
 const hits=new Map(),ends=[];
 for(let i=0;i<(w.pel||1);i++){const d=spread(f,sp),h=trace(e,o,d,250);
  if(i<4||rnd()<.4){tracers.push({a:mz,b:h.p,t:.06});ends.push(h.p)}
  if(h.e){const dm=w.dmg*(h.head?(w.hs||1.6):1)*fall(w,h.t),q=hits.get(h.e)||{d:0,h:0};q.d+=dm;q.h|=h.head;hits.set(h.e,q);burst(h.p,3,h.e.col,3,.07,.3)}
  else if(h.n){burst(add(h.p,scl(h.n,.05)),3,[1,.85,.4],3,.05,.25,14,1);if(decals.length>90)decals.shift();const s=[.14,.14,.14];s[h.n.indexOf(h.n.find(v=>v))]=.01;decals.push(M(T(...add(h.p,scl(h.n,.006))),S(...s)))}}
 NETG.onFire(e,wk,ends);
 for(const[x,q]of hits)damage(x,Math.round(q.d),e,!!q.h,wk);
 if(e.ammo[e.wi]<=0)reload(e);
 return true;
}
function explode(pt,owner,wk){wk=wk||'rl';const ew=W[wk],R=ew.rad||4.5;sndAt('ex',pt);burst(pt,26,[1,.6,.15],9,.22,.5,8,1);burst(pt,14,[.35,.35,.38],4,.35,1.1,-2);
 for(const x of ents){if(!x.alive)continue;if(x!==owner&&owner&&!enemy(owner,x))continue;const c=[x.pos[0],x.pos[1]+.9,x.pos[2]],v=sub(c,pt),d=len(v);if(d>R)continue;
  if(d>.3&&rayWorld(pt,scl(v,1/d),d))continue;const k=1-max(0,d-1)/(R-1),kb=x===owner?1.25:1;x.vel=add(x.vel,add(scl(nrm(v),11*k*kb),[0,4*k*kb,0]));x.ground=false;
  if(x!==owner)damage(x,Math.round(ew.dmg*k),owner,false,wk)}}
function damage(e,dm,by,head,wk){
 // rules: no self-damage from weapons (rocket jumps are free), no team damage
 if(!e.alive||(G.rs!=='live'&&by))return;if(by&&wk&&by===e)return;if(by&&by!==e&&!enemy(by,e))return;
 if(NETG.onDamage(e,dm,by,head,wk))return;
 if(wk)dm=max(1,Math.round(dm*DMG_SCALE));
 // armor: shield points soak damage before health
 if(e.sh>0){const a=min(e.sh,dm);e.sh-=a;dm-=a}
 e.hp-=dm;e.lastDmg=0;if(BS&&by&&by!==e)try{BS.onDamage(ents.indexOf(e),ents.indexOf(by))}catch(x){}if(e.bot&&by&&by!==e){e.aggro=by;if(!e.tgt){e.ls=by.pos.slice();e.lst=0}}
 if(e===P){G.vig=min(1,G.vig+dm/60);snd('hurt',.6);UIX&&UIX.hud.damage(uiDamageDir(by))}
 if(by===P&&e!==P){G.hm=1;G.hmk=0;snd(head?'head':'hit');UIX&&e.hp>0&&UIX.hud.hit(false)}
 if(e.hp<=0){e.hp=0;kill(e,by,wk,head)}
}
function kill(e,by,wk,head){NETG.onKill(e,by,wk,head);e.alive=false;e.dead=0;e.d++;e.resp=3;e.streak=0;if(by&&by!==e){by.k++;by.streak=(by.streak||0)+1}
 burst([e.pos[0],e.pos[1]+1,e.pos[2]],18,e.col,6,.14,.8);
 feed.unshift({a:by?by.name:'',ac:by?by.col:null,w:wk?(W[wk]?W[wk].n:gdName(wk)):'',v:e.name,vc:e.col,h:head,t:5});if(feed.length>5)feed.pop();renderFeed();
 if(UIX){const tm=x=>!x?'':isRounds()?(x.team?'b':'a'):(x===P?'a':'b');UIX.hud.killFeed({killer:by&&by!==e?by.name:'',victim:e.name,weapon:wk||'ar',headshot:!!head,killerTeam:tm(by),victimTeam:tm(e),killerIsMe:by===P,victimIsMe:e===P});if(by===P&&e!==P)UIX.hud.hit(true)}
 if(by===P&&e!==P){G.hmk=1;G.hm=1;snd('kill');if(typeof ECON!=='undefined'){const c=ECON.kill({head,streak:P.streak});if(c&&UIX&&UIX.hud.coins)UIX.hud.coins(ECON.coins,c)}showMsg('',tr(head?'c.elimHead':'c.elim',{name:e.name}),1.5)}
 if(e===P){P.killer=by;showMsg('',tr('c.elimBy',{name:by&&by!==P?by.name:tr('c.world')}),3)}
}

