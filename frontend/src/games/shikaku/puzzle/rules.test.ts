import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  parseShikakuBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";

function toRectangles(
  sides: readonly (readonly [number, number, number, number])[],
): ShikakuRectangle[] {
  return sides.map(([top, left, height, width]) => ({
    top,
    left,
    height,
    width,
  }));
}

describe("isShikakuRectangleFitting", () => {
  const board = parseShikakuBoard(["4..", "..2", "..."]);

  const cases = [
    [
      "数字が1つでマスの数と同じ",
      { top: 0, left: 0, height: 2, width: 2 },
      true,
    ],
    [
      "数字が1つでマスの数より大きい",
      { top: 0, left: 0, height: 1, width: 2 },
      false,
    ],
    [
      "数字が1つでマスの数より小さい",
      { top: 1, left: 1, height: 2, width: 2 },
      false,
    ],
    ["数字が2つ", { top: 0, left: 0, height: 2, width: 3 }, false],
    ["数字が無い", { top: 2, left: 0, height: 1, width: 2 }, false],
  ] as const;

  test.each(cases)("%s 四角を判定すること", (_, rectangle, expected) => {
    const result = isShikakuRectangleFitting(board, rectangle);

    expect(result).toBe(expected);
  });
});

describe("isShikakuSolved", () => {
  const level1 = {
    board: parseShikakuBoard([
      "6......",
      "..3..8.",
      ".......",
      ".3.....",
      "..6.a3.",
      "....4.3",
      ".3.....",
    ]),
    rectangles: toRectangles([
      [0, 0, 3, 2],
      [0, 2, 3, 1],
      [0, 3, 5, 2],
      [0, 5, 4, 2],
      [3, 0, 1, 3],
      [4, 0, 2, 3],
      [4, 5, 3, 1],
      [4, 6, 3, 1],
      [5, 3, 2, 2],
      [6, 0, 1, 3],
    ]),
  };
  const level5 = {
    board: parseShikakuBoard([
      ".....6...4",
      ".844......",
      "......a...",
      "........6.",
      ".......8..",
      "..........",
      "8....c....",
      ".......4.a",
      "...6......",
      ".6...4....",
    ]),
    rectangles: toRectangles([
      [0, 0, 4, 2],
      [0, 2, 4, 1],
      [0, 3, 2, 2],
      [0, 5, 2, 3],
      [0, 8, 2, 2],
      [2, 3, 2, 5],
      [2, 8, 3, 2],
      [4, 0, 1, 8],
      [5, 0, 2, 4],
      [5, 4, 4, 3],
      [5, 7, 4, 1],
      [5, 8, 5, 2],
      [7, 0, 3, 2],
      [7, 2, 3, 2],
      [9, 4, 1, 4],
    ]),
  };
  const twoClueBoard = parseShikakuBoard(["2.", ".2"]);

  const cases = [
    ["L1 の答え", level1.board, level1.rectangles, true],
    ["L5 の答え", level5.board, level5.rectangles, true],
    ["1つ足りない L1 の答え", level1.board, level1.rectangles.slice(1), false],
    [
      "余りなく覆うが、数字の無い四角と数字が2つの四角がある",
      parseShikakuBoard(["22", ".."]),
      toRectangles([
        [0, 0, 1, 2],
        [1, 0, 1, 2],
      ]),
      false,
    ],
    [
      "四角が重なって、マスの数だけが盤面と同じ",
      twoClueBoard,
      toRectangles([
        [0, 0, 2, 1],
        [1, 0, 1, 2],
      ]),
      false,
    ],
    ["何も引いていない", twoClueBoard, [], false],
  ] as const;

  test.each(cases)(
    "%s 盤面のクリアを判定すること",
    (_, board, rectangles, expected) => {
      const result = isShikakuSolved(board, rectangles);

      expect(result).toBe(expected);
    },
  );
});

type Sample = {
  board: ShikakuBoard;
  rectangles: readonly ShikakuRectangle[];
};

function splitRandomly(
  rectangle: ShikakuRectangle,
  random: ProblemRandom,
): ShikakuRectangle[] {
  const { top, left, height, width } = rectangle;
  const area = height * width;
  if (area < 4 || (area <= 8 && random() < 0.5)) {
    return [rectangle];
  }
  if (height > width) {
    const upper = 1 + Math.floor(random() * (height - 1));
    return [
      ...splitRandomly({ top, left, height: upper, width }, random),
      ...splitRandomly(
        { top: top + upper, left, height: height - upper, width },
        random,
      ),
    ];
  }
  const leftWidth = 1 + Math.floor(random() * (width - 1));
  return [
    ...splitRandomly({ top, left, height, width: leftWidth }, random),
    ...splitRandomly(
      { top, left: left + leftWidth, height, width: width - leftWidth },
      random,
    ),
  ];
}

