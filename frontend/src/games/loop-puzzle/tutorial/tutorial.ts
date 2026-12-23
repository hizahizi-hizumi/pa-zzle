import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { countLoopPuzzleCellLines } from "@/games/loop-puzzle/puzzle/clues";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  listLoopPuzzleCellEdges,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  inspectLoopPuzzleBoard,
  type LoopPuzzleBoardStatus,
} from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSessionFromEdgeStates,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
} from "@/games/loop-puzzle/session/session";
import {
  closesLoopPuzzleLoop,
  type LoopPuzzleTutorialReading,
  type LoopPuzzleTutorialReadingKind,
  readLoopPuzzleTutorialBoard,
} from "@/games/loop-puzzle/tutorial/reading";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LoopPuzzleTutorialRuleId = "clue" | "path" | "loop";

export type LoopPuzzleTutorialAction =
  | { type: "cycle"; edge: number; direction: LoopPuzzleCycleDirection }
  | { type: "begin-stroke"; dot: number }
  | { type: "move-stroke"; dot: number }
  | { type: "end-stroke" };

/** `targets` は引く線。`candidateEdges` は、その中から選ばせる辺で、`targets` を含む。 */
type LoopPuzzleTutorialChoice = {
  targets: readonly number[];
  candidateEdges: readonly number[];
};

/** `offStep` は、選ばせる辺のうち、引いてもルールの違反がまだ盤面に出ない、引かない辺と、それを選んだときの一言。 */
export type LoopPuzzleTutorialStep = TutorialStep<LoopPuzzleTutorialRuleId> & {
  kind: "trace" | "choose";
  choices: readonly LoopPuzzleTutorialChoice[];
  offStep: { edge: number; message: TutorialMessage } | null;
};

export type LoopPuzzleTutorialBoardState = {
  session: LoopPuzzleSession;
  /** 直前の入力で変わった辺の知らせ。 */
  operations: readonly LoopPuzzleOperation[];
  /** 直前に選んだ辺が、手順の `offStep` の辺だったか。 */
  offStep: boolean;
  /** 手順に無いので盤面を変えなかった手の数。 */
  rejectedMoveCount: number;
};

export type LoopPuzzleTutorialSituation = TutorialSituation<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialStep
>;

export type LoopPuzzleTutorialHint = { edge: number; message: TutorialMessage };

export const loopPuzzleTutorialBoard = parseLoopPuzzleBoard([
  "3.1.",
  "..23",
  ".103",
  ".2..",
]);

const solution = createLoopPuzzleEnclosingLines(
  loopPuzzleTutorialBoard,
  [0, 1, 2, 3, 6, 8, 9, 10, 11, 13, 14],
);

/** 答えの線を引き切るまでの進み具合の段の数。 */
export const LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = solution.filter(
  (state) => state === "line",
).length;

// 辺の番号は、横の辺が上の段から 0〜3、4〜7、…、16〜19、縦の辺が上の段から 20〜24、25〜29、…。
const steps: readonly LoopPuzzleTutorialStep[] = [
  {
    kind: "trace",
    message: {
      headline: "杭から杭へなぞって柵を立てます",
      detail: "左の印から右の印までなぞります",
    },
    introducedRuleId: null,
    choices: [{ targets: [2, 3], candidateEdges: [2, 3] }],
    offStep: null,
  },
  {
    kind: "choose",
    message: {
      headline: "数字のまわりに数字と同じ数の柵を立てます",
      detail: "0の上にある2のまわりに柵を2つ立てます",
    },
    introducedRuleId: "clue",
    choices: [{ targets: [27, 28], candidateEdges: [27, 28, 6, 10] }],
    offStep: null,
  },
  {
    kind: "choose",
    message: {
      headline: "枝分かれや行き止まりが無いように柵をつなげます",
      detail: "2の左に立てた柵の両端から1つずつ先へ立てます",
    },
    introducedRuleId: "path",
    choices: [
      { targets: [5], candidateEdges: [5, 6, 22] },
      { targets: [9], candidateEdges: [9, 10, 32] },
    ],
    offStep: null,
  },
  {
    kind: "choose",
    message: {
      headline: "途中で小さな輪を作らずに全部の柵で1つの輪を作ります",
      detail: "下の1の左上まで立てた柵に1つつなげます",
    },
    introducedRuleId: "loop",
    choices: [{ targets: [8], candidateEdges: [8, 26, 31] }],
    offStep: null,
  },
  {
    kind: "choose",
    message: {
      headline: "行き止まりになる所を避けて柵を立てます",
      detail: "いちばん下の2のまわりに柵を2つ立てます",
    },
    introducedRuleId: null,
    choices: [{ targets: [36, 17], candidateEdges: [36, 17, 13, 37] }],
    offStep: {
      edge: 37,
      message: {
        headline: "2の右に柵を立てても上が0と1に囲まれて行き止まりになります",
        detail: "右は空けて2のまわりに柵を2つ立てます",
      },
    },
  },
];

