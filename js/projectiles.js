import { state } from "./state.js?v=156";
import { damageBoss, damagePlayer, damageTower, particle, shatterBurst } from "./entities.js?v=156";
import { damageGSlime, landGSlime } from "./general.js?v=156";
import { damageSmallSnake } from "./bosses/snake.js?v=156";
import { createMiniPlant, damageMiniPlant, plantSurviveHit } from "./bosses/plant.js?v=156";
import { ACID_POOL_LIFE, G_FLING } from "./config.js?v=156";
import { sfx } from "./audio.js?v=156";

/* HUGO #152: Farbe fuer Scherben-Bursts je Projektil-Typ */
function shardColor(p){
 const m={shard:'#dfe9ff',stone:'#cdbb9e',snake:'#7ee0c2',venom:'#8cf838',nexusBolt:'#c77dff',growth:'#a4e87b',boomerang:'#e0c7ff',sgBolt:'#3ecfd8',sgShot:'#3ecfd8',tankAxe:'#ffd9a0',tankHammer:'#ffd9a0',acid:'#c8f75a',seed:'#e7ffa3'};
 return m[p.type]||'#ffd9a0'
}

export function updatePlayerProjectiles(dt){
 for(const p of state.projectiles){
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)continue;
  if(!p.peer) for(const t of state.infernoTowers){if(!t.destroyed&&Math.hypot(p.x-t.x,p.y-t.y)<p.r+t.r){damageTower(t,p.damage);p.life=0;break}} /* Hugo #119: Peer-Projektile nur visuell */
  if(p.life<=0)continue;
  if(!p.peer) for(const a of state.smallSnakes){if(!a.destroyed&&Math.hypot(p.x-a.x,p.y-a.y)<p.r+a.r){damageSmallSnake(a,p.damage);p.life=0;break}}
  if(p.life<=0)continue;
  if(!p.peer) for(const a of state.miniPlants){if(Math.hypot(p.x-a.x,p.y-a.y)<p.r+a.r){damageMiniPlant(a,p.damage);p.life=0;break}} /* Minis toetbar (Hugo #49) */
  if(p.life<=0)continue;
  if(p.peer) continue; /* Hugo #119: Peer-Projektile machen keinen Schaden (nur visuell) */
  for(const b of state.bosses){if(!b.alive||(b.type==='dragon'&&b.mode!=='exhausted')||(b.type==='gunball'&&b.mode!=='vulnerable')||(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))||(b.type==='earthDragon'&&!b.earthVulnerable)||b.type==='snake')continue;
   if(Math.hypot(p.x-b.x,p.y-b.y)<p.r+b.r){
   /* GENERAL (Hugo #107): RAKETE — Explosion macht AoE-Schaden beim Aufprall */
   if(p.fling==='rocket'){
    for(const b2 of state.bosses){if(b2.alive&&Math.hypot(p.x-b2.x,p.y-b2.y)<G_FLING.rocket.aoe)damageBoss(b2,G_FLING.rocket.dmg)}
    for(let i=0;i<24;i++)particle(p.x,p.y,'#ff9c36',4+Math.random()*5);
    state.screenShake=10;sfx('gun');
    p.life=0;break
   }
   /* Hugo #111: Patrone trifft GEGNER -> Waffenschaden, Schleim wird dort wieder NORMAL */
   if(p.fling){ damageBoss(b,p.damage); landGSlime(p); p.life=0; break }
   damageBoss(b,p.damage);
   p.life=0;break}}
  /* Hugo #111: Patrone trifft WAND (Arena-Rand / Map-Walls) -> Schleim wird dort wieder normal */
  if(p.life>0&&p.fling&&!p.peer){
   const m=28;
   if(p.x<m||p.y<m||p.x>state.arena.w-m||p.y>state.arena.h-m){landGSlime(p);p.life=0}
   else for(const w of (state.mapWalls||[])){if(p.x>w.x&&p.x<w.x+w.w&&p.y>w.y&&p.y<w.y+w.h){landGSlime(p);p.life=0;break}}
  }
 }
 /* Hugo #115: Patrone prallt IN DER LUFT ab (Lebenszeit endet ohne Treffer) -> Schleim erscheint dort */
 state.projectiles=state.projectiles.filter(p=>{if(p.life<=0&&p.fling&&!p.landed&&!p.peer)landGSlime(p);return p.life>0})
}

