import {
  type CellSet,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import reference from "@/games/lights-off/problem/generation/difficulty-reference.json";
import {
  createLightGroupCounter,
  createLightsOffReader,
  type LightsOffReadingStyle,
} from "@/games/lights-off/problem/generation/human-solver";
import {
  createLightsOffReadingBoard,
  getLightsMadeByPresses,
} from "@/games/lights-off/problem/generation/reading-board";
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

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）。
const representatives = [1, 2, 3, 4, 5].map(
  (level) =>
    reference.cases.find((entry) => entry.level === level && entry.picked)!,
);

describe("createLightsOffReader", () => {
  test("調査の各レベルの問題で、段ごとの深さ・重さ・押すマスが一致すること", () => {
    const steps = representatives.map(({ solution }) =>
      readProblem(solution).trace.steps.map(({ depth, cost, pressedCells }) => [
        depth,
        cost,
        pressedCells,
      ]),
    );

    expect(steps).toEqual(representatives.map((entry) => entry.steps));
  });

  const styles = [
    ["1か所ずつ押して読み直しても", { pressesOneByOne: true }],
    ["無理と分かったマスを覚えておいても", { remembersRefuted: true }],
    ["2か所の跡も見分けても", { recognizesPairs: true }],
  ] as const satisfies readonly (readonly [string, LightsOffReadingStyle])[];

  test.each(styles)("%s、答えのマスだけを押すと決めること", (_, style) => {
    const read = representatives.map(({ solution }) =>
      readProblem(solution, style),
    );

    const decidedCells = read.map(({ trace }) =>
      trace.steps
        .flatMap(({ pressedCells }) => pressedCells)
        .sort((left, right) => left - right),
    );

    expect(decidedCells).toEqual(read.map(({ pressedCells }) => pressedCells));
  });

  const hardest = representatives.at(-1)!;
  const knownCells = toCellSet(
    listFlaggedLightsOffCells(
      decodeLightsOffSolution(hardest.solution).flags,
    ).slice(0, 1),
  );

  test("少なくとも1つは押すと知っている集まりがあると、読みが軽くなること", () => {
    const { trace, pressedCells } = readProblem(hardest.solution, {
      pressedAtLeastOnce: [knownCells],
    });

    const totalCost = trace.steps.reduce((sum, { cost }) => sum + cost, 0);

    expect(totalCost).toBeLessThan(hardest.features!.totalCost);
    expect(trace.steps[0]?.pressedCells).toContain(pressedCells[0]);
  });
});

describe("createLightGroupCounter", () => {
  const board = createLightsOffReadingBoard({ size: 5, holeCellIndices: [] });
  const cases: readonly (readonly [string, CellSet, number])[] = [
    ["明かりが無ければ0", 0n, 0],
    ["1回の押しで一緒に消せる2つは1", toCellSet([0, 2]), 1],
    ["離れた2つは2", toCellSet([0, 3]), 2],
    ["四隅と真ん中は5", toCellSet([0, 4, 12, 20, 24]), 5],
  ];

  test.each(cases)("%sと数えること", (_, lights, expected) => {
    const groupCount = createLightGroupCounter(board)(lights);

    expect(groupCount).toBe(expected);
  });
});
