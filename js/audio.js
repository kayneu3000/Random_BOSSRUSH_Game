import { state } from "./state.js?v=152";

/* KLANG (Hugo-Update): prozedurale Musik + Geraeusche — komplett per
   WebAudio synthetisiert, keine Sound-Dateien. Startet bewusst erst beim
   ersten Tap/Tastendruck (iOS-Safari verlangt eine Nutzergeste).
   JEDER BOSS hat seine EIGENE Musik-Episode (Hugo-Wunsch #42):
   Tempo, Grundton, Wellenformen und Muster pro Boss.
   Alles try/guarded: Klang darf das Spiel NIEMALS ins Wanken bringen. */

let ac = null, master = null, musicGain = null, sfxGain = null;
let musicTimer = null, step = 0, nextT = 0;
let muted = false;
const lastPlay = {};
let noiseBuf = null;

export function audioReady(){ return !!ac }
export function isMuted(){ return muted }

export function initAudio(){
 if (ac) { if (ac.state === 'suspended') ac.resume(); return }
 try{
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = .3; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = .55; sfxGain.connect(master);
  /* Hugo #126: Aufnahme-Tap — SFX+Musik laufen zusaetzlich in tapGain; tapGain->recDest wird nur waehrend der Aufnahme verbunden (gleicher AudioContext!) */
  tapGain = ac.createGain(); recDest = ac.createMediaStreamDestination();
  sfxGain.connect(tapGain); musicGain.connect(tapGain);
  nextT = ac.currentTime + .1;
  startMusicLoop();
 }catch(e){ ac = null }
}

let tapGain = null, recDest = null, recOn = false;
/* Hugo #126: Aufnahme-Ton im SELBEN AudioContext — sonst wirft connect() (Cross-Context) und Safari liefert keine Daten */
export function setRecording(on){
 recOn = !!on;
 try {
  if (recOn && ac && !recDest) { recDest = ac.createMediaStreamDestination(); if (tapGain) tapGain.connect(recDest) } /* lazy: ac lief schon ohne Tap */
  if (tapGain && recDest) { if (recOn) tapGain.connect(recDest); else tapGain.disconnect(recDest) }
 } catch (e) { }
}
export function recordAudioStream(){ return (recOn && recDest) ? recDest.stream : null }

export function toggleMute(){
 muted = !muted;
 try{ if (master) master.gain.value = muted ? 0 : .9 }catch(e){}
 return muted
}

/* ---------- SFX ---------- */

function noise(t, dur, fFrom, fTo, type, g0){
 if (!noiseBuf){
  noiseBuf = ac.createBuffer(1, ac.sampleRate | 0, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
 }
 const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
 const f = ac.createBiquadFilter(); f.type = type;
 f.frequency.setValueAtTime(fFrom, t);
 f.frequency.exponentialRampToValueAtTime(Math.max(40, fTo), t + dur);
 const g = ac.createGain();
 g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
 src.connect(f); f.connect(g); g.connect(sfxGain);
 src.start(t); src.stop(t + dur + .05)
}

function tone(t, f0, f1, dur, type, g0, dest){
 const o = ac.createOscillator(); o.type = type;
 o.frequency.setValueAtTime(f0, t);
 o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
 const g = ac.createGain();
 g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
 o.connect(g); g.connect(dest || sfxGain);
 o.start(t); o.stop(t + dur + .05)
}

export function sfx(name){
 if (!ac || muted) return;
 const now = performance.now();
 if (lastPlay[name] && now - lastPlay[name] < 60) return; /* Drossel */
 lastPlay[name] = now;
 try{
  const t = ac.currentTime;
  switch(name){
   case 'whip': /* PEITSCHE: knackender Schlag */
    noise(t, .14, 3600, 400, 'bandpass', .9); tone(t, 720, 90, .09, 'square', .22); break;
   case 'slash': noise(t, .12, 1600, 500, 'bandpass', .4); break;
   case 'bow': tone(t, 640, 240, .13, 'triangle', .3); break;
   case 'gun': noise(t, .1, 1400, 200, 'lowpass', .6); tone(t, 220, 60, .1, 'sawtooth', .22); break;
   case 'dash': noise(t, .22, 500, 2400, 'highpass', .3); break;
   case 'bossHit': tone(t, 160, 70, .12, 'triangle', .35); noise(t, .06, 900, 300, 'lowpass', .3); break;
   case 'playerHit': tone(t, 120, 60, .2, 'sawtooth', .3); noise(t, .12, 700, 150, 'lowpass', .35); break;
   case 'venom': tone(t, 300, 90, .25, 'sine', .25); noise(t, .2, 1200, 300, 'bandpass', .25); break;
   case 'victory': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .16, f, f, .3, 'triangle', .3)); break;
   case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(t + i * .22, f, f * .97, .4, 'triangle', .3)); break;
   /* PLANT (Hugo #47) */
   case 'bite': noise(t, .09, 900, 200, 'lowpass', .5); tone(t, 150, 60, .13, 'sawtooth', .3); break;
   case 'acid': tone(t, 520, 160, .24, 'sawtooth', .22); noise(t, .26, 900, 240, 'bandpass', .3); break;
   case 'tongue': tone(t, 180, 480, .18, 'sine', .3); noise(t, .12, 600, 1500, 'bandpass', .2); break;
   case 'sling': tone(t, 700, 120, .26, 'square', .28); noise(t, .18, 1800, 300, 'highpass', .3); break;
   case 'scream': tone(t, 880, 170, .7, 'sawtooth', .38); noise(t, .7, 2400, 280, 'bandpass', .45); break;
   case 'burrow': noise(t, .5, 420, 90, 'lowpass', .5); tone(t, 95, 48, .5, 'sine', .3); break;
   case 'seed': tone(t, 620, 990, .16, 'triangle', .28); break;
   case 'hop': /* SLIME-PARKOUR (Hugo #60): huepfer */
    tone(t, 340, 760, .12, 'sine', .26); break;
  }
 }catch(e){}
}

