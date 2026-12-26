import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  createInitialPackingPuzzleState,
  listPackingPuzzleOpenCells,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  findPackingPuzzleObstacle,
  getPackingPuzzlePieceShape,
  isPackingPuzzlePieceOverFrame,
  isPackingPuzzleSolved,
  listPackingPuzzleCoveredCells,
  type PackingPuzzleObstacle,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleCell,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PackingPuzzleTutorialRuleId = "fill" | "compare";

export type PackingPuzzleTutorialAction =
  | { type: "tap"; pieceIndex: number }
  | { type: "drop"; pieceIndex: number; position: PackingPuzzleCell | null };

/**
 * - `rotate`: 示したピースを、印の形に合う向きまで押して回す。
 * - `carry`: 示したピースを、印の所へ運ぶ。
 * - `choose`: 印を付けた `notch` を埋められるピースを、残りから選んで置く。
 * - `avoid`: 示したピースを、小さなすき間が残らない所を選んで置く。
 */
type PackingPuzzleTutorialTask =
  | { kind: "rotate" | "carry" | "avoid" }
  | { kind: "choose"; notch: PackingPuzzleCell };

export type PackingPuzzleTutorialStep =
  TutorialStep<PackingPuzzleTutorialRuleId> &
    PackingPuzzleTutorialTask & {
      pieceIndex: number;
      /** 手順の手ではないので受け付けなかったときの一言。 */
      offStepMessage: TutorialMessage;
      /** 置けない所で離したときに、当たった物に続けて言う直し方。 */
      correction: string;
    };

/** `rejected` は、直前に置けない所で離したピースと、置くのを妨げた物。 */
export type PackingPuzzleTutorialBoardState = {
  puzzleState: PackingPuzzleState;
  rejected: { pieceIndex: number; obstacle: PackingPuzzleObstacle } | null;
};

export type PackingPuzzleTutorialSituation = TutorialSituation<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialStep
>;

/**
 * `pieceIndex` のピースを指で示し、`cells` のマスを囲む。`gesture` は指のしぐさ。
 * `spotlitCells` は、見てほしい所として盤面の中で浮かび上がらせるマス。`message` があれば、手順の一言の代わりに出す。
 */
export type PackingPuzzleTutorialGuide = {
  pieceIndex: number | null;
  gesture: "press" | "carry";
  cells: readonly PackingPuzzleCell[];
  spotlitCells: readonly PackingPuzzleCell[];
  message: TutorialMessage | null;
};

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "##AAB/CAABB/CD##B/CDDEE/CDDEE",
  conditions: { initialRotations: [1, 3, 1, 2, 0] },
};

export const packingPuzzleTutorialBoard = createPackingPuzzleProblem(identity);
const solution = createPackingPuzzleSolution(identity);

/** 縦のすき間に入るピース・回して運ぶピース・置く所を選ぶピース。残りの2つは、手を離した後に置く。 */
const [longPieceIndex, turnedPieceIndex, squarePieceIndex] = [2, 3, 4] as const;

const longNotch: PackingPuzzleCell = { row: 4, column: 0 };

const notchMessage: TutorialMessage = {
  headline: "印のあるすき間を埋められるピースは\n1つだけです",
  detail: "残りのピースから形の合う1つを選び\n向きを合わせて運びます",
};

