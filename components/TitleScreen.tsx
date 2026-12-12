import {useState} from "react";
import Guide from "./Guide";
import type { PlayMode } from "../lib/campaign";

const choices = [
  ["Campaign","Keep a community alive through scavenging, building and night raids."],
  ["Story","Last Light / Follow a broken radio signal and bring a stranger home."],
  ["Sandbox","Free construction, unlocked research and invulnerable explorers."],
] as const;

export default function TitleScreen({play,days}:{play:(mode:PlayMode)=>void;days:Partial<Record<PlayMode,number>>}) {
  const [help,show]=useState(false);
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
      <p>Each mode saves separately on this device.</p>
    </section>
  </main>;
}
