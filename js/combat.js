import { state } from "./state.js?v=152";
import { classes, MAP } from "./config.js?v=152";
import { damageBoss, damageTower, damagePlayer, particle } from "./entities.js?v=152";
import { damageSmallSnake } from "./bosses/snake.js?v=152";
import { damageMiniPlant } from "./bosses/plant.js?v=152";
import { getInput } from "./input.js?v=152";
import { showGameMessage } from "./ui.js?v=152";
import { sfx } from "./audio.js?v=152";
import { pointSegmentDistance, rayMapLength } from "./utils.js?v=152";
import { morphAttack } from "./morph.js?v=152";
import { flingGSlime } from "./general.js?v=152";
import { sendFx } from "./net.js?v=152"; /* Hugo #119: eigene Angriffe an den Mitspieler melden */

function pickRangedTarget(){
 let target=null,dist=Infinity,isSnakeFood=false,isMini=false;
 for(const a of state.smallSnakes){if(a.destroyed)continue;const d=Math.hypot(a.x-state.player.x,a.y-state.player.y);if(d<dist){dist=d;target=a;isSnakeFood=true;isMini=false}}
 for(const a of state.miniPlants){const d=Math.hypot(a.x-state.player.x,a.y-state.player.y);if(d<dist){dist=d;target=a;isSnakeFood=false;isMini=true}} /* Minis sind toetbar (Hugo #49) */
 for(const t of state.infernoTowers){if(t.destroyed)continue;const d=Math.hypot(t.x-state.player.x,t.y-state.player.y);if(d<dist){dist=d;target=t;isSnakeFood=false;isMini=false}}
 for(const b of state.bosses){if(!b.alive||(b.type==='dragon'&&b.mode!=='exhausted')||(b.type==='gunball'&&b.mode!=='vulnerable')||(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))||(b.type==='earthDragon'&&!b.earthVulnerable)||b.type==='snake')continue;const d=Math.hypot(b.x-state.player.x,b.y-state.player.y);if(d<dist){dist=d;target=b;isSnakeFood=false;isMini=false}}
 return { target, isSnakeFood, isMini }
}

/* PEITSCHE (Hugo): schmaler Korridor vor dem Spieler — trifft nur, was in der Linie liegt */
const WHIP_DIFF=.34;
function inWhipLine(x,y,maxD){
 const dx=x-state.player.x,dy=y-state.player.y,d=Math.hypot(dx,dy);
 if(!(d<=maxD))return false;
 const a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-state.player.angle),Math.cos(a-state.player.angle));
 return Math.abs(diff)<=WHIP_DIFF
}

function pickMeleeTarget(c){
 let target=null,dist=Infinity,isTower=true,isSnakeFood=false,isMini=false;
 for(const a of state.smallSnakes){
  if(a.destroyed)continue;
  const dx=a.x-state.player.x,dy=a.y-state.player.y,d=Math.hypot(dx,dy),ang=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(ang-state.player.angle),Math.cos(ang-state.player.angle));
  if(Math.abs(diff)>.85||d>c.range+a.r)continue;if(d<dist){dist=d;target=a;isTower=false;isSnakeFood=true;isMini=false}
 }
 for(const a of state.miniPlants){ /* Minis sind toetbar (Hugo #49) */
  const dx=a.x-state.player.x,dy=a.y-state.player.y,d=Math.hypot(dx,dy),ang=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(ang-state.player.angle),Math.cos(ang-state.player.angle));
  if(Math.abs(diff)>.85||d>c.range+a.r)continue;if(d<dist){dist=d;target=a;isTower=false;isSnakeFood=false;isMini=true}
 }
 for(const t of state.infernoTowers){
  if(t.destroyed)continue;
  const dx=t.x-state.player.x,dy=t.y-state.player.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-state.player.angle),Math.cos(a-state.player.angle));
  if(Math.abs(diff)>.85||d>c.range+t.r)continue;if(d<dist){dist=d;target=t;isTower=true;isSnakeFood=false;isMini=false}
 }
 for(const b of state.bosses){
  if(!b.alive||(b.type==='dragon'&&b.mode!=='exhausted')||(b.type==='gunball'&&b.mode!=='vulnerable')||(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))||(b.type==='earthDragon'&&!b.earthVulnerable)||b.type==='snake')continue;
  const dx=b.x-state.player.x,dy=b.y-state.player.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-state.player.angle),Math.cos(a-state.player.angle));
  if(Math.abs(diff)>.85||d>c.range+b.r)continue;if(d<dist){dist=d;target=b;isTower=false;isSnakeFood=false;isMini=false}
 }
 return { target, isTower, isSnakeFood, isMini }
}

