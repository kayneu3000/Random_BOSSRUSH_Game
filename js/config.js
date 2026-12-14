/* HUGO #152: Map ums DOPPELTE groesser (2300x1650 -> 4600x3300) — "gross aber
   nicht so gross wie frueher" (frueher war sie deutlich ueber 5000 breit,
   dafuer ist der ARENA_MAX-Wert von 5000x3600 noch die Obergrenze). Alle
   Positionen im Spiel sind relativ zu MAP.w/MAP.h berechnet, Kamera +
   Schachbrett-Boden skalieren automatisch. */
export const MAP = { w: 4600, h: 3300 };

/* TANK BROTHERS (finaler Level-2-Boss): zwei gepanzerte Tanks im Thronsaal —
   gross, langsam, anfangs UNVERWUNDBAR. Erst nach ihrer Kombi-Attacke (Waffen
   7s im Boden gesteckt) sind sie verwundbar. */
export const TANK_BROTHER_HP = 800;
export const TANK_VULN_TIME = 7;
export const TANK_DMG = { swing: 20, slashCrack: 22, stone: 12, shock: 24, cone: 20, dent: 26, crater: 28, axeThrow: 30, shard: 10, chasmStone: 18, spin: 18 };

export const ADMIN_UNLOCK_CODE = 'GH0163XYZ';

/* Versions-Spitzname fürs Lobby-Build-Label (unten bei "level 2").
   Pro Release trägt man hier EIN kurzes Theme-Wort ein, das zum Update passt
   (z.B. '152': 'SNAKE-FASTER' wenn die Schlange schneller wird) — die Versions-
   nummer wird automatisch angehängt: SNAKE-FASTER-152. Ohne Eintrag faellt der
   Name automatisch auf eine generierte Kombination zurueck, damit die Version
   NIE händisch gepflegt werden muss. */
export const VERSION_NICKNAMES = {
 '152': 'ANGRIFFS-OVERHAUL',
};
const NICK_A = ['SWIFT','BLAZING','COSMIC','MIGHTY','SILENT','GOLDEN','TURBO','MYSTIC','IRON','NEON'];
const NICK_B = ['DRAGON','SLIME','COMET','FALCON','TITAN','PIXEL','NOVA','WOLF','STAR','GHOST'];
export function versionNickname(v){
 const curated = VERSION_NICKNAMES[String(v)];
 if (curated) return curated + '-' + v;
 const n = parseInt(v, 10);
 if (!Number.isFinite(n)) return 'GEN-' + v;
 return NICK_A[n % NICK_A.length] + '-' + NICK_B[Math.floor(n / NICK_A.length) % NICK_B.length] + '-' + n
}

export const classes = {
 archer:{name:'BOGENSCHÜTZE',hp:100,damage:25,cool:2,range:510,speed:245,icon:'🏹'},
 tank:{name:'TANK',hp:350,damage:65,cool:2.5,range:105,speed:145,icon:'🔨'},
 sword:{name:'SCHWERTKÄMPFER',hp:200,damage:30,cool:1,range:100,speed:235,icon:'⚔'},
 assassin:{name:'ASSASSIN',hp:200,damage:10,cool:.2,range:47,speed:345,icon:'🗡'},
 /* PEITSCHE (Hugo): 220 HP, 30 Schaden, 0,5s Cooldown, langer LINIEN-Angriff, weiter Dash, etwas schneller als normale Klassen */
 whip:{name:'PEITSCHE',hp:220,damage:40,cool:.5,range:230,speed:270,icon:'🗡',line:true}, /* Hugo: 40 Schaden */
 sauger:{name:'SAUGER',hp:250,damage:40,cool:2,range:280,speed:245,icon:'🌱',pull:true}, /* Hugo #49: MEHR Schaden (40) + zieht Gegner an */
faust:{name:'FAUSTKÄMPFER',hp:100,damage:10,cool:.5,range:70,speed:260,icon:'👊'},
 healer:{name:'HEALER',hp:100,damage:0,cool:0,range:0,speed:235,icon:'💚'},
 ember:{name:'EMBER',hp:200,damage:5,cool:0,range:800,speed:235,icon:'🐲🔥'},
 gunner:{name:'GUNNER',hp:200,damage:40,cool:0,range:900,speed:235,icon:'🔫'},
 /* SECRET-KLASSEN (Hugo #81, SUPERADMIN): nur fuer DUDEDUDEDUDE.OFFICIALADMIN
    sichtbar/waehlbar (Konsole + Online-Klassenwahl) - nie im normalen Unlocks
    SECRETS-PAKET 2 (Hugo #84): beide Klassen DEUTLICH staerker! */
 phantom:{name:'PHANTOM',hp:140,damage:22,cool:.25,range:95,speed:440,icon:'\ud83d\udc7b'},
 titan:{name:'TITAN',hp:900,damage:70,cool:1.6,range:150,speed:170,icon:'\ud83d\udcaa'},
 /* WURZELBAENDIGER (Hugo #97): die Klasse aus dem ERDDRACHEN — spriesst die
    WURZEL-BAUM-Attacke des Erddrachen am Boss: 100 Schaden + der BOSS wird
    VERLANGSAMT (Bewegung + Angriffs-Cooldown). 4s Cooldown. */
 rootbinder:{name:'WURZELBÄNDIGER',hp:200,damage:100,cool:4,range:430,speed:235,icon:'🪵'},
 /* GENERAL (Hugo #107): Klasse aus dem SLIME-GENERAL — Wikinger-Helm-Icon, beschwoert eigene Schleime und schleudert sie */
 general:{name:'GENERAL',hp:240,damage:80,cool:1.2,range:420,speed:235,icon:'🪖'}, /* Hugo #108: mehr Schaden — 240 HP */
 /* ADMIN (Hugo #42): echte Klasse, eigener Skin (schwarz + dunkelblauer Hammer), erstmal kein Angriff */
};

