import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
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

export type PackingPuzzleTutorialRuleId = "fill" | "only";

export type PackingPuzzleTutorialAction =
  | { type: "tap"; pieceIndex: number }
  | { type: "drop"; pieceIndex: number; position: PackingPuzzleCell | null };

/** `notch` は、ピースを自分で選ばせる手順で、印を付けて見せるすき間の1マス。 */
export type PackingPuzzleTutorialStep =
  TutorialStep<PackingPuzzleTutorialRuleId> & {
    kind: "rotate" | "place";
    pieceIndex: number;
    notch: PackingPuzzleCell | null;
    offStepMessage: TutorialMessage;
    /** 置けない所で離したときに、当たった物に続けて言う直し方。 */
    correction: string;
  };

/** `obstacle` は、直前に置けない所で離したときに、置くのを妨げた物。 */
export type PackingPuzzleTutorialBoardState = {
  puzzleState: PackingPuzzleState;
  obstacle: PackingPuzzleObstacle | null;
};

export type PackingPuzzleTutorialSituation = TutorialSituation<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialStep
>;

/** 印を付ける所。`pieceIndex` のピースを指で示し、`cells` のマスを囲む。 */
export type PackingPuzzleTutorialCue = {
  pieceIndex: number | null;
  cells: readonly PackingPuzzleCell[];
};

export type PackingPuzzleTutorialHint = PackingPuzzleTutorialCue & {
  message: TutorialMessage;
};

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAABB/A#CBB/D#CCE/DD#CE/D#EEE",
  conditions: { initialRotations: [2, 0, 1, 2, 3] },
};

export const packingPuzzleTutorialBoard = createPackingPuzzleProblem(identity);
const solution = createPackingPuzzleSolution(identity);

/** 端のすき間に入るピース・運ぶだけのピース・チョコの間に入るピース。残りの2つは、手を離した後に置く。 */
const [edgePieceIndex, squarePieceIndex, wedgedPieceIndex] = [0, 1, 3] as const;

const edgeNotch: PackingPuzzleCell = { row: 1, column: 0 };

const notchMessage: TutorialMessage = {
  headline: "印のすき間に入るピースは\n残りの中に1つだけです",
  detail: "形を見比べて選び\n向きを合わせて運びます",
};

const steps: readonly PackingPuzzleTutorialStep[] = [
  {
    message: {
      headline: "このピースを印の所へ運びます",
      detail: "すべてのピースを使って\nチョコのほかをすき間なく埋めます",
    },
    introducedRuleId: "fill",
    kind: "place",
    pieceIndex: squarePieceIndex,
    notch: null,
    offStepMessage: {
      headline: "印の所に濃い影が出たら離します",
      detail: null,
    },
    correction: "印の所に濃い影が出たら離します",
  },
  {
    message: {
      headline: "手元のピースは押すと回ります",
      detail: "このピースを押して右に90度回します",
    },
    introducedRuleId: null,
    kind: "rotate",
    pieceIndex: wedgedPieceIndex,
    notch: null,
    offStepMessage: {
      headline: "運ばずに押すと回ります",
      detail: "このピースを押して右に90度回します",
    },
    correction: "このピースを押して右に90度回します",
  },
  {
    message: {
      headline: "チョコの間に入る向きに回して\n印の所へ運びます",
      detail: null,
    },
    introducedRuleId: null,
    kind: "place",
    pieceIndex: wedgedPieceIndex,
    notch: null,
    offStepMessage: {
      headline: "印の形に合う向きに回して\n印の所へ運びます",
      detail: null,
    },
    correction: "手元で押して印の形に合う向きに回します",
  },
  {
    message: notchMessage,
    introducedRuleId: "only",
    kind: "place",
    pieceIndex: edgePieceIndex,
    notch: edgeNotch,
    offStepMessage: {
      headline: "先に印のすき間を埋めます",
      detail: "入るピースを見比べて選びます",
    },
    correction: "印のすき間に入るピースを見比べます",
  },
];

const obstacleHeadlines: Record<PackingPuzzleObstacle, string> = {
  outside: "枠からはみ出しました",
  "closed-cell": "チョコに重なりました",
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
  return kind === "place"
    ? isPieceSettled(state, pieceIndex)
    : state[pieceIndex]?.rotation !== 0;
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
  return (
    (step.notch !== null || pieceIndex === step.pieceIndex) &&
    (step.kind === "place" || type === "tap")
  );
}

