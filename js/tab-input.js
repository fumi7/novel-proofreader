'use strict';
/* ====== 入力タブ（段落リスト／パレット） ====== */
function dotLabel(p){
  return S.dev?`<i class="dot" style="background:${p.color}"></i>${esc(p.name)}<small>${Math.round(colVal(p.id,'val'))}</small>`:`<i class="dot" style="background:${p.color}"></i>`;
}
function renderPalBar(){
  $('#palbar').innerHTML=S.pal.map((p,i)=>`<button class="pb${S.dev?'':' pc'}" data-id="${p.id}"${S.dev?` title="${esc(p.tags.join('・'))}　感情度${Math.round(colVal(p.id,'val'))} 熱量${Math.round(colVal(p.id,'heat'))}"`:''} style="--c:${p.color}">${dotLabel(p)}</button>`).join('');
}
function renderInput(){
  const box=$('#inlist');ROWS=[];S.editing=null;
  if(!S.lines.length){box.innerHTML='<div class="muted" style="padding:14px;line-height:1.9">使い方：<br>1. 上の「Dropboxから開く」または「端末から開く」で原稿を読み込む（ドラッグ＆ドロップも可）<br>2. 感情が動いた段落をタップして選ぶ<br>3. 上の色をタップして印をつける（続けて別の色で2色ミックス）<br>印をつけた段落から次の印まで、同じ感情が続く扱いになります。</div>';return;}
  /* 空行は1行ごとに1行分の高さで出す（固定マージンへの置き換えはしない）。
     区切り線の行は空行ではないので、行としてそのまま出す。 */
  const gapHtml=rows=>rows.map(r=>(r.trim()&&SEP_RE.test(r.trim()))
    ?`<div class="sep-row">${esc(r)}</div>`:'<div class="blank-row"></div>').join('');
  let h='',k=-1,prevRi=-1;
  S.lines.forEach((l,i)=>{
    h+=gapHtml(S.rows.slice(prevRi+1,l.ri));
    if(S.bounds.has(i)){k++;h+=`<div class="bh" data-i="${i}">区間${k+1}　${esc(S.blocks[k]?S.blocks[k].title:'')}</div>`;}
    h+=`<div class="pr${l.head?' hd':''}" data-i="${i}"><div class="gut"><span class="sw"></span></div><div class="pt">${lineHtml(l)}</div></div>`;
    prevRi=l.ri;
  });
  /* 末尾の空文字1件は最終改行そのもの（空行ではない）ので数えない */
  const tail=S.rows.slice(prevRi+1);
  if(tail.length&&tail[tail.length-1]==='')tail.pop();
  h+=gapHtml(tail);
  box.innerHTML=h;
  box.querySelectorAll('.pr').forEach(r=>ROWS[+r.dataset.i]=r);
  paintAll();
}
function paintAll(){
  if(!ROWS.length)return;
  const P=arcPts(),byLine=new Map(P.map(p=>[p.li,p])),rt=S.readTo;let held=null;
  for(let i=0;i<ROWS.length;i++){
    const r=ROWS[i];if(!r)continue;
    const p=byLine.get(i);if(p)held=p;
    const unread=rt!=null&&i>rt;
    r.classList.toggle('readend',rt===i);r.classList.toggle('cur',S.cur===i);
    r.style.borderLeftColor=held&&!unread?rgba(held.col,.6):'transparent';
    const sw=r.firstChild.firstChild;
    if(p){
      const m=p.m,p1=palById(m.c1),p2=m.c2&&palById(m.c2);
      sw.style.display='flex';
      sw.style.background=p2?`linear-gradient(135deg,${p1?p1.color:'#999'} 50%,${p2.color} 50%)`:(p1?p1.color:'#999');
      sw.style.color=textOn(p.col);sw.dataset.k=m.k||'std';
      sw.style.clipPath=m.tex==='rough'?'polygon(50% 0,65% 20%,92% 10%,85% 38%,100% 55%,82% 68%,90% 95%,62% 85%,48% 100%,35% 84%,10% 96%,16% 66%,0 50%,15% 36%,8% 12%,36% 20%)':'none';
      sw.style.filter=m.tex==='murky'?'blur(1.6px)':'none';
      sw.style.opacity=m.tex==='murky'?.72:1;
      sw.style.borderRadius=m.tex==='rough'?'0':'58% 42% 55% 45%/50% 58% 42% 50%';
      sw.textContent=(S.dev?p.v+(m.k==='weak'?'−':m.k==='strong'?'＋':''):'')+(m.d==='up'?'▲':m.d==='down'?'▼':'');
    }else sw.style.display='none';
  }
}
function updateInfo(){
  const el=$('#inInfo');
  $('#offLab').innerHTML=S.offset?`基準補正 ${S.offset>0?'−':'＋'}${Math.abs(S.offset)} <button class="sm" id="offReset">解除</button>`:'';
  const ob=$('#offReset');if(ob)ob.onclick=()=>{S.offset=0;saveSoon();refreshMarks();};
  if(S.cur==null||!S.lines.length){el.textContent='段落をタップして選んでください（色を続けて2回タップすると2色ミックス）';$$('.tbtn').forEach(b=>b.classList.remove('on'));return;}
  const li=S.cur,m=S.marks[li],P=arcPts();
  let t=`段落 ${li+1}/${S.lines.length} ・ 区間${S.sel+1}`;
  if(m){
    if(S.dev){const p1=palById(m.c1),p2=m.c2&&palById(m.c2);t+=` ・ 印：${p1?p1.name:'?'}${p2?'＋'+p2.name:''}（${m.tex?TEXLAB[m.tex]:KLAB[m.k||'std']+'（旧）'}${m.d==='up'?'・向き▲':m.d==='down'?'・向き▼':''}） 感情度${markVal(m,'val')} 熱量${markVal(m,'heat')}`;}
    else t+=` ・ 印あり（${m.c2?'2色':'1色'}${m.d==='up'?'・向き▲':m.d==='down'?'・向き▼':''}）`;
    if(S.press===1)t+='　→ 続けて別の色で2色ミックス';
  }else{
    const h=heldBefore(P,li);
    t+=' ・ 印なし'+(S.dev&&h?`（直前の印が続く：感情度${h.v}）`:'');
  }
  el.textContent=t;
  $$('.tbtn').forEach(b=>b.classList.toggle('on',!!m&&m.tex===b.dataset.tex));
  $$('.dbtn').forEach(b=>b.classList.toggle('on',!!m&&(m.d||'auto')===b.dataset.d));
}
function ensureVisible(li){
  const L=$('#inlist'),r=ROWS[li];if(!r)return;
  if(r.offsetTop<L.scrollTop+30)L.scrollTop=r.offsetTop-60;
  else if(r.offsetTop+r.offsetHeight>L.scrollTop+L.clientHeight-30)L.scrollTop=r.offsetTop+r.offsetHeight-L.clientHeight+60;
}
function scrollToCur(){const L=$('#inlist');if(S.cur!=null&&ROWS[S.cur])L.scrollTop=Math.max(0,ROWS[S.cur].offsetTop-L.clientHeight/3);}
function selectLine(li,opt={}){
  if(!S.lines.length)return false;li=clamp(li,0,S.lines.length-1);
  /* 未確定の編集がある間は、別の段落・別の区間へ移らない（未確定内容を反映も破棄もしない） */
  if(S.editing!=null&&li!==S.editing){guardUncommitted();return false;}
  if(S.blockEditing&&blockIdxOfLine(li)!==S.blockEditing.sel){guardUncommitted();const bs=$('#bSel');if(bs)bs.value=S.sel;return false;}
  const old=S.cur;if(li!==old)S.press=0;S.cur=li;
  if(old!=null&&ROWS[old])ROWS[old].classList.remove('cur');
  if(ROWS[li])ROWS[li].classList.add('cur');
  const bi=blockIdxOfLine(li),changed=bi!==S.sel;S.sel=bi;
  if(opt.scroll&&S.tab==='in')scrollToCur();
  updateInfo();drawChart();
  if(changed){renderEditorStatic();updateBlockOptions();renderSplitCur();}
  return true;
}
function applyColor(cid){
  if(S.cur==null){toast('先に段落をタップして選んでください');return;}
  const li=S.cur,m=S.marks[li];
  const now=Date.now();
  if(S.press===1&&m&&m.c1!==cid&&!m.c2&&now-(S.pressT||0)<3000){m.c2=cid;S.press=2;}
  else{S.marks[li]=Object.assign({k:'std'},m||{tex:'clear'},{c1:cid,c2:null});S.press=1;}
  S.pressT=now;
  if(S.readTo!=null&&li>S.readTo)S.readTo=li;
  saveSoon();refreshMarks();
}
function setTexture(tex){
  const m=S.marks[S.cur];if(!m){toast('先に色の印をつけてください');return;}
  m.tex=tex;m.k='std';saveSoon();refreshMarks(); // 旧・弱強はここで質感へ置き換える
}
function setDirection(d){const m=S.marks[S.cur];if(!m){toast('先に色の印をつけてください');return;}if(d==='auto')delete m.d;else m.d=d;saveSoon();refreshMarks();}
function clearMark(){if(S.cur==null||!S.marks[S.cur])return;delete S.marks[S.cur];S.press=0;saveSoon();refreshMarks();}
function setReadTo(){if(S.cur==null){toast('段落を選んでください');return;}S.readTo=S.cur;saveSoon();refreshMarks();toast('ここまで読んだ、として記録しました');}
function jumpMark(d){
  const ls=Object.keys(S.marks).map(Number).sort((a,b)=>a-b),c=S.cur==null?-1:S.cur;let t=null;
  if(d>0)t=ls.find(x=>x>c);else for(const x of ls)if(x<c)t=x;
  if(t==null){toast(d>0?'これより後に印はありません':'これより前に印はありません');return;}
  selectLine(t,{scroll:true});
}
function applyView(){
  const r=document.documentElement.style,v=S.view;
  r.setProperty('--fs',v.fs+'px');r.setProperty('--lh',v.lh);r.setProperty('--tw',v.tw);
  document.body.classList.toggle('wide',!!v.wide);
}
function setView(o){
  Object.assign(S.view,o);S.view.fs=clamp(S.view.fs,13,28);
  try{localStorage.setItem('nas:view',JSON.stringify(S.view));}catch(e){}
  applyView();
}
let scT=null;
function onListScroll(){
  clearTimeout(scT);
  scT=setTimeout(()=>{
    const L=$('#inlist');if(!ROWS.length)return;let lo=0,hi=ROWS.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(ROWS[mid]&&ROWS[mid].offsetTop<L.scrollTop+4)lo=mid+1;else hi=mid;}
    S.top=lo;saveSoon();
  },300);
}
function initInput(){
  const mobile=matchMedia('(max-width:980px)').matches;
  const menuPref=localStorage.getItem('nas:menuHidden');
  document.body.classList.toggle('menu-hidden',menuPref==null?mobile:menuPref==='1');
  document.body.classList.toggle('dock-hidden',localStorage.getItem('nas:dockHidden')==='1');
  const syncMenuButtons=()=>{
    $('#btnInputMenu').textContent=document.body.classList.contains('menu-hidden')?'メニューを出す':'メニューを隠す';
    $('#btnDockToggle').textContent=document.body.classList.contains('dock-hidden')?'色パレットを出す':'色パレットを隠す';
  };
  $('#btnInputMenu').onclick=()=>{
    document.body.classList.toggle('menu-hidden');
    localStorage.setItem('nas:menuHidden',document.body.classList.contains('menu-hidden')?'1':'0');
    syncMenuButtons();
  };
  const toggleDock=()=>{
    document.body.classList.toggle('dock-hidden');
    localStorage.setItem('nas:dockHidden',document.body.classList.contains('dock-hidden')?'1':'0');
    syncMenuButtons();
  };
  $('#btnDockToggle').onclick=toggleDock;
  $('#btnShowDock').onclick=toggleDock;
  $('#vClose').onclick=()=>{const d=$('.vset');if(d)d.removeAttribute('open');};
  syncMenuButtons();
  $('#palbar').addEventListener('click',e=>{const b=e.target.closest('.pb');if(b)applyColor(b.dataset.id);});
  $('#inlist').addEventListener('click',e=>{
    const r=e.target.closest('.pr'),h=e.target.closest('.bh');
    if(S.editing!=null&&((r&&+r.dataset.i!==S.editing)||(!r&&h))){toast('編集中です。「反映」か「キャンセル」を押してください');return;}
    if(r){if(S.editing!=null)return;selectLine(+r.dataset.i);}else if(h)selectLine(+h.dataset.i);
  });
  $('#inlist').addEventListener('scroll',onListScroll);
  $$('.tbtn').forEach(b=>b.onclick=()=>setTexture(b.dataset.tex));
  $$('.dbtn').forEach(b=>b.onclick=()=>setDirection(b.dataset.d));
  $('#bClearMark').onclick=clearMark;$('#bReadTo').onclick=setReadTo;
  $('#bReadClr').onclick=()=>{S.readTo=null;saveSoon();refreshMarks();};
  $('#mPrev').onclick=()=>jumpMark(-1);$('#mNext').onclick=()=>jumpMark(1);
  $('#vFsM').onclick=()=>setView({fs:S.view.fs-1});$('#vFsP').onclick=()=>setView({fs:S.view.fs+1});
  $('#vLh').onclick=()=>{const a=[1.8,2,2.3];setView({lh:a[(Math.max(0,a.indexOf(S.view.lh))+1)%3]});};
  $('#vW').onclick=()=>{const a=['30em','38em','50em'];setView({tw:a[(Math.max(0,a.indexOf(S.view.tw))+1)%3]});};
  $('#vWide').onclick=()=>setView({wide:!S.view.wide});
}

