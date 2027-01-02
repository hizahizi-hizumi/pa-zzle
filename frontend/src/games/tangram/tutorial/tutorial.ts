import {
  getPlacedTangramPolygon,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  findTangramObstacle,
  type TangramObstacle,
} from "@/games/tangram/puzzle/covered-area";
import { isSamePoint } from "@/games/tangram/puzzle/geometry";
import {
  parseTangramOutline,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";
import {
  isTangramPieceFlippable,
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

export type TangramTutorialRuleId = "fill" | "turn" | "compare";

/**
 * - `turn`: 示したピースを、印の形に合う向きまで押して回す。
 * - `carry`: 示したピースを、印の所へ運ぶ。
 * - `flip`: 平行四辺形を、印の形に合うように裏返す。
 */
export type TangramTutorialStep = TutorialStep<TangramTutorialRuleId> & {
  kind: "turn" | "carry" | "flip";
  pieceIndex: number;
  /** 手順の手ではないので受け付けなかったときの一言。 */
  offStepMessage: TutorialMessage;
};

/** `obstacle` は、直前に置けない所で離したピースを、置くのを妨げた物。 */
export type TangramTutorialBoardState = {
  puzzleState: TangramState;
  obstacle: TangramObstacle | null;
};

export type TangramTutorialSituation = TutorialSituation<
  TangramTutorialRuleId,
  TangramTutorialStep
>;

/** `pieceIndex` のピースか裏返すボタンを指で示し、`target` があれば、そのピースの答えの所を形のとおりに囲む。 */
export type TangramTutorialGuide = {
  pieceIndex: number;
  gesture: "press" | "carry" | "flip";
  showsTarget: boolean;
  message: TutorialMessage | null;
};

export const tangramTutorialBoard: TangramBoard = {
  outline: parseTangramOutline("0,0 1,1 2,0 2,2 1,3 2,4 4,4 5,3 5,5 4,6 0,6"),
};

const solution = parseTangramState(
  "3@2,4 1@2,4 1@4,4 3f@4,6 1@1,1 3@1,1 7@1,1",
);

const [mediumIndex, parallelogramIndex, smallIndex] = [2, 3, 5] as const;

/** 始めに手元にあるピース。ほかの4枚は、答えの所に置いてある。 */
const handPieces = [mediumIndex, parallelogramIndex, smallIndex] as const;

const start: TangramState = solution
  .with(mediumIndex, { turn: 7, flipped: false, position: null })
  .with(parallelogramIndex, { turn: 1, flipped: false, position: null })
  .with(smallIndex, { turn: 1, flipped: false, position: null });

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
      detail: "角の近くで離すとぴったり合います",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "この三角形を押さえたまま運び\n印に重なったら離します",
      detail: "指で運ぶとピースは指の少し上に見えます",
    },
  },
  {
    kind: "flip",
    pieceIndex: parallelogramIndex,
    message: {
      headline: "平行四辺形だけは\n回しても印の形に合わないことがあります",
      detail: "隣のボタンで裏返します",
    },
    introducedRuleId: null,
    offStepMessage: {
      headline: "先に平行四辺形を裏返します",
      detail: "平行四辺形の隣のボタンを押します",
    },
  },
];

const obstacleHeadlines: Record<TangramObstacle, string> = {
  outside: "影からはみ出しました",
  piece: "置いてあるピースに重なりました",
  "no-corner": "近くに合わせる角がありません",
};

function isPieceSettled(state: TangramState, pieceIndex: number): boolean {
  const piece = state[pieceIndex]!;
  const solved = solution[pieceIndex]!;
  return (
    piece.position !== null &&
    piece.turn === solved.turn &&
    piece.flipped === solved.flipped &&
    isSamePoint(piece.position, solved.position!)
  );
}

function isPieceOriented(state: TangramState, pieceIndex: number): boolean {
  return (
    state[pieceIndex]!.turn === solution[pieceIndex]!.turn &&
    state[pieceIndex]!.flipped === solution[pieceIndex]!.flipped
  );
}

