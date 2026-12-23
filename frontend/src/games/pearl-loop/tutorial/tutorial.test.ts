import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
} from "@/games/pearl-loop/puzzle/rules";
import {
  findPearlLoopTutorialHint,
  findPearlLoopTutorialViolationFixEdge,
  getPearlLoopTutorialBoardStatus,
  getPearlLoopTutorialProgressRatio,
  type PearlLoopTutorialAction,
  pearlLoopTutorial,
  pearlLoopTutorialBoard,
} from "@/games/pearl-loop/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const board = pearlLoopTutorialBoard;
const solution = pearlLoopTutorial.goal().session.puzzleState;

function edgeBetween(one: number, other: number): number {
  const edge = findPearlLoopEdgeBetween(board, one, other);
  if (edge === null) {
    throw new RangeError(`隣り合わないマス: ${one}, ${other}`);
  }
  return edge;
}

function trace(...cells: readonly number[]): PearlLoopTutorialAction[] {
  const [start = 0, ...rest] = cells;
  return [
    { type: "begin-stroke", cell: start },
    ...rest.map((cell) => ({ type: "move-stroke", cell }) as const),
    { type: "end-stroke" },
  ];
}

const started = finishTutorialIntro(startTutorial(pearlLoopTutorial));

function performAll(
  actions: readonly PearlLoopTutorialAction[],
  progress = started,
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pearlLoopTutorial, current, action),
    progress,
  );
}

type Progress = typeof started;

function getEdgeStates({ boardState }: Progress): PearlLoopEdgeStates {
  return boardState.session.puzzleState;
}

/** 手順の番号の順に、その手順を始めた所。最後は、手を離した所。 */
const stepStarts = [
  0,
  ...pearlLoopTutorial.steps.map((_, index) => index + 1),
].map((count) =>
  performAll(
    pearlLoopTutorial.steps
      .slice(0, count)
      .flatMap(({ path }) => trace(...path)),
  ),
);
const handedOver = stepStarts.at(-1)!;
const [, blackStep, whiteStep, loopStep, readingStep] = stepStarts as [
  Progress,
  Progress,
  Progress,
  Progress,
  Progress,
];

