import { HowToPlayExample } from "@/components/HowToPlayExample";
import type { MatchstickBoard } from "@/games/matchstick/puzzle/board";
import {
  plainDigitBoards,
  variantDigitFigures,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/HowToPlayFigure";

function DigitFigure({ board }: { board: MatchstickBoard }) {
  return (
    <HowToPlayFigure
      puzzle={{ startBoard: board, moveLimit: 1 }}
      figure={{ board, liftedStick: null }}
      size="example"
    />
  );
}

/** 数字の形の一覧。 */
export function DigitShapes() {
  return (
    <>
      <div
        role="img"
        aria-label="0から9までのふつうの形"
        className="grid grid-cols-5 gap-x-3 gap-y-6 lg:gap-x-8"
      >
        {plainDigitBoards.map((board, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 並び順が数字そのものになる
          <DigitFigure key={index} board={board} />
        ))}
      </div>
      <div className="flex justify-center gap-x-8">
        {variantDigitFigures.map(({ digit, board }) => (
          <HowToPlayExample
            key={digit}
            figure={<DigitFigure board={board} />}
            caption={digit}
          />
        ))}
      </div>
    </>
  );
}
