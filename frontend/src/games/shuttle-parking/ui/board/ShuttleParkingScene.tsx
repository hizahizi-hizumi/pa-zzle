import { type ReactNode, useRef } from "react";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type { ShuttleParkingState } from "@/games/shuttle-parking/puzzle/rules";
import { ShuttleParkingBays } from "@/games/shuttle-parking/ui/board/ShuttleParkingBays";
import {
  SHUTTLE_PARKING_ROAD_BAND_CELLS,
  ShuttleParkingLot,
} from "@/games/shuttle-parking/ui/board/ShuttleParkingLot";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";
import { ShuttleParkingTraffic } from "@/games/shuttle-parking/ui/board/ShuttleParkingTraffic";
import { useShuttleParkingClearAnimation } from "@/games/shuttle-parking/ui/board/use-clear-animation";
import { useShuttleParkingExitPlayback } from "@/games/shuttle-parking/ui/board/use-exit-playback";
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
  onClearAnimationComplete?: () => void;
  /** `fill` は残りの高さに、`figure` は置き場所の幅に合わせる。 */
  layout?: "fill" | "figure";
};

function ignoreClearAnimationComplete() {}

/** `ShuttleParkingStuckNotice` の1行が収まる高さ。 */
const LOT_NOTICE_HEIGHT = "2.25rem";

/**
 * 盤面を包む側の下の余白。知らせが盤面の入れ物に収まらない画面では、この余白まで重ねて置く。
 * `play` は `ShuttleParkingPlay` の `main` の `pb-4` に合わせる。
 */
const lotNoticeOverhangs = {
  play: "1rem",
  none: "0rem",
} as const;

/** 知らせを置き場の下端にそろえても、車のマスに重ならない大きさまでにする。 */
function getFilledLotSide(size: number, overhang: string): string {
  const spanCells = size + SHUTTLE_PARKING_ROAD_BAND_CELLS * 2;
  const cellsEndRatio =
    (spanCells - SHUTTLE_PARKING_ROAD_BAND_CELLS) / spanCells;
  return `min(100cqw, 100cqh, (100cqh + ${overhang} - ${LOT_NOTICE_HEIGHT}) / ${cellsEndRatio.toFixed(6)})`;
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
  onClearAnimationComplete = ignoreClearAnimationComplete,
  layout = "fill",
}: ShuttleParkingSceneProps) {
  const lotRef = useRef<HTMLDivElement>(null);
  // 知らせは保存されるので、開き直したときに、前の知らせをもう一度出さない。
  const openedOperationIdRef = useRef(operation?.id ?? null);
  const lotNoticeOverhang = lotNoticeOverhangs[lotNoticeSpace];
  const lotSide = getFilledLotSide(problem.lot.size, lotNoticeOverhang);
  // すぐ次の車を押せるよう駐車場は今の状態で描き、列と待機枠だけを動きの時刻どおりに進める。
  const { frame, motion } = useShuttleParkingExitPlayback(
    operation?.type === "exited"
      ? {
          id: operation.id,
          timeline: operation.timeline,
          startedAt: operation.startedAt,
        }
      : null,
  );
  useShuttleParkingClearAnimation(
    lotRef,
    clearing,
    frame === null,
    onClearAnimationComplete,
  );

  const lot = (
    <div
      ref={lotRef}
      className="relative"
      style={layout === "fill" ? { width: lotSide } : undefined}
    >
      <ShuttleParkingLot
        lot={problem.lot}
        parkedCarIds={state.parkedCarIds}
        operation={operation}
        interactionDisabled={interactionDisabled}
        renderCarOverlay={renderCarOverlay}
        onExitCar={onExitCar}
      />
    </div>
  );
  const notice = frame === null ? lotNotice : null;

  return (
    <div
      data-scene=""
      className={cn(
        "relative isolate flex flex-col gap-1.5",
        layout === "fill" && "min-h-0 flex-1",
      )}
    >
      <ShuttleParkingQueue
        passengers={problem.passengers}
        boardedCount={
          motion?.type === "boarding"
            ? motion.passengerIndex + 1
            : (frame?.boardedCount ?? state.boardedCount)
        }
      />
      <ShuttleParkingBays
        cars={problem.lot.cars}
        bayCount={problem.bayCount}
        waitingCars={frame?.waitingCars ?? state.waitingCars}
        departingCarId={frame?.departingCarId ?? null}
        deadEndNoticeKey={
          operation?.type === "blocked" &&
          operation.reason === "dead-end" &&
          operation.id !== openedOperationIdRef.current
            ? operation.id
            : null
        }
        leadingAction={leadingAction}
      />
      {layout === "fill" ? (
        <div
          className="relative z-1 -mt-1.5 flex min-h-0 flex-1 items-start justify-center"
          style={{ containerType: "size" }}
        >
          {lot}
          {notice ? (
            // 収まれば駐車場のすぐ下（mb-auto）に、収まらなければ置き場の下端にそろえて、駐車場の下端に重ねる（justify-end）。
            <div
              className="pointer-events-none absolute inset-x-0 flex flex-col items-center justify-end"
              style={{
                top: `calc(${lotSide} + 0.5rem)`,
                bottom: `calc(-1 * ${lotNoticeOverhang})`,
              }}
            >
              <div className="mb-auto max-w-full">{notice}</div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="relative z-1 -mt-1.5">{lot}</div>
      )}
      {operation?.type === "exited" && motion ? (
        <ShuttleParkingTraffic
          key={`${operation.id}-${motion.startMs}`}
          lot={problem.lot}
          passengers={problem.passengers}
          side={operation.side}
          motion={motion}
          startedAt={operation.startedAt}
        />
      ) : null}
    </div>
  );
}
