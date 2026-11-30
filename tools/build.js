#!/usr/bin/env node
// Builds the single-file game: src/shell.html + CSS + JS -> index.html (repo root).
// Order: feature modules (src/textures, src/audio, src/maps, src/bots, src/ui) as plain
// scripts defining globals, then src/core/*.js wrapped together in one IIFE.
// Minifies with terser / clean CSS when available (`node tools/build.js --no-min` to skip).
const fs=require('fs'),path=require('path');
const R=p=>path.join(__dirname,'..',p);
const MODS=['i18n','textures','audio','maps','bots','ui'];
const list=(d,ext)=>fs.existsSync(R(d))?fs.readdirSync(R(d)).filter(f=>f.endsWith(ext)&&!/(\.test\.js$|^_|^sim|^demo|^preview|^bench)/.test(f)).sort().map(f=>d+'/'+f):[];
const read=f=>fs.readFileSync(R(f),'utf8');
(async()=>{
 const min=!process.argv.includes('--no-min');
 const modJs=MODS.flatMap(m=>list('src/'+m,'.js')).map(f=>`// ---- ${f}\n;${read(f)}\n`).join('\n');
 const core=list('src/core','.js').map(f=>`// ---- ${f}\n${read(f)}`).join('\n');
 let js=`'use strict';\nvar module={exports:{}},exports=module.exports;\n${modJs}\n(()=>{'use strict';\n${core}\n})();\n`;
 let css=[...list('src/core','.css'),...MODS.flatMap(m=>list('src/'+m,'.css'))].map(read).join('\n');
 if(min){try{const t=require('terser');const r=await t.minify(js,{ecma:2020,compress:{passes:2},mangle:true});js=r.code}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;console.warn('terser not installed, JS not minified')}
  css=css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s*\n\s*/g,'').replace(/\s*([{};,:>])\s*/g,'$1')}
 const out=read('src/shell.html').replace('/*@CSS*/',()=>css).replace('/*@JS*/',()=>js);
 fs.writeFileSync(R('index.html'),out);
 const gz=require('zlib').gzipSync(out,{level:9}).length;
 console.log(`index.html: ${(out.length/1024).toFixed(1)} KB, gzip ${(gz/1024).toFixed(1)} KB`);
})().catch(e=>{console.error(e);process.exit(1)});
