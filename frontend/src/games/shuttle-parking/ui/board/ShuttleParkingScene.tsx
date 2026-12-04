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
import { useShuttleParkingClearAnimation } from "@/games/shuttle-parking/ui/board/use-clear-animation";
import { useShuttleParkingExitPlayback } from "@/games/shuttle-parking/ui/board/use-exit-playback";
import { cn } from "@/lib/utils";

type ShuttleParkingSceneProps = {
  problem: ShuttleParkingProblem;
  state: ShuttleParkingState;
  operation: ShuttleParkingOperation | null;
  interactionDisabled: boolean;
  onExitCar: (carId: ShuttleParkingCarId) => void;
  /** 待機枠と同じ行の左に置く操作。 */
  leadingAction?: ReactNode;
  /**
   * 出庫の動きを見せ終えてから、駐車場のすぐ下に出す知らせ（詰みの知らせ）。駐車場を隠さないよう下の空きに置き、
   * 空きに収まらない画面（横長・狭い縦長）では駐車場の下端に重ねる。
   */
  renderLotNotice?: () => ReactNode;
  /**
   * 盤面の下にある、何も置かれない余白の種類。知らせが盤面の入れ物に収まらない画面では、この余白まで重ねて置く。
   * - `play`: プレイ画面。盤面を包む `main` の下の余白（`pb-4`）。
   * - `tutorial`: チュートリアル。盤面の下の欄（`TutorialStageScreen` の footer）の上の余白（`pt-2`）。
   * - `none`: 下に余白が無い。
   * 包む側の余白を変えたら、`lotNoticeOverhangs` の長さも合わせる。
   */
  lotNoticeSpace?: keyof typeof lotNoticeOverhangs;
  /** 車の上に重ねる物（チュートリアルの印・遊び方の押す所の手がかり）。本番では渡さない。 */
  renderCarOverlay?: (carId: ShuttleParkingCarId) => ReactNode;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
  /** `fill` は残りの高さいっぱいに駐車場を広げる。`figure` は置き場所の幅で描く。 */
  layout?: "fill" | "figure";
};

function ignoreClearAnimationComplete() {}

/** 駐車場の下の知らせ（詰みの知らせ）の1行の高さ。知らせはこの高さに収める。 */
const LOT_NOTICE_HEIGHT = "2.25rem";

/** 盤面の下の余白の種類ごとに、知らせが盤面の入れ物より下へはみ出してよい長さ（包む側の余白の高さ）。 */
const lotNoticeOverhangs = {
  play: "1rem",
  tutorial: "0.5rem",
  none: "0rem",
} as const;

/**
 * 残りの高さいっぱいに広げた駐車場の一辺。知らせを置き場の下端にそろえても車のマスに重ならないよう、
 * 下の帯（半マス）と、盤面の下の余白（`lotNoticeSpace`）に知らせが収まる大きさまでにする。
 */
function getFilledLotSide(size: number, overhang: string): string {
  const spanCells = size + SHUTTLE_PARKING_ROAD_BAND_CELLS * 2;
  const cellsEndRatio =
    (spanCells - SHUTTLE_PARKING_ROAD_BAND_CELLS) / spanCells;
  return `min(100cqw, 100cqh, (100cqh + ${overhang} - ${LOT_NOTICE_HEIGHT}) / ${cellsEndRatio.toFixed(6)})`;
}

/**
 * 上から乗客の列・待機枠の行・駐車場を積んだ、盤面の全体。
 * 出庫の動きは、駐車場は今の状態ですぐ次の車を押せるようにし、列と待機枠は時刻どおりに1つずつ進める。
 */
export function ShuttleParkingScene({
  problem,
  state,
  operation,
  interactionDisabled,
  onExitCar,
  leadingAction,
  renderLotNotice,
  lotNoticeSpace = "none",
  renderCarOverlay,
  clearing = false,
  onClearAnimationComplete = ignoreClearAnimationComplete,
  layout = "fill",
}: ShuttleParkingSceneProps) {
  const lotRef = useRef<HTMLDivElement>(null);
  const lotNoticeOverhang = lotNoticeOverhangs[lotNoticeSpace];
  const lotSide = getFilledLotSide(problem.lot.size, lotNoticeOverhang);
  const { frame } = useShuttleParkingExitPlayback(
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
  const notice = frame === null && renderLotNotice ? renderLotNotice() : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        layout === "fill" && "min-h-0 flex-1",
      )}
    >
      <ShuttleParkingQueue
        passengers={problem.passengers}
        boardedCount={frame?.boardedCount ?? state.boardedCount}
      />
      <ShuttleParkingBays
        cars={problem.lot.cars}
        bayCount={problem.bayCount}
        waitingCars={frame?.waitingCars ?? state.waitingCars}
        departingCarId={frame?.departingCarId ?? null}
        fullNoticeKey={
          operation?.type === "blocked" && operation.reason === "bays-full"
            ? operation.id
            : null
        }
        deadEndNoticeKey={
          operation?.type === "blocked" && operation.reason === "dead-end"
            ? operation.id
            : null
        }
        leadingAction={leadingAction}
      />
      {layout === "fill" ? (
        <div
          className="relative flex min-h-0 flex-1 items-start justify-center"
          style={{ containerType: "size" }}
        >
          {lot}
          {notice ? (
            // 駐車場の下端から画面の下の余白までを置き場にする。収まれば駐車場のすぐ下（mb-auto）に、
            // 収まらなければ置き場の下端にそろえて上へはみ出し、駐車場の下端に重なる（justify-end）。
            <div
              className="pointer-events-none absolute inset-x-0 flex flex-col items-center justify-end"
              style={{
                top: `calc(${lotSide} + 0.5rem)`,
                bottom: `calc(-1 * ${lotNoticeOverhang})`,
              }}
            >
              <div className="pointer-events-auto mb-auto max-w-full">
                {notice}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {lot}
          {notice}
        </>
      )}
    </div>
  );
}
