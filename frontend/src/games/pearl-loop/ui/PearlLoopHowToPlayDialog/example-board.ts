import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import {
  findPearlLoopFinishedLoop,
  inspectPearlLoopBoard,
  isPearlLoopSolved,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  createPearlLoopSession,
  type PearlLoopSession,
} from "@/games/pearl-loop/session/session";
import type {
  PearlLoopHowToPlayExample,
  PearlLoopHowToPlayHint,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

export type PearlLoopExampleBoard = {
  definition: PearlLoopHowToPlayExample;
  session: PearlLoopSession;
  /** 最初から輪の外に残っている糸は、触って残し直すまで揺らさずに見せる。 */
  looseThreadAtRest: boolean;
};

export type PearlLoopExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  /** 例が教えるルールに反したわけ。 */
  ruleReason?: string;
  /** 例が教えるルールと別のルールに反したわけ。 */
  reason?: string;
};

export type PearlLoopExampleRule = "pearl" | "loop";

function haveSameEdges(
  one: PearlLoopEdgeStates,
  other: PearlLoopEdgeStates,
): boolean {
  return one.every((state, edge) => state === other[edge]);
}

export function getPearlLoopExampleStatus({
  definition,
  session,
}: PearlLoopExampleBoard): PearlLoopBoardStatus {
  return inspectPearlLoopBoard(definition.board, session.puzzleState);
}

export function createPearlLoopExampleBoard(
  definition: PearlLoopHowToPlayExample,
): PearlLoopExampleBoard {
  return {
    definition,
    session: {
      ...createPearlLoopSession({ board: definition.board }, 0),
      puzzleState: definition.edgeStates,
    },
    looseThreadAtRest: true,
  };
}

export function operatePearlLoopExample(
  example: PearlLoopExampleBoard,
  operate: (session: PearlLoopSession) => PearlLoopSession,
): PearlLoopExampleBoard {
  const session = operate(example.session);
  const next = { ...example, session };
  return {
    ...next,
    looseThreadAtRest:
      example.looseThreadAtRest &&
      findPearlLoopFinishedLoop(getPearlLoopExampleStatus(next)) !== null,
  };
}

export function isPearlLoopExampleChanged({
  definition,
  session,
}: PearlLoopExampleBoard): boolean {
  return !haveSameEdges(session.puzzleState, definition.edgeStates);
}

export function findPearlLoopExampleHint({
  definition,
  session,
}: PearlLoopExampleBoard): PearlLoopHowToPlayHint | null {
  if (session.status !== "playing" || session.activeStroke !== null) {
    return null;
  }
  return (
    definition.hints.find(({ edgeStates }) =>
      haveSameEdges(edgeStates, session.puzzleState),
    )?.hint ?? null
  );
}

/** なぞる手がかりが通るマスを、始めから終わりまで並べる。 */
export function listPearlLoopHintCells(
  { columns }: PearlLoopGrid,
  hint: PearlLoopHowToPlayHint,
): number[] {
  if (hint.kind === "press") {
    return [];
  }
  const { from, to } = hint;
  const step = (to - from) % columns === 0 ? columns : 1;
  return Array.from(
    { length: (to - from) / step + 1 },
    (_, index) => from + index * step,
  );
}

/** 糸・真珠・手がかりのあるマスから始めた指だけを、なぞりとして受ける。 */
export function listPearlLoopExampleScrollLockedCells({
  definition: { board, gesture, hints },
  session,
}: PearlLoopExampleBoard): number[] {
  if (gesture === "press") {
    return [];
  }
  const hintedCells = hints.flatMap(({ hint }) =>
    listPearlLoopHintCells(board, hint),
  );
  return board.pearls.flatMap((pearl, cell) =>
    pearl !== null ||
    hintedCells.includes(cell) ||
    listPearlLoopThreadDirections(board, session.puzzleState, cell).length > 0
      ? [cell]
      : [],
  );
}

/** 狭い画面でも例を2つ横に並べられるよう、3マスの幅に収まる長さにする。 */
const branchingReason = "枝分かれしている";
const missedPearlReason = "真珠が残っている";
const brokenPearlReason = "決まりに合わない";
const leftoverReason = "糸が余っている";

function describeBrokenPearl({
  definition: { board },
  session: { puzzleState },
}: PearlLoopExampleBoard): string {
  const cell = board.pearls.findIndex((pearl) => pearl !== null);
  const directions = listPearlLoopThreadDirections(board, puzzleState, cell);
  const straight =
    (directions.includes("up") && directions.includes("down")) ||
    (directions.includes("left") && directions.includes("right"));
  if (board.pearls[cell] === "black") {
    return straight ? "曲がっていない" : "次で曲がっている";
  }
  return straight ? "前も次もまっすぐ" : "真珠で曲がっている";
}

function judgePearlExample(
  example: PearlLoopExampleBoard,
): PearlLoopExampleJudgement {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopExampleStatus(example);
  if (branchingCells.length > 0) {
    return { verdict: "disallowed", reason: branchingReason };
  }
  if (pearlStates.includes("broken")) {
    return { verdict: "disallowed", ruleReason: describeBrokenPearl(example) };
  }
  if (prematureLoops.some(({ reason }) => reason === "missed-pearl")) {
    return { verdict: "disallowed", reason: missedPearlReason };
  }
  return {
    verdict: pearlStates.includes("satisfied") ? "allowed" : "incomplete",
  };
}

function judgeLoopExample(
  example: PearlLoopExampleBoard,
): PearlLoopExampleJudgement {
  const { definition, session } = example;
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopExampleStatus(example);
  if (branchingCells.length > 0) {
    return { verdict: "disallowed", ruleReason: branchingReason };
  }
  if (pearlStates.includes("broken")) {
    return { verdict: "disallowed", reason: brokenPearlReason };
  }
  if (prematureLoops.some(({ reason }) => reason === "missed-pearl")) {
    return { verdict: "disallowed", ruleReason: missedPearlReason };
  }
  if (prematureLoops.length > 0) {
    return { verdict: "disallowed", ruleReason: leftoverReason };
  }
  return {
    verdict: isPearlLoopSolved(definition.board, session.puzzleState)
      ? "allowed"
      : "incomplete",
  };
}

export function judgePearlLoopExample(
  example: PearlLoopExampleBoard,
  rule: PearlLoopExampleRule,
): PearlLoopExampleJudgement {
  return rule === "pearl"
    ? judgePearlExample(example)
    : judgeLoopExample(example);
}
