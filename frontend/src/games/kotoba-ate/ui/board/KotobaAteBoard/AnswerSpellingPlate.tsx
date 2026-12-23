import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type AnswerSpellingPlateProps = {
  spelling: string;
  answerRowIndex: number;
  boardRowCount: number;
};

const PLATE_ROW_SPAN = 2;

type PlatePlacement = { rowIndex: number; rowSpan: number };

// 行の少ない盤面では、盤面からはみ出さないよう、空いた行の数に縮める。
function getPlatePlacement(
  answerRowIndex: number,
  boardRowCount: number,
): PlatePlacement {
  const below = answerRowIndex + 1;
  const roomBelow = boardRowCount - below;
  if (roomBelow < PLATE_ROW_SPAN && answerRowIndex >= PLATE_ROW_SPAN) {
    return {
      rowIndex: answerRowIndex - PLATE_ROW_SPAN,
      rowSpan: PLATE_ROW_SPAN,
    };
  }
  return roomBelow > 0
    ? { rowIndex: below, rowSpan: Math.min(PLATE_ROW_SPAN, roomBelow) }
    : { rowIndex: answerRowIndex - 1, rowSpan: 1 };
}

export const _private = { getPlatePlacement };

export function AnswerSpellingPlate({
  spelling,
  answerRowIndex,
  boardRowCount,
}: AnswerSpellingPlateProps) {
  const { rowIndex, rowSpan } = getPlatePlacement(
    answerRowIndex,
    boardRowCount,
  );
  const style = {
    "--plate-row": rowIndex,
    "--plate-span": rowSpan,
    "--spelling-length": spelling.length,
  } as CSSProperties;
  return (
    <span
      role="status"
      data-kotoba-ate-spelling
      style={style}
      className={cn(
        "absolute top-[calc(var(--plate-row)*(var(--flap-height)+var(--flap-gap)))] left-[calc(var(--label-width)+var(--flap-gap))] flex h-[calc(var(--plate-span)*(var(--flap-height)+var(--flap-gap))-var(--flap-gap))] w-(--word-width) items-center justify-center overflow-hidden whitespace-nowrap rounded-[3px] bg-[#f7f4ea] font-bold font-sans text-[#23262b] text-[length:min(calc(var(--flap-height)*0.7*var(--plate-span)),calc(var(--word-width)*0.9/var(--spelling-length)))] leading-none",
        rowIndex > answerRowIndex ? "origin-top" : "origin-bottom",
      )}
    >
      {spelling}
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/20" />
    </span>
  );
}
