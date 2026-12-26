import {
  bowPath,
  HULL_HALF_WIDTH,
  SEAM_REACH,
  singleShipPath,
  sternPath,
} from "@/games/fleet-puzzle/ui/board/ship-hull";
import type { ShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleShipPieceShapeProps = {
  piece: ShipPiece;
  /** `edge` は、縁を引くための輪郭。先へ続く側は閉じない。 */
  part?: "body" | "edge";
};

const BENT_CORNER_RADIUS = 0.12;

/** 船の1マス分。色は包む要素が決める。 */
export function FleetPuzzleShipPieceShape({
  piece,
  part = "body",
}: FleetPuzzleShipPieceShapeProps) {
  switch (piece.kind) {
    case "single":
      return <path d={singleShipPath} />;
    case "block":
      return (
        <>
          <rect
            x={-HULL_HALF_WIDTH}
            y={-HULL_HALF_WIDTH}
            width={HULL_HALF_WIDTH * 2}
            height={HULL_HALF_WIDTH * 2}
          />
          {/* 縦か横かを見せずに、先へ続くことだけを伝える。 */}
          {part === "body" &&
            [0, 90, 180, 270].map((rotation) => (
              <path
                key={rotation}
                d="M.35-.13L.47 0L.35 .13z"
                transform={`rotate(${rotation})`}
              />
            ))}
        </>
      );
    case "bow":
      return <path d={bowPath} transform={`rotate(${piece.rotation})`} />;
    case "stern":
      return <path d={sternPath} transform={`rotate(${piece.rotation})`} />;
    case "body":
      return part === "edge" ? (
        <path
          d={`M${-SEAM_REACH} ${-HULL_HALF_WIDTH}H${SEAM_REACH}M${-SEAM_REACH} ${HULL_HALF_WIDTH}H${SEAM_REACH}`}
          transform={`rotate(${piece.rotation})`}
        />
      ) : (
        <rect
          x={-SEAM_REACH}
          y={-HULL_HALF_WIDTH}
          width={SEAM_REACH * 2}
          height={HULL_HALF_WIDTH * 2}
          transform={`rotate(${piece.rotation})`}
        />
      );
    case "bent":
      return (
        <>
          <rect
            x={-HULL_HALF_WIDTH}
            y={-HULL_HALF_WIDTH}
            width={HULL_HALF_WIDTH * 2}
            height={HULL_HALF_WIDTH * 2}
            rx={BENT_CORNER_RADIUS}
          />
          {piece.armRotations.map((rotation) => (
            <rect
              key={rotation}
              x={-SEAM_REACH}
              y={-HULL_HALF_WIDTH}
              width={SEAM_REACH}
              height={HULL_HALF_WIDTH * 2}
              transform={`rotate(${rotation})`}
            />
          ))}
        </>
      );
  }
}
