import {
  createKotobaAteMarkTable,
  listKotobaAteMatchingWords,
} from "@/games/kotoba-ate/problem/generation/mark-table";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

describe("createKotobaAteMarkTable", () => {
  const wordCount = 60;
  const fewKana = kotobaAteKanaList.slice(0, 4);
  const random = createProblemSeededRandom("kotoba-ate-mark-table");
  const words = Array.from({ length: wordCount }, () =>
    Array.from({ length: KOTOBA_ATE_WORD_LENGTH }, () =>
      pickProblemValue(fewKana, random),
    ).join(""),
  );

  test("同じ文字が何度も出る言葉でも、プレイ中の色の判定と同じ色にすること", () => {
    const digits = { absent: 0, elsewhere: 1, exact: 2 };
    const expected = words.flatMap((guess) =>
      words.map((answer) =>
        markKotobaAteWord(guess, answer).reduce(
          (pattern, mark) => pattern * 3 + digits[mark],
          0,
        ),
      ),
    );

    const { patterns } = createKotobaAteMarkTable(words);

    expect([...patterns]).toEqual(expected);
  });
});

describe("listKotobaAteMatchingWords", () => {
  const words = ["あんぜん", "かんぜん", "かんたん", "さくらん"];
  const table = createKotobaAteMarkTable(words);

  test("入れた言葉に、答えと同じ色が付く言葉だけを残すこと", () => {
    const [opener, answer] = [
      words.indexOf("あんぜん"),
      words.indexOf("かんたん"),
    ];

    const left = listKotobaAteMatchingWords(
      table,
      [...words.keys()],
      opener,
      answer,
    );

    expect(left.map((index) => words[index])).toEqual(["かんたん"]);
  });
});
