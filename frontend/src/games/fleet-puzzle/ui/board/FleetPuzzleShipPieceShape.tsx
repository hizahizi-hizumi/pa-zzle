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

const BENT_CORNER_RADIUS = { hull: 0.12, deck: 0.06 } as const;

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
    case "bent":
      return (
        <>
          <rect
            x={-halfWidth}
            y={-halfWidth}
            width={halfWidth * 2}
            height={halfWidth * 2}
            rx={BENT_CORNER_RADIUS[layer]}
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
