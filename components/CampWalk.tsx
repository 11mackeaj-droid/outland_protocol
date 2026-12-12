import { useEffect, useEffectEvent, useRef, useState } from "react";
import { atBaseGate, newRun, plots, step, travel } from "../lib/field";
import { drawField } from "../lib/fieldArt";
import type { Slot, Survivor } from "../lib/types";
import type { Panel } from "./BottomNav";

type Props={
  leader:Survivor; people:Survivor[]; slots:Slot[]; wall:number; hour:number;
  frozen:boolean; open:(panel:Panel)=>void; select:(slot:Slot)=>void;
};

export default function CampWalk({leader,people,slots,wall,hour,frozen,open,select}:Props) {
  const [scene]=useState(()=>{
    const r=newRun(leader);
    travel(r,true);
    return r;
  });
  const game=useRef(scene),canvas=useRef<HTMLCanvasElement>(null);
  const keys=useRef(new Set<string>()),stick=useRef({x:0,y:0});
  const [near,setNear]=useState("command");
  const focus=slots.find(s=>s.id===near);
  function activate(){
    if(near==="gate") open("Explore");
    else if(focus) select(focus);
    else open("Menu");
  }
  const frame=useEffectEvent((dt:number)=>{
    const ctx=canvas.current?.getContext("2d");
    if(!ctx) return;
    const r=game.current;
    const key=(a:string,b:string)=>Number(keys.current.has(a)||keys.current.has(b));
    if(!frozen) step(r,{
      x:stick.current.x+key("KeyD","ArrowRight")-key("KeyA","ArrowLeft"),
      y:stick.current.y+key("KeyS","ArrowDown")-key("KeyW","ArrowUp"),
      sprint:!!key("ShiftLeft","ShiftRight"),attack:false,
    },dt);
    r.player.hp=leader.health;
    r.weapon=leader.loadout??0;
    const p=r.player;
    const next=atBaseGate(r)?"gate":slots.find(slot=>{
      const [x,y]=plots[slot.id];
      return Math.abs(p.x-x)<31 && p.y>=y-28 && p.y<=y+24;
    })?.id??"";
    if(near!==next) setNear(next);
    drawField(ctx,r,{slots,people,hour,wall});
  });
  const command=useEffectEvent((code:string)=>{
    if(frozen) return;
    if(code==="KeyE" || code==="Space") activate();
    if(code==="KeyM") open("World map");
    if(code==="KeyI") open("Bag");
    if(code==="Escape") open("Menu");
  });
  useEffect(()=>{
    const el=canvas.current!,held=keys.current;
    function resize(){
      if(!el.clientWidth || !el.clientHeight) return;
      const aspect=el.clientWidth/el.clientHeight;
      el.width=Math.round(Math.max(275,Math.min(580,aspect*280)));
      el.height=Math.round(el.width/aspect);
    }
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    function down(e:KeyboardEvent){
      if(frozen || e.target instanceof HTMLSelectElement) return;
      if(e.code==="Space" || e.code.startsWith("Arrow")) e.preventDefault();
      held.add(e.code); if(!e.repeat) command(e.code);
    }
    function up(e:KeyboardEvent){held.delete(e.code);}
    function reset(){held.clear();stick.current={x:0,y:0};}
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",reset);
    let id=0,last=performance.now();
    function loop(now:number){
      if(now-last>=(frozen?250:25)) {frame(Math.min(.05,(now-last)/1000));last=now;}
      id=requestAnimationFrame(loop);
    }
    id=requestAnimationFrame(loop);
    return ()=>{reset();cancelAnimationFrame(id);observer.disconnect();window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",reset);};
  },[frozen]);
  function steer(e:React.PointerEvent<HTMLDivElement>){
    const el=e.currentTarget;if(!el.hasPointerCapture(e.pointerId)) return;
    const bounds=el.getBoundingClientRect();
    const x=e.clientX-bounds.left-bounds.width/2,y=e.clientY-bounds.top-bounds.height/2;
    const scale=28/Math.max(28,Math.hypot(x,y));
    stick.current={x:x*scale/28,y:y*scale/28};
    el.style.setProperty("--dx",x*scale+"px");el.style.setProperty("--dy",y*scale+"px");
  }
  return <div className="field camp">
    <canvas ref={canvas} aria-label="Walk around Haven"/>
    <div className="stick" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);steer(e);}} onPointerMove={steer} onLostPointerCapture={e=>{stick.current={x:0,y:0};e.currentTarget.removeAttribute("style");}}><i/></div>
    <div className="field-actions">
      <button className="field-use" onClick={activate}>{near==="gate"?"Leave Haven":focus?.building?.name??(focus?"Build "+focus.type:"Camp menu")} [E]</button>
      <button onClick={()=>open("People")}>Crew</button>
      <button onClick={()=>open("Explore")}>Travel</button>
    </div>
    <div className="camp-hint">Walk to plots to build &middot; South gate to explore</div>
  </div>;
}
