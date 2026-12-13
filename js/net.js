/* ONLINE CO-OP (Hugo #75/#79) — 2-Spieler-Modus ueber oeffentlichen MQTT-Broker
   (sichere WebSocket, direkt aus dem Browser — kein eigener Server noetig).
   Ablauf seit #79:
     1. Lobby: ONLINE-Button an JEDEM Boss (immer sichtbar — Hugo #79).
     2. ONLINE-Screen ERST NACH DER WAHL: "MIT ZUFAELLIGEN SPIELER VERBINDEN"
        oder "SPIELER EINGEBEN" (Direct-Invite mit Anfrage + Annehmen/Ablehnen).
     3. KLASSEN-PHASE: beide waehlen ihre Klasse (der andere sieht sie live!).
     4. VOTE: NORMAL oder HARD — bei unterschiedlicher Meinung entscheidet der
        Zufall. FORCED-HARD (Hugo #79): hat EINER von beiden den Boss noch
        NIE geschafft, wird IMMER hard gespielt (keine Vote-Buttons).
     5. Kampf: HOST ist die Wahrheit fuer den Boss (HP/Schild/Tuerme/Position).
        Der Client schickt seinen Schaden als {t:'dmg'} an den Host und bekommt
        alle ~0.12s einen Snapshot {t:'st'}. Beide senden ihre eigene Position
        + Klasse als {t:'pp'} — der Mitspieler wird als ECHTE KLASSE gezeichnet
        (kein Geist mehr, mit Smoothing, Name + Klassenname als Label).
   Accounts (Hugo #79): Direct-Invites laufen ueber User-Topics
        bossrush79/usr/<username> — Empfang nur wenn eingeloggt (netListenForInvites).
   HARD MODE: Boss doppelte HP, Schaden x1.5 (damagePlayer), Boss-Cooldowns
        laufen 15% schneller (Boss-Update mit dt*1.15) — AUSSER bei PLANT, dessen
        Angriffs-Cooldowns unveraendert bleiben (main.js). */
import { state, banSet, banClear } from "./state.js?v=151"; /* HUGO #81: Bans */
import { showGameMessage, showOnlineHome, showInviteAsk, showClassPick, showOpBanner, addChatMessage } from "./ui.js?v=151";

export const NET_BROKERS = [
 "wss://broker.emqx.io:8084/mqtt",
 "wss://broker.hivemq.com:8884/mqtt",
 "wss://broker-cn.emqx.io:8084/mqtt",
 "wss://test.mosquitto.org:8081/mqtt",
 "wss://broker.hax.co.id:8084/mqtt"
];
/* Hugo #101: MEHRERE Broker + Rotation — je nach Netz/Land/Browser sind
   einzelne oeffentliche Broker blockiert oder langsam. Firefox/Safari/Chrome
   unterscheiden sich dabei v.a. darin, WELCHE Route sie nehmen — mit 5
   Broker-Fallbacks findet fast jede Verbindung einen Weg. */
