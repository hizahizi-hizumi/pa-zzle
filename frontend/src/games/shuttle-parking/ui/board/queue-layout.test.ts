import {
  layOutQueue,
  QUEUE_HEIGHT_RATIO,
} from "@/games/shuttle-parking/ui/board/queue-layout";

const queues = [
  { name: "短い列", lengths: [2, 1, 3], scene: "fill" },
  {
    name: "2行の列",
    lengths: [7, 3, 1, 3, 1, 3, 5, 3, 3, 3],
    scene: "fill",
  },
  {
    name: "1人ずつ色が替わる長い列",
    lengths: Array.from({ length: 80 }, () => 1),
    scene: "fill",
  },
  {
    name: "遊び方の図の列",
    lengths: [3, 1, 2, 1, 2, 1, 1, 1, 1, 2],
    scene: "figure",
  },
] as const;

describe("layOutQueue", () => {
  test.each(
    queues.map(({ lengths, ...queue }) => ({
      ...queue,
      groups: lengths.map((length) => ({ length })),
    })),
  )(
    "$nameを、同じ色のまとまりを行の途中で折り返さずに、列の幅と高さの上限へ収めること",
    ({ groups, scene }) => {
      const { personWidth, groupGap, rowPitch, rows } = layOutQueue(
        groups,
        scene,
      );

      const widths = rows.map(
        (row) =>
          row.reduce((sum, { length }) => sum + length * personWidth, 0) +
          (row.length - 1) * groupGap,
      );
      expect(rows.flat()).toEqual(groups);
      expect(Math.max(...widths)).toBeLessThanOrEqual(1);
      expect(rows.length * rowPitch).toBeLessThanOrEqual(
        QUEUE_HEIGHT_RATIO + 1e-9,
      );
    },
  );
});