function moveEnemyProjectile(p,dt){
 p.age=(p.age||0)+dt;
 if(p.type==='snake'){
  p.phase+=dt*5;p.vx+=Math.cos(p.phase)*180*dt;p.vy+=Math.sin(p.phase)*180*dt;
  const l=Math.hypot(p.vx,p.vy)||1;p.vx=p.vx/l*250;p.vy=p.vy/l*250
 }else if(p.type==='boomerang'){
  if(p.age>1.8){const b=state.bosses.find(q=>q.type==='gunball');if(b){const a=Math.atan2(b.y-p.y,b.x-p.x);p.vx+=Math.cos(a)*500*dt;p.vy+=Math.sin(a)*500*dt}}
 }else if(p.type==='growth'){p.r=Math.min(35,p.r+dt*4);p.vx*=1+dt*.08;p.vy*=1+dt*.08}
 else if(p.type==='teleport'&&p.age>1.2&&!p.teleported){p.x+=Math.cos(p.baseAngle+Math.PI/2)*100;p.y+=Math.sin(p.baseAngle+Math.PI/2)*100;p.teleported=true}
 else if(p.type==='splitter'&&p.age>1.5&&!p.split){
  p.split=true;
  /* HUGO #152: MEHR Glas-Scherben (8 -> 12) */
  for(let i=0;i<12;i++){const a=i*Math.PI/6;state.enemyProjectiles.push({x:p.x,y:p.y,vx:Math.cos(a)*310,vy:Math.sin(a)*310,r:8,life:3.5,damage:10,type:'shard',age:0})}
  p.life=0
 }else if(p.type==='time'){
  const factor=p.age<1.2?.38:p.age<2.2?1.7:1;
  p.x+=p.vx*factor*dt;p.y+=p.vy*factor*dt
 }else if(p.type==='blackhole'){
  const dx=p.x-state.player.x,dy=p.y-state.player.y,d=Math.hypot(dx,dy)||1;
  if(d<260){state.player.x+=dx/d*150*dt;state.player.y+=dy/d*150*dt}
  p.x+=p.vx*dt;p.y+=p.vy*dt
 }else if(p.type==='magnet'){
  const dx=state.player.x-p.x,dy=state.player.y-p.y,d=Math.hypot(dx,dy)||1;
  p.vx+=dx/d*70*dt;p.vy+=dy/d*70*dt;p.x+=p.vx*dt;p.y+=p.vy*dt
 }else if(p.type==='core'){
  if(p.age>2.5){p.r=Math.min(65,p.r+dt*24);p.vx*=1.02;p.vy*=1.02}
  p.x+=p.vx*dt;p.y+=p.vy*dt
 }else if(p.type==='sgBoomerang'){
  /* SLIME-GENERAL (Hugo #104/#114): grosser Bumerang — fliegt raus, kehrt zum Werfer
     zurueck; nahe am Werfer wird er AUFGEFANGEN (startet die Spezialattacke) */
  if(p.age>1.1&&p.owner&&p.owner.alive){
   const od=Math.hypot(p.owner.x-p.x,p.owner.y-p.y);
   if(od<52){p.life=0;if(!p.owner.caught)p.owner.caught=true}
   else{const a=Math.atan2(p.owner.y-p.y,p.owner.x-p.x);p.vx=Math.cos(a)*380;p.vy=Math.sin(a)*380}
  }
  p.x+=p.vx*dt;p.y+=p.vy*dt
 }else if(p.type==='tankAxe'||p.type==='tankHammer'){
  /* TANK BROTHERS: geworfene Waffe — Axt prallt 3x an den Waenden ab, dann steckt sie;
     Hammer fliegt auf Wand (Krater, Tank springt hin) oder durchs Fenster (Scherben). */
  if(p.stuck||p.caught){ p.life=0; if(p.owner&&p.owner.alive)p.owner.weaponOut=false; /* steckt/festgefangen: Waffe kommt zurueck */ }
  else{
   p.x+=p.vx*dt;p.y+=p.vy*dt;
   const m=30,W=state.arena.w,H=state.arena.h;
   if(p.type==='tankAxe'){
    if(p.x<m||p.y<m||p.x>W-m||p.y>H-m){
     if((p.bounces||0)<7){ /* Axt prallt 7x ab, bevor sie stecken bleibt */ if(p.x<m||p.x>W-m)p.vx=-p.vx; if(p.y<m||p.y>H-m)p.vy=-p.vy; p.bounces=(p.bounces||0)+1; try{sfx('hit')}catch(e){} }
     else{ p.stuck=true; p.damage=0; p.x=Math.max(m,Math.min(W-m,p.x)); p.y=Math.max(m,Math.min(H-m,p.y)); if(p.owner&&p.owner.alive)p.owner.axeStuck={x:p.x,y:p.y} }
    }
   }else if(p.type==='tankHammer'&&p.phase==='wall'){
    if(p.x<m||p.x>W-m||p.y<m||p.y>H-m){
     p.stuck=true; p.damage=0; p.x=Math.max(m,Math.min(W-m,p.x)); p.y=Math.max(m,Math.min(H-m,p.y));
     state.tankFX=state.tankFX||[];
     state.tankFX.push({kind:'crater',x:p.x,y:p.y,r:120,dmg:26,t:0,dur:.6,hitDone:false});
     for(let i=0;i<12;i++){const a=Math.random()*6.283;state.enemyProjectiles.push({x:p.x,y:p.y,vx:Math.cos(a)*380,vy:Math.sin(a)*380,r:8,life:1.8,damage:12,type:'stone',age:0})}
     state.screenShake=14;
     if(p.owner&&p.owner.alive)p.owner.axeStuck={x:p.x,y:p.y}
    }
   }else if(p.type==='tankHammer'&&(p.phase==='window'||p.phase==='out'||p.phase==='return')){
    if(p.phase==='window'){ p.x+=p.vx*dt; p.y+=p.vy*dt }
    const winX=p.side==='left'?42:W-42;
    if(!p.shattered&&((p.side==='left'&&p.x<winX+8)||(p.side==='right'&&p.x>winX-8)||p.y<m||p.y>H-m)){
     p.shattered=true;
     state.tankFX=state.tankFX||[];
     state.tankFX.push({kind:'window',side:p.side,t:0,dur:1.2});
     /* HUGO #152: MEHR Glas-Scherben (10 -> 24) */
     for(let i=0;i<24;i++){const wy=H*.35+Math.random()*H*.3;const a=(p.side==='left'?Math.PI:(0))+(Math.random()-.5)*1.6;state.enemyProjectiles.push({x:winX,y:wy,vx:Math.cos(a)*(420+Math.random()*320),vy:Math.sin(a)*(420+Math.random()*320)-80,r:5+Math.random()*4,life:2.4,damage:14,type:'shard',age:0})}
     try{sfx('glass')}catch(e){}
     p.phase='out'; p.outT=0; p.vx=p.vy=0; p.x=winX; p.y=H*.45
    }
    if(p.phase==='out'){
     p.outT+=dt;
     if(p.outT>.28){ /* kommt durchs GEGENUEBERLIEgende Fenster wieder rein — kein Hovern */
      p.phase='return'; const opp=p.side==='left'?'right':'left'; const ox=opp==='left'?42:W-42;
      state.tankFX.push({kind:'window',side:opp,t:0,dur:1.2});
      /* HUGO #152: MEHR Glas-Scherben (10 -> 24) */
      for(let i=0;i<24;i++){const wy=H*.35+Math.random()*H*.3;const a=(opp==='left'?Math.PI:0)+(Math.random()-.5)*1.6;state.enemyProjectiles.push({x:ox,y:wy,vx:Math.cos(a)*(420+Math.random()*320),vy:Math.sin(a)*(420+Math.random()*320)-80,r:5+Math.random()*4,life:2.4,damage:14,type:'shard',age:0})}
      try{sfx('glass')}catch(e){}
      p.x=ox; p.y=H*.45;
      if(p.owner&&p.owner.alive){const a=Math.atan2(p.owner.y-p.y,p.owner.x-p.x);p.vx=Math.cos(a)*1000;p.vy=Math.sin(a)*1000}
     }
    }
    if(p.phase==='return'&&p.owner&&p.owner.alive&&Math.hypot(p.owner.x-p.x,p.owner.y-p.y)<p.owner.r+p.r+8){ p.caught=true; p.life=0; p.owner.weaponOut=false }
   }
  }
 }else{p.x+=p.vx*dt;p.y+=p.vy*dt}
 if(p.type==='mirror'&&p.age>1.4&&!p.mirrored){p.mirrored=true;p.vy=-p.vy}
 if(p.type==='planetMoon'&&p.orbitParent&&p.orbitParent.life>0){
  p.x=p.orbitParent.x+Math.cos(p.orbit+p.age*4)*36;p.y=p.orbitParent.y+Math.sin(p.orbit+p.age*4)*36
 }
}

