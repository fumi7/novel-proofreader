'use strict';
/* ====== 分割タブ ====== */
function renderSplit(){
  const box=$('#splist');
  $('#spMode').value=S.mode;$('#spTarget').value=S.target;
  if(!S.lines.length){box.innerHTML='';$('#spInfo').textContent='';return;}
  const total=S.cum[S.lines.length];
  $('#spInfo').textContent=`全${total.toLocaleString()}字／${S.lines.length}段落（行）／${S.blocks.length}区間。見出し行として認識：${S.lines.filter(l=>l.head).length}`;
  let h='',k=-1;
  S.lines.forEach((l,i)=>{
    if(S.bounds.has(i)){k++;h+=`<div class="sp-div on" data-i="${i}" data-k="${k}">区間${k+1}　${esc(S.blocks[k]?S.blocks[k].title:'')}</div>`;}
    else h+=`<div class="sp-div" data-i="${i}" title="ここで区切る"></div>`;
    h+=`<div class="sp-ln${l.hard?' h':''}" data-i="${i}" title="${esc(l.t.trim())}">${esc(l.t.trim().slice(0,90))}<small>${l.t.length}</small></div>`;
  });
  box.innerHTML=h;renderSplitLabels();renderSplitCur();
}
function renderSplitLabels(){
  const P=arcPts();
  $$('#splist .sp-div.on').forEach(d=>{const k=+d.dataset.k,c=blockColor(P,k);d.style.background=c||'var(--border)';d.style.color=c?textOn(c):'var(--ink)';});
}
function renderSplitCur(){
  const b=S.blocks[S.sel];$$('#splist .sp-ln').forEach(el=>{const i=+el.dataset.i;el.classList.toggle('cur',!!b&&i>=b.start&&i<b.end);});
}
function initSplit(){
  $('#splist').addEventListener('click',e=>{
    const d=e.target.closest('.sp-div'),l=e.target.closest('.sp-ln');
    if(d&&guardUncommitted())return;
    if(d){
      const i=+d.dataset.i;if(i===0)return;
      const nb=new Set(S.bounds);nb.has(i)?nb.delete(i):nb.add(i);
      S.mode='manual';applyBounds(nb);refreshAll();saveSoon();
    }else if(l){setTab('in');selectLine(+l.dataset.i,{scroll:true});}
  });
  const reflow=()=>{if(guardUncommitted()){renderSplit();return;}S.target=clamp(+$('#spTarget').value||12,3,60);applyBounds(autoBounds(S.mode,S.target));refreshAll();saveSoon();};
  $('#spMode').onchange=()=>{
    const m=$('#spMode').value;
    if(m==='manual'){$('#spMode').value=S.mode;return;}
    if(S.mode==='manual'&&!confirm('手動で編集した区切りは破棄されます。続けますか？')){$('#spMode').value=S.mode;return;}
    S.mode=m;reflow();
  };
  $('#spTarget').onchange=()=>{
    if(S.mode==='manual'){S.target=clamp(+$('#spTarget').value||12,3,60);return;}
    reflow();
  };
}

