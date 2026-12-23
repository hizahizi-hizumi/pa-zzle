import {
  createReadingState,
  readReachableCandidates,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  countCells,
  createCellGrid,
} from "@/games/number-snake/problem/generation/cell-mask";
import { countNumberSnakeAnswers } from "@/games/number-snake/problem/generation/exact-solver";
import {
  getNumberSnakeCellDistance,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  isNumberSnakeSolved,
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";
import {
  createNumberSnakeExampleSession,
  operateNumberSnakeExample,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import { describeNumberSnakeExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-caption";
import {
  crossedExample,
  filledExamples,
  fittingExample,
  linkedExamples,
  type NumberSnakeExampleDefinition,
  neighboringExamples,
  reddenedExamples,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

function getNumbersAfter(
  example: NumberSnakeExampleDefinition,
  operationCount: number,
): NumberSnakeNumbers {
  return example.hints
    .slice(0, operationCount)
    .reduce(
      (session, hint) =>
        hint.type === "trace"
          ? session
          : operateNumberSnakeExample(session, hint),
      createNumberSnakeExampleSession(example),
    ).puzzleState;
}

function describeAs(
  { topic, board }: NumberSnakeExampleDefinition,
  numbers: NumberSnakeNumbers,
): string {
  if (topic === undefined) {
    return "";
  }
  const caption = describeNumberSnakeExample(topic, board.size, numbers);
  if (caption.type === "words") {
    return caption.shown;
  }
  return caption.verdict === "incomplete"
    ? `途中 ${caption.ruleReason ?? ""}`
    : `${caption.verdict === "allowed" ? "✓" : "✕"} ${caption.labels[caption.verdict]}`;
}

function countAnswers(size: number, numbers: NumberSnakeNumbers): number {
  return countNumberSnakeAnswers(
    { size, givens: numbers },
    { answerLimit: 2, nodeLimit: 10_000 },
  ).answerCount;
}

describe("describeNumberSnakeExample", () => {
  const followedCases: readonly (readonly [
    string,
    NumberSnakeExampleDefinition,
    readonly string[],
  ])[] = [
    ["隣り合う例", linkedExamples.connected, ["✓ 隣り合っている"]],
    [
      "離れた例",
      linkedExamples.separated,
      ["✕ 離れている", "途中 ", "✓ 隣り合っている"],
    ],
    [
      "空きのある例",
      filledExamples.unfilled,
      ["途中 空きが2マス", "途中 空きが1マス", "✓ 全部入った"],
    ],
    ["全部入った例", filledExamples.filled, ["✓ 全部入った"]],
    ["道が交わる例", crossedExample, ["✓ 交わってつながる"]],
    [
      "間の数字が無い例",
      reddenedExamples.unplaced,
      ["2がまだ無い", "離れた数字が赤い"],
    ],
    [
      "正しいマスでない例",
      reddenedExamples.misplaced,
      [
        "3は赤くないが違うマス",
        "赤い数字は無い",
        "赤い数字は無い",
        "赤い数字は無い",
      ],
    ],
    [
      "マスに入る数字を探す例",
      fittingExample,
      ["右上に入るのは3だけ", "右上に3が入った"],
    ],
    ["隣に2マスある例", neighboringExamples.enough, ["✓ 6の隣に2マス"]],
    [
      "隣に1マスの例",
      neighboringExamples.short,
      ["✕ 4の隣に1マス", "途中 ", "✓ 4の隣に2マス"],
    ],
  ];

  test.each(followedCases)(
    "%sで、始めと、手がかりを1つずつ押した後の言葉を盤面に合わせること",
    (_, example, expected) => {
      const described = expected.map((_word, operationCount) =>
        describeAs(example, getNumbersAfter(example, operationCount)),
      );

      expect(described).toEqual(expected);
    },
  );

  const otherMoveCases: readonly (readonly [
    string,
    NumberSnakeExampleDefinition,
    Readonly<Record<number, number | null>>,
    string,
  ])[] = [
    [
      "3と離れたマスに4を置く",
      linkedExamples.connected,
      { 8: 4 },
      "✕ 離れている",
    ],
    [
      "つながる数字を全部外す",
      linkedExamples.connected,
      { 1: null, 2: null },
      "途中 ",
    ],
    [
      "離れたマスに7を入れる",
      filledExamples.unfilled,
      { 3: 7 },
      "✕ 離れている",
    ],
    ["交わる道の数字を外す", crossedExample, { 3: null }, "途中 "],
    [
      "2を1と3の間に置く",
      reddenedExamples.unplaced,
      { 4: 2 },
      "赤い数字は無い",
    ],
    ["3を真ん中に置く", fittingExample, { 4: 3 }, "右上に入る数字が無い"],
    ["右上に7を置く", fittingExample, { 2: 7 }, "離れた数字が赤い"],
    ["6の隣に3を置く", neighboringExamples.enough, { 3: 3 }, "✕ 6の隣に1マス"],
  ];

  test.each(otherMoveCases)(
    "手がかりと違う手で%sと、その盤面の言葉になること",
    (_, example, moves, expected) => {
      const numbers = example.numbers.map((number, cellIndex) =>
        cellIndex in moves ? (moves[cellIndex] ?? null) : number,
      );

      const described = describeAs(example, numbers);

      expect(described).toBe(expected);
    },
  );

  const separatedCases: readonly (readonly [
    string,
    NumberSnakeExampleDefinition,
    Readonly<Record<number, number | null>>,
    readonly number[],
  ])[] = [
    ["離れた例の始め", linkedExamples.separated, {}, [1, 2, 3]],
    ["離れた例を直した後", linkedExamples.separated, { 8: null, 4: 2 }, []],
    [
      "間の数字を離れたマスに置いた後",
      reddenedExamples.unplaced,
      { 1: 2 },
      [2, 3],
    ],
    ["正しいマスでない例の始め", reddenedExamples.misplaced, {}, []],
    [
      "正しいマスでない例の右上に、先に5を置いた後",
      reddenedExamples.misplaced,
      { 2: 5 },
      [5, 6],
    ],
  ];

  test.each(separatedCases)(
    "%sに、赤くなる数字が続く数字の離れた組だけであること",
    (_, example, moves, expected) => {
      const { size } = example.board;
      const numbers = example.numbers.map((number, cellIndex) =>
        cellIndex in moves ? (moves[cellIndex] ?? null) : number,
      );

      const separated = [
        ...listNumberSnakeSeparatedCells(listNumberSnakeLinks(size, numbers)),
      ].map((cellIndex) => numbers[cellIndex]);

      expect(separated).toEqual(expected);
    },
  );
});

describe("解き方のコツと、正しいマスでない例の盤面", () => {
  const givenCases = [
    ["正しいマスでない例", reddenedExamples.misplaced],
    ["マスに入る数字を探す例", fittingExample],
    ["隣に2マスある例", neighboringExamples.enough],
    ["隣に1マスの例", neighboringExamples.short],
  ] as const;

  test.each(givenCases)("%sの答えが1つに決まること", (_, { board }) => {
    const answerCount = countAnswers(board.size, board.givens);

    expect(answerCount).toBe(1);
  });

  const deadCases = [
    ["正しいマスでない例の始め", reddenedExamples.misplaced],
    ["隣に1マスの例の始め", neighboringExamples.short],
  ] as const;

  test.each(deadCases)("%sが、もう解けない盤面であること", (_, example) => {
    const answerCount = countAnswers(
      example.board.size,
      getNumbersAfter(example, 0),
    );

    expect(answerCount).toBe(0);
  });

  test("正しいマスでない例を、手がかりどおりに直すと、全部つながること", () => {
    const { board, hints } = reddenedExamples.misplaced;
    const numbers = getNumbersAfter(reddenedExamples.misplaced, hints.length);

    const solved = isNumberSnakeSolved(board.size, numbers);

    expect(solved).toBe(true);
  });

  test("マスに入る数字を探す例の右上が、文で言うとおり5とも6とも隣り合わないこと", () => {
    const { board, topic } = fittingExample;
    const distances = [5, 6].map((number) =>
      getNumberSnakeCellDistance(
        board.size,
        topic.cellIndex,
        board.givens.indexOf(number),
      ),
    );

    expect(Math.min(...distances)).toBeGreaterThan(1);
  });

  test("マスに入る数字を探す例で、どの数字も入りそうなマスが2つずつあること", () => {
    const grid = createCellGrid(fittingExample.board.size);
    const candidates = readReachableCandidates(
      grid,
      createReadingState(grid, fittingExample.board),
    );

    const cellCounts = Object.fromEntries(
      [...(candidates ?? [])].map(([order, cells]) => [
        order + 1,
        countCells(cells),
      ]),
    );

    expect(cellCounts).toEqual({ 3: 2, 4: 2, 7: 2 });
  });
});
