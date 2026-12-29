// v3.27: desenho da cena 🍄 Cogumelos do Toba Launcher (canvas, tudo em código). Abra numa página vazia e salve o canvas em
// tons de cinza como app/src/main/assets/cena-cogumelos.webp; a cor da hora entra no HomeScene.java. Não vai pro APK nem pro site.
const W=1080,H=2340;let S=11;const R=()=>{S=(S*16807)%2147483647;return S/2147483647},rr=(a,b)=>a+(b-a)*R(),lerp=(a,b,t)=>a+(b-a)*t,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const cv=document.createElement('canvas');cv.width=W;cv.height=H;document.body.appendChild(cv);const c=cv.getContext('2d');c.lineCap='round';c.lineJoin='round';
const g=(v,a=1)=>{v=Math.round(cl(v)*255);return `rgba(${v},${v},${v},${a})`};
const LX=720,LY=640; // de onde vem a luz
const near=(x,y,r=900)=>cl(1-Math.hypot((x-LX)*1.15,(y-LY)*.62)/r);
// névoa
c.fillStyle=g(.02);c.fillRect(0,0,W,H);
for(const [x,y,r,v,a] of [[LX,LY,1050,.3,1],[LX,LY+60,700,.62,.85],[LX+10,LY-30,380,.86,.8],[LX-40,1250,560,.34,.6]]){const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,g(v,a));q.addColorStop(.5,g(v,a*.45));q.addColorStop(1,g(v,0));c.fillStyle=q;c.fillRect(0,0,W,H)}
// raios
c.save();c.filter='blur(9px)';for(let i=0;i<26;i++){const x=rr(420,1010),w=rr(5,34);c.fillStyle=g(.9,rr(.02,.07));c.beginPath();c.moveTo(x,rr(100,420));c.lineTo(x+w,200);c.lineTo(x+w*2.2+(x-LX)*.4,rr(1100,1500));c.lineTo(x-w+(x-LX)*.4,1450);c.fill()}c.restore();
// troncos longínquos
c.save();for(let k=0;k<3;k++){c.filter=`blur(${5-k*1.6}px)`;for(let i=0;i<9;i++){const x=rr(380,1080),w=rr(8,22)*(1+k*.5),v=.36-k*.075;c.fillStyle=g(v,.55);c.beginPath();c.moveTo(x-w*.4,0);c.quadraticCurveTo(x+rr(-20,20),700,x-w,1500);c.lineTo(x+w*1.4,1500);c.quadraticCurveTo(x+w+rr(-20,20),700,x+w*.5,0);c.fill()}}c.restore();

