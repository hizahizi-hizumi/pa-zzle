import { useEffect, useLayoutEffect, useRef } from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";

import type {
  IceFloorMazeBlockedInput,
  IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazeBoard as IceFloorMazeBoardState } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import {
  getIceFloorMazeBoardViewBox,
  getIceFloorMazeCellCenter,
  ICE_FLOOR_MAZE_WALL_THICKNESS,
  iceFloorMazeDirectionVectors,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import type { IceFloorMazeCellCue } from "@/games/ice-floor-maze/ui/board/cell-cue";
import { IceFloorMazeCellChanges } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeCellChanges";
import {
  animateIceFloorMazeClear,
  IceFloorMazeClearEffects,
} from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeClearEffects";
import { IceFloorMazeGoalBurst } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeGoalBurst";
import { IceFloorMazeImpactSpray } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeImpactSpray";
import { IceFloorMazeTutorialLayer } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeTutorialLayer";
import { animateIceFloorMazeMovedElements } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/moved-element-motion";
import { IceFloorMazeGoalMark } from "@/games/ice-floor-maze/ui/board/IceFloorMazeGoalMark";
import { IceFloorMazePieceMark } from "@/games/ice-floor-maze/ui/board/IceFloorMazePieceMark";
import { IceFloorMazeTerrain } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain";
import { IceFloorMazeTrail } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTrail";
import {
  getIceFloorMazeSlideDurationMs,
  getIceFloorMazeSlideProgressMs,
} from "@/games/ice-floor-maze/ui/board/slide-timing";
import {
  MOTION_EASING,
  playAnimations,
  playRejectionShake,
  prefersReducedMotion,
  type RejectionShakeTiming,
  waitForAnimations,
} from "@/lib/motion";

type IceFloorMazeBoardProps = {
  board: IceFloorMazeBoardState;
  cells: readonly IceFloorMazeStateCell[];
  blocks: readonly number[];
  goal: number | null;
  position: number;
  lastSlide: IceFloorMazeLastSlide | null;
  blockedInput: IceFloorMazeBlockedInput | null;
  clearing: boolean;
  cue?: IceFloorMazeCellCue | null;
  spotlitCells?: readonly number[];
  onSlideAnimationActivityChange: (active: boolean) => void;
  onClearAnimationComplete: () => void;
};

const BLOCKED_PUSH_CELLS = 0.26;
// 狭い画面の小さいマスでも、動けないことを押し戻しで読み取れるようにする。
const BLOCKED_PUSH_MIN_PX = 8;
const blockedShakeTiming: RejectionShakeTiming = {
  durationMs: 340,
  easing: "ease-out",
};
const blockedPushSteps = [
  { ratio: 1, offset: 0.18 },
  { ratio: -0.3, offset: 0.38 },
  { ratio: 0.5, offset: 0.58 },
  { ratio: -0.12, offset: 0.8 },
] as const;

const BRITTLE_ROCK_HOLD_DEGREES = 8;
const BRITTLE_ROCK_HOLD_PUSH = 0.08;
const brittleRockHoldTiming: RejectionShakeTiming = {
  durationMs: 320,
  easing: "ease-out",
};

const SLIDING_BLOCK_HOLD_PUSH = 0.06;
const slidingBlockHoldTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "ease-out",
};

const IMPACT_DURATION_MS = 160;
const IMPACT_SQUASH = 0.8;
const IMPACT_STRETCH = 1.1;
/** 床に入って止まった瞬間と雪を押し出して止まった瞬間は、柔らかく止まるので、岩の手前より浅くつぶれる。 */
const FLOOR_STOP_SQUASH = 0.92;
const FLOOR_STOP_STRETCH = 1.04;

const GOAL_PASS_DURATION_MS = 280;
const goalPassKeyframes: Keyframe[] = [
  { transform: "scale(1)", opacity: 0.7 },
  { transform: "scale(1.5)", opacity: 0 },
];

const SPIN_DEGREES_PER_CELL = 26;

