import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";
import {
  createWadoKaichinTutorial,
  findWadoKaichinTutorialHint,
  findWadoKaichinTutorialTarget,
  type WadoKaichinTutorialAction,
} from "@/games/wado-kaichin/tutorial/tutorial";

const dictionary = createWadoKaichinDictionary(dictionaryJson);
const tutorial = createWadoKaichinTutorial(dictionary);
const { lesson } = wadoKaichinGuideExamples;
const allKanji = new Set(
  dictionaryJson.readings.flatMap((line) => line.match(/\p{Script=Han}/gu)!),
);

const started = finishTutorialIntro(startTutorial(tutorial));
type Progress = typeof started;

function write(kana: string, pendingRomaji = ""): WadoKaichinTutorialAction {
  return {
    type: "write-reading",
    draft: { kana, pendingRomaji, used: false },
  };
}

function place(kanji: string): WadoKaichinTutorialAction {
  return { type: "place-kanji", kanji };
}

function perform(
  progress: Progress,
  ...actions: readonly WadoKaichinTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) => performTutorialAction(tutorial, current, action),
    progress,
  );
}

function listPlaces(kanji: string) {
  return listWadoKaichinMatchedPlaces(lesson, kanji, dictionary);
}

function readMessage(progress: Progress) {
  return getTutorialMessage(tutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

const placedFirst = perform(started, write("しな"), place("品"));
const placedSecond = perform(placedFirst, write("ひと"), place("人"));
const released = perform(placedSecond, write("たい"), place("体"));

describe("チュートリアルの硬貨", () => {
  test("4つとも熟語になる漢字が、「物」だけであること", () => {
    const answers = [...allKanji].filter((kanji) =>
      isWadoKaichinSolved(listPlaces(kanji)),
    );

    expect(answers).toEqual(["物"]);
  });

  test("「品」では右の矢印だけが太くなり、どの手順の漢字でも解き終えないこと", () => {
    const places = ["品", "人", "体"].map(listPlaces);

    expect(places).toEqual([
      ["right"],
      ["left", "right", "bottom"],
      ["left", "top", "right"],
    ]);
  });

  test("「ひと」と読む漢字では、「一」は「本」と逆の向きだけで、「人」は「本」の後で熟語になること", () => {
    const candidates = dictionary.listKanjiByReading("ひと");
    const after = candidates.filter((kanji) => dictionary.isWord("本", kanji));
    const before = candidates.filter((kanji) => dictionary.isWord(kanji, "本"));

    expect(candidates).toEqual(["一", "人"]);
    expect(after).toEqual(["人"]);
    expect(before).toEqual(["一"]);
  });

  test("「たい」と読む漢字のうち、「動」か「質」の片方と熟語になる漢字はほかにもあり、両方となるのは「体」だけであること", () => {
    const counts = dictionary
      .listKanjiByReading("たい")
      .map((kanji): [string, number] => [
        kanji,
        listPlaces(kanji).filter(
          (matched) => matched === "top" || matched === "right",
        ).length,
      ]);

    expect(counts.filter(([, count]) => count === 2)).toEqual([["体", 2]]);
    expect(counts.filter(([, count]) => count === 1)).not.toEqual([]);
  });
});

describe("createWadoKaichinTutorial", () => {
  test("手順の漢字を入れるたびに次の手順へ進み、終えると手を離すこと", () => {
    const shown = [placedFirst, placedSecond, released].map((progress) => [
      progress.stepIndex,
      getTutorialSituation(tutorial, progress).step?.reading ?? null,
    ]);

    expect(shown).toEqual([
      [1, "ひと"],
      [2, "たい"],
      [3, null],
    ]);
  });

  test.each([
    ["手順と違う読み", write("い")],
    ["手順の字にならない英字", write("", "k")],
    ["読みを打ち終える前の漢字", place("品")],
  ])("%sは受け付けないこと", (_, action) => {
    const progress = perform(started, action);

    expect(progress).toBe(started);
  });

  test("手順の字になる途中の英字を受け付けること", () => {
    const { boardState } = perform(placedFirst, write("", "h"));

    expect(boardState.draft.pendingRomaji).toBe("h");
  });

  test.each([
    [
      "向きが逆の漢字",
      perform(placedFirst, write("ひと"), place("一")),
      "「一」では「本」「動」「質」の\n矢印が細いままです",
      "「本」の後に続いて\n熟語になる漢字を押します",
      "人",
      2,
    ],
    [
      "片方としか熟語にならない漢字",
      perform(placedSecond, write("たい"), place("態")),
      "「態」では「本」「質」「語」の\n矢印が細いままです",
      "「動」と「質」の両方と\n熟語になる漢字を押します",
      "体",
      3,
    ],
  ])(
    "%sも硬貨に入れ、細いままの矢印と直し方を言い、並んだ漢字から選び直せること",
    (_, missed, headline, detail, corrected, stepIndex) => {
      const message = readMessage(missed);
      const moved = perform(missed, place(corrected));

      expect(message).toEqual({ headline, detail });
      expect(moved.stepIndex).toBe(stepIndex);
    },
  );

  describe("手を離した後の場合", () => {
    test("どの読みの漢字も入れられ、4つそろわなければ、細いままの矢印を言うこと", () => {
      const missed = perform(released, write("き"), place("気"));
      const message = readMessage(missed);

      expect(missed.boardState.puzzleState.center).toBe("気");
      expect(message.headline).toBe(
        "「気」では「動」「語」の\n矢印が細いままです",
      );
    });

    test("外れた漢字の後でも、「物」を入れると解き終えること", () => {
      const { phase } = perform(
        released,
        write("き"),
        place("気"),
        write("もの"),
        place("物"),
      );

      expect(phase).toBe("solved");
    });
  });

  test("始めに見せる硬貨は、解き終えた姿で、これから解く硬貨の答えを見せないこと", () => {
    const { surroundings, puzzleState } = tutorial.goal();
    const places = listWadoKaichinMatchedPlaces(
      surroundings,
      puzzleState.center,
      dictionary,
    );

    expect(isWadoKaichinSolved(places)).toBe(true);
    expect([...Object.values(surroundings), puzzleState.center]).not.toContain(
      "物",
    );
  });
});

describe("findWadoKaichinTutorialTarget", () => {
  test.each([
    ["何も打っていない", started, { type: "kana", kana: "し" }],
    [
      "操作を教える手順の読みを打ち終えた",
      perform(started, write("しな")),
      { type: "kanji", kanji: "品" },
    ],
    ["前の漢字を入れ終えた", placedFirst, { type: "kana", kana: "ひ" }],
    [
      "漢字を選ばせる手順の読みを打ち終えた",
      perform(placedFirst, write("ひと")),
      { type: "any-kanji" },
    ],
    ["手を離した", released, null],
  ])("%sところで、次に押す所を返すこと", (_, progress, expected) => {
    const target = findWadoKaichinTutorialTarget(
      getTutorialSituation(tutorial, progress),
      progress.boardState,
    );

    expect(target).toEqual(expected);
  });
});

describe("findWadoKaichinTutorialHint", () => {
  test.each([
    ["前の漢字を入れ終えた", released, { type: "kana", kana: "も" }],
    [
      "答えの読みの途中の",
      perform(released, write("も")),
      { type: "kana", kana: "の" },
    ],
    ["違う読みを打った", perform(released, write("め")), { type: "erase" }],
    [
      "答えの読みを打ち終えた",
      perform(released, write("もの")),
      { type: "any-kanji" },
    ],
  ])(
    "%sところで、次に押す所を返し、答えの漢字は言わないこと",
    (_, progress, expected) => {
      const { target, message } = findWadoKaichinTutorialHint(
        progress.boardState,
      );

      expect(target).toEqual(expected);
      expect(`${message.headline}${message.detail}`).not.toContain("物");
    },
  );
});
