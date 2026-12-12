"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import Expedition, { Departure } from "../components/Expedition";
import { allocateStorage, neighbors, recruit, simulateGroup, type Neighbor, type Colony, type Crop, type Project } from "../lib/community";
import Atlas from "../components/Atlas";
import {eastPlots,sharedTime} from "../lib/community";
import { march, nextStoryChapter, gear, blocked as blockedAt, sites, keepWorld, restoreWorld, type WorldSave, newRun, type Point, type Run } from "../lib/field";
import TitleScreen from "../components/TitleScreen";
import CampWalk from "../components/CampWalk";
import {Portrait,Family} from "../components/CommunityLife";
import type { Survivor } from "../lib/types";
import Guide from "../components/Guide";
import Pack from "../components/Pack";
import { modeKey, type PlayMode, legacyKey, autoKey, checkpointKey, projects, readCampaign, type Campaign } from "../lib/campaign";
import { benefits, workers, specialtyBonus } from "../lib/gameLogic";
import BaseStatus from "../components/BaseStatus";
import type { Panel } from "../components/BottomNav";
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

const story=[
  ["The broadcast","A voice breaks through the static. 'Haven, this is June. I left a relay in the gold crate southeast of your lodge. Please tell me someone is still there.'","Search the marked crate and return home."],
  ["A voice in the dark","The relay holds a recording. June is sheltering at the clinic. Her brother is feverish, and the battery is fading.","Search a medical site and return with medicine."],
  ["Last light","June can hear you now, but she needs a beacon to guide the way home. The hill above Haven is the last clear signal.","Build a Radio Room on an indoor plot, then broadcast from the journal."],
  ["Homecoming","At dawn two silhouettes appear at the gate. June hands you the battered receiver. 'Your light was the first one we saw in a year.'","Story complete. June has joined Haven. Keep exploring."],
];

function Title({play}:{play:(mode:PlayMode,restart?:boolean)=>void}) {
  const [days,setDays]=useState<Partial<Record<PlayMode,number>>>({});
  useEffect(()=>{
    const timer=setTimeout(()=>{
      const next:Partial<Record<PlayMode,number>>={};
      for(const m of ["Campaign","Story","Sandbox"] as const) {
        try { const data=readCampaign(modeKey(autoKey,m)); if(data) next[m]=formatGameTime(data.minutes).day; } catch {}
      }
      setDays(next);
    },0);
    return ()=>clearTimeout(timer);
  },[]);
  return <TitleScreen restart={mode=>play(mode,true)} play={play} days={days}/>;
}

export default function Home() {
  const [founder,choose]=useState(initialSurvivors[0]);
  const [picked,pick]=useState(false);
  const [session,setSession]=useState<{save:Campaign|null;blocked:boolean;id:number;mode:PlayMode}|null>(null);
  function play(mode:PlayMode,restart=false) {
    if(restart){pick(false);setSession({mode,save:null,blocked:false,id:0});return;}
    let save:Campaign|null=null, blocked=false;
    try {
      save=readCampaign(modeKey(autoKey,mode));
      if(mode==="Campaign" && save && !save.groups && !localStorage.getItem(legacyKey)) localStorage.setItem(legacyKey,JSON.stringify(save));
    } catch {blocked=true;}
    setSession({mode,save,blocked,id:0});
  }
  if(!session) return <Title play={play}/>;
  if(!session.save && !picked) return <main className="title-screen"><section><small>{session.mode} / HAVEN</small><h1>Choose your <span>founder</span></h1>
    <p>Start alone. Trade twice with a nearby group in Community to earn trust and recruit.</p>
    {initialSurvivors.map((p,i)=><button key={p.id} onClick={()=>{choose(p);pick(true)}}><strong><Portrait person={p}/> {p.name} <em>{p.specialty}</em></strong><span>{["Scavenging specialist","Produces extra medicine","Adds watchtower defense","Grows extra food"][i]}</span></button>)}
    <button onClick={()=>setSession(null)}>Back</button></section></main>;
  return <Game founder={founder} key={session.id} {...session} leave={()=>{pick(false);setSession(null)}} restore={save=>{pick(false);setSession({...session,save,blocked:false,id:session.id+1})}}/>;
}

