import {
  BRIDGES_MAXIMUM_BRIDGE_COUNT,
  type BridgesBoard,
  getBridgesNetwork,
  parseBridgesBoard,
} from "@/games/bridges/puzzle/board";
import {
  type BridgesIslandStatus,
  countBridgesIslandBridges,
  isBridgesSolved,
  listBridgesIslandStatuses,
} from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { cycleBridgesEdge } from "@/games/bridges/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type BridgesTutorialRuleId = "count" | "double" | "cross";

export type BridgesTutorialAction = { type: "cycle"; edge: number };

export type BridgesTutorialTarget = { edge: number; count: BridgeCount };

export type BridgesTutorialStep = TutorialStep<BridgesTutorialRuleId> & {
  targets: readonly BridgesTutorialTarget[];
  island: number | null;
  pointed: boolean;
  midwayMessage: TutorialMessage | null;
  offStepMessage: TutorialMessage;
  blockedDetail: string | null;
};

export type BridgesTutorialReason = {
  islands: readonly number[];
  edges: readonly number[];
};

export type BridgesTutorialMove =
  | { kind: "changed"; edge: number; previous: BridgeCount; fitsStep: boolean }
  | { kind: "blocked"; edge: number; crossingEdges: readonly number[] };

export type BridgesTutorialBoardState = {
  bridges: readonly BridgeCount[];
  /** 同じ辺への合図をやり直す目印に使う。 */
  moveCount: number;
  lastMove: BridgesTutorialMove | null;
};

export type BridgesTutorialSituation = TutorialSituation<
  BridgesTutorialRuleId,
  BridgesTutorialStep
>;

const board: BridgesBoard = parseBridgesBoard([
  "4.5..1",
  "....1.",
  "3....2",
  "..6.3.",
  "......",
  "1.3..3",
]);

const network = getBridgesNetwork(board);

function islandAt(oneBasedRow: number, oneBasedColumn: number): number {
  const island = board.islands.findIndex(
    (candidate) =>
      candidate.row === oneBasedRow - 1 &&
      candidate.column === oneBasedColumn - 1,
  );
  if (island < 0) {
    throw new RangeError(
      `No Bridges tutorial island at ${oneBasedRow}:${oneBasedColumn}`,
    );
  }
  return island;
}

function edgeBetween(
  [oneBasedFromRow, oneBasedFromColumn]: readonly [number, number],
  [oneBasedToRow, oneBasedToColumn]: readonly [number, number],
): number {
  const from = islandAt(oneBasedFromRow, oneBasedFromColumn);
  const to = islandAt(oneBasedToRow, oneBasedToColumn);
  const edge = network.edges.findIndex(
    (candidate) => candidate.from === from && candidate.to === to,
  );
  if (edge < 0) {
    throw new RangeError(
      `No Bridges tutorial edge between ${oneBasedFromRow}:${oneBasedFromColumn} and ${oneBasedToRow}:${oneBasedToColumn}`,
    );
  }
  return edge;
}

const solvedBridgeCounts: readonly (readonly [
  readonly [number, number],
  readonly [number, number],
  BridgeCount,
])[] = [
  [[1, 1], [1, 3], 2],
  [[1, 1], [3, 1], 2],
  [[1, 3], [1, 6], 1],
  [[1, 3], [4, 3], 2],
  [[2, 5], [4, 5], 1],
  [[3, 1], [6, 1], 1],
  [[3, 6], [6, 6], 2],
  [[4, 3], [4, 5], 2],
  [[4, 3], [6, 3], 2],
  [[6, 3], [6, 6], 1],
];

const solvedBridges: readonly BridgeCount[] = network.edges.map((_, edge) => {
  const solved = solvedBridgeCounts.find(
    ([from, to]) => edgeBetween(from, to) === edge,
  );
  return solved?.[2] ?? 0;
});

const emptyBridges: readonly BridgeCount[] = network.edges.map(() => 0);

