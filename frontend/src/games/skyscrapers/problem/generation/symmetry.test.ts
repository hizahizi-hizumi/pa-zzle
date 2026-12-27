import { listCityClues } from "@/games/skyscrapers/problem/generation/city";
import reference from "@/games/skyscrapers/problem/generation/supply-reference.json";
import {
  getCityKey,
  getCluesKey,
  measureClueDifference,
  orientations,
  turnCity,
  turnClues,
} from "@/games/skyscrapers/problem/generation/symmetry";

// 期待値は導入調査の調査コードが書き出した値（supply-reference.json の source）。
const cases = reference.cases.map((entry) => ({
  ...entry,
  clueNumbers: Array.from(entry.clues, Number),
  heights: Array.from(entry.city, Number),
}));

describe("turnClues", () => {
  test("調査の問題の全部で、8通りの向きが順に一致すること", () => {
    const turned = cases.map(({ clueNumbers }) =>
      orientations.map((orientation) =>
        turnClues(clueNumbers, orientation).join(""),
      ),
    );

    expect(turned).toEqual(cases.map(({ turnedClues }) => turnedClues));
  });
});

describe("turnCity", () => {
  test.each(orientations)(
    "外の数字を同じ向きに回した結果と食い違わないこと（%o）",
    (orientation) => {
      const clues = cases.map(({ heights }) =>
        listCityClues(turnCity(heights, orientation)),
      );

      expect(clues).toEqual(
        cases.map(({ heights }) =>
          turnClues(listCityClues(heights), orientation),
        ),
      );
    },
  );
});

describe("getCluesKey", () => {
  test("調査の問題の全部で一致すること", () => {
    const keys = cases.map(({ clueNumbers }) => getCluesKey(clueNumbers));

    expect(keys).toEqual(cases.map(({ cluesKey }) => cluesKey));
  });
});

describe("getCityKey", () => {
  test("調査の街の全部で一致すること", () => {
    const keys = cases.map(({ heights }) => getCityKey(heights));

    expect(keys).toEqual(cases.map(({ cityKey }) => cityKey));
  });
});

describe("measureClueDifference", () => {
  const pairs = [
    ...reference.cases.map(({ firstClues, clues, differenceFromFirst }) => ({
      left: firstClues,
      right: clues,
      difference: differenceFromFirst,
    })),
    ...reference.sameCityPairs,
  ];

  test("調査の組の全部で一致すること", () => {
    const differences = pairs.map(({ left, right }) =>
      measureClueDifference(
        Array.from(left, Number),
        Array.from(right, Number),
      ),
    );

    expect(differences).toEqual(pairs.map(({ difference }) => difference));
  });
});
