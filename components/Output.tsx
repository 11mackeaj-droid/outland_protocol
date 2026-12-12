import {benefits,capacity} from "../lib/gameLogic";
import type {BuiltBuilding,Survivor} from "../lib/types";

const labels:Record<string,string>={power:"% materials",healing:" HP / 10m",research:" RP/hr",rest:" STA per sleeper / 10m",defense:" defense",beds:" beds",bulk:" food & mats capacity",other:" other caps"};
export function output(b:BuiltBuilding,team:Survivor[]){
  return Object.entries(benefits(b,team)).filter(([,n])=>n).map(([key,n])=>{
    if(labels[key]) return "+"+n+labels[key];
    const value=+(n*(key==="water"?1:6)).toFixed(2);
    return (value>0?"+":"")+value+" "+key+"/hr";
  }).join(" / ")||"Idle";
}
export function Output({building:b,team}:{building:BuiltBuilding;team?:Survivor[]}){
  const sample:Survivor={name:"",id:"",health:100,stamina:0,experience:0,assignment:"Unassigned",specialty:"Scavenger"};
  const hint:Record<string,string>={Infirmary:"Medics produce more medicine. Healing uses 0.1 medicine per patient per 10 minutes. Without supplies recovery drops to 0.1 HP.",Garden:"Farmers improve harvests.",Greenhouse:"Farmers improve harvests.",Watchtower:"Guards add extra defense.",Generator:"Requires fuel. Only the strongest power bonus applies.", "Sleeping Quarters":"Each assigned sleeper recovers at the same rate."};
  return <span className="block text-xs text-zinc-300 leading-relaxed">
    {team && <strong className="block text-teal-300 text-sm">Lv {b.level} / {team.length} assigned &middot; {output(b,team)}</strong>}
    {capacity(b)>0?<>{[0,1,2].map(n=><span key={n} className="block">{["Empty","One","Two"][n]}{n===2 && b.level===1?" (Lv 2)":""} &middot; {output({...b,level:n===2?Math.max(2,b.level):b.level},Array(n).fill(sample))}</span>)}
    <span className="text-zinc-400">Base rates before specialist and camp bonuses. {hint[b.name]}</span></>:!team && output(b,[])}
    {team && b.level<b.maxLevel && <span className="block mt-2 text-amber-200">Lv {b.level+1} with current crew &middot; {output({...b,level:b.level+1},team)}{b.level===1 && capacity(b)>0?" / Unlock second position":""}</span>}
  </span>
}