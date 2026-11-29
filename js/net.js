/* ONLINE CO-OP (Hugo #75) — 2-Spieler-Modus ueber oeffentlichen MQTT-Broker
   (sichere WebSocket, direkt aus dem Browser — kein eigener Server noetig).
   Ablauf:
     1. Lobby: ONLINE-Button am Boss (nur sichtbar, wenn du den Boss schon
        geschafft hast — state.beaten).
     2. MATCHMAKING: wir melden uns auf bossrush/mm/<boss> und suchen einen
        zufaelligen Spieler, der grade ebenfalls "ONLINE" fuer DENSELBEN Boss
        gedrueckt hat. Wer die kleinere ID hat, wird HOST.
     3. VOTE: beide waehlen NORMAL oder HARD. Gleiche Meinung = die gilt;
        unterschiedliche Meinung = Zufall entscheidet (nur der HOST wuerfelt).
     4. Kampf: HOST ist die Wahrheit fuer den Boss (HP/Schild/Tuerme/Position).
        Der Client schickt seinen Schaden als {t:'dmg'} an den Host und bekommt
        alle ~0.12s einen Snapshot {t:'st'}. Movement/FX/Ausweichen bleibt bei
        jedem lokal (spielbar auch mit Tablet-Latenz).
   HARD MODE: Boss doppelte HP, Schaden x1.5 (damagePlayer), Boss-Cooldowns
        laufen 15% schneller (Boss-Update mit dt*1.15) — AUSSER bei PLANT, dessen
        Angriffs-Cooldowns unverändert bleiben (main.js). */
import { state } from "./state.js?v=72";
import { showGameMessage } from "./ui.js?v=72";

export const NET_BROKERS = [
 "wss://broker.emqx.io:8084/mqtt",
 "wss://broker.hax.co.id:8084/mqtt"
];
const PREFIX = "bossrush75";
let ws = null, brokerIdx = 0, wsOpen = false;
let presenceTimer = null, hbTimer = null, snapAcc = 0, hbAcc = 0;
let lastStatus = '';

export function netStatus() { return lastStatus }
function setStatus(t) { lastStatus = t; try { const el = document.getElementById('onlineStatus'); if (el) el.textContent = t } catch (e) { } }
/* Vote-Buttons nur in der Vote-Phase sichtbar (Hugo #75) */
function voteButtons(show) {
 try {
  const a = document.getElementById('voteNormal'), b = document.getElementById('voteHard');
  if (a) a.style.display = show ? 'inline-block' : 'none';
  if (b) b.style.display = show ? 'inline-block' : 'none'
 } catch (e) { }
}

/* ---------- Mini-MQTT 3.1.1 (QoS 0) ---------- */
function remainingLen(n) {
 const out = [];
 do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d) } while (n > 0);
 return out
}
export function mqttEncodeConnect(clientId) {
 const cid = new TextEncoder().encode(clientId);
 const body = [0, 4, 77, 81, 84, 84, 4, 2, 0, 60, cid.length >> 8, cid.length & 255, ...cid];
 return new Uint8Array([16, ...remainingLen(body.length), ...body])
}
export function mqttEncodeSubscribe(topic) {
 const tp = new TextEncoder().encode(topic);
 const body = [0, 1, tp.length >> 8, tp.length & 255, ...tp, 0];
 return new Uint8Array([130, ...remainingLen(body.length), ...body])
}
export function mqttEncodePublish(topic, payloadStr) {
 const tp = new TextEncoder().encode(topic);
 const pl = new TextEncoder().encode(payloadStr);
 const body = [tp.length >> 8, tp.length & 255, ...tp, ...pl];
 return new Uint8Array([48, ...remainingLen(body.length), ...body])
}
export const mqttEncodePing = () => new Uint8Array([192, 0]);

