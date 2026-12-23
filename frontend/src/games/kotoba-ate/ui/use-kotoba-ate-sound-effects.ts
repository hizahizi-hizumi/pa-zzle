import clearedChordSoundUrl from "@/games/kotoba-ate/assets/sounds/cleared-chord.flac";
import clearedStepSoundUrl from "@/games/kotoba-ate/assets/sounds/cleared-step.flac";
import exhaustedSoundUrl from "@/games/kotoba-ate/assets/sounds/exhausted.flac";
import kanaChangedSoundUrl from "@/games/kotoba-ate/assets/sounds/kana-changed.flac";
import kanaTyped1SoundUrl from "@/games/kotoba-ate/assets/sounds/kana-typed-1.flac";
import kanaTyped2SoundUrl from "@/games/kotoba-ate/assets/sounds/kana-typed-2.flac";
import rejectedSoundUrl from "@/games/kotoba-ate/assets/sounds/rejected.flac";
import revealedAbsentSoundUrl from "@/games/kotoba-ate/assets/sounds/revealed-absent.flac";
import revealedElsewhereSoundUrl from "@/games/kotoba-ate/assets/sounds/revealed-elsewhere.flac";
import revealedExactSoundUrl from "@/games/kotoba-ate/assets/sounds/revealed-exact.flac";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  CLEAR_HOP_MS,
  CLEAR_HOP_PEAK_OFFSET,
  CLEAR_HOP_STEP_MS,
  CLEAR_SPELLING_START_MS,
  CLEAR_SPELLING_TURN_MS,
  getRevealShownMs,
  REVEAL_SETTLED_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playLayeredSound,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const kanaTypedSounds = [
  defineSoundEffect(kanaTyped1SoundUrl),
  defineSoundEffect(kanaTyped2SoundUrl),
] as const;
const kanaChangedSound = defineSoundEffect(kanaChangedSoundUrl);
const rejectedSound = defineSoundEffect(rejectedSoundUrl);
const revealedSounds = {
  absent: defineSoundEffect(revealedAbsentSoundUrl),
  elsewhere: defineSoundEffect(revealedElsewhereSoundUrl),
  exact: defineSoundEffect(revealedExactSoundUrl),
} as const satisfies Record<KotobaAteMark, SoundEffect>;
const exhaustedSound = defineSoundEffect(exhaustedSoundUrl);
const clearedStepSound = defineSoundEffect(clearedStepSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const kotobaAteSounds: readonly SoundEffect[] = [
  ...kanaTypedSounds,
  kanaChangedSound,
  rejectedSound,
  ...Object.values(revealedSounds),
  exhaustedSound,
  clearedStepSound,
  clearedChordSound,
];

// 和音の根音へ長音階で上がる。
const clearedStepSemitones = [0, 2, 4, 5, 7, 9, 11] as const;

function playSubmittedSound({
  marks,
  exhausts,
}: Extract<KotobaAteOperation, { type: "submitted" }>): void {
  if (prefersReducedMotion()) {
    if (marks.every((mark) => mark === "exact")) {
      return;
    }
    playSound(exhausts ? exhaustedSound : revealedSounds.absent);
    return;
  }
  playLayeredSound([
    ...marks.map((mark, index) => ({
      sound: revealedSounds[mark],
      offsetMs: getRevealShownMs(index),
    })),
    ...(exhausts
      ? [{ sound: exhaustedSound, offsetMs: REVEAL_SETTLED_MS }]
      : []),
  ]);
}

function playOperationSound(operation: KotobaAteOperation): void {
  switch (operation.type) {
    case "typed":
      playSound(kanaTypedSounds[operation.id % 2 === 0 ? 0 : 1], {
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    case "changed":
      playSound(kanaChangedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "rejected":
      if (operation.changesNotice || !prefersReducedMotion()) {
        playSound(rejectedSound);
      }
      return;
    case "submitted":
      playSubmittedSound(operation);
  }
}

function playClearSound(): void {
  const hopPeakMs = REVEAL_SETTLED_MS + CLEAR_HOP_MS * CLEAR_HOP_PEAK_OFFSET;
  for (let index = 0; index < KOTOBA_ATE_WORD_LENGTH; index += 1) {
    playSound(clearedStepSound, {
      delayMs: hopPeakMs + index * CLEAR_HOP_STEP_MS,
      playbackRate: 2 ** ((clearedStepSemitones[index] ?? 12) / 12),
    });
  }
  playSound(clearedChordSound, {
    delayMs:
      REVEAL_SETTLED_MS + CLEAR_SPELLING_START_MS + CLEAR_SPELLING_TURN_MS,
  });
}

export function useKotobaAteSoundEffects(
  operation: KotobaAteOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(kotobaAteSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearedChordSound);
    },
  });
}

/** 試作: 字を1つずつ返すときの音。 */
export function playRecallSound(
  kind: KotobaAteMark | "typed" | "changed" | "rejected" | "exhausted" | "word",
): void {
  if (kind === "typed") {
    playSound(kanaTypedSounds[Math.random() < 0.5 ? 0 : 1], {
      variation: REPEATED_SOUND_VARIATION,
    });
    return;
  }
  playSound(
    {
      ...revealedSounds,
      changed: kanaChangedSound,
      rejected: rejectedSound,
      exhausted: exhaustedSound,
      word: clearedChordSound,
    }[kind],
  );
}

export function usePrepareRecallSounds(): void {
  usePrepareSoundEffects(kotobaAteSounds);
}
