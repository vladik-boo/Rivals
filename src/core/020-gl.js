// GL
const cv=$('c'),gl=cv.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
if(!gl){$('err').style.display='flex';$('menu').style.display='none';throw Error('no webgl2')}
function mkS(t,s){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
function mkP(v,f){const p=gl.createProgram();gl.attachShader(p,mkS(gl.VERTEX_SHADER,v));gl.attachShader(p,mkS(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));p.u={};for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const n=gl.getActiveUniform(p,i).name;p.u[n]=gl.getUniformLocation(p,n)}return p}
const PM=mkP(`layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec4 C;
uniform mat4 uVP,uM,uL;uniform vec3 uT;out vec3 vW,vN;out vec4 vC,vL;
void main(){vec4 w=uM*vec4(P,1);vW=w.xyz;vN=mat3(uM)*N;vC=vec4(C.rgb*uT,C.a);vL=uL*w;gl_Position=uVP*w;}`,
`in vec3 vW,vN;in vec4 vC,vL;uniform vec3 uSun,uCam,uFog,uSC,uSky,uGnd;uniform float uE,uFd,uTx,uSc;uniform sampler2DShadow uSh;uniform sampler2D uAl;out vec4 o;
${window.TEX&&TEX.GLSL?TEX.GLSL:'vec4 triTex(sampler2D t,vec3 p,vec3 n){return vec4(1);}'}

float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float shd(){vec3 p=vL.xyz/vL.w*.5+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uSh,vec3(p.xy+vec2(i,j)/2048.,p.z-.0015));return s/9.;}
void main(){vec3 n=normalize(vN),c=vC.rgb,an=abs(n);vec2 uv=an.y>.5?vW.xz:an.x>.5?vW.zy:vW.xy;int pt=int(vC.a*4.+.5);float k=1.;
if(pt==1){vec2 g=uv*.5,f=abs(fract(g)-.5);k=(.94+.08*hs(floor(g)))*(1.-.28*smoothstep(.47,.49,max(f.x,f.y)));}
else if(pt==2){vec2 g=uv*vec2(1.,2.);g.x+=mod(floor(g.y),2.)*.5;vec2 f=abs(fract(g)-.5);k=(.9+.14*hs(floor(g)))*(1.-.35*smoothstep(.44,.48,max(f.x,f.y)));}
else if(pt==3){k=.9+.1*sign(sin(uv.x*18.));}
else if(pt==4){k=.84+.2*vn(uv*.7)+.08*vn(uv*7.);}
if(uTx>0.)c*=triTex(uAl,vW*uSc,n).rgb*1.1;c*=k;if(an.y<.5)c*=mix(.7,1.,smoothstep(0.,1.5,vW.y));
float d=max(dot(n,uSun),0.);if(d>0.)d*=shd();
vec3 col=c*(mix(uGnd,uSky,n.y*.5+.5)+uSC*d);col=mix(col,c*1.25,uE);
col=mix(col,uFog,1.-exp(-length(vW-uCam)*uFd));o=vec4(col,1);}`);
const PS=mkP(`layout(location=0)in vec3 P;uniform mat4 uL,uM;void main(){gl_Position=uL*uM*vec4(P,1);}`,`void main(){}`);
const PK=mkP(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p;gl_Position=vec4(p,.99999,1);}`,
`in vec2 v;uniform vec3 uF,uR,uU,uSun,uTop,uHor;uniform vec2 uTan;out vec4 o;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(uF+v.x*uTan.x*uR+v.y*uTan.y*uU);float h=d.y;vec3 c=mix(uHor,uTop,pow(clamp(h,0.,1.),.55));
if(h>0.){vec2 q=d.xz/(h+.08)*1.5;float cl=smoothstep(.55,.85,vn(q)*.65+vn(q*2.3)*.35);c=mix(c,vec3(1),cl*.7*smoothstep(0.,.25,h));}
float s=max(dot(d,uSun),0.);c+=vec3(1.,.92,.75)*(pow(s,900.)*3.+pow(s,10.)*.22);o=vec4(c,1);}`);
let texOK=false,TXS={};
function texInit(){if(!window.TEX||!TEX.loadAll)return;try{const r=TEX.loadAll(gl,256);for(const k in r)TXS[k]=r[k].albedo||r[k];texOK=true}catch(e){console.warn('TEX failed',e);texOK=false}}
const FN=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],FV=['100110111101','000001011010','010011111110','000100101001','001101111011','000010110100'];
function boxV(a,x0,y0,z0,x1,y1,z1,c,p){const X=[x0,x1],Y=[y0,y1],Z=[z0,z1];for(let f=0;f<6;f++){const s=FV[f],q=[];for(let k=0;k<4;k++)q.push([X[+s[k*3]],Y[+s[k*3+1]],Z[+s[k*3+2]]]);for(const k of[0,1,2,0,2,3])a.push(...q[k],...FN[f],c[0],c[1],c[2],p)}}
function mkV(d){const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);for(const[i,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,o)}gl.bindVertexArray(null);return{v,b,n:d.length/10}}
const CUBE=(()=>{const a=[];boxV(a,-.5,-.5,-.5,.5,.5,.5,[1,1,1],0);return mkV(a)})();
const EMPTY=gl.createVertexArray();
const SMS=2048,shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SMS,SMS);
for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
const shFB=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
let CP;const f32=new Float32Array(16);
function cube(m,c,e=0){f32.set(m);gl.uniformMatrix4fv(CP.u.uM,false,f32);if(CP===PM){gl.uniform3fv(PM.u.uT,c);gl.uniform1f(PM.u.uE,e)}gl.drawArrays(gl.TRIANGLES,0,36)}
texInit();
