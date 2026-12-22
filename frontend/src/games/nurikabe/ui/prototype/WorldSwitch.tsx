import {
  comparedWorlds,
  setWorld,
  useWorld,
  worlds,
} from "@/games/nurikabe/ui/prototype/world";
import { cn } from "@/lib/utils";

export function WorldSwitch() {
  const world = useWorld();
  return (
    <div className="flex justify-center gap-1">
      {worlds
        .filter(({ id }) => comparedWorlds.includes(id))
        .map(({ id, label }) => (
          <button
            key={id}
            type="button"
            data-world={id}
            onClick={() => setWorld(id)}
            className={cn(
              "rounded-full px-2.5 py-1.5 text-[11px] leading-none",
              id === world ? "bg-black text-white" : "bg-white/80 text-black",
            )}
          >
            {label}
          </button>
        ))}
    </div>
  );
}
