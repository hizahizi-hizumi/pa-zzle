import {
  getSkyscrapersClue,
  listSkyscrapersSightline,
  listSkyscrapersViewpoints,
  type SkyscrapersHeights,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  isSkyscrapersSolved,
  listDuplicatedSkyscrapers,
  listVisibleSkyscrapers,
} from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  describeSkyscrapersTutorialMistake,
  findSkyscrapersTutorialHint,
  getSkyscrapersTutorialProgressRatio,
  listSkyscrapersTutorialCueCells,
  listSkyscrapersTutorialCueHeights,
  type SkyscrapersTutorialAction,
  type SkyscrapersTutorialBoardState,
  type SkyscrapersTutorialRuleId,
  skyscrapersTutorial,
} from "@/games/skyscrapers/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { board, solution, steps } = _private;

type Progress = TutorialProgress<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialBoardState
>;

const cellIndices = Array.from(solution.keys());
const heightsOfBoard = Array.from(
  { length: board.size },
  (_, index) => index + 1,
);

function perform(
  progress: Progress,
  actions: readonly SkyscrapersTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(skyscrapersTutorial, current, action),
    progress,
  );
}

function build(
  cellIndex: number,
  height = solution[cellIndex] ?? 0,
): readonly SkyscrapersTutorialAction[] {
  return [
    { type: "select", cellIndex },
    { type: "height", height },
  ];
}

const stepActions = steps.map((step): readonly SkyscrapersTutorialAction[] =>
  step.kind === "view"
    ? [{ type: "view", viewpoint: step.viewpoint }]
    : build(step.targetCellIndex),
);

const start = finishTutorialIntro(startTutorial(skyscrapersTutorial));

/** 手順 `index` の始め。手順の数を渡すと、手を離した所。 */
function reachStep(index: number): Progress {
  return perform(start, stepActions.slice(0, index).flat());
}

const freePlay = reachStep(steps.length);
const viewStepIndex = steps.findIndex(({ kind }) => kind === "view");
const uniqueStepIndex = steps.findIndex(
  ({ introducedRuleId }) => introducedRuleId === "unique",
);
const placementStepIndex = steps.findIndex(
  ({ introducedRuleId }) => introducedRuleId === "view",
);
const comparisonStepIndex = placementStepIndex + 1;

