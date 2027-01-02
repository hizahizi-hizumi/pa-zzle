import type {
  NurikabeBoard,
  NurikabeCell,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  hasNurikabeRuleViolation,
  isNurikabeSolved,
} from "@/games/nurikabe/puzzle/rules";
import {
  _private,
  describeNurikabeTutorialMiss,
  findNurikabeTutorialHint,
  findNurikabeTutorialNextTarget,
  findNurikabeTutorialViolationFixCell,
  getNurikabeTutorialProgressRatio,
  type NurikabeTutorialAction,
  type NurikabeTutorialBoardState,
  type NurikabeTutorialRuleId,
  type NurikabeTutorialStep,
  nurikabeTutorial,
  showsNurikabeTutorialIslandInput,
} from "@/games/nurikabe/tutorial/tutorial";
import {
  deduceNurikabeTutorialCells,
  type NurikabeTutorialReading,
} from "@/games/nurikabe/tutorial/tutorial-deductions";
import {
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NurikabeTutorialRuleId,
  NurikabeTutorialBoardState
>;

const { clueGrid, solution, readingMessages } = _private;
const { steps } = nurikabeTutorial;

/** 手順ごとの、塗るマスか印を付けるマスを決める読み。操作を教える最初の手順は、決め手を伝えない。 */
const readingsByStep: readonly (readonly NurikabeTutorialReading[])[] = [
  [],
  ["size"],
  ["connected"],
  ["between"],
  ["growth"],
  ["between"],
  ["block"],
  ["reach"],
];

const taughtReadings = readingsByStep.flat();

function cellAt(row: number, column: number): number {
  return (row - 1) * clueGrid.width + (column - 1);
}

function getStep(index: number): NurikabeTutorialStep {
  const step = steps[index];
  if (step === undefined) {
    throw new RangeError(`手順がありません: ${index}`);
  }
  return step;
}

function getBoard({ boardState }: Progress): NurikabeBoard {
  return boardState.session.puzzleState;
}

function withCells(
  board: NurikabeBoard,
  cellIndices: readonly number[],
  cell: NurikabeCell,
): NurikabeBoard {
  return {
    ...board,
    cells: board.cells.map((current, cellIndex) =>
      cellIndices.includes(cellIndex) ? cell : current,
    ),
  };
}

const toggle: NurikabeTutorialAction = { type: "toggle-island-input" };

function tap(cellIndex: number): NurikabeTutorialAction[] {
  return [
    { type: "start", cellIndex, button: "primary", operatedAt: 0 },
    { type: "end", operatedAt: 0 },
  ];
}

function performAll(
  progress: Progress,
  actions: readonly NurikabeTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(nurikabeTutorial, current, action),
    progress,
  );
}

function tapAll(progress: Progress, cellIndices: readonly number[]): Progress {
  return performAll(progress, cellIndices.flatMap(tap));
}

/** 要るときだけ切り替えを押してから、マスを順に押す。 */
function decide(
  progress: Progress,
  cellIndices: readonly number[],
  cell: Exclude<NurikabeCell, "blank">,
): Progress {
  const ready =
    progress.boardState.inputMode === cell
      ? progress
      : performAll(progress, [toggle]);
  return tapAll(ready, cellIndices);
}

function finishSteps(count: number): Progress {
  return steps
    .slice(0, count)
    .reduce(
      (progress, { targets, targetCell }) =>
        decide(progress, targets, targetCell),
      finishTutorialIntro(startTutorial(nurikabeTutorial)),
    );
}

function listSubsets(cells: readonly number[]): number[][] {
  return cells.reduce<number[][]>(
    (subsets, cell) =>
      subsets.concat(subsets.map((subset) => [...subset, cell])),
    [[]],
  );
}

function listTaughtDeductions(
  board: NurikabeBoard,
  readings: readonly NurikabeTutorialReading[] = taughtReadings,
) {
  return deduceNurikabeTutorialCells(clueGrid, board).filter(({ reading }) =>
    readings.includes(reading),
  );
}

/** 見えている盤面から決まるマスを1つずつ書き込み、決まるマスが無くなった盤面を返す。 */
function solveByReadings(
  start: NurikabeBoard,
  readings: readonly NurikabeTutorialReading[],
): NurikabeBoard {
  let board = start;
  for (;;) {
    const [deduction] = listTaughtDeductions(board, readings);
    if (deduction === undefined || isNurikabeSolved(clueGrid, board)) {
      return board;
    }
    board = withCells(board, [deduction.cellIndex], deduction.cell);
  }
}

