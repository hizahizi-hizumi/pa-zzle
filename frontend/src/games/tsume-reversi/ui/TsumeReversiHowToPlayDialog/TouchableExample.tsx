import { useEffect, useRef, useState } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
} from "@/games/tsume-reversi/puzzle/board";
import {
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
  type TsumeReversiSession,
} from "@/games/tsume-reversi/session/session";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  rejectTsumeReversiUntimedPress,
  startTsumeReversiUntimedPlay,
  type TsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";
import {
  canPlaceTsumeReversiExampleStone,
  makesTsumeReversiWhitePass,
  type TsumeReversiExampleTopic,
  type TsumeReversiHowToPlayExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";
import { getTsumeReversiShownTurnSide } from "@/games/tsume-reversi/ui/turn-side";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";
import {
  playWhitesRemainedSound,
  useTsumeReversiSoundEffects,
} from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";

const completionLabels = { allowed: "完成", disallowed: "完成できない" };
const placeableLabels = { allowed: "置ける", disallowed: "置けない" };
const whitePassLabels = {
  allowed: "白は休み",
  disallowed: "白が打ち返す",
};

/** 指したとおりに置いてきた盤で、次に指すマス。 */
function findHintCell(
  { hintCellIndices }: TsumeReversiHowToPlayExample,
  session: TsumeReversiSession,
): number | null {
  const followed = session.blackTurns.every(
    ({ cellIndex }, index) => cellIndex === hintCellIndices[index],
  );
  return followed && getTsumeReversiSessionPhase(session) === "black"
    ? (hintCellIndices[session.blackTurns.length] ?? null)
    : null;
}

function listCellVerdicts(
  { topic, markedCellIndices = [] }: TsumeReversiHowToPlayExample,
  { puzzleState: board, blackTurns }: TsumeReversiSession,
): ReadonlyMap<number, boolean> {
  if (topic === "white-passes") {
    // 白が打ち返した後の盤には、2つのマスを比べた答えが当てはまらない。
    return new Map(
      (blackTurns.length === 0 ? markedCellIndices : []).map((cellIndex) => [
        cellIndex,
        makesTsumeReversiWhitePass(board, cellIndex),
      ]),
    );
  }
  return new Map(
    markedCellIndices
      .filter((cellIndex) => getTsumeReversiStone(board, cellIndex) === null)
      .map((cellIndex) => [
        cellIndex,
        canPlaceTsumeReversiExampleStone(board, cellIndex),
      ]),
  );
}

type ExampleCaptionProps = {
  topic: TsumeReversiExampleTopic;
  session: TsumeReversiSession;
  cellVerdicts: ReadonlyMap<number, boolean>;
};

function renderCaption({ topic, session, cellVerdicts }: ExampleCaptionProps) {
  const verdicts = [...cellVerdicts.values()];
  const shownMarks = {
    allowed: verdicts.includes(true),
    disallowed: verdicts.includes(false),
  };
  const whitePassed = getTsumeReversiPassedSide(session) === "white";
  switch (topic) {
    case "placeable":
      return (
        <HowToPlayMarkLegend labels={placeableLabels} shownMarks={shownMarks} />
      );
    case "completion":
      return (
        <HowToPlayVerdict
          verdict={
            session.status === "cleared"
              ? "allowed"
              : hasTsumeReversiCornerStone(session.puzzleState, "white")
                ? "disallowed"
                : "incomplete"
          }
          labels={completionLabels}
        />
      );
    case "pass":
      return (
        <HowToPlayCaptionLayers
          layers={[
            {
              id: "pass",
              shown: whitePassed,
              content: whitePassLabels.allowed,
            },
          ]}
        />
      );
    case "white-passes":
      return (
        <HowToPlayCaptionLayers
          layers={[
            {
              id: "legend",
              shown: cellVerdicts.size > 0,
              content: (
                <HowToPlayMarkLegend
                  labels={whitePassLabels}
                  shownMarks={{ allowed: true, disallowed: true }}
                />
              ),
            },
            {
              id: "pass",
              shown: whitePassed,
              content: whitePassLabels.allowed,
            },
            {
              id: "reply",
              shown: session.lastPlacement?.side === "white",
              content: "白が打ち返した",
            },
          ]}
        />
      );
  }
}

type TouchableExampleProps = { example: TsumeReversiHowToPlayExample };

export function TouchableExample({ example }: TouchableExampleProps) {
  const [progress, setProgress] = useState(() =>
    startTsumeReversiUntimedPlay(example.initialBoard),
  );
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた盤ではなく最新の盤から進める。
  const latestProgressRef = useRef(progress);
  const reportChange = useReportHowToPlayExampleChange();
  const { session, operation } = progress;
  const phase = getTsumeReversiSessionPhase(session);
  const stuckShown = useSettledStuck(phase, operation, playWhitesRemainedSound);
  // 例は解き終える問題ではないので、全部黒になってもクリア音を鳴らさない。
  useTsumeReversiSoundEffects(operation, "playing");

  function advance(next: TsumeReversiUntimedPlay): void {
    latestProgressRef.current = next;
    setProgress(next);
  }

  const sessionAwaitingWhite = phase === "white" ? session : null;
  useEffect(() => {
    if (sessionAwaitingWhite === null) return;

    const timer = window.setTimeout(() => {
      const next = playTsumeReversiUntimedWhiteMove(latestProgressRef.current);
      latestProgressRef.current = next;
      setProgress(next);
    }, TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [sessionAwaitingWhite]);

  function handlePressCell(cellIndex: number): void {
    const current = latestProgressRef.current;
    const currentPhase = getTsumeReversiSessionPhase(current.session);
    if (currentPhase === "white" || currentPhase === "cleared") return;

    const next = placeTsumeReversiUntimedStone(current, cellIndex);
    if (next !== current) {
      reportChange(true);
      advance(next);
      return;
    }
    if (
      currentPhase === "stuck" ||
      getTsumeReversiStone(current.session.puzzleState, cellIndex) === null
    ) {
      advance(rejectTsumeReversiUntimedPress(current, cellIndex));
    }
  }

  const cellVerdicts = listCellVerdicts(example, session);
  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          board={session.puzzleState}
          size="example"
          lastPlacedCellIndex={session.lastPlacement?.cellIndex ?? null}
          hintCellIndex={findHintCell(example, session)}
          cellVerdicts={cellVerdicts}
          operation={operation}
          passedSide={getTsumeReversiPassedSide(session)}
          turnSide={
            example.turnShown
              ? getTsumeReversiShownTurnSide(phase, operation, stuckShown)
              : undefined
          }
          inputPaused={phase === "white"}
          remainingWhitesShown={stuckShown}
          onPressCell={handlePressCell}
        />
      }
      caption={
        example.topic === undefined
          ? undefined
          : renderCaption({ topic: example.topic, session, cellVerdicts })
      }
    />
  );
}
