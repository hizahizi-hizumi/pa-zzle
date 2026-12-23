import { lineConnectLineCountRange } from "@/games/line-connect/problem/problem";
import {
  _private,
  LINE_CONNECT_BASTING_EDGE_COLOR,
  LINE_CONNECT_CLOTH_COLOR,
} from "@/games/line-connect/ui/board/line-colors";

const { lineColors } = _private;

function getLuminance(color: string): number {
  const [red, green, blue] = [1, 3, 5].map(function toLinear(start) {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function getContrast(left: string, right: string): number {
  const [darker, lighter] = [getLuminance(left), getLuminance(right)].sort(
    (a, b) => a - b,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

describe("lineColors", () => {
  test("いちばん多い本数の線に、違う色があること", () => {
    const colorCount = new Set(lineColors).size;

    expect(colorCount).toBe(lineConnectLineCountRange.maximum);
  });

  test.each(lineColors)(
    "%s が、布と丸の数字に 3:1 以上の輝度比を持つこと",
    (color) => {
      const contrasts = [LINE_CONNECT_CLOTH_COLOR, "#ffffff"].map((other) =>
        getContrast(color, other),
      );

      expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe("LINE_CONNECT_BASTING_EDGE_COLOR", () => {
  test("しつけ糸の縁が、布に 3:1 以上の輝度比を持つこと", () => {
    const contrast = getContrast(
      LINE_CONNECT_BASTING_EDGE_COLOR,
      LINE_CONNECT_CLOTH_COLOR,
    );

    expect(contrast).toBeGreaterThanOrEqual(3);
  });
});
