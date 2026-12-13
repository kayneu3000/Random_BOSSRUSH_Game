import { state } from "./state.js?v=151";
import { G_MAX_SLOTS, G_SUMMON_CD, G_MINION_HP, G_SHIELD_HP, G_MINION_WEAPONS, G_FLING, G_TIER_SLOTS, G_TIER_R, G_TIER_HP, G_SLIME_DMG } from "./config.js?v=151";
import { damageBoss, damageTower, particle } from "./entities.js?v=151";
import { damageSmallSnake } from "./bosses/snake.js?v=151";
import { damageMiniPlant } from "./bosses/plant.js?v=151";
import { sfx } from "./audio.js?v=151";
import { sendFx } from "./net.js?v=151"; /* Hugo #119: Beschwoerung/Heilung/Transform an den Mitspieler melden */
import { showGameMessage } from "./ui.js?v=151";
import { $ } from "./utils.js?v=151";

/* GENERAL-KLASSE (Hugo #107, erweitert #109):
   - G = Schleim beschwoeren (10s Cooldown), max 8 SLOTS — Stufen: Minion 1,
     Koloss 2, Riese 4, Mega 8 (Mega fuellt das Limit allein: dann nur noch Mega!)
   - T = 2 gleiche Schleime transformieren zur naechsten Stufe
   - eigene Schleime haben dieselben Waffen wie die Boss-Minions, machen aber
     FAST DOPPELT so viel Schaden wie die Originale (G_SLIME_DMG) und koennen
     sterben (gegnerische Projektile)
   - ANGRIFF = Schleim schleudern (SCHLEIM STIRBT DABEI NICHT, Hugo #109) mit
     Waffe 1-4 / HUD-Buttons: Sniper 120 (schnell, schwer zu zielen), Rakete 160
     AoE (stirbt NICHT, explodiert), Pistole 80, Katapult 25 (0s Cooldown)
   - Q = Gegner antippen -> alle Schleime nehmen IHN ins Visier (roter Ring)
   - R = Ziel aufheben -> Schleime greifen wieder einfach IRGENDWELCHE Gegner an
   - H = eigene Schleime heilen */
export const G_WEAPONS = ['sniper', 'rocket', 'pistol', 'catapult'];
export const G_WEAPON_LABEL = { sniper: 'SCHARFSCHUETZE', rocket: 'RAKETE', pistol: 'PISTOLE', catapult: 'KATAPULT' };

export function setGWeapon(w) {
 if (!G_FLING[w]) return;
 state.gFlingWeapon = w;
 try { $('attackLabel').textContent = 'SCHLEUDERN \u00b7 ' + G_WEAPON_LABEL[w] } catch (e) { }
 try { document.querySelectorAll('.flingBtn').forEach(x => x.classList.toggle('sel', x.dataset.w === w)) } catch (e) { }
}

export function gSlotsUsed() { let n = 0; for (const g of state.gSlimes) n += G_TIER_SLOTS[g.tier || 1]; return n }

export function createGSlime(x, y, weapon, tier) {
 tier = tier || 1;
 const w = weapon || (tier === 1 ? G_MINION_WEAPONS[(Math.random() * 4) | 0]
  : tier === 2 ? (Math.random() < .5 ? 'hammer' : 'cannon')
  : tier === 3 ? (Math.random() < .5 ? 'shield' : 'axe')
  : (Math.random() < .5 ? 'megaSpear' : 'megaBoomerang'));
 const hp = tier === 1 ? (w === 'shield' ? G_SHIELD_HP : G_MINION_HP) : G_TIER_HP[tier];
 state.gSlimes.push({ id: ++state.spawnId, x, y, r: G_TIER_R[tier], tier, hp, maxHp: hp, weapon: w, green: true, /* Hugo #114: eigene Schleime sind GRUEN	oenig */
  vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 1 + Math.random() * 2, shootTimer: 1 + Math.random() * 2,
  dash: 0, wait: Math.random() * 1.2, sprinting: false, sprintT: 0, koT: 0, throwTimer: 2.5,
  wobble: Math.random() * 6.28, alive: true, type: 'gslime' })
}

