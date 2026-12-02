// render
let VW=1,VH=1;
// adaptive resolution: drop render scale when the frame rate sags (phones), raise it back when there is headroom
let RS=1,rsT=0;
function resize(){const cap=min(devicePixelRatio||1,TCH.on&&!TCH.mouse?1.25:1.5);
 if(!TESTM&&G.state==='play'&&!G.paused&&(rsT+=1)>45){rsT=0;if(fpsA<42&&RS>.55)RS-=.1;else if(fpsA>57&&RS<1)RS=min(1,RS+.05)}
 const d=cap*RS;const w=Math.floor(innerWidth*d),h=Math.floor(innerHeight*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}VW=w;VH=h}
function drawGun(base,wk,e,first){const acc=hx(AC_[wk]);if(W[wk].shield&&!first)base=M(base,T(-.12,-.5,.02),S(1.05,1.45,1)); // held in front of the body in third person
const gp=GM[wk];for(let i=0;i<gp.length;i++){const p=gp[i],k=cosmGun(e,wk,i,p[6],acc);if(k){cube(M(base,T(p[0],p[1],p[2]),S(p[3],p[4],p[5])),k[0],k[1]);continue}const c=p[6]==='A'||p[6]==='E'?acc:hx(p[6]);cube(M(base,T(p[0],p[1],p[2]),S(p[3],p[4],p[5])),c,p[6]==='E'?1:0)}
 if(e.flash>0&&!W[wk].melee){const mzp=xf(base,[0,W[wk].k==='rl'?.04:.04,W[wk].mz]);if(!first||1)cube(M(T(...mzp),RZ(rnd()*3),S(.12,.12,.12)),[1,.85,.4],1)}}
function drawChar(e,shadow){
 if(!e.alive&&e.dead>3)return;
 const co=1.8-e.h,hh=.8-co,hs=hyp(e.vel[0],e.vel[2]);
 let y=e.pos[1];let base=M(T(e.pos[0],y,e.pos[2]),RY(e.yaw));
 if(!e.alive){const f=min(1,e.dead/.4);base=M(T(e.pos[0],y-max(0,e.dead-2)*1.2,e.pos[2]),RY(e.yaw),RX(f*1.45))}
 if(typeof ANIM!=='undefined'){const wk=e.ws[e.wi],R=ANIM.pose(e,W[wk]),z=e.cz,C={col:z?z.torso:e.col,arm:z?z.arm:e.col,skin:e.skin,hair:e.hair,pants:z?z.pants:[.17,.19,.26],dark:[.12,.12,.14],shoe:z?z.shoe:[.12,.12,.14]};
  base=cosmBase(e,base);cosmDraw(e,base,R,C,shadow);const gm=mul(base,R.gun);drawGun(gm,wk,e,false);e.mzw=xf(gm,[0,.04,W[wk].mz]);return}
 const sw=e.ground&&e.alive?sin(e.walk)*.7*min(1,hs/6):0,pants=[.17,.19,.26];
 for(const s of[-1,1])cube(M(base,T(s*.15,hh,0),RX(s*sw+(co>.2?.5:0)),T(0,-hh/2,0),S(.22,hh,.26)),pants);
 cube(M(base,T(0,hh+.34,0),S(.62,.68,.34)),e.col);
 cube(M(base,T(0,hh+.06,0),S(.64,.1,.36)),[.12,.12,.14]);
 const hm=M(base,T(0,hh+.9,0),RX(e.pitch*.4));cube(M(hm,S(.42,.42,.42)),e.skin);cube(M(hm,T(0,.2,.02),S(.45,.1,.45)),e.hair);
 if(!shadow)for(const s of[-1,1])cube(M(hm,T(s*.09,.03,-.212),S(.07,.1,.02)),[.08,.08,.1]);
 const wk=e.ws[e.wi],sv=e.swing>0?sin(e.swing/.3*PI)*1.2:0,ap=e.alive?e.pitch:0;
 cube(M(base,T(.3,hh+.58,0),RX(ap-sv),RY(.25),T(0,0,-.19),S(.15,.15,.42)),e.col);
 if(!W[wk].melee)cube(M(base,T(-.3,hh+.58,0),RX(ap),RY(-.5),T(0,0,-.25),S(.15,.15,.52)),e.col);
 const gm=M(base,T(.17,hh+.55,0),RX(ap-sv),T(0,0,-.36));drawGun(gm,wk,e,false);e.mzw=xf(gm,[0,.04,W[wk].mz]);
}
function vmMatrix(cam){const w=W[P.ws[P.wi]],at=P.at,hs=P.ground?hyp(P.vel[0],P.vel[2]):0,bx=sin(P.bob)*.014*min(1,hs/7)*(1-at*.85),by=-abs(cos(P.bob))*.012*min(1,hs/7)*(1-at*.85);
 const r=P.rl>0?sin((1-P.rl/w.rel)*PI):0,sw=P.swap>0?P.swap/.28:0,sv=P.swing>0?sin(P.swing/.3*PI):0;
 // shield: held low and centred so the crosshair looks through the visor slot; a bash shoves it forward, a blocked hit jolts it
 if(w.shield){const j=max(0,P.blkT||0)*.5;return M(cam,T(.1+bx,-.2+by-sw*.3+j*.2,-.52-sv*.22+j),RX(sv*.12+j),S(.8,.8,.8))}
 const off=[.22*(1-at)+bx-sv*.12,-.22+(.22-.092)*at+by-r*.08-sw*.25,-.4+.07*at+P.kick*.5];
 return M(cam,T(...off),RX(P.kick*2.2-r*.5+sv*.4),RY(-sv*.6),RZ(r*.3),S(.8,.8,.8))}