function listTargets({ choices }: LoopPuzzleTutorialStep): number[] {
  return choices.flatMap(({ targets }) => targets);
}

export function listLoopPuzzleTutorialRemainingTargets(
  step: LoopPuzzleTutorialStep,
  { session }: LoopPuzzleTutorialBoardState,
): number[] {
  return listTargets(step).filter(
    (edge) => session.puzzleState[edge] !== "line",
  );
}

/** 選ばせる所。引き終えた組の辺、引かない所に付けた ×、引かないわけを言っている辺は除く。 */
export function listLoopPuzzleTutorialSelectableEdges(
  { choices, offStep }: LoopPuzzleTutorialStep,
  {
    session: { puzzleState },
    offStep: offStepExplained,
  }: LoopPuzzleTutorialBoardState,
): number[] {
  const explainedEdge = offStepExplained ? offStep?.edge : undefined;
  return choices
    .filter(({ targets }) =>
      targets.some((edge) => puzzleState[edge] !== "line"),
    )
    .flatMap(({ targets, candidateEdges }) =>
      candidateEdges.filter(
        (edge) =>
          edge !== explainedEdge &&
          (puzzleState[edge] === null ||
            (puzzleState[edge] === "cross" && targets.includes(edge))),
      ),
    );
}

export function getLoopPuzzleTutorialBoardStatus(
  { earnedRuleIds }: Pick<LoopPuzzleTutorialSituation, "earnedRuleIds">,
  { session }: LoopPuzzleTutorialBoardState,
): LoopPuzzleBoardStatus {
  const status = inspectLoopPuzzleBoard(
    loopPuzzleTutorialBoard,
    session.puzzleState,
  );
  return {
    ...status,
    branchingDots: earnedRuleIds.includes("path") ? status.branchingDots : [],
  };
}

export function getLoopPuzzleTutorialProgressRatio({
  session,
}: LoopPuzzleTutorialBoardState): number {
  const drawnCount = session.puzzleState.filter(
    (state, edge) => state === "line" && solution[edge] === "line",
  ).length;
  return drawnCount / LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT;
}

type LoopPuzzleTutorialViolation = {
  message: string;
  /** 違反に関わる線。 */
  edges: readonly number[];
};

function listLines(edgeStates: LoopPuzzleEdgeStates): number[] {
  return edgeStates.flatMap((state, edge) => (state === "line" ? [edge] : []));
}

/** 0 はまわりが全部 × になるまで済んだ姿にならないので、数字の姿ではなく線の数で見る。 */
function hasClueShortOfLines(edgeStates: LoopPuzzleEdgeStates): boolean {
  return loopPuzzleTutorialBoard.clues.some(
    (clue, cell) =>
      clue !== null &&
      countLoopPuzzleCellLines(loopPuzzleTutorialBoard, edgeStates, cell) <
        clue,
  );
}

function findLoopPuzzleTutorialViolation(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): LoopPuzzleTutorialViolation | null {
  const { puzzleState } = state.session;
  const { clueStates, branchingDots } = getLoopPuzzleTutorialBoardStatus(
    situation,
    state,
  );
  const lines = listLines(puzzleState);

  const overCell = clueStates.indexOf("over");
  if (overCell !== -1) {
    const cellEdges = listLoopPuzzleCellEdges(
      loopPuzzleTutorialBoard,
      overCell,
    );
    const edges = lines.filter((edge) => cellEdges.includes(edge));
    const clue = loopPuzzleTutorialBoard.clues[overCell];
    return {
      message: `${clue}のまわりの柵が数字より多くなっています`,
      edges,
    };
  }

  const [branchingDot] = branchingDots;
  if (branchingDot !== undefined) {
    const dotEdges = listLoopPuzzleDotEdges(
      loopPuzzleTutorialBoard,
      branchingDot,
    );
    return {
      message: "柵が枝分かれしています",
      edges: lines.filter((edge) => dotEdges.includes(edge)),
    };
  }

  const loopEdges =
    situation.earnedRuleIds.includes("loop") &&
    state.session.status === "playing"
      ? lines.filter((edge) =>
          closesLoopPuzzleLoop(loopPuzzleTutorialBoard, puzzleState, edge),
        )
      : [];
  if (loopEdges.length > 0) {
    return {
      message: hasClueShortOfLines(puzzleState)
        ? "柵の足りない数字が残ったまま輪ができています"
        : "柵が1つの輪になっていません",
      edges: loopEdges,
    };
  }
  return null;
}

