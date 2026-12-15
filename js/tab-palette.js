'use strict';
/* ====== パレット・校正タブ ====== */
function renderPalTable(){
  $('#palTable').innerHTML=`<div class="prow head"><span>色</span><span>名前</span><span>タグ(;区切り)</span><span>感情度</span><span>熱量</span><span>校正後</span><span></span></div>`+
    S.pal.map((p,i)=>{const c=S.cal.map&&S.cal.map[p.id];
      return `<div class="prow" data-i="${i}"><input type="color" data-f="color" value="${p.color}"><input data-f="name" value="${esc(p.name)}"><input data-f="tags" value="${esc(p.tags.join(';'))}"><input type="number" data-f="val" min="0" max="100" value="${p.val}"><input type="number" data-f="heat" min="0" max="100" value="${p.heat}"><span class="muted" style="font-size:11.5px">${c?`${Math.round(c.val)}/${Math.round(c.heat)}（${c.n}）`:'—'}</span><button class="sm" data-del="1" title="削除">×</button></div>`;}).join('');
  $('#palCsv').value=S.pal.map(p=>[p.name,p.color,p.tags.join(';'),p.val,p.heat].join(',')).join('\n');
  $('#smpCsv').value=SAMPLES.map(s=>[s.lv,s.ht,s.ref?1:0,s.t].join(',')).join('\n');
  $('#calStart').textContent=`校正を始める（${SAMPLES.length}文）`;
  $('#calCheck').textContent=`今日の基準チェック（${SAMPLES.filter(s=>s.ref).length}文）`;
  renderCalStat();
}
function renderCalStat(){
  const n=Object.keys(S.cal.map||{}).length;
  $('#calStat').textContent=n?`校正済み：${n}色に反映中`+(S.cal.refPicks?'（基準チェック可）':'')+(S.offset?`／今日の基準補正：感情度を ${S.offset>0?'−':'＋'}${Math.abs(S.offset)}`:''):'まだ校正していません（初期値で動作中）';
}
function palCsvParse(txt){
  const rows=txt.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>l.split(','));
  const out=[];
  rows.forEach(r=>{
    if(r.length<5)return;const name=r[0].trim(),color=r[1].trim(),tags=r[2].split(/[;；]/).map(s=>s.trim()).filter(Boolean),val=+r[3],heat=+r[4];
    if(!name||!/^#[0-9a-fA-F]{6}$/.test(color)||isNaN(val)||isNaN(heat))return;
    const ex=S.pal.find(p=>p.name===name);
    out.push({id:ex?ex.id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name,color,tags,val:clamp(val,0,100),heat:clamp(heat,0,100)});
  });
  return out;
}
function palChanged(){savePal();renderPalBar();renderPalTable();refreshMarks();}
function initPalette(){
  const T=$('#palTable');
  T.addEventListener('change',e=>{
    const row=e.target.closest('.prow');if(!row||!e.target.dataset.f)return;
    const p=S.pal[+row.dataset.i],f=e.target.dataset.f;
    if(f==='tags')p.tags=e.target.value.split(/[;；]/).map(s=>s.trim()).filter(Boolean);
    else if(f==='val'||f==='heat')p[f]=clamp(+e.target.value||0,0,100);
    else p[f]=e.target.value;
    palChanged();
  });
  T.addEventListener('click',e=>{
    if(!e.target.dataset.del)return;const i=+e.target.closest('.prow').dataset.i,p=S.pal[i];
    const used=Object.values(S.marks).filter(m=>m.c1===p.id||m.c2===p.id).length;
    if(S.pal.length<=2){toast('色は2つ以上必要です');return;}
    if(!confirm(`「${p.name}」を削除します。${used?`この色を使った印が${used}か所あります（印は残りますが灰色になります）。`:''}よろしいですか？`))return;
    S.pal.splice(i,1);palChanged();
  });
  $('#palAdd').onclick=()=>{S.pal.push({id:'p'+Date.now().toString(36),name:'新しい色',color:'#999999',tags:[],val:50,heat:50});palChanged();};
  $('#palReset').onclick=()=>{if(!confirm('パレットを初期状態に戻します。校正結果は消えます。よろしいですか？'))return;S.pal=JSON.parse(JSON.stringify(DEFAULT_PAL));S.cal={map:{}};saveCal();palChanged();};
  $('#palCsvApply').onclick=()=>{const o=palCsvParse($('#palCsv').value);if(o.length<2){toast('読み取れる行が2行未満です');return;}S.pal=o;palChanged();toast('CSVを反映しました');};
  const setSamples=arr=>{
    if(S.cal.map&&Object.keys(S.cal.map).length&&!confirm('サンプル文を差し替えると、校正結果は消えます。よろしいですか？'))return;
    SAMPLES=arr;try{arr===DEFAULT_SAMPLES?localStorage.removeItem('nas:samples'):localStorage.setItem('nas:samples',JSON.stringify(arr));}catch(e){}
    S.cal={map:{}};saveCal();CAL=null;renderCal();palChanged();
  };
  $('#smpApply').onclick=()=>{
    const out=[];$('#smpCsv').value.split('\n').forEach(l=>{
      const m=l.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*([01])\s*,\s*(.+)$/);
      if(m)out.push({id:'s'+(out.length+1),lv:clamp(+m[1],0,100),ht:clamp(+m[2],0,100),ref:m[3]==='1'?1:0,t:m[4].trim()});
    });
    if(out.length<6){toast('読み取れた行が6行未満です');return;}
    if(out.filter(s=>s.ref).length<2){toast('基準=1の行が2行以上必要です');return;}
    setSamples(out);toast(out.length+'文を反映しました');
  };
  $('#smpReset').onclick=()=>setSamples(DEFAULT_SAMPLES.slice());
  initCal();
}
/* 校正 */
let CAL=null;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startCal(mode){
  if(mode==='check'&&!(S.cal.refPicks&&Object.keys(S.cal.refPicks).length)){toast('先に「校正を始める」を最後まで行ってください');return;}
  const pool=mode==='full'?shuffle(SAMPLES.slice()):SAMPLES.filter(s=>s.ref);
  CAL={mode,ids:pool.map(s=>s.id),idx:0,picks:{},tmp:{c1:null,c2:null},result:null};
  renderCal();
}
function renderCal(){
  const box=$('#calBox');if(!CAL){box.innerHTML='';return;}
  if(CAL.result){renderCalResult();return;}
  if(CAL.idx>=CAL.ids.length){finishCal();return;}
  const s=SAMPLES.find(x=>x.id===CAL.ids[CAL.idx]),t=CAL.tmp;
  const chips=key=>S.pal.map(p=>`<button class="pb${S.dev?'':' pc'}${t[key]===p.id?' sel':''}" data-key="${key}" data-id="${p.id}" style="--c:${p.color}"><i class="dot" style="background:${p.color}"></i>${S.dev?esc(p.name):''}</button>`).join('');
  box.innerHTML=`<div class="muted" style="font-size:12.5px">${CAL.mode==='full'?'校正':'基準チェック'}　${CAL.idx+1} / ${CAL.ids.length}</div>
   <div class="calt">${esc(s.t)}</div>
   <div class="kbd">この文を読んだとき、あなたならどの色をつけますか？（正解はありません。迷ったら直感で）</div>
   <b style="font-size:12.5px">主な色</b><div class="chips2" data-k="c1">${chips('c1')}</div>
   <b style="font-size:12.5px">もう1色（任意）</b><div class="chips2" data-k="c2">${chips('c2')}</div>
   <div class="row"><button id="calPrev">前へ</button><button id="calSkip">スキップ</button><button class="pri" id="calNext">次へ</button><button id="calStop">中止</button></div>`;
}
function calcCal(picks){
  const acc={};
  for(const sid in picks){
    const s=SAMPLES.find(x=>x.id===sid),pk=picks[sid];if(!s||!pk.c1)continue;
    [[pk.c1,1],[pk.c2,.5]].forEach(([c,w])=>{if(!c)return;const a=acc[c]||(acc[c]={v:0,h:0,w:0});a.v+=w*s.lv;a.h+=w*s.ht;a.w+=w;});
  }
  const K=1.5,map={};
  S.pal.forEach(p=>{const a=acc[p.id];if(a)map[p.id]={val:Math.round((a.v+K*p.val)/(a.w+K)),heat:Math.round((a.h+K*p.heat)/(a.w+K)),n:a.w};});
  return map;
}
function residual(picks){
  const r=[];for(const sid in picks){const s=SAMPLES.find(x=>x.id===sid),pk=picks[sid];if(!s||!pk.c1)continue;r.push(mixVal(pk.c1,pk.c2,'val')-s.lv);}
  return r.length?r.reduce((a,b)=>a+b,0)/r.length:0;
}
function finishCal(){
  const n=Object.keys(CAL.picks).length;
  if(CAL.mode==='full'){
    if(n<6){toast('校正には6文以上の回答が必要です');CAL=null;renderCal();return;}
    CAL.result={map:calcCal(CAL.picks)};
  }else{
    if(n<2){toast('基準チェックには2文以上の回答が必要です');CAL=null;renderCal();return;}
    const b1=residual(CAL.picks),b0=S.cal.b0||0;
    CAL.result={offset:Math.round(b1-b0)};
  }
  renderCalResult();
}
function renderCalResult(){
  const box=$('#calBox'),R=CAL.result;
  if(CAL.mode==='full'){
    const rows=S.pal.filter(p=>R.map[p.id]).map(p=>{const c=R.map[p.id];return `<tr><td><i class="pb dot" style="background:${p.color};width:14px;height:14px;padding:0;border-radius:50%;display:inline-block;vertical-align:middle"></i> ${esc(p.name)}</td><td>${p.val} → <b>${c.val}</b></td><td>${p.heat} → <b>${c.heat}</b></td><td>${c.n}</td></tr>`;}).join('');
    box.innerHTML=`<b style="font-size:13px">校正の結果</b><div class="kbd" style="margin:4px 0">選んだ色が回答に使われた色だけ更新されます（回答が少ない色は初期値寄りのまま）。</div>
     ${S.dev?`<table class="ct"><tr><th>色</th><th>感情度</th><th>熱量</th><th>回答数</th></tr>${rows}</table>`:`<p style="margin:6px 0">${Object.keys(R.map).length}色の目安を、あなたの選び方に合わせて調整します（数値は開発用表示で確認できます）。</p>`}
     <div class="row" style="margin-top:8px"><button class="pri" id="calAdopt">この結果を採用</button><button id="calDiscard">破棄</button></div>`;
  }else{
    const o=R.offset;
    box.innerHTML=`<b style="font-size:13px">今日の基準チェック</b>
     <p style="margin:6px 0">校正時と比べて、今日は感情度を <b>${o===0?'ほぼ同じ':(o>0?`${o}ほど明るめ`:`${-o}ほど暗め`)}</b> に選ぶ傾向です。</p>
     <div class="kbd">補正を適用すると、この作業中の印の感情度が ${o>0?'下':'上'}方向に ${Math.abs(o)} 補正されます（いつでも解除できます）。</div>
     <div class="row" style="margin-top:8px"><button class="pri" id="calApplyOff">補正を適用</button><button id="calDiscard">適用しない</button></div>`;
  }
}
function initCal(){
  $('#calStart').onclick=()=>startCal('full');$('#calCheck').onclick=()=>startCal('check');
  $('#calReset').onclick=()=>{if(!confirm('校正結果と基準補正をリセットします。よろしいですか？'))return;S.cal={map:{}};S.offset=0;saveCal();saveSoon();CAL=null;renderCal();palChanged();};
  $('#calBox').addEventListener('click',e=>{
    const pb=e.target.closest('.pb[data-key]');
    if(pb&&CAL){const k=pb.dataset.key,id=pb.dataset.id;
      if(k==='c2'&&id===CAL.tmp.c1)return;
      CAL.tmp[k]=CAL.tmp[k]===id?null:id;if(k==='c1'&&CAL.tmp.c2===id)CAL.tmp.c2=null;renderCal();return;}
    const id=e.target.id;if(!id||!CAL)return;
    const cur=CAL.ids[CAL.idx];
    if(id==='calNext'){if(!CAL.tmp.c1){toast('主な色を選んでください（迷うならスキップ）');return;}CAL.picks[cur]={c1:CAL.tmp.c1,c2:CAL.tmp.c2};CAL.idx++;CAL.tmp=Object.assign({c1:null,c2:null},CAL.picks[CAL.ids[CAL.idx]]||{});renderCal();}
    else if(id==='calSkip'){CAL.idx++;CAL.tmp=Object.assign({c1:null,c2:null},CAL.picks[CAL.ids[CAL.idx]]||{});renderCal();}
    else if(id==='calPrev'){if(CAL.idx>0)CAL.idx--;CAL.tmp=Object.assign({c1:null,c2:null},CAL.picks[CAL.ids[CAL.idx]]||{});renderCal();}
    else if(id==='calStop'){CAL=null;renderCal();}
    else if(id==='calDiscard'){CAL=null;renderCal();}
    else if(id==='calAdopt'){
      S.cal={map:CAL.result.map,refPicks:{},b0:0};
      SAMPLES.filter(s=>s.ref&&CAL.picks[s.id]).forEach(s=>S.cal.refPicks[s.id]=CAL.picks[s.id]);
      S.cal.b0=residual(S.cal.refPicks);S.offset=0;
      saveCal();saveSoon();CAL=null;renderCal();palChanged();toast('校正を採用しました');
    }
    else if(id==='calApplyOff'){S.offset=CAL.result.offset;saveSoon();CAL=null;renderCal();palChanged();toast(S.offset?'基準補正を適用しました':'補正はありません');}
  });
}