const PREFIX = "bossrush79";
let ws = null, brokerIdx = 0, wsOpen = false;
let okBroker = 0; /* Hugo #101: letzter Broker, der WIRKLICH geoeffnet hat */
let connectTimer = null, pingTimer = null, lastConnectStart = 0;
let presenceTimer = null, hbTimer = null, snapAcc = 0, hbAcc = 0, presenceUntil = 0; /* Hugo #118: Presence-Grace nach dem Pairing */
let invTimeout = null, listenWanted = false, globalWanted = false;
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
/* Label: welche Klasse hat der Mitspieler? (Hugo #79: live sichtbar) */
function setPeerClassLabel(txt) {
 try { const el = document.getElementById('onlinePeerClass'); if (el) el.textContent = txt || '' } catch (e) { }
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
/* Hugo #119: MITSPIELER-FX — Angriffe/Beschwoerungen des Partners sichtbar machen */
export function sendFx(fx) {
 const o = state.online;
 if (o.active && o.roomId && o.phase === 'playing' && wsOpen) netPublish(o.roomId, Object.assign({ t: 'fx', i: myId() }, fx))
}
function applyPeerFx(msg) {
 if (msg.k === 'shot') {
  state.projectiles.push({ x: +msg.x || 0, y: +msg.y || 0, vx: +msg.vx || 0, vy: +msg.vy || 0, r: +msg.r || 6, life: +msg.life || 1.2, damage: 0, peer: true, fling: msg.fling || null });
 } else if (msg.k === 'summon') {
  state.gSlimes.push({ id: ++state.spawnId, x: +msg.x || 0, y: +msg.y || 0, r: 16, tier: 1, hp: 1, maxHp: 1, weapon: msg.w || 'sword', green: false, peer: true, peerLife: 8, vx: 0, vy: 0, angle: 0, flash: 0, attackCooldown: 99, shootTimer: 99, dash: 0, wait: 0, sprinting: false, sprintT: 0, koT: 0, throwTimer: 99, wobble: Math.random() * 6.28, alive: true, type: 'gslime' });
 } else {
  state.effects.push({ type: 'peerFx', k: msg.k || 'swing', x: +msg.x || 0, y: +msg.y || 0, a: +msg.a || 0, life: .45 });
 }
}

export const decideHost = (a, b) => a < b; /* kleinere ID = HOST */
export function resolveVotes(myVote, peerVote, rnd = Math.random) {
 if (myVote === peerVote) return myVote;
 return rnd() < .5
}
export const roomIdFor = (a, b) => PREFIX + '/room/' + [a, b].sort().join('-');
export const userTopicFor = n => PREFIX + '/usr/' + String(n || '').trim();
/* ---------- SUPERADMIN-OPS (Hugo #81) ----------
   Topics bossrush79/op/<name-lowercase> + bossrush79/op/all. Der Superadmin
   sendet Befehle an EINEN Spieler (Name) oder ALLE ('all'). WICHTIG (ehrlich):
   der Broker ist oeffentlich — jeder kann dort mithoeren/sendet; eine echte
   Authentifizierung gibt es OHNE Server nicht. Fuer ein Browser-Spiel ok. */
export const opTopicFor = n => PREFIX + '/op/' + String(n || '').trim().toLowerCase();
export const OP_ALL_TOPIC = PREFIX + '/op/all';
/* ---------- GLOBAL-CHAT (Hugo #83) ----------
   Ein Topic fuer ALLE: bossrush79/chat. Jeder (eingeloggte) Spieler kann
   schreiben, jeder sieht alles — auch im Kampf. Ohne History-Server gilt:
   man sieht die Nachrichten, solange man verbunden ist. */
export const CHAT_TOPIC = PREFIX + '/chat';
let chatCd = 0;
export function netChat(text) {
 const txt = String(text || '').trim().slice(0, 140);
 if (!txt) return false;
 if (Date.now() < chatCd) return false; /* Spam-Bremse: max. 1 Nachricht / 1,5s */
 chatCd = Date.now() + 1500;
 netPublish(CHAT_TOPIC, { t: 'chat', i: myId(), n: state.user.name || 'GAST', x: txt });
 return true
}

export function netOp(target, cmd, args = []) {
 const t = String(target || '').trim();
 if (!t || !cmd) return false;
 const topic = t.toLowerCase() === 'all' ? OP_ALL_TOPIC : opTopicFor(t);
 netPublish(topic, { t: 'op', cmd, args, from: state.user.name || 'SUPERADMIN' });
 return true
}

/* ---------- Verbindung ---------- */
export const myId = () => {
 if (!state.online.id) state.online.id = 'p' + Math.random().toString(36).slice(2, 8);
 return state.online.id
};

function rawSend(bytes) { if (ws && wsOpen) { try { ws.send(bytes) } catch (e) { } } }
export function netPublish(topic, obj) { rawSend(mqttEncodePublish(topic, JSON.stringify(obj))) }

function connect() {
 setStatus(listenWanted && state.online.phase === 'off' ? 'BEREIT (EINLADUNGEN EMPFANGEN)' : 'VERBINDE MIT SERVER ' + (brokerIdx + 1) + '/' + NET_BROKERS.length + ' ...');
 if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
 /* FIX (Hugo #77): MQTT-over-WebSockets verlangt das Subprotokoll 'mqtt' —
   ohne ihn akzeptiert der Broker den Handshake NICHT (Verbindung haengt/zu). */
 try { ws = new WebSocket(NET_BROKERS[brokerIdx], 'mqtt') } catch (e) { nextBrokerSoon(); return }
 lastConnectStart = Date.now();
 const sock = ws;
 ws.binaryType = 'arraybuffer';
 /* Hugo #101: CONNECT-TIMEOUT — haengt ein Broker (nie onopen, z.B. blockiert
   im Netz/Firewall), darf NICHT ewig "VERBINDE..." stehen bleiben: nach 7s
   weiter zum naechsten Broker. */
 connectTimer = setTimeout(() => { if (ws === sock && !wsOpen) { try { sock.close() } catch (err) { } } }, 7000);
 ws.onopen = () => {
  if (ws !== sock) return;
  wsOpen = true;
  okBroker = brokerIdx; /* dieser Broker geht — merken (Hugo #101) */
  if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
  /* Hugo #101: MQTT-PING (Keepalive) — der CONNECT sagt 60s Keepalive, aber
     es wurde NIE ein PING gesendet! In der Klassen-/Vote-Phase ist es still
     (Presence stoppt, hb kommt erst im Spiel) -> der Broker kickt nach ~90s
     Funkstille. Genau deshalb verbindete sich der Computer nicht mehr:
     die Verbindung war tot, bevor sich beide gefunden hatten. Jetzt alle
     25s ein PINGREQ, solange der Socket offen ist. */
  if (pingTimer) clearInterval(pingTimer);
  pingTimer = setInterval(() => { if (wsOpen && ws) rawSend(mqttEncodePing()) }, 25000);
  rawSend(mqttEncodeConnect(myId()));
  const o = state.online;
  /* User-Topic abonnieren (Direct-Invites + Antworten) — wenn eingeloggt */
  if (state.user.name) {
   rawSend(mqttEncodeSubscribe(userTopicFor(state.user.name)));
   /* SUPERADMIN-OPS (Hugo #81): eigene Op-Topics mithoeren */
   rawSend(mqttEncodeSubscribe(opTopicFor(state.user.name)));
   rawSend(mqttEncodeSubscribe(OP_ALL_TOPIC))
  }
  /* GLOBAL-CHAT (Hugo #83): einer fuer alle */
  rawSend(mqttEncodeSubscribe(CHAT_TOPIC))
  /* ONLINE-FIX #88: RAUM-TOPIC BEI JEDEM (RE-)CONNECT NEU ABONNIEREN!
     Vorher wurde nur in pairWith() subscribed — bei einem WebSocket-Abbruch
     mitten im Kampf (iPad-Sperre, Funkloch, Broker-Wechsel) war man nach dem
     Reconnect NICHT mehr im Raum: Snapshots/dmg/end kamen NIE wieder an.
     Folge: der Mitspieler konnte keine Tuerme mehr beschaedigen und sah
     keine Erschoepfungs-Phase mehr. */
  if (o.roomId && o.phase !== 'off' && o.phase !== 'search') rawSend(mqttEncodeSubscribe(o.roomId))
  if (o.phase === 'search') {
   if (o.directTarget) {
    /* DIRECT-INVITE (Hugo #79): Anfrage an den gewuenschten Spieler */
    setStatus('SENDE ANFRAGE AN ' + String(o.directTarget).toUpperCase() + ' ...');
    netPublish(userTopicFor(o.directTarget), { t: 'req', i: myId(), n: state.user.name || 'SPIELER', boss: o.boss });
    if (invTimeout) clearTimeout(invTimeout);
    invTimeout = setTimeout(() => {
     if (state.online.active && state.online.phase === 'search' && state.online.directTarget) {
      setStatus('SPIELER NICHT ERREICHBAR — HAT ER DAS SPIEL OFFEN UND IST EINGELOGGT?');
      state.online.directTarget = null;
      showOnlineHome()
     }
    }, 7000)
   } else {
    rawSend(mqttEncodeSubscribe(PREFIX + '/mm/' + o.boss));
    setStatus('SUCHE SPIELER FUER ' + o.boss.toUpperCase() + ' ...');
    publishPresence();
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = setInterval(publishPresence, 1500)
   }
  }
 };
 ws.onmessage = ev => { if (ws !== sock) return; const d = ev.data; /* Hugo #101: Browser liefern Binaries unterschiedlich — Blob (Browser-Default) defensiv in ArrayBuffer wandeln */ if (typeof Blob !== 'undefined' && d instanceof Blob) { d.arrayBuffer().then(ab => { if (ws === sock) for (const m of mqttParse(ab)) handlePacket(m) }).catch(() => { }); return } for (const m of mqttParse(d)) handlePacket(m) };
 ws.onerror = () => { };
 ws.onclose = () => {
  if (ws !== sock) return;
  if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
  if (pingTimer) { clearInterval(pingTimer); pingTimer = null }
  wsOpen = false; ws = null;
  const o = state.online;
  const wanted = (o.active && o.phase !== 'off') || globalWanted || (listenWanted && state.user.name);
  if (!wanted) return;
  /* Hugo #101: Broker-ROTATION in JEDEM Modus — vorher blieb der Nur-
     Empfangs-Modus (Einladungen hoeren) fuer immer am BROKER 0 haengen:
     war der im Netz des Computers blockiert, kam NIE eine Verbindung zustande. */
  nextBrokerSoon()
 }
}

/* Hugo #101: zum naechsten Broker rotieren + sauber neu verbinden (mit kleiner
   Pause, wenn der letzte Versuch sofort scheiterte — sonst Dauer-Loop). */
function nextBrokerSoon() {
 brokerIdx = (brokerIdx + 1) % NET_BROKERS.length;
 const fast = Date.now() - lastConnectStart < 1500;
 const wait = fast ? 1200 : 200;
 setTimeout(() => {
  const o = state.online;
  if (((o.active && o.phase !== 'off') || globalWanted || (listenWanted && state.user.name)) && !ws) connect()
 }, wait)
}

function publishPresence() {
 const o = state.online;
 /* Hugo #118: nach dem Pairing noch ~6s weiter Presence senden — sonst bleibt der
   andere ewig bei "SUCHE SPIELER", wenn sein SUBSCRIBE beim Broker spaeter ankam */
 const grace = o.phase === 'class' && presenceUntil && Date.now() < presenceUntil;
 if (o.active && !o.directTarget && (o.phase === 'search' || o.phase === 'vote' || grace)) netPublish(PREFIX + '/mm/' + o.boss, { i: myId(), b: o.boss, n: state.user.name || '' });
 if (presenceTimer && o.phase === 'class' && presenceUntil && Date.now() >= presenceUntil) { clearInterval(presenceTimer); presenceTimer = null }
}

/* ---------- Boot: auf Direct-Invites hoeren (nur wenn eingeloggt + kein aktives Online) ---------- */
export function netListenForInvites() {
 if (!state.user.name) return;
 if (ws) return; /* schon verbunden (Online-Suche laeuft) */
 listenWanted = true;
 brokerIdx = okBroker; /* Hugo #101: beim Broker starten, der ZULETZT ging */
 connect()
}

/* GLOBAL-VERBINDUNG (Chat): ab erstem Laden mit dem Broker verbinden und das
   globale Chat-Topic abonnieren — fuer ALLE (auch Gaeste, ohne Login), damit
   Chat-Nachrichten jederzeit ankommen (Log + Toast im Kampf). */
export function netConnectGlobal() {
 globalWanted = true;
 if (typeof WebSocket === 'undefined') return; /* z.B. Test-Harness ohne WS */
 const o = state.online;
 if (((o.active && o.phase !== 'off') || globalWanted || (listenWanted && state.user.name)) && !ws) {
  brokerIdx = okBroker;
  connect()
 }
}

/* ---------- ONLINE-Start (Hugo #79): ERST nach der Wahl im ONLINE-Screen ---------- */
export function startOnline(boss, opts = {}) {
 const o = state.online;
 /* Hugo #128: Level-2-Bosse ohne Level 2 nicht online startbar (doppelte Sperre zur UI) */
 if (['snake', 'plant', 'earthDragon', 'slimeGeneral'].includes(boss) && !(state.unlocks.healer && state.unlocks.ember && state.unlocks.gunner)) {
  setStatus('LEVEL 2 NOCH NICHT ERREICHT — ERST SNAKE SOLO FREISCHALTEN!');
  return
 }
 if (ws) { try { ws.close() } catch (e) { } ws = null; wsOpen = false }
 o.active = true; o.boss = boss; o.phase = 'search'; o.role = null; o.hard = null;
 o.myVote = null; o.peerVote = null; o.roomId = null; o.peerId = null; o.lastPeer = 0; o.peer = null;
 o.myClass = null; o.peerClass = null;
 /* FORCED-HARD (Hugo #79): Boss noch nie geschafft -> NUR hard mode */
 o.myForced = !state.beaten[boss]; o.peerForced = false;
 o.inviteFrom = null;
 o.directTarget = opts.mode === 'direct' ? String(opts.target || '').trim() : null;
 brokerIdx = okBroker; /* Hugo #101: beim Broker starten, der ZULETZT ging */
 voteButtons(false);
 setPeerClassLabel('');
 try { document.getElementById('onlineHome').style.display = 'none' } catch (e) { }
 try { document.getElementById('onlineClassPick').style.display = 'none' } catch (e) { }
 try { document.getElementById('onlineInviteAsk').style.display = 'none' } catch (e) { }
 connect()
}

export function stopOnline() {
 const o = state.online;
 if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null }
 if (invTimeout) { clearTimeout(invTimeout); invTimeout = null }
 if (pingTimer) { clearInterval(pingTimer); pingTimer = null } /* Hugo #101 */
 if (connectTimer) { clearTimeout(connectTimer); connectTimer = null } /* Hugo #101 */
 o.active = false; o.phase = 'off'; o.role = null; o.hard = null;
 o.inviteFrom = null; o.directTarget = null;
 presenceUntil = 0;
 listenWanted = false;
 wsOpen = false;
 try { if (ws) ws.close() } catch (e) { }
 ws = null;
 voteButtons(false);
 setPeerClassLabel('')
}

