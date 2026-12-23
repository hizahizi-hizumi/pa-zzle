import {
  applyLoopPuzzleBasicReading,
  CROSS,
  countAllMarks,
  decideEdges,
  inspectClosedLoops,
  LINE,
  type LoopPuzzleReadingFindings,
  type LoopPuzzleReadingMarks,
  listUnitsAround,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import { readLoopPuzzleCorners } from "@/games/loop-puzzle/problem/generation/corner-reading";
import {
  findLoopPuzzleLookahead,
  type LoopPuzzleLookaheadReading,
  readLoopPuzzleLookaheads,
} from "@/games/loop-puzzle/problem/generation/lookahead-reading";
import {
  readLoopPuzzleEarlyLoops,
  readLoopPuzzleLinkedCells,
  SMALL_LOOP_PATH_LENGTH,
} from "@/games/loop-puzzle/problem/generation/loop-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import {
  readLoopPuzzleConnectedSides,
  readLoopPuzzleSides,
} from "@/games/loop-puzzle/problem/generation/side-reading";
import { hasLoopPuzzleSolution } from "@/games/loop-puzzle/problem/generation/solution-search";

/**
 * 基本の読み（数字と点）で止まったときに使う読み。
 * - `small-loop`: 1マスを囲むだけの輪を閉じない。
 * - `corner`: 角の定石。
 * - `loop`: 離れた線の両端をつないで輪を早く閉じない。
 * - `corner-chain`: 角の定石を、斜めに続く数字をいくつでもたどって使う。
 * - `side` / `clue-side`: 内と外の読み。`clue-side` は数字のマスの隣どうしの関係も使う。
 * - `connected-side`: 内側どうしと外側どうしが必ずつながることまで使う、内と外の読み。
 */
export type LoopPuzzleReadingKind =
  | "small-loop"
  | "corner"
  | "loop"
  | "corner-chain"
  | "side"
  | "clue-side"
  | "connected-side";

/** どのレベルでも知っているとみなす読み。 */
export const smallLoopReadings = ["small-loop"] as const;

/** 難易度の分類が要ると数える読み。浅い順に並べる。 */
export const patternReadings = ["small-loop", "corner", "loop"] as const;

/** 知っていると早くなる読みまで足したもの。 */
export const expertReadings = [
  ...patternReadings,
  "corner-chain",
  "side",
  "clue-side",
  "connected-side",
] as const satisfies readonly LoopPuzzleReadingKind[];

/** 先読みで基本の読みを進める回数の上限。人の能力ではなく、調べる範囲の上限。 */
export const LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH = 12;

/**
 * 使ってよい読み。
 * - `lookaheadDepth`: 先読みの深さの上限。0 なら先読みをしない。
 * - `lookaheadReading`: 仮に決めた後の読み。
 */
export type LoopPuzzleReadingSkill = {
  readings: readonly LoopPuzzleReadingKind[];
  lookaheadDepth: number;
  lookaheadReading?: LoopPuzzleLookaheadReading;
};

/**
 * 基本の読みで止まった所（手詰まり）で、次の読みを盤面全体へ当てた記録。
 * - `depth`: 先読みの深さ。ほかの読みでは 0。
 * - `reach`: 輪の読みでは、たどった線の長さの最大。先読みでは、行き詰まるまでに頭の中で決まる辺の数の最小。
 * - `decidedCount`: 決まった辺の数。
 * - `refutationCount`: 効いた仮置きの数。先読みのほかでは 0。
 * - `undecidedCount`: 手詰まりの時点で未定の辺の数。
 */
export type LoopPuzzleStall = {
  kind: LoopPuzzleReadingKind | "lookahead";
  depth: number;
  reach: number;
  decidedCount: number;
  refutationCount: number;
  undecidedCount: number;
};

/** `marks` は、`solved` では答えの線がすべて入り、`stuck` では止まった所の盤面。 */
export type LoopPuzzleHumanSolveResult = {
  status: "solved" | "stuck" | "contradiction";
  marks: LoopPuzzleReadingMarks;
};

type StallFindings = LoopPuzzleReadingFindings &
  Pick<LoopPuzzleStall, "kind" | "depth" | "reach" | "refutationCount">;

