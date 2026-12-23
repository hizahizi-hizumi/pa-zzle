import { trialWorlds } from "@/games/shikaku/ui/world-trial/use-trial-world";
import { cn } from "@/lib/utils";

type TrialWorldSwitcherProps = {
  worldId: string;
  onSelect: (worldId: string) => void;
};

export function TrialWorldSwitcher({
  worldId,
  onSelect,
}: TrialWorldSwitcherProps) {
  return (
    <div className="flex h-10 items-center justify-center gap-1 overflow-x-auto">
      {[
        ["now", "今"],
        ...Object.entries(trialWorlds).map(([id, { label }]) => [id, label]),
      ].map(([id = "", label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          className={cn(
            "h-8 shrink-0 rounded-full bg-white/70 px-2.5 text-xs",
            id === worldId && "bg-black text-white",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