/* ---------- Paarung -> KLASSEN-PHASE (Hugo #79) ---------- */
function pairWith(peerId, peerName) {
 const o = state.online;
 if (o.peerId) return; /* schon gepaart — niemals ueberpaaren (Hugo #77) */
 if (o.phase !== 'search' && o.phase !== 'vote') return;
 o.peerId = peerId;
 if (peerName) o.peerName = peerName;
 o.roomId = roomIdFor(myId(), peerId);
 o.role = decideHost(myId(), peerId) ? 'host' : 'client';
 o.phase = 'class';
 /* Matchmaking-Kanal verlassen, Raum betreten */
 rawSend(mqttEncodeSubscribe(o.roomId));
 /* RACE-FIX (Hugo #77): SOFORT noch einmal Presence senden — der andere
   hat uns evtl. noch NIE gesehen (er hat uns gefunden, aber wir ihn noch
   nicht). Erst danach darf das bye den Matchmaking-Kanal verlassen. */
 presenceUntil = Date.now() + 6000; /* Hugo #118: Grace-Fenster — Intervall NICHT sofort stoppen (VOR der Presence setzen!) */
 publishPresence();
 setTimeout(() => { if (o.active && o.phase !== 'off') netPublish(PREFIX + '/mm/' + o.boss, { i: myId(), bye: 1 }) }, 3500);
 voteButtons(false);
 setPeerClassLabel('WARTE AUF DEINE KLASSENWAHL ...');
 showClassPick();
 setStatus('SPIELER GEFUNDEN' + (o.peerName ? ': ' + o.peerName.toUpperCase() : '') + '! WAEHLE DEINE KLASSE' + (o.myForced ? ' (danach: NUR HARD)' : ''))
}

