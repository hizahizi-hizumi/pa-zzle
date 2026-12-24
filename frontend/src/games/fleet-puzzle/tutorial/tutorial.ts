import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  getFleetPuzzleNeighborCell,
  listFleetPuzzleLineCells,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleStroke,
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type FleetPuzzleTutorialRuleId = "straight" | "apart" | "clue" | "fleet";

export type FleetPuzzleTutorialAction =
  | { type: "stroke"; stroke: FleetPuzzleStroke }
  | { type: "fill-line"; line: FleetPuzzleLine };

export type FleetPuzzleTutorialStep =
  TutorialStep<FleetPuzzleTutorialRuleId> & {
    goal:
      | {
          type: "decide-cells";
          /** `targetCellIndices` より多いときは、どれかを自分で選ばせる手順。 */
          markedCellIndices: readonly number[];
          targetCellIndices: readonly number[];
          targetMark: FleetPuzzlePlacedMark;
          /** この手順で置ける物。2つなら、船か海かを自分で選ばせる手順。 */
          placeableMarks: readonly FleetPuzzlePlacedMark[];
        }
      | {
          type: "fill-line";
          /** 印を付ける候補。先の行・列に空白が残っていなければ、次に印を付ける。 */
          lines: readonly FleetPuzzleLine[];
        };
  };

export type FleetPuzzleTutorialSituation = TutorialSituation<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleTutorialStep
>;

export type FleetPuzzleTutorialHint = {
  cellIndex: number;
  /** 示すマスを、押して何にするか。`null` なら、船を消す。 */
  mark: FleetPuzzleMark;
  message: TutorialMessage;
};

/**
 * ```text
 *   始まり     解
 *   322222     322222
 * 4 .~.M..   4 #.###.
 * 1 ......   1 #.....
 * 0 ......   0 ......
 * 5 .M....   5 ###.##
 * 0 ......   0 ......
 * 3 ......   3 .#.#.#
 * ```
 */
export const fleetPuzzleTutorialBoard = parseFleetPuzzleBoard(
  "6x6|3322111|410503|322222|.~.M...............M................",
);

const solutionShipCells: readonly number[] = [
  0, 2, 3, 4, 6, 18, 19, 20, 22, 23, 31, 33, 35,
];

function cellAt(row: number, column: number): number {
  return (row - 1) * fleetPuzzleTutorialBoard.size + (column - 1);
}

/**
 * - 操作: 見えている船の途中の左に船を置く。いちばん上の行にあるので、縦には続かない。
 * - 海: 船の途中の下は、まっすぐな船のわきなので海。「船」に戻す手順を続けて、次の離れ方の手順を「船」を選んだまま始めさせる。
 * - 離れ方: 左端の斜め下は海。選び直さずに押すと船になり、くっつく。
 * - 数字: 左から2列目の3つのマスのうち、2つは0の行にある。
 * - 一覧: いちばん上の行の残り1マスは、続けて置くと4マスの船になるので、離れた左端に決まる。
 */
