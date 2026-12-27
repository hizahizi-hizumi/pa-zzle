import { type RefObject, useEffect, useEffectEvent } from "react";

type AreaKeyDownOptions = {
  areaRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** 開いた直後のように、どこにもフォーカスが無いときのキーも受ける。 */
  receivesUnfocused: boolean;
  onKeyDown: (event: KeyboardEvent) => void;
};

/** 修飾キーの付かないキーを、`areaRef` の中にフォーカスがある間だけ受ける。 */
export function useAreaKeyDown({
  areaRef,
  enabled,
  receivesUnfocused,
  onKeyDown,
}: AreaKeyDownOptions): void {
  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    // メニューやダイアログはプレイ画面の外へ描画されるので、そこでの操作は盤面へ流さない。
    const { target } = event;
    const targetsArea =
      (receivesUnfocused && target === document.body) ||
      (target instanceof Node && (areaRef.current?.contains(target) ?? false));
    if (
      targetsArea &&
      !event.defaultPrevented &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    ) {
      onKeyDown(event);
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    function listen(event: KeyboardEvent) {
      handleKeyDown(event);
    }
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [enabled]);
}