function mush(x,y,h,cw,o={}){ // o: d escuro, l claro, lean, det, blur
  const {d=.05,l=.8,lean=0,det=1,flat=.5,dots=0}=o,ch=cw*flat,tx=x+lean,ty=y-h,sw=cw*(o.sw||.11),side=cl((LX-tx)/500,-1,1),lit=o.lit??(.35+.65*near(tx,ty,1500));
  c.save();if(o.blur)c.filter=`blur(${o.blur}px)`;
  // pé
  const st=new Path2D();const fat=sw*(o.foot||1.9);
  st.moveTo(x-fat,y);st.bezierCurveTo(x-sw*.9,y-h*.28,tx-sw*.8,ty+h*.45,tx-sw*.62,ty);st.lineTo(tx+sw*.62,ty);st.bezierCurveTo(tx+sw*.8,ty+h*.45,x+sw*.9,y-h*.28,x+fat,y);st.closePath();
  let q=c.createLinearGradient(x-fat,0,x+fat,0);const a=d+.04,b=d+(l-d)*.5*lit;q.addColorStop(0,g(side<0?b:a));q.addColorStop(.5,g(d+.05));q.addColorStop(1,g(side<0?a:b));c.fillStyle=q;c.fill(st);
  if(det){c.save();c.clip(st);const n=Math.round(10+sw*1.1);for(let i=0;i<n;i++){const u=(i+.5)/n*2-1,e=cl(.25+.75*(u*side+.2));c.strokeStyle=g(l,.1+.55*e*lit*R());c.lineWidth=rr(.7,1.8)*det;c.beginPath();c.moveTo(tx+u*sw*.62,ty);c.bezierCurveTo(tx+u*sw*.8+rr(-3,3),ty+h*.45,x+u*sw*.9+rr(-4,4),y-h*.28,x+u*fat,y);c.stroke()}
    const s2=c.createLinearGradient(0,ty,0,ty+h*.35);s2.addColorStop(0,g(0,.75));s2.addColorStop(1,g(0,0));c.fillStyle=s2;c.fillRect(tx-cw,ty,cw*2,h*.4);c.restore()}
  // lamelas
  const uy=ty,ur=cw*.135*(flat*2);c.fillStyle=g(d*.7);c.beginPath();c.ellipse(tx,uy,cw*.485,ur,0,0,7);c.fill();
  if(det){c.save();c.beginPath();c.ellipse(tx,uy,cw*.48,ur,0,0,7);c.clip();const n=Math.round(cw/6);for(let i=0;i<=n;i++){const t=Math.PI*i/n,ex=tx+Math.cos(t)*cw*.49,ey=uy+Math.sin(t)*ur*1.05;c.strokeStyle=g(l,(.12+.42*cl(.5+Math.cos(t)*side*.6))*lit);c.lineWidth=1.1*det;c.beginPath();c.moveTo(tx+Math.cos(t)*sw*.5,uy-ur*.2);c.quadraticCurveTo(lerp(tx,ex,.6),uy+ur*.1,ex,ey);c.stroke()}
    // anel
    c.restore();if(h>cw*.7){c.fillStyle=g(d+.1*lit);c.strokeStyle=g(l,.5*lit);c.lineWidth=1.4;const ry=ty+h*.24,rx=lerp(tx,x,.16);c.beginPath();c.moveTo(rx-sw*.7,ry-6);c.quadraticCurveTo(rx-sw*1.6,ry+sw*.5,rx-sw*1.3,ry+sw*.9);for(let i=1;i<=6;i++)c.lineTo(rx-sw*1.3+sw*2.6*i/6,ry+sw*(i%2?1.12:.85));c.quadraticCurveTo(rx+sw*1.6,ry+sw*.5,rx+sw*.7,ry-6);c.closePath();c.fill();c.stroke()}}
  // chapéu
  const cap=new Path2D();const L=tx-cw/2,Rr=tx+cw/2;cap.moveTo(L,uy+ur*.12);cap.bezierCurveTo(L-cw*.02,uy-ch*.62,tx-cw*.3,uy-ch,tx,uy-ch);cap.bezierCurveTo(tx+cw*.3,uy-ch,Rr+cw*.02,uy-ch*.62,Rr,uy+ur*.12);cap.quadraticCurveTo(Rr-cw*.03,uy+ur*.35,Rr-cw*.1,uy+ur*.22);cap.quadraticCurveTo(tx,uy-ur*.55,L+cw*.1,uy+ur*.22);cap.quadraticCurveTo(L+cw*.03,uy+ur*.35,L,uy+ur*.12);cap.closePath();
  q=c.createRadialGradient(tx+side*cw*.22,uy-ch*.95,2,tx,uy-ch*.3,cw*.62);q.addColorStop(0,g(d+(l-d)*.62*lit));q.addColorStop(.45,g(d+(l-d)*.26*lit));q.addColorStop(1,g(d));c.fillStyle=q;c.fill(cap);
  if(det){c.save();c.clip(cap);const n=Math.round(cw/3.2);for(let i=0;i<n;i++){const u=rr(-1,1),ex=tx+u*cw*.52,ey=uy+ur*.2,t0=rr(0,.75),t1=cl(t0+rr(.08,.45));const P=t=>{const ax=tx+u*cw*.05,ay=uy-ch*1.02,bx=tx+u*cw*.44,by=uy-ch*.98;const m=1-t;return[m*m*ax+2*m*t*bx+t*t*ex,m*m*ay+2*m*t*by+t*t*ey]};const e=cl(.5+u*side*.7-t0*.35);c.strokeStyle=R()<.72?g(l,(.08+.6*e*R())*lit):g(0,.35);c.lineWidth=rr(.6,1.9)*det;c.beginPath();for(let k=0;k<=6;k++){const p=P(lerp(t0,t1,k/6));k?c.lineTo(...p):c.moveTo(...p)}c.stroke()}
    const put=[];for(let i=0,tr=0;i<dots&&tr<900;tr++){const u=rr(-.9,.9),v=rr(.1,.92);if(put.some(q=>Math.hypot(q[0]-u*Math.sqrt(1-v*v*.9),(q[1]-v)*1.1)<.21))continue;put.push([u*Math.sqrt(1-v*v*.9),v]);i++;const dx=tx+u*cw*.46*Math.sqrt(1-(v*v)*.9),dy=uy-ch*v,s=rr(.013,.042)*cw;c.fillStyle=g(l,(.25+.55*cl(.5+u*side))*lit);c.beginPath();c.ellipse(dx,dy,s*(1-Math.abs(u)*.4),s*.6,u*.7,0,7);c.fill()}
    c.restore();c.strokeStyle=g(l,.75*lit);c.lineWidth=1.8*det;c.stroke(cap)}
  c.restore()}

