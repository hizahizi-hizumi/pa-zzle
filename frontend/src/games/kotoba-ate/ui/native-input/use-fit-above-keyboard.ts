import { type RefObject, useEffect } from "react";

/** これより狭まったら、端末のキーボードが出たとみなす。アドレスバーの伸び縮みでは狭まらない高さ。 */
const KEYBOARD_MIN_HEIGHT_PX = 120;

/** 端末のキーボードが出ている間、画面を、キーボードの上に見えている範囲へ収める。 */
export function useFitAboveKeyboard(
  areaRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    const area = areaRef.current;
    if (!viewport || !area) {
      return;
    }
    function fitArea() {
      if (!viewport || !area) {
        return;
      }
      const covered =
        window.innerHeight - viewport.height >= KEYBOARD_MIN_HEIGHT_PX;
      area.style.minHeight = covered ? "0" : "";
      area.style.bottom = covered ? "auto" : "";
      area.style.height = covered ? `${viewport.height}px` : "";
      area.style.top = covered ? `${viewport.offsetTop}px` : "";
    }
    fitArea();
    viewport.addEventListener("resize", fitArea);
    viewport.addEventListener("scroll", fitArea);
    return () => {
      viewport.removeEventListener("resize", fitArea);
      viewport.removeEventListener("scroll", fitArea);
      area.removeAttribute("style");
    };
  }, [areaRef]);
}
