import {
  assertMake24Problem,
  type Make24Problem,
} from "@/games/make-24/problem/problem";
import {
  createMake24Cards,
  listRemainingMake24Cards,
  MAKE_24_CARD_COUNT,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
  type Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type Make24Session = GameSession<Make24Problem, Make24Cards> & {
  history: readonly Make24Cards[];
  combinationCount: number;
  undoCount: number;
  restartCount: number;
};

/** 4枚を1枚にする手の数。戻した手の数は、`combinationCount` からこれを引いて求まる。 */
export const MAKE_24_COMBINATION_COUNT_TO_CLEAR = MAKE_24_CARD_COUNT - 1;

export type Make24SessionResult = {
  expression: Make24Expression;
  elapsedMs: number;
  combinationCount: number;
  undoCount: number;
  restartCount: number;
};

export type Make24SessionCombination = {
  session: Make24Session;
  outcome: Make24CombinationResult["status"];
};

export function createMake24Session(
  problem: Make24Problem,
  startedAt: number,
): Make24Session {
  assertMake24Problem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createMake24Cards(problem.numbers),
    startedAt,
    clearedAt: null,
    history: [],
    combinationCount: 0,
    undoCount: 0,
    restartCount: 0,
  };
}

export function combineMake24SessionCards(
  session: Make24Session,
  combination: Make24Combination,
  operatedAt: number,
): Make24SessionCombination {
  if (session.status !== "playing") {
    return { session, outcome: "ignored" };
  }

  const result = combineMake24Cards(session.puzzleState, combination);
  if (result.status !== "combined") {
    return { session, outcome: result.status };
  }

  const next: Make24Session = {
    ...session,
    puzzleState: result.cards,
    history: [...session.history, session.puzzleState],
    combinationCount: session.combinationCount + 1,
  };
  return {
    session: isMake24Solved(result.cards)
      ? { ...next, status: "cleared", clearedAt: operatedAt }
      : next,
    outcome: "combined",
  };
}

export function canUndoMake24Session(session: Make24Session): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoMake24Session(session: Make24Session): Make24Session {
  const previous = session.history.at(-1);
  if (!canUndoMake24Session(session) || previous === undefined) {
    return session;
  }

  return {
    ...session,
    puzzleState: previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function canRestartMake24Session(session: Make24Session): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function restartMake24Session(session: Make24Session): Make24Session {
  if (!canRestartMake24Session(session)) {
    return session;
  }

  return {
    ...session,
    puzzleState: createMake24Cards(session.problem.numbers),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

export function getMake24SessionResult(
  session: Make24Session,
): Make24SessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  const [lastCard] = listRemainingMake24Cards(session.puzzleState);
  if (elapsedMs === null || lastCard === undefined) {
    return null;
  }

  return {
    expression: lastCard.expression,
    elapsedMs,
    combinationCount: session.combinationCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  };
}
