import type { RefObject } from "react";
import {
  getSkyscrapersKeyCommand,
  type SkyscrapersKeyCommand,
} from "@/games/skyscrapers/ui/board/keyboard-input";
import { useAreaKeyDown } from "@/games/skyscrapers/ui/use-area-key-down";

type HeightKeysOptions = {
  areaRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  receivesUnfocused: boolean;
  size: number;
  onCommand: (command: SkyscrapersKeyCommand) => void;
};

export function useHeightKeys({
  size,
  onCommand,
  ...area
}: HeightKeysOptions): void {
  useAreaKeyDown({
    ...area,
    onKeyDown(event) {
      const command = getSkyscrapersKeyCommand(event.key, size);
      // 押し続けた数字で、建てたビルが消えては建つのを繰り返さない。
      if (command === null || event.repeat) {
        return;
      }
      event.preventDefault();
      onCommand(command);
    },
  });
}
