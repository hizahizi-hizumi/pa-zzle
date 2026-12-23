import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import {
  misplacedCountBoard,
  misplacedCountFlows,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { playShikakuMisplacedCountFlow } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/misplaced-count-flow";

describe("playShikakuMisplacedCountFlow", () => {
  const figures = misplacedCountFlows.map(playShikakuMisplacedCountFlow);

  test("答えが1つの盤面を完成させた本番の結果で、違う形で部屋になったときだけを1回と数えること", () => {
    const counts = figures.map(({ misplacedCount }) => misplacedCount);

    expect(counts).toEqual([1, 0, 0]);
    expect(
      countShikakuSolutions(createShikakuReadingBoard(misplacedCountBoard))
        .solutionCount,
    ).toBe(1);
  });

  const opening = { top: 0, left: 0, height: 1, width: 2, roomKind: "dining" };

  test("どの流れも、部屋が1つある同じ姿から始めて、手の後にその姿で終えること", () => {
    const edges = figures.map(({ frames }) => [
      frames[0]?.rectangles,
      frames.at(-1)?.rectangles,
    ]);

    expect(edges).toEqual(figures.map(() => [[opening], [opening]]));
  });

  test("途中のコマに、縦の部屋・消えた盤面・赤い四角を見せること", () => {
    const middles = figures.map(({ frames }) => frames[1]?.rectangles);

    expect(middles).toEqual([
      [{ top: 0, left: 0, height: 2, width: 1, roomKind: "dining" }],
      [],
      [opening, { top: 1, left: 0, height: 1, width: 2, roomKind: null }],
    ]);
  });

  test("矢印に手の名前を添え、押して進むコマだけに押したマスを持たせること", () => {
    const steps = figures.map((figure) => figure.steps);
    const pressedCells = figures.map(({ frames }) =>
      frames.map(({ pressedCell }) => pressedCell),
    );

    expect(steps).toEqual([
      ["縦に/引く", "待った"],
      ["押す", "また/引く"],
      ["引く", "押す"],
    ]);
    expect(pressedCells).toEqual([
      [null, null, null],
      [null, 1, null],
      [null, null, 3],
    ]);
  });
});
