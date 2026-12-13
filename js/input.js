import { state } from "./state.js?v=151";
import { attack, dash } from "./combat.js?v=151";
import { morphAbility } from "./morph.js?v=151";
import { G_WEAPONS, setGWeapon, transformGSlime, healGSlimes, trySummonGSlime, pickGTarget, clearGTarget, pickGTargetAt, toggleGFollow, setGSummonTier, cycleGTargetType } from "./general.js?v=151";
import { showGameMessage, setPause } from "./ui.js?v=151";
import { $ } from "./utils.js?v=151";

export function getInput(){
 let x=state.stick.x,y=state.stick.y;
 if(state.keys.KeyW||state.keys.ArrowUp)y--;
 if(state.keys.KeyS||state.keys.ArrowDown)y++;
 if(state.keys.KeyA||state.keys.ArrowLeft)x--;
 if(state.keys.KeyD||state.keys.ArrowRight)x++;
 const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return{x,y}
}

export function attachInput(){
 $('attackBtn').addEventListener('pointerdown',e=>{e.preventDefault();attack()});
 $('dashBtn').addEventListener('pointerdown',e=>{e.preventDefault();dash()});
 $('morphBtn').addEventListener('pointerdown',e=>{e.preventDefault();morphAbility()}); /* MORPH (Hugo #67) */
 /* GENERAL (Hugo #108): Waffenwechsel IM KAMPF per HUD-Button */
 document.querySelectorAll('.flingBtn').forEach(b=>b.addEventListener('pointerdown',e=>{
  e.preventDefault();
  if(state.selected!=='general')return;
  if(b.dataset.act==='summon')trySummonGSlime();       /* Hugo #109: Beschwoeren per Button (G) */
  else if(b.dataset.act==='target')pickGTarget();        /* Hugo #109: Gegner antippen (Q) */
  else if(b.dataset.act==='clear')clearGTarget();        /* Hugo #109: Ziel aufheben (R) */
  else if(b.dataset.act==='follow')toggleGFollow();      /* Hugo #114: Schleime kommen zu dir (F) */
  else setGWeapon(b.dataset.w)
 }));
 $('healBtn').addEventListener('pointerdown',e=>{
  e.preventDefault();
  if(state.selected==='general'){healGSlimes();return} /* GENERAL (Hugo #107): Schleime heilen */
  if(state.selected==='healer'&&state.player.hp<state.player.maxHp&&state.healerHealCooldown<=0){
   state.player.hp=Math.min(state.player.maxHp,state.player.hp+75);state.healerHealCooldown=30;
   showGameMessage('+75 HP — HEILUNG AUFGELADEN',0.9)
  }
 });

 window.addEventListener('keydown',e=>{
  state.keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.code==='Space'||e.code==='KeyJ')attack();
  /* PAUSE-TASTEN IM KAMPF: ESC = pausieren/weiter, L = Lobby, N = neu starten (im Pause-UI) */
  if(e.code==='Escape'&&state.gameRunning&&!state.finished){e.preventDefault();setPause(!state.paused)}
  if(state.paused&&e.code==='KeyL'){e.preventDefault();$('toLobby').click()}
  if(state.paused&&e.code==='KeyN'){e.preventDefault();$('restart').click()}
  /* COMPUTER-FIX (Hugo #73): DASH mit E (neben Shift/K) */
  if(e.code==='ShiftLeft'||e.code==='KeyE'||e.code==='KeyK')dash()
  /* GENERAL-Klasse (Hugo #107-#109): 1-4 = Schleuder-Waffe wechseln, T = transformieren,
     H = heilen, G = Schleim beschwoeren (10s CD), Q = Gegner ins Visier nehmen, R = Ziel aufheben */
  if(state.selected==='general'&&/^Digit[1-4]$/.test(e.code)) setGWeapon(G_WEAPONS[+e.code.slice(-1)-1]);
  if(e.code==='KeyT'&&state.selected==='general')transformGSlime();
  if(e.code==='KeyH'&&state.selected==='general')healGSlimes();
  if(e.code==='KeyG'&&state.selected==='general')trySummonGSlime();
  if(e.code==='KeyQ'&&state.selected==='general')pickGTarget();
  if(e.code==='KeyR'&&state.selected==='general')clearGTarget();
  if(e.code==='KeyF'&&state.selected==='general')toggleGFollow() /* Hugo #114: Schleime zu dir kommen lassen */
  /* Hugo #135: 1-4 = Schleim-Typ fürs Beschwören, C = Ziel-Typ wechseln */
  if(state.selected==='general'&&e.code>='Digit1'&&e.code<='Digit4')setGSummonTier(+e.code.slice(-1));
  if(e.code==='KeyC'&&state.selected==='general')cycleGTargetType();
 });
 window.addEventListener('keyup',e=>state.keys[e.code]=false);

 const stickArea=$('stickArea'),knob=$('stickKnob');let stickPointer=null;
 function updateStick(e){
  const r=stickArea.getBoundingClientRect();
  let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),max=43,l=Math.hypot(dx,dy);
  if(l>max){dx=dx/l*max;dy=dy/l*max}
  state.stick.x=dx/max;state.stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`
 }
 stickArea.addEventListener('pointerdown',e=>{e.preventDefault();stickPointer=e.pointerId;stickArea.setPointerCapture(e.pointerId);updateStick(e)});
 stickArea.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e)});
 function resetStick(){stickPointer=null;state.stick.x=state.stick.y=0;knob.style.transform='translate(0px,0px)'}
 stickArea.addEventListener('pointerup',resetStick);stickArea.addEventListener('pointercancel',resetStick)
 /* COMPUTER-FIX (Hugo #73): MAUS-Klick aufs Spielfeld = Angriff (nur echte Maus,
    Touch hat eigene Buttons). Die grosse Taste (Leertaste) greift schon an. */
 /* Hugo #111: als GENERAL klickt man einen GEGNER direkt an -> der wird ins Visier genommen */
 $('canvas').addEventListener('pointerdown',e=>{
  if(state.selected==='general'&&pickGTargetAt(e.clientX,e.clientY)){e.preventDefault();return}
  if(e.pointerType==='mouse'){e.preventDefault();attack()}
 })
}
