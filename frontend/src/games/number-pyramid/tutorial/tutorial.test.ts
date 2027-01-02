import {
  listNumberPyramidSums,
  NUMBER_PYRAMID_BASE_VALUES,
  type NumberPyramidCell,
} from "@/games/number-pyramid/puzzle/board";
import {
  fillNumberPyramidSums,
  isNumberPyramidSolved,
} from "@/games/number-pyramid/puzzle/rules";
import {
  getNumberPyramidSessionBoard,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  describeNumberPyramidTutorialStep,
  findNumberPyramidTutorialFixCell,
  findNumberPyramidTutorialHint,
  getNumberPyramidTutorialCuedDigit,
  getNumberPyramidTutorialProgressRatio,
  type NumberPyramidTutorialAction,
  type NumberPyramidTutorialRuleId,
  numberPyramidTutorial,
} from "@/games/number-pyramid/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NumberPyramidTutorialRuleId,
  NumberPyramidSession
>;

type Entry = readonly [cellIndex: number, value: number];

const { steps, freePlay } = numberPyramidTutorial;
const [operationStep, sumStep, readingStep] = steps;
const goalCells = getNumberPyramidSessionBoard(
  numberPyramidTutorial.goal(),
).cells;
const { clues } = numberPyramidTutorial.start().problem;
const { baseSize } = clues;
const sums = listNumberPyramidSums(baseSize);

function enter(progress: Progress, entries: readonly Entry[]): Progress {
  const actions = entries.flatMap(
    ([cellIndex, value]): NumberPyramidTutorialAction[] => [
      { type: "select", cellIndex },
      ...Array.from(
        String(value),
        (digit): NumberPyramidTutorialAction => ({
          type: "input",
          digit: Number(digit) as 0,
        }),
      ),
    ],
  );
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberPyramidTutorial, current, action),
    progress,
  );
}

const stepEntries = steps.map(
  ({ cellIndex }): Entry => [cellIndex, goalCells[cellIndex]!],
);
const started = finishTutorialIntro(startTutorial(numberPyramidTutorial));
const beforeSum = enter(started, stepEntries.slice(0, 1));
const beforeReading = enter(started, stepEntries.slice(0, 2));
const released = enter(started, stepEntries);
const beforeLastPair = enter(released, [
  [0, 2],
  [2, 3],
]);

function getCells({ boardState }: Progress): readonly NumberPyramidCell[] {
  return boardState.puzzleState.cells;
}

/** 上のマスとすぐ下の2マスのうち、2つが分かっている所だけを埋める。 */
function fillBySums(cells: readonly NumberPyramidCell[]): NumberPyramidCell[] {
  const filled = [...cells];
  let changed = true;
  while (changed) {
    changed = false;
    for (const { totalCellIndex, addendCellIndices } of sums) {
      const [left, right] = addendCellIndices;
      const candidates = [
        [totalCellIndex, filled[left], filled[right], 1],
        [left, filled[totalCellIndex], filled[right], -1],
        [right, filled[totalCellIndex], filled[left], -1],
      ] as const;
      for (const [cellIndex, first, second, sign] of candidates) {
        if (filled[cellIndex] === null && first != null && second != null) {
          filled[cellIndex] = first + sign * second;
          changed = true;
        }
      }
    }
  }
  return filled;
}

/** いちばん下の段の決まりに合い、見えている数とも合う並びの全部。 */
function listBaseRows(cells: readonly NumberPyramidCell[]): number[][] {
  function extend(row: readonly number[]): number[][] {
    if (row.length === baseSize) {
      const board = fillNumberPyramidSums({
        baseSize,
        cells: cells.map((cell, cellIndex) => row[cellIndex] ?? cell),
      });
      return isNumberPyramidSolved(board) ? [[...row]] : [];
    }
    const given = cells[row.length] ?? null;
    return NUMBER_PYRAMID_BASE_VALUES.filter(
      (value) => !row.includes(value) && (given === null || given === value),
    ).flatMap((value) => extend([...row, value]));
  }
  return extend([]);
}

