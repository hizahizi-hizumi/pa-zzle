import { useCallback, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import erasedSoundUrl from "@/games/shikaku/assets/sounds/erased.flac";
import furnishedSoundUrl from "@/games/shikaku/assets/sounds/furnished.flac";
import housedSoundUrl from "@/games/shikaku/assets/sounds/housed.flac";
import litSoundUrl from "@/games/shikaku/assets/sounds/lit.flac";
import tracedSoundUrl from "@/games/shikaku/assets/sounds/traced.flac";
import walledSoundUrl from "@/games/shikaku/assets/sounds/walled.flac";
import type { ShikakuOperation } from "@/games/shikaku/play/use-shikaku-play";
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
const walledSound = defineSoundEffect(walledSoundUrl);
const furnishedSound = defineSoundEffect(furnishedSoundUrl);
const erasedSound = defineSoundEffect(erasedSoundUrl);
const litSound = defineSoundEffect(litSoundUrl);
const housedSound = defineSoundEffect(housedSoundUrl);

const shikakuSounds: readonly SoundEffect[] = [
  tracedSound,
  walledSound,
  furnishedSound,
  erasedSound,
  litSound,
  housedSound,
];

const variation = REPEATED_SOUND_VARIATION;

/** 家具が床に着く頃に合わせる。 */
const FURNISHED_SOUND_OFFSET_MS = 150;

/** 速くなぞっても1つずつの音に聞こえる、なぞる音の間隔の下限。 */
const TRACED_SOUND_INTERVAL_MS = 40;

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound({ type, rectangle }: ShikakuOperation) {
  switch (type) {
    case "drawn":
      playLayeredSound(
        [
          { sound: walledSound, offsetMs: 0 },
          ...(rectangle?.roomKind === null
            ? []
            : [{ sound: furnishedSound, offsetMs: FURNISHED_SOUND_OFFSET_MS }]),
        ],
        { variation },
      );
      return;
    case "removed":
      // 赤い四角は、消しゴムで消す動きを見せずに外すので、鉛筆の小さな当たりだけを返す。
      playSound(rectangle?.roomKind === null ? tracedSound : erasedSound, {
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
        playSound(litSound, {
          delayMs: getClearStepLightMs(step),
          playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
        });
      }
      playSound(housedSound, {
        delayMs: getClearFinishOffsetMs(clearStepCount),
      });
    },
    {
      // 動きを減らす設定では、明かりのついた家をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(housedSound);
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
