import {
  type PearlLoopBoard,
  type PearlLoopPearl,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { findPearlLoopEdgeBetween } from "@/games/pearl-loop/puzzle/grid";
import {
  getPearlLoopPearlState,
  type PearlLoopPearlState,
} from "@/games/pearl-loop/puzzle/pearls";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  createProblemSeededRandom,
  type ProblemRandom,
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

/** 真珠から出る4本と、真珠のとなりの4マスから先へ出る3本ずつの、始めと終わりのマス。 */
const nearbyLinks = steps.flatMap((step) => [
  [center, center + step] as const,
  ...steps
    .filter((onward) => onward !== -step)
    .map((onward) => [center + step, center + step + onward] as const),
]);

/** `nearbyLinks` のどれに糸があるかを、並びの番号を桁とする2進数で表す。 */
type LinkMask = number;

function listThreadSteps(mask: LinkMask, cell: number): number[] {
  return nearbyLinks.flatMap(function toStep([from, to], link) {
    if ((mask & (1 << link)) === 0 || (from !== cell && to !== cell)) {
      return [];
    }
    return [from + to - 2 * cell];
  });
}

function isStraight(threadSteps: readonly number[]): boolean {
  return threadSteps.reduce((sum, step) => sum + step, 0) === 0;
}

type Completion = {
  mask: LinkMask;
  satisfies: Record<PearlLoopPearl, boolean>;
};

/** 真珠と、糸でつながった両どなりのマスを、どれも糸2本で通り終えた引き方の全部。 */
const completions = Array.from(
  { length: 1 << nearbyLinks.length },
  (_, mask) => mask,
).flatMap(function toCompletion(mask): Completion[] {
  const pearlSteps = listThreadSteps(mask, center);
  const neighborSteps = pearlSteps.map((step) =>
    listThreadSteps(mask, center + step),
  );
  if ([pearlSteps, ...neighborSteps].some(({ length }) => length !== 2)) {
    return [];
  }
  const straightCount = neighborSteps.filter(isStraight).length;
  return [
    {
      mask,
      satisfies: {
        white: isStraight(pearlSteps) && straightCount < 2,
        black: !isStraight(pearlSteps) && straightCount === 2,
      },
    },
  ];
});

function readNearbyThreads(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): LinkMask {
  return nearbyLinks.reduce(function addThread(threads, cells, link) {
    const edge = findPearlLoopEdgeBetween(board, ...cells);
    return edge !== null && edgeStates[edge] === "thread"
      ? threads | (1 << link)
      : threads;
  }, 0);
}

/** 枝分かれしたとなりのマスは、どの糸が残るか決まらないので、そこから先へ出る糸を無いものとして読む。 */
function dropBranchingNeighbors(mask: LinkMask): LinkMask {
  return nearbyLinks.reduce(function dropBranching(threads, [from], link) {
    const branching = from !== center && listThreadSteps(mask, from).length > 2;
    return branching ? threads & ~(1 << link) : threads;
  }, mask);
}

/** 今の糸に足すだけで行き着ける、真珠と両どなりのマスを通り終えた引き方。 */
function listReachableCompletions(mask: LinkMask): Completion[] {
  const threads = dropBranchingNeighbors(mask);
  return completions.filter(
    ({ mask: completed }) => (completed & threads) === threads,
  );
}

/** 真珠から出た糸が、となりのマスをまっすぐ抜けたか曲がったか。糸が2本そろい、枝分かれしていないときだけ決まる。 */
function judgeByDrawnThreads(
  mask: LinkMask,
  pearl: PearlLoopPearl,
): PearlLoopPearlState {
  const pearlSteps = listThreadSteps(mask, center);
  if (pearlSteps.length > 2) {
    return "broken";
  }
  const decidedNeighbors = pearlSteps
    .map((step) => listThreadSteps(mask, center + step))
    .filter(({ length }) => length === 2);
  const straightCount = decidedNeighbors.filter(isStraight).length;
  const turnCount = decidedNeighbors.length - straightCount;
  const passed = pearlSteps.length === 2;
  const straight = passed && isStraight(pearlSteps);
  const [broken, satisfied] =
    pearl === "black"
      ? [straight || turnCount > 0, passed && straightCount === 2]
      : [passed && (!straight || straightCount === 2), passed && turnCount > 0];
  if (broken) {
    return "broken";
  }
  return satisfied ? "satisfied" : "pending";
}

function drawRandomThreads(
  board: PearlLoopBoard,
  random: ProblemRandom,
): PearlLoopEdgeStates {
  const density = random() * 0.7;
  return createEmptyPearlLoopEdgeStates(board).map(() =>
    random() < density ? "thread" : null,
  );
}

describe("getPearlLoopPearlState", () => {
  describe.each(["white", "black"] as const)("%s の真珠", (pearl) => {
    const board = createCenterBoard(pearl);
    const random = createProblemSeededRandom(`pearl-state-${pearl}`);
    const samples = Array.from({ length: 400 }, () =>
      drawRandomThreads(board, random),
    );

    const masks = samples.map((edgeStates) =>
      readNearbyThreads(board, edgeStates),
    );

    test("枝分かれと片側だけの糸を含む無作為の途中の盤面で、引いてある糸の通り方と一致すること", () => {
      const states = samples.map((edgeStates) =>
        getPearlLoopPearlState(board, edgeStates, center),
      );

      expect(states).toEqual(
        masks.map((mask) => judgeByDrawnThreads(mask, pearl)),
      );
      expect(new Set(states)).toEqual(
        new Set(["pending", "satisfied", "broken"]),
      );
    });

    test.each([
      ["破った", "broken", false],
      ["合った", "satisfied", true],
    ] as const)(
      "%s真珠は、糸をどう足しても判定が覆らないこと",
      (_, state, satisfied) => {
        const judgedMasks = masks.filter(
          (_mask, index) =>
            getPearlLoopPearlState(board, samples[index] ?? [], center) ===
            state,
        );

        const overturned = judgedMasks.filter((mask) =>
          listReachableCompletions(mask).some(
            ({ satisfies }) => satisfies[pearl] !== satisfied,
          ),
        );

        expect(judgedMasks.length).toBeGreaterThan(0);
        expect(overturned).toEqual([]);
      },
    );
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
      "broken",
    ],
    [
      "黒の片側だけを引き、そのとなりがまだ決まらない",
      blackRows,
      ["・・・", "・╶╴", "・・・"],
      "pending",
    ],
    [
      "白の片側だけを引き、そのとなりで曲がった",
      whiteRows,
      ["・・・", "・╶┐", "・・╵"],
      "pending",
    ],
    [
      "白の片側だけを引き、反対側のとなりをほかの糸が通り抜けている",
      whiteRows,
      ["╷・・", "│╶╴", "╵・・"],
      "pending",
    ],
    [
      "まだ糸の届かない白の、縦と横のとなりをほかの糸が通り抜けている",
      whiteRows,
      ["┌─╴", "│・・", "╵・・"],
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
      "白をまっすぐ通り、片側のとなりだけが枝分かれした",
      whiteRows,
      ["・・╷", "╶─┤", "・・╵"],
      "pending",
    ],
    [
      "白をまっすぐ通り、片側で曲がって反対側のとなりが枝分かれした",
      whiteRows,
      ["・・╷", "┌─┤", "╵・╵"],
      "satisfied",
    ],
    [
      "白の所で曲がり、となりのマスが枝分かれした",
      whiteRows,
      ["╶┬╴", "╶┘・", "・・・"],
      "broken",
    ],
    [
      "黒をまっすぐ通り、となりのマスが枝分かれした",
      blackRows,
      ["・・╷", "╶─┤", "・・╵"],
      "broken",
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
