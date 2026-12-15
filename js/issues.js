'use strict';
/* ====== 校正チェック ====== */
function computeIssues(){
  const out=[];
  S.blocks.forEach((b,bi)=>{
    b.text.split('\n').forEach(p=>{
      const t=p.trim();if(!t)return;
      const sents=t.match(/[^。！？!?]+[。！？!?]*[」』）]*/g)||[];
      sents.forEach(s=>{if(s.length>90)out.push({b:bi,k:'長文',m:`${s.length}字の長い文`,s:s.slice(0,34)+'…'});});
      if(!/^[「『（]/.test(t)){
        let run=1;
        for(let i=1;i<sents.length;i++){
          const a=sents[i].replace(/[。！？!?」』）]+$/,'').slice(-2),c=sents[i-1].replace(/[。！？!?」』）]+$/,'').slice(-2);
          if(a&&a===c){run++;if(run===4)out.push({b:bi,k:'語尾',m:`同じ語尾「…${a}」が4文連続`,s:sents[i].slice(0,30)+'…'});}else run=1;
        }
      }
      let m;const pr=/[、。]{2,}/g;
      while((m=pr.exec(t)))out.push({b:bi,k:'句読点',m:'句読点の連続',s:t.slice(Math.max(0,m.index-8),m.index+10)});
      const dr=/(?<!…)…(?!…)/g;while((m=dr.exec(t)))out.push({b:bi,k:'記号',m:'「…」が1つだけ（「……」では？）',s:t.slice(Math.max(0,m.index-8),m.index+9)});
      const dd=/(?<!―)―(?!―)/g;while((m=dd.exec(t)))out.push({b:bi,k:'記号',m:'「―」が1つだけ（「――」では？）',s:t.slice(Math.max(0,m.index-8),m.index+9)});
    });
    [['「','」'],['『','』'],['（','）']].forEach(([o,c])=>{
      const no=b.text.split(o).length-1,nc=b.text.split(c).length-1;
      if(no!==nc)out.push({b:bi,k:'括弧',m:`${o}${c} の数が合わない（開き${no}：閉じ${nc}）`,s:'区間全体で確認'});
    });
  });
  VARIANTS.forEach(([a,b])=>{
    const ca=[],cb=[];let na=0,nb=0;
    S.blocks.forEach((bl,i)=>{const x=bl.text.split(a).length-1,y=bl.text.split(b).length-1;if(x){na+=x;ca.push(i);}if(y){nb+=y;cb.push(i);}});
    if(na&&nb)out.push({b:(nb<=na?cb[0]:ca[0]),k:'表記ゆれ',m:`「${a}」${na}回 と 「${b}」${nb}回が混在`,s:`少ない方は区間 ${(nb<=na?cb:ca).slice(0,6).map(x=>x+1).join(',')}`});
  });
  S.issues=out;
}

