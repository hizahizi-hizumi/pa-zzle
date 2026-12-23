import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import {
  _private,
  countLineConnectTutorialConnectedLines,
  getLineConnectTutorialMarkedCells,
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

const { solution } = _private;

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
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

function drag(progress: Progress, cells: readonly number[]): Progress {
  const [pressed, ...rest] = cells;
  return perform(progress, [
    { type: "begin", cell: pressed! },
    {
      type: "trace",
      steps: rest.map((to, index) => ({
        from: cells[index]!,
        to,
        horizontalFirst: true,
      })),
    },
    { type: "end" },
  ]);
}

function getMarkedCells(progress: Progress): number[] {
  return getLineConnectTutorialMarkedCells(
    getTutorialSituation(lineConnectTutorial, progress),
    progress.boardState,
  );
}

const secondStep = drag(playing, solution[0]!);
const free = drag(secondStep, solution[2]!);

describe("lineConnectTutorial", () => {
  test("ゴールの盤面が決まりを全部満たすこと", () => {
    const { drawing } = lineConnectTutorial.goal();

    const solved = isLineConnectSolved(lineConnectTutorialBoard, drawing.lines);

    expect(solved).toBe(true);
  });

  test("手順どおりに1本ずつつなぐと、次の手順、残りの線、完成へ進むこと", () => {
    const solved = drag(free, solution[1]!);

    expect(secondStep.stepIndex).toBe(1);
    expect(free.stepIndex).toBe(2);
    expect(solved.phase).toBe("solved");
  });

  const acceptedCases = [
    ["相手の丸から反対向きに引いた線", solution[0]!.toReversed(), 1],
    ["途中で指を離した線", solution[0]!.slice(0, 3), 0],
  ] as const;

  test.each(acceptedCases)("%sを受けること", (_, cells, expectedStepIndex) => {
    const progress = drag(playing, cells);

    expect(progress.boardState.drawing.lines[0]?.flat().length).toBe(
      cells.length,
    );
    expect(progress.stepIndex).toBe(expectedStepIndex);
  });

  test("途中で離した線を、矢印の向きへ1マスずつ延ばして手順を終えられること", () => {
    const progress = perform(drag(playing, solution[0]!.slice(0, 4)), [
      { type: "move", direction: "down" },
      { type: "move", direction: "down" },
    ]);

    expect(progress.stepIndex).toBe(1);
  });

  const ignoredCases = [
    ["手順でない線の丸", playing, [7, 6, 5]],
    ["何も無いマス", playing, [5, 6]],
    ["つなぎ終えた線", secondStep, [0, 4]],
  ] as const;

  test.each(ignoredCases)(
    "手順の間に%sから引いても、盤面を変えないこと",
    (_, progress, cells) => {
      const after = drag(progress, cells);

      expect(after.boardState.drawing).toBe(progress.boardState.drawing);
    },
  );

  test("近道でつなごうとしても、手順の線をつなげないこと", () => {
    const after = drag(secondStep, [10, 11]);

    expect(after.stepIndex).toBe(1);
    expect(after.boardState.drawing.lines[2]).toEqual([[], []]);
  });

  test("手順から外れるつなぎ方を押すと、押す前の選びに戻し、なぞりを残さないこと", () => {
    const selected = drag(secondStep, [10]);
    const after = drag(selected, [11]);

    expect(after.boardState.drawing).toEqual(selected.boardState.drawing);
  });

  test("もう一方の先端からほかの丸へ入ろうとして離しても、つながらないこと", () => {
    const tips = drag(drag(free, [12, 13, 9]), [7, 6, 5]);
    const after = drag(tips, [9, 8]);

    expect(after.boardState.notice).toMatchObject({
      change: "blocked",
      cell: 8,
    });
    expect(after.boardState.drawing.lines[1]).toEqual([
      [7, 6, 5],
      [12, 13, 9],
    ]);
  });

  describe("マスを余らせて全部つないだ場合", () => {
    const shortened = drag(drag(free, solution[1]!.slice(0, 5)), [10, 11]);
    const leftover = drag(shortened, solution[1]!);

    test("完成にせず、余ったことを伝えること", () => {
      const message = getTutorialMessage(lineConnectTutorial, leftover, {
        entry: "home",
        violationSettled: true,
      });

      expect(leftover.phase).toBe("playing");
      expect(message.headline).toBe("空いたマスが残っています");
    });

    test("なぞってほかの丸へ入ろうとしても、余ったことを伝え続けること", () => {
      const blocked = perform(leftover, [
        { type: "begin", cell: 7 },
        {
          type: "trace",
          steps: [{ from: 7, to: 11, horizontalFirst: false }],
        },
      ]);
      const message = getTutorialMessage(lineConnectTutorial, blocked, {
        entry: "home",
        violationSettled: true,
      });

      expect(blocked.boardState.notice).toMatchObject({
        change: "blocked",
        cell: 11,
      });
      expect(message.headline).toBe("空いたマスが残っています");
    });
  });

  test("両方の丸から引いた線が触れると、手順を終えること", () => {
    const progress = drag(
      drag(playing, solution[0]!.slice(0, 3)),
      [8, 4, 0, 1],
    );

    expect(progress.stepIndex).toBe(1);
  });

  test("ほかの丸へ入ろうとすると、そのマスを知らせ、続けると別の知らせにすること", () => {
    const first = drag(free, [7, 11]).boardState.notice;
    const second = drag(drag(free, [7, 11]), [7, 11]).boardState.notice;

    expect(first).toMatchObject({
      change: "blocked",
      cell: 11,
      reason: "other-terminal",
    });
    expect(second?.id).toBeGreaterThan(first!.id);
  });
});

describe("getLineConnectTutorialMarkedCells", () => {
  const cases = [
    ["始めの手順", playing, solution[0]],
    [
      "線を途中まで引いた手順",
      drag(playing, solution[0]!.slice(0, 3)),
      solution[0]!.slice(3),
    ],
    ["残りの線を引く間", free, []],
  ] as const;

  test.each(cases)("%sに印を付けるマスを返すこと", (_, progress, expected) => {
    const cells = getMarkedCells(progress);

    expect(cells).toEqual(expected);
  });
});

describe("countLineConnectTutorialConnectedLines", () => {
  test("つなぎ終えた線だけを数えること", () => {
    const count = countLineConnectTutorialConnectedLines(
      drag(secondStep, solution[2]!.slice(0, 2)).boardState,
    );

    expect(count).toBe(1);
  });
});
