import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  getPendingMake24Digits,
  type Make24DigitTyping,
  typeMake24Digit,
} from "@/games/make-24/play/digit-typing";
import type {
  Make24FormulaOperation,
  Make24FormulaOperationContent,
} from "@/games/make-24/play/formula-operation";
import type {
  Make24ProblemIdentity,
  Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import type { Make24PooledProblem } from "@/games/make-24/problem/problem-pool";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import {
  deleteMake24FormulaToken,
  insertMake24FormulaToken,
  type Make24Formula,
  type Make24FormulaToken,
  moveMake24FormulaCaret,
} from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import {
  calculateMake24PlayScore,
  calculateMake24SpeedScoreRule,
  type Make24PlayScore,
} from "@/games/make-24/score";
import {
  canRestartMake24Session,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
  type Make24SessionResult,
  restartMake24Session,
  writeMake24SessionFormula,
} from "@/games/make-24/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type Make24Result = Make24SessionResult & {
  workload: Make24SolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: Make24PlayScore;
};

export function createMake24Result(
  sessionResult: Make24SessionResult,
  workload: Make24SolveWorkload,
): Make24Result {
  const speedRule = calculateMake24SpeedScoreRule(workload);
  const { elapsedMs } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(elapsedMs, speedRule),
    score: calculateMake24PlayScore({ elapsedMs, workload }),
  };
}

export type Make24Play = GamePlay<
  Make24Difficulty,
  Make24ProblemIdentity,
  Make24Session,
  Make24Result
> &
  RestartableGamePlay & {
    formula: Make24Formula;
    pendingDigits: string | null;
    evaluation: Make24FormulaEvaluation;
    operation: Make24FormulaOperation | null;
    insertToken: (token: Make24FormulaToken) => void;
    typeDigit: (digit: string) => void;
    deleteToken: () => void;
    moveCaret: (caret: number) => void;
  };

type Make24PlayState = {
  problemIdentity: Make24ProblemIdentity;
  workload: Make24SolveWorkload;
  session: Make24Session;
  progress: GameProgress;
  digitTyping: Make24DigitTyping | null;
  operation: Make24FormulaOperation | null;
};

type Make24Writing = {
  formula: Make24Formula;
  digitTyping?: Make24DigitTyping;
  operation: Make24FormulaOperationContent;
};

function createPlayState(
  { problem, identity, workload }: Make24PooledProblem,
  startedAt: number,
): Make24PlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createMake24Session(problem, startedAt),
    progress: "playing",
    digitTyping: null,
    operation: null,
  };
}

function selectProblem(
  difficulty: Make24Difficulty,
  avoidedProblemId: ProblemId | undefined,
): Make24PooledProblem {
  return selectProblemAvoiding(
    (seed) => selectMake24ProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function insertToken(
  { session: { puzzleState } }: Make24PlayState,
  token: Make24FormulaToken,
): Make24Writing {
  const insertion = insertMake24FormulaToken(puzzleState, token);
  if (insertion.status === "refused") {
    return { formula: puzzleState, operation: { type: "refused" } };
  }
  const { formula } = insertion;
  const lengthened = formula.tokens.length > puzzleState.tokens.length;
  return {
    formula,
    operation: { type: lengthened ? "inserted" : "replaced", token },
  };
}

function typeDigit(
  { session, digitTyping }: Make24PlayState,
  digit: string,
): Make24Writing {
  const { puzzleState, problem } = session;
  const typed = typeMake24Digit(
    problem.numbers,
    puzzleState,
    digitTyping,
    digit,
  );
  if (typed.status === "refused") {
    return {
      formula: puzzleState,
      ...(digitTyping && { digitTyping }),
      operation: { type: "refused" },
    };
  }
  const { formula, typing, insertedToken } = typed;
  return {
    formula,
    digitTyping: typing,
    operation: insertedToken
      ? { type: "inserted", token: insertedToken }
      : { type: "digits-pending", digits: typing.digits },
  };
}

function deleteToken({
  session: { puzzleState },
  digitTyping,
}: Make24PlayState): Make24Writing | null {
  const pendingDigits = getPendingMake24Digits(puzzleState, digitTyping);
  if (pendingDigits !== null) {
    return {
      formula: puzzleState,
      operation: { type: "digits-cancelled", digits: pendingDigits },
    };
  }
  const token = puzzleState.tokens[puzzleState.caret - 1];
  return token
    ? {
        formula: deleteMake24FormulaToken(puzzleState),
        operation: { type: "deleted", token },
      }
    : null;
}

function moveCaret(
  { session: { puzzleState }, digitTyping }: Make24PlayState,
  caret: number,
): Make24Writing | null {
  const formula = moveMake24FormulaCaret(puzzleState, caret);
  return formula === puzzleState && digitTyping === null
    ? null
    : { formula, operation: { type: "caret-moved" } };
}

function applyWriting(
  state: Make24PlayState,
  write: (state: Make24PlayState) => Make24Writing | null,
  operationId: number,
  operatedAt: number,
): Make24PlayState {
  const writing = state.progress === "playing" ? write(state) : null;
  if (writing === null) {
    return state;
  }
  return {
    ...applyPlaySession(
      state,
      writeMake24SessionFormula(state.session, writing.formula, operatedAt),
    ),
    digitTyping: writing.digitTyping ?? null,
    operation: { id: operationId, ...writing.operation },
  };
}

export function useMake24Play(
  difficulty: Make24Difficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: Make24PooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): Make24Play {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "make-24",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: null },
    ),
  );
  useEffect(
    () => savePlayState("make-24", playProblemId, play),
    [playProblemId, play],
  );
  const {
    session,
    progress,
    problemIdentity,
    workload,
    digitTyping,
    operation,
  } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(operation));

  const write = useCallback(
    (createWriting: (state: Make24PlayState) => Make24Writing | null) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyWriting(current, createWriting, operationId, operatedAt),
      );
    },
    [],
  );

  const insert = useCallback(
    (token: Make24FormulaToken) => write((state) => insertToken(state, token)),
    [write],
  );
  const type = useCallback(
    (digit: string) => write((state) => typeDigit(state, digit)),
    [write],
  );
  const deleteLeft = useCallback(() => write(deleteToken), [write]);
  const move = useCallback(
    (caret: number) => write((state) => moveCaret(state, caret)),
    [write],
  );

  const restart = useCallback(() => {
    setPlay((current) => {
      const session = restartMake24Session(current.session);
      return session === current.session
        ? current
        : {
            ...applyPlaySession(current, session),
            digitTyping: null,
            operation: null,
          };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMake24Session(current.session.problem, startedAt),
      ),
      digitTyping: null,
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

  const result = useMemo(() => {
    const sessionResult = getMake24SessionResult(session);
    return sessionResult ? createMake24Result(sessionResult, workload) : null;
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
    formula: session.puzzleState,
    pendingDigits: getPendingMake24Digits(session.puzzleState, digitTyping),
    evaluation: evaluateMake24Formula(session.puzzleState.tokens),
    operation,
    canRestart: canRestartMake24Session(session),
    insertToken: insert,
    typeDigit: type,
    deleteToken: deleteLeft,
    moveCaret: move,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}
