import {
  bowPaths,
  DECK_HALF_WIDTH,
  gunboatPaths,
  HULL_HALF_WIDTH,
  SEAM_REACH,
  sternPaths,
} from "@/games/fleet-puzzle/ui/board/ship-hull";
import type { ShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipPieceShapeProps = {
  piece: ShipPiece;
  layer: "hull" | "deck";
};

const LUMP_HALF_LENGTH = 0.32;
const LUMP_CORNER_RADIUS = 0.12;

/** 船体か甲板の1マス分。色は包む要素が決める。 */
export function FleetPuzzleShipPieceShape({
  piece,
  layer,
}: FleetPuzzleShipPieceShapeProps) {
  const halfWidth = layer === "hull" ? HULL_HALF_WIDTH : DECK_HALF_WIDTH;
  switch (piece.kind) {
    case "gunboat":
      return <path d={gunboatPaths[layer]} />;
    case "block":
      return (
        <rect
          x={-halfWidth}
          y={-halfWidth}
          width={halfWidth * 2}
          height={halfWidth * 2}
        />
      );
    case "bow":
      return (
        <path d={bowPaths[layer]} transform={`rotate(${piece.rotation})`} />
      );
    case "stern":
      return (
        <path d={sternPaths[layer]} transform={`rotate(${piece.rotation})`} />
      );
    case "body":
      return (
        <rect
          x={-SEAM_REACH}
          y={-halfWidth}
          width={SEAM_REACH * 2}
          height={halfWidth * 2}
          transform={`rotate(${piece.rotation})`}
        />
      );
    case "lump":
      return (
        <>
          <rect
            x={-LUMP_HALF_LENGTH}
            y={-LUMP_HALF_LENGTH}
            width={LUMP_HALF_LENGTH * 2}
            height={LUMP_HALF_LENGTH * 2}
            rx={LUMP_CORNER_RADIUS}
          />
          {piece.armRotations.map((rotation) => (
            <rect
              key={rotation}
              x={-SEAM_REACH}
              y={-halfWidth}
              width={SEAM_REACH}
              height={halfWidth * 2}
              transform={`rotate(${rotation})`}
            />
          ))}
        </>
      );
  }
}
