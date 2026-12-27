import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";
import {
  listWaterSortPourRejections,
  listWaterSortSourceRejections,
  selectWaterSortBottle,
  type WaterSortRejection,
} from "@/games/water-sort/puzzle/bottle-selection";
import {
  applyWaterSortMove,
  getWaterSortPourAmount,
  listWaterSortLegalMoves,
} from "@/games/water-sort/puzzle/rules";
import {
  createWaterSortStateKey,
  isCompleteWaterSortBottle,
  isWaterSortCleared,
  type WaterSortMove,
  type WaterSortState,
} from "@/games/water-sort/puzzle/state";
import { listWaterSortDistinctTransitions } from "@/games/water-sort/puzzle/transitions";

export type WaterSortTutorialRuleId = "where" | "together";

export type WaterSortTutorialAction = { bottleIndex: number };

export type WaterSortTutorialStep = TutorialStep<WaterSortTutorialRuleId> & {
  move: WaterSortMove;
  destinationMessage: TutorialMessage | null;
};

export type WaterSortTutorialRejection = WaterSortRejection | "no-room";

export type WaterSortTutorialMove =
  | { type: "selected" | "deselected"; bottleIndex: number }
  | {
      type: "poured";
      move: WaterSortMove;
      stateBefore: WaterSortState;
      leftover: boolean;
    }
  | {
      type: "rejected";
      bottleIndex: number;
      rejection: WaterSortTutorialRejection;
    };

export type WaterSortTutorialBoardState = {
  bottles: WaterSortState;
  sourceBottleIndex: number | null;
  lastMove: WaterSortTutorialMove | null;
};

export type WaterSortTutorialSituation = TutorialSituation<
  WaterSortTutorialRuleId,
  WaterSortTutorialStep
>;

const RED = 0;
const BLUE = 1;
const GREEN = 2;

const startState: WaterSortState = [
  [RED, RED, RED, BLUE],
  [RED, GREEN, GREEN, BLUE],
  [BLUE, GREEN, BLUE, GREEN],
  [],
  [],
];

const goalState: WaterSortState = [
  [RED, RED, RED, RED],
  [],
  [],
  [GREEN, GREEN, GREEN, GREEN],
  [BLUE, BLUE, BLUE, BLUE],
];

/** まとめて移すルールを示す前に、空の試験管、同じ印の上の順に1段ずつ注がせる。 */
const steps: readonly WaterSortTutorialStep[] = [
  {
    message: { headline: "注ぐ試験管をタップして選択します", detail: null },
    destinationMessage: {
      headline: "空の試験管をタップして注ぎます",
      detail: null,
    },
    introducedRuleId: null,
    move: { sourceBottleIndex: 2, destinationBottleIndex: 3 },
  },
  {
    message: {
      headline: "空の試験管だけでなく同じ印の上にも注げます",
      detail: null,
    },
    destinationMessage: null,
    introducedRuleId: "where",
    move: { sourceBottleIndex: 1, destinationBottleIndex: 2 },
  },
  {
    message: {
      headline: "同じ印が続いていたら\nまとめて注げます",
      detail: null,
    },
    destinationMessage: null,
    introducedRuleId: "together",
    move: { sourceBottleIndex: 1, destinationBottleIndex: 3 },
  },
];

function findSourceRejection(
  bottles: WaterSortState,
  bottleIndex: number,
): WaterSortTutorialRejection | null {
  const rejection =
    listWaterSortSourceRejections(bottles, bottleIndex)[0] ?? null;
  if (rejection !== "no-destination") {
    return rejection;
  }
  const top = bottles[bottleIndex]?.at(-1);
  const hasSameColorTop = bottles.some(
    (other, otherIndex) => otherIndex !== bottleIndex && other.at(-1) === top,
  );
  return hasSameColorTop ? "no-room" : "no-destination";
}

