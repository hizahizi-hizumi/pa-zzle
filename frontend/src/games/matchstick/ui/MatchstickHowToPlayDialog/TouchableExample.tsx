import { useRef, useState } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import { PlayAttention } from "@/components/PlayAttention";
import type {
  MatchstickOperation,
  MatchstickRefusal,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  hasSameMatchsticks,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { isMatchstickSolved } from "@/games/matchstick/puzzle/equation";
import {
  canLiftMatchstick,
  countRemainingMatchstickMoves,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";
import type {
  MatchstickFigureState,
  MatchstickHowToPlayExample,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/HowToPlayFigure";
import { useMatchstickSoundEffects } from "@/games/matchstick/ui/use-matchstick-sound-effects";

type TouchableExampleProps = {
  example: MatchstickHowToPlayExample;
  /** 触る前の盤面が完成しないわけ。渡すと、触る前だけ、動かせる残りの本数の代わりに見せる。 */
  incompleteReason?: string;
};

const solvedLabels = { allowed: "完成", disallowed: "完成しない" };

export function TouchableExample({
  example: { puzzle, firstBoard, answerBoard },
  incompleteReason,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState<MatchstickFigureState>({
    board: firstBoard,
    liftedStick: null,
  });
  const [operation, setOperation] = useState<MatchstickOperation | null>(null);
  const [refusal, setRefusal] = useState<MatchstickRefusal | null>(null);
  const feedbackIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  useHowToPlayExampleSelection(figure.liftedStick !== null, handleReleaseStick);

  useMatchstickSoundEffects(operation, refusal, "playing");

  function handleLiftStick(stick: MatchstickPlace): void {
    if (canLiftMatchstick(puzzle, figure.board, stick)) {
      setFigure({ ...figure, liftedStick: stick });
      return;
    }
    feedbackIdRef.current += 1;
    setRefusal({ id: feedbackIdRef.current, stick });
  }

  function handleReleaseStick(): void {
    setFigure((current) => ({ ...current, liftedStick: null }));
  }

  function handleMoveStick(
    stick: MatchstickPlace,
    destination: MatchstickPlace,
  ): void {
    const board = moveMatchstick(puzzle, figure.board, stick, destination);
    setFigure({ board, liftedStick: null });
    if (board !== figure.board) {
      feedbackIdRef.current += 1;
      setOperation({ id: feedbackIdRef.current, stick, destination });
    }
    reportChange(!hasSameMatchsticks(board, firstBoard));
  }

  const untouched = hasSameMatchsticks(figure.board, firstBoard);
  const remainingMoveCount = countRemainingMatchstickMoves(
    puzzle,
    figure.board,
  );

  const solved = isMatchstickSolved(figure.board);
  const incompleteReasonShown = untouched && incompleteReason !== undefined;

  // 本番と同じく、正しい式にならなかったことは知らせず、動かせる残りの本数だけを見せる。
  const captionLayers = [
    ...Array.from({ length: puzzle.moveLimit + 1 }, (_, count) => ({
      id: `remaining-${count}`,
      shown: !solved && !incompleteReasonShown && count === remainingMoveCount,
      content: (
        <span>
          あと
          <PlayAttention
            attentionId={refusal?.id}
          >{`${count}本`}</PlayAttention>
        </span>
      ),
    })),
    {
      id: "solved",
      shown: solved,
      content: (
        <HowToPlayVerdictLine mark={<HowToPlayVerdictMark verdict="allowed" />}>
          完成
        </HowToPlayVerdictLine>
      ),
    },
    ...(incompleteReason === undefined
      ? []
      : [
          {
            id: "incomplete",
            shown: incompleteReasonShown,
            content: (
              <HowToPlayVerdict
                verdict="disallowed"
                labels={solvedLabels}
                ruleReason={incompleteReason}
              />
            ),
          },
        ]),
  ];

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          puzzle={puzzle}
          figure={figure}
          size="example"
          refusal={refusal}
          hintPlace={
            answerBoard === null
              ? null
              : findNextMatchstickTarget(
                  puzzle,
                  answerBoard,
                  figure.board,
                  figure.liftedStick,
                )
          }
          input={{
            onLiftStick: handleLiftStick,
            onReleaseStick: handleReleaseStick,
            onMoveStick: handleMoveStick,
          }}
        />
      }
      caption={<HowToPlayCaptionLayers layers={captionLayers} />}
    />
  );
}
