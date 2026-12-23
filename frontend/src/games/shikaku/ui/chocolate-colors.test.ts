import { SHIKAKU_WRAP_COUNT } from "@/games/shikaku/puzzle/wrapping";
import {
  chocolateColors,
  wrapColors,
} from "@/games/shikaku/ui/chocolate-colors";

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

const wrapFaces = wrapColors.flatMap(({ face, sheen }) => [face, sheen]);
const grounds = [
  chocolateColors["block-face"],
  chocolateColors["violated-face"],
  ...wrapFaces,
];

describe("盤面の色", () => {
  const readableCases = [
    ["板の数字", chocolateColors.clue, chocolateColors["block-face"], 7],
    [
      "反した四角の数字",
      chocolateColors["violated-clue"],
      chocolateColors["violated-face"],
      4.5,
    ],
    ...wrapFaces.map(
      (face, index) =>
        [`包み${index}の数字`, chocolateColors["wrap-clue"], face, 7] as const,
    ),
  ] as const;

  test.each(readableCases)(
    "%s を地から読み取れること",
    (_, clue, ground, minimum) => {
      const ratio = getContrastRatio(clue, ground);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("まだ切っていない板と、どの包みも、輝度比 3 以上で見分けられること", () => {
    const ratios = wrapFaces.map((face) =>
      getContrastRatio(face, chocolateColors["block-face"]),
    );

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(3);
  });

  test("引く前の枠の2つの線のどちらかが、板・包み・赤い四角のどの上でも輝度比 4.5 以上になること", () => {
    const ratios = grounds.map((ground) =>
      Math.max(
        getContrastRatio(chocolateColors["draft-line"], ground),
        getContrastRatio(chocolateColors["draft-edge"], ground),
      ),
    );

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("wrapColors", () => {
  test("包みの種類の数だけ、違う色を持つこと", () => {
    const faces = new Set(wrapColors.map(({ face }) => face));

    expect(faces.size).toBe(SHIKAKU_WRAP_COUNT);
  });
});
