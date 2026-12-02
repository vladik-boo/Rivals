// cosmetics glue (src/cosm = COSM): avatar look + weapon skins on entities, emotes (B), the hidden code on Range.
const CZ=typeof COSM!=='undefined'?COSM:null;
if(CZ){CZ.gm=GM;CZ.ac=AC_;CZ.weapons=Object.keys(W).filter(k=>!W[k].gadget&&GM[k])}
// e.lk = {l:look, w:{weapon:skin}, em}; e.cz = colours; e.cbx = accessory boxes
function cosmApply(e,lk){if(!CZ)return;e.lk=CZ.clean(lk);const ffa=!!(G.mode&&G.mode.ffa);e.cz=CZ.colors(e.lk.l,e.col,ffa);e.skin=e.cz.skin;e.hair=e.cz.hair;e.cbx=CZ.boxes(e.lk.l,e.cz);e.wsk=e.lk.w}
function cosmMine(){return CZ?CZ.net([...GUNS,...SECS,...MELEES]):null}
// called by startMatch after the entity list is built: the player wears their look, bots get a random one
function cosmAssign(){if(!CZ)return;for(const e of ents){if(e.lkNet){cosmApply(e,e.lkNet);continue}
 if(e===P&&!NETG.on)cosmApply(e,cosmMine());else if(e.bot){const r=CZ.random(rnd);if(rnd()<.3){const sk=Object.keys(CZ.SKINS).filter(s=>!CZ.SKINS[s].code&&s!=='default');r.w[e.ws[0]]=sk[(rnd()*sk.length)|0]}cosmApply(e,r)}
 else cosmApply(e,null)}}
// weapon part colour with the entity's skin for that weapon
function cosmGun(e,wk,i,p,acc){const sk=CZ&&e&&e.wsk&&e.wsk[wk];if(!sk||sk==='default')return null;return CZ.gunCol(sk,i,p,acc,performance.now()/1000)}
const EMO_COL=[[1,.17,.84],[.17,1,.95]];
// draw a body: parts from ANIM plus the look's accessories. Returns the (possibly emote-moved) base matrix.
function cosmBase(e,base){const m=e.emo;if(!m||!e.alive)return base;const t=m.t;
 if(m.id==='groove')return M(base,T(0,abs(sin(t*7))*.12,0),RY(sin(t*3.5)*.8),RZ(sin(t*7)*.1));
 if(m.id==='error'){const q=Math.floor(t*12),j=k=>((Math.sin(q*12.9898+k*78.233)*43758.5453)%1);return M(base,T(j(1)*.14,abs(j(2))*.1,j(3)*.14),RY(j(4)*.5),RZ(j(5)*.15))}
 return base}
function cosmDraw(e,base,R,C,shadow){
 const glitch=e.emo&&e.emo.id==='error'&&e.alive,q=glitch?Math.floor(e.emo.t*12):0;
 for(const p of R.parts){if(e.cbx&&p[1]==='hair')continue;let c=C[p[1]]||C.col;if(glitch&&((q+p[1].length)%4===0))c=EMO_COL[q&1];cube(mul(base,p[0]),c,glitch&&(q+p[1].length)%4===0?1:0)}
 if(e.cbx){const hm=mul(base,R.head),bm=R.body?mul(base,R.body):null;
  for(const x of e.cbx){const f=x.f==='head'?hm:bm;if(!f)continue;const b=x.b;cube(M(f,T(b[0],b[1],b[2]),S(b[3],b[4],b[5])),x.c,shadow?0:x.e)}}
 // error emote: a magenta/cyan ghost slips sideways now and then
 if(glitch&&!shadow&&q%5===0){const g=M(base,T(.18*(q&2?1:-1),0,0));for(const p of R.parts)cube(mul(g,p[0]),EMO_COL[(q>>1)&1],1)}}
// ---- emotes ----
function emoteStart(e,id){if(!CZ||!e||!e.alive||!CZ.EMOTES[id])return false;e.emo={id,t:0,d:CZ.EMOTES[id].dur};if(e===P)P.emoYaw=P.yaw;sndAt(id==='error'?'hit':'kn',e.pos);return true}
function emotePlay(){if(!P||!P.alive||G.state!=='play'||P.emo)return false;const id=CZ?CZ.emote:null;if(!id||!emoteStart(P,id))return false;NETG.emote&&NETG.emote(P,id);return true}
function cosmTick(dt){for(const e of ents){const m=e.emo;if(!m)continue;m.t+=dt;
 const mv=hyp(e.vel[0],e.vel[2])>1.2||abs(e.vel[1])>2;
 if(!e.alive||m.t>m.d||(m.t>.25&&mv)||e.cd>.05&&e.flash>0){e.emo=null;continue}
 if(m.id==='error'&&rnd()<dt*14)parts.push({p:[e.pos[0]+(rnd()-.5)*.9,e.pos[1]+.3+rnd()*1.6,e.pos[2]+(rnd()-.5)*.9],v:[(rnd()-.5)*.6,.4+rnd(),(rnd()-.5)*.6],t:.5,l:.5,s:.09,c:EMO_COL[(rnd()*2)|0],g:0,e:1})}}
// third-person camera while my emote plays: swings round to the front so you can see yourself
function emoteCam(){const m=P.emo,k=min(1,m.t/.35)*min(1,(m.d-m.t)/.3),a=(P.emoYaw||P.yaw)+PI*(1-k*.82)+m.t*.2,d=1.6+1.9*k,c=[P.pos[0],P.pos[1]+1.3,P.pos[2]];
 let dir=[-sin(a),.25*k,-cos(a)];dir=nrm(dir);const h=rayWorld(c,dir,d+.3),dd=h?max(.4,h.t-.3):d,ey=add(c,scl(dir,dd));const v=sub([c[0],c[1]-.15,c[2]],ey);
 return{ey,yaw:atan2(-v[0],-v[2]),pitch:atan2(v[1],hyp(v[0],v[2])),on:k>.05}}
addEventListener('keydown',e=>{if(e.code==='KeyB'&&!e.repeat&&G.state==='play'&&!G.paused)emotePlay()});
// ---- easter egg: a glitching block hides behind the last target board on Range and shows a redeem code ----
const SECRET={pos:[12,.45,13.85],found:false};
function secretOn(){return CZ&&MAP&&MAPID[MAP.id]==='range'&&G.state==='play'}
function secretTick(){if(!secretOn()||!P||!P.alive)return;const d=hyp(P.pos[0]-SECRET.pos[0],P.pos[2]-SECRET.pos[2]);
 if(d<1.4&&!SECRET.found){SECRET.found=true;showMsg(tr('cz.secret'),tr('cz.secretcode',{code:'HIDDEN404'}),6);snd('go');burst(SECRET.pos,24,[1,.17,.84],4,.1,.6)}
 if(d>4)SECRET.found=false}
function secretDraw(){if(!secretOn())return;const t=performance.now()/1000,q=Math.floor(t*10),p=SECRET.pos;
 cube(M(T(p[0],p[1]+sin(t*2)*.05,p[2]),RY(t*1.3),RX(q%7===0?.4:0),S(.32,.32,.32)),EMO_COL[q&1],1);
 cube(M(T(p[0]+(q%5===0?.2:0),p[1]+.32,p[2]),RY(-t),S(.12,.12,.12)),[1,1,1],1)}
if(window.I18N)I18N.add({en:{'cz.secret':'You found a secret!','cz.secretcode':'Redeem code: {code}'},ru:{'cz.secret':'Вы нашли секрет!','cz.secretcode':'Код: {code}'}});
