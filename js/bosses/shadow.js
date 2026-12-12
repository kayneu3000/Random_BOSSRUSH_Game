import { state } from "../state.js?v=134";
import { MAP, SHADOW_HP, SHADOW_DIFF } from "../config.js?v=134";
import { damageBoss, damageTower, damagePlayer, duelTargetOf, particle } from "../entities.js?v=134";
import { showGameMessage, showTutorialPause } from "../ui.js?v=134";
import { createTowers } from "./dragon.js?v=134";

export function createShadow(x,y){
 /* Hugo #130: Schwierigkeit (LEICHTER/NORMAL/SCHWERER) — HP + Schaden + Turm-HP skalieren */
 const d=SHADOW_DIFF[state.shadowDiff]||SHADOW_DIFF.normal;
 state.bosses.push({id:++state.spawnId,type:'shadow',x,y,r:66,hp:d.hp,maxHp:d.hp,diff:d,alive:true,flash:0,wobble:0,mode:'stalking',phase:1,sprintTimer:0,sprintDx:0,sprintDy:0,fireCooldown:1.2*d.throwCdMul,throwTimer:0,vulnerTimer:0,attackCooldown:0,pauseTimer:0})
}

function shadowPhaseOf(b){
 if(b.hp<=b.maxHp*.3)return 3;
 if(b.hp<=b.maxHp*.6)return 2;
 return 1
}

export function exhaustShadow(){
 const sh=state.bosses.find(b=>b.type==='shadow'&&b.alive);
 if(!sh)return;
 sh.mode='vulnerable';sh.vulnerTimer=15;sh.sprintTimer=0;
 showGameMessage('ALLE T\u00dcRME ZERST\u00d6RT \u2014 15 SEKUNDEN ANGREIFEN!',2.6);
 for(let i=0;i<45;i++)particle(sh.x,sh.y,'#9d7bff',Math.random()*6+2)
}

function throwShurikens(b,count){
 const T=duelTargetOf(b);
 const dmg=(b.diff||SHADOW_DIFF.hard).dmg; /* Hugo #130: 3 (normal) / 2 (leichter) / 5 (schwerer) */
 count=Math.max(1,Math.round(count*((b.diff||SHADOW_DIFF.hard).throwCount))); /* weniger schiesst */
 const base=Math.atan2(T.y-b.y,T.x-b.x);
 for(let i=0;i<count;i++){
  const a=base+(Math.random()-.5)*.55;
  state.enemyProjectiles.push({x:b.x+Math.cos(a)*70,y:b.y+Math.sin(a)*70,vx:Math.cos(a)*430,vy:Math.sin(a)*430,r:9,life:4,damage:dmg,type:'shuriken',age:0})
 }
}

function spawnShadowTowers(){
 state.infernoTowers=state.infernoTowers.filter(t=>!t.destroyed);
 createTowers()
 /* TUTORIAL-TUERME (Hugo #89): violette Toene — der Schatten-Turm-Look
    passend zu seinen violetten Strahlen (Zeichnung in render.js drawSauronTower, t.violet) */
 ;for(const t of state.infernoTowers){t.violet=true;const shB=state.bosses.find(b=>b.type==='shadow'&&b.diff);const thp=((shB&&shB.diff)||SHADOW_DIFF.hard).towerHp;t.hp=thp;t.maxHp=thp} /* Hugo #130/#133: Tuerme haben weniger Leben beim Schatten — WICHTIG: towerHp steht auf b.diff, NICHT auf dem Boss (sonst hp=undefined -> NaN -> unkillbar!) */
}

function clampArena(b){
 b.x=Math.max(120,Math.min(MAP.w-120,b.x));b.y=Math.max(120,Math.min(MAP.h-120,b.y))
}

