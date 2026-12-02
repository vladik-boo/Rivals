/* NET: online play over WebRTC DataChannels. Plain script, global NET. See src/net/README.md.
   Signaling: the guest's offer and the host's answer travel through public relays keyed by the room code
   (PeerJS cloud + MQTT-over-WebSocket brokers, all in parallel, duplicates dropped). Manual fallback: the
   host's offer rides in the invite link (#o=...), the guest sends back a reply code (text or QR).
   Topology: star. The host owns the room (players, settings) and the match; guests talk only to the host. */
var NET=(function(){
'use strict';
const VER='1';
const ALPH='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const Q=new URLSearchParams(location.search);
const CFG={
 prefix:'versus'+VER+'-',
 peerjs:'wss://0.peerjs.com/peerjs',
 mqtt:['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],
 ice:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}],
 relays:(Q.get('relays')||'peerjs,mqtt').split(','),
 gatherMs:2500,joinTimeout:25000,
};
if(Q.get('ice')==='none')CFG.ice=[];
const rid=(n=8)=>{let s='';const a=crypto.getRandomValues(new Uint8Array(n));for(const b of a)s+='abcdefghijkmnpqrstuvwxyz23456789'[b&31];return s};
const newCode=()=>{let s='';const a=crypto.getRandomValues(new Uint8Array(6));for(const b of a)s+=ALPH[b%ALPH.length];return s};
const normCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/[O]/g,'0').replace(/[IL]/g,'1').slice(0,8);
const log=(...a)=>{if(NET.debug)console.log('[net]',...a)};

/* ---------------- events ---------------- */
const LS={};
const on=(e,f)=>((LS[e]=LS[e]||[]).push(f),NET);
const emit=(e,...a)=>(LS[e]||[]).slice().forEach(f=>{try{f(...a)}catch(x){console.error(x)}});

/* ---------------- relays ---------------- */
// Each relay: {name, open(myId,onMsg)->Promise, send(toId,obj), close(), ok}
function peerjsRelay(url){
 let ws=null,hb=0;const R={name:'PeerJS',ok:false};
 R.open=(id,cb)=>new Promise((res,rej)=>{
  try{ws=new WebSocket(`${url}?key=peerjs&id=${encodeURIComponent(id)}&token=${rid(10)}&version=1.5.4`)}catch(e){return rej(e)}
  const to=setTimeout(()=>{rej(Error('timeout'));R.close()},9000);
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}
   if(m.type==='OPEN'){clearTimeout(to);R.ok=true;hb=setInterval(()=>R.raw({type:'HEARTBEAT'}),5000);res()}
   else if(m.type==='ID-TAKEN'||m.type==='INVALID-KEY'||m.type==='ERROR'){clearTimeout(to);const er=Error(m.type);er.taken=m.type==='ID-TAKEN';rej(er);R.close()}
   else if(m.payload&&m.payload.v)cb(m.payload.v)};
  ws.onerror=()=>{clearTimeout(to);rej(Error('ws error'))};
  ws.onclose=()=>{R.ok=false;clearInterval(hb)}});
 R.raw=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
 R.send=(dst,v)=>R.raw({type:'OFFER',dst,payload:{v}});
 R.close=()=>{R.ok=false;clearInterval(hb);if(ws){ws.onclose=ws.onmessage=ws.onerror=null;try{ws.close()}catch(e){}}ws=null};
 return R;
}
// Minimal MQTT 3.1.1 client over WebSocket (QoS 0): CONNECT, SUBSCRIBE, PUBLISH, PINGREQ.
function mqttRelay(url){
 let ws=null,ping=0,buf=new Uint8Array(0);const R={name:'MQTT '+url.split('/')[2].split(':')[0].split('.').slice(-2,-1)[0],ok:false};
 const te=new TextEncoder(),td=new TextDecoder();
 const str=s=>{const b=te.encode(s);return[b.length>>8,b.length&255,...b]};
 const pkt=(h,body)=>{const L=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);if(n)d|=128;L.push(d)}while(n);return new Uint8Array([h,...L,...body])};
 const topic=id=>'versus'+VER+'/'+id;
 R.open=(id,cb)=>new Promise((res,rej)=>{
  try{ws=new WebSocket(url,'mqtt')}catch(e){return rej(e)}
  ws.binaryType='arraybuffer';const to=setTimeout(()=>{rej(Error('timeout'));R.close()},9000);
  ws.onopen=()=>ws.send(pkt(0x10,[...str('MQTT'),4,2,0,60,...str('vs'+rid(12))]));
  ws.onmessage=e=>{const a=new Uint8Array(e.data),nb=new Uint8Array(buf.length+a.length);nb.set(buf);nb.set(a,buf.length);buf=nb;
   for(;;){if(buf.length<2)break;let m=1,len=0,i=1,d;do{d=buf[i++];len+=(d&127)*m;m*=128}while(d&128&&i<buf.length);if(buf.length<i+len)break;
    const t=buf[0]>>4,body=buf.subarray(i,i+len);buf=buf.slice(i+len);
    if(t===2){clearTimeout(to);if(body[1]!==0){rej(Error('connack '+body[1]));return R.close()}
     ws.send(pkt(0x82,[0,1,...str(topic(id)),0]));}
    else if(t===9){R.ok=true;ping=setInterval(()=>{if(ws&&ws.readyState===1)ws.send(new Uint8Array([0xC0,0]))},30000);res()}
    else if(t===3){const tl=body[0]<<8|body[1],q=(buf[0]>>1)&3,off=2+tl+(q?2:0);try{const o=JSON.parse(td.decode(body.subarray(off)));if(o&&o.v)cb(o.v)}catch(x){}}}};
  ws.onerror=()=>{clearTimeout(to);rej(Error('ws error'))};
  ws.onclose=()=>{R.ok=false;clearInterval(ping)}});
 R.send=(dst,v)=>{if(ws&&ws.readyState===1)ws.send(pkt(0x30,[...str(topic(dst)),...te.encode(JSON.stringify({v}))]))};
 R.close=()=>{R.ok=false;clearInterval(ping);if(ws){ws.onclose=ws.onmessage=ws.onerror=null;try{ws.close()}catch(e){}}ws=null};
 return R;
}
// Signal hub: every relay at once; resolves when the first opens; drops duplicate messages.
function signal(id,onMsg,retryTaken){
 const S={id,relays:[],seen:new Set(),dead:false};
 const mk=[];
 if(CFG.relays.includes('peerjs'))mk.push(peerjsRelay(CFG.peerjs));
 if(CFG.relays.includes('mqtt'))for(const u of CFG.mqtt)mk.push(mqttRelay(u));
 const got=v=>{if(!v||!v.mid||S.seen.has(v.mid))return;S.seen.add(v.mid);if(S.seen.size>500)S.seen=new Set([...S.seen].slice(-200));log('sig <',v.t,v.from);onMsg(v)};
 S.ready=new Promise((res,rej)=>{let left=mk.length,taken=false;if(!left)rej(Error('no relays'));
  const start=(r,n)=>r.open(id,got).then(()=>{emit('relays',S.status());res()},e=>{if(e&&e.taken&&retryTaken&&n<10&&!S.dead){setTimeout(()=>{if(!S.dead)start(r,n+1)},1500);if(n===0&&--left===0&&!S.relays.some(x=>x.ok))setTimeout(()=>{if(!S.relays.some(x=>x.ok))rej(Error('no relay'))},16000);return}
   if(e&&e.taken)taken=true;emit('relays',S.status());if(n===0&&--left===0&&!S.relays.some(x=>x.ok)){const er=Error('no relay');er.taken=taken;rej(er)}});
  for(const r of mk){S.relays.push(r);start(r,0)}});
 S.send=(to,v)=>{v.mid=v.mid||rid(10);v.from=id;for(const r of S.relays)if(r.ok)try{r.send(to,v)}catch(e){}};
 S.status=()=>S.relays.map(r=>({name:r.name,ok:r.ok}));
 S.close=()=>{S.dead=true;for(const r of S.relays)r.close();S.relays=[]};
 return S;
}

