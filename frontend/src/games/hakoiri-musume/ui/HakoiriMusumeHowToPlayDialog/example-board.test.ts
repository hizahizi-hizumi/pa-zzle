import {
  findHakoiriMusumeExampleHint,
  isHakoiriMusumeExampleChanged,
  isHakoiriMusumeExampleCleared,
  judgeHakoiriMusumeExampleStep,
  listHakoiriMusumeDirectionMarks,
  listHakoiriMusumeHintPoints,
  listHakoiriMusumeTargetArrivals,
  listHakoiriMusumeTouchLockPieces,
  moveHakoiriMusumeExamplePiece,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import {
  type HakoiriMusumeHowToPlayExample,
  type HakoiriMusumeStepExample,
  parseFigureBoard,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";

/** 駒の左上を、駒の番号ごとに `cells` のマスへ置く。 */
function placePieces(
  { pieces }: Pick<HakoiriMusumeHowToPlayExample, "pieces">,
  cells: readonly number[],
) {
  return {
    pieces: pieces.map((piece, index) => ({ ...piece, cell: cells[index]! })),
  };
}

describe("moveHakoiriMusumeExamplePiece", () => {
  const { layout, pieces } = parseFigureBoard("3x3;a.b/.../...");

  test("動けない向きに当たったら、そこまで動かした所で止めること", () => {
    const move = moveHakoiriMusumeExamplePiece(layout, { pieces }, 0, [
      "right",
      "right",
      "down",
    ]);

    expect(move).toMatchObject({ from: 0, to: 1, cellCount: 1 });
  });

  test("1マスも動けなければ null を返すこと", () => {
    const move = moveHakoiriMusumeExamplePiece(layout, { pieces }, 0, ["left"]);

    expect(move).toBeNull();
  });

  describe("途中で娘が出口の前に着く手の場合", () => {
    const daughter = parseFigureBoard("2x3;AA/../..;bottom0-1@1.0");

    test("着いた所で止めること", () => {
      const move = moveHakoiriMusumeExamplePiece(daughter.layout, daughter, 0, [
        "down",
        "down",
      ]);

      expect(move?.to).toBe(2);
    });
  });
});

describe("isHakoiriMusumeExampleCleared", () => {
  test.each([
    ["出口の無い盤面", "2x2;a./..", false],
    ["娘が出口の前にいない盤面", "2x3;AA/AA/..;bottom0-1@1.0", false],
    ["娘が出口の前にいる盤面", "2x3;../AA/AA;bottom0-1@1.0", true],
    ["ほかの駒が出口の前にある盤面", "2x3;../../aa;bottom0-1@1.0", false],
  ])("%sを正しく見分けること", (_, notation, expected) => {
    const { layout, pieces } = parseFigureBoard(notation);

    const cleared = isHakoiriMusumeExampleCleared(layout, { pieces });

    expect(cleared).toBe(expected);
  });
});

describe("findHakoiriMusumeExampleHint", () => {
  const example: HakoiriMusumeHowToPlayExample = {
    ...parseFigureBoard("3x2;a../.b."),
    hints: [
      { pieceIndex: 0, direction: "right" },
      { pieceIndex: 0, direction: "right" },
      { pieceIndex: 1, direction: "left" },
    ],
  };

  test.each([
    [
      "始めの盤面では、同じ駒を続けて動かす手をまとめて",
      [0, 4],
      { pieceIndex: 0, directions: ["right", "right"] },
    ],
    [
      "途中で離した盤面では、残りの手だけを",
      [1, 4],
      { pieceIndex: 0, directions: ["right"] },
    ],
    [
      "駒を運び終えた盤面では、次の駒の手を",
      [2, 4],
      { pieceIndex: 1, directions: ["left"] },
    ],
  ])("%s返すこと", (_, cells, expected) => {
    const hint = findHakoiriMusumeExampleHint(
      example,
      placePieces(example, cells),
    );

    expect(hint).toEqual(expected);
  });

  test("後の駒を先に運んでも、先の駒の手を返すこと", () => {
    const hint = findHakoiriMusumeExampleHint(
      example,
      placePieces(example, [0, 3]),
    );

    expect(hint).toEqual({ pieceIndex: 0, directions: ["right", "right"] });
  });

  test.each([
    ["手の続きが無い盤面", [2, 3]],
    ["手順から外れた盤面", [0, 5]],
  ])("%sでは null を返すこと", (_, cells) => {
    const hint = findHakoiriMusumeExampleHint(
      example,
      placePieces(example, cells),
    );

    expect(hint).toBeNull();
  });
});

describe("listHakoiriMusumeTouchLockPieces", () => {
  const example: HakoiriMusumeHowToPlayExample = {
    ...parseFigureBoard("3x2;a.c/.bb"),
    hints: [],
  };

  test.each([
    ["手がかりの付いた、縦に動かせない駒", [0, 2, 4], 1, [0, 1]],
    ["上か下へ動かせる駒", [0, 2, 4], null, [0]],
    ["駒が動いた後の盤面で、上へ動かせる駒", [3, 2, 4], null, [0]],
    ["縦に動かせる駒が無いときは、空", [1, 2, 4], null, []],
  ] as const)("%sを返すこと", (_, cells, hintedPiece, expected) => {
    const pieceIndices = listHakoiriMusumeTouchLockPieces(
      example,
      placePieces(example, cells),
      hintedPiece === null
        ? null
        : { pieceIndex: hintedPiece, directions: ["left"] },
    );

    expect(pieceIndices).toEqual(expected);
  });
});

describe("isHakoiriMusumeExampleChanged", () => {
  const example = { ...parseFigureBoard("2x2;a./.."), hints: [] };

  test.each([
    ["始めの所にある", [0], false],
    ["始めの所から動いた", [1], true],
  ])("駒が%s盤面を正しく見分けること", (_, cells, expected) => {
    const changed = isHakoiriMusumeExampleChanged(
      example,
      placePieces(example, cells),
    );

    expect(changed).toBe(expected);
  });
});

describe("listHakoiriMusumeDirectionMarks", () => {
  const { layout, pieces } = parseFigureBoard("3x2;#ab/...");

  test("箱の中の向きだけに、空いたマスへは動かせ、壁とほかの駒へは動かせない札を並べること", () => {
    const marks = listHakoiriMusumeDirectionMarks(layout, { pieces }, 0);

    expect(marks).toEqual([
      { pieceIndex: 0, direction: "right", allowed: false },
      { pieceIndex: 0, direction: "down", allowed: true },
      { pieceIndex: 0, direction: "left", allowed: false },
    ]);
  });
});

describe("judgeHakoiriMusumeExampleStep", () => {
  const step = { pieceIndex: 0, direction: "down" } as const;

  describe("駒が動くかを答える例の場合", () => {
    const example: HakoiriMusumeStepExample = {
      ...parseFigureBoard("2x3;aa/b./.."),
      hints: [],
      step,
      question: "move",
    };

    test.each([
      ["進む先の片方がふさがった", [0, 2], "disallowed"],
      ["進む先がすべて空いた", [0, 4], "allowed"],
      ["その向きへ動かし終えた", [2, 4], "done"],
    ])("%s盤面の答えを返すこと", (_, cells, expected) => {
      const answer = judgeHakoiriMusumeExampleStep(
        example,
        placePieces(example, cells),
      );

      expect(answer).toBe(expected);
    });
  });

  describe("娘が箱から出るかを答える例の場合", () => {
    const example: HakoiriMusumeStepExample = {
      ...parseFigureBoard("2x3;A./Aa/..;bottom0-0@1.0"),
      hints: [],
      step,
      question: "exit",
    };

    test.each([
      ["次の手で出口の前に着く", [0, 3], "allowed"],
      ["出口の前がふさがった", [0, 4], "disallowed"],
      ["出口の前でない所へ進んだ", [3, 4], "disallowed"],
      ["出口の前に着いた", [2, 3], "done"],
    ])("%s盤面の答えを返すこと", (_, cells, expected) => {
      const answer = judgeHakoiriMusumeExampleStep(
        example,
        placePieces(example, cells),
      );

      expect(answer).toBe(expected);
    });
  });
});

describe("listHakoiriMusumeTargetArrivals", () => {
  const { layout, pieces } = parseFigureBoard(
    "2x4;../BB/../AA;bottom0-1@3.0;top0-1@0.0",
  );

  test("娘ごとに、行き先に着いているかを並べること", () => {
    const arrivals = listHakoiriMusumeTargetArrivals(layout, { pieces });

    expect(arrivals).toEqual([true, false]);
  });
});

describe("listHakoiriMusumeHintPoints", () => {
  const { layout, pieces } = parseFigureBoard("3x3;a../a../...");
  const hint = {
    pieceIndex: 0,
    directions: ["right", "right", "down"],
  } as const;

  test("行き先まで伸ばすと、駒の前の端から、曲がる所を通って行き先に着いた駒の前の端の手前までを返すこと", () => {
    const points = listHakoiriMusumeHintPoints(
      layout,
      { pieces },
      hint,
      "destination",
    );

    expect(points).toEqual([
      { x: 1, y: 1 },
      { x: 2.5, y: 1 },
      { x: 2.5, y: 2.8 },
    ]);
  });

  test("駒の中だけにすると、駒の真ん中から前の端までを返すこと", () => {
    const points = listHakoiriMusumeHintPoints(
      layout,
      { pieces },
      hint,
      "piece-edge",
    );

    expect(points).toEqual([
      { x: 0.5, y: 1 },
      { x: 1, y: 1 },
    ]);
  });
});
