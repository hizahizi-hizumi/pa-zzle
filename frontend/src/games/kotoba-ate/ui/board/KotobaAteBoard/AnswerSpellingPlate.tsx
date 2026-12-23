import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type AnswerSpellingPlateProps = {
  spelling: string;
  answerRowIndex: number;
  boardRowCount: number;
};

const PLATE_ROW_SPAN = 2;

function getPlateRowIndex(
  answerRowIndex: number,
  boardRowCount: number,
): number {
  const below = answerRowIndex + 1;
  return below + PLATE_ROW_SPAN <= boardRowCount
    ? below
    : answerRowIndex - PLATE_ROW_SPAN;
}

export const _private = { getPlateRowIndex };

export function AnswerSpellingPlate({
  spelling,
  answerRowIndex,
  boardRowCount,
}: AnswerSpellingPlateProps) {
  const plateRowIndex = getPlateRowIndex(answerRowIndex, boardRowCount);
  const style = {
    "--plate-row": plateRowIndex,
    "--plate-span": PLATE_ROW_SPAN,
    "--spelling-length": spelling.length,
  } as CSSProperties;
  return (
    <span
      role="status"
      data-kotoba-ate-spelling
      style={style}
      className={cn(
        "absolute top-[calc(var(--plate-row)*(var(--flap-height)+var(--flap-gap)))] left-[calc(var(--label-width)+var(--flap-gap))] flex h-[calc(var(--plate-span)*(var(--flap-height)+var(--flap-gap))-var(--flap-gap))] w-(--word-width) items-center justify-center overflow-hidden whitespace-nowrap rounded-[3px] bg-[#f7f4ea] font-bold font-sans text-[#23262b] text-[length:min(calc(var(--flap-height)*1.4),calc(var(--word-width)*0.9/var(--spelling-length)))] leading-none",
        plateRowIndex > answerRowIndex ? "origin-top" : "origin-bottom",
      )}
    >
      {spelling}
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/20" />
    </span>
  );
}
