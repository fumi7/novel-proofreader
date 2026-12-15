'use strict';
/* ====== 初期パレット／校正サンプル ====== */
const DEFAULT_PAL=[
 {id:'p1',name:'沈痛',color:'#2b3a67',tags:['悲しみ','喪失'],val:12,heat:35},
 {id:'p2',name:'不安',color:'#4a78b5',tags:['不安','孤独'],val:28,heat:55},
 {id:'p3',name:'恐れ',color:'#5b3b8c',tags:['恐怖','緊張'],val:20,heat:85},
 {id:'p4',name:'怒り',color:'#c0392b',tags:['怒り','葛藤'],val:28,heat:85},
 {id:'p5',name:'背徳',color:'#8e5ea2',tags:['背徳','諦め'],val:32,heat:60},
 {id:'p6',name:'静けさ',color:'#8a949e',tags:['静寂','寂しさ'],val:42,heat:12},
 {id:'p7',name:'穏やか',color:'#7fb069',tags:['穏やか','日常'],val:58,heat:10},
 {id:'p8',name:'安堵',color:'#5bb5c9',tags:['安堵','解放'],val:68,heat:28},
 {id:'p9',name:'ときめき',color:'#e88aa5',tags:['高揚','ときめき'],val:70,heat:80},
 {id:'p10',name:'喜び',color:'#f0c040',tags:['喜び','温かさ'],val:82,heat:55},
 {id:'p11',name:'歓喜',color:'#ee7d2e',tags:['歓喜','カタルシス'],val:92,heat:90},
 {id:'p12',name:'切なさ',color:'#c79a54',tags:['切なさ','郷愁'],val:45,heat:35}
];
const DEFAULT_SAMPLES=[
 {id:'s1',lv:25,ht:70,t:'合否の通知を開く指が震えた。画面の文字が滲んで、最後まで読めなかった。'},
 {id:'s2',lv:72,ht:40,t:'夕暮れの駅に、傘を二本持った彼が立っていた。何も言わず、片方を差し出される。'},
 {id:'s3',lv:12,ht:50,ref:1,t:'「もう、来なくていい」。扉は静かに閉まった。廊下に残った足音だけが、いつまでも耳から離れなかった。'},
 {id:'s4',lv:85,ht:60,t:'彼女は声をあげて笑った。つられて笑う自分に気づいて、胸の奥がふわりと軽くなる。'},
 {id:'s5',lv:38,ht:15,t:'机の上には、湯気の消えた湯呑みが二つ。誰も座らない椅子を、しばらく眺めていた。'},
 {id:'s6',lv:18,ht:85,t:'背後で床板が軋んだ。振り返っても誰もいない。それなのに、視線だけが肌にまとわりついていた。'},
 {id:'s7',lv:30,ht:80,t:'叫びそうになる喉を押さえて、拳を握る。理不尽だと言い返す代わりに、深く息を吸った。'},
 {id:'s8',lv:68,ht:25,t:'窓を開けると、雨上がりの匂いがした。ようやく、息ができるような気がした。'},
 {id:'s9',lv:82,ht:45,t:'「おめでとう」と差し出された花束は、思っていたより重く、あたたかかった。'},
 {id:'s10',lv:66,ht:85,t:'名前を呼ばれて顔を上げた瞬間、時間が止まったように思えた。心臓の音だけがうるさい。'},
 {id:'s11',lv:40,ht:35,t:'手紙の最後の一行を読み終えても、しばらく動けなかった。そんなふうに思っていたなんて、知らなかった。'},
 {id:'s12',lv:14,ht:40,t:'誰もいない教室で、ひとりで泣いた。声を殺して、肩が震えるまで。'},
 {id:'s13',lv:58,ht:8,ref:1,t:'朝の光が、床に四角い影を作っていた。コーヒーの香りがして、今日は何も起こらない気がした。'},
 {id:'s14',lv:92,ht:90,ref:1,t:'勝った、と気づくまでに数秒かかった。それから歓声が一度に押し寄せ、膝から力が抜けた。'},
 {id:'s15',lv:28,ht:50,t:'彼の嘘に気づいてしまった。けれど、問い詰める言葉は喉の奥でほどけて消えた。'},
 {id:'s16',lv:30,ht:55,t:'約束の時間を過ぎても、扉は開かなかった。携帯の画面を何度も確かめる。'}
];

let SAMPLES=DEFAULT_SAMPLES.slice();
const HEAD_RE=/^([●◆◇■□▼▽◎]|#{1,6}\s|第[0-9０-９一二三四五六七八九十百零〇]+[章話節幕部]|(?:プロローグ|エピローグ|序章|終章|幕間|あとがき)(?:\s|$))/;
const SEP_RE=/^[＊*・･\-－―=＝_＿~〜]{3,}$|^[＊*]( [＊*]){2,}$/;
const VARIANTS=[['できる','出来る'],['わかる','分かる'],['ほしい','欲しい'],['いっしょ','一緒'],['たくさん','沢山'],['ください','下さい'],['さらに','更に'],['すぐ','直ぐ'],['ありがとう','有難う'],['ちょっと','一寸'],['きっと','屹度'],['はじめ','初め']];
const GRID=[];for(let x=0;x<=110;x+=5)GRID.push(x);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const KLAB={weak:'弱',std:'標準',strong:'強'},KMUL={weak:0.6,std:1,strong:1.4}; // 旧形式の印用
const TEXLAB={clear:'澄む',murky:'にじむ',rough:'ざらつく'};
const TEXDEF={clear:{width:4,heat:0},murky:{width:14,heat:0},rough:{width:6,heat:15}}; // 質感は中心値を動かさず、幅と熱量を修飾する

const S={name:'',raw:'',lines:[],cum:[0],bounds:new Set([0]),blocks:[],vals:{},sel:0,mode:'auto',target:12,
  ref:'auto',showAuto:true,showHeat:false,shapeOnly:false,hits:false,hover:-1,auto:[],issues:[],rankTop:null,tab:'in',
  marks:{},readTo:null,cur:null,offset:0,second:false,press:0,top:null,dev:false,view:{fs:(matchMedia('(max-width:980px)').matches?24:17),lh:2,tw:'38em',wide:true},pal:[],cal:{map:{}},
  dbPath:'',dbRev:'',dbFolder:'',sidecarPath:'',sidecarRev:'',sidecarReady:false,sidecarDirty:false,
  sidecarSaving:false,sidecarBlocked:false,sidecarTimer:null,sidecarVersion:0,sidecarCore:'',searchFrom:0,blockEditing:null};
let DICT=new Map(),ROWS=[];

/* ====== 色ユーティリティ ====== */
const hex2rgb=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.substr(i,2),16));};
const rgba=(h,a)=>{const [r,g,b]=hex2rgb(h);return `rgba(${r},${g},${b},${a})`;};
const mixHex=(a,b,t)=>{const A=hex2rgb(a),B=hex2rgb(b);return '#'+A.map((x,i)=>Math.round(x*(1-t)+B[i]*t).toString(16).padStart(2,'0')).join('');};
const textOn=h=>{const [r,g,b]=hex2rgb(h);return (r*299+g*587+b*114)/1000>150?'#222':'#fff';};

