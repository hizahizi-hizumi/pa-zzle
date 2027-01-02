import { type RefObject, useEffect, useEffectEvent } from "react";

const openLayerSelector = ["dialog", "menu"]
  .map((role) => `[role="${role}"]:not([data-state="closed"])`)
  .join(",");

/** 盤を載せている画面の上に、遊び方やメニューが開いているか。 */
function isCoveredByOpenLayer(board: HTMLElement): boolean {
  return [...document.querySelectorAll(openLayerSelector)].some(
    (layer) => !layer.contains(board),
  );
}

/** 棒を持っている間は、フォーカスが盤の外にあっても、Esc で棒を放す。 */
export function useReleaseOnEscape(
  boardRef: RefObject<HTMLElement | null>,
  holding: boolean,
  onRelease: () => void,
): void {
  const releaseOnEscape = useEffectEvent((event: KeyboardEvent) => {
    const board = boardRef.current;
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      board === null ||
      board.closest("[inert]") !== null ||
      isCoveredByOpenLayer(board)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onRelease();
  });

  useEffect(() => {
    if (!holding) {
      return;
    }
    // 盤を載せたダイアログを Esc で閉じる操作は document で受けられるので、それより先に window で受ける。
    window.addEventListener("keydown", releaseOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", releaseOnEscape, { capture: true });
  }, [holding]);
}
