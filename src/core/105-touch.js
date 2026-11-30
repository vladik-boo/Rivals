// touch controls — left half: floating joystick (move, auto-sprint at full tilt), right half: drag to look,
// buttons: fire (also drags to look), aim, jump, crouch/slide, reload, weapon switch, pause.
// Enabled on touch devices or with ?touch=1.
const TCH={fovK:1,on:false,mouse:false,mx:0,mz:0,sprint:false,crouch:false,jump:false,aim:false};
(()=>{
 // never let the page zoom/scroll (iOS pinch, double-tap)
 for(const ev of['gesturestart','gesturechange','gestureend'])document.addEventListener(ev,e=>e.preventDefault(),{passive:false});
 document.addEventListener('touchmove',e=>{if(e.touches.length>1||G.state==='play')e.preventDefault()},{passive:false});
 let lastTap=0;document.addEventListener('touchend',e=>{const t=Date.now();if(t-lastTap<350&&!e.target.closest('input'))e.preventDefault();lastTap=t},{passive:false});
 document.documentElement.style.touchAction='none';document.documentElement.style.overscrollBehavior='none';
 const want=/[?&]touch=1/.test(location.search)||('ontouchstart' in window)||navigator.maxTouchPoints>0;
 if(!want)return;TCH.on=true;let el=null;document.body.classList.add('touch');
 // a real mouse on a touch device (iPad + mouse/trackpad): hide touch UI and use pointer lock / mouse look
 const setMouse=m=>{if(TCH.mouse===m)return;TCH.mouse=m;document.body.classList.toggle('touch',!m);if(m&&el){el.classList.remove('on');MB[0]=0}};
 addEventListener('pointerdown',e=>{if(e.pointerType)setMouse(e.pointerType==='mouse')},true);
 addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))setMouse(true)},true);
 const st=document.createElement('style');st.textContent=`
#tc{position:fixed;inset:0;z-index:50;display:none;touch-action:none;-webkit-user-select:none;user-select:none}
#tc.on{display:block}
#tc .jb{position:absolute;width:130px;height:130px;margin:-65px;border-radius:50%;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.35);display:none;pointer-events:none}
#tc .jk{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.55)}
#tc .jh{position:absolute;left:7%;bottom:12%;color:rgba(255,255,255,.45);font:700 13px system-ui;pointer-events:none}
#tc button{-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;position:absolute;border:2px solid rgba(255,255,255,.55);background:rgba(20,24,36,.45);color:#fff;font:800 13px system-ui;border-radius:50%;touch-action:none;padding:0}
#tc button.dn{background:rgba(255,210,74,.75);color:#1a1a1a}
#tc .f{width:92px;height:92px;right:4%;bottom:26%;font-size:16px;background:rgba(255,90,60,.55)}
#tc .a{width:62px;height:62px;right:calc(4% + 104px);bottom:calc(26% + 60px)}
#tc .j{width:66px;height:66px;right:4%;bottom:calc(26% + 104px)}
#tc .c{width:58px;height:58px;right:calc(4% + 104px);bottom:calc(26% - 16px)}
#tc .r{width:52px;height:52px;right:calc(4% + 30px);bottom:calc(26% - 70px)}
#tc .w{width:52px;height:52px;right:calc(4% + 96px);bottom:calc(26% - 80px)}
body.touch #ui .hp{left:66px!important;top:12px!important;bottom:auto!important;transform:scale(.8);transform-origin:left top}
body.touch #ui .am{left:66px!important;right:auto!important;top:64px!important;bottom:auto!important;transform:scale(.7);transform-origin:left top}
body.touch #hp{left:66px;top:12px;bottom:auto}body.touch #am{left:66px;right:auto;top:70px;bottom:auto;text-align:left}
#tc .p{width:44px;height:44px;left:12px;top:12px;border-radius:10px}`;
 document.head.appendChild(st);
 el=document.createElement('div');el.id='tc';
 const lbl=()=>'<div class="jh">'+tr('t.move')+'</div><div class="jb"><div class="jk"></div></div><button class="f" data-b="fire">'+tr('t.fire')+'</button><button class="a" data-b="aim">'+tr('t.aim')+'</button><button class="j" data-b="jump">'+tr('t.jump')+'</button><button class="c" data-b="crouch">'+tr('t.slide')+'</button><button class="r" data-b="reload">R</button><button class="w" data-b="swap">⇄</button><button class="p" data-b="pause">II</button>';
 el.innerHTML=lbl();document.body.appendChild(el);
 addEventListener('langchange',()=>{for(const[s,k]of[['.jh','t.move'],['.f','t.fire'],['.a','t.aim'],['.j','t.jump'],['.c','t.slide']])el.querySelector(s).textContent=tr(k)});
 const jb=el.querySelector('.jb'),jk=el.querySelector('.jk');
 let joy=null,looks=new Map();const R=55;
 const playing=()=>G.state==='play'&&!G.paused&&P;
 const press=(b,on)=>{if(on){auInit();if(AC&&AC.state==='suspended')AC.resume()}
  if(b==='fire')MB[0]=on?1:0;else if(b==='aim'){if(on)TCH.aim=!TCH.aim}else if(b==='jump'){TCH.jump=on;if(on)TCH.jq=1}else if(b==='crouch')TCH.crouch=on;
  else if(on&&b==='reload'&&P)reload(P);else if(on&&b==='swap'&&P&&P.alive)switchW(P,(P.wi+1)%3);
  else if(on&&b==='pause'&&playing()){G.paused=true;if(UIX)UIX.showPause();else $('pause').style.display='flex'}};
 const look=(t,prev)=>{if(!P||!P.alive)return;const z=P.at>.5?1/(W[P.ws[P.wi]].zoom||1):1,s=.0055*OPT.sens*z;P.yaw-=(t.clientX-prev.x)*s;P.pitch=clamp(P.pitch-(t.clientY-prev.y)*s,-1.5,1.5)};
 el.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches){const b=t.target.closest&&t.target.closest('button');
   if(b){b.classList.add('dn');press(b.dataset.b,true);looks.set(t.identifier,{x:t.clientX,y:t.clientY,b});continue}
   if(t.clientX<innerWidth/2&&!joy){joy={id:t.identifier,x:t.clientX,y:t.clientY};jb.style.display='block';jb.style.left=t.clientX+'px';jb.style.top=t.clientY+'px';jk.style.transform=''}
   else looks.set(t.identifier,{x:t.clientX,y:t.clientY})}},{passive:false});
 let pinch=null;
 const freeLooks=()=>[...looks.entries()].filter(([,l])=>!l.b);
 el.addEventListener('touchmove',e=>{e.preventDefault();
  const fl=freeLooks();
  if(fl.length===2){if(!pinch)pinch={d0:max(20,hyp(fl[0][1].x-fl[1][1].x,fl[0][1].y-fl[1][1].y)),k0:TCH.fovK};for(const t of e.changedTouches){const l=looks.get(t.identifier);if(l&&!l.b){l.x=t.clientX;l.y=t.clientY}}
   const d=hyp(fl[0][1].x-fl[1][1].x,fl[0][1].y-fl[1][1].y);
   TCH.fovK=clamp(pinch.k0*pinch.d0/max(20,d),.5,1.35);
  }else pinch=null;
  for(const t of e.changedTouches){
   if(joy&&t.identifier===joy.id){let dx=t.clientX-joy.x,dy=t.clientY-joy.y;const d=hyp(dx,dy);if(d>R){dx*=R/d;dy*=R/d}jk.style.transform=`translate(${dx}px,${dy}px)`;
    TCH.mx=dx/R;TCH.mz=-dy/R;if(hyp(TCH.mx,TCH.mz)<.15)TCH.mx=TCH.mz=0;TCH.sprint=-dy/R>.85;continue}
   if(pinch)continue;const l=looks.get(t.identifier);if(l&&(!l.b||l.b.dataset.b==='fire')){if(playing())look(t,l);l.x=t.clientX;l.y=t.clientY}}},{passive:false});
 const end=e=>{for(const t of e.changedTouches){if(joy&&t.identifier===joy.id){joy=null;jb.style.display='none';TCH.mx=TCH.mz=0;TCH.sprint=false;continue}
   const l=looks.get(t.identifier);if(l&&l.b){l.b.classList.remove('dn');press(l.b.dataset.b,false)}looks.delete(t.identifier)}if(freeLooks().length<2)pinch=null};
 el.addEventListener('touchend',end);el.addEventListener('touchcancel',end);
 setInterval(()=>{const on=G.state==='play'&&!G.paused&&!TCH.mouse;el.classList.toggle('on',on);if(TCH.mouse)return;if(!on){MB[0]=0;TCH.mx=TCH.mz=0;TCH.jump=TCH.crouch=false}
  el.querySelector('.a').classList.toggle('dn',TCH.aim);if(P&&!P.alive)TCH.aim=false},150);
})();
