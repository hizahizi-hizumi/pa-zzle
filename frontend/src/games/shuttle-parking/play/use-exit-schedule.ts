import { useState } from "react";
import {
  addToShuttleParkingExitSchedule,
  type ShuttleParkingScheduledExit,
} from "@/games/shuttle-parking/play/exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";

/** 動きと音を同じ時刻で進めるための、見せている途中の出庫の並び。 */
export function useShuttleParkingExitSchedule(
  operation: ShuttleParkingOperation | null,
): readonly ShuttleParkingScheduledExit[] {
  const operationId = operation?.id ?? null;
  const [tracked, setTracked] = useState(() => ({
    operationId,
    schedule: addToShuttleParkingExitSchedule([], operation),
  }));
  if (tracked.operationId === operationId) return tracked.schedule;
  const schedule = addToShuttleParkingExitSchedule(tracked.schedule, operation);
  setTracked({ operationId, schedule });
  return schedule;
}
