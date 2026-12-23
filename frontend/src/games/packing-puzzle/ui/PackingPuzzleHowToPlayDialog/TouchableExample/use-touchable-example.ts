import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import {
  actOnPackingPuzzleExample,
  createPackingPuzzleExampleBoard,
  hasPackingPuzzleExampleChanged,
  type PackingPuzzleExampleBoard,
  resumePackingPuzzleExample,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";
import type { PackingPuzzleHowToPlayExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { usePackingPuzzleSoundEffects } from "@/games/packing-puzzle/ui/use-packing-puzzle-sound-effects";

type PackingPuzzleTouchableExample = {
  example: PackingPuzzleExampleBoard;
  holding: boolean;
  /** 一度でもピースに触ったか。 */
  touched: boolean;
  act: (action: PackingPuzzleAction) => void;
  changeHolding: (cancelHolding: (() => void) | null) => void;
};

type Holding = { cancel: () => void };

export function useTouchableExample(
  definition: PackingPuzzleHowToPlayExample,
): PackingPuzzleTouchableExample {
  const [example, setExample] = useState(() =>
    createPackingPuzzleExampleBoard(definition),
  );
  // 持ち上げたピースを回すキーは、戻す・回すの2つの操作を続けて知らせるので、描き直す前でも最新の盤面から進める。
  const latestExampleRef = useRef(example);
  const [holding, setHolding] = useState<Holding | null>(null);
  const [touched, setTouched] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、枠が埋まってもクリア音を鳴らさない。
  usePackingPuzzleSoundEffects(example.operation, "playing");
  useHowToPlayExampleSelection(holding !== null, () => holding?.cancel());

  function act(action: PackingPuzzleAction): void {
    const next = actOnPackingPuzzleExample(
      latestExampleRef.current,
      definition,
      action,
    );
    latestExampleRef.current = next;
    setExample(next);
    setTouched(true);
    reportChange(hasPackingPuzzleExampleChanged(next, definition));
  }

  const changeHolding = useCallback(
    (cancel: (() => void) | null) => {
      setHolding(cancel === null ? null : { cancel });
      if (cancel !== null) {
        const next = resumePackingPuzzleExample(
          latestExampleRef.current,
          definition,
        );
        latestExampleRef.current = next;
        setExample(next);
        setTouched(true);
      }
    },
    [definition],
  );

  return { example, holding: holding !== null, touched, act, changeHolding };
}
