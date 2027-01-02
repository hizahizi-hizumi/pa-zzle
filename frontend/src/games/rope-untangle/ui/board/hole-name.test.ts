import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { getHoleName } from "@/games/rope-untangle/ui/board/hole-name";

describe("getHoleName", () => {
  const { board, ropes } = parseRopeUntangleArrangement("10:05-27-48:8");

  test.each([
    ["空いた穴", 1, "穴2 空き"],
    ["動かせる端", 4, "穴5 ロープ3の端 動かせる"],
    ["留めてある端", 8, "穴9 ロープ3の端 留めてある"],
    ["上にロープが乗っている端", 0, "穴1 ロープ1の端 上にロープ2・ロープ3"],
  ])("%sの状態を名前で伝えること", (_, hole, expected) => {
    const name = getHoleName(board, ropes, hole);

    expect(name).toBe(expected);
  });
});
