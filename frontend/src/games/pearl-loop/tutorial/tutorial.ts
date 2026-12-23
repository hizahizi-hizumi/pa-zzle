import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeToward,
  getPearlLoopEdgeCells,
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";
import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  beginPearlLoopSessionStroke,
  cancelPearlLoopSessionStroke,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  tapPearlLoopSessionEdge,
} from "@/games/pearl-loop/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PearlLoopTutorialRuleId = "black" | "white" | "loop";

export type PearlLoopTutorialAction =
  | { type: "tap"; edge: number }
  | { type: "cycle"; edge: number }
  | { type: "begin-stroke"; cell: number }
  | { type: "move-stroke"; cell: number }
  | { type: "end-stroke" }
  | { type: "cancel-stroke" };

/** `direction` は、境目を越える向き。 */
type PearlLoopTutorialTarget = {
  edge: number;
  direction: PearlLoopDirection;
  state: Exclude<PearlLoopEdgeState, null>;
};

export type PearlLoopTutorialStep = TutorialStep<PearlLoopTutorialRuleId> & {
  targets: readonly PearlLoopTutorialTarget[];
};

export type PearlLoopTutorialBoardState = { session: PearlLoopSession };

export type PearlLoopTutorialSituation = TutorialSituation<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep
>;

/** 操作する境目に出す印。`press` は押す指、`trace` は `direction` へなぞる指を添える。 */
export type PearlLoopTutorialCue =
  | { edge: number; kind: "mark" | "press" }
  | { edge: number; kind: "trace"; direction: PearlLoopDirection };

export type PearlLoopTutorialHint = {
  cue: PearlLoopTutorialCue;
  message: TutorialMessage;
};

export const pearlLoopTutorialBoard = parsePearlLoopBoard([
  "B..W.",
  "...B.",
  ".....",
  ".W...",
]);

const solution = parsePearlLoopThreads(["┌───┐", "│┌─┐│", "│└┐││", "└─┘└┘"]);

/** 答えの糸を引き切るまでの進み具合の段の数。 */
export const PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT = solution.filter(
  (state) => state === "thread",
).length;

function listTargetsAlong(
  cells: readonly number[],
  state: PearlLoopTutorialTarget["state"],
): PearlLoopTutorialTarget[] {
  return cells.slice(1).flatMap(function toTarget(cell, index) {
    const from = cells[index] ?? cell;
    return pearlLoopDirections.flatMap(function toTargetToward(direction) {
      const edge = findPearlLoopEdgeToward(
        pearlLoopTutorialBoard,
        from,
        direction,
      );
      const reached = getPearlLoopNeighborCell(
        pearlLoopTutorialBoard,
        from,
        direction,
      );
      return edge === null || reached !== cell
        ? []
        : [{ edge, direction, state }];
    });
  });
}

/**
 * - 黒: 左上の角の黒は右と下にしか曲がれず、その先の1マスずつもまっすぐなので、4本が決まる。
 * - 白: 上の端の白は横にしか通れない。左どなりはまっすぐ通ったので、右どなりの角で曲がる。
 * - 輪: 下の端の白も横にしか通れず、左どなりの角から黒の糸につながる。
 * - ×: 右の黒の上は、もう通り終えた白なので、糸は通らない。
 */
const steps: readonly PearlLoopTutorialStep[] = [
  {
    message: {
      headline: "黒い真珠では曲がり、その前と次はまっすぐ通します",
      detail: "左の列を上へなぞり、角の真珠を通して\n右へ2マス進みます",
    },
    introducedRuleId: "black",
    targets: listTargetsAlong([10, 5, 0, 1, 2], "thread"),
  },
  {
    message: {
      headline: "白い真珠はまっすぐ通し、すぐ前か次で曲がります",
      detail: "糸の先から白い真珠を通して\n右の角で下へ曲げます",
    },
    introducedRuleId: "white",
    targets: listTargetsAlong([2, 3, 4, 9], "thread"),
  },
  {
    message: {
      headline: "糸は枝分かれせず、全部で1つの輪になります",
      detail: "左の糸の先を下の角で曲げて\n下の白い真珠に通します",
    },
    introducedRuleId: "loop",
    targets: listTargetsAlong([10, 15, 16, 17], "thread"),
  },
  {
    message: {
      headline: "上の白い真珠には、もう糸を足せません",
      detail: "マスの境目を押すと、通らない印の×が付きます",
    },
    introducedRuleId: null,
    targets: listTargetsAlong([3, 8], "cross"),
  },
];

