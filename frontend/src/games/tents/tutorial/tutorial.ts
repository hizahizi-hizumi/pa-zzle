import {
  createEmptyTentsPlacements,
  getTentsCellPosition,
  listTentsAdjacentIndices,
  parseTentsSolvedLayout,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  hasTentsRuleViolation,
  isTentsSolved,
  type TentsRuleViolations,
} from "@/games/tents/puzzle/rules";
import {
  getNextTentsPlacement,
  growTentsGrass,
  placeTentsPlacement,
  type TentsCycleDirection,
} from "@/games/tents/puzzle/transitions";
import {
  createTentsBoardView,
  type TentsBoardView,
  type TentsCellViolation,
  type TentsLineView,
} from "@/games/tents/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/** `partner` は、隣に木が2本あるテントも、組になるのは1本だけであること。 */
export type TentsTutorialRuleId = "pair" | "spacing" | "count" | "partner";

export type TentsTutorialAction =
  | { type: "cycle"; cellIndex: number; direction: TentsCycleDirection }
  | { type: "place"; cellIndex: number; placement: TentsPlacement }
  | { type: "sweep"; cellIndices: readonly number[] };

/** 覆いから抜いて見せる所。`rows` は外の数字を抜く行。 */
export type TentsTutorialFocus = {
  cellIndices: readonly number[];
  rows: readonly number[];
};

export type TentsTutorialStep = TutorialStep<TentsTutorialRuleId> & {
  targetCellIndex: number;
  /** 押せるマス。2つ以上なら、正しいマスを利用者に選ばせる。 */
  candidateCellIndices: readonly number[];
  /** `search` は、押すマスに印を付けずに探させる。 */
  guidance: "point" | "choose" | "search";
  focus: TentsTutorialFocus | null;
  /** 押せるマスの外を押したときの一言。`null` なら、一言を替えずに印を目立たせる。 */
  offStepMessage: TutorialMessage | null;
};

export type TentsTutorialBoardState = {
  placements: TentsPlacements;
  /** 最後に変えたマス。続けて生やした草では `null`。 */
  lastCellIndex: number | null;
};

export type TentsTutorialSituation = TutorialSituation<
  TentsTutorialRuleId,
  TentsTutorialStep
>;

