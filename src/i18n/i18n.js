/* I18N: tiny shared translation layer (English + Russian), switchable live.
   I18N.lang, I18N.langs, I18N.set(lang), I18N.t(key, vars), I18N.has(key), I18N.add({en:{}, ru:{}}),
   I18N.on('change', cb) / I18N.off; also fires window 'langchange' {detail:{lang}}.
   Saved in localStorage 'versus.lang'; first run follows the browser language. */
(function(){
'use strict';
const K='versus.lang',D={en:{},ru:{}},ls=[];
let lang=null;
try{lang=localStorage.getItem(K)}catch(e){}
if(!D[lang])lang=/^(ru|be|kk)\b/i.test((typeof navigator!=='undefined'&&(navigator.languages&&navigator.languages[0]||navigator.language))||'')?'ru':'en';
const sub=(s,v)=>v?String(s).replace(/\{(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:m):s;
const I18N={
 get lang(){return lang},
 langs:[{id:'en',name:'English',short:'EN'},{id:'ru',name:'Русский',short:'RU'}],
 has(k){return k in D[lang]||k in D.en},
 t(k,v){return sub(k in D[lang]?D[lang][k]:k in D.en?D.en[k]:k,v)},
 add(d){for(const l in d)if(D[l])Object.assign(D[l],d[l]);return I18N},
 set(l){
  if(!D[l]||l===lang)return I18N;lang=l;
  try{localStorage.setItem(K,l)}catch(e){}
  if(typeof document!=='undefined')document.documentElement.lang=l;
  ls.slice().forEach(f=>{try{f(l)}catch(e){console.error(e)}});
  if(typeof window!=='undefined'&&window.dispatchEvent)window.dispatchEvent(new CustomEvent('langchange',{detail:{lang:l}}));
  return I18N;
 },
 on(e,f){if(e==='change')ls.push(f);return I18N},
 off(e,f){const i=ls.indexOf(f);if(i>=0)ls.splice(i,1);return I18N},
};
if(typeof document!=='undefined')document.documentElement.lang=lang;
if(typeof window!=='undefined')window.I18N=I18N;
if(typeof module!=='undefined'&&module.exports)module.exports=I18N;
})();
