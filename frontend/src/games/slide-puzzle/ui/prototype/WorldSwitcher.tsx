import {
  selectWorld,
  useSelectedWorld,
  worldGroups,
} from "@/games/slide-puzzle/ui/prototype/world";

export function WorldSwitcher() {
  const selected = useSelectedWorld();
  return (
    <div className="absolute inset-x-0 bottom-1 flex justify-center gap-2 text-[11px] text-black lg:right-auto lg:bottom-8 lg:left-4 lg:flex-col">
      {worldGroups.map(({ label, worlds }) => (
        <div key={label} className="flex items-center gap-0.5 lg:flex-wrap">
          {label === null ? null : <span className="lg:w-full">{label}</span>}
          {worlds.map(({ id, label: worldLabel }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === selected}
              onClick={() => selectWorld(id)}
              className="cursor-pointer rounded-full bg-white/80 px-1.5 py-1.5 aria-pressed:bg-black aria-pressed:text-white"
            >
              {worldLabel}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
