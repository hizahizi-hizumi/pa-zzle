import { difficultyLevels } from "@/games/difficulty";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { parseWadoKaichinSurroundings } from "@/games/wado-kaichin/problem/problem";
import { listWadoKaichinPoolEntries } from "@/games/wado-kaichin/problem/problem-pool";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
  type WadoKaichinSurroundings,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  wadoKaichinGuideDictionary,
  wadoKaichinGuideDictionaryFile,
  wadoKaichinGuideExamples,
} from "@/games/wado-kaichin/tutorial/guide-examples";

const { lesson, practice, solved } = wadoKaichinGuideExamples;

const dictionary = createWadoKaichinDictionary(dictionaryJson);

describe("wadoKaichinGuideDictionary", () => {
  test.each([
    ["練習の硬貨に「大」", practice, "大", ["bottom"]],
    ["練習の硬貨に「生」", practice, "生", ["left", "top", "right", "bottom"]],
    [
      "解き終えた硬貨に「物」",
      solved,
      "物",
      ["left", "top", "right", "bottom"],
    ],
  ])(
    "%sを入れたときに熟語になる位置が、本番の一覧と同じであること",
    (_, surroundings, center, expected) => {
      const guidePlaces = listWadoKaichinMatchedPlaces(
        surroundings,
        center,
        wadoKaichinGuideDictionary,
      );
      const playPlaces = listWadoKaichinMatchedPlaces(
        surroundings,
        center,
        dictionary,
      );

      expect(guidePlaces).toEqual(expected);
      expect(playPlaces).toEqual(expected);
    },
  );

  test("どの読みのどの漢字を見せる硬貨に入れても、熟語になる位置が本番の一覧と同じであること", () => {
    const kanji = new Set(
      wadoKaichinGuideDictionaryFile.readings.flatMap((line) =>
        [...line].filter((character) => /\p{Script=Han}/u.test(character)),
      ),
    );
    const different = Object.values(wadoKaichinGuideExamples).flatMap(
      (surroundings) =>
        [...kanji].filter(
          (center) =>
            listWadoKaichinMatchedPlaces(
              surroundings,
              center,
              wadoKaichinGuideDictionary,
            ).join() !==
            listWadoKaichinMatchedPlaces(
              surroundings,
              center,
              dictionary,
            ).join(),
        ),
    );

    expect(kanji.size).toBeGreaterThan(0);
    expect(different).toEqual([]);
  });

  test("チュートリアルの硬貨の左の漢字を後ろに付けた語が、本番の一覧と同じであること", () => {
    const candidates = dictionary.listKanjiByReading("ね");
    const [guideWords, playWords] = [
      wadoKaichinGuideDictionary,
      dictionary,
    ].map(({ isWord }) =>
      candidates.filter((kanji) => isWord(kanji, lesson.left)),
    );

    expect(playWords).toEqual(["根"]);
    expect(guideWords).toEqual(playWords);
  });

  test("読みの漢字の並びが、本番の一覧と同じであること", () => {
    const missing = wadoKaichinGuideDictionaryFile.readings.filter(
      (line) => !dictionaryJson.readings.includes(line),
    );

    expect(missing).toEqual([]);
  });
});

describe("wadoKaichinGuideExamples", () => {
  test("見せる硬貨の熟語が、同じ答えの問題の熟語と重ならないこと", () => {
    const poolSurroundings = difficultyLevels.flatMap(({ id }) =>
      listWadoKaichinPoolEntries(id).map(([seed]) =>
        parseWadoKaichinSurroundings(seed),
      ),
    );
    const examples = [
      { surroundings: practice, answer: "生" },
      { surroundings: solved, answer: "物" },
      { surroundings: lesson, answer: "日" },
    ];
    const listWords = (
      { left, top, right, bottom }: WadoKaichinSurroundings,
      answer: string,
    ) => [left + answer, top + answer, answer + right, answer + bottom];
    const repeated = examples.flatMap(({ surroundings, answer }) => {
      const sameAnswerWords = poolSurroundings
        .filter((pooled) =>
          isWadoKaichinSolved(
            listWadoKaichinMatchedPlaces(pooled, answer, dictionary),
          ),
        )
        .flatMap((pooled) => listWords(pooled, answer));
      return listWords(surroundings, answer).filter((word) =>
        sameAnswerWords.includes(word),
      );
    });

    expect(repeated).toEqual([]);
  });
});
