import type { TentsPlacements } from "@/games/tents/puzzle/board";
import { isTentsSolved, listTentsPairs } from "@/games/tents/puzzle/rules";
import {
  type TentsTutorialAction,
  type TentsTutorialRuleId,
  tentsTutorial,
  tentsTutorialBoard,
} from "@/games/tents/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<TentsTutorialRuleId, TentsPlacements>;

const started = finishTutorialIntro(startTutorial(tentsTutorial));
const stepTargets = tentsTutorial.steps.map(
  ({ targetCellIndex }) => targetCellIndex,
);
/** 手順の3つを張った後に残る2つのテント。 */
const freeTargets = [6, 16] as const;

function press(progress: Progress, cellIndices: readonly number[]): Progress {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(tentsTutorial, current, {
        type: "cycle",
        cellIndex,
        direction: "forward",
      }),
    progress,
  );
}

const freePlay = press(started, stepTargets);

describe("チュートリアルの盤面", () => {
  test("ゴールが答えで、木とテントが1つずつ組になること", () => {
    const goal = tentsTutorial.goal();

    expect(isTentsSolved(tentsTutorialBoard, goal)).toBe(true);
    expect(listTentsPairs(tentsTutorialBoard, goal)).toHaveLength(5);
  });
});

describe("手順のある間の操作", () => {
  const ignoredActions: [string, TentsTutorialAction][] = [
    [
      "印の無いマスを押す",
      { type: "cycle", cellIndex: 0, direction: "forward" },
    ],
    [
      "印のマスを草にする",
      { type: "cycle", cellIndex: stepTargets[0] ?? 0, direction: "backward" },
    ],
    ["印のマスを通ってなぞる", { type: "sweep", cellIndices: [13, 14] }],
  ];

  test("印のマスにテントを張ると次の手順へ進み、最後の手順で手を離すこと", () => {
    const stepIndices = stepTargets.map(
      (_, index) => press(started, stepTargets.slice(0, index + 1)).stepIndex,
    );

    expect(stepIndices).toEqual([1, 2, 3]);
    expect(freePlay.earnedRuleIds).toEqual(["pair", "spacing", "count"]);
  });

  test.each(ignoredActions)("%s 操作では何も変えないこと", (_, action) => {
    const result = performTutorialAction(tentsTutorial, started, action);

    expect(result).toBe(started);
  });
});

describe("手を離した後の操作", () => {
  test("残りのテントを張ると解き終えること", () => {
    const result = press(freePlay, freeTargets);

    expect(result.phase).toBe("solved");
  });

  test("なぞった空き地を草にし、テントを残すこと", () => {
    const { boardState } = performTutorialAction(tentsTutorial, freePlay, {
      type: "sweep",
      cellIndices: [12, 13, 14],
    });

    expect([boardState[12], boardState[14]]).toEqual(["grass", "tent"]);
  });

  test("張ったテントを草にすると、違反が消えて続けられること", () => {
    const result = press(freePlay, [8, 8]);

    expect(result.violated).toBe(false);
    expect(result.boardState[8]).toBe("grass");
  });

  const violationCases = [
    ["くっつけて張る", [8], "テントがくっついています"],
    ["木の無い所に張る", [20], "隣に木の無いテントがあります"],
    ["数字の0の列に張る", [10], "数字よりテントが多くなっています"],
    [
      "数字の1の行だけに2つ張る",
      [3, 14, 8, 6],
      "数字よりテントが多くなっています",
    ],
    ["張った木にもう1つ張る", [1], "1本の木にテントが2つあります"],
    [
      "木のまわりを草でふさぐ",
      [10, 10, 12, 12, 6, 6, 16, 16],
      "テントを張れない木があります",
    ],
  ] as const;

  test.each(violationCases)(
    "%s と、直す所を一言で言うこと",
    (_, cellIndices, expected) => {
      const violated = press(freePlay, cellIndices);

      const message = getTutorialMessage(tentsTutorial, violated, {
        entry: "home",
        violationSettled: true,
      });

      expect(message.headline).toBe(expected);
    },
  );
});
