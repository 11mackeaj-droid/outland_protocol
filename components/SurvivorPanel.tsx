import type { Survivor } from "../lib/types";

import { skillLevel } from "../lib/gameLogic";

const traits = {
  Scavenger: "Daring. Finds more loot but spends 5 extra stamina per trip.",
  Farmer: "Patient. Grows extra food but spends 25% more stamina gardening.",
  Guard: "Vigilant. Adds watchtower defense but spends 25% more stamina on watch.",
  Medic: "Meticulous. Makes extra medicine but spends 25% more stamina in the infirmary.",
};

type Props = { survivors: Survivor[] };

function staffingBonus(survivor: Survivor) {
  if (survivor.assignment === "Farming") return "Tending the food supply.";
  if (survivor.assignment === "Guard Duty") return "Defense staffing bonus when assigned to Watchtower or Training Yard.";
  if (survivor.assignment === "Medical") return "Healing and medicine bonus when assigned to Infirmary.";
  if (survivor.assignment === "Engineering") return "Operating shelter equipment.";
  if (survivor.assignment === "Resting") return "Stamina recovery bonus in Sleeping Quarters.";
  if (survivor.assignment === "On Mission") return "Away from base until mission return.";
  return "No current building bonus. Assign them to a room from the Shelter view.";
}

function statusColor(value: number) {
  if (value <= 30) return "bg-red-500";
  if (value <= 60) return "bg-amber-500";
  return "bg-green-500";
}

export default function SurvivorPanel({ survivors }: Props) {
  return (
    <aside className="space-y-3">
      <p className="text-sm text-zinc-400">Earn 1 XP per shift tick or 8 per trip. Tap a survivor for skills.</p>
      {survivors.map((survivor) => (
        <details key={survivor.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
          <summary className="flex items-center justify-between gap-2">
            <div><p className="font-bold">{survivor.name}</p><p className="text-xs text-zinc-500">{survivor.specialty} / Rank {skillLevel(survivor)}</p></div>
            <span className="rounded-full bg-zinc-800 px-2 py-1 text-xs text-zinc-300">{survivor.assignment}</span>
          <span className="text-xs text-zinc-300">{Math.floor(survivor.health)} HP<br/>{Math.floor(survivor.stamina)} STA</span></summary>
          <p className="text-sm">{survivor.biography} Morale {Math.floor(survivor.morale??75)}%</p>
          {survivor.needs && <p className="text-xs">{Object.entries(survivor.needs).map(([k,v])=>k+" "+Math.round(v)).join(" / ")}</p>}
          <p className="mt-2 text-sm text-amber-200">{traits[survivor.specialty]}</p>
          <p className="mt-1 text-xs text-zinc-300">Rank {skillLevel(survivor)} / 5 {skillLevel(survivor) < 5 && " - " + survivor.experience % 24 + " / 24 XP"}</p>
          <div className="mt-3 grid gap-2">
            <div><p className="mb-1 text-xs text-zinc-500">Health {Math.floor(survivor.health)}%</p><div className="h-2 rounded-full bg-zinc-800"><div className={`h-2 rounded-full ${statusColor(survivor.health)}`} style={{ width: `${survivor.health}%` }} /></div></div>
            <div><p className="mb-1 text-xs text-zinc-500">Stamina {Math.floor(survivor.stamina)}%</p><div className="h-2 rounded-full bg-zinc-800"><div className={`h-2 rounded-full ${statusColor(survivor.stamina)}`} style={{ width: `${survivor.stamina}%` }} /></div></div>
          </div>
          <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-amber-200">{staffingBonus(survivor)}</p>
        </details>
      ))}
    </aside>
  );
}
