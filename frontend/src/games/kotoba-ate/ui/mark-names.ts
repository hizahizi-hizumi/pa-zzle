import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";

export const kotobaAteMarkNames = {
  exact: "場所も合っている",
  elsewhere: "場所が違う",
  absent: "入っていない",
} as const satisfies Record<KotobaAteMark, string>;

export function describeKotobaAteKana(
  kana: string,
  mark: KotobaAteMark | undefined,
): string {
  return mark === undefined ? kana : `${kana}、${kotobaAteMarkNames[mark]}`;
}
