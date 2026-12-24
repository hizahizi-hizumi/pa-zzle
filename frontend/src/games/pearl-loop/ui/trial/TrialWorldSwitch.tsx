import {
  chooseTrialWorld,
  type TrialWorldId,
  trialWorldIds,
} from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { cn } from "@/lib/utils";

type TrialWorldSwitchProps = { worldId: TrialWorldId };

const labels = {
  now: "今",
  a: "A",
  b: "B",
  c: "C",
  d: "D",
  e: "E",
} as const satisfies Record<TrialWorldId, string>;

const sides = [trialWorldIds.slice(0, 3), trialWorldIds.slice(3)];

/** 待ったのボタンを挟んで、左右に3つずつ並べる。 */
export function TrialWorldSwitch({ worldId }: TrialWorldSwitchProps) {
  return (
    <div
      role="group"
      aria-label="試作の世界"
      className="pointer-events-none absolute inset-x-0 bottom-2 flex h-14 items-center justify-center gap-18"
    >
      {sides.map((ids) => (
        <div key={ids[0]} className="flex">
          {ids.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === worldId}
              className={cn(
                "pointer-events-auto flex h-11 w-10 touch-manipulation items-center justify-center text-play-meta outline-none focus-visible:outline-2 focus-visible:outline-ring",
                id === worldId
                  ? "font-bold text-foreground underline underline-offset-4"
                  : "text-muted-foreground",
              )}
              onClick={() => chooseTrialWorld(id)}
            >
              {labels[id]}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
