/* MORPH (Hugo #67): "morph <boss>" — DU wirst selbst zum Boss.
   Gleiche Stats, gleiches Aussehen, eigene Faehigkeiten (Attack-Button = Grund-
   attacke des Bosses, Morph-Button = Spezial-Faehigkeit). Die Gegner-Bosse
   reagieren mit ihren eigenen Spezial-Regeln auf deine Form:
   - SLIME:   Dash in Joystick-Richtung, nach JEDEM Dash 2s bewegungslos,
              Dash macht bei Beruehrung Schaden. SPLIT: 2 Mini-Slimes kaempfen
              fuer dich mit, du steuerst einen (den Haupt-Body).
   - DRAGON:  Deine 4 Inferno-Tuerme erscheinen beim Morphen. Der Gegner-Boss
              jagt zunaechst DEINE Tuerme und zerstoert sie — solange sie stehen,
              bist du am Boden festgewurzelt. Danach jagt ER dich 10 Sekunden
              (jetzt darfst du fliegen), dann erwachen deine Tuerme wieder.
   - GUNBALL: Deine Patronen werden bei jedem Schuss ZUFAELLIG bestimmt (alle
              Waffen-Klassen). Die Gegner-Bosse weichen aus, solange du im
              Angriffs-Modus bist — nur in deiner kurzen Verwundbar-Phase
              truhen sie auf dich.
   - SHADOW:  3 Phasen nach DEINEM HP: Phase 1 greifen dich die Bosse direkt an,
              Phase 2 weichen sie erst aus und stossen dann im Anlauf an,
              Phase 3 (wie beim Drachen) gehen sie auf deine Tuerme.
   - SNAKE:   Es spawnen kleine Schlangen — DU musst sie essen, sonst hinderst
              du. Der Gegner-Boss frisst/zerstoert sie dir weg. Deine Haut
              folgt dir als Bodyguard, jagt selbst und sammelt auch Futter.
   - PLANT:   Du kannst dich NICHT bewegen, hast aber alle Faehigkeiten
              (Ranken, Saeure, Minis). Der Gegner greift dich und deine
              Beschwoerungen ununterbrochen an.
   "morph normal" macht die Rueckwandlung zur Klasse. */
import { state } from "./state.js?v=100";
import { BULLET_STATS, classes } from "./config.js?v=100";
import { $ } from "./utils.js?v=100";
import { showGameMessage } from "./ui.js?v=100";
import { damageBoss, damageTower, damagePlayer, particle } from "./entities.js?v=100";
import { createTowers } from "./bosses/dragon.js?v=100";
import { spawnSmallSnake } from "./bosses/snake.js?v=100";
import { createMiniPlant, damageMiniPlant } from "./bosses/plant.js?v=100";
import { sfx } from "./audio.js?v=100";
import { pointSegmentDistance, rayMapLength } from "./utils.js?v=100";
import { getInput } from "./input.js?v=100";

export const MORPH_STATS = {
 slime:  { hp: 1600, r: 64, speed: 430, cool: .8,  atk: 'SLIME-DASH',        ability: 'SPLIT',           icon: '\u{1F535}', label: 'SLIME' },
 dragon: { hp: 700, r: 58, speed: 215, cool: 1.1, atk: 'FEUERBALL',        ability: 'INFERNO-STRAHL',  icon: '\u{1F409}', label: 'FEUERDRACHE' },
 gunball:{ hp: 1000, r: 60, speed: 170, cool: .4,  atk: 'WAFFE',            ability: 'SCHUSS-SALVE',    icon: '\u2699',    label: 'GUNBALL' },
 shadow: { hp: 500,  r: 52, speed: 370, cool: .7,  atk: 'WURF',             ability: 'STERNEN-FONT\u00c4NE', icon: '\u{1F311}', label: 'SCHATTEN' },
 snake:  { hp: 800,  r: 32, speed: 310, cool: .6,  atk: 'SCHNAPP',          ability: 'FUTTER-RUF',      icon: '\u{1F40D}', label: 'SNAKE' },
 plant:  { hp: 1300, r: 56, speed: 0,   cool: 1.5, atk: 'RANKEN',           ability: 'S\u00c4URE + MINIS',   icon: '\u{1F331}', label: 'PFLANZE' }
};

