import { render } from "@testing-library/react";
import { RackScene } from "@/games/water-sort/ui/board/WaterSortBoard/TestTubeRack/RackScene";
import type { RackLayout } from "@/games/water-sort/ui/board/WaterSortBoard/TestTubeRack/rack-layout";

type Box = { left: number; top: number; right: number; bottom: number };

type Shape = Box & { fill: string };

/** iPhone で14本を2段に並べたときの、盤面を置く入れ物と試験管の位置。 */
const twoRowLayout: RackLayout = {
  width: 374,
  height: 424,
  tubeWidth: 46.6,
  tubeHeight: 129.3,
  left: 0,
  right: 374,
  rows: [
    { top: 77.6, bottom: 206.9 },
    { top: 236.9, bottom: 366.2 },
  ],
};

/** iPhone で6本を2段に並べたときの、盤面を置く入れ物と試験管の位置。下の段が入れ物の下の端まで来る。 */
const lowHeadroomLayout: RackLayout = {
  width: 374,
  height: 424,
  tubeWidth: 68.2,
  tubeHeight: 189.4,
  left: 66.7,
  right: 307.3,
  rows: [
    { top: 23.2, bottom: 212.6 },
    { top: 235, bottom: 424.4 },
  ],
};

/** チュートリアルで5本を1段に並べたときの、盤面を置く入れ物と試験管の位置。 */
const singleRowLayout: RackLayout = {
  width: 366,
  height: 183,
  tubeWidth: 66,
  tubeHeight: 183,
  left: 0,
  right: 366,
  rows: [{ top: 0, bottom: 183 }],
};

function readFill(element: Element): string {
  const owner = element.closest("[class*='fill-']");
  return owner?.getAttribute("class")?.match(/fill-\(([^)]+)\)/)?.[1] ?? "";
}

function readRectBox(rect: Element): Box {
  const left = Number(rect.getAttribute("x"));
  const top = Number(rect.getAttribute("y"));
  return {
    left,
    top,
    right: left + Number(rect.getAttribute("width")),
    bottom: top + Number(rect.getAttribute("height")),
  };
}

function readShapes(container: HTMLElement): Shape[] {
  return [...container.querySelectorAll("rect")].map((rect) => ({
    ...readRectBox(rect),
    fill: readFill(rect),
  }));
}

function overlaps(a: Box, b: Box): boolean {
  const margin = 0.01;
  return (
    a.left < b.right - margin &&
    b.left < a.right - margin &&
    a.top < b.bottom - margin &&
    b.top < a.bottom - margin
  );
}

function getTubeArea(layout: RackLayout): Box {
  return {
    left: layout.left,
    right: layout.right,
    top: layout.rows[0]?.top ?? 0,
    bottom: layout.rows[layout.rows.length - 1]?.bottom ?? 0,
  };
}

/** どの盤面でも描く部品の色。 */
const SCENE_FILLS = new Set([
  "--lab-cabinet",
  "--lab-wood-deep",
  "--lab-bench",
  "--lab-wood",
]);

describe("RackScene", () => {
  let container: HTMLElement;

  describe.each([
    ["2段", twoRowLayout],
    ["1段", singleRowLayout],
    ["入れ物の下の端まで2段", lowHeadroomLayout],
  ])("%sに並べた場合", (_, layout) => {
    beforeEach(() => {
      ({ container } = render(<RackScene layout={layout} />));
    });

    test("試験管の後ろには、試験管立ての木の板だけを描くこと", () => {
      const fills = readShapes(container)
        .filter((shape) => overlaps(shape, getTubeArea(layout)))
        .map((shape) => shape.fill);

      expect(new Set(fills)).toEqual(new Set(["--lab-wood"]));
    });

    test("試験管立て・実験台の縁・戸棚の前の面だけを、どの盤面でも同じく描くこと", () => {
      const fills = new Set(readShapes(container).map((shape) => shape.fill));

      expect(fills).toEqual(SCENE_FILLS);
    });

    test("実験台の下を画面の下の端まで戸棚の前の面で塗ること", () => {
      const fronts = readShapes(container).filter(
        (shape) => shape.fill === "--lab-cabinet",
      );
      const benchBottom = Math.max(
        ...readShapes(container)
          .filter((shape) => shape.fill === "--lab-bench")
          .map((shape) => shape.bottom),
      );

      expect(fronts.length).toBe(1);
      expect(fronts[0]?.top).toBeLessThanOrEqual(benchBottom);
      expect(fronts[0]?.bottom).toBeGreaterThanOrEqual(layout.height);
    });

    test("実験台の縁を下の段の試験管より下に描くこと", () => {
      const benchTop = Math.min(
        ...readShapes(container)
          .filter((shape) => shape.fill === "--lab-bench")
          .map((shape) => shape.top),
      );

      expect(benchTop).toBeGreaterThanOrEqual(getTubeArea(layout).bottom);
    });
  });
});
