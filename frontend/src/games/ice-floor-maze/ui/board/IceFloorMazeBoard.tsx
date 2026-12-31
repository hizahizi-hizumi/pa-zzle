import { useLayoutEffect, useRef } from "react";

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
  iceFloorMazeDirectionVectors,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import type { IceFloorMazeCellCue } from "@/games/ice-floor-maze/ui/board/cell-cue";
import { IceFloorMazeCellChanges } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeCellChanges";
import { IceFloorMazeTutorialLayer } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeTutorialLayer";
import { animateIceFloorMazeMovedElements } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/moved-element-motion";
import { IceFloorMazeGoalMark } from "@/games/ice-floor-maze/ui/board/IceFloorMazeGoalMark";
import { IceFloorMazePieceMark } from "@/games/ice-floor-maze/ui/board/IceFloorMazePieceMark";
import { IceFloorMazeTerrain } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain";
import { IceFloorMazeTrail } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTrail";
import {
  iceFloorMazeClearedAwayProps,
  playIceFloorMazeClear,
} from "@/games/ice-floor-maze/ui/board/play-ice-floor-maze-clear";
import {
  getIceFloorMazeSlideDurationMs,
  ICE_FLOOR_MAZE_SLIDE_EASING,
} from "@/games/ice-floor-maze/ui/board/slide-timing";
import {
  measureSvgUnitsPerScreenPx,
  playRefusalNudge,
  prefersReducedMotion,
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

/** 塊は動かせばゴールが空くので、塊の下にゴールがあると分かる濃さで、塊の上に透かして描く。 */
const COVERED_GOAL_OPACITY = 0.5;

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
  const trailRef = useRef<SVGGElement>(null);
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

    const movedElements = animateIceFloorMazeMovedElements(
      svgRef.current,
      lastSlide,
      board,
    );
    onSlideAnimationActivityChange(true);
    const stopWaiting = waitForAnimations(animations, () =>
      onSlideAnimationActivityChange(false),
    );
    return () => {
      stopWaiting();
      for (const animation of [...animations, ...movedElements]) {
        animation.cancel();
      }
      onSlideAnimationActivityChange(false);
    };
  }, [board, lastSlide, onSlideAnimationActivityChange]);

  useLayoutEffect(() => {
    if (!blockedInput) {
      return;
    }
    const piecePush = piecePushRef.current;
    playRefusalNudge(piecePush, {
      toward: iceFloorMazeDirectionVectors[blockedInput.direction],
      unitsPerScreenPx: measureSvgUnitsPerScreenPx(piecePush),
    });
  }, [blockedInput]);

  const clearingSlideDistance =
    lastSlide?.isClearingMove === true ? lastSlide.path.length : 0;
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }
    return playIceFloorMazeClear(
      svgRef.current,
      clearingSlideDistance > 0
        ? getIceFloorMazeSlideDurationMs(clearingSlideDistance)
        : 0,
      onClearAnimationComplete,
    );
  }, [clearing, clearingSlideDistance, onClearAnimationComplete]);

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
                  <g {...iceFloorMazeClearedAwayProps}>
                    <IceFloorMazeTrail
                      key={lastSlide.id}
                      ref={trailRef}
                      board={board}
                      direction={lastSlide.direction}
                      from={lastSlide.from}
                      to={lastSlide.to}
                    />
                  </g>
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
          {goalCenter !== null && goal !== null && blocks.includes(goal) ? (
            <g
              data-covered-goal=""
              transform={`translate(${goalCenter.x} ${goalCenter.y})`}
              opacity={COVERED_GOAL_OPACITY}
            >
              <IceFloorMazeGoalMark />
            </g>
          ) : null}
          <g
            data-piece-cell={position}
            transform={`translate(${piece.x} ${piece.y})`}
          >
            <g ref={pieceSlideRef}>
              <g ref={piecePushRef}>
                <IceFloorMazePieceMark />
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
    easing: ICE_FLOOR_MAZE_SLIDE_EASING,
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