/* ---------- Musik: EIGENE Episode pro Boss (Hugo #43: abwechslungsreicher) ----------
   bpm, Grundton (Hz), 16-Schritt-Masken (1=an), Bass-/Melodie-Muster
   (Halbton-Offsets relativ zum Grundton, -99 = Pause), Wellenformen.
   Inspirationen (Hugo): Schatten = Undertale 'Ghost Fight' (quirky, off-beat,
   stakkato), Gunball = Terraria 'Eye of Cthulhu' (treibende 16tel-Arpeggios),
   Snake = schneller Dschungel-Groove (150 BPM). */
const OFF=-99;
export const THEMES = {
 slime:  { bpm: 118, root: 110.0,  kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,1], hat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
           bass: [0,0,-4,0, 0,0,-2,0, -5,-5,-2,-5, -7,-2,0,3], mel: [12,OFF,7,10, 12,OFF,15,12, 10,OFF,7,10, 12,15,12,OFF],
           bassWave: 'sawtooth', melWave: 'triangle' },
 dragon: { bpm: 134, root: 87.31,  kick: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1], hat: [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,1,1],
           bass: [0,0,0,3, 0,0,0,5, 3,3,3,7, 5,3,2,0], mel: [12,15,12,10, 12,15,19,15, 12,15,12,10, 8,10,12,15],
           bassWave: 'sawtooth', melWave: 'sawtooth' },
 gunball:{ /* EYE OF CTHULHU-Vibe (Terraria, Hugo #44): dramatisch, treibend —
              sawtooth-Brass + Ostinato-Bass + 16tel-Hats + doppelte Lead-Lage */
           bpm: 140, root: 82.41, kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,1], hat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
           bass: [0,0,0,0, 3,3,3,3, -2,-2,-2,-2, 5,5,3,2], mel: [12,12,14,15, 12,OFF,12,OFF, 19,17,15,14, 12,10,12,OFF],
           bassWave: 'sawtooth', melWave: 'sawtooth', melDouble: true },
 shadow:  { /* GHOST FIGHT-Vibe (Undertale, Hugo #44): NES-Klangfarben —
              Triangle-Bass (Oktav-Pump), Square-Lead, sprunghafte Moll-Hook */
           bpm: 125, root: 73.42, kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], hat: [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,1,1],
           bass: [0,12,0,12, 0,12,0,12, -4,8,-4,8, -2,10,-2,10], mel: [24,26,27,26, 24,22,19,22, 24,26,27,29, 27,26,22,24],
           bassWave: 'triangle', melWave: 'square', melDouble: true },
 snake:  { bpm: 150, root: 73.42,  kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0], hat: [0,1,1,1, 0,1,1,1, 0,1,1,1, 0,1,1,1],
           bass: [0,0,7,0, 0,3,5,0, -2,-2,3,-2, -4,3,5,7], mel: [12,15,19,15, 12,10,12,15, 19,15,12,10, 12,15,12,10],
           bassWave: 'sawtooth', melWave: 'triangle' },
 plant:  { /* Sumpf-Walzer (Hugo #47): unheimlich, trippelnd, langsam (96 BPM) —
              wogender Triangle-Bass + doppelter Triangle-Lead in Moll-Schleife */
           bpm: 96, root: 98.0,  kick: [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0], hat: [0,0,1,0, 0,0,0,1, 0,0,1,0, 0,0,1,0],
           bass: [0,-2,-4,-2, 0,-2,-5,-2, 0,-2,-4,-2, -7,-5,-2,0], mel: [12,OFF,15,12, 19,OFF,15,12, 10,OFF,15,10, 7,10,12,OFF],
           bassWave: 'triangle', melWave: 'triangle', melDouble: true },
 earthDragon: { /* ERDDRACHE (Hugo #103): schwerer Erd-Stampf-Groove (100 BPM) —
              tiefes C2, wuchtige Kick inkl. Doppel, spärliche Hats, sinkender
              Moll-Bass (C-Bb-Ab-G-F) + erdiger Triangle-Lead mit Oktav-Verdopplung */
           bpm: 100, root: 65.41, kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 1,0,1,0], hat: [0,0,1,0, 0,0,0,1, 0,0,1,0, 0,0,1,1],
           bass: [0,0,0,0, -2,0,-2,0, -4,0,-4,-2, -5,0,-7,-5], mel: [12,OFF,10,12, 15,OFF,12,10, 8,OFF,10,8, 7,10,12,OFF],
           bassWave: 'sawtooth', melWave: 'triangle', melDouble: true },
 slimeGeneral: { /* SLIME-GENERAL (Hugo #107, NEU): Wikinger-Kriegshymne — 122 BPM,
              tiefes A1, treibender Kriegs-Trommel-Groove + doppelter Square-Horn-Lead */
           bpm: 122, root: 55.0, kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,1,1,0], hat: [0,1,0,1, 0,1,1,0, 0,1,0,1, 1,0,1,1],
           bass: [0,0,0,-2, 0,0,-2,0, -3,0,-3,-5, -7,-5,-2,0], mel: [12,15,12,10, 12,19,15,12, 10,12,15,19, 22,19,15,12],
           bassWave: 'sawtooth', melWave: 'square', melDouble: true },
 tankBrothers: { /* TANK BROTHERS (finaler Lv2-Boss): schwere Kriegs-Maschine — 100 BPM,
              E1 (41 Hz), donnernder Kick auf jedem Schlag, tiefes Saw-Bass-Riff, düsterer Brass-Lead */
           bpm: 100, root: 41.2, kick: [1,0,0,0, 1,0,0,1, 0,0,1,0, 1,0,0,0], hat: [0,1,0,1, 0,1,0,1, 0,1,1,0, 1,0,0,1],
           bass: [0,-1,0,0, -2,0,-1,0, 0,-1,0,-3, -5,0,-3,-2], mel: [12,OFF,12,15, OFF,12,OFF,10, 12,OFF,15,12, 19,OFF,15,12],
           bassWave: 'sawtooth', melWave: 'square', melDouble: true }
};

