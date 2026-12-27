import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import {
  type NurikabeBoard,
  type NurikabeClueGrid,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  isNurikabeSolved,
  type NurikabeRuleViolations,
} from "@/games/nurikabe/puzzle/rules";
import {
  getNextNurikabeCell,
  type NurikabeCycleDirection,
  paintNurikabeCell,
} from "@/games/nurikabe/puzzle/transitions";
import {
  createNurikabeSession,
  type NurikabeSession,
} from "@/games/nurikabe/session/session";
import type { NurikabeHowToPlayExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";

type NurikabeViolationKind = keyof NurikabeRuleViolations;

export type NurikabeExampleRule =
  | "islandSize"
  | "singleClue"
  | "numberlessIsland"
  | "connectedSea"
  | "seaBlock";

export type NurikabeExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  violation: { kind: NurikabeViolationKind; ofRule: boolean } | null;
};

export type NurikabeExampleHint =
  | { kind: "press"; cell: number; direction: NurikabeCycleDirection }
  | { kind: "trace"; cells: readonly number[] };

const ruleViolationKinds = {
  islandSize: ["oversizedIslandCells", "undersizedIslandCells"],
  singleClue: ["crowdedIslandCells"],
  numberlessIsland: ["numberlessIslandCells"],
  connectedSea: ["isolatedSeaCells"],
  seaBlock: ["seaBlockCorners"],
} as const satisfies Record<
  NurikabeExampleRule,
  readonly NurikabeViolationKind[]
>;

const violationKinds = Object.values(ruleViolationKinds).flat();

export function createNurikabeExampleSession({
  rows,
}: NurikabeHowToPlayExample): NurikabeSession {
  const { clueGrid, board } = parseNurikabePosition(rows);
  return { ...createNurikabeSession(clueGrid, 0), puzzleState: board };
}

/** 例は解き終える問題ではないので、ルールを全部満たしても続けて触れるようにする。 */
export function keepNurikabeExamplePlaying(
  session: NurikabeSession,
): NurikabeSession {
  return session.status === "playing"
    ? session
    : { ...session, status: "playing", clearedAt: null };
}

export function isSameNurikabeExampleBoard(
  left: NurikabeBoard,
  right: NurikabeBoard,
): boolean {
  return left.cells.every((cell, index) => cell === right.cells[index]);
}

export function judgeNurikabeExample(
  clueGrid: NurikabeClueGrid,
  noticedBoard: NurikabeBoard,
  rule: NurikabeExampleRule,
): NurikabeExampleJudgement {
  const violations = findNurikabeRuleViolations(clueGrid, noticedBoard);
  const ownKinds: readonly NurikabeViolationKind[] = ruleViolationKinds[rule];
  const ownViolation = ownKinds.find((kind) => violations[kind].length > 0);
  const violation =
    ownViolation ?? violationKinds.find((kind) => violations[kind].length > 0);
  if (violation !== undefined) {
    return {
      verdict: "disallowed",
      violation: { kind: violation, ofRule: violation === ownViolation },
    };
  }
  // 例が教えるルールには合っていても、ほかのルールに合わない空白のマスが残るうちは、できた形と見せない。
  return {
    verdict: isNurikabeSolved(clueGrid, noticedBoard)
      ? "allowed"
      : "incomplete",
    violation: null,
  };
}

function findPressHint(
  { clueGrid, board: initial }: ReturnType<typeof parseNurikabePosition>,
  cells: readonly number[],
  direction: NurikabeCycleDirection,
  board: NurikabeBoard,
): NurikabeExampleHint | null {
  let expected = initial;
  for (const cell of cells) {
    if (isSameNurikabeExampleBoard(expected, board)) {
      return { kind: "press", cell, direction };
    }
    expected = paintNurikabeCell(
      clueGrid,
      expected,
      cell,
      getNextNurikabeCell(expected.cells[cell] ?? "blank", direction),
    );
  }
  return null;
}

function findTraceHint(
  { clueGrid, board: initial }: ReturnType<typeof parseNurikabePosition>,
  cells: readonly number[],
  board: NurikabeBoard,
): NurikabeExampleHint | null {
  let expected = initial;
  let start = 0;
  for (const [index, cell] of cells.entries()) {
    if (initial.cells[cell] !== "blank") {
      continue;
    }
    if (isSameNurikabeExampleBoard(expected, board)) {
      return { kind: "trace", cells: cells.slice(start) };
    }
    expected = paintNurikabeCell(clueGrid, expected, cell, "sea");
    start = index;
  }
  return null;
}

export function findNurikabeExampleHint(
  { rows, hint }: NurikabeHowToPlayExample,
  board: NurikabeBoard,
  lastOperation: NurikabeOperation | null,
): NurikabeExampleHint | null {
  if (hint === undefined || lastOperation?.type === "rejected") {
    return null;
  }
  const position = parseNurikabePosition(rows);
  return hint.kind === "press"
    ? findPressHint(position, hint.cells, hint.direction, board)
    : findTraceHint(position, hint.cells, board);
}
