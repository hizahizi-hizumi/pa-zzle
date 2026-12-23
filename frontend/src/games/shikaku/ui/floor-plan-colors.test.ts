import { SHIKAKU_ROOM_KIND_COUNT } from "@/games/shikaku/puzzle/rooms";
import {
  floorColors,
  floorPlanColors,
} from "@/games/shikaku/ui/floor-plan-colors";

/** WCAG の相対輝度。`#rrggbb` だけを読む。 */
function getRelativeLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrastRatio(one: string, other: string): number {
  const luminances = [one, other].map(getRelativeLuminance);
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

const floorFaces = floorColors.map(({ face }) => face);
const grounds = [
  floorPlanColors.blueprint,
  floorPlanColors["violated-face"],
  ...floorFaces,
];

describe("盤面の色", () => {
  const readableCases = [
    [
      "方眼の数字",
      floorPlanColors["blueprint-clue"],
      floorPlanColors.blueprint,
      7,
    ],
    [
      "反した四角の数字",
      floorPlanColors["violated-clue"],
      floorPlanColors["violated-face"],
      4.5,
    ],
    [
      "部屋の数字",
      floorPlanColors["room-clue"],
      floorPlanColors["clue-plate"],
      7,
    ],
  ] as const;

  test.each(readableCases)(
    "%s を地から読み取れること",
    (_, clue, ground, minimum) => {
      const ratio = getContrastRatio(clue, ground);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("まだ引いていない方眼と、どの部屋の床も、輝度比 3 以上で見分けられること", () => {
    const ratios = floorFaces.map((face) =>
      getContrastRatio(face, floorPlanColors.blueprint),
    );

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(3);
  });

  test("引く前の枠の2つの線のどちらかが、方眼・部屋・赤い四角のどの上でも輝度比 4.5 以上になること", () => {
    const ratios = grounds.map((ground) =>
      Math.max(
        getContrastRatio(floorPlanColors["draft-line"], ground),
        getContrastRatio(floorPlanColors["draft-edge"], ground),
      ),
    );

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("floorColors", () => {
  test("部屋の種類の数だけ、違う色を持つこと", () => {
    const faces = new Set(floorFaces);

    expect(faces.size).toBe(SHIKAKU_ROOM_KIND_COUNT);
  });
});