/* ---------- Klassen-Phase (Hugo #79) ---------- */
export function sendClass(cls) {
 const o = state.online;
 if (o.phase !== 'class' && o.phase !== 'vote') return;
 o.myClass = cls;
 state.selected = cls;
 netPublish(o.roomId, { t: 'cls', i: myId(), c: cls, n: state.user.name || '' });
 checkClasses()
}

function checkClasses() {
 const o = state.online;
 if (o.phase !== 'class' || !o.myClass || !o.peerClass) {
  if (o.phase === 'class' && o.peerClass) setPeerClassLabel((o.peerName ? o.peerName.toUpperCase() : 'GEGNER') + ': ' + o.peerClass.toUpperCase() + ' — DU WAEHLST NOCH ...');
  return
 }
 o.phase = 'vote';
 setPeerClassLabel((o.peerName ? o.peerName.toUpperCase() : 'GEGNER') + ': ' + o.peerClass.toUpperCase());
 /* FORCED-HARD (Hugo #79): einer hat den Boss nie geschafft -> NUR HARD */
 if (o.myForced || o.peerForced) {
  voteButtons(false);
  setStatus('NUR HARD MODE — EINER HAT DEN BOSS NOCH NICHT GESCHAFFT');
  sendVote(true)
 } else {
  voteButtons(true);
  setStatus('KLASSEN STEHEN! WAEHLE: NORMAL oder HARD');
  /* FIX #88: NUR senden, wenn WIR wirklich schon gewaehlt haben. Vorher ging
     hier sendVote(null) raus — der Mitspieler las daraus peerVote=false
     (NORMAL!) und der Host startete bei gemischten Werten per ZUFALL —
     "hard mode ist auf einmal normal". */
  if (o.myVote !== null) sendVote(o.myVote)
 }
}

