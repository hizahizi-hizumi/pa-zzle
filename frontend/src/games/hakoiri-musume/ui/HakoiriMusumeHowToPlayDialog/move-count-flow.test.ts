import { moveCountFlows } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/move-count-flow";

/** 図の盤面（3列）での小駒と横長の左上のマス。 */
function listCells(flow: (typeof moveCountFlows)[keyof typeof moveCountFlows]) {
  return flow.frames.map(({ pieces }) => pieces.map(({ cell }) => cell));
}

describe("moveCountFlows", () => {
  const start = [0, 3];
  const smallMoved = [1, 3];

  test.each([
    [
      "同じ駒を続けて動かす流れを1手",
      moveCountFlows.samePiece,
      [start, smallMoved, [2, 3]],
      1,
    ],
    [
      "別の駒を動かす流れを2手",
      moveCountFlows.otherPiece,
      [start, smallMoved, [1, 4]],
      2,
    ],
    [
      "続けて元の所へ戻す流れを0手",
      moveCountFlows.returned,
      [start, smallMoved, start],
      0,
    ],
    [
      "待ったで取り消す流れを1手",
      moveCountFlows.undone,
      [start, smallMoved, start],
      1,
    ],
  ])("%sと数え、コマごとの盤面を並べること", (_, flow, cells, moveCount) => {
    const shownCells = listCells(flow);

    expect(shownCells).toEqual(cells);
    expect(flow.moveCount).toBe(moveCount);
  });

  test("次に動かす駒だけを、動かす前のコマで示すこと", () => {
    const operated = moveCountFlows.otherPiece.frames.map(
      ({ operatedPieceIndex }) => operatedPieceIndex,
    );

    expect(operated).toEqual([0, 1, null]);
  });
});
