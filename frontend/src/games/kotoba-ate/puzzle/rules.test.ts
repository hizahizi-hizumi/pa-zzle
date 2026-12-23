import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  findKotobaAteDraftRejection,
  isKotobaAteExhausted,
  isKotobaAteSolved,
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMark,
  listKotobaAteMarkedWords,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

function repeatKana(kana: string): string {
  return kana.repeat(KOTOBA_ATE_WORD_LENGTH);
}

describe("markKotobaAteWord", () => {
  test.each<[string, string, string, readonly KotobaAteMark[]]>([
    [
      "場所の合う文字と、場所の違う文字と、入っていない文字",
      "かきく",
      "かくあ",
      ["exact", "absent", "elsewhere"],
    ],
    [
      "答えに1つだけの文字を2つ入れた言葉の、左の1つ",
      "かきかく",
      "あかいう",
      ["elsewhere", "absent", "absent", "absent"],
    ],
    [
      "答えに1つだけの文字を2つ入れた言葉の、場所の合う右の1つ",
      "かきかく",
      "あいかう",
      ["absent", "absent", "exact", "absent"],
    ],
    [
      "答えに2つある文字の、場所の合う1つと違う1つ",
      "かかきく",
      "かあいか",
      ["exact", "elsewhere", "absent", "absent"],
    ],
    [
      "濁点と小さい文字の違い",
      "かつや",
      "がっゃ",
      ["absent", "absent", "absent"],
    ],
  ])("%s を見分けること", (_, word, answer, expected) => {
    const marks = markKotobaAteWord(word, answer);

    expect(marks).toEqual(expected);
  });

  describe("同じ文字が何度も出る無作為な言葉どうしの場合", () => {
    const caseCount = 500;
    const fewKana = kotobaAteKanaList.slice(0, 4);
    const random = createProblemSeededRandom("kotoba-ate-marks");
    const pairs = Array.from({ length: caseCount }, () => {
      const [word, answer] = Array.from({ length: 2 }, () =>
        Array.from({ length: KOTOBA_ATE_WORD_LENGTH }, () =>
          pickProblemValue(fewKana, random),
        ).join(""),
      );
      return { word: word!, answer: answer! };
    });

    // 本体は残りの数を引いていく。こちらは、文字ごとに印の付く数を先に求めてから左から配る。
    function markByKanaCounts(word: string, answer: string): KotobaAteMark[] {
      const marks = Array.from(
        word,
        (kana, index): KotobaAteMark =>
          answer[index] === kana ? "exact" : "absent",
      );
      for (const kana of new Set(word)) {
        const positions = [...word]
          .map((_, index) => index)
          .filter((index) => word[index] === kana);
        const exactCount = positions.filter(
          (index) => marks[index] === "exact",
        ).length;
        const markedCount = Math.min(
          positions.length,
          answer.split(kana).length - 1,
        );
        positions
          .filter((index) => marks[index] !== "exact")
          .slice(0, markedCount - exactCount)
          .forEach((index) => {
            marks[index] = "elsewhere";
          });
      }
      return marks;
    }

    test("文字ごとの数から求めた印と一致すること", () => {
      const marks = pairs.map(({ word, answer }) =>
        markKotobaAteWord(word, answer),
      );

      expect(marks).toEqual(
        pairs.map(({ word, answer }) => markByKanaCounts(word, answer)),
      );
    });
  });
});

describe("listKotobaAteMarkedWords", () => {
  test("最初の1語から順に、入れた言葉へ印を付けること", () => {
    const markedWords = listKotobaAteMarkedWords(
      { opener: "かき", answer: "きく" },
      { guesses: ["きか"], draft: "く" },
    );

    expect(markedWords).toEqual([
      { word: "かき", marks: ["absent", "elsewhere"] },
      { word: "きか", marks: ["exact", "absent"] },
    ]);
  });
});

describe("collectKotobaAteKanaMarks", () => {
  test("同じ文字に付いた印のうち、いちばん良いものを残すこと", () => {
    const kanaMarks = collectKotobaAteKanaMarks([
      { word: "かきく", marks: ["elsewhere", "exact", "absent"] },
      { word: "きかき", marks: ["elsewhere", "exact", "absent"] },
    ]);

    expect(Object.fromEntries(kanaMarks)).toEqual({
      か: "exact",
      き: "exact",
      く: "absent",
    });
  });
});

describe("クリアと使い切り", () => {
  const words = { opener: repeatKana("あ"), answer: repeatKana("か") };
  const wrongGuesses = kotobaAteKanaList.slice(10).map(repeatKana);
  const lastGuessMissing = wrongGuesses.slice(0, KOTOBA_ATE_GUESS_LIMIT - 1);

  test.each([
    ["まだ残っている", lastGuessMissing, false, false],
    [
      "最後の1回で外した",
      wrongGuesses.slice(0, KOTOBA_ATE_GUESS_LIMIT),
      false,
      true,
    ],
    ["最後の1回で当てた", [...lastGuessMissing, words.answer], true, false],
  ])("%s ことを見分けること", (_, guesses, solved, exhausted) => {
    const state = { guesses, draft: "" };
    const actual = {
      solved: isKotobaAteSolved(words, state),
      exhausted: isKotobaAteExhausted(words, state),
    };

    expect(actual).toEqual({ solved, exhausted });
  });
});

describe("findKotobaAteDraftRejection", () => {
  const words = { opener: repeatKana("あ"), answer: repeatKana("か") };
  const guesses = [repeatKana("さ")];
  const acceptedWords = new Set(["あ", "か", "さ", "た"].map(repeatKana));

  test.each([
    ["文字が足りない言葉", "た", "incomplete"],
    ["最初の1語と同じ言葉", repeatKana("あ"), "repeated"],
    ["もう入れた言葉", repeatKana("さ"), "repeated"],
    ["辞書に無い言葉", repeatKana("な"), "unknown"],
    ["まだ入れていない辞書の言葉", repeatKana("た"), null],
  ])("%s を見分けること", (_, draft, expected) => {
    const rejection = findKotobaAteDraftRejection(
      words,
      { guesses, draft },
      acceptedWords,
    );

    expect(rejection).toBe(expected);
  });
});
