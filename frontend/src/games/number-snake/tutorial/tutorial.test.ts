import {
  getNumberSnakeCellDistance,
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  _private,
  deduceNumberSnakeTutorialNumbers,
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialStepMistake,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  type NumberSnakeTutorialAction,
  type NumberSnakeTutorialBoardState,
  type NumberSnakeTutorialRuleId,
  numberSnakeTutorial,
} from "@/games/number-snake/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialBoardState
>;

const { solution } = _private;
const { steps } = numberSnakeTutorial;
const { board } = numberSnakeTutorial.start().session.problem;

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

function pressAt(row: number, column: number): NumberSnakeTutorialAction {
  return { type: "press", cellIndex: cellAt(row, column) };
}

function pressNumber(number: number): NumberSnakeTutorialAction {
  return { type: "press", cellIndex: solution.indexOf(number) };
}

function trace(
  ...cells: readonly (readonly [row: number, column: number])[]
): NumberSnakeTutorialAction[] {
  return [
    {
      type: "beginTrace",
      cellIndices: cells.map(([row, column]) => cellAt(row, column)),
    },
    { type: "endTrace" },
  ];
}

function perform(
  progress: Progress,
  actions: readonly NumberSnakeTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberSnakeTutorial, current, action),
    progress,
  );
}

const placeStep = finishTutorialIntro(startTutorial(numberSnakeTutorial));
const adjacentStep = perform(placeStep, [pressNumber(2)]);
const traceStep = perform(adjacentStep, [pressNumber(4)]);
const cornerStep = perform(
  traceStep,
  trace([3, 3], [2, 2], [1, 1], [2, 1], [3, 1]),
);
const freePlay = perform(cornerStep, [pressNumber(10)]);

function getNumbers(progress: Progress): NumberSnakeNumbers {
  return progress.boardState.session.puzzleState;
}