/* ---------------- WebRTC ---------------- */
function waitIce(pc){return new Promise(r=>{if(pc.iceGatheringState==='complete')return r();const t=setTimeout(r,CFG.gatherMs);
 pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r()}})})}
// One connection to one remote peer. Two negotiated channels: 'c' reliable+ordered, 'u' unreliable for state.
function mkConn(peerId){
 const pc=new RTCPeerConnection({iceServers:CFG.ice});
 const c=pc.createDataChannel('c',{negotiated:true,id:0}),u=pc.createDataChannel('u',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
 const C={id:peerId,pc,c,u,open:false,closed:false,rtt:0,onmsg:null,onopen:null,onclose:null,last:performance.now()};
 const rx=e=>{C.last=performance.now();let m;try{m=JSON.parse(e.data)}catch(x){return}if(C.onmsg)C.onmsg(m,C)};
 c.onmessage=rx;u.onmessage=rx;
 c.onopen=()=>{if(C.open)return;C.open=true;log('dc open',peerId);C.onopen&&C.onopen(C)};
 const shut=()=>{if(C.closed)return;C.closed=true;C.open=false;log('closed',peerId);C.onclose&&C.onclose(C)};
 c.onclose=shut;
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'||pc.connectionState==='closed')shut()};
 C.send=(m,unrel)=>{const ch=unrel&&u.readyState==='open'?u:c;if(ch.readyState==='open')try{ch.send(typeof m==='string'?m:JSON.stringify(m))}catch(e){}};
 C.close=()=>{try{pc.close()}catch(e){}shut()};
 C.offer=async()=>{await pc.setLocalDescription(await pc.createOffer());await waitIce(pc);return pc.localDescription.sdp};
 C.answer=async sdp=>{await pc.setRemoteDescription({type:'offer',sdp});await pc.setLocalDescription(await pc.createAnswer());await waitIce(pc);return pc.localDescription.sdp};
 C.accept=sdp=>pc.setRemoteDescription({type:'answer',sdp});
 return C;
}
// compact text for manual pairing: deflate + base64url (falls back to plain base64url)
const b64u=b=>{let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');const b=atob(s+'==='.slice((s.length+3)%4));return Uint8Array.from(b,c=>c.charCodeAt(0))};
async function pack(obj){const raw=new TextEncoder().encode(JSON.stringify(obj));
 if(window.CompressionStream){const cs=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));return 'z'+b64u(new Uint8Array(await new Response(cs).arrayBuffer()))}return 'j'+b64u(raw)}
