import { useMemo } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import {
  describeIceFloorMazeExample,
  findIceFloorMazeExampleHint,
  type IceFloorMazeExampleCaption,
  isIceFloorMazeExampleBlocked,
  listIceFloorMazeExampleCaptions,
} from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/example-board";
import type { IceFloorMazeHowToPlayExample } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/TouchableExample/HowToPlayBoard";
import { useTouchableExample } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/use-touchable-example";

function getCaptionId({ mark, text }: IceFloorMazeExampleCaption): string {
  return `${mark}:${text}`;
}

type TouchableExampleProps = {
  example: IceFloorMazeHowToPlayExample;
};

export function TouchableExample({ example }: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  const { board } = touchable;
  const captions = useMemo(
    () => listIceFloorMazeExampleCaptions(example),
    [example],
  );
  const caption = describeIceFloorMazeExample(board);
  const hint = findIceFloorMazeExampleHint(board);
  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          board={board.example.board}
          state={board.state}
          goal={board.example.goal}
          lastSlide={touchable.lastSlide}
          blockedInput={touchable.blockedInput}
          clearing={touchable.clearing}
          playing={touchable.playing}
          hint={
            hint === null
              ? null
              : {
                  direction: hint,
                  blocked: isIceFloorMazeExampleBlocked(board, hint),
                }
          }
          onSlide={touchable.slide}
          onClearAnimationComplete={touchable.completeClearAnimation}
        />
      }
      caption={
        caption === null ? undefined : (
          <HowToPlayCaptionLayers
            layers={captions.map((listed) => ({
              id: getCaptionId(listed),
              shown: getCaptionId(listed) === getCaptionId(caption),
              content: (
                <HowToPlayVerdictLine
                  mark={
                    listed.mark === null ? undefined : (
                      <HowToPlayVerdictMark verdict={listed.mark} />
                    )
                  }
                >
                  {listed.text}
                </HowToPlayVerdictLine>
              ),
            }))}
          />
        )
      }
    />
  );
}