function shootGunner(){
 if(state.gunnerReload>0||state.gunnerAmmo<=0||state.gunnerShotTimer>0)return;
 const a=state.player.angle;
 sfx('gun');
 state.projectiles.push({x:state.player.x+Math.cos(a)*25,y:state.player.y+Math.sin(a)*25,vx:Math.cos(a)*950,vy:Math.sin(a)*950,life:1.2,damage:40,r:7,gunner:true});
 state.effects.push({type:'weapon',x:state.player.x,y:state.player.y,angle:a,life:.22,weapon:'gun'});
 state.gunnerAmmo--;state.gunnerShotTimer=.2;
 if(state.gunnerAmmo<=0){state.gunnerAmmo=0;state.gunnerReload=5;showGameMessage('GUNNER — NACHLADEN!')}
}

export function attack(){
 /* Hugo #119: Wrapper — nach dem Angriff FX an den Mitspieler senden (Schuss/Schwung/Strahl) */
 const p0=state.projectiles.length, e0=state.effects.length, beam0=state.emberBeamTimer;
 attackInner();
 if(!(state.online.active&&state.online.roomId&&state.online.phase==='playing'))return;
 if(state.projectiles.length>p0){const p=state.projectiles[state.projectiles.length-1];if(!p.peer)sendFx({k:'shot',x:Math.round(p.x),y:Math.round(p.y),vx:Math.round(p.vx||0),vy:Math.round(p.vy||0),r:Math.round(p.r||6),fling:p.fling||null})}
 else if(state.selected==='ember'&&state.emberBeamTimer>0&&beam0<=0)sendFx({k:'beam',a:+state.player.angle.toFixed(2),x:Math.round(state.player.x),y:Math.round(state.player.y)});
 else if(state.effects.length>e0)sendFx({k:'swing',a:+state.player.angle.toFixed(2),x:Math.round(state.player.x),y:Math.round(state.player.y)})
}
function attackInner(){
 if(!state.gameRunning||state.paused||state.finished)return;
 /* EARTH DRAGON (Hugo #70): eingefroren (Wurzel/Stomp) → KEIN Angriff moeglich */
 if(state.frozenT>0)return;
 /* MORPH (Hugo #67): als Boss ist der Attack-Button deine Boss-Grundattacke */
 if(state.morphKind){morphAttack();return}
 /* FIX #98: c HIER deklarieren — der WURZELBAENDIGER-Zweig benutzt c bereits,
    vorher stand die Deklaration erst nach den Spezial-Zweigen -> TDZ-Crash
    ("Cannot access 'c' before initialization", Hugos Screenshot IMG_3903) */
 const c=classes[state.selected];
 if(state.selected==='ember'){
  if(state.emberBeamTimer>0||state.emberCooldown>0)return;
  state.emberBeamTimer=5;state.emberTick=.3;state.emberBeamAngle=state.player.angle;showGameMessage('EMBER — FEUERSTRAHL!');return
 }
 if(state.selected==='healer')return;
 if(state.selected==='gunner'){shootGunner();return}
 /* GENERAL (Hugo #107/#137): Angriff = eigenen Schleim schleudern — MIT Cooldown (Katapult: 0s CD + 0 Schaden) */
 if(state.selected==='general'){ if(state.attackTimer>0)return; state.attackTimer = flingGSlime(state.gFlingWeapon) || 0; return }
 if(state.selected==='rootbinder'){
  /* WURZELBAENDIGER (Hugo #97): EXAKT die STAMPFER-Attacke des Erddrachen —
     eine Wurzel spriesst am Boss als WURZEL-BAUM aus (teilt sich in 2, mal 3).
     Sie macht 100 Schaden UND verlangsamt den BOSS (Bewegung + Angriffs-
     Cooldown, 4s). Holzstab-Hintergrund: die Wurzel kommt aus dem Stab. */
  /* FIX #98 (Teil 2): der Zweig kehrte frueher VOR der Cooldown-Setzung zurueck
     — der 4s-Cooldown wurde NIE gesetzt (Endlos-Spam). Jetzt wie bei allen
     anderen Klassen: check + set. */
  if(state.attackTimer>0)return;
  /* Hugo #102: KEIN Auto-Ziel mehr — die Wurzel spriesst WIRKLICH NUR in die
     Richtung, in die der Spieler GUCKT (state.player.angle). Und Hugo #101:
     "ich kann mit der neuen klasse, den tuermen kein schaden machen" — das
     Auto-Ziel hatte fast nie den Turm gewaehlt, wenn ein anderer Gegner
     naeher war. Jetzt trifft die Wurzel einfach DAS, was sie beruehrt
     (Turm, kleine Schlange, Mini-Pflanze oder Boss — das naechste zuerst,
     nur EIN Gegner pro Angriff; siehe updateEarthFX playerCast). */
  state.player.weaponAngle=state.player.angle;
  const tx=state.player.x+Math.cos(state.player.angle)*95;
  const ty=state.player.y+Math.sin(state.player.angle)*95;
  sfx('sling');
  state.earthFX.push({kind:'stomp',x:tx,y:ty,a:state.player.angle,L:620,warn:.9,active:2.2,t:0,hitT:0,playerCast:true,dmg:c.damage});
  state.effects.push({type:'weapon',x:state.player.x,y:state.player.y,angle:state.player.angle,life:.22,weapon:'staff'});
  state.attackTimer=state.cooldownOverride>0?state.cooldownOverride:c.cool;
  showGameMessage('WURZEL-BAUM!',.8);
  return
 }
 if(state.attackTimer>0)return;
 state.attackTimer=state.cooldownOverride>0?state.cooldownOverride:c.cool;
 sfx(c.line?'whip':'slash');
 if(state.selected==='archer'){
  const { target, isSnakeFood }=pickRangedTarget();
  if(!target)return;
  const a=Math.atan2(target.y-state.player.y,target.x-state.player.x);state.player.angle=a;state.player.weaponAngle=a;
  sfx('bow');
  state.projectiles.push({x:state.player.x+Math.cos(a)*25,y:state.player.y+Math.sin(a)*25,vx:Math.cos(a)*760,vy:Math.sin(a)*760,life:.9,damage:c.damage,r:6});
  state.effects.push({type:'weapon',x:state.player.x,y:state.player.y,angle:a,life:.22,weapon:'bow'});return
 }
 if(c.line){
  /* PEITSCHE: trifft ALLES im Linien-Korridor (kleine Schlangen, Tuerme, Bosse) */
  state.effects.push({type:'slash',x:state.player.x,y:state.player.y,angle:state.player.angle,life:.2,r:c.range,weapon:'whip'});
  const hits=[];
  for(const a of state.smallSnakes){if(!a.destroyed&&inWhipLine(a.x,a.y,c.range+a.r))hits.push({t:a,k:'food'})}
  for(const a of state.miniPlants){if(inWhipLine(a.x,a.y,c.range+a.r))hits.push({t:a,k:'mini'})}
  for(const t of state.infernoTowers){if(!t.destroyed&&inWhipLine(t.x,t.y,c.range+t.r))hits.push({t,k:'tower'})}
  for(const b of state.bosses){if(!b.alive||(b.type==='dragon'&&b.mode!=='exhausted')||(b.type==='gunball'&&b.mode!=='vulnerable')||(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))||(b.type==='earthDragon'&&!b.earthVulnerable)||b.type==='snake')continue;if(inWhipLine(b.x,b.y,c.range+b.r))hits.push({t:b,k:'boss'})}
  for(const h of hits){if(h.k==='food')damageSmallSnake(h.t,c.damage);else if(h.k==='mini')damageMiniPlant(h.t,c.damage);else if(h.k==='tower')damageTower(h.t,c.damage);else damageBoss(h.t,c.damage)}
  return
 }
 if(c.pull){
  /* SAUGER (Hugo #47): die Fresspflanze in der Hand SAUGT den Gegner an.
     - Statue/Wurzel-Boss (z.B. PFLANZE, kann sich nicht bewegen): nur Schaden.
     - Beweglicher Gegner: wird angezogen — bei Beruehrung ist er kurz
       kampfunfaehig (kein Schaden von ihm) UND nimmt selbst Schaden, dann
       wird er nach hinten geschleudert und nimmt NOCHMAL Schaden. 2s Cooldown. */
  const pullPick = pickMeleeTarget(c);
  state.effects.push({type:'slash',x:state.player.x,y:state.player.y,angle:state.player.angle,life:.2,r:c.range,weapon:'sauger'});
  if(!pullPick.target)return;
  if(pullPick.isMini){damageMiniPlant(pullPick.target,c.damage);return}
  if(pullPick.isSnakeFood){
   /* SAUGER-BUG (Hugo #68): kleine Schlangen bekamen nur Schaden und wurden
      NIE angesaugt/geschleudert ("kann sauger die kleinen schlangen NICHT
      schleudern"). Jetzt: derselbe Ansaug-Griff wie bei Bossen. */
   pullPick.target.saugerPull={t:.55};sfx('tongue');
   showGameMessage('ANGESAUGT!',.9);
   return
  }
  if(pullPick.isTower){damageTower(pullPick.target,c.damage);return}
  const b=pullPick.target;
  if(b.type==='plant'||b.saugerPull||(b.invulnerable&&(b.type==='tankAxe'||b.type==='tankHammer'))){damageBoss(b,c.damage);return} /* unbeweglich ODER unverwundbare Tanks: nur Schaden, kein Ansaugen/Schleudern */
  b.saugerPull={t:.55};sfx('tongue');
  showGameMessage('ANGESAUGT!',.9);
  return
 }
 const { target, isTower, isSnakeFood, isMini } = pickMeleeTarget(c);
 state.effects.push({type:'slash',x:state.player.x,y:state.player.y,angle:state.player.angle,life:.2,r:c.range,weapon:state.selected});
 if(target){if(isSnakeFood)damageSmallSnake(target,c.damage);else if(isMini)damageMiniPlant(target,c.damage);else if(isTower)damageTower(target,c.damage);else damageBoss(target,c.damage)}
}

