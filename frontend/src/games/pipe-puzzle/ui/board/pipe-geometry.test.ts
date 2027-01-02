import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  createGridPath,
  createRouteLine,
  createWaterFlowLines,
} from "@/games/pipe-puzzle/ui/board/pipe-geometry";

const { board } = parsePipePuzzleGrid(["┌┬╴", "╵└╴"]);
const elbowSaving = 0.5 - Math.PI / 8;

describe("createRouteLine", () => {
  const routes = [
    [
      "三つまたを通り抜ける道は、真ん中で直角に曲がる",
      [4, 1, 2],
      "M1.5 1.5L1.5 0.5L2.5 0.5",
      2,
    ],
    [
      "曲がりを通る道は、パイプと同じ丸みで曲がる",
      [1, 0, 3],
      "M1.5 0.5L0.75 0.5A0.25 0.25 0 0 0 0.5 0.75L0.5 1.5",
      2 - elbowSaving,
    ],
    [
      "逆向きにたどると、逆回りに曲がる",
      [3, 0, 1],
      "M0.5 1.5L0.5 0.75A0.25 0.25 0 0 1 0.75 0.5L1.5 0.5",
      2 - elbowSaving,
    ],
    ["1マスだけの道は、長さを持たない", [4], "M1.5 1.5", 0],
  ] as const;

  test.each(routes)("%sこと", (_, route, path, length) => {
    const line = createRouteLine(board, route);

    expect(line.path).toBe(path);
    expect(line.length).toBeCloseTo(length);
  });
});

describe("createWaterFlowLines", () => {
  test("2本目からは、先に描いた線との分かれ道から先だけを描くこと", () => {
    const lines = createWaterFlowLines(board, [
      [4, 1, 2],
      [4, 1, 0, 3],
      [4, 5],
    ]);

    expect(lines).toEqual([
      {
        path: "M1.5 1.5L1.5 0.5L2.5 0.5",
        length: 2,
        distanceFromSource: 0,
      },
      {
        path: "M1.5 0.5L0.75 0.5A0.25 0.25 0 0 0 0.5 0.75L0.5 1.5",
        length: expect.closeTo(2 - elbowSaving),
        distanceFromSource: 1,
      },
      { path: "M1.5 1.5L2.5 1.5", length: 1, distanceFromSource: 0 },
    ]);
  });
});

describe("createGridPath", () => {
  test("列と行の区切りと、外枠を引くこと", () => {
    const path = createGridPath(board);

    expect(path).toBe("M0 0v2M1 0v2M2 0v2M3 0v2M0 0h3M0 1h3M0 2h3");
  });
});