const steps: readonly FleetPuzzleTutorialStep[] = [
  {
    message: {
      headline: "船のマスは縦か横にまっすぐ並んでいます",
      detail:
        "四角は船の途中で縦か横の両側へ続きます\n上の端では左右に続くので左を押して船を置きます",
    },
    introducedRuleId: "straight",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(1, 3)],
      targetCellIndices: [cellAt(1, 3)],
      targetMark: "ship",
      placeableMarks: ["ship"],
    },
  },
  {
    message: {
      headline: "船が無いと決めたマスには\n海の印を付けられます",
      detail:
        "船はまっすぐなので四角の下は海です\n「海」を選んでこのマスを押します",
    },
    introducedRuleId: null,
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(2, 4)],
      targetCellIndices: [cellAt(2, 4)],
      targetMark: "water",
      placeableMarks: ["water"],
    },
  },
  {
    message: {
      headline: "「船」を選び直して\n四角の右に船を置きます",
      detail: "四角は両側へ続くので右のマスも船です",
    },
    introducedRuleId: null,
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(1, 5)],
      targetCellIndices: [cellAt(1, 5)],
      targetMark: "ship",
      placeableMarks: ["ship"],
    },
  },
  {
    message: {
      headline: "船どうしは縦にも横にも斜めにも離れています",
      detail: "このマスが船か海かを考えて\n「船」か「海」を選んで押します",
    },
    introducedRuleId: "apart",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(2, 2)],
      targetCellIndices: [cellAt(2, 2)],
      targetMark: "water",
      placeableMarks: ["ship", "water"],
    },
  },
  {
    message: {
      headline:
        "左と上の数字にはその行や列にある\n船のマスの数が書かれています",
      detail:
        "左から2列目にある船のマスはあと1つです\n左の数字も見て3マスのどれかに船を置きます",
    },
    introducedRuleId: "clue",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(3, 2), cellAt(5, 2), cellAt(6, 2)],
      targetCellIndices: [cellAt(6, 2)],
      targetMark: "ship",
      placeableMarks: ["ship"],
    },
  },
  {
    message: {
      headline:
        "船のマスの数が合った数字を押すと\nその行や列の空白が海になります",
      detail: null,
    },
    introducedRuleId: null,
    goal: {
      type: "fill-line",
      lines: [
        { axis: "column", index: 1 },
        { axis: "row", index: 2 },
      ],
    },
  },
  {
    message: {
      headline: "盤面の下の一覧にある船を\n全部見つけます",
      detail:
        "一覧でいちばん長い船は3マスです\n上の行の左端か右端に船を1マス置きます",
    },
    introducedRuleId: "fleet",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(1, 1), cellAt(1, 6)],
      targetCellIndices: [cellAt(1, 1)],
      targetMark: "ship",
      placeableMarks: ["ship"],
    },
  },
];

const markToggleStepIndex = steps.findIndex(
  ({ goal }) =>
    goal.type === "decide-cells" && goal.placeableMarks.includes("water"),
);

const fillLineStepIndex = steps.findIndex(
  ({ goal }) => goal.type === "fill-line",
);

const middleShapeHint: TutorialMessage = {
  headline: "四角は縦か横の両側へ続きます",
  detail: "四角の上と下は0の行なので左右へ続きます\nこのマスが船です",
};

const fourthRowHint: TutorialMessage = {
  headline: "上から4行目にある船のマスは5つです",
  detail: "4マスの船は無いので3マスの船の右は海です\n残ったこのマスが船です",
};

function createLastCellHint(columnName: string): TutorialMessage {
  return {
    headline: `${columnName}にある船のマスはあと1つです`,
    detail: "数字が0の行も船のまわりも海なので\n残ったこのマスが船です",
  };
}

/** 上から順に置いていくと、伝えたルールで1つずつ決まる。 */
const remainingShips: readonly FleetPuzzleTutorialHint[] = [
  { cellIndex: cellAt(4, 1), mark: "ship", message: middleShapeHint },
  { cellIndex: cellAt(4, 3), mark: "ship", message: middleShapeHint },
  {
    cellIndex: cellAt(2, 1),
    mark: "ship",
    message: {
      headline: "上から2行目にある船のマスは1つです",
      detail: "3マスの船のまわりは海なので\n残ったこのマスが船です",
    },
  },
  { cellIndex: cellAt(4, 5), mark: "ship", message: fourthRowHint },
  { cellIndex: cellAt(4, 6), mark: "ship", message: fourthRowHint },
  {
    cellIndex: cellAt(6, 4),
    mark: "ship",
    message: createLastCellHint("左から4列目"),
  },
  {
    cellIndex: cellAt(6, 6),
    mark: "ship",
    message: createLastCellHint("左から6列目"),
  },
];

function applyAction(
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): FleetPuzzleMarks {
  switch (action.type) {
    case "stroke":
      return paintFleetPuzzleStroke(
        fleetPuzzleTutorialBoard,
        marks,
        action.stroke,
      );
    case "fill-line":
      return fillFleetPuzzleLineWater(
        fleetPuzzleTutorialBoard,
        marks,
        action.line,
      );
  }
}

