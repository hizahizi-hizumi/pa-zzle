import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import { FleetPuzzleWarshipFittings } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleWarshipFittings";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getGlintPath } from "@/games/fleet-puzzle/ui/board/sea-glint";
import type { ShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";

const gunboat: ShipPiece = { kind: "gunboat" };

/** 盤面の1マスを切り出した、船か海の絵。 */
export function FleetPuzzleMarkIcon({ mark }: { mark: FleetPuzzlePlacedMark }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-0.5 -0.5 1 1"
      className="size-7 shrink-0 rounded-sm bg-(--sea-water)"
      style={seaColorStyle}
    >
      {mark === "ship" ? (
        <>
          <g className="fill-(--sea-hull)">
            <FleetPuzzleShipPieceShape piece={gunboat} layer="hull" />
          </g>
          <g className="fill-(--sea-deck)">
            <FleetPuzzleShipPieceShape piece={gunboat} layer="deck" />
          </g>
          <FleetPuzzleWarshipFittings length={1} />
        </>
      ) : (
        <path
          d={getGlintPath({ x: 0, y: 0 })}
          className="stroke-(--sea-glint)"
          strokeWidth={0.08}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