/** 違反に関わる線のうち、答えに無い線。直前に引いた線があれば、それを先に選ぶ。 */
export function findLoopPuzzleTutorialViolationFixEdge(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): number | null {
  const violation = findLoopPuzzleTutorialViolation(situation, state);
  const mistakenEdges = (violation?.edges ?? []).filter(
    (edge) => solution[edge] !== "line",
  );
  const lastEdge = state.operations.at(-1)?.edge;
  return (
    mistakenEdges.find((edge) => edge === lastEdge) ?? mistakenEdges[0] ?? null
  );
}

const eraseLineDetail = "この柵を押すと柵を立てない印の×に変わります";

const readingKinds = [
  "clue",
  "path",
  "dead-end",
  "loop",
] as const satisfies readonly LoopPuzzleTutorialReadingKind[];

function describeReading(
  { cell }: LoopPuzzleTutorialReading,
  kinds: readonly LoopPuzzleTutorialReadingKind[],
): string {
  if (kinds.includes("loop")) {
    return "柵の足りない数字があるうちは輪を作らずに先へ立てます";
  }
  if (kinds.includes("dead-end")) {
    return "行き止まりになる所を避けて柵を立てます";
  }
  return cell === null
    ? "柵の端から先へ立てられる所はもうここだけです"
    : `${loopPuzzleTutorialBoard.clues[cell]}のまわりで柵を立てられる所には全部立てます`;
}

/** 今の線から、伝えた読みで次に決まる線。後の読みは、それが無いと進めないときだけ使う。 */
function findNextLine(
  lines: LoopPuzzleEdgeStates,
): { edge: number; headline: string } | null {
  for (const kindCount of [2, 3, 4]) {
    const kinds = readingKinds.slice(0, kindCount);
    const reading = readLoopPuzzleTutorialBoard(
      loopPuzzleTutorialBoard,
      lines,
      kinds,
    ).readings.find(({ state }) => state === "line");
    if (reading !== undefined) {
      return { edge: reading.edge, headline: describeReading(reading, kinds) };
    }
  }
  return null;
}

function describeLineToDraw(
  edgeStates: LoopPuzzleEdgeStates,
  edge: number,
): string {
  return edgeStates[edge] === "cross"
    ? "この×の所を杭から杭へなぞって柵に変えます"
    : "ここに柵を立てます";
}

/** 手が止まったときに、引く所を1つだけ示す。 */
export function findLoopPuzzleTutorialStepHint(
  step: LoopPuzzleTutorialStep,
  state: LoopPuzzleTutorialBoardState,
): LoopPuzzleTutorialHint | null {
  const [edge] = listLoopPuzzleTutorialRemainingTargets(step, state);
  return edge === undefined
    ? null
    : {
        edge,
        message: {
          headline: describeLoopPuzzleTutorialStep(step, state).headline,
          detail: describeLineToDraw(state.session.puzzleState, edge),
        },
      };
}

/** 答えに無い線があればそれを消す所、無ければ伝えた読みで次に決まる線を示す。 */
export function findLoopPuzzleTutorialHint({
  session: { puzzleState },
}: LoopPuzzleTutorialBoardState): LoopPuzzleTutorialHint | null {
  const extraEdge = puzzleState.findIndex(
    (state, edge) => state === "line" && solution[edge] !== "line",
  );
  if (extraEdge !== -1) {
    return {
      edge: extraEdge,
      message: {
        headline: "この柵は答えにありません",
        detail: eraseLineDetail,
      },
    };
  }
  const next = findNextLine(
    puzzleState.map((state) => (state === "line" ? state : null)),
  );
  return next === null
    ? null
    : {
        edge: next.edge,
        message: {
          headline: next.headline,
          detail: describeLineToDraw(puzzleState, next.edge),
        },
      };
}

