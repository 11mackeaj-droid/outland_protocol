import type { Neighbor, Colony, Project, Crop } from "./community";
import type { Run, WorldSave, Point } from "./field";
import type { BasePath, MapMission, Mission, ResourceMap, Slot, Survivor } from "./types";

export const projects = [
  { id: "hydro", name: "Hydroponics", cost: 6, effect: "Food facilities produce 25% more food. Unlocks indoor Greenhouses." },
  { id: "steel", name: "Steel bracing", cost: 10, effect: "Permanent +6 defense." },
  { id: "mill", name: "Machine tools", cost: 14, effect: "Workshops and recycling produce 40% more materials. Unlocks Recycling Plants." },
  { id: "clinic", name: "Field surgery", cost: 20, effect: "Double infirmary healing. Requires Machine tools.", requires: "mill" },
  { id: "sensors", name: "Motion sensors", cost: 24, effect: "Halve mission injury odds. Requires Steel bracing.", requires: "steel" },
];

export type PlayMode = "Campaign" | "Story" | "Sandbox";
export function modeKey(key:string,mode:PlayMode) {
  return mode==="Campaign"?key:key+"."+mode.toLowerCase();
}
export type Campaign = {
  chapter?:number;
  family?:{adult:Survivor;ready:number}|null;
  walker?:string;
  run?: Run | null;
  field?: WorldSave;
  pin?: Point|null;
  lost?:string[];
  water?:number;
  groups?:Neighbor[];
  colonies?:Colony[];
  projectsPending?:Project[];
  crop?:Crop|null;
  lockers?:Record<string,ResourceMap>;
  slots: Slot[];
  survivors: Survivor[];
  minutes: number;
  missions: Mission[];
  barricade: boolean;
  wallIntegrity: number;
  baseLevel: number;
  basePath: BasePath;
  resources: ResourceMap;
  availableMissions: MapMission[];
  log: string[];
  research: number;
  unlocked: string[];
};

export const autoKey = "outland.v1.auto";
export const legacyKey="outland.v1.preSurvival";
export const checkpointKey = "outland.v1.checkpoint";

export function readCampaign(key: string): Campaign | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const data: Campaign = JSON.parse(raw);
  if (!Number.isInteger(data.minutes) || data.minutes % 10 || !Number.isFinite(data.research)
    || !Number.isFinite(data.wallIntegrity) || !Number.isInteger(data.baseLevel)
    || !["none", "farmstead", "industrial", "fortified"].includes(data.basePath)
    || typeof data.barricade !== "boolean"
    || ![data.survivors, data.slots, data.missions, data.availableMissions, data.log, data.unlocked].every(Array.isArray)
    || (!data.survivors.length && !data.lost?.length) || !data.survivors.every(s => s.name && Number.isFinite(s.experience))
    || !data.slots.some(s => s.id === "command")
    || ![data.resources.food, data.resources.materials, data.resources.fuel, data.resources.ammo, data.resources.medicine].every(Number.isFinite)) {
    throw new Error("Invalid campaign");
  }
  return data;
}

export function saveKeys(mode:PlayMode){
  return [modeKey(autoKey,mode),modeKey(checkpointKey,mode),...(mode==="Campaign"?[legacyKey]:[])];
}
