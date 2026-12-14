/* EARTH DRAGON — DER ERDDRACHE (Hugo #70, Level 2 Boss #3)
   Ein bewucherter, baumartiger Drache: braun, voller Pflanzen-Bewuchs und
   Steinen, sieht sehr dreckig aus (ganz anders als der Feuer-Drache!).
   - 1200 HP, aber UNSTERBLICH solange seine 4 Wurzel-Tuerme (je 300 HP,
     gruene Drachen-Tuerme) stehen — erst wenn ALLE zerstoert sind, nimmt er
     Schaden (Guard in entities.js damageBoss).
   - 8 Attacken (alle mit Vorwarnung):
     1. STEINSCHLAG     — Steine schießen aus dem Boden (rote Warnkreise)
     2. ERDRISS          — EIN RIESIGER, zackiger Bruch genau Richtung Spieler
                          (+ ein paar kleinere)
     3. WURZELN         — spitze Wurzeln (KEINE Koepfe!) schlaengeln sich
                          verfolgend hinter dir her — 15 dmg + 5s EINGEFROREN
     4. RANKEN-SCHLAG   — nah bei dir schlaegt er mit Ranken zu
     5. SCHREI          — 4 ROTE Bereiche in einer Reihe, dann kommen grosse
                          Felsen raus: Beruehrung = Schaden + WEGSCHLEUDERN
                          (der hinterste Fels ist KLEINER als die vorderen)
     6. RANKENSCHILD    — gruene Schutzschild aus Ranken/Wurzeln (120 HP),
                          SOLANGE es steht heilt er sich 10 HP/s
     7. STAMPFER        — eine WURZEL, die sich rekursiv TEILT: 1 -> 2 -> 2 ->
                          2 (mal 3!) — spriesst wellenweise; Treffer = 15 dmg
                          + 5s eingefroren (kein Angriff, kein Dash!)
     8. RIESENWURZEL    — eine riesige FETTE Wurzel (KEIN Kopf!) waechst aus
                          dem Boden und schlaegt nach dir (schleudert weg) */
import { state } from "../state.js?v=152";
import { MAP, EARTH_DRAGON_HP, EARTH_TOWER_HP, EARTH_ROOT_SPEED, EARTH_FREEZE_T } from "../config.js?v=152";
import { damagePlayer, damageBoss, damageTower, duelTargetOf, particle } from "../entities.js?v=152";
import { damageSmallSnake } from "./snake.js?v=152";
import { damageMiniPlant } from "./plant.js?v=152";
import { showGameMessage } from "../ui.js?v=152";
import { sfx } from "../audio.js?v=152";
import { pointSegmentDistance } from "../utils.js?v=152";

export function createEarthDragon(x, y) {
 state.bosses.push({
  id: ++state.spawnId, type: 'earthDragon', x, y, r: 80,
  hp: EARTH_DRAGON_HP, maxHp: EARTH_DRAGON_HP, alive: true, flash: 0, wobble: 0, angle: 0,
  vx: 0, vy: 0, mode: 'hunt',
  earthVulnerable: false, /* solange die Tuerme stehen: GAR KEIN Schaden */
  shield: 0, /* gruenes Rankenschild (120 HP) — 10 HP/s Heilung solange aktiv */
  attackCd: 2.2, whipCd: 2.5, rotIdx: 0,
  rotation: ['rocks', 'roots', 'cracks', 'roar', 'giantRoot', 'stomp', 'shield']
 })
}

/* 4 Wurzel-Tuerme an den Ecken — aussehen wie die Drachen-Tuerme, nur in
   gruenlichen Toenen (Zeichnung in render.js drawSauronTower, t.earth) */
export function createEarthTowers() {
 /* FIX (Hugo #79): IDEMPOTENT — Liste vorher LEEREN (40-Tuerme-Bug) */
 state.infernoTowers = [];
 const positions = [[110, 110], [MAP.w - 110, 110], [110, MAP.h - 110], [MAP.w - 110, MAP.h - 110]];
 positions.forEach((p, i) => state.infernoTowers.push({ id: i, kind: 'earth', x: p[0], y: p[1], r: 38, hp: EARTH_TOWER_HP, maxHp: EARTH_TOWER_HP, destroyed: false, earth: true, eyeOn: true, beamTimer: 0, hitCooldown: 0, wobble: Math.random() * 6 }))
}

function clampMap(o, m) {
 o.x = Math.max(m, Math.min(MAP.w - m, o.x));
 o.y = Math.max(m, Math.min(MAP.h - m, o.y))
}

