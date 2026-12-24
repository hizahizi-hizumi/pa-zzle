import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";
import { getGlintPath } from "@/games/fleet-puzzle/ui/board/sea-glint";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";

type FleetPuzzleMarkIconProps = { mark: FleetPuzzlePlacedMark };

const singleShipView: Pick<FleetPuzzleBoardView, "size" | "cells"> = {
  size: 1,
  cells: [
    {
      given: null,
      mark: "ship",
      ship: {
        shape: "single",
        connectedSides: [],
        found: true,
        violation: null,
      },
    },
  ],
};

/** 盤面の1マスを切り出した、船か海の絵。 */
export function FleetPuzzleMarkIcon({ mark }: FleetPuzzleMarkIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1 1"
      className="size-7 shrink-0 rounded-sm bg-(--sea-water)"
      style={seaColorStyle}
    >
      {mark === "ship" ? (
        <FleetPuzzleShip view={singleShipView} cellIndices={[0]} />
      ) : (
        <path
          d={getGlintPath({ x: 0.5, y: 0.5 })}
          className="stroke-(--sea-glint)"
          strokeWidth={0.08}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
