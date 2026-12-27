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

/** `partner` は、木1本とテント1つだけが組になること。隣に木が2本あるテントも、組になるのは1本だけ。 */
export type TentsTutorialRuleId = "pair" | "spacing" | "count" | "partner";

export type TentsTutorialAction =
  | { type: "cycle"; cellIndex: number; direction: TentsCycleDirection }
  | { type: "place"; cellIndex: number; placement: TentsPlacement }
  | { type: "sweep"; cellIndices: readonly number[] };

/** 覆いから抜いて見せる所。`rows` と `columns` は、外の数字を抜く行と列。 */
export type TentsTutorialFocus = {
  cellIndices: readonly number[];
  rows: readonly number[];
  columns: readonly number[];
};

export type TentsTutorialStep = TutorialStep<TentsTutorialRuleId> & {
  targetCellIndex: number;
  /** 押せるマス。2つ以上なら、正しいマスを利用者に選ばせる。 */
  candidateCellIndices: readonly number[];
  focus: TentsTutorialFocus | null;
};

export type TentsTutorialBoardState = {
  placements: TentsPlacements;
  /** 最後に変えたマス。続けて付けた張らない印では `null`。 */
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
 * 左下の角のテントは、上の木と組になる。上の木のほかの隣は、木と、別のテントとくっつくマスだけだから。
 * そのため、角のテントの右の木には、別のテントが要る。
 * 手を離した後の、上から4行目の左から4つ目のテントと、その上下の木も、同じ読みで決まる。
 *
 * ```text
 *   2 1 1 2 0 2
 * 1 . . . . T A
 * 2 A T . A . .
 * 0 . . . T . T
 * 3 . A . A . A
 * 0 T T . T . .
 * 2 A T A . . .
 * ```
 */
const { board, solution } = parseTentsSolvedLayout([
  "....TA",
  "AT.A..",
  "...T.T",
  ".A.A.A",
  "TT.T..",
  "ATA...",
]);

export const tentsTutorialBoard = board;

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

function listRowCells(row: number): number[] {
  return Array.from({ length: board.size }, (_, column) =>
    cellAt(row + 1, column + 1),
  );
}

const upperLeftTree = cellAt(2, 2);
const upperLeftTent = cellAt(2, 1);
const lowerLeftTree = cellAt(5, 1);
const lowerLeftTent = cellAt(4, 2);
const cornerTent = cellAt(6, 1);
const bottomTree = cellAt(6, 2);

const steps: readonly TentsTutorialStep[] = [
  {
    message: {
      headline: "このマスを押してテントを張ります",
      detail: "木1本とテント1つで1組になります",
    },
    introducedRuleId: null,
    targetCellIndex: cellAt(4, 6),
    candidateCellIndices: [cellAt(4, 6)],
    focus: null,
  },
  {
    message: {
      headline: "どの木にも上下左右のどこかに\nテントを1つ張ります",
      detail: "木の隣にある印のマスを\n押してテントを張ります",
    },
    introducedRuleId: "pair",
    targetCellIndex: lowerLeftTent,
    candidateCellIndices: [lowerLeftTent, cellAt(4, 3)],
    focus: null,
  },
  {
    message: {
      headline: "テントどうしは縦・横・斜めとも\n1マス以上離します",
      detail:
        "張ってあるテントから1マス以上離れた\n印のマスを押してテントを張ります",
    },
    introducedRuleId: "spacing",
    targetCellIndex: cornerTent,
    candidateCellIndices: [cellAt(4, 1), cornerTent],
    focus: {
      cellIndices: [lowerLeftTree, lowerLeftTent, cellAt(4, 1), cornerTent],
      rows: [],
      columns: [],
    },
  },
  {
    message: {
      headline: "どの行にも列にも外の数字と\n同じ数のテントを張ります",
      detail:
        "外の数字より多くならないように\n印のマスを押してテントを張ります",
    },
    introducedRuleId: "count",
    targetCellIndex: upperLeftTent,
    candidateCellIndices: [cellAt(1, 2), upperLeftTent],
    focus: {
      cellIndices: [
        upperLeftTree,
        upperLeftTent,
        cellAt(1, 2),
        lowerLeftTent,
        cornerTent,
      ],
      rows: [0, 1],
      columns: [0, 1],
    },
  },
  {
    message: {
      headline: "テントの隣に木が2本あっても\n組になるのはどちらか1本だけです",
      detail:
        "左下の角のすぐ上の木の隣で\nテントを張れるのは角だけです\n印のマスを1つ選んで張ります",
    },
    introducedRuleId: "partner",
    targetCellIndex: cellAt(6, 3),
    candidateCellIndices: [cellAt(2, 3), cellAt(6, 3)],
    focus: {
      cellIndices: [
        lowerLeftTree,
        lowerLeftTent,
        cellAt(4, 1),
        cornerTent,
        bottomTree,
        cellAt(6, 3),
        upperLeftTree,
        upperLeftTent,
        cellAt(2, 3),
      ],
      rows: [],
      columns: [],
    },
  },
];

const middleTent = cellAt(4, 4);

const freeHints: readonly TentsTutorialHint[] = [
  {
    cellIndex: middleTent,
    message: {
      headline: "外の数字が3の行に\nテントをあと1つ張ります",
      detail:
        "この行で木の隣にあってほかのテントから\n離れているマスはここだけです",
    },
    focus: {
      cellIndices: [
        ...listRowCells(3),
        lowerLeftTree,
        cellAt(3, 4),
        cellAt(5, 4),
      ],
      rows: [3],
      columns: [],
    },
  },
  {
    cellIndex: cellAt(2, 4),
    message: {
      headline:
        "まん中のテントは下の木と組なので\n上の木のテントはこのマスに張ります",
      detail:
        "外の数字を見ると下の木の隣で張れるのは\nまん中のテントのマスだけです",
    },
    focus: {
      cellIndices: [
        cellAt(2, 4),
        cellAt(3, 4),
        middleTent,
        ...listRowCells(4),
        ...listRowCells(5),
      ],
      rows: [4, 5],
      columns: [],
    },
  },
  {
    cellIndex: cellAt(1, 6),
    message: {
      headline: "右端の列は外の数字が2なので\nテントをあと1つ張ります",
      detail: "張れるのはいちばん上の木の\n右にあるこのマスだけです",
    },
    focus: {
      cellIndices: [
        cellAt(1, 5),
        ...Array.from({ length: board.size }, (_, row) => cellAt(row + 1, 6)),
      ],
      rows: [],
      columns: [5],
    },
  },
];

/** 手を離した後に張れる、赤くならない間違い。右端の列のテントが足りなくなる。 */
const unmarkedMistake = cellAt(1, 4);

const ruleByViolation = {
  treeless: "pair",
  "same-tree": "partner",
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
  /** 違反のテントと数字の行と列。覆いから抜いて見せる。 */
  focus: TentsTutorialFocus;
  /** 直すと違反が消えるマス。 */
  fixCellIndex: number | null;
};

function listTentsInLines(
  { placements }: TentsTutorialBoardState,
  rows: readonly number[],
  columns: readonly number[],
): number[] {
  return [...placements.keys()].filter((cellIndex) => {
    const { row, column } = getTentsCellPosition(board.size, cellIndex);
    return (
      placements[cellIndex] === "tent" &&
      (rows.includes(row) || columns.includes(column))
    );
  });
}

function describeOverfilledLines(
  rows: readonly number[],
  columns: readonly number[],
): string {
  const lines = [
    ...(rows.length > 0 ? ["行"] : []),
    ...(columns.length > 0 ? ["列"] : []),
  ];
  return `外の数字よりテントが多い${lines.join("と")}があります`;
}

function listViolations(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TentsViolationDescription[] {
  const {
    touchingTentIndices,
    treelessTentIndices,
    sameTreeTentIndices,
    overfilledRows,
    overfilledColumns,
    blockedTreeIndices,
  } = findTaughtViolations(situation, state);
  const mistakenTents = listMistakenTents(state);

  function describeTents(
    headline: string,
    tentIndices: readonly number[],
    rows: readonly number[] = [],
    columns: readonly number[] = [],
  ): TentsViolationDescription[] {
    return tentIndices.length === 0
      ? []
      : [
          {
            headline,
            focus: { cellIndices: tentIndices, rows, columns },
            fixCellIndex: preferLastCell(
              mistakenTents.filter((cellIndex) =>
                tentIndices.includes(cellIndex),
              ),
              state,
            ),
          },
        ];
  }

  return [
    ...describeTents("テントがくっついています", touchingTentIndices),
    ...describeTents("隣に木が無いテントがあります", treelessTentIndices),
    ...describeTents("1本の木にテントが2つ以上あります", sameTreeTentIndices),
    ...describeTents(
      describeOverfilledLines(overfilledRows, overfilledColumns),
      listTentsInLines(state, overfilledRows, overfilledColumns),
      overfilledRows,
      overfilledColumns,
    ),
    ...blockedTreeIndices.map((treeIndex) => {
      const grassCells = listTentsAdjacentIndices(board.size, treeIndex).filter(
        (cellIndex) => state.placements[cellIndex] === "grass",
      );
      return {
        headline: "上下左右がふさがって\nテントを張れない木があります",
        focus: {
          cellIndices: [treeIndex, ...grassCells],
          rows: [],
          columns: [],
        },
        fixCellIndex: preferLastCell(grassCells, state),
      };
    }),
  ];
}

/** 最後に変えたマスの違反を先に選ぶ。前から残る違反だけを言い続けないため。 */
export function findTentsTutorialViolation(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TentsViolationDescription | null {
  const violations = listViolations(situation, state);
  const { lastCellIndex } = state;
  return (
    violations.find(
      ({ focus }) =>
        lastCellIndex !== null && focus.cellIndices.includes(lastCellIndex),
    ) ??
    violations[0] ??
    null
  );
}

function describePressTarget(
  { lastCellIndex }: TentsTutorialBoardState,
  cellIndex: number,
): string {
  return cellIndex === lastCellIndex ? "同じマスをもう一度" : "印のマスを";
}

function describeFix(
  state: TentsTutorialBoardState,
  fixCellIndex: number,
): string {
  const target = describePressTarget(state, fixCellIndex);
  return state.placements[fixCellIndex] === "grass"
    ? `${target}押すと\n張らない印が消えて空き地に戻ります`
    : `${target}押すとテントが外れて\n張らない印に変わります`;
}

function describeViolation(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TutorialMessage {
  const violation = findTentsTutorialViolation(situation, state);
  if (violation === null) {
    throw new Error("一言で言う違反が無い");
  }
  const { headline, fixCellIndex } = violation;
  return {
    headline,
    detail: fixCellIndex === null ? null : describeFix(state, fixCellIndex),
  };
}

function describeMistakenTent(cellIndex: number): string {
  return cellIndex === unmarkedMistake
    ? "右端の列にテントが2つ要るので\nこのテントは外して張り直します"
    : "このテントは外して\n別のマスに張ります";
}

/** 手を離した後の「ヒント」。答えと違うテントや張らない印があれば、それを先に直す。 */
export function findTentsTutorialHint(
  state: TentsTutorialBoardState,
): TentsTutorialHint | null {
  const mistakenTent = preferLastCell(listMistakenTents(state), state);
  if (mistakenTent !== null) {
    return {
      cellIndex: mistakenTent,
      message: {
        headline: describeMistakenTent(mistakenTent),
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
        headline: "このマスには張らない印を付けず\nテントを張ります",
        detail: `${describePressTarget(state, cellIndex)}押すと空き地に戻り\n続けて押すとテントを張れます`,
      },
      focus: null,
    };
  }
  return removedTent === undefined && freeHint
    ? freeHint
    : {
        cellIndex,
        message: { headline: "このマスを押してテントを張ります", detail: null },
        focus: null,
      };
}

export const TENTS_TUTORIAL_TENT_COUNT = solution.filter(
  (placement) => placement === "tent",
).length;

/** 張ったテントの数。赤くした間違いだけを除く。赤くならない間違いは、本番と同じく知らせないため除かない。 */
function countPitchedTents(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): number {
  const violatingCells = listViolations(situation, state).flatMap(
    ({ focus }) => focus.cellIndices,
  );
  const pitchedCount = state.placements.filter(
    (placement) => placement === "tent",
  ).length;
  const markedMistakes = listMistakenTents(state).filter((cellIndex) =>
    violatingCells.includes(cellIndex),
  );
  return pitchedCount - markedMistakes.length;
}

export function getTentsTutorialProgressRatio(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): number {
  return countPitchedTents(situation, state) / TENTS_TUTORIAL_TENT_COUNT;
}

export function describeTentsTutorialFreePlay(
  situation: TentsTutorialSituation,
  state: TentsTutorialBoardState,
): TutorialMessage {
  const shortCount =
    TENTS_TUTORIAL_TENT_COUNT - countPitchedTents(situation, state);
  return {
    headline: `テントをあと${shortCount}つ張ります`,
    detail: tentsTutorial.freePlay.detail,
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
    { id: "spacing", label: "テントどうしは縦・横・斜めとも1マス以上離す" },
    { id: "count", label: "どの行にも列にも外の数字と同じ数のテントを張る" },
    { id: "partner", label: "テントの隣に木が2本あっても組になるのは1本だけ" },
  ],
  steps,
  freePlay: {
    headline: "残りのテントを張ります",
    detail: "木の隣にテントがあっても\n別の木と組になっていることがあります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "一度張って外したテントが\n少ないほど高評価です",
    },
    play: {
      headline: "完成です",
      detail: "「プレイに戻る」を押すと\n問題の続きを解けます",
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
