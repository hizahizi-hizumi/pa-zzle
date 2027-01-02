import { type RefObject, useEffect, useEffectEvent, useRef } from "react";

function releaseButtonFocus(area: HTMLElement | null): void {
  const { activeElement } = document;
  if (
    activeElement instanceof HTMLElement &&
    area?.contains(activeElement) &&
    activeElement.matches("button, a")
  ) {
    activeElement.blur();
  }
}

type ReleasedButtonFocus = {
  /** ボタンに残ったフォーカスを外す。 */
  releaseFocus: () => void;
  /** 矢印などのキーで選んだ所へ、フォーカスを移す。 */
  moveFocusByKey: (element: HTMLElement) => void;
};

/**
 * ポインターで押したボタンにフォーカスを残さない。Enter を、残ったボタンではなく決定に届けるために使う。
 *
 * メニューやダイアログは、閉じると開いたボタンへフォーカスを戻す。ポインターで開いた人はボタンを選んでいないので、戻ってきた時に外す。
 * Tab とほかのキーで選んだボタンは、そのまま Enter で押せるように残す。
 */
export function useReleasedButtonFocus(
  areaRef: RefObject<HTMLElement | null>,
  disabled: boolean,
): ReleasedButtonFocus {
  const pointedRef = useRef(false);

  function releaseFocus() {
    releaseButtonFocus(areaRef.current);
  }

  function moveFocusByKey(element: HTMLElement) {
    pointedRef.current = false;
    element.focus();
  }

  const releaseReturnedFocus = useEffectEvent(function releaseReturnedFocus() {
    if (pointedRef.current) {
      releaseFocus();
    }
  });

  useEffect(() => {
    if (disabled) {
      return;
    }
    function rememberPointer() {
      pointedRef.current = true;
    }
    function rememberTab(event: KeyboardEvent) {
      if (event.key === "Tab") {
        pointedRef.current = false;
      }
    }
    function handleFocusIn() {
      releaseReturnedFocus();
    }
    // 盤面の外へ描くメニューの中の操作も、伝わるのを止められる前に受ける。
    window.addEventListener("pointerdown", rememberPointer, true);
    window.addEventListener("keydown", rememberTab, true);
    window.addEventListener("focusin", handleFocusIn);
    return () => {
      window.removeEventListener("pointerdown", rememberPointer, true);
      window.removeEventListener("keydown", rememberTab, true);
      window.removeEventListener("focusin", handleFocusIn);
    };
  }, [disabled]);

  return { releaseFocus, moveFocusByKey };
}
