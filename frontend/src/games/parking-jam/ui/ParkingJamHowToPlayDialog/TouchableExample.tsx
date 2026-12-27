import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  describeParkingJamExampleCaption,
  findParkingJamExampleHint,
  listParkingJamExampleMoveMarks,
} from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import type { ParkingJamHowToPlayExample } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";
import { parkingJamExampleCellClassName } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-size";
import { HowToPlayBoard } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/HowToPlayBoard";
import { ExampleCaption } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/TouchableExample/ExampleCaption";
import { useTouchableExample } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: ParkingJamHowToPlayExample;
  judged?: boolean;
};

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  const {
    example: exampleBoard,
    operation,
    selectVehicle,
    move,
  } = useTouchableExample(example);
  return (
    <HowToPlayExample
      figure={
        <div className={parkingJamExampleCellClassName}>
          <HowToPlayBoard
            board={example.board}
            state={exampleBoard.session.puzzleState}
            selectedVehicleId={exampleBoard.selectedVehicleId}
            operation={operation}
            onSelectVehicle={selectVehicle}
            onMove={move}
            marks={
              judged
                ? listParkingJamExampleMoveMarks(exampleBoard, example)
                : undefined
            }
            hint={findParkingJamExampleHint(exampleBoard, example)}
            gesture={example.gesture}
          />
        </div>
      }
      caption={
        judged ? (
          <ExampleCaption
            caption={describeParkingJamExampleCaption(exampleBoard, example)}
            taughtBlocker={example.taughtBlocker}
          />
        ) : undefined
      }
    />
  );
}
