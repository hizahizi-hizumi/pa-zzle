import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { useTouchTap } from "@/components/touch-tap";
import type { MagicSquareValueState } from "@/games/magic-square/puzzle/rules";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** チュートリアルで次に押す数に付ける指の印。数の札が2行以上に詰まるので、指は札の中に置く。`recallId` は `TutorialCue` と同じ。 */
export type MagicSquareValueCue = {
  value: number;
  recallId: number | null;
};


export type MagicSquareValueRejection = {
  id: number;
  value: number;
};

type MagicSquareNumberPadProps = {
  size: number;

  valueStates: readonly MagicSquareValueState[];

  memoInput?: boolean;
  interactionDisabled: boolean;
  onEnterValue: (value: number) => void;

  trailingActions?: readonly ReactNode[];




  besideBoardOnWideScreen?: boolean;
  rejection?: MagicSquareValueRejection | null;

  cue?: MagicSquareValueCue | null;

  renderValueOverlay?: (value: number) => ReactNode;
};

const valueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-8%)" },
  { transform: "translateX(8%)" },
  { transform: "translateX(-4%)" },
  { transform: "translateX(0)" },
];





const columnCountBySize: Readonly<Record<number, number>> = {
  4: 8,
  5: 7,
  6: 8,
};





const besideColumnCountBySize: Readonly<Record<number, number>> = {
  4: 3,
  5: 4,
  6: 4,
};

/** 盤面の横に置くときの、数の札の幅。札の高さより少し広くし、待ったとメモの切り替えの丸いボタン（48px）が枠に収まる幅にする。 */
const BESIDE_VALUE_WIDTH = "3.5rem";


function getTrailingSlotCount(valueCount: number, columnCount: number): number {
  const remainder = valueCount % columnCount;
  return remainder === 0 ? columnCount : columnCount - remainder;
}

/**
 * 高さの足りない画面（320×568 など）で、数の欄が5行になる 6×6 は、数の札を幅より低くして盤面に高さを回す。
 * 低くしても、札の幅と高さはナンプレの数字の欄の幅（320px で 29.3px）を下回らない。
 */
const SHORT_SCREEN_COMPACT_ROW_COUNT = 5;
const shortScreenCompactValueClassName = "[@media(max-height:600px)]:h-9";


function getValueFaceStyle(state: MagicSquareValueState): CSSProperties {
  switch (state) {
    case "available":
      return {
        backgroundColor: magicSquareTone.tablet,
        boxShadow:
          "inset 0 -3px 0 rgba(43,39,34,0.14), 0 1px 2px rgba(43,39,34,0.38)",
      };
    case "selected":
      return {
        backgroundColor: magicSquareTone.tablet,
        boxShadow: `inset 0 0 0 3px ${magicSquareTone.selection}, 0 1px 2px rgba(43,39,34,0.38)`,
      };
    case "used":
      return {
        backgroundColor: magicSquareTone.recess,
        boxShadow:
          "inset 0 2px 3px rgba(43,39,34,0.3), inset 0 -1px 0 rgba(255,255,255,0.3)",
        color: magicSquareTone.usedInk,
      };
  }
}





