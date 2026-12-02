// loop
let last=performance.now();
function frame(t){requestAnimationFrame(frame);const dt=min(.05,max(0,(t-last)/1000));last=t;if(dt>0)fpsA+=(1/dt-fpsA)*.05;step(dt)}
function step(dt){if(G.state==='play'&&(!G.paused||NETG.on))update(dt);if(NETG.on)NETG.tick(dt);specUpdate();render(dt);hud(dt);uiHud();modeHud()}
window.GAME={G,OPT,W,MAPN,get ents(){return ents},get P(){return P},get MAP(){return MAP},startMatch,step,update,genMap,tryFire,damage,KEYS,MB,switchW,astar,cellOf};
requestAnimationFrame(frame);
