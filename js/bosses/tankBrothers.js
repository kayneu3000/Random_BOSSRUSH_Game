import { state } from "../state.js?v=156";
import { TANK_BROTHER_HP, TANK_VULN_TIME, TANK_DMG } from "../config.js?v=156";
import { damagePlayer, particle } from "../entities.js?v=156";
import { showGameMessage } from "../ui.js?v=156";
import { sfx } from "../audio.js?v=156";

/* TANK BROTHERS — finaler Level-2-Boss im Thronsaal.
   Zwei vollgepanzerte, grosse, langsame Waerchter vor dem leeren Thron.
   AXE-Brother: Slash (Bodenriss + Steine), Spin-Throw (Axt prallt 3x ab, steckt
   in der Wand, er springt hin — Schatten waechst/schrumpft — landet mit Delle),
   Ram (Axt in den Boden -> Schockwelle), 60°-Kegel-Schockwelle, einfacher Schwung.
   HAMMER-Brother: Slam (Riesenkrater + Steine in alle Richtungen), Slam-Launch
   (wegschleudern, zweiter Slam, dann Sprung auf dich), 3 Schockwellen, Spin-Catch,
   Wandwurf (Delle + Krater, er springt hin und zieht den Hammer raus), Fensterwurf
   (Fenster zerspringt in Scherben, Hammer kommt durchs gegenueberliegende Fenster
   wieder rein und der Tank faengt ihn), einfacher Schwung.
   KOMBI: beide schlagen in eine Richtung -> Boden spaltet sich, Risse treffen sich
   -> Riesenspalte schleudert Steine; danach 7s Waffen im Boden = VERWUNDBAR. */

const AXE_ATKS = ['slash', 'spinThrow', 'ram', 'cone', 'swing'];
const HAMMER_ATKS = ['slam', 'slamLaunch', 'triple', 'spinCatch', 'wallThrow', 'windowThrow', 'swing'];

export function createTankBrothers(cx, cy) {
 state.tankFX = [];
 state.tankCombo = { cd: 30 };
 for (const [kind, dx] of [['tankAxe', -170], ['tankHammer', 170]]) {
  state.bosses.push({
   id: ++state.spawnId, type: kind, kind, x: cx + dx, y: cy, r: 62,
   hp: TANK_BROTHER_HP, maxHp: TANK_BROTHER_HP, vx: 0, vy: 0,
   angle: -Math.PI / 2, wobble: Math.random() * 6.28, alive: true, flash: 0,
   mode: 'guard', windup: 0, atk: '', atkT: 0, atkDur: 0, cool: 4 + Math.random() * 2.5,
   invulnerable: true, vulnT: 0, airT: 0, leapFrom: null, leapTo: null, shadowSc: 1,
   stuckWeapon: false, spinSpeed: 0, hitCd: 0, axeStuck: null
  })
 }
 showGameMessage('DIE TANK BROTHERS! UNVERWUNDBAR — WARTE AUF IHRE KOMBI!', 3)
}

function otherBrother(b) { return state.bosses.find(q => q.alive && q.type !== b.type && (q.type === 'tankAxe' || q.type === 'tankHammer')) || null }

function spawnStones(x, y, n, dmg, speed) {
 for (let i = 0; i < n; i++) {
  const a = Math.random() * Math.PI * 2;
  state.enemyProjectiles.push({ x, y, vx: Math.cos(a) * (speed || 320), vy: Math.sin(a) * (speed || 320), r: 7 + Math.random() * 5, life: 2.2, damage: dmg, type: 'stone', age: 0 })
 }
}

/* HUGO #152: Schockwelle LANGSAMER (dur .7 -> 1.05) und Kegel langsamer
   (.45 -> .7) — man sieht beide jetzt deutlich besser kommen. */
