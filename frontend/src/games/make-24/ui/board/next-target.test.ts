import { findMake24NextTarget } from "@/games/make-24/ui/board/next-target";

describe("findMake24NextTarget", () => {
  const combination = {
    firstIndex: 0,
    operator: "subtract",
    secondIndex: 1,
  } as const;

  test.each([
    {
      name: "何も選んでいない",
      selection: null,
      expected: { kind: "card", index: 0 },
    },
    {
      name: "別の数を選んだ",
      selection: { cardIndex: 3, operator: null },
      expected: { kind: "card", index: 0 },
    },
    {
      name: "1つ目の数を選んだ",
      selection: { cardIndex: 0, operator: null },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "1つ目の数と別の記号を選んだ",
      selection: { cardIndex: 0, operator: "add" },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "1つ目の数と記号を選んだ",
      selection: { cardIndex: 0, operator: "subtract" },
      expected: { kind: "card", index: 1 },
    },
    {
      name: "別の数と記号を選んだ",
      selection: { cardIndex: 3, operator: "subtract" },
      expected: null,
    },
  ] as const)(
    "$name ときに、次に押す所を返すこと",
    ({ selection, expected }) => {
      const target = findMake24NextTarget(combination, selection);

      expect(target).toEqual(expected);
    },
  );
});