function isStepDone(
  { targets }: PearlLoopTutorialStep,
  edgeStates: PearlLoopEdgeStates,
): boolean {
  return targets.every(({ edge, state }) => edgeStates[edge] === state);
}

/** まだ終えていない所に印を出し、指はそのうち最初の1か所にだけ添える。 */
export function listPearlLoopTutorialCues(
  { step }: PearlLoopTutorialSituation,
  { session }: PearlLoopTutorialBoardState,
): PearlLoopTutorialCue[] {
  const remaining = (step?.targets ?? []).filter(
    ({ edge, state }) => session.puzzleState[edge] !== state,
  );
  return remaining.map(function toCue({ edge, direction, state }, order) {
    if (order > 0) {
      return { edge, kind: "mark" };
    }
    return state === "cross"
      ? { edge, kind: "press" }
      : { edge, kind: "trace", direction };
  });
}

/** まだ示していないルールの知らせは出さない。 */
export function getPearlLoopTutorialBoardStatus(
  { earnedRuleIds }: Pick<PearlLoopTutorialSituation, "earnedRuleIds">,
  { session }: PearlLoopTutorialBoardState,
): PearlLoopBoardStatus {
  const status = inspectPearlLoopBoard(
    pearlLoopTutorialBoard,
    session.puzzleState,
  );
  const loopEarned = earnedRuleIds.includes("loop");
  return {
    pearlStates: status.pearlStates.map(function hideUnearned(state, cell) {
      const pearl = pearlLoopTutorialBoard.pearls[cell] ?? null;
      return pearl === null || earnedRuleIds.includes(pearl)
        ? state
        : "pending";
    }),
    branchingCells: loopEarned ? status.branchingCells : [],
    prematureLoops: loopEarned ? status.prematureLoops : [],
  };
}

export function getPearlLoopTutorialProgressRatio({
  session,
}: PearlLoopTutorialBoardState): number {
  const drawnCount = session.puzzleState.filter(
    (state, edge) => state === "thread" && solution[edge] === "thread",
  ).length;
  return drawnCount / PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT;
}

/** 答えに無い糸があればそれを消す所、無ければまだ引いていない答えの糸を示す。 */
export function findPearlLoopTutorialHint({
  session,
}: PearlLoopTutorialBoardState): PearlLoopTutorialHint | null {
  const { puzzleState } = session;
  const extraEdge = puzzleState.findIndex(
    (state, edge) => state === "thread" && solution[edge] !== "thread",
  );
  if (extraEdge !== -1) {
    return {
      cue: { edge: extraEdge, kind: "press" },
      message: {
        headline: "ここには糸を通しません",
        detail: "押すと糸が消えます",
      },
    };
  }
  const missingEdge = puzzleState.findIndex(
    (state, edge) => state !== "thread" && solution[edge] === "thread",
  );
  if (missingEdge === -1) {
    return null;
  }
  const [first, second] = getPearlLoopEdgeCells(
    pearlLoopTutorialBoard,
    missingEdge,
  );
  return {
    cue: {
      edge: missingEdge,
      kind: "trace",
      direction: second - first === 1 ? "right" : "down",
    },
    message: {
      headline: "次はここに糸を通せます",
      detail: "黒い真珠の曲がり方と、糸の先のつながりから決まります",
    },
  };
}

function operateSession(
  session: PearlLoopSession,
  action: PearlLoopTutorialAction,
): PearlLoopSession {
  const operatedAt = session.startedAt;
  switch (action.type) {
    case "tap":
      return tapPearlLoopSessionEdge(session, action.edge, operatedAt);
    case "cycle":
      return cyclePearlLoopSessionEdge(session, action.edge, operatedAt);
    case "begin-stroke":
      return beginPearlLoopSessionStroke(session, action.cell);
    case "move-stroke":
      return movePearlLoopSessionStroke(session, action.cell, operatedAt);
    case "end-stroke":
      return endPearlLoopSessionStroke(session);
    case "cancel-stroke":
      return cancelPearlLoopSessionStroke(session);
  }
}

