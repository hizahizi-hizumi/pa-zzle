import {
  formatRopeUntangleArrangement,
  parseRopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";

describe("parseRopeUntangleArrangement", () => {
  test("穴の数と、下から順に番号を付けたロープと、動かせない端の穴を読むこと", () => {
    const arrangement = parseRopeUntangleArrangement("13:1c-24-8a:2a");

    expect(arrangement).toEqual({
      board: { holeCount: 13, pinnedHoles: [2, 10] },
      ropes: [
        { id: 0, holes: [1, 12] },
        { id: 1, holes: [2, 4] },
        { id: 2, holes: [8, 10] },
      ],
    });
  });

  const invalidTexts = [
    ["形が違う", "13:1c-24"],
    ["ロープの端が1つ", "13:1-24:"],
    ["盤として成り立たない", "13:1c-1d:"],
  ] as const;

  test.each(invalidTexts)("読めない盤を拒否すること: %s", (_, text) => {
    const act = () => parseRopeUntangleArrangement(text);

    expect(act).toThrow(RangeError);
  });
});

describe("formatRopeUntangleArrangement", () => {
  test.each([
    ["動かせない端のある盤", "15:01-2e-48-5b-6c-7d-9a:07"],
    ["動かせない端の無い盤", "14:23-7b-49-05-8d-ac:"],
  ])("読んだ盤を、読む前と同じ1行に書くこと: %s", (_, text) => {
    const formatted = formatRopeUntangleArrangement(
      parseRopeUntangleArrangement(text),
    );

    expect(formatted).toBe(text);
  });
});
