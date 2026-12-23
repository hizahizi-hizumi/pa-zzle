import {
  type FleetPuzzleBoard,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  findFleetPuzzleRuleViolations,
  getFleetPuzzleClueState,
  isFleetPuzzleSolved,
  listFleetPuzzleNewlyFoundShips,
  readFleetPuzzleImpliedWater,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";

const markByNotation = { "#": "ship", "~": "water", ".": null } as const;

function parseMarks(rows: readonly string[]): FleetPuzzleMarks {
  return Array.from(
    rows.join(""),
    (notation) => markByNotation[notation as keyof typeof markByNotation],
  );
}

/** 難易度の調査の代表の問題と、調査コードで求めた答え（`#` が船）。L1 の 6×6、L3 の 9×9、L5 の 10×10。 */
const solvedSamples = [
  {
    board: parseFleetPuzzleBoard(
      "6x6|322111|401311|213202|............~.......L...............",
    ),
    answer: parseMarks([
      ".###.#",
      "......",
      ".....#",
      "#.##..",
      "#.....",
      "..#...",
    ]),
  },
  {
    board: parseFleetPuzzleBoard(
      "9x9|4332221111|230215223|122411423|.................................T...............R...........................L...",
    ),
    answer: parseMarks([
      ".......##",
      ".###.....",
      ".........",
      "...#..#..",
      "......#..",
      ".####...#",
      "......#.#",
      "#..#.....",
      ".....###.",
    ]),
  },
  {
    board: parseFleetPuzzleBoard(
      "10x10|5433222111|4132431114|2123615040|..........................M.............................B.............O...........................~.",
    ),
    answer: parseMarks([
      "##.##.....",
      "......#...",
      "...##.#...",
      "......#.#.",
      "..#.#.#.#.",
      "....#.#.#.",
      "....#.....",
      "#.........",
      "........#.",
      "..####....",
    ]),
  },
] as const;

const board = parseFleetPuzzleBoard("4x4|211|1111|2200|................");

describe("getFleetPuzzleClueState", () => {
  const marks = parseMarks(["##..", "#...", "....", "...~"]);
  const cases = [
    ["船が数字より多い行", { axis: "row", index: 0 }, "over"],
    ["船が数字とちょうどの行", { axis: "row", index: 1 }, "exact"],
    ["船が数字より少ない行", { axis: "row", index: 2 }, "short"],
    ["船が数字とちょうどの列", { axis: "column", index: 0 }, "exact"],
    ["船が無くてよい列", { axis: "column", index: 3 }, "exact"],
  ] as const;

  test.each(cases)("%s の比べを返すこと", (_, line, expected) => {
    const result = getFleetPuzzleClueState(board, marks, line);

    expect(result).toBe(expected);
  });
});

describe("findFleetPuzzleRuleViolations", () => {
  const touchingCases = [
    ["斜めに接する船", parseMarks(["#...", ".#..", "....", "...."]), [[0, 5]]],
    [
      "直角に曲がった形",
      parseMarks(["##..", "#...", "....", "...."]),
      [[1, 4]],
    ],
    ["1マス空けて離れた船", parseMarks(["#.#.", "....", "#...", "...."]), []],
  ] as const;

  test.each(touchingCases)(
    "%s のくっついているマスの組を返すこと",
    (_, marks, expected) => {
      const result = findFleetPuzzleRuleViolations(board, marks);

      expect(result.touchingPairs).toEqual(expected);
    },
  );

  describe("見えている左端の、左に船を置いた場合", () => {
    const boardWithLeftEnd = parseFleetPuzzleBoard(
      "4x4|211|1111|2200|.....L..........",
    );
    const marks = parseMarks(["....", "##..", "....", "...."]);

    test("左端と、左に置いた船をくっついている組として返すこと", () => {
      const result = findFleetPuzzleRuleViolations(boardWithLeftEnd, marks);

      expect(result.touchingPairs).toEqual([[5, 4]]);
    });
  });

  describe("数字より多く船を置いた場合", () => {
    const marks = parseMarks(["##..", "....", "....", "...#"]);

    test("多すぎる行と列だけを返すこと", () => {
      const result = findFleetPuzzleRuleViolations(board, marks);

      expect(result.overfilledLines).toEqual([
        { axis: "row", index: 0 },
        { axis: "column", index: 3 },
      ]);
    });
  });

  const overlongCases = [
    [
      "最長の船より長く続いた船",
      parseMarks(["###.", "....", "....", "...."]),
      [[0, 1, 2]],
    ],
    [
      "最長の船と同じ長さの船",
      parseMarks(["##..", "....", "....", "...."]),
      [],
    ],
  ] as const;

  test.each(overlongCases)(
    "%s のうち、長すぎるものだけを返すこと",
    (_, marks, expected) => {
      const result = findFleetPuzzleRuleViolations(board, marks);

      expect(result.overlongRuns).toEqual(expected);
    },
  );

  /** どの例でも空白を海と読まないよう、船の数が数字に届かない盤面。 */
  const unmatchedBoard = parseFleetPuzzleBoard(
    "4x4|4211|3131|3311|................",
  );
  const surplusCases = [
    [
      "両端が決まった同じ長さの船が一覧より多い盤面",
      parseMarks(["##~.", "~~~.", "##~.", "...."]),
      [
        [0, 1],
        [8, 9],
      ],
    ],
    [
      "まだ伸びるかもしれない船を足すと一覧より多い盤面",
      parseMarks(["##~.", "~~~.", "##..", "...."]),
      [],
    ],
    [
      "2隻のうち1隻がほかの船とくっついている盤面",
      parseMarks(["##~.", "~~#.", "##~.", "...."]),
      [],
    ],
  ] as const;

  test.each(surplusCases)(
    "%s で、数の多すぎる船を返すこと",
    (_, marks, expected) => {
      const result = findFleetPuzzleRuleViolations(unmatchedBoard, marks);

      expect(result.surplusShips).toEqual(expected);
    },
  );
});

describe("readFleetPuzzleImpliedWater", () => {
  const marks = parseMarks(["#...", "....", "~...", "...."]);
  const impliedBoard = { ...board, columnClues: [2, 1, 1, 0] };

  test("船の数が数字に届いた行と列の空白だけを海として読むこと", () => {
    const result = readFleetPuzzleImpliedWater(impliedBoard, marks);

    expect(result).toEqual(parseMarks(["#~~~", "...~", "~..~", "...~"]));
  });
});

describe("countFleetPuzzleFleet", () => {
  const cases = [
    ["海で両端が決まった船", ["##~.", "~~~.", "#~..", "~..."], [1, 1]],
    [
      "海を塗らなくても、数字の合った行と列で端が決まった船",
      ["....", "....", "....", "#..."],
      [0, 1],
    ],
    ["端が決まらない船", ["....", "....", "....", ".#.."], [0, 0]],
    [
      "両端が決まっていても、くっついている船",
      ["##~.", "~~#~", "..~.", "...."],
      [0, 0],
    ],
  ] as const;
  const matchedBoard = { ...board, columnClues: [1, 2, 0, 1] };

  test.each(cases)(
    "%s を、長い順の長さごとに数えること",
    (_, rows, expected) => {
      const result = countFleetPuzzleFleet(matchedBoard, parseMarks(rows));

      expect(result).toEqual([
        { length: 2, requiredCount: 1, foundCount: expected[0] },
        { length: 1, requiredCount: 2, foundCount: expected[1] },
      ]);
    },
  );
});

describe("listFleetPuzzleNewlyFoundShips", () => {
  const board = parseFleetPuzzleBoard(
    "5x5|33222221111|44444|44444|.........................",
  );
  const cases = [
    [
      "海を付けて端が決まった船を、置いた所から離れていても返す",
      ["##...", ".....", ".....", ".....", "....."],
      ["##~..", ".....", ".....", ".....", "....."],
      [[0, 1]],
    ],
    [
      "同時に決まった船を全部返す",
      ["##...", ".....", "##...", ".....", "....."],
      ["##~..", ".....", "##~..", ".....", "....."],
      [
        [0, 1],
        [10, 11],
      ],
    ],
    [
      "前から決まっていた船は返さない",
      ["##~..", ".....", ".....", ".....", "....."],
      ["##~..", ".....", "#....", ".....", "....."],
      [],
    ],
    [
      "決まっていた船が伸びて、違う長さで決まれば返す",
      ["##~..", ".....", ".....", ".....", "....."],
      ["###~.", ".....", ".....", ".....", "....."],
      [[0, 1, 2]],
    ],
    [
      "ほかの船とくっついた船は返さない",
      ["##...", "..#..", ".....", ".....", "....."],
      ["##~..", "..#..", ".....", ".....", "....."],
      [],
    ],
    [
      "一覧にある長さより長い船は返さない",
      ["####.", ".....", ".....", ".....", "....."],
      ["####~", ".....", ".....", ".....", "....."],
      [],
    ],
  ] as const;

  test.each(cases)("%s こと", (_, before, after, expected) => {
    const ships = listFleetPuzzleNewlyFoundShips(
      board,
      parseMarks(before),
      parseMarks(after),
    );

    expect(ships).toEqual(expected);
  });

  test("船が数字より多い行や列を通る船は返さないこと", () => {
    const overfilledBoard = parseFleetPuzzleBoard("3x3|21|120|111|.........");

    const ships = listFleetPuzzleNewlyFoundShips(
      overfilledBoard,
      parseMarks(["#..", "...", "..."]),
      parseMarks(["##.", "...", "..."]),
    );

    expect(ships).toEqual([]);
  });
});

describe("isFleetPuzzleSolved", () => {
  test.each(solvedSamples)(
    "海を塗らずに答えの船をすべて置いた盤面を解けたとすること",
    ({ board: sampleBoard, answer }) => {
      const result = isFleetPuzzleSolved(sampleBoard, answer);

      expect(result).toBe(true);
    },
  );

  const [{ board: sampleBoard, answer }] = solvedSamples;

  test("1マスでも船が足りない盤面を解けたとしないこと", () => {
    const result = isFleetPuzzleSolved(sampleBoard, answer.with(5, null));

    expect(result).toBe(false);
  });

  describe("数字と船の一覧が合っても、見えている形と違う場合", () => {
    const boardWithTopEnd = parseFleetPuzzleBoard("3x3|111|201|201|T........");
    const marks = parseMarks(["#.#", "...", "#.."]);

    test("解けたとしないこと", () => {
      const result = isFleetPuzzleSolved(boardWithTopEnd, marks);

      expect(result).toBe(false);
    });
  });
});

describe("性質", () => {
  type Slot = { cells: number[]; shapes: string[]; ends: (number | null)[] };

  /** 盤に置けるすべての船の置き方。`ends` は両端の先（1マスの船は四方）。 */
  function listSlots(size: number): Slot[] {
    function cellAt(row: number, column: number): number | null {
      return row >= 0 && row < size && column >= 0 && column < size
        ? row * size + column
        : null;
    }
    const slots: Slot[] = [];
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        slots.push({
          cells: [row * size + column],
          shapes: ["single"],
          ends: [
            cellAt(row - 1, column),
            cellAt(row + 1, column),
            cellAt(row, column - 1),
            cellAt(row, column + 1),
          ],
        });
        for (let length = 2; length <= size; length += 1) {
          const middles = Array<string>(length - 2).fill("middle");
          if (column + length <= size) {
            slots.push({
              cells: Array.from(
                { length },
                (_, offset) => row * size + column + offset,
              ),
              shapes: ["left", ...middles, "right"],
              ends: [cellAt(row, column - 1), cellAt(row, column + length)],
            });
          }
          if (row + length <= size) {
            slots.push({
              cells: Array.from(
                { length },
                (_, offset) => (row + offset) * size + column,
              ),
              shapes: ["top", ...middles, "bottom"],
              ends: [cellAt(row - 1, column), cellAt(row + length, column)],
            });
          }
        }
      }
    }
    return slots;
  }

  function areAdjacent(size: number, left: number, right: number): boolean {
    const rowGap = Math.abs(Math.floor(left / size) - Math.floor(right / size));
    const columnGap = Math.abs((left % size) - (right % size));
    return Math.max(rowGap, columnGap) === 1;
  }

  /** 見えている形で決まる、`from` のマスから `to` の隣へ船が続けるか。 */
  function canContinue(
    { givens, size }: FleetPuzzleBoard,
    from: number,
    to: number,
  ): boolean {
    const step = to - from;
    switch (givens[from]) {
      case "left":
        return step === 1;
      case "right":
        return step === -1;
      case "top":
        return step === size;
      case "bottom":
        return step === -size;
      case "single":
        return false;
      default:
        return true;
    }
  }

  function judgeNaively(target: FleetPuzzleBoard, marks: FleetPuzzleMarks) {
    const { size, givens, fleet, rowClues, columnClues } = target;
    const slots = listSlots(size);
    const shipCells = marks.flatMap((mark, cellIndex) =>
      mark === "ship" ? [cellIndex] : [],
    );
    const touching = shipCells.filter((cell) =>
      shipCells.some((other) => {
        if (!areAdjacent(size, cell, other)) {
          return false;
        }
        const diagonal = ![1, size].includes(Math.abs(cell - other));
        return (
          diagonal ||
          !canContinue(target, cell, other) ||
          !canContinue(target, other, cell)
        );
      }),
    );
    const settledLines = [
      ...rowClues.map((clue, row) => ({
        clue,
        includes: (cell: number) => Math.floor(cell / size) === row,
      })),
      ...columnClues.map((clue, column) => ({
        clue,
        includes: (cell: number) => cell % size === column,
      })),
    ].filter(({ clue, includes }) => shipCells.filter(includes).length >= clue);
    function isWater(cell: number) {
      return (
        marks[cell] === "water" ||
        (marks[cell] === null &&
          settledLines.some(({ includes }) => includes(cell)))
      );
    }
    const longest = Math.max(...fleet);
    const found = slots
      .filter(({ cells, shapes, ends }) => {
        const alone = shipCells.every(
          (other) =>
            cells.includes(other) ||
            cells.every((cell) => !areAdjacent(size, cell, other)),
        );
        const shapesMatch = cells.every((cell, position) => {
          const given = givens[cell] ?? null;
          return given === null || given === shapes[position];
        });
        const endsClosed = ends.every(
          (end) =>
            end === null ||
            isWater(end) ||
            cells.some(
              (cell) =>
                [1, size].includes(Math.abs(cell - end)) &&
                areAdjacent(size, cell, end) &&
                !canContinue(target, cell, end),
            ),
        );
        return (
          cells.length <= longest &&
          cells.every((cell) => marks[cell] === "ship") &&
          alone &&
          shapesMatch &&
          endsClosed
        );
      })
      .map(({ cells }) => cells);
    function countLength(ships: readonly { length: number }[], length: number) {
      return ships.filter((ship) => ship.length === length).length;
    }
    const fleetShips = fleet.map((length) => ({ length }));
    const overlongCells = slots
      .filter(
        ({ cells }) =>
          cells.length === longest + 1 &&
          cells.every((cell) => marks[cell] === "ship"),
      )
      .flatMap(({ cells }) => cells);
    const lines = [
      ...rowClues.map((clue, index) => ({ axis: "row", index, clue })),
      ...columnClues.map((clue, index) => ({ axis: "column", index, clue })),
    ].map(({ axis, index, clue }) => ({
      axis,
      index,
      surplus:
        shipCells.filter(
          (cell) =>
            (axis === "row" ? Math.floor(cell / size) : cell % size) === index,
        ).length - clue,
    }));
    return {
      touching,
      overfilledLines: lines
        .filter(({ surplus }) => surplus > 0)
        .map(({ axis, index }) => ({ axis, index })),
      overlongCells: [...new Set(overlongCells)].sort((a, b) => a - b),
      surplusShips: found.filter(
        ({ length }) =>
          countLength(found, length) > countLength(fleetShips, length),
      ),
      foundCounts: [...new Set(fleet)].map((length) =>
        countLength(found, length),
      ),
    };
  }

  function createRandomMarks(
    target: FleetPuzzleBoard,
    answer: FleetPuzzleMarks,
    random: ProblemRandom,
  ): FleetPuzzleMarks {
    const mistakeRate = pickProblemValue([0, 0.05, 0.3], random);
    const blankRate = pickProblemValue([0, 0.2, 0.7], random);
    return answer.map((mark, cellIndex): FleetPuzzleMark => {
      const answerMark = mark ?? "water";
      if (target.givens[cellIndex] !== null) {
        return answerMark;
      }
      if (random() < blankRate) {
        return null;
      }
      const mistaken = random() < mistakeRate;
      return mistaken === (answerMark === "ship") ? "water" : "ship";
    });
  }

  const sampleCount = 60;
  const random = createProblemSeededRandom("fleet-puzzle-rules");
  const partialSamples = solvedSamples.flatMap(({ board: target, answer }) =>
    Array.from({ length: sampleCount }, () => ({
      target,
      answer,
      marks: createRandomMarks(target, answer, random),
    })),
  );

  test("途中の盤面の違反と見つけた船が、置き方を総当たりする素朴な判定と一致すること", () => {
    const result = partialSamples.map(({ target, marks }) => {
      const violations = findFleetPuzzleRuleViolations(target, marks);
      return {
        touching: [...new Set(violations.touchingPairs.flat())].sort(
          (a, b) => a - b,
        ),
        overfilledLines: violations.overfilledLines,
        overlongCells: [...new Set(violations.overlongRuns.flat())].sort(
          (a, b) => a - b,
        ),
        surplusShips: violations.surplusShips,
        foundCounts: countFleetPuzzleFleet(target, marks).map(
          ({ foundCount }) => foundCount,
        ),
      };
    });

    expect(result).toEqual(
      partialSamples.map(({ target, marks }) => judgeNaively(target, marks)),
    );
  });

  test("途中の盤面は、船が答えとすべて同じときだけ解けたとすること", () => {
    const result = partialSamples.map(({ target, marks }) =>
      isFleetPuzzleSolved(target, marks),
    );

    expect(result).toEqual(
      partialSamples.map(({ answer, marks }) =>
        answer.every(
          (mark, cellIndex) =>
            (mark === "ship") === (marks[cellIndex] === "ship"),
        ),
      ),
    );
  });
});
