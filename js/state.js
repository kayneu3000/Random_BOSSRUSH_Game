export const state = {
 selected: 'faust',
 selectedBoss: 'shadow',
 unlocks: { healer: false, ember: false, gunner: false, whip: false, sauger: false, rootbinder: false, general: false, snakeGame: false, parkour: false },

 shadowDiff: 'normal', /* Hugo #130: SCHATTEN-Schwierigkeit (easy/normal/hard) */
 autoOn: false, autoLog: [], autoHitsTaken: 0, autoStartT: 0, autoTarget: null, /* Hugo #143: Autopilot */
 gSlimes: [], /* GENERAL-Klasse (Hugo #107/#109): eigene beschworene Schleime */
 gFlingWeapon: 'pistol', gSummonCd: 0, gHealCd: 0, gTarget: null, gFollow: false, /* Hugo #109/#114: angetippter Gegner (Q), F = Schleime kommen zu dir */
 gSummonTier: 1, gTargetType: 'all', hTargetType: 'all', /* Hugo #135: beschwoerbarer Schleim-Typ + Ziel-TYP (general + healer) */

 player: null,
 bosses: [],
 smallSnakes: [],
 projectiles: [],
 enemyProjectiles: [],
 particles: [],
 effects: [],
 companions: [],
 infernoTowers: [],
 fireTrails: [],
 acidPools: [], miniPlants: [], shockwaves: [], /* PLANT (Hugo #47) */
 vineSweeps: [], craters: [], /* HUGO #49: Ranken-Schwaenge + Schleuder-Krater */
 earthFX: [], /* EARTH DRAGON (Hugo #70): Steine, Risse, Wurzeln, Felsen, Stampfer, Riesenwurzel */
 sgRemains: [], /* SLIME-GENERAL (Hugo #104): unzerstoerbare Ueberreste, fusionieren paarweise */
 catastrophes: [], /* KATASTROPHEN (Hugo #81): Saeureregen + Tsunami (Superadmin) */
 secretMap: null, /* SECRET MAP (Hugo #81): 'void' = VOID ARENA */
 /* SECRETS-PAKET 2 (Hugo #84): JUNGLE + LABYRINTH + DUNGEON + BAU-MAP + fallende ATOMBOMBE */
 bombs: [], /* fallende Atombomben (nuke/heal) */
 mapWalls: [], /* LABYRINTH: feste Wand-Rechtecke */
 mapHazards: [], /* JUNGLE: Fresspflanzen */
 mapCritters: [], /* JUNGLE/DUNGEON: Lebewesen */
 jungleTrees: [], /* JUNGLE: Baeume (Deko) */
 dungeonRooms: [], /* DUNGEON: Raeume mit Gegnern */
 buildMode: null, /* BAU-MAP: {active, testing} */
 buildWalls: [], buildEnemies: [], /* BAU-MAP: gebaute Wände/Gegner */

 camera: { x: 0, y: 0 },
 keys: {},
 stick: { x: 0, y: 0 },

 W: 0,
 H: 0,
 dpr: 1,
 last: 0,
 elapsed: 0,
 kills: 0,
 paused: false,
 finished: false,
 gameRunning: false,
 loopRaf: 0,
 timeScale: 1,

 attackTimer: 0,
 dashTimer: 0,
 dashDuration: 0,
 invuln: 0,
 frozenT: 0, /* EARTH DRAGON (Hugo #70): 5s eingefroren - keine Bewegung, kein Angriff, kein Dash */

 /* ONLINE CO-OP (Hugo #75): 2-Spieler-Modus ueber oeffentlichen MQTT-Broker */
 hardMode: false,
 /* ACCOUNTS (Hugo #79): lokales Account-System (kein Server) */
 user: { name: null, pw: null },
 superAdmin: false, /* SUPERADMIN (Hugo #81): nur DUDEDUDEDUDE.OFFICIALADMIN */
 online: { active: false, phase: 'off', boss: null, role: null, hard: null, myVote: null, peerVote: null, roomId: null, peerId: null, lastPeer: 0, id: null, peer: null, myClass: null, peerClass: null, myForced: false, peerForced: false, inviteFrom: null, directTarget: null },
 spawnId: 0,

 emberBeamTimer: 0,
 emberCooldown: 0,
 emberTick: 0,
 emberBeamAngle: 0,

 healerHealCooldown: 0,
 gunnerAmmo: 5,
 gunnerReload: 0,
 gunnerShotTimer: 0,

 message: { text: '', until: Infinity },

 isAdmin: false,
 adminMode: false,
 adminBaseClass: 'archer',
 peace: false,
 brutal: false,
 friendlyFire: false,
 invincible: false,
 timeFreeze: false,
 notMe: false,
 cooldownOverride: 0,
 dmgMultiplier: 1,
 arena: { w: 2300, h: 1650 },
 bossRushQueue: [],

 /* MORPH (Hugo #67): du spielst selbst einen Boss ("morph <boss>") */
 morphKind: null, morphPhase: 1, morphMode: 'attacking', morphPhaseTimer: 0,
 morphTimer: 0, morphFreeTimer: 0, morphHunger: 0, morphMoveLock: 0,
 morphGrounded: false, morphDashArmed: false, morphAbilityCd: 0,
 morphHungerTick: 0, morphRushTimer: 0, morphRushCd: 0, morphLowWarn: false,
 morphSkin: null, morphBeam: null, morphMinis: [], morphAbilityHeld: false,
};

