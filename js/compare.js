'use strict';
/* ====== 比較パネル ====== */
function spark(pl,P,G){
  const W=116,H=38,X=v=>v/110*W,Y=v=>H-2-(v/100)*(H-4),C=themeC();
  const V=GRID.map(x=>[X(x),Y(sampleLinear(pl.pts,x))]);
  const U=P&&P.length?G.map(x=>[X(x),Y(heldAt(P,x).v)]):[];
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${linePath(U)}" fill="none" stroke="${C.muted}" stroke-width="1.6" opacity=".8"/><path d="${linePath(V)}" fill="none" stroke="${C.acc2}" stroke-width="2"/></svg>`;
}
function arcConfidence(P,rx){
  // スコア自体は変えず、印の少なさによる不安定さだけを明示する。
  const span=P.length?P[P.length-1].x:0;
  const level=(P.length>=12&&span>=80)?'高':(P.length>=6&&span>=40)?'中':'低';
  return {level,note:`印${P.length}か所／読了範囲0〜${Math.round(rx)}／目安の信頼度：${level}`+(level==='低'?'（印が少ない間は順位が大きく動きます）':'')};
}
function renderRank(){
  const box=$('#rank'),pd=$('#pdet'),P=arcPts(),rx=readEndX(),G=GRID.filter(x=>x<=rx+1e-9);
  if(P.length<3||G.length<4){
    S.rankTop=null;
    box.innerHTML=`<p class="muted" style="margin:4px 0">3か所以上に色の印をつけると、8つのプロットとの近さを出します（読了範囲が全体の1割ほど以上必要）。<br>参考プロットは、上の選択で記録前でも重ねて眺められます。</p>`+
      PLOTS.map(pl=>`<div class="rk${activeRef()===pl.id?' on':''}" data-id="${pl.id}"><div>${spark(pl,[],G)}</div><div><div class="nm">${esc(pl.name)}</div><div class="sub">${esc(pl.kind)}</div></div><div></div></div>`).join('');
  }else{
    const rows=PLOTS.map(pl=>({pl,...cmp(pl,P,G)})).sort((a,b)=>b.score-a.score);
    S.rankTop=rows[0].pl.id;
    box.innerHTML=`<div class="kbd" style="margin-bottom:4px">${arcConfidence(P,rx).note}</div>`+rows.map(r=>`<div class="rk${activeRef()===r.pl.id?' on':''}" data-id="${r.pl.id}"><div>${spark(r.pl,P,G)}</div>
      <div><div class="nm">${esc(r.pl.name)}　${esc(r.pl.kind)}</div><div class="sub">形 ${Math.round(r.shape)} ／ 水準 ${Math.round(r.level)}</div></div>
      <div class="sc">${Math.round(r.score)}</div></div>`).join('');
  }
  const rid=activeRef(),pl=rid&&PLOTS.find(p=>p.id===rid);
  if(pl){
    pd.style.display='block';
    pd.innerHTML=`<p><b>${esc(pl.name)}　${esc(pl.kind)}</b></p>`+pl.desc.map(d=>`<p>${esc(d)}</p>`).join('')+
      (pl.ex.length?`<p class="muted" style="font-size:12px">作例（元メモのまま）：${pl.ex.map(esc).join(' ／ ')}</p>`:'');
  }else pd.style.display='none';
}

