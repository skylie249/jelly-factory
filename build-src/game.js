'use strict';
// ===== 말랑 젤리 공장 =====
const GAME_VER='1.5';
const SAVE_KEY='jellyFactory.save';
const SAVE_V=4;            // 저장 형식 버전. 형식을 바꾸면 올리고 MIGRATE에 옮기는 함수를 적어요.
const MIGRATE={            // MIGRATE[n](s): 버전 n 저장을 n+1 형식으로 바꿔요. 못 옮기면 null을 돌려주면 초기화돼요.
 1:s=>{s.fac=0;s.stars=0;s.runEarned=+s.earned||0;return s}, // 1.1: 새 공장 이사(지금까지 번 돈은 이번 공장 몫으로)
 2:s=>{s.sp=+s.stars||0;s.perk={};s.cos={};return s}, // 1.2: 별 상점(지금까지 모은 별만큼 쓸 별을 줌)
 3:s=>{if(s.lv)s.lv.store=s.lv.truck||1;return s} // 1.4: 창고를 트럭과 따로 강화(창고 레벨은 지금 트럭 레벨로 시작)
};
const offMax=()=>(3+(S.perk.off||0))*3600;  // 자리 비운 동안 최대 3시간치 + 별 상점 '콩이 야근'
const W=400,H=640;
const $=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');

// ---------- 큰 숫자 ----------
const UNITS=['','K','M','B','T'];
function fmt(n){
 if(!isFinite(n))return '∞';
 if(n<1000)return n<10&&n%1?n.toFixed(1):String(Math.floor(n));
 let e=Math.floor(Math.log10(n)/3),u;
 if(e<UNITS.length)u=UNITS[e];
 else{const k=e-UNITS.length;u=String.fromCharCode(97+Math.floor(k/26)%26)+String.fromCharCode(97+k%26)}
 const v=n/Math.pow(1000,e);
 return (v<10?v.toFixed(2):v<100?v.toFixed(1):Math.floor(v))+u;
}

// ---------- 저장 ----------
function fresh(){return{v:SAVE_V,coins:0,gems:5,earned:0,lv:{drop:1,wash:1,mix:1,mold:1,pack:1,belt:1,store:1,truck:1},mgr:0,wh:0,whV:0,boost:0,sound:1,last:Date.now(),tut:0,taps:0,fac:0,stars:0,runEarned:0,sp:0,perk:{},cos:{},goldT:0}}
let S,saveNote='';
function num(v,d,min){v=+v;return isFinite(v)&&v>=(min||0)?v:d}
function fixSave(s){
 const f=fresh();
 if(!s||typeof s!=='object')return f;
 const o={v:SAVE_V};
 for(const k of['coins','gems','earned','wh','whV','boost','tut','taps','runEarned','goldT'])o[k]=num(s[k],f[k]);
 o.sp=Math.floor(num(s.sp,0));o.perk={};for(const q of PERKS)o.perk[q.k]=Math.min(q.max,Math.floor(num(s.perk&&s.perk[q.k],0)));
 o.cos={};for(const q of COS){const v=s.cos&&s.cos[q.k];o.cos[q.k]=v===1||v===2?v:0}
 o.fac=Math.min(999,Math.floor(num(s.fac,0)));o.stars=Math.floor(num(s.stars,0));
 o.mgr=Math.floor(num(s.mgr,0));o.sound=s.sound===0?0:1;o.last=num(s.last,Date.now());
 o.lv={};for(const k in f.lv)o.lv[k]=Math.max(1,Math.min(5000,Math.floor(num(s.lv&&s.lv[k],1,1))));
 return o;
}
function load(){
 let raw=null;
 try{raw=localStorage.getItem(SAVE_KEY)}catch(e){}
 if(!raw){S=fresh();return}
 let s=null;try{s=JSON.parse(raw)}catch(e){}
 if(s&&typeof s==='object'&&typeof s.v==='number'){
  while(s&&s.v<SAVE_V){const m=MIGRATE[s.v];s=m?m(s):null;if(s)s.v=(s.v|0)+1}
 }else s=null;
 if(!s||s.v>SAVE_V){
  try{localStorage.setItem(SAVE_KEY+'.old',raw)}catch(e){}
  S=fresh();saveNote='새 버전과 저장 형식이 맞지 않아 공장을 새로 열었어요. (예전 기록은 따로 보관했어요)';return;
 }
 S=fixSave(s);
}
function save(){S.last=Date.now();try{localStorage.setItem(SAVE_KEY,JSON.stringify(S))}catch(e){}}

// ---------- 업그레이드 ----------
const MS=[10,25,50,100];
function msCount(lv){let n=0;for(const m of MS)if(lv>=m)n++;if(lv>=200)n+=Math.floor(lv/100)-1;return n}
function nextMs(lv){for(const m of MS)if(lv<m)return m;return (Math.floor(lv/100)+1)*100}
function prevMs(lv){let p=1;for(const m of MS)if(lv>=m)p=m;if(lv>=200)p=Math.floor(lv/100)*100;return p}
const UP={
 drop:{n:'과일 비',ic:'🍓',base:10,d:L=>`한 번에 ${dropCount(L)}개 · ${TH().raw} 값 ×${(1+.1*(L-1)).toFixed(1)}`,ms:'매니저 2배 빠르게'},
 wash:{n:'세척기',ic:'🫧',base:15,d:L=>`${(1/procT(0,L)).toFixed(1)}개/초 · ${TH().prod} 값 +${Math.round(mval(L)*100)}%`,ms:'2배 빠르게'},
 mix:{n:'믹서',ic:'🌀',base:30,d:L=>`${(1/procT(1,L)).toFixed(1)}개/초 · ${TH().prod} 값 +${Math.round(mval(L)*100)}%`,ms:'2배 빠르게'},
 mold:{n:'젤리 틀',ic:'🍮',base:60,d:L=>`${(1/procT(2,L)).toFixed(1)}개/초 · ${TH().prod} 값 +${Math.round(mval(L)*100)}%`,ms:'2배 빠르게'},
 pack:{n:'포장기',ic:'🎁',base:150,d:L=>`${(1/procT(3,L)).toFixed(1)}개/초 · 포장하면 값 ×${packMult(L).toFixed(2)}`,ms:'2배 빠르게'},
 belt:{n:'벨트',ic:'➡️',base:25,d:L=>`${(beltV(L)/GAP).toFixed(1)}개/초 실어 날라요`,ms:'2배 빠르게'},
 store:{n:'창고',ic:'🏠',base:30,d:L=>`창고 ${whCap(L)}개 · 트럭에 싣기 ${Math.round(1/loadT(L))}개/초`,ms:'싣기 2배 빠르게'},
 truck:{n:'트럭',ic:'🚚',base:40,d:L=>`한 번에 ${truckCap(L)}개 · 왕복 ${tripT(L).toFixed(1)}초`,ms:'왕복 2배 빠르게'}
};
const UPK0=Object.keys(UP);
const upKeys=()=>UPK0.filter(k=>k!=='pack'||NM===4);
const packMult=L=>2*(1+.15*(L-1));
const MGR_BASE=80;
const mgrHire=()=>100*fm();
const GAP=26;
const PT0=[.5,.75,1,1.1];
const dropCount=L=>Math.min(3+(L-1),14);
const mval=L=>.2*(L-1); // 젤리 값에 더해지는 몫
const procT=(k,L)=>PT0[k]/((1+.12*(L-1))*Math.pow(2,msCount(L)));
const beltV=L=>Math.min(900,120*(1+.1*(L-1))*Math.pow(2,msCount(L)));
const truckCap=L=>10+4*(L-1);
const whCap=L=>20+8*(L-1);
const tripT=L=>Math.max(1.2,6/Math.pow(2,msCount(L))/(1+.04*(L-1)));
const mgrInt=L=>Math.max(.2,2.5/((1+.5*(S.perk.mgr||0))*(1+.1*(L-1))*Math.pow(2,msCount(L)+msCount(S.lv.drop))));
const loadT=L=>.05/((1+.1*(L-1))*Math.pow(2,msCount(L)));
// ---------- 공장(테마)·별 ----------
const fm=()=>Math.pow(10,S.fac);           // 공장이 바뀔 때마다 값·비용 10배(큰 숫자 재미)
const starMult=()=>1+.25*S.stars;          // 별 1개 = 모든 수익 +25%
const goal=()=>5e7*fm()*Math.pow(2.3,S.fac)*(S.fac>=3?20:1);   // 이 공장에서 이만큼 벌면 이사 가능(공장마다 값은 10배, 목표는 더 크게)
function starsFor(e){return e>=goal()?Math.floor(3*Math.sqrt(e/goal())):0}
function jellyValue(){const l=S.lv;return 2*(1+.1*(l.drop-1))*(1+.2*(l.wash+l.mix+l.mold-3))*(NM===4?packMult(l.pack):1)*fm()*starMult()*(golden()?5:1)}
function costN(base,L,n){return fm()*base*Math.pow(1.15,L-1)*(Math.pow(1.15,n)-1)/.15}
function maxN(base,L,c){const c0=fm()*base*Math.pow(1.15,L-1);return Math.max(1,Math.floor(Math.log(c*.15/c0+1)/Math.log(1.15)))}
let buyMode=1; // 1, 10, 0=MAX
function buyCount(base,L){return buyMode===0?maxN(base,L,S.coins):buyMode}
// 지금 제일 느린 곳 (과일 넣는 속도는 빼고)
function rates(){
 const l=S.lv;
 const r={wash:1/procT(0,l.wash),mix:1/procT(1,l.mix),mold:1/procT(2,l.mold),belt:beltV(l.belt)/GAP,truck:truckCap(l.truck)/(tripT(l.truck)+truckCap(l.truck)*loadT(l.store)+.3)};if(NM===4)r.pack=1/procT(3,l.pack);return r;
}
function slowest(){const r=rates();let k='wash';for(const q in r)if(r[q]<r[k])k=q;
 if(k==='truck'){const l=S.lv;if(truckCap(l.truck)*loadT(l.store)>tripT(l.truck))k='store'}return k}
