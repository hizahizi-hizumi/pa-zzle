import { isFiniteNumber, isRecordObject } from "@pa-zzle/shared/type-guards";
import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  type KotobaAteDraft,
  type KotobaAteSlotSelection,
  listKotobaAteSlotIndexes,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  isKotobaAteKana,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteDraftRejection,
  type KotobaAteMark,
  readKotobaAteDraftWord,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import { isKotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import type { KotobaAteSession } from "@/games/kotoba-ate/session/session";
import type { GameProgress } from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { isPausedMs } from "@/games/session";

export type KotobaAteRejectionReason = KotobaAteDraftRejection | "full";

export type KotobaAteOperation =
  | {
      id: number;
      type: "typed" | "changed";
      /** 置かずに通り過ぎた、場所まで分かった文字の場所。 */
      passedIndexes: readonly number[];
    }
  | {
      id: number;
      type: "rejected";
      reason: KotobaAteRejectionReason;
      changesNotice: boolean;
    }
  | {
      id: number;
      type: "submitted";
      marks: readonly KotobaAteMark[];
      exhausts: boolean;
    };

export type KotobaAtePlayState = {
  problemIdentity: KotobaAteProblemIdentity;
  answerSpelling: string;
  session: KotobaAteSession;
  progress: GameProgress;
  operation: KotobaAteOperation | null;
  latestSubmissionId: number | null;
  /** 返事を見せている決定の時刻。 */
  repliedSubmittedAt: number | null;
  /** 文字のキーで選んでいる行の、いちばん上の文字。 */
  selectedRowKana: KotobaAteKana;
};

export const KOTOBA_ATE_FIRST_ROW_KANA: KotobaAteKana = "あ";

function isSlotSelection(
  value: unknown,
  slotIndexes: readonly unknown[],
): value is KotobaAteSlotSelection {
  return (
    isRecordObject(value) &&
    slotIndexes.includes(value.index) &&
    (value.origin === "chosen" || value.origin === "erased")
  );
}

function readDraft(value: unknown, wordLength: number): KotobaAteDraft | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const slotIndexes = listKotobaAteSlotIndexes(wordLength);
  const { placed, placedOrder, selection, passedIndexes } = value;
  if (
    !Array.isArray(placed) ||
    placed.length !== wordLength ||
    !placed.every(
      (kana) =>
        kana === null || (typeof kana === "string" && isKotobaAteKana(kana)),
    ) ||
    !Array.isArray(placedOrder) ||
    placedOrder.toSorted().join() !==
      slotIndexes.filter((index) => placed[index] !== null).join() ||
    !(selection === null || isSlotSelection(selection, slotIndexes)) ||
    !Array.isArray(passedIndexes) ||
    !passedIndexes.every((index) => slotIndexes.includes(index))
  ) {
    return null;
  }
  return { placed, placedOrder, selection, passedIndexes, lastInput: null };
}

function readPuzzleState(
  value: unknown,
  wordLength: number,
): KotobaAteState | null {
  if (
    !isRecordObject(value) ||
    !Array.isArray(value.guesses) ||
    value.guesses.length > KOTOBA_ATE_GUESS_LIMIT ||
    !value.guesses.every(
      (word) => isKotobaAteWord(word) && word.length === wordLength,
    )
  ) {
    return null;
  }
  const draft = readDraft(value.draft, wordLength);
  return draft === null ? null : { guesses: value.guesses, draft };
}

function isTimeOrNull(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function readSession(
  value: unknown,
  initial: KotobaAteSession,
): KotobaAteSession | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const puzzleState = readPuzzleState(
    value.puzzleState,
    initial.problem.answer.length,
  );
  const { status, startedAt, clearedAt, exhaustedAt, pausedMs } = value;
  if (
    puzzleState === null ||
    JSON.stringify(value.problem) !== JSON.stringify(initial.problem) ||
    (status !== "playing" && status !== "cleared") ||
    !isFiniteNumber(startedAt) ||
    !isTimeOrNull(clearedAt) ||
    !isTimeOrNull(exhaustedAt) ||
    !isPausedMs(pausedMs)
  ) {
    return null;
  }
  return {
    status,
    problem: initial.problem,
    puzzleState,
    startedAt,
    clearedAt,
    exhaustedAt,
    pausedMs,
  };
}

export function isRepeatedDraftRejection(
  operation: KotobaAteOperation | null,
): boolean {
  return operation?.type === "rejected" && operation.reason === "repeated";
}

const RESTORED_OPERATION_ID = 0;

function restoreRejection(
  draftRejection: unknown,
  { problem, puzzleState }: KotobaAteSession,
): KotobaAteOperation | null {
  return draftRejection === "repeated" &&
    readKotobaAteDraftWord(problem, puzzleState) !== null
    ? {
        id: RESTORED_OPERATION_ID,
        type: "rejected",
        reason: draftRejection,
        changesNotice: false,
      }
    : null;
}

function restoreRowKana(value: unknown): KotobaAteKana {
  return typeof value === "string" && isKotobaAteKana(value)
    ? value
    : KOTOBA_ATE_FIRST_ROW_KANA;
}

// 操作の知らせは、その場の操作への反応なので、戻したプレイには持ち込まない。
// もう入れた並びだけは、次の文字で入れ替わることが変わらないよう、そのわけの知らせと一緒に戻す。
export const kotobaAtePlayStateCodec: PlayStateCodec<KotobaAtePlayState> = {
  serialize({
    problemIdentity,
    session,
    progress,
    operation,
    selectedRowKana,
  }) {
    return {
      problemIdentity,
      session: {
        ...session,
        puzzleState: {
          ...session.puzzleState,
          draft: { ...session.puzzleState.draft, lastInput: null },
        },
      },
      progress,
      draftRejection: isRepeatedDraftRejection(operation) ? "repeated" : null,
      selectedRowKana,
    };
  },
  deserialize(value, initial) {
    if (!isRecordObject(value) || !isRecordObject(value.problemIdentity)) {
      return null;
    }
    const session = readSession(value.session, initial.session);
    return session === null
      ? null
      : {
          ...initial,
          session,
          progress: value.progress as GameProgress,
          operation: restoreRejection(value.draftRejection, session),
          selectedRowKana: restoreRowKana(value.selectedRowKana),
        };
  },
};
