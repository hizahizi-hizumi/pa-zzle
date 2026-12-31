import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
  type SkyscrapersHeights,
} from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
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
  type SkyscrapersExampleCity,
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

const goalStart = createEmptySkyscrapersCity(goalBoard.size);

export const goalStartCity = createSkyscrapersCityView(goalBoard, goalStart);

export const goalCity = createSkyscrapersCityView(goalBoard, {
  ...goalStart,
  heights: goalSolution,
});

export type SkyscrapersHowToPlayExample = {
  cities: readonly SkyscrapersExampleCity[];
  hints: readonly SkyscrapersExamplePress[];
  /** 高さのボタンの代わりに何も置かないか、メモの切り替えも置く。渡さなければ高さのボタンだけを置く。 */
  controls?: "none" | "memo";
};

function lot(column: number, city = 0): SkyscrapersExamplePress {
  return { kind: "lot", city, cellIndex: column };
}

function height(pressed: number): SkyscrapersExamplePress {
  return { kind: "height", height: pressed };
}

export const viewRuleExample: SkyscrapersHowToPlayExample = {
  cities: [
    { rows: [[2, 1, 4, 3]], leftClue: 2, viewed: true },
    { rows: [[1, 2, 4, 3]], leftClue: 2 },
  ],
  hints: [{ kind: "clue", city: 1 }],
};

export const heightsRuleExample: SkyscrapersHowToPlayExample = {
  cities: [
    { rows: [[3, 1, 4, 2]], leftClue: null },
    { rows: [[3, 1, 4, 1]], leftClue: null },
  ],
  hints: [lot(3), height(1)],
};

export const matchRuleExample: SkyscrapersHowToPlayExample = {
  cities: [
    { rows: [[3, 1, 4, null]], leftClue: 2 },
    { rows: [[1, 3, 4, null]], leftClue: 2 },
  ],
  hints: [lot(3, 0), height(2), lot(3, 1), height(2)],
};

export const buildOperationExample: SkyscrapersHowToPlayExample = {
  cities: [{ rows: [[3, null, 4, 2]], leftClue: null }],
  hints: [lot(1), height(1)],
};

export const rebuildOperationExample: SkyscrapersHowToPlayExample = {
  cities: [{ rows: [[3, 1, null, null]], leftClue: null }],
  hints: [lot(1), height(2), height(2)],
};

/** 光の外のマスを選んで光が消えるのを試せるよう、数字の無い行も見せる。 */
export const viewOperationExample: SkyscrapersHowToPlayExample = {
  cities: [
    {
      rows: [
        [1, null, 4, 2],
        [3, null, null, 1],
      ],
      leftClue: 3,
    },
  ],
  hints: [
    { kind: "clue", city: 0 },
    { kind: "clue", city: 0 },
  ],
  controls: "none",
};

export const memoOperationExample: SkyscrapersHowToPlayExample = {
  cities: [{ rows: [[3, 4, null, null]], leftClue: null }],
  hints: [
    { kind: "memo" },
    lot(2),
    height(1),
    height(2),
    height(2),
    { kind: "memo" },
  ],
  controls: "memo",
};

export const hiddenMemoOperationExample: SkyscrapersHowToPlayExample = {
  cities: [
    {
      rows: [[3, 4, null, null]],
      leftClue: null,
      memos: [{ cellIndex: 2, memo: [1, 2] }],
    },
  ],
  hints: [lot(2), height(2), height(2)],
};

export type SkyscrapersRetractionFlow = {
  frames: readonly SkyscrapersSession[];
  steps: readonly string[];
  caption: string;
  retractionCount: number;
};

/** 縦に並ぶ3マスだけを見せる。 */
export const retractionFlowRange: SkyscrapersShownRange = {
  rowCount: 3,
  columnCount: 1,
};
const upperCellIndex = 0;
const middleCellIndex = SKYSCRAPERS_EXAMPLE_SIZE;
const lowerCellIndex = SKYSCRAPERS_EXAMPLE_SIZE * 2;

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

/** 上と真ん中に建てた後で、下の空き地を選んだところ。 */
const flowStart = selectSkyscrapersSessionCell(
  build(
    build(
      createSkyscrapersExampleSession({ rows: [], leftClue: null }),
      upperCellIndex,
      2,
    ),
    middleCellIndex,
    1,
  ),
  lowerCellIndex,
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
    {
      name: "4を/押す",
      operate: (session) => build(session, lowerCellIndex, 4),
    },
  ]),
  restored: createRetractionFlow("建て替えて/元の高さに/戻す", [
    {
      name: "上を/3に/する",
      operate: (session) => build(session, upperCellIndex, 3),
    },
    { name: "待った", operate: undoSkyscrapersSession },
  ]),
  continued: createRetractionFlow("何も/建てずに/続けて/何棟も/消す", [
    {
      name: "待った/2回",
      operate: (session) =>
        undoSkyscrapersSession(undoSkyscrapersSession(session)),
    },
  ]),
} as const satisfies Record<string, SkyscrapersRetractionFlow>;

export const _private = { goalBoard, goalSolution };
