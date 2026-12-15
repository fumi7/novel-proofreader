'use strict';
/* ====== 要約系 ====== */
const STOPW=new Set(['自分','今日','以外','相手','言葉','気持','様子','表情','一緒','少し','最近','時間','必要','本当','今度','今回','部屋','学校','普通','理由','最後','最初','全て','状況','関係','感情','印象','実際','確か','結局','以前','当然','一応','一番','大事','同じ','全然','絶対','意味','存在','毎日','返事','質問','大丈夫','何故','今更','最早','事情','想像','気分','気配','正直','一度','一人','二人','途中','直前','途端','他人','相当']);
function keywords(){
  const cnt=new Map(),re=/[一-龥々]{2,6}|[ァ-ヶー]{2,10}/g;
  S.blocks.forEach(b=>{let m;while((m=re.exec(b.text))){const w=m[0];if(STOPW.has(w))continue;cnt.set(w,(cnt.get(w)||0)+1);}});
  return [...cnt.entries()].filter(e=>e[1]>=3).sort((a,b)=>b[1]-a[1]||b[0].length-a[0].length).slice(0,24);
}
function excerpts(kw){
  const w=new Map(kw.slice(0,20)),best=[];
  S.blocks.forEach((b,bi)=>{
    let top=null;
    (b.text.match(/[^。！？!?\n]+[。！？!?]*[」』）]*/g)||[]).forEach(s=>{
      const t=s.trim();if(t.length<18||t.length>110)return;
      let sc=0;w.forEach((c,k)=>{if(t.includes(k))sc+=c;});sc/=Math.sqrt(t.length);
      if(!top||sc>top.sc)top={sc,t,bi};
    });
    if(top&&top.sc>0)best.push(top);
  });
  return best.sort((a,b)=>b.sc-a.sc).slice(0,6).sort((a,b)=>a.bi-b.bi);
}
function insight(){
  const P=arcPts();
  if(P.length<3)return '3か所以上に色の印をつけると、構造所見を自動で文章にします。';
  const rx=readEndX(),G=GRID.filter(x=>x<=rx+1e-9);
  if(G.length<4)return '読了範囲がまだ短いので、もう少し読み進めると所見を出せます。';
  const avg=(a,b)=>{const v=G.filter(x=>x>=a&&x<=b).map(x=>heldAt(P,x).v);return v.length?v.reduce((s,x)=>s+x,0)/v.length:heldAt(P,a).v;};
  const s=avg(0,20),e=avg(Math.max(0,rx-20),rx),d=e-s;
  let lo=P[0],hi=P[0];P.forEach(p=>{if(p.v<lo.v)lo=p;if(p.v>hi.v)hi=p;});
  let swings=0,ext=P[0].v,dir=0;
  for(let i=1;i<P.length;i++){const v=P[i].v;
    if(dir>=0&&v>ext){ext=v;dir=1;}else if(dir<=0&&v<ext){ext=v;dir=-1;}
    else if(dir===1&&ext-v>=15){swings++;dir=-1;ext=v;}else if(dir===-1&&v-ext>=15){swings++;dir=1;ext=v;}}
  const bn=p=>{const i=blockIdxOfLine(p.li);return `区間${i+1}「${S.blocks[i].title}」`;};
  let t=(S.readTo!=null?`（読了範囲：展開度0〜${rx.toFixed(0)}）\n`:'')+`序盤の感情度は平均${Math.round(s)}、読了範囲の終わりは${Math.round(e)}。始点より${d>=0?'高い':'低い'}位置（${d>=0?'+':'−'}${Math.abs(Math.round(d))}）です。\n`;
  t+=`最も低い印は${bn(lo)}(${lo.v})、最も高い印は${bn(hi)}(${hi.v})。\n15pt以上の大きな反転は${swings}回。`;
  if(G.length>=4){
    const rows=PLOTS.map(pl=>({pl,...cmp(pl,P,G)})).sort((a,b)=>b.score-a.score);
    t+=`\n比較の目安：${arcConfidence(P,rx).note}。`;
    t+=`\n最も近い参考プロット：${rows[0].pl.name}「${rows[0].pl.kind}」(${Math.round(rows[0].score)})、次点：${rows[1].pl.name}「${rows[1].pl.kind}」(${Math.round(rows[1].score)})。\n※参考プロットは海外ベストセラーの傾向であり、一致するほど良いという意味ではありません。`;
  }
  return t;
}
function toneSummary(){
  const P=arcPts(),rx=readEndX();
  if(!P.length)return '印がまだありません。';
  const nPara=S.readTo!=null?S.readTo+1:S.lines.length;
  let t=`印 ${P.length}か所／読了範囲 ${nPara}段落（${Math.round(P.length/nPara*100)}%）\n`;
  t+=[0,1,2].map(k=>{
    const a=rx*k/3,b=rx*(k+1)/3,cnt={};let n=0;
    P.forEach(p=>{if(p.x>=a&&(p.x<b||(k===2&&p.x<=b))){n++;[[p.m.c1,1],[p.m.c2,.5]].forEach(([c,w])=>{const pl=c&&palById(c);if(!pl)return;pl.tags.forEach(tg=>cnt[tg]=(cnt[tg]||0)+w);});}});
    const top=Object.entries(cnt).sort((x,y)=>y[1]-x[1]).slice(0,4).map(e=>e[0]);
    return `${['序盤','中盤','終盤'][k]}（印${n}）${S.dev?'：'+(top.join('・')||'—'):''}`;
  }).join('\n');
  return t;
}
function promoText(kw){
  if(!S.blocks.length)return '';
  const b0=S.blocks[0],bl=S.blocks[S.blocks.length-1];
  const firstSent=(b0.text.split('\n').find(l=>!HEAD_RE.test(l.trim()))||'').trim().slice(0,70);
  const lastP=bl.text.trim().split('\n').pop().trim().slice(0,70);
  const P=arcPts();let hi=null,lo=null;P.forEach(p=>{if(!hi||p.v>hi.v)hi=p;if(!lo||p.v<lo.v)lo=p;});
  const ex=li=>S.lines.slice(li,li+3).map(l=>l.t.trim()).filter(l=>!HEAD_RE.test(l)).join('').slice(0,70);
  let t=`【キーワード】${kw.slice(0,6).map(k=>k[0]).join('、')}\n【書き出し】${firstSent}…\n【結び】…${lastP}\n`;
  if(hi)t+=`【最も明るい印】感情度${hi.v}（区間${blockIdxOfLine(hi.li)+1}）…${ex(hi.li)}…\n【最も暗い印】感情度${lo.v}（区間${blockIdxOfLine(lo.li)+1}）…${ex(lo.li)}…\n`;
  t+=`【場面一覧】${S.blocks.map((b,i)=>`${i+1}.${b.title}`).join(' / ')}`;
  return t;
}


