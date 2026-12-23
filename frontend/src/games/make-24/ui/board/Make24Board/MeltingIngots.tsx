import { useLayoutEffect, useRef } from "react";

import type { Make24Operation } from "@/games/make-24/play/press";
import {
  getMake24IngotRect,
  getMake24RectStyle,
} from "@/games/make-24/ui/board/board-geometry";
import { Make24Ingot } from "@/games/make-24/ui/board/Make24Ingot";
import { animateMeltingIngots } from "@/games/make-24/ui/board/motion/merge-motion";

type MeltingIngotsProps = {
  operation: Extract<Make24Operation, { type: "combined" }>;
};

/** 合わせた2つの札は盤面からすぐ無くなるので、寄っていく姿だけを上に重ねて描く。 */
export function MeltingIngots({ operation }: MeltingIngotsProps) {
  const firstRef = useRef<HTMLSpanElement>(null);
  const secondRef = useRef<HTMLSpanElement>(null);
  const { firstIndex, secondIndex, firstCard, secondCard } = operation;

  useLayoutEffect(() => {
    animateMeltingIngots(
      firstRef.current,
      secondRef.current,
      firstIndex,
      secondIndex,
    );
  }, [firstIndex, secondIndex]);

  return (
    <div aria-hidden="true" className="pointer-events-none">
      <span
        ref={secondRef}
        className="absolute opacity-0"
        style={getMake24RectStyle(getMake24IngotRect(secondIndex))}
      >
        <Make24Ingot card={secondCard} tone="silver" />
      </span>
      <span
        ref={firstRef}
        className="absolute opacity-0"
        style={getMake24RectStyle(getMake24IngotRect(firstIndex))}
      >
        <Make24Ingot card={firstCard} tone="hot" />
      </span>
    </div>
  );
}
