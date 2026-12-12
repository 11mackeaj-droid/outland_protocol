import { Output } from "./Output";
import { buildings } from "../lib/gameData";
import { canAffordBuilding, formatCost } from "../lib/gameLogic";
import type { Building, ResourceMap, Slot } from "../lib/types";

type Props = { sandbox:boolean; unlocked: string[]; selectedSlot: Slot | null; resources: ResourceMap; onClose: () => void; onBuild: (building: Building) => void };

export default function BuildModal({ sandbox, unlocked, selectedSlot, resources, onClose, onBuild }: Props) {
  if (!selectedSlot || selectedSlot.type === "permanent") return null;
  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/70 p-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] md:items-center md:p-4">
      <div className="max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div><h2 className="text-lg font-bold">Build in {selectedSlot.label}</h2><p className="text-sm text-zinc-500">Slot type: {selectedSlot.type}</p></div>
          <button onClick={onClose} className="min-h-11 rounded-xl bg-zinc-800 px-4 py-2 text-sm font-semibold">Close</button>
        </div>
        <p className="mb-3 text-sm text-teal-200">{sandbox?"Instant and free.":"60 game minutes, or 30 with Engineering staffed. Close panels to advance time."} No stamina needed. Return to the building to upgrade.</p>
        <div className="grid gap-2">
          {buildings.filter((building) => building.type === selectedSlot.type).map((building) => {
            const locked = building.research && !unlocked.includes(building.research);
            const affordable = sandbox || !locked && canAffordBuilding(resources, building);
            return (
              <button key={building.name} disabled={!affordable} onClick={() => onBuild(building)} className={`rounded-xl border p-3 text-left ${affordable ? "border-zinc-700 bg-zinc-900 hover:border-amber-500" : "border-zinc-800 bg-zinc-900/50 opacity-45"}`}>
                <div className="flex items-start justify-between gap-3"><div><p className="font-bold">{building.name}</p><p className="mt-1 text-sm text-zinc-400">{building.effect}</p></div><span className="rounded-full bg-zinc-950 px-2 py-1 text-xs text-zinc-400">Max Lv{building.maxLevel}</span></div>
                <Output building={{...building,level:1}}/>
                <p className="mt-2 text-xs text-amber-300">{sandbox?"Free":locked ? "Research " + (building.research === "hydro" ? "Hydroponics" : "Machine tools") : formatCost(building.cost)}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