export function updateEnemyProjectiles(dt){
 for(const p of state.enemyProjectiles){
  if(p.type==='fireball'||!p.type){p.x+=p.vx*dt;p.y+=p.vy*dt}
  else moveEnemyProjectile(p,dt);
  /* HUGO-BUG-FIX #48: moveEnemyProjectile hat die Lebenszeit NIE runtergezahlt
     — deshalb flogen Ranken/Saeure UNENDLICH weit und wurden nie zu Pfuetzen! */
  p.life-=dt;
  /* PLANT (Hugo #47): Saeure und Samen machen KEINEN direkten Kontakt-Schaden —
     sie fliegen durch, bis sie landen: Saeure wird zur Pfuetze, Samen zur
     Mini-Fresspflanze. */
  if(p.life>0&&p.damage>0&&Math.hypot(p.x-state.player.x,p.y-state.player.y)<p.r+state.player.r){
   if(p.plant){const pb=state.bosses.find(q=>q.alive&&q.type==='plant');if(pb)plantSurviveHit(pb)} /* ihre Attacke ueberlebt = zaehlt */
   /* HUGO #152: SCHERBEN-BURST beim Treffer — der Angriff ist jetzt klar sichtbar */
   shatterBurst(p.x,p.y,shardColor(p),14);
   damagePlayer(p.damage);p.life=0; if((p.type==='tankAxe'||p.type==='tankHammer')&&p.owner&&p.owner.alive){p.owner.weaponOut=false; p.caught=true} /* Waffe trifft Spieler: weg + zurueck in die Hand */
  }
  /* GENERAL (Hugo #107): eigene Schleime koennen sterben — gegnerische Projektile treffen sie */
  if(p.life>0&&p.damage>0){
   for(const g of (state.gSlimes||[])){if(g.alive&&Math.hypot(p.x-g.x,p.y-g.y)<p.r+g.r){damageGSlime(g,p.damage);p.life=0;break}}
  }
  if(p.life>0&&state.friendlyFire&&(p.age||0)>.35&&p.damage>0){
   for(const b of state.bosses){if(!b.alive)continue;if(Math.hypot(p.x-b.x,p.y-b.y)<p.r+b.r){damageBoss(b,p.damage,true);p.life=0;break}}
  }
  if(p.life<=0){
   /* Hugo #48: Ranken/Saeure LANDEN und bleiben als Pfuetze liegen
      (Ranken-Pfuetzen kleiner, Saeure-Spuck-Pfuetzen groesser) */
   if(p.pool){state.acidPools.push({x:p.x,y:p.y,r:p.poolR||34,life:p.poolLife||ACID_POOL_LIFE,tick:0,dmg:p.poolDmg||9,tickRate:p.poolTickRate||.55});sfx('acid')}
   else if(p.mini){createMiniPlant(p.x,p.y)}
   /* HUGO #152: jeder verpuffende Angriff macht jetzt einen sichtbaren
      SCHERBEN-EINSCHLAG (vorher verpufften viele Angriffe lautlos+sichtlos) */
   else if(p.damage>0&&p.type!=='fireball')shatterBurst(p.x,p.y,shardColor(p),9)
  }
 }
 state.enemyProjectiles=state.enemyProjectiles.filter(p=>p.life>0)
}

export function updateFireTrails(dt){
 for(const f of state.fireTrails){f.life-=dt;f.cooldown-=dt;if(Math.hypot(state.player.x-f.x,state.player.y-f.y)<f.r+state.player.r&&f.cooldown<=0){damagePlayer(f.damage);f.cooldown=.6}}
 state.fireTrails=state.fireTrails.filter(f=>f.life>0)
}
