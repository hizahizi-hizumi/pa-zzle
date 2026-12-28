import {
  createLightsOffSession,
  type LightsOffSession,
  pressLightsOffSessionCell,
  restartLightsOffSession,
} from "@/games/lights-off/session/session";
import {
  createLightsOffFigure,
  type LightsOffFigureState,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

type LightsOffRemovalCountMove =
  | { type: "press"; cellIndex: number }
  | { type: "restart" };

type LightsOffRemovalCountFlow = {
  moves: readonly LightsOffRemovalCountMove[];
  caption: string;
};

export type LightsOffRemovalCountFrame = {
  figure: LightsOffFigureState;
  /** このコマへ進めるのに押したマス。 */
  pressedCellIndex: number | null;
};

export type LightsOffRemovalCountFigure = {
  frames: readonly LightsOffRemovalCountFrame[];
  /** コマの間の矢印に添える、手の名前。 */
  steps: readonly string[];
  caption: string;
  removedMarkCount: number;
};

const openingFigure = createLightsOffFigure(["--", "-#"]);
const openingCells = [2, 0] as const;

const flows: readonly LightsOffRemovalCountFlow[] = [
  {
    moves: [{ type: "press", cellIndex: 0 }],
    caption: "付けた印を/続けて押して/消す",
  },
  {
    moves: [
      { type: "press", cellIndex: 1 },
      { type: "press", cellIndex: 0 },
    ],
    caption: "ほかのマスを/押してから/消す",
  },
  {
    moves: [{ type: "restart" }],
    caption: "「盤面を戻す」で/全部/消す",
  },
];

function applyMove(
  session: LightsOffSession,
  move: LightsOffRemovalCountMove,
): LightsOffSession {
  return move.type === "press"
    ? pressLightsOffSessionCell(session, move.cellIndex, 0)
    : restartLightsOffSession(session);
}

function toFrame(
  { problem, puzzleState }: LightsOffSession,
  move?: LightsOffRemovalCountMove,
): LightsOffRemovalCountFrame {
  return {
    figure: { ...problem, presses: puzzleState },
    pressedCellIndex: move?.type === "press" ? move.cellIndex : null,
  };
}

function createRemovalCountFigure({
  moves,
  caption,
}: LightsOffRemovalCountFlow): LightsOffRemovalCountFigure {
  const { board, initialLights } = openingFigure;
  let session = openingCells.reduce<LightsOffSession>(
    (current, cellIndex) => pressLightsOffSessionCell(current, cellIndex, 0),
    createLightsOffSession({ board, initialLights }, 0),
  );
  const frames = [toFrame(session)];
  for (const move of moves) {
    session = applyMove(session, move);
    frames.push(toFrame(session, move));
  }
  return {
    frames,
    steps: moves.map(({ type }) =>
      type === "press" ? "押す" : PLAY_OPERATION_PHRASES.restart,
    ),
    caption,
    removedMarkCount: session.removedMarkCount,
  };
}

export const lightsOffRemovalCountFigures = flows.map(createRemovalCountFigure);
