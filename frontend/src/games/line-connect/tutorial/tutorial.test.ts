import {
  getLineConnectNeighborCell,
  lineConnectDirections,
} from "@/games/line-connect/puzzle/board";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import {
  createConnectedLineConnectLine,
  createInitialLineConnectLines,
  haveSameLineConnectCells,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  _private,
  countLineConnectTutorialSolvedLines,
  findLineConnectTutorialHint,
  getLineConnectTutorialLeftoverMarks,
  getLineConnectTutorialReasonCells,
  getLineConnectTutorialStepMarks,
  type LineConnectTutorialAction,
  type LineConnectTutorialBoardState,
  type LineConnectTutorialRuleId,
  lineConnectTutorial,
  lineConnectTutorialBoard,
} from "@/games/line-connect/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  LineConnectTutorialRuleId,
  LineConnectTutorialBoardState
>;

const { solution, findObstruction } = _private;
const board = lineConnectTutorialBoard;

//  0  1  2  3  4
//  5  6  7  8  9
// 10 11 12 13 14
// 15 16 17 18 19
// 20 21 22 23 24
const playing = finishTutorialIntro(startTutorial(lineConnectTutorial));

function perform(
  progress: Progress,
  actions: readonly LineConnectTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(lineConnectTutorial, current, action),
    progress,
  );
}

function press(cells: readonly number[]): LineConnectTutorialAction[] {
  const [pressed, ...rest] = cells;
  return [
    { type: "begin", cell: pressed! },
    ...rest.map(
      (to, index): LineConnectTutorialAction => ({
        type: "trace",
        steps: [{ from: cells[index]!, to, horizontalFirst: true }],
      }),
    ),
  ];
}

function drag(progress: Progress, cells: readonly number[]): Progress {
  return perform(progress, [...press(cells), { type: "end" }]);
}

function drawSolution(count: number): Progress {
  return solution.slice(0, count).reduce(drag, playing);
}