export function sendVote(hard) {
 const o = state.online;
 if (o.phase !== 'vote') return;
 o.myVote = hard;
 netPublish(o.roomId, { t: 'vote', i: myId(), h: hard, f: o.myForced ? 1 : 0 });
 checkVotes()
}

function checkVotes() {
 const o = state.online;
 if (o.phase !== 'vote' || o.myVote === null || o.peerVote === null) return;
 if (o.role !== 'host') { setStatus('WARTE AUF DEN ANDEREN ... (' + (o.peerVote ? 'HARD' : 'NORMAL') + ' gewaehlt)'); return }
 /* FORCED-HARD (Hugo #79): mindestens einer unbeaten -> IMMER hard */
 o.hard = (o.myForced || o.peerForced) ? true : resolveVotes(o.myVote, o.peerVote);
 netPublish(o.roomId, { t: 'go', h: o.hard });
 launchOnline()
}

function launchOnline() {
 const o = state.online;
 if (o.phase === 'playing') return;
 o.phase = 'playing';
 voteButtons(false);
 try { document.querySelectorAll('.screen').forEach(x => x.classList.remove('active')) } catch (e) { }
 try { document.getElementById('onlineScreen').classList.remove('active') } catch (e) { }
 try { document.getElementById('game').style.display = 'block' } catch (e) { }
 /* startGame importieren (lazy — Main laedt net.js nicht zirkulaer) */
 import("./main.js?v=151").then(m => {
  state.selected = o.myClass || state.selected; /* Hugo #79: jeder spielt seine GEWAEHLTE Klasse */
  state.selectedBoss = o.boss;
  m.startGame();
  showGameMessage('ONLINE-CO-OP: ' + o.boss.toUpperCase() + (o.hard ? ' — HARD MODE!' : ' — NORMAL'), 2.6)
 }).catch(() => { })
}

/* ---------- Direct-Invite (Hugo #79) ---------- */
export function requestPlayer(name, boss) {
 const target = String(name || '').trim();
 if (!target) { setStatus('BITTE EINEN SPIELERNAMEN EINGEBEN'); return false }
 if (!state.user.name) { setStatus('ERST EINLOGGEN (ACCOUNT) — SONST KANN DICH NIEMAND ERREICHEN'); return false }
 startOnline(boss, { mode: 'direct', target });
 return true
}

export function acceptInvite() {
 const o = state.online, inv = o.inviteFrom;
 if (!inv || !inv.id) return;
 o.inviteFrom = null;
 o.active = true; o.boss = inv.boss; o.phase = 'search'; o.role = null; o.peerId = null;
 o.myClass = null; o.peerClass = null; o.myForced = !state.beaten[inv.boss]; o.peerForced = false;
 voteButtons(false);
 netPublish(userTopicFor(inv.name), { t: 'acc', i: myId(), n: state.user.name || '' });
 pairWith(inv.id, inv.name)
}

export function declineInvite() {
 const o = state.online, inv = o.inviteFrom;
 if (!inv) return;
 o.inviteFrom = null;
 netPublish(userTopicFor(inv.name), { t: 'dec', i: myId(), n: state.user.name || '' });
 showOnlineHome()
}

