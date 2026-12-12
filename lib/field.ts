import type { ResourceMap, Survivor, Slot } from "./types";

export const plots: Record<string, [number, number]> = {
  "ext-1": [51, 63], "ext-3": [120, 63], "ext-2": [189, 63],
  "east-garden":[281,65], "east-hall":[281,136], "east-farm":[281,204],
  command: [120, 136],
  "int-1": [51, 204], "int-3": [120, 204], "int-2": [189, 204],
};

// Plot IDs never change once built. Merging also upgrades older campaigns.
export const districtsByLevel=[
  {level:2,name:"West Orchard",way:"West from the lodge",plots:[["orchard",-48,63,"exterior"],["pantry",-48,204,"interior"]]},
  {level:3,name:"North Row",way:"North along the left lane",plots:[["north-barn",51,-22,"interior"],["north-bed",120,-22,"exterior"],["north-loft",189,-22,"interior"]]},
  {level:4,name:"Foundry Lane",way:"Past the orchard to the west",plots:[["forge",-140,63,"interior"],["mill",-140,136,"exterior"],["depot",-140,204,"interior"]]},
  {level:5,name:"High Gardens",way:"Northwest above the orchard",plots:[["terrace",-140,-22,"exterior"],["vineyard",-48,-22,"exterior"]]}
] as const;
for(const district of districtsByLevel)for(const [id,x,y] of district.plots)plots[id]=[x,y];