/** 引いてある糸の手前からなぞっても続きを引けるよう、なぞりは続け、手順に無い変化だけを取り消す。 */
function restoreOffStepChanges(
  step: PearlLoopTutorialStep,
  before: PearlLoopEdgeStates,
  session: PearlLoopSession,
): PearlLoopSession {
  const targetStates = new Map(
    step.targets.map(({ edge, state }) => [edge, state]),
  );
  const puzzleState = session.puzzleState.map(function keepOnStep(state, edge) {
    const target = targetStates.get(edge);
    const onStep = target !== undefined && (state === null || state === target);
    return onStep ? state : (before[edge] ?? null);
  });
  return isPearlLoopSolved(pearlLoopTutorialBoard, puzzleState)
    ? { ...session, puzzleState }
    : { ...session, puzzleState, status: "playing", clearedAt: null };
}

function hasVisibleViolation({
  pearlStates,
  branchingCells,
  prematureLoops,
}: PearlLoopBoardStatus): boolean {
  return (
    pearlStates.includes("broken") ||
    branchingCells.length > 0 ||
    prematureLoops.length > 0
  );
}

function performPearlLoopTutorialAction(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
  action: PearlLoopTutorialAction,
): { state: PearlLoopTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const operated = operateSession(state.session, action);
  if (operated === state.session) {
    return { state, outcome: "ignored" };
  }

  const session =
    step === null
      ? operated
      : restoreOffStepChanges(step, state.session.puzzleState, operated);
  const next = { session };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (step !== null && isStepDone(step, session.puzzleState)) {
    return { state: next, outcome: "stepped" };
  }
  return {
    state: next,
    outcome: hasVisibleViolation(
      getPearlLoopTutorialBoardStatus(situation, next),
    )
      ? "violated"
      : "continued",
  };
}

function describePearlLoopTutorialViolation(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
): TutorialMessage {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopTutorialBoardStatus(situation, state);
  if (branchingCells.length > 0) {
    return {
      headline: "糸が枝分かれしています",
      detail: "1つのマスから出る糸を2本までにします",
    };
  }
  const brokenCell = pearlStates.indexOf("broken");
  if (brokenCell !== -1) {
    return pearlLoopTutorialBoard.pearls[brokenCell] === "black"
      ? {
          headline: "赤い印の黒い真珠が、決まりに合っていません",
          detail: "真珠で曲がり、その前と次のマスはまっすぐ通します",
        }
      : {
          headline: "赤い印の白い真珠が、決まりに合っていません",
          detail: "真珠はまっすぐ通し、その前か次のマスで曲がります",
        };
  }
  return prematureLoops.some(({ reason }) => reason === "missed-pearl")
    ? {
        headline: "全部の真珠を通る前に、輪が閉じています",
        detail: "赤い糸を1本消して、ほかの真珠へつなげます",
      }
    : {
        headline: "輪の外に糸が残っています",
        detail: "輪につながらない糸を消します",
      };
}

function createBoardState(
  edgeStates: PearlLoopEdgeStates | null,
): PearlLoopTutorialBoardState {
  const session = createPearlLoopSession({ board: pearlLoopTutorialBoard }, 0);
  return {
    session: { ...session, puzzleState: edgeStates ?? session.puzzleState },
  };
}

export const pearlLoopTutorial: Tutorial<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep,
  PearlLoopTutorialBoardState,
  PearlLoopTutorialAction
> = {
  intro: {
    purpose: "真珠に糸を通して、1つの首飾りを作るパズルです",
    goalCaption: "全部の真珠を通る、1つの輪を作ります",
  },
  rules: [
    { id: "black", label: "黒い真珠では曲がり、その前と次はまっすぐ" },
    { id: "white", label: "白い真珠はまっすぐ通し、すぐ前か次で曲がる" },
    { id: "loop", label: "糸は枝分かれせず、全部で1つの輪になる" },
  ],
  steps,
  freePlay: {
    headline: "残りの糸を引いて、1つの輪にします",
    detail: "右の黒い真珠が、どちらへ曲がれるかを見ます",
  },
  completion: {
    home: {
      headline: "首飾りができました",
      detail: "本番では盤面が広くなり、真珠も増えます",
    },
    play: {
      headline: "首飾りができました",
      detail: "同じ読み方で、プレイ中の盤面も進められます",
    },
  },
  start: () => createBoardState(null),
  goal: () => createBoardState(solution),
  perform: performPearlLoopTutorialAction,
  describeViolation: describePearlLoopTutorialViolation,
};
