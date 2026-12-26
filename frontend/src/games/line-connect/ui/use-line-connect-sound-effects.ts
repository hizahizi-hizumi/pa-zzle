import { useCallback, useEffect, useRef } from "react";

import blockedSoundUrl from "@/games/line-connect/assets/sounds/blocked.flac";
import clearFinishSoundUrl from "@/games/line-connect/assets/sounds/clear-finish.flac";
import clearPluckSoundUrl from "@/games/line-connect/assets/sounds/clear-pluck.flac";
import threadCutSoundUrl from "@/games/line-connect/assets/sounds/thread-cut.flac";
import threadDrawnSoundUrl from "@/games/line-connect/assets/sounds/thread-drawn.flac";
import threadPulledSoundUrl from "@/games/line-connect/assets/sounds/thread-pulled.flac";
import threadTiedSoundUrl from "@/games/line-connect/assets/sounds/thread-tied.flac";
import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { getClearFinishMs } from "@/games/line-connect/ui/board/clear/clear-timeline";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const threadDrawnSound = defineSoundEffect(threadDrawnSoundUrl);
const threadPulledSound = defineSoundEffect(threadPulledSoundUrl);
const threadCutSound = defineSoundEffect(threadCutSoundUrl);
const threadTiedSound = defineSoundEffect(threadTiedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);
const clearPluckSound = defineSoundEffect(clearPluckSoundUrl);
const clearFinishSound = defineSoundEffect(clearFinishSoundUrl);

const lineConnectSounds: readonly SoundEffect[] = [
  threadDrawnSound,
  threadPulledSound,
  threadCutSound,
  threadTiedSound,
  blockedSound,
  clearPluckSound,
  clearFinishSound,
];

/** 弦をはじくような音の、始めの音からの高さ（半音）。仕上げの和音へ上っていく。 */
const clearPluckSemitones = [0, 2, 4, 7, 9] as const;

/** 動きを減らす設定では、先端が揺れるだけの知らせは画面に出ない。 */
function isBlockedWithoutVisibleChange({
  reason,
}: Extract<LineConnectPlayNotice, { change: "blocked" }>): boolean {
  return (
    prefersReducedMotion() &&
    (reason === "outside-board" || reason === "own-line")
  );
}

function playNoticeSound(notice: LineConnectPlayNotice) {
  switch (notice.change) {
    case "extended":
    case "basted":
      playSound(threadDrawnSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "shortened":
    case "unbasted":
      playSound(threadPulledSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "cut":
      playSound(threadCutSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "connected":
      playSound(threadTiedSound);
      return;
    case "blocked":
      if (!isBlockedWithoutVisibleChange(notice)) {
        playSound(blockedSound);
      }
      return;
    case "undone":
      return;
  }
}

export function useLineConnectSoundEffects(
  notice: LineConnectPlayNotice | null,
  progress: GameProgress,
  lineCount: number,
): {
  /** 完成の演出を飛ばしたとき、まだ鳴っていない音を、仕上げの和音だけにしてすぐ鳴らす。 */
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
  useEffect(() => cancelClearSounds, [cancelClearSounds]);

  usePrepareSoundEffects(lineConnectSounds);
  useOperationSound(notice, playNoticeSound);
  useClearSound(
    progress,
    function playClearSound() {
      const finishMs = getClearFinishMs(lineCount);
      // つながった音の余韻に重ならないよう、最初の1音も1歩遅らせる。
      const stepMs = finishMs / (clearPluckSemitones.length + 1);
      waitingClearSoundsRef.current = [
        ...clearPluckSemitones.map((semitones, index) =>
          window.setTimeout(
            function playPluck() {
              playSound(clearPluckSound, {
                playbackRate: 2 ** (semitones / 12),
              });
            },
            (index + 1) * stepMs,
          ),
        ),
        window.setTimeout(function playFinish() {
          waitingClearSoundsRef.current = [];
          playSound(clearFinishSound);
        }, finishMs),
      ];
    },
    {
      // 動きを減らす設定では、完成した盤面をそのまま見せるので、仕上げの和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearFinishSound);
      },
    },
  );

  const skipClearSound = useCallback(
    function playFinishAtOnce() {
      if (waitingClearSoundsRef.current.length === 0) {
        return;
      }
      cancelClearSounds();
      playSound(clearFinishSound);
    },
    [cancelClearSounds],
  );
  return { skipClearSound };
}
