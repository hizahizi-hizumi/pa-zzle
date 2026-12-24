import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import {
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  hasSameFleetPuzzleMarks,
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
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleFigureState,
  type FleetPuzzleHowToPlayExample,
  parseFleetPuzzleFigure,
  selectMarkPlacements,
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
  mark: FleetPuzzlePlacedMark,
): FleetPuzzleStroke {
  return { mark, cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
}

export function differsFromInitialFleetPuzzleExample(
  example: FleetPuzzleHowToPlayExample,
  marks: FleetPuzzleMarks,
): boolean {
  return !hasSameFleetPuzzleMarks(parseFleetPuzzleFigure(example).marks, marks);
}

function findNextPress(
  initial: FleetPuzzleMarks,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): number | null {
  const kept = marks.every(
    (mark, cellIndex) =>
      mark === initial[cellIndex] || cellIndices.includes(cellIndex),
  );
  return kept
    ? (cellIndices.find(
        (cellIndex) => marks[cellIndex] === initial[cellIndex],
      ) ?? null)
    : null;
}

export type FleetPuzzleExampleHint = NonNullable<
  FleetPuzzleHowToPlayExample["move"]
>;

/** 手がかりの手を終えた姿か。1マスを押す手かなぞる手だけに使う。 */
export function isFleetPuzzleExampleMoveDone(
  { move, selectedMark = "ship", ...example }: FleetPuzzleHowToPlayExample,
  marks: FleetPuzzleMarks,
): boolean {
  if (move === undefined || move.type === "press-line") {
    return false;
  }
  const { board, marks: initial } = parseFleetPuzzleFigure(example);
  const [pressedCell = 0] = move.cellIndices;
  const stroke =
    move.type === "trace"
      ? toFleetPuzzleTrace(move.cellIndices, selectedMark)
      : createFleetPuzzlePress(
          pressedCell,
          move.secondary ? "water" : selectedMark,
        );
  return hasSameFleetPuzzleMarks(
    marks,
    paintFleetPuzzleStroke(board, initial, stroke),
  );
}

/** 次に押す所か、まだなぞっていない間のなぞる所。弾かれた手は、盤面が変わるまで示さない。 */
export function findFleetPuzzleExampleHint(
  example: FleetPuzzleHowToPlayExample,
  marks: FleetPuzzleMarks,
  operation: FleetPuzzleOperation | null,
): FleetPuzzleExampleHint | null {
  const { move, selectedMark = "ship" } = example;
  if (move === undefined || operation?.type === "line-rejected") {
    return null;
  }
  const { board, marks: initial } = parseFleetPuzzleFigure(example);
  switch (move.type) {
    case "press": {
      const next = findNextPress(initial, marks, move.cellIndices);
      return next === null ? null : { ...move, cellIndices: [next] };
    }
    case "trace": {
      const stroke = toFleetPuzzleTrace(move.cellIndices, selectedMark);
      const goal = paintFleetPuzzleStroke(board, initial, stroke);
      const reaches = hasSameFleetPuzzleMarks(
        paintFleetPuzzleStroke(board, marks, stroke),
        goal,
      );
      return reaches && !hasSameFleetPuzzleMarks(marks, goal) ? move : null;
    }
    case "press-line":
      return hasSameFleetPuzzleMarks(initial, marks) ? move : null;
  }
}

export type FleetPuzzleSelectMarkHint =
  | { type: "select"; mark: FleetPuzzlePlacedMark }
  | { type: "press"; cellIndex: number };

/** 船と海を選んで置く例で、次に押す切り替えかマス。 */
export function findFleetPuzzleSelectMarkHint(
  marks: FleetPuzzleMarks,
  selectedMark: FleetPuzzlePlacedMark,
): FleetPuzzleSelectMarkHint | null {
  const next = selectMarkPlacements.find(
    ({ cellIndex, mark }) => marks[cellIndex] !== mark,
  );
  if (next === undefined) {
    return null;
  }
  return next.mark === selectedMark
    ? { type: "press", cellIndex: next.cellIndex }
    : { type: "select", mark: next.mark };
}
