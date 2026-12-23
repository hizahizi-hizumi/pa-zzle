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
  /** 初めから入れておく言葉。左から順に入れる。 */
  draft: string;
  /** 手がかりのとおりに決定する言葉のうち、本番の辞書が受け付けるもの。 */
  acceptedWords: readonly KotobaAteWord[];
  /** この回数だけ決定したら、続けて入れられないようにする。 */
  guessLimit: number;
  /** 広い画面で出す列の、いちばん上の文字。空なら、どの画面でも文字のキーを出さない。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  /** 初めに選んでおく行にある文字。省くと、入っている言葉の最後の文字の行にする。 */
  initialRowKana?: KotobaAteKana;
  /** 手がかりで示す、押す順の手。 */
  steps: readonly KotobaAteExampleStep[];
};

const problem = {
  opener: "うちゅう",
  answer: "しんごう",
} as const satisfies KotobaAteProblem;

export const howToPlayAnswer = problem.answer;

/** 最初の言葉がどの文字も答えに入っていない問題。入れた言葉だけを見せたい例に使う。 */
const blankProblem = {
  opener: "かたこと",
  answer: problem.answer,
} as const satisfies KotobaAteProblem;

export const goalFigure = {
  problem,
  answerSpelling: "信号",
  guesses: ["こしょう", "しんゆう", "しんごう"],
} as const satisfies {
  problem: KotobaAteProblem;
  answerSpelling: string;
  guesses: readonly KotobaAteWord[];
};

export const exhaustedFigure = {
  problem,
  guesses: [
    "こしょう",
    "しょてん",
    "しんゆう",
    "しんこう",
    "しんぼう",
    "しんどう",
  ],
} as const satisfies {
  problem: KotobaAteProblem;
  guesses: readonly KotobaAteWord[];
};

const submitKey = { type: "submit" } as const satisfies KotobaAteKey;

function createSubmitExample(
  draft: KotobaAteWord,
  {
    problem: exampleProblem = blankProblem,
    guessLimit = 1,
    acceptedWords = [draft],
  }: Partial<
    Pick<KotobaAteHowToPlayExample, "problem" | "guessLimit" | "acceptedWords">
  > = {},
): KotobaAteHowToPlayExample {
  return {
    problem: exampleProblem,
    draft,
    acceptedWords,
    guessLimit,
    columns: [],
    actions: ["submit"],
    steps: [submitKey],
  };
}

export const markRuleExample = createSubmitExample("こしょう");

export const openerRuleExample = createSubmitExample("こしょう", {
  problem,
  guessLimit: 2,
});

const repeatedKanaWord = "うちゅう";
const repeatedKanaOpener = "こしょう";

export const repeatedKanaRuleExamples = [
  createSubmitExample(repeatedKanaWord, {
    problem: { opener: repeatedKanaOpener, answer: problem.answer },
  }),
  createSubmitExample(repeatedKanaWord, {
    problem: { opener: repeatedKanaOpener, answer: "こうどう" },
  }),
] as const;

export const kanaFormRuleExamples = [
  createSubmitExample("だんこう"),
  createSubmitExample("だんごう"),
] as const;

const conjugatedWordExample = createSubmitExample("はなれた", {
  acceptedWords: [],
});

export const acceptedWordRuleExamples = [
  createSubmitExample("はなれる"),
  conjugatedWordExample,
] as const;

export const repeatedWordRuleExample = createSubmitExample(problem.opener, {
  problem,
});

export const uncountedWordRuleExample = conjugatedWordExample;

/** 答えになりうる言葉と、ならない言葉。 */
export const answerWordRuleExamples = [
  createSubmitExample("こしょう"),
  createSubmitExample("はなれる"),
] as const;

export const katakanaRuleExample = createSubmitExample("せーたー");

export const knownWrongWordRuleExample = createSubmitExample("しょてん", {
  problem,
});

function listKanaSteps(word: string): readonly KotobaAteKey[] {
  return Array.from(word, (kana) => ({ type: "kana", kana }));
}

export const typeOperationExample: KotobaAteHowToPlayExample = {
  problem: blankProblem,
  draft: "",
  acceptedWords: [],
  guessLimit: 1,
  columns: ["な", "ま"],
  actions: [],
  steps: listKanaSteps("のみものの"),
};

export const chooseSlotOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "しんゆう",
  acceptedWords: [],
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
  problem: blankProblem,
  draft: "かっは",
  acceptedWords: [],
  guessLimit: 1,
  columns: [],
  actions: ["changeForm"],
  steps: [{ type: "changeForm" }, { type: "changeForm" }],
};

export const eraseOperationExample: KotobaAteHowToPlayExample = {
  problem: blankProblem,
  draft: "しんゆう",
  acceptedWords: [],
  guessLimit: 1,
  columns: [],
  actions: ["erase"],
  steps: [{ type: "erase" }],
};

export const submitOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "だんごう",
  acceptedWords: ["だんごう"],
  guessLimit: 2,
  columns: kotobaAteKeyColumns.flatMap(([top]) => top ?? []),
  actions: ["changeForm", "erase", "submit"],
  // 「決定」で、見えているキーの中の「ご」に結果が出るようにする。
  initialRowKana: "ご",
  steps: [submitKey],
};

/** 「う」は場所も合っていて、「し」は場所が違う。 */
export const carriedKanaOperationExample: KotobaAteHowToPlayExample = {
  problem: { opener: "こしょう", answer: problem.answer },
  draft: "",
  acceptedWords: [],
  guessLimit: 1,
  columns: [],
  actions: [],
  steps: [{ type: "unlocatedKana", kana: "し" }],
};

export const fixOperationExample: KotobaAteHowToPlayExample = {
  problem: blankProblem,
  draft: "はなれた",
  acceptedWords: ["はなれる"],
  guessLimit: 1,
  columns: ["た", "ら"],
  actions: ["changeForm", "erase", "submit"],
  steps: [
    submitKey,
    { type: "slot", index: 3 },
    { type: "kana", kana: "る" },
    submitKey,
  ],
};

export const replaceOperationExample: KotobaAteHowToPlayExample = {
  problem: blankProblem,
  draft: "はなれた",
  acceptedWords: [],
  guessLimit: 1,
  columns: ["た", "な"],
  actions: ["changeForm", "erase", "submit"],
  steps: [submitKey, { type: "kana", kana: "な" }],
};

export const howToPlayExamples: readonly KotobaAteHowToPlayExample[] = [
  markRuleExample,
  openerRuleExample,
  ...repeatedKanaRuleExamples,
  ...kanaFormRuleExamples,
  ...acceptedWordRuleExamples,
  repeatedWordRuleExample,
  uncountedWordRuleExample,
  ...answerWordRuleExamples,
  katakanaRuleExample,
  knownWrongWordRuleExample,
  typeOperationExample,
  chooseSlotOperationExample,
  changeFormOperationExample,
  eraseOperationExample,
  submitOperationExample,
  carriedKanaOperationExample,
  replaceOperationExample,
  fixOperationExample,
];
