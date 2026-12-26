import { useMemo } from "react";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  layOutQueue,
  QUEUE_HEIGHT_RATIO,
  type QueueScene,
} from "@/games/shuttle-parking/ui/board/queue-layout";
import {
  type ShuttleParkingPassengerGroup,
  ShuttleParkingPassengerGroups,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue/ShuttleParkingPassengerGroups";
import { shuttleParkingColorNames } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingQueueProps = {
  passengers: readonly ShuttleParkingColor[];
  boardedCount: number;
  /** `fill` は、人数によらず列の下の物の位置が変わらない高さを取る。 */
  layout?: QueueScene;
};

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
  layout = "fill",
}: ShuttleParkingQueueProps) {
  const queueLayout = useMemo(
    () => layOutQueue(listGroups(passengers), layout),
    [passengers, layout],
  );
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
      className="flex w-full flex-col justify-center [container-type:inline-size]"
      style={
        layout === "fill" ? { aspectRatio: 1 / QUEUE_HEIGHT_RATIO } : undefined
      }
    >
      <ShuttleParkingPassengerGroups
        layout={queueLayout}
        boardedCount={boardedCount}
      />
    </div>
  );
}