export function MagicSquareNumberPad({
  size,
  valueStates,
  memoInput = false,
  interactionDisabled,
  onEnterValue,
  trailingActions = [],
  besideBoardOnWideScreen = false,
  rejection = null,
  cue = null,
  renderValueOverlay,
}: MagicSquareNumberPadProps) {
  const { getTapHandlers } = useTouchTap();
  const valueElementRefs = useRef(new Map<number, HTMLButtonElement>());
  // 同じ知らせは描き直しても一度だけ揺らす。描き始めにある知らせは、再読み込みで戻した前の操作なので揺らさない。
  const shownRejectionIdRef = useRef(rejection?.id ?? null);
  const columnCount = columnCountBySize[size] ?? size;
  const trailingSlotCount = getTrailingSlotCount(
    valueStates.length,
    columnCount,
  );
  const besideColumnCount = besideBoardOnWideScreen
    ? (besideColumnCountBySize[size] ?? columnCount)
    : columnCount;
  const besideTrailingSlotCount = getTrailingSlotCount(
    valueStates.length,
    besideColumnCount,
  );
  const rowCount =
    Math.ceil(valueStates.length / columnCount) +
    (trailingActions.length > 0 && valueStates.length % columnCount === 0
      ? 1
      : 0);
  const compactOnShortScreen = rowCount >= SHORT_SCREEN_COMPACT_ROW_COUNT;

  useLayoutEffect(() => {
    if (!rejection || shownRejectionIdRef.current === rejection.id) {
      return;
    }
    shownRejectionIdRef.current = rejection.id;
    playRejectionShake(
      valueElementRefs.current.get(rejection.value),
      valueShakeKeyframes,
      { durationMs: 220, easing: "ease-out" },
    );
  }, [rejection]);

  return (
    <div
      role="group"
      aria-label="盤面の下に並んだ数"
      className={cn(
        "grid touch-manipulation select-none items-center gap-1 font-sans [-webkit-touch-callout:none]",
        "[--pad-columns:var(--pad-columns-below)] [--pad-trailing:var(--pad-trailing-below)] [grid-template-columns:repeat(var(--pad-columns),minmax(0,1fr))]",
        besideBoardOnWideScreen &&
          "lg:landscape:w-(--pad-width-beside) lg:landscape:[--pad-columns:var(--pad-columns-beside)] lg:landscape:[--pad-trailing:var(--pad-trailing-beside)]",
      )}
      style={
        {
          "--pad-columns-below": columnCount,
          "--pad-trailing-below": trailingSlotCount,
          "--pad-columns-beside": besideColumnCount,
          "--pad-trailing-beside": besideTrailingSlotCount,
          "--pad-width-beside": `calc(${besideColumnCount} * ${BESIDE_VALUE_WIDTH} + ${besideColumnCount - 1} * 0.25rem)`,
        } as CSSProperties
      }
    >
      {valueStates.map((state, index) => {
        const value = index + 1;
        return (
          <button
            key={value}
            ref={(element) => {
              if (!element) {
                return;
              }
              valueElementRefs.current.set(value, element);
              return () => {
                valueElementRefs.current.delete(value);
              };
            }}
            type="button"
            aria-pressed={state === "selected"}
            disabled={state === "used"}
            className={cn(
              "relative flex h-11 items-center justify-center rounded-md tabular-nums leading-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              memoInput ? "text-base font-medium" : "text-lg font-semibold",
              compactOnShortScreen && shortScreenCompactValueClassName,
              besideBoardOnWideScreen && "lg:landscape:h-12",
            )}
            style={{
              color: memoInput
                ? magicSquareTone.memoInk
                : magicSquareTone.placedInk,
              ...getValueFaceStyle(state),
            }}
            {...getTapHandlers(() => {
              if (!interactionDisabled) {
                onEnterValue(value);
              }
            })}
          >
            {value}
            {cue?.value === value && (
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={cue.recallId}
              />
            )}
            {renderValueOverlay?.(value)}
          </button>
        );
      })}
      {trailingActions.length > 0 && (
        // 待ったの丸いボタンは 48px で、狭い画面では1枠の幅より大きい。最後の数の後ろの空いた枠をまとめて取り、


        <div
          className="flex items-center justify-end gap-1"
          style={{ gridColumn: "span var(--pad-trailing)" }}
        >
          {trailingActions.map((action, slot) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: 最後の数の後ろの枠の順そのものが識別になる
              key={slot}
              className="flex min-w-12 items-center justify-center"
              style={{
                flexBasis:
                  "calc((100% - (var(--pad-trailing) - 1) * 0.25rem) / var(--pad-trailing))",
              }}
            >
              {action}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
