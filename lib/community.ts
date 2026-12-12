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

export const eastPlots:import("./types").Slot[]=[
  {id:"east-garden",type:"exterior",label:"Orchard plot",building:null},
  {id:"east-hall",type:"interior",label:"East hall",building:null},
  {id:"east-farm",type:"exterior",label:"South meadow",building:null}
];

export function bondName(score:number){
  return score>=5?"Close friends":score>=2?"Friends":score<0?"Rivals":"Acquaintances";
}
export function sharedTime(crew:Survivor[],a:string,b:string,delta:number,where:string){
  const pair=crew.filter(p=>p.id===a || p.id===b);
  if(pair.length!==2) return crew;
  return crew.map(p=>{
    if(!pair.includes(p)) return p;
    const other=pair[0]===p?pair[1]:pair[0];
    const score=Math.max(-5,Math.min(8,(p.bonds?.[other.id]??0)+delta));
    const change=delta<0?-5:score>=2?4:2;
    return {...p,bonds:{...p.bonds,[other.id]:score},memory:where+" with "+other.name+".",
      morale:Math.max(0,Math.min(100,(p.morale??75)+change)),
      loyalty:Math.max(0,Math.min(100,(p.loyalty??50)+change))};
  });
}
export const wishes={
  Farmer:["Seed library","My grandmother kept seeds in envelopes marked with the year. I want a shelf for hers.","Garden","The first envelope reads Year One, Haven."],
  Guard:["The bell","We lost our last lookout in the fog. Let me hang a bell for those still finding their way.","Watchtower","The sound carries all the way down the valley."],
  Medic:["Names on the wall","I used to count empty beds. I want to write down everyone who walks out well.","Infirmary","The first name on the wall is mine."],
  Scavenger:["On the air","I still remember our old station call. Give me one evening to send it again.","Radio Room","Through the static someone whistled the rest of the tune."]
};
