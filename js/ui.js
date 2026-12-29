import { $ } from "./utils.js?v=153";
import { ADMIN_UNLOCK_CODE, classes, SECRET_CLASSES, G_TIER_SLOTS, versionNickname } from "./config.js?v=153";
import { setGSummonTier, setGTargetType, trySummonGSlime, G_WEAPON_LABEL } from "./general.js?v=153";
import { setHTargetType } from "./entities.js?v=153";
import { toggleMute, sfx } from "./audio.js?v=153";
import { state, accountCreate, accountLogin, accountSync, banSet, banClear } from "./state.js?v=153";
import { replayDiscard, refreshReplayUI, replayClose, replayShare, currentReplayId } from "./replay.js?v=153";
import { startParkour, stopParkour, parkourActive } from "./parkour.js?v=153";
import { startSnakeGame, stopSnakeGame } from "./snakegame.js?v=153";
import { netOp, netChat, startOnline, sendVote, sendClass, stopOnline, requestPlayer, acceptInvite, declineInvite, netListenForInvites, netConnectGlobal, netPublish } from "./net.js?v=153"; /* ONLINE CO-OP (Hugo #75/#79) */


const SAVE_KEY = 'bossrushUnlocks';

/* ONLINE CO-OP (Hugo #75): Lobby-Boss-Button -> Boss-Id */
const BOSS_OF = { selectBoss: 'slime', selectDragon: 'dragon', selectGunball: 'gunball', selectShadow: 'shadow', selectSnake: 'snake', selectPlant: 'plant', selectEarth: 'earthDragon', selectGeneral: 'slimeGeneral', selectTank: 'tankBrothers' };

function saveUnlocks() {
 try {
  const persist = { ...state.unlocks };
  delete persist.admin;
  localStorage.setItem(SAVE_KEY, JSON.stringify(persist))
 } catch (e) { /* Speicher nicht verfügbar */ }
 accountSync() /* ACCOUNTS (Hugo #79): Fortschritt auch in den Account schreiben */
}

export function loadUnlocks() {
 /* ACCOUNTS (Hugo #79): wenn ein Account geladen ist, stehen die
    Freischaltungen schon im state (Profil) — NICHT nochmal global drueberbuegeln */
 if (state.user && state.user.name) { state.unlocks.admin = false; return }
 try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) Object.assign(state.unlocks, JSON.parse(raw))
 } catch (e) { /* kaputte Daten ignorieren */ }
 try { const sd = localStorage.getItem('bossrushShadowDiff'); if (sd === 'easy' || sd === 'normal' || sd === 'hard') state.shadowDiff = sd } catch (e) { } /* Hugo #130 */
 state.unlocks.admin = false
}

export function applyUnlocksToUI() {
 /* Hugo #108: MIGRATION — wer den SLIME-GENERAL schon besiegt hat, BEVOR es die
    Klasse gab, bekommt das Unlock nachtraeglich (alte Saves kennen 'general' nicht) */
 if (state.beaten && state.beaten.slimeGeneral) state.unlocks.general = true;
 const labels = { healer: ['healerCard', 'Healer ' + String.fromCodePoint(0x1F49A)], ember: ['emberCard', 'Ember ' + String.fromCodePoint(0x1F432,0x1F525)], gunner: ['gunnerCard', 'Gunner ' + String.fromCodePoint(0x1F52B)], admin: ['adminCard', 'ADMIN ' + String.fromCodePoint(0x1F5A5,0xFE0F)], rootbinder: ['rootbinderCard', 'Wurzelbändiger ' + String.fromCodePoint(0x1FAB5)], general: ['generalCard', 'General ' + String.fromCodePoint(0x1FA96)] /* FIX #98: Karte blieb sonst GESPERRT, obwohl freigeschaltet */ };
 for (const cls of Object.keys(labels)) {
  if (!state.unlocks[cls]) continue;
  const card = $(labels[cls][0]);
  card.classList.remove('locked');
  card.querySelector('h3').textContent = labels[cls][1]
 }
 /* PEITSCHE-LOCK (Hugo #76): das Schloss-Symbol steht nur am GESPERRTEN Card
    (index.html) — freigeschaltet zeigt die Peitsche KEIN Schloss mehr. */
 const whipLabels = { whip: ['whipCard', 'Peitsche'], sauger: ['saugerCard', 'Sauger ' + String.fromCodePoint(0x1F331)] };
 for (const cls of Object.keys(whipLabels)) {
  if (!state.unlocks[cls]) continue;
  const wcard = $(whipLabels[cls][0]);
  wcard.classList.remove('locked');
  wcard.querySelector('h3').textContent = whipLabels[cls][1]
 }
 if (state.unlocks.whip) $('whipCard').classList.add('whipUnlocked');
 /* ERDDRACHE (Hugo #70): Lobby-Button gesperrt bis zum PLANT-Sieg */
 try { $('selectEarth').classList.toggle('snakeLocked', !state.unlocks.sauger) } catch (e) { }
 /* SLIME-GENERAL (Hugo #104): Lobby-Button gesperrt bis zum ERDDRACHEN-Sieg (rootbinder) */
 try { $('selectGeneral').classList.toggle('snakeLocked', !state.unlocks.rootbinder) } catch (e) { }
 try { $('selectTank').classList.toggle('snakeLocked', !state.unlocks.general) } catch (e) { } /* TANK BROTHERS erst nach SLIME-GENERAL-Sieg */
 /* SLIME-PARKOUR + SNAKE-SPIEL (Hugo #60/#61): Lobby-Buttons erst nach den Siegen */
 try { $('pkEnter').style.display = state.unlocks.parkour ? 'block' : 'none' } catch (e) { }
 try { $('sgEnter').style.display = state.unlocks.snakeGame ? 'block' : 'none' } catch (e) { }
 /* ONLINE CO-OP (Hugo #79): ONLINE-Button an JEDEM Boss, IMMER sichtbar.
    FIX: frueher replace('select','online') -> 'onlineBoss' (existiert nicht!) —
    deshalb fehlte der ONLINE-Button beim Slime. Jetzt explizite Map.
    (Solange man den Boss NICHT geschafft hat, wird online automatisch
    NUR HARD mode gespielt — net.js: myForced = !state.beaten[boss].) */
 const ONLINE_OF = { selectBoss: 'onlineSlime', selectDragon: 'onlineDragon', selectGunball: 'onlineGunball', selectShadow: 'onlineShadow', selectSnake: 'onlineSnake', selectPlant: 'onlinePlant', selectEarth: 'onlineEarth', selectGeneral: 'onlineGeneral' }; /* Hugo #124: SLIME-GENERAL auch online */
 /* Hugo #128: LEVEL-2-Bosse (snake/plant/earth/general) erst online, wenn Level 2 erreicht (wie selectSnake-Lock) */
 const L2_ONLINE = ['onlineSnake', 'onlinePlant', 'onlineEarth', 'onlineGeneral'];
 const level2Reached = !!(state.unlocks.healer && state.unlocks.ember && state.unlocks.gunner);
 for (const onId of Object.values(ONLINE_OF)) {
  try { $(onId).style.display = (L2_ONLINE.includes(onId) && !level2Reached) ? 'none' : 'block' } catch (e) { }
 }
 if (state.unlocks.healer) $('healerCard').classList.add('healerUnlocked'); /* HEALER BLAU (Hugo #57) */
 if (state.unlocks.ember) $('emberCard').classList.add('emberUnlocked');
 if (state.unlocks.gunner) $('gunnerCard').classList.add('gunnerUnlocked');
 $('selectSnake').classList.toggle('snakeLocked', !(state.unlocks.healer && state.unlocks.ember && state.unlocks.gunner));
}

/* COMMANDS IM LAUFENDEN SPIEL (Hugo #86): merkt sich, ob das Panel aus dem Kampf geoeffnet wurde */
let commandsFromGame = false;

/* ===== GLOBAL-CHAT (Hugo #83) ===== */
const CHAT_MAX = 60;
let chatToastTimer = 0;
function showChatToast(name, text) {
 try {
  const el = document.getElementById('chatToast');
  if (!el) return;
  el.textContent = String(name).toUpperCase() + ': ' + String(text).slice(0, 90);
  el.style.display = 'block';
  if (chatToastTimer) clearTimeout(chatToastTimer);
  chatToastTimer = setTimeout(() => { el.style.display = 'none' }, 4000)
 } catch (e) { }
}
/* Von net.js gerufen (fremde Nachrichten) + von der UI selbst (eigene).
   Immer in das Chat-Log; wenn der Chat-Screen zu ist, kurz unten einblenden. */
