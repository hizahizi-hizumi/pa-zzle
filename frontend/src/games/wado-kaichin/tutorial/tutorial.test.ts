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

const placedFirst = perform(started, write("つき"), place("月"));
const placedSecond = perform(placedFirst, write("ね"), place("音"));
const released = perform(placedSecond, write("け"), place("気"));

describe("チュートリアルの硬貨", () => {
  test("4つとも熟語になる漢字が、「日」だけであること", () => {
    const answers = [...allKanji].filter((kanji) =>
      isWadoKaichinSolved(listPlaces(kanji)),
    );

    expect(answers).toEqual(["日"]);
  });

  test("手順の漢字では、一部の矢印だけが太くなること", () => {
    const places = ["月", "音", "気"].map(listPlaces);

    expect(places).toEqual([["right"], ["left"], ["left", "top", "bottom"]]);
  });

  test("「ね」と読む漢字では、「音」だけが「本」から始まる熟語になり、「根」は逆の向きだけで熟語になること", () => {
    const candidates = dictionary.listKanjiByReading("ね");
    const after = candidates.filter((kanji) => dictionary.isWord("本", kanji));
    const before = candidates.filter((kanji) => dictionary.isWord(kanji, "本"));

    expect(after).toEqual(["音"]);
    expect(before).toEqual(["根"]);
  });

  test("「け」と読む漢字では、4つを見比べると「気」の矢印がいちばん多く太くなり、一部だけ太くなる漢字がほかにもあること", () => {
    const counts = dictionary
      .listKanjiByReading("け")
      .map((kanji): [string, number] => [kanji, listPlaces(kanji).length]);

    expect(counts.filter(([, count]) => count > 0)).toEqual([
      ["気", 3],
      ["家", 2],
    ]);
  });
});

describe("createWadoKaichinTutorial", () => {
  test("手順の漢字を入れるたびに次の手順へ進み、終えると手を離すこと", () => {
    const shown = [placedFirst, placedSecond, released].map((progress) => [
      progress.stepIndex,
      getTutorialSituation(tutorial, progress).step?.reading ?? null,
    ]);

    expect(shown).toEqual([
      [1, "ね"],
      [2, "け"],
      [3, null],
    ]);
  });

  test.each([
    ["手順と違う読み", write("い")],
    ["手順の字にならない英字", write("", "k")],
  ])("%sは受け付けないこと", (_, action) => {
    const progress = perform(started, action);

    expect(progress).toBe(started);
  });

  test("手順の字になる途中の英字を受け付けること", () => {
    const { boardState } = perform(placedFirst, write("", "n"));

    expect(boardState.draft.pendingRomaji).toBe("n");
  });

  test.each([
    ["読みを打ち終える前に並んだ漢字", write("つ"), "津"],
    ["示していない漢字", write("つき"), "付"],
  ])(
    "%sを押すと、硬貨に入れずに、印の付いた所を押すように言うこと",
    (_, written, kanji) => {
      const progress = perform(started, written, place(kanji));
      const message = readMessage(progress);

      expect(progress.boardState.puzzleState.center).toBeNull();
      expect(message.headline).toBe("今は印の付いた所を押します");
    },
  );

  const reversed = perform(placedFirst, write("ね"), place("根"));
  const fewer = perform(placedSecond, write("け"), place("家"));

  test.each([
    [
      "向きが逆の漢字",
      reversed,
      {
        headline: "「根」では「本」の矢印が\n太くなりません",
        detail: "「根本」は矢印と逆向きです\n「本」から始まる熟語を作ります",
      },
      "音",
      2,
    ],
    [
      "「本」と熟語にならない漢字",
      perform(placedFirst, write("ね"), place("子")),
      {
        headline: "「子」では「本」の矢印が\n太くなりません",
        detail: "熟語は矢印の向きに読みます\n「本」から始まる熟語を作ります",
      },
      "音",
      2,
    ],
    [
      "太くなる矢印が少ない漢字",
      fewer,
      {
        headline: "「家」で太くなる矢印は\n2本です",
        detail: "並んだ中に\nもっと多くの矢印が太くなる漢字があります",
      },
      "気",
      3,
    ],
  ])(
    "%sも硬貨に入れて、外れたわけを言い、並んだ漢字から選び直せること",
    (_, missed, expected, corrected, stepIndex) => {
      const message = readMessage(missed);
      const moved = perform(missed, place(corrected));

      expect(message).toEqual(expected);
      expect(moved.stepIndex).toBe(stepIndex);
    },
  );

  test.each([
    ["向きの手順", reversed, write("")],
    ["見比べる手順", fewer, write("")],
    ["手を離した後", perform(released, write("か"), place("火")), write("に")],
  ])(
    "%sで外れた漢字が入ったまま読みを打ち直しても、その漢字に合う一言を残すこと",
    (_, missed, rewritten) => {
      const before = readMessage(missed);
      const after = readMessage(perform(missed, rewritten));

      expect(after).toEqual(before);
    },
  );

  describe("手を離した後の場合", () => {
    test("どの読みの漢字も入れられ、4つそろわなければ、細いままの矢印を言うこと", () => {
      const missed = perform(released, write("か"), place("火"));
      const message = readMessage(missed);

      expect(missed.boardState.puzzleState.center).toBe("火");
      expect(message.headline).toBe(
        "「火」では「本」「平」の\n矢印が太くなりません",
      );
    });

    test("外れた漢字の後でも、「日」を入れると解き終えること", () => {
      const { phase } = perform(
        released,
        write("か"),
        place("火"),
        write("にち"),
        place("日"),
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
      "日",
    );
  });
});

describe("findWadoKaichinTutorialTarget", () => {
  test.each([
    ["何も打っていない", started, { type: "kana", kana: "つ" }],
    [
      "操作を教える手順の読みを打ち終えた",
      perform(started, write("つき")),
      { type: "kanji", kanji: "月" },
    ],
    ["前の漢字を入れ終えた", placedFirst, { type: "kana", kana: "ね" }],
    [
      "漢字を選ばせる手順の読みを打ち終えた",
      perform(placedFirst, write("ね")),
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
    ["前の漢字を入れ終えた", released, { type: "kana", kana: "ひ" }],
    ["違う読みを打った", perform(released, write("め")), { type: "erase" }],
    [
      "答えの読みを打ち終えた",
      perform(released, write("ひ")),
      { type: "any-kanji" },
    ],
  ])(
    "%sところで、次に押す所を返し、答えの漢字は言わないこと",
    (_, progress, expected) => {
      const { target, message } = findWadoKaichinTutorialHint(
        progress.boardState,
      );

      expect(target).toEqual(expected);
      expect(`${message.headline}${message.detail}`).not.toContain("日");
    },
  );
});
