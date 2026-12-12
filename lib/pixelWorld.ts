import {ready,citizen,tile} from "./sprites";
import {look} from "./look";
import type { Slot, Survivor } from "./types";

import { bounds, plots } from "./field";
export { plots };

const ink = "#30263a", timber = "#8d503b", sand = "#efbd79", gold = "#ffe797";
const roofs: Record<string, string> = {
  "Command Center": "#c04d35", Workshop: "#a06038", Infirmary: "#df6a62",
  "Sleeping Quarters": "#6e64a0", "Radio Room": "#417994", Greenhouse: "#4ba69c",
  Generator: "#c98331", "Recycling Plant": "#55885c", Storage: "#866054",
};

export function paintWorld(ctx: CanvasRenderingContext2D, slots: Slot[], people: Survivor[],
  hour: number, wall: number, frame: number, regional = false, visitor?:{x:number;y:number;draw:()=>void}) {
  const library=ready();
  ctx.imageSmoothingEnabled=false;
  let seed = 8723;
  const rand = (max: number) => {
    seed = seed * 16807 % 2147483647;
    return Math.floor(seed / 2147483647 * max);
  };
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function block(x: number, y: number, w: number, h: number, color: string) {
    box(x,y,w,h,ink);
    box(x+1,y+1,w-2,h-2,color);
  }
  function tree(x: number, y: number) {
    if(library){tile(ctx,x%3?"pine":"cedar",x-8,y-29,16,32);return;}
    box(x-8,y-2,17,4,"#43613e");
    block(x-2,y-10,5,11,timber);
    for (let t=0;t<3;t++) {
      const r = 10-t*2;
      for (let i=0;i<r;i+=2) {
        const top = y-6-t*6-i;
        box(x-r+i,top,2*(r-i)+1,3,"#183d39");
        box(x-r+i+1,top,2*(r-i)-1,2,["#236048","#338153","#509b50"][t]);
        box(x-r+i+1,top,Math.min(4,r-i),1,t===2?"#afd45e":"#74af4a");
      }
    }
    box(x-1,y-25,3,3,"#779f43");
  }
  function path(x:number,y:number,w:number,h:number) {
    box(x-2,y-2,w+4,h+4,"#b29954");
    box(x,y,w,h,"#e2b76a");
    for (let i=0;i<w*h/28;i++) box(x+rand(w),y+rand(h),2,1,i%2?sand:"#c89456");
  }
  function flame(x:number,y:number) {
    if(library){tile(ctx,"fire",x-8,y-15+(frame%2));return;}
    const rise = frame%3;
    box(x-6,y,13,3,ink);
    box(x-5,y-1,11,2,timber);
    box(x-4,y-6,9,6,"#e75224");
    box(x-2,y-9-rise,5,9+rise,"#ff9d29");
    box(x,y-6,2,6,gold);
    box(x+rise,y-15+rise,1,2,gold);
  }
  function person(x:number,y:number,i:number) {
    if(library){
      citizen(ctx,people[i],x,y,(frame+i)%4<2?1:0);
      return;
    }
    const style=people[i]?look(people[i]):null;
    const skin=style?.skin??"#a3bc70",coat=style?.coat??"#81344a";
    const step = (frame+i)%4 < 2 ? 1 : 0;
    box(x-5,y-1,11,2,"#36403485");
    box(x-3,y-4,3,4+step,ink);
    box(x+1,y-4,3,5-step,ink);
    block(x-4,y-9,9,7,coat);
    block(x-5,y-15+step,11,8,skin);
    box(x-4,y-16+step,9,3,ink);
    box(x-3,y-16+step,7,2,style?.hair??"#61714d");
    if(style?.style===3) box(x-7,y-14+step,15,2,gold);
    if(style?.style===1) box(x-5,y-14+step,2,8,style.hair);
    if(style?.style===2) box(x-3,y-9+step,7,2,style.hair);
    for (const dx of [-2,2]) box(x+dx,y-11+step,1,2,ink);
  }
  function facility(x:number,y:number,slot:Slot) {
    const name = slot.building?.name;
    box(x-23,y-3,48,6,"#31463577");
    if (!name) {
      const inside = slot.type==="interior";
      block(x-21,y-23,43,25,inside?"#915739":"#ad8248");
      for(let i=0;i<5;i++) box(x-20,y-22+i*4,41,3,inside?"#d49354":"#c59d58");
      for(const dx of [-22,18]) for(const dy of [-27,-5]) block(x+dx,y+dy,5,8,sand);
      if(inside) {
        for(const dx of [-21,18]) block(x+dx,y-33,4,18,timber);
        block(x-23,y-34,46,5,sand);
      }
      block(x-2,y-15,5,15,timber);
      block(x-9,y-22,19,15,gold);
      box(x-5,y-15,11,2,ink);
      box(x-1,y-19,3,10,ink);
      return;
    }
    const level=slot.building?.level??1;
    if(level>=2){
      // Raised stone foundation and a striped porch.
      block(x-24,y-5,49,10,"#787683");
      for(let j=0;j<6;j++) box(x-23+j*8,y+1,7,3,"#c2b7a0");
      block(x-12,y+3,25,4,sand);
    }
    if(level>=3){
      block(x+19,y-40,3,37,timber);
      for(let j=0;j<12;j++) box(x+21-j,y-39+Math.sin(frame/3+j/3),1,8,j%5===0?gold:"#cc5235");
      block(x-25,y-12,6,12,timber);block(x-26,y-17,8,7,gold);
    }
    if(name==="Garden") {
      block(x-22,y-28,45,30,"#8f503b");
      if(level>=2){
        block(x-24,y-33,49,5,"#639eaf");
        for(let j=0;j<5;j++) box(x-17+8*j,y-29+frame%6,1,3,"#abebfa");
      }
      for(let row=0;row<3;row++) for(let j=0;j<5;j++) {
        const a=x-17+j*8,b=y-24+row*9;
        if(library){tile(ctx,level>1?"produce":"weed",a-2,b-3,9,9);continue;}
        box(a-2,b+2,7,2,"#542f2c"); box(a,b,4,3,level>=3?"#ff5541":"#ff9a32");
        box(a-2,b-3,4,4,"#3b773d"); box(a+2,b-4,3,5,"#b3dc40");
      }
      return;
    }
    if(name==="Water Collector" || name==="Training Yard") {
      if(level>=2) {
        block(x-23,y-31,47,7,name==="Training Yard"?"#a73f2e":"#4286a4");
        for(let j=0;j<5;j++) box(x-21+j*9,y-30,5,5,sand);
      }
      if(library && name==="Water Collector"){tile(ctx,"well",x-10,y-30,20,32);for(const dx of [-23,9])tile(ctx,"barrel",x+dx,y-17,14,18);return;}
      for(const dx of [-15,0,15]) {
        block(x+dx-2,y-19,4,20,timber);
        block(x+dx-7,y-24,15,16,name==="Training Yard"?"#da5339":"#659dc3");
        block(x+dx-5,y-21,11,8,name==="Training Yard"?gold:"#9ffff1");
        if(name==="Training Yard") box(x+dx-2,y-19,5,4,"#dc4831");
      }
      return;
    }
    const tower=name==="Watchtower", h=(tower?31:21)+Math.min(level-1,2)*4, w=tower?14:21;
    const color=roofs[name]??"#576989";
    block(x-w,y-h,w*2+1,h+1,timber);
    for(let j=0;j<h-2;j+=4) box(x-w+2,y-h+j+1,w*2-3,3,"#d89454");
    block(x-5,y-14,11,15,"#603b36");
    box(x+2,y-7,2,2,gold);
    for(const dx of [-w+3,w-10]) {
      block(x+dx,y-h+5,8,9,hour>=18||hour<6?gold:"#a1e4da");
      box(x+dx+3,y-h+5,1,8,timber);
    }
    block(x+7,y-h-17,6,16,"#8a5948");
    box(x-w-3,y-h+2,2*w+7,2,ink);
    for(let j=0;j<7;j++) {
      const r=w+3-j*2;
      box(x-r,y-h-j*2,2*r+1,2,ink);
      box(x-r+1,y-h-j*2,2*r-1,2,color);
      box(x-r+1,y-h-j*2,2*r-1,1,j%2===0 ? "#552e3555" : color);
      box(x-r+2,y-h-j*2,3,1,sand);
    }
    box(x-w+13,y-h-13,2*w-25,2,sand);
    if(library){
      const industrial=name==="Workshop"||name==="Generator"||name==="Recycling Plant";
      for(let i=0;i<3;i++)tile(ctx,industrial?"concrete":name==="Infirmary"?"plaster":"brick",x-w+Math.round(i*2*w/3),y-h,Math.ceil(2*w/3),h);
      for(const dx of [-w+1,w-12])tile(ctx,hour>=18||hour<6?"window":"steelWindow",x+dx,y-h+5,11,11);
      tile(ctx,industrial?"steelDoor":"door",x-6,y-17,12,18);
      if(industrial)for(let i=0;i<3;i++)tile(ctx,"roofSlate",x-24+i*16,y-h-13,16,16);
      else tile(ctx,name==="Command Center"||name==="Infirmary"?"redRoof":"blueRoof",x-w-3,y-h-16,w*2+6,19);
      if(name==="Storage")tile(ctx,"crate",x+10,y-9,13,13);
      if(name==="Workshop")tile(ctx,"tires",x-23,y-9,14,12);
    }
    if(name==="Command Center" || name==="Radio Room") {
      box(x-6,y-h-28,2,17,ink);
      box(x-4,y-h-27,11,6,name==="Radio Room"?"#60e1ef":"#ffcf45");
      box(x+7,y-h-26+frame%2,3,5,"#ef8931");
    }
    if(name==="Greenhouse" || name==="Generator") {
      for(let i=0;i<4;i++) block(x-13+7*i,y-h-8,6,9,name==="Greenhouse"?"#b1eeee":"#6f94af");
    }
    if(name==="Workshop" || name==="Recycling Plant") {
      block(x+8,y-h-23,7,18,"#716071");
      box(x+9,y-h-25-frame%3,5,3,"#efe8d5");
    }
    if(name==="Infirmary") {
      box(x-5,y-26,11,3,"white");box(x-1,y-30,3,11,"white");
    }
    if(level>=2){
      for(const dx of [-w,w-2]) block(x+dx,y-h+3,4,h-2,"#976044");
      for(let j=0;j<6;j++) block(x-12+j*4,y-17,5,6,j%2?sand:color);
    }
    if(level>=3){
      for(const dx of [-w+4,w-8]) block(x+dx,y-h-7,6,7,gold);
      block(x-18,y-4,12,5,"#49753b");
      for(let j=0;j<3;j++) box(x-17+j*4,y-5,2,3,j===1?gold:"#f67575");
    }
    if(level>=4) for(const dx of [-24,20]) block(x+dx,y-39,5,39,"#b8ad98");
    if(level>=5) block(x-5,y-h-22,11,7,gold);
    for(let i=1;i<(slot.building?.level??1);i++) box(x-w+2+i*4,y-h+1,3,2,gold);
  }

  box(0,0,240,250,"#8cb94e");
  for(let i=0;i<1450;i++) {
    const x=rand(240),y=rand(250);
    box(x,y,rand(5)+1,1,i%2?"#679846":"#accf58");
    if(i%17===0) {
      box(x,y,1,3,"#437440");
      box(x-1,y-1,3,2,i%3?gold:"#fff8d5");
    }
  }
  if(regional) {
    for(let i=0;i<75;i++) tree(rand(240),rand(268));
    for(let i=0;i<125;i++) {
      const x=22+Math.round(Math.sin(i/12)*13);
      box(x-2,i*2,22,2,sand); box(x,i*2,18,2,"#459aaa");box(x+rand(14),i*2,4,1,"#92dad1");
    }
    path(45,121,195,8); path(116,0,8,250);
    path(68,75,8,100);path(70,171,105,8);path(171,90,8,88);
    return;
  }
  const east=slots.some(s=>s.id==="east-hall");
  const level=slots.find(s=>s.id==="command")?.building?.level??1;
  const {left,top,right}=bounds(level,east);
  const west=level>=2,north=level>=3;
  const westTop=level===5?top:0;
  function turf(x:number,y:number,w:number,h:number,color:string){
    box(x,y,w,h,color);
    if(library)for(let i=0;i<w*h/340;i++)tile(ctx,i%6?"weed":"flowers",x+rand(w-10),y+rand(h-10),9,9);
  }
  function rail(x:number,y:number){
    block(x,y,8,11,timber);box(x+1,y+1,6,3,sand);
  }
  if(west){
    turf(left,westTop,-left,250-westTop,"#88ae50");
    if(level>=4)turf(left,0,92,250,"#989574");
    for(let x=left+14;x<20;x+=8){
      rail(x,232);
      if(level<5 || Math.abs(x+98)>13)rail(x,18);
    }
    for(let y=westTop+22;y<237;y+=8)rail(left+13,y);
    for(let y=westTop+31;y<254;y+=16)tree(left+4,y);
    for(let x=left;x<2;x+=13)tree(x,westTop+18);
    path(left+39,154,10-left,12);
    path(-17,79,12,152);
    for(const y of [82,222])path(-54,y,46,10);
    if(library){
      for(const x of [-72,-54,-36])tile(ctx,"fruitTree",x,93,18,36);
      tile(ctx,"well",-57,115,18,30);
      for(const x of [-71,-36])tile(ctx,"bush",x,130);
      for(const y of [134,171])tile(ctx,"lamp",8,y,12,27);
    }
    if(level>=4){
      path(-100,80,12,150);
      for(const y of [82,222])path(-146,y,99,10);
      if(library)for(const y of [95,169,204])tile(ctx,"cone",-115,y,10,10);
    }
  }
  if(north){
    turf(0,top,240,-top,"#779d68");
    const start=level===5?left+14:14;
    for(let x=start;x<228;x+=8)rail(x,top+19);
    for(let y=top+25;y<26;y+=8){
      if(level<5)rail(14,y);
      rail(222,y);
    }
    path(level===5?-145:40,-5,level===5?342:158,12);
    for(const x of [79,149])path(x,-3,12,55);
    if(level===5)path(-100,-3,12,87);
    if(library)for(let x=start+9;x<220;x+=20)tile(ctx,"flowers",x,8,10,9);
  }
  for(let x=-4;x<240;x+=13) tree(x,top+19+rand(6));
  for(let y=31;y<260;y+=14) { if(!west)tree(3,y);if(!east) tree(237,y); }
  path(79,47,12,182);path(149,47,12,182);
  for(const y of [82,154,222]) path(41,y,158,10);
  path(114,124,12,126);
  for(let x=16;x<228;x+=8) {
    for(const y of [25,239]) {
      if(north && y===25 && (Math.abs(x-80)<=10 || Math.abs(x-152)<=10))continue;
      if(y===239 && x>=104 && x<136) continue;
      if(wall<60 && x%40===0) continue;
      block(x,y-7,8,12,timber);box(x+1,y-6,6,3,sand);
    }
  }
  for(const x of [14,222]) for(let y=25;y<241;y+=8) if(x!==14 || !west || y<145 || y>=170)block(x,y,5,9,timber);
  if(east){
    box(240,0,100,250,"#8cb94e");
    for(let i=0;i<170;i++) box(241+rand(96),rand(250),2,2,i%7?"#78a94a":gold);
    for(let x=241;x<345;x+=13) tree(x,19+rand(8));
    for(let j=0;j<13;j++) for(const y of [20,234]) block(222+j*8,y,8,10,timber);
    for(let y=25;y<241;y+=8) block(320,y,6,9,timber);
    for(let j=0;j<14;j++) tree(333,39+j*15);
    path(198,153,89,17);path(245,77,10,154);
    for(const y of [82,222]) path(248,y,40,9);
    for(const y of [146,170]) block(221,y,8,9,sand);
    for(const y of [146,170]) block(222,y-4,6,6,gold);
  }
  tree(32,123);tree(206,125);tree(181,118);
  // Canvas tent, guy ropes and a clothesline beside the lodge.
  for(let j=0;j<17;j++){
    box(49-j,116+j,2*j+1,1,ink);
    box(50-j,116+j,j,1,"#eca252");
    box(50,116+j,j+7,1,"#b95d3c");
    if(j>7) box(49-Math.floor((j-7)/2),116+j,j-7,1,ink);
  }
  for(const x of [28,69]) block(x,135,3,15,timber);
  box(30,137,40,1,ink);
  ["#efca84","#93dae0","#d87455","#fff2bb"].slice(0,Math.min(4,people.length+1)).forEach((color,i)=>{
    box(33+i*9,138,6,7,color);box(32+i*9,139,8,3,color);box(34+i*9,136,1,3,timber);
  });
  for(let i=0;i<18;i++){
    const x=(i%2?174:26)+rand(40),y=149+rand(5);
    box(x,y,1,3,"#306340");box(x-1,y,3,2,i%3?gold:"#ef8a83");
  }
  for(let j=0;j<3;j++) block(199+j%2*3,139+j*3,13,4,timber);
  flame(190,144);
  if(wall<=50) flame(75,29);
  const buildings=slots.map(slot=>({y:plots[slot.id][1],draw:()=>{
    const [x,y]=plots[slot.id];
    ctx.save();
    if(visitor && Math.abs(visitor.x-x)<29 && visitor.y<y && visitor.y>y-54)ctx.globalAlpha=0.54;
    facility(x,y,slot);
    ctx.restore();
  }}));
  if(visitor)buildings.push(visitor);
  buildings.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
  if(hour>=20 || hour<5) box(left,top,right-left,250-top,"#19185377");
  else if(hour>=17 || hour<7) box(left,top,right-left,250-top,"#d852322e");
  for(const x of [78,160]) for(const y of [81,153,221]){
    block(x-1,y-9,3,10,timber);
    if(hour>=17 || hour<7) box(x-6,y-13,13,13,"#ffbf5133");
    block(x-2,y-11,5,6,gold);
  }
  const clock=Math.floor(hour);
  const meal=clock===7 || clock===12 || clock===18;
  const night=clock>=22 || clock<6;
  people.forEach((p,i)=>{
    if(p.assignment==="On Mission") return;
    const room=slots.find(s=>s.assistantId===p.id || s.assignedSurvivorId===p.id || s.patientSurvivorId===p.id);
    const phase=Math.abs((frame+i*13)%40-20);
    const asleep=room?.patientSurvivorId===p.id || p.assignment==="Resting" || (night && p.assignment!=="Guard Duty");
    if(asleep){
      const bunk=room?.patientSurvivorId===p.id?room:slots.find(s=>s.building?.name==="Sleeping Quarters");
      const [bx,by]=bunk?plots[bunk.id]:[49,131];
      const x=bx-17+(i%4)*11,y=by+8+Math.floor(i/4)*9;
      block(x,y,10,7,"#695882");box(x+1,y+1,3,4,"#f8d6a3");
      const z=y-3-(frame+i)%6;
      box(x+6,z,4,1,"white");box(x+7,z+1,2,1,"white");box(x+6,z+2,4,1,"white");
    } else if(meal || (clock>=19 && clock<22 && p.assignment!=="Guard Duty")){
      const x=169+(i%4)*13,y=153+Math.floor(i/4)*13;
      person(x,y,i);
      if(meal){
        block(x+2,y-6+Number(phase>10)*3,7,4,sand);box(x+3,y-7+Number(phase>10)*3,5,2,"#fd793f");
      }else if(phase<10){
        block(x-5,y-25,12,7,"#fff3ca");
        for(let j=0;j<3;j++) box(x-3+j*3,y-22,2,1,ink);
      }
    }else if(room){
      const [x,y]=plots[room.id];
      const workerX=x+(room.assistantId===p.id?10:-10)+Math.round(phase/3)-3;
      person(workerX,y+21,i);
      if(p.assignment==="Farming"){
        block(workerX+3,y+14,7,5,"#4789ac");
        box(workerX+10,y+14+frame%6,2,3,"#95e8ff");
      }else if(p.assignment==="Medical"){
        box(workerX+4,y+12,7,7,"white");box(workerX+5,y+15,5,1,"red");box(workerX+7,y+13,1,5,"red");
      }else if(p.assignment==="Engineering"){
        for(let j=0;j<3;j++) box(workerX+6+j*2,y+12-(frame+j*3)%8,1,2,gold);
      }else block(workerX+2,y+7,8,4,"#788d8f");
    }else person(i%2?155:85,92+(i%3)*41+phase,i);
  });
}