function describeCurrentViolation(progress: Progress) {
  return nurikabeTutorial.describeViolation(
    getTutorialSituation(nurikabeTutorial, progress),
    progress.boardState,
  );
}

/** ヒントが指すマスを答えのとおりに決めることを、解き終えるまで繰り返す。 */
function listHintMessages(start: Progress): TutorialMessage[] {
  const messages: TutorialMessage[] = [];
  let progress = start;
  for (;;) {
    const hint = findNurikabeTutorialHint(progress.boardState);
    if (hint === null || progress.phase !== "playing") {
      return messages;
    }
    messages.push(hint.message);
    const { cellIndex, requiredInputMode } = hint;
    progress = decide(progress, [cellIndex], requiredInputMode ?? "sea");
  }
}

describe("nurikabeTutorial", () => {
  test("ゴールの盤面は、庭の印を付けずに解き終えた盤面であること", () => {
    const { puzzleState } = nurikabeTutorial.goal().session;

    const solved = isNurikabeSolved(clueGrid, puzzleState);
    const islandMarkCount = puzzleState.cells.filter(
      (cell, cellIndex) =>
        cell === "island" && clueGrid.clues[cellIndex] === null,
    ).length;

    expect(solved).toBe(true);
    expect(islandMarkCount).toBe(0);
  });

  test("覚えたルールの振り返りは、手順で伝える順に並べること", () => {
    const introduced = steps.flatMap(({ introducedRuleId }) =>
      introducedRuleId === null ? [] : [introducedRuleId],
    );

    expect(nurikabeTutorial.rules.map(({ id }) => id)).toEqual(introduced);
  });

  describe("手順で決めさせるマス", () => {
    const numberedSteps = steps.map(
      (step, index) => [index + 1, step] as const,
    );

    test.each(numberedSteps)(
      "手順%iのマスは、答えと同じであること",
      (_, { targets, targetCell }) => {
        const cells = targets.map((cell) => solution.cells[cell]);

        expect(new Set(cells)).toEqual(new Set([targetCell]));
      },
    );

    test.each(
      numberedSteps.filter(([, { targetCell }]) => targetCell === "sea"),
    )(
      "手順%iのマスを塗る途中のどの盤面も、ルールに反しないこと",
      (stepNumber, { targets }) => {
        const before = getBoard(finishSteps(stepNumber - 1));

        const violating = listSubsets(targets).filter((cells) =>
          hasNurikabeRuleViolation(
            findNurikabeRuleViolations(
              clueGrid,
              withCells(before, cells, "sea"),
            ),
          ),
        );

        expect(violating).toEqual([]);
      },
    );

    test.each(numberedSteps.slice(1))(
      "手順%iのマスは、画面に見えている盤面から、その手順で伝える読みだけで決まること",
      (stepNumber, { targets, targetCell }) => {
        const board = getBoard(finishSteps(stepNumber - 1));

        const deduced = listTaughtDeductions(
          board,
          readingsByStep[stepNumber - 1],
        ).map(({ cellIndex, cell }) => [cellIndex, cell]);

        expect(deduced).toEqual(
          expect.arrayContaining(targets.map((cell) => [cell, targetCell])),
        );
      },
    );

    describe("壁か庭の印かを選ばせる手順の場合", () => {
      const stepIndex = steps.findIndex(
        ({ guidance }) => guidance === "choosing",
      );
      const before = finishSteps(stepIndex);
      const { targets } = getStep(stepIndex);

      test("考えずに押した壁では、伝えたルールだけに反すること", () => {
        const progress = tapAll(before, targets);
        const violatedKinds = Object.entries(
          findNurikabeRuleViolations(clueGrid, getBoard(progress)),
        ).flatMap(([kind, cells]) => (cells.length > 0 ? [kind] : []));

        expect(before.boardState.inputMode).toBe("sea");
        expect(violatedKinds).toEqual(["seaBlockCorners"]);
      });
    });

    test.each(
      numberedSteps.filter(([, { guidance }]) => guidance === "searching"),
    )(
      "決めるマスを探させる手順%iでは、覆いから抜いた空白のマスを、決めるマスより多く見せて選ばせること",
      (stepNumber, { spotlitCells, targets }) => {
        const board = getBoard(finishSteps(stepNumber - 1));

        const blankCount = spotlitCells.filter(
          (cell) => board.cells[cell] === "blank",
        ).length;

        expect(blankCount).toBeGreaterThan(targets.length);
      },
    );
  });

  describe("手を離した後の残り", () => {
    const freeBoard = getBoard(finishSteps(steps.length));

    test("伝えた読みを見えている盤面に当てるだけで解き切れること", () => {
      const solved = isNurikabeSolved(
        clueGrid,
        solveByReadings(freeBoard, taughtReadings),
      );

      expect(solved).toBe(true);
    });

    // 2つの庭の間のマスは、ほかの読みでも壁と決まるので含めない。
    test.each(["size", "connected", "growth", "block", "reach"] as const)(
      "%s の読みを使わないと解き切れないこと",
      (reading) => {
        const solved = isNurikabeSolved(
          clueGrid,
          solveByReadings(
            freeBoard,
            taughtReadings.filter((taught) => taught !== reading),
          ),
        );

        expect(solved).toBe(false);
      },
    );

    test("ヒントに従って解くと、伝えた読みのすべてを決め手として見せること", () => {
      const shown = listHintMessages(finishSteps(steps.length));

      expect(new Set(shown)).toEqual(new Set(Object.values(readingMessages)));
    });
  });

  describe("手順の途中の手", () => {
    const afterFirstStep = finishSteps(1);

    test("最初の手順では、このマスを押すと、次の手順へ進むこと", () => {
      const progress = tapAll(finishSteps(0), [cellAt(5, 2)]);

      expect(progress.stepIndex).toBe(1);
      expect(progress.boardState.lastMove).toEqual({
        cellIndex: cellAt(5, 2),
        fitsStep: true,
      });
    });

    test.each([
      ["手順に無い空白のマスを押す", tap(cellAt(5, 5))],
      ["塗り終えた壁を押す", tap(cellAt(5, 2))],
      [
        "塗るマスを右クリックする",
        [
          {
            type: "start",
            cellIndex: cellAt(4, 1),
            button: "secondary",
            operatedAt: 0,
          },
        ],
      ],
    ] as const)("%s操作では、進行を変えないこと", (_, actions) => {
      const after = performAll(afterFirstStep, actions);

      expect(after).toBe(afterFirstStep);
    });

    test("なぞって塗るマスの外へ出ても、塗るマスだけを壁にすること", () => {
      const progress = performAll(finishSteps(2), [
        ...tap(cellAt(4, 2)).slice(0, 1),
        { type: "extend", cellIndex: cellAt(3, 2), operatedAt: 0 },
        { type: "extend", cellIndex: cellAt(6, 2), operatedAt: 0 },
      ]);

      const { cells } = getBoard(progress);

      expect(
        [cellAt(4, 2), cellAt(3, 2), cellAt(6, 2)].map((cell) => cells[cell]),
      ).toEqual(["sea", "blank", "sea"]);
    });

    test("手順を終えたなぞりを続けても、次の手順のマスを塗らないこと", () => {
      const progress = performAll(finishSteps(0), [
        ...tap(cellAt(5, 2)).slice(0, 1),
        { type: "extend", cellIndex: cellAt(4, 1), operatedAt: 0 },
      ]);

      expect(getBoard(progress).cells[cellAt(4, 1)]).toBe("blank");
    });
  });

  describe("切り替えを覚えさせる手順の場合", () => {
    const beforeMark = finishSteps(4);
    const afterMark = finishSteps(5);

    test.each([
      ["オフのまま、庭の印を付けるマスを押す", beforeMark, cellAt(3, 3)],
      ["オンのまま、壁を塗るマスを押す", afterMark, cellAt(3, 2)],
    ])("%s操作では、進行を変えないこと", (_, before, cellIndex) => {
      const after = tapAll(before, [cellIndex]);

      expect(after).toBe(before);
    });

    test("オフのまま、庭の印を付けるマスを右クリックしても、進行を変えないこと", () => {
      const after = performAll(beforeMark, [
        {
          type: "start",
          cellIndex: cellAt(3, 3),
          button: "secondary",
          operatedAt: 0,
        },
        { type: "end", operatedAt: 0 },
      ]);

      expect(after).toBe(beforeMark);
    });

    test("オンにして押すと、庭の印を付けて次の手順へ進み、オンのままにすること", () => {
      const progress = performAll(beforeMark, [toggle, ...tap(cellAt(3, 3))]);

      expect(getBoard(progress).cells[cellAt(3, 3)]).toBe("island");
      expect(progress.stepIndex).toBe(5);
      expect(progress.boardState.inputMode).toBe("island");
    });

    test("オフに戻して押すと、壁を塗って次の手順へ進むこと", () => {
      const progress = performAll(afterMark, [toggle, ...tap(cellAt(3, 2))]);

      expect(getBoard(progress).cells[cellAt(3, 2)]).toBe("sea");
      expect(progress.stepIndex).toBe(6);
    });
  });

  describe("選ばせる手順で壁を塗った場合", () => {
    const painted = tapAll(finishSteps(6), [cellAt(6, 3)]);

    test("手順を進めず、何に当たったかと直し方を返すこと", () => {
      const message = describeCurrentViolation(painted);

      expect(painted.stepIndex).toBe(6);
      expect(painted.violated).toBe(true);
      expect(message).toEqual({
        headline: "壁が2×2の四角になっています",
        detail: "このマスを押すと\n壁が消えます",
      });
    });

    test("もう一度押すと、同じ手順のまま、違反の無い空白に戻すこと", () => {
      const progress = tapAll(painted, [cellAt(6, 3)]);

      expect(getBoard(progress).cells[cellAt(6, 3)]).toBe("blank");
      expect(progress.stepIndex).toBe(6);
      expect(progress.violated).toBe(false);
    });

    test("壁のまま切り替えをオンにすると、違反を残し、押すと庭の印に変わると伝えること", () => {
      const progress = performAll(painted, [toggle]);
      const message = describeCurrentViolation(progress);

      expect(progress.violated).toBe(true);
      expect(message.detail).toBe("このマスを押すと\n壁が庭の印に変わります");
    });

    test("切り替えをオンにして押すと、庭の印にして手順を進めること", () => {
      const progress = decide(painted, [cellAt(6, 3)], "island");

      expect(progress.stepIndex).toBe(7);
      expect(progress.violated).toBe(false);
    });
  });

  describe("手を離した後の手", () => {
    const freePlay = finishSteps(steps.length);

    test.each([
      [
        "壁が2×2の四角になる",
        decide(freePlay, [cellAt(1, 2), cellAt(2, 1)], "sea"),
        "壁が2×2の四角になっています",
      ],
      [
        "庭の印でつないで1つの庭に数字が2つ入る",
        decide(freePlay, [cellAt(6, 4), cellAt(6, 5)], "island"),
        "1つの庭に数字が\n2つ以上入っています",
      ],
      [
        "庭の印が数字より多い",
        decide(freePlay, [cellAt(6, 4), cellAt(5, 5)], "island"),
        "3の庭のマスが多すぎます",
      ],
      [
        "壁で囲んだ庭が数字より小さい",
        decide(freePlay, [cellAt(2, 1)], "sea"),
        "2の庭のマスが足りません",
      ],
      [
        "足りない庭が2つある盤面で、後から右上の3の庭を小さくする",
        decide(
          freePlay,
          [cellAt(2, 1), cellAt(1, 3), cellAt(1, 5), cellAt(2, 4)],
          "sea",
        ),
        "3の庭のマスが足りません",
      ],
      [
        "庭の印で壁を囲む",
        decide(freePlay, [cellAt(1, 2), cellAt(2, 1), cellAt(2, 3)], "island"),
        "壁が庭にふさがれて\n切れています",
      ],
      [
        "庭の印が数字から離れる",
        decide(
          decide(freePlay, [cellAt(1, 5), cellAt(2, 6)], "sea"),
          [cellAt(1, 6)],
          "island",
        ),
        "数字の無い庭ができています",
      ],
    ])("%sと、そのことを今の盤面から言うこと", (_, progress, headline) => {
      const message = describeCurrentViolation(progress);

      expect(progress.violated).toBe(true);
      expect(message.headline).toBe(headline);
    });

    test("残りの壁をすべて塗ると、解き終えること", () => {
      const rest = solution.cells.flatMap((cell, cellIndex) =>
        cell === "sea" && getBoard(freePlay).cells[cellIndex] === "blank"
          ? [cellIndex]
          : [],
      );

      const progress = tapAll(freePlay, rest);

      expect(progress.phase).toBe("solved");
      expect(getNurikabeTutorialProgressRatio(progress.boardState)).toBe(1);
    });
  });
});

