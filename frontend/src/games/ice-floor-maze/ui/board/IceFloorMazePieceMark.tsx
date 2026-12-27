import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

const PIECE_RADIUS = 0.34;
const PIECE_CENTER_RADIUS = 0.12;

export function IceFloorMazePieceMark() {
  return (
    <>
      <circle r={PIECE_RADIUS} fill={iceFloorMazeTone.piece} />
      <circle r={PIECE_CENTER_RADIUS} fill={iceFloorMazeTone.pieceCenter} />
    </>
  );
}
