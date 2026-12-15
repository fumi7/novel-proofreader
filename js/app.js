'use strict';
/* ====== 初期化 ====== */
function init(){
  try{DICT=buildDict(localStorage.getItem('nas:dict')||DEFAULT_DICT);}catch(e){DICT=buildDict(DEFAULT_DICT);}
  loadGlobals();
  $('#oRef').innerHTML='<option value="auto">自動（最も近い）</option><option value="none">なし</option>'+PLOTS.map(p=>`<option value="${p.id}">${esc(p.name)} ${esc(p.kind)}</option>`).join('');
  applyView();document.body.classList.toggle('dev',S.dev);$('#oDev').checked=S.dev;
  setTab('doc');
  initChart();initInput();initEditor();initEdit();initSplit();initSummary();initPalette();initSyn();initDropbox();
  $('#oDev').onchange=e=>{
    S.dev=e.target.checked;try{localStorage.setItem('nas:dev',S.dev?'1':'');}catch(er){}
    document.body.classList.toggle('dev',S.dev);if(!S.dev&&S.tab==='dev')setTab('in');
    renderPalBar();paintAll();updateInfo();renderBlockMarks();updateBlockOptions();renderPalTable();if(CAL)renderCal();if(S.tab==='sum')renderSummary();
  };
  $$('.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
  $('#oAuto').onchange=e=>{S.showAuto=e.target.checked;drawChart();saveSoon();};
  $('#oHeat').onchange=e=>{S.showHeat=e.target.checked;drawChart();saveSoon();};
  $('#oShape').onchange=e=>{S.shapeOnly=e.target.checked;renderRank();drawChart();saveSoon();};
  $('#oRef').onchange=e=>{S.ref=e.target.value;renderRank();drawChart();saveSoon();};
  $('#rank').addEventListener('click',e=>{const r=e.target.closest('.rk');if(!r)return;S.ref=r.dataset.id;$('#oRef').value=S.ref;renderRank();drawChart();saveSoon();});
  $('#btnOpen').onclick=async()=>{
    if(!(await confirmSwitch()))return;
    if(window.showOpenFilePicker){
      try{const [h]=await showOpenFilePicker({types:[{description:'テキスト',accept:{'text/plain':['.txt','.text','.md']}}]});const f=await h.getFile();loadText(f.name,decode(await f.arrayBuffer()),{fh:h,mod:f.lastModified});}
      catch(e){if(e&&e.name!=='AbortError')$('#fileTxt').click();}
    }else $('#fileTxt').click();
  };
  $('#fileTxt').onchange=async e=>{const f=e.target.files[0];if(!f)return;loadText(f.name,decode(await f.arrayBuffer()));e.target.value='';};
  $('#btnFindNext').onclick=()=>{
    const q=$('#searchText').value;if(!q||!S.lines.length)return;
    for(let n=0;n<S.lines.length;n++){
      const i=(S.searchFrom+n)%S.lines.length;
      if(S.lines[i].t.includes(q)){S.searchFrom=i+1;setTab('in');selectLine(i,{scroll:true});ensureVisible(i);return;}
    }
    toast('見つかりませんでした');
  };
  $('#searchText').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#btnFindNext').click();}});
  $('#btnSaveS').onclick=saveSession;$('#btnLoadS').onclick=()=>$('#fileSes').click();
  $('#fileSes').onchange=async e=>{const f=e.target.files[0];if(!f)return;loadSession(await f.text());e.target.value='';};
  let dc=0;
  addEventListener('dragenter',e=>{e.preventDefault();dc++;$('#drop').style.display='flex';});
  addEventListener('dragleave',e=>{dc--;if(dc<=0){dc=0;$('#drop').style.display='none';}});
  addEventListener('dragover',e=>e.preventDefault());
  addEventListener('drop',async e=>{e.preventDefault();dc=0;$('#drop').style.display='none';const it=e.dataTransfer.items&&e.dataTransfer.items[0];let fh=null;
    try{if(it&&it.getAsFileSystemHandle){const h=await it.getAsFileSystemHandle();if(h&&h.kind==='file')fh=h;}}catch(er){}
    const f=fh?await fh.getFile():e.dataTransfer.files[0];
    if(f&&await confirmSwitch())loadText(f.name,decode(await f.arrayBuffer()),{fh,mod:f.lastModified});});
  addEventListener('keydown',e=>{
    const t=e.target.tagName;if(['INPUT','TEXTAREA','SELECT'].includes(t))return;
    if(e.ctrlKey||e.metaKey||e.altKey||!S.lines.length)return;
    if(S.tab==='in'){
      if(e.key==='['){jumpMark(-1);return;}
      if(e.key===']'){jumpMark(1);return;}
      if(e.key==='ArrowDown'||e.key==='j'){selectLine((S.cur==null?-1:S.cur)+1);ensureVisible(S.cur);e.preventDefault();return;}
      if(e.key==='ArrowUp'||e.key==='k'){selectLine((S.cur==null?1:S.cur)-1);ensureVisible(S.cur);e.preventDefault();return;}
      const dm=/^Digit(\d)$/.exec(e.code);
      if(dm){const p=S.pal[(+dm[1]+9)%10];if(p)applyColor(p.id);e.preventDefault();return;}
      if(e.key==='Delete'||e.key==='Backspace'){clearMark();e.preventDefault();return;}
      if(e.key==='r'||e.key==='R'){setReadTo();return;}
      if(e.key==='u'||e.key==='U'){setDirection('up');return;}
      if(e.key==='d'||e.key==='D'){setDirection('down');return;}
      if(e.key==='a'||e.key==='A'){setDirection('auto');return;}
    }else if(S.tab==='blk'){
      if(e.key==='ArrowLeft'){go(-1);e.preventDefault();}else if(e.key==='ArrowRight'){go(1);e.preventDefault();}
    }
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{drawChart();renderRank();});
  syncOpts();refreshAll();
}
/* ====== Firefoxの戻る操作 ======
   Firefoxだけ、履歴に確認用の項目を1件置く。戻る操作でその項目が外れたら終了確認を出し、
   キャンセルなら項目を置き直して留まる（履歴は増え続けない）。OKならもう1回戻って終了する。
   他のブラウザでは何もしない（通常の戻る動作のまま）。 */
function initFirefoxBackGuard(){
  if(!/(?:Firefox|FxiOS)\//.test(navigator.userAgent))return;
  const pushGuard=()=>{try{history.pushState({__exitGuard:1},'',location.href);}catch(e){}};
  if(!(history.state&&history.state.__exitGuard))pushGuard();
  addEventListener('popstate',e=>{
    if(window.__exitConfirmed)return;
    if(e.state&&e.state.__exitGuard)return; /* 進む操作で確認用項目に戻った場合 */
    if(confirm('このページを終了しますか？')){
      window.__exitConfirmed=true; /* 未保存確認（beforeunload）を二重に出さない */
      history.back();
      /* 戻り先が無い等でこのページに残った場合だけ、タブを閉じる／確認用項目を戻す */
      setTimeout(()=>{try{window.close();}catch(err){}},300);
      setTimeout(()=>{
        if(window.__exitConfirmed){window.__exitConfirmed=false;pushGuard();}
      },2000);
    }else{
      pushGuard();
    }
  });
}
init();
/* Dropbox認証の戻り処理（history.replaceState）で確認用項目を消さないよう、その後に置く */
handleAuthReturn().catch(()=>{}).then(()=>{initFirefoxBackGuard();restoreLastDropbox();});
