import { describeMake24Calculation } from "@/games/make-24/puzzle/calculation-text";
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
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

export type Make24TutorialRuleId = "order";

/**
 * - `combine`: 押す所を順に示して、計算の仕方を教える。
 * - `undo`: 「待った」を示して、計算の前へ戻させる。
 * - `search`: 押す所を示さず、24から考えて使う数と記号を選ばせる。
 */
export type Make24TutorialStep = TutorialStep<Make24TutorialRuleId> &
  (
    | { kind: "combine"; combination: Make24Combination }
    | { kind: "undo" | "search" }
  );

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

const { undo: UNDO_LABEL } = PLAY_OPERATION_LABELS;
const ORDER_RULE_TEXT = "引き算と割り算は押す順で答えが変わります";
const MAKE_FOUR_TEXT = "まず12と8で4を作ります";

const makeFour = {
  firstIndex: 3,
  operator: "subtract",
  secondIndex: 2,
} as const satisfies Make24Combination;

const steps: readonly Make24TutorialStep[] = [
  {
    kind: "combine",
    message: {
      headline: "8・+・7の順に押して\n8に7を足します",
      detail: null,
    },
    introducedRuleId: null,
    combination: { firstIndex: 2, operator: "add", secondIndex: 1 },
  },
  {
    kind: "undo",
    message: {
      headline: `矢印の「${UNDO_LABEL}」を押して\n15を8と7に戻します`,
      detail: "計算を間違えても戻せます",
    },
    introducedRuleId: null,
  },
  {
    kind: "search",
    message: {
      headline: `4に6を掛けると24になります\n${MAKE_FOUR_TEXT}`,
      detail: ORDER_RULE_TEXT,
    },
    introducedRuleId: "order",
  },
];

/** 手を離したときまでに打ち終えている手の数。「待った」で戻せるのはここまで。 */
const FREED_MOVE_COUNT = 1;

const makeSix = {
  firstIndex: 1,
  operator: "subtract",
  secondIndex: 0,
} as const satisfies Make24Combination;

/** 掛けて24になる4と6を作る手。どちらを先に作っても、残りの数でもう片方を作れる。 */
const factorCombinations: readonly Make24Combination[] = [makeFour, makeSix];

const goalCombinations: readonly Make24Combination[] = [
  ...factorCombinations,
  { firstIndex: 0, operator: "multiply", secondIndex: 2 },
];

export const MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

/** 手を離した後は、24ができたときにだけ進める。 */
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
  return goalCombinations.reduce(combine, start());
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

function listCombinations(cards: Make24Cards): Make24Combination[] {
  const indexes = cards.flatMap((card, index) => (card ? [index] : []));
  return indexes.flatMap((firstIndex) =>
    indexes
      .filter((secondIndex) => secondIndex !== firstIndex)
      .flatMap((secondIndex) =>
        make24Operators.map((operator) => ({
          firstIndex,
          operator,
          secondIndex,
        })),
      ),
  );
}

/** 24へ届く手。チュートリアルの盤面は小さいので、全部の手を試して求める。 */
export function listMake24TutorialReachingCombinations(
  cards: Make24Cards,
): Make24Combination[] {
  return listCombinations(cards).filter((combination) => {
    const result = combineMake24Cards(cards, combination);
    return (
      result.status === "combined" &&
      (isMake24Solved(result.cards) ||
        listMake24TutorialReachingCombinations(result.cards).length > 0)
    );
  });
}

function makesFactor(combination: Make24Combination): boolean {
  return factorCombinations.some((factor) =>
    isSameCombination(factor, combination),
  );
}

function getUndoableMoveCount(
  { step }: Make24TutorialSituation,
  { cards, moves }: Make24TutorialBoardState,
): number {
  if (isMake24Solved(cards) || step?.kind === "combine") {
    return 0;
  }
  return step === null ? moves.length - FREED_MOVE_COUNT : moves.length;
}

export function canUndoMake24Tutorial(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
): boolean {
  return getUndoableMoveCount(situation, state) > 0;
}

/** 「待った」のほかに、押して進める所が無いか。 */
export function mustUndoMake24Tutorial(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
): boolean {
  return (
    canUndoMake24Tutorial(situation, state) &&
    (situation.step !== null || isLastMake24CardLeft(state.cards))
  );
}

