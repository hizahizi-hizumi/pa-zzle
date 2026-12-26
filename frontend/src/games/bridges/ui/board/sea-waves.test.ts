import {
  type BridgesIsland,
  getBridgesNetwork,
  parseBridgesBoard,
} from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import {
  getIslandCenter,
  getPhoneCellSize,
} from "@/games/bridges/ui/board/board-geometry";
import { getWidestFootprintHalfWidth } from "@/games/bridges/ui/board/plank-layout";
import {
  _private,
  listOpenSeaWaves,
  listSeaWaves,
  type SeaWave,
  SHORE_INSET,
} from "@/games/bridges/ui/board/sea-waves";

describe("listSeaWaves", () => {
  const area = { left: -24, top: -24, right: 369, bottom: 492 };
  const board = parseBridgesBoard([
    ".2...1.",
    ".......",
    "2......",
    ".3.....",
    ".......",
    ".......",
    "2....1.",
  ]);
  const cell = getPhoneCellSize(board);
  const { edges } = getBridgesNetwork(board);
  const noBridges = edges.map((): BridgeCount => 0);
  const allBridges = edges.map((): BridgeCount => 1);
  const islandCenters = board.islands.map(toSeaCenter);

  function toSeaCenter(island: BridgesIsland) {
    const { x, y } = getIslandCenter(island);
    return { x: (x - SHORE_INSET) * cell, y: (y - SHORE_INSET) * cell };
  }

  function getDistanceToNearestIsland({ x, y, length }: SeaWave): number {
    return Math.min(
      ...islandCenters.map((center) =>
        Math.hypot(x + length / 2 - center.x, y - center.y),
      ),
    );
  }

  function getDistanceToNearestEdge({ x, y, length }: SeaWave): number {
    const centerX = x + length / 2;
    return Math.min(
      ...edges.map(({ from, to }) => {
        const start = islandCenters[from]!;
        const end = islandCenters[to]!;
        return Math.hypot(
          centerX - Math.min(Math.max(centerX, start.x), end.x),
          y - Math.min(Math.max(y, start.y), end.y),
        );
      }),
    );
  }

  test("波を範囲の中に、島と重ならないように置くこと", () => {
    const waves = listSeaWaves(board, noBridges, area);

    const outsideWaves = waves.filter(
      ({ x, y, length }) =>
        x < area.left ||
        x + length > area.right ||
        y < area.top ||
        y > area.bottom,
    );
    expect(waves.length).toBeGreaterThan(10);
    expect(outsideWaves).toEqual([]);
    expect(Math.min(...waves.map(getDistanceToNearestIsland))).toBeGreaterThan(
      cell / 2,
    );
  });

  test("橋を架けると、橋の近くの波だけが消え、ほかの波は動かないこと", () => {
    const before = listSeaWaves(board, noBridges, area);
    const after = listSeaWaves(board, allBridges, area);

    const removed = before.filter(
      ({ x, y }) => !after.some((wave) => wave.x === x && wave.y === y),
    );
    expect(removed.length).toBeGreaterThan(0);
    expect(Math.max(...removed.map(getDistanceToNearestEdge))).toBeLessThan(
      cell / 2,
    );
    expect(before).toEqual(expect.arrayContaining(after));
  });

  test.each<{ name: string; count: BridgeCount }>([
    { name: "1本の橋", count: 1 },
    { name: "2本の橋", count: 2 },
  ])("$nameに少しでも掛かる波だけが、まるごと消えること", ({ count }) => {
    const waves = listSeaWaves(
      board,
      edges.map(() => count),
      area,
    );

    const halfWidth = getWidestFootprintHalfWidth(count) * cell;
    const untouchedWaves = listSeaWaves(board, noBridges, area).filter(
      ({ x, y, length }) =>
        !edges.some(({ from, to, orientation }) => {
          const start = islandCenters[from]!;
          const end = islandCenters[to]!;
          return orientation === "horizontal"
            ? x < end.x &&
                x + length > start.x &&
                Math.abs(y - start.y) < halfWidth + length / 8 + 1.4
            : y < end.y &&
                y > start.y &&
                Math.abs(x + length / 2 - start.x) <
                  halfWidth + length / 2 + 1.4;
        }),
    );
    expect(waves).toEqual(untouchedWaves);
  });

  describe("listOpenSeaWaves", () => {
    const visible = { left: -24, top: -24, right: 369, bottom: 492 };
    const lowerSea = { left: -24, top: 380, right: 369, bottom: 492 };

    test("字を置く範囲に掛かる波だけを描かず、ほかの波は動かさないこと", () => {
      const openWaves = listOpenSeaWaves(board, noBridges, {
        visible,
        covers: [],
      });
      const waves = listOpenSeaWaves(board, noBridges, {
        visible,
        covers: [lowerSea],
      });

      const upperWaves = openWaves.filter(
        ({ y, length }) => y + length / 8 + 0.75 <= lowerSea.top,
      );
      expect(waves.length).toBeLessThan(openWaves.length);
      expect(waves).toEqual(upperWaves);
    });
  });
});

describe("isWholeWaveInside", () => {
  const wave = { x: 10, y: 10, length: 16 };

  const { isWholeWaveInside } = _private;

  test.each([
    {
      name: "全体が入る範囲",
      area: { left: 9, top: 7, right: 27, bottom: 13 },
      expected: true,
    },
    {
      name: "山が上へはみ出す範囲",
      area: { left: 9, top: 8, right: 27, bottom: 13 },
      expected: false,
    },
    {
      name: "端が右へはみ出す範囲",
      area: { left: 9, top: 7, right: 26, bottom: 13 },
      expected: false,
    },
  ])("$nameを見分けること", ({ area, expected }) => {
    const inside = isWholeWaveInside(wave, area);

    expect(inside).toBe(expected);
  });
});