function freezePlayer(text) {
 state.frozenT = EARTH_FREEZE_T;
 sfx('bite');
 showGameMessage(text || 'EINGEFROREN!', 1.3)
}

/* WEGSCHLEUDERN (wie beim Sauger): echte Wucht, Reibung in movePlayer */
function flingPlayer(fromX, fromY, power) {
 const p = state.player;
 const a = Math.atan2(p.y - fromY, p.x - fromX);
 p.flingX = Math.cos(a) * (power || 1150); p.flingY = Math.sin(a) * (power || 1150);
 p.flingT = .45
}

/* ---------- (Hugo #93) Deterministische Form-Helfer (geteilt mit render.js) ---------- */
/* Kleiner Hash-"Zufall": gleiche FX -> gleiche Form in Logik UND Rendering */
export function fxRnd(f, n) {
 const v = Math.sin((f.x || 0) * 12.9898 + (f.y || 0) * 78.233 + n * 43.123) * 43758.5453;
 return v - Math.floor(v)
}

/* WURZEL-BAUM fuer den Stampfer (Hugo #93): EINE Wurzel teilt sich in 2,
   beide teilen sich wieder in 2 (manchmal 3) — rekursiv bis Tiefe 4.
   Jedes Segment weiss, WANN es spriesst (birth) -> Animation wellenweise. */
export function stompSegsOf(f) {
 if (f.segs) return f.segs;
 f.segs = [];
 const grow = (x, y, ang, len, depth, birth) => {
  const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
  f.segs.push({ x1: x, y1: y, x2: ex, y2: ey, w: Math.max(7, 30 - depth * 6), depth, birth });
  if (depth >= 3 || len < 62) return;
  const splits = fxRnd(f, depth * 3 + 1) < .3 ? 3 : 2; /* MAL 3, sonst 2 */
  const spread = .8 + fxRnd(f, depth * 3 + 2) * .35;
  for (let s = 0; s < splits; s++) {
   const na = splits === 2
    ? ang + (s === 0 ? -spread : spread) * (.85 + fxRnd(f, depth * 5 + s) * .3)
    : ang + (s / (splits - 1) - .5) * 2 * spread * (.85 + fxRnd(f, depth * 5 + s) * .3);
   grow(ex, ey, na, len * (splits === 3 ? .55 : .64), depth + 1, birth + .38)
  }
 };
 grow(f.x, f.y, f.a || 0, (f.L || 560) * .48, 0, 0);
 return f.segs
}

/* Riss-VERLAUF (Hugo #93): zackiger Pfad statt gerader Linie — der grosse
   Erdiss bekommt einen richtig wilden, breiten Bruch mit Aesten */
export function crackPathOf(f) {
 if (f.path) return f.path;
 const n = f.big ? 9 : 5, amp = f.big ? 17 : 7;
 f.path = [];
 for (let q = 0; q <= n; q++) {
  const u = q / n;
  const off = (q === 0 || q === n) ? 0 : (fxRnd(f, q * 7 + (f.big ? 99 : 5)) - .5) * 2 * amp * (f.big ? (1 - u * .3) : 1);
  f.path.push([f.x + Math.cos(f.a) * f.len * u - Math.sin(f.a) * off, f.y + Math.sin(f.a) * f.len * u + Math.cos(f.a) * off])
 }
 if (f.big) {
  /* Seiten-AESTE des grossen Risses */
  f.branches = [];
  for (let q = 2; q <= 7; q += 2) {
   const pt = f.path[q], side = q % 4 === 2 ? 1 : -1;
   const na = f.a + side * (1.1 + fxRnd(f, q * 11) * .7);
   f.branches.push({ x: pt[0], y: pt[1], a: na, l: 40 + fxRnd(f, q * 13) * 45 })
  }
 }
 return f.path
}

