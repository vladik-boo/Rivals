// math
const PI=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,sqrt=Math.sqrt,rnd=Math.random,hyp=Math.hypot,atan2=Math.atan2;
const $=i=>document.getElementById(i);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],scl=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>sqrt(dot(a,a)),nrm=a=>scl(a,1/(len(a)||1));
const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a};
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
const M=(...m)=>m.reduce(mul);
const T=(x,y,z)=>{const m=I();m[12]=x;m[13]=y;m[14]=z;return m};
const S=(x,y,z)=>{const m=I();m[0]=x;m[5]=y;m[10]=z;return m};
const RY=a=>{const c=cos(a),s=sin(a),m=I();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m};
const RX=a=>{const c=cos(a),s=sin(a),m=I();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m};
const RZ=a=>{const c=cos(a),s=sin(a),m=I();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m};
const persp=(f,a,n,fa)=>{const t=1/Math.tan(f/2),q=1/(n-fa);return[t/a,0,0,0,0,t,0,0,0,0,(fa+n)*q,-1,0,0,2*fa*n*q,0]};
const ortho=(r,n,f)=>[1/r,0,0,0,0,1/r,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1];
function lookAt(e,c,u){const z=nrm(sub(e,c)),x=nrm(crs(u,z)),y=crs(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]}
const xf=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
const hx=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
const fwdOf=(y,p)=>[-sin(y)*cos(p),sin(p),-cos(y)*cos(p)];
const rightOf=y=>[cos(y),0,-sin(y)];
function beam(a,b,w){const d=sub(b,a),L=len(d)||1e-3,z=scl(d,1/L);let x=crs([0,1,0],z);x=len(x)<1e-3?[1,0,0]:nrm(x);const y=crs(z,x),c=scl(add(a,b),.5);return[x[0]*w,x[1]*w,x[2]*w,0,y[0]*w,y[1]*w,y[2]*w,0,z[0]*L,z[1]*L,z[2]*L,0,c[0],c[1],c[2],1]}

