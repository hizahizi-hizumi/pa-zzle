import { _private } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import {
  createWadoKaichinDictionary,
  type WadoKaichinDictionary,
} from "@/games/wado-kaichin/puzzle/dictionary";
import {
  addKanaToWadoKaichinDraft,
  eraseWadoKaichinDraft,
  getWadoKaichinDraftReading,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  createWadoKaichinSession,
  placeWadoKaichinSessionKanji,
} from "@/games/wado-kaichin/session/session";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import {
  createExampleState,
  findExampleHint,
  isExampleChanged,
  listMadeWords,
  performExampleStep,
  selectExampleRow,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-board";
import {
  arrowRuleExample,
  changeFormOperationExample,
  doubledKanjiRuleExample,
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
        state.session.problem.surroundings,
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
  doubledKanjiRuleExample,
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
      "訓読みの例では、「夏物」を作る",
      nativeReadingRuleExample,
      [[["夏物"], "playing"]],
    ],
    [
      "同じ漢字を重ねる例では、「人人」を除いた熟語だけを作る",
      doubledKanjiRuleExample,
      [[["人命", "人物"], "playing"]],
    ],
  ] as const)("%sこと", (_, example, expected) => {
    const followed = followHints(example, playDictionary).map(
      ({ words, status }) => [words, status],
    );

    expect(followed).toEqual(expected);
  });

  test.each([
    ["送りがなまで打つ", okuriganaOperationExample, "うごく", ["動"]],
    ["「゛゜小」で形を変える", changeFormOperationExample, "みず", ["水"]],
  ])(
    "%s例では、手がかりの1手目で、漢字の無かった読みに漢字が並ぶこと",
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

      expect(before).toEqual([]);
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

  test("始めの読みに戻すと、手がかりも始めに戻ること", () => {
    const { steps } = okuriganaOperationExample;
    const typed = performExampleStep(
      okuriganaOperationExample,
      createExampleState(okuriganaOperationExample),
      { type: "kana", kana: "か" },
      playDictionary,
    );
    const erased = performExampleStep(
      okuriganaOperationExample,
      typed,
      { type: "erase" },
      playDictionary,
    );
    const hints = [typed, erased].map((state) =>
      findExampleHint(okuriganaOperationExample, state),
    );
    const changed = [typed, erased].map((state) =>
      isExampleChanged(okuriganaOperationExample, state),
    );

    expect(hints).toEqual([null, steps[0]]);
    expect(changed).toEqual([true, false]);
  });

  test("入っている漢字をもう一度押した後も、本番のプレイと同じ読みと漢字になること", () => {
    const { createPlayState, applyKanji } = _private;
    const problem = { surroundings: placeOperationExample.surroundings! };
    const placeKanji: WadoKaichinExampleStep = { type: "kanji", kanji: "名" };
    const typeKana: WadoKaichinExampleStep = { type: "kana", kana: "な" };
    const erase: WadoKaichinExampleStep = { type: "erase" };
    let example = createExampleState(placeOperationExample);
    let play = createPlayState(
      {
        problem,
        identity: createWadoKaichinProblemIdentity(problem),
        workload: {
          earliestRank: 1,
          secondRank: 1,
          fewestContinuationCount: 1,
        },
      },
      0,
    );
    const shown = [];
    const played = [];
    for (const step of [
      typeKana,
      placeKanji,
      erase,
      typeKana,
      placeKanji,
      typeKana,
    ]) {
      example = performExampleStep(
        placeOperationExample,
        example,
        step,
        playDictionary,
      );
      play =
        step === placeKanji
          ? applyKanji(play, "名", playDictionary, 0, 0)
          : {
              ...play,
              draft:
                step === erase
                  ? eraseWadoKaichinDraft(play.draft)
                  : addKanaToWadoKaichinDraft(play.draft, "な"),
            };
      shown.push([example.draft, example.session]);
      played.push([play.draft, play.session]);
    }

    expect(shown).toEqual(played);
    expect(example.draft.kana).toBe("な");
  });
});

describe("selectExampleRow", () => {
  test("行を選んだだけで、始めの形から変えたことになり、手がかりは残ること", () => {
    const state = selectExampleRow(
      createExampleState(placeOperationExample),
      4,
    );
    const changed = isExampleChanged(placeOperationExample, state);
    const hint = findExampleHint(placeOperationExample, state);

    expect(changed).toBe(true);
    expect(hint).toEqual(placeOperationExample.steps[0]);
  });
});

describe("押せない図", () => {
  test.each([
    ["4つとも熟語の図", solvedFigure.surroundings, [solvedFigure.center], [4]],
    ["ゴールの盤面", goalFigure.surroundings, goalFigure.centers, [0, 1, 3, 4]],
    [
      "合わなかった字の図",
      repeatedKanjiFigure.surroundings,
      repeatedKanjiFigure.presses.flat(),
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

  test("合わなかった字の図のとおりに押すと、本番で数える漢字が、始めの2つのまま増えないこと", () => {
    const { surroundings, presses } = repeatedKanjiFigure;
    let session = createWadoKaichinSession({ surroundings }, 0);
    const counted = presses.map((pressed) => {
      for (const kanji of pressed) {
        session = placeWadoKaichinSessionKanji(
          session,
          kanji,
          playDictionary,
          0,
        );
      }
      return session.mismatchedKanji;
    });

    expect(counted).toEqual([
      ["大", "名"],
      ["大", "名"],
    ]);
  });
});
