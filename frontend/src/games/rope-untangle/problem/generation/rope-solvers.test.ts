import {
  countMinimumMoves,
  isSolvedByAnyFreeingOrder,
  searchAnySolution,
} from "@/games/rope-untangle/problem/generation/rope-solvers";
import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

function createSpace(text: string) {
  const { board, ropes } = parseRopeUntangleArrangement(text);
  return createRopeStateSpace(board, ropes);
}

describe("createRopeStateSpace", () => {
  test("重ならないロープの上下だけが違う盤を、同じ盤とみなすこと", () => {
    const { start, listMoves, countCrossings } = createSpace("6:02-13:");

    const { nexts } = listMoves(start);

    expect({
      moveCount: nexts.length,
      crossings: nexts.map(countCrossings).toSorted(),
      returns: nexts.map((next) => listMoves(next).nexts.includes(start)),
    }).toEqual({
      moveCount: 4,
      crossings: [0, 0, 1, 1],
      returns: [true, true, true, true],
    });
  });
});

describe("searchAnySolution", () => {
  const cases = [
    ["解ける盤は、解けるまでの最短手数", "13:1c-24-03-6b-59-8a:ab", 6],
    ["解けない盤は 0", "13:8c-3b-09-25-14-6a:2a", 0],
    [
      "調べる盤の上限までに分からない盤は null",
      "15:0e-1d-27-56-9b-4a-38:7a",
      null,
    ],
  ] as const;

  test.each(cases)("%sを返すこと", (_, text, expected) => {
    const { value } = searchAnySolution(createSpace(text));

    expect(value).toBe(expected);
  });
});

describe("countMinimumMoves", () => {
  test("動かせない端がある盤の最短手数を返すこと", () => {
    const space = createSpace("15:01-2e-48-5b-6c-7d-9a:07");

    const { value } = countMinimumMoves(space);

    expect(value).toBe(8);
  });
});

describe("isSolvedByAnyFreeingOrder", () => {
  const cases = [
    ["どのロープから外しても解ける盤", "10:05-27:", true],
    ["外す手だけでは解けない盤", "13:1c-24-03-6b-59-8a:ab", false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, text, expected) => {
    const isSolved = isSolvedByAnyFreeingOrder(createSpace(text));

    expect(isSolved).toBe(expected);
  });
});