function listChangedCells(
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): number[] {
  return after.flatMap((mark, cellIndex) =>
    mark === before[cellIndex] ? [] : [cellIndex],
  );
}

function isInSolution(cellIndex: number): boolean {
  return solutionShipCells.includes(cellIndex);
}

const lineNames = { row: "上から", column: "左から" } as const;
const lineUnits = { row: "行目", column: "列目" } as const;

function describeLine({ axis, index }: FleetPuzzleLine): string {
  return `${lineNames[axis]}${index + 1}${lineUnits[axis]}`;
}

type FleetPuzzleTutorialViolation = {
  headline: string;
  shipCells: readonly number[];
};

function listViolations(
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialViolation[] {
  const { touchingPairs, overfilledLines, overlongRuns, surplusShips } =
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks);
  return [
    ...overlongRuns.map((run) => ({
      headline: `${run.length}マスの船は一覧にありません`,
      shipCells: run,
    })),
    ...touchingPairs.map((pair) => ({
      headline: "船がくっついています",
      shipCells: pair,
    })),
    ...overfilledLines.map((line) => ({
      headline: `${describeLine(line)}の船のマスが\n数字より多くなっています`,
      shipCells: listFleetPuzzleLineCells(
        fleetPuzzleTutorialBoard.size,
        line,
      ).filter((cellIndex) => marks[cellIndex] === "ship"),
    })),
    ...surplusShips.map((ship) => ({
      headline: `${ship.length}マスの船が\n一覧より多くなっています`,
      shipCells: ship,
    })),
  ];
}

function findWrongShip(marks: FleetPuzzleMarks): number | null {
  const cellIndex = marks.findIndex(
    (mark, index) => mark === "ship" && !isInSolution(index),
  );
  return cellIndex === -1 ? null : cellIndex;
}

/** 船のマスを海にしている所。`shipCells` のとなりにあれば、それを先に選ぶ。 */
function findWrongWater(
  marks: FleetPuzzleMarks,
  shipCells: readonly number[],
): number | null {
  const wrongCells = solutionShipCells.filter(
    (cellIndex) => marks[cellIndex] === "water",
  );
  const neighbors = shipCells.flatMap((cellIndex) =>
    (["left", "right", "up", "down"] as const).map((direction) =>
      getFleetPuzzleNeighborCell(
        fleetPuzzleTutorialBoard.size,
        cellIndex,
        direction,
      ),
    ),
  );
  return (
    wrongCells.find((cellIndex) => neighbors.includes(cellIndex)) ??
    wrongCells[0] ??
    null
  );
}

const removeShipDetail = "このマスを押すと船が消えます";
const turnToShipDetail = "「船」を選んでこのマスを押すと船になります";

/**
 * 決まりに反した所のうち、直し方を示せる1つと、直すマス。
 * 直すマスは、反している船のうち解に無いもの。無ければ、船のマスを海にした所か、離れた所で数字を埋めている解に無い船のせいなので、それを示す。
 */
