import {
  evaluateMake24Expression,
  formatMake24Expression,
  listMake24ExpressionNumbers,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  editMake24Formula,
  emptyMake24Formula,
  type Make24Formula,
  type Make24FormulaEdit,
  type Make24FormulaToken,
  readsSameMake24FormulaTokens,
} from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  type Make24FormulaEvaluation,
  type Make24FormulaFlawReason,
  reachesMake24Target,
} from "@/games/make-24/puzzle/formula-reading";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  formatMake24Rational,
  isSameMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import {
  countMake24FormulaEdits,
  findMake24FormulaGap,
  findNextMake24FormulaEdit,
} from "@/games/make-24/tutorial/formula-guide";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type Make24TutorialRuleId = "precedence";

/**
 * - `guided`: 押す所を順に示して、`goal` の式にする。
 * - `enclose`: 閉じかっこを入れる所を選ばせて、`goal` の式にする。
 * - `make-factor`: 縦の線を動かす所だけを示し、24から考えて記号を選ばせる。
 */
export type Make24TutorialStep = TutorialStep<Make24TutorialRuleId> & {
  kind: "guided" | "enclose" | "make-factor";
  goal: readonly Make24FormulaToken[];
};

export type Make24TutorialBoardState = {
  formula: Make24Formula;
  /** 今の手順に入ったときの式。まだ直していない間は、24以外でも直し方を言わない。 */
  stepStartTokens: readonly Make24FormulaToken[];
};

export type Make24TutorialAction = { type: "write"; formula: Make24Formula };

export type Make24TutorialSituation = TutorialSituation<
  Make24TutorialRuleId,
  Make24TutorialStep
>;

export const make24TutorialNumbers =
  make24GuideExampleProblems.tutorial.numbers;

function parse(text: string): Make24FormulaToken[] {
  return parseMake24FormulaText(text, make24TutorialNumbers);
}

const REPLACE_OPERATOR_TEXT = "縦の線の隣の記号は別の記号を押すと替わります";
const DELETE_TEXT = "右端の「1つ消す」で\n縦の線のすぐ左の1つが消えます";

const steps: readonly Make24TutorialStep[] = [
  {
    kind: "guided",
    message: {
      headline: "数と記号を順に押して\n試しに10+2×4+1の式を書きます",
      detail: null,
    },
    introducedRuleId: null,
    goal: parse("10+2×4+1"),
  },
  {
    kind: "guided",
    message: {
      headline:
        "掛け算を先に計算して19になりました\n先頭に「(」を入れて順番を変えます",
      detail: "式を押すと押した所へ縦の線が動きます",
    },
    introducedRuleId: null,
    goal: parse("(10+2×4+1"),
  },
  {
    kind: "enclose",
    message: {
      headline: "下線の「(」を閉じる「)」を入れて\n10+2を先に計算します",
      detail: "縦の線を動かしてから「)」を押します",
    },
    introducedRuleId: "precedence",
    goal: parse("(10+2)×4+1"),
  },
  {
    kind: "make-factor",
    message: {
      headline:
        "10+2を先に計算して49になりました\n24は8×3で作れるので\n10と2で8を作ります",
      detail: REPLACE_OPERATOR_TEXT,
    },
    introducedRuleId: null,
    goal: parse("(10−2)×4+1"),
  },
];

/** 掛けて24になる2つの数と、それを作る手元の数。 */
const eight = {
  numbers: [2, 10],
  value: createMake24Rational(8),
  hint: "10と2で8を作ります",
  enclosingHint: "10と2をかっこで囲んで\n先に計算します",
} as const;
const three = {
  numbers: [1, 4],
  value: createMake24Rational(3),
  hint: "8に掛ける3を\n4と1で作ります",
  enclosingHint: "4と1をかっこで囲んで\n先に計算します",
} as const;

type Factor = typeof eight | typeof three;

/** 手がかりで目指す式。先に作った数を活かせるよう、掛ける順の両方を持つ。 */
const goals: readonly {
  tokens: readonly Make24FormulaToken[];
  factors: readonly [Factor, Factor];
}[] = [
  { tokens: parse("(10−2)×(4−1)"), factors: [eight, three] },
  { tokens: parse("(4−1)×(10−2)"), factors: [three, eight] },
];

export const MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export function getMake24TutorialProgressRatio(
  stepIndex: number,
  solved: boolean,
): number {
  return solved ? 1 : stepIndex / MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT;
}

