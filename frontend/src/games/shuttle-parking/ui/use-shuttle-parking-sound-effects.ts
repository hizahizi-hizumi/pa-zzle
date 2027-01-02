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
import type { ShuttleParkingScheduledExit } from "@/games/shuttle-parking/play/exit-schedule";
import {
  SHUTTLE_PARKING_BOARD_MS,
  type ShuttleParkingExitTimeline,
} from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const exitedSound = defineSoundEffect(exitedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);
/** 1回の出庫で何人も続くので、3本を順に回して同じ音の繰り返しに聞こえないようにする。 */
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

/** これより速く早送りする間は、乗車の音が1つに潰れて聞こえるので鳴らさない。 */
const SHORTEST_AUDIBLE_BOARD_MS = SHUTTLE_PARKING_BOARD_MS * 0.6;

function listTimedSounds({
  operation: { id, timeline },
  times,
}: ShuttleParkingScheduledExit): TimedSound[] {
  const sounds: TimedSound[] = [];
  timeline.frames.forEach((frame, index) => {
    const time = times[index]!;
    const previous = timeline.frames[index - 1];
    if (
      previous &&
      frame.boardedCount > previous.boardedCount &&
      time - times[index - 1]! >= SHORTEST_AUDIBLE_BOARD_MS
    ) {
      sounds.push({ id: `${id}-${index}`, time, kind: "boarded" });
    }
    if (frame.departingCarId !== null) {
      sounds.push({ id: `${id}-${index}`, time, kind: "departed" });
    }
  });
  return sounds;
}

/** クリアの音をこの時刻に合わせ、その出発の音は鳴らさない。 */
function findLastDepartureAtMs(timeline: ShuttleParkingExitTimeline): number {
  return (
    timeline.frames.findLast((frame) => frame.departingCarId !== null)?.atMs ??
    timeline.durationMs
  );
}

export function useShuttleParkingSoundEffects(
  operation: ShuttleParkingOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(shuttleParkingSounds);
  const nextBoardedSoundRef = useRef(0);
  const clearing = progress === "clearing";

  useOperationSound(operation, (played) => {
    if (played.type === "blocked") {
      playSound(blockedSound);
      return;
    }
    playSound(exitedSound, { variation: REPEATED_SOUND_VARIATION });
    // 動きを減らす設定では乗車と出発が一度に済むので、出発の音を1つだけ鳴らす。
    if (
      prefersReducedMotion() &&
      !clearing &&
      played.timeline.frames.some((frame) => frame.departingCarId !== null)
    ) {
      playSound(departedSound, { variation: REPEATED_SOUND_VARIATION });
    }
  });

  const exited = operation?.type === "exited" ? operation : null;
  const schedule = useShuttleParkingExitSchedule(operation);
  // 早送りで予約し直しても、同じ音を2度鳴らさず、鳴らし損ねもしないために持つ。
  const handledSoundIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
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
    if (clearing) {
      const lastDeparture = sounds.findLast(({ kind }) => kind === "departed");
      if (lastDeparture) handledSoundIds.add(lastDeparture.id);
    }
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
  }, [schedule, clearing]);

  useClearSound(progress, () => {
    const delayMs =
      exited === null
        ? 0
        : findLastDepartureAtMs(exited.timeline) -
          (Date.now() - exited.startedAt);
    playSound(clearedSound, { delayMs: Math.max(0, delayMs) + CLEAR_LEAD_MS });
  });
}