export function findFleetPuzzleTutorialFix(
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialHint | null {
  const violations = listViolations(marks);
  const [first] = violations;
  if (first === undefined) {
    return null;
  }

  for (const { headline, shipCells } of violations) {
    const cellIndex = shipCells.find((shipCell) => !isInSolution(shipCell));
    if (cellIndex !== undefined) {
      return {
        cellIndex,
        mark: null,
        message: { headline, detail: removeShipDetail },
      };
    }
  }

  const { headline, shipCells } = first;
  const wrongWater = findWrongWater(marks, shipCells);
  if (wrongWater !== null) {
    return {
      cellIndex: wrongWater,
      mark: "ship",
      message: { headline, detail: turnToShipDetail },
    };
  }
  const wrongShip = findWrongShip(marks);
  return wrongShip === null
    ? null
    : {
        cellIndex: wrongShip,
        mark: null,
        message: { headline, detail: removeShipDetail },
      };
}

function isStepDone(
  { goal }: FleetPuzzleTutorialStep,
  marks: FleetPuzzleMarks,
): boolean {
  return (
    goal.type === "decide-cells" &&
    goal.targetCellIndices.every(
      (cellIndex) => marks[cellIndex] === goal.targetMark,
    )
  );
}

/** 切り替えは、海を付ける操作を伝える手順から見せる。 */
export function showsFleetPuzzleTutorialMarkToggle(stepIndex: number): boolean {
  return stepIndex >= markToggleStepIndex;
}

/** 数字を押す操作を伝えた手順からは、数字の合ったどの行・列も押せる。違反が残る間は、直すマスを先に押させる。 */
export function acceptsFleetPuzzleTutorialLinePress(
  step: FleetPuzzleTutorialStep | null,
  marks: FleetPuzzleMarks,
): boolean {
  return (
    step === null ||
    (steps.indexOf(step) >= fillLineStepIndex && !hasViolation(marks))
  );
}

/** 違反が残る間は、ほかの所へ進ませず、直すマスだけを受け付ける。 */
function acceptsStroke(
  { goal }: FleetPuzzleTutorialStep,
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): boolean {
  if (goal.type === "fill-line") {
    return false;
  }
  const fix = findFleetPuzzleTutorialFix(before);
  const accepted = fix === null ? goal.markedCellIndices : [fix.cellIndex];
  const changedCells = listChangedCells(before, after);
  // どれかを選ばせる手順では、なぞってまとめて置かせない。
  const chosenCount = changedCells.filter(
    (cellIndex) => after[cellIndex] === "ship",
  ).length;
  if (
    goal.targetMark === "ship" &&
    chosenCount > goal.targetCellIndices.length
  ) {
    return false;
  }
  return changedCells.every(
    (cellIndex) =>
      accepted.includes(cellIndex) &&
      (fix !== null || isPlaceable(goal.placeableMarks, after[cellIndex])),
  );
}

function isPlaceable(
  placeableMarks: readonly FleetPuzzlePlacedMark[],
  mark: FleetPuzzleMark = null,
): boolean {
  return mark === null || placeableMarks.includes(mark);
}

function acceptsAction(
  step: FleetPuzzleTutorialStep,
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): boolean {
  return action.type === "fill-line"
    ? acceptsFleetPuzzleTutorialLinePress(step, before)
    : acceptsStroke(step, before, after);
}

function hasViolation(marks: FleetPuzzleMarks): boolean {
  return Object.values(
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks),
  ).some((found) => found.length > 0);
}

function performFleetPuzzleTutorialAction(
  { step }: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): { state: FleetPuzzleMarks; outcome: TutorialMoveOutcome } {
  const next = applyAction(marks, action);
  if (
    next === marks ||
    (step !== null && !acceptsAction(step, marks, next, action))
  ) {
    return { state: marks, outcome: "ignored" };
  }
  if (isFleetPuzzleSolved(fleetPuzzleTutorialBoard, next)) {
    return { state: next, outcome: "solved" };
  }
  if (hasViolation(next)) {
    return { state: next, outcome: "violated" };
  }
  const stepped =
    step !== null && (step.goal.type === "fill-line" || isStepDone(step, next));
  return { state: next, outcome: stepped ? "stepped" : "continued" };
}

function describeFleetPuzzleTutorialViolation(
  _: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
): TutorialMessage {
  const fix = findFleetPuzzleTutorialFix(marks);
  if (fix === null) {
    throw new Error("決まりに反した所の無い盤面に、違反の一言は無い");
  }
  return fix.message;
}