describe("findNurikabeTutorialViolationFixCell", () => {
  const settled = finishSteps(6);
  const violated = tapAll(settled, [cellAt(6, 3)]);

  test("ルールに合わなくなった手のマスを返すこと", () => {
    const fixCell = findNurikabeTutorialViolationFixCell(violated.boardState);

    expect(fixCell).toBe(cellAt(6, 3));
  });

  test("ルールに反していない盤面では、直す所を返さないこと", () => {
    const fixCell = findNurikabeTutorialViolationFixCell(settled.boardState);

    expect(fixCell).toBeNull();
  });
});

describe("describeNurikabeTutorialMiss", () => {
  test("最初の手順では、その手順の一言をもう一度返すこと", () => {
    const step = getStep(0);

    const message = describeNurikabeTutorialMiss(
      step,
      finishSteps(0).boardState,
      cellAt(5, 1),
    );

    expect(message).toBe(step.message);
  });

  test("届かないマスを探させる手順では、押したマスに届く庭の数字を添えること", () => {
    const step = getStep(7);

    const message = describeNurikabeTutorialMiss(
      step,
      { ...finishSteps(7).boardState, inputMode: "sea" },
      cellAt(2, 1),
    );

    expect(message).toEqual({
      headline: step.missMessage?.headline,
      detail: "今押したマスには\n2の庭を広げると届きます",
    });
  });

  test("ボタンがオンのまま壁を塗る手順のマスを押すと、オフに戻すことを言うこと", () => {
    const message = describeNurikabeTutorialMiss(
      getStep(7),
      { ...finishSteps(7).boardState, inputMode: "island" },
      cellAt(2, 2),
    );

    expect(message).toEqual({
      headline: "壁を塗るときは\nボタンをオフに戻します",
      detail: null,
    });
  });
});

