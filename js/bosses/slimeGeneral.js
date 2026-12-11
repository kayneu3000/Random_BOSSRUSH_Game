import { state } from "../state.js?v=119";
import { SLIME_GENERAL_HP, SG_FINAL_HP, SG_MINION_HP, SG_MINION_R, SG_BIG_HP, SG_BIG_R, SG_HUGE_HP, SG_HUGE_R, SG_MEGA_HP, SG_MEGA_R } from "../config.js?v=119";
import { damagePlayer, particle, duelTargetOf } from "../entities.js?v=119";
import { updateSlime } from "./slime.js?v=119";
import { showGameMessage } from "../ui.js?v=119";
import { sfx } from "../audio.js?v=119";

/* SLIME-GENERAL (Hugo #104, Level 2 Boss #4): Wikinger-Schleim (Helm + Banner)
   auf verschneiter/dreckiger Map. Phase 1 = ganz normaler Slime (Tier 0).
   Stirbt er, teilt er sich in 16 WINZIGE mit je einer Waffe:
     4x ARMBRUST (stehen, feuern immer nur 1 Pfeil),
     4x SCHWERT   (rennen, schlagen alle 4s),
     4x SCHILD    (blocken MANCHE Angriffe),
     4x SPEER     (sprinten, dann PAUSE — in der Pause angreifbar ohne Gegenangriff).
   Jeder Tote hinterlaesst UNZERSTOERBARE Ueberreste (state.sgRemains — keine Bosse,
   also nie treffbar). Je 2 Ueberreste derselben Stufe saugen sich an und
   fusionieren: Minion->KOLOSS (Hammer ODER Kanone) -> RIESE (Stachelschild ODER
   Axt/Erdriss) -> MEGA (Riesenspeer ODER Bumerang) -> der GENERAL selbst.
   Der letzte General will angreifen, zerfliesst aber, weil seine Teile schon zu
   verletzt waren (sichtbar an Rissen/Tropfen in der Textur) -> Sieg. */

const SG_TIERS = {
 sgMinion: 1,
 sgBig: 2,
 sgHuge: 3,
 sgMega: 4
};

export function createSlimeGeneral(x, y, final) {
 const hp = final ? SG_FINAL_HP : SLIME_GENERAL_HP;
 state.bosses.push({ id: ++state.spawnId, x, y, r: final ? 90 : 76, hp, maxHp: hp, tier: 0, final: !!final, /* Hugo #114: finaler General GROESSER (90) */
  vx: 0, vy: 0, angle: 0, wait: Math.random() * 1.2, dash: 0, flash: 0, attackCooldown: 0,
  wobble: Math.random() * 6.28, alive: true, type: 'slimeGeneral', windup: 0 })
}

function createSgMinion(x, y, weapon) {
 state.bosses.push({ id: ++state.spawnId, x, y, r: SG_MINION_R, hp: SG_MINION_HP, maxHp: SG_MINION_HP,
  weapon, vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: Math.random() * 2, shootTimer: 1 + Math.random() * 2,
  dash: 0, wait: Math.random() * 1.2, blocksLeft: weapon === 'shield' ? 2 : 0, shieldDown: 0,
  wobble: Math.random() * 6.28, alive: true, type: 'sgMinion' })
}

export function splitSlimeGeneral(b) {
 /* 16 Winzige: 4 pro Waffe */
 const weapons = ['crossbow', 'crossbow', 'crossbow', 'crossbow', 'sword', 'sword', 'sword', 'sword', 'shield', 'shield', 'shield', 'shield', 'spear', 'spear', 'spear', 'spear'];
 for (let i = 0; i < 16; i++) {
  const a = i * Math.PI * 2 / 16 + Math.random() * .3;
  createSgMinion(b.x + Math.cos(a) * (b.r + 20), b.y + Math.sin(a) * (b.r + 20), weapons[i]);
 }
 for (let i = 0; i < 40; i++) particle(b.x, b.y, '#0e7c86', Math.random() * 6 + 2);
 state.screenShake = 10;
 sfx('scream');
 showGameMessage('DER GENERAL TEILT SICH IN 16 WINZIGE!', 2.2)
}