function handlePacket(m) {
 const o = state.online;
 let msg = null;
 try { msg = JSON.parse(m.payload) } catch (e) { return }
 /* USER-TOPICS (Hugo #79): Anfragen + Antworten auf bossrush79/usr/<name> */
 if (m.topic.indexOf('/usr/') > 0) {
  if (state.user.name && m.topic === userTopicFor(state.user.name)) {
   if (msg.t === 'req' && msg.i && msg.i !== myId()) {
    if (o.active && o.phase !== 'off') { netPublish(userTopicFor(msg.n), { t: 'dec', i: myId(), n: state.user.name }) } /* beschaeftigt */
    else { o.inviteFrom = { id: msg.i, name: msg.n, boss: msg.boss }; showInviteAsk(msg.n, msg.boss) }
   } else if (msg.t === 'acc' && o.directTarget && o.phase === 'search') {
    if (invTimeout) { clearTimeout(invTimeout); invTimeout = null }
    o.directTarget = null;
    pairWith(msg.i, msg.n)
   } else if (msg.t === 'dec' && o.phase === 'search') {
    if (invTimeout) { clearTimeout(invTimeout); invTimeout = null }
    setStatus(String(msg.n || o.directTarget || 'SPIELER').toUpperCase() + ' HAT ABGELEHNT');
    o.directTarget = null;
    showOnlineHome()
   }
  }
  return
 }
 /* GLOBAL-CHAT (Hugo #83): Nachrichten von anderen anzeigen */
 if (m.topic === CHAT_TOPIC && msg.t === 'chat') {
  if (msg.i && msg.i !== myId() && msg.x) addChatMessage(String(msg.n || 'GAST'), String(msg.x).slice(0, 140));
  return
 }
 /* SUPERADMIN-OPS (Hugo #81): Befehle vom Superadmin anwenden — nur wenn
   das Topic MIR gehoert (oder 'all' ist) und ich eingeloggt bin */
 if (m.topic.indexOf('/op/') > 0 && msg.t === 'op') {
  if (state.user.name && (m.topic === opTopicFor(state.user.name) || m.topic === OP_ALL_TOPIC)) applyOp(msg.cmd, msg.args || []);
  return
 }
 if (m.topic.indexOf('/mm/') > 0 && msg.i && msg.i !== myId() && !msg.bye) {
  /* Hugo #118: auch nach dem Pairing auf die Presence DES PEERS antworten —
     so kommt der andere garantiert mit (sonst: einer bei Auswahl, anderer sucht ewig) */
  if (msg.b === o.boss && !o.directTarget && (o.phase === 'search' || (o.phase === 'class' && o.peerId === msg.i))) {
   if (o.phase === 'search') pairWith(msg.i, msg.n);
   else publishPresence()
  }
  return
 }
 if (o.roomId && m.topic === o.roomId && msg.i !== myId()) {
  o.lastPeer = Date.now();
  if (msg.t === 'fx') { applyPeerFx(msg) } /* Hugo #119: Partner-Angriffe/Beschwoerungen anzeigen */
  else if (msg.t === 'cls') { o.peerClass = String(msg.c || 'faust'); if (msg.n) o.peerName = msg.n; checkClasses() }
  else if (msg.t === 'vote') { /* FIX #88: h=null (noch nicht gewaehlt) darf NICHT zu false werden — vorher zaehlte ein null-Vote wie ein NORMAL-Vote und der Host konnte per Zufall NORMAL starten, obwohl beide HARD wollten */
   o.peerVote = (msg.h === true) ? true : (msg.h === false) ? false : null;
   o.peerForced = !!msg.f; checkVotes() }
  else if (msg.t === 'go' && o.role === 'client') { o.hard = !!msg.h; launchOnline() }
  else if (msg.t === 'st' && o.role === 'client') applySnapshot(msg)
  else if (msg.t === 'dmg' && o.role === 'host') netHostDamage(msg.n, msg.tid) /* FIX #78: tid war msg.tw (undefined) -> Turm-Schaden traf den BOSS */
  else if (msg.t === 'pp') { /* MITSPIELER-SYNC (#78) + Klasse (#79) + SMOOTHING (#88):
     Geschwindigkeit aus den letzten zwei Paketen messen, Render-Position (sx/sy)
     bleibt erhalten und laeuft im netTick sanft nach — kein Teleportieren mehr.
     v = Protokoll-Version (Warnung bei alter Version des Mitspielers). */
   const now = Date.now(), old = o.peer;
   const dtP = old ? Math.min(.5, Math.max(.03, (now - (old.t || now)) / 1000)) : .12;
   const clampV = v => Math.max(-700, Math.min(700, v));
   const nvx = old ? clampV((msg.x - old.x) / dtP) : 0, nvy = old ? clampV((msg.y - old.y) / dtP) : 0;
   const keep = old && Number.isFinite(old.sx) ? { sx: old.sx, sy: old.sy, wt: old.wt || 0 } : { sx: msg.x, sy: msg.y, wt: 0 };
   o.peer = { x: msg.x, y: msg.y, sx: keep.sx, sy: keep.sy, vx: nvx, vy: nvy, wt: keep.wt, fa: msg.fa, mv: !!msg.mv, c: msg.c, n: msg.n, v: msg.v | 0, t: now };
   if (msg.v && msg.v !== NET_PROTO) setPeerVersionWarning()
  }
  else if (msg.t === 'end') { stopOnlineKeepGame(); try { import("./ui.js?v=151").then(u => u.endGame(!!msg.w)) } catch (e) { } }
  /* ONLINE-SPECTATE (Tod): Mitspieler ist gestorben — Spectate/Vote im ui.js */
  else if (msg.t === 'dead') { o.peerDead = true; try { import("./ui.js?v=151").then(u => u.onPeerDead()) } catch (e) { } }
  else if (msg.t === 'vote') { try { import("./ui.js?v=151").then(u => u.onPeerVote(msg.i)) } catch (e) { } }
  else if (msg.t === 'voteCancel') { o.votes = []; try { import("./ui.js?v=151").then(u => u.onVoteCancel()) } catch (e) { } }
 }
}

