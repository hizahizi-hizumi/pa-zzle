import { Eraser } from "lucide-react";
import type { CSSProperties } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { MemoButton } from "@/components/MemoButton";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import {
  canEraseNumberPyramidSessionCell,
  getNumberPyramidSessionBoard,
  listNumberPyramidSessionInputDigits,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import type { NumberPyramidKeyCommand } from "@/games/number-pyramid/ui/board/keyboard-input";
import { NumberPyramidDigitPad } from "@/games/number-pyramid/ui/NumberPyramidDigitPad";
import { ExampleBoard } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/ExampleBoard";
import {
  findSelectedNumberPyramidExampleBoard,
  judgeNumberPyramidExampleBase,
  judgeNumberPyramidExampleSums,
  type NumberPyramidExampleVerdict,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";
import type { NumberPyramidHowToPlayExample } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { ExampleKeyArea } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/TouchableExample/ExampleKeyArea";
import { useTouchableExample } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/use-touchable-example";
import { listNumberPyramidPickedDigits } from "@/games/number-pyramid/ui/picked-digits";
import { ERASE_INPUT_LABEL } from "@/games/play-vocabulary";

type NumberPyramidExampleRule = "sum" | "distinct";

type TouchableExampleProps = {
  example: NumberPyramidHowToPlayExample;
  /** 渡すと、盤ごとにそのルールに合っているかを下に出す。 */
  rule?: NumberPyramidExampleRule;
};

const ruleVerdicts = {
  sum: {
    judge: judgeNumberPyramidExampleSums,
    labels: { allowed: "合っている", disallowed: "合っていない" },
  },
  distinct: {
    judge: judgeNumberPyramidExampleBase,
    labels: { allowed: "全部違う数", disallowed: "同じ数がある" },
  },
} as const satisfies Record<
  NumberPyramidExampleRule,
  {
    judge: (session: NumberPyramidSession) => NumberPyramidExampleVerdict;
    labels: HowToPlayVerdictLabels;
  }
>;

/** 並べる盤の間は、`HowToPlayExamplePanel` の横並びの広い方の間と同じ。 */
const pairedCellSize = "min(5.5rem, (100cqw - 2.5rem) / 6)";
const singleCellSize = "clamp(3.25rem, 18cqw, 5.5rem)";

/** 3マスの盤の幅にそろえると指で押しにくいので、キーは盤より広くする。 */
const padStyle = { width: "min(100cqw, 24rem)" } as const;

/** キーは横に長いので、手がかりの指はマスに付けるものと同じ大きさにする。 */
const keyHintStyle = { "--how-to-play-unit": "3rem" } as CSSProperties;

// 数とメモに重ねないよう、枠は縁に引き、指は下の縁に付ける。
const edgeHint = (
  <HowToPlayPressHint frame="edge" outline="square" pointer="bottom-edge" />
);
const roundHint = (
  <HowToPlayPressHint
    frame="outside"
    outline="round"
    pointer="outside-corner"
  />
);

export function TouchableExample({ example, rule }: TouchableExampleProps) {
  const { state, hint, press } = useTouchableExample(example);
  const { sessions, inputMode } = state;
  const selectedBoard = findSelectedNumberPyramidExampleBoard(state) ?? 0;
  const selected = sessions[selectedBoard] ?? null;
  const cellSize = sessions.length > 1 ? pairedCellSize : singleCellSize;
  const ruleVerdict = rule === undefined ? null : ruleVerdicts[rule];

  function handleKeyCommand(
    board: number,
    command: NumberPyramidKeyCommand,
  ): void {
    // 隣の盤のマスを選んだまま、こちらの盤にフォーカスがあるときは、見えていない方へ入れない。
    const entersSelected =
      findSelectedNumberPyramidExampleBoard(state) === board;
    if (command.type !== "toggle-memo" && !entersSelected) {
      return;
    }
    switch (command.type) {
      case "digit":
        press({ kind: "digit", digit: command.digit });
        return;
      case "erase":
        press({ kind: "erase" });
        return;
      case "toggle-memo":
        if (example.controls.includes("memo")) {
          press({ kind: "memo" });
        }
        return;
      case "undo":
        return;
    }
  }

  return (
    <>
      {sessions.map((session, board) => {
        const judged = ruleVerdict?.judge(session);
        return (
          <HowToPlayExample
            // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の盤は、並び順そのものが識別になる
            key={board}
            figure={
              <ExampleKeyArea
                session={session}
                onSelectCell={(cellIndex) =>
                  press({ kind: "cell", board, cellIndex })
                }
                onCommand={(command) => handleKeyCommand(board, command)}
              >
                <ExampleBoard
                  session={session}
                  cellSize={cellSize}
                  renderCellOverlay={(cellIndex) =>
                    hint?.kind === "cell" &&
                    hint.board === board &&
                    hint.cellIndex === cellIndex
                      ? edgeHint
                      : null
                  }
                  onSelectCell={(cellIndex) =>
                    press({ kind: "cell", board, cellIndex })
                  }
                />
              </ExampleKeyArea>
            }
            caption={
              ruleVerdict !== null && judged !== undefined ? (
                <HowToPlayVerdict
                  verdict={judged.verdict}
                  labels={ruleVerdict.labels}
                  reason={judged.otherRuleReason ?? undefined}
                  ruleReason={judged.reason ?? undefined}
                />
              ) : undefined
            }
          />
        );
      })}
      {selected === null ? null : (
        <ExampleKeyArea
          session={selected}
          onSelectCell={(cellIndex) =>
            press({ kind: "cell", board: selectedBoard, cellIndex })
          }
          onCommand={(command) => handleKeyCommand(selectedBoard, command)}
        >
          <div style={padStyle} className="grid gap-play-groups">
            <NumberPyramidDigitPad
              inputDigits={listNumberPyramidSessionInputDigits(
                selected,
                inputMode,
              )}
              pickedDigits={listNumberPyramidPickedDigits({
                board: getNumberPyramidSessionBoard(selected),
                memos: selected.puzzleState.memos,
                inputMode,
                selectedCellIndex: selected.selectedCellIndex,
              })}
              disabled={false}
              renderDigitOverlay={(digit) =>
                hint?.kind === "digit" && hint.digit === digit ? (
                  <span
                    className="pointer-events-none absolute inset-0"
                    style={keyHintStyle}
                  >
                    {edgeHint}
                  </span>
                ) : null
              }
              onInputDigit={(digit) => press({ kind: "digit", digit })}
            />
            {example.controls.length === 0 ? null : (
              <div className="flex justify-center gap-8">
                {example.controls.includes("erase") ? (
                  <PlayRoundButton
                    icon={Eraser}
                    accessibleName={ERASE_INPUT_LABEL}
                    disabled={!canEraseNumberPyramidSessionCell(selected)}
                    overlay={hint?.kind === "erase" ? roundHint : null}
                    onClick={() => press({ kind: "erase" })}
                  />
                ) : null}
                {example.controls.includes("memo") ? (
                  <MemoButton
                    active={inputMode === "memo"}
                    overlay={hint?.kind === "memo" ? roundHint : null}
                    onToggle={() => press({ kind: "memo" })}
                  />
                ) : null}
              </div>
            )}
          </div>
        </ExampleKeyArea>
      )}
    </>
  );
}
