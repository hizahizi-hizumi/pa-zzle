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
  findLastPassedTsumeReversiSide,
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
import { getTsumeReversiPlacementDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";
import {
  canPlaceTsumeReversiExampleStone,
  keepsTsumeReversiCornersFromWhite,
  makesTsumeReversiWhitePass,
  type TsumeReversiExampleTopic,
  type TsumeReversiHowToPlayExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";
import {
  getTsumeReversiShownTurnSide,
  isTsumeReversiInputPaused,
} from "@/games/tsume-reversi/ui/turn-side";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";
import {
  playWhitesRemainedSound,
  useTsumeReversiSoundEffects,
} from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";

const completionLabels = { allowed: "完成", disallowed: "完成できない" };
const placedLabels = { allowed: "置けた", disallowed: "置けない" };
const passLabels = { white: "白は休み", black: "黒は休み" };

/** ✓ / ✕ を付ける例の、印の答え方と、その言葉。 */
const markedTopics = {
  placeable: {
    labels: { allowed: "置ける", disallowed: "置けない" },
    judge: canPlaceTsumeReversiExampleStone,
  },
  "white-passes": {
    labels: { allowed: passLabels.white, disallowed: "白が置ける" },
    judge: makesTsumeReversiWhitePass,
  },
  "corner-safe": {
    labels: { allowed: "角を取られない", disallowed: "角を取られる" },
    judge: keepsTsumeReversiCornersFromWhite,
  },
} as const;

function isMarkedTopic(
  topic: TsumeReversiExampleTopic,
): topic is keyof typeof markedTopics {
  return topic in markedTopics;
}

/** 最後に置いた石の動きを、休みの揺れまで見せ終えたか。 */
function usePlacementSettled({
  session,
  operation,
}: TsumeReversiUntimedPlay): boolean {
  const [settledOperationId, setSettledOperationId] = useState<number | null>(
    null,
  );
  const passedSide = getTsumeReversiPassedSide(session);
  useEffect(() => {
    if (operation?.type !== "placed") return;

    const timer = window.setTimeout(
      () => setSettledOperationId(operation.id),
      getTsumeReversiPlacementDurationMs(operation.placement, passedSide),
    );
    return () => window.clearTimeout(timer);
  }, [operation, passedSide]);
  return operation?.type !== "placed" || operation.id === settledOperationId;
}

/** 指したとおりに置いてきた盤で、次に指すマス。 */
function findHintCell(
  { hintCellIndices, hintsInAnyOrder = false }: TsumeReversiHowToPlayExample,
  { session, operation }: TsumeReversiUntimedPlay,
): number | null {
  if (
    operation?.type === "rejected" ||
    getTsumeReversiSessionPhase(session) !== "black"
  ) {
    return null;
  }
  const placed = session.blackTurns.map(({ cellIndex }) => cellIndex);
  const followed = placed.every((cellIndex, index) =>
    hintsInAnyOrder
      ? hintCellIndices.includes(cellIndex)
      : cellIndex === hintCellIndices[index],
  );
  return followed
    ? (hintCellIndices.find((cellIndex) => !placed.includes(cellIndex)) ?? null)
    : null;
}

function listCellVerdicts(
  { topic, markedCellIndices = [] }: TsumeReversiHowToPlayExample,
  { puzzleState: board, blackTurns }: TsumeReversiSession,
): ReadonlyMap<number, boolean> {
  if (!isMarkedTopic(topic)) return new Map();

  const { judge } = markedTopics[topic];
  // 置いた後の盤には、2つのマスを比べた答えが当てはまらない。
  const shownCellIndices = blackTurns.length === 0 ? markedCellIndices : [];
  return new Map(
    shownCellIndices.map((cellIndex) => [cellIndex, judge(board, cellIndex)]),
  );
}

type ExampleCaptionProps = {
  topic: TsumeReversiExampleTopic;
  session: TsumeReversiSession;
  cellVerdicts: ReadonlyMap<number, boolean>;
};

function renderCompletion(verdict: "allowed" | "disallowed" | "incomplete") {
  return <HowToPlayVerdict verdict={verdict} labels={completionLabels} />;
}

function renderCaption({ topic, session, cellVerdicts }: ExampleCaptionProps) {
  const verdicts = [...cellVerdicts.values()];
  const cleared = session.status === "cleared";
  if (topic === "completion") {
    return renderCompletion(cleared ? "allowed" : "incomplete");
  }
  const marked = isMarkedTopic(topic);
  const legend = marked && (
    <HowToPlayMarkLegend
      labels={markedTopics[topic].labels}
      shownMarks={{
        allowed: verdicts.includes(true),
        disallowed: verdicts.includes(false),
      }}
    />
  );
  if (topic === "placeable") {
    return (
      <HowToPlayCaptionLayers
        layers={[
          { id: "legend", shown: !cleared, content: legend },
          {
            id: "placed",
            shown: cleared,
            content: (
              <HowToPlayVerdict verdict="allowed" labels={placedLabels} />
            ),
          },
        ]}
      />
    );
  }

  const lost =
    hasTsumeReversiCornerStone(session.puzzleState, "white") ||
    getTsumeReversiSessionPhase(session) === "stuck";
  const passedSide = findLastPassedTsumeReversiSide(session);
  return (
    <HowToPlayCaptionLayers
      layers={[
        ...(marked
          ? [{ id: "legend", shown: verdicts.length > 0, content: legend }]
          : []),
        ...(["white", "black"] as const).map((side) => ({
          id: `${side}-pass`,
          shown: !cleared && !lost && passedSide === side,
          content: passLabels[side],
        })),
        { id: "cleared", shown: cleared, content: renderCompletion("allowed") },
        { id: "lost", shown: lost, content: renderCompletion("disallowed") },
      ]}
    />
  );
}

/** 隠れたタブでは、石を置く音も動きも出さない。 */
function isShown(element: HTMLElement | null): boolean {
  return element !== null && getComputedStyle(element).visibility !== "hidden";
}

type TouchableExampleProps = { example: TsumeReversiHowToPlayExample };

export function TouchableExample({ example }: TouchableExampleProps) {
  const [progress, setProgress] = useState(() =>
    startTsumeReversiUntimedPlay(example.initialBoard),
  );
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた盤ではなく最新の盤から進める。
  const latestProgressRef = useRef(progress);
  const reportChange = useReportHowToPlayExampleChange();
  const figureRef = useRef<HTMLDivElement>(null);
  const { session, operation } = progress;
  const phase = getTsumeReversiSessionPhase(session);
  const placementSettled = usePlacementSettled(progress);
  const stuckShown = useSettledStuck(phase, operation, () => {
    if (isShown(figureRef.current)) playWhitesRemainedSound();
  });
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
      const replied = playTsumeReversiUntimedWhiteMove(
        latestProgressRef.current,
      );
      const next = isShown(figureRef.current)
        ? replied
        : { ...replied, operation: null };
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
          ref={figureRef}
          board={session.puzzleState}
          size="example"
          lastPlacedCellIndex={session.lastPlacement?.cellIndex ?? null}
          hintCellIndex={
            placementSettled ? findHintCell(example, progress) : null
          }
          cellVerdicts={cellVerdicts}
          operation={operation}
          passedSide={getTsumeReversiPassedSide(session)}
          turnSide={
            example.turnShown
              ? getTsumeReversiShownTurnSide(phase, operation, stuckShown)
              : undefined
          }
          inputPaused={isTsumeReversiInputPaused(phase, stuckShown)}
          remainingWhitesShown={stuckShown}
          onPressCell={handlePressCell}
        />
      }
      caption={renderCaption({ topic: example.topic, session, cellVerdicts })}
    />
  );
}
