import { playRefusalNudge } from "@/lib/motion";

export function animateGivenCellRejection(
  element: HTMLElement | undefined,
): void {
  playRefusalNudge(element?.querySelector<HTMLElement>("[data-takuzu-tile]"));
}
