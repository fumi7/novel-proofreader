'use strict';
/* ====== アーク（A方式：印をつけた段落から次の印まで同じ感情が続く） ====== */
const totalChars=()=>S.cum[S.lines.length]||1;
function arcPts(){
  const tot=totalChars();
  return Object.keys(S.marks).map(Number).filter(li=>li>=0&&li<S.lines.length).sort((a,b)=>a-b).map(li=>{
    const m=S.marks[li];return {li,x:S.cum[li]/tot*110,v:markVal(m,'val'),h:markVal(m,'heat'),wdt:markWidth(m),col:markColor(m),m};
  });
}
function readEndX(){return S.readTo==null?110:S.cum[Math.min(S.readTo+1,S.lines.length)]/totalChars()*110;}
function heldAt(P,x){if(!P.length)return null;let h=P[0];for(const p of P){if(p.x<=x+1e-9)h=p;else break;}return h;}
function heldBefore(P,li){let h=null;for(const p of P){if(p.li<=li)h=p;else break;}return h;}
function blockVal(i){
  const b=S.blocks[i];if(!b)return null;const P=arcPts();
  if(!P.length||b.c>readEndX())return null;return heldAt(P,b.c).v;
}
function blockColor(P,i){
  const b=S.blocks[i];if(!P.length||!b||b.c>readEndX())return null;return heldAt(P,b.c).col;
}
function sampleLinear(pts,x){
  if(!pts.length)return 50; if(x<=pts[0][0])return pts[0][1]; const n=pts.length; if(x>=pts[n-1][0])return pts[n-1][1];
  for(let i=0;i<n-1;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1];if(x<=x1)return y0+(y1-y0)*(x-x0)/(x1-x0||1);}
  return pts[n-1][1];
}
function cmp(pl,P,G){
  const U=G.map(x=>heldAt(P,x).v),V=G.map(x=>sampleLinear(pl.pts,x));
  const mu=U.reduce((s,v)=>s+v,0)/U.length,mp=V.reduce((s,v)=>s+v,0)/V.length;
  let su=0,sp=0,sx=0;U.forEach((u,i)=>{su+=(u-mu)**2;sp+=(V[i]-mp)**2;sx+=(u-mu)*(V[i]-mp);});
  const r=su<1e-9||sp<1e-9?0:sx/Math.sqrt(su*sp);
  const shape=(r+1)*50,level=clamp(100-U.reduce((s,u,i)=>s+Math.abs(u-V[i]),0)/U.length,0,100);
  return {shape,level,score:S.shapeOnly?shape:0.65*shape+0.35*level};
}
function activeRef(){if(S.ref==='none')return null;if(S.ref==='auto')return S.rankTop;return +S.ref;}

