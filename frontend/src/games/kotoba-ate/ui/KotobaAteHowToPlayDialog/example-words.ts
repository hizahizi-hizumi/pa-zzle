import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export const kotobaAteHowToPlayExample = {
  problem: { opener: "らんきんぐ", answer: "さくらんぼ" },
  guesses: ["さんぐらす", "さくらんぼ"],
} as const satisfies {
  problem: KotobaAteProblem;
  guesses: readonly KotobaAteWord[];
};
