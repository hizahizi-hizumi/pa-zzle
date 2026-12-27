import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  CROWD_PERSON_SCALE,
  layOutCrowd,
} from "@/games/shuttle-parking/ui/board/crowd-layout";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";

type ShuttleParkingClearCrowdProps = {
  /** 列に並んでいた順。 */
  passengers: readonly ShuttleParkingColor[];
  /** 並び終えた姿で見せる。 */
  shown: boolean;
};

/** 全員を送り出したとき、空になった駐車場に左下の角から順に現れ、並んだまま残る人たち。 */
export function ShuttleParkingClearCrowd({
  passengers,
  shown,
}: ShuttleParkingClearCrowdProps) {
  const { side, stepCount, places } = layOutCrowd(passengers.length);
  return (
    <svg
      viewBox={`0 0 ${side} ${side}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {Array.from({ length: stepCount }, (_, step) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: 現れる順番で決まる
          key={step}
          data-clear-group=""
          opacity={shown ? 1 : 0}
        >
          {places.map((place, index) =>
            place.step === step ? (
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: 列の順番で決まる
                key={index}
                data-clear-person=""
                transform={`translate(${place.x} ${place.feetY}) scale(${CROWD_PERSON_SCALE})`}
              >
                <ShuttleParkingPersonShape color={passengers[index]!} />
              </g>
            ) : null,
          )}
        </g>
      ))}
    </svg>
  );
}
