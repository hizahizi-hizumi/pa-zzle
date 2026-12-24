import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import {
  collectKotobaAteKanaMarks,
  findKotobaAteDraftRejection,
  isKotobaAteExhausted,
  isKotobaAteSolved,
  isReplaceableKotobaAteDraftRejection,
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMark,
  listKotobaAteKnownKana,
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
  listKotobaAteUnlocatedKana,
  markKotobaAteWord,
  readKotobaAteDraftWord,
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
  test("入れた順に、言葉へ印を付けること", () => {
    const markedWords = listKotobaAteMarkedWords(
      { answer: "きく" },
      { guesses: ["かき", "きか"] },
    );

    expect(markedWords).toEqual([
      { word: "かき", marks: ["absent", "elsewhere"] },
      { word: "きか", marks: ["exact", "absent"] },
    ]);
  });
});

describe("listKotobaAteOpenedKana", () => {
  test("開ける場所の文字だけを、言葉の長さの並びで返すこと", () => {
    const openedKana = listKotobaAteOpenedKana({
      answer: "せんこうはなび",
      openedIndex: 3,
    });

    expect(openedKana).toEqual([null, null, null, "う", null, null, null]);
  });
});

describe("collectKotobaAteKanaMarks", () => {
  test("同じ文字に付いた印のうち、いちばん良いものを残すこと", () => {
    const kanaMarks = collectKotobaAteKanaMarks(
      [
        { word: "かきく", marks: ["elsewhere", "exact", "absent"] },
        { word: "きかき", marks: ["elsewhere", "exact", "absent"] },
      ],
      [null, null, null],
    );

    expect(Object.fromEntries(kanaMarks)).toEqual({
      か: "exact",
      き: "exact",
      く: "absent",
    });
  });

  test("言葉を入れる前から、開いている文字を場所まで分かった文字にすること", () => {
    const kanaMarks = collectKotobaAteKanaMarks([], [null, "き", null]);

    expect(Object.fromEntries(kanaMarks)).toEqual({ き: "exact" });
  });
});

describe("listKotobaAteKnownKana", () => {
  test("どの言葉で分かった文字も、分かった場所に返すこと", () => {
    const knownKana = listKotobaAteKnownKana(
      listKotobaAteMarkedWords(
        { answer: "きんにく" },
        { guesses: ["にんめい", "きんかい"] },
      ),
      [null, null, null, "く"],
    );

    expect(knownKana).toEqual(["き", "ん", null, "く"]);
  });
});

describe("listKotobaAteUnlocatedKana", () => {
  test("始めから開いている文字を、別の場所に入れても数えないこと", () => {
    const unlocated = listKotobaAteUnlocatedKana(
      [{ word: "あかいか", marks: markKotobaAteWord("あかいか", "かたかな") }],
      ["か", null, null, null],
    );

    expect(unlocated).toEqual(["か"]);
  });

  test.each([
    ["場所が違う文字", "きんにく", ["にんめい"], ["に"]],
    [
      "後の言葉で場所が分かった文字は除く",
      "きんにく",
      ["にんめい", "かんにん"],
      [],
    ],
    ["2つ入っていると分かった文字", "かたかな", ["あかいか"], ["か", "か"]],
    ["2つのうち1つの場所が分かった文字", "かたかな", ["かあいか"], ["か"]],
  ])("%s を、分かった数だけ返すこと", (_, answer, words, expected) => {
    const unlocated = listKotobaAteUnlocatedKana(
      words.map((word) => ({ word, marks: markKotobaAteWord(word, answer) })),
      [null, null, null, null],
    );

    expect(unlocated).toEqual(expected);
  });
});

describe("readKotobaAteDraftWord", () => {
  const words = { answer: "きんにく", openedIndex: 1 };

  test.each([
    ["分かった文字を補ってそろう", "きんにく", "きんにく"],
    ["空いた場所のある", "き", null],
  ])("%s言葉を読むこと", (_, draft, expected) => {
    const word = readKotobaAteDraftWord(words, {
      guesses: [],
      draft: createKotobaAteDraft(4, draft),
    });

    expect(word).toBe(expected);
  });
});

const words = { answer: repeatKana("か"), openedIndex: 0 };
const wrongGuesses = kotobaAteKanaList
  .map(repeatKana)
  .filter((word) => word !== words.answer);
const guessesWithOneLeft = wrongGuesses.slice(0, KOTOBA_ATE_GUESS_LIMIT - 1);
const missedGuesses = wrongGuesses.slice(0, KOTOBA_ATE_GUESS_LIMIT);
const solvedGuesses = [...guessesWithOneLeft, words.answer];

describe("isKotobaAteSolved", () => {
  test.each([
    ["まだ1回残っている", guessesWithOneLeft, false],
    ["最後の1回で外した", missedGuesses, false],
    ["最後の1回で当てた", solvedGuesses, true],
  ])("%s盤面を見分けること", (_, guesses, expected) => {
    const solved = isKotobaAteSolved(words, { guesses });

    expect(solved).toBe(expected);
  });
});

describe("isKotobaAteExhausted", () => {
  test.each([
    ["まだ1回残っている", guessesWithOneLeft, false],
    ["最後の1回で外した", missedGuesses, true],
    ["最後の1回で当てた", solvedGuesses, false],
  ])("%s盤面を見分けること", (_, guesses, expected) => {
    const exhausted = isKotobaAteExhausted(words, { guesses });

    expect(exhausted).toBe(expected);
  });
});

describe("findKotobaAteDraftRejection", () => {
  const guesses = [repeatKana("さ")];
  const acceptedWords = new Set(["あ", "か", "さ", "た"].map(repeatKana));

  test.each([
    ["文字が足りない言葉", "た", "incomplete"],
    ["もう入れた言葉", repeatKana("さ"), "repeated"],
    ["辞書に無い言葉", repeatKana("な"), "unknown"],
    ["まだ入れていない辞書の言葉", repeatKana("た"), null],
  ])("%s を見分けること", (_, draft, expected) => {
    const rejection = findKotobaAteDraftRejection(
      words,
      { guesses, draft: createKotobaAteDraft(4, draft) },
      acceptedWords,
    );

    expect(rejection).toBe(expected);
  });
});

describe("isReplaceableKotobaAteDraftRejection", () => {
  test.each([
    ["unknown", true],
    ["repeated", true],
    ["incomplete", false],
    [null, false],
  ])("%s の断りで、言葉を入れ替えてよいかを返すこと", (reason, expected) => {
    const replaceable = isReplaceableKotobaAteDraftRejection(reason);

    expect(replaceable).toBe(expected);
  });
});
