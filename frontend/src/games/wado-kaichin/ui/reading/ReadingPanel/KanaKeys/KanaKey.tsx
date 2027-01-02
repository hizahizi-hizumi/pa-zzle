import type { ReactNode } from "react";
import { keyFocusClassName } from "@/components/key-focus";
import { useTimedPressHandlers } from "@/components/key-press";
import { playPartStyles } from "@/components/play-part-styles";
import type { Kana } from "@/games/kana";
import { cn } from "@/lib/utils";

type KanaKeyProps = {
  name: string;
  kana: Kana;
  /** 行のように、選ばれたままになるキーだけに渡す。 */
  selected?: boolean;
  /** 隣のキーとすき間なくつなぐか。 */
  joined?: boolean;
  /** すぐ左のキーとの間に、区切りの線を引くか。 */
  divided?: boolean;
  place?: { row?: number; column?: number };
  disabled: boolean;
  /** 解き終えた後のキーか。押せない物として面を消し、字だけを薄く残す。 */
  ended: boolean;
  cue: ReactNode;
  onPress: () => void;
};

export function KanaKey({
  name,
  kana,
  selected,
  joined = false,
  divided = false,
  place,
  disabled,
  ended,
  cue,
  onPress,
}: KanaKeyProps) {
  const pressHandlers = useTimedPressHandlers(onPress, "touch");
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      disabled={disabled}
      style={{ gridRow: place?.row, gridColumn: place?.column }}
      className={cn(
        "relative h-10 min-w-0 touch-manipulation select-none font-ui text-[1.25rem] leading-none",
        joined && "h-full",
        divided &&
          !ended &&
          "border-l-(length:--border-width-play-rule) border-play-rule-strong",
        // 読みに入る字は、遊ぶ人が入れる物の色にする。行を選ぶキーの字は操作の名前なので分ける。
        selected === undefined
          ? ["font-semibold text-play-own", joined && "text-[1.5625rem]"]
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
