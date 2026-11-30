// spectator — after dying, watch the match through another living fighter's eyes; cycle with on-screen ◀ ▶,
// arrow keys / Q E, or left/right mouse click. Teammates come first in team modes.
let SPEC=null;const SPEC_DELAY=1.5;
const specList=()=>{const al=ents.filter(e=>e!==P&&e.alive);return isRounds()?al.sort((a,b)=>(a.team!==P.team)-(b.team!==P.team)):al};
function specActive(){return G.state==='play'&&P&&!P.alive&&P.dead>SPEC_DELAY&&specList().length>0}
function specCycle(d){const l=specList();if(!l.length){SPEC=null;return}let i=l.indexOf(SPEC);i=i<0?0:(i+d+l.length)%l.length;SPEC=l[i];specUI()}
function specUpdate(){if(!specActive()){if(SPEC){SPEC=null;specUI()}return}if(!SPEC||!SPEC.alive||!ents.includes(SPEC)){SPEC=null;specCycle(0)}specUI()}
const specEl=document.createElement('div');specEl.id='spec';
specEl.innerHTML='<button data-d="-1">◀</button><div><small></small><b></b></div><button data-d="1">▶</button>';
document.body.appendChild(specEl);
const specCss=document.createElement('style');specCss.textContent=`#spec{position:fixed;left:50%;bottom:16%;transform:translateX(-50%);z-index:60;display:none;align-items:center;gap:12px;font-family:system-ui,sans-serif;color:#fff;touch-action:none}
#spec button{width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.6);background:rgba(15,18,30,.65);color:#fff;font-size:22px;cursor:pointer}
#spec div{min-width:180px;text-align:center;background:rgba(15,18,30,.65);padding:8px 16px;border-radius:12px}#spec small{display:block;font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:1px}#spec b{font-size:20px}`;
document.head.appendChild(specCss);
let specShown='';
function specUI(){const on=!!SPEC&&specActive();specEl.style.display=on?'flex':'none';if(!on)return;const k=SPEC.name+'|'+I18N_lang();if(k===specShown)return;specShown=k;
 specEl.querySelector('small').textContent=tr('c.spectating');const b=specEl.querySelector('b');b.textContent=SPEC.name;b.style.color=rgb(SPEC.col)}
const I18N_lang=()=>window.I18N?I18N.lang:'en';
const specBtn=e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();e.stopPropagation();specCycle(+b.dataset.d)};
specEl.addEventListener('click',specBtn);specEl.addEventListener('touchstart',specBtn,{passive:false});
addEventListener('keydown',e=>{if(!specActive())return;if(e.code==='ArrowRight'||e.code==='KeyE')specCycle(1);if(e.code==='ArrowLeft'||e.code==='KeyQ')specCycle(-1)});
cv.addEventListener('mousedown',e=>{if(specActive())specCycle(e.button===2?-1:1)});