function performCombine(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
  combination: Make24Combination,
): { state: Make24TutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const accepted =
    !mustUndoMake24Tutorial(situation, state) &&
    (step?.kind !== "combine" ||
      isSameCombination(step.combination, combination));
  const next = accepted ? combine(state, combination) : state;
  if (next === state) {
    return { state, outcome: "ignored" };
  }
  if (step?.kind === "combine") {
    return { state: next, outcome: "stepped" };
  }
  if (step?.kind === "search") {
    return {
      state: next,
      outcome: makesFactor(combination) ? "stepped" : "violated",
    };
  }
  if (isMake24Solved(next.cards)) {
    return { state: next, outcome: "solved" };
  }
  return {
    state: next,
    outcome: isLastMake24CardLeft(next.cards) ? "violated" : "continued",
  };
}

function performUndo(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
): { state: Make24TutorialBoardState; outcome: TutorialMoveOutcome } {
  const lastMove = state.moves.at(-1);
  if (!lastMove || !canUndoMake24Tutorial(situation, state)) {
    return { state, outcome: "ignored" };
  }
  return {
    state: { cards: lastMove.cardsBefore, moves: state.moves.slice(0, -1) },
    outcome: situation.step?.kind === "undo" ? "stepped" : "continued",
  };
}

function formatNumber(cards: Make24Cards, index: number): string {
  const card = cards[index];
  return card?.expression.kind === "number" ? `${card.expression.value}` : "";
}

function describeViolation(
  { step }: Make24TutorialSituation,
  { moves }: Make24TutorialBoardState,
): TutorialMessage {
  const lastMove = moves.at(-1);
  const text =
    lastMove &&
    describeMake24Calculation(lastMove.cardsBefore, lastMove.combination);
  if (!lastMove || !text || step === null) {
    return {
      headline: `24ではなく${text?.result ?? "別の数"}になったので\n「${UNDO_LABEL}」を押して戻します`,
      detail: "戻したら別の計算を試します",
    };
  }
  const { cardsBefore, combination } = lastMove;
  const { firstIndex, operator, secondIndex } = combination;
  const reversed = makesFactor({
    firstIndex: secondIndex,
    operator,
    secondIndex: firstIndex,
  });
  return {
    headline: `${text.operation}は${text.result}になるので\n「${UNDO_LABEL}」を押して戻します`,
    detail: reversed
      ? `次は${formatNumber(cardsBefore, secondIndex)}・${make24OperatorSymbols[operator]}・${formatNumber(cardsBefore, firstIndex)}の順に押します`
      : MAKE_FOUR_TEXT,
  };
}

/**
 * 手がかりとして示す手。24へ届く手が無ければ `null` を返す。
 * 24から考えさせた4×6から外れないよう、4か6を作る手を先に選ぶ。
 */
export function findMake24TutorialHint(
  { step }: Make24TutorialSituation,
  { cards }: Make24TutorialBoardState,
  selectedCardIndex: number | null,
): Make24Combination | null {
  const reaching = listMake24TutorialReachingCombinations(cards);
  const factors = factorCombinations.filter((factor) =>
    reaching.some((combination) => isSameCombination(factor, combination)),
  );
  const candidates = step === null && factors.length === 0 ? reaching : factors;
  return (
    candidates.find(({ firstIndex }) => firstIndex === selectedCardIndex) ??
    candidates[0] ??
    null
  );
}

export function describeMake24TutorialHint(
  cards: Make24Cards,
  hint: Make24Combination | null,
): TutorialMessage {
  const text = hint && describeMake24Calculation(cards, hint);
  return {
    headline: text
      ? `${text.operation}を計算して\n${text.result}を作ります`
      : `残った数では24にならないので\n「${UNDO_LABEL}」を押して戻します`,
    detail: null,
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
    goalCaption:
      "4つの数を1回ずつ使って\n足し算・引き算・掛け算・割り算をします",
  },
  rules: [{ id: "order", label: ORDER_RULE_TEXT }],
  steps,
  freePlay: {
    headline: "残った数を全部使って\n24を作りましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "24ができました",
      detail: "4×6のほかに3×8や足し引きで作る問題もあります",
    },
    play: {
      headline: "24ができました",
      detail: "プレイ中の問題と同じルールです",
    },
  },
  start,
  goal,
  perform(situation, state, action) {
    return action.type === "combine"
      ? performCombine(situation, state, action.combination)
      : performUndo(situation, state);
  },
  describeViolation,
};

/** 解き終えたときに振り返る、ルールと考え方。 */
export const make24TutorialRecap: readonly string[] = [
  ...make24Tutorial.rules.map(({ label }) => label),
  "4つの数を全部1回ずつ使って24を作ります",
  "4×6のように24になる2つの数を作ります",
];