const steps: readonly BridgesTutorialStep[] = [
  {
    message: {
      headline: "島と島の間をタップして橋を架けます",
      detail: null,
    },
    introducedRuleId: null,
    targets: [{ edge: edgeBetween([2, 5], [4, 5]), count: 1 }],
    island: null,
    pointed: true,
    midwayMessage: null,
    offStepMessage: {
      headline: "島と島の間をタップして橋を架けます",
      detail: null,
    },
    blockedDetail: null,
  },
  {
    message: {
      headline: "島からは数字と同じ本数\n橋が出ます",
      detail: "緑の島は本数がそろっています",
    },
    introducedRuleId: "count",
    targets: [{ edge: edgeBetween([4, 3], [4, 5]), count: 2 }],
    island: islandAt(4, 5),
    pointed: false,
    midwayMessage: {
      headline: "もう一度タップして橋を2本にします",
      detail: "上の1の島はもう足りています",
    },
    offStepMessage: {
      headline: "上の1の島とつないだ3の島に残りの橋を架けます",
      detail: "緑の島は本数がそろっています",
    },
    blockedDetail: null,
  },
  {
    message: {
      headline: "島と島の間には\n橋を2本まで架けられます",
      detail: "左上の4の島から橋を架けられる島は2つです",
    },
    introducedRuleId: "double",
    targets: [
      { edge: edgeBetween([1, 1], [1, 3]), count: 2 },
      { edge: edgeBetween([1, 1], [3, 1]), count: 2 },
    ],
    island: islandAt(1, 1),
    pointed: false,
    midwayMessage: null,
    offStepMessage: {
      headline: "左上の4の島から橋を架けます",
      detail: "左上の4の島から橋を架けられる島は2つです",
    },
    blockedDetail: null,
  },
  {
    message: {
      headline: "橋どうしが交差しないように架けます",
      detail: "左の3の島にあと1本架けます",
    },
    introducedRuleId: "cross",
    targets: [{ edge: edgeBetween([3, 1], [6, 1]), count: 1 }],
    island: islandAt(3, 1),
    pointed: false,
    midwayMessage: null,
    offStepMessage: {
      headline: "左の3の島にあと1本架けます",
      detail: "右へ架けると縦の橋と交差します",
    },
    blockedDetail: "左の3の島からはほかの島へ架けます",
  },
  {
    message: {
      headline: "右下の3の島は片方の島へ架けるだけでは本数が足りません",
      detail: "両方の島に1本ずつ架けます",
    },
    introducedRuleId: null,
    targets: [
      { edge: edgeBetween([3, 6], [6, 6]), count: 1 },
      { edge: edgeBetween([6, 3], [6, 6]), count: 1 },
    ],
    island: islandAt(6, 6),
    pointed: false,
    midwayMessage: null,
    offStepMessage: {
      headline: "右下の3の島から両方の島へ1本ずつ架けます",
      detail: null,
    },
    blockedDetail: "右下の3の島から両方の島へ架けます",
  },
];

function getOtherIsland(edge: number, island: number): number {
  const { from, to } = network.edges[edge]!;
  return from === island ? to : from;
}

function isBlocked(bridges: readonly BridgeCount[], edge: number): boolean {
  return (
    bridges[edge] === 0 &&
    network.crossingEdges[edge]!.some((crossing) => bridges[crossing]! > 0)
  );
}

function findRoom(
  bridges: readonly BridgeCount[],
  ruleIds: readonly BridgesTutorialRuleId[],
  counts: readonly number[],
  island: number,
  edge: number,
): number {
  const other = getOtherIsland(edge, island);
  const limits = [
    board.islands[island]!.clue - counts[island]!,
    board.islands[other]!.clue - counts[other]!,
    ...(ruleIds.includes("double")
      ? [BRIDGES_MAXIMUM_BRIDGE_COUNT - bridges[edge]!]
      : []),
    ...(ruleIds.includes("cross") && isBlocked(bridges, edge) ? [0] : []),
  ];
  return Math.max(0, Math.min(...limits));
}

export type BridgesTutorialRead = "single" | "shortfall";

type BridgesDeduction = {
  edge: number;
  island: number;
  minimum: number;
  read: BridgesTutorialRead;
};

/**
 * 島 `island` の数字の残りから、ほかの辺に架けられる分を引いて足りない分を、それぞれの辺に要る本数とみなす。
 * 数字と同じ本数のルールを手に入れるまでは、何も決まらない。
 */
