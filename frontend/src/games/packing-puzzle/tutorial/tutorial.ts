import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  getPackingPuzzlePieceShape,
  isPackingPuzzleSolved,
  listPackingPuzzleCoveredCells,
} from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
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

export type PackingPuzzleTutorialRuleId = "fill" | "rotate" | "fit" | "only";

export type PackingPuzzleTutorialAction =
  | { type: "tap"; pieceIndex: number }
  | { type: "drop"; pieceIndex: number; position: PackingPuzzleCell };

/** `marked` が `false` の手順は、ピースと置く所を自分で探させる。 */
export type PackingPuzzleTutorialStep =
  TutorialStep<PackingPuzzleTutorialRuleId> & {
    kind: "rotate" | "place";
    pieceIndex: number;
    marked: boolean;
    offStepMessage: TutorialMessage | null;
  };

export type PackingPuzzleTutorialSituation = TutorialSituation<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialStep
>;

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 2, 3, 0] },
};

export const packingPuzzleTutorialBoard = createPackingPuzzleProblem(identity);
const solution = createPackingPuzzleSolution(identity);

const [largePieceIndex, forkedPieceIndex, hookedPieceIndex, squarePieceIndex] =
  [0, 1, 2, 3] as const;

/** 最後の手順の後には `largePieceIndex` のピースだけが残り、残りのすき間の形そのままになる。 */
const steps: readonly PackingPuzzleTutorialStep[] = [
  {
    message: {
      headline: "このピースを印の所へ運びます",
      detail: "全部のピースで枠をすき間なく埋めます",
    },
    introducedRuleId: "fill",
    kind: "place",
    pieceIndex: squarePieceIndex,
    marked: true,
    offStepMessage: null,
  },
  {
    message: {
      headline: "手元のピースは押すと回ります",
      detail: "このピースを押して90度回します",
    },
    introducedRuleId: "rotate",
    kind: "rotate",
    pieceIndex: hookedPieceIndex,
    marked: true,
    offStepMessage: null,
  },
  {
    message: {
      headline: "穴の下の細いすき間に\nぴったり入る形になりました",
      detail: "印の所へ運びます",
    },
    introducedRuleId: "fit",
    kind: "place",
    pieceIndex: hookedPieceIndex,
    marked: true,
    offStepMessage: null,
  },
  {
    message: {
      headline: "右のくぼみに入るピースは\n残りの中に1つだけです",
      detail: "見比べて選び\n回してから置きます",
    },
    introducedRuleId: "only",
    kind: "place",
    pieceIndex: forkedPieceIndex,
    marked: false,
    offStepMessage: {
      headline: "まず右のくぼみを埋めます",
      detail: "くぼみに入る形のピースを選びます",
    },
  },
];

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
    : state[pieceIndex]?.rotation === solution[pieceIndex]?.rotation;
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

/** 枠に掛けて離したのに入らなかったか。枠の外で離すのは手元へ戻す操作なので含めない。 */
function isRejectedDrop(
  before: PackingPuzzleState,
  after: PackingPuzzleState,
  action: PackingPuzzleTutorialAction,
): boolean {
  if (
    action.type !== "drop" ||
    after[action.pieceIndex]?.position !== null ||
    before[action.pieceIndex] === undefined
  ) {
    return false;
  }
  const { rowCount, columnCount } = packingPuzzleTutorialBoard.frame;
  return listPackingPuzzleCoveredCells(
    getPackingPuzzlePieceShape(
      packingPuzzleTutorialBoard,
      before,
      action.pieceIndex,
    ),
    action.position,
  ).some(
    ({ row, column }) =>
      row >= 0 && row < rowCount && column >= 0 && column < columnCount,
  );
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
    (!step.marked || pieceIndex === step.pieceIndex) &&
    (step.kind === "place" || type === "tap")
  );
}

function performPackingPuzzleTutorialAction(
  { step }: PackingPuzzleTutorialSituation,
  state: PackingPuzzleState,
  action: PackingPuzzleTutorialAction,
): { state: PackingPuzzleState; outcome: TutorialMoveOutcome } {
  if (step !== null && !isAllowedInStep(step, state, action)) {
    return { state, outcome: "ignored" };
  }
  const next = applyAction(state, action);
  if (isRejectedDrop(state, next, action)) {
    return { state: next, outcome: "violated" };
  }
  if (next === state) {
    return { state, outcome: "ignored" };
  }
  if (isPackingPuzzleSolved(packingPuzzleTutorialBoard, next)) {
    return { state: next, outcome: "solved" };
  }
  if (step === null) {
    return { state: next, outcome: "continued" };
  }
  if (isStepDone(step, next)) {
    return { state: next, outcome: "stepped" };
  }
  return action.type === "tap"
    ? { state: next, outcome: "continued" }
    : { state, outcome: "ignored" };
}

/** 枠には入るが、手順の置き方ではないので置かせなかった操作か。 */
export function isPackingPuzzleTutorialOffStepDrop(
  { step }: PackingPuzzleTutorialSituation,
  state: PackingPuzzleState,
  action: PackingPuzzleTutorialAction,
): boolean {
  if (
    step === null ||
    action.type !== "drop" ||
    !isAllowedInStep(step, state, action)
  ) {
    return false;
  }
  const next = applyAction(state, action);
  return (
    (next[action.pieceIndex]?.position ?? null) !== null &&
    !isStepDone(step, next)
  );
}

export function listPackingPuzzleTutorialTargetCells({
  step,
}: PackingPuzzleTutorialSituation): PackingPuzzleCell[] {
  const position =
    step?.marked && step.kind === "place"
      ? (solution[step.pieceIndex]?.position ?? null)
      : null;
  return step === null || position === null
    ? []
    : listPackingPuzzleCoveredCells(
        getPackingPuzzlePieceShape(
          packingPuzzleTutorialBoard,
          solution,
          step.pieceIndex,
        ),
        position,
      );
}

export const PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

export function getPackingPuzzleTutorialProgressRatio(
  state: PackingPuzzleState,
): number {
  const settledCount = state.filter((_, pieceIndex) =>
    isPieceSettled(state, pieceIndex),
  ).length;
  return settledCount / PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT;
}

export const packingPuzzleTutorial: Tutorial<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialStep,
  PackingPuzzleState,
  PackingPuzzleTutorialAction
> = {
  intro: {
    purpose: "形の違うピースを枠に詰め込むパズルです",
    goalCaption: "全部のピースが\nすき間なく入っています",
  },
  rules: [
    { id: "fill", label: "全部のピースで枠をすき間なく埋めます" },
    { id: "rotate", label: "手元のピースは押すと90度回ります" },
    { id: "fit", label: "すき間の形に合う向きにして運びます" },
    { id: "only", label: "入るピースが1つだけの所を見つけて置きます" },
  ],
  steps,
  freePlay: {
    headline: "残りのピースを入れて完成させましょう",
    detail: null,
  },
  completion: {
    home: { headline: "完成です", detail: "本番はもっと大きな枠です" },
    play: { headline: "完成です", detail: "プレイ中の枠と同じルールです" },
  },
  start: () => createInitialPackingPuzzleState(packingPuzzleTutorialBoard),
  goal: () => solution,
  perform: performPackingPuzzleTutorialAction,
  describeViolation: () => ({
    headline: "重なる所やはみ出す所には\n置けません",
    detail: "ピースは手元に戻ります",
  }),
};

export const _private = {
  solution,
  largePieceIndex,
  forkedPieceIndex,
  hookedPieceIndex,
  squarePieceIndex,
};
