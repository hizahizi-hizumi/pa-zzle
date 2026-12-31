import { useEffect, useRef, useState } from "react";
import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { getShuttleParkingExitEndTime } from "@/games/shuttle-parking/play/exit-schedule";
import { useShuttleParkingExitSchedule } from "@/games/shuttle-parking/play/use-exit-schedule";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";
import {
  createShuttleParkingExampleBoard,
  judgeShuttleParkingExample,
  type ShuttleParkingExampleVerdict,
  type ShuttleParkingHowToPlayExample,
  tapShuttleParkingExampleCar,
} from "@/games/shuttle-parking/ui/ShuttleParkingHowToPlayDialog/example-board";
import { useShuttleParkingSoundEffects } from "@/games/shuttle-parking/ui/use-shuttle-parking-sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

type ShuttleParkingExampleCaption = "exit" | "board" | "none";

const untriedLabels: HowToPlayVerdictLabels = {
  allowed: "出られる",
  disallowed: "出られない",
};
const triedLabels: HowToPlayVerdictLabels = {
  allowed: "出られた",
  disallowed: "出られない",
};

const blockReasons = {
  "path-blocked": "前に車がある",
  "dead-end": "出したらすぐ手詰まりになる",
} as const;

function renderCaption(
  caption: ShuttleParkingExampleCaption,
  verdict: ShuttleParkingExampleVerdict,
) {
  if (caption === "none") return undefined;
  if (caption === "board") {
    // 出せるかを判定する例ではないので、押す前は言葉を出さない。
    return (
      <HowToPlayCaptionLayers
        layers={[
          { id: "untried", shown: !verdict.tried, content: null },
          {
            id: "tried",
            shown: verdict.tried,
            content: `${verdict.boardedCount}人が乗り ${verdict.departedCount}台が出発`,
          },
        ]}
      />
    );
  }
  return (
    <HowToPlayVerdict
      verdict={verdict.exitable ? "allowed" : "disallowed"}
      labels={verdict.tried ? triedLabels : untriedLabels}
      ruleReason={
        verdict.reason === null ? undefined : blockReasons[verdict.reason]
      }
    />
  );
}

/** 動きの途中で結果の人数を言うと盤面と食い違うので、乗車と出発を見せ終えるまで待つ。 */
function useSettledOperation(
  operation: ShuttleParkingOperation | null,
): boolean {
  const [settledId, setSettledId] = useState<number | null>(null);
  const exited = operation?.type === "exited" ? operation : null;
  const latestExit = useShuttleParkingExitSchedule(operation).at(-1);
  useEffect(() => {
    if (exited === null || latestExit === undefined) return;
    const remaining = getShuttleParkingExitEndTime(latestExit) - Date.now();
    const timer = window.setTimeout(
      () => setSettledId(exited.id),
      prefersReducedMotion() ? 0 : Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [exited, latestExit]);
  return exited === null || settledId === exited.id;
}

type TouchableExampleProps = {
  example: ShuttleParkingHowToPlayExample;
  caption: ShuttleParkingExampleCaption;
};

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const [board, setBoard] = useState(() =>
    createShuttleParkingExampleBoard(example),
  );
  const operationIdRef = useRef(1);
  const reportChange = useReportHowToPlayExampleChange();
  const verdict = judgeShuttleParkingExample(board, example.hintCarId);
  const settled = useSettledOperation(board.operation);
  // 例は解き終える盤面ではないので、クリア音は鳴らさない。
  useShuttleParkingSoundEffects(board.operation, "playing");

  function handleExitCar(carId: ShuttleParkingCarId): void {
    const next = tapShuttleParkingExampleCar(
      board,
      carId,
      operationIdRef.current++,
      Date.now(),
    );
    if (next === board) return;
    setBoard(next);
    reportChange(true);
  }

  return (
    <HowToPlayExample
      figure={
        <div style={{ width: `${(board.puzzle.lot.size + 1) * 2.25}rem` }}>
          <ShuttleParkingScene
            problem={board.puzzle}
            state={board.state}
            operation={board.operation}
            interactionDisabled={false}
            onExitCar={handleExitCar}
            layout="figure"
            renderCarOverlay={(carId) =>
              board.operation === null && carId === example.hintCarId ? (
                <span className="pointer-events-none absolute inset-0 [container-type:size]">
                  <HowToPlayPressHint
                    frame="edge"
                    outline="rounded"
                    pointer="outside-corner"
                  />
                </span>
              ) : null
            }
          />
        </div>
      }
      caption={renderCaption(
        caption,
        settled ? verdict : { ...verdict, tried: false },
      )}
    />
  );
}
