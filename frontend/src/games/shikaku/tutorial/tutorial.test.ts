import {
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  _private,
  findShikakuTutorialHint,
  findShikakuTutorialViolationFixCellIndex,
  getShikakuTutorialOffStepReply,
  getShikakuTutorialProgressRatio,
  getShikakuTutorialStepTraceCells,
  type ShikakuTutorialAction,
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  shikakuTutorial,
  shikakuTutorialBoard,
} from "@/games/shikaku/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

const { steps } = shikakuTutorial;
const solution = shikakuTutorial.goal().rectangles;
const cellIndices = [...shikakuTutorialBoard.clues.keys()];
const clueCellIndices = cellIndices.filter(
  (cellIndex) => shikakuTutorialBoard.clues[cellIndex] !== null,
);

function cellAt(row: number, column: number): number {
  return (row - 1) * shikakuTutorialBoard.columns + column - 1;
}

/** 行と列は1から数える。 */
function draw(
  [startRow, startColumn]: readonly [number, number],
  [endRow, endColumn]: readonly [number, number],
): ShikakuTutorialAction {
  return {
    type: "draw",
    rectangle: createShikakuRectangleBetweenCells(
      shikakuTutorialBoard,
      cellAt(startRow, startColumn),
      cellAt(endRow, endColumn),
    ),
  };
}

function remove(row: number, column: number): ShikakuTutorialAction {
  return { type: "remove", cellIndex: cellAt(row, column) };
}

function performAll(
  progress: Progress,
  actions: readonly ShikakuTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(shikakuTutorial, current, action),
    progress,
  );
}

function beginStep(stepNumber: number): Progress {
  return performAll(
    finishTutorialIntro(startTutorial(shikakuTutorial)),
    steps
      .slice(0, stepNumber - 1)
      .map(({ target }) => ({ type: "draw", rectangle: target })),
  );
}

const tracedStep = beginStep(1);
const areaStep = beginStep(2);
const singleClueStep = beginStep(3);
const readingStep = beginStep(4);
const freePlay = beginStep(5);

/** 印のマスからなぞって、先に引いた四角に重ならずに引ける四角。 */
function listDrawableFromMark({
  stepIndex,
  boardState,
}: Progress): ShikakuRectangle[] {
  const step = steps[stepIndex]!;
  const { startCellIndex } = getShikakuTutorialStepTraceCells(step);
  return cellIndices
    .filter((cellIndex) => cellIndex !== startCellIndex)
    .map((cellIndex) =>
      createShikakuRectangleBetweenCells(
        shikakuTutorialBoard,
        startCellIndex,
        cellIndex,
      ),
    )
    .filter(
      (rectangle) =>
        !boardState.rectangles.some((other) =>
          doShikakuRectanglesOverlap(rectangle, other),
        ),
    );
}

function hasClueArea(rectangle: ShikakuRectangle, clue: number): boolean {
  return getShikakuRectangleArea(rectangle) === clue;
}

function countClues(rectangle: ShikakuRectangle): number {
  return listShikakuRectangleCellIndices(
    shikakuTutorialBoard,
    rectangle,
  ).filter((cellIndex) => clueCellIndices.includes(cellIndex)).length;
}

/** まだ囲んでいない数字の、引き方の数。 */
function listPlacementCounts({ boardState }: Progress): Map<number, number> {
  return new Map(
    listOpenClueCellIndices(boardState.rectangles).map((cellIndex) => [
      cellIndex,
      _private.listPlacements(boardState.rectangles, cellIndex).length,
    ]),
  );
}

function listOpenClueCellIndices(
  rectangles: readonly ShikakuRectangle[],
): number[] {
  const covered = rectangles.flatMap((rectangle) =>
    listShikakuRectangleCellIndices(shikakuTutorialBoard, rectangle),
  );
  return clueCellIndices.filter((cellIndex) => !covered.includes(cellIndex));
}

