import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

export const UNDECIDED = 0;
export const LINE = 1;
export const CROSS = 2;

/** 辺の番号の順に並べた、読みの途中の辺（`UNDECIDED`・`LINE`・`CROSS`）。 */
export type LoopPuzzleReadingMarks = Uint8Array;

/** 新しく決まる辺。同じ辺が両方に入ったら行き詰まり。 */
export type LoopPuzzleReadingFindings = {
  lines: readonly number[];
  crosses: readonly number[];
};

export function countMarks(
  marks: LoopPuzzleReadingMarks,
  edges: readonly number[],
  target: number,
): number {
  let count = 0;
  for (const edge of edges) {
    if (marks[edge] === target) {
      count += 1;
    }
  }
  return count;
}

export function countAllMarks(
  marks: LoopPuzzleReadingMarks,
  target: number,
): number {
  let count = 0;
  for (const mark of marks) {
    if (mark === target) {
      count += 1;
    }
  }
  return count;
}

export function areLoopPuzzleReadingCluesMatched(
  { grid, clues }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
): boolean {
  return clues.every(
    (clue, cell) =>
      clue < 0 || countMarks(marks, grid.units[cell]!, LINE) === clue,
  );
}

/** `edge` の線の一方の端から、ほかの線だけを通って、もう一方の端へ着けるか。 */
function closesLoop(
  { grid }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  edge: number,
): boolean {
  const [start, end] = grid.dotsByEdge[edge]!;
  const passed = new Set([edge]);
  const pending = [end];
  for (let dot = pending.pop(); dot !== undefined; dot = pending.pop()) {
    if (dot === start) {
      return true;
    }
    for (const next of grid.edgesByDot[dot]!) {
      if (marks[next] === LINE && !passed.has(next)) {
        passed.add(next);
        const [from, to] = grid.dotsByEdge[next]!;
        pending.push(from === dot ? to : from);
      }
    }
  }
  return false;
}

/** `edge` を通る線が枝分かれせずに輪になり、ほかに線が無いか。 */
function isOnlyLoop(
  { grid }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  edge: number,
): boolean {
  const passed = new Set([edge]);
  for (const line of passed) {
    for (const dot of grid.dotsByEdge[line]!) {
      const lines = grid.edgesByDot[dot]!.filter(
        (candidate) => marks[candidate] === LINE,
      );
      if (lines.length !== 2) {
        return false;
      }
      for (const next of lines) {
        passed.add(next);
      }
    }
  }
  return passed.size === countAllMarks(marks, LINE);
}

/**
 * `newLines` の線で輪が閉じたかを見る。全部の線が1つの輪で数字も合えば `solved`、ほかの輪が閉じれば `contradiction`。
 * 枝のある輪も、枝分かれに気づくのを待たずに `contradiction` にする。待つと、決まった辺が多いほど気づくのが遅れることがある。
 */
export function inspectClosedLoops(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  newLines: readonly number[],
): "open" | "solved" | "contradiction" {
  for (const edge of newLines) {
    if (closesLoop(board, marks, edge)) {
      return isOnlyLoop(board, marks, edge) &&
        areLoopPuzzleReadingCluesMatched(board, marks)
        ? "solved"
        : "contradiction";
    }
  }
  return "open";
}

/**
 * `rounds` は、盤面全体へ同時に当てた回数。行き詰まり・完成では、それが見えた回。
 * `newlyDecidedCount` は、その間に決まった辺の数。
 */
export type LoopPuzzleBasicReadingResult = {
  status: "settled" | "solved" | "contradiction";
  rounds: number;
  newlyDecidedCount: number;
};

/** まとまりの、まだ決まっていない辺の全部について言えること。 */
type UnitFinding = "nothing" | "lines" | "crosses" | "contradiction";

function readClue(
  clue: number,
  lineCount: number,
  undecidedCount: number,
): UnitFinding {
  if (lineCount > clue || lineCount + undecidedCount < clue) {
    return "contradiction";
  }
  if (undecidedCount === 0) {
    return "nothing";
  }
  if (lineCount === clue) {
    return "crosses";
  }
  return lineCount + undecidedCount === clue ? "lines" : "nothing";
}

