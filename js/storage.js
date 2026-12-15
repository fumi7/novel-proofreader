'use strict';
/* ====== 保存・復元 ====== */
function stateObj(){return {v:2,name:S.name,len:S.raw.length,nLines:S.lines.length,mode:S.mode,target:S.target,bounds:[...S.bounds],marks:S.marks,readTo:S.readTo,offset:S.offset,top:S.top,memos:S.vals,ref:S.ref,showAuto:S.showAuto,showHeat:S.showHeat,shapeOnly:S.shapeOnly,synOv:S.synOv};}
const legacyDocKey=()=>'nas2:doc:'+S.name+':'+S.raw.length;
const docKey=()=>'nas2:doc:'+(S.dbPath||S.name)+':'+hashStr(S.raw); // 同名・同文字数の別原稿への誤復元を避ける
let saveT=null,storageWarned=false;
function warnStorage(){if(storageWarned)return;storageWarned=true;toast('ブラウザ内に自動保存できませんでした。「記録を保存(JSON)」で控えを取ってください');}
function saveSoon(){
  clearTimeout(saveT);
  saveT=setTimeout(()=>{if(!S.lines.length)return;try{localStorage.setItem(docKey(),JSON.stringify(stateObj()));}catch(e){warnStorage();}},400);
  scheduleSidecarSave();
}
function restore(o){
  S.mode=o.mode||'auto';S.target=o.target||12;S.ref=o.ref||'auto';S.showAuto=o.showAuto!==false;S.showHeat=!!o.showHeat;S.shapeOnly=!!o.shapeOnly;
  S.bounds=new Set(o.bounds||[0]);S.vals=o.memos||{};
  if(o.v===2){S.marks=o.marks||{};S.readTo=o.readTo==null?null:o.readTo;S.offset=o.offset||0;S.top=o.top==null?null:o.top;}
  else{S.marks={};S.readTo=null;S.offset=0;S.top=null;}
  S.synOv=o.synOv||'';computeBlocks();S.cur=null;S.sel=0;syncOpts();
}
function syncOpts(){if($('#oSyn')){renderSynSelect();}$('#oAuto').checked=S.showAuto;$('#oHeat').checked=S.showHeat;$('#oShape').checked=S.shapeOnly;$('#oRef').value=S.ref;}
const hashStr=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)+':'+s.length;};
const workKey=()=>'nas2:work:'+(S.dbPath||S.name);
function saveWork(){try{localStorage.setItem(workKey(),JSON.stringify({base:S.base,rows:S.rows,eol:S.eol,ts:Date.now()}));}catch(e){warnStorage();}}
function clearWork(){try{localStorage.removeItem(workKey());}catch(e){}}
function loadText(name,raw,meta){
  meta=meta||{};
  S.name=name;S.base=hashStr(raw);S.rows=splitRows(raw);S.eol=/\r\n/.test(raw)?'\r\n':'\n';
  S.bom=DEC.bom;S.enc=DEC.enc;S.encOk=false;S.fh=meta.fh||null;S.fileMod=meta.mod||0;S.dirty=false;S.undo=[];S.editing=null;
  S.dbPath=meta.dropboxPath||'';S.dbRev=meta.dropboxRev||'';
  S.sidecarPath=S.dbPath?S.dbPath+'.marks.json':'';S.sidecarRev='';S.sidecarReady=false;
  S.sidecarDirty=false;S.sidecarSaving=false;S.sidecarBlocked=false;S.sidecarCore='';clearTimeout(S.sidecarTimer);
  S.searchFrom=0;refreshDbUi();
  let w=null;try{w=JSON.parse(localStorage.getItem(workKey())||'null');}catch(e){}
  if(w&&w.base===S.base&&Array.isArray(w.rows)&&w.rows.join('\n')!==S.rows.join('\n')&&confirm('前回の未保存の修正が残っています。復元しますか？（キャンセルで、読み込んだファイルをそのまま使います）')){S.rows=w.rows;S.dirty=true;}
  raw=S.rows.join(S.eol);
  S.raw=raw;S.lines=parseRows(S.rows);buildCum();computeSyn();updateDirty();
  $('#fname').textContent=`${name}　（${raw.length.toLocaleString()}字）${S.dbPath?'　'+S.dbPath:''}`;
  $('#docFileName').textContent=$('#fname').textContent;
  let saved=null;try{saved=JSON.parse(localStorage.getItem(docKey())||localStorage.getItem(legacyDocKey())||'null');}catch(e){}
  if(saved&&saved.nLines===S.lines.length){restore(saved);saveSoon();toast('前回の記録を復元しました');}
  else{S.vals={};S.marks={};S.readTo=null;S.offset=0;S.top=null;S.mode='auto';S.bounds=autoBounds('auto',S.target);computeBlocks();S.cur=null;S.sel=0;}
  refreshAll();
  if(S.lines.length&&S.top!=null&&ROWS[S.top])$('#inlist').scrollTop=ROWS[S.top].offsetTop;
  setTab('in');
  if(S.lines.length&&S.blocks.length<2)toast('見出しが無いので均等分割を試してください（分割タブ）');
}
function saveSession(){
  if(!S.lines.length){toast('先に原稿を開いてください');return;}
  dl(baseName()+'_arc.json',new Blob([JSON.stringify(Object.assign(stateObj(),{pal:S.pal,cal:S.cal}),null,1)],{type:'application/json'}));
}
function loadSession(txt){
  if(guardUncommitted())return;
  if(!S.lines.length){toast('先に原稿を開いてください');return;}
  try{const o=JSON.parse(txt);
    if(o.kind==='novel-proofreader-marks'){applySidecar(o);saveSoon();toast('色・記録ファイルを読み込みました');return;}
    if(o.nLines!==S.lines.length&&!confirm('保存時と原稿の段落数が違います（'+o.nLines+' → '+S.lines.length+'）。印の位置がずれる可能性があります。続けますか？'))return;
    if(o.v!==2)toast('古い形式です（色の印は引き継げません）');
    if(o.pal&&confirm('この記録に含まれるパレット・校正結果も読み込みますか？（今のパレットは置き換わります）')){S.pal=o.pal;if(o.cal)S.cal=o.cal;savePal();saveCal();}
    restore(o);refreshAll();saveSoon();toast('記録を読み込みました');
  }catch(e){toast('読み込めませんでした');}
}
let toastT=null;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600);}

/* ====== 更新まとめ ====== */
function refreshMarks(){
  paintAll();drawChart();renderRank();updateInfo();updateBlockOptions();renderSplitLabels();renderBlockMarks();renderCalStat();
  if(S.tab==='sum')renderSummary();
  if(S.tab==='syn')renderSyn();
}
function refreshAll(){
  renderPalBar();renderPalTable();renderInput();drawChart();renderRank();renderEditorStatic();updateBlockOptions();renderSplit();updateInfo();
  if(S.tab==='sum')renderSummary();
}

