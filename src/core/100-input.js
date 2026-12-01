// input
const TESTM=/[?&]test=1/.test(location.search);
const KEYS={},MB=[0,0,0];let locked=false;
addEventListener('keydown',e=>{KEYS[e.code]=1;if(['Tab','Space'].includes(e.code))e.preventDefault();if(G.state!=='play'||G.paused||!P||!P.alive)return;
 if(e.code==='Digit1')switchW(P,0);if(e.code==='Digit2')switchW(P,1);if(e.code==='Digit3')switchW(P,2);if(e.code==='KeyR')reload(P)});
addEventListener('keyup',e=>KEYS[e.code]=0);
addEventListener('blur',()=>{for(const k in KEYS)KEYS[k]=0;MB[0]=MB[2]=0});
cv.addEventListener('mousedown',e=>{MB[e.button]=1;if(G.state==='play'&&!locked&&!G.paused)lock()});
addEventListener('mouseup',e=>MB[e.button]=0);
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(G.state==='play'&&P&&P.alive)switchW(P,(P.wi+(e.deltaY>0?1:2))%3)});
let lockFail=false;
addEventListener('mousemove',e=>{if(!(locked||(lockFail&&TCH.mouse))||!P||G.state!=='play'||G.paused)return;const z=P.at>.5?1/W[P.ws[P.wi]].zoom||1:1,s=.0022*OPT.sens*z;P.yaw-=e.movementX*s;P.pitch=clamp(P.pitch-e.movementY*s,-1.5,1.5)});
function lock(){if(/[?&]test=1/.test(location.search))return;if(TCH.on&&!TCH.mouse){try{const d=document.documentElement;if(!document.fullscreenElement&&d.requestFullscreen)d.requestFullscreen().catch(()=>{})}catch(e){}return}try{if(!cv.requestPointerLock){lockFail=true;return}const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{lockFail=true})}catch(e){lockFail=true}}
document.addEventListener('pointerlockerror',()=>{lockFail=true});
document.addEventListener('pointerlockchange',()=>{const was=locked;locked=document.pointerLockElement===cv;if(was&&!locked&&G.state==='play'){G.paused=true;if(UIX){UIX.showPause();return}$('pause').style.display='flex';$('sens2').value=OPT.sens}});

function playerUpdate(dt){
 const w=W[P.ws[P.wi]],frz=G.rs==='pre';
 let mx=(KEYS.KeyD?1:0)-(KEYS.KeyA?1:0)+TCH.mx,mz=(KEYS.KeyW?1:0)-(KEYS.KeyS?1:0)+TCH.mz;if(frz||G.paused)mx=mz=0;
 const wx=-sin(P.yaw)*mz+cos(P.yaw)*mx,wz=-cos(P.yaw)*mz-sin(P.yaw)*mx,l=hyp(wx,wz),am=min(1,hyp(mx,mz)),cr=!!(KEYS.KeyC||TCH.crouch);
 P.ads=!!(MB[2]||TCH.aim)&&!w.melee&&P.rl<=0&&P.swap<=0;
 const sprint=(KEYS.ShiftLeft||TCH.sprint)&&mz>0&&!P.ads;let sp=cr?3.6:sprint?9.6:7.2;if(P.ads)sp*=.65;if(w.mv)sp*=w.mv;else if(w.melee)sp*=1.12;
 const hs=hyp(P.vel[0],P.vel[2]);
 // slide: press crouch while moving on the ground -> burst forward along the move direction, low camera, slowly decays; jump to hop out
 P.slcd=(P.slcd||0)-dt;
 if(cr&&!P.cw&&P.ground&&P.slide<=0&&P.slcd<=0&&(hs>3.5||l>0)){const dx=l?wx/l:P.vel[0]/(hs||1),dz=l?wz/l:P.vel[2]/(hs||1),v=max(hs+4.5,13.5);P.slide=.95;P.slcd=.35;P.vel[0]=dx*v;P.vel[2]=dz*v;sndAt('kn',P.pos)}
 P.cw=cr;
 let wish=l?[wx/l*sp*am,wz/l*sp*am]:[0,0];
 if(P.slide>0){P.slide-=dt;const k=Math.exp(-dt*1.4),h2=hyp(P.vel[0],P.vel[2]);if(P.ground){P.vel[0]*=k;P.vel[2]*=k}
  if(l&&h2>.1){const a=atan2(P.vel[2],P.vel[0]),b=atan2(wz,wx),na=a+clamp(wrap(b-a),-dt*1.2,dt*1.2);P.vel[0]=cos(na)*h2*(P.ground?k:1);P.vel[2]=sin(na)*h2*(P.ground?k:1)}
  wish=[P.vel[0],P.vel[2]];if(h2<5)P.slide=0}
 phys(P,dt,wish,!!(KEYS.Space||TCH.jump||TCH.jq>0)&&!frz&&!G.paused,cr||P.slide>0);TCH.jq=0;
 if(!frz&&!G.paused&&MB[0]&&(w.auto||!P.trig)&&locked!==null)tryFire(P);P.trig=MB[0];
}
function entTimers(e,dt){e.cd-=dt;e.flash-=dt;e.swing-=dt;e.swap-=dt;e.lastDmg+=dt;e.kick*=Math.exp(-dt*12);
 // burst rifle follow-up shots, dash-dagger strike at the end of the lunge, minigun spin-down, dash cooldown
 if(e.bq>0){e.bt-=dt;if(e.bt<=0){e.bq--;e.bt=W[e.ws[e.wi]].bi||.07;if(!tryFire(e,1))e.bq=0}}
 if(e.ps>0){e.ps-=dt;if(e.ps<=0&&e.alive&&e.ws[e.wi]===e.pw)meleeHit(e,e.pw)}
 if(e.spn>0&&e.cd<-.12)e.spn=max(0,e.spn-dt*1.6);e.dcd=(e.dcd||0)-dt;e.blkT=(e.blkT||0)-dt;
 if(e.rl>0){e.rl-=dt;if(e.rl<=0){e.rl=0;e.ammo[e.wi]=W[e.ws[e.wi]].mag}}
 if(e.alive&&e.lastDmg>5&&e.hp<100)e.hp=min(100,e.hp+dt*14);
 e.walk+=hyp(e.vel[0],e.vel[2])*dt*1.7;if(typeof ANIM!=='undefined')ANIM.tick(e,W[e.ws[e.wi]],dt);if(!e.alive)e.dead+=dt}

