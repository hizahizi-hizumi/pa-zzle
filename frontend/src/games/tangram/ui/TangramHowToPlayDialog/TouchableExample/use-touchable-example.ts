import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  actOnTangramExample,
  createTangramExampleBoard,
  hasTangramExampleChanged,
  resumeTangramExample,
  type TangramExampleBoard,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import type { TangramHowToPlayExample } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import { useTangramSoundEffects } from "@/games/tangram/ui/use-tangram-sound-effects";

type TangramTouchableExample = {
  example: TangramExampleBoard;
  holding: boolean;
  /** 一度でもピースに触ったか。 */
  touched: boolean;
  act: (action: TangramAction) => void;
  changeHolding: (cancelHolding: (() => void) | null) => void;
};

type Holding = { cancel: () => void };

export function useTouchableExample(
  definition: TangramHowToPlayExample,
): TangramTouchableExample {
  const [example, setExample] = useState(() =>
    createTangramExampleBoard(definition),
  );
  // 持ち上げたピースを回すキーは、戻す・回すの2つの操作を続けて知らせるので、描き直す前でも最新の盤面から進める。
  const latestExampleRef = useRef(example);
  const [holding, setHolding] = useState<Holding | null>(null);
  const [touched, setTouched] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、影が埋まってもクリア音を鳴らさない。
  useTangramSoundEffects(example.operation, "playing");
  useHowToPlayExampleSelection(holding !== null, () => holding?.cancel());

  function act(action: TangramAction): void {
    const next = actOnTangramExample(
      latestExampleRef.current,
      definition,
      action,
    );
    latestExampleRef.current = next;
    setExample(next);
    setTouched(true);
    reportChange(hasTangramExampleChanged(next, definition));
  }

  const changeHolding = useCallback((cancel: (() => void) | null) => {
    setHolding(cancel === null ? null : { cancel });
    if (cancel !== null) {
      const next = resumeTangramExample(latestExampleRef.current);
      latestExampleRef.current = next;
      setExample(next);
      setTouched(true);
    }
  }, []);

  return { example, holding: holding !== null, touched, act, changeHolding };
}
