# Textures module (`src/textures/textures.js`)

Every texture is generated in code (periodic value noise, patterns), seamless and deterministic. No image files. Global: `TEX` (also `module.exports` in Node). No dependencies; load before the renderer.

```js
const T = TEX.loadAll(gl, 256);  // {name: {albedo, normal}} WebGL2 textures, REPEAT + mipmaps; ~0.3 s for all
const m = TEX.MAT.teamRed;       // {tex, tint:[r,g,b], metal:0..1, scale: repeats per world meter}
T[m.tex].albedo;                 // RGB = color, A = roughness
T[m.tex].normal;                 // tangent-space normal, A = height
TEX.gen('brick', 128);           // raw CPU data {w,h,albedo,normal} (Uint8Array RGBA)
TEX.sunDir; TEX.team;            // shared sun direction, team colors
```

Textures: concrete, metal, wood, tiles, grass, sand, brick, plastic, grid, hazard.
Materials: those plus concreteDark, metalRust, tilesBlue, teamRed/Blue/Yellow/Green.

`TEX.GLSL` (GLSL ES 3.00, paste into a fragment shader): `vec3 sky(vec3 dir, vec3 sun)` (gradient, sun, clouds),
`vec4 triTex(sampler2D, vec3 p, vec3 n)` and `vec3 triNrm(sampler2D, vec3 p, vec3 n)` for world-space triplanar
mapping with `p = worldPos * m.scale`, so meshes need no UVs.

Preview: open `preview.html` (`?flat` shows the raw maps).
