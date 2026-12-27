import { iceFloorMazeTone, iceV } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

const PIECE_RADIUS = 0.33;

export function IceFloorMazePieceMark() {
  if (iceV.piece === "dark") {
    return <circle r={PIECE_RADIUS} fill={iceFloorMazeTone.piece} />;
  }
  return (
    <>
      <circle r={0.34} fill="var(--play-touch)" />
      <circle r={0.12} fill={iceFloorMazeTone.piece} />
    </>
  );
}
