/* AUTOPILOT (Hugo #143/#144): ein EIGENER Bot-Spieler (🤖), der FUER SICH spielt —
   er uebernimmt NICHT deinen Spieler (kein Free-Win bei schweren Bossen!), sondern hat
   seine eigene Figur, eigene HP, eigene Angriffe. Er hat keinen Zugriff auf irgendetwas,
   ausser aufs Spielen. Sichtbar als cyanfarbene Bot-Figur mit Zielring. */
import { state } from "./state.js?v=144";
import { damageBoss, damageTower, particle } from "./entities.js?v=144";
import { damageSmallSnake } from "./bosses/snake.js?v=144";
import { damageMiniPlant } from "./bosses/plant.js?v=144";
import { sfx } from "./audio.js?v=144";

export function autoLog(txt) {
 state.autoLog = state.autoLog || [];
 state.autoLog.push({ t: Math.round(state.elapsed || 0), txt });
 if (state.autoLog.length > 60) state.autoLog.shift();
}

export function autoBot() {
 if (!state.autoBot) state.autoBot = { x: 300, y: 500, r: 14, hp: 150, maxHp: 150, angle: 0, cd: 0, alive: true, dmg: 0 };
 return state.autoBot;
}

/* Ziel des Bots: Boss — bei unverwundbar (guarded/towers) -> Turm */
export function autoPickTarget(s) {
 const boss = (s.bosses || []).find(b => b.alive && !b.hidden);
 if (!boss) return null;
 const guarded = (boss.type === 'shadow' && (boss.mode === 'guarded' || boss.mode === 'throwing'))
  || (boss.type === 'dragon' && boss.mode !== 'exhausted')
  || (boss.type === 'gunball' && boss.mode !== 'vulnerable')
  || (boss.type === 'earthDragon' && !boss.earthVulnerable);
 if (guarded) return (s.infernoTowers || []).find(t => !t.destroyed) || boss;
 return boss;
}

function hitTarget(t, dmg) {
 if (!t) return;
 if ((state.bosses || []).includes(t)) damageBoss(t, dmg);
 else if ((state.infernoTowers || []).includes(t)) damageTower(t, dmg);
 else if ((state.smallSnakes || []).includes(t)) damageSmallSnake(t, dmg);
 else if ((state.miniPlants || []).includes(t)) damageMiniPlant(t, dmg);
}

/* Bot-Entscheidung — eigene Figur, greift NIEMALS state.player/keys an */
export function autoDecide(s, bot) {
 const target = autoPickTarget(s);
 let mx = 0, my = 0;
 if (target) {
  const dx = target.x - bot.x, dy = target.y - bot.y, d = Math.hypot(dx, dy) || 1;
  bot.angle = Math.atan2(dy, dx);
  if (d > 280) { mx += dx / d; my += dy / d }
  else if (d < 190) { mx -= dx / d; my -= dy / d }
  mx += -dy / d * .7; my += dx / d * .7; /* Orbit um das Ziel */
 }
 /* Ausweichen vor gegnerischen Projektilen */
 let threat = null, td = 240;
 for (const q of (s.enemyProjectiles || [])) {
  const d = Math.hypot(q.x - bot.x, q.y - bot.y);
  const closing = (q.vx * (bot.x - q.x) + q.vy * (bot.y - q.y)) > 0;
  if (d < td && closing) { td = d; threat = q }
 }
 if (threat) {
  const sp = Math.hypot(threat.vx, threat.vy) || 1;
  mx += (-threat.vy / sp) * 2.4; my += (threat.vx / sp) * 2.4;
 }
 return { mx, my, target };
}

/* Jeden Frame aus main.js — bewegt NUR den Bot, nie den Spieler */
export function autoUpdate(dt) {
 const s = state;
 if (!s.gameRunning || s.paused || s.finished) return;
 if (!s.autoOn) return;
 const bot = autoBot();
 if (!bot.alive) return;
 bot.cd = Math.max(0, bot.cd - dt);
 const { mx, my, target } = autoDecide(s, bot);
 s.autoTarget = target; /* Zielring fürs Rendering */
 const ml = Math.hypot(mx, my) || 1;
 bot.x = Math.max(bot.r, Math.min((s.arena ? s.arena.w : 1180) - bot.r, bot.x + mx / ml * 240 * dt));
 bot.y = Math.max(bot.r, Math.min((s.arena ? s.arena.h : 720) - bot.r, bot.y + my / ml * 240 * dt));
 /* Bot schiesst auf sein Ziel */
 if (target && bot.cd <= 0) {
  bot.cd = .45;
  const a = bot.angle;
  s.projectiles.push({ x: bot.x + Math.cos(a) * 22, y: bot.y + Math.sin(a) * 22, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, life: 1.6, damage: 7, r: 6, from: 'bot' });
  bot.dmg += 7;
  sfx('bow');
 }
 /* Bot nimmt selbst Schaden von gegnerischen Projektilen */
 for (const q of (s.enemyProjectiles || [])) {
  if (Math.hypot(q.x - bot.x, q.y - bot.y) < bot.r + (q.r || 8)) {
   bot.hp -= (q.damage || 8);
   q.life = 0;
   for (let i = 0; i < 4; i++) particle(bot.x, bot.y, '#4aa3ff', 3);
   if (bot.hp <= 0 && bot.alive) { bot.alive = false; autoLog('BOT gefallen!') }
  }
 }
}
