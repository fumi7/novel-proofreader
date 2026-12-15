'use strict';
/* ====== 構文特徴（Mery構文ファイル .msy 由来。点数には変換せず、個別に表示） ====== */
const SYNC={0:'#e05d5d',1:'#3a86c8',2:'#3aa27f',3:'#d89b1d',4:'#b05fc9',5:'#1f9d8f',6:'#8a8f98',7:'#8896a5',short:'#e08a2c'};
const SYNL={0:'逆接（強）',1:'言い換え・まとめ',2:'追加・選択',3:'強調・例示',4:'逆接（弱）・転換',5:'論理・結論',6:'その他',7:'会話',short:'短文'};
const SYN_ORDER=['short','c0','c4','c1','c2','c3','c5','c6','c7'];
const NW=24;
S.syn={feats:[],labels:{},hl:new Set(),hlOn:false,src:'',warn:[],raw:''};S.pf=[];S.synOv='';S.synW=null;
function compileSyn(raw){
  const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/),feats=new Map(),warn=[];let cur=null;
  for(const l of lines){
    const m=/^#Word\s+Color=(\d+)\s*,?(.*)$/i.exec(l);
    if(m){cur={c:+m[1],opts:m[2]||''};continue;}
    if(l.startsWith('#')){cur=null;continue;}
    if(!cur||!l.trim())continue;
    const isRe=/RegEx=True/i.test(cur.opts),icase=!/MatchCase=True/i.test(cur.opts);
    let src=l;if(isRe)src=src.replace(/^\^\^/,'^');
    let re;try{re=new RegExp(isRe?src:src.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gm'+(icase?'i':''));}catch(e){warn.push(l);continue;}
    const isShort=isRe&&/\.\{0,\d+\}/.test(l),id=isShort?'short':'c'+cur.c;
    if(!feats.has(id))feats.set(id,{id,color:isShort?'short':cur.c,rules:[]});
    feats.get(id).rules.push({src:l,re});
  }
  const arr=[...feats.values()].sort((a,b)=>{const x=SYN_ORDER.indexOf(a.id),y=SYN_ORDER.indexOf(b.id);return (x<0?99:x)-(y<0?99:y);});
  return {feats:arr,warn};
}
const synLabel=f=>S.syn.labels[f.id]||SYNL[f.color]||('グループ'+f.color);
const synLabelById=id=>{const f=S.syn.feats.find(x=>x.id===id);return f?synLabel(f):id;};
const synColor=id=>{const f=S.syn.feats.find(x=>x.id===id);return SYNC[f?f.color:6]||'#888';};
function synMatch(text){
  const s=text+'\n',out=[];
  S.syn.feats.forEach(f=>f.rules.forEach(r=>{
    r.re.lastIndex=0;let m;
    while((m=r.re.exec(s))){
      if(m[0].length===0){r.re.lastIndex++;continue;}
      out.push({f:f.id,s:m.index,e:Math.min(m.index+m[0].length,text.length)});
      if(f.id==='short')break;
    }
  }));
  return out;
}
function computeSyn(){
  const n=S.lines.length;S.pf=new Array(n);
  for(let i=0;i<n;i++){const c={};synMatch(S.lines[i].t).forEach(h=>{c[h.f]=(c[h.f]||0)+1;});S.pf[i]=c;}
  S.synW=null;
}
function synWindows(){
  if(S.synW)return S.synW;
  const n=S.lines.length,T=totalChars(),W=Array.from({length:NW},()=>({chars:0,cnt:{}}));
  for(let i=0;i<n;i++){
    const len=S.lines[i].t.length+1,k=clamp(Math.floor((S.cum[i]+len/2)/T*NW),0,NW-1);
    W[k].chars+=len;const c=S.pf[i]||{};for(const f in c)W[k].cnt[f]=(W[k].cnt[f]||0)+c[f];
  }
  return (S.synW=W);
}
const synSeries=fid=>synWindows().map((w,k)=>({x:(k+.5)/NW*110,v:w.chars?(w.cnt[fid]||0)/w.chars*1000:0}));
function pearson(a,b){
  const n=a.length;if(n<3)return NaN;
  const ma=a.reduce((s,x)=>s+x,0)/n,mb=b.reduce((s,x)=>s+x,0)/n;let sa=0,sb=0,sx=0;
  for(let i=0;i<n;i++){sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;sx+=(a[i]-ma)*(b[i]-mb);}
  return sa<1e-12||sb<1e-12?NaN:sx/Math.sqrt(sa*sb);
}
function lineHtml(l){
  const t=l.t;if(!S.syn.hlOn||!S.syn.hl.size)return esc(t);
  const lead=l.t.length-l.t.trimStart().length;
  const hits=synMatch(l.t).filter(h=>S.syn.hl.has(h.f)).map(h=>({f:h.f,s:Math.max(0,h.s-lead),e:Math.min(t.length,h.e-lead)})).filter(h=>h.e>h.s).sort((a,b)=>a.s-b.s||b.e-a.e);
  let o='',pos=0;
  for(const h of hits){if(h.s<pos)continue;const c=synColor(h.f);o+=esc(t.slice(pos,h.s))+`<span style="background:${rgba(c,.26)};border-bottom:2px solid ${c}">${esc(t.slice(h.s,h.e))}</span>`;pos=h.e;}
  return o+esc(t.slice(pos));
}
function renderSynSelect(){
  const v=S.synOv;$('#oSyn').innerHTML='<option value="">なし</option>'+S.syn.feats.map(f=>`<option value="${f.id}">${esc(synLabel(f))}</option>`).join('');
  $('#oSyn').value=S.syn.feats.some(f=>f.id===v)?v:'';S.synOv=$('#oSyn').value;
}
function renderSyn(){
  if(!$('#synTable'))return;
  $('#synSrc').textContent='ルール：'+S.syn.src+(S.syn.warn.length?`（読み取れない行 ${S.syn.warn.length}）`:'');
  const tot={};(S.pf||[]).forEach(c=>{for(const f in c)tot[f]=(tot[f]||0)+c[f];});
  $('#synTable').innerHTML='<table class="ct"><tr><th>色</th><th>名前（変更可）</th><th>ルール数</th><th>該当数</th><th>本文に色づけ</th></tr>'+
    S.syn.feats.map(f=>`<tr><td><i class="dotx" style="background:${SYNC[f.color]}"></i></td><td><input data-sl="${f.id}" value="${esc(synLabel(f))}" style="width:100%;padding:2px 6px"></td><td>${f.rules.length}</td><td>${tot[f.id]||0}</td><td><input type="checkbox" data-sh="${f.id}" ${S.syn.hl.has(f.id)?'checked':''}></td></tr>`).join('')+'</table>';
  $('#synRules').textContent=S.syn.feats.map(f=>`■ ${synLabel(f)}（Color=${f.color==='short'?'1/短文':f.color}）\n`+f.rules.map(r=>'  '+r.src).join('\n')).join('\n');
  if(!S.lines.length){$('#synFlow').innerHTML='<span class="muted">原稿を開くと表示されます</span>';$('#synBlk').innerHTML='';return;}
  const P=arcPts(),rx=readEndX(),W=300,H=44;
  $('#synFlow').innerHTML=S.syn.feats.map(f=>{
    const ser=synSeries(f.id),mx=Math.max(...ser.map(p=>p.v),1e-9),c=SYNC[f.color];
    const pts=ser.map(p=>`${(p.x/110*W).toFixed(1)},${(H-3-p.v/mx*(H-8)).toFixed(1)}`).join(' ');
    let arc='';
    if(P.length){arc=ser.filter(p=>p.x<=rx).map(p=>`${(p.x/110*W).toFixed(1)},${(H-3-heldAt(P,p.x).v/100*(H-8)).toFixed(1)}`).join(' ');}
    const pr=ser.filter(p=>p.x<=rx),ok=P.length>=3&&pr.length>=8;
    const rv=ok?pearson(pr.map(p=>p.v),pr.map(p=>heldAt(P,p.x).v)):NaN,rh=ok?pearson(pr.map(p=>p.v),pr.map(p=>heldAt(P,p.x).h)):NaN;
    const fm=x=>isNaN(x)?'—':(x>=0?'+':'')+x.toFixed(2);
    return `<div class="synrow"><span><i class="dotx" style="background:${c}"></i> ${esc(synLabel(f))}</span>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${arc}" fill="none" stroke="#8a8f98" stroke-width="1.2" opacity=".7"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2"/></svg>
      <span class="rr">r(感情度) ${fm(rv)}<br>r(熱量) ${fm(rh)}</span></div>`;
  }).join('');
  const rows=S.blocks.map((b,i)=>{
    const d={};for(let li=b.start;li<b.end;li++){const c=S.pf[li]||{};for(const f in c)d[f]=(d[f]||0)+c[f];}
    return {i,b,d:S.syn.feats.map(f=>(d[f.id]||0)/b.len*1000)};
  });
  const mx=S.syn.feats.map((f,k)=>Math.max(...rows.map(r=>r.d[k])));
  $('#synBlk').innerHTML='<table class="sb"><tr><th>区間</th>'+S.syn.feats.map(f=>`<th>${esc(synLabel(f))}</th>`).join('')+'</tr>'+
    rows.map(r=>`<tr><td>${r.i+1}. ${esc(r.b.title.slice(0,10))}</td>`+r.d.map((v,k)=>`<td>${mx[k]>0&&v===mx[k]?'<b>'+v.toFixed(1)+'</b>':v.toFixed(1)}</td>`).join('')+'</tr>').join('')+'</table>';
}
function applySynRaw(raw,src){const r=compileSyn(raw);S.syn.feats=r.feats;S.syn.warn=r.warn;S.syn.src=src;S.syn.raw=raw;}
function loadSyn(){
  let raw=DEFAULT_MSY,src='内蔵（suikou.msy）';
  try{
    const r=localStorage.getItem('nas:msy')||localStorage.getItem('proof:msy');
    if(r){raw=r;src=localStorage.getItem('nas:msyname')||localStorage.getItem('proof:msyName')||'読み込み済み';}
    S.syn.labels=JSON.parse(localStorage.getItem('nas:synlabels')||'{}');
    const h=JSON.parse(localStorage.getItem('nas:synhl')||'null');
    if(h){S.syn.hlOn=!!h.on;S.syn.hl=new Set(h.ids||[]);}
    else S.syn.hlOn=localStorage.getItem('proof:syntaxOn')!=='0'; // 旧スマホ版のオン／オフを引き継ぐ
  }catch(e){}
  applySynRaw(raw,src);
  if(!S.syn.hl.size)S.syn.hl=new Set(S.syn.feats.filter(f=>f.id!=='c7').map(f=>f.id));
}
function saveSynHl(){try{localStorage.setItem('nas:synhl',JSON.stringify({on:S.syn.hlOn,ids:[...S.syn.hl]}));}catch(e){}}
function rerenderListKeepScroll(){if(S.editing!=null)return;const L=$('#inlist'),st=L.scrollTop;renderInput();L.scrollTop=st;}
function initSyn(){
  loadSyn();renderSynSelect();
  $('#synLoad').onclick=()=>$('#fileMsy').click();
  $('#fileMsy').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;const raw=decode(await f.arrayBuffer());
    applySynRaw(raw,f.name);if(!S.syn.feats.length){toast('構文ルールを読み取れませんでした');loadSyn();return;}
    try{localStorage.setItem('nas:msy',raw);localStorage.setItem('nas:msyname',f.name);}catch(er){}
    S.syn.hl=new Set(S.syn.feats.filter(x=>x.id!=='c7').map(x=>x.id));saveSynHl();
    if(S.lines.length)computeSyn();renderSynSelect();renderSyn();if(S.syn.hlOn)rerenderListKeepScroll();drawChart();e.target.value='';toast('構文ルールを読み込みました');
  };
  $('#synReset').onclick=()=>{try{localStorage.removeItem('nas:msy');localStorage.removeItem('nas:msyname');}catch(e){}loadSyn();if(S.lines.length)computeSyn();renderSynSelect();renderSyn();if(S.syn.hlOn)rerenderListKeepScroll();drawChart();};
  $('#synTable').addEventListener('change',e=>{
    const t=e.target;
    if(t.dataset.sl){S.syn.labels[t.dataset.sl]=t.value.trim();try{localStorage.setItem('nas:synlabels',JSON.stringify(S.syn.labels));}catch(er){}renderSynSelect();renderSyn();drawChart();}
    else if(t.dataset.sh){t.checked?S.syn.hl.add(t.dataset.sh):S.syn.hl.delete(t.dataset.sh);saveSynHl();if(S.syn.hlOn)rerenderListKeepScroll();}
  });
  $('#oSyn').onchange=e=>{S.synOv=e.target.value;drawChart();saveSoon();};
  $('#vSynHl').onclick=()=>{S.syn.hlOn=!S.syn.hlOn;saveSynHl();$('#vSynHl').classList.toggle('on',S.syn.hlOn);rerenderListKeepScroll();toast(S.syn.hlOn?'構文色づけ：オン（対象は「構文」タブで選べます）':'構文色づけ：オフ');};
  $('#vSynHl').classList.toggle('on',S.syn.hlOn);
  $('#vFocus').onclick=()=>{document.body.classList.toggle('reader-focus');$('#vFocus').classList.toggle('on',document.body.classList.contains('reader-focus'));setTimeout(()=>{if(S.cur!=null)ensureVisible(S.cur);},60);};
}


