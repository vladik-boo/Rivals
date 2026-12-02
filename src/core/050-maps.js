// maps
const MAPID=['plaza','docks','temple','range','station','mesa','skyline','foundry'];
const MAPN=['Plaza','Docks','Temple','Range','Station','Mesa','Skyline','Foundry'];
let MAP=null;
function genMap(id){
 const bx=[],dec=[];let sd=777+id*1013;const sr=()=>(sd=sd*16807%2147483647)/2147483647;
 const B=(x,z,w,d,h,c,p=0,y=0,nc)=>(nc?dec:bx).push({a:[x-w/2,y,z-d/2],b:[x+w/2,y+h,z+d/2],c:typeof c=='number'?hx(c):c,p});
 const ramp=(x,z,dx,dz,w,h0,h1,c,p=0)=>{const n=Math.ceil((h1-h0)/.45-1e-6);for(let i=0;i<n;i++){const t=(i+.5)*.7;B(x+dx*t,z+dz*t,dx?.7:w,dx?w:.7,h0+(h1-h0)*(i+1)/n,c,p)}};
 const free=(x,z,w,d,m)=>!bx.some(b=>b.b[1]>0&&x+w/2+m>b.a[0]&&x-w/2-m<b.b[0]&&z+d/2+m>b.a[2]&&z-d/2-m<b.b[2]);
 const frame=(Wd,D,fc,fp,wc,wp,h)=>{B(0,0,Wd+4,D+4,1,fc,fp,-1);B(0,-D/2-1,Wd+4,2,h,wc,wp);B(0,D/2+1,Wd+4,2,h,wc,wp);B(-Wd/2-1,0,2,D,h,wc,wp);B(Wd/2+1,0,2,D,h,wc,wp)};
 let m;
 const X=window.MAPS&&MAPS.get?MAPS.get(MAPID[id]):null;
 if(X){const[Wd,D]=X.size,sk=X.sky||{},tc=v=>v.map(c=>c*255|0).reduce((a,c)=>a*256+c,0);
  m={W:Wd,D,top:sk.top?tc(sk.top):0x4f8fe0,hor:sk.horizon?tc(sk.horizon):0xcfe4fa,sun:sk.sun||[.45,.8,.35],sc:sk.sunColor||[1,.95,.85],fd:sk.fog||.006,src:X,cover:X.cover,patrol:X.patrol};
  const MT=window.TEX&&TEX.MAT||{},PAT={tiles:.25,tilesBlue:.25,grid:.25,brick:.5,metal:.75,metalRust:.75,wood:.75,concrete:1,concreteDark:1,sand:1,grass:1};
  const ALB={concrete:[.62,.62,.6],metal:[.55,.57,.6],wood:[.56,.38,.21],tiles:[.8,.76,.7],grass:[.34,.52,.22],sand:[.78,.68,.47],brick:[.64,.34,.25],plastic:[.85,.85,.85],grid:[.6,.6,.6],hazard:[.8,.65,.15]};
  const add=(b,mat)=>{const mt=MT[mat],al=mt&&ALB[mt.tex];bx.push({dc:mt&&al?al.map((v,i)=>v*mt.tint[i]):null,a:b.slice(0,3),b:b.slice(3,6),c:mt?mt.tint:[.8,.8,.8],p:texOK?0:(PAT[mat]||0),t:mt?mt.tex:null,s:mt?mt.scale:.5,mat})};
  add([-Wd/2-3,-1,-D/2-3,Wd/2+3,0,D/2+3],X.ground||'tiles');for(const b of X.boxes)add(b,b[6]);
  const sp=s=>(s||[]).map(q=>[q[0],q[1],q[2],q[3]]);m.sa=sp(X.spawns&&X.spawns.a);m.sb=sp(X.spawns&&X.spawns.b);m.ffa=sp(X.spawns&&X.spawns.ffa);
 }else if(id==0){const Wd=64;m={W:Wd,D:Wd,top:0x4f8fe0,hor:0xcfe4fa,sun:[.45,.8,.35],sc:[1,.95,.85],fd:.006};
  frame(Wd,Wd,0xd9cfc0,.25,0xc8704f,.5,7);
  B(0,0,14,14,1.2,0xe8e2d6,.25);
  for(const[ux,uz]of[[0,1],[0,-1],[1,0],[-1,0]]){ramp(ux*9.1,uz*9.1,-ux,-uz,4,0,1.2,0xd0c7b8,.25);B(ux*4+uz*4,uz*4+ux*4,ux?.5:3,ux?3:.5,2.6,0x9aa3ad,.5)}
  B(0,0,2.4,2.4,3.6,0xf2c14e);B(0,0,1.4,1.4,.6,0x5ec8ff,0,3.6,1);
  const bc=[0x5aa9e6,0xf28f3b,0x7bc86c,0xe56b9f];let i=0;
  for(const sx of[-1,1])for(const sz of[-1,1]){B(sx*23,sz*23,14,14,6,bc[i],.5);B(sx*23,sz*23,14.6,14.6,.4,0xffffff,0,6,1);i++}
  B(24,0,4,12,3,0xe7d9b8,.5);ramp(17.1,3,1,0,2.5,0,3,0xbca98a);B(-24,0,4,12,3,0xe7d9b8,.5);ramp(-17.1,-3,-1,0,2.5,0,3,0xbca98a);
  B(0,24,12,4,3,0xe7d9b8,.5);ramp(-3,17.1,0,1,2.5,0,3,0xbca98a);B(0,-24,12,4,3,0xe7d9b8,.5);ramp(3,-17.1,0,-1,2.5,0,3,0xbca98a);
  for(let k=0;k<60&&i<30;k++){const x=(sr()-.5)*54,z=(sr()-.5)*54;if(abs(x)<11&&abs(z)<11)continue;const big=sr()<.35,w=big?2.6:1.3;if(!free(x,z,w,1.3,1.6))continue;B(x,z,w,1.3,1.3,0xb98a4e,.75);if(sr()<.4)B(x,z,1.3,1.3,1.3,0xc99a5e,.75,1.3);i++}
 }else if(id==1){m={W:80,D:56,top:0x6a8bb0,hor:0xdde3ea,sun:[-.5,.75,.4],sc:[.95,.95,1],fd:.009};
  frame(80,56,0x6b6f76,.25,0x3d4f63,.75,8);
  for(let x=-36;x<=36;x+=4){B(x,-12,2,.25,.02,0xf2c230,0,0,1);B(x,12,2,.25,.02,0xf2c230,0,0,1)}
  const cc=[0xd8452f,0x2f6fd8,0x2fa65a,0xf08a24,0x8a4fd8,0x2bb5b5];
  for(const gx of[-30,-20,-10,0,10,20,30])for(const gz of[-18,-6,6,18]){if(sr()>.66)continue;const o=sr()<.5,w=o?6:2.5,d=o?2.5:6,x=gx+(sr()-.5)*2,z=gz+(sr()-.5)*2;if(!free(x,z,w,d,1.5))continue;
   B(x,z,w,d,2.6,cc[(sr()*6)|0],.75);if(sr()<.3){B(x,z,w,d,2.6,cc[(sr()*6)|0],.75,2.6)}
   else if(sr()<.6){const rx=o?x-w/2-2.1:x,rz=o?z:z-d/2-2.1;if(free(rx,rz,o?4.2:1.6,o?1.6:4.2,.8))ramp(o?x-w/2-4.2:x,o?z:z-d/2-4.2,o?1:0,o?0:1,1.6,0,2.6,0x9a9ea6,.25)}}
  for(const[x,z]of[[-37,-25],[37,-25],[-37,25],[37,25]]){B(x,z,1.6,1.6,13,0xf2a33a);B(x*.5,z,38,1,1,0xf2a33a,0,12,1)}
  B(0,0,5,5,1.2,0x9a9ea6,.25);
 }else if(id==2){m={W:70,D:70,top:0x3b5a9c,hor:0xffb784,sun:[.6,.42,-.45],sc:[1.05,.85,.65],fd:.008};
  frame(70,70,0xe3c58e,1,0xc9a46a,.5,8);
  B(0,0,18,18,1,0xd8b47a,.5);B(0,0,12,12,2,0xdcbb84,.5);B(0,0,6,6,3,0xe8c48a,.5);B(0,0,1.6,1.6,4,0xffd34d);B(0,0,.8,.8,.8,0x5ef2ff,0,4,1);
  for(const[ux,uz]of[[0,1],[0,-1],[1,0],[-1,0]]){ramp(ux*11.1,uz*11.1,-ux,-uz,3,0,1,0xcfae78);ramp(ux*8.1,uz*8.1,-ux,-uz,3,1,2,0xcfae78);ramp(ux*5.1,uz*5.1,-ux,-uz,3,2,3,0xcfae78)}
  for(let k=0;k<16;k++){const a=k/16*PI*2+.2,h=sr()<.3?1.5+sr()*2:6.5;B(cos(a)*26,sin(a)*26,1.6,1.6,h,0xeedcb5,.5)}
  B(17,-9,1,6,2.2,0xd6b98a,.5);B(-17,9,1,6,3,0xd6b98a,.5);B(9,17,6,1,2.5,0xd6b98a,.5);B(-9,-17,6,1,1.8,0xd6b98a,.5);B(17,11,1,4,1.3,0xd6b98a,.5);B(-15,-12,4,1,1.3,0xd6b98a,.5);
  for(const[x,z]of[[-30,-30],[30,-30],[-30,30],[30,30],[0,-31],[0,31],[31,0],[-31,0]]){B(x,z,.5,.5,4.6,0x8b6b43);B(x,z,3.4,3.4,.35,0x3fae5a,0,4.4,1);B(x,z,1.3,1.3,.7,0x4cc46a,0,4.6,1)}
 }else{m={W:60,D:60,top:0x3a8dde,hor:0xe6f4ff,sun:[.3,.85,.4],sc:[1,1,1],fd:.005};
  frame(60,60,0xeef2f6,.25,0x9fb6c9,.25,6);
  B(0,0,6,6,4,0x5ecbff,.25);ramp(9.3,0,-1,0,2,0,4,0xd8e6f2,.25);ramp(-9.3,0,1,0,2,0,4,0xd8e6f2,.25);
  const cs=[0xffffff,0x5ecbff,0xff8a3d,0xffd23f,0xb18cff];
  for(let k=0,n=0;k<200&&n<34;k++){const w=2+((sr()*3)|0),d=2+((sr()*3)|0),h=[1,1,2,3.5][(sr()*4)|0],x=(sr()-.5)*52,z=(sr()-.5)*52;if(abs(x)<10&&abs(z)<6||!free(x,z,w,d,1.8))continue;B(x,z,w,d,h,cs[(sr()*5)|0],.25);n++}
 }
 m.id=id;m.name=X?X.name:MAPN[id];m.col=bx;
 if(MAP&&MAP.groups)for(const g of MAP.groups){gl.deleteBuffer(g.vao.b);gl.deleteVertexArray(g.vao.v)}
 m.all=bx;m.dec=dec;dsInit(m);mapMesh(m);
 // nav heightmap
 const nx=m.W|0,nzz=m.D|0,ox=-m.W/2,oz=-m.D/2,H=new Float32Array(nx*nzz),r=.42;
 for(let j=0;j<nzz;j++)for(let i=0;i<nx;i++){const x=ox+i+.5,z=oz+j+.5;let t=0;for(const b of bx)if(b.b[1]>0&&x>b.a[0]-r&&x<b.b[0]+r&&z>b.a[2]-r&&z<b.b[2]+r&&b.b[1]>t)t=b.b[1];H[j*nx+i]=t}
 m.nav={nx,nz:nzz,ox,oz,h:H};
 m.spawns=m.ffa&&m.ffa.length?m.ffa:[];
 for(let k=0;!(m.ffa&&m.ffa.length)&&k<4000&&m.spawns.length<36;k++){const i=1+(sr()*(nx-2))|0,j=1+(sr()*(nzz-2))|0;let ok=1;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(H[(j+b)*nx+i+a]>0)ok=0;if(!ok)continue;const x=ox+i+.5,z=oz+j+.5;if(m.spawns.some(s=>hyp(s[0]-x,s[2]-z)<5))continue;m.spawns.push([x,0,z])}
 const sn=nrm(m.sun);m.sun=sn;m.lvp=mul(ortho(max(m.W,m.D)*.75,1,300),lookAt(scl(sn,140),[0,0,0],[0,1,0]));
 return m;
}
const cellOf=(x,z)=>{const N=MAP.nav;return clamp(Math.floor(z-N.oz),0,N.nz-1)*N.nx+clamp(Math.floor(x-N.ox),0,N.nx-1)};
let NG,NP,NC;
function astar(s,g){
 const N=MAP.nav,nx=N.nx,nz=N.nz,H=N.h,tot=nx*nz;
 if(!NG||NG.length!==tot){NG=new Float32Array(tot);NP=new Int32Array(tot);NC=new Uint8Array(tot)}
 NG.fill(1e9);NP.fill(-1);NC.fill(0);
 const gx=g%nx,gz=(g/nx)|0,hu=i=>{const dx=abs(i%nx-gx),dz=abs(((i/nx)|0)-gz);return max(dx,dz)+.414*min(dx,dz)};
 const hp=[];const push=(f,i)=>{hp.push([f,i]);let k=hp.length-1;while(k>0){const p=(k-1)>>1;if(hp[p][0]<=hp[k][0])break;[hp[p],hp[k]]=[hp[k],hp[p]];k=p}};
 const pop=()=>{const t=hp[0],l=hp.pop();if(hp.length){hp[0]=l;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<hp.length&&hp[a][0]<hp[m][0])m=a;if(b<hp.length&&hp[b][0]<hp[m][0])m=b;if(m===k)break;[hp[m],hp[k]]=[hp[k],hp[m]];k=m}}return t};
 NG[s]=0;push(hu(s),s);let best=s,bh=hu(s),it=0;
 while(hp.length&&it++<7000){const c=pop()[1];if(NC[c])continue;NC[c]=1;if(c===g){best=g;break}const ch=hu(c);if(ch<bh){bh=ch;best=c}
  const cx=c%nx,cz=(c/nx)|0,hc=H[c];
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=nx||z>=nz)continue;const n=z*nx+x;if(NC[n])continue;const hn=H[n];if(hn-hc>1.05)continue;
   if(dx&&dz&&(H[cz*nx+x]-hc>.6||H[z*nx+cx]-hc>.6))continue;
   const ng=NG[c]+(dx&&dz?1.414:1)+max(0,hn-hc)*1.5;if(ng<NG[n]){NG[n]=ng;NP[n]=c;push(ng+hu(n),n)}}}
 const p=[];for(let c=best;c!==-1&&c!==s;c=NP[c])p.push(c);p.reverse();
 return p.map(c=>({x:N.ox+c%nx+.5,z:N.oz+((c/nx)|0)+.5,h:H[c]}));
}