function deduceFromIsland(
  bridges: readonly BridgeCount[],
  ruleIds: readonly BridgesTutorialRuleId[],
  island: number,
): BridgesDeduction[] {
  if (!ruleIds.includes("count")) {
    return [];
  }
  const counts = countBridgesIslandBridges(board, { bridges });
  const need = board.islands[island]!.clue - counts[island]!;
  if (need <= 0) {
    return [];
  }
  const edges = network.islandEdges[island]!;
  const rooms = edges.map((edge) =>
    findRoom(bridges, ruleIds, counts, island, edge),
  );
  const total = rooms.reduce((sum, room) => sum + room, 0);
  const openCount = rooms.filter((room) => room > 0).length;
  return edges.flatMap((edge, index) => {
    const added = Math.min(need - (total - rooms[index]!), rooms[index]!);
    return added > 0
      ? [
          {
            edge,
            island,
            minimum: bridges[edge]! + added,
            read: openCount === 1 ? "single" : "shortfall",
          },
        ]
      : [];
  });
}

function listDeductions(
  bridges: readonly BridgeCount[],
  ruleIds: readonly BridgesTutorialRuleId[],
): BridgesDeduction[] {
  return board.islands.flatMap((_, island) =>
    deduceFromIsland(bridges, ruleIds, island),
  );
}

function getIslandReason(
  bridges: readonly BridgeCount[],
  island: number,
): BridgesTutorialReason {
  const edges = network.islandEdges[island]!;
  const blockingEdges = edges.flatMap((edge) =>
    isBlocked(bridges, edge)
      ? network.crossingEdges[edge]!.filter(
          (crossing) => bridges[crossing]! > 0,
        )
      : [],
  );
  return {
    islands: [island, ...edges.map((edge) => getOtherIsland(edge, island))],
    edges: [...new Set([...edges, ...blockingEdges])],
  };
}

function findTarget(
  step: BridgesTutorialStep,
  edge: number,
): BridgesTutorialTarget | undefined {
  return step.targets.find((target) => target.edge === edge);
}

function isStepDone(
  step: BridgesTutorialStep,
  bridges: readonly BridgeCount[],
): boolean {
  return step.targets.every(({ edge, count }) => bridges[edge]! >= count);
}

function listOverIslands(bridges: readonly BridgeCount[]): number[] {
  return listBridgesIslandStatuses(board, { bridges }).flatMap(
    (status, island) => (status === "over" ? [island] : []),
  );
}

function startBridgesTutorial(): BridgesTutorialBoardState {
  return { bridges: emptyBridges, moveCount: 0, lastMove: null };
}

function getBridgesTutorialGoal(): BridgesTutorialBoardState {
  return { bridges: solvedBridges, moveCount: 0, lastMove: null };
}

function performBridgesTutorialAction(
  { step, earnedRuleIds }: BridgesTutorialSituation,
  state: BridgesTutorialBoardState,
  { edge }: BridgesTutorialAction,
): { state: BridgesTutorialBoardState; outcome: TutorialMoveOutcome } {
  const current = state.bridges[edge];
  if (current === undefined) {
    return { state, outcome: "ignored" };
  }
  const change = cycleBridgesEdge(board, { bridges: state.bridges }, edge);
  if (change.kind === "blocked") {
    return {
      state: {
        ...state,
        moveCount: state.moveCount + 1,
        lastMove: {
          kind: "blocked",
          edge,
          crossingEdges: change.crossingEdges,
        },
      },
      outcome: earnedRuleIds.includes("cross") ? "violated" : "continued",
    };
  }
  const target = step === null ? undefined : findTarget(step, edge);
  if (step !== null && (target === undefined || current >= target.count)) {
    return { state, outcome: "ignored" };
  }

  const { bridges } = change.state;
  const fitsStep = target !== undefined && bridges[edge] === target.count;
  const next: BridgesTutorialBoardState = {
    bridges,
    moveCount: state.moveCount + 1,
    lastMove: { kind: "changed", edge, previous: current, fitsStep },
  };
  if (isBridgesSolved(board, { bridges })) {
    return { state: next, outcome: "solved" };
  }
  if (listOverIslands(bridges).length > 0) {
    return { state: next, outcome: "violated" };
  }
  return {
    state: next,
    outcome:
      step !== null && isStepDone(step, bridges) ? "stepped" : "continued",
  };
}

export type BridgesTutorialFix = {
  edge: number;
  count: BridgeCount;
  tapCount: number;
};

function getTapCount(from: BridgeCount, to: BridgeCount): number {
  return (
    (to - from + BRIDGES_MAXIMUM_BRIDGE_COUNT + 1) %
    (BRIDGES_MAXIMUM_BRIDGE_COUNT + 1)
  );
}

