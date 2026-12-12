import { raidForecast } from "../lib/gameLogic";

type Props = {
  pressure?:number; minutes: number; defense: number; wallIntegrity: number; materials: number;
  ready: boolean; brace: () => void; onRepairWall: () => void;
};

export default function BaseStatus({ pressure=0, minutes, defense, wallIntegrity, materials, ready, brace, onRepairWall }: Props) {
  const { day, power, chance } = raidForecast(minutes, defense-pressure);
  return <div className="space-y-4">
    <p className="text-zinc-400">Day {day} at 22:00 &middot; Raid power {power+pressure}</p>
    <h3 className="text-2xl font-bold text-amber-200">{chance}% chance to repel</h3>
    <p>Defense {defense} &middot; Wall {wallIntegrity}% &middot; {Math.floor(materials)} materials</p>
    <button className="action" onClick={brace} disabled={ready || materials < 8}>
      {ready ? "Barricade active (+12)" : "Barricade (+12 next raid) / 8 mats"}
    </button>
    <button className="action" onClick={onRepairWall} disabled={materials < 10 || wallIntegrity >= 100}>
      {wallIntegrity === 100 ? "Wall fully repaired" : "Repair wall (+" + Math.min(25, 100 - wallIntegrity) + ") / 10 mats"}
    </button>
  </div>;
}
