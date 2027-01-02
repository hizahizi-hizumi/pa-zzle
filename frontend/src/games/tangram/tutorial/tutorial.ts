import {
  getPlacedTangramPolygon,
  type TangramBoard,
  type TangramPieceState,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  findTangramObstacle,
  type TangramObstacle,
} from "@/games/tangram/puzzle/covered-area";
import {
  isSamePoint,
  type TangramPoint,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  parseTangramOutline,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";
import {
  type TangramOrientation,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import {
  performTangramAction,
  type TangramAction,
} from "@/games/tangram/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type TangramTutorialRuleId = "fill" | "turn" | "corner";

/**
 * - `turn`: 示したピースを、印の形に合う向きまで押して回す。
 * - `carry`: 示したピースを、印の所へ運ぶ。
 * - `flip`: 平行四辺形を裏返す。
 * - `choose`: 印のあるとがった角に入るピースを、手元から選んで置く。`pieceIndex` は、答えでそこに入るピース。
 */
export type TangramTutorialStep = TutorialStep<TangramTutorialRuleId> & {
  kind: "turn" | "carry" | "flip" | "choose";
  pieceIndex: number;
  /** 手順の手ではないので受け付けなかったときの一言。 */
  offStepMessage: TutorialMessage;
};

/** `rejected` は、直前に置けない所で離したピースと、置くのを妨げた物。 */
export type TangramTutorialBoardState = {
  puzzleState: TangramState;
  rejected: { pieceIndex: number; obstacle: TangramObstacle } | null;
};

export type TangramTutorialSituation = TutorialSituation<
  TangramTutorialRuleId,
  TangramTutorialStep
>;

/**
 * - `pieceIndex`・`gesture`: 押すか運ぶピースか、裏返すボタンを指で示す。選ばせる手順では `null`。
 * - `target`: 置く所。形のとおりに囲む。
 * - `corner`: 入るピースを選ばせる、影のとがった角。
 */
export type TangramTutorialGuide = {
  operation: {
    pieceIndex: number;
    gesture: "press" | "carry" | "flip";
  } | null;
  target: TangramPolygon | null;
  corner: TangramPoint | null;
  message: TutorialMessage | null;
};

export const tangramTutorialBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 1,1 2,0 2,2 1,3 2,4 4,4 5,3 5,5 4,6 0,6"),
};

const solution = parseTangramState(
  "3@2,4 1@2,4 1@4,4 3f@4,6 1@1,1 3@1,1 7@1,1",
);

const [mediumIndex, parallelogramIndex, leftEarIndex, rightEarIndex] = [
  2, 3, 5, 6,
] as const;

/** 始めに手元にあるピース。大きい三角形2枚と正方形は、答えの所に置いてある。 */
const handPieces = [
  mediumIndex,
  parallelogramIndex,
  leftEarIndex,
  rightEarIndex,
] as const;

const start: TangramState = solution
  .with(mediumIndex, { turn: 7, flipped: false, position: null })
  .with(parallelogramIndex, { turn: 3, flipped: false, position: null })
  .with(leftEarIndex, { turn: 1, flipped: false, position: null })
  .with(rightEarIndex, { turn: 5, flipped: false, position: null });

/** 左の耳の先。 */
const sharpCorner = tangramTutorialBoard.outline[0]!;

const steps: readonly TangramTutorialStep[] = [
  {
    kind: "turn",
    pieceIndex: mediumIndex,
    message: {
      headline: "手元のピースは押すと回ります",
      detail: "この三角形を印と同じ向きになるまで押します",
    },
    introducedRuleId: "turn",
    offStepMessage: {
      headline: "先にこの三角形を押して回します",
      detail: "1回押すと右に45度回ります",
    },
  },
  {
    kind: "carry",
    pieceIndex: mediumIndex,
    message: {
      headline: "この三角形を印の所へ運んで置きます",
      detail: "濃い形が印に重なったら離します",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "この三角形を押さえたまま運び\n濃い形が印に重なったら離します",
      detail: "指で運ぶとピースは指の少し上に見えます",
    },
  },
  {
    kind: "flip",
    pieceIndex: parallelogramIndex,
    message: {
      headline: "平行四辺形は\n回すだけでは合わないことがあります",
      detail: "隣のボタンを押して裏返します",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "先に平行四辺形を裏返します",
      detail: "平行四辺形の隣のボタンを押します",
    },
  },
  {
    kind: "choose",
    pieceIndex: leftEarIndex,
    message: {
      headline: "影のとがった角を見ると\n入るピースが分かります",
      detail: "印の角に入るピースを選び\n向きを合わせて運びます",
    },
    introducedRuleId: "corner",
    offStepMessage: {
      headline: "先に印の角を埋めます",
      detail: "角の形と見比べて\nピースと向きを選びます",
    },
  },
];

const obstacleHeadlines: Record<TangramObstacle, string> = {
  outside: "影からはみ出しました",
  piece: "置いてあるピースに重なりました",
};

function isSamePlacement(
  piece: TangramPieceState,
  solved: TangramPieceState,
): boolean {
  return (
    isSameOrientation(piece, solved) &&
    piece.position !== null &&
    solved.position !== null &&
    isSamePoint(piece.position, solved.position)
  );
}

function isSameOrientation(
  piece: TangramOrientation,
  solved: TangramOrientation,
): boolean {
  return piece.turn === solved.turn && piece.flipped === solved.flipped;
}

/** 同じ形の2枚は、どちらがどちらの所に入ってもよい。 */
function listInterchangeablePieces(pieceIndex: number): number[] {
  return [...tangramPieces.keys()].filter(
    (index) => tangramPieces[index] === tangramPieces[pieceIndex],
  );
}

function isPieceSettled(state: TangramState, pieceIndex: number): boolean {
  return listInterchangeablePieces(pieceIndex).some((index) =>
    isSamePlacement(state[pieceIndex]!, solution[index]!),
  );
}

/** 答えで `pieceIndex` のピースが入る所が、埋まっているか。 */
function isSpotFilled(state: TangramState, pieceIndex: number): boolean {
  return listInterchangeablePieces(pieceIndex).some((index) =>
    isSamePlacement(state[index]!, solution[pieceIndex]!),
  );
}

function isStepDone(
  { kind, pieceIndex }: TangramTutorialStep,
  state: TangramState,
): boolean {
  switch (kind) {
    case "turn":
      return isSameOrientation(state[pieceIndex]!, solution[pieceIndex]!);
    case "flip":
      return state[pieceIndex]!.flipped === solution[pieceIndex]!.flipped;
    case "carry":
    case "choose":
      return isSpotFilled(state, pieceIndex);
  }
}

function isAllowedInStep(
  { kind, pieceIndex }: TangramTutorialStep,
  state: TangramState,
  action: TangramAction,
): boolean {
  switch (kind) {
    case "turn":
      return action.type === "tap" && action.pieceIndex === pieceIndex;
    case "carry":
      return action.type === "drop" && action.pieceIndex === pieceIndex;
    case "flip":
      return action.type === "flip";
    case "choose":
      return state[action.pieceIndex]!.position === null;
  }
}

function performTangramTutorialAction(
  { step }: TangramTutorialSituation,
  boardState: TangramTutorialBoardState,
  action: TangramAction,
): { state: TangramTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { puzzleState } = boardState;
  const ignored = { state: boardState, outcome: "ignored" } as const;
  if (step !== null && !isAllowedInStep(step, puzzleState, action)) {
    return ignored;
  }
  const next = performTangramAction(tangramTutorialBoard, puzzleState, action);
  const obstacle =
    action.type === "drop"
      ? findTangramObstacle(
          tangramTutorialBoard,
          puzzleState,
          action.pieceIndex,
          action.center,
        )
      : null;
  if (obstacle !== null) {
    const { pieceIndex } = action;
    return {
      state: { puzzleState: next, rejected: { pieceIndex, obstacle } },
      outcome: "violated",
    };
  }
  if (next === puzzleState) {
    return ignored;
  }
  const state = { puzzleState: next, rejected: null };
  if (isTangramSolved(tangramTutorialBoard, next)) {
    return { state, outcome: "solved" };
  }
  if (step === null) {
    return { state, outcome: "continued" };
  }
  if (isStepDone(step, next)) {
    return { state, outcome: "stepped" };
  }
  // 印と違う所に置いたピースは置いたままにせず、もう一度運ばせる。
  return action.type === "drop" ? ignored : { state, outcome: "continued" };
}

function getTarget(pieceIndex: number): TangramPolygon {
  return getPlacedTangramPolygon(solution, pieceIndex)!;
}

const stepGestures = { turn: "press", carry: "carry", flip: "flip" } as const;

export function guideTangramTutorialStep({
  kind,
  pieceIndex,
}: TangramTutorialStep): TangramTutorialGuide {
  return kind === "choose"
    ? { operation: null, target: null, corner: sharpCorner, message: null }
    : {
        operation: { pieceIndex, gesture: stepGestures[kind] },
        // 裏返した平行四辺形をどこに置くかは、手を離した後に自分で見つけさせる。
        target: kind === "flip" ? null : getTarget(pieceIndex),
        corner: null,
        message: null,
      };
}

/** ヒントは、入るピースが1枚に決まるとがった角から案内する。 */
const hintOrder = [
  rightEarIndex,
  leftEarIndex,
  ...[...tangramPieces.keys()].filter(
    (index) => index !== rightEarIndex && index !== leftEarIndex,
  ),
];

/** 答えで `spotIndex` のピースが入る所へ、手元の同じ形のピースを向きを合わせて運ばせる。 */
function guideToSpot(
  state: TangramState,
  spotIndex: number,
): TangramTutorialGuide {
  const solved = solution[spotIndex]!;
  const pieceIndex = listInterchangeablePieces(spotIndex).find(
    (index) => state[index]!.position === null,
  )!;
  const piece = state[pieceIndex]!;
  function getGesture(): "press" | "carry" | "flip" {
    if (piece.flipped !== solved.flipped) return "flip";
    return piece.turn === solved.turn ? "carry" : "press";
  }
  return {
    operation: { pieceIndex, gesture: getGesture() },
    target: getTarget(spotIndex),
    corner: null,
    message: {
      headline: "このピースを印の形に合う向きにして\n印の所へ運びます",
      detail: null,
    },
  };
}

/** 手を離した後に「ヒント」で求められたときの案内。 */
export function findTangramTutorialHint({
  puzzleState,
}: TangramTutorialBoardState): TangramTutorialGuide | null {
  const misplacedIndex = puzzleState.findIndex(
    ({ position }, pieceIndex) =>
      position !== null && !isPieceSettled(puzzleState, pieceIndex),
  );
  if (misplacedIndex >= 0) {
    return {
      operation: { pieceIndex: misplacedIndex, gesture: "press" },
      target: null,
      corner: null,
      message: {
        headline: "このピースを押して手元に戻します",
        detail: "空いた所の形をもう一度見比べます",
      },
    };
  }
  const spotIndex = hintOrder.find(
    (pieceIndex) => !isSpotFilled(puzzleState, pieceIndex),
  );
  return spotIndex === undefined ? null : guideToSpot(puzzleState, spotIndex);
}

export const TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT = handPieces.length;

export function getTangramTutorialProgressRatio({
  puzzleState,
}: TangramTutorialBoardState): number {
  const settledCount = handPieces.filter((pieceIndex) =>
    isSpotFilled(puzzleState, pieceIndex),
  ).length;
  return settledCount / TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT;
}

/** 置けない所で離した後の、直し方。 */
function describeCorrection(
  step: TangramTutorialStep | null,
  state: TangramState,
  pieceIndex: number,
): string {
  if (step === null) {
    return "空いた所の形と見比べて\n向きを変えるかほかのピースを選びます";
  }
  if (step.kind !== "choose") {
    return "濃い形が印に重なったら離します";
  }
  if (!listInterchangeablePieces(step.pieceIndex).includes(pieceIndex)) {
    return "角の形と見比べてほかのピースを選びます";
  }
  return isSameOrientation(state[pieceIndex]!, solution[step.pieceIndex]!)
    ? "濃い形が印の角に出たら離します"
    : "ピースを押して角に合う向きに回します";
}

export const tangramTutorial: Tutorial<
  TangramTutorialRuleId,
  TangramTutorialStep,
  TangramTutorialBoardState,
  TangramAction
> = {
  intro: {
    purpose: "影を7枚のピースで埋めるパズルです",
    goalCaption: "影がすき間なく埋まると完成です",
  },
  // `fill` は、導入の解き終えた盤面で伝える。
  rules: [
    { id: "fill", label: "7枚を全部使って影を埋めます" },
    { id: "turn", label: "ピースは45度ずつ回せます" },
    { id: "corner", label: "影のとがった角から入るピースを探します" },
  ],
  steps,
  freePlay: {
    headline: "残りのピースで影を埋めます",
    detail:
      "とがった角や細い所に入るピースを探します\n置いたピースは押すと手元に戻ります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番の問題も影のとがった角や細い所から埋めます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の問題も同じように埋めます",
    },
  },
  start: () => ({ puzzleState: start, rejected: null }),
  goal: () => ({ puzzleState: solution, rejected: null }),
  perform: performTangramTutorialAction,
  describeViolation: ({ step }, { puzzleState, rejected }) => {
    if (rejected === null) {
      throw new Error("Tangram tutorial violation needs a rejected piece");
    }
    return {
      headline: obstacleHeadlines[rejected.obstacle],
      detail: describeCorrection(step, puzzleState, rejected.pieceIndex),
    };
  },
};

export const _private = { solution, start, steps, handPieces, sharpCorner };