function getExpression(
  evaluation: Make24FormulaEvaluation,
): Make24Expression | null {
  return "expression" in evaluation ? evaluation.expression : null;
}

/** 式の中で、ちょうど `numbers` だけを使って先に計算する所。 */
function findPart(
  expression: Make24Expression | null,
  numbers: readonly number[],
): Make24Expression | null {
  if (expression === null || expression.kind === "number") {
    return null;
  }
  const used = listMake24ExpressionNumbers(expression).toSorted(
    (left, right) => left - right,
  );
  return used.join() === numbers.join()
    ? expression
    : (findPart(expression.left, numbers) ??
        findPart(expression.right, numbers));
}

function makesFactor(
  evaluation: Make24FormulaEvaluation,
  { numbers, value }: { numbers: readonly number[]; value: Make24Rational },
): boolean {
  const part = findPart(getExpression(evaluation), numbers);
  const made = part && evaluateMake24Expression(part);
  return made !== null && isSameMake24Rational(made, value);
}

function findNearestGoal(formula: Make24Formula): (typeof goals)[number] {
  const [nearest = goals[0]] = goals.toSorted(
    (left, right) =>
      countMake24FormulaEdits(formula, left.tokens) -
      countMake24FormulaEdits(formula, right.tokens),
  );
  if (!nearest) {
    throw new RangeError("Make 24 tutorial has no goal");
  }
  return nearest;
}

/** 閉じるのを待つ「(」を、直す手が減る所で閉じる次の1回。閉じても手が減らなければ `null` を返す。 */
function findClosingEdit(
  formula: Make24Formula,
  goal: readonly Make24FormulaToken[],
): Make24FormulaEdit | null {
  const insertion: Make24FormulaEdit = {
    type: "insert",
    token: { kind: "close" },
  };
  const [nearest] = formula.tokens
    .flatMap((_, index) => {
      const caret = index + 1;
      const closed = editMake24Formula({ ...formula, caret }, insertion);
      return closed.tokens.length > formula.tokens.length
        ? [{ caret, editCount: countMake24FormulaEdits(closed, goal) }]
        : [];
    })
    .sort((left, right) => left.editCount - right.editCount);
  if (!nearest || nearest.editCount >= countMake24FormulaEdits(formula, goal)) {
    return null;
  }
  return formula.caret === nearest.caret
    ? insertion
    : { type: "move-caret", caret: nearest.caret };
}

function awaitsClosing(formula: Make24Formula): boolean {
  return evaluateMake24Formula(formula).status === "awaiting-close";
}

/** 今の手順の式へ近づける次の1回。手を離した後は、24へ近づける1回。 */
export function findMake24TutorialEdit(
  { step }: Make24TutorialSituation,
  { formula }: Make24TutorialBoardState,
): Make24FormulaEdit | null {
  const goal = step ? step.goal : findNearestGoal(formula).tokens;
  return (
    (awaitsClosing(formula) ? findClosingEdit(formula, goal) : null) ??
    findNextMake24FormulaEdit(formula, goal)
  );
}

/** 手が止まらなくても、求められなくても、印を付ける次の1回。 */
export function findMake24TutorialGuidedEdit(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
): Make24FormulaEdit | null {
  const { step } = situation;
  const edit = step && findMake24TutorialEdit(situation, state);
  return step?.kind === "guided" ||
    (step?.kind === "make-factor" && edit?.type === "move-caret")
    ? edit
    : null;
}

function followsGuidedEdit(
  state: Make24TutorialBoardState,
  edit: Make24FormulaEdit,
  formula: Make24Formula,
): boolean {
  if (edit.type === "move-caret") {
    // 1つずつ動かしても届くよう、途中で止まる動きも受ける。
    return readsSameMake24FormulaTokens(state.formula.tokens, formula.tokens);
  }
  const followed = editMake24Formula(state.formula, edit);
  return (
    followed.caret === formula.caret &&
    readsSameMake24FormulaTokens(followed.tokens, formula.tokens)
  );
}

function finishesStep(
  step: Make24TutorialStep,
  { tokens }: Make24Formula,
  evaluation: Make24FormulaEvaluation,
): boolean {
  return step.kind === "make-factor"
    ? makesFactor(evaluation, eight) || makesFactor(evaluation, three)
    : readsSameMake24FormulaTokens(tokens, step.goal);
}