export function expandHaven(saved:Slot[],level:number){
  const result=saved.map(s=>s.id==="command" && s.building?{...s,building:{...s.building,level}}:s);
  for(const d of districtsByLevel)if(d.level<=level)for(const [id,,,type] of d.plots){
    if(!result.some(s=>s.id===id))result.push({id,type,label:d.name+" / "+type,building:null});
  }
  return result;
}
export function bounds(level:number,east:boolean){
  return {left:level>=4?-184:level>=2?-92:0,top:level>=3?-84:0,right:east?340:240};
}
export type Point = { x: number; y: number };
export type Site = Point & { id: number; kind: string; loot: keyof ResourceMap };
export type Actor = Point & { id: string; hp: number; stamina: number; cooldown: number; hurt: number };
export type Enemy = Point & { swarm?:{day:number;target:number;index:number}; hp: number; fast: boolean; hit: number; brute?: boolean; roam?: number; last?:Point; alert?:number };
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
// A shared, warped mesh keeps adjoining districts and the atlas aligned.
function warp(x:number,y:number) {
  const shore=x===0||x===size, edge=y===0||y===size;
  const inlet=(v:number,center:number)=>Math.max(0,1-Math.abs(v-center)/155)**2;
  const dx=shore ? (x===0?1:-1)*(24+16*Math.sin(y/93)+8*Math.cos(y/28)+62*inlet(y,x===0?470:1650)+58*inlet(y,x===0?1900:960)) :
    49*Math.sin(y/153+x/80)+21*Math.cos(y/57);
  const dy=edge ? (y===0?1:-1)*(20+14*Math.sin(x/111)+7*Math.cos(x/40)+64*inlet(x,y===0?720:1650)) :
    53*Math.sin(x/181+y/83)+17*Math.cos(x/53);
  return {x:Math.round(x+dx),y:Math.round(y+dy)};
}
export const districts=regions.map((_,i)=>{
  const x=cuts[i%3],y=cuts[Math.floor(i/3)],right=cuts[i%3+1],bottom=cuts[Math.floor(i/3)+1];
  const ring:Point[]=[];
  for(let j=x;j<right;j+=30) ring.push(warp(j,y));
  for(let j=y;j<bottom;j+=30) ring.push(warp(right,j));
  for(let j=right;j>x;j-=30) ring.push(warp(j,bottom));
  for(let j=bottom;j>y;j-=30) ring.push(warp(x,j));
  return ring;
});
function inRing(p:Point,ring:Point[]){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}
export function regionIndex(x:number,y:number) {
  const band=(n:number)=>n<720?0:n<1680?1:2;
  const guess=band(x)+3*band(y);
  if(Math.min(Math.abs(x-720),Math.abs(x-1680),Math.abs(y-720),Math.abs(y-1680))>80) return guess;
  const index=districts.findIndex(r=>inRing({x,y},r));
  return index<0?guess:index;
}
export function onLand(p:Point){
  if(p.x<10 || p.x>size-10 || p.y<10 || p.y>size-10) return false;
  return (p.x>120 && p.x<size-120 && p.y>120 && p.y<size-120) || districts.some(r=>inRing(p,r));
}
export const gear = [
  {name:"Ember Claw",color:"#ffb849",cost:6,delay:0.38,reach:27,power:1,limit:1,description:"Fast single strikes"},
  {name:"Moon Arc",color:"#7fffee",cost:13,delay:0.65,reach:36,power:1,limit:4,description:"Sweeps up to four"},
  {name:"Star Core",color:"#efaaff",cost:19,delay:0.95,reach:70,power:2,limit:1,description:"Long-range star burst"},
  {name:"Frost Bloom",color:"#91dfff",cost:16,delay:1.1,reach:42,power:1,limit:6,description:"Freezes a cluster for a moment"},
  {name:"Echo Fang",color:"#fb8ca7",cost:11,delay:0.55,reach:23,power:2,limit:1,description:"Restores 3 HP on a defeat"},
  {name:"Sun Bell",color:"#ffdf62",cost:24,delay:1.35,reach:48,power:2,limit:3,description:"Heavy pulse that pushes foes away"},
];
export const requiredRanks=[1,1,2,3,4,5];
export function unlockedGear(person:Pick<Survivor,"experience"|"loadout"|"legacyGear">, sandbox=false) {
  const rank=1+Math.min(4,Math.floor(person.experience/24));
  return gear.map((_,id)=>id).filter(id=>sandbox || rank>=requiredRanks[id] || person.loadout===id || person.legacyGear===id);
}
export function nextGear(current:number,allowed:number[]){
  return allowed[(allowed.indexOf(current)+1)%allowed.length];
}
const kinds = ["Farm","Clinic","Depot","Garage","Market","Station"];
const goods: (keyof ResourceMap)[] = ["food","medicine","materials","fuel","food","ammo"];
export const sites: Site[] = [];
export const trees: Point[] = [];
// Main routes cross Haven. Spurs wind between groups of buildings.
export const routes:Point[][]=[];
for(let axis=0;axis<2;axis++) {
  for(const lane of [1,3,5,7,9]) {
    const line:Point[]=[];
    for(let n=60;n<=2340;n+=15){
      const bend=lane===5 && Math.abs(n-1200)<280?0:
        Math.round(34*Math.sin(n/160+lane+axis)+17*Math.sin(n/58+lane));
      const v=lane*240+bend;
      line.push(axis?{x:n,y:v}:{x:v,y:n});
    }
    routes.push(line);
  }
}
export const landmarks:Record<number,string>={
  11:"Whitecap Inn",16:"Ranger Post",28:"Foundry",31:"Windmill",38:"Clock Tower",
  55:"Relay Garage",62:"Orchard",73:"Ferry House",81:"Salt Mine",96:"Redstone Mill"
};
const legacy:Point[]=[];
for (let i=0;i<100;i++) {
  const x = i%10 * 240, y = Math.floor(i/10)*240;
  const zone=regionIndex(x+120,y+92);
  const keep=i===55 || i===44;
  const hash=(seed:number)=>Math.abs(Math.floor(Math.sin((i+1)*seed)*100003));
  legacy.push({x:x+120+(zone===4?0:(i*23)%21-10),y:y+92+(zone===4?0:(i*37)%39-15)});
  const sx=keep?x+120:x+78+hash(87)%86;
  const sy=keep?y+92:y+70+hash(53)%55;
  const type = zone===3 && i%2===0 ? 0 : zone===2 && i%2===1 ? 2 : (i*7+Math.floor(i/10)*4)%6;
  const use = zone===4 || i===0 ? "" : (["Cabin","Lodgehouse","Factory","Barn","House","Pharmacy","Diner","Waterworks","Quarry"])[zone];
  const variant = i%3===0 && use;
  sites.push({id:i, x:sx,y:sy,
    kind:variant || (zone===4 && i%2===0?"House":kinds[type]),
    loot:zone===4 && i%2===0?"food":variant ? regions[zone].loot : goods[type]});
  const targetY=(Math.floor(i/10)%2===0?Math.floor(i/10)+1:Math.floor(i/10))*240;
  const road=routes[5+(targetY/240-1)/2];
  const end=road[Math.round((sx-60)/15)];
  const sign=i%2?1:-1;
  const driveway=end.y>sy?[{x:sx,y:sy+22},{x:sx,y:sy+48},end]:
    [{x:sx,y:sy+22},{x:sx,y:sy+47},{x:sx+sign*48,y:sy+40},{x:sx+sign*50,y:sy-27},end];
  routes.push(driveway);
  for(let j=0;j<9;j++){
    const side=j%2?1:-1;
    const tx=side>0?Math.min(x+222,sx+60+hash(j+8)%36):Math.max(x+18,sx-60-hash(j+8)%36);
    const ty=y+42+hash(j+21)%154;
    trees.push({x:tx,y:ty});
  }
}
// A few short north-south links connect longer east-west routes.
const vertical=routes.slice(0,5);
const links:Point[][]=[];
for(const [i,from,to] of [[0,0,3],[0,7,9],[1,3,7],[2,0,10],[3,1,5],[3,7,10],[4,3,9]]) {
  const section=vertical[i].filter(p=>p.y>=from*240-60 && p.y<=to*240+60);
  links.push(section);
}
routes.splice(0,5,...links);
export const highwayCount=links.length+5;
export const terrainRoutes=routes.slice(0,highwayCount);