function autoRate(){ // 매니저가 있을 때 1초에 버는 코인 (자리 비운 동안 계산에 씀)
 if(!S.mgr)return 0;
 const r=rates();let m=dropCount(S.lv.drop)/mgrInt(S.mgr);
 for(const q in r)m=Math.min(m,r[q]);
 return m*jellyValue();
}
let tapLog=[];
function shownRate(){
 const r=rates();let m=Infinity;for(const q in r)m=Math.min(m,r[q]);
 const now=performance.now();tapLog=tapLog.filter(t=>now-t.t<10000);
 let d=tapLog.reduce((a,t)=>a+t.n,0)/10;
 if(S.mgr)d+=dropCount(S.lv.drop)/mgrInt(S.mgr);
 return Math.min(m,d)*jellyValue()*(boosting()?2:1);
}
const boosting=()=>S.boost>Date.now();
const golden=()=>S.goldT>Date.now();
// ---------- 별 상점 ----------
// 별(S.stars)은 모은 개수라 수익 배율은 줄지 않고, 쓸 별(S.sp)만 줄어요.
const PERKS=[
 {k:'start',ic:'💰',n:'출발 자금',max:5,cost:L=>L+1,d:L=>L?`이사하면 ${fmt(startCoins(L,1))}×공장 배율 코인 들고 시작`:'이사할 때 코인을 들고 가요'},
 {k:'lv',ic:'🏗️',n:'튼튼한 기계',max:2,cost:L=>[3,6][L],d:L=>`이사하면 모든 강화 Lv.${START_LV[L]}부터 (다음: Lv.${START_LV[Math.min(2,L+1)]})`},
 {k:'mgr',ic:'🦎',n:'콩이 특훈',max:5,cost:L=>L+2,d:L=>`콩이가 늘 ×${(1+.5*L).toFixed(1)} 빠르게 (다음 ×${(1.5+.5*L).toFixed(1)})`},
 {k:'off',ic:'🌙',n:'콩이 야근',max:5,cost:L=>L+1,d:L=>`자리 비운 동안 최대 ${3+L}시간 (다음 ${4+L}시간)`},
 {k:'bal',ic:'🎈',n:'풍선 부르기',max:4,cost:L=>L+1,d:L=>`황금 풍선이 ${Math.round((1/Math.pow(.8,L)-1)*100)}% 더 자주 와요`}
];
const START_LV=[1,10,25];
const startCoins=(L,f)=>L?2000*Math.pow(3,L-1)*(f||1):0;
const COS=[
 {k:'rainbow',ic:'🌈',n:'무지개 벨트',cost:2,d:'벨트가 무지개색으로 반짝여요'},
 {k:'cat',ic:'🐱',n:'고양이 트럭',cost:2,d:'트럭에 고양이 귀와 수염이 생겨요'},
 {k:'crown',ic:'👑',n:'콩이 왕관',cost:1,d:'안전모 대신 반짝이는 왕관'},
 {k:'heart',ic:'💖',n:'하트 팡팡',cost:1,d:'팔고 올 때마다 하트가 퐁퐁'},
 {k:'twinkle',ic:'✨',n:'반짝 꼬리',cost:1,d:'떨어지는 재료에 반짝이 꼬리'}
];
const cosOn=k=>S.cos[k]===2;

// ---------- 소리 ----------
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
let lastSnd={};
function snd(kind){
 if(!S.sound||!AC)return;
 const now=AC.currentTime;if(lastSnd[kind]&&now-lastSnd[kind]<.06)return;lastSnd[kind]=now;
 const o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);
 const P={pop:[520,780,.08,'sine',.12],coin:[988,1319,.18,'square',.06],buy:[660,1320,.22,'triangle',.12],gem:[1200,1800,.3,'sine',.12],spill:[300,180,.15,'sawtooth',.04]}[kind];
 o.type=P[3];o.frequency.setValueAtTime(P[0],now);o.frequency.exponentialRampToValueAtTime(P[1],now+P[2]*.8);
 g.gain.setValueAtTime(P[4],now);g.gain.exponentialRampToValueAtTime(.001,now+P[2]);o.start(now);o.stop(now+P[2]+.02);
}

// ---------- 공장 배치 ----------
// 우주 사탕 공장 다음(2호점부터)은 포장기가 생기고, 홀수 바퀴에는 공장이 좌우로 뒤집혀요.
const PATH0=[[200,228],[200,252],[362,252],[362,342],[38,342],[38,432],[300,432]];
let PATH,SEGS,END,M,MIR=false,NM=3,ROUND=0;
const MX=x=>MIR?W-x:x, DIR=()=>MIR?-1:1;
function buildLayout(){
 ROUND=Math.floor(S.fac/3);NM=ROUND>=1?4:3;MIR=ROUND%2===1;
 PATH=PATH0.map(p=>[MX(p[0]),p[1]]);SEGS=[];END=0;
 for(let i=0;i<PATH.length-1;i++){const[a,b]=[PATH[i],PATH[i+1]];const len=Math.hypot(b[0]-a[0],b[1]-a[1]);SEGS.push({a,b,s:END,len});END+=len}
 const L=NM===4?[['wash',300,252],['mix',200,342],['mold',105,432],['pack',232,432]]:[['wash',300,252],['mix',200,342],['mold',170,432]];
 M=L.map(([k,x,y])=>({k,x:MX(x),y,cur:null,t:0,bump:0,s:0}));
 M.forEach(m=>{for(const g of SEGS){if(g.a[1]===g.b[1]&&g.a[1]===m.y&&m.x>=Math.min(g.a[0],g.b[0])&&m.x<=Math.max(g.a[0],g.b[0])){m.s=g.s+Math.abs(m.x-g.a[0]);break}}});
 items=[];if(typeof truck!=='undefined'){truck.x=MX(330);truck.st='dock';truck.n=0;truck.v=0}
}
function pos(s){for(const g of SEGS)if(s<=g.s+g.len){const t=(s-g.s)/g.len;return[g.a[0]+(g.b[0]-g.a[0])*t,g.a[1]+(g.b[1]-g.a[1])*t]}const p=PATH[PATH.length-1];return[p[0],p[1]]}
const FUN={top:110,bot:205,l1:20,l2:178,r1:380,r2:222,gate:222};
const WALLS=[[FUN.l1,FUN.top,FUN.l2,FUN.bot],[FUN.r1,FUN.top,FUN.r2,FUN.bot],[FUN.l2,FUN.bot,FUN.l2,FUN.gate],[FUN.r2,FUN.bot,FUN.r2,FUN.gate],[FUN.l2,FUN.gate,FUN.r2,FUN.gate]];
const HOP_CAP=50,FR=9;
const THEMES=[
 {n:'과일 공장',ic:'🍓',sign:'말랑 젤리 공장',prod:'젤리',raw:'과일',shape:0,
  colors:[['#ff5a6e','#ffd0d6'],['#ffa53a','#ffe0b8'],['#9b6bdc','#e4d4ff'],['#8fd657','#ddf5c4'],['#ffb3a0','#ffe6de']],
  sky:['#9fdcff','#d8f1ff'],wall:['#ffe9d6','#ffdcc4'],trim:'#ff8fb8',trimD:'#e0608f',ground:['#b8e68a','#9ad06e'],road:'#8a8796',
  up:{drop:['과일 비','🍓'],wash:['세척기','🫧'],mix:['믹서','🌀'],mold:['젤리 틀','🍮'],pack:['포장기','🎁'],belt:['벨트','➡️'],store:['창고','🏠'],truck:['트럭','🚚']},
  mc:[['#8fd3ff','#4aa8e0'],['#ffd76a','#e0a92a'],['#ff9fc4','#e0608f'],['#b6e88f','#6fb84a']],cab:['#ff8fb8','#e0608f']},
 {n:'초콜릿 공장',ic:'🍫',sign:'달콤 초콜릿 공장',prod:'초콜릿',raw:'카카오',shape:1,
  colors:[['#8b5a3c','#c89a78'],['#efe2cc','#fffaf0'],['#ff8fb0','#ffd0dc'],['#e0a040','#f6d49a'],['#6fc8a8','#cdf0e2']],
  sky:['#ffbf94','#fff0dc'],wall:['#f3dcc4','#ead0b4'],trim:'#a0623c',trimD:'#6e4325',ground:['#d9b38a','#c79d72'],road:'#7a6458',
  up:{drop:['카카오 비','🫘'],wash:['볶는 기계','🔥'],mix:['녹이는 솥','🍯'],mold:['초콜릿 틀','🍫'],pack:['리본 포장기','🎀'],belt:['벨트','➡️'],store:['창고','🏠'],truck:['트럭','🚚']},
  mc:[['#ffb38a','#d9784a'],['#f0cf9a','#b08050'],['#c98a6a','#8b5a3c'],['#ff9fb8','#d9607f']],cab:['#a0623c','#6e4325']},
 {n:'우주 사탕 공장',ic:'🚀',sign:'반짝 우주 사탕 공장',prod:'사탕',raw:'별',shape:2,night:1,
  colors:[['#ffd23f','#fff3b0'],['#6fc0ff','#d6efff'],['#ff7fc8','#ffd0ec'],['#a98bff','#e2d8ff'],['#6fe0a8','#d0f7e4']],
  sky:['#1d1b4a','#4a3d8f'],wall:['#ece6ff','#ddd4fa'],trim:'#8a6be0',trimD:'#5a3db0',ground:['#b9b2d6','#a49cc6'],road:'#5e5880',
  up:{drop:['별똥별 비','🌠'],wash:['별가루 체','✨'],mix:['소용돌이 믹서','🌀'],mold:['사탕 틀','🍬'],pack:['캡슐 포장기','🎁'],belt:['벨트','➡️'],store:['우주 창고','🛸'],truck:['로켓 트럭','🚀']},
  mc:[['#9fe8ff','#4ab8e0'],['#c8b0ff','#8a6be0'],['#ff9fd8','#e060a8'],['#ffe07a','#d0a020']],cab:['#8a6be0','#5a3db0']}
];
function jo(w,a,b){const c=w.charCodeAt(w.length-1),f=c>=0xAC00&&c<=0xD7A3?(c-0xAC00)%28:0;if(a==='으로')return w+(f&&f!==8?'으로':'로');return w+(f?a:b)}
const TH=()=>THEMES[S.fac%THEMES.length];
const SPOTS=['꽃밭','바닷가','눈 마을'];
function facName(f){const t=THEMES[f%THEMES.length],r=Math.floor(f/THEMES.length);return t.n+(r?` ${r+1}호점(${SPOTS[r%3]})`:'')}
const STARS=[];for(let i=0;i<40;i++)STARS.push([-300+Math.random()*1000,-200+Math.random()*420,Math.random()*6]);

