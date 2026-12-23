import {
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  closesLoopPuzzleLoop,
  type LoopPuzzleTutorialReadingKind,
  listLoopPuzzleTutorialReadings,
} from "@/games/loop-puzzle/tutorial/reading";

/** 盤面の辺は、横が上の段から 0・1、2・3、4・5、縦が 6・7・8、9・10・11。 */
function draw(
  board: LoopPuzzleBoard,
  lines: readonly number[],
  crosses: readonly number[] = [],
): LoopPuzzleEdgeStates {
  const drawn = lines.reduce<LoopPuzzleEdgeStates>(
    (edgeStates, edge) => edgeStates.with(edge, "line"),
    createEmptyLoopPuzzleEdgeStates(board),
  );
  return crosses.reduce<LoopPuzzleEdgeStates>(
    (edgeStates, edge) => edgeStates.with(edge, "cross"),
    drawn,
  );
}

function readAll(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  kind: LoopPuzzleTutorialReadingKind,
): string[] {
  return listLoopPuzzleTutorialReadings(board, edgeStates, [kind])
    .map(({ edge, state }) => `${edge}:${state}`)
    .sort();
}

const plain = parseLoopPuzzleBoard(["..", ".."]);
const clued = parseLoopPuzzleBoard(["3.", ".."]);
const innerThree = parseLoopPuzzleBoard(["...", ".3.", "..."]);

describe("listLoopPuzzleTutorialReadings", () => {
  test.each([
    [
      "数字どおりなら、残りは引かない",
      clued,
      draw(clued, [0, 2, 6]),
      ["7:cross"],
    ],
    [
      "残りを全部引いて数字どおりなら、引く",
      clued,
      draw(clued, [0], [7]),
      ["2:line", "6:line"],
    ],
    ["まだ選べるなら、決めない", clued, draw(clued, [0]), []],
  ])("数字: %s こと", (_, board, edgeStates, expected) => {
    const readings = readAll(board, edgeStates, "clue");

    expect(readings).toEqual(expected);
  });

  test.each([
    ["線が2本通った点からは、もう引かない", draw(plain, [0, 1]), ["7:cross"]],
    ["先が1つしか無い線は、そこへ延ばす", draw(plain, [0], [7]), ["1:line"]],
    ["先の無い辺には、引かない", draw(plain, [], [0]), ["6:cross"]],
  ])("点: %s こと", (_, edgeStates, expected) => {
    const readings = readAll(plain, edgeStates, "path");

    expect(readings).toEqual(expect.arrayContaining(expected));
  });

  test("角: 盤の角の 3 は、角の点を通る2本を引くこと", () => {
    const readings = readAll(clued, draw(clued, []), "corner");

    expect(readings).toEqual(["0:line", "6:line"]);
  });

  test("角: 角に無い 3 では、何も決めないこと", () => {
    const readings = readAll(innerThree, draw(innerThree, []), "corner");

    expect(readings).toEqual([]);
  });

  test("輪: 解けないまま輪を閉じる辺には、引かないこと", () => {
    const board = parseLoopPuzzleBoard(["..", ".1"]);

    const readings = readAll(board, draw(board, [0, 2, 6]), "loop");

    expect(readings).toEqual(["7:cross"]);
  });

  test("輪: 閉じると解ける辺は、引かないとは決めないこと", () => {
    const readings = readAll(plain, draw(plain, [0, 2, 6]), "loop");

    expect(readings).toEqual([]);
  });
});

describe("closesLoopPuzzleLoop", () => {
  test.each([
    ["つながった線の両端を結ぶ", 7, true],
    ["離れた点へ延ばす", 1, false],
  ])("%s 辺かを見分けること", (_, edge, expected) => {
    const closes = closesLoopPuzzleLoop(plain, draw(plain, [0, 2, 6]), edge);

    expect(closes).toBe(expected);
  });
});
