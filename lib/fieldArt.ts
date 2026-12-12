import {scenery} from "./scenery";
import {ready,citizen,tile} from "./sprites";
import {look} from "./look";
import { paintWorld } from "./pixelWorld";
import type { Slot, Survivor } from "./types";
import { bounds, fixtures, within, gear, regions, regionIndex, districts, chest, gate, highwayCount, routes, landmarks, sites, size, trees, type Actor, type Point, type Run } from "./field";

export function drawField(c: CanvasRenderingContext2D, run:Run, camp:{slots:Slot[]; people:Survivor[]; hour:number; wall:number}) {
  const p=run.player, zoom=run.inBase?1:run.zoom;
  const w=c.canvas.width/zoom,h=c.canvas.height/zoom;
  const left=Math.round(p.x-w/2), top=Math.round(p.y-h/2);
  const visible=(a:Point)=>a.x>left-80 && a.x<left+w+80 && a.y>top-80 && a.y<top+h+80;
  const ink="#302735",gold="#ffe38b",brown="#874631";
  function box(x:number,y:number,width:number,height:number,color:string) {
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),width,height);
  }
  function block(x:number,y:number,width:number,height:number,color:string) {
    box(x,y,width,height,ink);
    box(x+1,y+1,width-2,height-2,color);
  }
  function label(x:number,y:number,text:string) {
    const width=text.length*5+6;
    box(x-width/2,y-8,width,11,ink);
    c.fillStyle=gold;c.font="bold 8px monospace";c.textAlign="center";
    c.fillText(text,x,y);
  }
  c.save();
  c.imageSmoothingEnabled=false;
  const library=ready();
  if(run.inBase) {
    box(0,0,w,h,"#173e32");
    const zoom=Math.max(1.25,Math.min(2.25,Math.max(w/320,h/330)));
    function offset(view:number,span:number,focus:number) {
      const center=view/2-focus*zoom;
      const margin=Math.min(view*0.32,span*zoom*0.4);
      return Math.round(Math.max(view-span*zoom-margin,Math.min(margin,center)));
    }
    const {left:x0,top:y0,right}=bounds(run.havenLevel,run.east);
    c.translate(offset(w,right-x0,p.x-x0),offset(h,250-y0,p.y-y0));
    c.scale(zoom,zoom);
    c.translate(-x0,-y0);
    paintWorld(c,camp.slots,camp.people.filter(s=>s.id!==p.id && s.id!==run.buddy?.id),camp.hour,camp.wall,Math.floor(run.elapsed*6),false,{x:p.x,y:p.y,draw:()=>figure(p,"#407ecc","#ffbf87",false,p)});
    if(run.havenLevel>=2)label(-47,33,"ORCHARD");
    if(run.havenLevel>=3)label(120,-57,"NORTH ROW");
    if(run.havenLevel>=4)label(-140,33,"FOUNDRY");
    if(run.havenLevel===5)label(-94,-57,"HIGH GARDENS");
    if(run.east) label(281,29,"EAST MEADOW");
    label(120,248,"EXIT");
    if(run.buddy && run.buddy.hp) figure(run.buddy,"#22999a","#d2956b",false,run.buddy);
    c.restore();
    return;
  }
  c.scale(zoom,zoom);
  c.translate(-left,-top);
  box(left,top,w,h,"#396878");
  function path(points:Point[]) {
    c.beginPath();
    c.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++) c.lineTo(points[i].x,points[i].y);
  }
  if(library){
    for(let x=Math.floor(left/16)*16;x<left+w;x+=16)for(let y=Math.floor(top/16)*16;y<top+h;y+=16){
      if(x<120||x>2280||y<120||y>2280)tile(c,"water",x,y);
    }
  }
  for(const ring of districts){
    path(ring);c.closePath();c.strokeStyle="#eac481";c.lineWidth=11;c.stroke();
  }
  districts.forEach((ring,i)=>{
    path(ring);c.closePath();c.fillStyle=regions[i].ground;c.fill();
  });
  for(let x=Math.max(48,Math.floor(left/16)*16);x<Math.min(left+w,size-48);x+=16)
    for(let y=Math.max(48,Math.floor(top/16)*16);y<Math.min(top+h,size-48);y+=16) {
      if(library && (x<120||x>2280||y<120||y>2280))continue;
      const i=(x*13+y*29+x*y/16)%137;
      if(library){
        const region=regionIndex(x,y);
        c.globalAlpha=0.12;
        tile(c,region===2||region===5?"gravel":region>=6?"earth":"grass",x,y);
        c.globalAlpha=0.8;
        if(i%4===0)tile(c,region===2||region===8?"rubble":i%7?"weed":"flowers",x+i%5,y,10,10);
        else if(i%29===0)tile(c,"debris",x,y,10,10);
        c.globalAlpha=1;
        continue;
      }
      box(x+i%10,y+i%13,4,2,i%3?"#163f3828":"#fffbc74a");
      box(x+5,y+7,2,2,i%7?"#ffd18e55":"#fff1a6");
      box(x+7,y+6,2,3,"#25452c44");
    }
  c.lineJoin="round"; c.lineCap="round";
  for(const spur of routes.slice(highwayCount)){
    if(!spur.some(visible)) continue;
    path(spur); c.strokeStyle="#cfa966";c.lineWidth=10;c.stroke();
  }
  const ways=routes.slice(0,highwayCount).filter(line=>line.some(visible));
  for(const [width,color] of [[34,"#b1976c"],[26,"#696664"],[1,"#d7c492"]] as const) {
    c.strokeStyle=color;c.lineWidth=width;if(width===1) c.setLineDash([10,12]);
    for(const line of ways){path(line);c.stroke();}
  }
  c.setLineDash([]);
  if(library){
    for(const line of ways)for(let j=1;j<line.length;j+=4){
      const point=line[j];
      if(!visible(point))continue;
      const x=point.x-8,y=point.y-8;
      c.save();c.globalAlpha=0.34;
      if(j%13===1)tile(c,"crosswalk",x,y);else if(j%7===0)tile(c,"cracks",x,y);else if(j%3===0)tile(c,"debris",x,y,8,8);
      c.restore();
    }
  }
  function figure(a:Point,coat:string,skin:string,flash:boolean,team?:Actor) {
    const low=a===p && run.crouch;
    const x=Math.round(a.x), y=Math.round(a.y)+(low?3:0),step=a===p&&!run.moving?0:Math.floor(run.elapsed*(low?4:8))%2;
    box(x-6,y,13,2,"#26353088");
    const actor=team && camp.people.find(s=>s.id===team.id);
    if(library && actor){
      c.save();
      if(flash)c.filter="brightness(2)";
      citizen(c,actor,x,y,step);
      c.restore();
    }else{
    box(x-4,y-5,3,6-step,ink);box(x+2,y-5,3,5+step,ink);
    const person=team && camp.people.find(s=>s.id===team.id);
    const style=person && look(person);
    if(style){coat=style.coat;skin=style.skin;}
    block(x-5,y-12,11,9,flash?"white":coat);
    block(x-6,y-19+step,13,10,skin);
    box(x-5,y-20+step,11,4,ink);
    box(x-4,y-20+step,9,2,coat);
    box(x-3,y-14+step,2,2,ink);box(x+2,y-14+step,2,2,ink);
    if(style){
      box(x-5,y-19+step,11,3,style.hair);
      if(style.style===0) box(x-5,y-17+step,4,3,style.hair);
      if(style.style===1) for(const d of [-6,5]) box(x+d,y-17+step,2,9,style.hair);
      if(style.style===2) box(x-4,y-12+step,9,2,style.hair);
      if(style.style===3){box(x-5,y-21+step,11,4,"#d39141");box(x-8,y-18+step,17,2,gold);}
      if(person?.specialty==="Medic"){box(x-2,y-7,5,1,"#be4545");box(x,y-9,1,5,"#be4545");}
    }
    }
    if(a===p && run.kit.shield) {box(x-8,y-8,2,6,"#89fff4");box(x+7,y-8,2,6,"#89fff4");}
    if(a===p && !library) { const side=Math.cos(run.facing)>0?-7:4; block(x+side,y-12,5,run.kit.bag?12:9,run.kit.bag?"#3f875a":"#a5744d"); }
    if(team) {
      const glow=gear[team===p?run.weapon:0].color;
      if(!run.inBase){box(x+6,y-10,4,6,ink);box(x+7,y-12,2,6,glow);}
      box(x-8,y-25,16,3,ink);box(x-7,y-24,Math.ceil(team.hp*0.14),1,team===p?gold:"#76f3ee");
    }
  }
  if(library){
    scenery(c,run,visible,a=>figure(a,"","",a.hurt>0.7,a),label);
    box(left,top,w+1,h+1,"#11152724");
  }else{
  for(const s of sites) {
    if(!visible(s)) continue;
    const {x,y}=s;
    const base=s.id===100;
    const open=run.world.doors.includes(s.id);
    const secured=run.world.posts.includes(s.id);
    if(!base && open && within(p,s)) {
      block(x-39,y-26,79,53,"#a56849");
      for(let row=-20;row<=20;row+=5) box(x-35,y+row,71,4,row%2?"#c69461":"#d7a871");
      for(const dy of [-26,21]) box(x-10,y+dy,21,7,"#dbba80");
      const residential=["House","Cabin","Lodgehouse"].includes(s.kind);
      if(residential) {
        box(x-36,y-1,20,3,ink);
        box(x-35,y-1,18,1,"#dca764");
        block(x+9,y+4,20,15,"#ae5147");
        for(let j=0;j<3;j++) box(x+11+j*6,y+6,3,11,"#e09961");
        block(x+30,y+5,6,14,"#51384b");
        box(x+30,y+7,2,10,"#759ca4");
      } else {
        for(let j=-3;j<=3;j++) box(x+j*9,y-20,1,41,"#542f2325");
        block(x+17,y+12,16,6,"#694842");
        box(x+20,y+10,12,4,s.kind==="Clinic"?"#eee9cd":"#758e73");
      }
      for(const f of fixtures(s)){
        const used=run.world.emptied.includes(f.id);
        const bed=f.name==="Bed" || f.name==="Cot";
        block(f.x-8,f.y-7,17,14,bed?"#7998b7":used?"#776356":"#7c4836");
        box(f.x-7,f.y-6,15,4,bed?"#eee9cd":used?"#54403b":"#daa568");
        if(f.name==="Fridge" || f.name==="Medical cabinet") {
          block(f.x-7,f.y-10,15,18,used?"#8f9296":"#bed6d3");box(f.x-6,f.y-4,13,1,ink);
          box(f.x+3,f.y-2,1,5,ink);box(f.x-5,f.y-8,4,2,"#eae9cd");
        } else if(f.name==="Shelf" || f.name==="Pantry") {
          for(let i=0;i<4;i++) box(f.x-6+3*i,f.y-5,2,7,["#6eb89d","#eec483","#cf634a","#7e93b9"][i]);
        } else if(f.name==="Dresser" || f.name==="Desk") {
          for(const offset of [-3,1,5]){
            box(f.x-7,f.y+offset,15,1,ink);box(f.x-2,f.y+offset-2,4,1,gold);
          }
        } else if(bed) {
          box(f.x-6,f.y-5,5,10,"#efe4c5");box(f.x,f.y-5,2,10,"#c0e8dd");
        }
        if(!used) {box(f.x-2,f.y-10,5,3,ink);box(f.x-1,f.y-10,3,2,gold);}
        if(f.key==="medicine" && !bed) { box(f.x-3,f.y-5,7,3,"#da4640");box(f.x-1,f.y-7,3,7,"#da4640"); }
      }
      label(x,y-34,secured?"OUTPOST":s.kind.toUpperCase());
      continue;
    }
    const roof:Record<string,string>={Farm:"#ba4739",Depot:"#558196",Garage:"#c48840",Clinic:"#54a496",Station:"#615472",Market:"#a75566",Lodge:"#ca5034"};
    box(x-10,y+16,20,base?53:31,"#dcb16b");
    if(s.kind==="Farm" || s.kind==="Barn" || s.id===62) {
      for(let row=0;row<5;row++){
        box(x-44,y+68+row*6,82,5,"#855436");
        for(let col=0;col<10;col++) box(x-43+col*8,y+67+row*6,5,3,row%2?"#bec841":"#e6a34a");
      }
    }
    if(["Factory","Garage","Depot","Quarry"].includes(s.kind)){
      box(x-50,y+25,99,33,"#767776");
      for(let j=0;j<4;j++) box(x-46+j*13,y+34,1,21,"#cebc94");
    }
    if(landmarks[s.id]){
      block(x-32,y-56,13,38,"#a56247");
      block(x-35,y-62,19,11,"#4e5260");
      box(x-29,y-59,6,5,gold);
      const cx=x-26,cy=y-57;
      if(s.id===31 || s.id===96){
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+run.elapsed*0.65;
          for(let r=1;r<19;r++) box(cx+r*Math.cos(a)-1,cy+r*Math.sin(a)-1,r<8?2:4,r<8?2:4,r<8?ink:"#fff1bc");
        }
        block(cx-2,cy-2,5,5,brown);
      }else if(s.id===38){
        block(cx-9,cy-9,19,19,gold);box(cx,cy-6,2,7,ink);box(cx,cy,5,2,ink);
      }else if(s.id===28 || s.id===81){
        for(let j=0;j<3;j++){
          block(cx+j*11,cy-j*4,9,35,"#803a37");
          box(cx+j*11,cy-j*4+3,9,4,"#ffb575");
          box(cx+j*11+Math.floor(run.elapsed*3+j)%6,cy-j*4-9,7,6,"#ded6bc99");
        }
      }else if(s.id===62){
        for(let j=0;j<6;j++){
          block(cx-16+j*12,cy+(j%2)*6,22,21,"#488049");
          box(cx-10+j*12,cy+6+j%2*7,4,5,"#fa6540");
        }
      }else{
        box(cx,cy-17,2,20,ink);
        const flag=s.id===73?"#63dfed":s.id===11?"#ef7195":s.id===16?"#9ac768":gold;
        for(let j=0;j<19;j++) box(cx+2+j,cy-16+Math.sin(run.elapsed*3+j/4)*2,1,10-j%3,flag);
      }
    }
    box(x-40,y+18,86,14,"#363a3666");
    block(x-37,y-22,75,47,brown);
    for(let i=0;i<6;i++) box(x-35,y-1+i*4,71,3,base?"#ecae63":"#ce8950");
    for(const dx of [-29,16]) {
      block(x+dx,y+5,14,13,base?gold:"#86c2bf");
      box(x+dx+6,y+5,2,13,ink);box(x+dx,y+10,14,2,ink);
      box(x+dx+2,y+6,3,3,"#fff7be");
    }
    block(x-7,y+4,15,21,"#643c36");
    box(x+3,y+14,2,2,gold);
    block(x+17,y-40,10,23,"#a36d53");
    for(let j=0;j<11;j++) {
      const r=43-j*2;
      box(x-r,y-j*3,r*2,3,ink);
      box(x-r+2,y-j*3,r*2-4,2,roof[s.kind]??["#976247","#50716e","#aa5847"][s.id%3]);
      box(x-r+3,y-j*3,4,1,"#ffb75a");
    }
    box(x-22,y-31,44,2,gold);
    if(open) box(x-7,y+5,15,20,"#261d28");
    if(!base && s.id%4===1) for(let j=0;j<2;j++) box(x-30,y+7+5*j,16,3,brown);
    if(!base && s.id%3===0){
      box(x+28,y+42,2,10,ink);block(x+24,y+38,9,6,"#bb5039");
    }
    if(!base && s.id%5===0){
      box(x-50,y+46,3,39,"#583d35");box(x-58,y+47,19,3,ink);
      box(x-56,y+43,3,4,"#8aa4ab");box(x-44,y+43,3,4,"#8aa4ab");
    }
    label(x,y-9,secured?"OUTPOST":landmarks[s.id]??s.kind.toUpperCase());
    if(base) {
      box(x-14,y-55,2,25,ink);box(x-12,y-55,16,10,gold);
      box(x-12,y-47,16,2,"#e18638");
      for(const dx of [-57,47]) for(let j=0;j<7;j++) block(x+dx,y-26+j*10,10,12,brown);
      box(x-5,gate.y,11,2,gold);
      box(x-3,gate.y-2,7,2,gold);
    } else {
      const a=chest(s), spent=run.searched.includes(s.id);
      block(a.x-7,a.y-8,15,11,spent?"#797061":"#f9aa2f");
      box(a.x-6,a.y-4,13,2,brown);
      if(!spent) {
        box(a.x-1,a.y-5,3,4,gold);
        const ny=a.y-16+Math.round(Math.sin(run.elapsed*4));
        box(a.x-3,ny,7,2,gold);box(a.x-1,ny+2,3,2,gold);
      }
    }
  }
  for(const t of trees) {
    if(!visible(t)) continue;
    const {x,y}=t;
    const zone=regionIndex(x,y);
    if(zone===2 || zone===5) {
      block(x-9,y-16,19,18,zone===2?"#864938":"#696677");
      box(x-7,y-13,15,3,"#f4ad56");box(x-6,y-6,12,4,ink);
      continue;
    }
    if(zone===6 || zone===8) {
      block(x-4,y-22,9,24,"#457050");
      box(x-10,y-13,19,4,"#345848");
      box(x-10,y-17,4,7,"#345848");
      box(x-1,y-24,4,4,"#f06457");
      continue;
    }
    if(zone===7) {
      box(x-14,y-5,29,9,"#458785");
      box(x-9,y-2,12,1,"#8edfc2");
      for(let j=-1;j<=1;j++){box(x+j*4,y-13,2,16,"#455e39");box(x+j*4,y-15,2,5,gold);}
      continue;
    }
    if(zone===3) {
      block(x-10,y-13,21,15,"#b77c36");
      for(const dx of [-6,4]) box(x+dx,y-12,3,13,gold);
      continue;
    }
    box(x-10,y-2,22,5,"#517743");
    block(x-3,y-15,7,17,brown);
    for(let j=0;j<3;j++) for(let k=0;k<4;k++) {
      const r=14-j*2-k*2,b=y-10-j*8-k*3;
      box(x-r,b,r*2,5,"#21433d");box(x-r+2,b,r*2-4,3,zone===0?["#569496","#83b7bc","#c8f0ef"][j]:["#266248","#398755","#67a845"][j]);
      box(x-r+2,b,3,2,"#a3c64c");
    }
  }
  for(const d of run.world.drops) if(visible(d)) block(d.x-4,d.y-5,9,8,"#e7e3cd");
  for(const car of run.world.cars) if(visible(car)){
    c.save();c.translate(Math.round(car.x),Math.round(car.y));c.rotate(Math.round(car.angle*4/Math.PI)*Math.PI/4);
    for(const dx of [-12,6]) for(const dy of [-10,6]) box(dx,dy,7,5,ink);
    block(-16,-9,33,19,car.condition>30?"#b9583c":"#77594a");
    block(-10,-8,18,17,"#5d8892");box(-6,-7,9,15,"#dc905a");
    for(const dy of [-7,5]) box(14,dy,3,3,gold);
    c.restore();
  }
  for(const e of run.enemies) if(e.hp && visible(e)) {
    if(e.brute) {
      c.save(); c.translate(e.x,e.y); c.scale(1.45,1.45);
      figure({x:0,y:0},"#552847","#c29a63",e.hit>0);
      box(-7,-24,e.hp*3,2,"#f96a50"); c.restore();
    } else figure(e,e.swarm?"#ec643e":e.fast?"#bd3434":"#634460","#a8bf67",e.hit>0);
  }
  if(run.car<0 && run.buddy && run.buddy.hp) figure(run.buddy,"#22999a","#d2956b",run.buddy.hurt>0.7,run.buddy);
  if(run.car<0) figure(p,"#407ecc","#ffbf87",p.hurt>0.7,p);
  }
  for(const fx of run.effects) {
    const t=1-fx.ttl/0.26, item=gear[fx.weapon];
    const {x}=fx, y=fx.y-9;
    c.strokeStyle=item.color; c.lineWidth=3;
    if(fx.weapon>=3) {
      const count=fx.weapon===3?12:fx.weapon===4?5:16;
      for(let i=0;i<count;i++){
        const a=fx.weapon===4?fx.angle+(i-2)*0.25:i*Math.PI*2/count+t*0.6;
        const d=item.reach*(0.2+0.8*t);
        box(x+Math.cos(a)*d-2,y+Math.sin(a)*d-2,4,4,item.color);
        box(x+Math.cos(a)*d-1,y+Math.sin(a)*d-1,2,2,"white");
      }
    } else if(fx.weapon===2) {
      const d=fx.impact?Math.hypot(fx.impact.x-x,fx.impact.y-fx.y):item.reach;
      const k=d*Math.min(1,t*3);
      for(let j=0;j<6;j++) {
        box(x+Math.cos(fx.angle)*(k-j*2)-2,y+Math.sin(fx.angle)*(k-j*2)-2,4,4,j?item.color:"white");
      }
    } else {
      const angle=fx.angle+t*3-1.5;
      c.beginPath();
      c.arc(x,y,item.reach*(0.55+t*0.45),fx.weapon===1?0:angle-1,fx.weapon===1?Math.PI*2:angle+0.8);
      c.stroke();
    }
    if(fx.impact && t>0.27) {
      for(let j=0;j<8;j++) box(fx.impact.x+Math.cos(j*0.785)*t*15,fx.impact.y-10+Math.sin(j*0.785)*t*15,2,2,j%2?gold:item.color);
    }
  }
  const night=Math.max(0,Math.min(1,(Math.abs(12-camp.hour)-5)/2));
  if(night || run.weather==="Fog"){
    const radius=run.flashlight || run.car>=0?138:58;
    const light=c.createRadialGradient(p.x,p.y,9,p.x,p.y,radius);
    light.addColorStop(0,"#ffe1a10a");
    light.addColorStop(1,night?"rgba(13,16,49,"+night*0.77+")":"#d4e4e482");
    c.fillStyle=light;c.fillRect(left,top,w+1,h+1);
  }
  if(run.weather==="Rain"){
    for(let i=0;i<85;i++) box(left+(i*137+run.elapsed*34)%w,top+(i*43+run.elapsed*163)%h,1,5,"#d6ffff88");
  }
  if(run.pin) {
    const a=Math.atan2(run.pin.y-p.y,run.pin.x-p.x);
    const d=Math.min(54,Math.hypot(run.pin.y-p.y,run.pin.x-p.x));
    block(p.x+Math.cos(a)*d-3,p.y+Math.sin(a)*d-3,7,7,"#ff5984");
  }
  c.restore();
}
