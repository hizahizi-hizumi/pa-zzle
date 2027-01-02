import { useCallback, useEffect, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearFinishSoundUrl from "@/games/rope-untangle/assets/sounds/clear-finish.flac";
import clearPegSoundUrl from "@/games/rope-untangle/assets/sounds/clear-peg.flac";
import ropeHeldSoundUrl from "@/games/rope-untangle/assets/sounds/rope-held.flac";
import ropePluggedSoundUrl from "@/games/rope-untangle/assets/sounds/rope-plugged.flac";
import ropeUntangledSoundUrl from "@/games/rope-untangle/assets/sounds/rope-untangled.flac";
import type { RopeUntanglePlayNotice } from "@/games/rope-untangle/play/board-play-state";
import {
  CLEAR_FINISH_MS,
  getRippleMs,
} from "@/games/rope-untangle/ui/board/clear/clear-ripple";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const ropePluggedSound = defineSoundEffect(ropePluggedSoundUrl);
const ropeUntangledSound = defineSoundEffect(ropeUntangledSoundUrl);
const ropeHeldSound = defineSoundEffect(ropeHeldSoundUrl);
const clearPegSound = defineSoundEffect(clearPegSoundUrl);
const clearFinishSound = defineSoundEffect(clearFinishSoundUrl);

const ropeUntangleSounds: readonly SoundEffect[] = [
  ropePluggedSound,
  ropeUntangledSound,
  ropeHeldSound,
  clearPegSound,
  clearFinishSound,
];

/** 差した手応えと、ほどけた結果を、別の音として聞き分けられる間。 */
const UNTANGLED_SOUND_DELAY_MS = 60;

/** 弾みが輪を回る間に鳴らす音の、始めの音からの高さ（半音）。ソ・ラ・ド・レ・ミと上がり、仕上げの和音へつなぐ。 */
const clearPegSemitones = [0, 2, 5, 7, 9] as const;

function playNoticeSound(notice: RopeUntanglePlayNotice) {
  switch (notice.type) {
    case "moved": {
      const landingMs = notice.carried || prefersReducedMotion() ? 0 : SLIDE_MS;
      playSound(ropePluggedSound, {
        delayMs: landingMs,
        variation: REPEATED_SOUND_VARIATION,
      });
      if (notice.untangled) {
        playSound(ropeUntangledSound, {
          delayMs: landingMs + UNTANGLED_SOUND_DELAY_MS,
          variation: REPEATED_SOUND_VARIATION,
        });
      }
      return;
    }
    case "blocked":
    case "refused":
      playSound(ropeHeldSound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

function playClearFinish() {
  playSound(clearFinishSound);
}

export function useRopeUntangleSoundEffects(
  notice: RopeUntanglePlayNotice | null,
  progress: GameProgress,
): {
  /** クリア演出を飛ばしたとき、まだ鳴っていない音を、仕上げの和音だけにしてすぐ鳴らす。 */
  skipClearSound: () => void;
} {
  // 飛ばしたときに取り消せるよう、音の側で先に予約せず、鳴らす時刻まで待つ。
  const waitingClearSoundsRef = useRef<readonly number[]>([]);
  const cancelClearSounds = useCallback(function cancelWaitingSounds() {
    for (const timer of waitingClearSoundsRef.current) {
      window.clearTimeout(timer);
    }
    waitingClearSoundsRef.current = [];
  }, []);
  // 演出の途中で遊び直すか閉じたら、待たせた音を次の盤で鳴らさない。
  const clearing = progress === "clearing";
  useEffect(
    () => (clearing ? cancelClearSounds : undefined),
    [clearing, cancelClearSounds],
  );

  usePrepareSoundEffects(ropeUntangleSounds);
  useOperationSound(notice, playNoticeSound);
  useClearSound(
    progress,
    function playClearSound() {
      waitingClearSoundsRef.current = [
        ...clearPegSemitones.map((semitones, index) =>
          window.setTimeout(
            () =>
              playSound(clearPegSound, { playbackRate: 2 ** (semitones / 12) }),
            getRippleMs(index / clearPegSemitones.length),
          ),
        ),
        window.setTimeout(function playFinish() {
          waitingClearSoundsRef.current = [];
          playClearFinish();
        }, CLEAR_FINISH_MS),
      ];
    },
    {
      // 動きを減らす設定では、全部ほどけた盤をそのまま見せるので、仕上げの和音だけを添える。
      playReducedMotionClearSound: playClearFinish,
    },
  );

  const skipClearSound = useCallback(
    function playFinishAtOnce() {
      if (waitingClearSoundsRef.current.length === 0) {
        return;
      }
      cancelClearSounds();
      playClearFinish();
    },
    [cancelClearSounds],
  );
  return { skipClearSound };
}