function readDot(lineCount: number, undecidedCount: number): UnitFinding {
  if (lineCount > 2 || (lineCount === 1 && undecidedCount === 0)) {
    return "contradiction";
  }
  if (undecidedCount === 0) {
    return "nothing";
  }
  if (lineCount === 2) {
    return "crosses";
  }
  if (undecidedCount > 1) {
    return "nothing";
  }
  return lineCount === 1 ? "lines" : "crosses";
}

function listAllUnits({ grid }: LoopPuzzleReadingBoard): number[] {
  return grid.units.map((_, unit) => unit);
}

/**
 * 基本の読み（数字と点）を、決まる辺が無くなるか `maximumRounds` 回まで `marks` に当てる。
 * 数字は、足りたら残りの辺を ×、残りの辺を全部使ってちょうどなら全部を線にする。点を通る線は0本か2本にする。
 * 読むまとまりは `units` から始め、続きは前の回に決まった辺のまわりだけにする。
 */
export function applyLoopPuzzleBasicReading(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  units: readonly number[] = listAllUnits(board),
  maximumRounds: number = Number.POSITIVE_INFINITY,
): LoopPuzzleBasicReadingResult {
  const { grid, clues } = board;
  let readUnits = units;
  let rounds = 0;
  let newlyDecidedCount = 0;

  function finish(
    status: LoopPuzzleBasicReadingResult["status"],
  ): LoopPuzzleBasicReadingResult {
    return { status, rounds, newlyDecidedCount };
  }

  while (readUnits.length > 0 && rounds < maximumRounds) {
    rounds += 1;
    const lines: number[] = [];
    const crosses: number[] = [];
    for (const unit of readUnits) {
      const edges = grid.units[unit]!;
      const lineCount = countMarks(marks, edges, LINE);
      const undecidedCount = countMarks(marks, edges, UNDECIDED);
      const clue = unit < grid.cellCount ? clues[unit]! : null;
      if (clue === -1) {
        continue;
      }
      const finding =
        clue === null
          ? readDot(lineCount, undecidedCount)
          : readClue(clue, lineCount, undecidedCount);
      if (finding === "contradiction") {
        return finish("contradiction");
      }
      if (finding === "nothing") {
        continue;
      }
      const target = finding === "lines" ? lines : crosses;
      for (const edge of edges) {
        if (marks[edge] === UNDECIDED) {
          target.push(edge);
        }
      }
    }

    const decided = decideEdges(marks, { lines, crosses });
    if (decided === null) {
      return finish("contradiction");
    }
    newlyDecidedCount += decided.length;
    const loops = inspectClosedLoops(
      board,
      marks,
      decided.filter((edge) => marks[edge] === LINE),
    );
    if (loops !== "open") {
      return finish(loops);
    }
    readUnits = listUnitsAround(board, decided);
  }
  return finish("settled");
}

/** 見つけた辺を `marks` に書き、新しく決まった辺を返す。線と × がぶつかったら、何も書かずに `null`。 */
export function decideEdges(
  marks: LoopPuzzleReadingMarks,
  { lines, crosses }: LoopPuzzleReadingFindings,
): number[] | null {
  if (
    lines.some((edge) => marks[edge] === CROSS || crosses.includes(edge)) ||
    crosses.some((edge) => marks[edge] === LINE)
  ) {
    return null;
  }
  const decided: number[] = [];
  for (const [edges, mark] of [
    [lines, LINE],
    [crosses, CROSS],
  ] as const) {
    for (const edge of edges) {
      if (marks[edge] === UNDECIDED) {
        marks[edge] = mark;
        decided.push(edge);
      }
    }
  }
  return decided;
}

export function listUnitsAround(
  { grid }: LoopPuzzleReadingBoard,
  edges: readonly number[],
): number[] {
  return [...new Set(edges.flatMap((edge) => grid.unitsByEdge[edge]!))];
}
