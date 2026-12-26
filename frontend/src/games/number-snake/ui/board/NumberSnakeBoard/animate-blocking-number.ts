import {
  listNumberElements,
  type NumberElement,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-elements";
import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const shakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "ease-out",
};

function getShakeKeyframes(toLength: NumberElement["toLength"]): Keyframe[] {
  return [
    { transform: "none" },
    { transform: `translateX(${toLength(-0.09)})` },
    { transform: `translateX(${toLength(0.09)})` },
    { transform: `translateX(${toLength(-0.05)})` },
    { transform: "none" },
  ];
}

/** なぞって置こうとした数字が既にほかのマスにあることを、その数字を揺らして知らせる。 */
export function animateBlockingNumber(
  boardElement: HTMLElement,
  number: number,
): void {
  for (const { element, toLength } of listNumberElements(boardElement, number, {
    movesConnected: true,
  })) {
    playRejectionShake(element, getShakeKeyframes(toLength), shakeTiming);
  }
}
