'use strict';
/* ====== パレット・校正 ====== */
const palById=id=>S.pal.find(p=>p.id===id);
function loadGlobals(){
  try{const p=JSON.parse(localStorage.getItem('nas:pal')||'null');if(Array.isArray(p)&&p.length)S.pal=p;}catch(e){}
  if(!S.pal.length)S.pal=JSON.parse(JSON.stringify(DEFAULT_PAL));
  try{const c=JSON.parse(localStorage.getItem('nas:cal')||'null');if(c&&c.map)S.cal=c;}catch(e){}
  try{const s=JSON.parse(localStorage.getItem('nas:samples')||'null');if(Array.isArray(s)&&s.length>=6)SAMPLES=s;}catch(e){}
  try{
    S.dev=localStorage.getItem('nas:dev')==='1';
    const v=JSON.parse(localStorage.getItem('nas:view')||'null');
    if(v)Object.assign(S.view,v);
    else{const f=Number(localStorage.getItem('proof:font'));if(f&&(f>18||!matchMedia('(max-width:980px)').matches))S.view.fs=f;} // 旧スマホ版の初期値18では、スマホ用初期値24を上書きしない
  }catch(e){}
}
function savePal(){try{localStorage.setItem('nas:pal',JSON.stringify(S.pal));}catch(e){}}
function saveCal(){try{localStorage.setItem('nas:cal',JSON.stringify(S.cal));}catch(e){}}
function colVal(cid,key){
  const p=palById(cid);if(!p)return 50;
  const c=S.cal.map&&S.cal.map[cid];return c&&c[key]!=null?c[key]:p[key];
}
const mixVal=(c1,c2,key)=>c2?0.65*colVal(c1,key)+0.35*colVal(c2,key):colVal(c1,key);
function markVal(m,key){
  let v=mixVal(m.c1,m.c2,key);
  let dv=v-50;
  if(key==='val'&&m.d){const a=Math.max(Math.abs(dv),18);dv=m.d==='up'?a:-a;}   // 向きの上書き（▲上／▼下）
  v=m.tex?50+dv:50+dv*KMUL[m.k||'std']; // tex がある印は旧・弱強の倍率を使わない
  if(key==='heat'&&m.tex)v+=(TEXDEF[m.tex]||{}).heat||0;
  if(key==='val')v-=S.offset;
  return clamp(Math.round(v),0,100);
}
const markWidth=m=>m.tex?(TEXDEF[m.tex]||TEXDEF.clear).width:4;
function markColor(m){
  const p1=palById(m.c1);if(!p1)return '#999999';
  if(!m.c2)return p1.color;const p2=palById(m.c2);return p2?mixHex(p1.color,p2.color,0.35):p1.color;
}