const GLIDE_STRETCH_PER_CELL = 0.035;
const GLIDE_STRETCH_MAX = 0.16;
const GLIDE_EASING = "linear";

/** 塊は動かせばゴールが空くので、塊の下にゴールがあると分かる濃さで、塊の上に透かして描く。 */
const COVERED_GOAL_OPACITY = 0.5;

const CLEAR_BURST_DURATION_MS = 560;
const CLEAR_POP_DURATION_MS = 360;
const CLEAR_HOLD_MS = 280;
const CLEAR_REDUCED_MOTION_HOLD_MS = 400;

const clearBurstKeyframes: Keyframe[] = [
  { transform: "scale(1)", opacity: 0.9 },
  { transform: "scale(2.2)", opacity: 0 },
];

const clearPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.18)", offset: 0.4 },
  { transform: "scale(1)" },
];

export function IceFloorMazeBoard({
  board,
  cells,
  blocks,
  goal,
  position,
  lastSlide,
  blockedInput,
  clearing,
  cue = null,
  spotlitCells = [],
  onSlideAnimationActivityChange,
  onClearAnimationComplete,
}: IceFloorMazeBoardProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pieceSlideRef = useRef<SVGGElement>(null);
  const piecePushRef = useRef<SVGGElement>(null);
  const pieceImpactRef = useRef<SVGGElement>(null);
  const piecePopRef = useRef<SVGGElement>(null);
  const trailRef = useRef<SVGGElement>(null);
  const goalBurstRef = useRef<SVGCircleElement>(null);
  const clearEffectsRef = useRef<SVGGElement>(null);
  const viewBox = getIceFloorMazeBoardViewBox(board);
  const aspectRatio = viewBox.width / viewBox.height;
  const piece = getIceFloorMazeCellCenter(board, position);
  const goalCenter =
    goal === null ? null : getIceFloorMazeCellCenter(board, goal);
  const isGoalBuried = goal !== null && cells[goal] === "snow-mound";

  // 連続入力では前の滑りの終点が次の始点になるため、前のアニメーションを打ち切れる。
  useLayoutEffect(() => {
    if (!lastSlide || prefersReducedMotion()) {
      return;
    }

    const animations = animateSlide(
      pieceSlideRef.current,
      trailRef.current,
      lastSlide,
      board,
    );
    if (animations.length === 0) {
      return;
    }

    const reactions = [
      ...animateSlideReactions(
        pieceImpactRef.current,
        goalBurstRef.current,
        lastSlide,
        goal,
      ),
      ...animateIceFloorMazeMovedElements(svgRef.current, lastSlide, board),
      ...animateGlideReactions(
        pieceSlideRef.current,
        piecePopRef.current,
        lastSlide,
      ),
    ];
    onSlideAnimationActivityChange(true);
    const stopWaiting = waitForAnimations(animations, () =>
      onSlideAnimationActivityChange(false),
    );
    return () => {
      stopWaiting();
      for (const animation of [...animations, ...reactions]) {
        animation.cancel();
      }
      onSlideAnimationActivityChange(false);
    };
  }, [board, goal, lastSlide, onSlideAnimationActivityChange]);

  // 盤面のマスが変わるのは滑り・待った・盤面を戻すのときで、そのとき成立しなかった入力は消えているので、揺らし直さない。
  useLayoutEffect(() => {
    if (!blockedInput) {
      return;
    }

    const vector = iceFloorMazeDirectionVectors[blockedInput.direction];
    const unitsPerPixel = measureUnitsPerPixel(svgRef.current, viewBox.width);
    const push =
      unitsPerPixel > 0
        ? Math.max(BLOCKED_PUSH_CELLS, BLOCKED_PUSH_MIN_PX * unitsPerPixel)
        : 0;
    playRejectionShake(
      piecePushRef.current,
      [
        { transform: "translate(0px, 0px)" },
        ...blockedPushSteps.map(({ ratio, offset }) => ({
          transform: `translate(${vector.x * push * ratio}px, ${vector.y * push * ratio}px)`,
          offset,
        })),
        { transform: "translate(0px, 0px)" },
      ],
      blockedShakeTiming,
    );

    const { stopper } = blockedInput;
    if (stopper !== null && cells[stopper] === "brittle-rock") {
      playRejectionShake(
        svgRef.current?.querySelector(
          `[data-brittle-rock-cell="${stopper}"] > [data-cell-body]`,
        ),
        createBrittleRockHoldKeyframes(vector),
        brittleRockHoldTiming,
      );
    }
    if (stopper !== null && blocks.includes(stopper)) {
      playRejectionShake(
        svgRef.current?.querySelector(
          `[data-sliding-block-cell="${stopper}"] [data-block-shift]`,
        ),
        createSlidingBlockHoldKeyframes(vector),
        slidingBlockHoldTiming,
      );
    }
  }, [blockedInput, blocks, cells, viewBox.width]);

  const clearingSlideDistance =
    lastSlide?.isClearingMove === true ? lastSlide.path.length : 0;
  useEffect(() => {
    if (!clearing) {
      return;
    }

    const delay =
      clearingSlideDistance > 0
        ? getIceFloorMazeSlideDurationMs(clearingSlideDistance)
        : 0;
    return playAnimations({
      animate: () =>
        [
          goalBurstRef.current?.animate?.(clearBurstKeyframes, {
            duration: CLEAR_BURST_DURATION_MS,
            delay,
            easing: MOTION_EASING.celebrate,
          }),
          piecePopRef.current?.animate?.(clearPopKeyframes, {
            duration: CLEAR_POP_DURATION_MS,
            delay,
            easing: MOTION_EASING.celebrate,
          }),
          ...animateIceFloorMazeClear(clearEffectsRef.current, delay, board),
        ].filter((animation) => animation !== undefined),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [board, clearing, clearingSlideDistance, onClearAnimationComplete]);

  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <div
        {...(spotlitCells.length > 0 && {
          [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
        })}
        className="relative max-h-full max-w-full"
        style={{
          aspectRatio,
          // PC の広い画面でも盤面を読みやすい大きさに留める。
          width: `min(100cqw, min(100cqh, 44rem) * ${aspectRatio})`,
          // チュートリアルの覆いは角丸を短い辺に対する割合で読むので、外壁の角の丸みをその割合で渡す。
          borderRadius: `${(ICE_FLOOR_MAZE_WALL_THICKNESS / Math.min(viewBox.width, viewBox.height)) * 100}%`,
        }}
      >
        <svg
          ref={svgRef}
          role="img"
          aria-label="盤面"
          viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
          className="block size-full overflow-visible"
        >
          <IceFloorMazeTerrain
            board={board}
            state={{ cells, blocks }}
            beneathCellFaces={
              <>
                {lastSlide ? (
                  <IceFloorMazeTrail
                    key={lastSlide.id}
                    ref={trailRef}
                    board={board}
                    direction={lastSlide.direction}
                    from={lastSlide.from}
                    to={lastSlide.to}
                  />
                ) : null}
                {goalCenter === null || isGoalBuried ? null : (
                  <g transform={`translate(${goalCenter.x} ${goalCenter.y})`}>
                    <IceFloorMazeGoalMark />
                  </g>
                )}
              </>
            }
          />
          {lastSlide ? (
            <IceFloorMazeCellChanges
              key={`cell-changes-${lastSlide.id}`}
              board={board}
              slide={lastSlide}
            />
          ) : null}
          {lastSlide ? (
            <IceFloorMazeImpactSpray
              key={`impact-spray-${lastSlide.id}`}
              board={board}
              slide={lastSlide}
            />
          ) : null}
          {goalCenter === null || goal === null ? null : (
            <>
              {blocks.includes(goal) ? (
                <g
                  data-covered-goal=""
                  transform={`translate(${goalCenter.x} ${goalCenter.y})`}
                  opacity={COVERED_GOAL_OPACITY}
                >
                  <IceFloorMazeGoalMark />
                </g>
              ) : null}
              {/* 輪が周りの地形に隠れないよう、ゴールの印とは別の上の層に描く。 */}
              <g transform={`translate(${goalCenter.x} ${goalCenter.y})`}>
                <IceFloorMazeGoalBurst ref={goalBurstRef} />
              </g>
              <IceFloorMazeClearEffects
                ref={clearEffectsRef}
                board={board}
                goal={goal}
              />
            </>
          )}
          <g
            data-piece-cell={position}
            transform={`translate(${piece.x} ${piece.y})`}
          >
            <g ref={pieceSlideRef}>
              <g ref={piecePushRef}>
                <g
                  ref={pieceImpactRef}
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                >
                  <g
                    ref={piecePopRef}
                    style={{
                      transformBox: "fill-box",
                      transformOrigin: "center",
                    }}
                  >
                    <IceFloorMazePieceMark />
                  </g>
                </g>
              </g>
            </g>
          </g>
        </svg>
        {cue !== null || spotlitCells.length > 0 ? (
          <IceFloorMazeTutorialLayer
            board={board}
            cue={cue}
            spotlitCells={spotlitCells}
          />
        ) : null}
      </div>
    </div>
  );
}

/** 駒は終点に描画済みなので、始点との差を適用してから0に戻す。SVG 要素の CSS px は盤面座標の単位になる。 */
function animateSlide(
  piece: SVGGElement | null,
  trail: SVGGElement | null,
  slide: IceFloorMazeLastSlide,
  board: IceFloorMazeBoardState,
): Animation[] {
  const from = getIceFloorMazeCellCenter(board, slide.from);
  const to = getIceFloorMazeCellCenter(board, slide.to);
  const timing: KeyframeAnimationOptions = {
    duration: getIceFloorMazeSlideDurationMs(slide.path.length),
    easing: GLIDE_EASING,
  };
  const scaleAxis = from.y === to.y ? "scaleX" : "scaleY";

  return [
    piece?.animate?.(
      [
        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
        { transform: "translate(0px, 0px)" },
      ],
      timing,
    ),
    trail?.animate?.(
      [{ transform: `${scaleAxis}(0)` }, { transform: `${scaleAxis}(1)` }],
      timing,
    ),
  ].filter((animation) => animation !== undefined);
}

function animateSlideReactions(
  piece: SVGGElement | null,
  goalBurst: SVGCircleElement | null,
  slide: IceFloorMazeLastSlide,
  goal: number | null,
): Animation[] {
  const distance = slide.path.length;
  const horizontal = slide.direction === "left" || slide.direction === "right";
  const stoppedSoftly = slide.stoppedOnFloor || slide.pushedSnow !== null;
  const [squashRatio, stretchRatio] = stoppedSoftly
    ? [FLOOR_STOP_SQUASH, FLOOR_STOP_STRETCH]
    : [IMPACT_SQUASH, IMPACT_STRETCH];
  const squash = horizontal
    ? `scale(${squashRatio}, ${stretchRatio})`
    : `scale(${stretchRatio}, ${squashRatio})`;

  return [
    // 完成演出の駒の拡大と競合させない。
    slide.isClearingMove
      ? undefined
      : piece?.animate?.(
          [
            { transform: "scale(1, 1)" },
            { transform: squash, offset: 0.35 },
            { transform: "scale(1, 1)" },
          ],
          {
            duration: IMPACT_DURATION_MS,
            delay: getIceFloorMazeSlideDurationMs(distance),
            easing: MOTION_EASING.standard,
          },
        ),
    slide.passedGoal && goal !== null
      ? goalBurst?.animate?.(goalPassKeyframes, {
          duration: GOAL_PASS_DURATION_MS,
          delay: getIceFloorMazeSlideProgressMs(
            distance,
            slide.path.indexOf(goal) + 1,
          ),
          easing: MOTION_EASING.exit,
        })
      : undefined,
  ].filter((animation) => animation !== undefined);
}

function animateGlideReactions(
  piece: SVGGElement | null,
  pieceBody: SVGGElement | null,
  slide: IceFloorMazeLastSlide,
): Animation[] {
  const distance = slide.path.length;
  const durationMs = getIceFloorMazeSlideDurationMs(distance);
  const vector = iceFloorMazeDirectionVectors[slide.direction];
  const turn = (vector.x + vector.y) * distance * SPIN_DEGREES_PER_CELL;
  const horizontal = vector.y === 0;

  const spinner = piece?.querySelector("[data-piece-spin]");
  if (!spinner) {
    return [];
  }
  const timing = { duration: durationMs, easing: GLIDE_EASING };

  return [
    spinner.animate?.(
      [{ transform: `rotate(${-turn}deg)` }, { transform: "rotate(0deg)" }],
      timing,
    ),
    pieceBody?.animate?.(
      createGlideStretchKeyframes(horizontal, distance),
      timing,
    ),
  ].filter((animation) => animation !== undefined);
}

/** 短い滑りでも勢いよく出たと読めるよう、滑り出しですぐに伸ばす。 */
function createGlideStretchKeyframes(
  horizontal: boolean,
  distance: number,
): Keyframe[] {
  const stretch = Math.min(
    GLIDE_STRETCH_MAX,
    GLIDE_STRETCH_PER_CELL * distance,
  );
  const along = 1 + stretch;
  const across = 1 - stretch * 0.6;
  const stretched = horizontal
    ? `scale(${along}, ${across})`
    : `scale(${across}, ${along})`;
  return [
    { transform: "scale(1, 1)" },
    { transform: stretched, offset: 0.2 },
    { transform: stretched, offset: 0.85 },
    { transform: "scale(1, 1)" },
  ];
}

function createBrittleRockHoldKeyframes(vector: {
  x: number;
  y: number;
}): Keyframe[] {
  const tilt = (vector.x === 0 ? 1 : vector.x) * BRITTLE_ROCK_HOLD_DEGREES;
  const pushX = vector.x * BRITTLE_ROCK_HOLD_PUSH;
  const pushY = vector.y * BRITTLE_ROCK_HOLD_PUSH;
  return [
    { transform: "translate(0px, 0px) rotate(0deg)" },
    // 駒の押し戻しが岩に届くまで静止させる。
    { transform: "translate(0px, 0px) rotate(0deg)", offset: 0.15 },
    {
      transform: `translate(${pushX}px, ${pushY}px) rotate(${tilt}deg)`,
      offset: 0.35,
    },
    {
      transform: `translate(0px, 0px) rotate(${-tilt * 0.6}deg)`,
      offset: 0.6,
    },
    { transform: `translate(0px, 0px) rotate(${tilt * 0.3}deg)`, offset: 0.8 },
    { transform: "translate(0px, 0px) rotate(0deg)" },
  ];
}

function createSlidingBlockHoldKeyframes(vector: {
  x: number;
  y: number;
}): Keyframe[] {
  const pushX = vector.x * SLIDING_BLOCK_HOLD_PUSH;
  const pushY = vector.y * SLIDING_BLOCK_HOLD_PUSH;
  return [
    { transform: "translate(0px, 0px)" },
    // 駒の押し戻しが塊に届くまで静止させる。
    { transform: "translate(0px, 0px)", offset: 0.15 },
    { transform: `translate(${pushX}px, ${pushY}px)`, offset: 0.35 },
    {
      transform: `translate(${-pushX * 0.3}px, ${-pushY * 0.3}px)`,
      offset: 0.65,
    },
    { transform: "translate(0px, 0px)" },
  ];
}

function measureUnitsPerPixel(
  svg: SVGSVGElement | null,
  viewBoxWidth: number,
): number {
  const width = svg?.getBoundingClientRect().width ?? 0;
  return width > 0 ? viewBoxWidth / width : 0;
}

export const _private = { createBrittleRockHoldKeyframes };
