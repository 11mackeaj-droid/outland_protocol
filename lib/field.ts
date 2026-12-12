import type { ResourceMap, Survivor } from "./types";

export const plots: Record<string, [number, number]> = {
  "ext-1": [51, 63], "ext-3": [120, 63], "ext-2": [189, 63],
  command: [120, 136],
  "int-1": [51, 204], "int-3": [120, 204], "int-2": [189, 204],
};

export type Point = { x: number; y: number };
export type Site = Point & { id: number; kind: string; loot: keyof ResourceMap };
export type Actor = Point & { id: string; hp: number; stamina: number; cooldown: number; hurt: number };
export type Enemy = Point & { hp: number; fast: boolean; hit: number; brute?: boolean; roam?: number };
export const size = 2400;
export const home = { x: 1200, y: 1200 };
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
export const regions = [
  {name:"Frostwood", ground:"#a3c9c5", loot:"medicine", danger:2},
  {name:"Pine Ridge", ground:"#569563", loot:"materials", danger:1},
  {name:"Ironworks", ground:"#918486", loot:"ammo", danger:3},
  {name:"Sunfields", ground:"#d2b754", loot:"food", danger:1},
  {name:"Haven", ground:"#89b653", loot:"food", danger:0},
  {name:"Old Town", ground:"#a28b68", loot:"medicine", danger:3},
  {name:"Salt Flats", ground:"#deae79", loot:"fuel", danger:2},
  {name:"Reed Marsh", ground:"#679d89", loot:"food", danger:2},
  {name:"Red Mesa", ground:"#c47452", loot:"materials", danger:3},
] as const;
export const cuts = [0,720,1680,2400];
export function regionIndex(x:number,y:number) {
  const band=(n:number)=>n<720?0:n<1680?1:2;
  return band(x)+3*band(y);
}
export const gear = [
  {name:"Ember Claw",color:"#ffb849",cost:6,delay:0.38,reach:27,power:1,limit:1,description:"Fast single strikes"},
  {name:"Moon Arc",color:"#7fffee",cost:13,delay:0.65,reach:36,power:1,limit:4,description:"Sweeps up to four"},
  {name:"Star Core",color:"#efaaff",cost:19,delay:0.95,reach:70,power:2,limit:1,description:"Long-range star burst"},
];
const kinds = ["Farm","Clinic","Depot","Garage","Market","Station"];
const goods: (keyof ResourceMap)[] = ["food","medicine","materials","fuel","food","ammo"];
export const sites: Site[] = [];
export const trees: Point[] = [];
export const roads = Array.from({length: 9}, (_,i)=>240+i*240);
for (let i=0;i<100;i++) {
  const x = i%10 * 240, y = Math.floor(i/10)*240;
  const type = (i*7+Math.floor(i/10)*4)%6;
  sites.push({id:i, x:x+120,y:y+92,kind:kinds[type],loot:goods[type]});
  for(let j=0;j<9;j++) trees.push({x:x+(j%2 ? 34 : 187)+(i*37+j*17)%24,y:y+39+(j*47+i*13)%162});
}
sites.push({...home,y:home.y-50,kind:"Lodge",id:100,loot:"food"});
export const gate = {...home,y:home.y+10};
export const chest = (s:Site) => ({x:s.x+14,y:s.y+44});
export function blocked(p: Point) {
  if(p.x<10 || p.y<10 || p.x>size-10 || p.y>size-10) return true;
  const cell = Math.floor(p.x/240)+10*Math.floor(p.y/240);
  const inside = (s:Site)=>Math.abs(s.x-p.x)<42 && Math.abs(s.y-p.y)<28;
  const fence = Math.abs(Math.abs(p.x-home.x)-52)<7 && p.y>home.y-80 && p.y<home.y-4;
  return fence || inside(sites[cell]) || inside(sites[100]) || trees.slice(cell*9,cell*9+9).some(t=>Math.abs(t.x-p.x)<8 && Math.abs(t.y-p.y)<6);
}
function move(p: Point,x:number,y:number,amount:number) {
  const scale = amount/Math.max(1,Math.hypot(x,y));
  const dx=x*scale, dy=y*scale;
  if(!blocked({x:p.x+dx,y:p.y})) p.x+=dx;
  if(!blocked({x:p.x,y:p.y+dy})) p.y+=dy;
}
export function reinforcements() {
  const extra:Enemy[]=[];
  for(const s of sites.slice(0,100)) {
    const danger=regions[regionIndex(s.x,s.y)].danger;
    if(!danger) continue;
    for(let n=0;n<=danger;n++) {
      const brute=danger===3 && n===0;
      extra.push({x:s.x-52+n*20,y:s.y+66+(n%2)*26,fast:n===1 && danger>1,
        hp:brute?5:2,hit:0,brute,roam:s.id+n});
    }
  }
  return extra;
}
export function baseBlocked(p:Point) {
  return p.x<23 || p.x>217 || p.y<35 || p.y>236 ||
    Object.values(plots).some(([x,y])=>Math.abs(p.x-x)<25 && p.y>=y-28 && p.y<y+6) ||
    (p.y>108 && p.y<151 && (p.x<73 || p.x>173));
}
function actor(s: Survivor, offset:number):Actor {
  return {id:s.id,x:gate.x+offset,y:gate.y,hp:s.health,stamina:s.stamina,cooldown:0,hurt:0};
}
export function newRun(leader:Survivor, companion?:Survivor) {
  const enemies:Enemy[] = sites.slice(0,100).flatMap(s=>[0,1].map(n=>({
    x:s.x+(n?0:52),y:s.y+(n?89:58),fast:n===1 && s.id%3===0,hp:2,hit:0,
  })));
  enemies.push({x:1290,y:1210,hp:2,fast:false,hit:0});
  return {
    version:2, inBase:false, weapon:0, pin:null as Point|null,
    effects:[] as {x:number;y:number;angle:number;ttl:number;weapon:number;impact:Point|null}[],
    player:actor(leader,0), buddy:companion?actor(companion,-15):null, enemies:enemies.concat(reinforcements()),
    bag:{food:0,materials:0,medicine:0,fuel:0,ammo:0} as ResourceMap,
    searched:[] as number[], departed:false, kills:0, elapsed:0, message:"Find gold crates. Return to the lodge.", noteUntil:4,
  };
}
export type Run = ReturnType<typeof newRun>;
export function resumeRun(saved:Run) {
  const r=structuredClone(saved);
  if(!r.version) {
    r.version=2; r.weapon=0; r.inBase=false; r.pin=null; r.effects=[];
    r.enemies.push(...reinforcements());
  }
  return r;
}
export function travel(r:Run,inside:boolean) {
  r.inBase=inside;
  const pos=inside?{x:120,y:156}:gate;
  Object.assign(r.player,pos);
  if(r.buddy) Object.assign(r.buddy,{x:pos.x-14,y:pos.y});
  r.effects=[];
  r.message=inside?"Walk south to the gate":"Find crates. Return to the lodge.";
  r.noteUntil=r.elapsed+3;
}
export function atBaseGate(r:Run) {
  return r.inBase && Math.abs(r.player.x-120)<26 && r.player.y>=214;
}
export function nearby(r:Run) {
  if(r.inBase) return undefined;
  if(distance(r.player,gate)<30) return "home";
  return sites.find(s=>s.id!==100 && !r.searched.includes(s.id) && distance(r.player,chest(s))<26);
}
export function interact(r:Run) {
  if(atBaseGate(r)) { travel(r,false); return false; }
  const target=nearby(r);
  if(target==="home") return true;
  if(target) {
    const count=target.loot==="food" || target.loot==="materials" ? 10 : 4;
    r.bag[target.loot]+=count;
    r.searched.push(target.id);
    const area=regions[regionIndex(target.x,target.y)];
    r.bag[area.loot]+=area.danger;
    r.message="+"+count+" "+target.loot+(area.danger?" / +"+area.danger+" "+area.loot:"");
    if(r.pin && distance(r.pin,target)<65) r.pin=null;
    r.noteUntil=r.elapsed+2;
  }
  return false;
}
export type Controls={x:number;y:number;sprint:boolean;attack:boolean};
export function step(r:Run, input:Controls, dt:number) {
  const p=r.player,b=r.buddy;
  r.elapsed+=dt;
  const sprint=input.sprint && p.stamina>1 && !!(input.x||input.y);
  if(r.pin && distance(p,r.pin)<18) r.pin=null;
  if(r.inBase) {
    const walk=(a:Actor,x:number,y:number,pace:number)=>{
      const scale=pace*dt/Math.max(1,Math.hypot(x,y));
      if(!baseBlocked({x:a.x+x*scale,y:a.y})) a.x+=x*scale;
      if(!baseBlocked({x:a.x,y:a.y+y*scale})) a.y+=y*scale;
    };
    walk(p,input.x,input.y,sprint?78:46);
    if(b && b.hp>0 && distance(p,b)>14) {
      if(distance(p,b)>48) Object.assign(b,{x:p.x,y:p.y});
      else walk(b,p.x-b.x,p.y-b.y,76);
    }
    return;
  }
  r.effects=r.effects.filter(f=>(f.ttl-=dt)>0);
  move(p,input.x,input.y,dt*(sprint?104:60));
  if(b && b.hp>0) {
    if(distance(b,p)>120) { b.x=p.x; b.y=p.y; }
    if(distance(b,p)>17) move(b,p.x-b.x,p.y-b.y,dt*96);
  }
  if(distance(p,gate)>24 || input.attack) r.departed=true;
  const team=b && b.hp>0?[p,b]:[p];
  for(const a of team) {
    a.cooldown=Math.max(0,a.cooldown-dt);
    a.hurt=Math.max(0,a.hurt-dt);
    const running=a===p && sprint;
    a.stamina=Math.min(100,Math.max(0,a.stamina+dt*(running?-15:a.cooldown>0?0:8)));
    const weapon=a===p?r.weapon:0, item=gear[weapon];
    if(!r.departed || a.cooldown || a.stamina<item.cost || (a===p && !input.attack)) continue;
    const targets=r.enemies.filter(e=>e.hp>0 && distance(a,e)<item.reach)
      .sort((u,v)=>distance(a,u)-distance(a,v)).slice(0,item.limit);
    if(!targets.length && a!==p) continue;
    a.cooldown=a===p?item.delay:0.85;
    a.stamina-=item.cost;
    const first=targets[0];
    const angle=first?Math.atan2(first.y-a.y,first.x-a.x):Math.atan2(input.y,input.x);
    r.effects.push({x:a.x,y:a.y,angle,ttl:0.26,weapon,impact:first?{x:first.x,y:first.y}:null});
    for(const target of targets) {
      target.hp=Math.max(0,target.hp-item.power);
      target.hit=0.15;
      if(!target.hp) r.kills++;
      else move(target,target.x-a.x,target.y-a.y,6);
    }
  }
  if(!r.departed) return;
  for(const e of r.enemies) {
    if(!e.hp || Math.abs(e.x-p.x)>220 || Math.abs(e.y-p.y)>220) continue;
    e.hit=Math.max(0,e.hit-dt);
    if(e.hit) continue;
    const a=b && b.hp>0 && distance(e,b)<distance(e,p)?b:p;
    const d=distance(e,a);
    if(d> (sprint?130:96)) {
      if(e.roam!==undefined) move(e,Math.sin(r.elapsed*0.55+e.roam),Math.cos(r.elapsed*0.55+e.roam),dt*9);
      continue;
    }
    if(d>11) move(e,a.x-e.x,a.y-e.y,dt*(e.brute?17:e.fast?47:24));
    else if(!a.hurt) {
      a.hp=Math.max(0,a.hp-(e.brute?16:9));
      a.hurt=1;
      if(!a.hp && a===b) { r.message="Companion down! Return to base."; r.noteUntil=r.elapsed+4; }
    }
  }
}
