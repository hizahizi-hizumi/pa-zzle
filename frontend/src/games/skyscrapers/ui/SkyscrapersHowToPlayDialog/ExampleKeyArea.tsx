import { type ReactNode, useRef } from "react";
import type { SkyscrapersKeyCommand } from "@/games/skyscrapers/ui/board/keyboard-input";
import { SKYSCRAPERS_EXAMPLE_SIZE } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import { useHeightKeys } from "@/games/skyscrapers/ui/use-height-keys";

type ExampleKeyAreaProps = {
  enabled: boolean;
  onCommand: (command: SkyscrapersKeyCommand) => void;
  children: ReactNode;
};

/** 遊び方には例がいくつも並ぶので、キーは触っている例の中にフォーカスがある間だけ受ける。 */
export function ExampleKeyArea({
  enabled,
  onCommand,
  children,
}: ExampleKeyAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  useHeightKeys({
    areaRef,
    enabled,
    receivesUnfocused: false,
    size: SKYSCRAPERS_EXAMPLE_SIZE,
    onCommand,
  });
  return (
    <div ref={areaRef} className="max-w-full">
      {children}
    </div>
  );
}
