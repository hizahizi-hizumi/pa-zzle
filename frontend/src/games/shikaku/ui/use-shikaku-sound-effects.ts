import { useCallback, useRef } from "react";

import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import erasedSoundUrl from "@/games/shikaku/assets/sounds/erased.flac";
import fittingSoundUrl from "@/games/shikaku/assets/sounds/furnished.flac";
import clearedSoundUrl from "@/games/shikaku/assets/sounds/housed.flac";
import tracedSoundUrl from "@/games/shikaku/assets/sounds/traced.flac";
import drawnSoundUrl from "@/games/shikaku/assets/sounds/walled.flac";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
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
const clearedSound = defineSoundEffect(clearedSoundUrl);

const shikakuSounds: readonly SoundEffect[] = [
  tracedSound,
  drawnSound,
  fittingSound,
  erasedSound,
  clearedSound,
];

const variation = REPEATED_SOUND_VARIATION;

/** 速くなぞっても1つずつの音に聞こえる、なぞる音の間隔の下限。 */
const TRACED_SOUND_INTERVAL_MS = 40;

/** 引いた音と、ちょうど収まった音を聞き分けられる間隔。 */
const FITTING_SOUND_DELAY_MS = 80;

function playOperationSound({ type, rectangle }: ShikakuOperation) {
  switch (type) {
    case "drawn":
      playLayeredSound(
        [
          { sound: drawnSound, offsetMs: 0 },
          ...(rectangle?.isFitting === false
            ? []
            : [{ sound: fittingSound, offsetMs: FITTING_SOUND_DELAY_MS }]),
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
) {
  usePrepareSoundEffects(shikakuSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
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
