import { useEffect, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  createTsumeReversiSession,
  getTsumeReversiSessionPhase,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
} from "@/games/tsume-reversi/session/session";
import type { TsumeReversiHowToPlayExample } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";

type TouchableExampleProps = {
  example: TsumeReversiHowToPlayExample;
  /** 全部黒になったかを、例の下に添える。 */
  judged?: boolean;
};

const clearedLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  // 例では経過時間を使わない。
  const [session, setSession] = useState(() =>
    createTsumeReversiSession({ initialBoard: example.initialBoard }, 0),
  );
  const reportChange = useReportHowToPlayExampleChange();
  const sessionAwaitingWhite =
    getTsumeReversiSessionPhase(session) === "white" ? session : null;

  useEffect(() => {
    if (sessionAwaitingWhite === null) return;

    const timer = window.setTimeout(
      () => setSession(playTsumeReversiSessionWhiteMove(sessionAwaitingWhite)),
      TSUME_REVERSI_WHITE_MOVE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [sessionAwaitingWhite]);

  function handlePressCell(cellIndex: number): void {
    if (placeTsumeReversiSessionStone(session, cellIndex, 0) !== session) {
      reportChange(true);
    }
    // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、最新の盤から進める。
    setSession((current) =>
      placeTsumeReversiSessionStone(current, cellIndex, 0),
    );
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          board={session.puzzleState}
          size="example"
          lastPlacedCellIndex={session.lastPlacement?.cellIndex ?? null}
          hintCellIndex={
            session.lastPlacement === null ? example.hintCellIndex : null
          }
          onPressCell={handlePressCell}
        />
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={session.status === "cleared" ? "allowed" : "incomplete"}
            labels={clearedLabels}
          />
        ) : undefined
      }
    />
  );
}