/* ---------- Die 8 Attacken (exportiert fuer die Tests) ---------- */
export function earthAttack(b, kind) {
 const T = duelTargetOf(b);
 if (kind === 'rocks') {
  /* (1) STEINSCHLAG (Hugo #92): die Steine VERSUCHEN jetzt wirklich zu
     TREFFEN — der erste Fels kommt direkt unter deinen Fueen hoch, die
     anderen eng daneben */
  sfx('burrow'); showGameMessage('STEINSCHLAG!', 1.1);
  for (let i = 0; i < 4; i++) {
   const a = i === 0 ? 0 : Math.random() * Math.PI * 2, d = i === 0 ? 6 : 40 + Math.random() * 110;
   const fx = { kind: 'rock', x: T.x + Math.cos(a) * d, y: T.y + Math.sin(a) * d, r: 26 + Math.random() * 14, warn: .9, rise: .35, life: 2.2, t: 0, dmg: 15, fling: false, hitT: 0, ang: Math.random() * 6.28 };
   clampMap(fx, 60); state.earthFX.push(fx)
  }
  return
 }
 if (kind === 'cracks') {
  /* (2) ERDRISS (Hugo #92): EIN RIESIGER Riss bricht GENAU in deine
     Richtung auf (mit Vorwarnung) — daneben reissen ein paar KLEINERE auf */
  sfx('burrow'); showGameMessage('ERDRISS!', 1.1);
  const a0 = Math.atan2(T.y - b.y, T.x - b.x);
  state.earthFX.push({ kind: 'crack', x: b.x + Math.cos(a0) * b.r * .9, y: b.y + Math.sin(a0) * b.r * .9, a: a0, len: 520, w: 26, big: true, warn: .85, life: 1.8, t: 0, dmg: 16, hitT: 0 });
  for (const off of [-.42, .4, -.8, .78]) {
   state.earthFX.push({ kind: 'crack', x: b.x + Math.cos(a0) * b.r * .6, y: b.y + Math.sin(a0) * b.r * .6, a: a0 + off + (Math.random() - .5) * .12, len: 120 + Math.random() * 70, w: 9, warn: .55 + Math.random() * .2, life: 1.5, t: 0, dmg: 10, hitT: 0 })
  }
  return
 }
 if (kind === 'roots') {
  /* (3) WURZELN (Hugo #92): OHNE Kopf — spitze Wurzeln, die sich beim
     Laufen SCHLAENGELN und BIEGEN; Treffer = 15 dmg + 5s eingefroren */
  sfx('burrow'); showGameMessage('WURZELN VERFOLGEN DICH — LAUF!', 1.4);
  for (let i = 0; i < 2; i++) {
   const pa = b.angle + Math.PI / 2 * (i ? 1 : -1);
   const rx = b.x + Math.cos(pa) * (b.r * .6), ry = b.y + Math.sin(pa) * (b.r * .6);
   state.earthFX.push({ kind: 'root', x: rx, y: ry, hx: rx, hy: ry, r: 15, speed: EARTH_ROOT_SPEED, life: 7, t: 0, trail: [], hitT: 0, a: Math.atan2(T.y - ry, T.x - rx), wob: Math.random() * 6.28 })
  }
  return
 }
 if (kind === 'roar') {
  /* (5) SCHREI (Hugo #92): man HOERT den Schrei — der Text-Banner oben
     bleibt weg! Die Felsen-Reihe ist EXAKT UMGEDREHT: am naechsten am
     Drachen der KLEINSTE, in deine Richtung immer GROESSER.
     Beruehrung = Schaden + WEGSCHLEUDERN */
  sfx('scream');
  const a0 = Math.atan2(T.y - b.y, T.x - b.x);
  const sizes = [40, 50, 62, 74]; /* (Hugo #92) nah am Drachen klein -> zu dir gross */
  for (let i = 0; i < 4; i++) {
   const d = 190 + i * 140;
   const fx = { kind: 'rock', x: b.x + Math.cos(a0) * d, y: b.y + Math.sin(a0) * d, r: sizes[i], warn: 1.0, rise: .4, life: 2.4, t: 0, dmg: 20, fling: true, hitT: 0, ang: a0 + (Math.random() - .5) * .4 };
   clampMap(fx, 60); state.earthFX.push(fx)
  }
  return
 }
 if (kind === 'stomp') {
  /* (7) STAMPFER: grosser Strahl als Vorwarnung, teilt sich in 2 Richtungen
     und spriesst wie ein BAUM (Y-Form) — danach Wurzeln dort;
     Treffer = 15 dmg + 5s eingefroren (kein Angriff/kein Dash) */
  sfx('hop'); showGameMessage('STAMPFER! WEG VOM BODEN!', 1.4);
  const a0 = Math.atan2(T.y - b.y, T.x - b.x);
  /* (Hugo #93) Eine WURZEL, die sich rekursiv teilt: 1 -> 2 -> 2 -> 2 (mal 3) */
  state.earthFX.push({ kind: 'stomp', x: b.x, y: b.y, a: a0, L: 620, warn: 1.15, active: 2.6, t: 0, hitT: 0 });
  return
 }
 if (kind === 'giantRoot') {
  /* (8) RIESENWURZEL: waechst aus dem Boden und SCHLAEGT nach dir */
  sfx('burrow'); showGameMessage('RIESENWURZEL!', 1.2);
  state.earthFX.push({ kind: 'giant', x: T.x, y: T.y, r: 62, /* (Hugo #92) GROESSER */ warn: .95, t: 0, life: 2.3, hit: false, ang: Math.random() * 6.28 });
  return
 }
 if (kind === 'shield') {
  /* (6) RANKENSCHILD: gruenes Schutzschild aus Ranken/Wurzeln (120 HP),
     SOLANGE es steht heilt er sich 10 HP/s (Heilung in updateEarthDragon) */
  b.shield = 120; sfx('seed');
  showGameMessage('RANKENSCHILD! ER HEILT SICH!', 1.6);
  for (let i = 0; i < 26; i++)particle(b.x + (Math.random() - .5) * b.r * 2, b.y + (Math.random() - .5) * b.r * 2, '#7dff3f', 3 + Math.random() * 4);
  return
 }
 if (kind === 'nearVine') {
  /* (4) RANKEN-SCHLAG in der Naehe: kurzer, schneller Ranken-Hieb */
  sfx('whip');
  const a0 = Math.atan2(T.y - b.y, T.x - b.x);
  state.earthFX.push({ kind: 'vineWhip', x: b.x, y: b.y, a: a0, len: 240, warn: .5, life: .9, t: 0, dmg: 18, hit: false });
 }
}

