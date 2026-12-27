import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueState } from "@/games/skyscrapers/puzzle/rules";
import type {
  SkyscrapersClueView,
  SkyscrapersLotView,
} from "@/games/skyscrapers/session/city-view";

const sideNames = {
  left: "左",
  right: "右",
  top: "上",
  bottom: "下",
} as const satisfies Record<SkyscrapersSide, string>;

const clueStatePhrases = {
  open: null,
  matched: "合った",
  unmatched: "合わない",
} as const satisfies Record<SkyscrapersClueState, string | null>;

function joinPhrases(phrases: readonly (string | null)[]): string {
  return phrases.filter((phrase) => phrase !== null).join(" ");
}

export function getSkyscrapersLotAccessibleName(
  row: number,
  column: number,
  { height, memo, duplicated, visibleFromViewpoint }: SkyscrapersLotView,
): string {
  return joinPhrases([
    `${row + 1}行${column + 1}列`,
    height === null ? "空き地" : `高さ${height}`,
    memo.length === 0 ? null : `メモ ${memo.join(" ")}`,
    duplicated ? "同じ高さがある" : null,
    visibleFromViewpoint ? "見える" : null,
  ]);
}

export function getSkyscrapersClueAccessibleName({
  viewpoint: { side, index },
  clue,
  state,
}: SkyscrapersClueView): string {
  const line = side === "left" || side === "right" ? "行目" : "列目";
  return joinPhrases([
    `${index + 1}${line}の${sideNames[side]}から見える数 ${clue}`,
    clueStatePhrases[state],
  ]);
}
