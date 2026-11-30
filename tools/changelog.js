// Parses CHANGELOG.md into [{version, date, notes:{en:[...], ru:[...]}}], newest first.
const fs=require('fs'),path=require('path');
function parse(md){
 const out=[];let rel=null,lang=null;
 for(const raw of md.split(/\r?\n/)){const l=raw.trim();let m;
  if(/^##\s+unreleased/i.test(l)){rel=null;lang=null}
  else if(m=l.match(/^##\s+v?(\d+\.\d+\.\d+(?:-[\w.]+)?)\s*(?:[—–-]+\s*(\S+))?/)){rel={version:m[1],date:m[2]||'',notes:{}};out.push(rel);lang=null}
  else if(rel&&(m=l.match(/^###\s+([a-z]{2})\b/i))){lang=m[1].toLowerCase();rel.notes[lang]=[]}
  else if(rel&&lang&&(m=l.match(/^[-*]\s+(.+)/)))rel.notes[lang].push(m[1])}
 return out}
const cmp=(a,b)=>{const p=v=>String(v).split('-')[0].split('.').map(Number);const x=p(a),y=p(b);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0};
function load(root=path.join(__dirname,'..')){return parse(fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8'))}
// Markdown body for a GitHub release (both languages).
function releaseBody(r){const s=(t,l)=>r.notes[l]&&r.notes[l].length?`### ${t}\n${r.notes[l].map(x=>'- '+x).join('\n')}\n`:'';return s('English','en')+'\n'+s('Русский','ru')}
// The "## Unreleased" section: {minor, notes:{en,ru}, start, end} (line indexes) or null.
function unreleased(md){
 const L=md.split(/\r?\n/);const i=L.findIndex(l=>/^##\s+unreleased/i.test(l.trim()));if(i<0)return null;
 let j=i+1;while(j<L.length&&!/^##\s/.test(L[j].trim()))j++;
 const notes={};let lang=null;for(const raw of L.slice(i+1,j)){const l=raw.trim();let m;
  if(m=l.match(/^###\s+([a-z]{2})\b/i)){lang=m[1].toLowerCase();notes[lang]=[]}else if(lang&&(m=l.match(/^[-*]\s+(.+)/)))notes[lang].push(m[1])}
 return{minor:/minor/i.test(L[i]),major:/major/i.test(L[i]),notes,start:i,end:j}}
const bump=(v,kind)=>{const [a,b,c]=v.split('-')[0].split('.').map(Number);return kind==='major'?`${a+1}.0.0`:kind==='minor'?`${a}.${b+1}.0`:`${a}.${b}.${c+1}`};
// Turns a non-empty Unreleased section into the next version. Returns {md, version} or null.
function cut(md,current,date){
 const u=unreleased(md);if(!u)return null;const en=u.notes.en||[],ru=u.notes.ru||[];if(!en.length&&!ru.length)return null;
 const version=bump(current,u.major?'major':u.minor?'minor':'patch'),L=md.split(/\r?\n/);
 const sec=['## Unreleased','','### en','','### ru','',`## ${version} — ${date}`,'','### en',...(en.length?en:ru).map(x=>'- '+x),'','### ru',...(ru.length?ru:en).map(x=>'- '+x),''];
 L.splice(u.start,u.end-u.start,...sec);return{md:L.join('\n'),version}}
module.exports={parse,load,cmp,releaseBody,unreleased,bump,cut};
if(require.main===module){// node tools/changelog.js notes <version>  → release body
 const [cmd,v]=process.argv.slice(2);const all=load();
 if(cmd==='notes'){const r=all.find(x=>x.version===v);if(!r){console.error('no CHANGELOG entry for '+v);process.exit(1)}process.stdout.write(releaseBody(r))}
 else console.log(JSON.stringify(all,null,1))}