/* ---------- Protokoll-Version (Hugo #88): alter Client = Warnung ---------- */
export const NET_PROTO = 2;
let peerVersionWarned = false;
function setPeerVersionWarning() {
 if (peerVersionWarned) return;
 peerVersionWarned = true;
 setStatus('ACHTUNG: DEIN MITSPIELER HAT EINE ALTE VERSION — BITTE SEITE NEU LADEN (BEIDE)!');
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
 import("./entities.js?v=151").then(E => {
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
 /* ONLINE-FIX #88: SMOOTHING — Render-Position des Mitspielers zieht JEDEM
   Frame sanft nach (dt-normalisiert) und wird um die gemessene Geschwindigkeit
   nach vorne extrapoliert. Vorher wurden die rohen 0,12s-Positionen gezeichnet
   (= ruckartiges Vorwaerts-Teleportieren + komisches Laufen). */
 const pr = o.peer;
 if (pr && Number.isFinite(pr.sx)) {
  const lead = Math.min(.12, Math.max(0, Date.now() - (pr.t || Date.now()))) / 1000;
  const tx = pr.x + (pr.vx || 0) * lead, ty = pr.y + (pr.vy || 0) * lead;
  const k = 1 - Math.exp(-10 * dt);
  pr.sx += (tx - pr.sx) * k; pr.sy += (ty - pr.sy) * k;
  if (pr.mv) pr.wt = (pr.wt || 0) + dt
 }
 snapAcc += dt;
 if (snapAcc < .12) return;
 snapAcc = 0;
 /* MITSPIELER-SYNC (#78/#79): BEIDE senden ihre eigene Position + KLASSE —
   sonst ist der Partner unsichtbar. Rendering als echte Klassenfigur.
   #88: v=Protokoll-Version + sanftes Nachziehen (Smoothung unten). */
 if (state.player) netPublish(o.roomId, { t: 'pp', i: myId(), x: Math.round(state.player.x), y: Math.round(state.player.y), fa: Math.round((state.player.angle || 0) * 100) / 100, mv: state.player.moving ? 1 : 0, c: state.selected, n: state.user.name || '', v: NET_PROTO });
 if (o.role !== 'host') return;
 const b = state.bosses.find(x => x.alive && x.type === o.boss) || state.bosses.find(x => x.type === o.boss);
 if (!b) return;
 const tw = state.infernoTowers.map(t => [t.id, t.hp, t.destroyed ? 1 : 0]);
 /* #88: ex = exhaustedTimer — ohne ihn hing der Drache beim CLIENT in der
   Erschoepfungs-Phase fest (undefined-dt = NaN, Uebergang kam nie an). */
 /* Hugo #140: ALLE Timer des Bosses mitsenden (tm) + seine Projektile (pj) — sonst laufen
    Phasen/Angriffe auf Host und Client auseinander (Gunball z. B. hier verwundbar, dort am Schiessen) */
 const tm = {};
 for (const k in b) if (/^(.*Timer|.*Cooldown|phase|dash|wait)$/.test(k) && typeof b[k] === 'number') tm[k] = Math.round(b[k] * 100) / 100;
 const pj = (state.enemyProjectiles || []).map(p => [Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy), p.r | 0, Math.round(p.damage || 0), p.type || '']);
 netPublish(o.roomId, { t: 'st', i: myId(), hp: Math.round(b.hp), mhp: b.maxHp, sh: Math.round(b.shield || 0), vul: !!b.earthVulnerable, al: !!b.alive, x: Math.round(b.x), y: Math.round(b.y), a: Math.round(b.angle * 100) / 100, m: b.mode, ex: Math.max(0, Math.round((b.exhaustedTimer || 0) * 10) / 10), tm, pj, tw })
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
 if (typeof msg.ex === 'number') b.exhaustedTimer = msg.ex; /* #88: Exhaust-Timer mitsyncen */
 if (msg.tm && typeof msg.tm === 'object') for (const k in msg.tm) if (typeof msg.tm[k] === 'number' && k in b) b[k] = msg.tm[k]; /* Hugo #140: ALLE Boss-Timer vom Host */
 if (Array.isArray(msg.pj)) { /* Hugo #140: Gegner-Projektile vom Host spiegeln (gleichzeitig auf beiden!) */
  state.enemyProjectiles = msg.pj.map(a => ({ x: a[0], y: a[1], vx: a[2], vy: a[3], r: a[4] || 8, damage: a[5] || 5, life: 4, type: a[6] || 'shot', age: 0 }))
 }
 if (Array.isArray(msg.tw)) for (const [id, hp, de] of msg.tw) {
  const t = state.infernoTowers.find(x => x.id === id);
  if (t) { t.hp = hp; t.destroyed = !!de; t.eyeOn = !de }
 }
}

/* Online-Phase endet, aber das Spiel laeuft weiter (Sieg/Niederlage-Meldung) */
function stopOnlineKeepGame() {
 const o = state.online;
 if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null }
 if (invTimeout) { clearTimeout(invTimeout); invTimeout = null }
 o.phase = 'done'; o.active = false;
 try { if (ws) ws.close() } catch (e) { }
 ws = null; wsOpen = false
}

/* ---------- SUPERADMIN: OP-AUSFUEHRUNG (Hugo #81) ----------
   applyOp(cmd, args) wird (a) vom Op-Channel aufgerufen (Befehl des
   Superadmin trifft MICHELIN) und (b) lokal von der Konsole (Selbsttest).
   Lazy-Imports vermeiden harte Import-Zirkularitaet. */
