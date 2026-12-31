import { animateClearChange } from "@/games/play-motion";

export const SHIKAKU_BOARD_EDGE_ATTRIBUTE = "data-board-edge";

export function animateShikakuClear(container: HTMLElement): Animation[] {
  return Array.from(
    container.querySelectorAll(`[${SHIKAKU_BOARD_EDGE_ATTRIBUTE}]`),
  ).flatMap((edge) =>
    animateClearChange(
      edge,
      { outlineColor: "var(--play-rule)" },
      { outlineColor: "transparent" },
    ),
  );
}