function shockwave(x, y, maxR, dmg) { state.tankFX.push({ kind: 'shock', x, y, r: 10, maxR, dmg, t: 0, dur: 7.2, hitDone: false }) } /* ALLE Schockwellen gleich langsam (7.2s) */
function coneWave(x, y, ang, dmg) { state.tankFX.push({ kind: 'cone', x, y, ang, spread: Math.PI / 2.4, r: 10, maxR: Math.hypot(state.arena.w, state.arena.h), dmg, t: 0, dur: 1.0 }) }
function crackLine(x, y, ang, len, dmg) { state.tankFX.push({ kind: 'crack', x, y, ang, len, dmg, t: 0, dur: .6 }) }
function dent(x, y, r, dmg) { state.tankFX.push({ kind: 'dent', x, y, r, dmg, t: 0, dur: .5, hitDone: false }) }
function crater(x, y, r, dmg) { state.tankFX.push({ kind: 'crater', x, y, r, dmg, t: 0, dur: .6, hitDone: false }); sfx('explosion') } /* KEIN Kamera-Shake — bleibt ruhig */
function shatterWindow(side) { state.tankFX.push({ kind: 'window', side, t: 0, dur: 1.2 }); for (let i = 0; i < 24; i++) { /* HUGO #152: MEHR Glas-Scherben (10 -> 24) */ const A = state.arena; const wy = A.h * .35 + Math.random() * A.h * .3; const wx = side === 'left' ? 42 : A.w - 42; const a = side === 'left' ? Math.PI + (Math.random() - .5) * 1.6 : (Math.random() - .5) * 1.6; state.enemyProjectiles.push({ x: wx, y: wy, vx: Math.cos(a) * (420 + Math.random() * 320), vy: Math.sin(a) * (420 + Math.random() * 320) - 80, r: 5 + Math.random() * 4, life: 2.4, damage: TANK_DMG.shard, type: 'shard', age: 0 }) } sfx('glass') }

function startAttack(b, atk) {
 b.atk = atk; b.mode = 'windup'; b.windup = .9; b.atkT = 0;
 b.atkDur = { slash: .7, spinThrow: 2.4, ram: .8, cone: .7, swing: .5, slam: .7, slamLaunch: 1.6, triple: 1.4, spinCatch: 2.0, wallThrow: 1.6, windowThrow: 2.2 }[atk] || .7
}

