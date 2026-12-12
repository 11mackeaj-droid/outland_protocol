import test from "node:test";
import assert from "node:assert/strict";
import { initialSurvivors as people } from "./lib/gameData.ts";
import { atBaseGate, travel, resumeRun, regionIndex, gear, blocked, chest, distance, gate, interact, nearby, newRun, sites, step } from "./lib/field.ts";

function tick(run, seconds, input={}) {
  for(let i=0;i<seconds*60;i++) step(run,{x:0,y:0,attack:false,sprint:false,...input},1/60);
}
test("lodge return, boundaries and collision",()=>{
  const run=newRun(people[0]);
  assert.equal(interact(run),true);
  tick(run,1,{y:-1});
  assert.ok(run.player.y>=1178);
  assert.equal(blocked({x:1,y:123}),true);
  assert.ok(!blocked(gate));
  assert.ok(sites.slice(0,100).every(s=>!blocked(chest(s))));
});
test("walkers pursue and deal damage, strikes defeat them",()=>{
  const r=newRun(people[0]);
  r.departed=true;
  Object.assign(r.player,{x:120,y:200});
  r.enemies=[{x:140,y:200,hp:2,fast:false,hit:0}];
  tick(r,1);
  assert.ok(r.player.hp<100);
  tick(r,1,{attack:true});
  assert.equal(r.kills,1);
  assert.ok(r.player.stamina<100);
});
test("companion follows and helps fight",()=>{
  const r=newRun(people[0],people[1]);
  r.departed=true;
  r.enemies=[{x:gate.x-23,y:gate.y,hp:2,fast:false,hit:0}];
  tick(r,2);
  assert.equal(r.kills,1);
  tick(r,1,{x:1,sprint:true});
  assert.ok(distance(r.player,r.buddy)<30);
  assert.ok(r.player.x>gate.x+90);
});
test("travel to a crate, search once, reload and walk back",()=>{
  const r=newRun(people[0]);
  r.enemies=[];
  tick(r,2.1,{y:1});
  tick(r,2.25,{x:1});
  assert.equal(nearby(r)?.id,55);
  interact(r);
  assert.equal(nearby(r),undefined);
  const saved=JSON.parse(JSON.stringify(r));
  assert.ok(Object.values(saved.bag).some(n=>n>0));
  tick(saved,2.25,{x:-1});
  tick(saved,2.1,{y:-1});
  assert.equal(interact(saved),true);
});

test("players are safe until leaving the gate or attacking",()=>{
  const r=newRun(people[0]);
  tick(r,8);
  assert.equal(r.player.hp,100);
  tick(r,0.6,{y:1});
  assert.equal(r.departed,true);
});

test("base path from lodge around the south plot and through the gate",()=>{
  const r=newRun(people[0],people[1]);
  r.bag.food=12;
  travel(r,true);
  tick(r,0.75,{x:1});
  tick(r,1.5,{y:1});
  tick(r,0.75,{x:-1});
  assert.ok(atBaseGate(r));
  interact(r);
  assert.equal(r.inBase,false);
  assert.equal(distance(r.player,gate),0);
  assert.ok(distance(r.player,r.buddy)<20);
  assert.equal(r.bag.food,12);
});
test("all districts are represented, old trips get one population update",()=>{
  assert.equal(new Set(sites.map(s=>regionIndex(s.x,s.y))).size,9);
  const r=newRun(people[0]);
  const old={...r,enemies:r.enemies.slice(0,201)};
  delete old.version;
  const updated=resumeRun(old);
  assert.ok(updated.enemies.length>400);
  assert.equal(resumeRun(updated).enemies.length,r.enemies.length);
});
test("each artifact has a distinct effect and attack animation",()=>{
  for(let i=0;i<gear.length;i++) {
    const r=newRun(people[0]);
    r.weapon=i;
    r.enemies=[12,15,18].map(dx=>({x:gate.x+dx,y:gate.y,hp:2,hit:0,fast:false}));
    tick(r,0.05,{attack:true});
    assert.equal(r.effects[0].weapon,i);
    assert.deepEqual(r.enemies.map(e=>e.hp),[[1,2,2],[1,1,1],[0,2,2],[1,1,1],[0,2,2],[0,0,0]][i]);
    tick(r,0.3);
    assert.equal(r.effects.length,0);
  }
});

import { context, fixtures, packAction, keepWorld, restoreWorld, claim, within } from "./lib/field.ts";
import { allocateStorage, neighbors, simulateGroup, recruit } from "./lib/community.ts";

test("enter through a door, search, secure and revisit without restocking",()=>{
  const r=newRun(people[0]); r.enemies=[];
  const s=sites[55];
  Object.assign(r.player,{x:s.x,y:s.y+30});
  assert.equal(context(r).label,"Open doors");
  interact(r);
  tick(r,0.5,{y:-1});
  assert.ok(within(r.player,s));
  tick(r,0.2,{x:-1,y:-1});
  assert.equal(context(r).index,fixtures(s)[0].id);
  interact(r);tick(r,1.4);
  assert.equal(r.world.emptied.length,1);
  r.bag.materials=5;claim(r);
  assert.equal(r.world.posts[0],s.id);
  const next=newRun(people[1]);restoreWorld(next,keepWorld(r));
  assert.deepEqual(next.world,r.world);
  assert.equal(next.enemies.length,0);
});

