import { useEffect, useEffectEvent } from "react";

import type {
  LineConnectBoard,
  LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import { findArrowKeyDirection } from "@/games/line-connect/ui/arrow-key-direction";
import { moveLineConnectCellFocus } from "@/games/line-connect/ui/board/focus-cell";

type LineConnectArrowKeysOptions = {
  enabled: boolean;
  board: LineConnectBoard;
  /** 線を選んでいるか。選んでいれば矢印キーで線を延ばし、いなければマスのフォーカスを移す。 */
  lineSelected: boolean;
  /** 盤面を含む、矢印キーを受ける範囲。メニューやダイアログは範囲の外へ描かれる。 */
  getScope: () => Element | null;
  onMoveSelection: (direction: LineConnectDirection) => void;
};

export function useLineConnectArrowKeys({
  enabled,
  board,
  lineSelected,
  getScope,
  onMoveSelection,
}: LineConnectArrowKeysOptions): void {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const direction = findArrowKeyDirection(event.key);
    const scope = getScope();
    const { target } = event;
    if (
      direction === null ||
      scope === null ||
      !(
        target === document.body ||
        (target instanceof Node && scope.contains(target))
      ) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    if (lineSelected) {
      onMoveSelection(direction);
    } else {
      moveLineConnectCellFocus(scope, board, direction);
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    function listen(event: KeyboardEvent) {
      handleKeyDown(event);
    }
    // 見出しのメニューボタンが下向き矢印キーで開くため、捕捉段階で既定の動作を止める。
    window.addEventListener("keydown", listen, { capture: true });
    return () =>
      window.removeEventListener("keydown", listen, { capture: true });
  }, [enabled]);
}
