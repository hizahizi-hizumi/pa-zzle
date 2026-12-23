const EASE_OUT = "cubic-bezier(0.2, 0.7, 0.3, 1)";

function getPaths(group: Element): SVGPathElement[] {
  return [...group.querySelectorAll("path")];
}

type Timing = { delay?: number; duration: number; easing?: string };

/** 線を、書き始めから書き終わりへ引く。 */
export function drawStroke(
  group: Element,
  { delay = 0, duration, easing = EASE_OUT }: Timing,
): Animation[] {
  return getPaths(group).map((path) =>
    path.animate(
      [
        { strokeDasharray: "1 2", strokeDashoffset: "1.03" },
        { strokeDasharray: "1 2", strokeDashoffset: "0" },
      ],
      { delay, duration, easing, fill: "backwards" },
    ),
  );
}

/** 線を、書き始めの側へたぐり寄せて無くす。 */
export function pullStroke(
  group: Element,
  { delay = 0, duration, easing = "ease-in" }: Timing,
): Animation[] {
  return getPaths(group).map((path) =>
    path.animate(
      [
        { strokeDasharray: "1 2", strokeDashoffset: "0", opacity: 1 },
        { strokeDasharray: "1 2", strokeDashoffset: "1.03", opacity: 1 },
      ],
      { delay, duration, easing },
    ),
  );
}

export function animateIn(
  element: Element,
  keyframes: Keyframe[],
  { delay = 0, duration, easing = EASE_OUT }: Timing,
): Animation {
  return element.animate(keyframes, {
    delay,
    duration,
    easing,
    fill: "backwards",
  });
}
