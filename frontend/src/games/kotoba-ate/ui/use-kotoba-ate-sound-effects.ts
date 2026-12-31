import clearedChordSoundUrl from "@/games/kotoba-ate/assets/sounds/cleared-chord.flac";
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
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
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
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const kotobaAteSounds: readonly SoundEffect[] = [
  ...kanaTypedSounds,
  kanaChangedSound,
  rejectedSound,
  ...Object.values(revealedSounds),
  exhaustedSound,
  clearedChordSound,
];

type SubmittedOperation = Extract<KotobaAteOperation, { type: "submitted" }>;

const marksFromSurest = [
  "exact",
  "elsewhere",
  "absent",
] as const satisfies readonly KotobaAteMark[];

// 文字ごとの返事は一度に出るので、いちばん確かな返事の音だけで返す。当たりはクリアの音に任せる。
function playReplySound({ marks, exhausts }: SubmittedOperation): void {
  if (marks.every((mark) => mark === "exact")) {
    return;
  }
  const surestMark = marksFromSurest.find((mark) => marks.includes(mark));
  if (exhausts) {
    playSound(exhaustedSound);
  } else if (surestMark !== undefined) {
    playSound(revealedSounds[surestMark]);
  }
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
      playReplySound(operation);
  }
}

function playClearSound(): void {
  playSound(clearedChordSound, { delayMs: CLEAR_LEAD_MS });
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
