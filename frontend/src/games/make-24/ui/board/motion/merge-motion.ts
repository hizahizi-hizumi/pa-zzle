import {
  getMake24IngotRect,
  getMake24MoveTransform,
} from "@/games/make-24/ui/board/board-geometry";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 先に選んだ地金が、後に選んだ地金に触れるまでの時間。合わせる音はここに合わせる。 */
export const MERGE_CONTACT_MS = 120;
const MERGE_FADE_MS = 60;
const SETTLE_MS = 260;
export const MERGE_DURATION_MS = MERGE_CONTACT_MS + SETTLE_MS;

const visibleThenGone: Keyframe[] = [
  { opacity: 1 },
  { opacity: 1, offset: MERGE_CONTACT_MS / (MERGE_CONTACT_MS + MERGE_FADE_MS) },
  { opacity: 0 },
];

function animateLayer(
  element: Element | null,
  selector: string,
  keyframes: Keyframe[],
  timing: KeyframeAnimationOptions,
): Animation[] {
  const animation = element
    ?.querySelector(selector)
    ?.animate?.(keyframes, timing);
  return animation ? [animation] : [];
}

/** 溶けて寄っていく2つの地金。 */
export function animateMeltingIngots(
  first: HTMLElement | null,
  second: HTMLElement | null,
  firstIndex: number,
  secondIndex: number,
): void {
  if (prefersReducedMotion()) {
    return;
  }

  for (const ingot of [first, second]) {
    ingot?.animate?.(visibleThenGone, {
      duration: MERGE_CONTACT_MS + MERGE_FADE_MS,
    });
    animateLayer(
      ingot,
      "[data-ingot-molten]",
      [{ opacity: 0.15 }, { opacity: 1 }],
      { duration: MERGE_CONTACT_MS, fill: "forwards" },
    );
  }
  animateLayer(
    first,
    "[data-ingot-body]",
    [
      { transform: "translate(0, 0)" },
      {
        transform: getMake24MoveTransform(
          getMake24IngotRect(firstIndex),
          getMake24IngotRect(secondIndex),
        ),
      },
    ],
    {
      duration: MERGE_CONTACT_MS,
      easing: MOTION_EASING.exit,
      fill: "forwards",
    },
  );
}

/** 溶け合った所から現れて冷え、数が刻まれる地金。 */
export function animateMergedIngot(ingot: Element | null): Animation[] {
  if (prefersReducedMotion()) {
    return [];
  }

  const timing = {
    delay: MERGE_CONTACT_MS,
    duration: SETTLE_MS,
    fill: "backwards",
  } as const;
  return [
    ...animateLayer(
      ingot,
      "[data-ingot-body]",
      [
        { transform: "scale(1.12, 0.94)", opacity: 0 },
        { transform: "scale(1.1, 0.96)", opacity: 1, offset: 0.12 },
        { transform: "scale(0.98, 1.02)", opacity: 1, offset: 0.55 },
        { transform: "scale(1)", opacity: 1 },
      ],
      timing,
    ),
    ...animateLayer(
      ingot,
      "[data-ingot-molten]",
      [{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }],
      timing,
    ),
    ...animateLayer(
      ingot,
      "[data-ingot-number]",
      [
        { opacity: 0 },
        { opacity: 0, offset: 0.15 },
        { opacity: 1, offset: 0.5 },
        { opacity: 1 },
      ],
      timing,
    ),
  ];
}
