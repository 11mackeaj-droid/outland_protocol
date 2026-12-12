import {useState} from "react";
import Guide from "./Guide";
import { saveKeys, type PlayMode } from "../lib/campaign";

const choices = [
  ["Campaign","Keep a community alive through scavenging, building and exploration."],
  ["Story","Last Light / Follow a broken radio signal and bring a stranger home."],
  ["Sandbox","Free construction, unlocked research and invulnerable explorers."],
] as const;

export default function TitleScreen({play,days,restart}:{restart:(mode:PlayMode)=>void;play:(mode:PlayMode)=>void;days:Partial<Record<PlayMode,number>>}) {
  const [help,show]=useState(false);
  const [manage,setManage]=useState(false);
  const [selected,select]=useState<PlayMode>("Campaign");
  const [message,report]=useState("");
  function erase(all:boolean){
    const modes=all?choices.map(c=>c[0]):[selected];
    if(!window.confirm("Permanently erase "+(all?"ALL modes":selected)+" on this device? This removes autosaves, checkpoints and any associated legacy backup. This cannot be undone.")) return;
    try{
      for(const key of modes.flatMap(saveKeys)) localStorage.removeItem(key);
      window.location.reload();
    }catch{report("Could not complete deletion. Check device storage permissions.")}
  }
  if(manage) return <main className="title-screen"><section>
    <h1>Manage <span>saves</span></h1>
    <label>Game mode<select className="block w-full bg-zinc-900 p-3" value={selected} onChange={e=>select(e.target.value as PlayMode)}>{choices.map(([m])=><option key={m}>{m}</option>)}</select></label>
    <button onClick={()=>{if(window.confirm("Choosing a founder will replace the "+selected+" autosave. Keep checkpoints and restart?")) restart(selected)}}><strong>Restart {selected}</strong><span>Keep the manual checkpoint. Pick a new founder.</span></button>
    <button onClick={()=>erase(false)}>Erase {selected} saves</button>
    <button className="text-red-300" onClick={()=>erase(true)}>Erase all three modes</button>
    <p role="status">{message}</p><button onClick={()=>setManage(false)}>Back</button>
  </section></main>;
  if(help) return <Guide close={()=>show(false)}/>;
  return <main className="title-screen">
    <section>
      <p className="tracking-[.32em] text-amber-200">HAVEN / CHANNEL 09</p>
      <h1>OUTLAND<br/><span>PROTOCOL</span></h1>
      {choices.map(([mode,detail],i)=><button key={mode} onClick={()=>play(mode)}>
        <strong><small>0{i+1}</small> {mode} <em>{days[mode]?"Day "+days[mode]:"Start"} &rsaquo;</em></strong>
        <span>{detail}</span>
      </button>)}
      <button onClick={()=>show(true)}><strong>Help / Field guide</strong></button>
      <button onClick={()=>setManage(true)}>Manage saves / Restart</button>
      <p>Each mode saves separately on this device.</p>
    </section>
  </main>;
}
