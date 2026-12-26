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
const violatedFace = "var(--play-wrong-face)";

describe("盤面の色", () => {
  const readableCases = [
    ["紙の数字と紙", "var(--play-given)", floorPlanColors.paper, 7],
    ["反した四角の数字と面", "var(--play-wrong)", violatedFace, 4.5],
    ["囲んだマスの数と札", "var(--play-touch)", wall, 4.5],
    ["壁と紙", wall, floorPlanColors.paper, 4.5],
    ["引く前の壁と紙", floorPlanColors["draft-wall"], floorPlanColors.paper, 3],
    ["引く前の壁と赤い四角", floorPlanColors["draft-wall"], violatedFace, 3],
    ["マスの区切りと紙", "var(--play-rule)", floorPlanColors.paper, 1.7],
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

  test("どの部屋の床も、まだ引いていない紙と色みで見分けられること", () => {
    const distances = floors.map((floor) =>
      getColorDistance(floor, floorPlanColors.paper),
    );

    expect(Math.min(...distances)).toBeGreaterThanOrEqual(0.03);
  });
});