/* Hugo #135: welcher Schleim-Typ beschworen wird, ist wählbar (Minion 1 / Koloss 2 / Riese 4 / Mega 8 Slots) */
export const G_TIER_NAMES = { 1: 'MINION (1)', 2: 'KOLOSS (2)', 3: 'RIESE (4)', 4: 'MEGA (8)' };
export function setGSummonTier(t) {
 t = Math.max(1, Math.min(4, t | 0));
 state.gSummonTier = t;
 showGameMessage('BESCHWÖRUNG: ' + G_TIER_NAMES[t], 1);
 sfx('seed');
 try { document.querySelectorAll('.gTierBtn').forEach(x => x.classList.toggle('sel', +x.dataset.t === t)) } catch (e) { }
}
export function summonGSlime() {
 const tier = Math.max(1, Math.min(4, state.gSummonTier || 1));
 const need = G_TIER_SLOTS[tier];
 const used = gSlotsUsed();
 if (tier === 4 && used > 0) { showGameMessage('MEGA braucht ALLE 8 SLOTS — erst andere Schleime weg!', 1); return false }
 if (used + need > G_MAX_SLOTS) { showGameMessage('ZU WENIG SLOTS (' + used + '/8 — braucht ' + need + ')!', 1); return false }
 createGSlime(state.player.x + (Math.random() - .5) * 90, state.player.y + 40 + Math.random() * 50, null, tier);
 sfx('seed');
 return true
}

/* Hugo #109: Beschwoeren per TASTE (G) MIT 10s Cooldown — nicht mehr automatisch */
export function trySummonGSlime() {
 if ((state.gSummonCd || 0) > 0) { showGameMessage('BESCHWOEREN: NOCH ' + Math.ceil(state.gSummonCd) + 's', .6); return false }
 if (summonGSlime()) { state.gSummonCd = G_SUMMON_CD; const g = state.gSlimes[state.gSlimes.length - 1]; sendFx({ k: 'summon', x: Math.round(g.x), y: Math.round(g.y), w: g.weapon }); return true }
 return false
}

/* Hugo #113: ALLE Gegner sind anwaehlbar/angreifbar — Bosse, Tuerme, kleine Schlangen, Mini-Pflanzen */
function gEnemies() {
 return [...state.bosses.filter(b => b.alive && !b.hidden),
  ...(state.infernoTowers || []).filter(t => !t.destroyed),
  ...(state.smallSnakes || []).filter(s => !s.destroyed),
  ...(state.miniPlants || [])]
}
function gTargetValid(t) { return !!t && !t.hidden && !t.destroyed && t.alive !== false }
export function gDamage(t, dmg) {
 if (!t) return;
 if (state.bosses.includes(t)) damageBoss(t, dmg);
 else if ((state.infernoTowers || []).includes(t)) damageTower(t, dmg);
 else if ((state.smallSnakes || []).includes(t)) damageSmallSnake(t, dmg);
 else if ((state.miniPlants || []).includes(t)) damageMiniPlant(t, dmg)
}

/* Hugo #135: Ziel-TYP — alle eigenen Schleime greifen ALLE Gegner dieser Art an */
export const G_TARGET_TYPES = ['all', 'slime', 'dragon', 'gunball', 'shadow', 'snake', 'snakeSkin', 'plant', 'earthDragon', 'slimeGeneral', 'tower', 'smallSnake', 'miniPlant'];
export const G_TARGET_LABEL = { all: 'ALLE', slime: 'SLIMES', dragon: 'DRACHEN', gunball: 'GUNBALL', shadow: 'SCHATTEN', snake: 'SNAKE', snakeSkin: 'SNAKE-HAUT', plant: 'PFLANZEN', earthDragon: 'ERDDRACHEN', slimeGeneral: 'SLIME-GENERAL', tower: 'TÜRME', smallSnake: 'KLEINE SCHLANGEN', miniPlant: 'MINI-PFLANZEN' };
export function typeOf(e) { return e.kind === 'inferno' ? 'tower' : (e.type || 'enemy') }
export function setGTargetType(t) {
 if (!G_TARGET_TYPES.includes(t)) t = 'all';
 state.gTargetType = t; state.gTarget = null; /* Typ schlaegt Einzelziel */
 showGameMessage('SCHLEIME greifen an: ' + (G_TARGET_LABEL[t] || t.toUpperCase()), 1.2);
 sfx('seed');
 try { document.querySelectorAll('.gTypeBtn').forEach(x => x.classList.toggle('sel', x.dataset.t === t)) } catch (e) { }
}
export function cycleGTargetType() { const i = G_TARGET_TYPES.indexOf(state.gTargetType || 'all'); setGTargetType(G_TARGET_TYPES[(i + 1) % G_TARGET_TYPES.length]) }
/* Gegner nach gewähltem TYP filtern */
function gEnemiesOfType() {
 const t = state.gTargetType || 'all';
 if (t === 'all') return gEnemies();
 return gEnemies().filter(e => typeOf(e) === t)
}

