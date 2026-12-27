import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import {
  type FukumenzanOperation,
  type FukumenzanPlayState,
  type FukumenzanSelection,
  fukumenzanPlayStateCodec,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import type {
  FukumenzanProblem,
  FukumenzanProblemIdentity,
} from "@/games/fukumenzan/problem/problem";
import {
  type FukumenzanPooledProblem,
  getFukumenzanPoolSplitCount,
} from "@/games/fukumenzan/problem/problem-pool";
import {
  type FukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";
import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import type {
  FukumenzanDigit,
  FukumenzanPuzzleState,
} from "@/games/fukumenzan/puzzle/state";
import {
  calculateFukumenzanPlayScore,
  calculateFukumenzanSpeedScoreRule,
  type FukumenzanPlayScore,
} from "@/games/fukumenzan/score";
import {
  canRestartFukumenzanSession,
  canUndoFukumenzanSession,
  createFukumenzanSession,
  type FukumenzanSession,
  type FukumenzanSessionResult,
  getFukumenzanSessionResult,
  placeFukumenzanSessionDigit,
  restartFukumenzanSession,
  returnFukumenzanSessionDigit,
  toggleFukumenzanSessionCandidate,
  undoFukumenzanSession,
} from "@/games/fukumenzan/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type FukumenzanResult = FukumenzanSessionResult & {
  workload: FukumenzanWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: FukumenzanPlayScore;
};

export function getFukumenzanCandidateOperationType(
  puzzleState: FukumenzanPuzzleState,
  letter: number,
  digit: FukumenzanDigit,
): "written" | "erased" {
  return puzzleState.candidateDigits[letter]?.includes(digit)
    ? "written"
    : "erased";
}

export type FukumenzanPlay = GamePlay<
  FukumenzanDifficulty,
  FukumenzanProblemIdentity,
  FukumenzanSession,
  FukumenzanResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    problem: FukumenzanProblem;
    // 盤面の文字の番号はこの配列の添字。
    letters: readonly string[];
    puzzleState: FukumenzanPuzzleState;
    leadingZeroLetters: readonly number[];
    /** 一の位から数えた位。 */
    miscalculatedColumns: readonly number[];
    undoCount: number;
    operation: FukumenzanOperation | null;
    notesMode: boolean;
    selection: FukumenzanSelection;
    placeDigit: (letter: number, digit: FukumenzanDigit) => void;
    returnDigit: (letter: number) => void;
    toggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
    toggleNotesMode: () => void;
    setSelection: (selection: FukumenzanSelection) => void;
  };

function createPlayState(
  { problem, identity, workload }: FukumenzanPooledProblem,
  startedAt: number,
): FukumenzanPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createFukumenzanSession(problem, startedAt),
    progress: "playing",
    operation: null,
    notesMode: false,
    selection: null,
  };
}

export function createFukumenzanResult(
  sessionResult: FukumenzanSessionResult,
  workload: FukumenzanWorkload,
): FukumenzanResult {
  const speedRule = calculateFukumenzanSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateFukumenzanPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

function withOperation(
  current: FukumenzanPlayState,
  next: FukumenzanPlayState,
  createOperation: (puzzleState: FukumenzanPuzzleState) => FukumenzanOperation,
): FukumenzanPlayState {
  return next.session.puzzleState === current.session.puzzleState
    ? next
    : { ...next, operation: createOperation(next.session.puzzleState) };
}

const fukumenzanPlayDefinition = defineGamePlay({
  gameId: "fukumenzan",
  createState: createPlayState,
  codec: fukumenzanPlayStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<FukumenzanPlayState>(createFukumenzanSession, {
    notesMode: false,
    selection: null,
  }),
  getSessionResult: getFukumenzanSessionResult,
  createResult: (sessionResult, { workload }) =>
    createFukumenzanResult(sessionResult, workload),
});

export function useFukumenzanPlay(
  difficulty: FukumenzanDifficulty,
  pooledProblem: FukumenzanPooledProblem,
  problemId: ProblemId,
): FukumenzanPlay {
  // 作業の量は、挑戦を始めたときも戻したときも、問題とレベルから数え直す。
  const [play, setPlay] = useState(() => {
    const restored = restoreGamePlay(
      fukumenzanPlayDefinition,
      pooledProblem,
      problemId,
    );
    return {
      ...restored,
      workload: measureFukumenzanWorkload(
        restored.session.problem,
        getFukumenzanPoolSplitCount(difficulty),
      ),
    };
  });
  const gamePlay = useGamePlay(fukumenzanPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const { problem, puzzleState } = session;

  const nextOperationId = useRef(getNextOperationId(play.operation));

  const placeDigit = useCallback((letter: number, digit: FukumenzanDigit) => {
    const operatedAt = Date.now();
    const id = nextOperationId.current++;
    setPlay((current) =>
      withOperation(
        current,
        applyPlaySession(
          current,
          placeFukumenzanSessionDigit(
            current.session,
            letter,
            digit,
            operatedAt,
          ),
        ),
        () => ({ id, type: "placed" }),
      ),
    );
  }, []);

  const returnDigit = useCallback((letter: number) => {
    const id = nextOperationId.current++;
    setPlay((current) =>
      withOperation(
        current,
        applyPlaySession(
          current,
          returnFukumenzanSessionDigit(current.session, letter),
        ),
        () => ({ id, type: "returned" }),
      ),
    );
  }, []);

  const toggleCandidate = useCallback(
    (letter: number, digit: FukumenzanDigit) => {
      const id = nextOperationId.current++;
      setPlay((current) =>
        withOperation(
          current,
          applyPlaySession(
            current,
            toggleFukumenzanSessionCandidate(current.session, letter, digit),
          ),
          (puzzleState) => ({
            id,
            type: getFukumenzanCandidateOperationType(
              puzzleState,
              letter,
              digit,
            ),
          }),
        ),
      );
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, undoFukumenzanSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartFukumenzanSession(current.session),
      );
      return next === current
        ? current
        : { ...next, notesMode: false, selection: null };
    });
  }, []);

  const toggleNotesMode = useCallback(() => {
    setPlay((current) => ({ ...current, notesMode: !current.notesMode }));
  }, []);

  const setSelection = useCallback((selection: FukumenzanSelection) => {
    setPlay((current) =>
      current.selection === selection ? current : { ...current, selection },
    );
  }, []);

  const letters = useMemo(() => listFukumenzanLetters(problem), [problem]);
  const leadingZeroLetters = useMemo(
    () => listFukumenzanLeadingZeroLetters(problem, puzzleState),
    [problem, puzzleState],
  );
  const miscalculatedColumns = useMemo(
    () => listFukumenzanMiscalculatedColumns(problem, puzzleState),
    [problem, puzzleState],
  );

  return {
    ...gamePlay,
    problem,
    letters,
    puzzleState,
    leadingZeroLetters,
    miscalculatedColumns,
    undoCount: session.undoCount,
    operation: play.operation,
    notesMode: play.notesMode,
    selection: play.selection,
    canUndo: canUndoFukumenzanSession(session),
    canRestart: canRestartFukumenzanSession(session),
    placeDigit,
    returnDigit,
    toggleCandidate,
    toggleNotesMode,
    setSelection,
    undo,
    restart,
  };
}
