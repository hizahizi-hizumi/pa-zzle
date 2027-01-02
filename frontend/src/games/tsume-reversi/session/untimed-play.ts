import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";
import {
  createTsumeReversiSession,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
  type TsumeReversiPlacement,
  type TsumeReversiSession,
  undoTsumeReversiSession,
} from "@/games/tsume-reversi/session/session";

/** 経過時間と記録を使わずに、本番と同じ規則で進める盤。遊び方とチュートリアルで使う。 */
export type TsumeReversiUntimedPlay = {
  session: TsumeReversiSession;
  /** 今の盤へ進めた操作。待ったで戻した後は null。 */
  operation:
    | ({ id: number } & (
        | { type: "placed"; placement: TsumeReversiPlacement }
        | { type: "rejected"; cellIndex: number }
      ))
    | null;
  /** 待ったで戻した後の操作に、戻す前と同じ番号を付けないための数。 */
  operationCount: number;
};

const UNTIMED = 0;

export function startTsumeReversiUntimedPlay(
  initialBoard: TsumeReversiBoard,
): TsumeReversiUntimedPlay {
  return {
    session: createTsumeReversiSession({ initialBoard }, UNTIMED),
    operation: null,
    operationCount: 0,
  };
}

function advance(
  current: TsumeReversiUntimedPlay,
  session: TsumeReversiSession,
): TsumeReversiUntimedPlay {
  const { lastPlacement } = session;
  if (session === current.session || lastPlacement === null) return current;
  const operationCount = current.operationCount + 1;
  return {
    session,
    operation: { id: operationCount, type: "placed", placement: lastPlacement },
    operationCount,
  };
}

/** 黒を置く。置けないマスと黒の番でないときは、渡したものをそのまま返す。 */
export function placeTsumeReversiUntimedStone(
  current: TsumeReversiUntimedPlay,
  cellIndex: number,
): TsumeReversiUntimedPlay {
  return advance(
    current,
    placeTsumeReversiSessionStone(current.session, cellIndex, UNTIMED),
  );
}

export function playTsumeReversiUntimedWhiteMove(
  current: TsumeReversiUntimedPlay,
): TsumeReversiUntimedPlay {
  return advance(current, playTsumeReversiSessionWhiteMove(current.session));
}

/** 置けないマスを押したと知らせる。 */
export function rejectTsumeReversiUntimedPress(
  current: TsumeReversiUntimedPlay,
  cellIndex: number,
): TsumeReversiUntimedPlay {
  const operationCount = current.operationCount + 1;
  return {
    ...current,
    operation: { id: operationCount, type: "rejected", cellIndex },
    operationCount,
  };
}

export function undoTsumeReversiUntimedPlay(
  current: TsumeReversiUntimedPlay,
): TsumeReversiUntimedPlay {
  const session = undoTsumeReversiSession(current.session);
  return session === current.session
    ? current
    : { ...current, session, operation: null };
}
