import { findNurikabeExampleHint } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import type { NurikabeHowToPlayExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import type { NurikabeTouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/use-touchable-example";

type TouchableFigureProps = {
  example: NurikabeHowToPlayExample;
  touchable: NurikabeTouchableExample;
};

export function TouchableFigure({ example, touchable }: TouchableFigureProps) {
  const {
    session: { puzzleState },
    cells,
    operation,
    startStroke,
    extendStroke,
    endStroke,
    cancelStroke,
  } = touchable;
  return (
    <HowToPlayFigure
      width={puzzleState.width}
      height={puzzleState.height}
      cells={cells}
      size="example"
      operation={operation}
      hint={findNurikabeExampleHint(example, puzzleState, operation)}
      input={{
        // 押すだけの例の上では、遊び方を指で送れるようにする。
        touchScrollLock: example.hint?.kind === "trace" ? "board" : "none",
        onStartStroke: startStroke,
        onExtendStroke: extendStroke,
        onEndStroke: endStroke,
        onCancelStroke: cancelStroke,
      }}
    />
  );
}
