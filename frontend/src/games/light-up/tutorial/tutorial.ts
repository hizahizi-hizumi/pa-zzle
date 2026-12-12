import {
  type LightUpPlacement,
  type LightUpPlacements,
  listLightUpNeighborIndices,
  listLightUpSightIndices,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  countLightUpClueBulbs,
  findLightUpRuleViolations,
  hasLightUpRuleViolation,
  isLightUpSolved,
  type LightUpRuleViolations,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  getNextLightUpPlacement,
  type LightUpCycleDirection,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/**
 * - `cover`: 床を全部照らす。入口で何をするパズルかとして伝え、手順では示さない。
 * - `light`: 電球は上下左右の床を柱か盤面の端まで照らす。
 * - `conflict`: 電球どうしが照らし合わない。
 * - `clue`: 数字の柱の上下左右の隣に、数字と同じ数の電球を置く。
 */
export type LightUpTutorialRuleId = "cover" | "light" | "conflict" | "clue";

export type LightUpTutorialAction =
  | { type: "cycle"; cellIndex: number; direction: LightUpCycleDirection }
  | { type: "place"; cellIndex: number; placement: LightUpPlacement };

export type LightUpTutorialStep = TutorialStep<LightUpTutorialRuleId> & {
  /** 印を付け、手順の間だけ操作を受け付けるマス。空なら、置く所を自分で探させる手順で、どの床も受け付ける。 */
  markedCellIndices: readonly number[];
  /** 電球を置けば手順を終えるマス。どれも答えの電球のマス。 */
  targetCellIndices: readonly number[];
  /** 手順の手を決めるもの（決め手）のマス。覆いから抜いて見せる。 */
  reasonCellIndices: readonly number[];
  /** 置く所を探させる手順で、ルールに合うが手順の所ではない床に置こうとしたときの一言。 */
  offStepMessage: TutorialMessage | null;
};

export type LightUpTutorialMove = {
  cellIndex: number;
  /** 手を引いている手順の、電球を置けば手順を終えるマスに電球を置いた。 */
  fitsStep: boolean;
};

export type LightUpTutorialBoardState = {
  placements: LightUpPlacements;
  /** 盤面を変えた手の数。同じマスへの合図をやり直す目印に使う。 */
  moveCount: number;
  lastMove: LightUpTutorialMove | null;
};

export type LightUpTutorialSituation = TutorialSituation<
  LightUpTutorialRuleId,
  LightUpTutorialStep
>;

/**
 * 数字と光の届き方だけで答えが1つに決まる盤面。
 *
 * ```text
 * 始まり  解
 * ...1.   *..1*
 * .....   .*...
 * #21.2   #21*2
 * ..1..   .*1.*
 * .....   *....
 * ```
 */
const board = parseLightUpBoard(["...1.", ".....", "#21.2", "..1..", "....."]);
const solutionBulbCellIndices = [0, 4, 6, 13, 16, 19, 20] as const;
const solution: LightUpPlacements = board.squares.map((_, cellIndex) =>
  (solutionBulbCellIndices as readonly number[]).includes(cellIndex)
    ? "bulb"
    : null,
);

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

/**
 * - 操作: 2行2列に電球を置く。2行目の全部と2列目の上の床が照らされ、下は2の柱で止まる。
 * - 照らし合わない: 右上の暗い床を照らせるのは、そこと真下の床だけ。真下は照らされているので、置くと照らし合う。
 * - 数字: 右の2の柱の隣で空いている床は3つ。真上は照らされているので、残りの2つに置く。
 * - 読み: 左上の暗い床を照らせるのは、そことその2つ右の床だけ。2つ右は、数字どおりになった1の柱の隣なので置かない。
 * 手を離した後に残る2つは、左の2の柱の隣で置ける床が1つだけ残ることと、左下の暗い床を照らせる所が1つだけ残ることで決まる。
 */
const steps: readonly LightUpTutorialStep[] = [
  {
    message: {
      headline: "このマスを押して電球を置きます",
      detail: "電球は上下左右の床を柱か盤面の端まで照らします",
    },
    introducedRuleId: "light",
    markedCellIndices: [cellAt(2, 2)],
    targetCellIndices: [cellAt(2, 2)],
    reasonCellIndices: [],
    offStepMessage: null,
  },
  {
    message: {
      headline: "電球どうしが照らし合わないように置きます",
      detail: "この2つの床のどちらかに置いて\n右上の暗い床を照らします",
    },
    introducedRuleId: "conflict",
    markedCellIndices: [cellAt(1, 5), cellAt(2, 5)],
    targetCellIndices: [cellAt(1, 5)],
    // 置いた電球と、その光が届いた床。右上の床の真下も照らされていることが読めるよう、光の届いた所をすべて見せる。
    reasonCellIndices: [
      cellAt(2, 2),
      cellAt(1, 2),
      cellAt(2, 1),
      cellAt(2, 3),
      cellAt(2, 4),
    ],
    offStepMessage: null,
  },
  {
    message: {
      headline: "数字の柱には上下左右の隣に置く\n電球の数が書かれています",
      detail: "右端の2の柱の隣にあるこの3つの床から\n2つ選んで電球を置きます",
    },
    introducedRuleId: "clue",
    markedCellIndices: [cellAt(2, 5), cellAt(3, 4), cellAt(4, 5)],
    targetCellIndices: [cellAt(3, 4), cellAt(4, 5)],
    reasonCellIndices: [cellAt(3, 5)],
    offStepMessage: null,
  },
  {
    message: {
      headline: "数字どおりになった柱の隣には\nもう電球を置きません",
      detail: "左上の暗い床を照らせる所を探して置きます",
    },
    introducedRuleId: null,
    markedCellIndices: [],
    targetCellIndices: [cellAt(1, 1)],
    reasonCellIndices: [],
    offStepMessage: {
      headline: "まず左上の暗い床を照らします",
      detail: "数字どおりになった柱の隣には置きません",
    },
  },
];

function hasBulb(placements: LightUpPlacements, cellIndex: number): boolean {
  return placements[cellIndex] === "bulb";
}

function isEarned(
  { earnedRuleIds }: LightUpTutorialSituation,
  ruleId: LightUpTutorialRuleId,
): boolean {
  return earnedRuleIds.includes(ruleId);
}

const noViolations: LightUpRuleViolations = {
  conflictingBulbIndices: [],
  overfilledClueIndices: [],
};

/** 伝えたルールのぶんだけの違反。まだ伝えていないルールの違反は見せない。 */
function findVisibleViolations(
  situation: LightUpTutorialSituation,
  placements: LightUpPlacements,
): LightUpRuleViolations {
  const violations = findLightUpRuleViolations(board, placements);
  return {
    conflictingBulbIndices: isEarned(situation, "conflict")
      ? violations.conflictingBulbIndices
      : noViolations.conflictingBulbIndices,
    overfilledClueIndices: isEarned(situation, "clue")
      ? violations.overfilledClueIndices
      : noViolations.overfilledClueIndices,
  };
}

/**
 * 盤面のマスの見え方。本番と同じ判定から作り、まだ伝えていないルールの知らせ（照らし合う電球の赤、数字の比べ）は消す。
 */
export function getLightUpTutorialCellViews(
  situation: LightUpTutorialSituation,
  { placements }: LightUpTutorialBoardState,
): LightUpCellView[] {
  const conflictShown = isEarned(situation, "conflict");
  const clueShown = isEarned(situation, "clue");
  return createLightUpCellViews(board, placements).map((view) => ({
    ...view,
    conflicting: conflictShown && view.conflicting,
    clueState: clueShown ? view.clueState : null,
  }));
}

/** 解き終えた盤面の見え方。本番の完成と同じに、すべての知らせを出す。 */
export function getLightUpTutorialGoalCellViews(): LightUpCellView[] {
  return createLightUpCellViews(board, solution);
}

function getPlacedPlacement(
  current: LightUpPlacement,
  action: LightUpTutorialAction,
): LightUpPlacement {
  return action.type === "cycle"
    ? getNextLightUpPlacement(current, action.direction)
    : action.placement;
}

function isStepDone(
  step: LightUpTutorialStep,
  placements: LightUpPlacements,
): boolean {
  return step.targetCellIndices.every((cellIndex) =>
    hasBulb(placements, cellIndex),
  );
}

function startLightUpTutorial(): LightUpTutorialBoardState {
  return {
    placements: board.squares.map(() => null),
    moveCount: 0,
    lastMove: null,
  };
}

function getLightUpTutorialGoal(): LightUpTutorialBoardState {
  return { placements: solution, moveCount: 0, lastMove: null };
}

/**
 * 手を引いている間は、印のある手順では印のマスだけを受け付ける。
 * 置く所を探させる手順では、電球を置く手のうち、手順の所でもルールに合わない所でもないものを受け付けない（手順に無い手）。
 * ルールに合わない所への電球は置いて、違反を本番と同じに見せる。
 */
function performLightUpTutorialAction(
  situation: LightUpTutorialSituation,
  state: LightUpTutorialBoardState,
  action: LightUpTutorialAction,
): { state: LightUpTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const { cellIndex } = action;
  const current = state.placements[cellIndex];
  if (current === undefined) {
    return { state, outcome: "ignored" };
  }
  if (
    step !== null &&
    step.markedCellIndices.length > 0 &&
    !step.markedCellIndices.includes(cellIndex)
  ) {
    return { state, outcome: "ignored" };
  }
  const placement = getPlacedPlacement(current, action);
  const placements = placeLightUpPlacement(
    board,
    state.placements,
    cellIndex,
    placement,
  );
  if (placements === state.placements) {
    return { state, outcome: "ignored" };
  }
  if (isOffStepMove(situation, state.placements, cellIndex, placements)) {
    return { state, outcome: "ignored" };
  }
  const visibleViolations = findVisibleViolations(situation, placements);

  const next: LightUpTutorialBoardState = {
    placements,
    moveCount: state.moveCount + 1,
    lastMove: {
      cellIndex,
      fitsStep:
        step !== null &&
        placement === "bulb" &&
        step.targetCellIndices.includes(cellIndex),
    },
  };
  if (isLightUpSolved(board, placements)) {
    return { state: next, outcome: "solved" };
  }
  if (hasLightUpRuleViolation(visibleViolations)) {
    return { state: next, outcome: "violated" };
  }
  if (step !== null && isStepDone(step, placements)) {
    return { state: next, outcome: "stepped" };
  }
  return { state: next, outcome: "continued" };
}

/** 置いた電球が、伝えたルールに合わないところ（照らし合う電球、多すぎる数字の隣）に入っているか。 */
function isInViolation(
  situation: LightUpTutorialSituation,
  placements: LightUpPlacements,
  cellIndex: number,
): boolean {
  const { conflictingBulbIndices, overfilledClueIndices } =
    findVisibleViolations(situation, placements);
  return (
    conflictingBulbIndices.includes(cellIndex) ||
    overfilledClueIndices.some((clueIndex) =>
      listLightUpNeighborIndices(board.size, clueIndex).includes(cellIndex),
    )
  );
}

/**
 * 置く所を探させる手順で、受け付けない手（手順に無い手）。受け付けるのは次の手だけにする。
 * - 手順の所を押す。
 * - 置かない印か答えに無い電球を押して、外す（違反を直す手を含む）。
 * - ルールに合わない所に電球を置く。違反は本番と同じに見せて、何に当たったかを返す。
 * 前の手順で置いた電球は外させない。外すと、手順の所が伝えたルールで決まらなくなるため。
 */
function isOffStepMove(
  situation: LightUpTutorialSituation,
  before: LightUpPlacements,
  cellIndex: number,
  after: LightUpPlacements,
): boolean {
  const { step } = situation;
  if (
    step === null ||
    step.markedCellIndices.length > 0 ||
    step.targetCellIndices.includes(cellIndex)
  ) {
    return false;
  }
  const current = before[cellIndex] ?? null;
  const removing =
    current === "mark" ||
    (current === "bulb" && solution[cellIndex] !== "bulb");
  const violating =
    after[cellIndex] === "bulb" && isInViolation(situation, after, cellIndex);
  return !removing && !violating;
}

/**
 * 置く所を探させる手順で、押した手が手順に無い手として受け付けられなかったか。
 * 受け付けなかった手にも、今の手順で何をするかを一言で返すために使う。
 */
export function isLightUpTutorialOffStepMove(
  situation: LightUpTutorialSituation,
  state: LightUpTutorialBoardState,
  action: LightUpTutorialAction,
): boolean {
  const current = state.placements[action.cellIndex];
  if (
    current === undefined ||
    board.squares[action.cellIndex]?.kind !== "white"
  ) {
    return false;
  }
  const placements = placeLightUpPlacement(
    board,
    state.placements,
    action.cellIndex,
    getPlacedPlacement(current, action),
  );
  return (
    placements !== state.placements &&
    isOffStepMove(situation, state.placements, action.cellIndex, placements)
  );
}

/** 電球が決まる見方。 */
export type LightUpTutorialReading =
  | {
      /** 数字の柱の隣で置ける床が、足りない電球の数だけ残っている。 */
      kind: "clue";
      clueCellIndex: number;
    }
  | {
      /**
       * 照らされていない床を照らせる所が、1つだけ残っている。
       * `settledClueCellIndices` は、隣に置かないことで照らせる所を減らした、数字どおりになった数字の柱。
       */
      kind: "only";
      darkCellIndex: number;
      settledClueCellIndices: readonly number[];
    };

export type LightUpTutorialDeduction = {
  cellIndex: number;
  reading: LightUpTutorialReading;
};

function listClueCellIndices(): number[] {
  return board.squares.flatMap((square, cellIndex) =>
    square.kind === "black" && square.clue !== null ? [cellIndex] : [],
  );
}

function getClue(cellIndex: number): number {
  const square = board.squares[cellIndex];
  return square?.kind === "black" ? (square.clue ?? 0) : 0;
}

function listSettledClueCellIndices(placements: LightUpPlacements): number[] {
  return listClueCellIndices().filter(
    (clueIndex) =>
      countLightUpClueBulbs(board, placements, clueIndex) ===
      getClue(clueIndex),
  );
}

/** 数字どおりになった数字の柱の隣の、電球の無い床。もう電球を置かない。 */
function listSettledClueNeighborIndices(
  placements: LightUpPlacements,
): Set<number> {
  return new Set(
    listSettledClueCellIndices(placements).flatMap((clueIndex) =>
      listLightUpNeighborIndices(board.size, clueIndex).filter(
        (neighbor) =>
          board.squares[neighbor]?.kind === "white" &&
          !hasBulb(placements, neighbor),
      ),
    ),
  );
}

/**
 * 盤面と、伝えたルールだけで電球に決まる床。手がかりと、テストで手順の手が決まることを確かめるのに使う。
 * 照らし合わないことを伝えた後は、照らされた床を置ける所から除く。数字を伝えた後は、数字どおりになった柱の隣も除き、数字の柱の隣で置ける所を数える。
 */
export function deduceLightUpTutorialBulbs(
  placements: LightUpPlacements,
  ruleIds: readonly LightUpTutorialRuleId[],
): LightUpTutorialDeduction[] {
  const conflictKnown = ruleIds.includes("conflict");
  const clueKnown = ruleIds.includes("clue");
  const lit = listLightUpLitCells(board, placements);
  const excluded = clueKnown
    ? listSettledClueNeighborIndices(placements)
    : new Set<number>();
  const settledClueCellIndices = clueKnown
    ? listSettledClueCellIndices(placements)
    : [];
  function canPlace(cellIndex: number): boolean {
    return (
      board.squares[cellIndex]?.kind === "white" &&
      placements[cellIndex] !== "bulb" &&
      !(conflictKnown && lit[cellIndex]) &&
      !excluded.has(cellIndex)
    );
  }

  const deductions: LightUpTutorialDeduction[] = [];
  function add(cellIndex: number, reading: LightUpTutorialReading): void {
    if (!deductions.some((found) => found.cellIndex === cellIndex)) {
      deductions.push({ cellIndex, reading });
    }
  }
  if (clueKnown) {
    for (const clueCellIndex of listClueCellIndices()) {
      const missing =
        getClue(clueCellIndex) -
        countLightUpClueBulbs(board, placements, clueCellIndex);
      const candidates = listLightUpNeighborIndices(
        board.size,
        clueCellIndex,
      ).filter(canPlace);
      if (missing > 0 && candidates.length === missing) {
        for (const cellIndex of candidates) {
          add(cellIndex, { kind: "clue", clueCellIndex });
        }
      }
    }
  }
  if (conflictKnown) {
    board.squares.forEach((square, darkCellIndex) => {
      if (square.kind !== "white" || lit[darkCellIndex]) {
        return;
      }
      const sight = [
        darkCellIndex,
        ...listLightUpSightIndices(board, darkCellIndex),
      ];
      const candidates = sight.filter(canPlace);
      const [only] = candidates;
      if (candidates.length === 1 && only !== undefined) {
        const excludedInSight = sight.filter((cellIndex) =>
          excluded.has(cellIndex),
        );
        add(only, {
          kind: "only",
          darkCellIndex,
          settledClueCellIndices: settledClueCellIndices.filter((clueIndex) =>
            listLightUpNeighborIndices(board.size, clueIndex).some((neighbor) =>
              excludedInSight.includes(neighbor),
            ),
          ),
        });
      }
    });
  }
  return deductions;
}

/** 照らし合う電球か多すぎる数字に当たっている、答えに無い電球。直す所として示す。 */
function listMistakenViolatingBulbs(
  placements: LightUpPlacements,
  violations: LightUpRuleViolations,
): number[] {
  const involved = new Set([
    ...violations.conflictingBulbIndices,
    ...violations.overfilledClueIndices.flatMap((clueIndex) =>
      listLightUpNeighborIndices(board.size, clueIndex),
    ),
  ]);
  return placements.flatMap((placement, cellIndex) =>
    placement === "bulb" &&
    solution[cellIndex] !== "bulb" &&
    involved.has(cellIndex)
      ? [cellIndex]
      : [],
  );
}

/** ルールに合わないところを直すために押す電球。直前に置いた電球を先にする。無ければ `null`。 */
export function findLightUpTutorialViolationFixCellIndex(
  situation: LightUpTutorialSituation,
  { placements, lastMove }: LightUpTutorialBoardState,
): number | null {
  const mistaken = listMistakenViolatingBulbs(
    placements,
    findVisibleViolations(situation, placements),
  );
  return (
    mistaken.find((cellIndex) => cellIndex === lastMove?.cellIndex) ??
    mistaken[0] ??
    null
  );
}

/** ルールに合わないところのマス。照らし合う電球と、多すぎる数字とその隣の電球。覆いから抜いて見せる。 */
export function listLightUpTutorialViolatingCellIndices(
  situation: LightUpTutorialSituation,
  { placements }: LightUpTutorialBoardState,
): number[] {
  const { conflictingBulbIndices, overfilledClueIndices } =
    findVisibleViolations(situation, placements);
  return [
    ...new Set([
      ...conflictingBulbIndices,
      ...overfilledClueIndices.flatMap((clueIndex) => [
        clueIndex,
        ...listLightUpNeighborIndices(board.size, clueIndex).filter(
          (neighbor) => hasBulb(placements, neighbor),
        ),
      ]),
    ]),
  ];
}

function describeFix(
  fixCellIndex: number | null,
  lastCellIndex: number | undefined,
): string | null {
  if (fixCellIndex === null) {
    return null;
  }
  return fixCellIndex === lastCellIndex
    ? "もう一度押すと置かない印に変わります"
    : "この電球を押すと置かない印に変わります";
}

/** 直前に置いた電球が当たっている違反を先に言う。古い違反が残っていても、今の手の結果を返すため。 */
function describeLightUpTutorialViolation(
  situation: LightUpTutorialSituation,
  state: LightUpTutorialBoardState,
): TutorialMessage {
  const { placements, lastMove } = state;
  const { conflictingBulbIndices, overfilledClueIndices } =
    findVisibleViolations(situation, placements);
  const lastCellIndex = lastMove?.cellIndex;
  const overClueIndex =
    overfilledClueIndices.find(
      (clueIndex) =>
        lastCellIndex !== undefined &&
        listLightUpNeighborIndices(board.size, clueIndex).includes(
          lastCellIndex,
        ),
    ) ?? overfilledClueIndices[0];
  const lastConflicts =
    lastCellIndex !== undefined &&
    conflictingBulbIndices.includes(lastCellIndex);
  const headline =
    overClueIndex !== undefined &&
    (!lastConflicts || conflictingBulbIndices.length === 0)
      ? `${getClue(overClueIndex)}の柱の隣に電球が多すぎます`
      : "照らし合う電球があります";
  return {
    headline,
    detail: describeFix(
      findLightUpTutorialViolationFixCellIndex(situation, state),
      lastCellIndex,
    ),
  };
}

/** 手順で印を付けるマスのうち、まだ電球を置いていないマス。 */
export function getLightUpTutorialStepCellIndices(
  { step }: LightUpTutorialSituation,
  { placements }: LightUpTutorialBoardState,
): readonly number[] {
  if (step === null) {
    return [];
  }
  const remainingTargets = step.targetCellIndices.filter(
    (cellIndex) => !hasBulb(placements, cellIndex),
  );
  return step.markedCellIndices.length === 0
    ? remainingTargets
    : step.markedCellIndices.filter(
        (cellIndex) =>
          !(
            step.targetCellIndices.includes(cellIndex) &&
            hasBulb(placements, cellIndex)
          ),
      );
}

/** 手を離した後に示す手がかり。`reasonCellIndices` は決め手のマスで、`message` はそのマスを決める見方の一言。 */
export type LightUpTutorialHint = {
  cellIndex: number;
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

const readingMessages = {
  clue: {
    headline: "数字の柱の隣で電球を置ける床が\n足りない数だけ残っています",
    detail: "この床に電球を置きます",
  },
  only: {
    headline: "暗い床を照らせる床が\n1つだけ残っています",
    detail: "この床に電球を置きます",
  },
} as const satisfies Record<LightUpTutorialReading["kind"], TutorialMessage>;

/** 手がかりの決め手のマス。数字の読みはその数字の柱、照らせる所が1つの読みはその暗い床と、置かない床を決めた数字の柱。 */
function listReadingReasonCellIndices(
  cellIndex: number,
  reading: LightUpTutorialReading,
): number[] {
  if (reading.kind === "clue") {
    return [reading.clueCellIndex];
  }
  return [
    ...(reading.darkCellIndex === cellIndex ? [] : [reading.darkCellIndex]),
    ...reading.settledClueCellIndices,
  ];
}

/** 手がかり。答えに無い電球があればそれを先に示し、無ければ伝えたルールで決まる床を示す。 */
export function findLightUpTutorialHint(
  { earnedRuleIds }: LightUpTutorialSituation,
  { placements }: LightUpTutorialBoardState,
): LightUpTutorialHint | null {
  const mistakenCellIndex = placements.findIndex(
    (placement, cellIndex) =>
      placement === "bulb" && solution[cellIndex] !== "bulb",
  );
  if (mistakenCellIndex >= 0) {
    return {
      cellIndex: mistakenCellIndex,
      reasonCellIndices: [],
      message: {
        headline: "この電球は答えにありません",
        detail: "この電球を押すと置かない印に変わります",
      },
    };
  }
  const [deduction] = deduceLightUpTutorialBulbs(placements, earnedRuleIds);
  if (deduction === undefined) {
    return null;
  }
  const { reading } = deduction;
  const message = readingMessages[reading.kind];
  return {
    cellIndex: deduction.cellIndex,
    reasonCellIndices: listReadingReasonCellIndices(
      deduction.cellIndex,
      reading,
    ),
    // 置かない印の床は、1回押すと空白に戻るだけなので、電球になるまでの押し方を言う。
    message:
      placements[deduction.cellIndex] === "mark"
        ? { ...message, detail: "この床を2回押すと電球に変わります" }
        : message,
  };
}

export const LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT =
  solutionBulbCellIndices.length;

/** 答えの電球のうち、置いた電球の割合。 */
export function getLightUpTutorialProgressRatio({
  placements,
}: LightUpTutorialBoardState): number {
  const placedCount = solutionBulbCellIndices.filter((cellIndex) =>
    hasBulb(placements, cellIndex),
  ).length;
  return placedCount / LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT;
}

export const LIGHT_UP_TUTORIAL_BOARD_SIZE = board.size;

export const lightUpTutorial: Tutorial<
  LightUpTutorialRuleId,
  LightUpTutorialStep,
  LightUpTutorialBoardState,
  LightUpTutorialAction
> = {
  intro: {
    purpose: "電球を置いて床を全部照らすパズルです",
    goalCaption: "電球の光で\n全部の床が照らされています",
  },
  rules: [
    { id: "cover", label: "床を全部照らします" },
    { id: "light", label: "電球は上下左右の床を柱か盤面の端まで照らします" },
    { id: "conflict", label: "電球どうしが照らし合わないように置きます" },
    {
      id: "clue",
      label: "数字の柱には上下左右の隣に置く電球の数が書かれています",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの暗い床も照らしてみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です\n外した電球が少ないほど高評価です",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: startLightUpTutorial,
  goal: getLightUpTutorialGoal,
  perform: performLightUpTutorialAction,
  describeViolation: describeLightUpTutorialViolation,
};

export const _private = {
  board,
  solution,
  findVisibleViolations,
  listSettledClueNeighborIndices,
};
