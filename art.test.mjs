import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {registry} from "./lib/sprites.ts";
import {saveKeys,autoKey,checkpointKey,legacyKey} from "./lib/campaign.ts";
import {yards,sites,blocked,chest} from "./lib/field.ts";
const catalog=JSON.parse(fs.readFileSync("assets/catalog.json","utf8"));
test("runtime art aliases stay inside original sheets and match shipped files",()=>{
 for(const [key,[pack,x,y,w,h]] of Object.entries(registry)){
  const cell=catalog.sprites.find(f=>f.pack===pack&&f.x===x&&f.y===y);
  assert.ok(cell?.aliases.some(a=>a.alias===key),key);
  const sheet=catalog.files.find(f=>f.path===cell.path);
  assert.ok(x+w<=sheet.width && y+h<=sheet.height,key);
 }
 for(const pack of new Set(catalog.sprites.map(s=>s.pack))){
  const frames=catalog.sprites.filter(s=>s.pack===pack);
  assert.ok(fs.readFileSync("assets/external/"+frames[0].path).equals(fs.readFileSync("public/art/"+pack+".png")));
  if(pack.startsWith("walker"))assert.equal(frames.length,12);
 }
});
test("mode deletion never includes another mode or unrelated keys",()=>{
 const campaign=saveKeys("Campaign");
 assert.deepEqual(campaign,[autoKey,checkpointKey,legacyKey]);
 const keys=[...campaign,...saveKeys("Story"),...saveKeys("Sandbox")];
 assert.equal(new Set(keys).size,7);
 assert.ok(keys.every(k=>k.startsWith("outland.v1.")));
});
test("solid yard props leave the door and crate approaches clear",()=>{
 for(const s of sites.slice(0,100)){
  for(const item of yards[s.id])assert.ok(blocked(item));
  for(let i=29;i<=60;i++)assert.ok(!blocked({x:s.x,y:s.y+i}));
  assert.ok(!blocked(chest(s)));
 }
});