const steps: readonly PackingPuzzleTutorialStep[] = [
  {
    kind: "rotate",
    pieceIndex: turnedPieceIndex,
    message: {
      headline: "手元のピースは押すと回ります",
      detail: "このピースを印と同じ向きになるまで押します",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "先にこのピースを押して回します",
      detail: "1回押すと右に90度回ります",
    },
    correction: "先にこのピースを押して回します",
  },
  {
    kind: "carry",
    pieceIndex: turnedPieceIndex,
    message: {
      headline: "このピースを印の所へ運んで置きます",
      detail: "灰色の影が印に重なったら離します",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline:
        "このピースを押さえたまま運び\n灰色の影が印に重なったら離します",
      detail: "指で運ぶとピースは指の少し上に見えます",
    },
    correction: "灰色の影が印に重なったら離します",
  },
  {
    kind: "choose",
    pieceIndex: longPieceIndex,
    notch: longNotch,
    message: notchMessage,
    introducedRuleId: "compare",
    offStepMessage: {
      headline: "先に印のあるすき間を埋めます",
      detail: "形を見比べて入るピースを選びます",
    },
    correction: "形を見比べてほかのピースを選びます",
  },
  {
    kind: "avoid",
    pieceIndex: squarePieceIndex,
    message: {
      headline: "このピースを\n小さなすき間が残らない所に置きます",
      detail: "小さなすき間を埋められるピースはありません",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "先にこのピースを置く所を選びます",
      detail: "小さなすき間が残らない所に置きます",
    },
    correction: "灰色の影が出る所で離します",
  },
];

const obstacleHeadlines: Record<PackingPuzzleObstacle, string> = {
  outside: "枠からはみ出しました",
  "closed-cell": "丸いクッキーに重なりました",
  piece: "置いてあるピースに重なりました",
};

function isPieceSettled(
  state: PackingPuzzleState,
  pieceIndex: number,
): boolean {
  const piece = state[pieceIndex];
  const solved = solution[pieceIndex];
  return (
    piece !== undefined &&
    solved !== undefined &&
    piece.rotation === solved.rotation &&
    piece.position?.row === solved.position?.row &&
    piece.position?.column === solved.position?.column
  );
}

function isStepDone(
  { kind, pieceIndex }: PackingPuzzleTutorialStep,
  state: PackingPuzzleState,
): boolean {
  return kind === "rotate"
    ? state[pieceIndex]?.rotation === solution[pieceIndex]?.rotation
    : isPieceSettled(state, pieceIndex);
}

function applyAction(
  state: PackingPuzzleState,
  action: PackingPuzzleTutorialAction,
): PackingPuzzleState {
  return action.type === "tap"
    ? tapPackingPuzzlePiece(
        packingPuzzleTutorialBoard,
        state,
        action.pieceIndex,
      )
    : dropPackingPuzzlePiece(
        packingPuzzleTutorialBoard,
        state,
        action.pieceIndex,
        action.position,
      );
}

/** 枠に掛けて離したのに入らなかったとき、妨げた物。手元や枠の外で離すのは手元へ戻す操作なので含めない。 */
function findDropObstacle(
  state: PackingPuzzleState,
  action: PackingPuzzleTutorialAction,
): PackingPuzzleObstacle | null {
  if (action.type === "tap" || action.position === null) {
    return null;
  }
  const { pieceIndex, position } = action;
  return isPackingPuzzlePieceOverFrame(
    packingPuzzleTutorialBoard,
    state,
    pieceIndex,
    position,
  )
    ? findPackingPuzzleObstacle(
        packingPuzzleTutorialBoard,
        state,
        pieceIndex,
        position,
      )
    : null;
}

function isAllowedInStep(
  step: PackingPuzzleTutorialStep,
  state: PackingPuzzleState,
  { type, pieceIndex }: PackingPuzzleTutorialAction,
): boolean {
  if (isPieceSettled(state, pieceIndex)) {
    return false;
  }
  switch (step.kind) {
    case "rotate":
      return pieceIndex === step.pieceIndex && type === "tap";
    case "carry":
      return pieceIndex === step.pieceIndex && type === "drop";
    case "choose":
      return true;
    case "avoid":
      return pieceIndex === step.pieceIndex;
  }
}

