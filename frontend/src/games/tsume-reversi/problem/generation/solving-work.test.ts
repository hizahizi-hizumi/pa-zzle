import { measureTsumeReversiSolvingWork } from "@/games/tsume-reversi/problem/generation/solving-work";
import { listTsumeReversiOrientations } from "@/games/tsume-reversi/problem/generation/symmetry";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

describe("measureTsumeReversiSolvingWork", () => {
  const cases = [
    [
      "一目の手が2手とも当たる盤では、打つ2手だけを数える",
      "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
      { blackTurnCount: 2, whiteReplyCount: 0, readMoveCount: 2 },
    ],
    [
      "白に打ち返される盤では、どの打ち返しの後に打つ手も数える",
      "BBBBBB/BBBBBB/BBBBBB/BWWWWW/BW.BB./......",
      { blackTurnCount: 5, whiteReplyCount: 2, readMoveCount: 19 },
    ],
    [
      "見てよさそうな手が外れる盤では、捨てるまでに読む手も数える",
      ".WBBBB/BBBBB./BBWWBW/BWBWW./WW.WW./.W....",
      { blackTurnCount: 6, whiteReplyCount: 3, readMoveCount: 111 },
    ],
  ] as const;

  test.each(cases)("%sこと", (_, notation, expected) => {
    const work = measureTsumeReversiSolvingWork(
      parseTsumeReversiBoard(notation),
    );

    expect(work).toEqual(expected);
  });

  test("盤をどの向きにしても同じ量になること", () => {
    const orientations = listTsumeReversiOrientations(
      parseTsumeReversiBoard("...BBB/.W.WBB/.WWBWB/BWBWBW/BBWWW./BBBWW."),
    );

    const works = orientations.map(measureTsumeReversiSolvingWork);

    expect(new Set(works.map((work) => JSON.stringify(work))).size).toBe(1);
  });
});
