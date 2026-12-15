'use strict';
/* ====== 本文の直接編集・保存 ====== */
function updateDirty(){
  const d=$('#dirty');if(d)d.style.display=S.dirty?'':'none';
  const u=$('#btnUndo');if(u)u.disabled=!(S.undo&&S.undo.length);
}
function snapshot(){return {rows:S.rows.slice(),marks:JSON.stringify(S.marks),bounds:[...S.bounds],readTo:S.readTo,vals:JSON.stringify(S.vals),cur:S.cur};}
function pushUndo(){S.undo.push(snapshot());if(S.undo.length>30)S.undo.shift();}
function rebuildFromRows(cur){
  const L=$('#inlist'),st=L.scrollTop;
  S.raw=S.rows.join(S.eol);S.lines=parseRows(S.rows);buildCum();computeSyn();computeBlocks();
  S.cur=cur!=null&&S.lines.length?clamp(cur,0,S.lines.length-1):null;S.sel=S.cur!=null?blockIdxOfLine(S.cur):0;
  S.editing=null;S.dirty=true;
  refreshAll();L.scrollTop=st;
  if(S.cur!=null&&ROWS[S.cur])ROWS[S.cur].classList.add('cur');
  updateInfo();updateDirty();saveSoon();saveWork();
}
function undoEdit(){
  if(guardUncommitted())return;
  if(!S.undo.length){toast('元に戻せる操作がありません');return;}
  const s=S.undo.pop();
  S.rows=s.rows.slice();S.marks=JSON.parse(s.marks);S.bounds=new Set(s.bounds);S.readTo=s.readTo;S.vals=JSON.parse(s.vals);
  rebuildFromRows(s.cur);toast('元に戻しました');
}
function hasUncommittedEdit(){return S.editing!=null||!!S.blockEditing;}
function guardUncommitted(){
  if(!hasUncommittedEdit())return false;
  toast(S.blockEditing?'区間本文を編集中です。先に「反映（Ctrl+Enter）」か「キャンセル（Esc）」を押してください':'段落を編集中です。先に「反映（Ctrl+Enter）」か「キャンセル（Esc）」を押してください');
  return true;
}
/* 編集用textarea共通: Enterは素の改行（編集継続）、Ctrl/Cmd+Enterで確定、Escでキャンセル。
   日本語入力の変換中（isComposing）は変換確定・取消を優先し、編集操作にしない。 */
