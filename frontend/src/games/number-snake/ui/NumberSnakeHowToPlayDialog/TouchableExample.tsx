import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import type { NumberSnakeExampleHintMark } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import { describeNumberSnakeExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-caption";
import type { NumberSnakeExampleDefinition } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import {
  EXAMPLE_PAD_WIDTH,
  getExampleBoardWidth,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-size";
import { ExampleCaption } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/TouchableExample/ExampleCaption";
import { useTouchableExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/use-touchable-example";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";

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
    ...(mark.followingCellIndex === null
      ? []
      : [
          [
            mark.followingCellIndex,
            <HowToPlayPressHint
              key={mark.followingCellIndex}
              frame="inside"
              outline="round"
              pointer="none"
              ground="light"
            />,
          ] as const,
        ]),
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
          <HowToPlayPressHint
            key={mark.pressNumber}
            frame="edge"
            outline="round"
            pointer="outside-corner"
            ground="light"
          />,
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
        <div
          {...getPlaySceneAttributes(numberSnakeGroundDesign)}
          className="flex flex-col items-center gap-4"
        >
          <div
            className="aspect-square"
            style={{ width: getExampleBoardWidth(board.size) }}
          >
            <NumberSnakeBoard
              board={board}
              numbers={numbers}
              selectedNumber={padShown ? selectedNumber : null}
              blockingNumber={session.trace?.blockedByNumber}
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
            <div style={{ width: EXAMPLE_PAD_WIDTH }}>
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