// cogumelos do fundo, perdendo na névoa
for(const [x,y,h,w,v,b] of [[540,1330,560,210,.33,5],[930,1340,640,250,.31,5],[430,1360,330,170,.27,4],[1040,1360,420,230,.24,3.5],[600,1380,330,150,.24,3]])mush(x,y,h,w,{d:v-.05,l:v+.16,det:0,blur:b,lean:rr(-20,20),lit:1});
// chão do fundo
function ground(y,amp,v,ph){c.fillStyle=g(v);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=12)c.lineTo(x,y+Math.sin(x*.006+ph)*amp+Math.sin(x*.021+ph*2)*amp*.35);c.lineTo(W,H);c.fill()}
const gy=(y,amp,ph,x)=>y+Math.sin(x*.006+ph)*amp+Math.sin(x*.021+ph*2)*amp*.35;
function tuft(x,y,s,l,a){const n=5+R()*6;for(let i=0;i<n;i++){const an=rr(-.9,.9),len=s*rr(.5,1.1);c.strokeStyle=g(l,a*rr(.35,1));c.lineWidth=rr(.8,2.1);c.beginPath();c.moveTo(x+an*5,y);c.quadraticCurveTo(x+an*s*.25,y-len*.7,x+an*s*.8,y-len*(1-Math.abs(an)*.35));c.stroke()}}
c.save();c.filter='blur(2px)';ground(1335,26,.2,.6);c.restore();
for(let i=0;i<150;i++){const x=rr(330,1080);tuft(x,gy(1335,26,.6,x)+rr(0,26),rr(10,28),.62,.35*near(x,1335,1300))}
// rei: o cogumelo grande
{const q=c.createRadialGradient(728,1010,0,728,1010,330);q.addColorStop(0,g(.8,.3));q.addColorStop(1,g(.8,0));c.fillStyle=q;c.fillRect(300,600,780,800)}
mush(985,1395,300,165,{d:.07,l:.75,lean:-24,flat:.62});mush(590,1400,215,140,{d:.07,l:.75,lean:-26,flat:.6});
mush(728,1420,560,400,{d:.06,l:.92,lean:-10,flat:.55,dots:26,sw:.125,foot:2.5,lit:1});
// porta e janela acesas (alguém mora ali)
const glow=(x,y,r,a)=>{const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,g(1,a));q.addColorStop(1,g(1,0));c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2)};
glow(726,1385,120,.5);c.fillStyle=g(1);c.beginPath();c.moveTo(706,1420);c.lineTo(706,1378);c.arc(727,1378,21,Math.PI,0);c.lineTo(748,1420);c.fill();c.strokeStyle=g(.1);c.lineWidth=5;c.stroke();c.lineWidth=2.5;c.beginPath();c.moveTo(727,1358);c.lineTo(727,1420);c.stroke();
glow(722,1170,70,.45);c.fillStyle=g(.98);c.beginPath();c.arc(722,1170,14,0,7);c.fill();c.strokeStyle=g(.1);c.lineWidth=4;c.stroke();c.lineWidth=2;c.beginPath();c.moveTo(708,1170);c.lineTo(736,1170);c.moveTo(722,1156);c.lineTo(722,1184);c.stroke();