function morphUi(st){
 $('className').textContent = 'MORPH \u00b7 ' + st.label;
 $('className').setAttribute('data-kick', 'MORPH \u00b7 ' + st.label); /* #66-Lektion: KICK-Basis synchron halten */
 $('attackIcon').textContent = st.icon;
 $('attackLabel').textContent = st.atk;
 $('attackBtn').style.display = 'flex';
 $('healBtn').style.display = 'none';
 const mb = $('morphBtn');
 if (mb) { mb.style.display = 'flex'; const ml = $('morphLabel'); if (ml) ml.textContent = st.ability }
}

export function startMorph(kind){
 const s = state, p = s.player;
 if (!p || !s.gameRunning || s.finished) return false;
 if (!MORPH_STATS[kind]) return false;
 s.morphKind = kind;
 const st = MORPH_STATS[kind];
 p.maxHp = st.hp; p.hp = st.hp; p.r = st.r; p.speed = st.speed;
 s.morphPhase = 1; s.morphMode = 'attacking'; s.morphPhaseTimer = 10; s.morphTimer = 0; s.morphFreeTimer = 0;
 s.morphHunger = 100; s.morphMoveLock = 0; s.morphGrounded = false; s.morphDashArmed = false;
 s.morphSkin = null; s.morphBeam = null; s.morphHungerTick = 0; s.morphRushTimer = 0; s.morphRushCd = 0;
 s.morphAbilityCd = 0; s.morphMinis = []; s.morphLowWarn = false;
 s.attackTimer = 0; s.peace = false; s.invuln = 0;
 if (kind === 'dragon' || kind === 'shadow') {
  s.infernoTowers = [];
  createTowers();
  s.morphGrounded = true; s.peace = true; /* Tuerme stehen -> am Boden, Gegner beschaeftigt */
  showGameMessage('DEINE 4 T\u00dcRME ERWACHEN \u2014 DER GEGNER JAGT SIE, DAMIT ER DICH ANGREIFEN KANN!', 3.4)
 }
 if (kind === 'snake') {
  spawnSmallSnake(); spawnSmallSnake();
  s.morphSkin = { x: p.x + 90, y: p.y, r: 34, wobble: 0, shootCd: 1.5 };
  showGameMessage('DU HINDERST! ISS DIE KLEINEN SCHLANGEN \u2014 DEINE HAUT SCH\u00dcTZT DICH!', 3.4)
 }
 if (kind === 'plant') showGameMessage('DU BIST DIE PFLANZE \u2014 FESTGEWURZELT, ABER ALLE F\u00c4HIGKEITEN!', 3)
 if (kind === 'gunball') showGameMessage('GUNBALL-MORPH \u2014 DEINE PATRONEN WERDEN ZUF\u00c4LLIG BESTIMMT!', 3)
 if (kind === 'slime') showGameMessage('SLIME-MORPH \u2014 DASH MIT DEM STICK, NACH JEDEM DASH 2s PAUSE!', 3)
 if (kind === 'shadow') showGameMessage('SCHATTEN-MORPH \u2014 3 PHASEN NACH DEINEM HP!', 3)
 morphUi(st);
 return true
}

export function resetMorph(){
 const s = state, p = s.player;
 if (!p || !s.morphKind) return;
 const c = classes[s.selected] || classes.faust;
 const ratio = Math.max(.15, Math.min(1, p.hp / p.maxHp));
 s.morphKind = null; s.morphGrounded = false; s.morphMoveLock = 0; s.morphBeam = null;
 s.morphSkin = null; s.morphMinis = []; s.morphDashArmed = false; s.morphAbilityCd = 0;
 s.peace = false; s.morphGrounded = false;
 p.maxHp = c.hp; p.hp = Math.max(1, Math.round(c.hp * ratio)); p.r = 17; p.speed = c.speed;
 s.attackTimer = 0;
 $('className').textContent = c.name;
 $('className').setAttribute('data-kick', c.name);
 $('attackIcon').textContent = s.selected === 'ember' ? '\u{1F432}' : s.selected === 'gunner' ? '\u{1F52B}' : c.icon;
 $('attackLabel').textContent = s.selected === 'ember' ? 'FEUERSTRAHL' : s.selected === 'gunner' ? 'SCHUSS' : 'ANGRIFF';
 $('attackBtn').style.display = s.selected === 'healer' ? 'none' : 'flex';
 $('healBtn').style.display = s.selected === 'healer' ? 'flex' : 'none';
 const mb = $('morphBtn'); if (mb) mb.style.display = 'none';
 showGameMessage('MORPH BEENDET \u2014 ZUR\u00dcCK ZU ' + c.name, 2)
}

