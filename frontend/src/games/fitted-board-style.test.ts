import { getFittedBoardStyle } from "@/games/fitted-board-style";

describe("getFittedBoardStyle", () => {
  const board = { width: 3, height: 4 };
  const cases = [
    [
      "上と下の余白を渡さなければ、コンテナの高さいっぱいまで使うこと",
      { maxWidth: "42rem" },
      "min(100cqw, (100cqh - 0px) * 0.75, 42rem)",
    ],
    [
      "上と下の余白を渡せば、その分だけ高さを残すこと",
      { maxWidth: "28rem", blockSpace: "2rem" },
      "min(100cqw, (100cqh - 2rem) * 0.75, 28rem)",
    ],
  ] as const;

  test.each(cases)("%s", (_, limits, width) => {
    const style = getFittedBoardStyle(board, limits);

    expect(style).toEqual({ width, aspectRatio: "3 / 4" });
  });
});
