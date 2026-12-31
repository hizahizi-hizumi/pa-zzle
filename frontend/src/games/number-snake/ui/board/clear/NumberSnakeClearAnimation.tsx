import type { ReactNode } from "react";

import {
  animateClearParts,
  BoardClearAnimation,
} from "@/components/BoardClearAnimation";
import { COMPLETED_NUMBER_ATTRIBUTE } from "@/games/number-snake/ui/board/clear/clear-parts";
import { animateClearChange } from "@/games/play-motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

function animateSnake(container: HTMLElement): Animation[] {
  const numbers = Array.from(
    container.querySelectorAll<SVGElement>(`[${COMPLETED_NUMBER_ATTRIBUTE}]`),
  );
  return [
    ...animateClearParts(container),
    // 胴は曲がり角でマスの中心より内側を通るので、数字は色と一緒に置き場所も胴のまん中へ寄せる。
    ...numbers.flatMap((number) =>
      animateClearChange(
        number,
        {
          fill:
            number.getAttribute(COMPLETED_NUMBER_ATTRIBUTE) === "own"
              ? "var(--play-own-color)"
              : "var(--play-touch)",
          transform: "translate(0px, 0px)",
        },
        { fill: "var(--play-touch)", transform: number.style.transform },
      ),
    ),
  ];
}

/** ばらばらの丸と線を、1匹の蛇に変えてから結果へ進める。 */
export function NumberSnakeClearAnimation({
  active,
  onComplete,
  children,
}: NumberSnakeClearAnimationProps) {
  return (
    <BoardClearAnimation
      active={active}
      onComplete={onComplete}
      animate={animateSnake}
      className="size-full"
    >
      {children}
    </BoardClearAnimation>
  );
}
