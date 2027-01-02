import {
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import { isWadoKaichinSolved } from "@/games/wado-kaichin/puzzle/rules";
import {
  findWadoKaichinTutorialTarget,
  listWadoKaichinTutorialMatchedPlaces,
  type WadoKaichinTutorialAction,
  wadoKaichinTutorial,
} from "@/games/wado-kaichin/tutorial/tutorial";

const started = finishTutorialIntro(startTutorial(wadoKaichinTutorial));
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
    (current, action) =>
      performTutorialAction(wadoKaichinTutorial, current, action),
    progress,
  );
}

const tried = perform(started, write("おお"), place("大"));

describe("wadoKaichinTutorial", () => {
  test("示した字を入れると次の手順へ進み、読みを残すこと", () => {
    const { stepIndex, boardState } = tried;
    const places = listWadoKaichinTutorialMatchedPlaces(boardState);

    expect(stepIndex).toBe(1);
    expect(boardState.draft).toMatchObject({ kana: "おお", used: true });
    expect(places).toEqual(["bottom"]);
  });

  test("最後の手順の字を入れると、解き終えること", () => {
    const { phase } = perform(tried, write("せい"), place("生"));

    expect(phase).toBe("solved");
  });

  test.each([
    ["手順と違う読み", write("い")],
    ["手順の字にならない英字", write("", "k")],
    ["読みを打ち終える前の漢字", place("大")],
  ])("%s は受け付けないこと", (_, action) => {
    const progress = perform(started, action);

    expect(progress).toBe(started);
  });

  test("手順の字になる途中の英字を受け付けること", () => {
    const { boardState } = perform(tried, write("", "s"));

    expect(boardState.draft.pendingRomaji).toBe("s");
  });

  test("始めに見せる硬貨は、解き終えた別の硬貨であること", () => {
    const goal = wadoKaichinTutorial.goal();
    const solved = isWadoKaichinSolved(
      listWadoKaichinTutorialMatchedPlaces(goal),
    );

    expect(solved).toBe(true);
    expect(goal.surroundings).not.toEqual(started.boardState.surroundings);
  });
});

describe("findWadoKaichinTutorialTarget", () => {
  test.each([
    ["何も打っていない", started, { type: "kana", kana: "お" }],
    [
      "読みを打ち終えた",
      perform(started, write("おお")),
      { type: "kanji", kanji: "大" },
    ],
    ["前の字を入れ終えた", tried, { type: "kana", kana: "せ" }],
  ])("%sところで、次に押す所を返すこと", (_, progress, expected) => {
    const target = findWadoKaichinTutorialTarget(
      getTutorialSituation(wadoKaichinTutorial, progress),
      progress.boardState,
    );

    expect(target).toEqual(expected);
  });
});
