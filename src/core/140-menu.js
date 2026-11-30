// menu
function buildMenu(){
 const grp=(title,list,key,cb)=>`<div class="g"><p>${title}</p>${list.map((n,i)=>`<button data-k="${key}" data-v="${i}" class="${OPT[key]===i?'on':''}">${n}</button>`).join('')}</div>`;
 $('opts').innerHTML=grp('Mode',MODES.map(m=>m.n),'mode')+grp("Map",MAPN,'map')+grp('Bots',DIFF.map(d=>d.n),'diff')+grp('Primary weapon',GUNS.map(k=>W[k].n+' <small style="opacity:.6">'+W[k].t.toLowerCase()+'</small>'),'gun')+
 `<div class="g"><p>Mouse sensitivity</p><input type="range" id="sens" min="0.2" max="3" step="0.05" value="${OPT.sens}"></div>`;
 $('opts').querySelectorAll('button').forEach(b=>b.onclick=()=>{OPT[b.dataset.k]=+b.dataset.v;saveOpt();buildMenu();if(b.dataset.k==='map'){MAP=genMap(OPT.map)}});
 $('sens').oninput=e=>{OPT.sens=+e.target.value;saveOpt()};
}
buildMenu();
uiInit();
$('sens2').oninput=e=>{OPT.sens=+e.target.value;saveOpt()};
$('play').onclick=()=>{if(!/[?&]test=1/.test(location.search))auInit();if(AC&&AC.state==='suspended')AC.resume();startMatch();lock()};
$('resume').onclick=()=>{G.paused=false;$('pause').style.display='none';lock()};
$('quit').onclick=$('tomenu').onclick=()=>{G.state='menu';G.paused=false;$('pause').style.display=$('end').style.display=$('hud').style.display='none';$('menu').style.display='flex';buildMenu()};
$('again').onclick=()=>{startMatch();lock()};
document.addEventListener('keydown',e=>{if(e.code==='Escape'&&G.state==='play'&&!locked&&!G.paused){G.paused=true;if(UIX)UIX.showPause();else $('pause').style.display='flex'}});


