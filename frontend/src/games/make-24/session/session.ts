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
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type Make24Session = GameSession<Make24Problem, Make24Formula> & {
  missedTargetCount: number;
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
    missedTargetCount: 0,
    restartCount: 0,
  };
}

function reachesTarget(evaluation: Make24FormulaEvaluation): boolean {
  return (
    evaluation.status === "valued" && isMake24TargetValue(evaluation.value)
  );
}

function missesTarget(evaluation: Make24FormulaEvaluation): boolean {
  return (
    evaluation.status === "division-by-zero" ||
    (evaluation.status === "valued" && !reachesTarget(evaluation))
  );
}

/** 4つの数を使い切った式が24なら、クリアにする。24以外に変わったときは回数を数え、24以外のまま直している間は数え足さない。 */
export function writeMake24SessionFormula(
  session: Make24Session,
  formula: Make24Formula,
  writtenAt: number,
): Make24Session {
  if (session.status !== "playing" || formula === session.puzzleState) {
    return session;
  }

  const evaluation = evaluateMake24Formula(formula.tokens);
  if (reachesTarget(evaluation)) {
    return {
      ...session,
      puzzleState: formula,
      status: "cleared",
      clearedAt: writtenAt,
    };
  }
  const startsMissing =
    missesTarget(evaluation) &&
    !missesTarget(evaluateMake24Formula(session.puzzleState.tokens));
  return {
    ...session,
    puzzleState: formula,
    missedTargetCount: session.missedTargetCount + (startsMissing ? 1 : 0),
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
  const evaluation = evaluateMake24Formula(session.puzzleState.tokens);
  if (elapsedMs === null || evaluation.status !== "valued") {
    return null;
  }

  return {
    expression: evaluation.expression,
    elapsedMs,
    missedTargetCount: session.missedTargetCount,
    restartCount: session.restartCount,
  };
}