type ReadingStep =
  | { status: "found"; findings: StallFindings }
  | { status: "solved"; closingEdge: number }
  | { status: "nothing" | "contradiction" };

function readWith(
  board: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  kind: LoopPuzzleReadingKind,
): ReadingStep {
  let findings: LoopPuzzleReadingFindings | null;
  let reach = 0;
  switch (kind) {
    case "small-loop":
    case "loop": {
      const loops = readLoopPuzzleEarlyLoops(
        board,
        marks,
        kind === "small-loop" ? SMALL_LOOP_PATH_LENGTH : undefined,
      );
      if (loops.status === "solved") {
        return loops;
      }
      findings = {
        lines: [],
        crosses:
          kind === "small-loop"
            ? [...loops.crosses, ...readLoopPuzzleLinkedCells(board, marks)]
            : loops.crosses,
      };
      reach = loops.longestPathLength;
      break;
    }
    case "corner":
      findings = readLoopPuzzleCorners(board, marks, "neighbor");
      break;
    case "corner-chain":
      findings = readLoopPuzzleCorners(board, marks, "chain");
      break;
    case "side":
      findings = readLoopPuzzleSides(board, marks, false);
      break;
    case "clue-side":
      findings = readLoopPuzzleSides(board, marks, true);
      break;
    case "connected-side":
      findings = readLoopPuzzleConnectedSides(board, marks);
      break;
  }
  if (findings === null) {
    return { status: "contradiction" };
  }
  const found =
    findings.lines.some((edge) => marks[edge] !== LINE) ||
    findings.crosses.some((edge) => marks[edge] !== CROSS);
  return found
    ? {
        status: "found",
        findings: { ...findings, kind, depth: 0, reach, refutationCount: 0 },
      }
    : { status: "nothing" };
}

/**
 * 読むモデル。基本の読みを使い切って止まるたびに、`readings` の順で最初に効く読みを盤面全体へ同時に当て、
 * どれも効かなければ `lookAhead` の先読みを当てる。
 */
function solveByReading(
  board: LoopPuzzleReadingBoard,
  { readings }: LoopPuzzleReadingSkill,
  lookAhead: (marks: LoopPuzzleReadingMarks) => StallFindings | null,
  {
    initialMarks,
    onStall,
    onBasicRounds,
  }: {
    initialMarks?: LoopPuzzleReadingMarks;
    onStall?: (stall: LoopPuzzleStall) => void;
    onBasicRounds?: (rounds: number) => void;
  } = {},
): LoopPuzzleHumanSolveResult & { closingEdge: number | null } {
  const marks: LoopPuzzleReadingMarks =
    initialMarks?.slice() ?? new Uint8Array(board.grid.edgeCount);
  let units: readonly number[] | undefined;

  function finish(
    status: LoopPuzzleHumanSolveResult["status"],
    closingEdge: number | null = null,
  ) {
    return { status, marks, closingEdge };
  }

  function readStall(): ReadingStep {
    for (const kind of readings) {
      const step = readWith(board, marks, kind);
      if (step.status !== "nothing") {
        return step;
      }
    }
    const findings = lookAhead(marks);
    return findings ? { status: "found", findings } : { status: "nothing" };
  }

  while (true) {
    const basic = applyLoopPuzzleBasicReading(board, marks, units);
    onBasicRounds?.(basic.rounds);
    if (basic.status !== "settled") {
      return finish(basic.status);
    }
    const undecidedCount = countAllMarks(marks, UNDECIDED);
    if (undecidedCount === 0) {
      return finish("stuck");
    }
    const step = readStall();
    if (step.status === "solved") {
      return finish("solved", step.closingEdge);
    }
    if (step.status !== "found") {
      return finish(step.status === "nothing" ? "stuck" : step.status);
    }
    const { kind, depth, reach, refutationCount } = step.findings;
    const decided = decideEdges(marks, step.findings);
    if (decided === null) {
      return finish("contradiction");
    }
    onStall?.({
      kind,
      depth,
      reach,
      decidedCount: decided.length,
      refutationCount,
      undecidedCount,
    });
    const loops = inspectClosedLoops(
      board,
      marks,
      decided.filter((edge) => marks[edge] === LINE),
    );
    if (loops !== "open") {
      return finish(loops);
    }
    units = listUnitsAround(board, decided);
  }
}