/* ---------- Boss-Update ---------- */
export function updateEarthDragon(b, dt) {
 b.wobble += dt * 2.6; b.flash = Math.max(0, b.flash - dt);
 b.attackCd = Math.max(0, b.attackCd - dt); b.whipCd = Math.max(0, b.whipCd - dt);
 /* RANKENSCHILD-HEILUNG (Hugo #70): 10 HP/s solange das Schild (120 HP) haelt */
 if (b.shield > 0) {
  b.hp = Math.min(b.maxHp, b.hp + 10 * dt);
  if (Math.random() < dt * 7) particle(b.x + (Math.random() - .5) * b.r * 1.6, b.y + (Math.random() - .5) * b.r * 1.6, '#7dff3f', 3)
 }
 const T = duelTargetOf(b);
 const dx = T.x - b.x, dy = T.y - b.y, d = Math.hypot(dx, dy) || 1;
 b.angle = Math.atan2(dy, dx);
 /* Er KRABBELT langsam umher (baumartig) — Abstand ~330 */
 const desired = 330, sp = 88;
 if (d > desired + 40) { b.x += dx / d * sp * dt; b.y += dy / d * sp * dt }
 else if (d < desired - 40) { b.x -= dx / d * sp * .7 * dt; b.y -= dy / d * sp * .7 * dt }
 else { const orbit = Math.sin(state.elapsed * .9) * .5; b.x += Math.cos(b.angle + Math.PI / 2) * sp * .5 * orbit * dt; b.y += Math.sin(b.angle + Math.PI / 2) * sp * .5 * orbit * dt }
 clampMap(b, 110);
 const noAttack = state.peace && T === state.player;
 if (noAttack) return;
 /* (4) RANKEN-SCHLAG, wenn du zu nah bist */
 if (d < b.r + T.r + 170 && b.whipCd <= 0) { earthAttack(b, 'nearVine'); b.whipCd = 3.2 }
 /* Zyklus der grossen Attacken */
 if (b.attackCd <= 0) {
  const kind = b.rotation[b.rotIdx % b.rotation.length];
  b.rotIdx++;
  earthAttack(b, kind);
  b.attackCd = 2.6 + Math.random() * 1.2
 }
 /* KONTAKT-Schaden (der dreckige Rumpf) */
 if (d < T.r + b.r * .6 && b.attackCd > 1.8) {
  if (T === state.player) damagePlayer(16);
  b.attackCd = 1.6
 }
}

