import { useEffect, useState } from "react";
import type { ShuttleParkingScheduledExit } from "@/games/shuttle-parking/play/exit-schedule";
import type { ShuttleParkingExitFrame } from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import { prefersReducedMotion } from "@/lib/motion";

function isPlaying(
  { times }: ShuttleParkingScheduledExit,
  now: number,
): boolean {
  // 時計が出庫より前に戻ると続きの時刻が分からないので、今の状態を見せる。
  return times[0]! <= now && now < times.at(-1)!;
}

/** 出発する順。 */
function listDepartingCarIds({
  operation,
}: ShuttleParkingScheduledExit): ShuttleParkingCarId[] {
  const { frames } = operation.timeline;
  return frames.slice(1).flatMap(({ waitingCars }, index) => {
    const remainingCarIds = new Set(waitingCars.map(({ carId }) => carId));
    return frames[index]!.waitingCars.map(({ carId }) => carId).filter(
      (carId) => !remainingCarIds.has(carId),
    );
  });
}

function findFrame(
  schedule: readonly ShuttleParkingScheduledExit[],
  now: number,
  bayCount: number,
): ShuttleParkingExitFrame | null {
  const playing = schedule.filter((exit) => isPlaying(exit, now));
  const [first, ...later] = playing;
  if (!first) return null;
  const { frames } = first.operation.timeline;
  const frame =
    frames[
      frames.findLastIndex((_, frameIndex) => first.times[frameIndex]! <= now)
    ]!;
  if (later.length === 0) return frame;
  // 前の車の乗車を見せている間に出した車も、すぐ待機枠に入れて見せる。
  const waitingCars = [
    ...frame.waitingCars,
    ...later.map(({ operation }) => ({
      carId: operation.carId,
      seatedCount: 0,
    })),
  ];
  // 枠が足りない間は、先に出発する車から消し、出したばかりの車を必ず見せる。
  const hiddenCarIds = new Set(
    playing
      .flatMap(listDepartingCarIds)
      .filter((departingCarId) =>
        waitingCars.some(({ carId }) => carId === departingCarId),
      )
      .slice(0, Math.max(0, waitingCars.length - bayCount)),
  );
  return {
    ...frame,
    waitingCars: waitingCars.filter(({ carId }) => !hiddenCarIds.has(carId)),
  };
}

/** 列と待機枠の姿。`null` のときは、盤面の今の状態を見せる。 */
export function useShuttleParkingExitPlayback(
  operation: ShuttleParkingOperation | null,
  bayCount: number,
): ShuttleParkingExitFrame | null {
  const schedule = useShuttleParkingExitSchedule(operation);
  const [tick, setTick] = useState(0);
  const frame = prefersReducedMotion()
    ? null
    : findFrame(schedule, Date.now(), bayCount);
  const playing = frame !== null;

  // 時計が戻ると予約より早く目が覚めるので、1つずつ予約し、次の時刻をそのたびに求め直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick が変わるたびに予約し直す
  useEffect(() => {
    if (!playing) return;
    const now = Date.now();
    const nextTime = Math.min(
      ...schedule
        .filter((exit) => isPlaying(exit, now))
        .flatMap(({ times }) => times.filter((time) => time > now)),
    );
    const timer = window.setTimeout(
      () => setTick((current) => current + 1),
      Number.isFinite(nextTime) ? nextTime - now : 0,
    );
    return () => window.clearTimeout(timer);
  }, [schedule, playing, tick]);

  return frame;
}
