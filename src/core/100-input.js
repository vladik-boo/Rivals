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
 let mx=(KEYS.KeyD?1:0)-(KEYS.KeyA?1:0)+TCH.mx,mz=(KEYS.KeyW?1:0)-(KEYS.KeyS?1:0)+TCH.mz;if(frz)mx=mz=0;
 const wx=-sin(P.yaw)*mz+cos(P.yaw)*mx,wz=-cos(P.yaw)*mz-sin(P.yaw)*mx,l=hyp(wx,wz),am=min(1,hyp(mx,mz)),cr=!!(KEYS.KeyC||TCH.crouch);
 P.ads=!!(MB[2]||TCH.aim)&&!w.melee&&P.rl<=0&&P.swap<=0;
 const sprint=(KEYS.ShiftLeft||TCH.sprint)&&mz>0&&!P.ads;let sp=cr?3.6:sprint?9.6:7.2;if(P.ads)sp*=.65;if(w.melee)sp*=1.12;
 const hs=hyp(P.vel[0],P.vel[2]);
 if(cr&&!P.cw&&P.ground&&hs>7.5&&P.slide<=0){P.slide=.8;P.vel[0]*=13/hs;P.vel[2]*=13/hs}P.cw=cr;
 let wish=l?[wx/l*sp*am,wz/l*sp*am]:[0,0];if(P.slide>0){P.slide-=dt;wish=[P.vel[0]*.3,P.vel[2]*.3]}
 phys(P,dt,wish,!!(KEYS.Space||TCH.jump)&&!frz,cr||P.slide>0);
 if(!frz&&MB[0]&&(w.auto||!P.trig)&&locked!==null)tryFire(P);P.trig=MB[0];
}
function entTimers(e,dt){e.cd-=dt;e.flash-=dt;e.swing-=dt;e.swap-=dt;e.lastDmg+=dt;e.kick*=Math.exp(-dt*12);
 if(e.rl>0){e.rl-=dt;if(e.rl<=0){e.rl=0;e.ammo[e.wi]=W[e.ws[e.wi]].mag}}
 if(e.alive&&e.lastDmg>5&&e.hp<100)e.hp=min(100,e.hp+dt*14);
 e.walk+=hyp(e.vel[0],e.vel[2])*dt*1.7;if(!e.alive)e.dead+=dt}