const allowedActions = {
  turn: "tap",
  carry: "drop",
  flip: "flip",
} as const satisfies Record<TangramTutorialStep["kind"], TangramAction["type"]>;

function isStepDone(
  { kind, pieceIndex }: TangramTutorialStep,
  state: TangramState,
): boolean {
  return kind === "carry"
    ? isPieceSettled(state, pieceIndex)
    : isPieceOriented(state, pieceIndex);
}

function performTangramTutorialAction(
  { step }: TangramTutorialSituation,
  boardState: TangramTutorialBoardState,
  action: TangramAction,
): { state: TangramTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { puzzleState } = boardState;
  const ignored = { state: boardState, outcome: "ignored" } as const;
  if (
    step !== null &&
    (action.type !== allowedActions[step.kind] ||
      action.pieceIndex !== step.pieceIndex)
  ) {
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
    return { state: { puzzleState: next, obstacle }, outcome: "violated" };
  }
  if (next === puzzleState) {
    return ignored;
  }
  const state = { puzzleState: next, obstacle: null };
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
  return step.kind === "carry" ? ignored : { state, outcome: "continued" };
}

export function guideTangramTutorialStep({
  kind,
  pieceIndex,
}: TangramTutorialStep): TangramTutorialGuide {
  return {
    pieceIndex,
    gesture: kind === "turn" ? "press" : kind,
    showsTarget: true,
    message: null,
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
      pieceIndex: misplacedIndex,
      gesture: "press",
      showsTarget: false,
      message: {
        headline: "このピースを押して手元に戻します",
        detail: "空いた所の形をもう一度見比べます",
      },
    };
  }
  const pieceIndex = puzzleState.findIndex(({ position }) => position === null);
  if (pieceIndex < 0) {
    return null;
  }
  const { flipped } = puzzleState[pieceIndex]!;
  const turned = isPieceOriented(puzzleState, pieceIndex);
  const needsFlip =
    isTangramPieceFlippable(tangramPieces[pieceIndex]!) &&
    flipped !== solution[pieceIndex]!.flipped;
  return {
    pieceIndex,
    gesture: needsFlip ? "flip" : turned ? "carry" : "press",
    showsTarget: true,
    message: {
      headline: "印の形に合う向きにして\n印の所へ運びます",
      detail: null,
    },
  };
}

export function getTangramTutorialTarget(pieceIndex: number) {
  return getPlacedTangramPolygon(solution, pieceIndex)!;
}

export const TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT = handPieces.length;

export function getTangramTutorialProgressRatio({
  puzzleState,
}: TangramTutorialBoardState): number {
  const settledCount = handPieces.filter((pieceIndex) =>
    isPieceSettled(puzzleState, pieceIndex),
  ).length;
  return settledCount / TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT;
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
  // `fill` は導入の解き終えた盤面で、`compare` は手を離した後の一言で伝える。
  rules: [
    { id: "fill", label: "7枚を全部使って影を埋めます" },
    { id: "turn", label: "ピースは45度ずつ回せます" },
    { id: "compare", label: "影の輪郭とピースの辺の長さを見比べます" },
  ],
  steps,
  freePlay: {
    headline: "残りのピースで影を埋めます",
    detail:
      "空いた所の辺の長さとピースを見比べます\n置いたピースは押すと手元に戻ります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番の問題も影の輪郭とピースを見比べながら埋めます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の問題も同じように埋めます",
    },
  },
  start: () => ({ puzzleState: start, obstacle: null }),
  goal: () => ({ puzzleState: solution, obstacle: null }),
  perform: performTangramTutorialAction,
  describeViolation: ({ step }, { obstacle }) => {
    if (obstacle === null) {
      throw new Error("Tangram tutorial violation needs an obstacle");
    }
    return {
      headline: obstacleHeadlines[obstacle],
      detail:
        step === null
          ? "置ける所の近くでは濃い形が出ます"
          : "濃い形が印に重なったら離します",
    };
  },
};

export const _private = { solution, start, steps };
