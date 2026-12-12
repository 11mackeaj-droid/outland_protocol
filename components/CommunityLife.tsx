import {useState} from "react";
import type {Survivor} from "../lib/types";
import type {Campaign} from "../lib/campaign";
import {look} from "../lib/look";

export function Portrait({person}:{person:Survivor}){
  const {coat,skin,hair,style}=look(person);
  return <svg aria-hidden="true" className="inline-block align-middle" width="24" height="24" viewBox="0 0 16 16" shapeRendering="crispEdges">
    <path fill={coat} d="M2 16v-4h12v4"/>
    <path fill={skin} d="M3 3h10v9H3z"/>
    <path fill={hair} d={["M2 6V2h2V1h9v4H6v1","M2 12V2h3V0h6v2h3v10h-2V6H9V4H4v8","M3 5V2h10v3M4 10h8v2H4","M2 12V3h11v2H4v7"][style]}/>
    {style===3 && <path fill="#ffca60" d="M0 5V3h4V1h8v2h4v2"/>}
    <path fill="#312031" d="M5 7h2v2H5zm5 0h2v2h-2z"/>
  </svg>
}

type Growth=NonNullable<Campaign["family"]>;
export function Family({people,family,minutes,ready,start}:{people:Survivor[];family:Growth|null;minutes:number;ready:boolean;start:(f:Growth)=>void}){
  const [pair,select]=useState("");
  if(family) return <p className="text-amber-200">{family.adult.name} is growing up in Haven. One bed reserved. Joins as an adult in {Math.ceil((family.ready-minutes)/60)} hours.</p>;
  const line=(p:Survivor)=>[p.id,...p.ancestry??[]];
  const pairs=people.flatMap((a,i)=>people.slice(i+1).filter(b=>!line(a).some(id=>line(b).includes(id))).map(b=>({a,b,key:a.id+"/"+b.id})));
  const choice=pairs.find(p=>p.key===pair)??pairs[0];
  return <details className="rounded-lg bg-zinc-800 p-3"><summary>Start a family</summary>
    <p className="my-3">Two unrelated adults at home, one spare bed, 12 food and 8 water. After 5 game days of accelerated growth, a new adult inherits a parent?s specialty.</p>
    {choice?<><select aria-label="Parents" className="w-full bg-zinc-950 p-2" value={choice.key} onChange={e=>select(e.target.value)}>{pairs.map(p=><option value={p.key} key={p.key}>{p.a.name} + {p.b.name}</option>)}</select>
    <button className="action mt-2" disabled={!ready} onClick={()=>{
      const {a,b}=choice;
      const name=["Rowan","Arden","Sky","River","Kit","Wren","Sage","Drew","Lane","Robin"][Math.floor(minutes/1440)%10];
      start({ready:minutes+7200,adult:{id:"haven-"+minutes,name,ancestry:[...new Set([...line(a),...line(b)])],specialty:b.specialty,assignment:"Unassigned",experience:0,health:100,stamina:100,biography:"18 years old. Raised by "+a.name+" and "+b.name+" in Haven."}});
    }}>Reserve supplies and bed</button></>:<p>Recruit through trade below to grow your crew.</p>}
  </details>
}