/* Hugo #109: Q = Gegner antippen -> alle Schleime nehmen ihn ins Visier */
export function pickGTarget() {
 let best = null, bd = 1e9;
 for (const b of gEnemies()) { const d = Math.hypot(b.x - state.player.x, b.y - state.player.y); if (d < bd) { bd = d; best = b } }
 if (!best) { showGameMessage('KEIN GEGNER IN SICHT!', .8); return }
 state.gTarget = best; sfx('seed');
 showGameMessage('ZIEL: ' + String(best.type || 'GEGNER').toUpperCase(), 1)
}
/* Hugo #109: R = Ziel aufheben -> wieder einfach IRGENDWELCHE Gegner */
export function clearGTarget() {
 if (!state.gTarget) return;
 state.gTarget = null;
 showGameMessage('ZIEL WEG — SCHLEIME greifen wieder ALLES an', 1.1)
}

export function damageGSlime(g, amount) {
 if (!g.alive) return;
 g.hp -= amount; g.flash = .15;
 for (let i = 0; i < 4; i++) particle(g.x, g.y, '#7fe8e0', 2 + Math.random() * 3);
 if (g.hp <= 0) {
  g.alive = false;
  for (let i = 0; i < 14; i++) particle(g.x, g.y, '#7fe8e0', 3 + Math.random() * 4);
  sfx('bossHit')
 }
}

/* Hugo #111: beim Schleudern verlässt der Schleim den Schwarm (kein Spam — er ist
   unterwegs als PATRONE) und wird beim Impact (Gegner ODER Wand) dort wieder NORMAL */
export function landGSlime(p) {
 p.landed = true;
 createGSlime(p.x, p.y, p.weapon || null, p.tier || 1); /* Hugo #115/#117: Schleim behält beim Aufprall STUFE UND WAFFEN-KLASSE (kein Klassen-Wechsel) */
 for (let i = 0; i < 10; i++) particle(p.x, p.y, '#7fe8e0', 2 + Math.random() * 3);
}

/* ANGRIFF: Schleim als Patrone verschießen */
export function flingGSlime(weapon) {
 weapon = weapon || state.gFlingWeapon || 'pistol';
 const w = G_FLING[weapon] || G_FLING.pistol;
 let best = null, bd = 1e9;
 for (const g of state.gSlimes) {
  if (!g.alive || (g.tier || 1) > 1) continue;
  const d = Math.hypot(g.x - state.player.x, g.y - state.player.y);
  if (d < bd) { bd = d; best = g }
 }
 if (!best || bd > 320) { showGameMessage('KEIN SCHLEIM IN REICHWEITE!', .8); return 0 }
 best.alive = false; /* fliegt jetzt als Patrone — fehlt also im Schwarm (kein Spam) */
 state.gSlimes = state.gSlimes.filter(g => g.alive);
 const a = state.player.angle + (weapon === 'sniper' ? (Math.random() - .5) * .12 : 0); /* Sniper: schwer zu zielen */
 state.projectiles.push({ x: state.player.x + Math.cos(a) * 24, y: state.player.y + Math.sin(a) * 24,
  vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: 2.2,
  damage: weapon === 'rocket' ? 0 : w.dmg,
  r: 12, fling: weapon, from: best.id, tier: best.tier || 1, weapon: best.weapon }); /* Hugo #117: Waffen-Klasse mitnehmen */
 state.effects.push({ type: 'slash', x: state.player.x, y: state.player.y, angle: state.player.angle, life: .2, r: 42, weapon: 'general' });
 sfx(weapon === 'rocket' ? 'gun' : weapon === 'catapult' ? 'sling' : 'bow');
 return w.cd
}

/* Hugo #111: ZIEL per KLICK aufs Gegner-Sprite auf dem Bildschirm */
export function pickGTargetAt(clientX, clientY) {
 const c = $('canvas'); if (!c || !c.getBoundingClientRect) return false;
 const r = c.getBoundingClientRect();
 const wx = (clientX - r.left) + state.camera.x, wy = (clientY - r.top) + state.camera.y;
 let best = null, bd = 1e9;
 for (const b of gEnemies()) {
  const d = Math.hypot(b.x - wx, b.y - wy);
  if (d < (b.r || 20) + 18 && d < bd) { bd = d; best = b }
 }
 if (!best) return false;
 state.gTarget = best;
 sfx('seed');
 showGameMessage('ZIEL: ' + String(best.type || 'GEGNER').toUpperCase(), 1);
 return true
}

