import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import { useCallback, useMemo, useRef, useState } from "react";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  type NurikabeOperation,
  operateNurikabeStrokeEnd,
  operateNurikabeStrokeExtension,
  operateNurikabeStrokeStart,
} from "@/games/nurikabe/play/stroke-operation";
import { useNurikabeNoticeClock } from "@/games/nurikabe/play/use-nurikabe-notice-clock";
import type {
  NurikabeProblemIdentity,
  NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import type { NurikabePooledProblem } from "@/games/nurikabe/problem/problem-pool";
import type { NurikabeInputMode } from "@/games/nurikabe/puzzle/transitions";
import {
  calculateNurikabePlayScore,
  calculateNurikabeSpeedScoreRule,
  type NurikabePlayScore,
} from "@/games/nurikabe/score";
import {
  cancelNurikabeSessionStroke,
  canRestartNurikabeSession,
  canUndoNurikabeSession,
  createNurikabeSession,
  getNurikabeSessionCellViews,
  getNurikabeSessionResult,
  getNurikabeSessionSeaErasureCount,
  type NurikabeCellView,
  type NurikabeSession,
  type NurikabeSessionResult,
  restartNurikabeSession,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";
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
    inputMode: NurikabeInputMode;
    toggleIslandInput: () => void;
    startStroke: (cellIndex: number, button: PressButton) => void;
    extendStroke: (enteredCellIndices: readonly number[]) => void;
    endStroke: () => void;
    cancelStroke: () => void;
  };

type NurikabePlayState = {
  problemIdentity: NurikabeProblemIdentity;
  workload: NurikabeSolveWorkload;
  session: NurikabeSession;
  progress: GameProgress;
  operation: NurikabeOperation | null;
  inputMode: NurikabeInputMode;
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
    inputMode: "sea",
  };
}

/** 続けて押したマスを、`lastTouchedCell` ではなく `editingCell` に持つ保存も、盤面と消した壁の数を保って続ける。 */
function convertSavedSession(
  saved: Record<string, unknown>,
): Record<string, unknown> {
  const { editingCell, ...session } = saved;
  // 開き直したときは、押していた指が離れている。
  const released = { ...session, stroke: null };
  if (session.lastTouchedCell !== undefined) {
    return released;
  }
  const stepCount = Array.isArray(session.history) ? session.history.length : 0;
  return isRecordObject(editingCell)
    ? {
        ...released,
        lastTouchedCell: {
          cellIndex: editingCell.cellIndex,
          cellBeforeTouched: editingCell.cellBeforeEditing,
          noticeHeldUntil: null,
          undoable: editingCell.undoable,
        },
        settledStepCount: stepCount - (editingCell.undoable === true ? 1 : 0),
      }
    : { ...released, lastTouchedCell: null, settledStepCount: stepCount };
}

const playStateCodec: PlayStateCodec<NurikabePlayState> = {
  serialize: (state) => state,
  deserialize(value) {
    return isRecordObject(value) && isRecordObject(value.session)
      ? ({
          ...value,
          session: convertSavedSession(value.session),
          // 切り替えを持たない保存も、盤面を捨てずに、壁を塗る側から続ける。
          inputMode: value.inputMode === "island" ? "island" : "sea",
        } as unknown as NurikabePlayState)
      : null;
  },
};

function applyOperation(
  state: NurikabePlayState,
  {
    session,
    operation,
  }: { session: NurikabeSession; operation: NurikabeOperation | null },
): NurikabePlayState {
  const next = applyPlaySession(state, session);
  return operation === null ? next : { ...next, operation };
}

function toggleIslandInputInPlay(state: NurikabePlayState): NurikabePlayState {
  return state.progress === "playing"
    ? {
        ...state,
        // 1回のなぞりに壁と庭の印が混ざらないよう、なぞりの途中ならそこまでで終える。
        session: cancelNurikabeSessionStroke(state.session),
        inputMode: state.inputMode === "island" ? "sea" : "island",
      }
    : state;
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
const nurikabePlayDefinition = defineGamePlay({
  gameId: "nurikabe",
  createState: createPlayState,
  codec: playStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<NurikabePlayState>(createNurikabeSession, {
    operation: null,
    inputMode: "sea",
  }),
  getSessionResult: getNurikabeSessionResult,
  createResult: (sessionResult, { workload }) =>
    createNurikabeResult(sessionResult, workload),
});

export function useNurikabePlay(
  difficulty: NurikabeDifficulty,
  pooledProblem: NurikabePooledProblem,
  problemId: ProblemId,
): NurikabePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(nurikabePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(nurikabePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const startStroke = useCallback((cellIndex: number, button: PressButton) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      if (current.progress !== "playing") {
        return current;
      }
      return applyOperation(
        current,
        operateNurikabeStrokeStart(
          current.session,
          cellIndex,
          button,
          operatedAt,
          operationId,
          current.inputMode,
        ),
      );
    });
  }, []);

  const extendStroke = useCallback((enteredCellIndices: readonly number[]) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      current.progress === "playing"
        ? applyOperation(
            current,
            operateNurikabeStrokeExtension(
              current.session,
              enteredCellIndices,
              operatedAt,
              operationId,
            ),
          )
        : current,
    );
  }, []);

  const endStroke = useCallback(() => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      current.progress === "playing"
        ? applyOperation(
            current,
            operateNurikabeStrokeEnd(current.session, operatedAt, operationId),
          )
        : current,
    );
  }, []);

  const cancelStroke = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, cancelNurikabeSessionStroke(current.session)),
    );
  }, []);

  const toggleIslandInput = useCallback(() => {
    setPlay(toggleIslandInputInPlay);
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
    setPlay((current) => {
      const next = clearOperationIfChanged(
        current,
        applyPlaySession(current, restartNurikabeSession(current.session)),
      );
      return next === current ? current : { ...next, inputMode: "sea" };
    });
  }, []);

  const noticeClock = useNurikabeNoticeClock(session);
  const cells = useMemo(
    () => getNurikabeSessionCellViews(session, noticeClock),
    [session, noticeClock],
  );

  return {
    ...gamePlay,
    width: session.puzzleState.width,
    height: session.puzzleState.height,
    cells,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    operation: play.operation,
    inputMode: play.inputMode,
    canUndo: canUndoNurikabeSession(session),
    canRestart: canRestartNurikabeSession(session),
    toggleIslandInput,
    startStroke,
    extendStroke,
    endStroke,
    cancelStroke,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