/* SAUGER-ANZIEHEN (Hugo #47, NEU #49): markierte Gegner werden zur Spielerin
   gezogen — mit SICHTBAREN SAUG-WIND-WELLEN. Bei Beruehrung: die Fresspflanze
   BEISST sichtbar zu (Stun + Schaden), dann wird der Gegner NICHT mehr
   teleportiert, sondern mit echter WUCHT weit weg geschleudert — und schlaegt
   beim Aufprall einen KRATER in den Boden. */
export function updatePulls(dt){
 const p=state.player;
 for(const b of state.bosses){
  if(!b.alive||!b.saugerPull)continue;
  b.saugerPull.t-=dt;
  const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy)||1;
  if(d<b.r+p.r+6){
   delete b.saugerPull;
   b.stunTimer=1.2; /* kurz keinen Schaden machen */
   damageBoss(b,45);sfx('bite'); /* MEHR SCHADEN (Hugo #49) */
   /* AUSGESTRECKTER HALS + BISS (Hugo #56): die Hand-Pflanze streckt ihren
      Hals zum Gegner, der Kopf schnappt an IHMER Position zu */
   state.effects.push({type:'saugerBite',x:b.x,y:b.y,sx:p.x+Math.cos(p.angle)*38,sy:p.y+Math.sin(p.angle)*38,life:.55});
   /* SCHLEUDERN: KEIN Teleport, echte Wucht — und HINTER SICH (Hugo #50):
      Richtung entgegen der eigenen Blickrichtung (Wurf ueber die Schulter) */
   const fa=p.angle,FLING=1500;
   b.kbx=-Math.cos(fa)*FLING;b.kby=-Math.sin(fa)*FLING;b.flinging=true;
   b.flingV0=Math.hypot(b.kbx,b.kby);b.arcLift=0; /* BOGEN-Flug (Hugo #56) */
   damageBoss(b,30);state.screenShake=12; /* Schleudern + nochmal Schaden */
   showGameMessage('WEGMITDIR!',1);
   continue
  }
  if(b.saugerPull&&b.saugerPull.t<=0){delete b.saugerPull;continue}
  /* ANZIEHEN: 430 px/s Richtung Spieler */
  const sp=430*dt;
  b.x+=dx/d*sp;b.y+=dy/d*sp;
  /* SICHTBARE SAUG-WIND-WELLEN (Hugo #49, dichter #56): Luft wirbelt
     vom Gegner zur Pflanze — Spiral-Wind um ihn UND entlang der Linie */
  if(Math.random()<.95){
   const u=.1+Math.random()*.8;
   state.effects.push({type:'suckWind',x:b.x+dx*u+(Math.random()-.5)*30,y:b.y+dy*u+(Math.random()-.5)*30,life:.32})
  }
  if(Math.random()<.6){
   const wa=Math.atan2(dy,dx)+Math.random()*6.28,wr=b.r+8+Math.random()*26;
   state.effects.push({type:'suckSpiral',x:b.x+Math.cos(wa)*wr,y:b.y+Math.sin(wa)*wr,life:.4,max:.4})
  }
 }
 /* SAUGER-BUG (Hugo #68): kleine Schlangen — leichtere Version des Griffs:
   anziehen, BISS (45 Schaden), dann hinter dich schleudern (updateCraters
   fliegt sie im Bogen; im Flug gegen einen Boss = Einschlags-Schaden). */
 for(const a of state.smallSnakes){
  if(a.destroyed||!a.saugerPull)continue;
  a.saugerPull.t-=dt;
  const dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy)||1;
  if(d<a.r+p.r+8){
   delete a.saugerPull;
   damageSmallSnake(a,45);sfx('bite');
   state.effects.push({type:'saugerBite',x:a.x,y:a.y,sx:p.x+Math.cos(p.angle)*30,sy:p.y+Math.sin(p.angle)*30,life:.55});
   const fa=p.angle,FLING=1500;
   a.kbx=-Math.cos(fa)*FLING;a.kby=-Math.sin(fa)*FLING;a.flinging=true;a.flingV0=FLING;a.arcLift=0;
   showGameMessage('WEGMITDIR!',1);
   continue
  }
  if(a.saugerPull.t<=0){delete a.saugerPull;continue}
  const sp=430*dt;
  a.x+=dx/d*sp;a.y+=dy/d*sp;
  if(Math.random()<.8)state.effects.push({type:'suckWind',x:a.x+dx*.5,y:a.y+dy*.5,life:.32})
 }
}

