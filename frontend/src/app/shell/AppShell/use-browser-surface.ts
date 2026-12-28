import { useEffect } from "react";

import { readCssColorRgba } from "@/lib/css-color";
import {
  afterScreenTransition,
  isScreenTransitionRunning,
} from "@/lib/screen-transition";
import "@/app/shell/AppShell/use-browser-surface.css";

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

const RGB_PATTERN = /^rgba?\((\d+), (\d+), (\d+)/;

function readChannels(color: string): number[] | null {
  return (
    RGB_PATTERN.exec(toSrgb(color) ?? "")
      ?.slice(1)
      .map(Number) ?? null
  );
}

/** 斜めの明暗のある画面では、上端のほとんどが濃い側になるので、その色を返す。 */
function readTopColor(surface: HTMLElement, groundColor: string): string {
  const split = surface.parentElement?.querySelector(
    ":scope > [data-play-ground-split]",
  );
  const shade = split && readChannels(getComputedStyle(split).color);
  const ground = readChannels(groundColor);
  if (!shade || !ground) return groundColor;
  const [red, green, blue] = ground.map((channel, index) =>
    Math.round((channel * (shade[index] ?? 255)) / 255),
  );
  return `rgb(${red}, ${green}, ${blue})`;
}

// ルートの変数を書くと、同じ値でも画面全体のスタイルが計算し直される。
function setRootProperty(name: string, value: string): void {
  const { style } = document.documentElement;
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
}

const VARIES_ATTRIBUTE = "data-browser-surface-varies";
// 色を替えた後の body に付け、端の帯と背景をじわっと替える。
const REPAINTED_ATTRIBUTE = "data-browser-surface-repainted";

function listBrowserEdges(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-browser-edge]"),
  );
}

function clearRepaint() {
  document.body.removeAttribute(REPAINTED_ATTRIBUTE);
  for (const edge of listBrowserEdges())
    edge.style.removeProperty("background-color");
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
    let paintedSurface: HTMLElement | null = null;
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

    function paintGround(color: string) {
      if (root.style.backgroundColor !== color)
        root.style.backgroundColor = color;
      if (document.body.style.backgroundColor !== color)
        document.body.style.backgroundColor = color;
    }

    // 操作に合わせて色の変わる画面では、変わるたびにルートの変数を書くと画面全体の計算が重なって操作が止まるので、変数は書かず、背景と端の帯とテーマ色を直接書く。
    function repaintSameSurface(color: string) {
      if (isScreenTransitionRunning() || color === settledColors?.bottom)
        return;
      // 画面に着いたときから付けると、行き来の間に端の帯の色を替える動きを打ち消す。
      document.body.setAttribute(REPAINTED_ATTRIBUTE, "");
      settledColors = { top: color, bottom: color };
      if (meta.content !== color) meta.content = color;
      paintGround(color);
      for (const edge of listBrowserEdges()) edge.style.backgroundColor = color;
    }

    function update() {
      const surfaces = document.querySelectorAll<HTMLElement>(
        "[data-browser-surface]",
      );
      const surface = surfaces[surfaces.length - 1];
      if (!surface) return;
      // 覆う画面が無くなったら、壁そのものの色を読めるよう、先に外す。
      const isCovering = surfaces.length > 1;
      if (!isCovering) root.style.removeProperty("--browser-surface-cover");
      const paint =
        surface.dataset.browserSurface === "child"
          ? (surface.firstElementChild ?? surface)
          : surface;
      const color = toSrgb(getComputedStyle(paint).backgroundColor);
      if (!color) return;
      if (
        surface === paintedSurface &&
        !isCovering &&
        surface.hasAttribute(VARIES_ATTRIBUTE)
      ) {
        repaintSameSurface(color);
        return;
      }
      if (surface !== paintedSurface) {
        paintedSurface = surface;
        clearRepaint();
      }
      const topColor = readTopColor(surface, color);
      if (!isScreenTransitionRunning() || settledColors === null) {
        settledColors = { top: topColor, bottom: color };
        if (meta.content !== topColor) meta.content = topColor;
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
      paintGround(color);
      setRootProperty("--browser-surface", topColor);
      if (isCovering) setRootProperty("--browser-surface-cover", color);
      setRootProperty("--browser-surface-bottom", color);
      setRootProperty("--browser-surface-previous", settledColors.top);
      setRootProperty(
        "--browser-surface-bottom-previous",
        settledColors.bottom,
      );
    }

    const observer = new MutationObserver(update);
    // 色の変わる画面は、要素を入れ替えると画面全体の計算がやり直されるので、属性の値で色の変化を知らせる。
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [VARIES_ATTRIBUTE],
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "data-screen-transition"],
    });
    update();
    return () => {
      observer.disconnect();
      cancelSettling?.();
      stopFollowing();
      clearRepaint();
      root.style.removeProperty("--browser-surface-cover");
      root.style.removeProperty("--browser-surface-previous");
      root.style.removeProperty("--browser-surface-bottom-previous");
      root.style.backgroundColor = previousBackground;
      document.body.style.backgroundColor = previousBodyBackground;
      if (previousSurface)
        setRootProperty("--browser-surface", previousSurface);
      else root.style.removeProperty("--browser-surface");
      if (previousBottomSurface)
        setRootProperty("--browser-surface-bottom", previousBottomSurface);
      else root.style.removeProperty("--browser-surface-bottom");
      if (existingMeta) meta.content = previousTheme;
      else meta.remove();
    };
  }, []);
}
