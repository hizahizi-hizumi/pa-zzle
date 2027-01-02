import {
  type CSSProperties,
  type Ref,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  isCompleteWaterSortBottle,
  type WaterSortState,
} from "@/games/water-sort/puzzle/state";
import type { WaterSortBottleCue } from "@/games/water-sort/ui/board/bottle-cue";
import {
  HELD_TUBE_LIFT_MS,
  HELD_TUBE_LIFT_PX,
} from "@/games/water-sort/ui/board/held-tube";
import { PourAnimationLayer } from "@/games/water-sort/ui/board/pour/PourAnimationLayer";
import { getAnimatedBottleIndexes } from "@/games/water-sort/ui/board/pour/pour-animation";
import { POUR_HEADROOM } from "@/games/water-sort/ui/board/pour/pour-path";
import { usePourAnimations } from "@/games/water-sort/ui/board/pour/use-pour-animations";
import {
  getRowsLayout,
  ROW_GAP,
  ROWS_WIDTH,
} from "@/games/water-sort/ui/board/rows-layout";
import { getReagentName } from "@/games/water-sort/ui/board/test-tube/reagent";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import {
  getTubeBoxBottomRadius,
  getTubeGeometry,
  STANDARD_TUBE_ASPECT_RATIO,
  TUBE_HEIGHT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { useElementSize } from "@/games/water-sort/ui/board/use-element-size";
import { BottleCue } from "@/games/water-sort/ui/board/WaterSortBoard/BottleCue";
import { ClearFinale } from "@/games/water-sort/ui/board/WaterSortBoard/ClearFinale";
import { playRefusalNudge, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type WaterSortBoardProps = {
  state: WaterSortState;
  sourceBottleIndex: number | null;
  operation: WaterSortOperation | null;
  onSelectBottle: (bottleIndex: number) => void;
  interactionDisabled: boolean;
  onPourAnimationActivityChange?: (active: boolean) => void;
  /** 完成の演出を見せ終えたか、飛ばした後。 */
  cleared?: boolean;
  onClearAnimationComplete?: () => void;
  /** 盤の外の操作。完成したら、空の試験管と一緒に消す。 */
  controlsRef?: RefObject<HTMLElement | null>;
  clearFinaleSkippableByTouch?: boolean;
  cues?: readonly WaterSortBottleCue[];
  /** single-row の利用側が注ぐ動きと持ち上げのための上部余白を確保する。 */
  layout?: "rows" | "single-row";
  /** howToPlay の間隔は置き場所が WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY で渡す。 */
  spacing?: "play" | "howToPlay";
  /** 並んだ試験管の、左右の端までの要素。 */
  bottlesRef?: Ref<HTMLFieldSetElement>;
};

const REDUCED_MOTION_REJECTION_MS = 420;
const REDUCED_MOTION_REJECTION_EASING = "ease-out";
const reducedMotionRejectionKeyframes: Keyframe[] = [
  { filter: "brightness(1)" },
  { filter: "brightness(0.55)", offset: 0.25 },
  { filter: "brightness(1)" },
];

export function WaterSortBoard({
  state,
  sourceBottleIndex,
  operation,
  onSelectBottle,
  interactionDisabled,
  onPourAnimationActivityChange,
  cleared = false,
  onClearAnimationComplete,
  controlsRef,
  clearFinaleSkippableByTouch = true,
  cues = [],
  layout: layoutKind = "rows",
  spacing = "play",
  bottlesRef,
}: WaterSortBoardProps) {
  const bottleRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tubeRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const rowsAreaRef = useRef<HTMLDivElement | null>(null);
  const boardAreaRef = useRef<HTMLElement | null>(null);
  function setRowsArea(element: HTMLDivElement | null) {
    rowsAreaRef.current = element;
    boardAreaRef.current = element;
  }
  function setBoardArea(element: HTMLElement | null) {
    boardAreaRef.current = element;
  }
  // 演出を終えるときに呼ぶ関数は描き直しで替わってよいので、注ぐ動きと演出には替わらない関数だけを渡す。
  const latestRef = useRef({ onClearAnimationComplete, sourceBottleIndex });
  useLayoutEffect(() => {
    latestRef.current = { onClearAnimationComplete, sourceBottleIndex };
  });
  const [clearFinaleOperationId, setClearFinaleOperationId] = useState<
    number | null
  >(null);
  const {
    animations,
    clocks,
    getLiftY,
    finishAnimation,
    hurryForBottleInteraction,
  } = usePourAnimations({
    operation: cleared ? null : operation,
    bottleRefs,
    onActivityChange: onPourAnimationActivityChange,
    onClearingPourEnd: setClearFinaleOperationId,
  });
  const completeClearFinale = useCallback(() => {
    latestRef.current.onClearAnimationComplete?.();
  }, []);
  const showsClearFinale =
    !cleared &&
    clearFinaleOperationId !== null &&
    clearFinaleOperationId === operation?.id;

  useLayoutEffect(() => {
    if (operation?.type !== "invalid") {
      return;
    }
    playRejection(
      bottleRefs.current,
      tubeRefs.current,
      operation.bottleIndex,
      latestRef.current.sourceBottleIndex,
    );
  }, [operation]);

  function selectBottle(bottleIndex: number) {
    if (interactionDisabled) {
      return;
    }
    if (sourceBottleIndex === null) {
      hurryForBottleInteraction(bottleIndex);
    }
    onSelectBottle(bottleIndex);
  }

  const animatedBottleIndexes = getAnimatedBottleIndexes(animations);
  const rowsLayout = getRowsLayout(state.length, useElementSize(rowsAreaRef));
  const { columnCount, aspectRatio, columnGap } =
    layoutKind === "single-row"
      ? getSingleRowLayout(state.length, spacing)
      : {
          columnCount: rowsLayout.columnCount,
          aspectRatio: rowsLayout.tubeWidth / TUBE_HEIGHT,
          columnGap: `calc(var(--tube-unit) * ${rowsLayout.columnGap})`,
        };
  const geometry = getTubeGeometry(aspectRatio);
  const bottomRadius = getTubeBoxBottomRadius(geometry);

  const { rowsHeight, pourHeadroom } = rowsLayout;
  const bottlesStyle: CSSProperties & Record<`--${string}`, string | number> =
    layoutKind === "single-row"
      ? {
          width: "100%",
          // 端の試験管だけ高さが1px違って見えないよう、どの列も同じ幅に決める。
          gridTemplateColumns: `repeat(${columnCount}, calc((100% - ${columnGap} * ${columnCount - 1}) / ${columnCount}))`,
          "--tube-gap": columnGap,
        }
      : {
          // 幅 345 までの盤面では、注ぐ試験管が見出しの下の空きに収まる。それより大きくした分だけ、盤面の上に余白を取る。
          "--tube-unit": `min(100cqw / ${ROWS_WIDTH}, 100cqh / ${rowsHeight}, (100cqh + ${POUR_HEADROOM}px) / ${rowsHeight + pourHeadroom})`,
          paddingTop: `max(0px, var(--tube-unit) * ${rowsHeight + pourHeadroom * 2} - 100cqh - ${POUR_HEADROOM * 2}px)`,
          gridTemplateColumns: `repeat(${columnCount}, calc(var(--tube-unit) * ${geometry.width}))`,
          rowGap: `calc(var(--tube-unit) * ${ROW_GAP})`,
          "--tube-gap": columnGap,
        };

  const bottles = (
    <fieldset
      ref={layoutKind === "single-row" ? setBoardArea : bottlesRef}
      className="isolate grid items-end justify-center gap-x-(--tube-gap) border-0 px-0 pb-0"
      style={bottlesStyle}
    >
      {state.map((bottle, bottleIndex) => {
        const bottleLabel = `試験管 ${bottleIndex + 1}`;
        const contents =
          bottle.length === 0
            ? "空"
            : bottle.map((colorIndex) => getReagentName(colorIndex)).join("、");
        const isSource = bottleIndex === sourceBottleIndex;
        const isAnimated = animatedBottleIndexes.has(bottleIndex);
        const cue = cues.find((item) => item.bottleIndex === bottleIndex);

        return (
          <button
            key={bottleLabel}
            ref={(element) => {
              bottleRefs.current[bottleIndex] = element;
            }}
            type="button"
            aria-label={`${bottleLabel}: ${contents}`}
            aria-pressed={isSource}
            onClick={() => selectBottle(bottleIndex)}
            // 見える試験管より広く、隣との間の半分までを押せるようにする。
            className={cn(
              "relative z-0 w-full cursor-pointer before:absolute before:inset-y-0 before:-inset-x-[calc(var(--tube-gap)/2)] touch-manipulation disabled:cursor-default transition-[translate,z-index] ease-[cubic-bezier(0.4,0,0.25,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 aria-pressed:z-10 aria-pressed:-translate-y-(--selected-bottle-lift) motion-reduce:transition-none",
              cleared && bottle.length === 0 && "opacity-0",
            )}
            style={
              {
                ...getCellPosition(bottleIndex, columnCount),
                aspectRatio,
                borderRadius: `0 0 50% 50% / 0 0 ${bottomRadius} ${bottomRadius}`,
                "--selected-bottle-lift": `${HELD_TUBE_LIFT_PX}px`,
                transitionDuration: `${HELD_TUBE_LIFT_MS}ms`,
              } as CSSProperties
            }
            disabled={interactionDisabled}
          >
            <span
              className={`absolute inset-0 ${isAnimated ? "invisible" : ""}`}
            >
              <TestTube
                ref={(element) => {
                  tubeRefs.current[bottleIndex] = element;
                }}
                contents={bottle}
                geometry={geometry}
                held={isSource}
                stoppered={isCompleteWaterSortBottle(bottle)}
              />
            </span>
            {cue && <BottleCue cue={cue} geometry={geometry} />}
          </button>
        );
      })}
    </fieldset>
  );

  return (
    <>
      {/* 1段に並べるときは、大きさを置く側が決めるので、高さに収める入れ物に入れない。 */}
      {layoutKind === "single-row" ? (
        bottles
      ) : (
        <div
          ref={setRowsArea}
          className="relative flex size-full items-center justify-center [container-type:size]"
        >
          {bottles}
        </div>
      )}

      {/* 注ぐ演出はviewport座標を使うので、サイズを制約するコンテナの外へ置く。 */}
      <PourAnimationLayer
        animations={animations}
        clocks={clocks}
        getLiftY={getLiftY}
        onFinish={finishAnimation}
      />
      {showsClearFinale && (
        <ClearFinale
          state={state}
          bottleRefs={bottleRefs}
          controlsRef={controlsRef}
          boardAreaRef={boardAreaRef}
          skippableByTouch={clearFinaleSkippableByTouch}
          onDone={completeClearFinale}
        />
      )}
    </>
  );
}

export const WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY =
  "--water-sort-how-to-play-gap";

export const WATER_SORT_SINGLE_ROW_GAP_PX = 8;

type BoardLayout = {
  columnCount: number;
  aspectRatio: number;
  columnGap: string;
};

function getSingleRowLayout(
  bottleCount: number,
  spacing: NonNullable<WaterSortBoardProps["spacing"]>,
): BoardLayout {
  return {
    columnCount: bottleCount,
    aspectRatio: STANDARD_TUBE_ASPECT_RATIO,
    columnGap:
      spacing === "howToPlay"
        ? `var(${WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY})`
        : `${WATER_SORT_SINGLE_ROW_GAP_PX}px`,
  };
}

function getCellPosition(
  bottleIndex: number,
  columnCount: number,
): CSSProperties {
  return {
    gridColumn: (bottleIndex % columnCount) + 1,
    gridRow: Math.floor(bottleIndex / columnCount) + 1,
  };
}

function playRejection(
  bottles: readonly (HTMLElement | null)[],
  tubes: readonly (HTMLElement | null)[],
  rejectedIndex: number,
  heldIndex: number | null,
) {
  if (prefersReducedMotion()) {
    tubes[rejectedIndex]?.animate?.(reducedMotionRejectionKeyframes, {
      duration: REDUCED_MOTION_REJECTION_MS,
      easing: REDUCED_MOTION_REJECTION_EASING,
    });
    return;
  }
  const rejected = bottles[rejectedIndex];
  const held = heldIndex === null ? null : bottles[heldIndex];
  const pushedLeft =
    held &&
    rejected &&
    rejected.getBoundingClientRect().left < held.getBoundingClientRect().left;
  playRefusalNudge(rejected, { toward: { x: pushedLeft ? -1 : 1, y: 0 } });
}