export function addChatMessage(name, text, own) {
 try {
  const log = document.getElementById('chatLog');
  if (log) {
   const row = document.createElement('div');
   row.className = 'chatMsg' + (own ? ' chatOwn' : '');
   const who = document.createElement('b');
   who.textContent = String(name).toUpperCase() + ': ';
   row.appendChild(who);
   const tx = document.createElement('span');
   tx.textContent = String(text);
   row.appendChild(tx);
   log.appendChild(row);
   while (log.children.length > CHAT_MAX) log.removeChild(log.children[0]);
   log.scrollTop = log.scrollHeight
  }
  const chatOpen = document.getElementById('chatScreen') && document.getElementById('chatScreen').classList.contains('active');
  if (!chatOpen && !own) showChatToast(name, text)
 } catch (e) { }
}

/* SUPERADMIN-BROADCAST (Hugo #82): Nachricht erscheint UNTEN bei ALLEN
   Spielern — egal ob Lobby, Screen oder Kampf (position:fixed-Banner). */
let opBannerTimer = 0;
export function showOpBanner(text) {
 try {
  const el = document.getElementById('opBanner');
  if (!el) return;
  el.textContent = String(text || '').slice(0, 140);
  el.style.display = 'block';
  if (opBannerTimer) clearTimeout(opBannerTimer);
  opBannerTimer = setTimeout(() => { el.style.display = 'none' }, 6000)
 } catch (e) { }
}

export function showScreen(id) {
 document.querySelectorAll('.screen').forEach(x => x.classList.remove('active'));
 $('game').style.display = 'none';
 $(id).classList.add('active');
 if (id === 'lobby') {
  refreshReplayUI(); /* Siege-Videos (Hugo #57) */
  /* SPIELERNAME in der Lobby (Hugo #81) */
  /* SUPERADMIN (Hugo #81): Kronen-Badge hinter dem Namen */
  try { $('lobbyUserName').textContent = state.user.name ? 'SPIELER: ' + state.user.name.toUpperCase() + (state.superAdmin ? ' \ud83d\udc51' : '') : 'NICHT EINGELOGGT' } catch (e) { }
  /* SUPERADMIN COMMANDS (Hugo #82): Lobby-Button nur fuer DUDEDUDEDUDE */
  try { $('commandsBtn').style.display = state.superAdmin ? 'block' : 'none' } catch (e) { }
 }
 if (id === 'classScreen') {
  $('classScreen').classList.toggle('slimeTheme', state.selectedBoss === 'slime');
  $('classScreen').classList.toggle('dragonTheme', state.selectedBoss === 'dragon');
  $('classScreen').classList.toggle('gunballTheme', state.selectedBoss === 'gunball');
  $('classScreen').classList.toggle('plantTheme', state.selectedBoss === 'plant');
  $('classScreen').classList.toggle('earthTheme', state.selectedBoss === 'earthDragon');
  $('classScreen').classList.toggle('generalTheme', state.selectedBoss === 'slimeGeneral');
  document.querySelectorAll('.classCard').forEach(c => c.classList.toggle('selected', c.dataset.class === (state.adminMode ? 'admin' : state.selected)))
 }
}

export function setPause(v) {
 if (state.finished) return;
 state.paused = v;
 $('overlay').style.display = v ? 'flex' : 'none';
 $('overlayTitle').textContent = 'PAUSE';
 setMultiline($('overlayText'), 'Der Kampf ist pausiert.');
 /* SCHATTEN-Schwierigkeit nur beim Tutorial-Boss anbieten — nie bei anderen Bossen */
 try {
  const sh = state.selectedBoss === 'shadow';
  const bE = $('diffEasier'), bH = $('diffHarder');
  if (bE) bE.style.display = (v && sh) ? '' : 'none';
  if (bH) bH.style.display = (v && sh) ? '' : 'none'
 } catch (e) { }
}

/* KAMPF-TEXTE IN ZEILEN (Hugo #58): lange Meldungen (Phasen-Ansagen!) werden
   an Wortgrenzen in Zeilen-Divs geteilt — nichts laeuft mehr aus dem Bildschirm */
function setMultiline(el, text, max = 48) {
 try {
  if (!el) return;
  const lines = wrapLines(text, max);
  if (lines.length <= 1) { if (el.textContent !== text) el.textContent = text; return }
  el.textContent = '';
  for (const ln of lines) {
   const d = document.createElement('div'); d.className = 'fightLine'; d.textContent = ln; el.appendChild(d)
  }
 } catch (e) { try { el.textContent = text } catch (e2) { /* leiser Notfall */ } }
}

export function showGameMessage(text, durationSeconds = Infinity) {
 state.message = { text, until: state.elapsed + durationSeconds };
 setMultiline($('gameMessage'), text, 26) /* riesige Schrift -> kurze Zeilen */
}

/* ---------- TUTORIAL-PAUSE (Hugo #57) ----------
   Bei jeder neuen Tutorial-Phase stoppt das Spiel und ein Overlay erklaert
   in EINZELNEN ZEILEN (nichts laeuft aus dem Bildschirm) mit kleiner Skizze,
   was zu tun ist. FORTSETZEN-Button startet den Kampf weiter. */
export function showTutorialPause(title, lines, sketch) {
 if (state.finished) return;
 try {
  state.paused = true;
  const box = $('tutPause'); if (!box) { state.paused = false; return }
  setText($('tutPauseTitle'), title || 'PHASE');
  const linesEl = $('tutPauseLines');
  while (linesEl.firstChild) linesEl.removeChild(linesEl.firstChild);
  for (const ln of (lines || [])) {
   const d = document.createElement('div'); d.className = 'tutLine'; d.textContent = ln; linesEl.appendChild(d)
  }
  drawTutorialSketch($('tutSketch'), sketch || 'move');
  box.style.display = 'flex'
 } catch (e) { state.paused = false } /* Overlay darf nie den Kampf einfrieren */
}

export function hideTutorialPause() {
 const box = $('tutPause');
 if (box) box.style.display = 'none';
 state.paused = false
}

/* Kleine Skizzen (Stichwort-Bilder) fuer die Tutorial-Pause */
function drawTutorialSketch(cv, kind) {
 try {
  if (!cv || typeof cv.getContext !== 'function') return;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#0a1420'; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#9fd8ff'; g.fillStyle = '#9fd8ff'; g.lineWidth = 2.5; g.lineCap = 'round';
  const P = (x, y) => [x * cv.width / 180, y * cv.height / 90];
  const stick = (x, y) => {
   g.beginPath(); g.arc(x, y - 12, 6, 0, Math.PI * 2); g.stroke(); /* Kopf */
   g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 8); g.stroke(); /* Koerper */
   g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.stroke(); /* Arme */
   g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x - 6, y + 18); g.moveTo(x, y + 8); g.lineTo(x + 6, y + 18); g.stroke() /* Beine */
  };
  const [cx, cy] = P(90, 48);
  if (kind === 'move') {
   stick(cx - 34, cy + 6);
   for (const [ax, ay] of [[-8, -10], [8, -10], [0, -16], [-14, 2], [14, 2]]) {
    const [axx, ayy] = P(cx + ax, cy + ay);
    g.beginPath(); g.moveTo(axx - 4, ayy); g.lineTo(axx + 4, ayy); g.lineTo(axx, ayy - 5); g.closePath(); g.fill()
   }
  } else if (kind === 'throw') {
   stick(cx - 40, cy + 8); g.fillStyle = '#b79aff';
   for (let k = 0; k < 3; k++) { const [sx, sy] = P(cx - 20 + k * 16, cy - 6 - k * 6); g.save(); g.translate(sx, sy); g.rotate(k); g.fillRect(-3, -3, 7, 7); g.restore() }
   g.fillStyle = '#9fd8ff'; g.font = 'bold 11px Arial'; g.fillText('WURF = UNVERWUNDBAR', P(18, 16)[0], P(18, 16)[1]); g.fillText('DANACH ANGREIFEN!', P(52, 80)[0], P(52, 80)[1])
  } else if (kind === 'towers') {
   g.fillStyle = '#8f6dff';
   for (const tx of [26, 66, 114, 154]) { const [txx, tyy] = P(tx, 22); g.fillRect(txx - 5, tyy, 10, 14); g.beginPath(); g.arc(txx, tyy - 3, 5, 0, Math.PI * 2); g.fill() }
   stick(cx, cy + 14);
   g.fillStyle = '#9fd8ff'; g.font = 'bold 11px Arial'; g.fillText('ALLE 4 TUERME ZERSTOEREN', P(14, 82)[0], P(14, 82)[1])
  } else { /* fallback: Pfeil */
   g.beginPath(); g.moveTo(cx - 30, cy); g.lineTo(cx + 30, cy); g.lineTo(cx + 20, cy - 8); g.moveTo(cx + 30, cy); g.lineTo(cx + 20, cy + 8); g.stroke()
  }
 } catch (e) { /* Skizze ist Deko */ }
}

