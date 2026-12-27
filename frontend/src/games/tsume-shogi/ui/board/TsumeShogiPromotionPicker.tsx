import { type ReactNode, useEffect, useRef } from "react";

import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TapHandlers } from "@/components/touch-tap";
import type {
  TsumeShogiPieceType,
  TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  PICKER_COLUMNS,
  PICKER_ROWS,
  placeTsumeShogiPromotionPicker,
} from "@/games/tsume-shogi/ui/board/promotion-picker-placement";
import { TsumeShogiPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

const promotedPieceTypes: Partial<
  Record<TsumeShogiPieceType, TsumeShogiPieceType>
> = {
  rook: "dragon",
  bishop: "horse",
  silver: "promSilver",
  knight: "promKnight",
  lance: "promLance",
  pawn: "promPawn",
};

type TsumeShogiPromotionPickerProps = {
  to: TsumeShogiSquare;
  pieceType: TsumeShogiPieceType;
  optionTapHandlers: { promote: TapHandlers; keep: TapHandlers };
  optionMarks?: { promote?: ReactNode; keep?: ReactNode };
  spotlit?: boolean;
};

const squarePercentOfBoard = 100 / 9;
const optionLineWidth = "var(--border-width-play-line)";
/** 隣り合う選択肢の線が二重にならないよう、線の太さだけ重ねる。 */
const optionOverlapClassName = "-ml-(--border-width-play-line)";

export function TsumeShogiPromotionPicker({
  to,
  pieceType,
  optionTapHandlers,
  optionMarks = {},
  spotlit = false,
}: TsumeShogiPromotionPickerProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const firstOptionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const group = groupRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    firstOptionRef.current?.focus();

    return () => {
      // 選んだ・やめたあとは選択肢が消えるので、フォーカスが消えたままにならないよう元の升へ戻す。
      const focusLeft =
        document.activeElement === document.body ||
        group?.contains(document.activeElement);
      if (focusLeft && previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  const placement = placeTsumeShogiPromotionPicker(to);
  const left = placement.column * squarePercentOfBoard;
  const top = placement.row * squarePercentOfBoard;
  const options = [
    {
      type: promotedPieceTypes[pieceType] ?? pieceType,
      label: "成",
      tapHandlers: optionTapHandlers.promote,
      mark: optionMarks.promote,
    },
    {
      type: pieceType,
      label: "不成",
      tapHandlers: optionTapHandlers.keep,
      mark: optionMarks.keep,
    },
  ];

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label="成・不成"
      className="absolute z-20 flex [container-type:size]"
      style={{
        // 縁の中心が升の線に重なるよう、縁の太さの半分だけ外へ広げる。
        left: `calc(${left}% - ${optionLineWidth} / 2)`,
        top: `calc(${top}% - ${optionLineWidth} / 2)`,
        width: `calc(${PICKER_COLUMNS * squarePercentOfBoard}% + ${optionLineWidth})`,
        height: `calc(${PICKER_ROWS * squarePercentOfBoard}% + ${optionLineWidth})`,
      }}
    >
      {options.map(({ type, label, tapHandlers, mark }, index) => (
        <button
          key={label}
          ref={index === 0 ? firstOptionRef : undefined}
          type="button"
          aria-label={label}
          className={cn(
            "relative flex min-w-0 flex-1 touch-manipulation flex-col items-center pb-px outline-none [--promotion-label-size:max(0.5rem,23cqh)] focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid",
            index > 0 && optionOverlapClassName,
            tsumeShogiToneClassNames.promotionOption,
            tsumeShogiToneClassNames.focusRing,
          )}
          onPointerUp={tapHandlers.onPointerUp}
          onClick={tapHandlers.onClick}
        >
          <span className="flex min-h-0 flex-1 items-center">
            <TsumeShogiPieceGlyph type={type} side="attacker" size="choice" />
          </span>
          <span
            className={cn(
              "whitespace-nowrap font-bold text-(length:--promotion-label-size) leading-none",
              tsumeShogiToneClassNames.boardLettering,
            )}
          >
            {label}
          </span>
          {mark}
        </button>
      ))}
      <TutorialSpotlight active={spotlit} className="inset-0" />
    </div>
  );
}
