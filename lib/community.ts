import type { Survivor, ResourceMap } from "./types";

export type Neighbor = {
  id:number; name:string; food:number; medicine:number; people:number; trust:number;
  deadline:number; request:"medicine"|"food"; recruits:number; reserve:number;
};

export function neighbors():Neighbor[] {
  return ["North Line","Valley Union","Copper Creek"].map((name,i)=>({
    name,id:[23,53,87][i],food:8+i*3,medicine:i+1,people:5+i,trust:0,
    deadline:0,request:"medicine",recruits:0,reserve:12,
  }));
}

export function simulateGroup(group:Neighbor,minutes:number): Neighbor {
  const g={...group};
  if(!g.people) return g;
  g.food=Math.max(0,Math.min(24,g.food+(minutes%180===0?3:0)-g.people*0.2));
  g.medicine=Math.max(0,g.medicine-0.08);
  g.reserve=Math.min(24,g.reserve+1);
  if(g.deadline && minutes>=g.deadline) {
    g.people--;g.trust=Math.max(-4,g.trust-1);
    g[g.request]+=4;g.deadline=0;
  }
  if(g.people && !g.deadline && (g.food<4 || g.medicine<1)) {
    g.request=g.food<4?"food":"medicine";g.deadline=minutes+720;
  }
  return g;
}

export function recruit(g:Neighbor): Survivor {
  const n=g.id+g.recruits*7;
  const specialty=(["Medic","Guard","Scavenger","Farmer"] as const)[n%4];
  const past=["rural nurse","park ranger","mail carrier","orchard keeper"][n%4];
  const name=["Nia","Ada","Finn","Sol","Tess","Cal","Ren","Jo","Ash","Pax"][n%10];
  return {id:"ally-"+g.id+"-"+g.recruits,name,specialty,experience:12,health:85,stamina:75,
    assignment:"Unassigned",morale:65,biography:(21+n%34)+" years old. Former "+past+" from "+g.name+"."};
}

export type Colony = {site:number;population:number;stock:number;morale:number};
export type Crop = {name:string;planted:number;ready:number;yield:number};
export type Project = {slot:string;building:import("./types").Building;finish:number};
export function allocateStorage(resources:ResourceMap,bag:ResourceMap,caps:ResourceMap) {
  const next={...resources}, extra={...bag};
  for(const key of Object.keys(bag) as (keyof ResourceMap)[]) {
    const amount=Math.max(0,Math.min(bag[key],Math.floor(caps[key]-next[key]+0.00001)));
    next[key]+=amount; extra[key]-=amount;
  }
  return {next,extra};
}
