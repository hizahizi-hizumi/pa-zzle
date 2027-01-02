import {
  listNumberPyramidSums,
  NUMBER_PYRAMID_BASE_VALUES,
  type NumberPyramidCell,
} from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  fillNumberPyramidSums,
  isNumberPyramidSolved,
} from "@/games/number-pyramid/puzzle/rules";
import {
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  describeNumberPyramidTutorialStep,
  findNumberPyramidTutorialHint,
  findNumberPyramidTutorialViolation,
  getNumberPyramidTutorialProgressRatio,
  listNumberPyramidTutorialStepFocusCells,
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
const [sumStep, readingStep] = steps;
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
          digit: Number(digit) as NumberPyramidDigit,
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
const beforeReading = enter(started, stepEntries.slice(0, 1));
const released = enter(started, stepEntries);
const beforeLastPair = enter(released, [[3, 1]]);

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
    const cells = fillBySums(getCells(started));

    expect(cells[sumStep!.cellIndex]).toBe(goalCells[sumStep!.cellIndex]);
  });

  test("いちばん下の段の手順のマスは、足し算と引き算だけでは決まらないこと", () => {
    const cells = fillBySums(getCells(beforeReading));

    expect(cells[readingStep!.cellIndex]).toBeNull();
  });

  const spanCases = [
    ["手順", beforeReading, 1, 12],
    ["手を離した後", beforeLastPair, 3, 14],
  ] as const;

  test.each(spanCases)(
    "空いた2マスは、2段上の数と、全部違う数を入れることから決まること: %s",
    (_, progress, left, total) => {
      const cells = getCells(progress);
      const used = cells.slice(0, baseSize);
      const pairs = NUMBER_PYRAMID_BASE_VALUES.flatMap((middle) =>
        NUMBER_PYRAMID_BASE_VALUES.map((right) => [middle, right] as const),
      ).filter(
        ([middle, right]) => cells[left]! + middle * 2 + right === cells[total],
      );

      const fitting = pairs.filter(
        ([middle, right]) =>
          middle !== right && !used.includes(middle) && !used.includes(right),
      );

      expect(pairs.length).toBeGreaterThan(1);
      expect(fitting).toEqual([[goalCells[left + 1], goalCells[left + 2]]]);
    },
  );

  test("手を離した直後のマスは、伝えた足し算だけで決まること", () => {
    const cells = fillBySums(getCells(released));

    expect(cells[3]).toBe(goalCells[3]);
  });

  test("手を離した後にも、足し算と引き算だけでは決まらないマスが残ること", () => {
    const cells = fillBySums(getCells(beforeLastPair));

    expect(cells.slice(0, baseSize)).toEqual([9, 3, 2, 1, null, null]);
  });
});

