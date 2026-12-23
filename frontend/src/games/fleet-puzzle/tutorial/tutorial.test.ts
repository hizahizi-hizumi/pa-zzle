import {
  type FleetPuzzleMarks,
  getFleetPuzzleLineClue,
  getFleetPuzzleNeighborCell,
  listFleetPuzzleDiagonalCells,
  listFleetPuzzleLineCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import { listFleetPuzzleConnectedShipCells } from "@/games/fleet-puzzle/puzzle/ships";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  _private,
  type FleetPuzzleTutorialAction,
  type FleetPuzzleTutorialRuleId,
  type FleetPuzzleTutorialStep,
  findFleetPuzzleTutorialCorrection,
  findFleetPuzzleTutorialFixCell,
  findFleetPuzzleTutorialHint,
  fleetPuzzleTutorial,
  fleetPuzzleTutorialBoard,
  getFleetPuzzleTutorialProgressRatio,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<FleetPuzzleTutorialRuleId, FleetPuzzleMarks>;

const board = fleetPuzzleTutorialBoard;
const { size } = board;
const { solutionShipCells } = _private;
const { steps } = fleetPuzzleTutorial;
const goalMarks = fleetPuzzleTutorial.goal();

function press(cellIndex: number): FleetPuzzleTutorialAction {
  return { type: "stroke", stroke: createFleetPuzzlePress(cellIndex) };
}

function perform(
  progress: Progress,
  actions: readonly FleetPuzzleTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(fleetPuzzleTutorial, current, action),
    progress,
  );
}

function listStepActions({
  goal,
}: FleetPuzzleTutorialStep): FleetPuzzleTutorialAction[] {
  if (goal.type === "fill-line") {
    return [goal];
  }
  const count = goal.targetMark === "ship" ? 1 : 2;
  return goal.targetCellIndices.flatMap((cellIndex) =>
    Array.from({ length: count }, () => press(cellIndex)),
  );
}

const firstStep = finishTutorialIntro(startTutorial(fleetPuzzleTutorial));

function finishSteps(count: number): Progress {
  return perform(firstStep, steps.slice(0, count).flatMap(listStepActions));
}

const freePlay = finishSteps(steps.length);

type Decided = Map<number, "ship" | "water">;

/** 縦横に続いた船のマスごとの、両端の先の、まだ決まっていないマス。 */
function listOpenEnds(marks: FleetPuzzleMarks, ship: readonly number[]) {
  const [first = 0, second] = ship;
  const directions =
    second === undefined
      ? (["left", "right", "up", "down"] as const)
      : second === first + 1
        ? (["left", "right"] as const)
        : (["up", "down"] as const);
  return directions.flatMap((direction) => {
    const from =
      direction === "left" || direction === "up" ? first : (ship.at(-1) ?? 0);
    const end = getFleetPuzzleNeighborCell(size, from, direction);
    return end !== null && marks[end] === null ? [end] : [];
  });
}