test("search cancels when moving; quiet searches take longer",()=>{
  const r=newRun(people[0]);r.enemies=[];
  const s=sites[2];r.world.doors.push(s.id);
  Object.assign(r.player,{x:s.x-11,y:s.y-12});
  r.crouch=true;interact(r);
  assert.equal(r.task.duration,2.6);
  tick(r,0.25,{x:1});
  assert.equal(r.task,null);assert.equal(r.world.emptied.length,0);
});
test("car movement, storage, parking and round trip",()=>{
  const r=newRun(people[0]);r.enemies=[];
  Object.assign(r.player,{x:1130,y:1210});
  interact(r); assert.equal(r.car,0);
  r.bag.food=3;packAction(r,"store","food");
  tick(r,1,{x:-1});interact(r);
  assert.equal(r.car,-1);
  assert.ok(r.world.cars[0].fuel<70);
  const fresh=newRun(people[0]);restoreWorld(fresh,keepWorld(r));
  assert.equal(fresh.world.cars[0].x,r.player.x);
  assert.equal(fresh.world.cars[0].cargo.food,1);
});
test("storage overflow stays in the pack and requests can expire",()=>{
  const empty=newRun(people[0]).bag;
  const result=allocateStorage({...empty,food:73.5},{...empty,food:6},{...empty,food:75});
  assert.equal(result.extra.food,5);
  assert.equal(result.next.food,74.5);
  const g=simulateGroup(neighbors()[0],60);
  assert.ok(g.deadline);
  assert.equal(simulateGroup(g,g.deadline).people,g.people-1);
  assert.ok(recruit(g).name);
});
test("old expedition snapshots migrate without losing progress",()=>{
  const r=newRun(people[0]);delete r.world;
  r.searched=[4,5];r.version=2;r.kills=3;
  const restored=resumeRun(r);
  assert.deepEqual(restored.world.discovered,[4,5]);
  assert.equal(restored.kills,3);
});

test("every site can be entered from the front and exited through the rear",()=>{
  for(const site of sites.slice(0,100)) {
    const r=newRun(people[0]);r.enemies=[];
    Object.assign(r.player,{x:site.x,y:site.y+30});
    assert.equal(context(r)?.label,"Open doors","door "+site.id);
    interact(r);tick(r,0.5,{y:-1});
    assert.ok(within(r.player,site),"entry "+site.id);
    tick(r,0.55,{y:-1});
    assert.ok(r.player.y<site.y-27,"exit "+site.id);
  }
});

test("legacy gear, draining, freezing, sandbox protection",()=>{
  const r=newRun(people[0]);
  r.kit.integrity=[75,55,25];
  assert.deepEqual(resumeRun(r).kit.integrity,[75,55,25,100,100,100]);
  const e={x:gate.x+12,y:gate.y,hp:2,hit:0,fast:false};
  r.enemies=[e];r.player.hp=70;r.weapon=4;
  tick(r,0.05,{attack:true});
  assert.equal(r.player.hp,73);
  const frost=newRun(people[0]);
  frost.enemies=[{...e,hp:2,hit:0}];frost.weapon=3;
  tick(frost,0.5,{attack:true});
  assert.ok(frost.enemies[0].hit>0);
  frost.sandbox=true;tick(frost,5);
  assert.equal(frost.player.hp,100);
});

import { nextStoryChapter } from "./lib/field.ts";
test("Last Light requires a relay, then newly recovered medicine",()=>{
  const r=newRun(people[0]);
  assert.equal(nextStoryChapter(0,r),0);
  r.searched.push(55);
  assert.equal(nextStoryChapter(0,r),1);
  const prior=keepWorld(r);
  r.bag.medicine=1;
  assert.equal(nextStoryChapter(1,r,prior),1);
  r.searched.push(sites.find(s=>s.loot==="medicine").id);
  assert.equal(nextStoryChapter(1,r,prior),2);
  assert.equal(nextStoryChapter(3,r),3);
});

