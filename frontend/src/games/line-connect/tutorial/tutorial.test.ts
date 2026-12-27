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
  describeLineConnectTutorialFreePlay,
  findLineConnectTutorialHint,
  getLineConnectTutorialLeftoverCells,
  getLineConnectTutorialMarks,
  getLineConnectTutorialReasonCells,
  isLineConnectTutorialEmptyCell,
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

const { solution, listOpenDirections, listStrandedCells } = _private;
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

function listMarkedCells(progress: Progress): number[] {
  return getLineConnectTutorialMarks(
    getTutorialSituation(lineConnectTutorial, progress),
    progress.boardState,
  ).map(({ cell }) => cell);
}

function connectSolution(count: number): LineConnectLines {
  return createInitialLineConnectLines(board).map((empty, line) =>
    line < count ? createConnectedLineConnectLine(solution[line]!) : empty,
  );
}

/** ほかの丸を避けて、`line` の丸どうしをつなぐ道筋すべて。前の線と交わる道筋も含む。 */
function listRoutes(line: number): number[][] {
  const [start, goal] = board.pairs[line]!;
  const otherTerminals = new Set(
    board.pairs.flat().filter((cell) => cell !== start && cell !== goal),
  );
  function extend(path: readonly number[]): number[][] {
    const head = path.at(-1)!;
    if (head === goal) {
      return [[...path]];
    }
    return lineConnectDirections.flatMap((direction) => {
      const next = getLineConnectNeighborCell(board, head, direction);
      return next === null || otherTerminals.has(next) || path.includes(next)
        ? []
        : extend([...path, next]);
    });
  }
  return extend([start]);
}

function isCrossing(route: readonly number[], line: number): boolean {
  const drawnCells = solution.slice(0, line).flat();
  return route.some((cell) => drawnCells.includes(cell));
}

function countStranded(route: readonly number[], line: number): number {
  return listStrandedCells(
    connectSolution(line).with(line, createConnectedLineConnectLine(route)),
  ).length;
}

/** 前の手順の線をつないだ盤面で、ゴールの盤面と違う道筋が、どのルールに合わないか。 */
function listMisfitRules(line: number): string[] {
  const misfits = listRoutes(line)
    .filter((route) => !haveSameLineConnectCells(route, solution[line]!))
    .map((route) => {
      if (isCrossing(route, line)) {
        return "cross";
      }
      return countStranded(route, line) > 0 ? "cover" : "none";
    });
  return [...new Set(misfits)].toSorted();
}

