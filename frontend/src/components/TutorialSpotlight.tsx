import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export const TUTORIAL_SPOTLIGHT_ATTRIBUTE = "data-tutorial-spotlight";

export const TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE = "data-tutorial-spotlight-area";

const TUTORIAL_SPOTLIGHT_AREA_COLOR_PROPERTY =
  "--tutorial-spotlight-area-color";

/**
 * 覆う範囲の盤面の色を、`TutorialFocusScrim` に渡す style。覆いはこの色で盤面を薄める。
 * 盤面の色を CSS の地で塗っていない盤面部品（SVG で塗る、盤面の要素の外に敷く）が、範囲の印の付いた要素かその祖先に付ける。
 */
export function getTutorialSpotlightAreaColorStyle(
  color: string,
): CSSProperties {
  return { [TUTORIAL_SPOTLIGHT_AREA_COLOR_PROPERTY]: color } as CSSProperties;
}

export function readTutorialSpotlightAreaColor(
  element: HTMLElement,
): string | null {
  const color = getComputedStyle(element)
    .getPropertyValue(TUTORIAL_SPOTLIGHT_AREA_COLOR_PROPERTY)
    .trim();
  return color === "" ? null : color;
}

type TutorialSpotlightProps = {
  active: boolean;
  className: string;
};

export function TutorialSpotlight({
  active,
  className,
}: TutorialSpotlightProps) {
  if (!active) {
    return null;
  }
  return (
    <span
      aria-hidden="true"
      {...{ [TUTORIAL_SPOTLIGHT_ATTRIBUTE]: "" }}
      className={cn("pointer-events-none absolute", className)}
    />
  );
}