export function mqttParse(buf) {
 const b = new Uint8Array(buf), out = [];
 let i = 0;
 while (i < b.length) {
  const type = b[i] & 0xf0;
  i++;
  let mult = 1, len = 0;
  for (let k = 0; k < 4; k++) { len += (b[i] & 127) * mult; mult *= 128; if (!(b[i] & 128)) { i++; break } i++ }
  const end = i + len;
  if (type === 48 && end <= b.length) {
   const tl = (b[i] << 8) | b[i + 1];
   const topic = new TextDecoder().decode(b.slice(i + 2, i + 2 + tl));
   const payload = new TextDecoder().decode(b.slice(i + 2 + tl, end));
   out.push({ type: 'publish', topic, payload })
  }
  i = end
 }
 return out
}

/* ---------- Paarung + Vote (exportiert fuer Tests) ---------- */
export const decideHost = (a, b) => a < b; /* kleinere ID = HOST */
export function resolveVotes(myVote, peerVote, rnd = Math.random) {
 if (myVote === peerVote) return myVote;
 return rnd() < .5
}
export const roomIdFor = (a, b) => PREFIX + '/room/' + [a, b].sort().join('-');

/* ---------- Verbindung ---------- */
export const myId = () => {
 if (!netState.id) netState.id = 'p' + Math.random().toString(36).slice(2, 8);
 return netState.id
};
const netState = () => state.online;

function rawSend(bytes) { if (ws && wsOpen) { try { ws.send(bytes) } catch (e) { } } }
export function netPublish(topic, obj) { rawSend(mqttEncodePublish(topic, JSON.stringify(obj))) }

function connect() {
 setStatus('VERBINDE MIT SERVER...');
 /* FIX (Hugo #77): MQTT-over-WebSockets verlangt das Subprotokoll 'mqtt' —
   ohne ihn akzeptiert der Broker den Handshake NICHT (Verbindung haengt/zu). */
 try { ws = new WebSocket(NET_BROKERS[brokerIdx], 'mqtt') } catch (e) { setStatus('ONLINE NICHT VERFUEGBAR'); return }
 ws.binaryType = 'arraybuffer';
 ws.onopen = () => {
  wsOpen = true;
  rawSend(mqttEncodeConnect(myId()));
  const o = state.online;
  if (o.phase === 'search') {
   rawSend(mqttEncodeSubscribe(PREFIX + '/mm/' + o.boss));
   setStatus('SUCHE SPIELER FUER ' + o.boss.toUpperCase() + ' ...');
   publishPresence();
   if (presenceTimer) clearInterval(presenceTimer);
   presenceTimer = setInterval(publishPresence, 1500)
  }
 };
 ws.onmessage = ev => { for (const m of mqttParse(ev.data)) handlePacket(m) };
 ws.onerror = () => { };
 ws.onclose = () => {
  wsOpen = false;
  const o = state.online;
  if (!o.active || o.phase === 'off') return;
  if (brokerIdx < NET_BROKERS.length - 1) { brokerIdx++; connect(); return }
  setStatus('VERBINDUNG VERLOREN — ZURUECK IN DIE LOBBY');
  setTimeout(() => { if (state.online.active && state.online.phase !== 'playing') stopOnline() }, 1200)
 }
}

function publishPresence() {
 const o = state.online;
 if (o.active && (o.phase === 'search' || o.phase === 'vote')) netPublish(PREFIX + '/mm/' + o.boss, { i: myId(), b: o.boss })
}

/* ---------- Matchmaking-Logik ---------- */
export function startOnline(boss) {
 const o = state.online;
 o.active = true; o.boss = boss; o.phase = 'search'; o.role = null; o.hard = null;
 o.myVote = null; o.peerVote = null; o.roomId = null; o.peerId = null; o.lastPeer = 0; o.peer = null;
 brokerIdx = 0;
 voteButtons(false);
 connect()
}

export function stopOnline() {
 const o = state.online;
 if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null }
 o.active = false; o.phase = 'off'; o.role = null; o.hard = null;
 wsOpen = false;
 try { if (ws) ws.close() } catch (e) { }
 ws = null;
 voteButtons(false)
}