function countCompletions(
  lines: LineConnectLines,
  line: number,
  used: ReadonlySet<number>,
): number {
  if (line === board.pairs.length) {
    return isLineConnectSolved(board, lines) ? 1 : 0;
  }
  return listRoutes(line)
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
    const routes = listRoutes(0);

    expect(routes).toEqual([solution[0]]);
  });

  test.each([
    ["マスを残さない手順は、マスを残さないルールだけ", 1, ["cover"]],
    ["交わらない手順は、交わらないルールだけ", 2, ["cross"]],
    ["向きが決まるマスの手順は、それまでの2つのルール", 3, ["cover", "cross"]],
    ["手を離した後は、それまでの2つのルール", 4, ["cover", "cross"]],
  ])("%sで、ゴールの盤面と違う道筋がすべて外れること", (_, line, expected) => {
    const rules = listMisfitRules(line);

    expect(rules.length).toBeGreaterThan(0);
    expect(expected).toEqual(expect.arrayContaining(rules));
    expect(rules).toContain(expected[0]);
  });

  test("手順の線を引き終えた盤面は、残りのマスをどれも行き止まりにしないこと", () => {
    const strandedCells = solution.map((_, index) =>
      listStrandedCells(connectSolution(index + 1)),
    );

    expect(strandedCells).toEqual(solution.map(() => []));
  });

  test("交わらない手順では、いちばん近い道筋がほかの線と交わること", () => {
    const nearest = listRoutes(2).toSorted(
      (left, right) => left.length - right.length,
    )[0]!;

    expect(isCrossing(nearest, 2)).toBe(true);
  });

  test("向きが決まるマスの手順では、ふさがっている向きだけを盤面どおりに言い、線を通す向きは言わないこと", () => {
    const step = lineConnectTutorial.steps[3]!;
    const directions = listOpenDirections(
      connectSolution(3),
      step.line,
      step.narrowSpot!.cell,
    );

    expect(directions).toEqual(["up", "left"]);
    expect(step.message).toEqual({
      headline: "右の4の丸の下にある空いたマスは\n右と下がふさがっています",
      detail: "線はマスに入って出るので残りの2つの向きを通ります",
    });
  });

  test("向きが決まるマスを通らない道筋は、そのマスを残すこと", () => {
    const { line, narrowSpot } = lineConnectTutorial.steps[3]!;
    const missing = listRoutes(line).filter(
      (route) => !isCrossing(route, line) && !route.includes(narrowSpot!.cell),
    );

    expect(missing.length).toBeGreaterThan(0);
    expect(missing.every((route) => countStranded(route, line) > 0)).toBe(true);
  });

  test("手を離した後にも、向きが決まる丸とマスから考える所があること", () => {
    const openCounts = [7, 0].map(
      (cell) => listOpenDirections(connectSolution(4), 4, cell).length,
    );

    expect(openCounts).toEqual([1, 2]);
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
        [2, 3],
        [3, 4],
      ],
    ],
    [
      "両方の丸から引いてつなぐ",
      [
        [2, 3],
        [4, 3],
      ],
    ],
    ["丸を押してから隣のマスを1つずつ押す", [[2], [3], [4]]],
  ])("%s手でも、手順を終えられること", (_, strokes) => {
    const progress = strokes.reduce(drag, playing);

    expect(progress.stepIndex).toBe(1);
  });

  test("選んだ丸から、矢印の向きへ延ばして手順を終えられること", () => {
    const progress = perform(drag(playing, [2]), [
      { type: "move", direction: "right" },
      { type: "move", direction: "right" },
    ]);

    expect(progress.stepIndex).toBe(1);
  });

  test.each([
    ["ほかの数字の丸", playing, [8, 9]],
    ["空いたマス", playing, [6, 5]],
    ["つなぎ終えた線", drawSolution(1), [3, 2]],
  ])("%sからは引き始めず、進行を変えないこと", (_, progress, cells) => {
    const after = drag(progress, cells);

    expect(after).toBe(progress);
  });

  test("交わらないルールを伝える前は、つなぎ終えた線を横切らせないこと", () => {
    const after = drag(drawSolution(1), [8, 3]);

    expect(after.violated).toBe(false);
    expect(after.boardState.drawing.lines[0]).toEqual([solution[0], []]);
  });

  describe("近道でつないだ場合", () => {
    const shortcut = drag(drawSolution(1), [8, 13, 18]);

    test("残るマスの数と、どの丸から引き直すかを伝えること", () => {
      expect(shortcut.stepIndex).toBe(1);
      expect(getMessage(shortcut)).toEqual({
        headline: "このままだと\n空いたマスが2個残ります",
        detail: "空いたマスも通るように2の線を引き直します",
      });
    });

    test("残るマスと、触る丸を分けて示すこと", () => {
      const marks = getLineConnectTutorialMarks(
        getTutorialSituation(lineConnectTutorial, shortcut),
        shortcut.boardState,
      );

      expect(getLineConnectTutorialLeftoverCells(shortcut.boardState)).toEqual([
        9, 14,
      ]);
      expect(marks.map(({ cell }) => cell)).toEqual([8, 18]);
    });

    test("引き直すと、手順を終えられること", () => {
      const redrawn = drag(shortcut, solution[1]!);

      expect(redrawn.stepIndex).toBe(2);
      expect(redrawn.violated).toBe(false);
    });
  });

  describe("ほかの線を横切った場合", () => {
    const before = drawSolution(2);
    const crossing = perform(before, press([12, 13]));

    test("なぞっている間は、本番と同じく線を切って見せ、交わる線を伝えること", () => {
      expect(crossing.boardState.notice).toMatchObject({ change: "cut" });
      expect(getMessage(crossing)).toEqual({
        headline: "2の線と交わっています",
        detail: "2の線をよけて3の丸から線を引き直します",
      });
    });

    test("戻ってよければ、伝えるのをやめること", () => {
      const avoided = perform(crossing, [
        {
          type: "trace",
          steps: [{ from: 13, to: 12, horizontalFirst: true }],
        },
      ]);

      expect(avoided.violated).toBe(false);
    });

    test.each([
      ["交わったまま離す", [12, 13]],
      ["交わったままつなぐ", [12, 13, 14, 19]],
    ])("%sと、線を元に戻し、伝え続けること", (_, cells) => {
      const after = drag(before, cells);

      expect(after.boardState.drawing.lines).toEqual(
        before.boardState.drawing.lines,
      );
      expect(getMessage(after).headline).toBe("2の線と交わっています");
    });

    test("離した後に丸を選んでも、伝え続けること", () => {
      const after = drag(drag(before, [12, 13]), [12]);

      expect(getMessage(after).headline).toBe("2の線と交わっています");
    });
  });
});

