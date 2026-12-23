import { playNumberSnakeCorrectionFlow } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/correction-flow";
import { hasSeparatedNumberSnakeNumbers } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import { correctionFlows } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

describe("playNumberSnakeCorrectionFlow", () => {
  const countCases = [
    ["前に置いた数字を別のマスに置き直す", correctionFlows.moved, 1],
    ["つながった数字をまとめて置き直す", correctionFlows.movedTogether, 1],
    ["外した数字を同じマスに戻す", correctionFlows.returned, 0],
    ["置いたばかりの数字を別のマスに移す", correctionFlows.movedAtOnce, 0],
  ] as const;

  test.each(countCases)(
    "%s流れの回数を、本番の数え方で出すこと",
    (_, flow, expected) => {
      expect(playNumberSnakeCorrectionFlow(flow).correctionCount).toBe(
        expected,
      );
    },
  );

  test("どの流れも同じ盤面から始めること", () => {
    const starts = Object.values(correctionFlows).map(
      (flow) => playNumberSnakeCorrectionFlow(flow).frames[0]?.numbers,
    );

    expect(new Set(starts.map((numbers) => numbers?.join()))).toHaveProperty(
      "size",
      1,
    );
  });

  test("数え方だけを見比べられるよう、どのコマにも離れた数字が無いこと", () => {
    const separated = Object.values(correctionFlows)
      .flatMap((flow) => playNumberSnakeCorrectionFlow(flow).frames)
      .filter(({ board, numbers }) =>
        hasSeparatedNumberSnakeNumbers(board.size, numbers),
      );

    expect(separated).toEqual([]);
  });

  test("始めの姿では外すマスを、終わりの姿では置いたマスを示すこと", () => {
    const { frames } = playNumberSnakeCorrectionFlow(
      correctionFlows.movedTogether,
    );

    expect(
      frames.map(({ operatedCellIndices }) => operatedCellIndices),
    ).toEqual([
      [1, 4],
      [6, 3],
    ]);
  });
});