/** 伝えたルールを1回ずつ盤面全体へ当てはめて、決まるマスを返す。 */
function deduceOnce(
  marks: FleetPuzzleMarks,
  ruleIds: readonly FleetPuzzleTutorialRuleId[],
): Decided {
  const decided: Decided = new Map();
  function decide(cellIndex: number | null, mark: "ship" | "water") {
    if (cellIndex !== null && marks[cellIndex] === null) {
      decided.set(cellIndex, mark);
    }
  }

  if (ruleIds.includes("straight")) {
    board.givens.forEach((given, cellIndex) => {
      if (given !== "middle") {
        return;
      }
      const [left, right, up, down] = (
        ["left", "right", "up", "down"] as const
      ).map((direction) =>
        getFleetPuzzleNeighborCell(size, cellIndex, direction),
      );
      const runsAcross = up === null || down === null;
      for (const side of runsAcross ? [left, right] : [up, down]) {
        decide(side ?? null, "ship");
      }
    });
  }

  if (ruleIds.includes("clue")) {
    for (const line of listFleetPuzzleLines(size)) {
      const cells = listFleetPuzzleLineCells(size, line);
      const blanks = cells.filter((cellIndex) => marks[cellIndex] === null);
      const missing =
        getFleetPuzzleLineClue(board, line) -
        cells.filter((cellIndex) => marks[cellIndex] === "ship").length;
      if (missing === 0 || missing === blanks.length) {
        for (const blank of blanks) {
          decide(blank, missing === 0 ? "water" : "ship");
        }
      }
    }
  }

  const ships = [
    ...new Map(
      marks.flatMap((mark, cellIndex) => {
        if (mark !== "ship") {
          return [];
        }
        const ship = listFleetPuzzleConnectedShipCells(size, marks, cellIndex);
        return [[ship[0], ship] as const];
      }),
    ).values(),
  ];
  for (const ship of ships) {
    if (ruleIds.includes("apart")) {
      for (const cellIndex of ship) {
        for (const diagonal of listFleetPuzzleDiagonalCells(size, cellIndex)) {
          decide(diagonal, "water");
        }
      }
    }
    if (ruleIds.includes("straight") && ship.length > 1) {
      const ends = listOpenEnds(marks, ship);
      for (const cellIndex of ship) {
        for (const direction of ["left", "right", "up", "down"] as const) {
          const side = getFleetPuzzleNeighborCell(size, cellIndex, direction);
          if (side !== null && !ends.includes(side)) {
            decide(side, "water");
          }
        }
      }
    }
  }

  if (ruleIds.includes("fleet")) {
    const open = ships.map((ship) => ({
      length: ship.length,
      ends: listOpenEnds(marks, ship),
    }));
    const remaining = countFleetPuzzleFleet(board, marks).map(
      ({ length, requiredCount }) => ({
        length,
        count:
          requiredCount -
          open.filter((ship) => ship.length === length && !ship.ends.length)
            .length,
      }),
    );
    const longest = Math.max(
      ...remaining.filter(({ count }) => count > 0).map(({ length }) => length),
    );
    for (const { length, ends } of open) {
      if (length >= longest) {
        for (const end of ends) {
          decide(end, "water");
        }
      }
    }
    // 空白に置くと一覧に無い船になるマスは海。
    marks.forEach((mark, cellIndex) => {
      const { overlongRuns } = findFleetPuzzleRuleViolations(
        board,
        marks.with(cellIndex, "ship"),
      );
      const joined = listFleetPuzzleConnectedShipCells(
        size,
        marks.with(cellIndex, "ship"),
        cellIndex,
      );
      const listed = remaining.some(
        ({ length, count }) => count > 0 && length >= joined.length,
      );
      if (mark === null && (overlongRuns.length > 0 || !listed)) {
        decide(cellIndex, "water");
      }
    });
  }
  return decided;
}

function solveByRules(
  start: FleetPuzzleMarks,
  ruleIds: readonly FleetPuzzleTutorialRuleId[],
): FleetPuzzleMarks {
  let marks = start;
  for (;;) {
    const decided = deduceOnce(marks, ruleIds);
    if (decided.size === 0) {
      return marks;
    }
    marks = marks.map((mark, cellIndex) => decided.get(cellIndex) ?? mark);
  }
}

const allRuleIds = fleetPuzzleTutorial.rules.map(({ id }) => id);

describe("fleetPuzzleTutorial の盤面と手順", () => {
  test("解き終えた盤面が、本番の判定で解けていること", () => {
    expect(isFleetPuzzleSolved(board, goalMarks)).toBe(true);
  });

  test("最初の盤面から、伝えるルールだけで答えが1つに決まること", () => {
    const solved = solveByRules(fleetPuzzleTutorial.start(), allRuleIds);

    expect(
      solved.flatMap((mark, index) => (mark === "ship" ? [index] : [])),
    ).toEqual(solutionShipCells);
  });

  const ruleSteps = steps.flatMap((step, index) =>
    step.introducedRuleId !== null && step.goal.type === "decide-cells"
      ? [{ index, ruleId: step.introducedRuleId, goal: step.goal }]
      : [],
  );

  test.each(ruleSteps.slice(1))(
    "手順 $index の目当ては、伝えた $ruleId で決まり、伝える前のルールではすぐに決まらないこと",
    ({ index, goal }) => {
      const { boardState, earnedRuleIds } = finishSteps(index);
      const [target = 0] = goal.targetCellIndices;

      const decidedBefore = deduceOnce(boardState, earnedRuleIds.slice(0, -1));
      const decidedAfter = solveByRules(boardState, earnedRuleIds);

      expect(decidedBefore.has(target)).toBe(false);
      expect(decidedAfter[target]).toBe(goal.targetMark);
    },
  );

  test("印の外れを選ぶか、考えずに1回押すと、その手順で伝えたルールだけに反すること", () => {
    const outcomes = ruleSteps.slice(1).flatMap(({ index, ruleId, goal }) =>
      goal.markedCellIndices
        .filter(
          (cellIndex) =>
            goal.targetMark === "water" ||
            !goal.targetCellIndices.includes(cellIndex),
        )
        .map((cellIndex) => {
          const { boardState, violated } = perform(finishSteps(index), [
            press(cellIndex),
          ]);
          const violations = findFleetPuzzleRuleViolations(board, boardState);
          const brokenRules = [
            ...(violations.touchingPairs.length > 0 ? ["apart"] : []),
            ...(violations.overfilledLines.length > 0 ? ["clue"] : []),
            ...(violations.overlongRuns.length > 0 ||
            violations.surplusShips.length > 0
              ? ["fleet"]
              : []),
          ];
          return { ruleId, violated, brokenRules };
        }),
    );

    expect(outcomes).toEqual([
      { ruleId: "apart", violated: true, brokenRules: ["apart"] },
      { ruleId: "clue", violated: true, brokenRules: ["clue"] },
      { ruleId: "fleet", violated: true, brokenRules: ["fleet"] },
    ]);
  });

  test("手順どおりに進める間は、終えた後の盤面がどのルールにも反しないこと", () => {
    const violated = steps.filter((_, index) =>
      Object.values(
        findFleetPuzzleRuleViolations(board, finishSteps(index + 1).boardState),
      ).some((found) => found.length > 0),
    );

    expect(violated).toEqual([]);
  });

  test("手順をすべて終えると手を離し、残りは伝えたルールを当てはめるだけで解けること", () => {
    const solved = solveByRules(freePlay.boardState, allRuleIds);

    expect(freePlay.stepIndex).toBe(steps.length);
    expect(freePlay.phase).toBe("playing");
    expect(isFleetPuzzleSolved(board, solved)).toBe(true);
  });

  test.each(["apart", "clue", "fleet"] as const)(
    "手を離した後の残りは、%s を使わないと解けないこと",
    (ruleId) => {
      const solved = solveByRules(
        freePlay.boardState,
        allRuleIds.filter((id) => id !== ruleId),
      );

      expect(isFleetPuzzleSolved(board, solved)).toBe(false);
    },
  );
});

