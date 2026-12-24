import {
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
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
  findFleetPuzzleTutorialCuedLine,
  findFleetPuzzleTutorialFix,
  findFleetPuzzleTutorialHint,
  fleetPuzzleTutorial,
  fleetPuzzleTutorialBoard,
  getFleetPuzzleTutorialProgressRatio,
  showsFleetPuzzleTutorialMarkToggle,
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

function place(
  mark: FleetPuzzlePlacedMark,
  cellIndex: number,
): FleetPuzzleTutorialAction {
  return { type: "stroke", stroke: createFleetPuzzlePress(cellIndex, mark) };
}

function press(cellIndex: number): FleetPuzzleTutorialAction {
  return place("ship", cellIndex);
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
    return goal.lines.slice(0, 1).map((line) => ({ type: "fill-line", line }));
  }
  return goal.targetCellIndices.map((cellIndex) =>
    place(goal.targetMark, cellIndex),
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
      const [left = null, right = null, up = null, down = null] = (
        ["left", "right", "up", "down"] as const
      ).map((direction) =>
        getFleetPuzzleNeighborCell(size, cellIndex, direction),
      );
      function isClosed(side: number | null): boolean {
        return side === null || marks[side] === "water";
      }
      if (isClosed(up) || isClosed(down)) {
        decide(left, "ship");
        decide(right, "ship");
      } else if (isClosed(left) || isClosed(right)) {
        decide(up, "ship");
        decide(down, "ship");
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

/** 伝えたルールを何回当てはめると決まるか。決まらなければ `null`。 */
function countRoundsToDecide(
  start: FleetPuzzleMarks,
  ruleIds: readonly FleetPuzzleTutorialRuleId[],
  cellIndex: number,
): number | null {
  let marks = start;
  for (let round = 1; ; round += 1) {
    const decided = deduceOnce(marks, ruleIds);
    if (decided.has(cellIndex)) {
      return round;
    }
    if (decided.size === 0) {
      return null;
    }
    marks = marks.map((mark, index) => decided.get(index) ?? mark);
  }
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
    const solved = isFleetPuzzleSolved(board, goalMarks);

    expect(solved).toBe(true);
  });

  test("最初の盤面から、伝えるルールだけで答えが1つに決まること", () => {
    const solved = solveByRules(fleetPuzzleTutorial.start(), allRuleIds);
    const shipCells = solved.flatMap((mark, index) =>
      mark === "ship" ? [index] : [],
    );

    expect(shipCells).toEqual(solutionShipCells);
  });

  const ruleSteps = steps.flatMap((step, index) =>
    step.introducedRuleId !== null && step.goal.type === "decide-cells"
      ? [
          {
            index,
            stepNumber: index + 1,
            ruleId: step.introducedRuleId,
            goal: step.goal,
          },
        ]
      : [],
  );

  test("手順1の印は、見えている船の形から船に決まること", () => {
    const decided = deduceOnce(fleetPuzzleTutorial.start(), ["straight"]);

    expect(
      steps[0]?.goal.type === "decide-cells" &&
        steps[0].goal.targetCellIndices.map((cell) => decided.get(cell)),
    ).toEqual(["ship"]);
  });

  const operationSteps = [
    ["海を付ける", 1, "water"],
    ["「船」に戻す", 2, "ship"],
  ] as const;

  test.each(operationSteps)(
    "%s手順の目当ては、手順1で伝えたルールで決まること",
    (_, index, mark) => {
      const { goal } = steps[index] ?? {};
      const decided = deduceOnce(finishSteps(index).boardState, ["straight"]);

      expect(
        goal?.type === "decide-cells" &&
          goal.targetCellIndices.map((cell) => decided.get(cell)),
      ).toEqual([mark]);
    },
  );

  test.each(ruleSteps.slice(1))(
    "手順$stepNumber の目当ては、伝えた $ruleId を使うと決まり、伝える前のルールを何回当てはめても決まらないこと",
    ({ index, goal }) => {
      const { boardState, earnedRuleIds } = finishSteps(index);
      const [target = 0] = goal.targetCellIndices;

      const roundsBefore = countRoundsToDecide(
        boardState,
        earnedRuleIds.slice(0, -1),
        target,
      );
      const rounds = countRoundsToDecide(boardState, earnedRuleIds, target);
      const solved = solveByRules(boardState, earnedRuleIds);

      expect(roundsBefore).toBeNull();
      expect(rounds).not.toBeNull();
      expect(solved[target]).toBe(goal.targetMark);
    },
  );

  test("印の外れを選ぶか、「船」を選び直さずに押すと、その手順で伝えたルールだけに反すること", () => {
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
      { ruleId: "clue", violated: true, brokenRules: ["clue"] },
      { ruleId: "fleet", violated: true, brokenRules: ["fleet"] },
    ]);
  });

  test("離れ方を伝える手順は、前の手順で「船」を選んだまま始まること", () => {
    const goals = steps.map(({ goal }) => goal);
    const apartIndex = steps.findIndex(
      ({ introducedRuleId }) => introducedRuleId === "apart",
    );
    const previous = goals[apartIndex - 1];

    expect(goals[apartIndex]).toMatchObject({
      placeableMarks: ["ship", "water"],
    });
    expect(previous).toMatchObject({ placeableMarks: ["ship"] });
  });

  test("目当てどおりに進む途中の盤面は、どのルールにも反しないこと", () => {
    const actions = steps.flatMap(listStepActions);
    const violatedStepIndices = actions.flatMap((_, index) => {
      const progress = perform(firstStep, actions.slice(0, index + 1));
      return progress.violated ? [progress.stepIndex] : [];
    });

    expect(violatedStepIndices).toEqual([]);
  });

  test("手順をすべて終えると手を離し、残りは伝えたルールを当てはめるだけで解けること", () => {
    const solved = isFleetPuzzleSolved(
      board,
      solveByRules(freePlay.boardState, allRuleIds),
    );

    expect(freePlay.stepIndex).toBe(steps.length);
    expect(freePlay.phase).toBe("playing");
    expect(solved).toBe(true);
  });

  test.each(allRuleIds)(
    "手を離した後の残りは、%s を使わないと解けないこと",
    (ruleId) => {
      const solved = isFleetPuzzleSolved(
        board,
        solveByRules(
          freePlay.boardState,
          allRuleIds.filter((id) => id !== ruleId),
        ),
      );

      expect(solved).toBe(false);
    },
  );
});