/** 引き方が1通りだけの数字が無くなるまで引いた四角。 */
function drawSinglePlacements(
  rectangles: readonly ShikakuRectangle[],
): readonly ShikakuRectangle[] {
  const placements = listOpenClueCellIndices(rectangles)
    .map((cellIndex) => _private.listPlacements(rectangles, cellIndex))
    .find(({ length }) => length === 1);
  return placements
    ? drawSinglePlacements([...rectangles, ...placements])
    : rectangles;
}

describe("shikakuTutorial の盤面と手順", () => {
  test("ゴールの盤面が、余りなく切り分けたクリアの盤面であること", () => {
    const solved = isShikakuSolved(shikakuTutorialBoard, solution);

    expect(solved).toBe(true);
  });

  test("どの手順の目当ても、ゴールの盤面にある四角であること", () => {
    const targets = steps.map(({ target }) => target);

    expect(solution).toEqual(
      expect.arrayContaining(
        targets.map((target) => expect.objectContaining(target)),
      ),
    );
  });

  test("マスの数を伝える手順では、印のマスから2通り以上に引けて、マスの数が合うのは目当てだけであること", () => {
    const drawable = listDrawableFromMark(areaStep);

    expect(drawable.length).toBeGreaterThanOrEqual(2);
    expect(drawable.filter((rectangle) => hasClueArea(rectangle, 3))).toEqual([
      steps[1]?.target,
    ]);
  });

  test("数字を1つだけ入れる手順では、マスの数が合う引き方が2通り以上あり、数字が1つだけになるのは目当てだけであること", () => {
    const fittingArea = listDrawableFromMark(singleClueStep).filter(
      (rectangle) => hasClueArea(rectangle, 4),
    );

    expect(fittingArea.length).toBeGreaterThanOrEqual(2);
    expect(
      fittingArea.filter((rectangle) => countClues(rectangle) === 1),
    ).toEqual([steps[2]?.target]);
  });

  test("引き方を読む手順では、引き方が1通りだけの数字は目当ての数字だけで、ほかの数字には2通りあること", () => {
    const counts = listPlacementCounts(readingStep);

    expect(counts).toEqual(
      new Map([
        [cellAt(2, 4), 1],
        [cellAt(3, 3), 2],
        [cellAt(4, 4), 2],
        [cellAt(5, 2), 2],
      ]),
    );
  });

  test("手を離した盤面では、引き方が2通りある数字を残して、引き方が1通りだけの数字があること", () => {
    const counts = [...listPlacementCounts(freePlay).values()];

    expect(counts).toContain(1);
    expect(counts.filter((count) => count > 1)).toHaveLength(2);
  });

  test.each([
    ["始まり", tracedStep],
    ["手を離したとき", freePlay],
  ])(
    "%s の盤面から、引き方が1通りだけの数字を順に引くだけで解き切れること",
    (_, progress) => {
      const rectangles = drawSinglePlacements(progress.boardState.rectangles);

      expect(isShikakuSolved(shikakuTutorialBoard, rectangles)).toBe(true);
    },
  );
});