export function morphUnlockedAbilityReady(){ return state.morphAbilityCd <= 0 }

const BULLET_TYPES = Object.keys(BULLET_STATS);

function firePlayerBullet(type, angle){
 const s = state, st = BULLET_STATS[type];
 s.projectiles.push({ x: s.player.x + Math.cos(angle) * 60, y: s.player.y + Math.sin(angle) * 60, vx: Math.cos(angle) * st.speed, vy: Math.sin(angle) * st.speed, r: st.r, life: st.life, damage: st.damage, morphBullet: type })
}

function shurikenVolley(count, spread){
 const s = state, base = s.player.angle;
 for (let i = 0; i < count; i++) {
  const a = base + (i - (count - 1) / 2) * spread;
  s.projectiles.push({ x: s.player.x + Math.cos(a) * 55, y: s.player.y + Math.sin(a) * 55, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 9, life: 4, damage: 6 })
 }
}

/* Grund-Attacke der jeweiligen Boss-Form (Attack-Button / J / Space) */
export function morphAttack(){
 const s = state, p = s.player, K = s.morphKind;
 if (!K || s.paused || s.finished) return;
 if (s.attackTimer > 0) return;
 const st = MORPH_STATS[K];
 s.attackTimer = s.cooldownOverride > 0 ? s.cooldownOverride : st.cool;
 if (K === 'slime') {
  /* Dash in Stick-/Blickrichtung — danach 2s bewegungslos (Hugo) */
  const v = getInput();
  let dx = Math.cos(p.angle), dy = Math.sin(p.angle);
  if (Math.hypot(v.x, v.y) > .1) { const l = Math.hypot(v.x, v.y); dx = v.x / l; dy = v.y / l }
  s.dashDuration = .42; p.dashX = dx; p.dashY = dy;
  s.morphDashArmed = true;
  for (const b of s.bosses) b.morphDashHit = false;
  sfx('dash'); return
 }
 if (K === 'dragon') {
  const a = p.angle;
  s.projectiles.push({ x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 70, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, r: 18, life: 3, damage: 30, fireball: true });
  sfx('bossHit'); return
 }
 if (K === 'gunball') {
  /* Patronen werden ZUF\u00c4LLIG bestimmt (Hugo) */
  const type = BULLET_TYPES[Math.floor(Math.random() * BULLET_TYPES.length)];
  firePlayerBullet(type, p.angle);
  sfx('gun'); return
 }
 if (K === 'shadow') { shurikenVolley(5, .28); sfx('venom'); return }
 if (K === 'snake') {
  /* Schnapp: Schaden nah + kleine Schlangen fressen */
  for (const b of s.bosses) { if (!b.alive) continue; if (Math.hypot(b.x - p.x, b.y - p.y) < 100 + b.r * .5) { damageBoss(b, 22, true); for (let i = 0; i < 8; i++) particle(b.x, b.y, '#7dff3f', 3) } }
  eatSmallSnakes();
  sfx('slash'); return
 }
 if (K === 'plant') {
  /* Ranken-Schlag: Schaden im Umkreis */
  for (const b of s.bosses) { if (!b.alive) continue; if (Math.hypot(b.x - p.x, b.y - p.y) < 300 + b.r * .5) { damageBoss(b, 28, true); for (let i = 0; i < 8; i++) particle(b.x, b.y, '#8cf838', 3) } }
  sfx('venom'); return
 }
}

function eatSmallSnakes(){
 const s = state, p = s.player;
 for (const a of s.smallSnakes) {
  if (a.destroyed) continue;
  if (Math.hypot(a.x - p.x, a.y - p.y) < p.r + a.r + 8) {
   a.destroyed = true;
   s.morphHunger = Math.min(100, s.morphHunger + 35);
   p.hp = Math.min(p.maxHp, p.hp + 40);
   s.morphLowWarn = false;
   for (let i = 0; i < 20; i++) particle(a.x, a.y, '#9be15d', 3 + Math.random() * 4);
   showGameMessage('MMH \u2014 HUNGER GESTILLT (+35)', 1.4)
  }
 }
}

