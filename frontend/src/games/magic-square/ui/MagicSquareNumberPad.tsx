import { type ReactNode, useLayoutEffect, useRef } from "react";

import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";
import { TutorialCue } from "@/components/TutorialCue";
import type { MagicSquareValueState } from "@/games/magic-square/puzzle/rules";
import { playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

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

  interactionDisabled: boolean;
  onEnterValue: (value: number) => void;

  undoButton?: ReactNode;
  /** 広い画面では盤面と横に並ぶので、キーを大きくして、盤面と同じ数の列に並べる。 */
  besideBoardOnWideScreen?: boolean;
  memoToggle?: ReactNode;

  rejection?: MagicSquareValueRejection | null;

  cue?: MagicSquareValueCue | null;

  renderValueOverlay?: (value: number) => ReactNode;
};

const valueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-0.25em)" },
  { transform: "translateX(0.25em)" },
  { transform: "translateX(-0.12em)" },
  { transform: "translateX(0)" },
];

type MagicSquarePadLayout = {
  columnCount: number;
  frameClassName: string;
  memoToggleClassName: string;
  keyClassName: string;
  /** 広い画面で、盤面と横に並べるときの形。縦が余るので、盤面と同じ数の列と行に並べる。 */
  beside: { frameClassName: string; memoToggleClassName: string };
};

const wideScreenKeyClassName =
  "lg:landscape:h-14 lg:landscape:text-[1.375rem] [@media(min-width:640px)_and_(min-height:900px)]:h-14 [@media(min-width:640px)_and_(min-height:900px)]:text-[1.375rem]";

const smallPadLayout: MagicSquarePadLayout = {
  columnCount: 8,
  frameClassName: "gap-3.75 pt-3",
  memoToggleClassName: "w-1/4",
  keyClassName: "h-11.5 text-[1.1875rem]",
  beside: {
    frameClassName: "lg:landscape:w-64 lg:landscape:[&>fieldset]:grid-cols-4",
    memoToggleClassName: "lg:landscape:w-1/2",
  },
};

// 盤面の下に並べる間は、行を少なくして、押しやすい高さのまま盤面に高さを残す。
const padLayoutBySize: Readonly<Record<number, MagicSquarePadLayout>> = {
  4: smallPadLayout,
  5: {
    columnCount: 9,
    frameClassName: "gap-2.25 pt-2",
    memoToggleClassName: "w-2/9",
    keyClassName: "h-12 text-[1.0625rem] [@media(max-height:600px)]:h-11",
    beside: {
      frameClassName: "lg:landscape:w-80 lg:landscape:[&>fieldset]:grid-cols-5",
      memoToggleClassName: "lg:landscape:w-2/5",
    },
  },
  6: {
    columnCount: 9,
    frameClassName: "gap-2.25 pt-2",
    memoToggleClassName: "w-2/9",
    keyClassName: "h-11 text-[1.0625rem] [@media(max-height:600px)]:h-9",
    beside: {
      frameClassName: "lg:landscape:w-84 lg:landscape:[&>fieldset]:grid-cols-6",
      memoToggleClassName: "lg:landscape:w-1/3",
    },
  },
};

const keyStateByValueState = {
  available: undefined,
  selected: "picked",
  used: "spent",
} as const satisfies Record<
  MagicSquareValueState,
  "picked" | "spent" | undefined
>;

export function MagicSquareNumberPad({
  size,
  valueStates,
  interactionDisabled,
  onEnterValue,
  undoButton = null,
  besideBoardOnWideScreen = false,
  memoToggle = null,
  rejection = null,
  cue = null,
  renderValueOverlay,
}: MagicSquareNumberPadProps) {
  const keyFigureRefs = useRef(new Map<number, HTMLSpanElement>());
  // 復元された過去の操作の知らせでは揺らさない。
  const shownRejectionIdRef = useRef(rejection?.id ?? null);
  const {
    columnCount,
    frameClassName,
    memoToggleClassName,
    keyClassName,
    beside,
  } = padLayoutBySize[size] ?? smallPadLayout;
  const blankColumnCount =
    (columnCount - (valueStates.length % columnCount)) % columnCount;

  useLayoutEffect(() => {
    if (!rejection || shownRejectionIdRef.current === rejection.id) {
      return;
    }
    shownRejectionIdRef.current = rejection.id;
    playRejectionShake(
      keyFigureRefs.current.get(rejection.value),
      valueShakeKeyframes,
      { durationMs: 220, easing: "ease-out" },
    );
  }, [rejection]);

  return (
    <div
      className={cn(
        "flex touch-manipulation select-none flex-col [-webkit-touch-callout:none]",
        frameClassName,
        besideBoardOnWideScreen && beside.frameClassName,
      )}
    >
      <PlayKeyPad legend="盤面の下に並んだ数" columns={columnCount}>
        {valueStates.map((state, index) => {
          const value = index + 1;
          return (
            <PlayKey
              key={value}
              state={keyStateByValueState[state]}
              disabled={state === "used"}
              className={cn(
                keyClassName,
                besideBoardOnWideScreen && wideScreenKeyClassName,
              )}
              onClick={() => {
                if (!interactionDisabled) {
                  onEnterValue(value);
                }
              }}
              overlay={
                <>
                  {cue?.value === value && (
                    <TutorialCue
                      kind="pointer"
                      // 数が複数行に詰まるため、指をキーの外へ出さない。
                      placement="center"
                      recallId={cue.recallId}
                    />
                  )}
                  {renderValueOverlay?.(value)}
                </>
              }
            >
              <span
                // キーは1枚の板につながっているので、キーごと揺らさず、数だけを揺らす。
                ref={(element) => {
                  if (!element) {
                    return;
                  }
                  keyFigureRefs.current.set(value, element);
                  return () => {
                    keyFigureRefs.current.delete(value);
                  };
                }}
                className="inline-block"
              >
                {value}
              </span>
            </PlayKey>
          );
        })}
        {blankColumnCount > 0 && (
          // 最後の数の後ろを背景の色で空け、数の無いキーに見えないようにする。
          <span
            aria-hidden="true"
            className={cn(
              "border-t-(length:--border-width-play-rule) border-l-(length:--border-width-play-rule) border-play-line bg-play-ground",
              besideBoardOnWideScreen && "lg:landscape:hidden",
            )}
            style={{ gridColumn: `span ${blankColumnCount}` }}
          />
        )}
      </PlayKeyPad>
      {(undoButton || memoToggle) && (
        // 「メモ」の押せる範囲は見える面より上へ広いので、一番下の数のすぐ下まで届かないように切る。
        <div className="flex h-12 items-center [clip-path:inset(-4px_-100vmax_-100vmax)]">
          {undoButton}
          {memoToggle && (
            <div
              className={cn(
                "ml-auto",
                memoToggleClassName,
                besideBoardOnWideScreen && beside.memoToggleClassName,
              )}
            >
              {memoToggle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