describe("shikakuTutorial.perform", () => {
  const ignoredCases = [
    ["最初の手順で、印と違うマスまでなぞる", tracedStep, draw([1, 1], [2, 2])],
    ["最初の手順で、印のマスを押す", tracedStep, remove(1, 1)],
    ["印の無いマスからなぞる", areaStep, draw([3, 2], [3, 4])],
    ["先に引いた四角に重ねて引く", areaStep, draw([1, 5], [1, 3])],
    ["先に引いた四角を押す", readingStep, remove(1, 1)],
    ["引き方が2通りある数字を引く", readingStep, draw([5, 1], [5, 3])],
  ] as const;

  test.each(ignoredCases)(
    "手を引いている間は、%s 手を受け付けないこと",
    (_, progress, action) => {
      const result = performTutorialAction(shikakuTutorial, progress, action);

      expect(result).toBe(progress);
    },
  );

  const violationCases = [
    ["マスの数が違う四角", areaStep, draw([1, 5], [2, 5])],
    ["数字が2つ入った四角", singleClueStep, draw([4, 2], [3, 3])],
    ["数字の無い四角", readingStep, draw([5, 4], [5, 5])],
  ] as const;

  test.each(violationCases)(
    "%s を引くと、手順を進めずに違反として伝えること",
    (_, progress, action) => {
      const result = performTutorialAction(shikakuTutorial, progress, action);

      expect(result.violated).toBe(true);
      expect(result.stepIndex).toBe(progress.stepIndex);
    },
  );

  test("赤い四角の後に印のマスから引き直すと、次の手順へ進むこと", () => {
    const result = performAll(areaStep, [
      draw([1, 5], [2, 5]),
      draw([1, 5], [3, 5]),
    ]);

    expect(result.stepIndex).toBe(2);
    expect(result.boardState.rectangles).toHaveLength(2);
  });

  test("引き方を読む手順では、赤い四角が残っていても、引き方が1通りだけの数字を引くと手を離すこと", () => {
    const result = performAll(readingStep, [
      draw([5, 4], [5, 5]),
      draw([1, 4], [3, 4]),
    ]);

    expect(result.stepIndex).toBe(steps.length);
  });

  test("残りを切り分けると、解き終えること", () => {
    const result = performAll(
      freePlay,
      solution.map((rectangle) => ({ type: "draw", rectangle })),
    );

    expect(result.phase).toBe("solved");
  });
});

describe("getShikakuTutorialOffStepReply", () => {
  function describeMove(
    progress: Progress,
    action: ShikakuTutorialAction,
  ): string | undefined {
    return getShikakuTutorialOffStepReply(
      getTutorialSituation(shikakuTutorial, progress),
      progress.boardState,
      action,
    )?.message.headline;
  }

  const offStepCases = [
    [
      "最初の手順で、印のマスを押した",
      tracedStep,
      remove(1, 1),
      "印のマスを押したまま\nもう1つの印のマスまでなぞります",
    ],
    [
      "印の無いマスからなぞった",
      areaStep,
      draw([3, 2], [3, 4]),
      "印のマスを押したまま\n引きたい四角の反対の角のマスまでなぞります",
    ],
    [
      "先に引いた四角に重ねて引いた",
      areaStep,
      draw([1, 5], [1, 3]),
      "先に引いた四角はそのままにします",
    ],
    [
      "引き方が2通りある数字を引いた",
      readingStep,
      draw([3, 3], [3, 4]),
      "今引いた2には\n引き方が2通りあります",
    ],
    [
      "数字を探す手順で、マスを押した",
      readingStep,
      remove(5, 5),
      "引きたい四角の角のマスを押したまま\n反対の角のマスまでなぞります",
    ],
  ] as const;

  test.each(offStepCases)(
    "%s 手に、今の手順で何をするかを返すこと",
    (_, progress, action, expected) => {
      const headline = describeMove(progress, action);

      expect(headline).toBe(expected);
    },
  );

  test("引き方が2通りある数字を引いた手に、引いた形から順に、見比べる引き方を返すこと", () => {
    const drawn = draw([5, 2], [5, 4]);
    const other = draw([5, 1], [5, 3]);

    const reply = getShikakuTutorialOffStepReply(
      getTutorialSituation(shikakuTutorial, readingStep),
      readingStep.boardState,
      drawn,
    );

    expect(reply?.placements).toEqual([
      drawn.type === "draw" && drawn.rectangle,
      other.type === "draw" && other.rectangle,
    ]);
  });

  const otherCases = [
    ["目当ての四角を引く", readingStep, draw([1, 4], [3, 4])],
    ["赤い四角を引く", readingStep, draw([5, 4], [5, 5])],
    [
      "引いた四角を消す",
      performAll(readingStep, [draw([5, 4], [5, 5])]),
      remove(5, 4),
    ],
    ["手を離した後に四角を引く", freePlay, draw([5, 2], [5, 4])],
  ] as const;

  test.each(otherCases)("%s 手には何も返さないこと", (_, progress, action) => {
    const headline = describeMove(progress, action);

    expect(headline).toBeUndefined();
  });
});