function performPackingPuzzleTutorialAction(
  { step }: PackingPuzzleTutorialSituation,
  boardState: PackingPuzzleTutorialBoardState,
  action: PackingPuzzleTutorialAction,
): { state: PackingPuzzleTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { puzzleState } = boardState;
  const allowed = step === null || isAllowedInStep(step, puzzleState, action);
  const next = allowed ? applyAction(puzzleState, action) : puzzleState;
  const obstacle = findDropObstacle(puzzleState, action);
  if (obstacle !== null) {
    const { pieceIndex } = action;
    return {
      state: { puzzleState: next, rejected: { pieceIndex, obstacle } },
      outcome: "violated",
    };
  }
  const ignored = { state: boardState, outcome: "ignored" } as const;
  if (next === puzzleState) {
    return ignored;
  }
  const state = { puzzleState: next, rejected: null };
  if (isPackingPuzzleSolved(packingPuzzleTutorialBoard, next)) {
    return { state, outcome: "solved" };
  }
  if (step === null) {
    return { state, outcome: "continued" };
  }
  if (isStepDone(step, next)) {
    return { state, outcome: "stepped" };
  }
  // 置く所を選ばせる手順では、残ったすき間を見て気づけるよう、違う所にも置かせる。
  return action.type === "tap" || step.kind === "avoid"
    ? { state, outcome: "continued" }
    : ignored;
}

function listSolutionCells(pieceIndex: number): PackingPuzzleCell[] {
  return listPackingPuzzleCoveredCells(
    getPackingPuzzlePieceShape(
      packingPuzzleTutorialBoard,
      solution,
      pieceIndex,
    ),
    solution[pieceIndex]!.position!,
  );
}

function isSameCell(
  first: PackingPuzzleCell,
  second: PackingPuzzleCell,
): boolean {
  return first.row === second.row && first.column === second.column;
}

function listUnplacedPieces(state: PackingPuzzleState): number[] {
  return state.flatMap(({ position }, pieceIndex) =>
    position === null ? [pieceIndex] : [],
  );
}

/** 手元のピースを回しながら当てて、`cell` を埋められる置き方。 */
function listPlacementsOnCell(
  state: PackingPuzzleState,
  cell: PackingPuzzleCell,
): { pieceIndex: number; rotation: number; position: PackingPuzzleCell }[] {
  return listUnplacedPieces(state).flatMap((pieceIndex) =>
    Array.from(
      {
        length: countPackingPuzzleOrientations(
          packingPuzzleTutorialBoard.pieces[pieceIndex]!,
        ),
      },
      (_, rotation) => {
        const turned = state.with(pieceIndex, { rotation, position: null });
        return getPackingPuzzlePieceShape(
          packingPuzzleTutorialBoard,
          turned,
          pieceIndex,
        )
          .cells.map(({ row, column }) => ({
            row: cell.row - row,
            column: cell.column - column,
          }))
          .filter((position) =>
            canPlacePackingPuzzlePiece(
              packingPuzzleTutorialBoard,
              turned,
              pieceIndex,
              position,
            ),
          )
          .map((position) => ({ pieceIndex, rotation, position }));
      },
    ).flat(),
  );
}

function listEmptyCells(state: PackingPuzzleState): PackingPuzzleCell[] {
  const covered = state.flatMap(({ position }, pieceIndex) =>
    position === null
      ? []
      : listPackingPuzzleCoveredCells(
          getPackingPuzzlePieceShape(
            packingPuzzleTutorialBoard,
            state,
            pieceIndex,
          ),
          position,
        ),
  );
  return listPackingPuzzleOpenCells(packingPuzzleTutorialBoard.frame).filter(
    (cell) => !covered.some((other) => isSameCell(cell, other)),
  );
}

function isNextTo(first: PackingPuzzleCell, second: PackingPuzzleCell) {
  return (
    Math.abs(first.row - second.row) +
      Math.abs(first.column - second.column) ===
    1
  );
}

/** 入る置き方が1つだけのすき間のうち、いちばん狭い所の1マス。 */
function findNotch(state: PackingPuzzleState): PackingPuzzleCell | null {
  const emptyCells = listEmptyCells(state);
  function countEmptyNeighbors(cell: PackingPuzzleCell): number {
    return emptyCells.filter((other) => isNextTo(cell, other)).length;
  }
  return (
    emptyCells
      .filter((cell) => listPlacementsOnCell(state, cell).length === 1)
      .toSorted(
        (first, second) =>
          countEmptyNeighbors(first) - countEmptyNeighbors(second),
      )[0] ?? null
  );
}

