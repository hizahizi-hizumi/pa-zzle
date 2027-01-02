import { type ReactNode, useRef } from "react";

import type { NumberPyramidSession } from "@/games/number-pyramid/session/session";
import type { NumberPyramidKeyCommand } from "@/games/number-pyramid/ui/board/keyboard-input";
import { useNumberPyramidKeyboard } from "@/games/number-pyramid/ui/use-number-pyramid-keyboard";

type ExampleKeyAreaProps = {
  session: NumberPyramidSession;
  onSelectCell: (cellIndex: number) => void;
  onCommand: (command: NumberPyramidKeyCommand) => void;
  children: ReactNode;
};

/** 遊び方には例がいくつも並ぶので、キーは触っている例の中にフォーカスがある間だけ受ける。 */
export function ExampleKeyArea({
  session,
  onSelectCell,
  onCommand,
  children,
}: ExampleKeyAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  useNumberPyramidKeyboard({
    areaRef,
    enabled: true,
    receivesUnfocused: false,
    clues: session.problem.clues,
    selectedCellIndex: session.selectedCellIndex,
    onSelectCell,
    onCommand,
  });
  return <div ref={areaRef}>{children}</div>;
}