function countTopRun(bottle: readonly number[]): number {
  const top = bottle.at(-1);
  const firstOther = bottle.findLastIndex((color) => color !== top);
  return bottle.length - 1 - firstOther;
}

function findPourRejection(
  bottles: WaterSortState,
  move: WaterSortMove,
): "full" | "different-color" | null {
  const rejections = listWaterSortPourRejections(bottles, move);
  if (rejections.length === 0) {
    return null;
  }
  // 両方に当たる場合は、先に教える色の違いを理由にする。
  return rejections.includes("different-color") ? "different-color" : "full";
}

function listRulesForMove(
  bottles: WaterSortState,
  move: WaterSortMove,
): { pourable: boolean; ruleIds: WaterSortTutorialRuleId[] } {
  if (findPourRejection(bottles, move) !== null) {
    return { pourable: false, ruleIds: ["where"] };
  }
  const destination = bottles[move.destinationBottleIndex] ?? [];
  return {
    pourable: true,
    ruleIds: [
      ...(destination.length > 0 ? (["where"] as const) : []),
      ...(getWaterSortPourAmount(bottles, move) > 1
        ? (["together"] as const)
        : []),
    ],
  };
}

/** チュートリアル盤面は到達状態が少ないため、全探索で求める。 */
function countShortestMovesToClear(bottles: WaterSortState): number | null {
  const seen = new Set([createWaterSortStateKey(bottles)]);
  let frontier: WaterSortState[] = [bottles];
  for (let moveCount = 0; frontier.length > 0; moveCount += 1) {
    if (frontier.some(isWaterSortCleared)) {
      return moveCount;
    }
    const next: WaterSortState[] = [];
    for (const state of frontier) {
      for (const transition of listWaterSortDistinctTransitions(state)) {
        if (!seen.has(transition.stateKey)) {
          seen.add(transition.stateKey);
          next.push(transition.state);
        }
      }
    }
    frontier = next;
  }
  return null;
}

function findShortestMove(
  bottles: WaterSortState,
  sourceBottleIndex: number | null,
): WaterSortMove | null {
  let best: { move: WaterSortMove; remaining: number } | null = null;
  for (const move of listWaterSortLegalMoves(bottles)) {
    if (
      (sourceBottleIndex !== null &&
        move.sourceBottleIndex !== sourceBottleIndex) ||
      findSourceRejection(bottles, move.sourceBottleIndex) !== null
    ) {
      continue;
    }
    const next = applyWaterSortMove(bottles, move);
    const remaining = next ? countShortestMovesToClear(next) : null;
    if (remaining !== null && (best === null || remaining < best.remaining)) {
      best = { move, remaining };
    }
  }
  return best?.move ?? null;
}

function startWaterSortTutorial(): WaterSortTutorialBoardState {
  return {
    bottles: startState,
    sourceBottleIndex: null,
    lastMove: null,
  };
}

function getWaterSortTutorialGoal(): WaterSortTutorialBoardState {
  return { ...startWaterSortTutorial(), bottles: goalState };
}

function pour(
  state: WaterSortTutorialBoardState,
  move: WaterSortMove,
  stepping: boolean,
): { state: WaterSortTutorialBoardState; outcome: TutorialMoveOutcome } {
  const bottles = applyWaterSortMove(state.bottles, move);
  if (!bottles) {
    return { state, outcome: "ignored" };
  }
  const next: WaterSortTutorialBoardState = {
    bottles,
    sourceBottleIndex: null,
    lastMove: {
      type: "poured",
      move,
      stateBefore: state.bottles,
      leftover:
        getWaterSortPourAmount(state.bottles, move) <
        countTopRun(state.bottles[move.sourceBottleIndex] ?? []),
    },
  };
  if (isWaterSortCleared(bottles)) {
    return { state: next, outcome: "solved" };
  }
  return { state: next, outcome: stepping ? "stepped" : "continued" };
}

