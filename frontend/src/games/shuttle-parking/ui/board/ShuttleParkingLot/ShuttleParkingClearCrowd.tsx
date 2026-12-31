import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  CROWD_PERSON_SCALE,
  layOutCrowd,
} from "@/games/shuttle-parking/ui/board/crowd-layout";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";

type ShuttleParkingClearCrowdProps = {
  /** 列に並んでいた順。 */
  passengers: readonly ShuttleParkingColor[];
};

/** 全員を送り出したとき、空になった駐車場に現れ、並んだまま残る人たち。 */
export function ShuttleParkingClearCrowd({
  passengers,
}: ShuttleParkingClearCrowdProps) {
  const { side, places } = layOutCrowd(passengers.length);
  return (
    <svg
      data-clear="appear"
      viewBox={`0 0 ${side} ${side}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible opacity-0 group-data-cleared/clear:opacity-100"
    >
      {places.map(({ x, feetY }, index) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: 列の順番で決まる
          key={index}
          data-clear-person=""
          transform={`translate(${x} ${feetY}) scale(${CROWD_PERSON_SCALE})`}
        >
          <ShuttleParkingPersonShape color={passengers[index]!} />
        </g>
      ))}
    </svg>
  );
}
