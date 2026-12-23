import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  OPERATOR_HEIGHT,
  OPERATOR_WIDTH,
} from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import { getTemperature } from "@/games/make-24/ui/worlds/world-a/heat-colors";
import {
  sampleGrid,
  traceContour,
} from "@/games/make-24/ui/worlds/world-a/heat-field";

type IronStampProps = {
  operator: Make24Operator;
  index: number;
  state: "resting" | "ready" | "hot";
};

const MIDDLE = OPERATOR_WIDTH / 2;
const HEAD_BOTTOM = 15.2;

/** 打ち延ばした鉄の刻印。柄は、手前の職人の手元へ画面の外まで伸びる。 */
const HANDLE_BOTTOM = 70;

const ironContours = [0, 1, 2, 3].map((index) => {
  const box = (
    x: number,
    y: number,
    halfWidth: number,
    top: number,
    bottom: number,
    radius: number,
  ) => {
    const dx = Math.abs(x - MIDDLE) - halfWidth + radius;
    const dy = Math.abs(y - (top + bottom) / 2) - (bottom - top) / 2 + radius;
    return (
      Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
      Math.min(Math.max(dx, dy), 0) -
      radius
    );
  };
  const grid = sampleGrid(
    (x, y) => box(x, y, MIDDLE - 0.4, 0.4, HEAD_BOTTOM, 3.4),
    { left: -4, top: -4, right: OPERATOR_WIDTH + 4, bottom: HEAD_BOTTOM + 4 },
    0.5,
  );
  const handleGrid = sampleGrid(
    (x, y) => box(x, y, 2.1, HEAD_BOTTOM - 2, HANDLE_BOTTOM, 0.6),
    { left: 5, top: 10, right: OPERATOR_WIDTH - 5, bottom: HANDLE_BOTTOM + 4 },
    0.6,
  );
  const roughness = { amount: 0.9, scale: 0.09, seed: 30 + index };
  return {
    handle: traceContour(handleGrid, { level: 0, roughness }),
    handleFace: traceContour(handleGrid, { level: -0.7, roughness }),
    rim: traceContour(grid, { level: 0, roughness }),
    skin: traceContour(grid, { level: -0.5, shiftY: -0.35, roughness }),
    crest: traceContour(grid, { level: -0.9, shiftY: -0.65, roughness }),
    core: traceContour(grid, { level: -1.25, shiftY: -0.2, roughness }),
  };
});

const symbolPaths: Record<Make24Operator, string> = {
  add: "M-3.7 0H3.7M0 -3.7V3.7",
  subtract: "M-3.7 0H3.7",
  multiply: "M-2.9 -2.9L2.9 2.9M2.9 -2.9L-2.9 2.9",
  divide: "M-3.8 0H3.8M0 -4V-2.1M0 2.1V4",
};

const hot = getTemperature(1);
const stateColors = {
  resting: {
    rim: "#120f0f",
    skin: "#1f1b1b",
    crest: "#2b2525",
    core: "#262121",
    symbol: "#77695f",
  },
  // 手前に置いた鉄は、奥の塊の熱を上の縁で受ける。
  ready: {
    rim: "#120f10",
    skin: "#2a2627",
    crest: "#a4563a",
    core: "#474143",
    symbol: "#fbe9dc",
  },
  hot: { ...hot, symbol: "#240a03" },
};

export function IronStamp({ operator, index, state }: IronStampProps) {
  const contours = ironContours[index]!;
  const colors = stateColors[state];
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible [&_path]:transition-[fill,stroke] [&_path]:duration-100"
      viewBox={`0 0 ${OPERATOR_WIDTH} ${OPERATOR_HEIGHT}`}
    >
      <path d={contours.handle} fill="#161213" />
      <path d={contours.handleFace} fill="#2b2527" />
      <path d={contours.rim} fill={colors.rim} />
      <path d={contours.skin} fill={colors.skin} />
      <path d={contours.crest} fill={colors.crest} />
      <path d={contours.core} fill={colors.core} />
      <path
        d={symbolPaths[operator]}
        transform={`translate(${MIDDLE} 7.5)`}
        fill="none"
        stroke={colors.symbol}
        strokeWidth="1.8"
      />
    </svg>
  );
}
