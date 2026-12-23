import {
  isTentsTreeCell,
  listTentsAdjacentIndices,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  hasTentsRuleViolation,
  isTentsSolved,
  listTentsPairs,
} from "@/games/tents/puzzle/rules";
import {
  findTentsTutorialHint,
  findTentsTutorialViolation,
  getTentsTutorialBoardView,
  type TentsTutorialAction,
  type TentsTutorialBoardState,
  type TentsTutorialRuleId,
  tentsTutorial,
  tentsTutorialBoard,
} from "@/games/tents/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<TentsTutorialRuleId, TentsTutorialBoardState>;

const goal = tentsTutorial.goal().placements;
const started = finishTutorialIntro(startTutorial(tentsTutorial));
const stepTargets = tentsTutorial.steps.map(
  ({ targetCellIndex }) => targetCellIndex,
);
const freeTargets = [5, 9, 21] as const;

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

function progressAtStep(stepIndex: number): Progress {
  return press(started, stepTargets.slice(0, stepIndex));
}

const freePlay = press(started, stepTargets);

type CountedRule = "pair" | "spacing" | "count" | "partner";

const allRules: readonly CountedRule[] = [
  "pair",
  "spacing",
  "count",
  "partner",
];

/** `placements` のテントを残したまま、`rules` だけに合うように木の数までテントを張る張り方を、すべて挙げる。 */
function listCompletions(
  placements: TentsPlacements,
  rules: readonly CountedRule[],
): number[][] {
  const { size, squares } = tentsTutorialBoard;
  const treeIndices = [...squares.keys()].filter((cellIndex) =>
    isTentsTreeCell(tentsTutorialBoard, cellIndex),
  );
  const current: TentsPlacement[] = [...placements];
  const completions: number[][] = [];

  function breaksRule(): boolean {
    const violations = findTentsRuleViolations(tentsTutorialBoard, current);
    return (
      (rules.includes("pair") && violations.treelessTentIndices.length > 0) ||
      (rules.includes("spacing") &&
        violations.touchingTentIndices.length > 0) ||
      (rules.includes("count") &&
        violations.overfilledRows.length + violations.overfilledColumns.length >
          0)
    );
  }

  function isComplete(): boolean {
    return (
      (!rules.includes("pair") ||
        treeIndices.every((treeIndex) =>
          listTentsAdjacentIndices(size, treeIndex).some(
            (cellIndex) => current[cellIndex] === "tent",
          ),
        )) &&
      (!rules.includes("partner") ||
        listTentsPairs(tentsTutorialBoard, current).length ===
          treeIndices.length)
    );
  }

  function pitch(fromCell: number, restCount: number): void {
    if (breaksRule()) {
      return;
    }
    if (restCount === 0) {
      if (isComplete()) {
        completions.push(listTents(current));
      }
      return;
    }
    for (let cellIndex = fromCell; cellIndex < squares.length; cellIndex += 1) {
      if (squares[cellIndex] === "ground" && current[cellIndex] === null) {
        current[cellIndex] = "tent";
        pitch(cellIndex + 1, restCount - 1);
        current[cellIndex] = null;
      }
    }
  }

  pitch(0, treeIndices.length - listTents(placements).length);
  return completions;
}

function listTents(placements: TentsPlacements): number[] {
  return [...placements.keys()].filter(
    (cellIndex) => placements[cellIndex] === "tent",
  );
}

describe("チュートリアルの盤面", () => {
  test("ゴールが答えで、木とテントが1つずつ組になること", () => {
    const pairs = listTentsPairs(tentsTutorialBoard, goal);

    expect(isTentsSolved(tentsTutorialBoard, goal)).toBe(true);
    expect(pairs).toHaveLength(8);
  });

  test("始まりの盤面から、答えが1つに決まること", () => {
    const completions = listCompletions(started.boardState.placements, [
      ...allRules,
    ]);

    expect(completions).toEqual([listTents(goal)]);
  });

  test("手を離した後も、組のルールを使わないと答えが1つに決まらないこと", () => {
    const { placements } = freePlay.boardState;

    const withoutPartner = listCompletions(placements, [
      "pair",
      "spacing",
      "count",
    ]);
    const withPartner = listCompletions(placements, allRules);

    expect(withoutPartner).toHaveLength(2);
    expect(withPartner).toEqual([listTents(goal)]);
  });
});

describe("手順の盤面", () => {
  /** 「木の隣」を外すときは、木とテントを比べる組のルールも外す。 */
  const steps = [
    ["pair", 1, ["spacing", "count"]],
    ["spacing", 2, ["pair", "count", "partner"]],
    ["count", 3, ["pair", "spacing", "partner"]],
    ["partner", 4, ["pair", "spacing", "count"]],
  ] as const;

  test.each(steps)(
    "%s の手順では、そのルールだけが2つのマスを分けること",
    (ruleId, stepIndex, otherRules) => {
      const progress = progressAtStep(stepIndex);
      const { placements } = progress.boardState;
      const { candidateCellIndices, targetCellIndex, introducedRuleId } =
        tentsTutorial.steps[stepIndex] ?? {};

      const results = candidateCellIndices?.map((cellIndex) => {
        const others = candidateCellIndices.filter(
          (other) => other !== cellIndex,
        );
        return {
          correct: cellIndex === targetCellIndex,
          violated: press(progress, [cellIndex]).violated,
          completableWithoutRule: listCompletions(
            placements.with(cellIndex, "tent"),
            otherRules,
          ).some((tents) => others.every((other) => !tents.includes(other))),
        };
      });

      expect(introducedRuleId).toBe(ruleId);
      expect(results).toHaveLength(2);
      expect(results).toContainEqual({
        correct: true,
        violated: false,
        completableWithoutRule: true,
      });
      expect(results).toContainEqual({
        correct: false,
        violated: true,
        completableWithoutRule: true,
      });
    },
  );

  test("正しい手だけで進めると、まだ示していないルールにも反しないこと", () => {
    const violations = stepTargets.map((_, index) =>
      hasTentsRuleViolation(
        findTentsRuleViolations(
          tentsTutorialBoard,
          progressAtStep(index + 1).boardState.placements,
        ),
      ),
    );

    expect(violations).toEqual([false, false, false, false, false]);
  });
});