export function spawnSgRemains(x, y, tier) {
 state.sgRemains.push({ x, y, r: 14 + tier * 6, tier, alive: true, wobble: Math.random() * 6.28 })
 for (let i = 0; i < 16; i++) particle(x, y, '#0a5a63', Math.random() * 5 + 2);
}

export function spawnNextTier(x, y, tier) {
 if (tier === 1) {
  const w = Math.random() < .5 ? 'hammer' : 'cannon';
  state.bosses.push({ id: ++state.spawnId, x, y, r: SG_BIG_R, hp: SG_BIG_HP, maxHp: SG_BIG_HP, weapon: w,
   vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 2, wobble: Math.random() * 6.28, alive: true, type: 'sgBig' });
  showGameMessage(w === 'hammer' ? 'KOLOSS MIT HAMMER!' : 'KOLOSS MIT KANONE!', 1.8)
 } else if (tier === 2) {
  const w = Math.random() < .5 ? 'shield' : 'axe';
  state.bosses.push({ id: ++state.spawnId, x, y, r: SG_HUGE_R, hp: SG_HUGE_HP, maxHp: SG_HUGE_HP, weapon: w,
   vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 2, sprinting: false, sprintT: 0, koT: 0, blocksLeft: 2, wobble: Math.random() * 6.28, alive: true, type: 'sgHuge' });
  showGameMessage(w === 'shield' ? 'RIESE MIT STACHELSCHILD!' : 'RIESE MIT AXT!', 1.8)
 } else if (tier === 3) {
  /* Hugo #114: bei den Megas kommt GENAU 1 Speer + 1 Bumerang */
  const megaCount = state.bosses.filter(b => b.alive && b.type === 'sgMega').length;
  const w = megaCount === 0 ? 'spear' : 'boomerang';
  state.bosses.push({ id: ++state.spawnId, x, y, r: SG_MEGA_R, hp: SG_MEGA_HP, maxHp: SG_MEGA_HP, weapon: w,
   vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 2, throwTimer: 2.5, koT: 0, spear: true, spearRef: null, caught: false, specialT: null, rethrown: false, wobble: Math.random() * 6.28, alive: true, type: 'sgMega' });
  showGameMessage(w === 'spear' ? 'MEGA MIT RIESENSPEER!' : 'MEGA MIT STACHEL-BUMERANG!', 1.8)
 } else {
  /* letzte Fusion: der SLIME-GENERAL selbst — aber zu verletzt, um zu kaempfen.
     Hugo #106: KEIN Text hier — stattdessen Angriffs-Animations-Windup (siehe update). */
  createSlimeGeneral(x, y, true);
 }
 for (let i = 0; i < 30; i++) particle(x, y, '#0e7c86', Math.random() * 7 + 3);
 state.screenShake = 8;
 sfx('burrow')
}

/* Ueberreste saugen sich gegenseitig an und fusionieren paarweise (je Stufe) */
let fusionTimer = 0;
export function updateSgFusion(dt) {
 fusionTimer -= dt;
 /* ANZIEHEN: Ueberreste derselben Stufe bewegen sich aufeinander zu */
 const rs = state.sgRemains.filter(r => r.alive);
 for (const r of rs) {
  let best = null, bd = 1e9;
  for (const q of rs) { if (q === r || q.tier !== r.tier) continue; const d = Math.hypot(q.x - r.x, q.y - r.y); if (d < bd) { bd = d; best = q } }
  if (best && bd > 1) { r.x += (best.x - r.x) / bd * 55 * dt; r.y += (best.y - r.y) / bd * 55 * dt }
 }
 if (fusionTimer > 0) return;
 fusionTimer = .4;
 for (let tier = 1; tier <= 4; tier++) {
  /* Hugo #106: Ueberreste einer Stufe fusionieren ERST, wenn ALLE Bosse dieser
     Stufe tot sind — der Boss ist erst besiegt, wenn ALLE Ueberreste
     zusammengesetzt wurden (sonst gaebe es unaufloesbare einzelne Ueberreste). */
  if (state.bosses.some(b => b.alive && SG_TIERS[b.type] === tier)) continue;
  const group = state.sgRemains.filter(r => r.alive && r.tier === tier);
  while (group.length >= 2) {
   const a = group.shift(), b2 = group.shift();
   a.alive = false; b2.alive = false;
   spawnNextTier((a.x + b2.x) / 2, (a.y + b2.y) / 2, tier);
  }
 }
 state.sgRemains = state.sgRemains.filter(r => r.alive);
}

