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
  r.enemies=[{x:gate.x+20,y:gate.y,hp:2,fast:false,hit:0}];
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
    assert.deepEqual(r.enemies.map(e=>e.hp),[[1,2,2],[1,1,1],[0,2,2]][i]);
    tick(r,0.3);
    assert.equal(r.effects.length,0);
  }
});