/* ---------- LOBBY-TEXTE IN ZEILEN (Hugo #57) ----------
   Lange Boss-Beschreibungen werden an Wortgrenzen in Zeilen geteilt, damit
   nichts aus dem Bildschirm laeuft. */
export function wrapLines(txt, max = 95) {
 const words = String(txt || '').split(' '), lines = [];
 let cur = '';
 for (const w of words) {
  if (!cur) { cur = w; continue }
  if ((cur + ' ' + w).length <= max) cur += ' ' + w;
  else { lines.push(cur); cur = w }
 }
 if (cur) lines.push(cur);
 return lines
}

export function splitBossTexts(max = 95) {
 try {
  document.querySelectorAll('.bossInfo p').forEach(p => {
   const txt = (p.textContent || '').trim();
   if (p.dataset.split || txt.length < 120) return;
   p.dataset.split = '1';
   const lines = wrapLines(txt, max);
   p.textContent = '';
   for (const ln of lines) {
    const d = document.createElement('div'); d.className = 'lobbyLine'; d.textContent = ln; p.appendChild(d)
   }
  })
 } catch (e) { /* Zeilenumbruch ist Kosmetik */ }
}

export function endGame(win) {
 /* ONLINE: Todes-/Vote-Flags zuruecksetzen (Kampf ist vorbei) */
 if (state.online) { state.online.dead = false; state.online.peerDead = false; state.online.votes = [] }
 /* ONLINE CO-OP (Hugo #75): Host informiert den Client ueber das Kampf-Ende */
 if (state.online && state.online.active && state.online.role === 'host' && state.online.roomId) {
  try { import("./net.js?v=153").then(N => N.netPublish(state.online.roomId, { t: 'end', i: state.online.id || 'h', w: win ? 1 : 0 })).catch(() => { }) } catch (e) { }
 }
 /* ONLINE CO-OP (Hugo #75): geschaffte Bosse merken (ONLINE-Button-Freischaltung) */
 if (win && state.selectedBoss) {
  state.beaten[state.selectedBoss] = true;
  try { localStorage.setItem('bossrushBeaten', JSON.stringify(state.beaten)) } catch (e) { }
 }
 /* REPLAY (Hugo #57): Niederlage → Aufnahme verwerfen (Sieg wurde schon
    in main.js via replayWin gesichert) */
 if (!win) replayDiscard();
 state.finished = true; state.paused = true; $('overlay').style.display = 'flex';
 $('overlayTitle').textContent = win ? 'SIEG!' : 'BESIEGT';
 sfx(win ? 'victory' : 'defeat');
 state.kills = 0; $('kills').textContent = '0 besiegt';
 if (win && state.selectedBoss === 'shadow') { try { localStorage.setItem('bossrushTutorial', 'done') } catch (e) { } setMultiline($('overlayText'), 'Tutorial geschafft! Ab jetzt warten alle Bosse in der Lobby auf dich!') }
 if (win && state.selectedBoss === 'slime') {
  state.unlocks.healer = true;
  state.unlocks.parkour = true; /* SLIME-PARKOUR (Hugo #60) */
  setMultiline($('overlayText'), 'Alle Slime-Formen besiegt! Healer + SLIME-PARKOUR freigeschaltet (in der Lobby) — da spielst du den kleinen Slime!');
 } else if (win && state.selectedBoss === 'dragon') {
  state.unlocks.ember = true;
  setMultiline($('overlayText'), 'Der Drache wurde besiegt! EMBER FREIGESCHALTET! Der Drachenkopf als Hand kann einen 5 Sekunden langen Feuerstrahl schießen. Danach lädt er 4 Sekunden auf.');
 } else if (win && state.selectedBoss === 'gunball') {
  state.unlocks.gunner = true;
  setMultiline($('overlayText'), 'Gunball wurde besiegt! GUNNER FREIGESCHALTET! 200 HP, fünf Patronen und 40 Schaden pro Schuss. Nach fünf Schüssen lädt er fünf Sekunden nach.');
 } else if (win && state.selectedBoss === 'snake') {
  state.unlocks.whip = true;
  state.unlocks.snakeGame = true; /* SNAKE-SPIEL: das Original (Hugo #61) */
  setMultiline($('overlayText'), 'SNAKE ist besiegt! Hunger hat ihn erwischt — Level 2 geschafft! PEITSCHE FREIGESCHALTET: 220 HP, 40 Schaden, langer Linien-Peitschenschlag! UND: In der Lobby wartet jetzt das SNAKE-SPIEL (das Original) auf dich!');
 } else if (win && state.selectedBoss === 'plant') {
  state.unlocks.sauger = true;
  setMultiline($('overlayText'), 'Die Fresspflanze ist besiegt! SAUGER FREIGESCHALTET: 250 HP, grün mit Stacheln und eine Fresspflanze in der Hand, die Gegner anzieht!');
 } else if (win && state.selectedBoss === 'earthDragon') {
  state.unlocks.rootbinder = true; /* WURZELBAENDIGER (Hugo #97): die Klasse aus dem ERDDRACHEN */
  setMultiline($('overlayText'), 'Der ERDDRACHE ist besiegt! WURZELBÄNDIGER FREIGESCHALTET: 200 HP, braun mit 2 kleinen Blättern und einem HOLZSTAB, aus dem der WURZEL-BAUM sprießt — 100 Schaden und der Boss wird VERLANGSAMT (Bewegung + Angriffs-Cooldown)! 4 Sekunden Cooldown.');
 } else if (win && state.selectedBoss === 'slimeGeneral') {
  state.unlocks.general = true; /* GENERAL-Klasse (Hugo #107) + HEALER-UPGRADE */
  setMultiline($('overlayText'), 'Der SLIME-GENERAL ist besiegt! Er wollte noch angreifen, aber seine 16 Teile waren schon zu verletzt \u2014 er ist einfach zerflossen. LEVEL 2 KOMPLETT! GENERAL-KLASSE FREIGESCHALTET (Wikinger-Helm: eigene Schleime beschw\u00f6ren + schleudern) \u2014 UND der HEALER ist geupgradet: 200 HP + 4 schie\u00dfende Schleime!');
 } else if (win && state.selectedBoss === 'tankBrothers') {
  setMultiline($('overlayText'), 'DIE TANK BROTHERS SIND BESIEGT! Der Thron ist dein — LEVEL 2 KOMPLETT! ALLE BOSSE GESCHAFFT!');
 } else setMultiline($('overlayText'), win ? 'Der Boss wurde besiegt!' : 'Der Boss hat dich besiegt. Versuche es erneut!');
 applyUnlocksToUI();
 saveUnlocks();
 accountSync(); /* ACCOUNTS (Hugo #79): Sieg auch im Account speichern */
 $('resume').style.display = 'none';
 /* Hugo #134: beim SCHATTEN am Endscreen Schwierigkeit wechseln — Tod -> LEICHTER, Sieg -> SCHWERER */
 try {
  const isShadow = state.selectedBoss === 'shadow';
  const bE = $('diffEasier'), bH = $('diffHarder');
  if (bE) bE.style.display = (isShadow && !win && state.shadowDiff !== 'easy') ? 'block' : 'none';
  if (bH) bH.style.display = (isShadow && win && state.shadowDiff !== 'hard') ? 'block' : 'none'
 } catch (e) { }
}

/* ---------- ONLINE: Spectate + Neustart-Abstimmung ----------
   Stirbt ein Spieler online, endet der Kampf NICHT fuer den anderen: der Tote
   schaut zu (Spectate). Erst wenn BEIDE tot sind, duerfen sie gemeinsam per
   Vote neu starten — ein einzelner Klick auf NEU STARTEN reicht nicht. Wer zur
   Lobby geht, bricht die Abstimmung ab. */
let _startGameRef = null;
function hideShadowDiffButtons() { try { $('diffEasier').style.display = 'none'; $('diffHarder').style.display = 'none' } catch (e) { } }

export function onPlayerDead() {
 const o = state.online;
 if (o.active && o.phase === 'playing') {
  if (!o.dead) {
   o.dead = true;
   try { netPublish(o.roomId, { t: 'dead', i: o.id || 'h' }) } catch (e) { }
   showSpectateOverlay()
  }
  return
 }
 endGame(false)
}

