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
  createLoopPuzzleSession,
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

/**
 * `targets` は引く線。`candidateEdges` は、その中から選ばせる辺で、`targets` を含む。
 * `offStepMessage` は、ルールには合うが、まだ決まらない辺を選んだときの一言。
 */
export type LoopPuzzleTutorialStep = TutorialStep<LoopPuzzleTutorialRuleId> & {
  kind: "trace" | "choose";
  targets: readonly number[];
  candidateEdges: readonly number[];
  offStepMessage: TutorialMessage | null;
};

export type LoopPuzzleTutorialBoardState = {
  session: LoopPuzzleSession;
  /** 直前の入力で変わった辺の知らせ。 */
  operations: readonly LoopPuzzleOperation[];
  /** 直前の手が、手順の辺の中の、まだ決まらない所だったか。 */
  offStep: boolean;
};

export type LoopPuzzleTutorialSituation = TutorialSituation<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialStep
>;

export type LoopPuzzleTutorialHint = { edge: number; message: TutorialMessage };

export const loopPuzzleTutorialBoard = parseLoopPuzzleBoard([
  "3.32",
  ".202",
  "3...",
  "..23",
]);

const solution = createLoopPuzzleEnclosingLines(
  loopPuzzleTutorialBoard,
  [0, 2, 4, 5, 6, 7, 8, 10, 11, 15],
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
      detail: "右端の印の点までなぞります",
    },
    introducedRuleId: null,
    targets: [29, 34],
    candidateEdges: [29, 34],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "数字のまわりに数字と同じ本数の線を引きます",
      detail: "0の上にある3のまわりに線を3本引きます",
    },
    introducedRuleId: "clue",
    targets: [22, 2, 23],
    candidateEdges: [22, 2, 23, 6],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "枝分かれや行き止まりが無いように線をつなげます",
      detail: "3を囲んだ線の両端から1本ずつ先へ引きます",
    },
    introducedRuleId: "path",
    targets: [5, 7],
    candidateEdges: [5, 7, 6, 27, 28],
    offStepMessage: null,
  },
  {
    kind: "choose",
    message: {
      headline: "角の点を線が通らないと左上の3のまわりは2本までになります",
      detail: "必ず線になる2本を引きます",
    },
    introducedRuleId: null,
    targets: [20, 0],
    candidateEdges: [20, 0, 21, 4],
    offStepMessage: {
      headline: "そこに線を引くかはまだ決まりません",
      detail: "左上の角の点を通る2本を引きます",
    },
  },
];

function isStepDone(
  { targets }: LoopPuzzleTutorialStep,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return targets.every((edge) => edgeStates[edge] === "line");
}

export function listLoopPuzzleTutorialRemainingTargets(
  step: LoopPuzzleTutorialStep,
  { session }: LoopPuzzleTutorialBoardState,
): number[] {
  return step.targets.filter((edge) => session.puzzleState[edge] !== "line");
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
      message: `${clue}のまわりの線が${edges.length}本になっています`,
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
    situation.step === null && state.session.status === "playing"
      ? lines.filter((edge) =>
          closesLoopPuzzleLoop(loopPuzzleTutorialBoard, puzzleState, edge),
        )
      : [];
  if (loopEdges.length > 0) {
    return {
      message: clueStates.includes("open")
        ? "線の足りない数字が残ったまま輪が閉じています"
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

const eraseLineDetail = "この線を押して引かない印の×に変えます";

function describeReading({
  kind,
  cell,
}: LoopPuzzleTutorialReading): string | null {
  const clue = cell === null ? null : loopPuzzleTutorialBoard.clues[cell];
  switch (kind) {
    case "clue":
      return `${clue}のまわりで線を引ける所はもうここだけです`;
    case "path":
      return "線の先をつなげられる所はもうここだけです";
    case "corner":
      return "角の3のまわりは角の点を通る2本が必ず線になります";
    case "loop":
      return null;
  }
}

const readingKinds = [
  "clue",
  "path",
  "corner",
  "loop",
] as const satisfies readonly LoopPuzzleTutorialReadingKind[];

/** 今の線から、伝えた読みで次に決まる線。輪を閉じない読みは、それが無いと進めないときだけ使う。 */
function findNextLine(
  lines: LoopPuzzleEdgeStates,
): { edge: number; headline: string } | null {
  for (const kinds of [readingKinds.slice(0, -1), readingKinds]) {
    const reading = readLoopPuzzleTutorialBoard(
      loopPuzzleTutorialBoard,
      lines,
      kinds,
    ).readings.find(({ state }) => state === "line");
    if (reading !== undefined) {
      const headline = kinds.includes("loop") ? null : describeReading(reading);
      return {
        edge: reading.edge,
        headline:
          headline ?? "数字に線が足りないうちは輪を閉じずに先へ引きます",
      };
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
              ? "この×をなぞって線に変えます"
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

function performLoopPuzzleTutorialAction(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
  action: LoopPuzzleTutorialAction,
): { state: LoopPuzzleTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const before = state.session.puzzleState;
  const session = operateSession(state.session, action);
  if (session === state.session) {
    return { state, outcome: "ignored" };
  }

  const changedEdges = session.puzzleState.flatMap((edgeState, edge) =>
    edgeState === before[edge] ? [] : [edge],
  );
  if (
    step !== null &&
    changedEdges.some((edge) => !step.candidateEdges.includes(edge))
  ) {
    return { state, outcome: "ignored" };
  }

  const next: LoopPuzzleTutorialBoardState = {
    session,
    operations: followLoopPuzzleOperations(
      state.operations,
      state.session,
      session,
    ),
    offStep: changedEdges.length === 0 && state.offStep,
  };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (findLoopPuzzleTutorialViolation(situation, next) !== null) {
    return { state: next, outcome: "violated" };
  }
  const drawsOffStep =
    step !== null &&
    changedEdges.some(
      (edge) =>
        session.puzzleState[edge] === "line" && !step.targets.includes(edge),
    );
  if (drawsOffStep) {
    return { state: { ...state, offStep: true }, outcome: "continued" };
  }
  return {
    state: next,
    outcome:
      step !== null && isStepDone(step, session.puzzleState)
        ? "stepped"
        : "continued",
  };
}

export function describeLoopPuzzleTutorialStep(
  step: LoopPuzzleTutorialStep,
  { offStep }: LoopPuzzleTutorialBoardState,
): TutorialMessage {
  return offStep ? (step.offStepMessage ?? step.message) : step.message;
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
    session: {
      ...createLoopPuzzleSession({ board: loopPuzzleTutorialBoard }, 0),
      puzzleState: edgeStates,
    },
    operations: [],
    offStep: false,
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
    goalCaption: "数字を見て線を引く所を決めていきます",
  },
  rules: [
    { id: "clue", label: "数字のまわりに数字と同じ本数の線を引きます" },
    { id: "path", label: "枝分かれや行き止まりが無いように線をつなげます" },
    { id: "loop", label: "全部の線で1つの輪を作ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの線も引いて1つの輪を作ります",
    detail: "全部の数字がまわりの線の本数と合ってから輪を閉じます",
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
