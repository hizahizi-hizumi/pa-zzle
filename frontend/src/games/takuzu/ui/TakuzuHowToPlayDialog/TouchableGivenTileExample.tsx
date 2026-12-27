import { HowToPlayExample } from "@/components/HowToPlayExample";
import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import type { TakuzuHowToPlayFigureBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { TileLegend } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableGivenTileExample/TileLegend";
import { useTouchableExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/use-touchable-example";
import { VerdictCaption } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/VerdictCaption";

type TouchableGivenTileExampleProps = {
  board: TakuzuHowToPlayFigureBoard;
};

const changeLabels: HowToPlayVerdictLabels = {
  allowed: "変えられる",
  disallowed: "変えられない",
};

export function TouchableGivenTileExample({
  board,
}: TouchableGivenTileExampleProps) {
  const { example, lastTap, tap } = useTouchableExample(board, "tap");
  const rejected = lastTap === null || lastTap.rejected;

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          example={example}
          size="example"
          pressedCells={lastTap === null ? board.pressedCells : undefined}
          onTapCell={tap}
        />
      }
      caption={
        <span className="flex w-full flex-col items-center gap-2">
          <VerdictCaption
            verdict={rejected ? "disallowed" : "allowed"}
            labels={changeLabels}
          />
          <TileLegend />
        </span>
      }
    />
  );
}
