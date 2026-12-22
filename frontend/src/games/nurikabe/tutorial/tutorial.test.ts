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

function tap(cellIndex: number): NurikabeTutorialAction[] {
  return [
    { type: "start", cellIndex, direction: "forward", operatedAt: 0 },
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

function press(step: NurikabeTutorialStep): number[] {
  return step.targetCell === "sea"
    ? [...step.targets]
    : step.targets.flatMap((cell) => [cell, cell]);
}

function finishSteps(count: number): Progress {
  return tapAll(
    finishTutorialIntro(startTutorial(nurikabeTutorial)),
    steps.slice(0, count).flatMap(press),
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
    const { cellIndex } = hint;
    progress = tapAll(
      progress,
      solution.cells[cellIndex] === "sea"
        ? [cellIndex]
        : [cellIndex, cellIndex],
    );
  }
}

describe("nurikabeTutorial", () => {
  test("ゴールの盤面は、島の印を付けずに解き終えた盤面であること", () => {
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

    test.each([
      [5, "undersizedIslandCells"],
      [6, "seaBlockCorners"],
    ] as const)(
      "島の印を付ける手順%iのマスは、1回押しただけの海では、伝えたルールの違反 %s だけになること",
      (stepNumber, violatedKind) => {
        const { targets } = getStep(stepNumber - 1);
        const violations = findNurikabeRuleViolations(
          clueGrid,
          withCells(getBoard(finishSteps(stepNumber - 1)), targets, "sea"),
        );

        const violatedKinds = Object.entries(violations).flatMap(
          ([kind, cells]) => (cells.length > 0 ? [kind] : []),
        );

        expect(violatedKinds).toEqual([violatedKind]);
      },
    );

    test.each(numberedSteps.filter(([, { marked }]) => !marked))(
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

    // 2つの島の間のマスは、ほかの読みでも海と決まるので含めない。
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

    test("最初の手順では、このマスをタップすると、次の手順へ進むこと", () => {
      const progress = tapAll(finishSteps(0), [cellAt(5, 2)]);

      expect(progress.stepIndex).toBe(1);
      expect(progress.boardState.lastMove).toEqual({
        cellIndex: cellAt(5, 2),
        fitsStep: true,
      });
    });

    test.each([
      ["手順に無い空白のマスをタップする", tap(cellAt(5, 5))],
      ["塗り終えた海をタップする", tap(cellAt(5, 2))],
      [
        "塗るマスを逆の順で変える",
        [
          {
            type: "start",
            cellIndex: cellAt(4, 1),
            direction: "backward",
            operatedAt: 0,
          },
        ],
      ],
    ] as const)("%s操作では、進行を変えないこと", (_, actions) => {
      const after = performAll(afterFirstStep, actions);

      expect(after).toBe(afterFirstStep);
    });

    test("なぞって塗るマスの外へ出ても、塗るマスだけを海にすること", () => {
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

  describe("島の印を付ける手順で1回だけ押した場合", () => {
    const pressedOnce = tapAll(finishSteps(5), [cellAt(6, 3)]);

    test("手順を進めず、何に当たったかと直し方と、次からの押し方を返すこと", () => {
      const message = describeCurrentViolation(pressedOnce);

      expect(pressedOnce.stepIndex).toBe(5);
      expect(pressedOnce.violated).toBe(true);
      expect(message).toEqual({
        headline: "海が2×2の四角になっています",
        detail:
          "もう1回タップすると島の印の点が付きます\n次からは続けて2回タップします",
      });
    });

    test("もう一度押して島の印にすると、手順を進めること", () => {
      const progress = tapAll(pressedOnce, [cellAt(6, 3)]);

      expect(progress.stepIndex).toBe(6);
      expect(progress.violated).toBe(false);
    });
  });

  describe("手を離した後の手", () => {
    const freePlay = finishSteps(steps.length);

    test.each([
      [
        "海が2×2の四角になる",
        [cellAt(1, 2), cellAt(2, 1)],
        "海が2×2の四角になっています",
      ],
      [
        "島の印でつないで1つの島に数字が2つ入る",
        [cellAt(6, 4), cellAt(6, 4), cellAt(6, 5), cellAt(6, 5)],
        "1つの島に数字が\n2つ以上入っています",
      ],
      [
        "島の印が数字より多い",
        [cellAt(6, 4), cellAt(6, 4), cellAt(5, 5), cellAt(5, 5)],
        "3の島のマスが多すぎます",
      ],
      [
        "海で囲んだ島が数字より小さい",
        [cellAt(2, 1), cellAt(3, 2)],
        "2の島のマスが足りません",
      ],
      [
        "足りない島が2つある盤面で、後から右上の3の島を小さくする",
        [cellAt(2, 1), cellAt(3, 2), cellAt(1, 3), cellAt(1, 5), cellAt(2, 4)],
        "3の島のマスが足りません",
      ],
      [
        "島の印で海を囲む",
        [cellAt(1, 2), cellAt(1, 2), cellAt(2, 1), cellAt(2, 1)],
        "海が島にふさがれて\n切れています",
      ],
      [
        "島の印が数字から離れる",
        [cellAt(1, 5), cellAt(2, 6), cellAt(1, 6), cellAt(1, 6)],
        "数字の無い島ができています",
      ],
    ] as const)(
      "%sと、そのことを今の盤面から言うこと",
      (_, cells, headline) => {
        const progress = tapAll(freePlay, cells);

        const message = describeCurrentViolation(progress);

        expect(progress.violated).toBe(true);
        expect(message.headline).toBe(headline);
      },
    );

    test("残りの海をすべて塗ると、解き終えること", () => {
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
  const settled = finishSteps(5);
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

  test("届かないマスを探させる手順では、押したマスに届く島の数字を添えること", () => {
    const step = getStep(6);

    const message = describeNurikabeTutorialMiss(
      step,
      finishSteps(6).boardState,
      cellAt(2, 1),
    );

    expect(message).toEqual({
      headline: step.missMessage?.headline,
      detail: "今タップしたマスには\n2の島を伸ばすと届きます",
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
      reasonCellIndices: [cellAt(6, 6)],
      message: readingMessages.size,
    });
  });

  describe("塗るマスが見えている盤面だけでは決まらない場合", () => {
    const { boardState } = tapAll(freePlay, [
      cellAt(5, 6),
      cellAt(6, 5),
      cellAt(3, 2),
    ]);

    test("島に残ると決まるマスを返すこと", () => {
      const hint = findNurikabeTutorialHint(boardState);

      expect(hint).toMatchObject({
        cellIndex: cellAt(2, 1),
        message: readingMessages.growth,
      });
    });
  });

  test.each([
    [
      "海に塗った島のマス",
      [cellAt(2, 1)],
      "このマスは島に残します",
      "このマスをタップすると\n海が消えて島の印の点が付きます",
    ],
    [
      "島の印を付けた海のマス",
      [cellAt(2, 4), cellAt(2, 4)],
      "このマスは海に塗ります",
      "1回タップすると空白に戻り\nもう1回タップすると海になります",
    ],
  ] as const)(
    "%sがあると、先にそのマスの直し方を返すこと",
    (_, cells, headline, detail) => {
      const { boardState } = tapAll(freePlay, cells);

      const hint = findNurikabeTutorialHint(boardState);

      expect(hint).toEqual({
        cellIndex: cells[0],
        reasonCellIndices: [],
        message: { headline, detail },
      });
    },
  );
});
