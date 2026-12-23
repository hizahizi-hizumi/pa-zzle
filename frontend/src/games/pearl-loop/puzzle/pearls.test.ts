import {
  type PearlLoopBoard,
  type PearlLoopPearl,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import {
  getPearlLoopPearlState,
  type PearlLoopPearlState,
} from "@/games/pearl-loop/puzzle/pearls";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 真珠のとなりのマスから先へも、盤の端に当たらずに糸を引ける広さ。 */
const columns = 5;
const center = 12;
/** マスの番号の差で表した4つの向き。 */
const steps = [-columns, 1, columns, -1] as const;

function createCenterBoard(pearl: PearlLoopPearl): PearlLoopBoard {
  const notation = pearl === "white" ? "W" : "B";
  return parsePearlLoopBoard([
    ".....",
    ".....",
    `..${notation}..`,
    ".....",
    ".....",
  ]);
}

/** 真珠とその両どなりを通り終えた糸。`ways` は、マスごとの、糸が出ていく2つの向き。 */
type Completion = {
  ways: ReadonlyMap<number, readonly [number, number]>;
  satisfies: Record<PearlLoopPearl, boolean>;
};

function isStraight([one, other]: readonly [number, number]): boolean {
  return one + other === 0;
}

function enumerateCompletions(): Completion[] {
  const pearlWays = steps.flatMap((one, index) =>
    steps.slice(index + 1).map((other) => [one, other] as const),
  );
  return pearlWays.flatMap(function completeNeighbors(pearlWay) {
    const [one, other] = pearlWay;
    const waysOut = (step: number) =>
      steps.filter((out) => out !== -step).map((out) => [-step, out] as const);
    return waysOut(one).flatMap((oneWay) =>
      waysOut(other).map(function toCompletion(otherWay): Completion {
        const straights = [isStraight(oneWay), isStraight(otherWay)];
        return {
          ways: new Map([
            [center, pearlWay],
            [center + one, oneWay],
            [center + other, otherWay],
          ]),
          satisfies: {
            white: isStraight(pearlWay) && straights.includes(false),
            black: !isStraight(pearlWay) && !straights.includes(false),
          },
        };
      }),
    );
  });
}

const completions = enumerateCompletions();

function listThreadSteps(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): number[] {
  return edgeStates.flatMap(function toStep(state, edge) {
    const cells = getPearlLoopEdgeCells(board, edge);
    if (state !== "thread" || !cells.includes(cell)) {
      return [];
    }
    return [cells[0] + cells[1] - 2 * cell];
  });
}

function judgeByCompletions(
  board: PearlLoopBoard,
  pearl: PearlLoopPearl,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopPearlState {
  if (listThreadSteps(board, edgeStates, center).length < 2) {
    return "pending";
  }
  const reachable = completions.filter(({ ways }) =>
    [...ways].every(([cell, way]) =>
      listThreadSteps(board, edgeStates, cell).every((step) =>
        (way as readonly number[]).includes(step),
      ),
    ),
  );
  if (reachable.every(({ satisfies }) => satisfies[pearl])) {
    return "satisfied";
  }
  return reachable.some(({ satisfies }) => satisfies[pearl])
    ? "pending"
    : "broken";
}

/** 枝分かれしないように、無作為の順に糸を引く。 */
function drawRandomThreads(
  board: PearlLoopBoard,
  random: ProblemRandom,
): PearlLoopEdgeStates {
  const empty = createEmptyPearlLoopEdgeStates(board);
  const threadCounts = new Map<number, number>();
  const density = random();
  return shuffleProblemValues([...empty.keys()], random).reduce(
    function drawIfOpen(edgeStates, edge) {
      const cells = getPearlLoopEdgeCells(board, edge);
      const open = cells.every((cell) => (threadCounts.get(cell) ?? 0) < 2);
      if (!open || random() > density) {
        return edgeStates;
      }
      for (const cell of cells) {
        threadCounts.set(cell, (threadCounts.get(cell) ?? 0) + 1);
      }
      return edgeStates.with(edge, "thread");
    },
    empty,
  );
}

describe("getPearlLoopPearlState", () => {
  describe.each(["white", "black"] as const)("%s の真珠", (pearl) => {
    const board = createCenterBoard(pearl);
    const random = createProblemSeededRandom(`pearl-state-${pearl}`);
    const samples = Array.from({ length: 400 }, () =>
      drawRandomThreads(board, random),
    );

    test("無作為に引いた途中の盤面で、続きの通り方を全部並べた判定と一致すること", () => {
      const states = samples.map((edgeStates) =>
        getPearlLoopPearlState(board, edgeStates, center),
      );

      expect(states).toEqual(
        samples.map((edgeStates) =>
          judgeByCompletions(board, pearl, edgeStates),
        ),
      );
      expect(new Set(states)).toEqual(
        new Set(["pending", "satisfied", "broken"]),
      );
    });
  });

  const whiteRows = ["...", ".W.", "..."];
  const blackRows = ["...", ".B.", "..."];

  test.each([
    [
      "白をまっすぐ通り、片側だけ曲がった",
      whiteRows,
      ["・・╷", "╶─┘", "・・・"],
      "satisfied",
    ],
    ["白の所で曲がった", whiteRows, ["・╷・", "╶┘・", "・・・"], "broken"],
    [
      "白をまっすぐ通り、両どなりがまだ決まらない",
      whiteRows,
      ["・・・", "╶─╴", "・・・"],
      "pending",
    ],
    ["黒をまっすぐ通った", blackRows, ["・・・", "╶─╴", "・・・"], "broken"],
    ["黒のとなりで曲がった", blackRows, ["・╷・", "・└┐", "・・╵"], "broken"],
    [
      "黒の片側だけを引き、そのとなりで曲がった",
      blackRows,
      ["・・・", "・╶┐", "・・╵"],
      "pending",
    ],
    [
      "黒の両どなりが盤の端で、まっすぐ抜けられない",
      blackRows,
      ["・╷・", "・└╴", "・・・"],
      "pending",
    ],
    ["真珠の所で枝分かれした", whiteRows, ["・╷・", "╶┴╴", "・・・"], "broken"],
    [
      "となりのマスで枝分かれした",
      whiteRows,
      ["・・╷", "╶─┤", "・・╵"],
      "pending",
    ],
  ] as const)("%s盤面を判定すること", (_, pearlRows, threadRows, expected) => {
    const state = getPearlLoopPearlState(
      parsePearlLoopBoard(pearlRows),
      parsePearlLoopThreads(threadRows),
      4,
    );

    expect(state).toBe(expected);
  });

  describe("真珠のまわりが全部×の場合", () => {
    const board = parsePearlLoopBoard(blackRows);
    const edgeStates = createEmptyPearlLoopEdgeStates(board).map(
      () => "cross" as const,
    );

    test("まだ決まっていないとみなすこと", () => {
      const state = getPearlLoopPearlState(board, edgeStates, 4);

      expect(state).toBe("pending");
    });
  });

  test("真珠の無いマスには null を返すこと", () => {
    const board = parsePearlLoopBoard(whiteRows);

    const state = getPearlLoopPearlState(
      board,
      createEmptyPearlLoopEdgeStates(board),
      0,
    );

    expect(state).toBeNull();
  });
});
