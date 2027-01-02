import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  rejectTsumeReversiUntimedPress,
  startTsumeReversiUntimedPlay,
  undoTsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";

/** 23 に置くと、白が 11 に打ち返す。30 には置けない。 */
const started = startTsumeReversiUntimedPlay(
  parseTsumeReversiBoard("BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B"),
);
const placed = placeTsumeReversiUntimedStone(started, 23);

test("黒と白の手を、続き番号の操作として伝えること", () => {
  const replied = playTsumeReversiUntimedWhiteMove(placed);

  const operations = [placed, replied].map(({ operation }) => operation);

  expect(operations).toMatchObject([
    { id: 1, type: "placed", placement: { side: "black", cellIndex: 23 } },
    { id: 2, type: "placed", placement: { side: "white", cellIndex: 11 } },
  ]);
});

test("置けないマスと、番でない側の手では、渡したものをそのまま返すこと", () => {
  const unplaceable = placeTsumeReversiUntimedStone(started, 30);
  const outOfTurn = playTsumeReversiUntimedWhiteMove(started);

  expect(unplaceable).toBe(started);
  expect(outOfTurn).toBe(started);
});

test("置けないマスを押したことを、盤を変えずに伝えること", () => {
  const rejected = rejectTsumeReversiUntimedPress(started, 30);

  expect(rejected.session).toBe(started.session);
  expect(rejected.operation).toEqual({
    id: 1,
    type: "rejected",
    cellIndex: 30,
  });
});

test("待ったで戻した後の手に、戻す前と別の番号を付けること", () => {
  const undone = undoTsumeReversiUntimedPlay(placed);
  const replaced = placeTsumeReversiUntimedStone(undone, 23);

  expect(undone.session.puzzleState).toBe(started.session.puzzleState);
  expect(undone.operation).toBeNull();
  expect(replaced.operation?.id).toBe(2);
});