function bindEditorKeys(ta,onCommit,onCancel){
  ta.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){e.preventDefault();onCancel();}
    else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();onCommit();}
    e.stopPropagation();
  });
}
function applyEdit(i,text){
  const l=S.lines[i];if(!l)return;
  const parts=text.replace(/\r\n?/g,'\n').split('\n');
  if(parts.length===1&&parts[0]===l.t){S.editing=null;renderEditRow(i);return;}
  pushUndo();
  const oldCount=S.lines.length;
  /* 空文字で確定した場合だけ段落削除。空白・空行だけの入力は、その行をそのまま残す
     （行頭・行末スペースや空行の数を意図せず消さないため）。 */
  S.rows.splice(l.ri,1,...(text===''?[]:parts));
  const delta=parseRows(S.rows).length-oldCount,deleted=delta<0;
  const mk=j=>j<i?j:(j===i?(deleted?null:i):j+delta);
  const bk=j=>j<=i?j:j+delta;
  const nm={};Object.keys(S.marks).forEach(k=>{const n=mk(+k);if(n!=null)nm[n]=S.marks[k];});S.marks=nm;
  const nb=new Set([0]);S.bounds.forEach(b=>nb.add(bk(b)));S.bounds=nb;
  const nv={};Object.keys(S.vals).forEach(k=>{nv[bk(+k)]=S.vals[k];});S.vals=nv;
  if(S.readTo!=null){const j=S.readTo;S.readTo=j<i?j:(j===i?(deleted?Math.max(0,i-1):i+Math.max(0,delta)):j+delta);}
  rebuildFromRows(Math.min(i,Math.max(0,oldCount+delta-1)));
  toast(deleted?'段落を削除しました（Ctrl+Z で戻せます）':(delta>0?`修正し、${delta+1}段落に分けました`:'修正しました'));
}
function renderEditRow(i){
  const r=ROWS[i];if(!r)return;const pt=r.querySelector('.pt'),l=S.lines[i];
  if(pt&&l)pt.innerHTML=lineHtml(l);
}
function openEditor(i){
  if(!S.lines.length)return;i=clamp(i==null?(S.cur==null?0:S.cur):i,0,S.lines.length-1);
  if(S.blockEditing){guardUncommitted();return;}
  if(S.editing!=null&&S.editing!==i){guardUncommitted();return;}
  if(S.editing===i){const t=ROWS[i]&&ROWS[i].querySelector('textarea.ed');if(t)t.focus();return;}
  const r=ROWS[i],l=S.lines[i];if(!r||!l)return;
  if(S.cur!==i)selectLine(i);
  S.editing=i;
  const pt=r.querySelector('.pt');
  pt.innerHTML=`<textarea class="ed" rows="${Math.max(3,Math.ceil(l.t.length/26)+1)}" spellcheck="false" aria-label="段落編集"></textarea>
   <div class="edbar"><button class="pri sm" data-ed="ok">反映（Ctrl+Enter）</button><button class="sm" data-ed="cancel">キャンセル（Esc）</button><button class="sm" data-ed="del">この段落を削除</button><span class="kbd">Enterで改行（編集を続ける）／空行の数はそのまま保持／全部消して反映すると削除</span></div>`;
  const ta=pt.querySelector('textarea');
  ta.value=l.t; /* innerHTML経由だと先頭改行などが落ちるため、値は直接入れる */
  const grow=()=>{ta.rows=Math.max(3,ta.value.split('\n').length+1,Math.ceil(l.t.length/26)+1);};
  ta.addEventListener('input',grow);
  ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
  bindEditorKeys(ta,commitEditor,closeEditor);
}
function closeEditor(){const i=S.editing;S.editing=null;if(i!=null)renderEditRow(i);}
function commitEditor(){
  const i=S.editing;if(i==null)return;const ta=ROWS[i]&&ROWS[i].querySelector('textarea.ed');if(!ta)return;
  applyEdit(i,ta.value);
}
async function saveText(){
  if(guardUncommitted())return;
  if(!S.rows||!S.rows.length){toast('先に原稿を開いてください');return;}
  const text=(S.bom?'\uFEFF':'')+S.rows.join(S.eol);
  if(S.enc!=='utf-8'&&!S.encOk){
    if(!confirm('元のファイルは Shift_JIS です。UTF-8 で保存します（Meryなどで開くときに文字コードの指定が必要になる場合があります）。よろしいですか？'))return;
    S.encOk=true;
  }
  if(S.dbPath){
    try{
      const meta=await dbUpload(S.dbPath,S.dbRev,text,'text/plain;charset=utf-8');
      S.dbRev=meta.rev||S.dbRev;S.dbPath=meta.path_display||S.dbPath;S.name=meta.name||S.name;
      S.sidecarPath=S.dbPath+'.marks.json';
      S.raw=S.rows.join(S.eol);S.base=hashStr(S.raw);S.dirty=false;S.enc='utf-8';clearWork();updateDirty();rememberLastDropbox();
      S.sidecarVersion++;scheduleSidecarSave();refreshDbUi();
      toast('Dropboxの原稿に保存しました');return;
    }catch(e){
      toast(/conflict/i.test(e.message)?'Dropbox側の原稿が更新されているため保存しませんでした。原稿を開き直してください。':e.message);
      return;
    }
  }
  if(S.fh){
    try{
      let perm=await S.fh.queryPermission({mode:'readwrite'});if(perm!=='granted')perm=await S.fh.requestPermission({mode:'readwrite'});
      if(perm!=='granted'){toast('書き込みが許可されませんでした');return;}
      const cur=await S.fh.getFile();
      if(S.fileMod&&cur.lastModified>S.fileMod+1&&!confirm('このファイルは、読み込んだあとに別の場所で更新されています（Dropboxの同期など）。上書きしますか？'))return;
      const w=await S.fh.createWritable();await w.write(new Blob([text],{type:'text/plain;charset=utf-8'}));await w.close();
      S.fileMod=(await S.fh.getFile()).lastModified;S.base=hashStr(S.raw);S.dirty=false;clearWork();updateDirty();
      toast('原稿に上書き保存しました');return;
    }catch(e){toast('直接保存に失敗したので、ダウンロードで保存します');}
  }
  dl(S.name||'novel.txt',new Blob([text],{type:'text/plain;charset=utf-8'}));
  S.dirty=false;updateDirty();
  toast('ダウンロードしました。元のファイルを、このファイルで置き換えてください');
}
function initEdit(){
  $('#btnSaveTxt').onclick=saveText;$('#btnUndo').onclick=undoEdit;
  $('#btnCopyTxt').onclick=()=>{if(!S.rows||!S.rows.length)return;navigator.clipboard?navigator.clipboard.writeText(S.rows.join('\n')).then(()=>toast('全文をコピーしました')):toast('コピーに対応していないブラウザです');};
  $('#bEdit').onclick=()=>openEditor(S.cur);
  $('#inlist').addEventListener('dblclick',e=>{const r=e.target.closest('.pr');if(r&&!e.target.closest('textarea'))openEditor(+r.dataset.i);});
  $('#inlist').addEventListener('click',e=>{
    const b=e.target.closest('[data-ed]');if(!b)return;e.stopPropagation();
    if(b.dataset.ed==='ok')commitEditor();else if(b.dataset.ed==='cancel')closeEditor();
    else if(b.dataset.ed==='del'){if(confirm('この段落を削除します（Ctrl+Z で戻せます）。よろしいですか？')){const i=S.editing;applyEdit(i,'');}}
  },true);
  addEventListener('beforeunload',e=>{if(window.__exitConfirmed)return;if(S.dirty||S.sidecarDirty){e.preventDefault();e.returnValue='';}});
  addEventListener('keydown',e=>{
    const t=e.target.tagName;if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return;
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();undoEdit();}
    else if((e.ctrlKey||e.metaKey)&&(e.key==='s'||e.key==='S')){e.preventDefault();saveText();}
    else if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&S.tab==='in'&&(e.key==='e'||e.key==='E')&&S.lines.length){e.preventDefault();openEditor(S.cur);}
  });
}