describe("findNurikabeTutorialNextTarget", () => {
  const { boardState } = tapAll(finishSteps(1), [cellAt(4, 1)]);

  test("手順のマスのうち、まだ塗っていない最初のマスを返すこと", () => {
    const target = findNurikabeTutorialNextTarget(getStep(1), boardState);

    expect(target).toBe(cellAt(6, 1));
  });
});

describe("findNurikabeTutorialHint", () => {
  const freePlay = finishSteps(steps.length);

  test("見えている盤面だけで決まるマスを、決め手とその読みの一言と一緒に返すこと", () => {
    const hint = findNurikabeTutorialHint(freePlay.boardState);

    expect(hint).toEqual({
      cellIndex: cellAt(5, 6),
      requiredInputMode: "sea",
      reasonCellIndices: [cellAt(6, 6)],
      message: readingMessages.size,
    });
  });

  describe("塗るマスが見えている盤面だけでは決まらない場合", () => {
    const { boardState } = decide(
      freePlay,
      [cellAt(5, 6), cellAt(6, 5)],
      "sea",
    );

    test("庭として残ると決まるマスを、庭の印を付ける切り替えと一緒に返すこと", () => {
      const hint = findNurikabeTutorialHint(boardState);

      expect(hint).toMatchObject({
        cellIndex: cellAt(2, 1),
        requiredInputMode: "island",
        message: readingMessages.growth,
      });
    });
  });

  test.each([
    [
      "壁を塗った庭のマス",
      decide(freePlay, [cellAt(2, 1)], "sea"),
      cellAt(2, 1),
      "このマスは庭として残します",
      "このマスを押すと\n壁が消えます",
    ],
    [
      "庭の印を付けた壁のマス",
      decide(freePlay, [cellAt(2, 4)], "island"),
      cellAt(2, 4),
      "このマスには壁を塗ります",
      "このマスを押すと\n庭の印が消えます",
    ],
  ])(
    "%sがあると、先にそのマスの直し方を返すこと",
    (_, { boardState }, cellIndex, headline, detail) => {
      const hint = findNurikabeTutorialHint(boardState);

      expect(hint).toEqual({
        cellIndex,
        requiredInputMode: null,
        reasonCellIndices: [],
        message: { headline, detail },
      });
    },
  );
});

describe("showsNurikabeTutorialIslandInput", () => {
  test("庭の印を付ける最初の手順から先でだけ、切り替えを見せること", () => {
    const shown = [...steps.keys(), steps.length].map(
      showsNurikabeTutorialIslandInput,
    );

    expect(shown).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
    ]);
  });
});