// chão da frente com o riacho
const river=t=>{const y=lerp(1418,H+20,t),x=728+Math.sin(t*5.2+.2)*lerp(8,150,t)-t*70,w=lerp(20,210,Math.pow(t,1.25));return[x,y,w]};
for(let k=0;k<7;k++){const y=1405+k*135,v=.1-.013*k;ground(y,18+k*5,v,k*1.7+.4);
  for(let i=0;i<230;i++){const x=rr(0,W),yy=gy(y,18+k*5,k*1.7+.4,x)+rr(0,120);const [rx,,rw]=river(cl((yy-1418)/(H-1418)));if(Math.abs(x-rx)<rw*.62)continue;tuft(x,yy,rr(12,30)*(1+k*.22),.8,(.1+.75*cl(1-Math.abs(x-rx)/420))*lerp(.65,.4,k/6))}}
{const lo=[],hi=[];for(let i=0;i<=60;i++){const [x,y,w]=river(i/60);lo.push([x-w/2+Math.sin(i*1.3)*w*.05,y]);hi.push([x+w/2+Math.sin(i*1.7)*w*.05,y])}
 const p=new Path2D();lo.forEach((q,i)=>i?p.lineTo(...q):p.moveTo(...q));hi.reverse().forEach(q=>p.lineTo(...q));p.closePath();
 const q=c.createLinearGradient(0,1418,0,H);q.addColorStop(0,g(.85));q.addColorStop(.18,g(.42));q.addColorStop(.6,g(.2));q.addColorStop(1,g(.12));c.fillStyle=q;c.fill(p);c.save();c.clip(p);
 for(let i=0;i<520;i++){const t=Math.pow(R(),.8),[x,y,w]=river(t),u=rr(-.5,.5),l=rr(.06,.34)*w;c.strokeStyle=R()<.6?g(1,rr(.08,.5)*(1-t*.55)*(1-Math.abs(u))):g(0,.3);c.lineWidth=rr(.8,2.6)*(1+t);c.beginPath();c.moveTo(x+u*w-l/2,y);c.quadraticCurveTo(x+u*w,y+rr(-3,5),x+u*w+l/2,y);c.stroke()}c.restore()
 for(let i=0;i<150;i++){const t=Math.pow(R(),.9),[x,y,w]=river(t),s=R()<.5?-1:1,r=lerp(5,30,t)*rr(.6,1.3),px=x+s*(w/2+rr(-.2,.5)*r);c.fillStyle=g(.05);c.beginPath();c.ellipse(px,y,r,r*.55,0,0,7);c.fill();c.strokeStyle=g(.85,.55*(1-t*.5));c.lineWidth=1.8;c.beginPath();c.ellipse(px,y,r,r*.55,0,Math.PI*1.05,Math.PI*1.9);c.stroke()}}

