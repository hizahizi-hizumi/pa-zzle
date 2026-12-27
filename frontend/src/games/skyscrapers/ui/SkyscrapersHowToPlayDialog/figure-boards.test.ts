import {
  listSkyscrapersSightline,
  type SkyscrapersHeights,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  isSkyscrapersSolved,
  listDuplicatedSkyscrapers,
} from "@/games/skyscrapers/puzzle/rules";
import {
  _private,
  createGoalCityView,
  goalFrames,
  goalSteps,
  retractionFlows,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";

const { goalBoard, goalSolution } = _private;

function createGoalHeights(builtCount: number): SkyscrapersHeights {
  return createGoalCityView({
    kind: "build",
    builtCount,
    viewpoint: null,
  }).lots.map(({ height }) => height);
}

/** `viewpoint` から見える行か列を、同じ高さを作らずに埋めて数字と合わせる埋め方の、`cellIndex` の高さ。 */
function listPossibleHeights(
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
  cellIndex: number,
): number[] {
  const { size } = goalBoard;
  const sightline = listSkyscrapersSightline(size, viewpoint);
  const fillings = sightline.reduce<readonly SkyscrapersHeights[]>(
    (candidates, lot) =>
      candidates.flatMap((candidate) =>
        (candidate[lot] ?? null) !== null
          ? [candidate]
          : Array.from({ length: size }, (_, index) =>
              candidate.with(lot, index + 1),
            ).filter(
              (filled) => listDuplicatedSkyscrapers(size, filled).length === 0,
            ),
      ),
    [heights],
  );
  return [
    ...new Set(
      fillings
        .filter(
          (filled) =>
            getSkyscrapersClueState(goalBoard, filled, viewpoint) === "matched",
        )
        .map((filled) => filled[cellIndex] ?? 0),
    ),
  ];
}

describe("ゴールの盤面", () => {
  test("建てる順にすべてのマスを1度ずつ通り、建て終えると決まりを全部満たすこと", () => {
    const cellIndices = goalSteps
      .map(({ cellIndex }) => cellIndex)
      .toSorted((left, right) => left - right);

    const solved = isSkyscrapersSolved(goalBoard, goalSolution);

    expect(cellIndices).toEqual(goalSolution.map((_, index) => index));
    expect(solved).toBe(true);
  });

  test("どの1棟も、光らせた数字と、それまでに建てたビルとの重なりだけで高さが決まること", () => {
    const possibleHeights = goalSteps.map(({ cellIndex, viewpoint }, order) =>
      listPossibleHeights(createGoalHeights(order), viewpoint, cellIndex),
    );

    expect(possibleHeights).toEqual(
      goalSteps.map(({ cellIndex }) => [goalSolution[cellIndex]]),
    );
  });

  test("どの外の数字も、光らせるコマを1つ見せてから、その数字で決まるビルを建てること", () => {
    const readings = goalFrames.flatMap((frame, index) =>
      frame.kind === "read" ? [{ frame, next: goalFrames[index + 1] }] : [],
    );

    expect(readings).toHaveLength(6);
    for (const { frame, next } of readings) {
      expect(next).toEqual({
        kind: "build",
        builtCount: frame.builtCount + 1,
        viewpoint: frame.viewpoint,
      });
      expect(
        createGoalCityView(frame).clues.filter(({ viewed }) => viewed),
      ).toHaveLength(1);
    }
  });

  test("始まりと終わりのコマでは、どの数字も光らせないこと", () => {
    const viewpoints = [goalFrames[0], goalFrames.at(-1)].map(
      (frame) => frame?.viewpoint,
    );

    expect(viewpoints).toEqual([null, null]);
  });
});

describe("retractionFlows", () => {
  const cases = [
    [
      "ほかのマスを選ぶ前の建て替え",
      "sameLot",
      [
        [2, 1, null],
        [2, 1, 3],
        [2, 1, 4],
      ],
      [0, 0, 0],
    ],
    [
      "建て替えたビルを待ったで元の高さに戻す流れ",
      "restored",
      [
        [2, 1, null],
        [3, 1, null],
        [2, 1, null],
      ],
      [0, 1, 1],
    ],
    [
      "間に何も建てずに2棟を消す流れ",
      "continued",
      [
        [2, 1, null],
        [null, null, null],
      ],
      [0, 1],
    ],
  ] as const;

  test.each(cases)(
    "%s では、同じ街から始めた各コマの高さと、本番の建て直しの数を示すこと",
    (_, name, expectedFrames, expectedCounts) => {
      const { frames, steps, retractionCount } = retractionFlows[name];

      const shown = frames.map(({ puzzleState }) =>
        [0, 4, 8].map((cellIndex) => puzzleState.heights[cellIndex]),
      );
      const counts = frames.map((frame) => frame.retractionCount);

      expect(shown).toEqual(expectedFrames);
      expect(steps).toHaveLength(frames.length - 1);
      expect(counts).toEqual(expectedCounts);
      expect(retractionCount).toBe(expectedCounts.at(-1));
    },
  );
});
