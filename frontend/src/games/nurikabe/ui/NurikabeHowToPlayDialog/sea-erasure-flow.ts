import type { NurikabeBoard } from "@/games/nurikabe/puzzle/board";
import {
  createNurikabeCellViews,
  endNurikabeSessionStroke,
  getNurikabeSessionSeaErasureCount,
  type NurikabeCellView,
  type NurikabeSession,
  startNurikabeSessionStroke,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";
import { createNurikabeExampleSession } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";

export type NurikabeSeaErasureStep = "pressOther" | "pressAgain" | "undoTwice";

type NurikabeSeaErasureFrame = {
  board: NurikabeBoard;
  cells: readonly NurikabeCellView[];
  pressedCell: number | null;
};

export type NurikabeSeaErasureFlow = {
  steps: readonly NurikabeSeaErasureStep[];
  frames: readonly NurikabeSeaErasureFrame[];
  seaErasureCount: number;
};

// ほかのマスを塗っても解けて流れが止まらないよう、残る庭を数字より広くする。
const flowExample = { rows: [".1", ".."] };

const PAINTED_CELL = 0;

const pressedCells = {
  pressOther: 2,
  pressAgain: PAINTED_CELL,
} as const satisfies Record<
  Exclude<NurikabeSeaErasureStep, "undoTwice">,
  number
>;

function press(session: NurikabeSession, cellIndex: number): NurikabeSession {
  return endNurikabeSessionStroke(
    startNurikabeSessionStroke(session, cellIndex, "primary", 0),
    0,
  );
}

function createSeaErasureFlow(
  steps: readonly NurikabeSeaErasureStep[],
): NurikabeSeaErasureFlow {
  let session = press(createNurikabeExampleSession(flowExample), PAINTED_CELL);
  function createFrame(pressedCell: number | null): NurikabeSeaErasureFrame {
    return {
      board: session.puzzleState,
      cells: createNurikabeCellViews(session.problem, session.puzzleState),
      pressedCell,
    };
  }
  const frames = [createFrame(PAINTED_CELL)];
  for (const step of steps) {
    if (step === "undoTwice") {
      session = undoNurikabeSession(undoNurikabeSession(session));
      frames.push(createFrame(null));
      continue;
    }
    const cellIndex = pressedCells[step];
    session = press(session, cellIndex);
    frames.push(createFrame(cellIndex));
  }
  return {
    steps,
    frames,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
  };
}

export const seaErasureFlows = {
  beforeOther: createSeaErasureFlow(["pressAgain"]),
  afterOther: createSeaErasureFlow(["pressOther", "pressAgain"]),
  undoAfterOther: createSeaErasureFlow(["pressOther", "undoTwice"]),
} as const;
