import type { CSSProperties } from "react";

/**
 * 夜の展示室の色。意味ごとに1つの色を持ち、地・盤面・遊び方の図はこの表から CSS 変数 `--gallery-<名前>` として読む。
 * - `wall`: 展示室の壁（地）。見出しが読める明るさの漆喰
 * - `frame`: 盤面の外枠と、マスの間の目地
 * - `dark-floor`: 照らされていない床。柱と見分けられ、照らされた床よりはっきり暗い明るさにする
 * - `lit-floor`: 照らされた床。電球の光の色
 * - `pillar` / `pillar-ink`: 光をさえぎる柱と、その数字
 * - `bulb` / `bulb-glow`: 電球と、そのまわりの光
 * - `mark-dark` / `mark-lit`: 電球を置かないと決めた印。暗い床と照らされた床のどちらでも見える濃さにする
 * - `press` / `press-lit`: 押した・重ねた・フォーカスしたマスの、床に重ねる色。暗い床には明るくする向き、照らされた床には暗くする向きに重ね、どちらでも同じくらい見分けられるようにする
 * - `violation`: 照らし合う電球と、多すぎる数字の赤
 */
/** 電球の光の色の成分。光の強さ（不透明度）を変えて使うので、成分だけを1か所に置く。 */
const bulbGlowChannels = "255 214 102";

/** 電球の光の色を、強さ（不透明度 0〜1）を決めて返す。完成演出のように光の強さを動かすときに使う。 */
export function getGalleryBulbGlow(alpha: number): string {
  return `rgb(${bulbGlowChannels} / ${alpha})`;
}

export const gallerySceneColors = {
  wall: "#e7e1d6",
  frame: "#2a2622",
  "dark-floor": "#5f6673",
  "lit-floor": "#fbe8ad",
  pillar: "#1b1815",
  "pillar-ink": "#f3eee4",
  bulb: "#ffbf2e",
  "bulb-glow": getGalleryBulbGlow(0.55),
  "mark-dark": "#c3c9d2",
  "mark-lit": "#8c7442",
  press: "rgb(255 255 255 / 0.16)",
  "press-lit": "rgb(42 38 34 / 0.16)",
  violation: "#e5383b",
} as const;

export type GallerySceneColorName = keyof typeof gallerySceneColors;

/** 表の色を CSS 変数として持たせる style。色を使う要素の一番外の要素に付ける。 */
export const gallerySceneColorStyle = Object.fromEntries(
  Object.entries(gallerySceneColors).map(([name, color]) => [
    `--gallery-${name}`,
    color,
  ]),
) as CSSProperties;
