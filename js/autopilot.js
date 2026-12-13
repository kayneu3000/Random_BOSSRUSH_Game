/* AUTOPILOT (Hugo #143): sichtbarer Bot, der den Kampf selbst spielt.
   Liest den Spiel-State und setzt simulierte Tasteneingaben (keys) + Aim-Winkel —
   genau wie ein menschlicher Spieler, nur automatisch. Mit Erlebnis-Log, damit
   man danach ueber Schwierigkeit/Spass pro Boss reden kann. */
import { state } from "./state.js?v=143";

export function autoLog(txt) {
 state.autoLog = state.autoLog || [];
 state.autoLog.push({ t: Math.round(state.elapsed || 0), txt });
 if (state.autoLog.length > 60) state.autoLog.shift();
}

/* Ziel waehlen: Boss — wenn der gerade unverwundbar ist (guarded/throwing/towers), Turm */
export function autoPickTarget(s) {
 const boss = (s.bosses || []).find(b => b.alive && !b.hidden);
 if (!boss) return null;
 const guarded = (boss.type === 'shadow' && (boss.mode === 'guarded' || boss.mode === 'throwing'))
  || (boss.type === 'dragon' && boss.mode !== 'exhausted')
  || (boss.type === 'gunball' && boss.mode !== 'vulnerable')
  || (boss.type === 'earthDragon' && !boss.earthVulnerable);
 if (guarded) {
  const t = (s.infernoTowers || []).find(t => !t.destroyed);
  if (t) return t;
 }
 return boss;
}

/* Entscheidung des Bots — als reine Funktion testbar */
export function autoDecide(s) {
 const p = s.player;
 const target = autoPickTarget(s);
 let mx = 0, my = 0, attack = false;
 if (target) {
  const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy) || 1;
  p.angle = Math.atan2(dy, dx); /* Zielen */
  s.autoTarget = target;
  /* Abstand halten (~260px), seitlich strafen */
  if (d > 300) { mx += dx / d; my += dy / d }
  else if (d < 200) { mx -= dx / d; my -= dy / d }
  mx += -dy / d * .7; my += dx / d * .7; /* Orbit */
  attack = (s.attackTimer || 0) <= 0;
 } else s.autoTarget = null;
  /* Ausweichen: naechstes gegnerisches Projektil */
  let threat = null, td = 260;
  for (const q of (s.enemyProjectiles || [])) {
   const d = Math.hypot(q.x - p.x, q.y - p.y);
   const closing = (q.vx * (p.x - q.x) + q.vy * (p.y - q.y)) > 0;
   if (d < td && closing) { td = d; threat = q }
  }
  if (threat) {
   /* senkrecht zur Flugrichtung weg */
   const sp = Math.hypot(threat.vx, threat.vy) || 1;
   const ux = threat.vx / sp, uy = threat.vy / sp;
   mx += -uy * 2.2; my += ux * 2.2;
   if (s.dashTimer <= 0 && td < 140) { mx += -ux; my += -uy; s.keys.Space = true } /* Dash */
  } else s.keys.Space = false;
  /* Heilen wenn kritisch (Healer) */
  if (s.selected === 'healer' && p.hp < p.maxHp * .4) s.keys.KeyH = true; else s.keys.KeyH = false;
  return { mx, my, attack };
}

/* Wird jeden Frame aus main.js gerufen, wenn der Autopilot an ist */
export function autoUpdate(dt) {
 const s = state;
 if (!s.gameRunning || s.paused || s.finished) return;
 if (!s.player) return;
 const { mx, my, attack } = autoDecide(s);
 /* simulierte Tasten */
 s.keys.KeyW = my < -0.1; s.keys.KeyS = my > 0.1; s.keys.KeyA = mx < -0.1; s.keys.KeyD = mx > 0.1;
 s.keys.KeyJ = attack;
}