function Game({founder,save,blocked,mode,leave,restore}:{founder:Survivor;save:Campaign|null;blocked:boolean;mode:PlayMode;leave:()=>void;restore:(save:Campaign|null)=>void}) {
  const sandbox=mode==="Sandbox";
  const [help,showHelp]=useState(false);
  const [chapter,setChapter]=useState(save?.chapter??0);
  const [family,setFamily]=useState(save?.family??null);
  const [walker,setWalker]=useState(save?.walker??founder.id);
  const [room,setRoom]=useState<string|null>(null);
  const [pin, mark] = useState<Point|null>(save?.pin ?? (mode==="Story" && !save ? {x:sites[55].x,y:sites[55].y}:null));
  const [field,setField]=useState<WorldSave|undefined>(save?.field);
  const [groups,setGroups]=useState<Neighbor[]>(save?.groups??neighbors);
  const [colonies,setColonies]=useState<Colony[]>(save?.colonies??[]);
  const [projectsPending,setProjects]=useState<Project[]>(save?.projectsPending??[]);
  const [crop,setCrop]=useState<Crop|null>(save?.crop??null);
  const [lockers,setLockers]=useState<Record<string,ResourceMap>>(save?.lockers??{});
  const [lost,setLost]=useState<string[]>(save?.lost ?? []);
  const [water,setWater]=useState(save?.water ?? 40);
  const [fieldPaused,setFieldPaused]=useState(!!save?.run);
  const [run, setRun] = useState<Run | null>(save?.run ?? null);
  const [research, setResearch] = useState(save?.research ?? 0);
  const [unlocked, setUnlocked] = useState<string[]>(save?.unlocked ?? (sandbox?projects.map(project=>project.id):[]));
  const [saveError, setSaveError] = useState(blocked);
  const [panel, setPanel] = useState<Panel | null>(mode==="Story" && !save?"Journal":null);
  const [slots, setSlots] = useState<Slot[]>(save?.slots ?? initialSlots);
  const [survivors, setSurvivors] = useState(save?.survivors?.map(s=>({...s,legacyGear:s.legacyGear??s.loadout})) ?? [founder]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [minutes, setMinutes] = useState(save?.minutes ?? 8 * 60);
  const [missions, setMissions] = useState<Mission[]>(save?.missions ?? []);
  const [speed, setSpeed] = useState(1);
  const [barricade, setBarricade] = useState(save?.barricade ?? false);
  const [wallIntegrity, setWallIntegrity] = useState(save?.wallIntegrity ?? 100);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [baseLevel, setBaseLevel] = useState(save?.baseLevel ?? 1);
  const [basePath, setBasePath] = useState<BasePath>(save?.basePath ?? "none");
  const [resources, setResources] = useState<ResourceMap>(save?.resources ?? (sandbox?{materials:75,food:75,ammo:40,medicine:40,fuel:40}:startingResources));
  const [availableMissions, setAvailableMissions] = useState<MapMission[]>(() => save?.availableMissions ?? generateMapMissions(8 * 60));
  const [log, setLog] = useState<string[]>(save?.log ?? ["08:00 — Outland Protocol activated.", "08:00 — Shelter systems running on emergency reserves."]);

  const campaign = useMemo(() => ({
    slots, survivors, minutes, missions, barricade, wallIntegrity, baseLevel, basePath,
    resources, availableMissions, log, research, unlocked, run, field, pin, lost, water, groups, colonies, projectsPending, crop, lockers, chapter, family, walker,
  }), [slots, survivors, minutes, missions, barricade, wallIntegrity, baseLevel, basePath,
    resources, availableMissions, log, research, unlocked, run, field, pin, lost, water, groups, colonies, projectsPending, crop, lockers, chapter, family, walker]);

  useEffect(() => {
    if (blocked) return;
    try {
      localStorage.setItem(modeKey(autoKey,mode), JSON.stringify(campaign));
    } catch {
      queueMicrotask(() => setSaveError(true));
    }
  }, [campaign, blocked, mode]);

  function quit(trip:Run|null=run) {
    try {
      if(blocked) throw Error();
      localStorage.setItem(modeKey(autoKey,mode),JSON.stringify({...campaign,run:trip}));
    } catch { if(!window.confirm("Could not save. Return to title without saving?")) return; }
    leave();
  }

  function checkpoint(load: boolean, key=modeKey(checkpointKey,mode)) {
    try {
      if (load) {
        const saved = readCampaign(key);
        if (!saved) return pushToast("No checkpoint yet.", "warning");
        if (window.confirm("Replace current progress with the saved checkpoint?")) restore(saved);
      } else {
        if (localStorage.getItem(key) && !window.confirm("Overwrite your checkpoint?")) return;
        localStorage.setItem(key, JSON.stringify(campaign));
        pushToast("Checkpoint saved on this device.", "success");
      }
    } catch {
      pushToast("Checkpoint unavailable. Check browser storage.", "danger");
    }
  }

  const outputs=slots.map(s=>s.building?benefits(s.building,workers(s,survivors)):{});
  const hourly=1+outputs.reduce((a,b)=>a+(b.research||0),0);
  function study(project: typeof projects[number]) {
    if (unlocked.includes(project.id) || research < project.cost || (project.requires && !unlocked.includes(project.requires))) return;
    setResearch(points => points - project.cost);
    setUnlocked(prev => [...prev, project.id]);
    addEvent(time + " - Research complete: " + project.name, "success");
  }

  const { day, hour, time } = formatGameTime(minutes);

  const storageCaps = useMemo(() => getStorageCaps(slots, baseLevel), [slots, baseLevel]);
  const roomProduction = useMemo(() => calculateRoomProduction(slots, survivors, basePath), [slots, survivors, basePath]);
  const swarm=(run?.enemies??field?.enemies??[]).filter(e=>e.hp && e.swarm);
  const destination=swarm[0]?.swarm?.target??-1;
  const pressure=!sandbox && destination<0?swarm.length*2:0;
  const expanded=slots.some(s=>s.id==="east-hall");
  const defense = (unlocked.includes("steel") ? 6 : 0) + (barricade ? 12 : 0) + useMemo(() => calculateDefense(survivors, slots, basePath, baseLevel, wallIntegrity), [survivors, slots, basePath, baseLevel, wallIntegrity]);
  const power=resources.fuel>0?Math.max(0,...outputs.map(o=>o.power||0)):0;
  const powered=power>0;
  const collectors=outputs.reduce((a,b)=>a+(b.water||0),0);
  const resourceRates = useMemo<ResourceMap>(() => ({ food: roomProduction.food * (water>0?1:0.45) * (unlocked.includes("hydro") ? 1.25 : 1) - survivors.length * 0.15, materials: roomProduction.materials * (1+power/100) * (unlocked.includes("mill") ? 1.4 : 1), ammo: roomProduction.ammo, fuel: roomProduction.fuel, medicine: roomProduction.medicine }), [roomProduction, survivors.length, unlocked, water, power]);

  const farmingCount = slots.filter((slot) => ["Greenhouse", "Garden", "Water Collector"].includes(slot.building?.name ?? "")).flatMap(s=>workers(s,survivors)).length;
  const guardCount = slots.filter((slot) => ["Watchtower", "Training Yard"].includes(slot.building?.name ?? "")).flatMap(s=>workers(s,survivors)).length;
  const medicalCount = slots.filter((slot) => slot.building?.name === "Infirmary").flatMap(s=>workers(s,survivors)).length;
  const engineeringCount = slots.filter((slot) => ["Recycling Plant", "Workshop", "Generator", "Radio Room"].includes(slot.building?.name ?? "")).flatMap(s=>workers(s,survivors)).length;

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
    setSurvivors(prev => prev.map(person => person.id === destroyedSlot.assignedSurvivorId || person.id===destroyedSlot.assistantId
      ? { ...person, assignment: "Unassigned" } : person));
    setSlots((prev) => prev.map((slot) => slot.id === destroyedSlot.id ? { ...slot, building: null, assistantId:null, assignedSurvivorId: null, patientSurvivorId: null } : slot));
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
    if(family && nextMinutes>=family.ready){
      const adult=family.adult;
      setSurvivors(prev=>[...prev,adult]);
      setFamily(null);
      addEvent(adult.name+" has come of age and joined the crew.","success");
    }
    const currentTime = formatGameTime(nextMinutes);
    const away=(id:string)=>run?.player.id===id || run?.buddy?.id===id;
    if(!run && nextMinutes>=1920 && (nextMinutes%1440>=480 && nextMinutes%1440<=1320)){
      setField(prev=>{
        const saved=prev??keepWorld(newRun(survivors[0]));
        return {...saved,enemies:march(saved.enemies,nextMinutes,saved.world.posts)};
      });
    }
    if(nextMinutes>=1920 && nextMinutes%1440===480) addEvent("Horde spotted. Open the world map to see its route.","warning");
    if(nextMinutes%1440===1080){
      for(const s of slots){
        const pair=workers(s,survivors);
        if(pair.length!==2 || !s.building) continue;
        const clash=resources.food<5 || water<5 || roll()<0.2;
        const message=clash?"Argued over duties":"Shared a shift";
        setSurvivors(prev=>sharedTime(prev,pair[0].id,pair[1].id,clash?-2:1,message));
        addEvent(pair[0].name+" and "+pair[1].name+(clash?" clashed at ":" bonded at ")+s.building.name,clash?"warning":"success");
      }
    }
    const complete=projectsPending.filter(job=>job.finish<=nextMinutes);
    if(complete.length){
      setSlots(prev=>prev.map(slot=>{
        const job=complete.find(j=>j.slot===slot.id);
        return job?{...slot,building:{...job.building,level:1}}:slot;
      }));
      setProjects(prev=>prev.filter(job=>job.finish>nextMinutes));
      for(const job of complete) addEvent(currentTime.time+" - "+job.building.name+" ready.","success");
    }
    if (!currentTime.minute) {
      setGroups(prev=>prev.map(g=>simulateGroup(g,nextMinutes)));
      for(const g of groups) {
        const after=simulateGroup(g,nextMinutes);
        if(!g.deadline && after.deadline) addEvent(g.name+" needs "+after.request+". See Community.","warning");
        if(g.deadline && !after.deadline) addEvent(g.name+" lost a member.","danger");
      }
      setColonies(prev=>prev.map(c=>({...c,stock:Math.min(40,c.stock+c.population),morale:Math.max(10,c.morale+(resources.food>0?0:-1))})));
      if(colonies.length) setResources(prev=>payCost(prev,{food:colonies.length*0.5}));
      setResearch(prev => prev + hourly);
      setWater(prev=>Math.min(100,Math.max(0,prev+collectors+0.5-survivors.length*0.3)));
      const world=run?.world ?? field?.world;
      const enemies=run?.enemies ?? field?.enemies;
      if(world?.posts.length) setResources(prev=>{
        const next={...prev};
        for(const id of world.posts) {
          if(colonies.some(c=>c.site===id)) continue;
          const s=sites[id];
          if(!enemies?.some(e=>e.hp && Math.hypot(e.x-s.x,e.y-s.y)<90)) next[s.loot]+=1;
        }
        return clampResources(next,storageCaps);
      });
      if(!run && field) setField(prev=>prev && ({...prev,enemies:prev.enemies.map(e=>{
        if(!e.hp || e.roam===undefined) return e;
        const x=e.x+Math.sin(e.roam+nextMinutes/60)*8;
        return blockedAt({x,y:e.y})?e:{...e,x};
      })}));
    }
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
      if (away(survivor.id) || survivor.assignment === "On Mission") return survivor;
      const assignedSlot = slots.find((slot) => slot.assignedSurvivorId === survivor.id || slot.assistantId===survivor.id);
      const working=assignedSlot?.building && survivor.assignment!=="Resting";
      const staminaChange=assignedSlot?.building && survivor.assignment==="Resting"?benefits(assignedSlot.building,[survivor]).rest:0.8;
      const needs=survivor.needs??{hunger:0,thirst:0,fatigue:0,infection:0};
      const resting=survivor.assignment==="Resting";
      const morale=Math.max(0,Math.min(100,(survivor.morale??75)+(water && resources.food?0.05:-0.6)));
      const updated={...needs,hunger:Math.max(0,Math.min(100,needs.hunger+(resources.food?-1:1))),
        thirst:Math.max(0,Math.min(100,needs.thirst+(water?-1:1))),
        fatigue:Math.max(0,Math.min(100,needs.fatigue+(resting?-3:working?0.3:-0.5)))};
      return { ...survivor, needs:updated,morale, experience: survivor.experience + (working ? ((survivor.loyalty??50)>=70?2:1) : 0), stamina: Math.max(0, Math.min(100, survivor.stamina + staminaChange)) };
    }));

    const patients=survivors.filter(s=>!away(s.id) && s.assignment!=="On Mission" && (s.health<100 || s.needs?.infection) && slots.some(slot=>slot.patientSurvivorId===s.id));
    if(patients.length) setResources(prev=>payCost(prev,{medicine:patients.length*0.1}));
    setSurvivors((prevSurvivors) => prevSurvivors.map((survivor) => {
      if (away(survivor.id) || survivor.assignment === "On Mission" || (survivor.health >= 100 && !survivor.needs?.infection)) return survivor;
      const infirmarySlot = slots.find((slot) => slot.building?.name === "Infirmary" && slot.patientSurvivorId === survivor.id);
      if (!infirmarySlot) return survivor;
      const healingAmount = resources.medicine >= 0.1 && infirmarySlot.building ? benefits(infirmarySlot.building,workers(infirmarySlot,survivors)).healing : 0.1;
      return { ...survivor, needs:survivor.needs && {...survivor.needs,infection:Math.max(0,survivor.needs.infection-(resources.medicine>=0.1?1:0))}, health: Math.min(100, survivor.health + healingAmount * (unlocked.includes("clinic") ? 2 : 1)) };
    }));

    if (!sandbox && currentTime.hour === 22 && currentTime.minute === 0) {
      if(swarm.length && destination>=0){
        const loss=swarm.length*2;
        if(colonies.some(c=>c.site===destination)){
          setColonies(prev=>prev.map(c=>c.site===destination?{...c,stock:Math.max(0,c.stock-loss),morale:Math.max(10,c.morale-loss)}:c));
        }else setResources(prev=>payCost(prev,{[sites[destination].loot]:swarm.length}));
        addEvent("Horde hit "+sites[destination].kind+" #"+destination+". Supplies lost.","danger");
      }
      const attack = resolveNightAttack(defense, raidForecast(minutes, defense).power+pressure);
      setBarricade(false);
      const wallDamage = attack.success ? 5 + Math.floor(roll() * 8) : 18 + Math.floor(roll() * 18);
      applyWallDamage(wallDamage, currentTime.time, roll);
      const cost = attack.success ? { ammo: 2 } : { ammo: 4, food: 6, materials: 5 };
      setResources(prev => payCost(prev, cost));
      const home = survivors.filter(person => !away(person.id) && person.assignment !== "On Mission" && person.health > 15);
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

  const available=survivors.filter(s=>s.assignment!=="On Mission");
  const leader=available.find(s=>s.id===walker)??available.find(s=>s.assignment!=="Resting")??available[0];
  const restingLeader=!run && leader?.assignment==="Resting";
  const [waiting,wait]=useState(false);
  const choosing=restingLeader && !waiting;
  const exploring=!!run;
  useEffect(() => {
    if (choosing || (!exploring && (panel || room || selectedSlot)) || !speed || fieldPaused || !survivors.length) return;
    const interval = setInterval(() => tick(Math.random), 1500 / speed);
    return () => clearInterval(interval);
  }, [speed, fieldPaused, survivors.length, panel, room, selectedSlot, exploring, choosing]);

  function buildInSlot(building: Building) {
    if(sandbox && selectedSlot && building.type===selectedSlot.type){
      setSlots(prev=>prev.map(s=>s.id===selectedSlot.id?{...s,building:{...building,level:1}}:s));setSelectedSlot(null);return;
    }
    if ((building.research && !unlocked.includes(building.research)) || !selectedSlot || selectedSlot.type === "permanent" || building.type !== selectedSlot.type || !canAffordBuilding(resources, building)) return;
    setResources((prev) => clampResources(payBuildingCost(prev, building), storageCaps));
    const duration=survivors.some(s=>s.assignment==="Engineering")?30:60;
    setProjects(prev=>[...prev,{slot:selectedSlot.id,building,finish:minutes+duration}]);
    if(!speed) setSpeed(1);
    addEvent(`${time} — Building ${building.name}. Ready in ${duration} game minutes.`, "success");
    setSelectedSlot(null);
  }

  function upgradeBuilding(slotId: string) {
    const slot = slots.find((item) => item.id === slotId);
    if (!slot?.building || slot.building.level >= slot.building.maxLevel) return;
    const cost = getBuildingUpgradeCost(slot.building);
    if (!sandbox && !canAfford(resources, cost)) return;
    if(!sandbox) setResources((prev) => clampResources(payCost(prev, cost), storageCaps));
    setSlots((prev) => prev.map((item) => item.id === slotId && item.building ? { ...item, building: { ...item.building, level: item.building.level + 1 } } : item));
    addEvent(`${time} — Upgraded ${slot.building.name} to level ${slot.building.level + 1}.`, "success");
  }

  function upgradeBase(path: BasePath) {
    if (baseLevel >= 5 || survivors.length < 4) return;
    const cost = getBaseUpgradeCost(baseLevel);
    if (!sandbox && !canAfford(resources, cost)) return;
    if(!sandbox) setResources((prev) => clampResources(payCost(prev, cost), storageCaps));
    setBaseLevel((prev) => prev + 1);
    setBasePath(path);
    setSlots((prev) => prev.map((slot) => slot.id === "command" && slot.building ? { ...slot, building: { ...slot.building, level: slot.building.level + 1 } } : slot));
    addEvent(`${time} — Base upgraded to level ${baseLevel + 1}. Path set to ${path}.`, "success");
  }

  function assignSurvivorToSlot(slotId:string,survivorId:string|null,second=false) {
    const slot=slots.find(s=>s.id===slotId);
    const key=second?"assistantId":"assignedSurvivorId";
    const old=slot?.[key];
    setSlots(prev=>prev.map(item=>{
      const next={...item};
      if(survivorId){
        if(next.assignedSurvivorId===survivorId) next.assignedSurvivorId=null;
        if(next.assistantId===survivorId) next.assistantId=null;
        if(next.patientSurvivorId===survivorId) next.patientSurvivorId=null;
      }
      if(item.id===slotId) next[key]=survivorId;
      return next;
    }));
    if(old) setSurvivors(prev=>prev.map(p=>p.id===old?{...p,assignment:"Unassigned"}:p));
    if (survivorId && slot?.building) {
      const assignment = assignmentForBuilding(slot.building.name);
      if(assignment==="Resting" && survivorId===leader?.id){setRoom(null);wait(false);}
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
    setSlots(prev=>prev.map(s=>({...s,assignedSurvivorId:s.assignedSurvivorId===survivorId?null:s.assignedSurvivorId,assistantId:s.assistantId===survivorId?null:s.assistantId,patientSurvivorId:s.patientSurvivorId===survivorId?null:s.patientSurvivorId})));
    addEvent(`${time} — ${survivor.name} departed for ${location.name}.`, "info");
  }

  function returnHome(trip: Run, rescue: boolean) {
    mark(trip.pin);
    setFieldPaused(false);
    const casualties=[trip.player,trip.buddy].filter(a=>a && a.hp<=0).map(a=>a!.id);
    const names=survivors.filter(s=>casualties.includes(s.id)).map(s=>s.name);
    if(names.length) {
      setLost(prev=>[...prev,...names]);
      setSlots(prev=>prev.map(s=>({...s,assistantId:casualties.includes(s.assistantId??"")?null:s.assistantId,assignedSurvivorId:casualties.includes(s.assignedSurvivorId??"")?null:s.assignedSurvivorId,patientSurvivorId:casualties.includes(s.patientSurvivorId??"")?null:s.patientSurvivorId})));
    }
    if(rescue && !trip.inBase) for(const key of Object.keys(trip.bag) as ResourceKey[]) {
      if(trip.bag[key]) trip.world.drops.push({x:trip.player.x,y:trip.player.y,key,count:trip.bag[key]});
    }
    if(mode==="Story" && !rescue) {
      const next=nextStoryChapter(chapter,trip,field);
      if(chapter===0 && next===1){
        setChapter(1);
        const clinic=sites.filter(s=>s.loot==="medicine" && !trip.searched.includes(s.id)).sort((a,b)=>Math.hypot(a.x-1200,a.y-1200)-Math.hypot(b.x-1200,b.y-1200))[0];
        if(clinic) mark({x:clinic.x,y:clinic.y});
        setPanel("Journal");
      } else if(chapter===1 && next===2){setChapter(2);setPanel("Journal");}
    }
    setField(keepWorld(trip));
    setRun(null);
    setWalker(trip.player.id);
    setSpeed(1);
    const haul = Object.values(trip.bag).reduce((sum, value) => sum + value, 0);
    if (!rescue) {
      const {next,extra}=allocateStorage(resources,trip.bag,storageCaps);
      setResources(next);
      setLockers(prev=>({...prev,[trip.player.id]:extra}));
    }
    setSurvivors(prev => prev.filter(s=>!casualties.includes(s.id)).map(s => {
      const actor = [trip.player, trip.buddy].find(a => a?.id === s.id);
      if (!actor) return names.length?{...s,morale:Math.max(0,(s.morale??75)-10*names.length)}:s;
      return {
        ...s, health: Math.max(1, actor.hp - (rescue ? 15 : 0)), legacyGear:s.legacyGear??(actor===trip.player?trip.weapon:undefined),needs:actor===trip.player?trip.needs:s.needs,loadout:actor===trip.player?trip.weapon:s.loadout,
        equipment:actor===trip.player?trip.kit:s.equipment,
        stamina: actor.stamina, experience: s.experience + trip.kills + (rescue ? 0 : Math.max(0,trip.searched.length-(field?.searched.length??0)) * 2),
      };
    }));
    const buddy=trip.buddy;
    if(buddy && trip.departed && !rescue && buddy.hp && trip.player.hp && (trip.kills || trip.searched.length>(field?.searched.length??0))){
      setSurvivors(prev=>sharedTime(prev,trip.player.id,buddy.id,2,"Made it back from a supply run"));
    }
    if(names.length) addEvent(time+" - Lost "+names.join(", "),"danger");
    addEvent(time + (rescue ? " - Rescued. Supplies lost." : " - Returned with " + haul + " supplies before storage limits.") +
      " " + trip.kills + " zombies defeated.", rescue ? "warning" : "success");
  }

  function diplomacy(group:Neighbor,action:"help"|"trade"|"invite") {
    const g={...group};
    if(action==="help") {
      if(!g.deadline || resources[g.request]<4) return;
      setResources(prev=>payCost(prev,{[g.request]:4}));
      g[g.request]+=4;g.deadline=0;g.trust+=2;
    } else if(action==="trade") {
      if(resources.food<5 || g.reserve<4 || (!sandbox && resources.materials+4>storageCaps.materials)) return;
      setResources(prev=>({...prev,food:prev.food-5,materials:Math.min(storageCaps.materials,prev.materials+4)}));
      g.food+=5; g.reserve-=4; g.trust++;
    } else {
      if(g.people<2 || g.trust<2 || occupied>=beds) return;
      const person=recruit(g);
      setSurvivors(prev=>[...prev,person]);
      g.trust-=2;g.recruits++;g.people--;
      addEvent(person.name+" joined from "+g.name,"success");
    }
    setGroups(prev=>prev.map(a=>a.id===g.id?g:a));
  }
  const occupied=survivors.length+Number(!!family);
  const beds=4+slots.reduce((n,s)=>n+(s.building?.name==="Sleeping Quarters"?s.building.level*2:0),0);
  const hasFarm=slots.some(s=>s.building?.name==="Garden" || s.building?.name==="Greenhouse");

  const goods=lockers[leader?.id]??{food:0,medicine:0,materials:0,fuel:0,ammo:0};
  const radio=slots.some(s=>s.building?.name==="Radio Room");
  const relay=!radio && slots.filter(s=>s.type==="interior").every(s=>s.building);
  const frozen=!!(restingLeader || room || selectedSlot || panel);
  if(run) return <Expedition objective={mode==="Story"?story[chapter][2]:undefined} quit={quit} groups={groups} colonies={colonies} paused={setFieldPaused} minutes={minutes} slots={slots} wall={wallIntegrity} hour={hour} initial={run} people={survivors} save={setRun} finish={returnHome} />;
  return (
    <main className="game-shell h-dvh bg-[#172128] text-zinc-100">
      {leader?<CampWalk key={leader.id} leader={leader} people={survivors} slots={slots} wall={wallIntegrity} hour={hour} frozen={frozen} open={setPanel}
        select={slot=>{
          const job=projectsPending.find(j=>j.slot===slot.id);
          if(job) pushToast(job.building.name+" ready in "+(job.finish-minutes)+"m");
          else if(slot.building) setRoom(slot.id);
          else setSelectedSlot(slot);
        }}/>:
        <div className="grid h-full place-content-center">{survivors.length?"Waiting for your crew":"Community lost"}<button className="action" onClick={()=>setPanel("Menu")}>Menu</button></div>}
      {restingLeader && <div role="dialog" aria-modal="true" aria-label="Change survivor" className="fixed inset-0 z-[160] grid place-items-center bg-black/80 p-4">
        <section className="max-h-[90dvh] w-full max-w-md overflow-auto rounded-xl border border-amber-800 bg-zinc-950 p-4 space-y-3">
          <h2 className="text-xl text-amber-200">{leader.name} is resting</h2>
          <p>Switch to another survivor or wait here. {waiting?"Time is passing.":"Time is paused."}</p>
          {survivors.map(s=><button key={s.id} className="action block w-full text-left" disabled={s.assignment==="Resting" || s.assignment==="On Mission" || s.health<=0} onClick={()=>{wait(false);setWalker(s.id);setPanel(null);setRoom(null)}}>
            <Portrait person={s}/> {s.name} / {s.assignment} / {Math.floor(s.health)} HP / {Math.floor(s.stamina)} STA
          </button>)}
          <button className="action" onClick={()=>{setSpeed(1);setPanel(null);setRoom(null);wait(!waiting)}}>{waiting?"Pause":"Wait while resting"}</button>
          <button className="action" onClick={()=>{
            const bed=slots.find(s=>s.assignedSurvivorId===leader.id || s.assistantId===leader.id);
            if(bed) assignSurvivorToSlot(bed.id,null,bed.assistantId===leader.id);
            else setSurvivors(prev=>prev.map(s=>s.id===leader.id?{...s,assignment:"Unassigned"}:s));
            wait(false);
          }}>Wake {leader.name}</button>
        </section></div>}
      <div className="camp-top">
        <button className="vitals" aria-label="Survivor and base status" onClick={()=>setPanel("Supplies")}><b>{leader && <Portrait person={leader}/>} {leader?.name} / {Math.floor(leader?.health??0)} HP</b>
          <span>STA {Math.floor(leader?.stamina??0)} <progress aria-label="Stamina" max="100" value={leader?.stamina??0}/></span>
          <span>Haven L{baseLevel} / D{day} {speed?time:"Paused"}</span></button>
        <button onClick={()=>setPanel("Bag")}>Bag</button>
        <button onClick={()=>setPanel("World map")}>{swarm.length?"Map !":"Map"}</button>
        <button onClick={()=>setPanel("Menu")}>Menu</button>
      </div>
      {mode==="Story" && <button className="journal-link" onClick={()=>setPanel("Journal")}>Last Light / {story[chapter][0]}</button>}
      {saveError && <p className="fixed left-3 top-24 text-red-300">Autosave unavailable</p>}
      <ShelterView sandbox={sandbox} selectedSlotId={room} close={()=>setRoom(null)} slots={slots} survivors={survivors} resources={resources} baseLevel={baseLevel} basePath={basePath} onSelectSlot={setSelectedSlot} onAssignSurvivor={assignSurvivorToSlot} onAssignPatient={assignPatientToInfirmary} onUpgradeBuilding={upgradeBuilding} onUpgradeBase={upgradeBase}/>
      {panel==="Dispatch" && <div className="fixed inset-0 z-[100]"><button className="action absolute top-1 z-50" onClick={()=>setPanel(null)}>Return to Haven</button><MapView survivors={survivors} missions={missions} availableMissions={availableMissions} currentMinute={minutes} onStartMission={startMission} /></div>}
      <EventToasts toasts={toasts} />
      <SideDrawer title={panel ?? ""} open={!!panel && panel!=="Dispatch"} onClose={() => setPanel(null)}>
        {panel==="Journal" && <div className="space-y-4">
          <h3 className="text-xl font-bold text-amber-200">{story[chapter][0]}</h3><p>{story[chapter][1]}</p><p className="text-teal-200">{story[chapter][2]}</p>
          {chapter===2 && <button className="action" disabled={!radio && (!relay || resources.materials<35 || resources.fuel<2)} onClick={()=>{
            if(relay) setResources(prev=>payCost(prev,{materials:35,fuel:2}));
            setSurvivors(prev=>[...prev,{id:"june",name:"June",specialty:"Medic",assignment:"Unassigned",health:85,experience:36,stamina:75}]);setChapter(3);
          }}>{relay?"Rig a rooftop beacon / 35 mats + 2 fuel":"Send the beacon"}</button>}
          <button className="action" onClick={()=>setPanel(null)}>Return to Haven</button>
        </div>}
        {panel==="Bag" && leader && <Pack person={leader} sandbox={sandbox} goods={goods} capacity={36+(leader.equipment?.bag??0)} weapon={leader.loadout??0} integrity={leader.equipment?.integrity??[]} equip={loadout=>setSurvivors(prev=>prev.map(s=>s.id===leader.id?{...s,loadout}:s))} action={key=><>
          <span>Camp / {Math.floor(resources[key])}</span>
          <button disabled={resources[key]<1 || Object.values(goods).reduce((a,b)=>a+b,0)>=36+(leader.equipment?.bag??0)} onClick={()=>{
            setResources(prev=>({...prev,[key]:prev[key]-1}));setLockers(prev=>({...prev,[leader.id]:{...goods,[key]:goods[key]+1}}));
          }}>Pack one</button>
          <button disabled={!goods[key] || resources[key]+1>storageCaps[key]} onClick={()=>{
            setResources(prev=>({...prev,[key]:prev[key]+1}));setLockers(prev=>({...prev,[leader.id]:{...goods,[key]:goods[key]-1}}));
          }}>Deposit</button>
        </>}/>}
        {panel === "Explore" && <Departure sandbox={sandbox} people={[...available].sort((a,b)=>Number(b.id===leader?.id)-Number(a.id===leader?.id))} start={(player, buddy) => {
          setPanel(null);
          setWalker(player.id);
          const trip=newRun(player,buddy);
          restoreWorld(trip,field);
          if(lockers[player.id]) trip.bag={...lockers[player.id]};
          setLockers(prev=>{const next={...prev};delete next[player.id];return next;});
          if(player.equipment) trip.kit=structuredClone(player.equipment);
          trip.weapon=player.loadout??0;
          if(player.needs) trip.needs={...player.needs};
          setSpeed(1);setFieldPaused(false);
          const crew=[player.id,buddy?.id].filter(Boolean);
          setSlots(prev=>prev.map(s=>({...s,assistantId:crew.includes(s.assistantId??"")?null:s.assistantId,assignedSurvivorId:crew.includes(s.assignedSurvivorId??"")?null:s.assignedSurvivorId,patientSurvivorId:crew.includes(s.patientSurvivorId??"")?null:s.patientSurvivorId})));
          setSurvivors(prev=>prev.map(s=>crew.includes(s.id)?{...s,assignment:"Unassigned"}:s));
          trip.pin=pin;
          trip.sandbox=sandbox;
          trip.kit.integrity=gear.map((_,i)=>trip.kit.integrity[i]??100);
          setRun(trip);
        }} />}
        {panel === "Community" && <div className="space-y-4 text-sm">
          {!expanded && <button className="action" disabled={!sandbox && (survivors.length<2 || resources.materials<40)} onClick={()=>{
            if(!sandbox) setResources(prev=>payCost(prev,{materials:40}));
            setSlots(prev=>[...prev,...eastPlots]);
            addEvent("East gate open. Follow the path east of the lodge.","success");
          }}>Open East Meadow / {sandbox?"Free":"2 survivors + 40 mats"} / 3 plots</button>}
          {expanded && <p>East Meadow open &middot; Walk east along the path below the lodge.</p>}
          <Family people={available} family={family} minutes={minutes} ready={occupied<beds && resources.food>=12 && water>=8} start={f=>{setFamily(f);setResources(r=>payCost(r,{food:12}));setWater(w=>w-8)}}/>
          <p>{occupied}/{beds} beds used &middot; {Math.floor(water)} water &middot; {powered?"Power on":"Power off"}</p>
          {projectsPending.map(job=><p key={job.slot}>{job.building.name} ready in {job.finish-minutes}m</p>)}
          <h3 className="font-bold text-amber-200">Kitchen garden</h3>
          {!hasFarm?<p>Build a Garden or Greenhouse to plant bonus crops.</p>:crop?
            <button className="action" disabled={minutes<crop.ready} onClick={()=>{
              setResources(prev=>clampResources({...prev,food:prev.food+crop.yield},storageCaps));setCrop(null);
            }}>{crop.name} / {minutes<crop.ready?(crop.ready-minutes)+"m to harvest":"Harvest "+crop.yield+" food"}</button>:
            ["Radishes","Beans"].map((name,i)=><button className="action" key={name} disabled={water<4+i*2} onClick={()=>{
              setWater(prev=>prev-4-i*2);
              setCrop({name,planted:minutes,ready:minutes+180+i*300,yield:7+i*12});
            }}>{name} / {4+2*i} water / {3+i*5}h</button>)}
          <h3 className="font-bold text-amber-200">Radio network</h3>
          {groups.map(g=><section key={g.id} className="space-y-2 rounded bg-white/5 p-3">
            <button className="text-amber-200" onClick={()=>{mark({x:sites[g.id].x,y:sites[g.id].y});setPanel("World map");}}>{g.name} / {g.people} people / Trust {g.trust} &rarr;</button>
            {g.people>0 && <>
              {g.deadline>0 && <button className="action" disabled={resources[g.request]<4} onClick={()=>diplomacy(g,"help")}>Send 4 {g.request} / {g.deadline-minutes}m left</button>}
              <button className="action" disabled={resources.food<5 || g.reserve<4 || (!sandbox && resources.materials+4>storageCaps.materials)} onClick={()=>diplomacy(g,"trade")}>{sandbox?"Trade 5 food for trust (up to 4 mats)":"Trade 5 food for 4 materials"}</button>
              <button className="action" disabled={g.trust<2 || g.people<2 || occupied>=beds} onClick={()=>diplomacy(g,"invite")}>Recruit / 2 trust + free bed</button>
            </>}
          </section>)}
          <h3 className="font-bold text-amber-200">Territory</h3>
          {!field?.world.posts.length && <p>Clear a building, go inside and open Bag to claim it.</p>}
          {field?.world.posts.map(id=>{
            const c=colonies.find(item=>item.site===id), site=sites[id];
            const unsafe=field.enemies.some(e=>e.hp && Math.hypot(e.x-site.x,e.y-site.y)<90);
            return <div key={id} className="space-y-2"><p>{site.kind} #{id} / {unsafe?"Route blocked":site.loot+" route"}</p>
              {!c?<button className="action" disabled={unsafe || resources.materials<20 || resources.food<10} onClick={()=>{
                setResources(prev=>payCost(prev,{food:10,materials:20}));
                setColonies(prev=>[...prev,{site:id,stock:0,population:2,morale:75}]);
              }}>Found settlement / 20 mats + 10 food</button>:<>
              <p>{c.population} settlers / Morale {c.morale} / 0.5 food per hour</p>
              <button className="action" disabled={unsafe || !c.stock || resources[site.loot]>=storageCaps[site.loot]} onClick={()=>{
                const amount=Math.min(c.stock,storageCaps[site.loot]-resources[site.loot]);
                setResources(prev=>({...prev,[site.loot]:prev[site.loot]+amount}));
                setColonies(prev=>prev.map(a=>a.site===id?{...a,stock:a.stock-amount}:a));
              }}>Transfer {Math.floor(c.stock)} {site.loot}</button></>}
            </div>;
          })}
        </div>}
        {panel === "World map" && <Atlas groups={groups} colonies={colonies} enemies={field?.enemies} world={field?.world} searched={field?.searched} pin={pin} mark={mark} />}
        {panel === "Menu" && <div className="space-y-4">
          <button className="action" onClick={()=>showHelp(true)}>Help / Field guide</button>
          <button className="action" onClick={()=>quit()}>Save and return to title / {mode}</button>
          <div className="flex gap-2">{[0,1,2,4].map(rate=><button key={rate} className="action" disabled={speed===rate} onClick={()=>setSpeed(rate)}>{rate?rate+"x":"Pause"}</button>)}</div>
          {mode==="Story" && <button className="action" onClick={()=>setPanel("Journal")}>Last Light journal</button>}
          <button className="action" onClick={()=>setPanel("Dispatch")}>Dispatch missions</button>
          <details><summary>New community</summary><p className="text-sm">Save a checkpoint first to keep your current crew. Choosing a founder replaces this mode&apos;s autosave.</p>
          <button className="action" onClick={()=>{if(window.confirm("Start over in "+mode+"? Picking a founder replaces this autosave.")) restore(null);}}>Choose a new founder</button></details>
          {mode==="Campaign" && <details><summary>Recovery</summary>
            <button className="action" onClick={()=>checkpoint(true,legacyKey)}>Load pre-update backup</button>
          </details>}
          <p>Water {Math.floor(water)}/100 &middot; Power {powered?"on":"off"} &middot; Outposts {field?.world.posts.length??0}</p>
          {!!lost.length && <p className="text-orange-200">Remembered: {lost.join(", ")}</p>}
          <button className="action" onClick={() => setPanel("Community")}>Community / farms / territory</button>
          <button className="action" onClick={() => setPanel("World map")}>World map</button>
          <button className="action" onClick={() => setPanel("Research")}>Research / {research} RP</button>
          <button className="action" onClick={() => setPanel("Log")}>Event log</button>
          <button className="action" onClick={() => setPanel("Supplies")}>Base status & supplies</button>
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
        {panel === "Defense" && <><p>Horde pressure +{pressure} to raid strength</p><BaseStatus minutes={minutes} defense={defense} pressure={pressure} wallIntegrity={wallIntegrity} materials={resources.materials} ready={barricade} brace={braceWall} onRepairWall={repairWall} /></>}
        {panel === "Supplies" && <><h2 className="mb-3 text-lg font-bold text-amber-200">Haven / Level {baseLevel} &middot; Day {day} {time}</h2>
        <div className="grid grid-cols-2 gap-2 mb-4 text-sm">{["Beds "+occupied+"/"+beds,"Water "+Math.floor(water)+"/100","Defense "+defense,"Wall "+wallIntegrity+"%","Power "+(powered?"+"+power+"%":"off"),"Research +"+hourly+"/hr","On duty "+slots.flatMap(s=>workers(s,survivors)).length,"Building "+projectsPending.length].map(t=><span key={t} className="rounded-lg bg-zinc-800 p-3">{t}</span>)}</div>
        <TopBar resources={resources} resourceRates={resourceRates} storageCaps={storageCaps} /><button className="action mt-4" onClick={()=>setPanel("Community")}>Community</button></>}
        {panel === "People" && <><div className="mb-3 grid grid-cols-2 gap-2">{available.map(s=><button key={s.id} className="action" onClick={()=>{setWalker(s.id);setPanel(null);}}>Play as {s.name}</button>)}</div><SurvivorPanel survivors={survivors} slots={slots} complete={id=>{
          setSurvivors(prev=>prev.map(p=>p.id===id?{...p,storyDone:true,loyalty:Math.min(100,(p.loyalty??50)+20)}:p));
        }} /></>}
        {panel === "Log" && <EventLog log={log} farmingCount={farmingCount} guardCount={guardCount} medicalCount={medicalCount} engineeringCount={engineeringCount} />}
      </SideDrawer>
      {help && <Guide close={()=>showHelp(false)}/>}
      <BuildModal sandbox={sandbox} unlocked={unlocked} selectedSlot={selectedSlot} resources={resources} onClose={() => setSelectedSlot(null)} onBuild={buildInSlot} />
    </main>
  );
}
