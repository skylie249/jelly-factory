function el(c,x,y,rx,ry,rot){c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,7);c.fill()}
function ln(c,x1,y1,x2,y2){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
function eye(c,x,y,r,mode){
 c.strokeStyle='#3b2414';c.lineWidth=3;c.lineCap='round';
 if(mode==='dead'){ln(c,x-5,y-5,x+5,y+5);ln(c,x+5,y-5,x-5,y+5)}
 else if(mode==='blink'){c.beginPath();c.moveTo(x-6,y);c.quadraticCurveTo(x,y+4,x+6,y);c.stroke()}
 else{c.fillStyle='#fff';el(c,x,y,r,r);c.fillStyle='#3b2414';el(c,x+1.5,y,r*.7,r*.7);c.fillStyle='#fff';el(c,x+3,y-r*.35,r*.25,r*.25)}
}
function blush(c,x,y){c.fillStyle='rgba(255,110,120,.5)';el(c,x,y,4.5,3)}
// 진화 모습: 친구마다 3단계 (기본 → 1000점 → 3000점)
const EVO_AT=[0,1000,3000];
const EVO={
 crested:[{n:'오렌지 크레스티드',p:{b:'#f29a4a',d:'#c9692a',l:'#ffd99c'}},{n:'할리퀸 크레스티드',p:{b:'#d9583b',d:'#8a2f1c',l:'#ffe7c4',hq:1}},{n:'릴리 화이트 크레스티드',p:{b:'#f7efe4',d:'#e8a87c',l:'#ffffff',hq:1,ol:1}}],
 leopard:[{n:'노멀 레오파드',p:{b:'#f5cf4c',d:'#3b2a1a',l:'#fff3c8'}},{n:'탠저린 레오파드',p:{b:'#f7964a',d:'#7a3a12',l:'#ffe0c0'}},{n:'맥 스노우 레오파드',p:{b:'#ecebf2',d:'#2e2e3a',l:'#ffffff',ol:1}}],
 fattail:[{n:'노멀 펫테일',p:{b:'#c98a55',d:'#6e4325',l:'#f6e3c8'}},{n:'화이트아웃 펫테일',p:{b:'#eadfce',d:'#b89d80',l:'#fffaf2',ol:1}},{n:'오레오 펫테일',p:{b:'#3a3232',d:'#1e1a1a',l:'#f5f5f5'}}],
 cat:[{n:'치즈 코리안 숏헤어',p:{b:'#f5b26b',d:'#d9853a',l:'#fff3e2',st:1}},{n:'러시안 블루',p:{b:'#8f9bb0',d:'#6f7b90',l:'#a9b4c6'}},{n:'샴 고양이',p:{b:'#f4e6cf',d:'#5a4032',l:'#fffaf0',pt:'#5a4032'}}],
 dog:[{n:'황구 진돗개',p:{b:'#d9a66b',d:'#9c6536',l:'#fff4e6',up:1}},{n:'비글',p:{b:'#c98a4a',d:'#8a5528',l:'#ffffff',sad:'#3b2a20'}},{n:'사모예드',p:{b:'#fbfbf7',d:'#e3ddd0',l:'#ffffff',up:1,fl:1,ol:1}}],
 snake:[{n:'초록 뱀',p:{b:'#7cc47a',d:'#4f9a5b',l:'#d8f0b0'}},{n:'콘스네이크',p:{b:'#f08a4b',d:'#c0392b',l:'#fff1d6',big:1}},{n:'바나나 볼파이톤',p:{b:'#f7d35c',d:'#a8763e',l:'#fff7d6',big:1}}]};
function gecko(c,id,t,run,mode,s){
 const leg=run?Math.sin(t*.55)*6:0,tw=Math.sin(t*.2);
 c.lineCap='round';
 if(id==='fattail'){c.fillStyle=s.b;el(c,-38,-14,22,11,-.12);c.fillStyle=s.l;for(const x of[-48,-34])el(c,x,-14,3.5,9,0)}
 else{c.strokeStyle=s.b;c.lineWidth=12;c.beginPath();c.moveTo(-22,-14);c.quadraticCurveTo(-48,-6+tw*4,-60,-22+tw*6);c.stroke();c.lineWidth=7;c.beginPath();c.moveTo(-58,-20+tw*6);c.quadraticCurveTo(-66,-34,-56,-36);c.stroke();
  if(id==='leopard'){c.fillStyle=s.d;for(const p of[[-36,-11],[-48,-16]])el(c,p[0],p[1],2,2)}}
 c.strokeStyle=s.d;c.lineWidth=7;ln(c,-14,-10,-20-leg,0);ln(c,14,-10,18+leg,0);
 c.fillStyle=s.b;el(c,0,-16,30,14);c.fillStyle=s.l;el(c,2,-9,22,6);
 if(s.hq){c.fillStyle=s.l;el(c,-14,-12,7,5,.3);el(c,4,-11,8,5,-.2);el(c,18,-13,6,4,.3)}
 c.fillStyle=s.d;
 if(id==='crested')for(const p of[[-12,-22],[0,-25],[10,-20]])el(c,p[0],p[1],2.6,2.6);
 if(id==='leopard')for(const p of[[-20,-20],[-10,-26],[-2,-19],[8,-25],[16,-18],[-14,-14],[4,-13]])el(c,p[0],p[1],2.4,2.4);
 if(id==='fattail'){c.fillStyle=s.l;el(c,-10,-18,5,11);el(c,10,-18,5,11)}
 c.strokeStyle=s.b;c.lineWidth=7;ln(c,-8,-8,-10+leg,0);ln(c,20,-8,24-leg,0);
 c.fillStyle=s.b;el(c,32,-28,20,16,-.15);
 if(id==='leopard'){c.fillStyle=s.d;for(const p of[[24,-36],[30,-40],[22,-26]])el(c,p[0],p[1],2,2)}
 if(id==='crested'){c.fillStyle=s.d;
  for(let i=0;i<6;i++){const a=-2.4+i*.32,x=32+Math.cos(a)*19,y=-30+Math.sin(a)*15;c.beginPath();c.moveTo(x-3,y);c.lineTo(x+Math.cos(a)*6,y+Math.sin(a)*6);c.lineTo(x+3,y);c.fill()}
  for(let i=0;i<5;i++){c.beginPath();c.moveTo(-20+i*9,-28);c.lineTo(-16+i*9,-35);c.lineTo(-12+i*9,-28);c.fill()}}
 eye(c,37,-32,8,mode);blush(c,44,-21);
 c.strokeStyle='#3b2414';c.lineWidth=2;c.beginPath();c.arc(46,-24,4,.2,1.6);c.stroke();
}
function cat(c,t,run,mode,s){
 const B=s.b,D=s.d,L=s.l,PT=s.pt||B,leg=run?Math.sin(t*.5)*7:0;c.lineCap='round';
 c.strokeStyle=PT;c.lineWidth=8;c.beginPath();c.moveTo(-28,-28);c.quadraticCurveTo(-52,-30,-48,-54+Math.sin(t*.15)*4);c.stroke();
 c.strokeStyle=D;c.lineWidth=8;ln(c,-18,-16,-22-leg,0);ln(c,16,-16,20+leg,0);
 c.fillStyle=B;el(c,0,-27,32,15);c.fillStyle=L;el(c,4,-18,22,6);
 if(s.st){c.strokeStyle=D;c.lineWidth=4;for(const x of[-18,-8,2])ln(c,x,-41,x+3,-31)}
 c.strokeStyle=s.pt||B;c.lineWidth=8;ln(c,-10,-16,-12+leg,0);ln(c,22,-16,26-leg,0);
 c.fillStyle=B;el(c,34,-42,18,16);
 c.fillStyle=PT;c.beginPath();c.moveTo(21,-50);c.lineTo(24,-66);c.lineTo(34,-56);c.fill();c.beginPath();c.moveTo(36,-57);c.lineTo(46,-66);c.lineTo(48,-50);c.fill();
 if(!s.pt){c.fillStyle='#ffb0b8';c.beginPath();c.moveTo(25,-54);c.lineTo(26,-62);c.lineTo(31,-56);c.fill()}
 if(s.pt){c.fillStyle=s.pt;c.globalAlpha*=.75;el(c,44,-38,11,9);c.globalAlpha/=.75}else{c.fillStyle=L;el(c,44,-36,9,6)}
 c.fillStyle='#ff7f8f';el(c,50,-39,2.5,2);
 eye(c,39,-45,6.5,mode);blush(c,33,-35);
 c.strokeStyle=s.pt?'#fff':'#7a5a40';c.lineWidth=1.5;ln(c,50,-36,62,-38);ln(c,50,-34,62,-32);
}
function dog(c,t,run,mode,s){
 const B=s.b,D=s.d,L=s.l,leg=run?Math.sin(t*.5)*7:0,wag=Math.sin(t*.6)*6;c.lineCap='round';
 c.strokeStyle=B;c.lineWidth=s.fl?11:8;c.beginPath();c.moveTo(-28,-30);c.quadraticCurveTo(-40,-36,-44,-50+wag);c.stroke();
 if(s.sad){c.strokeStyle='#fff';c.lineWidth=5;c.beginPath();c.moveTo(-42,-44+wag*.8);c.lineTo(-44,-50+wag);c.stroke()}
 c.strokeStyle=D;c.lineWidth=8;ln(c,-18,-16,-22-leg,0);ln(c,16,-16,20+leg,0);
 c.fillStyle=B;el(c,0,-27,32,15);
 if(s.fl){for(const p of[[-26,-32],[-16,-40],[-4,-42],[8,-41],[18,-36],[-28,-22],[24,-24]])el(c,p[0],p[1],8,7)}
 if(s.sad){c.fillStyle=s.sad;el(c,-6,-34,20,8)}
 c.fillStyle=L;el(c,4,-18,22,6);
 c.strokeStyle=s.sad?'#fff':B;c.lineWidth=8;ln(c,-10,-16,-12+leg,0);ln(c,22,-16,26-leg,0);
 c.fillStyle=B;el(c,36,-40,17,15);if(s.fl){el(c,26,-46,8,8);el(c,30,-30,8,7)}
 c.fillStyle=L;el(c,49,-33,11,7);c.fillStyle='#3b2414';el(c,58,-36,3.8,3.2);
 if(run){c.fillStyle='#ff8f9f';el(c,50,-25,3.5,5)}
 if(s.up){c.fillStyle=s.fl?B:D;c.beginPath();c.moveTo(24,-48);c.lineTo(27,-64);c.lineTo(36,-52);c.fill();if(s.fl){c.fillStyle='#ffd6dc';c.beginPath();c.moveTo(27,-51);c.lineTo(28,-59);c.lineTo(33,-52);c.fill()}}
 else{c.fillStyle=D;el(c,27,-38,6,13,.35)}
 eye(c,41,-45,6,mode);blush(c,38,-33);
}
function snake(c,t,run,mode,s){
 const B=s.b,D=s.d,amp=run?7:4;
 for(let x=-66;x<=20;x+=2){const k=Math.min(1,(22-x)/14),y=-11+Math.sin(x*.09-t*.3)*amp*k,r=3+(x+66)/86*6;c.fillStyle=B;el(c,x,y,r,r)}
 c.fillStyle=D;for(let x=-54;x<=12;x+=12){const k=Math.min(1,(22-x)/14),y=-11+Math.sin(x*.09-t*.3)*amp*k;el(c,x,y-2,s.big?4.2:2.6,s.big?3.4:2.6)}
 c.fillStyle=B;el(c,30,-17,16,11.5);c.fillStyle=s.l;el(c,32,-11,10,4);
 if(s.big){c.fillStyle=D;el(c,24,-22,3,2.4)}
 if(t%70<12){c.strokeStyle='#e5484d';c.lineWidth=2;ln(c,45,-14,53,-14);ln(c,53,-14,57,-17);ln(c,53,-14,57,-11)}
 eye(c,35,-20,5.5,mode);blush(c,39,-12);
}