function getHeadline(progress: Progress): string {
  return getTutorialMessage(numberSnakeTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

function findFixCellIndex(progress: Progress): number | null {
  return findNumberSnakeTutorialViolationFixCellIndex(
    getTutorialSituation(numberSnakeTutorial, progress),
    progress.boardState,
  );
}

function findMistake(progress: Progress) {
  return findNumberSnakeTutorialStepMistake(
    getTutorialSituation(numberSnakeTutorial, progress),
    progress.boardState,
  );
}

function listEmptyCells(numbers: NumberSnakeNumbers): number[] {
  return numbers.flatMap((number, cellIndex) =>
    number === null ? [cellIndex] : [],
  );
}

function isNextTo(cellIndex: number, otherCellIndex: number): boolean {
  return (
    getNumberSnakeCellDistance(board.size, cellIndex, otherCellIndex) === 1
  );
}

/** 小さい数字から順に、続く数字と隣り合う空いているマスへ置いて、答えを全部挙げる。 */
function listAnswers(numbers: NumberSnakeNumbers): NumberSnakeNumbers[] {
  const [number] = listUnplacedNumberSnakeNumbers(numbers);
  if (number === undefined) {
    return [numbers];
  }
  const placedNeighbors = [number - 1, number + 1]
    .map((neighbor) => numbers.indexOf(neighbor))
    .filter((cellIndex) => cellIndex >= 0);
  return listEmptyCells(numbers)
    .filter((cellIndex) =>
      placedNeighbors.every((neighbor) => isNextTo(cellIndex, neighbor)),
    )
    .flatMap((cellIndex) => listAnswers(numbers.with(cellIndex, number)));
}

function listEmptyCellsNextToBoth(
  numbers: NumberSnakeNumbers,
  before: number,
  after: number,
): number[] {
  return listEmptyCells(numbers).filter((cellIndex) =>
    [before, after].every((number) =>
      isNextTo(cellIndex, numbers.indexOf(number)),
    ),
  );
}

describe("チュートリアルの盤面", () => {
  test("答えが1つに決まり、それがゴールの盤面であること", () => {
    const goal = numberSnakeTutorial.goal().session.puzzleState;

    expect(listAnswers(board.givens)).toEqual([goal]);
  });
});

describe("手を引く間の盤面", () => {
  test("最初に置く2が、1と3の間にあること", () => {
    const candidates = listEmptyCellsNextToBoth(getNumbers(placeStep), 1, 3);

    expect(candidates).toContain(solution.indexOf(2));
  });

  test("4は、空いているマスのうち、3と斜めに隣り合う1マスだけに入ること", () => {
    const numbers = getNumbers(adjacentStep);
    const cellIndex = solution.indexOf(4);

    expect(listEmptyCells(numbers).length).toBeGreaterThan(1);
    expect(listEmptyCellsNextToBoth(numbers, 3, 5)).toEqual([cellIndex]);
    expect(Math.abs(cellIndex - solution.indexOf(3))).toBe(board.size - 1);
  });

  test("5から9へ続く道筋は1つだけで、始めに進めるマスは2つ以上あること", () => {
    const numbers = getNumbers(traceStep);
    const emptyCells = listEmptyCells(numbers);
    function listRoutes(from: number, count: number): number[][] {
      if (count === 0) {
        return isNextTo(from, numbers.indexOf(9)) ? [[]] : [];
      }
      return emptyCells
        .filter((cellIndex) => isNextTo(from, cellIndex))
        .flatMap((cellIndex) =>
          listRoutes(cellIndex, count - 1).map((rest) => [cellIndex, ...rest]),
        )
        .filter((route) => new Set(route).size === route.length);
    }

    const firstCells = emptyCells.filter((cellIndex) =>
      isNextTo(cellIndex, numbers.indexOf(5)),
    );

    expect(firstCells.length).toBeGreaterThan(1);
    expect(listRoutes(numbers.indexOf(5), 3)).toEqual([
      [6, 7, 8].map((number) => solution.indexOf(number)),
    ]);
  });

  test("10が入りそうなマスは印の2つで、角でない方に置くと、角に入る数字が無くなること", () => {
    const numbers = getNumbers(cornerStep);
    const corner = solution.indexOf(10);
    const candidates = listEmptyCellsNextToBoth(numbers, 9, 11);
    const [wrongCellIndex = -1] = candidates.filter((cell) => cell !== corner);

    expect(steps[3]?.mark?.cellIndices.toSorted()).toEqual(
      candidates.toSorted(),
    );
    expect(candidates).toHaveLength(2);
    expect(listAnswers(numbers.with(wrongCellIndex, 10))).toEqual([]);
  });
});

describe("手を離した後の盤面", () => {
  test("伝えた読みで決まる所だけをたどって、残りを小さい順に置けること", () => {
    const types: string[] = [];
    let numbers = getNumbers(freePlay);
    for (const number of [12, 14, 15]) {
      const deduction = deduceNumberSnakeTutorialNumbers(numbers).find(
        (candidate) => candidate.number === number,
      );
      types.push(deduction?.type ?? "none");
      numbers = numbers.with(deduction?.cellIndex ?? 0, number);
    }

    expect(numbers).toEqual(solution);
    expect(types).toEqual(["between", "corner", "between"]);
  });
});

describe("手順", () => {
  test("2と4を置き、6から8をなぞり、10を置くと、手を離すこと", () => {
    const stepIndices = [adjacentStep, traceStep, cornerStep, freePlay].map(
      ({ stepIndex }) => stepIndex,
    );

    expect(stepIndices).toEqual([1, 2, 3, steps.length]);
  });

  test("8まで置いた指をそのまま先へ動かしても、次の手順の10は置かないこと", () => {
    const progress = perform(traceStep, [
      ...trace([3, 3], [2, 2], [1, 1], [2, 1]).slice(0, 1),
      { type: "extendTrace", cellIndices: [cellAt(3, 1), cellAt(4, 1)] },
    ]);

    expect(progress.stepIndex).toBe(3);
    expect(getNumbers(progress)[cellAt(4, 1)]).toBeNull();
  });

  const ignoredCases: readonly (readonly [
    string,
    Progress,
    NumberSnakeTutorialAction,
  ])[] = [
    ["2を置く手順で、ほかの空いているマス", placeStep, pressAt(4, 1)],
    ["2を置く手順で、ほかの数字", placeStep, { type: "select", number: 7 }],
    [
      "4を置く手順で、なぞり",
      adjacentStep,
      { type: "beginTrace", cellIndices: [cellAt(1, 4), cellAt(2, 3)] },
    ],
    ["4を置く手順で、前の手順で置いた2", adjacentStep, pressNumber(2)],
    ["なぞる手順で、空いているマスを押すこと", traceStep, pressNumber(6)],
    ["なぞる手順で、始まりの5を押すこと", traceStep, pressNumber(5)],
    [
      "なぞる手順で、9から先の10を置くなぞり",
      traceStep,
      { type: "beginTrace", cellIndices: [cellAt(3, 1), cellAt(4, 1)] },
    ],
    ["10を置く手順で、印の無いマス", cornerStep, pressAt(4, 4)],
  ];

  test.each(ignoredCases)("%sは受け付けないこと", (_, progress, action) => {
    const next = performTutorialAction(numberSnakeTutorial, progress, action);

    expect(next).toBe(progress);
  });
});

describe("続く数字が離れた場合", () => {
  const violated = perform(adjacentStep, [pressAt(2, 2)]);

  test("どの数字が離れているかを言い、外すマスを返すこと", () => {
    expect(violated.violated).toBe(true);
    expect(getHeadline(violated)).toBe("3と4が離れています");
    expect(findFixCellIndex(violated)).toBe(cellAt(2, 2));
  });

  test("外して置き直すと、手順を終えること", () => {
    const progress = perform(violated, [pressAt(2, 2), pressNumber(4)]);

    expect(progress.stepIndex).toBe(2);
    expect(progress.violated).toBe(false);
  });

  test("手を離した後は、入るはずのマスにある違う数字から外させること", () => {
    const progress = perform(freePlay, [
      pressNumber(12),
      pressAt(3, 4),
      pressAt(4, 4),
    ]);

    expect(getHeadline(progress)).toBe("15と16が離れています");
    expect(findFixCellIndex(progress)).toBe(cellAt(3, 4));
  });
});

describe("続く数字は離れていないが、答えと違うマスに置いた場合", () => {
  test("なぞり終えたら、後から置いた数字から外させること", () => {
    const traced = perform(traceStep, trace([3, 3], [3, 4], [4, 4]));
    const removed = perform(traced, [pressAt(4, 4)]);

    const mistakes = [traced, removed].map(findMistake);

    expect(mistakes).toMatchObject([
      { cellIndex: cellAt(4, 4), message: { detail: "7を押すと外れます" } },
      { cellIndex: cellAt(3, 4), message: { detail: "6を押すと外れます" } },
    ]);
  });

  test("なぞっている間は、まだ言わないこと", () => {
    const tracing = perform(traceStep, trace([3, 3], [3, 4]).slice(0, 1));

    expect(getNumbers(tracing)[cellAt(3, 4)]).toBe(6);
    expect(findMistake(tracing)).toBeNull();
  });

  test("角を残す方に10を置くと、角に入る数字が無くなることを言うこと", () => {
    const mistake = findMistake(perform(cornerStep, [pressAt(4, 2)]));

    expect(mistake).toEqual({
      cellIndex: cellAt(4, 2),
      message: {
        headline: "左下の角に入る数字が無くなります",
        detail: "10を押すと外れます",
      },
    });
  });

  test("手を離した後は、本番と同じく何も言わないこと", () => {
    const progress = perform(freePlay, [pressNumber(12), pressAt(3, 4)]);

    expect(progress.violated).toBe(false);
    expect(findMistake(progress)).toBeNull();
  });
});

describe("手を離した後", () => {
  test("残りを全部置くと解き終えること", () => {
    const progress = perform(freePlay, [12, 14, 15].map(pressNumber));

    expect(progress.phase).toBe("solved");
    expect(getNumberSnakeTutorialProgressRatio(progress.boardState)).toBe(1);
  });

  test("ヒントは、選んでいる数字が前後の数字から決まるなら、そのマスと前後の数字を返すこと", () => {
    const hint = findNumberSnakeTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      cellIndex: solution.indexOf(12),
      numberToSelect: null,
      reasonCellIndices: [solution.indexOf(11), solution.indexOf(13)],
    });
  });

  test("ヒントは、選んでいる数字が角から決まるなら、その角を返すこと", () => {
    const progress = perform(freePlay, [pressNumber(12)]);

    const hint = findNumberSnakeTutorialHint(progress.boardState);

    expect(hint).toMatchObject({
      cellIndex: solution.indexOf(14),
      numberToSelect: null,
      message: { headline: "右下の角に入る数字は\n14だけです" },
    });
  });

  test("ヒントは、選んでいる数字がまだ決まらなければ、先に選ぶ数字も返すこと", () => {
    const { session } = numberSnakeTutorial.start();

    const hint = findNumberSnakeTutorialHint({
      ...placeStep.boardState,
      session: { ...session, selectedNumber: 8 },
    });

    expect(hint?.numberToSelect).toBe(4);
  });

  test("ヒントは、答えと違うマスに置いた数字があれば、先にそれを外させること", () => {
    const progress = perform(freePlay, [pressNumber(12), pressAt(3, 4)]);

    const hint = findNumberSnakeTutorialHint(progress.boardState);

    expect(hint?.cellIndex).toBe(cellAt(3, 4));
  });
});
