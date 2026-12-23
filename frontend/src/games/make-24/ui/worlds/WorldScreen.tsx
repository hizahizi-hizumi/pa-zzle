import { type ComponentProps, useMemo, useRef } from "react";

import { useTouchTap } from "@/components/touch-tap";
import { useMake24Keyboard } from "@/games/make-24/ui/board/use-make-24-keyboard";
import type { Make24Play } from "@/games/make-24/ui/Make24Play";
import { useWorldProps } from "@/games/make-24/ui/worlds/use-world-props";
import { WorldFrame } from "@/games/make-24/ui/worlds/WorldFrame";
import { WorldButtonsContext } from "@/games/make-24/ui/worlds/world-context";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";

type WorldScreenProps = {
  world: Make24World;
  play: ComponentProps<typeof Make24Play>;
};

export function WorldScreen({ world, play }: WorldScreenProps) {
  const {
    cards,
    selection,
    operation,
    progress,
    onPressCard,
    onPressOperator,
    onClearSelection,
    onUndo,
    onClearAnimationComplete,
  } = play;
  const { ground, Backdrop, Board } = world;
  const playAreaRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { getTapHandlers } = useTouchTap();
  const worldProps = useWorldProps({
    cards,
    selection,
    operation,
    progress,
    onPressCard,
    onPressOperator,
    onClearComplete: onClearAnimationComplete,
  });
  const shortcuts = useMemo(
    () => ({ areaRef: playAreaRef, onClearSelection, onUndo }),
    [onClearSelection, onUndo],
  );
  useMake24Keyboard({
    boardRef,
    cards,
    selecting: selection !== null,
    interactionDisabled: !worldProps.enabled,
    shortcuts,
    onPressCard,
    onPressOperator,
  });

  return (
    <WorldFrame
      ref={playAreaRef}
      ground={ground}
      backdrop={Backdrop && <Backdrop {...worldProps} />}
      play={play}
    >
      <WorldButtonsContext
        value={{
          cards,
          selection,
          enabled: worldProps.enabled,
          onPressCard,
          onPressOperator,
          getTapHandlers,
        }}
      >
        <div ref={boardRef} className="contents">
          <Board {...worldProps} />
        </div>
      </WorldButtonsContext>
    </WorldFrame>
  );
}
