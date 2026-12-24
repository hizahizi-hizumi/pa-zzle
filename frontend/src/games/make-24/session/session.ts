import {
  assertMake24Problem,
  type Make24Problem,
} from "@/games/make-24/problem/problem";
import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import {
  emptyMake24Formula,
  type Make24Formula,
} from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import {
  isSameMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type Make24Session = GameSession<Make24Problem, Make24Formula> & {
  /** 4つの数を使い切った式で出た、24以外の値。同じ値は1つにまとめる。 */
  missedTargetValues: readonly Make24Rational[];
  restartCount: number;
};

export type Make24SessionResult = {
  expression: Make24Expression;
  elapsedMs: number;
  missedTargetCount: number;
  restartCount: number;
};

export function createMake24Session(
  problem: Make24Problem,
  startedAt: number,
): Make24Session {
  assertMake24Problem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: emptyMake24Formula,
    startedAt,
    clearedAt: null,
    missedTargetValues: [],
    restartCount: 0,
  };
}

function reachesTarget(evaluation: Make24FormulaEvaluation): boolean {
  return (
    evaluation.status === "valued" && isMake24TargetValue(evaluation.value)
  );
}

function addMissedTargetValue(
  values: readonly Make24Rational[],
  evaluation: Make24FormulaEvaluation,
): readonly Make24Rational[] {
  return evaluation.status === "valued" &&
    !values.some((value) => isSameMake24Rational(value, evaluation.value))
    ? [...values, evaluation.value]
    : values;
}

/** 4つの数を使い切った式が24なら、クリアにする。24以外なら、初めて出た値だけを残す。 */
export function writeMake24SessionFormula(
  session: Make24Session,
  formula: Make24Formula,
  writtenAt: number,
): Make24Session {
  if (session.status !== "playing" || formula === session.puzzleState) {
    return session;
  }

  const evaluation = evaluateMake24Formula(formula);
  if (reachesTarget(evaluation)) {
    return {
      ...session,
      puzzleState: formula,
      status: "cleared",
      clearedAt: writtenAt,
    };
  }
  return {
    ...session,
    puzzleState: formula,
    missedTargetValues: addMissedTargetValue(
      session.missedTargetValues,
      evaluation,
    ),
  };
}

export function canRestartMake24Session(session: Make24Session): boolean {
  return session.status === "playing" && session.puzzleState.tokens.length > 0;
}

export function restartMake24Session(session: Make24Session): Make24Session {
  return canRestartMake24Session(session)
    ? {
        ...session,
        puzzleState: emptyMake24Formula,
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function getMake24SessionResult(
  session: Make24Session,
): Make24SessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  const evaluation = evaluateMake24Formula(session.puzzleState);
  if (elapsedMs === null || evaluation.status !== "valued") {
    return null;
  }

  return {
    expression: evaluation.expression,
    elapsedMs,
    missedTargetCount: session.missedTargetValues.length,
    restartCount: session.restartCount,
  };
}
