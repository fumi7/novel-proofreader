'use strict';
/* ====== Dropbox（PC／スマホ共通） ====== */
const DB={
  appKey:localStorage.getItem('proof:appKey')||'',
  refreshToken:localStorage.getItem('proof:refreshToken')||'',
  accessToken:'',accessExp:0
};
const rowHash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36);};
function redirectUri(){return location.origin+location.pathname;}
function refreshDbUi(){
  const el=$('#dbStatus');if(!el)return;
  let t=DB.refreshToken?'Dropbox接続済み':'Dropbox未接続';
  if(S.dbPath)t+=' · '+(S.sidecarBlocked?'色の保存停止中':S.sidecarSaving?'色を保存中':S.sidecarDirty?'色は未保存':'色も保存済み');
  el.textContent=t;
  const key=$('#appKey');if(key&&document.activeElement!==key)key.value=DB.appKey;
  const uri=$('#redirectUri');if(uri)uri.textContent=redirectUri();
}
function b64url(bytes){let s='';bytes.forEach(b=>s+=String.fromCharCode(b));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function dbConnect(){
  const key=($('#appKey').value||'').trim()||DB.appKey;
  if(!key){toast('App keyを入れてください');return;}
  DB.appKey=key;localStorage.setItem('proof:appKey',key);
  const verifier=b64url(crypto.getRandomValues(new Uint8Array(48)));
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
  const state=b64url(crypto.getRandomValues(new Uint8Array(18)));
  sessionStorage.setItem('proof:verifier',verifier);sessionStorage.setItem('proof:state',state);
  const u=new URL('https://www.dropbox.com/oauth2/authorize');
  u.searchParams.set('client_id',key);u.searchParams.set('response_type','code');
  u.searchParams.set('redirect_uri',redirectUri());
  u.searchParams.set('code_challenge',b64url(new Uint8Array(digest)));
  u.searchParams.set('code_challenge_method','S256');u.searchParams.set('token_access_type','offline');
  u.searchParams.set('scope','files.metadata.read files.content.read files.content.write');
  u.searchParams.set('state',state);
  location.href=u.toString();
}
async function dbTokenRequest(params){
  const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error_description||data.error||('Dropbox認証に失敗しました（'+r.status+'）'));
  return data;
}
async function handleAuthReturn(){
  const q=new URLSearchParams(location.search),code=q.get('code'),err=q.get('error_description')||q.get('error');
  if(err){toast(err);history.replaceState(null,'',redirectUri());refreshDbUi();return;}
  if(!code){refreshDbUi();return;}
  try{
    if(q.get('state')!==sessionStorage.getItem('proof:state'))throw new Error('認証の状態が一致しません。もう一度接続してください。');
    const data=await dbTokenRequest({code,grant_type:'authorization_code',client_id:DB.appKey,redirect_uri:redirectUri(),code_verifier:sessionStorage.getItem('proof:verifier')||''});
    DB.accessToken=data.access_token;DB.accessExp=Date.now()+(data.expires_in||14400)*1000;
    if(data.refresh_token){DB.refreshToken=data.refresh_token;localStorage.setItem('proof:refreshToken',data.refresh_token);}
    toast('Dropboxに接続しました');
  }catch(e){toast(e.message);}
  sessionStorage.removeItem('proof:verifier');sessionStorage.removeItem('proof:state');
  history.replaceState(null,'',redirectUri());refreshDbUi();
}
async function dbAccessToken(){
  if(DB.accessToken&&Date.now()<DB.accessExp-60000)return DB.accessToken;
  if(!DB.refreshToken||!DB.appKey)throw new Error('先にDropboxへ接続してください。');
  const data=await dbTokenRequest({grant_type:'refresh_token',refresh_token:DB.refreshToken,client_id:DB.appKey});
  DB.accessToken=data.access_token;DB.accessExp=Date.now()+(data.expires_in||14400)*1000;
  return DB.accessToken;
}
function dbHeaderJson(obj){return JSON.stringify(obj).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}
async function dbApiError(r){
  let msg='Dropboxでエラーが起きました（'+r.status+'）';
  try{const d=await r.json();msg=d.error_summary||(d.error&&d.error.error_summary)||d.error_description||msg;}catch(e){}
  if(r.status===401)msg='Dropbox接続の有効期限が切れています。再接続してください。';
  return new Error(msg);
}
async function dbRpc(path,body){
  const r=await fetch('https://api.dropboxapi.com/2/'+path,{method:'POST',headers:{Authorization:'Bearer '+await dbAccessToken(),'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw await dbApiError(r);
  return r.json();
}
async function dbDownload(path){
  const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{Authorization:'Bearer '+await dbAccessToken(),'Dropbox-API-Arg':dbHeaderJson({path})}});
  if(!r.ok)throw await dbApiError(r);
  return {meta:JSON.parse(r.headers.get('Dropbox-API-Result')||'{}'),buffer:await r.arrayBuffer()};
}
async function dbUpload(path,rev,body,type){
  const mode=rev?{'.tag':'update',update:rev}:'overwrite';
  const arg={path,mode,autorename:false,mute:true,strict_conflict:true};
  const r=await fetch('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{Authorization:'Bearer '+await dbAccessToken(),'Content-Type':'application/octet-stream','Dropbox-API-Arg':dbHeaderJson(arg)},body:new Blob([body],{type})});
  if(!r.ok)throw await dbApiError(r);
  return r.json();
}

/* 色・区間・メモ等の別ファイル */
function sidecarData(){
  return {
    version:2,kind:'novel-proofreader-marks',
    manuscriptPath:S.dbPath,manuscriptRev:S.dbRev,updatedAt:new Date().toISOString(),
    marks:Object.keys(S.marks).map(Number).sort((a,b)=>a-b).filter(li=>S.lines[li]).map(li=>{
      const row=S.lines[li].ri;
      return Object.assign({row,line:li,hash:rowHash(S.rows[row]||''),length:(S.rows[row]||'').length},S.marks[li]);
    }),
    arc:{mode:S.mode,target:S.target,bounds:[...S.bounds],readTo:S.readTo,offset:S.offset,
      memos:S.vals,ref:S.ref,showAuto:S.showAuto,showHeat:S.showHeat,shapeOnly:S.shapeOnly,synOv:S.synOv}
  };
}
function sidecarCore(){
  const d=sidecarData();delete d.updatedAt;delete d.manuscriptRev;
  return JSON.stringify(d);
}
function cleanSidecarMark(m){
  if(!m||!m.c1)return null;
  const out={c1:m.c1,c2:m.c2||null,tex:['clear','murky','rough'].includes(m.tex)?m.tex:'clear'};
  if(m.d==='up'||m.d==='down')out.d=m.d;
  if(m.k&&!m.tex)out.k=m.k;
  return out;
}
function applySidecarMarks(entries){
  const rowToLine=new Map(S.lines.map((l,i)=>[l.ri,i]));
  const used=new Set(),loaded={},pending=[];
  for(const entry of Array.isArray(entries)?entries:[]){
    const mark=cleanSidecarMark(entry);if(!mark)continue;
    let li=null;
    if(Number.isInteger(entry.line)&&S.lines[entry.line]&&rowHash(S.rows[S.lines[entry.line].ri]||'')===entry.hash)li=entry.line;
    else if(Number.isInteger(entry.row)&&rowToLine.has(entry.row)&&rowHash(S.rows[entry.row]||'')===entry.hash)li=rowToLine.get(entry.row);
    if(li!=null&&!used.has(li)){loaded[li]=mark;used.add(li);}
    else pending.push({entry,mark});
  }
  for(const item of pending){
    let best=null,bestDist=Infinity;
    S.lines.forEach((l,li)=>{
      if(used.has(li)||rowHash(S.rows[l.ri]||'')!==item.entry.hash)return;
      const target=Number.isInteger(item.entry.line)?item.entry.line:(rowToLine.get(item.entry.row)??li);
      const dist=Math.abs(li-target);
      if(dist<bestDist){best=li;bestDist=dist;}
    });
    if(best!=null){loaded[best]=item.mark;used.add(best);}
  }
  return loaded;
}
function applySidecar(data){
  S.marks=applySidecarMarks(data.marks);
  const arc=data.arc||{};
  if(arc.mode)S.mode=arc.mode;
  if(arc.target)S.target=arc.target;
  if(Array.isArray(arc.bounds))S.bounds=new Set(arc.bounds.filter(i=>Number.isInteger(i)&&i>=0&&i<S.lines.length));
  if(!S.bounds.size)S.bounds=new Set([0]);
  S.readTo=Number.isInteger(arc.readTo)?arc.readTo:null;
  S.offset=Number(arc.offset)||0;
  S.vals=arc.memos&&typeof arc.memos==='object'?arc.memos:{};
  if(arc.ref!=null)S.ref=arc.ref;
  if(arc.showAuto!=null)S.showAuto=!!arc.showAuto;
  if(arc.showHeat!=null)S.showHeat=!!arc.showHeat;
  if(arc.shapeOnly!=null)S.shapeOnly=!!arc.shapeOnly;
  if(arc.synOv!=null)S.synOv=arc.synOv;
  computeBlocks();syncOpts();refreshAll();
}
async function loadSidecar(){
  if(!S.dbPath)return;
  S.sidecarReady=false;S.sidecarBlocked=false;S.sidecarDirty=false;refreshDbUi();
  try{
    const got=await dbDownload(S.sidecarPath);
    S.sidecarRev=got.meta.rev||'';
    const data=JSON.parse(new TextDecoder('utf-8').decode(got.buffer));
    if(data.kind!=='novel-proofreader-marks')throw new Error('色ファイルの形式が違います。');
    applySidecar(data);
    S.sidecarReady=true;S.sidecarCore=sidecarCore();S.sidecarDirty=false;
    toast('Dropboxの色・記録を読み込みました');
  }catch(e){
    if(/not_found/i.test(e.message)){
      S.sidecarRev='';S.sidecarReady=true;
      if(Object.keys(S.marks).length||Object.keys(S.vals).length){S.sidecarCore='';scheduleSidecarSave();}
      else S.sidecarCore=sidecarCore();
    }else{
      S.sidecarBlocked=true;
      toast('色・記録を読み込めなかったため、別ファイルへの保存を止めました：'+e.message);
    }
  }
  refreshDbUi();
}
function scheduleSidecarSave(){
  if(!S.dbPath||!S.sidecarReady||S.sidecarBlocked)return;
  if(sidecarCore()===S.sidecarCore){S.sidecarDirty=false;refreshDbUi();return;}
  S.sidecarDirty=true;S.sidecarVersion++;refreshDbUi();
  clearTimeout(S.sidecarTimer);
  if(S.dirty)return; // 原稿保存後に、本文と対応するハッシュで保存する
  S.sidecarTimer=setTimeout(()=>{saveSidecarNow().catch(()=>{});},800);
}
async function saveSidecarNow(){
  if(!S.dbPath||!S.sidecarReady||S.sidecarBlocked||S.dirty)return true;
  if(S.sidecarSaving)return false;
  clearTimeout(S.sidecarTimer);
  const version=S.sidecarVersion,core=sidecarCore(),payload=JSON.stringify(sidecarData(),null,2);
  S.sidecarSaving=true;refreshDbUi();
  try{
    const meta=await dbUpload(S.sidecarPath,S.sidecarRev,payload,'application/json;charset=utf-8');
    S.sidecarRev=meta.rev||S.sidecarRev;S.sidecarPath=meta.path_display||S.sidecarPath;
    S.sidecarCore=core;
    if(S.sidecarVersion===version)S.sidecarDirty=false;
    refreshDbUi();
    if(S.sidecarDirty)scheduleSidecarSave();
    return true;
  }catch(e){
    S.sidecarBlocked=true;refreshDbUi();
    toast(/conflict/i.test(e.message)?'色・記録ファイルがDropbox側で更新されているため保存しませんでした。原稿を開き直してください。':e.message);
    throw e;
  }finally{S.sidecarSaving=false;refreshDbUi();}
}
async function flushSidecar(){
  if(!S.dbPath||!S.sidecarDirty)return true;
  try{return await saveSidecarNow();}catch(e){return false;}
}
async function confirmSwitch(){
  if(guardUncommitted())return false;
  if(S.dirty&&S.sidecarDirty){toast('原稿と色・記録の両方に未保存の変更があります。先に原稿を保存してください');return false;}
  if(S.dirty&&!confirm('原稿に未保存の修正があります。別の原稿を開きますか？'))return false;
  if(!(await flushSidecar())){toast('色・記録を保存できなかったため、原稿を切り替えませんでした');return false;}
  return true;
}

/* Dropboxファイル一覧・読み込み */
async function listDropboxFolder(path){
  S.dbFolder=path;$('#folderPath').textContent=path||'Dropbox';
  $('#entries').innerHTML='<p class="muted">読み込み中…</p>';$('#filesNote').textContent='';
  try{
    let data=await dbRpc('files/list_folder',{path,recursive:false,include_deleted:false,include_non_downloadable_files:false});
    const entries=[...data.entries];
    while(data.has_more){data=await dbRpc('files/list_folder/continue',{cursor:data.cursor});entries.push(...data.entries);}
    const visible=entries.filter(e=>!/\.marks\.json$/i.test(e.name));
    visible.sort((a,b)=>(a['.tag']===b['.tag']?a.name.localeCompare(b.name,'ja'):a['.tag']==='folder'?-1:1));
    $('#entries').innerHTML=visible.map(e=>{
      const isFolder=e['.tag']==='folder',isText=/\.(txt|text|md)$/i.test(e.name);
      return '<button class="entry" type="button" data-tag="'+esc(e['.tag'])+'" data-path="'+esc(e.path_display||e.path_lower)+'" data-name="'+esc(e.name)+'" '+(isFolder||isText?'':'disabled')+'><span>'+(isFolder?'▸':'・')+'</span><span class="name">'+esc(e.name)+'</span><small>'+(isFolder?'フォルダ':isText?Math.ceil((e.size||0)/1024)+' KB':'対象外')+'</small></button>';
    }).join('')||'<p class="muted">ファイルがありません。</p>';
  }catch(e){$('#entries').innerHTML='';$('#filesNote').textContent=e.message;}
}
function rememberLastDropbox(){
  if(!S.dbPath)return;
  try{localStorage.setItem('proof:lastDropbox',JSON.stringify({path:S.dbPath,name:S.name,rev:S.dbRev,folder:S.dbFolder||''}));}catch(e){}
}
async function openDropboxFile(path,name,opt={}){
  if(!opt.auto&&!(await confirmSwitch()))return;
  try{
    const got=await dbDownload(path);
    const meta=got.meta,text=decode(got.buffer);
    $('#filesDialog').close();
    loadText(meta.name||name,text,{dropboxPath:meta.path_display||path,dropboxRev:meta.rev||''});
    rememberLastDropbox();
    await loadSidecar();
  }catch(e){
    if(opt.auto&&/not_found/i.test(e.message))localStorage.removeItem('proof:lastDropbox');
    toast(e.message);
  }
}
async function restoreLastDropbox(){
  if(S.lines.length||!DB.refreshToken)return;
  let last=null;
  try{last=JSON.parse(localStorage.getItem('proof:lastDropbox')||'null');}catch(e){}
  if(!last||!last.path)return;
  S.dbFolder=last.folder||last.path.replace(/\/[^/]*$/,'');
  await openDropboxFile(last.path,last.name||'',{auto:true});
}
async function showDropboxFiles(){
  if(!DB.refreshToken){refreshDbUi();$('#dropboxDialog').showModal();toast('先にDropboxへ接続してください');return;}
  const d=$('#filesDialog');if(!d.open)d.showModal();
  await listDropboxFolder(S.dbFolder||'');
}
function initDropbox(){
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $('#btnDropboxOpen').onclick=showDropboxFiles;
  $('#btnDropboxSettings').onclick=()=>{refreshDbUi();$('#dropboxDialog').showModal();};
  $('#btnConnect').onclick=()=>dbConnect().catch(e=>toast(e.message));
  $('#btnDisconnect').onclick=()=>{
    DB.refreshToken='';DB.accessToken='';localStorage.removeItem('proof:refreshToken');localStorage.removeItem('proof:lastDropbox');
    refreshDbUi();toast('Dropbox接続を解除しました');
  };
  $('#btnParent').onclick=()=>listDropboxFolder(S.dbFolder.replace(/\/[^/]*$/,''));
  $('#entries').onclick=e=>{
    const b=e.target.closest('.entry');if(!b||b.disabled)return;
    if(b.dataset.tag==='folder')listDropboxFolder(b.dataset.path);
    else openDropboxFile(b.dataset.path,b.dataset.name);
  };
  const persistLocal=()=>{
    if(!S.lines.length)return;
    try{localStorage.setItem(docKey(),JSON.stringify(stateObj()));}catch(e){}
    if(S.dirty)saveWork();
  };
  addEventListener('pagehide',persistLocal);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistLocal();});
  refreshDbUi();
}


