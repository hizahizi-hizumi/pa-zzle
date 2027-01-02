import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import {
  createWadoKaichinDictionary,
  type WadoKaichinDictionary,
} from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  wadoKaichinGuideDictionary,
  wadoKaichinGuideExamples,
} from "@/games/wado-kaichin/tutorial/guide-examples";
import {
  createWadoKaichinTutorial,
  findWadoKaichinTutorialHint,
  findWadoKaichinTutorialTarget,
  getWadoKaichinTutorialMessage,
  type WadoKaichinTutorialAction,
} from "@/games/wado-kaichin/tutorial/tutorial";

const dictionary = createWadoKaichinDictionary(dictionaryJson);
const tutorial = createWadoKaichinTutorial(dictionary, {
  usesRowKeys: false,
});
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
const released = perform(placedSecond, write("ばん"), place("番"));

describe("チュートリアルの硬貨", () => {
  test("4つとも熟語になる漢字が、「日」だけであること", () => {
    const answers = [...allKanji].filter((kanji) =>
      isWadoKaichinSolved(listPlaces(kanji)),
    );

    expect(answers).toEqual(["日"]);
  });

  test("手順の漢字では、一部の矢印だけが太くなること", () => {
    const places = ["月", "音", "番"].map(listPlaces);

    expect(places).toEqual([["right"], ["left"], ["left", "bottom"]]);
  });

  test("「ね」と読む漢字では、「音」だけが「本」から始まる熟語になり、「根」は逆の向きだけで熟語になること", () => {
    const candidates = dictionary.listKanjiByReading("ね");
    const after = candidates.filter((kanji) => dictionary.isWord("本", kanji));
    const before = candidates.filter((kanji) => dictionary.isWord(kanji, "本"));

    expect(after).toEqual(["音"]);
    expect(before).toEqual(["根"]);
  });

  test("「ばん」と読む漢字では、4つを見比べると「番」の矢印がいちばん多く太くなり、一部だけ太くなる漢字がほかにもあること", () => {
    const counts = dictionary
      .listKanjiByReading("ばん")
      .map((kanji): [string, number] => [kanji, listPlaces(kanji).length]);

    expect(counts.filter(([, count]) => count > 0)).toEqual([
      ["番", 2],
      ["板", 1],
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
      [2, "ばん"],
      [3, null],
    ]);
  });

  test.each([
    ["手順と違う読み", write("い")],
    ["手順の字にならない英字", write("", "k")],
    ["手順の途中の字と違う濁り方の続き", write("つぎき")],
  ])("%sは受け付けないこと", (_, action) => {
    const progress = perform(started, action);

    expect(progress).toBe(started);
  });

  test.each([
    ["手順の字になる英字", placedFirst, write("", "n")],
    ["濁る前の字", placedSecond, write("は")],
    ["濁る字になる英字", placedSecond, write("", "b")],
    ["終わりの「ん」になる英字", placedSecond, write("ば", "n")],
  ])("%sを、手順の途中として受け付けること", (_, progress, action) => {
    const { boardState } = perform(progress, action);

    expect(boardState.draft).toEqual(
      action.type === "write-reading" ? action.draft : null,
    );
  });

  test("行を選んでから文字を押すキーでは、始めの手順でその押し方を言うこと", () => {
    const [withRowKeys, withAllKeys] = [true, false].map(
      (usesRowKeys) =>
        createWadoKaichinTutorial(dictionary, { usesRowKeys }).steps[0]?.message
          .detail,
    );

    expect(withRowKeys).toBe(
      "上の段で行・下の段で文字を押して\n「つき」と打ちます",
    );
    expect(withAllKeys).toBe("印のキーで「つき」と打ちます");
  });

  test.each([
    [
      "読みを打ち終える前に並んだ漢字",
      write("つ"),
      "津",
      "印のキーで「つき」と打ちます",
    ],
    [
      "示していない漢字",
      write("つき"),
      "付",
      "並んだ「月」を押して真ん中に入れます",
    ],
  ])(
    "%sを押すと、硬貨に入れずに、印の付いた所を押すように言うこと",
    (_, written, kanji, detail) => {
      const progress = perform(started, written, place(kanji));
      const message = readMessage(progress);

      expect(progress.boardState.puzzleState.center).toBeNull();
      expect(message).toEqual({
        headline: "今押した漢字は入りません\n先に印の付いた所を押します",
        detail,
      });
    },
  );

  const reversed = perform(placedFirst, write("ね"), place("根"));
  const fewer = perform(placedSecond, write("ばん"), place("板"));

  test.each([
    [
      "向きが逆の漢字",
      reversed,
      {
        headline: "「根」では「本」の矢印が\n太くなりません",
        detail:
          "「根本」と読むと\n矢印と逆向きになります\n「本」から始まる熟語ができる漢字を押します",
      },
      "音",
      2,
    ],
    [
      "「本」と熟語にならない漢字",
      perform(placedFirst, write("ね"), place("子")),
      {
        headline: "「子」では「本」の矢印が\n太くなりません",
        detail:
          "熟語は矢印の向きに読みます\n「本」から始まる熟語ができる漢字を押します",
      },
      "音",
      2,
    ],
    [
      "太くなる矢印が少ない漢字",
      fewer,
      {
        headline: "「板」では\n矢印が1本だけ太くなりました",
        detail:
          "並んだ漢字の中から\nまわりの4つの漢字と\nいちばん多く熟語を作れる漢字を押します",
      },
      "番",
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

      expect(after.headline).toBe(before.headline);
    },
  );

  test("読みを消した後は、並んだ漢字ではなく、打つ読みを言うこと", () => {
    const { detail } = readMessage(perform(fewer, write("")));

    expect(detail).toContain("「ばん」と打ちます");
    expect(detail).not.toContain("並んだ");
  });

  test("本番の一覧の代わりの一覧でも、外れた漢字への一言が同じであること", () => {
    const describeMissed = (usedDictionary: WadoKaichinDictionary) => {
      const used = createWadoKaichinTutorial(usedDictionary, {
        usesRowKeys: false,
      });
      return [
        [placedFirst, "ね", "根"],
        [placedFirst, "ね", "子"],
        [placedSecond, "ばん", "板"],
        [released, "ひ", "火"],
      ].map(([progress, reading, kanji]) =>
        getTutorialMessage(
          used,
          [write(reading as string), place(kanji as string)].reduce(
            (current, action) => performTutorialAction(used, current, action),
            progress as Progress,
          ),
          { entry: "home", violationSettled: true },
        ),
      );
    };
    const guided = describeMissed(wadoKaichinGuideDictionary);

    expect(guided).toEqual(describeMissed(dictionary));
  });

  describe("手を離した後の場合", () => {
    test("どの読みの漢字も入れられ、4つそろわなければ、細いままの矢印を言うこと", () => {
      const missed = perform(released, write("か"), place("火"));
      const message = readMessage(missed);

      expect(missed.boardState.puzzleState.center).toBe("火");
      expect(message.headline).toBe(
        "「火」では「本」「平」の\n矢印が太くなりません",
      );
    });

    test.each(["ひ", "にち"])(
      "外れた漢字の後でも、「%s」と打って「日」を入れると解き終えること",
      (reading) => {
        const { phase } = perform(
          released,
          write("か"),
          place("火"),
          write(reading),
          place("日"),
        );

        expect(phase).toBe("solved");
      },
    );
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
    [
      "濁る前の字を打った",
      perform(placedSecond, write("は")),
      { type: "change-form" },
    ],
    ["濁る字を打つ", placedSecond, { type: "kana", kana: "は" }],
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
    ["前の漢字を入れ終えた", released, "ひ", { type: "kana", kana: "ひ" }],
    [
      "「日」の別の読みの途中まで打った",
      perform(released, write("に")),
      "にち",
      { type: "kana", kana: "ち" },
    ],
    [
      "違う読みを打った",
      perform(released, write("め")),
      "ひ",
      { type: "erase" },
    ],
  ])(
    "%sところで、入る漢字の読みと次に押す所を返すこと",
    (_, progress, reading, expected) => {
      const { target, message } = findWadoKaichinTutorialHint(
        progress.boardState,
        dictionary,
      );

      expect(target).toEqual(expected);
      expect(message.headline).toContain(`「${reading}」`);
    },
  );

  test.each(["ひ", "にち", "じつ", "か", "び"])(
    "「日」が並ぶ「%s」を打ち終えたら、消させずに並んだ漢字から選ばせ、「日」とは言わないこと",
    (reading) => {
      const { target, message } = findWadoKaichinTutorialHint(
        perform(released, write(reading)).boardState,
        dictionary,
      );

      expect(target).toEqual({ type: "any-kanji" });
      expect(`${message.headline}${message.detail}`).toContain(
        `「${reading}」`,
      );
      expect(`${message.headline}${message.detail}`).not.toContain("日");
    },
  );
});

describe("getWadoKaichinTutorialMessage", () => {
  const missed = perform(released, write("ひ"), place("火"));
  const findHint = ({ boardState }: Progress) =>
    findWadoKaichinTutorialHint(boardState, dictionary);

  test.each([
    ["打ち終える前は、打つ読み", placedFirst, "そのまま「ね」と打ちます"],
    [
      "打ち終えた後は、漢字の選び方",
      perform(placedFirst, write("ね")),
      "熟語は矢印の向きに読みます\n「本」から始まる熟語ができる漢字を押します",
    ],
  ])("手順の読みを%sを言うこと", (_, progress, expected) => {
    const { detail } = getWadoKaichinTutorialMessage(tutorial, progress, {
      entry: "home",
      hint: null,
      hintState: null,
    });

    expect(detail).toBe(expected);
  });

  test("外れた漢字が入っていても、「ヒント」を求めたら、ヒントだけを言うこと", () => {
    const hint = findHint(missed);
    const message = getWadoKaichinTutorialMessage(tutorial, missed, {
      entry: "home",
      hint,
      hintState: "asked",
    });

    expect(message).toEqual(hint.message);
  });

  test("「ヒント」の後に違う漢字を入れたら、外れた所と、入る漢字の読みを言うこと", () => {
    const message = getWadoKaichinTutorialMessage(tutorial, missed, {
      entry: "home",
      hint: findHint(missed),
      hintState: "missed",
    });

    expect(message).toEqual({
      headline: "「火」では「本」「平」の\n矢印が太くなりません",
      detail: "真ん中には「ひ」と読む漢字が入ります",
    });
  });
});
