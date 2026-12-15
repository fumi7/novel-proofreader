'use strict';
/* ====== 読み込み・分割 ====== */
let DEC={enc:'utf-8',bom:false};
function decode(buf){
  const u=new Uint8Array(buf);DEC={enc:'utf-8',bom:u.length>=3&&u[0]===0xEF&&u[1]===0xBB&&u[2]===0xBF};
  try{return new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){}
  try{DEC.enc='shift_jis';return new TextDecoder('shift_jis').decode(buf);}catch(e){}
  DEC.enc='utf-8';return new TextDecoder('utf-8').decode(buf);
}
const splitRows=raw=>raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
function parseRows(rows){
  const lines=[];let blank=false,sep=false;
  rows.forEach((r0,ri)=>{
    const r=r0;
    if(!r.trim()){blank=true;return;}
    if(SEP_RE.test(r.trim())){sep=true;blank=true;return;}
    const head=HEAD_RE.test(r.trim());
    lines.push({t:r,hard:head||sep,blank,head,ri});
    blank=false;sep=false;
  });
  if(lines.length)lines[0].hard=true;
  return lines;
}
function buildCum(){const c=[0];S.lines.forEach((l,i)=>c.push(c[i]+l.t.length+1));S.cum=c;}
function splitRange(a,b,k){
  const ls=S.lines,cum=S.cum,out=[a]; if(k<=1||b-a<2)return out;
  const ca=cum[a],cb=cum[b],span=(cb-ca)/k;
  for(let j=1;j<k;j++){
    const x=ca+span*j;let best=-1,bs=1e18;
    for(let i=out[out.length-1]+1;i<b;i++){
      const c=cum[i];let sc=Math.abs(c-x); if(ls[i].blank)sc-=span*0.15;
      if(sc<bs){bs=sc;best=i;} if(c>x+span)break;
    }
    if(best>out[out.length-1])out.push(best);
  }
  return out;
}
function autoBounds(mode,target){
  const ls=S.lines,n=ls.length; if(!n)return new Set([0]);
  const cum=S.cum,total=cum[n],avg=total/target; let starts=[];
  if(mode==='even'){starts=splitRange(0,n,target);}
  else{
    const hard=[];ls.forEach((l,i)=>{if(l.hard)hard.push(i);}); if(!hard.length||hard[0]!==0)hard.unshift(0);
    const segs=hard.map((st,k)=>[st,k+1<hard.length?hard[k+1]:n]);
    const tiny=avg*0.12,merged=[];
    for(const sg of segs){
      const len=cum[sg[1]]-cum[sg[0]];
      if(merged.length&&len<tiny)merged[merged.length-1][1]=sg[1]; else merged.push([sg[0],sg[1]]);
    }
    if(merged.length>1&&cum[merged[0][1]]-cum[merged[0][0]]<tiny){merged[1][0]=merged[0][0];merged.shift();}
    for(const [a,b] of merged){
      const len=cum[b]-cum[a],k=len>avg*1.8?Math.round(len/avg):1;
      starts.push(...splitRange(a,b,k));
    }
  }
  return new Set(starts);
}
function blockOfLine(li,blocks){
  for(let i=blocks.length-1;i>=0;i--)if(blocks[i].start<=li)return blocks[i];
  return null;
}
const blockIdxOfLine=li=>{const b=blockOfLine(li,S.blocks);return b?S.blocks.indexOf(b):0;};
function applyBounds(nb){
  const ov=S.vals,nv={};
  nb=new Set([...nb].filter(i=>i>=0&&i<S.lines.length));nb.add(0);
  [...nb].forEach(st=>{if(ov[st])nv[st]=ov[st];});
  S.bounds=nb;S.vals=nv;computeBlocks();
  S.sel=S.cur!=null?blockIdxOfLine(S.cur):0;
}
function computeBlocks(){
  const ls=S.lines,n=ls.length,total=S.cum[n]||1;
  const starts=[...S.bounds].filter(i=>i>=0&&i<n).sort((a,b)=>a-b);
  if(!starts.length||starts[0]!==0)starts.unshift(0);
  S.blocks=n?starts.map((st,k)=>{
    const en=k+1<starts.length?starts[k+1]:n;
    const text=ls.slice(st,en).map(l=>l.t).join('\n'),len=S.cum[en]-S.cum[st];
    const p0=S.cum[st]/total*110,p1=S.cum[en]/total*110,first=ls[st].t.trim();
    const title=ls[st].head?first.replace(/^[●◆◇■□▼▽◎#\s]+/,''):first.replace(/^[　\s「『（]+/,'').slice(0,16)+'…';
    return {start:st,end:en,text,len,p0,p1,c:(p0+p1)/2,title,head:ls[st].head};
  }):[];
  computeAuto();computeIssues();
}
function computeAuto(){
  const dens=S.blocks.map(b=>{const h=scan(b.text);return h.reduce((s,x)=>s+x[2],0)/(b.len/1000);});
  const m=dens.reduce((s,x)=>s+x,0)/(dens.length||1),sd=Math.sqrt(dens.reduce((s,x)=>s+(x-m)**2,0)/(dens.length||1));
  S.auto=dens.map(d=>sd<1e-6?50:clamp(Math.round(50+12*(d-m)/sd),10,90));
}

