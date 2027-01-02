import type { Kana } from "@/games/kana";
import type { KotobaAteSlots } from "@/games/kotoba-ate/puzzle/draft";

export type KotobaAteUnlocatedKanaView = {
  id: string;
  kana: Kana;
  placedInCurrentWord: boolean;
};

export function listUnlocatedKanaViews(
  unlocatedKana: readonly Kana[],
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
