import { useEffect, useState } from "react";
import type {
  ShuttleParkingExitFrame,
  ShuttleParkingExitTimeline,
} from "@/games/shuttle-parking/play/exit-timeline";
import {
  findShuttleParkingExitMotion,
  type ShuttleParkingExitMotion,
} from "@/games/shuttle-parking/ui/board/exit-motion";
import { prefersReducedMotion } from "@/lib/motion";

export type ShuttleParkingExitPlayback = {
  /** `null` のときは、盤面の今の状態を見せる。 */
  frame: ShuttleParkingExitFrame | null;
  motion: ShuttleParkingExitMotion | null;
};

type PlaybackSource = {
  id: number;
  timeline: ShuttleParkingExitTimeline;
  /** `Date.now()` の時刻。部品を作り直しても、動きをやり直さず続きから見せるために持つ。 */
  startedAt: number;
} | null;

function findFrame(
  timeline: ShuttleParkingExitTimeline,
  elapsedMs: number,
): ShuttleParkingExitFrame | null {
  // 時計が出庫より前に戻ると続きの時刻が分からないので、今の状態を見せる。
  if (elapsedMs < 0 || elapsedMs >= timeline.durationMs) return null;
  return timeline.frames.findLast((frame) => frame.atMs <= elapsedMs) ?? null;
}

export function useShuttleParkingExitPlayback(
  source: PlaybackSource,
): ShuttleParkingExitPlayback {
  const [tick, setTick] = useState(0);
  const id = source?.id ?? null;
  const timeline = source?.timeline ?? null;
  const startedAt = source?.startedAt ?? 0;
  const frame =
    id === null || timeline === null || prefersReducedMotion()
      ? null
      : findFrame(timeline, Date.now() - startedAt);
  const playing = frame !== null;

  // 時計が戻ると予約より早く目が覚めるので、1つずつ予約し、次の時刻をそのたびに求め直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: id と tick が変わるたびに予約し直す
  useEffect(() => {
    if (!playing || timeline === null) return;
    const elapsedMs = Date.now() - startedAt;
    const nextAtMs = [
      ...timeline.frames.map(({ atMs }) => atMs),
      timeline.durationMs,
    ].find((atMs) => atMs > elapsedMs);
    const timer = window.setTimeout(
      () => setTick((current) => current + 1),
      nextAtMs === undefined ? 0 : nextAtMs - elapsedMs,
    );
    return () => window.clearTimeout(timer);
  }, [id, playing, timeline, startedAt, tick]);

  return {
    frame,
    motion:
      frame !== null && timeline !== null
        ? findShuttleParkingExitMotion(timeline, frame)
        : null,
  };
}