/** つながった空きマスのまとまりを、狭い順に返す。 */
function listGaps(state: PackingPuzzleState): PackingPuzzleCell[][] {
  const gaps: PackingPuzzleCell[][] = [];
  let rest = listEmptyCells(state);
  while (rest.length > 0) {
    let gap = rest.slice(0, 1);
    let previousSize = 0;
    while (gap.length > previousSize) {
      previousSize = gap.length;
      gap = rest.filter(
        (cell) =>
          gap.includes(cell) || gap.some((other) => isNextTo(cell, other)),
      );
    }
    const found = gap;
    gaps.push(found);
    rest = rest.filter((cell) => !found.includes(cell));
  }
  return gaps.toSorted((first, second) => first.length - second.length);
}

/** どのピースよりも狭いすき間のうち、いちばん狭いもの。 */
function findSmallGap(state: PackingPuzzleState): PackingPuzzleCell[] | null {
  const [gap] = listGaps(state);
  return gap !== undefined &&
    gap.length < PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT
    ? gap
    : null;
}

/** 答えと違う所に置いたピースを、手元に戻させる案内。答えは1通りなので、そのままでは残りが入らない。 */
function guideMisplacedPiece(
  state: PackingPuzzleState,
): PackingPuzzleTutorialGuide | null {
  const pieceIndex = state.findIndex(
    ({ position }, index) => position !== null && !isPieceSettled(state, index),
  );
  if (pieceIndex < 0) {
    return null;
  }
  const smallGap = findSmallGap(state);
  return {
    pieceIndex,
    gesture: "press",
    cells: [],
    spotlitCells: [
      ...(smallGap ?? listEmptyCells(state)),
      ...listPackingPuzzleCoveredCells(
        getPackingPuzzlePieceShape(
          packingPuzzleTutorialBoard,
          state,
          pieceIndex,
        ),
        state[pieceIndex]!.position!,
      ),
    ],
    message:
      smallGap === null
        ? {
            headline: "残りのピースが入らなくなりました",
            detail: "このピースを押して手元に戻します",
          }
        : {
            headline: `${smallGap.length}マスのすき間が残りました`,
            detail:
              "残りは4マス以上のピースなので入りません\nこのピースを押して手元に戻します",
          },
  };
}

export function guidePackingPuzzleTutorialStep(
  step: PackingPuzzleTutorialStep,
  { puzzleState }: PackingPuzzleTutorialBoardState,
): PackingPuzzleTutorialGuide {
  const { pieceIndex } = step;
  switch (step.kind) {
    case "rotate":
    case "carry":
      return {
        pieceIndex,
        gesture: step.kind === "rotate" ? "press" : "carry",
        cells: listSolutionCells(pieceIndex),
        spotlitCells: [],
        message: null,
      };
    case "choose":
      return {
        pieceIndex: null,
        gesture: "carry",
        cells: [step.notch],
        spotlitCells: [],
        message: null,
      };
    case "avoid":
      return (
        guideMisplacedPiece(puzzleState) ?? {
          pieceIndex,
          gesture: "carry",
          cells: [],
          spotlitCells: [],
          message: null,
        }
      );
  }
}

function describeCorrection(
  step: PackingPuzzleTutorialStep | null,
  puzzleState: PackingPuzzleState,
  pieceIndex: number,
): string {
  if (step === null) {
    return "灰色の影が出る所で離します";
  }
  if (step.kind === "avoid" && guideMisplacedPiece(puzzleState) !== null) {
    return "先にこのピースを押して手元に戻します";
  }
  // 選んだピースは合っているので、選び直させない。
  if (step.kind === "choose" && step.pieceIndex === pieceIndex) {
    return puzzleState[pieceIndex]?.rotation === solution[pieceIndex]?.rotation
      ? "灰色の影が印に重なったら離します"
      : "手元で押してすき間に合う向きに回します";
  }
  return step.correction;
}

