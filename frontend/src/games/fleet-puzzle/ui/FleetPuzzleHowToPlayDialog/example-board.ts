import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import {
  type FleetPuzzleMarks,
  listFleetPuzzleDiagonalCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  findFleetPuzzleRuleViolations,
  getFleetPuzzleClueState,
  listFleetPuzzleFoundShips,
} from "@/games/fleet-puzzle/puzzle/rules";
import { listFleetPuzzleConnectedShipCells } from "@/games/fleet-puzzle/puzzle/ships";
import {
  type FleetPuzzleStroke,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleFigureState,
  type FleetPuzzleHowToPlayExample,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";

export type FleetPuzzleExampleRule = "clue" | "fleet" | "straight" | "apart";

/** まだ決まりを確かめられるだけの船が無い姿は、違反ではないので `incomplete` とする。 */
export type FleetPuzzleExampleVerdict = "allowed" | "disallowed" | "incomplete";

export type FleetPuzzleExampleViolation =
  | "over-clue"
  | "overlong"
  | "surplus"
  | "bent"
  | "touching";

const rulesByViolation = {
  "over-clue": "clue",
  overlong: "fleet",
  surplus: "fleet",
  bent: "straight",
  touching: "apart",
} as const satisfies Record<
  FleetPuzzleExampleViolation,
  FleetPuzzleExampleRule
>;

/** 斜めに接していても、縦横にもつながっていれば、くっついた2隻ではなく曲がった1隻と読む。 */
function isBentPair(
  size: number,
  marks: FleetPuzzleMarks,
  [left, right]: readonly [number, number],
): boolean {
  return (
    listFleetPuzzleDiagonalCells(size, left).includes(right) &&
    listFleetPuzzleConnectedShipCells(size, marks, left).includes(right)
  );
}

export function listFleetPuzzleExampleViolations({
  board,
  marks,
}: FleetPuzzleFigureState): FleetPuzzleExampleViolation[] {
  const { touchingPairs, overfilledLines, overlongRuns, surplusShips } =
    findFleetPuzzleRuleViolations(board, marks);
  const bentPairs = touchingPairs.filter((pair) =>
    isBentPair(board.size, marks, pair),
  );
  const found = {
    bent: bentPairs.length > 0,
    touching: bentPairs.length < touchingPairs.length,
    overlong: overlongRuns.length > 0,
    surplus: surplusShips.length > 0,
    "over-clue": overfilledLines.length > 0,
  } satisfies Record<FleetPuzzleExampleViolation, boolean>;
  return (Object.keys(found) as FleetPuzzleExampleViolation[]).filter(
    (violation) => found[violation],
  );
}

function listShipSizes({ board, marks }: FleetPuzzleFigureState): number[] {
  const starts = new Set(
    marks.flatMap((mark, cellIndex) =>
      mark === "ship"
        ? [listFleetPuzzleConnectedShipCells(board.size, marks, cellIndex)[0]]
        : [],
    ),
  );
  return [...starts].map(
    (start) =>
      listFleetPuzzleConnectedShipCells(board.size, marks, start ?? 0).length,
  );
}

function isRuleShown(
  state: FleetPuzzleFigureState,
  rule: FleetPuzzleExampleRule,
): boolean {
  const { board, marks } = state;
  switch (rule) {
    case "clue":
      return listFleetPuzzleLines(board.size).every(
        (line) => getFleetPuzzleClueState(board, marks, line) === "exact",
      );
    case "fleet":
      return countFleetPuzzleFleet(board, marks).every(
        ({ requiredCount, foundCount }) => requiredCount === foundCount,
      );
    case "straight":
      return listShipSizes(state).some((size) => size >= 2);
    case "apart":
      return listShipSizes(state).length >= 2;
  }
}

export function judgeFleetPuzzleExample(
  state: FleetPuzzleFigureState,
  rule: FleetPuzzleExampleRule,
): FleetPuzzleExampleVerdict {
  const broken = listFleetPuzzleExampleViolations(state).some(
    (violation) => rulesByViolation[violation] === rule,
  );
  if (broken) {
    return "disallowed";
  }
  return isRuleShown(state, rule) ? "allowed" : "incomplete";
}

/** 例が教えるルールとは別のルールの違反。数字を見せない例では、数字の違反を言わない。 */
export function findFleetPuzzleExampleOtherViolation(
  state: FleetPuzzleFigureState,
  {
    rule,
    clueBandShown,
  }: { rule?: FleetPuzzleExampleRule; clueBandShown: boolean },
): FleetPuzzleExampleViolation | null {
  return (
    listFleetPuzzleExampleViolations(state).find(
      (violation) =>
        rulesByViolation[violation] !== rule &&
        (clueBandShown || violation !== "over-clue"),
    ) ?? null
  );
}

export function hasFleetPuzzleExampleFoundShip({
  board,
  marks,
}: FleetPuzzleFigureState): boolean {
  return listFleetPuzzleFoundShips(board, marks).length > 0;
}

export function toFleetPuzzleTrace(
  cellIndices: readonly number[],
): FleetPuzzleStroke {
  return { cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
}

function hasSameMarks(left: FleetPuzzleMarks, right: FleetPuzzleMarks) {
  return left.every((mark, cellIndex) => mark === right[cellIndex]);
}

export function differsFromInitialFleetPuzzleExample(
  example: FleetPuzzleHowToPlayExample,
  marks: FleetPuzzleMarks,
): boolean {
  return !hasSameMarks(parseFleetPuzzleFigure(example).marks, marks);
}

function findNextPress(
  initial: FleetPuzzleMarks,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): number | null {
  const kept = marks.every(
    (mark, cellIndex) =>
      mark === initial[cellIndex] ||
      (cellIndices.includes(cellIndex) && mark === "ship"),
  );
  return kept
    ? (cellIndices.find((cellIndex) => marks[cellIndex] === null) ?? null)
    : null;
}

export type FleetPuzzleExampleHint = NonNullable<
  FleetPuzzleHowToPlayExample["move"]
>;

/** 次に押す所か、まだなぞっていない間のなぞる所。弾かれた手は、盤面が変わるまで示さない。 */
export function findFleetPuzzleExampleHint(
  example: FleetPuzzleHowToPlayExample,
  marks: FleetPuzzleMarks,
  operation: FleetPuzzleOperation | null,
): FleetPuzzleExampleHint | null {
  const { move } = example;
  if (move === undefined || operation?.type === "line-rejected") {
    return null;
  }
  const { board, marks: initial } = parseFleetPuzzleFigure(example);
  switch (move.type) {
    case "press": {
      const next = findNextPress(initial, marks, move.cellIndices);
      return next === null ? null : { type: "press", cellIndices: [next] };
    }
    case "trace": {
      const stroke = toFleetPuzzleTrace(move.cellIndices);
      const goal = paintFleetPuzzleStroke(board, initial, stroke);
      const reaches = hasSameMarks(
        paintFleetPuzzleStroke(board, marks, stroke),
        goal,
      );
      return reaches && !hasSameMarks(marks, goal) ? move : null;
    }
    case "press-line":
      return hasSameMarks(initial, marks) ? move : null;
  }
}
