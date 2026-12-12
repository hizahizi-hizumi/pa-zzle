import {
  createLightUpSession,
  cycleLightUpSessionCell,
  getLightUpSessionRemovedBulbCount,
  type LightUpSession,
  restartLightUpSession,
  undoLightUpSession,
} from "@/games/light-up/session/session";
import {
  type LightUpFigureState,
  type LightUpRemovalCountFlow,
  type LightUpRemovalCountMove,
  parseLightUpFigure,
  removalCountOpening,
  removalCountRows,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

/** 流れの1コマ。`pressedCell` は、このコマへ進めるのに押した床。最初のコマには無い。 */
export type LightUpRemovalCountFrame = {
  figure: LightUpFigureState;
  pressedCell?: number;
};

export type LightUpRemovalCountFigure = {
  frames: LightUpRemovalCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: string[];
  /** 最後のコマから1つ前のコマへ戻す手の名前。 */
  returnStep?: string;
  /** 本番の数え方で数えた外した電球の数。 */
  removedBulbCount: number;
};

const pressWord = "押す";

function applyMove(
  session: LightUpSession,
  move: LightUpRemovalCountMove,
): LightUpSession {
  switch (move.type) {
    case "press":
      return Array.from({ length: move.count ?? 1 }).reduce<LightUpSession>(
        (current) =>
          cycleLightUpSessionCell(current, move.cellIndex, "forward", 0),
        session,
      );
    case "undo":
      return Array.from({ length: move.count }).reduce<LightUpSession>(
        (current) => undoLightUpSession(current),
        session,
      );
    case "restart":
      return restartLightUpSession(session);
  }
}

function describeMove(move: LightUpRemovalCountMove): string {
  switch (move.type) {
    case "press":
      return move.count === undefined || move.count === 1
        ? pressWord
        : `${pressWord}/${move.count}回`;
    case "undo":
      return move.count === 1
        ? PLAY_OPERATION_PHRASES.undo
        : `${PLAY_OPERATION_PHRASES.undo}/${move.count}回`;
    case "restart":
      return PLAY_OPERATION_PHRASES.restart;
  }
}

function toFrame(
  session: LightUpSession,
  move?: LightUpRemovalCountMove,
): LightUpRemovalCountFrame {
  return {
    figure: { board: session.problem.board, placements: session.puzzleState },
    ...(move?.type === "press" ? { pressedCell: move.cellIndex } : {}),
  };
}

/**
 * 数え方の流れを、本番の session で手を進めて作る。どの流れも同じ始まりの手を打った後の姿から図を始め、
 * 外した電球の数は、本番が数える数をそのまま使う。
 */
export function createLightUpRemovalCountFigure({
  moves,
  returnMove,
}: LightUpRemovalCountFlow): LightUpRemovalCountFigure {
  const opened = removalCountOpening.reduce(
    applyMove,
    createLightUpSession(parseLightUpFigure(removalCountRows), 0),
  );
  const frames = [toFrame(opened)];
  let session = opened;
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push(toFrame(session, move));
  }
  if (returnMove !== undefined) {
    session = applyMove(session, returnMove);
  }
  return {
    frames,
    steps: moves.map(describeMove),
    ...(returnMove === undefined
      ? {}
      : { returnStep: describeMove(returnMove) }),
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
  };
}
