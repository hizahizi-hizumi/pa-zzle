import type { KotobaAteSlots } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";

export type KotobaAteUnlocatedKanaView = {
  id: string;
  kana: KotobaAteKana;
  placedInCurrentWord: boolean;
};

export function listUnlocatedKanaViews(
  unlocatedKana: readonly KotobaAteKana[],
  placed: KotobaAteSlots,
): KotobaAteUnlocatedKanaView[] {
  return unlocatedKana.map((kana, index) => {
    const order = unlocatedKana
      .slice(0, index)
      .filter((other) => other === kana).length;
    const placedCount = placed.filter((other) => other === kana).length;
    return {
      id: `${kana}${order}`,
      kana,
      placedInCurrentWord: order < placedCount,
    };
  });
}
