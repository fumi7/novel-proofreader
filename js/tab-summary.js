'use strict';
/* ====== まとめタブ ====== */
function renderSummary(){
  $('#sInsight').textContent=insight();
  $('#sTone').textContent=toneSummary();
  const kw=keywords();
  $('#sKw').innerHTML=kw.length?kw.map(([w,c])=>`<span class="chip">${esc(w)} ${c}</span>`).join(''):'<span class="muted">—</span>';
  const ex=excerpts(kw);
  $('#sExc').textContent=ex.length?ex.map(x=>`［区間${x.bi+1}］${x.t}`).join('\n'):'—';
  $('#sPromo').textContent=promoText(kw)||'—';
  const iss=S.issues;
  $('#sIss').innerHTML=iss.length?iss.slice(0,300).map(x=>`<div class="iss" data-b="${x.b}"><span class="tag">${x.k}</span>区間${x.b+1}：${esc(x.m)}　<span class="muted">${esc(x.s)}</span></div>`).join('')+(iss.length>300?`<div class="muted">…ほか${iss.length-300}件</div>`:''):'<span class="muted">指摘なし</span>';
}
function initSummary(){
  $('#sIss').addEventListener('click',e=>{const d=e.target.closest('.iss');if(!d||d.dataset.b==null)return;const b=S.blocks[+d.dataset.b];if(!b)return;setTab('blk');selectLine(b.start);});
  $('#xCsv').onclick=exportCsv;$('#xPng').onclick=exportPng;$('#xLearn').onclick=exportLearn;
  $('#xClear').onclick=()=>{if(!Object.keys(S.marks).length||!confirm('色の印をすべて消します（メモは残ります）。よろしいですか？'))return;
    S.marks={};S.readTo=null;saveSoon();refreshMarks();};
  $('#xCopy').onclick=()=>{navigator.clipboard?navigator.clipboard.writeText($('#sPromo').textContent).then(()=>toast('コピーしました')):toast('コピーに対応していないブラウザです');};
  $('#dictTxt').value=localStorage.getItem('nas:dict')||DEFAULT_DICT;
  $('#dictApply').onclick=()=>{const t=$('#dictTxt').value;try{localStorage.setItem('nas:dict',t);}catch(e){}DICT=buildDict(t);computeAuto();refreshMarks();renderBlockText();toast('辞書を適用しました');};
  $('#dictReset').onclick=()=>{$('#dictTxt').value=DEFAULT_DICT;$('#dictApply').click();};
}
function setTab(t){
  S.tab=t;document.body.classList.toggle('doc-mode',t==='doc');$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  $$('.tabpane').forEach(p=>p.classList.toggle('on',p.id==='tab-'+t));
  if(t==='sum')renderSummary();
  if(t==='syn')renderSyn();
  if(t==='in')scrollToCur();
  if(t==='dev'||t==='cal')renderPalTable();
}

