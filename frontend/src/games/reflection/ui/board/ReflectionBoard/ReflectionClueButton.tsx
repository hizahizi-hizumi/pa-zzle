import { useCallback } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TapHandlers } from "@/components/touch-tap";
import type {
  ReflectionClue,
  ReflectionEntry,
  ReflectionSide,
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
import {
  reflectionLightClassNames,
  reflectionOutcomeToneClassNames,
} from "@/games/reflection/ui/reflection-tone";
import { cn } from "@/lib/utils";

const outsideLaserCountClassNames = {
  top: "bottom-full pb-[0.1em]",
  bottom: "top-full pt-[0.1em]",
} as const satisfies Partial<Record<ReflectionSide, string>>;

type ReflectionClueButtonProps = {
  size: number;
  entry: ReflectionEntry;
  clue: ReflectionClue;
  laserPathShown: boolean;
  matched: boolean;
  laserResult: ReflectionClue | null;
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
  laserResult,
  disabled,
  focusable,
  focusKey,
  onElementChange,
  selectHandlers,
  onFocus,
  cues = [],
}: ReflectionClueButtonProps) {
  const { row, column } = getReflectionClueGridPosition(size, entry);
  const { numberPx, markPx, gapPx, tilePx, shiftPx } = getReflectionClueLayout(
    size,
    entry.side,
  );
  const laserCount = laserResult && !matched ? laserResult.distance : null;
  const outsideCountClassName =
    entry.side === "top" || entry.side === "bottom"
      ? outsideLaserCountClassNames[entry.side]
      : null;
  const insideLaserCount = outsideCountClassName === null ? laserCount : null;
  const spotlit = cues.some((cue) => cue.kind === "spotlight");
  // 記号と入れ替わる数字を、記号と同じ高さに見せる。
  const laserCountStyle = {
    fontSize: `${markPx / DIGIT_HEIGHT_RATIO / numberPx}em`,
  };
  const numberClassName = laserPathShown
    ? cn(playPartStyles.given, "text-play-touch")
    : matched
      ? playPartStyles.done
      : playPartStyles.given;
  const markClassName = laserPathShown
    ? "text-play-touch"
    : matched
      ? "text-play-done"
      : reflectionOutcomeToneClassNames[clue.outcome];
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
      className="group relative min-h-0 min-w-0 touch-manipulation select-none leading-none outline-none focus-visible:z-10 disabled:cursor-default"
    >
      <span
        className="relative flex size-full flex-col items-center justify-center"
        style={{ translate: `${shiftPx / numberPx}em 0` }}
      >
        <span
          aria-hidden="true"
          style={{
            width: `${tilePx.width / numberPx}em`,
            height: `${tilePx.height / numberPx}em`,
          }}
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 group-focus-visible:outline-2 group-focus-visible:outline-solid group-focus-visible:outline-play-given",
            laserPathShown
              ? reflectionLightClassNames.entryFace
              : "group-enabled:group-hover:bg-play-own/10 group-enabled:group-active:bg-play-own/20",
          )}
        />
        <ReflectionCueLayer cues={cues} place="clue" />
        {/* 光の根元が数字と記号に重ならないよう、光より上に描く。 */}
        <span
          className={cn(
            "relative top-[0.05em] z-2 leading-[0.72]",
            numberClassName,
          )}
        >
          {clue.distance}
        </span>
        {/* 一致や光路の変化で記号の位置が動かないよう、記号の場所を残して数字を重ねる。 */}
        <span
          style={{
            marginTop: `${gapPx / numberPx}em`,
            width: `${markPx / numberPx}em`,
            height: `${markPx / numberPx}em`,
          }}
          className={cn("relative z-2 flex", markClassName)}
        >
          <span
            className={cn(
              "flex size-full",
              insideLaserCount !== null && "invisible",
            )}
          >
            <ReflectionOutcomeMark outcome={clue.outcome} />
          </span>
          {insideLaserCount !== null ? (
            <span
              aria-hidden="true"
              data-laser-count=""
              style={laserCountStyle}
              className={cn(
                "absolute top-1/2 left-1/2 flex h-[0.98em] -translate-1/2 items-center px-[0.22em] font-sans font-semibold tabular-nums leading-none",
                reflectionLightClassNames.countOnEntryFace,
              )}
            >
              {insideLaserCount}
            </span>
          ) : null}
        </span>
        {laserCount !== null && outsideCountClassName !== null ? (
          <span
            aria-hidden="true"
            data-laser-count=""
            style={laserCountStyle}
            className={cn(
              "pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 font-sans font-semibold tabular-nums leading-none",
              outsideCountClassName,
              reflectionLightClassNames.countOnGround,
            )}
          >
            {laserCount}
            <TutorialSpotlight active={spotlit} className="inset-0" />
          </span>
        ) : null}
      </span>
    </button>
  );
}
