import type { BasePath, Building, BuiltBuilding, NightAttackResult, ResourceKey, ResourceMap, Slot, Survivor } from "./types";

export function formatGameTime(minutes: number) {
  const day = Math.floor(minutes / 1440) + 1;
  const timeMinutes = minutes % 1440;
  const hour = Math.floor(timeMinutes / 60);
  const minute = timeMinutes % 60;
  return { day, hour, minute, time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}

export function getThreat(hour: number) {
  if (hour >= 21 || hour < 5) return "HIGH";
  if (hour >= 18 || hour < 7) return "MEDIUM";
  return "LOW";
}

export function getBuildingLevel(slot: Slot) {
  return slot.building?.level ?? 0;
}

export function countBuilding(slots: Slot[], buildingName: string) {
  return slots.filter((slot) => slot.building?.name === buildingName).length;
}

export function countStaffedBuilding(slots: Slot[], survivors: Survivor[], buildingName: string) {
  return slots.filter(s=>s.building?.name===buildingName && workers(s,survivors).length).length;
}

export function capacity(b:BuiltBuilding) {
  if(b.type==="permanent" || b.name==="Storage") return 0;
  return b.level>=2 ? 2 : 1;
}
export function workers(slot:Slot, people:Survivor[]) {
  return people.filter(p=>(p.id===slot.assignedSurvivorId || p.id===slot.assistantId)
    && p.id!==slot.patientSurvivorId && p.assignment!=="On Mission" && p.health>0);
}
export function getActiveSlotWorker(slot:Slot, people:Survivor[]) {
  return workers(slot,people)[0]??null;
}

export function benefits(b:BuiltBuilding, team:Survivor[]) {
  const n=team.length, l=b.level;
  const bonus=(role:Survivor["specialty"])=>team.reduce((v,p)=>v+specialtyBonus(p,role),0);
  const out:Record<string,number>={};
  switch(b.name){
    case "Garden": out.food=(0.2+0.45*n+0.15*bonus("Farmer"))*l;break;
    case "Greenhouse": out.food=(0.35+0.5*n+0.15*bonus("Farmer"))*l;break;
    case "Workshop": out.materials=0.45*n*l;break;
    case "Recycling Plant": out.materials=0.35*n*l;out.fuel=0.05*n*l;break;
    case "Water Collector": out.food=0.08*l;out.water=(3+n)*l;break;
    case "Infirmary": out.medicine=(0.05*n+0.03*bonus("Medic"))*l;out.healing=(1+n)*l;break;
    case "Generator": out.fuel=n?-0.04:0;out.power=n?25+5*(l-1)+10*(n-1):0;break;
    case "Radio Room": out.research=l*n;break;
    case "Training Yard": out.defense=(4+4*n)*l;break;
    case "Watchtower": out.defense=(8+12*n+4*bonus("Guard"))*l;break;
    case "Sleeping Quarters": out.beds=2*l;out.rest=n?2+l*0.5:0;break;
    case "Storage": out.bulk=45*l;out.other=20*l;break;
  }
  return out;
}

export function getPathMultiplier(basePath: BasePath) {
  if (basePath === "farmstead") return { food: 1.25, materials: 1, defense: 1, healing: 1 };
  if (basePath === "fortified") return { food: 1, materials: 1, defense: 1.3, healing: 1 };
  if (basePath === "industrial") return { food: 1, materials: 1.25, defense: 1, healing: 1.1 };
  return { food: 1, materials: 1, defense: 1, healing: 1 };
}

export function skillLevel(person: Survivor) {
  return 1 + Math.min(4, Math.floor(person.experience / 24));
}

export function specialtyBonus(person: Survivor, role: Survivor["specialty"]) {
  return person.specialty === role ? 1 + (skillLevel(person) - 1) * 0.25 : 0;
}

export function calculateRoomProduction(slots: Slot[], survivors: Survivor[], basePath: BasePath): ResourceMap {
  const multiplier = getPathMultiplier(basePath);
  const production: ResourceMap = { food: 0, materials: 0, ammo: 0, fuel: 0, medicine: 0 };

  slots.forEach((slot) => {
    if (!slot.building) return;
    const out=benefits(slot.building,workers(slot,survivors));
    production.food+=(out.food||0)*(slot.building.name==="Water Collector"?1:multiplier.food);
    production.materials+=(out.materials||0)*multiplier.materials;
    production.fuel+=out.fuel||0;
    production.medicine+=out.medicine||0;
  });

  if (basePath === "farmstead") production.food += 0.35;
  return production;
}

export function calculateDefense(survivors: Survivor[], slots: Slot[], basePath: BasePath, baseLevel: number, wallIntegrity: number) {
  const multiplier = getPathMultiplier(basePath);
  let defense = 8 + baseLevel * 4 + Math.floor(wallIntegrity / 20);

  slots.forEach((slot) => {
    if (!slot.building) return;
    defense+=benefits(slot.building,workers(slot,survivors)).defense||0;
  });

  return Math.floor(defense * multiplier.defense);
}

export function getStorageCaps(slots: Slot[], baseLevel: number): ResourceMap {
  const storageLevels = slots.reduce((total, slot) => total + (slot.building?.name === "Storage" ? slot.building.level : 0), 0);
  const baseBonus = (baseLevel - 1) * 30;
  return {
    food: 75 + baseBonus + storageLevels * 45,
    materials: 75 + baseBonus + storageLevels * 45,
    ammo: 40 + baseBonus + storageLevels * 20,
    fuel: 40 + baseBonus + storageLevels * 20,
    medicine: 40 + baseBonus + storageLevels * 20,
  };
}

export function canAfford(resources: ResourceMap, cost: Partial<ResourceMap>) {
  return Object.entries(cost).every(([key, value]) => resources[key as ResourceKey] >= (value ?? 0));
}

export function payCost(resources: ResourceMap, cost: Partial<ResourceMap>) {
  const next = { ...resources };
  Object.entries(cost).forEach(([key, value]) => {
    next[key as ResourceKey] = Math.max(0, next[key as ResourceKey] - (value ?? 0));
  });
  return next;
}

export function canAffordBuilding(resources: ResourceMap, building: Building) {
  return canAfford(resources, building.cost);
}

export function payBuildingCost(resources: ResourceMap, building: Building) {
  return payCost(resources, building.cost);
}

export function getBuildingUpgradeCost(building: BuiltBuilding): Partial<ResourceMap> {
  const nextLevel = building.level + 1;
  return {
    materials: Math.ceil((building.cost.materials ?? 15) * nextLevel * 0.85),
    ammo: building.cost.ammo ? Math.ceil(building.cost.ammo * nextLevel * 0.75) : 0,
    fuel: building.cost.fuel ? Math.ceil(building.cost.fuel * nextLevel * 0.75) : 0,
    medicine: building.cost.medicine ? Math.ceil(building.cost.medicine * nextLevel * 0.75) : 0,
  };
}

export function getBaseUpgradeCost(baseLevel: number): Partial<ResourceMap> {
  const next = baseLevel + 1;
  return { materials: next * 45, food: next * 12, fuel: next >= 3 ? 8 : 3 };
}

export function clampResources(resources: ResourceMap, caps: ResourceMap): ResourceMap {
  return {
    food: Math.max(0, Math.min(resources.food, caps.food)),
    materials: Math.max(0, Math.min(resources.materials, caps.materials)),
    ammo: Math.max(0, Math.min(resources.ammo, caps.ammo)),
    fuel: Math.max(0, Math.min(resources.fuel, caps.fuel)),
    medicine: Math.max(0, Math.min(resources.medicine, caps.medicine)),
  };
}

export function raidForecast(minutes: number, defense: number) {
  const remaining = 1440 - ((minutes + 120) % 1440);
  const day = formatGameTime(minutes + remaining).day;
  // Every fourth night is a surge, followed by a quieter recovery night.
  const power = 36 + Math.min(24, Math.floor((day - 1) / 4) * 4) + ((day - 1) % 4) * 6;
  const wins = Math.min(35, Math.max(0, defense + 35 - power));
  return { remaining, day, power, chance: Math.round(100 * wins / 35) };
}

export function resolveNightAttack(defense: number, attackPower: number): NightAttackResult {
  const defenseRoll = defense + Math.floor(Math.random() * 35);
  return {
    happened: true,
    success: defenseRoll >= attackPower,
    message: defenseRoll >= attackPower
      ? `Night attack repelled. Defense ${defenseRoll} vs attack ${attackPower}.`
      : `Night attack breached the perimeter. Defense ${defenseRoll} vs attack ${attackPower}.`,
  };
}

export function formatCost(cost: Partial<ResourceMap>) {
  const entries = Object.entries(cost).filter(([, value]) => (value ?? 0) > 0);
  if (entries.length === 0) return "Free";
  return entries.map(([key, value]) => `${key.toUpperCase()} ${value}`).join(" • ");
}
