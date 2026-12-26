import {
  floorColors,
  floorPlanColors,
} from "@/games/shikaku/ui/floor-plan-colors";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getColorDistance } =
  createPlayColorMeter(shikakuGroundDesign);

const floors = Object.values(floorColors);
const wall = "var(--play-own-color)";
const ground = "var(--play-ground-color)";
const groundCut = "var(--play-ground-cut)";

describe("盤面の色", () => {
  const readableCases = [
    ["まだ囲んでいない数字と背景", "var(--play-given)", ground, 7],
    ["反した四角の数字と背景の濃い側", "var(--play-wrong)", groundCut, 3],
    ["囲んだマスの数と札", "var(--play-touch)", wall, 4.5],
    ["壁と背景", wall, ground, 3],
    [
      "引く前の壁と、囲んでいる面",
      floorPlanColors["draft-wall"],
      floorPlanColors["draft-face"],
      3,
    ],
    ["マスの区切りと背景", "var(--play-rule)", ground, 1.7],
  ] as const;

  test.each(readableCases)(
    "%s を見分けられること",
    (_, foreground, ground, minimum) => {
      const ratio = getContrastRatio(foreground, ground);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  const floorCases = [
    ["部屋の数字", "var(--play-done)", 4],
    ["壁", wall, 4.5],
    ["引く前の壁", floorPlanColors["draft-wall"], 3],
    ["マスの区切り", "var(--play-rule)", 1.7],
  ] as const;

  test.each(floorCases)(
    "%s を、どの部屋の床の上でも見分けられること",
    (_, foreground, minimum) => {
      const ratios = floors.map((floor) => getContrastRatio(foreground, floor));

      expect(Math.min(...ratios)).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("floorColors", () => {
  test("どの2種類の部屋の床も、色みで見分けられること", () => {
    const distances = floors.flatMap((floor, index) =>
      floors.slice(index + 1).map((other) => getColorDistance(floor, other)),
    );

    expect(Math.min(...distances)).toBeGreaterThanOrEqual(0.02);
  });

  test("どの部屋の床も、まだ囲んでいない背景と色みで見分けられること", () => {
    const distances = floors.map((floor) => getColorDistance(floor, ground));

    expect(Math.min(...distances)).toBeGreaterThanOrEqual(0.03);
  });
});
