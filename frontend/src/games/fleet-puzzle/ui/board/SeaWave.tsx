import type { BoardPoint } from "@/games/fleet-puzzle/ui/board/board-geometry";

type SeaWaveProps = { center: BoardPoint };

/** マスの中央に置く、海の波。 */
export function SeaWave({ center: { x, y } }: SeaWaveProps) {
  return (
    <path
      d={`M${x - 0.2} ${y}q.1 -.13 .2 0t.2 0`}
      className="fill-none stroke-(--sea-wave) stroke-[length:max(1.5px,var(--fleet-puzzle-cell-size)*0.045)] [vector-effect:non-scaling-stroke]"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
