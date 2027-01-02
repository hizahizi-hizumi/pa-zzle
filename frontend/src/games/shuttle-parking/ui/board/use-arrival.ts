import { useState } from "react";
import { getShuttleParkingArrivalMs } from "@/games/shuttle-parking/play/exit-schedule";
import { SHUTTLE_PARKING_BOARD_DELAY_MS } from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import { prefersReducedMotion } from "@/lib/motion";

export type ShuttleParkingArrival = {
  carId: ShuttleParkingCarId;
  shownMs: number;
};

/** 最後に待機枠へ入れた車。その後に出せない車を押しても保ち、開き直す前に入れた車は返さない。 */
export function useShuttleParkingArrival(
  operation: ShuttleParkingOperation | null,
): ShuttleParkingArrival | null {
  const [openedOperationId] = useState(operation?.id ?? null);
  const latestExit = useShuttleParkingExitSchedule(operation).at(-1);
  if (
    latestExit === undefined ||
    latestExit.operation.id === openedOperationId
  ) {
    return null;
  }
  return {
    carId: latestExit.operation.carId,
    // 動きを減らす設定では、前の車を見せ終えるのを待たずに人を乗せる。
    shownMs: prefersReducedMotion()
      ? SHUTTLE_PARKING_BOARD_DELAY_MS
      : getShuttleParkingArrivalMs(latestExit),
  };
}
