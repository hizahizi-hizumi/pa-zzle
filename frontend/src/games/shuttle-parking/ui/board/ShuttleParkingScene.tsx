import { type CSSProperties, type ReactNode, useRef } from "react";
import {
  animateClearParts,
  BoardClearAnimation,
} from "@/components/BoardClearAnimation";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { animateClearChange } from "@/games/play-motion";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingState } from "@/games/shuttle-parking/puzzle/rules";
import { QUEUE_HEIGHT_RATIO } from "@/games/shuttle-parking/ui/board/queue-layout";
import { ShuttleParkingBays } from "@/games/shuttle-parking/ui/board/ShuttleParkingBays";
import { ShuttleParkingLot } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";
import { useShuttleParkingExitPlayback } from "@/games/shuttle-parking/ui/board/use-exit-playback";
import { shuttleParkingGroundDesign } from "@/games/shuttle-parking/ui/shuttle-parking-ground-design";
import { cn } from "@/lib/utils";

type ShuttleParkingSceneProps = {
  problem: ShuttleParkingProblem;
  state: ShuttleParkingState;
  operation: ShuttleParkingOperation | null;
  interactionDisabled: boolean;
  onExitCar: (carId: ShuttleParkingCarId) => void;
  leadingAction?: ReactNode;
  lotNotice?: ReactNode;
  lotNoticeSpace?: keyof typeof lotNoticeOverhangs;
  renderCarOverlay?: (carId: ShuttleParkingCarId) => ReactNode;
  clearing?: boolean;
  /** クリアの演出を見せ終えた後。 */
  cleared?: boolean;
  onClearAnimationComplete?: () => void;
  /**
   * `fill` は、列・待機枠・駐車場を同じ幅で残りの高さに合わせる。`figure` は置き場所の幅に合わせる。
   * `tutorial` は、低い置き場所で人が小さくならないよう、列だけを幅いっぱいにし、待機枠と駐車場を残りの高さに合わせる。
   */
  layout?: "fill" | "tutorial" | "figure";
};

function ignoreClearAnimationComplete() {}

function animateShuttleParkingClear(container: HTMLElement): Animation[] {
  return [
    ...animateClearParts(container),
    ...animateClearChange(
      container.querySelector("[data-clear-wall]"),
      { borderColor: "var(--play-line-color)" },
      { borderColor: "transparent" },
    ),
  ];
}

/** `ShuttleParkingStuckNotice` の1行と、駐車場との間。 */
const LOT_NOTICE_SPACE = "2.5rem";
/** 待機枠の段。 */
const BAYS_HEIGHT = "3rem";
/** 待機枠の段と、その上下の間。 */
const BAYS_SPACE = "4.25rem";

/**
 * 盤面を包む側の下の余白。知らせが盤面の入れ物に収まらない画面では、この余白まで重ねて置く。
 * `play` は `ShuttleParkingPlay` の `main` の `pb-5.75` に合わせる。
 */
const lotNoticeOverhangs = {
  play: "1.4375rem",
  none: "0rem",
} as const;

/** 列・待機枠・駐車場を同じ幅にそろえて、知らせまでが高さに収まるいちばん大きい幅。 */
function getFilledSceneStyle(overhang: string): CSSProperties {
  const widthPerHeight = (1 + QUEUE_HEIGHT_RATIO).toFixed(4);
  const width = `min(100cqw, (100cqh + ${overhang} - ${LOT_NOTICE_SPACE} - ${BAYS_SPACE}) / ${widthPerHeight})`;
  const reservedBelow = `(${LOT_NOTICE_SPACE} - ${overhang})`;
  return {
    width,
    paddingBottom: `calc(${reservedBelow})`,
    "--scene-content-height": `(${width} * ${widthPerHeight} + ${BAYS_HEIGHT} + ${reservedBelow})`,
  } as CSSProperties;
}

