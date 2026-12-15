'use strict';
/* ====== チャート ====== */
const CH={W:800,H:430,L:50,R:18,T:16,B:86};
const xOf=v=>CH.L+(v/110)*(CH.W-CH.L-CH.R),yOf=v=>CH.T+(1-v/100)*(CH.H-CH.T-CH.B);
const stripY=()=>CH.H-CH.B+8,stripH=24;
function themeC(){const s=getComputedStyle(document.documentElement),g=n=>s.getPropertyValue(n).trim();
  return {card:g('--card'),ink:g('--ink'),muted:g('--muted'),grid:g('--grid'),acc:g('--acc'),acc2:g('--acc2'),border:g('--border'),heat:g('--heat')};}
const linePath=P=>P.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join('');
function monoPath(P){
  const n=P.length;if(n<2)return linePath(P);
  const dx=[],m=[];for(let i=0;i<n-1;i++){dx.push(P[i+1][0]-P[i][0]);m.push((P[i+1][1]-P[i][1])/dx[i]);}
  const t=new Array(n);t[0]=m[0];t[n-1]=m[n-2];for(let i=1;i<n-1;i++)t[i]=(m[i-1]*m[i]<=0)?0:(m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){
    if(m[i]===0){t[i]=0;t[i+1]=0;}
    else{const a=t[i]/m[i],b=t[i+1]/m[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);t[i]=k*a*m[i];t[i+1]=k*b*m[i];}}
  }
  let d=`M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for(let i=0;i<n-1;i++){const h=dx[i];
    d+=`C${(P[i][0]+h/3).toFixed(1)},${(P[i][1]+t[i]*h/3).toFixed(1)} ${(P[i+1][0]-h/3).toFixed(1)},${(P[i+1][1]-t[i+1]*h/3).toFixed(1)} ${P[i+1][0].toFixed(1)},${P[i+1][1].toFixed(1)}`;}
  return d;
}
function stepPath(P,key,rx){
  if(!P.length)return '';
  let d=`M${xOf(P[0].x).toFixed(1)},${yOf(P[0][key]).toFixed(1)}`;
  for(let i=0;i<P.length;i++){
    const nx=i+1<P.length?P[i+1].x:rx;d+=`H${xOf(nx).toFixed(1)}`;
    if(i+1<P.length)d+=`V${yOf(P[i+1][key]).toFixed(1)}`;
  }
  return d;
}
function drawChart(){
  const svg=$('#chart'),C=themeC(),{W,H,L,R,T,B}=CH,pw=W-L-R,ph=H-T-B,bot=T+ph;
  let h=`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.card}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${C.grid}" stroke-width="2.5"/></pattern></defs>`;
  h+=`<rect width="${W}" height="${H}" fill="${C.card}"/>`;
  [0,25,50,75,100].forEach(v=>{
    h+=`<line x1="${L}" x2="${W-R}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="${v===50?C.muted:C.grid}" stroke-width="1" ${v===50?'stroke-dasharray="4 4" opacity=".6"':''}/>`;
    h+=`<text x="${L-9}" y="${yOf(v)+4}" text-anchor="end" font-size="11" fill="${C.muted}">${v}</text>`;
  });
  for(let x=0;x<=110;x+=10){
    h+=`<line x1="${xOf(x)}" x2="${xOf(x)}" y1="${T}" y2="${bot}" stroke="${C.grid}" stroke-width="1" opacity=".6"/>`;
    h+=`<text x="${xOf(x)}" y="${bot+stripH+26}" text-anchor="middle" font-size="11" fill="${C.muted}">${x}</text>`;
  }
  h+=`<text x="${L+pw/2}" y="${H-6}" text-anchor="middle" font-size="11.5" fill="${C.muted}">展開度（文字位置に比例）</text>`;
  h+=`<text x="13" y="${T+ph/2}" text-anchor="middle" font-size="11.5" fill="${C.muted}" transform="rotate(-90 13 ${T+ph/2})">感情度</text>`;

  const bl=S.blocks,P=arcPts(),rx=readEndX();
  if(bl.length){
    const sb=bl[S.sel];
    if(sb)h+=`<rect x="${xOf(sb.p0)}" y="${T}" width="${xOf(sb.p1)-xOf(sb.p0)}" height="${ph}" fill="${C.acc}" opacity=".10"/>`;
    if(S.hover>=0&&bl[S.hover]&&S.hover!==S.sel)h+=`<rect x="${xOf(bl[S.hover].p0)}" y="${T}" width="${xOf(bl[S.hover].p1)-xOf(bl[S.hover].p0)}" height="${ph}" fill="${C.ink}" opacity=".05"/>`;
    const rid=activeRef(),pl=rid&&PLOTS.find(p=>p.id===rid);
    if(pl){
      const Q=pl.pts.map(p=>[xOf(p[0]),yOf(p[1])]);
      h+=`<path d="${Q.length>2?monoPath(Q):linePath(Q)}" fill="none" stroke="${C.acc2}" stroke-width="2.6" opacity=".85" stroke-linecap="round"/>`;
      Q.forEach(p=>h+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="${C.card}" stroke="${C.acc2}" stroke-width="1.6"/>`);
    }
    if(S.showAuto){
      const A=bl.map((b,i)=>[xOf(b.c),yOf(S.auto[i])]);
      h+=`<path d="${A.length>2?monoPath(A):linePath(A)}" fill="none" stroke="${C.muted}" stroke-width="1.6" stroke-dasharray="5 4" opacity=".8"/>`;
      A.forEach(p=>h+=`<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="${C.muted}" opacity=".8"/>`);
    }
    if(S.synOv&&S.pf&&S.pf.length){
      const ser=synSeries(S.synOv),mx=Math.max(...ser.map(p=>p.v),1e-9),Q=ser.map(p=>[xOf(p.x),yOf(p.v/mx*100)]);
      h+=`<path d="${monoPath(Q)}" fill="none" stroke="${synColor(S.synOv)}" stroke-width="2.2" stroke-dasharray="2 3" opacity=".95"/>`;
    }
    if(P.length){
      if(S.showHeat)h+=`<path d="${stepPath(P,'h',rx)}" fill="none" stroke="${C.heat}" stroke-width="2.2" stroke-dasharray="6 3" opacity=".9" stroke-linejoin="round"/>`;
      if(P[0].x>0)h+=`<line x1="${xOf(0)}" x2="${xOf(P[0].x)}" y1="${yOf(P[0].v)}" y2="${yOf(P[0].v)}" stroke="${C.ink}" stroke-width="1.4" stroke-dasharray="2 4" opacity=".5"/>`;
      P.forEach((p,i)=>{if(p.m.tex!=='murky')return;const nx=i+1<P.length?P[i+1].x:rx;
        h+=`<rect x="${xOf(p.x)}" y="${yOf(clamp(p.v+p.wdt,0,100))}" width="${Math.max(0,xOf(nx)-xOf(p.x))}" height="${yOf(clamp(p.v-p.wdt,0,100))-yOf(clamp(p.v+p.wdt,0,100))}" fill="${p.col}" opacity=".18"/>`;});
      h+=`<path d="${stepPath(P,'v',rx)}" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
      P.forEach(p=>{const sel=S.cur===p.li;
        h+=`<circle cx="${xOf(p.x)}" cy="${yOf(p.v)}" r="${sel?8.5:6.5}" fill="${p.col}" stroke="${sel?C.acc:C.ink}" stroke-width="${sel?3:1.8}"/>`;});
    }
    if(S.readTo!=null)h+=`<line x1="${xOf(rx)}" x2="${xOf(rx)}" y1="${T}" y2="${bot}" stroke="${C.acc}" stroke-width="1.6" stroke-dasharray="3 3"/><text x="${xOf(rx)-4}" y="${T+11}" text-anchor="end" font-size="10.5" fill="${C.acc}">読了</text>`;
    if(S.cur!=null){const cx=xOf(S.cum[S.cur]/totalChars()*110);h+=`<line x1="${cx}" x2="${cx}" y1="${T}" y2="${bot+stripH+10}" stroke="${C.acc}" stroke-width="1.4" opacity=".8"/>`;}
    const sy=stripY();
    bl.forEach((b,i)=>{
      const x0=xOf(b.p0),x1=xOf(b.p1),col=blockColor(P,i),sel=i===S.sel;
      h+=`<rect x="${x0+.5}" y="${sy}" width="${Math.max(1,x1-x0-1)}" height="${stripH}" fill="${col||'url(#hatch)'}" stroke="${sel?C.acc:C.border}" stroke-width="${sel?2.5:1}"/>`;
      if(x1-x0>19)h+=`<text x="${(x0+x1)/2}" y="${sy+stripH/2+4}" text-anchor="middle" font-size="11" font-weight="700" fill="${col?textOn(col):C.muted}">${i+1}</text>`;
    });
    if(!P.length)h+=`<text x="${L+pw/2}" y="${T+ph/2}" text-anchor="middle" font-size="14" fill="${C.muted}">右の「入力」で、感情が動いた段落に色の印をつけると線が出ます</text>`;
  }else{
    h+=`<text x="${L+pw/2}" y="${T+ph/2}" text-anchor="middle" font-size="15" fill="${C.muted}">原稿を開くとここに感情アークが描かれます</text>`;
  }
  svg.innerHTML=h;renderLegend();
}
function renderLegend(){
  const C=themeC(),rid=activeRef(),pl=rid&&PLOTS.find(p=>p.id===rid);
  $('#legend').innerHTML=`<span><i style="border-color:${C.ink}"></i>あなたの印（感情度）</span>`+(Object.values(S.marks).some(m=>m.tex==='murky')?`<span>薄い帯＝にじむ（感じの幅）</span>`:'')+
   (S.showHeat?`<span><i style="border-color:${C.heat};border-top-style:dashed"></i>熱量</span>`:'')+
   (S.showAuto?`<span><i style="border-color:${C.muted};border-top-style:dashed"></i>辞書推定（参考）</span>`:'')+
   (S.synOv?`<span><i style="border-color:${synColor(S.synOv)};border-top-style:dotted"></i>構文：${esc(synLabelById(S.synOv))}（相対）</span>`:'')+
   (pl?`<span><i style="border-color:${C.acc2}"></i>参考：${esc(pl.name)} ${esc(pl.kind)}</span>`:'');
}
function svgPoint(e){const svg=$('#chart'),pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse());}
const posOfX=x=>clamp((x-CH.L)/(CH.W-CH.L-CH.R)*110,0,110);
function lineAtPos(pos){
  const c=pos/110*totalChars();let lo=0,hi=S.lines.length-1;
  while(lo<hi){const mid=(lo+hi+1)>>1;if(S.cum[mid]<=c)lo=mid;else hi=mid-1;}
  return lo;
}
function initChart(){
  const svg=$('#chart'),tip=$('#tip');
  svg.addEventListener('click',e=>{
    if(!S.lines.length)return;const p=svgPoint(e);
    if(p.x<CH.L-2||p.x>CH.W-CH.R+2||p.y<CH.T-2||p.y>CH.H-CH.B+36)return;
    setTab('in');selectLine(lineAtPos(posOfX(p.x)),{scroll:true});
  });
  svg.addEventListener('pointermove',e=>{
    if(!S.lines.length)return;const p=svgPoint(e);
    const inside=p.x>=CH.L&&p.x<=CH.W-CH.R&&p.y>=CH.T&&p.y<=CH.H-CH.B+36;
    const li=inside?lineAtPos(posOfX(p.x)):-1,bi=li>=0?blockIdxOfLine(li):-1;
    if(bi!==S.hover){S.hover=bi;drawChart();}
    li>=0?showTip(e,li):(tip.style.display='none');
  });
  svg.addEventListener('pointerleave',()=>{S.hover=-1;tip.style.display='none';drawChart();});
}
function showTip(e,li){
  const bi=blockIdxOfLine(li),b=S.blocks[bi],tip=$('#tip'),w=$('#chartwrap').getBoundingClientRect();if(!b)return;
  const P=arcPts(),x=S.cum[li]/totalChars()*110,hd=P.length&&x<=readEndX()?heldAt(P,x):null;
  tip.innerHTML=`<b>${bi+1}. ${esc(b.title)}</b>`+(S.dev?`${hd?`効いている印：感情度 ${hd.v}／熱量 ${hd.h}`:'印なし／未読'}（辞書推定 ${S.auto[bi]}）<br>`:'')+`<span class="muted">${esc(S.lines[li].t.trim().slice(0,60))}…</span>`;
  tip.style.display='block';
  let px=e.clientX-w.left+14,py=e.clientY-w.top+14;
  if(px>w.width-300)px=e.clientX-w.left-300;
  tip.style.left=Math.max(0,px)+'px';tip.style.top=py+'px';
}

