import type { ResourceMap } from "../lib/types";

const resourceLabels: Record<keyof ResourceMap, string> = {
  food: "Food",
  materials: "Mats",
  ammo: "Ammo",
  fuel: "Fuel",
  medicine: "Meds",
};

function rateText(value: number) {
  if (value > 0) return `+${value.toFixed(1)}`;
  return value.toFixed(1);
}

type Props = {
  resources: ResourceMap;
  resourceRates: ResourceMap;
  storageCaps: ResourceMap;
  compact?: () => void;
};

export default function TopBar({ resources, resourceRates, storageCaps, compact }: Props) {
  const keys = Object.keys(resources) as (keyof ResourceMap)[];
  if (compact) return (
    <button aria-label="View supply totals and production" onClick={compact}
      className="grid w-full grid-cols-5 divide-x divide-white/10 rounded-xl bg-white/5 py-2 hover:bg-white/10">
      {keys.map(key => <span key={key} className="text-xs text-zinc-400">{resourceLabels[key]}
        <b className={resourceRates[key] < 0 ? "block text-base text-orange-300" : "block text-base text-white"}>{Math.floor(resources[key])}</b>
      </span>)}
    </button>
  );
  return <div className="divide-y divide-white/10">
    {keys.map(key => <div key={key} className="flex justify-between py-4">
      <span className="w-24 capitalize">{key}</span>
      <b>{Math.floor(resources[key])} / {storageCaps[key]}</b>
      <span className={resourceRates[key] < 0 ? "text-orange-300" : "text-teal-300"}>{rateText(resourceRates[key] * 6)}/hr</span>
    </div>)}
  </div>;
}