sites.push({...home,y:home.y-50,kind:"Lodge",id:100,loot:"food"});
export const gate = {...home,y:home.y+10};
export const chest = (s:Site) => ({x:s.x+14,y:s.y+44});
export type YardItem=Point & {kind:"mail"|"fence"|"wreck"|"bench"|"barrier"|"bin"|"lamp"|"hydrant"|"bush";rx:number;ry:number};
export const yards=sites.map(s=>{
  const objects:YardItem[]=[];
  const place=(kind:YardItem["kind"],dx:number,dy:number,rx=6,ry=4)=>objects.push({kind,x:s.x+dx,y:s.y+dy,rx,ry});
  if(s.id===100) return objects;
  if(["House","Lodgehouse","Cabin","Farm","Barn"].includes(s.kind)){
    place("mail",-15,54,4);
    for(const side of [-1,1]) for(let i=0;i<2;i++)place("fence",side*(32+16*i),53,8,3);
    place("bush",s.id%2?33:-33,35);
  }else{
    place(s.id%2?"bin":"hydrant",34,39);
    place(s.id%3===1?"lamp":"bench",-32,40,7);
    if(s.id%3!==0) place("wreck",35,68,14,7);
    else place("barrier",-27,68,10);
  }
  return objects;
});
export function blocked(p: Point) {
  if(!onLand(p)) return true;
  const cell = Math.floor(p.x/240)+10*Math.floor(p.y/240);
  const inside = (s:Site)=>Math.abs(s.x-p.x)<42 && Math.abs(s.y-p.y)<28;
  const fence = Math.abs(Math.abs(p.x-home.x)-52)<7 && p.y>home.y-80 && p.y<home.y-4;
  return fence || yards[cell].some(o=>Math.abs(p.x-o.x)<o.rx && Math.abs(p.y-o.y)<o.ry) || inside(sites[cell]) || inside(sites[100]) || trees.slice(cell*9,cell*9+9).some(t=>Math.abs(t.x-p.x)<8 && Math.abs(t.y-p.y)<6);
}
function move(p: Point,x:number,y:number,amount:number,r?:Run) {
  const scale = amount/Math.max(1,Math.hypot(x,y));
  const dx=x*scale, dy=y*scale;
  if(r && p===r.player && r.world.cars.some((car,i)=>i!==r.car && Math.abs(car.x-p.x-dx)<13 && Math.abs(car.y-p.y-dy)<8 && distance(car,p)>distance(car,{x:p.x+dx,y:p.y+dy}))) return;
  if(!solid({x:p.x+dx,y:p.y},r)) p.x+=dx;
  if(!solid({x:p.x,y:p.y+dy},r)) p.y+=dy;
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
export function baseBlocked(p:Point,east=false,level=1) {
  const {x,y}=p,{left,top}=bounds(level,east);
  if(y>236 || x<left+23 || y<top+35 || x>(east?316:217))return true;
  if(x>217 && x<244 && (y<153 || y>170))return true;
  if(x>217 && y<35)return true;
  if(x<23 && y<35 && level<5)return true;
  if(x<23 && x>0 && y>=35 && (y<153 || y>170))return true;
  if(y<35 && y>8 && x>=23 && Math.abs(x-85)>10 && Math.abs(x-155)>10)return true;
  if(x<23 && level>=5 && y<35 && y>8 && Math.abs(x+94)>10)return true;
  if(y>108 && y<151 && ((x>=23 && x<73) || (x>173 && x<218)))return true;
  if(level>=2 && x<-22 && x>-74 && y>103 && y<145)return true;
  return Object.values(plots).some(([a,b])=>Math.abs(x-a)<25 && y>=b-28 && y<b+6);
}
export const havenSafe=(p:Point)=>distance(p,gate)<85 || distance(p,sites[100])<70;
function outsideHaven(e:Enemy){
  if(!havenSafe(e))return e;
  const angle=Math.atan2(e.y-gate.y,e.x-gate.x);
  for(let i=0;i<32;i++){
    const a=angle+i*0.2;
    const pos={x:gate.x+143*Math.cos(a),y:gate.y+143*Math.sin(a)};
    if(!blocked(pos))return {...e,...pos,last:undefined,alert:undefined};
  }
  return e;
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
    kit:{integrity:gear.map(()=>100),shield:0,cells:8,spares:8,bag:0},
    havenLevel:1,east:false,sandbox:false,world:emptyWorld(), crouch:false, car:-1, facing:1, moving:false, flashlight:false,
    task:null as {id:number;time:number;duration:number; origin:Point}|null,
    noise:null as (Point & {until:number;radius:number})|null,
    needs:{hunger:0,thirst:0,fatigue:0,infection:0}, weather:"Clear", zoom:1,
    version:3, inBase:false, weapon:0, pin:null as Point|null,
    effects:[] as {x:number;y:number;angle:number;ttl:number;weapon:number;impact:Point|null}[],
    player:actor(leader,0), buddy:companion?actor(companion,-15):null, enemies:enemies.concat(reinforcements()).map(e=>blocked(e)?{...e,x:localSite(e).x,y:localSite(e).y+61}:e).map(outsideHaven),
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
  r.kit??={integrity:gear.map(()=>100),shield:0,cells:8,spares:8,bag:0};
  r.kit.integrity=gear.map((_,i)=>r.kit.integrity[i]??100);
  if(!r.world) {
    const defaults=emptyWorld();
    defaults.discovered=[...r.searched];
    Object.assign(r,{world:defaults,version:3,car:-1,crouch:false,flashlight:false,zoom:1,
      facing:1,moving:false,task:null,noise:null,weather:"Clear",needs:{hunger:0,thirst:0,fatigue:0,infection:0}});
  }
  migrateLayout(r);
  r.enemies=r.enemies.map(outsideHaven);
  return r;
}
export function travel(r:Run,inside:boolean) {
  r.inBase=inside; r.task=null; r.car=-1; r.moving=false;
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
  const special=context(r);
  if(special) { perform(r,special); return false; }
  const target=nearby(r);
  if(target==="home") return true;
  if(target) {
    const count=target.loot==="food" || target.loot==="materials" ? 10 : 4;
    if(loadWeight(r)+count+3>capacity(r)) {say(r,"Pack full");return false;}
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
  if(r.sandbox) { p.hp=100; p.stamina=100;if(b) b.hp=100; r.kit.cells=8; r.kit.integrity.fill(100); }
  r.moving=!!(input.x||input.y);
  if(r.moving) r.facing=Math.atan2(input.y,input.x);
  const sprint=!r.crouch && input.sprint && p.stamina>1 && !!(input.x||input.y);
  if(r.pin && distance(p,r.pin)<18) r.pin=null;
  if(r.inBase) {
    if(!r.moving) p.stamina=Math.min(100,p.stamina+dt*4);
    const walk=(a:Actor,x:number,y:number,pace:number)=>{
      const scale=pace*dt/Math.max(1,Math.hypot(x,y));
      if(!baseBlocked({x:a.x+x*scale,y:a.y},r.east,r.havenLevel)) a.x+=x*scale;
      if(!baseBlocked({x:a.x,y:a.y+y*scale},r.east,r.havenLevel)) a.y+=y*scale;
    };
    walk(p,input.x,input.y,sprint?78:46);
    if(b && b.hp>0 && distance(p,b)>14) {
      if(distance(p,b)>48) Object.assign(b,{x:p.x,y:p.y});
      else walk(b,p.x-b.x,p.y-b.y,76);
    }
    return;
  }
  r.effects=r.effects.filter(f=>(f.ttl-=dt)>0);
  advance(r,dt);
  const car=r.world.cars[r.car];
  if(r.moving && sprint) sound(r,125);
  const pace=car?(car.fuel>0 && car.condition>0 ? (onRoad(p)?206:119):0):r.crouch?30:sprint?104:60;
  move(p,input.x,input.y,dt*pace*(p.hp<30?0.78:1),r);
  if(car) {
    car.x=p.x;car.y=p.y;
    if(r.moving && pace) {
      car.fuel=Math.max(0,car.fuel-dt*1.4);
      car.condition=Math.max(0,car.condition-dt*(onRoad(p)?0.04:0.45));
      car.angle=r.facing;
      sound(r,180);
    }
  }
  if(b && b.hp>0) {
    if(car || distance(b,p)>120) { b.x=p.x; b.y=p.y; }
    if(distance(b,p)>17) move(b,p.x-b.x,p.y-b.y,dt*96,r);
  }
  if(distance(p,gate)>24 || input.attack) r.departed=true;
  const team=b && b.hp>0?[p,b]:[p];
  for(const a of team) {
    a.cooldown=Math.max(0,a.cooldown-dt);
    a.hurt=Math.max(0,a.hurt-dt);
    const running=a===p && sprint && !car;
    a.stamina=Math.min(100,Math.max(0,a.stamina+dt*(running?-15:a.cooldown>0?0:r.needs.fatigue>65?3:8)));
    const weapon=a===p?r.weapon:0, item=gear[weapon];
    if(car || !r.departed || a.cooldown || a.stamina<item.cost || (a===p && !input.attack)) continue;
    if(a===p && weapon===2 && !r.kit.cells) { say(r,"Star Core empty. Recharge in Bag.");continue; }
    if(a===p && r.kit.integrity[weapon]<=0) {say(r,"Repair gear in Bag");continue;}
    const targets=r.enemies.filter(e=>e.hp>0 && distance(a,e)<item.reach && clearPath(a,e,r))
      .sort((u,v)=>distance(a,u)-distance(a,v)).slice(0,item.limit);
    if(!targets.length && a!==p) continue;
    if(a===p){
      if(weapon===2) r.kit.cells--;
      if(targets.length) r.kit.integrity[weapon]=Math.max(0,r.kit.integrity[weapon]-1);
    }
    a.cooldown=a===p?item.delay:0.85;
    a.stamina-=item.cost; sound(r,weapon===2?165:105);
    r.task=null;
    const first=targets[0];
    const angle=first?Math.atan2(first.y-a.y,first.x-a.x):Math.atan2(input.y,input.x);
    r.effects.push({x:a.x,y:a.y,angle,ttl:0.26,weapon,impact:first?{x:first.x,y:first.y}:null});
    for(const target of targets) {
      target.hp=Math.max(0,target.hp-item.power);
      target.hit=weapon===3?1.4:0.15;
      if(!target.hp) {
        r.kills++;
        if(weapon===4) a.hp=Math.min(100,a.hp+3);
      } else {
        for(let j=0;j<(weapon===5?3:1);j++) move(target,target.x-a.x,target.y-a.y,6,r);
      }
    }
  }
  if(!r.departed) return;
  for(const e of r.enemies) {
    if(!e.hp || Math.abs(e.x-p.x)>220 || Math.abs(e.y-p.y)>220) continue;
    e.hit=Math.max(0,e.hit-dt);
    if(e.hit) continue;
    const a=b && b.hp>0 && distance(e,b)<distance(e,p)?b:p;
    if(havenSafe(a))continue;
    const d=distance(e,a);
    const sees=d<(r.crouch?43:sprint?130:96)*(r.weather==="Fog"?0.7:1) && clearPath(e,a,r);
    if(sees) { e.last={x:a.x,y:a.y}; e.alert=r.elapsed+4; }
    else if(r.noise && r.noise.until>r.elapsed && distance(e,r.noise)<r.noise.radius*(clearPath(e,r.noise,r)?1:0.55)) {
      e.last={x:r.noise.x,y:r.noise.y}; e.alert=r.elapsed+5;
    }
    if(!sees && e.last && (e.alert??0)>r.elapsed) {
      if(distance(e,e.last)>3) move(e,e.last.x-e.x,e.last.y-e.y,dt*22,r);
      continue;
    }
    if(!sees) {
      const seed=e.roam??Math.floor(e.x/48);
      move(e,Math.sin(r.elapsed*0.55+seed),Math.cos(r.elapsed*0.55+seed),dt*9,r);
      continue;
    }
    if(d>11) move(e,a.x-e.x,a.y-e.y,dt*(e.brute?17:e.fast?47:24),r);
    else if(!a.hurt && !r.sandbox) {
      if(car && car.condition>0) car.condition=Math.max(0,car.condition-3);
      else if(a===p && r.kit.shield>0){r.kit.shield--;sound(r,70);}
      else { a.hp=Math.max(0,a.hp-(e.brute?16:9)); if(a===p){ r.task=null; r.needs.infection=Math.min(100,r.needs.infection+5); } }
      a.hurt=1;
      if(!a.hp && a===b) { r.message="Companion down! Return to base."; r.noteUntil=r.elapsed+4; }
    }
  }
}

type Stock=keyof ResourceMap;
const emptyBag=():ResourceMap=>({food:0,medicine:0,materials:0,ammo:0,fuel:0});
export function emptyWorld() {
  const cars=[{x:1130,y:1210},...sites.filter(s=>s.id!==100 && (s.kind==="Garage" || s.id%9===0)).map(s=>({x:s.x-35,y:s.y+119}))];
  for(const car of cars) if(blocked(car)){
    const s=localSite(car);
    car.x=s.x;car.y=s.y+76;
  }
  return {
    cars:cars.map((pt,i)=>({...pt,fuel:i===0?70:25+i%4*12,condition:i%3===1?58:100,angle:0,cargo:emptyBag()})),
    discovered:[] as number[], doors:[] as number[], emptied:[] as number[], posts:[] as number[],
    drops:[] as (Point & {key:Stock;count:number})[], allies:[] as number[], rescued:[] as number[],
    layout:2, visits:0, reputation:0, minutes:0,
  };
}
export type WorldSave=Pick<Run,"world"|"enemies"|"searched">;
export function restoreWorld(r:Run, previous?:WorldSave) {
  if(!previous) return;
  const copy=structuredClone(previous);
  r.enemies=copy.enemies.map(outsideHaven); r.searched=copy.searched; r.world=copy.world;
  migrateLayout(r);
  for(const e of r.enemies){delete e.last; delete e.alert;}
}
export function keepWorld(r:Run):WorldSave {
  return structuredClone({world:r.world,enemies:r.enemies,searched:r.searched});
}
export function localSite(p:Point) {
  return sites[Math.max(0,Math.min(99,Math.floor(p.x/240)+10*Math.floor(p.y/240)))];
}
export function within(p:Point,s:Site) {
  return Math.abs(p.x-s.x)<38 && Math.abs(p.y-s.y)<25;
}
export function fixtures(s:Site) {
  const names:Record<string,string[]> = {
    House:["Fridge","Dresser","Bed"], Cabin:["Pantry","Dresser","Bed"], Lodgehouse:["Fridge","Desk","Bed"],
    Clinic:["Medical cabinet","Supply cart","Cot"], Pharmacy:["Medicine","Desk","Counter"],
    Garage:["Toolbox","Fuel drum","Workbench"], Market:["Fridge","Shelf","Checkout"],
    Factory:["Parts bin","Locker","Press"], Barn:["Seed bin","Tools","Bales"], Farm:["Pantry","Tools","Bales"],
    Diner:["Fridge","Pantry","Counter"], Waterworks:["Locker","Tools","Pump"]
  };
  const list=names[s.kind]??["Locker","Toolbox","Desk"];
  return list.map((name,i)=>({name,id:s.id*3+i,x:s.x+(i===1?25:-24),y:s.y+(i===2?12:-13),
    key: (i===0?s.loot:name==="Fuel drum"?"fuel":name==="Pantry"?"food":i===1?"materials":name==="Cot"?"medicine":"food") as Stock}));
}
function solid(p:Point,r?:Run) {
  if(!r) return blocked(p);
  const s=localSite(p),dx=Math.abs(p.x-s.x),dy=Math.abs(p.y-s.y);
  if(dx<42 && dy<28) {
    if(r.car!==-1 && distance(p,r.player)<8) return true;
    if(!r.world.doors.includes(s.id)) return true;
    if(dx>33 || (dy>20 && dx>9)) return true;
    if(["House","Cabin","Lodgehouse"].includes(s.kind) && p.x<s.x-15 && Math.abs(p.y-s.y)<3) return true;
    if(p.x>s.x+19 && p.y>s.y+9 && p.y<s.y+18) return true;
    return fixtures(s).some(f=>Math.abs(p.x-f.x)<10 && Math.abs(p.y-f.y)<8);
  }
  return blocked(p);
}
function clearPath(a:Point,b:Point,r:Run) {
  const count=Math.ceil(distance(a,b)/5);
  for(let i=1;i<count;i++) if(solid({x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count},r)) return false;
  return true;
}
export function loadWeight(r:Run) { return Object.values(r.bag).reduce((sum,v)=>sum+v,0); }
export function capacity(r:Run){ return (r.buddy && r.buddy.hp>0?64:36)+r.kit.bag; }
export function say(r:Run,text:string) {r.message=text;r.noteUntil=r.elapsed+2.6;}
function sound(r:Run,radius:number){r.noise={x:r.player.x,y:r.player.y,until:r.elapsed+0.6,radius};}
function onRoad(p:Point){
  return terrainRoutes.some(line=>{
    const v=line[0].y!==line[1].y && line[1].y-line[0].y===15;
    const a=line[Math.round((v?p.y-line[0].y:p.x-line[0].x)/15)];
    return a && distance(a,p)<19;
  });
}
export function parked(r:Run) {
  return r.car>=0?r.car:r.world.cars.findIndex(c=>distance(r.player,c)<23);
}
export function context(r:Run) {
  if(r.inBase) return null;
  const p=r.player,s=localSite(p);
  if(r.car>=0) return {label:"Park",index:r.car};
  const drop=r.world.drops.findIndex(d=>distance(d,p)<12);
  if(drop>=0) return {label:"Pick up",index:drop};
  const car=parked(r);
  if(car>=0) return {label:"Drive",index:car};
  if(r.task) return {label:"Cancel search",index:0};
  const open=r.world.doors.includes(s.id);
  if(within(p,s) && open){
    const f=fixtures(s).filter(f=>f.name!=="Bed" && f.name!=="Cot" && !r.world.emptied.includes(f.id)).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    const bed=fixtures(s).find(a=>a.name==="Bed"||a.name==="Cot");
    if(bed && distance(bed,p)<15) return {label:"Rest",index:bed.id};
    if(f && distance(f,p)<20) return {label:"Search "+f.name,index:f.id};
  }
  if(Math.abs(p.x-s.x)<12 && Math.abs(Math.abs(p.y-s.y)-25)<11) {
    if(open && within(p,s)) return null;
    return {label:open?"Close doors":"Open doors",index:s.id};
  }
  return null;
}
function perform(r:Run,action:{label:string;index:number}) {
  const {index:i,label}=action, w=r.world;
  if(label==="Drive" || label==="Park"){
    r.car=r.car>=0?-1:i;
    r.crouch=false;
    if(r.car<0 && r.buddy) Object.assign(r.buddy,{x:r.player.x,y:r.player.y});
    if(r.car>=0) { Object.assign(r.player,{x:w.cars[i].x,y:w.cars[i].y}); say(r,"Drive with movement controls"); }
    return;
  }
  if(label==="Pick up"){
    const d=w.drops[i],amount=Math.min(d.count,Math.max(0,capacity(r)-loadWeight(r)));
    if(!amount) return say(r,"Pack full");
    r.bag[d.key]+=amount; d.count-=amount;
    if(!d.count) w.drops.splice(i,1);
    return;
  }
  if(label==="Rest") {
    if(r.enemies.some(e=>e.hp && distance(e,r.player)<70)) return say(r,"Unsafe to rest");
    r.task={id:-1,time:5,duration:5,origin:{x:r.player.x,y:r.player.y}};return;
  }
  if(label==="Cancel search"){r.task=null;return;}
  if(label.startsWith("Search")){
    const duration=r.crouch?2.6:1.2;
    r.task={id:i,time:duration,duration,origin:{x:r.player.x,y:r.player.y}};
    sound(r,r.crouch?24:112);
    return;
  }
  if(w.doors.includes(i)) {
    if([r.player,r.buddy,...r.enemies.filter(e=>e.hp)].some(a=>a && Math.abs(a.x-sites[i].x)<42 && Math.abs(a.y-sites[i].y)<28)) return say(r,"Doorway occupied");
    w.doors=w.doors.filter(id=>id!==i);
  } else w.doors.push(i);
  sound(r,84);
}
export function claim(r:Run){
  const s=localSite(r.player);
  if(r.inBase || !within(r.player,s) || r.world.posts.includes(s.id)) return say(r,"Enter an unclaimed building");
  if(r.enemies.some(e=>e.hp && distance(e,s)<90)) return say(r,"Clear nearby threats first");
  if(r.bag.materials<5) return say(r,"Requires 5 packed materials");
  r.bag.materials-=5;
  r.world.posts.push(s.id);
  say(r,s.kind+" secured. Supplies sent hourly.");
}
export function packAction(r:Run,cmd:string,key:Stock) {
  const vehicle=r.world.cars[parked(r)];
  if(cmd==="take" && vehicle && vehicle.cargo[key] && loadWeight(r)<capacity(r)) {
    vehicle.cargo[key]--;r.bag[key]++;return;
  }
  if(!r.bag[key]) return;
  if(cmd==="drop" && !r.inBase) r.world.drops.push({x:r.player.x,y:r.player.y,key,count:1});
  else if(cmd==="store" && vehicle && Object.values(vehicle.cargo).reduce((a,b)=>a+b,0)<80) vehicle.cargo[key]++;
  else if(cmd==="use" && key==="food") {
    r.needs.hunger=Math.max(0,r.needs.hunger-35);r.needs.thirst=Math.max(0,r.needs.thirst-20);
    r.player.stamina=Math.min(100,r.player.stamina+15);
  } else if(cmd==="use" && key==="medicine"){
    r.player.hp=Math.min(100,r.player.hp+24);r.needs.infection=Math.max(0,r.needs.infection-30);
  } else if(cmd==="use" && vehicle && key==="fuel" && vehicle.fuel<100) vehicle.fuel=Math.min(100,vehicle.fuel+20);
  else if(cmd==="use" && vehicle && key==="materials" && vehicle.condition<100) vehicle.condition=Math.min(100,vehicle.condition+15);
  else return;
  r.bag[key]--;
}
function advance(r:Run,dt:number) {
  const p=r.player,s=localSite(p),w=r.world;
  if(r.moving && !r.crouch && (!r.noise || r.noise.until<r.elapsed)) sound(r,22);
  if(!w.discovered.includes(s.id) && distance(s,p)<145) w.discovered.push(s.id);
  const n=r.needs;
  n.hunger=Math.min(100,n.hunger+dt*0.095);
  n.thirst=Math.min(100,n.thirst+dt*0.15);
  n.fatigue=Math.min(100,n.fatigue+dt*(r.moving?0.12:0.04));
  if(n.infection>0) n.infection=Math.min(100,n.infection+dt*0.04);
  if(n.hunger>=100||n.thirst>=100||n.infection>=100) p.hp=Math.max(0,p.hp-dt*0.45);
  if(r.task) {
    const task=r.task;
    task.time-=dt;
    if(distance(p,task.origin)>3) {r.task=null;say(r,"Search interrupted");}
    else if(task.time<=0) {
      if(task.id<0){r.task=null;r.needs.fatigue=0;r.player.stamina=100;say(r,"Rested");return;}
      const f=fixtures(s)[task.id%3];
      r.task=null;
      const qty=f.key==="materials"?6:3;
      if(loadWeight(r)+qty>capacity(r)) return say(r,"Pack full");
      w.emptied.push(task.id);r.bag[f.key]+=qty;say(r,"+"+qty+" "+f.key);
    }
  }
}

export function maintain(r:Run,job:"repair"|"cell"|"shield"|"pack") {
  const k=r.kit;
  if(job==="cell"){
    const total=k.spares+r.bag.ammo;
    const n=Math.min(8-k.cells,total);
    const fromPack=Math.max(0,n-k.spares);
    r.bag.ammo-=fromPack;
    k.spares-=n-fromPack;
    k.cells+=n;
    return;
  }
  const cost=job==="pack"?6:job==="shield"?4:2;
  if(r.bag.materials<cost) return say(r,"Need "+cost+" materials");
  if(job==="pack" && !k.bag) k.bag=18;
  else if(job==="repair" && k.integrity[r.weapon]<100) k.integrity[r.weapon]=100;
  else if(job==="shield" && k.shield<3) k.shield=3;
  else return;
  r.bag.materials-=cost;
}

export function nextStoryChapter(chapter:number,trip:Run,prior?:WorldSave) {
  if(chapter===0 && trip.searched.includes(55)) return 1;
  if(chapter!==1 || !trip.bag.medicine) return chapter;
  const supply=trip.searched.some(id=>sites[id]?.loot==="medicine" && !prior?.searched.includes(id));
  const cabinet=trip.world.emptied.some(id=>!prior?.world.emptied.includes(id) && sites[Math.floor(id/3)]?.loot==="medicine");
  return supply || cabinet ? 2 : chapter;
}

function migrateLayout(r:Run){
  if(r.world.layout===2) return;
  r.world.layout=2;
  function adjust(p:Point) {
    const s=localSite(p),old=legacy[s.id];
    if(Math.abs(p.x-old.x)<38 && Math.abs(p.y-old.y)<25 && r.world.doors.includes(s.id)){
      p.x+=s.x-old.x;p.y+=s.y-old.y;
    }
    if(solid(p,r)) {p.x=s.x;p.y=s.y+36;}
  }
  if(!r.inBase) {adjust(r.player); if(r.buddy) adjust(r.buddy);}
  for(const a of [...r.enemies,...r.world.cars,...r.world.drops]) adjust(a);
  if(r.car>=0 && r.world.cars[r.car]) Object.assign(r.world.cars[r.car],{x:r.player.x,y:r.player.y});
  const id=legacy.findIndex(pt=>r.pin && distance(pt,r.pin)<2);
  if(id>=0) r.pin={x:sites[id].x,y:sites[id].y};
}


// Keep the same enemies through travel and autosaves. Local encounters stay
// under the normal simulation until the player leaves the area.
export function march(enemies:Enemy[],minutes:number,posts:number[],player?:Point){
  const day=Math.floor(minutes/1440),clock=minutes%1440;
  if(day<1 || clock<480 || clock>=1320) return enemies.filter(e=>!e.swarm);
  const group=enemies.filter(e=>e.swarm?.day===day);
  const wild=sites.filter(s=>distance(s,home)>800 && !posts.includes(s.id));
  if(!wild.length)return enemies.filter(e=>!e.swarm);
  const dest=wild.find(s=>s.id===group[0]?.swarm?.target)??wild[(day*17)%wild.length];
  const target=dest.id;
  const angle=Math.atan2(home.y-dest.y,home.x-dest.x);
  const radius=72+(1320-clock)*0.55;
  const members=group.length?group:Array.from({length:Math.min(10,4+day)},(_,index):Enemy=>({
    x:0,y:0,hit:0,hp:2,fast:index%4===3,swarm:{day,target,index}
  }));
  const moved=members.map(e=>{
    if(!e.hp || (player && group.length && distance(e,player)<170)) return e;
    const i=e.swarm!.index;
    for(let n=0;n<48;n++){
      const a=angle+(n%2?-1:1)*n*0.065;
      const along=radius+Math.floor(i/3)*14, across=(i%3-1)*16;
      const pos={x:dest.x+along*Math.cos(a)-across*Math.sin(a),y:dest.y+along*Math.sin(a)+across*Math.cos(a)};
      if(!blocked(pos) && !havenSafe(pos) && (!player || distance(pos,player)>110)) return {...e,...pos};
    }
    return group.length?e:{...e,x:dest.x,y:dest.y+60};
  });
  return [...enemies.filter(e=>!e.swarm),...moved];
}
