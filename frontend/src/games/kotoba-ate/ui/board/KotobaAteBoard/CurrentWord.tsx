import type { ReactNode, Ref } from "react";
import { WordSlot } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/CurrentWord/WordSlot";
import type { KotobaAteWordSlotView } from "@/games/kotoba-ate/ui/board/word-slot-view";

type CurrentWordProps = {
  slotViews: readonly KotobaAteWordSlotView[];
  disabled: boolean;
  onPressSlot: (index: number) => void;
  renderSlotOverlay?: (index: number) => ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export function CurrentWord({
  slotViews,
  disabled,
  onPressSlot,
  renderSlotOverlay,
  ref,
}: CurrentWordProps) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label="今の言葉"
      className="grid h-(--word-height) shrink-0 grid-cols-[repeat(4,var(--cell))] text-[length:calc(var(--cell)*0.86)] leading-none"
    >
      {slotViews.map((view, index) => (
        <WordSlot
          // biome-ignore lint/suspicious/noArrayIndexKey: 場所そのものを指す。
          key={index}
          view={view}
          position={index + 1}
          disabled={disabled}
          onPress={() => onPressSlot(index)}
          overlay={renderSlotOverlay?.(index)}
        />
      ))}
    </div>
  );
}
