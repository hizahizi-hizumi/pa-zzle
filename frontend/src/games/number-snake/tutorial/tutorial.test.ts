import {
  findSurroundingNumberSnakeNumbers,
  getNumberSnakeCellDistance,
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  _private,
  deduceNumberSnakeTutorialNumbers,
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialMistake,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  getNumberSnakeTutorialRedirection,
  getNumberSnakeTutorialStepMessage,
  hasNumberSnakeTutorialEmptyTrace,
  listNumberSnakeTutorialTraceCellIndices,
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
  type TutorialMessage,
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
  return {
    type: "press",
    cellIndex: cellAt(row, column),
    source: "pointer",
  };
}

function pressNumber(number: number): NumberSnakeTutorialAction {
  return {
    type: "press",
    cellIndex: solution.indexOf(number),
    source: "pointer",
  };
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
const traceStep = perform(adjacentStep, [pressNumber(5)]);
const cornerStep = perform(traceStep, trace([4, 2], [5, 1], [4, 1], [3, 1]));
const gapStep = perform(cornerStep, [pressNumber(11)]);
const freePlay = perform(gapStep, [pressNumber(14)]);
const freePlayNumbers = [15, 20, 21, 23, 24];

function getNumbers(progress: Progress): NumberSnakeNumbers {
  return progress.boardState.session.puzzleState;
}

function getMessage(progress: Progress): TutorialMessage {
  return getTutorialMessage(numberSnakeTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function findFixCellIndex(progress: Progress): number | null {
  return findNumberSnakeTutorialViolationFixCellIndex(progress.boardState);
}

function findMistake(progress: Progress) {
  return findNumberSnakeTutorialMistake(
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

/** 前後の見えている数字のどちらからも、間の数字の分だけで届く空いているマス。 */
function listEmptyCellsWithinReach(
  numbers: NumberSnakeNumbers,
  number: number,
): number[] {
  const surrounding = findSurroundingNumberSnakeNumbers(numbers, number);
  return listEmptyCells(numbers).filter((cellIndex) =>
    [surrounding.before, surrounding.after].every(
      (other) =>
        other !== null &&
        getNumberSnakeCellDistance(
          board.size,
          cellIndex,
          numbers.indexOf(other),
        ) <= Math.abs(other - number),
    ),
  );
}

/** 続く数字がどちらも置いてあって離れている組の、小さい方の数字。 */
function listSeparatedNumbers(numbers: NumberSnakeNumbers): number[] {
  return numbers.flatMap((number) => {
    const next = number === null ? -1 : numbers.indexOf(number + 1);
    return number !== null &&
      next >= 0 &&
      !isNextTo(numbers.indexOf(number), next)
      ? [number]
      : [];
  });
}

describe("手を引く間の盤面", () => {
  test("最初に置く2が、1と3の間にあること", () => {
    const candidates = listEmptyCellsNextToBoth(getNumbers(placeStep), 1, 3);

    expect(candidates).toContain(solution.indexOf(2));
  });

  test("最初の2を正しく置いた盤面で、まだ伝えていない、続く数字が離れることが起きていないこと", () => {
    const separated = [placeStep, adjacentStep].flatMap((progress) =>
      listSeparatedNumbers(getNumbers(progress)),
    );

    expect(separated).toEqual([]);
  });

  test("5は、空いているマスのうち、4と斜めに隣り合う1マスだけに入ること", () => {
    const numbers = getNumbers(adjacentStep);
    const cellIndex = solution.indexOf(5);

    expect(listEmptyCells(numbers).length).toBeGreaterThan(1);
    expect(listEmptyCellsNextToBoth(numbers, 4, 6)).toEqual([cellIndex]);
    expect(solution.indexOf(4) - cellIndex).toBe(board.size + 1);
  });

  test("6から9へ続く道筋は1つだけで、始めに進めるマスは2つ以上あること", () => {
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
      isNextTo(cellIndex, numbers.indexOf(6)),
    );

    expect(firstCells.length).toBeGreaterThan(1);
    expect(listRoutes(numbers.indexOf(6), 2)).toEqual([
      [7, 8].map((number) => solution.indexOf(number)),
    ]);
  });

  test("11が入りそうなマスは印の2つで、角でない方に置くと、角に入る数字が無くなること", () => {
    const numbers = getNumbers(cornerStep);
    const corner = solution.indexOf(11);
    const candidates = listEmptyCellsNextToBoth(numbers, 10, 12);
    const [wrongCellIndex = -1] = candidates.filter((cell) => cell !== corner);

    expect(steps[3]?.mark?.cellIndices.toSorted()).toEqual(
      candidates.toSorted(),
    );
    const numbersInCorner = listUnplacedNumberSnakeNumbers(numbers).filter(
      (number) =>
        number !== 11 &&
        listEmptyCellsWithinReach(numbers, number).includes(corner),
    );

    expect(candidates).toHaveLength(2);
    expect(wrongCellIndex).toBe(cellAt(1, 2));
    expect(numbersInCorner).toEqual([]);
  });

  test("最後に置く14は、13の隣の印の2つのうち、16まで2つ抜けた所をたどると1つに決まること", () => {
    const numbers = getNumbers(gapStep);
    const candidates = listEmptyCells(numbers).filter((cellIndex) =>
      isNextTo(cellIndex, numbers.indexOf(13)),
    );
    const connected = candidates.filter((cellIndex) =>
      listEmptyCells(numbers.with(cellIndex, 14)).some(
        (next) =>
          isNextTo(cellIndex, next) && isNextTo(next, numbers.indexOf(16)),
      ),
    );

    expect(steps[4]?.mark?.cellIndices.toSorted()).toEqual(
      candidates.toSorted(),
    );
    expect(candidates).toHaveLength(2);
    expect(connected).toEqual([solution.indexOf(14)]);
  });
});

type Deduction = ReturnType<typeof deduceNumberSnakeTutorialNumbers>[number];

/** `usable` の読みで決まる数字だけを、置けなくなるまで置く。 */
function solveBy(
  numbers: NumberSnakeNumbers,
  usable: (deduction: Deduction, numbers: NumberSnakeNumbers) => boolean,
): NumberSnakeNumbers {
  const deduction = deduceNumberSnakeTutorialNumbers(numbers).find(
    (candidate) => usable(candidate, numbers),
  );
  return deduction
    ? solveBy(numbers.with(deduction.cellIndex, deduction.number), usable)
    : numbers;
}

/** 前と次の数字がどちらも見えていて、間の1つだけが抜けているか。 */
function isSingleGap(
  { number }: Deduction,
  numbers: NumberSnakeNumbers,
): boolean {
  const { before, after } = findSurroundingNumberSnakeNumbers(numbers, number);
  return before === number - 1 && after === number + 1;
}

describe("手を離した後の盤面", () => {
  const remaining = getNumbers(freePlay);

  test("伝えた読みだけで、残りを全部置けること", () => {
    const numbers = solveBy(remaining, () => true);

    expect(numbers).toEqual(solution);
  });

  test("角の読みを使わないと、解き切れないこと", () => {
    const numbers = solveBy(remaining, ({ type }) => type !== "corner");

    expect(numbers).toContain(null);
  });

  test("2つ以上抜けた所をたどる読みを使わないと、解き切れないこと", () => {
    const numbers = solveBy(
      remaining,
      (deduction, current) =>
        deduction.type === "corner" || isSingleGap(deduction, current),
    );

    expect(numbers).toContain(null);
  });
});

describe("手順", () => {
  test("2と5を置き、7と8をなぞり、11と14を置くと、手を離すこと", () => {
    const stepIndices = [
      adjacentStep,
      traceStep,
      cornerStep,
      gapStep,
      freePlay,
    ].map(({ stepIndex }) => stepIndex);

    expect(stepIndices).toEqual([1, 2, 3, 4, steps.length]);
  });

  test("9から小さい方へなぞっても、なぞる手順を終えること", () => {
    const progress = perform(traceStep, trace([3, 1], [4, 1], [5, 1], [4, 2]));

    expect(progress.stepIndex).toBe(3);
  });

  test("指を使わずにマスを押して置いても、なぞる手順を終えること", () => {
    const progress = perform(
      traceStep,
      [7, 8].map((number) => ({
        type: "press",
        cellIndex: solution.indexOf(number),
        source: "keyboard",
      })),
    );

    expect(progress.stepIndex).toBe(3);
  });

  test("8まで置いた指をそのまま先へ動かしても、次の手順の11は置かないこと", () => {
    const progress = perform(traceStep, [
      ...trace([4, 2], [5, 1], [4, 1]).slice(0, 1),
      {
        type: "extendTrace",
        cellIndices: [cellAt(3, 1), cellAt(2, 1), cellAt(1, 1)],
      },
    ]);

    expect(progress.stepIndex).toBe(3);
    expect(getNumbers(progress)[cellAt(1, 1)]).toBeNull();
  });

  const ignoredCases: readonly (readonly [
    string,
    Progress,
    NumberSnakeTutorialAction,
  ])[] = [
    ["2を置く手順で、ほかの空いているマス", placeStep, pressAt(1, 1)],
    ["2を置く手順で、ほかの数字", placeStep, { type: "select", number: 7 }],
    [
      "5を置く手順で、なぞり",
      adjacentStep,
      { type: "beginTrace", cellIndices: [cellAt(4, 3), cellAt(3, 2)] },
    ],
    ["5を置く手順で、前の手順で置いた2", adjacentStep, pressNumber(2)],
    ["なぞる手順で、空いているマスを押すこと", traceStep, pressNumber(7)],
    ["なぞる手順で、始まりの6を押すこと", traceStep, pressNumber(6)],
    [
      "なぞる手順で、7より先に8を選ぶこと",
      traceStep,
      { type: "select", number: 8 },
    ],
    [
      "なぞる手順で、10から先の11を置くなぞり",
      traceStep,
      { type: "beginTrace", cellIndices: [cellAt(2, 1), cellAt(1, 1)] },
    ],
    ["11を置く手順で、印の無いマス", cornerStep, pressAt(4, 4)],
    ["14を置く手順で、印の無いマス", gapStep, pressAt(1, 2)],
  ];

  test.each(ignoredCases)("%sは受け付けないこと", (_, progress, action) => {
    const next = performTutorialAction(numberSnakeTutorial, progress, action);

    expect(next).toBe(progress);
  });
});

describe("なぞる手順の一言と手がかり", () => {
  const [, , step] = steps;
  const partlyTraced = perform(traceStep, trace([4, 2], [5, 1]));

  function describeStep({ boardState }: Progress): string | null | undefined {
    return step && getNumberSnakeTutorialStepMessage(step, boardState).detail;
  }

  function listRoute({ boardState }: Progress): readonly number[] | undefined {
    return step && listNumberSnakeTutorialTraceCellIndices(step, boardState);
  }

  test("始めは、6から通るマスの数と9までなぞることを言い、その道のマスを返すこと", () => {
    const detail = describeStep(traceStep);
    const route = listRoute(traceStep);

    expect(detail).toBe(
      "6から空いているマスを2つ通って\n9までなぞると7と8を置けます",
    );
    expect(route).toEqual(
      [6, 7, 8, 9].map((number) => solution.indexOf(number)),
    );
  });

  test("途中まで置いたら、置いた数字から先のことを言い、その道のマスを返すこと", () => {
    const detail = describeStep(partlyTraced);
    const route = listRoute(partlyTraced);

    expect(detail).toBe(
      "7から空いているマスを1つ通って\n9までなぞると8を置けます",
    );
    expect(route).toEqual([7, 8, 9].map((number) => solution.indexOf(number)));
  });

  test("なぞっている間は、言うことを替えないこと", () => {
    const tracing = perform(traceStep, trace([4, 2], [5, 1]).slice(0, 1));

    const [atStart, whileTracing] = [traceStep, tracing].map(describeStep);

    expect(whileTracing).toBe(atStart);
  });

  test("数字のあるマスだけを通ったなぞりは、何も置いていないとわかること", () => {
    const tracing = perform(traceStep, trace([4, 2], [3, 1]).slice(0, 1));
    const placing = perform(traceStep, trace([4, 2], [5, 1]).slice(0, 1));

    const [onlyNumbers, throughEmpty] = [tracing, placing].map(
      ({ boardState }) => hasNumberSnakeTutorialEmptyTrace(boardState),
    );

    expect(onlyNumbers).toBe(true);
    expect(throughEmpty).toBe(false);
  });

  const refusalCases = [
    ["押した", "press", "指を離さずになぞります"],
    [
      "数字のあるマスだけをなぞった",
      "empty-trace",
      "空いているマスをなぞると数字を置けます",
    ],
    [
      "ほかの数字を置こうとしてなぞった",
      "other-trace",
      "ここでは7と8を置きます",
    ],
  ] as const;

  test.each(refusalCases)(
    "%s操作には、そのわけに合う一言を返すこと",
    (_, refusal, expected) => {
      const redirection =
        step &&
        getNumberSnakeTutorialRedirection(step, traceStep.boardState, refusal);

      expect(redirection?.headline).toBe(expected);
    },
  );
});

describe("続く数字が離れた場合", () => {
  const violated = perform(adjacentStep, [pressAt(4, 1)]);
  const placed15 = perform(freePlay, [pressNumber(15)]);

  test("どの数字が離れているかを言い、外すマスを返すこと", () => {
    const message = getMessage(violated);
    const fixCellIndex = findFixCellIndex(violated);

    expect(violated.violated).toBe(true);
    expect(message).toEqual({
      headline: "4と5が離れています",
      detail: "5を押すと外れます",
    });
    expect(fixCellIndex).toBe(cellAt(4, 1));
  });

  test("外して置き直すと、手順を終えること", () => {
    const progress = perform(violated, [pressAt(4, 1), pressNumber(5)]);

    expect(progress.stepIndex).toBe(2);
    expect(progress.violated).toBe(false);
  });

  const separatedCases: readonly (readonly [
    string,
    readonly (readonly [number: number, row: number, column: number])[],
    TutorialMessage,
  ])[] = [
    [
      "正しいマスに置いた数字と離れた",
      [
        [24, 3, 5],
        [23, 5, 5],
      ],
      { headline: "23と24が離れています", detail: "24を押すと外れます" },
    ],
    [
      "入るはずのマスにほかの数字がある数字が離れた",
      [
        [20, 3, 5],
        [21, 5, 5],
        [23, 4, 4],
        [24, 2, 5],
      ],
      { headline: "23と24が離れています", detail: "24を押すと外れます" },
    ],
  ];

  test.each(separatedCases)(
    "%sときも、離れている2つの数字のうち、違うマスにある方を外させること",
    (_, placements, expected) => {
      const progress = perform(
        placed15,
        placements.flatMap(([number, row, column]) => [
          { type: "select" as const, number },
          pressAt(row, column),
        ]),
      );

      const message = getMessage(progress);
      const fixCellIndex = findFixCellIndex(progress) ?? -1;

      expect(message).toEqual(expected);
      expect(message.detail).toContain(
        String(getNumbers(progress)[fixCellIndex]),
      );
    },
  );
});

describe("続く数字は離れていないが、答えと違うマスに置いた場合", () => {
  const stepCases: readonly (readonly [
    string,
    Progress,
    number,
    string,
    string,
  ])[] = [
    [
      "回り道をせずに7をなぞり",
      perform(traceStep, trace([4, 2], [4, 1])),
      cellAt(4, 1),
      "ここに7を置くと\n8を入れるマスが無くなります",
      "7を押すと外れます",
    ],
    [
      "角を残す方に11を置き",
      perform(cornerStep, [pressAt(1, 2)]),
      cellAt(1, 2),
      "ここに11を置くと\n左上の角に入る数字が無くなります",
      "11を押すと外れます",
    ],
    [
      "16へ届かない方に14を置き",
      perform(gapStep, [pressAt(4, 4)]),
      cellAt(4, 4),
      "ここに14を置くと\n15だけでは16までつながりません",
      "14を押すと外れます",
    ],
  ];

  test.each(stepCases)(
    "手順の間に%s終えると、起きたことを言うこと",
    (_, progress, cellIndex, headline, detail) => {
      const mistake = findMistake(progress);

      expect(mistake).toMatchObject({
        cellIndex,
        message: { headline, detail },
      });
    },
  );

  test("なぞっている間は、まだ言わないこと", () => {
    const tracing = perform(traceStep, trace([4, 2], [4, 1]).slice(0, 1));

    const mistake = findMistake(tracing);

    expect(getNumbers(tracing)[cellAt(4, 1)]).toBe(7);
    expect(mistake).toBeNull();
  });

  test("手を離した後に、先でマスが空いたまま残る置き方をすると、残るマスとともに言うこと", () => {
    const mistake = findMistake(
      perform(freePlay, [pressNumber(15), pressAt(3, 5)]),
    );

    expect(mistake).toEqual({
      cellIndex: cellAt(3, 5),
      reasonCellIndices: [cellAt(2, 5), cellAt(3, 5)],
      message: {
        headline: "このままでは空いたまま\n残るマスができます",
        detail: "20を押すと外れます",
      },
    });
  });

  test("手を離した後に、間の数字を入れるマスが無くなる置き方をすると、つながらない2つの数字を言うこと", () => {
    const mistake = findMistake(
      perform(freePlay, [{ type: "select", number: 21 }, pressAt(5, 5)]),
    );

    expect(mistake).toMatchObject({
      reasonCellIndices: [cellAt(2, 4), cellAt(5, 5), cellAt(5, 5)],
      message: {
        headline: "このままでは19と21が\nつながりません",
        detail: "21を押すと外れます",
      },
    });
  });

  test("手を離した後の、続く数字が離れていないどの置き方でも、間違いがあるときだけ言うこと", () => {
    const missing = freePlayNumbers;
    const base = getNumbers(freePlay);
    function listPlacements(
      numbers: NumberSnakeNumbers,
      rest: readonly number[],
    ): NumberSnakeNumbers[] {
      const [number, ...others] = rest;
      return number === undefined
        ? [numbers]
        : [
            ...listPlacements(numbers, others),
            ...listEmptyCells(numbers).flatMap((cellIndex) =>
              listPlacements(numbers.with(cellIndex, number), others),
            ),
          ];
    }
    const placements = listPlacements(base, missing).filter(
      (numbers) => listSeparatedNumbers(numbers).length === 0,
    );

    const wronglyJudged = placements.filter((numbers) => {
      const mistaken = numbers.some(
        (number, cellIndex) =>
          number !== null && number !== solution[cellIndex],
      );
      const mistake = findMistake({
        ...freePlay,
        boardState: {
          ...freePlay.boardState,
          session: { ...freePlay.boardState.session, puzzleState: numbers },
        },
      });
      return mistaken !== (mistake !== null);
    });

    expect(placements.length).toBeGreaterThan(missing.length);
    expect(wronglyJudged).toEqual([]);
  });
});

describe("手を離した後", () => {
  test("残りを全部置くと解き終えること", () => {
    const progress = perform(
      freePlay,
      freePlayNumbers.flatMap((number): NumberSnakeTutorialAction[] => [
        { type: "select", number },
        pressNumber(number),
      ]),
    );

    const ratio = getNumberSnakeTutorialProgressRatio(progress.boardState);

    expect(progress.phase).toBe("solved");
    expect(ratio).toBe(1);
  });

  test("ヒントは、選んでいる数字が前後の数字から決まるなら、そのマスと前後の数字を返すこと", () => {
    const hint = findNumberSnakeTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      type: "place",
      cellIndex: solution.indexOf(15),
      reasonCellIndices: [solution.indexOf(14), solution.indexOf(16)],
    });
  });

  test("ヒントは、選んでいる数字がまだ決まらなければ、決まる数字を選ぶことだけを返すこと", () => {
    const progress = perform(freePlay, [pressNumber(15)]);

    const hint = findNumberSnakeTutorialHint(progress.boardState);

    expect(hint).toMatchObject({ type: "select", number: 23 });
  });

  test("ヒントは、決まる数字を選んであれば、角のマスと、空いたまま残さないことを返すこと", () => {
    const progress = perform(freePlay, [
      pressNumber(15),
      { type: "select", number: 23 },
    ]);

    const hint = findNumberSnakeTutorialHint(progress.boardState);

    expect(hint).toMatchObject({
      type: "place",
      cellIndex: solution.indexOf(23),
      message: {
        headline: "右下の角に入る数字は\n23だけです",
        detail: "空いたまま残らないように\nこのマスを押して23を置きます",
      },
    });
  });
});
