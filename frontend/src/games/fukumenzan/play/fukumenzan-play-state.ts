import {
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import type { FukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanWorkload } from "@/games/fukumenzan/problem/workload";
import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import type { FukumenzanSession } from "@/games/fukumenzan/session/session";
import type { GameProgress } from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { isPausedMs } from "@/games/session";

// 遊び方から戻っても選んだまま続けられるよう、選択を挑戦と一緒に保存する。
export type FukumenzanSelection =
  | { kind: "card"; digit: FukumenzanDigit }
  | { kind: "letter"; letter: number }
  | null;

export type FukumenzanOperation = {
  id: number;
  type: "placed" | "written" | "erased" | "returned";
};

export type FukumenzanPlayState = {
  problemIdentity: FukumenzanProblemIdentity;
  workload: FukumenzanWorkload;
  session: FukumenzanSession;
  progress: GameProgress;
  operation: FukumenzanOperation | null;
  notesMode: boolean;
  selection: FukumenzanSelection;
};

function readDigit(value: unknown): FukumenzanDigit | undefined {
  return fukumenzanDigits.find((digit) => digit === value);
}

function readSelection(
  value: unknown,
  letterCount: number,
): FukumenzanSelection {
  if (!isRecordObject(value)) {
    return null;
  }
  if (
    value.kind === "letter" &&
    isNonNegativeInteger(value.letter) &&
    value.letter < letterCount
  ) {
    return { kind: "letter", letter: value.letter };
  }
  const digit = readDigit(value.digit);
  return value.kind === "card" && digit !== undefined
    ? { kind: "card", digit }
    : null;
}

function readDigits(value: unknown): FukumenzanDigit[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const digits = value.map(readDigit);
  return digits.every((digit) => digit !== undefined) ? digits : null;
}

/**
 * × を付けるメモの形（`candidateDigits` を持たない）で保存した盤面は、× を候補に読み替えられない（意味が逆）ので、
 * メモを空にして札だけを戻す。
 */
function readPuzzleState(
  value: unknown,
  letterCount: number,
): FukumenzanPuzzleState | null {
  if (
    !isRecordObject(value) ||
    !Array.isArray(value.placedDigits) ||
    value.placedDigits.length !== letterCount
  ) {
    return null;
  }
  const placedDigits = value.placedDigits.map((digit) =>
    digit === null ? null : readDigit(digit),
  );
  if (placedDigits.some((digit) => digit === undefined)) {
    return null;
  }
  if (value.candidateDigits === undefined) {
    return {
      placedDigits: placedDigits as (FukumenzanDigit | null)[],
      candidateDigits: placedDigits.map(() => []),
    };
  }
  if (
    !Array.isArray(value.candidateDigits) ||
    value.candidateDigits.length !== letterCount
  ) {
    return null;
  }
  const candidateDigits = value.candidateDigits.map(readDigits);
  return candidateDigits.every((digits) => digits !== null)
    ? {
        placedDigits: placedDigits as (FukumenzanDigit | null)[],
        candidateDigits,
      }
    : null;
}

/**
 * × を付けるメモの形で保存した挑戦は、× の付け外しの回数（`crossToggleCount`）をメモの付け外しの回数として読む。
 * 問題は保存した値を使わず、同じ問題 ID の今の問題を使う。
 */
function readSession(
  value: unknown,
  initial: FukumenzanSession,
): FukumenzanSession | null {
  if (!isRecordObject(value) || !Array.isArray(value.history)) {
    return null;
  }
  const letterCount = listFukumenzanLetters(initial.problem).length;
  const puzzleState = readPuzzleState(value.puzzleState, letterCount);
  const history = value.history.map((state) =>
    readPuzzleState(state, letterCount),
  );
  const noteToggleCount =
    isRecordObject(value.puzzleState) &&
    value.puzzleState.candidateDigits === undefined
      ? value.crossToggleCount
      : value.noteToggleCount;
  const {
    status,
    startedAt,
    clearedAt,
    pausedMs,
    undoCount,
    restartCount,
    placeCount,
    returnCount,
  } = value;
  if (
    puzzleState === null ||
    !history.every((state) => state !== null) ||
    JSON.stringify(value.problem) !== JSON.stringify(initial.problem) ||
    (status !== "playing" && status !== "cleared") ||
    typeof startedAt !== "number" ||
    (clearedAt !== null && typeof clearedAt !== "number") ||
    !isPausedMs(pausedMs) ||
    !isNonNegativeInteger(undoCount) ||
    !isNonNegativeInteger(restartCount) ||
    !isNonNegativeInteger(placeCount) ||
    !isNonNegativeInteger(returnCount) ||
    !isNonNegativeInteger(noteToggleCount)
  ) {
    return null;
  }
  return {
    status,
    problem: initial.problem,
    puzzleState,
    startedAt,
    clearedAt,
    pausedMs,
    undoCount,
    restartCount,
    placeCount,
    returnCount,
    noteToggleCount,
    history,
  };
}

/**
 * 操作の知らせはその操作のときだけ音が受けるので、戻した挑戦には持ち込まない。作業の量は問題とレベルから決まるので、
 * 保存した値を使わない。
 */
export const fukumenzanPlayStateCodec: PlayStateCodec<FukumenzanPlayState> = {
  serialize: (state) => state,
  deserialize(value, initial) {
    if (!isRecordObject(value) || !isRecordObject(value.problemIdentity)) {
      return null;
    }
    const session = readSession(value.session, initial.session);
    if (session === null) {
      return null;
    }
    return {
      problemIdentity: value.problemIdentity as FukumenzanProblemIdentity,
      workload: initial.workload,
      session,
      progress: value.progress as GameProgress,
      operation: null,
      notesMode: value.notesMode === true,
      selection: readSelection(
        value.selection,
        listFukumenzanLetters(initial.session.problem).length,
      ),
    };
  },
};
