"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import Atlas from "./Atlas";
import { atBaseGate, gear, regionIndex, regions, resumeRun, travel, distance, gate, interact, nearby, step, type Run } from "../lib/field";
import { drawField } from "../lib/fieldArt";
import type { Slot, Survivor } from "../lib/types";

export function Departure({ people, start }: {people:Survivor[]; start:(p:Survivor,b:Survivor|undefined,inside:boolean)=>void}) {
  const eligible=people.filter(s=>s.assignment!=="On Mission" && s.health>25 && s.stamina>=20);
  const [id,choose]=useState("");
  const [friend,follow]=useState("");
  const leader=eligible.find(s=>s.id===id) ?? eligible[0];
  const buddy=eligible.find(s=>s.id===friend && s!==leader);
  return <div className="space-y-4 text-sm">
    <p className="text-amber-200">Pack supplies from gold crates and bring them back to the lodge.</p>
    {!leader ? <p>Rest or heal a survivor first. You need over 25 health and at least 20 stamina.</p> : <>
      <label className="block">Play as
        <select className="action mt-1" value={leader.id} onChange={e=>{choose(e.target.value);follow("");}}>
          {eligible.map(s=><option key={s.id} value={s.id}>{s.name} / {Math.floor(s.health)} HP / {Math.floor(s.stamina)} STA</option>)}
        </select>
      </label>
      <label className="block">Companion
        <select className="action mt-1" value={buddy?.id ?? ""} onChange={e=>follow(e.target.value)}>
          <option value="">Go solo</option>
          {eligible.filter(s=>s!==leader).map(s=><option key={s.id} value={s.id}>{s.name} / {Math.floor(s.health)} HP</option>)}
        </select>
      </label>
      <p className="text-zinc-300">Move with WASD or the stick. Hold Shift to run, Space to strike and E to search or return. M opens the map.</p>
      <p className="text-zinc-400">Shelter time pauses outside. Rescue costs your haul and leaves you injured.</p>
      <button className="action" onClick={()=>start(leader,buddy,true)}>Walk around base</button>
      <button className="action" onClick={()=>start(leader,buddy,false)}>Leave shelter &rarr;</button>
    </>}
  </div>;
}

type Props = { slots:Slot[]; hour:number; wall:number; initial:Run; people:Survivor[]; save:(r:Run)=>void; finish:(r:Run,rescue:boolean)=>void };

