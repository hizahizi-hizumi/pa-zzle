import { playRefusalNudge } from "@/lib/motion";

/** 替えられない数字には行き先が無いので、右へ1回寄せて戻す。 */
export function animateGivenCellRejection(
  element: HTMLElement | undefined,
): void {
  playRefusalNudge(element?.querySelector("[data-takuzu-tile]"), {
    toward: { x: 1, y: 0 },
  });
}
