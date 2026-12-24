import { useCallback } from "react";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TapHandlers } from "@/components/touch-tap";
import type {
  ReflectionClue,
  ReflectionEntry,
  ReflectionSide,
} from "@/games/reflection/puzzle/laser";
import { getReflectionClueGridPosition } from "@/games/reflection/ui/board/board-geometry";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionCueLayer } from "@/games/reflection/ui/board/ReflectionCueLayer";
import { ReflectionOutcomeMark } from "@/games/reflection/ui/board/ReflectionOutcomeMark";
import { formatReflectionEntry } from "@/games/reflection/ui/format-entry";
import { reflectionOutcomeLabels } from "@/games/reflection/ui/outcome-label";
import {
  reflectionOutcomeToneClassNames,
  reflectionToneClassNames,
} from "@/games/reflection/ui/reflection-tone";
import { cn } from "@/lib/utils";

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

const outsideLaserCountClassNames = {
  top: "bottom-full pb-[0.1em]",
  bottom: "top-full pt-[0.1em]",
} as const satisfies Partial<Record<ReflectionSide, string>>;

const MARK_ROW_HEIGHT =
  "h-[min(max(calc(var(--reflection-unit)*0.26),0.4375rem),calc(var(--reflection-unit)*0.3),1rem)]";

const clueMatchSurfaceInsetClassNames = {
  top: "inset-x-[10%] -inset-y-[5%]",
  bottom: "inset-x-[10%] -inset-y-[5%]",
  left: "inset-y-[10%] -inset-x-[5%]",
  right: "inset-y-[10%] -inset-x-[5%]",
} as const satisfies Record<ReflectionSide, string>;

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
  const laserCount = laserResult && !matched ? laserResult.distance : null;
  const outsideCountClassName =
    entry.side === "top" || entry.side === "bottom"
      ? outsideLaserCountClassNames[entry.side]
      : null;
  const insideLaserCount = outsideCountClassName === null ? laserCount : null;
  const spotlit = cues.some((cue) => cue.kind === "spotlight");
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
      style={{ gridRow: row, gridColumn: column }}
      className={cn(
        "group relative flex min-h-0 min-w-0 touch-manipulation select-none flex-col items-center justify-center gap-[calc(var(--reflection-unit)*0.05)] leading-none text-foreground outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-foreground/70 disabled:cursor-default",
        // 合った数字は一致の地の色で応える。ボタンの地も変えると、一致の地の外へはみ出して見える。
        !matched &&
          "focus-visible:bg-accent/70 enabled:hover:bg-accent/50 enabled:active:bg-accent",
      )}
    >
      {/* 一致や光路の変化で記号の位置が動かないよう、行の要素を出し入れしない。 */}
      <span
        aria-hidden="true"
        data-clue-match-surface=""
        className={cn(
          "pointer-events-none absolute",
          clueMatchSurfaceInsetClassNames[entry.side],
          reflectionToneClassNames.clueMatchSurface,
          reflectionToneClassNames.clueMatchSurfaceInteractive,
          !matched && "invisible",
        )}
      />
      {}
      <ReflectionCueLayer
        cues={cues}
        place={
          entry.side === "left" || entry.side === "right"
            ? "row-clue"
            : "column-clue"
        }
      />
      <span
        className={cn(
          "relative font-semibold tabular-nums leading-[0.8] text-[length:min(max(calc(var(--reflection-unit)*0.4),0.625rem),calc(var(--reflection-unit)*0.45),1.375rem)]",
          matched && reflectionToneClassNames.clueMatchLabel,
        )}
      >
        {clue.distance}
      </span>
      <span
        className={cn(
          "relative flex items-center justify-center",
          MARK_ROW_HEIGHT,
        )}
      >
        <span
          className={cn(
            "flex",
            matched
              ? reflectionToneClassNames.clueMatchLabel
              : reflectionOutcomeToneClassNames[clue.outcome],
            insideLaserCount !== null && "invisible",
          )}
        >
          <ReflectionOutcomeMark outcome={clue.outcome} size="clue" />
        </span>
        {insideLaserCount !== null ? (
          <span
            aria-hidden="true"
            data-laser-count=""
            className={cn(
              "absolute inset-0 flex items-center justify-center font-semibold tabular-nums leading-none text-[length:clamp(0.625rem,calc(var(--reflection-unit)*0.3),1rem)]",
              reflectionToneClassNames.laserLabel,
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
          className={cn(
            "pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 font-semibold tabular-nums leading-none text-[length:clamp(0.6875rem,calc(var(--reflection-unit)*0.32),0.9375rem)]",
            outsideCountClassName,
            reflectionToneClassNames.laserLabel,
          )}
        >
          {laserCount}
          {}
          <TutorialSpotlight active={spotlit} className="inset-0" />
        </span>
      ) : null}
    </button>
  );
}
