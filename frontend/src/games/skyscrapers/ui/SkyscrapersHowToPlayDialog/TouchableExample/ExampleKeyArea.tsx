import { type ReactNode, useRef } from "react";
import {
  type SkyscrapersKeyCommand,
  skyscrapersArrowKeys,
} from "@/games/skyscrapers/ui/board/keyboard-input";
import { SKYSCRAPERS_EXAMPLE_SIZE } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import { useAreaKeyDown } from "@/games/skyscrapers/ui/use-area-key-down";
import { useHeightKeys } from "@/games/skyscrapers/ui/use-height-keys";

type ExampleKeyAreaProps = {
  onCommand: (command: SkyscrapersKeyCommand) => void;
  /** 盤面の外で矢印キーを受けたとき。盤面は、自分の中の矢印キーを自分で受ける。 */
  onArrowKey?: (key: string) => void;
  children: ReactNode;
};

/** 遊び方には例がいくつも並ぶので、キーは触っている例の中にフォーカスがある間だけ受ける。 */
export function ExampleKeyArea({
  onCommand,
  onArrowKey,
  children,
}: ExampleKeyAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  useHeightKeys({
    areaRef,
    enabled: true,
    receivesUnfocused: false,
    size: SKYSCRAPERS_EXAMPLE_SIZE,
    onCommand,
  });
  useAreaKeyDown({
    areaRef,
    enabled: onArrowKey !== undefined,
    receivesUnfocused: false,
    onKeyDown(event) {
      if (skyscrapersArrowKeys.some(({ key }) => key === event.key)) {
        event.preventDefault();
        onArrowKey?.(event.key);
      }
    },
  });
  return (
    <div ref={areaRef} className="max-w-full">
      {children}
    </div>
  );
}
