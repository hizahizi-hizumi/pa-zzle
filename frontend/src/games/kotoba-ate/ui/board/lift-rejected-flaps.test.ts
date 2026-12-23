import { listRejectedFlaps } from "@/games/kotoba-ate/ui/board/lift-rejected-flaps";

const markedWords = [
  { word: "かきく", marks: ["absent", "absent", "absent"] },
  { word: "さしす", marks: ["absent", "absent", "absent"] },
] as const;

function describeFlaps(flaps: ReturnType<typeof listRejectedFlaps>): string[] {
  return flaps.map(({ rowIndex, kanaIndex }) => `${rowIndex}-${kanaIndex}`);
}

describe("listRejectedFlaps", () => {
  test.each([
    ["文字が足りない", "incomplete", "た", ["2-1", "2-2"]],
    [
      "もう入れた",
      "repeated",
      "かきく",
      ["2-0", "2-1", "2-2", "0-0", "0-1", "0-2"],
    ],
    ["もう入りきらない", "full", "たちつ", ["2-0", "2-1", "2-2"]],
    ["辞書に無い", "unknown", "たちつ", ["2-0", "2-1", "2-2"]],
  ] as const)(
    "%s言葉では、その理由に当たる板を選ぶこと",
    (_, reason, draft, expected) => {
      const flaps = listRejectedFlaps(reason, draft, markedWords, 3);

      expect(describeFlaps(flaps)).toEqual(expected);
    },
  );
});
