#!/usr/bin/env node
// Cuts a release from CHANGELOG.md's "## Unreleased" section (used by CI after a green deploy):
// bumps package.json (+lock) and turns the section into "## X.Y.Z — date". Prints the new version,
// or nothing when Unreleased is empty. `--dry` only prints.
const fs=require('fs'),path=require('path'),CL=require('./changelog');
const R=p=>path.join(__dirname,'..',p);
const md=fs.readFileSync(R('CHANGELOG.md'),'utf8'),pkg=JSON.parse(fs.readFileSync(R('package.json'),'utf8'));
const r=CL.cut(md,pkg.version,new Date().toISOString().slice(0,10));
if(!r)process.exit(0);
if(!process.argv.includes('--dry')){
 fs.writeFileSync(R('CHANGELOG.md'),r.md);
 for(const f of ['package.json','package-lock.json']){if(!fs.existsSync(R(f)))continue;const j=JSON.parse(fs.readFileSync(R(f),'utf8'));j.version=r.version;if(j.packages&&j.packages[''])j.packages[''].version=r.version;fs.writeFileSync(R(f),JSON.stringify(j,null,2)+'\n')}
}
console.log(r.version);
