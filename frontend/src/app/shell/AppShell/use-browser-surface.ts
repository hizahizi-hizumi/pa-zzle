import { useEffect } from "react";

import { readCssColorRgba } from "@/lib/css-color";
import {
  afterScreenTransition,
  isScreenTransitionRunning,
} from "@/lib/screen-transition";

/** CSS の色を、theme-color として Safari でも扱える sRGB にする（背景のトークンには OKLCH もある）。 */
function toSrgb(color: string): string | null {
  if (color.startsWith("rgb")) {
    return color;
  }
  const rgba = readCssColorRgba(color);
  if (rgba === null) return null;
  const [red, green, blue] = rgba;
  return `rgb(${red}, ${green}, ${blue})`;
}

export function useBrowserSurface() {
  useEffect(() => {
    const root = document.documentElement;
    const previousBackground = root.style.backgroundColor;
    const previousBodyBackground = document.body.style.backgroundColor;
    const previousSurface = root.style.getPropertyValue("--browser-surface");
    const previousBottomSurface = root.style.getPropertyValue(
      "--browser-surface-bottom",
    );
    const existingMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    const meta = existingMeta ?? document.createElement("meta");
    const previousTheme = meta.content;
    if (!existingMeta) {
      meta.name = "theme-color";
      document.head.append(meta);
    }
    let settledColors: { top: string; bottom: string } | null = null;
    let followingFrame: number | null = null;
    let cancelSettling: (() => void) | null = null;

    function stopFollowing() {
      if (followingFrame !== null) cancelAnimationFrame(followingFrame);
      followingFrame = null;
    }

    // theme-color は CSS で動かせないので、行き来の間は、上端の帯の動いている色を写す。
    function followTopEdge() {
      followingFrame = requestAnimationFrame(() => {
        const edges = document.querySelectorAll('[data-browser-edge="top"]');
        const edge = edges[edges.length - 1];
        const color = edge && toSrgb(getComputedStyle(edge).backgroundColor);
        if (color && meta.content !== color) meta.content = color;
        followTopEdge();
      });
    }

    function update() {
      const surfaces = document.querySelectorAll<HTMLElement>(
        "[data-browser-surface]",
      );
      const surface = surfaces[surfaces.length - 1];
      if (!surface) return;
      const paint =
        surface.dataset.browserSurface === "child"
          ? (surface.firstElementChild ?? surface)
          : surface;
      const paintStyle = getComputedStyle(paint);
      const color = toSrgb(paintStyle.backgroundColor);
      if (!color) return;
      // 入力と出力の CSS 変数を分け、`html` に書き出した値が面へ継がれても再び入力として読まないようにする。
      const declaredBottom = paintStyle
        .getPropertyValue("--browser-bottom-paint")
        .trim();
      const bottomColor = (declaredBottom && toSrgb(declaredBottom)) || color;
      if (!isScreenTransitionRunning() || settledColors === null) {
        settledColors = { top: color, bottom: bottomColor };
        if (meta.content !== color) meta.content = color;
      } else if (cancelSettling === null) {
        if (meta.content !== settledColors.top)
          meta.content = settledColors.top;
        // 着いた画面が続けて次の行き来を始めることがあるので、その前に着いた画面の色を確定する。
        cancelSettling = afterScreenTransition(() => {
          cancelSettling = null;
          stopFollowing();
          update();
        });
        followTopEdge();
      }
      if (root.style.backgroundColor !== color)
        root.style.backgroundColor = color;
      if (document.body.style.backgroundColor !== color)
        document.body.style.backgroundColor = color;
      root.style.setProperty("--browser-surface", color);
      root.style.setProperty("--browser-surface-bottom", bottomColor);
      root.style.setProperty("--browser-surface-previous", settledColors.top);
      root.style.setProperty(
        "--browser-surface-bottom-previous",
        settledColors.bottom,
      );
    }

    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "data-screen-transition"],
    });
    update();
    return () => {
      observer.disconnect();
      cancelSettling?.();
      stopFollowing();
      root.style.removeProperty("--browser-surface-previous");
      root.style.removeProperty("--browser-surface-bottom-previous");
      root.style.backgroundColor = previousBackground;
      document.body.style.backgroundColor = previousBodyBackground;
      if (previousSurface)
        root.style.setProperty("--browser-surface", previousSurface);
      else root.style.removeProperty("--browser-surface");
      if (previousBottomSurface)
        root.style.setProperty(
          "--browser-surface-bottom",
          previousBottomSurface,
        );
      else root.style.removeProperty("--browser-surface-bottom");
      if (existingMeta) meta.content = previousTheme;
      else meta.remove();
    };
  }, []);
}
