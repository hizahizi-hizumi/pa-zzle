import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";
import { WaterMark } from "@/games/fleet-puzzle/ui/board/WaterMark";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";

type FleetPuzzleMarkIconProps = { mark: FleetPuzzlePlacedMark };

const singleShipView: Pick<FleetPuzzleBoardView, "size" | "cells"> = {
  size: 1,
  cells: [
    {
      given: null,
      mark: "ship",
      ship: { shape: "single", connectedSides: [], violation: null },
    },
  ],
};

/** 置くと盤面に現れる、船か海の絵。 */
export function FleetPuzzleMarkIcon({ mark }: FleetPuzzleMarkIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1 1"
      className="size-8 shrink-0"
      style={seaColorStyle}
    >
      <rect width={1} height={1} className="fill-(--sea-water)" />
      {mark === "ship" ? (
        <FleetPuzzleShip view={singleShipView} cellIndices={[0]} />
      ) : (
        <WaterMark center={{ x: 0.5, y: 0.5 }} />
      )}
    </svg>
  );
}
