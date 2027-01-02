import type { ReactNode } from "react";
import { keyFocusClassName } from "@/components/key-focus";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/components/key-press";
import { playPartStyles } from "@/components/play-part-styles";
import type { Kana } from "@/games/kana";
import { cn } from "@/lib/utils";

type KanaKeyProps = {
  name: string;
  kana: Kana;
  /** 行のように、選ばれたままになるキーだけに渡す。 */
  selected?: boolean;
  /** 1行の字だけを並べた、大きいキーか。 */
  large?: boolean;
  /** 隣のキーとの間に、区切りの線を引く辺。 */
  divided?: { left?: boolean; top?: boolean };
  place?: { row?: number; column?: number };
  disabled: boolean;
  /** 解き終えた後のキーか。押せない物として面を消し、字だけを薄く残す。 */
  ended: boolean;
  cue: ReactNode;
  pressTiming: KeyPressTiming;
  onPress: () => void;
};

export function KanaKey({
  name,
  kana,
  selected,
  large = false,
  divided = {},
  place,
  disabled,
  ended,
  cue,
  pressTiming,
  onPress,
}: KanaKeyProps) {
  const pressHandlers = useTimedPressHandlers(onPress, pressTiming);
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      disabled={disabled}
      style={{ gridRow: place?.row, gridColumn: place?.column }}
      className={cn(
        "relative h-full min-w-0 touch-manipulation select-none font-ui text-[1.25rem] leading-none",
        !ended && [
          "border-play-rule-strong",
          divided.left && "border-l-(length:--border-width-play-rule)",
          divided.top && "border-t-(length:--border-width-play-rule)",
        ],
        // 読みに入る字は、遊ぶ人が入れる物の色にする。行を選ぶキーの字は操作の名前なので分ける。
        selected === undefined
          ? ["font-semibold text-play-own", large && "text-[1.5625rem]"]
          : "font-medium text-play-given",
        ended
          ? "opacity-50"
          : selected
            ? playPartStyles.selectedFace
            : [
                playPartStyles.touch,
                !disabled && [
                  playPartStyles.touchHover,
                  "active:bg-play-related",
                ],
              ],
        keyFocusClassName,
      )}
      {...pressHandlers}
    >
      {kana}
      {cue}
    </button>
  );
}
