import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

const WALL_SIDE_DURATION_MS = 75;
const FLOOR_DELAY_MS = 70;
const FLOOR_DURATION_MS = 130;
const FURNITURE_DELAY_MS = 90;
const FURNITURE_DURATION_MS = 150;
const HATCH_DURATION_MS = 140;
const ERASE_DURATION_MS = 130;

const LINE_EASING = "ease-out";
const ERASE_EASING = "ease-in";
const SETTLE_EASING = "cubic-bezier(.3,.7,.3,1)";

const shown = "inset(0 0 0 0)";
const hiddenByAxis = {
  horizontal: { start: "inset(0 100% 0 0)", end: "inset(0 0 0 100%)" },
  vertical: { start: "inset(0 0 100% 0)", end: "inset(100% 0 0 0)" },
} as const;

function getHidden({ height, width }: ShikakuRectangle) {
  return hiddenByAxis[width >= height ? "horizontal" : "vertical"];
}

const fadeIn: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

const drawLine: Keyframe[] = [
  { strokeDasharray: "0 1" },
  { strokeDasharray: "1 0" },
];

const buildingParts = [
  // なぞったのと同じように、左上の角から2手に分かれて反対の角で出会う。
  {
    part: "first-wall",
    keyframes: drawLine,
    timing: { duration: WALL_SIDE_DURATION_MS },
  },
  {
    part: "second-wall",
    keyframes: drawLine,
    timing: {
      duration: WALL_SIDE_DURATION_MS,
      delay: WALL_SIDE_DURATION_MS,
      easing: LINE_EASING,
    },
  },
  {
    part: "floor",
    keyframes: fadeIn,
    timing: { duration: FLOOR_DURATION_MS, delay: FLOOR_DELAY_MS },
  },
  {
    part: "clue",
    keyframes: fadeIn,
    timing: { duration: FLOOR_DURATION_MS, delay: FLOOR_DELAY_MS },
  },
  {
    part: "opening",
    keyframes: fadeIn,
    timing: { duration: FURNITURE_DURATION_MS, delay: FURNITURE_DELAY_MS },
  },
  {
    part: "furniture",
    keyframes: [
      { opacity: 0, transform: "scale(1.25)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    timing: {
      duration: FURNITURE_DURATION_MS,
      delay: FURNITURE_DELAY_MS,
      easing: SETTLE_EASING,
    },
  },
] as const satisfies readonly {
  part: string;
  keyframes: Keyframe[];
  timing: KeyframeAnimationOptions;
}[];

/** 壁を引き、床を敷き、家具を置く。 */
export function animateBuilding(room: Element | null): void {
  for (const { part, keyframes, timing } of buildingParts) {
    for (const element of room?.querySelectorAll(
      `[data-room-part="${part}"]`,
    ) ?? []) {
      element.animate?.(keyframes, { ...timing, fill: "backwards" });
    }
  }
}

export function animateHatching(
  element: Element | null,
  rectangle: ShikakuRectangle,
): void {
  element?.animate?.(
    [{ clipPath: getHidden(rectangle).start }, { clipPath: shown }],
    { duration: HATCH_DURATION_MS, easing: LINE_EASING },
  );
}

export function animateErasing(
  element: Element | null,
  rectangle: ShikakuRectangle,
): Animation | undefined {
  return element?.animate?.(
    [{ clipPath: shown }, { clipPath: getHidden(rectangle).end }],
    { duration: ERASE_DURATION_MS, easing: ERASE_EASING, fill: "forwards" },
  );
}
