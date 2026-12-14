import { state, healerUpgraded } from "./state.js?v=152";
import { createSlime } from "./bosses/slime.js?v=152";
import { splitSlimeGeneral, spawnSgRemains } from "./bosses/slimeGeneral.js?v=152";
const SG_TIERS_OF = { sgMinion: 1, sgBig: 2, sgHuge: 3, sgMega: 4 };
import { exhaustDragon } from "./bosses/dragon.js?v=152";
import { exhaustShadow } from "./bosses/shadow.js?v=152";
import { endGame, showGameMessage, onPlayerDead } from "./ui.js?v=152";
import { $ } from "./utils.js?v=152";
import { netClientDamage } from "./net.js?v=152";
import { damageSmallSnake } from "./bosses/snake.js?v=152";
import { damageMiniPlant } from "./bosses/plant.js?v=152"; /* Hugo #120: Healer-Companions greifen Mini-Schlangen/Mini-Pflanzen an */

export function createHealerSlimes(){
 /* HEALER-UPGRADE (Hugo #107/#109): nach SLIME-GENERAL-Sieg 4 statt 2 Schleime (auch ueber alten beaten-Save) */
 const n = healerUpgraded() ? 4 : 2;
 for(let i=0;i<n;i++){const a=i*(Math.PI*2/n)-Math.PI/2;state.companions.push({x:state.player.x+Math.cos(a)*60,y:state.player.y+Math.sin(a)*60,r:20,hp:Infinity,maxHp:Infinity,side:i%2===0?-1:1,attackCooldown:2,wobble:Math.random()*6.28,type:'healerCompanion'})}
}

/* Hugo #135: Healer-Companions greifen nur den gewählten Ziel-TYP an */
export function setHTargetType(t){ state.hTargetType = t || 'all' }
function hTypeOk(e){
 const t = state.hTargetType || 'all';
 if (t === 'all') return true;
 if (t === 'tower') return e.kind === 'inferno';
 return (e.type || '') === t
}

export function updateCompanions(dt){
 if(state.selected!=='healer'||state.companions.length===0)return;
 for(const comp of state.companions){
  comp.wobble+=dt*4;
  const targetX=state.player.x+Math.cos(state.player.angle+Math.PI/2)*comp.side*48-Math.cos(state.player.angle)*45;
  const targetY=state.player.y+Math.sin(state.player.angle+Math.PI/2)*comp.side*48-Math.sin(state.player.angle)*45;
  const dx=targetX-comp.x,dy=targetY-comp.y;
  comp.x+=dx*Math.min(1,dt*5.5);comp.y+=dy*Math.min(1,dt*5.5);
  comp.attackCooldown-=dt;if(comp.attackCooldown>0)continue;
  let target=null,dist=Infinity;
  for(const b of state.bosses){if(!b.alive||!hTypeOk(b)||(b.type==='dragon'&&b.mode!=='exhausted')||(b.type==='gunball'&&b.mode!=='vulnerable')||(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))||(b.type==='earthDragon'&&!b.earthVulnerable)||b.type==='snake')continue;const td=Math.hypot(b.x-comp.x,b.y-comp.y);if(td<dist){dist=td;target=b}}
  for(const t of state.infernoTowers){if(t.destroyed||!hTypeOk(t))continue;const td=Math.hypot(t.x-comp.x,t.y-comp.y);if(td<dist){dist=td;target=t}}
  /* Hugo #120: Mini-Schlangen + Mini-Pflanzen sind auch Ziele (z. B. Snake mit Haut aktiv) */
  for(const a of (state.smallSnakes||[])){if(a.destroyed||!hTypeOk(a))continue;const td=Math.hypot(a.x-comp.x,a.y-comp.y);if(td<dist){dist=td;target=a}}
  for(const m of (state.miniPlants||[])){if(!hTypeOk(m))continue;const td=Math.hypot(m.x-comp.x,m.y-comp.y);if(td<dist){dist=td;target=m}}
  if(target&&dist<650){
   /* HUGO-BUG #64b ("healer kann plant nicht killen, 0 HP aber noch am Leben"):
      PFLANZE + DIE HAUT fielen in damageTower — dort wird hp DIREKT abgezogen,
      ohne damageBoss: kein alive=false, kein Sieg, Plant stand mit 0 HP weiter
      da. ALLE Boss-Typen muessen ueber damageBoss laufen. */
   const bossLike = { dragon:1, slime:1, gunball:1, shadow:1, plant:1, snakeSkin:1 };
   if((state.smallSnakes||[]).includes(target))damageSmallSnake(target,10);
   else if((state.miniPlants||[]).includes(target))damageMiniPlant(target,10);
   else if(bossLike[target.type])damageBoss(target,10);else damageTower(target,10);
   state.effects.push({type:'companionHit',x:comp.x,y:comp.y,tx:target.x,ty:target.y,life:.22});comp.attackCooldown=2
  }else comp.attackCooldown=.25
 }
 /* Hugo #110: Healer-Schleime stehen NICHT mehr ineinander — Separation */
 const cs=state.companions;
 for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){
  const a=cs[i],b=cs[j];
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  if(d<a.r+b.r){const push=(a.r+b.r-d)/2;a.x-=dx/d*push;a.y-=dy/d*push;b.x+=dx/d*push;b.y+=dy/d*push}
 }
}

