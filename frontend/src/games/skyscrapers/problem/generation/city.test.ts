import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  type City,
  createRandomCity,
  listCityClues,
  switchCityCycle,
} from "@/games/skyscrapers/problem/generation/city";
import { listSkyscrapersSolutions } from "@/games/skyscrapers/problem/generation/solver";

const sampleCount = 30;

function listCities(size: number): { before: City; after: City }[] {
  const random = createProblemSeededRandom(`city-${size}`);
  return Array.from({ length: sampleCount }, () => {
    const before = createRandomCity(size, random);
    return { before, after: switchCityCycle(before, random) };
  });
}

function hasEveryHeightOnce(city: City): boolean {
  const size = Math.sqrt(city.length);
  return Array.from({ length: size }, (_, order) => order).every(
    (order) =>
      new Set(city.filter((_, cell) => Math.floor(cell / size) === order))
        .size === size &&
      new Set(city.filter((_, cell) => cell % size === order)).size === size,
  );
}

describe.each([4, 7])("一辺 %s の街の場合", (size) => {
  const cities = listCities(size);

  test("無作為の街の行と列に同じ高さを並べないこと", () => {
    const valid = cities.every(({ before }) => hasEveryHeightOnce(before));

    expect(valid).toBe(true);
  });

  test("輪の入れ替えで、行と列に同じ高さの無い別の街にすること", () => {
    const valid = cities.every(
      ({ before, after }) =>
        hasEveryHeightOnce(after) && after.join() !== before.join(),
    );

    expect(valid).toBe(true);
  });
});

describe("listCityClues", () => {
  const city = createRandomCity(4, createProblemSeededRandom("clues"));

  test("行ごとに左・右、続けて列ごとに上・下から見えるビルを数えること", () => {
    const clues = listCityClues([3, 1, 2, 1, 2, 3, 2, 3, 1]);

    expect(clues).toEqual([1, 2, 3, 1, 2, 2, 1, 2, 3, 1, 2, 2]);
  });

  test("別の探索の数え方と食い違わないこと", () => {
    const solutions = listSkyscrapersSolutions(
      listCityClues(city),
      Number.POSITIVE_INFINITY,
    ).map((solution) => solution.join());

    expect(solutions).toContain(city.join());
  });
});
