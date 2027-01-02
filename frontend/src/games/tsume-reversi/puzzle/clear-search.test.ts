import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import researchCases from "@/games/tsume-reversi/puzzle/research-search-cases.json";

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
  test("導入調査の全問で、終わりまで読む盤の数が一致すること", () => {
    const readBoardCounts = problems.map(([notation]) => {
      const search = new TsumeReversiClearSearch();
      search.countBlackTurns(parseTsumeReversiBoard(notation), "black");
      return search.readBoardCount;
    });

    expect(readBoardCounts).toEqual(
      problems.map(([, , , readBoardCount]) => readBoardCount),
    );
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
  const board = parseTsumeReversiBoard(
    ".WWWW./BWWW.B/.WWWBB/BBBBBB/.WWBBB/..W..B",
  );

  test("いちばん強い手が2つある盤で、両方をマスの番号の小さい順に返すこと", () => {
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
