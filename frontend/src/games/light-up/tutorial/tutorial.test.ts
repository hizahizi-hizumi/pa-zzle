import {
  findLightUpRuleViolations,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  _private,
  deduceLightUpTutorialBulbs,
  findLightUpTutorialHint,
  getLightUpTutorialCellViews,
  getLightUpTutorialStepCellIndices,
  isLightUpTutorialOffStepMove,
  type LightUpTutorialBoardState,
  type LightUpTutorialRuleId,
  type LightUpTutorialStep,
  lightUpTutorial,
} from "@/games/light-up/tutorial/tutorial";
import {
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { board, solution } = _private;
const { steps } = lightUpTutorial;

type Progress = TutorialProgress<
  LightUpTutorialRuleId,
  LightUpTutorialBoardState
>;

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

function begin(): Progress {
  return { ...startTutorial(lightUpTutorial), phase: "playing" };
}

function press(progress: Progress, cellIndex: number): Progress {
  return performTutorialAction(lightUpTutorial, progress, {
    type: "press",
    cellIndex,
    button: "primary",
  });
}

function rightClick(progress: Progress, cellIndex: number): Progress {
  return performTutorialAction(lightUpTutorial, progress, {
    type: "press",
    cellIndex,
    button: "secondary",
  });
}

function pressAll(
  progress: Progress,
  cellIndices: readonly number[],
): Progress {
  return cellIndices.reduce(press, progress);
}

function finishSteps(count: number): Progress {
  return steps
    .slice(0, count)
    .reduce(
      (progress, step) => pressAll(progress, step.targetCellIndices),
      begin(),
    );
}

function getStep(index: number): LightUpTutorialStep {
  const step = steps[index];
  if (step === undefined) {
    throw new Error(`手順 ${index} がありません`);
  }
  return step;
}

function listRulesAt(index: number): LightUpTutorialRuleId[] {
  return getTutorialSituation(lightUpTutorial, finishSteps(index))
    .earnedRuleIds as LightUpTutorialRuleId[];
}

function deducedCells(progress: Progress, ruleIds: LightUpTutorialRuleId[]) {
  return deduceLightUpTutorialBulbs(progress.boardState.placements, ruleIds);
}

describe("lightUpTutorial の盤面と手順", () => {
  test("どの手順の目当ても、解き終えた盤面のカメラであること", () => {
    const targets = steps.flatMap((step) => step.targetCellIndices);

    expect(targets.every((cellIndex) => solution[cellIndex] === "bulb")).toBe(
      true,
    );
  });

  test("ルールを伝えた後の各手順の目当ては、それまでに伝えたルールで決まること", () => {
    const undecided = steps.slice(1).flatMap((step, offset) => {
      const index = offset + 1;
      const deduced = deducedCells(finishSteps(index), listRulesAt(index)).map(
        ({ cellIndex }) => cellIndex,
      );
      return step.targetCellIndices.filter(
        (cellIndex) => !deduced.includes(cellIndex),
      );
    });

    expect(undecided).toEqual([]);
  });

  test("映り合わないことが右上の床の決め手になり、それを伝える前は決まらないこと", () => {
    const progress = finishSteps(1);

    const before = deducedCells(progress, ["cover", "light"]);
    const after = deducedCells(progress, listRulesAt(1));

    expect(before).toEqual([]);
    expect(after).toContainEqual({
      cellIndex: cellAt(1, 5),
      reading: {
        kind: "only",
        darkCellIndex: cellAt(1, 5),
        settledClueCellIndices: [],
      },
    });
  });

  test("数字の手順の目当ては、数字の壁の隣で置ける床が足りないカメラの数だけ残ることで決まること", () => {
    const deduced = deducedCells(finishSteps(2), listRulesAt(2));

    const byClue = deduced
      .filter(({ reading }) => reading.kind === "clue")
      .map(({ cellIndex }) => cellIndex);

    expect(byClue).toEqual(
      expect.arrayContaining([...getStep(2).targetCellIndices]),
    );
  });

  test("読みの手順の目当ては、数字どおりになった壁の隣を除いて初めて決まること", () => {
    const progress = finishSteps(3);
    const [target] = getStep(3).targetCellIndices;

    const withoutClue = deducedCells(progress, ["cover", "light", "conflict"]);
    const withClue = deducedCells(progress, listRulesAt(3));

    expect(withoutClue.map(({ cellIndex }) => cellIndex)).not.toContain(target);
    expect(withClue).toContainEqual({
      cellIndex: target,
      reading: {
        kind: "only",
        darkCellIndex: target,
        settledClueCellIndices: [cellAt(1, 4)],
      },
    });
  });

  test("印の候補から選ばせる手順は、目当てより多い候補に印を付けること", () => {
    const choices = steps
      .slice(1)
      .filter((step) => step.markedCellIndices.length > 0)
      .map(
        (step) => step.markedCellIndices.length > step.targetCellIndices.length,
      );

    expect(choices).toEqual([true, true]);
  });

  test("印の候補の外れを選ぶと、伝えたルール（映り合わない）にだけ当たり、まだ伝えていない数字には当たらないこと", () => {
    const outcomes = [1, 2].map((index) => {
      const step = getStep(index);
      const progress = finishSteps(index);
      return step.markedCellIndices
        .filter((cellIndex) => !step.targetCellIndices.includes(cellIndex))
        .map((cellIndex) => {
          const next = press(progress, cellIndex);
          const all = findLightUpRuleViolations(
            board,
            next.boardState.placements,
          );
          return {
            violated: next.violated,
            conflicting: all.conflictingBulbIndices.length > 0,
            overfilled: all.overfilledClueIndices.length > 0,
          };
        });
    });

    expect(outcomes.flat()).toEqual([
      { violated: true, conflicting: true, overfilled: false },
      { violated: true, conflicting: true, overfilled: false },
    ]);
  });

  test("手順どおりに進める途中の盤面は、本番のどのルールにも反しないこと", () => {
    const violations = steps.map((_, index) => {
      const { placements } = finishSteps(index + 1).boardState;
      return findLightUpRuleViolations(board, placements);
    });

    expect(
      violations.every(
        ({ conflictingBulbIndices, overfilledClueIndices }) =>
          conflictingBulbIndices.length === 0 &&
          overfilledClueIndices.length === 0,
      ),
    ).toBe(true);
  });

  test("数字の手順の目当ては、数字を伝える前のルールだけでは決まらないこと", () => {
    const deduced = deducedCells(finishSteps(2), [
      "cover",
      "light",
      "conflict",
    ]).map(({ cellIndex }) => cellIndex);

    const decided = getStep(2).targetCellIndices.filter((cellIndex) =>
      deduced.includes(cellIndex),
    );

    expect(decided).toEqual([]);
  });

  test("置く所を探させる手順には、死角が2つ以上あり、自分で選べること", () => {
    const { placements } = finishSteps(3).boardState;
    const lit = listLightUpLitCells(board, placements);

    const darkFloors = board.squares.filter(
      (square, cellIndex) => square.kind === "white" && !lit[cellIndex],
    );

    expect(getStep(3).markedCellIndices).toEqual([]);
    expect(darkFloors.length).toBeGreaterThanOrEqual(2);
  });

  test("手を離した後は、伝えたルールを当てはめるだけで残りが解き切れ、数字の読みと、数字どおりの壁の隣を除いて死角を映せる所が1つになる読みがどちらも要ること", () => {
    let progress = finishSteps(steps.length);
    const readings = new Set<string>();
    for (let round = 0; round < board.squares.length; round += 1) {
      const deduced = deducedCells(progress, [
        "cover",
        "light",
        "conflict",
        "clue",
      ]);
      if (deduced.length === 0) {
        break;
      }
      for (const { cellIndex, reading } of deduced) {
        readings.add(
          reading.kind === "only" && reading.settledClueCellIndices.length > 0
            ? "only-settled"
            : reading.kind,
        );
        progress = press(progress, cellIndex);
      }
    }

    expect(progress.phase).toBe("solved");
    expect([...readings].sort()).toEqual(["clue", "only-settled"]);
  });
});

describe("lightUpTutorial の手の受け付け", () => {
  test("印のある手順で印の無いマスを押しても、盤面を変えないこと", () => {
    const progress = begin();

    const next = press(progress, cellAt(5, 5));

    expect(next).toBe(progress);
  });

  test("操作の手順の印を押すと、カメラを置いて次の手順へ進むこと", () => {
    const next = press(begin(), cellAt(2, 2));

    expect(next.boardState.placements[cellAt(2, 2)]).toBe("bulb");
    expect(next.stepIndex).toBe(1);
  });

  test("映り合うカメラを置いた後、もう一度押して消すと、違反が消えて手順を続けられること", () => {
    const violated = press(finishSteps(1), cellAt(2, 5));
    const fixed = press(violated, cellAt(2, 5));

    const done = press(fixed, cellAt(1, 5));

    expect(violated.violated).toBe(true);
    expect(fixed.violated).toBe(false);
    expect(fixed.boardState.placements[cellAt(2, 5)]).toBeNull();
    expect(done.stepIndex).toBe(2);
  });

  test("映り合うカメラを置くと、何に当たったかと直し方を一言で返すこと", () => {
    const violated = press(finishSteps(1), cellAt(2, 5));

    const message = getTutorialMessage(lightUpTutorial, violated, {
      entry: "home",
      violationSettled: true,
    });

    expect(message).toEqual({
      headline: "映り合うカメラがあります",
      detail: "もう一度押すと消えます",
    });
  });

  test("置く所を探させる手順で、数字どおりの壁の隣に置くと、多すぎる数字として返すこと", () => {
    const violated = press(finishSteps(3), cellAt(1, 3));

    const message = getTutorialMessage(lightUpTutorial, violated, {
      entry: "home",
      violationSettled: true,
    });

    expect(violated.violated).toBe(true);
    expect(message.headline).toBe("1の壁の隣にカメラが多すぎます");
  });

  test("置く所を探させる手順で、ルールに合うが手順の所ではない床に置こうとすると、受け付けずに手順に無い手として扱うこと", () => {
    const progress = finishSteps(3);
    const action = {
      type: "press",
      cellIndex: cellAt(4, 2),
      button: "primary",
    } as const;

    const next = performTutorialAction(lightUpTutorial, progress, action);
    const offStep = isLightUpTutorialOffStepMove(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
      action,
    );

    expect(next).toBe(progress);
    expect(offStep).toBe(true);
  });

  test("数字を伝える前は、数字の比べを見せず、伝えた後は見せること", () => {
    const before = finishSteps(1);
    const after = finishSteps(2);

    const clueStates = [before, after].map((progress) =>
      getLightUpTutorialCellViews(
        getTutorialSituation(lightUpTutorial, progress),
        progress.boardState,
      ).some((view) => view.clueState !== null),
    );

    expect(clueStates).toEqual([false, true]);
  });

  test("印のある手順では、カメラを置き終えていない印のマスを返すこと", () => {
    const progress = press(finishSteps(2), cellAt(3, 4));

    const cells = getLightUpTutorialStepCellIndices(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
    );

    expect(cells).toEqual([cellAt(2, 5), cellAt(4, 5)]);
  });
});

describe("置く所を探させる手順の受け付け", () => {
  test("違反が残っている間でも、違反に入らない手順に無い所には置かないこと", () => {
    const violated = press(finishSteps(3), cellAt(1, 3));

    const next = press(violated, cellAt(4, 1));

    expect(violated.violated).toBe(true);
    expect(next).toBe(violated);
  });

  test("前の手順で置いたカメラは、押しても外さないこと", () => {
    const progress = finishSteps(3);
    const action = {
      type: "press",
      cellIndex: cellAt(2, 2),
      button: "primary",
    } as const;

    const next = performTutorialAction(lightUpTutorial, progress, action);
    const offStep = isLightUpTutorialOffStepMove(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
      action,
    );

    expect(next).toBe(progress);
    expect(offStep).toBe(true);
  });

  test("違反を作ったカメラは、押して消せること", () => {
    const violated = press(finishSteps(3), cellAt(1, 3));

    const emptied = press(violated, cellAt(1, 3));

    expect(emptied.boardState.placements[cellAt(1, 3)]).toBeNull();
    expect(emptied.violated).toBe(false);
  });
});

describe("findLightUpTutorialHint", () => {
  test("手を離した後は、伝えたルールで決まる床を、決め手と一緒に示すこと", () => {
    const progress = finishSteps(steps.length);

    const hint = findLightUpTutorialHint(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
    );

    expect(hint?.cellIndex).toBe(cellAt(4, 2));
    expect(hint?.reasonCellIndices).toEqual([cellAt(3, 2)]);
  });

  test("答えに無いカメラがあれば、先にそれを示すこと", () => {
    const progress = press(finishSteps(steps.length), cellAt(4, 1));

    const hint = findLightUpTutorialHint(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
    );

    expect(hint?.cellIndex).toBe(cellAt(4, 1));
    expect(hint?.message.detail).toBe("このカメラを押すと消えます");
  });

  test("死角を映せる所が1つの読みの手がかりは、置かない床を決めた数字の壁も決め手として示すこと", () => {
    const progress = press(finishSteps(steps.length), cellAt(4, 2));

    const hint = findLightUpTutorialHint(
      getTutorialSituation(lightUpTutorial, progress),
      progress.boardState,
    );

    expect(hint?.cellIndex).toBe(cellAt(5, 1));
    expect(hint?.reasonCellIndices).toEqual([cellAt(4, 3)]);
  });

  test("置かない印の付いた床を示すときは、カメラを置けるまで押す回数を言うこと", () => {
    const marked = rightClick(finishSteps(steps.length), cellAt(4, 2));

    const hint = findLightUpTutorialHint(
      getTutorialSituation(lightUpTutorial, marked),
      marked.boardState,
    );
    const once = press(marked, cellAt(4, 2));
    const twice = press(once, cellAt(4, 2));

    expect(marked.boardState.placements[cellAt(4, 2)]).toBe("mark");
    expect(hint?.cellIndex).toBe(cellAt(4, 2));
    expect(hint?.message.detail).toBe("この床を2回押すとカメラを置けます");
    expect(once.boardState.placements[cellAt(4, 2)]).toBeNull();
    expect(twice.boardState.placements[cellAt(4, 2)]).toBe("bulb");
  });
});
