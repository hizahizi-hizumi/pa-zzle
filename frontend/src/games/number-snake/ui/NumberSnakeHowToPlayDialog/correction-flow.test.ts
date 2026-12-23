import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { playNumberSnakeCorrectionFlow } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/correction-flow";
import { hasSeparatedNumberSnakeNumbers } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import { correctionFlows } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

describe("playNumberSnakeCorrectionFlow", () => {
  const countCases = [
    ["置いた数字を後から別のマスに置き直す", correctionFlows.moved, 1],
    ["つながった数字をまとめて置き直す", correctionFlows.movedTogether, 1],
    ["外した数字を同じマスに置く", correctionFlows.returned, 0],
    [
      "置いたばかりの数字をすぐに別のマスに置く",
      correctionFlows.movedAtOnce,
      0,
    ],
    [
      "待ったで外れた数字を同じマスに置く",
      correctionFlows.undoneAndReturned,
      0,
    ],
    ["待ったで外れた数字を別のマスに置く", correctionFlows.undoneAndMoved, 1],
    [
      "置いたばかりの数字を待った1回で外して別のマスに置く",
      {
        start: correctionFlows.moved.start,
        steps: [{ type: "undo" }, { type: "press", cellIndex: 5 }],
      },
      0,
    ],
  ] as const;

  test.each(countCases)(
    "%s流れの回数を、本番の数え方で出すこと",
    (_, flow, expected) => {
      const { correctionCount } = playNumberSnakeCorrectionFlow(flow);

      expect(correctionCount).toBe(expected);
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

  const endCases = [
    ["置き直した", correctionFlows.moved, "1..23..49"],
    ["まとめて置き直した", correctionFlows.movedTogether, "1..2..349"],
    ["同じマスに置いた", correctionFlows.returned, "12..3..49"],
    ["すぐ別のマスに置いた", correctionFlows.movedAtOnce, "12..34..9"],
    [
      "待ったの後に同じマスへ置いた",
      correctionFlows.undoneAndReturned,
      "12..3...9",
    ],
    [
      "待ったの後に別のマスへ置いた",
      correctionFlows.undoneAndMoved,
      "12...3..9",
    ],
  ] as const;

  test.each(endCases)(
    "%s流れの終わりのコマの数字を並べること",
    (_, flow, expected) => {
      const { frames } = playNumberSnakeCorrectionFlow(flow);

      const shown = frames
        .at(-1)
        ?.numbers.map((number) => number ?? ".")
        .join("");

      expect(shown).toBe(expected);
    },
  );

  test("間に最初から見えている数字があると、まとめて置き直しても別々に数えること", () => {
    const { correctionCount } = playNumberSnakeCorrectionFlow({
      start: {
        board: parseNumberSnakeBoard(["1 . .", "3 . .", ". . 9"]),
        numbers: parseNumberSnakeNumbers(["1 2 .", "3 . 5", "4 . 9"]),
      },
      steps: [6, 1, 4, 7].map((cellIndex) => ({ type: "press", cellIndex })),
    });

    expect(correctionCount).toBe(2);
  });

  test("始めの姿では外すマスを、終わりの姿では置いたマスを示すこと", () => {
    const { frames } = playNumberSnakeCorrectionFlow(
      correctionFlows.movedTogether,
    );

    const operated = frames.map(
      ({ operatedCellIndices }) => operatedCellIndices,
    );

    expect(operated).toEqual([
      [1, 4],
      [3, 6],
    ]);
  });
});