const ATK_NAMES = { slash:'AXT-HIEB', ram:'RAMM + SCHOCKWELLE', cone:'KEGEL-SCHOCKWELLE (2s Vorwarnung)', swing:'NAHKAMPF', spinThrow:'AXT-WURF (prallt 7x ab)', spinCatch:'AXT-WURF + FANGEN', slam:'BODEN-SLAM', slamLaunch:'SLAM + RÜCKSTOSS', triple:'3x SCHOCKWELLE (LANGSAM)', wallThrow:'HAMMER-WURF (WAND)', windowThrow:'HAMMER-WURF (FENSTER)' };
function setAtkLabel(t){ const el = document.getElementById('atkLabel'); if (el) { el.textContent = t; el.style.opacity = t ? 1 : 0 } }
function executeAttack(b) {
 setAtkLabel(ATK_NAMES[b.atk] || b.atk);
 const s = state;
 const p = state.player, pa = Math.atan2(p.y - b.y, p.x - b.x);
 b.angle = pa;
 const fx = b.x + Math.cos(pa) * (b.r + 30), fy = b.y + Math.sin(pa) * (b.r + 30);
 switch (b.atk) {
  case 'slash':
   crackLine(fx, fy, pa, state.arena.w, TANK_DMG.slashCrack);
   for (let i = 0; i < 10; i++) { const sa = pa + Math.PI / 2 + (i - 1.5) * .5; state.enemyProjectiles.push({ x: fx, y: fy, vx: Math.cos(sa) * 360, vy: Math.sin(sa) * 360, r: 8, life: 1.8, damage: TANK_DMG.stone, type: 'stone', age: 0 }) }
   sfx('swing'); break
  case 'ram': s.tankFX.push({ kind: 'warn', x: fx, y: fy, r: 90, t: 0, dur: .8, dmg: 0 }); shockwave(fx, fy, Math.hypot(s.arena.w, s.arena.h), TANK_DMG.shock); s.tankFX[s.tankFX.length-1].t = -.8; sfx('explosion'); break /* VORWARN-Ring, dann Schockwelle */
  case 'cone': s.tankFX.push({ kind: 'warnCone', x: b.x, y: b.y, ang: pa, spread: Math.PI / 2.4, r: 40, maxR: Math.hypot(s.arena.w, s.arena.h), t: 0, dur: 2.0 }); coneWave(b.x, b.y, pa, TANK_DMG.cone); s.tankFX[s.tankFX.length-1].t = -2.0; sfx('swing'); break /* 2s VORWARN-Sektor, dann Kegel */
  case 'swing':
   b.meleeHit = true; sfx('swing'); break
  case 'spinThrow': b.mode = 'spin'; b.spinSpeed = 2; b.spinT = 0; b.thrown = false; b.weaponOut = true; break /* Axt ist unterwegs — er hat keine mehr in der Hand */
  case 'spinCatch': b.mode = 'spin'; b.spinSpeed = 2; b.spinT = 0; b.thrown = false; b.catchAtEnd = true; break
  case 'slam': crater(fx, fy, 150, TANK_DMG.crater); spawnStones(fx, fy, 22, TANK_DMG.stone); break
  case 'slamLaunch': crater(fx, fy, 150, TANK_DMG.crater); spawnStones(fx, fy, 18, TANK_DMG.stone); const away = pa + Math.PI; b.vx = Math.cos(away) * 420; b.vy = Math.sin(away) * 420; b.mode = 'launch'; b.atkT = 0; b.atkDur = .6; break
  case 'triple': b.tripleN = 3; b.tripleT = 0; b.mode = 'triple'; b.atkT = 0; b.atkDur = 7.2; break
  case 'wallThrow': { const A = state.arena; const wx = (b.x < A.w / 2) ? 30 : A.w - 30; const wa = Math.atan2(A.h / 2 - b.y, wx - b.x); state.enemyProjectiles.push({ type: 'tankHammer', phase: 'wall', x: b.x, y: b.y, vx: Math.cos(wa) * 1500, vy: Math.sin(wa) * 1500, r: 18, life: 4, damage: TANK_DMG.axeThrow, owner: b, age: 0, myAxe: b.type === 'tankAxe' }); b.mode = 'waitThrow'; b.weaponOut = true; b.atkT = 0; b.atkDur = 1.6; break }
  case 'windowThrow': { const A = state.arena; const side = b.x < A.w / 2 ? 'left' : 'right'; const wx = side === 'left' ? 42 : A.w - 42; const wa = Math.atan2(A.h * .45 - b.y, wx - b.x); state.enemyProjectiles.push({ type: 'tankHammer', phase: 'window', side, x: b.x, y: b.y, vx: Math.cos(wa) * 1500, vy: Math.sin(wa) * 1500, r: 18, life: 5, damage: TANK_DMG.axeThrow, owner: b, age: 0 }); b.mode = 'waitThrow'; b.weaponOut = true; b.atkT = 0; b.atkDur = 2.2; break }
 }
}

function startLeap(b, tx, ty, dur, onLand) {
 b.mode = 'leap'; b.atkT = 0; b.atkDur = dur || .7;
 b.leapFrom = { x: b.x, y: b.y }; b.leapTo = { x: tx, y: ty }; b.onLand = onLand; b.midDent = false
}

