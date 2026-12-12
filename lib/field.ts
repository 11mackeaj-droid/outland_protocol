import type { ResourceMap, Survivor } from "./types";

export type Point = { x: number; y: number };
export type Site = Point & { id: number; kind: string; loot: keyof ResourceMap };
export type Actor = Point & { id: string; hp: number; stamina: number; cooldown: number; hurt: number };
export type Enemy = Point & { hp: number; fast: boolean; hit: number };
export const size = 2400;
export const home = { x: 1200, y: 1200 };
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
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
function actor(s: Survivor, offset:number):Actor {
  return {id:s.id,x:gate.x+offset,y:gate.y,hp:s.health,stamina:s.stamina,cooldown:0,hurt:0};
}
export function newRun(leader:Survivor, companion?:Survivor) {
  const enemies:Enemy[] = sites.slice(0,100).flatMap(s=>[0,1].map(n=>({
    x:s.x+(n?0:52),y:s.y+(n?89:58),fast:n===1 && s.id%3===0,hp:2,hit:0,
  })));
  enemies.push({x:1290,y:1210,hp:2,fast:false,hit:0});
  return {
    player:actor(leader,0), buddy:companion?actor(companion,-15):null, enemies,
    bag:{food:0,materials:0,medicine:0,fuel:0,ammo:0} as ResourceMap,
    searched:[] as number[], departed:false, kills:0, elapsed:0, message:"Find gold crates. Return to the lodge.", noteUntil:4,
  };
}
export type Run = ReturnType<typeof newRun>;
export function nearby(r:Run) {
  if(distance(r.player,gate)<30) return "home";
  return sites.find(s=>s.id!==100 && !r.searched.includes(s.id) && distance(r.player,chest(s))<26);
}
export function interact(r:Run) {
  const target=nearby(r);
  if(target==="home") return true;
  if(target) {
    const count=target.loot==="food" || target.loot==="materials" ? 10 : 4;
    r.bag[target.loot]+=count;
    r.searched.push(target.id);
    r.message="+"+count+" "+target.loot+" packed";
    r.noteUntil=r.elapsed+2;
  }
  return false;
}
export type Controls={x:number;y:number;sprint:boolean;attack:boolean};
export function step(r:Run, input:Controls, dt:number) {
  const p=r.player,b=r.buddy;
  r.elapsed+=dt;
  const sprint=input.sprint && p.stamina>1 && !!(input.x||input.y);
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
    if(!r.departed || a.cooldown || a.stamina<6 || (a===p && !input.attack)) continue;
    const target=r.enemies.find(e=>e.hp>0 && distance(a,e)<27);
    if(!target && a!==p) continue;
    a.cooldown=a===p?0.38:0.85;
    a.stamina-=6;
    if(target) {
      target.hp--;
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
    if(d> (sprint?130:96)) continue;
    if(d>11) move(e,a.x-e.x,a.y-e.y,dt*(e.fast?47:24));
    else if(!a.hurt) {
      a.hp=Math.max(0,a.hp-9);
      a.hurt=1;
      if(!a.hp && a===b) { r.message="Companion down! Return to base."; r.noteUntil=r.elapsed+4; }
    }
  }
}