export function showSpectateOverlay() {
 const o = state.online;
 $('overlay').style.display = 'flex';
 $('overlayTitle').textContent = 'BESIEGT';
 setMultiline($('overlayText'), 'Du schaust jetzt ' + ((o.peer && o.peer.n) ? String(o.peer.n).toUpperCase() : 'dem MITSPIELER') + ' zu. Warte, bis der Kampf entschieden ist — oder geh zur Lobby.');
 $('resume').style.display = 'none';
 $('restart').style.display = 'none';
 $('toLobby').style.display = 'block';
 hideShadowDiffButtons()
}

export function showRestartVote() {
 const o = state.online;
 $('overlay').style.display = 'flex';
 $('overlayTitle').textContent = 'BEIDE BESIEGT';
 setMultiline($('overlayText'), 'Neustart nur gemeinsam: BEIDE muessen abstimmen (Klick auf NEU STARTEN = deine Stimme). Zur Lobby = Abstimmung abbrechen.');
 $('resume').style.display = 'none';
 $('toLobby').style.display = 'block';
 $('restart').style.display = 'block';
 hideShadowDiffButtons();
 updateRestartVoteUI()
}

export function updateRestartVoteUI() {
 const o = state.online, b = $('restart');
 if (!b) return;
 const n = (o.votes || []).length;
 b.textContent = 'NEU STARTEN (' + n + '/2)' + (((o.votes || []).includes(o.id)) ? ' — WARTE AUF ANDEREN…' : '')
}

export function sendRestartVote() {
 const o = state.online;
 if (!o.active || o.phase !== 'playing') return;
 if (!(o.votes || []).includes(o.id)) {
  o.votes = (o.votes || []).concat([o.id]);
  try { netPublish(o.roomId, { t: 'vote', i: o.id || 'h' }) } catch (e) { }
 }
 updateRestartVoteUI();
 maybeRestart()
}

export function onPeerDead() {
 const o = state.online;
 o.peerDead = true;
 if (o.dead) showRestartVote();
 else showGameMessage('MITSPIELER IST BESIEGT — DU KAEMPFST ALLEIN WEITER!', 3)
}

export function onPeerVote(i) {
 const o = state.online;
 if (i && !(o.votes || []).includes(i)) o.votes = (o.votes || []).concat([i]);
 updateRestartVoteUI();
 maybeRestart()
}

export function onVoteCancel() {
 state.online.votes = [];
 updateRestartVoteUI();
 try { showGameMessage('NEUSTART-ABSTIMMUNG ABGEBROCHEN', 2.5) } catch (e) { }
}

function maybeRestart() {
 const o = state.online;
 const all = (o.votes || []).includes(o.id) && o.peerId && (o.votes || []).includes(o.peerId);
 if (all) restartNow()
}

export function restartNow() {
 const o = state.online;
 o.dead = false; o.peerDead = false; o.votes = [];
 try { $('overlay').style.display = 'none' } catch (e) { }
 if (_startGameRef) _startGameRef()
}

function onRestartClicked() {
 const o = state.online;
 if (o.active && o.phase === 'playing' && o.dead) { sendRestartVote(); return }
 if (_startGameRef) _startGameRef()
}

/* BECOMALL (Hugo #81): alles freischalten, als haette man alles geschafft */
export function unlockEverything() {
 for (const k of ['healer', 'ember', 'gunner', 'whip', 'sauger', 'rootbinder', 'general', 'snakeGame', 'parkour']) state.unlocks[k] = true; /* rootbinder (Hugo #97) */
 state.unlocks.admin = true;
 for (const b of ['shadow', 'slime', 'dragon', 'gunball', 'snake', 'plant', 'earthDragon', 'slimeGeneral']) state.beaten[b] = true;
 try { localStorage.setItem('bossrushBeaten', JSON.stringify(state.beaten)) } catch (e) { }
 applyUnlocksToUI();
 saveUnlocks();
}

/* ACCOUNTS (Hugo #79): vor der Lobby muss ein Account existieren —
   sonst kommt zuerst der ACCOUNT-Screen (erstellen oder einloggen) */
function enterLobby() {
 if (state.user && state.user.name) showScreen('lobby');
 else showScreen('accountScreen')
}

export function backToLobby() {
 /* ONLINE: Lobby = Neustart-Abstimmung abbrechen */
 if (state.online.active && state.online.phase === 'playing') {
  try { netPublish(state.online.roomId, { t: 'voteCancel', i: state.online.id || 'h' }) } catch (e) { }
  state.online.votes = [];
 }
 state.gameRunning = false; $('overlay').style.display = 'none';
 state.kills = 0; $('kills').textContent = '0 besiegt';
 enterLobby()
}

/* ---------- ONLINE-SCREEN-ANSICHTEN (Hugo #79) ---------- */
const BOSS_NAMES_UI = { slime: 'SLIME', dragon: 'DRACHE', gunball: 'GUNBALL', shadow: 'SCHATTEN', snake: 'SNAKE', plant: 'PFLANZE', earthDragon: 'ERDDRACHE', slimeGeneral: 'SLIME-GENERAL' };

/* ONLINE-Druck: es wird noch NICHT gesucht — erst Auswahl (zufaellig / Spieler eingeben) */
export function showOnlineSetup(boss) {
 /* Hugo #128: Level-2-Boss ohne Level 2 nicht online spielbar */
 const L2_BOSSES = ['snake', 'plant', 'earthDragon', 'slimeGeneral'];
 if (L2_BOSSES.includes(boss) && !(state.unlocks.healer && state.unlocks.ember && state.unlocks.gunner)) {
  showGameMessage('LEVEL 2 NOCH NICHT ERREICHT — erst SNAKE freischalten (SOLO)!', 2.5);
  return
 }
 state.selectedBoss = boss;
 try { $('onlineBossLabel').textContent = 'ONLINE: ' + (BOSS_NAMES_UI[boss] || String(boss).toUpperCase()) } catch (e) { }
 showOnlineHome();
 showScreen('onlineScreen')
}

export function showOnlineHome() {
 try { $('onlineHome').style.display = 'block' } catch (e) { }
 try { $('onlineClassPick').style.display = 'none' } catch (e) { }
 try { $('onlineInviteAsk').style.display = 'none' } catch (e) { }
 try { $('voteNormal').style.display = 'none' } catch (e) { }
 try { $('voteHard').style.display = 'none' } catch (e) { }
 try { $('onlineStatus').textContent = 'WIE WILLST DU SUCHEN?' } catch (e) { }
}

/* Einkommende Anfrage (Direct-Invite): annehmen oder ablehnen */
export function showInviteAsk(name, boss) {
 try { $('onlineHome').style.display = 'none' } catch (e) { }
 try { $('onlineClassPick').style.display = 'none' } catch (e) { }
 try { $('onlineInviteAsk').style.display = 'flex' } catch (e) { }
 try { $('onlineBossLabel').textContent = 'ANFRAGE VON ' + String(name || 'SPIELER').toUpperCase() + ' — ' + (BOSS_NAMES_UI[boss] || String(boss || '').toUpperCase()) } catch (e) { }
 try { $('onlineStatus').textContent = String(name || 'SPIELER').toUpperCase() + ' WILL MIT DIR DEN BOSS MACHEN!' } catch (e) { }
 showScreen('onlineScreen')
}

/* KLASSEN-PHASE (Hugo #79): Klasse waehlen — faust IMMER, plus alle
   freigeschalteten Klassen. Der Mitspieler sieht die Wahl live. */