export function ShuttleParkingScene({
  problem,
  state,
  operation,
  interactionDisabled,
  onExitCar,
  leadingAction,
  lotNotice,
  lotNoticeSpace = "none",
  renderCarOverlay,
  clearing = false,
  cleared = false,
  onClearAnimationComplete = ignoreClearAnimationComplete,
  layout = "fill",
}: ShuttleParkingSceneProps) {
  // 知らせは保存されるので、開き直したときに、前の知らせをもう一度出さない。
  const openedOperationIdRef = useRef(operation?.id ?? null);
  // すぐ次の車を押せるよう駐車場は今の状態で描き、列と待機枠だけを時刻どおりに替える。
  const playbackFrame = useShuttleParkingExitPlayback(
    operation,
    problem.bayCount,
  );
  const frame = cleared ? null : playbackFrame;
  const showsClearChange = clearing && frame === null;

  const exitedCarId =
    operation?.type === "exited" &&
    operation.id !== openedOperationIdRef.current
      ? operation.carId
      : null;

  const playScene = getPlaySceneAttributes(shuttleParkingGroundDesign);
  const notice = layout === "fill" && frame === null ? lotNotice : null;

  const lot = (
    <div className="relative z-1">
      <ShuttleParkingLot
        lot={problem.lot}
        passengers={problem.passengers}
        parkedCarIds={state.parkedCarIds}
        operation={operation}
        vacatedCarId={exitedCarId}
        interactionDisabled={interactionDisabled}
        renderCarOverlay={renderCarOverlay}
        onExitCar={onExitCar}
      />
    </div>
  );

  const bays = (
    <ShuttleParkingBays
      cars={problem.lot.cars}
      bayCount={problem.bayCount}
      waitingCars={(frame ?? state).waitingCars}
      arrivedCarId={exitedCarId}
      deadEndNotice={
        operation?.type === "blocked" &&
        operation.reason === "dead-end" &&
        operation.id !== openedOperationIdRef.current
          ? { key: operation.id, bayIndex: state.waitingCars.length }
          : null
      }
      leadingAction={leadingAction}
    />
  );

  const scene = (
    <div
      {...(layout === "figure" && playScene)}
      className={cn(
        "relative isolate flex flex-col",
        layout === "fill"
          ? // 乗客の列・待機枠・駐車場の間を、高さが余るほど同じだけ広げる。
            "h-full justify-center gap-[clamp(0.625rem,(100cqh-var(--scene-content-height))/3,1.5rem)]"
          : "gap-2.5",
        layout === "figure" && "p-4.5",
        layout === "tutorial" && "min-h-0 flex-1 py-2",
      )}
      style={
        layout === "fill"
          ? getFilledSceneStyle(lotNoticeOverhangs[lotNoticeSpace])
          : layout === "figure"
            ? playScene.style
            : undefined
      }
    >
      <ShuttleParkingQueue
        passengers={problem.passengers}
        boardedCount={(frame ?? state).boardedCount}
        layout={layout}
      />
      {layout === "tutorial" ? (
        <div className="relative z-1 flex min-h-0 flex-1 justify-center [container-type:size]">
          <div
            className="flex flex-col gap-2.5"
            style={{
              width: `min(100cqw, 100cqh - ${BAYS_HEIGHT} - 0.625rem)`,
            }}
          >
            {bays}
            {lot}
          </div>
        </div>
      ) : (
        <>
          {bays}
          <div className="relative">
            {lot}
            {notice ? (
              <div className="pointer-events-none absolute inset-x-0 top-full mt-2">
                {notice}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );

  return (
    <BoardClearAnimation
      active={showsClearChange}
      cleared={showsClearChange || cleared}
      animate={animateShuttleParkingClear}
      onComplete={onClearAnimationComplete}
    >
      {layout === "fill" ? (
        <div className="flex min-h-0 flex-1 justify-center [container-type:size]">
          {scene}
        </div>
      ) : (
        scene
      )}
    </BoardClearAnimation>
  );
}
