'use strict';
/* ====== 辞書 ====== */
function buildDict(txt){
  const map=new Map();
  txt.split('\n').forEach(l=>{
    const m=l.trim().replace(/,\s*$/,'').match(/^(.+?)[,，\t]\s*(-?\d+(?:\.\d+)?)$/);
    if(!m)return; const w=m[1].trim(),v=parseFloat(m[2]); if(!w)return;
    if(!map.has(w[0]))map.set(w[0],[]); map.get(w[0]).push([w,v]);
  });
  map.forEach(a=>a.sort((x,y)=>y[0].length-x[0].length));
  return map;
}
function scan(text){
  const hits=[];
  for(let i=0;i<text.length;){
    const arr=DICT.get(text[i]); let hit=null;
    if(arr)for(const [w,v] of arr){if(text.startsWith(w,i)){hit=[w,v];break;}}
    if(hit){hits.push([i,i+hit[0].length,hit[1]]);i+=hit[0].length;}else i++;
  }
  return hits;
}

