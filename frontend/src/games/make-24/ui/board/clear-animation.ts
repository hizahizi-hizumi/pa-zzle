import { animateClearParts } from "@/components/BoardClearAnimation";
import {
  PROVISIONAL_INK_COLOR,
  UNREACHED_TARGET_COLOR,
} from "@/games/make-24/ui/make-24-tone";
import { animateClearChange } from "@/games/play-motion";

export function animateFormulaClear(container: HTMLElement): Animation[] {
  function changeParts(selector: string, from: Keyframe): Animation[] {
    return Array.from(container.querySelectorAll(selector)).flatMap((part) =>
      // 終わりの姿は、24ができたときのクラスとスタイルが決める。
      animateClearChange(part, from, {}),
    );
  }
  return [
    ...animateClearParts(container),
    ...changeParts("[data-cleared-shift]", { translate: "0 0" }),
    ...changeParts("[data-formula-target]", { color: UNREACHED_TARGET_COLOR }),
    ...changeParts("[data-supplied-close]", { color: PROVISIONAL_INK_COLOR }),
  ];
}
