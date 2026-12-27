import { getPlaySceneAttributes } from "@/components/play-scene";
import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamBoard as ParkingJamBoardDefinition,
  ParkingJamDirection,
  ParkingJamState,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { ParkingJamBoard } from "@/games/parking-jam/ui/board/ParkingJamBoard";
import { parkingJamBoardGeometry } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import type {
  ParkingJamExampleHint,
  ParkingJamExampleMoveMark,
} from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import type { ParkingJamHowToPlayGesture } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";
import { getParkingJamFigureBoxStyle } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-size";
import { BoardHint } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/HowToPlayBoard/BoardHint";
import { MoveMark } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/HowToPlayBoard/MoveMark";
import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";

type HowToPlayBoardProps = {
  board: ParkingJamBoardDefinition;
  state: ParkingJamState;
  selectedVehicleId: ParkingJamVehicleId | null;
  operation: ParkingJamOperation | null;
  onSelectVehicle?: (vehicleId: ParkingJamVehicleId) => void;
  onMove?: (
    vehicleId: ParkingJamVehicleId,
    direction: ParkingJamDirection,
  ) => void;
  marks?: readonly ParkingJamExampleMoveMark[];
  hint?: ParkingJamExampleHint | null;
  gesture?: ParkingJamHowToPlayGesture;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

function ignoreBoardOperation() {}

export function HowToPlayBoard({
  board,
  state,
  selectedVehicleId,
  operation,
  onSelectVehicle,
  onMove,
  marks = [],
  hint = null,
  gesture = "swipe",
  clearing = false,
  onClearAnimationComplete = ignoreBoardOperation,
}: HowToPlayBoardProps) {
  const viewBox = parkingJamBoardGeometry.getViewBox(board, "figure");
  const playScene = getPlaySceneAttributes(parkingJamGroundDesign);
  const interactive = onSelectVehicle !== undefined && onMove !== undefined;
  return (
    <div
      {...playScene}
      className="relative shrink-0"
      style={{ ...playScene.style, ...getParkingJamFigureBoxStyle(board) }}
    >
      <ParkingJamBoard
        board={board}
        state={state}
        selectedVehicleId={selectedVehicleId}
        operation={operation}
        interactionDisabled={!interactive}
        clearing={clearing}
        onSelectVehicle={onSelectVehicle ?? ignoreBoardOperation}
        onMove={onMove ?? ignoreBoardOperation}
        onClearAnimationComplete={onClearAnimationComplete}
        frame="figure"
        // 遊び方は送る画面なので、指でスクロールを止めるのは、スワイプが始まる車と矢印の上だけにする。
        touchLock="vehicles"
      />
      {}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [--how-to-play-unit:var(--parking-jam-figure-cell)]"
      >
        {marks.map((mark) => {
          const vehicle = board.vehicles.find(
            ({ id }) => id === mark.vehicleId,
          );
          return vehicle ? (
            <MoveMark
              key={`${mark.vehicleId}:${mark.direction}`}
              viewBox={viewBox}
              vehicle={vehicle}
              mark={mark}
            />
          ) : null;
        })}
        {hint === null ? null : (
          <BoardHint
            board={board}
            viewBox={viewBox}
            hint={hint}
            gesture={gesture}
          />
        )}
      </span>
    </div>
  );
}
