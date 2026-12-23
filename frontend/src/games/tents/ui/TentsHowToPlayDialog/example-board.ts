import type {
  TentsPlacement,
  TentsPlacements,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  getTentsLineStates,
  isTentsSolved,
  listTentsPairs,
  type TentsPair,
} from "@/games/tents/puzzle/rules";
import {
  getNextTentsPlacement,
  growTentsGrass,
  placeTentsPlacement,
} from "@/games/tents/puzzle/transitions";
import {
  createTentsBoardView,
  type TentsCellViolation,
} from "@/games/tents/session/session";
import {
  parseTentsFigure,
  type TentsExampleHint,
  type TentsExampleRule,
  type TentsFigureState,
  type TentsHowToPlayExample,
  type TentsRuleExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

/** 決まりを破っていないが、まだ張り終えていない姿は `incomplete` とする。 */
export type TentsExampleVerdict = "allowed" | "disallowed" | "incomplete";

export type TentsExampleProblem = TentsCellViolation | "over";

/** 1つの例に2つ以上起きたときは、先にあるものだけを言う。 */
const problemOrder = [
  "touching",
  "treeless",
  "same-tree",
  "over",
  "blocked",
  "unpairable",
] as const satisfies readonly TentsExampleProblem[];

const pairProblems = [
  "treeless",
  "same-tree",
  "unpairable",
] as const satisfies readonly TentsExampleProblem[];

const problemsByRule = {
  pair: pairProblems,
  "shared-tent": pairProblems,
  spacing: ["touching"],
  count: ["over"],
  "blocked-tree": ["blocked"],
} as const satisfies Record<TentsExampleRule, readonly TentsExampleProblem[]>;

export function createTentsExampleState({
  rows,
  answerRows,
}: TentsHowToPlayExample): TentsFigureState {
  return parseTentsFigure(rows, answerRows);
}

export function listTentsExamplePairs({
  board,
  placements,
}: TentsFigureState): TentsPair[] {
  return listTentsPairs(board, placements);
}

function isEveryTreePaired(state: TentsFigureState): boolean {
  const treeCount = state.board.squares.filter(
    (square) => square === "tree",
  ).length;
  return listTentsExamplePairs(state).length === treeCount;
}

function countTents(placements: TentsPlacements): number {
  return placements.filter((placement) => placement === "tent").length;
}

/** どの木も組になっているのに、テントが木より多いか。盤面はどのテントも赤くしないので、破った決まりとはしない。 */
export function hasTentsExampleSurplus(state: TentsFigureState): boolean {
  return (
    isEveryTreePaired(state) &&
    countTents(state.placements) > listTentsExamplePairs(state).length
  );
}

function areAllLinesExact({ board, placements }: TentsFigureState): boolean {
  const { rows, columns } = getTentsLineStates(board, placements);
  return [...rows, ...columns].every((state) => state === "exact");
}

/** 外の数字を出さない例は、数字が足りないので完成しない。 */
export function isTentsExampleSolved(
  { answerRows }: TentsHowToPlayExample,
  { board, placements }: TentsFigureState,
): boolean {
  return answerRows !== undefined && isTentsSolved(board, placements);
}

function listProblems(
  example: TentsHowToPlayExample,
  state: TentsFigureState,
): TentsExampleProblem[] {
  const violations = findTentsRuleViolations(state.board, state.placements);
  const occurs = {
    touching: violations.touchingTentIndices.length > 0,
    treeless: violations.treelessTentIndices.length > 0,
    "same-tree": violations.sameTreeTentIndices.length > 0,
    // 外の数字を出さない例では、数字は見えないので言わない。
    over:
      example.answerRows !== undefined &&
      violations.overfilledRows.length + violations.overfilledColumns.length >
        0,
    blocked: violations.blockedTreeIndices.length > 0,
    unpairable: violations.unpairableTreeIndices.length > 0,
  } as const satisfies Record<TentsExampleProblem, boolean>;
  return problemOrder.filter((problem) => occurs[problem]);
}

function isFinished(state: TentsFigureState, rule: TentsExampleRule): boolean {
  switch (rule) {
    case "pair":
    case "shared-tent":
      return isEveryTreePaired(state) && !hasTentsExampleSurplus(state);
    case "count":
      return areAllLinesExact(state);
    case "spacing":
      return countTents(state.placements) >= 2;
    case "blocked-tree":
      return true;
  }
}

export type TentsExampleJudgement = {
  verdict: TentsExampleVerdict;
  /** 例が教える決まりを破った所。 */
  ruleProblem: TentsExampleProblem | null;
  /** 例が教えるのとは別の決まりを破った所。 */
  otherProblem: TentsExampleProblem | null;
};

export function judgeTentsExample(
  example: TentsRuleExample,
  state: TentsFigureState,
): TentsExampleJudgement {
  const { rule } = example;
  const ruleProblems: readonly TentsExampleProblem[] = problemsByRule[rule];
  const problems = listProblems(example, state);
  const ruleProblem =
    problems.find((problem) => ruleProblems.includes(problem)) ?? null;
  return {
    verdict:
      ruleProblem !== null
        ? "disallowed"
        : isFinished(state, rule)
          ? "allowed"
          : "incomplete",
    ruleProblem,
    otherProblem:
      problems.find((problem) => !ruleProblems.includes(problem)) ?? null,
  };
}

/** `tentIndex` のテントと組になる木が、そのテントの左にあるか下にあるか。どの木も組になっていない間は `null`。 */
export function findSharedTentPartner(
  state: TentsFigureState,
  tentIndex: number,
): "left" | "below" | null {
  if (!isEveryTreePaired(state)) {
    return null;
  }
  const pair = listTentsExamplePairs(state).find(
    (candidate) => candidate.tentIndex === tentIndex,
  );
  if (pair === undefined) {
    return null;
  }
  return pair.treeIndex === tentIndex - 1 ? "left" : "below";
}

export function placeTentsExampleCell(
  state: TentsFigureState,
  cellIndex: number,
  placement: TentsPlacement,
): TentsFigureState {
  const placements = placeTentsPlacement(
    state.board,
    state.placements,
    cellIndex,
    placement,
  );
  return placements === state.placements ? state : { ...state, placements };
}

export function sweepTentsExampleGrass(
  state: TentsFigureState,
  sweptCellIndices: readonly number[],
): TentsFigureState {
  const placements = growTentsGrass(
    state.board,
    state.placements,
    sweptCellIndices,
  );
  return placements === state.placements ? state : { ...state, placements };
}

export function isSameTentsExampleState(
  left: TentsFigureState,
  right: TentsFigureState,
): boolean {
  return left.placements.every(
    (placement, cellIndex) => placement === right.placements[cellIndex],
  );
}

function playHint(
  state: TentsFigureState,
  hint: TentsExampleHint,
): TentsFigureState {
  return hint.type === "sweep"
    ? sweepTentsExampleGrass(state, hint.cellIndices)
    : placeTentsExampleCell(
        state,
        hint.cellIndex,
        getNextTentsPlacement(
          state.placements[hint.cellIndex] ?? null,
          "forward",
        ),
      );
}

/** 手がかりどおりに進めている間だけ、次に打つ手を返す。 */
export function findTentsExampleHint(
  example: TentsHowToPlayExample,
  state: TentsFigureState,
): TentsExampleHint | null {
  let expected = createTentsExampleState(example);
  for (const hint of example.hints) {
    if (isSameTentsExampleState(expected, state)) {
      return hint;
    }
    expected = playHint(expected, hint);
  }
  return null;
}

/** 盤面が `STATE_MARK_DELAY_MS` だけ待って出す赤と数字の薄さが、`next` で新しく出るか。 */
export function hasTentsExampleDelayedMarkAppeared(
  { answerRows }: TentsHowToPlayExample,
  previous: TentsFigureState,
  next: TentsFigureState,
): boolean {
  const previousView = createTentsBoardView(
    previous.board,
    previous.placements,
  );
  const nextView = createTentsBoardView(next.board, next.placements);
  const previousLines = [...previousView.rows, ...previousView.columns];
  return (
    nextView.cells.some(
      ({ violations }, cellIndex) =>
        violations.length > 0 &&
        previousView.cells[cellIndex]?.violations.length === 0,
    ) ||
    (answerRows !== undefined &&
      [...nextView.rows, ...nextView.columns].some(
        ({ state, tentCount }, line) =>
          // 0 は最初から数字どおりなので、盤面は薄くしない。
          (state === "over" || (state === "exact" && tentCount > 0)) &&
          state !== previousLines[line]?.state,
      ))
  );
}
