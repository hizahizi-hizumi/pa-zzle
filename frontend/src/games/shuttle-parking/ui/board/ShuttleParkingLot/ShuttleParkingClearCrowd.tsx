import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingPerson } from "@/games/shuttle-parking/ui/board/ShuttleParkingPerson";

type ShuttleParkingClearCrowdProps = {
  size: number;
  /** 左下の角から順に、繰り返して使う。 */
  colors: readonly ShuttleParkingColor[];
  /** 並び終えた姿で見せる。 */
  shown: boolean;
};

/** 並んだ人と跳ねる動きを駐車場の中に収める余白。長さの単位は、並べる1マス。 */
const CROWD_MARGIN = 0.35;

/** 全員を送り出したとき、空になった駐車場に左下の角から順に現れ、並んだまま残る人たち。 */
export function ShuttleParkingClearCrowd({
  size,
  colors,
  shown,
}: ShuttleParkingClearCrowdProps) {
  return (
    <svg
      viewBox={`${-CROWD_MARGIN} ${-CROWD_MARGIN} ${size + CROWD_MARGIN * 2} ${size + CROWD_MARGIN * 2}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {Array.from({ length: size * 2 - 1 }, (_, step) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: 現れる順番で決まる
          key={step}
          data-clear-group=""
          opacity={shown ? 1 : 0}
        >
          {Array.from({ length: size }, (_, column) => ({
            column,
            row: size - 1 - (step - column),
          }))
            .filter(({ row }) => row >= 0 && row < size)
            .map(({ column, row }) => (
              <ShuttleParkingPerson
                key={column}
                color={colors[step % colors.length]!}
                x={column + 0.15}
                y={row + 0.05}
                width="0.7"
                height="0.9"
              />
            ))}
        </g>
      ))}
    </svg>
  );
}
