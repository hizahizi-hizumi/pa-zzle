import { useEffect, useState } from "react";
import type { ShuttleParkingScheduledExit } from "@/games/shuttle-parking/play/exit-schedule";
import type { ShuttleParkingExitFrame } from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type {
  ShuttleParkingCarId,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  findShuttleParkingExitMotion,
  type ShuttleParkingExitMotion,
} from "@/games/shuttle-parking/ui/board/exit-motion";
import { prefersReducedMotion } from "@/lib/motion";

export type ShuttleParkingPlayingMotion = {
  key: string;
  motion: ShuttleParkingExitMotion;
  side: ShuttleParkingSide;
  /** `Date.now()` の時刻。続けて車を出すと、動きの途中で終わりが早まる。 */
  startTime: number;
  endTime: number;
};

/** 待機枠から出ていく車。時刻は `Date.now()`。 */
export type ShuttleParkingDeparture = {
  carId: ShuttleParkingCarId;
  startTime: number;
  endTime: number;
};

export type ShuttleParkingExitPlayback = {
  /** 列と待機枠の姿。`null` のときは、盤面の今の状態を見せる。 */
  frame: ShuttleParkingExitFrame | null;
  departure: ShuttleParkingDeparture | null;
  motions: readonly ShuttleParkingPlayingMotion[];
};

const IDLE: ShuttleParkingExitPlayback = {
  frame: null,
  departure: null,
  motions: [],
};

function isPlaying(
  { times }: ShuttleParkingScheduledExit,
  now: number,
): boolean {
  // 時計が出庫より前に戻ると続きの時刻が分からないので、今の状態を見せる。
  return times[0]! <= now && now < times.at(-1)!;
}

function findPlayback(
  schedule: readonly ShuttleParkingScheduledExit[],
  now: number,
): ShuttleParkingExitPlayback {
  const playing = schedule
    .filter((exit) => isPlaying(exit, now))
    .map(({ operation, times }) => {
      const { timeline, id, side } = operation;
      const index = timeline.frames.findLastIndex(
        (_, frameIndex) => times[frameIndex]! <= now,
      );
      const frame = timeline.frames[index]!;
      const startTime = times[index]!;
      const endTime = times[index + 1]!;
      return { id, side, timeline, index, frame, startTime, endTime };
    });
  const [first] = playing;
  if (!first) return IDLE;
  return {
    frame: first.frame,
    departure:
      first.frame.departingCarId === null
        ? null
        : {
            carId: first.frame.departingCarId,
            startTime: first.startTime,
            endTime: first.endTime,
          },
    motions: playing.flatMap(
      ({ id, side, timeline, index, frame, startTime, endTime }) => {
        const motion = findShuttleParkingExitMotion(timeline, frame);
        return motion
          ? [{ key: `${id}-${index}`, motion, side, startTime, endTime }]
          : [];
      },
    ),
  };
}

export function useShuttleParkingExitPlayback(
  operation: ShuttleParkingOperation | null,
): ShuttleParkingExitPlayback {
  const schedule = useShuttleParkingExitSchedule(operation);
  const [tick, setTick] = useState(0);
  const playback = prefersReducedMotion()
    ? IDLE
    : findPlayback(schedule, Date.now());
  const playing = playback.frame !== null;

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

  return playback;
}
