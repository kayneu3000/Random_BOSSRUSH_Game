import { state } from "./state.js?v=108";
import { G_MAX_SLOTS, G_SUMMON_CD, G_MINION_HP, G_SHIELD_HP, G_BIG_HP, G_MINION_WEAPONS, G_FLING } from "./config.js?v=108";
import { damageBoss, particle } from "./entities.js?v=108";
import { sfx } from "./audio.js?v=108";
import { showGameMessage } from "./ui.js?v=108";
import { $ } from "./utils.js?v=108";

/* GENERAL-KLASSE (Hugo #107): Wikinger-Helm-Klasse aus dem SLIME-GENERAL.
   - bis zu 8 eigene Schleime (alle 10s einer), Grosse zaehlen 2 Slots
   - eigene Schleime haben dieselben Waffen wie die Boss-Minions, aber SCHWAECHER
     und koennen sterben (gegnerische Projektile)
   - ANGRIFF = Schleim nehmen + mit gewaehlter Waffe schleudern:
     1 SCHARFSCHUETZE (schnell, 60 dmg, schwer zu zielen), 2 RAKETE (stirbt beim
     Aufprall, Explosion 80 AoE), 3 PISTOLE (40 wie 1 Gunner-Schuss),
     4 KATAPULT (0s Cooldown, schleudert nur)
   - T = 2 Schleime zu einem GROSSEN transformieren (Kanonen-Typ schleudert selbst)
   - H = eigene Schleime heilen */
export const G_WEAPONS = ['sniper', 'rocket', 'pistol', 'catapult'];
export const G_WEAPON_LABEL = { sniper: 'SCHARFSCHUETZE', rocket: 'RAKETE', pistol: 'PISTOLE', catapult: 'KATAPULT' };

/* Hugo #108: Waffenwechsel IM KAMPF (Tasten 1-4 ODER HUD-Buttons) */
export function setGWeapon(w) {
 if (!G_FLING[w]) return;
 state.gFlingWeapon = w;
 try { $('attackLabel').textContent = 'SCHLEUDERN \u00b7 ' + G_WEAPON_LABEL[w] } catch (e) { }
 try { document.querySelectorAll('.flingBtn').forEach(x => x.classList.toggle('sel', x.dataset.w === w)) } catch (e) { }
}

export function gSlotsUsed() { let n = 0; for (const g of state.gSlimes) n += g.big ? 2 : 1; return n }

export function createGSlime(x, y, weapon, big) {
 const isBig = !!big;
 const w = weapon || (isBig ? (Math.random() < .5 ? 'hammer' : 'cannon') : G_MINION_WEAPONS[(Math.random() * 4) | 0]);
 const hp = isBig ? G_BIG_HP : (w === 'shield' ? G_SHIELD_HP : G_MINION_HP);
 state.gSlimes.push({ id: ++state.spawnId, x, y, r: isBig ? 34 : 16, hp, maxHp: hp, weapon: w, big: isBig,
  vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 1 + Math.random() * 2, shootTimer: 1 + Math.random() * 2,
  dash: 0, wait: Math.random() * 1.2, wobble: Math.random() * 6.28, alive: true, type: 'gslime' })
}

