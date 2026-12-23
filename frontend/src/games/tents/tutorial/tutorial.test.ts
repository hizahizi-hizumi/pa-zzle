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
  findTentsTutorialViolationFix,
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
const freeTargets = [15, 26] as const;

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

/**
 * 決まるテントを張れなくなるまで張る。
 * `readsPairs` でなければ、隣にテントのある木は、もうテントがあるとみなす。
 */
function deduceTents(
  placements: TentsPlacements,
  readsPairs: boolean,
): TentsPlacements {
  const { size, squares } = tentsTutorialBoard;
  const treeIndices = [...squares.keys()].filter((cellIndex) =>
    isTentsTreeCell(tentsTutorialBoard, cellIndex),
  );
  const deduced: TentsPlacement[] = [...placements];
  const pairedTrees = new Set<number>();
  const pairedTents = new Set<number>();

  function canPitch(cellIndex: number): boolean {
    if (deduced[cellIndex] !== null || treeIndices.includes(cellIndex)) {
      return false;
    }
    const violations = findTentsRuleViolations(
      tentsTutorialBoard,
      deduced.with(cellIndex, "tent"),
    );
    return (
      violations.touchingTentIndices.length === 0 &&
      violations.treelessTentIndices.length === 0 &&
      violations.overfilledRows.length === 0 &&
      violations.overfilledColumns.length === 0
    );
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const treeIndex of treeIndices) {
      if (pairedTrees.has(treeIndex)) {
        continue;
      }
      const adjacentCells = listTentsAdjacentIndices(size, treeIndex);
      const tents = adjacentCells.filter(
        (cellIndex) =>
          deduced[cellIndex] === "tent" && !pairedTents.has(cellIndex),
      );
      const openCells = adjacentCells.filter(canPitch);
      const [onlyCell, ...others] = [...tents, ...openCells];
      if (onlyCell === undefined || others.length > 0) {
        continue;
      }
      if (deduced[onlyCell] !== "tent") {
        deduced[onlyCell] = "tent";
        changed = true;
      }
      if (readsPairs) {
        pairedTrees.add(treeIndex);
        pairedTents.add(onlyCell);
        changed = true;
      }
    }
  }
  return deduced;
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
    expect(pairs).toHaveLength(7);
  });

  test("手を離した後は、組の読みを使わないと止まり、使うと解き切れること", () => {
    const { placements } = freePlay.boardState;

    const withoutPairs = deduceTents(placements, false);
    const withPairs = deduceTents(placements, true);

    expect(isTentsSolved(tentsTutorialBoard, withoutPairs)).toBe(false);
    expect(listTents(withPairs)).toEqual(listTents(goal));
  });
});

describe("手順の盤面", () => {
  test("操作の後の手順は、示したルールで1つに決まる2つのマスから選ばせること", () => {
    const outcomes = tentsTutorial.steps.slice(1).map((step, index) => {
      const progress = progressAtStep(index + 1);
      return step.candidateCellIndices.map((cellIndex) => ({
        correct: cellIndex === step.targetCellIndex,
        violated: press(progress, [cellIndex]).violated,
      }));
    });

    for (const candidates of outcomes) {
      expect(candidates).toHaveLength(2);
      expect(candidates).toContainEqual({ correct: true, violated: false });
      expect(candidates).toContainEqual({ correct: false, violated: true });
    }
  });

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
      { type: "cycle", cellIndex: 29, direction: "backward" },
    ],
    ["印のマスを通ってなぞる", { type: "sweep", cellIndices: [28, 29] }],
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
    const bothPitched = press(progressAtStep(1), [13, 1]);
    const corrected = press(bothPitched, [13]);

    expect([bothPitched.stepIndex, bothPitched.violated]).toEqual([1, true]);
    expect([corrected.stepIndex, corrected.violated]).toEqual([2, false]);
  });

  test("外の数字を示すまでは、数字より多いテントを赤くしないこと", () => {
    const progress = press(progressAtStep(1), [13]);

    const view = getTentsTutorialBoardView(
      getTutorialSituation(tentsTutorial, progress),
      progress.boardState,
    );

    expect(view.cells[13]?.violations).toEqual(["treeless"]);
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
      cellIndices: [12, 13, 14],
    });

    expect(boardState.placements.slice(12, 15)).toEqual([
      "tent",
      "grass",
      "grass",
    ]);
  });

  const violationCases = [
    ["くっつけて張る", [8], "テントがくっついています", 8],
    ["木の無い所に張る", [17], "隣に木が無いテントがあります", 17],
    ["数字の0の行に張る", [21], "外の数字よりテントが多い行があります", 21],
    ["同じ木に2つ張る", [14, 26], "1本の木にテントが2つ以上あります", 14],
    [
      "木のまわりを草でふさぐ",
      [14, 14, 19, 19, 21, 21, 26, 26],
      "上下左右がふさがった木があります",
      26,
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
      const fix = findTentsTutorialViolationFix(
        getTutorialSituation(tentsTutorial, violated),
        violated.boardState,
      );

      expect([message.headline, fix]).toEqual([expectedHeadline, expectedFix]);
    },
  );
});

describe("findTentsTutorialHint", () => {
  const cases = [
    ["何も足していないとき、組の読みで決まるマス", [], 15],
    ["そのテントを張ったとき、外の数字で決まるマス", [15], 26],
    ["答えと違うテントがあるとき、そのテント", [14], 14],
    ["答えのマスを草にしたとき、その草", [15, 15], 15],
    ["手順で張ったテントを外したとき、そのマス", [3, 3], 3],
  ] as const;

  test.each(cases)("%s を指すこと", (_, cellIndices, expected) => {
    const { boardState } = press(freePlay, cellIndices);

    const hint = findTentsTutorialHint(boardState);

    expect(hint?.cellIndex).toBe(expected);
  });
});
