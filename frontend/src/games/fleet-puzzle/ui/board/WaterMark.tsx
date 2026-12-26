import type { BoardPoint } from "@/games/fleet-puzzle/ui/board/board-geometry";

type WaterMarkProps = { center: BoardPoint };

/** 海と決めたマスの中央に置く点。 */
export function WaterMark({ center: { x, y } }: WaterMarkProps) {
  return <circle cx={x} cy={y} r={0.095} className="fill-(--sea-mark)" />;
}
