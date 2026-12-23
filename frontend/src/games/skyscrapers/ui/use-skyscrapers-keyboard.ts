import { type RefObject, useEffect, useEffectEvent } from "react";
import {
  getSkyscrapersKeyCommand,
  type SkyscrapersKeyCommand,
} from "@/games/skyscrapers/ui/board/keyboard-input";

type SkyscrapersKeyboardOptions = {
  areaRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  size: number;
  selectedCellIndex: number | null;
  onCommand: (command: SkyscrapersKeyCommand) => void;
};

export function useSkyscrapersKeyboard({
  areaRef,
  enabled,
  size,
  selectedCellIndex,
  onCommand,
}: SkyscrapersKeyboardOptions): void {
  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    // メニューやダイアログはプレイ画面の外へ描画されるので、そこでの操作は盤面へ流さない。
    const { target } = event;
    const targetsPlayArea =
      target === document.body ||
      (target instanceof Node && (areaRef.current?.contains(target) ?? false));
    if (
      !targetsPlayArea ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const command = getSkyscrapersKeyCommand(
      event.key,
      size,
      selectedCellIndex,
    );
    // 押し続けた数字で、建てたビルが消えては建つのを繰り返さないよう、繰り返しは選ぶマスの移動だけ受ける。
    if (command === null || (event.repeat && command.type !== "select")) {
      return;
    }
    event.preventDefault();
    onCommand(command);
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