function reject(
  state: WaterSortTutorialBoardState,
  sourceBottleIndex: number | null,
  bottleIndex: number,
  rejection: WaterSortTutorialRejection,
): WaterSortTutorialBoardState {
  return {
    ...state,
    sourceBottleIndex,
    lastMove: { type: "rejected", bottleIndex, rejection },
  };
}

function performStep(
  step: WaterSortTutorialStep,
  earnedRuleIds: readonly WaterSortTutorialRuleId[],
  state: WaterSortTutorialBoardState,
  bottleIndex: number,
): { state: WaterSortTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { sourceBottleIndex, destinationBottleIndex } = step.move;
  if (state.sourceBottleIndex === null && bottleIndex === sourceBottleIndex) {
    return {
      state: {
        ...state,
        sourceBottleIndex,
        lastMove: { type: "selected", bottleIndex },
      },
      outcome: "continued",
    };
  }
  if (state.sourceBottleIndex !== sourceBottleIndex) {
    return { state, outcome: "ignored" };
  }
  if (bottleIndex === destinationBottleIndex) {
    return pour(state, step.move, true);
  }
  const rejection =
    bottleIndex === sourceBottleIndex
      ? null
      : findPourRejection(state.bottles, {
          sourceBottleIndex,
          destinationBottleIndex: bottleIndex,
        });
  if (rejection === null || !earnedRuleIds.includes("where")) {
    return { state, outcome: "ignored" };
  }
  return {
    state: reject(state, sourceBottleIndex, bottleIndex, rejection),
    outcome: "violated",
  };
}

function performFreePlay(
  state: WaterSortTutorialBoardState,
  bottleIndex: number,
): { state: WaterSortTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { bottles, sourceBottleIndex } = state;
  const selection = selectWaterSortBottle(
    bottles,
    sourceBottleIndex,
    bottleIndex,
  );
  switch (selection.type) {
    case "source-selected":
      return {
        state: {
          ...state,
          sourceBottleIndex: bottleIndex,
          lastMove: { type: "selected", bottleIndex },
        },
        outcome: "continued",
      };
    case "source-deselected":
      return {
        state: {
          ...state,
          sourceBottleIndex: null,
          lastMove: { type: "deselected", bottleIndex },
        },
        outcome: "continued",
      };
    case "invalid": {
      const rejection =
        sourceBottleIndex === null
          ? findSourceRejection(bottles, bottleIndex)
          : findPourRejection(bottles, {
              sourceBottleIndex,
              destinationBottleIndex: bottleIndex,
            });
      return rejection === null
        ? { state, outcome: "ignored" }
        : {
            state: reject(state, sourceBottleIndex, bottleIndex, rejection),
            outcome: "violated",
          };
    }
    case "pour":
      return pour(state, selection.move, false);
  }
}

function performWaterSortTutorialAction(
  { step, earnedRuleIds }: WaterSortTutorialSituation,
  state: WaterSortTutorialBoardState,
  { bottleIndex }: WaterSortTutorialAction,
): { state: WaterSortTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (!state.bottles[bottleIndex]) {
    return { state, outcome: "ignored" };
  }
  return step !== null
    ? performStep(step, earnedRuleIds, state, bottleIndex)
    : performFreePlay(state, bottleIndex);
}

const rejectionMessages = {
  empty: "空の試験管からは注げません",
  complete: "栓をした試験管からは注げません",
  "no-destination": "この試験管は\nいまどこにも注げません",
  "no-room": "同じ印が上にある試験管がいっぱいでいまは注げません",
  full: "いっぱいの試験管には注げません",
  "different-color": "違う印の上には注げません",
} as const satisfies Record<WaterSortTutorialRejection, string>;

function describeRejection(
  rejection: WaterSortTutorialRejection,
): TutorialMessage {
  return { headline: rejectionMessages[rejection], detail: null };
}

