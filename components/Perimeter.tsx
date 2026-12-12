import { raidForecast } from "../lib/gameLogic";

export default function Perimeter({ minutes, defense, wall, open }: {
  minutes: number; defense: number; wall: number; open: () => void;
}) {
  const { remaining, chance } = raidForecast(minutes, defense);
  return <button onClick={open} className="raid-bar">
    <strong>Raid in {Math.floor(remaining / 60)}h {remaining % 60}m</strong>
    <span>{chance}% to repel</span>
    <span>Wall {wall}% &rsaquo;</span>
  </button>;
}
