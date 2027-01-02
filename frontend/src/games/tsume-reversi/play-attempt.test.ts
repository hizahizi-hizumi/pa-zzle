import { createTsumeReversiPlayAttemptProgress } from "@/games/tsume-reversi/play-attempt";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  createTsumeReversiSession,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
  undoTsumeReversiSession,
} from "@/games/tsume-reversi/session/session";

const session = undoTsumeReversiSession(
  playTsumeReversiSessionWhiteMove(
    placeTsumeReversiSessionStone(
      createTsumeReversiSession(
        {
          initialBoard: parseTsumeReversiBoard(
            "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
          ),
        },
        1_000,
      ),
      23,
      2_000,
    ),
  ),
);

test("離れた時点までの時間と、戻した手も含めて黒が打った回数と、戻した回数だけを進み具合にすること", () => {
  const progress = createTsumeReversiPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    blackTurnCount: 1,
    undoCount: 1,
    restartCount: 0,
  });
});
