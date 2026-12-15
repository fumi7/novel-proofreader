'use strict';
/* ====== 区間タブ ====== */
function updateBlockOptions(){
  const sel=$('#bSel');
  sel.innerHTML=S.blocks.map((b,i)=>{const v=blockVal(i);return `<option value="${i}">${i+1}. ${esc(b.title)}${S.dev?`　［${v==null?'—':v}］`:''}</option>`;}).join('')||'<option>—</option>';
  sel.value=S.sel;
}
function renderEditorStatic(){
  const b=S.blocks[S.sel];
  if(!b){$('#bMeta').textContent='';$('#bMarks').textContent='';$('#btext').innerHTML='<span class="muted">原稿を開いてください</span>';$('#bMemo').value='';$('#bIss').innerHTML='';return;}
  $('#bSel').value=S.sel;
  $('#bMeta').textContent=`区間 ${S.sel+1} / ${S.blocks.length}　・　${b.len.toLocaleString()}字　・　展開度 ${b.p0.toFixed(1)}〜${b.p1.toFixed(1)}`;
  renderBlockMarks();renderBlockText();
  const o=S.vals[b.start];$('#bMemo').value=o?o.memo||'':'';
  const iss=S.issues.filter(x=>x.b===S.sel);
  $('#bIss').innerHTML=iss.length?iss.map(x=>`<div class="iss" style="cursor:default"><span class="tag">${x.k}</span>${esc(x.m)}　<span class="muted">${esc(x.s)}</span></div>`).join(''):'<span class="muted">指摘なし</span>';
}
function renderBlockMarks(){
  const b=S.blocks[S.sel];if(!b)return;
  const P=arcPts().filter(p=>p.li>=b.start&&p.li<b.end);
  $('#bMarks').textContent=!P.length?'この区間にはまだ印がありません':(S.dev?`この区間の印 ${P.length}か所：`+P.map(p=>`段落${p.li-b.start+1} ${palById(p.m.c1)?palById(p.m.c1).name:'?'}${p.m.c2&&palById(p.m.c2)?'＋'+palById(p.m.c2).name:''}(${p.v})`).join(' ／ '):`この区間の印 ${P.length}か所`);
}
/* 区間が占める元原稿の行範囲。次の区間の先頭行の手前まで（直前の空行・区切り線を含む）。
   最後の区間はファイル末尾まで。 */
function blockRowRange(b){
  return {start:S.lines[b.start]?.ri??0,end:S.lines[b.end]?.ri??S.rows.length};
}
function renderBlockText(){
  const b=S.blocks[S.sel];if(!b)return;
  const box=$('#btext');
  if(S.blockEditing&&S.blockEditing.sel!==S.sel)S.blockEditing=null; /* 想定外の移動では未確定を反映せず捨てる */
  if(S.blockEditing){renderBlockEditor();return;}
  const {start,end}=blockRowRange(b);
  const rows=S.rows.slice(start,end);
  /* 最後の区間で末尾が空文字なら、それは最終改行そのもの（空行ではない） */
  if(b.end>=S.lines.length&&rows.length&&rows[rows.length-1]==='')rows.pop();
  box.innerHTML=rows.map(r=>r.trim()
    ?`<div class="brow">${esc(r)}</div>`:'<div class="bblank"></div>').join('')
    +`<div class="row" style="margin-top:6px"><button class="sm" id="bBodyEditBtn" type="button">本文を編集</button><span class="kbd">ダブルクリックでも編集できます（Enterで改行／Ctrl+Enterで反映／Escでキャンセル。空行・行頭/行末スペースはそのまま保持）</span></div>`;
  $('#bBodyEditBtn').onclick=openBlockEditor;
}
function openBlockEditor(){
  const b=S.blocks[S.sel];if(!b)return;
  if(S.editing!=null){guardUncommitted();return;}
  if(S.blockEditing){const t=$('#bBodyEdit');if(t)t.focus();return;}
  const {start,end}=blockRowRange(b);
  S.blockEditing={sel:S.sel,start,end,original:S.rows.slice(start,end).join('\n')};
  renderBlockEditor();
  const ta=$('#bBodyEdit');if(ta){ta.focus();ta.setSelectionRange(0,0);}
}
function renderBlockEditor(){
  const ed=S.blockEditing;if(!ed)return;
  const box=$('#btext'),prev=$('#bBodyEdit');
  const value=prev?prev.value:ed.original; /* 再描画で未確定の入力を消さない */
  box.innerHTML=`<textarea id="bBodyEdit" rows="12" spellcheck="false" aria-label="区間本文"></textarea>
    <div class="row" style="margin-top:6px"><button class="pri sm" id="bBodyApply" type="button">反映（Ctrl+Enter）</button><button class="sm" id="bBodyCancel" type="button">キャンセル（Esc）</button><span class="kbd">Enterで改行して編集を続けられます。反映すると元原稿にも反映されます。</span></div>`;
  const ta=$('#bBodyEdit');ta.value=value;
  $('#bBodyApply').onclick=applyBlockEdit;
  $('#bBodyCancel').onclick=cancelBlockEdit;
  bindEditorKeys(ta,applyBlockEdit,cancelBlockEdit);
}
function cancelBlockEdit(){
  if(!S.blockEditing)return;
  S.blockEditing=null; /* 元原稿には一切触れていないので、プレビューに戻すだけ */
  renderBlockText();
}
/* 区間内の旧段落→新段落の対応付け。共通の前後を除き、残りは同文の行同士を
   順序を保って対応付け（LCS）、同数なら残りは位置同士（書き換えた行）で対応付ける。
   対応が付かない段落の印は落とす（別の段落へ誤って付けないため）。 */