export function splitSlime(b){
 if(b.tier>=4)return;
 for(let i=0;i<2;i++){const a=Math.PI*i+Math.random()*.3;createSlime(b.x+Math.cos(a)*b.r*.65,b.y+Math.sin(a)*b.r*.65,b.tier+1)}
 if(b.duelTarget)for(const kid of state.bosses.slice(-2))kid.duelTarget=b.duelTarget;
 for(let i=0;i<30;i++)particle(b.x,b.y,'#55dfff',Math.random()*5+2);
 state.screenShake=8
}

let dummyTarget = null;
export function duelTargetOf(b){
 const t=b.duelTarget;
 if(t&&t.alive)return t;
 /* VS-TEAMS (Hugo #65): Ziel tot -> das naechste lebende FEIND-Ziel (nie das
    eigene Team). Sind alle Feinde weg, greift der alte Fallback (Spieler). */
 if(b.duelEnemies){const e=b.duelEnemies.find(q=>q.alive);if(e){b.duelTarget=e;return e}}
 if(state.notMe){
  if(!dummyTarget)dummyTarget={type:'dummy',r:60,hp:999999,maxHp:999999,alive:true,x:0,y:0};
  dummyTarget.x=state.arena.w/2;dummyTarget.y=state.arena.h/2;
  return dummyTarget
 }
 return state.player
}

export function particle(x,y,color,size){
 state.particles.push({x,y,vx:(Math.random()-.5)*240,vy:(Math.random()-.5)*240,life:.4+Math.random()*.6,max:.8,color,size})
}

/* HUGO #152: GLAS-SCHERBEN-BURST — scharfe, schnelle Splitter, die bei jedem
   Angriffs-Einschlag wegspritzen (vorher: viele Angriffe verpufften OHNE
   sichtbare Wirkung -> Hugo sah sie teilweise GAR NICHT). */
export function shatterBurst(x,y,color,n){
 const count=n||10;
 for(let i=0;i<count;i++){
  const a=Math.random()*Math.PI*2, sp=140+Math.random()*280;
  state.particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:.22+Math.random()*.4,max:.62,color,size:1.6+Math.random()*3.4})
 }
}

import { sfx } from "./audio.js?v=152";