/* SECRET-KLASSEN-Liste (Hugo #81): Guard in console.js + ui.js showClassPick */
export const SECRET_CLASSES = ['phantom', 'titan'];

export const SLIME_HP=[1600,680,330,150,65];
export const SLIME_R=[76,53,39,27,17];
export const SLIME_SPEED=[1050,900,760,650,560];
export const SLIME_DASH=[1.25,1.15,1.05,.95,.85];
export const SLIME_DMG=[32,26,21,17,13];

export const DRAGON_HP=700; /* Hugo #71: Korrektur — der Feuer-Drache hat 700 Leben (die 1200 gehoeren dem ERDDRACHEN) */
/* EARTH DRAGON (Hugo #70, Level 2 Boss #3) */
export const EARTH_DRAGON_HP=1200;
export const EARTH_TOWER_HP=300; /* 4 Tuerme mit je 300 HP machen ihn unsterblich */
export const EARTH_ROOT_SPEED=205; /* Wurzeln verfolgen DICH — aber du bist ein bisschen schneller */
export const EARTH_FREEZE_T=5; /* Wurzel/Stomp-Treffer frieren 5s ein (Bewegung+Angriff+Dash) */
export const SHADOW_HP=500; /* SCHWERER-Modus (Hugo #130) */
/* Hugo #130: SCHATTEN-Schwierigkeit — normal = einfacher (380 HP, 3 dmg), leichter = 300 HP/2 dmg, schwerer = wie frueher (500/5) */
export const SHADOW_DIFF={
 normal:{hp:380,dmg:3,towerHp:50,throwCdMul:1.5,atkCdMul:1.2,throwCount:.6},
 easy:{hp:300,dmg:2,towerHp:30,throwCdMul:2,atkCdMul:1.6,throwCount:.5},
 hard:{hp:500,dmg:5,towerHp:75,throwCdMul:1,atkCdMul:1,throwCount:1}
};
export const GUNBALL_HP=1000;
/* SECRETS-PAKET 2 (Hugo #84): NEXUS - komplett neuer SECRET-BOSS mit eigenen Faehigkeiten */
export const NEXUS_HP=900;
/* SLIME-GENERAL (Hugo #104, Level 2 Boss #4): Wikinger-Schleim auf verschneiter Map.
   Stirbt -> teilt sich in 16 Minions (4x Armbrust, 4x Schwert, 4x Schild, 4x Speer).
   Jeder Tote hinterlaesst unzerstoerbare Ueberreste; je 2 Ueberreste fusionieren
   zur naechsten Stufe (Koloss -> Riese -> Mega -> der zerfliessende General). */
