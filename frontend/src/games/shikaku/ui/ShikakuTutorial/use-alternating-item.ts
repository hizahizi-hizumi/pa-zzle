import { useEffect, useState } from "react";

/** `items` を `intervalMs` ごとに順に替えながら1つ返す。並びが替わると最初から見せる。 */
export function useAlternatingItem<Item>(
  items: readonly Item[],
  intervalMs: number,
): Item | null {
  const [shown, setShown] = useState({ items, index: 0 });

  useEffect(() => {
    if (items.length < 2) {
      return;
    }
    const timer = window.setInterval(
      () =>
        setShown((current) => ({
          items,
          index: current.items === items ? current.index + 1 : 1,
        })),
      intervalMs,
    );
    return () => window.clearInterval(timer);
  }, [items, intervalMs]);

  const index = shown.items === items ? shown.index : 0;
  return items[index % items.length] ?? null;
}
