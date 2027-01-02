import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import {
  CLUE_BASELINE_OFFSET,
  CLUE_FONT_SIZE,
  OVER_RIM_RADIUS,
  OVER_RIM_WIDTH,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import {
  type BoardPoint,
  ISLAND_RADIUS,
} from "@/games/bridges/ui/board/board-geometry";
import {
  bridgesIslandTones,
  bridgesToneClassNames,
} from "@/games/bridges/ui/bridges-tone";
import { cn } from "@/lib/utils";

type IslandDiscProps = {
  center: BoardPoint;
  clue: number;
  status: BridgesIslandStatus;
  lit?: boolean;
};

export function IslandDisc({
  center,
  clue,
  status,
  lit = false,
}: IslandDiscProps) {
  const tone = bridgesIslandTones[status];
  return (
    <>
      <circle
        cx={center.x}
        cy={center.y}
        r={ISLAND_RADIUS}
        className={lit ? bridgesToneClassNames.islandLit : tone.land}
      />
      {tone.rim && (
        <circle
          cx={center.x}
          cy={center.y}
          r={OVER_RIM_RADIUS}
          fill="none"
          strokeWidth={OVER_RIM_WIDTH}
          className={tone.rim}
        />
      )}
      <text
        x={center.x}
        y={center.y + CLUE_FONT_SIZE * CLUE_BASELINE_OFFSET}
        textAnchor="middle"
        fontSize={CLUE_FONT_SIZE}
        className={cn("select-none", tone.clue)}
      >
        {clue}
      </text>
    </>
  );
}