/* ---------- FX-Update: Steine, Risse, Wurzeln, Stampfer, Riesenwurzel ---------- */
export function updateEarthFX(dt) {
 const p = state.player;
 for (let i = state.earthFX.length - 1; i >= 0; i--) {
  const f = state.earthFX[i];
  f.t += dt; f.hitT = Math.max(0, (f.hitT || 0) - dt);
  if (f.kind === 'rock') {
   /* Warnung → Steig raus → Aktiv (Beruehrung = Schaden [+ Schleudern]) */
   const activeFrom = f.warn + f.rise * .5;
   if (f.t > activeFrom && f.t < f.warn + f.rise + f.life && f.hitT <= 0 &&
       Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.r * .6) {
    damagePlayer(f.dmg);
    if (f.fling) { flingPlayer(f.x, f.y, 1200); showGameMessage('WEGMITDIR!', .8) }
    f.hitT = 1.1;
    for (let q = 0; q < 10; q++)particle(p.x, p.y, '#8a7a5a', 3 + Math.random() * 3)
   }
   if (f.t > f.warn + f.rise + f.life) { state.earthFX.splice(i, 1); continue }
   if (f.t > f.warn && Math.random() < dt * 22) particle(f.x + (Math.random() - .5) * f.r * 2, f.y + f.r * .3, '#6b5335', 3 + Math.random() * 4)
  } else if (f.kind === 'crack') {
   /* (Hugo #93) zackiger Riss-Verlauf: Treffer + Partikel entlang des Pfads */
   const path = crackPathOf(f);
   if (f.t > f.warn && f.t < f.warn + f.life && f.hitT <= 0) {
    for (let q = 1; q < path.length; q++) {
     if (pointSegmentDistance(p.x, p.y, path[q - 1][0], path[q - 1][1], path[q][0], path[q][1]) < (f.w || 9) * .6 + 18 + p.r) {
      damagePlayer(f.dmg); f.hitT = .9; break
     }
    }
   }
   if (f.t > f.warn && f.t < f.warn + f.life && Math.random() < dt * 14) {
    const pt = path[Math.floor(Math.random() * path.length)];
    particle(pt[0], pt[1], '#3d2c16', 3)
   }
   if (f.t > f.warn + f.life) { state.earthFX.splice(i, 1); continue }
  } else if (f.kind === 'root') {
   /* WURZEL verfolgt dich — aber DU bist ein bisschen schneller */
   f.life -= dt;
   if (f.life <= 0) { state.earthFX.splice(i, 1); continue }
   const dx = p.x - f.hx, dy = p.y - f.hy, d = Math.hypot(dx, dy) || 1;
   /* (Hugo #92) Die GANZE Wurzel BIEGT sich: Steuerung in Richtung Ziel +
      Schlaengel-Schwung — die Spur wird zur gewellten Wurzel */
   const want = Math.atan2(dy, dx);
   let diff = want - (f.a || want);
   while (diff > Math.PI) diff -= Math.PI * 2;
   while (diff < -Math.PI) diff += Math.PI * 2;
   f.a = (f.a || want) + Math.max(-2.4 * dt, Math.min(2.4 * dt, diff * 2.6 * dt)) + Math.sin(f.t * 4.6 + f.wob) * 2.2 * dt;
   f.hx += Math.cos(f.a) * f.speed * dt; f.hy += Math.sin(f.a) * f.speed * dt;
   f.hx = Math.max(40, Math.min(MAP.w - 40, f.hx)); f.hy = Math.max(40, Math.min(MAP.h - 40, f.hy));
   f.trail.push({ x: f.hx, y: f.hy });
   if (f.trail.length > 40) f.trail.shift(); /* (Hugo #93) ganzer Koerper */
   if (f.hitT <= 0 && Math.hypot(p.x - f.hx, p.y - f.hy) < f.r + p.r * .5) {
    damagePlayer(15); freezePlayer('VON DER WURZEL EINGEFROREN!');
    f.hitT = 1.4;
    for (let q = 0; q < 12; q++)particle(p.x, p.y, '#9fd8ff', 3)
   }
   if (Math.random() < dt * 10) particle(f.hx, f.hy, '#4a7a2a', 3)
  } else if (f.kind === 'stomp') {
   /* (Hugo #93) Wurzel-BAUM: Treffer, wenn du ein beliebiges Segment beruehrst */
   const segs = stompSegsOf(f);
   if (f.playerCast) {
    /* (Hugo #97) WURZELBAENDIGER: die Wurzel gehoert dem SPIELER — sie trifft
       den BOSS: 100 Schaden + VERLANGSAMUNG (slowT: Bewegung + Cooldowns).
       Der Spieler selbst friert NICHT an seiner eigenen Wurzel. */
    if (f.t > f.warn * .35 && f.t < f.warn + f.active && f.hitT <= 0) {
     /* (Hugo #102) Die Wurzel spriesst NUR in BLICKRICHTUNG aus (kein Auto-Ziel
        mehr) und trifft das ERSTE Gegner-Stueck, das sie beruehrt — gemessen am
        Abstand zum Spries-Punkt: kleine Schlange, Mini-Pflanze, TURM (Hugo:
        "ich kann mit der neuen klasse, den tuermen kein schaden machen" — das
        Auto-Ziel hatte fast nie den Turm gewaehlt!) oder Boss. Nur EIN Gegner
        pro Angriff — alles andere bleibt unberuehrt (kein Kollateral). */
     const segHit = (x, y, r) => { let bd = Infinity; for (const g of segs) { const d = pointSegmentDistance(x, y, g.x1, g.y1, g.x2, g.y2); if (d < g.w * .7 + r && d < bd) bd = d } return bd };
     let best = null, bestKind = null, bestD = Infinity;
     const consider = (o, kind, r) => { const d = segHit(o.x, o.y, r); if (d < Infinity) { const dd = Math.hypot(o.x - f.x, o.y - f.y); if (dd < bestD) { bestD = dd; best = o; bestKind = kind } } };
     for (const a of state.smallSnakes) { if (a.destroyed) continue; consider(a, 'food', a.r) }
     for (const a of state.miniPlants) { if (a.dead) continue; consider(a, 'mini', a.r) }
     for (const t of state.infernoTowers) { if (t.destroyed) continue; consider(t, 'tower', t.r) }
     for (const b of state.bosses) { if (!b.alive || b.hidden) continue; consider(b, 'boss', b.r) }
     if (best) {
      if (bestKind === 'food') damageSmallSnake(best, f.dmg || 100);
      else if (bestKind === 'mini') damageMiniPlant(best, f.dmg || 100);
      else if (bestKind === 'tower') damageTower(best, f.dmg || 100);
      else { damageBoss(best, f.dmg || 100); if(!(best.invulnerable&&(best.type==='tankAxe'||best.type==='tankHammer'))) best.slowT = 4; sfx('sling'); showGameMessage(best.slowT?'BOSS VERLANGSAMT!':'TANK UNVERWUNDBAR — KEIN EFFEKT!', .9) }
      f.hitT = 1.5;
      for (let q = 0; q < 12; q++) particle(best.x, best.y, '#4a7a2a', 3 + Math.random() * 3);
     }
    }
   } else if (f.t > f.warn * .35 && f.t < f.warn + f.active && f.hitT <= 0) {
    for (const g of segs) {
     if (pointSegmentDistance(p.x, p.y, g.x1, g.y1, g.x2, g.y2) < g.w * .7 + p.r) {
      damagePlayer(15); freezePlayer('VOM STAMPFER EINGEFROREN — 5s KEIN ANGRIFF/DASH!');
      f.hitT = 1.5; break
     }
    }
   }
   if (f.t > f.warn * .35 && f.t < f.warn + f.active && Math.random() < dt * 16) {
    const g = segs[Math.floor(Math.random() * segs.length)], u = Math.random();
    particle(g.x1 + (g.x2 - g.x1) * u, g.y1 + (g.y2 - g.y1) * u, '#4a7a2a', 3 + Math.random() * 3)
   }
   if (f.t > f.warn + f.active + .6) { state.earthFX.splice(i, 1); continue }
  } else if (f.kind === 'giant') {
   if (!f.hit && f.t > f.warn + .55) {
    f.hit = true; sfx('sling'); state.screenShake = 12;
    if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + 80) {
     damagePlayer(20); flingPlayer(f.x, f.y, 1250);
     for (let q = 0; q < 14; q++)particle(p.x, p.y, '#6b5335', 4)
    }
    for (let q = 0; q < 24; q++)particle(f.x + (Math.random() - .5) * f.r * 2.4, f.y + (Math.random() - .5) * f.r, '#8a7a5a', 3 + Math.random() * 5)
   }
   if (f.t > f.life) { state.earthFX.splice(i, 1); continue }
  } else if (f.kind === 'vineWhip') {
   if (!f.hit && f.t > f.warn && f.t < f.warn + .4 &&
       pointSegmentDistance(p.x, p.y, f.x, f.y, f.x + Math.cos(f.a) * f.len, f.y + Math.sin(f.a) * f.len) < 30 + p.r) {
    f.hit = true; damagePlayer(f.dmg);
    for (let q = 0; q < 10; q++)particle(p.x, p.y, '#4a7a2a', 3)
   }
   if (f.t > f.warn + f.life) { state.earthFX.splice(i, 1); continue }
  }
 }
}