function getMessage(progress: Progress) {
  return getTutorialMessage(lineConnectTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function connectSolution(count: number): LineConnectLines {
  return createInitialLineConnectLines(board).map((empty, line) =>
    line < count ? createConnectedLineConnectLine(solution[line]!) : empty,
  );
}

/** ほかの丸とつないだ線を避けて、`line` の丸どうしをつなぐ道筋すべて。 */
function listRoutes(line: number, connectedCount: number): number[][] {
  const [start, goal] = board.pairs[line]!;
  const blocked = new Set([
    ...solution.slice(0, connectedCount).flat(),
    ...board.pairs.flat().filter((cell) => cell !== start && cell !== goal),
  ]);
  function extend(path: readonly number[]): number[][] {
    const head = path.at(-1)!;
    if (head === goal) {
      return [[...path]];
    }
    return lineConnectDirections.flatMap((direction) => {
      const next = getLineConnectNeighborCell(board, head, direction);
      return next === null || blocked.has(next) || path.includes(next)
        ? []
        : extend([...path, next]);
    });
  }
  return extend([start]);
}

function countCompletions(
  lines: LineConnectLines,
  line: number,
  used: ReadonlySet<number>,
): number {
  if (line === board.pairs.length) {
    return isLineConnectSolved(board, lines) ? 1 : 0;
  }
  return listRoutes(line, 0)
    .filter((route) => route.every((cell) => !used.has(cell)))
    .reduce(
      (count, route) =>
        count +
        countCompletions(
          lines.with(line, createConnectedLineConnectLine(route)),
          line + 1,
          new Set([...used, ...route]),
        ),
      0,
    );
}

describe("チュートリアルの盤面", () => {
  test("ゴールの盤面が決まりを全部満たし、ほかの完成形が無いこと", () => {
    const { drawing } = lineConnectTutorial.goal();
    const completions = countCompletions(
      createInitialLineConnectLines(board),
      0,
      new Set(),
    );

    expect(isLineConnectSolved(board, drawing.lines)).toBe(true);
    expect(completions).toBe(1);
  });

  test("引き方を教える手順の線は、どう引いてもゴールの盤面と一致すること", () => {
    const routes = listRoutes(0, 0);

    expect(routes).toEqual([solution[0]]);
  });

  test.each([
    ["マスを残さない手順", 1],
    ["2マスにつながるマスの手順", 2],
    ["交わらない手順", 3],
    ["手を離した後", 4],
  ])(
    "%sでは、道筋が2通り以上あり、伝えたルールに合うのはゴールの盤面だけであること",
    (_, line) => {
      const routes = listRoutes(line, line);
      const fitting = routes.filter((route) => {
        const { cells, separatedLine } = findObstruction(
          connectSolution(line).with(
            line,
            createConnectedLineConnectLine(route),
          ),
        );
        return cells.length === 0 && separatedLine === null;
      });

      expect(routes.length).toBeGreaterThan(1);
      expect(fitting).toEqual([solution[line]]);
    },
  );

  test("手順の線を引き終えた盤面は、残りのマスをどれも行き止まりにしないこと", () => {
    const obstructions = solution.map((_, index) =>
      findObstruction(connectSolution(index + 1)),
    );

    expect(obstructions).toEqual(
      solution.map(() => ({ cells: [], separatedLine: null })),
    );
  });

  test("交わらない手順では、いちばん近い道筋がほかの線と交わること", () => {
    const crossing = listRoutes(3, 0).toSorted(
      (left, right) => left.length - right.length,
    )[0]!;

    expect(crossing.some((cell) => solution[2]!.includes(cell))).toBe(true);
  });

  test("手を離した後にも、角のマスを通すかを決めること", () => {
    const corners = [0, 4, 20, 24];
    const missingCorner = listRoutes(4, 4).filter(
      (route) => !route.some((cell) => corners.includes(cell)),
    );

    expect(solution[4]!.some((cell) => corners.includes(cell))).toBe(true);
    expect(missingCorner.length).toBeGreaterThan(0);
  });
});

describe("手を引く間", () => {
  test("手順どおりに1本ずつつなぐと、次の手順、手を離す所、完成へ進むこと", () => {
    const stepIndexes = [1, 2, 3, 4].map(
      (count) => drawSolution(count).stepIndex,
    );

    expect(stepIndexes).toEqual([1, 2, 3, 4]);
    expect(drawSolution(5).phase).toBe("solved");
  });

  test.each([
    ["もう一方の丸から反対向きに引く", [solution[0]!.toReversed()]],
    [
      "途中で離して続きを引く",
      [
        [0, 5],
        [5, 10],
      ],
    ],
    [
      "両方の丸から引いてつなぐ",
      [
        [0, 5],
        [10, 5],
      ],
    ],
    ["丸を押してから隣のマスを1つずつ押す", [[0], [5], [10]]],
  ])("%s手でも、手順を終えられること", (_, strokes) => {
    const progress = strokes.reduce(drag, playing);

    expect(progress.stepIndex).toBe(1);
  });

  test("選んだ丸から、矢印の向きへ延ばして手順を終えられること", () => {
    const progress = perform(drag(playing, [0]), [
      { type: "move", direction: "down" },
      { type: "move", direction: "down" },
    ]);

    expect(progress.stepIndex).toBe(1);
  });

  test.each([
    ["ほかの数字の丸", playing, [6, 7]],
    ["空いたマス", playing, [12, 17]],
    ["つなぎ終えた線", drawSolution(1), [5, 6]],
  ])("%sからは引き始めず、進行を変えないこと", (_, progress, cells) => {
    const after = drag(progress, cells);

    expect(after).toBe(progress);
  });

  test("交わらないルールを伝える前は、つなぎ終えた線を横切らせないこと", () => {
    const after = drag(drawSolution(1), [15, 10]);

    expect(after.violated).toBe(false);
    expect(after.boardState.drawing.lines[0]).toEqual([[0, 5, 10], []]);
  });

  test("近道でつなぐと、残るマスの数を伝え、残るマスに印を付けること", () => {
    const shortcut = drag(drawSolution(1), [15, 16]);
    const situation = getTutorialSituation(lineConnectTutorial, shortcut);

    expect(shortcut.stepIndex).toBe(1);
    expect(getMessage(shortcut).headline).toBe("空いたマスが2つ残ります");
    expect(
      getLineConnectTutorialLeftoverMarks(situation, shortcut.boardState),
    ).toEqual([20, 21]);
  });

  test("近道でつないだ後に引き直すと、手順を終えられること", () => {
    const shortcut = drag(drawSolution(1), [15, 16]);
    const redrawn = drag(shortcut, solution[1]!);

    expect(redrawn.stepIndex).toBe(2);
    expect(redrawn.violated).toBe(false);
  });

  test("ほかの丸どうしをさえぎってつなぐと、さえぎった数字を伝えること", () => {
    const separated = drag(drawSolution(2), [6, 11, 12, 7, 2, 3, 4, 9, 8]);

    expect(getMessage(separated).headline).toBe(
      "4の丸どうしが\n線でさえぎられました",
    );
  });

  describe("ほかの線を横切った場合", () => {
    const before = drawSolution(3);
    const crossing = perform(before, press([1, 2, 7]));

    test("なぞっている間は、本番と同じく線を切って見せ、交わる線を伝えること", () => {
      expect(crossing.boardState.notice).toMatchObject({ change: "cut" });
      expect(getMessage(crossing)).toEqual({
        headline: "3の線と交わります",
        detail: "3の線をよけてなぞります",
      });
    });

    test("戻ってよければ、伝えるのをやめること", () => {
      const avoided = perform(crossing, [
        {
          type: "trace",
          steps: [{ from: 7, to: 2, horizontalFirst: true }],
        },
      ]);

      expect(avoided.violated).toBe(false);
    });

    test.each([
      ["交わったまま離す", [1, 2, 7]],
      ["交わったままつなぐ", [1, 2, 7, 12, 13]],
    ])("%sと、線を元に戻し、伝え続けること", (_, cells) => {
      const after = drag(before, cells);

      expect(after.boardState.drawing.lines).toEqual(
        before.boardState.drawing.lines,
      );
      expect(getMessage(after).headline).toBe("3の線と交わります");
    });
  });
});

describe("手を離した後", () => {
  const free = drawSolution(4);

  test("近道で全部つなぐと、完成にせず、残ったマスの数を伝えること", () => {
    const leftover = drag(free, [22, 23]);

    expect(leftover.phase).toBe("playing");
    expect(getMessage(leftover).headline).toBe("空いたマスが4つ残ります");
  });

  test("ほかの線を横切ると、本番と同じく線が切れたままになり、切れた線を伝えること", () => {
    const cut = drag(free, [22, 17, 12]);

    expect(cut.boardState.drawing.lines[2]).not.toEqual([solution[2], []]);
    expect(getMessage(cut).headline).toBe("3の線が切れました");
  });

  test("空いたマスからは、しつけ糸を引き始めないこと", () => {
    const after = drag(free, [18, 19]);

    expect(after).toBe(free);
  });

  test("手がかりは、2マスにつながるマスから先に示すこと", () => {
    const hint = findLineConnectTutorialHint(free.boardState);

    expect(hint).toMatchObject({
      cell: 17,
      message: {
        headline: "このマスを通る線は\n右と下の2マスにつながります",
      },
    });
  });

  test("切れた線があれば、その線の手がかりを先に示すこと", () => {
    const hint = findLineConnectTutorialHint(
      drag(free, [22, 17, 12]).boardState,
    );

    expect(hint?.message.detail ?? hint?.message.headline).toContain(
      "3の丸どうし",
    );
  });
});

describe("getLineConnectTutorialStepMarks", () => {
  test.each([
    [
      "引き方の手順は、引き始める丸に向きを添えて、もう一方の丸と",
      playing,
      [
        { cell: 0, swipe: "down" },
        { cell: 10, swipe: null },
      ],
    ],
    [
      "丸から引き始めた後は、もう一方の丸だけ",
      drag(playing, [0, 5]),
      [{ cell: 10, swipe: null }],
    ],
    [
      "決め手のマスがある手順は、そのマスだけ",
      drawSolution(2),
      [{ cell: 11, swipe: null }],
    ],
    ["手を離した後は、どこにも", drawSolution(4), []],
  ])("%s印を付けること", (_, progress, expected) => {
    const marks = getLineConnectTutorialStepMarks(
      getTutorialSituation(lineConnectTutorial, progress),
      progress.boardState,
    );

    expect(marks).toEqual(expected);
  });
});

describe("getLineConnectTutorialReasonCells", () => {
  test("決め手のマスと、その隣と、つなぐ丸を、引き始めるまで見せること", () => {
    const [before, after] = [
      drawSolution(2),
      drag(drawSolution(2), [6, 11]),
    ].map((progress) =>
      getLineConnectTutorialReasonCells(
        getTutorialSituation(lineConnectTutorial, progress),
        progress.boardState,
      ).toSorted((left, right) => left - right),
    );

    expect(before).toEqual([6, 8, 10, 11, 12, 16]);
    expect(after).toEqual([]);
  });
});

describe("countLineConnectTutorialSolvedLines", () => {
  test("ゴールの盤面と同じ道筋でつないだ線だけを数えること", () => {
    const counts = [
      drawSolution(2),
      drag(drawSolution(1), [15, 16]),
      drag(drawSolution(1), [15, 20]),
    ].map(({ boardState }) => countLineConnectTutorialSolvedLines(boardState));

    expect(counts).toEqual([2, 1, 1]);
  });

  test("ゴールの盤面の線は、丸の並びと同じ向きで持つこと", () => {
    const matches = solution.every((route, line) =>
      haveSameLineConnectCells([route[0]!, route.at(-1)!], board.pairs[line]!),
    );

    expect(matches).toBe(true);
  });
});
