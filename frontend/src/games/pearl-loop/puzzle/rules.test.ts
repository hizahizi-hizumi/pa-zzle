import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopFinishedLoop,
  inspectPearlLoopBoard,
  isPearlLoopSolved,
} from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";

const board = parsePearlLoopBoard([
  ".W....",
  "...W..",
  ".....W",
  "W..W.W",
  "..WW..",
  "B.B...",
]);
const answer = parsePearlLoopThreads([
  "┌─┐・・・",
  "└┐└──┐",
  "┌┘┌┐・│",
  "│・││・│",
  "│・││┌┘",
  "└─┘└┘・",
]);

describe("isPearlLoopSolved", () => {
  test("答えの糸でクリアになること", () => {
    const solved = isPearlLoopSolved(board, answer);

    expect(solved).toBe(true);
  });

  test("答えからどの1本を足しても消しても、クリアにならないこと", () => {
    const solvedEdges = answer.flatMap(function changeOneEdge(state, edge) {
      const changed = answer.with(edge, state === "thread" ? null : "thread");
      return isPearlLoopSolved(board, changed) ? [edge] : [];
    });

    expect(solvedEdges).toEqual([]);
  });

  test("残った×はクリアの判定に効かないこと", () => {
    const crossed = answer.map((state) => state ?? "cross");

    const solved = isPearlLoopSolved(board, crossed);

    expect(solved).toBe(true);
  });

  const smallRows = ["B...", "...W", "...."];

  test.each([
    ["糸の無い", smallRows, ["・・・・", "・・・・", "・・・・"]],
    ["通っていない真珠のある", smallRows, ["┌─┐・", "│・│・", "└─┘・"]],
    [
      "真珠の決まりに合わない",
      ["W...", "....", "...."],
      ["┌──┐", "│・・│", "└──┘"],
    ],
    [
      "輪の外に糸の残る",
      ["B..", "...", "...", "..."],
      ["┌─┐", "│・│", "└─┘", "╶─╴"],
    ],
  ])("%s盤面をクリアにしないこと", (_, pearlRows, threadRows) => {
    const solved = isPearlLoopSolved(
      parsePearlLoopBoard(pearlRows),
      parsePearlLoopThreads(threadRows),
    );

    expect(solved).toBe(false);
  });
});

describe("inspectPearlLoopBoard", () => {
  test("途中の盤面では、合った真珠だけを知らせること", () => {
    const status = inspectPearlLoopBoard(
      board,
      parsePearlLoopThreads([
        "┌─┐・・・",
        "└┐└╴・・",
        "・╵・・・・",
        "・・・・・・",
        "・・・・・・",
        "・・・・・・",
      ]),
    );

    expect(status.pearlStates.flatMap((state) => state ?? [])).toEqual([
      "satisfied",
      ...Array(9).fill("pending"),
    ]);
    expect(status.branchingCells).toEqual([]);
    expect(status.prematureLoops).toEqual([]);
  });

  test("糸の無い盤面では何も知らせないこと", () => {
    const status = inspectPearlLoopBoard(
      board,
      createEmptyPearlLoopEdgeStates(board),
    );

    expect(new Set(status.pearlStates)).toEqual(new Set([null, "pending"]));
    expect(status.prematureLoops).toEqual([]);
  });

  test("答えの輪を、早く閉じた輪とみなさないこと", () => {
    const { prematureLoops } = inspectPearlLoopBoard(board, answer);

    expect(prematureLoops).toEqual([]);
  });

  const twoPearlRows = ["B....", ".....", "....W"];

  test.each([
    [
      "通っていない真珠がある輪",
      twoPearlRows,
      ["┌┐・・・", "└┘・・・", "・・・・・"],
      [{ cells: [0, 5, 6, 1], reason: "missed-pearl" }],
    ],
    [
      "真珠を分け合った2つの輪",
      twoPearlRows,
      ["┌┐・・・", "└┘・┌┐", "・・・└┘"],
      [
        { cells: [0, 5, 6, 1], reason: "missed-pearl" },
        { cells: [8, 13, 14, 9], reason: "missed-pearl" },
      ],
    ],
    [
      "全部の真珠を通り、外に糸が残る輪",
      ["B....", ".....", "....."],
      ["┌┐・・・", "└┘・・・", "・・・╶╴"],
      [{ cells: [0, 5, 6, 1], reason: "leftover-thread" }],
    ],
    ["枝分かれした輪", twoPearlRows, ["┌┬╴・・", "└┘・・・", "・・・・・"], []],
  ])(
    "%sから、早く閉じた輪とその理由を求めること",
    (_, pearlRows, threadRows, expected) => {
      const { prematureLoops } = inspectPearlLoopBoard(
        parsePearlLoopBoard(pearlRows),
        parsePearlLoopThreads(threadRows),
      );

      expect(prematureLoops).toEqual(expected);
    },
  );
});

describe("findPearlLoopFinishedLoop", () => {
  const oneBlackRows = ["B....", ".....", ".....", "....."];

  test.each([
    [
      "全部の真珠を通る輪の外に糸だけが残る",
      oneBlackRows,
      ["┌─┐・・", "│・│╶╴", "└─┘・・", "・・・・・"],
      [0, 5, 10, 11, 12, 7, 2, 1],
    ],
    [
      "決まりを破った真珠のある",
      oneBlackRows,
      ["┌┐・・・", "└┘╶╴・", "・・・・・", "・・・・・"],
      null,
    ],
    [
      "残った糸が枝分かれした",
      oneBlackRows,
      ["┌─┐・╷", "│・│╶┤", "└─┘・╵", "・・・・・"],
      null,
    ],
    [
      "ほかの輪のある",
      oneBlackRows,
      ["┌─┐┌┐", "│・│└┘", "└─┘・・", "・・・・・"],
      null,
    ],
    [
      "残った糸の無い",
      oneBlackRows,
      ["┌─┐・・", "│・│・・", "└─┘・・", "・・・・・"],
      null,
    ],
  ])(
    "%s盤面から、残った糸を消せば仕上がる輪を求めること",
    (_, pearlRows, threadRows, expected) => {
      const status = inspectPearlLoopBoard(
        parsePearlLoopBoard(pearlRows),
        parsePearlLoopThreads(threadRows),
      );

      const loop = findPearlLoopFinishedLoop(status);

      expect(loop?.toSorted((one, other) => one - other) ?? null).toEqual(
        expected?.toSorted((one, other) => one - other) ?? null,
      );
    },
  );
});
