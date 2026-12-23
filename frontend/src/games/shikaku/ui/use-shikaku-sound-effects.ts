import { useCallback, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import boxedSoundUrl from "@/games/shikaku/assets/sounds/boxed.flac";
import clearStepSoundUrl from "@/games/shikaku/assets/sounds/clear-step.flac";
import cutSoundUrl from "@/games/shikaku/assets/sounds/cut.flac";
import tracedSoundUrl from "@/games/shikaku/assets/sounds/traced.flac";
import unwrappedSoundUrl from "@/games/shikaku/assets/sounds/unwrapped.flac";
import wrappedSoundUrl from "@/games/shikaku/assets/sounds/wrapped.flac";
import type { ShikakuOperation } from "@/games/shikaku/play/use-shikaku-play";
import {
  getClearFinishOffsetMs,
  getClearStepPeakMs,
} from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import {
  defineSoundEffect,
  playLayeredSound,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const tracedSound = defineSoundEffect(tracedSoundUrl);
const cutSound = defineSoundEffect(cutSoundUrl);
const wrappedSound = defineSoundEffect(wrappedSoundUrl);
const unwrappedSound = defineSoundEffect(unwrappedSoundUrl);
const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const boxedSound = defineSoundEffect(boxedSoundUrl);

const shikakuSounds: readonly SoundEffect[] = [
  tracedSound,
  cutSound,
  wrappedSound,
  unwrappedSound,
  clearStepSound,
  boxedSound,
];

const variation = REPEATED_SOUND_VARIATION;

const WRAPPED_SOUND_OFFSET_MS = 50;

/** 速くなぞっても1つずつの音に聞こえる、なぞる音の間隔の下限。 */
const TRACED_SOUND_INTERVAL_MS = 40;

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound({ type, rectangle }: ShikakuOperation) {
  switch (type) {
    case "drawn":
      playLayeredSound(
        [
          { sound: cutSound, offsetMs: 0 },
          ...(rectangle?.wrapIndex === null
            ? []
            : [{ sound: wrappedSound, offsetMs: WRAPPED_SOUND_OFFSET_MS }]),
        ],
        { variation },
      );
      return;
    case "removed":
      // 赤い四角は包まれていないので、包みの音を鳴らさない。
      playSound(rectangle?.wrapIndex === null ? tracedSound : unwrappedSound, {
        variation,
      });
      return;
    case "undone":
    case "restarted":
      return;
  }
}

export function useShikakuSoundEffects(
  operation: ShikakuOperation | null,
  progress: GameProgress,
  clearStepCount: number,
) {
  usePrepareSoundEffects(shikakuSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      for (let step = 0; step < clearStepCount; step += 1) {
        playSound(clearStepSound, {
          delayMs: getClearStepPeakMs(step),
          playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
        });
      }
      playSound(boxedSound, {
        delayMs: getClearFinishOffsetMs(clearStepCount),
      });
    },
    {
      // 動きを減らす設定では、箱に詰まった盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(boxedSound);
      },
    },
  );

  const tracedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const playDraftSound = useCallback(() => {
    const now = performance.now();
    if (now - tracedAtRef.current >= TRACED_SOUND_INTERVAL_MS) {
      tracedAtRef.current = now;
      playSound(tracedSound, { variation });
    }
  }, []);

  return { playDraftSound };
}
