// Procedural textures & materials. Pure CPU generation, deterministic, seamless (tileable).
// TEX.gen(name,size) -> {w,h,albedo,normal}  albedo: RGBA8 (A = roughness), normal: RGBA8 tangent-space (A = height)
// TEX.upload(gl,img) / TEX.loadAll(gl,size) -> WebGL2 textures. TEX.MAT: material table. TEX.GLSL: sky() + triplanar helpers.
const TEX = (() => {
  const M = Math, fl = M.floor, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x,
    ss = (a, b, x) => (x = cl((x - a) / (b - a)), x * x * (3 - 2 * x)),
    fr = x => x - fl(x), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
    // integer hash -> [0,1)
    H = (x, y, s) => { let h = M.imul(x, 374761393) + M.imul(y, 668265263) + M.imul(s, 1442695041) | 0; h = M.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; },
    // periodic value noise, period px,py cells
    N = (x, y, px, py, s) => {
      const xi = fl(x), yi = fl(y), u = ss(0, 1, x - xi), v = ss(0, 1, y - yi), m = (k, p) => (k % p + p) % p,
        x0 = m(xi, px), x1 = m(xi + 1, px), y0 = m(yi, py), y1 = m(yi + 1, py),
        a = H(x0, y0, s), b = H(x1, y0, s), c = H(x0, y1, s), d = H(x1, y1, s);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    },
    // fbm over unit square, base frequency f (integer), o octaves
    F = (u, v, f, o, s) => { let t = 0, a = .5, w = 0; for (let i = 0; i < o; i++, f *= 2, a *= .5) t += a * N(u * f, v * f, f, f, s + i), w += a; return t / w; },
    edge = (x, n) => { const t = fr(x * n); return M.min(t, 1 - t) / n; }; // distance to nearest grid line

  // each generator: (u,v) in [0,1) -> [r,g,b,height,roughness]; ns = normal strength
  const G = {
    concrete: [(u, v) => {
      const n = F(u, v, 6, 5, 1), f = N(u * 128, v * 128, 128, 128, 2), d = M.min(edge(u, 2), edge(v, 2)),
        seam = ss(.002, .008, d), hx = fr(u * 4) - .5, hy = fr(v * 4) - .5,
        hole = fl(u * 4) % 2 + fl(v * 4) % 2 == 2 ? 1 - ss(.035, .06, M.hypot(hx, hy)) : 0;
      let g = (.62 + .1 * (n - .5) + .05 * (f - .5)) * (.72 + .28 * seam) * (1 - .45 * hole);
      return [g, g * .99, g * .965, .55 + .25 * n + .05 * f - .4 * (1 - seam) - .35 * hole, .88 - .1 * n];
    }, 2],
    metal: [(u, v) => {
      const b = .5 * N(u * 4, v * 160, 4, 160, 3) + .5 * N(u * 8, v * 320, 8, 320, 4), d = M.min(edge(u, 2), edge(v, 2)),
        seam = ss(.002, .006, d), rx = fr(u * 2), ry = fr(v * 2), r = M.min(M.hypot(rx - .06, ry - .06), M.hypot(rx - .94, ry - .06), M.hypot(rx - .06, ry - .94), M.hypot(rx - .94, ry - .94)),
        riv = 1 - ss(.012, .02, r), g = .9 + .15 * b, w = F(u, v, 4, 3, 5);
      return [.6 * g * seam + riv * .1, .62 * g * seam + riv * .1, .67 * g * seam + riv * .1, .5 + .05 * b - .4 * (1 - seam) + .5 * riv * M.sqrt(M.max(0, 1 - (r / .02) ** 2)), .28 + .14 * b + .15 * w];
    }, 2.5],
    wood: [(u, v) => {
      const P = 5, i = fl(u * P), fu = fr(u * P), o = H(i, 0, 7), sh = fl(o * 16),
        n = .7 * N(u * 10, v * 2 + sh, 10, 2, 8) + .3 * N(u * 40, v * 6 + sh, 40, 6, 12), fib = N(u * 96, v * 6, 96, 6, 9),
        gr = .5 + .5 * M.sin(6.2832 * (fu * 3 + 2.2 * n)),
        seam = ss(0, .04, M.min(fu, 1 - fu)) * ss(.002, .01, edge(v - o, 1) * 1),
        c = mix([.42, .24, .12], [.74, .5, .28], gr * .55 + fib * .45).map(x => x * (.82 + .3 * H(i, 1, 9)) * (.45 + .55 * seam));
      return [...c, .6 + .15 * gr + .05 * fib - .5 * (1 - seam), .62 + .15 * fib];
    }, 2],
    tiles: [(u, v) => {
      const n = 4, i = fl(u * n), j = fl(v * n), d = M.min(edge(u, n), edge(v, n)) * n, g = ss(.025, .045, d),
        bev = ss(.02, .09, d), s = .9 + .08 * H(i, j, 13) + .03 * F(u, v, 8, 3, 14);
      return [...mix([.55, .55, .53], [.94 * s, .93 * s, .89 * s], g), .3 * g + .7 * bev, .9 - .68 * g];
    }, 3],
    grass: [(u, v) => {
      const n = F(u, v, 4, 4, 20), b = N(u * 96, v * 96, 96, 96, 21) ** 3, b2 = N(u * 48, v * 48, 48, 48, 22), t = cl(n * .7 + b * .7 + b2 * .2 - .15);
      return [...mix([.2, .42, .11], [.52, .78, .27], t), .35 * n + .5 * b + .15 * b2, .92];
    }, 2],
    sand: [(u, v) => {
      const n = F(u, v, 3, 3, 30), r = .5 + .5 * M.sin(6.2832 * (v * 9 + 1.2 * n)), g = N(u * 256, v * 256, 256, 256, 31), k = .9 + .07 * r + .07 * (g - .5) + .06 * (F(u, v, 8, 3, 32) - .5);
      return [.88 * k, .76 * k, .54 * k, .5 * r + .12 * g + .2 * n, .95];
    }, 2],
    brick: [(u, v) => {
      const R = 8, C = 4, j = fl(v * R), x = u * C + (j % 2) * .5, i = fl(x), fx = fr(x), fy = fr(v * R),
        d = M.min(M.min(fx, 1 - fx) / C, M.min(fy, 1 - fy) / R), m = ss(.004, .007, d), bev = ss(.004, .016, d),
        k = .78 + .3 * H(i % C, j, 40) + .12 * (F(u, v, 8, 4, 41) - .5), c = [.68 * k, .3 * k, .2 * k];
      return [...mix([.74, .71, .65], c, m), .4 * m + .45 * bev + .1 * F(u, v, 16, 3, 42), .9];
    }, 3],
    plastic: [(u, v) => {
      const d = M.min(edge(u, 1), edge(v, 1)), a = ss(.003, .006, d), inn = ss(.003, .006, M.abs(.38 - M.max(M.abs(u - .5), M.abs(v - .5)))),
        n = F(u, v, 8, 3, 50), k = (.92 + .04 * n) * (.8 + .2 * a) * (.92 + .08 * inn);
      return [k, k, k, .6 - .5 * (1 - a) - .15 * (1 - inn) + .02 * n, .38 + .1 * n];
    }, 3],
    grid: [(u, v) => {
      const a = ss(.003, .006, M.min(edge(u, 1), edge(v, 1))), b = ss(.001, .003, M.min(edge(u, 8), edge(v, 8))), n = F(u, v, 4, 3, 60),
        k = (.42 + .04 * n) * (1 + .5 * (1 - b) + .9 * (1 - a));
      return [k * .95, k, k * 1.08, .5 - .2 * (1 - a), .55];
    }, 1.5],
    hazard: [(u, v) => {
      const t = fr((u + v) * 3), s = ss(.47, .49, t) - ss(.97, .99, t) + (t < .01 ? 1 : 0), w = F(u, v, 8, 4, 70), wr = ss(.62, .7, w),
        c = mix(mix([.1, .1, .1], [.98, .76, .1], s), [.5, .48, .44], wr * .6);
      return [...c, .5 + .1 * s - .1 * wr, .5 + .3 * wr];
    }, 1],
  };

  const gen = (name, S = 256) => {
    const [f, ns] = G[name], n = S * S, h = new Float32Array(n), al = new Uint8Array(n * 4), nm = new Uint8Array(n * 4), q = x => cl(x) * 255 + .5 | 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const p = y * S + x, r = f(x / S, y / S);
      al[p * 4] = q(r[0]); al[p * 4 + 1] = q(r[1]); al[p * 4 + 2] = q(r[2]); al[p * 4 + 3] = q(r[4]); h[p] = r[3];
    }
    const k = ns * S / 64, A = (x, y) => h[((y + S) % S) * S + (x + S) % S];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const p = y * S + x, dx = (A(x + 1, y) - A(x - 1, y)) * k, dy = (A(x, y + 1) - A(x, y - 1)) * k, l = M.hypot(dx, dy, 1);
      nm[p * 4] = q(.5 - .5 * dx / l); nm[p * 4 + 1] = q(.5 - .5 * dy / l); nm[p * 4 + 2] = q(.5 + .5 / l); nm[p * 4 + 3] = q(h[p]);
    }
    return { w: S, h: S, albedo: al, normal: nm };
  };

  const up = (gl, d, S) => {
    const t = gl.createTexture(), e = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    e && gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, M.min(8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  const upload = (gl, i) => ({ albedo: up(gl, i.albedo, i.w), normal: up(gl, i.normal, i.w) });
  const cache = {};
  const loadAll = (gl, S = 256) => { for (const k in G) cache[k] ||= upload(gl, gen(k, S)); return cache; };

  // materials: tex, tint (albedo multiplier), metal 0..1, scale = texture repeats per world unit (meter)
  const team = { red: [1, .28, .25], blue: [.25, .55, 1], yellow: [1, .8, .2], green: [.35, .9, .4] };
  const m = (tex, tint = [1, 1, 1], metal = 0, scale = .25) => ({ tex, tint, metal, scale });
  const MAT = {
    concrete: m('concrete'), concreteDark: m('concrete', [.6, .62, .66]), metal: m('metal', [1, 1, 1], .85, .5),
    metalRust: m('metal', [.9, .6, .45], .5, .5), wood: m('wood', [1, 1, 1], 0, .5), tiles: m('tiles', [1, 1, 1], 0, .5),
    tilesBlue: m('tiles', [.55, .75, 1], 0, .5), grass: m('grass', [1, 1, 1], 0, .2), sand: m('sand', [1, 1, 1], 0, .2),
    brick: m('brick', [1, 1, 1], 0, .3), plastic: m('plastic', [1, 1, 1], 0, .5), grid: m('grid', [1, 1, 1], 0, .5), hazard: m('hazard', [1, 1, 1], 0, .5),
    teamRed: m('plastic', team.red, 0, .5), teamBlue: m('plastic', team.blue, 0, .5), teamYellow: m('plastic', team.yellow, 0, .5), teamGreen: m('plastic', team.green, 0, .5),
  };

  const sunDir = (() => { const v = [.45, .62, .35], l = M.hypot(...v); return v.map(x => x / l); })();

  // GLSL ES 3.00 helpers: vec3 sky(vec3 dir, vec3 sun); vec4 triTex(sampler2D,vec3 p,vec3 n); vec3 triNrm(sampler2D,vec3 p,vec3 n)
  const GLSL = `
float tN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.55);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float tF(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*tN(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s/.97;}
vec3 sky(vec3 d,vec3 sun){
 float y=d.y,s=max(dot(d,sun),0.);
 vec3 hz=vec3(.74,.86,.98),c=y>0.?mix(hz,vec3(.22,.48,.93),pow(y,.55)):mix(hz,vec3(.46,.5,.56),pow(min(-y*3.,1.),.6));
 c+=vec3(1.,.82,.55)*(.22*pow(s,5.)+.45*pow(s,60.))+vec3(1.,.97,.9)*smoothstep(.9993,.9996,s)*2.;
 if(y>0.){vec2 p=d.xz/(y+.12);float n=tF(p*.9+vec2(3.,1.)),k=smoothstep(.52,.6,n)*smoothstep(0.,.2,y);
  vec3 cc=mix(vec3(.72,.78,.9),vec3(1.),smoothstep(.0,.15,n-tF(p*.9+vec2(3.,1.)+sun.xz*.12)+.06))+vec3(1.,.85,.6)*pow(s,6.)*.4;
  c=mix(c,cc,k*.95);}
 return c;}
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
vec4 triTex(sampler2D t,vec3 p,vec3 n){vec3 w=triW(n);return texture(t,p.zy)*w.x+texture(t,p.xz)*w.y+texture(t,p.xy)*w.z;}
vec3 triNrm(sampler2D t,vec3 p,vec3 n){vec3 w=triW(n),a=texture(t,p.zy).xyz*2.-1.,b=texture(t,p.xz).xyz*2.-1.,c=texture(t,p.xy).xyz*2.-1.;
 a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);
 return normalize(a.zyx*w.x+b.xzy*w.y+c*w.z);}
`;
  return { gen, upload, loadAll, names: Object.keys(G), MAT, team, sunDir, GLSL, cache };
})();
globalThis.TEX = TEX; typeof module == 'object' && (module.exports = TEX);
