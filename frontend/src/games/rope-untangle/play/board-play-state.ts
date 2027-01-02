import { applyPlaySession, type GameProgress } from "@/games/play";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import {
  listNewlyUntangledRopeIds,
  type RopeUntangleEndBlock,
} from "@/games/rope-untangle/puzzle/rules";
import {
  moveRopeUntangleSessionEnd,
  type RopeUntangleSession,
} from "@/games/rope-untangle/session/session";

/** 動かせない端を押したか運ぼうとしたときの知らせ。 */
export type RopeUntangleBlockNotice = {
  id: number;
  hole: number;
  block: RopeUntangleEndBlock;
};

/** 操作で起きたこと。 */
export type RopeUntanglePlayNotice =
  | ({ type: "blocked" } & RopeUntangleBlockNotice)
  | {
      type: "moved";
      id: number;
      /** 端を運んで差したか。穴を押して動かしたときは `false`。 */
      carried: boolean;
      untangled: boolean;
    }
  /** 運んだ端を、ふさがった穴へ差そうとした。 */
  | { type: "refused"; id: number };

/** 盤の操作で変わる状態。 */
export type RopeUntangleBoardPlayState = {
  session: RopeUntangleSession;
  progress: GameProgress;
  selectedHole: number | null;
  notice: RopeUntanglePlayNotice | null;
};

export function applySession<State extends RopeUntangleBoardPlayState>(
  current: State,
  session: RopeUntangleSession,
): State {
  return session === current.session
    ? current
    : {
        ...applyPlaySession(current, session),
        selectedHole: null,
        notice: null,
      };
}

/** 動かせない先なら、受け取った状態をそのまま返す。 */
function movePlayEnd<State extends RopeUntangleBoardPlayState>(
  current: State,
  fromHole: number,
  toHole: number,
  movedAt: number,
  movedNotice: { id: number; carried: boolean },
): State {
  const before = current.session.puzzleState;
  const session = moveRopeUntangleSessionEnd(
    current.session,
    fromHole,
    toHole,
    movedAt,
  );
  return session === current.session
    ? current
    : {
        ...applySession(current, session),
        notice: {
          type: "moved",
          ...movedNotice,
          untangled:
            listNewlyUntangledRopeIds(before, session.puzzleState).length > 0,
        },
      };
}

export function pressPlayHole<State extends RopeUntangleBoardPlayState>(
  current: State,
  hole: number,
  pressedAt: number,
  noticeId: number,
): State {
  const { session, selectedHole } = current;
  if (session.status !== "playing") {
    return current;
  }
  const press = interpretHolePress(
    session.problem.board,
    session.puzzleState,
    selectedHole,
    hole,
  );
  switch (press.type) {
    case "ignored":
      return current;
    case "selected":
      return { ...current, selectedHole: hole, notice: null };
    case "deselected":
      return { ...current, selectedHole: null, notice: null };
    case "blocked":
      return {
        ...current,
        selectedHole: null,
        notice: { type: "blocked", id: noticeId, hole, block: press.block },
      };
    case "move-requested":
      return movePlayEnd(current, press.fromHole, hole, pressedAt, {
        id: noticeId,
        carried: false,
      });
  }
}

export function releasePlaySelection<State extends RopeUntangleBoardPlayState>(
  current: State,
): State {
  return current.selectedHole === null
    ? current
    : { ...current, selectedHole: null };
}

export function dropPlayEnd<State extends RopeUntangleBoardPlayState>(
  current: State,
  fromHole: number,
  toHole: number | null,
  droppedAt: number,
  noticeId: number,
): State {
  if (current.session.status !== "playing") {
    return current;
  }
  const deselected = releasePlaySelection(current);
  if (toHole === null || toHole === fromHole) {
    return deselected;
  }
  const moved = movePlayEnd(deselected, fromHole, toHole, droppedAt, {
    id: noticeId,
    carried: true,
  });
  return moved === deselected
    ? { ...deselected, notice: { type: "refused", id: noticeId } }
    : moved;
}
