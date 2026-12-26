import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

const PIECE_RADIUS = 0.33;

export function IceFloorMazePieceMark() {
  return <circle r={PIECE_RADIUS} fill={iceFloorMazeTone.piece} />;
}
