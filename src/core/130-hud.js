// HUD
const CH=$('ch');CH.innerHTML='<i></i><i></i><i></i><i></i>';const chi=[...CH.children];
const esc=s=>String(s).replace(/[<&>]/g,c=>({'<':'&lt;','&':'&amp;','>':'&gt;'})[c]);
const rgb=c=>c?`rgb(${c.map(v=>v*255|0)})`:'#fff';
function renderFeed(){$('kf').innerHTML=feed.map(f=>`<div>${f.a&&f.a!==f.v?`<span style="color:${rgb(f.ac)}">${esc(f.a)}</span><em>${esc(f.w)}${f.h?' ◎':''}</em>`:'<em>✖</em>'}<span style="color:${rgb(f.vc)}">${esc(f.v)}</span></div>`).join('')}
function buildSlots(){if(!P)return;$('sl').innerHTML=P.ws.map((k,i)=>`<b class="${i===P.wi?'on':''}">${i+1} ${W[k].n}</b>`).join('')}
function scoreTable(){const rows=[...ents].sort((a,b)=>b.k-a.k||a.d-b.d);return`<table><tr><th>${tr('c.player')}</th><th>${tr('c.kills')}</th><th>${tr('c.deaths')}</th><th>${tr('c.weapon')}</th></tr>${rows.map(e=>`<tr class="${e===P?'me':''}"><td style="color:${rgb(e.col)}">● <span style="color:#fff">${esc(e.name)}</span></td><td>${e.k}</td><td>${e.d}</td><td>${W[e.ws[0]].n}</td></tr>`).join('')}</table>`}
let hudT=0;
function hud(dt){
 if(G.state!=='play'||!P)return;
 const w=W[P.ws[P.wi]];
 $('hpf').style.width=P.hp+'%';$('hpf').style.background=P.hp>50?'':P.hp>25?'linear-gradient(#ffe07a,#f0b020)':'linear-gradient(#ff8a8a,#e03030)';$('hpn').textContent=Math.ceil(P.hp);
 $('amn').textContent=w.melee?'—':P.ammo[P.wi];$('amr').textContent=w.melee?'':'/ ∞';$('wn').textContent=P.rl>0?tr('c.reloading'):w.n+' · '+w.t;
 let sp=w.melee?0:(P.ads?w.ads:w.sp);if(!P.ground)sp=sp*1.5+.01;if(!P.ads)sp+=hyp(P.vel[0],P.vel[2])*.0012;
 const fov=70*PI/180/(1+((w.zoom||1)-1)*P.at),g=4+sp*innerHeight/(2*Math.tan(fov/2)),L=w.melee?3:8;
 const hide=(w.scope&&P.at>.3)||!P.alive;
 chi.forEach((c,i)=>{c.style.display=hide?'none':'block';const hor=i<2,s=i%2?1:-1;c.style.width=(hor?L:2)+'px';c.style.height=(hor?2:L)+'px';c.style.left=(hor?(s>0?g:-g-L):-1)+'px';c.style.top=(hor?-1:(s>0?g:-g-L))+'px'});
 $('hm').style.opacity=G.hm;$('hm').className=(G.hmk?'k':'')+(G.hmh?' h':'');$('vig').style.opacity=max(G.vig,P.alive?(1-P.hp/100)*.5:SPEC?0:.6);
 $('msg').style.opacity=$('sub').style.opacity=G.msgT>0?min(1,G.msgT*2):0;
 if(!P.alive&&!isRounds()&&modeK()!=='sd'&&P.resp>0)$('sub').textContent=tr('c.respawn',{n:Math.ceil(P.resp)}),$('sub').style.opacity=1;
 if(isRounds()){$('tA').textContent=G.sa;$('tB').textContent=G.sb;$('tA').style.display=$('tB').style.display='';const tl=G.rs==='live'?max(0,120-G.rtime):G.rt;$('tm').textContent='Round '+G.round+' · '+Math.ceil(tl)}
 else{$('tA').style.display=$('tB').style.display='none';const lead=ents.reduce((a,b)=>b.k>a.k?b:a);$('tm').textContent='You: '+P.k+' / '+G.ffaGoal+(lead!==P&&lead.k?' · '+tr('c.leader')+' '+lead.name+' '+lead.k:'')}
 const sb=$('sb');if(KEYS.Tab){sb.style.display='block';hudT-=dt;if(hudT<=0){hudT=.3;sb.innerHTML=scoreTable()}}else sb.style.display='none';
}

