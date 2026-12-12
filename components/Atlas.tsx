import {facade} from "../lib/scenery";
import {ready} from "../lib/sprites";
import { useEffect,useState } from "react";
import { cuts, distance, gate, regionIndex, regions, highwayCount, routes, districts, landmarks, onLand, sites, type Point } from "../lib/field";

type Props = {
  groups?:import("../lib/community").Neighbor[];
  colonies?:import("../lib/community").Colony[];
  enemies?:import("../lib/field").Enemy[];
  world?:import("../lib/field").Run["world"];
  position?:Point;
  searched?:number[];
  pin?:Point|null;
  mark:(point:Point|null)=>void;
};

export default function Atlas({groups,colonies,enemies,world,position=gate,searched=[],pin,mark}:Props) {
  const swarm=enemies?.filter(e=>e.hp && e.swarm)??[];
  const target=sites[swarm[0]?.swarm?.target??-1];
  const [icons,setIcons]=useState<string[]>([]);
  useEffect(()=>{
    let timer=0,attempt=0;
    function draw(){
      if(!ready()){if(attempt++<80)timer=window.setTimeout(draw,100);return;}
      const canvas=document.createElement("canvas");
      canvas.width=88;canvas.height=92;
      const ctx=canvas.getContext("2d");
      if(!ctx)return;
      ctx.imageSmoothingEnabled=false;
      setIcons(sites.map(s=>{
        ctx.clearRect(0,0,88,92);
        facade(ctx,{...s,x:44,y:62});
        return canvas.toDataURL();
      }));
    }
    timer=window.setTimeout(draw,0);
    return ()=>clearTimeout(timer);
  },[]);
  const [zoom,setZoom]=useState(1);
  const region=regions[regionIndex(position.x,position.y)];
  const dest=pin && regions[regionIndex(pin.x,pin.y)];
  const site=pin && sites.find(s=>distance(s,pin)<2);
  return <div className="atlas">
    <h3>World map &middot; {region.name}</h3>
    <button className="action" onClick={()=>setZoom(zoom===3?1:zoom+1)}>Zoom {zoom}x / scroll to pan</button>
    <div style={{aspectRatio:"1",overflow:"auto",touchAction:"pan-x pan-y"}}>
    <svg style={{width:zoom*100+"%",maxWidth:"none",touchAction:"pan-x pan-y"}} viewBox="0 0 2400 2400" aria-label="World map. Select a destination." onClick={e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      const pt={x:(e.clientX-rect.left)*2400/rect.width,y:(e.clientY-rect.top)*2400/rect.height};
      if(!onLand(pt)) return;
      const nearest=sites.filter(s=>distance(pt,s)<90).sort((a,b)=>distance(pt,a)-distance(pt,b))[0];
      mark(nearest ? {x:nearest.x,y:nearest.y}:pt);
    }}>
      <rect width="2400" height="2400" fill="#335a6e"/>
      {districts.map((ring,i)=><polygon key={i} points={ring.map(p=>p.x+","+p.y).join(" ")} fill={regions[i].ground} stroke="#e0ba7b" strokeWidth="3"/>)}
      {routes.map((line,i)=><polyline key={i} points={line.map(p=>p.x+","+p.y).join(" ")} stroke={i<highwayCount?"#57463a":"#e7cc8d"} fill="none" strokeWidth={i<highwayCount?14:6} strokeLinejoin="round"/>)}
      {sites.slice(0,100).map(s=>{
        if(icons[s.id])return <image key={s.id} x={s.x-52} y={s.y-55} width={104} height={110} href={icons[s.id]} opacity={searched.includes(s.id)?0.6:1} style={{imageRendering:"pixelated"}}><title>{s.kind}</title></image>;
        const color=searched.includes(s.id)?"#524d48":world?.discovered.includes(s.id)?"#ffe69d":"#e2d7b6";
        const symbol=s.loot==="medicine"?"M-9 -29H9V-9H29V9H9V29H-9V9H-29V-9H-9Z":
          s.loot==="food"?"M0 -31L30 -3V24H-30V-3Z":
          s.loot==="fuel"?"M0 -30L25 4L17 25H-17L-25 4Z":
          s.loot==="ammo"?"M0 -30L28 0L0 30L-28 0Z":"M-26 -23H26V23H-26Z";
        return <path key={s.id} transform={"translate("+s.x+" "+s.y+")"} d={symbol} fill={color} stroke="#3a3034" strokeWidth="7"/>;
      })}
      {sites.filter(s=>landmarks[s.id]).map(s=><g key={s.id}>
        <circle cx={s.x} cy={s.y} r="60" stroke="#f7bd56" strokeWidth="9" fill="none"/>
        {zoom>1 && <text x={s.x} y={s.y-49} fontSize="52" textAnchor="middle" fill="white" stroke="#302437" strokeWidth="13" paintOrder="stroke">{landmarks[s.id]}</text>}
      </g>)}
      {regions.map((r,i)=><text key={i} x={(cuts[i%3]+cuts[i%3+1])/2} y={cuts[Math.floor(i/3)]+220} textAnchor="middle" fontSize="111" fontWeight="bold" fill="#fff9d3" stroke="#2b2533" strokeWidth="28" paintOrder="stroke">{r.name}</text>)}
      <path d="M1110 1180L1200 1100L1290 1180V1270H1110Z" fill="#fa8b49" stroke="#322433" strokeWidth="18"/>
      {enemies?.filter(e=>e.hp && distance(e,position)<160).map((e,i)=><circle key={"threat"+i} cx={e.x} cy={e.y} r="17" fill="#d93535" stroke="#561623" strokeWidth="6"/>)}
      {groups?.filter(g=>g.people).map(g=><path key={g.name} transform={"translate("+sites[g.id].x+" "+sites[g.id].y+")"} d="M-55 35L0 -60L55 35Z" fill={g.deadline?"#ffe83b":"#bed6ff"} stroke="#1a2f51" strokeWidth="11"/>)}
      {colonies?.map(a=><rect key={"town"+a.site} x={sites[a.site].x-68} y={sites[a.site].y-68} width="136" height="136" fill="#121e19" stroke="#c6ffab" strokeWidth="14"/>)}
      {world?.posts.map(id=><circle key={id} cx={sites[id].x} cy={sites[id].y} r="50" stroke="#25342a" strokeWidth="10" fill="#73ff78"/>)}
      {world?.cars.filter(car=>distance(car,position)<240).map((car,i)=><rect key={i} x={car.x-18} y={car.y-18} width="36" height="36" fill="white" stroke="#25342a" strokeWidth="10"/>)}
      {!!swarm.length && <g pointerEvents="none">
        <line x1={swarm[0].x} y1={swarm[0].y} x2={target?.x??1200} y2={target?.y??1200} stroke="#ff725a" strokeWidth="17" strokeDasharray="30 22"/>
        {swarm.map(e=><circle key={e.swarm!.index} cx={e.x} cy={e.y} r="28" fill="#ff5446" stroke="#5e1730" strokeWidth="8"/>)}
      </g>}
      {pin && <><line x1={position.x} y1={position.y} x2={pin.x} y2={pin.y} stroke="#fff" strokeDasharray="32 22" strokeWidth="15"/>
        <circle cx={pin.x} cy={pin.y} r="63" fill="#ff5984" stroke="#47182f" strokeWidth="20"/></>}
      <circle cx={position.x} cy={position.y} r="46" fill="#43ffff" stroke="#19263b" strokeWidth="21"/>
    </svg></div>
    <p><b className="text-cyan-300">You</b> / <b className="text-orange-300">Lodge</b> / <b className="text-amber-200">Landmarks</b> / <b className="text-green-300">Outposts</b></p>
    {!!swarm.length && <p className="text-orange-200">Horde of {swarm.length} roaming {target?"toward "+(landmarks[target.id]??target.kind):"in the wild"}. Disperses at 22:00.</p>}
    <p>Faded roofs have been searched. Triangles mark neighbors. Yellow means aid needed. Red dots mark local threats.</p>
    {site && groups?.filter(g=>g.id===site.id).map(g=><p key={g.id}>{g.name} / Trust {g.trust} / {g.deadline?"Needs "+g.request:"No request"}</p>)}
    {dest && pin ? <div>
      <b>{dest.name} {site && " / "+(landmarks[site.id]??site.kind)+" / "+site.loot} &middot; {Math.round(distance(position,pin)/4)}m</b>
      <p>Danger {dest.danger}/3 {dest.danger>0 && " / +"+dest.danger+" "+dest.loot+" per crate"}</p>
      <button className="action" onClick={()=>mark(null)}>Clear waypoint</button>
    </div> : <p>Tap the map to set a waypoint.</p>}
  </div>;
}
