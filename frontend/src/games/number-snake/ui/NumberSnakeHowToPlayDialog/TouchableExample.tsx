import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { listUnplacedNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import type { NumberSnakeExampleHintMark } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import { describeNumberSnakeExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-caption";
import type { NumberSnakeExampleDefinition } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import {
  getExampleBoardWidth,
  getExamplePadWidth,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-size";
import { ExampleCaption } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/TouchableExample/ExampleCaption";
import { useTouchableExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/use-touchable-example";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";

type TouchableExampleProps = {
  example: NumberSnakeExampleDefinition;
  /** 盤面の下に、数字を選ぶ欄を置くか。置かない例では、選んでいる数字の前後の印も出さない。 */
  padShown?: boolean;
  /** なぞりを受けるか。 */
  traceable?: boolean;
};

function renderCellHints(
  mark: NumberSnakeExampleHintMark | null,
): ReadonlyMap<number, ReactNode> | undefined {
  if (mark === null) {
    return undefined;
  }
  return new Map([
    ...mark.followingCellIndices.map(
      (cellIndex) =>
        [
          cellIndex,
          <HowToPlayPressHint
            key={cellIndex}
            frame="inside"
            outline="round"
            pointer="none"
            ground="light"
          />,
        ] as const,
    ),
    ...(mark.pressCellIndex === null
      ? []
      : [
          [
            mark.pressCellIndex,
            <HowToPlayPressHint
              key={mark.pressCellIndex}
              frame="edge"
              outline="round"
              pointer="outside-corner"
              ground="light"
            />,
          ] as const,
        ]),
  ]);
}

function renderNumberHints(
  mark: NumberSnakeExampleHintMark | null,
): ReadonlyMap<number, ReactNode> | undefined {
  return mark === null || mark.pressNumber === null
    ? undefined
    : new Map([
        [
          mark.pressNumber,
          // 数字の欄は横へ送るために欄の外を切り落とすので、欄の余白から指がはみ出ないよう内側へ寄せる。
          <span
            key={mark.pressNumber}
            className="pointer-events-none absolute inset-[3px]"
          >
            <HowToPlayPressHint
              frame="edge"
              outline="round"
              pointer="outside-corner"
              ground="light"
            />
          </span>,
        ],
      ]);
}

export function TouchableExample({
  example,
  padShown = false,
  traceable = false,
}: TouchableExampleProps) {
  const { session, hintMark, operate } = useTouchableExample(example);
  const { problem, puzzleState: numbers, selectedNumber, status } = session;
  const { board } = problem;
  const cleared = status === "cleared";
  return (
    <HowToPlayExample
      figure={
        <div className="flex flex-col items-center gap-4">
          <div
            className="aspect-square"
            style={{ width: getExampleBoardWidth(board.size) }}
          >
            <NumberSnakeBoard
              board={board}
              numbers={numbers}
              selectedNumber={padShown ? selectedNumber : null}
              interactionDisabled={cleared}
              cellOverlays={renderCellHints(hintMark)}
              touchScrollLock="numbered-cells"
              onPressCell={(cellIndex) => operate({ type: "press", cellIndex })}
              trace={
                traceable
                  ? {
                      onBegin: (cellIndices) =>
                        operate({ type: "beginTrace", cellIndices }),
                      onExtend: (cellIndices) =>
                        operate({ type: "extendTrace", cellIndices }),
                      onEnd: () => operate({ type: "endTrace" }),
                    }
                  : undefined
              }
            />
          </div>
          {padShown && (
            <div
              style={{
                width: getExamplePadWidth(
                  listUnplacedNumberSnakeNumbers(board.givens).length,
                ),
              }}
            >
              <NumberSnakeNumberPad
                board={board}
                numbers={numbers}
                selectedNumber={selectedNumber}
                interactionDisabled={cleared}
                numberOverlays={renderNumberHints(hintMark)}
                onSelectNumber={(number) => operate({ type: "select", number })}
              />
            </div>
          )}
        </div>
      }
      caption={
        example.topic && (
          <ExampleCaption
            caption={describeNumberSnakeExample(
              example.topic,
              board.size,
              numbers,
            )}
          />
        )
      }
    />
  );
}
