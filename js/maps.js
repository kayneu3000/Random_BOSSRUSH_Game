/* SECRETS-PAKET 2 (Hugo #84): die neuen SECRET-MAPS.
   Alle bleiben ueber die Konsole / das COMMANDS-PANEL steuerbar:
   "secret map jungle|labyrinth|dungeon|build|void" bzw. "secret map" (toggle VOID).
   - JUNGLE: Lebewesen streunen + FRESSPFLANZEN, die nach jemandem schnappen
     und ihn komplett bewachsen (festgehalten + Schaden), voller Baeume.
   - LABYRINTH: die Map IST ein Labyrinth — feste Wand-Rechtecke, solide.
   - DUNGEON: der BOSS VERSCHWINDET; zuerst 3 Raeume voller Gegner Raeumen;
     erst wenn ALLE Raeume geleert sind, kommt der Boss zurueck.
   - BUILD (Online-Map): ALLE sind unsterblich und BAUEN (Wände, Gegner);
     ueber "build test" / AUSTESTEN-Knopf spielt man das Gebaute durch. */
import { state } from "./state.js?v=132";
import { showGameMessage } from "./ui.js?v=132";
import { damagePlayer, particle } from "./entities.js?v=132";

/* ---------- LABYRINTH: handgebautes Labyrinth (Zelle 130px) ----------
   # = Wand, . = frei. 17 Spalten x 12 Reihen -> 2210x1560 (passt zu MAP). */
const LAB_ROWS = [
 '#################',
 '#.......#.......#',
 '#.###.#.#.###.#.#',
 '#.#...#.....#...#',
 '#.#.#####.###.#.#',
 '#...#.....#.....#',
 '###.#.###.#.#####',
 '#.....#.#.#.....#',
 '#.###.#.#.###.###',
 '#.#.......#.....#',
 '#...#.###...###.#',
 '#################'
];
const CELL = 130;

function buildLabyrinth() {
 const walls = [];
 LAB_ROWS.forEach((row, ry) => {
  for (let rx = 0; rx < row.length; rx++) {
   if (row[rx] === '#') walls.push({ x: rx * CELL, y: ry * CELL, w: CELL, h: CELL })
  }
 });
 return walls
}

/* ---------- DUNGEON: 3 Raeume, jeder voller Gegner ---------- */
function buildDungeon() {
 const s = state;
 s.dungeonRooms = [
  { x: 150, y: 150, w: 600, h: 400, cleared: false, label: 'KELLER' },
  { x: 850, y: 600, w: 600, h: 400, cleared: false, label: 'VERLIES' },
  { x: 400, y: 1100, w: 600, h: 400, cleared: false, label: 'SCHATZKAMMER' }
 ];
 for (const room of s.dungeonRooms) {
  for (let i = 0; i < 4; i++) {
   s.mapCritters.push({
    x: room.x + 90 + Math.random() * (room.w - 180),
    y: room.y + 90 + Math.random() * (room.h - 180),
    vx: 0, vy: 0, r: 20, hp: 45, cd: 1, kind: 'skeleton',
    room
   })
  }
 }
 /* BOSS VERSCHWINDET bis alle Raeume frei sind */
 for (const b of s.bosses) if (b.alive) b.hidden = true;
 showGameMessage('DUNGEON! DER BOSS IST VERSCHWUNDEN \u2014 R\u00c4UME ALLE 3 R\u00c4UME!', 3.2)
}

/* ---------- JUNGLE: Fresspflanzen + Lebewesen + Baeume ---------- */
function buildJungle() {
 const s = state, W = s.arena.w, H = s.arena.h;
 s.jungleTrees = [];
 for (let i = 0; i < 26; i++) s.jungleTrees.push({ x: 60 + Math.random() * (W - 120), y: 60 + Math.random() * (H - 120), r: 26 + Math.random() * 22, sway: Math.random() * 6.28 });
 s.mapHazards = [];
 for (let i = 0; i < 6; i++) s.mapHazards.push({ x: 140 + Math.random() * (W - 280), y: 140 + Math.random() * (H - 280), r: 40, cd: 2 + Math.random() * 2, snap: 0 });
 s.mapCritters = [];
 for (let i = 0; i < 8; i++) s.mapCritters.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 120, vy: (Math.random() - .5) * 120, r: 16, hp: 30, cd: 1, kind: 'tier' });
 showGameMessage('JUNGLE! PASS AUF DIE FRESSPFLANZEN AUF!', 3)
}

