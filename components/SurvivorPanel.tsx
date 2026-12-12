import {bondName,wishes} from "../lib/community";
import {Portrait} from "./CommunityLife";
import type { Survivor } from "../lib/types";

import { skillLevel } from "../lib/gameLogic";

const traits = {
  Scavenger: "Daring. Finds more loot but spends 5 extra stamina per trip.",
  Farmer: "Patient. Grows extra food.",
  Guard: "Vigilant. Adds watchtower defense.",
  Medic: "Meticulous. Makes extra medicine.",
};

type Props = { slots:import("../lib/types").Slot[];complete:(id:string)=>void; survivors: Survivor[] };

function staffingBonus(survivor: Survivor) {
  if (survivor.assignment === "Farming") return "Tending the food supply.";
  if (survivor.assignment === "Guard Duty") return "Defense staffing bonus when assigned to Watchtower or Training Yard.";
  if (survivor.assignment === "Medical") return "Healing and medicine bonus when assigned to Infirmary.";
  if (survivor.assignment === "Engineering") return "Operating shelter equipment.";
  if (survivor.assignment === "Resting") return "Stamina recovery bonus in Sleeping Quarters.";
  if (survivor.assignment === "On Mission") return "Away from base until mission return.";
  return "No current building bonus. Assign them to a room by walking up to a facility.";
}

function statusColor(value: number) {
  if (value <= 30) return "bg-red-500";
  if (value <= 60) return "bg-amber-500";
  return "bg-green-500";
}

export default function SurvivorPanel({ survivors,slots,complete }: Props) {
  return (
    <aside className="space-y-3">
      <p className="text-sm text-zinc-400">Earn 1 XP per shift tick or 8 per trip. Tap a survivor for skills.</p>
      {survivors.map((survivor) => (
        <details key={survivor.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
          <summary className="flex items-center justify-between gap-2">
            <div><p className="font-bold"><Portrait person={survivor}/> {survivor.name}</p><p className="text-xs text-zinc-500">{survivor.specialty} / Rank {skillLevel(survivor)}</p></div>
            <span className="rounded-full bg-zinc-800 px-2 py-1 text-xs text-zinc-300">{survivor.assignment}</span>
          <span className="text-xs text-zinc-300">{Math.floor(survivor.health)} HP<br/>{Math.floor(survivor.stamina)} STA</span></summary>
          <p className="text-sm">{survivor.biography} Morale {Math.floor(survivor.morale??75)}%</p>
          <div className="mt-3 space-y-1 rounded-lg bg-black/30 p-3 text-sm">
            <b className="text-teal-300">Loyalty {survivor.loyalty??50}% / Double work XP at 70%</b>
            {survivor.memory && <p>{survivor.memory}</p>}
            {survivors.filter(p=>p.id!==survivor.id).map(p=><p key={p.id}>{p.name} / {bondName(survivor.bonds?.[p.id]??0)} ({survivor.bonds?.[p.id]??0})</p>)}
            <h4 className="pt-2 text-amber-200">{wishes[survivor.specialty][0]}</h4>
            <p>{wishes[survivor.specialty][survivor.storyDone?3:1]}</p>
            {!survivor.storyDone && <button className="action" disabled={!slots.some(s=>s.building?.name===wishes[survivor.specialty][2] && (s.assignedSurvivorId===survivor.id || s.assistantId===survivor.id))} onClick={()=>complete(survivor.id)}>Assign to {wishes[survivor.specialty][2]}, then finish story / +20 loyalty</button>}
          </div>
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
