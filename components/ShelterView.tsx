"use client";

import HavenPlan from "./HavenPlan";
import {districtsByLevel} from "../lib/field";
import {Output} from "./Output";
import {capacity,workers} from "../lib/gameLogic";
import { basePathInfo } from "../lib/gameData";
import { canAfford, formatCost, getBaseUpgradeCost, getBuildingUpgradeCost } from "../lib/gameLogic";
import type { BasePath, ResourceMap, Slot, Survivor } from "../lib/types";

type Props = {
  sandbox:boolean;
  selectedSlotId:string|null;
  close:()=>void;
  slots: Slot[];
  survivors: Survivor[];
  resources: ResourceMap;
  baseLevel: number;
  basePath: BasePath;
  onSelectSlot: (slot: Slot) => void;
  onAssignSurvivor: (slotId: string, survivorId: string | null, second?:boolean) => void;
  onAssignPatient: (slotId: string, survivorId: string | null) => void;
  onUpgradeBuilding: (slotId: string) => void;
  onUpgradeBase: (path: BasePath) => void;
};

export default function ShelterView({ sandbox, selectedSlotId, close, slots, survivors, resources, baseLevel, basePath, onSelectSlot, onAssignSurvivor, onAssignPatient, onUpgradeBuilding, onUpgradeBase }: Props) {
  const selectedSlot = slots.find((slot) => slot.id === selectedSlotId) || null;
  const team=selectedSlot?workers(selectedSlot,survivors):[];
  const positions=selectedSlot?.building?capacity(selectedSlot.building):0;
  const availableWorkers=survivors.filter(p=>p.assignment!=="On Mission" && p.health>0);
  const availablePatients=availableWorkers.filter(p=>p.id===selectedSlot?.patientSurvivorId || (p.assignment==="Unassigned" && (p.health<100 || p.needs?.infection)));
  const baseUpgradeCost = getBaseUpgradeCost(baseLevel);
  const required=Math.min(4,baseLevel+1);
  const district=districtsByLevel.find(d=>d.level===baseLevel+1);
  const canUpgradeBase = !!district && (sandbox || (survivors.length >= required && canAfford(resources, baseUpgradeCost)));
  const buildingUpgradeCost = selectedSlot?.building ? getBuildingUpgradeCost(selectedSlot.building) : null;
  const canUpgradeBuilding = !!selectedSlot?.building && selectedSlot.type !== "permanent" && selectedSlot.building.level < selectedSlot.building.maxLevel && !!buildingUpgradeCost && (sandbox || canAfford(resources, buildingUpgradeCost));

  return (
    <section>
      {selectedSlot && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:items-center sm:p-4">
          <div className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-xs uppercase text-zinc-500">Haven</p><h3 className="text-xl font-bold">{selectedSlot.building?.name || selectedSlot.label}</h3></div><button onClick={() => close()} className="min-h-10 rounded-xl bg-zinc-800 px-4 py-2 text-sm font-semibold">Close</button></div>
            <div className="space-y-3 text-sm">
              {selectedSlot.building && selectedSlot.type!=="permanent" && <Output building={selectedSlot.building} team={team}/>}
              {!selectedSlot.building && <button onClick={() => { onSelectSlot(selectedSlot); close(); }} className="w-full rounded-xl border border-amber-700 bg-amber-950 px-3 py-3 font-semibold text-amber-200">Build Here</button>}
              {selectedSlot.type === "permanent" && (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                  <div><p className="text-xs uppercase text-zinc-500">Command Path</p><p className="font-semibold text-amber-300">{basePathInfo[basePath].label}</p><p className="text-xs text-zinc-500">{basePathInfo[basePath].bonus}</p></div>
                  <h4 className="font-bold">Haven / Level {baseLevel} of 5</h4>
                  <HavenPlan slots={slots} level={baseLevel}/>
                  <div className="grid gap-1">{districtsByLevel.map(d=><div key={d.level} className={d.level<=baseLevel?"text-teal-300":d===district?"text-amber-200":"text-zinc-400"}>
                    {d.level<=baseLevel?"Open":"Lv "+d.level} / {d.name} &middot; {d.plots.length} plots
                    {d.level<=baseLevel && <small className="block">{d.way}</small>}
                  </div>)}</div>
                  {district?<><div className="rounded-lg bg-amber-950/50 p-3 text-amber-100">
                    <b>Unlock {district.name}</b><p>{district.way}</p>
                    <p>{district.plots.filter(p=>p[3]==="interior").length} indoor / {district.plots.filter(p=>p[3]==="exterior").length} outdoor plots</p>
                    <p>+1 bed and +30 capacity per resource</p>
                  </div>
                  <p>Choose a path for the new level. It replaces your current bonus.</p>
                  <p className="text-xs text-zinc-300">Next base upgrade cost: {sandbox?"Free":formatCost(baseUpgradeCost)}</p>
                  <div className="grid gap-2">
                    {(["farmstead", "fortified", "industrial"] as BasePath[]).map((path) => <button key={path} disabled={!canUpgradeBase} onClick={() => onUpgradeBase(path)} className="rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left disabled:opacity-40"><p className="font-bold">Upgrade to Level {baseLevel + 1}: {basePathInfo[path].label}</p><p className="text-xs text-zinc-400">{basePathInfo[path].bonus}</p></button>)}
                  </div>
                  {!sandbox && survivors.length<required && <p className="text-red-300">Need {required} survivors to expand.</p>}
                  {!sandbox && !canAfford(resources,baseUpgradeCost) && <p className="text-red-300">Gather the remaining supplies to expand.</p>}
                  </>:<p className="text-teal-200">Maximum level reached. All four districts are open.</p>}
                </div>
              )}
              {positions>0 && <><p className="text-xs text-zinc-400">Camp work uses no stamina. Assigning someone here ends their previous duty or treatment.</p>
              {["assignedSurvivorId","assistantId"].slice(0,positions).map((k,i)=>{
                const id=selectedSlot[k as "assignedSurvivorId"|"assistantId"];
                return <label key={k} className="block">{selectedSlot.building?.name==="Sleeping Quarters"?"Sleeper":"Worker"} {i+1}
                  <select className="block w-full bg-zinc-800 rounded-lg p-3" value={id??""} onChange={e=>onAssignSurvivor(selectedSlot.id,e.target.value||null,i===1)}>
                    <option value="">Unassigned</option>{availableWorkers.filter(p=>p.id===id || !team.includes(p)).map(p=><option key={p.id} value={p.id}>{p.name} / {p.specialty} / {p.assignment}</option>)}
                  </select></label>
              })}</>}
              {selectedSlot.building?.name === "Infirmary" && <div><label className="text-xs uppercase text-zinc-500">Patient (unassigned only)</label><select value={selectedSlot.patientSurvivorId || ""} onChange={(e) => onAssignPatient(selectedSlot.id, e.target.value || null)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-3 text-base text-zinc-100"><option value="">No patient</option>{availablePatients.map((survivor) => <option key={survivor.id} value={survivor.id}>{survivor.name} — HP {Math.floor(survivor.health)}%</option>)}</select></div>}
              {selectedSlot.building && selectedSlot.type !== "permanent" && <button disabled={!canUpgradeBuilding} onClick={() => onUpgradeBuilding(selectedSlot.id)} className="w-full rounded-xl border border-amber-700 bg-amber-950 px-3 py-3 font-semibold text-amber-200 disabled:opacity-40">Upgrade now {selectedSlot.building.level < selectedSlot.building.maxLevel && buildingUpgradeCost ? `— ${sandbox?"Free":formatCost(buildingUpgradeCost)}` : "— Max Level"}</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
