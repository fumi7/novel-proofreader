'use strict';
/* ====== 書き出し ====== */
function dl(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
const baseName=()=>(S.name||'novel').replace(/\.[^.]+$/,'');
const csvq=s=>'"'+String(s).replace(/"/g,'""')+'"';
function exportCsv(){
  if(!S.blocks.length)return;
  const P=arcPts(),rows=[['区間','見出し','開始行','終了行','文字数','展開度(開始)','展開度(終了)','感情度(効いている印)','熱量(効いている印)','辞書推定','メモ']];
  S.blocks.forEach((b,i)=>{const o=S.vals[b.start],h=P.length&&b.c<=readEndX()?heldAt(P,b.c):null;
    rows.push([i+1,b.title,b.start+1,b.end,b.len,b.p0.toFixed(1),b.p1.toFixed(1),h?h.v:'',h?h.h:'',S.auto[i],o?o.memo||'':'']);});
  dl(baseName()+'_arc.csv',new Blob(['\uFEFF'+rows.map(r=>r.map(csvq).join(',')).join('\r\n')],{type:'text/csv'}));
}
function exportLearn(){
  if(!S.lines.length)return;
  const P=arcPts(),by=new Map(P.map(p=>[p.li,p])),end=S.readTo!=null?S.readTo:S.lines.length-1;
  const rows=[['行','区間','印(0/1)','色1','色2','強さ(旧)','質感','向き','感情度','熱量','効いている感情度',...S.syn.feats.map(f=>'構文:'+synLabel(f)),'本文']];
  let held=null;
  for(let i=0;i<=end;i++){
    const p=by.get(i);if(p)held=p;
    const m=p&&p.m,p1=m&&palById(m.c1),p2=m&&m.c2&&palById(m.c2);
    rows.push([i+1,blockIdxOfLine(i)+1,p?1:0,p1?p1.name:'',p2?p2.name:'',m&&!m.tex?KLAB[m.k||'std']:'',m&&m.tex?TEXLAB[m.tex]:'',m&&m.d?(m.d==='up'?'上':'下'):'',p?p.v:'',p?p.h:'',held?held.v:'',...S.syn.feats.map(f=>(S.pf[i]&&S.pf[i][f.id])||0),S.lines[i].t.trim()]);
  }
  dl(baseName()+'_learn.csv',new Blob(['\uFEFF'+rows.map(r=>r.map(csvq).join(',')).join('\r\n')],{type:'text/csv'}));
  toast('読了範囲の全段落を書き出しました（印なし＝動かなかった段落）');
}
function exportPng(){
  const svg=$('#chart');S.hover=-1;drawChart();
  const xml=new XMLSerializer().serializeToString(svg).replace('<svg','<svg xmlns="http://www.w3.org/2000/svg" font-family="Yu Gothic UI,Meiryo,sans-serif"');
  const img=new Image();
  img.onload=()=>{const c=document.createElement('canvas');c.width=CH.W*2;c.height=CH.H*2;const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);
    c.toBlob(b=>dl(baseName()+'_arc.png',b),'image/png');};
  img.onerror=()=>toast('PNG書き出しに失敗しました');
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
}

