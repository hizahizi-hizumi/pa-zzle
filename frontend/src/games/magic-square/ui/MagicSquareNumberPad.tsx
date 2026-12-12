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

/** 受け付けなかった操作の知らせ。`id` が変わるたびに、押した数の札を揺らす。 */
export type MagicSquareValueRejection = {
  id: number;
  value: number;
};

type MagicSquareNumberPadProps = {
  size: number;
  /** 1 から n² までの数の状態。並びは数の小さい順。 */
  valueStates: readonly MagicSquareValueState[];
  /** メモを書く入れ方のとき `true`。数を小さく石墨の色で描く。 */
  memoInput?: boolean;
  interactionDisabled: boolean;
  onEnterValue: (value: number) => void;
  /** 最後の数の後ろに空く枠へ、右端に寄せて順に置く操作。 */
  trailingActions?: readonly ReactNode[];
  /**
   * プレイ画面だけが渡す。横に余裕のある広い画面（`lg` 以上の横長）で、盤面の横に置く縦長の並びにする。
   * 渡さなければ、どの画面でも盤面の下に置く並びにする。
   */
  besideBoardOnWideScreen?: boolean;
  rejection?: MagicSquareValueRejection | null;
  /** チュートリアルだけが渡す。渡さなければ本番と同じに描く。 */
  cue?: MagicSquareValueCue | null;
  /** 遊び方だけが渡す。数の札の上に重ねる物（押す所の手がかり・判定の印）。札のボタンの中に置く。 */
  renderValueOverlay?: (value: number) => ReactNode;
};

const valueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-8%)" },
  { transform: "translateX(8%)" },
  { transform: "translateX(-4%)" },
  { transform: "translateX(0)" },
];

/**
 * 盤面の一辺ごとの列の数。数は問題が変わっても同じ位置に並べる。4×4 は盤面と同じ4列にすると2つ目の盤面に見えるので8列にし、
 * 5×5 と 6×6 は最後の行に枠が余り、そこに待ったとメモの切り替えが入る列の数にする。
 */
const columnCountBySize: Readonly<Record<number, number>> = {
  4: 8,
  5: 7,
  6: 8,
};

/**
 * 盤面の横に置くときの、盤面の一辺ごとの列の数。盤面の高さに沿う縦長の並びにし、どれも盤面と同じ列の数にしない
 * （同じにすると2つ目の盤面に見える）。最後の行に、待ったとメモの切り替えが入る枠が余る。
 */
const besideColumnCountBySize: Readonly<Record<number, number>> = {
  4: 3,
  5: 4,
  6: 4,
};

/** 盤面の横に置くときの、数の札の幅。札の高さより少し広くし、待ったとメモの切り替えの丸いボタン（48px）が枠に収まる幅にする。 */
const BESIDE_VALUE_WIDTH = "3.5rem";

/** 最後の数の後ろに空く枠の数。最後の行が数で埋まるときは、次の行の全部の枠。 */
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

/** まだ置いていない数は札、選んだマスに置いてある数は縁取った札、使った数は札を取った跡のくぼみに薄く刻んだ数で描く。 */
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

/**
 * 数の欄。1 から n² までを小さい順に、使った数（最初から置いてある数を含む）も同じ位置に札を取った跡として並べる。
 * 選んだマスに置いてある数は縁取り、押すとそのマスから外す・メモから消す。
 */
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
        // 操作ごとに1枠の幅か 48px の大きい方を割り当てて、丸い形を保つ。右端へ寄せ、最後の数との間に空いた枠を残して、
        // 数の札と押し間違えないようにする。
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
