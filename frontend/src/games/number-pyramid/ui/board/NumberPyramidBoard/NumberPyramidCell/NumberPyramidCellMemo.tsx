import { playPartStyles } from "@/components/play-part-styles";
import { NUMBER_PYRAMID_BASE_VALUES } from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";
import {
  isPickingNumberPyramidMemoToErase,
  type NumberPyramidMemo,
} from "@/games/number-pyramid/puzzle/state";
import { cn } from "@/lib/utils";

type NumberPyramidCellMemoProps = {
  row: number;
  memo: NumberPyramidMemo;
};

export function NumberPyramidCellMemo({
  row,
  memo,
}: NumberPyramidCellMemoProps) {
  const { numbers, draft } = memo;
  if (row === 0) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid size-[90%] grid-cols-3 grid-rows-3 place-items-center text-[28cqw] leading-none",
          playPartStyles.memo,
        )}
      >
        {NUMBER_PYRAMID_BASE_VALUES.map((value) => (
          <span key={value}>{numbers.includes(value) ? value : ""}</span>
        ))}
      </span>
    );
  }
  // 消すメモを選ぶ途中の桁は、5つ目のメモと紛れないよう、当てはまるメモの側を薄くして示す。
  const picked = isPickingNumberPyramidMemoToErase(memo) ? String(draft) : "";
  // 桁の足りない数は、候補の数と紛れないよう、続きが要ることを下線で示す。
  const written = (
    draft === null || picked !== "" ? numbers : [...numbers, draft]
  ).map((value) =>
    isPartialNumberPyramidNumber(row, value) ? `${value}_` : String(value),
  );
  const isWide = written.some((text) => text.length >= 3);
  return (
    <span
      aria-hidden="true"
      className={cn(
        isWide ? "text-[20cqw]" : "text-[28cqw]",
        "grid w-[88%] grid-cols-2 place-items-center gap-y-[6%] leading-none",
        playPartStyles.memo,
      )}
    >
      {written.map((text) => {
        const pickedLength = text.startsWith(picked) ? picked.length : 0;
        return (
          <span key={text}>
            <span className="opacity-35">{text.slice(0, pickedLength)}</span>
            {text.slice(pickedLength)}
          </span>
        );
      })}
    </span>
  );
}
