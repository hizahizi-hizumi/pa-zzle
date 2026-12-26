import { useState } from "react";

import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";

/** 次の操作が続いても、前に出した車が走り終えるまで描けるよう、今の操作より前の出庫を覚えておく。 */
export function useEarlierExits(operation: ParkingJamOperation | null): {
  earlierExits: readonly ParkingJamOperation[];
  forgetExit: (operationId: number) => void;
} {
  const [latest, setLatest] = useState(operation);
  const [earlierExits, setEarlierExits] = useState<
    readonly ParkingJamOperation[]
  >([]);

  if (latest?.id !== operation?.id) {
    setLatest(operation);
    // 待った・やり直しの後は、戻した車が走り続けないようにする。
    setEarlierExits(
      operation === null
        ? []
        : latest?.type === "exited"
          ? [...earlierExits, latest]
          : earlierExits,
    );
  }

  function forgetExit(operationId: number): void {
    setEarlierExits((exits) => exits.filter(({ id }) => id !== operationId));
  }

  return { earlierExits, forgetExit };
}
