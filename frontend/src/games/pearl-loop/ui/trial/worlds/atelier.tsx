import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  createRingOutline,
  fitLoopToRing,
} from "@/games/pearl-loop/ui/trial/ring-shape";
import type {
  TrialLoop,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";

const GROUND = "#dfe3e6";
const RING_INSET = 0.55;
/** 首にかけたように、上を狭く下を広くする割合。 */
const RING_TAPER = 0.14;
const CLASP_GAP = 0.5;
const CLASP_WIDTH = 0.4;
const CLASP_HEIGHT = 0.24;

function createNecklaceOutline({ board: { columns, rows } }: TrialLoop) {
  return createRingOutline((angle) => ({
    x:
      columns / 2 +
      (columns / 2 - RING_INSET) *
        Math.sin(angle) *
        (1 - RING_TAPER * Math.cos(angle)),
    y: rows / 2 - (rows / 2 - RING_INSET) * Math.cos(angle),
  }));
}

function getNecklacePoints(loop: TrialLoop): BoardPoint[] {
  const outline = createNecklaceOutline(loop);
  return fitLoopToRing(loop, outline, CLASP_GAP).map(outline.getPoint);
}

export const atelier: TrialWorld = {
  tone: "light",
  colors: {
    ground: GROUND,
    tray: "#445f95",
    grid: "#5971a4",
    whitePearl: "#ffffff",
    blackPearl: "#10131c",
    whiteShine: "#e6e9ec",
    blackShine: "#aab2bd",
    thread: "#e6c88c",
    cross: "#b0bbd3",
    violation: "#ff6f69",
  },
  groundBottom: GROUND,
  finale: {
    durationMs: 1_900,
    clearsGrid: true,
    keepsRims: false,
    reshape: { durationMs: 900, getPoints: getNecklacePoints },
    renderOver({ board: { columns } }) {
      return (
        <rect
          x={columns / 2 - CLASP_WIDTH / 2}
          y={RING_INSET - CLASP_HEIGHT / 2}
          width={CLASP_WIDTH}
          height={CLASP_HEIGHT}
          rx={CLASP_HEIGHT / 2}
          fill="#d9973a"
          className="trial-clasp"
        />
      );
    },
  },
};
