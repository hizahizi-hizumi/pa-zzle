import type { MatchstickBoard } from "@/games/matchstick/puzzle/board";
import { HowToPlayFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/HowToPlayFigure";

type DigitFigureProps = {
  board: MatchstickBoard;
};

export function DigitFigure({ board }: DigitFigureProps) {
  return (
    <HowToPlayFigure
      puzzle={{ startBoard: board, moveLimit: 1 }}
      figure={{ board, liftedStick: null }}
      size="example"
    />
  );
}
