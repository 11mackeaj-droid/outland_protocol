"use client";
import MovePad from "./MovePad";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import Guide from "./Guide";
import Pack from "./Pack";
import Atlas from "./Atlas";
import { march, unlockedGear, nextGear, maintain, context, packAction, parked, claim, capacity, localSite, within, atBaseGate, gear, regionIndex, regions, resumeRun, distance, gate, interact, nearby, step, type Run } from "../lib/field";
import { drawField } from "../lib/fieldArt";
import type { Slot, Survivor } from "../lib/types";

export function Departure({ people, start, sandbox }: {people:Survivor[]; sandbox:boolean; start:(p:Survivor,b?:Survivor)=>void}) {
  const eligible=people.filter(s=>s.assignment!=="On Mission" && s.assignment!=="Resting" && s.health>25 && s.stamina>=20);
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
      <p className="text-zinc-300">Move with WASD or the stick. Hold Shift to run, Space to strike and E to search or return. M opens the map, I opens your pack, C toggles crouch. Parked cars can be driven.</p>
      {!sandbox && <p className="text-zinc-400">Time continues while exploring. Your crew leaves their jobs. Death is permanent. Dropped supplies can be recovered.</p>}
      <button className="action" onClick={()=>start(leader,buddy)}>Leave shelter &rarr;</button>
    </>}
  </div>;
}

type Props = { quit:(r:Run)=>void; objective?:string; groups:import("../lib/community").Neighbor[]; colonies:import("../lib/community").Colony[]; paused:(paused:boolean)=>void; minutes:number; slots:Slot[]; hour:number; wall:number; initial:Run; people:Survivor[]; save:(r:Run)=>void; finish:(r:Run,rescue:boolean)=>void };

