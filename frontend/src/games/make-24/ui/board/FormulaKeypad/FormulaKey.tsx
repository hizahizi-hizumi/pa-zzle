import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type FormulaKeyProps = {
  keyId: string;
  label: string;
  kind: "number" | "operator" | "parenthesis" | "delete";
  /** 今の式では使えないことを、見た目でも示す。 */
  unavailable?: boolean;
  /** 盤面が操作を受けないこと。クリアの間に見え方を変えないよう、見た目では示さない。 */
  interactionDisabled: boolean;
  /** 遊び方の例で、指のスクロールをボタンの上からも始められるようにする。 */
  allowsScroll?: boolean;
  /** ボタンに重ねる、チュートリアルと遊び方の印。 */
  cue?: ReactNode;
  tapHandlers: OverlappingTapHandlers;
  children: ReactNode;
};

export function FormulaKey({
  keyId,
  label,
  kind,
  unavailable = false,
  interactionDisabled,
  allowsScroll = false,
  cue,
  tapHandlers,
  children,
}: FormulaKeyProps) {
  return (
    <button
      type="button"
      data-formula-key={keyId}
      aria-label={label}
      aria-disabled={unavailable || interactionDisabled}
      // 2本の指で続けて打つと、ブラウザが拡大の操作として打ち切ることがあるので、既定の操作を受けない。
      className={cn(
        // 区切りの線を隣と重ね、どの列・段でも同じ太さにする。
        "relative -mt-(--border-width-play-rule) -ml-(--border-width-play-rule) border-(length:--border-width-play-rule) flex min-w-0 select-none items-center justify-center leading-none outline-none transition-[background-color] duration-(--duration-fast) focus-visible:z-1 focus-visible:-outline-offset-5 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid",
        allowsScroll ? "touch-pan-y" : "touch-none",
        keySizeClassNames[kind],
        kind === "delete" && "col-span-2",
        // へこみの外の光を、隣のキーにかけない。
        "border-play-rule-strong [--play-recess-rim:transparent]",
        kind === "number" ? playPartStyles.own : playPartStyles.given,
        !unavailable && playPartStyles.touch,
        unavailable &&
          (kind === "number"
            ? [playPartStyles.done, playPartStyles.slot]
            : "text-play-given/50"),
        "font-medium",
        kind === "delete" && "font-ui",
        // 縮めると、押した指を離した所がボタンの外になり、端を押しても入らない。
        !unavailable &&
          !interactionDisabled &&
          `${playPartStyles.touchHover} active:bg-play-selected`,
      )}
      {...tapHandlers}
    >
      {children}
      {cue}
    </button>
  );
}

const keySizeClassNames = {
  number: "h-(--formula-number-key-height) text-[1.875rem]",
  operator: "h-(--formula-operator-key-height) text-[1.625rem]",
  parenthesis: "h-(--formula-operator-key-height) text-2xl",
  delete: "h-(--formula-operator-key-height) text-[0.9375rem]",
} as const satisfies Record<FormulaKeyProps["kind"], string>;