/** どこまで決まるかだけを知りたいときの、行き詰まる仮置きを見つけ次第1つずつ当てる先読み。 */
function createSingleLookahead(
  board: LoopPuzzleReadingBoard,
  { lookaheadDepth, lookaheadReading = "basic" }: LoopPuzzleReadingSkill,
): (marks: LoopPuzzleReadingMarks) => StallFindings | null {
  return function lookAhead(marks) {
    const findings =
      lookaheadDepth === 0
        ? null
        : findLoopPuzzleLookahead(
            board,
            marks,
            lookaheadDepth,
            lookaheadReading,
          );
    return (
      findings && {
        ...findings,
        kind: "lookahead",
        depth: lookaheadDepth,
        reach: 0,
        refutationCount: 1,
      }
    );
  };
}

/** `initialMarks`（省けば何も決まっていない盤面）から、`skill` の読みだけで進められる所まで進める。どこまで決まるかは、読みを当てる順に依らない。 */
export function closeLoopPuzzleReading(
  board: LoopPuzzleReadingBoard,
  skill: LoopPuzzleReadingSkill,
  initialMarks?: LoopPuzzleReadingMarks,
): LoopPuzzleHumanSolveResult {
  const { status, marks, closingEdge } = solveByReading(
    board,
    skill,
    createSingleLookahead(board, skill),
    { initialMarks },
  );
  if (closingEdge !== null) {
    marks[closingEdge] = LINE;
  }
  return { status, marks };
}

/**
 * `skill` の読みで解け、答えがそれ1つのときの答えの盤面。そうでなければ `null`。
 * 読みはどれも正しい推論なので、解ければ答えはほかに無い。ただし、輪をつないで完成した所だけは、つながない側を探して確かめる。
 */
export function solveUniqueLoopPuzzle(
  board: LoopPuzzleReadingBoard,
  skill: LoopPuzzleReadingSkill,
): LoopPuzzleReadingMarks | null {
  const { status, marks, closingEdge } = solveByReading(
    board,
    skill,
    createSingleLookahead(board, skill),
  );
  if (status !== "solved") {
    return null;
  }
  if (closingEdge !== null) {
    const unclosed = marks.slice();
    unclosed[closingEdge] = CROSS;
    if (hasLoopPuzzleSolution(board, unclosed)) {
      return null;
    }
    marks[closingEdge] = LINE;
  }
  return marks;
}

/** `basicRoundCount` は、基本の読みを当てた回数の合計。 */
export type LoopPuzzleHumanSolveTrace = LoopPuzzleHumanSolveResult & {
  stalls: LoopPuzzleStall[];
  basicRoundCount: number;
};

/** 浅い読みから使って解き、手詰まりごとの記録を残す。先読みは、行き詰まる仮置きのうち `lookaheadDepths` のもの（省けば最も浅い深さのもの）を全部当てる。 */
export function traceLoopPuzzleHumanSolve(
  board: LoopPuzzleReadingBoard,
  skill: LoopPuzzleReadingSkill,
  lookaheadDepths: "shallowest" | "all" = "shallowest",
): LoopPuzzleHumanSolveTrace {
  const { lookaheadDepth, lookaheadReading = "basic" } = skill;
  const stalls: LoopPuzzleStall[] = [];
  let basicRoundCount = 0;
  const { status, marks, closingEdge } = solveByReading(
    board,
    skill,
    function lookAhead(current) {
      const result = readLoopPuzzleLookaheads(
        board,
        current,
        lookaheadDepth,
        lookaheadReading,
        lookaheadDepths,
      );
      return (
        result && {
          ...result,
          kind: "lookahead",
          reach: result.fewestDecidedCount,
        }
      );
    },
    {
      onStall(stall) {
        stalls.push(stall);
      },
      onBasicRounds(rounds) {
        basicRoundCount += rounds;
      },
    },
  );
  if (closingEdge !== null) {
    marks[closingEdge] = LINE;
  }
  return { status, marks, stalls, basicRoundCount };
}
