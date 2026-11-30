// QR encoder round-trip: encode -> rasterize -> decode with jsQR.
const test=require('node:test'),assert=require('node:assert');
const QR=require('./qr.js'),jsQR=require('jsqr');
function decode(q,scale=4,border=4){const n=(q.size+border*2)*scale,d=new Uint8ClampedArray(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const on=q.get(Math.floor(x/scale)-border,Math.floor(y/scale)-border),i=(y*n+x)*4,c=on?0:255;d[i]=d[i+1]=d[i+2]=c;d[i+3]=255}
 const r=jsQR(d,n,n);return r&&r.data}
test('short invite link round-trips',()=>{const s='https://vladik-boo.github.io/Rivals/?join=K7M3QX';const q=QR.encode(s);assert.equal(decode(q),s)});
test('many lengths and both ECC levels round-trip',()=>{
 for(const ecc of['L','M'])for(const n of[1,10,17,30,60,100,150,230,400,700,1000]){let s='';for(let i=0;i<n;i++)s+='ABCxyz0123-_~'.charAt((i*7+n)%13);
  const q=QR.encode(s,{ecc});assert.equal(decode(q,3),s,`len ${n} ecc ${ecc} v${q.version}`)}});
test('utf-8 text',()=>{const s='Привет, VERSUS!';assert.equal(decode(QR.encode(s)),s)});
test('svg output',()=>{const s=QR.svg('hi');assert.match(s,/^<svg/);assert.match(s,/<path d="M/)});
