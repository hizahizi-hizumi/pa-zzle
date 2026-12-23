import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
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

/** `offStepMessage` は、ルールの違反がまだ盤面に出ない、引かない辺を選んだときの一言。 */
export type LoopPuzzleTutorialStep = TutorialStep<LoopPuzzleTutorialRuleId> & {
  kind: "trace" | "choose";
  choices: readonly LoopPuzzleTutorialChoice[];
  offStepMessage: TutorialMessage | null;
};

export type LoopPuzzleTutorialBoardState = {
  session: LoopPuzzleSession;
  /** 直前の入力で変わった辺の知らせ。 */
  operations: readonly LoopPuzzleOperation[];
  /** 直前に選んだ辺が、`offStepMessage` を返す所だったか。 */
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
      headline: "点から点へなぞって線を引きます",
      detail: "左の印の点から右の印の点までなぞります",
    },
    introducedRuleId: null,
    choices: [{ targets: [2, 3], candidateEdges: [2, 3] }],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "数字のまわりに数字と同じ本数の線を引きます",
      detail: "0の上にある2のまわりに線を2本引きます",
    },
    introducedRuleId: "clue",
    choices: [{ targets: [27, 28], candidateEdges: [27, 28, 6, 10] }],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "枝分かれや行き止まりが無いように線をつなげます",
      detail: "2の左に引いた線の両端から1本ずつ先へ引きます",
    },
    introducedRuleId: "path",
    choices: [
      { targets: [5], candidateEdges: [5, 6, 22] },
      { targets: [9], candidateEdges: [9, 10, 32] },
    ],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "途中では輪を作らず全部の線で1つの輪にします",
      detail: "下の1の上に引いた線の左の端から1本先へ引きます",
    },
    introducedRuleId: "loop",
    choices: [{ targets: [8], candidateEdges: [8, 26, 31] }],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "線は先へつなげられる所にだけ引きます",
      detail: "いちばん下の2のまわりに線を2本引きます",
    },
    introducedRuleId: null,
    choices: [{ targets: [36, 17], candidateEdges: [36, 17, 13, 37] }],
    offStepMessage: {
      headline: "2の右に引くと線の上の端が行き止まりになります",
      detail: "ほかの所から先へつなげられる2本を選びます",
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

/** 選ばせる所。引き終えた組の辺と、引かない所に付けた × は除く。 */
export function listLoopPuzzleTutorialSelectableEdges(
  { choices }: LoopPuzzleTutorialStep,
  { session: { puzzleState } }: LoopPuzzleTutorialBoardState,
): number[] {
  return choices
    .filter(({ targets }) =>
      targets.some((edge) => puzzleState[edge] !== "line"),
    )
    .flatMap(({ targets, candidateEdges }) =>
      candidateEdges.filter(
        (edge) =>
          puzzleState[edge] === null ||
          (puzzleState[edge] === "cross" && targets.includes(edge)),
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
      message: `${clue}のまわりの線が数字より多くなっています`,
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
      message: "線が枝分かれしています",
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
      message: clueStates.includes("open")
        ? "線の足りない数字が残ったまま輪ができています"
        : "線が1つの輪になっていません",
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

const eraseLineDetail = "この線を押すと線を引かない印の×に変わります";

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
    return "線の足りない数字があるうちは輪を作らずに先へ引きます";
  }
  if (kinds.includes("dead-end")) {
    return "行き止まりになる所を避けて線を引きます";
  }
  return cell === null
    ? "線の端から先へ引ける所はもうここだけです"
    : `${loopPuzzleTutorialBoard.clues[cell]}のまわりで線を引ける所には全部引きます`;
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
        headline: "この線は答えにありません",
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
          detail:
            puzzleState[next.edge] === "cross"
              ? "この×の所を点から点へなぞって線に変えます"
              : "ここに線を引きます",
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

/** 引いた線が、引かない所なのに、ルールの違反としてはまだ盤面に出ないか。 */
function isOffStepLine(
  { choices }: LoopPuzzleTutorialStep,
  { puzzleState }: LoopPuzzleSession,
  edge: number,
): boolean {
  return (
    puzzleState[edge] === "line" &&
    isSelectable(choices, edge) &&
    !choices.some(({ targets }) => targets.includes(edge)) &&
    !inspectLoopPuzzleBoard(
      loopPuzzleTutorialBoard,
      puzzleState,
    ).clueStates.includes("over")
  );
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
  const offStep =
    step?.offStepMessage != null &&
    changedEdges.some((edge) => isOffStepLine(step, operated, edge));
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
  if (state.offStep && step.offStepMessage !== null) {
    return step.offStepMessage;
  }
  const crossed = listTargets(step).some(
    (edge) => state.session.puzzleState[edge] === "cross",
  );
  return crossed
    ? {
        headline: step.message.headline,
        detail: "線を引く所の×は押すと空白に戻ります",
      }
    : step.message;
}

function describeLoopPuzzleTutorialViolation(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): TutorialMessage {
  const violation = findLoopPuzzleTutorialViolation(situation, state);
  return {
    headline: violation?.message ?? "ルールに合わない線があります",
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
    purpose: "点を線でつないで1つの輪を作るパズルです",
    goalCaption: "数字を手がかりに線を引く所を決めていきます",
  },
  rules: [
    { id: "clue", label: "数字のまわりに数字と同じ本数の線を引きます" },
    { id: "path", label: "枝分かれや行き止まりが無いように線をつなげます" },
    { id: "loop", label: "全部の線で1つの輪を作ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの線も引いて1つの輪を作ります",
    detail: "最後の1本で輪ができて全部の数字も合うように引きます",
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
