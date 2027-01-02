import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import {
  type PipePuzzleSession,
  togglePipePuzzleSessionLock,
  turnPipePuzzleSessionPipe,
} from "@/games/pipe-puzzle/session/session";

/** `blocked` は、固定したパイプを回そうとして、回らなかったこと。 */
export type PipePuzzleOperationKind =
  | "turned"
  | "locked"
  | "unlocked"
  | "blocked";

export type PipePuzzleOperation = {
  id: number;
  kind: PipePuzzleOperationKind;
  cellIndex: number;
};

type PipePuzzlePress = {
  inputMode: PipePuzzleInputMode;
  cellIndex: number;
  pressedAt: number;
};

/** 押したマスが、押した後に固定されているかから決める。 */
export function getPipePuzzlePressKind(
  inputMode: PipePuzzleInputMode,
  locked: boolean,
): PipePuzzleOperationKind {
  if (inputMode === "turn") {
    return locked ? "blocked" : "turned";
  }
  return locked ? "locked" : "unlocked";
}

/** 何も起きない押し（盤の外、クリアの後）では、`kind` を `null` にして session をそのまま返す。 */
export function pressPipePuzzleSessionCell(
  session: PipePuzzleSession,
  { inputMode, cellIndex, pressedAt }: PipePuzzlePress,
): { session: PipePuzzleSession; kind: PipePuzzleOperationKind | null } {
  const next =
    inputMode === "lock"
      ? togglePipePuzzleSessionLock(session, cellIndex)
      : turnPipePuzzleSessionPipe(session, cellIndex, pressedAt);
  const locked = next.puzzleState.locks[cellIndex] === true;
  const blocked = session.status === "playing" && locked;
  return {
    session: next,
    kind:
      next === session && !blocked
        ? null
        : getPipePuzzlePressKind(inputMode, locked),
  };
}
