import {
  DECK_HALF_WIDTH,
  HULL_HALF_WIDTH,
  ROUND_HULL_RADIUS,
  SEAM_REACH,
  type ShipPiece,
  tipPaths,
} from "@/games/fleet-puzzle/ui/board/ship-piece";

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
    case "round":
      return <circle r={layer === "hull" ? ROUND_HULL_RADIUS : 0.21} />;
    case "block":
      return (
        <rect
          x={-halfWidth}
          y={-halfWidth}
          width={halfWidth * 2}
          height={halfWidth * 2}
        />
      );
    case "tip":
      return (
        <path d={tipPaths[layer]} transform={`rotate(${piece.rotation})`} />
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
