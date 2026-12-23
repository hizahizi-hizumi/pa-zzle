import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
  type SkyscrapersHeights,
  type SkyscrapersSide,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  createSkyscrapersCityView,
  type SkyscrapersCityView,
} from "@/games/skyscrapers/session/city-view";
import {
  inputSkyscrapersSessionHeight,
  type SkyscrapersSession,
  selectSkyscrapersSessionCell,
  undoSkyscrapersSession,
} from "@/games/skyscrapers/session/session";
import type { SkyscrapersShownRange } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import {
  createSkyscrapersExampleSession,
  SKYSCRAPERS_EXAMPLE_SIZE,
  type SkyscrapersExampleRow,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import type { SkyscrapersExamplePress } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";

/**
 * ```text
 *    . 4 . 3
 * 2  3 1 4 2  .
 * .  4 2 1 3  2
 * 3  1 3 2 4  .
 * .  2 4 3 1  3
 *    2 . . .
 * ```
 */
const goalBoard = parseSkyscrapersBoard("2002300302400030");

const goalSolution: SkyscrapersHeights = [
  3, 1, 4, 2, 4, 2, 1, 3, 1, 3, 2, 4, 2, 4, 3, 1,
];

/** 1つの外の数字を見ながら続けて建てるマス。前に建てたビルから次が決まる順に並べる。 */
const goalReadings: readonly {
  side: SkyscrapersSide;
  index: number;
  cellIndices: readonly number[];
}[] = [
  { side: "top", index: 1, cellIndices: [1, 5, 9, 13] },
  { side: "right", index: 1, cellIndices: [4, 6, 7] },
  { side: "top", index: 3, cellIndices: [3] },
  { side: "left", index: 0, cellIndices: [0, 2] },
  { side: "bottom", index: 0, cellIndices: [8, 12] },
  { side: "left", index: 2, cellIndices: [11, 10] },
  { side: "right", index: 3, cellIndices: [14, 15] },
];

type SkyscrapersGoalStep = {
  cellIndex: number;
  viewpoint: SkyscrapersViewpoint;
  /** 見る数字が、直前の1棟から替わる。 */
  startsReading: boolean;
};

export const goalSteps: readonly SkyscrapersGoalStep[] = goalReadings.flatMap(
  ({ side, index, cellIndices }) =>
    cellIndices.map((cellIndex, order) => ({
      cellIndex,
      viewpoint: { side, index },
      startsReading: order === 0,
    })),
);

export const GOAL_CITY_SIZE = goalBoard.size;
export const GOAL_BUILDING_COUNT = goalSteps.length;

/** `reading` の間は、次に建てる所を決める外の数字から見えるビルを光らせる。 */
export function createGoalCityView(
  builtCount: number,
  reading: boolean,
): SkyscrapersCityView {
  const built = new Set(
    goalSteps.slice(0, builtCount).map(({ cellIndex }) => cellIndex),
  );
  return createSkyscrapersCityView(
    goalBoard,
    {
      ...createEmptySkyscrapersCity(goalBoard.size),
      heights: goalSolution.map((height, cellIndex) =>
        built.has(cellIndex) ? height : null,
      ),
    },
    reading
      ? (goalSteps[Math.max(builtCount - 1, 0)]?.viewpoint ?? null)
      : null,
  );
}

export function createGoalOperation(
  builtCount: number,
): SkyscrapersOperation | null {
  const cellIndex = goalSteps[builtCount - 1]?.cellIndex;
  const buildingHeight =
    cellIndex === undefined ? null : (goalSolution[cellIndex] ?? null);
  return cellIndex === undefined || buildingHeight === null
    ? null
    : { id: builtCount, type: "built", cellIndex, buildingHeight };
}

export type SkyscrapersHowToPlayExample = {
  rows: readonly SkyscrapersExampleRow[];
  hints: readonly SkyscrapersExamplePress[];
  memo?: boolean;
};

function lot(column: number, city = 0): SkyscrapersExamplePress {
  return { kind: "lot", city, cellIndex: column };
}

function height(pressed: number): SkyscrapersExamplePress {
  return { kind: "height", height: pressed };
}

export const viewRuleExample: SkyscrapersHowToPlayExample = {
  rows: [
    { heights: [2, 1, 4, 3], leftClue: 2, viewed: true },
    { heights: [1, 2, 4, 3], leftClue: 2 },
  ],
  hints: [{ kind: "clue", city: 1 }],
};

export const heightsRuleExample: SkyscrapersHowToPlayExample = {
  rows: [
    { heights: [3, 1, 4, 2], leftClue: null },
    { heights: [3, 1, 4, 1], leftClue: null },
  ],
  hints: [lot(3), height(1)],
};

export const matchRuleExample: SkyscrapersHowToPlayExample = {
  rows: [
    { heights: [3, 1, 4, null], leftClue: 2 },
    { heights: [1, 3, 4, null], leftClue: 2 },
  ],
  hints: [lot(3, 0), height(2), lot(3, 1), height(2)],
};

export const buildOperationExample: SkyscrapersHowToPlayExample = {
  rows: [{ heights: [3, null, 4, 2], leftClue: null }],
  hints: [lot(1), height(1)],
};

export const rebuildOperationExample: SkyscrapersHowToPlayExample = {
  rows: [{ heights: [3, 1, null, null], leftClue: null }],
  hints: [lot(1), height(2), height(2)],
};

export const viewOperationExample: SkyscrapersHowToPlayExample = {
  rows: [{ heights: [1, null, 4, 2], leftClue: 3 }],
  hints: [
    { kind: "clue", city: 0 },
    { kind: "clue", city: 0 },
  ],
};

export const memoOperationExample: SkyscrapersHowToPlayExample = {
  rows: [{ heights: [3, 1, null, null], leftClue: null }],
  hints: [
    { kind: "memo" },
    lot(2),
    height(2),
    height(4),
    height(4),
    { kind: "memo" },
  ],
  memo: true,
};

export type SkyscrapersRetractionFlow = {
  frames: readonly SkyscrapersSession[];
  steps: readonly string[];
  caption: string;
  retractionCount: number;
};

/** 上下に並ぶ2マスだけを見せる。 */
export const retractionFlowRange: SkyscrapersShownRange = {
  rowCount: 2,
  columnCount: 1,
};
const upperCellIndex = 0;
const lowerCellIndex = SKYSCRAPERS_EXAMPLE_SIZE;

function build(
  session: SkyscrapersSession,
  cellIndex: number,
  built: number,
): SkyscrapersSession {
  return inputSkyscrapersSessionHeight(
    selectSkyscrapersSessionCell(session, cellIndex),
    "building",
    built,
    0,
  ).session;
}

const flowStart = build(
  build(
    createSkyscrapersExampleSession({ heights: [], leftClue: null }),
    upperCellIndex,
    2,
  ),
  lowerCellIndex,
  1,
);

function createRetractionFlow(
  caption: string,
  steps: readonly {
    name: string;
    operate: (session: SkyscrapersSession) => SkyscrapersSession;
  }[],
): SkyscrapersRetractionFlow {
  const frames = [flowStart];
  let session = flowStart;
  for (const { operate } of steps) {
    session = operate(session);
    frames.push(session);
  }
  return {
    frames,
    steps: steps.map(({ name }) => name),
    caption,
    retractionCount: session.retractionCount,
  };
}

export const retractionFlows = {
  sameLot: createRetractionFlow("ほかのマスを/選ぶ前に/建て替える", [
    {
      name: "3を/押す",
      operate: (session) => build(session, lowerCellIndex, 3),
    },
  ]),
  restored: createRetractionFlow("前に建てたビルを/建て替えて/元に戻す", [
    {
      name: "上を/3に/する",
      operate: (session) => build(session, upperCellIndex, 3),
    },
    { name: "待った", operate: undoSkyscrapersSession },
  ]),
  continued: createRetractionFlow("続けて/2棟とも/消す", [
    {
      name: "待った/2回",
      operate: (session) =>
        undoSkyscrapersSession(undoSkyscrapersSession(session)),
    },
  ]),
} as const satisfies Record<string, SkyscrapersRetractionFlow>;

export const _private = { goalBoard, goalSolution };
