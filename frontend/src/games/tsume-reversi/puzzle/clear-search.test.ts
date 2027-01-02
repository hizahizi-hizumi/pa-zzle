import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import researchCases from "@/games/tsume-reversi/puzzle/research-search-cases.json";
import {
  applyTsumeReversiMove,
  listTsumeReversiMoves,
} from "@/games/tsume-reversi/puzzle/rules";

type ResearchCases = {
  problems: [
    notation: string,
    blackTurnCount: number,
    rightMoveCount: number,
    readBoardCount: number,
  ][];
  whiteReplies: [notation: string, cellIndex: number, canBlackClear: boolean][];
};

const { problems, whiteReplies } = researchCases as unknown as ResearchCases;

describe("countBlackTurns", () => {
  test("導入調査の全問で、全部黒にするまでの黒の手数と、始めの正しい手の数と、読む盤の数が一致すること", () => {
    const counted = problems.map(([notation]) => {
      const board = parseTsumeReversiBoard(notation);
      const search = new TsumeReversiClearSearch();
      const blackTurnCount = search.countBlackTurns(board, "black");
      const { readBoardCount } = search;
      const rightMoves = listTsumeReversiMoves(board, "black").filter((move) =>
        search.canBlackClear(
          applyTsumeReversiMove(board, "black", move),
          "white",
        ),
      );
      return [notation, blackTurnCount, rightMoves.length, readBoardCount];
    });

    expect(counted).toEqual(problems);
  });

  const cases = [
    [
      "白が無ければ、0回",
      "BBB.../....../....../....../....../......",
      "black",
      0,
    ],
    [
      "白の番でも、白が打てなければ黒が続けて打つ",
      "BBBBBB/BBBBB./BBBBBB/BBBBB./BBBBWW/.BBB.B",
      "white",
      1,
    ],
    [
      "黒の番でも、黒が打てなければ白が続けて打つ",
      "BBBBBB/BBBBB./BBBBBW/BBBBBW/BBBBBW/BBB...",
      "black",
      3,
    ],
    [
      "白が角にあれば、全部黒にできない",
      "W...../....../..BW../....../....../......",
      "black",
      Number.POSITIVE_INFINITY,
    ],
    [
      "どちらも打てず白が残れば、全部黒にできない",
      ".W..../....../....../....../....../.....B",
      "black",
      Number.POSITIVE_INFINITY,
    ],
  ] as const;

  test.each(cases)("%sと数えること", (_, notation, side, expected) => {
    const count = new TsumeReversiClearSearch().countBlackTurns(
      parseTsumeReversiBoard(notation),
      side,
    );

    expect(count).toBe(expected);
  });
});

describe("listBestWhiteReplies", () => {
  test("いちばん強い手が2つある盤で、両方をマスの番号の小さい順に返すこと", () => {
    const board = parseTsumeReversiBoard(
      ".WWWW./BWWW.B/.WWWBB/BBBBBB/.WWBBB/..W..B",
    );
    const replies = new TsumeReversiClearSearch()
      .listBestWhiteReplies(board)
      .map(({ cellIndex }) => cellIndex);

    expect(replies).toEqual([33, 34]);
  });
});

describe("findWhiteReply", () => {
  test("導入調査の盤で、白が選ぶマスと、黒がまだ全部黒にできるかが一致すること", () => {
    const replies = whiteReplies.map(([notation]) => {
      const board = parseTsumeReversiBoard(notation);
      const search = new TsumeReversiClearSearch();
      return [
        notation,
        search.findWhiteReply(board)?.cellIndex,
        search.canBlackClear(board, "white"),
      ];
    });

    expect(replies).toEqual(whiteReplies);
  });

  test("白が打てない盤では null を返すこと", () => {
    const reply = new TsumeReversiClearSearch().findWhiteReply(
      parseTsumeReversiBoard("BBBBBB/BBBBB./BBBBBB/BBBBB./BBBBWW/.BBB.B"),
    );

    expect(reply).toBeNull();
  });
});