/* ---------- BAU-MAP (Online-Map): alle unsterblich, alle bauen ---------- */
function startBuild() {
 const s = state;
 s.buildMode = { active: true, testing: false };
 showGameMessage('BAU-MAP! DU BIST UNSTERBLICH \u2014 "build wall"/"build enemy" PLATZIERT AN DEINER POSITION, "build test" = AUSTESTEN!', 4.5)
}

export function buildCmd(parts) {
 /* Konsole: build wall|enemy|clear|test|fertig */
 const s = state, sub = String(parts[0] || '').toLowerCase();
 if (!s.buildMode) { showGameMessage('BAU-MAP IST AUS \u2014 "secret map build" AKTIVIEREN!', 2.6); return }
 if (sub === 'wall') {
  s.buildWalls.push({ x: s.player.x - 65, y: s.player.y - 18, w: 130, h: 36 });
  showGameMessage('WAND GEBAUT (' + s.buildWalls.length + ')', 1.2)
 } else if (sub === 'enemy') {
  s.buildEnemies.push({ x: s.player.x + 90, y: s.player.y, vx: 0, vy: 0, r: 20, hp: 45, cd: 1, kind: 'tier' });
  showGameMessage('GEGNER GEBAUT (' + s.buildEnemies.length + ')', 1.2)
 } else if (sub === 'clear') {
  s.buildWalls = []; s.buildEnemies = []; s.buildMode.testing = false;
  showGameMessage('BAU-PLATZ GELEERT', 1.4)
 } else if (sub === 'test' || sub === 'fertig') {
  s.buildMode.testing = !s.buildMode.testing;
  showGameMessage(s.buildMode.testing ? 'AUSTESTEN! GEGNER SIND JETZT FEINDLICH \u2014 DU BIST VERLETZBAR!' : 'WEITER-BAUEN \u2014 WIEDER UNSTERBLICH!', 2.6)
 } else showGameMessage('BUILD: "build wall" / "build enemy" / "build test" / "build clear"', 2.4)
}

/* ---------- Start/Umschalten ---------- */
export function startSecretMap(name) {
 const s = state;
 const n = String(name || '').toLowerCase();
 s.mapWalls = []; s.mapHazards = []; s.mapCritters = []; s.jungleTrees = [];
 s.dungeonRooms = []; s.buildMode = null; s.buildWalls = []; s.buildEnemies = [];
 for (const b of s.bosses) b.hidden = false;
 if (n === 'aus' || n === 'off' || n === 'normal') {
  s.secretMap = null; showGameMessage('SECRET MAP AUS', 2); return
 }
 if (n === 'jungle') { s.secretMap = 'jungle'; buildJungle(); return }
 if (n === 'labyrinth' || n === 'labyrinth') { s.secretMap = 'labyrinth'; s.mapWalls = buildLabyrinth(); showGameMessage('LABYRINTH! FINDE DEN WEG!', 3); return }
 if (n === 'dungeon') { s.secretMap = 'dungeon'; buildDungeon(); return }
 if (n === 'build' || n === 'online') { s.secretMap = 'build'; startBuild(); return }
 /* unbekannt/void oben in net.js */
}

/* ---------- Wand-Kollision (Spieler + kritische Bewegung) ---------- */
function insideWall(x, y, r) {
 const s = state;
 const lists = [...s.mapWalls, ...(s.buildMode ? s.buildWalls : [])];
 for (const w of lists) {
  if (x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h) return w
 }
 return null
}