/* Spezial-Faehigkeit der Form (Morph-Button / K) */
export function morphAbility(){
 const s = state, p = s.player, K = s.morphKind;
 if (!K || s.paused || s.finished) return;
 if (s.morphAbilityCd > 0) { showGameMessage('F\u00c4HIGKEIT: ' + Math.ceil(s.morphAbilityCd) + 's', .9); return }
 const cds = { slime: 6, dragon: 8, gunball: 5, shadow: 7, snake: 5, plant: 5 };
 s.morphAbilityCd = cds[K] || 5;
 if (K === 'slime') {
  /* SPLIT: 2 Mini-Slimes teilen sich von dir ab und kaempfen selbststaendig mit */
  for (let i = 0; i < 2; i++) s.morphMinis.push({ x: p.x + (i ? 70 : -70), y: p.y + 30, r: 26, wobble: Math.random() * 6.28, cd: 0 });
  showGameMessage('SPLIT \u2014 2 MINI-SLIMES K\u00c4MPFEN MIT!', 1.8);
  sfx('bossHit'); return
 }
 if (K === 'dragon') { s.morphBeam = { charge: 1.2, timer: 2.1, angle: p.angle, hitCd: 0 }; showGameMessage('INFERNO-STRAHL \u2014 AUFLADEN!', 1.6); return }
 if (K === 'gunball') { for (const off of [-.18, 0, .18]) { const t = BULLET_TYPES[Math.floor(Math.random() * BULLET_TYPES.length)]; firePlayerBullet(t, p.angle + off) } showGameMessage('SCHUSS-SALVE!', 1.4); return }
 if (K === 'shadow') { shurikenVolley(10, .16); showGameMessage('STERNEN-FONT\u00c4NE!', 1.6); return }
 if (K === 'snake') { spawnSmallSnake(); spawnSmallSnake(); showGameMessage('FUTTER-RUF \u2014 KLEINE SCHLANGEN KOMMEN!', 1.6); return }
 if (K === 'plant') {
  s.acidPools.push({ x: p.x, y: p.y + 40, r: 52, life: 6, tick: 0, dmg: 9, tickRate: .55, morph: true });
  createMiniPlant(p.x + 90, p.y); createMiniPlant(p.x - 90, p.y);
  showGameMessage('S\u00c4URE + 2 MINI-PFLANZEN!', 1.8); return
 }
}

function nearestAliveBoss(){
 const s = state;
 let best = null, bd = Infinity;
 for (const b of s.bosses) { if (!b.alive) continue; const d = Math.hypot(b.x - s.player.x, b.y - s.player.y); if (d < bd) { bd = d; best = b } }
 return best
}