// ---------- 상태 ----------
let fruits=[],items=[],parts=[],floats=[],clouds=[],gold=null,goldT=40;
const truck={st:'dock',x:330,dir:1,n:0,v:0,idle:0,acc:0,wheel:0,wait:0};
let beltOff=0,mgrT=0,mgrPress=0,time=0,spillMsgT=0,holding=null,holdT=0,goldNextT=45;
for(let i=0;i<7;i++)clouds.push({x:-250+Math.random()*(W+500),y:20+Math.random()*70,s:.6+Math.random()*.6});

function dropFruits(x,y,n){
 x=Math.max(40,Math.min(360,x));
 for(let i=0;i<n;i++){
  const spill=fruits.filter(f=>!f.spill).length>=HOP_CAP;
  fruits.push({x:x+(Math.random()-.5)*30,y:Math.min(y,80)-Math.random()*40-10,vx:(Math.random()-.5)*60,vy:Math.random()*40,t:Math.floor(Math.random()*5),spill,life:spill?1.6:0,rot:Math.random()*6});
  if(spill&&time-spillMsgT>3){spillMsgT=time;floats.push({x:200,y:150,txt:'넘쳐요! 벨트·기계를 빠르게!',t:0,c:'#e0503a',sz:17});snd('spill')}
 }
 snd('pop');
}
function physics(dt){
 const G=900;
 for(const f of fruits){
  f.vy+=G*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.rot+=f.vx*dt*.05;
  if(f.spill){f.life-=dt;if(f.y>FUN.top-12&&f.vy>0&&!f.out){f.out=1;f.vy=-200-Math.random()*100;f.vx=(f.x<200?-1:1)*(120+Math.random()*100)}continue}
  for(const w of WALLS){
   const[x1,y1,x2,y2]=w,dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;
   let t=((f.x-x1)*dx+(f.y-y1)*dy)/l2;t=Math.max(0,Math.min(1,t));
   const px=x1+dx*t,py=y1+dy*t;let nx=f.x-px,ny=f.y-py;const d=Math.hypot(nx,ny);
   if(d<FR&&d>0){nx/=d;ny/=d;f.x=px+nx*FR;f.y=py+ny*FR;const vn=f.vx*nx+f.vy*ny;if(vn<0){f.vx-=1.25*vn*nx;f.vy-=1.25*vn*ny;f.vx*=.96;f.vy*=.96}}
  }
  if(f.x<FR)f.x=FR;if(f.x>W-FR)f.x=W-FR;
 }
 const live=fruits.filter(f=>!f.spill);
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j];let dx=b.x-a.x,dy=b.y-a.y;const d2=dx*dx+dy*dy;
  if(d2<4*FR*FR&&d2>.0001){const d=Math.sqrt(d2),o=(2*FR-d)/2;dx/=d;dy/=d;a.x-=dx*o;a.y-=dy*o;b.x+=dx*o;b.y+=dy*o;
   const rv=(b.vx-a.vx)*dx+(b.vy-a.vy)*dy;if(rv<0){const im=rv*.6;a.vx+=im*dx;a.vy+=im*dy;b.vx-=im*dx;b.vy-=im*dy}}
 }
 fruits=fruits.filter(f=>!f.spill||(f.life>0&&f.y<H));
 // 깔때기 아래 문: 벨트 앞이 비면 하나씩 벨트로
 const last=items.length?items[items.length-1]:null;
 if(!last||last.s>=GAP){
  let best=null;for(const f of live)if(f.y>FUN.bot&&Math.abs(f.x-200)<24&&(!best||f.y>best.y))best=f;
  if(best){fruits.splice(fruits.indexOf(best),1);items.push({s:0,t:best.t,stage:0,inM:null,wob:0})}
 }
}
function updateFactory(dt){
 const l=S.lv,v=beltV(l.belt);
 beltOff=(beltOff+v*dt)%28;
 for(let i=0;i<items.length;i++){
  const it=items[i];it.wob+=dt;
  if(it.inM!==null)continue;
  let ns=it.s+v*dt;if(i>0)ns=Math.min(ns,items[i-1].s-GAP);
  const k=it.stage;
  if(k<NM){const m=M[k];if(it.s<=m.s+.001&&ns>=m.s){if(!m.cur){ns=m.s;it.inM=k;m.cur=it;m.t=0}else ns=Math.min(ns,m.s-GAP)}}
  if(ns>=END){if(S.wh<whCap(l.store)){it.done=1;S.wh++;S.whV+=jellyValue();parts.push({k:'pf',x:PATH[PATH.length-1][0],y:432,t:0,c:TH().colors[it.t][0]})}else ns=END}
  it.s=Math.max(it.s,ns);
 }
 items=items.filter(it=>!it.done);
 M.forEach((m,k)=>{m.bump=Math.max(0,m.bump-dt*4);if(m.cur){m.t+=dt;if(m.t>=procT(k,l[m.k])){const it=m.cur;it.stage++;it.inM=null;it.s+=.01;m.cur=null;m.bump=1;if(k===NM-1)sparkle(m.x+30*DIR(),m.y-6,3)}}});
 // 트럭
 const cap=truckCap(l.truck),T=tripT(l.truck),dock=MX(330),d=DIR(),exitX=MIR?Math.min(-80,-view.ox/view.s-70):Math.max(480,(view.w-view.ox)/view.s+70),sp=2*Math.abs(exitX-dock)/T;
 truck.wheel+=(truck.st==='dock'?0:sp*dt/10);
 if(truck.st==='dock'){
  truck.acc+=dt;let moved=false;
  const LT=loadT(l.store);
  while(truck.acc>=LT&&S.wh>0&&truck.n<cap){truck.acc-=LT;const av=S.whV/S.wh;S.wh--;S.whV-=av;if(S.wh<=0){S.wh=0;S.whV=0}truck.n++;truck.v+=av;moved=true;if(Math.random()<.35)parts.push({k:'hop',x:dock,y:470,t:0,c:TH().colors[Math.floor(Math.random()*5)][0]})}
  if(!moved&&truck.acc>LT)truck.acc=LT;
  truck.idle=moved?0:truck.idle+dt;if(truck.n>0)truck.wait+=dt;
  if(truck.n>=cap||(truck.n>0&&(truck.idle>1.5||truck.wait>4))){truck.st='go';truck.wait=0}
 }else if(truck.st==='go'){
  truck.x+=d*sp*dt;
  if((truck.x-exitX)*d>0){sell();truck.st='back';truck.x=exitX}
 }else{
  truck.x-=d*sp*dt;if((truck.x-dock)*d<=0){truck.x=dock;truck.st='dock';truck.idle=0;truck.acc=0}
 }
 // 매니저
 if(S.mgr){mgrT+=dt;mgrPress=Math.max(0,mgrPress-dt*3);const iv=mgrInt(S.mgr);if(mgrT>=iv){mgrT=0;mgrPress=1;dropFruits(40+Math.random()*320,0,dropCount(l.drop))}}
}
function sell(){
 const v=truck.v;truck.n=0;truck.v=0;if(v<=0)return;
 addCoins(v);
 floats.push({x:MX(350),y:520,txt:'+'+fmt(v),t:0,c:'#d08a00',sz:24});
 const cr=$('cMoney').getBoundingClientRect(),gr=cv.getBoundingClientRect(),ex=(cr.left+30-gr.left-view.ox)/view.s,ey=(cr.top+cr.height/2-gr.top-view.oy)/view.s;
 for(let i=0;i<Math.min(12,3+Math.log2(v+1));i++)parts.push({k:'coin',x:380,y:560,t:-i*.05,sx:MIR?Math.max(20,-view.ox/view.s+20):Math.min(380,(view.w-view.ox)/view.s-20),sy:560,ex,ey});
 if(cosOn('heart'))for(let i=0;i<6;i++)parts.push({k:'heart',x:MX(340+Math.random()*40),y:550,vx:(Math.random()-.5)*60,vy:-60-Math.random()*60,t:-i*.06});
 snd('coin');
}
function addCoins(v){S.coins+=v;S.earned+=v;S.runEarned+=v;const b=$('vMoney');b.classList.add('pop');setTimeout(()=>b.classList.remove('pop'),150)}
function sparkle(x,y,n){for(let i=0;i<n;i++)parts.push({k:'star',x,y,vx:(Math.random()-.5)*120,vy:-60-Math.random()*80,t:0})}
function updateParts(dt){
 for(const p of parts){p.t+=dt;if(p.k==='star'||p.k==='heart'){if(p.t>0){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.k==='star'?200:-20)*dt}}}
 if(cosOn('twinkle'))for(const f of fruits)if(f.vy>150&&Math.random()<.08)parts.push({k:'tw',x:f.x,y:f.y-6,t:0});
 parts=parts.filter(p=>p.k==='coin'?p.t<.8:p.k==='heart'?p.t<1.2:p.t<.7);
 for(const f of floats){f.t+=dt;f.y-=30*dt}
 floats=floats.filter(f=>f.t<1.6);
 for(const c of clouds){c.x+=c.s*8*dt;if(c.x>W+260)c.x=-260}
 // 황금 풍선 과일 (누르면 보석)
 goldNextT-=dt;
 if(!gold&&goldNextT<=0){gold={x:-30,y:62+Math.random()*30,t:0};goldNextT=(50+Math.random()*40)*Math.pow(.8,S.perk.bal||0)}
 if(gold){gold.t+=dt;gold.x+=45*dt;if(gold.x>W+40)gold=null}
}

