// Parses CHANGELOG.md into [{version, date, notes:{en:[...], ru:[...]}}], newest first.
const fs=require('fs'),path=require('path');
function parse(md){
 const out=[];let rel=null,lang=null;
 for(const raw of md.split(/\r?\n/)){const l=raw.trim();let m;
  if(m=l.match(/^##\s+v?(\d+\.\d+\.\d+(?:-[\w.]+)?)\s*(?:[—–-]+\s*(\S+))?/)){rel={version:m[1],date:m[2]||'',notes:{}};out.push(rel);lang=null}
  else if(rel&&(m=l.match(/^###\s+([a-z]{2})\b/i))){lang=m[1].toLowerCase();rel.notes[lang]=[]}
  else if(rel&&lang&&(m=l.match(/^[-*]\s+(.+)/)))rel.notes[lang].push(m[1])}
 return out}
const cmp=(a,b)=>{const p=v=>String(v).split('-')[0].split('.').map(Number);const x=p(a),y=p(b);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0};
function load(root=path.join(__dirname,'..')){return parse(fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8'))}
// Markdown body for a GitHub release (both languages).
function releaseBody(r){const s=(t,l)=>r.notes[l]&&r.notes[l].length?`### ${t}\n${r.notes[l].map(x=>'- '+x).join('\n')}\n`:'';return s('English','en')+'\n'+s('Русский','ru')}
module.exports={parse,load,cmp,releaseBody};
if(require.main===module){// node tools/changelog.js notes <version>  → release body
 const [cmd,v]=process.argv.slice(2);const all=load();
 if(cmd==='notes'){const r=all.find(x=>x.version===v);if(!r){console.error('no CHANGELOG entry for '+v);process.exit(1)}process.stdout.write(releaseBody(r))}
 else console.log(JSON.stringify(all,null,1))}
