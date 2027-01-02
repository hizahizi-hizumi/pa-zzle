import { hasLostTsumeReversiEdge } from "@/games/tsume-reversi/problem/generation/edge-loss";
import {
  type TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";
import researchCases from "@/games/tsume-reversi/problem/generation/research-difficulty-cases.json";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

describe("hasLostTsumeReversiEdge", () => {
  const edgeCases = [
    ["白の両隣が黒で、並びへ続く空きが無い", "BWWWB.", true],
    ["空きが、白の並びと離れた所にしか無い", "BB.BWB", true],
    ["辺が埋まっている", "BWWBBB", true],
    ["角が白", "W....B", true],
    ["白の並びの隣が空いていて、反対側が黒", "BWWW..", false],
    ["白の並びの両隣が空いている", "..WW..", false],
    ["白が無い", "BB.BBB", false],
  ] as const;

  test.each(edgeCases)("%s辺 %s を見分けること", (_, edge, expected) => {
    const inside = "/....../....../....../....../......";
    const lostAtTop = hasLostTsumeReversiEdge(
      parseTsumeReversiBoard(`${edge}${inside}`),
    );
    const lostAtRight = hasLostTsumeReversiEdge(
      parseTsumeReversiBoard(
        Array.from(edge, (cell) => `.....${cell}`).join("/"),
      ),
    );

    expect([lostAtTop, lostAtRight]).toEqual([expected, expected]);
  });

  test("辺を見て負けとした盤は、終わりまで読んでも、どちらの番でも全部黒にできないこと", () => {
    const checked = { lostCount: 0, clearableCount: 0 };
    for (const [, , notation] of researchCases.cases.slice(20)) {
      const tree = new TsumeReversiReadingTree();
      const seen = new Set<TsumeReversiReadingPosition>();
      const waiting = [
        tree.getPosition(parseTsumeReversiBoard(String(notation))),
      ];
      while (waiting.length > 0 && seen.size < 300) {
        const position = waiting.shift()!;
        if (seen.has(position)) continue;
        seen.add(position);
        if (tree.hasLostEdge(position)) {
          checked.lostCount += 1;
          checked.clearableCount += Number(
            tree.search.canBlackClear(position.board, "black") ||
              tree.search.canBlackClear(position.board, "white"),
          );
        }
        for (const side of ["black", "white"] as const) {
          waiting.push(
            ...tree.listMoves(position, side).map(({ next }) => next),
          );
        }
      }
    }

    expect(checked.lostCount).toBeGreaterThan(100);
    expect(checked.clearableCount).toBe(0);
  });
});