// cogumelinhos das margens, do fundo pra frente
const small=[];for(let i=0;i<74;i++){const t=Math.pow(R(),.85),[x,y,w]=river(t),s=R()<.52?-1:1,off=w*.6+rr(8,330)*(.35+t*.75);const px=x+s*off;if(px<-40||px>W+40)continue;small.push([px,y+rr(-10,10),t])}
small.sort((a,b)=>a[1]-b[1]).forEach(([x,y,t])=>{const k=lerp(.35,1.25,t)*rr(.6,1.35),dist=cl(1-Math.abs(x-river(t)[0])/620);const n=R()<.35?3:1;for(let j=0;j<n;j++)mush(x+j*rr(18,34)*k,y+j*5,rr(46,100)*k,rr(52,104)*k,{d:.035,l:.88,lean:rr(-14,14)*k,flat:rr(.42,.72),lit:lerp(.8,.42,t)*(.3+.7*dist),dots:R()<.3?7:0})});
mush(905,2030,270,265,{d:.03,l:.85,lean:-22,flat:.5,lit:.55,dots:14});mush(1010,2080,170,190,{d:.03,l:.85,lean:10,flat:.55,lit:.45});mush(330,2150,200,220,{d:.03,l:.85,lean:14,flat:.52,lit:.42,dots:9});

// Gon e Killua, de costas, olhando a luz
function cat(x,y,s,fl){c.save();c.translate(x,y);c.scale(s*fl,s);c.fillStyle=g(.012);c.strokeStyle=g(.95,.8);c.lineWidth=1.6;const p=new Path2D('M-20 0C-27 -18 -20 -38 -11 -47C-17 -54 -17 -64 -14 -71L-13 -84L-4 -75Q0 -76.5 4 -75L13 -84L14 -71C17 -64 17 -54 11 -47C20 -38 27 -18 20 0Z');c.fill(p);c.stroke(p);c.lineWidth=7;c.strokeStyle=g(.012);c.beginPath();c.moveTo(16,-4);c.bezierCurveTo(40,-2,44,-20,34,-30);c.stroke();c.restore()}