export default function Expedition({slots,hour,wall,initial,people,save,finish}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [start]=useState(()=>resumeRun(initial));
  const simulation=useRef(start);
  function cycle() {
    const run=simulation.current;
    run.weapon=(run.weapon+1)%gear.length;
    setHud(status(run));
  }
  const keys=useRef(new Set<string>());
  const stick=useRef({x:0,y:0});
  const [mode,setMode]=useState<"play"|"pause"|"map"|"rescue">(initial.elapsed>0?"pause":"play");
  const [hud,setHud]=useState(()=>status(start));
  const done=useRef(false);
  useEffect(()=>{
    if(mode!=="play") { keys.current.clear(); stick.current={x:0,y:0}; }
  },[mode]);
  const snapshot=useEffectEvent(()=>{ if(!done.current) save(structuredClone(simulation.current)); });
  function exit(rescue:boolean) {
    if(done.current) return;
    done.current=true;
    finish(simulation.current,rescue);
  }
  function action() {
    const run=simulation.current;
    if(interact(run)) travel(run,true);
    save(structuredClone(run));
    setHud(status(run));
  }
  const frame=useEffectEvent((dt:number,refresh:boolean)=>{
    const run=simulation.current;
    const c=canvas.current?.getContext("2d");
    if(!c || done.current) return;
    if(mode==="play") {
      const down=(...codes:string[])=>Number(codes.some(key=>keys.current.has(key)));
      step(run,{
        x:stick.current.x+down("KeyD","ArrowRight")-down("KeyA","ArrowLeft"),
        y:stick.current.y+down("KeyS","ArrowDown")-down("KeyW","ArrowUp"),
        sprint:!!down("ShiftLeft","ShiftRight"),attack:!!down("Space"),
      },dt);
      if(run.player.hp<=0) { exit(true); return; }
      if(refresh) setHud(status(run));
    }
    if(mode==="play" || (mode!=="map" && refresh)) drawField(c,run,{slots,people,hour,wall});
  });
  const command=useEffectEvent((code:string)=>{
    if(code==="Escape" || code==="KeyM") { keys.current.clear(); setHud(status(simulation.current)); }
    if(code==="Escape") setMode(mode==="play"?"pause":"play");
    if(code==="KeyM") setMode(mode==="map"?"play":"map");
    if(code==="KeyQ" && mode==="play") cycle();
    if(code==="KeyE" && mode==="play") {
      if(simulation.current.inBase && !atBaseGate(simulation.current)) exit(false);
      else action();
    }
  });
  useEffect(()=>{
    const el=canvas.current!;
    function resize() {
      if(!el.clientHeight || !el.clientWidth) return;
      const ratio=el.clientWidth/el.clientHeight;
      el.width=Math.round(Math.min(640,Math.max(224,ratio*220)));
      el.height=Math.round(el.width/ratio);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(el); resize();
    const held=keys.current;
    function down(e:KeyboardEvent) {
      if(e.code==="Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if(!e.repeat) command(e.code);
      held.add(e.code);
    }
    function up(e:KeyboardEvent) { held.delete(e.code); }
    function blur() { held.clear(); stick.current={x:0,y:0}; setMode("pause"); snapshot(); }
    window.addEventListener("keydown",down);
    window.addEventListener("keyup",up);
    window.addEventListener("blur",blur);
    window.addEventListener("pagehide",blur);
    let last=performance.now(),id=0,updated=0;
    function loop(now:number) {
      if(now-last>=1000/60-1) {
        frame(Math.min(0.05,(now-last)/1000),now-updated>=100);
        if(now-updated>=100) updated=now;
        last=now;
      }
      id=requestAnimationFrame(loop);
    }
    id=requestAnimationFrame(loop);
    const timer=setInterval(()=>snapshot(),2000);
    return ()=>{
      observer.disconnect();cancelAnimationFrame(id);clearInterval(timer);
      window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);
      window.removeEventListener("blur",blur);window.removeEventListener("pagehide",blur);
    };
  },[]);
  function joystick(e:React.PointerEvent<HTMLDivElement>) {
    const el=e.currentTarget;
    if(!el.hasPointerCapture(e.pointerId)) return;
    const rect=el.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    const d=Math.max(28,Math.hypot(x,y));
    stick.current={x:x/d,y:y/d};
    el.style.setProperty("--dx",x/d*28+"px");el.style.setProperty("--dy",y/d*28+"px");
  }
  function hold(e:React.PointerEvent<HTMLButtonElement>, code:string) {
    e.currentTarget.setPointerCapture(e.pointerId);
    keys.current.add(code);
  }
  const name=(id:string)=>people.find(s=>s.id===id)?.name;
  return <main className="field" onContextMenu={e=>e.preventDefault()}>
    <canvas ref={canvas} aria-label="Outlands exploration" />
    <div className="field-top">
      <div><b>{name(initial.player.id)} / {hud.hp} HP</b> &middot; {hud.stamina} STA
        {initial.buddy && <div className="text-teal-200">{name(initial.buddy.id)} / {hud.buddy} HP</div>}
        <div>{hud.region} / {hud.kills} kills &middot; {hud.bag} packed</div>
      </div>
      {mode==="play" && <button className="weapon-switch" aria-label="Switch weapon" style={{color:gear[hud.weapon].color}} onClick={cycle}>{gear[hud.weapon].name} [Q]</button>}
      <button onClick={()=>{setHud(status(simulation.current));setMode("map");}}>{mode==="map"?"Back":"Map"}</button>
      <button aria-label="Pause expedition" onClick={()=>setMode("pause")}>II</button>
    </div>
    {mode==="map" && <div className="field-atlas">
      <Atlas position={hud.position} searched={hud.searched} pin={hud.pin} mark={point=>{simulation.current.pin=point;setHud(status(simulation.current));}} />
      <button className="action" onClick={()=>setMode("play")}>Back to game</button>
    </div>}
    {mode==="play" && <>
      <div className="field-note">{hud.note || hud.home}</div>
      <div className="stick" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);joystick(e);}} onPointerMove={joystick}
        onLostPointerCapture={e=>{stick.current={x:0,y:0};e.currentTarget.removeAttribute("style");}}><i/></div>
      <div className="field-actions">
        {hud.action && <button className="field-use" onClick={action}>{hud.action}</button>}
        <button onPointerDown={e=>hold(e,"ShiftLeft")} onLostPointerCapture={()=>keys.current.delete("ShiftLeft")}>Run</button>{hud.inside?<button onClick={()=>exit(false)}>Manage</button>:<button onPointerDown={e=>hold(e,"Space")} onLostPointerCapture={()=>keys.current.delete("Space")}>Strike</button>}
      </div>
    </>}
    {(mode==="pause" || mode==="rescue") && <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-black/70 py-3">
      <div className="mx-3 max-w-sm space-y-3 rounded border-2 border-amber-600 bg-zinc-900 p-5">
        <h2 className="font-bold text-amber-200">{mode==="pause"?"Field settings":"Request rescue?"}</h2>
        <p>{hud.home} &middot; {hud.bag} packed</p>
        <p className="text-xs">{mode==="pause"?"WASD to move, Shift to run, Space to strike, E to interact. Return to the lodge to keep supplies.":"Lose your haul and 15 health to get home."}</p>
        {mode==="pause" && <>
          <button className="action" onClick={()=>setMode("map")}>World map</button>
          <button className="action" onClick={cycle}>{gear[hud.weapon].name} / {gear[hud.weapon].description} / {gear[hud.weapon].cost} STA &rsaquo;</button>
        </>}
        <button className="action" onClick={()=>setMode("play")}>Resume</button>
        {hud.atHome ? <button className="action" onClick={()=>exit(false)}>Enter shelter</button> :
          <button className="action" onClick={()=>mode==="pause"?setMode("rescue"):exit(true)}>Request rescue</button>}
      </div>
    </div>}
  </main>;
}

function status(run:Run) {
  const p=run.player,target=nearby(run);
  const goal=run.pin ?? gate;
  const index=Math.round(Math.atan2(goal.y-p.y,goal.x-p.x)*4/Math.PI);
  return {
    inside:run.inBase,atHome:run.inBase || target==="home",position:run.inBase?gate:{x:p.x,y:p.y},
    searched:[...run.searched],pin:run.pin,
    weapon:run.weapon,region:run.inBase?"Base":regions[regionIndex(p.x,p.y)].name,
    hp:Math.ceil(p.hp),stamina:Math.floor(p.stamina),buddy:Math.ceil(run.buddy?.hp??0),
    kills:run.kills,bag:Object.values(run.bag).reduce((sum,n)=>sum+n,0),
    action:atBaseGate(run)?"Go outside":target==="home"?"Walk inside":target?"Search "+target.kind:"",
    note:run.elapsed<run.noteUntil?run.message:"",
    home:run.inBase?"South gate / E to manage":target==="home" && !run.pin?"At lodge":(run.pin?"Pin ":"Lodge ")+["E","SE","S","SW","W","NW","N","NE"][(index+8)%8]+" "+Math.round(distance(p,goal)/4)+"m",
  };
}