/* SCHLEUDER-FLUG (Hugo #49): der Boss rutscht mit Reibung weit weg und
   schlaegt beim Stillstand einen KRATER in den Boden. */
export function updateCraters(dt){
 for(const b of state.bosses){
  if(!b.flinging)continue;
  b.x+=b.kbx*dt;b.y+=b.kby*dt;
  const dec=Math.max(0,1-2.4*dt);b.kbx*=dec;b.kby*=dec;
  b.x=Math.max(60,Math.min(MAP.w-60,b.x));b.y=Math.max(60,Math.min(MAP.h-60,b.y));
  /* BOGEN-Flug (Hugo #56): er steigt in einem Bogen — arcLift hebt den KOERPER
     beim Zeichnen an, der SCHATTEN am Boden wird groesser und dann wieder kleiner */
  const v=Math.hypot(b.kbx,b.kby),k=Math.max(0,Math.min(1,1-v/(b.flingV0||1)));
  b.arcLift=Math.sin(Math.PI*k)*90;
  if(Math.random()<.5){const wa=Math.random()*6.28,wr=b.r*(1-k*.4);state.effects.push({type:'suckSpiral',x:b.x+Math.cos(wa)*wr,y:b.y+Math.sin(wa)*wr+b.arcLift,life:.3,max:.3})} /* Wind wirbelt im Flug mit */
  if(v<60){
   b.flinging=false;b.kbx=0;b.kby=0;b.arcLift=0;
   state.craters.push({x:b.x,y:b.y+b.r*.35,r:b.r*1.2,life:20,max:20});
   state.screenShake=14;sfx('scream');
   state.effects.push({type:'crashImpact',x:b.x,y:b.y+b.r*.3,r:b.r,life:.55,max:.55}) /* EINSCHLAG! */
   b.stunTimer=Math.max(b.stunTimer||0,.9);b.flash=.25; /* er liegt kurz betaeubt im Krater */
   for(let q=0;q<26;q++)particle(b.x+(Math.random()-.5)*b.r*2.4,b.y+(Math.random()-.5)*b.r*1.6,'#b9a58a',3+Math.random()*5)
   for(let q=0;q<10;q++)particle(b.x+(Math.random()-.5)*b.r,b.y+(Math.random()-.5)*b.r,'#e8d8b8',2+Math.random()*3)
  }
 }
 /* SAUGER-BUG (Hugo #68): geschleuderte kleine Schlangen fliegen im Bogen,
    kratern (klein) beim Einschlag — und wer im Flug einen Boss trifft, macht
    Einschlags-Schaden. */
 for(const a of state.smallSnakes){
  if(a.destroyed||!a.flinging)continue;
  a.x+=a.kbx*dt;a.y+=a.kby*dt;
  const dec=Math.max(0,1-2.4*dt);a.kbx*=dec;a.kby*=dec;
  a.x=Math.max(40,Math.min(MAP.w-40,a.x));a.y=Math.max(40,Math.min(MAP.h-40,a.y));
  const v=Math.hypot(a.kbx,a.kby),k=Math.max(0,Math.min(1,1-v/(a.flingV0||1)));
  a.arcLift=Math.sin(Math.PI*k)*60;
  for(const b of state.bosses){
   if(!b.alive)continue;
   if(Math.hypot(b.x-a.x,b.y-a.y)<b.r*.8+a.r){damageBoss(b,15);a.destroyed=true;a.flinging=false;for(let q=0;q<14;q++)particle(a.x,a.y,'#9be15d',3+Math.random()*3);break}
  }
  if(a.destroyed)continue;
  if(v<60){
   a.flinging=false;a.kbx=0;a.kby=0;a.arcLift=0;
   state.craters.push({x:a.x,y:a.y+a.r*.35,r:a.r*1.2,life:20,max:20});
   state.effects.push({type:'crashImpact',x:a.x,y:a.y+a.r*.3,r:a.r,life:.55,max:.55});
   for(let q=0;q<8;q++)particle(a.x,a.y,'#b9a58a',2+Math.random()*3)
  }
 }
 for(let i=state.craters.length-1;i>=0;i--){state.craters[i].life-=dt;if(state.craters[i].life<=0)state.craters.splice(i,1)}
}