describe("手順の間の操作", () => {
  test("手順に無いマスを押しても、盤面を変えないこと", () => {
    const progress = perform(firstStep, [press(17)]);

    expect(progress).toBe(firstStep);
  });

  test("違反が残る間は、直すマスだけを受け付けること", () => {
    const violated = perform(finishSteps(2), [press(17)]);
    const elsewhere = perform(violated, [press(22)]);
    const fixed = perform(violated, [press(17)]);

    expect(elsewhere).toBe(violated);
    expect(fixed.violated).toBe(false);
    expect(fixed.boardState[17]).toBe("water");
  });

  test("数字の手順では、ほかの数字を押しても進めないこと", () => {
    const progress = finishSteps(3);
    const pressed = perform(progress, [
      { type: "fill-line", line: { axis: "column", index: 0 } },
    ]);

    expect(pressed).toBe(progress);
  });

  test("船を置くマスを押しすぎて海にすると、船に戻す押し方を返すこと", () => {
    const { boardState } = perform(firstStep, [press(0), press(0)]);

    const correction = findFleetPuzzleTutorialCorrection(
      steps[0] ?? null,
      boardState,
    );

    expect(correction?.cellIndex).toBe(0);
  });
});

describe("describeViolation", () => {
  const cases = [
    ["一覧に無い長さの船", [3], "5マスの船は一覧にありません"],
    ["くっついた船", [6], "船がくっついています"],
    ["数字より多い船", [15], "上から4行目の船が\n数字より多くなっています"],
    ["一覧より多い船", [9, 20, 21], "3マスの船が\n一覧より多くなっています"],
  ] as const;

  test.each(cases)(
    "%s を、当たったルールで言い、解に無い船を直すマスとして示すこと",
    (_, cellIndices, expected) => {
      const progress = perform(freePlay, cellIndices.map(press));
      const message = fleetPuzzleTutorial.describeViolation(
        { step: null, earnedRuleIds: [] },
        progress.boardState,
      );

      expect(progress.violated).toBe(true);
      expect(message.headline).toBe(expected);
      expect(findFleetPuzzleTutorialFixCell(progress.boardState)).toBe(
        cellIndices.at(-1),
      );
    },
  );
});

describe("findFleetPuzzleTutorialHint", () => {
  test("示すマスは、上から順に置いていくと、そのとき伝えたルールで船に決まっていること", () => {
    const hints: number[] = [];
    let marks = freePlay.boardState;
    for (;;) {
      const hint = findFleetPuzzleTutorialHint(marks);
      if (hint === null) {
        break;
      }
      const solved = solveByRules(marks, allRuleIds);
      expect(solved[hint.cellIndex]).toBe("ship");
      hints.push(hint.cellIndex);
      marks = marks.with(hint.cellIndex, "ship");
    }

    expect(hints).toEqual([9, 20, 23, 11]);
    expect(isFleetPuzzleSolved(board, marks)).toBe(true);
  });

  test("違うマスに船があれば、先にそれを示すこと", () => {
    const hint = findFleetPuzzleTutorialHint(
      freePlay.boardState.with(21, "ship"),
    );

    expect(hint?.cellIndex).toBe(21);
  });
});

describe("getFleetPuzzleTutorialProgressRatio", () => {
  test("見つけた船のマスの割合を返すこと", () => {
    const ratio = getFleetPuzzleTutorialProgressRatio(freePlay.boardState);

    expect(ratio).toBeCloseTo(5 / 9);
  });
});
