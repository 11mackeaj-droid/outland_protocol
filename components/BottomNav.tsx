export type MainTab = "shelter" | "map";
export type Panel = "Community" | "World map" | "Explore" | "People" | "Research" | "Menu" | "Log" | "Defense" | "Supplies";

const tabs = [
  ["shelter", "Shelter", "M3 11L12 3L21 11V21H15V14H9V21H3Z"],
  ["map", "Map", "M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21ZM9 3V18M15 6V21"],
  ["People", "People", "M15 21V18Q15 14 9 14T3 18V21M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M17 4Q23 7 17 11M18 15Q22 16 21 21"],
  ["Explore", "Explore", "M12 2L21 21L12 16L3 21Z"],
  ["Menu", "Menu", "M3 6H21M3 12H21M3 18H21"],
] as const;

export default function BottomNav({ activeTab, onTabChange, open }: {
  activeTab: MainTab; onTabChange: (tab: MainTab) => void; open: (panel: Panel) => void;
}) {
  return <nav className="border-t border-white/10 bg-[#101619] pb-[env(safe-area-inset-bottom)]">
    <div className="mx-auto grid max-w-xl grid-cols-5">
      {tabs.map(([id, label, path]) => (
        <button key={id} aria-current={activeTab === id ? "page" : undefined}
          onClick={() => id === "shelter" || id === "map" ? onTabChange(id) : open(id)}
          className="flex flex-col items-center gap-1 py-3 text-[11px] font-semibold text-zinc-400 hover:text-white aria-[current=page]:text-amber-300">
          <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>
          {label}
        </button>
      ))}
    </div>
  </nav>;
}