describe("手順のある間の操作", () => {
  const ignoredActions: [string, TentsTutorialAction][] = [
    [
      "印の無いマスを押す",
      { type: "cycle", cellIndex: 1, direction: "forward" },
    ],
    [
      "印のマスを草にする",
      { type: "cycle", cellIndex: 23, direction: "backward" },
    ],
    ["印のマスを通ってなぞる", { type: "sweep", cellIndices: [22, 23] }],
  ];

  test("正しいマスにテントを張ると次の手順へ進み、最後の手順で手を離すこと", () => {
    const stepIndices = stepTargets.map(
      (_, index) => progressAtStep(index + 1).stepIndex,
    );

    expect(stepIndices).toEqual([1, 2, 3, 4, 5]);
    expect(freePlay.earnedRuleIds).toEqual([
      "pair",
      "spacing",
      "count",
      "partner",
    ]);
  });

  test.each(ignoredActions)("%s 操作では何も変えないこと", (_, action) => {
    const result = performTutorialAction(tentsTutorial, started, action);

    expect(result).toBe(started);
  });

  test("外れのテントを残したまま正しいマスに張っても進まず、草にすると進むこと", () => {
    const bothPitched = press(progressAtStep(1), [20, 19]);
    const corrected = press(bothPitched, [20]);

    expect([bothPitched.stepIndex, bothPitched.violated]).toEqual([1, true]);
    expect([corrected.stepIndex, corrected.violated]).toEqual([2, false]);
  });

  test("外の数字を示すまでは、数字より多いテントを赤くしないこと", () => {
    const progress = press(progressAtStep(1), [20]);

    const view = getTentsTutorialBoardView(
      getTutorialSituation(tentsTutorial, progress),
      progress.boardState,
    );

    expect(view.cells[20]?.violations).toEqual(["treeless"]);
    expect(
      [...view.rows, ...view.columns].every(({ state }) => state === "short"),
    ).toBe(true);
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
      cellIndices: [18, 19, 20],
    });

    expect(boardState.placements.slice(18, 21)).toEqual([
      "grass",
      "tent",
      "grass",
    ]);
  });

  const violationCases = [
    ["くっつけて張る", [18], "テントがくっついています", 18],
    ["木の無い所に張る", [2], "隣に木が無いテントがあります", 2],
    ["同じ木に2つ張る", [8], "1本の木にテントが2つ以上あります", 8],
    ["数字の0の列に張る", [10], "外の数字よりテントが多い列があります", 10],
    [
      "木のまわりを草でふさぐ",
      [3, 3, 5, 5, 10, 10],
      "上下左右がふさがって\nテントを張れない木があります",
      10,
    ],
    [
      "前の違反を残したまま、別の違反になる所に張る",
      [18, 2],
      "隣に木が無いテントがあります",
      2,
    ],
  ] as const;

  test.each(violationCases)(
    "%s と、何に当たったかを言い、直すマスを指すこと",
    (_, cellIndices, expectedHeadline, expectedFix) => {
      const violated = press(freePlay, cellIndices);

      const message = getTutorialMessage(tentsTutorial, violated, {
        entry: "home",
        violationSettled: true,
      });
      const violation = findTentsTutorialViolation(
        getTutorialSituation(tentsTutorial, violated),
        violated.boardState,
      );

      expect([message.headline, violation?.fixCellIndex]).toEqual([
        expectedHeadline,
        expectedFix,
      ]);
    },
  );
});

describe("findTentsTutorialHint", () => {
  const cases = [
    ["何も足していないとき、外の数字で決まるマス", [], 21],
    ["そのテントを張ったとき、組の読みで決まるマス", [21], 9],
    ["残りが1つのとき、外の数字で決まるマス", [21, 9], 5],
    ["赤くならない間違いのテントがあるとき、そのテント", [3], 3],
    ["答えのマスを草にしたとき、その草", [21, 21], 21],
    ["手順で張ったテントを外したとき、そのマス", [32, 32], 32],
  ] as const;

  test.each(cases)("%s を指すこと", (_, cellIndices, expected) => {
    const { boardState } = press(freePlay, cellIndices);

    const hint = findTentsTutorialHint(boardState);

    expect(hint?.cellIndex).toBe(expected);
  });
});

describe("手を離した後の、赤くならない間違い", () => {
  test("いちばん上の行の、完成できなくなるマスだけであること", () => {
    const mistakes = freePlay.boardState.placements.flatMap((_, cellIndex) => {
      const next = press(freePlay, [cellIndex]);
      return next !== freePlay && !next.violated && goal[cellIndex] !== "tent"
        ? [cellIndex]
        : [];
    });

    expect(mistakes).toEqual([3]);
  });
});
