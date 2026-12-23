import { useState } from "react";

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
  const [holding, setHolding] = useState<Holding | null>(null);
  const [touched, setTouched] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、枠が埋まってもクリア音を鳴らさない。
  usePackingPuzzleSoundEffects(example.operation, "playing");
  useHowToPlayExampleSelection(holding !== null, () => holding?.cancel());

  function act(action: PackingPuzzleAction): void {
    const next = actOnPackingPuzzleExample(example, definition, action);
    setExample(next);
    setTouched(true);
    reportChange(hasPackingPuzzleExampleChanged(next, definition));
  }

  // 盤面が、つかみ始めと離したときだけ知らせるよう、同じ関数を渡し続ける。
  const [changeHolding] = useState(() => (cancel: (() => void) | null) => {
    setHolding(cancel === null ? null : { cancel });
    if (cancel !== null) {
      setTouched(true);
      setExample((current) => resumePackingPuzzleExample(current, definition));
    }
  });

  return { example, holding: holding !== null, touched, act, changeHolding };
}
