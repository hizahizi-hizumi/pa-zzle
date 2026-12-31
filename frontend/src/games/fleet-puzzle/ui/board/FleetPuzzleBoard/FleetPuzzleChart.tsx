import { Fragment } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { listFleetPuzzleShipGroups } from "@/games/fleet-puzzle/puzzle/ships";
import {
  getCellCenter,
  getChartViewBox,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleGivenLock } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleGivenLock";
import { FleetPuzzleSea } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleSea";
import { FleetPuzzleViolationMarks } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationMarks";
import { FleetPuzzleViolationOutlines } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationOutlines";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";
import { cn } from "@/lib/utils";

type FleetPuzzleChartProps = {
  view: FleetPuzzleBoardView;
  operation: FleetPuzzleOperation | null;
  completed: boolean;
};

type FleetPuzzleGridLinesProps = { size: number; completed: boolean };

/** マスの境い目。SVG の線は画素の端数で濃さが線ごとに変わるので、画素にそろって描かれる要素の境界線で引く。 */
function FleetPuzzleGridLines({ size, completed }: FleetPuzzleGridLinesProps) {
  const offsets = Array.from(
    { length: size - 1 },
    (_, index) =>
      `calc(100% * ${index + 1} / ${size} - var(--border-width-play-rule) / 2)`,
  );
  return (
    <div
      aria-hidden="true"
      data-clear="vanish"
      className={cn(
        "pointer-events-none absolute inset-0",
        completed && "opacity-0",
      )}
    >
      <div className="absolute inset-0">
        {offsets.map((offset) => (
          <Fragment key={offset}>
            <div
              className="absolute inset-y-0 border-play-rule border-l-(length:--border-width-play-rule)"
              style={{ left: offset }}
            />
            <div
              className="absolute inset-x-0 border-play-rule border-t-(length:--border-width-play-rule)"
              style={{ top: offset }}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** 空白・海・船を、マス幅を 1 とした絵に描く。 */
export function FleetPuzzleChart({
  view,
  operation,
  completed,
}: FleetPuzzleChartProps) {
  const { size, cells } = view;
  const shipGroups = listFleetPuzzleShipGroups(
    size,
    cells.map(({ ship }) => ship),
  );

  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={getChartViewBox(size)}
        className="pointer-events-none absolute inset-0 size-full"
      >
        <FleetPuzzleSea view={view} completed={completed} />
      </svg>
      <FleetPuzzleGridLines size={size} completed={completed} />
      <svg
        aria-hidden="true"
        viewBox={getChartViewBox(size)}
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <FleetPuzzleViolationOutlines view={view} />
        {shipGroups.map((cellIndices) => (
          <FleetPuzzleShip
            key={cellIndices[0]}
            view={view}
            cellIndices={cellIndices}
          />
        ))}
        <FleetPuzzleViolationMarks view={view} />
        {operation?.type === "line-rejected" && (
          <rect
            key={operation.id}
            data-motion="line-outline"
            x={
              operation.line.axis === "row" ? 0.06 : operation.line.index + 0.06
            }
            y={
              operation.line.axis === "row" ? operation.line.index + 0.06 : 0.06
            }
            width={operation.line.axis === "row" ? size - 0.12 : 0.88}
            height={operation.line.axis === "row" ? 0.88 : size - 0.12}
            className="fill-none stroke-play-given opacity-0"
            strokeWidth={0.07}
          />
        )}
        {operation?.type === "given-pressed" && (
          <FleetPuzzleGivenLock
            key={operation.id}
            center={getCellCenter(size, operation.cellIndex)}
          />
        )}
      </svg>
    </>
  );
}