export function findBridgesTutorialFix({
  bridges,
  lastMove,
}: BridgesTutorialBoardState): BridgesTutorialFix | null {
  const overIslands = listOverIslands(bridges);
  if (overIslands.length === 0) {
    return null;
  }
  if (lastMove?.kind === "changed") {
    const { from, to } = network.edges[lastMove.edge]!;
    if (overIslands.includes(from) || overIslands.includes(to)) {
      const count = Math.min(
        lastMove.previous,
        solvedBridges[lastMove.edge]!,
      ) as BridgeCount;
      return {
        edge: lastMove.edge,
        count,
        tapCount: getTapCount(bridges[lastMove.edge]!, count),
      };
    }
  }
  const mistakenEdge = overIslands
    .flatMap((island) => network.islandEdges[island]!)
    .find((edge) => bridges[edge]! > solvedBridges[edge]!);
  if (mistakenEdge === undefined) {
    return null;
  }
  return {
    edge: mistakenEdge,
    count: solvedBridges[mistakenEdge]!,
    tapCount: getTapCount(bridges[mistakenEdge]!, solvedBridges[mistakenEdge]!),
  };
}

function describeFix({ count, tapCount }: BridgesTutorialFix): string {
  const result = count === 0 ? "外れます" : `${count}本に戻ります`;
  return tapCount === 1
    ? `あと1回タップで${result}`
    : `あと${tapCount}回タップで${result}`;
}

function describeBridgesTutorialViolation(
  { step }: BridgesTutorialSituation,
  state: BridgesTutorialBoardState,
): TutorialMessage {
  const { bridges, lastMove } = state;
  if (lastMove?.kind === "blocked") {
    return {
      headline: "ここに架けるとほかの橋と交差します",
      detail: step?.blockedDetail ?? null,
    };
  }
  const overIslands = listOverIslands(bridges);
  const touched =
    lastMove === null
      ? []
      : [network.edges[lastMove.edge]!.from, network.edges[lastMove.edge]!.to];
  const island =
    overIslands.find((candidate) => touched.includes(candidate)) ??
    overIslands[0];
  const fix = findBridgesTutorialFix(state);
  return {
    headline:
      island === undefined
        ? "橋が数字より\n多く出ています"
        : `${board.islands[island]!.clue}の島から橋が\n数字より多く出ています`,
    detail: fix === null ? null : describeFix(fix),
  };
}

export function getBridgesTutorialIslandStatuses({
  bridges,
}: BridgesTutorialBoardState): BridgesIslandStatus[] {
  return listBridgesIslandStatuses(board, { bridges });
}

export function describeBridgesTutorialStep(
  step: BridgesTutorialStep,
  { bridges }: BridgesTutorialBoardState,
): TutorialMessage {
  const midway = step.targets.some(
    ({ edge, count }) => bridges[edge]! > 0 && bridges[edge]! < count,
  );
  return midway ? (step.midwayMessage ?? step.message) : step.message;
}

export function getBridgesTutorialStepEdges(
  { step }: BridgesTutorialSituation,
  { bridges }: BridgesTutorialBoardState,
): readonly number[] {
  if (step === null || !step.pointed) {
    return [];
  }
  return step.targets.flatMap(({ edge, count }) =>
    bridges[edge]! < count ? [edge] : [],
  );
}

export function getBridgesTutorialStepReason(
  { step }: BridgesTutorialSituation,
  { bridges }: BridgesTutorialBoardState,
): BridgesTutorialReason | null {
  if (step?.island == null) {
    return null;
  }
  // 手順の辺を空けた盤面で求め、架けた後も、架ける前と同じ島と橋を見せ続ける。
  const cleared = step.targets.reduce<readonly BridgeCount[]>(
    (current, { edge }) => current.with(edge, 0),
    bridges,
  );
  return getIslandReason(cleared, step.island);
}

export type BridgesTutorialHint = {
  edge: number;
  read: BridgesTutorialRead | "mistake";
  island: number | null;
  reason: BridgesTutorialReason | null;
  count: BridgeCount;
  tapCount: number;
};

