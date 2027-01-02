import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import {
  createWadoKaichinDictionary,
  type WadoKaichinDictionary,
} from "@/games/wado-kaichin/puzzle/dictionary";
import { getWadoKaichinDraftReading } from "@/games/wado-kaichin/puzzle/reading-draft";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import {
  createExampleState,
  findExampleHint,
  listMadeWords,
  performExampleStep,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-board";
import {
  arrowRuleExample,
  changeFormOperationExample,
  eraseOperationExample,
  goalFigure,
  missingWordRuleExample,
  nativeReadingRuleExample,
  okuriganaOperationExample,
  placeOperationExample,
  repeatedKanjiFigure,
  scrollOperationExample,
  solvedFigure,
  type WadoKaichinExampleStep,
  type WadoKaichinHowToPlayExample,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";

const playDictionary = createWadoKaichinDictionary(dictionaryJson);

/** 手がかりのとおりに押していき、押すたびの読み・押せた漢字の並びにあるか・できた熟語を並べる。 */
function followHints(
  example: WadoKaichinHowToPlayExample,
  dictionary: WadoKaichinDictionary,
) {
  const described = [];
  let state = createExampleState(example);
  for (
    let hint = findExampleHint(example, state);
    hint !== null;
    hint = findExampleHint(example, state)
  ) {
    const candidates = dictionary.listKanjiByReading(
      getWadoKaichinDraftReading(state.draft),
    );
    state = performExampleStep(example, state, hint, dictionary);
    described.push({
      reachable: hint.type !== "kanji" || candidates.includes(hint.kanji),
      reading: getWadoKaichinDraftReading(state.draft),
      words: listMadeWords(
        example.surroundings,
        state.session.puzzleState.center,
        dictionary,
      ),
      status: state.session.status,
    });
  }
  return described;
}

const examples = {
  missingWordRuleExample,
  arrowRuleExample,
  nativeReadingRuleExample,
  placeOperationExample,
  okuriganaOperationExample,
  changeFormOperationExample,
  eraseOperationExample,
  scrollOperationExample,
};

describe("performExampleStep", () => {
  test.each(Object.entries(examples))(
    "%s で、手がかりのとおりに押すと、本番の一覧でも見せるための一覧でも同じになり、どの漢字も並びから選べること",
    (_, example) => {
      const guided = followHints(example, wadoKaichinGuideDictionary);
      const played = followHints(example, playDictionary);

      expect(guided).toEqual(played);
      expect(played.filter(({ reachable }) => !reachable)).toEqual([]);
    },
  );

  test.each([
    [
      "足りない熟語の例では、4つとも熟語にしてクリアする",
      missingWordRuleExample,
      [[["人生", "学生", "生命", "生物"], "cleared"]],
    ],
    [
      "矢印の例では、3つ熟語にした後、熟語の無い漢字に入れ替える",
      arrowRuleExample,
      [
        [["人名", "学名", "名物"], "playing"],
        [[], "playing"],
      ],
    ],
    [
      "訓で読む例では、「今年」を作る",
      nativeReadingRuleExample,
      [[["毎年", "今年"], "playing"]],
    ],
  ] as const)("%sこと", (_, example, expected) => {
    const followed = followHints(example, playDictionary).map(
      ({ words, status }) => [words, status],
    );

    expect(followed).toEqual(expected);
  });

  test.each([
    ["送りがなまで打つ", okuriganaOperationExample, "いきる", ["生", "活"]],
    ["「゛゜小」で形を変える", changeFormOperationExample, "みず", ["水"]],
  ])(
    "%s例では、手がかりの1手目で、並びに無かった漢字が並ぶこと",
    (_, example, reading, expected) => {
      const initial = createExampleState(example);
      const hint = findExampleHint(example, initial)!;
      const before = playDictionary.listKanjiByReading(
        getWadoKaichinDraftReading(initial.draft),
      );
      const { draft } = performExampleStep(
        example,
        initial,
        hint,
        playDictionary,
      );
      const after = getWadoKaichinDraftReading(draft);

      expect(before.filter((kanji) => expected.includes(kanji))).toEqual([]);
      expect(after).toBe(reading);
      expect(playDictionary.listKanjiByReading(after)).toEqual(expected);
    },
  );

  test("消す例では、合う漢字の無い読みから始め、消すと漢字が並ぶこと", () => {
    const initial = createExampleState(eraseOperationExample);
    const { draft } = performExampleStep(
      eraseOperationExample,
      initial,
      { type: "erase" },
      playDictionary,
    );
    const counts = [initial.draft, draft].map(
      (shown) =>
        playDictionary.listKanjiByReading(getWadoKaichinDraftReading(shown))
          .length,
    );

    expect(counts[0]).toBe(0);
    expect(counts[1]).toBeGreaterThan(0);
  });

  const otherStep: WadoKaichinExampleStep = { type: "kanji", kanji: "命" };

  test("手がかりと違う漢字を押しても入り、手がかりは消えること", () => {
    const state = performExampleStep(
      arrowRuleExample,
      createExampleState(arrowRuleExample),
      otherStep,
      playDictionary,
    );
    const hint = findExampleHint(arrowRuleExample, state);

    expect(state.session.puzzleState.center).toBe("命");
    expect(hint).toBeNull();
  });
});

describe("押せない図", () => {
  test.each([
    ["4つとも熟語の図", solvedFigure.surroundings, [solvedFigure.center], [4]],
    ["ゴールの盤面", goalFigure.surroundings, goalFigure.centers, [0, 1, 3, 4]],
    [
      "合わなかった字の図",
      repeatedKanjiFigure.surroundings,
      repeatedKanjiFigure.centers,
      [1, 3, 1],
    ],
  ])(
    "%sで、できる熟語の数が、本番の一覧でも同じであること",
    (_, surroundings, centers, expected) => {
      const counts = [playDictionary, wadoKaichinGuideDictionary].map(
        (dictionary) =>
          centers.map(
            (center) => listMadeWords(surroundings, center, dictionary).length,
          ),
      );

      expect(counts).toEqual([expected, expected]);
    },
  );
});
