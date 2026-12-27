import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import type { KotobaAteActionKeyName } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

/** 例の中で押す1手。盤面の中の、文字の場所と、場所の決まらない文字も押す。 */
export type KotobaAteExampleStep =
  | KotobaAteKey
  | { type: "slot"; index: number }
  | { type: "unlocatedKana"; kana: KotobaAteKana };

export type KotobaAteHowToPlayExample = {
  problem: KotobaAteProblem;
  /** 初めに決定しておく並び。 */
  guesses: readonly KotobaAteWord[];
  /** 初めから入れておく文字。左から順に押したことにする。 */
  draft: string;
  /** 初めの分も合わせて、この回数だけ決定したら、続けて入れられないようにする。 */
  guessLimit: number;
  /** 広い画面で出す列の、いちばん上の文字。空なら、どの画面でも文字のキーを出さない。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  /** 初めに選んでおく行にある文字。省くと、入っている最後の文字の行にする。 */
  initialRowKana?: KotobaAteKana;
  /** 手がかりで示す、押す順の手。 */
  steps: readonly KotobaAteExampleStep[];
  /** 答えを決定できる例で、当てた後に見せる表記。 */
  answerSpelling?: string;
};

const problem = {
  answer: "しんごう",
  openedIndex: 1,
} as const satisfies KotobaAteProblem;

export const howToPlayAnswer = problem.answer;

export const goalFigure = {
  problem,
  answerSpelling: "信号",
  guesses: ["かんしゃ", "しんゆう", "しんごう"],
} as const satisfies {
  problem: KotobaAteProblem;
  answerSpelling: string;
  guesses: readonly KotobaAteWord[];
};

export const exhaustedFigure = {
  problem,
  guesses: [
    "かんしゃ",
    "しんゆう",
    "しんこう",
    "しんぼう",
    "しんどう",
    "しんよう",
  ],
} as const satisfies {
  problem: KotobaAteProblem;
  guesses: readonly KotobaAteWord[];
};

const submitKey = { type: "submit" } as const satisfies KotobaAteKey;

function createSubmitExample(
  draft: string,
  overrides: Partial<
    Pick<
      KotobaAteHowToPlayExample,
      "problem" | "guesses" | "guessLimit" | "answerSpelling"
    >
  > = {},
): KotobaAteHowToPlayExample {
  return {
    problem,
    guesses: [],
    draft,
    guessLimit: 1,
    columns: [],
    actions: ["submit"],
    steps: [submitKey],
    ...overrides,
  };
}

export const markRuleExample = createSubmitExample("かんしゃ");

/** いちばん短い言葉と、いちばん長い言葉の始まり。 */
export const startRuleExamples = [
  {
    problem,
    guesses: [],
    draft: "",
    guessLimit: 1,
    columns: ["さ"],
    actions: [],
    initialRowKana: "さ",
    steps: [{ type: "kana", kana: "し" }],
  },
  {
    problem: { answer: "ぎんゆうしじん", openedIndex: 3 },
    guesses: [],
    draft: "",
    guessLimit: 1,
    columns: ["か"],
    actions: [],
    initialRowKana: "か",
    steps: [{ type: "kana", kana: "き" }],
  },
] as const satisfies readonly KotobaAteHowToPlayExample[];

export const anySequenceRuleExample = createSubmitExample("ぬんうし");

const repeatedKanaWord = "うちゅう";

export const repeatedKanaRuleExamples = [
  createSubmitExample(repeatedKanaWord, {
    problem: { answer: "うけつけ", openedIndex: 0 },
  }),
  createSubmitExample(repeatedKanaWord, {
    problem: { answer: "うんそう", openedIndex: 0 },
  }),
] as const;

export const kanaFormRuleExamples = [
  createSubmitExample("だんこう"),
  createSubmitExample("だんごう"),
] as const;

/** 文字が足りない並びと、前に決定したのと同じ並び。 */
export const rejectedRuleExamples = [
  createSubmitExample("しんこ"),
  createSubmitExample("かんしゃ", { guesses: ["かんしゃ"], guessLimit: 2 }),
] as const;

