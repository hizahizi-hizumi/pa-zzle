import type { KotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteDraftRejection,
  type KotobaAteMark,
} from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteState } from "@/games/kotoba-ate/puzzle/state";
import {
  isKotobaAteWord,
  KOTOBA_ATE_WORD_LENGTH,
} from "@/games/kotoba-ate/puzzle/word";
import type { KotobaAteSession } from "@/games/kotoba-ate/session/session";
import type { GameProgress } from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { isFiniteNumber, isRecordObject } from "@/lib/type-guards";

export type KotobaAteRejectionReason =
  | KotobaAteDraftRejection
  | "full"
  | "dictionary-unavailable";

export type KotobaAteOperation =
  | { id: number; type: "typed" | "changed" }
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
  targetGuessCount: number;
  session: KotobaAteSession;
  progress: GameProgress;
  operation: KotobaAteOperation | null;
  latestSubmissionId: number | null;
  waitingSubmittedAt: number | null;
};

function readPuzzleState(value: unknown): KotobaAteState | null {
  if (
    !isRecordObject(value) ||
    !Array.isArray(value.guesses) ||
    value.guesses.length > KOTOBA_ATE_GUESS_LIMIT ||
    !value.guesses.every(isKotobaAteWord) ||
    typeof value.draft !== "string" ||
    value.draft.length > KOTOBA_ATE_WORD_LENGTH
  ) {
    return null;
  }
  return { guesses: value.guesses, draft: value.draft };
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
  const puzzleState = readPuzzleState(value.puzzleState);
  const { status, startedAt, clearedAt, exhaustedAt } = value;
  if (
    puzzleState === null ||
    JSON.stringify(value.problem) !== JSON.stringify(initial.problem) ||
    (status !== "playing" && status !== "cleared") ||
    !isFiniteNumber(startedAt) ||
    !isTimeOrNull(clearedAt) ||
    !isTimeOrNull(exhaustedAt)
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
  };
}

const replaceableRejectionReasons = [
  "unknown",
  "repeated",
] as const satisfies readonly KotobaAteRejectionReason[];

type ReplaceableRejectionReason = (typeof replaceableRejectionReasons)[number];

function isReplaceableRejectionReason(
  value: unknown,
): value is ReplaceableRejectionReason {
  return replaceableRejectionReasons.some((reason) => reason === value);
}

/** 使えないと分かった言葉が入ったままなら、そのわけ。 */
export function getReplaceableRejectionReason({
  operation,
}: Pick<KotobaAtePlayState, "operation">): ReplaceableRejectionReason | null {
  return operation?.type === "rejected" &&
    isReplaceableRejectionReason(operation.reason)
    ? operation.reason
    : null;
}

const RESTORED_OPERATION_ID = 0;

function restoreRejection(
  reason: unknown,
  { puzzleState }: KotobaAteSession,
): KotobaAteOperation | null {
  return isReplaceableRejectionReason(reason) &&
    puzzleState.draft.length === KOTOBA_ATE_WORD_LENGTH
    ? {
        id: RESTORED_OPERATION_ID,
        type: "rejected",
        reason,
        changesNotice: false,
      }
    : null;
}

// 操作の知らせと辞書を待つ決定は、その場の操作への反応なので、戻したプレイには持ち込まない。
// 使えないと分かった言葉だけは、次の文字で入れ替わることが変わらないよう、そのわけの知らせと一緒に戻す。
export const kotobaAtePlayStateCodec: PlayStateCodec<KotobaAtePlayState> = {
  serialize({ problemIdentity, session, progress, operation }) {
    return {
      problemIdentity,
      session,
      progress,
      draftRejection: getReplaceableRejectionReason({ operation }),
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
        };
  },
};
