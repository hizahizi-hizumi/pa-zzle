import type { ReactNode } from "react";

import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";
import {
  NUMBER_PYRAMID_DIGITS,
  type NumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";

type NumberPyramidDigitPadProps = {
  /** 今押せる数字。空なら、選んだマスに入れられない。 */
  inputDigits: readonly NumberPyramidDigit[];
  /** 選んだマスにもう入っている数字。 */
  pickedDigits: readonly number[];
  disabled: boolean;
  renderDigitOverlay?: (digit: NumberPyramidDigit) => ReactNode;
  onInputDigit: (digit: NumberPyramidDigit) => void;
};

export function NumberPyramidDigitPad({
  inputDigits,
  pickedDigits,
  disabled,
  renderDigitOverlay,
  onInputDigit,
}: NumberPyramidDigitPadProps) {
  const canInput = !disabled && inputDigits.length > 0;

  return (
    <div className="touch-manipulation select-none [-webkit-touch-callout:none]">
      <PlayKeyPad legend="数字入力" columns={5} acceptsOverlappingTouches>
        {NUMBER_PYRAMID_DIGITS.map((digit) => {
          const enabled = canInput && inputDigits.includes(digit);
          return (
            <PlayKey
              key={digit}
              characterSize="large"
              state={
                enabled && pickedDigits.includes(digit) ? "picked" : undefined
              }
              disabled={!canInput}
              // 2桁の数の 0 は、1桁目の指を離す前に触れることがある。
              unavailable={canInput && !enabled}
              className="h-12.5 text-[1.75rem]"
              overlay={renderDigitOverlay?.(digit)}
              onClick={() => onInputDigit(digit)}
            >
              {digit}
            </PlayKey>
          );
        })}
      </PlayKeyPad>
    </div>
  );
}