function pairWith(peerId) {
 const o = state.online;
 if (o.peerId) return; /* schon gepaart — niemals ueberpaaren (Hugo #77) */
 if (o.phase !== 'search' && o.phase !== 'vote') return;
 o.peerId = peerId;
 o.roomId = roomIdFor(myId(), peerId);
 o.role = decideHost(myId(), peerId) ? 'host' : 'client';
 o.phase = 'vote';
 /* Matchmaking-Kanal verlassen, Raum betreten */
 rawSend(mqttEncodeSubscribe(o.roomId));
 /* RACE-FIX (Hugo #77): SOFORT noch einmal Presence senden — der andere
   hat uns evtl. noch NIE gesehen (er hat uns gefunden, aber wir ihn noch
   nicht). Erst danach darf das bye den Matchmaking-Kanal verlassen. */
 publishPresence();
 if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null }
 setTimeout(() => { if (o.active && o.phase !== 'off') netPublish(PREFIX + '/mm/' + o.boss, { i: myId(), bye: 1 }) }, 3500);
 voteButtons(true);
 sendVote(o.myVote);
 setStatus('SPIELER GEFUNDEN! WAEHLE: NORMAL oder HARD' + (o.myVote !== null ? ' (deine Wahl: ' + (o.myVote ? 'HARD' : 'NORMAL') + ')' : ''));
}

export function sendVote(hard) {
 const o = state.online;
 if (o.phase !== 'vote') return;
 o.myVote = hard;
 netPublish(o.roomId, { t: 'vote', i: myId(), h: hard });
 checkVotes()
}

function checkVotes() {
 const o = state.online;
 if (o.phase !== 'vote' || o.myVote === null || o.peerVote === null) return;
 if (o.role !== 'host') { setStatus('WARTE AUF DEN ANDEREN ... (' + (o.peerVote ? 'HARD' : 'NORMAL') + ' gewaehlt)'); return }
 o.hard = resolveVotes(o.myVote, o.peerVote);
 netPublish(o.roomId, { t: 'go', h: o.hard });
 launchOnline()
}

function launchOnline() {
 const o = state.online;
 if (o.phase === 'playing') return;
 o.phase = 'playing';
 voteButtons(false);
 try { document.getElementById('onlineScreen').classList.remove('active') } catch (e) { }
 try { document.querySelectorAll('.screen').forEach(x => x.classList.remove('active')) } catch (e) { }
 try { document.getElementById('game').style.display = 'block' } catch (e) { }
 /* startGame importieren (lazy — Main laedt net.js nicht zirkulaer) */
 import("./main.js?v=72").then(m => { state.selectedBoss = o.boss; m.startGame(); showGameMessage('ONLINE-CO-OP: ' + o.boss.toUpperCase() + (o.hard ? ' \u2014 HARD MODE!' : ' \u2014 NORMAL'), 2.6) }).catch(() => { })
}

function handlePacket(m) {
 const o = state.online;
 let msg = null;
 try { msg = JSON.parse(m.payload) } catch (e) { return }
 if (m.topic.indexOf('/mm/') > 0 && msg.i && msg.i !== myId() && !msg.bye) {
  if (o.phase === 'search' && msg.b === o.boss) pairWith(msg.i);
  return
 }
 if (o.roomId && m.topic === o.roomId && msg.i !== myId()) {
  o.lastPeer = state.elapsedReal || Date.now();
  if (msg.t === 'vote') { o.peerVote = !!msg.h; checkVotes() }
  else if (msg.t === 'go' && o.role === 'client') { o.hard = !!msg.h; launchOnline() }
  else if (msg.t === 'st' && o.role === 'client') applySnapshot(msg)
  else if (msg.t === 'dmg' && o.role === 'host') netHostDamage(msg.n, msg.tid) /* FIX #78: tid war msg.tw (undefined) -> Turm-Schaden traf den BOSS */
  else if (msg.t === 'pp') { o.peer = { x: msg.x, y: msg.y, fa: msg.fa, mv: !!msg.mv, t: Date.now() } } /* MITSPIELER-SYNC (Hugo #78) */
  else if (msg.t === 'end') { stopOnlineKeepGame(); try { import("./ui.js?v=72").then(u => u.endGame(!!msg.w)) } catch (e) { } }
 }
}