function getMessage(progress: Progress) {
  return getTutorialMessage(skyscrapersTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function getMistake(progress: Progress) {
  return describeSkyscrapersTutorialMistake(
    getTutorialSituation(skyscrapersTutorial, progress),
    progress.boardState,
  );
}

function getHint(progress: Progress) {
  return findSkyscrapersTutorialHint(
    getTutorialSituation(skyscrapersTutorial, progress),
    progress.boardState,
  );
}

function getCueCells(progress: Progress) {
  return listSkyscrapersTutorialCueCells(
    getTutorialSituation(skyscrapersTutorial, progress),
    progress.boardState,
  );
}

/** 空き地を、同じ高さが並ばず `viewpoint` の数字とも合うように埋める建て方を全部返す。 */
function listFillings(
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
): SkyscrapersHeights[] {
  const sightline = listSkyscrapersSightline(board.size, viewpoint);
  const empty = sightline.find((cellIndex) => heights[cellIndex] === null);
  if (empty === undefined) {
    return listVisibleSkyscrapers(board.size, heights, viewpoint).length ===
      getSkyscrapersClue(board, viewpoint)
      ? [heights]
      : [];
  }
  return heightsOfBoard
    .map((height) => heights.with(empty, height))
    .filter((next) => listDuplicatedSkyscrapers(board.size, next).length === 0)
    .flatMap((next) => listFillings(next, viewpoint));
}

function countSolutions(heights: SkyscrapersHeights): number {
  const empty = heights.indexOf(null);
  if (empty < 0) {
    return isSkyscrapersSolved(board, heights) ? 1 : 0;
  }
  return heightsOfBoard
    .map((height) => heights.with(empty, height))
    .filter((next) => listDuplicatedSkyscrapers(board.size, next).length === 0)
    .reduce((count, next) => count + countSolutions(next), 0);
}

describe("チュートリアルの街", () => {
  test("ゴールの街が決まりを全部満たすこと", () => {
    const solved = isSkyscrapersSolved(
      board,
      skyscrapersTutorial.goal().city.heights,
    );

    expect(solved).toBe(true);
  });

  test("完成形が1つだけであること", () => {
    const count = countSolutions(solution.map(() => null));

    expect(count).toBe(1);
  });
});

type Decision = {
  cellIndex: number;
  height: number;
  /** 数字と合う建て方を比べて決まるときの、その行・列の空き地の数。 */
  comparedLotCount: number;
};

function listAllowedHeights(
  heights: SkyscrapersHeights,
  cellIndex: number,
): number[] {
  return heightsOfBoard.filter(
    (height) =>
      !listDuplicatedSkyscrapers(
        board.size,
        heights.with(cellIndex, height),
      ).includes(cellIndex),
  );
}

/** 同じ高さの決まりか、外の数字1つと合う建て方だけで決まる空き地を全部返す。 */
function listDecisions(heights: SkyscrapersHeights): Decision[] {
  const empties = cellIndices.filter(
    (cellIndex) => heights[cellIndex] === null,
  );
  const onlyHeights = empties.flatMap((cellIndex): Decision[] => {
    const [height, ...others] = listAllowedHeights(heights, cellIndex);
    return height === undefined || others.length > 0
      ? []
      : [{ cellIndex, height, comparedLotCount: 0 }];
  });
  const lines = (["left", "top"] as const).flatMap((side) =>
    heightsOfBoard.map((height) =>
      listSkyscrapersSightline(board.size, { side, index: height - 1 }),
    ),
  );
  const onlyLots = lines.flatMap((line) =>
    heightsOfBoard.flatMap((height): Decision[] => {
      const [cellIndex, ...others] = line.filter(
        (candidate) =>
          heights[candidate] === null &&
          listAllowedHeights(heights, candidate).includes(height),
      );
      return cellIndex === undefined || others.length > 0
        ? []
        : [{ cellIndex, height, comparedLotCount: 0 }];
    }),
  );
  const compared = listSkyscrapersViewpoints(board.size)
    .filter((viewpoint) => getSkyscrapersClue(board, viewpoint) !== null)
    .flatMap((viewpoint) => {
      const fillings = listFillings(heights, viewpoint);
      const lots = listSkyscrapersSightline(board.size, viewpoint).filter(
        (cellIndex) => heights[cellIndex] === null,
      );
      return lots.flatMap((cellIndex): Decision[] => {
        const [height, ...others] = new Set(
          fillings.map((filled) => filled[cellIndex]),
        );
        return typeof height !== "number" || others.length > 0
          ? []
          : [{ cellIndex, height, comparedLotCount: lots.length }];
      });
    });
  return [...onlyHeights, ...onlyLots, ...compared];
}

/** 認めた読みだけで建てられる所まで建てた街を返す。 */
function solveWith(
  accepts: (decision: Decision) => boolean,
): SkyscrapersHeights {
  let { heights } = freePlay.boardState.city;
  for (;;) {
    const decision = listDecisions(heights).find(accepts);
    if (!decision) {
      return heights;
    }
    heights = heights.with(decision.cellIndex, decision.height);
  }
}

describe("手を引く間", () => {
  test.each(steps.map((_, index) => index))(
    "手順 %i の手を打つと、違反にならずに次の手順へ進むこと",
    (index) => {
      const actions = stepActions[index] ?? [];
      const states = actions.map((_, count) =>
        perform(reachStep(index), actions.slice(0, count + 1)),
      );

      expect(states.map(({ violated }) => violated)).not.toContain(true);
      expect(states.at(-1)?.stepIndex).toBe(index + 1);
    },
  );

  test("同じ高さの決まりを伝える手順の空き地は、行に残る高さが1つだけであること", () => {
    const { heights } = reachStep(uniqueStepIndex).boardState.city;
    const [target = -1] = stepActions[uniqueStepIndex]!.flatMap((action) =>
      action.type === "select" ? [action.cellIndex] : [],
    );

    const fitting = heightsOfBoard.filter(
      (height) =>
        listDuplicatedSkyscrapers(board.size, heights.with(target, height))
          .length === 0,
    );

    expect(fitting).toEqual([solution[target]]);
  });

  describe("高さ4の所を選ぶ手順", () => {
    const step = steps[placementStepIndex];
    const candidates = step?.kind === "build" ? step.cellIndices : [];
    const { heights } = reachStep(placementStepIndex).boardState.city;

    test("同じ高さの決まりだけでは、選べる3か所のどこにも建てられること", () => {
      const allowed = candidates.filter((cellIndex) =>
        listAllowedHeights(heights, cellIndex).includes(4),
      );

      expect(candidates).toHaveLength(3);
      expect(allowed).toEqual(candidates);
    });

    test("隣の数字と合う所が、1か所だけであること", () => {
      const fitting = candidates.filter((cellIndex) => {
        const row = Math.floor(cellIndex / board.size);
        const viewpoint = { side: "right", index: row } as const;
        return (
          getSkyscrapersClue(board, viewpoint) === null ||
          listFillings(heights.with(cellIndex, 4), viewpoint).length > 0
        );
      });

      expect(fitting).toEqual([
        step?.kind === "build" ? step.targetCellIndex : null,
      ]);
    });
  });

  test("3つの空き地の建て方を比べる手順は、2通り以上の高さから数字だけで1つに決まること", () => {
    const { heights } = reachStep(comparisonStepIndex).boardState.city;
    const viewpoint = { side: "left", index: 3 } as const;
    const target = listSkyscrapersSightline(board.size, viewpoint)[0] ?? -1;

    const allowed = listAllowedHeights(heights, target);
    const decided = listDecisions(heights).filter(
      ({ cellIndex }) => cellIndex === target,
    );

    expect(allowed).toEqual([2, 3]);
    expect(decided).toEqual([
      { cellIndex: target, height: 3, comparedLotCount: 3 },
    ]);
  });

  const ignoredCases: [string, number, SkyscrapersTutorialAction[]][] = [
    ["印の外のマス", 0, [{ type: "select", cellIndex: 8 }]],
    ["示した高さと違う高さ", 0, [{ type: "height", height: 2 }]],
    [
      "外の数字を伝える前の外の数字",
      uniqueStepIndex,
      [{ type: "view", viewpoint: { side: "left", index: 0 } }],
    ],
    [
      "示したのと違う外の数字",
      viewStepIndex,
      [{ type: "view", viewpoint: { side: "left", index: 1 } }],
    ],
    [
      "外の数字を押す手順の空き地",
      viewStepIndex,
      [{ type: "select", cellIndex: 4 }],
    ],
    [
      "高さ4の所を選ぶ手順の外の数字",
      placementStepIndex,
      [{ type: "view", viewpoint: { side: "right", index: 1 } }],
    ],
    [
      "建て方を比べる手順の、光っている外の数字",
      comparisonStepIndex,
      [{ type: "view", viewpoint: { side: "left", index: 3 } }],
    ],
    [
      "建て方を比べる手順の、ほかの外の数字",
      comparisonStepIndex,
      [{ type: "view", viewpoint: { side: "left", index: 2 } }],
    ],
  ];

  test.each(ignoredCases)(
    "%s を押しても、街を変えないこと",
    (_, index, actions) => {
      const before = perform(
        reachStep(index),
        index === 0 && actions[0]?.type === "height"
          ? [{ type: "select", cellIndex: 0 }]
          : [],
      );

      const after = perform(before, actions);

      expect(after).toBe(before);
    },
  );

  test("高さまで示す手順では、空き地を選ぶと押す高さを示すこと", () => {
    const progress = perform(start, [{ type: "select", cellIndex: 0 }]);

    const heights = listSkyscrapersTutorialCueHeights(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
      null,
    );

    expect(heights).toEqual([1]);
  });

  test("高さを選ばせる手順では、空き地を選ぶと全部の高さを示すこと", () => {
    const progress = perform(reachStep(uniqueStepIndex), [
      { type: "select", cellIndex: 2 },
    ]);

    const heights = listSkyscrapersTutorialCueHeights(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
      null,
    );

    expect(heights).toEqual([1, 2, 3, 4]);
  });

  test("外の数字を押す手順では、押した所から見えるビルを光らせること", () => {
    const { lastMove } = reachStep(viewStepIndex + 1).boardState;

    expect(lastMove?.viewpoint).toEqual({ side: "left", index: 0 });
  });

  test("建て方を比べる手順では、始めからその数字の行を光らせること", () => {
    const { viewpoint } = reachStep(comparisonStepIndex).boardState;

    expect(viewpoint).toEqual({ side: "left", index: 3 });
  });
});

describe("手順に合わない高さを建てたとき", () => {
  const violationCases: [string, Progress, string, string][] = [
    [
      "同じ行に同じ高さを建てた",
      perform(reachStep(uniqueStepIndex), build(2, 1)),
      "同じ行に\n高さ1のビルが2棟あります",
      "別の高さのボタンを押すと建て替えられます",
    ],
    [
      "数字と合わない並びで列を埋めた",
      perform(freePlay, [...build(5, 3), ...build(9, 2), ...build(13, 1)]),
      "下の3から\nビルが4棟見えています",
      "別の高さのボタンを押すと建て替えられます",
    ],
    [
      "高さ4を2か所に建てた",
      perform(reachStep(placementStepIndex), [...build(7, 4), ...build(11, 4)]),
      "同じ列に\n高さ4のビルが2棟あります",
      "高さ4のボタンをもう一度押すとビルが消えます",
    ],
  ];

  test.each(violationCases)(
    "%s ときに、わけと直し方を言うこと",
    (_, progress, headline, detail) => {
      const message = getMessage(progress);

      expect(message).toEqual({ headline, detail });
    },
  );

  const mistakeCases: [string, Progress, string][] = [
    [
      "高さ4を右の2の隣に建てた",
      perform(reachStep(placementStepIndex), build(7, 4)),
      "このままだと2行目の右の2からは\n1棟しか見えません",
    ],
    [
      "建て方を比べる手順で低いビルを建てた",
      perform(reachStep(comparisonStepIndex), build(12, 2)),
      "このままだと間に建てる高さ3のビルも見えて\n左下の2からは3棟見えます",
    ],
  ];

  test.each(mistakeCases)(
    "%s ときに、違反が無くても数字と合わなくなることを言うこと",
    (_, progress, headline) => {
      const mistake = getMistake(progress);

      expect(progress.violated).toBe(false);
      expect(mistake?.headline).toBe(headline);
    },
  );

  test("高さ4を建てる所を間違えたら、直すまで、そのビルだけを示すこと", () => {
    const progress = perform(reachStep(placementStepIndex), [
      ...build(7, 4),
      { type: "select", cellIndex: 15 },
    ]);

    const cells = getCueCells(progress);
    const heights = listSkyscrapersTutorialCueHeights(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
      null,
    );

    expect(cells).toEqual([7]);
    expect(heights).toEqual([]);
  });

  test("間違えた高さ4を消すと、選べる空き地を選び直すところへ戻ること", () => {
    const progress = perform(reachStep(placementStepIndex), [
      ...build(7, 4),
      { type: "height", height: 4 },
    ]);

    const cells = getCueCells(progress);

    expect(progress.boardState.selectedCellIndex).toBeNull();
    expect(cells).toEqual([7, 11, 15]);
  });

  test("高さ4を2棟建てても、違うほうを消すと手順が終わること", () => {
    const progress = perform(reachStep(placementStepIndex), [
      ...build(7, 4),
      ...build(15, 4),
      ...build(7, 4),
    ]);

    expect(progress.stepIndex).toBe(comparisonStepIndex);
  });
});

describe("手を離した後", () => {
  function followHints(progress: Progress): {
    solved: Progress;
    headlines: string[];
  } {
    const headlines: string[] = [];
    let current = progress;
    for (const _ of cellIndices) {
      const hint = getHint(current);
      if (hint === null || current.phase !== "playing") {
        break;
      }
      headlines.push(hint.message.headline);
      current = perform(current, build(hint.cellIndex));
    }
    return { solved: current, headlines };
  }

  test("伝えた読みだけで、残りを解き切れること", () => {
    const heights = solveWith(
      ({ comparedLotCount, height }) => comparedLotCount <= 3 || height === 4,
    );

    expect(heights).toEqual(solution);
  });

  const requiredReadings: [string, (decision: Decision) => boolean][] = [
    [
      "外の数字から高さ4の所を決める読み",
      ({ comparedLotCount, height }) => comparedLotCount === 0 || height !== 4,
    ],
    [
      "3つ以上の空き地の建て方を比べる読み",
      ({ comparedLotCount, height }) => comparedLotCount < 3 || height === 4,
    ],
  ];

  test.each(requiredReadings)("%s が無いと、解き切れないこと", (_, accepts) => {
    const heights = solveWith(accepts);

    expect(heights).toContain(null);
  });

  test("手がかりどおりに建てると、高さをそのまま教えずに解き終えること", () => {
    const { solved, headlines } = followHints(freePlay);

    expect(solved.phase).toBe("solved");
    expect(headlines.join()).not.toContain("印の空き地には\n");
  });

  test("残りの空き地に全部建てると解き終えること", () => {
    const rest = cellIndices.filter(
      (cellIndex) => freePlay.boardState.city.heights[cellIndex] === null,
    );

    const progress = perform(
      freePlay,
      rest.flatMap((cell) => build(cell)),
    );

    expect(progress.phase).toBe("solved");
    expect(getSkyscrapersTutorialProgressRatio(progress.boardState)).toBe(1);
  });

  const built = cellIndices.filter(
    (cellIndex) => freePlay.boardState.city.heights[cellIndex] !== null,
  );

  test.each(built.map((_, index) => index + 1))(
    "建てたビルを %i 棟消しても、手がかりどおりに建てると解き終えること",
    (count) => {
      const demolished = perform(
        freePlay,
        built.slice(0, count).flatMap((cellIndex) => build(cellIndex)),
      );

      const { solved } = followHints(demolished);

      expect(solved.phase).toBe("solved");
    },
  );

  test("違反は無くても高さの違うビルがあれば、手がかりで先にそれを示すこと", () => {
    const wrong = perform(freePlay, build(5, 2));

    const hint = getHint(wrong);

    expect(wrong.violated).toBe(false);
    expect(hint?.cellIndex).toBe(5);
    expect(hint?.message.headline).toBe("選んだビルの高さが間違っています");
  });

  test("見ている行の外のマスを選ぶと、光を消すこと", () => {
    const progress = perform(freePlay, [
      { type: "view", viewpoint: { side: "left", index: 0 } },
      { type: "select", cellIndex: 5 },
    ]);

    expect(progress.boardState.viewpoint).toBeNull();
  });
});
