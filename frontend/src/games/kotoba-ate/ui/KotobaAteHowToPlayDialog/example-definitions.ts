import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import type { KotobaAteBoardFigure } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import type { KotobaAteActionKeyName } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

export type KotobaAteHowToPlayExample = {
  problem: KotobaAteProblem;
  draft: string;
  /** 手がかりのとおりに決定する言葉のうち、本番の辞書が受け付けるもの。 */
  acceptedWords: readonly KotobaAteWord[];
  rows: Pick<
    KotobaAteBoardFigure,
    "firstRowIndex" | "rowCount" | "showsNotice"
  >;
  /** 広い画面で出す列の、いちばん上の文字。空なら、どの画面でも文字のキーを出さない。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  /** 初めに選んでおく行にある文字。省くと、入っている言葉の最後の文字の行にする。 */
  initialRowKana?: KotobaAteKana;
  /** 手がかりで示す、押す順のキー。 */
  steps: readonly KotobaAteKey[];
};

const problem = {
  opener: "うちゅう",
  answer: "しんごう",
} as const satisfies KotobaAteProblem;

export const howToPlayAnswer = problem.answer;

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
const guessRow = {
  firstRowIndex: 1,
  rowCount: 1,
  showsNotice: false,
} as const;
const guessRowWithNotice = { ...guessRow, showsNotice: true } as const;

function createSubmitExample(
  draft: KotobaAteWord,
  {
    problem: exampleProblem = problem,
    rows = guessRow,
    acceptedWords = [draft],
  }: Partial<
    Pick<KotobaAteHowToPlayExample, "problem" | "rows" | "acceptedWords">
  > = {},
): KotobaAteHowToPlayExample {
  return {
    problem: exampleProblem,
    draft,
    acceptedWords,
    rows,
    columns: [],
    actions: ["submit"],
    steps: [submitKey],
  };
}

export const markRuleExample = createSubmitExample("こしょう");

export const openerRuleExample = createSubmitExample("こしょう", {
  rows: { firstRowIndex: 0, rowCount: 3, showsNotice: true },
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
  rows: guessRowWithNotice,
});

export const acceptedWordRuleExamples = [
  createSubmitExample("はなれる", { rows: guessRowWithNotice }),
  conjugatedWordExample,
] as const;

export const repeatedWordRuleExample = createSubmitExample(problem.opener, {
  rows: { firstRowIndex: 0, rowCount: 2, showsNotice: true },
});

export const uncountedWordRuleExample = conjugatedWordExample;

/** 答えになりうる言葉と、ならない言葉。 */
export const answerWordRuleExamples = [
  createSubmitExample("こしょう"),
  createSubmitExample("はなれる"),
] as const;

export const katakanaRuleExample = createSubmitExample("せーたー");

export const knownWrongWordRuleExample = createSubmitExample("しょてん", {
  rows: { firstRowIndex: 0, rowCount: 2, showsNotice: false },
});

function listKanaSteps(word: string): readonly KotobaAteKey[] {
  return Array.from(word, (kana) => ({ type: "kana", kana }));
}

export const typeOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "",
  acceptedWords: [],
  rows: guessRowWithNotice,
  columns: ["な", "ま"],
  actions: [],
  steps: listKanaSteps("のみものの"),
};

export const changeFormOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かっは",
  acceptedWords: [],
  rows: guessRow,
  columns: [],
  actions: ["changeForm"],
  steps: [{ type: "changeForm" }, { type: "changeForm" }],
};

export const eraseOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かたこと",
  acceptedWords: [],
  rows: guessRow,
  columns: [],
  actions: ["erase"],
  steps: [{ type: "erase" }],
};

export const incompleteOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かたこ",
  acceptedWords: [],
  rows: guessRowWithNotice,
  columns: [],
  actions: ["submit"],
  steps: [submitKey],
};

export const submitOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "だんごう",
  acceptedWords: ["だんごう"],
  rows: { firstRowIndex: 0, rowCount: 3, showsNotice: true },
  columns: kotobaAteKeyColumns.flatMap(([top]) => top ?? []),
  actions: ["changeForm", "erase", "submit"],
  // 「決定」で、見えているキーの中の「ご」に色が付くようにする。
  initialRowKana: "ご",
  steps: [submitKey],
};

export const fixOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "はなれた",
  acceptedWords: ["はなれる"],
  rows: guessRowWithNotice,
  columns: ["た", "ら"],
  actions: ["changeForm", "erase", "submit"],
  steps: [
    submitKey,
    { type: "erase" },
    { type: "kana", kana: "る" },
    submitKey,
  ],
};

export const replaceOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "はなれた",
  acceptedWords: [],
  rows: guessRowWithNotice,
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
  changeFormOperationExample,
  eraseOperationExample,
  submitOperationExample,
  incompleteOperationExample,
  fixOperationExample,
  replaceOperationExample,
];