// ---------- 그리기 ----------
function drawFruit(c,x,y,t,stage,rot,s){
 s=s||1;const[col,lt]=TH().colors[t],sh=TH().shape;
 c.save();c.translate(x,y);c.scale(s,s);
 if(stage<=1){
  c.rotate(rot||0);
  c.fillStyle=col;
  if(sh===1){el(c,0,0,10,7.5);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1.5;c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(0,-3,6,0);c.stroke();c.fillStyle='rgba(255,255,255,.55)';el(c,-4,-3.5,2.6,1.6,-.3)}
  else if(sh===2){star(c,0,0,11,col);c.fillStyle='rgba(255,255,255,.7)';el(c,-2.5,-3,2,1.4,-.5)}
  else{
  if(t===2){el(c,-4,2,5.5,5.5);el(c,4,2,5.5,5.5);el(c,0,-4,5.5,5.5)}else el(c,0,0,9,t===0?8.5:9);
  if(t===0){c.fillStyle='#ffe9a8';for(const p of[[-3,-1],[3,0],[0,3],[-4,3],[4,4]])el(c,p[0],p[1],1,1.3)}
  c.fillStyle='rgba(255,255,255,.7)';el(c,-3,-4,2.6,1.8,-.5);
  c.fillStyle='#5bb85a';el(c,2,-9,4,2,-.5);}
  if(stage===1){c.rotate(-(rot||0));c.strokeStyle='rgba(120,200,255,.9)';c.lineWidth=1.5;c.beginPath();c.arc(0,0,11,0,7);c.stroke();star(c,9,-8,3.2,'#fff')}
 }else if(stage===2){
  c.fillStyle=col;c.globalAlpha=.85;c.beginPath();c.moveTo(0,-11);c.bezierCurveTo(8,-3,9,8,0,8);c.bezierCurveTo(-9,8,-8,-3,0,-11);c.fill();c.globalAlpha=1;
  c.fillStyle='rgba(255,255,255,.8)';el(c,-3,1,1.8,2.6);el(c,3,-2,1.2,1.2);
 }else{
  if(stage>=4){rr(c,-12,-12,24,22,5);c.fillStyle=lt;c.fill();c.strokeStyle=col;c.lineWidth=2;c.stroke();c.fillStyle=col;c.fillRect(-2.5,-12,5,22);c.fillRect(-12,-3,24,5);el(c,-5,-14,5,3.5,-.4);el(c,5,-14,5,3.5,.4);c.fillStyle='#3b2414';el(c,-6,4,1.3,1.6);el(c,6,4,1.3,1.6);c.restore();return}
  if(sh===1){rr(c,-11,-10,22,19,4);c.fillStyle=col;c.fill();c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=1.2;ln(c,0,-10,0,-6);ln(c,-11,-4,-7,-4);ln(c,7,-4,11,-4);c.fillStyle='rgba(255,255,255,.4)';rr(c,-9,-8,6,3,1.5);c.fill()}
  else if(sh===2){c.fillStyle=lt;for(const d of[-1,1]){c.beginPath();c.moveTo(d*8,0);c.lineTo(d*15,-6);c.lineTo(d*15,6);c.closePath();c.fill()}
   c.fillStyle=col;el(c,0,0,10,10);c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=2;c.beginPath();c.arc(0,0,6,-2.5,-.6);c.stroke();c.fillStyle='rgba(255,255,255,.75)';el(c,-4,-5,2.2,1.6,-.5)}
  else{
  c.fillStyle=col;c.globalAlpha=.92;c.beginPath();c.moveTo(-11,7);c.quadraticCurveTo(-12,-11,0,-11);c.quadraticCurveTo(12,-11,11,7);c.closePath();c.fill();c.globalAlpha=1;
  c.fillStyle=lt;el(c,0,7,11,2.6);
  c.fillStyle='rgba(255,255,255,.75)';el(c,-5,-5,2.4,3.6,.3);}
  const ink=(sh===1&&(t===0))?'#fff3e0':'#3b2414';c.fillStyle=ink;el(c,-3.5,-1,1.4,1.7);el(c,3.5,-1,1.4,1.7);
  c.strokeStyle=ink;c.lineWidth=1.2;c.beginPath();c.arc(0,1.5,2,.3,2.8);c.stroke();
 }
 c.restore();
}
function heart(c,x,y,r){c.fillStyle='#ff6fa5';c.beginPath();c.moveTo(x,y+r);c.bezierCurveTo(x-r*1.6,y-r*.2,x-r*.6,y-r*1.4,x,y-r*.5);c.bezierCurveTo(x+r*.6,y-r*1.4,x+r*1.6,y-r*.2,x,y+r);c.fill()}
function star(c,x,y,r,col){c.fillStyle=col;c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr2=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2)}c.fill()}
function txt(c,s,x,y,sz,col,al,stroke){c.font=`${sz}px Jua, "Apple SD Gothic Neo", sans-serif`;c.textAlign=al||'center';c.textBaseline='middle';if(stroke){c.lineWidth=4;c.strokeStyle=stroke;c.lineJoin='round';c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y)}
function drawBG(c){
 const T=TH();
 let g=c.createLinearGradient(0,0,0,240);g.addColorStop(0,T.sky[0]);g.addColorStop(1,T.sky[1]);c.fillStyle=g;c.fillRect(-600,0,W+1200,240);c.fillStyle=T.sky[0];c.fillRect(-600,-600,W+1200,600);
 if(T.night){for(const p of STARS){c.globalAlpha=.5+.5*Math.sin(time*2+p[2]);star(c,p[0],p[1],p[2]>3?3:2,'#fff');c.globalAlpha=1}
  c.fillStyle='#ffb36b';el(c,60,50,16,16);c.strokeStyle='#ffe0b0';c.lineWidth=3;c.beginPath();c.ellipse(60,50,26,7,-.3,0,7);c.stroke();
  c.fillStyle='#8fd3ff';el(c,340,80,9,9)}
 else{c.fillStyle=S.fac%3===1?'#fff6ea':'#fff';for(const cl of clouds){el(c,cl.x,cl.y,22,10);el(c,cl.x+14,cl.y-5,14,10);el(c,cl.x-14,cl.y-2,12,8)}}
 // 공장 안
 c.fillStyle=T.wall[0];c.fillRect(-600,232,W+1200,250);
 c.fillStyle=T.wall[1];for(let x=-600;x<W+600;x+=40)c.fillRect(x,232,20,250);
 c.fillStyle=T.trim;c.fillRect(-600,228,W+1200,6);
 // 땅·길
 c.fillStyle=T.ground[0];c.fillRect(-600,482,W+1200,900);
 c.fillStyle=T.ground[1];for(let x=-590;x<W+600;x+=34){el(c,x,500+((x*7)%20),5,2.5)}
 if(ROUND>=1){const v=ROUND%3;
  if(v===1){c.fillStyle='#f3dca0';c.fillRect(-600,482,W+1200,78);c.fillStyle='#6cc6f0';c.fillRect(-600,600,W+1200,300);c.fillStyle='#bfe9ff';for(let x=-600;x<W+600;x+=24)el(c,x+((time*10)%24),606,8,3);
   c.fillStyle='#ffb3c8';for(let x=-580;x<W+600;x+=90){star(c,x,520+((x*13)%30),6,'#ff9aa8')}c.fillStyle='#fff';for(let x=-560;x<W+600;x+=130)el(c,x,540,5,3)}
  else if(v===2){c.fillStyle='#f4f8ff';c.fillRect(-600,482,W+1200,78);c.fillRect(-600,608,W+1200,300);c.fillStyle='#dbe6f5';for(let x=-590;x<W+600;x+=34)el(c,x,500+((x*7)%20),6,2.5);
   c.fillStyle='rgba(255,255,255,.9)';for(let i=0;i<30;i++){const x=((i*53+time*12)%(W+200))-100,y=((i*37+time*(20+i%5*6))%480);el(c,x,y,2.2,2.2)}
   for(const tx of[-60,250,460]){c.fillStyle='#5fa86a';c.beginPath();c.moveTo(tx,470);c.lineTo(tx+18,470);c.lineTo(tx+9,440);c.closePath();c.fill();c.fillStyle='#fff';el(c,tx+9,444,5,2.5)}}
  else{for(let x=-580;x<W+600;x+=28){c.fillStyle=['#ff8fb8','#ffd23f','#b98bff','#fff'][(x/28|0)&3];const y=505+((x*17)%45);for(let k=0;k<5;k++)el(c,x+Math.cos(k*1.26)*3.5,y+Math.sin(k*1.26)*3.5,2.6,2.6);c.fillStyle='#ffe066';el(c,x,y,2,2)}}
 }
 c.fillStyle=T.road;c.fillRect(-600,560,W+1200,48);c.fillStyle='#fff';for(let x=-600;x<W+600;x+=40)c.fillRect(x+6,582,20,4);
 // 간판
 c.save();if(MIR)c.translate(186,0);rr(c,14,496,196,40,14);c.fillStyle='#fff8ec';c.fill();c.strokeStyle=T.trim;c.lineWidth=4;c.stroke();
 c.fillStyle='#c98a55';c.fillRect(60,536,8,22);c.fillRect(156,536,8,22);
 txt(c,T.sign,124,517,T.sign.length>8?16:20,T.trimD);drawFruit(c,36,517,0,3,0,1.1);c.restore();
}
function drawFunnel(c){
 c.fillStyle='#e7dbe6';c.strokeStyle='#b9a3b6';c.lineWidth=3;
 c.beginPath();c.moveTo(FUN.l1-8,FUN.top-6);c.lineTo(FUN.l1,FUN.top);c.lineTo(FUN.l2,FUN.bot);c.lineTo(FUN.l2,FUN.gate+4);c.lineTo(FUN.l2-10,FUN.gate+4);c.lineTo(FUN.l2-10,FUN.bot+6);c.lineTo(FUN.l1-8,FUN.top+6);c.closePath();c.fill();c.stroke();
 c.beginPath();c.moveTo(FUN.r1+8,FUN.top-6);c.lineTo(FUN.r1,FUN.top);c.lineTo(FUN.r2,FUN.bot);c.lineTo(FUN.r2,FUN.gate+4);c.lineTo(FUN.r2+10,FUN.gate+4);c.lineTo(FUN.r2+10,FUN.bot+6);c.lineTo(FUN.r1+8,FUN.top+6);c.closePath();c.fill();c.stroke();
 const n=fruits.filter(f=>!f.spill).length;
 txt(c,`${n}/${HOP_CAP}`,FUN.r1-30,FUN.top+22,13,n>=HOP_CAP?'#e0503a':'#9a7f94');
}
function drawBelt(c){
 c.lineCap='round';c.lineJoin='round';
 c.strokeStyle='#6f6a7a';c.lineWidth=20;c.beginPath();PATH.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
 c.strokeStyle='#9b97a6';c.lineWidth=14;c.stroke();
 if(cosOn('rainbow')){const g=c.createLinearGradient(0,0,W,0);for(let i=0;i<=6;i++)g.addColorStop(i/6,`hsl(${(i*60+time*90)%360},90%,72%)`);c.strokeStyle=g}else c.strokeStyle='#c5c1ce';c.lineWidth=14;c.setLineDash([6,8]);c.lineDashOffset=-beltOff;c.stroke();c.setLineDash([]);
}
function drawItems(c){for(const it of items){if(it.inM!==null)continue;const[x,y]=pos(it.s);const b=Math.sin(it.wob*10)*.8;drawFruit(c,x,y-8+b,it.t,it.stage,0,1)}}
function face(c,x,y,happy){
 if(happy){c.strokeStyle='#3b2414';c.lineWidth=2.2;c.beginPath();c.arc(x-9,y+1,3.5,Math.PI*1.1,Math.PI*1.9);c.stroke();c.beginPath();c.arc(x+9,y+1,3.5,Math.PI*1.1,Math.PI*1.9);c.stroke()}
 else{c.fillStyle='#3b2414';el(c,x-9,y,2.6,3.2);el(c,x+9,y,2.6,3.2);c.fillStyle='#fff';el(c,x-8,y-1,1,1);el(c,x+10,y-1,1,1)}
 c.fillStyle='rgba(255,110,120,.5)';el(c,x-15,y+6,4,2.5);el(c,x+15,y+6,4,2.5);
 c.strokeStyle='#3b2414';c.lineWidth=2;c.beginPath();c.arc(x,y+5,3,.2,Math.PI-.2);c.stroke();
}
let slowK='';
function drawMachines(c){
 M.forEach((m,k)=>{
  const busy=!!m.cur,sh=busy?Math.sin(time*45)*1.4:0,sq=m.bump*3;
  c.save();c.translate(m.x+sh,m.y);
  c.fillStyle='rgba(0,0,0,.12)';el(c,0,14,38,6);
  const[mc,md]=TH().mc[k];
  rr(c,-34,-48+sq,68,62-sq,14);c.fillStyle=mc;c.fill();c.strokeStyle=md;c.lineWidth=3;c.stroke();
  c.fillStyle='rgba(255,255,255,.35)';rr(c,-28,-43+sq,20,8,4);c.fill();
  // 기계마다 머리 장식
  if(k===0){c.fillStyle='#d6efff';rr(c,-14,-58+sq,28,10,5);c.fill();c.strokeStyle=md;c.lineWidth=2;c.stroke();
   if(busy){c.fillStyle='rgba(255,255,255,.85)';for(let i=0;i<4;i++){const a=(time*2+i*.7)%1.4;el(c,-14+i*9,-62-a*22,2.5+a*2,2.5+a*2)}}}
  else if(k===1){c.fillStyle='rgba(255,255,255,.7)';rr(c,-12,-70+sq,24,24,6);c.fill();c.strokeStyle=md;c.lineWidth=2;c.stroke();
   const a=busy?time*14:0;c.fillStyle='#ff9f6b';c.globalAlpha=.8;el(c,0,-54+sq,9,5);c.globalAlpha=1;c.strokeStyle='#7a5a40';c.lineWidth=2;ln(c,-Math.cos(a)*8,-58+sq,Math.cos(a)*8,-58+sq)}
  else if(k===3){c.fillStyle='#fff';rr(c,-12,-66+sq,24,18,4);c.fill();c.strokeStyle=md;c.lineWidth=2;c.stroke();c.fillStyle=md;c.fillRect(-2,-66+sq,4,18);el(c,-5,-68+sq,5,3,-.4);el(c,5,-68+sq,5,3,.4)}
  else{c.fillStyle='#fff0f6';rr(c,-16,-62+sq,32,16,6);c.fill();c.strokeStyle=md;c.lineWidth=2;c.stroke();drawFruit(c,0,-54+sq,0,3,0,.75)}
  face(c,0,-22+sq,busy);
  // 레벨
  rr(c,-30,0,32,14,7);c.fillStyle='#fff';c.fill();txt(c,'Lv.'+S.lv[m.k],-14,7.5,11,'#3b2414');
  c.restore();
  if(slowK===m.k)slowBadge(c,m.x+DIR()*(k>=2?44:34)*(NM===4&&k===2?-1:1),m.y-(k>=2?62:66));
 });
}
function slowBadge(c,x,y){const b=Math.sin(time*5)*2;rr(c,x-26,y-10+b,52,20,10);c.fillStyle='#ff8a65';c.fill();txt(c,'느려요!',x,y+b,13,'#fff')}
function drawWarehouse(c){
 const cap=whCap(S.lv.store);
 const wx=MX(350);
 c.fillStyle='#fff8ec';c.strokeStyle=TH().trimD;c.lineWidth=3;rr(c,wx-44,384,88,94,8);c.fill();c.stroke();
 c.fillStyle=TH().trim;c.beginPath();c.moveTo(wx-52,388);c.lineTo(wx,356);c.lineTo(wx+52,388);c.closePath();c.fill();
 txt(c,'창고',wx,376,13,'#fff');
 // 쌓인 젤리
 const show=Math.min(12,Math.ceil(S.wh/cap*12));
 for(let i=0;i<show;i++){const cx2=wx-28+(i%4)*19,cy2=462-Math.floor(i/4)*16;drawFruit(c,cx2,cy2,i%5,NM,0,.8)}
 txt(c,`${S.wh}/${cap}`,wx,400,14,S.wh>=cap?'#e0503a':'#7a5a40');
 if(slowK==='store')slowBadge(c,wx,342);
}
function drawTruck(c){
 const x=truck.x,y=588,cap=truckCap(S.lv.truck);
 c.save();c.translate(x,y);c.scale(DIR(),1);
 c.fillStyle='rgba(0,0,0,.15)';el(c,0,2,50,6);
 c.fillStyle='#fff8ec';c.strokeStyle='#c98a55';c.lineWidth=3;rr(c,-50,-50,62,40,8);c.fill();c.stroke();
 const sh=Math.min(6,Math.ceil(truck.n/cap*6));for(let i=0;i<sh;i++)drawFruit(c,-38+(i%3)*18,-20-Math.floor(i/3)*14,(i+2)%5,NM,0,.7);
 c.fillStyle=TH().cab[0];c.strokeStyle=TH().cab[1];
 if(cosOn('cat')){for(const ex of[18,40]){c.beginPath();c.moveTo(ex-6,-38);c.lineTo(ex,-50);c.lineTo(ex+6,-38);c.closePath();c.fill();c.stroke()}}
 rr(c,12,-40,38,30,10);c.fill();c.stroke();
 if(cosOn('cat')){c.strokeStyle='#3b2414';c.lineWidth=1.2;for(const d of[-2,2])ln(c,44,-17,54,-17+d*2);}
 c.fillStyle='#d8f1ff';rr(c,26,-36,18,12,4);c.fill();
 c.fillStyle='#3b2414';el(c,40,-21,1.8,2.2);el(c,32,-21,1.8,2.2);c.fillStyle='rgba(255,110,120,.6)';el(c,46,-17,3,2);
 c.fillStyle='#ffe066';el(c,49,-14,3,3);
 for(const wx of[-34,30]){c.fillStyle='#3b2414';el(c,wx,-8,9,9);c.fillStyle='#ccc';el(c,wx,-8,4,4);c.strokeStyle='#888';c.lineWidth=2;const a=truck.wheel;ln(c,wx-Math.cos(a)*4,-8-Math.sin(a)*4,wx+Math.cos(a)*4,-8+Math.sin(a)*4)}
 c.restore();
 if(truck.st==='dock')txt(c,`${truck.n}/${cap}`,x-19*DIR(),y-60,13,'#7a5a40');
 if(slowK==='truck'&&Math.abs(truck.x-200)<220)slowBadge(c,x+22*DIR(),y-74);
}
function drawManager(c){
 const x=MX(92),y=320,d=DIR();
 c.fillStyle='#e7c9a8';rr(c,MX(95)-55,y,110,10,5);c.fill();
 if(!S.mgr){
  c.setLineDash([5,5]);c.strokeStyle='#c98a55';c.lineWidth=2;rr(c,MX(94)-42,y-62,84,58,12);c.stroke();c.setLineDash([]);
  txt(c,'매니저',MX(94),y-40,15,'#a06a3a');txt(c,'구해요!',MX(94),y-20,15,'#a06a3a');
  return;
 }
 // 버튼
 c.fillStyle='#8a8796';rr(c,MX(135)-7,y-22,14,22,3);c.fill();
 c.fillStyle='#ff5a6e';el(c,MX(135),y-24+mgrPress*3,9,4);
 c.save();c.translate(x-6*d,y-1);c.scale(.62*d,.62);
 gecko(c,'crested',time*20,false,mgrPress>.5?'blink':'',EVO.crested[0].p);
 if(cosOn('crown')){c.fillStyle='#ffd23f';c.beginPath();c.moveTo(18,-42);c.lineTo(20,-62);c.lineTo(27,-50);c.lineTo(33,-66);c.lineTo(39,-50);c.lineTo(46,-62);c.lineTo(48,-42);c.closePath();c.fill();c.fillStyle='#ff5a8a';el(c,33,-48,3,3);c.fillStyle='#7fd0ff';el(c,23,-46,2,2);el(c,43,-46,2,2)}
 else{ // 안전모
 c.fillStyle='#ffd23f';c.beginPath();c.arc(32,-40,15,Math.PI,0);c.fill();c.fillRect(14,-41,36,4);}
 c.restore();
 txt(c,'Lv.'+S.mgr,MX(70),y+18,11,'#7a5a40');
 if(mgrPress>.6)txt(c,'영차!',MX(118),y-56,14,'#e0608f');
}
function drawParts(c){
 for(const p of parts){
  if(p.k==='star'){c.globalAlpha=1-p.t/.7;star(c,p.x,p.y,5,'#ffe066');c.globalAlpha=1}
  else if(p.k==='coin'){if(p.t<0)continue;const t=p.t/.8,x=p.sx+(p.ex-p.sx)*t,y=p.sy+(p.ey-p.sy)*t-Math.sin(t*Math.PI)*120;c.fillStyle='#ffc83d';el(c,x,y,7,7);c.fillStyle='#ffe58a';el(c,x-1,y-1,4,4)}
  else if(p.k==='pf'){c.globalAlpha=1-p.t/.7;c.strokeStyle=p.c;c.lineWidth=2;c.beginPath();c.arc(p.x,p.y-8,6+p.t*30,0,7);c.stroke();c.globalAlpha=1}
  else if(p.k==='hop'){const t=p.t/.7;drawFruit(c,p.x,p.y+t*60-Math.sin(t*Math.PI)*30,0,3,0,.6)}
  else if(p.k==='heart'){if(p.t<0)continue;c.globalAlpha=Math.max(0,1-p.t/1.2);heart(c,p.x,p.y,7);c.globalAlpha=1}
  else if(p.k==='tw'){c.globalAlpha=1-p.t/.7;star(c,p.x,p.y,3.5,'hsl('+((time*200+p.x)%360)+',100%,80%)');c.globalAlpha=1}
  else if(p.k==='rip'){c.globalAlpha=1-p.t/.7;c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(p.x,p.y,8+p.t*40,0,7);c.stroke();c.globalAlpha=1}
 }
 for(const f of floats){c.globalAlpha=Math.min(1,(1.6-f.t)*2);txt(c,f.txt,f.x,f.y,f.sz||18,f.c,'center','#fff');c.globalAlpha=1}
}
function drawGold(c){
 if(!gold)return;const y=gold.y+Math.sin(gold.t*3)*6;
 c.strokeStyle='#c9a64a';c.lineWidth=1.5;ln(c,gold.x,y+14,gold.x+Math.sin(gold.t*2)*4,y+34);
 c.fillStyle='#ffd23f';el(c,gold.x,y,14,15);c.fillStyle='#fff3b0';el(c,gold.x-5,y-5,4,6,.3);
 star(c,gold.x,y+1,7,'#fff');txt(c,'💎',gold.x+16,y-14,12,'#000');
}
function drawTut(c){
 if(S.tut>0)return;
 const y=96+Math.sin(time*4)*6;
 rr(c,110,y-46,180,34,14);c.fillStyle='#fff8ec';c.fill();c.strokeStyle='#ff8fb8';c.lineWidth=3;c.stroke();
 txt(c,'하늘을 톡톡 눌러요!',200,y-29,17,'#e0608f');
 c.fillStyle='#ffe0c8';c.strokeStyle='#c98a55';c.lineWidth=2;el(c,200,y+10,9,12);c.stroke&&0;
 c.fillRect(196,y+14,8,18);
}
let view={s:1,ox:0,oy:0,w:0,h:0};
function draw(){
 const c=cx,dpr=Math.min(2,window.devicePixelRatio||1);
 c.setTransform(dpr,0,0,dpr,0,0);
 // 화면 밖 여백도 하늘/잔디로 채우기
 c.fillStyle=TH().ground[0];c.fillRect(0,0,view.w,view.h);
 c.setTransform(dpr*view.s,0,0,dpr*view.s,dpr*view.ox,dpr*view.oy);
 drawBG(c);drawFunnel(c);
 for(const f of fruits){if(f.spill)c.globalAlpha=Math.max(0,f.life/1.6);drawFruit(c,f.x,f.y,f.t,0,f.rot,1);c.globalAlpha=1}
 drawBelt(c);drawManager(c);drawItems(c);drawMachines(c);drawWarehouse(c);drawTruck(c);drawGold(c);drawParts(c);drawTut(c);
 if(golden())txt(c,`🌟 황금 시간 ×5 ${Math.ceil((S.goldT-Date.now())/1000)}초`,W-8,70,14,'#d08a00','right','#fff');
 if(boosting()){txt(c,`⚡ 2배 속도 ${Math.ceil((S.boost-Date.now())/1000)}초`,W-8,52,14,'#e0608f','right','#fff')}
}

