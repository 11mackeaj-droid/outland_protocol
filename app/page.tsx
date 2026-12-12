"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import Expedition, { Departure } from "../components/Expedition";
import Atlas from "../components/Atlas";
import { newRun, travel, type Point, type Run } from "../lib/field";
import Perimeter from "../components/Perimeter";
import { autoKey, checkpointKey, projects, readCampaign, type Campaign } from "../lib/campaign";
import { getActiveSlotWorker, specialtyBonus } from "../lib/gameLogic";
import BaseStatus from "../components/BaseStatus";
import BottomNav, { type Panel, type MainTab } from "../components/BottomNav";
import BuildModal from "../components/BuildModal";
import EventLog from "../components/EventLog";
import EventToasts, { type ToastMessage, type ToastType } from "../components/EventToasts";
import MapView from "../components/MapView";
import ShelterView from "../components/ShelterView";
import SideDrawer from "../components/SideDrawer";
import SurvivorPanel from "../components/SurvivorPanel";
import TopBar from "../components/TopBar";
import { initialSlots, initialSurvivors, scavengeLocations, startingResources } from "../lib/gameData";
import { calculateDefense, calculateRoomProduction, canAfford, canAffordBuilding, clampResources, formatGameTime, getBaseUpgradeCost, getBuildingUpgradeCost, getStorageCaps, payBuildingCost, payCost, raidForecast, resolveNightAttack } from "../lib/gameLogic";
import type { Assignment, BasePath, Building, MapMission, Mission, ResourceKey, ResourceMap, ScavengeLocation, Slot } from "../lib/types";

function generateMapMissions(currentMinute: number): MapMission[] {
  const positions = [
    { x: 18, y: 68, icon: "⌂" }, { x: 30, y: 30, icon: "⚙" }, { x: 74, y: 36, icon: "⛽" },
    { x: 70, y: 76, icon: "✚" }, { x: 50, y: 14, icon: "▲" }, { x: 84, y: 52, icon: "▣" },
  ];
  const shuffled = [...scavengeLocations].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 6).map((location, index) => ({ ...location, id: `${location.id}-${currentMinute}-${index}`, mapX: positions[index].x, mapY: positions[index].y, icon: positions[index].icon, expiresAtMinute: currentMinute + 720 }));
}

function assignmentForBuilding(buildingName?: string): Assignment {
  if (buildingName === "Greenhouse" || buildingName === "Garden" || buildingName === "Water Collector") return "Farming";
  if (buildingName === "Watchtower" || buildingName === "Training Yard") return "Guard Duty";
  if (buildingName === "Infirmary") return "Medical";
  if (buildingName === "Recycling Plant" || buildingName === "Workshop" || buildingName === "Generator" || buildingName === "Radio Room") return "Engineering";
  if (buildingName === "Sleeping Quarters") return "Resting";
  return "Unassigned";
}

export default function Home() {
  const [session, setSession] = useState<{ save: Campaign | null; blocked: boolean; id: number }>();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setSession({ save: readCampaign(autoKey), blocked: false, id: 0 });
      } catch {
        setSession({ save: null, blocked: true, id: 0 });
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  if (!session) return <main className="p-6">Opening shelter...</main>;
  return <Game key={session.id} {...session} restore={save => setSession({ save, blocked: false, id: session.id + 1 })} />;
}

