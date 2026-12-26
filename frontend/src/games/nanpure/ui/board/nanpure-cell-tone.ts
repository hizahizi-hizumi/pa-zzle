import { playPartStyles } from "@/components/play-part-styles";
import {
  areNanpureCellsRelated,
  type NanpureBoard,
  type NanpureCell,
} from "@/games/nanpure/puzzle/board";
import { cn } from "@/lib/utils";

export const nanpureCellToneClassNames = {
  sameUnitAsSelected: playPartStyles.relatedFace,
  sameDigitAsSelected:
    "bg-[color-mix(in_oklab,var(--play-board)_82%,var(--play-own-color))]",
  selected: playPartStyles.selectedFace,
  clue: cn(playPartStyles.given, "font-semibold"),
  entered: playPartStyles.own,
  // どこにも重ならない誤りは、決まりに反してはいないので、重なりより薄くする。
  mistake: `${playPartStyles.wrong} bg-[color-mix(in_oklab,var(--play-wrong-face)_60%,var(--play-board))]`,
  conflict: `${playPartStyles.wrong} ${playPartStyles.wrongFace}`,
  selectedWrong:
    "inset-ring-3 inset-ring-[color-mix(in_oklab,var(--play-board)_50%,var(--play-own-color))]",
} as const;

export type NanpureCellTone = keyof typeof nanpureCellToneClassNames;

export const nanpureBoardFaceClassName = `rounded-lg ${playPartStyles.board}`;

/** 盤面の一部だけを描く遊び方の図では、ブロックの線になる端も見せる。 */
export const nanpureFigureOutlineClassName =
  "outline-(length:--border-width-play-rule-strong) outline-solid outline-play-rule-strong";

// 盤面の線はマスの後に重ねて引くので、輪郭が線に隠れないよう、フォーカスしたマスを線より前に出す。
export const nanpureCellFocusClassName =
  "outline-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

export type NanpureCellSelectionRelation = {
  selected: boolean;
  sameUnitAsSelected: boolean;
  sameDigitAsSelected: boolean;
};

export function getNanpureCellSelectionRelation(
  board: NanpureBoard,
  selectedCellIndex: number | null,
  cellIndex: number,
): NanpureCellSelectionRelation {
  if (selectedCellIndex === null) {
    return {
      selected: false,
      sameUnitAsSelected: false,
      sameDigitAsSelected: false,
    };
  }
  const selected = selectedCellIndex === cellIndex;
  const selectedValue = board[selectedCellIndex] ?? null;
  return {
    selected,
    sameUnitAsSelected:
      !selected && areNanpureCellsRelated(selectedCellIndex, cellIndex),
    sameDigitAsSelected:
      !selected && selectedValue !== null && board[cellIndex] === selectedValue,
  };
}

type NanpureCellToneInput = NanpureCellSelectionRelation & {
  value: NanpureCell;
  clue: boolean;
  mistake: boolean;
  conflict: boolean;
};

/** cn は後のクラスを優先するため、重なりと誤答を選択色より後に、最初からある数字の太さを最後に置く。 */
export function getNanpureCellToneClassName({
  selected,
  sameUnitAsSelected,
  sameDigitAsSelected,
  value,
  clue,
  mistake,
  conflict,
}: NanpureCellToneInput): string {
  return cn(
    sameUnitAsSelected && nanpureCellToneClassNames.sameUnitAsSelected,
    sameDigitAsSelected && nanpureCellToneClassNames.sameDigitAsSelected,
    selected && nanpureCellToneClassNames.selected,
    clue && nanpureCellToneClassNames.clue,
    !clue && value !== null && nanpureCellToneClassNames.entered,
    mistake && nanpureCellToneClassNames.mistake,
    conflict && nanpureCellToneClassNames.conflict,
    selected &&
      (mistake || conflict) &&
      nanpureCellToneClassNames.selectedWrong,
    clue && "font-semibold",
  );
}
