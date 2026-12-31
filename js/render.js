import { state } from "./state.js?v=156";
import { classes, MAP, ACID_POOL_LIFE, MINI_PLANT_RANGE } from "./config.js?v=156";
import { ctx, canvas } from "./canvas.js?v=156";
import { rayMapLength } from "./utils.js?v=156";
import { headRadiusOf } from "./bosses/snake.js?v=156";
import { stompSegsOf, crackPathOf } from "./bosses/earthDragon.js?v=156";

/* HUGO #152: Trail-Farbe je Projektil-Typ (Parallele zu shardColor in projectiles.js) */
function shardColorFor(p){
 const m={shard:'#dfe9ff',stone:'#ffcf9a',snake:'#7ee0c2',venom:'#8cf838',nexusBolt:'#c77dff',growth:'#a4e87b',boomerang:'#e0c7ff',sgBolt:'#3ecfd8',sgShot:'#3ecfd8',tankAxe:'#ffd9a0',tankHammer:'#ffd9a0',acid:'#c8f75a',seed:'#e7ffa3',mirror:'#d6d0ff',teleport:'#b36bff',giant:'#ffb06c',splitter:'#ffcf75',planet:'#a9bfff',chain:'#d8aaff',time:'#79e6ff',rain:'#d2b3ff',fusion:'#ff8dce',magnet:'#ff5c8a',core:'#ffdc75',chainLink:'#bfa4ff',planetMoon:'#b6d5ff',vine:'#8cf838',acidrain:'#a4f23c',shuriken:'#aab8ff',sgSpear:'#d8c9a3',sgBoomerang:'#c98f3d'};
 return m[p.type]||null
}

