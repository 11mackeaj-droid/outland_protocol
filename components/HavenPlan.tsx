import {useEffect,useRef,useState} from "react";
import {bounds,expandHaven,districtsByLevel,plots} from "../lib/field";
import {paintWorld} from "../lib/pixelWorld";
import type {Slot} from "../lib/types";

export default function HavenPlan({slots,level}:{slots:Slot[];level:number}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [preview,show]=useState(true);
  const next=preview && level<5?level+1:level;
  const district=districtsByLevel.find(d=>d.level===next);
  useEffect(()=>{
    const el=canvas.current,ctx=el?.getContext("2d");
    if(!el||!ctx)return;
    const {left,top,right}=bounds(next,slots.some(s=>s.id==="east-hall"));
    el.width=right-left;el.height=250-top;
    ctx.fillStyle="#173e32";ctx.fillRect(0,0,el.width,el.height);
    ctx.translate(-left,-top);
    paintWorld(ctx,expandHaven(slots,next),[],12,100,0);
    if(next>level && district){
      ctx.lineWidth=2;ctx.strokeStyle="#66ffdf";
      for(const [id] of district.plots){
        const [x,y]=plots[id];
        ctx.strokeRect(x-25,y-36,50,42);
      }
    }
  },[slots,next,district,level]);
  return <div>
    {level<5 && <div className="mb-2 flex gap-2">{[false,true].map(value=><button type="button" key={String(value)} aria-pressed={preview===value} className={"flex-1 rounded-lg p-2 "+(value===preview?"bg-teal-800 text-white":"bg-zinc-800")} onClick={()=>show(value)}>{value?"Preview level "+(level+1):"Current base"}</button>)}</div>}
    <canvas ref={canvas} aria-label={"Haven level "+next+" layout"} className="mx-auto max-h-48 max-w-full" style={{imageRendering:"pixelated"}}/>
    {next>level && <p className="mt-1 text-center text-xs text-teal-200">New plots outlined in teal</p>}
  </div>;
}