function readMessage(progress: Progress) {
  return (
    describeNumberPyramidTutorialStep(
      getTutorialSituation(numberPyramidTutorial, progress),
      progress.boardState,
    ) ??
    getTutorialMessage(numberPyramidTutorial, progress, {
      entry: "home",
      violationSettled: true,
    })
  );
}

describe("チュートリアルの盤面", () => {
  test("完成形が1つに決まり、それがゴールの盤面であること", () => {
    const rows = listBaseRows(clues.cells);

    expect(rows).toEqual([goalCells.slice(0, baseSize)]);
  });

  test("足し算の手順のマスは、すぐ下の2マスで決まること", () => {
    const cells = fillBySums(getCells(beforeSum));

    expect(cells[sumStep!.cellIndex]).toBe(goalCells[sumStep!.cellIndex]);
  });

  test("いちばん下の段の手順のマスは、足し算と引き算だけでは決まらないこと", () => {
    const cells = fillBySums(getCells(beforeReading));

    expect(cells[readingStep!.cellIndex]).toBeNull();
  });

  test("いちばん下の段の手順のマスは、3と4の下に入る違う数の組だけで1つに決まること", () => {
    const shared = NUMBER_PYRAMID_BASE_VALUES.filter((value) =>
      [3, 4].every((total) => total > value && total - value !== value),
    );

    expect(shared).toEqual([goalCells[readingStep!.cellIndex]]);
  });

  test("手を離した後にも、足し算と引き算だけでは決まらないマスが残ること", () => {
    const cells = fillBySums(getCells(released));

    expect(cells.slice(0, baseSize)).toEqual([2, 1, 3, null, null]);
  });

  test("手を離した後に残るマスは、17になる2つの数の並びを45と比べると決まること", () => {
    const fitting = [
      [8, 9],
      [9, 8],
    ].filter((pair) =>
      isNumberPyramidSolved(
        fillNumberPyramidSums({
          baseSize,
          cells: getCells(beforeLastPair).map(
            (cell, cellIndex) => pair[cellIndex - 3] ?? cell,
          ),
        }),
      ),
    );

    expect(fitting).toEqual([[9, 8]]);
  });
});

describe("手を引く間", () => {
  test("手順どおりに進めると、2つの決まりを教えて手を離すこと", () => {
    const { stepIndex, earnedRuleIds, violated, phase } = released;

    expect({ stepIndex, earnedRuleIds, violated, phase }).toEqual({
      stepIndex: steps.length,
      earnedRuleIds: ["sum", "distinct"],
      violated: false,
      phase: "playing",
    });
  });

  const ignoredCases = [
    ["印の無いマスを選ぶ", started, { type: "select", cellIndex: 0 }],
    ["マスを選ぶ前に数字を押す", started, { type: "input", digit: 1 }],
    [
      "操作の手順で、指していない数字を押す",
      enter(started, [[operationStep!.cellIndex, 1]]),
      { type: "input", digit: 2 },
    ],
    [
      "足し算の手順で、別のマスを選ぶ",
      beforeSum,
      { type: "select", cellIndex: 7 },
    ],
  ] as const;

  test.each(ignoredCases)(
    "手順に無い操作を受けないこと: %s",
    (_, progress, action) => {
      const strayed = performTutorialAction(
        numberPyramidTutorial,
        progress,
        action,
      );

      expect(strayed).toBe(progress);
    },
  );

  const cuedCases = [
    ["マスを選ぶ前", started, null],
    ["1を押す前", enter(started, [[operationStep!.cellIndex, 2]]), 1],
    ["1を押した後", enter(started, [[operationStep!.cellIndex, 1]]), 7],
    ["数字を自分で考える手順", beforeSum, null],
  ] as const;

  test.each(cuedCases)(
    "操作の手順だけで、次に押す数字を指すこと: %s",
    (_, progress, expected) => {
      const digit = getNumberPyramidTutorialCuedDigit(
        getTutorialSituation(numberPyramidTutorial, progress),
        progress.boardState,
      );

      expect(digit).toBe(expected);
    },
  );

  const strayedCases = [
    [
      "足し算が合わない",
      enter(beforeSum, [[9, 8]]),
      "3と4を足しても8になりません",
    ],
    [
      "同じ数が並ぶ",
      enter(beforeReading, [[1, 2]]),
      "2を入れると4の下が2と2になります",
    ],
    [
      "上の数と同じ",
      enter(beforeReading, [[1, 3]]),
      "3を入れると\n3の下のもう1マスが埋まりません",
    ],
    [
      "上の数より大きい",
      enter(beforeReading, [[1, 9]]),
      "9を入れると\n3の下のもう1マスが埋まりません",
    ],
  ] as const;

  test.each(strayedCases)(
    "当てはまらない数を入れると、わけを言って先へ進まないこと: %s",
    (_, progress, headline) => {
      const message = readMessage(progress);

      expect(message.headline).toBe(headline);
      expect(progress.stepIndex).toBeLessThan(steps.length);
    },
  );

  test("当てはまらない数の後に正しい数を押すと、先へ進むこと", () => {
    const recovered = enter(beforeReading, [
      [1, 2],
      [1, 1],
    ]);

    expect(recovered.stepIndex).toBe(steps.length);
  });
});

