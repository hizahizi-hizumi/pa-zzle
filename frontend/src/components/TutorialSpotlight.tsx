import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export const TUTORIAL_SPOTLIGHT_ATTRIBUTE = "data-tutorial-spotlight";

export const TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE = "data-tutorial-spotlight-area";

const TUTORIAL_SPOTLIGHT_AREA_COLOR_PROPERTY =
  "--tutorial-spotlight-area-color";

// SVGで塗る盤面や地を外へ敷く盤面はCSSの背景色から盤面色を取得できない。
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