function operateSession(
  session: LoopPuzzleSession,
  action: LoopPuzzleTutorialAction,
): LoopPuzzleSession {
  switch (action.type) {
    case "cycle":
      return cycleLoopPuzzleSessionEdge(
        session,
        action.edge,
        action.direction,
        session.startedAt,
      );
    case "begin-stroke":
      return beginLoopPuzzleSessionStroke(session, action.dot);
    case "move-stroke":
      return moveLoopPuzzleSessionStroke(
        session,
        action.dot,
        session.startedAt,
      );
    case "end-stroke":
      return endLoopPuzzleSessionStroke(session);
  }
}

function isSelectable(
  choices: readonly LoopPuzzleTutorialChoice[],
  edge: number,
): boolean {
  return choices.some(({ candidateEdges }) => candidateEdges.includes(edge));
}

function performLoopPuzzleTutorialAction(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
  action: LoopPuzzleTutorialAction,
): { state: LoopPuzzleTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const before = state.session.puzzleState;
  const operated = operateSession(state.session, action);
  if (operated === state.session) {
    return { state, outcome: "ignored" };
  }

  const changedEdges = operated.puzzleState.flatMap((edgeState, edge) =>
    edgeState === before[edge] ? [] : [edge],
  );
  const offStepEdge = step?.offStep?.edge;
  const offStep = changedEdges.some(
    (edge) => edge === offStepEdge && operated.puzzleState[edge] === "line",
  );
  const rejected =
    offStep ||
    (step !== null &&
      changedEdges.some((edge) => !isSelectable(step.choices, edge)));
  // 盤面を変えない手でも、なぞりは指のある点まで進める。指の通っていない所に、次の点から線を引かないため。
  const session = rejected ? { ...operated, puzzleState: before } : operated;
  const next: LoopPuzzleTutorialBoardState = {
    session,
    operations: followLoopPuzzleOperations(
      state.operations,
      state.session,
      session,
    ),
    offStep: offStep || (state.offStep && session.puzzleState === before),
    rejectedMoveCount: state.rejectedMoveCount + (rejected ? 1 : 0),
  };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (findLoopPuzzleTutorialViolation(situation, next) !== null) {
    return { state: next, outcome: "violated" };
  }
  return {
    state: next,
    outcome:
      step !== null &&
      listLoopPuzzleTutorialRemainingTargets(step, next).length === 0
        ? "stepped"
        : "continued",
  };
}

export function describeLoopPuzzleTutorialStep(
  step: LoopPuzzleTutorialStep,
  state: LoopPuzzleTutorialBoardState,
): TutorialMessage {
  if (state.offStep && step.offStep !== null) {
    return step.offStep.message;
  }
  const crossed = listTargets(step).some(
    (edge) => state.session.puzzleState[edge] === "cross",
  );
  return crossed
    ? {
        headline: step.message.headline,
        detail: "柵を立てる所の×を杭から杭へなぞって柵に変えます",
      }
    : step.message;
}

function describeLoopPuzzleTutorialViolation(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): TutorialMessage {
  const violation = findLoopPuzzleTutorialViolation(situation, state);
  return {
    headline: violation?.message ?? "ルールに合わない柵があります",
    detail: eraseLineDetail,
  };
}

function createBoardState(
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialBoardState {
  return {
    session: createLoopPuzzleSessionFromEdgeStates(
      { board: loopPuzzleTutorialBoard },
      edgeStates,
      0,
    ),
    operations: [],
    offStep: false,
    rejectedMoveCount: 0,
  };
}

export const loopPuzzleTutorial: Tutorial<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialStep,
  LoopPuzzleTutorialBoardState,
  LoopPuzzleTutorialAction
> = {
  intro: {
    purpose: "杭を柵でつないで1つの輪を作るパズルです",
    goalCaption: "数字を手がかりに柵を立てる所を決めていきます",
  },
  rules: [
    { id: "clue", label: "数字のまわりに数字と同じ数の柵を立てます" },
    { id: "path", label: "枝分かれや行き止まりが無いように柵をつなげます" },
    { id: "loop", label: "全部の柵で1つの輪を作ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの柵も立てて1つの輪を作ります",
    detail: "最後の1つで輪ができて全部の数字も合うように立てます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です\n速く解くほど高評価です",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () =>
    createBoardState(createEmptyLoopPuzzleEdgeStates(loopPuzzleTutorialBoard)),
  goal: () => createBoardState(solution),
  perform: performLoopPuzzleTutorialAction,
  describeViolation: describeLoopPuzzleTutorialViolation,
};

export const _private = { solution, readingKinds };