export function updateShadow(b,dt){
 b.wobble+=dt*3;b.flash=Math.max(0,b.flash-dt);
 b.fireCooldown=Math.max(0,b.fireCooldown-dt);b.attackCooldown=Math.max(0,b.attackCooldown-dt);b.pauseTimer=Math.max(0,b.pauseTimer-dt);
 const phase=shadowPhaseOf(b);
 if(phase!==b.phase){
  b.phase=phase;
  if(phase===2){b.mode='throwing';b.throwTimer=5;b.fireCooldown=.4*((b.diff||SHADOW_DIFF.hard).throwCdMul);showGameMessage('PHASE 2 \u2014 W\u00c4HREND ER WIRFT, IST ER UNVERWUNDBAR! DANACH 10 SEKUNDEN ANGREIFEN!',4)}
  else{b.mode='guarded';spawnShadowTowers();showGameMessage('PHASE 3 \u2014 ZERST\u00d6RE ALLE 4 T\u00dcRME! SOLANGE SIE STEHEN, IST ER UNVERWUNDBAR!',4)}
  /* TUTORIAL-PAUSE (Hugo #57): jede neue Phase stoppt das Spiel und wird
     in Zeilen + kleiner Skizze erklaert. Nur echtes Tutorial (kein Duel). */
  if(state.player&&!state.isAdmin){
   if(phase===2&&!b.tutP2){b.tutP2=1;showTutorialPause('TUTORIAL \u2014 PHASE 2',[
    'Der Schatten wirft jetzt eine Wurf-Font\u00e4ne aus Sternen!',
    'W\u00e4hrend er WIRFT, ist er UNVERWUNDBAR \u2014 lass deine Schl\u00e4ge weg!',
    'Sobald der Sternenregen vorbei ist: 10 Sekunden ANGREIFEN!',
    'Weiche den Sternen seitlich aus \u2014 Stick/WASD.'
   ],'throw')}
   else if(phase===3&&!b.tutP3){b.tutP3=1;showTutorialPause('TUTORIAL \u2014 PHASE 3',[
    'Vier SCHATTENT\u00dcRME erwachen und heilen seinen Schild.',
    'Zerst\u00f6re ALLE 4 T\u00fcrme \u2014 erst dann ist er verwundbar!',
    'Achtung: Die T\u00fcrme erwachen wieder, wenn du zu lange brauchst.'
   ],'towers')}
  }
 }
 const T=duelTargetOf(b);
 b.angle=Math.atan2(T.y-b.y,T.x-b.x);
 if(b.mode==='stalking'){
  const dx=T.x-b.x,dy=T.y-b.y,d=Math.hypot(dx,dy)||1;
  if(b.pauseTimer>0){
   b.x+=dx/d*60*dt;b.y+=dy/d*60*dt
  }else if(b.sprintTimer>0){
   b.sprintTimer-=dt;b.x+=b.sprintDx*540*dt;b.y+=b.sprintDy*540*dt;
   if(b.sprintTimer<=0)b.pauseTimer=2
  }else{
   b.x+=dx/d*135*dt;b.y+=dy/d*135*dt;
   if(Math.random()<dt*.28&&d>140){b.sprintDx=dx/d;b.sprintDy=dy/d;b.sprintTimer=1.05}
   else if(b.fireCooldown<=0&&d<640){throwShurikens(b,1);b.fireCooldown=2.4*((b.diff||SHADOW_DIFF.hard).throwCdMul);b.pauseTimer=2} /* Hugo #130: schiesst weniger oft */
  }
  clampArena(b)
 }else if(b.mode==='throwing'){
  b.throwTimer-=dt;
  if(b.fireCooldown<=0){throwShurikens(b,3);b.fireCooldown=.5*((b.diff||SHADOW_DIFF.hard).throwCdMul)} /* Hugo #130 */
  if(b.throwTimer<=0){b.mode='vulnerable';b.vulnerTimer=10;showGameMessage('VERWUNDBAR \u2014 10 SEKUNDEN ANGREIFEN!',2.2)}
  clampArena(b);
  return
 }else if(b.mode==='guarded'){
  const dx=T.x-b.x,dy=T.y-b.y,d=Math.hypot(dx,dy)||1;
  if(d>420){b.x+=dx/d*110*dt;b.y+=dy/d*110*dt}
  if(b.pauseTimer<=0&&b.fireCooldown<=0){throwShurikens(b,5);b.fireCooldown=.4;b.pauseTimer=2}
  clampArena(b);
  return
 }else if(b.mode==='vulnerable'){
  b.vulnerTimer-=dt;clampArena(b);
  if(b.vulnerTimer<=0){
   if(b.phase>=3){b.mode='guarded';spawnShadowTowers();showGameMessage('DIE SCHATTENT\u00dcRME ERWACHEN WIEDER',2)}
   else{b.mode='throwing';b.throwTimer=5;showGameMessage('WIEDERWURF \u2014 UNVERWUNDBAR!',1.8)}
  }
  return
 }
 const tr=T===state.player?state.player.r:T.r;
 if(Math.hypot(T.x-b.x,T.y-b.y)<tr+b.r*.7&&b.attackCooldown<=0){
  const dd=(b.diff||SHADOW_DIFF.hard);
  const dmg=b.sprintTimer>0?dd.dmg+1:dd.dmg; /* Hugo #130: 3/2/5 statt 5/7 */
  T===state.player?damagePlayer(dmg):damageTower(T,dmg); /* Hugo #131: Turm-Treffer MUESsen damageTower (sonst 0 HP aber nie destroyed -> unsterblich) */
  b.attackCooldown=1.2*dd.atkCdMul /* greift weniger an */
 }
}
