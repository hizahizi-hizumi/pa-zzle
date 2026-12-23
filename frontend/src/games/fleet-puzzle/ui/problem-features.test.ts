import { difficultyLevels } from "@/games/difficulty";
import {
  fleetPuzzleProblemFeatureAxes,
  listFleetPuzzlePoolEntries,
  readFleetPuzzleEncodedBoardFeatures,
} from "@/games/fleet-puzzle/problem/problem-pool";
import { formatFleetPuzzleProblemFeatures } from "@/games/fleet-puzzle/ui/problem-features";

describe("formatFleetPuzzleProblemFeatures", () => {
  test("盤面の大きさ・見えている船のマス・0の行と列を示すこと", () => {
    const features = formatFleetPuzzleProblemFeatures({
      size: 6,
      shownShipCellCount: 3,
      zeroClueCount: 2,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "見えている船", value: "3マス" },
      { label: "0の行と列", value: "2本" },
    ]);
  });
});

describe("fleetPuzzleProblemFeatureAxes", () => {
  const countAxes = fleetPuzzleProblemFeatureAxes.filter(
    ({ id }) => id !== "board-size",
  );
  const cases = difficultyLevels.flatMap(({ id: difficulty }) =>
    countAxes.map((axis) => ({ difficulty, axis, id: axis.id })),
  );

  // 値が9種類以上になると、幅を決めてまとめる必要がある。
  test.each(cases)(
    "レベル $difficulty の問題集で、$id の値を2〜8種類にすること",
    ({ difficulty, axis }) => {
      const values = new Set(
        listFleetPuzzlePoolEntries(difficulty).map(([, encodedBoard]) =>
          JSON.stringify(
            axis.getValue(readFleetPuzzleEncodedBoardFeatures(encodedBoard)),
          ),
        ),
      );

      expect(values.size).toBeGreaterThanOrEqual(2);
      expect(values.size).toBeLessThanOrEqual(8);
    },
  );
});