/* Nach movePlayer aufrufen: schiebt die Figur aus soliden Waenden raus. */
export function resolvePlayerWalls(p) {
 const s = state;
 if (!s.mapWalls.length && !(s.buildMode && s.buildWalls.length)) return;
 for (let guard = 0; guard < 4; guard++) {
  const w = insideWall(p.x, p.y, 20);
  if (!w) return;
  /* kleinste Achse rausdruecken */
  const left = p.x + 20 - w.x, right = w.x + w.w - (p.x - 20);
  const top = p.y + 20 - w.y, bottom = w.y + w.h - (p.y - 20);
  const m = Math.min(left, right, top, bottom);
  if (m === left) p.x = w.x - 20; else if (m === right) p.x = w.x + w.w + 20;
  else if (m === top) p.y = w.y - 20; else p.y = w.y + w.h + 20
 }
}

/* ---------- Update pro Frame ---------- */
export function updateSecretMap(dt) {
 const s = state;
 if (!s.secretMap || !s.player) return;
 /* Lebewesen (Jungle + Dungeon + Build-Test) */
 const critters = s.secretMap === 'build' ? s.buildEnemies : s.mapCritters;
 for (const c of critters) {
  if (c.hp <= 0) continue;
  const hostile = s.secretMap !== 'build' || s.buildMode.testing;
  if (hostile) {
   /* verfolgen den Spieler (Dungeon-Gegner etwas schneller) */
   const sp = c.kind === 'skeleton' ? 130 : 95;
   const dx = s.player.x - c.x, dy = s.player.y - c.y, d = Math.hypot(dx, dy) || 1;
   c.vx = dx / d * sp; c.vy = dy / d * sp
  } else { /* BAU-MAP vor dem Test: Gegner stehen ruhig */
   c.vx = 0; c.vy = 0
  }
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.x = Math.max(30, Math.min(s.arena.w - 30, c.x)); c.y = Math.max(30, Math.min(s.arena.h - 30, c.y));
  c.cd -= dt;
  if (c.cd <= 0 && Math.hypot(s.player.x - c.x, s.player.y - c.y) < c.r + 26 && s.player.hp > 0) {
   c.cd = 1;
   if (s.secretMap !== 'build' || s.buildMode.testing) damagePlayer(c.kind === 'skeleton' ? 12 : 8)
  }
 }
 /* tote Critter aufräumen + DUNGEON-Raeume pruefen */
 if (s.secretMap === 'dungeon') {
  for (const room of s.dungeonRooms) {
   if (!room.cleared && !s.mapCritters.some(c => c.room === room && c.hp > 0)) {
    room.cleared = true;
    showGameMessage('RAUM GES\u00c4UBERT: ' + room.label + '!', 2)
   }
  }
  if (s.dungeonRooms.every(r => r.cleared)) {
   let any = false;
   for (const b of s.bosses) if (b.hidden) { b.hidden = false; any = true }
   if (any) showGameMessage('ALLE R\u00c4UME GES\u00c4UBERT \u2014 DER BOSS IST ZUR\u00dcCK!', 3)
  }
 }
 /* JUNGLE: Fresspflanzen schnappen zu */
 if (s.secretMap === 'jungle') {
  for (const p of s.mapHazards) {
   p.cd -= dt; p.snap = Math.max(0, p.snap - dt);
   if (p.cd <= 0 && Math.hypot(s.player.x - p.x, s.player.y - p.y) < 150 && s.player.hp > 0) {
    p.cd = 3.5; p.snap = 1; /* 1s sichtbar zug-eschlagen */
    damagePlayer(12);
    s.player.stuckTimer = 1.2; /* VOLL BEWACHSEN \u2014 festgehalten (Zungen-Mechanik) */
    for (let i = 0; i < 8; i++) particle(s.player.x, s.player.y, '#38c96f');
    showGameMessage('FRESSPFLANZE! DU BIST VOLL BEWACHSEN!', 1.6)
   }
  }
 }
}