/* ONLINE CO-OP (Hugo #75): ONLINE-Button gibt es nur bei Bossen, die du
   schon mindestens einmal geschafft hast. Speicherung in localStorage. */
state.beaten = {};
try {
 const savedBeaten = JSON.parse(localStorage.getItem('bossrushBeaten') || '{}');
 if (savedBeaten && typeof savedBeaten === 'object') state.beaten = savedBeaten
} catch (e) { state.beaten = {} }

/* ---------- ACCOUNTS (Hugo #79) ----------
   Lokales Account-System (kein Server): Accounts liegen in localStorage
   (bossrushAccounts), der aktive Account in bossrushCurrentUser. Ein Account
   speichert Passwort, Freischaltungen, geschaffte Bosse und Rekorde (Snake/
   Parkour). Der ERSTE erstellte Account uebernimmt den bisherigen Fortschritt;
   weitere neue Accounts starten frisch. Einloggen = auf den gespeicherten
   Stand des Accounts zurueckwechseln (Zweit-Account moeglich).
   HINWEIS: das Passwort liegt im Klartext im localStorage (nur lokal im
   eigenen Browser — dafuer reicht es fuer ein Browser-Spiel). */
/* ---------- SUPERADMIN (Hugo #81) ----------
   Der Name DUDEDUDEDUDE.OFFICIALADMIN darf nur EINMAL existieren (das ist
   Hugo). Vergleich case-insensitive: eine andere Gross-/Kleinschreibung gilt
   als derselbe Name und wird abgelehnt, wenn der Account schon existiert.
   Der Superadmin bekommt automatisch die Admin-Card freigeschaltet. */
export const SUPERADMIN_NAME = 'DUDEDUDEDUDE.OFFICIALADMIN';
const SUPERADMIN_LOWER = SUPERADMIN_NAME.toLowerCase();

function markSuperAdmin(name) {
 state.superAdmin = String(name || '').trim().toLowerCase() === SUPERADMIN_LOWER;
 if (state.superAdmin) state.unlocks.admin = true
}

/* ---------- BANS (Hugo #81) ----------
   localStorage bossrushBans: { nameLowercase: bisTimestampMs }. Der Superadmin
   bannt Namen mit Zeitbestimmung (ban <name> <minuten>); der Ban wird per
   Op-Channel an den Ziel-Spieler gesendet (best-effort, oeffentlicher Broker)
   und DORT lokal gespeichert — ein echter Server-Sperre ist ohne Backend
   nicht moeglich (ehrlich gesagt: client-side). */
const BAN_KEY = 'bossrushBans';
function bansRead() { try { const b = JSON.parse(localStorage.getItem(BAN_KEY) || '{}'); return b && typeof b === 'object' ? b : {} } catch (e) { return {} } }
function bansSave(b) { try { localStorage.setItem(BAN_KEY, JSON.stringify(b)) } catch (e) { } }
function banUntil(nameLower) { const b = bansRead()[nameLower]; return typeof b === 'number' ? b : 0 }
export function banSet(name, minutes) {
 const k = String(name || '').trim().toLowerCase();
 if (!k) return false;
 const b = bansRead(); b[k] = Date.now() + Math.max(1, Number(minutes) || 1) * 60000; bansSave(b); return true
}
export function banClear(name) {
 const k = String(name || '').trim().toLowerCase();
 const b = bansRead();
 if (b[k] === undefined) return false;
 delete b[k]; bansSave(b); return true
}
function banCheck(name) {
 const until = banUntil(String(name || '').trim().toLowerCase());
 if (until > Date.now()) {
  const min = Math.ceil((until - Date.now()) / 60000);
  return { ok: false, err: 'GEBANNT (SUPERADMIN) \u2014 NOCH ' + min + ' MINUTEN' }
 }
 return null
}

const ACC_KEY = 'bossrushAccounts', ACC_CUR_KEY = 'bossrushCurrentUser';
const SNAKE_BEST_KEY = 'bossrushSnakeBest', PK_BEST_KEY = 'bossrushParkourBest';
const FRESH_UNLOCK = { healer: false, ember: false, gunner: false, whip: false, sauger: false, snakeGame: false, parkour: false };

function accountsRead() {
 try { const a = JSON.parse(localStorage.getItem(ACC_KEY) || '{}'); return a && typeof a === 'object' ? a : {} } catch (e) { return {} }
}