function drawBackground(){
 const s=state;
 if(s.selectedBoss==='dragon'){
  ctx.fillStyle='#1d0908';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#32120e':'#260d0b';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#68251a';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<70;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.strokeStyle='#9b321b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+15,y+10);ctx.lineTo(x+23,y+3);ctx.stroke()}
  ctx.fillStyle='#5a1b12';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#ff512c';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='gunball'){
  ctx.fillStyle='#080510';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#171027':'#0e091a';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#35234f';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<85;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#a77aff55';ctx.beginPath();ctx.arc(x,y,2+(i%3),0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#24133e';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#b58aff';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='snake'){
  ctx.fillStyle='#0a1c0d';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#122b15':'#0b1e0e';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#1f4223';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<80;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.strokeStyle='#2c5c31';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+14);ctx.quadraticCurveTo(x+5,y,x+13,y+2);ctx.stroke()}
  for(let i=0;i<45;i++){const x=(i*271+41)%s.arena.w,y=(i*149+67)%s.arena.h;ctx.fillStyle='#3fae4a55';ctx.beginPath();ctx.ellipse(x,y,6+(i%3)*2,3,0.6,0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#122406';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#5fd44a';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='shadow'){
  ctx.fillStyle='#0b0714';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#161028':'#0d0819';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#2c2047';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<80;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#7b4dff44';ctx.beginPath();ctx.arc(x,y,2+(i%3),0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#1c1230';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#8f6dff';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='plant'){
  /* EIGENE Sumpf-Erde-Arena (Hugo #48: "die arena ist dort irgendwie die vom slime") */
  ctx.fillStyle='#1a120a';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#221709':'#150e06';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#332410';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  /* Moos-Flecken + Erdschollen */
  for(let i=0;i<50;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#2e4a1a66';ctx.beginPath();ctx.ellipse(x,y,7+(i%3)*3,4+(i%2)*2,.5,0,Math.PI*2);ctx.fill()}
  /* Wurzel-Gestruepp */
  for(let i=0;i<70;i++){const x=(i*271+41)%s.arena.w,y=(i*149+67)%s.arena.h;ctx.strokeStyle='#4a3218';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+12);ctx.quadraticCurveTo(x+7,y,x+16,y+4);ctx.stroke()}
  /* Kleine Grashalme */
  for(let i=0;i<60;i++){const x=(i*197+59)%s.arena.w,y=(i*233+97)%s.arena.h;ctx.strokeStyle='#5a8c2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2,y-8);ctx.moveTo(x+4,y);ctx.lineTo(x+4,y-6);ctx.stroke()}
  ctx.fillStyle='#0f2a08';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#9be15d';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='tankBrothers'){
  /* THRONSAAL: Holzboden, roter Teppich, weisse gemusterte Saeulen, bunte Fenster, leerer Thron */
  const W=s.arena.w,H=s.arena.h;
  ctx.fillStyle='#5d3d1e';ctx.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=46){ /* Holzboden: Bretter mit Maserung */
   ctx.fillStyle=((y/46)%2===0)?'#6b4a26':'#63431f';ctx.fillRect(0,y,W,46);
   ctx.strokeStyle='#4a2f14';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,y+46);ctx.lineTo(W,y+46);ctx.stroke();
   for(let i=0;i<26;i++){const gx=(i*389+y*97)%W,gy=y+6+((i*53)%34);ctx.strokeStyle='#7a5a30';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(gx,gy);ctx.quadraticCurveTo(gx+22,gy+4,gx+48,gy+1);ctx.stroke()}
  }
  /* Rueckwand (oben) + Thron */
  ctx.fillStyle='#3a2a4a';ctx.fillRect(0,0,W,150);
  ctx.strokeStyle='#c9a227';ctx.lineWidth=3;ctx.strokeRect(20,20,W-40,110);
  const tx=W/2,ty=96;
  ctx.fillStyle='#c9a227';ctx.strokeStyle='#7a5e10';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(tx-46,ty+34);ctx.lineTo(tx-46,ty-38);ctx.quadraticCurveTo(tx,ty-58,tx+46,ty-38);ctx.lineTo(tx+46,ty+34);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillRect(tx-52,ty+30,104,14);ctx.fillRect(tx-40,ty+44,80,10);
  ctx.fillStyle='#8a6a14';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(tx-32+i*16,ty-30,4,0,Math.PI*2);ctx.fill()}
  /* roter Teppich in der Mitte */
  ctx.fillStyle='#8e1f1f';ctx.fillRect(W/2-70,150,140,H-150);
  ctx.strokeStyle='#e8c25a';ctx.lineWidth=4;ctx.strokeRect(W/2-70,150,140,H-150);ctx.strokeRect(W/2-58,162,116,H-174);
  ctx.fillStyle='#e8c25a';for(let y=190;y<H-40;y+=90){ctx.beginPath();ctx.arc(W/2,y,12,0,Math.PI*2);ctx.fill()}
  /* weisse gemusterte Saeulen an den Seiten */
  for(const sx of [W*.16,W*.84]){
   for(let y=210;y<H-120;y+=210){
    ctx.fillStyle='#e8e4da';ctx.fillRect(sx-26,y,52,180);
    ctx.strokeStyle='#b8b2a4';ctx.lineWidth=2;ctx.strokeRect(sx-26,y,52,180);
    ctx.fillStyle='#c5beb0';ctx.fillRect(sx-32,y-12,64,14);ctx.fillRect(sx-32,y+178,64,14);
    ctx.fillStyle='#9a9484';
    for(let k=0;k<4;k++){ctx.beginPath();ctx.arc(sx,y+34+k*42,9,0,Math.PI*2);ctx.fill()}
    ctx.strokeStyle='#8a8474';ctx.beginPath();ctx.arc(sx,y+34,13,0,Math.PI*2);ctx.stroke()
   }
  }
  /* bunte Fenster an den Seitenwaenden */
  for(const [wx,side] of [[40,'l'],[W-40,'r']]){
   for(let fy=260;fy<H-260;fy+=260){
    ctx.fillStyle='#1c1430';ctx.fillRect(wx-24,fy,48,190);
    const cols=['#3fa0ff','#ff5a4d','#ffd23a','#5fd44a','#b58aff'];
    for(let r=0;r<5;r++)for(let cix=0;cix<2;cix++){ctx.fillStyle=cols[(r+cix)%5];ctx.globalAlpha=.85;ctx.fillRect(wx-20+cix*20,fy+6+r*36,18,32);ctx.globalAlpha=1}
    ctx.strokeStyle='#c9a227';ctx.lineWidth=2;ctx.strokeRect(wx-24,fy,48,190);
    ctx.beginPath();ctx.moveTo(wx,fy);ctx.lineTo(wx,fy+190);ctx.moveTo(wx-24,fy);ctx.quadraticCurveTo(wx,fy-16,wx+24,fy);ctx.stroke()
   }
  }
  ctx.fillStyle='#241a10';ctx.fillRect(0,0,W,25);ctx.fillRect(0,H-25,W,25);ctx.fillRect(0,0,25,H);ctx.fillRect(W-25,0,25,H);ctx.strokeStyle='#c9a227';ctx.lineWidth=4;ctx.strokeRect(25,25,W-50,H-50)
 }else if(s.selectedBoss==='earthDragon'){
  /* ERDDRACHE-ARENA (Hugo #70): GRUEN, mit ein paar Felsen und Baeumen */
  ctx.fillStyle='#12300f';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#1a3d14':'#143311';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#265c1e';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  /* Moos + Erdflecken (dreckig) */
  for(let i=0;i<55;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#2e5c1a66';ctx.beginPath();ctx.ellipse(x,y,8+(i%3)*3,5+(i%2)*2,.5,0,Math.PI*2);ctx.fill()}
  for(let i=0;i<40;i++){const x=(i*223+37)%s.arena.w,y=(i*157+71)%s.arena.h;ctx.fillStyle='#3d2c16aa';ctx.beginPath();ctx.ellipse(x,y,6+(i%3)*2,4,0.4,0,Math.PI*2);ctx.fill()}
  /* GRAS */
  for(let i=0;i<90;i++){const x=(i*197+59)%s.arena.w,y=(i*233+97)%s.arena.h;ctx.strokeStyle='#4a8c2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2,y-9);ctx.moveTo(x+5,y);ctx.lineTo(x+6,y-7);ctx.moveTo(x-4,y);ctx.lineTo(x-5,y-6);ctx.stroke()}
  /* FELSEN */
  for(let i=0;i<20;i++){const x=(i*271+41)%s.arena.w,y=(i*149+67)%s.arena.h;ctx.save();ctx.translate(x,y);ctx.fillStyle='#5a5a52';ctx.strokeStyle='#2e2e28';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-14,6);ctx.lineTo(-9,-9);ctx.lineTo(4,-12);ctx.lineTo(14,-3);ctx.lineTo(11,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#6e6e6488';ctx.beginPath();ctx.moveTo(-7,-4);ctx.lineTo(2,-8);ctx.lineTo(8,-2);ctx.closePath();ctx.fill();ctx.restore()}
  /* BAEUME (deko, nicht kollidierend) */
  for(let i=0;i<16;i++){const x=(i*401+137)%s.arena.w,y=(i*311+211)%s.arena.h;ctx.save();ctx.translate(x,y);
   ctx.fillStyle='#0a1f08aa';ctx.beginPath();ctx.ellipse(0,26,34,11,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#4a3218';ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2;ctx.fillRect(-7,-26,14,52);ctx.strokeRect(-7,-26,14,52);
   ctx.fillStyle='#3f7d2c';for(let c=0;c<5;c++){const a=c*1.256+i;ctx.beginPath();ctx.arc(Math.cos(a)*17,-32+Math.sin(a)*9,15+((i+c)%3)*4,0,Math.PI*2);ctx.fill()}
   ctx.fillStyle='#57a639';ctx.beginPath();ctx.arc(0,-36,13,0,Math.PI*2);ctx.fill();
   ctx.restore()}
  ctx.fillStyle='#0f2a08';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#7dff3f';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else if(s.selectedBoss==='slimeGeneral'){
  /* SLIME-GENERAL-ARENA (Hugo #104): VERSCHNEIT + DRECKIG, dunkel-tuerkiser Rand */
  ctx.fillStyle='#aebdc9';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#c2d0da':'#9fb0bd';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#7e93a1';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<60;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#6b5636aa';ctx.beginPath();ctx.ellipse(x,y,8+(i%3)*4,5+(i%2)*3,.6,0,Math.PI*2);ctx.fill()}
  for(let i=0;i<110;i++){const x=(i*271+41)%s.arena.w,y=(i*149+67)%s.arena.h;ctx.fillStyle='#ffffffcc';ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill()}
  for(let i=0;i<40;i++){const x=(i*197+59)%s.arena.w,y=(i*233+97)%s.arena.h;ctx.fillStyle='#e8f2f8aa';ctx.beginPath();ctx.ellipse(x,y,10+(i%3)*4,5,0,0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#5c4a2e';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#0e7c86';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }else{
  ctx.fillStyle='#63dff5';ctx.fillRect(0,0,s.arena.w,s.arena.h);
  for(let x=0;x<s.arena.w;x+=100)for(let y=0;y<s.arena.h;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?'#83efff':'#55cce9';ctx.fillRect(x,y,100,100);ctx.strokeStyle='#36b5d9';ctx.lineWidth=2;ctx.strokeRect(x,y,100,100)}
  for(let i=0;i<95;i++){const x=(i*317+83)%s.arena.w,y=(i*193+127)%s.arena.h;ctx.fillStyle='#c5fbff88';ctx.beginPath();ctx.arc(x,y,2+(i%3),0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#2caacb';ctx.fillRect(0,0,s.arena.w,25);ctx.fillRect(0,s.arena.h-25,s.arena.w,25);ctx.fillRect(0,0,25,s.arena.h);ctx.fillRect(s.arena.w-25,0,25,s.arena.h);ctx.strokeStyle='#b8f7ff';ctx.lineWidth=4;ctx.strokeRect(25,25,s.arena.w-50,s.arena.h-50)
 }
}

/* NEXUS (Hugo #84, SECRETS-PAKET 2): schwebender Kristall-Waechter mit
   BLINK-Teleport, kreisenden SCHERBEN und rotierendem VORGEWARNTEM STRAHL */
export function drawNexus(b){
 const s=state;
 ctx.save();
 /* STRAHL: erst VORWARNUNG (blinkend), dann aktiver Laser */
 if(b.beamWarn>0){
  ctx.save();ctx.globalAlpha=.25+Math.sin(s.elapsed*18)*.2;ctx.strokeStyle='#ff4b6e';ctx.lineWidth=4;ctx.setLineDash([14,10]);
  ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+Math.cos(b.beamAngle)*1600,b.y+Math.sin(b.beamAngle)*1600);ctx.stroke();ctx.restore()
 }
 if(b.beamActive>0){
  ctx.save();const g=ctx.createLinearGradient(b.x,b.y,b.x+Math.cos(b.beamAngle)*1600,b.y+Math.sin(b.beamAngle)*1600);
  g.addColorStop(0,'#ffd7de');g.addColorStop(1,'#ff4b6e00');ctx.strokeStyle=g;ctx.lineWidth=22;ctx.shadowColor='#ff4b6e';ctx.shadowBlur=24;
  ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+Math.cos(b.beamAngle)*1600,b.y+Math.sin(b.beamAngle)*1600);ctx.stroke();ctx.restore()
 }
 /* SCHERBEN: kleine Diamanten, kreisen um den Koerper */
 for(const sh of b.shards){ /* HUGO #152: Scherben mit Glow + Puls, deutlich sichtbarer */
  const sx=b.x+Math.cos(sh.ang)*(b.r+46),sy=b.y+Math.sin(sh.ang)*(b.r+46);
  const pu=1+Math.sin((s.elapsed||0)*6+sh.ang*3)*.12;
  ctx.save();ctx.translate(sx,sy);ctx.rotate(sh.ang*2);ctx.shadowColor='#a24bff';ctx.shadowBlur=18;
  ctx.fillStyle='#b98aff';ctx.strokeStyle='#e6d4ff';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(0,-17*pu);ctx.lineTo(11*pu,0);ctx.lineTo(0,17*pu);ctx.lineTo(-11*pu,0);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;ctx.fillStyle='#f5ebff';
  ctx.beginPath();ctx.moveTo(0,-8*pu);ctx.lineTo(4*pu,0);ctx.lineTo(0,8*pu);ctx.lineTo(-4*pu,0);ctx.closePath();ctx.fill();
  ctx.restore()
 }
 /* KOERPER: rotierender Kristall-Diamant + Schwebe */
 ctx.translate(b.x,b.y+(b.wobble||0));ctx.rotate(b.rotation);
 const g2=ctx.createLinearGradient(0,-b.r,0,b.r);g2.addColorStop(0,'#e0b3ff');g2.addColorStop(.5,'#8a3fd8');g2.addColorStop(1,'#4a1a86');
 ctx.fillStyle=g2;ctx.strokeStyle='#f0e2ff';ctx.lineWidth=3;ctx.shadowColor='#a24bff';ctx.shadowBlur=30;
 ctx.beginPath();ctx.moveTo(0,-b.r);ctx.lineTo(b.r*.62,0);ctx.lineTo(0,b.r);ctx.lineTo(-b.r*.62,0);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.shadowBlur=0;ctx.fillStyle='#f5ebff';ctx.beginPath();ctx.arc(0,0,b.r*.2,0,Math.PI*2);ctx.fill();
 if(b.flash>0){ctx.globalAlpha=b.flash*.6;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-b.r);ctx.lineTo(b.r*.62,0);ctx.lineTo(0,b.r);ctx.lineTo(-b.r*.62,0);ctx.closePath();ctx.fill()}
 ctx.restore()
}

export function drawSlime(b){
 const x=b.x,y=b.y,r=b.r;ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#06131d99';ctx.beginPath();ctx.ellipse(5,r*.55,r*1.02,r*.27,0,0,Math.PI*2);ctx.fill();
 /* SCHLITTERN & WACKELN (Hugo #60): Rutscht der Slime auf dich zu, hängt sein
    Unterkörper ECHT nach hinten (Scherung entgegen der Laufrichtung) und der
    Körper ist gestreckt wie beim Sprinten. Bleibt er stehen, wobbelt der ganze
    Schleimkörper (gedämpftes Squash&Stretch). */
 const vx=b.vx||0,vy=b.vy||0,sp=Math.hypot(vx,vy);
 ctx.save();
 if(sp>40&&b.dash>0){
  const ang=Math.atan2(vy,vx);
  ctx.rotate(ang);ctx.transform(1,0,-.26,1,0,0);ctx.scale(1.16,.86);ctx.rotate(-ang)
 }else{
  const w=Math.sin(b.wobble*2.2);
  ctx.scale(1+w*.06,1-w*.06)
 }
 const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#b8ffff');g.addColorStop(.3,'#41d9f4');g.addColorStop(.72,'#087fca');g.addColorStop(1,'#064775');ctx.fillStyle=g;
 ctx.beginPath();ctx.moveTo(-r,r*.42);ctx.bezierCurveTo(-r*1.12,-r*.1,-r*.65,-r*.93,0,-r*.9);ctx.bezierCurveTo(r*.75,-r*.98,r*1.13,-r*.2,r,r*.42);ctx.quadraticCurveTo(r*.7,r*.76,0,r*.67);ctx.quadraticCurveTo(-r*.7,r*.76,-r,r*.42);ctx.fill();
 ctx.fillStyle='#06314d';ctx.beginPath();ctx.ellipse(-r*.3,-r*.05,r*.12,r*.14,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(r*.3,-r*.05,r*.12,r*.14,0,0,Math.PI*2);ctx.fill();
 ctx.restore();ctx.restore();
 if(b.type!=='healerCompanion'){ctx.fillStyle='#071622';ctx.fillRect(x-r*.65,y-r-15,r*1.3,5);ctx.fillStyle='#55eaff';ctx.fillRect(x-r*.65,y-r-15,r*1.3*Math.max(0,b.hp/b.maxHp),5)}
}

/* SLIME-GENERAL (Hugo #104): Schleim-Körper in DUNKEL-TUERKIS + WIKINGER-HELM
   (graue Kuppel + 2 Hoerner) + BANNER. final=true: Risse + Tropfen in der Textur
   (seine Einzelteile waren zu verletzt) + Windup-Ring. */
export function drawSlimeGeneral(b){
 const x=b.x,y=b.y,r=b.r;ctx.save();ctx.translate(x,y);
 /* Hugo #106: finale ANGRIFFS-Animation — er baeumt sich auf (leaned zurueck, groesser) */
 if(b.final&&b.windup>0){const k=Math.min(1,b.windup/2.5);ctx.rotate(-k*.22);ctx.scale(1+k*.5,1+k*.3)} /* Hugo #114: wird in der Animation GROESSER */
 ctx.fillStyle='#06131d55';ctx.beginPath();ctx.ellipse(5,r*.55,r*1.02,r*.27,0,0,Math.PI*2);ctx.fill();
 /* BANNER (hinten links) */
 ctx.strokeStyle='#5a4632';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-r*.7,-r*.2);ctx.lineTo(-r*.7,-r*1.7);ctx.stroke();
 ctx.fillStyle='#0e7c86';ctx.strokeStyle='#063a41';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-r*.7,-r*1.7);ctx.lineTo(-r*.05,-r*1.45);ctx.lineTo(-r*.7,-r*1.18);ctx.closePath();ctx.fill();ctx.stroke();
 /* KOERPER */
 const w=Math.sin(b.wobble*2.2);ctx.scale(1+w*.06,1-w*.06);
 const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#7fe8e0');g.addColorStop(.3,'#2aa8ad');g.addColorStop(.72,'#0e7c86');g.addColorStop(1,'#07454d');ctx.fillStyle=g;
 ctx.beginPath();ctx.moveTo(-r,r*.42);ctx.bezierCurveTo(-r*1.12,-r*.1,-r*.65,-r*.93,0,-r*.9);ctx.bezierCurveTo(r*.75,-r*.98,r*1.13,-r*.2,r,r*.42);ctx.quadraticCurveTo(r*.7,r*.76,0,r*.67);ctx.quadraticCurveTo(-r*.7,r*.76,-r,r*.42);ctx.fill();
 ctx.fillStyle='#062a2e';ctx.beginPath();ctx.ellipse(-r*.3,-r*.05,r*.12,r*.14,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(r*.3,-r*.05,r*.12,r*.14,0,0,Math.PI*2);ctx.fill();
 /* WIKINGER-HELM */
 ctx.fillStyle='#8b939e';ctx.strokeStyle='#4a5058';ctx.lineWidth=2;
 ctx.beginPath();ctx.arc(0,-r*.55,r*.62,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#e8e2d0';ctx.strokeStyle='#9a9484';
 ctx.beginPath();ctx.moveTo(-r*.58,-r*.62);ctx.quadraticCurveTo(-r*.95,-r*.95,-r*.8,-r*1.15);ctx.quadraticCurveTo(-r*.6,-r*.85,-r*.45,-r*.72);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(r*.58,-r*.62);ctx.quadraticCurveTo(r*.95,-r*.95,r*.8,-r*1.15);ctx.quadraticCurveTo(r*.6,-r*.85,r*.45,-r*.72);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#5a626c';ctx.fillRect(-r*.62,-r*.62,r*1.24,r*.14);
 /* FINAL: Risse + Tropfen in der Textur */
 if(b.final){
  ctx.strokeStyle='#04262b';ctx.lineWidth=2.5;
  for(let i=0;i<5;i++){const a=i*1.26+.4;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.2,Math.sin(a)*r*.2);ctx.lineTo(Math.cos(a+1)*r*.7,Math.sin(a+1)*r*.7);ctx.stroke()}
  ctx.fillStyle='#0a5a63';ctx.beginPath();ctx.ellipse(r*.4,r*.5,r*.09,r*.2,0,0,Math.PI*2);ctx.fill();
  if(b.windup>1){for(let i=0;i<3;i++){const dx2=(i-1)*r*.4;ctx.beginPath();ctx.ellipse(dx2,r*.55+Math.sin(state.elapsed*6+i)*3,3,7+ (b.windup||0),0,0,Math.PI*2);ctx.fill()}} /* Hugo #114: tropft beim Zerfliessen */
 }
 ctx.restore();
 /* Windup-Telegraph des finalen Generals */
 if(b.final&&b.windup>0){ctx.save();ctx.globalAlpha=.4+.3*Math.sin(state.elapsed*20);ctx.strokeStyle='#0e7c86';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,r+14+b.windup*8,0,Math.PI*2);ctx.stroke();ctx.restore()}
 ctx.fillStyle='#05181b';ctx.fillRect(x-r*.65,y-r-15,r*1.3,5);ctx.fillStyle='#12b5bd';ctx.fillRect(x-r*.65,y-r-15,r*1.3*Math.max(0,b.hp/b.maxHp),5);
}

/* SLIME-GENERAL-Minions (Hugo #104): kleiner tuerkiser Schleim + Waffe */
export function drawSgMinion(b){
 const x=b.x,y=b.y,r=b.r;ctx.save();ctx.translate(x,y);
 const w=Math.sin(b.wobble*3);ctx.scale(1+w*.08,1-w*.08);
 const pal=b.peer?['#cfe6ff','#4aa3ff','#123a66']:b.green?['#c8ffb8','#3fae49','#14501f']:['#8ff0e8','#2aa8ad','#0a5a63']; /* Hugo #114/119: eigene GRUEN, Peer-Schleime BLAU */
 const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,pal[0]);g.addColorStop(.5,pal[1]);g.addColorStop(1,pal[2]);
 ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-r,r*.4);ctx.bezierCurveTo(-r*1.1,-r*.2,-r*.6,-r*.9,0,-r*.85);ctx.bezierCurveTo(r*.7,-r*.95,r*1.1,-r*.2,r,r*.4);ctx.quadraticCurveTo(0,r*.75,0,r*.6);ctx.quadraticCurveTo(-r*.7,r*.7,-r,r*.4);ctx.fill();
 ctx.fillStyle='#062a2e';ctx.beginPath();ctx.arc(-r*.3,-r*.1,r*.13,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(r*.3,-r*.1,r*.13,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.rotate(b.angle||0);
 ctx.strokeStyle='#d8c9a3';ctx.fillStyle='#d8c9a3';ctx.lineWidth=2.5;
 if(b.weapon==='crossbow'){ctx.beginPath();ctx.arc(0,0,r*.9,-1.2,1.2);ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.9,0);ctx.lineTo(r*1.2,0);ctx.stroke()}
 else if(b.weapon==='sword'){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*1.5,0);ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.3,-r*.25);ctx.lineTo(r*.3,-r*.25);ctx.lineTo(r*.3,r*.25);ctx.lineTo(-r*.3,r*.25);ctx.closePath();ctx.fill()}
 else if(b.weapon==='shield'){ctx.fillStyle=(b.shieldDown>0)?'#4a515b':'#7d8894';ctx.beginPath();ctx.arc(0,0,r*.95,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#3c434c';ctx.stroke();ctx.fillStyle=(b.shieldDown>0)?'#0a3a41':'#0e7c86';ctx.beginPath();ctx.arc(0,0,r*.5,0,Math.PI*2);ctx.fill()}
 else{const L=(b.dash>0)?r*2.6:r*1.3;ctx.beginPath();ctx.moveTo(-r*.6,0);ctx.lineTo(L,0);ctx.stroke();ctx.fillStyle='#cfd6dd';ctx.beginPath();ctx.moveTo(L,0);ctx.lineTo(L-r*.4,-r*.22);ctx.lineTo(L-r*.4,r*.22);ctx.closePath();ctx.fill()}
 ctx.restore();
 /* SPEER-WAIT (wie Slime nach dem Dash): gruener Ring = JETZT angreifbar ohne Gegenangriff */
 if(b.weapon==='spear'&&b.wait>0){ctx.strokeStyle='#7dff3f';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,0,r+8,0,Math.PI*2);ctx.stroke()}
 ctx.restore();
 ctx.fillStyle='#05181b';ctx.fillRect(x-r*.65,y-r-10,r*1.3,4);ctx.fillStyle='#12b5bd';ctx.fillRect(x-r*.65,y-r-10,r*1.3*Math.max(0,b.hp/b.maxHp),4);
}

/* SLIME-GENERAL-Koloss/Riese/Mega (Hugo #104): grosse tuerkise Kugel + Riesen-Waffe */
export function drawSgBig(b){
 const x=b.x,y=b.y,r=b.r;ctx.save();ctx.translate(x,y);
 const w=Math.sin(b.wobble*2.2);ctx.scale(1+w*.05,1-w*.05);
 const pal=b.peer?['#cfe6ff','#4aa3ff','#123a66']:b.green?['#c8ffb8','#3fae49','#14501f']:['#8ff0e8','#1f9aa0','#07454d']; /* Hugo #114/119: eigene GRUEN, Peer BLAU */
 const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,pal[0]);g.addColorStop(.4,pal[1]);g.addColorStop(1,pal[2]);
 ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-r,r*.42);ctx.bezierCurveTo(-r*1.12,-r*.1,-r*.65,-r*.93,0,-r*.9);ctx.bezierCurveTo(r*.75,-r*.98,r*1.13,-r*.2,r,r*.42);ctx.quadraticCurveTo(r*.7,r*.76,0,r*.67);ctx.quadraticCurveTo(-r*.7,r*.76,-r,r*.42);ctx.fill();
 ctx.fillStyle='#062a2e';ctx.beginPath();ctx.ellipse(-r*.3,-r*.1,r*.11,r*.13,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(r*.3,-r*.1,r*.11,r*.13,0,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.rotate(b.angle||0);
 if(b.weapon==='hammer'){ctx.strokeStyle='#6b5636';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*1.2,-r*.4);ctx.stroke();ctx.fillStyle='#3c434c';ctx.strokeStyle='#20242c';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(r*1.0,-r*.75,r*.7,r*.7,6);ctx.fill();ctx.stroke()}
 else if(b.weapon==='cannon'){ctx.fillStyle='#2c313c';ctx.strokeStyle='#12151c';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(r*.3,-r*.3,r*1.3,r*.6,8);ctx.fill();ctx.stroke();ctx.fillStyle='#0b0d12';ctx.beginPath();ctx.arc(r*1.6,0,r*.3,0,Math.PI*2);ctx.fill()}
 else if(b.weapon==='shield'){
  ctx.fillStyle=(b.blocksLeft<=0)?'#4a515b':'#7d8894';ctx.strokeStyle='#3c434c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(r*.4,0,r*1.05,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#0e7c86';ctx.beginPath();ctx.arc(r*.4,0,r*.55,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cfd6dd';for(let i=0;i<6;i++){const sa=-1.2+i*.48;ctx.beginPath();ctx.moveTo(r*.4+Math.cos(sa)*r*1.05,Math.sin(sa)*r*1.05);ctx.lineTo(r*.4+Math.cos(sa)*r*1.45,Math.sin(sa)*r*1.45);ctx.lineTo(r*.4+Math.cos(sa+.18)*r*1.05,Math.sin(sa+.18)*r*1.05);ctx.closePath();ctx.fill()}
  if(b.sprinting){ctx.globalAlpha=.5+.3*Math.sin(state.elapsed*18);ctx.strokeStyle='#cfeff5';ctx.lineWidth=4;ctx.beginPath();ctx.arc(r*.4,0,r*1.25,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 }
 else if(b.weapon==='axe'){ctx.strokeStyle='#6b5636';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-r*.3,0);ctx.lineTo(r*1.2,-r*.5);ctx.stroke();ctx.fillStyle='#9aa3ad';ctx.strokeStyle='#3c434c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(r*1.0,-r*.95);ctx.quadraticCurveTo(r*1.9,-r*.5,r*1.15,r*.05);ctx.lineTo(r*.95,-r*.1);ctx.closePath();ctx.fill();ctx.stroke()}
 else if(b.weapon==='spear'){ /* Hugo #114: LANGER Speer mit Blatt-Spitze; beim Wurf transparentes "weg"-Zeichen */
  ctx.strokeStyle='#d8c9a3';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-r*.9,0);ctx.lineTo(r*2.2,0);ctx.stroke();
  ctx.fillStyle='#cfd6dd';ctx.strokeStyle='#7d8894';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(r*2.2,0);ctx.lineTo(r*1.45,-r*.3);ctx.quadraticCurveTo(r*1.75,0,r*1.45,r*.3);ctx.closePath();ctx.fill();ctx.stroke();
  if(b.spear===false){ctx.globalAlpha=.4+.3*Math.sin(state.elapsed*14);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r+10,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 }
 else{ /* Hugo #114: RIESIGER STACHEL-BUMERANG (rotierend, Stacheln vorne) */
  ctx.save();ctx.translate(r*.6,-r*.55);ctx.rotate(state.elapsed*7);
  ctx.strokeStyle='#c98f3d';ctx.lineWidth=9;ctx.lineCap='round';
  ctx.beginPath();ctx.arc(0,0,r*.6,Math.PI*.15,Math.PI*1.15);ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,r*.6,Math.PI*1.35,Math.PI*2.15);ctx.stroke();
  ctx.fillStyle='#e8ecf2';ctx.strokeStyle='#7d8894';ctx.lineWidth=1.5;
  for(let i=0;i<4;i++){const a=Math.PI*.18+i*.26,cx=Math.cos(a)*r*.6,cy=Math.sin(a)*r*.6;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*r*.32,cy+Math.sin(a)*r*.32);ctx.lineTo(cx+Math.cos(a+.3)*r*.13,cy+Math.sin(a+.3)*r*.13);ctx.closePath();ctx.fill();ctx.stroke()}
  ctx.restore()
 }
 ctx.restore();
 /* KO-Sterne */
 if(b.koT>0){ctx.fillStyle='#ffe75a';for(let i=0;i<3;i++){const sa=i*2.1+state.elapsed*6;ctx.beginPath();ctx.arc(x+Math.cos(sa)*r*.6,y-r*.95+Math.sin(sa)*r*.15,r*.1,0,Math.PI*2);ctx.fill()}}
 ctx.restore();
 ctx.fillStyle='#05181b';ctx.fillRect(x-r*.65,y-r-14,r*1.3,5);ctx.fillStyle='#12b5bd';ctx.fillRect(x-r*.65,y-r-14,r*1.3*Math.max(0,b.hp/b.maxHp),5);
}

/* SLIME-GENERAL-Ueberreste (Hugo #104): dunkle, unzerstoerbare Pfütze */
export function drawSgRemains(r){
 ctx.save();ctx.translate(r.x,r.y);
 ctx.fillStyle='#0a3a41cc';ctx.beginPath();ctx.ellipse(0,0,r.r,r.r*.55,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#0e7c86';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle='#062a2e';ctx.beginPath();ctx.arc(-r.r*.3,-r.r*.1,r.r*.12,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(r.r*.3,-r.r*.1,r.r*.12,0,Math.PI*2);ctx.fill();
 ctx.restore()
}

/* Gunball: dunkle Kriegsmaschine mit rotierendem Pistolenlauf-Kranz */
export function drawGunball(b){
 const r=b.r,s=state,vuln=b.mode==='vulnerable',pulse=.55+Math.sin(s.elapsed*6)*.3;
 const pa=state.player?Math.atan2(state.player.y-b.y,state.player.x-b.x):0;
 ctx.save();ctx.translate(b.x,b.y);
 const halo=ctx.createRadialGradient(0,0,r*.5,0,0,r*2.3);
 halo.addColorStop(0,vuln?'rgba(130,90,200,'+(.26*pulse)+')':'rgba(255,46,16,'+(.32*pulse)+')');
 halo.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,r*2.3,0,Math.PI*2);ctx.fill();
 ctx.restore();
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rotation);
 for(let i=0;i<14;i++){
  ctx.save();ctx.rotate(i*Math.PI*2/14);
  const barrel=ctx.createLinearGradient(0,-9,0,9);
  barrel.addColorStop(0,'#4a5162');barrel.addColorStop(.45,'#191c26');barrel.addColorStop(1,'#05060b');
  ctx.fillStyle=barrel;ctx.strokeStyle='#3f4657';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(r*.84,-9,r*.48,18,4);ctx.fill();ctx.stroke();
  ctx.fillStyle='#10121b';ctx.fillRect(r*.94,-16,r*.28,7);
  ctx.fillStyle='#000';ctx.beginPath();ctx.arc(r*1.3,0,7,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=vuln?'#6a5a95':'#ff2c12';ctx.shadowColor=vuln?'#a58aff':'#ff2c12';ctx.shadowBlur=vuln?8:14;
  ctx.beginPath();ctx.arc(r*1.3,0,3+pulse*1.6,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.restore()
 }
 ctx.save();ctx.rotate(-b.rotation*1.6);
 for(let i=0;i<10;i++){
  ctx.save();ctx.rotate(i*Math.PI/5);
  ctx.fillStyle='#262a38';ctx.strokeStyle='#565d75';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.roundRect(r*.56,-5,r*.2,10,3);ctx.fill();ctx.stroke();
  ctx.fillStyle=vuln?'#8d7bc0':'#ff5a2e';ctx.beginPath();ctx.arc(r*.74,0,2.4,0,Math.PI*2);ctx.fill();
  ctx.restore()
 }
 ctx.restore();
 ctx.shadowColor=vuln?'#8f63d8':'#ff3814';ctx.shadowBlur=32;
 const metal=ctx.createRadialGradient(-r*.35,-r*.42,5,0,0,r);
 if(vuln){metal.addColorStop(0,'#9a93ad');metal.addColorStop(.25,'#6d6584');metal.addColorStop(.6,'#463f5c');metal.addColorStop(.85,'#282238');metal.addColorStop(1,'#120e1e')}
 else{metal.addColorStop(0,'#5f6678');metal.addColorStop(.22,'#3a3f4e');metal.addColorStop(.5,'#22252f');metal.addColorStop(.8,'#101219');metal.addColorStop(1,'#04040a')}
 ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#020308';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,r-2,0,Math.PI*2);ctx.stroke();
 if(!vuln){ctx.strokeStyle='rgba(255,64,30,'+(.3+pulse*.3)+')';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,r-4,-2.7,-.45);ctx.stroke()}
 ctx.strokeStyle='#31374a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,r*.8,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle='#171a26';ctx.strokeStyle='#454b60';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.roundRect(-r*.5,-r*.36,r,r*.72,20);ctx.fill();ctx.stroke();
 ctx.fillStyle='#0d0f18';
 for(let k=0;k<3;k++){ctx.beginPath();ctx.roundRect(-r*.38+k*r*.16,-r*.28,r*.08,r*.12,2);ctx.fill()}
 for(let k=0;k<3;k++){ctx.beginPath();ctx.roundRect(-r*.38+k*r*.16,r*.16,r*.08,r*.12,2);ctx.fill()}
 ctx.fillStyle='#3a4054';
 for(const px of [-r*.42,r*.36])for(const py of [-r*.3,r*.3]){ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fill()}
 if(vuln){
  ctx.strokeStyle='#d88cff';ctx.lineWidth=2;ctx.globalAlpha=.9;
  ctx.beginPath();ctx.moveTo(-r*.55,-r*.2);ctx.lineTo(-r*.3,-r*.05);ctx.lineTo(-r*.45,r*.1);ctx.lineTo(-r*.15,r*.28);ctx.moveTo(r*.25,-r*.3);ctx.lineTo(r*.4,-r*.05);ctx.lineTo(r*.2,r*.12);ctx.stroke();
  ctx.globalAlpha=1
 }
 ctx.restore();
 ctx.save();ctx.translate(b.x+Math.cos(pa)*r*.14,b.y+Math.sin(pa)*r*.14);ctx.rotate(pa);
 if(!vuln){
  ctx.fillStyle='#0a0b12';
  ctx.beginPath();ctx.moveTo(r*.02,-r*.36);ctx.lineTo(r*.34,-r*.14);ctx.lineTo(r*.06,-r*.1);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(r*.02,r*.36);ctx.lineTo(r*.34,r*.14);ctx.lineTo(r*.06,r*.1);ctx.closePath();ctx.fill();
  ctx.shadowColor='#ff2410';ctx.shadowBlur=18;ctx.fillStyle='#ff3b1a';
  ctx.beginPath();ctx.moveTo(r*.08,-r*.26);ctx.lineTo(r*.3,-r*.15);ctx.lineTo(r*.08,-r*.16);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(r*.08,r*.26);ctx.lineTo(r*.3,r*.15);ctx.lineTo(r*.08,r*.16);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;ctx.fillStyle='#fff0c0';
  ctx.beginPath();ctx.arc(r*.12,-r*.2,2.5,0,Math.PI*2);ctx.arc(r*.12,r*.2,2.5,0,Math.PI*2);ctx.fill()
 }else{
  ctx.shadowColor='#6a4fa0';ctx.shadowBlur=10;ctx.fillStyle='#c9b2ff';
  ctx.beginPath();ctx.ellipse(r*.14,-r*.2,7,4.5,.25,0,Math.PI*2);ctx.ellipse(r*.14,r*.2,7,4.5,-.25,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#241a3a';ctx.beginPath();ctx.arc(r*.16,-r*.2,2,0,Math.PI*2);ctx.arc(r*.16,r*.2,2,0,Math.PI*2);ctx.fill()
 }
 ctx.fillStyle='#08090f';ctx.beginPath();ctx.roundRect(r*.18,-r*.1,r*.2,r*.2,4);ctx.fill();
 ctx.fillStyle=vuln?'#5a4a80':'#ff4318';
 for(let k=0;k<3;k++)ctx.fillRect(r*.21+k*r*.055,-r*.08,2.5,r*.16);
 ctx.restore();
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rotation);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2;
  ctx.save();ctx.rotate(a);
  const active=b.weaponIndex===i&&b.mode==='attacking';
  ctx.translate(0,-r-16);
  ctx.fillStyle='#10121c';ctx.strokeStyle=active?'#ff5a36':'#3c4254';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.roundRect(-17,6,34,12,4);ctx.fill();ctx.stroke();
  ctx.fillStyle=active?'#c6371f':'#23273a';ctx.strokeStyle=active?'#ffd8c2':'#59607a';ctx.lineWidth=2.5;
  if(i===0){ctx.fillRect(-10,-14,20,29);ctx.fillRect(-6,10,12,16);ctx.fillStyle=active?'#ff8a5a':'#3f455c';ctx.fillRect(-6,-14,12,7)}
  if(i===1){ctx.beginPath();ctx.moveTo(-13,14);ctx.lineTo(-9,-13);ctx.lineTo(0,-24);ctx.lineTo(9,-13);ctx.lineTo(13,14);ctx.closePath();ctx.fill();ctx.stroke()}
  if(i===2){ctx.fillRect(-15,-15,30,30);for(let k=-1;k<=1;k++)ctx.fillRect(k*8-2,-26,4,13)}
  if(i===3){ctx.fillRect(-7,-27,14,48);ctx.fillRect(-12,-10,24,8)}
  if(active){ctx.shadowColor='#ff2c12';ctx.shadowBlur=18;ctx.fillStyle='#ff6a3a';ctx.beginPath();ctx.arc(0,-18,4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
  ctx.restore()
 }
 ctx.restore();
 if(b.mode==='vulnerable'){
  ctx.strokeStyle='#d5b9ff';ctx.lineWidth=5;ctx.shadowColor='#a56aff';ctx.shadowBlur=25;ctx.beginPath();ctx.arc(b.x,b.y,r+18+Math.sin(s.elapsed*8)*4,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0
 }
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
}

/* Der Unbekannte des Schattens: gehüllte Gestalt mit Aetherschleier */
export function drawShadow(b){
 const r=b.r,s=state,vuln=b.mode==='vulnerable',pulse=.5+Math.sin(s.elapsed*5)*.3;
 ctx.save();ctx.translate(b.x,b.y);
 const aura=ctx.createRadialGradient(0,0,r*.4,0,0,r*2.2);
 aura.addColorStop(0,'rgba(120,80,220,'+(.3*pulse)+')');aura.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=aura;ctx.beginPath();ctx.arc(0,0,r*2.2,0,Math.PI*2);ctx.fill();
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3+s.elapsed*.9,len=r*(1.1+Math.sin(s.elapsed*3+i*2)*.22);
  ctx.strokeStyle='rgba(90,60,170,.5)';ctx.lineWidth=7;
  ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.7,Math.sin(a)*r*.55);
  ctx.quadraticCurveTo(Math.cos(a+.5)*len*1.3,Math.sin(a+.5)*len,Math.cos(a)*len,Math.sin(a+.25)*len);ctx.stroke()
 }
 const cloak=ctx.createLinearGradient(0,-r,0,r);
 cloak.addColorStop(0,'#1c1c30');cloak.addColorStop(1,'#08080f');
 ctx.fillStyle=cloak;ctx.strokeStyle='#3a2f66';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(0,-r*.95);
 ctx.bezierCurveTo(-r*.9,-r*.7,-r*1.05,r*.5,-r*.72,r*.75);
 ctx.quadraticCurveTo(0,r*.95,r*.72,r*.75);
 ctx.bezierCurveTo(r*1.05,r*.5,r*.9,-r*.7,0,-r*.95);ctx.fill();ctx.stroke();
 ctx.fillStyle='#191930';ctx.strokeStyle='#4a3d85';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.ellipse(0,-r*.5,r*.5,r*.42,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle='#030308';ctx.beginPath();ctx.ellipse(0,-r*.46,r*.34,r*.26,0,0,Math.PI*2);ctx.fill();
 ctx.shadowColor=vuln?'#40345e':'#9d7bff';ctx.shadowBlur=vuln?8:20;ctx.fillStyle=vuln?'#40345e':'#c7b4ff';
 ctx.beginPath();ctx.ellipse(-r*.15,-r*.48,r*.075,r*.05,.2,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(r*.15,-r*.48,r*.075,r*.05,-.2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 if(!vuln){ctx.fillStyle='rgba(157,123,255,'+(.12+Math.sin(s.elapsed*7)*.07)+')';ctx.beginPath();ctx.arc(0,0,r*1.15,0,Math.PI*2);ctx.fill()}
 if(vuln){ctx.setLineDash([10,7]);ctx.strokeStyle='#ff9b40';ctx.lineWidth=4;ctx.shadowColor='#f26a0e';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(0,0,r+20+Math.sin(s.elapsed*8)*4,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.shadowBlur=0}
 ctx.restore();
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
}

/* Drachenkopf als Ember-Hand */
function drawEmberHand(px,py,ang){
 ctx.save();ctx.translate(px,py);ctx.rotate(ang);
 if(Math.cos(ang)<0)ctx.scale(1,-1);
 ctx.fillStyle='#4a1a0b';ctx.strokeStyle='#ff7c2c';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(11,-9,28,18,6);ctx.fill();ctx.stroke();
 const head=ctx.createLinearGradient(25,-24,66,24);head.addColorStop(0,'#ffb34c');head.addColorStop(.35,'#f05a1b');head.addColorStop(.7,'#a52610');head.addColorStop(1,'#4a0d08');
 ctx.fillStyle=head;ctx.strokeStyle='#ff8b35';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(20,-16);ctx.lineTo(42,-24);ctx.lineTo(55,-17);ctx.lineTo(70,-9);ctx.lineTo(77,0);ctx.lineTo(70,9);ctx.lineTo(55,17);ctx.lineTo(42,24);ctx.lineTo(20,16);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#681409';ctx.beginPath();ctx.moveTo(48,-8);ctx.lineTo(79,-4);ctx.lineTo(79,4);ctx.lineTo(48,8);ctx.closePath();ctx.fill();
 ctx.fillStyle='#ffce64';ctx.beginPath();ctx.arc(70,-3,2.3,0,Math.PI*2);ctx.arc(70,3,2.3,0,Math.PI*2);ctx.fill();
 ctx.shadowColor='#fff02b';ctx.shadowBlur=13;ctx.fillStyle='#fff34a';ctx.beginPath();ctx.ellipse(47,-12,5,3,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.fillStyle='#270905';ctx.beginPath();ctx.arc(48,-12,1.5,0,Math.PI*2);ctx.fill();
 /* SCHUPPEN + NASENLOECHER + BRAUE: mehr Drachen-Textur am Kopf */
 ctx.fillStyle='#c23a12';ctx.strokeStyle='#7c1a08';ctx.lineWidth=1.2;
 for(let row=0;row<3;row++)for(let i=0;i<4;i++){const sx=27+i*11+(row%2)*5,sy=-6+row*8;ctx.beginPath();ctx.arc(sx,sy,4.5,Math.PI,0);ctx.fill();ctx.stroke()}
 ctx.fillStyle='#2a0703';ctx.beginPath();ctx.arc(75,-2.5,1.5,0,Math.PI*2);ctx.arc(75,2.5,1.5,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#8f2410';ctx.beginPath();ctx.moveTo(40,-17);ctx.quadraticCurveTo(48,-21,56,-17);ctx.lineTo(54,-13);ctx.quadraticCurveTo(47,-16,41,-13);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e5c49b';ctx.strokeStyle='#71321b';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(35,-18);ctx.lineTo(27,-35);ctx.lineTo(44,-22);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(52,-17);ctx.lineTo(61,-33);ctx.lineTo(59,-14);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#ffe9b8';for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(53+i*5,5);ctx.lineTo(55+i*5,11);ctx.lineTo(57+i*5,5);ctx.fill()}
 for(let i=0;i<6;i++){const fx=24+Math.random()*35,fy=(Math.random()-.5)*28;ctx.fillStyle=i%2?'#ff4a0b':'#ffd84b';ctx.globalAlpha=.65+Math.random()*.35;ctx.beginPath();ctx.ellipse(fx,fy,3+Math.random()*3,6+Math.random()*7,Math.random()-.5,0,Math.PI*2);ctx.fill()}
 ctx.globalAlpha=1;ctx.restore()
}

/* Inferno-Drache: klare Silhouette, Lava-Risse, gluehendes Maul */
export function drawDragon(b){
 const r=b.r,s=state;
 const charging=b.mode==='beamCharge'||b.mode==='beamActive';
 const exhausted=b.mode==='exhausted';
 /* DRACHEN-RICHTUNGS-ANSICHT (Hugo #58): Gesichtsteile (Maul, Zaehne, Auge)
    nur wenn er zur Kamera BLICKT — sonst sieht man den Hinterkopf */
 const dragonFace=Math.max(0,facingViewOf(b.angle));
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);
 if(Math.cos(b.angle)<0)ctx.scale(1,-1); /* nach links: gespiegelt statt kopfueber */
 ctx.translate(0,Math.sin(b.wobble)*5);
 if(!exhausted){
  const aura=ctx.createRadialGradient(0,0,r*.3,0,0,r*2.1);
  aura.addColorStop(0,'rgba(255,90,20,'+(charging?.42:.2)+')');
  aura.addColorStop(.6,'rgba(220,40,10,.1)');
  aura.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=aura;ctx.beginPath();ctx.arc(0,0,r*2.1,0,Math.PI*2);ctx.fill()
 }
 /* DRACHEN-ANIMATION (Hugo #57): der Schwanz schwingt lebendig mit */
 const sway=Math.sin(b.wobble*.9)*r*.24;
 const tail=ctx.createLinearGradient(-r*1.9,0,-r*.3,0);
 tail.addColorStop(0,'#2a060a');tail.addColorStop(.55,'#7c150f');tail.addColorStop(1,'#d0401c');
 ctx.fillStyle=tail;ctx.strokeStyle='#3f0a10';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(-r*.4,-r*.26);ctx.quadraticCurveTo(-r*1.2,-r*.28+sway*.5,-r*1.85,sway);ctx.quadraticCurveTo(-r*1.2,r*.32+sway*.5,-r*.4,r*.26);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#e8622f';ctx.strokeStyle='#5d120e';ctx.lineWidth=1.5;
 for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(-r*1.7,side*r*.06);ctx.lineTo(-r*2.05,side*r*.3);ctx.lineTo(-r*1.82,side*r*.16);ctx.closePath();ctx.fill();ctx.stroke()}
 /* SCHWANZ-PFEIL (Hugo #90): Knochen-Pfeilspitze am Schwanzende */
 ctx.save();ctx.translate(-r*1.95,sway);ctx.rotate(sway*.02);
 const tipG=ctx.createLinearGradient(-r*.25,0,r*.15,0);tipG.addColorStop(0,'#8a6a44');tipG.addColorStop(1,'#e8d3ae');
 ctx.fillStyle=tipG;ctx.strokeStyle='#3f0a10';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-r*.3,0);ctx.lineTo(-r*.06,-r*.17);ctx.lineTo(r*.13,0);ctx.lineTo(-r*.06,r*.17);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.restore()
 for(const side of [-1,1]){
  ctx.save();ctx.scale(1,side);
  const flap=Math.sin(b.wobble*2.4+side)*r*.19; /* KRAEFTIGER Fluegelschlag (Hugo #58) */
  const wing=ctx.createLinearGradient(r*.2,-r*1.5,-r*1.4,r*.2);
  wing.addColorStop(0,'#c53a20');wing.addColorStop(.45,'#7a180f');wing.addColorStop(1,'#220608');
  ctx.fillStyle=wing;ctx.strokeStyle='#ff5a2c';ctx.lineWidth=3;
  /* FLUEGEL-RICHTUNG (Hugo #91): die Fluegel laufen vom Koerper nach
     HINTEN-AUSSEN (ueber dem Ruecken), NICHT nach vorn ueber den Kopf */
  ctx.beginPath();
  ctx.moveTo(r*.1,-r*.28);
  ctx.quadraticCurveTo(-r*.3,-r*.85,-r*1.5,-r*1.45+flap);
  ctx.quadraticCurveTo(-r*.85,-r*.98,-r*1.28,-r*.78+flap*.6);
  ctx.quadraticCurveTo(-r*.7,-r*.5,-r*.9,-r*.32+flap*.3);
  ctx.quadraticCurveTo(-r*.45,-r*.18,r*.1,-r*.28);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#e0492a';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(-r*.05,-r*.2);ctx.lineTo(-r*1.46,-r*1.42+flap);
  ctx.moveTo(-r*.1,-r*.16);ctx.lineTo(-r*1.24,-r*.76+flap*.6);
  ctx.moveTo(-r*.1,-r*.1);ctx.lineTo(-r*.86,-r*.3+flap*.3);ctx.stroke();
  /* FLUEGEL-MEMBRAN (Hugo #90): duenne Haeute zwischen den Knochen glimmen
     im Gegenlicht — wirkt wie ein echter Fledermaus-Fluegel */
  ctx.globalAlpha=.3;ctx.fillStyle='#ff9a4a';
  ctx.beginPath();ctx.moveTo(-r*.12,-r*.2);ctx.quadraticCurveTo(-r*.5,-r*.66,-r*1.4,-r*1.38+flap);ctx.quadraticCurveTo(-r*.8,-r*.9,-r*.9,-r*.3+flap*.3);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  /* FLUEGEL-KLAUE (Hugo #90) an der Fluegelspitze */
  ctx.fillStyle='#e8d3ae';ctx.strokeStyle='#3a1c0e';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-r*1.42,-r*1.4+flap);ctx.quadraticCurveTo(-r*1.56,-r*1.52+flap,-r*1.62,-r*1.4+flap);ctx.quadraticCurveTo(-r*1.52,-r*1.36+flap,-r*1.44,-r*1.32+flap);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.restore()
 }
 ctx.fillStyle='#7c5a38';ctx.strokeStyle='#3a1c0e';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-r*.5,-r*.3);ctx.quadraticCurveTo(-r*.5,-r*.6,-r*.2,-r*.82);ctx.quadraticCurveTo(-r*.42,-r*.56,-r*.62,-r*.28);ctx.closePath();ctx.fill();ctx.stroke();
 const body=ctx.createRadialGradient(-r*.25,-r*.25,r*.1,r*.05,r*.05,r);
 body.addColorStop(0,'#ffb95e');body.addColorStop(.2,'#f0672f');body.addColorStop(.5,'#c03420');body.addColorStop(.78,'#701114');body.addColorStop(1,'#260608');
 ctx.fillStyle=body;ctx.strokeStyle='#ff6a36';ctx.lineWidth=3;
 ctx.beginPath();ctx.ellipse(0,r*.06,r*.68,r*.52,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.save();ctx.strokeStyle='#ff8a24';ctx.shadowColor='#ff6a10';ctx.shadowBlur=12;ctx.lineWidth=2;ctx.globalAlpha=.9;
 ctx.beginPath();ctx.moveTo(-r*.4,r*.1);ctx.lineTo(-r*.2,r*.22);ctx.lineTo(-r*.3,r*.36);ctx.moveTo(r*.05,-r*.1);ctx.lineTo(r*.22,r*.02);ctx.lineTo(r*.14,r*.2);ctx.stroke();ctx.restore();
 for(let row=0;row<4;row++){
  const by=-r*.06+row*r*.19;
  if(row>0){ctx.save();ctx.strokeStyle='#ff9b3a';ctx.shadowColor='#ff7a1e';ctx.shadowBlur=8;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-r*.3,by-r*.03);ctx.quadraticCurveTo(0,by+r*.02,r*.3,by-r*.03);ctx.stroke();ctx.restore()}
  ctx.fillStyle=row%2?'#f2a057':'#e07f3e';ctx.strokeStyle='#7c1a12';ctx.lineWidth=1.4;
  ctx.beginPath();ctx.ellipse(r*.02,by,r*.42,r*.1,0,0,Math.PI*2);ctx.fill();ctx.stroke()
 }
 /* SCHUPPEN-MUSTER: Halbkreis-Schuppen ueber dem Bauch — echiger Drachenpanzer */
 for(let row=0;row<3;row++)for(let i=0;i<5;i++){
  const sx=-r*.44+i*r*.22+(row%2)*r*.11, sy=-r*.3+row*r*.18;
  ctx.fillStyle=row%2?'#d94f28':'#e8622f';ctx.strokeStyle='#7c1a12';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.arc(sx,sy,r*.08,Math.PI,0);ctx.fill();ctx.stroke()
 }
 /* HINTERBEINE: zweites, kleineres Beinpaar weiter hinten */
 for(const side of [-1,1]){
  ctx.save();ctx.translate(-r*.58,side*r*.33);
  ctx.fillStyle='#6e1310';ctx.strokeStyle='#ff5b35';ctx.lineWidth=1.8;
  ctx.beginPath();ctx.ellipse(0,0,r*.13,r*.16,side*.25,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f1b37b';
  for(let claw=0;claw<3;claw++){const cx=r*.08,cy=side*(-r*.06+claw*r*.07);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+r*.11,cy+side*r*.03);ctx.lineTo(cx+r*.05,cy+side*r*.06);ctx.closePath();ctx.fill()}
  ctx.restore()
 }
 for(const side of [-1,1]){
  ctx.save();ctx.translate(-r*.2,side*r*.4);
  ctx.fillStyle='#6e1310';ctx.strokeStyle='#ff5b35';ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(0,0,r*.17,r*.2,side*.25,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f1b37b';
  for(let claw=0;claw<3;claw++){const cx=r*.1,cy=side*(-r*.08+claw*r*.09);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+r*.14,cy+side*r*.03);ctx.lineTo(cx+r*.07,cy+side*r*.08);ctx.closePath();ctx.fill()}
  ctx.restore()
 }
 for(let i=0;i<6;i++){
  const sx=-r*.5+i*r*.24,sy=-r*.4+Math.sin(i*.6)*r*.03;
  ctx.fillStyle=i%2?'#6e1116':'#98251a';ctx.strokeStyle='#ff8446';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(sx-r*.08,sy+r*.1);ctx.lineTo(sx+r*.02,sy-r*.22);ctx.lineTo(sx+r*.11,sy+r*.1);ctx.closePath();ctx.fill();ctx.stroke()
 }
 ctx.fillStyle='#b23222';ctx.strokeStyle='#ff5a2c';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(r*.25,-r*.42);ctx.quadraticCurveTo(r*.6,-r*.52,r*.85,-r*.38);ctx.lineTo(r*.88,-r*.02);ctx.quadraticCurveTo(r*.6,0,r*.3,r*.1);ctx.closePath();ctx.fill();ctx.stroke();
 /* HALS-STACHELN (Hugo #90): Knochenkamm laeuft vom Ruecken bis zum Kopf */
 for(let i=0;i<3;i++){const nx=r*(.3+i*.18),ny=-r*(.42-i*.04);
  ctx.fillStyle=i%2?'#6e1116':'#98251a';ctx.strokeStyle='#ff8446';ctx.lineWidth=1.4;
  ctx.beginPath();ctx.moveTo(nx,ny+r*.05);ctx.lineTo(nx+r*.05,ny-r*.16);ctx.lineTo(nx+r*.11,ny+r*.05);ctx.closePath();ctx.fill();ctx.stroke()}
 const mouth=ctx.createRadialGradient(r*1.0,r*.05,2,r*1.0,r*.05,r*.4);
 mouth.addColorStop(0,'#fff3b0');mouth.addColorStop(.35,'#ffb020');mouth.addColorStop(.7,'#e63c0c');mouth.addColorStop(1,'#4d0a04');
 ctx.save();ctx.globalAlpha=dragonFace;if(charging){ctx.shadowColor='#ff3a0a';ctx.shadowBlur=30}ctx.fillStyle=mouth;
 ctx.beginPath();ctx.moveTo(r*.7,-r*.02);ctx.lineTo(r*1.24,r*.02);ctx.lineTo(r*1.1,r*.16);ctx.lineTo(r*.74,r*.1);ctx.closePath();ctx.fill();ctx.restore();
 if(charging){ctx.save();ctx.shadowColor='#ff3a0a';ctx.shadowBlur=40;ctx.globalAlpha=.8;ctx.fillStyle='#ffd23a';ctx.beginPath();ctx.ellipse(r*1.0,r*.06,r*.4,r*.22,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 const head=ctx.createLinearGradient(r*.7,-r*.4,r*1.35,r*.2);
 head.addColorStop(0,'#f57a35');head.addColorStop(.45,'#b42d1c');head.addColorStop(1,'#48101a');
 ctx.fillStyle=head;ctx.strokeStyle='#ff7540';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(r*.58,-r*.44);ctx.lineTo(r*.92,-r*.46);ctx.lineTo(r*1.22,-r*.22);ctx.lineTo(r*1.34,-r*.08);ctx.lineTo(r*1.16,-r*.03);ctx.lineTo(r*.62,-r*.02);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#8f2213';ctx.strokeStyle='#ff8446';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(r*.66,0);ctx.lineTo(r*1.18,r*.16);ctx.lineTo(r*1.1,r*.24);ctx.lineTo(r*.66,r*.12);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.save();ctx.globalAlpha=dragonFace;ctx.fillStyle='#ffe9b8';
 for(let k=0;k<4;k++){const tx=r*.8+k*r*.12;
  ctx.beginPath();ctx.moveTo(tx,-r*.02);ctx.lineTo(tx+r*.035,r*.07);ctx.lineTo(tx+r*.07,-r*.02);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(tx+r*.02,r*.14);ctx.lineTo(tx+r*.06,r*.06);ctx.lineTo(tx+r*.1,r*.14);ctx.closePath();ctx.fill()}
 ctx.restore();
 /* HOERNER (Hugo #90): zwei geschwungene Knochenhoerner mit Ring-Rillen —
    der klassische Videospiel-Drachen-Look statt des alten Einzelhorns */
 const horn=ctx.createLinearGradient(r*.75,-r*.4,r*.3,-r*1.1);
 horn.addColorStop(0,'#fff2d8');horn.addColorStop(.55,'#d9bd90');horn.addColorStop(1,'#8a6a44');
 ctx.fillStyle=horn;ctx.strokeStyle='#3a1c0e';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(r*.6,-r*.42);ctx.quadraticCurveTo(r*.66,-r*.82,r*.3,-r*1.08);ctx.quadraticCurveTo(r*.48,-r*.72,r*.76,-r*.38);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(r*.84,-r*.4);ctx.quadraticCurveTo(r*.88,-r*.66,r*.64,-r*.86);ctx.quadraticCurveTo(r*.76,-r*.56,r*.94,-r*.36);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.strokeStyle='#8a6a44';ctx.lineWidth=1.1;
 for(let k=1;k<4;k++){const kk=k/4;ctx.beginPath();ctx.moveTo(r*(.62-kk*.14),-r*(.42+kk*.5));ctx.lineTo(r*(.74-kk*.1),-r*(.4+kk*.44));ctx.stroke()}
 /* BRAUEN-KAMM (Hugo #90): finsterer Ueberaugenwulst ueber dem Auge */
 ctx.fillStyle='#5d120e';
 ctx.beginPath();ctx.moveTo(r*.76,-r*.32);ctx.quadraticCurveTo(r*.94,-r*.4,r*1.08,-r*.28);ctx.lineTo(r*.94,-r*.25);ctx.closePath();ctx.fill();
 /* Auge nur bei Vorderansicht (dragonFace oben definiert) */
 ctx.save();ctx.globalAlpha=dragonFace;ctx.shadowColor=exhausted?'#4a3512':'#ff2a08';ctx.shadowBlur=18;ctx.fillStyle=exhausted?'#8f7a2a':'#ffd23a';
 ctx.beginPath();ctx.ellipse(r*.92,-r*.2,r*.1,r*.055,-.28,0,Math.PI*2);ctx.fill();ctx.restore();
 /* Pupille (SCHLITZ, Hugo #90) + glimmendes Nasenloch — nur bei Vorderansicht */
 ctx.save();ctx.globalAlpha=dragonFace;
 ctx.fillStyle='#2a0703';ctx.beginPath();ctx.ellipse(r*.955,-r*.2,r*.013,r*.046,-.28,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=exhausted?'#8a5a10':'#ff7a18';ctx.beginPath();ctx.arc(r*1.24,-r*.12,r*.03,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#1d0604';ctx.beginPath();ctx.arc(r*1.24,-r*.12,r*.016,0,Math.PI*2);ctx.fill();
 ctx.restore();
 /* REISSZAEHNE (Hugo #90): zwei lange Faenge vorne im Maul */
 ctx.save();ctx.globalAlpha=dragonFace;ctx.fillStyle='#fff7e0';
 ctx.beginPath();ctx.moveTo(r*1.04,-r*.02);ctx.lineTo(r*1.08,r*.1);ctx.lineTo(r*1.13,-r*.02);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(r*.84,-r*.02);ctx.lineTo(r*.88,r*.09);ctx.lineTo(r*.92,-r*.02);ctx.closePath();ctx.fill();
 ctx.restore();
 if(exhausted){
  for(let i=0;i<4;i++){
   const t2=(s.elapsed*.7+i*.25)%1;
   ctx.globalAlpha=.28*(1-t2);ctx.fillStyle='#8a8a92';
   ctx.beginPath();ctx.arc(r*.9+i*r*.12,t2*-r*1.2-i*r*.1,r*.08+t2*r*.1,0,Math.PI*2);ctx.fill()
  }
  ctx.globalAlpha=1
 }
 ctx.restore();
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
 if(b.mode==='exhausted'){ctx.strokeStyle='#ffd27b';ctx.lineWidth=4;ctx.beginPath();ctx.arc(b.x,b.y,r+18,0,Math.PI*2);ctx.stroke()}
}

/* SNAKE: Cobra mit Schuppenpanzer, Goldringen, Kapuzenmuster und Gift-Augen */
export function drawSnake(b){
 const s=state, segs=b.segments, headR=headRadiusOf(b);
 const pts=[{x:b.x,y:b.y}];
 for(const tp of b.trail)pts.push(tp);
 const pos=[{x:b.x,y:b.y}];
 let prev=pts[0],walked=0,ci=1;
 for(let i=1;i<=segs&&ci<pts.length;i++){
  const need=i*30;
  while(ci<pts.length){
   const d=Math.hypot(pts[ci].x-prev.x,pts[ci].y-prev.y);
   if(d<=0){prev=pts[ci];ci++;continue}
   if(walked+d>=need){
    const f=(need-walked)/d;
    prev={x:prev.x+(pts[ci].x-prev.x)*f,y:prev.y+(pts[ci].y-prev.y)*f};
    walked=need;
    pos.push({x:prev.x,y:prev.y});
    break
   }
   walked+=d;prev=pts[ci];ci++
  }
 }
 while(pos.length<=segs)pos.push({...pos[pos.length-1]});
 ctx.save();
 ctx.lineCap='round';
 for(let i=Math.min(pos.length-1,segs);i>=1;i--){
  const p=pos[i],pn=pos[i-1];
  const ang=Math.atan2(pn.y-p.y,pn.x-p.x);
  const sr=Math.max(14,headR*(.82-(i-1)/Math.max(1,segs)*.48));
  const wob=Math.sin(s.elapsed*7-i*.85)*3;
  const nx=p.x+wob*.25,ny=p.y+wob;
  ctx.save();ctx.translate(nx,ny);ctx.rotate(ang);
  ctx.fillStyle='#04100a99';ctx.beginPath();ctx.ellipse(2,sr*.55,sr*1.05,sr*.36,0,0,Math.PI*2);ctx.fill();
  /* LIGHT: kein Verlauf pro Segment pro Frame (Safari-GPU-Schonung) */
  ctx.fillStyle='#4f9c2e';ctx.beginPath();ctx.ellipse(0,0,sr*1.12,sr,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cfe98a59';ctx.beginPath();ctx.ellipse(-sr*.1,sr*.42,sr*.72,sr*.3,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#123a10aa';ctx.lineWidth=2.5;
  for(let k=0;k<3;k++){
   const ox=-sr*.42+k*sr*.4;
   ctx.beginPath();ctx.arc(ox,0,sr*.5,-.9,.9);ctx.stroke()
  }
  ctx.fillStyle='#123a1088';ctx.beginPath();ctx.moveTo(-sr*.22,0);ctx.lineTo(0,-sr*.3);ctx.lineTo(sr*.22,0);ctx.lineTo(0,sr*.3);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d7a83e';ctx.beginPath();ctx.ellipse(-sr*.95,0,sr*.16,sr*.86,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f7d47855';ctx.beginPath();ctx.ellipse(-sr*.95,0,sr*.07,sr*.6,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#0e2810';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,sr*1.12,sr,0,0,Math.PI*2);ctx.stroke();
  if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*3;ctx.beginPath();ctx.ellipse(0,0,sr*1.12,sr,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
  ctx.restore()
 }
 const fx=b.x,fy=b.y;
 ctx.save();ctx.translate(fx,fy);ctx.rotate(b.faceAngle);
 ctx.fillStyle='#04100a99';ctx.beginPath();ctx.ellipse(2,headR*.6,headR*1.15,headR*.4,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#2e6b21';ctx.beginPath();ctx.ellipse(-headR*.35,0,headR*1.5,headR*1.12,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#0e2810cc';ctx.lineWidth=4;
 for(let k=-2;k<=2;k++){
  if(k===0)continue;
  ctx.beginPath();ctx.moveTo(-headR*1.45,k*headR*.14);ctx.quadraticCurveTo(-headR*.4,k*headR*.44,headR*.25,k*headR*.15);ctx.stroke()
 }
 ctx.fillStyle='#d7a83e';ctx.beginPath();ctx.ellipse(-headR*1.15,0,headR*.16,headR*1.02,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#57a639';ctx.strokeStyle='#0e2810';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.ellipse(-headR*.18,0,headR*.75,headR*.66,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle='#57a639';ctx.beginPath();ctx.ellipse(headR*.42,0,headR*.55,headR*.4,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#0e2810';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(-headR*.72,-headR*.3);ctx.quadraticCurveTo(headR*.2,-headR*.78,headR*.75,-headR*.34);ctx.stroke();
 ctx.beginPath();ctx.moveTo(-headR*.72,headR*.3);ctx.quadraticCurveTo(headR*.2,headR*.78,headR*.75,headR*.34);ctx.stroke();
 ctx.fillStyle='#123a10';ctx.beginPath();ctx.ellipse(headR*.7,-headR*.16,2.4,1.6,0,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(headR*.7,headR*.16,2.4,1.6,0,0,Math.PI*2);ctx.fill();
 ctx.save();
 /* LIGHT: kein Glow */
 ctx.fillStyle='#ffe14d';
 ctx.beginPath();ctx.ellipse(headR*.18,-headR*.34,headR*.17,headR*.1,-.25,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(headR*.18,headR*.34,headR*.17,headR*.1,.25,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#0a0f08';
 ctx.beginPath();ctx.ellipse(headR*.24,-headR*.34,headR*.045,headR*.085,0,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(headR*.24,headR*.34,headR*.045,headR*.085,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#ffffff99';
 ctx.beginPath();ctx.arc(headR*.13,-headR*.37,1.6,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(headR*.13,headR*.37,1.6,0,Math.PI*2);ctx.fill();
 ctx.restore();
 ctx.strokeStyle='#0e2810';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(headR*.5,headR*.02);ctx.quadraticCurveTo(headR*.86,headR*.1,headR*1.0,headR*.02);ctx.stroke();
 ctx.fillStyle='#f4f9e4';
 ctx.beginPath();ctx.moveTo(headR*.78,-headR*.06);ctx.lineTo(headR*.86,-headR*.2);ctx.lineTo(headR*.94,-headR*.04);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(headR*.5,headR*.02);ctx.lineTo(headR*.56,headR*.16);ctx.lineTo(headR*.64,headR*.02);ctx.closePath();ctx.fill();
 const flick=Math.max(0,Math.sin(s.elapsed*7))*headR*.55;
 if(flick>2){
  ctx.strokeStyle='#ff5638';ctx.lineWidth=3.5;
  ctx.beginPath();ctx.moveTo(headR*.95,0);ctx.lineTo(headR*.95+flick,0);ctx.stroke();
  ctx.lineWidth=2.5;
  ctx.beginPath();
  ctx.moveTo(headR*.95+flick,0);ctx.lineTo(headR*.95+flick+6,-4.5);
  ctx.moveTo(headR*.95+flick,0);ctx.lineTo(headR*.95+flick+6,4.5);
  ctx.stroke()
 }
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(0,0,headR*.95,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
 ctx.restore();
 ctx.restore()
}

/* DIE HAUT: die abgestreifte blasser Schlangenhaut, die lebt und den Spieler jagt */
function drawSkin(b){
 const s=state,r=b.r,sprint=b.mode==='sprint';
 const dir=b.angle||0;
 ctx.save();
 ctx.lineCap='round';
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(dir);
 for(let i=4;i>=1;i--){
  const dist=r*(1.1+i*.55);
  const side=Math.sin(s.elapsed*7-i*.9)*r*.35;
  const sr=Math.max(6,r*(.72-i*.12));
  ctx.save();ctx.translate(-dist,side);
  ctx.globalAlpha=.9;
  ctx.fillStyle='#04100a55';ctx.beginPath();ctx.ellipse(3,sr*.5,sr,sr*.35,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cfc4a0';ctx.strokeStyle='#6b6350';ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(0,0,sr*1.2,sr,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.strokeStyle='#8d8265aa';ctx.lineWidth=1.5;
  for(let k=0;k<3;k++){
   const ox=-sr*.5+k*sr*.45;
   ctx.beginPath();ctx.arc(ox,0,sr*.5,-.8,.8);ctx.stroke()
  }
  ctx.fillStyle='#c9b89188';ctx.beginPath();ctx.moveTo(-sr*.35,-sr*.2);ctx.lineTo(sr*.1,-sr*.3);ctx.lineTo(sr*.35,sr*.05);ctx.lineTo(-sr*.1,sr*.3);ctx.closePath();ctx.fill();
  ctx.globalAlpha=1;
  ctx.restore()
 }
 ctx.save();
 ctx.globalAlpha=.95;
 ctx.fillStyle='#04100a55';ctx.beginPath();ctx.ellipse(3,r*.55,r*1.15,r*.4,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#d9cfad';ctx.strokeStyle='#6b6350';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.ellipse(-r*.15,0,r*.85,r*.68,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle='#d9cfad';ctx.beginPath();ctx.ellipse(r*.45,0,r*.6,r*.42,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#8d8265';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-r*.55,-r*.25);ctx.lineTo(-r*.15,-r*.42);
 ctx.moveTo(-r*.55,r*.25);ctx.lineTo(-r*.15,r*.42);
 ctx.moveTo(-r*.3,0);ctx.lineTo(r*.3,0);ctx.stroke();
 ctx.fillStyle='#1a1a14';
 ctx.beginPath();ctx.ellipse(r*.2,-r*.3,r*.12,r*.1,0,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(r*.2,r*.3,r*.12,r*.1,0,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.fillStyle='rgba(242,106,14,.65)';
 ctx.beginPath();ctx.arc(r*.2,-r*.3,r*.045,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(r*.2,r*.3,r*.045,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.fillStyle='#b9ab7f';ctx.strokeStyle='#6b6350';ctx.lineWidth=1.5;
 for(const side2 of [-1,1]){
  ctx.beginPath();ctx.moveTo(r*.6,side2*r*.05);ctx.lineTo(r*.85,side2*r*.22);ctx.lineTo(r*.68,side2*r*.1);ctx.closePath();ctx.fill();ctx.stroke()
 }
 const flick=Math.max(0,Math.sin(s.elapsed*8))*r*.5;
 if(flick>2){
  ctx.strokeStyle='#d88a70';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(r*.95,0);ctx.lineTo(r*.95+flick,0);ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r*.95+flick,0);ctx.lineTo(r*.95+flick+5,-4);
  ctx.moveTo(r*.95+flick,0);ctx.lineTo(r*.95+flick+5,4);
  ctx.stroke()
 }
 ctx.globalAlpha=1;
 ctx.restore();
 if(sprint){
  for(let k=0;k<3;k++){
   ctx.globalAlpha=.28-k*.08;
   ctx.strokeStyle='#efe9d4';ctx.lineWidth=6;
   ctx.beginPath();ctx.arc(b.x,b.y,r+8+k*12,-.9,.9);ctx.stroke()
  }
  ctx.globalAlpha=1
 }
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(b.x,b.y,r*.9,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
 ctx.restore();
 ctx.restore()
 /* FIX (schwarzer Bildschirm): hier fehlte das zweite restore() — drawSkin hat
    jeden Frame einen Canvas-State auf den Stack geleckt. Die Transformationen
    stapelten sich mit jeder Frame, alle Figuren (Skin/Snake/Spieler) drifteten
    unendlich aus dem Sichtfeld — nur der flache Boden blieb -> "schwarzer"
    (leerer dunkelgruener) Schirm, waehrend HUD + Schaden normal liefen. Deshalb:
    Skin tot (15-s-Respawn) = sichtbar, Skin lebendig = schwarz. */
}

/* Kleine Schlangen: langsam unterwegs, SNAKE frisst sie */
function drawSmallSnake(a){
 const r=a.r;
 ctx.save();ctx.translate(a.x,a.y);
 ctx.rotate(a.dir);
 ctx.lineCap='round';
 ctx.fillStyle='#04100a66';ctx.beginPath();ctx.ellipse(2,r*.8,r*1.2,r*.3,0,0,Math.PI*2);ctx.fill();
 for(let i=3;i>=1;i--){
  const dist=r*(i*.75)+r;
  const side=Math.sin(a.wobble-i*.8)*r*.4;
  const sr=r*(.8-i*.14);
  ctx.fillStyle='#6cae38';
  ctx.beginPath();ctx.ellipse(-dist,side,sr*1.2,sr,a.wobble+i,0,Math.PI*2);ctx.fill();
 }
 ctx.fillStyle='#04100a55';ctx.beginPath();ctx.ellipse(r*.4,r*.5,r*1.1,r*.35,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#7fbe42';ctx.strokeStyle='#0e2810';ctx.lineWidth=2;
 ctx.beginPath();ctx.ellipse(r*.35,0,r*1.05,r*.8,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle='#ffe14d';
 ctx.beginPath();ctx.arc(r*.75,-r*.3,r*.13,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(r*.75,r*.3,r*.13,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#111';
 ctx.beginPath();ctx.arc(r*.78,-r*.3,r*.06,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(r*.78,r*.3,r*.06,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#0e2810';ctx.lineWidth=2;
 ctx.beginPath();ctx.arc(r*1.1,0,r*.4,-1.1,1.1);ctx.stroke();
 const hpFrac=Math.max(0,a.hp/a.maxHp);
 ctx.strokeStyle='#06130a';ctx.lineWidth=5;
 ctx.beginPath();ctx.arc(0,0,r+9,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle=hpFrac>.5?'#ff8a5a':'#ff4b3e';ctx.lineWidth=3.5;
 ctx.beginPath();ctx.arc(0,0,r+9,-Math.PI/2,-Math.PI/2+Math.PI*2*hpFrac);ctx.stroke();
 ctx.restore()
}

/* PLANT — DIE FRESSPFLANZE (Hugo #48-Redesign): Wurzeln, DUNKELGRUENER Stiel,
   ROSA ROSEN-Kopf mit spitzen Zaehnen, die WILD in den Rosenblaettern stecken,
   spitzige Zunge — und RANKEN wie TENTAKEL, die um sie herumschwirren. */
export function drawPlant(b){
 const s=state;
 ctx.save();ctx.translate(b.x,b.y);
 if(b.burrowed){
  /* VERGRABEN: nur Erdhuegel + Blattpitzen */
  ctx.fillStyle='#5a3d22';ctx.beginPath();ctx.ellipse(0,26,54,18,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#7a5230';ctx.beginPath();ctx.ellipse(0,20,38,12,0,0,Math.PI*2);ctx.fill();
  for(let k=0;k<4;k++){const a=s.elapsed*3+k*1.7;ctx.fillStyle='#9be15d';ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(Math.cos(a)*30,8+Math.sin(a*2)*6,3,0,Math.PI*2);ctx.fill()}
  ctx.restore();return
 }
 const flash=b.flash>0; /* vuln entfernt — Plant immer angreifbar (Hugo #55) */
 /* Rosen-Farben: Treffer = blitz weiss */
 const petalA=flash?'#ffffff':'#e5518d';
 const petalB=flash?'#ffd9e6':'#ff7ab8';
 const petalC=flash?'#fff3f7':'#ffa8cf';
 const stemC='#1d5c14';
 const mo=b.mouthOpen||0;
 ctx.rotate(Math.sin(b.wobble)*.04);
 /* WURZELN im Boden (dick, verzweigt) */
 ctx.lineCap='round';
 for(let k=-3;k<=3;k++){
  ctx.strokeStyle=k%2?'#4a3218':'#5c3f1e';ctx.lineWidth=7-Math.abs(k);
  ctx.beginPath();ctx.moveTo(k*12,30);
  ctx.quadraticCurveTo(k*20+Math.sin(s.elapsed*1.5+k)*5,46,k*28+Math.sin(s.elapsed*2+k)*6,60);
  ctx.stroke()
 }
 /* TENTAKEL-RANKEN, die um sie herumschwirren (Hugo #48) */
 for(let t=0;t<3;t++){
  const ph=s.elapsed*(1.3+t*.35)+t*2.1, cx=Math.cos(ph)*(66+t*10), cy=Math.sin(ph*1.7)*(26+t*6)+8;
  ctx.strokeStyle=t===1?'#3d7a22':'#2e6b1a';ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(0,10);
  ctx.bezierCurveTo(cx*.4,cy-18,cx*.75,cy+16,cx,cy);
  ctx.stroke();
  /* Dornen an den Ranken */
  ctx.fillStyle='#8cf838';
  for(let d=1;d<=3;d++){const u=d/3.2,dx2=cx*u,dy2=cy*u+Math.sin(ph*2+d)*6;ctx.beginPath();ctx.arc(dx2,dy2,2.4,0,Math.PI*2);ctx.fill()}
 }
 /* DUNKELGRUENER STIEL: unten BREITER, oben schmal (Hugo #49) */
 const sw=Math.sin(b.wobble)*5;
 ctx.fillStyle=stemC;
 ctx.beginPath();
 ctx.moveTo(-22,42);
 ctx.quadraticCurveTo(sw-6,14,-7,-6);
 ctx.lineTo(7,-6);
 ctx.quadraticCurveTo(sw+6,14,22,42);
 ctx.closePath();ctx.fill();
 ctx.strokeStyle='#0c2a08';ctx.lineWidth=3;ctx.stroke();
 /* kleine WURZEL-FITZEL am unteren Stiel (Hugo #49) */
 ctx.strokeStyle=stemC;ctx.lineCap='round';ctx.lineWidth=4;
 for(let k=-2;k<=2;k++){
  if(k===0)continue;
  ctx.beginPath();ctx.moveTo(k*6,18+Math.abs(k)*4);
  ctx.quadraticCurveTo(k*11+Math.sin(s.elapsed*2+k)*4,30,k*14,42+Math.abs(k)*3);
  ctx.stroke()
 }
 /* ROSA ROSEN-KOPF: Bluetenblaetter in Schichten */
 ctx.fillStyle=petalA;
 for(let k=0;k<7;k++){const a=k*Math.PI*2/7+s.elapsed*.15;ctx.save();ctx.translate(Math.cos(a)*30,-34+Math.sin(a)*30);ctx.rotate(a);ctx.beginPath();ctx.ellipse(0,0,24,14,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.fillStyle=petalB;
 for(let k=0;k<6;k++){const a=k*Math.PI*2/6+s.elapsed*.15+.4;ctx.save();ctx.translate(Math.cos(a)*19,-34+Math.sin(a)*19);ctx.rotate(a);ctx.beginPath();ctx.ellipse(0,0,19,11,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.fillStyle=petalC;ctx.beginPath();ctx.arc(0,-34,17,0,Math.PI*2);ctx.fill();
 /* MAUL im Rosenkopf */
 ctx.fillStyle='#1d0a12';ctx.beginPath();ctx.ellipse(0,-28,20,7+mo*16,0,0,Math.PI*2);ctx.fill();
 /* SPITZE ZAEHNE — WILD in den Rosenblaettern verteilt (feste Winkel) */
 ctx.fillStyle='#fff8e0';
 for(let k=0;k<9;k++){
  const a=k*2.399+0.7; /* goldener Winkel = wild, aber deterministisch */
  const tx=Math.cos(a)*25,ty=-34+Math.sin(a)*25*.86;
  const inn=Math.sin(a*3)*4;
  ctx.beginPath();ctx.moveTo(tx+Math.cos(a+1.9)*5,ty+Math.sin(a+1.9)*5);
  ctx.lineTo(tx-inn*.4-Math.cos(a)*6,ty-Math.sin(a)*6);
  ctx.lineTo(tx+Math.cos(a-1.9)*5,ty+Math.sin(a-1.9)*5);ctx.closePath();ctx.fill()
 }
 /* SPITZIGE ZUNGE, haengt raus (schwingt beim Kauen) */
 ctx.strokeStyle='#ff5aa0';ctx.lineWidth=6;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(0,-22);
 ctx.quadraticCurveTo(Math.sin(s.elapsed*3)*7,-10,Math.sin(s.elapsed*3)*11,-2+Math.sin(s.elapsed*4)*3);
 ctx.stroke();
 ctx.fillStyle='#ff7ab8';ctx.beginPath();ctx.moveTo(Math.sin(s.elapsed*3)*11,-2+Math.sin(s.elapsed*4)*3);
 ctx.lineTo(Math.sin(s.elapsed*3)*11+4,4);ctx.lineTo(Math.sin(s.elapsed*3)*11-4,4);ctx.closePath();ctx.fill();
 /* KEINE AUGEN mehr (Hugo #49) — die Rose ist das Gesicht */
 /* Schild-Ring ENTFERNT (Hugo #55): Plant immer angreifbar */
 ctx.restore()
}

/* MINI-FRESSPFLANZE (Hugo #50): sieht aus wie der grosse Boss — nur MINI
   (Rosenkopf, dunkelgruener Stiel, Zaehne, Zunge). Bleibt auf der Stelle,
   Reichweiten-Ring, JE 60 HP mit HP-Balken, unendlich lange da. */
export function drawMiniPlant(a){
 const s=state;
 ctx.save();ctx.translate(a.x,a.y);
 /* REICHWEITE sichtbar machen */
 ctx.globalAlpha=.16+Math.sin(s.elapsed*3)*.05;
 ctx.strokeStyle='#9be15d';ctx.lineWidth=2;ctx.setLineDash([8,10]);
 ctx.beginPath();ctx.arc(0,0,MINI_PLANT_RANGE,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
 ctx.globalAlpha=1;
 ctx.rotate(Math.sin(a.wobble)*.08);
 const flash=a.flash>0;
 /* Mini-WURZELN */
 ctx.lineCap='round';
 for(let k=-1;k<=1;k++){
  ctx.strokeStyle=k%2?'#4a3218':'#5c3f1e';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(k*4,8);ctx.quadraticCurveTo(k*8+Math.sin(s.elapsed*2+k)*3,15,k*10,19);ctx.stroke()
 }
 /* Mini-STIEL (dunkelgruen) */
 ctx.fillStyle='#1d5c14';
 ctx.beginPath();ctx.moveTo(-6,10);ctx.quadraticCurveTo(-2,0,-2,-4);ctx.lineTo(2,-4);ctx.quadraticCurveTo(2,0,6,10);ctx.closePath();ctx.fill();
 /* Mini-ROSENKOPF: 2 Bluetenblatt-Schichten + Kern */
 const pA=flash?'#ffffff':'#e5518d',pB=flash?'#ffd9e6':'#ff7ab8',pC=flash?'#fff3f7':'#ffa8cf';
 ctx.fillStyle=pA;
 for(let k=0;k<5;k++){const an=k*Math.PI*2/5+s.elapsed*.15;ctx.save();ctx.translate(Math.cos(an)*8,-10+Math.sin(an)*8);ctx.rotate(an);ctx.beginPath();ctx.ellipse(0,0,7,4.5,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.fillStyle=pB;
 for(let k=0;k<4;k++){const an=k*Math.PI*2/4+s.elapsed*.15+.5;ctx.save();ctx.translate(Math.cos(an)*5,-10+Math.sin(an)*5);ctx.rotate(an);ctx.beginPath();ctx.ellipse(0,0,5.5,3.5,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.fillStyle=pC;ctx.beginPath();ctx.arc(0,-10,5,0,Math.PI*2);ctx.fill();
 /* Mini-MAUL + SPITZE ZAEHNE */
 ctx.fillStyle='#1d0a12';ctx.beginPath();ctx.ellipse(0,-8.5,6,2.5+Math.sin(a.wobble*2)*1.2,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#fff8e0';
 for(let k=0;k<5;k++){const an=k*2.399+.7,tx=Math.cos(an)*6.5,ty=-10+Math.sin(an)*5.5;
  ctx.beginPath();ctx.moveTo(tx-1.5,ty);ctx.lineTo(tx,ty-2.6);ctx.lineTo(tx+1.5,ty);ctx.closePath();ctx.fill()}
 /* Mini-ZUNGE (spitzig, schwingt) */
 ctx.strokeStyle='#ff5aa0';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(0,-7);
  ctx.quadraticCurveTo(Math.sin(s.elapsed*3+a.wobble)*4,0,Math.sin(s.elapsed*3+a.wobble)*6,3);
 ctx.stroke();
 /* HP-BALKEN (60 HP, toetbar) */
 ctx.rotate(-Math.sin(a.wobble)*.08);
 ctx.fillStyle='#140706';ctx.fillRect(-14,-24,28,5);
 ctx.fillStyle='#ff4b20';ctx.fillRect(-14,-24,28*Math.max(0,a.hp/a.maxHp),5);
 ctx.restore()
}

/* EARTH DRAGON (Hugo #70): bewucherter, baumartiger Drache — braun, voller
   Pflanzen-Bewuchs und Steinen, sehr DRECKIG. Klar anders als der Feuer-Drache:
   Baumstamm-Rumpf statt Schuppen-Bauch, Wurzel-Beine, Blätter-Krone am Rücken,
   Ast-Hörner, Erdflecken überall. */
export function drawEarthDragon(b){
 const x=b.x,y=b.y,r=b.r,s=state;
 const face=Math.max(0,facingViewOf(b.angle));
 ctx.save();ctx.translate(x,y);ctx.rotate(b.angle);ctx.translate(0,Math.sin(b.wobble)*4);
 /* Schatten */
 ctx.fillStyle='#0a1f08aa';ctx.beginPath();ctx.ellipse(0,r*.52,r*1.1,r*.26,0,0,Math.PI*2);ctx.fill();
 /* SCHWANZ: dicker Wurzel-Schweif mit Blättern */
 const sway=Math.sin(b.wobble*.8)*r*.2;
 ctx.strokeStyle='#4a3218';ctx.lineCap='round';ctx.lineWidth=r*.16;
 ctx.beginPath();ctx.moveTo(-r*.5,r*.05);ctx.quadraticCurveTo(-r*1.1,sway*.6,-r*1.6,sway);ctx.stroke();
 ctx.strokeStyle='#5c4020';ctx.lineWidth=r*.1;
 ctx.beginPath();ctx.moveTo(-r*.5,r*.05);ctx.quadraticCurveTo(-r*1.1,sway*.6,-r*1.6,sway);ctx.stroke();
 ctx.fillStyle='#3f7d2c';
 for(let k=0;k<3;k++){const u=.55+k*.18,tx=-r*.5+(-r*1.1+r*.5)*u,ty=r*.05*(1-u)+sway*u;
  ctx.beginPath();ctx.ellipse(tx,ty-r*.1,r*.09,r*.05,-.6+k,0,Math.PI*2);ctx.fill()}
 /* FLÜGEL: Braun-grün, ANGELEGT (beim Schild zieht er sie zusammen) */
 for(const side of [-1,1]){
  ctx.save();ctx.scale(1,side);
  const folded=b.shield>0?1:.6;
  ctx.fillStyle='#4c5c2a';ctx.strokeStyle='#2e3a16';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(-r*.05,-r*.3);
  ctx.quadraticCurveTo(r*.35,-r*(.85-folded*.35),r*.95,-r*(.95-folded*.5));
  ctx.quadraticCurveTo(r*.55,-r*(.6-folded*.25),r*.6,-r*.25);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#6e7c3a';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(r*.05,-r*.26);ctx.lineTo(r*.85,-r*(.86-folded*.42));ctx.stroke();
  ctx.restore()
 }
 /* WURZEL-BEINE (4 Stummel) */
 ctx.fillStyle='#4a3218';ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2;
 for(const [lx,ly] of [[-r*.42,r*.4],[r*.36,r*.42],[-r*.3,-r*.38],[r*.42,-r*.36]]){
  ctx.beginPath();ctx.ellipse(lx,ly,r*.13,r*.2,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.strokeStyle='#3a2711';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(lx-r*.06,ly+r*.16);ctx.lineTo(lx-r*.1,ly+r*.3);ctx.moveTo(lx+r*.06,ly+r*.16);ctx.lineTo(lx+r*.11,ly+r*.28);ctx.stroke();
  ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2
 }
 /* RUMPF: Baumstamm (braun, dreckig) */
 const body=ctx.createRadialGradient(-r*.2,-r*.2,r*.15,r*.05,r*.05,r);
 body.addColorStop(0,'#8a6a3c');body.addColorStop(.35,'#6b4a26');body.addColorStop(.7,'#4a3218');body.addColorStop(1,'#2e1f0e');
 ctx.fillStyle=body;ctx.strokeStyle='#2e1f0e';ctx.lineWidth=3;
 ctx.beginPath();ctx.ellipse(0,r*.05,r*.72,r*.54,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 /* RINDE: dunkle Risse */
 ctx.strokeStyle='#3a2711';ctx.lineWidth=2.5;
 for(let k=0;k<5;k++){const bx=-r*.45+k*r*.22,by=-r*.3+((k%2)?r*.06:0);
  ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+r*.04,by+r*.22);ctx.lineTo(bx-r*.02,by+r*.4);ctx.stroke()}
 /* DRECK: Erdflecken */
 ctx.fillStyle='#3d2c1699';
 for(let k=0;k<6;k++){const mx=-r*.4+((k*97)%80)/80*r*.85,my=-r*.2+((k*61)%70)/70*r*.5;ctx.beginPath();ctx.ellipse(mx,my,r*.09,r*.055,k,0,Math.PI*2);ctx.fill()}
 /* MOOS-Bewuchs */
 ctx.fillStyle='#4a7a2a';
 ctx.beginPath();ctx.ellipse(-r*.25,-r*.28,r*.2,r*.1,.4,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(r*.2,r*.2,r*.16,r*.08,-.3,0,Math.PI*2);ctx.fill();
 /* STEINE im Rücken */
 ctx.fillStyle='#5a5a52';ctx.strokeStyle='#2e2e28';ctx.lineWidth=2;
 for(const [sx,sy,ss] of [[-r*.3,-r*.34,.16],[r*.05,-r*.42,.13],[r*.3,-r*.24,.11]]){
  ctx.beginPath();ctx.moveTo(sx-ss*r,sy+ss*r*.5);ctx.lineTo(sx-ss*r*.6,sy-ss*r);ctx.lineTo(sx+ss*r,sy-ss*r*.7);ctx.lineTo(sx+ss*r*.8,sy+ss*r*.5);ctx.closePath();ctx.fill();ctx.stroke()
 }
 /* BLAETTER auf dem Ruecken (Hugo #96): spitze, VERSCHOBENE Blatt-Ellipsen
    in unregelmaessigen Groessen — KEINE runden Punkte im Bogen mehr (die
    sahen wie Augen/Mund aus -> Gesicht-Eindruck) */
 for(let k=0;k<7;k++){
  const a=-2.05+k*.55+((k*37)%10)/10*.3, px=Math.cos(a)*r*(.4+((k*53)%10)/10*.28), py=-r*.26+Math.sin(a)*r*.28;
  const ls=r*(.1+((k*71)%10)/10*.08);
  ctx.beginPath();ctx.ellipse(px,py-Math.sin(b.wobble+k)*3,ls*.42,ls,.85+k*.47,0,Math.PI*2);ctx.fill()
 }
 ctx.fillStyle='#57a639';
 ctx.beginPath();ctx.ellipse(-r*.36,-r*.14,r*.05,r*.11,.7,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(r*.28,-r*.02,r*.045,r*.1,-.5,0,Math.PI*2);ctx.fill();
 /* HALS + KOPF: kastig, Holzkopf mit Ast-Hörnern */
 ctx.fillStyle='#5c4020';ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(r*.5,-r*.14);ctx.lineTo(r*.78,-r*.2);ctx.lineTo(r*.8,r*.16);ctx.lineTo(r*.48,r*.2);ctx.closePath();ctx.fill();ctx.stroke();
 const head=ctx.createLinearGradient(r*.7,-r*.3,r*1.2,r*.2);
 head.addColorStop(0,'#7a5a30');head.addColorStop(.5,'#5c4020');head.addColorStop(1,'#3a2711');
 ctx.fillStyle=head;ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.moveTo(r*.72,-r*.3);ctx.lineTo(r*1.06,-r*.28);ctx.lineTo(r*1.26,-r*.06);ctx.lineTo(r*1.24,r*.14);ctx.lineTo(r*.7,r*.18);ctx.closePath();ctx.fill();ctx.stroke();
 /* Ast-Hörner */
 ctx.strokeStyle='#4a3218';ctx.lineWidth=5;
 ctx.beginPath();ctx.moveTo(r*.8,-r*.28);ctx.lineTo(r*.86,-r*.56);ctx.lineTo(r*.78,-r*.72);ctx.moveTo(r*.94,-r*.28);ctx.lineTo(r*1.04,-r*.5);ctx.stroke();
 ctx.fillStyle='#3f7d2c';ctx.beginPath();ctx.ellipse(r*.79,-r*.74,2.5,5.5,.55,0,Math.PI*2);ctx.fill();
 /* Dreck am Maul */
 ctx.fillStyle='#3d2c1699';ctx.beginPath();ctx.ellipse(r*1.12,r*.1,r*.1,r*.05,.2,0,Math.PI*2);ctx.fill();
 /* (Hugo #96) KEIN AUGE mehr: ein dunkles AST-LOCH (Knoten) im Holzkopf
    sieht nach Rinde aus und nicht nach Gesicht */
 ctx.fillStyle='#2e1f0e';ctx.beginPath();ctx.ellipse(r*.98,-r*.12,r*.055,r*.035,.2,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#1a120a';ctx.beginPath();ctx.ellipse(r*.98,-r*.12,r*.03,r*.018,.2,0,Math.PI*2);ctx.fill();
 /* Rinden-Risse auf dem Kopf */
 ctx.strokeStyle='#3a2711';ctx.lineWidth=1.8;
 for(let k=0;k<3;k++){const hx=r*(.8+k*.14);
  ctx.beginPath();ctx.moveTo(hx,-r*.26+((k%2)*r*.06));ctx.lineTo(hx+r*.02,r*.02);ctx.stroke()}
 ctx.restore();
 /* RANKENSCHILD (Hugo #70): grüner Ring aus Ranken + Blättern, Sichtbarkeit
   nach Schild-HP (120) */
 if(b.shield>0){
  const k=Math.max(.15,b.shield/120);
  ctx.save();ctx.globalAlpha=.45+.3*Math.sin(s.elapsed*5);
  ctx.strokeStyle='#7dff3f';ctx.lineWidth=7;ctx.shadowColor='#3f9d1f';ctx.shadowBlur=18;
  ctx.beginPath();ctx.arc(b.x,b.y,r+22,0,Math.PI*2);ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='#b8ff7a';
  ctx.beginPath();ctx.arc(b.x,b.y,r+30,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#7dff3f';
  for(let k2=0;k2<8;k2++){const a=k2*.785+s.elapsed*1.2,px=b.x+Math.cos(a)*(r+26),py=b.y+Math.sin(a)*(r+26);
   ctx.beginPath();ctx.ellipse(px,py,6,3,a,0,Math.PI*2);ctx.fill()}
  ctx.restore();
  ctx.save();ctx.globalAlpha=.9;ctx.fillStyle='#0a1f08';ctx.fillRect(x-26,y-r-44,52,6);
  ctx.fillStyle='#7dff3f';ctx.fillRect(x-26,y-r-44,52*k,6);ctx.restore()
 }
 if(b.earthVulnerable){ctx.strokeStyle='#ffd27b';ctx.lineWidth=4;ctx.beginPath();ctx.arc(b.x,b.y,r+16,0,Math.PI*2);ctx.stroke()}
 if(b.flash>0){ctx.fillStyle='#fff';ctx.globalAlpha=b.flash*4;ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
}

function drawSauronTower(t){
 /* EARTH-TUERME (Hugo #70): gleiche Form wie die Drachen-Tuerme, aber in
   GRUENLICHEN Toenen (Wurzel-Tuerme) statt rot */
 const E=!!t.earth;
 /* TUTORIAL-TUERME (Hugo #89): violette Toene fuer die Schatten-Tuerme —
   passend zu den violetten Strahlen (render.js Beam-Farben) */
 const V=!E&&!!t.violet;
 const x=t.x,y=t.y,r=t.r;ctx.save();ctx.translate(x,y);ctx.fillStyle=V?'#0c0616aa':E?'#04120a66':'#080504aa';ctx.beginPath();ctx.ellipse(0,37,40,13,0,0,Math.PI*2);ctx.fill();
 const armor=ctx.createLinearGradient(-r,-r,r,r);
 if(V){armor.addColorStop(0,'#6b4a8f');armor.addColorStop(.35,'#2c1a44');armor.addColorStop(.7,'#12081f');armor.addColorStop(1,'#4a2d68')}
 else if(E){armor.addColorStop(0,'#4c6b3a');armor.addColorStop(.35,'#243a1c');armor.addColorStop(.7,'#0b1408');armor.addColorStop(1,'#33512a')}
 else{armor.addColorStop(0,'#514139');armor.addColorStop(.35,'#201714');armor.addColorStop(.7,'#090808');armor.addColorStop(1,'#3c2119')}
 ctx.fillStyle=armor;ctx.beginPath();ctx.moveTo(-23,4);ctx.lineTo(-29,32);ctx.lineTo(-16,38);ctx.lineTo(16,38);ctx.lineTo(29,32);ctx.lineTo(23,4);ctx.closePath();ctx.fill();ctx.strokeStyle=V?'#8a5fc0':E?'#5f8f42':'#75432a';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle=V?'#1c1030':E?'#12200c':'#1a1110';ctx.beginPath();ctx.moveTo(-23,8);ctx.lineTo(-27,-15);ctx.lineTo(-39,-37);ctx.lineTo(-22,-30);ctx.lineTo(-13,-49);ctx.lineTo(-5,-30);ctx.lineTo(0,-54);ctx.lineTo(7,-30);ctx.lineTo(18,-48);ctx.lineTo(21,-29);ctx.lineTo(39,-38);ctx.lineTo(26,-13);ctx.lineTo(23,8);ctx.closePath();ctx.fill();ctx.strokeStyle=V?'#9a6fd4':E?'#6fae4a':'#8d5637';ctx.stroke();
 /* ERD: Moos-Bewuchs auf der Spitze */
 if(E){ctx.fillStyle='#4a7a2a';ctx.beginPath();ctx.ellipse(-13,-49,9,4,-.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(18,-48,8,3.5,.5,0,Math.PI*2);ctx.fill()}
 /* VIOLETT (Hugo #89): Kristall-Splitter auf der Spitze */
 if(V){ctx.fillStyle='#b79aff';ctx.beginPath();ctx.moveTo(-13,-49);ctx.lineTo(-9,-58);ctx.lineTo(-5,-49);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(9,-49);ctx.lineTo(13,-57);ctx.lineTo(17,-49);ctx.closePath();ctx.fill()}
 ctx.fillStyle=V?'#2a183f':E?'#2c4a1e':'#332019';ctx.beginPath();ctx.moveTo(-17,-24);ctx.lineTo(17,-24);ctx.lineTo(20,4);ctx.lineTo(0,14);ctx.lineTo(-20,4);ctx.closePath();ctx.fill();ctx.strokeStyle=V?'#a97fe0':E?'#7fc952':'#9a6038';ctx.stroke();
 if(!t.destroyed&&t.eyeOn){ctx.shadowColor=V?'#b366ff':E?'#39ff6a':'#ff3517';ctx.shadowBlur=30;ctx.fillStyle=V?'#a64dff':E?'#39ff6a':'#ff260b';ctx.beginPath();ctx.ellipse(0,-9,12,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=V?'#f3e6ff':E?'#eaffe1':'#fff3a1';ctx.beginPath();ctx.ellipse(0,-9,5,2,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}else{ctx.fillStyle='#050303';ctx.beginPath();ctx.ellipse(0,-9,10,3,0,0,Math.PI*2);ctx.fill()}
 ctx.restore();if(!t.destroyed){ctx.fillStyle='#140706';ctx.fillRect(x-32,y+47,64,7);ctx.fillStyle=V?'#a855f7':E?'#5fce47':'#ff4b20';ctx.fillRect(x-32,y+47,64*(t.hp/t.maxHp),7)}
}

/* #88: parameterisiert (x, y, Winkel, Klasse, Angriffs-Timer) — damit der
   MITSPIELER dieselbe Waffe seiner Klasse bekommt wie man selbst im Solo. */
function drawWeapon(px,py,ang,cls,atkT=0){
 const s=state;
 if(cls==='ember'){drawEmberHand(px,py,ang);return}
 ctx.save();ctx.translate(px,py);ctx.rotate(ang);
 if(Math.cos(ang)<0)ctx.scale(1,-1);
 const swing=atkT>0?Math.sin((atkT/classes[cls].cool)*Math.PI)*.8:0;
 if(cls==='gunner'){
  ctx.fillStyle='#282536';ctx.strokeStyle='#d7c4ff';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(12,-8,42,16,4);ctx.fill();ctx.stroke();
  ctx.fillStyle='#9994aa';ctx.fillRect(43,-5,19,10);
  ctx.fillStyle='#51406f';ctx.fillRect(20,7,12,15);
  ctx.fillStyle='#c9aaff';ctx.fillRect(51,-4,8,8);
  /* LILA HAND (Gunner-Klassenfarbe): umschliesst den Griff — man sieht, WER schiesst */
  ctx.fillStyle='#b58aff';ctx.strokeStyle='#7a5cd6';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(16,3,17,19,6);ctx.fill();ctx.stroke();
  ctx.fillStyle='#d7c4ff';ctx.beginPath();ctx.arc(24,4.5,3.4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#9a7fe0';ctx.fillRect(19,10,12,3);ctx.fillRect(19,15,12,3)
 }else if(cls==='archer'){
  ctx.save();ctx.rotate(-swing*.25);ctx.strokeStyle='#7c431d';ctx.lineWidth=7;ctx.beginPath();ctx.arc(23,0,25,-1.42,1.42);ctx.stroke();ctx.strokeStyle='#d99a4c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(23,0,22,-1.42,1.42);ctx.stroke();ctx.strokeStyle='#ffe8c7';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(29,-24);ctx.lineTo(29,24);ctx.stroke();ctx.fillStyle='#e5b66b';ctx.fillRect(18,-5,10,10);ctx.restore()
 }else if(cls==='tank'){
  ctx.save();ctx.rotate(-swing);ctx.fillStyle='#5e3519';ctx.fillRect(15,-5,48,10);ctx.fillStyle='#c38a4d';ctx.fillRect(20,-4,8,8);const hg=ctx.createLinearGradient(45,-23,70,23);hg.addColorStop(0,'#e0e3e7');hg.addColorStop(.35,'#87939c');hg.addColorStop(.65,'#4c5962');hg.addColorStop(1,'#252e35');ctx.fillStyle=hg;ctx.strokeStyle='#171e23';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(48,-24);ctx.lineTo(72,-19);ctx.lineTo(72,19);ctx.lineTo(48,24);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }else if(cls==='sword'){
  ctx.save();ctx.rotate(-swing);const blade=ctx.createLinearGradient(15,-6,68,6);blade.addColorStop(0,'#8196a7');blade.addColorStop(.35,'#f4fbff');blade.addColorStop(.7,'#d9e7f0');blade.addColorStop(1,'#788d9e');ctx.fillStyle=blade;ctx.strokeStyle='#536b7e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(16,-6);ctx.lineTo(59,-4);ctx.lineTo(70,0);ctx.lineTo(59,4);ctx.lineTo(16,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#e8b65c';ctx.fillRect(14,-10,8,20);ctx.fillStyle='#59351c';ctx.fillRect(3,-4,12,8);ctx.restore()
 }else if(cls==='assassin'){
  ctx.save();ctx.rotate(-swing);for(const side of [-1,1]){ctx.save();ctx.translate(19,side*15);ctx.rotate(side*.23);const knife=ctx.createLinearGradient(0,-4,31,4);knife.addColorStop(0,'#657789');knife.addColorStop(.45,'#f1f5fa');knife.addColorStop(1,'#a8b8c7');ctx.fillStyle=knife;ctx.strokeStyle='#526576';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(25,-2);ctx.lineTo(34,0);ctx.lineTo(25,2);ctx.lineTo(0,4);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#542a20';ctx.fillRect(-8,-3,10,6);ctx.restore()}ctx.restore()
 }else if(cls==='rootbinder'){
  /* WURZELBAENDIGER (Hugo #97): HOLZSTAB mit Spross — aus dem Stab kommt
     die Wurzel. Beim Angriff schwingt er und der Spross leuchtet gruen. */
  ctx.save();ctx.rotate(-swing*.7);
  const rod=ctx.createLinearGradient(10,-4,66,4);rod.addColorStop(0,'#8a6a3c');rod.addColorStop(.5,'#5c4020');rod.addColorStop(1,'#3a2711');
  ctx.strokeStyle=rod;ctx.lineCap='round';ctx.lineWidth=9;
  ctx.beginPath();ctx.moveTo(10,3);ctx.quadraticCurveTo(38,2,64,-6);ctx.stroke();
  ctx.strokeStyle='#8a6a3c';ctx.lineWidth=3.5;
  ctx.beginPath();ctx.moveTo(10,3);ctx.quadraticCurveTo(38,2,64,-6);ctx.stroke();
  /* Rinden-Knoten */
  ctx.fillStyle='#3a2711';
  ctx.beginPath();ctx.arc(30,1,2.6,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(48,-2,2.2,0,Math.PI*2);ctx.fill();
  /* SPROSS an der Spitze: 2 kleine Blaetter + Knospe (die Wurzel kommt da raus) */
  const gl=atkT>0?.65+.35*Math.sin(atkT*22):0;
  if(gl>0){ctx.save();ctx.globalAlpha=gl*.6;ctx.shadowColor='#7dff3f';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(64,-6,7,0,Math.PI*2);ctx.fillStyle='#7dff3f';ctx.fill();ctx.restore()}
  ctx.fillStyle='#3f7d2c';
  ctx.beginPath();ctx.ellipse(60,-14,3.4,7,-.5,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(70,-10,3,6,.6,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#2e5c1a';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(64,-6);ctx.lineTo(61,-12);ctx.moveTo(64,-6);ctx.lineTo(69,-10);ctx.stroke();
  ctx.restore()
 }else if(cls==='whip'){
  /* PEITSCHE (Hugo #44-Redesign): KURZER Griff + LANGE, durchhaengende Peitsche
     mit Verjuengung zur Spitze (Tapering) — keine 'Langstange mit Punkt' mehr.
     Beim Angriff rollt sie weit nach vorne aus (Flick), danach haengt sie relaxt
     in einem Bogen durch. */
  ctx.save();
  const cool=classes[cls].cool||1, ph=atkT>0?1-atkT/cool:0;
  const atk=atkT>0, flick=atk?Math.sin(ph*Math.PI):0;
  ctx.rotate(-swing*.9 - flick*.22);
  /* Griff: KURZ (dunkelgruen, Holz-Wicklung) */
  ctx.fillStyle='#185019';ctx.strokeStyle='#0c2a08';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(3,-3,11,6,3);ctx.fill();ctx.stroke();
  ctx.fillStyle='#2e7d32';ctx.fillRect(5,-2.6,2,5.2);ctx.fillRect(9,-2.6,2,5.2);
  ctx.fillStyle='#ffd98a';ctx.fillRect(14,-2,2.5,4); /* Griffkappe */
  /* Peitschen-Verlauf als Bezier: haengt durch (droop), laengt sich beim Schlag */
  const rest=50+Math.sin(s.elapsed*1.8)*4;
  const len=atk?58+flick*66:rest;
  const droop=atk?(24-flick*28):32+Math.sin(s.elapsed*1.4)*4;
  const px0=16,py0=0;
  const c1x=px0+len*.32, c1y=py0+droop*.95;
  const c2x=px0+len*.78, c2y=py0+droop*(atk?Math.max(0,.7-flick*.9):.6);
  const tx=px0+len,      ty=py0+droop*.12-flick*9;
  /* Tapering: Kurve abtasten — Strich wird zur Spitze deutlich duenner */
  let lx=px0,ly=py0;
  const SEG=9;
  for(let k=1;k<=SEG;k++){
   const u=k/SEG,iu=1-u;
   const x=iu*iu*iu*px0+3*iu*iu*u*c1x+3*iu*u*u*c2x+u*u*u*tx;
   const y=iu*iu*iu*py0+3*iu*iu*u*c1y+3*iu*u*u*c2y+u*u*u*ty;
   ctx.strokeStyle=k<=SEG*.45?'#1f5c22':'#8cf838';
   ctx.lineWidth=5.4-4.2*(k/SEG);
   ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(x,y);ctx.stroke();
   lx=x;ly=y
  }
  /* Spitze (Cracker): blitzt weiss beim Crack */
  ctx.fillStyle=atk&&flick>.85?'#fff3b0':'#ffd98a';
  ctx.beginPath();ctx.arc(lx,ly,2.2,0,Math.PI*2);ctx.fill();
  ctx.restore()
 }else if(cls==='sauger'){
  /* SAUGER (Hugo #47): Fresspflanze in der Hand — kaut beim Angriff */
  ctx.save();
  const cool=classes[cls].cool||2, atk=atkT>0;
  const chomp=atk?Math.abs(Math.sin((1-atkT/cool)*Math.PI*3)):.14+Math.sin(s.elapsed*2)*.12;
  ctx.strokeStyle='#2e7d32';ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(14,2);ctx.quadraticCurveTo(26,-8,34,-14);ctx.stroke();
  ctx.translate(34,-14);ctx.rotate(-.3);
  ctx.fillStyle='#4e9c2f';ctx.beginPath();ctx.ellipse(0,-4,10,9,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1d4a12';
  ctx.save();ctx.rotate(-chomp*.7);ctx.beginPath();ctx.ellipse(0,-9,9,4.5,0,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.save();ctx.rotate(chomp*.7);ctx.beginPath();ctx.ellipse(0,1,9,4.5,0,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.fillStyle='#fff8e0';for(const tx of [-4,0,4]){ctx.beginPath();ctx.moveTo(tx-2,-7);ctx.lineTo(tx,-4.5);ctx.lineTo(tx+2,-7);ctx.closePath();ctx.fill()}
  ctx.restore()
 }else if(cls==='faust'){
  ctx.save();ctx.rotate(-swing);ctx.fillStyle='#f0c9a0';ctx.strokeStyle='#8a5a34';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(12+swing*12,-19,19,16,7);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.roundRect(12-swing*6,3,19,16,7);ctx.fill();ctx.stroke();
  ctx.restore()
 }
 ctx.restore()
}

/* RICHTUNGS-ANSICHT (Hugo #57): Vom Charakter sieht man das Gesicht von der
   Richtung, in die er laeuft — nach oben = Rueckansicht, nach unten = Face,
   schraeg = dazwischen. Rueckgabe: -1 (Ruecken) ... +1 (Face zum Betrachter). */
export function facingViewOf(angle){
 if(!Number.isFinite(angle))return 0;
 return Math.max(-1,Math.min(1,Math.sin(angle)))
}

/* ONLINE CO-OP (Hugo #79): der MITSPIELER als ECHTE KLASSENFIGUR (kein Geist
   mehr!) — Klasse + Name kommen via pp-Paket (netTick, alle 0.12s), 4s
   Gueltigkeit. SMOOTHING: die Position zieht sanft nach (Lerp .22 pro Frame),
   damit er nicht wie buggend teleportiert. */
function drawPeerPlayer(){
 const s=state,pr=s.online&&s.online.peer;
 if(!pr||!s.player)return;
 if(Date.now()-(pr.t||0)>4000)return;
 if(pr.sx===undefined||!Number.isFinite(pr.sx)){pr.sx=pr.x;pr.sy=pr.y}
 /* SMOOTHING (#88) laeuft jetzt im netTick (dt-normalisiert + Geschwindigkeits-
   Extrapolation) — hier wird nur noch gezeichnet. */
 const cls=pr.c||'faust';
 const ang=Number.isFinite(pr.fa)?pr.fa:0; /* Blickrichtung des Mitspielers */
 /* ONLINE-LOOK #88: DIESELBE KLASSENFIGUR wie im Solo + KLASSENWAFFE —
   kein farbiger Klecks mehr. Lauf-Bob walkt mit (pr.wt aus netTick). */
 const peerUp=facingViewOf(ang)<-.35;
 if(peerUp)drawWeapon(pr.sx,pr.sy,ang,cls,0);
 drawPlayerFigure(pr.sx,pr.sy,ang,!!pr.mv,pr.wt||0,cls,false);
 if(!peerUp)drawWeapon(pr.sx,pr.sy,ang,cls,0);
 /* Label: Name + Klassenname des Mitspielers */
 const label=(pr.n||'MITSPIELER').toUpperCase()+' \u00b7 '+cls.toUpperCase();
 ctx.save();
 ctx.fillStyle='#7fe8ff';ctx.font='bold 11px system-ui,sans-serif';ctx.textAlign='center';
 ctx.fillText(label,pr.sx,pr.sy-26);
 ctx.restore();
}

function drawPlayer(){
 const s=state,p=s.player;
 const ang=Number.isFinite(p.angle)?p.angle:-Math.PI/2;
 const flicker=s.invuln>0&&Math.floor(s.elapsed*18)%2===0;
 /* FIX (Hugo #58, unsichtbarer Spieler): ohne dieses translate wurde die Figur
    am WELTURSPRUNG (0,0) gezeichnet — ausserhalb der Kamera, bewegungslos! */
 ctx.save();ctx.translate(p.x,p.y);
 /* MORPH (Hugo #67): du siehst aus wie der Boss, den du gewaehlt hast.
    MORPH-FLICKER-FIX (Hugo #68): KEIN Alpha-Blinken mehr — als riesige
    Boss-Form (mit HP-Balken + Glow) wirkte das Unverwundbar-Blinken wie
    staendiges Flackern. Die Form bleibt SOLID; Unverwundbarkeit zeigt
    stattdessen ein pulsierendes Schutz-Ring-Overlay. Und: der Fake-Boss
    bekommt die ECHTE Weltposition (x:p.x,y:p.y), damit Blickrichtung
    (Maul, Auge, Strahl) beim Drachen/Pflanzen-Klon stimmt. */
 if(s.morphKind){
  ctx.save();ctx.translate(-p.x,-p.y); /* zurueck in WELT-Koordinaten */
  const fake={type:s.morphKind,x:p.x,y:p.y,r:p.r,hp:p.hp,maxHp:p.maxHp,wobble:s.elapsed*5,flash:0,angle:p.angle,vx:p.lastVx||0,vy:p.lastVy||0,dash:0,tier:0,segments:8,trail:[],mode:'guarded',phase:1,rotation:0,weaponIndex:0,fireTimer:0,attackName:'',burrowed:false,beamTimer:0,beamCharge:0,beamAngle:p.angle,hitCooldown:0,arcLift:0,skinRespawn:-1};
  safeDraw('morph-form',()=>{
   if(s.morphKind==='dragon')drawDragon(fake);
   else if(s.morphKind==='gunball')drawGunball(fake);
   else if(s.morphKind==='shadow')drawShadow(fake);
   else if(s.morphKind==='snake')drawSnake(fake);
   else if(s.morphKind==='plant')drawPlant(fake);
   else drawSlime(fake)
  });
  if(s.invuln>0){ /* Schutz-Ring statt Flackern */
   ctx.save();ctx.globalAlpha=.35+Math.sin(s.elapsed*14)*.15;
   ctx.strokeStyle='#9fe8ff';ctx.lineWidth=3;ctx.shadowColor='#5fd8ff';ctx.shadowBlur=16;
   ctx.beginPath();ctx.arc(p.x,p.y,p.r+14,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  safeDraw('morph-minis',()=>{for(const m of (s.morphMinis||[]))drawSlime({type:'healerCompanion',x:m.x,y:m.y,r:m.r,hp:1,maxHp:1,wobble:m.wobble,vx:0,vy:0,dash:0})});
  safeDraw('morph-haut',()=>{const sk=s.morphSkin;if(!sk)return;ctx.save();ctx.translate(sk.x,sk.y);ctx.globalAlpha=.85;ctx.fillStyle='#dcd6c4';ctx.shadowColor='#9be15d';ctx.shadowBlur=14;ctx.beginPath();ctx.ellipse(0,0,sk.r,sk.r*.72,Math.sin(sk.wobble)*.2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#0a1c2e';ctx.beginPath();ctx.arc(sk.r*.4,-sk.r*.2,4,0,Math.PI*2);ctx.fill();ctx.restore()});
  ctx.restore(); /* -p.x,-p.y */
  ctx.restore(); /* translate(p.x,p.y) — STACK muss ausgeglichen bleiben (#68-Wache) */
  return
 }
 ctx.restore();
 const aimUp=facingViewOf(ang)<-.35;
 if(aimUp)drawWeapon(p.x,p.y,ang,s.selected,s.attackTimer);
 drawPlayerFigure(p.x,p.y,ang,!!p.moving,p.walkT||0,s.selected,flicker);
 if(!aimUp)drawWeapon(p.x,p.y,ang,s.selected,s.attackTimer)
}

/* GEMEINSAME KLASSENFIGUR (Hugo #88): EIN Zeichner fuer den eigenen Spieler
   UND den Mitspieler (online) — der Mitspieler sieht exakt so aus wie die
   Klasse, die er bei sich selbst sieht: Koerper, Gesicht in Blickrichtung,
   Fuesse im Schritt-Takt, Walk-Bob, Tank-Kasten, Sauger-Stacheln. */
function drawPlayerFigure(x,y,ang,moving,walkT,cls,flicker){
 const s=state;
 const fx=Math.cos(ang),fy=Math.sin(ang),view=facingViewOf(ang);
 const bob=moving?Math.abs(Math.sin(walkT*9))*2.4:0; /* Walk-Bob */
 const px=-fy,py=fx; /* Senkrechte zur Blickrichtung */
 ctx.save();ctx.translate(x,y);
 /* Schatten aus der entsprechenden Richtung: Ellipse laeuft MIT (gegen die
    Blickrichtung versetzt) und dreht sich mit der Laufrichtung */
 ctx.save();if(flicker)ctx.globalAlpha=.45;
 ctx.fillStyle='#07121e99';
 ctx.beginPath();ctx.ellipse(-fx*4,9-fy*3,20,9,ang,0,Math.PI*2);ctx.fill();
 ctx.restore();
 /* Fuesse: nur bei Bewegung sichtbar, alternieren im Schritt-Takt */
 if(moving){
  const stride=Math.sin(walkT*11)*7;
  ctx.save();if(flicker)ctx.globalAlpha=.45;
  ctx.fillStyle='#12314a';
  for(const sgn of[-1,1]){
   ctx.beginPath();ctx.ellipse(px*sgn*7+fx*stride*sgn,py*sgn*7+7+fy*stride*sgn*.5-bob*.4,5,3.6,ang,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
 }
 ctx.save();if(flicker)ctx.globalAlpha=.45;
 if(cls==='tank'){
  /* Tank: Panzerkasten dreht in Blickrichtung, Visier-Schlitz zeigt nach vorn */
  ctx.save();ctx.translate(0,-bob);ctx.rotate(ang);
  ctx.fillStyle='#778b9c';ctx.fillRect(-13,-13,26,27);ctx.fillStyle='#c4d5dc';ctx.fillRect(-9,-10,18,13);
  ctx.strokeStyle='#465765';ctx.lineWidth=2;ctx.strokeRect(-13,-13,26,27);
  ctx.fillStyle='#1d2c38';ctx.fillRect(9,-4,4,8); /* Visier */
  ctx.restore()
 }else{
  const cy=-bob;
  ctx.fillStyle=cls==='archer'?'#28b78b':cls==='assassin'?'#7254bd':cls==='healer'?'#38a0ff':cls==='ember'?'#f16a21':cls==='gunner'?'#b58aff':cls==='faust'?'#e8b98a':cls==='whip'?'#1e6b24':cls==='sauger'?'#3fae49':cls==='phantom'?'#9be7ff':cls==='titan'?'#c9a227':cls==='rootbinder'?'#6b4a26':cls==='general'?'#0e7c86':'#c4d8e9'; /* WURZELBAENDIGER braun (Hugo #97), GENERAL dunkel-tuerkis (Hugo #112) */ /* SECRET (Hugo #81) */
  ctx.beginPath();ctx.arc(0,cy,15,0,Math.PI*2);ctx.fill();
  if(cls==='sauger'){ /* SAUGER (Hugo #47): gruen mit Stacheln */
   ctx.save();ctx.translate(0,cy);
   ctx.fillStyle='#1d5c28';
   for(let k=0;k<8;k++){const a=k*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*13-Math.sin(a)*4,Math.sin(a)*13+Math.cos(a)*4);ctx.lineTo(Math.cos(a)*22,Math.sin(a)*22);ctx.lineTo(Math.cos(a)*13+Math.sin(a)*4,Math.sin(a)*13-Math.cos(a)*4);ctx.closePath();ctx.fill()}
   ctx.restore()
  }
  if(cls==='general'){ /* GENERAL (Hugo #112): WIKINGER-HELM mit Hoernern auf dem Kopf */
   ctx.save();ctx.translate(0,cy);
   ctx.fillStyle='#8b939e';ctx.strokeStyle='#4a5058';ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(0,-6,11,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle='#e8e2d0';ctx.strokeStyle='#9a9484';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(-10,-9);ctx.quadraticCurveTo(-18,-14,-16,-21);ctx.quadraticCurveTo(-11,-15,-7,-12);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.moveTo(10,-9);ctx.quadraticCurveTo(18,-14,16,-21);ctx.quadraticCurveTo(11,-15,7,-12);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle='#5a626c';ctx.fillRect(-11,-8,22,4);
   ctx.restore()
  }
  if(cls==='rootbinder'){ /* WURZELBAENDIGER (Hugo #97): braun mit 2 kleinen Blaettern auf dem Kopf */
   ctx.save();ctx.translate(0,cy);
   ctx.fillStyle='#3f7d2c';
   ctx.beginPath();ctx.ellipse(-8,-16,4,7.5,-.55,0,Math.PI*2);ctx.fill();
   ctx.beginPath();ctx.ellipse(9,-13,3.5,6.5,.65,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#2e5c1a';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(-8,-9);ctx.lineTo(-7,-16);ctx.moveTo(9,-7);ctx.lineTo(10,-13);ctx.stroke();
   ctx.restore()
  }
  if(view<-.35){
   /* RUECKANSICHT: kein Gesicht — Kapuzen-/Haarstreifen quer zum Kopf */
   ctx.save();ctx.translate(0,cy);ctx.rotate(ang);
   ctx.fillStyle='#00000059';ctx.fillRect(3,-9,5,18);
   ctx.fillStyle='#00000038';ctx.beginPath();ctx.arc(-4,0,10,0,Math.PI*2);ctx.fill();
   ctx.restore()
  }else{
   /* GESICHT: Augen wandern in Blickrichtung */
   if(view>.35){
    /* FRONTANSICHT (laufts auf dich zu / nach unten): zwei Augen */
    for(const sgn of[-1,1]){
     const ex=fx*6+px*sgn*5.5,ey=fy*6+py*sgn*5.5;
     ctx.fillStyle='#e9f8ff';ctx.beginPath();ctx.arc(ex,cy+ey,4.4,0,Math.PI*2);ctx.fill();
     ctx.fillStyle='#0a1c2e';ctx.beginPath();ctx.arc(ex+fx*1.5,cy+ey+fy*1.5,2,0,Math.PI*2);ctx.fill()
    }
   }else{
    /* SEITENANSICHT: ein Auge vorne an der Blickrichtung */
    ctx.fillStyle='#e9f8ff';ctx.beginPath();ctx.arc(fx*9,cy+fy*8-1,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#0a1c2e';ctx.beginPath();ctx.arc(fx*10.2,cy+fy*9.4-1,1.8,0,Math.PI*2);ctx.fill()
   }
  }
 }
 ctx.restore(); /* Koerper */
 ctx.restore(); /* translate(x,y) */
}

// Resilientes Zeichnen: ein kaputter Abschnitt darf nie den ganzen
// Bildschirm leeren — Hintergrund und Rest bleiben immer sichtbar.
function safeDraw(label, fn){
 try{fn()}catch(e){console.error('draw['+label+']',e)}
}

/* TANK BROTHERS: vollgepanzerter grosser Tank mit Waffe (Axt/Hammer) */
function drawTankBrother(b){
 const s=state,r=b.r,lift=b.airLift||0;
 /* Schatten (waechst beim Sprung, schrumpft in der Luft) */
 ctx.save();ctx.globalAlpha=.4;ctx.fillStyle='#000';
 ctx.beginPath();ctx.ellipse(b.x,b.y+r*.5,r*(b.shadowSc||1),r*.36*(b.shadowSc||1),0,0,Math.PI*2);ctx.fill();ctx.restore();
 /* PERSPEKTIVE aus Laufrichtung: oben = von HINTEN, unten = von VORN,
    nach links = man sieht die RECHTE Seite, nach rechts = die LINKE Seite */
 const a=b.angle||0;
 let view='front';
 if(Math.abs(Math.sin(a))>=Math.abs(Math.cos(a))) view=Math.sin(a)<0?'back':'front';
 else view=Math.cos(a)<0?'sideR':'sideL';
 const side=view==='sideL'||view==='sideR';
 const walking=!!b.walking;
 const bob=walking?Math.abs(Math.sin(b.wobble*4))*r*.07:Math.sin(s.elapsed*2)*r*.015;
 const sw=walking?Math.sin(b.wobble*4):0; /* Bein-Schwingphase */
 const lift1=walking?Math.max(0,Math.cos(b.wobble*4))*r*.09:0;
 const lift2=walking?Math.max(0,-Math.cos(b.wobble*4))*r*.09:0;
 const windP=Math.max(0,Math.min(1,1-(b.windup||0)/1.9)); /* 0=oben 1=unten */
 const wind=(b.mode==='windup'||b.mode==='comboWindup')?(1-windP)*1.1:0; /* von OBEN nach UNTEN schlagen */
 ctx.save();ctx.translate(b.x,b.y-lift+bob);
 if(side)ctx.scale(view==='sideL'?-0.55:0.55,1); /* Profil-Ansicht: schmaler, nicht gestaucht-rund */
 /* Spin-Nachzieheffekt (Afterimage) */
 if(b.mode==='spin'){ctx.save();ctx.globalAlpha=.2;ctx.fillStyle='#5c6672';
  ctx.beginPath();ctx.ellipse(-Math.cos(a)*r*.55,-Math.sin(a)*r*.35,r*.7,r*.5,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 /* BEINE: duenn + metallisch, Lauf-Animation (Beine alternieren + Knie) */
 const legG=ctx.createLinearGradient(0,r*.45,0,r*1.12);legG.addColorStop(0,'#8a94a0');legG.addColorStop(1,'#343b43');
 ctx.strokeStyle='#c9a227';ctx.lineWidth=2;ctx.lineCap='round';
 function leg(x,y,lift,dark){
  ctx.strokeStyle=dark?'#3a4148':'#6e7885';ctx.lineWidth=r*.17;
  ctx.beginPath();ctx.moveTo(x,y-lift);ctx.lineTo(x+sw*r*.1,y+r*.62);ctx.stroke();
  ctx.fillStyle=dark?'#2c333b':legG;ctx.beginPath();ctx.ellipse(x+sw*r*.12+r*.04,y+r*.64,r*.13,r*.07,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c9a227';ctx.lineWidth=1.5;ctx.stroke(); /* Fuss */
 }
 if(side){ leg(-r*.22-sw*r*.12,r*.46,lift2,true); leg(-r*.22+sw*r*.12,r*.46,lift1,false) }
 else{ leg(-r*.26+sw*r*.13,r*.46,lift1,false); leg(r*.13-sw*r*.13,r*.46,lift2,true) }
 /* Ruestung: breite Brustplatte, Schulterpolster, Goldband */
 const armor=ctx.createLinearGradient(0,-r*.6,0,r*.6);
 armor.addColorStop(0,'#aab4c0');armor.addColorStop(.5,'#5c6672');armor.addColorStop(1,'#2c333b');
 ctx.fillStyle=armor;ctx.strokeStyle='#c9a227';ctx.lineWidth=3;
 if(side){ctx.beginPath();ctx.ellipse(0,-r*.05,r*.52,r*.62,0,0,Math.PI*2);ctx.fill();ctx.stroke()} /* Profil: laenglicher Torso */
 else{ctx.beginPath();ctx.roundRect(-r*.66,-r*.58,r*1.32,r*1.18,16);ctx.fill();ctx.stroke()}
 ctx.fillStyle='#8a94a0';ctx.strokeStyle='#c9a227';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.ellipse(0,-r*.24,r*.42,r*.3,0,0,Math.PI*2);ctx.fill();ctx.stroke(); /* breite Brust */
 ctx.beginPath();ctx.ellipse(0,-r*.52,r*.3,r*.12,0,0,Math.PI*2);ctx.fill();ctx.stroke(); /* Trapez */
 if(side){ ctx.beginPath();ctx.arc(r*.6,-r*.1,r*.21,0,Math.PI*2);ctx.fill();ctx.stroke() } /* Profil: nur der vordere Arm */
 else{ ctx.beginPath();ctx.arc(-r*.74,-r*.06,r*.23,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(r*.74,-r*.06,r*.23,0,Math.PI*2);ctx.fill();ctx.stroke() }
 ctx.fillStyle='#c9a227';ctx.fillRect(-r*.66,-r*.12,r*1.32,7);
 for(let i=0;i<5;i++){ctx.fillStyle='#c9a227';ctx.beginPath();ctx.arc(-r*.48+i*r*.24,-r*.42,r*.045,0,Math.PI*2);ctx.fill()}
 /* Helm je nach Perspektive */
 ctx.fillStyle='#8a94a0';ctx.strokeStyle='#c9a227';ctx.lineWidth=2.5;
 ctx.beginPath();ctx.arc(0,-r*.66,r*.44,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#a83232';ctx.fillRect(-r*.06,-r*1.16,r*.12,r*.36); /* rote Feder */
 if(view==='front'){ /* nur dunkles Visier — KEINE Augen */
  ctx.fillStyle='#10151b';ctx.fillRect(-r*.26,-r*.74,r*.52,r*.16)
 }else if(view==='back'){ /* Hinterkopf: Kamm statt Gesicht */
  ctx.strokeStyle='#6a4a22';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,-r*.66);ctx.lineTo(0,-r*1.02);ctx.stroke()
 }else{ /* echtes Seitenprofil: Nase in Laufrichtung, dunkles Visier */
  const nx=view==='sideL'?1:-1;
  ctx.fillStyle='#10151b';ctx.fillRect(-r*.3+nx*r*.1,-r*.74,r*.3,r*.15);
  ctx.fillStyle='#8a94a0';ctx.beginPath();ctx.moveTo(nx*r*.4,-r*.72);ctx.lineTo(nx*r*.56,-r*.62);ctx.lineTo(nx*r*.4,-r*.54);ctx.closePath();ctx.fill();ctx.stroke()
 }
 /* WAFFE — Windup laedt sie golden auf; weaponOut = Waffe ist unterwegs (nicht in der Hand) */
 if(!b.weaponOut){
 ctx.save();ctx.translate(r*.5,-r*.05);
 /* ARM + HAND: haelt den Schaft */
 ctx.strokeStyle='#7c8794';ctx.lineWidth=r*.16;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(-r*.28,-r*.28);ctx.lineTo(6,0);ctx.stroke();
 ctx.fillStyle='#8a94a0';ctx.strokeStyle='#c9a227';ctx.lineWidth=2;
 ctx.beginPath();ctx.arc(8,0,r*.1,0,Math.PI*2);ctx.fill();ctx.stroke(); /* Hand an der Waffe */
 if(!side)ctx.rotate(.45+wind); else ctx.rotate(wind*.8);
 if(b.mode==='windup'||b.mode==='comboWindup'){ctx.shadowColor='#ffd23a';ctx.shadowBlur=20}
 if(b.type==='tankHammer'){
  ctx.strokeStyle='#4a3018';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(58,0);ctx.stroke();
  ctx.strokeStyle='#7a5a34';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(2,0);ctx.lineTo(58,0);ctx.stroke();
  const hg=ctx.createLinearGradient(56,-26,98,26);hg.addColorStop(0,'#c8d0da');hg.addColorStop(.5,'#6e7885');hg.addColorStop(1,'#343b43');
  ctx.fillStyle=hg;ctx.strokeStyle='#22282e';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(50,-26,46,52,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#c9a227';ctx.fillRect(64,-9,16,18);
  ctx.strokeStyle='#e8ecf2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(54,-20);ctx.lineTo(90,-20);ctx.stroke()
 }else{
  /* AXT nach Vorlage (Bild): gerader dunkler Schaft, schwarze Kappe, grosse SICHEL-Klinge
     in Steel mit weisser Schneide, orangene Niet am Blatt */
  ctx.strokeStyle='#33241a';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-14,6);ctx.lineTo(64,0);ctx.stroke();
  ctx.strokeStyle='#5a4530';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-12,5);ctx.lineTo(64,0);ctx.stroke();
  ctx.fillStyle='#14181d';ctx.beginPath();ctx.arc(-16,7,6,0,Math.PI*2);ctx.fill(); /* schwarzer Knauf */
  const ag=ctx.createLinearGradient(60,-38,108,10);ag.addColorStop(0,'#eef3fa');ag.addColorStop(.5,'#9aa8b8');ag.addColorStop(1,'#525e6b');
  ctx.fillStyle=ag;ctx.strokeStyle='#22282e';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(60,-4);ctx.quadraticCurveTo(92,-42,110,-34);ctx.quadraticCurveTo(102,-12,106,4);ctx.quadraticCurveTo(84,10,62,6);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#1c232b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(66,-2);ctx.quadraticCurveTo(92,-30,104,-30);ctx.stroke(); /* Klingenlinie */
  ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(64,-5);ctx.quadraticCurveTo(94,-38,108,-32);ctx.stroke(); /* weisse Schneide */
  ctx.fillStyle='#e07020';ctx.beginPath();ctx.arc(64,1,4.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#22282e';ctx.lineWidth=1.5;ctx.stroke(); /* orangene Niet */ }
 ctx.shadowBlur=0;ctx.restore();
 }
 /* Verwundbarkeits-Risse */
 if(b.vulnT>0){ctx.save();ctx.globalAlpha=.7; /* konstant — KEIN Flackern */ctx.strokeStyle='#ff7a2a';ctx.shadowColor='#ff5a00';ctx.shadowBlur=12;ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(-r*.4,-r*.3);ctx.lineTo(-r*.1,-r*.05);ctx.lineTo(-r*.35,r*.25);ctx.moveTo(r*.3,-r*.4);ctx.lineTo(r*.05,0);ctx.lineTo(r*.4,r*.3);ctx.stroke();ctx.restore()}
 ctx.restore()
}

/* TANK-FX: Risse, Schockwellen, Kegel, Dellen, Krater, Riesenspalte, zersprungene Fenster */
function drawTankFX(){
 const s=state;if(!s.tankFX)return;
 for(const f of s.tankFX){
  const k=Math.max(0,Math.min(1,f.t/f.dur)); /* nie negativ — sonst ctx.arc mit r<0 -> Exception -> FX-Flackern */
  if(f.kind==='warnCone'){
   ctx.save();ctx.globalAlpha=.22; /* konstant — KEIN Flackern */
   ctx.fillStyle='#ff3a2a';ctx.beginPath();ctx.moveTo(f.x,f.y);
   ctx.arc(f.x,f.y,Math.max(0,f.r+(f.maxR-f.r)*k),f.ang-f.spread/2,f.ang+f.spread/2);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#ff3a2a';ctx.lineWidth=3;ctx.setLineDash([10,8]);ctx.lineDashOffset=-s.elapsed*30;ctx.stroke();
   ctx.setLineDash([]);ctx.restore();continue
  }
  if(f.kind==='warn'){
   ctx.save();ctx.globalAlpha=.7; /* konstant — KEIN Flackern */
   ctx.strokeStyle='#ff3a2a';ctx.lineWidth=4;ctx.setLineDash([12,8]);ctx.lineDashOffset=-s.elapsed*40;
   ctx.beginPath();ctx.arc(f.x,f.y,f.r*(0.4+0.6*k),0,Math.PI*2);ctx.stroke();
   ctx.setLineDash([]);ctx.fillStyle='#ff3a2a';ctx.globalAlpha=.18;ctx.beginPath();ctx.arc(f.x,f.y,f.r*(0.4+0.6*k),0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
  if(f.kind==='crack'){
   /* RICHTIGER SPALT wie beim Erddrachen: dunkle zackige Kante + gluehender Kern + Seiten-Aeste */
   const cw=(f.big?22:12)*(0.4+0.6*k);
   ctx.save();ctx.globalAlpha=Math.min(1,f.t*4)*(1-k*.4);ctx.lineCap='round';ctx.lineJoin='round';
   const seg=10, pts=[];
   for(let i=0;i<=seg;i++){const u=i/seg;pts.push([f.x+Math.cos(f.ang)*f.len*u+Math.sin(f.ang+f.t*20+i*1.3)*(f.big?22:12)*u, f.y+Math.sin(f.ang)*f.len*u-Math.cos(f.ang+f.t*20+i*1.3)*(f.big?22:12)*u])}
   const trace=()=>{for(let q=0;q<pts.length;q++){q?ctx.lineTo(pts[q][0],pts[q][1]):ctx.moveTo(pts[q][0],pts[q][1])}};
   ctx.strokeStyle='#0d0703';ctx.lineWidth=cw;ctx.beginPath();trace();ctx.stroke(); /* dunkle Spalte */
   const mg=ctx.createLinearGradient(pts[0][0],pts[0][1],pts[pts.length-1][0],pts[pts.length-1][1]);
   mg.addColorStop(0,'#7a1602');mg.addColorStop(.5,'#ff6a12');mg.addColorStop(1,'#a32408');
   ctx.strokeStyle=mg;ctx.lineWidth=cw*.45;ctx.shadowColor='#ff4a10';ctx.shadowBlur=f.big?22:12;ctx.beginPath();trace();ctx.stroke(); /* gluehender Kern */
   ctx.shadowBlur=0;ctx.strokeStyle='#ffb35a';ctx.lineWidth=2.5;ctx.beginPath();trace();ctx.stroke();
   for(let i=1;i<seg;i++){ /* Seiten-Aeste */
    const u=i/seg, px=pts[i][0], py=pts[i][1], a2=f.ang+(i%2?1:-1)*.9;
    ctx.strokeStyle='#0d0703';ctx.lineWidth=cw*.4;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.cos(a2)*cw*1.6,py+Math.sin(a2)*cw*1.6);ctx.stroke();
    ctx.strokeStyle='#ff7a2a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.cos(a2)*cw*1.1,py+Math.sin(a2)*cw*1.1);ctx.stroke()
   }
   ctx.restore()
  }else if(f.kind==='shock'){
   /* HUGO #152: fetter + doppelter Puls-Ring — die Welle ist LANGSAMER und besser sichtbar */
   ctx.save();ctx.globalAlpha=1-k;
   ctx.strokeStyle='#ffb35a';ctx.lineWidth=16*(1-k)+3;ctx.shadowColor='#ff7a1a';ctx.shadowBlur=24;
   const rr=Math.max(0,f.r);
   ctx.beginPath();ctx.arc(f.x,f.y,rr,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#fff0c8';ctx.lineWidth=4;ctx.beginPath();ctx.arc(f.x,f.y,rr*.92,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha*=.55; /* konstant — KEIN Flackern */
   ctx.strokeStyle='#ffd9a0';ctx.lineWidth=2;ctx.beginPath();ctx.arc(f.x,f.y,rr+12,0,Math.PI*2);ctx.stroke();ctx.restore()
  }else if(f.kind==='cone'){
   ctx.save();ctx.globalAlpha=(1-k)*.95;
   const g=ctx.createRadialGradient(f.x,f.y,10,f.x,f.y,f.r);
   g.addColorStop(0,'rgba(255,200,90,.85)');g.addColorStop(1,'rgba(255,120,30,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.arc(f.x,f.y,f.r,f.ang-f.spread/2,f.ang+f.spread/2);ctx.closePath();ctx.fill();ctx.restore()
  }else if(f.kind==='dent'||f.kind==='crater'){
   const R=f.r*(f.kind==='crater'?1:.62)*(0.3+0.7*k);
   ctx.save();ctx.globalAlpha=Math.min(1,f.t*3);
   ctx.fillStyle='#040302';ctx.beginPath();
   for(let i=0;i<=12;i++){const aa=i/12*Math.PI*2;const rr=R*(0.85+0.3*Math.sin(aa*3+k*5));ctx.lineTo(f.x+Math.cos(aa)*rr,f.y+Math.sin(aa)*rr*.55)}
   ctx.closePath();ctx.fill();
   const dg=ctx.createRadialGradient(f.x,f.y,R*.1,f.x,f.y,R);
   dg.addColorStop(0,'#000');dg.addColorStop(.7,'#150e07');dg.addColorStop(1,'#2a1d0e');
   ctx.fillStyle=dg;ctx.beginPath();ctx.ellipse(f.x,f.y,R*.9,R*.5,0,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#6e5636';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(f.x,f.y,R,R*.55,0,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#c98f3d';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(f.x,f.y,R*.85,R*.47,0,0,Math.PI*2);ctx.stroke();
   for(let i=0;i<8;i++){const a=i*0.785+.4;ctx.strokeStyle='#1c1108';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(f.x+Math.cos(a)*R*.35,f.y+Math.sin(a)*R*.2);ctx.lineTo(f.x+Math.cos(a)*R*1.05,f.y+Math.sin(a)*R*.6);ctx.lineTo(f.x+Math.cos(a+.25)*R*1.2,f.y+Math.sin(a+.25)*R*.66);ctx.stroke()}
   ctx.fillStyle='#3a2a16';for(let i=0;i<7;i++){const a=i*2.1+k*4,d=R*(1.05+((i*29)%10)/12);ctx.beginPath();ctx.arc(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d*.55,1.5+((i*7)%3),0,Math.PI*2);ctx.fill()}
   if(f.kind==='crater'){ctx.strokeStyle='#ff9a3a';ctx.shadowColor='#ff6a00';ctx.shadowBlur=16;ctx.lineWidth=2.5;ctx.globalAlpha=.5*(1-k);ctx.beginPath();ctx.ellipse(f.x,f.y,R*.6,R*.33,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0}
   ctx.restore()
  }else if(f.kind==='chasm'){
   const k2=Math.min(1,f.t/f.dur);
   const len=(f.toEdge?Math.max(s.arena.w,s.arena.h)*1.35:f.r*3.8)*(0.2+0.8*k2);
   const w=f.r*(0.9+0.8*k2)*1.9; /* breit */
   ctx.save();ctx.translate(f.x,f.y);ctx.rotate((f.ang||0)-Math.PI/2);ctx.globalAlpha=Math.min(1,f.t*3);
   ctx.fillStyle='#020202';ctx.beginPath();
   ctx.moveTo(-w/2,-len/2);
   for(let i=0;i<=12;i++){const yy=-len/2+len*i/12;ctx.lineTo(-w/2+Math.sin(yy*.05+k2*6)*w*.32,yy)}
   for(let i=12;i>=0;i--){const yy=-len/2+len*i/12;ctx.lineTo(w/2+Math.sin(yy*.06+k2*8+2)*w*.32,yy)}
   ctx.closePath();ctx.fill();
   ctx.strokeStyle='#ff7a2a';ctx.lineWidth=7;ctx.shadowColor='#ff5a00';ctx.shadowBlur=30;ctx.stroke();
   ctx.strokeStyle='#ffd23a';ctx.lineWidth=3;ctx.shadowColor='#ffb400';ctx.shadowBlur=14;
   for(let i=0;i<=12;i++){const yy=-len/2+len*i/12;ctx.beginPath();ctx.moveTo(-w*.3+Math.sin(yy*.05)*w*.18,yy);ctx.lineTo(w*.3+Math.sin(yy*.06)*w*.18,yy);ctx.stroke()}
   ctx.shadowBlur=0;
   for(let i=0;i<10;i++){const a3=i*.63+k2*2;ctx.strokeStyle='#1a0d04';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(Math.cos(a3)*w*.5,Math.sin(a3)*len*.18);ctx.lineTo(Math.cos(a3)*w*1.5,Math.sin(a3)*len*.34);ctx.stroke()}
   ctx.fillStyle='#241708';
   for(let i=0;i<14;i++){const a4=i*2.4+k2*3,dd=w*(0.6+((i*37)%10)/14);ctx.beginPath();ctx.arc(Math.cos(a4)*dd,Math.sin(a4)*len*.4,2+((i*13)%4),0,Math.PI*2);ctx.fill()}
   ctx.restore()
  }else if(f.kind==='window'){
   const wx=f.side==='left'?42:s.arena.w-42;
   ctx.save();ctx.globalAlpha=1-k*.6;
   ctx.fillStyle='#0a0716';ctx.fillRect(wx-24,260,48,190);
   ctx.strokeStyle='#c9a227';ctx.lineWidth=2.5;ctx.strokeRect(wx-24,260,48,190);
   ctx.strokeStyle='#9fb4d8';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(wx,260);ctx.lineTo(wx,450);ctx.moveTo(wx-24,355);ctx.lineTo(wx+24,355);
   ctx.moveTo(wx-20,270);ctx.lineTo(wx+18,440);ctx.moveTo(wx+20,265);ctx.lineTo(wx-18,445);ctx.stroke();ctx.restore()
  }
 }
}

export { drawTankBrother };
export function draw(){
 const s=state;
 // SAFARI-KLARBLICK: Voll-Clr ueber Identitaet-Transform mit der echten
 // Backing-Store-Groesse — immun gegen veraltete W/H und Kamera-NaN.
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();
 const shk=s.selectedBoss==='tankBrothers'?0:(s.screenShake>0?(Math.random()-.5)*s.screenShake:0); /* Tank-Fight: Kamera absolut still, kein Zittern */
 ctx.save();ctx.translate(-s.camera.x+shk,-s.camera.y+shk);
 drawBackground();
 if(s.arena.w<MAP.w||s.arena.h<MAP.h){ctx.fillStyle='#000000c6';if(s.arena.w<MAP.w)ctx.fillRect(s.arena.w,0,MAP.w-s.arena.w,MAP.h);if(s.arena.h<MAP.h)ctx.fillRect(0,s.arena.h,MAP.w,MAP.h-s.arena.h)}
 const dragon=s.bosses.find(b=>b.type==='dragon'&&b.alive), shadowB=s.bosses.find(b=>b.type==='shadow'&&b.alive), hero=dragon||shadowB;
 if(hero)for(const t of s.infernoTowers)if(!t.destroyed){const beamColor=hero.type==='shadow'?'#8f5cff':'#ff3219',beamGlow=hero.type==='shadow'?'#b79aff':'#ff3517',beamCore=hero.type==='shadow'?'#e2d6ff':'#ffbd58';ctx.save();ctx.strokeStyle=beamColor;ctx.shadowColor=beamGlow;ctx.shadowBlur=18;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(t.x,t.y-9);ctx.lineTo(hero.x,hero.y);ctx.stroke();ctx.strokeStyle=beamCore;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(t.x,t.y-9);ctx.lineTo(hero.x,hero.y);ctx.stroke();ctx.restore()}
 /* HUGO #73b: FEUER-FLAECHE — alle Blobs verschmelzen zu EINER Flaeche, die
    sich beliebig in eine Spur verformt: Union-Fill in einem Pfad (keine
    dunklen Ueberschneidungen), EIN Schatten-Pass statt pro Blob (schnell),
    organische Wobble-Verformung + Blobs schrumpfen zum Ende. */
 safeDraw('feuerspuren',()=>{if(!s.fireTrails.length)return;
  const shrink=f=>.35+.65*Math.min(1,f.life/(f.maxLife||8));
  const wob=(f,a)=>1+Math.sin(s.elapsed*6+f.x*.11+f.y*.07+a*2.1)*.14;
  const layer=(fill,rx,ry)=>{ctx.fillStyle=fill;ctx.beginPath();for(const f of s.fireTrails){const sh=shrink(f),R=f.r*sh;for(let q=0;q<5;q++){const a=q*Math.PI*2/5+s.elapsed*.7+f.x;const w=wob(f,a);ctx.moveTo(f.x+Math.cos(a)*R*rx*w,f.y+Math.sin(a)*R*ry*w);ctx.ellipse(f.x,f.y,R*rx*w,R*ry*w,0,0,Math.PI*2)}}ctx.fill()};
  ctx.save();ctx.shadowColor='#ff3d13';ctx.shadowBlur=42;
  layer('#8f1008',1.5,1.08);
  layer('#e92712',1.22,.86);
  layer('#ff4a1b',.85,.64);
  ctx.shadowBlur=0;
  layer('#ffce51',.42,.33);
  /* Flammenzipfel nur am jüngsten Rand (Perf) */
  for(const f of s.fireTrails){if(f.maxLife-f.life>1.2)continue;const sh=shrink(f);
   for(let flame=0;flame<6;flame++){const a=flame*Math.PI*2/6+s.elapsed*1.5,fx=f.x+Math.cos(a)*f.r*sh*.85,fy=f.y+Math.sin(a)*f.r*sh*.65;ctx.fillStyle=flame%3===0?'#ffe65a':'#ff7822';ctx.beginPath();ctx.ellipse(fx,fy,f.r*.12,f.r*.26,a,0,Math.PI*2);ctx.fill()}}
  ctx.restore()
 });
 safeDraw('krater',()=>{for(const c of s.craters){
  /* SCHLEUDER-KRATER (Hugo #49): Aufprall-Delle mit Rissen */
  ctx.save();ctx.globalAlpha=Math.min(.85,c.life/c.max+.25);
  ctx.fillStyle='#0d0a07';ctx.beginPath();ctx.ellipse(c.x,c.y,c.r,c.r*.55,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#241a10';ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#1a120a';ctx.lineWidth=3;
  for(let k=0;k<5;k++){const a2=k*1.256+.4;ctx.beginPath();ctx.moveTo(c.x+Math.cos(a2)*c.r*.4,c.y+Math.sin(a2)*c.r*.22);ctx.lineTo(c.x+Math.cos(a2)*c.r*.95,c.y+Math.sin(a2)*c.r*.55);ctx.stroke()}
  ctx.restore()
 }});
 safeDraw('erde',()=>{for(const f of s.earthFX){
  /* EARTH DRAGON (Hugo #70): Vorwarnungen + Steine/Risse/Wurzeln/Felsen */
  if(f.kind==='rock'){
   if(f.t<f.warn){
    /* ROTE VORWARNUNG: pulsierender Kreis + Spalten-Kreuz */
    ctx.save();ctx.globalAlpha=.45; /* konstant */
    ctx.strokeStyle='#ff3a2a';ctx.lineWidth=4;ctx.shadowColor='#ff2000';ctx.shadowBlur=14;
    ctx.beginPath();ctx.arc(f.x,f.y,f.r*(.6+.4*(f.t/f.warn)),0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(f.x-f.r,f.y);ctx.lineTo(f.x+f.r,f.y);ctx.moveTo(f.x,f.y-f.r);ctx.lineTo(f.x,f.y+f.r);ctx.stroke();
    ctx.restore();continue
   }
   const k=Math.min(1,(f.t-f.warn)/f.rise), sink=Math.max(0,(f.t-(f.warn+f.rise+f.life-.4))/.4);
   const rr=f.r*k*(1-sink);
   ctx.save();ctx.globalAlpha=1-sink;
   ctx.fillStyle='#0c1c0a88';ctx.beginPath();ctx.ellipse(f.x,f.y+f.r*.5,rr*1.2,rr*.4,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#5a5a52';ctx.strokeStyle='#2e2e28';ctx.lineWidth=2.5;
   ctx.beginPath();ctx.moveTo(f.x-rr,f.y+rr*.5);ctx.lineTo(f.x-rr*.65,f.y-rr*.8);ctx.lineTo(f.x+rr*.25,f.y-rr);ctx.lineTo(f.x+rr,f.y-rr*.25);ctx.lineTo(f.x+rr*.75,f.y+rr*.55);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle='#6e6e6488';ctx.beginPath();ctx.moveTo(f.x-rr*.4,f.y-rr*.3);ctx.lineTo(f.x+rr*.1,f.y-rr*.6);ctx.lineTo(f.x+rr*.4,f.y-rr*.1);ctx.closePath();ctx.fill();
   ctx.fillStyle='#4a7a2a';ctx.beginPath();ctx.ellipse(f.x-rr*.3,f.y-rr*.75,rr*.3,rr*.14,.4,0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
  if(f.kind==='crack'){
   /* (Hugo #93) WILD zackiger Bruch: f.big = der EINE RIESIGE Riss mit
      Verwerfungen, Lava-Kern der aufglueht, Seiten-Aeste + Erdbrocken */
   const cw=f.w||9, big=!!f.big, path=crackPathOf(f);
   const open=big?Math.min(1,Math.max(0,(f.t-f.warn)/.3)):1; /* Riss OEFFNET sich */
   const trace=()=>{for(let q=0;q<path.length;q++){q?ctx.lineTo(path[q][0],path[q][1]):ctx.moveTo(path[q][0],path[q][1])}};
   if(f.t<f.warn){
    ctx.save();ctx.globalAlpha=.45; /* konstant */
    ctx.strokeStyle='#ff5a2a';ctx.lineWidth=big?7:3;ctx.setLineDash([big?14:9,big?10:7]);
    if(big){ctx.shadowColor='#ff2000';ctx.shadowBlur=18}
    ctx.beginPath();trace();ctx.stroke();
    ctx.setLineDash([]);ctx.restore();continue
   }
   ctx.save();ctx.globalAlpha=Math.max(.25,1-(f.t-f.warn)/f.life);
   ctx.lineJoin='round';ctx.lineCap='round';
   /* dunkle Bruchkante (breit) */
   ctx.strokeStyle='#140b04';ctx.lineWidth=cw*open;
   ctx.beginPath();trace();ctx.stroke();
   /* GLUEHENDE Lava im Riss */
   const magma=ctx.createLinearGradient(path[0][0],path[0][1],path[path.length-1][0],path[path.length-1][1]);
   magma.addColorStop(0,'#8a1a02');magma.addColorStop(.45,'#ff5a12');magma.addColorStop(.75,'#ffb020');magma.addColorStop(1,'#6e1202');
   ctx.strokeStyle=magma;ctx.lineWidth=cw*.42*open;
   if(big){ctx.shadowColor='#ff4a10';ctx.shadowBlur=18+Math.sin(s.elapsed*12)*8}
   ctx.beginPath();trace();ctx.stroke();
   ctx.shadowBlur=0;
   /* heisser Kern */
   ctx.strokeStyle='#ffe9a0';ctx.lineWidth=Math.max(1,cw*.12*open);
   ctx.beginPath();trace();ctx.stroke();
   /* Seiten-AESTE nur beim grossen Riss */
   if(big&&f.branches)for(const br of f.branches){
    ctx.strokeStyle='#140b04';ctx.lineWidth=7*open;
    ctx.beginPath();ctx.moveTo(br.x,br.y);ctx.lineTo(br.x+Math.cos(br.a)*br.l*open,br.y+Math.sin(br.a)*br.l*open);ctx.stroke();
    ctx.strokeStyle='#ff6a18';ctx.lineWidth=2.4*open;
    ctx.beginPath();ctx.moveTo(br.x,br.y);ctx.lineTo(br.x+Math.cos(br.a)*br.l*open,br.y+Math.sin(br.a)*br.l*open);ctx.stroke()
   }
   /* Erdbrocken am Rand */
   ctx.fillStyle='#3d2c16';
   for(let q=2;q<path.length;q+=3){const pt=path[q];
    ctx.beginPath();ctx.moveTo(pt[0]+cw*.6,pt[1]);ctx.lineTo(pt[0]+cw*.6+5,pt[1]-5);ctx.lineTo(pt[0]+cw*.6+9,pt[1]+2);ctx.closePath();ctx.fill()}
   ctx.restore();continue
  }
  if(f.kind==='root'){
   /* (Hugo #93+#94) die GANZE Wurzel BIEGT sich: eine Welle laeuft durch den
      kompletten Koerper — HINTERER TEIL (Hugo #94) BIEGT JETZT MIT: frueher
      war die Amplitude hinten fast 0, sodass das Hinterteil starr in
      Spitzen-Richtung guckte. Jetzt gilt die Welle ueber den GANZEN Koerper
      (nur direkt am Erd-Anker ruht sie ein bisschen) und die langsame
      Gross-Welle ist staerker -> echtes Schlangen-Biegen bis zum Schwanz. */
   ctx.save();ctx.lineCap='round';
   const pts=[[f.x,f.y]];
   for(const tp of f.trail)pts.push([tp.x,tp.y]);
   const n=pts.length, wOff=i=>{ /* Wellen-Offset quer zur Laufrichtung */
    const prev=pts[Math.max(0,i-1)],nxt=pts[Math.min(n-1,i+1)];
    let dx=nxt[0]-prev[0],dy=nxt[1]-prev[1];const dd=Math.hypot(dx,dy)||1;dx/=dd;dy/=dd;
    const o=(Math.sin(i*.5+s.elapsed*7+(f.wob||0))*6.5+Math.sin(i*.21+s.elapsed*2.6+(f.wob||0)*2)*9)*(.5+.5*Math.min(1,(i+2)/5));
    return [cur_x=pts[i][0]-dy*o, cur_y=pts[i][1]+dx*o]
   };
   let cur_x=0,cur_y=0;
   const wpts=pts.map((_,i)=>wOff(i));
   const strokeW=(w,col)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();
    for(let i=0;i<wpts.length;i++){i?ctx.lineTo(wpts[i][0],wpts[i][1]):ctx.moveTo(wpts[i][0],wpts[i][1])}
    ctx.stroke()};
   strokeW(13,'#3a2711');strokeW(8,'#5c4020');
   /* Knospen entlang des GANZEN Koerpers */
   ctx.fillStyle='#3f7d2c';
   for(let i=4;i<wpts.length-2;i+=6){ctx.beginPath();ctx.ellipse(wpts[i][0],wpts[i][1]-6,5,3,-.5,0,Math.PI*2);ctx.fill()}
   /* WURZEL-SPITZE (Hugo #92): keine Kopf, spitze Wurzel mit Wuerzchen (auch in der Welle) */
   const H=wpts[wpts.length-1],P=wpts[wpts.length-2];
   const ta=Math.atan2(H[1]-P[1],H[0]-P[0]);
   ctx.strokeStyle='#4a3218';ctx.lineWidth=6;
   ctx.beginPath();ctx.moveTo(H[0]-Math.cos(ta)*12,H[1]-Math.sin(ta)*12);ctx.lineTo(H[0]+Math.cos(ta)*6,H[1]+Math.sin(ta)*6);ctx.stroke();
   ctx.lineWidth=2.5;
   ctx.beginPath();ctx.moveTo(H[0],H[1]);ctx.lineTo(H[0]+Math.cos(ta+1.9)*13,H[1]+Math.sin(ta+1.9)*13);ctx.moveTo(H[0],H[1]);ctx.lineTo(H[0]+Math.cos(ta-2.2)*11,H[1]+Math.sin(ta-2.2)*11);ctx.stroke();
   ctx.fillStyle='#4a7a2a';ctx.beginPath();ctx.ellipse(H[0]+Math.cos(ta+1.9)*13,H[1]+Math.sin(ta+1.9)*13,4,2.4,ta+1.9,0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
  if(f.kind==='stomp'){
   /* (Hugo #93) WURZEL-BAUM (Hugo #93): EINE Wurzel teilt sich beim Wachsen
      in 2, beide teilen sich wieder in 2 (manchmal MAL 3) — der GANZE Baum
      waechst wellenweise aus dem Boden (jedes Segment kennt birth) */
   const segs=stompSegsOf(f);
   ctx.save();ctx.lineCap='round';
   if(f.t<f.warn){
    /* roter pulsierender Vorwarn-Strahl am STAMM (der Baum spriesst parallel schon) */
    ctx.globalAlpha=.3+Math.sin(s.elapsed*15)*.2;
    ctx.strokeStyle='#ff7a2a';ctx.lineWidth=30;
    ctx.beginPath();ctx.moveTo(segs[0].x1,segs[0].y1);ctx.lineTo(segs[0].x2,segs[0].y2);ctx.stroke();
    ctx.globalAlpha=1
   }
   if(f.t>f.warn)ctx.globalAlpha=Math.max(.25,1-Math.max(0,f.t-f.warn-f.active)/.6);
   for(const g of segs){
    const gk=Math.min(1,Math.max(0,(f.t-g.birth)*2.6));
    if(gk<=0)continue;
    const ex=g.x1+(g.x2-g.x1)*gk,ey=g.y1+(g.y2-g.y1)*gk;
    ctx.strokeStyle='#3a2711';ctx.lineWidth=Math.max(.5,g.w*gk);
    ctx.beginPath();ctx.moveTo(g.x1,g.y1);ctx.lineTo(ex,ey);ctx.stroke();
    ctx.strokeStyle='#5c4020';ctx.lineWidth=Math.max(.5,g.w*gk*.55);
    ctx.beginPath();ctx.moveTo(g.x1,g.y1);ctx.lineTo(ex,ey);ctx.stroke();
    if(gk>.8){ /* gruene Knospen-Spitze */
     ctx.fillStyle='#57a639';ctx.beginPath();ctx.arc(ex,ey,3.5+(3-g.depth),0,Math.PI*2);ctx.fill()
    }
   }
   ctx.restore();continue
  }
  if(f.kind==='giant'){
   if(f.t<f.warn){
    ctx.save();ctx.globalAlpha=.3+Math.sin(s.elapsed*14)*.22;
    ctx.strokeStyle='#ff3a2a';ctx.lineWidth=5;ctx.shadowColor='#ff2000';ctx.shadowBlur=16;
    ctx.beginPath();ctx.arc(f.x,f.y,f.r+34,0,Math.PI*2);ctx.stroke();ctx.restore();continue
   }
   const k=Math.min(1,(f.t-f.warn)/.55), slam=f.hit?Math.max(.35,1-(f.t-f.warn-.55)*1.4):k;
   /* (Hugo #93) RIESENWURZEL: eine ECHTE, NOCH FETTERE Wurzel — KEIN Kopf
      mehr, sondern dick auflaufende Rinde mit GABEL-SPITZE (Hugo #93)
      (2 gewundene Wurzelspitzen am Ende) */
   ctx.save();
   ctx.fillStyle='#0c1c0a88';ctx.beginPath();ctx.ellipse(f.x,f.y+f.r*.5,f.r*1.6,f.r*.5,0,0,Math.PI*2);ctx.fill();
   const gh=f.r*2.05*slam, bend=Math.sin(f.ang||0)*f.r*.5, top=f.y+f.r-gh;
   const halfW=u=>f.r*.72*(1-u)+2;
   const spine=u=>[f.x+bend*Math.sin(u*Math.PI)*.7, top+gh*(1-u)];
   /* Rinden-KOERPER: Polygon mit Tapering (unten fett, oben spitz) */
   const Ls=[],Rs=[];
   for(let q=0;q<=8;q++){const u=q/8,c=spine(u),hw=halfW(u);Ls.push([c[0]-hw,c[1]]);Rs.push([c[0]+hw,c[1]])}
   const bark=ctx.createLinearGradient(f.x-halfW(0),0,f.x+halfW(0),0);
   bark.addColorStop(0,'#8a6a3c');bark.addColorStop(.45,'#5c4020');bark.addColorStop(1,'#3a2711');
   ctx.fillStyle=bark;ctx.beginPath();
   ctx.moveTo(Ls[0][0],Ls[0][1]);
   for(let q=1;q<Ls.length;q++)ctx.lineTo(Ls[q][0],Ls[q][1]);
   for(let q=Rs.length-1;q>=0;q--)ctx.lineTo(Rs[q][0],Rs[q][1]);
   ctx.closePath();ctx.fill();
   ctx.strokeStyle='#2e1f0e';ctx.lineWidth=2.5;ctx.stroke();
   /* Rinden-RILLEN (gewundene dunkle Linien) */
   ctx.strokeStyle='#3a2711';ctx.lineWidth=2.5;
   for(let q=0;q<3;q++){const xo=(q/2-.5)*f.r*.9;
    ctx.beginPath();
    for(let w=0;w<=8;w++){const u=w/8,c=spine(u),xx=c[0]+xo*(1-u*.7)+Math.sin(u*9+q*2)*4;
     w?ctx.lineTo(xx,c[1]):ctx.moveTo(xx,c[1])}
    ctx.stroke()}
   /* MOOS-Flecken auf der Rinde (unten, unauffaellig — kein Augen-Paar) */
   ctx.fillStyle='#4a7a2a66';
   for(let q=0;q<3;q++){const u=.1+q*.2,c=spine(u);
    ctx.beginPath();ctx.ellipse(c[0]+(q%2?f.r*.34:-f.r*.24),c[1],f.r*.2,f.r*.07,.3,0,Math.PI*2);ctx.fill()}
   /* Spross-Wellen entlang der Wurzel (sofort + mehrfach, an der Spine) —
      (Hugo #95) nur im UNTEREN Bereich (u max .62) und asymmetrisch, damit
      oben kein Mund-/Gesichts-Eindruck entsteht, und ohne gruene Punkte */
   for(let wv=0;wv<4;wv++){
    const st=f.warn+.12+wv*.26, pop=(f.t-st)*3.5;
    if(pop<=0)continue;
    const pk=Math.min(1,pop), c=spine(.14+wv*.16);
    const sd=wv%2?1:-1; /* nur EINE Seite pro Welle, versetzt */
    const nl=(10+wv*5)*pk, na=sd*1.35+(wv%3)*.3;
    ctx.strokeStyle='#4a7a2a';ctx.lineWidth=5*pk+.5;
    ctx.beginPath();ctx.moveTo(c[0],c[1]);ctx.lineTo(c[0]+Math.cos(Math.PI/2-na)*nl*sd,c[1]-Math.sin(na)*nl);ctx.stroke();
    ctx.strokeStyle='#3a2711';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(c[0]+Math.cos(Math.PI/2-na)*nl*.55*sd,c[1]-Math.sin(na)*nl*.55);
    ctx.lineTo(c[0]+Math.cos(Math.PI/2-na)*nl*.9*sd+sd*4,c[1]-Math.sin(na)*nl*.95);ctx.stroke()
   }
   /* GABEL-SPITZE (Hugo #93+#95): ECHTE Wurzelgabel — asymmetrisch (eine
      Zinke lang, eine kurz), beide SPITZ zulaufend (kein Punkt/Knospe oben,
      nichts was wie Augen aussieht) + feine Faser-Wuerzchen an den Zinken */
   const T=spine(1);
   ctx.lineCap='round';
   for(const sd of [-1,1]){
    const pl=sd===1?f.r*.62:f.r*.4, pw=sd===1?8:5.5; /* rechte Zinke laenger+dicker */
    const pa=-Math.PI/2+sd*.62, mx=T[0]+Math.cos(pa)*pl+sd*7, my=T[1]+Math.sin(pa)*pl;
    ctx.lineWidth=pw;ctx.strokeStyle='#3a2711';
    ctx.beginPath();ctx.moveTo(T[0],T[1]);ctx.quadraticCurveTo(T[0]+sd*13,T[1]-pl*.55,mx,my);ctx.stroke();
    ctx.lineWidth=pw*.45;ctx.strokeStyle='#5c4020';
    ctx.beginPath();ctx.moveTo(T[0],T[1]);ctx.quadraticCurveTo(T[0]+sd*13,T[1]-pl*.55,mx,my);ctx.stroke();
    /* feine Faser-Wuerzchen an den Zinken (dünne braune Haare) */
    ctx.strokeStyle='#3a2711';ctx.lineWidth=1.6;
    for(let h=1;h<=2;h++){
     const hu=h/3, hx=T[0]+(T[0]+sd*13-2*T[0])*hu*hu, hy=T[1]+(T[1]-pl*.55-T[1])*hu;
     const ha=pa+sd*(.5+h*.35);
     ctx.beginPath();ctx.moveTo(hx,hy);ctx.lineTo(hx+Math.cos(ha)*7,hy+Math.sin(ha)*7);ctx.stroke()
    }
   }
   ctx.restore();continue
  }
  if(f.kind==='vineWhip'){
   if(f.t<f.warn){
    ctx.save();ctx.globalAlpha=.35+Math.sin(s.elapsed*20)*.25;
    ctx.strokeStyle='#c8f75a';ctx.lineWidth=3;ctx.setLineDash([10,8]);
    ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+Math.cos(f.a)*f.len,f.y+Math.sin(f.a)*f.len);ctx.stroke();
    ctx.setLineDash([]);ctx.restore();continue
   }
   const k=Math.min(1,(f.t-f.warn)/.35);
   /* WURZEL-HIEB (Hugo #92): gewellte, BRAUNE Wurzel mit Verdickungen
      (Knoten), Seiten-Wuerzchen und Tapering — keine glatte gruene Peitsche */
   ctx.save();ctx.lineCap='round';
   const pts=[];
   for(let q=0;q<=7;q++){const u=q/7*k,wob=Math.sin(u*9+s.elapsed*2)*9*(1-u*.4);
    pts.push([f.x+Math.cos(f.a)*f.len*u-Math.sin(f.a)*wob,f.y+Math.sin(f.a)*f.len*u+Math.cos(f.a)*wob])}
   for(let q=0;q<7;q++){ctx.lineWidth=13-(q/7)*9;ctx.strokeStyle=q%2?'#5c4020':'#4a3218';
    ctx.beginPath();ctx.moveTo(pts[q][0],pts[q][1]);ctx.lineTo(pts[q+1][0],pts[q+1][1]);ctx.stroke()}
   /* Knoten */
   ctx.fillStyle='#3a2711';
   for(const qi of [2,4,6]){ctx.beginPath();ctx.arc(pts[qi][0],pts[qi][1],4.2-(qi*.2),0,Math.PI*2);ctx.fill()}
   /* Seiten-Wuerzchen an den Knoten */
   ctx.strokeStyle='#4a3218';ctx.lineWidth=2.5;
   for(const qi of [2,4]){const na=f.a+(qi%4?1.2:-1.2);
    ctx.beginPath();ctx.moveTo(pts[qi][0],pts[qi][1]);ctx.lineTo(pts[qi][0]+Math.cos(na)*13,pts[qi][1]+Math.sin(na)*13);ctx.stroke()}
   /* gruenes Blatt an der Spitze */
   ctx.fillStyle='#57a639';ctx.beginPath();ctx.ellipse(pts[7][0],pts[7][1],6,3,f.a,0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
 }});
 safeDraw('pfuetzen',()=>{for(const a of s.acidPools){
  /* SAEURE-PFUETZEN (Hugo #47): bleiben liegen, blubbern, verblassen */
  const puls=1+Math.sin(s.elapsed*6+a.x*.1)*.08;
  ctx.save();ctx.globalAlpha=Math.min(.9,a.life/ACID_POOL_LIFE+.2);
  ctx.fillStyle='#9be15d';ctx.beginPath();ctx.ellipse(a.x,a.y,a.r*puls,a.r*.62*puls,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#c8f75a';ctx.beginPath();ctx.ellipse(a.x,a.y,a.r*.55,a.r*.34,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e7ffa8';for(let k=0;k<5;k++){const ba=s.elapsed*2+k*1.3;ctx.beginPath();ctx.arc(a.x+Math.cos(ba)*a.r*.5,a.y+Math.sin(ba)*a.r*.25,2+Math.sin(ba*3)*1,0,Math.PI*2);ctx.fill()}
  ctx.restore()
 }});
 safeDraw('tank-fx',drawTankFX);
 safeDraw('bosse',()=>{for(const b of s.bosses)if(b.alive){
  if(b.hidden)continue; /* DUNGEON (Hugo #84): verschwundener Boss wird NICHT gezeichnet */
  /* SAUGER-BOGEN-Flug (Hugo #56): SCHATTEN am Boden (wird groesser und dann
     wieder kleiner), KOERPER steigt im Bogen (arcLift hebt beim Zeichnen an) */
  if(b.flinging&&b.arcLift>=0&&b.flingV0){
   const v=Math.hypot(b.kbx||0,b.kby||0),k=Math.max(0,Math.min(1,1-v/b.flingV0));
   const sc=1+Math.sin(Math.PI*k)*.85;
   ctx.save();ctx.globalAlpha=.38*(1-k*.4);
   ctx.fillStyle='#000';
   ctx.beginPath();ctx.ellipse(b.x,b.y+b.r*.4,b.r*sc,b.r*.42*sc,0,0,Math.PI*2);ctx.fill();
   ctx.restore()
  }
  const lift=b.arcLift||0;
  if(lift){ctx.save();ctx.translate(0,-lift)}
  if(b.type==='dragon')drawDragon(b);
  else if(b.type==='earthDragon')drawEarthDragon(b);
  else if(b.type==='gunball')drawGunball(b);
  else if(b.type==='shadow')drawShadow(b);
  else if(b.type==='snake')drawSnake(b);
  else if(b.type==='snakeSkin')drawSkin(b);
  else if(b.type==='plant')drawPlant(b);
  else if(b.type==='nexus')drawNexus(b);
  else if(b.type==='slimeGeneral')drawSlimeGeneral(b);
  else if(b.type==='sgMinion')drawSgMinion(b);
  else if(b.type==='sgBig'||b.type==='sgHuge'||b.type==='sgMega')drawSgBig(b);
  else if(b.type==='tankAxe'||b.type==='tankHammer')drawTankBrother(b);
  else drawSlime(b);
  if(lift){ctx.restore()}
  /* WURZELBAENDIGER (Hugo #97): BOSS VERLANGSAMT — pulsierender Ranken-Ring */
  /* GENERAL (Hugo #109): angetippter Gegner (Q) bekommt einen roten Ziel-Ring */
  if(s.gTarget===b&&b.alive){ctx.save();ctx.globalAlpha=.6+.3*Math.sin(s.elapsed*10);ctx.strokeStyle='#ff5c5c';ctx.lineWidth=3;ctx.setLineDash([8,6]);ctx.beginPath();ctx.arc(b.x,b.y,b.r+12,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore()}
  if(b.slowT>0){ctx.save();ctx.globalAlpha=.45+.25*Math.sin(s.elapsed*8);
   ctx.strokeStyle='#7dff3f';ctx.lineWidth=3;ctx.setLineDash([9,7]);
   ctx.beginPath();ctx.arc(b.x,b.y,b.r+13,0,Math.PI*2);ctx.stroke();
   ctx.setLineDash([]);ctx.restore()}
 }});
 safeDraw('sg-ueberreste',()=>{for(const r of (s.sgRemains||[]))if(r.alive)drawSgRemains(r)});
 safeDraw('g-target',()=>{const t=s.gTarget;if(!t||s.bosses.includes(t)||t.destroyed||t.alive===false||t.hidden)return; /* Hugo #113: Ziel-Ring auch fuer Tuerme/Schlangen/Mini-Pflanzen (Boss-Ring ist schon im Boss-Loop) */
  ctx.save();ctx.globalAlpha=.6+.3*Math.sin(s.elapsed*10);ctx.strokeStyle='#ff5c5c';ctx.lineWidth=3;ctx.setLineDash([8,6]);ctx.beginPath();ctx.arc(t.x,t.y,(t.r||20)+12,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore()});
 safeDraw('gslimes',()=>{for(const g of (s.gSlimes||[])){if(!g.alive)continue;
  ctx.save();ctx.fillStyle='#7dff3f2e';ctx.beginPath();ctx.ellipse(g.x,g.y+g.r*.5,g.r*1.15,g.r*.42,0,0,Math.PI*2);ctx.fill();ctx.restore();
  if((g.tier||1)>1)drawSgBig(g);else drawSgMinion(g)}}); /* GENERAL-Klasse (Hugo #107/#109): eigene Schleime nach Stufe (grüner Boden-Ring) */
 safeDraw('ranken',()=>{for(const v of s.vineSweeps){
  if(v.delay>0){
   /* VORWARNUNG (Hugo #50): blinkende Ziel-Linien zeigen, WO die Ranken zuschlagen */
   ctx.save();ctx.globalAlpha=.3+Math.sin(state.elapsed*16)*.18;
   ctx.strokeStyle='#c8f75a';ctx.lineWidth=3;ctx.setLineDash([12,10]);
   for(const wa of [v.a0,v.a1,v.curAng]){
    const wl=rayMapLength(v.x,v.y,wa);
    ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.lineTo(v.x+Math.cos(wa)*wl,v.y+Math.sin(wa)*wl);ctx.stroke()
   }
   ctx.setLineDash([]);ctx.restore();continue
  }
  /* RANKEN-SCHWAG (Hugo #49): Peitsche bis zum Maprand, mit Dornen */
  const k=Math.min(1,v.t/v.dur),ang=v.curAng,len=v.len||rayMapLength(v.x,v.y,ang);
  ctx.save();ctx.lineCap='round';
  ctx.globalAlpha=.95*(1-Math.max(0,k-.75)/.25);
  const bend=Math.sin(k*Math.PI)*36;
  const mx=v.x+Math.cos(ang)*len*.5-Math.sin(ang)*bend,
        my=v.y+Math.sin(ang)*len*.5+Math.cos(ang)*bend;
  ctx.strokeStyle='#2e6b1a';ctx.lineWidth=10;
  ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.quadraticCurveTo(mx,my,v.x+Math.cos(ang)*len,v.y+Math.sin(ang)*len);ctx.stroke();
  ctx.strokeStyle='#8cf838';ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.quadraticCurveTo(mx,my,v.x+Math.cos(ang)*len,v.y+Math.sin(ang)*len);ctx.stroke();
  ctx.fillStyle='#8cf838';
  for(let d=1;d<=6;d++){const u=d/6.5;ctx.beginPath();ctx.arc(v.x+Math.cos(ang)*len*u,v.y+Math.sin(ang)*len*u,3,0,Math.PI*2);ctx.fill()}
  ctx.restore()
 }});
 safeDraw('zunge',()=>{for(const b of s.bosses){
  /* ZUNGE (Hugo #47): bis zum Maprand, schwingt die Wand entlang */
  if(!b.alive||b.type!=='plant'||!b.tongue||!b.tongue.active)continue;
  const t=b.tongue;
  if(t.mode==='warn'){
   /* VORWARNUNG (Hugo #54): blinkende rosa Ziel-Linie — Kopfdurch den Spieler bis zum Maprand */
   const hx=b.x,hy=b.y-30;
   ctx.save();ctx.globalAlpha=.35+Math.sin(s.elapsed*22)*.3;
   ctx.strokeStyle='#ff7ab8';ctx.lineWidth=4;ctx.setLineDash([12,10]);
   ctx.beginPath();ctx.moveTo(hx,hy);ctx.lineTo(t.ex,t.ey);ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='#ff5aa0';ctx.beginPath();ctx.arc(t.ex,t.ey,7,0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
  ctx.save();ctx.lineCap='round';
  ctx.strokeStyle='#ff7ab8';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(b.x,b.y-30);ctx.lineTo(t.x,t.y);ctx.stroke();
  ctx.strokeStyle='#ffc2dd';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(b.x,b.y-30);ctx.lineTo(t.x,t.y);ctx.stroke();
  ctx.fillStyle='#ff5aa0';ctx.beginPath();ctx.arc(t.x,t.y,13,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffe14d';ctx.beginPath();ctx.arc(t.x,t.y,5,0,Math.PI*2);ctx.fill();
  ctx.restore()
 }});
 safeDraw('mini-pflanzen',()=>{for(const a of s.miniPlants)drawMiniPlant(a)});
 safeDraw('schallwellen',()=>{for(const w of s.shockwaves){
  /* SCHREI-SCHALLWELLE (Hugo #47): DRUEBER DASHEN! */
  /* HUGO #152: dicker + pulsierend + laenger sichtbar (Welle ist jetzt langsamer) */
  ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,w.life/3.6))*.95;
  ctx.strokeStyle='#c8f75a';ctx.lineWidth=14;ctx.shadowColor='#a8f030';ctx.shadowBlur=16;
  ctx.beginPath();ctx.arc(w.x,w.y,w.r,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#e7ffa8';ctx.lineWidth=4;ctx.beginPath();ctx.arc(w.x,w.y,Math.max(2,w.r-10),0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#f0ffcf';ctx.lineWidth=2;ctx.globalAlpha*=.5+Math.sin(s.elapsed*10)*.3;
  ctx.beginPath();ctx.arc(w.x,w.y,w.r+9,0,Math.PI*2);ctx.stroke();
  ctx.restore()
 }});
 safeDraw('tuerme',()=>{for(const t of s.infernoTowers)drawSauronTower(t)});
 safeDraw('schlangen',()=>{for(const a of s.smallSnakes){if(a.destroyed)continue;ctx.save();if(a.arcLift)ctx.translate(0,-a.arcLift);drawSmallSnake(a);ctx.restore()}});
 safeDraw('begleiter',()=>{for(const comp of s.companions){ctx.save();ctx.translate(comp.x,comp.y+Math.sin(comp.wobble)*3);ctx.globalAlpha=.95;ctx.strokeStyle='#aaffff';ctx.lineWidth=2;ctx.shadowColor='#35eaff';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(0,0,comp.r+4,0,Math.PI*2);ctx.stroke();ctx.restore();drawSlime(comp)}});
 if(dragon&&dragon.mode==='beamCharge'){
  ctx.save();ctx.translate(dragon.x,dragon.y);ctx.rotate(dragon.beamAngle);const len=rayMapLength(dragon.x,dragon.y,dragon.beamAngle),mouth=dragon.r*.85; /* Hugo #141: aus dem Maul */
  ctx.globalAlpha=.35+Math.sin(s.elapsed*18)*.25;
  ctx.fillStyle='#ff321b';ctx.beginPath();ctx.moveTo(mouth,-6);ctx.lineTo(mouth+len*.45,-18);ctx.lineTo(mouth+len,-18);ctx.lineTo(mouth+len,18);ctx.lineTo(mouth+len*.45,18);ctx.lineTo(mouth,6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#ffb13b';ctx.beginPath();ctx.moveTo(mouth,-2);ctx.lineTo(mouth+len*.45,-5);ctx.lineTo(mouth+len,-5);ctx.lineTo(mouth+len,5);ctx.lineTo(mouth+len*.45,5);ctx.lineTo(mouth,2);ctx.closePath();ctx.fill();
  ctx.restore()
 }
 if(dragon&&dragon.mode==='beamActive'){
  /* Hugo #141: Strahl kommt aus dem MAUL (Kopf vorne, nicht mitten im Gesicht) und läuft konisch zu */
  ctx.save();ctx.translate(dragon.x,dragon.y);ctx.rotate(dragon.beamAngle);
  const len=rayMapLength(dragon.x,dragon.y,dragon.beamAngle),mouth=dragon.r*.85;
  ctx.shadowColor='#ff1600';ctx.shadowBlur=45;
  /* Hugo #142: hinten am Maul SPITZ (Ecke), vorne volle Breite — Dreieck statt Klotz */
  const beam=(hEnd,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(mouth,-hEnd*.3);ctx.lineTo(mouth+len*.45,hEnd);ctx.lineTo(mouth+len,hEnd);ctx.lineTo(mouth+len,-hEnd);ctx.lineTo(mouth+len*.45,-hEnd);ctx.closePath();ctx.fill()}; /* Hugo #146: hinten schnell breit */
  beam(54,'#9b0000');beam(34,'#ff2712');beam(18,'#ff8b28');beam(7,'#fff3a0');
  /* Hugo #151: kein Mündungs-Leuchten mehr */
  ctx.restore()
 }
 const plantB=s.bosses.find(b=>b.type==='plant'&&b.alive);
 if(plantB&&plantB.beamCharge>0){
  /* VORWARNUNG (Hugo #48): gruene Ziel-Linie + wachsender Auflade-Ring */
  ctx.save();ctx.translate(plantB.x,plantB.y-30);ctx.rotate(plantB.faceAngle);
  const len=rayMapLength(plantB.x,plantB.y-30,plantB.faceAngle);
  ctx.globalAlpha=.4+Math.sin(s.elapsed*20)*.25;ctx.strokeStyle='#c8f75a';ctx.lineWidth=3;ctx.setLineDash([14,10]);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.stroke();ctx.setLineDash([]);
  ctx.restore();
  ctx.save();ctx.globalAlpha=.6;ctx.strokeStyle='#c8f75a';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(plantB.x,plantB.y-30,40*(1-plantB.beamCharge/.9)+30,0,Math.PI*2);ctx.stroke();
  ctx.restore()
 }
 if(plantB&&plantB.beamFire>0){
  /* SAEURE-STRAHL: kommt aus dem MAUL vorne am Stamm, konisch (Hugo #141) */
  ctx.save();ctx.translate(plantB.x,plantB.y-30);ctx.rotate(plantB.beamAngle);
  const len=rayMapLength(plantB.x,plantB.y-30,plantB.beamAngle),mouth=52,pulse=1+Math.sin(s.elapsed*24)*.1;
  const beam=(hEnd,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(mouth,-hEnd*.3);ctx.lineTo(mouth+len*.45,hEnd);ctx.lineTo(mouth+len,hEnd);ctx.lineTo(mouth+len,-hEnd);ctx.lineTo(mouth+len*.45,-hEnd);ctx.closePath();ctx.fill()}; /* Hugo #146: hinten schnell breit, nicht zu duenn */
  beam(30*pulse,'#5a8c14');beam(18*pulse,'#9be15d');beam(9*pulse,'#c8f75a');beam(4*pulse,'#e7ffa8');
  /* Hugo #151: kein Mündungs-Leuchten mehr */
  ctx.restore()
 }
 if(s.selected==='ember'&&s.emberBeamTimer>0){
  s.emberBeamAngle=s.player.angle;const len=rayMapLength(s.player.x,s.player.y,s.emberBeamAngle);ctx.save();ctx.translate(s.player.x,s.player.y);ctx.rotate(s.emberBeamAngle);const pulse=1+Math.sin(s.elapsed*25)*.12,mouth=s.player.r+6; /* Hugo #141: aus der Hand/Mund, konisch */
  ctx.shadowColor='#ff3c00';ctx.shadowBlur=45;
  const beam=(hEnd,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(mouth,-hEnd*.3);ctx.lineTo(mouth+len*.45,hEnd);ctx.lineTo(mouth+len,hEnd);ctx.lineTo(mouth+len,-hEnd);ctx.lineTo(mouth+len*.45,-hEnd);ctx.closePath();ctx.fill()}; /* Hugo #146: hinten schnell breit, nicht zu duenn */
  beam(36*pulse,'#8b1604');beam(25*pulse,'#ff3a0a');beam(15*pulse,'#ff9d20');beam(6*pulse,'#fff1a0');
  /* Hugo #151: kein Mündungs-Leuchten mehr */

  ctx.restore();
  for(let i=0;i<18;i++){const d=Math.random()*Math.min(len,900),px=s.player.x+Math.cos(s.emberBeamAngle)*d,py=s.player.y+Math.sin(s.emberBeamAngle)*d,side=(Math.random()-.5)*48;ctx.save();ctx.translate(px-Math.sin(s.emberBeamAngle)*side,py+Math.cos(s.emberBeamAngle)*side);ctx.globalAlpha=.55+Math.random()*.4;ctx.fillStyle=Math.random()<.5?'#ffdf45':'#ff4b0a';ctx.beginPath();ctx.ellipse(0,0,4+Math.random()*5,10+Math.random()*12,Math.random()*Math.PI,0,Math.PI*2);ctx.fill();ctx.restore()}
 }
 safeDraw('spieler',()=>{drawPlayer();drawPeerPlayer();
  /* EARTH DRAGON (Hugo #70): EINGEFROREN — Eis-Ring + Eiszapfen um dich */
  if(s.frozenT>0){
   ctx.save();ctx.globalAlpha=.85;
   ctx.strokeStyle='#9fd8ff';ctx.lineWidth=4;ctx.shadowColor='#5fb8ff';ctx.shadowBlur=16;
   ctx.beginPath();ctx.arc(s.player.x,s.player.y,s.player.r+11,0,Math.PI*2);ctx.stroke();
   ctx.fillStyle='#bfe6ff';
   for(let k=0;k<6;k++){const a=k*1.047+s.elapsed*.7,ix=s.player.x+Math.cos(a)*(s.player.r+11),iy=s.player.y+Math.sin(a)*(s.player.r+11);
    ctx.beginPath();ctx.moveTo(ix,iy-6);ctx.lineTo(ix+5,iy+3);ctx.lineTo(ix-5,iy+3);ctx.closePath();ctx.fill()}
   ctx.restore()
  }});
 safeDraw('projektile',()=>{for(const p of s.projectiles){
  if(p.gunner){ctx.fillStyle='#e2caff';ctx.shadowColor='#a66cff';ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(p.x,p.y,10,4,Math.atan2(p.vy,p.vx),0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
  else{ctx.fillStyle='#b9fbff';ctx.shadowColor='#36dfff';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
 }});
 safeDraw('feind-projektile',()=>{for(const p of s.enemyProjectiles){
  ctx.save();
  /* HUGO #152: BEWEGUNGS-SCHLEIER hinter JEDEM Projektil — auch schnelle,
     kleine Angriffe sind jetzt klar als Angriff erkennbar (Richtung sichtbar). */
  const _tsp=Math.hypot(p.vx||0,p.vy||0);
  if(_tsp>60&&!p.stuck&&p.type&&p.type!=='fireball'){ /* Feuerball hat seinen eigenen Schweif */
   const _tl=Math.min(90,_tsp*.16), _ux=(p.vx||0)/_tsp, _uy=(p.vy||0)/_tsp;
   ctx.globalAlpha=.38;ctx.lineCap='round';ctx.lineWidth=Math.max(2,p.r*1.1);
   ctx.strokeStyle=(shardColorFor(p)||'#ffd9a0');
   ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-_ux*_tl,p.y-_uy*_tl);ctx.stroke();
   ctx.globalAlpha=.16;ctx.lineWidth=Math.max(4,p.r*2);
   ctx.beginPath();ctx.moveTo(p.x-_ux*_tl*.35,p.y-_uy*_tl*.35);ctx.lineTo(p.x-_ux*_tl,p.y-_uy*_tl);ctx.stroke();
   ctx.globalAlpha=1;
  }
  if(p.type==='sgSpear'){ /* Hugo #114: geworfener Riesenspeer (in Flugrichtung) */
   ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.vy,p.vx));
   ctx.strokeStyle='#d8c9a3';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-p.r*2.4,0);ctx.lineTo(p.r*2.2,0);ctx.stroke();
   ctx.fillStyle='#cfd6dd';ctx.beginPath();ctx.moveTo(p.r*2.2,0);ctx.lineTo(p.r*1.1,-6);ctx.lineTo(p.r*1.1,6);ctx.closePath();ctx.fill();
   ctx.restore();continue
  }
  if(p.type==='sgBoomerang'){ /* Hugo #114: grosser Stachel-Bumerang, rotierend */
   ctx.translate(p.x,p.y);ctx.rotate(s.elapsed*10);
   ctx.strokeStyle='#c98f3d';ctx.lineWidth=7;ctx.lineCap='round';
   ctx.beginPath();ctx.arc(0,0,p.r,Math.PI*.15,Math.PI*1.15);ctx.stroke();
   ctx.beginPath();ctx.arc(0,0,p.r,Math.PI*1.35,Math.PI*2.15);ctx.stroke();
   ctx.fillStyle='#e8ecf2';
   for(let i=0;i<4;i++){const a=Math.PI*.18+i*.26,cx=Math.cos(a)*p.r,cy=Math.sin(a)*p.r;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*9,cy+Math.sin(a)*9);ctx.lineTo(cx+Math.cos(a+.3)*4,cy+Math.sin(a+.3)*4);ctx.closePath();ctx.fill()}
   ctx.restore();continue
  }
  if(p.type==='tankAxe'||p.type==='tankHammer'){
   if(!p.stuck&&(p.vx||p.vy)){ctx.save();ctx.globalAlpha=.3;ctx.strokeStyle=p.type==='tankAxe'?'#dfe6ee':'#9aa4b0';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x-p.vx*.045,p.y-p.vy*.045);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore()}
  }
  if(p.type==='tankAxe'){
   ctx.translate(p.x,p.y);ctx.rotate(p.stuck?0.5:((p.vx||p.vy)?Math.atan2(p.vy,p.vx)+s.elapsed*14:0.6));
   if(p.stuck){ctx.save();ctx.globalAlpha=.5;ctx.fillStyle='#c9a227';ctx.shadowColor='#ffd23a';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(0,0,p.r+6,0,Math.PI*2);ctx.strokeStyle='#ffd23a';ctx.lineWidth=3;ctx.stroke();ctx.restore();
    for(let i=0;i<5;i++){const a=s.elapsed*3+i*1.26;ctx.fillStyle='#8a7a5a';ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(Math.cos(a)*(p.r+8+((i*7)%10)),Math.sin(a)*(p.r*.5),3,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
   ctx.strokeStyle='#5c4020';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-30,0);ctx.lineTo(22,0);ctx.stroke();
   ctx.fillStyle='#cfd6dd';ctx.strokeStyle='#333a42';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(20,-4);ctx.quadraticCurveTo(44,-24,50,-18);ctx.quadraticCurveTo(38,-2,50,18);ctx.quadraticCurveTo(44,24,20,4);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.restore();continue
  }
  if(p.type==='tankHammer'){
   ctx.translate(p.x,p.y);ctx.rotate(p.stuck?0.9:((p.vx||p.vy)?Math.atan2(p.vy,p.vx)+s.elapsed*10:0.9));
   if(p.stuck){ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#ffd23a';ctx.shadowColor='#ffd23a';ctx.shadowBlur=14;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r+6,0,Math.PI*2);ctx.stroke();ctx.restore();
    for(let i=0;i<5;i++){const a=s.elapsed*3+i*1.26;ctx.fillStyle='#8a7a5a';ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(Math.cos(a)*(p.r+8+((i*7)%10)),Math.sin(a)*(p.r*.5),3,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
   ctx.strokeStyle='#5c4020';ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(18,0);ctx.stroke();
   ctx.fillStyle='#8a94a0';ctx.strokeStyle='#22282e';ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(16,-20,34,40,5);ctx.fill();ctx.stroke();
   ctx.restore();continue
  }
  if(p.type==='stone'||p.type==='shard'){
   /* HUGO #152: vorher FAST UNSICHTBAR (dunkelbraune Steine auf dunklem Boden).
      Jetzt: Glow, hellere Textur, Risse im Stein, Funkeln auf der Scherbe. */
   ctx.translate(p.x,p.y);ctx.rotate(p.age*7);
   if(p.type==='stone'){
    ctx.shadowColor='#ffcf9a';ctx.shadowBlur=12;
    ctx.fillStyle='#a08a70';ctx.strokeStyle='#ffddb0';ctx.lineWidth=2.5;
   }else{
    ctx.shadowColor='#bcd2ff';ctx.shadowBlur=14;
    ctx.fillStyle='#c6d6f2';ctx.strokeStyle='#ffffff';ctx.lineWidth=2;
   }
   const R=p.r*1.25; /* etwas groesser gezeichnet als die Hitbox */
   ctx.beginPath();ctx.moveTo(-R,-R*.5);ctx.lineTo(R*.4,-R);ctx.lineTo(R,R*.2);ctx.lineTo(-R*.3,R);ctx.closePath();ctx.fill();
   ctx.shadowBlur=0;ctx.stroke();
   if(p.type==='stone'){ /* Risse */
    ctx.strokeStyle='#4a3c2c';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(-R*.5,-R*.2);ctx.lineTo(0,R*.15);ctx.lineTo(R*.35,-R*.3);ctx.stroke();
   }else{ /* Funkeln */
    ctx.fillStyle='#ffffffcc';
    ctx.beginPath();ctx.moveTo(-R*.15,-R*.35);ctx.lineTo(-R*.02,-R*.5);ctx.lineTo(-R*.05,-R*.2);ctx.closePath();ctx.fill();
   }
   ctx.restore();continue
  }
  if(p.type==='shuriken'){
   ctx.translate(p.x,p.y);ctx.rotate(s.elapsed*16);
   ctx.shadowColor='#aab8ff';ctx.shadowBlur=12;ctx.fillStyle='#dfe6ff';
   for(let k=0;k<4;k++){ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(0,-p.r);ctx.lineTo(4,-4);ctx.lineTo(0,1);ctx.lineTo(-4,-4);ctx.closePath();ctx.fill()}
   ctx.shadowBlur=0;ctx.fillStyle='#454d7a';ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();
   ctx.restore();continue
  }
  const colors={venom:'#8cf838',sgBolt:'#0e7c86',sgShot:'#0f6b75',sgBoomerang:'#c98f3d',snake:'#7ee0c2',boomerang:'#e0c7ff',growth:'#a4e87b',mirror:'#d6d0ff',teleport:'#b36bff',giant:'#ffb06c',splitter:'#ffcf75',planet:'#a9bfff',chain:'#d8aaff',time:'#79e6ff',rain:'#d2b3ff',fusion:'#ff8dce',magnet:'#ff5c8a',blackhole:'#28143f',core:'#ffdc75',shard:'#ffe5a3',chainLink:'#bfa4ff',planetMoon:'#b6d5ff',vine:'#8cf838',acid:'#c8f75a',seed:'#e7ffa3',acidrain:'#a4f23c'}; /* acidrain = KATASTROPHE #81 */
  const color=colors[p.type]||'#ff9c36';
  if(p.type==='venom'){
   /* LIGHT: Venom flach ohne Glow — Safari-GPU-Schonung */
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#ffffff55';ctx.beginPath();ctx.arc(p.x-p.r*.3,p.y-p.r*.3,p.r*.4,0,Math.PI*2);ctx.fill();
  }else if(p.type==='fireball'){
   /* Hugo #141: RICHTIG FRESHER FEUERBALL — flackernde Flammenkugel mit Kern + Funken-Schweif */
   const fl=1+Math.sin((s.elapsed||0)*30+(p.x+p.y)*.05)*.12; /* Flackern */
   ctx.shadowColor='#ff5a00';ctx.shadowBlur=30;
   let g=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,p.r*1.5*fl);
   g.addColorStop(0,'rgba(255,120,10,.9)');g.addColorStop(.5,'rgba(255,60,0,.55)');g.addColorStop(1,'rgba(120,10,0,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,p.r*1.5*fl,0,Math.PI*2);ctx.fill();
   g=ctx.createRadialGradient(p.x-p.r*.2,p.y-p.r*.2,1,p.x,p.y,p.r*fl);
   g.addColorStop(0,'#fffbe0');g.addColorStop(.35,'#ffd23e');g.addColorStop(.7,'#ff7b00');g.addColorStop(1,'#c22e00');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,p.r*fl,0,Math.PI*2);ctx.fill();
   ctx.shadowBlur=0;ctx.fillStyle='#fff3b0';ctx.beginPath();ctx.arc(p.x-p.r*.25,p.y-p.r*.25,p.r*.35*fl,0,Math.PI*2);ctx.fill();
   /* Hugo #150: zuerst die FUELCHE in Feuerball-Farbe (exakt die Streifen-Flaeche: von Ball bis Spitze hinten),
      dann Streifen-Partikel DARUEBER — alle zur Spitze hinten, nie darueber hinaus */
   const sp=Math.hypot(p.vx||0,p.vy||0)||1, ux=(p.vx||0)/sp, uy=(p.vy||0)/sp;
   const t=s.elapsed||0;
   const tipD=p.r*7.5, fx=p.x-ux*tipD, fy=p.y-uy*tipD; /* Spitze hinten */
   /* gefüllte Form: Ball-Rueckseite -> Spitze (Tropfen) */
   const bx=p.x-ux*p.r*.9, by=p.y-uy*p.r*.9, hw=p.r*.85;
   const fg=ctx.createLinearGradient(bx,by,fx,fy);
   fg.addColorStop(0,'#c22e00');fg.addColorStop(.5,'#ff7b00');fg.addColorStop(1,'rgba(255,60,0,.15)');
   ctx.fillStyle=fg;
   ctx.beginPath();
   ctx.moveTo(bx-uy*hw,by+ux*hw);
   ctx.quadraticCurveTo(p.x-ux*tipD*.45-uy*hw*1.15, p.y-uy*tipD*.45+ux*hw*1.15, fx, fy);
   ctx.quadraticCurveTo(p.x-ux*tipD*.45+uy*hw*1.15, p.y-uy*tipD*.45-ux*hw*1.15, bx+uy*hw, by-ux*hw);
   ctx.closePath();ctx.fill();
   /* Streifen-Partikel DARUeBER, zeigen zur Spitze, nie ueber sie hinaus */
   ctx.shadowColor='#ffb02e';ctx.shadowBlur=10;
   const cols=['#ff2200','#ff4b0a','#ff9d20','#ffd23e','#fff3b0'];
   for(let i=0;i<22;i++){
    const k=i/21, back=p.r*(0.7+k*6.6);
    const halfW=hw*(1-k*.88)+1; /* Form wird zur Spitze schmaler */
    const side=(i%2?1:-1)*(Math.sin(i*12.9898)*0.5+0.5)*2*halfW*(0.4+((i*7)%10)/10);
    const sx=p.x-ux*back-uy*side, sy=p.y-uy*back+ux*side;
    const distTip=Math.hypot(fx-sx,fy-sy);
    const flick=1+Math.sin(t*30+i*2.3)*.25;
    const len=Math.min(distTip*.95, p.r*(0.9+k*1.7)*flick); /* zur Spitze, nie hinaus */
    const a=Math.atan2(fy-sy,fx-sx);
    ctx.strokeStyle=cols[i%cols.length];
    ctx.globalAlpha=.95-k*.4;ctx.lineWidth=3-k*1.1;
    ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+Math.cos(a)*len, sy+Math.sin(a)*len);ctx.stroke();
   }
   ctx.shadowBlur=0;ctx.globalAlpha=1;
   /* Hugo #149: KEIN leuchtender Punkt hinten — nur die Streifen (mit Glow) zeigen zur Spitze */
   ctx.shadowColor='#ffb02e';ctx.shadowBlur=8;
   for(let i=0;i<14;i++){ /* Streifen-Partikel + Feuerpartikel im Schweif */
    const back=p.r*(0.6+((t*170+i*47)%(p.r*6.5))), a=Math.atan2(-uy,ux)+(Math.sin(t*42+i*2.7)*.8);
    const px=p.x+Math.cos(a)*back, py=p.y+Math.sin(a)*back;
    if(i%3===0){ /* kleiner Streifen-Strich in Feuerball-Farbe */
     ctx.strokeStyle=['#ffd23e','#ff9d20','#ff4b0a'][i%3];ctx.globalAlpha=.9;ctx.lineWidth=1.6;
     ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.cos(a)*4,py+Math.sin(a)*4);ctx.stroke();
    }else{ /* Feuerpartikel */
     ctx.fillStyle=['#ffe066','#ff8b28','#ff4b0a','#fff3b0','#ffd23e'][i%5];ctx.globalAlpha=.95;
     ctx.beginPath();ctx.arc(px,py,1.4+((i*7+t*34)%3),0,Math.PI*2);ctx.fill();
    }
   }
   ctx.shadowBlur=0;ctx.globalAlpha=1;
  }else{
   ctx.shadowColor=color;ctx.shadowBlur=p.type==='blackhole'?45:22;
   const g=ctx.createRadialGradient(p.x-p.r*.2,p.y-p.r*.2,2,p.x,p.y,p.r);
   g.addColorStop(0,'#ffffff');g.addColorStop(.25,color);g.addColorStop(1,'#1a1028');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
  }
  if(p.type==='chainLink'){ctx.strokeStyle='#e2caff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,p.r+4,0,Math.PI*2);ctx.stroke()}
  if(p.type==='blackhole'){ctx.fillStyle='#080510';ctx.beginPath();ctx.arc(p.x,p.y,p.r*.65,0,Math.PI*2);ctx.fill()}
  ctx.restore()
 }});
 safeDraw('partikel',()=>{for(const p of s.particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill()}});
 ctx.globalAlpha=1;
 safeDraw('effekte',()=>{for(const e of s.effects){
  if(e.type==='peerFx'){ /* Hugo #119: Angriff/Beschwoerung des MITSPIELERS als blauer Ring/Schwung */
   const k=1-e.life/.45;
   ctx.globalAlpha=Math.max(0,.8*(1-k));
   ctx.strokeStyle='#4aa3ff';ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(e.x,e.y,10+k*46,0,Math.PI*2);ctx.stroke();
   if(e.k==='swing'||e.k==='beam'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.a||0);ctx.strokeStyle='#9fd0ff';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(30+k*60,0);ctx.stroke();ctx.restore()}
   ctx.globalAlpha=1
  }
  if(e.type==='sgDissolve'){ /* Hugo #114: der finale General zerfließt SICHTBAR (Pfütze + Tropfen) */
   const k=1-e.life/1.4;
   ctx.globalAlpha=Math.max(0,.85*(1-k*.4));
   ctx.fillStyle='#0e7c86';ctx.beginPath();ctx.ellipse(e.x,e.y+e.r*.55,e.r*(.6+k*.95),e.r*(.26+k*.3),0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#7fe8e0';
   for(let i=0;i<6;i++){const a=i*1.05+.3;ctx.beginPath();ctx.arc(e.x+Math.cos(a)*e.r*.75*k,e.y+e.r*.45+Math.sin(a)*e.r*.3*k,2.5+k*3.5,0,Math.PI*2);ctx.fill()}
   ctx.globalAlpha=1
  }
  if(e.type==='sgCrack'){
   /* SLIME-GENERAL AXT (Hugo #104): Erdriss-Ring nach dem Bodenschlag */
   const k=1-e.life/1.3;
   ctx.globalAlpha=.85;ctx.strokeStyle='#5c4a2e';ctx.lineWidth=6;
   ctx.beginPath();ctx.arc(e.x,e.y,e.r*k,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#0e7c86';ctx.lineWidth=2.5;ctx.setLineDash([10,8]);
   ctx.beginPath();ctx.arc(e.x,e.y,e.r*k,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
   ctx.globalAlpha=1
  }
  if(e.type==='slash'){
   if(e.weapon==='whip'){
    /* PEITSCHE: langer, leicht geschwungener Linienschlag */
    ctx.globalAlpha=e.life/.2;ctx.strokeStyle='#e6b877';ctx.lineWidth=5;ctx.shadowColor='#ffd98a';ctx.shadowBlur=10;
    const ca=Math.cos(e.angle),sa=Math.sin(e.angle),pxn=-sa,pyn=ca;
    ctx.beginPath();ctx.moveTo(e.x,e.y);
    ctx.quadraticCurveTo(e.x+ca*e.r*.55+pxn*16,e.y+sa*e.r*.55+pyn*16,e.x+ca*e.r,e.y+sa*e.r);
    ctx.stroke();ctx.shadowBlur=0
   }else{
    ctx.strokeStyle=e.weapon==='tank'?'#ff9c58':e.weapon==='assassin'?'#e0d2ff':'#ffbba0';ctx.lineWidth=e.weapon==='tank'?12:7;ctx.globalAlpha=e.life/.2;ctx.beginPath();ctx.arc(e.x,e.y,e.r,e.angle-.85,e.angle+.85);ctx.stroke()
   }
  }
  if(e.type==='weapon'){ctx.globalAlpha=e.life/.22;ctx.strokeStyle='#ffbd91';ctx.lineWidth=3;ctx.beginPath();ctx.arc(e.x,e.y,35,e.angle-.4,e.angle+.4);ctx.stroke()}
  if(e.type==='towerDestroy'){ctx.globalAlpha=e.life;ctx.strokeStyle=e.col||'#ff632d';ctx.lineWidth=7;ctx.beginPath();ctx.arc(e.x,e.y,60*(1-e.life)+15,0,Math.PI*2);ctx.stroke()}
  if(e.type==='suckWind'){
   /* SAUG-WIND-WELLE (Hugo #49): wirbelt Richtung Spielerin */
   ctx.save();ctx.globalAlpha=e.life/.32*.7;ctx.strokeStyle='#c9ffe0';ctx.lineWidth=2.5;
   const wa=Math.atan2(state.player.y-e.y,state.player.x-e.x);
   ctx.beginPath();ctx.arc(e.x,e.y,7+(e.life/.32)*11,wa-.7,wa+.7);ctx.stroke();
   ctx.restore()
  }
  if(e.type==='suckSpiral'){
   /* SPIRAL-WIND (Hugo #56): Partikel kreisen um den Gegner und ziehen ihn ein */
   ctx.save();ctx.globalAlpha=(e.life/(e.max||.4))*.85;ctx.strokeStyle='#aefde0';ctx.lineWidth=2;
   const ang=(1-e.life/(e.max||.4))*5+Math.atan2(e.y-state.player.y,e.x-state.player.x),rr=26*(e.life/(e.max||.4));
   ctx.beginPath();ctx.arc(e.x,e.y,Math.max(2,rr),ang,ang+1.6);ctx.stroke();
   ctx.restore()
  }
  if(e.type==='saugerBite'){
   /* AUSGESTRECKTER HALS + BISS (Hugo #56): gruener Hals von der Hand zum Gegner,
      der Pflanzenkopf schnappt an SEINER Position zu */
   ctx.save();ctx.globalAlpha=Math.min(1,e.life/.55*1.4);
   if(e.sx!=null){
    ctx.strokeStyle='#2e6b1a';ctx.lineWidth=9;ctx.lineCap='round';
    const mx=(e.sx+e.x)/2+(Math.random()-.5)*4,my=(e.sy+e.y)/2-18;
    ctx.beginPath();ctx.moveTo(e.sx,e.sy);ctx.quadraticCurveTo(mx,my,e.x,e.y);ctx.stroke();
    ctx.strokeStyle='#3d7a22';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(e.sx,e.sy);ctx.quadraticCurveTo(mx,my,e.x,e.y);ctx.stroke()
   }
   const open=e.life/.55;
   ctx.fillStyle='#3d7a22';ctx.beginPath();ctx.ellipse(e.x,e.y,28,15*(.3+open),0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#1d4a12';ctx.beginPath();ctx.ellipse(e.x,e.y,20,10*open,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#fff8e0';
   for(const tx of [-11,0,11]){ctx.beginPath();ctx.moveTo(tx-3,e.y-9*open);ctx.lineTo(tx,e.y);ctx.lineTo(tx+3,e.y-9*open);ctx.closePath();ctx.fill()}
   ctx.restore()
  }
  if(e.type==='crashImpact'){
   /* EINSCHLAG (Hugo #56): Staub-Ring + Impakt-Stern, Gegner landet im Krater */
   ctx.save();ctx.globalAlpha=e.life/(e.max||.55);
   const kk=1-e.life/(e.max||.55);
   ctx.strokeStyle='#e8d8b8';ctx.lineWidth=5;ctx.globalAlpha*= .9;
   ctx.beginPath();ctx.arc(e.x,e.y,e.r*1.3*kk+6,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#b9a58a';ctx.lineWidth=3;
   for(let q=0;q<8;q++){const a=q*Math.PI/4+kk;
    ctx.beginPath();ctx.moveTo(e.x+Math.cos(a)*e.r*.5,e.y+Math.sin(a)*e.r*.5);
    ctx.lineTo(e.x+Math.cos(a)*(e.r*(1+kk*.9)),e.y+Math.sin(a)*(e.r*(1+kk*.9)));ctx.stroke()}
   ctx.restore()
  }
  if(e.type==='companionHit'){ctx.globalAlpha=e.life/.22;ctx.strokeStyle='#70faff';ctx.shadowColor='#00dfff';ctx.shadowBlur=15;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.tx,e.ty);ctx.stroke();ctx.shadowBlur=0}
 }});
 /* KATASTROPHEN (Hugo #81): Tsunami-Welle (Saeure-Blobs laufen als acidrain
   schon im feind-projektile-Pass) + VOID-Gunball-Aura + Secret-Map-Tint */
 safeDraw('katastrophen',()=>{
  for(const c of s.catastrophes)if(c.kind==='tsunami'){
   const x0=c.dir>0?c.x-90:c.x;
   ctx.save();
   ctx.fillStyle='#0d5bb0c4';ctx.fillRect(x0,0,90,s.arena.h);
   ctx.fillStyle='#8fd8ff';ctx.fillRect(c.dir>0?c.x-12:c.x,0,12,s.arena.h); /* Schaum-Front */
   ctx.fillStyle='#bdefff';
   for(let y=0;y<s.arena.h;y+=64){const wob=Math.sin(s.elapsed*6+y*.05)*9;ctx.fillRect((c.dir>0?c.x-16:c.x+2)+wob,y,12,5)}
   ctx.restore()
  }
  for(const b of s.bosses)if(b.alive&&b.void){
   const pu=1+Math.sin(s.elapsed*5)*.12;
   ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#a24bff';ctx.shadowColor='#7a1fd8';ctx.shadowBlur=26;ctx.lineWidth=6;
   ctx.beginPath();ctx.arc(b.x,b.y,(b.r||40)+18*pu,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  if(s.secretMap==='void'){
   ctx.save();ctx.fillStyle='#3a0a5c55';ctx.fillRect(0,0,s.arena.w,s.arena.h);
   ctx.fillStyle='#c77dff22';for(let k=0;k<7;k++){const sx=(k*331+40)%s.arena.w,sy=(k*197+60)%s.arena.h;ctx.beginPath();ctx.arc(sx,sy,3+Math.sin(s.elapsed*3+k)*2,0,Math.PI*2);ctx.fill()}
   ctx.restore()
  }
  /* ===== SECRETS-PAKET 2 (Hugo #84): die neuen SECRET-MAPS ===== */
  safeDraw('secretmap2',()=>{
   /* LABYRINTH + BAU-MAP: solide Waende */
   for(const w of s.mapWalls){
    ctx.save();ctx.fillStyle='#2b2f3d';ctx.fillRect(w.x,w.y,w.w,w.h);
    ctx.fillStyle='#3d4356';ctx.fillRect(w.x+4,w.y+4,w.w-8,w.h-8);ctx.restore()
   }
   if(s.secretMap==='build')for(const w of s.buildWalls){
    ctx.save();ctx.globalAlpha=s.buildMode&&s.buildMode.testing?.9:.55;ctx.fillStyle='#2f5f8a';ctx.fillRect(w.x,w.y,w.w,w.h);
    ctx.strokeStyle='#7ec3ff';ctx.lineWidth=2;ctx.strokeRect(w.x,w.y,w.w,w.h);ctx.restore()
   }
   /* DUNGEON: Raeume + Tueren + Status */
   for(const room of s.dungeonRooms){
    ctx.save();ctx.strokeStyle=room.cleared?'#8cf838':'#ff8b28';ctx.lineWidth=4;ctx.setLineDash([16,10]);
    ctx.strokeRect(room.x,room.y,room.w,room.h);ctx.setLineDash([]);
    ctx.fillStyle=room.cleared?'#8cf838':'#ff8b28';ctx.font='bold 20px monospace';
    ctx.fillText((room.cleared?'\u2713 ':'')+room.label,room.x+12,room.y+28);ctx.restore()
   }
   /* JUNGLE: Baeume (sway) */
   for(const t of s.jungleTrees){
    ctx.save();const sw=Math.sin(s.elapsed*1.3+t.sway)*4;
    ctx.fillStyle='#5b3a1e';ctx.fillRect(t.x-6+sw*.3,t.y-10,12,22);
    ctx.fillStyle='#1e7a3c';ctx.beginPath();ctx.arc(t.x+sw,t.y-26,t.r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#2fa357';ctx.beginPath();ctx.arc(t.x+sw-t.r*.3,t.y-26-t.r*.3,t.r*.55,0,Math.PI*2);ctx.fill();ctx.restore()
   }
   /* JUNGLE: FRESSPFLANZEN (schnappen zu) */
   for(const p of s.mapHazards){
    ctx.save();const open=1+Math.sin(s.elapsed*4+p.x)*.14+(p.snap>0?.5:0);
    ctx.fillStyle='#2fa357';ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.7,p.r*.4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#c9ff5e';ctx.beginPath();ctx.ellipse(p.x,p.y-8,p.r*.5*open,p.r*.34*open,0,Math.PI,0);ctx.fill();
    ctx.fillStyle='#fff';for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(p.x+k*10-4,p.y-8);ctx.lineTo(p.x+k*10,p.y-2);ctx.lineTo(p.x+k*10+4,p.y-8);ctx.closePath();ctx.fill()}
    ctx.restore()
   }
   /* Lebewesen (Jungle-Tiere, Dungeon-Skelette, Build-Gegner) */
   const critters=s.secretMap==='build'?s.buildEnemies:s.mapCritters;
   for(const c of critters){
    if(c.hp<=0)continue;
    ctx.save();ctx.translate(c.x,c.y+Math.sin(s.elapsed*6+c.x)*2);
    if(c.kind==='skeleton'){ctx.fillStyle='#e8e8e0';ctx.beginPath();ctx.arc(0,-4,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111';ctx.beginPath();ctx.arc(-3,-6,2,0,Math.PI*2);ctx.arc(3,-6,2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#cfcfc2';ctx.fillRect(-6,6,12,10)}
    else{ctx.fillStyle='#7ec850';ctx.beginPath();ctx.arc(0,0,c.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#0a3d14';ctx.beginPath();ctx.arc(-4,-2,2.4,0,Math.PI*2);ctx.arc(4,-2,2.4,0,Math.PI*2);ctx.fill()}
    ctx.restore()
   }
   /* FALLING ATOMBOMBE (Hugo #84): Schatten am Boden + Bombe fällt vom Himmel */
   for(const b of s.bombs){
    ctx.save();ctx.globalAlpha=.4;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(b.x,b.y,26,10,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;ctx.translate(b.x,b.py);
    ctx.fillStyle=b.kind==='heal'?'#2f8a3c':'#22252e';ctx.beginPath();ctx.ellipse(0,0,12,20,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=b.kind==='heal'?'#8cf838':'#ff8b28';ctx.fillRect(-12,-2,24,4);
    if(b.kind==='heal'){ctx.fillStyle='#c9ffb0';ctx.fillRect(-3,-14,6,28);ctx.fillRect(-10,-7,20,6)}
    ctx.restore()
   }
  });
 });
 ctx.globalAlpha=1;ctx.restore()
}
