import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamDirection,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import {
  createParkingJamExampleBoard,
  isParkingJamExampleChanged,
  moveParkingJamExampleVehicle,
  type ParkingJamExampleBoard,
  selectParkingJamExampleVehicle,
} from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import type { ParkingJamHowToPlayExample } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";
import { useParkingJamSoundEffects } from "@/games/parking-jam/ui/use-parking-jam-sound-effects";

type ParkingJamTouchableExample = {
  example: ParkingJamExampleBoard;
  operation: ParkingJamOperation | null;
  selectVehicle: (vehicleId: ParkingJamVehicleId) => void;
  move: (
    vehicleId: ParkingJamVehicleId,
    direction: ParkingJamDirection,
  ) => void;
};

/** 例は解き終える問題ではないので、最後の車でもクリア音は鳴らさない。 */
export function useTouchableExample(
  definition: ParkingJamHowToPlayExample,
): ParkingJamTouchableExample {
  const [example, setExample] = useState(() =>
    createParkingJamExampleBoard(definition),
  );
  const [operation, setOperation] = useState<ParkingJamOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useParkingJamSoundEffects(operation, "playing");

  function selectVehicle(vehicleId: ParkingJamVehicleId): void {
    const next = selectParkingJamExampleVehicle(example, vehicleId);
    if (next === example) {
      return;
    }
    setOperation(null);
    setExample(next);
  }

  function move(
    vehicleId: ParkingJamVehicleId,
    direction: ParkingJamDirection,
  ): void {
    const next = moveParkingJamExampleVehicle(example, {
      vehicleId,
      direction,
    });
    const attempt = next.lastAttempt;
    if (next === example || attempt === null) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: attempt.outcome,
      vehicleId,
      direction,
    });
    setExample(next);
    reportChange(isParkingJamExampleChanged(next, definition));
  }

  return { example, operation, selectVehicle, move };
}