describe("手を離した後", () => {
  const free = drawSolution(4);

  test("近道で全部つなぐと、完成にせず、残ったマスの数を伝えること", () => {
    const leftover = drag(free, [7, 6, 11]);

    expect(leftover.phase).toBe("playing");
    expect(getMessage(leftover).headline).toBe(
      "このままだと\n空いたマスが4個残ります",
    );
  });

  test("ほかの線を横切ると、本番と同じく線が切れたままになり、切れた線を伝えること", () => {
    const cut = drag(free, [12, 13]);
    const { drawing } = cut.boardState;

    expect(drawing.lines[1]).toEqual([[8, 9, 14], []]);
    expect(getMessage(cut)).toEqual({
      headline: "線が交わって\n2の線が切れました",
      detail: "3の線を引き直してから2の線もつなぎます",
    });
  });

  test.each([
    [
      "切った線が通り道をふさぐ",
      [[12, 13, 14]],
      "3の線を引き直してから2の線もつなぎます",
      [12, 19],
      [2, 1],
    ],
    [
      "切った線は正しく、切れた線が違う道筋だった",
      [
        [15, 20, 21, 22, 17, 16],
        [12, 17, 22, 23, 24, 19],
      ],
      "3の線と交わらないように4の線を引き直します",
      [21, 16],
      [3],
    ],
    [
      "切った線も切れた線も違う道筋だった",
      [
        [15, 20, 21, 22, 17, 16],
        [18, 17],
      ],
      "2の線と4の線をどちらも丸から引き直します",
      [8, 18, 15, 16],
      [1, 3],
    ],
  ])(
    "%s線の切れ方でも、一言のとおりに引き直すと、交わらずに解き終えられること",
    (_, strokes, detail, markedCells, redrawnLines) => {
      const cut = strokes.reduce(drag, free);
      const marks = listMarkedCells(cut);
      const redrawn = [cut];
      for (const line of [
        ...redrawnLines,
        ...solution.keys().filter((index) => !redrawnLines.includes(index)),
      ]) {
        redrawn.push(drag(redrawn.at(-1)!, solution[line]!));
      }

      expect(cut.violated).toBe(true);
      expect(getMessage(cut).detail).toBe(detail);
      expect(marks).toEqual(markedCells);
      expect(redrawn.slice(1).some(({ violated }) => violated)).toBe(false);
      expect(redrawn.at(-1)!.phase).toBe("solved");
    },
  );

  test.each([
    ["5の線だけが残る", [], "残った5の丸もつないで"],
    ["つなぎ終えた線をほどいた", [[8, 9]], "残った2と5の丸もつないで"],
    [
      "ほかの線をほどいてから、5の線をつないだ",
      [
        [8, 9],
        [7, 6, 1, 0, 5, 10, 11],
      ],
      "残った2の丸もつないで",
    ],
  ])("%s盤面では、つながっていない線を言うこと", (_, strokes, expected) => {
    const { boardState } = strokes.reduce(drag, free);

    const { headline } = describeLineConnectTutorialFreePlay(boardState);

    expect(headline).toBe(`${expected}\nすべてのマスを埋めてみましょう`);
  });

  test("空いたマスからは、下書きの線を引き始めないこと", () => {
    const after = drag(free, [0, 1]);

    expect(after).toBe(free);
    expect(isLineConnectTutorialEmptyCell(free.boardState, 0)).toBe(true);
  });

  test("手がかりは、引ける向きが少ない丸、次に角のマスの順に示し、印は触る所に付けること", () => {
    const first = findLineConnectTutorialHint(free.boardState);
    const second = findLineConnectTutorialHint(drag(free, [7, 6]).boardState);

    expect(first).toMatchObject({
      cells: [7, 11],
      message: {
        headline: "上の5の丸は\n上と右と下がふさがっています",
        detail: "左へ線を引いて5の丸どうしをつなぎます",
      },
    });
    expect(second).toMatchObject({
      cells: [6, 11],
      message: { headline: "左上の角のマスは\n上と左がふさがっています" },
    });
  });

  test.each([
    [
      "2",
      {
        headline: "上の2の丸の右のマスは\n上と右がふさがっています",
        detail: "下と左のマスとつながるように2の線を通します",
      },
    ],
    [
      "3",
      {
        headline: "上の3の丸は\n上と右と左がふさがっています",
        detail: "下へ線を引いて3の丸どうしをつなぎます",
      },
    ],
  ])(
    "%sの線をほどいたときの手がかりは、盤面から引ける向きを言うこと",
    (name, expected) => {
      const line = Number(name) - 1;
      const { drawing } = free.boardState;
      const hint = findLineConnectTutorialHint({
        ...free.boardState,
        drawing: { ...drawing, lines: drawing.lines.with(line, [[], []]) },
      });

      expect(hint).toMatchObject({
        cells: board.pairs[line],
        message: expected,
      });
    },
  );

  test.each([
    [
      "通れなくなるマスがある",
      [
        [8, 13],
        [19, 14],
      ],
      2,
      [8, 18],
    ],
    ["先端が行き止まりへ向かう", [[7, 6, 5]], 5, [7, 11]],
    ["先端が行き止まりに着いた", [[7, 6, 5, 0, 1]], 5, [7, 11]],
    [
      "片側だけが外れた",
      [
        [7, 6, 5],
        [11, 10],
      ],
      5,
      [7, 10],
    ],
    [
      "つなぎ終えた線が外れた",
      [
        [12, 17],
        [15, 16],
      ],
      4,
      [15, 16],
    ],
  ])(
    "引きかけの線がゴールから外れて%s盤面の手がかりは、その線の引き直しを言い、外れた先端に印を付けないこと",
    (_, strokes, name, cells) => {
      const stray = strokes.reduce(drag, free);
      const hint = findLineConnectTutorialHint(stray.boardState);

      expect(hint).toEqual({
        cells,
        message: {
          headline: `${name}の線がこの道筋だと\nすべてのマスを埋められません`,
          detail: `${name}の丸から線を引き直します`,
        },
        reasonCells: [],
      });
    },
  );

  test("手がかりを出す間、これから線を通すマスを覆わないこと", () => {
    const hint = findLineConnectTutorialHint(free.boardState);

    expect(hint?.reasonCells).toEqual(
      expect.arrayContaining([...solution[4]!]),
    );
  });
});

