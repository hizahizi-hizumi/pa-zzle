import {
  selectWorld,
  useWorld,
  worlds,
} from "@/games/kotoba-ate/ui/prototype/world";

export function WorldSwitcher() {
  const world = useWorld();
  const index = worlds.findIndex(({ id }) => id === world);
  function move(step: number) {
    selectWorld(worlds[(index + step + worlds.length) % worlds.length]!.id);
  }
  return (
    <div className="fixed top-0.5 left-1 z-50 flex h-7 items-center rounded-full bg-black/75 font-bold font-sans text-[0.75rem] text-white">
      <button
        type="button"
        aria-label="前の案"
        className="h-7 w-8"
        onClick={() => move(-1)}
      >
        ‹
      </button>
      <span className="min-w-11 text-center">{worlds[index]!.name}</span>
      <button
        type="button"
        aria-label="次の案"
        className="h-7 w-8"
        onClick={() => move(1)}
      >
        ›
      </button>
    </div>
  );
}
