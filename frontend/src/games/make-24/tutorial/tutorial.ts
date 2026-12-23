import { make24GuideExampleProblems } from "@/games/make-24/problem/guide-examples";
import {
  createMake24Cards,
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialStep,
} from "@/games/tutorial";

export type Make24TutorialRuleId = "combine" | "order" | "target";

export type Make24TutorialStep = TutorialStep<Make24TutorialRuleId> & {
  combination: Make24Combination;
};

export type Make24TutorialBoardState = {
  cards: Make24Cards;
  history: readonly Make24Cards[];
};

export type Make24TutorialAction =
  | { type: "combine"; combination: Make24Combination }
  | { type: "undo" };

const steps = [
  {
    message: {
      headline: "10・−・2の順に押します",
      detail:
        "2つの数を計算して1つにします\n引き算と割り算は押した順に計算します",
    },
    introducedRuleId: "order",
    combination: { firstIndex: 3, operator: "subtract", secondIndex: 1 },
  },
  {
    message: {
      headline: "次は4・−・1の順に押します",
      detail: "できた8はこの後の計算に使います",
    },
    introducedRuleId: "combine",
    combination: { firstIndex: 2, operator: "subtract", secondIndex: 0 },
  },
] as const satisfies readonly Make24TutorialStep[];

const lastCombination = {
  firstIndex: 1,
  operator: "multiply",
  secondIndex: 0,
} as const satisfies Make24Combination;

export const MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

/** 最後の1手は、24になったときにだけ進みとして数える。 */
export function getMake24TutorialProgressRatio({
  cards,
  history,
}: Make24TutorialBoardState): number {
  const finishedCount = isMake24Solved(cards)
    ? history.length
    : Math.min(history.length, steps.length);
  return finishedCount / MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT;
}

function start(): Make24TutorialBoardState {
  return {
    cards: createMake24Cards(make24GuideExampleProblems.tutorial.numbers),
    history: [],
  };
}

function combine(
  state: Make24TutorialBoardState,
  combination: Make24Combination,
): Make24TutorialBoardState {
  const result = combineMake24Cards(state.cards, combination);
  return result.status === "combined"
    ? { cards: result.cards, history: [...state.history, state.cards] }
    : state;
}

function goal(): Make24TutorialBoardState {
  return [
    ...steps.map(({ combination }) => combination),
    lastCombination,
  ].reduce(combine, start());
}

function isSameCombination(
  left: Make24Combination,
  right: Make24Combination,
): boolean {
  return (
    left.firstIndex === right.firstIndex &&
    left.operator === right.operator &&
    left.secondIndex === right.secondIndex
  );
}

function getFreePlayOutcome(cards: Make24Cards): TutorialMoveOutcome {
  if (isMake24Solved(cards)) {
    return "solved";
  }
  return listRemainingMake24Cards(cards).length === 1
    ? "violated"
    : "continued";
}

/** 手を引いて合わせた分までは戻さない。 */
export function canUndoMake24Tutorial({
  history,
}: Make24TutorialBoardState): boolean {
  return history.length > steps.length;
}

export const make24Tutorial: Tutorial<
  Make24TutorialRuleId,
  Make24TutorialStep,
  Make24TutorialBoardState,
  Make24TutorialAction
> = {
  intro: {
    purpose: "4つの数で24を作るパズルです",
    goalCaption: "4つの数を1回ずつ使って\n24ができています",
  },
  rules: [
    { id: "combine", label: "2つの数を計算して1つにする" },
    { id: "order", label: "引き算と割り算は押した順に計算する" },
    { id: "target", label: "4つの数を全部使って24にする" },
  ],
  steps,
  freePlay: {
    headline: "残った2つの数で24を作りましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "24ができました",
      detail: "本番も同じように4つの数で24を作ります\n速く作れるほど高評価です",
    },
    play: {
      headline: "24ができました",
      detail: "プレイ中の問題も作り方は同じです",
    },
  },
  start,
  goal,
  perform({ step }, state, action) {
    if (action.type === "undo") {
      const previous = state.history.at(-1);
      return canUndoMake24Tutorial(state) && previous !== undefined
        ? {
            state: { cards: previous, history: state.history.slice(0, -1) },
            outcome: "continued",
          }
        : { state, outcome: "ignored" };
    }
    if (
      step !== null &&
      !isSameCombination(step.combination, action.combination)
    ) {
      return { state, outcome: "ignored" };
    }
    const next = combine(state, action.combination);
    if (next === state) {
      return { state, outcome: "ignored" };
    }
    return {
      state: next,
      outcome: step === null ? getFreePlayOutcome(next.cards) : "stepped",
    };
  },
  describeViolation() {
    return {
      headline: "最後に残った数が24ではありません",
      detail: `「${PLAY_OPERATION_LABELS.undo}」で戻してほかの記号を試します`,
    };
  },
};