function getHeadline(progress: Progress): string {
  return getTutorialMessage(pearlLoopTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

type KnownRules = { branching: boolean; loop: boolean };

const everyRule: KnownRules = { branching: true, loop: true };

function isAllowed(
  edgeStates: PearlLoopEdgeStates,
  { branching, loop }: KnownRules,
): boolean {
  const { pearlStates, branchingCells, prematureLoops } = inspectPearlLoopBoard(
    board,
    edgeStates,
  );
  return (
    (!branching || branchingCells.length === 0) &&
    (!loop || prematureLoops.length === 0) &&
    pearlStates.every(
      (state, cell) =>
        state !== "broken" ||
        (!branching &&
          listPearlLoopThreadDirections(board, edgeStates, cell).length > 2),
    )
  );
}

type Leg = {
  direction: PearlLoopDirection;
  straight: boolean;
  edges: number[];
};

/** 真珠から2方向へ、すぐ隣のマスとその先まで引いた糸の、決まりに合う通り方。 */
function listPassages(
  edgeStates: PearlLoopEdgeStates,
  cell: number,
  rules = everyRule,
): number[][] {
  const pearl = board.pearls[cell];
  const legs = pearlLoopDirections.flatMap(function listLegs(direction): Leg[] {
    const neighbor = getPearlLoopNeighborCell(board, cell, direction);
    return neighbor === null
      ? []
      : pearlLoopDirections.flatMap(function extend(next): Leg[] {
          const end = getPearlLoopNeighborCell(board, neighbor, next);
          return end === null || end === cell
            ? []
            : [
                {
                  direction,
                  straight: next === direction,
                  edges: [
                    edgeBetween(cell, neighbor),
                    edgeBetween(neighbor, end),
                  ],
                },
              ];
        });
  });
  const vertical = legs.filter(({ direction }) =>
    ["up", "down"].includes(direction),
  );

  function fitsPearl(one: Leg, other: Leg): boolean {
    const turned = vertical.includes(one) !== vertical.includes(other);
    return pearl === "black"
      ? turned && one.straight && other.straight
      : !turned && !(one.straight && other.straight);
  }

  return legs
    .flatMap((one, index) =>
      legs
        .slice(index + 1)
        .filter(
          (other) => other.direction !== one.direction && fitsPearl(one, other),
        )
        .map((other) => [...one.edges, ...other.edges]),
    )
    .filter((edges) =>
      isAllowed(
        edges.reduce<PearlLoopEdgeStates>(
          (states, edge) => states.with(edge, "thread"),
          edgeStates,
        ),
        rules,
      ),
    );
}

function listDecidedEdges(passages: readonly number[][]): number[] {
  const [first = [], ...others] = passages;
  return first.filter((edge) =>
    others.every((passage) => passage.includes(edge)),
  );
}

/** 糸の先から、決まりに合わせて進める境目。 */
function listExits(edgeStates: PearlLoopEdgeStates, cell: number): number[] {
  return pearlLoopDirections.flatMap(function getExit(direction) {
    const neighbor = getPearlLoopNeighborCell(board, cell, direction);
    if (neighbor === null) {
      return [];
    }
    const edge = edgeBetween(cell, neighbor);
    return edgeStates[edge] === null &&
      isAllowed(edgeStates.with(edge, "thread"), everyRule)
      ? [edge]
      : [];
  });
}

function findNextDecidedEdges(edgeStates: PearlLoopEdgeStates): number[] {
  const cells = [...board.pearls.keys()];
  return cells.flatMap(function readCell(cell) {
    const decided =
      board.pearls[cell] === null
        ? []
        : listDecidedEdges(listPassages(edgeStates, cell));
    const exits =
      listPearlLoopThreadDirections(board, edgeStates, cell).length === 1
        ? listExits(edgeStates, cell)
        : [];
    return [...decided, ...(exits.length === 1 ? exits : [])].filter(
      (edge) => edgeStates[edge] === null,
    );
  });
}

describe("チュートリアルの盤面", () => {
  test("ゴールの盤面が、本番の判定でクリアになること", () => {
    const solved = isPearlLoopSolved(board, solution);

    expect(solved).toBe(true);
  });

  test("手順の糸が、どれもゴールの盤面の糸であること", () => {
    const strayEdges = pearlLoopTutorial.steps.flatMap(({ path }) =>
      path
        .slice(1)
        .map((cell, index) => edgeBetween(path[index]!, cell))
        .filter((edge) => solution[edge] !== "thread"),
    );

    expect(strayEdges).toEqual([]);
  });

  test("手順を順に終えるたびに、まだ伝えていない決まりにも反しないこと", () => {
    const allowed = stepStarts.map((progress) =>
      isAllowed(getEdgeStates(progress), everyRule),
    );

    expect(allowed).toEqual(stepStarts.map(() => true));
  });

  test.each([
    ["黒い真珠", blackStep, 31, whiteStep],
    ["白い真珠", whiteStep, 33, loopStep],
    ["枝分かれさせない", loopStep, 13, readingStep],
    ["塞がった隣を見る", readingStep, 6, handedOver],
  ])(
    "%s の手順の真珠の通し方が、決まりから1つに決まること",
    (_, before, pearl, after) => {
      const passages = listPassages(getEdgeStates(before), pearl);

      expect(passages).toHaveLength(1);
      expect(
        passages[0]!.every((edge) => getEdgeStates(after)[edge] === "thread"),
      ).toBe(true);
    },
  );

  test.each([
    ["枝分かれさせない", loopStep, 13],
    ["塞がった隣を見る", readingStep, 6],
    ["手を離した後の右の端の白い真珠", handedOver, 17],
  ])(
    "%s 所は、枝分かれを見なければ通し方が2つ以上あること",
    (_, before, pearl) => {
      const passages = listPassages(getEdgeStates(before), pearl, {
        branching: false,
        loop: true,
      });

      expect(passages.length).toBeGreaterThan(1);
    },
  );

  test("手を離した後の黒い真珠は、輪が早く閉じることを見て初めて、曲げる向きが決まること", () => {
    const edgeStates = getEdgeStates(handedOver);

    const counts = [false, true].map(
      (loop) => listPassages(edgeStates, 16, { branching: true, loop }).length,
    );

    expect(counts).toEqual([2, 1]);
  });

  test("手を離した後は、真珠1つの通し方と糸の先を見るだけで、残りの糸が全部決まること", () => {
    let edgeStates = getEdgeStates(handedOver);
    for (;;) {
      const decided = findNextDecidedEdges(edgeStates);
      if (decided.length === 0) {
        break;
      }
      edgeStates = edgeStates.with(decided[0]!, "thread");
    }

    expect(edgeStates).toEqual(solution);
  });
});

describe("手を引いている間", () => {
  test("手順の糸を引くと次の手順へ進み、手順のルールを手に入れること", () => {
    const earned = stepStarts.map(({ stepIndex, earnedRuleIds }) => [
      stepIndex,
      earnedRuleIds,
    ]);

    expect(earned).toEqual([
      [0, []],
      [1, ["black"]],
      [2, ["black", "white"]],
      [3, ["black", "white", "loop"]],
      [4, ["black", "white", "loop"]],
      [5, ["black", "white", "loop"]],
    ]);
  });

  test("引いてある糸の手前からなぞっても、その糸を消さずに続きを引けること", () => {
    const progress = performAll(trace(18, 19, 25, 31, 32, 33), blackStep);

    expect(progress.stepIndex).toBe(2);
    expect(getEdgeStates(progress)).toEqual(getEdgeStates(whiteStep));
  });

  test("手順の糸の一部だけを引いて離しても、引いた糸を残すこと", () => {
    const progress = performAll(trace(25, 31, 32), blackStep);

    expect(progress.boardState.offStep).toBe(false);
    expect(getEdgeStates(progress)[edgeBetween(31, 32)]).toBe("thread");
  });

  test.each([
    [
      "順回り",
      [18, 19, 25, 31, 32, 33, 34, 28, 22, 23, 17, 11, 5, 4, 10, 16, 15, 14],
    ],
    ["逆回り", [19, 18, 12, 6, 0, 1, 7, 13, 14, 15, 16, 10, 4, 5, 11, 17]],
  ])(
    "答えの輪を%sに一筆でなぞっても、手順の糸だけを引いて次の手順で止めること",
    (_, cells) => {
      const progress = performAll(trace(...cells, 19, 25));

      expect(progress.phase).toBe("playing");
      expect(progress.stepIndex).toBeLessThanOrEqual(1);
      expect(progress.boardState.session.status).toBe("playing");
    },
  );

  test.each([
    ["真珠を避けて印のマスまで引く", trace(25, 26, 32, 33), blackStep],
    ["手順に無い境目を押す", [{ type: "tap", edge: 0 }] as const, blackStep],
    ["前の手順の糸をなぞって消す", trace(18, 19), blackStep],
    ["離れた所に引く", trace(3, 4), loopStep],
  ])(
    "%s と、離したときに元に戻し、今の手順で何をするかを言えるようにすること",
    (_, actions, before) => {
      const progress = performAll(actions, before);

      const { offStep, offStepCount, returned } = progress.boardState;

      expect(getEdgeStates(progress)).toEqual(getEdgeStates(before));
      expect({ offStep, offStepCount, returned }).toEqual({
        offStep: true,
        offStepCount: before.boardState.offStepCount + 1,
        returned: true,
      });
    },
  );

  test("戻した後は、盤面が変わるまで、触っても離しても戻したことを覚えておくこと", () => {
    const returned = performAll(trace(3, 4), loopStep);

    const touched = performAll(trace(3), returned);
    const drawn = performAll(trace(1, 7), touched);

    expect(touched.boardState.offStep).toBe(true);
    expect(drawn.boardState.offStep).toBe(false);
  });

  test.each([
    [
      "黒い真珠のすぐ隣で曲げる",
      trace(25, 31, 32, 26),
      blackStep,
      "黒い真珠のすぐ隣のマスで\n糸が曲がっています",
    ],
    [
      "白い真珠で曲げる",
      trace(33, 27, 28),
      whiteStep,
      "白い真珠で糸が曲がっています",
    ],
    [
      "糸のあるマスへ枝分かれさせる",
      trace(7, 13, 19),
      loopStep,
      "糸が枝分かれしています",
    ],
  ])(
    "伝えた決まりを破って %s と、糸を残し、どのルールに当たったかを言うこと",
    (_, actions, before, headline) => {
      const progress = performAll(actions, before);

      expect(progress.violated).toBe(true);
      expect(getEdgeStates(progress)).not.toEqual(getEdgeStates(before));
      expect(getHeadline(progress)).toBe(headline);
    },
  );

  test("違反の糸を消すと、残った手順の外の糸も一緒に消し、手順に無い手とは言わないこと", () => {
    const broken = performAll(trace(25, 31, 32, 26, 20), blackStep);

    const fixed = performAll(
      [{ type: "tap", edge: edgeBetween(32, 26) }],
      broken,
    );

    expect(broken.violated).toBe(true);
    expect(fixed.violated).toBe(false);
    expect(fixed.boardState.offStep).toBe(false);
    expect(
      getEdgeStates(fixed).filter(
        (state, edge) => state === "thread" && solution[edge] !== "thread",
      ),
    ).toEqual([]);
  });

  test("キーボードだけでも、全部の手順を終えられること", () => {
    const actions = pearlLoopTutorial.steps.flatMap(({ path }) =>
      path
        .slice(1)
        .map((cell, index) => edgeBetween(path[index]!, cell))
        .map((edge) => ({ type: "cycle", edge }) as const),
    );

    const progress = performAll(actions);

    expect(progress.stepIndex).toBe(pearlLoopTutorial.steps.length);
    expect(getEdgeStates(progress)).toEqual(getEdgeStates(handedOver));
  });

  test("キーボードで手順の糸をもう一度変えると、×にせずに消すこと", () => {
    const edge = edgeBetween(18, 19);
    const cycle = { type: "cycle", edge } as const;

    const progress = performAll([cycle, cycle]);

    expect(getEdgeStates(progress)[edge]).toBeNull();
    expect(progress.boardState.offStep).toBe(false);
  });
});

describe("手を離した後", () => {
  test("残りの糸をなぞって輪を閉じると、解き終えること", () => {
    const progress = performAll(
      trace(15, 16, 10, 4, 5, 11, 17, 23, 22, 28),
      handedOver,
    );

    expect(progress.phase).toBe("solved");
    expect(getPearlLoopTutorialProgressRatio(progress.boardState)).toBe(1);
  });

  test("答えと違うだけの糸は、戻さず、違反とも言わないこと", () => {
    const progress = performAll(trace(3, 9), handedOver);

    expect(getEdgeStates(progress)[edgeBetween(3, 9)]).toBe("thread");
    expect(progress.violated).toBe(false);
  });

  test.each([
    ["枝分かれ", trace(13, 19), "糸が枝分かれしています", [13, 19]],
    [
      "まっすぐ通した黒い真珠",
      trace(15, 16, 17),
      "黒い真珠で糸が曲がっていません",
      [16, 17],
    ],
    [
      "すぐ隣で曲げた黒い真珠",
      trace(15, 16, 10, 9),
      "黒い真珠のすぐ隣のマスで\n糸が曲がっています",
      [10, 9],
    ],
    [
      "前も次も曲げない白い真珠",
      trace(5, 11, 17, 23, 29),
      "白い真珠のすぐ前でも次でも\n糸が曲がっていません",
      [23, 29],
    ],
    [
      "早く閉じた輪",
      trace(15, 16, 22, 28),
      "全部の真珠を通る前に輪が閉じています",
      [16, 22],
    ],
  ])(
    "%sを、どのルールに当たったかで言い、直す糸を示すこと",
    (_, stroke, headline, [one, other]) => {
      const progress = performAll(stroke, handedOver);
      const situation = getTutorialSituation(pearlLoopTutorial, progress);

      const fixEdge = findPearlLoopTutorialViolationFixEdge(
        situation,
        progress.boardState,
      );

      expect(progress.violated).toBe(true);
      expect(getHeadline(progress)).toBe(headline);
      expect(fixEdge).toBe(edgeBetween(one!, other!));
    },
  );

  test("輪のほかに残った糸を、どの糸かを示して言うこと", () => {
    const progress = performAll(
      [...trace(3, 9), ...trace(15, 16, 10, 4, 5, 11, 17, 23, 22, 28)],
      handedOver,
    );
    const situation = getTutorialSituation(pearlLoopTutorial, progress);

    const fixEdge = findPearlLoopTutorialViolationFixEdge(
      situation,
      progress.boardState,
    );

    expect(getHeadline(progress)).toBe("輪につながっていない糸が残っています");
    expect(fixEdge).toBe(edgeBetween(3, 9));
  });
});

describe("getPearlLoopTutorialBoardStatus", () => {
  test("まだ示していないルールの真珠を、合ったとも破ったとも知らせないこと", () => {
    const { pearlStates } = getPearlLoopTutorialBoardStatus(
      { earnedRuleIds: ["black"] },
      solution,
    );

    expect(pearlStates.filter((state) => state !== null)).toEqual([
      "pending",
      "satisfied",
      "satisfied",
      "pending",
      "pending",
      "satisfied",
      "pending",
    ]);
  });
});

describe("findPearlLoopTutorialHint", () => {
  test("残りの糸を引くたびに、次に通し方が決まる所を示すこと", () => {
    const strokes = [trace(15, 16, 10, 4), trace(4, 5, 11, 17, 23, 22)];
    const boards = [0, 1, 2].map((count) =>
      performAll(strokes.slice(0, count).flat(), handedOver),
    );

    const hintedCells = boards.map(({ boardState }) =>
      findPearlLoopTutorialHint(boardState)?.cues.map(({ cell }) => cell),
    );

    expect(hintedCells).toEqual([[16], [17], [22, 28]]);
  });

  test("答えに無い糸があれば、その糸を示すこと", () => {
    const { boardState } = performAll(trace(3, 9), handedOver);

    const hint = findPearlLoopTutorialHint(boardState);

    expect(hint?.fixEdge).toBe(edgeBetween(3, 9));
  });
});
