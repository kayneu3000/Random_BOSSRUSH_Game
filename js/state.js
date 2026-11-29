export const state = {
 selected: 'faust',
 selectedBoss: 'shadow',
 unlocks: { healer: false, ember: false, gunner: false, whip: false, sauger: false, snakeGame: false, parkour: false },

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
 online: { active: false, phase: 'off', boss: null, role: null, hard: null, myVote: null, peerVote: null, roomId: null, peerId: null, lastPeer: 0, id: null, peer: null },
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
