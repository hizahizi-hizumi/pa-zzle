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
  /** 正しい式になったかを、例の下に添える。 */
  judged?: boolean;
};

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example: { puzzle, answerBoard },
  judged = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState<MatchstickFigureState>({
    board: puzzle.startBoard,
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
    reportChange(!hasSameMatchsticks(board, puzzle.startBoard));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          puzzle={puzzle}
          figure={figure}
          size="example"
          refusal={refusal}
          hintPlace={findNextMatchstickTarget(
            puzzle,
            answerBoard,
            figure.board,
            figure.liftedStick,
          )}
          input={{
            onLiftStick: handleLiftStick,
            onReleaseStick: handleReleaseStick,
            onMoveStick: handleMoveStick,
          }}
        />
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={
              isMatchstickSolved(figure.board) ? "allowed" : "incomplete"
            }
            labels={solvedLabels}
          />
        ) : undefined
      }
    />
  );
}
