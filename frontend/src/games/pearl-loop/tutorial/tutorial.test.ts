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
  getPearlLoopTutorialStepGuide,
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

function press(edge: number): PearlLoopTutorialAction {
  return { type: "press-edge", edge, button: "primary" };
}

function mark(edge: number): PearlLoopTutorialAction {
  return { type: "press-edge", edge, button: "secondary" };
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
    [
      "黒い真珠の手順は、黒の決まり",
      blackStep,
      31,
      { branching: false, loop: false },
      whiteStep,
    ],
    [
      "白い真珠の手順は、糸の先から続けて引くなら、白の決まり",
      whiteStep,
      33,
      { branching: true, loop: false },
      loopStep,
    ],
    [
      "枝分かれさせない手順は、3つの決まり",
      loopStep,
      13,
      everyRule,
      readingStep,
    ],
    [
      "塞がった隣を見る手順は、3つの決まり",
      readingStep,
      6,
      everyRule,
      handedOver,
    ],
  ])(
    "%s だけで、真珠の通し方が1つに決まること",
    (_, before, pearl, rules, after) => {
      const passages = listPassages(getEdgeStates(before), pearl, rules);

      expect(passages).toHaveLength(1);
      expect(
        passages[0]!.every((edge) => getEdgeStates(after)[edge] === "thread"),
      ).toBe(true);
    },
  );

  test.each([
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

  test("手を離した後の糸の先を左へ延ばすと、戻れない所に入ること", () => {
    const edgeStates = getEdgeStates(
      performAll(trace(15, 16, 10, 4), handedOver),
    );
    const reached = new Set([3]);
    for (const cell of reached) {
      for (const direction of pearlLoopDirections) {
        const next = getPearlLoopNeighborCell(board, cell, direction);
        if (
          next !== null &&
          listPearlLoopThreadDirections(board, edgeStates, next).length < 2
        ) {
          reached.add(next);
        }
      }
      reached.delete(4);
    }

    const cells = [...reached].toSorted((one, other) => one - other);

    expect(cells).toEqual([2, 3, 8, 9]);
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
    ["手順に無い境目を押す", [press(0)], blackStep],
    ["前の手順の糸を押す", [press(edgeBetween(18, 19))], blackStep],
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

  test.each([
    ["手順の終わりから先へ続ける", trace(18, 19, 25), started, blackStep],
    ["手順の前から引き始める", trace(12, 18, 19), started, blackStep],
    [
      "次の手順の糸から逆向きに引く",
      trace(34, 33, 32, 31, 25, 19),
      blackStep,
      whiteStep,
    ],
    [
      "決まりを全部伝えた後に、手順の終わりから先へ続ける",
      trace(1, 7, 13, 14, 15, 16),
      loopStep,
      readingStep,
    ],
    [
      "最後の手順の終わりから先へ続ける",
      trace(18, 12, 6, 0, 1, 2),
      readingStep,
      handedOver,
    ],
  ])(
    "%s と、手順の糸だけを残して次の手順へ進み、残さなかったことを知らせること",
    (_, actions, before, after) => {
      const progress = performAll(actions, before);

      const { trimmed, finishedMessage } = progress.boardState;

      expect(progress.stepIndex).toBe(after.stepIndex);
      expect(getEdgeStates(progress)).toEqual(getEdgeStates(after));
      expect(trimmed).toBe(true);
      expect(finishedMessage?.headline).toBe("ここで引く糸だけを残しました");
    },
  );

  test("手順の糸だけを引いて終えると、残さなかった分があるとは言わないこと", () => {
    const trimmed = stepStarts.map(({ boardState }) => boardState.trimmed);

    expect(trimmed).toEqual(stepStarts.map(() => false));
  });

  test.each([
    ["引いた糸の上を戻る", trace(18, 19, 18), started],
    ["前の手順の糸の上へ進む", trace(33, 32, 31, 25, 19, 18), blackStep],
  ])(
    "手順の終わりから %s だけなら、残さなかった分があるとは言わないこと",
    (_, actions, before) => {
      const { trimmed } = performAll(actions, before).boardState;

      expect(trimmed).toBe(false);
    },
  );

  describe("残さなかったことを知らせた後の場合", () => {
    const trimmedProgress = performAll(trace(18, 19, 25));

    test("次に引き始めたら、残さなかった分があるとは言わなくなること", () => {
      const progress = performAll(
        [{ type: "begin-stroke", cell: 19 }],
        trimmedProgress,
      );

      expect(progress.boardState.trimmed).toBe(false);
    });
  });

  test("決まりを全部伝えた後は、先まで続けて引いた正しい糸を残すこと", () => {
    const progress = performAll(trace(13, 14, 15, 16, 10), loopStep);

    const edgeStates = getEdgeStates(progress);

    expect(edgeStates[edgeBetween(15, 16)]).toBe("thread");
    expect(edgeStates[edgeBetween(16, 10)]).toBe("thread");
    expect(progress.boardState.offStep).toBe(false);
  });

  test("後の手順で引く糸まで続けたら、今の手順の糸だけを残し、することを言えるようにすること", () => {
    const progress = performAll(trace(13, 7, 1, 0), loopStep);

    const edgeStates = getEdgeStates(progress);

    expect(edgeStates[edgeBetween(7, 1)]).toBe("thread");
    expect(edgeStates[edgeBetween(1, 0)]).toBeNull();
    expect(progress.boardState.offStep).toBe(true);
  });

  test("残りの糸を先に全部引いてから最後の手順を終えると、解き終えること", () => {
    const progress = performAll(
      [
        ...trace(15, 16, 10, 4, 5, 11, 17, 23, 22, 28),
        ...trace(18, 12, 6, 0, 1),
      ],
      readingStep,
    );

    expect(progress.phase).toBe("solved");
  });

  test("マスの真ん中を押すと、盤面を変えずに、することを言えるようにすること", () => {
    const pressed = performAll([{ type: "press-cell" }], loopStep);

    expect(getEdgeStates(pressed)).toBe(getEdgeStates(loopStep));
    expect(pressed.boardState.offStep).toBe(true);
    expect(pressed.boardState.offStepCount).toBe(
      loopStep.boardState.offStepCount + 1,
    );
  });

  test.each([
    ["黒い真珠", blackStep, trace(31, 30), trace(31, 26)],
    ["黒い真珠", blackStep, trace(25, 31, 32), trace(30, 31)],
    ["白い真珠", whiteStep, trace(33, 34), trace(33, 27)],
  ])(
    "まだ伝えていない枝分かれを、%s の違反として見せないこと",
    (_, before, first, second) => {
      const progress = performAll([...first, ...second], before);

      expect(progress.violated).toBe(false);
      expect(progress.boardState.offStep).toBe(true);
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
      "黒い真珠のすぐ前か次のマスで\n糸が曲がっています",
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

  test.each([
    ["離れた境目を押して糸を引く", [press(edgeBetween(3, 9))]],
    ["離れた所に糸を引く", trace(3, 4, 5, 11, 10)],
    ["マスの真ん中を押す", [{ type: "press-cell" }] as const],
  ])(
    "違反が出ている間に %s と、盤面を変えずに、直す所の印で応えること",
    (_, actions) => {
      const broken = performAll(trace(19, 25, 31, 32, 26), blackStep);

      const touched = performAll(actions, broken);

      expect(getEdgeStates(touched)).toEqual(getEdgeStates(broken));
      expect(touched.violated).toBe(true);
      expect(touched.boardState.offStep).toBe(true);
      expect(touched.boardState.violationCount).toBe(
        broken.boardState.violationCount,
      );
    },
  );

  test("違反の糸を押すと消し、残った手順の外の糸も一緒に消し、手順に無い手とは言わないこと", () => {
    const broken = performAll(trace(25, 31, 32, 26, 20), blackStep);

    const fixed = performAll([press(edgeBetween(32, 26))], broken);

    expect(broken.violated).toBe(true);
    expect(fixed.violated).toBe(false);
    expect(fixed.boardState.offStep).toBe(false);
    expect(getEdgeStates(fixed)[edgeBetween(32, 26)]).toBeNull();
    expect(
      getEdgeStates(fixed).filter(
        (state, edge) => state === "thread" && solution[edge] !== "thread",
      ),
    ).toEqual([]);
  });

  test("境目を押すだけでも、全部の手順を終えられること", () => {
    const actions = pearlLoopTutorial.steps.flatMap(({ path }) =>
      path
        .slice(1)
        .map((cell, index) => edgeBetween(path[index]!, cell))
        .map(press),
    );

    const progress = performAll(actions);

    expect(progress.stepIndex).toBe(pearlLoopTutorial.steps.length);
    expect(getEdgeStates(progress)).toEqual(getEdgeStates(handedOver));
  });

  test("前の手順までに引いた糸の上をなぞっても、手順に無い手とは言わないこと", () => {
    const progress = performAll(trace(18, 19), blackStep);

    expect(getEdgeStates(progress)).toEqual(getEdgeStates(blackStep));
    expect(progress.boardState.offStep).toBe(false);
  });

  describe("手順の糸を通す所に×を付けた場合", () => {
    const edge = edgeBetween(31, 32);
    const crossed = performAll([mark(edge)], blackStep);

    test("×を残し、手順に無い手とは言わないこと", () => {
      const { offStep } = crossed.boardState;

      expect(getEdgeStates(crossed)[edge]).toBe("cross");
      expect(offStep).toBe(false);
    });

    test("押すと、×を消すこと", () => {
      const emptied = performAll([press(edge)], crossed);

      expect(getEdgeStates(emptied)[edge]).toBeNull();
    });

    test("×の所をなぞって、手順を終えられること", () => {
      const progress = performAll(trace(19, 25, 31, 32, 33), crossed);

      expect(progress.stepIndex).toBe(2);
      expect(getEdgeStates(progress)).toEqual(getEdgeStates(whiteStep));
    });
  });
});

describe("getPearlLoopTutorialStepGuide", () => {
  function guideAfter(before: Progress, actions: PearlLoopTutorialAction[]) {
    const { boardState, stepIndex } = performAll(actions, before);
    const step = pearlLoopTutorial.steps[stepIndex]!;
    const { message, cues } = getPearlLoopTutorialStepGuide(step, boardState);
    return { step, message, cells: cues.map(({ cell }) => cell) };
  }

  test.each([
    ["何も引いていない", loopStep, [], "message", [13]],
    ["手順に無い糸を戻した", loopStep, trace(3, 9), "offStepMessage", [13]],
    ["黒い真珠の片側だけ", loopStep, trace(13, 14, 15), "halfwayMessage", [13]],
    [
      "白い真珠の片側だけ",
      readingStep,
      trace(18, 12, 6),
      "halfwayMessage",
      [6],
    ],
  ] as const)(
    "%s ときに、次にすることと、着くマスを示すこと",
    (_, before, actions, key, cells) => {
      const guide = guideAfter(before, [...actions]);

      expect(guide.message).toEqual(guide.step[key]);
      expect(guide.cells).toEqual(cells);
    },
  );

  test.each([
    [
      "黒い真珠を通した",
      loopStep,
      trace(7, 13, 14),
      "黒い真珠のすぐ前と次のマスはまっすぐ通します",
      [1, 15],
    ],
    [
      "白い真珠を通して、まだ上で曲げていない",
      readingStep,
      trace(12, 6, 0),
      "真珠の下のマスでは曲げられないので\n上のマスで曲げます",
      [18, 1],
    ],
    [
      "白い真珠を通して、上で曲げ終えた",
      readingStep,
      trace(12, 6, 0, 1),
      null,
      [18],
    ],
  ] as const)(
    "%s 後は、手順に無い手の後でも、残ったマスまで延ばすことを言うこと",
    (_, before, actions, detail, cells) => {
      const guides = [[], [{ type: "press-cell" }], trace(3, 9)] as const;

      const shown = guides.map((extra) => {
        const { message, cells: marked } = guideAfter(before, [
          ...actions,
          ...extra,
        ]);
        return { message, marked };
      });

      const expected = {
        message: { headline: "印のマスまで糸を延ばします", detail },
        marked: cells,
      };
      expect(shown).toEqual([expected, expected, expected]);
    },
  );

  test("手順の糸を通す所に×があれば、なぞると糸に変わることを言うこと", () => {
    const edge = edgeBetween(13, 14);

    const guide = guideAfter(loopStep, [mark(edge)]);

    expect(guide.message).toEqual({
      headline: guide.step.message.headline,
      detail: "×の所もなぞると糸に変わります",
    });
  });

  test("なぞっている間は、触る前の一言のままにすること", () => {
    const [begin, move] = trace(13, 14);

    const guide = guideAfter(loopStep, [begin!, move!]);

    expect(guide.message).toEqual(guide.step.message);
  });

  test("手順を終えたとき、終える前に見せていた一言を覚えておくこと", () => {
    const halved = performAll(trace(13, 14, 15), loopStep);
    const finished = [loopStep, halved].map(
      (progress) =>
        performAll(trace(15, 14, 13, 7, 1), progress).boardState
          .finishedMessage,
    );
    const { message, halfwayMessage } = pearlLoopTutorial.steps[3]!;

    expect(finished).toEqual([message, halfwayMessage]);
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
      "黒い真珠のすぐ前か次のマスで\n糸が曲がっています",
      [10, 9],
    ],
    [
      "前も次も曲げない白い真珠",
      trace(5, 11, 17, 23, 29),
      "白い真珠のすぐ前のマスでも\n次のマスでも糸が曲がっていません",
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
    const strokes = [
      trace(15, 16, 10, 4),
      trace(4, 5),
      trace(5, 11, 17, 23, 22),
    ];
    const boards = [0, 1, 2, 3].map((count) =>
      performAll(strokes.slice(0, count).flat(), handedOver),
    );

    const hintedCells = boards.map(({ boardState }) =>
      findPearlLoopTutorialHint(boardState)?.cues.map(({ cell }) => cell),
    );

    expect(hintedCells).toEqual([[16], [4], [17], [22, 28]]);
  });

  test.each([
    ["黒い真珠を上へ曲げ終えた", trace(16, 10, 4), [15, 16]],
    ["黒い真珠の上の糸が足りない", trace(15, 16, 10), [10, 4]],
    [
      "白い真珠を下のマスで曲げ終えた",
      [...trace(15, 16, 10, 4, 5), ...trace(17, 23, 22)],
      [5, 17],
    ],
  ])(
    "%s 後は、曲げる向きではなく、糸の途切れた所を示すこと",
    (_, actions, cells) => {
      const { boardState } = performAll(actions, handedOver);

      const hint = findPearlLoopTutorialHint(boardState);

      expect(hint?.message.headline).toBe("印の2つのマスの間に糸を引きます");
      expect(hint?.cues.map(({ cell }) => cell)).toEqual(cells);
    },
  );

  test("次に糸を通す所に×があれば、なぞると糸に変わることを言うこと", () => {
    const edge = edgeBetween(15, 16);
    const { boardState } = performAll([mark(edge)], handedOver);

    const hint = findPearlLoopTutorialHint(boardState);

    expect(hint?.message.detail).toBe("×の所もなぞると糸に変わります");
  });

  test("答えに無い糸があれば、その糸を示すこと", () => {
    const { boardState } = performAll(trace(3, 9), handedOver);

    const hint = findPearlLoopTutorialHint(boardState);

    expect(hint?.fixEdge).toBe(edgeBetween(3, 9));
  });
});
