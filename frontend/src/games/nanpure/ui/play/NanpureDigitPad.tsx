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
  /** メモの入力中に、選んだマスへ書いてある数字。 */
  notedDigits?: readonly NanpureDigit[];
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
  notedDigits = noDigits,
  cuedDigit = null,
  cuedDigitRecallId = null,
  size = "play",
  renderDigitOverlay,
  onInputDigit,
}: NanpureDigitPadProps) {
  const completedDigitSet = new Set(completedDigits);
  const notedDigitSet = new Set(notedDigits);

  return (
    // 数字を入れられない間は、隣の「消す」と同じく、面も縁も薄くして押せないことを示す。
    <div className={cn(!canEnterDigit && "opacity-50")}>
      <PlayKeyPad legend="数字入力" columns={NANPURE_DIGITS.length}>
        {NANPURE_DIGITS.map((digit) => {
          const completed = completedDigitSet.has(digit);
          const noted = !completed && notedDigitSet.has(digit);
          const disabled = !canEnterDigit || completed;
          return (
            <PlayKey
              key={digit}
              characterSize="large"
              state={completed ? "spent" : noted ? "picked" : undefined}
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
              {notesMode && !completed && !noted ? (
                <span className={noteDigitClassName}>{digit}</span>
              ) : (
                digit
              )}
            </PlayKey>
          );
        })}
      </PlayKeyPad>
    </div>
  );
}