/** 24以外の答えが出たか、式の形を直す所があって、次にすることを言う式か。 */
function needsAdvice(
  step: Make24TutorialStep | null,
  state: Make24TutorialBoardState,
  { tokens }: Make24Formula,
  evaluation: Make24FormulaEvaluation,
): boolean {
  switch (evaluation.status) {
    case "incomplete":
      return false;
    case "awaiting-close":
      return step?.kind !== "enclose";
    case "malformed":
      return true;
    case "division-by-zero":
    case "valued":
      return !readsSameMake24FormulaTokens(tokens, state.stepStartTokens);
  }
}

function judgeWriting(
  situation: Make24TutorialSituation,
  state: Make24TutorialBoardState,
  formula: Make24Formula,
): TutorialMoveOutcome {
  const { step } = situation;
  if (step?.kind === "guided") {
    const edit = findMake24TutorialEdit(situation, state);
    if (!edit || !followsGuidedEdit(state, edit, formula)) {
      return "ignored";
    }
  }
  const evaluation = evaluateMake24Formula(formula);
  if (reachesMake24Target(evaluation)) {
    return "solved";
  }
  if (step && finishesStep(step, formula, evaluation)) {
    return "stepped";
  }
  return step?.kind !== "guided" &&
    needsAdvice(step, state, formula, evaluation)
    ? "violated"
    : "continued";
}

/** 手順を終えて、先に計算するようになった所。印を重ねる字の範囲で返す。 */
export function findMake24TutorialMadeRange({
  formula,
}: Make24TutorialBoardState): { start: number; end: number } | null {
  const evaluation = evaluateMake24Formula(formula);
  const expression = getExpression(evaluation);
  const made =
    [eight, three].find((factor) => makesFactor(evaluation, factor)) ??
    [eight, three].find(({ numbers }) => findPart(expression, numbers));
  if (!made) {
    return null;
  }
  const { tokens } = formula;
  const indexes = tokens.flatMap((token, index) =>
    token.kind === "number" &&
    made.numbers.some((number) => number === token.value)
      ? [index]
      : [],
  );
  const start = Math.min(...indexes);
  const end = Math.max(...indexes) + 1;
  return tokens[start - 1]?.kind === "open" && tokens[end]?.kind === "close"
    ? { start: start - 1, end: end + 1 }
    : { start, end };
}

const flawMessages = {
  "missing-operator": {
    headline: "下線の所に記号が足りません\n縦の線を動かして記号を入れます",
    detail: null,
  },
  "extra-operator": {
    headline: "下線の記号が余っているので消します",
    detail: DELETE_TEXT,
  },
  "unmatched-parenthesis": {
    headline: "下線のかっこが合っていないので\n消すか入れ直します",
    detail: DELETE_TEXT,
  },
} as const satisfies Record<Make24FormulaFlawReason, TutorialMessage>;

const closingMessage: TutorialMessage = {
  headline: "下線の「(」を閉じる所に\n「)」を入れます",
  detail: null,
};

function removeParentheses(
  tokens: readonly Make24FormulaToken[],
): Make24FormulaToken[] {
  return tokens.filter(({ kind }) => kind === "number" || kind === "operator");
}

/** 10+2 を囲む手順で、囲む所を外したか、式そのものを変えたときに、今の式から直す所を言う。 */
function describeEnclosing(
  step: Make24TutorialStep,
  { tokens }: Make24Formula,
  value: string,
): TutorialMessage {
  const written = removeParentheses(tokens);
  const wanted = removeParentheses(step.goal);
  const gap = findMake24FormulaGap(written, wanted);
  if (gap === null) {
    return written.length === tokens.length
      ? {
          headline: "10+2を「(」と「)」で囲んで\n先に計算します",
          detail: null,
        }
      : {
          headline: `答えが${value}になりました\n「)」を消して10+2だけを囲みます`,
          detail: DELETE_TEXT,
        };
  }
  const writtenToken = written[gap];
  const wantedToken = wanted[gap];
  return writtenToken?.kind === "operator" && wantedToken?.kind === "operator"
    ? {
        headline: `「${make24OperatorSymbols[writtenToken.operator]}」を「${make24OperatorSymbols[wantedToken.operator]}」に戻して\n10+2を先に計算します`,
        detail: REPLACE_OPERATOR_TEXT,
      }
    : {
        headline: "式を10+2×4+1に戻して\n10+2だけを囲みます",
        detail: DELETE_TEXT,
      };
}