// ---------- 화면 맞추기 ----------
// 세로 화면 전용: 넓은 화면은 가운데 세로 기둥으로, 휴대폰·태블릿을 가로로 들면 돌려 달라고 안내해요.
const TOUCH=matchMedia('(pointer:coarse)').matches;
function layout(){
 const app=$('app'),vw=innerWidth,vh=innerHeight;
 app.style.setProperty('--mw',Math.round(Math.max(340,vh*.62))+'px');
 app.style.setProperty('--ph',Math.round(Math.max(190,Math.min(vh*.36,360)))+'px');
 $('ovRotate').classList.toggle('show',TOUCH&&vw>vh);
 // 태블릿처럼 넓은 세로 화면은 글씨와 단추도 함께 키워요
 const aw=Math.min(vw,Math.max(340,vh*.62)),z=Math.min(1.6,Math.max(1,aw/430));for(const id of['hud','panel'])$(id).style.zoom=z;
 requestAnimationFrame(sizeCanvas);
}
function lockPortrait(){try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('portrait').catch(()=>{})}catch(e){}}
function sizeCanvas(){
 const r=$('game').getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
 view.w=r.width;view.h=r.height;
 // 보이는 세계: 위 하늘 일부(y 40)부터 길(y 612)까지만 맞춰서 세로 화면을 꽉 채워요
 const VT=40,VH=572;view.s=Math.min(r.width/W,r.height/VH);
 view.ox=(r.width-W*view.s)/2;view.oy=(r.height-VH*view.s)/2-VT*view.s;
}
addEventListener('resize',layout);

