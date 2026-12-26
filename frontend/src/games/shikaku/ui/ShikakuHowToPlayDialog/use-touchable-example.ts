import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  drawShikakuRectangle,
  findRemovedShikakuRectangle,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";
import {
  createShikakuExampleRectangles,
  isShikakuExampleChanged,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/example-board";
import type { ShikakuHowToPlayExample } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";

type CancelDraft = () => void;

export type ShikakuTouchableExample = {
  rectangles: readonly ShikakuDrawnRectangle[];
  changed: boolean;
  drafting: boolean;
  /** 今引いている四角が、折り返すマスに着いたか。 */
  turned: boolean;
  drawRectangle: (rectangle: ShikakuRectangle) => void;
  removeRectangle: (cellIndex: number) => void;
  resizeDraft: (endCellIndex: number) => void;
  changeDrafting: (cancelDraft: CancelDraft | null) => void;
};

/** 最初の姿に戻すときは親が例を作り直すため、`example` は初めの姿と、変わったかの比べにだけ使う。 */
export function useTouchableExample(
  example: ShikakuHowToPlayExample,
): ShikakuTouchableExample {
  const [rectangles, setRectangles] = useState(() =>
    createShikakuExampleRectangles(example),
  );
  const [operation, setOperation] = useState<ShikakuOperation | null>(null);
  const operationIdRef = useRef(0);
  const [cancelDraft, setCancelDraft] = useState<CancelDraft | null>(null);
  const [turned, setTurned] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、余りなく切り分けても、クリア音は鳴らさない。
  const { playDraftSound } = useShikakuSoundEffects(operation, "playing", 0);
  // 本番の盤面は Esc で引くのをやめるので、引いている間を遊び方の層に知らせ、層の Esc で引くのをやめる。
  useHowToPlayExampleSelection(cancelDraft !== null, () => cancelDraft?.());

  function apply(
    type: ShikakuOperation["type"],
    next: readonly ShikakuDrawnRectangle[],
    rectangle: ShikakuDrawnRectangle | null,
  ): void {
    if (next === rectangles) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, type, rectangle });
    setRectangles(next);
    reportChange(isShikakuExampleChanged(example, next));
  }

  return {
    rectangles,
    changed: isShikakuExampleChanged(example, rectangles),
    drafting: cancelDraft !== null,
    turned,
    drawRectangle(rectangle) {
      const next = drawShikakuRectangle(example.board, rectangles, rectangle);
      apply("drawn", next, next.at(-1) ?? null);
    },
    removeRectangle(cellIndex) {
      const next = removeShikakuRectangleAt(
        example.board,
        rectangles,
        cellIndex,
      );
      apply("removed", next, findRemovedShikakuRectangle(rectangles, next));
    },
    resizeDraft(endCellIndex) {
      playDraftSound();
      if (
        example.hint.type === "trace-back" &&
        example.hint.turnCell === endCellIndex
      ) {
        setTurned(true);
      }
    },
    changeDrafting(cancel) {
      setCancelDraft(() => cancel);
      setTurned(false);
    },
  };
}
