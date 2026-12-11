import { raidForecast } from "../lib/gameLogic";

function Skyline({ minutes }: { minutes: number }) {
  const hour = (minutes / 60) % 24;
  const night = hour < 5 || hour >= 20;
  const twilight = hour < 7 || hour >= 17;
  const sky = night ? ["#101931", "#526182"] : twilight ? ["#673f55", "#ffab55"] : ["#356671", "#e9d8a6"];
  return (
    <svg aria-hidden="true" viewBox="0 0 480 128" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="horizon" x2="0" y2="1">
          <stop stopColor={sky[0]} /><stop offset=".85" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <path fill="url(#horizon)" d="M0 0H480V128H0Z" />
      <circle cx="327" cy={night ? 36 : 80 - 50 * Math.sin((hour - 5) * Math.PI / 15)} r="17" fill={night ? "#d9ecff" : "#fff3c7"} />
      <path fill="#283f4b" opacity=".55" d="M0 81L90 23 211 75 272 48 318 81 433 31 480 64V128H0Z" />
      <path fill="#192b35" d="M0 102L148 57 212 95H237V70H259V81H269V59H278V79H288V89H329L427 61 480 88V128H0Z" />
      <g fill="#091419" stroke="#091419" strokeWidth="3">
        <path d="M0 102H285V92H343V98H480V128H0Z M354 53H405V59H354Z M359 51V34H399V51Z M353 33L366 26H393L405 33Z" />
        <path fill="none" d="M361 57L356 104 398 58 403 105 361 58M372 26V7M397 46Q433 81 480 49" />
        <path stroke="#ffcd78" strokeWidth="9" strokeDasharray="9 3" d="M362 43H396M292 101H334" />
      </g>
      <circle cx="372" cy="7" r="2.5" fill="#ff6055" />
      {Array.from({ length: 17 }, (_, i) => (
        <path key={i} transform={`translate(${218 + i * 17} ${109 - (i * 13) % 22}) scale(${0.5 + (i % 5) / 5})`}
          fill="#091419" d="M0 0L-9 0 -4 -9 -7 -9 0 -25 7 -9 4 -9 9 0Z" />
      ))}
    </svg>
  );
}

export default function Perimeter({ minutes, defense, wall, open }: {
  minutes: number; defense: number; wall: number; open: () => void;
}) {
  const { remaining, chance } = raidForecast(minutes, defense);
  return <button onClick={open} className="relative isolate block w-full overflow-hidden rounded-xl text-left ring-1 ring-white/10 hover:ring-amber-300">
    <Skyline minutes={minutes} />
    <div className="relative bg-gradient-to-r from-[#071015] via-[#071015]/65 to-transparent p-3 sm:p-5">
      <h2 className="text-lg font-bold">Raid in {Math.floor(remaining / 60)}h {remaining % 60}m</h2>
      <p className="text-sm text-zinc-200">{chance}% to repel &middot; Wall {wall}%</p>
      <span className="mt-1 block text-xs font-semibold text-amber-200">Manage defense &rarr;</span>
    </div>
  </button>;
}
