import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";

describe("interpretHolePress", () => {
  const { board, ropes } = parseRopeUntangleArrangement("10:05-27-48:8");

  const cases = [
    ["動かせる端を押すと選ぶ", null, 4, { type: "selected" }],
    ["選んでいる端をもう一度押すと選びを外す", 4, 4, { type: "deselected" }],
    ["何も選ばずに空いた穴を押しても何もしない", null, 1, { type: "ignored" }],
    [
      "端を選んで空いた穴を押すと、そこへ動かす",
      4,
      1,
      { type: "move-requested", fromHole: 4 },
    ],
    [
      "上にロープが乗っている端を押すと、乗っているロープを理由に返す",
      4,
      2,
      { type: "blocked", block: { reason: "covered", coveringRopeIds: [2] } },
    ],
    [
      "留めてある端を押すと、留めてあることを理由に返す",
      null,
      8,
      { type: "blocked", block: { reason: "pinned" } },
    ],
  ] as const;

  test.each(cases)("%sこと", (_, selectedHole, pressedHole, expected) => {
    const press = interpretHolePress(board, ropes, selectedHole, pressedHole);

    expect(press).toEqual(expected);
  });
});