/**
 * 手を離した後に求められたとき示す手がかり。無ければ `null`。
 * 解より多く架けた橋があれば、行き止まりへ導かないよう、その橋を外す手がかりを先に示す。
 * 無ければ、今の盤面と手に入れたルールだけで橋が要ると決まる辺を、行き先が1つしかない島から先に示す。
 */
export function findBridgesTutorialHint(
  { earnedRuleIds }: BridgesTutorialSituation,
  { bridges }: BridgesTutorialBoardState,
): BridgesTutorialHint | null {
  // 解は1つなので、解より多く架けた橋が1本でもあれば、ルールで決まる手を続けても解けない。先にその橋を示す。
  const mistakenEdge = bridges.findIndex(
    (current, edge) => current > solvedBridges[edge]!,
  );
  if (mistakenEdge >= 0) {
    return {
      edge: mistakenEdge,
      read: "mistake",
      island: null,
      reason: null,
      count: solvedBridges[mistakenEdge]!,
      tapCount: getTapCount(
        bridges[mistakenEdge]!,
        solvedBridges[mistakenEdge]!,
      ),
    };
  }
  const deductions = listDeductions(bridges, earnedRuleIds);
  const deduction =
    deductions.find(({ read }) => read === "single") ?? deductions[0];
  return deduction
    ? {
        edge: deduction.edge,
        read: deduction.read,
        island: deduction.island,
        reason: getIslandReason(bridges, deduction.island),
        count: deduction.minimum as BridgeCount,
        tapCount: getTapCount(
          bridges[deduction.edge]!,
          deduction.minimum as BridgeCount,
        ),
      }
    : null;
}

export function describeBridgesTutorialHint({
  read,
  island,
  count,
  tapCount,
}: BridgesTutorialHint): TutorialMessage {
  const clue = island === null ? null : board.islands[island]!.clue;
  switch (read) {
    case "single":
      return {
        headline: `${clue}の島から橋を架けられるのはもうここだけです`,
        detail: `ここに${count}本架けます`,
      };
    case "shortfall":
      return {
        headline: `${clue}の島はほかの島へ架けるだけでは本数が足りません`,
        detail: `ここに${count}本は架けます`,
      };
    case "mistake":
      return {
        headline: "この橋を外すと\n続きが解けます",
        detail: describeFix({ edge: -1, count, tapCount }),
      };
  }
}

export function describeBridgesTutorialOffStep(
  step: BridgesTutorialStep,
  { bridges }: BridgesTutorialBoardState,
  edge: number | null,
): TutorialMessage {
  const target = edge === null ? undefined : findTarget(step, edge);
  if (
    target !== undefined &&
    bridges[target.edge]! >= BRIDGES_MAXIMUM_BRIDGE_COUNT
  ) {
    return {
      headline: "島と島の間には\n橋を2本まで架けられます",
      detail: step.offStepMessage.detail,
    };
  }
  return step.offStepMessage;
}

export const BRIDGES_TUTORIAL_PROGRESS_STEP_COUNT =
  solvedBridges.reduce<number>((total, count) => total + count, 0);

export function getBridgesTutorialProgressRatio({
  bridges,
}: BridgesTutorialBoardState): number {
  const fitted = bridges.reduce<number>(
    (total, count, edge) => total + Math.min(count, solvedBridges[edge]!),
    0,
  );
  return fitted / BRIDGES_TUTORIAL_PROGRESS_STEP_COUNT;
}

export const BRIDGES_TUTORIAL_BOARD = board;

export const bridgesTutorial: Tutorial<
  BridgesTutorialRuleId,
  BridgesTutorialStep,
  BridgesTutorialBoardState,
  BridgesTutorialAction
> = {
  intro: {
    purpose: "島と島の間に橋を架けて全部の島を1つにつなぐパズルです",
    goalCaption: "島の数字の数だけ\n橋を架けます",
  },
  rules: [
    { id: "count", label: "島からは数字と同じ本数の橋が出ます" },
    { id: "double", label: "島と島の間には橋を2本まで架けられます" },
    { id: "cross", label: "橋どうしが交差しないように架けます" },
  ],
  steps,
  freePlay: {
    headline: "残りの橋も\n架けてみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: startBridgesTutorial,
  goal: getBridgesTutorialGoal,
  perform: performBridgesTutorialAction,
  describeViolation: describeBridgesTutorialViolation,
};

export const _private = {
  board,
  solvedBridges,
  steps,
  edgeBetween,
  islandAt,
  listDeductions,
};
