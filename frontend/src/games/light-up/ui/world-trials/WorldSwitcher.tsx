import {
  isWorldSwitcherHidden,
  lightUpWorlds,
  selectLightUpWorld,
  useLightUpWorld,
} from "@/games/light-up/ui/world-trials/world-selection";
import { cn } from "@/lib/utils";

export function WorldSwitcher() {
  const world = useLightUpWorld();
  if (isWorldSwitcherHidden()) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="試作の世界"
      className="mx-auto flex h-9 items-center rounded-full bg-background/90 p-0.5 text-meta shadow-raised"
    >
      {lightUpWorlds.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === world}
          onClick={() => selectLightUpWorld(id)}
          className={cn(
            "h-8 whitespace-nowrap rounded-full px-2.5 text-xs",
            id === world && "bg-foreground font-bold text-background",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