export function updateTankBrothers(dt) {
 const s = state;
 if (!s.tankFX) s.tankFX = [];
 if (!s.tankCombo) s.tankCombo = { cd: 30 };
 const bros = s.bosses.filter(b => b.alive && (b.type === 'tankAxe' || b.type === 'tankHammer'));
 if (bros.length === 1 && !bros[0].soloBuff) { bros[0].soloBuff = true; bros[0].maxHp = 850; bros[0].hp = 850; bros[0].invulnerable = false; bros[0].vulnT = 9999; showGameMessage('LETZTER BRUDER: 850 HP, IMMER ANGREIFBAR!', 2.4) }
 /* KOMBI-ATTACKE: beide schlagen in eine Richtung -> Spalte -> 7s verwundbar */
 const c = s.tankCombo;
 if (bros.length === 2) {
  c.cd -= dt;
  if (c.cd <= 0 && !c.active) {
   c.active = true; c.t = 0;
   const A0 = s.arena;
   const pp = s.player; for (const b of bros) { b.mode = 'comboWalk'; b.atkT = 0; b.comboTarget = { x: Math.max(120, Math.min(A0.w-120, pp.x + (b.x < pp.x ? -320 : 320))), y: Math.max(120, Math.min(A0.h-120, pp.y)) } } /* um den SPIELER herum aufstellen */
   showGameMessage('DIE TANK BROTHERS STELLEN SICH AUF...', 2.2); setAtkLabel('KOMBI-ATTACKE!')
  }
  if (c.active) {
   c.t += dt;
   const w = bros.every(b => b.mode === 'comboWindup' && b.windup <= 0);
   if (w && !c.struck) {
    c.struck = true;
    const A = s.arena; const midX = s.player.x, midY = s.player.y; /* Spalte ZIELT auf den Spieler */
    for (const b of bros) {
     const dir = Math.atan2(midY - b.y, midX - b.x);
     s.tankFX.push({ kind: 'crack', x: b.x, y: b.y, ang: dir, len: Math.hypot(midX - b.x, midY - b.y) + 120, dmg: TANK_DMG.slashCrack, t: 0, dur: 1.2, big: true })
    }
    /* RIESENSPALTE am Spieler, waechst bis zum MAPRAND */
    s.tankFX.push({ kind: 'chasm', x: midX, y: midY, r: 110, t: 0, dur: 3.0, dmg: TANK_DMG.chasmStone, toEdge: true, ang: Math.atan2(midY - bros[0].y, midX - bros[0].x) }); /* Spalte in Zielrichtung */
    s.tankFX.push({ kind: 'crack', x: midX, y: midY, ang: 0, len: A.w, dmg: TANK_DMG.chasmStone, t: 0, dur: 1.8, big: true });
    s.tankFX.push({ kind: 'crack', x: midX, y: midY, ang: Math.PI / 2, len: A.h, dmg: TANK_DMG.chasmStone, t: 0, dur: 1.8, big: true });
    spawnStones(midX, midY, 40, TANK_DMG.chasmStone, 620);
    sfx('explosion'); /* KEIN Kamera-Shake */
    for (const b of bros) { b.mode = 'stuck'; b.vulnT = TANK_VULN_TIME; b.invulnerable = false; b.stuckWeapon = true; b.atkT = 0; b.atkDur = TANK_VULN_TIME }
    c.active = false; c.struck = false; c.cd = 34 + Math.random() * 14;
    showGameMessage('WAFFEN STECKEN! 7 SEKUNDEN ANGRIFFSMÖGLICH!', 2.6); setAtkLabel('SPALTE! 7s ANGRIFF!')
   }
  }
 }
 for (const b of bros) updateTankBrother(b, dt);
 /* Separation: nie ineinander stehen — bei Ueberlappung auseinander schieben */
 if (bros.length === 2) {
  const A = bros[0], B = bros[1], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = A.r + B.r + 10;
  if (d < min && d > 0.01) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push }
 }
 /* FX (Risse, Schockwellen, Dellen, Krater, Fenster, Spalte) */
 for (const f of s.tankFX) {
  f.t += dt;
  if (f.kind === 'shock' || f.kind === 'cone') {
   f.r = Math.max(0, 10 + (f.maxR - 10) * Math.max(0, Math.min(1, f.t / f.dur)));
   /* Schaden NUR wenn die expandierende Welle den Spieler kreuzt (pro Frame pruefen) */
   if (!f.hitDone && f.t < f.dur) {
    const p = s.player, d = Math.hypot(p.x - f.x, p.y - f.y);
    if (d < f.r + p.r) {
     f.hitDone = true;
     if (f.kind === 'shock') damagePlayer(f.dmg);
     else { let da = Math.atan2(p.y - f.y, p.x - f.x) - f.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < f.spread / 2) damagePlayer(f.dmg); else f.hitDone = false }
    }
   }
  }
  if (f.kind === 'chasm' && !f.hitDone && f.t > .12) {
   f.hitDone = true;
   const p = s.player, a = (f.ang || 0) - Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a);
   const perp = Math.abs((p.x - f.x) * dy - (p.y - f.y) * dx); /* Abstand zur Spalt-Linie */
   const along = (p.x - f.x) * dx + (p.y - f.y) * dy;
   const len = (f.toEdge ? Math.max(s.arena.w, s.arena.h) * 1.35 : f.r * 3.8);
   if (Math.abs(along) < len / 2 && perp < f.r * .45 + p.r) damagePlayer(f.dmg) /* nur IN der Spalte, nicht im Umkreis */
  }
  if ((f.kind === 'dent' || f.kind === 'crater') && !f.hitDone && f.t > .12) {
   f.hitDone = true;
   const p = s.player;
   if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.r) damagePlayer(f.dmg)
  }
  if (f.kind === 'crack' && !f.hitDone && f.t > .2) {
   f.hitDone = true;
   const p = s.player, ex = f.x + Math.cos(f.ang) * f.len / 2, ey = f.y + Math.sin(f.ang) * f.len / 2;
   const dx = Math.cos(f.ang), dy = Math.sin(f.ang), l2 = f.len * f.len;
   const tt = Math.max(0, Math.min(1, ((p.x - f.x) * dx + (p.y - f.y) * dy) / l2));
   const cx2 = f.x + dx * f.len * tt, cy2 = f.y + dy * f.len * tt;
   if (Math.hypot(p.x - cx2, p.y - cy2) < 26 + p.r) damagePlayer(f.dmg)
  }
 }
 s.tankFX = s.tankFX.filter(f => f.t < f.dur + .4);
 /* Spring-Mechanik: Axt steckt in der Wand -> Brother springt hin */
 for (const b of bros) if (b.axeStuck && b.mode !== 'leap' && b.mode !== 'stuck') {
  startLeap(b, b.axeStuck.x, b.axeStuck.y, .7, () => {
   dent(b.axeStuck.x, b.axeStuck.y, 80, TANK_DMG.dent);
   spawnStones(b.axeStuck.x, b.axeStuck.y, 6, TANK_DMG.stone, 300);
   for (const p of s.enemyProjectiles) if (p.type === 'tankAxe' && p.stuck) p.life = 0;
   b.axeStuck = null; b.stuckWeapon = false; b.weaponOut = false; /* Waffe wieder in der Hand */
  })
 }
}

