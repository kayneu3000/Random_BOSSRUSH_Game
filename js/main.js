/* Hugo #139: Auswahl per Maus/Touch komplett unterbinden (Fallback fürs CSS) */
document.onselectstart=()=>false;
import { state, healerUpgraded } from "./state.js?v=156";
import { MAP, classes, HEALER_UPGRADE_HP } from "./config.js?v=156";
import { $ } from "./utils.js?v=156";
import { loadUnlocks, applyUnlocksToUI, attachUI, showGameMessage, endGame, updateHUD } from "./ui.js?v=156";
import { attachInput, getInput } from "./input.js?v=156";
import { attack, updateEmber, updatePulls, updateCraters } from "./combat.js?v=156";
import { createHealerSlimes, updateCompanions, damagePlayer, damageBoss, updateVisualEffects } from "./entities.js?v=156";
import { netTick } from "./net.js?v=156"; /* ONLINE CO-OP (Hugo #75) */
import { updateCatastrophes, updateBombs } from "./catastrophe.js?v=156"; /* KATASTROPHEN (Hugo #81) */
import { updateSecretMap, resolvePlayerWalls } from "./maps.js?v=156"; /* SECRETS-PAKET 2 (Hugo #84) */
import { updateNexus } from "./bosses/nexus.js?v=156"; /* NEXUS, neuer SECRET-BOSS (Hugo #84) */
import { createSlime, updateSlime } from "./bosses/slime.js?v=156";
import { createDragon, createTowers, updateDragon, updateTowerBeams } from "./bosses/dragon.js?v=156";
import { createGunball, updateGunball } from "./bosses/gunball.js?v=156";
import { createShadow, updateShadow } from "./bosses/shadow.js?v=156";
import { createSnake, updateSnake } from "./bosses/snake.js?v=156";
import { createSnakeSkin, updateSnakeSkin } from "./bosses/snakeSkin.js?v=156";
import { createPlant, updatePlant, updateMiniPlants, updateAcidPools, updateShockwaves, updateVineSweeps } from "./bosses/plant.js?v=156";
import { createEarthDragon, createEarthTowers, updateEarthDragon, updateEarthFX } from "./bosses/earthDragon.js?v=156";
import { createSlimeGeneral, updateSlimeGeneral, updateSgFusion } from "./bosses/slimeGeneral.js?v=156";
import { createTankBrothers, updateTankBrothers } from "./bosses/tankBrothers.js?v=156";
import { updateGSlimes, G_WEAPON_LABEL, setGWeapon } from "./general.js?v=156";
import { updatePlayerProjectiles, updateEnemyProjectiles, updateFireTrails } from "./projectiles.js?v=156";
import { resizeCanvas, canvas } from "./canvas.js?v=156";
import { draw } from "./render.js?v=156";
import { initBossPreviews } from "./previews.js?v=156";
import { initAudio } from "./audio.js?v=156";
import { replayStart, replayWin, replayDiscard } from "./replay.js?v=156";
import { stopParkour } from "./parkour.js?v=156";
import { stopSnakeGame } from "./snakegame.js?v=156";
import { updateMorph, morphAbility } from "./morph.js?v=156";
import { showTutorialPause } from "./ui.js?v=156";
import { attachConsole, spawnNextBossRush } from "./console.js?v=156";
import { showErrBox } from "./ui.js?v=156";

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => { setTimeout(resizeCanvas, 120) });
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(resizeCanvas, 80) }, { once: false });
window.addEventListener('error', e => { try { const m = 'FEHLER: ' + (e && e.message ? e.message : 'unbekannt'); showGameMessage(m, 99); showErrBox(e && e.message ? e : new Error(m)) } catch (err) {} });
window.addEventListener('unhandledrejection', e => { try { const m = 'FEHLER: ' + (e.reason && e.reason.message ? e.reason.message : 'unbekannt'); showGameMessage(m, 99); showErrBox(e.reason instanceof Error ? e.reason : new Error(m)) } catch (err) {} });
loadUnlocks();
applyUnlocksToUI();
attachUI({ startGame });
attachInput();
attachConsole(startGame);
['pointerdown','touchstart','keydown'].forEach(ev => window.addEventListener(ev, initAudio, { passive: true })); /* KLANG: iOS-Geste abwarten */
/* ANTI-ZOOM (Hugo #43/#44): Pinch/Geste + Doppelklick-Level hart unterbinden */
['gesturestart','gesturechange','gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('dblclick', e => e.preventDefault());
/* ANTI-ZOOM STUFE 2 (Hugo-Beweis #44: touch-action + Meta-Viewport allein reicht
   auf dem iPad NICHT): der Doppel-Tap-Killer — der ZWEITE Tap innerhalb 350ms
   wird per preventDefault hart blockiert (Safari zoomt erst beim zweiten Tap).
   NUR auf der Spielflaeche: Buttons/Karten/Panels bleiben normal klickbar. */
let lastTouchEnd = 0;
document.addEventListener('touchend', e => {
 const now = Date.now();
 const el = e.target;
 const ui = el && el.closest && el.closest('button,.classCard,.bossCard,.panel,.screen,.action,#controls,#pauseBtn,#muteBtn,#stickArea');
 if (!ui && now - lastTouchEnd <= 350) e.preventDefault();
 lastTouchEnd = now;
}, { passive: false });
initBossPreviews(); /* Lobby: echte Boss-Bilder statt Emojis (Hugo) */

function startGame() {
 const s = state;
 try { stopParkour() } catch (e) { } /* Sicherheit: Parkour-Lauf sauber beenden */
 try { stopSnakeGame() } catch (e) { } /* Sicherheit: Snake-Spiel sauber beenden */
 s.isAdmin = s.selected === 'admin' || s.adminMode;
 /* WIE FRUEHER (Hugo #46): classes.admin existiert nicht mehr — Remap auf die Basisklasse */
 if (s.isAdmin && !classes[s.selected]) s.selected = s.adminBaseClass || 'faust';
 const c = classes[s.selected];
 // dashX/dashY VORAB init: undefined * dv * dt waere NaN (echter Ursprung des Arena-Teleport/Schwarz-Bugs)
 /* stuckTimer MUSS initialisiert sein (HUGO-BUG #50): ohne das Feld war
    undefined<=0 = false — der Zungen-Fang-Check sprang NIE an! */
 /* moving/walkT: Richtungs-Ansicht + Lauf-Animation (Hugo #57) */
 s.player = { x: MAP.w/2, y: MAP.h/2+350, r: 17, hp: c.hp, maxHp: c.hp, speed: c.speed, angle: -Math.PI/2, weaponAngle: 0, dashX: 0, dashY: 0, flingX: 0, flingY: 0, flingT: 0, stuckTimer: 0, moving: false, walkT: 0 };
 s.bosses = []; s.projectiles = []; s.enemyProjectiles = []; s.particles = []; s.effects = []; s.companions = []; s.infernoTowers = []; s.fireTrails = []; s.smallSnakes = [];
 s.acidPools = []; s.miniPlants = []; s.shockwaves = []; /* PLANT (Hugo #47) */
 s.vineSweeps = []; s.craters = []; /* HUGO #49: Ranken-Schwaenge + Krater */
 s.earthFX = []; /* EARTH DRAGON (Hugo #70) */
 s.sgRemains = []; /* SLIME-GENERAL (Hugo #106): Ueberreste vom letzten Spiel NICHT uebernehmen */
 s.gSlimes = []; s.gFlingWeapon = 'pistol'; s.gSummonCd = 0; s.gHealCd = 0; s.gTarget = null; /* GENERAL-Klasse (Hugo #107/#109) */
 s.catastrophes = []; s.secretMap = null; /* KATASTROPHEN + SECRET MAP (Hugo #81) */
 s.bombs = []; s.mapWalls = []; s.mapHazards = []; s.mapCritters = []; s.jungleTrees = []; s.dungeonRooms = []; s.buildMode = null; s.buildWalls = []; s.buildEnemies = []; /* SECRETS-PAKET 2 (Hugo #84) */
 s.frozenT = 0; /* EARTH DRAGON: Einfrieren zuruecksetzen */
 s.kills = 0; $('kills').textContent = '0 besiegt';
 s.elapsed = 0; s.attackTimer = 0; s.dashTimer = 0; s.dashDuration = 0; s.invuln = 0; s.screenShake = 0; s.spawnId = 0;
 s.finished = false; s.paused = false; s.camera = { x: 0, y: 0 };
 s.peace = false; s.brutal = false; s.friendlyFire = false; s.invincible = false; s.timeFreeze = false; s.dmgMultiplier = 1; s.notMe = false; s.cooldownOverride = 0; s.bossRushQueue = []; s.arena = { w: MAP.w, h: MAP.h };
 /* TANK BROTHERS: kleinerer Thronsaal (1400x950) — auf einem Bildschirm komplett sichtbar,
    Säulen/Fenster/Teppich bleiben im Blick; Angriffe reichen trotzdem über die GANZE Map */
 if (s.selectedBoss === 'tankBrothers') { s.arena = { w: 1400, h: 1900 }; /* nach vorne doppelt so lang */
  s.player.x = s.arena.w/2; s.player.y = s.arena.h - 140; /* Spawn auf dem roten Teppich ganz hinten */ }
 else if (s.selectedBoss === 'shadow') { s.arena = { w: 2400, h: 1700 }; /* KLEINERE Shadow-Map */
  s.player.x = s.arena.w/2; s.player.y = Math.min(s.arena.h - 100, s.arena.h/2 + 350) }
 /* ONLINE CO-OP (Hugo #75): HARD MODE — nur wenn ONLINE und Hard gewaehlt wurde. */
 s.hardMode = !!(s.online && s.online.active && s.online.hard);
 s.emberBeamTimer = 0; s.emberCooldown = 0; s.emberTick = 0; s.emberBeamAngle = s.player.angle;
 s.healerHealCooldown = 0; s.gunnerAmmo = 5; s.gunnerReload = 0; s.gunnerShotTimer = 0;
 s.message = { text: '', until: Infinity };
 /* MORPH (Hugo #67): frischer Kampf = keine alte Morph-Form */
 s.morphKind = null; s.morphPhase = 1; s.morphMode = 'attacking'; s.morphPhaseTimer = 0;
 s.morphTimer = 0; s.morphFreeTimer = 0; s.morphHunger = 0; s.morphMoveLock = 0;
 s.morphGrounded = false; s.morphDashArmed = false; s.morphAbilityCd = 0;
 s.morphSkin = null; s.morphBeam = null; s.morphMinis = []; s.morphAbilityHeld = false;
 { const mb = $('morphBtn'); if (mb) mb.style.display = 'none' }

 $('game').classList.toggle('dragonTheme', s.selectedBoss === 'dragon');
 $('game').classList.toggle('slimeTheme', s.selectedBoss === 'slime');
 $('game').classList.toggle('gunballTheme', s.selectedBoss === 'gunball');
 $('game').classList.toggle('shadowTheme', s.selectedBoss === 'shadow');
 $('game').classList.toggle('snakeTheme', s.selectedBoss === 'snake');
 $('game').classList.toggle('plantTheme', s.selectedBoss === 'plant');
 $('game').classList.toggle('earthTheme', s.selectedBoss === 'earthDragon');
 $('game').classList.toggle('generalTheme', s.selectedBoss === 'slimeGeneral');
 $('game').classList.toggle('tankTheme', s.selectedBoss === 'tankBrothers');
 $('game').classList.toggle('emberTheme', s.selected === 'ember');

 if (s.selectedBoss === 'dragon') {
  createDragon(MAP.w/2, MAP.h/2-200); createTowers();
  $('bossName').textContent = 'FEUERDRACHE'; $('huntTitle').textContent = 'DRAGON FIGHT';
  showGameMessage('DIE INFERNO-TÜRME ERWACHEN', 2.2)
 } else if (s.selectedBoss === 'shadow') {
  createShadow(s.arena.w/2, s.arena.h/2-200); /* arena-basiert (Shadow-Map kleiner) */
  $('bossName').textContent = 'DER UNBEKANNTE DES SCHATTENS'; $('huntTitle').textContent = 'TUTORIAL';
  showGameMessage('DER UNBEKANNTE DES SCHATTENS', 2.4)
 } else if (s.selectedBoss === 'gunball') {
  createGunball(MAP.w/2, MAP.h/2-200);
  $('bossName').textContent = 'GUNBALL'; $('huntTitle').textContent = 'GUNBALL HUNT';
  showGameMessage('GUNBALL AKTIVIERT!', 2.2)
 } else if (s.selectedBoss === 'snake') {
  createSnake(MAP.w/2, MAP.h/2-200);
  $('bossName').textContent = 'SNAKE'; $('huntTitle').textContent = 'LEVEL 2 \u2014 SNAKE'
 } else if (s.selectedBoss === 'plant') {
  createPlant(MAP.w/2, MAP.h/2-200);
  $('bossName').textContent = 'PFLANZE'; $('huntTitle').textContent = 'LEVEL 2 \u2014 PLANT';
  showGameMessage('DIE FRESSPFLANZE! IMMER ANGREIFBAR — 1300 HP!', 2.4) /* Schild entfernt (Hugo #55) */
 } else if (s.selectedBoss === 'earthDragon') {
  /* EARTH DRAGON (Hugo #70): 4 Wurzel-Tuerme mit je 300 HP machen ihn UNSTERBLICH */
  createEarthDragon(MAP.w/2, MAP.h/2-200); createEarthTowers();
  $('bossName').textContent = 'ERDDRACHE'; $('huntTitle').textContent = 'LEVEL 2 — ERDDRACHE';
  showGameMessage('DER ERDDRACHE! ZERST\u00d6RE DIE 4 T\u00dcRME (300 HP)!', 2.6)
 } else if (s.selectedBoss === 'slimeGeneral') {
  /* SLIME-GENERAL (Hugo #104, Level 2 Boss #4): Wikinger-Schleim, teilt sich in 16 Minions */
  createSlimeGeneral(MAP.w/2, MAP.h/2-200, false);
  $('bossName').textContent = 'SLIME-GENERAL'; $('huntTitle').textContent = 'LEVEL 2 \u2014 SLIME-GENERAL';
  showGameMessage('DER SLIME-GENERAL! WIKINGER-HELM + BANNER!', 2.6)
 } else if (s.selectedBoss === 'tankBrothers') {
  /* TANK BROTHERS (finaler Level-2-Boss): Thronsaal, 2 gepanzerte Tanks, anfangs unverwundbar */
  createTankBrothers(s.arena.w/2, 280);
  $('bossName').textContent = 'TANK BROTHERS'; $('huntTitle').textContent = 'FINAL LEVEL 2 \u2014 TANK BROTHERS';
  $('bossHUD').classList.add('mini')
 } else {
  createSlime(MAP.w/2, MAP.h/2-200, 0);
  $('bossName').textContent = 'SLIME'; $('huntTitle').textContent = 'SLIME HUNT';
  showGameMessage('DER BLAUE SLIME', 2.2)
 }

 /* ONLINE CO-OP (Hugo #75): HARD MODE = Boss hat DOPPELTES Leben. */
 if (s.hardMode) { for (const b of s.bosses) { b.hp *= 2; b.maxHp *= 2 } }

 /* HEALER-UPGRADE (Hugo #107/#109): nach SLIME-GENERAL-Sieg 200 HP + 4 Schleime —
    greift auch ueber beaten.slimeGeneral (alte Saves ohne unlocks.general) */
 if (s.selected === 'healer' && healerUpgraded()) { s.player.hp = HEALER_UPGRADE_HP; s.player.maxHp = HEALER_UPGRADE_HP }
 if (s.selected === 'healer') createHealerSlimes();

 const clsLabel = (s.isAdmin && s.selected !== 'admin' ? 'ADMIN · ' : '') + c.name;
 $('className').textContent = clsLabel;
 $('className').setAttribute('data-kick', clsLabel); /* HUGO-BUG #66: KICK-Basis synchron halten — sonst zeigt das HUD den Namen der VORHERIGEN Klasse */
 $('attackIcon').textContent = s.selected === 'ember' ? '🐲' : s.selected === 'gunner' ? '🔫' : c.icon;
 $('attackLabel').textContent = s.selected === 'ember' ? 'FEUERSTRAHL' : s.selected === 'gunner' ? 'SCHUSS' : s.selected === 'general' ? 'SCHLEUDERN \u00b7 ' + (G_WEAPON_LABEL[s.gFlingWeapon] || 'PISTOLE') : 'ANGRIFF';
 $('attackBtn').style.display = s.selected === 'healer' ? 'none' : 'flex';
 $('healBtn').style.display = (s.selected === 'healer' || s.selected === 'general') ? 'flex' : 'none'; /* GENERAL: H = Schleime heilen */
 /* GENERAL (Hugo #108): Waffenwechsel-Leiste nur als GENERAL sichtbar */
 try { $('flingBar').style.display = s.selected === 'general' ? 'flex' : 'none'; setGWeapon(s.gFlingWeapon || 'pistol') } catch (e) { }
 $('cmdBtn').style.display = s.isAdmin ? 'flex' : 'none';
 $('overlay').style.display = 'none'; $('resume').style.display = 'block'; $('game').style.display = 'block';
 document.querySelectorAll('.screen').forEach(x => x.classList.remove('active'));

 resizeCanvas();
 // iPad-Safari: Layout kann nach dem Anzeigen des Spiels noch nachlaufen —
 // deshalb resizeCanvas mehrfach erneut ausfuehren (schwarzer-Canvas-Alarm).
 requestAnimationFrame(resizeCanvas);
 setTimeout(resizeCanvas, 80);
 setTimeout(resizeCanvas, 400);

 /* REPLAY (Hugo #57): Aufnahme läuft ab Kampfstart — gespeichert wird nur
    der Sieg (replayWin), alles andere fliegt weg. */
 replayStart(s.selectedBoss, canvas);

 /* TUTORIAL-PAUSE (Hugo #57): Phase 1 wird direkt am Start erklaert */
 if (s.selectedBoss === 'shadow') {
  showTutorialPause('TUTORIAL — PHASE 1', [
   'DER UNBEKANNTE DES SCHATTENS stalkt dich.',
   'Weiche seinen Sprints aus — linke Seite: Stick/WASD.',
   'Greif an, sobald er nah ist: ANGRIFF-Button oder J.',
   'Tipp: Er braucht 3 Phasen. Bleib beweglich!'
  ], 'move')
 }
 s.gameRunning = true; s.last = performance.now();
 /* HUGO-BUG #64a ("falls ich den bosskampf neustarte, wird dee bosskampf schneller"):
    startGame hat bei JEDEM Aufruf einen NEUEN loop() gestartet, ohne den alten zu
    stoppen — endGame setzt gameRunning nie false, der alte Loop lief also weiter.
    Jeder Neustart = +1 Update pro Frame = der ganze Kampf lief doppelt/dreifach
    schnell (auch alle Boss-Cooldowns). Jetzt wird der alte Loop abgebrochen. */
 if (s.loopRaf) { try { cancelAnimationFrame(s.loopRaf) } catch (e) { } }
 s.loopRaf = requestAnimationFrame(loop)
}

function movePlayer(dt) {
 const s = state;
 if (s.dashDuration > 0) {
  const dv = (s.selected === 'sword' || s.selected === 'whip') ? 1275 : 850; /* Peitsche: sehr weiter Dash (Hugo) */
  // Read-Guard: ohne dashX/dashY oder mit NaN sicher 0 bewegen statt NaN bauen
  const dX = Number.isFinite(s.player.dashX) ? s.player.dashX : 0;
  const dY = Number.isFinite(s.player.dashY) ? s.player.dashY : 0;
  const step = (Number.isFinite(dv) ? dv : 850) * (Number.isFinite(dt) && dt > 0 ? dt : 0);
  s.player.x += dX*step; s.player.y += dY*step
 } else if (s.player.flingT > 0) {
  /* SCHLEUDER-FLUG (Hugo #50): wie bei Sauger — Zunge/Sauger schleudern dich
     mit echter Wucht davon, Reibung bremst dich, Steuerung erst danach */
  s.player.flingT -= dt;
  s.player.x += s.player.flingX*dt; s.player.y += s.player.flingY*dt;
  const dec = Math.max(0, 1-2.2*dt); s.player.flingX *= dec; s.player.flingY *= dec;
  if (s.player.flingT <= 0 || Math.hypot(s.player.flingX, s.player.flingY) < 40) { s.player.flingT = 0; s.player.flingX = 0; s.player.flingY = 0 }
 } else if (s.player.stuckTimer > 0) {
  /* ZUNGE (Hugo #47): an der Pflanzenzunge geklebt — keine eigene Bewegung,
     die Zunge schleift dich. Der Timer laeuft runter, falls sie dich loslaesst. */
  s.player.stuckTimer = Math.max(0, s.player.stuckTimer-dt)
 } else {
  const v = getInput();
  /* MORPH (Hugo #67): manche Formen bewegen sich nicht — Pflanze: festgewurzelt,
     Drache/Schatten-Phase-3: am Boden, solange deine Tuerme stehen, Slime:
     2s Pause nach JEDEM Dash */
  let ms = 1;
  if (s.morphKind === 'plant') ms = 0;
  if (s.morphMoveLock > 0 || s.morphGrounded) ms = 0;
  if (s.frozenT > 0) ms = 0; /* EARTH DRAGON (Hugo #70): eingefroren - keine Bewegung */
  s.player.x += v.x*s.player.speed*ms*dt; s.player.y += v.y*s.player.speed*ms*dt;
  s.player.lastVx = v.x*s.player.speed*ms; s.player.lastVy = v.y*s.player.speed*ms;
  s.player.moving = Math.hypot(v.x, v.y) > .1 && ms > 0;
  if (s.player.moving) { s.player.walkT = (s.player.walkT || 0) + dt; s.player.angle = Math.atan2(v.y, v.x) }
 }
 /* Dash/Flug/Zunge: Figur bewegt sich zwar, aber nicht aus eigener Kraft —
    moving nur im Normal-Fall setzen, sonst Laufe-Animation einfrieren */
 if (s.dashDuration > 0 || s.player.flingT > 0 || s.player.stuckTimer > 0) s.player.moving = false;
 s.player.x = Math.max(30, Math.min(s.arena.w-30, s.player.x));
 s.player.y = Math.max(30, Math.min(s.arena.h-30, s.player.y));
 resolvePlayerWalls(s.player) /* LABYRINTH + BAU-MAP (Hugo #84): Waende sind solide */
}

function updateCamera() {
 const s = state;
 /* ONLINE-SPECTATE: toter Spieler schaut dem Mitspieler zu — Kamera folgt Peer */
 const o = s.online;
 const p = (o.active && o.dead && o.peer && Number.isFinite(o.peer.sx)) ? { x: o.peer.sx, y: o.peer.sy } : s.player;
 s.camera.x = s.arena.w >= s.W ? Math.max(0, Math.min(s.arena.w-s.W, p.x-s.W/2)) : (s.arena.w-s.W)/2;
 s.camera.y = s.arena.h >= s.H ? Math.max(0, Math.min(s.arena.h-s.H, p.y-s.H/2)) : (s.arena.h-s.H)/2;
 if (!Number.isFinite(s.camera.x) || !Number.isFinite(s.camera.y)) s.camera = { x: 0, y: 0 }
}

function update(dt) {
 const s = state;
 if (s.paused || s.finished) return;
 if (s.timeFreeze) {
  s.frozenT = Math.max(0, s.frozenT-dt);
  movePlayer(dt);
  if (s.keys.KeyJ || s.keys.Space) attack();
  s.attackTimer = Math.max(0, s.attackTimer-dt);
  s.gunnerReload = Math.max(0, s.gunnerReload-dt); s.gunnerShotTimer = Math.max(0, s.gunnerShotTimer-dt);
  s.healerHealCooldown = Math.max(0, s.healerHealCooldown-dt);
  if (s.emberBeamTimer <= 0) s.emberCooldown = Math.max(0, s.emberCooldown-dt);
  if (s.selected === 'gunner' && s.gunnerReload === 0 && s.gunnerAmmo === 0) { s.gunnerAmmo = 5; showGameMessage('GUNNER \u2014 GELADEN') }
  updateCamera();
  updateHUD();
  return
 }
 s.elapsed += dt;
 s.frozenT = Math.max(0, s.frozenT-dt); /* EARTH DRAGON: Einfrieren tickt runter */
 s.attackTimer = Math.max(0, s.attackTimer-dt); s.dashTimer = Math.max(0, s.dashTimer-dt);
 if(!Number.isFinite(s.dashDuration))s.dashDuration=0; if(!Number.isFinite(s.dashTimer))s.dashTimer=0; if(!Number.isFinite(s.invuln))s.invuln=0;
 s.dashDuration = Math.max(0, s.dashDuration-dt); s.invuln = Math.max(0, s.invuln-dt);
 s.healerHealCooldown = Math.max(0, s.healerHealCooldown-dt);
 s.gunnerReload = Math.max(0, s.gunnerReload-dt); s.gunnerShotTimer = Math.max(0, s.gunnerShotTimer-dt);
 if (s.selected === 'gunner' && s.gunnerReload === 0 && s.gunnerAmmo === 0) { s.gunnerAmmo = 5; showGameMessage('GUNNER — GELADEN') }

 movePlayer(dt);
 if (s.keys.KeyJ || s.keys.Space) attack();
 if (s.selected === 'ember') updateEmber(dt);
 updateCompanions(dt);
 /* MORPH (Hugo #67): Spezial-Regeln der aktiven Boss-Form; K = Faehigkeit */
 if (s.morphKind) {
  updateMorph(dt);
  if (s.keys.KeyK && !s.morphAbilityHeld) { s.morphAbilityHeld = true; morphAbility() }
  if (!s.keys.KeyK) s.morphAbilityHeld = false
 }

 /* Hugo #140: ONLINE — beim CLIENT ist der Boss HOST-AUTORITÄR: keine lokale Boss-KI
    (sonst laufen Timer/Phasen auf beiden Geräten auseinander -> totales Chaos, z. B.
    Gunball bei einem verwundbar, beim anderen am Angreifen). Client bekommt Modus,
    ALLE Timer und Projektile per Snapshot (net.js). */
 const clientOnline = !!(s.online && s.online.active && s.online.role === 'client');
 for (const b of s.bosses) {
  if (!b.alive) continue;
  if (b.hidden) continue; /* DUNGEON (Hugo #84): Boss verschwunden, bis alle Raeume gesaeubert sind */
  if (clientOnline) {
   /* Hugo #140: Boss-Nahkampf-Schaden am Client anhand des gesyncten attackCooldown
      (Boss-KI läuft ja nur auf dem Host — sonst gäbe es hier nie Nahkampf-Schaden) */
   const p = s.player;
   if (p && typeof b.attackCooldown === 'number') {
    const near = Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r + 14;
    if (near && (b._lastCd === undefined || b._lastCd > 0.05) && b.attackCooldown <= 0.05 && b.attackCooldown >= 0) damagePlayer(10);
    b._lastCd = b.attackCooldown;
   }
   continue; /* Boss-KI nur auf dem Host */
  }
  /* SAUGER-GRIFF (Hugo #47): frisch gegriffene Gegner sind kurz kampfunfaehig.
     HUGO-BUG #63: dabei wurde das GESAMTE Boss-Update uebersprungen — auch seine
     Angriffs-Cooldowns standen still ("der cooldown wird angehalten"). Jetzt
     pausiert nur seine AKTION, die Cooldowns ticken ganz normal weiter. */
  if (b.stunTimer > 0) {
   b.stunTimer -= dt;
   for (const k in b) if (k !== 'stunTimer' && /^(attackCooldown|.*Cooldown|.*Timer)$/.test(k) && typeof b[k] === 'number' && b[k] > 0) b[k] = Math.max(0, b[k] - dt);
   continue
  }
  /* ONLINE CO-OP (Hugo #75): HARD MODE = ein bisschen kleinere Cooldowns
    (Boss-Update mit dt*1.15). AUSSER bei PLANT: dessen Angriffe behalten
    den Cooldown (Hugos Spec). */
  /* WURZELBAENDIGER (Hugo #97): BOSS-VERLANGSAMUNG — b.slowT>0 bewirkt, dass
     der Boss SOWOHL langsamer laeuft ALS AUCH langsamere Angriffs-Cooldowns
     hat (beides haengt an bdt). Bei slowF=1 ist bdt exakt wie vorher
     (auch bei PLANT: dt, ausser slowT aktiv). */
  const slowF = b.slowT > 0 ? (b.slowT -= dt, .45) : 1;
  const bdt = ((s.hardMode && b.type !== 'plant') ? dt * 1.15 : dt) * slowF;
  if (b.type === 'plant') { updatePlant(b, bdt); continue }
 if (b.type === 'earthDragon') { updateEarthDragon(b, bdt); continue }
  if (b.type === 'nexus') { updateNexus(b, bdt); continue } /* SECRETS-PAKET 2 (Hugo #84) */
  if (b.type === 'dragon') { updateDragon(b, bdt); continue }
  if (b.type === 'gunball') { updateGunball(b, bdt); continue }
  if (b.type === 'shadow') { updateShadow(b, bdt); continue }
  if (b.type === 'snake') { updateSnake(b, bdt); continue }
  if (b.type === 'snakeSkin') { updateSnakeSkin(b, bdt); continue }
  if (b.type === 'slimeGeneral' || b.type === 'sgMinion' || b.type === 'sgBig' || b.type === 'sgHuge' || b.type === 'sgMega') { updateSlimeGeneral(b, bdt); continue }
  if (b.type === 'tankAxe' || b.type === 'tankHammer') { continue } /* TANK BROTHERS: ein Update-Pass fuer beide (Kombi) */
  updateSlime(b, bdt)
 }
 if (!clientOnline) updateSgFusion(dt); /* SLIME-GENERAL (Hugo #104): Ueberreste saugen sich an + fusionieren — nur Host */
 updateGSlimes(dt); /* GENERAL-Klasse (Hugo #107): eigene Schleime (Summon 10s, Angriffe) */

 if (s.friendlyFire || s.brutal) {
  for (let i = 0; i < s.bosses.length; i++) for (let j = i+1; j < s.bosses.length; j++) {
   const A = s.bosses[i], B = s.bosses[j];
   if (!A.alive || !B.alive) continue;
   if (A.type === 'snake' || B.type === 'snake') continue;
   if (A.duelTeam !== undefined && A.duelTeam === B.duelTeam) continue; /* VS-TEAMS (#65): eigene Teammitglieder verschonen sich */
   if (Math.hypot(A.x-B.x, A.y-B.y) < A.r + B.r*.7 && A.attackCooldown <= 0) {
    damageBoss(A, 20, true); damageBoss(B, 20, true);
    A.attackCooldown = 1; B.attackCooldown = 1
   }
  }
 }

 updateTowerBeams(dt);
 updatePlayerProjectiles(dt);
 updateEnemyProjectiles(dt);
 updateFireTrails(dt);
 updateMiniPlants(dt);
 updateAcidPools(dt);
 updateShockwaves(dt);
 updateVineSweeps(dt); /* HUGO #49: Ranken schwingen bis zum Maprand */
 updatePulls(dt);
 updateCraters(dt); /* HUGO #49: Schleuder-Flug + Krater */
 updateEarthFX(dt); /* EARTH DRAGON (Hugo #70): Steine/Risse/Wurzeln/Felsen/Stampfer */
 if (s.selectedBoss === 'tankBrothers') updateTankBrothers(dt); /* TANK BROTHERS: ein Pass fuer beide + Kombi + FX */
 updateVisualEffects(dt);
 updateCatastrophes(dt); /* KATASTROPHEN (Hugo #81): Saeureregen + Tsunami */
 updateBombs(dt); /* FALLING ATOMBOMBE (Hugo #84) */
 updateSecretMap(dt); /* SECRETS-PAKET 2 (Hugo #84): Jungle/Labyrinth/Dungeon/Build */
 netTick(dt); /* ONLINE CO-OP (Hugo #75): Heartbeat + Host-Snapshots */

 updateCamera();
 s.screenShake = s.selectedBoss==='tankBrothers' ? 0 : Math.max(0, s.screenShake-dt*25); /* Tank-Fight: nie Shake */
 updateHUD();

 if (s.bossRushQueue.length > 0) {
  if (s.bosses.every(b => !b.alive)) spawnNextBossRush()
 } else if (s.bosses.filter(b => b.alive).length === 0 && (s.sgRemains || []).every(r => !r.alive)) {
  /* SLIME-GENERAL (Hugo #106): Sieg erst, wenn ALLE Ueberreste fusioniert sind */
  /* REPLAY (Hugo #57): Sieg → Aufnahme sichern, DANN endGame */
  replayWin();
  endGame(true)
 }
}

function loop(now) {
 const s = state;
 if (!s.gameRunning) return;
 // dt-Guard: Math.min(NaN,.035) waere NaN
 let dt = (now-s.last)/1000; s.last = now;
 if(!Number.isFinite(dt)||dt<=0)dt=1/60;
 dt=Math.min(dt,.035);
 dt=Math.min(dt*(s.timeScale||1),.12); /* ZEIT-TEMPO (Hugo #65): time speed <n> */
 if (!s.paused && !s.finished) {
  // KLARBLICK-Nudge: setzt alle ~0,75 s die Canvas-Groesse neu (gleicher Wert).
  // Der Minuten-Beweis (ZEUGE): der Boden kommt an, aber Safari komponiert nur die
  // ERSTE Frame und friert die Textur ein (Spawnpause als Standbild). Das
  // width-Set erzwingt eine Neuupload der Textur — billig und ortlos.
  s.texNudge=(s.texNudge||0)+1;
  if (s.texNudge>=45){
   s.texNudge=0; canvas.width=canvas.width;
   /* DOM-KICK (Hugo-Beweise #42/#43): NUR Style-Puls war zu schwach (Admin blieb
      dunkel). Hugos 'ember'-Befehl aenderte echten TEXT — genau das tun wir jetzt:
      Nullbreiten-Zeichen an/aus + Kompositionschicht-Toggle (translateZ). */
   try{
    const hn=document.getElementById('className');
    if(hn){ const base=hn.getAttribute('data-kick')||hn.textContent.replace('\u200b','');
     hn.setAttribute('data-kick',base);
     hn.textContent = hn.textContent.length===base.length ? base+'\u200b' : base }
    const st=canvas.style; st.transform = st.transform==='' ? 'translateZ(0)' : '';
    const hud=document.getElementById('hud');
    if(hud) hud.style.transform = hud.style.transform==='' ? 'translateZ(0)' : '';
    /* RE-APPEND ENTFERNT (Hugo #46 ALARM 'alle Bosse schwarz'): der #44-Re-Append
       war das GIFT — Safari toetet die Kompositionsschicht eines Canvas, das aus
       dem DOM genommen und wieder eingehaengt wurde. Einmal Admin gespielt = Canvas
       dauerhaft tot = ALLES schwarz. Nie wieder Re-Append. */
   }catch(err){}
  }
 }
 try {
  if (!s.paused) { update(dt); draw() }
 } catch (err) {
  console.error(err);
  const m = 'FEHLER: ' + (err && err.message ? err.message : String(err));
  showGameMessage(m, 99);
  showErrBox(err)
 }
 s.loopRaf = requestAnimationFrame(loop)
}

export { startGame, update, loop };

