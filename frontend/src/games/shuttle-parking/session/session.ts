import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertShuttleParkingProblem,
  type ShuttleParkingProblem,
} from "@/games/shuttle-parking/problem/problem";
import {
  createShuttleParkingClearability,
  type ShuttleParkingClearability,
} from "@/games/shuttle-parking/puzzle/clearability";
import type {
  ShuttleParkingCarId,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  listShuttleParkingExitableCarIds,
  type ShuttleParkingBoardingEvent,
  type ShuttleParkingExit,
  type ShuttleParkingExitBlock,
  type ShuttleParkingPuzzle,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

export type ShuttleParkingSession = GameSession<
  ShuttleParkingProblem,
  ShuttleParkingState
> & {
  history: readonly ShuttleParkingState[];
  exitCount: number;
  blockedExitCount: number;
  /**
   * 全員を送り出せる状態から、送り出せない状態へ移した出庫（罠）の数。出した時点で数えるので、詰む前に待ったで戻しても減らない。
   * 待った・盤面を戻すで戻して、同じ盤面から同じ車をもう一度出したときは数え直さない（詰んだ原因を確かめ直す試行錯誤を、
   * 読みの失敗として重ねて数えない）。出した直後に本番の出し方で出せる車が無くなる出庫は、押した瞬間に詰むのが見える手なので
   * 数えない。判定が状態の上限を超えた出庫は数えない。
   */
  trapCount: number;
  /** 数えた罠の、出す前の盤面と出した車の鍵。 */
  trapKeys: readonly string[];
  /** 数えた罠の手が、その時の盤面で何手目だったか。数えた順。 */
  trapMoveNumbers: readonly number[];
  undoCount: number;
  restartCount: number;
};

/**
 * 出せなかったわけ。駐車場と待機枠のルールで出せない（`ShuttleParkingExitBlock`）ほかに、`dead-end` は、出すとすぐ詰む手。
 * 出した後に、どの車を出しても待機枠が全部埋まって先頭の乗客が乗れない（または出せる車が無い）。押した瞬間に詰むのが
 * 見える手なので、読みの失敗として罠に数えず、押し間違いで詰まないよう出させない。
 */
export type ShuttleParkingSessionBlock =
  | ShuttleParkingExitBlock
  | { reason: "dead-end" };

/** 本番の出し方の結果。駐車場と待機枠のルールに、`dead-end` で出させない手を足したもの。 */
export type ShuttleParkingSessionExit =
  | Exclude<ShuttleParkingExit, { outcome: "blocked" }>
  | ({ outcome: "blocked" } & ShuttleParkingSessionBlock);

/** `ignored` は受け付けなかった操作で、session は変わらない。 */
export type ShuttleParkingSessionExitAttempt =
  | {
      outcome: "ignored";
      carId: ShuttleParkingCarId;
      session: ShuttleParkingSession;
    }
  | ({
      outcome: "blocked";
      carId: ShuttleParkingCarId;
      session: ShuttleParkingSession;
    } & ShuttleParkingSessionBlock)
  | {
      outcome: "exited";
      carId: ShuttleParkingCarId;
      side: ShuttleParkingSide;
      events: readonly ShuttleParkingBoardingEvent[];
      session: ShuttleParkingSession;
    };

export type ShuttleParkingSessionResult = {
  elapsedMs: number;
  exitCount: number;
  blockedExitCount: number;
  trapCount: number;
  trapMoveNumbers: readonly number[];
  undoCount: number;
  restartCount: number;
};

const clearabilities = new WeakMap<
  ShuttleParkingProblem,
  ShuttleParkingClearability
>();

function getClearability(
  problem: ShuttleParkingProblem,
): ShuttleParkingClearability {
  const known = clearabilities.get(problem);
  if (known) return known;
  const created = createShuttleParkingClearability(problem);
  clearabilities.set(problem, created);
  return created;
}

/** その盤面から全員を送り出せるか。判定が状態の上限を超えたら `null`。 */
function judgeClearable(
  problem: ShuttleParkingProblem,
  state: ShuttleParkingState,
): boolean | null {
  try {
    return getClearability(problem).canClear(state);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** 出す前は全員を送り出せて、出した後は送り出せないか。判定が状態の上限を超えたら罠と見なさない。 */
function isEnteringTrap(
  problem: ShuttleParkingProblem,
  before: ShuttleParkingState,
  after: ShuttleParkingState,
): boolean {
  return (
    judgeClearable(problem, before) === true &&
    judgeClearable(problem, after) === false
  );
}

/**
 * いまの盤面から出せる車それぞれについて、出した後に全員を送り出せるかを先に求めて覚えておく。
 * 大きい問題では最初の判定に時間がかかるので、考えている間に済ませ、押したときに待たせない。
 */
export function prepareShuttleParkingSessionTrapJudgements(
  session: ShuttleParkingSession,
): void {
  const { problem, puzzleState, status } = session;
  if (status !== "playing" || judgeClearable(problem, puzzleState) !== true) {
    return;
  }
  for (const carId of listShuttleParkingExitableCarIds(problem, puzzleState)) {
    const exit = exitShuttleParkingCar(problem, puzzleState, carId);
    if (exit.outcome === "exited") judgeClearable(problem, exit.state);
  }
}

/** クリアしたか、まだ待機枠が空いている。 */
function isOpenAfterExit(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return (
    isShuttleParkingCleared(puzzle, state) ||
    state.waitingCars.length < puzzle.bayCount
  );
}

/** 出しても待機枠が全部は埋まらない（またはクリアする）車が、ルール上出せる車の中にある。 */
function hasExitKeepingBayOpen(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return listShuttleParkingExitableCarIds(puzzle, state).some((carId) => {
    const exit = exitShuttleParkingCar(puzzle, state, carId);
    return exit.outcome === "exited" && isOpenAfterExit(puzzle, exit.state);
  });
}

/**
 * 本番と同じく車を出す。出した後にクリアしておらず、どの車を出しても待機枠が全部埋まって先頭の乗客が乗れないとき
 * （出したらすぐ詰むとき）は、`dead-end` で出させない。出すと最後の待機枠が乗れない車で埋まる手も、これに入る。
 * 本番のほか、遊び方の例とチュートリアルも、この出し方で本番と同じ反応にそろえる。
 */
export function exitShuttleParkingSessionCar(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
  carId: ShuttleParkingCarId,
): ShuttleParkingSessionExit {
  const exit = exitShuttleParkingCar(puzzle, state, carId);
  if (
    exit.outcome === "exited" &&
    !isShuttleParkingCleared(puzzle, exit.state) &&
    !hasExitKeepingBayOpen(puzzle, exit.state)
  ) {
    return { outcome: "blocked", reason: "dead-end" };
  }
  return exit;
}

/** クリアしておらず、本番の出し方で出せる車が無い。 */
export function isShuttleParkingSessionStateStuck(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return (
    !isShuttleParkingCleared(puzzle, state) &&
    listShuttleParkingExitableCarIds(puzzle, state).every(
      (carId) =>
        exitShuttleParkingSessionCar(puzzle, state, carId).outcome !== "exited",
    )
  );
}

function createTrapKey(
  { parkedCarIds, waitingCars, boardedCount }: ShuttleParkingState,
  carId: ShuttleParkingCarId,
): string {
  const waiting = waitingCars
    .map(({ carId: waitingId, seatedCount }) => `${waitingId}:${seatedCount}`)
    .join(",");
  return `${[...parkedCarIds].sort((a, b) => a - b).join(",")}|${waiting}|${boardedCount}|${carId}`;
}

export function createShuttleParkingSession(
  problem: ShuttleParkingProblem,
  startedAt: number,
): ShuttleParkingSession {
  assertShuttleParkingProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createShuttleParkingInitialState(problem),
    history: [],
    startedAt,
    clearedAt: null,
    exitCount: 0,
    blockedExitCount: 0,
    trapCount: 0,
    trapKeys: [],
    trapMoveNumbers: [],
    undoCount: 0,
    restartCount: 0,
  };
}

export function attemptShuttleParkingSessionExit(
  session: ShuttleParkingSession,
  carId: ShuttleParkingCarId,
  attemptedAt: number,
): ShuttleParkingSessionExitAttempt {
  if (session.status !== "playing") {
    return { outcome: "ignored", carId, session };
  }

  const exit = exitShuttleParkingSessionCar(
    session.problem,
    session.puzzleState,
    carId,
  );
  switch (exit.outcome) {
    case "not-parked":
      return { outcome: "ignored", carId, session };
    case "blocked": {
      const { outcome, ...block } = exit;
      return {
        outcome,
        carId,
        ...block,
        session: {
          ...session,
          blockedExitCount: session.blockedExitCount + 1,
        },
      };
    }
    case "exited": {
      const trapKey = createTrapKey(session.puzzleState, carId);
      const enteredNewTrap =
        !session.trapKeys.includes(trapKey) &&
        !isShuttleParkingSessionStateStuck(session.problem, exit.state) &&
        isEnteringTrap(session.problem, session.puzzleState, exit.state);
      const cleared = isShuttleParkingCleared(session.problem, exit.state);
      return {
        outcome: "exited",
        carId,
        side: exit.side,
        events: exit.events,
        session: {
          ...session,
          status: cleared ? "cleared" : "playing",
          puzzleState: exit.state,
          history: [...session.history, session.puzzleState],
          clearedAt: cleared ? attemptedAt : null,
          exitCount: session.exitCount + 1,
          trapCount: session.trapCount + (enteredNewTrap ? 1 : 0),
          trapKeys: enteredNewTrap
            ? [...session.trapKeys, trapKey]
            : session.trapKeys,
          trapMoveNumbers: enteredNewTrap
            ? [...session.trapMoveNumbers, session.history.length + 1]
            : session.trapMoveNumbers,
        },
      };
    }
  }
}

export function undoShuttleParkingSession(
  session: ShuttleParkingSession,
): ShuttleParkingSession {
  if (!canUndoShuttleParkingSession(session)) return session;

  return {
    ...session,
    puzzleState: session.history.at(-1)!,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

/**
 * 罠に入る前の盤面。今の盤面から履歴をさかのぼり、全員を送り出せる最も新しい盤面の位置と、その盤面から出した車（罠の車）を
 * 返す。今の盤面が送り出せるとき、判定が上限を超えたとき、戻し先が無いときは `null`。
 */
export function findShuttleParkingTrapRewind(
  session: ShuttleParkingSession,
): { index: number; trapCarId: ShuttleParkingCarId } | null {
  if (session.status !== "playing") return null;
  if (judgeClearable(session.problem, session.puzzleState) !== false) {
    return null;
  }
  for (let index = session.history.length - 1; index >= 0; index -= 1) {
    const clearable = judgeClearable(session.problem, session.history[index]!);
    if (clearable === null) return null;
    if (clearable) {
      const next = session.history[index + 1] ?? session.puzzleState;
      const trapCarId = session.history[index]!.parkedCarIds.find(
        (carId) => !next.parkedCarIds.includes(carId),
      )!;
      return { index, trapCarId };
    }
  }
  return null;
}

/**
 * 罠に入る前の盤面まで、一度に戻す。何台戻しても待った1回と数える（1回の操作なので）。罠の回数は、出した時点で
 * 数えてあるので変えない。
 */
export function rewindShuttleParkingSessionBeforeTrap(
  session: ShuttleParkingSession,
): ShuttleParkingSession {
  const rewind = findShuttleParkingTrapRewind(session);
  if (rewind === null) return session;
  return {
    ...session,
    puzzleState: session.history[rewind.index]!,
    history: session.history.slice(0, rewind.index),
    undoCount: session.undoCount + 1,
  };
}

/** プレイ中で、本番の出し方で出せる車が無い。 */
export function isShuttleParkingSessionStuck(
  session: ShuttleParkingSession,
): boolean {
  return (
    session.status === "playing" &&
    isShuttleParkingSessionStateStuck(session.problem, session.puzzleState)
  );
}

export function restartShuttleParkingSession(
  session: ShuttleParkingSession,
): ShuttleParkingSession {
  if (!canRestartShuttleParkingSession(session)) return session;

  return {
    ...session,
    puzzleState: createShuttleParkingInitialState(session.problem),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

export function canUndoShuttleParkingSession(
  session: ShuttleParkingSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

/** 出た車は戻らないので、履歴があれば初期状態ではない。 */
export function canRestartShuttleParkingSession(
  session: ShuttleParkingSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getShuttleParkingSessionResult(
  session: ShuttleParkingSession,
): ShuttleParkingSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) return null;

  return {
    elapsedMs,
    exitCount: session.exitCount,
    blockedExitCount: session.blockedExitCount,
    trapCount: session.trapCount,
    trapMoveNumbers: session.trapMoveNumbers,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  };
}
