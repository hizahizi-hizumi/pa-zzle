import { useCallback } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import type { TapHandlers } from "@/components/touch-tap";
import type {
  ReflectionClue,
  ReflectionEntry,
} from "@/games/reflection/puzzle/laser";
import {
  DIGIT_HEIGHT_RATIO,
  getReflectionCellPx,
  getReflectionClueGridPosition,
  getReflectionClueLayout,
} from "@/games/reflection/ui/board/board-geometry";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionCueLayer } from "@/games/reflection/ui/board/ReflectionCueLayer";
import { ReflectionOutcomeMark } from "@/games/reflection/ui/board/ReflectionOutcomeMark";
import { formatReflectionEntry } from "@/games/reflection/ui/format-entry";
import { reflectionOutcomeLabels } from "@/games/reflection/ui/outcome-label";
import { cn } from "@/lib/utils";

type ReflectionClueButtonProps = {
  size: number;
  entry: ReflectionEntry;
  clue: ReflectionClue;
  laserPathShown: boolean;
  matched: boolean;
  /** 手持ちをすべて置いても合っていない。 */
  unmatchedAtEnd: boolean;
  laserResult: ReflectionClue | null;
  /** 完成した盤面で、場所を残して消える。 */
  hidden: boolean;
  disabled: boolean;
  focusable: boolean;
  focusKey: string;
  onElementChange: (key: string, element: HTMLButtonElement | null) => void;
  selectHandlers: TapHandlers;
  onFocus: (key: string) => void;
  cues?: readonly ReflectionCue[];
};

export function ReflectionClueButton({
  size,
  entry,
  clue,
  laserPathShown,
  matched,
  unmatchedAtEnd,
  laserResult,
  hidden,
  disabled,
  focusable,
  focusKey,
  onElementChange,
  selectHandlers,
  onFocus,
  cues = [],
}: ReflectionClueButtonProps) {
  const { row, column } = getReflectionClueGridPosition(size, entry);
  const { numberPx, markPx, gapPx, litTilePx, tilePx, shiftPx } =
    getReflectionClueLayout(size, entry.side);
  const laserCount = laserResult && !matched ? laserResult.distance : null;
  const faced = laserPathShown || unmatchedAtEnd;
  const facePx = laserPathShown ? litTilePx : tilePx;
  const inkClassName = faced
    ? "text-play-touch"
    : matched
      ? "text-play-done"
      : "text-play-given";
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(focusKey, element),
    [focusKey, onElementChange],
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${formatReflectionEntry(entry)} ${reflectionOutcomeLabels[clue.outcome]} ${clue.distance}マス${matched ? " 一致" : ""}`}
      aria-description={
        laserResult
          ? `今の光 ${reflectionOutcomeLabels[laserResult.outcome]} ${laserResult.distance}マス`
          : undefined
      }
      aria-pressed={laserPathShown}
      data-matched={matched}
      data-unmatched-at-end={unmatchedAtEnd || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onPointerUp={selectHandlers.onPointerUp}
      onClick={selectHandlers.onClick}
      onFocus={() => onFocus(focusKey)}
      style={{
        gridRow: row,
        gridColumn: column,
        fontSize: `calc(var(--reflection-unit) * ${numberPx / getReflectionCellPx(size)})`,
      }}
      data-clear="vanish"
      className={cn(
        "group relative min-h-0 min-w-0 touch-manipulation select-none leading-none outline-none focus-visible:z-10 disabled:cursor-default",
        hidden && "opacity-0",
      )}
    >
      {/* 重なりの順を閉じる `translate` で寄せると、数字が光の根元の下に沈む。 */}
      <span
        className="relative flex size-full flex-col items-center justify-center"
        style={{ left: `${laserPathShown ? 0 : shiftPx / numberPx}em` }}
      >
        <span
          aria-hidden="true"
          style={{
            width: `${facePx.width / numberPx}em`,
            height: `${facePx.height / numberPx}em`,
          }}
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 group-focus-visible:outline-2 group-focus-visible:outline-solid group-focus-visible:outline-play-given",
            unmatchedAtEnd
              ? "bg-play-wrong"
              : laserPathShown
                ? "bg-play-own"
                : "group-enabled:group-hover:bg-play-own/10 group-enabled:group-active:bg-play-own/20",
          )}
        />
        <ReflectionCueLayer cues={cues} place="clue" />
        {/* 光の根元が数字と記号に重ならないよう、光より上に描く。 */}
        <span
          className={cn(
            "relative top-[0.05em] z-2 leading-[0.72]",
            matched && !faced ? playPartStyles.done : playPartStyles.given,
            inkClassName,
          )}
        >
          {clue.distance}
        </span>
        <span
          style={{
            marginTop: `${gapPx / numberPx}em`,
            height: `${markPx / numberPx}em`,
          }}
          className={cn(
            "relative z-2 flex items-center gap-[0.08em]",
            inkClassName,
          )}
        >
          <span
            className="flex shrink-0"
            style={{
              width: `${markPx / numberPx}em`,
              height: `${markPx / numberPx}em`,
            }}
          >
            <ReflectionOutcomeMark outcome={clue.outcome} />
          </span>
          {laserCount !== null ? (
            <span
              aria-hidden="true"
              data-laser-count=""
              // 数字の高さを、並べる記号とそろえる。
              style={{
                fontSize: `${markPx / DIGIT_HEIGHT_RATIO / numberPx}em`,
              }}
              className={cn(
                playPartStyles.touch,
                "flex h-[0.98em] shrink-0 items-center px-[0.1em] font-sans font-semibold text-play-own leading-none",
              )}
            >
              {laserCount}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}
