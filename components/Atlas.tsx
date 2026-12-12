import { cuts, distance, gate, regionIndex, regions, roads, sites, type Point } from "../lib/field";

type Props = {
  position?:Point;
  searched?:number[];
  pin?:Point|null;
  mark:(point:Point|null)=>void;
};

export default function Atlas({position=gate,searched=[],pin,mark}:Props) {
  const region=regions[regionIndex(position.x,position.y)];
  const dest=pin && regions[regionIndex(pin.x,pin.y)];
  const site=pin && sites.find(s=>distance(s,pin)<2);
  return <div className="atlas">
    <h3>World map &middot; {region.name}</h3>
    <svg viewBox="0 0 2400 2400" aria-label="World map. Select a destination." onClick={e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      const pt={x:(e.clientX-rect.left)*2400/rect.width,y:(e.clientY-rect.top)*2400/rect.height};
      const nearest=sites.find(s=>distance(pt,s)<90);
      mark(nearest ? {x:nearest.x,y:nearest.y}:pt);
    }}>
      {regions.map((r,i)=>{
        const col=i%3,row=Math.floor(i/3);
        return <rect key={i} x={cuts[col]} y={cuts[row]} width={cuts[col+1]-cuts[col]} height={cuts[row+1]-cuts[row]} fill={r.ground}/>;
      })}
      {roads.map(a=><path key={a} d={"M0 "+a+"h2400M"+a+" 0v2400"} stroke="#493d39" strokeWidth="11" opacity=".55"/>)}
      {sites.slice(0,100).map(s=><rect key={s.id} x={s.x-21} y={s.y-21} width="42" height="42" fill={searched.includes(s.id)?"#675858":"#ffe69d"} stroke="#473534" strokeWidth="10"/>)}
      {regions.map((r,i)=><text key={i} x={(cuts[i%3]+cuts[i%3+1])/2} y={cuts[Math.floor(i/3)]+220} textAnchor="middle" fontSize="111" fontWeight="bold" fill="#fff9d3" stroke="#2b2533" strokeWidth="28" paintOrder="stroke">{r.name}</text>)}
      <path d="M1110 1180L1200 1100L1290 1180V1270H1110Z" fill="#fa8b49" stroke="#322433" strokeWidth="18"/>
      {pin && <><line x1={position.x} y1={position.y} x2={pin.x} y2={pin.y} stroke="#fff" strokeDasharray="32 22" strokeWidth="15"/>
        <circle cx={pin.x} cy={pin.y} r="63" fill="#ff5984" stroke="#47182f" strokeWidth="20"/></>}
      <circle cx={position.x} cy={position.y} r="46" fill="#43ffff" stroke="#19263b" strokeWidth="21"/>
    </svg>
    <p><b className="text-cyan-300">You</b> / <b className="text-orange-300">Lodge</b> / <b className="text-amber-200">Supplies</b></p>
    {dest && pin ? <div>
      <b>{dest.name} {site && " / "+site.kind} &middot; {Math.round(distance(position,pin)/4)}m</b>
      <p>Danger {dest.danger}/3 {dest.danger>0 && " / +"+dest.danger+" "+dest.loot+" per crate"}</p>
      <button className="action" onClick={()=>mark(null)}>Clear waypoint</button>
    </div> : <p>Tap the map to set a waypoint.</p>}
  </div>;
}