export function summonGSlime() {
 if (gSlotsUsed() >= G_MAX_SLOTS) { showGameMessage('SCHLEIM-LIMIT (8 SLOTS)!', .8); return false }
 createGSlime(state.player.x + (Math.random() - .5) * 90, state.player.y + 40 + Math.random() * 50, null, false);
 sfx('seed');
 return true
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

/* ANGRIFF: eigenen Schleim nehmen und mit der gewaehlten Waffe schleudern */
export function flingGSlime(weapon) {
 weapon = weapon || state.gFlingWeapon || 'pistol';
 const w = G_FLING[weapon] || G_FLING.pistol;
 let best = null, bd = 1e9;
 for (const g of state.gSlimes) {
  if (!g.alive || g.big) continue;
  const d = Math.hypot(g.x - state.player.x, g.y - state.player.y);
  if (d < bd) { bd = d; best = g }
 }
 if (!best || bd > 320) { showGameMessage('KEIN SCHLEIM IN REICHWEITE!', .8); return 0 }
 best.alive = false; state.gSlimes = state.gSlimes.filter(g => g.alive);
 const a = state.player.angle + (weapon === 'sniper' ? (Math.random() - .5) * .12 : 0); /* Sniper: schwer zu zielen */
 state.projectiles.push({ x: state.player.x + Math.cos(a) * 24, y: state.player.y + Math.sin(a) * 24,
  vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: 2.2,
  damage: weapon === 'rocket' ? 0 : w.dmg, /* Rakete macht AoE-Schaden beim Aufprall (projectiles.js) */
  r: 12, fling: weapon });
 state.effects.push({ type: 'slash', x: state.player.x, y: state.player.y, angle: state.player.angle, life: .2, r: 42, weapon: 'general' });
 sfx(weapon === 'rocket' ? 'gun' : weapon === 'catapult' ? 'sling' : 'bow');
 return w.cd
}

/* T: 2 Schleime -> 1 Grosser (zahlt 2 Slots; Kanonen-Typ schleudert selbst) */
export function transformGSlime() {
 const mins = state.gSlimes.filter(g => g.alive && !g.big);
 if (mins.length < 2) { showGameMessage('BRAUCHE 2 SCHLEIME FUER TRANSFORM!', .9); return }
 const a = mins[0], b = mins[1];
 a.alive = false; b.alive = false;
 state.gSlimes = state.gSlimes.filter(g => g.alive);
 createGSlime((a.x + b.x) / 2, (a.y + b.y) / 2, null, true);
 sfx('burrow');
 showGameMessage('TRANSFORM! GROSSER ZAHLT 2 SLOTS', 1.1)
}

/* H: eigene Schleime heilen */
export function healGSlimes() {
 if ((state.gHealCd || 0) > 0) return;
 state.gHealCd = 8;
 let n = 0;
 for (const g of state.gSlimes) if (g.alive && g.hp < g.maxHp) { g.hp = Math.min(g.maxHp, g.hp + 50); n++ }
 showGameMessage(n > 0 ? 'SCHLEIME GEHEILT +50 (' + n + ')' : 'ALLE SCHLEIME VOLL', 1);
 sfx('seed')
}

export function updateGSlimes(dt) {
 /* alle 10s automatisch ein neuer Schleim (bis Slot-Limit) */
 state.gSummonCd = Math.max(0, (state.gSummonCd || 0) - dt);
 if (state.selected === 'general' && state.gameRunning && !state.paused && state.gSummonCd <= 0 && gSlotsUsed() < G_MAX_SLOTS) {
  if (summonGSlime()) state.gSummonCd = G_SUMMON_CD
 }
 for (const g of state.gSlimes) {
  if (!g.alive) continue;
  g.wobble += dt * 5; g.flash = Math.max(0, g.flash - dt); g.attackCooldown = Math.max(0, g.attackCooldown - dt);
  let t = null, bd = 1e9;
  for (const b of state.bosses) { if (!b.alive || b.hidden) continue; const d = Math.hypot(b.x - g.x, b.y - g.y); if (d < bd) { bd = d; t = b } }
  if (!t) continue;
  const dx = t.x - g.x, dy = t.y - g.y, d = Math.hypot(dx, dy) || 1;
  g.angle = Math.atan2(dy, dx);
  const move = (sp) => { g.x += dx / d * sp * dt; g.y += dy / d * sp * dt };
  if (g.big) {
   if (g.weapon === 'hammer') {
    move(90);
    if (d < g.r + t.r + 25 && g.attackCooldown <= 0) { damageBoss(t, 50); g.attackCooldown = 3; sfx('bossHit') } /* Hugo #108: mehr Schaden */
   } else {
    /* KANONEN-Typ: schleudert kleine Schleime auf den Boss */
    if (d < 280) move(-140); else if (d > 380) move(150);
    g.shootTimer -= dt;
    if (g.shootTimer <= 0 && d < 700) {
     g.shootTimer = 3;
     state.projectiles.push({ x: g.x + Math.cos(g.angle) * g.r, y: g.y + Math.sin(g.angle) * g.r, vx: Math.cos(g.angle) * 480, vy: Math.sin(g.angle) * 480, life: 2, damage: 24, r: 10, fling: 'catapult' }); /* Hugo #108 */
     sfx('sling')
    }
   }
  } else if (g.weapon === 'crossbow') {
   if (d < 260) move(-120); else if (d > 360) move(140);
   g.shootTimer -= dt;
   if (g.shootTimer <= 0 && d < 620) {
    g.shootTimer = 2.8;
    state.projectiles.push({ x: g.x + Math.cos(g.angle) * g.r, y: g.y + Math.sin(g.angle) * g.r, vx: Math.cos(g.angle) * 520, vy: Math.sin(g.angle) * 520, life: 1.6, damage: 16, r: 6 }); /* Hugo #108 */
    sfx('bow')
   }
  } else if (g.weapon === 'sword') {
   move(195);
   if (d < g.r + t.r + 16 && g.attackCooldown <= 0) { damageBoss(t, 20); g.attackCooldown = 4; sfx('slash') } /* Hugo #108 */
  } else if (g.weapon === 'shield') {
   move(110); /* Tank-Slime */
  } else {
   /* SPEER: wie der Slime — begrenzter Dash, dann Wait (schwaecher als der Boss) */
   if (g.dash > 0) {
    g.x += g.vx * dt; g.y += g.vy * dt;
    g.vx *= Math.pow(.38, dt); g.vy *= Math.pow(.38, dt);
    g.dash = Math.max(0, g.dash - dt);
    if (g.dash === 0) g.wait = 2;
    if (d < g.r + t.r + 6 && g.attackCooldown <= 0) { damageBoss(t, 16); g.attackCooldown = 1; sfx('whip') } /* Hugo #108 */
   } else if (g.wait > 0) { g.wait = Math.max(0, g.wait - dt); g.vx = g.vy = 0 }
   else { g.vx = dx / d * 1050; g.vy = dy / d * 1050; g.dash = 1.25 }
  }
 }
 state.gSlimes = state.gSlimes.filter(g => g.alive)
}