function bestsSnapshot() {
 let snake = null, pk = null;
 try { snake = localStorage.getItem(SNAKE_BEST_KEY) } catch (e) { }
 try { pk = localStorage.getItem(PK_BEST_KEY) } catch (e) { }
 return { snake, pk }
}

function accountApply(prof) {
 if (prof && prof.unlocks) { Object.assign(state.unlocks, prof.unlocks); state.unlocks.admin = false }
 state.beaten = prof && prof.beaten && typeof prof.beaten === 'object' ? prof.beaten : {};
 try { localStorage.setItem('bossrushBeaten', JSON.stringify(state.beaten)) } catch (e) { }
 const b = (prof && prof.bests) || {};
 try {
  if (b.snake) localStorage.setItem(SNAKE_BEST_KEY, String(b.snake)); else localStorage.removeItem(SNAKE_BEST_KEY);
  if (b.pk) localStorage.setItem(PK_BEST_KEY, String(b.pk)); else localStorage.removeItem(PK_BEST_KEY)
 } catch (e) { }
}

export function accountCreate(name, pw) {
 name = String(name || '').trim(); pw = String(pw || '');
 if (!name) return { ok: false, err: 'BITTE EINEN USERNAMEN EINGEBEN' };
 if (pw.length <= 8) return { ok: false, err: 'PASSWORT MUSS UEBER 8 ZEICHEN HABEN' };
 const banned = banCheck(name); if (banned) return banned;
 const accs = accountsRead();
 /* HUGO #81: Duplikat-Check jetzt CASE-INSENSITIVE — 'hugo' und 'HUGO'
   sind derselbe Name, der Admin-Name kann sich nicht 2x einschleichen */
 const lower = name.toLowerCase();
 if (Object.keys(accs).some(n => n.toLowerCase() === lower)) return { ok: false, err: 'DEN USERNAMEN GIBT ES SCHON' };
 const first = Object.keys(accs).length === 0; /* erster Account uebernimmt den bisherigen Fortschritt */
 accs[name] = {
  pw,
  unlocks: first ? { ...state.unlocks } : { ...FRESH_UNLOCK },
  beaten: first ? { ...state.beaten } : {},
  bests: first ? bestsSnapshot() : { snake: null, pk: null }
 };
 try { localStorage.setItem(ACC_KEY, JSON.stringify(accs)); localStorage.setItem(ACC_CUR_KEY, name) } catch (e) { return { ok: false, err: 'SPEICHER NICHT VERFUEGBAR' } }
 if (!first) accountApply(accs[name]);
 state.user.name = name; state.user.pw = pw;
 markSuperAdmin(name);
 return { ok: true }
}

export function accountLogin(name, pw) {
 name = String(name || '').trim(); pw = String(pw || '');
 const accs = accountsRead();
 /* HUGO #81: Login case-insensitive — der GESPEICHERTE Name ist kanonisch */
 const key = Object.keys(accs).find(n => n.toLowerCase() === name.toLowerCase());
 if (!key) return { ok: false, err: 'DEN ACCOUNT GIBT ES NICHT' };
 if (!accs[key]) return { ok: false, err: 'DEN ACCOUNT GIBT ES NICHT' };
 if (accs[key].pw !== pw) return { ok: false, err: 'FALSCHES PASSWORT' };
 const banned = banCheck(key); if (banned) return banned;
 name = key; /* kanonischer Name */
 accountApply(accs[name]);
 try { localStorage.setItem(ACC_CUR_KEY, name) } catch (e) { }
 state.user.name = name; state.user.pw = pw;
 markSuperAdmin(name);
 return { ok: true }
}

/* Fortschritt (Freischaltungen/Siege/Rekorde) in den Account zurueckschreiben */
export function accountSync() {
 const n = state.user.name;
 if (!n) return;
 try {
  const accs = accountsRead();
  if (!accs[n]) return;
  const u = { ...state.unlocks }; delete u.admin;
  accs[n].unlocks = u; accs[n].beaten = { ...state.beaten }; accs[n].bests = bestsSnapshot();
  localStorage.setItem(ACC_KEY, JSON.stringify(accs))
 } catch (e) { }
}

/* Boot: zuletzt benutzten Account wiederherstellen (Erfolge laden) */
try {
 const cu = localStorage.getItem(ACC_CUR_KEY);
 if (cu) {
  const accs = accountsRead();
  if (accs[cu]) { accountApply(accs[cu]); state.user.name = cu; state.user.pw = accs[cu].pw; markSuperAdmin(cu) }
 }
} catch (e) { }

/* Hugo #109: Healer-Upgrade greift auch, wenn der SLIME-GENERAL schon besiegt
   wurde, BEVOR es die Klasse gab (alte Saves haben unlocks.general nicht) */
export function healerUpgraded(){ return !!(state.unlocks.general || (state.beaten && state.beaten.slimeGeneral)) }