export function showClassPick() {
 try { $('onlineHome').style.display = 'none' } catch (e) { }
 try { $('onlineInviteAsk').style.display = 'none' } catch (e) { }
 try { $('onlineClassPick').style.display = 'block' } catch (e) { }
 try { $('voteNormal').style.display = 'none' } catch (e) { }
 try { $('voteHard').style.display = 'none' } catch (e) { }
 const box = $('onlineClassBtns');
 if (!box) return;
 while (box.firstChild) box.removeChild(box.firstChild);
 const unlocked = ['faust'].concat(Object.keys(state.unlocks).filter(k => state.unlocks[k] && classes[k]));
 /* SECRET-KLASSEN (Hugo #81): nur der Superadmin sieht + waehlt sie */
 if (state.superAdmin) for (const sc of SECRET_CLASSES) if (!unlocked.includes(sc)) unlocked.push(sc);
 /* ONLINE-AUSWAHL WIE IM SOLO (Hugo #88): echte KLASSENKARTEN (Icon, Name,
    HP/Schaden, Beschreibung) statt einfacher Buttons — exakt derselbe Look
    wie im KLASSENWAHL-Screen, wenn man alleine spielt. */
 for (const cls of unlocked) {
  const c = classes[cls];
  const card = document.createElement('div');
  card.className = 'classCard onlineClassBtn' + (state.selected === cls ? ' selected' : '');
  const ic = document.createElement('div'); ic.className = 'classIcon'; ic.textContent = c.icon || '';
  const h = document.createElement('h3'); h.textContent = c.name;
  const st = document.createElement('p'); st.className = 'stats';
  st.textContent = c.hp + ' HP \u00b7 ' + (cls === 'healer' ? 'Heiltrank +75' : cls === 'ember' ? 'Feuerstrahl 5s' : cls === 'gunner' ? '5 Patronen \u00b7 ' + c.damage + ' Schaden' : c.damage + ' Schaden');
  const d = document.createElement('p'); d.textContent = ONLINE_CLASS_DESC[cls] || '';
  card.appendChild(ic); card.appendChild(h); card.appendChild(st); card.appendChild(d);
  card.onclick = () => { showClassPickDone(cls); sendClass(cls) };
  box.appendChild(card)
 }
}

/* Kurz-Beschreibungen fuer die Online-Klassenkarten (Solo-Texte, kompakt) */
const ONLINE_CLASS_DESC = {
 faust: 'Pure Faeuste. 0,5 Sekunden Cooldown.',
 archer: 'Fernkampf. 2 Sekunden Angriffscooldown.',
 sword: '1 Sekunde Cooldown. Schneller Dash.',
 tank: 'Langsam und robust. 50% Resistenz.',
 assassin: 'Sehr schnell. Kurze Reichweite.',
 whip: 'Langer Linien-Peitschenschlag. Weiter Dash.',
 sauger: 'Zunge zieht Gegner an. Kaut beim Angriff.',
 rootbinder: 'Holzstab: WURZEL-BAUM spriesst am Boss — 100 Schaden + Boss VERLANGSAMT (4s Cooldown).',
 healer: 'Heilung alle 30 Sekunden. Kein Angriff.',
 general: 'Eigene Schleime beschwoeren (max 8) und mit 4 Waffen schleudern (1-4), T transformiert, H heilt.',
 ember: 'Drachenkopf: 5s Feuerstrahl, 4s Aufladung.',
 gunner: 'Schießt in Blickrichtung. 5s Nachladen.',
 phantom: 'SECRET (Superadmin): sehr schnell, Doppelmesser.',
 titan: 'SECRET (Superadmin): 900 HP, brachial.'
};

function showClassPickDone(cls) {
 try { $('onlineClassPick').style.display = 'none' } catch (e) { }
 try { $('onlineStatus').textContent = 'DEINE KLASSE: ' + classes[cls].name + ' — WARTE AUF DEN ANDEREN ...' } catch (e) { }
}

// Schreibt einen Text nur, wenn er sich wirklich geaendert hat (kein DOM-Churn).
function setText(el, val) {
 if (el && el.textContent !== val) el.textContent = val
}

// Cooldown-Zeile des Spieler-HUDs.
function getCooldownEl(s) { return $('attackCooldownText') }
function getCooldownText(s) {
 /* EARTH DRAGON (Hugo #70): EINGEFROREN — keine Bewegung, kein Angriff, kein Dash */
 if (s.frozenT > 0) return 'EINGEFROREN! ' + Math.ceil(s.frozenT) + 's';
 if (s.selected === 'ember') return s.emberBeamTimer > 0 ? 'FEUERSTRAHL ' + Math.max(0, s.emberBeamTimer).toFixed(1) + 's' : s.emberCooldown > 0 ? 'AUFLADEN ' + s.emberCooldown.toFixed(1) + 's' : 'FEUERSTRAHL BEREIT';
 if (s.selected === 'healer') return s.healerHealCooldown > 0 ? 'HEILUNG IN ' + s.healerHealCooldown.toFixed(1) + 's' : 'HEILUNG BEREIT';
 if (s.selected === 'gunner') return s.gunnerReload > 0 ? 'NACHLADEN ' + s.gunnerReload.toFixed(1) + 's' : 'PATRONEN: ' + s.gunnerAmmo + '/5';
 return s.attackTimer > 0 ? 'ANGRIFF IN ' + s.attackTimer.toFixed(1) + 's' : 'ANGRIFF BEREIT'
}

// Cache der Bossleisten: bleibt zwischen den Frames bestehen, wird nur bei
// Aenderung der Boss-Menge (Spawn/Tod) neu aufgebaut.
let barCache = []; // { boss, row, label, fill }

