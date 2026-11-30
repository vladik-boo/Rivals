// QR code generator (byte mode, ECC L/M, versions 1-40), no dependencies. Algorithm after Project Nayuki's QR library (MIT).
// QRGEN.encode(text,{ecc:'L'|'M'}) -> {size, get(x,y)->bool}; QRGEN.svg(text,opts) -> SVG markup string.
var QRGEN=(()=>{
 const ECW={L:[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
  M:[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28]};
 const NB={L:[-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
  M:[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49]};
 const FMT={L:1,M:0};
 function rawMods(v){let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36}return r}
 const dataCw=(v,e)=>Math.floor(rawMods(v)/8)-ECW[e][v]*NB[e][v];
 function mulG(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z&255}
 function rsDiv(deg){const r=new Array(deg).fill(0);r[deg-1]=1;let root=1;for(let i=0;i<deg;i++){for(let j=0;j<r.length;j++){r[j]=mulG(r[j],root);if(j+1<r.length)r[j]^=r[j+1]}root=mulG(root,2)}return r}
 function rsRem(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>r[i]^=mulG(c,f))}return r}
 const utf8=s=>Array.from(new TextEncoder().encode(s));
 function align(v){if(v==1)return[];const n=Math.floor(v/7)+2,step=v==32?26:Math.ceil((v*4+4)/(n*2-2))*2,r=[6];for(let p=v*4+10;r.length<n;p-=step)r.splice(1,0,p);return r}
 function encode(text,o={}){
  const ecc=o.ecc||'M',bytes=typeof text==='string'?utf8(text):text;let v=1;
  for(;v<=40;v++){const cap=dataCw(v,ecc)*8,need=4+(v<10?8:16)+bytes.length*8;if(need<=cap)break}
  if(v>40)throw Error('QR: data too long');
  const bits=[];const put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1)};
  put(4,4);put(bytes.length,v<10?8:16);for(const b of bytes)put(b,8);
  const cap=dataCw(v,ecc)*8;put(0,Math.min(4,cap-bits.length));put(0,(8-bits.length%8)%8);
  for(let p=0xEC;bits.length<cap;p^=0xEC^0x11)put(p,8);
  const data=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let k=0;k<8;k++)b=b<<1|bits[i+k];data.push(b)}
  // split into blocks + ECC, interleave
  const nb=NB[ecc][v],ec=ECW[ecc][v],raw=Math.floor(rawMods(v)/8),nShort=nb-raw%nb,shortLen=Math.floor(raw/nb),div=rsDiv(ec),blocks=[];
  for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+shortLen-ec+(i<nShort?0:1));k+=d.length;const e=rsRem(d,div);if(i<nShort)d.push(0);blocks.push(d.concat(e))}
  const cw=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!=shortLen-ec||j>=nShort)cw.push(b[i])});
  // matrix
  const N=v*4+17,M=Array.from({length:N},()=>new Array(N).fill(false)),F=Array.from({length:N},()=>new Array(N).fill(false));
  const set=(x,y,d)=>{M[y][x]=d;F[y][x]=true};
  for(let i=0;i<N;i++){set(6,i,i%2==0);set(i,6,i%2==0)}
  const finder=(x,y)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),xx=x+dx,yy=y+dy;if(xx>=0&&xx<N&&yy>=0&&yy<N)set(xx,yy,d!=2&&d!=4)}};
  finder(3,3);finder(N-4,3);finder(3,N-4);
  const al=align(v),na=al.length;for(let i=0;i<na;i++)for(let j=0;j<na;j++){if(i==0&&j==0||i==0&&j==na-1||i==na-1&&j==0)continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(al[i]+dx,al[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!=1)}
  const drawFmt=mask=>{const d=FMT[ecc]<<3|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=(d<<10|r)^0x5412,g=i=>((b>>>i)&1)!=0;
   for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
   for(let i=0;i<8;i++)set(N-1-i,8,g(i));for(let i=8;i<15;i++)set(8,N-15+i,g(i));set(8,N-8,true)};
  drawFmt(0);
  if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=v<<12|r;for(let i=0;i<18;i++){const bt=((b>>>i)&1)!=0,a=N-11+i%3,c=Math.floor(i/3);set(a,c,bt);set(c,a,bt)}}
  // data placement (zigzag)
  let i=0;for(let right=N-1;right>=1;right-=2){if(right==6)right=5;for(let vert=0;vert<N;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)==0,y=up?N-1-vert:vert;
   if(!F[y][x]&&i<cw.length*8){M[y][x]=((cw[i>>>3]>>>(7-(i&7)))&1)!=0;i++}}}
  const maskF=[(x,y)=>(x+y)%2==0,(x,y)=>y%2==0,(x,y)=>x%3==0,(x,y)=>(x+y)%3==0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2==0,(x,y)=>x*y%2+x*y%3==0,(x,y)=>(x*y%2+x*y%3)%2==0,(x,y)=>((x+y)%2+x*y%3)%2==0];
  const applyMask=m=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!F[y][x]&&maskF[m](x,y))M[y][x]=!M[y][x]};
  const penalty=()=>{let p=0;const line=get=>{for(let y=0;y<N;y++){let run=1,h=[];for(let x=1;x<=N;x++){if(x<N&&get(x,y)==get(x-1,y))run++;else{if(run>=5)p+=run-2;run=1}}
     const s=[];for(let x=0;x<N;x++)s.push(get(x,y)?1:0);const str=s.join('');for(const pat of['10111010000','00001011101']){let k=str.indexOf(pat);while(k>=0){p+=40;k=str.indexOf(pat,k+1)}}}};
   line((x,y)=>M[y][x]);line((x,y)=>M[x][y]);
   for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const c=M[y][x];if(c==M[y][x+1]&&c==M[y+1][x]&&c==M[y+1][x+1])p+=3}
   let dark=0;for(const r of M)for(const c of r)if(c)dark++;p+=Math.floor(Math.abs(dark*20-N*N*10)/(N*N))*10;return p};
  let best=0,bp=1e9;for(let m=0;m<8;m++){applyMask(m);drawFmt(m);const p=penalty();if(p<bp){bp=p;best=m}applyMask(m)}
  applyMask(best);drawFmt(best);
  return{size:N,version:v,mask:best,get:(x,y)=>x>=0&&y>=0&&x<N&&y<N&&M[y][x]};
 }
 function svg(text,o={}){const q=encode(text,o),b=o.border==null?3:o.border,n=q.size+b*2;let d='';
  for(let y=0;y<q.size;y++)for(let x=0;x<q.size;x++)if(q.get(x,y))d+=`M${x+b},${y+b}h1v1h-1z`;
  return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${o.bg||'#fff'}"/><path d="${d}" fill="${o.fg||'#000'}"/></svg>`}
 return{encode,svg};
})();
if(typeof module!=='undefined')module.exports=QRGEN;
