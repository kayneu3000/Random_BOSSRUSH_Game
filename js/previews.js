import { beginPreviewCtx, endPreviewCtx } from "./canvas.js?v=152";
import { drawSnake, drawShadow, drawGunball, drawDragon, drawPlant, drawEarthDragon, drawSlimeGeneral, drawTankBrother } from "./render.js?v=152";
import { state } from "./state.js?v=152";

/* ECHTE BOSS-BILDER in der Lobby (Hugo-Wunsch): die Karten zeigen die
   Original-Texturen aus render.js auf Mini-Canvases statt CSS-Emojis. */

export function initBossPreviews(){
 try{
  const specs=[
   {sel:'.snakePreview',paint:g=>{
     const trail=[];for(let i=1;i<=8;i++)trail.push({x:-i*30,y:0});
     g.translate(122,86);g.scale(.5,.5);
     drawSnake({type:'snake',x:0,y:0,segments:6,trail,r:46,wobble:0,faceAngle:0,faceTarget:0,faceTimer:1,alive:true,hp:800,maxHp:1000})
   }},
   {sel:'.shadowPreview',paint:g=>{g.translate(95,78);drawShadow({type:'shadow',x:0,y:0,r:30,mode:'stalking',wobble:0,sprintTimer:0,phase:1})}},
   {sel:'.dragonPreview',paint:g=>{g.translate(102,88);g.scale(.92,.92);drawDragon({type:'dragon',x:0,y:0,r:34,angle:-.55,wobble:0,mode:'guarded',beamAngle:0,beamCharge:0,beamTimer:0,exhaustedTimer:0,fireCooldown:1,attackCooldown:0,infernoCooldown:5})}},
   {sel:'.gunballPreview',paint:g=>{g.translate(95,85);g.scale(.9,.9);drawGunball({type:'gunball',x:0,y:0,r:32,rotation:.5,mode:'attacking',phaseTimer:10,weaponIndex:0,weaponTimer:0,fireTimer:0,attackCooldown:0,wobble:0})}},
   {sel:'.earthPreview',paint:g=>{g.translate(100,96);g.scale(.82,.82);drawEarthDragon({type:'earthDragon',x:0,y:0,r:34,angle:-.5,alive:true,hp:900,maxHp:1200,flash:0,wobble:state.elapsed*2.2,mode:'hunt',earthVulnerable:false,shield:0,attackCd:2,whipCd:2,rotIdx:0,rotation:[]})}},
   {sel:'.plantPreview',paint:g=>{g.translate(95,118);g.scale(.85,.85);drawPlant({type:'plant',x:0,y:0,r:62,hp:700,maxHp:700,alive:true,flash:0,wobble:state.elapsed*2.4,mouthOpen:.4+Math.sin(state.elapsed*3)*.5,chew:0,shieldHits:4,vulnerable:false,vulnTimer:0,burrowed:false,tongue:{active:false},faceAngle:0})}},
   {sel:'.generalPreview',paint:g=>{g.translate(100,92);g.scale(.8,.8);drawSlimeGeneral({type:'slimeGeneral',x:0,y:0,r:36,hp:1500,maxHp:1500,final:false,vx:0,vy:0,angle:-.5,wobble:state.elapsed*2.2,flash:0,windup:0})}},
   {sel:'.tankPreview',paint:g=>{ /* TANK BROTHERS: genau so wie im Kampf gezeichnet (Axt + Hammer) */
     const mk=(type)=>({type,x:0,y:0,r:34,angle:-.25,wobble:state.elapsed*2,mode:'guard',windup:0,vulnT:0,flash:0,shadowSc:1,airLift:0});
     g.translate(56,96);g.scale(.6,.6);drawTankBrother(mk('tankAxe'));
     g.translate(78,0);drawTankBrother(mk('tankHammer'))
   }}
  ];
  const live=[];
  for(const spec of specs){
   const el=document.querySelector(spec.sel);
   if(!el||!el.appendChild||!el.classList||!el.classList.add)continue; /* Test-Umgebung / fehlendes DOM */
   /* FIX #98: im ECHTEN Browser ist el.children eine HTMLCollection — die hat
      KEIN .some()! Der alte Check warf dort einen TypeError und liess die GANZE
      Init sterben (alle Preview-Canvas blieben leer — der Erddrache hatte
      "noch immer kein Icon", weil NIE gezeichnet wurde, nicht wegen CSS).
      Array.from macht daraus ein echtes Array. */
   const kids=el.children?Array.from(el.children):[];
   if(kids.some(x=>x&&x.className==='bossPreviewCanvas'))continue; /* Idempotenz: kein Doppel-Init */
   const c=document.createElement('canvas');
   if(!c||!c.getContext)continue;
   c.width=190;c.height=170;c.className='bossPreviewCanvas';
   el.appendChild(c);
   el.classList.add('realPreview');
   const g=c.getContext('2d');
   if(!g)continue;
   live.push({g,paint:spec.paint})
  }
  startLiveLoop(live)
 }catch(e){/* Lobby-Bilder sind dekorativ — niemals das Spiel blockieren */}
}

/* LIVE-Vorschau (Hugo): die Karten zeigen die Bosse so wie im Kampf —
   animiert ueber rAF, nur solange die Lobby sichtbar ist. */
let liveStarted=false;
function startLiveLoop(live){
 if(liveStarted||typeof requestAnimationFrame!=='function')return;
 liveStarted=true;
 const tick=()=>{
  requestAnimationFrame(tick);
  try{
   const lobby=document.getElementById('lobby');
   if(!lobby||!lobby.classList||!lobby.classList.contains('active'))return;
   const t=performance.now()/1000, old=state.elapsed;
   state.elapsed=t;
   try{
    for(const l of live){
     l.g.setTransform(1,0,0,1,0,0);
     l.g.clearRect(0,0,190,170);
     beginPreviewCtx(l.g);
     /* FIX #98: ein kaputtes Preview darf die anderen NICHT leer machen —
        jeder paint bekommt seinen eigenen try/catch */
     try{l.paint(l.g)}catch(err){}finally{endPreviewCtx()}
    }
   }finally{state.elapsed=old}
  }catch(e){}
 };
 tick()
}
