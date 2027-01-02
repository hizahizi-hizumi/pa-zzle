import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import { useCallback, useMemo, useRef, useState } from "react";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import type {
  LightUpProblemIdentity,
  LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import type { LightUpPooledProblem } from "@/games/light-up/problem/problem-pool";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpInputMode } from "@/games/light-up/puzzle/transitions";
import {
  calculateLightUpPlayScore,
  calculateLightUpSpeedScoreRule,
  type LightUpPlayScore,
} from "@/games/light-up/score";
import {
  canRestartLightUpSession,
  canUndoLightUpSession,
  createLightUpSession,
  getLightUpSessionCellViews,
  getLightUpSessionRemovedBulbCount,
  getLightUpSessionResult,
  type LightUpCellView,
  type LightUpSession,
  type LightUpSessionResult,
  placeLightUpSessionCell,
  pressLightUpSessionCell,
  restartLightUpSession,
  takeLightUpSessionSnapshot,
  undoLightUpSession,
} from "@/games/light-up/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import type { PressButton } from "@/games/press-button";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type LightUpOperation = {
  id: number;
  type: "bulb-lit" | "mark-placed" | "emptied";
  cellIndex: number;
};

export type LightUpResult = LightUpSessionResult & {
  workload: LightUpSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: LightUpPlayScore;
};

export function createLightUpResult(
  sessionResult: LightUpSessionResult,
  workload: LightUpSolveWorkload,
): LightUpResult {
  const speedRule = calculateLightUpSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateLightUpPlayScore({ ...sessionResult, workload }),
  };
}

export type LightUpPlay = GamePlay<
  LightUpDifficulty,
  LightUpProblemIdentity,
  LightUpSession,
  LightUpResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    size: number;
    cells: LightUpCellView[];
    removedBulbCount: number;
    operation: LightUpOperation | null;
    inputMode: LightUpInputMode;
    toggleMarkInput: () => void;
    pressCell: (cellIndex: number, button: PressButton) => void;
    placeCell: (cellIndex: number, placement: LightUpPlacement) => void;
  };

type LightUpPlayState = {
  problemIdentity: LightUpProblemIdentity;
  workload: LightUpSolveWorkload;
  session: LightUpSession;
  progress: GameProgress;
  operation: LightUpOperation | null;
  inputMode: LightUpInputMode;
};

const operationTypeByPlacement = {
  bulb: "bulb-lit",
  mark: "mark-placed",
} as const satisfies Record<
  Exclude<LightUpPlacement, null>,
  LightUpOperation["type"]
>;

export function getLightUpOperationType(
  placement: LightUpPlacement,
): LightUpOperation["type"] {
  return placement === null ? "emptied" : operationTypeByPlacement[placement];
}

function createPlayState(
  { problem, identity, workload }: LightUpPooledProblem,
  startedAt: number,
): LightUpPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createLightUpSession(problem, startedAt),
    progress: "playing",
    operation: null,
    inputMode: "bulb",
  };
}

// 切り替えを持たない保存も、盤面を捨てずに、カメラを置く側から続ける。
const playStateCodec: PlayStateCodec<LightUpPlayState> = {
  serialize: (state) => state,
  deserialize(value) {
    return isRecordObject(value)
      ? ({
          ...value,
          inputMode: value.inputMode === "mark" ? "mark" : "bulb",
        } as LightUpPlayState)
      : null;
  },
};

function applyCellOperation(
  state: LightUpPlayState,
  cellIndex: number,
  operationId: number,
  operate: (
    session: LightUpSession,
    inputMode: LightUpInputMode,
  ) => LightUpSession,
): LightUpPlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const next = applyPlaySession(state, operate(state.session, state.inputMode));
  if (next === state) {
    return state;
  }
  const placement = next.session.puzzleState[cellIndex] ?? null;
  return {
    ...next,
    operation: {
      id: operationId,
      type: getLightUpOperationType(placement),
      cellIndex,
    },
  };
}

function toggleMarkInputInPlay(state: LightUpPlayState): LightUpPlayState {
  return state.progress === "playing"
    ? { ...state, inputMode: state.inputMode === "mark" ? "bulb" : "mark" }
    : state;
}

function clearOperationIfChanged(
  current: LightUpPlayState,
  next: LightUpPlayState,
): LightUpPlayState {
  return next === current ? current : { ...next, operation: null };
}

const lightUpPlayDefinition = defineGamePlay({
  gameId: "light-up",
  createState: createPlayState,
  codec: playStateCodec,
  createHistoryEntry: takeLightUpSessionSnapshot,
  replay: createReplay<LightUpPlayState>(createLightUpSession, {
    operation: null,
    inputMode: "bulb",
  }),
  getSessionResult: getLightUpSessionResult,
  createResult: (sessionResult, { workload }) =>
    createLightUpResult(sessionResult, workload),
});

export function useLightUpPlay(
  difficulty: LightUpDifficulty,
  pooledProblem: LightUpPooledProblem,
  problemId: ProblemId,
): LightUpPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(lightUpPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(lightUpPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const pressCell = useCallback((cellIndex: number, button: PressButton) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyCellOperation(
        current,
        cellIndex,
        operationId,
        (session, inputMode) =>
          pressLightUpSessionCell(
            session,
            cellIndex,
            button,
            operatedAt,
            inputMode,
          ),
      ),
    );
  }, []);

  const placeCell = useCallback(
    (cellIndex: number, placement: LightUpPlacement) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyCellOperation(current, cellIndex, operationId, (session) =>
          placeLightUpSessionCell(session, cellIndex, placement, operatedAt),
        ),
      );
    },
    [],
  );

  const toggleMarkInput = useCallback(() => {
    setPlay(toggleMarkInputInPlay);
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoLightUpSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = clearOperationIfChanged(
        current,
        applyPlaySession(current, restartLightUpSession(current.session)),
      );
      return next === current ? current : { ...next, inputMode: "bulb" };
    });
  }, []);

  const cells = useMemo(() => getLightUpSessionCellViews(session), [session]);

  return {
    ...gamePlay,
    size: session.problem.board.size,
    cells,
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
    operation: play.operation,
    inputMode: play.inputMode,
    canUndo: canUndoLightUpSession(session),
    canRestart: canRestartLightUpSession(session),
    toggleMarkInput,
    pressCell,
    placeCell,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