function performPackingPuzzleTutorialAction(
  { step }: PackingPuzzleTutorialSituation,
  boardState: PackingPuzzleTutorialBoardState,
  action: PackingPuzzleTutorialAction,
): { state: PackingPuzzleTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { puzzleState } = boardState;
  const ignored = { state: boardState, outcome: "ignored" } as const;
  if (step !== null && !isAllowedInStep(step, puzzleState, action)) {
    return ignored;
  }
  const next = applyAction(puzzleState, action);
  const obstacle = findDropObstacle(puzzleState, action);
  const state = { puzzleState: next, obstacle };
  if (obstacle !== null) {
    return { state, outcome: "violated" };
  }
  if (next === puzzleState) {
    return ignored;
  }
  if (isPackingPuzzleSolved(packingPuzzleTutorialBoard, next)) {
    return { state, outcome: "solved" };
  }
  if (step === null) {
    return { state, outcome: "continued" };
  }
  if (isStepDone(step, next)) {
    return { state, outcome: "stepped" };
  }
  return action.type === "tap" ? { state, outcome: "continued" } : ignored;
}

/** ルールでは打てるが、手順の手ではないので受け付けなかった操作か。 */
export function isPackingPuzzleTutorialOffStepDrop(
  { step }: PackingPuzzleTutorialSituation,
  { puzzleState }: PackingPuzzleTutorialBoardState,
  action: PackingPuzzleTutorialAction,
): boolean {
  if (step === null || action.type === "tap" || action.position === null) {
    return false;
  }
  if (step.kind === "rotate") {
    return action.pieceIndex === step.pieceIndex;
  }
  if (!isAllowedInStep(step, puzzleState, action)) {
    return false;
  }
  const next = applyAction(puzzleState, action);
  return (
    (next[action.pieceIndex]?.position ?? null) !== null &&
    !isStepDone(step, next)
  );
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

export function getPackingPuzzleTutorialCue({
  step,
}: PackingPuzzleTutorialSituation): PackingPuzzleTutorialCue {
  if (step === null) {
    return { pieceIndex: null, cells: [] };
  }
  const { kind, pieceIndex, notch } = step;
  if (notch !== null) {
    return { pieceIndex: null, cells: [notch] };
  }
  return {
    pieceIndex,
    cells: kind === "place" ? listSolutionCells(pieceIndex) : [],
  };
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

/** 入る置き方が1つだけのすき間のうち、いちばん狭い所の1マス。 */
function findNotch(state: PackingPuzzleState): PackingPuzzleCell | null {
  const emptyCells = listEmptyCells(state);
  function countEmptyNeighbors({ row, column }: PackingPuzzleCell): number {
    return emptyCells.filter(
      (other) =>
        Math.abs(other.row - row) + Math.abs(other.column - column) === 1,
    ).length;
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

/** 手を離した後の手がかり。答えと違う所に置いたピースがあれば、残りが入らなくなるので、先に戻させる。 */
export function findPackingPuzzleTutorialHint({
  puzzleState,
}: PackingPuzzleTutorialBoardState): PackingPuzzleTutorialHint | null {
  const misplacedIndex = puzzleState.findIndex(
    ({ position }, pieceIndex) =>
      position !== null && !isPieceSettled(puzzleState, pieceIndex),
  );
  if (misplacedIndex >= 0) {
    return {
      pieceIndex: misplacedIndex,
      cells: [],
      message: {
        headline: "このピースを押して手元に戻します",
        detail: "ここに置くと残りのピースが入りません",
      },
    };
  }
  const [pieceIndex, ...others] = listUnplacedPieces(puzzleState);
  if (pieceIndex === undefined) {
    return null;
  }
  const notch = others.length === 0 ? null : findNotch(puzzleState);
  return notch === null
    ? {
        pieceIndex,
        cells: listSolutionCells(pieceIndex),
        message: {
          headline: "印の形に合う向きに回して\n印の所へ運びます",
          detail: null,
        },
      }
    : { pieceIndex: null, cells: [notch], message: notchMessage };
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
    goalCaption: "チョコのほかがすき間なく埋まっています",
  },
  rules: [
    { id: "fill", label: "すべてのピースでチョコのほかを埋めます" },
    { id: "only", label: "すき間に1つだけ合うピースを回して入れます" },
  ],
  steps,
  freePlay: {
    headline: "残りも狭いすき間を見て\n入るピースを見つけます",
    detail: "置いたピースは押すと手元に戻ります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番も狭いすき間から順に埋めます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の枠も狭いすき間から埋めます",
    },
  },
  start: () => ({
    puzzleState: createInitialPackingPuzzleState(packingPuzzleTutorialBoard),
    obstacle: null,
  }),
  goal: () => ({ puzzleState: solution, obstacle: null }),
  perform: performPackingPuzzleTutorialAction,
  describeViolation: ({ step }, { obstacle }) => {
    if (obstacle === null) {
      throw new Error("Packing puzzle tutorial violation needs an obstacle");
    }
    return {
      headline: obstacleHeadlines[obstacle],
      detail: step?.correction ?? "濃い影が出る所で離します",
    };
  },
};

export const _private = {
  solution,
  edgePieceIndex,
  squarePieceIndex,
  wedgedPieceIndex,
  edgeNotch,
  listPlacementsOnCell,
  findNotch,
};
