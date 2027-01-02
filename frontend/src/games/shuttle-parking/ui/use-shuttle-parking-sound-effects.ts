import { useEffect, useRef } from "react";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import blockedSoundUrl from "@/games/shuttle-parking/assets/sounds/blocked.flac";
import boarded1SoundUrl from "@/games/shuttle-parking/assets/sounds/boarded-1.flac";
import boarded2SoundUrl from "@/games/shuttle-parking/assets/sounds/boarded-2.flac";
import boarded3SoundUrl from "@/games/shuttle-parking/assets/sounds/boarded-3.flac";
import clearedSoundUrl from "@/games/shuttle-parking/assets/sounds/cleared.flac";
import departedSoundUrl from "@/games/shuttle-parking/assets/sounds/departed.flac";
import exitedSoundUrl from "@/games/shuttle-parking/assets/sounds/exited.flac";
import {
  getShuttleParkingExitEndTime,
  type ShuttleParkingScheduledExit,
} from "@/games/shuttle-parking/play/exit-schedule";
import { isShuttleParkingDeparture } from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion, REFUSAL_NUDGE_PEAK_MS } from "@/lib/motion";

const exitedSound = defineSoundEffect(exitedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);
/** 1回の出庫で何回か続くことがあるので、3本を順に回して同じ音の繰り返しに聞こえないようにする。 */
const boardedSounds = [
  defineSoundEffect(boarded1SoundUrl),
  defineSoundEffect(boarded2SoundUrl),
  defineSoundEffect(boarded3SoundUrl),
] as const;
const departedSound = defineSoundEffect(departedSoundUrl);
const clearedSound = defineSoundEffect(clearedSoundUrl);

const shuttleParkingSounds: readonly SoundEffect[] = [
  exitedSound,
  blockedSound,
  ...boardedSounds,
  departedSound,
  clearedSound,
];

type TimedSound = { id: string; time: number; kind: "boarded" | "departed" };

function listTimedSounds({
  operation: { id, timeline },
  times,
}: ShuttleParkingScheduledExit): TimedSound[] {
  return timeline.frames.flatMap(
    function listFrameSounds(frame, index): TimedSound[] {
      const previous = timeline.frames[index - 1];
      if (previous === undefined) return [];
      const time = times[index]!;
      const sound = { id: `${id}-${index}`, time };
      if (isShuttleParkingDeparture(previous, frame)) {
        return [{ ...sound, kind: "departed" }];
      }
      // 続けて乗る人には1回だけ鳴らす。1人ずつ鳴らすと、せわしなく聞こえる。
      const startsBoarding =
        frame.boardedCount > previous.boardedCount &&
        previous.boardedCount ===
          (timeline.frames[index - 2] ?? previous).boardedCount;
      return startsBoarding ? [{ ...sound, kind: "boarded" }] : [];
    },
  );
}

export function useShuttleParkingSoundEffects(
  operation: ShuttleParkingOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(shuttleParkingSounds);
  const nextBoardedSoundRef = useRef(0);
  const finished = progress === "result";
  const clearing = progress === "clearing";

  useOperationSound(operation, (played) => {
    if (played.type === "blocked") {
      playSound(blockedSound, {
        delayMs: prefersReducedMotion() ? 0 : REFUSAL_NUDGE_PEAK_MS,
      });
      return;
    }
    playSound(exitedSound, { variation: REPEATED_SOUND_VARIATION });
    // 動きを減らす設定では乗車と出発が一度に済むので、出発の音を1つだけ鳴らす。
    if (
      prefersReducedMotion() &&
      !clearing &&
      played.timeline.frames.some((frame, index, frames) =>
        isShuttleParkingDeparture(frames[index - 1], frame),
      )
    ) {
      playSound(departedSound, { variation: REPEATED_SOUND_VARIATION });
    }
  });

  const schedule = useShuttleParkingExitSchedule(operation);
  // 早送りで予約し直しても、同じ音を2度鳴らさず、鳴らし損ねもしないために持つ。
  const handledSoundIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (finished || prefersReducedMotion()) return;
    const now = Date.now();
    const sounds = schedule
      // 時計が出庫より前に戻ると動きを見せないので、音も鳴らさない。
      .filter(({ times }) => times[0]! <= now)
      .flatMap(listTimedSounds);
    // 開き直したときは、途中までの音を鳴らし直さない。
    handledSoundIdsRef.current ??= new Set(
      sounds.filter(({ time }) => time <= now).map(({ id }) => id),
    );
    const handledSoundIds = handledSoundIdsRef.current;
    const timers = sounds
      .filter(({ id }) => !handledSoundIds.has(id))
      .map(({ id, time, kind }) =>
        window.setTimeout(
          () => {
            handledSoundIds.add(id);
            if (kind === "departed") {
              playSound(departedSound, { variation: REPEATED_SOUND_VARIATION });
              return;
            }
            const sound =
              boardedSounds[nextBoardedSoundRef.current % boardedSounds.length];
            nextBoardedSoundRef.current += 1;
            if (sound) {
              playSound(sound, { variation: REPEATED_SOUND_VARIATION });
            }
          },
          Math.max(0, time - now),
        ),
      );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [schedule, finished]);

  useClearSound(progress, () => {
    const latestExit = schedule.at(-1);
    const delayMs =
      latestExit === undefined
        ? 0
        : getShuttleParkingExitEndTime(latestExit) + CLEAR_LEAD_MS - Date.now();
    playSound(clearedSound, { delayMs: Math.max(0, delayMs) });
  });
}
