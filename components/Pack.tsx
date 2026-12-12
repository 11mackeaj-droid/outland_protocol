import {registry} from "../lib/sprites";
import { useState } from "react";
import { gear, requiredRanks, unlockedGear } from "../lib/field";
import type { Survivor, ResourceMap, ResourceKey } from "../lib/types";

type Props={
  person:Survivor; sandbox:boolean;
  goods:ResourceMap;capacity:number;weapon:number;integrity:number[];
  equip:(id:number)=>void; children?:React.ReactNode;
  action:(key:ResourceKey)=>React.ReactNode;
};
const keys:ResourceKey[]=["food","medicine","materials","fuel","ammo"];
export default function Pack({person,sandbox,goods,capacity,weapon,integrity,equip,action,children}:Props){
  const [key,pick]=useState<ResourceKey>("food");
  const allowed=unlockedGear(person,sandbox);
  const rank=Math.min(5,1+Math.floor(person.experience/24));
  const used=Object.values(goods).reduce((sum,n)=>sum+n,0);
  const item=gear[weapon];
  return <div className="kit">
    <div className="kit-meter"><b>Supplies</b><span>{used} / {capacity}</span></div>
    <progress value={used} max={capacity}/>
    <div className="kit-slots">
      {keys.map(k=><button key={k} aria-pressed={key===k} onClick={()=>pick(k)}>
        <span aria-hidden style={{display:"inline-block",width:16,height:16,imageRendering:"pixelated",backgroundImage:"url(/art/"+registry[k][0]+".png)",backgroundPosition:"-"+registry[k][1]+"px -"+registry[k][2]+"px"}}/>
        {k==="materials"?"Mats":k==="medicine"?"Meds":k}<b>{goods[k]}</b>
      </button>)}
    </div>
    <div className="kit-actions">{action(key)}</div>
    <div className="kit-meter"><b>Loadout</b><span>{integrity[weapon]??100}% condition</span></div>
    <p>{person.name} / Rank {rank} {sandbox?" / All gear unlocked":rank<5?" / "+(24-person.experience%24)+" XP to rank "+(rank+1):" / Max rank"}</p>
    <div className="kit-gear">{gear.map((g,i)=><button key={i} disabled={!allowed.includes(i)} aria-pressed={i===weapon} onClick={()=>equip(i)}>
      <span style={{color:g.color}}>{["\u2737","\u263d","\u2726","\u2744","\u25c8","\u25c9"][i]}</span>{g.name}{!allowed.includes(i) && <small className="block mt-1">Rank {requiredRanks[i]}</small>}
    </button>)}</div>
    <p style={{color:item.color}}>{item.description} / {item.cost} STA</p>
    {children}
  </div>;
}