/** 答えになりうる言葉と、ならない言葉。 */
export const answerWordRuleExamples = [
  createSubmitExample("かんごし"),
  createSubmitExample("はなれる", {
    problem: { answer: "はんせい", openedIndex: 0 },
  }),
] as const;

export const katakanaRuleExample = createSubmitExample("せーたー", {
  problem: { answer: "せーたー", openedIndex: 0 },
  answerSpelling: "セーター",
});

function listKanaSteps(word: string): readonly KotobaAteKey[] {
  return Array.from(word, (kana) => ({ type: "kana", kana }));
}

export const typeOperationExample: KotobaAteHowToPlayExample = {
  problem,
  guesses: [],
  draft: "",
  guessLimit: 1,
  columns: ["か", "な", "ま"],
  actions: [],
  // 開いている「ん」を飛ばして3文字を入れ、空いた場所の無い所へもう1文字を押す。
  steps: listKanaSteps("まなかか"),
};

export const chooseSlotOperationExample: KotobaAteHowToPlayExample = {
  problem,
  guesses: [],
  draft: "しんゆう",
  guessLimit: 1,
  columns: ["か"],
  actions: ["changeForm", "erase"],
  initialRowKana: "か",
  steps: [
    { type: "slot", index: 2 },
    { type: "kana", kana: "こ" },
  ],
};

export const changeFormOperationExample: KotobaAteHowToPlayExample = {
  problem: { answer: "いっぱい", openedIndex: 0 },
  guesses: [],
  draft: "いっは",
  guessLimit: 1,
  columns: [],
  actions: ["changeForm"],
  steps: [{ type: "changeForm" }, { type: "changeForm" }],
};

export const eraseOperationExample: KotobaAteHowToPlayExample = {
  problem,
  guesses: [],
  draft: "しんゆう",
  guessLimit: 1,
  columns: [],
  actions: ["erase"],
  steps: [{ type: "erase" }],
};

export const submitOperationExample: KotobaAteHowToPlayExample = {
  problem,
  guesses: [],
  draft: "だんごう",
  guessLimit: 2,
  columns: kotobaAteKeyColumns.flatMap(([top]) => top ?? []),
  actions: ["changeForm", "erase", "submit"],
  // 「決定」で、見えているキーの中の「ご」に結果が出るようにする。
  initialRowKana: "ご",
  steps: [submitKey],
};

/** 「ん」は場所も合っていて、「し」は場所が違う。 */
export const carriedKanaOperationExample: KotobaAteHowToPlayExample = {
  problem,
  guesses: ["かんしゃ"],
  draft: "",
  guessLimit: 2,
  columns: [],
  actions: [],
  steps: [{ type: "unlocatedKana", kana: "し" }],
};

const repeatedSequence = {
  problem,
  guesses: ["かんしゃ"],
  draft: "かんしゃ",
  guessLimit: 2,
  actions: ["changeForm", "erase", "submit"],
} as const satisfies Partial<KotobaAteHowToPlayExample>;

export const replaceOperationExample: KotobaAteHowToPlayExample = {
  ...repeatedSequence,
  columns: ["な", "や"],
  steps: [submitKey, { type: "kana", kana: "な" }],
};

export const fixOperationExample: KotobaAteHowToPlayExample = {
  ...repeatedSequence,
  columns: ["あ", "や"],
  steps: [
    submitKey,
    { type: "slot", index: 3 },
    { type: "kana", kana: "う" },
    submitKey,
  ],
};

export const howToPlayExamples: readonly KotobaAteHowToPlayExample[] = [
  markRuleExample,
  ...startRuleExamples,
  anySequenceRuleExample,
  ...repeatedKanaRuleExamples,
  ...kanaFormRuleExamples,
  ...rejectedRuleExamples,
  ...answerWordRuleExamples,
  katakanaRuleExample,
  typeOperationExample,
  chooseSlotOperationExample,
  changeFormOperationExample,
  eraseOperationExample,
  submitOperationExample,
  carriedKanaOperationExample,
  replaceOperationExample,
  fixOperationExample,
];