export function applyOp(cmd, args = []) {
 const s = state, a0 = String(args[0] || '').trim().toLowerCase();
 if (cmd === 'forceboss') {
  if (!a0) return;
  s.selectedBoss = a0 === 'earth' ? 'earthDragon' : a0;
  s.catastrophes = [];
  import("./main.js?v=151").then(m => { m.startGame(); showGameMessage('SUPERADMIN: BOSS ' + s.selectedBoss.toUpperCase() + ' ERZWUNGEN!', 2.6) }).catch(() => { });
  return
 }
 if (cmd === 'forceclass') {
  if (!a0) return;
  import("./config.js?v=151").then(cf => {
   const c = cf.classes[a0]; if (!c) return;
   const ratio = s.player ? s.player.hp / s.player.maxHp : 1;
   s.selected = a0;
   if (s.player) { s.player.maxHp = c.hp; s.player.hp = Math.max(1, Math.round(c.hp * ratio)) }
   showGameMessage('SUPERADMIN: KLASSE ' + c.name + ' ERZWUNGEN!', 2.4)
  }).catch(() => { });
  return
 }
 if (cmd === 'heal') { if (s.player) { s.player.hp = s.player.maxHp; showGameMessage('SUPERADMIN: HEILTRANK!', 2) } return }
 if (cmd === 'healnuke') { import("./catastrophe.js?v=151").then(K => K.startBomb('heal')).catch(() => { }); return } /* FALLING ATOMBOMBE (Hugo #84) */
 if (cmd === 'nuke') { import("./catastrophe.js?v=151").then(K => K.startBomb('nuke')).catch(() => { }); return } /* FALLING ATOMBOMBE (Hugo #84) */
 if (cmd === 'spawnboss') { import("./console.js?v=151").then(C => C.adminSpawn(a0 || 'slime')).catch(() => { }); return }
 if (cmd === 'morph') { import("./morph.js?v=151").then(M => { if (M.MORPH_STATS[a0]) M.startMorph(a0) }).catch(() => { }); return }
 if (cmd === 'tsunami' || cmd === 'acid') { import("./catastrophe.js?v=151").then(K => K.startCatastrophe(cmd)).catch(() => { }); return }
 if (cmd === 'secret') { applySecret(a0); return }
 if (cmd === 'msg') {
  /* BROADCAST (Hugo #82): Nachricht des Superadmin — Banner unten, 6s, egal wo */
  const txt = String(Array.isArray(args) ? args.join(' ') : args || '').trim();
  if (txt) showOpBanner(txt.slice(0, 140));
  return
 }
 if (cmd === 'selfban') { banSet(state.user.name || '', Number(args[0]) || 10); showGameMessage('GEBANNT (SUPERADMIN) \u2014 NEUSTART/LOGIN BLOCKIERT', 3) ; return }
 if (cmd === 'selfunban') { banClear(state.user.name || ''); return }
}

/* SECRET (Hugo #81 PAKET 1 + Hugo #84 PAKET 2):
   maps: void | jungle | labyrinth | dungeon | build (BAU-MAP) — "secret map <name>"
   boss: gunball (VOID GUNBALL) | nexus (NEXUS, komplett neu) — "secret boss <name>" */
export function applySecret(n) {
 const s = state;
 if (n === 'map' || n === '1') {
  s.secretMap = s.secretMap === 'void' ? null : 'void';
  showGameMessage(s.secretMap ? 'SECRET MAP: VOID ARENA!' : 'SECRET MAP AUS', 2.6);
  return
 }
 if (n === 'void' || n === 'jungle' || n === 'labyrinth' || n === 'dungeon' || n === 'build' || n === 'aus') {
  import("./maps.js?v=151").then(M => M.startSecretMap(n)).catch(() => { });
  return
 }
 if (n === 'boss' || n === '2' || n === 'nexus' || n === '3') {
  /* Hugo #87: der SECRET-BOSS-Knopf beschwoert jetzt NEXUS (den neuen Boss) —
     VOID GUNBALL bleibt ueber 'secret boss gunball' / die BOSS-Auswahl erreichbar */
  import("./bosses/nexus.js?v=151").then(N => {
   const x = s.arena.w / 2, y = Math.max(200, (s.player ? s.player.y : 400) - 420);
   N.createNexus(x, y);
   showGameMessage('SECRET BOSS: NEXUS! (BLINK + SCHERBEN + STRAHL)', 3)
  }).catch(() => { });
  return
 }
 if (n === 'gunball') {
  import("./bosses/gunball.js?v=151").then(G => {
   const x = s.arena.w / 2, y = Math.max(200, (s.player ? s.player.y : 400) - 420);
   G.createGunball(x, y);
   const b = s.bosses[s.bosses.length - 1];
   if (b) { b.void = true; b.hp *= 2; b.maxHp *= 2 }
   showGameMessage('SECRET BOSS: VOID GUNBALL!', 2.8)
  }).catch(() => { });
  return
 }
 showGameMessage('SECRET BOSS = NEXUS! \u00b7 SECRET MAP: void / jungle / labyrinth / dungeon / build \u00b7 VOID GUNBALL: "secret boss gunball"', 3.2)
}