describe("手順の間に操作した場合", () => {
  test("手順に無いマスを押しても、盤面を変えないこと", () => {
    const progress = perform(firstStep, [press(12)]);

    expect(progress).toBe(firstStep);
  });

  test("違反が残る間は、直すマスだけを受け付けること", () => {
    const violated = perform(finishSteps(4), [press(13)]);
    const elsewhere = perform(violated, [press(31)]);
    const fixed = perform(violated, [press(13)]);

    expect(elsewhere).toBe(violated);
    expect(fixed.violated).toBe(false);
    expect(fixed.boardState[13]).toBeNull();
  });

  test("船が残る違反は、海に替えても直せること", () => {
    const violated = perform(finishSteps(4), [press(13)]);
    const fixed = perform(violated, [place("water", 13)]);

    expect(fixed.violated).toBe(false);
    expect(fixed.boardState[13]).toBe("water");
  });

  test.each([
    ["船を置く手順では、海", 0, "water", 2],
    ["海を付ける手順では、船", 1, "ship", 9],
    ["船を選ばせる手順では、海", 4, "water", 13],
  ] as const)("%sを置けないこと", (_, count, mark, cellIndex) => {
    const before = finishSteps(count);

    const next = perform(before, [place(mark, cellIndex)]);

    expect(next).toBe(before);
  });

  test("船か海かを選ばせる手順では、船を置いてから海に替えられること", () => {
    const placed = perform(finishSteps(3), [press(7)]);
    const replaced = perform(placed, [place("water", 7)]);

    expect(placed.violated).toBe(true);
    expect(replaced.stepIndex).toBe(4);
  });

  test("船を選ばせる手順では、なぞって2マス以上をまとめて置けないこと", () => {
    const beforeTrace = finishSteps(4);
    const traced = perform(beforeTrace, [
      {
        type: "stroke",
        stroke: {
          mark: "ship",
          cellIndices: [13, 19, 25, 31],
          firstNeighborIndex: 19,
        },
      },
    ]);

    expect(traced).toBe(beforeTrace);
  });

  test.each([
    ["まっすぐ正解した", [31]],
    ["1つ外してから正解した", [13, 13, 31]],
    ["2つとも外してから正解した", [13, 13, 25, 25, 31]],
  ] as const)("%s 後も、数字を押す手順の印を押すと次へ進むこと", (_, cells) => {
    const progress = perform(finishSteps(4), cells.map(press));

    const line = findFleetPuzzleTutorialCuedLine(
      steps[5] ?? null,
      progress.boardState,
    );
    const next = perform(
      progress,
      line === null ? [] : [{ type: "fill-line", line }],
    );

    expect(progress.stepIndex).toBe(5);
    expect(next.stepIndex).toBe(6);
  });

  const zeroRow: FleetPuzzleTutorialAction = {
    type: "fill-line",
    line: { axis: "row", index: 2 },
  };
  const shortColumn: FleetPuzzleTutorialAction = {
    type: "fill-line",
    line: { axis: "column", index: 0 },
  };

  test("数字を押す操作を伝える前は、数字を押しても海にならないこと", () => {
    const progress = finishSteps(4);

    const next = perform(progress, [zeroRow]);

    expect(next).toBe(progress);
  });

  test("数字を押す手順は、数字の合ったどの行・列を押しても終わること", () => {
    const progress = perform(finishSteps(5), [zeroRow]);

    expect(progress.stepIndex).toBe(6);
    expect(progress.boardState.slice(12, 18)).toEqual(Array(6).fill("water"));
  });

  test("数字を押す手順で、まだ合っていない数字を押しても進まないこと", () => {
    const progress = finishSteps(5);

    const next = perform(progress, [shortColumn]);

    expect(next).toBe(progress);
  });

  test("数字を押す操作を伝えた後の手順でも、数字の合った行を海にできること", () => {
    const progress = perform(finishSteps(6), [zeroRow]);

    expect(progress.stepIndex).toBe(6);
    expect(progress.boardState.slice(12, 18)).toEqual(Array(6).fill("water"));
  });
});