/** 盤面を四角に分け、それぞれの中の1マスにマスの数を書く。 */
function createSolvedSample(random: ProblemRandom): Sample {
  const rows = 2 + Math.floor(random() * 11);
  const columns = 2 + Math.floor(random() * 9);
  const rectangles = splitRandomly(
    { top: 0, left: 0, height: rows, width: columns },
    random,
  );
  const clues: (number | null)[] = Array(rows * columns).fill(null);
  for (const { top, left, height, width } of rectangles) {
    const row = top + Math.floor(random() * height);
    const column = left + Math.floor(random() * width);
    clues[row * columns + column] = height * width;
  }
  return { board: { rows, columns, clues }, rectangles };
}

function createRandomRectangle(
  { rows, columns }: ShikakuBoard,
  random: ProblemRandom,
): ShikakuRectangle {
  const top = Math.floor(random() * rows);
  const left = Math.floor(random() * columns);
  return {
    top,
    left,
    height: 1 + Math.floor(random() * (rows - top)),
    width: 1 + Math.floor(random() * (columns - left)),
  };
}

const disturbances = ["drop", "add", "replace", "random"] as const;

function disturbSample(
  { board, rectangles }: Sample,
  random: ProblemRandom,
): Sample {
  const drawn = createRandomRectangle(board, random);
  switch (pickProblemValue(disturbances, random)) {
    case "drop":
      return { board, rectangles: rectangles.slice(1) };
    case "add":
      return { board, rectangles: [...rectangles, drawn] };
    case "replace":
      return { board, rectangles: [...rectangles.slice(1), drawn] };
    case "random":
      return {
        board,
        rectangles: rectangles.map(() => createRandomRectangle(board, random)),
      };
  }
}

function coversNaively(
  { top, left, height, width }: ShikakuRectangle,
  row: number,
  column: number,
): boolean {
  return (
    row >= top && row < top + height && column >= left && column < left + width
  );
}

type Judgement = { fittings: boolean[]; solved: boolean };

/** 盤面のすべてのマスを1つずつ見て、定義どおりに確かめる判定器。 */
function judgeNaively({ board, rectangles }: Sample): Judgement {
  const fittings = rectangles.map((rectangle) => {
    let cellCount = 0;
    const clues: number[] = [];
    board.clues.forEach((clue, cellIndex) => {
      const row = Math.floor(cellIndex / board.columns);
      if (coversNaively(rectangle, row, cellIndex - row * board.columns)) {
        cellCount += 1;
        if (clue !== null) {
          clues.push(clue);
        }
      }
    });
    return clues.length === 1 && clues[0] === cellCount;
  });
  const everyCellCoveredOnce = board.clues.every((_, cellIndex) => {
    const row = Math.floor(cellIndex / board.columns);
    const covering = rectangles.filter((rectangle) =>
      coversNaively(rectangle, row, cellIndex - row * board.columns),
    );
    return covering.length === 1;
  });
  return { fittings, solved: everyCellCoveredOnce && fittings.every(Boolean) };
}

describe("ランダムな盤面と四角の判定", () => {
  const random = createProblemSeededRandom("shikaku-rules");
  const solvedSamples = Array.from({ length: 20 }, () =>
    createSolvedSample(random),
  );
  const disturbedSamples = solvedSamples.map((sample) =>
    disturbSample(sample, random),
  );
  const naiveJudgements = disturbedSamples.map(judgeNaively);

  function judge({ board, rectangles }: Sample): Judgement {
    return {
      fittings: rectangles.map((rectangle) =>
        isShikakuRectangleFitting(board, rectangle),
      ),
      solved: isShikakuSolved(board, rectangles),
    };
  }

  test("正解の切り分けで、すべての四角が合い、クリアになること", () => {
    const judgements = solvedSamples.map(judge);

    expect(judgements).toEqual(
      solvedSamples.map(({ rectangles }) => ({
        fittings: rectangles.map(() => true),
        solved: true,
      })),
    );
  });

  test("崩した盤面に、合う四角と反した四角の両方を含むこと", () => {
    const fittings = new Set(
      naiveJudgements.flatMap((judgement) => judgement.fittings),
    );

    expect(fittings).toEqual(new Set([true, false]));
  });

  test("途中や反した四角のある盤面の判定が、1マスずつ数える判定器と一致すること", () => {
    const judgements = disturbedSamples.map(judge);

    expect(judgements).toEqual(naiveJudgements);
  });
});