/** 手順に無い手への一言。すき間に入るピースを選べていれば、選び直させず、続きですることを言う。 */
export function describePackingPuzzleTutorialOffStep(
  step: PackingPuzzleTutorialStep,
  puzzleState: PackingPuzzleState,
  { type, pieceIndex }: PackingPuzzleTutorialAction,
): TutorialMessage {
  return step.kind === "choose" &&
    type === "drop" &&
    pieceIndex === step.pieceIndex
    ? {
        headline: step.offStepMessage.headline,
        detail: describeCorrection(step, puzzleState, pieceIndex),
      }
    : step.offStepMessage;
}

/** 手を離した後に「ヒント」で求められたときの案内。 */
export function findPackingPuzzleTutorialHint({
  puzzleState,
}: PackingPuzzleTutorialBoardState): PackingPuzzleTutorialGuide | null {
  const misplaced = guideMisplacedPiece(puzzleState);
  if (misplaced !== null) {
    return misplaced;
  }
  const [pieceIndex, ...others] = listUnplacedPieces(puzzleState);
  if (pieceIndex === undefined) {
    return null;
  }
  const notch = others.length === 0 ? null : findNotch(puzzleState);
  if (notch !== null) {
    return {
      pieceIndex: null,
      gesture: "carry",
      cells: [notch],
      spotlitCells: [],
      message: notchMessage,
    };
  }
  if (others.length === 1) {
    return {
      pieceIndex,
      gesture: "carry",
      cells: [],
      spotlitCells: [],
      message: {
        headline: "このピースを置ける所を見比べます",
        detail: "残りの1つが入るすき間を残して置きます",
      },
    };
  }
  const turned =
    puzzleState[pieceIndex]?.rotation === solution[pieceIndex]?.rotation;
  return {
    pieceIndex,
    gesture: turned ? "carry" : "press",
    cells: listSolutionCells(pieceIndex),
    spotlitCells: [],
    message: {
      headline: "印の形に合う向きに回して\n印の所へ運びます",
      detail: null,
    },
  };
}

export const PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

export function getPackingPuzzleTutorialProgressRatio({
  puzzleState,
}: PackingPuzzleTutorialBoardState): number {
  const settledCount = puzzleState.filter((_, pieceIndex) =>
    isPieceSettled(puzzleState, pieceIndex),
  ).length;
  return settledCount / PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT;
}

export const packingPuzzleTutorial: Tutorial<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialStep,
  PackingPuzzleTutorialBoardState,
  PackingPuzzleTutorialAction
> = {
  intro: {
    purpose: "枠をピースで埋めるパズルです",
    goalCaption: "丸いクッキー以外のマスがすべて埋まると完成です",
  },
  // `fill` は導入の解き終えた盤面で伝えるので、どの手順の始まりにも持たせない。
  rules: [
    { id: "fill", label: "丸いクッキー以外のマスをすべて埋めます" },
    { id: "compare", label: "置いた後に残るすき間を見て置く所を選びます" },
  ],
  steps,
  freePlay: {
    headline: "残りのピースが入るように\n置く所を選びます",
    detail:
      "置いたピースは押すと手元に戻ります\nほかの決まりは「遊び方」で見られます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番の問題も置いた後のすき間を見ながら埋めます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の問題も同じように埋めます",
    },
  },
  start: () => ({
    puzzleState: createInitialPackingPuzzleState(packingPuzzleTutorialBoard),
    rejected: null,
  }),
  goal: () => ({ puzzleState: solution, rejected: null }),
  perform: performPackingPuzzleTutorialAction,
  describeViolation: ({ step }, { puzzleState, rejected }) => {
    if (rejected === null) {
      throw new Error("Packing puzzle tutorial violation needs a rejection");
    }
    return {
      headline: obstacleHeadlines[rejected.obstacle],
      detail: describeCorrection(step, puzzleState, rejected.pieceIndex),
    };
  },
};

export const _private = {
  solution,
  longPieceIndex,
  turnedPieceIndex,
  squarePieceIndex,
  longNotch,
  listPlacementsOnCell,
  findNotch,
  findSmallGap,
};
