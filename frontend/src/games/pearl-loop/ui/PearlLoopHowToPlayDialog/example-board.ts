import { haveSamePearlLoopEdges } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopPearlBreach,
  type PearlLoopPearlBreach,
} from "@/games/pearl-loop/puzzle/pearls";
import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import type { PearlLoopInputMode } from "@/games/pearl-loop/puzzle/transitions";
import {
  beginPearlLoopSessionStroke,
  createPearlLoopSession,
  endPearlLoopSessionStroke,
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
  inputMode: PearlLoopInputMode;
};

export type PearlLoopExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  /** 例が教えるルールに反したわけ。 */
  ruleReason?: string;
  /** 例が教えるルールと別のルールに反したわけ。 */
  reason?: string;
};

export type PearlLoopExampleRule = "pearl" | "loop";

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
    inputMode: "thread",
  };
}

/** 輪ができた姿から始まる例は、輪を戻しても完成の姿にせず、続けて触れるままにする。 */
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
  operate: (
    session: PearlLoopSession,
    inputMode: PearlLoopInputMode,
  ) => PearlLoopSession,
): PearlLoopExampleBoard {
  const session = keepSolvedStartPlaying(
    example.definition,
    operate(example.session, example.inputMode),
  );
  return { ...example, session };
}

/** 輪が戻ってなぞりが終わっても、指を離すまでは、そのマスから引き続ける。 */
export function movePearlLoopExampleStroke(
  example: PearlLoopExampleBoard,
  cell: number,
): PearlLoopExampleBoard {
  const moved = operatePearlLoopExample(example, (session, inputMode) =>
    movePearlLoopSessionStroke(session, cell, 0, inputMode),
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

export function togglePearlLoopExampleCrossInput(
  example: PearlLoopExampleBoard,
): PearlLoopExampleBoard {
  return {
    ...operatePearlLoopExample(example, endPearlLoopSessionStroke),
    inputMode: example.inputMode === "cross" ? "thread" : "cross",
  };
}

export function isPearlLoopExampleChanged({
  definition,
  session,
  inputMode,
}: PearlLoopExampleBoard): boolean {
  return (
    inputMode !== "thread" ||
    !haveSamePearlLoopEdges(session.puzzleState, definition.edgeStates)
  );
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
      haveSamePearlLoopEdges(edgeStates, session.puzzleState),
    )?.hint ?? null
  );
}

/** 狭い画面でも例を2つ横に並べられるよう、3マスの幅に収まる長さにする。 */
const branchingReason = "枝分かれしている";
const missedPearlReason = "真珠が残っている";
const brokenPearlReason = "決まりに合わない";
const leftoverReason = "糸が残っている";

const breachReasons = {
  branched: branchingReason,
  "black-straight": "曲がっていない",
  "black-turned-beside": "次で曲がっている",
  "white-turned": "真珠で曲がっている",
  "white-straight-beside": "前も次もまっすぐ",
} as const satisfies Record<PearlLoopPearlBreach, string>;

/** ルールの例の盤面には、真珠を1つだけ置く。 */
function findExampleBreach({
  definition: { board },
  session: { puzzleState },
}: PearlLoopExampleBoard): PearlLoopPearlBreach | null {
  const cell = board.pearls.findIndex((pearl) => pearl !== null);
  return findPearlLoopPearlBreach(board, puzzleState, cell);
}

function judgePearlExample(
  example: PearlLoopExampleBoard,
): PearlLoopExampleJudgement {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopExampleStatus(example);
  if (branchingCells.length > 0) {
    return { verdict: "disallowed", reason: branchingReason };
  }
  const breach = findExampleBreach(example);
  if (breach !== null) {
    return { verdict: "disallowed", ruleReason: breachReasons[breach] };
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