export function updateHUD() {
 const s = state, p = s.player;
 /* Hugo #135: General/Healer HUD — Schleim-Anzahl + Beschwör-Cooldown + Auswahl-Buttons */
 try {
  const gH = $('gHud'), hH = $('hHud');
  if (gH) gH.style.display = (s.selected === 'general' && s.gameRunning) ? 'block' : 'none';
  if (hH) hH.style.display = (s.selected === 'healer' && s.gameRunning) ? 'block' : 'none';
  const sb = $('summonBtn'); if (sb) sb.style.display = (s.selected === 'general' && s.gameRunning) ? '' : 'none'; /* Hugo #137 */
  const al = $('attackLabel'); if (al) al.textContent = s.selected === 'ember' ? 'FEUERSTRAHL' : s.selected === 'gunner' ? 'SCHUSS' : s.selected === 'general' ? 'SCHLEUDERN \u00b7 ' + (G_WEAPON_LABEL[s.gFlingWeapon] || 'PISTOLE') : 'ANGRIFF'; /* immer passend zur aktuellen Klasse */
  if (gH && s.selected === 'general') {
   const alive = (s.gSlimes || []).filter(g => g.alive).length;
   const used = (s.gSlimes || []).reduce((n, g) => n + (G_TIER_SLOTS[g.tier || 1] || 0), 0);
   setText($('gSlimeCount'), 'SCHLEIME ' + alive + ' · SLOTS ' + used + '/8');
   setText($('gSummonCd'), (s.gSummonCd || 0) > 0 ? 'BESCHWÖREN: ' + Math.ceil(s.gSummonCd) + 's' : 'BESCHWÖREN: BEREIT (G)');
  }
  /* Hugo #136/#137: nur Ziel-TYP-Optionen anzeigen, die es GERADE in diesem Bosskampf gibt (beide Reihen) */
  const present = new Set(['all']);
  for (const b of (s.bosses || [])) if (b.alive && !b.hidden) present.add(b.type);
  for (const t of (s.infernoTowers || [])) if (!t.destroyed) present.add('tower');
  for (const q of (s.smallSnakes || [])) if (!q.destroyed) present.add('smallSnake');
  for (const m of (s.miniPlants || [])) present.add('miniPlant');
  document.querySelectorAll('.gTypeBtn,.hTypeBtn').forEach(b => { b.style.display = present.has(b.dataset.t) ? '' : 'none' });
 } catch (e) { }
 /* HARD-MODE-BADGE (Hugo #88): man sieht IMMER, ob der Kampf hard ist —
    online war vorher unklar, welcher Modus wirklich läuft. */
 try { const hb = $('hardBadge'); if (hb) hb.style.display = (s.hardMode && s.gameRunning) ? 'block' : 'none' } catch (e) { }
 if (p) {
  const pw = p.hp / p.maxHp * 100 + '%';
  if ($('playerHPFill').style.width !== pw) $('playerHPFill').style.width = pw;
  setText($('playerHPText'), Math.ceil(p.hp) + ' / ' + p.maxHp + ' HP');
 }

 /* COMMANDS IM KAMPF (Hugo #86): Knopf nur fuer den Superadmin waehrend des Spiels */
 const gc = $('gameCommands');
 if (gc) gc.style.display = (state.superAdmin && state.gameRunning) ? 'block' : 'none';

 /* BAU-MAP (Hugo #84): AUSTESTEN-Knopf nur sichtbar, wenn die BAU-MAP aktiv ist */
 const bt = $('buildTest');
 if (bt) {
  const show = !!(s.secretMap === 'build' && s.buildMode && s.gameRunning);
  bt.style.display = show ? 'block' : 'none';
  if (show && s.buildMode.testing) bt.textContent = '■ WEITER-BAUEN'; else bt.textContent = '▶ AUSTESTEN'
 }

 const msg = $('gameMessage');
 if (s.message.until !== Infinity && s.elapsed >= s.message.until && msg.textContent !== '') msg.textContent = '';

 setText(getCooldownEl(s), getCooldownText(s));

 const living = s.bosses.filter(b => b.alive && !b.hidden); /* DUNGEON (Hugo #84): verschwundener Boss keine Leiste */
 const BOSS_NAMES = { slime: 'SLIME', dragon: 'DRACHE', gunball: 'GUNBALL', shadow: 'SCHATTEN', snake: 'Snake', snakeSkin: 'DIE HAUT', plant: 'PFLANZE', earthDragon: 'ERDDRACHE', nexus: 'NEXUS', slimeGeneral: 'SLIME-GENERAL', sgMinion: 'MINION', sgBig: 'KOLOSS', sgHuge: 'RIESE', sgMega: 'MEGA' };
 const barsArea = $('bossBars');
 /* SLIME-GENERAL (Hugo #105): bei VIELEN lebenden Bossen (16 Minions!) kompakte
    MINI-Leisten statt einer riesigen Leiste pro Boss */
 const manyBosses = living.length > 4;
 if (barsArea.classList) barsArea.classList.toggle('mini', manyBosses);
 const bossHud = $('bossHUD'); if (bossHud && bossHud.classList) bossHud.classList.toggle('mini', manyBosses);
 // HAUT-HUD (Hugo-Fix 'unsterbliche Haut'): Die Haut bekommt ihre EIGENE Leiste,
 // damit ihr Schaden sichtbar ist — vorher wirkte sie unsterblich, weil ihre 500
 // HP nirgends angezeigt wurden.
 const barBosses = living;
 // SAFARI-SCHUTZ: Die Leisten werden NICHT mehr jeden Frame neu gebaut (60
 // DOM-Rueckbaeue pro Sekunde waren der prime-Verdaechtige fuer den schwarzen
 // Bildschirm auf dem iPad). Neu bauen NUR, wenn sich die Menge der lebenden
 // Boss-Objekte aendert (Spawn/Tod) — sonst nur Breite + Label aktualisieren.
 const sameSet = barCache.length === barBosses.length && barBosses.every((b, i) => barCache[i] && barCache[i].boss === b);
 if (!sameSet) {
  while (barsArea.firstChild) barsArea.removeChild(barsArea.firstChild);
  barCache = barBosses.map(b => {
   const row = document.createElement('div'); row.className = 'bossBarRow';
   const label = document.createElement('div'); label.className = 'bossBarLabel'; label.textContent = BOSS_NAMES[b.type] || b.type.toUpperCase();
   const bar = document.createElement('div'); bar.className = 'bossHP';
   const fill = document.createElement('div'); fill.className = 'bossHPFill'; fill.style.width = (b.maxHp ? b.hp / b.maxHp * 100 : 0) + '%';
   bar.appendChild(fill); row.appendChild(label); row.appendChild(bar);
   barsArea.appendChild(row);
   return { boss: b, row, label, fill };
  });
 }
 for (let i = 0; i < barBosses.length && i < barCache.length; i++) {
  const c = barCache[i], b = barBosses[i];
  if (!c || c.boss !== b) continue;
  const w = (b.maxHp ? b.hp / b.maxHp * 100 : 0) + '%';
  if (c.fill.style.width !== w) c.fill.style.width = w;
  const name = BOSS_NAMES[b.type] || b.type.toUpperCase();
  if (c.label.textContent !== name) c.label.textContent = name;
 }
 const bossTypes = [...new Set(living.map(b => b.type))];
 if (bossTypes.length > 1) {
  setText($('bossName'), bossTypes.map(t => BOSS_NAMES[t]).join(' + '));
  setText($('bossCount'), living.length + ' BOSSE AKTIV')
 } else if (bossTypes.length === 1) {
  setText($('bossName'), BOSS_NAMES[bossTypes[0]]);
  const d = living.find(b => b.type === 'dragon'), g = living.find(q => q.type === 'gunball'), sh = living.find(q => q.type === 'shadow'), sn = living.find(q => q.type === 'snake'), sk = living.find(q => q.type === 'snakeSkin'), pl = living.find(q => q.type === 'plant'), eb = living.find(q => q.type === 'earthDragon');
  if (pl) setText($('bossCount'), pl.burrowed ? 'VERGRABEN' : 'ANGRIFF — IMMER ANGREIFBAR!'); /* Schild entfernt (Hugo #55) */
  else if (d) setText($('bossCount'), d.mode === 'exhausted' ? 'ERSCHÖPFT — ' + Math.ceil(d.exhaustedTimer) + 's VERWUNDBAR' : d.mode === 'fireDash' ? 'DRACHEN ATEM!' : d.mode === 'beamCharge' ? 'INFERNO STRAHL — AUFLADEN' : d.mode === 'beamActive' ? 'INFERNO STRAHL!' : 'UNVERWUNDBAR — ' + s.infernoTowers.filter(t => !t.destroyed).length + ' TÜRME AKTIV');
  else if (g) setText($('bossCount'), g.mode === 'vulnerable' ? 'VERWUNDBAR — ' + Math.ceil(g.phaseTimer) + 's' : `ANGRIFF — ${Math.ceil(g.phaseTimer)}s · ${g.attackName || 'WAFFEN BEREIT'}`);
  else if (sh) setText($('bossCount'), sh.mode === 'throwing' ? 'WIRFT — UNVERWUNDBAR · ' + Math.ceil(sh.throwTimer) + 's' : sh.mode === 'guarded' ? 'UNVERWUNDBAR — ' + s.infernoTowers.filter(t => !t.destroyed).length + ' TÜRME AKTIV' : sh.mode === 'vulnerable' ? 'VERWUNDBAR — ' + Math.ceil(sh.vulnerTimer) + 's' : 'PHASE ' + sh.phase);
  else if (sk) setText($('bossCount'), sk.mode === 'sprint' ? 'SPRINT!' : sk.mode === 'circle' ? 'UMKREIST DICH — ' + Math.ceil(sk.hp) + ' HP' : 'JAGT DICH — ' + Math.ceil(sk.hp) + ' HP');
  else if (sn) setText($('bossCount'), sn.segments + (sn.segments === 1 ? ' SEGMENT ÜBRIG' : ' SEGMENTE ÜBRIG'));
  else if (eb) setText($('bossCount'), eb.shield > 0 ? 'RANKENSCHILD — HEILT SICH!' : eb.earthVulnerable ? 'VERWUNDBAR!' : 'UNVERWUNDBAR — ' + s.infernoTowers.filter(t => !t.destroyed).length + ' TÜRME AKTIV');
 else setText($('bossCount'), living.length + ' Schleim' + (living.length === 1 ? '' : 'e') + ' verbleibend');
 /* Hugo #129: ANGRIFFS-Indikator — wann greift der Boss als Naechstes an (blinkt; landet so auch im Video-HUD) */
 const atk = living.find(b => b.type === 'shadow' && ((b.windup > 0) || (b.beamWarn > 0) || (Number.isFinite(b.attackCooldown) && b.attackCooldown > 0 && b.attackCooldown < 1.3))); /* Hugo #130: ANGRIFF-Warnung NUR beim SCHATTEN */
 if (atk) setText($('bossCount'), (Math.floor(s.elapsed * 4) % 2 ? '⚠ ANGRIFF IM ANMARSCH!' : '‼ ANGRIFF ‼') + ' — ' + ($('bossCount').textContent || ''))
 }
}

