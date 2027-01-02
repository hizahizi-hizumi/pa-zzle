import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
} from "@/components/HowToPlayPressHint";
import { HowToPlayTraceHint } from "@/components/HowToPlayTraceHint";
import {
  HowToPlayVerdictMark,
  type HowToPlayVerdictMarkKind,
} from "@/components/HowToPlayVerdictMark";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/board-play-state";
import {
  getDirection,
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { RopeUntangleBoard } from "@/games/rope-untangle/ui/board/RopeUntangleBoard";
import type { RopeUntangleFigureMove } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";

type HowToPlayFigureSize = "example" | "goal";

export type HowToPlayFigureHint =
  | { type: "press"; hole: number }
  /** 端を、真上の穴へ運ぶ手。 */
  | { type: "carry"; move: RopeUntangleFigureMove };

/** キーは、端の差してある穴。 */
export type HowToPlayEndVerdicts = ReadonlyMap<
  number,
  HowToPlayVerdictMarkKind
>;

type HowToPlayFigureInput = {
  selectedHole: number | null;
  blockNotice: RopeUntangleBlockNotice | null;
  onPressHole: (hole: number) => void;
  onDropEnd: (fromHole: number, toHole: number | null) => void;
  onReleaseSelection: () => void;
};

type HowToPlayFigureProps = {
  figure: RopeUntangleArrangement;
  size: HowToPlayFigureSize;
  hint?: HowToPlayFigureHint | null;
  endVerdicts?: HowToPlayEndVerdicts;
  /** 渡さなければ、触れない図として描く。 */
  input?: HowToPlayFigureInput;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const GOAL_GROUND_PADDING_PX = 12;
/** 端の外に置く印が、面の縁や例の下の言葉に迫らない余白。 */
const EXAMPLE_PADDING_PX = 12;

const boardRatio = ROPE_UNTANGLE_BOARD_WIDTH / ROPE_UNTANGLE_BOARD_HEIGHT;

const figureStyles = {
  example: {
    boxSizing: "content-box",
    width: `min(100cqw - ${EXAMPLE_PADDING_PX * 2}px, 240px)`,
    padding: EXAMPLE_PADDING_PX,
  },
  goal: {
    boxSizing: "content-box",
    width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${GOAL_GROUND_PADDING_PX * 2}px, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px) - ${GOAL_GROUND_PADDING_PX * 2}px) * ${boardRatio}, 24rem)`,
    padding: GOAL_GROUND_PADDING_PX,
  },
} as const satisfies Record<HowToPlayFigureSize, CSSProperties>;

const inactiveInput: HowToPlayFigureInput = {
  selectedHole: null,
  blockNotice: null,
  onPressHole() {},
  onDropEnd() {},
  onReleaseSelection() {},
};

const boardCenter: RopeUntanglePoint = {
  x: ROPE_UNTANGLE_BOARD_WIDTH / 2,
  y: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
};

/** 穴の中心から、盤の外側へ離して置く、印の中心までの長さ。盤の座標。 */
const MARK_DISTANCE = 30;
const MARK_SIZE_PX = 14;
/** 運ぶ手の手がかりで囲む枠の、端と穴から広げる長さ。右に置く矢印と、右下の角に置く指が、端に重ならないようにする。盤の座標。 */
const carryHintMargin = { top: 18, right: 30, bottom: 30, left: 16 };

const cornerDirections = [
  ["bottom-right", { x: 1, y: 1 }],
  ["bottom-left", { x: -1, y: 1 }],
  ["top-right", { x: 1, y: -1 }],
  ["top-left", { x: -1, y: -1 }],
] as const satisfies readonly (readonly [
  HowToPlayPressHintCorner,
  RopeUntanglePoint,
])[];

/** 手がかりの指を、穴の外側の印から離し、盤の内側へ延びるロープにもなるべく重ねない角。 */
function findHintCorner(outward: RopeUntanglePoint): HowToPlayPressHintCorner {
  function measureOverlap({ x, y }: RopeUntanglePoint): number {
    const towardMark = x * outward.x + y * outward.y;
    // 真横と真上では、どの角も同じだけ離れるので、印と反対の側を選ぶ。
    return Math.abs(towardMark) + (towardMark > 0 ? 0.1 : 0);
  }
  return cornerDirections.toSorted(
    ([, one], [, other]) => measureOverlap(one) - measureOverlap(other),
  )[0]![0];
}

function toPercent(length: number, whole: number): string {
  return `${(length / whole) * 100}%`;
}

export function HowToPlayFigure({
  figure: { board, ropes },
  size,
  hint = null,
  endVerdicts,
  input,
  clearing,
  onClearAnimationComplete,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(ropeUntangleGroundDesign);
  const holePoints = getHolePoints(board.holeCount);

  function renderHoleHint(hole: number): ReactNode {
    return (
      <HowToPlayPressHint
        key="hint"
        frame="edge"
        outline="round"
        pointer="outside-corner"
        corner={findHintCorner(getDirection(boardCenter, holePoints[hole]!))}
      />
    );
  }

  function renderCarryHint(move: RopeUntangleFigureMove): ReactNode {
    const points = move.map((hole) => holePoints[hole]!);
    const left = Math.min(...points.map(({ x }) => x)) - carryHintMargin.left;
    const right = Math.max(...points.map(({ x }) => x)) + carryHintMargin.right;
    const top = Math.min(...points.map(({ y }) => y)) - carryHintMargin.top;
    const bottom =
      Math.max(...points.map(({ y }) => y)) + carryHintMargin.bottom;
    return (
      <span
        className="pointer-events-none absolute"
        style={{
          left: toPercent(left, ROPE_UNTANGLE_BOARD_WIDTH),
          top: toPercent(top, ROPE_UNTANGLE_BOARD_HEIGHT),
          width: toPercent(right - left, ROPE_UNTANGLE_BOARD_WIDTH),
          height: toPercent(bottom - top, ROPE_UNTANGLE_BOARD_HEIGHT),
        }}
      >
        <HowToPlayTraceHint direction="up" />
      </span>
    );
  }

  function renderEndVerdict([hole, verdict]: [
    number,
    HowToPlayVerdictMarkKind,
  ]): ReactNode {
    const { x, y } = holePoints[hole]!;
    const outward = getDirection(boardCenter, { x, y });
    return (
      <span
        key={hole}
        data-end-verdict={`${hole}:${verdict}`}
        className="pointer-events-none absolute -translate-1/2"
        style={{
          left: toPercent(
            x + outward.x * MARK_DISTANCE,
            ROPE_UNTANGLE_BOARD_WIDTH,
          ),
          top: toPercent(
            y + outward.y * MARK_DISTANCE,
            ROPE_UNTANGLE_BOARD_HEIGHT,
          ),
          width: MARK_SIZE_PX,
          height: MARK_SIZE_PX,
        }}
      >
        <HowToPlayVerdictMark verdict={verdict} placement="board-halo" />
      </span>
    );
  }

  return (
    <div
      {...scene}
      className="shrink-0"
      style={{ ...scene.style, ...figureStyles[size] }}
    >
      <div className="relative" style={{ aspectRatio: boardRatio }}>
        <RopeUntangleBoard
          {...(input ?? inactiveInput)}
          board={board}
          ropes={ropes}
          interactionDisabled={input === undefined}
          clearing={clearing}
          touchScrollLock="ends"
          onClearAnimationComplete={onClearAnimationComplete}
          holeOverlays={
            hint?.type === "press"
              ? new Map([[hint.hole, renderHoleHint(hint.hole)]])
              : undefined
          }
        />
        {hint?.type === "carry" && renderCarryHint(hint.move)}
        {[...(endVerdicts ?? [])].map(renderEndVerdict)}
      </div>
    </div>
  );
}