/* Die laufenden Spezial-Regeln der aktiven Form — laeuft JEDE Frame in update() */
export function updateMorph(dt){
 const s = state, p = s.player, K = s.morphKind;
 if (!K) return;
 s.morphAbilityCd = Math.max(0, s.morphAbilityCd - dt);
 s.morphMoveLock = Math.max(0, s.morphMoveLock - dt);
 s.morphPhaseTimer -= dt;

 /* --- SLIME: Dash-Kontaktschaden + 2s Bewegungspause nach dem Dash --- */
 if (K === 'slime') {
  if (s.dashDuration > 0) {
   for (const b of s.bosses) {
    if (!b.alive || b.morphDashHit) continue;
    if (Math.hypot(b.x - p.x, b.y - p.y) < p.r + b.r * .7) { b.morphDashHit = true; damageBoss(b, 26, true); sfx('bossHit'); for (let i = 0; i < 10; i++) particle(b.x, b.y, '#55eaff', 3 + Math.random() * 3) }
   }
  } else if (s.morphDashArmed) { s.morphDashArmed = false; s.morphMoveLock = 2 }
  for (const m of s.morphMinis) {
   m.wobble += dt * 5; m.cd = Math.max(0, m.cd - dt);
   const t = nearestAliveBoss(); if (!t) continue;
   const dx = t.x - m.x, dy = t.y - m.y, d = Math.hypot(dx, dy) || 1;
   m.x += dx / d * 300 * dt; m.y += dy / d * 300 * dt;
   if (d < 40 + t.r && m.cd <= 0) { damageBoss(t, 10, true); m.cd = 1.2 }
  }
  return
 }

 /* --- DRAGON / SHADOW PHASE 3: Gegner jagt deine Tuerme --- */
 if (K === 'dragon' || (K === 'shadow' && s.morphPhase === 3)) {
  const towers = s.infernoTowers.filter(t => !t.destroyed);
  if (towers.length) {
   s.morphGrounded = true; /* solange deine Tuerme stehen, bist du am Boden (Hugo) */
   /* und solange sie stehen, ist der Gegner mit ihnen beschaeftigt — er kann dich
      NOCH NICHT angreifen (peace schuetzt dich, deine Attacken gehen weiter) */
   s.peace = true;
   for (const b of s.bosses) {
    if (!b.alive) continue;
    b.morphTowerCd = Math.max(0, (b.morphTowerCd || 0) - dt);
    let near = null, nd = Infinity;
    for (const t of towers) { const d = Math.hypot(t.x - b.x, t.y - b.y); if (d < nd) { nd = d; near = t } }
    if (!near) continue;
    if (nd > near.r + b.r * .6) { const ux = (near.x - b.x) / nd, uy = (near.y - b.y) / nd; b.x += ux * 150 * dt; b.y += uy * 150 * dt }
    else if (b.morphTowerCd <= 0) { damageTower(near, 30); b.morphTowerCd = .55 }
   }
  } else {
   /* alle Tuerme weg -> der Gegner jagt DICH 10 Sekunden, du darfst dich bewegen */
   s.peace = false;
   if (s.morphFreeTimer <= 0) { s.morphFreeTimer = 10; showGameMessage('DEINE T\u00dcRME SIND WEG \u2014 DER GEGNER KOMMT F\u00dcR DICH! 10 SEKUNDEN!', 3) }
   s.morphFreeTimer -= dt;
   s.morphGrounded = false;
   if (s.morphFreeTimer <= 0) { s.morphFreeTimer = 0; createTowers(); showGameMessage('DEINE T\u00dcRME ERWACHEN WIEDER \u2014 SCHUTZ ZUR\u00dcCK!', 2.2) }
  }
  /* INFERNO-STRAHL der Spieler-Form */
  if (s.morphBeam) {
   const bm = s.morphBeam;
   if (bm.charge > 0) { bm.charge -= dt; if (bm.charge <= 0) { showGameMessage('INFERNO-STRAHL!', 1.4); sfx('bossHit') } }
   else {
    bm.timer -= dt; bm.hitCd -= dt;
    const len = rayMapLength(p.x, p.y, bm.angle), ex = p.x + Math.cos(bm.angle) * len, ey = p.y + Math.sin(bm.angle) * len;
    if (bm.hitCd <= 0) {
     bm.hitCd = .45;
     for (const b of s.bosses) { if (!b.alive) continue; if (pointSegmentDistance(b.x, b.y, p.x, p.y, ex, ey) < 40 + b.r) { damageBoss(b, 24, true) } }
    }
    if (bm.timer <= 0) s.morphBeam = null
   }
  }
  return
 }

 /* --- GUNBALL: Gegner weichen aus, solange du angreifen kannst --- */
 if (K === 'gunball') {
  if (s.morphPhaseTimer <= 0) {
   if (s.morphMode === 'attacking') { s.morphMode = 'vulnerable'; s.morphPhaseTimer = 5; showGameMessage('DU BIST VERWUNDBAR \u2014 DIE BOSSE ST\u00dcRZEN AUF DICH!', 2.2) }
   else { s.morphMode = 'attacking'; s.morphPhaseTimer = 10; showGameMessage('WAFFEN AKTIV \u2014 DIE BOSSE WEICHEN AUS!', 2) }
  }
  if (s.morphMode === 'attacking') {
   for (const b of s.bosses) {
    if (!b.alive) continue;
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < 480) { b.x += dx / d * 160 * dt; b.y += dy / d * 160 * dt }
   }
  }
  return
 }

 /* --- SHADOW: 3 Phasen nach DEINEM HP --- */
 if (K === 'shadow') {
  const frac = p.hp / p.maxHp;
  const ph = frac <= 1 / 3 ? 3 : frac <= 2 / 3 ? 2 : 1;
  if (ph !== s.morphPhase) {
   s.morphPhase = ph;
   if (ph === 2) showGameMessage('PHASE 2 \u2014 DIE BOSSE WEICHEN AUS UND STOSSEN DANN AN!', 2.6)
   else if (ph === 3) showGameMessage('PHASE 3 \u2014 DIE BOSSE JAGEN JETZT DEINE T\u00dcRME!', 2.6)
  }
  if (ph === 2) {
   /* ausweichen, dann kurzer Anlauf (Rush) */
   s.morphRushCd -= dt;
   if (s.morphRushCd <= 0) { s.morphRushTimer = .9; s.morphRushCd = 3 }
   s.morphRushTimer = Math.max(0, s.morphRushTimer - dt);
   if (s.morphRushTimer <= 0) {
    for (const b of s.bosses) {
     if (!b.alive) continue;
     const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
     if (d < 520) { b.x += dx / d * 190 * dt; b.y += dy / d * 190 * dt }
    }
   }
  }
  return
 }

 /* --- SNAKE: Hunger + Haut-Bodyguard + Gegner klaut dein Futter --- */
 if (K === 'snake') {
  s.morphHunger = Math.max(0, s.morphHunger - 5 * dt);
  if (s.morphHunger <= 0) {
   s.morphHungerTick -= dt;
   if (s.morphHungerTick <= 0) { s.morphHungerTick = 1; damagePlayer(8); showGameMessage('DU HINDERST \u2014 ISS KLEINE SCHLANGEN!', 1.2) }
  } else if (s.morphHunger < 35 && !s.morphLowWarn) { s.morphLowWarn = true; showGameMessage('DU WIRST LANGSAM HUNGRIG...', 1.6) }
  if (s.morphHunger >= 35) s.morphLowWarn = false;
  eatSmallSnakes();
  /* der Gegner frisst/zerstoert deine Futter-Schlangen */
  for (const b of s.bosses) {
   if (!b.alive) continue;
   for (const a of s.smallSnakes) {
    if (a.destroyed) continue;
    if (Math.hypot(a.x - b.x, a.y - b.y) < b.r + a.r) { a.destroyed = true; for (let i = 0; i < 10; i++) particle(a.x, a.y, '#b6ff4e', 3) }
   }
  }
  /* Haut-Bodyguard folgt, jagt, sammelt Futter */
  const sk = s.morphSkin;
  if (sk) {
   sk.wobble += dt * 4;
   const t = nearestAliveBoss();
   const tx = t ? t.x : p.x - 80, ty = t ? t.y : p.y;
   const dx = tx - sk.x, dy = ty - sk.y, d = Math.hypot(dx, dy) || 1;
   if (t && d > 260) { sk.x += dx / d * 320 * dt; sk.y += dy / d * 320 * dt }
   else { const hx = p.x - sk.x, hy = p.y - sk.y, hd = Math.hypot(hx, hy) || 1; if (hd > 120) { sk.x += hx / hd * 260 * dt; sk.y += hy / hd * 260 * dt } }
   sk.shootCd -= dt;
   if (t && sk.shootCd <= 0 && d < 700) {
    const a = Math.atan2(t.y - sk.y, t.x - sk.x);
    s.projectiles.push({ x: sk.x, y: sk.y, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, r: 10, life: 5, damage: 12 });
    sk.shootCd = 1.5
   }
   for (const a of s.smallSnakes) {
    if (a.destroyed) continue;
    if (Math.hypot(a.x - sk.x, a.y - sk.y) < sk.r + a.r) { a.destroyed = true; s.morphHunger = Math.min(100, s.morphHunger + 20); for (let i = 0; i < 12; i++) particle(a.x, a.y, '#9be15d', 3) }
   }
  }
  return
 }

 /* --- PLANT: unbeweglich, Gegner zerstoert deine Beschwoerungen --- */
 if (K === 'plant') {
  for (const b of s.bosses) {
   if (!b.alive) continue;
   b.morphMiniCd = Math.max(0, (b.morphMiniCd || 0) - dt);
   for (const mp of s.miniPlants) {
    if (mp.hp <= 0) continue;
    if (Math.hypot(mp.x - b.x, mp.y - b.y) < b.r + mp.r + 10 && b.morphMiniCd <= 0) { damageMiniPlant(mp, 20); b.morphMiniCd = .6 }
   }
  }
  /* deine Saeure-Pfuetzen aetzen am Gegner, nicht an dir */
  for (const a of s.acidPools) {
   if (!a.morph) continue;
   a.tick = (a.tick || 0) - dt;
   if (a.tick <= 0) {
    a.tick = a.tickRate || .55;
    for (const b of s.bosses) { if (b.alive && Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r * .5) { damageBoss(b, a.dmg || 9, true) } }
   }
  }
  return
 }
}