import { unlockedGear, nextGear, onLand, landmarks } from "./lib/field.ts";
import { stickVector } from "./lib/movePad.ts";
test("one movement pointer ignores other contacts while running or striking",()=>{
  const start={x:36,y:98,id:22};
  assert.deepEqual(stickVector(start,start),{x:0,y:0});
  assert.equal(stickVector(start,{id:23,x:68,y:220}),null);
  const v=stickVector(start,{...start,x:95});
  const r=newRun(people[0]);r.enemies=[];
  tick(r,0.5,{...v,sprint:true});
  assert.ok(r.player.x>gate.x+50);
  tick(r,0.1,{...v,attack:true});
  assert.ok(r.player.x>gate.x+55 && r.effects.length);
  assert.ok(Math.hypot(...Object.values(stickVector(start,{...start,x:136,y:198})))<=1.000001);
});
test("rank unlocks are personal and cycling skips locked items",()=>{
  for(let rank=1;rank<=5;rank++) assert.equal(unlockedGear({experience:24*(rank-1)}).length,rank+1);
  const old=unlockedGear({experience:0,legacyGear:5});
  assert.deepEqual(old,[0,1,5]);
  assert.equal(nextGear(1,old),5);
  assert.equal(nextGear(5,old),0);
  assert.equal(unlockedGear({experience:0},true).length,6);
});
test("the revised world preserves landmarks and old site progress",()=>{
  const r=newRun(people[0]);
  assert.ok(r.world.cars.every(c=>!blocked(c)));
  assert.ok(r.enemies.every(e=>!blocked(e)));
  assert.ok(sites.every(s=>onLand(s)));
  assert.ok(sites.every(s=>!blocked(chest(s))));
  assert.equal(landmarks[55],"Relay Garage");
  delete r.world.layout;r.world.posts=[16];r.searched=[16,55];
  const next=resumeRun(r);
  assert.deepEqual(next.world.posts,[16]);
  assert.deepEqual(next.searched,[16,55]);
});

import {march,baseBlocked,plots} from "./lib/field.ts";
import {eastPlots,bondName,sharedTime} from "./lib/community.ts";

test("East Meadow is gated until purchased and each plot has a connected approach",()=>{
  assert.equal(baseBlocked({x:225,y:160}),true);
  const visited=new Set(), queue=[[120,160]];
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i],key=x+","+y;
    if(visited.has(key)||baseBlocked({x,y},true)) continue;
    visited.add(key);
    queue.push([x+2,y],[x-2,y],[x,y+2],[x,y-2]);
  }
  for(const slot of eastPlots){
    const [x,y]=plots[slot.id];
    assert.ok(visited.has((x-1)+","+(y-y%2+16)));
  }
});
test("hordes stay in the wild, retain casualties and disperse",()=>{
  assert.equal(march([],480,[]).length,0);
  const group=march([],1920,[]);
  const wild=sites[group[0].swarm.target];
  const origin=distance(group[0],wild);
  group[0].hp=0;
  let next=group;
  for(let time=1930;time<2760;time+=10){
    next=march(next,time,[]);
    assert.ok(next.every(e=>!blocked(e)));
    assert.equal(next.filter(e=>e.hp).length,4);
  }
  assert.ok(distance(next[1],wild)<origin);
  assert.equal(march(next,2760,[]).length,0);
  for(const site of sites.slice(0,100)){
    const attack=march([],3360,[site.id]);
    assert.ok(attack.every(e=>e.swarm.target!==site.id && !blocked(e) && !havenSafe(e)));
  }
});
test("friendships are mutual, can recover from rivalry and survive a save",()=>{
  const [a,b]=people;
  const rivals=sharedTime(people,a.id,b.id,-2,"Clash");
  assert.equal(bondName(rivals[0].bonds[b.id]),"Rivals");
  const crew=sharedTime(JSON.parse(JSON.stringify(rivals)),a.id,b.id,4,"Home");
  assert.equal(bondName(crew[1].bonds[a.id]),"Friends");
  assert.equal(crew[0].bonds[b.id],crew[1].bonds[a.id]);
  assert.ok(crew[1].loyalty>rivals[1].loyalty);
  assert.equal(people[0].bonds,undefined);
});

import {expandHaven,havenSafe} from "./lib/field.ts";
import {initialSlots} from "./lib/gameData.ts";
test("Haven protects returning travelers and companions even after departure",()=>{
  const r=newRun(people[0],people[1]);
  assert.ok(r.enemies.every(e=>!havenSafe(e)));
  r.departed=true;
  r.enemies=[{...gate,hp:8,hit:0,fast:true}];
  tick(r,3);
  assert.equal(r.player.hp,100);
  assert.equal(r.buddy.hp,100);
});
test("every upgrade has connected plots, keeps buildings and loads exactly once",()=>{
  for(const east of [false,true])for(let level=1;level<=5;level++){
    const old=structuredClone(east?[...initialSlots,...eastPlots]:initialSlots);
    old[1].assignedSurvivorId="ivy";
    const slots=expandHaven(old,level);
    assert.equal(slots.length,old.length+[0,0,2,5,8,10][level]);
    assert.deepEqual(expandHaven(slots,level),slots);
    assert.equal(slots[1].assignedSurvivorId,"ivy");
    const visited=new Set(),queue=[[120,156]];
    for(let i=0;i<queue.length;i++){
      const [x,y]=queue[i],key=x+","+y;
      if(visited.has(key)||baseBlocked({x,y},east,level))continue;
      visited.add(key);queue.push([x+2,y],[x-2,y],[x,y+2],[x,y-2]);
    }
    for(const s of slots){
      const [x,y]=plots[s.id];
      assert.ok(visited.has((x-x%2)+","+(y-y%2+16)),s.id+" level "+level);
    }
    assert.equal(visited.has("-48,160"),level>=2);
    assert.equal(visited.has("120,-6"),level>=3);
    assert.equal(visited.has("-140,160"),level>=4);
    assert.equal(visited.has("-48,-6"),level>=5);
  }
});
