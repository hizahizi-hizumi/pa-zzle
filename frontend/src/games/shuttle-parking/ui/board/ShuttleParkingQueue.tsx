import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  type ShuttleParkingPassengerGroup,
  ShuttleParkingPassengerGroups,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue/ShuttleParkingPassengerGroups";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingQueueProps = {
  passengers: readonly ShuttleParkingColor[];
  boardedCount: number;
};

/** これより長い列は、幅の狭い端末でも盤面の広さを残せるよう、人を小さくする。 */
const LONG_QUEUE_LENGTH = 55;

function listGroups(
  passengers: readonly ShuttleParkingColor[],
): ShuttleParkingPassengerGroup[] {
  const groups: ShuttleParkingPassengerGroup[] = [];
  passengers.forEach((color, index) => {
    const last = groups.at(-1);
    if (last?.color === color) last.length += 1;
    else groups.push({ color, start: index, length: 1 });
  });
  return groups;
}

export function ShuttleParkingQueue({
  passengers,
  boardedCount,
}: ShuttleParkingQueueProps) {
  const waiting = passengers.slice(boardedCount);
  return (
    <div
      role="img"
      aria-label={
        waiting.length === 0
          ? "乗客の列 全員が乗りました"
          : `乗客の列 残り${waiting.length}人 先頭から ${waiting
              .map((color) => shuttleParkingColorNames[color])
              .join(" ")}`
      }
      className="pb-1"
    >
      <ShuttleParkingPassengerGroups
        groups={listGroups(passengers)}
        boardedCount={boardedCount}
        personSize={passengers.length > LONG_QUEUE_LENGTH ? "small" : "regular"}
      />
    </div>
  );
}