describe("shikakuTutorial.describeViolation", () => {
  const cases = [
    [
      "マスの数が違う",
      areaStep,
      draw([1, 5], [2, 5]),
      "3の四角が2マスになっています",
      "印のマスから引き直します",
    ],
    [
      "まだ伝えていないルールにも合わない",
      areaStep,
      draw([1, 5], [2, 4]),
      "3の四角が4マスになっています",
      "印のマスから引き直します",
    ],
    [
      "数字が2つ入った",
      singleClueStep,
      draw([4, 2], [3, 3]),
      "四角に数字が2つ入っています",
      "印のマスから引き直します",
    ],
    [
      "数字の無い",
      freePlay,
      draw([5, 4], [5, 5]),
      "四角に数字が入っていません",
      "印のマスを押すと四角が消えます",
    ],
  ] as const;

  test.each(cases)(
    "%s 四角を引いた盤面で、どのルールに合わないかと直し方を言うこと",
    (_, progress, action, headline, detail) => {
      const result = performAll(progress, [action]);

      const message = shikakuTutorial.describeViolation(
        getTutorialSituation(shikakuTutorial, result),
        result.boardState,
      );

      expect(message).toEqual({ headline, detail });
    },
  );
});

describe("findShikakuTutorialViolationFixCellIndex", () => {
  const cases = [
    [
      "手を離した後は、赤い四角の、数字の無いマスを返すこと",
      performAll(freePlay, [draw([5, 2], [5, 3])]),
      cellAt(5, 3),
    ],
    [
      "印のマスから引き直せる手順では、何も返さないこと",
      performAll(areaStep, [draw([1, 5], [2, 5])]),
      null,
    ],
    ["赤い四角が無ければ、何も返さないこと", freePlay, null],
  ] as const;

  test.each(cases)("%s", (_, progress, expected) => {
    const cellIndex = findShikakuTutorialViolationFixCellIndex(
      getTutorialSituation(shikakuTutorial, progress),
      progress.boardState,
    );

    expect(cellIndex).toBe(expected);
  });
});

describe("findShikakuTutorialHint", () => {
  test("引き方が1通りだけの数字と、なぞり始める角のマスを示すこと", () => {
    const hint = findShikakuTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      kind: "draw",
      cellIndex: cellAt(3, 3),
      message: { headline: "印のマスから2の四角を引きます" },
    });
  });

  test("数字とマスの数が同じでも場所が違う四角があれば、消す四角を示すこと", () => {
    const { boardState } = performAll(freePlay, [draw([5, 2], [5, 4])]);

    const hint = findShikakuTutorialHint(boardState);

    expect(hint).toMatchObject({ kind: "remove", cellIndex: cellAt(5, 3) });
  });

  test("ゴールまでのどの盤面でも、手がかりのマスがゴールの四角の角にあること", () => {
    const boards = solution
      .slice(steps.length)
      .map((_, index) => solution.slice(0, steps.length + index));

    const hints = boards.map((rectangles) =>
      findShikakuTutorialHint({ rectangles }),
    );

    expect(hints.map((hint) => hint?.cellIndex)).toEqual([
      cellAt(3, 3),
      cellAt(4, 4),
      cellAt(5, 1),
    ]);
  });
});

describe("getShikakuTutorialProgressRatio", () => {
  const cases = [
    ["始まり", tracedStep.boardState, 0],
    ["手順をすべて終えた後", freePlay.boardState, 4 / 7],
    ["ゴール", shikakuTutorial.goal(), 1],
  ] as const;

  test.each(cases)(
    "%s の盤面に、ゴールの四角がどれだけあるかを返すこと",
    (_, boardState, expected) => {
      const ratio = getShikakuTutorialProgressRatio(boardState);

      expect(ratio).toBe(expected);
    },
  );
});

describe("手順の四角", () => {
  const cases = steps.map(({ target }, index) => [index + 1, target] as const);

  test.each(cases)(
    "%i番目の手順で、数字とマスの数が合っていること",
    (_, target) => {
      const fitting = isShikakuRectangleFitting(shikakuTutorialBoard, target);

      expect(fitting).toBe(true);
    },
  );
});
