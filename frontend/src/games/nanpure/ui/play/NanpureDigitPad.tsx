import type { ReactNode } from "react";

import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";
import { TutorialCue } from "@/components/TutorialCue";
import {
  NANPURE_DIGITS,
  type NanpureDigit,
} from "@/games/nanpure/puzzle/board";
import { cn } from "@/lib/utils";

type NanpureDigitPadProps = {
  notesMode?: boolean;
  canEnterDigit: boolean;
  completedDigits: readonly NanpureDigit[];
  /** 選んだマスに入っている数字。メモの入力中は、書いてあるメモの数字。 */
  pickedDigits?: readonly NanpureDigit[];
  cuedDigit?: NanpureDigit | null;
  cuedDigitRecallId?: number | null;
  size?: "play" | "compact";
  renderDigitOverlay?: (digit: NanpureDigit) => ReactNode;
  onInputDigit: (digit: NanpureDigit) => void;
};

/** 押すと答えではなくメモが入ることを、数字の側でも示す。 */
const noteDigitClassName =
  "font-medium text-[color-mix(in_oklab,var(--play-own-color)_60%,var(--play-touch))]";

const noDigits: readonly NanpureDigit[] = [];

export function NanpureDigitPad({
  notesMode = false,
  canEnterDigit,
  completedDigits,
  pickedDigits = noDigits,
  cuedDigit = null,
  cuedDigitRecallId = null,
  size = "play",
  renderDigitOverlay,
  onInputDigit,
}: NanpureDigitPadProps) {
  const completedDigitSet = new Set(completedDigits);
  const pickedDigitSet = new Set(pickedDigits);

  return (
    <PlayKeyPad legend="数字入力" columns={NANPURE_DIGITS.length}>
      {NANPURE_DIGITS.map((digit) => {
        const completed = completedDigitSet.has(digit);
        const picked = canEnterDigit && !completed && pickedDigitSet.has(digit);
        const disabled = !canEnterDigit || completed;
        return (
          <PlayKey
            key={digit}
            characterSize="large"
            state={completed ? "spent" : picked ? "picked" : undefined}
            className={cn(
              // 狭い幅でも数字がボタンからはみ出さないよう、数字の大きさをボタンの並びの幅で抑える。
              "text-[min(7.85cqw,2.25rem)]",
              size === "play" ? "h-15.5" : "h-11",
            )}
            onClick={() => onInputDigit(digit)}
            disabled={disabled}
            overlay={
              <>
                {cuedDigit === digit && !disabled && (
                  // キーはすき間なく並ぶので、印の外側の縁が板の外や隣のキーへはみ出さないよう、内側に寄せる。
                  <span className="pointer-events-none absolute inset-0.5">
                    <TutorialCue
                      kind="pointer"
                      placement="center"
                      recallId={cuedDigitRecallId}
                    />
                  </span>
                )}
                {renderDigitOverlay?.(digit)}
              </>
            }
          >
            {notesMode && canEnterDigit && !completed && !picked ? (
              <span className={noteDigitClassName}>{digit}</span>
            ) : (
              digit
            )}
          </PlayKey>
        );
      })}
    </PlayKeyPad>
  );
}