/* T: 2 GLEICHE Schleime -> naechste Stufe (Koloss 2 Slots, Riese 4, Mega 8 = nur Mega allein) */
export function transformGSlime() {
 for (let t = 1; t < 4; t++) {
  const same = state.gSlimes.filter(g => g.alive && (g.tier || 1) === t);
  if (same.length >= 2) {
   const a = same[0], b = same[1];
   a.alive = false; b.alive = false;
   state.gSlimes = state.gSlimes.filter(g => g.alive);
   createGSlime((a.x + b.x) / 2, (a.y + b.y) / 2, null, t + 1);
   const g = state.gSlimes[state.gSlimes.length - 1];
   sendFx({ k: 'transform', x: Math.round(g.x), y: Math.round(g.y) });
   sfx('burrow');
   showGameMessage('TRANSFORM! STUFE ' + (t + 1) + ' (' + G_TIER_SLOTS[t + 1] + ' SLOTS)', 1.1);
   return
  }
 }
 showGameMessage('BRAUCHE 2 GLEICHE SCHLEIME FUER TRANSFORM!', .9)
}

/* H: eigene Schleime heilen */
export function healGSlimes() {
 if ((state.gHealCd || 0) > 0) return;
 state.gHealCd = 8;
 let n = 0;
 for (const g of state.gSlimes) if (g.alive && g.hp < g.maxHp) { g.hp = Math.min(g.maxHp, g.hp + 50); n++ }
 sendFx({ k: 'heal', x: Math.round(state.player.x), y: Math.round(state.player.y) });
 showGameMessage(n > 0 ? 'SCHLEIME GEHEILT +50 (' + n + ')' : 'ALLE SCHLEIME VOLL', 1);
 sfx('seed')
}

/* Hugo #114: F = alle eigenen Schleime kommen zu dir (Follow an/aus) */
export function toggleGFollow() {
 state.gFollow = !state.gFollow;
 showGameMessage(state.gFollow ? 'SCHLEIME KOMMEN ZU DIR (F)' : 'SCHLEIME greifen wieder Gegner an (F)', 1.1);
 sfx('seed')
}

