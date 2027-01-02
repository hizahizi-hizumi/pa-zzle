import { HowToPlayExample } from "@/components/HowToPlayExample";
import { DigitFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/DigitShapes/DigitFigure";
import {
  plainDigitBoards,
  variantDigitFigures,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";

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
