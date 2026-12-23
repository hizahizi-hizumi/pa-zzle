import { misplacedCountFlows } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { playShikakuMisplacedCountFlow } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/misplaced-count-flow";

describe("playShikakuMisplacedCountFlow", () => {
  const figures = misplacedCountFlows.map(playShikakuMisplacedCountFlow);

  test("別の形に引き直したときだけを1回と数え、同じ形に引いたときと赤い四角は数えないこと", () => {
    const counts = figures.map(({ misplacedCount }) => misplacedCount);

    expect(counts).toEqual([1, 0, 0]);
  });

  test("どの流れも、包まれた四角と赤い四角のある同じ姿から始めること", () => {
    const openings = figures.map(({ frames }) => frames[0]?.rectangles);

    const wrapped = openings.map((rectangles) =>
      rectangles?.map(({ wrapIndex }) => wrapIndex !== null),
    );

    expect(wrapped).toEqual(figures.map(() => [true, false]));
    expect(openings).toEqual(figures.map(() => openings[0]));
  });

  test("手のコマに、引いた四角か押したマスを添えること", () => {
    const operatedAreas = figures.map(({ frames }) => frames[1]?.operatedArea);

    expect(operatedAreas).toEqual([
      { top: 0, left: 0, height: 2, width: 1 },
      { top: 0, left: 1, height: 1, width: 1 },
      { top: 1, left: 1, height: 1, width: 1 },
    ]);
  });
});
