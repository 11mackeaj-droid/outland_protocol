import { useState } from "react";
import { gear, requiredRanks, unlockedGear } from "../lib/field";
import type { Survivor, ResourceMap, ResourceKey } from "../lib/types";

type Props={
  person:Survivor; sandbox:boolean;
  goods:ResourceMap;capacity:number;weapon:number;integrity:number[];
  equip:(id:number)=>void; children?:React.ReactNode;
  action:(key:ResourceKey)=>React.ReactNode;
};
const icons:Record<ResourceKey,string>={food:"M6 6h12v14H6zM8 3h8v3H8zM6 11h12v5H6z",medicine:"M3 6h18v15H3zM12 9v9M8 13h8M8 6V3h8v3",materials:"M3 4h18v16H3zM4 5l16 14M4 19L20 5",fuel:"M6 7h14v14H4V9zM9 7V3h9v4M8 11l8 7M16 11l-8 7",ammo:"M3 6h18v14H3zM3 10h18M9 10v3h6v-3"};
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
      {(Object.keys(icons) as ResourceKey[]).map(k=><button key={k} aria-pressed={key===k} onClick={()=>pick(k)}>
        <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none"><path d={icons[k]}/></svg>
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