function placeAllRemaining(progress: Progress): Progress {
  return perform(progress, [6, 18, 20, 22, 23, 33, 35].map(press));
}

test("最後の船を置くと、すぐ完成になること", () => {
  const { phase } = placeAllRemaining(freePlay);

  expect(phase).toBe("solved");
});

describe("showsFleetPuzzleTutorialMarkToggle", () => {
  test("海を付ける手順から見せること", () => {
    const shown = steps.map((_, index) =>
      showsFleetPuzzleTutorialMarkToggle(index),
    );

    expect(shown).toEqual([false, true, true, true, true, true, true]);
  });
});

describe("findFleetPuzzleTutorialFix", () => {
  const cases = [
    ["一覧に無い長さの船", [5], "4マスの船は一覧にありません", 5],
    ["くっついた船", [10], "船がくっついています", 10],
    [
      "数字より多い船",
      [27],
      "上から5行目の船のマスが\n数字より多くなっています",
      27,
    ],
    ["2つの違反があるとき", [5, 25], "4マスの船は一覧にありません", 5],
  ] as const;

  test.each(cases)(
    "%s は、一言の言う違反の、解に無い船を直すマスにすること",
    (_, cellIndices, headline, cellIndex) => {
      const progress = perform(freePlay, cellIndices.map(press));

      const fix = findFleetPuzzleTutorialFix(progress.boardState);

      expect(progress.violated).toBe(true);
      expect(fix).toEqual({
        cellIndex,
        mark: null,
        message: { headline, detail: "このマスを押すと船が消えます" },
      });
      expect(
        fleetPuzzleTutorial.describeViolation(
          { step: null, earnedRuleIds: [] },
          progress.boardState,
        ),
      ).toEqual(fix?.message);
    },
  );

  test("離れた所の置き違いが数字を埋めたせいで一覧より多いときは、その船を直すマスにすること", () => {
    const allShips = fleetPuzzleTutorial.goal();
    const placed = [2, 3, 5, 22, 31, 33, 35];
    const marks = allShips.map((mark, index) =>
      mark === "ship" && board.givens[index] === null ? null : mark,
    );

    const fix = findFleetPuzzleTutorialFix(
      marks.map((mark, index) => (placed.includes(index) ? "ship" : mark)),
    );

    expect(fix).toEqual({
      cellIndex: 5,
      mark: null,
      message: {
        headline: "1マスの船が\n一覧より多くなっています",
        detail: "このマスを押すと船が消えます",
      },
    });
  });

  test("船のマスを海にしたせいで一覧より多いときは、その海を船に戻す所として示すこと", () => {
    const allShips = placeAllRemaining(freePlay).boardState;
    const marks = allShips.map((mark, index) =>
      [6, 22].includes(index) ? "water" : mark,
    );

    const fix = findFleetPuzzleTutorialFix(marks);

    expect(fix).toEqual({
      cellIndex: 6,
      mark: "ship",
      message: {
        headline: "1マスの船が\n一覧より多くなっています",
        detail: "「船」を選んでこのマスを押すと船になります",
      },
    });
  });
});

describe("findFleetPuzzleTutorialHint", () => {
  test("示すマスは、上から順に置いていくと、伝えたルールで船に決まっていること", () => {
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
    const solved = isFleetPuzzleSolved(board, marks);

    expect(hints).toEqual([18, 20, 6, 22, 23, 33, 35]);
    expect(solved).toBe(true);
  });

  test("違うマスに船があれば、先にそれを示すこと", () => {
    const hint = findFleetPuzzleTutorialHint(
      freePlay.boardState.with(32, "ship"),
    );

    expect(hint?.cellIndex).toBe(32);
  });

  test("手を引く間に置いた船を海にしていれば、残りの手がかりより先に示すこと", () => {
    const hint = findFleetPuzzleTutorialHint(
      freePlay.boardState.with(2, "water"),
    );

    expect(hint?.cellIndex).toBe(2);
    expect(hint?.message.detail).toBe(
      "「船」を選んでこのマスを押すと船になります",
    );
  });
});

describe("getFleetPuzzleTutorialProgressRatio", () => {
  test("見つけた船のマスの割合を返すこと", () => {
    const ratio = getFleetPuzzleTutorialProgressRatio(freePlay.boardState);

    expect(ratio).toBeCloseTo(6 / 13);
  });
});
