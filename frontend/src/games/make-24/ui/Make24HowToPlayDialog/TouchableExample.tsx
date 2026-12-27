import { type CSSProperties, type KeyboardEvent, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { useFormulaWriting } from "@/games/make-24/play/use-formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { FormulaBoard } from "@/games/make-24/ui/board/FormulaBoard";
import { findFormulaInputByKey } from "@/games/make-24/ui/board/formula-keys";
import { useFormulaSoundEffects } from "@/games/make-24/ui/board/use-formula-sound-effects";
import {
  advanceMake24ExampleGoal,
  findMake24ExampleHint,
  isMake24ExampleSolved,
  judgeMake24Example,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import {
  exampleBoardClassName,
  figureBoardAttributes,
} from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import { cn } from "@/lib/utils";

/** 縦の線は細く、押す物の短辺から決まる指が小さくなりすぎるので、字の大きさに合わせる。 */
const caretHintStyle = { "--how-to-play-unit": "3.5rem" } as CSSProperties;

type TouchableExampleProps = {
  example: Make24HowToPlayExample;
};

export function TouchableExample({ example }: TouchableExampleProps) {
  const [formula, setFormula] = useState(example.formula);
  const [goalIndex, setGoalIndex] = useState(0);
  const reportChange = useReportHowToPlayExampleChange();
  const { pendingDigits, operation, write } = useFormulaWriting(
    example.numbers,
    formula,
    acceptFormula,
  );
  const solved = isMake24ExampleSolved(formula);
  // 弾かれた手の後は、次に押すまで手がかりを出さず、弾かれた反応を見せる。
  const hint =
    operation?.type === "refused"
      ? null
      : findMake24ExampleHint(example, goalIndex, formula);

  function acceptFormula(next: Make24Formula): boolean {
    setFormula(next);
    setGoalIndex(advanceMake24ExampleGoal(example, goalIndex, next));
    reportChange(true);
    return true;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>): void {
    const input = findFormulaInputByKey(event, formula.caret);
    if (input) {
      event.preventDefault();
      if (!solved) {
        write(input);
      }
    }
  }

  // 例は解き終える問題ではないので、24になってもクリア音は鳴らさない。
  useFormulaSoundEffects(operation, "playing");

  return (
    <HowToPlayExample
      figure={
        <div
          // 式の欄を押した後もキーを受けられるよう、フォーカスを例の中に留める。
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          {...figureBoardAttributes}
          className={cn(exampleBoardClassName, "outline-none")}
        >
          <FormulaBoard
            label={example.label}
            numbers={example.numbers}
            formula={formula}
            pendingDigits={pendingDigits}
            operation={operation}
            cleared={solved}
            interactionDisabled={solved}
            allowsScroll
            caretBlinks={operation !== null}
            cue={
              hint && {
                edit: hint,
                content: (
                  <span
                    className="contents"
                    style={
                      hint.type === "move-caret" ? caretHintStyle : undefined
                    }
                  >
                    <HowToPlayPressHint
                      frame={hint.type === "move-caret" ? "edge" : "outside"}
                      outline="slightly-rounded"
                      pointer={
                        hint.type === "move-caret"
                          ? "bottom-edge"
                          : "outside-corner"
                      }
                    />
                    {hint.type === "move-caret" && (
                      // 字の間の細い所では点線の枠がかすれるので、チュートリアルと同じ濃い線を重ねる。
                      <span className="absolute inset-0 z-10 rounded-full bg-ring" />
                    )}
                  </span>
                ),
              }
            }
            onInput={write}
          />
        </div>
      }
      caption={
        example.caption && (
          <HowToPlayVerdict {...judgeMake24Example(example.caption, formula)} />
        )
      }
    />
  );
}