export default function Expedition({quit,objective,groups,colonies,paused,minutes,slots,hour,wall,initial,people,save,finish}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const person=people.find(s=>s.id===initial.player.id)??people[0];
  const [start]=useState(()=>resumeRun(initial));
  const lastMarch=useRef(-1);
  const simulation=useRef(start);
  function cycle() {
    const run=simulation.current;
    run.weapon=nextGear(run.weapon,unlockedGear(person,run.sandbox));
    setHud(status(run));
  }
  const keys=useRef(new Set<string>());
  const stick=useRef({x:0,y:0});
  const setMove=useCallback((value:{x:number;y:number})=>{stick.current=value;},[]);
  const [mode,setMode]=useState<"play"|"pause"|"map"|"rescue"|"pack">(initial.elapsed>0?"pause":"play");
  const [help,showHelp]=useState(false);
  const [hud,setHud]=useState(()=>status(start));
  const done=useRef(false);
  useEffect(()=>{
    paused(mode!=="play");
    if(mode!=="play") { keys.current.clear(); stick.current={x:0,y:0}; }
  },[mode,paused]);
  const audio=useRef<AudioContext|null>(null);
  const [enabled,enable]=useState(false);
  function toggleAudio(){
    if(!audio.current && window.AudioContext) audio.current=new AudioContext();
    if(audio.current) {void audio.current.resume();enable(!enabled);}
  }
  useEffect(()=>()=>{void audio.current?.close();},[]);
  function tone(hz:number,len:number,volume:number) {
    const ctx=audio.current;
    if(!enabled || !ctx) return;
    const wave=ctx.createOscillator(), gain=ctx.createGain();
    wave.type="triangle";wave.frequency.value=hz;
    wave.frequency.exponentialRampToValueAtTime(hz/2,ctx.currentTime+len);
    gain.gain.value=volume;gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+len);
    wave.connect(gain);gain.connect(ctx.destination);wave.start();wave.stop(ctx.currentTime+len);
  }
  function change(fn:(r:Run)=>void) {
    const r=simulation.current;
    fn(r);setHud(status(r));save(structuredClone(r));
  }
  const snapshot=useEffectEvent(()=>{ if(!done.current) save(structuredClone(simulation.current)); });
  function exit(rescue:boolean) {
    if(done.current) return;
    done.current=true;
    finish(simulation.current,rescue);
  }
  function action() {
    const run=simulation.current;
    tone(360,0.18,0.09);
    if(interact(run)) {exit(false); return;}
    save(structuredClone(run));
    setHud(status(run));
  }
  const frame=useEffectEvent((dt:number,refresh:boolean)=>{
    const run=simulation.current;
    const c=canvas.current?.getContext("2d");
    if(!c || done.current) return;
    if(mode==="play") {
      const down=(...codes:string[])=>Number(codes.some(key=>keys.current.has(key)));
      const before=run.elapsed, hp=run.player.hp;
      run.havenLevel=slots.find(s=>s.id==="command")?.building?.level??1;
      run.east=slots.some(s=>s.id==="east-hall");
      if(lastMarch.current!==minutes){
        lastMarch.current=minutes;
        run.enemies=march(run.enemies,minutes,run.world.posts,run.inBase?undefined:run.player);
        save(structuredClone(run));
      }
      run.weather=["Clear","Cloudy","Rain","Clear","Fog","Clear"][Math.floor(minutes/240)%6];
      step(run,{
        x:stick.current.x+down("KeyD","ArrowRight")-down("KeyA","ArrowLeft"),
        y:stick.current.y+down("KeyS","ArrowDown")-down("KeyW","ArrowUp"),
        sprint:!!down("ShiftLeft","ShiftRight"),attack:!!down("Space"),
      },dt);
      if(run.kills!==initial.kills && run.enemies.some(e=>e.swarm)) save(structuredClone(run));
      if(enabled) {
        const beat=run.crouch?0.55:down("ShiftLeft","ShiftRight")?0.19:0.33;
        if(hp-run.player.hp>1) tone(95,0.32,0.18);
        else if(run.effects.some(f=>f.ttl===0.26)) tone(255,0.15,0.11);
        else if(run.moving && Math.floor(before/beat)!==Math.floor(run.elapsed/beat)) {
          tone(run.car>=0?64:within(run.player,localSite(run.player))?230:150,0.1,0.045);
        }
        if(!run.inBase && Math.floor(before/3)!==Math.floor(run.elapsed/3) && run.enemies.some(e=>e.hp && distance(e,run.player)<90)) tone(84,0.65,0.08);
      }
      if(run.player.hp<=0) { exit(true); return; }
      if(refresh) setHud(status(run));
    }
    if(mode==="play" || (mode!=="map" && refresh)) drawField(c,run,{slots,people,hour:hour+(minutes%60)/60,wall});
  });
  const command=useEffectEvent((code:string)=>{
    if(help) return;
    if(code==="Escape" || code==="KeyM") { keys.current.clear(); setHud(status(simulation.current)); }
    if(code==="Escape") setMode(mode==="play"?"pause":"play");
    if(code==="KeyM") setMode(mode==="map"?"play":"map");
    if(code==="KeyR") change(r=>maintain(r,"cell"));
    if(code==="KeyI") setMode(mode==="pack"?"play":"pack");
    if(code==="KeyC" && mode==="play") change(r=>{r.crouch=!r.crouch;});
    if(code==="KeyF") change(r=>{r.flashlight=!r.flashlight;});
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
      if(e.target instanceof HTMLInputElement) return;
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
  function hold(e:React.PointerEvent<HTMLButtonElement>, code:string) {
    e.currentTarget.setPointerCapture(e.pointerId);
    keys.current.add(code);
  }
  const name=(id:string)=>people.find(s=>s.id===id)?.name;
  return <main className="field" onContextMenu={e=>e.preventDefault()}>
    <canvas ref={canvas} aria-label="Outlands exploration" />
    <div className="field-top">
      <div><b>{name(initial.player.id)} / {hud.hp} HP</b> &middot; {hud.stamina} STA<progress className="field-energy" aria-label="Stamina" max="100" value={hud.stamina}/>
        {initial.buddy && <div className="text-teal-200">{name(initial.buddy.id)} / {hud.buddy} HP</div>}
        <div>{hud.region} / {hour.toString().padStart(2,"0")}:{String(minutes%60).padStart(2,"0")} / {hud.weather}</div>
        {hud.car && <div>Fuel {Math.ceil(hud.car.fuel)} / Condition {Math.ceil(hud.car.condition)}</div>}
      </div>
      {mode==="play" && <button className="weapon-switch" aria-label="Switch weapon" style={{color:gear[hud.weapon].color}} onClick={cycle}>{gear[hud.weapon].name} {hud.weapon===2?hud.kit.cells+"/8":"[Q]"}</button>}
      <button onClick={()=>setMode("pack")}>Bag</button>
      <button onClick={()=>{setHud(status(simulation.current));setMode("map");}}>{mode==="map"?"Back":"Map"}</button>
      <button aria-label="Pause expedition" onClick={()=>setMode("pause")}>II</button>
    </div>
    {mode==="pack" && <div className="field-atlas">
      <section className="pack">
        <h2>{name(initial.player.id)} / Field bag</h2>
        <p>{hud.kills} defeated &middot; {hud.region} &middot; {hud.weaponName}</p>
        <p>{hud.needs}</p>
        <details>
          <summary>Equipment / {hud.kit.integrity[hud.weapon]}% condition / {hud.kit.shield} shields</summary>

          <button className="action" onClick={()=>change(r=>maintain(r,"cell"))}>Charge Core {hud.kit.cells}/8 / {hud.kit.spares} spares + ammo</button>
          <button className="action" onClick={()=>change(r=>maintain(r,"repair"))}>Repair / 2 mats</button>
          <button className="action" onClick={()=>change(r=>maintain(r,"shield"))}>3 shield hits / 4 mats</button>
          {!hud.kit.bag && <button className="action" onClick={()=>change(r=>maintain(r,"pack"))}>Larger bag / 6 mats</button>}
        </details>
        {hud.car && <p>Vehicle / {Math.ceil(hud.car.fuel)} fuel / {Math.ceil(hud.car.condition)} condition</p>}
        <Pack person={person} sandbox={!!initial.sandbox} goods={hud.goods} capacity={hud.capacity} weapon={hud.weapon} integrity={hud.kit.integrity} equip={id=>change(r=>{r.weapon=id;})} action={key=><div className="pack-line">
          <b>{key} {hud.goods[key]}</b>
          {!!hud.goods[key] && <>
            {(key==="food" || key==="medicine" || (hud.car && (key==="materials" || key==="fuel"))) &&
              <button onClick={()=>change(r=>packAction(r,"use",key))}>{key==="materials"?"Repair":key==="fuel"?"Refuel":"Use"}</button>}
            {!hud.inside && <button onClick={()=>change(r=>packAction(r,"drop",key))}>Drop</button>}
            {hud.car && <button onClick={()=>change(r=>packAction(r,"store",key))}>Store</button>}
          </>}
          {!!hud.car?.cargo[key] && <button onClick={()=>change(r=>packAction(r,"take",key))}>Take ({hud.car.cargo[key]})</button>}
        </div>}/>
        {hud.site && !groups.some(g=>g.people && g.id===hud.site?.id) && <button className="action" onClick={()=>change(claim)}>Claim {hud.site.kind} / 5 materials</button>}
        <p>{hud.note || "Clear threats and claim buildings from inside. Safe outposts send supplies hourly."}</p>
        <button className="action" onClick={()=>setMode("play")}>Back to game</button>
      </section>
    </div>}
    {mode==="map" && <div className="field-atlas">
      <Atlas groups={groups} colonies={colonies} enemies={hud.enemies} world={hud.world} position={hud.position} searched={hud.searched} pin={hud.pin} mark={point=>{simulation.current.pin=point;setHud(status(simulation.current));}} />
      <button className="action" onClick={()=>setMode("play")}>Back to game</button>
    </div>}
    {mode==="play" && <>
      <div className="field-note">{hud.progress || hud.note || hud.home}</div>
      {!hud.inside && <button className="sneak" aria-pressed={hud.crouch} onClick={()=>change(r=>{r.crouch=!r.crouch;})}>{hud.crouch?"Stand":"Crouch"}</button>}
      <MovePad move={setMove}/>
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
          {!initial.sandbox && <p className="text-xs text-orange-200">Survivor deaths are permanent. Rescue before health reaches zero.</p>}
          {objective && <p>{objective}</p>}
          <button className="action" onClick={()=>showHelp(true)}>Help / Field guide</button>
          <button className="action" onClick={()=>quit(structuredClone(simulation.current))}>Save and return to title</button>
          <button className="action" onClick={()=>setMode("map")}>World map</button>
          <button className="action" onClick={()=>change(r=>{r.zoom=r.zoom>=2?1:r.zoom+0.5;})}>Zoom {hud.zoom}x</button>
          <button className="action" onClick={()=>change(r=>{r.flashlight=!r.flashlight;})}>Flashlight {hud.light?"on":"off"}</button>
          <button className="action" onClick={toggleAudio}>Sound {enabled?"on":"off"}</button>
          <button className="action" onClick={cycle}>{gear[hud.weapon].name} / {gear[hud.weapon].description} / {gear[hud.weapon].cost} STA &rsaquo;</button>
        </>}
        <button className="action" onClick={()=>setMode("play")}>Resume</button>
        {hud.atHome ? <button className="action" onClick={()=>exit(false)}>Return to camp</button> :
          <button className="action" onClick={()=>mode==="pause"?setMode("rescue"):exit(true)}>Request rescue</button>}
      </div>
    </div>}
    {help && <Guide close={()=>showHelp(false)}/>}
  </main>;
}