export function attachUI({ startGame }) {
 _startGameRef = startGame;
 splitBossTexts(); /* Lobby-Texte in Zeilen (Hugo #57) */
 /* BUILD-LABEL unten in der Lobby (level 2): immer die ECHT geladene Version
    aus dem ?v= des main.js-Tags + Spitznamen — nie mehr ein hartkodierter Stand */
 try {
  const bl = $('buildLabel');
  const src = (document.querySelector('script[type="module"]') || {}).src || '';
  const m = src.match(/[?&]v=([A-Za-z0-9.\-]+)/);
  if (bl) bl.textContent = 'BUILD: SNAKE-EDITON ' + (m ? m[1] : '?') + ' · ' + versionNickname(m ? m[1] : '?');
 } catch (e) { /* Label ist rein kosmetisch */ }
 $('tutResume').onclick = hideTutorialPause; /* Tutorial-Phase fortsetzen */
 $('replayClose').onclick = replayClose; /* Video-Anzeige schliessen */
 try { $('replayShare').onclick = () => replayShare(currentReplayId) } catch (e) { } /* Hugo #128: Video teilen/download */
 /* Hugo #134: Endscreen-Schwierigkeit — Klick wechselt Diff (persistiert) und startet den Shadow-Kampf neu */
 const switchShadowDiff = (mode) => {
  state.shadowDiff = mode;
  try { localStorage.setItem('bossrushShadowDiff', mode) } catch (e) { }
  try { $('overlay').style.display = 'none' } catch (e) { }
  startGame()
 };
 try { $('diffEasier').onclick = () => switchShadowDiff('easy') } catch (e) { }
 try { $('diffHarder').onclick = () => switchShadowDiff('hard') } catch (e) { }
 /* Hugo #135-#138: General/Healer Buttons — STATISCH verdrahtet, zuverlaessig */
 try {
  document.querySelectorAll('.gTierBtn').forEach(b => b.onclick = () => setGSummonTier(+b.dataset.t));
  document.querySelectorAll('.gTypeBtn').forEach(b => b.onclick = () => setGTargetType(b.dataset.t));
  const sb = $('summonBtn'); if (sb) sb.onclick = () => trySummonGSlime();
  document.querySelectorAll('.hTypeBtn').forEach(b => b.onclick = () => { setHTargetType(b.dataset.t); document.querySelectorAll('.hTypeBtn').forEach(x => x.classList.toggle('sel', x === b)) })
 } catch (e) { }
 $('selectBoss').onclick = () => { state.selectedBoss = 'slime'; showScreen('classScreen') };
 $('selectDragon').onclick = () => { state.selectedBoss = 'dragon'; showScreen('classScreen') };
 $('selectGunball').onclick = () => { state.selectedBoss = 'gunball'; showScreen('classScreen') };
 $('selectShadow').onclick = () => { state.selectedBoss = 'shadow'; showScreen('classScreen') };
 /* Hugo #130: SCHATTEN-Schwierigkeit waehlen (persistiert) + direkt in den Kampf */
 const pickShadowDiff = (mode) => {
  state.shadowDiff = mode;
  try { localStorage.setItem('bossrushShadowDiff', mode) } catch (e) { }
  state.selectedBoss = 'shadow';
  showScreen('classScreen')
 };
 try { $('sdEasy').onclick = () => pickShadowDiff('easy') } catch (e) { }
 try { $('sdNormal').onclick = () => pickShadowDiff('normal') } catch (e) { }
 try { $('sdHard').onclick = () => pickShadowDiff('hard') } catch (e) { }
 try { /* gewaehlte Stufe markieren */
  const mark = () => { for (const [id, m] of [['sdEasy', 'easy'], ['sdNormal', 'normal'], ['sdHard', 'hard']]) { const el = $(id); if (el) el.style.outline = (state.shadowDiff === m ? '2px solid #37e0ff' : 'none') } };
  mark()
 } catch (e) { }
 $('selectSnake').onclick = () => {
  if (!(state.unlocks.healer && state.unlocks.ember && state.unlocks.gunner)) return;
  state.selectedBoss = 'snake'; showScreen('classScreen')
 };
 $('selectPlant').onclick = () => {
  /* PLANT = Level 2 Boss #2: erst nach dem SNAKE-Sieg (Peitsche) waehlbar */
  if (!state.unlocks.whip) return;
  state.selectedBoss = 'plant'; showScreen('classScreen')
 };
 $('selectEarth').onclick = () => {
  /* EARTH DRAGON (Hugo #70) = Level 2 Boss #3: erst nach dem PLANT-Sieg (Sauger) waehlbar */
  if (!state.unlocks.sauger) return;
  state.selectedBoss = 'earthDragon'; showScreen('classScreen')
 };
 $('selectGeneral').onclick = () => {
  /* SLIME-GENERAL (Hugo #104) = Level 2 Boss #4: erst nach dem ERDDRACHEN-Sieg (Wurzelbaendiger) waehlbar */
  if (!state.unlocks.rootbinder) return;
  state.selectedBoss = 'slimeGeneral'; showScreen('classScreen')
 };
 $('selectTank').onclick = () => {
  /* TANK BROTHERS = FINALER Level-2-Boss: erst nach dem SLIME-GENERAL-Sieg (General-Klasse) waehlbar */
  if (!state.unlocks.general) return;
  state.selectedBoss = 'tankBrothers'; showScreen('classScreen')
 };
 /* ONLINE CO-OP (Hugo #79): ONLINE-Button zeigt ERST die Auswahl
    (zufaellig / Spieler eingeben) — gesucht wird noch NICHT! */
 const ONLINE_BTN = { onlineShadow: 'shadow', onlineSlime: 'slime', onlineDragon: 'dragon', onlineGunball: 'gunball', onlineSnake: 'snake', onlinePlant: 'plant', onlineEarth: 'earthDragon', onlineGeneral: 'slimeGeneral' }; /* Hugo #124 */
 for (const [btnId, boss] of Object.entries(ONLINE_BTN)) {
  const el = $(btnId);
  if (el) el.onclick = () => showOnlineSetup(boss)
 }
 try {
  $('onlineRandom').onclick = () => startOnline(state.selectedBoss, { mode: 'random' })
 } catch (e) { }
 try {
  $('onlineInvite').onclick = () => {
   const inp = $('onlinePlayerInput');
   requestPlayer(inp ? inp.value : '', state.selectedBoss)
  }
 } catch (e) { }
 try { $('onlineAccept').onclick = () => acceptInvite() } catch (e) { }
 try { $('onlineDecline').onclick = () => declineInvite() } catch (e) { }
 try { $('voteNormal').onclick = () => sendVote(false) } catch (e) { }
 try { $('voteHard').onclick = () => sendVote(true) } catch (e) { }
 try { $('onlineLeave').onclick = () => { stopOnline(); enterLobby() } } catch (e) { }
 /* ===== SUPERADMIN COMMANDS (Hugo #82): Lobby-Panel ===== */
 try {
  const cmdNote = t => { const el = $('cmdMsg'); if (el) el.textContent = t };
  const opTarget = () => (($('cmdTarget') && $('cmdTarget').value) || '').trim() || 'all';
  const guard = fn => () => { if (!state.superAdmin) { cmdNote('NUR FUER DEN SUPERADMIN!'); return } fn() };
  /* COMMANDS AUCH IM LAUFENDEN SPIEL (Hugo #86): der Knopf im Kampf pausiert
     und oeffnet DASSELBE Panel — ZURUECK kehrt dann in den Pausierten Kampf zurueck */
  $('commandsBtn').onclick = () => { commandsFromGame = false; cmdNote(''); showScreen('commandsScreen') };
  $('gameCommands').onclick = () => { if (!state.superAdmin) return; commandsFromGame = true; setPause(true); cmdNote(''); showScreen('commandsScreen') };
  $('commandsBack').onclick = () => {
   if (commandsFromGame) {
    commandsFromGame = false;
    $('commandsScreen').classList.remove('active');
    $('game').style.display = 'block';
    setPause(false);
   } else showScreen('lobby')
  };
  $('opLoadMap').onclick = guard(() => { const mp = $('cmdMap').value; netOp(opTarget(), 'secret', [mp]); cmdNote('MAP ' + mp.toUpperCase() + ' \u2192 ' + opTarget().toUpperCase()) });
  $('opForceBoss').onclick = guard(() => { const b = $('cmdBoss').value; netOp(opTarget(), 'forceboss', [b]); cmdNote('BOSS ERZWUNGEN: ' + b.toUpperCase() + ' \u2192 ' + opTarget().toUpperCase()) });
  $('opForceClass').onclick = guard(() => { const c = $('cmdClass').value; netOp(opTarget(), 'forceclass', [c]); cmdNote('KLASSE ERZWUNGEN: ' + c.toUpperCase() + ' \u2192 ' + opTarget().toUpperCase()) });
  $('opSpawnBoss').onclick = guard(() => { const b = $('cmdBoss').value; netOp(opTarget(), 'spawnboss', [b]); cmdNote('BOSS BESCHWOREN: ' + b.toUpperCase() + ' \u2192 ' + opTarget().toUpperCase()) });
  $('opMorph').onclick = guard(() => { const b = $('cmdBoss').value; netOp(opTarget(), 'morph', [b]); cmdNote('MORPH: ' + b.toUpperCase() + ' \u2192 ' + opTarget().toUpperCase()) });
  $('opHeal').onclick = guard(() => { netOp(opTarget(), 'heal', []); cmdNote('HEILTRANK \u2192 ' + opTarget().toUpperCase()) });
  $('opHealNuke').onclick = guard(() => { netOp(opTarget(), 'healnuke', []); cmdNote('HEIL-ATOMBOMBE \u2192 ' + opTarget().toUpperCase()) });
  $('opNuke').onclick = guard(() => { netOp(opTarget(), 'nuke', []); cmdNote('ATOMBOMBE \u2192 ' + opTarget().toUpperCase()) });
  $('opTsunami').onclick = guard(() => { netOp(opTarget(), 'tsunami', []); cmdNote('TSUNAMI \u2192 ' + opTarget().toUpperCase()) });
  $('opAcid').onclick = guard(() => { netOp(opTarget(), 'acid', []); cmdNote('SAEUREREGEN \u2192 ' + opTarget().toUpperCase()) });
  $('opSecretMap').onclick = guard(() => { netOp(opTarget(), 'secret', ['map']); cmdNote('SECRET MAP \u2192 ' + opTarget().toUpperCase()) });
  $('opSecretBoss').onclick = guard(() => { netOp(opTarget(), 'secret', ['boss']); cmdNote('SECRET BOSS \u2192 ' + opTarget().toUpperCase()) });
  $('opBan').onclick = guard(() => {
   const n = ($('banName').value || '').trim(), mins = Math.max(1, Number($('banMin').value) || 10);
   if (!n) { cmdNote('BITTE EINEN NAMEN EINTRAGEN'); return }
   banSet(n, mins); netOp(n, 'selfban', [mins]);
   cmdNote('GEBANNT: ' + n.toUpperCase() + ' FUER ' + mins + ' MINUTEN')
  });
  $('opUnban').onclick = guard(() => {
   const n = ($('banName').value || '').trim();
   if (!n) { cmdNote('BITTE EINEN NAMEN EINTRAGEN'); return }
   banClear(n); netOp(n, 'selfunban', []);
   cmdNote('ENTBANNT: ' + n.toUpperCase())
  });
  const sendMsg = () => {
   const txt = (($('msgText') && $('msgText').value) || '').trim();
   if (!txt) { cmdNote('BITTE EINE NACHRICHT SCHREIBEN'); return }
   netOp(opTarget(), 'msg', [txt]);
   if ($('msgText')) $('msgText').value = '';
   cmdNote('NACHRICHT GESENDET \u2192 ' + opTarget().toUpperCase())
  };
  $('opSendMsg').onclick = guard(sendMsg);
  $('msgText').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') { e.preventDefault(); guard(sendMsg)() } })
 } catch (e) { }
 /* ===== GLOBAL-CHAT (Hugo #83) ===== */
 try {
  const sendChat = () => {
   const inp = $('chatInput'), st = $('chatStatus');
   const txt = ((inp && inp.value) || '').trim().slice(0, 140);
   if (st) st.textContent = '';
   if (!txt) return;
   if (!state.user.name) { if (st) st.textContent = 'ERST EINLOGGEN (ACCOUNT) — SONST HAST DU KEINEN NAMEN'; return }
   if (netChat(txt)) { addChatMessage(state.user.name, txt, true); if (inp) inp.value = '' }
   else if (st) st.textContent = 'ZU SCHNELL — WARTE EINE SEKUNDE!'
  };
  $('chatBtn').onclick = () => { if ($('chatStatus')) $('chatStatus').textContent = ''; showScreen('chatScreen') };
  $('chatBack').onclick = () => showScreen('lobby');
  $('chatSend').onclick = sendChat;
  $('chatInput').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter') { e.preventDefault(); sendChat() } })
 } catch (e) { }

 /* ACCOUNTS (Hugo #79): Account erstellen / einloggen */
 try {
  $('accCreate').onclick = () => doAccount(accountCreate($('accUser').value, $('accPass').value))
 } catch (e) { }
 try {
  $('accLogin').onclick = () => doAccount(accountLogin($('accUser').value, $('accPass').value))
 } catch (e) { }
 $('muteBtn').onclick = () => { $('muteBtn').textContent = toggleMute() ? '\U0001F507' : '\U0001F50A' };
 $('tutStart').onclick = () => { state.selectedBoss = 'shadow'; state.selected = 'faust'; state.adminMode = false; state.isAdmin = false; startGame() };
 /* ACCOUNTS (Hugo #79): "ich kenne das Spiel schon" -> zuerst ACCOUNT-Screen */
 $('tutSkip').onclick = () => { try { localStorage.setItem('bossrushTutorial', 'done') } catch (e) { } enterLobby() };
 $('backLobby').onclick = () => enterLobby();

 document.querySelectorAll('.classCard').forEach(card => card.onclick = () => {
  const dc = card.dataset.class;
  if (dc === 'healer' && !state.unlocks.healer) return;
  if (dc === 'ember' && !state.unlocks.ember) return;
  if (dc === 'gunner' && !state.unlocks.gunner) return;
  if (dc === 'whip' && !state.unlocks.whip) return;
  if (dc === 'sauger' && !state.unlocks.sauger) return;
  if (dc === 'rootbinder' && !state.unlocks.rootbinder) return;
  if (dc === 'general' && !state.unlocks.general) return; /* Hugo #108: Guard wie bei allen Klassen */
  if (dc === 'admin' && !state.unlocks.admin) {
   const code = prompt("ADMIN-CODE EINGEBEN:");
   const norm = code ? code.trim().toUpperCase() : '';
   /* BECOMALL (Hugo #81): admin code + "becomall" schaltet ALLES frei,
      als haette man ALLES schon geschafft (alle Level, alle Klassen) */
   if (norm === ADMIN_UNLOCK_CODE + 'BECOMALL') {
    unlockEverything();
    showScreen('lobby');
    return
   }
   if (!code || norm !== ADMIN_UNLOCK_CODE) return;
   state.unlocks.admin = true;
   applyUnlocksToUI()
  }
  if (dc === 'admin') state.adminMode = true;
  else { state.adminMode = false; state.adminBaseClass = dc; state.isAdmin = false }
  state.selected = dc;
  document.querySelectorAll('.classCard').forEach(c => c.classList.toggle('selected', c === card))
 });

 $('startGame').onclick = startGame;
 /* ACCOUNTS (Hugo #79): auf eingehende ONLINE-Anfragen hoeren (wenn eingeloggt) */
 try { netListenForInvites() } catch (e) { }
 /* GLOBAL-CHAT: ab erstem Laden global verbinden — Chat empfangbar fuer alle (auch Gaeste) */
 try { netConnectGlobal() } catch (e) { }
 $('pkEnter').onclick = () => { try { showScreen('parkourScreen'); startParkour() } catch (e) { } }; /* SLIME-PARKOUR (Hugo #60) */
 $('sgEnter').onclick = () => { try { showScreen('snakeGameScreen'); startSnakeGame() } catch (e) { } }; /* SNAKE-SPIEL (Hugo #61) */
 $('pauseBtn').onclick = () => setPause(true);
 const bt = $('buildTest'); if (bt) bt.onclick = () => { import("./maps.js?v=153").then(M => M.buildCmd(['test'])).catch(() => { }) }; /* BAU-MAP (Hugo #84) */
 $('resume').onclick = () => setPause(false);
 $('restart').onclick = onRestartClicked; /* online+tot: nur Vote, nie alleiniger Neustart */
 $('toLobby').onclick = backToLobby;

 if (!localStorage.getItem('bossrushTutorial')) showScreen('tutScreen');
}

/* ACCOUNTS (Hugo #79): Ergebnis von erstellen/einloggen zeigen + Lobby freischalten */
function doAccount(res) {
 try {
  const msg = $('accMsg');
  if (!res.ok) { if (msg) msg.textContent = res.err || 'FEHLER'; return }
  if (msg) msg.textContent = state.user.name ? 'OK, ' + state.user.name.toUpperCase() + '!' : '';
  applyUnlocksToUI();
  try { netListenForInvites() } catch (e) { }
  showScreen('lobby')
 } catch (e) { }
}

// Diagnose-Banner: zeigt JS-Fehler ALLES visible an (auch wenn Safari e.message
// leer laesst oder #gameMessage weggetimed wird). Hilft Hugo beim Melden.
export function showErrBox(err) {
 try {
  const box = $('errBox'); if (!box) return;
  const msg = err && err.message ? String(err.message) : String(err);
  const stack = err && err.stack ? String(err.stack).split('\n').slice(0, 3).join(' | ') : '';
  box.textContent = 'BUG-INFO ' + msg + (stack ? '   ' + stack : '');
  box.style.display = 'block'
 } catch (e) { /* Banner darf niemals Probleme machen */ }
}