function describeFactorMaking(
  expression: Make24Expression | null,
): TutorialMessage {
  const part = findPart(expression, eight.numbers);
  const partValue = part && evaluateMake24Expression(part);
  return {
    headline:
      part && partValue
        ? `${formatMake24Expression(part)}は${formatMake24Rational(partValue)}になりました\n8を作ると3を掛けて24になります`
        : "10と2を先に計算して8を作ると\n3を掛けて24になります",
    detail: null,
  };
}

function describeViolation(
  { step }: Make24TutorialSituation,
  { formula }: Make24TutorialBoardState,
): TutorialMessage {
  const evaluation = evaluateMake24Formula(formula);
  if (evaluation.status === "malformed") {
    return flawMessages[evaluation.flaw.reason];
  }
  if (evaluation.status === "awaiting-close") {
    return closingMessage;
  }
  // この4つの数では、3つまでを使って0を作れず、割る数が0になることは無い。
  const value =
    evaluation.status === "valued"
      ? formatMake24Rational(evaluation.value)
      : "";
  switch (step?.kind) {
    case "enclose":
      return describeEnclosing(step, formula, value);
    case "make-factor":
      return describeFactorMaking(getExpression(evaluation));
    default:
      return {
        headline: `答えが${value}になりました\n24になるように式を直します`,
        detail: "記号を替えたりかっこで囲んだりします",
      };
  }
}

/** 手を離した後の一言。まだ使っていない数があれば、直すより先に、式を作ることを言う。 */
export function describeMake24TutorialFreePlay({
  formula,
}: Make24TutorialBoardState): TutorialMessage {
  return evaluateMake24Formula(formula).status === "incomplete"
    ? {
        headline: "4つの数を全部使って\n24になる式を作りましょう",
        detail: null,
      }
    : make24Tutorial.freePlay;
}

/** 手を離した後の手がかり。`findMake24TutorialEdit` が示す1回で、何をするのかを言う。 */
export function describeMake24TutorialHint({
  formula,
}: Make24TutorialBoardState): TutorialMessage {
  if (
    awaitsClosing(formula) &&
    findClosingEdit(formula, findNearestGoal(formula).tokens)
  ) {
    return closingMessage;
  }
  const {
    tokens,
    factors: [first, second],
  } = findNearestGoal(formula);
  const gap = findMake24FormulaGap(formula.tokens, tokens) ?? tokens.length;
  const timesIndex = tokens.findIndex(
    (token) => token.kind === "operator" && token.operator === "multiply",
  );

  function getHeadline(): string {
    if (gap === tokens.length) {
      return "式の終わりに余った字を\n「1つ消す」で消します";
    }
    if (gap === timesIndex) {
      return "8と3を掛けるので\n×を入れます";
    }
    const factor = gap < timesIndex ? first : second;
    return tokens[gap]?.kind === "number" || tokens[gap]?.kind === "operator"
      ? factor.hint
      : factor.enclosingHint;
  }

  return { headline: getHeadline(), detail: null };
}

export const make24Tutorial: Tutorial<
  Make24TutorialRuleId,
  Make24TutorialStep,
  Make24TutorialBoardState,
  Make24TutorialAction
> = {
  intro: {
    purpose: "4つの数を全部使って\n24になる式を作るパズルです",
    goalCaption:
      "数は1回ずつ使って\n足し算・引き算・掛け算・割り算で計算します",
  },
  rules: [
    {
      id: "precedence",
      label: "かっこの中、掛け算・割り算、足し算・引き算の順に計算します",
    },
  ],
  steps,
  freePlay: {
    headline: "式のほかの所も直して\n答えを24にしましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "24ができました",
      detail: "ほかの問題も24から考えて式を作ります",
    },
    play: {
      headline: "24ができました",
      detail: "プレイ中の問題と同じルールです",
    },
  },
  start: () => ({ formula: emptyMake24Formula, stepStartTokens: [] }),
  goal() {
    const tokens = parse("(10−2)×(4−1)");
    return {
      formula: { tokens, caret: tokens.length },
      stepStartTokens: tokens,
    };
  },
  perform(situation, state, { formula }) {
    const outcome = judgeWriting(situation, state, formula);
    return {
      state: {
        formula,
        stepStartTokens:
          outcome === "stepped" ? formula.tokens : state.stepStartTokens,
      },
      outcome,
    };
  },
  describeViolation,
};

/** 解き終えたときに振り返る、ルールと考え方。 */
export const make24TutorialRecap: readonly string[] = [
  "4つの数を全部1回ずつ使って24を作ります",
  ...make24Tutorial.rules.map(({ label }) => label),
  "8×3だけでなく足し算や引き算でも24を作れます",
];
