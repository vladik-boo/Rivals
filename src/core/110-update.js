// update
function update(dt){
 if(NETG.guest)return NETG.guestUpdate(dt);
 if(NETG.on)NETG.hostPre(dt);
 G.time+=dt;G.msgT-=dt;G.vig=max(0,(G.vig||0)-dt*1.5);G.hm=max(0,(G.hm||0)-dt*5);
 for(const e of ents)entTimers(e,dt);
 cosmTick(dt);secretTick();
 if(P.alive)playerUpdate(dt);
 if(BS)botsUpdate(dt);else for(const e of ents)if(e.bot&&e.alive)botUpdate(e,dt);
 for(const e of ents)if(!e.alive&&e.dead<1.5){e.vel[1]-=22*dt;e.vel[0]*=.9;e.vel[2]*=.9;moveEnt(e,dt)}
 for(let i=rockets.length;i--;){const r=rockets[i];r.t+=dt;const rg=W[r.w||'rl'].grav;if(rg)r.v[1]-=rg*dt;const st=scl(r.v,dt),L=len(st),d=scl(st,1/L);const h=trace(r.o,r.p,d,L);
  if(h.t<L||r.t>4){rockets.splice(i,1);explode(add(r.p,scl(d,max(0,h.t-.15))),r.o,r.w);continue}
  r.p=add(r.p,st);if(rnd()<.8)parts.push({p:r.p.slice(),v:[(rnd()-.5),(rnd()-.5)+.5,(rnd()-.5)],t:.6,l:.6,s:.18,c:[.8,.8,.82],g:-1,e:0})}
 gadgetsUpdate(dt);dsUpdate(dt);
 for(let i=parts.length;i--;){const q=parts[i];q.t-=dt;if(q.t<=0){parts.splice(i,1);continue}q.v[1]-=q.g*dt;q.p=add(q.p,scl(q.v,dt));if(q.p[1]<0){q.p[1]=0;q.v[1]*=-.3;q.v[0]*=.7;q.v[2]*=.7}}
 for(let i=tracers.length;i--;)if((tracers[i].t-=dt)<=0)tracers.splice(i,1);
 let fc=0;for(const f of feed)if((f.t-=dt)<=0)fc=1;if(fc){feed=feed.filter(f=>f.t>0);renderFeed()}
 // rules
 if(objOn())modeUpdate(dt);
 else if(isRounds()){
  if(G.rs==='pre'){G.rt-=dt;if(G.rt<=0){G.rs='live';showMsg(tr('c.fight'),'',1);snd('go')}}
  else if(G.rs==='live'){G.rtime+=dt;const a=ents.filter(e=>e.alive&&e.team===0).length,b=ents.filter(e=>e.alive&&e.team===1).length;
   let win=-1;if(!a||!b)win=a?0:1;else if(G.rtime>120){const ha=ents.filter(e=>e.team===0).reduce((s,e)=>s+(e.alive?e.hp:0),0),hb=ents.filter(e=>e.team===1).reduce((s,e)=>s+(e.alive?e.hp:0),0);win=ha>=hb?0:1}
   if(win>=0){if(win)G.sb++;else G.sa++;G.rs='post';G.rt=3;showMsg(tr(win?'c.redRound':'c.blueRound'),tr('c.score',{a:G.sa,b:G.sb}),3)}}
  else if(G.rs==='post'){G.rt-=dt;if(G.rt<=0){if(G.sa>=G.goal||G.sb>=G.goal)endMatch(G.sa>G.sb);else{G.round++;startRound()}}}
 }else{
  for(const e of ents)if(!e.alive){e.resp-=dt;if(e.resp<=0)spawn(e,pickSpawn(e))}
  const lead=ents.reduce((a,b)=>b.k>a.k?b:a);if(lead.k>=G.ffaGoal)endMatch(lead===P);
 }
}

