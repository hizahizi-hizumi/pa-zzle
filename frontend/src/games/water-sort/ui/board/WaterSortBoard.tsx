import {
  type CSSProperties,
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
import { HELD_TUBE_LIFT_PX } from "@/games/water-sort/ui/board/held-tube";
import { PourAnimationLayer } from "@/games/water-sort/ui/board/pour/PourAnimationLayer";
import { POUR_HEADROOM } from "@/games/water-sort/ui/board/pour/pour-path";
import { usePourAnimations } from "@/games/water-sort/ui/board/pour/use-pour-animations";
import { RackRail } from "@/games/water-sort/ui/board/RackRail";
import { WATER_SORT_REJECTION_DURATION_MS } from "@/games/water-sort/ui/board/rejection-timing";
import {
  getRowsLayout,
  ROW_GAP,
  ROWS_WIDTH,
} from "@/games/water-sort/ui/board/rows-layout";
import { getReagentName } from "@/games/water-sort/ui/board/test-tube/reagent";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import {
  getRimBottomRadius,
  getTubeGeometry,
  STANDARD_TUBE_ASPECT_RATIO,
  TUBE_HEIGHT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { useElementSize } from "@/games/water-sort/ui/board/use-element-size";
import { BottleCue } from "@/games/water-sort/ui/board/WaterSortBoard/BottleCue";
import { ClearFinale } from "@/games/water-sort/ui/board/WaterSortBoard/ClearFinale";
import {
  playRejectionShake,
  prefersReducedMotion,
  type RejectionShakeTiming,
} from "@/lib/motion";

type WaterSortBoardProps = {
  state: WaterSortState;
  sourceBottleIndex: number | null;
  operation: WaterSortOperation | null;
  onSelectBottle: (bottleIndex: number) => void;
  interactionDisabled: boolean;
  onPourAnimationActivityChange?: (active: boolean) => void;
  onClearAnimationComplete?: () => void;
  cues?: readonly WaterSortBottleCue[];
  /** single-row の利用側が注ぐ動きと持ち上げのための上部余白を確保する。 */
  layout?: "rows" | "single-row";
  /** howToPlay の間隔は置き場所が WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY で渡す。 */
  spacing?: "play" | "howToPlay";
  clearFinaleSkippableByTouch?: boolean;
};

/** 横木に掛かる口の縁を支点に、底の側を揺らす。 */
const RATTLE_ORIGIN = "50% 3%";
const rattleKeyframes: Keyframe[] = [
  { transform: "rotate(0deg)", transformOrigin: RATTLE_ORIGIN },
  { transform: "rotate(3.4deg)", transformOrigin: RATTLE_ORIGIN, offset: 0.14 },
  {
    transform: "rotate(-2.8deg)",
    transformOrigin: RATTLE_ORIGIN,
    offset: 0.34,
  },
  { transform: "rotate(2deg)", transformOrigin: RATTLE_ORIGIN, offset: 0.54 },
  {
    transform: "rotate(-1.1deg)",
    transformOrigin: RATTLE_ORIGIN,
    offset: 0.74,
  },
  { transform: "rotate(0deg)", transformOrigin: RATTLE_ORIGIN },
];

const rattleTiming: RejectionShakeTiming = {
  durationMs: WATER_SORT_REJECTION_DURATION_MS,
  easing: "linear",
};

const WITHDRAW_TILT_EASING = "cubic-bezier(.2,0,.4,1)";
const WITHDRAW_SETTLE_EASING = "ease-in-out";

function getWithdrawKeyframes(direction: 1 | -1): Keyframe[] {
  const origin = "50% 8%";
  return [
    { transform: "translateX(0) rotate(0deg)", transformOrigin: origin },
    {
      transform: `translateX(${direction * 4}px) rotate(${direction * 9}deg)`,
      transformOrigin: origin,
      offset: 0.3,
      easing: WITHDRAW_TILT_EASING,
    },
    {
      transform: `translateX(${direction * -1.5}px) rotate(${direction * -3}deg)`,
      transformOrigin: origin,
      offset: 0.62,
      easing: WITHDRAW_SETTLE_EASING,
    },
    { transform: "translateX(0) rotate(0deg)", transformOrigin: origin },
  ];
}

const withdrawTiming: RejectionShakeTiming = {
  durationMs: WATER_SORT_REJECTION_DURATION_MS,
  easing: "linear",
};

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
  onClearAnimationComplete,
  cues = [],
  layout: layoutKind = "rows",
  spacing = "play",
  clearFinaleSkippableByTouch = true,
}: WaterSortBoardProps) {
  const bottleRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tubeRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const boardAreaRef = useRef<HTMLElement | null>(null);
  const rowsAreaRef = useRef<HTMLDivElement | null>(null);
  function setBoardArea(element: HTMLElement | null) {
    boardAreaRef.current = element;
  }
  function setRowsArea(element: HTMLDivElement | null) {
    rowsAreaRef.current = element;
    setBoardArea(element);
  }
  // 演出を終えるときに呼ぶ関数は描き直しで替わってよいので、注ぐ動きと演出には替わらない関数だけを渡す。
  const latestRef = useRef({
    state,
    onClearAnimationComplete,
    sourceBottleIndex,
  });
  useLayoutEffect(() => {
    latestRef.current = { state, onClearAnimationComplete, sourceBottleIndex };
  });
  const [clearFinale, setClearFinale] = useState<ClearFinaleRun | null>(null);
  const startClearFinale = useCallback((operationId: number) => {
    setClearFinale({ operationId, settledState: null });
  }, []);
  const { animations, finishAnimation, interruptForBottleInteraction } =
    usePourAnimations({
      operation,
      bottleRefs,
      onActivityChange: onPourAnimationActivityChange,
      onClearingPourEnd: startClearFinale,
    });
  const completeClearFinale = useCallback(() => {
    const { state: settledState, onClearAnimationComplete: complete } =
      latestRef.current;
    setClearFinale((current) => current && { ...current, settledState });
    complete?.();
  }, []);
  const showsClearFinale =
    clearFinale !== null &&
    (clearFinale.operationId === operation?.id ||
      (operation === null && clearFinale.settledState === state));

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
      interruptForBottleInteraction(bottleIndex);
    }
    onSelectBottle(bottleIndex);
  }

  const animatedBottleIndexes = new Set(
    animations.flatMap((animation) => [
      animation.source.bottleIndex,
      animation.destination.bottleIndex,
    ]),
  );
  const rowsLayout = getRowsLayout(state.length, useElementSize(rowsAreaRef));
  const { columnCount, rowCount, aspectRatio, columnGap } =
    layoutKind === "single-row"
      ? getSingleRowLayout(state.length, spacing)
      : {
          columnCount: rowsLayout.columnCount,
          rowCount: rowsLayout.rowCount,
          aspectRatio: rowsLayout.tubeWidth / TUBE_HEIGHT,
          columnGap: `calc(var(--tube-unit) * ${rowsLayout.columnGap})`,
        };
  const geometry = getTubeGeometry(aspectRatio);
  const bottomRadius = getRimBottomRadius(geometry);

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
      ref={layoutKind === "single-row" ? setBoardArea : undefined}
      className="isolate grid items-end justify-center gap-x-(--tube-gap) border-0 px-0 pb-0"
      style={bottlesStyle}
    >
      {Array.from({ length: rowCount }, (_, row) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: 段の順で決まる。
          key={row}
          className="pointer-events-none relative mx-[calc(var(--tube-gap)/-2)] self-stretch"
          style={{ gridColumn: "1 / -1", gridRow: row + 1 }}
        >
          <RackRail layer="back" />
        </span>
      ))}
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
            className="relative z-0 w-full origin-top cursor-pointer before:absolute before:inset-y-0 before:-inset-x-[calc(var(--tube-gap)/2)] touch-manipulation disabled:cursor-default transition-[translate,z-index] duration-(--duration-normal) ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 aria-pressed:z-10 aria-pressed:-translate-y-(--selected-bottle-lift) motion-reduce:transition-none"
            style={
              {
                ...getCellPosition(bottleIndex, columnCount),
                aspectRatio,
                borderRadius: `0 0 50% 50% / 0 0 ${bottomRadius} ${bottomRadius}`,
                "--selected-bottle-lift": `${HELD_TUBE_LIFT_PX}px`,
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
                stopper={isCompleteWaterSortBottle(bottle) ? "seated" : "none"}
              />
            </span>
            {cue && <BottleCue cue={cue} geometry={geometry} />}
          </button>
        );
      })}
      {state.map((_, bottleIndex) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: 試験管の並び順で決まる。
          key={bottleIndex}
          className="pointer-events-none relative self-stretch"
          style={getCellPosition(bottleIndex, columnCount)}
        >
          <RackRail layer="front" />
        </span>
      ))}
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

      {/* 注ぐ演出と片付ける演出はviewport座標を使うので、サイズを制約するコンテナの外へ置く。 */}
      <PourAnimationLayer animations={animations} onFinish={finishAnimation} />
      {showsClearFinale && (
        <ClearFinale
          state={state}
          geometry={geometry}
          bottleRefs={bottleRefs}
          boardAreaRef={boardAreaRef}
          skippableByTouch={clearFinaleSkippableByTouch}
          onDone={completeClearFinale}
        />
      )}
    </>
  );
}

type ClearFinaleRun = {
  operationId: number;
  settledState: WaterSortState | null;
};

export const WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY =
  "--water-sort-how-to-play-gap";

export const WATER_SORT_SINGLE_ROW_GAP_PX = 8;

type BoardLayout = {
  columnCount: number;
  rowCount: number;
  aspectRatio: number;
  columnGap: string;
};

function getSingleRowLayout(
  bottleCount: number,
  spacing: NonNullable<WaterSortBoardProps["spacing"]>,
): BoardLayout {
  return {
    columnCount: bottleCount,
    rowCount: 1,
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
      duration: WATER_SORT_REJECTION_DURATION_MS,
      easing: REDUCED_MOTION_REJECTION_EASING,
    });
    return;
  }
  const rejected = bottles[rejectedIndex];
  playRejectionShake(rejected, rattleKeyframes, rattleTiming);
  const held = heldIndex === null ? null : bottles[heldIndex];
  if (!held || !rejected || heldIndex === rejectedIndex) {
    return;
  }
  const direction =
    rejected.getBoundingClientRect().left >= held.getBoundingClientRect().left
      ? 1
      : -1;
  playRejectionShake(held, getWithdrawKeyframes(direction), withdrawTiming);
}