function describeWaterSortTutorialViolation(
  _situation: WaterSortTutorialSituation,
  { lastMove }: WaterSortTutorialBoardState,
): TutorialMessage {
  return lastMove?.type === "rejected"
    ? describeRejection(lastMove.rejection)
    : { headline: "その試験管には注げません", detail: null };
}

export function listWaterSortTutorialCompletedBottleIndices({
  bottles,
}: WaterSortTutorialBoardState): number[] {
  return bottles.flatMap((bottle, bottleIndex) =>
    isCompleteWaterSortBottle(bottle) ? [bottleIndex] : [],
  );
}

function countCompletedBottles(bottles: WaterSortState): number {
  return bottles.filter(isCompleteWaterSortBottle).length;
}

const COLOR_COUNT = countCompletedBottles(goalState);

export const WATER_SORT_TUTORIAL_PROGRESS_STEP_COUNT =
  steps.length + COLOR_COUNT;

/** そろったボトルからは注げないので、後戻りしない。 */
export function getWaterSortTutorialProgressRatio(
  stepIndex: number,
  { bottles }: WaterSortTutorialBoardState,
): number {
  return (
    (stepIndex + countCompletedBottles(bottles)) /
    WATER_SORT_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

export function describeWaterSortTutorialFreePlay({
  bottles,
  lastMove,
}: WaterSortTutorialBoardState): TutorialMessage {
  // 入りきらない注ぎで色がそろうことは無いので、そろった数より先に言っても食い違わない。
  if (lastMove?.type === "poured" && lastMove.leftover) {
    return { headline: "入りきらない分は\n元の試験管に残ります", detail: null };
  }
  const completedCount = countCompletedBottles(bottles);
  return completedCount === 0
    ? waterSortTutorial.freePlay
    : {
        headline: `${completedCount}種類そろいました\nあと${COLOR_COUNT - completedCount}種類です`,
        detail: null,
      };
}

export function describeWaterSortTutorialStep(
  step: WaterSortTutorialStep,
  { sourceBottleIndex }: WaterSortTutorialBoardState,
): TutorialMessage {
  return sourceBottleIndex === step.move.sourceBottleIndex
    ? (step.destinationMessage ?? step.message)
    : step.message;
}

export function getWaterSortTutorialStepBottleIndex(
  { step }: WaterSortTutorialSituation,
  state: WaterSortTutorialBoardState,
): number | null {
  if (step === null) {
    return null;
  }
  return state.sourceBottleIndex === step.move.sourceBottleIndex
    ? step.move.destinationBottleIndex
    : step.move.sourceBottleIndex;
}

export function findWaterSortTutorialHintBottleIndex(
  state: WaterSortTutorialBoardState,
): number | null {
  const move = findShortestMove(state.bottles, state.sourceBottleIndex);
  if (!move) {
    return null;
  }
  return state.sourceBottleIndex === null
    ? move.sourceBottleIndex
    : move.destinationBottleIndex;
}

export const waterSortTutorial: Tutorial<
  WaterSortTutorialRuleId,
  WaterSortTutorialStep,
  WaterSortTutorialBoardState,
  WaterSortTutorialAction
> = {
  intro: {
    purpose: "試験管から試験管へ液を注いで同じ印を1本にまとめるパズルです",
    goalCaption: "全部そろえると完成です",
  },
  rules: [
    { id: "where", label: "空の試験管か同じ印の上に注げます" },
    {
      id: "together",
      label: "同じ印は入るぶんだけまとめて注げます",
    },
  ],
  steps,
  freePlay: {
    headline: "残りもそろえてみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: startWaterSortTutorial,
  goal: getWaterSortTutorialGoal,
  perform: performWaterSortTutorialAction,
  describeViolation: describeWaterSortTutorialViolation,
};

export const _private = {
  startState,
  goalState,
  listRulesForMove,
  countShortestMovesToClear,
  findSourceRejection,
};
