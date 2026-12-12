import { useState } from "react";
import {gear,requiredRanks,regions} from "../lib/field";
import {projects} from "../lib/campaign";

const topics=[
  ["Your first day","Walk to a + plot in the upper row of Haven. Choose Build exterior, plant a Garden, then go back after construction and assign your founder (Farmers grow more). Check supplies by tapping the clock. A Water Collector and a staffed Watchtower help keep the camp running.",
   "Tap Travel or walk south between the indoor plots to the gate. Pick someone rested and take a companion. Search a gold crate, then follow the lodge heading home. At the gate use Return home to unload. Check Menu > Defense before 22:00."],
  ["Resting and changing survivors","Assign a sleeper at Sleeping Quarters. If it is your active survivor, pick another awake crew member, wait while the clock runs or wake up. Travelers cannot join from bed."],
  ["Restarting and erasing saves","Save a checkpoint from Menu first if you want to return. On the title screen, Manage saves lets you restart a single mode and keep checkpoints. Erase permanently deletes the selected saves on this device."],
  ["East Meadow and daily life","In Menu > Community, open East Meadow with two survivors and 40 materials. Sandbox opens it free. Follow the road east just below the lodge to find two outdoor plots and one indoor plot.",
    "Watch the crew gather for meals at 07:00, noon and 18:00. Evening chats end at 22:00. Guards keep watch at night. These routines do not interrupt production."],
  ["Friends, rivals and loyalty","At 18:00 two workers sharing a room can bond or clash. Keep at least 5 food and 5 water to avoid guaranteed arguments. Returning safely together after searching a site or defeating an enemy improves their bond.",
    "Open Crew and expand a name to see relationships. Assign that survivor to the building named in their story, then return here to finish it. Loyalty of 70 or higher doubles work XP."],
  ["Roaming hordes","From Day 2, check Map at 08:00. A red trail shows where the orange-clad horde is going. Intercept them outside Haven. Defeated members stay down.",
    "At 22:00 each remaining member adds 2 raid power at Haven or costs supplies at the targeted outpost. Settlements can lose stock and morale. Sandbox skips the losses."],
  ["Touch and keyboard controls","Touch any open spot on the left half and drag to move. Lift to stop. Keep that thumb down while the other holds Run or Strike. Crouch toggles slow, quiet movement. A nearby door, crate or car adds an action button.",
   "WASD or arrows move. Shift runs. E interacts. I opens Bag and M opens Map. Escape opens Menu in Haven or pauses the field. In the field, Space strikes, C crouches, Q cycles unlocked gear, R charges Star Core and F toggles the flashlight.",
   "Open II during exploration for sound, zoom, light, rescue and the world map. Maps and bags pause exploration. Close the menu to let camp projects advance."],
  ["Modes, story and saving","Campaign is open-ended. Story follows June's broadcast. Open the Last Light journal for your next objective. Bring the marked crate home, recover fresh medicine and send the final signal. Sandbox unlocks all gear and research, gives free construction and protects explorers from death and Haven from raids.",
   "Each mode saves in this browser on this device. Use Save and return to title before switching modes. Menu in Haven also has a manual checkpoint. Loading one replaces current progress. Clearing site data removes local saves.",
   "In Campaign, Recovery can restore a pre-survival backup if one exists. If the community is lost, load a checkpoint or start a new community from Menu."],
  ["Survivors, ranks and loadouts","Crew lets you switch your active character. Select a survivor to inspect their specialty, assignment, morale and needs. Choose Travel to confirm your party. Each traveler needs over 25 HP and at least 20 stamina. Travelers leave their jobs, so assign replacements.",
   "Each survivor earns 1 XP per active work tick, 8 per completed dispatch, 1 per field kill and 2 per new outdoor crate brought back. A rank takes 24 XP, up to rank 5. End the trip to apply field XP. Rank improves specialty bonuses.",
   "Farmers improve food, medics produce more medicine and guards strengthen staffed towers. Everyone recovers stamina while working at home. Scavengers recover more on dispatch at a stamina cost.",
   "Open Bag and choose a loadout. Locked slots show the required rank. Previously equipped gear stays available to its owner.",
   ...gear.map((g,id)=>"Rank "+requiredRanks[id]+" / "+g.name+" / "+g.description+". Costs "+g.cost+" stamina.")],
  ["Bag, equipment and storage","Choose a resource icon. In Haven, Pack one transfers from community storage to this survivor. Deposit moves it back. Successful returns unload supplies automatically. Excess above camp storage stays packed.",
   "Carry 36 units alone or 64 with a living companion. In the field you can use supplies, drop them for later pickup, or transfer to a nearby vehicle. A bigger pack costs 6 materials and adds 18 capacity.",
   "Open Equipment in the field bag. Repair the selected gear for 2 materials. Spend 4 materials for three shield hits. Star Core uses cells. Charge it from spares, then packed ammo. A gear item at zero condition needs repair."],
  ["Map, waypoints and regions","Map shows your position in cyan, the orange lodge, gold landmarks, red local threats and green outposts. Triangles mark neighbors and yellow triangles indicate requests. White squares are nearby cars. Darkened sites have searched outdoor crates.",
   "House markers indicate food, a cross medicine, a drop fuel, a square materials and a diamond ammo. Gold circles mark named landmarks. Tap land to set a waypoint. The pink marker and distance guide you. Tap Clear waypoint to restore the lodge heading. Zoom cycles through three levels. Scroll or swipe to pan. Danger increases roaming groups and adds the listed bonus per outdoor crate.",
   ...regions.map(r=>r.name+" / danger "+r.danger+(r.danger?" / +"+r.danger+" "+r.loot:" / no bonus"))],
  ["Scavenging and interiors","Walk up to a gold crate and interact. For interiors, approach the center of the front or back wall, open the doors and walk in. The roof disappears. Get close to furniture and use the search prompt. Standing searches are faster and louder. Crouch first for a quiet search.",
   "Stay still until the search completes. Moving, attacking or taking damage can interrupt it. Doors, emptied containers, parked cars and dropped supplies persist. Beds and cots let you rest when threats are clear."],
  ["Zombies and survival","Walkers pursue, runners close the gap quickly, and large brutes take more hits. Sprinting, driving, searching and combat create noise. Zombies can investigate your last position. Companions follow and fight automatically.",
   "Hold Strike near enemies. Stop sprinting and attacking to regain stamina. Lower health slows you. Fog limits detection. At night use the flashlight. Check Bag for fatigue, thirst, hunger and infection.",
   "Food eases hunger and thirst and restores stamina. Medicine heals and reduces infection. Rest reduces fatigue. At Haven, assign a patient and worker in the Infirmary and keep medicine stocked.",
   "Deaths are permanent outside Sandbox. If a trip goes badly, use Pause > Request rescue before HP reaches zero. Rescue costs health. Your haul stays on the ground for recovery."],
  ["Cars and cargo","Approach a parked car, select Drive and steer with movement controls. Roads are faster and gentler on the vehicle. Off-road travel costs condition. Engines draw attention.",
   "Select Park to leave. Open Bag beside the vehicle to Store and Take cargo, use fuel to refuel or materials to repair. Cars carry up to 80 units and stay where parked."],
  ["Haven, staffing and upgrades","Upper plots are outdoors and lower plots are indoors. Walk to a building to assign a worker or upgrade it. A new facility takes 60 game minutes, or 30 with an engineer assigned. Staffing costs no stamina. Level 2 opens a second position. Both workers contribute and earn experience. Assigning a worker moves them from their previous room. A paused clock or open camp panel stops construction.",
   "Approach the central Command Center to choose Farmstead for food, Industrial for materials or Fortified for defense. Base upgrades require four survivors. Storage increases resource limits. Sleeping Quarters add two beds per level and restore stamina.",
   "Menu offers time controls, an event log and dispatch missions. A dispatch sends another survivor out automatically. Riskier locations can cost stamina and cause injuries or failed trips."],
  ["Production, farms and research","Trade twice with a group to recruit. Community also lets two unrelated adults raise a new crew member over five game days. Open Community for water, beds, power and the kitchen garden. A Water Collector adds water. Low water hurts food production. A staffed Generator burns fuel and raises workshop output. Workshops produce materials. Recycling Plants recover materials and fuel.",
   "A Garden or Greenhouse lets you plant bonus crops. Radishes take 3 game hours and 4 water. Beans take 8 hours and 6 water. Return to Community to harvest before storage fills.",
   "Research earns 1 RP per game hour plus 1 per worker per Radio Room level. Spend points in Menu > Research.",
   ...projects.map(p=>p.name+" / "+p.cost+" RP / "+p.effect)],
  ["Raids and defense","At 22:00 Haven faces a raid, even during field trips. Check Menu > Defense for power, current odds and wall condition. Staff towers and improve the base. A barricade costs 8 materials and adds 12 defense for one raid. Spend 10 materials to restore up to 25 wall integrity.",
   "Raids can cost supplies and injure residents. A collapsed wall can destroy a facility. Check the event log after you return."],
  ["Neighbors, recruitment and territory","Community lists radio contacts. Trade 5 food for 4 materials and trust. Send 4 requested supplies before an aid deadline for 2 trust. Unanswered requests can cost lives. Recruitment needs 2 trust, a spare bed and a group with at least two people.",
   "Clear nearby threats, enter an unclaimed building and open Bag. Spend 5 packed materials to claim it. Safe routes deliver one unit of the site's resource each hour.",
   "In Community > Territory, turn an outpost into a settlement for 20 materials and 10 food. Settlers consume food and gather stock. Transfer it while the route is clear."],
];

export default function Guide({close}:{close:()=>void}) {
  const [query,setQuery]=useState("");
  const matches=topics.filter(parts=>query.toLowerCase().trim().split(/\s+/).every(word=>parts.join(" ").toLowerCase().includes(word)));
  return <div className="guide" role="dialog" aria-modal="true" aria-label="Game help" onKeyDown={e=>{e.stopPropagation();if(e.key==="Escape")close();}}>
    <section>
      <header><button onClick={close}>Close</button><h2>Field guide</h2>
        <input type="search" placeholder="Search controls, upgrades, farming..." aria-label="Search help" value={query} onChange={e=>setQuery(e.target.value)}/>
      </header>
      {!matches.length && <p>No match. Try a shorter term or clear your search.</p>}
      {matches.map(([title,...lines],i)=><details key={title+!!query} open={!!query || i===0}>
        <summary>{title}</summary>
        {lines.map(text=><p key={text}>{text}</p>)}
      </details>)}
    </section>
  </div>;
}
