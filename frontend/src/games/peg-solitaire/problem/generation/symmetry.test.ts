import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  listCanonicalPositions,
  toPegFigure,
} from "@/games/peg-solitaire/problem/generation/symmetry";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";

function read(encodedPegs: string): number {
  return readPegPosition(decodePegSolitairePegs(encodedPegs));
}

const start = read("##./#../......./......./......./.../...");
const turned = read(".../.../......./......./......./..#/.##");
const shifted = read(".../.../......./.##..../.#...../.../...");

describe("listCanonicalPositions", () => {
  test("回転・裏返しで重なる並びは1つにまとめ、置き場所が違う並びは分けること", () => {
    const positions = listCanonicalPositions([start, turned, shifted]);

    expect(positions.size).toBe(2);
  });
});

describe("toPegFigure", () => {
  const other = read("##./.#./.#...../......./......./.../...");

  test("回転・裏返し・置き場所だけが違う並びを、同じ形にすること", () => {
    const figures = [start, turned, shifted].map(toPegFigure);

    expect(new Set(figures).size).toBe(1);
  });

  test("違う形を分けること", () => {
    const figure = toPegFigure(other);

    expect(figure).not.toBe(toPegFigure(start));
  });
});