function status(run:Run) {
  const p=run.player,target=nearby(run);
  const site=localSite(p), car=run.world.cars[parked(run)];
  const goal=run.pin ?? gate;
  const index=Math.round(Math.atan2(goal.y-p.y,goal.x-p.x)*4/Math.PI);
  return {
    site:!run.inBase && within(p,site) && !run.world.posts.includes(site.id)?site:null,
    enemies:run.enemies,car:car?structuredClone(car):null, world:run.world,needs:Object.entries(run.needs).map(([key,v])=>key+" "+Math.round(v)+"%").join(" / "),
    kit:structuredClone(run.kit),zoom:run.zoom,light:run.flashlight,crouch:run.crouch,weather:run.weather,
    progress:run.task?(run.task.id<0?"Resting ":"Searching ")+Math.round(100*(1-run.task.time/run.task.duration))+"%":"",
    goods:{...run.bag},capacity:capacity(run),weaponName:gear[run.weapon].name,
    inside:run.inBase,atHome:run.inBase || target==="home",position:run.inBase?gate:{x:p.x,y:p.y},
    searched:[...run.searched],pin:run.pin,
    weapon:run.weapon,region:run.inBase?"Base":regions[regionIndex(p.x,p.y)].name,
    hp:Math.ceil(p.hp),stamina:Math.floor(p.stamina),buddy:Math.ceil(run.buddy?.hp??0),
    kills:run.kills,bag:Object.values(run.bag).reduce((sum,n)=>sum+n,0),
    action:context(run)?.label || (atBaseGate(run)?"Go outside":target==="home"?"Return home":target?"Search "+target.kind:""),
    note:run.elapsed<run.noteUntil?run.message:"",
    home:run.inBase?"South gate / E to manage":target==="home" && !run.pin?"At lodge":(run.pin?"Pin ":"Lodge ")+["E","SE","S","SW","W","NW","N","NE"][(index+8)%8]+" "+Math.round(distance(p,goal)/4)+"m",
  };
}