type TentsTutorialMove = {
  state: TentsTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

export type TentsTutorialHint = {
  cellIndex: number;
  message: TutorialMessage;
  focus: TentsTutorialFocus | null;
};

/**
 * 角の木の隣は、右のマスしか空いていない。そのテントは角の木と組なので、右の木には別のテントが要る。
 * 手を離した後の、上から2行目の右の木も同じ読みで決まる。
 *
 * ```text
 *   2 1 1 2 0 1
 * 2 T A T A . .
 * 0 T . . T . .
 * 2 A . . A . .
 * 0 . . T . . .
 * 3 A . A . T A
 * 0 T . . . . .
 * ```
 */
const { board, solution } = parseTentsSolvedLayout([
  "TATA..",
  "T..T..",
  "A..A..",
  "..T...",
  "A.A.TA",
  "T.....",
]);

export const tentsTutorialBoard = board;

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

const cornerTree = cellAt(1, 1);
const cornerTent = cellAt(1, 2);
const topTree = cellAt(1, 3);
const topTent = cellAt(1, 4);
const leftTree = cellAt(2, 1);
const rightTree = cellAt(2, 4);
const bottomLeftTree = cellAt(6, 1);

const steps: readonly TentsTutorialStep[] = [
  {
    message: {
      headline: "このマスを押してテントを張ります",
      detail: null,
    },
    introducedRuleId: null,
    targetCellIndex: cellAt(5, 6),
    candidateCellIndices: [cellAt(5, 6)],
    guidance: "point",
    focus: null,
    offStepMessage: null,
  },
  {
    message: {
      headline: "どの木にも、上下左右のどこかに\nテントを1つ張ります",
      detail: "木の隣にある印のマスを選びます",
    },
    introducedRuleId: "pair",
    targetCellIndex: cornerTent,
    candidateCellIndices: [cornerTent, cellAt(3, 2)],
    guidance: "choose",
    focus: null,
    offStepMessage: null,
  },
  {
    message: {
      headline: "テントどうしは縦・横・斜めとも\n1マス以上離します",
      detail: "左上のテントから離れた印を選びます",
    },
    introducedRuleId: "spacing",
    targetCellIndex: cellAt(3, 1),
    candidateCellIndices: [cellAt(2, 2), cellAt(3, 1)],
    guidance: "choose",
    focus: {
      cellIndices: [leftTree, cornerTent, cellAt(2, 2), cellAt(3, 1)],
      rows: [],
    },
    offStepMessage: null,
  },
  {
    message: {
      headline: "どの行にも列にも、外の数字と\n同じ数のテントを張ります",
      detail: "左下の木のテントを張るマスを選びます",
    },
    introducedRuleId: "count",
    targetCellIndex: cellAt(5, 1),
    candidateCellIndices: [cellAt(5, 1), cellAt(6, 2)],
    guidance: "choose",
    focus: {
      cellIndices: [bottomLeftTree, cellAt(5, 1), cellAt(6, 2)],
      rows: [4, 5],
    },
    offStepMessage: null,
  },
  {
    message: {
      headline: "テントの隣に木が2本あっても\n組になるのはどちらか1本だけです",
      detail: "左上のテントは角の木と組なので\n右の木には別のテントを張ります",
    },
    introducedRuleId: "partner",
    targetCellIndex: topTent,
    candidateCellIndices: [topTent, cellAt(2, 3)],
    guidance: "search",
    focus: {
      cellIndices: [cornerTree, cornerTent, topTree, topTent, cellAt(2, 3)],
      rows: [],
    },
    offStepMessage: {
      headline: "左上のテントの右にある木に\nテントを張ります",
      detail: "その木の隣のマスを押します",
    },
  },
];

const freeHints: readonly TentsTutorialHint[] = [
  {
    cellIndex: cellAt(3, 4),
    message: {
      headline:
        "右上のテントは、左の木と組です\n下の木には別のテントを張ります",
      detail: null,
    },
    focus: {
      cellIndices: [topTree, topTent, rightTree, cellAt(3, 4)],
      rows: [],
    },
  },
  {
    cellIndex: cellAt(5, 3),
    message: {
      headline: "外の数字が3の行に\nあと1つテントを張ります",
      detail: "木の隣のマスに張ります",
    },
    focus: {
      cellIndices: Array.from({ length: board.size }, (_, column) =>
        cellAt(5, column + 1),
      ).concat(cellAt(4, 3)),
      rows: [4],
    },
  },
];

const ruleByViolation = {
  treeless: "pair",
  "same-tree": "pair",
  touching: "spacing",
  blocked: "partner",
  unpairable: "partner",
} as const satisfies Record<TentsCellViolation, TentsTutorialRuleId>;

/** 示した決まりの違反だけを残す。 */
function findTaughtViolations(
  { earnedRuleIds }: TentsTutorialSituation,
  { placements }: TentsTutorialBoardState,
): TentsRuleViolations {
  const violations = findTentsRuleViolations(board, placements);
  function keep(
    ruleId: TentsTutorialRuleId,
    indices: readonly number[],
  ): readonly number[] {
    return earnedRuleIds.includes(ruleId) ? indices : [];
  }
  return {
    touchingTentIndices: keep(
      ruleByViolation.touching,
      violations.touchingTentIndices,
    ),
    treelessTentIndices: keep(
      ruleByViolation.treeless,
      violations.treelessTentIndices,
    ),
    sameTreeTentIndices: keep(
      ruleByViolation["same-tree"],
      violations.sameTreeTentIndices,
    ),
    blockedTreeIndices: keep(
      ruleByViolation.blocked,
      violations.blockedTreeIndices,
    ),
    unpairableTreeIndices: keep(
      ruleByViolation.unpairable,
      violations.unpairableTreeIndices,
    ),
    overfilledRows: keep("count", violations.overfilledRows),
    overfilledColumns: keep("count", violations.overfilledColumns),
  };
}

/** 本番と同じ盤面の見え方から、まだ示していない決まりの赤と、数字の薄さを除く。 */
export function getTentsTutorialBoardView(
  { earnedRuleIds }: TentsTutorialSituation,
  { placements }: TentsTutorialBoardState,
): TentsBoardView {
  const view = createTentsBoardView(board, placements);
  const countTaught = earnedRuleIds.includes("count");
  function hideUntaughtState(line: TentsLineView): TentsLineView {
    return countTaught ? line : { ...line, state: "short" };
  }
  return {
    ...view,
    cells: view.cells.map((cell) => ({
      ...cell,
      violations: cell.violations.filter((violation) =>
        earnedRuleIds.includes(ruleByViolation[violation]),
      ),
    })),
    rows: view.rows.map(hideUntaughtState),
    columns: view.columns.map(hideUntaughtState),
  };
}

function isMistakenTent(
  placements: TentsPlacements,
  cellIndex: number,
): boolean {
  return placements[cellIndex] === "tent" && solution[cellIndex] !== "tent";
}

function listMistakenTents({ placements }: TentsTutorialBoardState): number[] {
  return [...placements.keys()].filter((cellIndex) =>
    isMistakenTent(placements, cellIndex),
  );
}

function preferLastCell(
  cellIndices: readonly number[],
  { lastCellIndex }: TentsTutorialBoardState,
): number | null {
  return (
    cellIndices.find((cellIndex) => cellIndex === lastCellIndex) ??
    cellIndices[0] ??
    null
  );
}

type TentsViolationDescription = {
  headline: string;
  /** 直すと違反が消えるマス。 */
  fixCellIndex: number | null;
};

function describeFirstViolation(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TentsViolationDescription | null {
  const violations = findTaughtViolations(situation, state);
  const mistakenTents = listMistakenTents(state);

  function describeTents(
    headline: string,
    tentIndices: readonly number[],
  ): TentsViolationDescription {
    return {
      headline,
      fixCellIndex: preferLastCell(
        mistakenTents.filter((cellIndex) => tentIndices.includes(cellIndex)),
        state,
      ),
    };
  }

  if (violations.touchingTentIndices.length > 0) {
    return describeTents(
      "テントがくっついています",
      violations.touchingTentIndices,
    );
  }
  if (violations.treelessTentIndices.length > 0) {
    return describeTents(
      "隣に木が無いテントがあります",
      violations.treelessTentIndices,
    );
  }
  if (violations.sameTreeTentIndices.length > 0) {
    return describeTents(
      "1本の木にテントが2つ以上あります",
      violations.sameTreeTentIndices,
    );
  }
  if (violations.overfilledRows.length > 0) {
    return describeTents(
      "外の数字よりテントが多い行があります",
      mistakenTents.filter((cellIndex) =>
        violations.overfilledRows.includes(
          getTentsCellPosition(board.size, cellIndex).row,
        ),
      ),
    );
  }
  if (violations.overfilledColumns.length > 0) {
    return describeTents(
      "外の数字よりテントが多い列があります",
      mistakenTents.filter((cellIndex) =>
        violations.overfilledColumns.includes(
          getTentsCellPosition(board.size, cellIndex).column,
        ),
      ),
    );
  }
  const [blockedTree] = violations.blockedTreeIndices;
  if (blockedTree !== undefined) {
    return {
      headline: "上下左右がふさがった木があります",
      fixCellIndex: preferLastCell(
        listTentsAdjacentIndices(board.size, blockedTree).filter(
          (cellIndex) => state.placements[cellIndex] === "grass",
        ),
        state,
      ),
    };
  }
  return violations.unpairableTreeIndices.length > 0
    ? describeTents("テントが足りない木があります", mistakenTents)
    : null;
}

export function findTentsTutorialViolationFix(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): number | null {
  return describeFirstViolation(situation, state)?.fixCellIndex ?? null;
}

function describeFix(
  { placements, lastCellIndex }: TentsTutorialBoardState,
  fixCellIndex: number | null,
): string | null {
  if (fixCellIndex === null) {
    return null;
  }
  const target = fixCellIndex === lastCellIndex ? "もう一度" : "印のマスを";
  return placements[fixCellIndex] === "grass"
    ? `${target}押すと空き地に戻ります`
    : `${target}押すと草に変わります`;
}

function describeViolation(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TutorialMessage {
  const violation = describeFirstViolation(situation, state);
  return {
    headline: violation?.headline ?? "赤い所を見直します",
    detail: describeFix(state, violation?.fixCellIndex ?? null),
  };
}

/** 手を離した後の「ヒント」。答えと違うテントや草があれば、それを先に直す。 */
export function findTentsTutorialHint(
  state: TentsTutorialBoardState,
): TentsTutorialHint | null {
  const mistakenTent = preferLastCell(listMistakenTents(state), state);
  if (mistakenTent !== null) {
    return {
      cellIndex: mistakenTent,
      message: {
        headline: "このテントを張る所を見直します",
        detail: describeFix(state, mistakenTent),
      },
      focus: null,
    };
  }
  const missingTents = [...solution.keys()].filter(
    (cellIndex) =>
      solution[cellIndex] === "tent" && state.placements[cellIndex] !== "tent",
  );
  const freeHint = freeHints.find(({ cellIndex }) =>
    missingTents.includes(cellIndex),
  );
  // 手がかりの読みは手順で張ったテントから始まるので、外されていればそれを先に張り直す。
  const removedTent = missingTents.find((cellIndex) =>
    steps.some(({ targetCellIndex }) => targetCellIndex === cellIndex),
  );
  const cellIndex = removedTent ?? freeHint?.cellIndex;
  if (cellIndex === undefined) {
    return null;
  }
  if (state.placements[cellIndex] === "grass") {
    return {
      cellIndex,
      message: {
        headline: "この草を生やす所を見直します",
        detail: describeFix(state, cellIndex),
      },
      focus: null,
    };
  }
  return removedTent === undefined && freeHint
    ? freeHint
    : {
        cellIndex,
        message: { headline: "このマスにテントを張ります", detail: null },
        focus: null,
      };
}

/** 選ばせるマスのうち、まだ何も置いていないマス。 */
export function listTentsTutorialOpenCandidates(
  step: TentsTutorialStep,
  { placements }: TentsTutorialBoardState,
): number[] {
  return step.candidateCellIndices.filter(
    (cellIndex) => placements[cellIndex] === null,
  );
}

export const TENTS_TUTORIAL_TENT_COUNT = solution.filter(
  (placement) => placement === "tent",
).length;

export function getTentsTutorialProgressRatio({
  placements,
}: TentsTutorialBoardState): number {
  const pitchedCount = placements.filter(
    (placement, cellIndex) =>
      placement === "tent" && solution[cellIndex] === "tent",
  ).length;
  return pitchedCount / TENTS_TUTORIAL_TENT_COUNT;
}

function applyAction(
  { placements }: TentsTutorialBoardState,
  action: TentsTutorialAction,
): TentsPlacements {
  switch (action.type) {
    case "sweep":
      return growTentsGrass(board, placements, action.cellIndices);
    case "place":
      return placeTentsPlacement(
        board,
        placements,
        action.cellIndex,
        action.placement,
      );
    case "cycle":
      return placeTentsPlacement(
        board,
        placements,
        action.cellIndex,
        getNextTentsPlacement(
          placements[action.cellIndex] ?? null,
          action.direction,
        ),
      );
  }
}

/** 手順の間は、選ばせるマスだけを受け付ける。正しいマスは、テントを張る手だけを受け付ける。 */
function isAcceptedInStep(
  step: TentsTutorialStep,
  action: TentsTutorialAction,
  next: TentsPlacements,
): boolean {
  return (
    action.type !== "sweep" &&
    step.candidateCellIndices.includes(action.cellIndex) &&
    (action.cellIndex !== step.targetCellIndex ||
      next[step.targetCellIndex] === "tent")
  );
}

function isStepDone(
  step: TentsTutorialStep,
  placements: TentsPlacements,
): boolean {
  return step.candidateCellIndices.every(
    (cellIndex) =>
      (placements[cellIndex] === "tent") ===
      (cellIndex === step.targetCellIndex),
  );
}

function perform(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
  action: TentsTutorialAction,
): TentsTutorialMove {
  const { step } = situation;
  const placements = applyAction(state, action);
  if (
    placements === state.placements ||
    (step !== null && !isAcceptedInStep(step, action, placements))
  ) {
    return { state, outcome: "ignored" };
  }
  const next: TentsTutorialBoardState = {
    placements,
    lastCellIndex: action.type === "sweep" ? null : action.cellIndex,
  };
  if (step !== null && isStepDone(step, placements)) {
    return { state: next, outcome: "stepped" };
  }
  if (step === null && isTentsSolved(board, placements)) {
    return { state: next, outcome: "solved" };
  }
  return {
    state: next,
    outcome: hasTentsRuleViolation(findTaughtViolations(situation, next))
      ? "violated"
      : "continued",
  };
}

export const tentsTutorial: Tutorial<
  TentsTutorialRuleId,
  TentsTutorialStep,
  TentsTutorialBoardState,
  TentsTutorialAction
> = {
  intro: {
    purpose: "木1本につき1つずつテントを張るパズルです",
    goalCaption: "全部の木にテントを張って\n赤い所が無ければ完成です",
  },
  rules: [
    { id: "pair", label: "どの木にも上下左右のどこかにテントを1つ張る" },
    { id: "spacing", label: "テントどうしは縦・横・斜めとも離す" },
    { id: "count", label: "どの行にも列にも外の数字と同じ数だけ張る" },
    {
      id: "partner",
      label: "テントと組になるのは隣の木のうち1本だけ",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの木にもテントを張ります",
    detail: "隣のテントが、どの木と組かを見ます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "外したテントが少ないほど高評価です",
    },
    play: {
      headline: "完成です",
      detail: "プレイに戻って、続きを解きます",
    },
  },
  start() {
    return {
      placements: createEmptyTentsPlacements(board),
      lastCellIndex: null,
    };
  },
  goal() {
    return { placements: solution, lastCellIndex: null };
  },
  perform,
  describeViolation,
};