async function unpack(s){s=String(s||'').trim();const m=s.match(/[#&?]o=([\w-]+)/);if(m)s=m[1];
 const k=s[0],b=unb64u(s.slice(1));let raw=b;
 if(k==='z'){const ds=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'));raw=new Uint8Array(await new Response(ds).arrayBuffer())}
 return JSON.parse(new TextDecoder().decode(raw))}

/* ---------------- session ---------------- */
const store={get(k,d){try{const v=localStorage.getItem('versus.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('versus.'+k,JSON.stringify(v))}catch(e){}}};
const GUNS=['ar','smg','sg','sr','rl'];
// the menu loadout's secondary and melee/utility slot travel with the player (validated by the game core)
// my cosmetics (src/cosm) for the other players: look + skins of my loadout
const myLook=()=>{try{const C=window.COSM;if(!C)return null;const l=(JSON.parse(localStorage.getItem('ui.match')||'{}')||{}).loadout||{};return C.net([me.gun,l.secondary||'pi',l.melee||'kn'])}catch(e){return null}};
const cleanLook=v=>window.COSM?window.COSM.clean(v):null;
const loSM=()=>{try{const l=(JSON.parse(localStorage.getItem('ui.match')||'{}')||{}).loadout||{};return{sec:String(l.secondary||'pi').slice(0,8),mel:String(l.melee||'kn').slice(0,8)}}catch(e){return{sec:'pi',mel:'kn'}}};
const me={id:rid(10),name:store.get('name','')||('Player'+(10+Math.random()*89|0)),gun:store.get('gun','ar'),team:0,ready:false};
let role=null,sig=null,code='',room=null,conns=new Map(),hostConn=null,status='',statusKind='',joinTimer=0,pingT=0,manualC=null;
const defSettings=()=>Object.assign({mode:'teams',map:'plaza',diff:'normal',bots:true,teams:{a:2,b:2},players:6},store.get('netSettings',{}));
const inviteUrl=c=>location.origin+location.pathname+'?join='+c;
const setStatus=(s,k)=>{status=s;statusKind=k||'';emit('status',s,k);render()};
const isHost=()=>role==='host';
function hostBroadcastRoom(){if(!isHost())return;room.v=(room.v||0)+1;const m={t:'room',room};for(const c of conns.values())if(c.open&&c.joined)c.send(m);emit('room',room);render()}
const FFAM=m=>m==='ffa'||m==='showdown';
function fixTeams(){if(!room)return;const s=room.settings;if(FFAM(s.mode))return;
 const n=[0,0];for(const p of room.players)n[p.team]++;
 if(s.mode==='duel'){/* one per side: humans alternate */room.players.forEach((p,i)=>p.team=i%2);}
 const a=room.players.filter(p=>p.team===0).length,b=room.players.length-a;s.teams={a:Math.max(s.teams.a,a,1),b:Math.max(s.teams.b,b,1)};
 if(s.mode==='duel')s.teams={a:Math.max(1,a),b:Math.max(1,b)}}
function myPlayer(){return room&&room.players.find(p=>p.id===me.id)}

async function host(opts={}){
 leave(true);role='host';code=opts.code||newCode();me.ready=true;const k=opts.keep,mp=k&&k.players.find(p=>p.id===me.id);
 room={code,host:me.id,state:'lobby',settings:k?k.settings:defSettings(),players:[{id:me.id,name:me.name,gun:me.gun,...loSM(),lk:myLook(),team:mp?mp.team:0,ready:true,host:true,ping:0}],v:0,prev:k?k.players.filter(p=>p.id!==me.id&&p.id!==k.host).map(p=>({id:p.id,team:p.team})):[]};
 setStatus(T('n.st.relays'));show();
 const tryOpen=async()=>{sig=signal(CFG.prefix+code,onSignal,!!opts.keep);if(opts.keep)setStatus(T('n.st.waitback'));
  try{await sig.ready;if(!opts.keep)setStatus(T('n.st.waiting'),'ok');else setTimeout(()=>{if(isHost())setStatus(T('n.st.waiting'),'ok')},8000)}
  catch(e){sig.close();if(e.taken&&!opts.code){code=newCode();room.code=code;render();return tryOpen()}setStatus(T('n.st.norelay'),'warn')}};
 await tryOpen();
 clearInterval(pingT);pingT=setInterval(()=>{const t=performance.now();for(const c of conns.values())if(c.open){c.send({t:'ping',ts:t});if(t-c.last>12000)c.close()}},2000);
 emit('role',role);return code;
}
function onSignal(m){
 if(isHost()&&m.t==='join'){
  const gid=m.from.slice(CFG.prefix.length);if(conns.has(gid)){const c=conns.get(gid);if(c.jid===m.jid)return;c.onclose=null;c.close();conns.delete(gid)}
  if(room.players.length>=12){sig.send(m.from,{t:'reject',reason:'full'});return}
  const c=hostAccept(m.from.slice(CFG.prefix.length));c.jid=m.jid;
  c.answer(m.sdp).then(sdp=>sig.send(m.from,{t:'answer',sdp,jid:m.jid}),e=>{log('answer fail',e);c.close()});
 }else if(role==='guest'&&m.t==='answer'&&hostConn&&!hostConn.accepted&&m.jid===hostConn.jid){hostConn.accepted=true;hostConn.accept(m.sdp).catch(e=>log('accept fail',e))}
 else if(role==='guest'&&m.t==='reject'){fail(T(m.reason==='full'?'n.err.full':'n.err.reject'))}
}
function hostAccept(pid){
 const c=mkConn(pid);conns.set(pid,c);
 c.onmsg=(m,c)=>hostMsg(m,c);
 c.onclose=c=>{if(conns.get(c.id)===c)conns.delete(c.id);const i=room.players.findIndex(p=>p.id===c.id);if(i>=0){const p=room.players[i];room.players.splice(i,1);fixTeams();hostBroadcastRoom();emit('peerleave',c.id,p);toast(T('n.left',{name:p.name}))}};
 return c;
}
function hostMsg(m,c){
 if(m.t==='hello'){c.joined=true;if(!room.players.some(p=>p.id===c.id)){const n=[0,0];for(const p of room.players)n[p.team]++;
   const pv=(room.prev||[]).find(p=>p.id===c.id);room.players.push({id:c.id,name:String(m.name||'Player').slice(0,16),gun:GUNS.includes(m.gun)?m.gun:'ar',sec:String(m.sec||'pi').slice(0,8),mel:String(m.mel||'kn').slice(0,8),lk:cleanLook(m.lk),team:pv?pv.team:n[1]<n[0]?1:0,ready:false,host:false,ping:0,ver:m.ver});fixTeams()}
  c.send({t:'welcome',you:c.id,ver:buildVer()});hostBroadcastRoom();toast(T('n.joined',{name:m.name}));emit('peerjoin',c.id);return}
 const p=room.players.find(p=>p.id===c.id);if(!p)return;
 if(m.t==='pong'){p.ping=Math.round(performance.now()-m.ts);c.rtt=p.ping;if(Math.random()<.5)hostBroadcastRoom();return}
 if(m.t==='me'){if(m.lk)p.lk=cleanLook(m.lk);if(m.name!=null)p.name=String(m.name).slice(0,16)||p.name;if(GUNS.includes(m.gun))p.gun=m.gun;if(m.ready!=null)p.ready=!!m.ready;if(m.team===0||m.team===1){p.team=m.team;fixTeams()}hostBroadcastRoom();return}
 if(m.t==='g')emit('game',m,c.id);
}

async function join(c,opts={}){
 leave(true);role='guest';code=normCode(c);me.ready=false;room=null;show();const limit=opts.rejoin?45000:CFG.joinTimeout;
 if(opts.offer)return manualGuest(opts.offer);
 setStatus(T(opts.rejoin?'n.st.rejoin':'n.st.joining',{code}));
 const myId=CFG.prefix+me.id;sig=signal(myId,onSignal);
 try{await sig.ready}catch(e){return fail(T('n.err.norelay'),true)}
 setStatus(T('n.st.offer'));
 const hc=hostConn=guestConn('host');hc.jid=rid(6);
 let sdp;try{sdp=await hc.offer()}catch(e){return fail(T('n.err.webrtc'))}
 if(hostConn!==hc)return;
 const send=()=>sig&&sig.send(CFG.prefix+code,{t:'join',sdp,jid:hc.jid,name:me.name});
 send();let n=0;clearInterval(joinTimer);joinTimer=setInterval(()=>{if(hc.open||hostConn!==hc)return clearInterval(joinTimer);
  if(!hc.accepted){send();setStatus(T('n.st.waithost',{code}))}else setStatus(T('n.st.p2p'));
  if(++n*3000>limit){clearInterval(joinTimer);fail(T(hc.accepted?'n.err.p2p':'n.err.nohost',{code}),true)}},3000);
}
function guestConn(pid){
 const c=mkConn(pid);
 c.onopen=c=>{clearInterval(joinTimer);if(sig){sig.close();sig=null}setStatus(T('n.st.connected'),'ok');c.send({t:'hello',name:me.name,gun:me.gun,...loSM(),lk:myLook(),ver:buildVer()})};
 c.onmsg=(m,c)=>guestMsg(m,c);
 c.onclose=()=>{if(hostConn!==c||role!=='guest')return;const was=room;room=null;emit('hostlost',was);if(!was)return;
  const nx=was.players.find(p=>p.id!==was.host);if(c.manual||!nx){fail(T('n.err.lost'),true);return}
  migrate(nx.id,was);toast(nx.id===me.id?T('n.youhost'):T('n.newhost',{name:nx.name}))};
 return c;
}
function guestMsg(m,c){
 if(m.t==='ping'){c.send({t:'pong',ts:m.ts});return}
 if(m.t==='welcome'){if(m.you)me.id=m.you;if(m.ver&&m.ver!==buildVer())toast(T('n.ver',{v:m.ver}));return}
 if(m.t==='room'){room=m.room;const p=myPlayer();if(p){me.team=p.team;me.ready=p.ready}emit('room',room);render();return}
 if(m.t==='kick'){leave();fail(T('n.err.kicked'));return}
 if(m.t==='migrate'){if(hostConn)hostConn.onclose=null;const nx=m.room.players.find(p=>p.id===m.host);toast(m.host===me.id?T('n.youhost'):T('n.newhost',{name:nx?nx.name:'?'}));migrate(m.host,m.room);return}
 if(m.t==='g')emit('game',m,'host');
}
function fail(msg,retry){setStatus(msg,'err');UIS.retry=!!retry;render()}

// manual pairing: host makes an offer link, guest answers with a reply code
async function manualHost(){
 if(!isHost())return;if(manualC&&!manualC.open)manualC.close();
 const pid='m'+rid(6),c=hostAccept(pid);manualC=c;UIS.manual={stage:'offer'};render();
 const sdp=await c.offer();const blob=await pack({s:sdp,c:code});
 UIS.manual={stage:'link',link:inviteUrl(code)+'#o='+blob};render();
 c.onopen=()=>{UIS.manual=null;render()};
}
async function manualAccept(text){
 try{const o=await unpack(text);if(!manualC)throw 0;await manualC.accept(o.s);UIS.manual.stage='wait';render()}catch(e){UIS.manual.err=T('n.err.code');render()}
}
async function manualGuest(blob){
 setStatus(T('n.st.manual'));
 let o;try{o=await unpack(blob)}catch(e){return fail(T('n.err.code'))}
 code=o.c||code;const hc=hostConn=guestConn('host');hc.manual=true;
 try{const sdp=await hc.answer(o.s);UIS.reply=await pack({s:sdp});setStatus(T('n.st.reply'));}catch(e){fail(T('n.err.webrtc'))}
}

function sendMe(patch){Object.assign(me,patch);if(patch.gun&&window.COSM)patch.lk=myLook();if(patch.name!=null)store.set('name',me.name);if(patch.gun)store.set('gun',me.gun);
 if(isHost()){const p=myPlayer();if(p){Object.assign(p,patch);if(patch.team!=null)fixTeams()}hostBroadcastRoom()}
 else if(hostConn&&hostConn.open)hostConn.send(Object.assign({t:'me'},patch))}
function setSettings(patch){if(!isHost())return;Object.assign(room.settings,patch);store.set('netSettings',room.settings);fixTeams();hostBroadcastRoom()}
function setTeam(pid,team){if(isHost()){const p=room.players.find(p=>p.id===pid);if(p){p.team=team;fixTeams();hostBroadcastRoom()}}else if(pid===me.id)sendMe({team})}
function kick(pid){if(!isHost())return;const c=conns.get(pid);if(c){c.send({t:'kick'});setTimeout(()=>c.close(),200)}}
function send(m,to,unrel){m.t='g';if(isHost()){if(to&&to!=='*'){const c=conns.get(to);c&&c.open&&c.send(m,unrel)}else for(const c of conns.values())if(c.open&&c.joined)c.send(m,unrel)}
 else if(hostConn&&hostConn.open)hostConn.send(m,unrel)}
function leave(silent){
 clearInterval(joinTimer);clearInterval(pingT);
 if(sig){sig.close();sig=null}
 for(const c of conns.values()){c.onclose=null;c.close()}conns.clear();
 if(hostConn){hostConn.onclose=null;hostConn.close();hostConn=null}
 manualC=null;const was=role;role=null;room=null;UIS.manual=null;UIS.reply=null;UIS.retry=false;
 if(!silent){hide();if(/[?&]join=|#o=/.test(location.href))history.replaceState(null,'',location.pathname);emit('leave',was)}
}
// host handoff: same room code; the new host claims the relay id, everyone else (old host too) rejoins
function migrate(hid,snap){if(hid===me.id)host({code:snap.code,keep:snap});else setTimeout(()=>join(snap.code,{rejoin:true}),hid===snap.host?0:1200)}
function makeHost(pid){if(!isHost()||pid===me.id||!room.players.some(p=>p.id===pid))return;const snap=JSON.parse(JSON.stringify(room));snap.players.forEach(p=>p.host=p.id===pid);
 for(const c of conns.values())if(c.open&&c.joined)c.send({t:'migrate',host:pid,room:snap});setTimeout(()=>{if(sig){sig.close();sig=null}snap.host=me.id;migrate(pid,snap)},300)}
function startBlock(){const s=room.settings;if(s.bots)return'';if(FFAM(s.mode))return room.players.length<2?T('n.need2'):'';
 return room.players.some(p=>p.team===0)&&room.players.some(p=>p.team===1)?'':T('n.needteams')}
function startMatch(){if(!isHost()||startBlock())return;room.state='playing';hostBroadcastRoom();emit('hoststart',JSON.parse(JSON.stringify(room)));hide()}
function backToLobby(){if(!role)return;if(isHost()){room.state='lobby';for(const p of room.players)if(!p.host)p.ready=false;hostBroadcastRoom()}show()}
const buildVer=()=>typeof BUILD!=='undefined'?BUILD.version:'dev';

/* ---------------- i18n ---------------- */
const STR={en:{'n.title':'Online lobby','n.code':'Room code','n.invite':'Scan to join, or send the link','n.copy':'Copy link','n.copied':'Link copied','n.share':'Share',
 'n.players':'Players','n.you':'you','n.host':'host','n.ready':'Ready','n.notready':'Not ready','n.makeready':'I\'m ready','n.unready':'Not ready',
 'n.start':'Start match','n.waitall':'Waiting for everyone to be ready','n.waithoststart':'Waiting for the host to start','n.leave':'Leave',
 'n.name':'Your name','n.weapon':'Your weapon','n.settings':'Match settings','n.mode':'Mode','n.map':'Map','n.bots':'Bots','n.botsoff':'Off','n.sizes':'Team sizes','n.fighters':'Fighters',
 'n.blue':'Blue','n.red':'Red','n.swap':'Switch team','n.kick':'Kick','n.joincode':'Have a code?','n.join':'Join','n.manual':'Can\'t connect? Manual pairing',
 'n.m.offer':'Preparing…','n.m.step1':'1. The guest scans this QR (or opens the link)','n.m.step2':'2. Paste the reply code the guest shows you:','n.m.accept':'Connect','n.m.wait':'Connecting…',
 'n.st.relays':'Connecting to relays…','n.st.waiting':'Waiting for players','n.st.norelay':'Relays unreachable. Use manual pairing below.','n.st.joining':'Joining room {code}…',
 'n.st.offer':'Preparing connection…','n.st.waithost':'Looking for host of room {code}…','n.st.p2p':'Host found, connecting directly…','n.st.connected':'Connected',
 'n.st.manual':'Manual pairing…','n.st.reply':'Show this reply code to the host:','n.reply':'Reply code for the host','n.copyreply':'Copy code',
 'n.err.norelay':'No relay reachable. Ask the host for manual pairing.','n.err.webrtc':'This browser can\'t open a WebRTC connection.','n.err.nohost':'No game found for code {code}. Check the code or ask the host.',
 'n.err.p2p':'Found the host, but a direct connection failed (strict network). Try another Wi-Fi or mobile data, or manual pairing.','n.err.full':'The room is full.','n.err.reject':'The host declined.',
 'n.err.lost':'Lost connection to the host.','n.err.kicked':'The host removed you from the room.','n.err.code':'That code didn\'t work. Copy it again.','n.retry':'Try again','n.left':'{name} left','n.joined':'{name} joined',
 'n.ver':'Host runs version {v}; refresh if something looks off.','n.ping':'{n} ms','n.relays':'Relays','n.inmatch':'Match in progress','n.mode.duel':'Duel','n.mode.teams':'Teams','n.mode.ffa':'Free for all','n.mode.ctf':'Capture the Flag','n.mode.heist':'Vault Raid','n.mode.wipeout':'Wipeout','n.mode.showdown':'Last Stand',
 'n.diff.easy':'Easy','n.diff.normal':'Normal','n.diff.hard':'Hard','n.hostlabel':'Host controls the match','n.need2':'Need 2 players or bots','n.makehost':'Make host','n.youhost':'You are the host now','n.newhost':'{name} is the host now','n.st.rejoin':'Reconnecting to room {code}…','n.st.waitback':'You are the host now. Waiting for players to reconnect…','n.needteams':'Each team needs a player or bots'},
 ru:{'n.title':'Сетевое лобби','n.code':'Код комнаты','n.invite':'Отсканируйте или отправьте ссылку','n.copy':'Копировать ссылку','n.copied':'Ссылка скопирована','n.share':'Поделиться',
 'n.players':'Игроки','n.you':'вы','n.host':'хост','n.ready':'Готов','n.notready':'Не готов','n.makeready':'Я готов','n.unready':'Не готов',
 'n.start':'Начать матч','n.waitall':'Ждём, пока все будут готовы','n.waithoststart':'Ждём, когда хост начнёт','n.leave':'Выйти',
 'n.name':'Ваше имя','n.weapon':'Ваше оружие','n.settings':'Настройки матча','n.mode':'Режим','n.map':'Карта','n.bots':'Боты','n.botsoff':'Нет','n.sizes':'Размер команд','n.fighters':'Бойцы',
 'n.blue':'Синие','n.red':'Красные','n.swap':'Сменить команду','n.kick':'Выгнать','n.joincode':'Есть код?','n.join':'Войти','n.manual':'Не подключается? Ручное соединение',
 'n.m.offer':'Готовим…','n.m.step1':'1. Гость сканирует этот QR (или открывает ссылку)','n.m.step2':'2. Вставьте код ответа, который покажет гость:','n.m.accept':'Подключить','n.m.wait':'Подключаемся…',
 'n.st.relays':'Подключаемся к серверам связи…','n.st.waiting':'Ждём игроков','n.st.norelay':'Серверы связи недоступны. Используйте ручное соединение ниже.','n.st.joining':'Входим в комнату {code}…',
 'n.st.offer':'Готовим соединение…','n.st.waithost':'Ищем хоста комнаты {code}…','n.st.p2p':'Хост найден, соединяемся напрямую…','n.st.connected':'Подключено',
 'n.st.manual':'Ручное соединение…','n.st.reply':'Покажите хосту этот код ответа:','n.reply':'Код ответа для хоста','n.copyreply':'Копировать код',
 'n.err.norelay':'Серверы связи недоступны. Попросите хоста о ручном соединении.','n.err.webrtc':'Этот браузер не умеет WebRTC.','n.err.nohost':'Игра с кодом {code} не найдена. Проверьте код или спросите хоста.',
 'n.err.p2p':'Хост найден, но прямое соединение не удалось (строгая сеть). Попробуйте другой Wi‑Fi, мобильный интернет или ручное соединение.','n.err.full':'Комната заполнена.','n.err.reject':'Хост отклонил подключение.',
 'n.err.lost':'Связь с хостом потеряна.','n.err.kicked':'Хост удалил вас из комнаты.','n.err.code':'Код не подошёл. Скопируйте его ещё раз.','n.retry':'Повторить','n.left':'{name} вышел','n.joined':'{name} зашёл',
 'n.ver':'У хоста версия {v}; обновите страницу, если что-то не так.','n.ping':'{n} мс','n.relays':'Связь','n.inmatch':'Идёт матч','n.mode.duel':'Дуэль','n.mode.teams':'Команды','n.mode.ffa':'Все против всех','n.mode.ctf':'Захват флага','n.mode.heist':'Налёт на сейф','n.mode.wipeout':'Зачистка','n.mode.showdown':'Последний герой',
 'n.diff.easy':'Лёгкие','n.diff.normal':'Обычные','n.diff.hard':'Сложные','n.hostlabel':'Матчем управляет хост','n.need2':'Нужно 2 игрока или боты','n.makehost':'Сделать хостом','n.youhost':'Теперь вы хост','n.newhost':'Теперь хост: {name}','n.st.rejoin':'Переподключаемся к комнате {code}…','n.st.waitback':'Теперь вы хост. Ждём, пока игроки переподключатся…','n.needteams':'В каждой команде нужен игрок или боты'}};
if(window.I18N)I18N.add(STR);
const T=(k,v)=>window.I18N?I18N.t(k,v):String(STR.en[k]||k).replace(/\{(\w+)\}/g,(m,x)=>v&&v[x]!=null?v[x]:m);

/* ---------------- lobby UI ---------------- */
const UIS={open:false,manual:null,reply:null,retry:false,toast:null};
let el=null,toastT=0,lastHtml='';
function pings(){if(!el||!room)return;for(const s of el.querySelectorAll('[data-ping]')){const p=room.players.find(p=>p.id===s.dataset.ping);s.textContent=p&&p.ping?T('n.ping',{n:p.ping}):''}}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MAPS_=[['plaza','Plaza'],['docks','Docks'],['temple','Temple'],['range','Range'],['station','Station'],['mesa','Mesa'],['skyline','Skyline'],['foundry','Foundry']];
const GN={ar:'Pulse',smg:'Wasp',sg:'Ram',sr:'Needle',rl:'Boomtube'};
const qr=(t,cls)=>window.QRGEN?`<div class="${cls||'qr'}">${QRGEN.svg(t,{ecc:t.length>300?'L':'M',border:2})}</div>`:'';
function toast(s){UIS.toast=s;clearTimeout(toastT);toastT=setTimeout(()=>{UIS.toast=null;render()},2500);render()}
function show(){if(!el){el=document.createElement('div');el.id='net';document.body.appendChild(el);el.addEventListener('click',onClick);el.addEventListener('change',onChange);el.addEventListener('input',onInput);
  if(window.I18N)I18N.on('change',()=>render())}
 UIS.open=true;lastHtml='';el.classList.add('on');if(window.UI&&UI.hideAll)UI.hideAll();render();emit('show')}
function hide(){UIS.open=false;if(el)el.classList.remove('on');emit('hide')}
function render(){
 if(!el||!UIS.open)return;
 const host_=isHost(),s=room&&room.settings,pl=room?room.players:[],mine=myPlayer();
 const st=`<div class="st ${statusKind}">${esc(status)}${sig?` <span class="rl">${sig.status().map(r=>`<i class="${r.ok?'ok':''}">${esc(r.name)}</i>`).join('')}</span>`:''}</div>`;
 let left='';
 if(host_){const link=inviteUrl(room.code);
  left=UIS.manual?`<div class="card inv"><h3>${T('n.manual')}</h3>${UIS.manual.stage==='offer'?`<p>${T('n.m.offer')}</p>`:UIS.manual.stage==='wait'?`<p>${T('n.m.wait')}</p>`:
   `<p>${T('n.m.step1')}</p>${qr(UIS.manual.link,'qr big')}<div class="row"><button class="btn" data-a="copym">${T('n.copy')}</button></div><p>${T('n.m.step2')}</p><textarea id="net-reply" rows="3" spellcheck="false"></textarea>${UIS.manual.err?`<p class="err">${esc(UIS.manual.err)}</p>`:''}<div class="row"><button class="btn pri" data-a="maccept">${T('n.m.accept')}</button></div>`}
   <div class="row"><button class="btn" data-a="mclose">✕</button></div></div>`
  :`<div class="card inv"><h3>${T('n.code')}</h3><div class="code" data-test="code">${esc(room.code)}</div>${qr(link)}<p class="mut">${T('n.invite')}</p>
   <div class="lnk" title="${esc(link)}">${esc(link.replace(/^https?:\/\//,''))}</div>
   <div class="row"><button class="btn pri" data-a="copy">${T('n.copy')}</button>${navigator.share?`<button class="btn" data-a="share">${T('n.share')}</button>`:''}</div>
   <button class="lk" data-a="manual">${T('n.manual')}</button></div>`;
 }else if(!room){
  left=`<div class="card inv">${UIS.reply?`<h3>${T('n.reply')}</h3>${qr(UIS.reply,'qr big')}<textarea readonly rows="3" id="net-myreply">${esc(UIS.reply)}</textarea><div class="row"><button class="btn pri" data-a="copyreply">${T('n.copyreply')}</button>${navigator.share?`<button class="btn" data-a="sharereply">${T('n.share')}</button>`:''}</div>`
   :`<h3>${T('n.code')}</h3><div class="code">${esc(code)}</div><div class="spin"></div>`}
   ${UIS.retry?`<div class="row"><button class="btn pri" data-a="retry">${T('n.retry')}</button></div>`:''}</div>`;
 }else left=`<div class="card inv"><h3>${T('n.code')}</h3><div class="code">${esc(room.code)}</div><p class="mut">${T('n.hostlabel')}</p></div>`;
 const teamsOn=s&&!FFAM(s.mode);
 const prow=p=>`<div class="pl t${teamsOn?p.team:'f'}" data-pid="${p.id}"><span class="dot"></span><b>${esc(p.name)}</b>${p.id===me.id?`<em>${T('n.you')}</em>`:''}${p.host?`<span class="hb">★ ${T('n.host')}</span>`:''}
  <span class="sp"></span>${p.host?'':`<span class="rd ${p.ready?'y':''}">${p.ready?'✓ '+T('n.ready'):T('n.notready')}</span>`}${p.host?'':`<span class="pg" data-ping="${p.id}"></span>`}
  ${teamsOn&&s.mode!=='duel'&&(host_||p.id===me.id)?`<button class="ic" data-a="swap" data-pid="${p.id}" title="${T('n.swap')}">⇄</button>`:''}${host_&&!p.host&&room.state!=='playing'?`<button class="ic" data-a="mkhost" data-pid="${p.id}" title="${T('n.makehost')}">★</button>`:''}${host_&&!p.host?`<button class="ic x" data-a="kick" data-pid="${p.id}" title="${T('n.kick')}">✕</button>`:''}</div>`;
 const plist=room?(teamsOn?[0,1].map(t=>`<div class="tm t${t}"><h4>${T(t?'n.red':'n.blue')} <small>${pl.filter(p=>p.team===t).length}/${t?s.teams.b:s.teams.a}</small></h4>${pl.filter(p=>p.team===t).map(prow).join('')||'<div class="pl empty">—</div>'}</div>`).join('')
   :`<div class="tm">${pl.map(prow).join('')}</div>`):'';
 const allReady=room&&pl.every(p=>p.host||p.ready),why=room?startBlock():'';
 const me_=room?`<div class="card"><h3>${T('n.players')}</h3>${plist}
   <div class="mine"><label>${T('n.name')}<input id="net-name" maxlength="16" value="${esc(me.name)}"></label>
   <label>${T('n.weapon')}<div class="seg">${GUNS.map(g=>`<button class="${(mine?mine.gun:me.gun)===g?'on':''}" data-a="gun" data-v="${g}">${GN[g]}</button>`).join('')}</div></label></div>
   ${host_?`<button class="btn pri wide" data-a="start" data-test="start" ${allReady&&!why?'':'disabled'}>${why?why:allReady?T('n.start'):T('n.waitall')}</button>`
     :room.state==='playing'?`<div class="note">${T('n.inmatch')}</div>`:`<button class="btn wide ${mine&&mine.ready?'on':'pri'}" data-a="ready" data-test="ready">${mine&&mine.ready?'✓ '+T('n.ready'):T('n.makeready')}</button><div class="note">${T('n.waithoststart')}</div>`}</div>`:'';
 const segs=(key,list,cur,dis)=>`<div class="seg">${list.map(([v,n])=>`<button class="${cur===v?'on':''}" data-a="set" data-k="${key}" data-v="${v}" ${dis?'disabled':''}>${n}</button>`).join('')}</div>`;
 const num=(k,v,dis)=>`<span class="num">${dis?'':`<button data-a="size" data-k="${k}" data-d="-1">−</button>`}<b>${v}</b>${dis?'':`<button data-a="size" data-k="${k}" data-d="1">+</button>`}</span>`;
 const sets=room?`<div class="card"><h3>${T('n.settings')}</h3>
   <label>${T('n.mode')}${segs('mode',[['duel',T('n.mode.duel')],['teams',T('n.mode.teams')],['ffa',T('n.mode.ffa')],['ctf',T('n.mode.ctf')],['heist',T('n.mode.heist')],['wipeout',T('n.mode.wipeout')],['showdown',T('n.mode.showdown')]],s.mode,!host_)}</label>
   <label>${T('n.map')}${segs('map',MAPS_,s.map,!host_)}</label>
   <label>${T('n.bots')}${segs('bots',[['off',T('n.botsoff')],['easy',T('n.diff.easy')],['normal',T('n.diff.normal')],['hard',T('n.diff.hard')]],s.bots?s.diff:'off',!host_)}</label>
   ${teamsOn&&s.mode!=='duel'?`<label>${T('n.sizes')}<div class="sizes"><i class="b">${T('n.blue')}</i>${num('a',s.teams.a,!host_)}<i class="r">${T('n.red')}</i>${num('b',s.teams.b,!host_)}</div></label>`:FFAM(s.mode)?`<label>${T('n.fighters')}${num('players',s.players,!host_)}</label>`:''}
  </div>`:'';
 const joinBox=host_?`<div class="jn"><span>${T('n.joincode')}</span><input id="net-code" maxlength="8" placeholder="ABC123" autocapitalize="characters"><button class="btn" data-a="joincode">${T('n.join')}</button></div>`:'';
 const html=`<div class="wrap"><div class="hd"><button class="btn" data-a="leave">← ${T('n.leave')}</button><h2>${T('n.title')}</h2>${joinBox}</div>${st}
  ${UIS.toast?`<div class="toast">${esc(UIS.toast)}</div>`:''}<div class="grid">${left}${me_}${sets}</div></div>`;
 pings();if(html===lastHtml)return;lastHtml=html;
 const ae=document.activeElement,keep=ae&&el.contains(ae)&&ae.id?{id:ae.id,v:ae.value,s:ae.selectionStart}:null;
 el.innerHTML=html;pings();
 if(keep){const x=el.querySelector('#'+keep.id);if(x){x.value=keep.v;x.focus();try{x.setSelectionRange(keep.s,keep.s)}catch(e){}}}
}
function onClick(e){const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a;
 if(a==='leave'){leave();return}
 if(a==='copy'||a==='copym'||a==='copyreply'){const t=a==='copy'?inviteUrl(room.code):a==='copym'?UIS.manual.link:UIS.reply;copy(t);return}
 if(a==='share')navigator.share({title:'VERSUS',text:T('n.invite'),url:inviteUrl(room.code)}).catch(()=>{});
 if(a==='sharereply')navigator.share({text:UIS.reply}).catch(()=>{});
 if(a==='manual')manualHost();
 if(a==='mclose'){if(manualC&&!manualC.open){manualC.onclose=null;manualC.close();conns.delete(manualC.id)}manualC=null;UIS.manual=null;render()}
 if(a==='maccept')manualAccept(el.querySelector('#net-reply').value);
 if(a==='retry'){if(location.hash.includes('o='))join(code,{offer:location.hash});else join(code)}
 if(a==='joincode'){const c=normCode(el.querySelector('#net-code').value);if(c.length>=4)join(c)}
 if(a==='gun')sendMe({gun:b.dataset.v});
 if(a==='ready'){const p=myPlayer();sendMe({ready:!(p&&p.ready)})}
 if(a==='swap'){const p=room.players.find(p=>p.id===b.dataset.pid);if(p)setTeam(p.id,1-p.team)}
 if(a==='kick')kick(b.dataset.pid);
 if(a==='mkhost')makeHost(b.dataset.pid);
 if(a==='set'){const k=b.dataset.k,v=b.dataset.v;if(k==='bots')setSettings(v==='off'?{bots:false}:{bots:true,diff:v});else setSettings({[k]:v})}
 if(a==='size'){const k=b.dataset.k,d=+b.dataset.d,s=room.settings;if(k==='players')setSettings({players:Math.max(Math.max(2,room.players.length),Math.min(12,s.players+d))});
  else{const t=Object.assign({},s.teams),need=room.players.filter(p=>p.team===(k==='a'?0:1)).length;t[k]=Math.max(Math.max(1,need),Math.min(6,t[k]+d));setSettings({teams:t})}}
 if(a==='start')startMatch();
}
function onChange(e){if(e.target.id==='net-name'){const v=e.target.value.trim().slice(0,16);if(v)sendMe({name:v})}}
function onInput(e){if(e.target.id==='net-code')e.target.value=e.target.value.toUpperCase()}
function copy(t){const done=()=>toast(T('n.copied'));if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>fallback());else fallback();
 function fallback(){const x=document.createElement('textarea');x.value=t;document.body.appendChild(x);x.select();try{document.execCommand('copy');done()}catch(e){}x.remove()}}

/* ---------------- boot ---------------- */
function boot(){
 if(window.UI&&UI.on)UI.on('online',()=>host());
 const j=Q.get('join'),h=location.hash.match(/o=([\w-]+)/);
 if(j||h)setTimeout(()=>join(j||'',h?{offer:h[1]}:{}),50);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else setTimeout(boot,0);

const NET={on,emit,toast,host,makeHost,join,leave,startMatch,backToLobby,send,setSettings,sendMe,setTeam,kick,manualHost,manualAccept,show,hide,
 get role(){return role},get id(){return me.id},get me(){return me},get room(){return room},get code(){return code},get status(){return status},get open(){return UIS.open},
 get conns(){return conns},get hostConn(){return hostConn},get reply(){return UIS.reply},get manualLink(){return UIS.manual&&UIS.manual.link},
 inviteUrl,pack,unpack,normCode,CFG,debug:/[?&]netdebug=1/.test(location.search)};
return NET;
})();
