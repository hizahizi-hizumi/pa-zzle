import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import type {
  NurikabeProblemIdentity,
  NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import type { NurikabePooledProblem } from "@/games/nurikabe/problem/problem-pool";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import {
  isNurikabeClueCell,
  type NurikabeCycleDirection,
} from "@/games/nurikabe/puzzle/transitions";
import {
  calculateNurikabePlayScore,
  calculateNurikabeSpeedScoreRule,
  type NurikabePlayScore,
} from "@/games/nurikabe/score";
import {
  canRestartNurikabeSession,
  canUndoNurikabeSession,
  createNurikabeSession,
  endNurikabeSessionStroke,
  extendNurikabeSessionStroke,
  getNurikabeSessionCellViews,
  getNurikabeSessionNoticeHeldUntil,
  getNurikabeSessionResult,
  getNurikabeSessionSeaErasureCount,
  type NurikabeCellView,
  type NurikabeSession,
  type NurikabeSessionResult,
  restartNurikabeSession,
  startNurikabeSessionStroke,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
  useSessionElapsedMs,
} from "@/games/play";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

/**
 * マスへの操作の知らせ。効果音と盤面の反応のため、操作ごとに増える `id` を付ける。
 * - `painted`: `paintedCellCount` マスが `cell` に変わった。`cellIndex` は最後に変わったマス。
 *   なぞりで1回の指の動きが2マス以上を変えたときは、まとめて1回知らせる。
 * - `rejected`: 数字のマスを押した。数字は変わらない。
 */
export type NurikabeOperation =
  | {
      id: number;
      type: "painted";
      cellIndex: number;
      cell: NurikabeCell;
      paintedCellCount: number;
    }
  | { id: number; type: "rejected"; cellIndex: number };

export type NurikabeResult = NurikabeSessionResult & {
  workload: NurikabeSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: NurikabePlayScore;
};

export function createNurikabeResult(
  sessionResult: NurikabeSessionResult,
  workload: NurikabeSolveWorkload,
): NurikabeResult {
  const speedRule = calculateNurikabeSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateNurikabePlayScore({ ...sessionResult, workload }),
  };
}

export type NurikabePlay = GamePlay<
  NurikabeDifficulty,
  NurikabeProblemIdentity,
  NurikabeSession,
  NurikabeResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    width: number;
    height: number;
    cells: NurikabeCellView[];
    seaErasureCount: number;
    operation: NurikabeOperation | null;
    startStroke: (cellIndex: number, direction: NurikabeCycleDirection) => void;
    /** なぞって入ったマスを、入った順に渡す。 */
    extendStroke: (cellIndices: readonly number[]) => void;
    endStroke: () => void;
  };

type NurikabePlayState = {
  problemIdentity: NurikabeProblemIdentity;
  workload: NurikabeSolveWorkload;
  session: NurikabeSession;
  progress: GameProgress;
  operation: NurikabeOperation | null;
};

function createPlayState(
  { problem, identity, workload }: NurikabePooledProblem,
  startedAt: number,
): NurikabePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createNurikabeSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function countChangedCells(
  before: NurikabeSession,
  after: NurikabeSession,
): number {
  return after.puzzleState.cells.filter(
    (cell, cellIndex) => cell !== before.puzzleState.cells[cellIndex],
  ).length;
}

function applyPaint(
  state: NurikabePlayState,
  cellIndices: readonly number[],
  operationId: number,
  operate: (session: NurikabeSession, cellIndex: number) => NurikabeSession,
): NurikabePlayState {
  let session = state.session;
  let lastPaintedCell: number | null = null;
  for (const cellIndex of cellIndices) {
    const next = operate(session, cellIndex);
    if (next.puzzleState !== session.puzzleState) {
      lastPaintedCell = cellIndex;
    }
    session = next;
  }
  const next = applyPlaySession(state, session);
  if (next === state || lastPaintedCell === null) {
    return next;
  }
  return {
    ...next,
    operation: {
      id: operationId,
      type: "painted",
      cellIndex: lastPaintedCell,
      cell: session.puzzleState.cells[lastPaintedCell] ?? "blank",
      paintedCellCount: countChangedCells(state.session, session),
    },
  };
}

function selectProblem(
  difficulty: NurikabeDifficulty,
  avoidedProblemId: ProblemId | undefined,
): NurikabePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectNurikabeProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function clearOperationIfChanged(
  current: NurikabePlayState,
  next: NurikabePlayState,
): NurikabePlayState {
  return next === current ? current : { ...next, operation: null };
}

/**
 * 問題集から引けない記録を再プレイできないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
 */
export function useNurikabePlay(
  difficulty: NurikabeDifficulty,
  initialProblem?: NurikabePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): NurikabePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("nurikabe", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("nurikabe", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(0);

  const startStroke = useCallback(
    (cellIndex: number, direction: NurikabeCycleDirection) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        if (current.progress !== "playing") {
          return current;
        }
        if (isNurikabeClueCell(current.session.problem, cellIndex)) {
          return {
            ...current,
            operation: { id: operationId, type: "rejected", cellIndex },
          };
        }
        return applyPaint(current, [cellIndex], operationId, (session) =>
          startNurikabeSessionStroke(session, cellIndex, direction, operatedAt),
        );
      });
    },
    [],
  );

  const extendStroke = useCallback((cellIndices: readonly number[]) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      current.progress === "playing"
        ? applyPaint(current, cellIndices, operationId, (session, cellIndex) =>
            extendNurikabeSessionStroke(session, cellIndex, operatedAt),
          )
        : current,
    );
  }, []);

  const endStroke = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, endNurikabeSessionStroke(current.session)),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoNurikabeSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartNurikabeSession(current.session)),
      ),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createNurikabeSession(current.session.problem, startedAt),
      ),
      operation: null,
    }));
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  // 状態の知らせを控える間合いが明けたら、その時刻で盤面の見え方を求め直す。
  const noticeHeldUntil = getNurikabeSessionNoticeHeldUntil(session);
  const [noticeClock, setNoticeClock] = useState(() => Date.now());
  useEffect(() => {
    if (noticeHeldUntil === null) {
      return;
    }
    const timer = window.setTimeout(
      // タイマーが早く呼ばれても、間合いが明けた時刻より前の時計にしない。
      () => setNoticeClock(Math.max(Date.now(), noticeHeldUntil)),
      Math.max(0, noticeHeldUntil - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [noticeHeldUntil]);
  const cells = useMemo(
    () => getNurikabeSessionCellViews(session, noticeClock),
    [session, noticeClock],
  );

  const result = useMemo(() => {
    const sessionResult = getNurikabeSessionResult(session);
    return sessionResult ? createNurikabeResult(sessionResult, workload) : null;
  }, [session, workload]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    width: session.puzzleState.width,
    height: session.puzzleState.height,
    cells,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    operation: play.operation,
    canUndo: canUndoNurikabeSession(session),
    canRestart: canRestartNurikabeSession(session),
    startStroke,
    extendStroke,
    endStroke,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}
