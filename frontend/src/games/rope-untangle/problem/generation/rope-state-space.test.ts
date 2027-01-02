import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

describe("createRopeStateSpace", () => {
  const { board, ropes } = parseRopeUntangleArrangement("6:02-13:");
  const { start, listMoves, countCrossings } = createRopeStateSpace(
    board,
    ropes,
  );

  test("重ならないロープの上下だけが違う盤を、同じ盤とみなすこと", () => {
    const { nexts } = listMoves(start);
    const crossings = nexts.map(countCrossings).toSorted();
    const returns = nexts.map((next) => listMoves(next).nexts.includes(start));

    expect(crossings).toEqual([0, 0, 1, 1]);
    expect(returns).toEqual([true, true, true, true]);
  });
});