function facePlayer(b, dt) {
 const T = duelTargetOf(b);
 const dx = T.x - b.x, dy = T.y - b.y, d = Math.hypot(dx, dy) || 1;
 b.angle = Math.atan2(dy, dx);
 return { T, dx, dy, d }
}

function chase(b, dt, speed) {
 const { dx, dy, d } = facePlayer(b, dt);
 b.vx = dx / d * speed; b.vy = dy / d * speed;
 b.x += b.vx * dt; b.y += b.vy * dt;
}

export function updateSlimeGeneral(b, dt) {
 b.wobble += dt * 5; b.flash = Math.max(0, b.flash - dt);

 if (b.type === 'slimeGeneral') {
  if (b.final) {
   /* DER ZERFLIESSENDE GENERAL (Hugo #106: ANIMATION statt Text): er will
      angreifen — Windup (zeichnet sich auf/leaned zurueck), dann ein
      Angriffs-Versuch (Erdriss-Effekt vor ihm), dann loest er sich auf, weil
      seine Einzelteile zu verletzt waren (Risse in der Textur). KEIN Text. */
   facePlayer(b, dt);
   b.windup += dt;
   if (b.windup > 1.4 && !b.attackTried) {
    b.attackTried = true; /* er versucht anzugreifen — schlaegt fehl */
    state.effects.push({ type: 'sgCrack', x: b.x + Math.cos(b.angle) * 140, y: b.y + Math.sin(b.angle) * 140, life: 1.1, r: 190 });
    state.screenShake = 10;
    sfx('burrow')
   }
   if (b.windup > 2.5) {
    b.alive = false; b.hp = 0;
    for (let i = 0; i < 50; i++) particle(b.x, b.y, '#0e7c86', Math.random() * 8 + 3);
    state.effects.push({ type: 'sgDissolve', x: b.x, y: b.y, life: 1.4, r: b.r }); /* Hugo #114: sichtbares Zerfliessen */
    state.screenShake = 12;
    sfx('venom')
   }
   return
  }
  updateSlime(b, dt); /* Phase 1 = exakt der Slime (Tier 0) */
  return
 }

 b.attackCooldown = Math.max(0, b.attackCooldown - dt);

 if (b.type === 'sgMinion') {
  const { T, d, dx, dy } = facePlayer(b, dt);
  if (b.weapon === 'crossbow') {
   /* sprinten NICHT nach dir — stehen und feuern immer nur 1 Pfeil */
   b.vx = b.vy = 0;
   b.shootTimer -= dt;
   if (b.shootTimer <= 0 && d < 620) {
    b.shootTimer = 2.6;
    state.enemyProjectiles.push({ x: b.x + Math.cos(b.angle) * b.r, y: b.y + Math.sin(b.angle) * b.r, vx: Math.cos(b.angle) * 430, vy: Math.sin(b.angle) * 430, r: 7, life: 4, damage: 14, type: 'sgBolt', age: 0 });
    sfx('bow')
   }
  } else if (b.weapon === 'sword') {
   chase(b, dt, 205);
   if (d < b.r + T.r + 20 && b.attackCooldown <= 0) { damagePlayer(18); b.attackCooldown = 4; sfx('slash') }
  } else if (b.weapon === 'shield') {
   /* Schild blockt nur 2 Angriffe (blocksLeft), dann shieldDown=3s angreifbar,
      danach wieder 2 Blocks — Zaehler-Tick sitzt hier, Abzug in damageBoss */
   if (b.shieldDown > 0) { b.shieldDown -= dt; if (b.shieldDown <= 0) b.blocksLeft = 2 }
   chase(b, dt, 125);
  } else if (b.weapon === 'spear') {
   /* WIE DER SCHLEIM: begrenzter Dash (1.25s, Tempo verfällt), dann WAIT —
      KEIN endloses Dashen. Speer ist waehrend des Dash ausgestreckt (Render).
      In der WAIT-Phase (grüner Ring) angreifbar, ohne dass er angreift. */
   if (b.dash > 0) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= Math.pow(.38, dt); b.vy *= Math.pow(.38, dt);
    b.dash = Math.max(0, b.dash - dt);
    if (b.dash === 0) b.wait = 2;
    if (d < b.r + T.r + 6 && b.attackCooldown <= 0) { damagePlayer(16); b.attackCooldown = 1; sfx('whip') }
   } else if (b.wait > 0) { b.wait = Math.max(0, b.wait - dt); b.vx = b.vy = 0 }
   else { const sp = 1050; b.vx = dx / d * sp; b.vy = dy / d * sp; b.dash = 1.25 }
  }
  return
 }

 if (b.type === 'sgBig') {
  const { T, d } = facePlayer(b, dt);
  if (b.weapon === 'hammer') {
   /* langsam, VIEL Nahkampf-Schaden, langer Cooldown */
   chase(b, dt, 92);
   if (d < b.r + T.r + 30 && b.attackCooldown <= 0) { damagePlayer(45); b.attackCooldown = 4; state.screenShake = 12; sfx('bossHit') }
  } else {
   /* KANONE: haelt Abstand und schiesst KLEINERE auf dich (Schwert/Schild, machen Schaden beim Treffen) */
   const want = 360;
   if (d < want - 40) { b.x -= (T.x - b.x) / d * 150 * dt; b.y -= (T.y - b.y) / d * 150 * dt }
   else if (d > want + 60) chase(b, dt, 150);
   b.shootTimer = (b.shootTimer ?? 2) - dt;
   if (b.shootTimer <= 0 && d < 700) {
    b.shootTimer = 3;
    const w = Math.random() < .5 ? 'sword' : 'shield';
    state.enemyProjectiles.push({ x: b.x + Math.cos(b.angle) * b.r, y: b.y + Math.sin(b.angle) * b.r, vx: Math.cos(b.angle) * 330, vy: Math.sin(b.angle) * 330, r: 14, life: 5, damage: 22, type: 'sgShot', weapon: w, age: 0 });
    sfx('gun')
   }
  }
  return
 }

 if (b.type === 'sgHuge') {
  const { T, d } = facePlayer(b, dt);
  if (b.koT > 0) { b.koT -= dt; b.vx = b.vy = 0; return } /* KO-Fenster: jetzt angreifbar */
  if (b.weapon === 'shield') {
   /* RIESENSCHILD mit Stacheln: sprintet auf dich — deine Angriffe prallen ab —
      dann KO (angreifbar), dann wieder Sprint */
   if (!b.sprinting) { b.sprintT = (b.sprintT ?? 0) - dt; if (b.sprintT <= 0) { b.sprinting = true; b.sprintT = 1.6 } }
   else {
    b.sprintT -= dt; chase(b, dt, 430);
    if (d < b.r + T.r + 8) { damagePlayer(28); sfx('bossHit') }
    if (b.sprintT <= 0) { b.sprinting = false; b.koT = 3; b.sprintT = 1.2; b.blocksLeft = 2; showGameMessage('KO! JETZT ANGREIFEN!', 1) }
   }
  } else {
   /* AXT: grosser Cooldown, schlaegt auf den Boden -> ERDRISS (AoE) */
   chase(b, dt, 85);
   if (d < b.r + T.r + 60 && b.attackCooldown <= 0) {
    b.attackCooldown = 6;
    state.effects.push({ type: 'sgCrack', x: b.x + Math.cos(b.angle) * 90, y: b.y + Math.sin(b.angle) * 90, life: 1.3, r: 150 });
    state.screenShake = 14;
    if (Math.hypot(state.player.x - (b.x + Math.cos(b.angle) * 90), state.player.y - (b.y + Math.sin(b.angle) * 90)) < 150 + state.player.r) damagePlayer(38);
    sfx('burrow')
   }
  }
  return
 }

 if (b.type === 'sgMega') {
  const { T, d } = facePlayer(b, dt);
  if (b.koT > 0) { b.koT -= dt; b.vx = b.vy = 0; return }
  if (b.weapon === 'spear') {
   /* Hugo #114: RIESENSPEER — wirft den langen Speer nach dir (steckt im Boden),
      dasht ihm hinterher und nimmt ihn wieder auf */
   if (b.spearRef) {
    const sp = b.spearRef;
    const dx2 = sp.x - b.x, dy2 = sp.y - b.y, d2 = Math.hypot(dx2, dy2) || 1;
    b.angle = Math.atan2(dy2, dx2);
    b.x += dx2 / d2 * 430 * dt; b.y += dy2 / d2 * 430 * dt;
    if (d2 < b.r + 16 || !sp.life || sp.life <= 0) { b.spearRef = null; b.spear = true; b.attackCooldown = 2.5; sfx('hop') } /* Speer wieder aufgenommen */
    return
   }
   chase(b, dt, 135);
   if (d < 640 && b.attackCooldown <= 0 && b.spear !== false) {
    b.attackCooldown = 3.4; b.spear = false;
    const a = b.angle;
    const sp = { x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, r: 10, life: 1.3, damage: 32, type: 'sgSpear', age: 0 };
    state.enemyProjectiles.push(sp);
    b.spearRef = sp;
    state.effects.push({ type: 'sgCrack', x: b.x + Math.cos(a) * 200, y: b.y + Math.sin(a) * 200, life: .5, r: 40 });
    sfx('sling');
    showGameMessage('SPEER-WURF!', 1)
   }
  } else {
   /* Hugo #114: STACHEL-BUMERANG — grosser, langer Cooldown; SPEZIALATTACKE sobald
      der Bumerang zurueckkommt: nach vorne dashen, nochmal werfen, nach hinten
      dashen, auffangen und wieder tragen */
   if (b.specialT != null) {
    b.specialT += dt;
    if (b.specialT < .8) chase(b, dt, 520); /* nach vorne dashen */
    else if (!b.rethrown) {
     b.rethrown = true;
     const a = Math.atan2(T.y - b.y, T.x - b.x);
     state.enemyProjectiles.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 20, life: 6, damage: 30, type: 'sgBoomerang', owner: b, age: 0 });
     sfx('sling')
    }
    if (b.specialT >= .8 && b.specialT < 1.6) { const a = Math.atan2(b.y - T.y, b.x - T.x); b.x += Math.cos(a) * 430 * dt; b.y += Math.sin(a) * 430 * dt } /* nach hinten dashen */
    if (b.specialT >= 1.6) { b.specialT = null; b.rethrown = false; b.caught = false; b.throwTimer = 5; sfx('hop') } /* aufgefangen + traegt wieder */
    return
   }
   if (b.caught) { b.caught = false; b.specialT = 0; showGameMessage('BUMERANG ZURUECK — SPEZIAL!', 1.2); return } /* kam zurueck -> Spezial starten */
   if (d < 320) { b.x -= (T.x - b.x) / d * 170 * dt; b.y -= (T.y - b.y) / d * 170 * dt }
   else if (d > 460) chase(b, dt, 170);
   b.throwTimer -= dt;
   if (b.throwTimer <= 0 && d < 760) {
    b.throwTimer = 5;
    state.enemyProjectiles.push({ x: b.x + Math.cos(b.angle) * b.r, y: b.y + Math.sin(b.angle) * b.r, vx: Math.cos(b.angle) * 380, vy: Math.sin(b.angle) * 380, r: 20, life: 6, damage: 30, type: 'sgBoomerang', owner: b, age: 0 });
    sfx('sling')
   }
  }
  return
 }
}