export function updateGSlimes(dt) {
 state.gSummonCd = Math.max(0, (state.gSummonCd || 0) - dt);
 for (const g of state.gSlimes) {
  if (!g.alive) continue;
  g.wobble += dt * 5; g.flash = Math.max(0, g.flash - dt); g.attackCooldown = Math.max(0, g.attackCooldown - dt);
  /* Hugo #119: Peer-Schleime (vom Mitspieler) sind nur VISUELL — greifen nicht an, verschwinden nach 8s */
  if (g.peer) { g.peerLife = (g.peerLife || 8) - dt; if (g.peerLife <= 0) g.alive = false; continue }
  /* Hugo #114: FOLLOW-Modus — Schleime kommen zum Spieler statt Gegner anzugreifen */
  if (state.gFollow) {
   const pdx = state.player.x - g.x, pdy = state.player.y - g.y, pd = Math.hypot(pdx, pdy) || 1;
   g.angle = Math.atan2(pdy, pdx);
   if (pd > g.r + state.player.r + 24) { g.x += pdx / pd * 260 * dt; g.y += pdy / pd * 260 * dt }
   continue
  }
  /* Hugo #109/#113: Ziel = angetippter Gegner (Klick/Q) oder naechster Gegner (Boss/Turm/Schlange/Mini-Pflanze) */
  let t = gTargetValid(state.gTarget) ? state.gTarget : null;
  if (!t) {
   let bd = 1e9;
   for (const b of gEnemiesOfType()) { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < bd) { bd = d; t = b } }
   /* Hugo #136: bei gewähltem TYP KEIN Fallback — Schleime halten sich an die Ansage! */
   if (!t && (state.gTargetType || 'all') === 'all') { for (const b of gEnemies()) { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < bd) { bd = d; t = b } } }
  }
  if (!t) continue;
  const dx = t.x - g.x, dy = t.y - g.y, d = Math.hypot(dx, dy) || 1;
  g.angle = Math.atan2(dy, dx);
  const move = (sp) => { g.x += dx / d * sp * dt; g.y += dy / d * sp * dt };
  const tier = g.tier || 1;
  if (tier === 1) {
   if (g.weapon === 'crossbow') {
    if (d < 260) move(-120); else if (d > 360) move(140);
    g.shootTimer -= dt;
    if (g.shootTimer <= 0 && d < 620) {
     g.shootTimer = 2.8;
     state.projectiles.push({ x: g.x + Math.cos(g.angle) * g.r, y: g.y + Math.sin(g.angle) * g.r, vx: Math.cos(g.angle) * 520, vy: Math.sin(g.angle) * 520, life: 1.6, damage: G_SLIME_DMG.crossbow, r: 6 });
     sfx('bow')
    }
   } else if (g.weapon === 'sword') {
    move(195);
    if (d < g.r + (t.r || 20) + 16 && g.attackCooldown <= 0) { gDamage(t, G_SLIME_DMG.sword); g.attackCooldown = 4; sfx('slash') }
   } else if (g.weapon === 'shield') {
    move(110); /* Tank-Slime */
   } else {
    /* SPEER: wie der Slime — begrenzter Dash, dann Wait */
    if (g.dash > 0) {
     g.x += g.vx * dt; g.y += g.vy * dt;
     g.vx *= Math.pow(.38, dt); g.vy *= Math.pow(.38, dt);
     g.dash = Math.max(0, g.dash - dt);
     if (g.dash === 0) g.wait = 2;
     if (d < g.r + (t.r || 20) + 6 && g.attackCooldown <= 0) { gDamage(t, G_SLIME_DMG.spear); g.attackCooldown = 1; sfx('whip') }
    } else if (g.wait > 0) { g.wait = Math.max(0, g.wait - dt); g.vx = g.vy = 0 }
    else { g.vx = dx / d * 1050; g.vy = dy / d * 1050; g.dash = 1.25 }
   }
  } else if (tier === 2) {
   if (g.weapon === 'hammer') {
    move(90);
    if (d < g.r + (t.r || 20) + 25 && g.attackCooldown <= 0) { gDamage(t, G_SLIME_DMG.hammer); g.attackCooldown = 3; sfx('bossHit') }
   } else {
    /* KANONEN-Koloss: schleudert kleine Schleime auf das Ziel */
    if (d < 280) move(-140); else if (d > 380) move(150);
    g.shootTimer -= dt;
    if (g.shootTimer <= 0 && d < 700) {
     g.shootTimer = 3;
     /* Hugo #135: Kanonen-Koloss NIMMT einen Minion-Schleim und VERSCHIESST ihn (stärker) */
     const ammo = state.gSlimes.find(q => q.alive && q !== g && (q.tier || 1) === 1);
     let dmg = G_SLIME_DMG.cannon;
     if (ammo) { ammo.alive = false; state.gSlimes = state.gSlimes.filter(q => q.alive); dmg = Math.round(G_SLIME_DMG.cannon * 1.8); for (let i = 0; i < 8; i++) particle(ammo.x, ammo.y, '#7fe8e0', 3); }
     state.projectiles.push({ x: g.x + Math.cos(g.angle) * g.r, y: g.y + Math.sin(g.angle) * g.r, vx: Math.cos(g.angle) * 480, vy: Math.sin(g.angle) * 480, life: 2, damage: dmg, r: ammo ? 14 : 10, fling: 'catapult' });
     sfx('sling')
    }
   }
  } else if (tier === 3) {
   if (g.koT > 0) { g.koT -= dt; g.vx = g.vy = 0; continue }
   if (g.weapon === 'shield') {
    move(100); /* Riesen-Schild: reiner Tank */
   } else {
    /* Axt-Riese: Bodenschlag -> Erdriss-AoE */
    move(85);
    if (d < g.r + t.r + 60 && g.attackCooldown <= 0) {
     g.attackCooldown = 6;
     const cx = g.x + Math.cos(g.angle) * 90, cy = g.y + Math.sin(g.angle) * 90;
     state.effects.push({ type: 'sgCrack', x: cx, y: cy, life: 1.3, r: 150 });
     if (Math.hypot(t.x - cx, t.y - cy) < 150 + (t.r || 20)) gDamage(t, G_SLIME_DMG.axe);
     sfx('burrow')
    }
   }
  } else {
   /* MEGA (allein, 8 Slots) */
   if (g.koT > 0) { g.koT -= dt; g.vx = g.vy = 0; continue }
   if (g.weapon === 'megaSpear') {
    move(135);
    if (d < g.r + (t.r || 20) + 45 && g.attackCooldown <= 0) { g.attackCooldown = 3.2; g.koT = 2.5; gDamage(t, G_SLIME_DMG.megaSpear); sfx('whip') }
   } else {
    if (d < 320) move(-170); else if (d > 460) move(170);
    g.throwTimer -= dt;
    if (g.throwTimer <= 0 && d < 760) {
     g.throwTimer = 5;
     state.projectiles.push({ x: g.x + Math.cos(g.angle) * g.r, y: g.y + Math.sin(g.angle) * g.r, vx: Math.cos(g.angle) * 380, vy: Math.sin(g.angle) * 380, r: 20, life: 6, damage: G_SLIME_DMG.megaBoomerang, type: 'sgBoomerang', owner: g, age: 0 });
     sfx('sling')
    }
   }
  }
 }
 state.gSlimes = state.gSlimes.filter(g => g.alive)
}