// ---------- 입력 ----------
function toWorld(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left-view.ox)/view.s,(e.clientY-r.top-view.oy)/view.s]}
function hitMachine(x,y){for(const m of M)if(Math.abs(x-m.x)<36&&y>m.y-70&&y<m.y+16)return m.k;
 const ux=MX(x);if(ux>300&&y>350&&y<480)return 'store';if(Math.abs(x-truck.x)<55&&y>530&&y<600)return 'truck';
 if(ux>40&&ux<160&&y>250&&y<330)return 'mgr';return null}
function tapDrop(x,y){
 const n=dropCount(S.lv.drop);dropFruits(x,y,n);tapLog.push({t:performance.now(),n});
 parts.push({k:'rip',x,y:Math.min(y,200),t:0});
 S.taps++;if(S.tut===0&&S.taps>=3){S.tut=1}
}
cv.addEventListener('pointerdown',e=>{
 audio();e.preventDefault();
 const[x,y]=toWorld(e);
 if(gold&&Math.hypot(x-gold.x,y-gold.y)<30){const g=1+(Math.random()<.3?1:0);S.gems+=g;let tx='💎+'+g;if(Math.random()<.1){S.stars++;S.sp++;tx+=' ⭐+1'}floats.push({x:gold.x,y:gold.y,txt:tx,t:0,c:'#3c8ad6',sz:20});sparkle(gold.x,gold.y,8);gold=null;snd('gem');save();return}
 const h=hitMachine(x,y);
 if(h==='mgr'){setTab('mgr');return}
 if(h){setTab('up');const row=document.querySelector(`.row[data-k="${h}"]`);if(row){row.scrollIntoView({block:'nearest',behavior:'smooth'});row.classList.remove('hl');void row.offsetWidth;row.classList.add('hl')}return}
 tapDrop(x,y);holding={x,y};holdT=0;
 try{cv.setPointerCapture(e.pointerId)}catch(_){}
});
cv.addEventListener('pointermove',e=>{if(holding){const[x,y]=toWorld(e);holding.x=x;holding.y=y}});
const endHold=()=>{holding=null};
cv.addEventListener('pointerup',endHold);cv.addEventListener('pointercancel',endHold);
addEventListener('keydown',e=>{
 if($('ovStart').classList.contains('show')||$('ovMsg').classList.contains('show'))return;
 if(e.target&&e.target.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return;
 audio();
 if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat||Math.random()<.5)tapDrop(40+Math.random()*320,40)}
 const i='12345678'.indexOf(e.key);if(i>=0&&upKeys()[i]){buy(upKeys()[i])}
 if(e.key==='m'||e.key==='M')buyMgr();
});

