import { playPartStyles } from "@/components/play-part-styles";
import {
  areNanpureCellsRelated,
  type NanpureBoard,
  type NanpureCell,
} from "@/games/nanpure/puzzle/board";
import { cn } from "@/lib/utils";

export const nanpureCellToneClassNames = {
  sameUnitAsSelected: playPartStyles.relatedFace,
  /** 選んだマスはへこみで、同じ数字のマスはへこみの無い同じ色で見せる。 */
  sameDigitAsSelected:
    "bg-play-selected [--play-own-color:var(--play-own-on-selected)]",
  selected: playPartStyles.selectedFace,
  clue: playPartStyles.given,
  entered: playPartStyles.own,
  conflict: `${playPartStyles.wrongFace} ${playPartStyles.onFilledFace}`,
  conflictingClue: playPartStyles.wrong,
  // どこにも重ならない誤りは、決まりに反してはいないので、重なりより薄くする。
  mistake: `${playPartStyles.wrong} font-medium bg-[color-mix(in_oklab,var(--play-wrong)_18%,var(--play-touch))]`,
  selectedWrong: "inset-ring-3 inset-ring-play-selected",
  /** 選択の面の上では、間違いの色のままだと字が沈む。 */
  selectedConflictingClue:
    "text-[color-mix(in_oklab,var(--play-wrong)_75%,black)]",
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

/** cn は後のクラスを優先するため、重なりと誤答を選択色より後に置く。重なった最初からある数字は、変えられないので面を塗らない。 */
export function getNanpureCellToneClassName({
  selected,
  sameUnitAsSelected,
  sameDigitAsSelected,
  value,
  clue,
  mistake,
  conflict,
}: NanpureCellToneInput): string {
  const conflictingClue = clue && conflict;
  const wrongEntry = !clue && (mistake || conflict);
  return cn(
    sameUnitAsSelected && nanpureCellToneClassNames.sameUnitAsSelected,
    sameDigitAsSelected &&
      !conflictingClue &&
      nanpureCellToneClassNames.sameDigitAsSelected,
    selected && nanpureCellToneClassNames.selected,
    clue && nanpureCellToneClassNames.clue,
    !clue && value !== null && nanpureCellToneClassNames.entered,
    conflictingClue && nanpureCellToneClassNames.conflictingClue,
    conflictingClue &&
      selected &&
      nanpureCellToneClassNames.selectedConflictingClue,
    wrongEntry &&
      (conflict
        ? nanpureCellToneClassNames.conflict
        : nanpureCellToneClassNames.mistake),
    wrongEntry && selected && nanpureCellToneClassNames.selectedWrong,
  );
}
