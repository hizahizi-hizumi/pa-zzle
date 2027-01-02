import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  measureTsumeReversiNaiveClearRate,
  type TsumeReversiNaiveWay,
  tryTsumeReversiWithUndo,
} from "@/games/tsume-reversi/problem/generation/naive-play";
import { TsumeReversiReadingTree } from "@/games/tsume-reversi/problem/generation/reading-tree";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

/** 黒は2手で全部黒にできる。いちばん多く返す手は外れる。 */
const twoTurns = "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B";
const sixTurns = ".WBBBB/BBBBB./BBWWBW/BWBWW./WW.WW./.W....";

function createStart(notation: string) {
  const tree = new TsumeReversiReadingTree();
  return { tree, start: tree.getPosition(parseTsumeReversiBoard(notation)) };
}

describe("measureTsumeReversiNaiveClearRate", () => {
  const cases = [
    ["glance", twoTurns, 1],
    ["fewest-replies", twoTurns, 1],
    ["glance", sixTurns, 0],
    ["most-flips", sixTurns, 0],
  ] as const satisfies readonly (readonly [
    TsumeReversiNaiveWay,
    string,
    number,
  ])[];

  test.each(cases)(
    "%s だけで %s を解ける割合を測ること",
    (way, notation, expected) => {
      const { tree, start } = createStart(notation);
      const rate = measureTsumeReversiNaiveClearRate(tree, start, way);

      expect(rate).toBe(expected);
    },
  );
});

describe("tryTsumeReversiWithUndo", () => {
  function tryBoard(
    notation: string,
    triesGlanceFirst: boolean,
    placementLimit: number,
  ) {
    const { tree, start } = createStart(notation);
    return tryTsumeReversiWithUndo(tree, start, {
      triesGlanceFirst,
      placementLimit,
      random: createProblemSeededRandom("trial"),
    });
  }

  test("一目の手で解ける盤を、待ったもはずれの手も無しで解くこと", () => {
    const result = tryBoard(twoTurns, true, 300);

    expect(result).toEqual({
      placedCount: 2,
      undoCount: 0,
      wrongMoveCount: 0,
      cleared: true,
    });
  });

  test("一目の手では解けない盤を、はずれの手を戻しながら解くこと", () => {
    const result = tryBoard(sixTurns, true, 10_000);

    expect(result.cleared).toBe(true);
    expect(result.undoCount).toBeGreaterThan(0);
    expect(result.wrongMoveCount).toBeGreaterThan(0);
  });

  test("同じ乱数からは、同じ試し方をすること", () => {
    const [first, second] = [0, 1].map(() => tryBoard(sixTurns, false, 300));

    expect(second).toEqual(first);
  });

  test("置いた石が上限に着いたら、解けていなくても止めること", () => {
    const result = tryBoard(sixTurns, false, 3);

    expect(result).toMatchObject({ placedCount: 3, cleared: false });
  });
});
