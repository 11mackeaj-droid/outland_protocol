import test from "node:test";
import assert from "node:assert/strict";
import { readCampaign, autoKey, checkpointKey, projects } from "./lib/campaign.ts";
import { initialSlots, initialSurvivors, startingResources, buildings } from "./lib/gameData.ts";
import { calculateRoomProduction, skillLevel, calculateDefense } from "./lib/gameLogic.ts";

test("autosave and checkpoint restore independently and reject invalid data", () => {
  const save = {
    slots: initialSlots, survivors: initialSurvivors, minutes: 500, resources: startingResources,
    missions: [{ survivorId: "ivy", returnAtMinute: 540 }], availableMissions: [],
    baseLevel: 1, basePath: "none", barricade: true, wallIntegrity: 85,
    log: ["Saved"], research: 6, unlocked: ["hydro"],
  };
  const records = new Map([[autoKey, JSON.stringify(save)], [checkpointKey, JSON.stringify({ ...save, minutes: 490 })]]);
  Object.defineProperty(globalThis, "localStorage", { value: { getItem: key => records.get(key) }, configurable: true });
  assert.deepEqual(readCampaign(autoKey), save);
  assert.equal(readCampaign(checkpointKey).minutes, 490);
  records.set(autoKey, "{}");
  assert.throws(() => readCampaign(autoKey));
  assert.equal(readCampaign("missing"), null);
});

function room(name, worker) {
  return [{ building: { ...buildings.find(b => b.name === name), level: 1 }, assignedSurvivorId: worker.id }];
}

test("specialists outperform substitutes and keep producing at zero stamina", () => {
  const [mason, elena, carter, ivy] = initialSurvivors;
  const output = (name, person) => calculateRoomProduction(room(name, person), [person], "none");
  const defense = person => calculateDefense([person], room("Watchtower", person), "none", 1, 100);
  assert.ok(defense(carter) > defense(mason));
  assert.ok(output("Garden", ivy).food > output("Garden", mason).food);
  assert.ok(output("Infirmary", elena).medicine > output("Infirmary", mason).medicine);
  assert.equal(output("Infirmary", { ...elena, stamina: 0 }).medicine, output("Infirmary",elena).medicine);
  assert.equal(skillLevel({ ...ivy, experience: 240 }), 5);
  assert.ok(output("Garden", { ...ivy, experience: 24 }).food > output("Garden", ivy).food);
});

test("research facilities have projects and produce their advertised resources", () => {
  const advanced = buildings.filter(b => b.research);
  assert.equal(advanced.length, 2);
  for (const b of advanced) assert.ok(projects.some(p => p.id === b.research));
  const worker = initialSurvivors[0];
  const result = calculateRoomProduction([...room("Greenhouse", worker), ...room("Recycling Plant", worker)], [worker], "none");
  assert.ok(result.food > 0 && result.fuel > 0 && result.materials > 0);
});

import { modeKey } from "./lib/campaign.ts";
test("each mode keeps its own campaign and checkpoint",()=>{
  const keys=["Campaign","Story","Sandbox"].flatMap(mode=>[modeKey(autoKey,mode),modeKey(checkpointKey,mode)]);
  assert.equal(new Set(keys).size,6);
  assert.equal(keys[0],autoKey);
  assert.equal(keys[1],checkpointKey);
});

import {capacity,workers,benefits} from "./lib/gameLogic.ts";
test("upgraded facilities support a second worker and exclude absent crew",()=>{
  const [a,b]=initialSurvivors;
  for(const building of buildings) {
    const one={...building,level:1}, two={...one,level:2};
    assert.equal(capacity(one),building.name==="Storage"?0:1);
    assert.equal(capacity(two),building.name==="Storage"?0:2);
    assert.notDeepEqual(benefits(one,[a]),benefits(two,[a]));
  }
  const slot={...room("Workshop",a)[0],assistantId:b.id};
  slot.building.level=2;
  assert.equal(calculateRoomProduction([slot],[a,b],"none").materials,1.8);
  assert.equal(calculateRoomProduction([slot],[b],"none").materials,0.9);
  assert.deepEqual(workers(slot,[a,{...b,assignment:"On Mission"}]),[a]);
  assert.deepEqual(workers({...slot,patientSurvivorId:b.id},[a,b]),[a]);
});
