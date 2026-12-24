import {
  selectWorld,
  useSelectedWorld,
  worlds,
} from "@/games/slide-puzzle/ui/prototype/world";

export function WorldSwitcher() {
  const selected = useSelectedWorld();
  return (
    <div className="absolute inset-x-0 bottom-1 flex flex-wrap justify-center gap-1 lg:right-auto lg:bottom-8 lg:left-4 lg:flex-col">
      {worlds.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === selected}
          onClick={() => selectWorld(id)}
          className="cursor-pointer rounded-full bg-white/80 px-2 py-1.5 text-[11px] text-black aria-pressed:bg-black aria-pressed:text-white"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
