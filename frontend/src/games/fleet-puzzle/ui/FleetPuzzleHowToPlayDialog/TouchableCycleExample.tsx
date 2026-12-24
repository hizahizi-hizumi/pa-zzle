import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { FleetPuzzleMark } from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  cycleMarks,
  singleCellBoard,
  singleCellIndex,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import {
  createSingleCellView,
  toSingleCellOperation,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/single-cell-view";
import { useTouchableExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

const markNames = {
  ship: "船",
  water: "海",
} as const satisfies Record<Exclude<FleetPuzzleMark, null>, string>;

function getMarkName(mark: FleetPuzzleMark): string {
  return mark === null ? "空白" : markNames[mark];
}

const singleCellPress = createFleetPuzzlePress(singleCellIndex);

export function TouchableCycleExample() {
  const touchable = useTouchableExample(singleCellBoard);
  const mark = touchable.shownMarks[singleCellIndex] ?? null;
  // 最後の姿は最初の姿に戻ったところなので、今の姿には最初の姿を選ぶ。
  const currentFrame = cycleMarks.indexOf(mark);

  function toSingleCellInput(handle: (stroke: FleetPuzzleStroke) => void) {
    return () => handle(singleCellPress);
  }

  return (
    <HowToPlayCycleExample
      frameCount={cycleMarks.length}
      renderFrame={(index, current) => (
        <span
          className={cn(
            "rounded-xs outline-2 outline-offset-2",
            current ? "outline-foreground" : "outline-transparent",
          )}
        >
          <HowToPlayFigure
            view={createSingleCellView(cycleMarks[index] ?? null)}
            size="example"
            clueBandShown={false}
            label={getMarkName(cycleMarks[index] ?? null)}
          />
        </span>
      )}
      currentFrame={currentFrame}
      arrowDirection="right"
      label={`押すたびに${cycleMarks.map(getMarkName).join("、")}の順に変わる。今は${getMarkName(mark)}`}
      example={
        <HowToPlayFigure
          view={createSingleCellView(mark)}
          size="example"
          clueBandShown={false}
          operation={toSingleCellOperation(touchable.operation)}
          // 押すたびに次の姿へ進む手が続くので、手がかりはマスに置いたままにする。
          cellOverlays={
            new Map([
              [
                0,
                <HowToPlayPressHint
                  key="hint"
                  ground={mark === null ? "light" : "dark"}
                  outline="square"
                  pointer={mark === null ? "center" : "outside-corner"}
                />,
              ],
            ])
          }
          input={{
            onTraceStroke: toSingleCellInput(touchable.traceStroke),
            onEndStroke: toSingleCellInput(touchable.endStroke),
            onCancelStroke: touchable.cancelStroke,
            onPressClue: touchable.pressLine,
          }}
        />
      }
    />
  );
}