function alignBlockLines(oldTexts,newTexts){
  const map=new Map();let a0=0,b0=0,a1=oldTexts.length,b1=newTexts.length;
  while(a0<a1&&b0<b1&&oldTexts[a0]===newTexts[b0]){map.set(a0,b0);a0++;b0++;}
  while(a1>a0&&b1>b0&&oldTexts[a1-1]===newTexts[b1-1]){a1--;b1--;map.set(a1,b1);}
  const A=oldTexts.slice(a0,a1),B=newTexts.slice(b0,b1);
  if(A.length&&B.length&&A.length*B.length<=4000000){
    const dp=Array.from({length:A.length+1},()=>new Int32Array(B.length+1));
    for(let i=A.length-1;i>=0;i--)for(let j=B.length-1;j>=0;j--)
      dp[i][j]=A[i]===B[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
    let i=0,j=0;
    while(i<A.length&&j<B.length){
      if(A[i]===B[j]){map.set(a0+i,b0+j);i++;j++;}
      else if(dp[i+1][j]>=dp[i][j+1])i++;else j++;
    }
  }
  if(A.length===B.length)for(let k=0;k<A.length;k++)if(!map.has(a0+k))map.set(a0+k,b0+k);
  return map;
}
function applyBlockEdit(){
  const ed=S.blockEditing,b=S.blocks[S.sel],ta=$('#bBodyEdit');
  if(!ed||!b||!ta||ed.sel!==S.sel)return;
  const {start,end}=ed;
  if(S.rows.slice(start,end).join('\n')!==ed.original){
    S.blockEditing=null;renderBlockText();
    toast('編集中に元原稿が変わっていたため、反映しませんでした');return;
  }
  const replacement=ta.value.replace(/\r\n?/g,'\n').split('\n');
  S.blockEditing=null;
  if(replacement.join('\n')===ed.original){renderBlockText();return;}
  const oldCount=S.lines.length,oldStart=b.start,oldEnd=b.end;
  const oldTexts=S.lines.slice(oldStart,oldEnd).map(l=>l.t);
  const newTexts=replacement.filter(x=>x.trim()&&!SEP_RE.test(x.trim()));
  const align=alignBlockLines(oldTexts,newTexts);
  pushUndo();
  /* プレビューだけではなく元原稿データ（S.rows）そのものを書き換える。
     以後の入力画面・「原稿を保存」はこの内容を使う。 */
  S.rows.splice(start,end-start,...replacement);
  const parsedCount=parseRows(S.rows).length,delta=parsedCount-oldCount;
  const mapLine=j=>{
    if(j<oldStart)return j;
    if(j>=oldEnd)return j+delta;
    const n=align.get(j-oldStart);return n==null?null:oldStart+n;
  };
  /* 区間の開始位置とメモは、区間先頭の行が書き換わっても区間そのものに残す */
  const mapAnchor=j=>{
    if(j<oldStart)return j;
    if(j>=oldEnd)return j+delta;
    if(j===oldStart)return Math.min(oldStart,Math.max(0,parsedCount-1));
    return mapLine(j);
  };
  const marks={};Object.keys(S.marks).forEach(k=>{const n=mapLine(+k);if(n!=null&&n<parsedCount)marks[n]=S.marks[k];});S.marks=marks;
  const vals={};Object.keys(S.vals).forEach(k=>{const n=mapAnchor(+k);if(n!=null&&n<parsedCount)vals[n]=S.vals[k];});S.vals=vals;
  const bounds=new Set([0]);S.bounds.forEach(j=>{if(j===0)return;const n=mapAnchor(j);if(n!=null&&n<parsedCount)bounds.add(n);});S.bounds=bounds;
  if(S.readTo!=null){
    const n=mapLine(S.readTo);
    S.readTo=n!=null?n:(newTexts.length?oldStart+Math.min(S.readTo-oldStart,newTexts.length-1):Math.max(0,oldStart-1));
    if(!parsedCount)S.readTo=null;
  }
  rebuildFromRows(Math.min(oldStart,Math.max(0,parsedCount-1)));
  setTab('blk');toast('区間本文を元原稿に反映しました');
}
function initEditor(){
  $('#bPrev').onclick=()=>go(-1);$('#bNext').onclick=()=>go(1);
  $('#btext').addEventListener('dblclick',e=>{if(!e.target.closest('textarea,button'))openBlockEditor();});
  $('#bSel').onchange=e=>{const i=+e.target.value,b=S.blocks[i];if(b&&!selectLine(b.start))e.target.value=S.sel;};
  $('#bMemo').addEventListener('input',e=>{const b=S.blocks[S.sel];if(!b)return;S.vals[b.start]={memo:e.target.value};saveSoon();});
  $('#bToIn').onclick=()=>{const b=S.blocks[S.sel];if(!b)return;setTab('in');selectLine(b.start,{scroll:true});};
}
function go(d){if(!S.blocks.length)return;const i=clamp(S.sel+d,0,S.blocks.length-1);selectLine(S.blocks[i].start);}

