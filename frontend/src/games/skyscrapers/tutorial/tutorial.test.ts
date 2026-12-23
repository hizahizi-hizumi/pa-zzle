import {
  getSkyscrapersClue,
  isSameSkyscrapersViewpoint,
  listSkyscrapersSightline,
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
  getSkyscrapersTutorialCueHeight,
  getSkyscrapersTutorialProgressRatio,
  listSkyscrapersTutorialCueCells,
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
    : step.targetCellIndices.flatMap((cellIndex) => build(cellIndex)),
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
const hiddenStepIndex = steps.findIndex(
  ({ introducedRuleId }) => introducedRuleId === "hidden",
);
const orderStepIndex = hiddenStepIndex + 1;
const placementStepIndex = orderStepIndex + 1;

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

  const clueCases: [string, number, SkyscrapersViewpoint][] = [
    ["1棟だけ見せる", hiddenStepIndex, { side: "left", index: 1 }],
    ["残りの2棟を建てる", orderStepIndex, { side: "bottom", index: 0 }],
    ["高さ4の所を選ぶ", placementStepIndex, { side: "left", index: 3 }],
  ];

  test.each(clueCases)(
    "%s 手順の手が、伝えた決まりとその数字だけで決まること",
    (_, index, viewpoint) => {
      const step = steps[index];
      const targets = step?.kind === "build" ? step.targetCellIndices : [];
      const fillings = listFillings(
        reachStep(index).boardState.city.heights,
        viewpoint,
      );
      const decided = targets.map((cellIndex) => [
        ...new Set(fillings.map((heights) => heights[cellIndex])),
      ]);

      expect(decided).toEqual(
        targets.map((cellIndex) => [solution[cellIndex]]),
      );
    },
  );

  test("高さ4の所を選ぶ手順は、数字だけでも同じ列の高さ4だけでも決まらないこと", () => {
    const { heights } = reachStep(placementStepIndex).boardState.city;
    const step = steps[placementStepIndex];
    const candidates = step?.kind === "build" ? step.cellIndices : [];

    const withoutDuplicate = candidates.filter(
      (cellIndex) =>
        listDuplicatedSkyscrapers(board.size, heights.with(cellIndex, 4))
          .length === 0,
    );

    expect(candidates).toHaveLength(3);
    expect(withoutDuplicate).toHaveLength(2);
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

    const height = getSkyscrapersTutorialCueHeight(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
    );

    expect(height).toBe(3);
  });

  test("外の数字を押す手順では、押した所から見えるビルを光らせること", () => {
    const { viewpoint } = reachStep(viewStepIndex + 1).boardState;

    expect(
      isSameSkyscrapersViewpoint(viewpoint, { side: "left", index: 0 }),
    ).toBe(true);
  });
});

describe("手順に合わない高さを建てたとき", () => {
  const violationCases: [string, Progress, string, string][] = [
    [
      "同じ行に同じ高さを建てた",
      perform(reachStep(uniqueStepIndex), build(1, 3)),
      "同じ行に\n高さ3のビルが2棟あります",
      "別の高さを押すと建て替えられます",
    ],
    [
      "数字と合わない並びで列を埋めた",
      perform(reachStep(orderStepIndex), [...build(8, 2), ...build(12, 1)]),
      "下の2から見えるビルが\n3棟になっています",
      "別の高さを押すと建て替えられます",
    ],
    [
      "同じ列に高さ4があるマスに高さ4を建てた",
      perform(reachStep(placementStepIndex), build(15, 4)),
      "同じ列に\n高さ4のビルが2棟あります",
      "4をもう一度押すとビルが消えます",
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
      "手前に低いビルを建てた",
      perform(reachStep(hiddenStepIndex), build(4, 1)),
      "このままだと左の1から\n2棟以上見えます",
    ],
    [
      "2棟のうち1棟目の高さが違う",
      perform(reachStep(orderStepIndex), build(12, 1)),
      "このままだと下の2から\n3棟見えます",
    ],
    [
      "高さ4を手前に建てた",
      perform(reachStep(placementStepIndex), build(13, 4)),
      "このままだと左の3から\n2棟しか見えません",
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

  test("高さ4を建て直すまで、直すビルだけを示すこと", () => {
    const progress = perform(reachStep(placementStepIndex), [
      ...build(13, 4),
      { type: "select", cellIndex: 14 },
    ]);

    const cells = getCueCells(progress);
    const height = getSkyscrapersTutorialCueHeight(
      getTutorialSituation(skyscrapersTutorial, progress),
      progress.boardState,
    );

    expect(cells).toEqual([13]);
    expect(height).toBeNull();
  });

  test("先に高さ4を2棟建てても、違うほうを消すと手順が終わること", () => {
    const progress = perform(reachStep(placementStepIndex), [
      ...build(13, 4),
      ...build(14, 4),
      ...build(13, 4),
    ]);

    expect(progress.stepIndex).toBe(steps.length);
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
    const { solved, headlines } = followHints(freePlay);

    expect(solved.phase).toBe("solved");
    expect(headlines).toEqual(
      expect.arrayContaining([
        "印の空き地に建てられる高さは\n1つだけです",
        "この列で高さ4のビルを\n建てられる空き地は1つだけです",
        "左の3から3棟見えるように\n残りを建てます",
      ]),
    );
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
    const wrong = perform(freePlay, build(5, 3));

    const hint = getHint(wrong);

    expect(wrong.violated).toBe(false);
    expect(hint?.cellIndex).toBe(5);
    expect(hint?.message.headline).toBe("印のビルの高さが違います");
  });

  test("見ている行の外のマスを選ぶと、光を消すこと", () => {
    const progress = perform(freePlay, [
      { type: "view", viewpoint: { side: "left", index: 0 } },
      { type: "select", cellIndex: 5 },
    ]);

    expect(progress.boardState.viewpoint).toBeNull();
  });
});
