/* KATASTROPHEN (Hugo #81, SUPERADMIN): SAEUREREGEN + TSUNAMI.
   Beide sind ENTWEICHBAR (Hugos Bedingung!):
   - SAEUREREGEN: ~12s lang fallen Saeure-Blobs von oben (zufaelliges x) —
     entweichen = woanders stehen (die Blobs fallen an festen x-Positionen).
   - TSUNAMI: eine grosse Welle rollt seitlich durch die ganze Arena — der
     Spieler ist SCHNELLER als die Welle und kann wegrennen; ein Kontakt gibt
     Schaden + Rueckstoss (Knockback), danach klebt man nicht daran (Hit-CD).
   Update: main.js update() -> updateCatastrophes(dt). Rendering: render.js. */
import { state } from "./state.js?v=112";
import { showGameMessage } from "./ui.js?v=112";
import { damagePlayer, particle } from "./entities.js?v=112";

const ACID_DURATION = 12, ACID_EVERY = .16, ACID_SPEED = 230, ACID_R = 18, ACID_DMG = 15;
const TSUNAMI_SPEED = 250, TSUNAMI_DMG = 30, TSUNAMI_W = 90;

export function startCatastrophe(kind) {
 const s = state;
 if (kind === 'acid') {
  s.catastrophes.push({ kind: 'acid', t: ACID_DURATION, acc: 0 });
  showGameMessage('KATASTROPHE: SAEUREREGEN! ENTWICHE DEN TROPFEN!', 2.8)
 } else if (kind === 'tsunami') {
  /* Welle startet an der Kante, die VOM Spieler weiter weg ist */
  const fromLeft = s.player ? s.player.x > s.arena.w / 2 : true;
  s.catastrophes.push({
   kind: 'tsunami', x: fromLeft ? -TSUNAMI_W : s.arena.w + TSUNAMI_W,
   dir: fromLeft ? 1 : -1, hitCd: 0
  });
  showGameMessage('KATASTROPHE: TSUNAMI! RENN DAVON!', 2.8)
 }
}

export function startBomb(kind) {
 /* FALLING ATOMBOMBE (Hugo #84): man SIEHT die Bombe auf die Map hinabfallen
    (nuke = schwarz/orange, heal = gruen + Kreuz), dann IMPACT. */
 const s = state;
 if (!s.player) return;
 s.bombs.push({ kind: kind === 'heal' ? 'heal' : 'nuke', x: s.player.x, y: s.player.y, py: -90, vy: 0 });
 showGameMessage(kind === 'heal' ? 'HEIL-ATOMBOMBE KOMMT HERAB!' : 'ATOMBOMBE KOMMT HERAB!', 2.2)
}

export function updateBombs(dt) {
 const s = state;
 if (!s.bombs.length) return;
 for (const b of s.bombs) {
  b.vy += 1500 * dt; /* beschleunigter Fall */
  b.py += b.vy * dt;
  if (b.py >= b.y) {
   b.done = true;
   s.screenShake = b.kind === 'nuke' ? 26 : 10;
   for (let i = 0; i < 26; i++) particle(b.x, b.y, b.kind === 'nuke' ? '#ff8b28' : '#8cf838', 7)
   import("./entities.js?v=112").then(E => {
    if (b.kind === 'nuke') { if (s.player && s.player.hp > 0) E.damagePlayer(9999) }
    else { if (s.player) { s.player.hp = s.player.maxHp; s.invuln = 3 } }
   }).catch(() => { });
   showGameMessage(b.kind === 'nuke' ? 'ATOMBOMBEN-IMPACT!' : 'HEIL-ATOMBOMBE! VOLL HEIL + SCHUTZ!', 2.2)
  }
 }
 s.bombs = s.bombs.filter(b => !b.done)
}

export function updateCatastrophes(dt) {
 const s = state;
 if (!s.catastrophes.length || !s.player) return;
 for (const c of s.catastrophes) {
  if (c.kind === 'acid') {
   c.t -= dt; c.acc += dt;
   while (c.acc >= ACID_EVERY) {
    c.acc -= ACID_EVERY;
    s.enemyProjectiles.push({
     x: 30 + Math.random() * (s.arena.w - 60), y: -30,
     vx: (Math.random() - .5) * 40, vy: ACID_SPEED + Math.random() * 130,
     r: ACID_R, damage: ACID_DMG, life: 10, type: 'acidrain', age: 0
    })
   }
  } else if (c.kind === 'tsunami') {
   c.x += c.dir * TSUNAMI_SPEED * dt;
   c.hitCd -= dt;
   const front = c.x, behind = c.x - c.dir * TSUNAMI_W;
   const px = s.player.x;
   const inWave = c.dir > 0 ? (px > behind && px < front) : (px > front && px < behind);
   if (inWave && c.hitCd <= 0 && s.player.hp > 0) {
    c.hitCd = 1; /* nicht alle 0ms treffen — entweichen bleibt moeglich */
    damagePlayer(TSUNAMI_DMG);
    s.player.flingX = c.dir * 620; s.player.flingY = 0; s.player.flingT = .5
   }
   c.done = (c.dir > 0 && c.x - TSUNAMI_W > s.arena.w) || (c.dir < 0 && c.x + TSUNAMI_W < 0)
  }
 }
 /* abgelaufene Katastrophen + durchgelaufene Wellen entfernen */
 s.catastrophes = s.catastrophes.filter(c => (c.kind === 'acid' ? c.t > 0 : !c.done))
}