function Game({ save, blocked, restore }: { save: Campaign | null; blocked: boolean; restore: (save: Campaign) => void }) {
  const [pin, mark] = useState<Point|null>(null);
  const [run, setRun] = useState<Run | null>(save?.run ?? null);
  const [research, setResearch] = useState(save?.research ?? 0);
  const [unlocked, setUnlocked] = useState<string[]>(save?.unlocked ?? []);
  const [saveError, setSaveError] = useState(blocked);
  const [activeTab, setActiveTab] = useState<MainTab>("shelter");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [slots, setSlots] = useState<Slot[]>(save?.slots ?? initialSlots);
  const [survivors, setSurvivors] = useState(save?.survivors ?? initialSurvivors);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [minutes, setMinutes] = useState(save?.minutes ?? 8 * 60);
  const [missions, setMissions] = useState<Mission[]>(save?.missions ?? []);
  const [speed, setSpeed] = useState(save ? 0 : 1);
  const [barricade, setBarricade] = useState(save?.barricade ?? false);
  const [wallIntegrity, setWallIntegrity] = useState(save?.wallIntegrity ?? 100);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [baseLevel, setBaseLevel] = useState(save?.baseLevel ?? 1);
  const [basePath, setBasePath] = useState<BasePath>(save?.basePath ?? "none");
  const [resources, setResources] = useState<ResourceMap>(save?.resources ?? startingResources);
  const [availableMissions, setAvailableMissions] = useState<MapMission[]>(() => save?.availableMissions ?? generateMapMissions(8 * 60));
  const [log, setLog] = useState<string[]>(save?.log ?? ["08:00 — Outland Protocol activated.", "08:00 — Shelter systems running on emergency reserves."]);

  const campaign = useMemo(() => ({
    slots, survivors, minutes, missions, barricade, wallIntegrity, baseLevel, basePath,
    resources, availableMissions, log, research, unlocked, run,
  }), [slots, survivors, minutes, missions, barricade, wallIntegrity, baseLevel, basePath,
    resources, availableMissions, log, research, unlocked, run]);

  useEffect(() => {
    if (blocked) return;
    try {
      localStorage.setItem(autoKey, JSON.stringify(campaign));
    } catch {
      queueMicrotask(() => setSaveError(true));
    }
  }, [campaign, blocked]);

  function checkpoint(load: boolean) {
    try {
      if (load) {
        const saved = readCampaign(checkpointKey);
        if (!saved) return pushToast("No checkpoint yet.", "warning");
        if (window.confirm("Replace current progress with the saved checkpoint?")) restore(saved);
      } else {
        if (localStorage.getItem(checkpointKey) && !window.confirm("Overwrite your checkpoint?")) return;
        localStorage.setItem(checkpointKey, JSON.stringify(campaign));
        pushToast("Checkpoint saved on this device.", "success");
      }
    } catch {
      pushToast("Checkpoint unavailable. Check browser storage.", "danger");
    }
  }

  const hourly = 1 + slots.reduce((sum, slot) => sum + (slot.building?.name === "Radio Room" && getActiveSlotWorker(slot, survivors) ? slot.building.level : 0), 0);
  function study(project: typeof projects[number]) {
    if (unlocked.includes(project.id) || research < project.cost || (project.requires && !unlocked.includes(project.requires))) return;
    setResearch(points => points - project.cost);
    setUnlocked(prev => [...prev, project.id]);
    addEvent(time + " - Research complete: " + project.name, "success");
  }

  const { day, hour, time } = formatGameTime(minutes);

  const storageCaps = useMemo(() => getStorageCaps(slots, baseLevel), [slots, baseLevel]);
  const roomProduction = useMemo(() => calculateRoomProduction(slots, survivors, basePath), [slots, survivors, basePath]);
  const defense = (unlocked.includes("steel") ? 6 : 0) + (barricade ? 12 : 0) + useMemo(() => calculateDefense(survivors, slots, basePath, baseLevel, wallIntegrity), [survivors, slots, basePath, baseLevel, wallIntegrity]);
  const resourceRates = useMemo<ResourceMap>(() => ({ food: roomProduction.food * (unlocked.includes("hydro") ? 1.25 : 1) - survivors.length * 0.15, materials: roomProduction.materials * (unlocked.includes("mill") ? 1.4 : 1), ammo: roomProduction.ammo, fuel: roomProduction.fuel, medicine: roomProduction.medicine }), [roomProduction, survivors.length, unlocked]);

  const farmingCount = slots.filter((slot) => ["Greenhouse", "Garden", "Water Collector"].includes(slot.building?.name ?? "") && slot.assignedSurvivorId).length;
  const guardCount = slots.filter((slot) => ["Watchtower", "Training Yard"].includes(slot.building?.name ?? "") && slot.assignedSurvivorId).length;
  const medicalCount = slots.filter((slot) => slot.building?.name === "Infirmary" && slot.assignedSurvivorId).length;
  const engineeringCount = slots.filter((slot) => ["Recycling Plant", "Workshop", "Generator", "Radio Room"].includes(slot.building?.name ?? "") && slot.assignedSurvivorId).length;

  function pushToast(message: string, type: ToastType = "info") {
    const id = crypto.randomUUID();
    setToasts((prev) => [{ id, message, type }, ...prev].slice(0, 5));
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 4500);
  }

  function addEvent(message: string, type: ToastType = "info") {
    setLog((prev) => [message, ...prev].slice(0, 80));
    pushToast(message, type);
  }

  function destroyRandomBuildingAfterBreach(eventTime: string, roll: () => number) {
    const destroyableSlots = slots.filter((slot) => slot.type !== "permanent" && slot.building);
    if (destroyableSlots.length === 0) {
      addEvent(`${eventTime} — The wall was breached, but there were no facilities left to destroy.`, "danger");
      return;
    }
    const destroyedSlot = destroyableSlots[Math.floor(roll() * destroyableSlots.length)];
    setSurvivors(prev => prev.map(person => person.id === destroyedSlot.assignedSurvivorId
      ? { ...person, assignment: "Unassigned" } : person));
    setSlots((prev) => prev.map((slot) => slot.id === destroyedSlot.id ? { ...slot, building: null, assignedSurvivorId: null, patientSurvivorId: null } : slot));
    addEvent(`${eventTime} — BREACH! ${destroyedSlot.building?.name} was destroyed and must be rebuilt.`, "danger");
  }

  function applyWallDamage(amount: number, eventTime: string, roll: () => number) {
    const next = Math.max(0, wallIntegrity - amount);
    setWallIntegrity(next || 35);
    if (!next) {
      destroyRandomBuildingAfterBreach(eventTime, roll);
      addEvent(eventTime + " - Wall collapsed. Emergency repairs restored 35 integrity.", "danger");
    } else {
      addEvent(eventTime + " - Wall lost " + amount + " integrity. " + next + "/100 left.", next <= 25 ? "danger" : "warning");
    }
  }

  function braceWall() {
    if (barricade || resources.materials < 8) return;
    setResources(prev => payCost(prev, { materials: 8 }));
    setBarricade(true);
    addEvent(time + " - Barricade ready. +12 defense for the next raid.", "success");
  }

  function repairWall() {
    if (resources.materials < 10 || wallIntegrity >= 100) return;
    setResources((prev) => clampResources({ ...prev, materials: Math.max(0, prev.materials - 10) }, storageCaps));
    setWallIntegrity((prev) => Math.min(100, prev + 25));
    addEvent(`${time} — Wall repaired by ${Math.min(25, 100 - wallIntegrity)} integrity.`, "success");
  }

  const tick = useEffectEvent((roll: () => number) => {
    const prevMinutes = minutes;
    const nextMinutes = prevMinutes + 10;
    const currentTime = formatGameTime(nextMinutes);
    if (!currentTime.minute) setResearch(prev => prev + hourly);
    const active = availableMissions.filter(m => m.expiresAtMinute > nextMinutes);
    if (active.length < 3) setAvailableMissions(generateMapMissions(nextMinutes));
    else if (active.length !== availableMissions.length) setAvailableMissions(active);

    setResources((prev) => clampResources({ food: prev.food + resourceRates.food, materials: prev.materials + resourceRates.materials, ammo: prev.ammo + resourceRates.ammo, fuel: prev.fuel + resourceRates.fuel, medicine: prev.medicine + resourceRates.medicine }, storageCaps));

    const completedMissions = missions.filter((mission) => mission.returnAtMinute > prevMinutes && mission.returnAtMinute <= nextMinutes);
    if (completedMissions.length > 0) {
      completedMissions.forEach((mission) => {
        const scout = survivors.find(person => person.id === mission.survivorId);
        const bonus = scout ? specialtyBonus(scout, "Scavenger") : 0;
        const failed = roll() < (mission.failureChance ?? 0);
        const injured = roll() < (mission.injuryChance ?? 0);
        if (!failed) {
          const loot = Object.entries(mission.loot).map(([key, value]) => ({
            key: key as ResourceKey,
            amount: Math.max(1, Math.floor(value * (1 + bonus * 0.25) * (0.6 + roll() * 0.8))),
          }));
          setResources(prev => {
            const next = { ...prev };
            for (const { key, amount } of loot) next[key] += amount;
            return clampResources(next, storageCaps);
          });
        }
        setSurvivors((prev) => prev.map((survivor) => survivor.id !== mission.survivorId ? survivor : { ...survivor, assignment: "Unassigned", experience: survivor.experience + 8, stamina: Math.max(0, survivor.stamina - (bonus ? 5 : 0) - (mission.risk === "High" ? 40 : mission.risk === "Medium" ? 28 : 18)), health: injured ? Math.max(15, survivor.health - 20) : survivor.health }));
        addEvent(failed ? `${currentTime.time} — ${mission.survivorName} returned from ${mission.locationName} empty-handed.` : injured ? `${currentTime.time} — ${mission.survivorName} returned injured from ${mission.locationName}.` : `${currentTime.time} — ${mission.survivorName} returned from ${mission.locationName} with supplies.`, failed || injured ? "warning" : "success");
      });
      setMissions((prev) => prev.filter((mission) => !completedMissions.some((completed) => completed.id === mission.id)));
    }

    setSurvivors((prev) => prev.map((survivor) => {
      if (survivor.assignment === "On Mission") return survivor;
      const assignedSlot = slots.find((slot) => slot.assignedSurvivorId === survivor.id);
      let staminaChange = survivor.assignment === "Unassigned" ? 0.8 : -0.15;
      if (assignedSlot?.building?.name === "Garden" || assignedSlot?.building?.name === "Greenhouse") staminaChange = -0.3;
      if (assignedSlot?.building?.name === "Workshop" || assignedSlot?.building?.name === "Recycling Plant") staminaChange = -0.4;
      if (assignedSlot?.building?.name === "Infirmary") staminaChange = -0.25;
      if (assignedSlot?.building?.name === "Watchtower") staminaChange = -0.35;
      if (assignedSlot?.building?.name === "Sleeping Quarters") staminaChange = 2.5;
      const role = assignedSlot?.building?.name;
      if (((role === "Garden" || role === "Greenhouse") && survivor.specialty === "Farmer") ||
          (role === "Watchtower" && survivor.specialty === "Guard") ||
          (role === "Infirmary" && survivor.specialty === "Medic")) staminaChange *= 1.25;
      const working = assignedSlot && survivor.stamina > 0 && staminaChange < 0;
      return { ...survivor, experience: survivor.experience + (working ? 1 : 0), stamina: Math.max(0, Math.min(100, survivor.stamina + staminaChange)) };
    }));

    setSurvivors((prevSurvivors) => prevSurvivors.map((survivor) => {
      if (survivor.assignment === "On Mission" || survivor.health >= 100) return survivor;
      const infirmarySlot = slots.find((slot) => slot.building?.name === "Infirmary" && slot.patientSurvivorId === survivor.id);
      if (!infirmarySlot) return survivor;
      const hasWorker = !!getActiveSlotWorker(infirmarySlot, survivors) && infirmarySlot.assignedSurvivorId !== survivor.id;
      const healingAmount = resources.medicine > 0 ? (hasWorker ? 2 : 1) : 0.1;
      return { ...survivor, health: Math.min(100, survivor.health + healingAmount * (unlocked.includes("clinic") ? 2 : 1)) };
    }));

    if (currentTime.hour === 22 && currentTime.minute === 0) {
      const attack = resolveNightAttack(defense, raidForecast(minutes, defense).power);
      setBarricade(false);
      const wallDamage = attack.success ? 5 + Math.floor(roll() * 8) : 18 + Math.floor(roll() * 18);
      applyWallDamage(wallDamage, currentTime.time, roll);
      const cost = attack.success ? { ammo: 2 } : { ammo: 4, food: 6, materials: 5 };
      setResources(prev => payCost(prev, cost));
      const home = survivors.filter(person => person.assignment !== "On Mission" && person.health > 15);
      const victim = !attack.success && home[Math.floor(roll() * home.length)];
      if (victim) {
        setSurvivors(prev => prev.map(person => person.id === victim.id
          ? { ...person, health: Math.max(15, person.health - 15) } : person));
      }
      const loss = attack.success ? "Up to 2 ammo spent." : "Lost up to 4 ammo, 6 food and 5 materials.";
      addEvent(currentTime.time + " - " + attack.message + " " + loss + (victim ? " " + victim.name + " was injured." : ""), attack.success ? "warning" : "danger");
    }
    setMinutes(nextMinutes);
  });

  useEffect(() => {
    if (!speed || run) return;
    const interval = setInterval(() => tick(Math.random), 1500 / speed);
    return () => clearInterval(interval);
  }, [speed, run]);

  function buildInSlot(building: Building) {
    if ((building.research && !unlocked.includes(building.research)) || !selectedSlot || selectedSlot.type === "permanent" || building.type !== selectedSlot.type || !canAffordBuilding(resources, building)) return;
    setResources((prev) => clampResources(payBuildingCost(prev, building), storageCaps));
    setSlots((prev) => prev.map((slot) => slot.id === selectedSlot.id ? { ...slot, building: { ...building, level: 1 }, assignedSurvivorId: null, patientSurvivorId: null } : slot));
    addEvent(`${time} — Built ${building.name} in ${selectedSlot.label}.`, "success");
    setSelectedSlot(null);
  }

  function upgradeBuilding(slotId: string) {
    const slot = slots.find((item) => item.id === slotId);
    if (!slot?.building || slot.building.level >= slot.building.maxLevel) return;
    const cost = getBuildingUpgradeCost(slot.building);
    if (!canAfford(resources, cost)) return;
    setResources((prev) => clampResources(payCost(prev, cost), storageCaps));
    setSlots((prev) => prev.map((item) => item.id === slotId && item.building ? { ...item, building: { ...item.building, level: item.building.level + 1 } } : item));
    addEvent(`${time} — Upgraded ${slot.building.name} to level ${slot.building.level + 1}.`, "success");
  }

  function upgradeBase(path: BasePath) {
    if (baseLevel >= 5 || survivors.length < 4) return;
    const cost = getBaseUpgradeCost(baseLevel);
    if (!canAfford(resources, cost)) return;
    setResources((prev) => clampResources(payCost(prev, cost), storageCaps));
    setBaseLevel((prev) => prev + 1);
    setBasePath(path);
    setSlots((prev) => prev.map((slot) => slot.id === "command" && slot.building ? { ...slot, building: { ...slot.building, level: slot.building.level + 1 } } : slot));
    addEvent(`${time} — Base upgraded to level ${baseLevel + 1}. Path set to ${path}.`, "success");
  }

  function assignSurvivorToSlot(slotId: string, survivorId: string | null) {
    const slot = slots.find((item) => item.id === slotId);
    setSlots((prev) => prev.map((item) => {
      if (item.id === slotId) return { ...item, assignedSurvivorId: survivorId };
      if (survivorId && item.assignedSurvivorId === survivorId) return { ...item, assignedSurvivorId: null };
      return item;
    }));
    if (slot?.assignedSurvivorId && slot.assignedSurvivorId !== survivorId) {
      setSurvivors(prev => prev.map(person => person.id === slot.assignedSurvivorId ? { ...person, assignment: "Unassigned" } : person));
    }
    if (survivorId && slot?.building) {
      const assignment = assignmentForBuilding(slot.building.name);
      setSurvivors((prev) => prev.map((person) => person.id === survivorId ? { ...person, assignment } : person));
      const survivor = survivors.find((person) => person.id === survivorId);
      if (survivor) addEvent(`${time} — ${survivor.name} assigned to ${slot.building.name}.`, "info");
    }
  }

  function assignPatientToInfirmary(slotId: string, survivorId: string | null) {
    setSlots((prev) => prev.map((slot) => {
      if (slot.id === slotId) return { ...slot, patientSurvivorId: survivorId };
      if (survivorId && slot.patientSurvivorId === survivorId) return { ...slot, patientSurvivorId: null };
      return slot;
    }));
    const survivor = survivors.find((person) => person.id === survivorId);
    if (survivor) addEvent(`${time} — ${survivor.name} admitted to the Infirmary.`, "info");
  }

  function startMission(location: ScavengeLocation, survivorId: string) {
    const survivor = survivors.find((person) => person.id === survivorId);
    if (!survivor) return;
    const mapLocation = location as MapMission;
    const mission: Mission = { id: `${location.id}-${survivor.id}-${Date.now()}`, survivorId: survivor.id, survivorName: survivor.name, locationName: location.name, departAtMinute: minutes, returnAtMinute: minutes + location.durationMinutes, loot: location.loot, risk: location.risk, injuryChance: (unlocked.includes("sensors") ? 0.5 : 1) * (location.risk === "High" ? 0.45 : location.risk === "Medium" ? 0.2 : 0.08), failureChance: location.risk === "High" ? 0.35 : location.risk === "Medium" ? 0.15 : 0.05, mapX: mapLocation.mapX, mapY: mapLocation.mapY, icon: mapLocation.icon };
    setMissions((prev) => [...prev, mission]);
    setSurvivors((prev) => prev.map((person) => person.id === survivorId ? { ...person, assignment: "On Mission" } : person));
    setSlots((prev) => prev.map((slot) => slot.assignedSurvivorId === survivorId ? { ...slot, assignedSurvivorId: null } : slot));
    addEvent(`${time} — ${survivor.name} departed for ${location.name}.`, "info");
  }

  function returnHome(trip: Run, rescue: boolean) {
    mark(trip.pin);
    setRun(null);
    setActiveTab("shelter");
    setSpeed(0);
    const haul = Object.values(trip.bag).reduce((sum, value) => sum + value, 0);
    if (!rescue) {
      setResources(prev => {
        const next = { ...prev };
        for (const key of Object.keys(next) as ResourceKey[]) next[key] += trip.bag[key];
        return clampResources(next, storageCaps);
      });
    }
    setSurvivors(prev => prev.map(s => {
      const actor = [trip.player, trip.buddy].find(a => a?.id === s.id);
      if (!actor) return s;
      return {
        ...s, health: Math.max(15, actor.hp - (rescue ? 15 : 0)),
        stamina: actor.stamina, experience: s.experience + trip.kills + (rescue ? 0 : trip.searched.length * 2),
      };
    }));
    addEvent(time + (rescue ? " - Rescued. Supplies lost." : " - Returned with " + haul + " supplies before storage limits.") +
      " " + trip.kills + " zombies defeated.", rescue ? "warning" : "success");
  }

  if (run) return <Expedition slots={slots} wall={wallIntegrity} hour={hour} initial={run} people={survivors} save={setRun} finish={returnHome} />;

  return (
    <main className="game-shell flex h-dvh flex-col bg-[#202932] text-zinc-100">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-3 pb-2 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <div>
          <h1 className="text-[10px] font-bold uppercase tracking-[.2em] text-amber-200">Outland Protocol</h1>
          <p className="font-bold tabular-nums">Day {day} &middot; {time}</p>
        </div>
        <div className="flex gap-1">
          {[0,1,2,4].map(rate => <button key={rate} aria-pressed={speed === rate}
            className="min-h-10 min-w-9 rounded-lg px-2 text-xs font-bold text-zinc-300 hover:bg-white/10 aria-pressed:bg-amber-300 aria-pressed:text-black"
            onClick={() => setSpeed(rate)}>{rate ? rate + "×" : speed ? "Pause" : "Paused"}</button>)}
        </div>
      </header>
      {saveError && <p className="text-center text-xs text-red-300">Autosave unavailable</p>}
      {activeTab === "shelter" ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl space-y-2 px-2 pb-2">
            <TopBar compact={() => setPanel("Supplies")} resources={resources} resourceRates={resourceRates} storageCaps={storageCaps} />
            <Perimeter minutes={minutes} defense={defense} wall={wallIntegrity} open={() => setPanel("Defense")} />
            <ShelterView speed={speed} slots={slots} survivors={survivors} resources={resources} baseLevel={baseLevel} basePath={basePath} hour={hour} openDefense={() => setPanel("Defense")} wallIntegrity={wallIntegrity} onSelectSlot={setSelectedSlot} onAssignSurvivor={assignSurvivorToSlot} onAssignPatient={assignPatientToInfirmary} onUpgradeBuilding={upgradeBuilding} onUpgradeBase={upgradeBase} />
          </div>
        </div>
      ) : <div className="relative min-h-0 flex-1"><MapView survivors={survivors} missions={missions} availableMissions={availableMissions} currentMinute={minutes} onStartMission={startMission} /></div>}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} open={setPanel} />
      <EventToasts toasts={toasts} />
      <SideDrawer title={panel ?? ""} open={!!panel} onClose={() => setPanel(null)}>
        {panel === "Explore" && <Departure people={survivors} start={(player, buddy, inside) => {
          setPanel(null);
          const trip=newRun(player,buddy);
          trip.pin=pin;
          if(inside) travel(trip,true);
          setRun(trip);
        }} />}
        {panel === "World map" && <Atlas pin={pin} mark={mark} />}
        {panel === "Menu" && <div className="space-y-4">
          <button className="action" onClick={() => setPanel("World map")}>World map</button>
          <button className="action" onClick={() => setPanel("Research")}>Research / {research} RP</button>
          <button className="action" onClick={() => setPanel("Log")}>Event log</button>
          <button className="action" onClick={() => setPanel("Supplies")}>Supply details</button>
          <button className="action" onClick={() => setPanel("Defense")}>Manage defense</button>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className={saveError ? "text-red-300" : "text-zinc-400"}>{saveError ? "Autosave unavailable" : "Autosave on this device"}{!speed && " / Paused"}</span>
            <div className="flex gap-2">
              <button className="rounded-lg bg-zinc-800 p-2" onClick={() => checkpoint(false)}>Save checkpoint</button>
              <button className="rounded-lg bg-zinc-800 p-2" onClick={() => checkpoint(true)}>Load checkpoint</button>
            </div>
          </div>
        </div>}
        {panel === "Research" && <>
            <h3 className="font-bold text-teal-200">Research &middot; {research} RP &middot; +{hourly}/hour &middot; {unlocked.length}/{projects.length}</h3>
            <p className="my-3 text-sm text-zinc-400">Earn one point each game hour. Staff a Radio Room for one extra point per room level.</p>
            <div className="grid gap-2 ">
              {projects.map(project => {
                const done = unlocked.includes(project.id);
                const locked = project.requires && !unlocked.includes(project.requires);
                return <button key={project.id} onClick={() => study(project)} disabled={done || !!locked || research < project.cost}
                  className="rounded-xl border border-teal-600 bg-teal-950/30 p-3 text-left disabled:border-zinc-800 disabled:bg-zinc-900">
                  <strong>{project.name}</strong>
                  <span className="float-right text-sm text-teal-300">{done ? "Active" : (locked ? "Locked - " : "") + project.cost + " RP"}</span>
                  <p className="mt-1 text-sm text-zinc-400">{project.effect}</p>
                </button>;
              })}
            </div>
        </>}
        {panel === "Defense" && <BaseStatus minutes={minutes} defense={defense} wallIntegrity={wallIntegrity} materials={resources.materials} ready={barricade} brace={braceWall} onRepairWall={repairWall} />}
        {panel === "Supplies" && <TopBar resources={resources} resourceRates={resourceRates} storageCaps={storageCaps} />}
        {panel === "People" && <SurvivorPanel survivors={survivors} />}
        {panel === "Log" && <EventLog log={log} farmingCount={farmingCount} guardCount={guardCount} medicalCount={medicalCount} engineeringCount={engineeringCount} />}
      </SideDrawer>
      <BuildModal unlocked={unlocked} selectedSlot={selectedSlot} resources={resources} onClose={() => setSelectedSlot(null)} onBuild={buildInSlot} />
    </main>
  );
}
