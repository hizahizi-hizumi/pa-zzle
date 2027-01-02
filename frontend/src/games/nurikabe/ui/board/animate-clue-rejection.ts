import { playRefusalNudge } from "@/lib/motion";

/** 数字を押しただけでは行こうとした向きが無いので、ほかの動きと同じ左から右へ寄せる。 */
export function animateClueRejection(
  element: Element | null,
): Animation | null {
  return playRefusalNudge(element, { toward: { x: 1, y: 0 } });
}
