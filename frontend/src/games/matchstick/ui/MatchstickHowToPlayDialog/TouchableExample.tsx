import { useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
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
  const reportChange = useReportHowToPlayExampleChange();

  function handleLiftStick(stick: MatchstickPlace): void {
    setFigure((current) =>
      canLiftMatchstick(puzzle, current.board, stick)
        ? { ...current, liftedStick: stick }
        : current,
    );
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
    reportChange(!hasSameMatchsticks(board, puzzle.startBoard));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          puzzle={puzzle}
          figure={figure}
          size="example"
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
