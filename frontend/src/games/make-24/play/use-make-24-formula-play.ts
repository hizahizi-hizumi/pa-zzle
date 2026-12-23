import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  getPendingMake24Digits,
  type Make24DigitTyping,
  typeMake24Digit,
} from "@/games/make-24/play/digit-typing";
import {
  deserializeMake24Session,
  serializeMake24Session,
} from "@/games/make-24/play/make-24-play-state";
import {
  createMake24Result,
  type Make24Result,
  selectMake24PlayProblem,
} from "@/games/make-24/play/use-make-24-play";
import type {
  Make24ProblemIdentity,
  Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import type { Make24PooledProblem } from "@/games/make-24/problem/problem-pool";
import {
  deleteMake24FormulaToken,
  emptyMake24Formula,
  insertMake24FormulaToken,
  type Make24Formula,
  type Make24FormulaToken,
  moveMake24FormulaCaret,
} from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  listMake24FormulaCombinations,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";
import {
  combineMake24SessionCards,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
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
import {
  getNextOperationId,
  type SoundOperation,
} from "@/games/play-sound-effects";
import {
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { isRecordObject } from "@/lib/type-guards";

export type Make24FormulaPlay = GamePlay<
  Make24Difficulty,
  Make24ProblemIdentity,
  Make24Session,
  Make24Result
> &
  RestartableGamePlay & {
    formula: Make24Formula;
    pendingDigits: string | null;
    evaluation: Make24FormulaEvaluation;
    refusal: SoundOperation | null;
    insertToken: (token: Make24FormulaToken) => void;
    typeDigit: (digit: string) => void;
    deleteToken: () => void;
    moveCaret: (caret: number) => void;
  };

type Make24FormulaPlayState = {
  problemIdentity: Make24ProblemIdentity;
  workload: Make24SolveWorkload;
  session: Make24Session;
  progress: GameProgress;
  formula: Make24Formula;
  digitTyping: Make24DigitTyping | null;
  refusal: SoundOperation | null;
};

const unwrittenFormula = {
  formula: emptyMake24Formula,
  digitTyping: null,
  refusal: null,
} as const satisfies Partial<Make24FormulaPlayState>;

// 式を持たない保存は、同じゲームの別の操作の作りで遊んだ途中なので読み戻さない。
const formulaPlayStateCodec: PlayStateCodec<Make24FormulaPlayState> = {
  serialize: (state) => ({
    ...state,
    session: serializeMake24Session(state.session),
  }),
  deserialize(value) {
    if (!isRecordObject(value) || !isRecordObject(value.formula)) {
      return null;
    }
    const session = deserializeMake24Session(value.session);
    return session && ({ ...value, session } as Make24FormulaPlayState);
  },
};

function createPlayState(
  { problem, identity, workload }: Make24PooledProblem,
  startedAt: number,
): Make24FormulaPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createMake24Session(problem, startedAt),
    progress: "playing",
    ...unwrittenFormula,
  };
}

function applyFormula(
  state: Make24FormulaPlayState,
  formula: Make24Formula,
  digitTyping: Make24DigitTyping | null,
  operatedAt: number,
): Make24FormulaPlayState {
  const evaluation = evaluateMake24Formula(formula.tokens);
  const session =
    evaluation.status === "valued" && isMake24TargetValue(evaluation.value)
      ? listMake24FormulaCombinations(evaluation.tree).reduce(
          (current, combination) =>
            combineMake24SessionCards(current, combination, operatedAt).session,
          state.session,
        )
      : state.session;
  return { ...applyPlaySession(state, session), formula, digitTyping };
}

export function useMake24FormulaPlay(
  difficulty: Make24Difficulty,
  initialProblem: Make24PooledProblem,
  playProblemId?: ProblemId,
): Make24FormulaPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "make-24",
      playProblemId,
      () => createPlayState(initialProblem, Date.now()),
      {
        codec: formulaPlayStateCodec,
        createHistoryEntry: ({ puzzleState }) => puzzleState,
      },
    ),
  );
  useEffect(
    () => savePlayState("make-24", playProblemId, play, formulaPlayStateCodec),
    [playProblemId, play],
  );
  const {
    session,
    progress,
    problemIdentity,
    workload,
    formula,
    digitTyping,
    refusal,
  } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextRefusalId = useRef(getNextOperationId(refusal));

  const insertToken = useCallback((token: Make24FormulaToken) => {
    const operatedAt = Date.now();
    const refusalId = nextRefusalId.current++;
    setPlay((current) => {
      if (current.progress !== "playing") {
        return current;
      }
      const insertion = insertMake24FormulaToken(current.formula, token);
      return insertion.status === "refused"
        ? { ...current, digitTyping: null, refusal: { id: refusalId } }
        : applyFormula(current, insertion.formula, null, operatedAt);
    });
  }, []);

  const typeDigit = useCallback((digit: string) => {
    const operatedAt = Date.now();
    const refusalId = nextRefusalId.current++;
    setPlay((current) => {
      if (current.progress !== "playing") {
        return current;
      }
      const typed = typeMake24Digit(
        current.session.problem.numbers,
        current.formula,
        current.digitTyping,
        digit,
      );
      return typed.status === "refused"
        ? { ...current, refusal: { id: refusalId } }
        : applyFormula(current, typed.formula, typed.typing, operatedAt);
    });
  }, []);

  const deleteToken = useCallback(() => {
    const operatedAt = Date.now();
    setPlay((current) => {
      if (current.progress !== "playing") {
        return current;
      }
      return getPendingMake24Digits(current.formula, current.digitTyping) !==
        null
        ? { ...current, digitTyping: null }
        : applyFormula(
            current,
            deleteMake24FormulaToken(current.formula),
            null,
            operatedAt,
          );
    });
  }, []);

  const moveCaret = useCallback((caret: number) => {
    setPlay((current) => {
      const moved = moveMake24FormulaCaret(current.formula, caret);
      return current.progress === "playing" &&
        (moved !== current.formula || current.digitTyping !== null)
        ? { ...current, formula: moved, digitTyping: null }
        : current;
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      current.progress === "playing"
        ? { ...current, ...unwrittenFormula }
        : current,
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMake24Session(current.session.problem, startedAt),
      ),
      ...unwrittenFormula,
    }));
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectMake24PlayProblem(difficulty, createProblemId(problemIdentity)),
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
    formula,
    pendingDigits: getPendingMake24Digits(formula, digitTyping),
    evaluation: evaluateMake24Formula(formula.tokens),
    refusal,
    canRestart: progress === "playing" && formula.tokens.length > 0,
    insertToken,
    typeDigit,
    deleteToken,
    moveCaret,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}
