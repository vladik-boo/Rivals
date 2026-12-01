// audio
let AC,MG,NB;const GA=window.GameAudio?window.GameAudio.create():null;
const GAN={ar:'rifle',smg:'smg',sg:'shotgun',sr:'sniper',rl:'rocket',pi:'pistol',kn:'blade',ex:'explosion',hit:'hit',head:'headshot',kill:'kill',rel:'reload',hurt:'hurt',go:'round_start',dm:'revolver',lmg:'rifle',as:'shotgun',gl:'shotgun',rv:'revolver',mp:'smg',ax:'blade',br:'rifle',mg:'smg',rg:'sniper',sw:'shotgun',sh:'blade',hm:'blade',dg:'blade',sp:'blade',blk:'hit',brk:'land'};
// pitch for weapons that reuse another weapon's sound
const GAP={dm:.8,lmg:.82,as:1.18,gl:.55,mp:1.28,ax:.72,br:1.12,mg:.86,rg:1.45,sw:.88,sh:.55,hm:.45,dg:1.3,sp:.9,blk:.42,brk:.5};
function auInit(){if(GA){try{GA.unlock()}catch(e){}return}if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=.35;MG.connect(AC.destination);NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1}catch(e){AC=null}}
function nz(t,du,f0,f1,ty,q,v,o){const s=AC.createBufferSource();s.buffer=NB;const f=AC.createBiquadFilter();f.type=ty;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+du);f.Q.value=q;const g=AC.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+du);s.connect(f);f.connect(g);g.connect(o);s.start(t,rnd()*.4);s.stop(t+du)}
function os(t,du,f0,f1,ty,v,o){const s=AC.createOscillator();s.type=ty;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(f1,t+du);const g=AC.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+du);s.connect(g);g.connect(o);s.start(t);s.stop(t+du)}
const SND={ar:(t,o)=>{nz(t,.14,3200,400,'lowpass',1,.9,o);os(t,.09,140,45,'square',.3,o)},
smg:(t,o)=>{nz(t,.09,4200,800,'lowpass',1,.7,o);os(t,.06,190,60,'square',.22,o)},
sg:(t,o)=>{nz(t,.38,2600,140,'lowpass',.7,1.3,o);os(t,.22,90,32,'sine',.9,o)},
sr:(t,o)=>{nz(t,.06,6000,2000,'highpass',.5,.8,o);nz(t,.7,1800,70,'lowpass',.7,1.1,o);os(t,.35,70,28,'sine',.9,o)},
pi:(t,o)=>{nz(t,.1,3600,600,'lowpass',1,.7,o);os(t,.07,230,70,'square',.22,o)},
rl:(t,o)=>{nz(t,.5,300,2200,'bandpass',2,.9,o);os(t,.25,60,30,'sawtooth',.3,o)},
ex:(t,o)=>{nz(t,1.2,1300,40,'lowpass',.8,1.7,o);os(t,.7,70,24,'sine',1.2,o)},
kn:(t,o)=>nz(t,.16,1500,5000,'bandpass',3,.6,o),
hit:(t,o)=>os(t,.06,1400,1300,'sine',.35,o),
head:(t,o)=>{os(t,.09,2200,2000,'sine',.4,o);os(t,.09,3300,3000,'sine',.2,o)},
kill:(t,o)=>{os(t,.12,880,870,'triangle',.45,o);os(t+.09,.22,1320,1310,'triangle',.45,o)},
rel:(t,o)=>{os(t,.03,1800,900,'square',.12,o);os(t+.3,.03,1400,700,'square',.12,o)},
hurt:(t,o)=>os(t,.16,170,60,'sawtooth',.3,o),
go:(t,o)=>{os(t,.15,520,520,'triangle',.35,o);os(t+.15,.3,780,780,'triangle',.35,o)}};
Object.assign(SND,{dm:SND.sr,lmg:SND.ar,as:SND.sg,gl:SND.rl,rv:SND.pi,mp:SND.smg,ax:SND.kn,br:SND.ar,mg:SND.smg,rg:SND.sr,sw:SND.sg,sh:SND.kn,hm:SND.kn,dg:SND.kn,sp:SND.kn,blk:SND.hit});
function snd(k,v=1,p=0,pos){if(GA){try{GA.play(GAN[k]||k,pos?{pos:{x:pos[0],y:pos[1],z:pos[2]},pitch:GAP[k]}:{volume:v,pitch:GAP[k]})}catch(e){}return}if(!AC||v<.03)return;try{const g=AC.createGain();g.gain.value=v;if(AC.createStereoPanner){const s=AC.createStereoPanner();s.pan.value=clamp(p,-1,1);g.connect(s);s.connect(MG)}else g.connect(MG);SND[k](AC.currentTime,g)}catch(e){}}
function sndAt(k,pos){if(GA){if(P&&P.alive&&len(sub(pos,eye(P)))<1.5)return snd(k);return snd(k,1,0,pos)}if(!P)return snd(k);const d=sub(pos,eye(P)),L=len(d);snd(k,1/(1+L*.07),L>.1?dot(d,rightOf(P.yaw))/L*.7:0)}