/** 数字を押す手順で、印を付ける行・列。押しても海にする空白が無い所には付けない。 */
export function findFleetPuzzleTutorialCuedLine(
  step: FleetPuzzleTutorialStep | null,
  marks: FleetPuzzleMarks,
): FleetPuzzleLine | null {
  return step?.goal.type === "fill-line"
    ? (step.goal.lines.find(
        (line) =>
          fillFleetPuzzleLineWater(fleetPuzzleTutorialBoard, marks, line) !==
          marks,
      ) ?? null)
    : null;
}

/** 手順で次に押すマス。 */
export function listFleetPuzzleTutorialStepCells(
  step: FleetPuzzleTutorialStep | null,
  marks: FleetPuzzleMarks,
): readonly number[] {
  if (step?.goal.type !== "decide-cells") {
    return [];
  }
  const { markedCellIndices, targetCellIndices, targetMark } = step.goal;
  return markedCellIndices.filter(
    (cellIndex) =>
      !(
        targetCellIndices.includes(cellIndex) && marks[cellIndex] === targetMark
      ),
  );
}

/** 違うマスに置いた船があれば先にそれを、無ければ次に船と決まるマスを示す。 */
export function findFleetPuzzleTutorialHint(
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialHint | null {
  const wrongShip = findWrongShip(marks);
  if (wrongShip !== null) {
    return {
      cellIndex: wrongShip,
      mark: null,
      message: {
        headline: "このマスに船は隠れていません",
        detail: removeShipDetail,
      },
    };
  }
  // 残りの手がかりは、手を引く間に置いた船を理由にするので、消えていれば先に置き直させる。
  const guidedShips = solutionShipCells
    .filter((cellIndex) =>
      remainingShips.every((ship) => ship.cellIndex !== cellIndex),
    )
    .map((cellIndex) => ({
      cellIndex,
      mark: "ship" as const,
      message: {
        headline: "ここに船が隠れています",
        detail: turnToShipDetail,
      },
    }));
  return (
    [...guidedShips, ...remainingShips].find(
      ({ cellIndex }) => marks[cellIndex] !== "ship",
    ) ?? null
  );
}

const initialMarks = createInitialFleetPuzzleMarks(fleetPuzzleTutorialBoard);

export const FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT =
  solutionShipCells.length;

export function getFleetPuzzleTutorialProgressRatio(
  marks: FleetPuzzleMarks,
): number {
  return (
    solutionShipCells.filter((cellIndex) => marks[cellIndex] === "ship")
      .length / solutionShipCells.length
  );
}

export const fleetPuzzleTutorial: Tutorial<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleTutorialStep,
  FleetPuzzleMarks,
  FleetPuzzleTutorialAction
> = {
  intro: {
    purpose: "海に隠れた船を数字から推理して全部見つけるパズルです",
    goalCaption:
      "盤面の下の一覧にある船が全部見つかり\n船のマスの数も数字どおりです",
  },
  rules: [
    {
      id: "clue",
      label: "左と上の数字にはその行や列にある船のマスの数が書かれています",
    },
    { id: "fleet", label: "盤面の下の一覧にある船を全部見つけます" },
    { id: "straight", label: "船のマスは縦か横にまっすぐ並んでいます" },
    { id: "apart", label: "船どうしは縦にも横にも斜めにも離れています" },
  ],
  steps,
  freePlay: {
    headline: "残りの船も見つけてみましょう",
    detail:
      "海の印は付けなくてもクリアできます\n見つけた船には一覧で印が付きます",
  },
  completion: {
    home: {
      headline: "船が全部見つかりました",
      detail:
        "本番では船の端や1マスの船も出てきます\nその形は「遊び方」で見られます",
    },
    play: {
      headline: "船が全部見つかりました",
      detail:
        "プレイ中の盤面と同じルールです\nほかの船の形は「遊び方」で見られます",
    },
  },
  start: () => initialMarks,
  goal: () =>
    initialMarks.map((mark, cellIndex) =>
      isInSolution(cellIndex) ? "ship" : mark,
    ),
  perform: performFleetPuzzleTutorialAction,
  describeViolation: describeFleetPuzzleTutorialViolation,
};

export const _private = { solutionShipCells };
