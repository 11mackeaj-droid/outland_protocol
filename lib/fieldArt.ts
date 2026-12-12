import { paintWorld } from "./pixelWorld";
import type { Slot, Survivor } from "./types";
import { gear, regions, regionIndex, cuts, chest, gate, roads, sites, size, trees, type Actor, type Point, type Run } from "./field";

export function drawField(c: CanvasRenderingContext2D, run:Run, camp:{slots:Slot[]; people:Survivor[]; hour:number; wall:number}) {
  const w=c.canvas.width,h=c.canvas.height, p=run.player;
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
  if(run.inBase) {
    box(0,0,w,h,"#173e32");
    const zoom=Math.max(1.25,Math.min(2.25,Math.max(w/320,h/330)));
    function offset(view:number,span:number,focus:number) {
      const center=view/2-focus*zoom;
      const margin=Math.min(view*0.32,span*zoom*0.4);
      return Math.round(Math.max(view-span*zoom-margin,Math.min(margin,center)));
    }
    c.translate(offset(w,240,p.x),offset(h,250,p.y));
    c.scale(zoom,zoom);
    paintWorld(c,camp.slots,camp.people.filter(s=>s.id!==p.id && s.id!==run.buddy?.id),camp.hour,camp.wall,Math.floor(run.elapsed*6));
    label(120,248,"EXIT");
    if(run.buddy && run.buddy.hp) figure(run.buddy,"#22999a","#d2956b",false,run.buddy);
    figure(p,"#407ecc","#ffbf87",false,p);
    c.restore();
    return;
  }
  c.translate(-left,-top);
  box(left,top,w,h,"#193e37");
  regions.forEach((r,i)=>{
    const col=i%3,row=Math.floor(i/3);
    box(cuts[col],cuts[row],cuts[col+1]-cuts[col],cuts[row+1]-cuts[row],r.ground);
  });
  for(let x=Math.max(0,Math.floor(left/16)*16);x<Math.min(left+w,size);x+=16)
    for(let y=Math.max(0,Math.floor(top/16)*16);y<Math.min(top+h,size);y+=16) {
      const i=(x*13+y*29+x*y/16)%137;
      box(x+i%10,y+i%13,4,2,i%3?"#163f3828":"#fffbc74a");
      box(x+5,y+7,2,2,i%7?"#ffd18e55":"#fff1a6");
      box(x+7,y+6,2,3,"#25452c44");
    }
  for(const a of roads) {
    box(a-21,0,42,size,"#c89e61");box(0,a-21,size,42,"#c89e61");
  }
  for(const a of roads) {
    box(a-16,0,32,size,"#786f69");box(0,a-16,size,32,"#786f69");
    for(let y=top-top%24;y<top+h;y+=24) if(y>=0 && y<size) box(a,y,1,11,"#dab783");
    for(let x=left-left%24;x<left+w;x+=24) if(x>=0 && x<size) box(x,a,11,1,"#dab783");
  }
  for(const s of sites) {
    if(!visible(s)) continue;
    const {x,y}=s;
    const base=s.id===100;
    const roof:Record<string,string>={Farm:"#ba4739",Depot:"#558196",Garage:"#c48840",Clinic:"#54a496",Station:"#615472",Market:"#a75566",Lodge:"#ca5034"};
    box(x-10,y+16,20,base?53:133,"#dcb16b");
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
      box(x-r+2,y-j*3,r*2-4,2,roof[s.kind]);
      box(x-r+3,y-j*3,4,1,"#ffb75a");
    }
    box(x-22,y-31,44,2,gold);
    label(x,y-9,s.kind.toUpperCase());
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
  function figure(a:Point,coat:string,skin:string,flash:boolean,team?:Actor) {
    const x=Math.round(a.x), y=Math.round(a.y),step=Math.floor(run.elapsed*6)%2;
    box(x-6,y,13,2,"#26353088");
    box(x-4,y-5,3,6-step,ink);box(x+2,y-5,3,5+step,ink);
    block(x-5,y-12,11,9,flash?"white":coat);
    block(x-6,y-19+step,13,10,skin);
    box(x-5,y-20+step,11,4,ink);
    box(x-4,y-20+step,9,2,coat);
    box(x-3,y-14+step,2,2,ink);box(x+2,y-14+step,2,2,ink);
    if(team) {
      const glow=gear[team===p?run.weapon:0].color;
      box(x+6,y-10,4,6,ink);box(x+7,y-12,2,6,glow);
      box(x-8,y-25,16,3,ink);box(x-7,y-24,Math.ceil(team.hp*0.14),1,team===p?gold:"#76f3ee");
    }
  }
  for(const e of run.enemies) if(e.hp && visible(e)) {
    if(e.brute) {
      c.save(); c.translate(e.x,e.y); c.scale(1.45,1.45);
      figure({x:0,y:0},"#552847","#c29a63",e.hit>0);
      box(-7,-24,e.hp*3,2,"#f96a50"); c.restore();
    } else figure(e,e.fast?"#bd3434":"#634460","#a8bf67",e.hit>0);
  }
  if(run.buddy && run.buddy.hp) figure(run.buddy,"#22999a","#d2956b",run.buddy.hurt>0.7,run.buddy);
  figure(p,"#407ecc","#ffbf87",p.hurt>0.7,p);
  for(const fx of run.effects) {
    const t=1-fx.ttl/0.26, item=gear[fx.weapon];
    const {x}=fx, y=fx.y-9;
    c.strokeStyle=item.color; c.lineWidth=3;
    if(fx.weapon===2) {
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
  if(run.pin) {
    const a=Math.atan2(run.pin.y-p.y,run.pin.x-p.x);
    const d=Math.min(54,Math.hypot(run.pin.y-p.y,run.pin.x-p.x));
    block(p.x+Math.cos(a)*d-3,p.y+Math.sin(a)*d-3,7,7,"#ff5984");
  }
  c.restore();
}
