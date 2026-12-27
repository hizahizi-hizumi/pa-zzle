import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  haveSamePearlLoopEdges,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  getPearlLoopEdgeCells,
  type PearlLoopDirection,
} from "@/games/pearl-loop/puzzle/grid";
import {
  findPearlLoopPearlBreach,
  type PearlLoopPearlBreach,
} from "@/games/pearl-loop/puzzle/pearls";
import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import type { PearlLoopCycleDirection } from "@/games/pearl-loop/puzzle/transitions";
import {
  beginPearlLoopSessionStroke,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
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
  | { type: "cycle"; edge: number; direction: PearlLoopCycleDirection }
  | { type: "begin-stroke"; cell: number }
  | { type: "move-stroke"; cell: number }
  | { type: "end-stroke" }
  | { type: "press-cell" };

/** `trace` は、`direction` へなぞり始めるマス。`mark` は、糸を着けるマスか、通し方を決める真珠。 */
export type PearlLoopTutorialCellCue =
  | { cell: number; kind: "mark" }
  | { cell: number; kind: "trace"; direction: PearlLoopDirection };

/** 今の盤面で見せる一言と印。 */
type PearlLoopTutorialGuide = {
  message: TutorialMessage;
  cues: readonly PearlLoopTutorialCellCue[];
  /** 通し方を決める物と、選ぶ先のあるマス。 */
  reasonCells: readonly number[];
};

/** 引く糸の `path` は印に出さず、どこを通すかは遊ぶ人が決める。 */
type PearlLoopTutorialLesson = PearlLoopTutorialGuide & {
  path: readonly number[];
};

export type PearlLoopTutorialStep = TutorialStep<PearlLoopTutorialRuleId> &
  PearlLoopTutorialLesson & {
    /** 通し方を決める真珠。 */
    pearl?: number;
    /** 真珠の片側だけに糸を引いた後の一言。 */
    halfwayMessage?: TutorialMessage;
    /** 真珠を通した後、着くマスが残っている間に言うわけ。`until` の2つのマスの間に糸を引いたら言わない。 */
    remainingReason?: { detail: string; until?: readonly [number, number] };
    /** 手順に無い手に応える一言。 */
    offStepMessage: TutorialMessage;
  };

type PearlLoopTutorialFreePlayLesson = PearlLoopTutorialLesson & {
  /** この2つのマスの間に糸があれば、曲げる向きはもう決めてある。 */
  decidingCells?: readonly [number, number];
};

export type PearlLoopTutorialBoardState = {
  session: PearlLoopSession;
  /** 今の手順を始めたときの盤面。手順の間は、ここまでの糸を消させない。 */
  stepStart: PearlLoopEdgeStates;
  /** 手順に無い手に応えた後、盤面が変わるまで真。 */
  offStep: boolean;
  /** 手順に無い手に応えるたびに増える。 */
  offStepCount: number;
  /** 盤面が、操作の結果としてではなく元に戻って変わったか。 */
  returned: boolean;
  /** 違反の無い盤面が違反のある盤面に変わるたびに増える。 */
  violationCount: number;
  /** 終えた手順の結果を見せている間の一言。終える前に見せていた一言か、残さなかった分があることの知らせ。 */
  finishedMessage: TutorialMessage | null;
  /** 手順を終えたなぞりに、残さなかった分があるか。次の操作を始めるまで真。 */
  trimmed: boolean;
  /** 手順を終えて止まったなぞりの、指が今あるマス。指を離したら `null`。 */
  stoppedCell: number | null;
};

export type PearlLoopTutorialSituation = TutorialSituation<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep
>;

export type PearlLoopTutorialHint = PearlLoopTutorialGuide & {
  /** 押して×に変える糸の境目。 */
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
 * - 操作: 左の端から隣のマスへなぞる。
 * - 黒: 下の端の黒は、上と右にしか曲げられない。上のまっすぐ通した先で、操作で引いた糸につながる。
 * - 白: 下の端の白は横にしか通せず、手前はまっすぐ通ったので、次のマスで曲げる。
 * - 輪: 左の黒は右へ曲げる。上下のうち、下のマスはもう糸が2本出ているので、上へ曲げる。
 * - 読み: 左の端の白は縦にしか通せない。下のマスで曲がる先は、盤面の端と黒を通る糸で塞がっているので、上のマスで曲げる。
 */
const steps: readonly PearlLoopTutorialStep[] = [
  {
    message: {
      headline: "マスからマスへなぞると糸を引けます",
      detail: "左の端のマスから印のマスまでなぞります",
    },
    introducedRuleId: null,
    path: [cellAt(4, 1), cellAt(4, 2)],
    cues: [
      { cell: cellAt(4, 1), kind: "trace", direction: "right" },
      { cell: cellAt(4, 2), kind: "mark" },
    ],
    reasonCells: [],
    offStepMessage: {
      headline: "左の端のマスから\n右の印のマスまでなぞります",
      detail: null,
    },
  },
  {
    message: {
      headline: "黒い真珠では糸を曲げます\nすぐ前と次のマスはまっすぐ通します",
      detail: "糸の先から印のマスまでなぞります",
    },
    introducedRuleId: "black",
    path: [
      cellAt(4, 2),
      cellAt(5, 2),
      cellAt(6, 2),
      cellAt(6, 3),
      cellAt(6, 4),
    ],
    cues: [{ cell: cellAt(6, 4), kind: "mark" }],
    reasonCells: [],
    offStepMessage: {
      headline: "糸の先から黒い真珠を通って\n印のマスまでなぞります",
      detail: "黒い真珠では糸を曲げます",
    },
  },
  {
    message: {
      headline: "白い真珠では糸をまっすぐ通します\nすぐ前か次のマスで曲げます",
      detail: "白い真珠から印のマスまでなぞります",
    },
    introducedRuleId: "white",
    path: [cellAt(6, 4), cellAt(6, 5), cellAt(5, 5)],
    cues: [{ cell: cellAt(5, 5), kind: "mark" }],
    reasonCells: [],
    offStepMessage: {
      headline: "白い真珠から印のマスまでなぞります",
      detail: "白い真珠では糸をまっすぐ通します",
    },
  },
  {
    message: {
      headline: "枝分かれも行き止まりも無い\n1つの輪にします",
      detail: "もう糸が通っているマスを避けて\n印の黒い真珠に糸を通します",
    },
    introducedRuleId: "loop",
    path: [
      cellAt(1, 2),
      cellAt(2, 2),
      cellAt(3, 2),
      cellAt(3, 3),
      cellAt(3, 4),
    ],
    pearl: cellAt(3, 2),
    cues: [{ cell: cellAt(3, 2), kind: "mark" }],
    reasonCells: [],
    halfwayMessage: {
      headline: "黒い真珠で糸を曲げて\n2マス先までまっすぐ引きます",
      detail: null,
    },
    remainingReason: {
      detail: "黒い真珠のすぐ前と次のマスはまっすぐ通します",
    },
    offStepMessage: {
      headline: "印の黒い真珠に糸を通します",
      detail: "真珠で糸を曲げて\n曲げた両側へ2マスずつなぞります",
    },
  },
  {
    message: {
      headline: "印の白い真珠の下のマスは\n左が盤面の端で右には糸があります",
      detail: "上と下のうち曲げられるほうで曲げて\n白い真珠に糸を通します",
    },
    introducedRuleId: null,
    path: [
      cellAt(4, 1),
      cellAt(3, 1),
      cellAt(2, 1),
      cellAt(1, 1),
      cellAt(1, 2),
    ],
    pearl: cellAt(2, 1),
    cues: [{ cell: cellAt(2, 1), kind: "mark" }],
    reasonCells: [cellAt(1, 1), cellAt(3, 1), cellAt(3, 2)],
    halfwayMessage: {
      headline: "白い真珠の反対側まで\n糸をまっすぐ通します",
      detail: "上と下のうち曲げられるほうで曲げます",
    },
    remainingReason: {
      detail: "真珠の下のマスでは曲げられないので\n上のマスで曲げます",
      until: [cellAt(1, 1), cellAt(1, 2)],
    },
    offStepMessage: {
      headline: "印の白い真珠に糸を通します",
      detail: "真珠の下のマスでは曲げられないので\n上のマスで右へ曲げます",
    },
  },
];

/** 手を離した後に、伝えた決まりと読みで残りの糸が決まる順。 */
const freePlayLessons: readonly PearlLoopTutorialFreePlayLesson[] = [
  {
    message: {
      headline:
        "印の黒い真珠で糸を下へ曲げると\n右の端の真珠を残して輪が閉じます",
      detail: "右の端の真珠も通せるように\n糸を上へ曲げます",
    },
    path: [cellAt(3, 4), cellAt(3, 5), cellAt(2, 5), cellAt(1, 5)],
    cues: [{ cell: cellAt(3, 5), kind: "mark" }],
    reasonCells: [cellAt(3, 6)],
    decidingCells: [cellAt(3, 5), cellAt(2, 5)],
  },
  {
    message: {
      headline: "印のマスから左へ延ばすと\n行き止まりになります",
      detail: "右へ延ばします",
    },
    path: [cellAt(1, 5), cellAt(1, 6)],
    cues: [{ cell: cellAt(1, 5), kind: "mark" }],
    reasonCells: [
      cellAt(1, 3),
      cellAt(1, 4),
      cellAt(2, 3),
      cellAt(2, 4),
      cellAt(1, 6),
    ],
  },
  {
    message: {
      headline: "印の白い真珠の上のマスは\n左に糸があり右が盤面の端です",
      detail: "上では曲げずに下のマスで左へ曲げます",
    },
    path: [
      cellAt(1, 6),
      cellAt(2, 6),
      cellAt(3, 6),
      cellAt(4, 6),
      cellAt(4, 5),
    ],
    cues: [{ cell: cellAt(3, 6), kind: "mark" }],
    reasonCells: [cellAt(2, 5), cellAt(2, 6), cellAt(4, 6)],
    decidingCells: [cellAt(4, 6), cellAt(4, 5)],
  },
  {
    message: {
      headline: "印の2つのマスをつなぎます",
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
  { path }: { path: readonly number[] },
  edgeStates: PearlLoopEdgeStates,
): boolean {
  return listPathEdges(path).every((edge) => edgeStates[edge] === "thread");
}

/** 正しい糸を押して×にしたときは、その所へ糸を引き直せることを言う。 */
function mentionCrossOnPath(
  message: TutorialMessage,
  path: readonly number[],
  edgeStates: PearlLoopEdgeStates,
): TutorialMessage {
  return listPathEdges(path).some((edge) => edgeStates[edge] === "cross")
    ? { ...message, detail: "×の所もなぞると糸に変わります" }
    : message;
}

/** 手順の糸を途中まで引いたら、次にすることを言い、着くマスに印を付ける。手順に無い手には、今出ている印に合う一言で応える。 */
export function getPearlLoopTutorialStepGuide(
  step: PearlLoopTutorialStep,
  { session, offStep }: PearlLoopTutorialBoardState,
): PearlLoopTutorialGuide {
  // なぞっている間は、触る前の一言と印のままにする。
  const edgeStates =
    session.activeStroke?.edgeStatesBefore ?? session.puzzleState;
  const guide = findStepGuide(step, edgeStates, offStep);
  return {
    ...guide,
    message: mentionCrossOnPath(guide.message, step.path, edgeStates),
  };
}

function findStepGuide(
  step: PearlLoopTutorialStep,
  edgeStates: PearlLoopEdgeStates,
  offStep: boolean,
): PearlLoopTutorialGuide {
  const { path, pearl, halfwayMessage, remainingReason } = step;
  const pieces = path.slice(1).map((cell, index) => [path[index]!, cell]);
  const drawnPieces = pieces.filter((piece) =>
    isPathDrawn({ path: piece }, edgeStates),
  );
  const sideCount = drawnPieces.filter((piece) =>
    piece.some((cell) => cell === pearl),
  ).length;

  if (remainingReason && sideCount === 2) {
    const { detail, until } = remainingReason;
    const ends = [path[0]!, path.at(-1)!];
    return {
      message: {
        headline: "印のマスまで糸を延ばします",
        detail:
          until && isPathDrawn({ path: until }, edgeStates) ? null : detail,
      },
      cues: ends
        .filter((end) => !drawnPieces.some((piece) => piece.includes(end)))
        .map((cell) => ({ cell, kind: "mark" })),
      reasonCells: [],
    };
  }
  if (offStep) {
    return { ...step, message: step.offStepMessage };
  }
  return halfwayMessage && sideCount === 1
    ? { ...step, message: halfwayMessage }
    : step;
}

/** `path` の始めの側で、糸がまだ無い所の両端のマス。 */
function findFirstGap(
  path: readonly number[],
  edgeStates: PearlLoopEdgeStates,
): number[] {
  const edges = listPathEdges(path);
  const start = edges.findIndex((edge) => edgeStates[edge] !== "thread");
  const drawnAfter = edges.findIndex(
    (edge, index) => index > start && edgeStates[edge] === "thread",
  );
  const end = drawnAfter === -1 ? edges.length : drawnAfter;
  return [path[start]!, path[end]!];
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
      const branching = status.branchingCells.includes(cell);
      return pearl === null ||
        (earnedRuleIds.includes(pearl) && (loopEarned || !branching))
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

function getUnsolvedOutcome(
  situation: PearlLoopTutorialSituation,
  edgeStates: PearlLoopEdgeStates,
): TutorialMoveOutcome {
  return hasVisibleViolation(situation, edgeStates) ? "violated" : "continued";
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

const FIX_DETAIL = "印の糸を押すと\n糸を通さない所を示す×に変わります";

/** 答えに無い糸があればそれを×に変える所、無ければ次に通し方が決まる所を示す。 */
export function findPearlLoopTutorialHint({
  session: { puzzleState },
}: PearlLoopTutorialBoardState): PearlLoopTutorialHint | null {
  const fixEdge = findOffSolutionThread(puzzleState);
  if (fixEdge !== null) {
    return {
      message: {
        headline: "ここには糸を通しません",
        detail: FIX_DETAIL,
      },
      cues: [],
      reasonCells: [],
      fixEdge,
    };
  }
  const lessons: readonly PearlLoopTutorialFreePlayLesson[] = [
    ...steps,
    ...freePlayLessons,
  ];
  const lesson = lessons.find(
    (candidate) => !isPathDrawn(candidate, puzzleState),
  );
  if (lesson === undefined) {
    return null;
  }
  const { path, decidingCells, message, cues, reasonCells } = lesson;
  return decidingCells && isPathDrawn({ path: decidingCells }, puzzleState)
    ? {
        message: mentionCrossOnPath(
          {
            headline: "印の2つのマスの間に糸を引きます",
            detail: "途切れた所をつないで1つの輪にします",
          },
          path,
          puzzleState,
        ),
        cues: findFirstGap(path, puzzleState).map((cell) => ({
          cell,
          kind: "mark",
        })),
        reasonCells: [],
        fixEdge: null,
      }
    : {
        message: mentionCrossOnPath(message, path, puzzleState),
        cues,
        reasonCells,
        fixEdge: null,
      };
}

const TRIMMED_MESSAGE: TutorialMessage = {
  headline: "ここで引く糸だけを残しました",
  detail: "続きは次の案内に合わせて引きます",
};

function operateSession(
  session: PearlLoopSession,
  action: Exclude<PearlLoopTutorialAction, { type: "press-cell" }>,
): PearlLoopSession {
  const operatedAt = session.startedAt;
  switch (action.type) {
    case "cycle":
      return cyclePearlLoopSessionEdge(
        session,
        action.edge,
        action.direction,
        operatedAt,
      );
    case "begin-stroke":
      return beginPearlLoopSessionStroke(session, action.cell);
    case "move-stroke":
      return movePearlLoopSessionStroke(session, action.cell, operatedAt);
    case "end-stroke":
      return endPearlLoopSessionStroke(session);
  }
}

/**
 * `edgeStates` から、手順を始めたときの糸と手順の糸のほかに引いた糸を除く。×は、糸を押すと付くので、付け外ししたままにする。
 * 決まりを全部伝えた後は、手を離した後に引く正しい糸も、先に引いたものとして残す。
 */
function keepAcceptedThreads(
  { earnedRuleIds }: PearlLoopTutorialSituation,
  { path }: PearlLoopTutorialStep,
  stepStart: PearlLoopEdgeStates,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopEdgeStates {
  const acceptedEdges = new Set([
    ...listPathEdges(path),
    ...(earnedRuleIds.includes("loop")
      ? freePlayLessons.flatMap((lesson) => listPathEdges(lesson.path))
      : []),
  ]);
  return edgeStates.map(function keepAccepted(state, edge) {
    const started = stepStart[edge] ?? null;
    return started === "thread" ||
      (state === "thread" && !acceptedEdges.has(edge))
      ? started
      : state;
  });
}

function withPuzzleState(
  session: PearlLoopSession,
  puzzleState: PearlLoopEdgeStates,
): PearlLoopSession {
  return {
    ...session,
    puzzleState: haveSamePearlLoopEdges(session.puzzleState, puzzleState)
      ? session.puzzleState
      : puzzleState,
  };
}

/** 答えに無い糸を足したか。 */
function addsMistake(
  before: PearlLoopEdgeStates,
  after: PearlLoopEdgeStates,
): boolean {
  return after.some(
    (state, edge) => state !== before[edge] && isOffSolutionThread(after, edge),
  );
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
      keepAcceptedThreads(situation, step, stepStart, operated.puzzleState),
    );
    const trimmed = operated.puzzleState.some(
      (edgeState, edge) =>
        edgeState === "thread" && session.puzzleState[edge] !== "thread",
    );
    return {
      state: {
        ...state,
        session,
        stepStart: session.puzzleState,
        offStep: false,
        returned: false,
        finishedMessage: trimmed
          ? TRIMMED_MESSAGE
          : getPearlLoopTutorialStepGuide(step, state).message,
        trimmed,
        stoppedCell: operated.activeStroke?.cells.at(-1) ?? null,
      },
      outcome: isPearlLoopSolved(pearlLoopTutorialBoard, session.puzzleState)
        ? "solved"
        : "stepped",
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
      outcome: getUnsolvedOutcome(situation, operated.puzzleState),
    };
  }

  const before =
    state.session.activeStroke?.edgeStatesBefore ?? state.session.puzzleState;
  const violatedBefore = hasVisibleViolation(situation, before);
  const withStepStart = operated.puzzleState.map((edgeState, edge) =>
    stepStart[edge] === "thread" ? "thread" : edgeState,
  );
  if (hasVisibleViolation(situation, withStepStart)) {
    // 違反を直している間に足した違う糸は残さず、直す所の印で応える。
    const added = violatedBefore && addsMistake(before, withStepStart);
    return {
      state: {
        ...state,
        session: withPuzzleState(operated, added ? before : withStepStart),
        offStep: added || (state.offStep && !changed),
        offStepCount: state.offStepCount + (added ? 1 : 0),
        returned: added || (state.returned && !changed),
      },
      outcome: "violated",
    };
  }

  const kept = keepAcceptedThreads(
    situation,
    step,
    stepStart,
    operated.puzzleState,
  );
  // 違反を直している途中なら、残りの違う糸も一緒に消し、手順の外の手としては応えない。
  const strayed =
    !haveSamePearlLoopEdges(kept, operated.puzzleState) && !violatedBefore;
  return {
    state: {
      ...state,
      session: withPuzzleState(
        operated,
        strayed && addsMistake(before, operated.puzzleState) ? before : kept,
      ),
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
    outcome: getUnsolvedOutcome(situation, operated.puzzleState),
  };
}

/** 本番と同じくマスの真ん中を押しても盤面は変わらないが、手順の間は、今することを示し直して応える。 */
function performCellPress(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
): PerformedAction {
  if (situation.step === null) {
    return { state, outcome: "ignored" };
  }
  return {
    state: {
      ...state,
      offStep: true,
      offStepCount: state.offStepCount + 1,
    },
    outcome: getUnsolvedOutcome(situation, state.session.puzzleState),
  };
}

/** 手順の糸を引き終えて止まったなぞりを、指を離さずに続けた。糸は延びないので、糸の無い所へ出たら、残さなかったことを知らせる。 */
function continueStoppedStroke(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
  stoppedCell: number,
  cell: number,
): PerformedAction {
  const { puzzleState } = state.session;
  const edge = findPearlLoopEdgeBetween(
    pearlLoopTutorialBoard,
    stoppedCell,
    cell,
  );
  const drawn = edge !== null && puzzleState[edge] === "thread";
  return {
    state: {
      ...state,
      stoppedCell: cell,
      ...(!drawn && { finishedMessage: TRIMMED_MESSAGE, trimmed: true }),
    },
    outcome: getUnsolvedOutcome(situation, puzzleState),
  };
}

function releaseStoppedStroke(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
): PerformedAction {
  return {
    state: { ...state, stoppedCell: null },
    outcome: getUnsolvedOutcome(situation, state.session.puzzleState),
  };
}

/** 終えた手順の結果を見せている間の手には、次の手順の手として応えない。次の手順の一言を必ず見せるため。 */
export function forgetPearlLoopTutorialOffStep(
  state: PearlLoopTutorialBoardState,
): PearlLoopTutorialBoardState {
  return state.offStep ? { ...state, offStep: false } : state;
}

function performPearlLoopTutorialAction(
  situation: PearlLoopTutorialSituation,
  state: PearlLoopTutorialBoardState,
  action: PearlLoopTutorialAction,
): PerformedAction {
  const settled = { ...state, trimmed: false, stoppedCell: null };
  if (action.type === "press-cell") {
    return performCellPress(situation, settled);
  }
  if (state.stoppedCell !== null) {
    if (action.type === "move-stroke") {
      return continueStoppedStroke(
        situation,
        state,
        state.stoppedCell,
        action.cell,
      );
    }
    if (action.type === "end-stroke") {
      return releaseStoppedStroke(situation, state);
    }
  }
  const operated = operateSession(state.session, action);
  if (operated === state.session) {
    return { state, outcome: "ignored" };
  }
  const { state: next, outcome } = applyOperation(situation, settled, operated);
  const violatedAnew =
    outcome === "violated" &&
    !hasVisibleViolation(situation, state.session.puzzleState);
  return {
    state: {
      ...next,
      violationCount: state.violationCount + (violatedAnew ? 1 : 0),
    },
    outcome,
  };
}

const BRANCHING_HEADLINE = "糸が枝分かれしています";

type PearlLoopTutorialViolation = {
  headline: string;
  cells: readonly number[];
};

const breachHeadlines = {
  branched: BRANCHING_HEADLINE,
  "black-straight": "黒い真珠で糸が曲がっていません",
  "black-turned-beside": "黒い真珠のすぐ前か次のマスで\n糸が曲がっています",
  "white-turned": "白い真珠で糸が曲がっています",
  "white-straight-beside":
    "白い真珠のすぐ前のマスでも\n次のマスでも糸が曲がっていません",
} as const satisfies Record<PearlLoopPearlBreach, string>;

function findVisibleViolation(
  situation: PearlLoopTutorialSituation,
  { session: { puzzleState } }: PearlLoopTutorialBoardState,
): PearlLoopTutorialViolation {
  const { pearlStates, branchingCells, prematureLoops } =
    getPearlLoopTutorialBoardStatus(situation, puzzleState);
  if (branchingCells.length > 0) {
    return { headline: BRANCHING_HEADLINE, cells: branchingCells };
  }
  const brokenCell = pearlStates.indexOf("broken");
  const breach = findPearlLoopPearlBreach(
    pearlLoopTutorialBoard,
    puzzleState,
    brokenCell,
  );
  if (breach !== null) {
    const neighbors = puzzleState.flatMap(
      function getThreadNeighbor(state, edge) {
        const cells = getPearlLoopEdgeCells(pearlLoopTutorialBoard, edge);
        return state === "thread" && cells.includes(brokenCell) ? cells : [];
      },
    );
    return {
      headline: breachHeadlines[breach],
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
    finishedMessage: null,
    trimmed: false,
    stoppedCell: null,
  };
}

export const pearlLoopTutorial: Tutorial<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialStep,
  PearlLoopTutorialBoardState,
  PearlLoopTutorialAction
> = {
  intro: {
    purpose: "真珠を糸でつないで\n1つの輪を作るパズルです",
    goalCaption: "全部の真珠を通る1つの輪を作ります",
  },
  rules: [
    {
      id: "black",
      label: "黒い真珠では糸を曲げて真珠のすぐ前と次のマスはまっすぐ通す",
    },
    {
      id: "white",
      label: "白い真珠では糸をまっすぐ通して真珠のすぐ前か次のマスで曲げる",
    },
    {
      id: "loop",
      label: "枝分かれも行き止まりも無い1つの輪で全部の真珠をつなぐ",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの糸を引いて1つの輪にします",
    detail:
      "盤面の端や糸のそばの真珠から見て\n通し方が1つに決まる所へ糸を引きます",
  },
  completion: {
    home: {
      headline: "輪ができました",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "輪ができました",
      detail: "プレイ中の盤面と同じルールです",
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