export function damageBoss(b,amount,ignoreGuard){
 /* Hugo #132: Tuerme duerfen NIEMALS ueber damageBoss laufen — sonst 0 HP aber nie
    destroyed (unsterblicher Boss). Zentral an damageTower delegieren. */
 if(b&&b.kind==='inferno'&&!b.destroyed){damageTower(b,amount);return}
 if(!b.alive)return;
 if(b.hidden)return; /* DUNGEON (Hugo #84): verschwundener Boss ist nicht angreifbar */
 /* ONLINE CO-OP (Hugo #75): als CLIENT schickst du deinen Schaden an den
   HOST und wendest lokal NICHTS an — der Host ist die Wahrheit. */
 if(state.online&&state.online.role==='client'&&state.online.phase==='playing'){netClientDamage(amount);return}
 /* EARTH DRAGON (Hugo #70): solange seine 4 Tuerme stehen, nimmt er GAR NICHTS —
   auch nicht durch friendly fire (hartes Guard VOR ignoreGuard). */
 if(b.type==='earthDragon'&&!b.earthVulnerable)return;
 /* TANK BROTHERS: anfangs UNVERWUNDBAR — erst nach der Kombi (7s Waffen im Boden) treffbar */
 if((b.type==='tankAxe'||b.type==='tankHammer')&&b.invulnerable)return;
 /* SLIME-GENERAL (Hugo #104): SCHILDE blocken nur 2 ANGRIFFE (blocksLeft), dann
    sind sie kurz ANGRIFFBAR (Schild-Minion: shieldDown=3s; Stachelschild-Riese:
    nach 2 Blocks im Sprint prallt nichts mehr ab) — danach wieder 2 Blocks. */
 if(b.type==='sgMinion'&&b.weapon==='shield'&&b.shieldDown<=0&&b.blocksLeft>0){
  b.blocksLeft--;if(b.blocksLeft<=0)b.shieldDown=3;
  b.flash=.12;for(let i=0;i<6;i++)particle(b.x,b.y,'#9adfe8',3+Math.random()*3);sfx('bossHit');return
 }
 if(b.type==='sgHuge'&&b.weapon==='shield'&&b.sprinting&&b.blocksLeft>0){
  b.blocksLeft--;
  b.flash=.12;for(let i=0;i<8;i++)particle(b.x,b.y,'#cfeff5',3+Math.random()*4);sfx('bossHit');return
 }
 if(!ignoreGuard){
  if(b.type==='dragon'&&b.mode!=='exhausted')return;
  if(b.type==='gunball'&&b.mode!=='vulnerable')return;
  if(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))return;
  if(b.type==='snake')return;
  /* PLANT-SCHILD (Hugo #48, GEDREHT): DU musst 12 IHRER Angriffe ueberleben
     (Zaehler in plant.js) — erst dann ist sie 8 Sekunden lang angreifbar.
     Vorher und vergraben: sie nimmt GAR NICHTS. */
  if(b.type==='plant'&&b.burrowed)return; /* Plant IMMER angreifbar (Hugo #55) */
 }
 sfx('bossHit');
 /* EARTH DRAGON (Hugo #70): gruenes Rankenschild (120 HP) frisst den Schaden —
   und SOLANGE das Schild steht, heilt er sich 10 HP/s (Heilung in earthDragon.js) */
 if(b.type==='earthDragon'&&b.shield>0){
  b.shield-=amount*(state.dmgMultiplier||1);b.flash=.13;
  for(let i=0;i<4;i++)particle(b.x,b.y,'#7dff3f',3+Math.random()*3);
  if(b.shield<=0){b.shield=0;showGameMessage('SCHILD ZERBROCHEN \u2014 DER ERDDRACHE BLUTET!',1.4)}
  return
 }
 b.hp-=amount*(state.dmgMultiplier||1);b.flash=.13;
 for(let i=0;i<3;i++)particle(b.x,b.y,b.type==='dragon'?'#ffad55':b.type==='gunball'?'#c7a2ff':b.type==='earthDragon'?'#b98a4a':'#a7f7ff',3+Math.random()*3);
 if(b.hp<=0){
  b.hp=0;b.alive=false;state.kills++;
  if(b.type==='slime')splitSlime(b);
  /* SLIME-GENERAL (Hugo #104): Phase 1 stirbt -> 16 Minions; End-General zerfliesst
     von selbst (alive=false in slimeGeneral.js); Uebrige Stufen -> Ueberreste */
  if(b.type==='slimeGeneral'&&!b.final)splitSlimeGeneral(b);
  if(SG_TIERS_OF[b.type])spawnSgRemains(b.x,b.y,SG_TIERS_OF[b.type]);
  if(b.type==='snakeSkin'){const sn=state.bosses.find(s=>s.type==='snake'&&s.alive);if(sn)sn.skinRespawn=15;state.effects.push({type:'towerDestroy',x:b.x,y:b.y,life:1})}
  $('kills').textContent=state.kills+' besiegt'
 }
}