describe("手を離した後", () => {
  test("いちばん下の段を全部埋めると、残りが埋まって解き終えること", () => {
    const { phase, boardState } = enter(beforeLastPair, [
      [3, 9],
      [4, 8],
    ]);

    expect(phase).toBe("solved");
    expect(getNumberPyramidSessionBoard(boardState).cells).toEqual(goalCells);
  });

  const violatedCases = [
    [
      "上の数と合わない",
      enter(released, [[0, 5]]),
      "5と1を足しても3になりません",
      0,
    ],
    [
      "17になる2つの数が逆",
      enter(beforeLastPair, [
        [3, 8],
        [4, 9],
      ]),
      "15と28を足しても45になりません",
      4,
    ],
    [
      "同じ数を2回使った",
      enter(beforeLastPair, [
        [3, 8],
        [4, 8],
      ]),
      "いちばん下の段に8が2つあります",
      3,
    ],
  ] as const;

  test.each(violatedCases)(
    "決まりに合わない所と、直すマスを示すこと: %s",
    (_, progress, headline, fixCell) => {
      const message = readMessage(progress);
      const cellIndex = findNumberPyramidTutorialFixCell(progress.boardState);

      expect(message.headline).toBe(headline);
      expect(cellIndex).toBe(fixCell);
    },
  );

  test("赤くならない数は、答えと違っても何も言わないこと", () => {
    const message = readMessage(enter(beforeLastPair, [[3, 5]]));

    expect(message).toBe(freePlay);
  });

  const hintCases = [
    ["左端", released, 0, "3から1を引くと\n印のマスの数が決まります"],
    [
      "真ん中",
      enter(released, [[0, 2]]),
      2,
      "4から1を引くと\n印のマスの数が決まります",
    ],
    ["最後の2マス", beforeLastPair, 3, "足して17になる2つの数は\n8と9だけです"],
    [
      "最後の2マスに違う数を入れた",
      enter(beforeLastPair, [[3, 5]]),
      3,
      "足して17になる2つの数は\n8と9だけです",
    ],
    [
      "最後の1マス",
      enter(beforeLastPair, [[3, 9]]),
      4,
      "17から9を引くと\n印のマスの数が決まります",
    ],
    [
      "手順で入れた数を変えた",
      enter(released, [[8, 12]]),
      8,
      "印のマスの数をもう一度考えます",
    ],
  ] as const;

  test.each(hintCases)(
    "今の盤面で次に考えるマスを示すこと: %s",
    (_, progress, cellIndex, headline) => {
      const hint = findNumberPyramidTutorialHint(progress.boardState);

      expect(hint).toMatchObject({ cellIndex, message: { headline } });
    },
  );

  test("全部入れても、決まりに合わないうちは進み具合が終わりまで届かないこと", () => {
    const progress = enter(beforeLastPair, [
      [3, 8],
      [4, 9],
    ]);

    const ratio = getNumberPyramidTutorialProgressRatio(
      getTutorialSituation(numberPyramidTutorial, progress),
      progress.boardState,
    );

    expect(ratio).toBeLessThan(1);
  });
});
