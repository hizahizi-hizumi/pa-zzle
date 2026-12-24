import { trialWorldChoices } from "@/games/number-snake/ui/world-trial/use-trial-world";
import { cn } from "@/lib/utils";

type TrialWorldSwitcherProps = {
  worldId: string;
  onSelect: (worldId: string) => void;
};

/** 盤面の大きさを変えないよう、待ったの列の空きに重ねる。 */
export function TrialWorldSwitcher({
  worldId,
  onSelect,
}: TrialWorldSwitcherProps) {
  return (
    <select
      aria-label="世界"
      value={worldId}
      onChange={(event) => onSelect(event.target.value)}
      className={cn(
        "absolute left-0 lg:top-full h-10 max-w-32 rounded-full border border-black/20 bg-white/80 px-2 text-base text-black",
      )}
    >
      {trialWorldChoices.map(({ id, label }) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