// ---------- 패널 ----------
let tab='up',refs={};
function setTab(t){tab=t;document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));render()}
document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>{audio();setTab(b.dataset.t)}));
function msBar(L){const p=prevMs(L),n=nextMs(L);return Math.round((L-p)/(n-p)*100)}
const upN=k=>TH().up[k][0],upI=k=>TH().up[k][1];
function render(){
 const B=$('body');refs={};
 if(tab==='up'){
  B.innerHTML=`<div class="bar">한 번에 <button data-b="1">×1</button><button data-b="10">×10</button><button data-b="0">최대</button></div>`+
   upKeys().map((k,i)=>`<div class="row" data-k="${k}"><div class="ic">${upI(k)}</div><div><div class="nm">${upN(k)}<small></small></div><div class="ds"></div><div class="ms"><i></i></div></div><button class="buy" data-u="${k}" aria-keyshortcuts="${i+1}"></button></div>`).join('')+
   `<p class="note">기계를 눌러도 여기로 와요 · 키보드 1~8로 사기, 스페이스로 과일</p>`;
  B.querySelectorAll('[data-b]').forEach(b=>b.addEventListener('click',()=>{buyMode=+b.dataset.b;refresh()}));
  B.querySelectorAll('[data-u]').forEach(b=>b.addEventListener('click',()=>buy(b.dataset.u)));
 }else if(tab==='mgr'){
  B.innerHTML=`<div class="row"><div class="ic">🦎</div><div><div class="nm">매니저 콩이<small id="mLv"></small></div><div class="ds" id="mDs"></div><div class="ms"><i id="mMs"></i></div></div><button class="buy" id="bMgr"></button></div>
   <p class="note">콩이는 안전모를 쓴 크레스티드 게코예요.<br>고용하면 빨간 버튼을 눌러 재료를 알아서 떨어뜨려요.<br>콩이가 있으면 앱을 꺼 둔 동안에도 최대 3시간치를 벌어요!</p>
   <p class="note">'${upN('drop')}' 레벨 10·25·50·100에서도 콩이가 2배 빨라져요.</p>`;
  $('bMgr').addEventListener('click',buyMgr);
 }else if(tab==='new'){
  const chain=[0,1,2].map(i=>{const f=S.fac-(S.fac%3)+i;return f===S.fac?`<b style="color:var(--pkd)">${THEMES[i].ic} ${facName(f)}</b>`:`${THEMES[i].ic} ${THEMES[i].n}`}).join(' → ');
  B.innerHTML=`<p class="big" style="font-size:16px">${chain}</p>
   <div class="row" style="grid-template-columns:42px 1fr"><div class="ic">⭐</div><div><div class="nm">모은 별 <span id="nStars"></span></div><div class="ds" id="nStarDs"></div></div></div>
   <div class="row"><div class="ic">${THEMES[(S.fac+1)%3].ic}</div><div><div class="nm">${jo(facName(S.fac+1),'으로')} 이사</div><div class="ds" id="nDs"></div><div class="ms"><i id="nMs"></i></div></div><button class="buy" id="bMove"></button></div>
   <p class="note">이사하면 돈과 기계 레벨은 처음부터예요.<br>💎 보석, ⭐ 별, 별 상점 능력, 매니저 콩이(Lv.1)는 그대로 데려가요.<br>별 1개마다 모든 수익이 +25%! 목표보다 많이 벌고 이사할수록 별을 더 받아요.</p>`;
  $('bMove').addEventListener('click',askMove);
 }else if(tab==='star'){
  B.innerHTML=`<p class="big">쓸 수 있는 별 ⭐ <b id="sSp"></b></p>
   <p class="note" id="sNote"></p>
   <p class="note" style="color:var(--ink);font-size:16px;margin-top:10px">🔧 영원히 남는 능력</p>`+
   PERKS.map(q=>`<div class="row" data-p="${q.k}"><div class="ic">${q.ic}</div><div><div class="nm">${q.n}<small></small></div><div class="ds"></div></div><button class="buy"></button></div>`).join('')+
   `<p class="note" style="color:var(--ink);font-size:16px;margin-top:10px">🎨 꾸미기 (한 번 사면 켜고 끌 수 있어요)</p>`+
   COS.map(q=>`<div class="row" data-c="${q.k}"><div class="ic">${q.ic}</div><div><div class="nm">${q.n}</div><div class="ds">${q.d}</div></div><button class="buy"></button></div>`).join('');
  B.querySelectorAll('[data-p] .buy').forEach(b=>b.addEventListener('click',()=>buyPerk(b.closest('.row').dataset.p)));
  B.querySelectorAll('[data-c] .buy').forEach(b=>b.addEventListener('click',()=>buyCos(b.closest('.row').dataset.c)));
 }else{
  B.innerHTML=`<div class="row"><div class="ic">⚡</div><div><div class="nm">2배 속도 3분</div><div class="ds">공장 전체가 3분 동안 2배로 돌아가요</div></div><button class="buy gem" id="bBoost">💎 5</button></div>
   <div class="row"><div class="ic">🌟</div><div><div class="nm">황금 시간 30초</div><div class="ds">30초 동안 만든 것이 모두 5배 값이에요</div></div><button class="buy gem" id="bGold">💎 4</button></div>
   <div class="row"><div class="ic">💰</div><div><div class="nm">돈 상자</div><div class="ds" id="bxDs"></div></div><button class="buy gem" id="bBox">💎 10</button></div>
   <p class="note">💎 보석은 하늘에 가끔 날아오는 황금 풍선을 누르면 생겨요.</p>
   <div class="row"><div class="ic">🔊</div><div><div class="nm">효과음</div></div><button class="buy" id="bSnd"></button></div>
   <div class="row"><div class="ic">🔄</div><div><div class="nm">처음부터 다시</div><div class="ds">공장을 새로 시작해요</div></div><button class="buy" id="bReset" style="background:#bba">다시</button></div>
   <p class="note ver">말랑 젤리 공장 v${GAME_VER}</p>`;
  $('bBoost').addEventListener('click',()=>{if(S.gems<5)return toast('보석이 모자라요');S.gems-=5;S.boost=Math.max(Date.now(),S.boost)+180000;snd('buy');save();toast('⚡ 3분 동안 2배 속도!')});
  $('bGold').addEventListener('click',()=>{if(S.gems<4)return toast('보석이 모자라요');S.gems-=4;S.goldT=Math.max(Date.now(),S.goldT)+30000;snd('gem');save();toast('🌟 30초 동안 5배!')});
  $('bBox').addEventListener('click',()=>{const v=boxValue();if(S.gems<10)return toast('보석이 모자라요');S.gems-=10;addCoins(v);snd('coin');save();toast('💰 '+fmt(v)+' 코인!')});
  $('bSnd').addEventListener('click',()=>{S.sound=S.sound?0:1;save();refresh()});
  $('bReset').addEventListener('click',()=>msg('처음부터 다시?','<p>공장을 새로 시작해요. 돈·레벨·매니저·별·보석이 모두 사라지고 과일 공장으로 돌아가요.</p>',[['그만두기',null],['다시 시작',()=>{S=fresh();S.tut=1;fruits=[];buildLayout();save();setTab('up')}]]));
 }
 refresh();
}
function buyPerk(k){const q=PERKS.find(q=>q.k===k),L=S.perk[k]||0;if(L>=q.max)return;const c=q.cost(L);if(S.sp<c)return toast('별이 모자라요. 이사하면 별을 받아요!');S.sp-=c;S.perk[k]=L+1;snd('gem');toast(`${q.ic} ${q.n} Lv.${L+1}!`);save();refresh()}
function buyCos(k){const q=COS.find(q=>q.k===k),v=S.cos[k];if(!v){if(S.sp<q.cost)return toast('별이 모자라요. 이사하면 별을 받아요!');S.sp-=q.cost;S.cos[k]=2;snd('gem');toast(`${q.ic} ${q.n} 켜졌어요!`)}else{S.cos[k]=v===2?1:2;snd('pop')}save();refresh()}
function askMove(){
 const g=starsFor(S.runEarned);if(!g)return toast('조금만 더 벌면 이사할 수 있어요!');
 const nx=S.fac+1;
 msg(`${THEMES[nx%3].ic} 이사할까요?`,`<p><b>${jo(facName(nx),'으로')}</b> 이사해요.</p><p class="big">⭐ 별 ${g}개를 받아요!</p><p>돈과 기계 레벨은 처음부터 다시 시작해요.<br>보석·별·매니저 콩이는 데려가요.</p>`,
  [['조금 더 벌래요',null],['이사하기!',doMove]]);
}
function doMove(){
 const g=starsFor(S.runEarned);if(!g)return;
 S.fac++;S.stars+=g;S.sp+=g;S.gems+=3;S.coins=startCoins(S.perk.start||0,fm());S.runEarned=0;S.wh=0;S.whV=0;
 for(const k in S.lv)S.lv[k]=START_LV[S.perk.lv||0];
 if(S.mgr)S.mgr=1;
 fruits=[];truck.idle=0;truck.wait=0;const newMap=S.fac%3===0;buildLayout();
 save();setTab('up');snd('gem');
 for(let i=0;i<4;i++)setTimeout(()=>sparkle(80+Math.random()*240,150+Math.random()*300,14),i*200);
 const T=TH();
 msg(`${T.ic} ${facName(S.fac)}에 왔어요!`,`<p>이제 ${jo(T.raw,'이','가')} 쏟아지고 ${jo(T.prod,'을','를')} 만들어요.</p><p class="big">⭐ ${S.stars}개 · 모든 수익 ×${starMult().toFixed(2)}</p><p>이사 선물 💎 3개도 받았어요!</p>${newMap?`<p><b>${SPOTS[ROUND%3]}</b>에 새로 지은 공장이라 모양이 바뀌었어요${ROUND%2?'(좌우가 반대!)':''}. 새 기계 <b>${upI('pack')} ${upN('pack')}</b>가 생겼어요. ${TH().prod}을 포장하면 값이 2배!</p>`:''}`,[['공장 돌리기!',null]]);
}
function boxValue(){return Math.max(200,Math.max(autoRate(),shownRate())*3600)}
function refresh(){
 $('vMoney').textContent=fmt(S.coins);$('vGem').textContent=S.gems;$('vStar').textContent=S.stars?' ⭐'+S.stars:'';
 $('dNew').classList.toggle('show',tab!=='new'&&starsFor(S.runEarned)>0);
 $('dStar').classList.toggle('show',tab!=='star'&&(PERKS.some(q=>(S.perk[q.k]||0)<q.max&&S.sp>=q.cost(S.perk[q.k]||0))||COS.some(q=>!S.cos[q.k]&&S.sp>=q.cost)));$('vRate').textContent=fmt(shownRate())+'/초';
 const B=$('body'),sk=slowest();
 let canUp=false;for(const k of upKeys())if(S.coins>=costN(UP[k].base,S.lv[k],1))canUp=true;
 $('dUp').classList.toggle('show',canUp&&tab!=='up');
 $('dMgr').classList.toggle('show',tab!=='mgr'&&(S.mgr?S.coins>=costN(MGR_BASE,S.mgr,1):S.coins>=mgrHire()));
 if(tab==='up'){
  B.querySelectorAll('[data-b]').forEach(b=>b.classList.toggle('on',+b.dataset.b===buyMode));
  for(const k of upKeys()){
   const row=B.querySelector(`.row[data-k="${k}"]`);if(!row)continue;const L=S.lv[k],u=UP[k],n=buyCount(u.base,L),c=costN(u.base,L,n);
   row.querySelector('small').textContent='Lv.'+L;
   row.querySelector('.ds').textContent=u.d(L)+` · Lv.${nextMs(L)}에서 ${u.ms}`;
   row.querySelector('.ms i').style.width=msBar(L)+'%';
   row.classList.toggle('slow',k===sk&&k!=='drop');
   let tg=row.querySelector('.tag');if(k===sk&&!tg){tg=document.createElement('span');tg.className='tag';tg.textContent='🐢 지금 제일 느린 곳';row.appendChild(tg)}else if(k!==sk&&tg)tg.remove();
   const b=row.querySelector('.buy');b.disabled=S.coins<c;b.innerHTML=`${fmt(c)} 💰<small>+${n} 레벨</small>`;
  }
 }else if(tab==='mgr'){
  const b=$('bMgr');if(!b)return;
  if(!S.mgr){$('mLv').textContent='';$('mDs').textContent='고용하면 '+(2.5).toFixed(1)+`초마다 ${jo(TH().raw,'을','를')} 떨어뜨려요`;$('mMs').style.width='0';b.disabled=S.coins<mgrHire();b.innerHTML=`${fmt(mgrHire())} 💰<small>고용하기</small>`}
  else{const L=S.mgr,c=costN(MGR_BASE,L,1);$('mLv').textContent='Lv.'+L;$('mDs').textContent=`${mgrInt(L).toFixed(2)}초마다 ${TH().raw} ${dropCount(S.lv.drop)}개 · Lv.${nextMs(L)}에서 2배 빠르게`;$('mMs').style.width=msBar(L)+'%';b.disabled=S.coins<c;b.innerHTML=`${fmt(c)} 💰<small>실력 키우기</small>`}
 }else if(tab==='new'){
  const b=$('bMove');if(!b)return;const g=starsFor(S.runEarned),G=goal();
  $('nStars').textContent=S.stars+'개';$('nStarDs').textContent=`모든 수익 ×${starMult().toFixed(2)} (별 1개 = +25%)`;
  $('nDs').textContent=`이 공장에서 번 돈 ${fmt(S.runEarned)} / ${fmt(G)}`+(g?` · 지금 이사하면 ⭐ ${g}개`:'');
  $('nMs').style.width=Math.min(100,S.runEarned/G*100)+'%';b.disabled=!g;b.innerHTML=g?`이사하기<small>⭐ +${g}</small>`:`${Math.floor(Math.min(1,S.runEarned/G)*100)}%<small>모으는 중</small>`;
 }else if(tab==='star'){
  const sp=$('sSp');if(!sp)return;sp.textContent=S.sp;
  $('sNote').textContent=S.stars?`모은 별 ${S.stars}개 덕분에 모든 수익 ×${starMult().toFixed(2)}. 별을 써도 이 배율은 그대로예요!`:'새 공장으로 이사하면 별을 받아요. 황금 풍선에서도 가끔 나와요!';
  for(const q of PERKS){const row=B.querySelector(`[data-p="${q.k}"]`);const L=S.perk[q.k]||0,b=row.querySelector('.buy');
   row.querySelector('small').textContent=` Lv.${L}/${q.max}`;row.querySelector('.ds').textContent=q.d(L);
   if(L>=q.max){b.disabled=true;b.innerHTML='최고<small>다 배웠어요</small>'}else{const c=q.cost(L);b.disabled=S.sp<c;b.innerHTML=`⭐ ${c}<small>배우기</small>`}}
  for(const q of COS){const b=B.querySelector(`[data-c="${q.k}"] .buy`),v=S.cos[q.k];
   if(!v){b.disabled=S.sp<q.cost;b.innerHTML=`⭐ ${q.cost}<small>사기</small>`;b.style.background=''}else{b.disabled=false;b.innerHTML=v===2?'켜짐<small>누르면 끄기</small>':'꺼짐<small>누르면 켜기</small>';b.style.background=v===2?'#7fd6b0':'#bba'}}
 }else if(tab==='shop'){
  const s=$('bSnd');if(s)s.textContent=S.sound?'켜짐':'꺼짐';
  const d=$('bxDs');if(d)d.textContent=`지금 1시간 동안 버는 만큼(${fmt(boxValue())}) 바로 받아요`;
  const bb=$('bBoost');if(bb)bb.disabled=S.gems<5;const bx=$('bBox');if(bx)bx.disabled=S.gems<10;const bg=$('bGold');if(bg)bg.disabled=S.gems<4;
 }
}
function buy(k){
 const u=UP[k],L=S.lv[k],n=buyCount(u.base,L),c=costN(u.base,L,n);
 if(S.coins<c){toast('돈이 조금 모자라요');return}
 const before=msCount(L);
 S.coins-=c;S.lv[k]+=n;snd('buy');
 if(msCount(S.lv[k])>before)toast(`${upI(k)} ${upN(k)} Lv.${S.lv[k]}! ${u.ms}!`);
 const m=M.find(m=>m.k===k);if(m){m.bump=1;sparkle(m.x,m.y-40,6)}
 if(k==='truck')sparkle(MX(330),540,6);if(k==='store')sparkle(MX(350),420,6);
 if(S.tut===1)S.tut=2;
 save();refresh();
}
function buyMgr(){
 if(!S.mgr){if(S.coins<mgrHire())return toast('돈이 조금 모자라요');S.coins-=mgrHire();S.mgr=1;snd('buy');sparkle(MX(92),280,10);toast('🦎 매니저 콩이가 왔어요!')}
 else{const c=costN(MGR_BASE,S.mgr,1);if(S.coins<c)return toast('돈이 조금 모자라요');S.coins-=c;S.mgr++;snd('buy');if(msCount(S.mgr)>msCount(S.mgr-1))toast('🦎 콩이 2배 빨라졌어요!')}
 save();refresh();
}
let toastT=0;
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2000)}
function msg(title,html,btns){
 $('mT').textContent=title;$('mB').innerHTML=html;const bx=$('mBtns');bx.innerHTML='';
 for(const[l,f,cls]of btns){const b=document.createElement('button');b.className='buy'+(cls?' '+cls:'');b.textContent=l;b.onclick=()=>{if(!$('ovMsg').classList.contains('show'))return;$('ovMsg').classList.remove('show');b.blur();f&&f()};bx.appendChild(b)}
 $('ovMsg').classList.add('show');
}

