import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { cn } from "@/lib/utils";

type HowToPlayFigureProps = {
  view: FleetPuzzleBoardView;
  size: "goal" | "example";
  label: string;
};

const sizeClassNames = {
  goal: "w-[min(100cqw,var(--how-to-play-goal-board-max,100cqw),24rem)]",
  example: "w-40",
} as const satisfies Record<HowToPlayFigureProps["size"], string>;

function ignoreInput() {}

export function HowToPlayFigure({ view, size, label }: HowToPlayFigureProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("aspect-square shrink-0", sizeClassNames[size])}
    >
      <div aria-hidden="true" inert className="size-full">
        <FleetPuzzleBoard
          view={view}
          interactionDisabled
          onTraceStroke={ignoreInput}
          onEndStroke={ignoreInput}
          onCancelStroke={ignoreInput}
          onPressClue={ignoreInput}
        />
      </div>
    </div>
  );
}
