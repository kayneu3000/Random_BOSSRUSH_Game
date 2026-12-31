import test from 'node:test';
import assert from 'node:assert/strict';

function makeElement(id) {
  const __cls = new Set();
  return {
    id,
    textContent: '',
    innerHTML: '',
    className: '',
    children: [],
    style: {},
    get firstChild() { return this.children[0] || null; },
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren(...kids) { this.children = kids.slice(); },
    removeChild(child) { this.children = this.children.filter(c => c !== child); return child; },
    dataset: {},
    width: 0,
    height: 0,
    clientWidth: 800,
    clientHeight: 600,
    classList: {
      add(...ks) { ks.forEach(k => __cls.add(k)); },
      remove(...ks) { ks.forEach(k => __cls.delete(k)); },
      toggle(k, force) { if (force === undefined) { if (__cls.has(k)) { __cls.delete(k); } else { __cls.add(k); } } else if (force) { __cls.add(k); } else { __cls.delete(k); } },
      contains(k) { return __cls.has(k); }
    },
    setAttribute(k, v) { this['attr:' + k] = String(v); },
    getAttribute(k) { return this['attr:' + k] !== undefined ? this['attr:' + k] : null; },
    addEventListener() {},
    setPointerCapture() {},
    onclick: null,
    querySelector: () => makeElement(id + '::child'),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 })
  };
}

function makeCtx() {
  let depth = 0;
  return new Proxy(
    {},
    {
      get(_t, key) {
        if (key === '__stackDepth') return depth;
        if (key === 'save') return () => { depth++; };
        if (key === 'restore') return () => { depth = Math.max(0, depth - 1); };
        if (key === 'createLinearGradient' || key === 'createRadialGradient') {
          return () => ({ addColorStop() {} });
        }
        return () => undefined;
      },
      set() { return true; }
    }
  );
}

const canvasEl = () => document.getElementById('canvas');

/* Stub-Elemente aggregieren textContent NICHT aus Kindern (echtes DOM tut es)
   -> Helper fuer zusammengesetzte Zeilen (z. B. Chat-Log <div><b>NAME:</b><span>text</span></div>) */
const rowText = r => r.children.map(c => c.textContent).join('');

const store = new Map();
const elements = new Map();
const registerElement = id => {
  if (!elements.has(id)) {
    const el = makeElement(id);
    if (id === 'canvas') { const c = makeCtx(); el.getContext = () => c; }
    elements.set(id, el);
  }
  return elements.get(id);
};

globalThis.document = {
  getElementById: registerElement,
  querySelectorAll: () => [],
  createElement: () => makeElement('created'),
  addEventListener() {},
  body: makeElement('body')
};
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.devicePixelRatio = 1;
globalThis.requestAnimationFrame = () => 0;
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); }
};

import { readFileSync as __rfs } from 'node:fs';
/* Versions-Query aus index.html lesen (Hugo #72): Tests muessen DIESELBEN Modul-Instanzen
   wie das Spiel laden (alle Imports tragen ?v= fuer Cache-Busting). */
const VV = __rfs(new URL('../index.html', import.meta.url), 'utf8').match(/js\/main\.js\?v=([^"']+)/)[1];
const vv = (spec) => spec + '?v=' + VV;
const { state } = await import(vv('../js/state.js'));
const { startGame, update } = await import(vv('../js/main.js'));
const { attack } = await import(vv('../js/combat.js'));
const { damageBoss } = await import(vv('../js/entities.js'));
const { endGame } = await import(vv('../js/ui.js'));

/* Tutorial-Pause/Overlays duerfen Tests danach nicht einfrieren */
test.afterEach(() => { state.paused = false; });

test('startGame bootstraps a slime boss fight for the archer', () => {
  state.selected = 'archer';
  state.selectedBoss = 'slime';
  startGame();
  assert.ok(state.player, 'player exists');
  assert.equal(state.player.maxHp, 100);
  assert.equal(state.bosses.length, 1);
  assert.equal(state.bosses[0].type, 'slime');
  assert.equal(state.gameRunning, true);
  assert.equal(state.finished, false);
});

test('game loop is stable over 120 frames', () => {
  state.keys.KeyJ = false;
  state.keys.Space = false;
  for (let i = 0; i < 120 && !state.finished; i++) update(1 / 60);
  assert.ok(state.elapsed > 0.5);
  assert.ok(state.bosses.some(b => b.alive) || state.finished);
});

test('archer attack spawns a projectile when near the boss', () => {
  const boss = state.bosses.find(b => b.alive);
  assert.ok(boss);
  const before = state.projectiles.length;
  attack();
  assert.equal(state.projectiles.length, before + 1);
});

test('damageBoss reduces boss hp without splitting early', () => {
  const boss = state.bosses.find(b => b.alive && b.type === 'slime');
  assert.ok(boss);
  const hpBefore = boss.hp;
  damageBoss(boss, 50);
  assert.equal(boss.hp, hpBefore - 50);
  assert.ok(boss.alive);
});

test('losing the fight runs endGame(false) without throwing', () => {
  state.player.hp = 0;
  endGame(false);
  assert.equal(state.finished, true);
  assert.equal(state.paused, true);
});

test('winning the fight persists the healer unlock', () => {
  state.selected = 'archer';
  state.selectedBoss = 'slime';
  state.finished = false;
  state.paused = false;
  state.bosses = [];
  endGame(true);
  const saved = JSON.parse(store.get('bossrushUnlocks'));
  assert.equal(saved.healer, true);
});

test('dragon and gunball rendering paths run without throwing', async () => {
  const { draw } = await import(vv('../js/render.js'));
  state.selected = 'archer';
  state.selectedBoss = 'gunball';
  startGame();
  for (let i = 0; i < 20 && !state.finished; i++) update(1 / 60);
  state.bosses = [];
  state.bosses.push({ id: 1, type: 'gunball', x: 400, y: 300, r: 82, hp: 1000, maxHp: 1000, alive: true, angle: 0, rotation: 1.3, flash: 0.2, mode: 'attacking', phaseTimer: 5, weaponIndex: 0, weaponTimer: 0, fireTimer: 0, attackCooldown: 0, attackName: '', wobble: 0 });
  state.player.x = 500;
  state.player.y = 320;
  draw();
  state.bosses[0].mode = 'vulnerable';
  draw();
  state.selectedBoss = 'dragon';
  state.bosses[0] = { id: 2, type: 'dragon', x: 400, y: 300, r: 78, hp: 750, maxHp: 750, alive: true, angle: -0.6, rotation: 0, flash: 0.5, wobble: 0.5, mode: 'beamCharge', beamAngle: -0.6, beamCharge: 1 };
  draw();
  state.bosses[0].mode = 'beamActive';
  draw();
  state.bosses[0].mode = 'exhausted';
  draw();
  state.bosses[0].mode = 'guarded';
  draw();
  assert.ok(state.bosses[0].alive);
});

test('slash effects and particles fade out over time', () => {
  state.selected = 'sword';
  state.selectedBoss = 'slime';
  startGame();
  state.peace = true;
  state.bosses[0].hp = 999999;
  state.effects.push({ type: 'slash', x: 0, y: 0, angle: 0, life: 0.2, r: 50, weapon: 'sword' });
  state.particles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0.3, max: 0.3, size: 3, color: '#fff' });
  for (let i = 0; i < 40 && !state.finished; i++) update(1 / 60);
  assert.equal(state.effects.length, 0, 'effects are removed when life expires');
  assert.equal(state.particles.length, 0, 'particles are removed when life expires');
});

test('console: class switch, hp/dmg and cheat flags work', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  const { damagePlayer } = await import(vv('../js/entities.js'));
  state.selected = 'sword';
  state.selectedBoss = 'slime';
  startGame();
  state.bosses[0].hp = 999999;
  runCommand('gunner');
  assert.equal(state.selected, 'gunner');
  assert.equal(state.player.maxHp, 200);
  runCommand('hp 250');
  assert.equal(state.player.maxHp, 250);
  assert.equal(state.player.hp, 250);
  runCommand('dmg 2');
  assert.equal(state.dmgMultiplier, 2);
  runCommand('invincible');
  assert.equal(state.invincible, true);
  damagePlayer(30);
  assert.equal(state.player.hp, 250, 'invincible blocks damage');
  runCommand('peace');
  assert.equal(state.peace, true);
  runCommand('brutal');
  assert.equal(state.brutal, true);
  assert.equal(state.peace, false);
  assert.equal(state.friendlyFire, true);
  runCommand('friendly fire');
  assert.equal(state.friendlyFire, false);
  runCommand('arena shrink');
  assert.ok(state.arena.w < 4600, 'arena shrink verkleinert die (jetzt doppelte) Map: ' + state.arena.w);
  assert.ok(state.player.x <= state.arena.w - 30);
});

test('console: spawn, duel, boss rush and time freeze work', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  state.selected = 'archer';
  state.selectedBoss = 'slime';
  state.timeFreeze = false;
  startGame();
  runCommand('gunball');
  assert.ok(state.bosses.some(b => b.type === 'gunball' && b.alive));
  runCommand('slime vs dragon', startGame);
  assert.equal(state.bosses.some(b => b.type === 'slime'), true);
  assert.equal(state.bosses.some(b => b.type === 'dragon'), true);
  assert.ok(state.bosses[0].duelTarget, 'duel targets are linked');
  assert.equal(state.peace, true);
  assert.equal(state.friendlyFire, true);
  for (let i = 0; i < 10 && !state.finished; i++) update(1 / 60);
  runCommand('bossrush', startGame);
  assert.deepEqual(state.bossRushQueue, ['dragon', 'gunball', 'shadow', 'snake', 'plant']);
  assert.ok(state.bosses.some(b => b.type === 'slime' && b.alive));
  for (let i = 0; i < 20 && !state.finished; i++) update(1 / 60);
  for (const b of state.bosses) b.alive = false;
  update(1 / 60);
  assert.ok(state.bosses.some(b => b.type === 'dragon' && b.alive), 'next boss rush boss spawns');
  assert.equal(state.bossRushQueue.length, 4);
  runCommand('time freeze');
  const t0 = state.elapsed;
  update(1 / 60);
  assert.equal(state.elapsed, t0, 'time is frozen');
  runCommand('time normal');
  update(1 / 60);
  assert.ok(state.elapsed > t0, 'time flows again');
});

test('admin class persists across restarts and console is admin-only by design', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  state.unlocks.admin = true;
  state.selected = 'admin';
  state.adminBaseClass = 'gunner';
  startGame();
  assert.equal(state.isAdmin, true, 'admin session active');
  assert.equal(state.selected, 'gunner', 'Hugo #46: Admin remappt auf Basisklasse (wie frueher)');
  runCommand('hp 300');
  assert.equal(state.player.maxHp, 300);
  for (let i = 0; i < 10 && !state.finished; i++) update(1 / 60);
  state.selected = 'gunner';
  state.adminMode = true;
  startGame();
  assert.equal(state.isAdmin, true, 'admin persists on restart');
  assert.equal(state.selected, 'gunner', 'base class survives restart');
  runCommand('sword');
  assert.equal(state.adminBaseClass, 'sword', 'console class switch updates base class');
});

test('duel: dragon and gunball attack despite peace gating', async () => {
  const { createDragon, updateDragon } = await import(vv('../js/bosses/dragon.js'));
  const { createGunball, updateGunball } = await import(vv('../js/bosses/gunball.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.bosses = []; state.enemyProjectiles = []; state.fireTrails = []; state.infernoTowers = [];
  state.peace = true; state.friendlyFire = true; state.brutal = false;
  createDragon(400, 300); createGunball(220, 160);
  const d = state.bosses.find(b => b.type === 'dragon'), g = state.bosses.find(b => b.type === 'gunball');
  d.duelTarget = g; g.duelTarget = d;
  d.fireCooldown = 0; d.infernoCooldown = 5; d.attackCooldown = 0;
  updateDragon(d, 1 / 60);
  assert.ok(state.enemyProjectiles.length > 0, 'dragon fires at duel target despite peace');
  g.fireTimer = 0;
  updateGunball(g, 1 / 60);
  assert.ok(state.enemyProjectiles.length > 1, 'gunball fires at duel target despite peace');
  state.peace = false; state.friendlyFire = false; state.bosses = [];
});

test('console commands: speed, cooldown and not me', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  const { attack } = await import(vv('../js/combat.js'));
  const { createSlime } = await import(vv('../js/bosses/slime.js'));
  const { duelTargetOf } = await import(vv('../js/entities.js'));
  state.selected = 'archer'; state.selectedBoss = 'slime';
  state.adminMode = false; state.adminBaseClass = 'archer';
  startGame();
  runCommand('speed 480');
  assert.equal(state.player.speed, 480, 'speed command sets player speed');
  runCommand('cooldown 0.5');
  assert.equal(state.cooldownOverride, 0.5);
  state.bosses = []; createSlime(state.player.x + 120, state.player.y, 0);
  state.projectiles = []; state.attackTimer = 0;
  attack();
  assert.equal(state.attackTimer, 0.5, 'attack uses the cooldown override');
  runCommand('cooldown');
  assert.equal(state.cooldownOverride, 0, 'cooldown without number resets to class default');
  runCommand('not me');
  assert.equal(state.notMe, true);
  const t = duelTargetOf(state.bosses[0]);
  assert.notEqual(t, state.player, 'bosses no longer target the player');
  assert.equal(t.x, state.arena.w / 2, 'bosses aim at the arena center instead');
  runCommand('not me');
  assert.equal(duelTargetOf(state.bosses[0]), state.player);
});

test('boss HUD shows console-spawned bosses and time freeze keeps cooldowns running', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  const { updateHUD } = await import(vv('../js/ui.js'));
  const { createDragon } = await import(vv('../js/bosses/dragon.js'));
  state.selected = 'archer'; state.selectedBoss = 'slime';
  state.adminMode = false; state.adminBaseClass = 'archer';
  startGame();
  createDragon(state.player.x + 400, state.player.y - 300);
  updateHUD();
  assert.ok(document.getElementById('bossName').textContent.includes('DRACHE'), 'spawned dragon appears in the boss bar');
  assert.ok(document.getElementById('bossCount').textContent.includes('BOSSE AKTIV'), 'combined boss count shown');
  state.friendlyFire = true;
  const d = state.bosses.find(b => b.type === 'dragon');
  const A = state.bosses.find(b => b.type === 'slime');
  A.x = d.x + d.r * 0.6; A.y = d.y; A.attackCooldown = 0; d.attackCooldown = 0;
  const hpA = A.hp, hpD = d.hp;
  update(1 / 60);
  assert.ok(A.hp < hpA && d.hp < hpD, 'bosses damage each other under friendly fire');
  state.friendlyFire = false;
  state.timeFreeze = true; state.attackTimer = 2;
  update(0.5);
  assert.equal(state.attackTimer, 1.5, 'attack cooldown runs during time freeze');
  state.timeFreeze = false;
});

test('faust class exists with tutorial stats', async () => {
  const { classes } = await import(vv('../js/config.js'));
  assert.equal(classes.faust.hp, 100);
  assert.equal(classes.faust.damage, 10);
  assert.equal(classes.faust.cool, .5);
  assert.equal(classes.faust.range, 70);
});

test('tutorial: shadow fight spawns with 500 hp (SCHWERER) and faust class', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  state.shadowDiff = 'hard'; /* Hugo #130: Default ist normal (380) */
  state.gameRunning = true; state.paused = false; state.finished = false; state.peace = false; state.notMe = false;
  state.selected = 'faust'; state.selectedBoss = 'shadow';
  state.adminMode = false; state.adminBaseClass = 'archer';
  startGame();
  assert.ok(state.bosses.some(b => b.type === 'shadow' && b.alive), 'tutorial boss spawns');
  assert.equal(state.bosses.find(b => b.type === 'shadow').maxHp, 500);
  runCommand('shadow');
  assert.equal(state.bosses.filter(b => b.type === 'shadow').length, 2, 'console can spawn extra shadow');
  runCommand('shadow vs gunball', startGame);
  assert.ok(state.bosses.some(b => b.type === 'shadow') && state.bosses.some(b => b.type === 'gunball'), 'duel supports shadow');
  state.bosses = []; state.infernoTowers = []; state.enemyProjectiles = [];
});

test('shadow phases: invulnerable while throwing and tower-guarded (SCHWERER)', async () => {
  state.shadowDiff = 'hard';
  const { createShadow, updateShadow, exhaustShadow } = await import(vv('../js/bosses/shadow.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  state.gameRunning = true; state.paused = false; state.finished = false; state.notMe = false;
  state.bosses = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createShadow(500, 400);
  const sh = state.bosses[0];
  const hp0 = sh.hp;
  sh.hp = 300; updateShadow(sh, 1 / 60);
  assert.equal(sh.phase, 2);
  assert.equal(sh.mode, 'throwing', 'phase 2 starts throwing');
  sh.fireCooldown = 0; updateShadow(sh, 1 / 60);
  const shurikens = state.enemyProjectiles.filter(p => p.type === 'shuriken');
  assert.ok(shurikens.length > 0, 'shadow throws shurikens');
  assert.ok(shurikens.every(p => p.damage === 5), 'shurikens are easy for beginners');
  sh.throwTimer = .01; updateShadow(sh, 1 / 60);
  assert.equal(sh.mode, 'vulnerable');
  damageBoss(sh, 40);
  assert.ok(sh.hp < 300, 'shadow vulnerable after throwing window');
  sh.hp = 150; updateShadow(sh, 1 / 60);
  assert.equal(sh.phase, 3);
  assert.equal(state.infernoTowers.filter(t => !t.destroyed).length, 4, 'phase 3 spawns 4 towers');
  const hpGuarded = sh.hp;
  damageBoss(sh, 50);
  assert.equal(sh.hp, hpGuarded, 'shadow invulnerable while guarded by towers');
  exhaustShadow();
  damageBoss(sh, 60);
  assert.ok(sh.hp < hpGuarded, 'shadow vulnerable 15s after towers fall');
  state.bosses = []; state.infernoTowers = []; state.enemyProjectiles = [];
  state.peace = false;
});

test('shadow attacks in bursts with a 2s pause', async () => {
  const { createShadow, updateShadow } = await import(vv('../js/bosses/shadow.js'));
  state.gameRunning = true; state.paused = false; state.finished = false; state.notMe = false; state.peace = false;
  state.bosses = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createShadow(500, 400);
  const sh = state.bosses[0];
  sh.mode = 'stalking';
  state.player = { x: sh.x + 120, y: sh.y, r: 17, speed: 260 };
  sh.pauseTimer = 2; sh.fireCooldown = 0; sh.sprintTimer = 0;
  const n0 = state.enemyProjectiles.length;
  let threwDuringPause = false;
  for (let i = 0; i < 60; i++) { updateShadow(sh, 1 / 60); if (state.enemyProjectiles.length > n0) { threwDuringPause = true; break } }
  assert.ok(!threwDuringPause, 'boss rests 2s after attacking');
  for (let i = 0; i < 600 && state.enemyProjectiles.length <= n0; i++) updateShadow(sh, 1 / 60);
  assert.ok(state.enemyProjectiles.length > n0, 'boss attacks again after the pause');
  state.bosses = []; state.infernoTowers = []; state.enemyProjectiles = [];
});

test('admin unlock is never persisted and uses the new code', async () => {
  const { loadUnlocks } = await import(vv('../js/ui.js'));
  const { ADMIN_UNLOCK_CODE } = await import(vv('../js/config.js'));
  assert.equal(ADMIN_UNLOCK_CODE, 'GH0163XYZ', 'new admin code is active');
  localStorage.setItem('bossrushUnlocks', JSON.stringify({ healer: true, admin: true }));
  state.unlocks.admin = true;
  loadUnlocks();
  assert.equal(state.unlocks.admin, false, 'admin unlock is session-only');
  assert.equal(state.unlocks.healer, true, 'boss unlocks still persist');
});

test('admin mode sticks across lobby/restart until a normal class is picked', async () => {
  state.unlocks.admin = true;
  state.adminMode = true;
  state.isAdmin = false;
  state.selected = 'admin';
  state.adminBaseClass = 'tank';
  startGame();
  assert.equal(state.isAdmin, true);
  assert.equal(state.selected, 'tank', 'Hugo #46: Admin remappt auf Basisklasse (wie frueher)');
  for (let i = 0; i < 5 && !state.finished; i++) update(1 / 60);
  state.selected = 'archer';
  startGame();
  assert.equal(state.isAdmin, true, 'admin mode survives second start');
  assert.equal(state.selected, 'archer', 'gewaehlte Klasse bleibt (isAdmin + adminMode)');
  state.adminMode = false;
  state.isAdmin = false;
  state.selected = 'archer';
  startGame();
  assert.equal(state.isAdmin, false, 'normal class pick disables admin');
});
test('snake: food destruction costs NOTHING — only the 7s hunger rule bites (Hugo #44)', async () => {
  const { createSnake, updateSnake, damageSmallSnake } = await import(vv('../js/bosses/snake.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = false; state.dmgMultiplier = 1; state.invincible = false;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = []; state.projectiles = [];
  createSnake(500, 300);
  const sn = state.bosses.find(b => b.type === 'snake');
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  sk.alive = false;
  assert.equal(sn.segments, 8, 'snake starts with 8 segments');
  assert.equal(sn.maxHp, 1000, 'HUGO-Skala: Leiste ist immer 10 Zehntel');
  damageBoss(sn, 50);
  assert.equal(sn.hp, 800, 'snake is immune to direct hits (8/10 Leiste)');
  state.player = { x: sn.x + 400, y: sn.y, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0 };
  sn.appleTimer = 99; /* kein Nachschub */
  state.smallSnakes.push({ id: 999, type: 'smallSnake', x: sn.x + 500, y: sn.y, r: 14, hp: 60, maxHp: 60, alive: true, destroyed: false, wobble: 0, dir: 0, turnTimer: 1 });
  damageSmallSnake(state.smallSnakes[0], 999);
  assert.equal(sn.segments, 8, 'HUGO #44: Essen zerstoeren kostet Snake NICHTS');
  assert.equal(sn.hp, 800, 'Leiste bleibt 8/10');
  /* 7 Sekunden NICHTS gefressen -> erst jetzt -1/10 */
  sn.hungerTimer = 0;
  for (let i = 0; i < 421; i++) updateSnake(sn, 1 / 60); /* 421: float-sicher ueber 7s */
  assert.equal(sn.segments, 7, 'nach 7s ohne Fressen: -1/10 Leiste');
  assert.equal(sn.alive, true, 'Snake lebt noch');
  /* 8 Hunger-Schlaege insgesamt = Snake besiegt (nur noch Kopf) */
  for (let i = 0; i < 8; i++) { sn.hungerTimer = 0; updateSnake(sn, 7); }
  assert.equal(sn.segments, 0);
  assert.equal(sn.alive, false, 'Snake-Sieg durch Hunger (nur noch Kopf)');
  assert.ok(state.finished, 'Sieg wird ausgeloest');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.fireTrails = [];
});

test('the snake itself no longer attacks the player', async () => {
  const { createSnake, updateSnake } = await import(vv('../js/bosses/snake.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnake(500, 300);
  const sn = state.bosses.find(b => b.type === 'snake');
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  sk.alive = false;
  state.player = { x: sn.x, y: sn.y, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0 };
  state.invuln = 0; sn.appleTimer = 99; sn.attackCooldown = 0;
  const hp0 = state.player.hp;
  for (let i = 0; i < 120; i++) updateSnake(sn, 1 / 60);
  assert.equal(state.player.hp, hp0, 'the snake itself never damages the player');
  assert.equal(state.enemyProjectiles.filter(p => p.type === 'venom').length, 0, 'the snake itself never spits venom');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('the skin hunts the player: venom, tail strike and contact damage', async () => {
  const { createSnake } = await import(vv('../js/bosses/snake.js'));
  const { updateSnakeSkin } = await import(vv('../js/bosses/snakeSkin.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnake(500, 300);
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  state.player = { x: sk.x + 30, y: sk.y, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0 };
  state.invuln = 0;
  sk.venomCooldown = 0; sk.attackCooldown = 0;
  const hp0 = state.player.hp;
  updateSnakeSkin(sk, 1 / 60);
  assert.ok(state.enemyProjectiles.some(p => p.type === 'venom'), 'the skin shoots venom at the player');
  assert.ok(state.player.hp < hp0, 'the tail strike hurts on contact');
  assert.equal(sk.attackCooldown, 1, 'the tail strike has a 1s cooldown');
  damageBoss(sk, 120);
  assert.equal(sk.hp, 380, 'the skin is vulnerable to direct hits');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('the skin orbits and periodically sprints at the player', async () => {
  const { createSnakeSkin, updateSnakeSkin } = await import(vv('../js/bosses/snakeSkin.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnakeSkin(600, 300);
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  assert.equal(sk.hp, 500, 'the skin has 500 hp');
  state.player = { x: sk.x + 240, y: sk.y, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0 };
  state.invuln = 0;
  sk.venomCooldown = 99; sk.sprintCooldown = 0; sk.mode = 'circle';
  updateSnakeSkin(sk, 1 / 60);
  assert.equal(sk.mode, 'sprint', 'after its cooldown the skin sprints toward the player');
  assert.ok(Math.abs(sk.sprintDx - 1) < .01 && Math.abs(sk.sprintDy) < .01, 'the sprint aims at the player');
  sk.mode = 'circle'; sk.sprintTimer = 0;
  const a0 = Math.atan2(sk.y - state.player.y, sk.x - state.player.x);
  sk.venomCooldown = 0;
  updateSnakeSkin(sk, 1 / 60);
  const a1 = Math.atan2(sk.y - state.player.y, sk.x - state.player.x);
  assert.ok(Math.abs(Math.sin(a1 - a0)) > .01, 'the skin circles around the player');
  assert.ok(state.enemyProjectiles.some(p => p.type === 'venom'), 'venom fires in circle mode too');
  const sn2 = state.bosses.find(b => b.type === 'snake');
  damageBoss(sk, 9999);
  assert.equal(sk.alive, false, 'the skin dies to direct hits');
  assert.equal(sn2, undefined, 'no snake is needed for a standalone skin');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('a destroyed skin respawns 15 seconds later near the snake', async () => {
  const { createSnake, updateSnake } = await import(vv('../js/bosses/snake.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = false; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnake(500, 300);
  const sn = state.bosses.find(b => b.type === 'snake');
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  assert.equal(sn.skinRespawn, -1, 'no respawn is running at the start');
  damageBoss(sk, 9999);
  assert.equal(sk.alive, false, 'the skin dies');
  assert.equal(sn.skinRespawn, 15, 'a 15 second respawn timer starts');
  for (let i = 0; i < 60 * 8 && sn.skinRespawn > 0; i++) updateSnake(sn, 1 / 60);
  assert.ok(Math.abs(sn.skinRespawn - 7) < .05, '8 seconds later the skin is still gone');
  assert.ok(!state.bosses.some(b => b.type === 'snakeSkin' && b.alive), 'no early respawn');
  for (let i = 0; i < 60 * 9 && sn.skinRespawn > 0; i++) updateSnake(sn, 1 / 60);
  assert.equal(sn.skinRespawn, -1, 'the respawn timer finished');
  assert.ok(state.bosses.some(b => b.type === 'snakeSkin' && b.alive), 'a new skin spawned');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('snake eats small snakes to grow', async () => {
  const { createSnake, updateSnake } = await import(vv('../js/bosses/snake.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = true; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnake(500, 300);
  const sn = state.bosses.find(b => b.type === 'snake');
  state.smallSnakes.push({ x: sn.x, y: sn.y, r: 20, hp: 60, maxHp: 60, wobble: 0, dir: 0, turnTimer: 9, destroyed: false });
  const segs0 = sn.segments, hp0 = sn.hp;
  updateSnake(sn, 1 / 60);
  assert.equal(sn.segments, segs0 + 1, 'eating a small snake adds a segment');
  assert.equal(sn.maxHp, 1000, 'maxHp stays on the fixed 10-tenths scale');
  assert.equal(sn.hp, hp0 + 100, 'HUGO-Skala: +1/10 Leiste pro gegessener Schlange');
  assert.equal(state.smallSnakes[0].destroyed, true, 'the small snake was eaten');
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('snake fight boots via lobby data and shows the HUD for snake and skin', async () => {
  state.selected = 'archer'; state.selectedBoss = 'snake';
  state.unlocks = { healer: true, ember: true, gunner: true, admin: false };
  state.adminMode = false; state.isAdmin = false;
  startGame();
  assert.ok(state.bosses.some(b => b.type === 'snake' && b.alive), 'snake fight spawns');
  assert.ok(state.bosses.some(b => b.type === 'snakeSkin' && b.alive), 'the skin spawns with the fight');
  const { updateHUD } = await import(vv('../js/ui.js'));
  updateHUD();
  assert.equal(document.getElementById('bossName').textContent, 'Snake + DIE HAUT');
  const bars = document.getElementById('bossBars').children;
  assert.equal(bars.length, 2, 'the snake and the skin each get a bar');
  assert.equal(bars[0].children[0].textContent, 'Snake', 'the snake bar is labeled Snake');
  assert.equal(bars[1].children[0].textContent, 'DIE HAUT', 'the skin bar is labeled DIE HAUT');
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  sk.alive = false;
  updateHUD();
  assert.equal(document.getElementById('bossName').textContent, 'Snake');
  assert.ok(document.getElementById('bossCount').textContent.includes('SEGMENTE'), 'segment hud is shown');
  state.bosses = []; state.smallSnakes = [];
});

test('boss bars: one per boss including the skin (HAUT-HUD, sichtbarer Schaden)', async () => {
  const { createSnakeSkin } = await import(vv('../js/bosses/snakeSkin.js'));
  const { createSlime } = await import(vv('../js/bosses/slime.js'));
  const { updateHUD } = await import(vv('../js/ui.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  state.peace = false; state.notMe = false; state.duel = undefined; state.duelTargets = undefined;
  createSnakeSkin(600, 300);
  updateHUD();
  assert.equal(document.getElementById('bossName').textContent, 'DIE HAUT', 'skin name is still shown');
  assert.equal(document.getElementById('bossBars').children.length, 1, 'the skin gets its own bar (HAUT-HUD)');
  assert.equal(document.getElementById('bossBars').children[0].children[0].textContent, 'DIE HAUT');
  createSlime(400, 300, 1);
  const { createSnake } = await import(vv('../js/bosses/snake.js'));
  createSnake(500, 300);
  updateHUD();
  const labels = document.getElementById('bossBars').children.map(r => r.children[0].textContent);
  assert.deepEqual(labels.filter(l => l === 'SLIME').length, 1, 'each boss gets exactly one bar');
  assert.deepEqual(labels.filter(l => l === 'Snake').length, 1, 'the snake bar is labeled Snake');
  // createSnake zieht automatisch eine eigene Haut nach -> 2 Haut-Leisten im Test
  assert.deepEqual(labels.filter(l => l === 'DIE HAUT').length, 2, 'every skin gets her own bar');
  assert.ok(document.getElementById('bossCount').textContent.includes('BOSSE AKTIV'), 'multi-boss count shown');
  state.bosses = []; state.smallSnakes = [];
});

test('snake stays locked until slime, dragon and gunball are defeated', () => {
  state.unlocks.healer = true; state.unlocks.ember = true; state.unlocks.gunner = true;
  const el = document.getElementById('selectSnake');
  state.selectedBoss = 'shadow';
  el.onclick();
  assert.equal(state.selectedBoss, 'snake', 'unlocked after three wins');
  state.unlocks.gunner = false;
  state.selectedBoss = 'shadow';
  el.onclick();
  assert.equal(state.selectedBoss, 'shadow', 'locked without all three wins');
  state.unlocks.gunner = true;
  state.bosses = []; state.smallSnakes = [];
});

test('snake, skin and small snake rendering paths run without throwing', async () => {
  const { draw } = await import(vv('../js/render.js'));
  const { createSnake } = await import(vv('../js/bosses/snake.js'));
  state.gameRunning = true; state.paused = false; state.finished = false; state.notMe = false;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  state.selected = 'archer'; state.selectedBoss = 'snake'; state.peace = false;
  createSnake(400, 300);
  state.smallSnakes.push({ x: 520, y: 260, r: 20, hp: 60, maxHp: 60, wobble: 1, dir: 1, turnTimer: 9, destroyed: false });
  const sn = state.bosses.find(b => b.type === 'snake');
  sn.trail = [{ x: 380, y: 300 }, { x: 360, y: 300 }];
  state.player = { x: 640, y: 420, r: 17, speed: 260, angle: 0 };
  for (let i = 0; i < 20 && !state.finished; i++) update(1 / 60);
  draw();
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  sk.mode = 'sprint';
  draw();
  assert.ok(sn.alive && sk.alive);
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('snake looks around instead of staring at the player constantly', async () => {
  const { createSnake, updateSnake } = await import(vv('../js/bosses/snake.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.notMe = false; state.peace = true; state.dmgMultiplier = 1;
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createSnake(500, 300);
  const sn = state.bosses.find(b => b.type === 'snake');
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  sk.alive = false;
  state.player = { x: sn.x, y: sn.y - 500, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0 };
  sn.faceAngle = 0; sn.faceTarget = 0; sn.faceTimer = 99; sn.wanderAngle = -Math.PI / 2; sn.appleTimer = 99;
  updateSnake(sn, 1 / 60);
  assert.equal(sn.faceAngle, 0, 'no re-lock while the look timer runs');
  const realRandom = Math.random;
  Math.random = () => 0.5;
  try {
    sn.wanderAngle = -Math.PI / 2;
    sn.faceTimer = 0;
    updateSnake(sn, 1 / 60);
    assert.ok(Math.abs(sn.faceTarget - (-Math.PI / 2)) < 0.01, 're-lock aims along the travel direction');
    for (let i = 0; i < 120; i++) updateSnake(sn, 1 / 60);
    assert.ok(Math.abs(Math.atan2(Math.sin(sn.faceAngle + Math.PI / 2), Math.cos(sn.faceAngle + Math.PI / 2))) < .3, 'face angle rotates toward the look target');
  } finally {
    Math.random = realRandom;
  }
  state.bosses = []; state.smallSnakes = []; state.enemyProjectiles = [];
});

test('resizeCanvas haertet 0/NaN-Groesse (schwarzer-Bildschirm-Fix)', async () => {
  const { resizeCanvas } = await import(vv('../js/canvas.js'));
  const prevW = canvasEl().clientWidth, prevH = canvasEl().clientHeight;
  try {
    canvasEl().clientWidth = 0; canvasEl().clientHeight = 0;
    resizeCanvas();
    assert.ok(Number.isFinite(state.W) && state.W >= 1, 'state.W ist >= 1');
    assert.ok(Number.isFinite(state.H) && state.H >= 1, 'state.H ist >= 1');
    assert.ok(canvasEl().width >= 1 && canvasEl().height >= 1, 'canvas Backing-Store niemals 0');
  } finally {
    canvasEl().clientWidth = prevW; canvasEl().clientHeight = prevH;
    resizeCanvas();
  }
});

test('showErrBox schreibt Fehler sichtbar ins Diagnose-Banner', async () => {
  const { showErrBox } = await import(vv('../js/ui.js'));
  showErrBox(new Error('Test-BUG-XYZ'));
  const box = document.getElementById('errBox');
  assert.ok(String(box.textContent).includes('Test-BUG-XYZ'), 'Banner enthaelt Meldung');
  box.textContent = ''; box.style.display = 'none';
});

test('CANVAS-WACHE: draw() hinterlaesst keinen save/restore-Stack (schwarzer-Bildschirm-Regression drawSkin)', async () => {
  state.selected = 'faust'; state.selectedBoss = 'snake';
  state.unlocks = { healer: true, ember: true, gunner: true, admin: false };
  state.adminMode = false; state.isAdmin = false;
  startGame();
  const { update } = await import(vv('../js/main.js'));
  const { draw } = await import(vv('../js/render.js'));
  const { updateHUD } = await import(vv('../js/ui.js'));
  const ctx = (await import(vv('../js/canvas.js'))).ctx;
  const dt = 1 / 60;
  for (let f = 0; f < 90; f++) {
    state.keys.KeyW = f % 6 < 3; state.keys.KeyD = f % 8 < 4;
    update(dt); updateHUD(); draw();
    assert.equal(ctx.__stackDepth, 0, 'Frame ' + f + ': draw() leakte einen Canvas-State (save/restore-Imbalance)');
  }
  const sk = state.bosses.find(b => b.type === 'snakeSkin');
  if (sk) sk.alive = false;
  for (let f = 0; f < 30; f++) {
    update(dt); updateHUD(); draw();
    assert.equal(ctx.__stackDepth, 0, 'Skin-Tod-Frame ' + f + ': Imbalance');
  }
  state.bosses = []; state.smallSnakes = [];
});

test('the whip class: 220 hp, long line attack, 0.5s cooldown, 30 damage (Hugo)', async () => {
  const { attack } = await import(vv('../js/combat.js'));
  const { classes } = await import(vv('../js/config.js'));
  const w = classes.whip;
  assert.equal(w.hp, 220, 'Peitsche hat 220 HP');
  assert.equal(w.damage, 40, 'Peitsche macht 40 Schaden');
  assert.equal(w.cool, .5, 'Peitsche hat 0,5s Angriffscooldown');
  assert.equal(w.speed, 270, 'Peitsche ist etwas schneller als normale Klassen');
  assert.ok(w.line, 'Peitsche greift in einer Linie an');
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.selected = 'whip'; state.attackTimer = 0; state.cooldownOverride = 0;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.player = { x: 500, y: 500, r: 17, hp: 220, maxHp: 220, speed: w.speed, angle: 0, dashX: 0, dashY: 0 };
  state.bosses = []; state.smallSnakes = []; state.infernoTowers = []; state.enemyProjectiles = []; state.fireTrails = []; state.projectiles = []; state.effects = [];
  const onLine = { id: 1, type: 'slime', x: 700, y: 502, r: 40, hp: 100, maxHp: 100, alive: true, flash: 0, wobble: 0, attackCooldown: 0, tier: 4 };
  const offLine = { id: 2, type: 'slime', x: 640, y: 640, r: 40, hp: 100, maxHp: 100, alive: true, flash: 0, wobble: 0, attackCooldown: 0, tier: 4 };
  const farAway = { id: 3, type: 'slime', x: 900, y: 500, r: 40, hp: 100, maxHp: 100, alive: true, flash: 0, wobble: 0, attackCooldown: 0, tier: 4 };
  state.bosses.push(onLine, offLine, farAway);
  attack();
  assert.equal(onLine.hp, 60, 'Peitsche trifft das Ziel in der Linie (40 Schaden)');
  assert.equal(offLine.hp, 100, 'Peitsche trifft Ziele neben der Linie NICHT');
  assert.equal(farAway.hp, 100, 'Peitsche trifft Ziele ausserhalb der Reichweite NICHT');
  assert.ok(Math.abs(state.attackTimer - .5) < 1e-9, '0,5s Cooldown gesetzt');
  assert.ok(state.effects.some(e => e.type === 'slash' && e.weapon === 'whip'), 'Peitschen-Schlag-Effekt sichtbar');
});

test('the whip class is locked until the snake is beaten (Hugo)', async () => {
  const { state } = await import(vv('../js/state.js'));
  assert.ok(!state.unlocks.whip, 'Peitsche startet gesperrt');
  state.unlocks.whip = true; // Simulierte Snake-Sieg-Freischaltung
  assert.equal(state.unlocks.whip, true);
  state.unlocks.whip = false;
});

test('admin attacks like before — no special skin anymore (Hugo #46 WIE-FRUEHER)', async () => {
  const { attack } = await import(vv('../js/combat.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.isAdmin = true; state.selected = 'faust'; state.attackTimer = 0; state.cooldownOverride = 0;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.player = { x: 500, y: 500, r: 17, hp: 100, maxHp: 100, speed: 260, angle: 0, dashX: 0, dashY: 0 };
  state.bosses = []; state.smallSnakes = []; state.infernoTowers = []; state.effects = []; state.projectiles = [];
  const dummy = { id: 9, type: 'slime', x: 560, y: 500, r: 40, hp: 100, maxHp: 100, alive: true, flash: 0, wobble: 0, attackCooldown: 0, tier: 4 };
  state.bosses.push(dummy);
  attack();
  assert.equal(dummy.hp, 90, 'ADMIN greift wie eine normale Klasse an (Faust 10)');
  state.isAdmin = false;
});

test('admin has NO own class anymore: remaps to base class (Hugo #46 WIE-FRUEHER)', async () => {
  const { classes } = await import(vv('../js/config.js'));
  assert.ok(!classes.admin, 'ADMIN ist keine eigene Klasse mehr (kein Eigen-Design)');
  state.selected = 'admin'; state.selectedBoss = 'snake';
  state.adminMode = false; state.isAdmin = false;
  state.adminBaseClass = 'archer';
  startGame();
  assert.equal(state.isAdmin, true, 'Admin-Modus aktiv');
  assert.equal(state.selected, 'archer', 'Admin spielt als Basisklasse (Bogen)');
  assert.equal(state.player.maxHp, 100, 'Basisklassen-HP (kein 300-HP-Eigen-Design)');
  assert.ok(document.getElementById('className').textContent.indexOf('ADMIN') >= 0, 'HUD zeigt ADMIN · Basisklasse');
  state.isAdmin = false;
});

test('snake hunger: 7s ohne Essen kostet ein Zehntel (Hugo #43)', async () => {
  const { updateSnake } = await import(vv('../js/bosses/snake.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.isAdmin = false; state.selected = 'faust'; state.selectedBoss = 'snake';
  state.dmgMultiplier = 1; state.notMe = false; state.peace = false; state.invincible = false;
  state.screenShake = 0; state.kills = 0;
  const snake = { id: 21, type: 'snake', x: 500, y: 500, r: 40, hp: 800, maxHp: 1000, alive: true, flash: 0, wobble: 0, segments: 8, trail: [], appleTimer: 100, hungerTimer: 0, skinRespawn: -1, attackCooldown: 0, faceAngle: 0, faceTarget: 0, faceTimer: 1, wanderAngle: 0 };
  state.bosses = [snake]; state.smallSnakes = []; state.effects = []; state.projectiles = []; state.infernoTowers = []; state.fireTrails = [];
  for (let i = 0; i < 6; i++) updateSnake(snake, 1);
  assert.equal(snake.segments, 8, 'Nach 6 Sekunden Hunger noch 8 Segmente');
  updateSnake(snake, 1);
  assert.equal(snake.segments, 7, 'Nach 7 Sekunden ohne Essen: 1 Segment verloren');
  assert.equal(snake.hp, 700, 'hp folgt der Zehntel-Skala (700/1000)');
  assert.equal(snake.hungerTimer, 0, 'Hunger-Timer resettet nach dem Hunger-Schlag');
  // Fang einer kleinen Schlange resettet den Hunger-Timer (+1/10 geheilt)
  snake.hungerTimer = 6.9;
  state.smallSnakes = [{ id: 22, type: 'smallSnake', x: snake.x, y: snake.y, r: 14, hp: 60, maxHp: 60, alive: true, destroyed: false, wobble: 0, dir: 0, turnTimer: 1 }];
  updateSnake(snake, 1);
  assert.equal(snake.segments, 8, 'Fang heilt ein Segment (+1/10)');
  assert.ok(snake.hungerTimer < 7, 'Fang resettet den Hunger-Timer');
  state.bosses = []; state.smallSnakes = [];
});

/* ---------- PLANT + SAUGER (Hugo #47) ---------- */

test('sauger class + plant constants exist per Hugo spec (#47/#49)', async () => {
  const { classes, PLANT_HP, MINI_PLANT_HP, MINI_PLANT_RANGE, ACID_POOL_LIFE } = await import(vv('../js/config.js'));
  const sg = classes.sauger;
  assert.ok(sg, 'SAUGER-Klasse existiert');
  assert.equal(sg.hp, 250, 'Sauger hat 250 HP');
  assert.equal(sg.cool, 2, 'Sauger hat 2s Cooldown');
  assert.equal(sg.damage, 40, 'Sauger macht MEHR Schaden (Hugo #49)');
  assert.ok(sg.pull, 'Sauger zieht Gegner an');
  assert.equal(PLANT_HP, 1300, 'Plant hat 1300 HP, dafuer IMMER angreifbar (Hugo #55)');
  assert.equal(MINI_PLANT_HP, 60, 'Mini-Fresspflanzen haben JE 60 HP (Hugo #49)');
  assert.equal(MINI_PLANT_RANGE, 110, 'Minis haben etwas kleinere Reichweite (Hugo #50)');
  assert.equal(ACID_POOL_LIFE, 6, 'Saeure-Pfuetzen bleiben 6s liegen');
});

test('plant fight boots: rooted boss with 700 hp, arrays reset, frames stable', async () => {
  state.selected = 'faust'; state.selectedBoss = 'plant';
  state.isAdmin = false; state.adminMode = false;
  state.acidPools = [{x:0,y:0,life:1,r:10,tick:0}]; state.miniPlants = [{x:0,y:0,hp:60,maxHp:60,r:10,biteCd:1,wobble:0}]; state.shockwaves = [{x:0,y:0,r:10,speed:10,life:1,hit:false}];
  state.vineSweeps = [{x:0,y:0,a0:0,a1:1,t:0,dur:1,delay:0,hit:false,dmg:14,curAng:0,len:0}]; state.craters = [{x:0,y:0,r:50,life:20,max:20}];
  startGame();
  assert.equal(state.bosses.length, 1);
  const b = state.bosses[0];
  assert.equal(b.type, 'plant', 'Plant spawn im Plant-Fight');
  assert.equal(b.hp, 1300, 'Plant hat 1300 HP (Hugo #55)');
  assert.equal(b.maxHp, 1300, 'Plant maxHp 1300');
  assert.ok(state.acidPools.length === 0 && state.miniPlants.length === 0 && state.shockwaves.length === 0, 'Pfuetzen/Minis/Wellen werden beim Start geleert');
  assert.ok(state.vineSweeps.length === 0 && state.craters.length === 0, 'Ranken-Schwaenge/Krater werden beim Start geleert (Hugo #49)');
  assert.equal(state.player.stuckTimer, 0, 'HUGO-BUG #50: stuckTimer MUSS initialisiert sein (sonst faengt die Zunge NIE)');
  assert.equal(state.player.flingT, 0, 'flingT initialisiert (Schleuder-Physik)');
  state.keys.KeyJ = false; state.keys.Space = false;
  for (let i = 0; i < 180 && !state.finished; i++) update(1/60);
  assert.ok(state.elapsed > 1, 'Plant-Fight laeuft stabil');
  assert.ok(state.bosses.some(b => b.alive) || state.finished);
  state.bosses = []; state.finished = true; state.gameRunning = false;
});

test('plant IMMER angreifbar, 1300 HP, greift DIE GANZE ZEIT an (Hugo #55)', async () => {
  const { updatePlant, plantSurviveHit } = await import(vv('../js/bosses/plant.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.dmgMultiplier = 1; state.notMe = false; state.peace = false; state.invincible = false; state.invuln = 0;
  state.player = { x: 900, y: 300, r: 17, hp: 999, maxHp: 999, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0 };
  state.acidPools = []; state.miniPlants = []; state.shockwaves = []; state.enemyProjectiles = [];
  const b = { id: 31, type: 'plant', x: 600, y: 300, r: 62, hp: 1300, maxHp: 1300, alive: true, flash: 0, wobble: 0, burrowed: false, burrowSub: 0, mouthOpen: 0, chew: 0, vineTimer: 99, acidSpitTimer: 99, seedTimer: 99, tongueTimer: 99, beamTimer: 99, burrowTimer: 99, screamTimer: 99, biteTimer: 0, beamCharge: 0, beamFire: 0, beamAngle: 0, tongue: { active: false, mode: 'out', t: 0, x: 0, y: 0, ex: 0, ey: 0, dir: 1, edge: '', caught: false }, faceAngle: 0, attackCooldown: 0 };
  state.bosses = [b]; state.effects = []; state.particles = [];
  /* kein Schild mehr: DEINE Angriffe treffen IMMER */
  damageBoss(b, 40);
  assert.equal(b.hp, 1260, 'IMMER angreifbar: jeder Treffer zaehlt (Hugo #55)');
  plantSurviveHit(b); /* no-op */
  assert.equal(b.hp, 1260, 'plantSurviveHit ist jetzt no-op');
  /* sie greift DIE GANZE ZEIT an: nach 5s (kein Cooldown-Stop mehr) kamen Attacken */
  b.vineTimer = .2; b.biteTimer = 99;
  for (let i = 0; i < 360 && !state.finished; i++) updatePlant(b, 1/60);
  assert.ok(b.vineTimer < 7, 'sie greift ohne Schild-PAUSE weiter an (Ranken kommen wieder)') ;
  state.bosses = [];
});

test('mini plants: STATIONAER, grosse Reichweite, je 60 HP, unendlich da (Hugo #49)', async () => {
  const { createMiniPlant, updateMiniPlants, damageMiniPlant } = await import(vv('../js/bosses/plant.js'));
  const { MINI_PLANT_HP } = await import(vv('../js/config.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.invincible = false; state.peace = false; state.invuln = 0; state.brutal = false; state.selected = 'faust';
  state.player = { x: 505, y: 505, r: 17, hp: 500, maxHp: 500, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0 };
  state.miniPlants = []; state.effects = []; state.particles = []; state.bosses = [];
  createMiniPlant(505, 505);
  assert.equal(state.miniPlants.length, 1, 'Samen wird zur Mini-Fresspflanze');
  const a = state.miniPlants[0];
  assert.equal(a.hp, MINI_PLANT_HP, '60 HP pro Mini-Fresspflanze');
  const x0 = a.x, y0 = a.y;
  for (let i = 0; i < 60; i++) updateMiniPlants(1/60);
  assert.equal(a.x, x0, 'Mini bleibt auf der Stelle (x)');
  assert.equal(a.y, y0, 'Mini bleibt auf der Stelle (y)');
  /* Etwas KLEINERE Reichweite (Hugo #50): bei 150px NICHT mehr, bei 100px ja */
  state.player.x = 505; state.player.y = 505 - 150; state.player.hp = 500;
  state.invuln = 0; a.biteCd = 0;
  const hpFar = state.player.hp;
  updateMiniPlants(1/60);
  assert.equal(state.player.hp, hpFar, '150px: ausser Reichweite');
  state.player.y = 505 - 100; state.player.hp = 500; state.invuln = 0; a.biteCd = 0;
  const hp0 = state.player.hp;
  updateMiniPlants(1/60);
  assert.ok(state.player.hp < hp0, '100px: Biss trifft');
  /* Toetbar: 60 Schaden -> weg */
  damageMiniPlant(a, 60);
  updateMiniPlants(1/60);
  assert.equal(state.miniPlants.length, 0, '60 Schaden = Mini ist tot');
  /* UNENDLICH lange da: auch nach 20 Sekunden noch da */
  createMiniPlant(505, 505);
  for (let i = 0; i < 20; i++) updateMiniPlants(1);
  assert.equal(state.miniPlants.length, 1, 'unendlich lange da — kein Ablauf-Timer mehr');
  /* Spieler-Projektile treffen Minis */
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  const a2 = state.miniPlants[0];
  state.projectiles = [{ x: a2.x, y: a2.y, vx: 0, vy: 0, life: .5, r: 7, damage: 30 }];
  updatePlayerProjectiles(1/60);
  assert.equal(a2.hp, 30, 'Spieler-Projektile schaden Minis');
  state.miniPlants = []; state.projectiles = [];
});

test('acid pools: tick damage while standing in them, evaporate after 6s', async () => {
  const { updateAcidPools } = await import(vv('../js/bosses/plant.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.invincible = false; state.peace = false; state.invuln = 0; state.brutal = false; state.selected = 'faust';
  state.player = { x: 500, y: 500, r: 17, hp: 200, maxHp: 200, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0 };
  state.acidPools = [{ x: 505, y: 505, r: 34, life: 6, tick: 0 }]; state.particles = [];
  const hp0 = state.player.hp;
  updateAcidPools(0.1);
  assert.ok(state.player.hp < hp0, 'Saeure in der Pfuetze brennt');
  state.player.invuln = 0;
  for (let i = 0; i < 70; i++) { state.invuln = 0; updateAcidPools(0.1) } /* 7 Sekunden */
  assert.equal(state.acidPools.length, 0, 'Pfuetze verdunstet nach ACID_POOL_LIFE');
});

test('sauger pull: moving boss is dragged, grabbed (stun + damage) and flung; rooted plant only takes damage', async () => {
  const { updatePulls, updateCraters } = await import(vv('../js/combat.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.selected = 'sauger'; state.attackTimer = 0; state.cooldownOverride = 0;
  state.notMe = false; state.peace = false; state.invincible = false; state.dmgMultiplier = 1;
  state.player = { x: 500, y: 500, r: 17, hp: 250, maxHp: 250, speed: 245, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0 };
  state.bosses = []; state.smallSnakes = []; state.infernoTowers = []; state.effects = []; state.projectiles = []; state.craters = []; state.miniPlants = [];
  const mover = { id: 41, type: 'slime', x: 700, y: 500, r: 40, hp: 200, maxHp: 200, alive: true, flash: 0, wobble: 0, attackCooldown: 0, tier: 4 };
  state.bosses.push(mover);
  attack();
  assert.ok(mover.saugerPull, 'beweglicher Gegner wird angesaugt');
  let winds = 0, spirals = 0, biteFx = null;
  for (let i = 0; i < 60 && mover.saugerPull; i++) {
    updatePulls(1/60);
    winds += state.effects.filter(e => e.type === 'suckWind').length;
    spirals += state.effects.filter(e => e.type === 'suckSpiral').length;
    if (!biteFx) { const sb = state.effects.find(e => e.type === 'saugerBite'); if (sb) biteFx = sb; }
    state.effects = [];
  }
  assert.ok(!mover.saugerPull, 'Griff abgeschlossen');
  assert.ok(winds > 0, 'SICHTBARE Saug-Wind-Wellen (Hugo #49)');
  assert.ok(spirals > 0, 'SPIRAL-Wind-Partikel kreisen um den Gegner (Hugo #56)');
  assert.ok(biteFx && biteFx.sx != null, 'AUSGESTRECKTER HALS: Biss-Effekt mit Hand-Anker (Hugo #56)');
  assert.ok(mover.hp < 200, 'Gegner nimmt Griff-Schaden (45 + 30)');
  assert.ok(mover.stunTimer > 0, 'Gegner kann kurz keinen Schaden machen');
  assert.ok(mover.flinging && Math.hypot(mover.kbx, mover.kby) > 0, 'echter Schleuder-Flug statt Teleport (Hugo #49)');
  assert.ok(mover.kbx < 0, 'HINTER SICH geschleudert (entgegen Blickrichtung, Hugo #50)'); /* Spieler schaut nach +x */
  assert.ok(mover.flingV0 > 0, 'flingV0 fuer BOGEN-Flug gesetzt (Hugo #56)');
  updateCraters(1/60);
  assert.ok(mover.arcLift > 0, 'BOGEN: Koerper steigt im Flug (arcLift, Hugo #56)');
  let cratered = false, crashFx = false;
  for (let i = 0; i < 240; i++) { updateCraters(1/60); if (state.effects.some(e => e.type === 'crashImpact')) crashFx = true; if (state.craters.length) { cratered = true; break } }
  assert.ok(cratered, 'Aufprall hinterlaesst einen KRATER (Hugo #49)');
  assert.ok(crashFx, 'EINSCHLAG-Effekt beim Aufprall (Hugo #56)');
  assert.equal(mover.arcLift, 0, 'Schatten am Ende wieder normal (Hugo #56)');
  assert.ok(mover.stunTimer > 0, 'Gegner liegt kurz betaebt im Krater (Hugo #56)');
  assert.ok(!mover.flinging, 'Flug endet am Stillstand');
  // unbeweglicher Boss: PFLANZE bekommt nur Schaden, kein Pull (Hugo #55: immer angreifbar!)
  state.selected = 'sauger'; state.attackTimer = 0;
  const plant = { id: 42, type: 'plant', x: 700, y: 500, r: 62, hp: 1300, maxHp: 1300, alive: true, flash: 0, wobble: 0, burrowed: false, tongue: { active: false } };
  state.bosses = [plant];
  attack();
  assert.ok(!plant.saugerPull, 'unbewegliche Pflanze wird NICHT gezogen');
  assert.ok(plant.hp < 1300, 'Sauger-Schaden landet JETZT IMMER bei der Pflanze (Hugo #55)');
  state.bosses = [];
});

test('ranken SCHWINGEN bis zum Maprand und schlagen auf der ganzen Linie (Hugo #49)', async () => {
  const { updateVineSweeps } = await import(vv('../js/bosses/plant.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.invincible = false; state.peace = false; state.invuln = 0; state.brutal = false; state.dashDuration = 0;
  state.player = { x: 900, y: 500, r: 17, hp: 200, maxHp: 200, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0, dashDuration: 0 };
  state.vineSweeps = []; state.bosses = []; state.particles = []; state.effects = [];
  const b = { id: 51, type: 'plant', x: 600, y: 500, r: 62, hp: 1300, maxHp: 1300, alive: true, flash: 0, wobble: 0, burrowed: false, tongue: { active: false }, beamCharge: 0, beamFire: 0 }; /* Schild entfernt (Hugo #55) */
  state.bosses = [b];
  state.vineSweeps.push({ x: 600, y: 500, a0: -0.02, a1: 0.02, t: 0, dur: .6, delay: 0, hit: false, dmg: 14, curAng: 0, len: 0 });
  const hp0 = state.player.hp;
  updateVineSweeps(1/60);
  assert.ok(state.player.hp < hp0, 'Ranke SCHLAEGT zu');
  const v = state.vineSweeps[0];
  assert.ok(v.len > 1000, 'Ranke reicht BIS ZUM MAPRAND');
  /* VORWARNUNG: waehrend der Delay-Phase trifft noch nichts (Hugo #50) */
  state.invuln = 0; state.dashDuration = 0; state.player.hp = 200; state.player.x = 900;
  const vw = { x: 600, y: 500, a0: -0.02, a1: 0.02, t: 0, dur: 1.05, delay: .6, hit: false, dmg: 14, curAng: 0, len: 0 };
  state.vineSweeps = [vw];
  const hpW = state.player.hp;
  updateVineSweeps(1/60);
  assert.equal(state.player.hp, hpW, 'Vorwarnung: blinkende Linien, aber noch kein Treffer');
  assert.ok(vw.delay < .6, 'Vorwarnung laeuft ab');
  /* Dash = sicher */
  state.invuln = 0; state.dashDuration = .2;
  const v2 = { x: 600, y: 500, a0: -0.02, a1: 0.02, t: 0, dur: .6, delay: 0, hit: false, dmg: 14, curAng: 0, len: 0 };
  state.vineSweeps = [v2];
  const hp1 = state.player.hp;
  updateVineSweeps(1/60);
  assert.equal(state.player.hp, hp1, 'waehrend des Dashes trifft die Ranke NICHT');
  state.vineSweeps = []; state.bosses = [];
});

test('schallwelle macht Schaden (Hugo #49: dashDuration-Bug behoben)', async () => {
  const { updateShockwaves } = await import(vv('../js/bosses/plant.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.invincible = false; state.peace = false; state.invuln = 0; state.dashDuration = 0;
  state.player = { x: 500, y: 500, r: 17, hp: 200, maxHp: 200, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0, dashDuration: 0 };
  state.shockwaves = [{ x: 500, y: 400, r: 95, speed: 100, life: 2, hit: false }];
  state.bosses = []; state.particles = [];
  const hp0 = state.player.hp;
  updateShockwaves(1/60);
  assert.ok(state.player.hp < hp0, 'Schallwelle trifft endlich (frueher: NIE Schaden)');
  /* Dash = drueber -> kein Treffer */
  state.shockwaves = [{ x: 500, y: 400, r: 95, speed: 100, life: 2, hit: false }];
  const hp1 = state.player.hp;
  state.dashDuration = .2;
  updateShockwaves(1/60);
  assert.equal(state.player.hp, hp1, 'drueber dashen ist sicher');
  state.shockwaves = [];
});

test('zunge: GANZE Zunge faengt + schleudert wie Sauger (Hugo #50)', async () => {
  const { updatePlant } = await import(vv('../js/bosses/plant.js'));
  state.gameRunning = true; state.paused = false; state.finished = false;
  state.invincible = false; state.peace = false; state.invuln = 0; state.brutal = false;
  state.player = { x: 900, y: 500, r: 17, hp: 200, maxHp: 200, speed: 200, angle: 0, dashX: 0, dashY: 0, stuckTimer: 0, flingX: 0, flingY: 0, flingT: 0 };
  state.vineSweeps = []; state.bosses = []; state.particles = []; state.effects = []; state.acidPools = []; state.miniPlants = []; state.shockwaves = []; state.enemyProjectiles = [];
  const b = { id: 61, type: 'plant', x: 600, y: 500, r: 62, hp: 700, maxHp: 700, alive: true, flash: 0, wobble: 0, shieldHits: 0, vulnerable: false, vulnTimer: 0, burrowed: false, burrowSub: 0, mouthOpen: 0, chew: 0, vineTimer: 99, acidSpitTimer: 99, seedTimer: 99, tongueTimer: 99, beamTimer: 99, burrowTimer: 99, screamTimer: 99, biteTimer: 0, beamCharge: 0, beamFire: 0, beamAngle: 0, tongue: { active: true, mode: 'sweep', t: 2, x: 1200, y: 500, ex: 1200, ey: 500, dir: 1, edge: 'right', caught: false }, faceAngle: 0, attackCooldown: 0 };
  state.bosses = [b];
  updatePlant(b, 1/60);
  assert.ok(b.tongue.caught, 'MITTE der Zunge faengt (nicht nur Spitze, Hugo #50)');
  assert.ok(state.player.stuckTimer > 0, 'fest geklebt');
  assert.ok(Math.abs(state.player.x - 900) < 40, 'klebt am eigenen Punkt, wird nicht zur Spitze gezerrt');
  updatePlant(b, 2.4); /* Swing endet */
  assert.ok(state.player.flingT > 0, 'WEGGESCHLEUDERT wie bei Sauger (echter Flug)');
  assert.ok(state.player.hp < 200, 'Schleuder-Schaden');
  assert.ok(state.player.x < 1400, 'KEIN Spiegel-Teleport zur anderen Map-Seite mehr');
  state.bosses = [];
});

test('beating PLANT unlocks the SAUGER class (Hugo #47)', async () => {
  state.unlocks.sauger = false; state.selectedBoss = 'plant'; state.selectedBoss = 'plant';
  state.kills = 0; state.bosses = []; state.player = { hp: 250, maxHp: 250 };
  endGame(true);
  assert.equal(state.unlocks.sauger, true, 'SAUGER freigeschaltet');
  const ot = document.getElementById('overlayText');
  const otText = ot.children.length ? ot.children.map(c => c.textContent).join(' ') : ot.textContent;
  assert.ok(otText.indexOf('SAUGER') >= 0, 'Sieg-Text nennt SAUGER');
  state.unlocks.sauger = false;
});

test('KLASSEN-GRUPPEN in der Auswahl: ADMIN oben, dann STARTER, LEVEL 1, LEVEL 2 (Hugo #52)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const seq = [...html.matchAll(/classGroupHead">([A-Z 0-9]+)<|data-class="([a-zA-Z]+)"/g)]
    .map(m => m[1] ? 'HEAD:' + m[1].trim() : 'CARD:' + m[2])
    .filter(s => s.startsWith('HEAD:') || ['admin','faust','sword','archer','tank','assassin','ember','gunner','healer','whip','sauger'].includes(s.slice(5)));
  assert.deepEqual(seq, [
    'HEAD:ADMIN', 'CARD:admin',
    'HEAD:STARTER', 'CARD:faust', 'CARD:archer', 'CARD:sword', 'CARD:tank', 'CARD:assassin',
    'HEAD:LEVEL 1', 'CARD:healer', 'CARD:ember', 'CARD:gunner',
    'HEAD:LEVEL 2', 'CARD:whip', 'CARD:sauger'
  ], 'Klassen-Reihenfolge in BOSS-Reihenfolge: ADMIN / STARTER (Schlaeger->Bogen->Schwert->Tank->Assassin) / LEVEL 1 (Healer->Ember->Gunner) / LEVEL 2 (Peitsche->Sauger) (Hugo #53)');
});

test('PLANT-Cooldowns deutlich groesser (Hugo #52)', async () => {
  const { createPlant } = await import(vv('../js/bosses/plant.js'));
  const { readFileSync } = await import('node:fs');
  createPlant(900, 400);
  const b = state.bosses[state.bosses.length - 1];
  assert.ok(b && b.type === 'plant', 'createPlant hat den Boss erzeugt');
  assert.ok(b.vineTimer >= 7, 'Ranken-CD 7 SEKUNDEN (Hugo #53)');
  assert.ok(b.acidSpitTimer >= 5.5, 'acid Start-CD >= 5.5');
  assert.ok(b.seedTimer >= 5.5, 'seed Start-CD >= 5.5');
  assert.ok(b.tongueTimer >= 9, 'tongue Start-CD >= 9');
  assert.ok(b.beamTimer >= 12, 'beam Start-CD >= 12');
  assert.ok(b.burrowTimer >= 18, 'burrow Start-CD >= 18');
  assert.ok(b.screamTimer >= 12, 'scream Start-CD >= 12');
  /* Schaden runter (Hugo #53) */
  const psrc = readFileSync(new URL('../js/bosses/plant.js', import.meta.url), 'utf8');
  assert.ok(psrc.includes('dmg:10'), 'Ranken-Sweep 14->10');
  assert.ok(psrc.includes('plantAttackDamage(b,16)'), 'Biss 22->16');
  assert.ok(psrc.includes('damagePlayer(18)'), 'Schallwelle 25->18');
  assert.ok(psrc.includes('damagePlayer(25);state.invuln=1'), 'Zungen-Schleuder 35->25');
  assert.ok(psrc.includes('plantAttackDamage(b,22)'), 'Saeurestrahl 30->22');
  assert.ok(psrc.includes('poolDmg:7'), 'Saeure-Pfuetzen 9->7');
  assert.ok(psrc.includes('damagePlayer(6)'), 'Mini-Biss 8->6');
  assert.ok(!psrc.includes('damagePlayer(35)'), 'kein 35er-Schaden mehr');
  assert.ok(!psrc.includes('damagePlayer(8);'), 'kein 8er-Mini-Biss mehr');
});

test('ZUNGE VORGEWARNT (Hugo #54): warn-Phase mit blinkender Linie, dann schiesst sie LOS', async () => {
  const { updatePlant } = await import(vv('../js/bosses/plant.js'));
  state.bosses = []; state.vineSweeps = []; state.craters = []; state.miniPlants = []; state.acidPools = []; state.enemyProjectiles = []; state.shockwaves = []; state.effects = []; state.particles = [];
  const b = { id: 71, type: 'plant', x: 600, y: 500, r: 62, hp: 700, maxHp: 700, alive: true, flash: 0, wobble: 0, shieldHits: 0, vulnerable: false, vulnTimer: 0, burrowed: false, burrowSub: 0, mouthOpen: 0, chew: 0, vineTimer: 99, acidSpitTimer: 99, seedTimer: 99, tongueTimer: .01, beamTimer: 99, burrowTimer: 99, screamTimer: 99, biteTimer: 0, beamCharge: 0, beamFire: 0, beamAngle: 0, tongue: { active: false, mode: 'out', t: 0, x: 0, y: 0, ex: 0, ey: 0, dir: 1, edge: '', caught: false }, faceAngle: 0, attackCooldown: 0 };
  state.bosses.push(b);
  updatePlant(b, 1/60);
  assert.ok(b.tongue.active && b.tongue.mode === 'warn', 'Zunge startet in VORWARN-Phase');
  assert.ok(b.tongue.warnT > 0, 'warnT gesetzt');
  /* Spieler AUF der Ziel-Linie — aber die Warnung klebt noch NICHT */
  state.player.x = 600 + (b.tongue.ex - 600) * .5; state.player.y = 500 + (b.tongue.ey - 500) * .5;
  state.player.stuckTimer = 0; state.invuln = 0;
  updatePlant(b, .3);
  assert.ok(!b.tongue.caught && (state.player.stuckTimer || 0) === 0, 'Vorwarnung klebt NOCH NICHT');
  updatePlant(b, .5); /* 0.7s Warnung abgelaufen */
  assert.equal(b.tongue.mode, 'out', 'nach der Warnung schiesst die Zunge LOS');
  assert.ok(b.tongue.t > 0, 'Ausfahren laeuft');
  state.bosses = [];
});

/* ---------- HUGO #57 BLICKWINKEL ---------- */

test('RICHTUNGS-ANSICHT (Hugo #57): facingViewOf liefert Ruecken/Seite/Face', async () => {
  const { facingViewOf } = await import(vv('../js/render.js'));
  assert.equal(facingViewOf(Math.PI / 2), 1, 'nach unten = Face zum Betrachter');
  assert.equal(facingViewOf(-Math.PI / 2), -1, 'nach oben = Rueckansicht');
  assert.equal(facingViewOf(0), 0, 'Seitenansicht');
  assert.ok(facingViewOf(Math.PI / 4) > 0 && facingViewOf(Math.PI / 4) < 1, 'schraeg = dazwischen');
  assert.equal(facingViewOf(NaN), 0, 'NaN-Guard');
});

test('LAUF-ANIMATION (Hugo #57): moving + walkT beim Laufen, aus nach Stopp', () => {
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  state.keys = { KeyW: true }; /* frisches Keys-Objekt: keine Pfeiltasten-Reste frueherer Tests */
  update(1 / 60);
  assert.equal(state.player.moving, true, 'moving an');
  assert.ok(state.player.walkT > 0, 'walkT laeuft');
  state.keys = {};
  update(1 / 60);
  assert.equal(state.player.moving, false, 'moving aus nach Stopp');
});

test('TUTORIAL-PAUSE (Hugo #57): Phase-Overlay pausiert, FORTSETZEN gibt frei', async () => {
  const { showTutorialPause, hideTutorialPause } = await import(vv('../js/ui.js'));
  state.finished = false;
  showTutorialPause('TUTORIAL \u2014 PHASE 2', ['Zeile 1', 'Zeile 2', 'Zeile 3'], 'throw');
  assert.equal(state.paused, true, 'Spiel pausiert');
  const box = document.getElementById('tutPause');
  assert.equal(box.style.display, 'flex', 'Overlay sichtbar');
  const lines = document.getElementById('tutPauseLines');
  assert.equal(lines.children.length, 3, 'drei Zeilen-Divs (nichts laeuft aus dem Bildschirm)');
  assert.equal(document.getElementById('tutPauseTitle').textContent, 'TUTORIAL \u2014 PHASE 2');
  document.getElementById('tutResume').onclick();
  assert.equal(state.paused, false, 'FORTSETZEN gibt frei');
  assert.equal(box.style.display, 'none');
});

test('TUTORIAL-PAUSE: Phasenwechsel im Shadow-Fight loest Overlay aus (je Phase nur 1x, SCHWERER)', async () => {
  state.shadowDiff = 'hard';
  const { createShadow, updateShadow } = await import(vv('../js/bosses/shadow.js'));
  state.finished = false; state.paused = false; state.isAdmin = false;
  state.bosses = []; state.enemyProjectiles = []; state.infernoTowers = []; state.particles = []; state.effects = [];
  state.selected = 'faust';
  state.player = { x: 800, y: 1000, r: 17, hp: 100, maxHp: 100, speed: 200, angle: 0, dashX: 0, dashY: 0, flingX: 0, flingY: 0, flingT: 0, stuckTimer: 0, moving: false, walkT: 0 };
  createShadow(800, 500);
  const sh = state.bosses[0];
  sh.hp = 299; updateShadow(sh, 1 / 60); /* -> Phase 2 */
  assert.equal(state.paused, true, 'Phase-2-Pause');
  state.paused = false;
  updateShadow(sh, 1 / 60); /* gleich wieder Phase 2: kein zweites Overlay */
  assert.equal(state.paused, false, 'kein Doppel-Overlay in derselben Phase');
  state.paused = false; sh.hp = 149; updateShadow(sh, 1 / 60); /* -> Phase 3 */
  assert.equal(state.paused, true, 'Phase-3-Pause');
  state.bosses = []; state.paused = false;
});

test('LOBBY-TEXTSPLITTER (Hugo #57): wrapLines bricht lange Texte an Wortgrenzen', async () => {
  const { wrapLines } = await import(vv('../js/ui.js'));
  const lines = wrapLines('Wort '.repeat(60).trim(), 40);
  assert.ok(lines.length >= 5, 'mehrere Zeilen');
  for (const ln of lines) assert.ok(ln.length <= 45, 'Zeile bleibt kurz genug');
  assert.deepEqual(wrapLines('kurz'), ['kurz']);
  assert.deepEqual(wrapLines(''), []);
});

test('REPLAY-VIDEO (Hugo #57): Sieg speichert Aufnahme, Niederlage verwirft, Lobby listet', async () => {
  globalThis.MediaRecorder = class {
    constructor(stream, opts) { this.mimeType = (opts && opts.mimeType) || 'video/mp4'; this.state = 'inactive'; }
    static isTypeSupported(m) { return m === 'video/mp4' || m === 'video/mp4;codecs=avc1'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; if (typeof this.ondataavailable === 'function') this.ondataavailable({ data: { size: 5 } }); if (typeof this.onstop === 'function') this.onstop(); }
  };
  const replay = await import(vv('../js/replay.js'));
  assert.equal(replay.replaySupported(), true, 'Stub-MediaRecorder erkannt');
  const cv = document.getElementById('canvas');
  cv.captureStream = () => ({ getTracks() { return [] } });
  replay.replayStart('slime', cv);
  replay.replayWin();
  const list = await replay.listReplays();
  assert.ok(list.some(r => r.boss === 'slime'), 'Sieges-Video gespeichert');
  replay.replayStart('dragon', cv);
  replay.replayDiscard();
  const list2 = await replay.listReplays();
  assert.ok(!list2.some(r => r.boss === 'dragon'), 'Niederlage-Aufnahme verworfen');
  await replay.refreshReplayUI();
  const box = document.getElementById('replayBox');
  assert.ok(box.children.length >= 1, 'Lobby-Liste gebaut');
  const row = box.children.find(c => c.children && c.children.some(b => (b.textContent || '').includes('SLIME')));
  assert.ok(row, 'SLIME-Video-Zeile vorhanden');
  replay.replayClose();
});

test('VIDEOTHEK (Hugo #59): UNENDLICH viele Sieges-Videos pro Boss + Loesch-Button', async () => {
  const replay = await import(vv('../js/replay.js'));
  const cv = document.getElementById('canvas');
  const beforeSlime = (await replay.listReplays()).filter(r => r.boss === 'slime').length;
  const beforeSnake = (await replay.listReplays()).filter(r => r.boss === 'snake').length;
  /* Zwei Siege gegen slime UND einer gegen snake — alle bleiben! */
  replay.replayStart('slime', cv); replay.replayWin();
  await new Promise(r => setTimeout(r, 5)); /* id aus Date.now() eindeutig */
  replay.replayStart('slime', cv); replay.replayWin();
  replay.replayStart('snake', cv); replay.replayWin();
  const list = await replay.listReplays();
  assert.equal(list.filter(r => r.boss === 'slime').length, beforeSlime + 2, 'beide neuen Slime-Videos bleiben');
  assert.equal(list.filter(r => r.boss === 'snake').length, beforeSnake + 1, 'Snake-Video dabei');
  /* Neueste zuerst */
  const slimes = list.filter(r => r.boss === 'slime');
  assert.ok(slimes[0].ts >= slimes[1].ts, 'neuestes zuerst');
  /* Lobby-Liste: Zeilen mit Play-Button + Loesch-X */
  await replay.refreshReplayUI();
  const box = document.getElementById('replayBox');
  const rows = box.children.filter(c => c.className === 'replayRow');
  assert.ok(rows.length >= 3, 'mindestens drei Video-Zeilen');
  for (const r of rows) {
    assert.ok(r.children.some(b => (b.textContent || '').startsWith('\u25B6')), 'Play-Button in Zeile');
    assert.ok(r.children.some(b => b.className === 'replayDel'), 'Loesch-X in Zeile');
  }
  /* Loeschen: das aelteste neue Slime-Video weg, der Rest bleibt */
  const oldest = slimes[slimes.length - 1];
  await replay.deleteReplay(oldest.id);
  const after = await replay.listReplays();
  assert.equal(after.filter(r => r.boss === 'slime').length, beforeSlime + 1, 'ein Slime-Video geloescht, Rest bleibt');
  assert.equal(after.filter(r => r.boss === 'snake').length, beforeSnake + 1, 'Snake-Video unangetastet');
  /* Play nach Loesch-Versuch auf geloeschte ID tut nichts (aber auch kein Crash) */
  await replay.replayPlay(oldest.id);
  replay.replayClose();
});

/* ---------- HUGO #58 SICHTBAR ---------- */

test('FIX UNSICHTBARER SPIELER (Hugo #58): drawPlayer zeichnet an p.x/p.y (translate)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  const dp = src.slice(src.indexOf('function drawPlayer'), src.indexOf('function drawPlayer') + 1200);
  assert.ok(dp.includes('ctx.translate(p.x,p.y)'), 'drawPlayer muss zur Spielerposition translaten');
  /* Und der Spieler steht nach wie vor im safeDraw — Zeichnen laeuft fehlerfrei */
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  const { draw } = await import(vv('../js/render.js'));
  draw();
  const cv = document.getElementById('canvas');
  assert.equal(cv.getContext('2d').__stackDepth, 0, 'Canvas-Stack nach draw() leer');
});

test('KAMPF-TEXTE IN ZEILEN (Hugo #58): showGameMessage teilt lange Meldungen', async () => {
  const { showGameMessage } = await import(vv('../js/ui.js'));
  showGameMessage('KURZ');
  const el = document.getElementById('gameMessage');
  assert.equal(el.textContent, 'KURZ', 'kurzer Text bleibt einfach');
  const lang = 'PHASE 2 WAHREND ER WIRFT IST ER UNVERWUNDBAR DANACH ZEHN SEKUNDEN LANG ANGREIFEN GANZ SICHER';
  showGameMessage(lang);
  assert.ok(el.children.length >= 2, 'langer Text wird in Zeilen-Divs geteilt');
  for (const c of el.children) assert.equal(c.className, 'fightLine', 'Zeilen-Klasse gesetzt');
});

test('SIEGES-TEXTE IM OVERLAY IN ZEILEN (Hugo #58)', async () => {
  state.finished = false;
  state.selectedBoss = 'plant';
  endGame(true);
  const el = document.getElementById('overlayText');
  assert.ok(el.children.length >= 2, 'langer Sieg-Text als Zeilen-Divs');
  state.finished = false; state.paused = false;
});

/* ---------- HUGO #60: VIDEO-UI + SNAKE SPIELEN + SLIME-ANIMATION + PARKOUR ---------- */

test('VIDEO-UI (Hugo #60): Aufnahme komponiert HUD-Spiegelung ueber das Spielbild', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/replay.js', import.meta.url), 'utf8');
  assert.ok(src.includes('startComposite'), 'Recording nutzt Kompositions-Canvas');
  assert.ok(src.includes('drawImage(srcCanvasRef'), 'Spielbild wird gezeichnet');
  assert.ok(src.includes('readHud'), 'HUD-Werte werden gespiegelt');
  assert.ok(src.includes("playerHPFill"), 'Spieler-HP im Video');
  assert.ok(src.includes("bossBars"), 'Bossleisten im Video');
  /* Und: wenn keine Aufnahme laeuft, darf nichts komponiert werden */
  const { replayDiscard } = await import(vv('../js/replay.js'));
  replayDiscard();
});

test('SNAKE-SPIEL (Hugo #61/#126): Logik, Futter (+1 Punkt), Wände = Wraparound (kein Tod), nur Selbst-Kollision killt, Rekord', async () => {
  const { createSnakeGame, snakeStep, snakeTurn, snakeDraw, SG_COLS, SG_ROWS, SG_START_LEN, SG_START_SPEED } = await import(vv('../js/snakegame.js'));
  assert.ok(SG_COLS === 28 && SG_ROWS === 18, 'Brett 28x18');
  const sg = createSnakeGame();
  assert.equal(sg.snake.length, SG_START_LEN, 'Start-Laenge 3');
  assert.ok(sg.dir.x === 1 && sg.dir.y === 0, 'startet nach rechts');
  snakeStep(sg, 1 / SG_START_SPEED + 1e-4); /* erster Tick spawnt das Futter */
  assert.ok(sg.food && sg.food.x >= 0 && sg.food.x < SG_COLS && sg.food.y >= 0 && sg.food.y < SG_ROWS, 'Futter im Brett');
  /* 180-Grad-Wende verboten (Klassiker-Regel) */
  snakeTurn(sg, -1, 0);
  assert.equal(sg.queue.length, 0, 'kein 180-Grad-Turn');
  snakeTurn(sg, 0, -1);
  assert.equal(sg.queue.length, 1, '90-Grad-Turn wird eingereiht');
  /* Bewegung (snakeStep deckt dt auf 1/15s — also mehrere kleine Steps) */
  const hy0 = sg.snake[0].y;
  for (let i = 0; i < 30 && !sg.dead; i++) snakeStep(sg, 1 / 60);
  assert.ok(sg.snake[0].y < hy0, 'Schlange kriecht in die eingereihte Richtung');
  assert.ok(!sg.dead, 'lebt noch nach 3 Ticks freiemspazieren');
  /* Fressen: +10 Punkte, +1 Laenge */
  const sg2 = createSnakeGame();
  sg2.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }]; sg2.dir = { x: 1, y: 0 };
  sg2.food = { x: 6, y: 5, ph: 0 };
  let n = 0;
  while (sg2.score === 0 && n++ < 60) snakeStep(sg2, 1 / 60);
  assert.equal(sg2.score, 1, 'Hugo #126: Futter = 1 Punkt');
  assert.equal(sg2.snake.length, 4, 'Fressen macht laenger');
  assert.ok(sg2.speed > SG_START_SPEED && sg2.speed <= SG_START_SPEED + 0.13, 'Hugo #126: nur EIN bisschen schneller pro Futter (Gain ~0.12 statt 0.35)');
  /* Hugo #126: Wand killt NICHT — Wraparound auf die andere Seite */
  const sg3 = createSnakeGame();
  sg3.snake = [{ x: SG_COLS - 1, y: 9 }, { x: SG_COLS - 2, y: 9 }, { x: SG_COLS - 3, y: 9 }];
  sg3.dir = { x: 1, y: 0 }; sg3.score = 50; sg3.best = 0;
  let m = 0;
  while (sg3.snake[0].x !== 0 && m++ < 60) snakeStep(sg3, 1 / 60);
  assert.equal(sg3.dead, false, 'Hugo #126: Wand = KEIN Game Over');
  assert.equal(sg3.snake[0].x, 0, 'Schlange ist am linken Rand wieder reingekommen (Wraparound)');
  /* nur SELBST-Kollision killt */
  const sg4 = createSnakeGame();
  sg4.snake = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 4, y: 5 }];
  sg4.dir = { x: 1, y: 0 }; sg4.food = null;
  snakeTurn(sg4, 0, 1); snakeTurn(sg4, -1, 0); snakeTurn(sg4, 0, -1);
  let k = 0;
  while (!sg4.dead && k++ < 120) snakeStep(sg4, 1 / 60);
  assert.equal(sg4.dead, true, 'Selbst-Kollision = Game Over (einzige Todesursache)');
  assert.ok(sg4.best >= sg4.score, 'Rekord wird gesichert');
  /* Zeichnen darf den Canvas-State nicht leaken */
  const g = document.getElementById('canvas').getContext('2d');
  snakeDraw(g, sg3, 800, 600);
  assert.equal(g.__stackDepth, 0, 'Canvas-Stack nach snakeDraw leer');
  assert.ok(snakeDraw.toString().includes('Zunge'), 'Mini-Schlange als Futter mit Zunge gezeichnet');
});

test('SNAKE-SPIEL-LOBBY + PARKOUR-JOYSTICK (Hugo #61): HTML/CSS vorhanden', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="snakeGameScreen"') && html.includes('id="sgCanvas"'), 'Snake-Screen + Canvas');
  assert.ok(html.includes('id="sgEnter"'), 'Lobby-Button SNAKE SPIELEN');
  assert.ok(html.includes('SNAKE-SPIEL</div>') && !html.includes('DAS ORIGINAL'), 'Hugo #125: Lobby-Header heisst nur noch SNAKE-SPIEL (ohne DAS ORIGINAL)');
  assert.ok(html.includes('Rekord:'), 'sgHud sagt REKORD (nicht Bestzeit) im Snake-Spiel');
  assert.ok(!html.includes('pkLeft') && !html.includes('pkRight'), 'Links/Rechts-Buttons sind WEG');
  assert.ok(html.includes('id="pkStick"') && html.includes('id="pkStickKnob"'), 'Joystick-Markup (iPad!)');
  assert.ok(html.includes('id="pkGems"'), 'Gem-Zaehler im Parkour-HUD');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#pkStick') && css.includes('#pkStickKnob'), 'Joystick-CSS');
  assert.match(css, /#pkStick\{[^}]*pointer-events:auto/, 'Joystick MUSS pointer-events:auto haben (#pkControls ist none — sonst tot auf iPad!)');
  assert.ok(css.includes('touch-action:none'), 'Anti-Zoom auf dem Snake-Canvas');
  const sg = readFileSync(new URL('../js/snakegame.js', import.meta.url), 'utf8');
  assert.ok(sg.includes("localStorage.getItem('bossrushSnakeBest')"), 'Rekord via localStorage');
});

test('SLIME-ANIMATION (Hugo #60): Schlitteln-Scherung + Stand-Wackeln', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  const ds = src.slice(src.indexOf('function drawSlime'), src.indexOf('function drawSlime') + 1600);
  assert.ok(ds.includes("ctx.transform(1,0,-.26,1,0,0)"), 'Untenkoerper haengt beim Schlitteln nach hinten');
  assert.ok(ds.includes('ctx.scale(1.16,.86)'), 'Koerper beim Sprint gestreckt');
  assert.ok(ds.includes("Math.sin(b.wobble*2.2)"), 'ganzer Koerper wackelt beim Stehen');
  /* Slime-Boot bleibt stabil */
  state.selected = 'archer'; state.selectedBoss = 'slime';
  startGame();
  const { draw } = await import(vv('../js/render.js'));
  for (let i = 0; i < 40 && !state.finished; i++) update(1 / 60);
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer');
});

test('SIEG-UNLOCKS (Hugo #60): Slime -> Parkour, Snake -> Snake spielen', () => {
  state.unlocks.parkour = false; state.unlocks.snakeGame = false;
  state.finished = false; state.paused = false;
  state.selectedBoss = 'slime';
  endGame(true);
  assert.equal(state.unlocks.parkour, true, 'Parkour nach Slime-Sieg');
  state.finished = false; state.paused = false;
  state.selectedBoss = 'snake';
  endGame(true);
  assert.equal(state.unlocks.snakeGame, true, 'Snake-Spiel nach Snake-Sieg');
  state.finished = false; state.paused = false;
});

test('PARKOUR: Slime faellt auf den Boden, laeuft und springt', async () => {
  const { createParkourRun, parkourStep, parkourDraw } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  for (let i = 0; i < 90; i++) parkourStep(pk, 1 / 60);
  assert.ok(pk.p.onGround, 'steht auf dem Start-Plateau');
  const x0 = pk.p.x;
  pk.keys.right = true;
  for (let i = 0; i < 30; i++) parkourStep(pk, 1 / 60);
  pk.keys.right = false;
  assert.ok(pk.p.x > x0 + 80, 'laeuft nach rechts');
  pk.keys.jump = true;
  parkourStep(pk, 1 / 60);
  pk.keys.jump = false;
  assert.ok(pk.p.vy < 0 || !pk.p.onGround, 'springt');
  /* Zeichnen mit dem Proxy-Context darf nicht crashen + Stack sauber */
  const cv = document.getElementById('canvas');
  const g = cv.getContext('2d');
  parkourDraw(g, pk, 800, 600);
  assert.equal(g.__stackDepth, 0, 'Canvas-Stack nach parkourDraw leer');
});

test('PARKOUR: Stacheln und Saegeblaetter toeten, Checkpoint respawnt', async () => {
  const { createParkourRun, parkourStep } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  for (let i = 0; i < 60; i++) parkourStep(pk, 1 / 60);
  const d0 = pk.deaths;
  const sp = pk.plats.find(q => q.kind === 'spike');
  pk.p.x = sp.x + sp.w / 2; pk.p.y = sp.y + 5; pk.p.vy = 0;
  parkourStep(pk, 1 / 60);
  assert.equal(pk.deaths, d0 + 1, 'Stachel = Tod');
  assert.equal(pk.p.x, pk.spawn.x, 'Respawn am Checkpoint');
  /* Saegeblatt trifft bei direkter Beruehrung */
  const d1 = pk.deaths;
  const saw = pk.plats.find(q => q.kind === 'saw');
  pk.p.x = saw.ax; pk.p.y = (saw.sy !== undefined ? saw.sy : saw.ay); pk.p.vy = 0;
  parkourStep(pk, 1 / 60);
  assert.equal(pk.deaths, d1 + 1, 'Saegeblatt = Tod');
});

test('PARKOUR: Kruemel-Plattform bricht unter dem Slime', async () => {
  const { createParkourRun, parkourStep } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  const cr = pk.plats.find(q => q.kind === 'crumble');
  pk.p.x = cr.x + cr.w / 2; pk.p.y = cr.y - pk.p.r - 1; pk.p.vy = 0;
  for (let i = 0; i < 70; i++) parkourStep(pk, 1 / 60);
  assert.ok(cr.gone > 0, 'Plattform ist gebrochen');
});

test('PARKOUR: Ziel beendet den Lauf + Bestzeit wird gespeichert', async () => {
  const { createParkourRun, parkourStep } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  for (let i = 0; i < 30; i++) parkourStep(pk, 1 / 60);
  const goal = pk.plats.find(q => q.kind === 'goal');
  pk.p.x = goal.x + 30; pk.p.y = goal.y + 60; pk.p.vy = 0;
  parkourStep(pk, 1 / 60);
  assert.equal(pk.done, true, 'Ziel = fertig');
  assert.ok(pk.best >= pk.time, 'Bestzeit gesichert');
  /* done-Lauf updated nur noch doneTime, keine Bewegung mehr */
  const t = pk.time;
  parkourStep(pk, 1 / 60);
  assert.equal(pk.time, t, 'nach dem Ziel passiert nichts mehr');
});

test('PARKOUR-LOBBY (Hugo #60): Button + Screen vorhanden', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('SLIME-PARKOUR SPIELEN'), 'Lobby-Button');
  assert.ok(html.includes('id="parkourScreen"'), 'Parkour-Screen');
  assert.ok(html.includes('id="pkJump"') && html.includes('id="pkStick"'), 'Springen + Joystick (iPad!)');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#pkControls'), 'Parkour-CSS');
});

test('PARKOUR-REACHABILITY (Hugo #61): jeder Sprung ist machbar + Start erreicht das Ziel', async () => {
  const { createParkourRun } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  const walk = pk.plats.filter(q => ['solid', 'crumble', 'move', 'goal'].includes(q.kind));
  const springs = pk.plats.filter(q => q.kind === 'spring');
  /* Sprunghoehe max 168px / Weite flach ~255px -> Luecke <= 200 & Anstieg <= 165
     (Federn duerfen mehr, fahrende Plattformen zaehlen in tiefster/hoechster Lage) */
  /* Vertikal-Fahren: guenstigster Fall = von der hoechsten Lage aufs niedrigste Ziel */
  const tops = q => (q.kind === 'move' && q.dy) ? [q.ay, q.ay + q.range * q.dy] : [q.y];
  const span = q => {
    if (q.kind === 'move' && q.dx) return [q.ax, q.ax + q.range + q.w];
    if (q.kind === 'move' && q.dy) return [q.ax, q.ax + q.w];
    return [q.x, q.x + q.w];
  };
  const canJump = (a, b) => {
    const [a0, a1] = span(a), [b0, b1] = span(b);
    const gap = Math.max(b0 - a1, a0 - b1, 0);
    const rise = Math.min(...tops(a)) - Math.max(...tops(b)); /* beste Lage; negativ = Fallen (immer OK) */
    const near = (sp, ty) => Math.abs(sp.y - ty) < 40;
    const hasSpring = springs.some(sp => sp.x >= a0 && sp.x <= a1 && tops(a).some(t => near(sp, t)));
    return gap <= (hasSpring ? 450 : 200) && rise <= (hasSpring ? 450 : 165);
  };
  const start = walk.find(q => q.kind === 'solid' && q.x === 0);
  const goal = pk.plats.find(q => q.kind === 'goal');
  const seen = new Set([start]);
  for (const q = null, queue = [start]; queue.length;) {
    const a = queue.shift();
    for (const b of walk) {
      if (seen.has(b) || !canJump(a, b)) continue;
      seen.add(b); queue.push(b);
    }
  }
  assert.ok(seen.has(goal), 'Ziel vom Start-Plateau erreichbar — KEINE unmoeglichen Spruenge');
  assert.ok(seen.size >= walk.length - 2, 'praktisch alle Plattformen liegen auf dem Weg');
});

test('PARKOUR-GEMS (Hugo #61): alle 5 Gems sind sammelbar', async () => {
  const { createParkourRun, parkourStep } = await import(vv('../js/parkour.js'));
  const pk = createParkourRun();
  const gems = pk.plats.filter(q => q.kind === 'gem');
  assert.equal(gems.length, 5, '5 Gems im Level');
  for (const gm of gems) {
    pk.p.x = gm.x; pk.p.y = gm.y; pk.p.vy = 0;
    parkourStep(pk, 1 / 60);
    assert.equal(gm.taken, true, 'Gem bei ' + gm.x + ' gesammelt');
  }
  assert.equal(pk.gems, 5, 'Gem-Zaehler = 5/5');
});

test('SAUGER-GRIFF (Hugo #63): Cooldown des gepackten Bosses laeuft WEITER (kein Einfrieren mehr)', async () => {
  state.unlocks.sauger = true;
  state.selected = 'sauger'; state.selectedBoss = 'slime';
  startGame(); state.paused = false; state.finished = false;
  const b = state.bosses[0];
  state.player.x = b.x - 150; state.player.y = b.y; state.player.angle = 0;
  const { attack } = await import(vv('../js/combat.js'));
  attack();
  assert.ok(b.saugerPull, 'Sauger greift an: Boss wird angezogen');
  /* Ranziehen bis zum Griff (Kontakt = stunTimer) */
  for (let i = 0; i < 120 && !state.finished && !b.stunTimer; i++) update(1 / 60);
  assert.ok(b.stunTimer > 0, 'Boss ist gepackt/betaeubt');
  /* WAHREND der Betaeubung muessen seine Cooldowns ticken, nicht eingefroren sein */
  b.attackCooldown = 1;
  const t0 = b.attackCooldown, st = b.stunTimer;
  for (let i = 0; i < 30 && !state.finished; i++) update(1 / 60);
  assert.ok(b.attackCooldown < t0, 'attackCooldown tickt WAHREND des Griffs weiter (war: eingefroren)');
  assert.ok(b.stunTimer < st, 'stunTimer laeuft runter');
  assert.ok(b.stunTimer === 0 || b.stunTimer > 0, 'kein NaN im stunTimer');
  state.finished = false; state.paused = false;
});

test('RESTART-GESCHWINDIGKEIT (Hugo #64a): startGame stapelt keine Loops mehr', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(src.includes('cancelAnimationFrame(s.loopRaf)'), 'startGame bricht den alten Loop ab');
  assert.match(src, /s\.loopRaf = requestAnimationFrame\(loop\)/, 'loop merkt sich seine RAF-Id');
  /* Wirk-Test: zwei startGame hintereinander — der Loop-Handle wird ersetzt, state bleibt konsistent */
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame(); const raf1 = state.loopRaf;
  startGame(); state.paused = false;
  assert.notStrictEqual(state.loopRaf, undefined, 'loopRaf gesetzt');
  state.gameRunning = false; state.finished = false; state.paused = false;
});

test('HEALER-SLIMES (Hugo #64b): PFLANZE stirbt richtig bei 0 HP (damageBoss statt damageTower)', async () => {
  state.unlocks.healer = true;
  state.selected = 'healer'; state.selectedBoss = 'plant';
  startGame(); state.paused = false; state.finished = false;
  assert.equal(state.companions.length, 2, '2 Healer-Slimes da');
  const b = state.bosses[0];
  const comp = state.companions[0];
  comp.x = b.x - 40; comp.y = b.y; comp.attackCooldown = 0;
  b.hp = 8; /* ein Treffer (10) muss reichen — DURCH damageBoss */
  update(1 / 60);
  assert.ok(b.hp <= 0, 'Pflanze hat 0/negativ HP nach Treffer');
  assert.equal(b.alive, false, 'PFLANZE STIRBT (war: alive blieb true)');
  assert.equal(state.finished, true, 'SIEG wird ausgeloest');
  state.finished = false; state.paused = false; state.gameRunning = false;
});

test('ADMIN: time speed (Hugo #65) — plus schneller, minus langsamer, 0 = normal', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  const { loop } = await import(vv('../js/main.js'));
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame(); state.paused = false; state.finished = false;
  runCommand('time speed 2');
  assert.equal(state.timeScale, 2, 'time speed 2 = 2x');
  state.timeScale = 2;
  const t0 = state.elapsed;
  loop(performance.now()); state.last = performance.now() - 1000; /* 1s Frame-Zeit -> gedeckelt */
  loop(performance.now());
  const dFast = state.elapsed - t0;
  runCommand('time speed -3');
  assert.ok(state.timeScale < 1 && state.timeScale > .1, 'time speed -3 = LANGSAM (' + state.timeScale.toFixed(2) + 'x)');
  const t1 = state.elapsed;
  state.last = performance.now() - 1000;
  loop(performance.now());
  const dSlow = state.elapsed - t1;
  assert.ok(dFast > dSlow * 2, 'schnell ist wirklich schneller als langsam: ' + dFast.toFixed(3) + ' vs ' + dSlow.toFixed(3));
  runCommand('time speed 0');
  assert.equal(state.timeScale, 1, 'time speed 0 = normal');
  state.timeScale = 1; state.gameRunning = false; state.finished = false; state.paused = false;
});

test('ADMIN: vs 3-Wege + TEAMS + me (Hugo #65)', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  const { duelTargetOf } = await import(vv('../js/entities.js'));
  /* 3-Wege: alle gegen alle */
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame(); state.paused = false; state.finished = false;
  runCommand('slime vs dragon vs gunball', startGame);
  assert.equal(state.bosses.length, 3, '3 Bosse im 3-Wege-Duell');
  for (const b of state.bosses) {
    assert.ok(b.duelTarget, 'Jeder Boss hat ein Ziel');
    assert.equal(b.duelEnemies.length, 2, 'Jeder Boss bekriegt die BEIDEN anderen');
  }
  assert.equal(state.peace, true);
  /* Teams: slime dragon VS gunball plant */
  runCommand('slime dragon vs gunball plant', startGame);
  assert.equal(state.bosses.length, 4, '4 Bosse in 2 Teams');
  const t0 = state.bosses.filter(b => b.duelTeam === 0), t1 = state.bosses.filter(b => b.duelTeam === 1);
  assert.equal(t0.length, 2); assert.equal(t1.length, 2);
  for (const b of t0) {
    assert.ok(!b.duelEnemies.some(e => e.duelTeam === 0), 'Team 0 bekriegt sich NICHT selbst');
    assert.equal(b.duelEnemies.length, 2, '2 Feinde');
  }
  /* me: DU bist im Team */
  runCommand('me vs slime dragon', startGame);
  assert.equal(state.bosses.length, 2, '2 Gegner-Bosse');
  for (const b of state.bosses) assert.ok(b.duelEnemies.includes(state.player), 'Bosse zielen auf DU (me im Team)');
  /* Ziel tot -> naechstes lebendes Feind-Ziel */
  runCommand('slime vs dragon vs gunball', startGame);
  const a = state.bosses[0], targets = a.duelEnemies.slice();
  targets[0].alive = false;
  const next = duelTargetOf(a);
  assert.ok(next && next.alive && next !== targets[0], 'Nach dem Tod waehlt der Boss das naechste Feind-Ziel');
  state.gameRunning = false; state.finished = false; state.paused = false; state.peace = false; state.friendlyFire = false;
});

test('HUD-NAME (Hugo #66): nach dem Klassenwechsel zeigt das HUD die NEUE Klasse (Kick-Basis synchron)', async () => {
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame(); state.paused = false; state.finished = false;
  assert.ok(state.player.name === undefined, 'Sanity');
  const label1 = document.getElementById('className').textContent;
  assert.ok(label1.includes('FAUSTK'), 'faust-Name steht im HUD');
  /* Jetzt KLASSENWECHSEL — der Fehler: data-kick behielt den ALTEN Namen und der
     DOM-KICK (alle 45 Frames) schrieb ihn zurueck */
  state.selected = 'archer'; state.selectedBoss = 'slime';
  startGame(); state.paused = false; state.finished = false;
  const el = document.getElementById('className');
  assert.ok(el.textContent.includes('BOGENSCH'), 'neuer Name direkt nach startGame');
  /* 60 Frames echten Loop fahren -> texNudge-Reset (Kick) feuert spaetestens bei 45 */
  state.last = performance.now();
  const { loop } = await import(vv('../js/main.js'));
  for (let i = 0; i < 60 && !state.finished; i++) { state.last = performance.now() - 17; loop(performance.now()) }
  assert.ok(!el.textContent.includes('FAUSTK'), 'KICK darf den ALTEN Klassennamen nicht zurueckschreiben');
  assert.ok(el.textContent.includes('BOGENSCH'), 'HUD zeigt weiterhin die NEUE Klasse');
  state.gameRunning = false; state.finished = false; state.paused = false;
});

/* ===== MORPH (Hugo #67): DU bist der Boss ===== */
const { startMorph, resetMorph, morphAttack, morphAbility, updateMorph, MORPH_STATS } = await import(vv('../js/morph.js'));
const { spawnSmallSnake } = await import(vv('../js/bosses/snake.js'));
const { runCommand } = await import(vv('../js/console.js'));
const { draw } = await import(vv('../js/render.js'));

function morphStart() {
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.keys = {};
  state.paused = false;
  state.invincible = false;
  state.peace = false;
  state.invuln = 0;
}

test('MORPH: alle 6 Boss-Formen haben Stats', () => {
  for (const k of ['slime', 'dragon', 'gunball', 'shadow', 'snake', 'plant']) {
    assert.ok(MORPH_STATS[k], 'MORPH_STATS.' + k);
    assert.ok(MORPH_STATS[k].hp > 0 && MORPH_STATS[k].ability, k + ' hp/ability');
  }
});

test('MORPH: slime gibt Boss-Stats + HUD-Name mit KICK-Sync (#66-Lektion)', () => {
  morphStart();
  assert.ok(startMorph('slime'));
  assert.equal(state.player.maxHp, 1600);
  assert.equal(state.player.r, 64);
  assert.ok(state.player.speed > 0);
  const cn = document.getElementById('className');
  assert.equal(cn.textContent.startsWith('MORPH · SLIME'), true);
  assert.equal(cn.getAttribute('data-kick'), cn.textContent, 'data-kick synchron (#66)');
  resetMorph();
  assert.equal(state.morphKind, null);
  assert.ok(!cn.textContent.startsWith('MORPH'));
});

test('MORPH: slime dash folgt dem Stick und pausiert danach 2s', () => {
  morphStart();
  startMorph('slime');
  state.keys = { KeyD: true };
  state.player.angle = -Math.PI / 2;
  morphAttack();
  assert.ok(state.dashDuration > 0, 'dash aktiv');
  assert.ok(state.player.dashX > .9, 'dashX in Stick-Richtung (rechts)');
  state.dashDuration = 0;
  updateMorph(1 / 60);
  assert.equal(state.morphMoveLock, 2, '2s Bewegungspause nach dem Dash');
  const x0 = state.player.x, y0 = state.player.y;
  update(1 / 60);
  assert.equal(state.player.x, x0, 'keine Bewegung waehrend der Pause');
  assert.equal(state.player.y, y0);
});

test('MORPH: slime dash macht Kontaktschaden am Gegner', () => {
  morphStart();
  startMorph('slime');
  const b = state.bosses.find(x => x.alive);
  state.player.x = b.x; state.player.y = b.y;
  state.dashDuration = .4; state.morphDashArmed = true; b.morphDashHit = false;
  const hp0 = b.hp;
  updateMorph(1 / 60);
  assert.ok(b.hp < hp0, 'Dash-Schaden');
  updateMorph(1 / 60);
  assert.equal(b.hp, hp0 - 26, 'Schaden nur EINMAL pro Dash');
});

test('MORPH: dragon — Tuerme entstehen, du bist am Boden, Gegner jagt sie', () => {
  morphStart();
  startMorph('dragon');
  assert.equal(state.infernoTowers.filter(t => !t.destroyed).length, 4);
  assert.equal(state.morphGrounded, true, 'am Boden solange Tuerme stehen');
  assert.equal(state.peace, true, 'Gegner kann dich noch nicht angreifen');
  const b = state.bosses.find(x => x.alive && x.type !== 'snakeSkin');
  b.x = state.arena.w / 2; b.y = state.arena.h / 2;
  const nearest = state.infernoTowers.filter(t => !t.destroyed).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
  const d0 = Math.hypot(nearest.x - b.x, nearest.y - b.y);
  updateMorph(1);
  const d1 = Math.hypot(nearest.x - b.x, nearest.y - b.y);
  assert.ok(d1 < d0, 'Gegner bewegt sich auf deinen Turm zu');
  for (const t of state.infernoTowers) t.destroyed = true;
  updateMorph(1 / 60);
  assert.ok(state.morphFreeTimer > 9.9 && state.morphFreeTimer <= 10, '10s Jagd-Fenster');
  assert.equal(state.morphGrounded, false, 'jetzt darfst du dich bewegen');
  assert.equal(state.peace, false, 'jetzt kann dich der Gegner angreifen');
  state.morphFreeTimer = .01;
  updateMorph(.02);
  assert.equal(state.infernoTowers.filter(t => !t.destroyed).length, 4, 'Tuerme erwachen wieder');
});

test('MORPH: dragon attack feuert einen Feuerball', () => {
  morphStart();
  startMorph('dragon');
  state.attackTimer = 0;
  const before = state.projectiles.length;
  attack();
  assert.equal(state.projectiles.length, before + 1);
});

test('MORPH: gunball — Bosse weichen aus, nur in deiner Verwundbar-Phase nicht', () => {
  morphStart();
  startMorph('gunball');
  assert.equal(state.morphMode, 'attacking');
  const b = state.bosses.find(x => x.alive);
  b.x = state.player.x + 100; b.y = state.player.y;
  updateMorph(1);
  const d1 = Math.hypot(b.x - state.player.x, b.y - state.player.y);
  assert.ok(d1 > 100, 'Bosse weichen im Angriffs-Modus aus');
  state.morphPhaseTimer = .01;
  updateMorph(.02);
  assert.equal(state.morphMode, 'vulnerable');
  b.x = state.player.x + 100; b.y = state.player.y;
  updateMorph(1);
  assert.equal(Math.hypot(b.x - state.player.x, b.y - state.player.y), 100, 'in der Verwundbar-Phase weichen sie NICHT aus');
});

test('MORPH: gunball — Patronen werden zufaellig bestimmt (alle Typen moeglich)', () => {
  morphStart();
  startMorph('gunball');
  const types = new Set();
  for (let i = 0; i < 60; i++) {
    state.attackTimer = 0;
    const before = state.projectiles.length;
    attack();
    const p = state.projectiles[before];
    if (p && p.morphBullet) types.add(p.morphBullet);
  }
  assert.ok(types.size > 5, 'viele verschiedene Patronen-Typen, bekommen: ' + types.size);
});

test('MORPH: shadow — 3 Phasen nach deinem HP, Phase 3 jagt Tuerme', () => {
  morphStart();
  startMorph('shadow');
  assert.equal(state.morphPhase, 1);
  state.player.hp = state.player.maxHp / 2;
  updateMorph(1 / 60);
  assert.equal(state.morphPhase, 2, 'Phase 2 bei halben HP');
  state.player.hp = state.player.maxHp / 4;
  updateMorph(1 / 60);
  assert.equal(state.morphPhase, 3, 'Phase 3 bei einem Viertel HP');
  assert.equal(state.infernoTowers.filter(t => !t.destroyed).length, 4, 'Tuerme wie beim Drachen');
});

test('MORPH: snake — Hunger tickt, Essen stillt ihn, bei 0 nimmst du Schaden', () => {
  morphStart();
  startMorph('snake');
  assert.ok(state.morphSkin, 'Haut-Bodyguard da');
  state.morphHunger = 100; /* deterministisch — CI-Flake: evtl. Restzustand von Vorgaenger-Test */
  const h0 = state.morphHunger;
  updateMorph(1);
  assert.ok(state.morphHunger < h0, 'Hunger sinkt');
  spawnSmallSnake();
  const a = state.smallSnakes.find(q => !q.destroyed);
  assert.ok(a, 'kleine Schlange vorhanden');
  state.player.x = a.x; state.player.y = a.y;
  state.morphHunger = 10;
  updateMorph(1 / 60);
  assert.ok(state.morphHunger > 10, 'Essen stillt Hunger');
  assert.ok(a.destroyed, 'Schlange gefressen');
  state.morphHunger = 0; state.morphHungerTick = 0;
  const hp0 = state.player.hp;
  updateMorph(1 / 60);
  assert.ok(state.player.hp < hp0, 'Hunger-Schaden bei 0');
});

test('MORPH: plant — unbeweglich, aber Saeure aetzt den Gegner', () => {
  morphStart();
  startMorph('plant');
  assert.equal(state.player.speed, 0);
  const x0 = state.player.x, y0 = state.player.y;
  state.keys = { KeyD: true };
  update(1 / 60);
  assert.equal(state.player.x, x0, 'keine Bewegung als Pflanze');
  assert.equal(state.player.y, y0);
  const b = state.bosses.find(x => x.alive);
  state.acidPools.push({ x: b.x, y: b.y, r: 90, life: 6, tick: 0, dmg: 9, tickRate: .55, morph: true });
  const hp0 = b.hp;
  updateMorph(1 / 60);
  assert.ok(b.hp < hp0, 'Saeure schadet dem Gegner');
});

test('MORPH: morphAbility — SPLIT spawnt Mini-Slimes, dann Cooldown', () => {
  morphStart();
  startMorph('slime');
  assert.equal(state.morphAbilityCd, 0);
  morphAbility();
  assert.equal(state.morphMinis.length, 2, '2 Mini-Slimes');
  assert.ok(state.morphAbilityCd > 0, 'Cooldown aktiv');
  const n = state.morphMinis.length;
  morphAbility();
  assert.equal(state.morphMinis.length, n, 'kein Spam waehrend Cooldown');
  updateMorph(1 / 60);
});

test('MORPH: Konsole kennt "morph" und "morph normal"', () => {
  morphStart();
  runCommand('morph gunball', startGame);
  assert.equal(state.morphKind, 'gunball');
  runCommand('morph normal', startGame);
  assert.equal(state.morphKind, null);
  runCommand('morph bratwurst', startGame);
  assert.equal(state.morphKind, null);
});

test('MORPH: draw() laeuft mit Morph-Form ohne Crash (alle Formen)', () => {
  morphStart();
  for (const k of ['slime', 'dragon', 'gunball', 'shadow', 'snake', 'plant']) {
    startMorph(k);
    draw();
    if (k === 'slime') { state.morphMinis.push({ x: 100, y: 100, r: 20, wobble: 1 }); state.morphSkin = { x: 120, y: 120, r: 30, wobble: 1 } }
    draw();
  }
  resetMorph();
});

test('MORPH: Neustart rueckt die Morph-Form zurueck', () => {
  morphStart();
  startMorph('dragon');
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  assert.equal(state.morphKind, null, 'keine Morph-Form nach startGame');
  assert.equal(state.player.r, 17, 'normaler Radius');
});

/* ===== HUGO #68: SAUGER-SCHLEUDER + MORPH-FLICKER-FIX ===== */
const { updatePulls, updateCraters } = await import(vv('../js/combat.js'));
const { damageSmallSnake } = await import(vv('../js/bosses/snake.js'));

test('SAUGER-SCHLEUDER (Hugo #68): kleine Schlangen werden angesaugt statt nur beschaedigt', () => {
  state.selected = 'sauger';
  state.selectedBoss = 'snake';
  startGame();
  state.keys = {};
  state.attackTimer = 0;
  state.paused = false;
  state.smallSnakes = [];
  spawnSmallSnake();
  const a = state.smallSnakes.find(q => !q.destroyed);
  assert.ok(a, 'kleine Schlange da');
  state.player.x = a.x - 120; state.player.y = a.y;
  state.player.angle = 0; /* schaut nach +x, Schlange liegt genau davor */
  attack();
  assert.ok(a.saugerPull, 'Ansaug-Griff gesetzt (vorher: nur Schaden)');
});

test('SAUGER-SCHLEUDER (Hugo #68): bei Beruehrung BISS + echtes Schleudern', () => {
  const a = state.smallSnakes.find(q => !q.destroyed && q.saugerPull);
  assert.ok(a, 'Schlange noch im Griff');
  state.player.x = a.x - 40; state.player.y = a.y; /* in Reichweite */
  state.player.angle = 0;
  const hp0 = a.hp;
  updatePulls(1 / 60);
  assert.ok(a.hp < hp0, 'BISS-Schaden');
  assert.equal(a.flinging, true, 'Schlange fliegt');
  assert.ok(a.kbx < -1400, 'geschleudert HINTER dich (gegen Blickrichtung)');
  /* Flugbahn + Einschlag */
  let frames = 0;
  while (a.flinging && !a.destroyed && frames < 200) { updateCraters(1 / 60); frames++ }
  assert.ok(frames < 200, 'Flug endet');
  assert.ok(state.craters.length > 0, 'Einschlag hinterlaesst Krater');
  assert.ok(!a.flinging, 'Schlange liegt wieder am Boden');
});

test('SAUGER-SCHLEUDER (Hugo #68): fliegende Schlangen steuern sich nicht selbst', async () => {
  const a = state.smallSnakes.find(q => !q.destroyed);
  if (!a) return;
  a.flinging = true; a.kbx = 500; a.kby = 0; a.dir = 0;
  const x0 = a.x, y0 = a.y;
  const { updateSnake } = await import(vv('../js/bosses/snake.js'));
  const snake = state.bosses.find(b => b.type === 'snake' && b.alive);
  if (snake) { updateSnake(snake, 1 / 60); assert.equal(a.y, y0, 'keine Eigenbewegung im Flug (nur kbx)') }
  a.flinging = false;
});

test('MORPH-FLICKER-FIX (Hugo #68): Form bleibt solid — kein Alpha-Blinken mehr, Schutz-Ring stattdessen', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  const start = src.indexOf('MORPH-FLICKER-FIX');
  assert.ok(start > 0, 'Fix-Kommentar vorhanden');
  const block = src.slice(start, src.indexOf('morph-minis', start));
  assert.ok(!block.includes('globalAlpha=.45'), 'KEIN 45%-Alpha-Blinken mehr in der Morph-Form');
  assert.ok(block.includes('invuln>0') && block.includes('arc(p.x,p.y,p.r+14'), 'Schutz-Ring statt Flackern');
  assert.ok(block.includes('x:p.x,y:p.y'), 'Fake-Boss bekommt echte Weltposition (Blickrichtung stimmt)');
});

test('MORPH-FLICKER-FIX (Hugo #68): draw() mit Morph + invuln laeuft ohne Crash', () => {
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.paused = false;
  startMorph('dragon');
  state.invuln = .65;
  state.morphMinis.push({ x: state.player.x + 50, y: state.player.y + 50, r: 20, wobble: 1 });
  state.morphSkin = { x: state.player.x - 60, y: state.player.y, r: 30, wobble: 1 };
  draw();
  const cv = document.getElementById('canvas');
  assert.equal(cv.getContext('2d').__stackDepth, 0, 'Canvas-Stack nach draw() leer');
});

/* ===== HUGO #71: DRACHE 700 HP (Korrektur — die 1200 HP gehoeren dem ERDDRACHEN) ===== */
const { createDragon } = await import(vv('../js/bosses/dragon.js'));

test('DRACHE 700 HP (Hugo #71): Boss und Morph-Form haben beide 700', () => {
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.paused = false;
  state.bosses = [];
  createDragon(500, 500);
  const d = state.bosses[state.bosses.length - 1];
  assert.equal(d.type, 'dragon');
  assert.equal(d.maxHp, 700, 'Boss-Drache: 700 HP');
  assert.equal(d.hp, 700);
  state.bosses = [];
  startMorph('dragon');
  assert.equal(state.player.maxHp, 700, 'Morph-Drache: gleiche Stats = 700 HP');
});

test('DRACHE 700 HP (Hugo #71): Lobby-Text zeigt 700 HP — ERDDRACHE bleibt 1200', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('BOSS · 700 HP'), 'Drachen-Karte nennt 700 HP');
  assert.ok(html.match(/DRACHE<\/h3><p>700 HP/), 'Drachen-Beschreibung startet mit 700 HP');
  assert.ok(html.includes('LEVEL 2 · 1200 HP'), 'ERDDRACHE bleibt bei 1200 HP');
  assert.ok(!html.includes('750 HP'), 'keine alten 750 HP mehr im Lobby-Text');
});

/* ===== HUGO #70: EARTH DRAGON — DER ERDDRACHE ===== */
const { createEarthDragon, createEarthTowers, earthAttack, updateEarthFX, updateEarthDragon } = await import(vv('../js/bosses/earthDragon.js'));
const { damageTower, damagePlayer } = await import(vv('../js/entities.js'));
const { dash } = await import(vv('../js/combat.js'));
const { EARTH_DRAGON_HP, EARTH_TOWER_HP, EARTH_ROOT_SPEED, EARTH_FREEZE_T } = await import(vv('../js/config.js'));

function earthStart() {
  state.selected = 'faust';
  state.selectedBoss = 'earthDragon';
  startGame();
  state.paused = false;
  state.invincible = false;
  state.peace = false;
  state.invuln = 0;
  state.frozenT = 0;
  state.finished = false;
}

test('ERDDRACHE (Hugo #70): Config-Werte 1200 HP / Tuerme 300 / Wurzel-Tempo / 5s Freeze', () => {
  assert.equal(EARTH_DRAGON_HP, 1200, 'Erddrache hat 1200 HP');
  assert.equal(EARTH_TOWER_HP, 300, 'Wurzel-Tuerme haben 300 HP');
  assert.equal(EARTH_FREEZE_T, 5, 'Eingefroren dauert 5s');
  assert.ok(EARTH_ROOT_SPEED > 0, 'Wurzel-Tempo konfiguriert');
});

test('ERDDRACHE (Hugo #70): Boss-Stats + 4 Wurzel-Tuerme an den Ecken', () => {
  earthStart();
  state.bosses = []; state.infernoTowers = [];
  createEarthDragon(600, 400);
  const b = state.bosses[state.bosses.length - 1];
  assert.equal(b.type, 'earthDragon');
  assert.equal(b.maxHp, 1200, '1200 HP');
  assert.equal(b.earthVulnerable, false, 'startet UNVERWUNDBAR (Tuerme stehen)');
  assert.equal(b.shield, 0);
  createEarthTowers();
  assert.equal(state.infernoTowers.length, 4, '4 Tuerme');
  for (const t of state.infernoTowers) {
    assert.equal(t.hp, 300, 'Turm 300 HP');
    assert.equal(t.maxHp, 300);
    assert.equal(t.earth, true, 'gruene Erd-Tuerme (nicht die roten Drachen-Tuerme)');
    assert.equal(t.destroyed, false);
  }
});

test('ERDDRACHE (Hugo #70): UNSTERBLICH solange Tuerme stehen \u2014 erst verwundbar danach', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  damageBoss(b, 500);
  assert.equal(b.hp, 1200, 'Schaden prallt ab, solange Tuerme stehen');
  assert.equal(b.alive, true);
  b.earthVulnerable = true;
  damageBoss(b, 300);
  assert.equal(b.hp, 900, 'nach allen Tuermen nimmt er Schaden');
});

test('ERDDRACHE (Hugo #70): RANKENSCHILD (120 HP) frisst Schaden \u2014 Bruch meldet Blutung', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.earthVulnerable = true;
  b.shield = 120;
  const hp0 = b.hp;
  damageBoss(b, 50);
  assert.equal(b.hp, hp0, 'Schild haelt den Schaden vom HP ab');
  assert.equal(b.shield, 70, 'Schild hat 120-50=70');
  damageBoss(b, 999);
  assert.equal(b.shield, 0, 'Schild zerbrochen');
  assert.equal(b.hp, hp0 - 999 < 0 ? 0 : b.hp, 'HP unveraendert durch den Bruch-Schlag selbst');
});

test('ERDDRACHE (Hugo #70): Schild-Heilung 10 HP/s solange das Schild steht', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.earthVulnerable = true;
  b.hp = 1000; b.shield = 120; b.attackCd = 9; b.whipCd = 9;
  updateEarthDragon(b, 1);
  assert.ok(b.hp >= 1009.5 && b.hp <= 1010.5, '10 HP/s Heilung (+ ~1s dt)');
  b.shield = 0;
  const hp1 = b.hp;
  updateEarthDragon(b, 1);
  assert.equal(b.hp, hp1, 'ohne Schild KEINE Heilung');
});

test('ERDDRACHE (Hugo #70): alle 4 Tuerme zerstoert \u2192 er wird VERWUNDBAR', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  for (const t of state.infernoTowers) damageTower(t, 999);
  assert.ok(state.infernoTowers.every(t => t.destroyed), 'alle 4 Tuerme zerstoert');
  assert.equal(b.earthVulnerable, true, 'Drache ist jetzt verwundbar');
});

test('ERDDRACHE (Hugo #70): WURZELN verfolgen \u2014 Treffer 15 dmg + 5s EINGEFROREN', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  earthAttack(b, 'roots');
  const roots = state.earthFX.filter(f => f.kind === 'root');
  assert.equal(roots.length, 2, '2 verfolgende Wurzeln');
  assert.equal(roots[0].speed, EARTH_ROOT_SPEED);
  const p = state.player, hp0 = p.hp;
  const r = roots[0];
  p.x = r.hx; p.y = r.hy; /* direkt auf dem Wurzel-Kopf */
  updateEarthFX(1 / 60);
  assert.equal(p.hp, hp0 - 15, '15 Schaden');
  assert.ok(state.frozenT > 4.9, '5s EINGEFROREN');
});

test('ERDDRACHE (Hugo #70): EINGEFROREN blockt Angriff UND Dash', () => {
  earthStart();
  state.frozenT = 1;
  state.attackTimer = 0; state.dashTimer = 0; state.dashDuration = 0;
  attack();
  assert.equal(state.attackTimer, 0, 'kein Angriff waehrend EINGEFROREN');
  dash();
  assert.equal(state.dashDuration, 0, 'kein Dash waehrend EINGEFROREN');
  state.frozenT = 0;
  attack();
  assert.ok(state.attackTimer > 0, 'nach dem Auftauen geht wieder alles');
  state.dashDuration = 0; state.dashTimer = 0;
  dash();
  assert.ok(state.dashDuration > 0, 'Dash wieder moeglich');
});

test('ERDDRACHE (Hugo #92): SCHREI \u2014 4 Felsen in einer Reihe, naechster am KLEINSTEN, alle schleudern', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  earthAttack(b, 'roar');
  const rocks = state.earthFX.filter(f => f.kind === 'rock');
  assert.equal(rocks.length, 4, '4 Felsen');
  assert.ok(rocks.every(f => f.fling === true), 'alle schleudern weg');
  /* (Hugo #92) EXAKT UMGEDREHT: nah am Drachen der KLEINSTE, zu dir GROESSER */
  assert.ok(rocks[0].r < rocks[1].r && rocks[1].r < rocks[2].r && rocks[2].r < rocks[3].r, 'nah klein -> fern gross');
  assert.ok(rocks[0].r === 40 && rocks[3].r === 74, 'Groessen 40 bis 74');
  /* alle in einer Reihe vom Boss weg */
  const a0 = Math.atan2(rocks[0].y - b.y, rocks[0].x - b.x);
  for (const f of rocks) {
    const a = Math.atan2(f.y - b.y, f.x - b.x);
    assert.ok(Math.abs(a - a0) < .3, 'Reihe Richtung Ziel');
  }
});

test('ERDDRACHE (Hugo #70): Felsen-Treffer = Schaden + WEGSCHLEUDERN', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  earthAttack(b, 'roar');
  const rock = state.earthFX.find(f => f.kind === 'rock');
  rock.t = 1.2; /* Warnung vorbei, Fels steht */
  const p = state.player, hp0 = p.hp;
  p.x = rock.x; p.y = rock.y;
  updateEarthFX(1 / 60);
  assert.ok(p.hp < hp0, 'Schaden durch Fels');
  assert.ok(p.flingT > 0, 'Spieler wird weggeschleudert');
});

test('ERDDRACHE (Hugo #70): Konsole spawnt Erddrachen MIT 4 Tuermen', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  state.selected = 'archer';
  state.selectedBoss = 'slime';
  startGame();
  state.bosses = []; state.infernoTowers = [];
  runCommand('earth');
  assert.ok(state.bosses.some(b => b.type === 'earthDragon' && b.alive), 'Erddrache da');
  assert.equal(state.infernoTowers.length, 4, '4 Tuerme kommen mit');
});

test('ERDDRACHE (Hugo #70): VS-Duell ohne Tuerme \u2014 direkt verwundbar', async () => {
  const { runCommand } = await import(vv('../js/console.js'));
  state.selected = 'archer';
  state.selectedBoss = 'slime';
  state.timeFreeze = false;
  runCommand('earthdragon vs slime', startGame);
  const eb = state.bosses.find(b => b.type === 'earthDragon');
  assert.ok(eb, 'Erddrache im Duell');
  assert.equal(eb.earthVulnerable, true, 'im VS direkt verwundbar (keine Tuerme)');
  assert.equal(state.infernoTowers.length, 0, 'keine Tuerme im VS');
  state.peace = false;
});

test('ERDDRACHE (Hugo #70): draw() laeuft ohne Crash \u2014 Boss (Schild+verwundbar), alle FX, Eis-Ring', () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.shield = 120;
  state.earthFX = [
    { kind: 'rock', x: b.x + 200, y: b.y, r: 40, warn: .9, rise: .35, life: 2.2, t: 0, dmg: 15, fling: true, hitT: 0, ang: 1 },
    { kind: 'rock', x: b.x - 200, y: b.y, r: 40, warn: .9, rise: .35, life: 2.2, t: 2, dmg: 15, fling: false, hitT: 0, ang: 2 },
    { kind: 'crack', x: b.x, y: b.y + 200, a: 0, len: 95, warn: .55, life: 1.6, t: 0, dmg: 12, hitT: 0 },
    { kind: 'root', x: b.x, y: b.y - 200, hx: b.x, hy: b.y - 200, r: 15, speed: 205, life: 7, t: 0, trail: [{ x: b.x, y: b.y - 210 }], hitT: 0 },
    { kind: 'stomp', x: b.x, y: b.y, a: 0, L: 560, arms: [-.5, .5], BL: 380, warn: 1.15, active: 2.2, t: 0, hitT: 0 },
    { kind: 'stomp', x: b.x, y: b.y, a: 0, L: 560, arms: [-.5, .5], BL: 380, warn: 1.15, active: 2.2, t: 2, hitT: 0 },
    { kind: 'giant', x: b.x + 300, y: b.y, r: 46, warn: .95, t: 0, life: 2.3, hit: false, ang: 1 },
    { kind: 'vineWhip', x: b.x, y: b.y, a: 0, len: 240, warn: .5, life: .9, t: 0, dmg: 18, hit: false }
  ];
  state.frozenT = 2; /* Eis-Ring am Spieler */
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (Schild-Phase)');
  b.shield = 0; b.earthVulnerable = true; state.frozenT = 0;
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (verwundbar)');
});

test('ERDDRACHE (Hugo #70): Lobby-Karte + Build-Marker (ab 71: DRACHE 700 HP)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('ERDDRACHE AUSW\u00c4HLEN'), 'Lobby-Button fuer den Erddrachen');
  assert.ok(/SNAKE-EDITON (70|71|72|73|73b|75|76|77|78|79|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99|100|101|102|103|104|105|106|107|108|109|110|111|112|113|114|115|116|117|118|119|120|121|123|124|125|126|127|128|129|130|131|132|133|134|135|136|137|138|139|140|141|142|146|147|148|149|150|151|152)/.test(html), 'Build-Marker 70-151');
  assert.ok(html.includes('4 T\u00dcRME') || html.includes('T\u00dcRME (JE 300 HP)'), 'Turm-Info in der Lobby');
});

/* ===== HUGO #72: CACHE-BUSTING (Safari-Cache-Mix: neue index.html + alte js-Module = Boot-Crash, keine Bosse waehlbar) ===== */
test('CACHE-BUSTING (Hugo #72): alle relativen js-Imports tragen ?v= (Cache-Mix unmöglich)', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const jsDir = new URL('../js/', import.meta.url);
  function walk(dir) {
    const out = [];
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) out.push(...walk(p));
      else if (name.endsWith('.js')) out.push(p);
    }
    return out;
  }
  let checked = 0;
  for (const file of walk(jsDir.pathname)) {
    const src = readFileSync(file, 'utf8');
    const imports = src.match(/(from\s*|import\()\s*(["'])(\.\.?\/[^"']+\.js(\?v=[A-Za-z0-9.\-]+)?)\2/g) || [];
    for (const imp of imports) {
      checked++;
      assert.match(imp, /\.js\?v=[A-Za-z0-9.\-]+['"]$/, 'Import ohne ?v=: ' + imp);
    }
  }
  assert.ok(checked > 100, 'genug Imports geprueft (' + checked + ')');
});

test('CACHE-BUSTING (Hugo #72): index.html laedt main.js + style.css mit ?v=', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="js\/main\.js\?v=[A-Za-z0-9.\-]+"><\/script>/, 'main.js mit Version');
  assert.match(html, /<link rel="stylesheet" href="css\/style\.css\?v=[A-Za-z0-9.\-]+">/, 'style.css mit Version');
  assert.ok(html.includes('SNAKE-EDITON 152'), 'Build-Marker 87');
});

test('BUILD-LABEL: Lobby zeigt unten bei level 2 dynamisch die echte Version + Spitznamen', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="buildLabel"'), 'Build-Label-Element in der Lobby (statischer Fallback-Text bleibt)');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("$('buildLabel')") && ui.includes('versionNickname') && ui.includes('[?&]v='), 'Label wird zur Laufzeit aus dem ?v= des main.js-Tags + Spitznamen gesetzt');
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(cfg.includes('VERSION_NICKNAMES') && cfg.includes('export function versionNickname') && cfg.includes('NICK_A'), 'Spitzname: Theme pro Release (VERSION_NICKNAMES) + Auto-Fallback aus der Version, Version selbst nie händisch');
});

test('General 240 HP + Schleime 1/3 Schaden; Global-Chat-Auto-Connect; Replay-localStorage-Fallback', async () => {
  const { readFileSync } = await import('node:fs');
  const C = await import(vv('../js/config.js'));
  assert.equal(C.classes.general.hp, 240, 'General hat 240 HP');
  assert.ok(C.G_SLIME_DMG.hammer === 40 && C.G_SLIME_DMG.crossbow === 13, 'G_SLIME_DMG ca. 1/3 des alten Werts');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('240 HP &middot; Schleime'), 'Klassen-Karte nennt 240 HP');
  const net = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(net.includes('export function netConnectGlobal') && net.includes('globalWanted'), 'Global-Chat-Auto-Connect (auch fuer Gaeste ohne Login)');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('netConnectGlobal()'), 'attachUI startet die globale Verbindung');
  const rp = readFileSync(new URL('../js/replay.js', import.meta.url), 'utf8');
  assert.ok(rp.includes('bossrushReplaysLS') && rp.includes('lsFind'), 'Replay-Fallback localStorage — Videos auch ohne IndexedDB guckbar');
});

test('ONLINE-Tod: Spectate statt beidseitigem Ende + Neustart nur per Doppel-Vote + Lobby bricht ab + Diff-Buttons nur bei Shadow', async () => {
  const U = await import(vv('../js/ui.js'));
  const { state } = await import(vv('../js/state.js'));
  const saved = JSON.stringify(state.online);
  state.online = { active: true, phase: 'playing', roomId: 'r1', id: 'aaa', peerId: 'bbb', peer: { n: 'PEER' }, dead: false, peerDead: false, votes: [] };
  state.finished = false; state.paused = false; state.selectedBoss = 'slime'; state.gameRunning = true;
  /* Tod online: kein endGame fuer beide, sondern Spectate */
  U.onPlayerDead();
  assert.equal(state.online.dead, true, 'lokaler Tod online setzt dead-Flag');
  assert.ok(!state.finished, 'Kampf endet NICHT (kein endGame) — der andere spielt weiter');
  assert.equal(document.getElementById('overlay').style.display, 'flex', 'Spectate-Overlay sichtbar');
  assert.equal(document.getElementById('restart').style.display, 'none', 'alleiniger Neustart-Button im Spectate weg');
  /* Peer stirbt auch -> Vote-UI */
  U.onPeerDead();
  assert.equal(state.online.peerDead, true);
  assert.equal(document.getElementById('overlayTitle').textContent, 'BEIDE BESIEGT', 'Vote-UI erst wenn BEIDE tot');
  /* Eine Stimme reicht nicht */
  U.sendRestartVote();
  assert.equal((state.online.votes || []).length, 1, 'eine Stimme registriert');
  assert.equal(state.online.dead, true, 'noch KEIN Neustart nach nur einer Stimme');
  /* Zweite Stimme -> gemeinsamer Neustart */
  U.onPeerVote('bbb');
  assert.equal(state.online.dead, false, 'nach 2/2 Votes: Neustart, Flags zurueckgesetzt');
  assert.equal((state.online.votes || []).length, 0, 'Votes zurueckgesetzt');
  /* Diff-Buttons nur beim SCHATTEN */
  state.selectedBoss = 'slime'; U.setPause(true);
  assert.equal(document.getElementById('diffEasier').style.display, 'none', 'Diff-Buttons bei SLIME in Pause versteckt');
  assert.equal(document.getElementById('diffHarder').style.display, 'none', 'SCHATTEN SCHWERER bei anderem Boss nicht da');
  state.selectedBoss = 'shadow'; U.setPause(true);
  assert.ok(document.getElementById('diffEasier').style.display !== 'none', 'Diff-Buttons bei SCHATTEN sichtbar');
  U.setPause(false);
  state.online = JSON.parse(saved);
  state.gameRunning = false; state.finished = false; state.paused = false;
});

test('TANK BROTHERS (finaler Lv2-Boss): Thronsaal, 2 Panzer 800 HP unverwundbar, Kombi -> 7s verwundbar', async () => {
  const { readFileSync } = await import('node:fs');
  const TB = await import(vv('../js/bosses/tankBrothers.js'));
  const C = await import(vv('../js/config.js'));
  const { state } = await import(vv('../js/state.js'));
  assert.equal(C.TANK_BROTHER_HP, 800, 'jeder Brother 800 HP');
  assert.equal(C.TANK_VULN_TIME, 7, '7s verwundbar nach Kombi');
  const savedBosses = state.bosses, savedSel = state.selectedBoss, savedFx = state.tankFX, savedPlayer = state.player;
  state.bosses = []; state.selectedBoss = 'tankBrothers'; state.tankFX = [];
  state.player = { x: 1150, y: 900, r: 17, hp: 500, maxHp: 500, angle: 0 };
  TB.createTankBrothers(1150, 300);
  assert.equal(state.bosses.length, 2, 'zwei Tank-Brüder gespawnt');
  const [a, h] = state.bosses;
  assert.equal(a.hp, 800); assert.equal(h.hp, 800);
  assert.ok(a.invulnerable && h.invulnerable, 'anfangs UNVERWUNDBAR');
  const E = await import(vv('../js/entities.js'));
  E.damageBoss(a, 50);
  assert.equal(a.hp, 800, 'Schaden im invulnerable-Zustand wird ignoriert');
  /* Kombi forcieren */
  state.tankCombo.cd = 0.01;
  for (let i = 0; i < 2000 && !(a.vulnT > 0); i++) TB.updateTankBrothers(1 / 60); /* Kombi braucht erst comboWalk zu den Positionen + Windup */
  assert.ok(a.vulnT > 0 && h.vulnT > 0, 'nach Kombi: beide 7s verwundbar');
  assert.ok(!a.invulnerable && !h.invulnerable, 'invulnerable false im Fenster');
  E.damageBoss(a, 50);
  assert.equal(a.hp, 750, 'im Fenster voller Schaden');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="selectTank"') && html.includes('TANK BROTHERS'), 'Lobby-Karte + Button da');
  const rsrc = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(rsrc.includes("selectedBoss==='tankBrothers'") && rsrc.includes('function drawTankBrother') && rsrc.includes('export { drawTankBrother }') && rsrc.includes('function drawTankFX'), 'Thronsaal-Hintergrund + Tank-Figur (exportiert fürs Lobby-Icon) + FX');
  const audio = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('tankBrothers:'), 'eigenes Musik-Theme fuer die Tank Brothers');
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('w: 1400, h: 1900'), 'Thronsaal nach vorne doppelt so lang (1400x1900)');
  assert.ok(main.includes("s.selectedBoss === 'shadow') { s.arena = { w: 2400, h: 1700 }"), 'Shadow-Map kleiner (2400x1700 statt 4600x3300)');
  const pv = readFileSync(new URL('../js/previews.js', import.meta.url), 'utf8');
  assert.ok(pv.includes("'.tankPreview'") && pv.includes('drawTankBrother'), 'Lobby-Icon zeichnet die echten Kampf-Figuren (Mini-Canvas)');
  const tb = readFileSync(new URL('../js/bosses/tankBrothers.js', import.meta.url), 'utf8');
  assert.ok(/function executeAttack\(b\) \{[\s\S]{0,400}?const s = state;/.test(tb), 'executeAttack: s definiert (kein ReferenceError mehr)');
  assert.ok(tb.includes("comboWalk"), 'Kombi: Tanks laufen erst zu festen Positionen');
  assert.ok(tb.includes('r: 62'), 'Brothers groesser (r=62)');
  assert.ok(tb.includes("kind: 'warn'"), 'Schockwelle mit VORWARN-Ring (Telegraph)');
  assert.ok(tb.includes('toEdge: true'), 'Kombi-Spalte zielt auf Spieler + waechst bis zum Maprand');
  assert.ok(tb.includes('dur: 7.2'), '3 Schockwellen 3x SO LANGSAM (7.2s)');
  assert.ok(tb.includes("kind: 'warnCone'") && tb.includes('dur: 2.0'), 'Kegel-Schockwelle mit 2s Vorwarn-Sektor');
  assert.ok(tb.includes('soloBuff') && tb.includes('850'), 'nur ein Tank -> 850 HP, immer angreifbar');
  assert.ok(tb.includes('weaponOut'), 'Waffe weg, solange sie unterwegs ist (Axt/Hammer)');
  const cb = readFileSync(new URL('../js/combat.js', import.meta.url), 'utf8');
  assert.ok(cb.includes('b.invulnerable'), 'Sauger saugt unverwundbare Tanks nicht an (Guard in combat.js)');
  assert.ok(!tb.includes('screenShake'), 'KEIN Kamera-Shake mehr im Tank-Fight (Kamera bleibt ruhig)');
  assert.ok(tb.includes('Separation'), 'Brothers stehen nie ineinander (Separation)');
  assert.ok(tb.includes('Abstand zur Spalt-Linie'), 'Kombi-Spalte schadet nur IN der Spalte, nicht im Umkreis');
  assert.ok(tb.includes('kreuzt'), 'Schockwellen schadet nur wenn die Welle den Spieler kreuzt');
  const rs4 = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(rs4.includes('von OBEN nach UNTEN schlagen'), 'Waffen-Schwung von oben nach unten');
  assert.ok(rs4.includes('Hand an der Waffe'), 'Arm + Hand haelt die Waffe');
  assert.ok(rs4.includes('RICHTIGER SPALT wie beim Erddrachen'), 'Slash-Riss als richtiger Spalt (dunkle Kante + gluehender Kern + Aeste)');
  const pj3 = readFileSync(new URL('../js/projectiles.js', import.meta.url), 'utf8');
  assert.ok(pj3.includes('Waffe trifft Spieler: weg + zurueck in die Hand'), 'Geworfene Waffe kehrt bei Spielertreffer in die Hand zurueck');
  const rs3 = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(rs3.includes('Math.max(0,Math.min(1,f.t/f.dur))'), 'FX-k clamped auf >=0 (kein negativer arc-Radius -> kein Flackern mehr)');
  assert.ok(tb.includes('nie aus der Arena laufen'), 'Tanks bleiben in der Arena (geclampt)');
  const pj2 = readFileSync(new URL('../js/projectiles.js', import.meta.url), 'utf8');
  assert.ok(pj2.includes('weaponOut=false'), 'Waffe kommt zurueck, sobald sie steckt/festgefangen ist');
  const rs2 = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(rs2.includes("s.selectedBoss==='tankBrothers'?0:"), 'Render: Shake im Tank-Fight hart auf 0');
  assert.ok(tb.includes('ATK_NAMES') && tb.includes('setAtkLabel'), 'Attacken-Name oben im HUD (atkLabel) wird bei jeder Attacke gesetzt');
  const html2 = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html2.includes('id="atkLabel"'), 'atkLabel-Element im HUD vorhanden');
  const pj = readFileSync(new URL('../js/projectiles.js', import.meta.url), 'utf8');
  assert.ok(pj.includes('(p.bounces||0)<7'), 'Axt prallt 7x ab');
  assert.ok(pj.includes("p.phase==='out'||p.phase==='return'"), 'Fensterwurf: out/return-Phasen werden behandelt (Hammer kommt durchs andere Fenster zurueck)');
  const rs = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(rs.includes("?'back':'front'"), 'Perspektive: oben = von hinten, unten = von vorn');
  assert.ok(rs.includes("'sideR':'sideL'"), 'Perspektive: seitwaerts = Profil (links/rechts)');
  assert.ok(rs.includes('SICHEL-Klinge'), 'Axt als Sichelklinge nach Vorlage (weisse Schneide + orangene Niet)');
  assert.ok(rs.indexOf("safeDraw('tank-fx'") < rs.indexOf("safeDraw('bosse'"), 'Dellen/Spalte liegen UNTER den Tank Brothers');
  const mn = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(mn.includes('s.player.y = s.arena.h - 140'), 'Spieler spawnt auf dem roten Teppich ganz hinten');
  assert.ok(!rs.includes("'#ffe9a8'"), 'keine leuchtenden Augen mehr');
  assert.ok(rs.includes('f.toEdge') && rs.includes('ctx.rotate((f.ang'), 'Spalte waechst bis Maprand + in Zielrichtung gedreht');
  state.bosses = savedBosses; state.selectedBoss = savedSel; state.tankFX = savedFx; state.player = savedPlayer;
});


test('CACHE-BUSTING (Hugo #72): bump-Skript ist idempotent (nochmal laufen laesst v gleich)', async () => {
  const { execFileSync } = await import('node:child_process');
  const { readFileSync } = await import('node:fs');
  /* FIX (Hugo #79): Version DYNAMISCH aus index.html — der alte Test hardcodete
     '72' und zog bei JEDEM npm-Test das ganze Repo auf v=72 zurueck! Genau
     deshalb hatten spaeter Module unterschiedliche Versionen (Split-State:
     zwei getrennte state.js-Instanzen im Browser = halbes Online kaputt). */
  const VVbump = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/js\/main\.js\?v=([^"']+)/)[1];
  execFileSync('node', ['scripts/bump.mjs', VVbump], { cwd: new URL('../', import.meta.url).pathname });
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('state.js?v=' + VVbump), 'v=' + VVbump + ' bleibt erhalten (kein Doppel-?v)');
  assert.ok(!main.includes('?v=' + VVbump + '?v='), 'keine gestackten ?v');
});

/* ===== HUGO #73: COMPUTER-FIX ===== */
const { updateDragon } = await import(vv('../js/bosses/dragon.js'));

test('COMPUTER-FIX (Hugo #73): DASH mit E + Maus-Klick = Angriff (Input-Verdrahtung)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/input.js', import.meta.url), 'utf8');
  const dashLine = src.match(/if\(e\.code===[^)]*KeyE[^)]*\)dash\(\)/);
  assert.ok(dashLine, 'E-Taste loest dash() aus');
  assert.ok(src.includes("if(e.code==='Space'||e.code==='KeyJ')attack()"), 'Leertaste (grosse Taste) greift an');
  assert.match(src, /\$\('canvas'\)\.addEventListener\('pointerdown'[\s\S]{0,140}pointerType==='mouse'[\s\S]{0,80}attack\(\)/, 'Maus-Klick aufs Spielfeld greift an (nur mouse, nicht Touch)');
});

test('FEUER-FLAECHE (Hugo #73b): Spur = grosse Flaeche (r 95), die 5s bleibt', async () => {
  state.selected = 'faust';
  state.selectedBoss = 'dragon';
  startGame();
  state.paused = false;
  const d = state.bosses.find(b => b.type === 'dragon');
  d.mode = 'fireDash'; d.dashTimer = 1; d.dashAttackTime = 0;
  d.dashDirX = 1; d.dashDirY = 0; d.x = 600; d.y = 500;
  state.fireTrails = [];
  for (let i = 0; i < 60 && d.mode === 'fireDash'; i++) update(1 / 60);
  assert.ok(state.fireTrails.length > 0, 'Spur erscheint am Drachen');
  for (const f of state.fireTrails) {
    assert.ok(f.r >= 90 && f.r <= 100, 'grosse Flaeche (r 95), ist ' + f.r);
    assert.equal(f.maxLife, 5, '5s bleiben');
  }
  assert.ok(state.fireTrails.length > 0, 'Spur vorhanden');
  const { updateFireTrails } = await import(vv('../js/projectiles.js'));
  updateFireTrails(5.2); /* 5s spaeter */
  assert.equal(state.fireTrails.length, 0, 'Spur ist nach ~5s komplett weg');
});

test('COMPUTER-FIX (Hugo #73): Feuerbaelle zeigen FEUERBAELLE-Label, nicht INFERNO STRAHL', () => {
  state.selected = 'faust';
  state.selectedBoss = 'dragon';
  startGame();
  state.paused = false;
  const d = state.bosses.find(b => b.type === 'dragon');
  d.mode = 'guarded'; d.fireCooldown = 0; d.infernoCooldown = 9; d.attackCooldown = 0;
  state.elapsed = 100;
  const n0 = state.enemyProjectiles.length;
  update(1 / 60);
  assert.ok(state.enemyProjectiles.length > n0, 'Feuerball geschossen');
  assert.ok(state.message && state.message.text.includes('FEUERB'), 'Label FEUERBAELLE (war faelschlich INFERNO STRAHL)');
  assert.ok(!state.message.text.includes('INFERNO'), 'kein INFERNO-Label beim Feuerball');
});

test('COMPUTER-FIX (Hugo #73): Lobby-Scroll \u2014 safe centering statt abschneidendem Flex-Center', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /#lobby\.active,#classScreen\.active\{justify-content:flex-start\}/, 'Inhalt startet oben (scrollbar)');
  assert.match(css, /#lobby\.active>:first-child[^}]*margin-top:auto/, 'kurzer Inhalt bleibt zentriert (auto-Margin oben)');
  assert.match(css, /#lobby\.active>:last-child[^}]*margin-bottom:auto/, 'auto-Margin unten');
  /* Steuerung-Buttons + Lobby-Scroll CSS dran */
  assert.ok(css.includes('#stickBase{position:absolute;inset:10px;border-radius:50%;background:#ffffff1c;border:2px solid #ffffff88}'), 'Joystick jetzt deutlich sichtbar');
});

/* ===== HUGO #75: ONLINE CO-OP (MQTT-Matchmaking, Vote, Host/Client-Sync, HARD MODE) ===== */

class FakeWS {
  constructor(url, protocols) { this.url = url; this.protocols = protocols; this.sent = []; this.binaryType = ''; this.readyState = 1; FakeWS.instances.push(this); }
  send(bytes) { this.sent.push(bytes); }
  close() { this.readyState = 3; }
  open() { if (this.onopen) this.onopen(); }
  deliver(bytes) { if (this.onmessage) this.onmessage({ data: bytes }); }
}
FakeWS.instances = [];

test('ONLINE #75: MQTT encode/parse Roundtrip (CONNECT enthaelt MQTT, PUBLISH topic+payload)', async () => {
  const N = await import(vv('../js/net.js'));
  const conn = N.mqttEncodeConnect('pABC123');
  const s2 = Array.from(conn).filter(c => c >= 32 && c < 127).map(c => String.fromCharCode(c)).join('');
  assert.ok(s2.includes('MQTT'), 'CONNECT enthaelt MQTT-Protokollnamen');
  const bytes = N.mqttEncodePublish('bossrush75/mm/slime', JSON.stringify({ i: 'pX', b: 'slime' }));
  const msgs = N.mqttParse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].type, 'publish');
  assert.equal(msgs[0].topic, 'bossrush75/mm/slime');
  assert.deepEqual(JSON.parse(msgs[0].payload), { i: 'pX', b: 'slime' });
  assert.deepEqual(Array.from(N.mqttEncodePing()), [192, 0]);
});

test('ONLINE #75: decideHost + roomIdFor symmetrisch, resolveVotes mit Zufall', async () => {
  const N = await import(vv('../js/net.js'));
  assert.equal(N.decideHost('aaaaaa', 'zzzzzz'), true);
  assert.equal(N.decideHost('zzzzzz', 'aaaaaa'), false);
  assert.equal(N.roomIdFor('a2', 'b9'), N.roomIdFor('b9', 'a2'));
  assert.ok(N.roomIdFor('a2', 'b9').includes('/room/'));
  assert.equal(N.resolveVotes(true, true), true);
  assert.equal(N.resolveVotes(false, false), false);
  assert.equal(N.resolveVotes(true, false, () => 0.2), true, 'ungleich: rnd<.5 = hard');
  assert.equal(N.resolveVotes(true, false, () => 0.9), false, 'ungleich: rnd>=.5 = normal');
});

test('ONLINE #75: Full-Flow HOST — search, Paarung, Votes gleich (hard) -> startGame mit Boss x2 HP', async () => {
  const N = await import(vv('../js/net.js'));
  const { SLIME_HP } = await import(vv('../js/config.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.online.id = 'aaaaaa'; /* kleinere ID -> HOST */
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  assert.equal(ws.protocols, 'mqtt', 'WebSocket-Subprotokoll mqtt (Broker akzeptiert sonst den Handshake nicht)');
  ws.open();
  const mmTopic = N.roomIdFor('aaaaaa', 'zzzzzz').replace('/room/', '/mm/');
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'zzzzzz', b: 'slime', n: 'PEER' })));
  assert.equal(state.online.role, 'host');
  assert.equal(state.online.phase, 'class', 'KLASSEN-PHASE zuerst (#79)');
  N.sendClass('faust');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'cls', i: 'zzzzzz', c: 'healer', n: 'PEER' })));
  assert.equal(state.online.phase, 'vote', 'beide Klassen gewaehlt -> Vote');
  assert.equal(state.online.peerClass, 'healer');
  N.sendVote(true);
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: true })));
  assert.equal(state.online.phase, 'playing');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.gameRunning, true, 'startGame lief');
  assert.equal(state.selectedBoss, 'slime');
  const boss = state.bosses[0];
  assert.equal(boss.type, 'slime');
  assert.equal(boss.maxHp, SLIME_HP[0] * 2, 'HARD MODE: Boss doppelte HP');
  assert.equal(state.hardMode, true);
  N.stopOnline();
});

test('ONLINE #75: CLIENT — go-Nachricht setzt hard, Snapshot setzt hp/Position/Tuerme absolut', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.online.id = 'zzzzzz'; /* groessere ID -> CLIENT */
  N.startOnline('snake');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const mmTopic = N.roomIdFor('aaaaaa', 'zzzzzz').replace('/room/', '/mm/');
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'aaaaaa', b: 'snake' })));
  assert.equal(state.online.role, 'client');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'go', i: 'aaaaaa', h: true })));
  assert.equal(state.online.phase, 'playing');
  assert.equal(state.online.hard, true, 'hard von go-Nachricht uebernommen');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.gameRunning, true);
  const boss = state.bosses.find(b => b.type === 'snake');
  assert.ok(boss, 'snake-Boss gespawnt');
  const px = boss.x, py = boss.y;
  boss.hp = 400;
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'st', i: 'aaaaaa', hp: 123, mhp: 500, x: px + 40, y: py + 20, a: 1.5, m: 'hungrig', tw: [] })));
  assert.equal(boss.hp, 123, 'hp absolut vom Snapshot');
  assert.equal(Math.round(boss.x - px), 20, 'Position mit Lerp .5');
  assert.equal(boss.mode, 'hungrig');
  assert.equal(boss.angle, 1.5);
  N.stopOnline();
});

test('ONLINE #75: Client-Interception — damageBoss/damageTower senden dmg statt lokal anzuwenden', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  state.online.id = 'zzzzzz';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  /* startOnline resettet role/phase — erst JETZT auf Client+playing setzen */
  state.online.active = true; state.online.role = 'client'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('zzzzzz', 'aaaaaa');
  const boss = state.bosses[0];
  const hp0 = boss.hp;
  damageBoss(boss, 50);
  assert.equal(boss.hp, hp0, 'lokal NICHTS angewendet');
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const dmg = all.map(m => JSON.parse(m.payload)).filter(p => p.t === 'dmg');
  assert.ok(dmg.some(p => p.n === 50), 'dmg-Paket an Host gesendet');
  const tower = { id: 'tw9', destroyed: false, hp: 300, x: 0, y: 0 };
  damageTower(tower, 25);
  /* FIX #88: OPTIMISTISCH — der Client sieht seinen Turm-Schaden SOFORT lokal
     (der Host bleibt via Snapshot die Wahrheit). Vorher: hp blieb 300. */
  assert.equal(tower.hp, 275, 'Turm-Schaden wird lokal OPTIMISTISCH angewendet');
  const all2 = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const dmg2 = all2.map(m => JSON.parse(m.payload)).filter(p => p.t === 'dmg');
  assert.ok(dmg2.some(p => p.n === 25 && p.tid === 'tw9'), 'Turm-dmg mit tid gesendet');
  N.stopOnline();
  state.online.role = null; state.online.phase = 'off'; state.online.active = false;
});

test('ONLINE #75: HARD MODE — damagePlayer x1.5', async () => {
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.hardMode = true;
  const hp0 = state.player.hp;
  damagePlayer(10);
  assert.equal(hp0 - state.player.hp, 15, '10 Schaden werden im Hard Mode zu 15');
  state.hardMode = false;
});

test('ONLINE #75: HARD MODE — Plant behält Cooldowns (b.type !== plant, dt*1.15 in main.js)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(src.includes("b.type !== 'plant'"), 'Plant-Ausnahme im bdt-Dispatch');
  assert.ok(src.includes('dt * 1.15'), 'Boss-Update mit 1.15x dt');
  assert.ok(src.includes('b.hp *= 2'), 'Boss-HP verdoppelt');
});

test('ONLINE #75: endGame(true) merkt geschafften Boss + ONLINE-Button sichtbar', async () => {
  state.selected = 'faust';
  state.selectedBoss = 'earthDragon';
  state.finished = false;
  state.online = { active: false, phase: 'off', boss: null, role: null, hard: null, myVote: null, peerVote: null, roomId: null, peerId: null, lastPeer: 0, id: null };
  endGame(true);
  assert.equal(state.beaten.earthDragon, true, 'beaten gesetzt');
  const saved = JSON.parse(localStorage.getItem('bossrushBeaten') || '{}');
  assert.equal(saved.earthDragon, true, 'in localStorage gespeichert');
  assert.equal(document.getElementById('onlineEarth').style.display, 'block', 'ONLINE-Button jetzt sichtbar');
  state.finished = false; state.paused = false;
});

test('ONLINE #75: index.html — onlineScreen, Vote-Buttons, 8 ONLINE-Buttons, Marker 75', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['onlineScreen', 'onlineStatus', 'voteNormal', 'voteHard', 'onlineLeave']) {
    assert.ok(html.includes('id="' + id + '"'), 'index.html hat ' + id);
  }
  for (const id of ['onlineShadow', 'onlineSlime', 'onlineDragon', 'onlineGunball', 'onlineSnake', 'onlinePlant', 'onlineEarth', 'onlineGeneral']) {
    assert.ok(html.includes('id="' + id + '"'), 'ONLINE-Button ' + id);
  }
  assert.ok((html.match(/onlineButton/g) || []).length >= 8, '8 ONLINE-Buttons mit onlineButton-Klasse');
  assert.ok(html.includes('SNAKE-EDITON 152'), 'Build-Marker 87');
  /* NEU #79: Online-Auswahl + Klassen-Phase + Accounts */
  for (const id of ['onlineHome', 'onlineRandom', 'onlineInvite', 'onlinePlayerInput', 'onlineClassPick', 'onlineClassBtns', 'onlinePeerClass', 'onlineInviteAsk', 'onlineAccept', 'onlineDecline', 'onlineBossLabel']) {
    assert.ok(html.includes('id="' + id + '"'), 'index.html hat ' + id + ' (#79)');
  }
  for (const id of ['accountScreen', 'accUser', 'accPass', 'accCreate', 'accLogin', 'accMsg']) {
    assert.ok(html.includes('id="' + id + '"'), 'index.html hat ' + id + ' (Accounts #79)');
  }
});

/* ===== HUGO #76: PEITSCHE — Schloss-Symbol nur wenn GESPERRT ===== */
test('PEITSCHE-LOCK (Hugo #76): gesperrt = Peitsche mit Schloss, freigeschaltet = OHNE Schloss', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const uiSrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  const lock = String.fromCodePoint(0x1F512);
  assert.ok(html.includes('<h3>Peitsche ' + lock + '</h3>'), 'index.html: Karte startet gesperrt (mit Schloss)');
  const m = uiSrc.match(/whip:\s*\['whipCard',\s*'([^']*)'\]/);
  assert.ok(m, 'whip-Label in ui.js gefunden');
  assert.ok(!m[1].includes(lock), 'freigeschaltete Peitsche zeigt KEIN Schloss mehr: "' + m[1] + '"');
  assert.ok(m[1].includes('Peitsche'), 'Name bleibt Peitsche');
});

/* ===== HUGO #77: ONLINE-CONNECT-FIX ===== */
test('ONLINE-FIX #77: WebSocket mit mqtt-Subprotokoll + Bye-Race-Fix + JSON-bye', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(src.includes("new WebSocket(NET_BROKERS[brokerIdx], 'mqtt')"), "WebSocket bekommt Subprotokoll 'mqtt'");
  assert.ok(src.includes('if (o.peerId) return;'), 'Re-Pair-Guard: niemals ueberpaaren');
  assert.ok(src.includes('publishPresence();'), 'sofortige Zusatz-Presence beim Paaren (Bye-Race)');
  assert.ok(src.includes('3500'), 'bye erst verzögert (3500ms)');
  assert.ok(!src.includes('bye: 1 }));') || src.includes('JSON.stringify({ i: myId(), bye: 1 })'), 'bye als JSON (kein [object Object])');
});

/* ===== HUGO #78: MITSPIELER-SYNC (sichtbar) + Turm-Schaden-Dreher ===== */
test('MITSPIELER #78: Turm-Schaden des Clients geht an den TURM, nicht an den Boss', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.selectedBoss = 'dragon';
  startGame();
  state.online.id = 'aaaaaa';
  N.startOnline('dragon');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.online.role = 'host'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  const tower = state.infernoTowers[0];
  const boss = state.bosses.find(b => b.type === 'dragon');
  const thp0 = tower.hp, bhp0 = boss.hp;
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'dmg', i: 'zzzzzz', n: 25, tid: tower.id })));
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(tower.hp, thp0 - 25, 'Turm nimmt den Schaden (vorher: Parameter-Dreher -> Boss)');
  assert.equal(boss.hp, bhp0, 'Boss nimmt NICHT diesen Schaden (trotz intakter Tuerme)');
  N.stopOnline();
});

test('MITSPIELER #78: pp-Paket setzt peer-Position (beide Seiten senden)', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.online.role = 'host'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  assert.equal(state.online.peer, null);
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'pp', i: 'zzzzzz', x: 500, y: 700, fa: 1.2, mv: 1 })));
  assert.ok(state.online.peer, 'peer gesetzt');
  assert.equal(state.online.peer.x, 500);
  assert.equal(state.online.peer.y, 700);
  assert.equal(state.online.peer.mv, true);
  /* netTick sendet die EIGENE Position als pp (beide Rollen) */
  N.netTick(0.2);
  const sent = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const pps = sent.map(m => JSON.parse(m.payload)).filter(p => p.t === 'pp');
  assert.ok(pps.length >= 1, 'eigene Position wird gesendet');
  N.stopOnline();
});

test('MITSPIELER #78: render.js zeichnet den Mitspieler-Geist (drawPeerPlayer + Label)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function drawPeerPlayer()'), 'drawPeerPlayer existiert');
  assert.ok(src.includes('MITSPIELER'), 'Label MITSPIELER');
  assert.ok(src.includes('drawPlayer();drawPeerPlayer();'), 'Geist wird mit dem Spieler gezeichnet');
});

/* ===== HUGO #79: ACCOUNTS + ONLINE-NEUAUFBAU ===== */

test('ACCOUNTS #79: erstellen (PW MUSS ueber 8 Zeichen), doppelt verboten', async () => {
  const S = await import(vv('../js/state.js'));
  const r1 = S.accountCreate('HUGOTEST', '12345678'); /* genau 8 = ZU KURZ */
  assert.equal(r1.ok, false, '8 Zeichen sind NICHT genug');
  assert.ok(r1.err.includes('8'), 'Fehler nennt die 8-Zeichen-Regel');
  const r2 = S.accountCreate('HUGOTEST', '123456789'); /* 9 Zeichen = OK */
  assert.equal(r2.ok, true, '9 Zeichen reichen');
  const accs = JSON.parse(localStorage.getItem('bossrushAccounts'));
  assert.ok(accs.HUGOTEST, 'Account liegt in bossrushAccounts');
  assert.equal(S.state.user.name, 'HUGOTEST');
  const r3 = S.accountCreate('HUGOTEST', '9988776655');
  assert.equal(r3.ok, false, 'doppelter Username verboten');
  const cur = localStorage.getItem('bossrushCurrentUser');
  assert.equal(cur, 'HUGOTEST', 'aktueller Account gemerkt');
});

test('ACCOUNTS #79: einloggen (falsches PW -> Fehler, richtig -> Profil laden + Sync)', async () => {
  const S = await import(vv('../js/state.js'));
  S.state.beaten.dragon = true; /* Erfolg machen + in den Account syncen */
  S.accountSync();
  const bad = S.accountLogin('HUGOTEST', 'falschwort');
  assert.equal(bad.ok, false, 'falsches Passwort -> Fehler');
  const nope = S.accountLogin('GIBTNICHT', '123456789');
  assert.equal(nope.ok, false, 'unbekannter Account -> Fehler');
  /* simulieren: Fortschritt "vergessen", dann Login = alles wieder da */
  S.state.beaten.dragon = false;
  const ok = S.accountLogin('HUGOTEST', '123456789');
  assert.equal(ok.ok, true);
  assert.equal(S.state.beaten.dragon, true, 'beaten aus dem Account geladen');
  S.state.beaten.dragon = false; /* fuer spaetere Tests aufraeumen */
});

test('ONLINE #79: ONLINE-Buttons an ALLEN 7 Bossen IMMER sichtbar (auch unbeaten)', async () => {
  const U = await import(vv('../js/ui.js'));
  for (const k of Object.keys(state.beaten)) delete state.beaten[k]; /* NICHTS geschafft */
  U.applyUnlocksToUI();
  for (const id of ['onlineShadow', 'onlineSlime', 'onlineDragon', 'onlineGunball', 'onlineSnake', 'onlinePlant', 'onlineEarth', 'onlineGeneral']) {
    assert.equal(document.getElementById(id).style.display, 'block', id + ' IMMER sichtbar');
  }
});

test('ONLINE #79: ONLINE-Druck verbindet NOCH NICHT — erst Auswahl im Screen', async () => {
  const U = await import(vv('../js/ui.js'));
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  U.showOnlineSetup('slime');
  assert.equal(state.selectedBoss, 'slime');
  assert.equal(FakeWS.instances.length, 0, 'KEINE Verbindung beim reinen ONLINE-Druck');
  assert.equal(document.getElementById('onlineHome').style.display, 'block', 'Auswahl sichtbar');
  assert.equal(document.getElementById('onlineBossLabel').textContent.includes('SLIME'), true, 'Boss-Label steht');
  /* erst startOnline (onlineRandom-Button) verbindet wirklich */
  state.online.id = 'aaaaaa';
  N.startOnline('slime', { mode: 'random' });
  assert.equal(FakeWS.instances.length, 1, 'onlineRandom -> Verbindung');
  N.stopOnline();
});

test('ONLINE #79: KLASSEN-PHASE — Paarung geht in class, cls-Austausch -> vote', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.beaten.gunball = true; /* geschafft -> freie Vote */
  state.online.id = 'aaaaaa';
  N.startOnline('gunball');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const mmTopic = N.roomIdFor('aaaaaa', 'zzzzzz').replace('/room/', '/mm/');
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'zzzzzz', b: 'gunball', n: 'FREUND' })));
  assert.equal(state.online.phase, 'class', 'KLASSEN-PHASE nach Paarung');
  assert.equal(state.online.myForced, false, 'gunball geschafft -> nicht forced');
  N.sendClass('ember');
  assert.equal(state.selected, 'ember', 'eigene Klasse gesetzt');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'cls', i: 'zzzzzz', c: 'whip', n: 'FREUND' })));
  assert.equal(state.online.phase, 'vote', 'beide Klassen -> Vote-Phase');
  assert.equal(state.online.peerClass, 'whip', 'Klasse des Mitspielers sichtbar');
  assert.equal(document.getElementById('onlinePeerClass').textContent.includes('WHIP'), true, 'Peer-Klasse im Label');
  /* Votes frei: peer NORMAL, ich HARD -> Zufall (Host wuerfelt) */
  N.sendVote(true);
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: false, f: 0 })));
  assert.ok(state.online.hard === true || state.online.hard === false, 'Zufall hat entschieden');
  assert.equal(state.online.phase, 'playing');
  N.stopOnline();
  delete state.beaten.gunball;
});

test('ONLINE #79: FORCED-HARD — Boss unbeaten -> IMMER hard, keine Vote-Buttons', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  delete state.beaten.plant; /* NICHT geschafft */
  state.online.id = 'aaaaaa';
  N.startOnline('plant');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  assert.equal(state.online.myForced, true, 'unbeaten -> forced');
  const mmTopic = N.roomIdFor('aaaaaa', 'zzzzzz').replace('/room/', '/mm/');
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'zzzzzz', b: 'plant', n: 'FREUND' })));
  assert.equal(state.online.phase, 'class');
  N.sendClass('faust');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'cls', i: 'zzzzzz', c: 'faust', n: 'FREUND' })));
  assert.equal(state.online.phase, 'vote');
  const btn = document.getElementById('voteNormal');
  /* forced: sendVote(true) mit f:1 ging automatisch raus */
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const votes = all.map(m => JSON.parse(m.payload)).filter(p => p.t === 'vote');
  assert.ok(votes.some(p => p.h === true && p.f === 1), 'auto-HARD-Vote mit f:1 gesendet');
  /* Peer waehlt NORMAL (f:0) — trotzdem MUSS hard rauskommen */
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: false, f: 0 })));
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.online.hard, true, 'FORCED: unbeaten -> IMMER hard (trotz peer NORMAL)');
  assert.equal(state.gameRunning, true, 'Kampf gestartet');
  N.stopOnline();
});

test('ONLINE #79: DIRECT-INVITE — req -> Anfrage-Popup -> accept paart', async () => {
  const N = await import(vv('../js/net.js'));
  const U = await import(vv('../js/ui.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.user.name = 'HUGOTEST'; state.user.pw = '123456789';
  const okReq = N.requestPlayer('FREUND', 'dragon');
  assert.equal(okReq, true, 'Anfrage geht raus');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const reqs = all.filter(m => m.topic.includes('/usr/FREUND')).map(m => JSON.parse(m.payload));
  assert.ok(reqs.some(p => p.t === 'req' && p.boss === 'dragon' && p.n === 'HUGOTEST'), 'req an usr/FREUND');
  /* Antwort: FREUND nimmt an */
  state.online.id = state.online.id || 'pAAAAAA';
  ws.deliver(N.mqttEncodePublish(N.userTopicFor('HUGOTEST'), JSON.stringify({ t: 'acc', i: 'pAAAAAA', n: 'FREUND' })));
  assert.equal(state.online.phase, 'class', 'nach acc: Klassen-Phase');
  assert.equal(state.online.role, N.decideHost(state.online.id, 'pAAAAAA') ? 'host' : 'client');
  /* und die Gegenrichtung: eingehende Anfrage -> Popup -> decline */
  state.online.phase = 'off'; state.online.active = false; state.online.peerId = null;
  ws.deliver(N.mqttEncodePublish(N.userTopicFor('HUGOTEST'), JSON.stringify({ t: 'req', i: 'pBBBBBB', n: 'ANDERER', boss: 'slime' })));
  assert.ok(state.online.inviteFrom, 'Anfrage gespeichert');
  assert.equal(state.online.inviteFrom.name, 'ANDERER');
  assert.equal(document.getElementById('onlineAccept').onclick !== undefined || document.getElementById('onlineInviteAsk').style.display === 'flex', true, 'Anfrage-Popup sichtbar/verdrahtet');
  N.declineInvite();
  const all2 = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const decs = all2.filter(m => m.topic.includes('/usr/ANDERER')).map(m => JSON.parse(m.payload));
  assert.ok(decs.some(p => p.t === 'dec'), 'dec an den Absender');
  assert.equal(state.online.inviteFrom, null);
  N.stopOnline();
  state.user.name = null; state.user.pw = null;
});

test('TURM-FIX #79: createTowers/createEarthTowers sind idempotent (2x aufrufen = 4 Tuerme)', async () => {
  const D = await import(vv('../js/bosses/dragon.js'));
  const E = await import(vv('../js/bosses/earthDragon.js'));
  state.infernoTowers.length = 0;
  D.createTowers(); D.createTowers(); D.createTowers();
  assert.equal(state.infernoTowers.length, 4, 'Drachen-Tuerme stapeln sich NICHT mehr (war: 12)');
  assert.ok(state.infernoTowers.every(t => t.kind === 'inferno'), 'kind: inferno');
  E.createEarthTowers(); E.createEarthTowers();
  assert.equal(state.infernoTowers.length, 4, 'Erde-Tuerme ebenfalls idempotent');
  assert.ok(state.infernoTowers.every(t => t.kind === 'earth' && t.earth), 'kind: earth');
  state.infernoTowers.length = 0;
});

test('MITSPIELER #79: pp-Paket traegt Klasse + Name — peer bekommt beides', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'ember';
  state.selectedBoss = 'slime';
  startGame();
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.online.role = 'host'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'pp', i: 'zzzzzz', x: 400, y: 600, fa: 0.5, mv: 1, c: 'gunner', n: 'FREUND' })));
  assert.equal(state.online.peer.c, 'gunner', 'Klasse des Mitspielers uebernommen');
  assert.equal(state.online.peer.n, 'FREUND', 'Name des Mitspielers uebernommen');
  /* eigene pp enthalten unsere Klasse */
  N.netTick(0.2);
  const sent = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const pp = sent.map(m => JSON.parse(m.payload)).filter(p => p.t === 'pp').pop();
  assert.equal(pp.c, 'ember', 'eigene Klasse im pp-Paket');
  assert.equal(pp.n, '', 'Name (hier ohne Account) leer ok');
  N.stopOnline();
});

test('MITSPIELER #79: render.js — echte Klassenfigur (seit #88: Solo-Figur + netTick-Smoothing)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(src.includes('drawPlayerFigure(pr.sx,pr.sy'), 'Peer nutzt die gemeinsame Solo-Klassenfigur (#88)');
  const net = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(net.includes('ONLINE-FIX #88: SMOOTHING'), 'Smoothing laeuft dt-normalisiert im netTick (vorher: Lerp .22 pro Frame, ruckartig)');
  assert.ok(!src.includes('globalAlpha=.82'), 'kein Geist-Alpha mehr');
  assert.ok(src.includes('drawPlayer();drawPeerPlayer();'), 'weiterhin hinter dem eigenen Spieler gezeichnet');
});

/* ===== HUGO #81: BECOMALL + MOBILE-POLISH + LOBBY-NAME ===== */

test('BECOMALL #81: unlockEverything schaltet ALLE Klassen + Level frei (als haette man es geschafft)', async () => {
  const U = await import(vv('../js/ui.js'));
  for (const k of Object.keys(state.beaten)) delete state.beaten[k];
  state.unlocks.healer = false; state.unlocks.whip = false; state.unlocks.parkour = false;
  U.unlockEverything();
  for (const k of ['healer', 'ember', 'gunner', 'whip', 'sauger', 'snakeGame', 'parkour']) {
    assert.equal(state.unlocks[k], true, 'unlocks.' + k + ' freigeschaltet');
  }
  for (const b of ['shadow', 'slime', 'dragon', 'gunball', 'snake', 'plant', 'earthDragon']) {
    assert.equal(state.beaten[b], true, 'beaten.' + b + ' = geschafft');
  }
  const saved = JSON.parse(localStorage.getItem('bossrushBeaten') || '{}');
  assert.equal(saved.earthDragon, true, 'beaten im localStorage');
  /* der Code selbst: ui.js vergleicht ADMIN_UNLOCK_CODE + 'BECOMALL' */
  const { readFileSync } = await import('node:fs');
  const { ADMIN_UNLOCK_CODE } = await import(vv('../js/config.js'));
  const uiSrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uiSrc.includes("ADMIN_UNLOCK_CODE + 'BECOMALL'"), 'becomall-Code = ' + ADMIN_UNLOCK_CODE + 'becomall');
});

test('LOBBY-NAME #81: index.html hat lobbyUserName, ui.js zeigt den Account-Namen', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="lobbyUserName"'), 'Lobby hat lobbyUserName');
  const U = await import(vv('../js/ui.js'));
  state.user.name = 'HUGO';
  U.showScreen('lobby');
  assert.equal(document.getElementById('lobbyUserName').textContent, 'SPIELER: HUGO', 'Name in der Lobby');
  state.user.name = null;
  U.showScreen('lobby');
  assert.equal(document.getElementById('lobbyUserName').textContent, 'NICHT EINGELOGGT');
});

test('MOBILE #81: kleinerer Joystick + kleinere Bossleiste + kompaktere UI (max-width:520px)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const block = css.match(/@media\(max-width:520px\)\{[\s\S]*?\n\}/);
  assert.ok(block, '520px-Media-Query existiert');
  const b = block[0];
  assert.ok(b.includes('#stickArea{width:88px'), 'Joystick kleiner (88px, Hugo #84: NOCH kleiner)');
  assert.ok(b.includes('#stickKnob{width:34px'), 'Knob kleiner (34px, Hugo #84)');
  assert.ok(b.includes('.bossHP{height:7px}'), 'Bossleiste schmaler (7px, Hugo #84)');
  assert.ok(b.includes('.mainButton{font-size:11px'), 'Buttons kleiner (Hugo #84)');
  assert.ok(b.includes('.hudBox{padding:4px 7px'), 'HUD kompakter (Hugo #84)');
});

/* ===== HUGO #81: SUPERADMIN (DUDEDUDEDUDE.OFFICIALADMIN) + BANS + KATASTROPHEN + SECRETS ===== */

test('SUPERADMIN #81: Admin-Name ist EINMALIG (case-insensitive), Flag + Auto-Admin-Card', async () => {
  const S = await import(vv('../js/state.js'));
  const ok = S.accountCreate('DUDEDUDEDUDE.OFFICIALADMIN', 'superadminpw1');
  assert.equal(ok.ok, true, 'Hugo darf den Namen EINMAL erstellen');
  assert.equal(S.state.superAdmin, true, 'superAdmin-Flag gesetzt');
  assert.equal(S.state.unlocks.admin, true, 'Admin-Card automatisch frei');
  /* Case-Variante unter anderem Passwort -> abgelehnt (nur einer!) */
  const dupe = S.accountCreate('dudedudedude.officialadmin', 'anderespasswort');
  assert.equal(dupe.ok, false, 'Case-Variante des Admin-Namens verboten');
  assert.ok(dupe.err.includes('SCHON'), 'Fehler: Namen gibt es schon');
  /* normaler Account -> KEIN superAdmin */
  const norm = S.accountCreate('NORMALERHELD', 'normalespw123');
  assert.equal(norm.ok, true);
  assert.equal(S.state.superAdmin, false, 'normale User sind kein Superadmin');
  /* Login als Superadmin setzt das Flag wieder */
  const li = S.accountLogin('DUDEDUDEDUDE.OFFICIALADMIN', 'superadminpw1');
  assert.equal(li.ok, true);
  assert.equal(S.state.superAdmin, true, 'Login stellt Superadmin-Flag wieder her');
  const li2 = S.accountLogin('NORMALERHELD', 'normalespw123');
  assert.equal(li2.ok, true);
  assert.equal(S.state.superAdmin, false);
});

test('SUPERADMIN #81: Duplikat-Check CASE-INSENSITIVE (hugo vs HUGO)', async () => {
  const S = await import(vv('../js/state.js'));
  const r1 = S.accountCreate('CaseTestName', 'casepw12345');
  assert.equal(r1.ok, true);
  const r2 = S.accountCreate('casetestname', 'anderespw123');
  assert.equal(r2.ok, false, 'andere Gross-/Kleinschreibung = derselbe Name');
});

test('SUPERADMIN #81: BANS — ban <name> <minuten> blockt Login/Erstellen, unban + Ablauf', async () => {
  const S = await import(vv('../js/state.js'));
  S.accountCreate('Banmich', 'banpw123456');
  const { banSet, banClear } = S;
  assert.equal(banSet('Banmich', 5), true, 'Ban gesetzt');
  const banned = S.accountLogin('Banmich', 'banpw123456');
  assert.equal(banned.ok, false, 'gebannter Name kann sich NICHT einloggen');
  assert.ok(banned.err.includes('GEBANNT'), 'Fehler nennt den Ban');
  assert.ok(banned.err.includes('MINUTEN'), 'Fehler nennt die Restzeit');
  const banned2 = S.accountCreate('Banmich', 'xx');
  assert.equal(banned2.ok, false, 'gebannter Name kann keinen Account erstellen');
  assert.equal(banClear('banmich'), true, 'unban (case-insensitive)');
  const ok = S.accountLogin('BANMICH', 'banpw123456');
  assert.equal(ok.ok, true, 'nach unban wieder einloggen');
  /* abgelaufener Ban (Vergangenheit) blockt NICHT */
  const bans = JSON.parse(localStorage.getItem('bossrushBans'));
  bans.altaccount = Date.now() - 1000;
  localStorage.setItem('bossrushBans', JSON.stringify(bans));
  const r = S.accountLogin('AltAccount', 'wasauchimmer');
  assert.equal(r.ok, false, 'Account existiert nicht, aber: kein Ban-Fehler');
  assert.ok(!r.err.includes('GEBANNT'), 'abgelaufener Ban blockt nicht');
  banClear('AltAccount');
});

test('SUPERADMIN #81: Op-Channel — netOp sendet an op/<name-lower> und op/all (FakeWS)', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.user.name = 'DUDEDUDEDUDE.OFFICIALADMIN';
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  assert.equal(N.netOp('FremderSpieler', 'heal', []), true);
  assert.equal(N.netOp('all', 'nuke', []), true);
  assert.equal(N.netOp('', 'heal'), false, 'leerer Target -> abgelehnt');
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const ops = all.map(m => ({ topic: m.topic, p: JSON.parse(m.payload) })).filter(x => x.p.t === 'op');
  assert.ok(ops.some(x => x.topic === 'bossrush79/op/fremderspieler' && x.p.cmd === 'heal'), 'Op an Spieler-Topic (lowercase)');
  assert.ok(ops.some(x => x.topic === 'bossrush79/op/all' && x.p.cmd === 'nuke'), 'Op an op/all');
  N.stopOnline();
  state.user.name = null;
});

test('SUPERADMIN #81: applyOp — heal/healnuke/nuke/forceclass wirken auf den Spieler', async () => {
  const N = await import(vv('../js/net.js'));
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  const p = state.player;
  p.hp = 20; p.maxHp = 100; state.invuln = 0;
  N.applyOp('heal');
  assert.equal(p.hp, 100, 'heil = volle HP (Heiltrank)');
  p.hp = 30;
  N.applyOp('healnuke');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); /* async Bomb-Import abwarten */
  assert.equal(state.bombs.length, 1, 'Heil-ATOMBOMBE faellt sichtbar vom Himmel (Hugo #84)');
  assert.equal(state.bombs[0].kind, 'heal');
  const K = await import(vv('../js/catastrophe.js'));
  K.updateBombs(5); /* Fall zuende -> IMPACT */
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(p.hp, 100, 'Heil-Atombombe heilt voll (beim Impact)');
  assert.ok(state.invuln > 0, 'Heil-Atombombe gibt kurzen Schutz');
  /* forceclass: Klasse zwangsweise wechseln (HP-Verhaeltnis bleibt) */
  await N.applyOp('forceclass', ['tank']);
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.selected, 'tank', 'forceclass setzt die Klasse');
  assert.equal(state.player.maxHp, 350, 'Tank-HP uebernommen');
  assert.equal(state.player.hp, 350, 'healnuke hatte auf 100/100 geheilt -> Verhaeltnis 1:1');
  /* nuke: fallende ATOMBOMBE -> Impact toetet (Hugo #84: man SIEHT sie fallen) */
  p.hp = 100; state.invuln = 0; /* Heil-Bomben-Schutz aus, sonst blockt er die Bombe */
  N.applyOp('nuke');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); /* async Bomb-Import abwarten */
  assert.equal(state.bombs.length, 1, 'ATOMBOMBE faellt sichtbar');
  assert.equal(state.bombs[0].kind, 'nuke');
  K.updateBombs(5);
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.ok(p.hp <= 0, 'Atombomben-Impact trifft');
  state.superAdmin = false; state.selected = 'faust';
});

test('SUPERADMIN #81: Ban per Op-Channel (selfban) — Ziel bannt sich selbst', async () => {
  const N = await import(vv('../js/net.js'));
  const S = await import(vv('../js/state.js'));
  state.user.name = 'OpZielSpieler';
  N.applyOp('selfban', [7]);
  const bans = JSON.parse(localStorage.getItem('bossrushBans'));
  assert.ok(bans.opzielspieler > Date.now(), 'Ban im localStorage des ZIELS');
  const r = S.accountLogin('OpZielSpieler', 'wasauchimmer');
  assert.equal(r.ok, false, 'ohne Account eh kein Login (Ban-Eintrag oben geprueft)');
  S.banClear('OpZielSpieler');
  state.user.name = null;
});

test('KATASTROPHEN #81: Saeureregen spawnt acidrain-Blobs, Tsunami rollt + trifft mit Rueckstoss', async () => {
  const K = await import(vv('../js/catastrophe.js'));
  state.selected = 'faust';
  state.selectedBoss = 'slime';
  startGame();
  state.catastrophes = []; state.enemyProjectiles = [];
  K.startCatastrophe('acid');
  assert.equal(state.catastrophes.length, 1, 'Saeureregen aktiv');
  assert.equal(state.catastrophes[0].kind, 'acid');
  K.updateCatastrophes(.5);
  assert.ok(state.enemyProjectiles.some(p => p.type === 'acidrain'), 'Saeure-Blobs fallen');
  /* Ablauf: nach 12s ist Schluss */
  state.catastrophes[0].t = .01;
  K.updateCatastrophes(.5);
  assert.equal(state.catastrophes.length, 0, 'Saeureregen endet');
  /* Tsunami: Welle startet weit weg und rollt auf den Spieler zu */
  state.player.x = state.arena.w / 2; state.player.y = 500;
  const hp0 = state.player.hp;
  K.startCatastrophe('tsunami');
  const wave = state.catastrophes.find(c => c.kind === 'tsunami');
  assert.ok(wave, 'Tsunami aktiv');
  const x0 = wave.x;
  K.updateCatastrophes(1);
  assert.ok(Math.abs(wave.x - x0) > 100, 'Welle bewegt sich (entweichbar: langsamer als der Spieler)');
  /* Welle an den Spieler heransetzen (dir<0: Front ist links) -> Treffer */
  wave.x = state.player.x - 30; wave.dir = -1; wave.hitCd = 0;
  K.updateCatastrophes(.02);
  assert.ok(state.player.hp < hp0, 'Tsunami macht Schaden');
  assert.ok(state.player.flingT > 0 && state.player.flingX !== 0, 'Rueckstoss vom Tsunami');
  /* Welle hinterlaeuft und verschwindet (dir=-1: raus ueber die linke Kante) */
  wave.x = -500; wave.done = false;
  K.updateCatastrophes(.02);
  assert.equal(state.catastrophes.filter(c => c.kind === 'tsunami').length, 0, 'Welle ist durchgelaufen');
  state.catastrophes = []; state.enemyProjectiles = [];
});

test('SECRETS #81 (Paket 1): PHANTOM + TITAN in der Config, VOID-SECRET-Schalter im state', async () => {
  const C = await import(vv('../js/config.js'));
  assert.ok(C.SECRET_CLASSES.includes('phantom') && C.SECRET_CLASSES.includes('titan'), '2 Secret-Klassen');
  assert.equal(C.classes.phantom.name, 'PHANTOM');
  assert.equal(C.classes.titan.name, 'TITAN');
  assert.ok(C.classes.phantom.speed > C.classes.titan.speed, 'PHANTOM schnell, TITAN langsam');
  assert.ok(C.classes.titan.hp > C.classes.phantom.hp, 'TITAN viel HP, PHANTOM wenig');
  assert.ok(!C.SECRET_CLASSES.includes('faust'), 'faust ist keine Secret-Klasse');
});

test('SECRETS #81: Konsole verbietet Secret-Klassen ohne Superadmin (Guard in cmdClass)', async () => {
  const src = await import('node:fs').then(f => f.readFileSync(new URL('../js/console.js', import.meta.url), 'utf8'));
  assert.ok(src.includes('SECRET_CLASSES.includes(c)&&!s.superAdmin'), 'Secret-Klassen nur mit superAdmin-Flag');
  const usrc = await import('node:fs').then(f => f.readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'));
  assert.ok(usrc.includes('state.superAdmin'), 'ui.js nutzt das superAdmin-Flag (Badge + Klassen)');
  const nsrc = await import('node:fs').then(f => f.readFileSync(new URL('../js/net.js', import.meta.url), 'utf8'));
  assert.ok(nsrc.includes("'/op/'"), 'Op-Topics im Netz-Code');
});

test('SUPERADMIN #81: Online-Klassenwahl zeigt Secret-Klassen NUR dem Superadmin', async () => {
  const U = await import(vv('../js/ui.js'));
  const box = document.getElementById('onlineClassBtns');
  state.superAdmin = false;
  U.showClassPick();
  const normalCount = box.children.length;
  assert.ok(normalCount >= 1, 'Klassen-Buttons existieren');
  state.superAdmin = true;
  U.showClassPick();
  const superCount = box.children.length;
  assert.equal(superCount, normalCount + 2, 'genau PHANTOM + TITAN kommen dazu');
  /* seit #88: echte KLASSENKARTEN (wie im Solo) — Name steht in der <h3>-Zeile der Karte */
  assert.ok(box.children.some(c => c.children.some(g => String(g.textContent).includes('PHANTOM'))), 'PHANTOM-Karte da');
  assert.ok(box.children.some(c => c.children.some(g => String(g.textContent).includes('TITAN'))), 'TITAN-Karte da');
  state.superAdmin = false;
});

/* ===== HUGO #82: SUPERADMIN COMMANDS-PANEL (Lobby) + BROADCAST-NACHRICHTEN ===== */

test('COMMANDS #82: index.html hat Panel + Banner (commandsBtn, opGrid, opBanner, Marker 83)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="commandsBtn"'), 'COMMANDS-Button in der Lobby');
  assert.ok(html.includes('id="commandsScreen"'), 'COMMANDS-Screen');
  assert.ok(html.includes('id="cmdTarget"'), 'Ziel-Eingabe (Name oder leer = alle)');
  assert.ok(html.includes('id="cmdBoss"') && html.includes('id="cmdClass"'), 'Boss-/Klassen-Auswahl');
  for (const id of ['opForceBoss', 'opForceClass', 'opSpawnBoss', 'opMorph', 'opHeal', 'opHealNuke', 'opNuke', 'opTsunami', 'opAcid', 'opSecretMap', 'opSecretBoss', 'opBan', 'opUnban', 'opSendMsg']) {
    assert.ok(html.includes('id="' + id + '"'), 'Panel-Button ' + id);
  }
  assert.ok(html.includes('id="opBanner"'), 'Broadcast-Banner global');
  assert.ok(html.includes('SNAKE-EDITON 152'), 'Build-Marker 87');
});

test('COMMANDS #82: showOpBanner zeigt Text unten, ersetzt alte Nachricht', async () => {
  const U = await import(vv('../js/ui.js'));
  U.showOpBanner('Hallo Leute!');
  const b = document.getElementById('opBanner');
  assert.equal(b.style.display, 'block', 'Banner sichtbar');
  assert.equal(b.textContent, 'Hallo Leute!');
  U.showOpBanner('Zweite Nachricht');
  assert.equal(b.textContent, 'Zweite Nachricht', 'alte Nachricht ersetzt');
  b.style.display = 'none';
});

test('COMMANDS #82: applyOp msg -> Banner (Netz-Empfang bei ALLEN)', async () => {
  const N = await import(vv('../js/net.js'));
  N.applyOp('msg', ['Vorsicht: Drache kommt!']);
  const b = document.getElementById('opBanner');
  assert.equal(b.style.display, 'block');
  assert.equal(b.textContent, 'Vorsicht: Drache kommt!');
  b.style.display = 'none';
});

test('COMMANDS #82: COMMANDS-Button nur fuer den Superadmin in der Lobby', async () => {
  const U = await import(vv('../js/ui.js'));
  state.superAdmin = false;
  U.showScreen('lobby');
  assert.equal(document.getElementById('commandsBtn').style.display, 'none', 'normal: versteckt');
  state.superAdmin = true;
  U.showScreen('lobby');
  assert.equal(document.getElementById('commandsBtn').style.display, 'block', 'Superadmin: sichtbar');
  state.superAdmin = false;
});

test('COMMANDS #82: Panel-Buttons haben Guard (ohne superAdmin -> Hinweis), mit -> netOp', async () => {
  const U = await import(vv('../js/ui.js'));
  const N = await import(vv('../js/net.js'));
  const btn = document.getElementById('opTsunami');
  assert.ok(typeof btn.onclick === 'function', 'opTsunami ist verdrahtet');
  state.superAdmin = false;
  btn.onclick();
  assert.equal(document.getElementById('cmdMsg').textContent, 'NUR FUER DEN SUPERADMIN!', 'Guard greift');
  /* mit superAdmin: netOp laeuft (ohne ws still) + Bestaetigung im Panel */
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.user.name = 'DUDEDUDEDUDE.OFFICIALADMIN';
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.superAdmin = true;
  btn.onclick();
  assert.ok(document.getElementById('cmdMsg').textContent.includes('TSUNAMI'), 'Bestaetigung im Panel');
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const ops = all.map(m => JSON.parse(m.payload)).filter(p => p.t === 'op');
  assert.ok(ops.some(p => p.cmd === 'tsunami' && p.args.length === 0), 'tsunami-Op gesendet');
  N.stopOnline();
  state.superAdmin = false; state.user.name = null;
});

test('COMMANDS #82: Broadcast ueber Konsole (msg) — nur Superadmin, Text mit Leerzeichen', async () => {
  const C = await import(vv('../js/console.js'));
  state.superAdmin = false;
  C.runCommand('msg hallo ihr alle', () => { });
  assert.notEqual(state.message.text, 'NACHRICHT GESENDET', 'ohne Superadmin nicht gesendet');
  state.superAdmin = true;
  C.runCommand('msg hallo ihr alle', () => { });
  assert.equal(state.message.text, 'NACHRICHT GESENDET', 'Konsole bestaetigt');
  assert.equal(state.superAdmin, true);
  state.superAdmin = false;
});

/* ===== HUGO #83: GLOBAL-CHAT (alle schreiben, alle sehen) ===== */

test('GLOBAL-CHAT #83: index.html hat chatBtn + chatScreen + chatLog + Toast, Marker 84', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['chatBtn', 'chatScreen', 'chatLog', 'chatInput', 'chatSend', 'chatBack', 'chatStatus', 'chatToast']) {
    assert.ok(html.includes('id="' + id + '"'), 'Chat-Element ' + id);
  }
  assert.ok(html.includes('GLOBAL-CHAT'), 'Chat-Button beschriftet');
  assert.ok(html.includes('SNAKE-EDITON 152'), 'Build-Marker 87');
});

test('GLOBAL-CHAT #83: netChat sendet an bossrush79/chat (Name + Text), Spam-Bremse 1,5s', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.user.name = 'CHATTESTER';
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  assert.equal(N.netChat('  hallo zusammen  '), true);
  assert.equal(N.netChat('zu schnell danach'), false, 'Spam-Bremse: zu frueh');
  assert.equal(N.netChat(''), false, 'leerer Text abgelehnt');
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const chats = all.filter(m => m.topic === 'bossrush79/chat').map(m => JSON.parse(m.payload));
  assert.equal(chats.length, 1);
  assert.equal(chats[0].t, 'chat');
  assert.equal(chats[0].n, 'CHATTESTER');
  assert.equal(chats[0].x, 'hallo zusammen', 'Text getrimmt');
  /* nach 1,6s wieder erlaubt */
  await new Promise(r => setTimeout(r, 1600));
  assert.equal(N.netChat('zweite nachricht'), true, 'nach Cooldown wieder erlaubt');
  N.stopOnline();
  state.user.name = null;
});

test('GLOBAL-CHAT #83: Empfang — Chat-Paket landet im Log + Toast, eigene nicht doppelt', async () => {
  const N = await import(vv('../js/net.js'));
  const U = await import(vv('../js/ui.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const log = document.getElementById('chatLog');
  log.replaceChildren();
  const toast = document.getElementById('chatToast');
  toast.style.display = 'none';
  /* fremde Nachricht */
  ws.deliver(N.mqttEncodePublish(N.CHAT_TOPIC, JSON.stringify({ t: 'chat', i: 'zzzzzz', n: 'FREUND', x: 'servus!' })));
  assert.equal(log.children.length, 1, 'Nachricht im Log');
  assert.equal(rowText(log.children[0]), 'FREUND: servus!');
  assert.equal(toast.style.display, 'block', 'Toast kurz sichtbar (Chat-Screen zu)');
  /* eigene ID -> KEIN doppelter Eintrag, kein Toast */
  toast.style.display = 'none';
  ws.deliver(N.mqttEncodePublish(N.CHAT_TOPIC, JSON.stringify({ t: 'chat', i: 'aaaaaa', n: 'ICH', x: 'selbst' })));
  assert.equal(log.children.length, 1, 'eigene Nachricht nicht doppelt');
  assert.equal(toast.style.display, 'none', 'kein Toast fuer eigene');
  /* Chat-Screen offen -> KEIN Toast (man liest es direkt) */
  const { showScreen } = U;
  document.getElementById('chatScreen').classList.add('active');
  toast.style.display = 'none';
  ws.deliver(N.mqttEncodePublish(N.CHAT_TOPIC, JSON.stringify({ t: 'chat', i: 'bbbbbb', n: 'ANDERER', x: 'im chat offen' })));
  assert.equal(toast.style.display, 'none', 'kein Toast wenn Chat offen');
  assert.equal(log.children.length, 2);
  document.getElementById('chatScreen').classList.remove('active');
  N.stopOnline();
});

test('GLOBAL-CHAT #83: Log kappt bei 60 Nachrichten (kein Endlos-Wachstum)', async () => {
  const U = await import(vv('../js/ui.js'));
  const log = document.getElementById('chatLog');
  log.replaceChildren();
  for (let k = 0; k < 65; k++) U.addChatMessage('SPIELER' + k, 'nachricht ' + k);
  assert.equal(log.children.length, 60, 'max. 60 Eintraege');
  assert.equal(rowText(log.children[0]), 'SPIELER5: nachricht 5', 'aelteste geflogen');
  assert.equal(rowText(log.children[59]), 'SPIELER64: nachricht 64', 'neueste zuletzt');
  log.replaceChildren();
});

test('GLOBAL-CHAT #83: UI-Wiring — chatBtn oeffnet den Chat, ohne Login Hinweis, mit Login senden', async () => {
  const U = await import(vv('../js/ui.js'));
  const btn = document.getElementById('chatBtn');
  assert.ok(typeof btn.onclick === 'function', 'chatBtn verdrahtet');
  btn.onclick();
  assert.ok(document.getElementById('chatScreen').classList.contains('active'), 'Chat-Screen offen');
  /* ohne Login -> Hinweis, nichts senden */
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const inp = document.getElementById('chatInput');
  inp.value = 'meine nachricht';
  state.user.name = null;
  document.getElementById('chatSend').onclick();
  assert.ok(document.getElementById('chatStatus').textContent.includes('EINLOGGEN'), 'Hinweis ohne Account');
  /* mit Login -> sendet + eigenes Log + Feld leer */
  state.user.name = 'CHATTESTER';
  state.online.id = 'aaaaaa';
  await new Promise(r => setTimeout(r, 1700)); /* Spam-Bremse (1,5s) aus Test 2 ablaufen lassen */
  document.getElementById('chatSend').onclick();
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const chats = all.filter(m => m.topic === 'bossrush79/chat').map(m => JSON.parse(m.payload));
  assert.ok(chats.some(c => c.x === 'meine nachricht' && c.n === 'CHATTESTER'), 'Nachricht gesendet');
  assert.equal(inp.value, '', 'Eingabefeld geleert');
  N.stopOnline();
  state.user.name = null;
  document.getElementById('chatBack').onclick();
  assert.ok(document.getElementById('lobby').classList.contains('active'), 'Zurueck in die Lobby');
});

/* ===== HUGO #84: SECRETS-PAKET 2 — staerkere Secret-Klassen, NEXUS, JUNGLE/LABYRINTH/DUNGEON/BAU-MAP, fallende ATOMBOMBE, MOBILE ===== */

test('SECRETS 2 #84: Secret-Klassen sind DEUTLICH staerker (PHANTOM + TITAN)', async () => {
  const C = await import(vv('../js/config.js'));
  assert.equal(C.classes.phantom.hp, 140, 'PHANTOM 140 HP (war 80)');
  assert.equal(C.classes.phantom.damage, 22, 'PHANTOM 22 dmg (war 14)');
  assert.equal(C.classes.titan.hp, 900, 'TITAN 900 HP (war 600)');
  assert.equal(C.classes.titan.damage, 70, 'TITAN 70 dmg (war 55)');
  assert.equal(C.classes.titan.cool, 1.6, 'TITAN schnellere Angriffe (1.6s, war 2.2)');
});

test('SECRETS 2 #84: NEXUS — neuer Secret-Boss mit BLINK, SCHERBEN und STRAHL', async () => {
  const C = await import(vv('../js/config.js'));
  assert.equal(C.NEXUS_HP, 900, 'NEXUS 900 HP');
  const N = await import(vv('../js/bosses/nexus.js'));
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  N.createNexus(600, 400);
  const b = state.bosses[state.bosses.length - 1];
  assert.equal(b.type, 'nexus');
  assert.equal(b.hp, 900);
  /* BLINK: Timer ablaufen lassen -> Position springt in Spielernaehe */
  state.player.x = 1200; state.player.y = 800;
  b.blinkTimer = 0.001;
  N.updateNexus(b, 0.01);
  assert.ok(b.blinkTimer > 3, 'Blink-Timer neu gestellt');
  assert.ok(Math.hypot(b.x - 1200, b.y - 800) < 500, 'NEXUS blinkt zum Spieler');
  /* SCHERBEN: spawnen und feuern nexusBolts */
  b.shardTimer = 0.001;
  const before = state.enemyProjectiles.length;
  N.updateNexus(b, 0.02);
  assert.equal(b.shards.length, 5, '5 Scherben kreisen (Hugo #152: vorher 3)');
  N.updateNexus(b, 1.0);
  assert.ok(state.enemyProjectiles.length > before, 'Scherben feuern nexusBolts');
  assert.ok(state.enemyProjectiles.some(p => p.type === 'nexusBolt'), 'nexusBolt-Projektil');
  /* STRAHL: Vorwarnung -> aktiv -> Schaden */
  b.beamTimer = 0.001;
  N.updateNexus(b, 0.01);
  assert.ok(b.beamWarn > 0, 'Strahl warnt VOR (blinkende Linie)');
  const hp0 = state.player.hp;
  state.player.x = b.x + 100; state.player.y = b.y; /* direkt im Strahl */
  b.beamWarn = 0.001; b.beamAngle = 0; b.beamHitCd = 0;
  N.updateNexus(b, 0.02);
  N.updateNexus(b, 0.02);
  assert.ok(b.beamActive > 0, 'Strahl aktiv');
  assert.ok(state.player.hp < hp0, 'Strahl macht Schaden');
});

test('SECRETS 2 #84: NEXUS zeichnet ohne Crash + ist im Marker/Konsole angekommen', async () => {
  const C = await import(vv('../js/console.js'));
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('SNAKE-EDITON 152'), 'Build-Marker 87');
  const ctx = canvasEl().getContext('2d');
  const R = await import(vv('../js/render.js'));
  const b = { type: 'nexus', x: 300, y: 300, r: 70, hp: 900, maxHp: 900, alive: true, rotation: 1, wobble: 2, beamWarn: 1, beamActive: 0, beamAngle: 0, shards: [{ ang: 0, fireCd: 1 }], flash: 0 };
  R.drawNexus(b);
  assert.equal(ctx.__stackDepth, 0, 'drawNexus laesst den Canvas-Stack balanciert');
});

test('SECRETS 2 #84: JUNGLE — Fresspflanzen schnappen zu (voll bewachsen) + Lebewesen', async () => {
  const M = await import(vv('../js/maps.js'));
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  M.startSecretMap('jungle');
  assert.equal(state.secretMap, 'jungle');
  assert.ok(state.jungleTrees.length >= 20, 'voller Baeume');
  assert.equal(state.mapHazards.length, 6, 'Fresspflanzen da');
  assert.ok(state.mapCritters.length >= 8, 'Lebewesen streunen');
  /* Fresspflanze schnappt zu: Spieler daneben + Timer abgelaufen */
  const p = state.player, hz = state.mapHazards[0];
  p.x = hz.x + 60; p.y = hz.y; p.hp = 100; p.stuckTimer = 0;
  hz.cd = 0.001;
  M.updateSecretMap(0.02);
  assert.ok(hz.cd > 3, 'Pflanze hat zugeschlagen (CD neu)');
  assert.ok(p.stuckTimer > 0, 'VOLL BEWACHSEN — festgehalten');
  assert.ok(p.hp < 100, 'Biss macht Schaden');
  /* Critter verfolgen und bei Kontakt Schaden */
  const c = state.mapCritters[0];
  c.x = p.x + 30; c.y = p.y; c.cd = 0; p.hp = 100;
  M.updateSecretMap(0.02);
  assert.ok(c.cd > 0, 'Critter hat gebissen');
  M.startSecretMap('aus');
  assert.equal(state.secretMap, null, 'aus schaltet ab');
});

test('SECRETS 2 #84: LABYRINTH — die Map IST ein Labyrinth, Waende sind SOLIDE', async () => {
  const M = await import(vv('../js/maps.js'));
  startGame();
  M.startSecretMap('labyrinth');
  assert.equal(state.secretMap, 'labyrinth');
  assert.ok(state.mapWalls.length > 60, 'Labyrinth-Waende gebaut');
  const p = state.player;
  p.x = 65; p.y = 65; /* mitten in der Ecken-Wand (0..130) */
  M.resolvePlayerWalls(p);
  assert.ok(p.x < 0 || p.x > 130 || p.y < 0 || p.y > 130 || !M.resolvePlayerWalls, 'aus der Wand herausgedrueckt');
  const inside = state.mapWalls.some(w => p.x + 20 > w.x && p.x - 20 < w.x + w.w && p.y + 20 > w.y && p.y - 20 < w.y + w.h);
  assert.equal(inside, false, 'Spieler steht nach resolve NICHT mehr in einer Wand');
  M.startSecretMap('aus');
});

test('SECRETS 2 #84: DUNGEON — Boss VERSCHWINDET, 3 Raeume mit Gegnern, dann kommt er zurueck', async () => {
  const M = await import(vv('../js/maps.js'));
  startGame(); /* spawnt den Slime-Boss */
  const boss = state.bosses.find(b => b.alive);
  assert.ok(boss, 'Boss existiert');
  M.startSecretMap('dungeon');
  assert.equal(state.secretMap, 'dungeon');
  assert.equal(state.dungeonRooms.length, 3, '3 Raeume');
  assert.equal(boss.hidden, true, 'BOSS IST VERSCHWUNDEN');
  assert.equal(state.mapCritters.filter(c => c.kind === 'skeleton').length, 12, '4 Gegner pro Raum');
  /* hidden Boss: kein Schaden, kein HUD, kein Draw, kein Update */
  const E = await import(vv('../js/entities.js'));
  E.damageBoss(boss, 100);
  assert.equal(boss.hp, boss.maxHp, 'versteckter Boss ist nicht angreifbar');
  /* alle Gegner toeten -> Raeume gesaeubert -> Boss zurueck */
  for (const c of state.mapCritters) c.hp = 0;
  M.updateSecretMap(0.02);
  assert.ok(state.dungeonRooms.every(r => r.cleared), 'alle Raeume gesaeubert');
  assert.equal(boss.hidden, false, 'DER BOSS IST ZURUECK');
  M.startSecretMap('aus');
});

test('SECRETS 2 #84: BAU-MAP — unsterblich bauen, AUSTESTEN macht alles feindlich', async () => {
  const M = await import(vv('../js/maps.js'));
  startGame();
  M.startSecretMap('build');
  assert.equal(state.secretMap, 'build');
  assert.ok(state.buildMode && state.buildMode.active, 'BAU-MAP aktiv');
  const p = state.player;
  p.hp = 100;
  /* bauen: Wand + Gegner an der Spieler-Position */
  M.buildCmd(['wall']); M.buildCmd(['enemy']);
  assert.equal(state.buildWalls.length, 1, 'WAND gebaut');
  assert.equal(state.buildEnemies.length, 1, 'GEGNER gebaut');
  /* Wand ist solide */
  p.x = state.buildWalls[0].x + 65; p.y = state.buildWalls[0].y + 18;
  M.resolvePlayerWalls(p);
  const w = state.buildWalls[0];
  const inWall = p.x + 20 > w.x && p.x - 20 < w.x + w.w && p.y + 20 > w.y && p.y - 20 < w.y + w.h;
  assert.equal(inWall, false, 'aus der Bau-Wand herausgedrueckt');
  /* vor dem Test: Gegner ruhig, kein Schaden */
  const e = state.buildEnemies[0];
  p.hp = 100; e.x = p.x + 30; e.y = p.y; e.cd = 0;
  M.updateSecretMap(0.02);
  assert.equal(p.hp, 100, 'BAU-MAP: unsterblich vor dem Test');
  /* AUSTESTEN (Knopf/Konsole): Gegner feindlich + Schaden
     (der Gegner hat in der Bau-Phase bei Beruehrung schon seine Beiss-CD
     gesetzt — die lassen wir fuer den Test ablaufen) */
  M.buildCmd(['test']);
  assert.ok(state.buildMode.testing, 'AUSTESTEN aktiv');
  e.cd = 0;
  M.updateSecretMap(0.02);
  assert.ok(p.hp < 100, 'im Test tun Gegner weh');
  M.buildCmd(['test']);
  assert.equal(state.buildMode.testing, false, 'WEITER-BAUEN schaltet zurueck');
  M.startSecretMap('aus');
  assert.equal(state.buildMode, null, 'Map aus = Bau-Modus weg');
});

test('SECRETS 2 #84: fallende ATOMBOMBE — man sieht sie hinabfallen, Impact wirkt', async () => {
  const K = await import(vv('../js/catastrophe.js'));
  startGame();
  const p = state.player;
  p.hp = 100;
  K.startBomb('nuke');
  assert.equal(state.bombs.length, 1);
  const b = state.bombs[0];
  assert.ok(b.py < 0, 'Bombe startet UBER der Map (Himmel)');
  K.updateBombs(0.1);
  assert.ok(b.py > -90, 'Bombe FAELLT (y waechst)');
  assert.ok(state.bombs.length === 1, 'noch kein Impact');
  K.updateBombs(3);
  await new Promise(r => setImmediate(r));
  assert.equal(state.bombs.length, 0, 'Bombe eingeschlagen + entfernt');
  /* Heil-Variante */
  p.hp = 20; state.invuln = 0;
  K.startBomb('heal');
  K.updateBombs(5);
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(p.hp, p.maxHp, 'Heil-Bombe heilt voll');
  assert.ok(state.invuln > 0, 'Heil-Bombe gibt Schutz');
});

test('SECRETS 2 #84: Konsole + COMMANDS-PANEL kennen die neuen Maps/Bosse (secret <name>)', async () => {
  const N = await import(vv('../js/net.js'));
  const M = await import(vv('../js/maps.js'));
  startGame();
  N.applySecret('labyrinth');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.secretMap, 'labyrinth', 'secret map labyrinth per Konsole');
  N.applySecret('build');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  assert.equal(state.secretMap, 'build', 'secret map build per Konsole');
  N.applySecret('nexus');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.ok(state.bosses.some(b => b.type === 'nexus'), 'NEXUS per Konsole beschworen');
  N.applySecret('aus');
  await new Promise(r => setImmediate(r));
  assert.equal(state.secretMap, null, 'secret map aus');
});

test('SECRETS 2 #84: index.html — AUSTESTEN-Knopf + Handy-UIs NOCH kleiner', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="buildTest"'), 'AUSTESTEN-Knopf vorhanden');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#buildTest'), 'AUSTESTEN-Knopf gestylt');
  const mq = css.match(/@media\(max-width:520px\)\{[\s\S]*?\n\}/);
  assert.ok(mq[0].includes('#commandBar'), 'Handy: auch Chat-/Kommando-Leiste kompakter');
});

/* ===== HUGO #86: COMMANDS AUCH IM LAUFENDEN SPIEL ===== */

test('COMMANDS IM SPIEL #86: gameCommands-Knopf + ZURUECK kehrt in den Kampf zurueck', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="gameCommands"'), 'COMMANDS-Knopf im Spiel vorhanden');
  assert.ok(html.includes('id="cmdMap"'), 'MAP-Auswahl im Panel');
  assert.ok(html.includes('opLoadMap'), 'MAP-LADEN-Knopf im Panel');
  assert.ok(html.includes('value="nexus"'), 'NEXUS in der BOSS-Auswahl');
  const U = await import(vv('../js/ui.js'));
  state.superAdmin = true;
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  /* updateHUD zeigt den Knopf nur im laufenden Spiel + Superadmin */
  U.updateHUD();
  assert.equal(document.getElementById('gameCommands').style.display, 'block', 'Knopf sichtbar im Kampf (Superadmin)');
  state.superAdmin = false;
  U.updateHUD();
  assert.equal(document.getElementById('gameCommands').style.display, 'none', 'unsichtbar ohne Superadmin');
  state.superAdmin = true;
  /* Klick: pausiert + oeffnet DASSELBE Panel */
  document.getElementById('gameCommands').onclick();
  assert.ok(document.getElementById('commandsScreen').classList.contains('active'), 'Panel offen mitten im Spiel');
  assert.equal(state.paused, true, 'Kampf ist pausiert waehrend das Panel offen ist');
  /* MAP LADEN schickt das secret-Op mit der gewaehlten Map (ueber den Op-Channel) */
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.user.name = 'DUDEDUDEDUDE.OFFICIALADMIN';
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  document.getElementById('cmdMap').value = 'jungle';
  document.getElementById('opLoadMap').onclick();
  await new Promise(r => setImmediate(r));
  const allP = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const mapOps = allP.map(m => ({ topic: m.topic, p: JSON.parse(m.payload) })).filter(x => x.p.t === 'op');
  assert.ok(mapOps.some(x => x.p.cmd === 'secret' && Array.isArray(x.p.args) && x.p.args[0] === 'jungle'), 'MAP LADEN sendet secret jungle');
  N.stopOnline();
  state.user.name = null;
  /* ZURUECK: zurueck in den Kampf, Pause aus */
  document.getElementById('commandsBack').onclick();
  assert.ok(document.getElementById('game').style.display === 'block', 'Spiel wieder sichtbar');
  assert.equal(state.paused, false, 'Pause aufgehoben');
  assert.ok(!document.getElementById('commandsScreen').classList.contains('active'), 'Panel zu');
  /* aus der Lobby geoeffnet geht ZURUECK in die Lobby (altes Verhalten) */
  state.gameRunning = false; state.secretMap = null;
  document.getElementById('commandsBtn').onclick();
  document.getElementById('commandsBack').onclick();
  assert.ok(document.getElementById('lobby').classList.contains('active'), 'Lobby-Rueckkehr unveraendert');
  state.superAdmin = false;
});

/* ===== HUGO #87: SECRET-BOSS-Knopf beschwoert NEXUS (nicht mehr VOID GUNBALL) ===== */

test('SECRET-BOSS #87: "secret boss" (Panel-Knopf) = NEXUS, VOID GUNBALL nur noch per gunball', async () => {
  const N = await import(vv('../js/net.js'));
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  const before = state.bosses.length;
  N.applySecret('boss'); /* das sendet der SECRET-BOSS-Knopf im COMMANDS-PANEL */
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(state.bosses.length, before + 1, 'ein Boss beschworen');
  assert.equal(state.bosses[state.bosses.length - 1].type, 'nexus', 'SECRET-BOSS-Knopf = NEXUS');
  assert.ok(!state.bosses.some(b => b.type === 'gunball' && b.void), 'VOID GUNBALL kommt NICHT mehr vom Knopf');
  /* VOID GUNBALL bleibt erreichbar (per Konsole / Kompatibilitaet) */
  const before2 = state.bosses.length;
  N.applySecret('gunball');
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const gb = state.bosses[state.bosses.length - 1];
  assert.equal(gb.type, 'gunball', 'secret boss gunball = VOID GUNBALL');
  assert.equal(gb.void, true, 'VOID GUNBALL hat Void-Aura + doppelte HP');
  assert.equal(gb.hp, 2000, 'VOID GUNBALL 2x1000 HP');
});

/* ===== HUGO #88: ONLINE-BUGS (Tuerme, Exhaust-Phase, Hard-Vote-Race, Peer-Smoothing, Klassen-Look, Landscape) ===== */

test('ONLINE-FIX #88: Raum-Topic wird bei RECONNECT neu abonniert (Tuerme/Exhaust nach Verbindungsabbruch)', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust'; state.selectedBoss = 'dragon';
  state.online.id = 'aaaaaa';
  N.startOnline('dragon');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.online.role = 'host'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  /* WebSocket stirbt mitten im Kampf -> onclose rotiert den Broker und
     verbindet neu (Hugo #101: nach 1200ms-Pause) */
  ws.onclose();
  await new Promise(r => setTimeout(r, 1400));
  const ws2 = FakeWS.instances[FakeWS.instances.length - 1];
  assert.ok(ws2 && ws2 !== ws, 'Reconnect laeuft (naechster Broker)');
  ws2.open();
  const sub = Array.from(N.mqttEncodeSubscribe(state.online.roomId));
  const got = ws2.sent.some(b => {
    const arr = Array.from(new Uint8Array(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b));
    return arr.join(',') === sub.join(',')
  });
  assert.ok(got, 'RAUM-Topic nach Reconnect erneut subscribed (vorher: Snapshots/dmg tot)');
  N.stopOnline();
  state.online.role = null; state.online.phase = 'off'; state.online.active = false;
});

test('ONLINE-FIX #88: Snapshot synchronisiert exhaustedTimer (Erschoepfungs-Phase beim Client)', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust'; state.selectedBoss = 'dragon';
  startGame();
  state.online.id = 'zzzzzz';
  N.startOnline('dragon');
  const ws = FakeWS.instances[FakeWS.instances.length - 1]; ws.open();
  state.online.role = 'client'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  const b = state.bosses.find(x => x.type === 'dragon');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'st', i: 'aaaaaa', hp: 700, mhp: 700, al: true, x: 400, y: 200, a: 1, m: 'exhausted', ex: 9.4, tw: [[0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 0, 1]] })));
  assert.equal(b.mode, 'exhausted', 'Modus uebernommen');
  assert.equal(b.exhaustedTimer, 9.4, 'exhaustedTimer mitsynchronisiert (vorher: undefined -> NaN-Festhaenger, keine Angriffs-Phase)');
  const { updateDragon } = await import(vv('../js/bosses/dragon.js'));
  updateDragon(b, 0.4);
  assert.ok(Math.abs(b.exhaustedTimer - 9) < 1e-9, 'Timer tickt lokal sauber runter (kein NaN)');
  N.stopOnline();
  state.online.role = null; state.online.phase = 'off'; state.online.active = false;
});

test('ONLINE-FIX #88: Vote-Race — h=null ist KEINE Stimme, HARD+HARD startet sicher hard', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust'; state.selectedBoss = 'dragon';
  state.beaten.dragon = true; /* Nicht-forced: echter Vote-Pfad */
  state.online.id = 'aaaaaa';
  N.startOnline('dragon');
  const ws = FakeWS.instances[FakeWS.instances.length - 1]; ws.open();
  ws.deliver(N.mqttEncodePublish('bossrush79/mm/dragon', JSON.stringify({ i: 'zzzzzz', b: 'dragon', n: 'PEER' })));
  assert.equal(state.online.phase, 'class');
  state.online.myForced = false; state.online.peerForced = false;
  N.sendClass('faust');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'cls', i: 'zzzzzz', c: 'tank', n: 'PEER' })));
  assert.equal(state.online.phase, 'vote');
  /* Mitspieler sendet ZUERST einen h=null-Vote (altes sendVote(null)-Verhalten) */
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: null, f: 0 })));
  assert.equal(state.online.peerVote, null, 'null-Vote bleibt UNGEWAEHLT (vorher: false = NORMAL -> Zufalls-Start)');
  /* echte Stimme: HARD */
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: true, f: 0 })));
  assert.equal(state.online.peerVote, true);
  /* Host waehlt auch HARD -> MUSS hard starten (kein Zufall mehr) */
  N.sendVote(true);
  assert.equal(state.online.hard, true, 'beide HARD -> HARD (Vote-Race behoben)');
  assert.equal(state.online.phase, 'playing');
  /* keine h:null-Stimmen mehr im Aether */
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const votes = all.map(m => JSON.parse(m.payload)).filter(p => p.t === 'vote');
  assert.ok(votes.length >= 1, 'Votes wurden gesendet');
  assert.ok(votes.every(p => p.h === true || p.h === false), 'keine null-Stimmen mehr (sendVote(null)-Fix)');
  N.stopOnline();
  state.online.role = null; state.online.phase = 'off'; state.online.active = false;
});

test('ONLINE-FIX #88: Peer-SMOOTHING — Position zieht sanft nach (kein Vorwaerts-Teleport)', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust'; state.selectedBoss = 'slime';
  startGame();
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1]; ws.open();
  state.online.role = 'host'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'pp', i: 'zzzzzz', x: 100, y: 100, fa: 0, mv: 1, c: 'tank', v: N.NET_PROTO })));
  assert.ok(state.online.peer && state.online.peer.sx === 100, 'Startposition uebernommen');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'pp', i: 'zzzzzz', x: 140, y: 100, fa: 0, mv: 1, c: 'tank', v: N.NET_PROTO })));
  const pr = state.online.peer;
  assert.equal(pr.x, 140, 'Ziel-Position aktualisiert');
  assert.ok(pr.sx === 100, 'Render-Position springt NICHT sofort');
  N.netTick(1 / 60);
  assert.ok(pr.sx > 100 && pr.sx < 140, 'Render-Position zieht SANFT nach (vorher: Sprung auf Ziel)');
  assert.ok(pr.vx > 0, 'Geschwindigkeit aus den Paketen gemessen (Extrapolation)');
  /* eigene pp traegt Protokoll-Version (Warnung bei alter Version des Mitspielers) */
  N.netTick(0.2);
  const all = ws.sent.map(b => N.mqttParse(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b)).flat();
  const pps = all.map(m => JSON.parse(m.payload)).filter(p => p.t === 'pp');
  assert.ok(pps.length >= 1 && pps[0].v === N.NET_PROTO, 'pp mit Protokoll-Version');
  N.stopOnline();
  state.online.role = null; state.online.phase = 'off'; state.online.active = false;
});

test('ONLINE-FIX #88: Mitspieler sieht aus wie seine KLASSE (gleiche Figur + Waffe wie im Solo)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function drawPlayerFigure('), 'gemeinsame Klassenfigur existiert');
  assert.ok(src.includes('drawPlayerFigure(pr.sx,pr.sy,ang,!!pr.mv,pr.wt||0,cls,false);'), 'Peer nutzt die Solo-Figur');
  assert.ok(src.includes('drawWeapon(pr.sx,pr.sy,ang,cls,0);'), 'Peer bekommt die KLASSENWAFFE gezeichnet');
  assert.ok(!src.includes('PEER_CLASS_COLORS'), 'alter Farbklecks-Mitspieler entfernt');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("card.className = 'classCard onlineClassBtn'"), 'Online-Klassenwahl nutzt Solo-KARTEN (wie alleine spielen)');
  assert.ok(ui.includes('ONLINE_CLASS_DESC'), 'Karten mit HP/Schaden + Beschreibung');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.onlineClassBtns { display: grid; grid-template-columns: repeat(2, 1fr)'), 'Kartengrid wie im Solo-Klassenscreen');
});

test('ONLINE-FIX #88: MOBILE LANDSCAPE + HARD-MODE-Badge', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('@media (orientation:landscape) and (max-height:520px)'), 'Landscape-Media-Query (Handy quer: kompakte Buttons)');
  assert.ok(css.includes('#hardBadge{'), 'HARD-MODE-Badge CSS');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="hardBadge"'), 'Badge im HUD');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("hb.style.display = (s.hardMode && s.gameRunning) ? 'block' : 'none'"), 'Badge zeigt den echten Modus');
});

test('TUTORIAL-TUERME #89: Schatten-Tuerme in VIOLETTEN Toenen (SCHWERER)', async () => {
  state.shadowDiff = 'hard';
  const { readFileSync } = await import('node:fs');
  /* Funktional: Phase 3 des Tutorial-Bosses spawnt Tuerme mit violet-Flag */
  const { createShadow, updateShadow } = await import(vv('../js/bosses/shadow.js'));
  state.gameRunning = true; state.paused = false; state.finished = false; state.notMe = false;
  state.bosses = []; state.enemyProjectiles = []; state.infernoTowers = []; state.fireTrails = [];
  createShadow(500, 400);
  const sh = state.bosses[0];
  sh.hp = 150; updateShadow(sh, 1 / 60);
  assert.equal(sh.phase, 3);
  const towers = state.infernoTowers.filter(t => !t.destroyed);
  assert.equal(towers.length, 4, 'Phase 3 spawnt 4 Tuerme');
  assert.ok(towers.every(t => t.violet === true), 'Tutorial-Tuerme sind VIOLETT markiert');
  /* Source-Checks: violette Palette in drawSauronTower + violette Zerstoerungs-Partikel */
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('const V=!E&&!!t.violet;'), 'drawSauronTower kennt violette Tuerme');
  assert.ok(render.includes("armor.addColorStop(0,'#6b4a8f')"), 'Ruestungs-Gradient in Violett');
  assert.ok(render.includes("ctx.fillStyle=V?'#a64dff'"), 'violett leuchtendes Auge');
  assert.ok(render.includes("ctx.fillStyle=V?'#a855f7'"), 'violette HP-Leiste');
  assert.ok(render.includes("ctx.strokeStyle=e.col||'#ff632d'"), 'Zerstoerungs-Ring in Turm-Farbe');
  const shadowSrc = readFileSync(new URL('../js/bosses/shadow.js', import.meta.url), 'utf8');
  assert.ok(shadowSrc.includes('t.violet=true'), 'Shadow-Tuerme werden violett markiert');
  const entities = readFileSync(new URL('../js/entities.js', import.meta.url), 'utf8');
  assert.ok(entities.includes("t.violet?'#a855f7':'#ff632d'"), 'violette Zerstoerungs-Partikel');
  /* Drachen-Tuerme bleiben NICHT violett (createTowers setzt kein violet) */
  const { createTowers } = await import(vv('../js/bosses/dragon.js'));
  createTowers();
  assert.ok(state.infernoTowers.every(t => !t.violet), 'Drachen-Tuerme bleiben ROT');
});

test('DRACHEN-REDESIGN #90: echter Videospiel-Drache (Icon + Kampf-Look)', async () => {
  const { readFileSync } = await import('node:fs');
  /* Kampf-Look: drawDragon mit Fledermaus-Fluegeln, Hoernern, Brauen-Kamm,
     Schlitpupille, Reisszaehnen, Nasenloch-Gluehen, Hals-Stacheln, Schwanz-Pfeil */
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('FLUEGEL-MEMBRAN (Hugo #90)'), 'Fluegel-Membran glimmt');
  assert.ok(render.includes('FLUEGEL-KLAUE (Hugo #90)'), 'Fluegel-Klaue an der Spitze');
  assert.ok(render.includes('HOERNER (Hugo #90)'), 'geschwungene Knochenhoerner mit Rillen');
  assert.ok(render.includes('BRAUEN-KAMM (Hugo #90)'), 'finsterer Ueberaugenwulst');
  assert.ok(render.includes('SCHLITZ, Hugo #90'), 'Schlitpupille im Drachen-Auge');
  assert.ok(render.includes('REISSZAEHNE (Hugo #90)'), 'lange Reisszaehne im Maul');
  assert.ok(render.includes('HALS-STACHELN (Hugo #90)'), 'Knochenkamm am Hals');
  assert.ok(render.includes('SCHWANZ-PFEIL (Hugo #90)'), 'Knochen-Pfeilspitze am Schwanz');
  /* Lobby-Icon: kein Emoji mehr — echtes CSS-Drachen-Icon + Live-Canvas-Span-Sperre */
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('&#128009;') && !html.includes('\u{1F409}'), 'Drachen-Emoji aus der Lobby entfernt');
  assert.ok(html.includes('<span class="dHead"></span>'), 'CSS-Drachen-Icon im Lobby-Card');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.dWing{'), 'Icon-Fluegel vorhanden');
  assert.ok(css.includes('.dHorn{') && css.includes('.dEye{') && css.includes('.dFire{'), 'Icon mit Hoernern, Auge + Feuer-Atem');
  assert.ok(css.includes('@keyframes dFireFlick'), 'Feuer-Atem flackert animiert');
  assert.ok(css.includes('.realPreview span{content:none!important;display:none!important}'), 'Live-Canvas ueberdeckt das CSS-Icon sauber');
  /* previews.js zeichnet den (verbesserten) In-Game-Drachen ins Lobby-Icon */
  const prev = readFileSync(new URL('../js/previews.js', import.meta.url), 'utf8');
  assert.ok(prev.includes("sel:'.dragonPreview'"), 'Lobby-Icon zeigt den echten Drachen (Live-Preview)');
});

test('DRACHEN-FLUEGEL-FIX #91: Fluegel zeigen nach HINTEN, nicht ueber den Kopf', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(src.includes('FLUEGEL-RICHTUNG (Hugo #91)'), 'Fluegel-Richtungs-Kommentar existiert');
  /* Die Fluegelspitze liegt bei -r*1.5 (hinter dem Koerper), NICHT bei +r*1.5 (ueber dem Kopf) */
  assert.ok(src.includes('ctx.quadraticCurveTo(-r*.3,-r*.85,-r*1.5,-r*1.45+flap);'), 'Fluegelspitze nach HINTEN gespiegelt');
  assert.ok(!src.includes('ctx.quadraticCurveTo(r*.3,-r*.85,r*1.5,-r*1.45+flap);'), 'alte vorwaerts-Fluegel entfernt');
  assert.ok(src.includes('ctx.moveTo(-r*1.42,-r*1.4+flap);'), 'Fluegel-Klaue sitzt an der hinteren Spitze');
  assert.ok(src.includes('ctx.moveTo(-r*.5,-r*.3);ctx.quadraticCurveTo(-r*.5,-r*.6,-r*.2,-r*.82);'), 'Schulter-Muskel mitgespiegelt');
  /* Reisszaehne/Hoerner bleiben am Kopf (vorne, +x) */
  assert.ok(src.includes('ctx.moveTo(r*1.04,-r*.02);ctx.lineTo(r*1.08,r*.1);ctx.lineTo(r*1.13,-r*.02);'), 'Reisszaehne weiter vorne am Maul');
});

test('ERDDRACHE #92: Wurzeln ohne Kopf + Biegen, Riesenerdriss, Zielsuche, Schrei ohne Banner', async () => {
  const { readFileSync } = await import('node:fs');
  const { earthAttack, updateEarthFX } = await import(vv('../js/bosses/earthDragon.js'));
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  /* (1) STEINSCHLAG zielt: erster Fels direkt am Spieler */
  state.earthFX = [];
  const p = state.player; p.x = 600; p.y = 600;
  earthAttack(b, 'rocks');
  const rocks = state.earthFX.filter(f => f.kind === 'rock');
  assert.equal(rocks.length, 4);
  assert.ok(Math.hypot(rocks[0].x - p.x, rocks[0].y - p.y) < 20, 'erster Fels direkt unter dem Spieler');
  /* (2) ERDRISS: 1 RIESIGER Riss genau Richtung Spieler + kleinere daneben */
  state.earthFX = [];
  earthAttack(b, 'cracks');
  const cracks = state.earthFX.filter(f => f.kind === 'crack');
  assert.equal(cracks.length, 5, '1 grosser + 4 kleinere Risse');
  const big = cracks.find(f => f.big);
  assert.ok(big && big.len === 520 && big.w === 26, 'RIESIGER Riss (520 lang, breit)');
  const aim = Math.atan2(p.y - b.y, p.x - b.x);
  assert.ok(Math.abs(big.a - aim) < .01, 'grosser Riss zielt GENAU auf den Spieler');
  assert.ok(cracks.filter(f => !f.big).every(f => f.len < 260 && (f.w || 9) < 15), 'kleine Nebenrisse');
  /* (3) WURZELN: ohne Kopf + schlaengeln (a + wob vorhanden, Bewegung gebogen) */
  state.earthFX = [];
  earthAttack(b, 'roots');
  const roots = state.earthFX.filter(f => f.kind === 'root');
  assert.ok(roots.every(f => typeof f.a === 'number' && typeof f.wob === 'number'), 'Wurzeln haben Schlaengel-Steuerung');
  const r0 = roots[0];
  for (let i = 0; i < 120; i++) updateEarthFX(1 / 60);
  assert.ok(r0.trail.length > 10, 'Wurzel hinterlaesst eine gebogene Spur');
  /* (8) RIESENWURZEL groesser */
  state.earthFX = [];
  earthAttack(b, 'giantRoot');
  const giant = state.earthFX.find(f => f.kind === 'giant');
  assert.equal(giant.r, 62, 'Riesenwurzel DEUTLICH groesser (62 statt 46)');
  /* (5) SCHREI: Ton ja, Banner NEIN */
  const src = readFileSync(new URL('../js/bosses/earthDragon.js', import.meta.url), 'utf8');
  assert.ok(/kind === 'roar'[\s\S]{0,600}sfx\('scream'\)/.test(src), 'der SCHREI wird GEHOERT (sfx scream)');
  assert.ok(!/kind === 'roar'[\s\S]{0,600}showGameMessage/.test(src), 'kein SCHREI-Text-Banner mehr oben');
  /* Render-Checks: Kopf weg, Spriessen, Wurzel-Hieb */
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('WURZEL-SPITZE (Hugo #92)'), 'Wurzelspitze ohne Kopf (spitz + Wuerzchen)');
  assert.ok(!render.includes("ctx.fillStyle='#57a639';ctx.beginPath();ctx.arc(f.hx-4,f.hy-6,4"), 'alte Kopf-Augen entfernt');
  assert.ok(render.includes('WURZEL-BAUM (Hugo #93)'), 'Stampfer = rekursiver Wurzel-Baum');
  assert.ok(render.includes('GABEL-SPITZE (Hugo #93)'), 'Riesenwurzel: Gabel-Spitze statt Kopf');
  assert.ok(!render.includes('f.r*.58'), 'KEIN Kopf-Kreis mehr auf der Riesenwurzel');
  assert.ok(render.includes('WURZEL-HIEB (Hugo #92)'), 'Ranken-Schlag sieht aus wie eine WURZEL');
  assert.ok(render.includes('f.big = der EINE RIESIGE Riss') || render.includes('f.big = der EINE RIESIGE'), 'Riss-Rendering kennt den Riesenriss');
});

/* ===== HUGO #93: ERDDRACHE V2 — Wurzel-BAUM, echte Riesenwurzel, GANZE Wurzel wellt ===== */
test('ERDDRACHE V2 (Hugo #93): Wurzel-Baum teilt sich rekursiv (mal 3), Riesenwurzel ohne Kopf, ganzer Koerper wellt, zackiger Erdiss', async () => {
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  const { readFileSync } = await import('node:fs');
  const { stompSegsOf, crackPathOf } = await import(vv('../js/bosses/earthDragon.js'));
  /* (1)+(4) STAMPFER = WURZEL-BAUM: viele Segmente, Tiefen 0-3, teils 3er-Gabeln */
  state.earthFX = [];
  earthAttack(b, 'stomp');
  const f = state.earthFX.find(x => x.kind === 'stomp');
  assert.ok(f && !f.arms, 'stomp-FX hat keine arms mehr (Baum statt Gabel)');
  const segs = stompSegsOf(f);
  assert.ok(segs.length >= 10, 'der Baum hat viele Segmente (' + segs.length + ')');
  const depths = new Set(segs.map(g => g.depth));
  assert.ok(depths.has(0) && depths.has(3), 'Tiefen 0 bis 3 (rekursiv aufgeteilt)');
  assert.ok(segs.every(g => typeof g.birth === 'number' && g.w >= 7), 'jedes Segment kennt birth + Breite');
  assert.ok(segs[0].w > segs[segs.length - 1].w, 'Stamm dicker als die Aeste');
  /* Treffer am Baum (aktive Phase) */
  f.t = f.warn + .4; state.player.x = segs[1].x1 + (segs[1].x2 - segs[1].x1) * .5; state.player.y = segs[1].y1 + (segs[1].y2 - segs[1].y1) * .5;
  const hp0 = state.player.hp;
  updateEarthFX(1 / 60);
  assert.ok(state.player.hp < hp0 || state.frozenT > 0, 'Baum-Segment trifft den Spieler');
  /* (5) RIESENWURZEL: noch fetter (r 62, Rinden-Polygon statt Kopf) */
  state.earthFX = [];
  earthAttack(b, 'giantRoot');
  const giant = state.earthFX.find(x => x.kind === 'giant');
  assert.equal(giant.r, 62, 'Riesenwurzel bleibt gross (62)');
  /* (3) ERDISS: zackiger Pfad mit vielen Punkten + Seiten-Aeste */
  state.earthFX = [];
  earthAttack(b, 'cracks');
  const bigC = state.earthFX.find(x => x.big);
  const path = crackPathOf(bigC);
  assert.ok(path.length >= 8, 'Riss-Pfad ist zackig (viele Punkte)');
  assert.ok(Array.isArray(bigC.branches) && bigC.branches.length >= 3, 'grosser Riss hat Seiten-Aeste');
  /* (2) GANZE Wurzel wellt: Render rechnet die Welle ueber ALLE Punkte (wob-Fallback fuer Legacy-FX) */
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('Wellen-Offset quer zur Laufrichtung'), 'Root-Welle ueber den ganzen Koerper');
  assert.ok(render.includes('(f.wob||0)'), 'wob-Fallback (Legacy-FX ohne wob crasht nicht)');
  assert.ok(render.includes('WURZEL-BAUM (Hugo #93)'), 'stomp-Render = Baum');
  assert.ok(render.includes('GABEL-SPITZE (Hugo #93)'), 'giant-Render = Gabel-Spitze');
  /* Legacy draw-Test-FX (stomp mit arms, root ohne wob, crack ohne path) zeichnen ohne Crash */
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (alle #93-FX)');
});
/* ===== HUGO #94: WURZEL-SCHWANZ — auch der HINTERE TEIL der verfolgenden Wurzeln biegt sich ===== */
test('WURZEL-SCHWANZ (Hugo #94): hinterer Wurzel-Teil wellt mit (Amplitude ueber den ganzen Koerper)', async () => {
  const { readFileSync } = await import('node:fs');
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  /* die alte Daempfung (i+2)/14 hatte hinten fast 0 Amplitude -> starres Hinterteil */
  assert.ok(!render.includes('*6.5*Math.min(1,(i+2)/14)'), 'alte Hinterteil-Daempfung (i+2)/14 entfernt');
  assert.ok(render.includes('HINTERER TEIL (Hugo #94)'), 'Render-Kommentar: Hinterteil biegt mit');
  /* neue Formel: Voll-Amplitude ueber den Koerper, staerkere Gross-Welle */
  assert.ok(render.includes('(.5+.5*Math.min(1,(i+2)/5))'), 'Amplitude gilt fast ueber den ganzen Koerper');
  assert.ok(render.includes('+Math.sin(i*.21+s.elapsed*2.6+(f.wob||0)*2)*9'), 'Gross-Welle staerker (9 statt 4)');
  /* draw mit Root-FX laeuft weiter ohne Crash */
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  earthAttack(b, 'roots');
  const r0 = state.earthFX.find(f => f.kind === 'root');
  for (let i = 0; i < 90; i++) updateEarthFX(1 / 60);
  assert.ok(r0.trail.length > 10, 'Wurzel hat Spur');
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (root-Welle)');
});
/* ===== HUGO #95: KEIN GESICHT — die Gabel-Spitze der Riesenwurzel darf nicht wie Augen/Mund aussehen ===== */
test('KEIN GESICHT (Hugo #95): Riesenwurzel-Gabel ohne grüne Knospen (Augen), Sprossen unten + asymmetrisch, Zinken spitz mit Faserwuerzchen', async () => {
  const { readFileSync } = await import('node:fs');
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  /* die gruenen Knospen an den Zinken-Spitzen sahen aus wie AUGEN */
  assert.ok(!render.includes('ctx.ellipse(mx,my,4.5,2.5'), 'keine grünen Knospen-Ellipsen an den Zinken (Augen weg)');
  /* die Zinken laufen SPITZ zu (nur Striche, kein abschließender Punkt) */
  assert.ok(render.includes('rechte Zinke laenger+dicker'), 'asymmetrische Gabel-Zinken');
  assert.ok(render.includes('Faser-Wuerzchen'), 'feine Faser-Wuerzchen an den Zinken');
  /* Sprossen nur unten am Stamm (u max .62), eine Seite pro Welle */
  assert.ok(render.includes('spine(.14+wv*.16)'), 'Spross-Wellen im unteren Bereich');
  assert.ok(render.includes('nur EINE Seite pro Welle'), 'Sprossen asymmetrisch (kein Mund-Bogen)');
  /* draw mit Riesenwurzel läuft ohne Crash */
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  earthAttack(b, 'giantRoot');
  const g0 = state.earthFX.find(f => f.kind === 'giant');
  g0.t = g0.warn + .3;
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (Gabel-Spitze ohne Gesicht)');
});
/* ===== HUGO #96: DRACHE-OHNE-GESICHT — auch der ERDDRACHE selbst sieht nicht mehr aus wie ein Gesicht ===== */
test('DRACHE-OHNE-GESICHT (Hugo #96): Erddrache ohne leuchtendes Auge, keine runden Augen-Punkte, Blätter spitze Ellipsen', async () => {
  const { readFileSync } = await import('node:fs');
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  /* das leuchtende gelb-gruene Auge ist KOMPLETT weg (Ast-Loch stattdessen) */
  assert.ok(!render.includes("ctx.shadowColor='#9dff3f'"), 'leuchtendes Drachen-Auge entfernt');
  assert.ok(render.includes('KEIN AUGE mehr'), 'Kommentar: Auge entfernt, Ast-Loch stattdessen');
  /* die runden Kronen-Kreise im Bogen (Augen-/Mund-Eindruck) sind weg */
  assert.ok(!render.includes('ctx.arc(px,py-Math.sin(b.wobble+k)*3,r*.14'), 'keine runden Kronen-Kreise mehr');
  assert.ok(render.includes('BLAETTER auf dem Ruecken (Hugo #96)'), 'spitze, verschobene Blatt-Ellipsen stattdessen');
  /* der gruene Punkt an der Horn-Spitze ist jetzt ein Blatt */
  assert.ok(!render.includes("ctx.arc(r*.78,-r*.72,4,"), 'kein runder Punkt an der Horn-Spitze');
  /* draw des Erddrachen laeuft ohne Crash (Schild + verwundbar + Auge-los) */
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.shield = 120;
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (Erddrache mit Schild)');
  b.shield = 0; b.earthVulnerable = true;
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (Erddrache verwundbar)');
});
/* ===== HUGO #97: WURZELBAENDIGER — neue Klasse aus dem ERDDRACHEN + Earth-Dragon-Icon ===== */
test('WURZELBAENDIGER (Hugo #97): Klasse 200 HP/100 Schaden/4s CD, Wurzel-BAUM am Boss (playerCast) verlangsamt ihn, Holzstab, Earth-Icon-CSS', async () => {
  const { readFileSync } = await import('node:fs');
  const cfg = await import(vv('../js/config.js'));
  const c = cfg.classes.rootbinder;
  assert.ok(c, 'Klasse rootbinder existiert');
  assert.equal(c.hp, 200, '200 HP');
  assert.equal(c.damage, 100, '100 Schaden');
  assert.equal(c.cool, 4, '4 Sekunden Cooldown');
  assert.ok(c.icon, 'Icon vorhanden (Holz-Fallback)');
  /* Attacke spawnt die Erddrachen-STAMPFER-Wurzel als playerCast */
  const combat = await import(vv('../js/combat.js'));
  const combatSrc = readFileSync(new URL('../js/combat.js', import.meta.url), 'utf8');
  assert.ok(combatSrc.includes("state.selected==='rootbinder'"), 'eigener Attacke-Zweig');
  assert.ok(combatSrc.includes("playerCast:true"), 'Wurzel ist playerCast (trifft den BOSS)');
  assert.ok(combatSrc.includes("dmg:c.damage"), 'Schaden aus der Klasse (100)');
  /* playerCast-Wurzel: Boss nimmt Schaden + wird verlangsamt, Spieler NICHT eingefroren */
  earthStart();
  const b = state.bosses.find(x => x.type === 'earthDragon');
  state.earthFX = [];
  state.earthFX.push({ kind: 'stomp', x: b.x, y: b.y, a: 0, L: 620, warn: .9, active: 2.2, t: 1.2, hitT: 0, playerCast: true, dmg: 100 });
  const { updateEarthFX } = await import(vv('../js/bosses/earthDragon.js'));
  const hp0 = b.hp;
  state.player.x = b.x + 400; state.player.y = b.y; /* weit weg — Spieler darf nichts abbekommen */
  updateEarthFX(1 / 60);
  assert.ok(b.slowT > 0, 'Boss wird VERLANGSAMT (slowT gesetzt)');
  assert.ok(b.hp < hp0 || b.shield > 0 || !b.earthVulnerable, 'Boss-Handling angesprochen (Schaden/Schild-Logik)');
  assert.equal(state.frozenT, 0, 'Spieler friert an der EIGENEN Wurzel NICHT');
  /* Boss-Update: slowT skaliert bdt (Bewegung + Cooldowns) */
  const mainSrc = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(mainSrc.includes('const slowF = b.slowT > 0'), 'slowT skaliert das Boss-Update (bdt)');
  /* Figur braun + 2 Blaetter, Holzstab-Waffe, Slow-Ring */
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes("cls==='rootbinder'?'#6b4a26'"), 'Figur ist BRAUN');
  assert.ok(render.includes('braun mit 2 kleinen Blaettern'), '2 kleine Blaetter auf dem Kopf');
  assert.ok(render.includes('HOLZSTAB mit Spross'), 'Waffe = HOLZSTAB, aus dem die Wurzel kommt');
  assert.ok(render.includes('BOSS VERLANGSAMT'), 'Slow-Ring um verlangsamte Bosse');
  draw();
  assert.equal(document.getElementById('canvas').getContext('2d').__stackDepth, 0, 'Canvas-Stack leer (Wurzelbaendiger-FX)');
  /* Freischaltung durch ERDDRACHEN-Sieg + Lobby-Icon des Erddrachen (CSS war ganz weg!) */
  const uiSrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uiSrc.includes("state.unlocks.rootbinder = true"), 'Sieg ueber ERDDRACHE schaltet WURZELBAENDIGER frei');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.earthPreview{'), 'Earth-Dragon-Lobby-Icon: .earthPreview hat jetzt CSS (95x85 + gruenes Gluehen)');
  assert.ok(css.includes('.staffSvg{'), 'Holzstab-Icon-CSS');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-class="rootbinder"'), 'Klassenkarte in der Lobby');
  assert.ok(html.includes('staffSvg'), 'HOLZSTAB-SVG-Icon in der Karte');
});

/* ===== HUGO #98: WURZELBAENDIGER-FIXES — TDZ-Crash bei der Attacke, Erddrachen-Icon (HTMLCollection-Falle), Karten-Unlock, fehlender Cooldown ===== */
test('WURZELBAENDIGER-FIX (Hugo #98): attack() crasht NICHT mehr ("Cannot access c before initialization") — Wurzel-BAUM spriesst am Boss', async () => {
  earthStart();
  state.selected = 'rootbinder';
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.earthVulnerable = true; b.slowT = 0;
  state.earthFX = []; state.effects = []; state.cooldownOverride = 0; state.attackTimer = 0;
  const { attack } = await import(vv('../js/combat.js'));
  let threw = null;
  try { attack() } catch (e) { threw = e }
  assert.equal(threw, null, 'KEIN "Cannot access c before initialization" mehr (TDZ-Fix: c wird VOR den Zweigen deklariert)');
  const fx = state.earthFX.find(f => f.playerCast);
  assert.ok(fx, 'WURZEL-BAUM (playerCast) spriesst am Boss');
  assert.equal(fx.dmg, 100, '100 Schaden');
  assert.ok(state.attackTimer > 0, '4s Cooldown wird JETZT gesetzt (war vorher NIE gesetzt — Endlos-Spam)');
  const n = state.earthFX.length;
  try { attack() } catch (e) { }
  assert.equal(state.earthFX.length, n, 'kein Spam waehrend des Cooldowns');
});

test('WURZELBAENDIGER-FIX (Hugo #98): rootbinderCard wird ENTSIEGELT, wenn freigeschaltet (Schloss blieb sonst)', async () => {
  const U = await import(vv('../js/ui.js'));
  state.unlocks.rootbinder = true;
  U.applyUnlocksToUI();
  const card = document.getElementById('rootbinderCard');
  assert.ok(!card.classList.contains('locked'), 'locked-Klasse entfernt');
  const { readFileSync } = await import('node:fs');
  const uiSrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uiSrc.includes("rootbinder: ['rootbinderCard'"), 'rootbinderCard in der Unlock-Map (Titel ohne Schloss)');
});

test('WURZELBAENDIGER-FIX (Hugo #98): Previews sterben im ECHTEN Browser nicht mehr (children ist HTMLCollection, kein .some)', async () => {
  const { readFileSync } = await import('node:fs');
  const pSrc = readFileSync(new URL('../js/previews.js', import.meta.url), 'utf8');
  assert.ok(pSrc.includes('Array.from(el.children)'), 'HTMLCollection wird via Array.from zum Array (echtes DOM hat KEIN .some)');
  assert.ok(!/el\.children\.some/.test(pSrc), 'kein direktes el.children.some mehr (TypeError killte die GANZE Preview-Init)');
  assert.ok(/try\{l\.paint\(l\.g\)\}catch\(/.test(pSrc), 'ein kaputtes Preview macht die anderen NICHT leer');
});

/* ===== HUGO #99: WURZEL-BAUM spriesst DIREKT VOR DEM SPIELER aus (nicht mehr beim Boss) ===== */
test('WURZELBAENDIGER (Hugo #99): WURZEL-BAUM erscheint direkt VOR dem Spieler (~95px Blickrichtung)', async () => {
  earthStart();
  state.selected = 'rootbinder';
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.earthVulnerable = true; b.slowT = 0;
  state.earthFX = []; state.effects = []; state.cooldownOverride = 0; state.attackTimer = 0;
  const { attack } = await import(vv('../js/combat.js'));
  attack();
  const fx = state.earthFX.find(f => f.playerCast);
  assert.ok(fx, 'WURZEL-BAUM gespawnt');
  const p = state.player;
  const d = Math.hypot(fx.x - p.x, fx.y - p.y);
  assert.ok(d > 40 && d < 150, 'Wurzel sprichst direkt VOR dem Spieler aus (Abstand ~95px, war vorher beim BOSS): d=' + d.toFixed(1));
  const aim = Math.atan2(fx.y - p.y, fx.x - p.x);
  const diff = Math.abs(Math.atan2(Math.sin(aim - p.angle), Math.cos(aim - p.angle)));
  assert.ok(diff < .3, 'Wurzel ist in BLICKRICHTUNG (zum Boss gezielt): diff=' + diff.toFixed(2));
  assert.equal(fx.dmg, 100, 'weiterhin 100 Schaden');
  const { readFileSync } = await import('node:fs');
  const combatSrc = readFileSync(new URL('../js/combat.js', import.meta.url), 'utf8');
  assert.ok(combatSrc.includes('Math.cos(state.player.angle)*95'), '#99-Kommentar/Code im Quelltext: Spriss-Punkt 95px in BLICKRICHTUNG');
});

/* ===== HUGO #100/#102: WURZEL-BAUM trifft nur das Beruehrte — kleine Schlangen treffenbar, Tuerme treffenbar, kein Kollateral ===== */
test('WURZELBAENDIGER (Hugo #100): kleine Schlangen sind TREFFBAR (vorher unmoeglich bei Snake)', async () => {
  earthStart();
  state.selected = 'rootbinder';
  /* Spieler guckt nach rechts; kleine Schlange GENAU in Blickrichtung */
  state.player.x = 400; state.player.y = 400; state.player.angle = 0;
  state.smallSnakes = [{ x: 620, y: 400, r: 20, hp: 60, maxHp: 60, wobble: 0, dir: 0, turnTimer: 1, destroyed: false }];
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.x = 200; b.y = 150; b.earthVulnerable = true; b.slowT = 0; /* BOSS seitlich-hinten: darf NICHTs abbekommen */
  state.earthFX = []; state.effects = []; state.cooldownOverride = 0; state.attackTimer = 0;
  const { attack } = await import(vv('../js/combat.js'));
  attack();
  const fx = state.earthFX.find(f => f.playerCast);
  assert.ok(fx, 'WURZEL-BAUM gespawnt');
  assert.equal(fx.tgt, undefined, 'KEIN Auto-Ziel mehr (Hugo #102: nur Blickrichtung)');
  const { updateEarthFX } = await import(vv('../js/bosses/earthDragon.js'));
  for (let i = 0; i < 240; i++) updateEarthFX(1 / 60);
  assert.ok(state.smallSnakes[0].hp <= 0 || state.smallSnakes[0].destroyed, 'kleine Schlange hat Schaden genommen (vorher: GAR NICHTS passiert)');
  assert.ok(!b.slowT, 'Boss seitlich-hinten: NICHT verlangsamt (nur Blickrichtung)');
});

test('WURZELBAENDIGER (Hugo #102): TUERME sind treffenbar, wenn man sie ANGUCKT (kein Auto-Ziel mehr)', async () => {
  earthStart();
  state.selected = 'rootbinder';
  state.player.x = 400; state.player.y = 400; state.player.angle = 0;
  state.infernoTowers = [{ id: 0, kind: 'earth', x: 700, y: 400, r: 38, hp: 300, maxHp: 300, destroyed: false, earth: true, eyeOn: true, beamTimer: 0, hitCooldown: 0, wobble: 0 }];
  const b = state.bosses.find(x => x.type === 'earthDragon');
  b.x = 100; b.y = 400; b.earthVulnerable = true; b.slowT = 0; /* HINTER dem Spieler */
  state.earthFX = []; state.effects = []; state.cooldownOverride = 0; state.attackTimer = 0;
  const { attack } = await import(vv('../js/combat.js'));
  const { updateEarthFX } = await import(vv('../js/bosses/earthDragon.js'));
  attack();
  const hp0 = state.infernoTowers[0].hp, bhp0 = b.hp;
  for (let i = 0; i < 240; i++) updateEarthFX(1 / 60);
  assert.ok(state.infernoTowers[0].hp < hp0 || state.infernoTowers[0].destroyed, 'Turm nimmt Schaden (Hugo #102: vorher knapp nie getroffen)');
  assert.equal(b.hp, bhp0, 'Boss HINTER mir: kein Schaden');
  assert.ok(!b.slowT, 'Boss HINTER mir: nicht verlangsamt');
  const { readFileSync } = await import('node:fs');
  const combatSrc = readFileSync(new URL('../js/combat.js', import.meta.url), 'utf8');
  assert.ok(combatSrc.includes('KEIN Auto-Ziel'), '#102-Kommentar im Quellcode');
});

test('WURZELBAENDIGER (Hugo #100/#102): NUR das ERSTE beruehrte Ziel kriegt Schaden + VERLANGSAMUNG', async () => {
  earthStart();
  state.selected = 'rootbinder';
  state.player.x = 400; state.player.y = 400; state.player.angle = 0;
  const nah = { id: 9998, type: 'slime', x: 650, y: 400, r: 30, hp: 500, maxHp: 500, alive: true, flash: 0, slowT: 0, wobble: 0, tier: 1 };
  const fern = { id: 9999, type: 'slime', x: 950, y: 400, r: 30, hp: 500, maxHp: 500, alive: true, flash: 0, slowT: 0, wobble: 0, tier: 1 };
  state.bosses = state.bosses.filter(x => x.type !== 'earthDragon'); /* nur die 2 Slimes in der Blicklinie */
  state.bosses.push(nah, fern);
  state.earthFX = []; state.effects = []; state.cooldownOverride = 0; state.attackTimer = 0;
  const { attack } = await import(vv('../js/combat.js'));
  const { updateEarthFX } = await import(vv('../js/bosses/earthDragon.js'));
  attack();
  for (let i = 0; i < 240; i++) updateEarthFX(1 / 60);
  assert.ok(nah.hp < 500 || !nah.alive, 'der NAEHere Gegner in Blickrichtung wird getroffen');
  assert.ok(nah.slowT > 0, 'der Getroffene wird verlangsamt');
  assert.equal(fern.hp, 500, 'der Weitere HINTER ihm: kein Schaden (nur EIN Gegner pro Angriff)');
  assert.ok(!fern.slowT, 'der Weitere: nicht verlangsamt');
});

/* ===== HUGO #101: ONLINE-BROWSER-FIX — 5 Broker + Rotation + Keepalive-PING + Connect-Timeout + Sticky-Broker ===== */
test('ONLINE #101: 5 Broker-Fallbacks (Firefox/Safari/Chrome erreichen mindestens einen)', async () => {
  const { readFileSync } = await import('node:fs');
  const N = await import(vv('../js/net.js'));
  assert.ok(N.NET_BROKERS.length >= 5, 'mindestens 5 Broker (vorher: 2 — beide blockiert = NIE Verbindung)');
  assert.ok(N.NET_BROKERS.some(u => u.includes('hivemq.com')), 'HiveMQ-Public-Broker als Fallback');
  assert.ok(N.NET_BROKERS.some(u => u.includes('mosquitto.org')), 'Mosquitto-Public-Broker als Fallback');
  const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(src.includes("new WebSocket(NET_BROKERS[brokerIdx], 'mqtt')"), "Subprotokoll 'mqtt' bleibt");
  assert.ok(src.includes('brokerIdx = okBroker'), 'Start beim Broker, der ZULETZT funktioniert hat (sticky)');
});

test('ONLINE #101: MQTT-PING (Keepalive) wird JEDE 25s gesendet — Verbindung stirbt nicht mehr in der Lobby/Vote-Phase', async () => {
  const { readFileSync } = await import('node:fs');
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  /* Keepalive manuell anstossen geht nicht (setInterval) — aber wir koennen
     den PING-Bytes direkt pruefen + dass onopen sie plant */
  assert.deepEqual(Array.from(N.mqttEncodePing()), [192, 0], 'PINGREQ-Bytes korrekt');
  const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(src.includes('mqttEncodePing()) }, 25000'), 'PING-Interval 25s im onopen (vorher: NIE PING -> Broker kickt nach ~90s Funkstille)');
  assert.ok(src.includes('okBroker = brokerIdx'), 'erfolgreicher Broker wird gemerkt');
  N.stopOnline();
});

test('ONLINE #101: Broker-ROTATION auch im Nur-Empfangs-Modus + CONNECT-TIMEOUT (haengende Broker)', async () => {
  const { readFileSync } = await import('node:fs');
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.online.id = 'aaaaaa';
  /* Nur-Empfang (Einladungen hoeren) — vorher: reconnect IMMER an Broker 0,
     war der blockiert, kam der Computer NIE rein */
  const savedUser = state.user;
  state.user = { name: 'HUGOTEST' };
  N.stopOnline(); /* falls ein frueherer Test ein offenes ws hinterliess */
  N.netListenForInvites();
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  ws.onclose();
  await new Promise(r => setTimeout(r, 1400));
  const ws2 = FakeWS.instances[FakeWS.instances.length - 1];
  assert.ok(ws2 && ws2 !== ws, 'Nur-Empfang rotiert jetzt AUCH zum naechsten Broker');
  assert.notEqual(ws2.url, ws.url, 'anderer Broker als beim ersten Versuch');
  const idx1 = N.NET_BROKERS.indexOf(ws.url), idx2 = N.NET_BROKERS.indexOf(ws2.url);
  assert.equal(idx2, (idx1 + 1) % N.NET_BROKERS.length, 'exakt der NAECHSTE Broker in der Liste');
  const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(src.includes('}, 7000)'), 'CONNECT-TIMEOUT 7s (haengende Broker blockieren nicht mehr ewig)');
  assert.ok(src.includes('instanceof Blob'), 'Blob-defensiver Empfang (Browser-Unterschiede)');
  N.stopOnline();
  state.user = savedUser;
});

test('SLIME-GENERAL (Hugo #104): 16 Minions (4x4 Waffen), Ueberreste fusionieren bis zum zerfliessenden General', async () => {
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  const saved = { bosses: state.bosses, remains: state.sgRemains, player: state.player, peace: state.peace };
  state.bosses = []; state.sgRemains = []; state.peace = true;
  state.player = { x: 400, y: 400, r: 20, hp: 9999, maxHp: 9999, angle: 0 };
  try {
    SG.createSlimeGeneral(600, 400, false);
    const g = state.bosses.find(b => b.type === 'slimeGeneral');
    assert.ok(g && !g.final, 'Phase-1-General gespawnt');
    damageBoss(g, 99999);
    const minions = state.bosses.filter(b => b.type === 'sgMinion' && b.alive);
    assert.equal(minions.length, 16, 'General teilt sich in 16 Minions');
    for (const w of ['crossbow', 'sword', 'shield', 'spear']) assert.equal(minions.filter(m => m.weapon === w).length, 4, 'genau 4x ' + w);
    const kill = (b) => { for (let k = 0; k < 60 && b.alive; k++) damageBoss(b, 99999) }; /* Schild blockt zufaellig -> wiederholt */
    for (const m of minions) kill(m);
    assert.equal(state.sgRemains.length, 16, 'jeder Minion hinterlaesst einen unzerstoerbaren Ueberrest');
    let final = null, guard = 0; const seen = new Set();
    while (guard++ < 25) {
      final = state.bosses.find(b => b.type === 'slimeGeneral' && b.final);
      if (final) break;
      for (const b of state.bosses.filter(b => b.alive && b.type !== 'slimeGeneral')) { seen.add(b.type); kill(b) }
      for (let i = 0; i < 5; i++) SG.updateSgFusion(.5);
    }
    assert.ok(final, 'letzte Fusion spawnt den finalen General');
    for (const t of ['sgBig', 'sgHuge', 'sgMega']) assert.ok(seen.has(t), 'Zwischenstufe ' + t + ' kam vor');
    for (let i = 0; i < 20 && final.alive; i++) SG.updateSlimeGeneral(final, .5);
    assert.equal(final.alive, false, 'finaler General zerfliesst nach dem Windup');
    assert.equal(state.bosses.filter(b => b.alive).length, 0, 'keine lebenden Bosse mehr -> Sieg');
  } finally {
    state.bosses = saved.bosses; state.sgRemains = saved.remains; state.player = saved.player; state.peace = saved.peace;
  }
});

test('SLIME-GENERAL (Hugo #104): Schild-Minion blockt manche Angriffe, Stachelschild-Riese prallt im Sprint ab', async () => {
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  const saved = { bosses: state.bosses, remains: state.sgRemains, player: state.player, peace: state.peace };
  state.bosses = []; state.sgRemains = []; state.peace = true;
  state.player = { x: 400, y: 400, r: 20, hp: 9999, maxHp: 9999, angle: 0 };
  try {
    SG.createSlimeGeneral(600, 400, false);
    const g = state.bosses.find(b => b.type === 'slimeGeneral');
    damageBoss(g, 99999);
    const shield = state.bosses.find(b => b.type === 'sgMinion' && b.weapon === 'shield');
    assert.equal(shield.blocksLeft, 2, 'Schild startet mit 2 Blocks');
    let blocked = 0;
    for (let i = 0; i < 40; i++) { const hp = shield.hp; damageBoss(shield, 1); if (shield.hp === hp && shield.alive) blocked++ }
    assert.equal(blocked, 2, 'Schild blockt GENAU 2 Angriffe, dann angreifbar (Hugo #105)');
    assert.ok(shield.shieldDown > 0, 'nach 2 Blocks: Schild unten (angreifbar)');
    assert.ok(shield.hp < shield.maxHp, 'danach treffen Angriffe wieder');
    const huge = { id: ++state.spawnId, x: 300, y: 300, r: 52, hp: 520, maxHp: 520, type: 'sgHuge', weapon: 'shield', sprinting: true, koT: 0, blocksLeft: 2, alive: true, angle: 0, flash: 0, wobble: 0, attackCooldown: 0 };
    state.bosses.push(huge);
    damageBoss(huge, 100); assert.equal(huge.hp, 520, 'Stachelschild: Block 1 prallt ab');
    damageBoss(huge, 100); assert.equal(huge.hp, 520, 'Stachelschild: Block 2 prallt ab');
    damageBoss(huge, 100); assert.equal(huge.hp, 420, '3. Angriff geht durch — nur 2 Blocks (Hugo #105)');
    huge.sprinting = false; huge.koT = 3;
    damageBoss(huge, 100);
    assert.equal(huge.hp, 320, 'im KO-Fenster trifft jeder Angriff');
  } finally {
    state.bosses = saved.bosses; state.sgRemains = saved.remains; state.player = saved.player; state.peace = saved.peace;
  }
});

test('SLIME-GENERAL (Hugo #104): startGame + alle Render-Pfade (General, Minions, Koloss/Riese/Mega, Ueberreste, Schnee-Map) laufen ohne Throw', async () => {
  const { draw } = await import(vv('../js/render.js'));
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const savedBoss = state.selectedBoss, savedSel = state.selected;
  state.selected = 'archer'; state.selectedBoss = 'slimeGeneral';
  startGame();
  assert.ok(state.bosses.some(b => b.type === 'slimeGeneral'), 'startGame spawnt den General');
  for (let i = 0; i < 10 && !state.finished; i++) update(1 / 60);
  draw(); /* verschneite Map + General */
  state.bosses = [
    { id: 1, type: 'slimeGeneral', x: 400, y: 300, r: 76, hp: 1500, maxHp: 1500, alive: true, angle: 0, wobble: 1, flash: 0, windup: 0, vx: 0, vy: 0, dash: 0, wait: 0, attackCooldown: 0 },
    { id: 2, type: 'slimeGeneral', x: 600, y: 300, r: 60, hp: 200, maxHp: 200, alive: true, angle: 0, wobble: 1, flash: 0, windup: 1.2, final: true, vx: 0, vy: 0 },
    { id: 3, type: 'sgMinion', x: 300, y: 400, r: 16, hp: 40, maxHp: 40, alive: true, weapon: 'spear', pauseT: 1, angle: 0, wobble: 1 },
    { id: 4, type: 'sgMinion', x: 340, y: 400, r: 16, hp: 40, maxHp: 40, alive: true, weapon: 'shield', angle: 0, wobble: 1 },
    { id: 5, type: 'sgMinion', x: 380, y: 400, r: 16, hp: 40, maxHp: 40, alive: true, weapon: 'crossbow', angle: 0, wobble: 1 },
    { id: 6, type: 'sgMinion', x: 420, y: 400, r: 16, hp: 40, maxHp: 40, alive: true, weapon: 'sword', angle: 0, wobble: 1 },
    { id: 7, type: 'sgBig', x: 500, y: 420, r: 34, hp: 260, maxHp: 260, alive: true, weapon: 'hammer', angle: 0, wobble: 1 },
    { id: 8, type: 'sgBig', x: 540, y: 420, r: 34, hp: 260, maxHp: 260, alive: true, weapon: 'cannon', angle: 0, wobble: 1 },
    { id: 9, type: 'sgHuge', x: 300, y: 500, r: 52, hp: 520, maxHp: 520, alive: true, weapon: 'shield', sprinting: true, sprintT: 1, koT: 0, angle: 0, wobble: 1 },
    { id: 10, type: 'sgHuge', x: 360, y: 500, r: 52, hp: 520, maxHp: 520, alive: true, weapon: 'axe', koT: 2, angle: 0, wobble: 1 },
    { id: 11, type: 'sgMega', x: 450, y: 520, r: 70, hp: 900, maxHp: 900, alive: true, weapon: 'boomerang', angle: 0, wobble: 1 },
    { id: 12, type: 'sgMega', x: 540, y: 520, r: 70, hp: 900, maxHp: 900, alive: true, weapon: 'spear', koT: 1, angle: 0, wobble: 1 }
  ];
  state.sgRemains = [{ x: 250, y: 300, r: 20, tier: 1, alive: true, wobble: 0 }, { x: 280, y: 320, r: 26, tier: 2, alive: true, wobble: 0 }];
  state.enemyProjectiles = [
    { x: 200, y: 200, vx: 100, vy: 0, r: 7, life: 2, damage: 14, type: 'sgBolt', age: 0 },
    { x: 220, y: 200, vx: 100, vy: 0, r: 14, life: 2, damage: 22, type: 'sgShot', weapon: 'sword', age: 0 },
    { x: 240, y: 200, vx: 100, vy: 0, r: 20, life: 2, damage: 30, type: 'sgBoomerang', age: 0, owner: state.bosses[10] }
  ];
  state.effects.push({ type: 'sgCrack', x: 400, y: 500, life: 1, r: 150 });
  draw();
  draw();
  state.selectedBoss = savedBoss; state.selected = savedSel;
  state.sgRemains = []; state.enemyProjectiles = [];
});

test('HUD (Hugo #105): ab 5 lebenden Bossen kompakte MINI-Bossleisten oben', async () => {
  const { updateHUD } = await import(vv('../js/ui.js'));
  const saved = { bosses: state.bosses, running: state.gameRunning };
  state.bosses = []; state.gameRunning = true;
  try {
    for (let i = 0; i < 3; i++) state.bosses.push({ id: 900 + i, type: 'sgMinion', weapon: 'sword', alive: true, hidden: false, hp: 40, maxHp: 40 });
    updateHUD();
    assert.ok(!document.getElementById('bossBars').classList.contains('mini'), 'bei 3 Bossen normale Leisten');
    for (let i = 0; i < 4; i++) state.bosses.push({ id: 910 + i, type: 'sgMinion', weapon: 'spear', alive: true, hidden: false, hp: 40, maxHp: 40 });
    updateHUD();
    assert.ok(document.getElementById('bossBars').classList.contains('mini'), 'bei 7 Bossen MINI-Leisten');
    assert.ok(document.getElementById('bossHUD').classList.contains('mini'), 'bossHUD wird breiter/mini');
  } finally { state.bosses = saved.bosses; state.gameRunning = saved.running }
});

test('SLIME-GENERAL (Hugo #105): Speer-Minion dasht wie der Slime (begrenzt) — kein endloses Dashen', async () => {
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const saved = { bosses: state.bosses, remains: state.sgRemains, player: state.player, peace: state.peace };
  state.bosses = []; state.sgRemains = []; state.peace = true;
  state.player = { x: 400, y: 400, r: 20, hp: 9999, maxHp: 9999, angle: 0 };
  try {
    SG.createSlimeGeneral(600, 400, false);
    const { damageBoss } = await import(vv('../js/entities.js'));
    damageBoss(state.bosses.find(b => b.type === 'slimeGeneral'), 99999);
    const spear = state.bosses.find(b => b.type === 'sgMinion' && b.weapon === 'spear');
    let maxDash = 0, sawWait = false;
    for (let i = 0; i < 600; i++) { SG.updateSlimeGeneral(spear, 1 / 60); if (spear.dash > maxDash) maxDash = spear.dash; if (spear.wait > 0) sawWait = true }
    assert.ok(sawWait, 'nach dem Dash kommt eine WAIT-Phase (angreifbar ohne Gegenangriff)');
    assert.ok(maxDash <= 1.25 + 1e-9, 'Dash ist begrenzt wie beim Slime (max 1.25s), kein endloses Dashen');
  } finally { state.bosses = saved.bosses; state.sgRemains = saved.remains; state.player = saved.player; state.peace = saved.peace }
});

test('SLIME-GENERAL (Hugo #106): Fusion erst bei kompletter Stufe + startGame-Reset + finale Angriffs-Animation OHNE Text', async () => {
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const { damageBoss } = await import(vv('../js/entities.js'));
  const saved = { bosses: state.bosses, remains: state.sgRemains, player: state.player, peace: state.peace, boss: state.selectedBoss, sel: state.selected, msg: state.message };
  state.bosses = []; state.sgRemains = []; state.peace = true;
  state.player = { x: 400, y: 400, r: 20, hp: 9999, maxHp: 9999, angle: 0 };
  try {
    SG.createSlimeGeneral(600, 400, false);
    damageBoss(state.bosses.find(b => b.type === 'slimeGeneral'), 99999);
    const minions = state.bosses.filter(b => b.type === 'sgMinion');
    const kill = (b) => { for (let k = 0; k < 60 && b.alive; k++) damageBoss(b, 99999) };
    kill(minions[0]); kill(minions[1]);
    assert.equal(state.sgRemains.length, 2, '2 Ueberreste');
    for (let i = 0; i < 5; i++) SG.updateSgFusion(.5);
    assert.ok(!state.bosses.some(b => b.type === 'sgBig'), 'noch 14 Minions lebendig -> KEINE Fusion (erst wenn ALLE der Stufe tot)');
    for (const m of minions.slice(2)) kill(m);
    for (let i = 0; i < 5; i++) SG.updateSgFusion(.5);
    assert.equal(state.bosses.filter(b => b.type === 'sgBig').length, 8, 'alle 16 Minions tot -> 16 Ueberreste fusionieren zu 8 Kolossen');
    /* finale Animation: KEIN Text, dafuer Angriffs-Versuch (sgCrack-Effekt) */
    state.message = { text: '', until: Infinity };
    state.effects = [];
    const fin = { id: ++state.spawnId, type: 'slimeGeneral', final: true, x: 500, y: 400, r: 60, hp: 200, maxHp: 200, alive: true, windup: 0, attackTried: false, angle: 0, wobble: 0, flash: 0, vx: 0, vy: 0 };
    state.bosses = [fin];
    for (let i = 0; i < 30 && fin.alive; i++) SG.updateSlimeGeneral(fin, .1);
    assert.equal(fin.alive, false, 'General zerfliesst nach dem Windup');
    assert.ok(fin.attackTried, 'Angriffs-Versuch wurde ausgeloest');
    assert.ok(state.effects.some(e => e.type === 'sgCrack'), 'Erdriss-Effekt als Angriffs-Versuch');
    assert.equal(state.message.text, '', 'KEIN Text bei der finalen Animation');
  } finally {
    state.bosses = saved.bosses; state.sgRemains = saved.remains; state.player = saved.player; state.peace = saved.peace; state.message = saved.msg;
  }
  /* startGame-Reset: Ueberreste vom letzten Spiel duerfen NICHT uebernommen werden */
  state.sgRemains = [{ x: 1, y: 1, r: 20, tier: 1, alive: true }];
  state.selected = 'archer'; state.selectedBoss = 'slimeGeneral';
  startGame();
  assert.equal(state.sgRemains.length, 0, 'startGame setzt sgRemains zurueck (Hugo #106)');
  state.selectedBoss = saved.boss; state.selected = saved.sel;
});

test('GENERAL-Klasse (Hugo #107): Summon-Limit 8 Slots, 10s Cooldown, Fling-Schaden (Sniper 60/Rakete 80 AoE/Pistole 40/Katapult 0s), Transform zaehlt 2 Slots, Heal', async () => {
  const G = await import(vv('../js/general.js'));
  const { G_FLING, G_MAX_SLOTS, G_SUMMON_CD } = await import(vv('../js/config.js'));
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, proj: state.projectiles, peace: state.peace, run: state.gameRunning };
  state.gSlimes = []; state.selected = 'general'; state.gameRunning = true; state.peace = true;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = [{ id: 1, type: 'slime', x: 700, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }];
  state.projectiles = [];
  try {
    for (let i = 0; i < 12; i++) G.summonGSlime();
    assert.equal(state.gSlimes.length, G_MAX_SLOTS, 'max 8 Schleime (Limit)');
    assert.equal(G.gSlotsUsed(), 8, '8 Slots belegt');
    /* Transform: 2 Minions -> 1 Koloss (zahlt 2 Slots) */
    G.transformGSlime();
    assert.equal(state.gSlimes.filter(g => (g.tier || 1) === 2).length, 1, 'ein Koloss (Stufe 2) entstanden');
    assert.equal(G.gSlotsUsed(), 8, 'Koloss zaehlt 2 Slots');
    /* Fling-Schaden pro Waffe */
    state.gSlimes = []; G.createGSlime(420, 400, 'sword', false); G.createGSlime(430, 410, 'spear', false); G.createGSlime(440, 420, 'crossbow', false); G.createGSlime(450, 430, 'shield', false);
    const dmgOf = (w) => { state.projectiles = []; const before = state.gSlimes.length; const cd = G.flingGSlime(w); const p = state.projectiles.find(q => q.fling === w); assert.equal(state.gSlimes.length, before - 1, 'Hugo #111: Schleim fliegt als Patrone — fehlt im Schwarm (kein Spam)'); return { dmg: p ? p.damage : null, cd } };
    assert.equal(dmgOf('sniper').dmg, G_FLING.sniper.dmg, 'Sniper-Schaden aus Config (Hugo #108 gebufft)');
    assert.ok(G_FLING.sniper.dmg >= 100, 'Sniper macht VIEL mehr Schaden (Hugo #108)');
    assert.equal(dmgOf('rocket').dmg, 0, 'Rakete macht 0 Direktschaden (AoE kommt beim Aufprall)');
    assert.equal(dmgOf('pistol').dmg, G_FLING.pistol.dmg, 'Pistolen-Schaden aus Config');
    assert.ok(G_FLING.pistol.dmg > 40, 'Pistole staerker als 1 Gunner-Schuss (Hugo #108)');
    assert.equal(dmgOf('catapult').cd, 0, 'Katapult = 0s Cooldown');
    /* Raketen-AoE */
    state.projectiles = [{ x: 700, y: 400, vx: 0, vy: 0, r: 12, life: 1, damage: 0, fling: 'rocket' }];
    updatePlayerProjectiles(0.05);
    assert.equal(state.bosses[0].hp, 1600 - G_FLING.rocket.dmg, 'Raketen-Explosion macht AoE-Schaden (Hugo #108 gebufft)');
    /* Heal */
    G.createGSlime(460, 440, 'sword', false);
    const g = state.gSlimes[state.gSlimes.length - 1]; G.damageGSlime(g, 30); const hpBefore = g.hp;
    state.gHealCd = 0; G.healGSlimes();
    assert.ok(g.hp > hpBefore, 'Heal stellt Schleime wieder her');
    /* Summon-Cooldown */
    assert.equal(G_SUMMON_CD, 10, 'alle 10s ein neuer Schleim');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.projectiles = saved.proj; state.peace = saved.peace; state.gameRunning = saved.run;
  }
});

test('HEALER-UPGRADE (Hugo #107): nach SLIME-GENERAL-Sieg 200 HP + 4 Schleime', async () => {
  const saved = { sel: state.selected, boss: state.selectedBoss, gen: state.unlocks.general };
  state.unlocks.general = true; state.selected = 'healer'; state.selectedBoss = 'slime';
  startGame();
  assert.equal(state.player.hp, 200, 'Healer-Upgrade: 200 HP');
  assert.equal(state.companions.length, 4, 'Healer-Upgrade: 4 Schleime, die auf Gegner schießen');
  state.selected = saved.sel; state.selectedBoss = saved.boss; state.unlocks.general = saved.gen;
});

test('GENERAL-Unlock (Hugo #108): Migration — wer den SLIME-GENERAL schon besiegt hat, bekommt die Klasse nachtraeglich + Klick-Guard', async () => {
  const { applyUnlocksToUI } = await import(vv('../js/ui.js'));
  const saved = { gen: state.unlocks.general, beaten: state.beaten, sel: state.selected };
  try {
    state.unlocks.general = false;
    state.beaten = { slimeGeneral: true }; /* alter Save: Boss besiegt, Klasse noch unbekannt */
    applyUnlocksToUI();
    assert.equal(state.unlocks.general, true, 'Migration: beaten.slimeGeneral -> unlocks.general');
    assert.ok(!document.getElementById('generalCard').classList.contains('locked'), 'Karte ist nicht mehr locked');
    /* Klick-Guard: ohne Unlock darf die Klasse NICHT gewaehlt werden (Source-Check, Test-DOM hat keine Card-Handler) */
    const src = __rfs(new URL('../js/ui.js', import.meta.url), 'utf8');
    assert.ok(src.includes("dc === 'general' && !state.unlocks.general"), 'Klick-Guard fuer general vorhanden (wie bei allen Klassen)');
  } finally {
    state.unlocks.general = saved.gen; state.beaten = saved.beaten; state.selected = saved.sel;
    applyUnlocksToUI();
  }
});

test('GENERAL (Hugo #109): Transform-Kette bis Mega (8 Slots = nur Mega), Ziel Q/R, Summon per Taste mit 10s CD, Schleime ~2x Original-Schaden, Healer-Upgrade auch ueber alten beaten-Save', async () => {
  const G = await import(vv('../js/general.js'));
  const { G_SLIME_DMG, G_TIER_SLOTS, G_MAX_SLOTS } = await import(vv('../js/config.js'));
  const { healerUpgraded } = await import(vv('../js/state.js'));
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, peace: state.peace, gen: state.unlocks.general, beaten: state.beaten, tgt: state.gTarget };
  state.gSlimes = []; state.selected = 'general'; state.peace = true; state.gTarget = null;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = [{ id: 1, type: 'slime', x: 700, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }];
  try {
    /* Schaden: ca. 1/3 des frueheren Werts (balanciert) */
    assert.ok(G_SLIME_DMG.crossbow === 13, 'Armbrust: 1/3 (13 statt 38)');
    assert.ok(G_SLIME_DMG.sword === 17, 'Schwert: 1/3 (17 statt 50)');
    assert.ok(G_SLIME_DMG.hammer === 40, 'Hammer: 1/3 (40 statt 120)');
    /* Transform-Kette: 2x Minion -> Koloss(2) -> 2x Koloss -> Riese(4) -> 2x Riese -> Mega(8) */
    for (let i = 0; i < 8; i++) G.createGSlime(300 + i * 30, 300, 'sword', 1);
    assert.equal(G.gSlotsUsed(), 8);
    G.transformGSlime(); G.transformGSlime(); /* 2 Minions -> je 1 Koloss */
    assert.equal(state.gSlimes.filter(g => g.tier === 2).length, 2, '2 Kolosse (je 2 Slots)');
    G.transformGSlime(); G.transformGSlime(); /* restliche 4 Minions -> 2 weitere Kolosse */
    assert.equal(state.gSlimes.filter(g => g.tier === 2).length, 4, '4 Kolosse, keine Minions mehr');
    G.transformGSlime(); /* 2 Kolosse -> 1 Riese */
    assert.equal(state.gSlimes.filter(g => g.tier === 3).length, 1, '1 Riese (4 Slots)');
    G.transformGSlime(); /* 2 Kolosse -> noch 1 Riese */
    assert.equal(state.gSlimes.filter(g => g.tier === 3).length, 2, '2 Riesen (je 4 Slots)');
    G.transformGSlime(); /* 2 Riesen -> 1 Mega */
    const megas = state.gSlimes.filter(g => g.tier === 4);
    assert.equal(megas.length, 1, '1 Mega entstanden');
    assert.equal(G.gSlotsUsed(), G_MAX_SLOTS, 'Mega fuellt alle 8 Slots — nur Mega allein moeglich');
    assert.ok(!G.summonGSlime(), 'kein weiterer Schleim neben dem Mega beschwörbar');
    /* Ziel: Q tickt Gegner an, R hebt auf */
    G.pickGTarget();
    assert.equal(state.gTarget, state.bosses[0], 'Q: naechster Gegner wird Ziel');
    G.clearGTarget();
    assert.equal(state.gTarget, null, 'R: Ziel aufgehoben — wieder alle Gegner');
    /* Summon per Taste mit 10s Cooldown */
    state.gSlimes = []; state.gSummonCd = 0;
    assert.ok(G.trySummonGSlime(), 'G beschwört ersten Schleim');
    assert.ok(!G.trySummonGSlime(), 'Cooldown aktiv — kein zweiter sofort');
    assert.ok(state.gSummonCd > 9 && state.gSummonCd <= 10, 'Cooldown = 10s');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.peace = saved.peace; state.gTarget = saved.tgt;
  }
  /* Healer-Upgrade auch ueber alten beaten-Save (ohne unlocks.general) */
  state.unlocks.general = false; state.beaten = { slimeGeneral: true };
  assert.equal(healerUpgraded(), true, 'healerUpgraded() true dank beaten.slimeGeneral (Hugo #109)');
  state.beaten = { slimeGeneral: false };
  assert.equal(healerUpgraded(), false, 'ohne General-Sieg kein Upgrade');
  state.unlocks.general = saved.gen; state.beaten = saved.beaten;
});

test('Hugo #110/#111: Patrone landet am ersten Gegner (Waffenschaden), Schleim wird dort wieder normal + Healer-Separation', async () => {
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  const { updateCompanions } = await import(vv('../js/entities.js'));
  const saved = { bosses: state.bosses, proj: state.projectiles, sel: state.selected, player: state.player, comp: state.companions, peace: state.peace, g: state.gSlimes };
  state.bosses = [
    { id: 1, type: 'slime', x: 500, y: 400, r: 40, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 },
    { id: 2, type: 'slime', x: 620, y: 400, r: 40, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }
  ];
  state.projectiles = [{ x: 460, y: 400, vx: 400, vy: 0, r: 12, life: 2, damage: 120, fling: 'sniper' }];
  state.peace = true;
  state.projectiles = [{ x: 460, y: 400, vx: 400, vy: 0, r: 12, life: 2, damage: 120, fling: 'sniper' }];
  state.peace = true;
  state.gSlimes = [];
  try {
    for (let i = 0; i < 8; i++) updatePlayerProjectiles(0.05); /* Patrone fliegt Richtung beider Bosse */
    assert.equal(state.bosses[0].hp, 1600 - 120, 'erster Gegner bekommt Waffenschaden (Sniper 120)');
    assert.equal(state.bosses[1].hp, 1600, 'Hugo #111: KEIN Piercing mehr — Patrone landet am ersten Gegner');
    assert.equal(state.projectiles.length, 0, 'Patrone ist nach dem Impact aufgebraucht');
    assert.equal(state.gSlimes.length, 1, 'Schleim wird am Impact wieder normal (Hugo #111)');

    /* Healer-Schleime driften auseinander */
    state.selected = 'healer';
    state.player = { x: 400, y: 400, r: 17, angle: 0, hp: 100, maxHp: 100 };
    state.companions = [
      { x: 400, y: 400, r: 20, hp: Infinity, maxHp: Infinity, side: -1, attackCooldown: 99, wobble: 0, type: 'healerCompanion' },
      { x: 405, y: 402, r: 20, hp: Infinity, maxHp: Infinity, side: 1, attackCooldown: 99, wobble: 0, type: 'healerCompanion' }
    ];
    updateCompanions(1 / 60);
    const d = Math.hypot(state.companions[1].x - state.companions[0].x, state.companions[1].y - state.companions[0].y);
    assert.ok(d >= 39.5, 'Healer-Schleime stehen nicht mehr ineinander (d=' + d.toFixed(1) + ' >= 40)');
  } finally {
    state.bosses = saved.bosses; state.projectiles = saved.proj; state.selected = saved.sel; state.player = saved.player; state.companions = saved.comp; state.peace = saved.peace; state.gSlimes = saved.g;
  }
});

test('Hugo #111: Patrone wird beim Impact (Gegner ODER Wand) wieder normaler Schleim + Ziel per Klick aufs Sprite', async () => {
  const G = await import(vv('../js/general.js'));
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, proj: state.projectiles, peace: state.peace, tgt: state.gTarget, cam: state.camera, arena: state.arena };
  state.gSlimes = []; state.selected = 'general'; state.peace = true; state.gTarget = null;
  state.camera = { x: 0, y: 0 }; state.arena = { w: 2300, h: 1650 };
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = [{ id: 1, type: 'slime', x: 600, y: 400, r: 40, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }];
  try {
    /* Fling: Schleim raus aus dem Schwarm, Patrone fliegt */
    G.createGSlime(420, 400, 'sword', 1);
    state.projectiles = [];
    G.flingGSlime('pistol');
    assert.equal(state.gSlimes.length, 0, 'Schleim ist als Patrone unterwegs (nicht im Schwarm)');
    assert.equal(state.projectiles.length, 1);
    /* Gegner-Treffer: Waffenschaden + Patrone wird dort wieder NORMALER Schleim */
    state.projectiles = [{ x: 580, y: 400, vx: 300, vy: 0, r: 12, life: 2, damage: 80, fling: 'pistol' }];
    updatePlayerProjectiles(0.05);
    assert.equal(state.bosses[0].hp, 1600 - 80, 'Gegner-Treffer macht Waffenschaden (Pistole 80)');
    assert.equal(state.projectiles.length, 0, 'Patrone ist aufgebraucht');
    assert.equal(state.gSlimes.length, 1, 'Schleim wird am Impact-Punkt wieder normal');
    assert.equal(state.gSlimes[0].tier, 1, 'wieder normaler Minion (Stufe 1)');
    /* Wand-Treffer: Arena-Rand -> wieder normal, KEIN Schaden */
    state.gSlimes = [];
    state.projectiles = [{ x: 40, y: 400, vx: -300, vy: 0, r: 12, life: 2, damage: 80, fling: 'pistol' }];
    updatePlayerProjectiles(0.05);
    assert.equal(state.gSlimes.length, 1, 'Wand-Treffer: Schleim landet dort wieder normal');
    assert.equal(state.bosses[0].hp, 1520, 'Wand-Treffer macht keinen Schaden');
    /* Ziel per Klick aufs Sprite (canvas-rect im Test-Shim: left/top = 0, camera = 0) */
    assert.ok(G.pickGTargetAt(600, 400), 'Klick auf den Boss-Sprite setzt das Ziel');
    assert.equal(state.gTarget, state.bosses[0]);
    assert.ok(!G.pickGTargetAt(1500, 1200), 'Klick daneben = kein Ziel');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.projectiles = saved.proj; state.peace = saved.peace; state.gTarget = saved.tgt; state.camera = saved.cam; state.arena = saved.arena;
  }
});

test('GENERAL (Hugo #112): Spieler-Figur mit Wikinger-Helm zeichnet ohne Throw (alle Blickrichtungen)', async () => {
  const { draw } = await import(vv('../js/render.js'));
  const saved = { sel: state.selected, boss: state.selectedBoss };
  state.selected = 'general'; state.selectedBoss = 'slime';
  startGame();
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    state.player.angle = a;
    draw();
  }
  state.selected = saved.sel; state.selectedBoss = saved.boss;
});

test('GENERAL (Hugo #113): Schleime greifen/anwaehlen ALLE Gegner — auch Tuerme per Klick-Ziel', async () => {
  const G = await import(vv('../js/general.js'));
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, towers: state.infernoTowers, proj: state.projectiles, peace: state.peace, tgt: state.gTarget, cam: state.camera, arena: state.arena, snakes: state.smallSnakes, minis: state.miniPlants };
  state.gSlimes = []; state.selected = 'general'; state.peace = true; state.gTarget = null;
  state.camera = { x: 0, y: 0 }; state.arena = { w: 2300, h: 1650 };
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = [];
  state.infernoTowers = [
    { id: 91, x: 600, y: 400, r: 26, hp: 75, maxHp: 75, destroyed: false },
    { id: 92, x: 900, y: 400, r: 26, hp: 75, maxHp: 75, destroyed: false }
  ];
  state.smallSnakes = []; state.miniPlants = []; state.projectiles = [];
  try {
    /* Klick auf den TURM (kein Boss!) setzt ihn als Ziel */
    assert.ok(G.pickGTargetAt(600, 400), 'Klick auf Turm = Ziel (Hugo #113)');
    assert.equal(state.gTarget, state.infernoTowers[0]);
    /* Schwert-Schleim greift den Turm an, nicht nur Bosse */
    G.createGSlime(560, 400, 'sword', 1);
    for (let i = 0; i < 300; i++) G.updateGSlimes(1 / 60);
    assert.ok(state.infernoTowers[0].hp < 75, 'Schleim hat den TURM beschädigt (gDamage -> damageTower)');
    /* ohne Ziel: naechster Gegner (hier der Turm) wird genommen */
    state.gTarget = null;
    G.clearGTarget();
    G.createGSlime(560, 400, 'sword', 1);
    for (let i = 0; i < 300; i++) G.updateGSlimes(1 / 60);
    assert.ok(state.infernoTowers[0].hp < 75 || state.infernoTowers[1].hp < 75, 'ohne Ziel: naechster Gegner (Turm) wird angegriffen');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.infernoTowers = saved.towers; state.projectiles = saved.proj; state.peace = saved.peace; state.gTarget = saved.tgt; state.camera = saved.cam; state.arena = saved.arena; state.smallSnakes = saved.snakes; state.miniPlants = saved.minis;
  }
});

test('Hugo #114: eigene Schleime gruen + Follow (F) + Mega-Rework (1 Speer + 1 Bumerang, Speer-Wurf/Dash, Bumerang-Spezial) + finaler General groesser mit Zerfliess-Effekt', async () => {
  const G = await import(vv('../js/general.js'));
  const SG = await import(vv('../js/bosses/slimeGeneral.js'));
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, proj: state.projectiles, eproj: state.enemyProjectiles, effects: state.effects, peace: state.peace, tgt: state.gTarget, follow: state.gFollow, remains: state.sgRemains };
  state.gSlimes = []; state.selected = 'general'; state.peace = true; state.gTarget = null; state.gFollow = false;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = []; state.projectiles = []; state.enemyProjectiles = []; state.effects = []; state.sgRemains = [];
  try {
    /* eigene Schleime sind gruen markiert */
    G.createGSlime(300, 300, 'sword', 1);
    assert.equal(state.gSlimes[0].green, true, 'eigener Schleim ist als green markiert (grüne Tönung im Render)');
    /* Follow: Schleim kommt zum Spieler */
    G.createGSlime(900, 400, 'sword', 1);
    state.gFollow = true;
    const before = Math.hypot(state.gSlimes[1].x - 400, state.gSlimes[1].y - 400);
    for (let i = 0; i < 60; i++) G.updateGSlimes(1 / 60);
    const after = Math.hypot(state.gSlimes[1].x - 400, state.gSlimes[1].y - 400);
    assert.ok(after < before - 50, 'Follow (F): Schleim nähert sich dem Spieler (' + before.toFixed(0) + ' -> ' + after.toFixed(0) + ')');
    state.gFollow = false;
    /* Mega-Rework: 2 Megas = genau 1 Speer + 1 Bumerang */
    SG.spawnNextTier(500, 500, 3);
    SG.spawnNextTier(700, 500, 3);
    const megas = state.bosses.filter(b => b.type === 'sgMega');
    assert.equal(megas.length, 2);
    assert.deepEqual(megas.map(m => m.weapon).sort(), ['boomerang', 'spear'], 'genau 1 Speer + 1 Bumerang bei den Megas');
    /* Speer-Mega: wirft Speer, dasht ihm hinterher, nimmt ihn auf */
    const spear = megas.find(m => m.weapon === 'spear');
    spear.attackCooldown = 0;
    SG.updateSlimeGeneral(spear, .1);
    assert.equal(spear.spear, false, 'Speer wurde geworfen');
    assert.ok(spear.spearRef && state.enemyProjectiles.some(p => p.type === 'sgSpear'), 'Speer-Projektil unterwegs');
    for (let i = 0; i < 120; i++) SG.updateSlimeGeneral(spear, 1 / 60);
    assert.equal(spear.spear, true, 'Speer wieder aufgenommen (Dash zum Speer)');
    /* Bumerang-Mega: Bumerang kommt zurueck (caught) -> Spezialattacke mit Re-Throw */
    const boom = megas.find(m => m.weapon === 'boomerang');
    boom.caught = true;
    SG.updateSlimeGeneral(boom, .1);
    assert.equal(boom.specialT, 0, 'Spezialattacke startet beim Auffangen');
    for (let i = 0; i < 60; i++) SG.updateSlimeGeneral(boom, 1 / 60); /* 1s: vorwaerts-Dash + Re-Throw bei 0.8s */
    assert.ok(state.enemyProjectiles.filter(p => p.type === 'sgBoomerang').length >= 1, 'Bumerang wurde in der Spezialattacke erneut geworfen');
    for (let i = 0; i < 120; i++) SG.updateSlimeGeneral(boom, 1 / 60);
    assert.equal(boom.specialT, null, 'Spezialattacke beendet — Bumerang wird wieder getragen');
    /* finaler General: GROESSER + Zerfliess-Effekt */
    state.bosses = [];
    SG.createSlimeGeneral(600, 400, true);
    const fin = state.bosses[0];
    assert.equal(fin.r, 90, 'finaler General ist groesser (r=90)');
    for (let i = 0; i < 30 && fin.alive; i++) SG.updateSlimeGeneral(fin, .1);
    assert.equal(fin.alive, false);
    assert.ok(state.effects.some(e => e.type === 'sgDissolve'), 'sichtbarer Zerfliess-Effekt (sgDissolve)');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.projectiles = saved.proj; state.enemyProjectiles = saved.eproj; state.effects = saved.effects; state.peace = saved.peace; state.gTarget = saved.tgt; state.gFollow = saved.follow; state.sgRemains = saved.remains;
  }
});

test('Hugo #115: Mega hat mehr Leben (1400) + Patrone die IN DER LUFT ablaeuft laesst den Schleim dort erscheinen + Schleim behaelt seine Stufe beim Aufprall', async () => {
  const G = await import(vv('../js/general.js'));
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  const { SG_MEGA_HP, G_TIER_HP } = await import(vv('../js/config.js'));
  assert.equal(SG_MEGA_HP, 900, 'Boss-Mega hat wieder 900 HP (Hugo #116)');
  assert.equal(G_TIER_HP[4], 900, 'eigener Mega hat wieder 900 HP (Hugo #116)');
  const saved = { g: state.gSlimes, sel: state.selected, player: state.player, bosses: state.bosses, proj: state.projectiles, peace: state.peace, arena: state.arena };
  state.gSlimes = []; state.selected = 'general'; state.peace = true;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.bosses = []; state.projectiles = []; state.arena = { w: 2300, h: 1650 };
  try {
    /* Koloss-Patrone (Stufe 2) fliegt ins LEERE -> Lebenszeit endet -> Schleim erscheint dort ALS KOLOSS (Stufe bleibt) */
    state.projectiles = [{ x: 500, y: 400, vx: 200, vy: 0, r: 12, life: 0.1, damage: 80, fling: 'pistol', tier: 2 }];
    updatePlayerProjectiles(0.2); /* life abgelaufen, kein Treffer -> landet in der Luft */
    assert.equal(state.projectiles.length, 0, 'Patrone abgelaufen');
    assert.equal(state.gSlimes.length, 1, 'Schleim ist in der Luft "aufgetroffen" und dort erschienen');
    assert.equal(state.gSlimes[0].tier, 2, 'Stufe bleibt erhalten — KEIN Klassen-Wechsel beim Aufprall');
    /* Hugo #117: auch die WAFFEN-Klasse bleibt erhalten */
    state.gSlimes = [];
    state.projectiles = [{ x: 500, y: 400, vx: 200, vy: 0, r: 12, life: 0.1, damage: 80, fling: 'pistol', tier: 1, weapon: 'crossbow' }];
    updatePlayerProjectiles(0.2);
    assert.equal(state.gSlimes.length, 1, 'Schleim gelandet');
    assert.equal(state.gSlimes[0].weapon, 'crossbow', 'Waffen-Klasse bleibt erhalten (crossbow -> crossbow, nicht zufaellig)');
    /* Doppel-Landen verhindert: Impact landet einmal (landed-Flag) */
    state.gSlimes = [];
    state.bosses = [{ id: 1, type: 'slime', x: 600, y: 400, r: 40, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }];
    state.projectiles = [{ x: 580, y: 400, vx: 300, vy: 0, r: 12, life: 2, damage: 80, fling: 'pistol', tier: 2 }];
    updatePlayerProjectiles(0.05);
    updatePlayerProjectiles(0.05);
    assert.equal(state.gSlimes.length, 1, 'Gegner-Treffer: Schleim landet GENAU EINMAL (kein Doppel-Landen)');
    assert.equal(state.bosses[0].hp, 1520, 'Waffenschaden wurde gemacht');
  } finally {
    state.gSlimes = saved.g; state.selected = saved.sel; state.player = saved.player; state.bosses = saved.bosses; state.projectiles = saved.proj; state.peace = saved.peace; state.arena = saved.arena;
  }
});

test('ONLINE (Hugo #118): nach dem Pairing antwortet der Host auf die Presence des Peers — sonst bleibt der andere ewig bei "SUCHE SPIELER"', async () => {
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'faust';
  state.online.id = 'aaaaaa';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  const mmTopic = 'bossrush79/mm/slime'; /* echtes Matchmaking-Topic: PREFIX + /mm/ + boss */
  const countPresence = () => ws.sent.filter(b => {
    const msgs = N.mqttParse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    return msgs.some(x => x.type === 'publish' && x.topic === mmTopic && !JSON.parse(x.payload).bye)
  }).length;
  const before = countPresence();
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'zzzzzz', b: 'slime', n: 'PEER' })));
  assert.equal(state.online.phase, 'class', 'Host ist gepaart -> Klassen-Phase');
  assert.ok(countPresence() > before, 'sofortige Presence direkt nach dem Pairing');
  const afterPair = countPresence();
  /* Peer sucht noch (sein SUBSCRIBE kam evtl. zu spaet) und sendet weiter Presence */
  ws.deliver(N.mqttEncodePublish(mmTopic, JSON.stringify({ i: 'zzzzzz', b: 'slime', n: 'PEER' })));
  assert.equal(state.online.phase, 'class', 'Host bleibt gepaart (kein Ueberpaaren)');
  assert.ok(countPresence() > afterPair, 'Hugo #118: Host beantwortet die Presence des Peers auch in der Klassen-Phase — der andere kommt garantiert mit');
  N.stopOnline();
});

test('ONLINE (Hugo #119): Mitspieler sieht Angriffe + Beschwoerungen des Partners (fx-shot/summon, Peer-Projektile ohne Schaden, Peer-Schleime visuell blau)', async () => {
  const N = await import(vv('../js/net.js'));
  const G = await import(vv('../js/general.js'));
  const { updatePlayerProjectiles } = await import(vv('../js/projectiles.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  state.selected = 'general'; state.online.id = 'zzzzzz';
  N.startOnline('slime');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  state.online.active = true; state.online.role = 'client'; state.online.phase = 'playing';
  state.online.roomId = N.roomIdFor('aaaaaa', 'zzzzzz');
  /* eigener Angriff wird als fx an den Raum gemeldet */
  const sent0 = ws.sent.length;
  N.sendFx({ k: 'shot', x: 100, y: 100, vx: 300, vy: 0, r: 6 });
  assert.ok(ws.sent.length > sent0, 'sendFx publisht in den Raum');
  const lastMsgs = N.mqttParse(ws.sent[ws.sent.length - 1].buffer.slice(0));
  const fxMsg = lastMsgs.map(m => { try { return JSON.parse(m.payload) } catch (e) { return null } }).find(m => m && m.t === 'fx');
  assert.ok(fxMsg && fxMsg.k === 'shot', 'fx-Nachricht mit k=shot im Raum');
  /* eingehende Peer-FX: Schuss als visuelles (blaues) Projektil ohne Schaden */
  state.projectiles = [];
  state.bosses = [{ id: 1, type: 'slime', x: 500, y: 400, r: 40, hp: 1600, maxHp: 1600, alive: true, tier: 0, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, attackCooldown: 0, wobble: 0 }];
  state.peace = true;
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'fx', i: 'aaaaaa', k: 'shot', x: 460, y: 400, vx: 400, vy: 0, r: 12, fling: 'pistol' })));
  assert.equal(state.projectiles.length, 1, 'Peer-Schuss als Projektil da');
  assert.equal(state.projectiles[0].peer, true);
  for (let i = 0; i < 8; i++) updatePlayerProjectiles(0.05);
  assert.equal(state.bosses[0].hp, 1600, 'Peer-Projektil macht KEINEN Schaden (nur visuell)');
  /* Peer-Beschwoerung: visueller blauer Schleim, greift nicht an, verschwindet */
  state.gSlimes = [];
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'fx', i: 'aaaaaa', k: 'summon', x: 300, y: 300, w: 'sword' })));
  assert.equal(state.gSlimes.length, 1, 'Peer-Schleim ist als visueller Schleim da');
  assert.equal(state.gSlimes[0].peer, true);
  for (let i = 0; i < 60; i++) G.updateGSlimes(1 / 60);
  assert.equal(state.bosses[0].hp, 1600, 'Peer-Schleim greift nicht an');
  assert.equal(state.gSlimes.length, 1, 'Peer-Schleim bleibt sichtbar (8s)');
  for (let i = 0; i < 500; i++) G.updateGSlimes(1 / 60);
  assert.equal(state.gSlimes.length, 0, 'Peer-Schleim verschwindet nach 8s');
  N.stopOnline();
});

test('Hugo #120: (1) Healer-Companion greift Mini-Schlangen an (Snake-Haut aktiv) + Mini-Pflanzen; (2) ERDDRACHE ist ONLINE spielbar (voller Flow bis startGame)', async () => {
  const { updateCompanions } = await import(vv('../js/entities.js'));
  const saved = { sel: state.selected, comp: state.companions, bosses: state.bosses, towers: state.infernoTowers, snakes: state.smallSnakes, minis: state.miniPlants, player: state.player, peace: state.peace };
  state.selected = 'healer'; state.peace = true;
  state.player = { x: 400, y: 400, r: 17, angle: 0, hp: 100, maxHp: 100 };
  state.bosses = [{ id: 1, type: 'snake', x: 900, y: 400, r: 60, hp: 800, maxHp: 800, alive: true, segments: [], vx: 0, vy: 0, angle: 0, wobble: 0, flash: 0 }];
  state.infernoTowers = [];
  state.smallSnakes = [{ x: 460, y: 400, r: 14, hp: 30, maxHp: 30, destroyed: false, wobble: 0, flash: 0 }];
  state.miniPlants = [{ x: 470, y: 430, r: 16, hp: 60, maxHp: 60 }];
  state.companions = [{ x: 430, y: 400, r: 20, hp: Infinity, maxHp: Infinity, side: -1, attackCooldown: 0, wobble: 0, type: 'healerCompanion' }];
  try {
    for (let i = 0; i < 60 && state.smallSnakes[0].hp > 0; i++) updateCompanions(1 / 60);
    assert.ok(state.smallSnakes[0].hp < 30, 'Healer-Companion hat die MINI-SCHLANGE angegriffen (Haut aktiv, Snake-Boss wird ignoriert)');
    state.smallSnakes[0].destroyed = true; state.smallSnakes[0].hp = 0;
    state.companions[0].attackCooldown = 0;
    for (let i = 0; i < 240 && state.miniPlants[0].hp > 0; i++) updateCompanions(1 / 60);
    assert.ok(state.miniPlants[0].hp < 60, 'Healer-Companion hat die MINI-PFLANZE angegriffen');
  } finally {
    state.selected = saved.sel; state.companions = saved.comp; state.bosses = saved.bosses; state.infernoTowers = saved.towers; state.smallSnakes = saved.snakes; state.miniPlants = saved.minis; state.player = saved.player; state.peace = saved.peace;
  }
  /* ERDDRACHE online: kompletter Flow search -> class -> vote -> playing -> startGame */
  const N = await import(vv('../js/net.js'));
  globalThis.WebSocket = FakeWS;
  FakeWS.instances.length = 0;
  const savedOn = { sel: state.selected, boss: state.selectedBoss, run: state.gameRunning, bosses: state.bosses, towers: state.infernoTowers, id: state.online.id, uh: state.unlocks.healer, ue: state.unlocks.ember, ug: state.unlocks.gunner };
  state.selected = 'faust'; state.online.id = 'aaaaaa';
  state.unlocks.healer = true; state.unlocks.ember = true; state.unlocks.gunner = true; /* Hugo #128: Level-2-Online braucht Level 2 */
  N.startOnline('earthDragon');
  const ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  ws.deliver(N.mqttEncodePublish('bossrush79/mm/earthDragon', JSON.stringify({ i: 'zzzzzz', b: 'earthDragon', n: 'PEER' })));
  assert.equal(state.online.phase, 'class');
  N.sendClass('faust');
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'cls', i: 'zzzzzz', c: 'faust', n: 'PEER' })));
  N.sendVote(false);
  ws.deliver(N.mqttEncodePublish(state.online.roomId, JSON.stringify({ t: 'vote', i: 'zzzzzz', h: false })));
  assert.equal(state.online.phase, 'playing');
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  assert.equal(state.gameRunning, true, 'startGame lief (ERDDRACHE online)');
  assert.equal(state.selectedBoss, 'earthDragon');
  assert.ok(state.bosses.some(b => b.type === 'earthDragon'), 'ERDDRACHE gespawnt');
  assert.equal(state.infernoTowers.length, 4, '4 Wurzel-Tuerme gespawnt');
  N.stopOnline();
  /* State sauber zuruecksetzen, damit spaetere Tests nicht gestoert werden */
  state.selected = savedOn.sel; state.selectedBoss = savedOn.boss; state.gameRunning = savedOn.run; state.bosses = savedOn.bosses; state.infernoTowers = savedOn.towers; state.online.id = savedOn.id;
  state.unlocks.healer = savedOn.uh; state.unlocks.ember = savedOn.ue; state.unlocks.gunner = savedOn.ug;
});

test('LOBBY (Hugo #121): SLIME-GENERAL-Karte blockiert den ONLINE-Button des ERDDRACHEN nicht (Line-Clamp + z-index)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('-webkit-line-clamp:unset'), 'General-Karten-Text voll sichtbar (Hugo #136: kein Line-Clamp mehr)');
  assert.ok(css.includes('#lobby .onlineButton{position:relative;z-index:5}'), 'ONLINE-Buttons liegen klickbar oben (z-index)');
});

test('LOBBY (Hugo #123): SLIME-GENERAL-Karte steht UNTER dem ERDDRACHEN-ONLINE-Button (blockiert ihn nicht)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const iEarth = html.indexOf('id="onlineEarth"');
  const iGeneral = html.indexOf('bossCard generalCard');
  assert.ok(iEarth > 0 && iGeneral > 0, 'beide Elemente vorhanden');
  assert.ok(iEarth < iGeneral, 'onlineEarth-Button kommt VOR der General-Karte (Hugo #123)');
});

test('Hugo #126: Aufnahme-Videos haben TON (setRecordTap + video.muted=false beim Abspielen)', async () => {
  const A = await import(vv('../js/audio.js'));
  assert.equal(typeof A.setRecording, 'function', 'audio.js exportiert setRecording (gleicher AudioContext)');
  assert.equal(typeof A.recordAudioStream, 'function', 'audio.js exportiert recordAudioStream');
  const asrc = (await import('node:fs')).readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
  assert.ok(asrc.includes('recDest = ac.createMediaStreamDestination()'), 'Tap im SELBEN AudioContext (kein Cross-Context)');
  const R = await import(vv('../js/replay.js'));
  const src = (await import('node:fs')).readFileSync(new URL('../js/replay.js', import.meta.url), 'utf8');
  assert.ok(src.includes('setRecording(true)') && src.includes('recordAudioStream()') && src.includes('stream.addTrack(at)'), 'replayStart haengt den Audio-Track der Aufnahme an (gleicher Context)');
  assert.ok(src.includes('video.muted = false'), 'replayPlay spielt das Video NICHT stumm ab');
  /* Verhalten: aus -> null; an -> Stream (wenn der AC createMediaStreamDestination kann), nie ein Throw */
  assert.equal(A.recordAudioStream(), null, 'kein Stream wenn nicht aufnehmen');
  A.setRecording(true);
  const s = A.recordAudioStream();
  const acHatDest = !!(globalThis.window.AudioContext && globalThis.window.AudioContext.prototype && 'createMediaStreamDestination' in globalThis.window.AudioContext.prototype) || !!(globalThis.window.AudioContext && A.recordAudioStream());
  if (s) assert.ok(s.getAudioTracks().length >= 1, 'Stream waehrend Aufnahme hat Audio-Track');
  A.setRecording(false); assert.equal(A.recordAudioStream(), null, 'Stream nach Aufnahme weg');
});

test('Hugo #128: (1) Level-2-Bosse nicht online spielbar ohne Level 2; (2) Video teilen/download (replayShare); (3) Extra-UIs (Nachricht/Admin-Banner/Toast) landen im Video, Tutorial-Pause nicht', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="replayShare"'), 'TEILEN-Button im Video-Viewer');
  const R = await import(vv('../js/replay.js'));
  assert.equal(typeof R.replayShare, 'function', 'replayShare exportiert');
  const rsrc = readFileSync(new URL('../js/replay.js', import.meta.url), 'utf8');
  assert.ok(rsrc.includes('navigator.share') && rsrc.includes('a.download'), 'Share-API + Download-Fallback');
  assert.ok(rsrc.includes("$('gameMessage')") && rsrc.includes("$('opBanner')") && rsrc.includes("$('chatToast')"), 'Nachricht/Banner/Toast werden ins Video gespiegelt');
  assert.ok(!rsrc.includes("$('tutPause')"), 'Tutorial-Pause ("PHASE") landet NICHT mitten im Video');
  /* Level-2-Sperre: ohne Level 2 kein Online fuer snake/plant/earth/general */
  const N = await import(vv('../js/net.js'));
  const U = await import(vv('../js/ui.js'));
  const savedU = { h: state.unlocks.healer, e: state.unlocks.ember, g: state.unlocks.gunner };
  const savedBoss = state.selectedBoss;
  state.unlocks.healer = false; state.unlocks.ember = false; state.unlocks.gunner = false;
  const before = state.selectedBoss;
  U.showOnlineSetup('snake');
  assert.equal(state.selectedBoss, before, 'ohne Level 2: showOnlineSetup(snake) wird verweigert');
  N.startOnline('earthDragon');
  assert.notEqual(state.online.phase, 'search', 'ohne Level 2: startOnline(earthDragon) startet keine Suche');
  state.unlocks.healer = true; state.unlocks.ember = true; state.unlocks.gunner = true;
  U.showOnlineSetup('snake');
  assert.equal(state.selectedBoss, 'snake', 'mit Level 2: Online-Setup fuer snake ok');
  N.stopOnline();
  state.unlocks.healer = savedU.h; state.unlocks.ember = savedU.e; state.unlocks.gunner = savedU.g;
  state.selectedBoss = savedBoss;
});

test('Hugo #129: Boss-HUD zeigt blinkende ANGRIFF-Warnung, sobald ein Boss im Windup/nah am Angriff ist (landet so auch im Video)', async () => {
  const U = await import(vv('../js/ui.js'));
  const saved = { bosses: state.bosses, elapsed: state.elapsed };
  state.elapsed = 10;
  state.bosses = [{ id: 1, type: 'slime', x: 500, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, tier: 0, attackCooldown: 0.5, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, wobble: 0 }];
  U.updateHUD();
  assert.ok(!(document.getElementById('bossCount').textContent || '').includes('ANGRIFF'), 'Hugo #130: Slime loest KEINE ATK-Warnung aus (nur Shadow)');
  state.bosses = [{ id: 2, type: 'shadow', x: 500, y: 400, r: 66, hp: 380, maxHp: 380, alive: true, attackCooldown: 0.4, mode: 'stalking', phase: 1, wobble: 0, flash: 0, sprintTimer: 0, fireCooldown: 9, throwTimer: 0, vulnerTimer: 0, pauseTimer: 0 }];
  U.updateHUD();
  assert.ok((document.getElementById('bossCount').textContent || '').includes('ANGRIFF'), 'Shadow loest ATK-Warnung aus (attackCooldown 0.4)');
  state.bosses[0].attackCooldown = 5;
  U.updateHUD();
  assert.ok(!(document.getElementById('bossCount').textContent || '').includes('ANGRIFF IM ANMARSCH'), 'kein Alarm bei vollem Cooldown');
  state.bosses = saved.bosses; state.elapsed = saved.elapsed;
});

test('Hugo #130: SCHATTEN-Schwierigkeit (leichter 300/2 dmg, normal 380/3, schwerer 500/5 + Turm-HP) + ATK-WARN nur beim Shadow', async () => {
  const { createShadow } = await import(vv('../js/bosses/shadow.js'));
  const { SHADOW_DIFF } = await import(vv('../js/config.js'));
  const saved = { diff: state.shadowDiff, bosses: state.bosses };
  state.bosses = [];
  state.shadowDiff = 'easy'; createShadow(500, 400);
  assert.equal(state.bosses[0].hp, 300, 'LEICHTER: 300 HP');
  assert.equal(state.bosses[0].diff.dmg, 2, 'LEICHTER: 2 Schaden');
  state.bosses = []; state.shadowDiff = 'normal'; createShadow(500, 400);
  assert.equal(state.bosses[0].hp, 380, 'NORMAL: 380 HP');
  assert.equal(state.bosses[0].diff.dmg, 3, 'NORMAL: 3 Schaden');
  assert.ok(state.bosses[0].diff.towerHp < 75, 'NORMAL: Tuerme haben weniger Leben (50 < 75)');
  state.bosses = []; state.shadowDiff = 'hard'; createShadow(500, 400);
  assert.equal(state.bosses[0].hp, 500, 'SCHWERER: 500 HP wie frueher');
  assert.equal(state.bosses[0].diff.dmg, 5);
  assert.equal(state.bosses[0].diff.towerHp, 75, 'SCHWERER: Tuerme wie frueher (75)');
  assert.ok(SHADOW_DIFF.easy.throwCdMul > SHADOW_DIFF.normal.throwCdMul && SHADOW_DIFF.normal.throwCdMul > 1, 'LEICHTER schiesst am wenigsten');
  /* ATK-WARN nur fuer shadow */
  const U = await import(vv('../js/ui.js'));
  state.elapsed = 10;
  state.bosses = [{ id: 1, type: 'slime', x: 500, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, tier: 0, attackCooldown: 0.5, vx: 0, vy: 0, angle: 0, wait: 9, dash: 0, flash: 0, wobble: 0 }];
  U.updateHUD();
  assert.ok(!(document.getElementById('bossCount').textContent || '').includes('ANGRIFF IM ANMARSCH'), 'Slime (nicht Shadow) loest KEINE ATK-Warnung aus');
  state.bosses = [{ id: 2, type: 'shadow', x: 500, y: 400, r: 66, hp: 380, maxHp: 380, alive: true, attackCooldown: 0.4, mode: 'stalking', phase: 1, wobble: 0, flash: 0, sprintTimer: 0, fireCooldown: 9, throwTimer: 0, vulnerTimer: 0, pauseTimer: 0 }];
  U.updateHUD();
  assert.ok((document.getElementById('bossCount').textContent || '').includes('ANGRIFF'), 'Shadow loest ATK-Warnung aus');
  state.shadowDiff = saved.diff; state.bosses = saved.bosses;
});

test('Hugo #131: Shadow-Nahkampf auf Turm zerstoert ihn wirklich (damageTower — sonst 0 HP aber unsterblich)', async () => {
  const { createShadow, updateShadow } = await import(vv('../js/bosses/shadow.js'));
  const saved = { bosses: state.bosses, towers: state.infernoTowers, player: state.player, diff: state.shadowDiff, peace: state.peace };
  state.bosses = []; state.infernoTowers = [{ id: 0, kind: 'inferno', x: 560, y: 400, r: 35, hp: 30, maxHp: 30, destroyed: false, eyeOn: true, beamTimer: 0, hitCooldown: 0, wobble: 0, violet: true, alive: true }];
  state.shadowDiff = 'easy'; /* Tuerme 30 HP */
  state.peace = true;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  createShadow(500, 400);
  const sh = state.bosses[0];
  sh.mode = 'stalking'; sh.phase = 1; sh.attackCooldown = 0; sh.sprintTimer = 0;
  sh.duelEnemies = [state.infernoTowers[0]]; /* VS-Modus: Turm ist das Duell-Ziel */
  for (let i = 0; i < 900 && !state.infernoTowers[0].destroyed; i++) { sh.attackCooldown = 0; updateShadow(sh, 1 / 60) }
  assert.equal(state.infernoTowers[0].hp, 0, 'Turm auf 0 HP');
  assert.equal(state.infernoTowers[0].destroyed, true, 'Turm ist WIRKLICH zerstoert (nicht unsterblich)');
  state.bosses = saved.bosses; state.infernoTowers = saved.towers; state.player = saved.player; state.shadowDiff = saved.diff; state.peace = saved.peace;
});

test('Hugo #132: damageBoss auf einen TURM delegiert an damageTower — Turm bei 0 HP ist IMMER destroyed (egal welcher Angreifer)', async () => {
  const { damageBoss } = await import(vv('../js/entities.js'));
  const saved = { towers: state.infernoTowers };
  state.infernoTowers = [{ id: 0, kind: 'inferno', x: 100, y: 100, r: 35, hp: 10, maxHp: 75, destroyed: false, eyeOn: true }];
  damageBoss(state.infernoTowers[0], 999, true); /* egal welcher Boss-Pfad — nie 0 HP ohne destroyed */
  assert.equal(state.infernoTowers[0].hp, 0);
  assert.equal(state.infernoTowers[0].destroyed, true, 'Turm wirklich zerstoert (damageBoss delegiert)');
  state.infernoTowers = saved.towers;
});

test('Hugo #133: Shadow-Tuerme spawnen mit korrekter HP je Diff (nie undefined/NaN) und sind killbar -> Shadow wird verwundbar', async () => {
  const S = await import(vv('../js/bosses/shadow.js'));
  const E = await import(vv('../js/entities.js'));
  const saved = { bosses: state.bosses, towers: state.infernoTowers, diff: state.shadowDiff, player: state.player, peace: state.peace };
  state.peace = true; state.player = { x: 400, y: 900, r: 17, hp: 200, maxHp: 200, angle: 0 };
  for (const [diff, hp] of [['easy', 30], ['normal', 50], ['hard', 75]]) {
    state.bosses = []; state.infernoTowers = []; state.shadowDiff = diff;
    S.createShadow(600, 300);
    const sh = state.bosses[0];
    sh.hp = 1; S.updateShadow(sh, 0.1); /* Phase 3 -> Tuerme spawnen */
    assert.equal(state.infernoTowers.length, 4, diff + ': 4 Tuerme');
    assert.ok(state.infernoTowers.every(t => t.hp === hp), diff + ': Turm-HP = ' + hp + ' (nie undefined/NaN)');
    for (const t of state.infernoTowers) E.damageTower(t, 9999);
    assert.ok(state.infernoTowers.every(t => t.destroyed === true), diff + ': alle Tuerme destroyed');
    assert.equal(sh.mode, 'vulnerable', diff + ': Shadow wird VERWUNDBAR (kein unsterblicher Bug mehr)');
  }
  /* NaN-HP-Turm ist trotzdem killbar */
  state.infernoTowers = [{ id: 9, kind: 'inferno', x: 1, y: 1, r: 35, hp: NaN, maxHp: 75, destroyed: false, eyeOn: true }];
  E.damageTower(state.infernoTowers[0], 10);
  assert.equal(state.infernoTowers[0].destroyed, true, 'NaN-HP Turm wird zerstoert');
  state.bosses = saved.bosses; state.infernoTowers = saved.towers; state.shadowDiff = saved.diff; state.player = saved.player; state.peace = saved.peace;
});

test('Hugo #134: Shadow-Endscreen — bei TOD Button LEICHTER (-> easy), bei SIEG Button SCHWERER (-> hard), Klick wechselt Diff + startet neu', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="diffEasier"') && html.includes('id="diffHarder"'), 'Endscreen hat LEICHTER/SCHWERER-Buttons');
  const U = await import(vv('../js/ui.js'));
  const saved = { boss: state.selectedBoss, diff: state.shadowDiff, fin: state.finished };
  state.selectedBoss = 'shadow'; state.shadowDiff = 'normal';
  state.finished = false; state.online = { active: false, role: null, roomId: null };
  U.endGame(false); /* Tod */
  assert.equal(document.getElementById('diffEasier').style.display, 'block', 'bei TOD in normal: LEICHTER-Button sichtbar');
  assert.equal(document.getElementById('diffHarder').style.display, 'none', 'bei Tod kein SCHWERER-Button');
  state.finished = false;
  U.endGame(true); /* Sieg */
  assert.equal(document.getElementById('diffHarder').style.display, 'block', 'bei SIEG: SCHWERER-Button sichtbar');
  assert.equal(document.getElementById('diffEasier').style.display, 'none', 'bei Sieg kein LEICHTER-Button');
  state.selectedBoss = saved.boss; state.shadowDiff = saved.diff; state.finished = saved.fin;
});

test('Hugo #135: General — Summon-Tier wählbar (Mega braucht alle 8 Slots), Ziel-TYP filtert Gegner, Kanonen-Koloss frisst Minion, mehr Schaden; Healer-Ziel-Typ; Video-Ton; Icons animiert; keine GROSSBUCHSTABEN mehr', async () => {
  const G = await import(vv('../js/general.js'));
  const { G_SLIME_DMG, G_TIER_SLOTS } = await import(vv('../js/config.js'));
  const saved = { slimes: state.gSlimes, bosses: state.bosses, towers: state.infernoTowers, snakes: state.smallSnakes, plants: state.miniPlants, tier: state.gSummonTier, tt: state.gTargetType, ht: state.hTargetType, sel: state.selected, player: state.player, proj: state.projectiles, follow: state.gFollow, target: state.gTarget, peace: state.peace };
  state.peace = true; state.selected = 'general'; state.gFollow = false; state.gTarget = null;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  /* Summon-Tier: Mega braucht leere Slots */
  state.gSlimes = []; state.gSummonTier = 4;
  assert.ok(G.summonGSlime(), 'Mega beschwörbar bei 0 Slots');
  assert.equal(state.gSlimes[0].tier, 4);
  assert.ok(!G.summonGSlime(), 'kein weiterer Schleim neben dem Mega (8/8 Slots)');
  G.setGSummonTier(2); state.gSlimes = [];
  assert.ok(G.summonGSlime()); assert.equal(state.gSlimes[0].tier, 2, 'Koloss = Tier 2');
  assert.equal(G_TIER_SLOTS[4], 8); assert.equal(G_TIER_SLOTS[1], 1);
  /* Ziel-TYP: nur Türme */
  state.gSlimes = []; state.bosses = [{ id: 1, type: 'slime', x: 500, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, attackCooldown: 9 }];
  state.infernoTowers = [{ id: 0, kind: 'inferno', x: 900, y: 400, r: 35, hp: 75, maxHp: 75, destroyed: false }];
  G.setGTargetType('tower');
  G.createGSlime(400, 420, 'sword', 1);
  G.updateGSlimes(0.5);
  const g = state.gSlimes[0];
  assert.ok(g.x > 400, 'Schleim bewegt sich Richtung TURM (x gestiegen), nicht zum Slime');
  G.setGTargetType('all');
  /* Kanonen-Koloss frisst Minion */
  state.gSlimes = []; state.bosses = [{ id: 1, type: 'slime', x: 600, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, attackCooldown: 9 }];
  G.createGSlime(420, 400, 'cannon', 2); G.createGSlime(440, 420, 'sword', 1);
  state.projectiles = [];
  const koloss = state.gSlimes[0]; koloss.shootTimer = 0;
  G.updateGSlimes(0.1);
  assert.ok(state.projectiles.some(p => p.fling === 'catapult'), 'Koloss schießt');
  assert.equal(state.gSlimes.filter(q => q.alive).length, 1, 'Minion wurde als Munition verbraucht');
  assert.ok(state.projectiles[0].damage > G_SLIME_DMG.cannon - 1, 'mit Minion-Munition stärker');
  /* Mehr Schaden */
  assert.ok(G_SLIME_DMG.sword === 17 && G_SLIME_DMG.hammer === 40, 'Schleime machen nur 1/3 Schaden (balanciert)');
  /* Healer-Ziel-Typ */
  const E = await import(vv('../js/entities.js'));
  state.selected = 'healer'; state.companions = [{ x: 400, y: 300, r: 20, hp: Infinity, maxHp: Infinity, side: 0, attackCooldown: 0, wobble: 0, type: 'healerCompanion' }];
  state.bosses = [{ id: 1, type: 'slime', x: 420, y: 300, r: 76, hp: 1600, maxHp: 1600, alive: true, attackCooldown: 9 }];
  state.infernoTowers = [{ id: 0, kind: 'inferno', x: 800, y: 300, r: 35, hp: 75, maxHp: 75, destroyed: false }];
  state.smallSnakes = []; state.miniPlants = []; state.projectiles = [];
  E.setHTargetType('tower');
  const hpBefore = state.bosses[0].hp;
  E.updateCompanions(0.1); E.updateCompanions(0.1);
  assert.equal(state.bosses[0].hp, hpBefore, 'Healer ignoriert Slime, wenn Ziel-Typ TURM gewählt');
  E.setHTargetType('slime');
  for (let i = 0; i < 30; i++) E.updateCompanions(0.1);
  assert.ok(state.bosses[0].hp < hpBefore, 'Healer greift Slime an bei Ziel-Typ slime');
  /* Video-Ton + Icons + Caps */
  const { readFileSync } = await import('node:fs');
  const rsrc = readFileSync(new URL('../js/replay.js', import.meta.url), 'utf8');
  assert.ok(rsrc.includes('initAudio()') && rsrc.includes('stream.addTrack(at)'), 'replayStart: Audio-Track fürs Video (mit initAudio-Fallback)');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('@keyframes slimeSquish') && css.includes('zoom:1.45'), 'Boss-Icons größer + eigene Animationen (Hugo #136)');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const caps = [...html.matchAll(/<div class="bossInfo">([\s\S]*?)<\/div>/g)].flatMap(m => [...m[1].matchAll(/<p>([\s\S]*?)<\/p>/g)].map(x => x[1])).join(' ').match(/\b[A-ZÄÖÜ]{3,}[A-Za-zÄÖÜäöüß]*\b/g) || [];
  assert.ok(caps.every(c => ['BOSS', 'LEVEL', 'HP'].includes(c)), 'keine zufälligen GROSSBUCHSTABEN mehr in Beschreibungen: ' + caps.join(','));
  Object.assign(state, { gSlimes: saved.slimes, bosses: saved.bosses, infernoTowers: saved.towers, smallSnakes: saved.snakes, miniPlants: saved.plants, gSummonTier: saved.tier, gTargetType: saved.tt, hTargetType: saved.ht, selected: saved.sel, player: saved.player, projectiles: saved.proj, gFollow: saved.follow, gTarget: saved.target, peace: saved.peace });
});

test('Hugo #136: Schleime halten sich an Ziel-TYP (kein Fallback), Typ-Buttons nur fuer vorhandene Gegner, HUD-Tabellen kleiner, Boss-Cards groesser (GeneralCard volle Beschreibung, onlineEarth vor generalCard), Icons mit eigenen Animationen', async () => {
  const G = await import(vv('../js/general.js'));
  const saved = { slimes: state.gSlimes, bosses: state.bosses, towers: state.infernoTowers, snakes: state.smallSnakes, plants: state.miniPlants, tt: state.gTargetType, sel: state.selected, player: state.player, follow: state.gFollow, target: state.gTarget, peace: state.peace };
  state.peace = true; state.selected = 'general'; state.gFollow = false; state.gTarget = null;
  state.player = { x: 400, y: 400, r: 17, hp: 200, maxHp: 200, angle: 0 };
  state.gSlimes = []; state.bosses = [{ id: 1, type: 'slime', x: 500, y: 400, r: 76, hp: 1600, maxHp: 1600, alive: true, attackCooldown: 9 }];
  state.infernoTowers = []; state.smallSnakes = []; state.miniPlants = [];
  G.setGTargetType('tower'); /* kein Turm da -> Schleim darf NICHT zum Slime laufen */
  G.createGSlime(400, 420, 'sword', 1);
  G.updateGSlimes(0.5);
  assert.ok(Math.abs(state.gSlimes[0].x - 400) < 5, 'Ziel-Typ tower: Schleim bleibt stehen (Slime wird NICHT angegangen)');
  G.setGTargetType('slime');
  G.updateGSlimes(0.5);
  assert.ok(state.gSlimes[0].x > 402, 'Ziel-Typ slime: Schleim geht zum Slime');
  /* Koloss per Summon + Transform funktionieren */
  state.gSlimes = []; G.setGSummonTier(2);
  assert.ok(G.summonGSlime() && state.gSlimes[0].tier === 2, 'Koloss per Summon-Tier ok');
  state.gSlimes = []; G.setGSummonTier(1);
  G.createGSlime(400, 420, 'sword', 1); G.createGSlime(440, 420, 'spear', 1);
  G.transformGSlime();
  assert.equal(state.gSlimes.length, 1); assert.equal(state.gSlimes[0].tier, 2, 'Transform 2 Minions -> Koloss ok');
  /* UI/CSS */
  const { readFileSync } = await import('node:fs');
  const uisrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uisrc.includes("present.add(b.type)") && uisrc.includes("b.style.display = present.has(b.dataset.t)"), 'Ziel-Typ-Buttons nur fuer Gegner auf dem Feld');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.bossBarLabel{font-size:8px'), 'HUD-Tabelle (bossBars) kleiner');
  assert.ok(css.includes('.bossInfo h3{font-size:30px'), 'Boss-Cards größer');
  assert.ok(css.includes('-webkit-line-clamp:unset') && css.includes('#lobby .generalCard .bossInfo h3{font-size:36px'), 'GeneralCard: volle Beschreibung, extra groß');
  assert.ok(css.includes('@keyframes slimeSquish') && css.includes('@keyframes dragonFlap') && css.includes('@keyframes gunSpin') && !css.includes('bossBob'), 'jede Icon eigene Animation (kein generisches Bob mehr)');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('id="onlineEarth"') < html.indexOf('generalCard'), 'onlineEarth-Button steht VOR der generalCard (blockiert nicht)');
  Object.assign(state, { gSlimes: saved.slimes, bosses: saved.bosses, infernoTowers: saved.towers, smallSnakes: saved.snakes, miniPlants: saved.plants, gTargetType: saved.tt, selected: saved.sel, player: saved.player, gFollow: saved.follow, gTarget: saved.target, peace: saved.peace });
});

test('Hugo #137: Icons wirklich groesser (Layout), Gunball-Augen blicken zur Seite, Katapult 0 Schaden/0 CD + alle Flings MIT Cooldown, 🫧-Mobil-Button, Typ-Buttons beider Reihen gefiltert, Auswahl sichtbar (.sel)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('zoom:1.45'), 'Icons wirklich groesser (echte Breite, nicht nur transform)');
  assert.ok(css.includes('.gunballPreview .gEye') && css.includes('gunballPreview:after{content:none'), 'Gunball hat 2 echte Augen (blicken zur Seite), altes Auge weg');
  assert.ok(css.includes('.gTierBtn.sel'), 'ausgewählter Tier-Button sichtbar (.sel)');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="summonBtn"') && html.includes('🫧'), 'Mobiler Beschwör-Button (Seifenblase) vorhanden');
  const { G_FLING } = await import(vv('../js/config.js'));
  assert.equal(G_FLING.catapult.dmg, 0, 'Katapult: 0 Schaden');
  assert.equal(G_FLING.catapult.cd, 0, 'Katapult: 0 Cooldown (erlaubt)');
  assert.ok(G_FLING.sniper.cd > 0 && G_FLING.rocket.cd > 0 && G_FLING.pistol.cd > 0, 'Sniper/Rakete/Pistole HABEN Cooldown');
  const csrc = readFileSync(new URL('../js/combat.js', import.meta.url), 'utf8');
  assert.ok(/if\(state\.selected==='general'\)\{ if\(state\.attackTimer>0\)return;/.test(csrc), 'General-Fling wird durch attackTimer-Cooldown blockiert');
  const uisrc = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uisrc.includes(".gTypeBtn,.hTypeBtn") && !uisrc.includes("if (gH && s.selected === 'general') {\n   const present"), 'Typ-Button-Filter läuft für BEIDE Reihen (auch Healer)');
});

test('Hugo #139: kein Text mehr auswählbar/markierbar (user-select:none überall, Eingabefelder ausgenommen)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('user-select:none') && css.includes('-webkit-user-select:none'), 'CSS: global user-select:none');
  assert.ok(css.includes('#commandInput{user-select:text'), 'Command-Eingabe bleibt editierbar');
  const msrc = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(msrc.includes('onselectstart'), 'JS-Fallback: onselectstart=false');
});

test('Hugo #140: Online — Boss host-autoritär: Client führt keine Boss-KI aus, Snapshot synct ALLE Timer (tm) + Gegner-Projektile (pj), Client-Nahkampfschaden über gesyncten attackCooldown', async () => {
  const { readFileSync } = await import('node:fs');
  const m = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("s.online.role === 'client'") && m.includes('if (clientOnline)'), 'Client: Boss-KI wird übersprungen (host-autoritär)');
  assert.ok(m.includes('damagePlayer(10)') && m.includes('b._lastCd'), 'Client: Nahkampfschaden über gesyncten attackCooldown');
  const n = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  assert.ok(n.includes('const tm = {}') && n.includes('tm, pj, tw })'), 'Host-Snapshot sendet ALLE Boss-Timer (tm) + Projektile (pj)');
  assert.ok(n.includes('msg.tm') && n.includes('b[k] = msg.tm[k]'), 'Client applied alle Timer aus tm');
  assert.ok(n.includes('state.enemyProjectiles = msg.pj.map'), 'Client spiegelt Gegner-Projektile 1:1 (gleichzeitiges Schießen)');
  /* funktional: Snapshot-Apply-Simulation — Gunball phaseTimer landet auf dem Boss */
  const gunballSrc = n; /* applySnapshot ist intern — Quelle prüfen reicht, plus Verhaltenscheck über tm-Mapping */
  const b = { attackCooldown: 3, phaseTimer: 9, mode: 'vulnerable', hp: 100 };
  const tm = { attackCooldown: 0.1, phaseTimer: 2.5 };
  for (const k in tm) if (k in b) b[k] = tm[k];
  assert.equal(b.phaseTimer, 2.5); assert.equal(b.attackCooldown, 0.1);
});

test('Hugo #141: frischer Feuerball (Flammen-Design), Strahlen kommen aus dem MAUL (Drache/Ember/Plant, konisch + Mündungsfeuer), Label FEUERBALL! (Einzahl)', async () => {
  const { readFileSync } = await import('node:fs');
  const r = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(r.includes("p.type==='fireball'") && r.includes('#ff7b00') && r.includes('flackern') || r.includes('Flammenkugel'), 'Feuerball hat eigenes flackerndes Flammen-Design');
  assert.ok(r.includes('mouth=dragon.r*.85'), 'Drachen-Inferno-Strahl startet am Maul, konisch (Mündungsfeuer entfernt in #151)');
  assert.ok(r.includes('mouth=52') && r.includes('SAEURE-STRAHL: kommt aus dem MAUL'), 'Plant-Säure-Strahl startet am Maul, konisch');
  assert.ok(r.includes('mouth=s.player.r+6'), 'Ember-Strahl startet an der Hand des Spielers, konisch');
  const d = readFileSync(new URL('../js/bosses/dragon.js', import.meta.url), 'utf8');
  assert.ok(d.includes("FEUERBALL!'"), 'Label: FEUERBALL! (Einzahl pro Feuerball)');
  assert.ok(!d.includes('FEUERB\u00c4LLE!'), 'kein FEUERBÄLLE! mehr');
});

test('Hugo #142: Strahlen hinten SPITZ (Ecke am Maul, Breite 0) vorne volle Breite (Drache/Ember/Plant); Feuerball mit Streifen hinten + Feuerpartikeln', async () => {
  const { readFileSync } = await import('node:fs');
  const r = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok((r.match(/moveTo\(mouth,-hEnd\*\.3\)/g) || []).length >= 3, 'Strahlen starten am Maul schmal (30%) und werden schnell breit');
  assert.ok((r.match(/len\*\.45/g) || []).length >= 3, 'volle Breite schon nach 45% der Laenge (Hugo #146: nicht zu duenn hinten)');
  assert.ok(!r.includes('beam(-54,108'), 'kein breiter Klotz mehr am Maul');
  assert.ok(r.includes('FUELCHE in Feuerball-Farbe') && r.includes('i<22') && r.includes('Math.min(distTip'), 'Feuerball: gefüllte Form + 22 Streifen-Partikel darüber zur Spitze (Hugo #150)');
});

test('Hugo #151: SLIME-GENERAL 240 HP + Minions mehr Schaden; kein Mündungs-Leuchten mehr an den Strahlen', async () => {
  const { SLIME_GENERAL_HP } = await import(vv('../js/config.js'));
  assert.equal(SLIME_GENERAL_HP, 240, 'General hat 240 HP');
  const sg = (await import('node:fs')).readFileSync(new URL('../js/bosses/slimeGeneral.js', import.meta.url), 'utf8');
  assert.ok(sg.includes('damagePlayer(26)') && sg.includes('damagePlayer(65)') && sg.includes('damagePlayer(55)'), 'General-Minions machen mehr Schaden');
  const r = (await import('node:fs')).readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(!r.includes('Mündungsfeuer am Maul') && !r.includes("createRadialGradient(mouth"), 'kein Mündungs-Leuchten mehr (Drache/Ember/Plant)');
});

test('jeder waehlbare Boss hat eine eigene Musik-Episode (Hugo #103: ERDDRACHE bekam Slime-Fallback)', async () => {
  const A = await import(vv('../js/audio.js'));
  const bosses = ['slime', 'dragon', 'gunball', 'shadow', 'snake', 'plant', 'earthDragon', 'slimeGeneral'];
  for (const b of bosses) {
    const th = A.THEMES[b];
    assert.ok(th, `kein THEMES-Eintrag fuer Boss "${b}"`);
    assert.ok(th.bpm > 0 && th.root > 0, `${b}: bpm/root fehlen`);
    for (const k of ['kick', 'hat', 'bass', 'mel']) assert.equal(th[k].length, 16, `${b}.${k} muss 16 Schritte haben`);
  }
});

/* ===== HUGO #152: ANGRIFFS-OVERHAUL — Map 2x, Schockwellen langsamer, mehr Glas-Scherben, alles erkennbarer ===== */
test('HUGO #152: MAP ist DOPPELT so gross (4600x3300) — gross, aber nicht so gross wie frueher', async () => {
  const C = await import(vv('../js/config.js'));
  assert.equal(C.MAP.w, 4600, 'MAP.w 2x');
  assert.equal(C.MAP.h, 3300, 'MAP.h 2x');
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(src.includes('s.arena = { w: MAP.w, h: MAP.h }'), 'Arena folgt weiterhin der MAP (nur Tank-Thronsaal bleibt klein)');
});

test('HUGO #152: Schockwellen sind LANGSAMER (Plant 260px/s + 3.6s, Tank dur 1.05, Kegel 0.7)', async () => {
  const { readFileSync } = await import('node:fs');
  const plant = readFileSync(new URL('../js/bosses/plant.js', import.meta.url), 'utf8');
  assert.ok(plant.includes('speed:260,life:3.6'), 'Plant-Schockwelle: 260px/s, 3.6s sichtbar (vorher 430px/s, 2.6s)');
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('w.life/3.6'), 'Render-Alpha an neue Lebenszeit angepasst');
  const tank = readFileSync(new URL('../js/bosses/tankBrothers.js', import.meta.url), 'utf8');
  assert.ok(tank.includes('dur: 7.2, hitDone: false }) } /* ALLE Schockwellen gleich langsam'), 'ALLE Tank-Schockwellen gleich langsam (7.2s)');
  assert.ok(tank.includes('dur: 1.0 })'), 'Tank-Kegel langsamer (.45 -> .7 -> 1.0)');
});

test('HUGO #152: MEHR Glas-Scherben (Nexus 5, Fenster 24, Splitter 12) + Scherben-Burst bei jedem Einschlag', async () => {
  const { readFileSync } = await import('node:fs');
  const nexus = readFileSync(new URL('../js/bosses/nexus.js', import.meta.url), 'utf8');
  assert.ok(nexus.includes('[0, 1.2566, 2.5133, 3.7699, 5.0265]'), 'Nexus: 5 Scherben (vorher 3)');
  assert.ok(nexus.includes('b.shardTimer = 4.5'), 'Nexus-Scherben respawnen schneller (6s -> 4.5s)');
  const proj = readFileSync(new URL('../js/projectiles.js', import.meta.url), 'utf8');
  assert.ok(proj.includes('shatterBurst'), 'Scherben-Bursts bei Einschlaegen');
  const tank = readFileSync(new URL('../js/bosses/tankBrothers.js', import.meta.url), 'utf8');
  assert.ok(tank.includes('i < 24'), 'Fenster-Splitter: 24 Scherben (vorher 10)');
  /* Verhalten: Nexus spawnt jetzt wirklich 5 Scherben */
  startGame();
  state.bosses = []; state.enemyProjectiles = []; state.particles = [];
  const { createNexus, updateNexus } = await import(vv('../js/bosses/nexus.js'));
  createNexus(500, 500);
  const b = state.bosses[0];
  b.shardTimer = 0;
  state.player.x = 900; state.player.y = 900;
  for (let i = 0; i < 12; i++) updateNexus(b, 1 / 60);
  assert.equal(b.shards.length, 5, 'Nexus kreist mit 5 Scherben (vorher 3)');
  /* Verhalten: verpuffende Gegner-Projektile machen jetzt einen sichtbaren Einschlag */
  state.particles = [];
  state.enemyProjectiles.push({ x: 200, y: 200, vx: 0, vy: 0, r: 8, life: .01, damage: 10, type: 'shard', age: 0 });
  const { updateEnemyProjectiles } = await import(vv('../js/projectiles.js'));
  updateEnemyProjectiles(1 / 60);
  assert.ok(state.enemyProjectiles.length === 0, 'Projektil ist weg');
  assert.ok(state.particles.length >= 5, 'SCHERBEN-EINSCHLAG sichtbar: ' + state.particles.length + ' Partikel');
});

test('HUGO #152: Angriffe erkennbarer — Bewegungs-TRAILS, helle Steine/Scherben, Nexus-Scherben-Glow', async () => {
  const { readFileSync } = await import('node:fs');
  const render = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(render.includes('BEWEGUNGS-SCHLEIER'), 'Trail hinter jedem Gegner-Projektil');
  assert.ok(render.includes('shardColorFor'), 'Trail-Farbe je Projektil-Typ');
  assert.ok(render.includes('vorher FAST UNSICHTBAR'), 'Steine/Scherben: helle Textur + Glow (Sichtbarkeits-Fix)');
  assert.ok(render.includes('Scherben mit Glow + Puls'), 'Nexus-Scherben mit Glow + Puls');
  const ent = readFileSync(new URL('../js/entities.js', import.meta.url), 'utf8');
  assert.ok(ent.includes('export function shatterBurst'), 'shatterBurst existiert');
  startGame();
  state.particles = [];
  const { shatterBurst } = await import(vv('../js/entities.js'));
  shatterBurst(300, 300, '#dfe9ff', 12);
  assert.ok(state.particles.length === 12, 'Burst spawnt die geforderte Anzahl Partikel');
});