describe("手を引く間", () => {
  test("手順どおりに進めると、2つの決まりを教え、どのマスも選ばずに手を離すこと", () => {
    const { stepIndex, earnedRuleIds, violated, phase, boardState } = released;

    expect({ stepIndex, earnedRuleIds, violated, phase }).toEqual({
      stepIndex: steps.length,
      earnedRuleIds: ["sum", "distinct"],
      violated: false,
      phase: "playing",
    });
    expect(boardState.selectedCellIndex).toBeNull();
  });

  const unselectedDigitCases = [
    ["足し算の手順", started],
    ["いちばん下の段の手順", beforeReading],
  ] as const;

  test.each(unselectedDigitCases)(
    "マスを選ぶ前に押した数字で、入れてある数を変えないこと: %s",
    (_, progress) => {
      const strayed = performTutorialAction(numberPyramidTutorial, progress, {
        type: "input",
        digit: 7,
      });

      expect(strayed).toBe(progress);
    },
  );

  const unmarkedCellCases = [
    ["足し算の手順", started],
    ["いちばん下の段の手順", beforeReading],
    ["当てはまらない数を入れた後", enter(beforeReading, [[2, 4]])],
  ] as const;

  test.each(unmarkedCellCases)(
    "印の無いマスを選ばないこと: %s",
    (_, progress) => {
      const strayed = [...goalCells.keys()]
        .filter(
          (cellIndex) => cellIndex !== steps[progress.stepIndex]!.cellIndex,
        )
        .map((cellIndex) =>
          performTutorialAction(numberPyramidTutorial, progress, {
            type: "select",
            cellIndex,
          }),
        );

      expect(strayed.every((next) => next === progress)).toBe(true);
    },
  );

  test("足し算の手順でどの数字を押しても、まだ伝えていない決まりには反しないこと", () => {
    const repeated = NUMBER_PYRAMID_BASE_VALUES.flatMap((value) => {
      const { boardState } = enter(started, [[sumStep!.cellIndex, value]]);
      return findNumberPyramidSessionViolations(boardState)
        .repeatedBaseCellIndices;
    });

    expect(repeated).toEqual([]);
  });

  const strayedCases = [
    [
      "足し算が合わない",
      enter(started, [[6, 13]]),
      "9と3を足しても13になりません",
    ],
    [
      "右のマスに同じ数が要る",
      enter(beforeReading, [[2, 1]]),
      "左の3に1を2回足すと5なので\n8にするには右のマスが3になります",
    ],
    [
      "もう使った数",
      enter(beforeReading, [[2, 3]]),
      "いちばん下の段に3が2つあります",
    ],
    [
      "大きすぎる",
      enter(beforeReading, [[2, 4]]),
      "左の3に4を2回足すと\n8より大きくなります",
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

  const focusCases = [
    [
      "選ぶ前は、いちばん下の段の全部",
      beforeReading,
      [0, 1, 2, 3, 4, 5, 7, 8, 12],
    ],
    [
      "選んだ後は、2段上の数とその下の5マス",
      performTutorialAction(numberPyramidTutorial, beforeReading, {
        type: "select",
        cellIndex: 2,
      }),
      [1, 2, 3, 7, 8, 12],
    ],
    [
      "同じ数を2回使うと、いちばん下の段の全部",
      enter(beforeReading, [[2, 9]]),
      [0, 1, 2, 3, 4, 5, 7, 8, 12],
    ],
  ] as const;

  test.each(focusCases)(
    "いちばん下の段の手順で、一言が言う所を覆いから抜くこと: %s",
    (_, { boardState }, expected) => {
      const cells = listNumberPyramidTutorialStepFocusCells(
        readingStep!,
        boardState,
      );

      expect([...new Set(cells)].sort((a, b) => a - b)).toEqual(expected);
    },
  );

  test("当てはまらない数の後に正しい数を押すと、先へ進むこと", () => {
    const recovered = enter(beforeReading, [
      [2, 1],
      [2, 2],
    ]);

    expect(recovered.stepIndex).toBe(steps.length);
  });
});

describe("手を離した後", () => {
  test("いちばん下の段を全部埋めると、残りが埋まって解き終えること", () => {
    const { phase, boardState } = enter(beforeLastPair, [
      [4, 4],
      [5, 7],
    ]);

    expect(phase).toBe("solved");
    expect(getNumberPyramidSessionBoard(boardState).cells).toEqual(goalCells);
  });

  const violatedCases = [
    [
      "触っているマスの足し算が合わない",
      enter(released, [[7, 6]]),
      "3と2を足しても6になりません",
      7,
    ],
    [
      "自動で埋まった数が、2段上の数と合わない",
      enter(beforeLastPair, [
        [4, 5],
        [5, 6],
      ]),
      "いちばん下の段から順に足すと17で\n上の16になりません",
      5,
    ],
    [
      "同じ数を2回使った",
      enter(beforeLastPair, [
        [4, 5],
        [5, 5],
      ]),
      "いちばん下の段に5が2つあります",
      5,
    ],
    [
      "合わない所が2か所以上ある",
      enter(beforeLastPair, [
        [10, 12],
        [5, 6],
        [4, 8],
      ]),
      "8と6を足しても12になりません",
      4,
    ],
    [
      "触っているマスの足し算のほかに、同じ数を2回使った所もある",
      enter(beforeLastPair, [
        [4, 9],
        [5, 5],
        [10, 13],
      ]),
      "9と5を足しても13になりません",
      10,
    ],
    [
      "自動で埋まった数が、途中の段に入れた数のせいで、上の数と合わない",
      enter(beforeReading, [
        [2, 2],
        [11, 20],
        [18, 41],
        [3, 1],
        [4, 4],
        [5, 7],
        [7, 1],
      ]),
      "28と16を足しても41になりません",
      11,
    ],
  ] as const;

  test.each(violatedCases)(
    "決まりに合わない所と、その中の直すマスを示すこと: %s",
    (_, { boardState, violated }, headline, cellIndex) => {
      const violation = findNumberPyramidTutorialViolation(boardState);

      expect(violated).toBe(true);
      expect(violation).toMatchObject({ cellIndex, message: { headline } });
      expect(violation?.focusCellIndices).toContain(cellIndex);
    },
  );

  test("赤くならない数は、答えと違っても何も言わないこと", () => {
    const message = readMessage(enter(beforeLastPair, [[4, 5]]));

    expect(message).toBe(freePlay);
  });

  const rightCellHint =
    "2段上の8から左の3を1回と\n真ん中の2を2回引いた数を入れます";
  const middleCellHint =
    "左の1＋真ん中＋真ん中＋右のマスが\n2段上の16になる数を入れます";
  const wrongCellHint = "印のマスには別の数が入ります";
  const hintCases = [
    ["手を離した直後", released, 3, rightCellHint],
    ["最後の2マス", beforeLastPair, 4, middleCellHint],
    [
      "最後の2マスの左に違う数を入れた",
      enter(beforeLastPair, [[4, 5]]),
      4,
      middleCellHint,
    ],
    [
      "最後の1マス",
      enter(beforeLastPair, [[4, 4]]),
      5,
      "2段上の16から左の1を1回と\n真ん中の4を2回引いた数を入れます",
    ],
    ["手順で入れた数を変えた", enter(released, [[2, 1]]), 2, wrongCellHint],
    [
      "上のマスに違う数を入れた",
      enter(beforeLastPair, [[9, 6]]),
      9,
      wrongCellHint,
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
      [4, 5],
      [5, 6],
    ]);

    const ratio = getNumberPyramidTutorialProgressRatio(
      getTutorialSituation(numberPyramidTutorial, progress),
      progress.boardState,
    );

    expect(ratio).toBeLessThan(1);
  });
});
