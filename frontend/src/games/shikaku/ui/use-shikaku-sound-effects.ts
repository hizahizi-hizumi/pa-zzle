import { useCallback, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import erasedSoundUrl from "@/games/shikaku/assets/sounds/erased.flac";
import fittingSoundUrl from "@/games/shikaku/assets/sounds/furnished.flac";
import clearedSoundUrl from "@/games/shikaku/assets/sounds/housed.flac";
import litSoundUrl from "@/games/shikaku/assets/sounds/lit.flac";
import tracedSoundUrl from "@/games/shikaku/assets/sounds/traced.flac";
import drawnSoundUrl from "@/games/shikaku/assets/sounds/walled.flac";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import {
  getClearFinishOffsetMs,
  getClearStepLightMs,
} from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import {
  defineSoundEffect,
  playLayeredSound,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const tracedSound = defineSoundEffect(tracedSoundUrl);
const drawnSound = defineSoundEffect(drawnSoundUrl);
const fittingSound = defineSoundEffect(fittingSoundUrl);
const erasedSound = defineSoundEffect(erasedSoundUrl);
const litSound = defineSoundEffect(litSoundUrl);
const clearedSound = defineSoundEffect(clearedSoundUrl);

const shikakuSounds: readonly SoundEffect[] = [
  tracedSound,
  drawnSound,
  fittingSound,
  erasedSound,
  litSound,
  clearedSound,
];

const variation = REPEATED_SOUND_VARIATION;

/** 四角を引き終える頃に合わせる。 */
const FITTING_SOUND_OFFSET_MS = 150;

/** 速くなぞっても1つずつの音に聞こえる、なぞる音の間隔の下限。 */
const TRACED_SOUND_INTERVAL_MS = 40;

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound({ type, rectangle }: ShikakuOperation) {
  switch (type) {
    case "drawn":
      playLayeredSound(
        [
          { sound: drawnSound, offsetMs: 0 },
          ...(rectangle?.isFitting === false
            ? []
            : [{ sound: fittingSound, offsetMs: FITTING_SOUND_OFFSET_MS }]),
        ],
        { variation },
      );
      return;
    case "removed":
      playSound(erasedSound, { variation });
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
        playSound(litSound, {
          delayMs: getClearStepLightMs(step),
          playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
        });
      }
      playSound(clearedSound, {
        delayMs: getClearFinishOffsetMs(clearStepCount),
      });
    },
    {
      // 動きを減らす設定では、完成した盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearedSound);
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
