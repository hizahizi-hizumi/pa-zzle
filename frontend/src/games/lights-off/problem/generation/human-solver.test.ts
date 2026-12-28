import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReader,
  type LightsOffReadingStyle,
  type LightsOffReadingTrace,
} from "@/games/lights-off/problem/generation/human-solver";
import {
  createLightsOffReadingBoard,
  getLightsMadeByPresses,
} from "@/games/lights-off/problem/generation/reading-board";
import reference from "@/games/lights-off/problem/generation/reading-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

function readProblem(encodedSolution: string, style?: LightsOffReadingStyle) {
  const { board, flags } = decodeLightsOffSolution(encodedSolution);
  const pressedCells = listFlaggedLightsOffCells(flags);
  const readingBoard = createLightsOffReadingBoard(board);
  const trace = createLightsOffReader(readingBoard, style).trace(
    getLightsMadeByPresses(readingBoard, toCellSet(pressedCells)),
    pressedCells.length,
  );
  return { trace, pressedCells };
}

/** 読み切れなければ `null`。 */
function summarizeSteps({ solved, steps }: LightsOffReadingTrace) {
  return solved
    ? steps.map(({ depth, cost, needsUnlitCells, pressedCells }) => [
        depth,
        cost,
        needsUnlitCells,
        pressedCells,
      ])
    : null;
}

describe("createLightsOffReader", () => {
  // 期待値は、別の書き方の小さなモデル（reading-reference.json の source）が書き出した値。
  const readers = [
    ["難易度を決める読み方", "default", {}],
    ["点いているマスだけを使う読み方", "litOnly", { usesUnlitCells: false }],
    ["押さないマスを覚える読み方", "remembering", { remembersRefuted: true }],
  ] as const satisfies readonly (readonly [
    string,
    string,
    LightsOffReadingStyle,
  ])[];

  test.each(readers)(
    "%sで、段ごとの深さ・重さ・消えているマスが要るか・押すマスが、別に作ったモデルと一致すること",
    (_, name, style) => {
      const steps = reference.cases.map(({ solution }) =>
        summarizeSteps(readProblem(solution, style).trace),
      );

      expect(steps).toEqual(reference.cases.map((entry) => entry[name]));
    },
  );

  const styles = [
    ["1か所ずつ押して読み直しても", { pressesOneByOne: true }],
    ["2か所の跡も見分けても", { recognizesPairs: true }],
    [
      "減らない押しを除いても",
      { remembersRefuted: true, excludesIdlePresses: true },
    ],
  ] as const satisfies readonly (readonly [string, LightsOffReadingStyle])[];

  test.each(styles)("%s、答えのマスだけを押すと決めること", (_, style) => {
    const read = reference.cases.map(({ solution }) =>
      readProblem(solution, style),
    );

    const decidedCells = read.map(({ trace }) =>
      trace.steps
        .flatMap(({ pressedCells }) => pressedCells)
        .sort((left, right) => left - right),
    );

    expect(decidedCells).toEqual(read.map(({ pressedCells }) => pressedCells));
  });

  describe("点いているマスの候補が2つ残り、隣の消えているマスで絞れる盤の場合", () => {
    // 左上の角は消えていて、その3つの候補のうち2つを押さないと分かれば、残りの1つも押さない。
    const solution = "---#--/---#-#/--##--/-----#/------/#-----";

    test("消えているマスを使う人は1手先で、使わない人は2手先で解くこと", () => {
      const depths = [{}, { usesUnlitCells: false }].map((style) =>
        Math.max(
          ...readProblem(solution, style).trace.steps.map(({ depth }) => depth),
        ),
      );

      expect(depths).toEqual([1, 2]);
    });
  });

  test("少なくとも1つは押すと知っている集まりがあると、読みが軽くなること", () => {
    const { solution } = reference.cases.find(
      (entry) => entry.default?.[0]?.[0] === 2,
    )!;
    const [pressedCell] = readProblem(solution).pressedCells;

    const [plainStep, informedStep] = [[], [toCellSet([pressedCell!])]].map(
      (pressedAtLeastOnce) =>
        readProblem(solution, { pressedAtLeastOnce }).trace.steps[0]!,
    );

    expect(informedStep!.cost).toBeLessThan(plainStep!.cost);
    expect(informedStep!.pressedCells).toContain(pressedCell);
  });
});
