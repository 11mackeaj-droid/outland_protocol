"use client";

import PixelWorld from "./PixelWorld";
import { plots } from "../lib/pixelWorld";
import { useState } from "react";
import { basePathInfo } from "../lib/gameData";
import { canAfford, formatCost, getBaseUpgradeCost, getBuildingUpgradeCost } from "../lib/gameLogic";
import type { BasePath, ResourceMap, Slot, Survivor } from "../lib/types";

type Props = {
  speed: number;
  construction:import("../lib/community").Project[];
  slots: Slot[];
  survivors: Survivor[];
  resources: ResourceMap;
  baseLevel: number;
  basePath: BasePath;
  hour: number;
  openDefense: () => void;
  wallIntegrity: number;
  onSelectSlot: (slot: Slot) => void;
  onAssignSurvivor: (slotId: string, survivorId: string | null) => void;
  onAssignPatient: (slotId: string, survivorId: string | null) => void;
  onUpgradeBuilding: (slotId: string) => void;
  onUpgradeBase: (path: BasePath) => void;
};

function roomOutput(slot: Slot, workerActive: boolean) {
  if (!slot.building) return "Empty build slot";
  const level = slot.building.level;
  if (slot.building.name === "Garden") return workerActive ? `Lv${level} food production staffed` : `Lv${level} passive food`;
  if (slot.building.name === "Workshop") return workerActive ? `Lv${level} materials production` : "Needs engineer";
  if (slot.building.name === "Infirmary") return workerActive ? `Lv${level} staffed healing` : "Patient healing room";
  if (slot.building.name === "Watchtower") return workerActive ? `Lv${level} staffed defense` : `Lv${level} passive defense`;
  if (slot.building.name === "Sleeping Quarters") return workerActive ? `Lv${level} rest recovery` : "Assign survivor to rest";
  return `Lv${level} • ${slot.building.effect}`;
}
export default function ShelterView({ construction, speed, slots, survivors, resources, baseLevel, basePath, hour, openDefense, wallIntegrity, onSelectSlot, onAssignSurvivor, onAssignPatient, onUpgradeBuilding, onUpgradeBase }: Props) {
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const selectedSlot = slots.find((slot) => slot.id === selectedSlotId) || null;
  const selectedWorker = survivors.find((s) => s.id === selectedSlot?.assignedSurvivorId);
  const workerActive = !!selectedWorker && selectedWorker.assignment !== "On Mission" && selectedWorker.stamina > 0 && selectedWorker.health > 0;
  const canStaff = !!selectedSlot?.building && selectedSlot.type !== "permanent" && selectedSlot.building.name !== "Storage";
  const availableWorkers = survivors.filter((survivor) => survivor.id === selectedSlot?.assignedSurvivorId || (survivor.assignment !== "On Mission" && survivor.stamina > 0 && survivor.health > 0));
  const availablePatients = survivors.filter((survivor) => survivor.id === selectedSlot?.patientSurvivorId || survivor.health < 100 || !!survivor.needs?.infection);
  const baseUpgradeCost = getBaseUpgradeCost(baseLevel);
  const canUpgradeBase = baseLevel < 5 && survivors.length >= 4 && canAfford(resources, baseUpgradeCost);
  const buildingUpgradeCost = selectedSlot?.building ? getBuildingUpgradeCost(selectedSlot.building) : null;
  const canUpgradeBuilding = !!selectedSlot?.building && selectedSlot.type !== "permanent" && selectedSlot.building.level < selectedSlot.building.maxLevel && !!buildingUpgradeCost && canAfford(resources, buildingUpgradeCost);

  return (
    <section className="village" aria-label="Shelter">
      <PixelWorld slots={slots} survivors={survivors} speed={speed} hour={hour} wall={wallIntegrity} />
      {slots.map(slot => {
        const [x,y] = plots[slot.id];
        const pending=construction.find(job=>job.slot===slot.id);
        const name = slot.building?.name;
        const label = name === "Command Center" ? "Lodge" : name ?? (slot.type === "exterior" ? "Outdoor" : "Indoor");
        return (
          <button key={slot.id} className="plot" disabled={!!pending} aria-label={name ? "Manage " + name : "Build in " + slot.label}
            style={{ left: x / 2.4 + "%", top: (y + 4) / 2.5 + "%" }}
            onClick={() => name ? setSelectedSlotId(slot.id) : onSelectSlot(slot)}>
            <span>{pending?"Building...":label}</span>
          </button>
        );
      })}
      <button className="gate" aria-label="Manage gate and defenses" onClick={openDefense}>Gate</button>
      {selectedSlot && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:items-center sm:p-4">
          <div className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-xs uppercase text-zinc-500">Shelter</p><h3 className="text-xl font-bold">{selectedSlot.building?.name || selectedSlot.label}</h3></div><button onClick={() => setSelectedSlotId(null)} className="min-h-10 rounded-xl bg-zinc-800 px-4 py-2 text-sm font-semibold">Close</button></div>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><p className="text-xs uppercase text-zinc-500">Status</p><p className={workerActive ? "font-semibold text-green-300" : "font-semibold text-amber-300"}>{roomOutput(selectedSlot, workerActive)}</p>{selectedSlot.building && <p className="mt-1 text-xs text-zinc-500">{selectedSlot.building.effect}</p>}</div>
              {!selectedSlot.building && <button onClick={() => { onSelectSlot(selectedSlot); setSelectedSlotId(null); }} className="w-full rounded-xl border border-amber-700 bg-amber-950 px-3 py-3 font-semibold text-amber-200">Build Here</button>}
              {selectedSlot.type === "permanent" && (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                  <div><p className="text-xs uppercase text-zinc-500">Command Path</p><p className="font-semibold text-amber-300">{basePathInfo[basePath].label}</p><p className="text-xs text-zinc-500">{basePathInfo[basePath].bonus}</p></div>
                  <p className="text-xs text-zinc-400">Next base upgrade cost: {formatCost(baseUpgradeCost)}</p>
                  <div className="grid gap-2">
                    {(["farmstead", "fortified", "industrial"] as BasePath[]).map((path) => <button key={path} disabled={!canUpgradeBase} onClick={() => onUpgradeBase(path)} className="rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left disabled:opacity-40"><p className="font-bold">Upgrade to Level {baseLevel + 1}: {basePathInfo[path].label}</p><p className="text-xs text-zinc-400">{basePathInfo[path].bonus}</p></button>)}
                  </div>
                  {survivors.length < 4 && <p className="text-xs text-red-300">Need 4 survivors to upgrade the main base.</p>}
                </div>
              )}
              {canStaff && <div><label className="text-xs uppercase text-zinc-500">{selectedSlot.building?.name === "Infirmary" ? "Medical Worker" : "Staff"}</label><select value={selectedSlot.assignedSurvivorId || ""} onChange={(e) => onAssignSurvivor(selectedSlot.id, e.target.value || null)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-3 text-base text-zinc-100"><option value="">No staff</option>{availableWorkers.map((survivor) => <option key={survivor.id} value={survivor.id}>{survivor.name} — {survivor.specialty}</option>)}</select></div>}
              {selectedSlot.building?.name === "Infirmary" && <div><label className="text-xs uppercase text-zinc-500">Patient</label><select value={selectedSlot.patientSurvivorId || ""} onChange={(e) => onAssignPatient(selectedSlot.id, e.target.value || null)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-3 text-base text-zinc-100"><option value="">No patient</option>{availablePatients.map((survivor) => <option key={survivor.id} value={survivor.id}>{survivor.name} — HP {Math.floor(survivor.health)}%</option>)}</select></div>}
              {selectedSlot.building && selectedSlot.type !== "permanent" && <button disabled={!canUpgradeBuilding} onClick={() => onUpgradeBuilding(selectedSlot.id)} className="w-full rounded-xl border border-amber-700 bg-amber-950 px-3 py-3 font-semibold text-amber-200 disabled:opacity-40">Upgrade Building {selectedSlot.building.level < selectedSlot.building.maxLevel && buildingUpgradeCost ? `— ${formatCost(buildingUpgradeCost)}` : "— Max Level"}</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
