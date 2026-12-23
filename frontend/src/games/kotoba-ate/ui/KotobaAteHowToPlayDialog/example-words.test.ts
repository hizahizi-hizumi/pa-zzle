import { readFileSync } from "node:fs";
import path from "node:path";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteHowToPlayExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-words";

const { problem, guesses } = kotobaAteHowToPlayExample;

describe("kotobaAteHowToPlayExample", () => {
  const acceptedWords = decodeKotobaAteAcceptedWords(
    readFileSync(
      path.resolve("src/games/kotoba-ate/problem/accepted-words.txt"),
      "utf8",
    ),
  );

  test("本番の問題として成り立つこと", () => {
    const act = () => assertKotobaAteProblem(problem);

    expect(act).not.toThrow();
  });

  test("例の言葉のすべてを、本番の入力で受け付けること", () => {
    const unacceptedWords = [problem.opener, ...guesses].filter(
      (word) => !acceptedWords.has(word),
    );

    expect(unacceptedWords).toEqual([]);
  });

  test("本番の回数の中で答えに着くこと", () => {
    const lastGuess = guesses.at(-1);

    expect(lastGuess).toBe(problem.answer);
    expect(guesses.length).toBeLessThanOrEqual(KOTOBA_ATE_GUESS_LIMIT);
  });
});
