import type {Survivor} from "./types";
import type {Enemy,Point} from "./field";

type Sprite=readonly [string,number,number,number,number];
const grid=(pack:string)=>(x:number,y:number,w=1,h=1):Sprite=>[pack,x*17,y*17,w*17-1,h*17-1];
const city=grid("city"),town=grid("town"),rpg=grid("rpg"),crew=grid("characters");
export const registry={
 roofRust:city(1,1),roofSlate:city(9,1),roofTin:city(17,1),roofSand:city(25,1),
 brick:city(2,5),concrete:city(6,5),sandstone:city(10,5),pier:city(4,5),
 glass:city(14,7),shattered:city(30,19),shop:city(20,6),shutter:city(21,9),
 window:city(27,16),steelWindow:city(27,19),door:city(28,15,1,2),steelDoor:city(28,18,1,2),
 canopy:city(24,9,1,2),orangeCanopy:city(28,9,1,2),
 hydrant:city(15,14),trash:city(16,13),tires:city(14,14),mail:city(12,16),debris:city(13,13),
 fence:city(21,14),brokenFence:city(22,15),crate:city(14,16),bin:city(12,15),bench:city(17,15,2,1),
 produce:city(10,18),cone:city(14,18),lamp:city(8,16,1,3),barrier:city(24,6),
 paving:city(1,19),cracks:city(1,21),drive:city(7,19),asphalt:city(9,19),parking:city(13,24),
 lane:city(13,19),crosswalk:city(10,22),intersection:city(12,19),grass:city(0,24),gravel:city(2,24),
 earth:city(4,24),water:city(26,5),weed:rpg(22,11),waste:city(17,26),
 cedar:city(31,10,1,2),fir:city(33,10,1,2),autumn:city(32,10,1,2),shrub:city(33,13),
 sedan:city(31,16,3,2),wreck:city(31,20,3,2),taxi:city(31,24,3,2),
 blueRoof:town(0,4,3,2),redRoof:town(4,4,3,2),timber:town(1,6),plaster:town(5,6),
 townDoor:town(1,7),pine:town(4,0,1,2),flowers:rpg(25,11),sign:town(11,7),well:town(8,7,1,2),
 crateGold:rpg(49,21),crateEmpty:rpg(49,22),floor:rpg(39,13),brokenFloor:rpg(39,19),
 wood:rpg(8,3),stone:rpg(8,2),bed:rpg(17,2,1,2),cot:rpg(14,2,1,2),
 desk:rpg(24,4),locker:rpg(30,1),books:rpg(45,12,1,3),shelf:rpg(45,13),
 cabinet:rpg(28,0),fridge:rpg(32,2),barrel:rpg(23,0),sack:rpg(25,2),stool:rpg(19,2),
 counter:rpg(25,0),pot:rpg(50,16),rubble:rpg(54,21),fire:rpg(14,8),
 deadTree:rpg(27,9,1,3),fruitTree:rpg(23,10,1,2),bush:rpg(21,9),rug:rpg(11,11), clock:rpg(26,8), wheel:rpg(41,18,2,2), crates:city(14,15),
 food:rpg(56,16),medicine:rpg(54,12),materials:rpg(54,19),fuel:city(34,3),ammo:city(13,16),
 mason:crew(0,6),ivy:crew(0,9),carter:crew(0,8),elena:crew(1,5),
 ranger:crew(1,6),scout:crew(0,7),elder:crew(0,5),mariner:crew(1,9),traveler:crew(1,7),engineer:crew(1,8)
};
export type Art=keyof typeof registry;
const images=new Map<string,HTMLImageElement>();
let started=false,loaded=false;
export function ready(){
 if(!started && typeof Image!=="undefined"){
  started=true;
  const packs=["city","rpg","town","characters",...Array.from({length:6},(_,i)=>"walker"+(i+1))];
  Promise.all(packs.map(pack=>{
    const im=new Image(); images.set(pack,im); im.src="/art/"+pack+".png";
    return im.decode();
  })).then(()=>{loaded=true}).catch(()=>{console.warn("Art unavailable. Using local fallback sprites.")});
 }
 return loaded;
}
type C=CanvasRenderingContext2D;
export function tile(c:C,key:Art,x:number,y:number,w=16,h=16){
 const [source,u,v,sw,sh]=registry[key];
 const image=images.get(source)!;
 if(sw===16 && sh===16){ c.drawImage(image,u,v,16,16,Math.round(x),Math.round(y),w,h);return; }
 const cols=(sw+1)/17,rows=(sh+1)/17;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x0=Math.round(x+i*w/cols),y0=Math.round(y+j*h/rows);
   c.drawImage(image,u+i*17,v+j*17,16,16,x0,y0,Math.round(x+(i+1)*w/cols)-x0,Math.round(y+(j+1)*h/rows)-y0);
 }
}
export function outfit(s:Survivor):Art{
 const people:Art[]=["ranger","scout","elder","mariner","traveler","engineer"];
 const seed=[...s.id].reduce((a,b)=>a*31+b.charCodeAt(0)>>>0,0);
 return (["mason","ivy","elena","carter"] as string[]).includes(s.id)?s.id as Art:people[seed%people.length];
}
export function citizen(c:C,s:Survivor,x:number,y:number,step:number){
 tile(c,outfit(s),x-8,y-16+step,16,16);
}
export function infected(c:C,e:Enemy,p:Point,time:number){
 const dx=p.x-e.x,dy=p.y-e.y;
 const row=Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?0:2;
 const frame=[0,1,2,1][Math.floor(time*(e.fast?9:5))%4];
 const n=e.brute?4:e.swarm?6:e.fast?2:e.roam===undefined?1:Math.round(Math.abs(e.roam))%2?3:5;
 const h=e.brute?26:18,w=e.brute?23:16;
 c.drawImage(images.get("walker"+n)!,[0,46,92][frame],row*36,frame?32:33,36,Math.round(e.x-w/2),Math.round(e.y-h),w,h);
}