function render(dt){
 resize();
 if(!MAP)MAP=genMap(OPT.map);if(MAP.dirty)mapMesh(MAP);
 if(P)P.tp=0;let ey,yaw,pitch,fov=uiFov?2*Math.atan(Math.tan(uiFov*PI/360)/(VW/VH)):70*PI/180;
 fov*=TCH.fovK;
 if(G.state==='play'&&P){
  if(P.alive){ey=eye(P);yaw=P.yaw;pitch=P.pitch;const w=W[P.ws[P.wi]];P.at+=((P.ads?1:0)-P.at)*min(1,dt*14);fov=fov/(1+(w.zoom?w.zoom-1:0)*P.at);P.bob+=hyp(P.vel[0],P.vel[2])*dt*1.5;
   if(P.emo){const c=emoteCam();if(c.on){ey=c.ey;yaw=c.yaw;pitch=c.pitch;P.tp=1}}}
  else if(SPEC&&SPEC.alive){ey=eye(SPEC);yaw=SPEC.yaw;pitch=SPEC.pitch}
  else{const k=P.killer&&P.killer!==P&&P.killer.alive?P.killer:null;ey=[P.pos[0],P.pos[1]+2.6+min(P.dead,1)*1.5,P.pos[2]];const tg=k?add(k.pos,[0,1.2,0]):[P.pos[0]+.01,P.pos[1],P.pos[2]-.01];const v=sub(tg,ey);yaw=atan2(-v[0],-v[2]);pitch=atan2(v[1],hyp(v[0],v[2]))}
 }else{G.orbit+=dt*.06;const R=max(MAP.W,MAP.D)*.48;ey=[cos(G.orbit)*R,16,sin(G.orbit)*R];const v=sub([0,1,0],ey);yaw=atan2(-v[0],-v[2]);pitch=atan2(v[1],hyp(v[0],v[2]))}
 if(GA&&GA.setListener)try{const f=fwdOf(yaw,pitch);GA.setListener({x:ey[0],y:ey[1],z:ey[2]},{x:f[0],y:f[1],z:f[2]})}catch(e){}
 const roll=P&&G.state==='play'?(P.roll=(P.roll||0)+(((P.slide>0&&P.alive)?.07:0)-(P.roll||0))*min(1,dt*10)):0;
 const cam=M(T(...ey),RY(yaw),RX(pitch),RZ(roll)),view=M(RZ(-roll),RX(-pitch),RY(-yaw),T(-ey[0],-ey[1],-ey[2])),proj=persp(fov,VW/VH,.05,400),vp=mul(proj,view);
 // shadow pass
 gl.bindFramebuffer(gl.FRAMEBUFFER,shFB);gl.viewport(0,0,SMS,SMS);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);
 CP=PS;gl.useProgram(PS);f32.set(MAP.lvp);gl.uniformMatrix4fv(PS.u.uL,false,f32);
 f32.set(I());gl.uniformMatrix4fv(PS.u.uM,false,f32);for(const g of MAP.groups){gl.bindVertexArray(g.vao.v);gl.drawArrays(gl.TRIANGLES,0,g.vao.n)}
 gl.bindVertexArray(CUBE.v);if(G.state!=='menu')for(const e of ents)drawChar(e,true);
 gl.disable(gl.POLYGON_OFFSET_FILL);
 // main
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,VW,VH);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const top=hx(MAP.top),hor=hx(MAP.hor);
 gl.useProgram(PK);gl.depthMask(false);gl.bindVertexArray(EMPTY);const ty=Math.tan(fov/2);
 gl.uniform3fv(PK.u.uF,fwdOf(yaw,pitch));gl.uniform3fv(PK.u.uR,rightOf(yaw));gl.uniform3fv(PK.u.uU,crs(rightOf(yaw),fwdOf(yaw,pitch)));gl.uniform2f(PK.u.uTan,ty*VW/VH,ty);
 gl.uniform3fv(PK.u.uSun,MAP.sun);gl.uniform3fv(PK.u.uTop,top);gl.uniform3fv(PK.u.uHor,hor);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
 CP=PM;gl.useProgram(PM);const U=PM.u;f32.set(vp);gl.uniformMatrix4fv(U.uVP,false,f32);f32.set(MAP.lvp);gl.uniformMatrix4fv(U.uL,false,f32);
 gl.uniform3fv(U.uSun,MAP.sun);gl.uniform3fv(U.uCam,ey);gl.uniform3fv(U.uFog,hor);gl.uniform3fv(U.uSC,scl(MAP.sc,.78));
 gl.uniform3fv(U.uSky,add(scl(top,.25),[.32,.32,.34]));gl.uniform3fv(U.uGnd,[.33,.3,.28]);gl.uniform1f(U.uFd,MAP.fd);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.uniform1i(U.uSh,0);
 f32.set(I());gl.uniformMatrix4fv(U.uM,false,f32);gl.uniform3f(U.uT,1,1,1);gl.uniform1f(U.uE,0);gl.uniform1i(U.uAl,1);gl.activeTexture(gl.TEXTURE1);
 for(const g of MAP.groups){const t=g.tex&&TXS[g.tex];gl.bindTexture(gl.TEXTURE_2D,t||null);gl.uniform1f(U.uTx,t?1:0);gl.uniform1f(U.uSc,g.scale);gl.bindVertexArray(g.vao.v);gl.drawArrays(gl.TRIANGLES,0,g.vao.n)}
 gl.uniform1f(U.uTx,0);gl.activeTexture(gl.TEXTURE0);
 gl.bindVertexArray(CUBE.v);
 if(G.state!=='menu'){for(const e of ents)if(e!==P&&e!==SPEC)drawChar(e,false);if(!P.alive||P.tp)drawChar(P,false);}
 for(const r of rockets){const d=nrm(r.v);if(r.w==='gl'){cube(M(T(...r.p),RY(r.t*9),RX(r.t*7),S(.13,.13,.13)),[.3,.38,.2]);cube(M(T(...r.p),S(.06,.06,.06)),hx(AC_.gl),1);continue}cube(beam(r.p,sub(r.p,scl(d,.7)),.16),[.35,.42,.25]);cube(M(T(...r.p),S(.12,.12,.12)),[1,.5,.2],1)}
 for(const q of parts){const s=q.s*clamp(q.t/q.l*1.5,0,1);cube(M(T(...q.p),S(s,s,s)),q.c,q.e)}
 for(const t of tracers)cube(beam(t.a,t.b,t.w||.025),t.c||[1,.9,.55],1);
 dsDraw();secretDraw();
 gadgetsDraw(vp,cam,ey);
 modeDraw(vp,ey);
 // viewmodel
 if(G.state==='play'&&P&&P.alive&&!P.tp){const w=W[P.ws[P.wi]];
  const scoped=w.scope&&P.at>.85;$('scope').style.display=scoped?'block':'none';
  const gm=vmMatrix(cam);P.mzw=xf(gm,[0,.04,w.mz]);
  if(!scoped){gl.clear(gl.DEPTH_BUFFER_BIT);
   cube(M(gm,T(0,-.1,-.02),S(.085,.09,.11)),P.skin);cube(M(gm,T(.02,-.14,.16),S(.1,.1,.28)),P.cz?P.cz.arm:P.col);
   if(w.lh)cube(M(gm,T(-.01,-.035,w.lh),S(.09,.08,.11)),P.skin),cube(M(gm,T(-.06,-.08,w.lh+.2),RY(-.25),S(.1,.1,.34)),P.cz?P.cz.arm:P.col);
   else if(!w.melee)cube(M(gm,T(-.04,-.11,0),S(.085,.09,.11)),P.skin);
   drawGun(gm,P.ws[P.wi],P,true)}}
 else{$('scope').style.display='none';
  if(SPEC&&SPEC.alive&&G.state==='play'){gl.clear(gl.DEPTH_BUFFER_BIT);const wk=SPEC.ws[SPEC.wi],gm=M(cam,T(.22,-.22,-.4),RX(SPEC.kick*2),S(.8,.8,.8));SPEC.mzw=xf(gm,[0,.04,W[wk].mz]);
   cube(M(gm,T(0,-.1,-.02),S(.085,.09,.11)),SPEC.skin);cube(M(gm,T(.02,-.14,.16),S(.1,.1,.28)),SPEC.cz?SPEC.cz.arm:SPEC.col);drawGun(gm,wk,SPEC,true)}}
}