function updateTankBrother(b, dt) {
 const s = state, p = s.player;
 b.wobble += dt * 2;
 if (b.flash > 0) b.flash -= dt;
 if (b.hitCd > 0) b.hitCd -= dt;
 if (b.vulnT > 0) { b.vulnT -= dt; if (b.vulnT <= 0) { b.invulnerable = true; b.stuckWeapon = false; showGameMessage('TANK BROTHERS WIEDER GEPANZERT!', 2) } }
 /* langsame Verfolgung */
 if ((b.mode === 'guard' || b.mode === 'idle') && p.hp > 0) {
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  if (d > b.r + p.r + 60) { const a = Math.atan2(p.y - b.y, p.x - b.x); const sp = 55; b.x += Math.cos(a) * sp * dt; b.y += Math.sin(a) * sp * dt; b.angle = a; b.walking = true } else b.walking = false
  b.x = Math.max(b.r, Math.min(s.arena.w - b.r, b.x)); b.y = Math.max(b.r, Math.min(s.arena.h - b.r, b.y)); /* nie aus der Arena laufen */
 }
 if (b.mode === 'windup') {
  b.windup -= dt;
  if (b.windup <= 0) { executeAttack(b); if (b.mode === 'windup') { b.mode = 'attack'; b.atkT = 0 } }
  return
 }
 if (b.mode === 'comboWalk') {
  const t = b.comboTarget || { x: s.arena.w / 2, y: s.arena.h * .3 };
  const d = Math.hypot(t.x - b.x, t.y - b.y);
  if (d > 24) { const a = Math.atan2(t.y - b.y, t.x - b.x); b.x += Math.cos(a) * 105 * dt; b.y += Math.sin(a) * 105 * dt; b.angle = a; b.walking = true }
  else { b.walking = false; b.mode = 'comboWindup'; b.windup = 1.9; b.atkT = 0; b.angle = Math.atan2(s.player.y - b.y, s.player.x - b.x) } /* richtet sich auf den SPIELER */
  return
 }
 if (b.mode === 'comboWindup') { b.windup -= dt; if (b.windup > 0) return; return }
 if (b.mode === 'stuck') { b.atkT += dt; if (b.atkT >= b.atkDur) { b.mode = 'guard'; b.cool = 3 } return }
 if (b.mode === 'attack' || b.mode === 'spin' || b.mode === 'launch' || b.mode === 'triple' || b.mode === 'waitThrow' || b.mode === 'leap') {
  b.atkT += dt;
  if (b.mode === 'spin') {
   b.spinSpeed = Math.min(11, b.spinSpeed + dt * 9); b.spinT += dt;
   b.angle += b.spinSpeed * dt;
   const d = Math.hypot(p.x - b.x, p.y - b.y);
   if (d > b.r + p.r + 10) { const a = Math.atan2(p.y - b.y, p.x - b.x); b.x += Math.cos(a) * 70 * dt; b.y += Math.sin(a) * 70 * dt }
   if (d < b.r + p.r + 6 && b.hitCd <= 0) { damagePlayer(TANK_DMG.spin); b.hitCd = .8 }
   if (b.spinT > 1.2 && !b.thrown) {
    b.thrown = true;
    if (b.catchAtEnd) { shockwave(b.x, b.y, Math.hypot(state.arena.w, state.arena.h) * .7, TANK_DMG.shock); b.mode = 'attack'; b.atkT = 0; b.atkDur = .4 }
    else { const a = Math.atan2(p.y - b.y, p.x - b.x); s.enemyProjectiles.push({ type: 'tankAxe', x: b.x, y: b.y, vx: Math.cos(a) * 1400, vy: Math.sin(a) * 1400, r: 16, life: 6, damage: TANK_DMG.axeThrow, owner: b, bounces: 0, age: 0 }); b.mode = 'attack'; b.atkT = 0; b.atkDur = .5 }
   }
  }
  if (b.mode === 'launch' && b.atkT > .5 && !b.secondSlam) { b.secondSlam = true; crater(b.x, b.y, 90, TANK_DMG.crater); spawnStones(b.x, b.y, 8, TANK_DMG.stone, 300); startLeap(b, p.x, p.y, .5, () => dent(b.x, b.y, 70, TANK_DMG.dent)) }
  if (b.mode === 'triple' && b.tripleN > 0 && b.atkT > (3 - b.tripleN) * 2.4) { b.tripleN--; state.tankFX.push({ kind: 'shock', x: b.x, y: b.y, r: 10, maxR: Math.hypot(state.arena.w, state.arena.h) * .85, dmg: TANK_DMG.shock, t: 0, dur: 7.2, hitDone: false }) } /* 3 Schockwellen: 3x SO LANGSAM (7.2s, Abstand 2.4s) */
  if (b.mode === 'leap') {
   const k = Math.min(1, b.atkT / b.atkDur);
   b.x = b.leapFrom.x + (b.leapTo.x - b.leapFrom.x) * k;
   b.y = b.leapFrom.y + (b.leapTo.y - b.leapFrom.y) * k;
   b.shadowSc = 1 + Math.sin(Math.PI * k) * .9; /* Schatten waechst in der Luft, schrumpft beim Landen */
   b.airLift = Math.sin(Math.PI * k) * 90;
   if (k >= .5 && !b.midDent) { b.midDent = true; crackLine(b.x, b.y, Math.atan2(p.y-b.y,p.x-b.x), 160, TANK_DMG.slashCrack); spawnStones(b.x, b.y, 8, TANK_DMG.stone, 300) }
   if (k >= 1) { b.shadowSc = 1; b.airLift = 0; b.midDent = false; const cb = b.onLand; b.onLand = null; b.mode = 'guard'; b.cool = 5 + Math.random() * 2; if (cb) cb() }
  }
  if (b.mode === 'attack' && b.meleeHit) {
   b.meleeHit = false;
   const d = Math.hypot(p.x - b.x, p.y - b.y);
   let da = Math.atan2(p.y - b.y, p.x - b.x) - b.angle; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
   if (d < b.r + p.r + 55 && Math.abs(da) < 1.0) damagePlayer(TANK_DMG.swing)
  }
  if (b.atkT >= b.atkDur) {
   if (b.mode === 'attack' || b.mode === 'spin' || b.mode === 'launch' || b.mode === 'triple' || b.mode === 'waitThrow') { b.mode = 'guard'; b.cool = 4.5 + Math.random() * 3; b.secondSlam = false; b.catchAtEnd = false; b.walking = false; setAtkLabel('') }
  }
  return
 }
 /* guard: naechste Attacke waehlen */
 b.cool -= dt;
 if (b.cool <= 0 && p.hp > 0) {
  const list = b.type === 'tankAxe' ? AXE_ATKS : HAMMER_ATKS;
  startAttack(b, list[Math.floor(Math.random() * list.length)])
 }
}