export const SLIME_GENERAL_HP=240; /* Hugo #151: General leichter */
export const SG_FINAL_HP=200;   /* der wiedergeborene General zerfliesst von selbst */
export const SG_MINION_HP=40;
export const SG_MINION_R=16;
export const SG_BIG_HP=260;      /* Stufe 2: Hammer ODER Kanone */
export const SG_BIG_R=34;
export const SG_HUGE_HP=520;     /* Stufe 3: Riesenschild ODER Axt (Erdriss) */
export const SG_HUGE_R=52;
export const SG_MEGA_HP=900;     /* Stufe 4: Riesenspeer ODER Bumerang — Hugo #116: wieder 900 HP */
export const SG_MEGA_R=70;
/* GENERAL-KLASSE (Hugo #107): eigene Schleime + Schleuder-Waffen */
export const G_MAX_SLOTS=8;      /* max 8 Schleime, Grosse zaehlen 2 */
export const G_SUMMON_CD=10;     /* alle 10s ein neuer Schleim */
export const G_MINION_HP=60;     /* eigene Schleime koennen sterben */
export const G_SHIELD_HP=120;    /* Schild-Slime tanken mehr */
export const G_BIG_HP=200;
export const G_MINION_WEAPONS=['crossbow','sword','shield','spear'];
export const G_FLING={ sniper:{dmg:120,speed:950,cd:1.6},  /* Hugo #108: VIEL mehr Schaden — schnell, schwer zu zielen */
                       rocket:{dmg:160,speed:560,cd:2.5,aoe:130}, /* Schleim stirbt beim Aufprall, Explosion */
                       pistol:{dmg:80,speed:700,cd:.8},  /* doppelt so viel wie 1 Gunner-Schuss */
                       catapult:{dmg:0,speed:520,cd:0} }; /* Hugo #137: 0s Cooldown UND 0 Schaden — schleudert nur */
/* HEALER-UPGRADE nach SLIME-GENERAL-Sieg (Hugo #107): 200 HP + 4 schiessende Schleime */
export const HEALER_UPGRADE_HP=200;
export const HEALER_UPGRADE_SLIMES=4;
/* Hugo #109: eigene Schleime — Stufen (Slots/R/HP) + Schaden fast doppelt so viel
   wie die ORIGINAL-Boss-Minions (14/18/16/45/22) */
export const G_TIER_SLOTS=[0,1,2,4,8];   /* Mega fuellt das ganze 8er-Limit */
export const G_TIER_R=[0,16,34,52,70];
export const G_TIER_HP=[0,G_MINION_HP,G_BIG_HP,520,900]; /* Hugo #116: eigener Mega wieder 900 HP */
export const G_SLIME_DMG={crossbow:13,sword:17,spear:15,hammer:40,cannon:20,axe:30,megaSpear:33,megaBoomerang:38}; /* ca. 1/3 des alten Schadens (balanciert) */
export const SNAKE_START_SEGMENTS=8;
export const SNAKE_MAX_SEGMENTS=10;
export const SNAKE_SEGMENT_HP=100;
export const SMALL_SNAKE_HP=60;
export const SMALL_SNAKE_MAX=2;
export const SKIN_HP=500; /* Hugo: Haut wieder 500 HP dafuer staerkere Attacken */
export const TOWER_HP=75;

export const VENOM={speed:290,r:10,damage:16,life:5}; /* Hugo: staerkere Haut-Attacken */

export const gunballWeak=['snake','boomerang','growth','mirror','teleport'];
/* PLANT — Fresspflanze (Hugo, Level 2 Boss #2) */
export const PLANT_HP=1300; /* Hugo #55: dafuer IMMER angreifbar (Schild entfernt) */
/* HUGO #49: Minis bleiben auf der Stelle, grosse Reichweite, JE 60 HP (toetbar!)
   und bleiben UNENDLICH lange da (kein Ablauf-Timer mehr). */
export const MINI_PLANT_HP=60;
export const MINI_PLANT_RANGE=110; /* Hugo #50: etwas kleinere Reichweite */
export const ACID_POOL_LIFE=6;     /* Saeure-Pfuetzen bleiben liegen */

export const gunballMedium=['giant','splitter','planet','chain','time','rain'];
export const gunballStrong=['fusion','magnet','blackhole','core'];

export const BULLET_STATS={
 snake:{speed:250,r:11,damage:10,life:7},
 boomerang:{speed:310,r:13,damage:13,life:6},
 growth:{speed:280,r:8,damage:15,life:7},
 mirror:{speed:330,r:10,damage:12,life:6},
 teleport:{speed:300,r:13,damage:16,life:6},
 giant:{speed:170,r:30,damage:28,life:8},
 splitter:{speed:240,r:18,damage:20,life:4.2},
 planet:{speed:230,r:20,damage:22,life:7},
 chain:{speed:260,r:13,damage:18,life:7},
 time:{speed:300,r:15,damage:22,life:7},
 rain:{speed:0,r:27,damage:25,life:3},
 fusion:{speed:210,r:21,damage:32,life:8},
 magnet:{speed:180,r:24,damage:30,life:8},
 blackhole:{speed:100,r:32,damage:35,life:6},
 core:{speed:90,r:13,damage:40,life:7}
};