export function dash(){
 if(!state.gameRunning||state.paused||state.finished||state.dashTimer>0)return;
 /* EARTH DRAGON (Hugo #70): eingefroren → KEIN Dash moeglich */
 if(state.frozenT>0)return;
 sfx('dash');
 let v=getInput(),x=v.x,y=v.y;if(Math.hypot(x,y)<.1){x=Math.cos(state.player.angle);y=Math.sin(state.player.angle)}
 const l=Math.hypot(x,y)||1;state.player.dashX=x/l;state.player.dashY=y/l;state.dashDuration=.22;state.dashTimer=1.15;state.invuln=.3
}

export function updateEmber(dt){
 if(state.emberBeamTimer>0){
  state.emberBeamTimer-=dt;state.emberBeamAngle=state.player.angle;state.emberTick-=dt;
  if(state.emberTick<=0){
   state.emberTick+=.3;const length=rayMapLength(state.player.x,state.player.y,state.emberBeamAngle),ex=state.player.x+Math.cos(state.emberBeamAngle)*length,ey=state.player.y+Math.sin(state.emberBeamAngle)*length;
   for(const t of state.infernoTowers){if(!t.destroyed&&pointSegmentDistance(t.x,t.y,state.player.x,state.player.y,ex,ey)<t.r+22)damageTower(t,20)}
   for(const a of state.smallSnakes){if(!a.destroyed&&pointSegmentDistance(a.x,a.y,state.player.x,state.player.y,ex,ey)<a.r+22)damageSmallSnake(a,20)}
   for(const a of state.miniPlants){if(pointSegmentDistance(a.x,a.y,state.player.x,state.player.y,ex,ey)<a.r+22)damageMiniPlant(a,20)} /* Minis toetbar (Hugo #49) */
   for(const b of state.bosses){if(!b.alive)continue;if(b.type==='dragon'&&b.mode!=='exhausted')continue;if(b.type==='gunball'&&b.mode!=='vulnerable')continue;if(b.type==='shadow'&&(b.mode==='throwing'||b.mode==='guarded'))continue;if(b.type==='earthDragon'&&!b.earthVulnerable)continue;if(b.type==='snake')continue;if(pointSegmentDistance(b.x,b.y,state.player.x,state.player.y,ex,ey)<b.r+25)damageBoss(b,20)}
   for(let i=0;i<7;i++){const distance=Math.random()*Math.min(length,500),px=state.player.x+Math.cos(state.emberBeamAngle)*distance,py=state.player.y+Math.sin(state.emberBeamAngle)*distance;particle(px,py,Math.random()<.5?'#ffb52e':'#ff4b12',3+Math.random()*6)}
  }
  if(state.emberBeamTimer<=0){state.emberBeamTimer=0;state.emberCooldown=4;showGameMessage('EMBER — AUFLADEN')}
 }else state.emberCooldown=Math.max(0,state.emberCooldown-dt)
}