export function damageTower(t,amount){
 if(t.destroyed)return;
 /* ONLINE CO-OP (Hugo #75 + FIX #88): Client-Schaden an Tuermen geht an den
   HOST (der Host bleibt die Wahrheit, der Snapshot gleicht aus) — ABER der
   Schaden wird jetzt ZUSAETZLICH LOKAL angewendet (optimistisch). Vorher sah
   der Client seine Tuerme-Treffer GAR NICHT (HP fiel erst 0,12s spaeter bzw.
   nie, wenn das QoS0-Paket verloren ging) — "der andere kann den Tuermen kein
   Schaden machen". */
 if(state.online&&state.online.role==='client'&&state.online.phase==='playing')netClientDamage(amount,t.id);
 t.hp-=amount*(state.dmgMultiplier||1);
 for(let i=0;i<5;i++)particle(t.x,t.y,'#ff4d24',4+Math.random()*4);
 if(t.hp<=0||!Number.isFinite(t.hp)){t.hp=0;t.destroyed=true; /* Hugo #133: NaN-HP killt den Turm auch (nie unsterblich) */t.eyeOn=false;state.screenShake=10;/* TUTORIAL-TUERME (Hugo #89): violette Partikel statt orange */const tCol=t.violet?'#a855f7':'#ff632d';for(let i=0;i<30;i++)particle(t.x,t.y,tCol,Math.random()*8+2);state.effects.push({type:'towerDestroy',x:t.x,y:t.y,life:1,col:tCol});/* MORPH (Hugo #67): im Morph-Modus sind die Tuerme DEINE — morph.js meldet
   selbst, wenn der Gegner sie zerstoert hat (kein Exhaust/Verwundbar). */
if(state.infernoTowers.every(q=>q.destroyed)&&!state.morphKind){
if(state.bosses.some(b=>b.type==='dragon'&&b.alive))exhaustDragon();
if(state.bosses.some(b=>b.type==='shadow'&&b.alive))exhaustShadow();
/* EARTH DRAGON (Hugo #70): alle 4 Wurzel-Tuerme zerstoert → er ist VERWUNDBAR */
const eb=state.bosses.find(b=>b.type==='earthDragon'&&b.alive);
if(eb&&!eb.earthVulnerable){eb.earthVulnerable=true;showGameMessage('ALLE T\u00dcRME ZERST\u00d6RT \u2014 DER ERDDRACHE IST VERWUNDBAR!',2.4)}}}
}

export function damagePlayer(amount){
 if(state.invincible||state.peace||state.invuln>0||state.finished)return;
 if(state.brutal)amount*=1.5;
 /* ONLINE CO-OP (Hugo #75): HARD MODE = 1.5x mehr Schaden am Spieler. */
 if(state.hardMode)amount*=1.5;
 if(state.selected==='tank')amount*=.5;
 sfx('playerHit');
 state.player.hp-=amount;state.invuln=.65;state.screenShake=9;
 for(let i=0;i<12;i++)particle(state.player.x,state.player.y,'#ff725f',4);
 if(state.player.hp<=0){state.player.hp=0;onPlayerDead()}
}

export function updateVisualEffects(dt){
 for(const e of state.effects)e.life-=dt;
 state.effects=state.effects.filter(e=>e.life>0);
 for(const p of state.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.08,dt);p.vy*=Math.pow(.08,dt);p.life-=dt}
 state.particles=state.particles.filter(p=>p.life>0)
}