describe("手順の線の先端が、もう一方の丸に届かなくなった場合", () => {
  test.each([
    ["引き方の手順で左へ外れた", playing, [2, 1, 0], [2, 4], 1],
    [
      "交わらない手順で角へ入った",
      drawSolution(2),
      [12, 17, 22, 21, 20],
      [12, 19],
      3,
    ],
  ])(
    "%s線は、丸から引き直すことを言い、印を丸に付けること",
    (_, before, cells, marked, name) => {
      const stuck = drag(before, cells);

      expect(getMessage(stuck)).toEqual({
        headline: `この道筋だと\nもう一方の${name}の丸に届きません`,
        detail: `${name}の丸から線を引き直します`,
      });
      expect(listMarkedCells(stuck)).toEqual(marked);
    },
  );

  test("丸から引き直すと、手順を終えられること", () => {
    const redrawn = drag(drag(playing, [2, 1, 0]), solution[0]!);

    expect(redrawn.stepIndex).toBe(1);
  });
});

describe("getLineConnectTutorialMarks", () => {
  test.each([
    [
      "引き方の手順は、引き始める丸に向きを添えて、もう一方の丸と",
      playing,
      [
        { cell: 2, swipe: "right" },
        { cell: 4, swipe: null },
      ],
    ],
    [
      "途中まで引いた後は、線の先端と、もう一方の丸に",
      drag(playing, [2, 3]),
      [
        { cell: 3, swipe: null },
        { cell: 4, swipe: null },
      ],
    ],
    [
      "向きが決まるマスの手順は、マスでなく丸に",
      drawSolution(3),
      [
        { cell: 15, swipe: null },
        { cell: 16, swipe: null },
      ],
    ],
    ["手を離した後は、どこにも", drawSolution(4), []],
  ])("%s印を付けること", (_, progress, expected) => {
    const marks = getLineConnectTutorialMarks(
      getTutorialSituation(lineConnectTutorial, progress),
      progress.boardState,
    );

    expect(marks).toEqual(expected);
  });
});

describe("getLineConnectTutorialReasonCells", () => {
  test("決め手のマスとまわりと丸を、通る途中のマスを欠かさず、引き始めるまで見せること", () => {
    const [before, after] = [
      drawSolution(3),
      drag(drawSolution(3), [15, 20]),
    ].map((progress) =>
      getLineConnectTutorialReasonCells(
        getTutorialSituation(lineConnectTutorial, progress),
        progress.boardState,
      ),
    );

    expect(before).toEqual(expect.arrayContaining([...solution[3]!]));
    expect(before).toContain(22);
    expect(after).toEqual([]);
  });
});

describe("countLineConnectTutorialSolvedLines", () => {
  test("ゴールの盤面と同じ道筋でつないだ線だけを数えること", () => {
    const counts = [
      drawSolution(2),
      drag(drawSolution(1), [8, 13, 18]),
      drag(drawSolution(1), [8, 9]),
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