glow(872,1330,110,.3);cat(850,1432,1.05,1);cat(905,1436,.9,-1);
// moldura: árvores velhas
function trunk(edge,side,lines){ // edge(y)=x da borda de dentro
  c.fillStyle=g(.012);c.beginPath();c.moveTo(side<0?0:W,0);for(let y=0;y<=H;y+=10)c.lineTo(edge(y),y);c.lineTo(side<0?0:W,H);c.fill();
  for(let i=0;i<lines;i++){const u=Math.pow(R(),1.7),y0=rr(-100,H),len=rr(120,620),ph=rr(0,6);const dep=u*330;const br=(1-u)*(1-u);c.strokeStyle=g(.85,(.04+.5*br*near(edge(y0+len/2),y0+len/2,1150))*rr(.3,1));c.lineWidth=rr(.7,2.6);c.beginPath();for(let k=0;k<=14;k++){const y=y0+len*k/14,x=edge(y)+side*(dep+4)+Math.sin(y*.012+ph)*9*(1+u*2);k?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}}
const eL=y=>{const t=y/H;return 335-90*Math.sin(t*3.1+.1)+Math.sin(y*.011)*15+Math.sin(y*.037)*6+(t>.62?Math.pow((t-.62)*2.6,2)*120:0)+(t<.14?(.14-t)*900:0)-(t>.8?(t-.8)*900:0)};
const eR=y=>{const t=y/H;return 1010+42*Math.sin(t*3.3)+Math.sin(y*.013+2)*13+Math.sin(y*.041)*5-(t<.13?(.13-t)*1100:0)-(t>.5&&t<.62?Math.sin((t-.5)/.12*Math.PI)*22:0)};
trunk(eR,1,420);trunk(eL,-1,900);
// galhos que se enrolam
function vine(x,y,an,len,w,lv){let cur=rr(-.02,.02);const pts=[[x,y,w]];const n=Math.round(len/6);for(let i=0;i<n;i++){const t=i/n;cur+=rr(-.012,.012);an+=cur*.5+(t>.55?Math.sign(cur||1)*.16*Math.pow((t-.55)/.45,1.6)*1.6:0);x+=Math.cos(an)*6;y+=Math.sin(an)*6;pts.push([x,y,w*(1-t*.86)]);if(lv>0&&t>.1&&t<.8&&R()<.075)vine(x,y,an+(R()<.5?-1:1)*rr(.5,1.2),len*rr(.35,.62),w*(1-t)*.62,lv-1)}
  c.strokeStyle=g(.012);for(let i=1;i<pts.length;i++){c.lineWidth=pts[i][2];c.beginPath();c.moveTo(pts[i-1][0],pts[i-1][1]);c.lineTo(pts[i][0],pts[i][1]);c.stroke()}
  for(let i=1;i<pts.length;i++){const l=near(pts[i][0],pts[i][1],850);if(pts[i][2]<2.4)continue;c.strokeStyle=g(.9,.38*l);c.lineWidth=1.3;const o=pts[i][2]*.36*(pts[i][1]<LY?1:-1);c.beginPath();c.moveTo(pts[i-1][0],pts[i-1][1]+o);c.lineTo(pts[i][0],pts[i][1]+o);c.stroke()}}
vine(330,120,.35,620,42,2);vine(1000,90,2.75,560,36,2);vine(300,420,-.1,300,24,2);vine(1030,520,2.7,240,20,2);vine(520,-10,1.0,280,20,2);vine(860,-10,2.0,250,18,2);
// prateleiras de cogumelo no tronco
for(const [x,y,w,s] of [[300,700,120,1],[262,765,84,1],[275,1120,130,1],[250,1195,90,1],[1040,760,96,-1],[1048,1160,120,-1]]){c.save();c.translate(x,y);c.scale(s,1);c.fillStyle=g(.04);const p=new Path2D(`M${-w*.6} 0C${-w*.3} ${-w*.42} ${w*.45} ${-w*.42} ${w*.62} 0C${w*.4} ${w*.2} ${-w*.3} ${w*.2} ${-w*.6} 0Z`);c.fill(p);c.strokeStyle=g(.9,.5);c.lineWidth=1.7;c.stroke(p);c.clip(p);for(let i=0;i<w/2;i++){const u=rr(-.5,.6);c.strokeStyle=g(.9,rr(.05,.5)*cl(.5+u));c.lineWidth=1.2;c.beginPath();c.moveTo(u*w*.4,-w*.34);c.quadraticCurveTo(u*w*.9,-w*.2,u*w,rr(-5,8));c.stroke()}c.restore()}
// barba-de-velho pendurada
for(let i=0;i<95;i++){const l=R()<.62,x=l?rr(120,420):rr(900,1070),y=rr(-20,l?1300:900);if(l&&x>eL(y)+30)continue;const n=1+R()*5;for(let j=0;j<n;j++){const len=rr(40,190);c.strokeStyle=R()<.5?g(.012,.95):g(.8,.05+.22*near(x,y,1000));c.lineWidth=rr(1,2.6);c.beginPath();c.moveTo(x+j*7,y);c.quadraticCurveTo(x+j*7+rr(-9,9),y+len*.5,x+j*7+rr(-5,5),y+len);c.stroke()}}
// frente: folhas escuras
c.save();c.filter='blur(2.5px)';for(let i=0;i<90;i++){const x=rr(-20,W+20),e=Math.abs(x-W/2)/(W/2);const y=H+20;const h=rr(60,150)+e*e*rr(80,240);c.strokeStyle=g(.006);c.lineWidth=rr(5,13);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+rr(-20,20),y-h*.6,x+rr(-70,70),y-h);c.stroke()}c.restore();
// esporos
for(let i=0;i<120;i++){const x=rr(330,1040),y=rr(250,1900),s=rr(1,3.4),a=rr(.2,.85)*(.25+near(x,y,1100));if(R()<.25)glow(x,y,s*7,a*.35);c.fillStyle=g(1,a);c.beginPath();c.arc(x,y,s,0,7);c.fill()}
// escurece onde vai texto
{let q=c.createLinearGradient(0,0,W*.62,0);q.addColorStop(0,g(0,.55));q.addColorStop(1,g(0,0));c.fillStyle=q;c.fillRect(0,0,W,H);q=c.createLinearGradient(0,1750,0,H);q.addColorStop(0,g(0,0));q.addColorStop(1,g(0,.45));c.fillStyle=q;c.fillRect(0,0,W,H)}
