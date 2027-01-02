import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import {
  applyTsumeReversiMove,
  canTsumeReversiSideMove,
  findTsumeReversiMove,
  isTsumeReversiAllBlack,
} from "@/games/tsume-reversi/puzzle/rules";
import {
  flipRuleExample,
  goalBoard,
  replyRuleExample,
  type TsumeReversiHowToPlayExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";

function placeHinted({
  initialBoard,
  hintCellIndex,
}: TsumeReversiHowToPlayExample) {
  const move = findTsumeReversiMove(initialBoard, "black", hintCellIndex)!;
  return applyTsumeReversiMove(initialBoard, "black", move);
}

test("はさみ方の例が、指したマスに置くと全部黒になること", () => {
  const board = placeHinted(flipRuleExample);

  const allBlack = isTsumeReversiAllBlack(board);

  expect(allBlack).toBe(true);
});

test("打ち返しの例が、指したマスに置くと白が打てて、その後に黒が1手で全部黒にできること", () => {
  const board = placeHinted(replyRuleExample);

  const whiteCanMove = canTsumeReversiSideMove(board, "white");
  const blackTurnCount = new TsumeReversiClearSearch().countBlackTurns(
    board,
    "white",
  );

  expect(whiteCanMove).toBe(true);
  expect(blackTurnCount).toBe(1);
});

test("ゴールの盤面が、全部黒であること", () => {
  const allBlack = isTsumeReversiAllBlack(goalBoard);

  expect(allBlack).toBe(true);
});
