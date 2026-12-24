import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export const kotobaAteTutorialExamples = {
  /** 手順で解かせる問題。`guess` は手順で入れる言葉。 */
  lesson: {
    problem: { opener: "まちなか", answer: "かみなり" },
    guess: "たかなみ",
  },
  /** 入口で見せる、当て終えた盤面。`guess` は答えの前に入れた言葉。 */
  goal: {
    problem: { opener: "わりあて", answer: "ひまわり" },
    guess: "ひがわり",
  },
} as const satisfies Record<
  string,
  { problem: KotobaAteProblem; guess: KotobaAteWord }
>;

export const kotobaAteTutorialWords: readonly KotobaAteWord[] = Object.values(
  kotobaAteTutorialExamples,
).flatMap(({ problem, guess }) => [problem.opener, problem.answer, guess]);

const howToPlayProblemWords = ["うちゅう", "しんごう", "こしょう"] as const;

/** 遊び方の図に出る言葉と、手がかりのとおりに入れると4文字そろう言葉のすべて。 */
export const kotobaAteHowToPlayWords: readonly KotobaAteWord[] = [
  ...howToPlayProblemWords,
  "かたこと",
  "こうどう",
  "しょてん",
  "しんこう",
  "しんどう",
  "しんぼう",
  "しんゆう",
  "せーたー",
  "だんこう",
  "だんごう",
  "のみもの",
  "はなれた",
  "はなれる",
];

/** 問題集を作るときに避ける言葉。ほかの例の言葉は、できた問題集に無いものを選ぶ。 */
export const kotobaAteReservedGuideWords: ReadonlySet<KotobaAteWord> = new Set(
  howToPlayProblemWords,
);

/** 答えや使い方を見せるので、問題集の答えにも最初の1語にも出さない言葉。 */
export const kotobaAteGuideWords: ReadonlySet<KotobaAteWord> = new Set([
  ...kotobaAteTutorialWords,
  ...kotobaAteHowToPlayWords,
]);
