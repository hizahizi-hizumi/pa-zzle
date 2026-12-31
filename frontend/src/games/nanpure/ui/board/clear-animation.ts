import { animateClearChange } from "@/games/play-motion";

/** 解き終えると、選んだマスの面を消し、最初からある数字も入れた数字と同じ色と太さに替え、結果へ移るまで残す。 */
export const clearedCellClassName =
  "group-data-cleared/clear:bg-transparent group-data-cleared/clear:font-medium group-data-cleared/clear:text-play-own group-data-cleared/clear:[--play-own-color:inherit]";

/**
 * 解き終えると消す物に付ける。
 * チュートリアルの導入では、解き終えていない盤でも演出を流すので、必ず消える `data-clear="vanish"` は付けない。
 */
export const clearedAwayProps = { "data-cleared-away": "" };
export const clearedAwayClassName = "group-data-cleared/clear:opacity-0";

export type NanpureSelectionFace = "related" | "selected";

const selectionFaceColors = {
  related: "var(--play-related)",
  selected: "var(--play-selected)",
} as const satisfies Record<NanpureSelectionFace, string>;

function animateCell(cell: HTMLElement): Animation[] {
  const face = cell.dataset.selectionFace as NanpureSelectionFace | undefined;
  const clue = cell.querySelector('[data-nanpure-digit="clue"]') !== null;
  if (face === undefined && !clue) {
    return [];
  }
  const enteredColor =
    face === "selected"
      ? "var(--play-own-on-selected)"
      : "var(--play-own-color)";
  return animateClearChange(
    cell,
    {
      backgroundColor:
        face === undefined ? "transparent" : selectionFaceColors[face],
      ...(clue
        ? {
            color: "var(--play-given)",
            fontWeight: "var(--font-weight-semibold)",
          }
        : { color: enteredColor }),
    },
    {},
  );
}

/** 終わりの姿は、解き終えたときのクラスが決める。 */
export function animateNanpureClear(container: HTMLElement): Animation[] {
  return [
    ...Array.from(
      container.querySelectorAll<HTMLElement>("[data-nanpure-cell]"),
    ).flatMap(animateCell),
    ...Array.from(container.querySelectorAll("[data-cleared-away]")).flatMap(
      (part) => animateClearChange(part, { opacity: 1 }, {}),
    ),
  ];
}
