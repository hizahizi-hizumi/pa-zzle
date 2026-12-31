import { measureSvgUnitsPerScreenPx, playRefusalNudge } from "@/lib/motion";

/** なぞって置こうとした数字が既にほかのマスにあることを、その数字を、載せた丸と一緒に寄せて知らせる。 */
export function animateBlockingNumber(
  boardElement: HTMLElement,
  number: number,
): void {
  for (const element of boardElement.querySelectorAll(
    `[data-number="${number}"], [data-bead="${number}"]`,
  )) {
    playRefusalNudge(element, {
      unitsPerScreenPx: measureSvgUnitsPerScreenPx(element),
    });
  }
}
