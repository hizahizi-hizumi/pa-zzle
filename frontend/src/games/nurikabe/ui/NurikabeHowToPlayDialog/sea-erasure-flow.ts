import type { NurikabeBoard } from "@/games/nurikabe/puzzle/board";
import {
  createNurikabeCellViews,
  endNurikabeSessionStroke,
  getNurikabeSessionSeaErasureCount,
  NURIKABE_CONSECUTIVE_PRESS_MS,
  type NurikabeCellView,
  startNurikabeSessionStroke,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";
import { createNurikabeExampleSession } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";

export type NurikabeSeaErasureStep =
  | { kind: "press" }
  | { kind: "pressSoon" }
  | { kind: "pressLater" }
  | { kind: "undo" };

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

const FLOW_PRESSED_CELL = 0;

const flowExample = { rows: [".2", ".."] };

const stepIntervalsMs = {
  press: 0,
  pressSoon: NURIKABE_CONSECUTIVE_PRESS_MS,
  pressLater: NURIKABE_CONSECUTIVE_PRESS_MS + 1,
  undo: NURIKABE_CONSECUTIVE_PRESS_MS + 1,
} as const satisfies Record<NurikabeSeaErasureStep["kind"], number>;

function createSeaErasureFlow(
  steps: readonly NurikabeSeaErasureStep[],
): NurikabeSeaErasureFlow {
  let session = createNurikabeExampleSession(flowExample);
  let now = 0;
  function createFrame(pressedCell: number | null): NurikabeSeaErasureFrame {
    return {
      board: session.puzzleState,
      cells: createNurikabeCellViews(session.problem, session.puzzleState),
      pressedCell,
    };
  }
  const frames = [createFrame(null)];
  for (const { kind } of steps) {
    now += stepIntervalsMs[kind];
    session =
      kind === "undo"
        ? undoNurikabeSession(session)
        : endNurikabeSessionStroke(
            startNurikabeSessionStroke(
              session,
              FLOW_PRESSED_CELL,
              "forward",
              now,
            ),
            now,
          );
    frames.push(createFrame(kind === "undo" ? null : FLOW_PRESSED_CELL));
  }
  return {
    steps,
    frames,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
  };
}

export const seaErasureFlows = {
  pressSoon: createSeaErasureFlow([{ kind: "press" }, { kind: "pressSoon" }]),
  pressLater: createSeaErasureFlow([{ kind: "press" }, { kind: "pressLater" }]),
  undo: createSeaErasureFlow([{ kind: "press" }, { kind: "undo" }]),
} as const;
