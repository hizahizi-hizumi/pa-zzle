import { type CSSProperties, type ReactNode, useRef } from "react";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingState } from "@/games/shuttle-parking/puzzle/rules";
import { QUEUE_HEIGHT_RATIO } from "@/games/shuttle-parking/ui/board/queue-layout";
import { ShuttleParkingBays } from "@/games/shuttle-parking/ui/board/ShuttleParkingBays";
import { ShuttleParkingLot } from "@/games/shuttle-parking/ui/board/ShuttleParkingLot";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";
import { ShuttleParkingTraffic } from "@/games/shuttle-parking/ui/board/ShuttleParkingTraffic";
import {
  type ShuttleParkingLotPoint,
  useShuttleParkingClearAnimation,
} from "@/games/shuttle-parking/ui/board/use-clear-animation";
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

function getLastCarPoint(
  { lot }: ShuttleParkingProblem,
  operation: ShuttleParkingOperation | null,
): ShuttleParkingLotPoint | null {
  const car =
    operation?.type === "exited" ? lot.cars[operation.carId] : undefined;
  if (!car) {
    return null;
  }
  const horizontal = car.orientation === "horizontal";
  return {
    x: (car.column + (horizontal ? car.capacity : 1) / 2) / lot.size,
    y: (car.row + (horizontal ? 1 : car.capacity) / 2) / lot.size,
  };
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
  const lotRef = useRef<HTMLDivElement>(null);
  // 知らせは保存されるので、開き直したときに、前の知らせをもう一度出さない。
  const openedOperationIdRef = useRef(operation?.id ?? null);
  // すぐ次の車を押せるよう駐車場は今の状態で描き、列と待機枠だけを動きの時刻どおりに進める。
  const { frame, departure, motions } =
    useShuttleParkingExitPlayback(operation);
  const boardingMotion = motions.find(
    ({ motion }) => motion.type === "boarding",
  )?.motion;
  useShuttleParkingClearAnimation(
    lotRef,
    clearing,
    frame === null,
    getLastCarPoint(problem, operation),
    onClearAnimationComplete,
  );

  const playScene = getPlaySceneAttributes(shuttleParkingGroundDesign);
  const notice = layout === "fill" && frame === null ? lotNotice : null;

  const lot = (
    <div ref={lotRef} className="relative z-1">
      <ShuttleParkingLot
        lot={problem.lot}
        passengers={problem.passengers}
        parkedCarIds={state.parkedCarIds}
        operation={operation}
        interactionDisabled={interactionDisabled}
        cleared={cleared}
        renderCarOverlay={renderCarOverlay}
        onExitCar={onExitCar}
      />
    </div>
  );

  const bays = (
    <ShuttleParkingBays
      cars={problem.lot.cars}
      bayCount={problem.bayCount}
      waitingCars={frame?.waitingCars ?? state.waitingCars}
      departure={departure}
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
      data-scene=""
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
        boardedCount={
          boardingMotion?.type === "boarding"
            ? boardingMotion.passengerIndex + 1
            : (frame?.boardedCount ?? state.boardedCount)
        }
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
      {motions.map(({ key, ...playing }) => (
        <ShuttleParkingTraffic
          key={key}
          lot={problem.lot}
          passengers={problem.passengers}
          {...playing}
        />
      ))}
    </div>
  );

  return layout === "fill" ? (
    <div className="flex min-h-0 flex-1 justify-center [container-type:size]">
      {scene}
    </div>
  ) : (
    scene
  );
}
