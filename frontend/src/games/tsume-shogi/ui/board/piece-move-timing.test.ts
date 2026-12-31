import { getTsumeShogiMoveMs } from "@/games/tsume-shogi/ui/board/piece-move-timing";

describe("getTsumeShogiMoveMs", () => {
  function measure(to: { file: number; rank: number }) {
    return getTsumeShogiMoveMs({
      kind: "board",
      from: { file: 9, rank: 9 },
      to,
      promote: false,
    });
  }

  test("遠くへ動く駒ほど、長くかけること", () => {
    expect(measure({ file: 9, rank: 5 })).toBeGreaterThan(
      measure({ file: 9, rank: 8 }),
    );
  });
});
