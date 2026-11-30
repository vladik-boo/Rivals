// Not bundled (leading underscore). Drop-in glue for src/core/090-bots.js so the core
// drives bots through the BOTS module when it is present, and keeps its fallback otherwise.
// Uses core internals: ents, MAP, OPT, G, W, phys, tryFire, reload, switchW, rayWorld,
// astar, cellOf, sub, len, scl, rnd. Call botsInit() at the end of startMatch() and
// startRound(); in update() replace the botUpdate loop with
//   if(BS)botsUpdate(dt);else for(const e of ents)if(e.bot&&e.alive)botUpdate(e,dt);
// In damage(): if(BS&&by&&by!==e)BS.onDamage(ents.indexOf(e),ents.indexOf(by));
// In tryFire() after a shot: if(BS)BS.onNoise(e.pos,w.melee?6:35);

let BS=null;
function botsInit(){
 BS=null;if(typeof BOTS==='undefined')return;
 const ext=typeof MAPS!=='undefined'&&MAPS.nav&&MAP.src?MAPS.nav(MAP.src):null;
 const nav=ext||{
  path:(a,b)=>{const p=astar(cellOf(a[0],a[2]),cellOf(b[0],b[2]));let h=a[1];
   return p.length?p.map(q=>{const f=q.h-h>.62?1:0;h=q.h;return[q.x,q.h,q.z,f]}):null},
  random:r=>{const N=MAP.nav;for(let i=0;i<200;i++){const c=(r()*N.nx*N.nz)|0;if(N.h[c]<1.5)return[N.ox+c%N.nx+.5,N.h[c],N.oz+((c/N.nx)|0)+.5]}return[0,0,0]}};
 BS=BOTS.create({nav,map:{cover:MAP.cover,patrol:MAP.patrol},weapons:W,
  world:{los:(a,b)=>{const v=sub(b,a),d=len(v);return d<1e-3||!rayWorld(a,scl(v,1/d),d)}},
  difficulty:['easy','normal','hard'][OPT.diff]||'normal',seed:(rnd()*1e9)|0});
 ents.forEach((e,i)=>{if(e.bot)BS.add({id:i,team:e.team})});
}
function botsUpdate(dt){
 const snap={time:G.time,entities:ents.map((e,i)=>{const w=W[e.ws[e.wi]];return{id:i,team:e.team,alive:e.alive,hp:e.hp,maxHp:100,
  pos:e.pos,vel:e.vel,yaw:e.yaw,pitch:e.pitch,eye:e.h-.18,weapon:e.ws[e.wi],weapons:e.ws,
  mag:w.melee?1:e.ammo[e.wi],magSize:w.melee?1:w.mag,reloading:e.rl>0}})};
 const cm=BS.update(dt,snap),frz=G.rs==='pre';
 ents.forEach((b,i)=>{if(!b.bot||!b.alive)return;const c=cm.get(i);if(!c)return;
  if(c.weapon){const k=b.ws.indexOf(c.weapon);if(k>=0)switchW(b,k)}
  if(c.reload)reload(b);
  b.yaw=c.yaw;b.pitch=c.pitch;
  const sp=c.crouch?3.6:c.sprint?9.6:7.2,wish=frz?[0,0]:[c.moveX*sp,c.moveZ*sp];
  if(c.fire&&!frz)tryFire(b);
  phys(b,dt,wish,!frz&&c.jump,c.crouch);
 });
}