function kick(t){
 tone(t, 130, 42, .15, 'sine', .5, musicGain)
}
function hat(t, g){
 tone(t, 6200, 6100, .04, 'square', g * .06, musicGain)
}
function bassNote(f, t, d, wave){
 try{
  const o = ac.createOscillator(); o.type = wave || 'sawtooth'; o.frequency.value = f;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(340, t);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01);
  g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(lp); lp.connect(g); g.connect(musicGain);
  o.start(t); o.stop(t + d + .05)
 }catch(e){}
}
function melNote(f, t, d, g0, wave){
 tone(t, f, f * 1.012, d, wave || 'triangle', g0 * .22, musicGain)
}

function scheduleStep(i, t, d){
 const th = THEMES[state.selectedBoss] || THEMES.slime;
 const j = i % 16, root = th.root;
 if (th.kick[j]) kick(t);
 else if (th.hat[j]) hat(t, .5);
 const bn = th.bass[j];
 if (bn > OFF) bassNote(root * Math.pow(2, bn / 12), t, d * 2.6, th.bassWave);
 const mn = th.mel[j];
 if (mn > OFF){
  melNote(root * Math.pow(2, mn / 12), t, d * 1.4, j % 4 === 0 ? .95 : .55, th.melWave);
  /* ZWEITE Lead-Lage (Hugo #44: 'gleiche Geraeusche wie die Songs') —
     eine Oktave darueber, leiser: macht den Lead dick wie ein echter Chiptune/Brass */
  if (th.melDouble) melNote(root * Math.pow(2, (mn + 12) / 12), t, d * 1.4, .35, th.melWave)
 }
}

function startMusicLoop(){
 if (musicTimer) return;
 musicTimer = setInterval(() => {
  try{
   if (!ac || muted || state.paused) return;
   /* Musik nur IM Kampf — nicht in Lobby/Pause */
   if (!state.gameRunning){ nextT = ac.currentTime + .1; step = 0; return }
   const th = THEMES[state.selectedBoss] || THEMES.slime;
   const stepDur = 60 / th.bpm / 4;
   while (nextT < ac.currentTime + .3){
    if (nextT >= ac.currentTime - .05) scheduleStep(step % 16, nextT, stepDur);
    step++; nextT += stepDur
   }
  }catch(e){}
 }, 90);
}
