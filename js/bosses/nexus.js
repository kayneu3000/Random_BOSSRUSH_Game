/* NEXUS (Hugo #84, SECRETS-PAKET 2): komplett neuer SECRET-BOSS mit
   EIGENEN Faehigkeiten — ein schwebender Kristall-Waechter:
   1. BLINK: teleports alle ~4s direkt neben den Spieler (mit Blitz-Partikeln)
   2. SCHERBEN: alle ~6s entstehen 3 Kristallscherben, die um ihn kreisen
      und alle 1,2s einen nexusBolt auf den Spieler schiessen
   3. STRAHL: alle ~8s ein VORGEWARNTER rotierender Laser-Strahl (1s blinkende
      Warnlinie, dann 1,6s Schaden auf Kontakt, mit Hit-CD zum Entweichen)
   Spawn: Konsole "secret boss nexus" / "spawnboss nexus" (Superadmin). */
import { state } from "../state.js?v=152";
import { NEXUS_HP } from "../config.js?v=152";
import { damagePlayer, duelTargetOf, particle } from "../entities.js?v=152";
import { showGameMessage } from "../ui.js?v=152";

export function createNexus(x, y) {
 state.bosses.push({
  id: ++state.spawnId, type: 'nexus', x, y, r: 70,
  hp: NEXUS_HP, maxHp: NEXUS_HP, alive: true,
  angle: 0, rotation: 0, flash: 0, wobble: 0, attackCooldown: 0, attackName: '',
  blinkTimer: 3.2, shardTimer: 4.5, beamTimer: 6,
  beamWarn: 0, beamActive: 0, beamAngle: 0, beamHitCd: 0,
  shards: [] /* [{ang, fireCd}] */
 })
}

function blinkNexus(b) {
 const T = duelTargetOf(b);
 const a = Math.random() * Math.PI * 2, d = 260 + Math.random() * 160;
 for (let i = 0; i < 10; i++) particle(b.x, b.y, '#c77dff');
 b.x = Math.max(120, Math.min(state.arena.w - 120, T.x + Math.cos(a) * d));
 b.y = Math.max(120, Math.min(state.arena.h - 120, T.y + Math.sin(a) * d));
 for (let i = 0; i < 10; i++) particle(b.x, b.y, '#e0b3ff');
}

function updateShards(b, dt) {
 /* Scherben kreisen; fehlen welche, alle 6s 3 neue */
 if (b.shards.length === 0 && b.shardTimer <= 0) {
  /* HUGO #152: MEHR Glas-Scherben (3 -> 5) + schnellerer Respawn (6s -> 4.5s) */
  b.shards = [0, 1.2566, 2.5133, 3.7699, 5.0265].map(o => ({ ang: o, fireCd: .8 }));
  b.shardTimer = 4.5
 }
 for (const sh of b.shards) {
  sh.ang += dt * 1.9;
  sh.fireCd -= dt;
  if (sh.fireCd <= 0) {
   sh.fireCd = 1.2;
   const sx = b.x + Math.cos(sh.ang) * (b.r + 46), sy = b.y + Math.sin(sh.ang) * (b.r + 46);
   const T = duelTargetOf(b);
   const a = Math.atan2(T.y - sy, T.x - sx);
   state.enemyProjectiles.push({ x: sx, y: sy, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 9, life: 4, damage: 14, type: 'nexusBolt', age: 0 })
  }
 }
 if (b.shards.length) b.shardTimer = Math.max(b.shardTimer, 3.5)
}

function updateBeam(b, dt) {
 b.beamHitCd -= dt;
 if (b.beamWarn > 0) {
  b.beamWarn -= dt;
  b.beamAngle += dt * .6;
  if (b.beamWarn <= 0) { b.beamActive = 1.6; showGameMessage('NEXUS-STRAHL!', 1.2) }
  return
 }
 if (b.beamActive > 0) {
  b.beamActive -= dt;
  b.beamAngle += dt * 1.4; /* rotiert beim Feuern */
  /* Schaden: Spieler nahe der Strahl-Linie? */
  const s = state, T = duelTargetOf(b);
  const dx = T.x - b.x, dy = T.y - b.y;
  const proj = dx * Math.cos(b.beamAngle) + dy * Math.sin(b.beamAngle);
  if (proj > 0) {
   const perp = Math.abs(-dx * Math.sin(b.beamAngle) + dy * Math.cos(b.beamAngle));
   if (perp < 30 && b.beamHitCd <= 0 && T.hp > 0) {
    b.beamHitCd = .8; /* entweichen bleibt moeglich */
    damagePlayer(18)
   }
  }
  return
 }
 b.beamTimer -= dt;
 if (b.beamTimer <= 0) { b.beamTimer = 8; b.beamWarn = 1; b.beamAngle = Math.atan2(duelTargetOf(b).y - b.y, duelTargetOf(b).x - b.x) }
}

export function updateNexus(b, dt) {
 b.rotation += dt * 1.2;
 b.wobble = Math.sin(state.elapsed * 3) * 4;
 b.blinkTimer -= dt;
 if (b.blinkTimer <= 0) { b.blinkTimer = 4; blinkNexus(b) }
 b.shardTimer -= dt; /* BUGFIX #84: ohne Dekrement spawnen die Scherben NIE */
 updateShards(b, dt);
 updateBeam(b, dt)
}