/* ---------- Kampf-Sync ---------- */
export function netClientDamage(amount, towerId) {
 /* Client schickt seinen Schaden an den HOST (der Boss-HP ist dort die Wahrheit) */
 const o = state.online;
 if (o.role !== 'client' || o.phase !== 'playing') return false;
 netPublish(o.roomId, towerId === undefined ? { t: 'dmg', i: myId(), n: amount } : { t: 'dmg', i: myId(), n: amount, tid: towerId });
 return true
}

function netHostDamage(n, tid) {
 /* Host wendet den Schaden des Clients an — ECHTE Spielregeln via damageBoss/damageTower */
 if (typeof n !== 'number' || !(n > 0)) return;
 import("./entities.js?v=72").then(E => {
  const b = state.bosses.find(x => x.alive && x.type === state.online.boss);
  if (tid !== undefined && tid !== null) {
   const t = state.infernoTowers.find(x => x.id === tid && !x.destroyed);
   if (t) E.damageTower(t, n)
  } else if (b) E.damageBoss(b, n, true)
 }).catch(() => { })
}

export function netTick(dt) {
 /* im Kampf: Host sendet Snapshots, beide pruefen die Verbindung */
 const o = state.online;
 if (!o.active || o.phase !== 'playing') return;
 hbAcc += dt;
 if (hbAcc >= 3) { hbAcc = 0; netPublish(o.roomId, { t: 'hb', i: myId() }) }
 snapAcc += dt;
 if (snapAcc < .12) return;
 snapAcc = 0;
 /* MITSPIELER-SYNC (Hugo #78): BEIDE senden ihre eigene Position — sonst
   ist der Partner unsichtbar. Rendering als Geist in render.js. */
 if (state.player) netPublish(o.roomId, { t: 'pp', i: myId(), x: Math.round(state.player.x), y: Math.round(state.player.y), fa: Math.round((state.player.angle || 0) * 100) / 100, mv: state.player.moving ? 1 : 0 });
 if (o.role !== 'host') return;
 const b = state.bosses.find(x => x.alive && x.type === o.boss) || state.bosses.find(x => x.type === o.boss);
 if (!b) return;
 const tw = state.infernoTowers.map(t => [t.id, t.hp, t.destroyed ? 1 : 0]);
 netPublish(o.roomId, { t: 'st', i: myId(), hp: Math.round(b.hp), mhp: b.maxHp, sh: Math.round(b.shield || 0), vul: !!b.earthVulnerable, al: !!b.alive, x: Math.round(b.x), y: Math.round(b.y), a: Math.round(b.angle * 100) / 100, m: b.mode, tw })
}

function applySnapshot(msg) {
 const b = state.bosses.find(x => x.alive && x.type === state.online.boss);
 if (!b) return;
 if (typeof msg.hp === 'number') b.hp = msg.hp;
 if (typeof msg.mhp === 'number') b.maxHp = msg.mhp;
 if (typeof msg.sh === 'number' && b.shield !== undefined) b.shield = msg.sh;
 if (typeof msg.vul === 'boolean' && b.earthVulnerable !== undefined) b.earthVulnerable = msg.vul;
 if (msg.al === false && b.alive) { b.alive = false }
 if (typeof msg.x === 'number') { b.x += (msg.x - b.x) * .5; b.y += (msg.y - b.y) * .5 }
 if (typeof msg.a === 'number') b.angle = msg.a;
 if (msg.m) b.mode = msg.m;
 if (Array.isArray(msg.tw)) for (const [id, hp, de] of msg.tw) {
  const t = state.infernoTowers.find(x => x.id === id);
  if (t) { t.hp = hp; t.destroyed = !!de; t.eyeOn = !de }
 }
}

/* Online-Phase endet, aber das Spiel laeuft weiter (Sieg/Niederlage-Meldung) */
function stopOnlineKeepGame() {
 const o = state.online;
 if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null }
 o.phase = 'done'; o.active = false;
 try { if (ws) ws.close() } catch (e) { }
 ws = null; wsOpen = false
}
