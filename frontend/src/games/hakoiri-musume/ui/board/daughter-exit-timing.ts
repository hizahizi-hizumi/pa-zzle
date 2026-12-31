import { CLEAR_LEAD_MS } from "@/games/play-motion";

/** 娘が出口の前から、縁の切り欠きを抜けて箱の外へ出ていく時間。 */
export const DAUGHTER_EXIT_MS = 860;

/**
 * 動きを減らす設定で、出口の前に着いた娘を止めたまま見せてから、箱から消すまでの時間。消すのと同時に、箱の外へ落ちる音を鳴らす。
 */
export const REDUCED_MOTION_DAUGHTER_EXIT_MS = 450;

/** 目標が2つのとき、1つ目が抜け切ってから2つ目が抜け始めるまでの間。落ちたごとんを1つずつ聞き分けられる長さ。 */
const DAUGHTER_EXIT_SEQUENCE_GAP_MS = 150;

/** `order` 番目（0 始まり）に抜ける目標の駒が、クリアしてから抜け始めるまでの時間。目標の駒は1つずつ順に抜ける。 */
export function getDaughterExitStartMs(order: number): number {
  return (
    CLEAR_LEAD_MS + order * (DAUGHTER_EXIT_MS + DAUGHTER_EXIT_SEQUENCE_GAP_MS)
  );
}

/** `order` 番目に抜ける目標の駒が、クリアしてから抜け切って箱の外へ落ちるまでの時間。 */
export function getDaughterLandingMs(order: number): number {
  return getDaughterExitStartMs(order) + DAUGHTER_EXIT_MS;
}

/** ゆるく動き出した娘が、縁をこすって見えるまで。 */
const DAUGHTER_SCRAPE_LEAD_MS = 120;

/** `order` 番目に抜ける目標の駒が、クリアしてから出口の縁をこすって抜けていくまでの時間。 */
export function getDaughterScrapeMs(order: number): number {
  return getDaughterExitStartMs(order) + DAUGHTER_SCRAPE_LEAD_MS;
}
