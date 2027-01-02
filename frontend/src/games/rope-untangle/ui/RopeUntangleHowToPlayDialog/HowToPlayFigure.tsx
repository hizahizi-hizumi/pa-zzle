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
import type {
  RopeUntangleEndVerdicts,
  RopeUntangleExampleHint,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/example-state";
import type { RopeUntangleFigureMove } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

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
  hint?: RopeUntangleExampleHint | null;
  endVerdicts?: RopeUntangleEndVerdicts;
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
    // 広い画面では、ゴールの盤面と見比べて同じ物に見える大きさまで広げる。
    width: `min(100cqw - ${EXAMPLE_PADDING_PX * 2}px, clamp(240px, 50cqw, 300px))`,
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
/**
 * 運ぶ手の手がかりで囲む枠の、端と穴から広げる長さ。枠の線は箱より内側に引かれるので、端と空いた穴から離れるまで広げる。
 * 指と矢印は、ロープの無い、端より下の側に置く。盤の座標。
 */
const carryHintMargin = { top: 26, right: 30, bottom: 40, left: 30 };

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
      // 四角い板の角に、手がかりの指を重ねない。
      <span
        key="hint"
        className={cn(
          "absolute",
          board.pinnedHoles.includes(hole) ? "-inset-0.5" : "inset-0",
        )}
      >
        <HowToPlayPressHint
          frame="edge"
          outline="round"
          pointer="outside-corner"
          corner={findHintCorner(getDirection(boardCenter, holePoints[hole]!))}
        />
      </span>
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
        // 運んでいる間は、空いた穴に付く輪を隠さない。
        className="pointer-events-none absolute group-has-[[data-target-hole]]/figure:invisible"
        style={{
          left: toPercent(left, ROPE_UNTANGLE_BOARD_WIDTH),
          top: toPercent(top, ROPE_UNTANGLE_BOARD_HEIGHT),
          width: toPercent(right - left, ROPE_UNTANGLE_BOARD_WIDTH),
          height: toPercent(bottom - top, ROPE_UNTANGLE_BOARD_HEIGHT),
        }}
      >
        <HowToPlayTraceHint direction="right" />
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
        className={cn(
          "pointer-events-none absolute -translate-1/2",
          // 留めてある板を囲む線に、印を重ねない。
          board.pinnedHoles.includes(hole) &&
            "group-has-[[data-blocking-pin]]/figure:invisible",
        )}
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
      className="group/figure shrink-0"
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
