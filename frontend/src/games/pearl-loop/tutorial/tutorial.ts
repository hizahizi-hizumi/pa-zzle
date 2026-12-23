import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  getPearlLoopEdgeCells,
  type PearlLoopDirection,
} from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import {
  inspectPearlLoopBoard,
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

/** `trace` は、`direction` へなぞり始めるマス。`mark` は、糸を着けるマスか、通し方を決める真珠。 */
export type PearlLoopTutorialCellCue =
  | { cell: number; kind: "mark" }
  | { cell: number; kind: "trace"; direction: PearlLoopDirection };

/** 引く糸の `path` は印に出さず、どこを通すかは遊ぶ人が決める。 */
type PearlLoopTutorialGuide = {
  message: TutorialMessage;
  path: readonly number[];
  cues: readonly PearlLoopTutorialCellCue[];
  /** 通し方を決める物のあるマス。 */
  reasonCells: readonly number[];
};

export type PearlLoopTutorialStep = TutorialStep<PearlLoopTutorialRuleId> &
  PearlLoopTutorialGuide & {
    /** 手順に無い糸を引いて戻したときの一言。 */
    offStepMessage: TutorialMessage;
  };

export type PearlLoopTutorialBoardState = {
  session: PearlLoopSession;
  /** 今の手順を始めたときの盤面。手順の間は、ここまでの糸を消させない。 */
  stepStart: PearlLoopEdgeStates;
  /** 手順に無い糸を戻した後、盤面が変わるまで真。 */
  offStep: boolean;
  /** 手順に無い糸を戻すたびに増える。 */
  offStepCount: number;
  /** 盤面が、操作の結果としてではなく元に戻って変わったか。 */
  returned: boolean;
  /** 違反の無い盤面が違反のある盤面に変わるたびに増える。 */
  violationCount: number;
};

export type PearlLoopTutorialSituation = TutorialSituation<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep
>;

export type PearlLoopTutorialHint = {
  message: TutorialMessage;
  cues: readonly PearlLoopTutorialCellCue[];
  reasonCells: readonly number[];
  /** 押して消す糸の境目。 */
  fixEdge: number | null;
};

export const pearlLoopTutorialBoard = parsePearlLoopBoard([
  "......",
  "W.....",
  ".B..BW",
  "......",
  "....W.",
  ".B.W..",
]);

const solution = parsePearlLoopThreads([
  "┌┐・・┌┐",
  "││・・││",
  "│└──┘│",
  "└┐・・┌┘",
  "・│・・│・",
  "・└──┘・",
]);

/** 答えの糸を引き切るまでの進み具合の段の数。 */
export const PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT = solution.filter(
  (state) => state === "thread",
).length;

function cellAt(row: number, column: number): number {
  return (row - 1) * pearlLoopTutorialBoard.columns + (column - 1);
}

/**
 * - 操作: 左の端から2マス、曲げながらなぞる。
 * - 黒: 下の端の黒は、上から来た糸を右へしか曲げられない。
 * - 白: 下の端の白は横にしか通せず、手前はまっすぐ通ったので、次のマスで曲げる。
 * - 輪: 左の黒は右へ曲げる。上下のうち、下のマスはもう糸が2本出ているので、上へ曲げる。
 * - 読み: 左の端の白は縦にしか通せない。下のマスで曲がる先は、盤の端と黒を通る糸で塞がっているので、上のマスで曲げる。
 */
const steps: readonly PearlLoopTutorialStep[] = [
  {
    message: {
      headline: "マスからマスへなぞると糸を引けます",
      detail: "左の端から右へ、続けて下へなぞります",
    },
    introducedRuleId: null,
    path: [cellAt(4, 1), cellAt(4, 2), cellAt(5, 2)],
    cues: [
      { cell: cellAt(4, 1), kind: "trace", direction: "right" },
      { cell: cellAt(5, 2), kind: "mark" },
    ],
    reasonCells: [],
    offStepMessage: {
      headline: "左の端のマスから右へ1マス\n続けて下へ1マスなぞります",
      detail: null,
    },
  },
  {
    message: {
      headline: "黒い真珠では糸を曲げて\nすぐ前と次のマスはまっすぐ通します",
      detail: "糸の先から印のマスまで引きます",
    },
    introducedRuleId: "black",
    path: [cellAt(5, 2), cellAt(6, 2), cellAt(6, 3), cellAt(6, 4)],
    cues: [{ cell: cellAt(6, 4), kind: "mark" }],
    reasonCells: [],
    offStepMessage: {
      headline: "黒い真珠を通って印のマスまで引きます",
      detail: "黒い真珠では糸を曲げます",
    },
  },
  {
    message: {
      headline: "白い真珠では糸をまっすぐ通して\nすぐ前か次のマスで曲げます",
      detail: "糸の先から印のマスまで引きます",
    },
    introducedRuleId: "white",
    path: [cellAt(6, 4), cellAt(6, 5), cellAt(5, 5)],
    cues: [{ cell: cellAt(5, 5), kind: "mark" }],
    reasonCells: [],
    offStepMessage: {
      headline: "糸の先から印のマスまで引きます",
      detail: "白い真珠では糸をまっすぐ通します",
    },
  },
  {
    message: {
      headline: "糸は枝分かれさせずに1つの輪にします",
      detail: "糸の通っているマスを避けて\n印の黒い真珠を通します",
    },
    introducedRuleId: "loop",
    path: [
      cellAt(1, 2),
      cellAt(2, 2),
      cellAt(3, 2),
      cellAt(3, 3),
      cellAt(3, 4),
    ],
    cues: [{ cell: cellAt(3, 2), kind: "mark" }],
    reasonCells: [cellAt(4, 2)],
    offStepMessage: {
      headline: "印の黒い真珠に糸を通します",
      detail: "真珠で曲げて、前と次へ2マスずつ引きます",
    },
  },
  {
    message: {
      headline: "印の白い真珠の下のマスは\n左右が塞がっています",
      detail: "反対側の上のマスで曲げます",
    },
    introducedRuleId: null,
    path: [
      cellAt(4, 1),
      cellAt(3, 1),
      cellAt(2, 1),
      cellAt(1, 1),
      cellAt(1, 2),
    ],
    cues: [{ cell: cellAt(2, 1), kind: "mark" }],
    reasonCells: [cellAt(3, 1), cellAt(3, 2)],
    offStepMessage: {
      headline: "印の白い真珠に糸を通します",
      detail: "塞がっていない上のマスで曲げて\n両側の糸の先につなぎます",
    },
  },
];

/** 手を離した後に、伝えた決まりと読みで残りの糸が決まる順。 */
const freePlayGuides: readonly PearlLoopTutorialGuide[] = [
  {
    message: {
      headline: "印の黒い真珠を下へ曲げると\n右の端の真珠を残して輪が閉じます",
      detail: "反対側の上へ曲げます",
    },
    path: [cellAt(3, 4), cellAt(3, 5), cellAt(2, 5), cellAt(1, 5)],
    cues: [{ cell: cellAt(3, 5), kind: "mark" }],
    reasonCells: [cellAt(4, 5), cellAt(5, 5), cellAt(3, 6)],
  },
  {
    message: {
      headline: "印の白い真珠の上のマスは\n左右が塞がっています",
      detail: "反対側の下のマスで曲げます",
    },
    path: [
      cellAt(1, 5),
      cellAt(1, 6),
      cellAt(2, 6),
      cellAt(3, 6),
      cellAt(4, 6),
      cellAt(4, 5),
    ],
    cues: [{ cell: cellAt(3, 6), kind: "mark" }],
    reasonCells: [cellAt(2, 5), cellAt(2, 6)],
  },
  {
    message: {
      headline: "糸の先どうしをつなぎます",
      detail: "全部の真珠を通る1つの輪になります",
    },
    path: [cellAt(4, 5), cellAt(5, 5)],
    cues: [
      { cell: cellAt(4, 5), kind: "mark" },
      { cell: cellAt(5, 5), kind: "mark" },
    ],
    reasonCells: [],
  },
];

function listPathEdges(path: readonly number[]): number[] {
  return path.slice(1).flatMap(function toEdge(cell, index) {
    const edge = findPearlLoopEdgeBetween(
      pearlLoopTutorialBoard,
      path[index] ?? cell,
      cell,
    );
    return edge === null ? [] : [edge];
  });
}

function isPathDrawn(
  { path }: PearlLoopTutorialGuide,
  edgeStates: PearlLoopEdgeStates,
): boolean {
  return listPathEdges(path).every((edge) => edgeStates[edge] === "thread");
}

/** まだ示していないルールの知らせは出さない。 */
export function getPearlLoopTutorialBoardStatus(
  { earnedRuleIds }: Pick<PearlLoopTutorialSituation, "earnedRuleIds">,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopBoardStatus {
  const status = inspectPearlLoopBoard(pearlLoopTutorialBoard, edgeStates);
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

function hasVisibleViolation(
  situation: PearlLoopTutorialSituation,
  edgeStates: PearlLoopEdgeStates,
): boolean {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopTutorialBoardStatus(situation, edgeStates);
  return (
    pearlStates.includes("broken") ||
    branchingCells.length > 0 ||
    prematureLoops.length > 0
  );
}

export function getPearlLoopTutorialProgressRatio({
  session,
}: PearlLoopTutorialBoardState): number {
  const drawnCount = session.puzzleState.filter(
    (state, edge) => state === "thread" && solution[edge] === "thread",
  ).length;
  return drawnCount / PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT;
}

function isOffSolutionThread(
  edgeStates: PearlLoopEdgeStates,
  edge: number,
): boolean {
  return edgeStates[edge] === "thread" && solution[edge] !== "thread";
}

function findOffSolutionThread(
  edgeStates: PearlLoopEdgeStates,
  nearCells?: readonly number[],
): number | null {
  const edge = edgeStates.findIndex(
    (_, index) =>
      isOffSolutionThread(edgeStates, index) &&
      (nearCells === undefined ||
        getPearlLoopEdgeCells(pearlLoopTutorialBoard, index).some((cell) =>
          nearCells.includes(cell),
        )),
  );
  return edge === -1 ? null : edge;
}

/** 答えに無い糸があればそれを消す所、無ければ次に通し方が決まる所を示す。 */
export function findPearlLoopTutorialHint({
  session: { puzzleState },
}: PearlLoopTutorialBoardState): PearlLoopTutorialHint | null {
  const fixEdge = findOffSolutionThread(puzzleState);
  if (fixEdge !== null) {
    return {
      message: {
        headline: "ここには糸を通しません",
        detail: "印の所の糸を押すと消えます",
      },
      cues: [],
      reasonCells: [],
      fixEdge,
    };
  }
  const guide = [...steps, ...freePlayGuides].find(
    (candidate) => !isPathDrawn(candidate, puzzleState),
  );
  return guide === undefined
    ? null
    : {
        message: guide.message,
        cues: guide.cues,
        reasonCells: guide.reasonCells,
        fixEdge: null,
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

function haveSameEdges(
  one: PearlLoopEdgeStates,
  other: PearlLoopEdgeStates,
): boolean {
  return one.every((state, edge) => state === other[edge]);
}

/** 手順を始めたときの盤面に、`edgeStates` のうち手順の糸だけを足す。 */
function keepStepThreads(
  { path }: PearlLoopTutorialStep,
  stepStart: PearlLoopEdgeStates,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopEdgeStates {
  const pathEdges = new Set(listPathEdges(path));
  return stepStart.map((state, edge) =>
    pathEdges.has(edge) && edgeStates[edge] === "thread" ? "thread" : state,
  );
}

function withPuzzleState(
  session: PearlLoopSession,
  puzzleState: PearlLoopEdgeStates,
): PearlLoopSession {
  return {
    ...session,
    puzzleState: haveSameEdges(session.puzzleState, puzzleState)
      ? session.puzzleState
      : puzzleState,
  };
}

type PerformedAction = {
  state: PearlLoopTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

/** 指を離すまでは本番と同じに見せ、離したときに、ルールの違反でもない手順の外の糸を戻す。 */
function performStepAction(
  situation: PearlLoopTutorialSituation,
  step: PearlLoopTutorialStep,
  state: PearlLoopTutorialBoardState,
  operated: PearlLoopSession,
): PerformedAction {
  const { stepStart } = state;
  const changed = operated.puzzleState !== state.session.puzzleState;
  if (isPathDrawn(step, operated.puzzleState)) {
    const session = withPuzzleState(
      { ...operated, activeStroke: null },
      keepStepThreads(step, stepStart, operated.puzzleState),
    );
    return {
      state: {
        ...state,
        session,
        stepStart: session.puzzleState,
        offStep: false,
        returned: false,
      },
      outcome: "stepped",
    };
  }

  if (operated.activeStroke !== null) {
    return {
      state: {
        ...state,
        session: operated,
        offStep: state.offStep && !changed,
        returned: state.returned && !changed,
      },
      outcome: hasVisibleViolation(situation, operated.puzzleState)
        ? "violated"
        : "continued",
    };
  }

  const withStepStart = operated.puzzleState.map((edgeState, edge) =>
    stepStart[edge] === "thread" ? "thread" : edgeState,
  );
  if (hasVisibleViolation(situation, withStepStart)) {
    return {
      state: {
        ...state,
        session: withPuzzleState(operated, withStepStart),
        offStep: false,
        returned: state.returned && !changed,
      },
      outcome: "violated",
    };
  }

  const before =
    state.session.activeStroke?.edgeStatesBefore ?? state.session.puzzleState;
  const kept = keepStepThreads(step, stepStart, operated.puzzleState);
  // キーボードでは、引いた糸の次が×なので、手順の糸を消す操作として受ける。
  const drawn = operated.puzzleState.map((edgeState, edge) =>
    edgeState === "cross" && before[edge] === "thread" ? null : edgeState,
  );
  // 違反を直している途中なら、残りの違う糸も一緒に消し、手順の外の手としては応えない。
  const strayed =
    !haveSameEdges(kept, drawn) && !hasVisibleViolation(situation, before);
  return {
    state: {
      ...state,
      session: withPuzzleState(operated, strayed ? before : kept),
      offStep: strayed || (state.offStep && !changed),
      offStepCount: state.offStepCount + (strayed ? 1 : 0),
      returned: strayed || (state.returned && !changed),
    },
    outcome: "continued",
  };
}

function applyOperation(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
  operated: PearlLoopSession,
): PerformedAction {
  if (situation.step !== null) {
    return performStepAction(situation, situation.step, state, operated);
  }

  const next = { ...state, session: operated, returned: false };
  if (operated.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  return {
    state: next,
    outcome: hasVisibleViolation(situation, operated.puzzleState)
      ? "violated"
      : "continued",
  };
}

function performPearlLoopTutorialAction(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
  action: PearlLoopTutorialAction,
): PerformedAction {
  const operated = operateSession(state.session, action);
  if (operated === state.session) {
    return { state, outcome: "ignored" };
  }
  const { state: next, outcome } = applyOperation(situation, state, operated);
  const violatedAnew =
    outcome === "violated" &&
    !hasVisibleViolation(situation, state.session.puzzleState);
  return {
    state: {
      ...next,
      returned: next.returned || action.type === "cancel-stroke",
      violationCount: state.violationCount + (violatedAnew ? 1 : 0),
    },
    outcome,
  };
}

const FIX_DETAIL = "印の所の糸を押すと消えます";

type PearlLoopTutorialViolation = {
  headline: string;
  cells: readonly number[];
};

function describeBrokenPearl(
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): string {
  const directions = listPearlLoopThreadDirections(
    pearlLoopTutorialBoard,
    edgeStates,
    cell,
  );
  const straight =
    (directions.includes("up") && directions.includes("down")) ||
    (directions.includes("left") && directions.includes("right"));
  if (pearlLoopTutorialBoard.pearls[cell] === "black") {
    return straight
      ? "黒い真珠で糸が曲がっていません"
      : "黒い真珠のすぐ隣のマスで\n糸が曲がっています";
  }
  return straight
    ? "白い真珠のすぐ前でも次でも\n糸が曲がっていません"
    : "白い真珠で糸が曲がっています";
}

function findVisibleViolation(
  situation: PearlLoopTutorialSituation,
  { session: { puzzleState } }: PearlLoopTutorialBoardState,
): PearlLoopTutorialViolation {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopTutorialBoardStatus(situation, puzzleState);
  if (branchingCells.length > 0) {
    return { headline: "糸が枝分かれしています", cells: branchingCells };
  }
  const brokenCell = pearlStates.indexOf("broken");
  if (brokenCell !== -1) {
    const neighbors = puzzleState.flatMap(
      function getThreadNeighbor(state, edge) {
        const cells = getPearlLoopEdgeCells(pearlLoopTutorialBoard, edge);
        return state === "thread" && cells.includes(brokenCell) ? cells : [];
      },
    );
    return {
      headline: describeBrokenPearl(puzzleState, brokenCell),
      cells: neighbors,
    };
  }
  const missingLoop = prematureLoops.find(
    ({ reason }) => reason === "missed-pearl",
  );
  return missingLoop === undefined
    ? { headline: "輪につながっていない糸が残っています", cells: [] }
    : {
        headline: "全部の真珠を通る前に輪が閉じています",
        cells: missingLoop.cells,
      };
}

/** 違反を直すために押す境目。違反のそばの、答えに無い糸を選ぶ。 */
export function findPearlLoopTutorialViolationFixEdge(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
): number | null {
  const { puzzleState } = state.session;
  const { cells } = findVisibleViolation(situation, state);
  return (
    findOffSolutionThread(puzzleState, cells) ??
    findOffSolutionThread(puzzleState)
  );
}

function createBoardState(
  edgeStates: PearlLoopEdgeStates | null,
): PearlLoopTutorialBoardState {
  const session = createPearlLoopSession({ board: pearlLoopTutorialBoard }, 0);
  const puzzleState = edgeStates ?? session.puzzleState;
  return {
    session: { ...session, puzzleState },
    stepStart: puzzleState,
    offStep: false,
    offStepCount: 0,
    returned: true,
    violationCount: 0,
  };
}

export const pearlLoopTutorial: Tutorial<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep,
  PearlLoopTutorialBoardState,
  PearlLoopTutorialAction
> = {
  intro: {
    purpose: "真珠に糸を通して1つの首飾りを作るパズルです",
    goalCaption: "全部の真珠を通る1つの輪を作ります",
  },
  rules: [
    {
      id: "black",
      label: "黒い真珠で曲げて、すぐ前と次はまっすぐ通す",
    },
    {
      id: "white",
      label: "白い真珠はまっすぐ通して、すぐ前か次で曲げる",
    },
    { id: "loop", label: "枝分かれの無い1つの輪で、全部の真珠を通る" },
  ],
  steps,
  freePlay: {
    headline: "残りの糸を引いて1つの輪にします",
    detail: "真珠を1つずつ見て\n通し方が決まる所から引きます",
  },
  completion: {
    home: {
      headline: "首飾りができました",
      detail: "レベル1も同じ決まりと読み方で解けます",
    },
    play: {
      headline: "首飾りができました",
      detail: "プレイ中の盤面も同じ読み方で進められます",
    },
  },
  start: () => createBoardState(null),
  goal: () => createBoardState(solution),
  perform: performPearlLoopTutorialAction,
  describeViolation: (situation, state) => ({
    headline: findVisibleViolation(situation, state).headline,
    detail: FIX_DETAIL,
  }),
};
