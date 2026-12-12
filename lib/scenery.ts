import {tile, infected, type Art} from "./sprites";
import {sites,trees,within,fixtures,chest,landmarks,yards,regionIndex,type Site,type Run,type Point} from "./field";
type C=CanvasRenderingContext2D;
type Layer=(y:number,draw:()=>void)=>void;
const homes=["Cabin","House","Farm","Barn","Lodgehouse","Lodge"];
const shops=["Clinic","Market","Diner","Pharmacy"];
const styles:Record<string,[Art,Art,Art]>={
 House:["plaster","blueRoof","window"], Cabin:["timber","redRoof","window"],
 Lodgehouse:["brick","redRoof","window"],Lodge:["brick","redRoof","steelWindow"],
 Farm:["sandstone","redRoof","window"],Barn:["brick","blueRoof","shutter"],
 Garage:["concrete","roofSand","shutter"],Depot:["brick","roofSlate","shutter"],
 Quarry:["sandstone","roofRust","steelWindow"],Factory:["concrete","roofRust","glass"],
 Market:["brick","roofSand","shop"],Clinic:["plaster","roofTin","glass"],
 Diner:["sandstone","roofRust","shop"],Pharmacy:["concrete","roofSlate","glass"],
 Station:["brick","roofSlate","steelWindow"],Waterworks:["concrete","roofTin","glass"]
};
export function facade(c:C,s:Site,open=false,time=0){
 const [wall,roof,window]=styles[s.kind]??styles.House;
 const {x,y,id}=s,home=homes.includes(s.kind),store=shops.includes(s.kind);
 const tall=["Factory","Station","Lodgehouse","Lodge","Clinic"].includes(s.kind)||id%7===4;
 const top=y-(tall?23:7);
 const left=x-40;
 for(let j=0;j<(tall?3:2);j++)for(let i=0;i<5;i++){
   const dx=left+i*16,dy=y+9-16*j;
   tile(c,wall,dx,dy);
   if(j===2 && i%2===1)tile(c,"steelWindow",dx,dy);
   if(!j && i!==2){
     const panel=(i===0||i===4)&&!store&&window!=="shutter";
     if(!panel){
       if(window==="shutter"||window==="shop"||window==="glass")tile(c,window,dx,dy-16);
       tile(c,id%5===1 && i===1?"shattered":window,dx,dy);
     }
   }
 }
 if(home){
   tile(c,id%4===1?"blueRoof":roof,left-2,top-32,84,33);
   if(s.kind==="Lodge"||id%3===0)tile(c,"blueRoof",x-15,top-18,30,22);
 }else{
   for(let j=0;j<2;j++)for(let i=0;i<5;i++) tile(c,roof,left+i*16,top-32+j*16);
   for(let i=0;i<5;i++)tile(c,"pier",left+i*16,top-2,16,5);
   if(s.kind==="Factory"||s.kind==="Waterworks"||s.kind==="Depot"){
     for(let i=0;i<2+id%2;i++)tile(c,"barrel",x-34+i*15,top-43,14,24);
   }else if(id%3!==0)tile(c,"locker",x+14,top-27);
   if(store) for(let i=0;i<5;i++)tile(c,s.kind==="Pharmacy"||s.kind==="Market"?"canopy":"orangeCanopy",left+i*16,y-13,16,16);
 }
 if(id===31||id===96){
   c.save();c.translate(x-22,top-24);c.rotate(time*0.5);tile(c,"wheel",-14,-14,28,28);c.restore();
 }else if(id===38)tile(c,"clock",x-10,top-36,20,26);
 else if(id===62)tile(c,"fruitTree",x-39,y-16,20,40);
 else if(id===55)tile(c,"lamp",x-36,top-46,16,48);
 else if(landmarks[id])tile(c,"sign",x-38,y+4,15,19);
 if(open)tile(c,"townDoor",x-8,y+3,16,22);
 else tile(c,home?"door":"steelDoor",x-8,y+2,16,23);
 if(id%4===1)tile(c,"brokenFence",x-24,y+8);
 if(s.kind==="Diner"||s.kind==="Market")tile(c,"produce",left,y+10);
 if(s.kind==="Clinic"||s.kind==="Pharmacy")tile(c,"medicine",x-8,y-14);
 if(s.kind==="Station")tile(c,"lamp",x+21,y-25,16,48);
 if(s.kind==="Garage")tile(c,"tires",left+1,y+9);
 if(id%2===0)tile(c,"shrub",x+23,y+12);
}
const objects:Record<string,Art>={
 Fridge:"fridge",Pantry:"locker",Dresser:"cabinet",Bed:"bed",Cot:"cot",Desk:"desk",
 "Medical cabinet":"fridge","Supply cart":"counter",Medicine:"cabinet",Counter:"counter",
 Toolbox:"crate", "Fuel drum":"barrel", Workbench:"desk",Shelf:"books",Checkout:"counter",
 "Parts bin":"bin",Locker:"locker",Press:"shutter","Seed bin":"produce",Tools:"crate",Bales:"sack",Pump:"barrel"
};
function interior(c:C,s:Site,r:Run,layer:Layer){
 const {x,y}=s,residential=homes.includes(s.kind);
 for(let i=0;i<5;i++){
   for(let j=0;j<4;j++)tile(c,residential?"floor":s.id%2?"drive":"paving",x-40+i*16,y-26+j*13,16,13);
   if(i!==2)tile(c,residential?"timber":"concrete",x-40+i*16,y-40,16,16);
   if(i!==2)layer(y+25,()=>tile(c,residential?"timber":"brick",x-40+i*16,y+20,16,7));
 }
 if(residential){
   tile(c,"rug",x-9,y-9,18,18);
   layer(y,()=>tile(c,"timber",x-39,y-12,24,15));
 }
 for(const side of [-1,1])for(let j=0;j<4;j++)tile(c,"pier",x+(side<0?-40:34),y-26+13*j,6,13);
 if(s.kind==="Diner")tile(c,"pot",x-21,y-37);
 if(s.kind==="Clinic"||s.kind==="Pharmacy")tile(c,"medicine",x+16,y-39);
 if(s.kind==="Garage"||s.kind==="Factory")tile(c,"tires",x-17,y-40);
 layer(y+14,()=>tile(c,s.id%3===0?"brokenFence":residential?"stool":"desk",x+19,y+1));
 for(const f of fixtures(s)){
   const used=r.world.emptied.includes(f.id),key=objects[f.name]??"crate";
   const h=key==="books"||key==="fridge"?25:key==="bed"||key==="cot"?20:16;
   layer(f.y+3,()=>{
     c.save();if(used)c.globalAlpha=0.6;
     tile(c,key,f.x-8,f.y+7-h,16,h);
     if(!used)tile(c,"crateGold",f.x-4,f.y-h-1,9,9);
     c.restore();
   });
 }
}
export function scenery(c:C,r:Run,visible:(p:Point)=>boolean,figure:(p:Run["player"])=>void,label:(x:number,y:number,name:string)=>void){
 const stack:{y:number;draw:()=>void}[]=[];
 const layer:Layer=(y,draw)=>stack.push({y,draw});
 const shadow=(x:number,y:number,w:number,h:number)=>{
   c.fillStyle="#17182b55";c.fillRect(Math.round(x),Math.round(y),w,h);
 };
 const p=r.player;
 for(const s of sites){
   if(!visible(s))continue;
   const {x,y,id}=s,home=homes.includes(s.kind),open=r.world.doors.includes(id);
   const inside=open && (within(p,s)|| (Math.abs(p.x-x)<10 && Math.abs(p.y-y)<29));
   const spent=r.searched.includes(id);
   const name=r.world.posts.includes(id)?"OUTPOST":landmarks[id]??s.kind.toUpperCase();
   if(!home){
     for(let i=-3;i<3;i++)for(let j=0;j<4;j++){
       const dx=x+i*16,dy=y+22+j*16;
       tile(c,j===0||j===3?"paving":"asphalt",dx,dy);
       if(j===2&&i===-2)tile(c,"parking",dx,dy);
       if(j===1 && i===-3)tile(c,"cracks",dx,dy);
     }
   }else{
     for(let j=0;j<3;j++)tile(c,j===1?"cracks":"drive",x-8,y+23+j*16);
     if(s.kind==="Farm"||s.kind==="Barn")for(let i=-3;i<3;i++)for(let j=0;j<2;j++){
       tile(c,"earth",x+i*16,y+69+j*16);
       tile(c,"produce",x+i*16,y+66+j*16);
     }
   }
   for(const o of yards[id]){
     const w=o.kind==="wreck"?34:o.kind==="bench"?19:16,h=o.kind==="lamp"?42:o.kind==="wreck"?23:16;
     shadow(o.x-w/2,o.y-2,w,5);
     layer(o.y,()=>tile(c,o.kind,o.x-w/2,o.y-h+4,w,h));
   }
   if(inside)interior(c,s,r,layer);
   else{
     shadow(x-40,y-23,84,53);
     layer(y+25,()=>{
       c.save();
       if(Math.abs(p.x-x)<45 && p.y<y && p.y>y-64)c.globalAlpha=0.55;
       facade(c,s,open,r.elapsed);
       c.restore();
       label(x,y-14,name);
     });
   }
   if(id===100){
     for(const dx of [-52,52])for(let i=0;i<5;i++)tile(c,"fence",x+dx-6,y-34+i*16,12,16);
   }else{
     const a=chest(s);
     layer(a.y,()=>tile(c,spent?"crateEmpty":"crateGold",a.x-9,a.y-14,18,18));
   }
 }
 for(const t of trees){
   if(!visible(t))continue;
   const zone=regionIndex(t.x,t.y),n=(t.x+t.y)%5;
   const tree:Art=zone===2||zone===5?"deadTree":zone===3?"fruitTree":n===0?"autumn":n===1?"pine":n===2?"fir":"cedar";
   const height=tree==="deadTree"||tree==="fruitTree"?38:32;
   shadow(t.x-7,t.y-1,16,6);
   layer(t.y,()=>tile(c,tree,t.x-9,t.y-height+3,18,height));
 }
 for(const drop of r.world.drops)if(visible(drop))layer(drop.y,()=>tile(c,drop.key,drop.x-6,drop.y-10,12,12));
 r.world.cars.forEach((a,i)=>{
   if(!visible(a))return;
   shadow(a.x-13,a.y,28,7);
   layer(a.y+4,()=>{
     c.save();c.translate(Math.round(a.x),Math.round(a.y));if(Math.cos(a.angle)<0)c.scale(-1,1);
     tile(c,a.condition<50?"wreck":i%2?"taxi":"sedan",-18,-18,36,24);c.restore();
   });
 });
 for(const e of r.enemies)if(e.hp && visible(e)){
   shadow(e.x-6,e.y-1,12,4);
   layer(e.y,()=>{
     c.save();if(e.hit)c.filter="brightness(2)";else if(e.swarm)c.filter="sepia(1) saturate(4)";
     infected(c,e,p,r.elapsed);
     c.restore();
     if(e.brute){c.fillStyle="#ea705d";c.fillRect(e.x-7,e.y-28,e.hp*3,2);}
   });
 }
 if(r.car<0)for(const a of [r.buddy,p])if(a&&a.hp)layer(a.y,()=>figure(a));
 stack.sort((a,b)=>a.y-b.y).forEach(item=>item.draw());
}
