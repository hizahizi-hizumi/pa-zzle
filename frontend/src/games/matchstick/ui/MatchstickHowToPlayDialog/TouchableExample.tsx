import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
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
  /** 触る前の盤面が完成しないわけ。渡すと、動かせる残りの本数の代わりに添える。 */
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

  function getVerdict() {
    if (isMatchstickSolved(figure.board)) {
      return "allowed";
    }
    return remainingMoveCount > 0 && incompleteReason === undefined
      ? "incomplete"
      : "disallowed";
  }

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
      caption={
        <HowToPlayVerdict
          verdict={getVerdict()}
          labels={solvedLabels}
          ruleReason={untouched ? incompleteReason : undefined}
          aside={
            incompleteReason === undefined
              ? `あと${remainingMoveCount}本`
              : undefined
          }
        />
      }
    />
  );
}
