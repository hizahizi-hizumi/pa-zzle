import { playPartStyles } from "@/components/play-part-styles";
import {
  areNanpureCellsRelated,
  type NanpureBoard,
  type NanpureCell,
} from "@/games/nanpure/puzzle/board";
import { cn } from "@/lib/utils";

export const nanpureCellToneClassNames = {
  sameUnitAsSelected: playPartStyles.relatedFace,
  sameDigitAsSelected: "bg-play-own/18",
  selected: playPartStyles.selectedFace,
  clue: playPartStyles.given,
  entered: playPartStyles.own,
  wrong: `${playPartStyles.wrongFace} ${playPartStyles.onFilledFace}`,
  selectedWrong: "inset-ring-3 inset-ring-play-selected",
} as const;

export type NanpureCellTone = keyof typeof nanpureCellToneClassNames;

/** 盤面の端もブロックの端なので、ブロックの線で囲む。 */
export const nanpureBoardOutlineClassName =
  "outline-(length:--border-width-play-rule-strong) outline-solid outline-play-rule-strong outline-offset-[calc(var(--border-width-play-rule-strong)/-2)]";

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

/** cn は後のクラスを優先するため、重なりと誤答を選択色より後に置く。 */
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
    (mistake || conflict) && nanpureCellToneClassNames.wrong,
    selected &&
      (mistake || conflict) &&
      nanpureCellToneClassNames.selectedWrong,
  );
}
