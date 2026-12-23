import { describeMake24Calculation } from "@/games/make-24/puzzle/calculation-text";
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  isLastMake24CardLeft,
  isMake24Solved,
} from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type Make24TutorialRuleId = "combine" | "order" | "target";

/**
 * - `guided`: 押す所を順に示して、操作を教える。
 * - `search`: 使う2つの数だけを示し、記号と押す順は選ばせる。
 */
export type Make24TutorialStep = TutorialStep<Make24TutorialRuleId> & {
  kind: "guided" | "search";
  combination: Make24Combination;
};

export type Make24TutorialMove = {
  cardsBefore: Make24Cards;
  combination: Make24Combination;
};

export type Make24TutorialBoardState = {
  cards: Make24Cards;
  moves: readonly Make24TutorialMove[];
};

export type Make24TutorialAction =
  | { type: "combine"; combination: Make24Combination }
  | { type: "undo" };

export type Make24TutorialSituation = TutorialSituation<
  Make24TutorialRuleId,
  Make24TutorialStep
>;

const steps: readonly Make24TutorialStep[] = [
  {
    kind: "guided",
    message: {
      headline: "10・−・2の順に押して\n10から2を引きます",
      detail: "引き算と割り算は押した順に計算します",
    },
    introducedRuleId: "order",
    combination: { firstIndex: 3, operator: "subtract", secondIndex: 1 },
  },
  {
    kind: "search",
    message: {
      headline: "24は3×8で作れます",
      detail: "8ができたので残りの1と4で3を作ります",
    },
    introducedRuleId: "target",
    combination: { firstIndex: 2, operator: "subtract", secondIndex: 0 },
  },
];

const lastCombination = {
  firstIndex: 1,
  operator: "multiply",
  secondIndex: 0,
} as const satisfies Make24Combination;

export const MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

/** 24になったときの最後の1手のほかは、手を引く手順を終えた数だけを進みとして数える。 */
export function getMake24TutorialProgressRatio(
  stepIndex: number,
  { cards }: Make24TutorialBoardState,
): number {
  const finishedCount = stepIndex + (isMake24Solved(cards) ? 1 : 0);
  return finishedCount / MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT;
}

function start(): Make24TutorialBoardState {
  return {
    cards: createMake24Cards(make24GuideExampleProblems.tutorial.numbers),
    moves: [],
  };
}

function combine(
  state: Make24TutorialBoardState,
  combination: Make24Combination,
): Make24TutorialBoardState {
  const result = combineMake24Cards(state.cards, combination);
  return result.status === "combined"
    ? {
        cards: result.cards,
        moves: [...state.moves, { cardsBefore: state.cards, combination }],
      }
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

function getStepIndex(step: Make24TutorialStep | null): number {
  return step === null ? steps.length : steps.indexOf(step);
}

/** 手順どおりに進んだ手の後に、24から外れた手が残っているか。戻すほかに進めない。 */
export function mustUndoMake24Tutorial(
  { step }: Make24TutorialSituation,
  { cards, moves }: Make24TutorialBoardState,
): boolean {
  return moves.length > getStepIndex(step) && !isMake24Solved(cards);
}

function performCombine(
  step: Make24TutorialStep | null,
  state: Make24TutorialBoardState,
  combination: Make24Combination,
): { state: Make24TutorialBoardState; outcome: TutorialMoveOutcome } {
  const matched =
    step !== null && isSameCombination(step.combination, combination);
  if (step?.kind === "guided" && !matched) {
    return { state, outcome: "ignored" };
  }
  const next = combine(state, combination);
  if (next === state) {
    return { state, outcome: "ignored" };
  }
  if (isMake24Solved(next.cards)) {
    return { state: next, outcome: "solved" };
  }
  return { state: next, outcome: matched ? "stepped" : "violated" };
}

function describeViolation(
  { step }: Make24TutorialSituation,
  { cards, moves }: Make24TutorialBoardState,
): TutorialMessage {
  const { undo } = PLAY_OPERATION_LABELS;
  const lastMove = moves.at(-1);
  const text =
    lastMove &&
    describeMake24Calculation(lastMove.cardsBefore, lastMove.combination);
  if (!lastMove || !text || step === null || isLastMake24CardLeft(cards)) {
    return {
      headline: `最後に残った${text?.result ?? "数"}は24ではありません`,
      detail: `「${undo}」で戻して別の計算を試します`,
    };
  }
  const { firstIndex, operator, secondIndex } = step.combination;
  const reversed = isSameCombination(lastMove.combination, {
    firstIndex: secondIndex,
    operator,
    secondIndex: firstIndex,
  });
  return {
    headline: `${text.operation}は${text.result}になりました`,
    detail: reversed
      ? `「${undo}」で戻して押す順を替えます`
      : `「${undo}」で戻して1と4で3を作ります`,
  };
}

export const make24Tutorial: Tutorial<
  Make24TutorialRuleId,
  Make24TutorialStep,
  Make24TutorialBoardState,
  Make24TutorialAction
> = {
  intro: {
    purpose: "4つの数を全部使って24を作るパズルです",
    goalCaption: "4つの数を1回ずつ使って24ができています",
  },
  rules: [
    {
      id: "combine",
      label: "数・記号・数の順に押して計算します",
    },
    { id: "order", label: "引き算と割り算は押した順に計算します" },
    { id: "target", label: "4つの数を全部1回ずつ使って24を作ります" },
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
  perform(situation, state, action) {
    const mustUndo = mustUndoMake24Tutorial(situation, state);
    if (action.type === "combine") {
      return mustUndo
        ? { state, outcome: "ignored" }
        : performCombine(situation.step, state, action.combination);
    }
    const lastMove = state.moves.at(-1);
    return mustUndo && lastMove
      ? {
          state: {
            cards: lastMove.cardsBefore,
            moves: state.moves.slice(0, -1),
          },
          outcome: "continued",
        }
      : { state, outcome: "ignored" };
  },
  describeViolation,
};

/** 残った2つの数を24にする手。「ヒント」で押す所を示すのに使う。 */
export const make24TutorialLastCombination: Make24Combination = lastCombination;
