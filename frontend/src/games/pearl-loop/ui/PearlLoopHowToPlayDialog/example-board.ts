import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import {
  findPearlLoopFinishedLoop,
  inspectPearlLoopBoard,
  isPearlLoopSolved,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  beginPearlLoopSessionStroke,
  createPearlLoopSession,
  movePearlLoopSessionStroke,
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

/** 輪ができた姿から始まる例は、輪を戻しても首飾りにせず、続けて触れるままにする。 */
function keepSolvedStartPlaying(
  { board, edgeStates }: PearlLoopHowToPlayExample,
  session: PearlLoopSession,
): PearlLoopSession {
  return session.status === "cleared" && isPearlLoopSolved(board, edgeStates)
    ? { ...session, status: "playing", clearedAt: null }
    : session;
}

export function operatePearlLoopExample(
  example: PearlLoopExampleBoard,
  operate: (session: PearlLoopSession) => PearlLoopSession,
): PearlLoopExampleBoard {
  const session = keepSolvedStartPlaying(
    example.definition,
    operate(example.session),
  );
  const next = { ...example, session };
  return {
    ...next,
    looseThreadAtRest:
      example.looseThreadAtRest &&
      findPearlLoopFinishedLoop(getPearlLoopExampleStatus(next)) !== null,
  };
}

/** 輪が戻ってなぞりが終わっても、指を離すまでは、そのマスから引き続ける。 */
export function movePearlLoopExampleStroke(
  example: PearlLoopExampleBoard,
  cell: number,
): PearlLoopExampleBoard {
  const moved = operatePearlLoopExample(example, (session) =>
    movePearlLoopSessionStroke(session, cell, 0),
  );
  const interrupted =
    example.session.activeStroke !== null &&
    moved.session.activeStroke === null &&
    moved.session.status === "playing";
  return interrupted
    ? operatePearlLoopExample(moved, (session) =>
        beginPearlLoopSessionStroke(session, cell),
      )
    : moved;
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

/** 狭い画面でも例を2つ横に並べられるよう、3マスの幅に収まる長さにする。 */
const branchingReason = "枝分かれしている";
const missedPearlReason = "真珠が残っている";
const brokenPearlReason = "決まりに合わない";
const leftoverReason = "糸が残っている";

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
  if (prematureLoops.length > 0) {
    return { verdict: "disallowed", reason: leftoverReason };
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
