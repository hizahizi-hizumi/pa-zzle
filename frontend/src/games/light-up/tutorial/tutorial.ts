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

export type LightUpTutorialRuleId = "cover" | "light" | "conflict" | "clue";

export type LightUpTutorialAction =
  | { type: "cycle"; cellIndex: number; direction: LightUpCycleDirection }
  | { type: "place"; cellIndex: number; placement: LightUpPlacement };

export type LightUpTutorialStep = TutorialStep<LightUpTutorialRuleId> & {
  /** 空なら、置く所を自分で探させる手順。 */
  markedCellIndices: readonly number[];
  targetCellIndices: readonly number[];
  reasonCellIndices: readonly number[];
  offStepMessage: TutorialMessage | null;
};

export type LightUpTutorialMove = {
  cellIndex: number;
  fitsStep: boolean;
};

export type LightUpTutorialBoardState = {
  placements: LightUpPlacements;
  moveCount: number;
  lastMove: LightUpTutorialMove | null;
};

export type LightUpTutorialSituation = TutorialSituation<
  LightUpTutorialRuleId,
  LightUpTutorialStep
>;

/**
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
 * - 操作: 2行2列にカメラを置く。2行目の全部と2列目の上の床が映り、下は2の壁で止まる。
 * - 映り合わない: 右上の死角を映せるのは、そこと真下の床だけ。真下は映っているので、置くと映り合う。
 * - 数字: 右の2の壁の隣で空いている床は3つ。真上は映っているので、残りの2つに置く。
 * - 読み: 左上の死角を映せるのは、そことその2つ右の床だけ。2つ右は、数字どおりになった1の壁の隣なので置かない。
 * 手を離した後に残る2つは、左の2の壁の隣で置ける床が1つだけ残ることと、左下の死角を映せる所が1つだけ残ることで決まる。
 */
const steps: readonly LightUpTutorialStep[] = [
  {
    message: {
      headline: "このマスを押してカメラを置きます",
      detail: "カメラは上下左右の床を壁か盤面の端まで映します",
    },
    introducedRuleId: "light",
    markedCellIndices: [cellAt(2, 2)],
    targetCellIndices: [cellAt(2, 2)],
    reasonCellIndices: [],
    offStepMessage: null,
  },
  {
    message: {
      headline: "カメラどうしが映り合わないように置きます",
      detail: "この2つの床のどちらかに置いて\n右上の死角を映します",
    },
    introducedRuleId: "conflict",
    markedCellIndices: [cellAt(1, 5), cellAt(2, 5)],
    targetCellIndices: [cellAt(1, 5)],
    // 右上の床の真下も映っていることが読めるよう、置いたカメラの視界が届いた所をすべて見せる。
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
      headline: "数字の壁には上下左右の隣に置く\nカメラの数が書かれています",
      detail: "右端の2の壁の隣にあるこの3つの床から\n2つ選んでカメラを置きます",
    },
    introducedRuleId: "clue",
    markedCellIndices: [cellAt(2, 5), cellAt(3, 4), cellAt(4, 5)],
    targetCellIndices: [cellAt(3, 4), cellAt(4, 5)],
    reasonCellIndices: [cellAt(3, 5)],
    offStepMessage: null,
  },
  {
    message: {
      headline: "数字どおりになった壁の隣には\nもうカメラを置きません",
      detail: "左上の死角を映せる所を探して置きます",
    },
    introducedRuleId: null,
    markedCellIndices: [],
    targetCellIndices: [cellAt(1, 1)],
    reasonCellIndices: [],
    offStepMessage: {
      headline: "まず左上の死角を映します",
      detail: "数字どおりになった壁の隣には置きません",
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
  // 前の手順で置いたカメラは外させない。外すと、手順の所が伝えたルールで決まらなくなるため。
  const removing =
    current === "mark" ||
    (current === "bulb" && solution[cellIndex] !== "bulb");
  const violating =
    after[cellIndex] === "bulb" && isInViolation(situation, after, cellIndex);
  return !removing && !violating;
}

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

export type LightUpTutorialReading =
  | {
      /** 数字の壁の隣で置ける床が、足りないカメラの数だけ残っている。 */
      kind: "clue";
      clueCellIndex: number;
    }
  | {
      /** 死角を映せる所が、1つだけ残っている。 */
      kind: "only";
      darkCellIndex: number;
      /** 隣に置かないことで、死角を映せる所を減らした壁。 */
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

/** 伝えたルールだけでカメラに決まる床を、数字で決まるもの、死角を映せる所が1つなので決まるものの順に挙げる。 */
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
    : "このカメラを押すと置かない印に変わります";
}

/** 直前に置いたカメラが当たっている違反を先に言う。古い違反が残っていても、今の手の結果を返すため。 */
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
      ? `${getClue(overClueIndex)}の壁の隣にカメラが多すぎます`
      : "映り合うカメラがあります";
  return {
    headline,
    detail: describeFix(
      findLightUpTutorialViolationFixCellIndex(situation, state),
      lastCellIndex,
    ),
  };
}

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

export type LightUpTutorialHint = {
  cellIndex: number;
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

const readingMessages = {
  clue: {
    headline: "数字の壁の隣でカメラを置ける床が\n足りない数だけ残っています",
    detail: "この床にカメラを置きます",
  },
  only: {
    headline: "死角を映せる所が\n1つだけ残っています",
    detail: "この床にカメラを置きます",
  },
} as const satisfies Record<LightUpTutorialReading["kind"], TutorialMessage>;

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
        headline: "このカメラは答えにありません",
        detail: "このカメラを押すと置かない印に変わります",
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
    // 置かない印の床は、1回押すと空白に戻るだけなので、カメラになるまでの押し方を言う。
    message:
      placements[deduction.cellIndex] === "mark"
        ? { ...message, detail: "この床を2回押すとカメラに変わります" }
        : message,
  };
}

export const LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT =
  solutionBulbCellIndices.length;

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
    purpose: "カメラを置いて床を全部映すパズルです",
    goalCaption: "死角がなくなり\n全部の床が映っています",
  },
  rules: [
    { id: "cover", label: "床を全部映します" },
    { id: "light", label: "カメラは上下左右の床を壁か盤面の端まで映します" },
    { id: "conflict", label: "カメラどうしが映り合わないように置きます" },
    {
      id: "clue",
      label: "数字の壁には上下左右の隣に置くカメラの数が書かれています",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの死角も映してみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です\n外したカメラが少ないほど高評価です",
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