// ---------- 자리 비운 동안 ----------
function offline(sec){
 sec=Math.min(offMax(),sec);if(sec<60)return;
 const v=autoRate()*sec;
 if(v<=0){if(!S.mgr&&sec>300&&S.earned>0)msg('다녀왔어요?','<p>매니저 콩이를 고용하면 자리 비운 동안에도 공장이 돌아가요!</p>',[['좋아요',()=>setTab('mgr')]]);return}
 const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);
 msg('어서 와요!',`<p>${h?h+'시간 ':''}${m}분 동안 콩이가 공장을 지켰어요.</p><p class="big">💰 ${fmt(v)} 코인을 벌었어요!</p>${sec>=offMax()?`<p class="ver">(최대 ${offMax()/3600}시간까지 쌓여요)</p>`:''}`,
  [['받기',()=>{addCoins(v);snd('coin');save()}],['💎3 두 배로',()=>{if(S.gems>=3){S.gems-=3;addCoins(v*2)}else{addCoins(v);toast('보석이 모자라 그냥 받았어요')}snd('coin');save()},'gem']]);
}
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();save()}
 else if(hiddenAt){const s=(Date.now()-Math.max(hiddenAt,lastWall))/1000;hiddenAt=0;offline(s);last=performance.now()}
});
addEventListener('pagehide',save);

// ---------- 시작 화면 ----------
function drawTitle(){
 const c=$('cvTitle').getContext('2d');c.clearRect(0,0,300,150);
 c.save();c.translate(150,92);
 [[-95,1],[-48,2],[0,0],[48,3],[95,4]].forEach(([x,t],i)=>drawFruit(c,x,Math.sin(time*3+i)*6,t,3,0,2.6));
 c.restore();
}

// ---------- 루프 ----------
let last=performance.now(),saveT=0,uiT=0,lastWall=Date.now();
function frame(now){
 let dt=Math.min(.05,(now-last)/1000);last=now;lastWall=Date.now();time+=dt;
 const reps=boosting()?2:1;
 for(let r=0;r<reps;r++){
  if(holding){holdT+=dt;if(holdT>.22){holdT=0;tapDrop(holding.x,holding.y)}}
  physics(dt/2);physics(dt/2);updateFactory(dt);
 }
 updateParts(dt);
 slowK=(S.earned>0||S.taps>0)?slowest():'';if(slowK==='belt')slowK='';
 draw();
 if($('ovStart').classList.contains('show'))drawTitle();
 uiT+=dt;if(uiT>.25){uiT=0;refresh();
  if(S.tut===2&&S.coins>=mgrHire()&&!S.mgr){S.tut=3;toast('🦎 매니저 탭에서 콩이를 고용할 수 있어요!')}
  if(S.tut===1&&S.coins>=10){toast('⬆️ 업그레이드하면 빨라져요! 🐢가 제일 느린 곳');S.tut=1.5}
 }
 saveT+=dt;if(saveT>5){saveT=0;save()}
 requestAnimationFrame(frame);
}

// ---------- 시작 ----------
load();
buildLayout();
$('vVer').textContent='v'+GAME_VER;
layout();render();
$('ovStart').classList.add('show');
const awaySec=(Date.now()-S.last)/1000;
$('bStart').addEventListener('click',()=>{
 audio();lockPortrait();$('ovStart').classList.remove('show');$('bStart').blur();
 if(saveNote)msg('알려 드려요','<p>'+saveNote+'</p>',[['알겠어요',()=>offline(awaySec)]]);
 else offline(awaySec);
 save();
});
requestAnimationFrame(frame);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('sw.js').then(reg=>{
  reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)toast('새 버전을 받았어요! 다시 열면 바뀌어요')})});
 }).catch(()=>{});
}
